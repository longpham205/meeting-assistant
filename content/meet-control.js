// Điều khiển phụ đề Meet theo lệnh từ side panel:
// chrome.storage.local.meetCapture = { on, lang, hide }  →  bật/tắt phụ đề, chọn ngôn ngữ, ẩn khung phụ đề
// Báo trạng thái lại qua chrome.storage.local.meetStatus
// Dùng findContainer() từ meet-captions.js (cùng content script world)

// Nhãn nút (aria-label) của Meet, tiếng Việt + tiếng Anh
const LABEL = {
  tray: /^(Phụ đề và bản dịch|Captions and translations?)$/i,
  turnOn: /^(Bật phụ đề|Turn on captions)/i,
  turnOff: /^(Tắt phụ đề|Turn off captions)/i,
};
const LANG_NAME = { 'vi-VN': 'Tiếng Việt', 'en-US': 'English' };

let cfg = { on: false, lang: 'vi-VN', hide: true };
let applied = true; // cfg đã được áp dụng lên giao diện Meet chưa
let busy = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 3000) {
  for (const end = Date.now() + timeout; Date.now() < end; await sleep(200)) {
    const v = fn();
    if (v) return v;
  }
  return null;
}

const findButton = (re) =>
  [...document.querySelectorAll('button[aria-label]')].find((b) => re.test(b.getAttribute('aria-label')));

function captionsOn() {
  return !!findButton(LABEL.turnOff) || findButton(LABEL.tray)?.getAttribute('aria-pressed') === 'true';
}

function report(text) {
  chrome.storage.local.set({ meetStatus: { text, at: Date.now() } })
    .catch((err) => console.debug('[Meeting Assistant] report failed:', err));
}

function closeTray() {
  const dialog = [...document.querySelectorAll('[role="dialog"][aria-label]')]
    .find((d) => LABEL.tray.test(d.getAttribute('aria-label')));
  if (dialog?.getBoundingClientRect().height) findButton(LABEL.tray)?.click();
}

// Bấm nút bật/tắt phụ đề; nếu nút nằm trong khay "Phụ đề và bản dịch" thì mở khay trước
async function clickCaptionButton(re) {
  let btn = findButton(re);
  if (!btn) {
    findButton(LABEL.tray)?.click();
    btn = await waitFor(() => findButton(re));
  }
  if (!btn) return false;
  btn.click();
  await sleep(300);
  closeTray();
  return true;
}

async function setLanguage(lang) {
  const option = await waitFor(() => document.querySelector(`[role="option"][data-value="${lang}"]`));
  if (!option) return false;
  if (option.getAttribute('aria-selected') === 'true') return true;
  const listbox = option.closest('[role="listbox"]');
  const combo = document.querySelector(`[role="combobox"][aria-controls="${listbox?.id}"]`) ||
    document.querySelector(`[role="combobox"][aria-label="${listbox?.getAttribute('aria-label')}"]`);
  combo?.click();
  await sleep(400);
  option.click();
  return !!(await waitFor(() => option.getAttribute('aria-selected') === 'true', 2000));
}

// Ẩn khung phụ đề bằng opacity: chữ vẫn trong DOM nên meet-captions.js vẫn đọc được
const style = document.createElement('style');
style.textContent = '[data-ma-hide] { opacity: 0 !important; pointer-events: none !important; }';
document.documentElement.append(style);

function applyHide() {
  const shouldHide = cfg.on && cfg.hide;
  const region = findContainer();
  const target = region?.closest('.a4cQT') || region?.parentElement?.parentElement;
  document.querySelectorAll('[data-ma-hide]').forEach((el) => {
    if (!shouldHide || el !== target) el.removeAttribute('data-ma-hide');
  });
  if (shouldHide && target) target.setAttribute('data-ma-hide', '');
}

async function apply() {
  busy = true;
  try {
    if (cfg.on) {
      if (!captionsOn() && !(await clickCaptionButton(LABEL.turnOn))) {
        report('Không tìm thấy nút bật phụ đề của Meet.');
        return;
      }
      const ok = await setLanguage(cfg.lang);
      report(ok
        ? `Đang ghi phụ đề Meet (${LANG_NAME[cfg.lang] || cfg.lang}).`
        : `Đã bật phụ đề nhưng chưa đổi được ngôn ngữ sang ${LANG_NAME[cfg.lang] || cfg.lang}.`);
    } else if (captionsOn()) {
      await clickCaptionButton(LABEL.turnOff);
      report('Đã dừng ghi và tắt phụ đề Meet.');
    }
  } catch (err) {
    report(`Lỗi điều khiển Meet: ${err.message}`);
  } finally {
    applyHide();
    busy = false;
  }
}

// Áp dụng khi cfg đổi, hoặc khi giao diện cuộc họp vừa xuất hiện (vào họp sau khi đã bấm Ghi)
setInterval(() => {
  applyHide();
  if (!applied && !busy && findButton(LABEL.tray)) {
    applied = true;
    apply();
  }
}, 1000);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.meetCapture) return;
  cfg = { ...cfg, ...changes.meetCapture.newValue };
  applied = false;
});

(async () => {
  try {
    const { meetCapture } = await chrome.storage.local.get('meetCapture');
    if (meetCapture?.on) {
      cfg = { ...cfg, ...meetCapture };
      applied = false;
    }
  } catch (err) {
    console.debug('[Meeting Assistant] load meetCapture failed:', err);
  }
})();

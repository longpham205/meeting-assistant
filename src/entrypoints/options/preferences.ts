import { browser } from 'wxt/browser';
import { KEYS } from '../../lib/settings';
import { SUMMARY_MODEL } from '../../lib/summary';
import { element, setStatus } from './ui';

const keyInput = element<HTMLInputElement>('#api-key');
const toggleBtn = element<HTMLButtonElement>('#toggle-key');
const testBtn = element<HTMLButtonElement>('#test-key');
const keyStatus = element('#key-status');
const keySaveStatus = element('#key-save-status');
const recordingStatus = element('#recording-status');
const selfNameInput = element<HTMLInputElement>('#self-name');
const lang = element<HTMLSelectElement>('#lang');
const hideCaptions = element<HTMLInputElement>('#hide-captions');
const timeMode = element<HTMLSelectElement>('#time-mode');

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));
const setKeyStatus = (message: string, kind: 'ok' | 'error' | '' = '') => setStatus(keyStatus, message, kind);

element('#ai-model').textContent = SUMMARY_MODEL;

toggleBtn.addEventListener('click', () => {
  const show = keyInput.type === 'password';
  keyInput.type = show ? 'text' : 'password';
  toggleBtn.textContent = show ? 'Ẩn' : 'Hiện';
});

function bindSetting(
  key: string,
  field: HTMLInputElement | HTMLSelectElement,
  read: () => string | boolean,
  write: (value: unknown) => void,
  status: HTMLElement,
): (value: unknown) => void {
  let deferred: { value: unknown } | undefined;
  let revision = 0;

  field.addEventListener('blur', () => {
    if (deferred) write(deferred.value);
    deferred = undefined;
  });
  field.addEventListener('change', async () => {
    deferred = undefined;
    const version = ++revision;
    try {
      await browser.storage.local.set({ [key]: read() });
      if (version === revision) setStatus(status, 'Đã lưu.', 'ok');
    } catch (error) {
      if (version === revision) setStatus(status, `Không lưu được: ${errorMessage(error)}`, 'error');
    }
  });

  return (value) => {
    if (document.activeElement === field) deferred = { value };
    else write(value);
  };
}

const settings = new Map([
  [KEYS.anthropicKey, bindSetting(KEYS.anthropicKey, keyInput, () => keyInput.value.trim(), (value) => {
    keyInput.value = typeof value === 'string' ? value : '';
  }, keySaveStatus)],
  [KEYS.lang, bindSetting(KEYS.lang, lang, () => lang.value, (value) => {
    lang.value = value === 'en-US' ? 'en-US' : 'vi-VN';
  }, recordingStatus)],
  [KEYS.hideCaptions, bindSetting(KEYS.hideCaptions, hideCaptions, () => hideCaptions.checked, (value) => {
    hideCaptions.checked = value !== false;
  }, recordingStatus)],
  [KEYS.timeMode, bindSetting(KEYS.timeMode, timeMode, () => timeMode.value, (value) => {
    timeMode.value = value === 'clock' ? 'clock' : 'elapsed';
  }, recordingStatus)],
  [KEYS.selfName, bindSetting(KEYS.selfName, selfNameInput, () => selfNameInput.value.trim(), (value) => {
    selfNameInput.value = typeof value === 'string' ? value : '';
  }, recordingStatus)],
]);

let changedDuringLoad: Set<string> | undefined = new Set();
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const [key, apply] of settings) {
    if (!changes[key]) continue;
    changedDuringLoad?.add(key);
    apply(changes[key].newValue);
  }
});

void browser.storage.local.get([...settings.keys()]).then((saved) => {
  for (const [key, apply] of settings) {
    if (!changedDuringLoad?.has(key)) apply(saved[key]);
  }
}).catch((error: unknown) => {
  const message = `Không đọc được cài đặt: ${errorMessage(error)}`;
  setStatus(keySaveStatus, message, 'error');
  setStatus(recordingStatus, message, 'error');
}).finally(() => {
  changedDuringLoad = undefined;
});

// Gọi API danh sách model: kiểm tra key mà không tốn token
testBtn.addEventListener('click', async () => {
  const key = keyInput.value.trim();
  if (!key) {
    setKeyStatus('Chưa nhập key.', 'error');
    return;
  }
  testBtn.disabled = true;
  setKeyStatus('Đang kiểm tra…');
  try {
    const res = await fetch('https://api.anthropic.com/v1/models?limit=1', {
      headers: {
        'x-api-key': key,
        'anthropic-version': '2026-10-21',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
    });
    if (res.ok) setKeyStatus('✅ Kết nối được — key hợp lệ.', 'ok');
    else if (res.status === 401) setKeyStatus('❌ Key không hợp lệ.', 'error');
    else if (res.status === 403) setKeyStatus('❌ Key không có quyền truy cập.', 'error');
    else if (res.status === 429) setKeyStatus('⚠️ Đang bị giới hạn tốc độ / hết hạn mức. Key vẫn có thể đúng.', 'error');
    else setKeyStatus(`❌ Lỗi ${res.status} từ máy chủ Anthropic.`, 'error');
  } catch (error) {
    setKeyStatus(`❌ Không kết nối được: ${errorMessage(error)}`, 'error');
  } finally {
    testBtn.disabled = false;
  }
});

// Google Meet. Selector đã khảo sát: docs/meet-integration.md — Meet đổi giao diện thì sửa SEL/LABEL ở đây.
import { CAPTION_PAUSE_MS, captionDelta, isSameUtterance } from '../lib/meeting';
import type { MeetCapture } from '../lib/settings';
import type { IncomingEntry } from '../lib/types';
import type { PlatformAdapter } from './types';

const SEL = {
  container: [
    '[role="region"][aria-label*="aption" i]',
    '[role="region"][aria-label*="phụ đề" i]',
    'div[jsname="dsyhDe"]',
    '.a4cQT',
  ],
  block: '.nMcdL',
  speaker: '.NWpY1d, .KcIKyf',
  text: '.ygicle, .bh44bd, .iTTPOb',
  /** Khung chứa cả vùng phụ đề + ô ngôn ngữ — phần được làm trong suốt khi ẩn. */
  hideTarget: '.a4cQT',
};

/** aria-label của nút, tiếng Việt + tiếng Anh. */
const LABEL = {
  tray: /^(Phụ đề và bản dịch|Captions and translations?)$/i,
  turnOn: /^(Bật phụ đề|Turn on captions)/i,
  turnOff: /^(Tắt phụ đề|Turn off captions)/i,
};

const LANG_NAME: Record<string, string> = { 'vi-VN': 'Tiếng Việt', 'en-US': 'English' };
const SELF_RE = /^\s*(.+?)\s*\((?:Bạn|You)\)\s*$/;
const MEETING_CODE_RE = /^\/([a-z]{3}-[a-z]{4}-[a-z]{3})(?:$|[/?#])/;
const HIDE_ATTR = 'data-ma-hide';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitFor<T>(fn: () => T | null | undefined | false, timeout = 3000): Promise<T | null> {
  for (const end = Date.now() + timeout; Date.now() < end; await sleep(200)) {
    const v = fn();
    if (v) return v;
  }
  return null;
}

const findButton = (re: RegExp): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>('button[aria-label]')].find((b) =>
    re.test(b.getAttribute('aria-label') ?? ''),
  );

function findContainer(): Element | null {
  for (const s of SEL.container) {
    const el = document.querySelector(s);
    if (el) return el;
  }
  return null;
}

function readBlock(block: Element): { speaker: string; text: string } | null {
  const speakerEl = block.querySelector<HTMLElement>(SEL.speaker);
  const textEl = block.querySelector<HTMLElement>(SEL.text);
  if (speakerEl && textEl) return { speaker: speakerEl.innerText.trim(), text: textEl.innerText.trim() };
  // Dự phòng khi class đổi: dòng đầu là tên, phần còn lại là nội dung
  const [speaker, ...rest] = (block as HTMLElement).innerText.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!speaker || !rest.length) return null;
  return { speaker, text: rest.join(' ') };
}

function captionsOn(): boolean {
  return !!findButton(LABEL.turnOff) || findButton(LABEL.tray)?.getAttribute('aria-pressed') === 'true';
}

function closeTray(): void {
  const dialog = [...document.querySelectorAll('[role="dialog"][aria-label]')].find((d) =>
    LABEL.tray.test(d.getAttribute('aria-label') ?? ''),
  );
  if (dialog?.getBoundingClientRect().height) findButton(LABEL.tray)?.click();
}

/** Nút bật/tắt phụ đề nằm trong khay "Phụ đề và bản dịch" → mở khay trước nếu cần. */
async function clickCaptionButton(re: RegExp): Promise<boolean> {
  let btn = findButton(re);
  if (!btn) {
    findButton(LABEL.tray)?.click();
    btn = (await waitFor(() => findButton(re))) ?? undefined;
  }
  if (!btn) return false;
  btn.click();
  await sleep(300);
  closeTray();
  return true;
}

async function setLanguage(lang: string): Promise<boolean> {
  const option = await waitFor(() => document.querySelector<HTMLElement>(`[role="option"][data-value="${lang}"]`));
  if (!option) return false;
  if (option.getAttribute('aria-selected') === 'true') return true;
  const listbox = option.closest('[role="listbox"]');
  const combo =
    document.querySelector<HTMLElement>(`[role="combobox"][aria-controls="${listbox?.id}"]`) ??
    document.querySelector<HTMLElement>(`[role="combobox"][aria-label="${listbox?.getAttribute('aria-label')}"]`);
  combo?.click();
  await sleep(400);
  option.click();
  return !!(await waitFor(() => option.getAttribute('aria-selected') === 'true', 2000));
}

let entryCounter = 0;

export const meetAdapter: PlatformAdapter = {
  id: 'meet',

  matches: (url) => url.hostname === 'meet.google.com',

  meetingCode: () => MEETING_CODE_RE.exec(location.pathname)?.[1] ?? null,

  isInMeeting: () => !!findButton(LABEL.tray),

  observeCaptions(cb) {
    // Mỗi khối phụ đề của Meet = lời liên tiếp của một người, chữ dài dần ra.
    // entry: câu đang cập nhật; base: phần chữ của khối đã thuộc các câu trước; lastText/lastChangeAt: để nhận ra lúc ngừng nói.
    interface BlockState { speaker: string; entry: IncomingEntry | null; base: string; lastText: string; lastChangeAt: number }
    const blocks = new WeakMap<Element, BlockState>();
    const pending = new Map<string, IncomingEntry>();
    let scanQueued = false;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      flushTimer = null;
      if (!pending.size) return;
      const batch = [...pending.values()];
      pending.clear();
      cb(batch);
    };

    const scan = () => {
      scanQueued = false;
      const container = findContainer();
      if (!container) return;
      let blockEls: ArrayLike<Element> = container.querySelectorAll(SEL.block);
      if (!blockEls.length) blockEls = container.children;
      const now = Date.now();
      for (const block of Array.from(blockEls)) {
        const data = readBlock(block);
        if (!data?.text) continue;
        let state = blocks.get(block);
        if (!state || state.speaker !== data.speaker) {
          state = { speaker: data.speaker, entry: null, base: '', lastText: '', lastChangeAt: now };
          blocks.set(block, state);
        }
        if (data.text === state.lastText) continue;
        // Câu mới khi: ngừng nói một lúc (Meet vẫn gom vào cùng khối), hoặc Meet cắt bớt phần đầu khối câu dài
        const paused = !!state.lastText && now - state.lastChangeAt > CAPTION_PAUSE_MS;
        if (state.entry && (paused || !isSameUtterance(state.lastText, data.text))) {
          state.entry.final = true;
          pending.set(state.entry.sourceEntryId, { ...state.entry });
          state.base = state.lastText;
          state.entry = null;
        }
        state.lastText = data.text;
        state.lastChangeAt = now;
        const text = captionDelta(state.base, data.text);
        if (!text) continue; // Meet chỉ sửa phần cũ, chưa có lời mới
        state.entry ??= { sourceEntryId: `${now}-${entryCounter++}`, at: now, speaker: data.speaker, text: '', final: false };
        if (state.entry.text !== text) {
          state.entry.text = text;
          pending.set(state.entry.sourceEntryId, { ...state.entry });
        }
      }
      if (pending.size && !flushTimer) flushTimer = setTimeout(flush, 1000);
    };

    const observer = new MutationObserver(() => {
      if (scanQueued) return;
      scanQueued = true;
      setTimeout(scan, 300);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      if (flushTimer) clearTimeout(flushTimer);
      flush();
    };
  },

  async controlCaptions(cfg: MeetCapture) {
    const langName = LANG_NAME[cfg.lang] ?? cfg.lang;
    if (cfg.on) {
      if (!captionsOn() && !(await clickCaptionButton(LABEL.turnOn))) return 'Không tìm thấy nút bật phụ đề của Meet.';
      return (await setLanguage(cfg.lang))
        ? `Đang ghi phụ đề Meet (${langName}).`
        : `Đã bật phụ đề nhưng chưa đổi được ngôn ngữ sang ${langName}.`;
    }
    if (captionsOn()) {
      await clickCaptionButton(LABEL.turnOff);
      return 'Đã dừng ghi và tắt phụ đề Meet.';
    }
    return 'Đã dừng ghi.';
  },

  applyHide(hide) {
    // Làm trong suốt (không xoá) để chữ vẫn còn trong DOM cho observeCaptions đọc
    const target = findContainer()?.closest(SEL.hideTarget) ?? null;
    document.querySelectorAll(`[${HIDE_ATTR}]`).forEach((el) => {
      if (!hide || el !== target) el.removeAttribute(HIDE_ATTR);
    });
    if (hide && target) target.setAttribute(HIDE_ATTR, '');
  },

  detectSelfName() {
    // Danh sách "Mọi người" hiện "Tên (Bạn)" / "Tên (You)"
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const name = SELF_RE.exec(node.nodeValue ?? '')?.[1];
      if (name) return name;
    }
    return null;
  },
};

/** CSS cho applyHide — content script chèn một lần. */
export const MEET_HIDE_CSS = `[${HIDE_ATTR}] { opacity: 0 !important; pointer-events: none !important; }`;

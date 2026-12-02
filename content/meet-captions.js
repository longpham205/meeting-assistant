// Đọc phụ đề (live captions) của Google Meet và lưu vào chrome.storage.local.captions
// Mỗi entry: { id, at (ms epoch), speaker, text }

// Meet hay đổi class → gom selector vào một chỗ, có fallback theo innerText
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
};

const blockEntry = new WeakMap(); // block element → entry đang cập nhật
const pending = new Map(); // id → entry chờ ghi
let counter = 0;
let scanQueued = false;
let flushTimer = null;

function findContainer() {
  for (const s of SEL.container) {
    const el = document.querySelector(s);
    if (el) return el;
  }
  return null;
}

function readBlock(block) {
  const speakerEl = block.querySelector(SEL.speaker);
  const textEl = block.querySelector(SEL.text);
  if (speakerEl && textEl) {
    return { speaker: speakerEl.innerText.trim(), text: textEl.innerText.trim() };
  }
  // fallback: dòng đầu là tên, phần còn lại là nội dung
  const lines = block.innerText.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  return { speaker: lines[0], text: lines.slice(1).join(' ') };
}

// Tên thật của chính mình: Meet hiện dạng "Long Pham (Bạn)" / "Long Pham (You)" trong danh sách Mọi người
const SELF_RE = /^\s*(.+?)\s*\((?:Bạn|You)\)\s*$/;
let selfName = null;
let lastSelfCheck = 0;

function detectSelfName() {
  if (selfName || Date.now() - lastSelfCheck < 5000) return;
  lastSelfCheck = Date.now();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const m = SELF_RE.exec(node.nodeValue);
    if (m) {
      selfName = m[1];
      chrome.storage.local.set({ selfName }).catch((err) => console.debug('[Meeting Assistant] save selfName failed:', err));
      return;
    }
  }
}

const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();

function isSameUtterance(oldText, newText) {
  const a = norm(oldText);
  if (a.length < 30) return true; // câu còn ngắn → Meet đang sửa dần
  const head = a.split(' ').slice(0, 2).join(' ');
  return norm(newText).startsWith(head);
}

function scan() {
  scanQueued = false;
  detectSelfName();
  const container = findContainer();
  if (!container) return;
  let blocks = container.querySelectorAll(SEL.block);
  if (!blocks.length) blocks = container.children;

  for (const block of blocks) {
    const data = readBlock(block);
    if (!data || !data.text) continue;
    let entry = blockEntry.get(block);
    // Meet liên tục sửa câu (thêm/bỏ dấu câu, sửa từ) → so sánh bản đã bỏ dấu câu.
    // Chỉ tạo entry mới khi đổi người nói hoặc phần đầu câu khác hẳn (Meet cắt bớt câu dài).
    const continues = entry && entry.speaker === data.speaker && isSameUtterance(entry.text, data.text);
    if (!continues) {
      entry = { id: `${Date.now()}-${counter++}`, at: Date.now(), speaker: data.speaker, text: '' };
      blockEntry.set(block, entry);
    }
    if (entry.text !== data.text) {
      entry.text = data.text;
      pending.set(entry.id, { ...entry });
    }
  }
  if (pending.size && !flushTimer) flushTimer = setTimeout(flush, 1000);
}

async function flush() {
  flushTimer = null;
  const updates = [...pending.values()];
  pending.clear();
  try {
    const { captions = [] } = await chrome.storage.local.get('captions');
    const index = new Map(captions.map((c, i) => [c.id, i]));
    for (const u of updates) {
      if (index.has(u.id)) captions[index.get(u.id)] = u;
      else captions.push(u);
    }
    await chrome.storage.local.set({ captions });
  } catch (err) {
    // extension bị reload → content script cũ mất kết nối, bỏ qua
    console.debug('[Meeting Assistant] flush failed:', err);
  }
}

new MutationObserver(() => {
  if (scanQueued) return;
  scanQueued = true;
  setTimeout(scan, 300);
}).observe(document.body, { childList: true, subtree: true, characterData: true });

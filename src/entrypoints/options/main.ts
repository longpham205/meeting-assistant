import { browser } from 'wxt/browser';
import { KEYS } from '../../lib/settings';

const keyInput = document.querySelector<HTMLInputElement>('#api-key')!;
const toggleBtn = document.querySelector<HTMLButtonElement>('#toggle-key')!;
const testBtn = document.querySelector<HTMLButtonElement>('#test-key')!;
const keyStatus = document.querySelector<HTMLParagraphElement>('#key-status')!;
const selfNameInput = document.querySelector<HTMLInputElement>('#self-name')!;

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

function setKeyStatus(text: string, kind: 'ok' | 'error' | '' = ''): void {
  keyStatus.textContent = text;
  keyStatus.className = `status ${kind}`;
}

async function save(key: string, value: string): Promise<void> {
  try {
    await browser.storage.local.set({ [key]: value });
  } catch (error) {
    setKeyStatus(`Không lưu được: ${errorMessage(error)}`, 'error');
  }
}

keyInput.addEventListener('change', () => {
  void save(KEYS.anthropicKey, keyInput.value.trim()).then(() => setKeyStatus('Đã lưu.'));
});
selfNameInput.addEventListener('change', () => void save(KEYS.selfName, selfNameInput.value.trim()));

toggleBtn.addEventListener('click', () => {
  const show = keyInput.type === 'password';
  keyInput.type = show ? 'text' : 'password';
  toggleBtn.textContent = show ? 'Ẩn' : 'Hiện';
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

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const name = changes[KEYS.selfName]?.newValue;
  if (typeof name === 'string' && document.activeElement !== selfNameInput) selfNameInput.value = name;
});

void browser.storage.local
  .get([KEYS.anthropicKey, KEYS.selfName])
  .then((saved) => {
    const key = saved[KEYS.anthropicKey];
    const name = saved[KEYS.selfName];
    if (typeof key === 'string') keyInput.value = key;
    if (typeof name === 'string') selfNameInput.value = name;
  })
  .catch((error: unknown) => setKeyStatus(`Không đọc được cài đặt: ${errorMessage(error)}`, 'error'));

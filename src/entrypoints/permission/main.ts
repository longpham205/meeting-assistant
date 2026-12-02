const statusEl = document.getElementById('status')!;

document.getElementById('grant')!.addEventListener('click', async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    statusEl.textContent = '✅ Đã cấp quyền. Bạn có thể đóng tab này và bấm "🎤 Micro" trong side panel.';
  } catch (err) {
    const name = err instanceof DOMException || err instanceof Error ? err.name : undefined;
    statusEl.textContent = `❌ Không được cấp quyền (${name}). Kiểm tra cài đặt micro của Chrome/Windows rồi thử lại.`;
  }
});

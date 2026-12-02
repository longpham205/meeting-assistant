import { listMeetings } from '../../lib/db';
import { deleteAllMeetings, exportAllData } from '../../lib/ingest';
import { download, element, fileDate, setStatus } from './ui';

const usage = element('#data-usage');
const exportButton = element<HTMLButtonElement>('#export-all');
const exportStatus = element('#export-status');
const deleteInput = element<HTMLInputElement>('#delete-all-input');
const deleteButton = element<HTMLButtonElement>('#delete-all');
const deleteStatus = element('#delete-all-status');
const mb = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

let refreshVersion = 0;
export async function refreshData(): Promise<void> {
  const version = ++refreshVersion;
  const [storage, meetings] = await Promise.allSettled([
    Promise.resolve().then(() => navigator.storage.estimate()),
    listMeetings(),
  ]);
  if (version !== refreshVersion) return;
  const used = storage.status === 'fulfilled' ? storage.value.usage : undefined;
  const storageText = used === undefined
    ? 'Không đọc được dung lượng lưu trữ.'
    : `Đã dùng ${mb.format(used / 1_000_000)} MB.`;
  const countText = meetings.status === 'fulfilled'
    ? `${meetings.value.length} cuộc họp.`
    : 'Không đếm được số cuộc họp.';
  setStatus(usage, `${storageText} ${countText}`, used === undefined || meetings.status === 'rejected' ? 'error' : '');
}

exportButton.addEventListener('click', async () => {
  exportButton.disabled = true;
  setStatus(exportStatus, 'Đang xuất dữ liệu…');
  try {
    const data = await exportAllData();
    download(JSON.stringify(data, null, 2), 'application/json', `meeting-assistant-${fileDate(data.exportedAt)}.json`);
    setStatus(exportStatus, 'Đã xuất dữ liệu.', 'ok');
  } catch {
    setStatus(exportStatus, 'Không xuất được dữ liệu. Hãy thử lại.', 'error');
  } finally {
    exportButton.disabled = false;
  }
});

function updateDeleteButton(): void {
  const value = deleteInput.value.trim();
  deleteButton.disabled = deleteInput.disabled || (value !== 'XOÁ' && value !== 'XOA');
}

deleteInput.addEventListener('input', updateDeleteButton);
deleteButton.addEventListener('click', async () => {
  updateDeleteButton();
  if (deleteButton.disabled) return;
  deleteInput.disabled = true;
  updateDeleteButton();
  setStatus(deleteStatus, 'Đang xoá các cuộc họp…');
  try {
    await deleteAllMeetings();
    deleteInput.value = '';
    setStatus(deleteStatus, 'Đã xoá toàn bộ cuộc họp.', 'ok');
  } catch {
    setStatus(deleteStatus, 'Không hoàn tất việc xoá. Hãy thử lại.', 'error');
  } finally {
    deleteInput.disabled = false;
    updateDeleteButton();
    await refreshData();
  }
});

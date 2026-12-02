import { browser } from 'wxt/browser';
import { getMeeting } from '../../lib/db';
import { deleteMeeting, renameMeeting, updateMeeting } from '../../lib/ingest';
import { appendSummary, latestSummary, timeLabel, toMarkdown, visibleEntries, type TimeMode } from '../../lib/meeting';
import { KEYS } from '../../lib/settings';
import { getAnthropicKey, summarizeMeeting, SUMMARY_MODEL } from '../../lib/summary';
import type { Meeting } from '../../lib/types';
import { dateTime, describeMeeting, download, element, fileDate, setStatus } from './ui';

async function readMarkdownSettings(): Promise<{ selfName?: string; timeMode: TimeMode }> {
  const saved = await browser.storage.local.get([KEYS.selfName, KEYS.timeMode]);
  const selfName = saved[KEYS.selfName];
  return {
    selfName: typeof selfName === 'string' ? selfName : undefined,
    timeMode: saved[KEYS.timeMode] === 'clock' ? 'clock' : 'elapsed',
  };
}

function textLine(label: string, text: string, speaker?: string): HTMLLIElement {
  const line = document.createElement('li');
  const timestamp = document.createElement('span');
  timestamp.className = 'timestamp';
  timestamp.textContent = label;
  const content = document.createElement('span');
  content.className = 'meeting-text';
  if (speaker) {
    const name = document.createElement('strong');
    name.textContent = `${speaker}: `;
    content.append(name);
  }
  const body = document.createElement('span');
  body.textContent = text;
  content.append(body);
  line.append(timestamp, content);
  return line;
}

function renderLines(list: HTMLElement, lines: HTMLLIElement[], emptyMessage: string): void {
  if (!lines.length) {
    const empty = document.createElement('li');
    empty.className = 'hint';
    empty.textContent = emptyMessage;
    lines.push(empty);
  }
  const fragment = document.createDocumentFragment();
  for (const line of lines) fragment.append(line);
  list.replaceChildren(fragment);
}

export function openMeetingDetail(
  container: HTMLElement,
  id: string,
): () => Promise<void> {
  const template = element<HTMLTemplateElement>('#meeting-detail-template');
  const fragment = template.content.cloneNode(true) as DocumentFragment;
  const content = element('.meeting-content', fragment);
  const detailStatus = element('.detail-status', fragment);
  const title = element<HTMLInputElement>('#meeting-title', fragment);
  const titleStatus = element('.title-status', fragment);
  const meta = element('.meeting-meta', fragment);
  const actionStatus = element('.action-status', fragment);
  const summarize = element<HTMLButtonElement>('.summarize', fragment);
  const copy = element<HTMLButtonElement>('.copy', fragment);
  const saveFile = element<HTMLButtonElement>('.download', fragment);
  const remove = element<HTMLButtonElement>('.delete', fragment);
  const confirmation = element('#confirm-delete', fragment);
  const confirm = element<HTMLButtonElement>('.confirm', fragment);
  const cancel = element<HTMLButtonElement>('.cancel', fragment);
  const summary = element('.summary', fragment);
  const previous = element<HTMLDetailsElement>('.previous-summaries', fragment);
  const previousCount = element('summary', previous);
  const previousList = element('ul', previous);
  const notes = element('.notes', fragment);
  const transcript = element('.transcript', fragment);
  container.replaceChildren(fragment);

  let meeting: Meeting | undefined;
  let refreshVersion = 0;
  let savingTitle = false;
  let confirmedTitle = '';

  function showMissing(): void {
    meeting = undefined;
    content.hidden = true;
    setStatus(detailStatus, 'Không tìm thấy cuộc họp.');
  }

  async function refresh(): Promise<void> {
    const version = ++refreshVersion;
    if (!meeting) setStatus(detailStatus, 'Đang tải cuộc họp…');
    try {
      const current = await getMeeting(id);
      if (version !== refreshVersion || !detailStatus.isConnected) return;
      if (!current || current.deletedAt) {
        showMissing();
        return;
      }
      const { timeMode } = await readMarkdownSettings();
      if (version !== refreshVersion || !detailStatus.isConnected) return;

      meeting = current;
      if (!savingTitle && document.activeElement !== title && title.value === confirmedTitle) {
        title.value = current.title;
        confirmedTitle = current.title;
      }
      meta.textContent = `${describeMeeting(current)} · ${current.lang === 'en-US' ? 'English' : 'Tiếng Việt'}`;
      summary.textContent = latestSummary(current) || 'Chưa có tóm tắt.';
      const older = current.summaries.slice(0, -1).reverse();
      previous.hidden = older.length === 0;
      previousCount.textContent = `Các bản trước (${older.length})`;
      const olderItems = document.createDocumentFragment();
      for (const item of older) {
        const line = document.createElement('li');
        const date = document.createElement('time');
        date.dateTime = new Date(item.createdAt).toISOString();
        date.textContent = dateTime(item.createdAt);
        const text = document.createElement('p');
        text.className = 'meeting-text';
        text.textContent = item.text;
        line.append(date, text);
        olderItems.append(line);
      }
      previousList.replaceChildren(olderItems);

      const label = (at: number) => timeLabel(at, current.startedAt, timeMode);
      renderLines(notes, current.notes.map((note) => textLine(label(note.at), note.text)), 'Chưa có ghi chú.');
      renderLines(transcript, visibleEntries(current).map((entry) =>
        textLine(label(entry.at), entry.text, entry.speaker || entry.speakerLabel)), 'Chưa có lời thoại.');
      content.hidden = false;
      setStatus(detailStatus, '');
    } catch {
      if (version === refreshVersion) setStatus(detailStatus, 'Không tải được cuộc họp. Hãy thử lại.', 'error');
    }
  }

  title.addEventListener('blur', () => {
    if (!savingTitle && meeting && title.value === confirmedTitle) {
      title.value = meeting.title;
      confirmedTitle = meeting.title;
    }
  });

  async function saveTitle(): Promise<void> {
    if (!meeting || savingTitle) return;
    const value = title.value.trim();
    if (!value) {
      setStatus(titleStatus, 'Hãy nhập tiêu đề cuộc họp.', 'error');
      return;
    }
    if (value === confirmedTitle) {
      title.value = confirmedTitle;
      return;
    }
    savingTitle = true;
    title.readOnly = true;
    try {
      const saved = await renameMeeting(id, value);
      if (!saved || saved.deletedAt) {
        showMissing();
        return;
      }
      title.value = saved.title;
      confirmedTitle = saved.title;
      setStatus(titleStatus, 'Đã lưu.', 'ok');
      await refresh();
    } catch {
      setStatus(titleStatus, 'Không lưu được tiêu đề. Hãy thử lại.', 'error');
    } finally {
      savingTitle = false;
      title.readOnly = false;
    }
  }

  title.addEventListener('input', () => setStatus(titleStatus, ''));
  title.addEventListener('change', () => void saveTitle());
  element<HTMLFormElement>('.title-form', container).addEventListener('submit', (event) => {
    event.preventDefault();
    void saveTitle();
  });

  summarize.addEventListener('click', async () => {
    if (!meeting) return;
    const current = meeting;
    summarize.disabled = true;
    setStatus(actionStatus, 'Đang tóm tắt…');
    try {
      const key = await getAnthropicKey();
      if (!key) {
        const link = document.createElement('a');
        link.href = '#ai';
        link.textContent = 'Trợ lý AI';
        setStatus(actionStatus, 'Chưa có API key. Hãy nhập key trong mục ', 'error');
        actionStatus.append(link, '.');
        return;
      }
      const settings = await readMarkdownSettings();
      const result = await summarizeMeeting(current, { ...settings, key, lang: current.lang });
      if ('error' in result) {
        setStatus(actionStatus, result.error, 'error');
        return;
      }
      const saved = await updateMeeting(id, (m) => m.deletedAt ? m : appendSummary(m, {
        templateId: 'content',
        provider: 'anthropic',
        model: SUMMARY_MODEL,
        text: result.text,
      }, Date.now()));
      if (!saved || saved.deletedAt) {
        showMissing();
        return;
      }
      setStatus(actionStatus, 'Đã lưu bản tóm tắt.', 'ok');
      await refresh();
    } catch {
      setStatus(actionStatus, 'Không hoàn tất việc tóm tắt. Hãy thử lại.', 'error');
    } finally {
      summarize.disabled = false;
    }
  });

  copy.addEventListener('click', async () => {
    if (!meeting) return;
    copy.disabled = true;
    try {
      const settings = await readMarkdownSettings();
      if (!meeting) return;
      await navigator.clipboard.writeText(toMarkdown(meeting, settings));
      setStatus(actionStatus, 'Đã sao chép.', 'ok');
    } catch {
      setStatus(actionStatus, 'Không sao chép được cuộc họp. Hãy thử lại.', 'error');
    } finally {
      copy.disabled = false;
    }
  });

  saveFile.addEventListener('click', async () => {
    if (!meeting) return;
    saveFile.disabled = true;
    try {
      const settings = await readMarkdownSettings();
      if (!meeting) return;
      const safeTitle = meeting.title.trim().replace(/[^\p{L}\p{N}\p{M}_-]+/gu, '-');
      const name = Array.from(safeTitle).slice(0, 80).join('').replace(/^-+|-+$/g, '') || 'cuoc-hop';
      download(toMarkdown(meeting, settings), 'text/markdown;charset=utf-8', `${name}-${fileDate(meeting.startedAt)}.md`);
      setStatus(actionStatus, 'Đã xuất tệp Markdown.', 'ok');
    } catch {
      setStatus(actionStatus, 'Không tải được tệp Markdown. Hãy thử lại.', 'error');
    } finally {
      saveFile.disabled = false;
    }
  });

  function showConfirmation(open: boolean): void {
    confirmation.hidden = !open;
    remove.setAttribute('aria-expanded', String(open));
    (open ? cancel : remove).focus();
  }

  remove.addEventListener('click', () => showConfirmation(confirmation.hidden === true));
  cancel.addEventListener('click', () => showConfirmation(false));
  const route = location.hash;
  confirm.addEventListener('click', async () => {
    remove.disabled = confirm.disabled = cancel.disabled = true;
    setStatus(actionStatus, 'Đang xoá cuộc họp…');
    try {
      await deleteMeeting(id);
      if (location.hash === route && detailStatus.isConnected) {
        location.hash = '#history';
      }
    } catch {
      setStatus(detailStatus, 'Không hoàn tất việc xoá cuộc họp. Hãy thử lại.', 'error');
    } finally {
      remove.disabled = confirm.disabled = cancel.disabled = false;
    }
  });

  return refresh;
}

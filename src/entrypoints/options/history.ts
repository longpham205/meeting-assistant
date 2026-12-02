import { browser } from 'wxt/browser';
import { listMeetings } from '../../lib/db';
import { searchMeetings, visibleEntries } from '../../lib/meeting';
import { KEYS } from '../../lib/settings';
import type { Meeting } from '../../lib/types';
import { openMeetingDetail } from './detail';
import { describeMeeting, element, setStatus } from './ui';

const list = element('#history-list');
const detail = element('#history-detail');
const search = element<HTMLInputElement>('#meeting-search');
const status = element('#history-status');
const results = element('#meeting-results');

let meetings: Meeting[] | undefined;
let currentMeetingId: unknown;
let query = '';
let searchTimer: number | undefined;
let listVersion = 0;
let listError = false;
let selectedId: string | undefined;
let refreshDetail: (() => Promise<void>) | undefined;

function renderList(): void {
  if (list.hidden || !meetings) return;
  const hits = searchMeetings(meetings, query);
  const focused = document.activeElement;
  const focusedHref = focused instanceof HTMLAnchorElement && results.contains(focused) ? focused.hash : undefined;
  let replacement: HTMLAnchorElement | undefined;
  const items = document.createDocumentFragment();
  for (const { meeting, snippet } of hits) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = `#history/${encodeURIComponent(meeting.id)}`;
    if (link.hash === focusedHref) replacement = link;
    const title = document.createElement('strong');
    title.textContent = meeting.title;
    link.append(title);
    if (meeting.id === currentMeetingId && !meeting.endedAt) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'Đang ghi';
      link.append(badge);
    }
    const meta = document.createElement('p');
    meta.className = 'hint';
    meta.textContent = `${describeMeeting(meeting)} · ${visibleEntries(meeting).length} dòng lời thoại`;
    link.append(meta);
    if (snippet) {
      const excerpt = document.createElement('p');
      excerpt.className = 'snippet';
      excerpt.textContent = snippet;
      link.append(excerpt);
    }
    item.append(link);
    items.append(item);
  }
  results.replaceChildren(items);
  if (focusedHref) (replacement ?? search).focus({ preventScroll: true });

  const count = `${hits.length} kết quả`;
  const message = meetings.length === 0
    ? `${count}. Chưa có cuộc họp nào. Mở Google Meet và bấm Ghi trong side panel.`
    : hits.length === 0 ? `${count}. Không tìm thấy cuộc họp phù hợp.` : count;
  setStatus(status, listError ? `${message} Không làm mới được lịch sử cuộc họp.` : message, listError ? 'error' : '');
}

search.addEventListener('input', () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    query = search.value;
    renderList();
  }, 200);
});

async function refreshList(): Promise<void> {
  const version = ++listVersion;
  if (!meetings) setStatus(status, 'Đang tải lịch sử cuộc họp…');
  try {
    const [records, stored] = await Promise.all([
      listMeetings(),
      browser.storage.local.get(KEYS.currentMeetingId),
    ]);
    if (version !== listVersion || list.hidden) return;
    meetings = records;
    currentMeetingId = stored[KEYS.currentMeetingId];
    listError = false;
    renderList();
  } catch {
    if (version !== listVersion || list.hidden) return;
    listError = true;
    if (meetings) renderList();
    else setStatus(status, 'Không tải được lịch sử cuộc họp. Hãy thử lại.', 'error');
  }
}

export function openHistory(id: string | undefined): void {
  selectedId = id;
  list.hidden = id !== undefined;
  detail.hidden = id === undefined;
  if (id === undefined) {
    detail.replaceChildren();
    refreshDetail = undefined;
    void refreshList();
  } else {
    refreshDetail = openMeetingDetail(detail, id);
    void refreshDetail();
  }
}

export function refreshHistory(changedId?: string): void {
  if (selectedId === undefined) void refreshList();
  else if (!changedId || changedId === '*' || changedId === selectedId) void refreshDetail?.();
}

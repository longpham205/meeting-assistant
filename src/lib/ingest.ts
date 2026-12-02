// Đường nạp dữ liệu chung (ADR-0007): mọi nguồn transcript, ghi chú, tóm tắt đều ghi qua đây.
// Ghi được gọi từ nhiều ngữ cảnh (background nhận phụ đề, side panel ghi micro/ghi chú) →
// khoá Web Locks dùng chung theo origin của extension để không ghi đè lẫn nhau.
import { browser } from 'wxt/browser';
import { clearMeetings, findMeetingsByKey, getAllMeetingsRaw, getMeeting, putMeeting } from './db';
import { applyEntries, createMeeting, migrateLegacy, pickActiveMeeting, tombstone, type LegacyCaption, type LegacySession } from './meeting';
import { KEYS } from './settings';
import type { IncomingBatch, Lang, Meeting } from './types';

export const MEETINGS_CHANNEL = 'meeting-assistant:meetings';
const WRITE_LOCK = 'meeting-assistant:db-write';

/** id '*' = nhiều cuộc họp thay đổi cùng lúc (vd. xoá toàn bộ). */
export type MeetingEvent = { type: 'updated'; id: string };

async function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks;
  return locks ? locks.request(WRITE_LOCK, fn) : fn();
}

function notify(id: string): void {
  const channel = new BroadcastChannel(MEETINGS_CHANNEL);
  channel.postMessage({ type: 'updated', id } satisfies MeetingEvent);
  channel.close();
}

export async function getCurrentMeetingId(): Promise<string | undefined> {
  const r = await browser.storage.local.get(KEYS.currentMeetingId);
  return r[KEYS.currentMeetingId] as string | undefined;
}

async function setCurrentMeetingId(id: string | null): Promise<void> {
  if (id) await browser.storage.local.set({ [KEYS.currentMeetingId]: id });
  else await browser.storage.local.remove(KEYS.currentMeetingId);
}

/**
 * Nạp một lô câu từ một nguồn. Tìm cuộc họp đang diễn ra theo meetingKey, không có thì tạo mới.
 * Cuộc họp nhận dữ liệu trở thành "cuộc họp hiện tại".
 */
export async function ingest(batch: IncomingBatch, ctx: { lang: Lang; selfName?: string; now?: number }): Promise<Meeting> {
  return withWriteLock(async () => {
    const now = ctx.now ?? Date.now();
    const existing = pickActiveMeeting(await findMeetingsByKey(batch.meetingKey), now);
    const base =
      existing ??
      createMeeting({
        meetingKey: batch.meetingKey,
        lang: ctx.lang,
        startedAt: Math.min(now, ...batch.entries.map((e) => e.at)),
        selfName: ctx.selfName,
      });
    let updated = applyEntries(base, batch.source, batch.entries, now);
    // Lô toàn câu rỗng → không tạo cuộc họp trống
    if (!existing && updated === base) return base;
    if (ctx.selfName && updated.selfName !== ctx.selfName) updated = { ...updated, selfName: ctx.selfName };
    if (updated !== existing) {
      await putMeeting(updated);
      notify(updated.id);
    }
    if ((await getCurrentMeetingId()) !== updated.id) await setCurrentMeetingId(updated.id);
    return updated;
  });
}

/** Sửa một cuộc họp (ghi chú, tóm tắt, tiêu đề…) dưới cùng khoá ghi. */
export async function updateMeeting(id: string, change: (m: Meeting) => Meeting): Promise<Meeting | undefined> {
  return withWriteLock(async () => {
    const meeting = await getMeeting(id);
    if (!meeting) return undefined;
    const updated = change(meeting);
    if (updated !== meeting) {
      await putMeeting(updated);
      notify(id);
    }
    return updated;
  });
}

/** Cuộc họp hiện tại nếu còn đang diễn ra; không có thì tạo cuộc họp mới với meetingKey cho trước. */
export async function ensureCurrentMeeting(fallbackKey: string, ctx: { lang: Lang; selfName?: string }): Promise<Meeting> {
  return withWriteLock(async () => {
    const now = Date.now();
    const id = await getCurrentMeetingId();
    const current = id ? await getMeeting(id) : undefined;
    if (current && pickActiveMeeting([current], now)) return current;
    const meeting = createMeeting({ meetingKey: fallbackKey, lang: ctx.lang, startedAt: now, selfName: ctx.selfName });
    await putMeeting(meeting);
    await setCurrentMeetingId(meeting.id);
    notify(meeting.id);
    return meeting;
  });
}

/** Kết thúc cuộc họp hiện tại: lần ghi tiếp theo sẽ tạo cuộc họp mới. */
export async function endCurrentMeeting(): Promise<void> {
  const id = await getCurrentMeetingId();
  if (id) await updateMeeting(id, (m) => (m.endedAt ? m : { ...m, endedAt: Date.now(), updatedAt: Date.now() }));
  await setCurrentMeetingId(null);
}

export async function renameMeeting(id: string, title: string): Promise<Meeting | undefined> {
  const clean = title.trim();
  if (!clean) return getMeeting(id);
  return updateMeeting(id, (m) => (m.title === clean ? m : { ...m, title: clean, updatedAt: Date.now() }));
}

/** Xoá một cuộc họp (xoá nội dung, giữ dấu đã xoá). Nếu đang là cuộc họp hiện tại → bỏ chọn. */
export async function deleteMeeting(id: string): Promise<void> {
  await updateMeeting(id, (m) => (m.deletedAt ? m : tombstone(m, Date.now())));
  if ((await getCurrentMeetingId()) === id) await setCurrentMeetingId(null);
}

/** Xoá hẳn mọi cuộc họp (không giữ dấu). Cài đặt và API key giữ nguyên. */
export async function deleteAllMeetings(): Promise<void> {
  await withWriteLock(async () => {
    await clearMeetings();
    await setCurrentMeetingId(null);
  });
  notify('*');
}

export interface ExportFile {
  format: 'meeting-assistant-export';
  version: 1;
  exportedAt: number;
  meetings: Meeting[];
}

/** Toàn bộ cuộc họp (bỏ bản đã xoá) để tải về dạng JSON. Không chứa API key. */
export async function exportAllData(now = Date.now()): Promise<ExportFile> {
  const meetings = (await getAllMeetingsRaw()).filter((m) => !m.deletedAt).sort((a, b) => a.startedAt - b.startedAt);
  return { format: 'meeting-assistant-export', version: 1, exportedAt: now, meetings };
}

/** Chuyển dữ liệu 0.4 (một cuộc họp trong chrome.storage.local) sang IndexedDB. Chạy nhiều lần cũng an toàn. */
export async function migrateLegacyStorage(): Promise<Meeting | null> {
  return withWriteLock(async () => {
    const r = await browser.storage.local.get([KEYS.legacySession, KEYS.legacyCaptions, KEYS.selfName]);
    const meeting = migrateLegacy(
      r[KEYS.legacySession] as LegacySession | undefined,
      r[KEYS.legacyCaptions] as LegacyCaption[] | undefined,
      r[KEYS.selfName] as string | undefined,
    );
    if (meeting) await putMeeting(meeting);
    await browser.storage.local.remove([KEYS.legacySession, KEYS.legacyCaptions]);
    return meeting;
  });
}

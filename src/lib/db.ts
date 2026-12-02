// IndexedDB (ADR-0003). Chỉ dùng trong trang extension / background — content script không truy cập được DB này.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Meeting } from './types';

interface MeetingAssistantDB extends DBSchema {
  meetings: {
    key: string;
    value: Meeting;
    indexes: { startedAt: number; meetingKey: string; updatedAt: number };
  };
}

const DB_NAME = 'meeting-assistant';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<MeetingAssistantDB>> | null = null;

function db(): Promise<IDBPDatabase<MeetingAssistantDB>> {
  dbPromise ??= openDB<MeetingAssistantDB>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      const meetings = database.createObjectStore('meetings', { keyPath: 'id' });
      meetings.createIndex('startedAt', 'startedAt');
      meetings.createIndex('meetingKey', 'meetingKey');
      meetings.createIndex('updatedAt', 'updatedAt');
    },
  });
  return dbPromise;
}

export async function getMeeting(id: string): Promise<Meeting | undefined> {
  return (await db()).get('meetings', id);
}

export async function putMeeting(meeting: Meeting): Promise<void> {
  await (await db()).put('meetings', meeting);
}

export async function findMeetingsByKey(meetingKey: string): Promise<Meeting[]> {
  return (await db()).getAllFromIndex('meetings', 'meetingKey', meetingKey);
}

/** Mới nhất trước, bỏ bản đã xoá mềm. */
export async function listMeetings(): Promise<Meeting[]> {
  const all = await (await db()).getAllFromIndex('meetings', 'startedAt');
  return all.filter((m) => !m.deletedAt).reverse();
}

/** Tất cả bản ghi, kể cả bản đã xoá mềm (dùng cho xuất dữ liệu / đồng bộ). */
export async function getAllMeetingsRaw(): Promise<Meeting[]> {
  return (await db()).getAll('meetings');
}

/** Xoá hẳn mọi cuộc họp. */
export async function clearMeetings(): Promise<void> {
  await (await db()).clear('meetings');
}

/** Chỉ dùng trong test: đóng kết nối để mở DB mới sạch. */
export async function _resetDbForTests(): Promise<void> {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
}

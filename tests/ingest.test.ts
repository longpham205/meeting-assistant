import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { _resetDbForTests, getMeeting, listMeetings } from '../src/lib/db';
import {
  deleteAllMeetings,
  deleteMeeting,
  endCurrentMeeting,
  exportAllData,
  renameMeeting,
  ensureCurrentMeeting,
  ingest,
  MEETINGS_CHANNEL,
  migrateLegacyStorage,
  updateMeeting,
} from '../src/lib/ingest';
import { addNote, type LegacyCaption, type LegacySession } from '../src/lib/meeting';
import { KEYS } from '../src/lib/settings';
import type { IncomingBatch, IncomingEntry, Lang } from '../src/lib/types';
import type { SourceStatus, TranscriptSource } from '../src/sources/types';

const meetingKey = 'meet:abc-defg-hij';
const fallbackKey = 'mic:fallback';
const ctx = { lang: 'vi-VN' } as const;

function entry(sourceEntryId: string, text: string, at: number): IncomingEntry {
  return { sourceEntryId, text, at, final: true };
}

function captionBatch(...entries: IncomingEntry[]): IncomingBatch {
  return { meetingKey, source: 'caption', entries };
}

class FakeSource implements TranscriptSource {
  readonly kind = 'caption';
  private meetingKey?: string;
  private entriesListener?: (batch: IncomingBatch) => void | Promise<unknown>;
  private statusListener?: (status: SourceStatus) => void;

  async start(ctx: { meetingKey: string; lang: Lang }): Promise<void> {
    this.meetingKey = ctx.meetingKey;
    this.statusListener?.({ state: 'live' });
  }

  async stop(): Promise<void> {
    this.meetingKey = undefined;
    this.statusListener?.({ state: 'stopped' });
  }

  onEntries(cb: (batch: IncomingBatch) => void | Promise<unknown>): void {
    this.entriesListener = cb;
  }

  onStatus(cb: (status: SourceStatus) => void): void {
    this.statusListener = cb;
  }

  async emit(...entries: IncomingEntry[]): Promise<void> {
    if (!this.meetingKey) throw new Error('Start the source before emitting entries');
    await this.entriesListener?.({ meetingKey: this.meetingKey, source: this.kind, entries });
  }
}

beforeEach(async () => {
  fakeBrowser.reset();
  await _resetDbForTests();
  globalThis.indexedDB = new IDBFactory();
});

afterEach(async () => {
  await _resetDbForTests();
});

describe('ingest', () => {
  test('creates and persists a meeting and makes it current', async () => {
    const at = Date.now();
    const meeting = await ingest(captionBatch(entry('first', 'Hello', at)), { ...ctx, now: at });

    expect(meeting).toMatchObject({ meetingKey, lang: ctx.lang, startedAt: at });
    expect(meeting.entries).toMatchObject([{ source: 'caption', sourceEntryId: 'first', text: 'Hello', at }]);
    expect(await getMeeting(meeting.id)).toEqual(meeting);
    expect(await browser.storage.local.get(KEYS.currentMeetingId)).toEqual({ [KEYS.currentMeetingId]: meeting.id });
  });

  test('merges subsequent batches for the same key and replaces revised text', async () => {
    const now = Date.now();
    const original = await ingest(captionBatch(
      { ...entry('one', 'Draft', now), final: false },
      entry('two', 'Keep this', now + 1),
    ), { ...ctx, now });
    const updated = await ingest(captionBatch(
      entry('one', 'Revised text', now + 2),
      entry('three', 'New entry', now + 3),
    ), { ...ctx, now: now + 3 });

    expect(updated.id).toBe(original.id);
    expect(await listMeetings()).toEqual([updated]);
    expect(updated.entries).toMatchObject([
      { id: original.entries[0]?.id, sourceEntryId: 'one', text: 'Revised text' },
      { sourceEntryId: 'two', text: 'Keep this' },
      { sourceEntryId: 'three', text: 'New entry' },
    ]);
  });

  test('creates a new meeting for the same key after the current meeting ends', async () => {
    const original = await ingest(captionBatch(entry('first', 'First meeting', Date.now())), ctx);
    await endCurrentMeeting();

    expect((await getMeeting(original.id))?.endedAt).toBeDefined();
    expect(await browser.storage.local.get(KEYS.currentMeetingId)).toEqual({});

    const next = await ingest(captionBatch(entry('first', 'Next meeting', Date.now())), ctx);

    expect(next.id).not.toBe(original.id);
    expect(next.meetingKey).toBe(original.meetingKey);
    expect(await listMeetings()).toHaveLength(2);
    expect(await browser.storage.local.get(KEYS.currentMeetingId)).toEqual({ [KEYS.currentMeetingId]: next.id });
  });

  test('does not persist a meeting for a batch containing only empty text', async () => {
    const at = Date.now();
    await ingest(captionBatch(entry('empty', '', at), entry('blank', ' \t\n ', at)), ctx);

    expect(await listMeetings()).toEqual([]);
    expect(await browser.storage.local.get(KEYS.currentMeetingId)).toEqual({});
  });

  test('stores batches emitted by a pluggable transcript source', async () => {
    const source = new FakeSource();
    source.onEntries((batch) => ingest(batch, { lang: 'vi-VN' }));
    await source.start({ meetingKey, ...ctx });

    const at = Date.now();
    await source.emit(entry('first', 'From the first batch', at));
    await source.emit(entry('second', 'From the second batch', at + 1));
    await source.stop();

    expect(await listMeetings()).toMatchObject([{
      meetingKey,
      entries: [
        { source: 'caption', sourceEntryId: 'first', text: 'From the first batch' },
        { source: 'caption', sourceEntryId: 'second', text: 'From the second batch' },
      ],
    }]);
  });

  test('broadcasts the updated meeting ID after ingest', async () => {
    const channel = new BroadcastChannel(MEETINGS_CHANNEL);
    let message: unknown;
    channel.onmessage = (event) => { message = event.data; };

    try {
      const meeting = await ingest(captionBatch(entry('first', 'Hello', Date.now())), ctx);
      await vi.waitFor(() => expect(message).toEqual({ type: 'updated', id: meeting.id }), { timeout: 1_000 });
    } finally {
      channel.close();
    }
  });
});

test('updateMeeting and addNote persist a note on the meeting', async () => {
  const meeting = await ingest(captionBatch(entry('first', 'Hello', Date.now())), ctx);
  const now = meeting.updatedAt + 1_000;

  const updated = await updateMeeting(meeting.id, (current) => addNote(current, ' Follow up tomorrow ', now));

  expect(updated).toMatchObject({
    id: meeting.id,
    notes: [{ text: 'Follow up tomorrow', at: now }],
    updatedAt: now,
  });
  expect(await getMeeting(meeting.id)).toEqual(updated);
});

describe('ensureCurrentMeeting', () => {
  test('returns the current active meeting even when given a different fallback key', async () => {
    const current = await ingest(captionBatch(entry('first', 'Hello', Date.now())), ctx);

    expect(await ensureCurrentMeeting(fallbackKey, ctx)).toEqual(current);
    expect(await listMeetings()).toEqual([current]);
  });

  test('creates and selects a meeting with the fallback key when no active meeting exists', async () => {
    const meeting = await ensureCurrentMeeting(fallbackKey, ctx);

    expect(meeting).toMatchObject({ meetingKey: fallbackKey, platform: 'mic', entries: [] });
    expect(await listMeetings()).toEqual([meeting]);
    expect(await browser.storage.local.get(KEYS.currentMeetingId)).toEqual({ [KEYS.currentMeetingId]: meeting.id });
  });
});

test('migrateLegacyStorage moves v0.4 data to IndexedDB and is idempotent', async () => {
  const startTime = Date.UTC(2026, 0, 1);
  const session: LegacySession = { startTime, notes: [{ t: 2_000, text: 'Legacy note' }] };
  const captions: LegacyCaption[] = [{ id: 'old', at: startTime + 1_000, speaker: 'Pat', text: 'Legacy caption' }];
  await browser.storage.local.set({ session, captions });

  const migrated = await migrateLegacyStorage();

  expect(migrated).toMatchObject({
    entries: [{ source: 'caption', text: 'Legacy caption' }],
    notes: [{ text: 'Legacy note' }],
  });
  expect(await listMeetings()).toEqual([migrated]);
  expect(await browser.storage.local.get(['session', 'captions'])).toEqual({});

  expect(await migrateLegacyStorage()).toBeNull();
  expect(await listMeetings()).toEqual([migrated]);
});

describe('history operations', () => {
  test('renameMeeting trims the title and ignores blank names', async () => {
    const m = await ingest(captionBatch(entry('a', 'Hello', Date.now())), ctx);
    expect((await renameMeeting(m.id, '  Họp tuần  '))?.title).toBe('Họp tuần');
    expect((await renameMeeting(m.id, '   '))?.title).toBe('Họp tuần');
  });

  test('deleteMeeting hides the meeting, wipes its content and clears the current selection', async () => {
    const m = await ingest(captionBatch(entry('a', 'Nội dung riêng tư', Date.now())), ctx);
    await deleteMeeting(m.id);

    expect(await listMeetings()).toEqual([]);
    const stored = await getMeeting(m.id);
    expect(stored?.deletedAt).toBeDefined();
    expect(JSON.stringify(stored)).not.toContain('Nội dung riêng tư');
    expect(await browser.storage.local.get(KEYS.currentMeetingId)).toEqual({});
  });

  test('exportAllData returns non-deleted meetings oldest first, without settings or API key', async () => {
    await browser.storage.local.set({ [KEYS.anthropicKey]: 'sk-ant-secret' });
    const first = await ingest(captionBatch(entry('a', 'Một', 1_000)), { ...ctx, now: 1_000 });
    await endCurrentMeeting();
    const second = await ingest(captionBatch(entry('b', 'Hai', 2_000)), { ...ctx, now: 2_000 });
    await endCurrentMeeting();
    const gone = await ingest({ meetingKey: 'meet:xxx-yyyy-zzz', source: 'caption', entries: [entry('c', 'Ba', 3_000)] }, { ...ctx, now: 3_000 });
    await deleteMeeting(gone.id);

    const file = await exportAllData(9_999);
    expect(file).toMatchObject({ format: 'meeting-assistant-export', version: 1, exportedAt: 9_999 });
    expect(file.meetings.map((m) => m.id)).toEqual([first.id, second.id]);
    expect(JSON.stringify(file)).not.toContain('sk-ant-secret');
  });

  test('deleteAllMeetings removes everything and broadcasts', async () => {
    const channel = new BroadcastChannel(MEETINGS_CHANNEL);
    const messages: unknown[] = [];
    channel.onmessage = (event) => messages.push(event.data);
    try {
      await ingest(captionBatch(entry('a', 'Hello', Date.now())), ctx);
      await deleteAllMeetings();
      expect(await listMeetings()).toEqual([]);
      expect(await browser.storage.local.get(KEYS.currentMeetingId)).toEqual({});
      await vi.waitFor(() => expect(messages).toContainEqual({ type: 'updated', id: '*' }), { timeout: 1_000 });
    } finally {
      channel.close();
    }
  });
});

import { describe, expect, test } from 'vitest';
import {
  appendSummary,
  applyEntries,
  captionDelta,
  createMeeting,
  formatClock,
  formatElapsed,
  timeLabel,
  isSameUtterance,
  meetingDurationMs,
  searchMeetings,
  tombstone,
  MEETING_IDLE_MS,
  migrateLegacy,
  pickActiveMeeting,
  toMarkdown,
} from '../src/lib/meeting';
import type { IncomingEntry, Meeting } from '../src/lib/types';

const startedAt = Date.UTC(2026, 0, 1);

function makeMeeting(overrides: Partial<Meeting> = {}): Meeting {
  return { ...createMeeting({ meetingKey: 'meet:abc-defg-hij', lang: 'vi-VN', startedAt }), ...overrides };
}

function entry(sourceEntryId: string, text: string, at = startedAt): IncomingEntry {
  return { sourceEntryId, text, at, final: true };
}

describe('formatElapsed', () => {
  test.each([
    [0, '00:00'],
    [65_000, '01:05'],
    [3_725_000, '1:02:05'],
    [-1_000, '00:00'],
  ])('formats %i ms as %s', (ms, expected) => {
    expect(formatElapsed(ms)).toBe(expected);
  });
});

describe('isSameUtterance', () => {
  test.each([
    ['Alo.', 'Alo 1.'],
    ['Alo 1.', 'Alo 1, 2, 4.'],
    ['Alo 1, 2, 4.', 'Alo 1 2 4 alo.'],
    ['Alo 1 2 4 alo.', 'Alo 1 2 4 alo alo.'],
    ['Alo 1 2 4 alo alo.', 'Alo 1 2 3 4 alo alo.'],
  ])(
    'treats "%s" and its revision "%s" as the same utterance',
    (previous, revision) => {
      expect(isSameUtterance(previous, revision)).toBe(true);
    },
  );

  test('rejects a different opening after a long utterance', () => {
    expect(isSameUtterance('The agenda begins with a review of our previous decisions.', 'Please welcome our guests.')).toBe(false);
  });
});

describe('applyEntries', () => {
  test('inserts entries in timestamp order, ignoring empty text and setting updatedAt', () => {
    const meeting = makeMeeting();
    const now = startedAt + 5_000;
    const updated = applyEntries(meeting, 'caption', [
      entry('later', 'Second', startedAt + 2_000),
      entry('empty', ''),
      entry('blank', ' \t\n '),
      entry('earlier', 'First', startedAt + 1_000),
    ], now);

    expect(updated.entries).toMatchObject([
      { source: 'caption', sourceEntryId: 'earlier', text: 'First', at: startedAt + 1_000 },
      { source: 'caption', sourceEntryId: 'later', text: 'Second', at: startedAt + 2_000 },
    ]);
    expect(updated.updatedAt).toBe(now);
    expect(meeting.entries).toEqual([]);
    expect(meeting.updatedAt).toBe(startedAt);
  });

  test('updates the matching entry without duplicating it or mutating the original meeting', () => {
    const meeting = applyEntries(makeMeeting(), 'caption', [entry('line', 'Draft')], startedAt);
    const original = structuredClone(meeting);
    const now = startedAt + 1_000;

    const updated = applyEntries(meeting, 'caption', [entry('line', 'Revised', now)], now);

    expect(updated).not.toBe(meeting);
    expect(updated.entries).toEqual([{ ...original.entries[0], text: 'Revised' }]);
    expect(updated.updatedAt).toBe(now);
    expect(meeting).toEqual(original);
  });

  test('keeps entries with the same sourceEntryId from different sources', () => {
    const meeting = applyEntries(makeMeeting(), 'caption', [entry('line', 'Caption')], startedAt);
    const now = startedAt + 1_000;
    const updated = applyEntries(meeting, 'mic', [entry('line', 'Microphone', now)], now);

    expect(updated.entries).toMatchObject([
      { source: 'caption', sourceEntryId: 'line', text: 'Caption' },
      { source: 'mic', sourceEntryId: 'line', text: 'Microphone' },
    ]);
  });

  test('returns the identical meeting when the batch makes no changes', () => {
    const meeting = applyEntries(makeMeeting(), 'caption', [entry('line', 'Same text')], startedAt);

    expect(applyEntries(meeting, 'caption', [entry('line', ' Same text '), entry('blank', ' ')], startedAt + 1_000))
      .toBe(meeting);
  });
});

describe('pickActiveMeeting', () => {
  const now = startedAt + MEETING_IDLE_MS + 1_000;
  const inactive = [
    makeMeeting({ updatedAt: now, endedAt: now }),
    makeMeeting({ updatedAt: now, deletedAt: now }),
    makeMeeting({ updatedAt: now - MEETING_IDLE_MS - 1 }),
  ];

  test('returns the most recently updated active meeting', () => {
    const older = makeMeeting({ updatedAt: now - 500 });
    const newer = makeMeeting({ updatedAt: now - 100 });

    expect(pickActiveMeeting([older, ...inactive, newer], now)).toBe(newer);
  });

  test('returns undefined when there are no active meetings', () => {
    expect(pickActiveMeeting(inactive, now)).toBeUndefined();
    expect(pickActiveMeeting([], now)).toBeUndefined();
  });
});

describe('toMarkdown', () => {
  test('replaces both self labels using the explicit name or the meeting name', () => {
    const meeting = applyEntries(makeMeeting({ selfName: 'Linh' }), 'caption', [
      { ...entry('vi-self', 'Xin chào'), speaker: 'Bạn' },
      { ...entry('en-self', 'Hello'), speaker: 'You' },
      { ...entry('guest', 'Hi'), speaker: 'Pat' },
    ], startedAt);

    const explicit = toMarkdown(meeting, { selfName: 'Minh' });
    expect(explicit).toContain('**Minh:** Xin chào');
    expect(explicit).toContain('**Minh:** Hello');
    expect(explicit).toContain('**Pat:** Hi');

    const fallback = toMarkdown(meeting);
    expect(fallback).toContain('**Linh:** Xin chào');
    expect(fallback).toContain('**Linh:** Hello');
    expect(fallback).toContain('**Pat:** Hi');
  });

  test('includes a summary only when one exists and summaries are enabled', () => {
    const meeting = makeMeeting({ summaries: [
      { templateId: 'content', provider: 'anthropic', model: 'example', createdAt: startedAt, text: 'Agreed to follow up.' },
    ] });

    expect(toMarkdown(meeting)).toContain('## Tóm tắt\n\nAgreed to follow up.');
    expect(toMarkdown(meeting, { withSummary: true })).toContain('## Tóm tắt');
    expect(toMarkdown(meeting, { withSummary: false })).not.toContain('## Tóm tắt');
    expect(toMarkdown(makeMeeting(), { withSummary: true })).not.toContain('## Tóm tắt');
  });

  test('uses elapsed times for notes and transcript and filters by primarySource', () => {
    let meeting = makeMeeting({
      primarySource: 'caption',
      notes: [{ id: 'note', at: startedAt + 65_000, text: 'Follow-up' }],
    });
    meeting = applyEntries(meeting, 'caption', [entry('caption', 'Caption text', startedAt + 3_725_000)], startedAt);
    meeting = applyEntries(meeting, 'mic', [entry('mic', 'Microphone text', startedAt + 2_000)], startedAt);

    const markdown = toMarkdown(meeting);
    expect(markdown).toContain('- [01:05] Follow-up');
    expect(markdown).toContain('- [1:02:05] Caption text');
    expect(markdown).not.toContain('Microphone text');
    expect(toMarkdown({ ...meeting, primarySource: undefined })).toContain('- [00:02] Microphone text');
  });

  test('shows placeholders when notes and transcript are empty', () => {
    const markdown = toMarkdown(makeMeeting());

    expect(markdown).toContain('## Ghi chú\n\n_(trống)_');
    expect(markdown).toContain('## Transcript\n\n_(trống)_');
  });
});

describe('migrateLegacy', () => {
  test('returns null for missing or empty legacy data', () => {
    expect(migrateLegacy(undefined, undefined, undefined)).toBeNull();
    expect(migrateLegacy({ startTime: null, transcript: [], notes: [], summary: '' }, [], undefined)).toBeNull();
  });

  test('migrates captions, microphone transcript, notes, and the summary', () => {
    const meeting = migrateLegacy({
      startTime: startedAt,
      transcript: [{ t: 2_000, text: 'From microphone' }],
      notes: [{ t: 3_000, text: 'Follow-up' }],
      summary: 'Legacy summary',
    }, [{ id: 'caption', at: startedAt + 1_000, speaker: 'Pat', text: 'From Meet' }], 'Linh');

    expect(meeting).not.toBeNull();
    expect(meeting?.meetingKey).toMatch(/^meet:legacy-/);
    expect(meeting?.entries).toMatchObject([
      { source: 'caption', sourceEntryId: 'caption', at: startedAt + 1_000, speaker: 'Pat', text: 'From Meet' },
      { source: 'mic', at: startedAt + 2_000, text: 'From microphone' },
    ]);
    expect(meeting?.notes).toMatchObject([{ at: startedAt + 3_000, text: 'Follow-up' }]);
    expect(meeting?.summaries[0]?.text).toBe('Legacy summary');
    expect(meeting?.endedAt).toBe(startedAt + 3_000);
  });

  test('uses a mic key without captions and ends at the latest transcript entry', () => {
    const meeting = migrateLegacy({
      startTime: startedAt,
      transcript: [{ t: 4_000, text: 'Last words' }],
      notes: [{ t: 1_000, text: 'Earlier note' }],
    }, [], undefined);

    expect(meeting?.meetingKey).toMatch(/^mic:legacy-/);
    expect(meeting?.endedAt).toBe(startedAt + 4_000);
  });
});

describe('captionDelta', () => {
  test('returns the whole text when nothing is committed yet', () => {
    expect(captionDelta('', '  Alo một hai ba ')).toBe('Alo một hai ba');
  });

  test('returns only the words spoken after the committed part of a growing Meet block', () => {
    const base = 'Alo Alo Alo Anh Dũng ăn cơm.';
    expect(captionDelta(base, 'Alo Alo Alo Anh Dũng ăn cơm. Hết hạn mức rồi')).toBe('Hết hạn mức rồi');
  });

  test('ignores punctuation Meet adds to the committed part afterwards', () => {
    expect(captionDelta('Hôm nay mình họp về kế hoạch', 'Hôm nay, mình họp về kế hoạch. Anh Long gửi bảng giá')).toBe('Anh Long gửi bảng giá');
  });

  test('still finds the new part when Meet trims the start of a long block', () => {
    const base = 'một hai ba bốn năm sáu bảy tám chín mười';
    expect(captionDelta(base, 'bảy tám chín mười mười một mười hai')).toBe('mười một mười hai');
  });

  test('returns empty when Meet only revised the committed part', () => {
    expect(captionDelta('Alo một hai ba', 'Alo một hai ba.')).toBe('');
  });

  test('does not repeat the old part when Meet heavily revises its last words', () => {
    // Nhật ký thật: lời cũ bị Meet sửa đuôi sau khi đã chốt → trước đây lặp lại cả đoạn
    expect(captionDelta('Sao rồi anh hôm nay', 'Sao rồi anh nó bảo gì 106 triệu')).toBe('gì 106 triệu');
    expect(captionDelta('alo 1 2 3 4 5 Hôm nay', 'alo 1, 2, 3, 4, 5 Hôm qua. Tôi có đẹp trai không?')).toBe('Tôi có đẹp trai không?');
  });

  test('treats the text as new when the committed words are gone entirely', () => {
    expect(captionDelta('nội dung cũ hoàn toàn', 'chủ đề khác hẳn')).toBe('chủ đề khác hẳn');
  });
});

describe('time modes', () => {
  test('formatClock gives local HH:mm:ss', () => {
    const at = new Date(2026, 11, 2, 9, 5, 7).getTime();
    expect(formatClock(at)).toBe('09:05:07');
  });

  test('timeLabel switches between elapsed and clock time', () => {
    const start = new Date(2026, 11, 2, 9, 0, 0).getTime();
    const at = start + 65_000;
    expect(timeLabel(at, start, 'elapsed')).toBe('01:05');
    expect(timeLabel(at, start, 'clock')).toBe('09:01:05');
  });

  test('toMarkdown uses the requested time mode', () => {
    const start = new Date(2026, 11, 2, 9, 0, 0).getTime();
    const meeting = applyEntries(
      { ...createMeeting({ meetingKey: 'meet:abc-defg-hij', lang: 'vi-VN', startedAt: start }) },
      'caption',
      [{ sourceEntryId: 'a', at: start + 65_000, speaker: 'An', text: 'Xin chào', final: true }],
      start,
    );
    expect(toMarkdown(meeting)).toContain('- [01:05] **An:** Xin chào');
    expect(toMarkdown(meeting, { timeMode: 'clock' })).toContain('- [09:01:05] **An:** Xin chào');
  });
});

describe('history helpers', () => {
  const base = () =>
    applyEntries(
      makeMeeting({ title: 'Họp giá phòng' }),
      'caption',
      [
        { sourceEntryId: 'a', at: startedAt + 10_000, speaker: 'An', text: 'Chốt giá phòng tháng sau', final: true },
        { sourceEntryId: 'b', at: startedAt + 90_000, speaker: 'Bình', text: 'Gửi bảng giá trước thứ sáu', final: true },
      ],
      startedAt,
    );

  test('meetingDurationMs uses endedAt, else the last activity', () => {
    expect(meetingDurationMs(base())).toBe(90_000);
    expect(meetingDurationMs({ ...base(), endedAt: startedAt + 120_000 })).toBe(120_000);
    expect(meetingDurationMs(makeMeeting())).toBe(0);
  });

  test('searchMeetings matches title, transcript, speaker, notes and summary, ignoring case/punctuation', () => {
    const m = appendSummary({ ...base(), notes: [{ id: 'n', at: startedAt, text: 'Nhắc khách VIP' }] }, { templateId: 'content', provider: 'anthropic', model: 'x', text: 'Quyết định: tăng giá 10%' }, startedAt);
    const other = makeMeeting({ title: 'Họp nhân sự' });
    expect(searchMeetings([m, other], '').map((h) => h.meeting)).toEqual([m, other]);
    expect(searchMeetings([m, other], 'GIÁ PHÒNG!').map((h) => h.meeting)).toEqual([m]);
    expect(searchMeetings([m, other], 'bình thứ sáu')[0]?.snippet).toBe('Bình: Gửi bảng giá trước thứ sáu');
    expect(searchMeetings([m, other], 'vip')[0]?.snippet).toBe('Nhắc khách VIP');
    expect(searchMeetings([m, other], 'tăng giá')).toHaveLength(1);
    expect(searchMeetings([m, other], 'nhân sự').map((h) => h.meeting)).toEqual([other]);
    expect(searchMeetings([m, other], 'không có từ này')).toEqual([]);
  });

  test('appendSummary keeps earlier summaries', () => {
    const once = appendSummary(base(), { templateId: 'content', provider: 'anthropic', model: 'x', text: 'A' }, startedAt + 1);
    const twice = appendSummary(once, { templateId: 'content', provider: 'anthropic', model: 'x', text: 'B' }, startedAt + 2);
    expect(twice.summaries.map((s) => s.text)).toEqual(['A', 'B']);
    expect(twice.updatedAt).toBe(startedAt + 2);
  });

  test('tombstone removes all content but keeps id, key and deletedAt', () => {
    const m = { ...base(), notes: [{ id: 'n', at: startedAt, text: 'bí mật' }] };
    const t = tombstone(m, startedAt + 5);
    expect(t).toMatchObject({ id: m.id, meetingKey: m.meetingKey, deletedAt: startedAt + 5, updatedAt: startedAt + 5, title: '', entries: [], notes: [], summaries: [] });
    expect(JSON.stringify(t)).not.toContain('bí mật');
    expect(JSON.stringify(t)).not.toContain('Chốt giá');
  });
});

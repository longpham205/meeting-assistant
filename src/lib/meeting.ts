// Logic thuần về cuộc họp — không đụng tới trình duyệt, có test trong tests/meeting.test.ts
import type { IncomingEntry, Lang, Meeting, Note, Platform, SourceKind, Summary, TranscriptEntry } from './types';

/** Nhãn Meet dùng cho chính người dùng. */
export const SELF_LABELS = ['Bạn', 'You'];

/** Không có hoạt động quá lâu → coi như cuộc họp mới dù cùng link (họp định kỳ). */
export const MEETING_IDLE_MS = 2 * 60 * 60 * 1000;

export const newId = (): string => crypto.randomUUID();

/** ms → "mm:ss" hoặc "h:mm:ss". */
export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${m}:${sec}` : `${m}:${sec}`;
}

/** Cách hiển thị mốc thời gian: tính từ lúc bắt đầu ghi, hoặc giờ thực trên đồng hồ. */
export type TimeMode = 'elapsed' | 'clock';

/** ms epoch → "HH:mm:ss" theo giờ máy. */
export function formatClock(at: number): string {
  const d = new Date(at);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
}

export function timeLabel(at: number, startedAt: number, mode: TimeMode): string {
  return mode === 'clock' ? formatClock(at) : formatElapsed(at - startedAt);
}

/** Chữ thường, bỏ dấu câu, gộp khoảng trắng — để so câu khi Meet sửa dấu câu liên tục. */
export const normalizeText = (s: string): string =>
  s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();

/**
 * Câu mới có phải là bản sửa của câu cũ (cùng một lượt nói) không.
 * Câu còn ngắn → Meet đang sửa dần → cùng câu. Câu dài mà phần đầu khác hẳn → Meet đã cắt bớt → câu mới.
 */
export function isSameUtterance(oldText: string, newText: string): boolean {
  const a = normalizeText(oldText);
  if (a.length < 30) return true;
  const head = a.split(' ').slice(0, 2).join(' ');
  return normalizeText(newText).startsWith(head);
}

/** Khối phụ đề không đổi lâu hơn chừng này → phần nói tiếp theo là câu mới (Meet gom lời cùng một người vào một khối). */
export const CAPTION_PAUSE_MS = 4000;

/**
 * Phần mới của `text` sau đoạn `base` đã chốt (cùng một khối phụ đề đang dài ra).
 * Dò theo vài từ cuối của `base` (bỏ dấu câu) nên chịu được việc Meet sửa dấu câu / cắt bớt phần đầu khối.
 * Không tìm thấy mốc → coi cả `text` là mới.
 */
export function captionDelta(base: string, text: string): string {
  const baseWords = normalizeText(base).split(' ').filter(Boolean);
  if (!baseWords.length) return text.trim();
  const words = text.trim().split(/\s+/).filter(Boolean);
  const normWords = words.map(normalizeText);
  const anchor = baseWords.slice(-3);
  for (let i = normWords.length - anchor.length; i >= 0; i--) {
    if (anchor.every((w, k) => normWords[i + k] === w)) return words.slice(i + anchor.length).join(' ');
  }
  // Không thấy mốc: Meet đã sửa mạnh mấy từ cuối của đoạn cũ (hay gặp khi âm thanh lẫn tạp).
  // Nếu phần lớn đoạn cũ vẫn còn nguyên ở đầu khối → lời mới là phần sau độ dài đoạn cũ (có thể lệch 1–2 từ, nhưng không lặp cả đoạn).
  let common = 0;
  while (common < baseWords.length && normWords[common] === baseWords[common]) common++;
  if (common >= Math.ceil(baseWords.length / 2)) return words.slice(Math.max(common, baseWords.length)).join(' ');
  return text.trim();
}

export function platformOfKey(meetingKey: string): Platform {
  const p = meetingKey.split(':')[0];
  return p === 'meet' || p === 'teams' || p === 'mic' ? p : 'other';
}

export function createMeeting(init: {
  meetingKey: string;
  lang: Lang;
  startedAt: number;
  selfName?: string;
}): Meeting {
  return {
    id: newId(),
    meetingKey: init.meetingKey,
    title: `Họp ${new Date(init.startedAt).toLocaleString('vi-VN')}`,
    platform: platformOfKey(init.meetingKey),
    lang: init.lang,
    startedAt: init.startedAt,
    selfName: init.selfName,
    entries: [],
    notes: [],
    summaries: [],
    updatedAt: init.startedAt,
    syncPolicy: 'local',
  };
}

/** Trong các cuộc họp cùng meetingKey, chọn cuộc họp còn đang diễn ra (nếu có). */
export function pickActiveMeeting(candidates: Meeting[], now: number): Meeting | undefined {
  return candidates
    .filter((m) => !m.endedAt && !m.deletedAt && now - m.updatedAt < MEETING_IDLE_MS)
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

/**
 * Áp các câu mới của một nguồn vào cuộc họp (trả về bản mới, không sửa bản cũ).
 * Cùng (source, sourceEntryId) → cập nhật; câu rỗng → bỏ qua.
 */
export function applyEntries(meeting: Meeting, source: SourceKind, incoming: IncomingEntry[], now: number): Meeting {
  const entries = [...meeting.entries];
  const index = new Map(entries.map((e, i) => [`${e.source}\u0000${e.sourceEntryId}`, i]));
  let changed = false;
  for (const inc of incoming) {
    const text = inc.text.trim();
    if (!text) continue;
    const key = `${source}\u0000${inc.sourceEntryId}`;
    const i = index.get(key);
    const old = i === undefined ? undefined : entries[i];
    if (i !== undefined && old) {
      if (old.text === text && old.speaker === inc.speaker && old.speakerLabel === inc.speakerLabel) continue;
      entries[i] = { ...old, text, speaker: inc.speaker, speakerLabel: inc.speakerLabel };
    } else {
      const entry: TranscriptEntry = {
        id: newId(),
        source,
        sourceEntryId: inc.sourceEntryId,
        at: inc.at,
        speaker: inc.speaker,
        speakerLabel: inc.speakerLabel,
        text,
      };
      index.set(key, entries.length);
      entries.push(entry);
    }
    changed = true;
  }
  if (!changed) return meeting;
  entries.sort((a, b) => a.at - b.at);
  return { ...meeting, entries, updatedAt: now };
}

export function addNote(meeting: Meeting, text: string, now: number): Meeting {
  const note: Note = { id: newId(), at: now, text: text.trim() };
  return { ...meeting, notes: [...meeting.notes, note], updatedAt: now };
}

/** Câu được hiển thị/tóm tắt: nếu có primarySource thì chỉ lấy nguồn đó. */
export function visibleEntries(meeting: Meeting): TranscriptEntry[] {
  if (!meeting.primarySource) return meeting.entries;
  return meeting.entries.filter((e) => e.source === meeting.primarySource);
}

/** Đổi "Bạn"/"You" thành tên thật khi xuất file. */
export function displaySpeaker(speaker: string | undefined, selfName: string | undefined): string | undefined {
  if (speaker && selfName && SELF_LABELS.includes(speaker)) return selfName;
  return speaker;
}

export function latestSummary(meeting: Meeting): string {
  return meeting.summaries.at(-1)?.text ?? '';
}

/** Thêm một bản tóm tắt (giữ các bản cũ). */
export function appendSummary(meeting: Meeting, summary: Omit<Summary, 'createdAt'>, now: number): Meeting {
  return { ...meeting, summaries: [...meeting.summaries, { ...summary, createdAt: now }], updatedAt: now };
}

/** Thời lượng: tới lúc kết thúc, hoặc tới hoạt động cuối cùng nếu chưa kết thúc. */
export function meetingDurationMs(meeting: Meeting): number {
  const last = Math.max(
    meeting.startedAt,
    ...meeting.entries.map((e) => e.at),
    ...meeting.notes.map((n) => n.at),
  );
  return Math.max(0, (meeting.endedAt ?? last) - meeting.startedAt);
}

export interface SearchHit {
  meeting: Meeting;
  /** Đoạn chữ khớp đầu tiên (để hiển thị), không có nếu chỉ khớp tiêu đề. */
  snippet?: string;
}

/**
 * Tìm trong tiêu đề, transcript (cả tên người nói), ghi chú, tóm tắt. Không phân biệt hoa/thường và dấu câu.
 * Truy vấn rỗng → trả về tất cả. Mỗi từ trong truy vấn phải xuất hiện ở đâu đó trong cuộc họp.
 */
export function searchMeetings(meetings: Meeting[], query: string): SearchHit[] {
  const terms = normalizeText(query).split(' ').filter(Boolean);
  if (!terms.length) return meetings.map((meeting) => ({ meeting }));
  const hits: SearchHit[] = [];
  for (const meeting of meetings) {
    const parts = [
      ...meeting.entries.map((e) => (e.speaker ? `${e.speaker}: ${e.text}` : e.text)),
      ...meeting.notes.map((n) => n.text),
      ...meeting.summaries.map((s) => s.text),
    ];
    const haystack = normalizeText([meeting.title, ...parts].join(' \n '));
    if (!terms.every((t) => haystack.includes(t))) continue;
    const snippet = parts.find((p) => terms.some((t) => normalizeText(p).includes(t)));
    hits.push({ meeting, snippet: snippet && snippet.length > 160 ? `${snippet.slice(0, 157)}…` : snippet });
  }
  return hits;
}

/**
 * Xoá một cuộc họp: bỏ hết nội dung, chỉ giữ khung có deletedAt
 * (để giai đoạn 7 đồng bộ được việc xoá sang máy khác mà không giữ lại dữ liệu đã xoá).
 */
export function tombstone(meeting: Meeting, now: number): Meeting {
  return {
    ...meeting,
    title: '',
    selfName: undefined,
    entries: [],
    notes: [],
    summaries: [],
    externalRefs: undefined,
    deletedAt: now,
    updatedAt: now,
  };
}

/** Xuất Markdown: Tóm tắt (tuỳ chọn) → Ghi chú → Transcript. */
export function toMarkdown(
  meeting: Meeting,
  opts: { selfName?: string; withSummary?: boolean; timeMode?: TimeMode } = {},
): string {
  const { withSummary = true, timeMode = 'elapsed' } = opts;
  const selfName = opts.selfName || meeting.selfName;
  const t = (at: number) => timeLabel(at, meeting.startedAt, timeMode);
  const date = new Date(meeting.startedAt).toLocaleString('vi-VN');
  const summaryText = latestSummary(meeting);
  const summary = withSummary && summaryText ? `## Tóm tắt\n\n${summaryText}\n\n` : '';
  const notes = meeting.notes.map((n) => `- [${t(n.at)}] ${n.text}`).join('\n');
  const transcript = visibleEntries(meeting)
    .map((e) => {
      const who = displaySpeaker(e.speaker, selfName) ?? e.speakerLabel;
      return `- [${t(e.at)}] ${who ? `**${who}:** ` : ''}${e.text}`;
    })
    .join('\n');
  return `# Cuộc họp ${date}\n\n${summary}## Ghi chú\n\n${notes || '_(trống)_'}\n\n## Transcript\n\n${transcript || '_(trống)_'}\n`;
}

/** Dữ liệu 0.4 trong chrome.storage.local. */
export interface LegacySession {
  startTime: number | null;
  lang?: Lang;
  transcript?: { t: number; text: string }[];
  notes?: { t: number; text: string }[];
  summary?: string;
}
export interface LegacyCaption {
  id: string;
  at: number;
  speaker: string;
  text: string;
}

/** Chuyển dữ liệu 0.4 (một cuộc họp) sang Meeting. Không có gì để chuyển → null. */
export function migrateLegacy(
  session: LegacySession | undefined,
  captions: LegacyCaption[] | undefined,
  selfName: string | undefined,
): Meeting | null {
  const caps = captions ?? [];
  const mic = session?.transcript ?? [];
  const notes = session?.notes ?? [];
  if (!caps.length && !mic.length && !notes.length && !session?.summary) return null;

  const startedAt =
    session?.startTime ?? (caps.length ? Math.min(...caps.map((c) => c.at)) : Date.now());
  let meeting = createMeeting({
    meetingKey: `${caps.length ? 'meet' : 'mic'}:legacy-${startedAt}`,
    lang: session?.lang ?? 'vi-VN',
    startedAt,
    selfName,
  });
  meeting = applyEntries(
    meeting,
    'caption',
    caps.map((c) => ({ sourceEntryId: c.id, at: c.at, speaker: c.speaker, text: c.text, final: true })),
    startedAt,
  );
  meeting = applyEntries(
    meeting,
    'mic',
    mic.map((e, i) => ({ sourceEntryId: `legacy-${i}`, at: startedAt + e.t, text: e.text, final: true })),
    startedAt,
  );
  meeting = {
    ...meeting,
    notes: notes.map((n) => ({ id: newId(), at: startedAt + n.t, text: n.text })),
    summaries: session?.summary
      ? [{ templateId: 'content', provider: 'anthropic', model: 'unknown', createdAt: startedAt, text: session.summary }]
      : [],
  };
  const lastAt = Math.max(startedAt, ...meeting.entries.map((e) => e.at), ...meeting.notes.map((n) => n.at));
  return { ...meeting, endedAt: lastAt, updatedAt: lastAt };
}

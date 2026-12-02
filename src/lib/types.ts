// Mô hình dữ liệu dùng chung — xem docs/architecture.md#mô-hình-dữ-liệu-mục-tiêu

export type Lang = 'vi-VN' | 'en-US';
export type SourceKind = 'caption' | 'mic' | 'tab-audio' | 'bot';
export type Platform = 'meet' | 'teams' | 'mic' | 'other';
export type SyncPolicy = 'local' | 'backup' | 'shared';

/** Trường cho đồng bộ (giai đoạn 7) — có từ giai đoạn 0 để khỏi phải chuyển đổi dữ liệu sau này. */
export interface Syncable {
  updatedAt: number;
  /** Xoá mềm, để việc xoá lan sang máy khác khi đồng bộ. */
  deletedAt?: number;
  syncPolicy: SyncPolicy;
}

export interface TranscriptEntry {
  id: string;
  source: SourceKind;
  /** Id do nguồn đặt; cùng (source, sourceEntryId) = cập nhật câu đang nói dở. */
  sourceEntryId: string;
  /** ms epoch */
  at: number;
  speaker?: string;
  /** "Người 1"… khi nguồn chỉ phân biệt theo giọng. */
  speakerLabel?: string;
  speakerConfidence?: 'high' | 'low';
  text: string;
}

export interface Note {
  id: string;
  at: number;
  text: string;
}

export interface Summary {
  templateId: string;
  provider: string;
  model: string;
  createdAt: number;
  text: string;
  data?: unknown;
}

export interface Meeting extends Syncable {
  id: string;
  /** `${platform}:${code}` — vd. "meet:abc-defg-hij". Không duy nhất: link họp định kỳ dùng lại nhiều lần. */
  meetingKey: string;
  title: string;
  platform: Platform;
  lang: Lang;
  startedAt: number;
  endedAt?: number;
  selfName?: string;
  /** Nguồn hiển thị khi có nhiều nguồn; không đặt = hiện tất cả. */
  primarySource?: SourceKind;
  externalRefs?: { botSessionId?: string; driveFileId?: string };
  entries: TranscriptEntry[];
  notes: Note[];
  summaries: Summary[];
}

/** Một câu do nguồn đẩy vào. */
export interface IncomingEntry {
  sourceEntryId: string;
  at: number;
  speaker?: string;
  speakerLabel?: string;
  text: string;
  /** false = câu còn đang được sửa (nói dở). */
  final: boolean;
}

export interface IncomingBatch {
  meetingKey: string;
  source: SourceKind;
  entries: IncomingEntry[];
}

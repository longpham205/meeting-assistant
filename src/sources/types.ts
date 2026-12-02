// Nguồn transcript dạng plug-in (ADR-0007). Thêm nguồn mới = thêm một file trong sources/.
import type { IncomingBatch, Lang, SourceKind } from '../lib/types';

export interface SourceStatus {
  state: 'starting' | 'live' | 'error' | 'stopped';
  message?: string;
}

export interface TranscriptSource {
  readonly kind: SourceKind;
  start(ctx: { meetingKey: string; lang: Lang }): Promise<void>;
  stop(): Promise<void>;
  /** Câu mới hoặc bản sửa của câu cũ (cùng sourceEntryId). final=false: câu đang nói dở. */
  onEntries(cb: (batch: IncomingBatch) => void): void;
  onStatus(cb: (status: SourceStatus) => void): void;
}

/** "Ai đang nói" lấy từ giao diện (đèn sáng, biểu tượng mic) — giai đoạn 8. */
export interface SpeakerActivitySource {
  onActivity(cb: (e: { at: number; name: string; speaking: boolean }) => void): void;
}

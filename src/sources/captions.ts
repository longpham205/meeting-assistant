// Nguồn "phụ đề nền tảng họp": content script (platforms/*) gửi message về background, nguồn này phát lại thành lô câu.
// Content script không ghi được IndexedDB của extension (ADR-0003) nên phụ đề phải đi qua đây.
import { browser } from 'wxt/browser';
import type { IncomingBatch } from '../lib/types';
import type { SourceStatus, TranscriptSource } from './types';

export interface CaptionsMessage {
  type: 'captions';
  batch: IncomingBatch;
}

export const isCaptionsMessage = (m: unknown): m is CaptionsMessage =>
  typeof m === 'object' && m !== null && (m as { type?: unknown }).type === 'captions';

export class CaptionMessageSource implements TranscriptSource {
  readonly kind = 'caption' as const;
  private entriesCb: (batch: IncomingBatch) => void = () => {};

  constructor() {
    // Đăng ký ngay khi tạo (top-level trong background) để service worker được đánh thức bởi message.
    browser.runtime.onMessage.addListener((message) => {
      if (isCaptionsMessage(message)) this.entriesCb(message.batch);
    });
  }

  onEntries(cb: (batch: IncomingBatch) => void): void {
    this.entriesCb = cb;
  }

  // Content script tự điều khiển; nguồn này chỉ nhận.
  onStatus(_cb: (s: SourceStatus) => void): void {}
  async start(): Promise<void> {}
  async stop(): Promise<void> {}
}

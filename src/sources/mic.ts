// Nguồn "micro của người dùng" — Web Speech API của Chrome (cần Internet). Chạy trong side panel.
import type { IncomingBatch, Lang } from '../lib/types';
import type { SourceStatus, TranscriptSource } from './types';

// Web Speech API chưa có trong lib.dom chuẩn
interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly 0: { transcript: string };
}
interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export class MicSource implements TranscriptSource {
  readonly kind = 'mic' as const;
  private recognition: SpeechRecognitionLike | null = null;
  private running = false;
  private meetingKey = '';
  /** Mỗi lần khởi động lại, Chrome đánh số kết quả từ 0 → thêm số phiên để id không trùng. */
  private session = 0;
  private entriesCb: (batch: IncomingBatch) => void = () => {};
  private statusCb: (s: SourceStatus) => void = () => {};

  static isSupported(): boolean {
    return !!this.ctor();
  }

  private static ctor(): SpeechRecognitionCtor | undefined {
    const w = globalThis as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition;
  }

  onEntries(cb: (batch: IncomingBatch) => void): void {
    this.entriesCb = cb;
  }

  onStatus(cb: (s: SourceStatus) => void): void {
    this.statusCb = cb;
  }

  async start(ctx: { meetingKey: string; lang: Lang }): Promise<void> {
    const Ctor = MicSource.ctor();
    if (!Ctor) {
      this.statusCb({ state: 'error', message: 'Trình duyệt không hỗ trợ Web Speech API.' });
      return;
    }
    this.meetingKey = ctx.meetingKey;
    this.running = true;
    this.statusCb({ state: 'starting' });

    const rec = new Ctor();
    rec.lang = ctx.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (event) => {
      const entries = [];
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (!res) continue;
        entries.push({
          sourceEntryId: `${this.session}-${i}`,
          at: Date.now(),
          text: res[0].transcript.trim(),
          final: res.isFinal,
        });
      }
      if (entries.length) this.entriesCb({ meetingKey: this.meetingKey, source: 'mic', entries });
    };
    rec.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return; // onend tự chạy lại
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.running = false;
        this.statusCb({ state: 'error', message: 'not-allowed' });
        return;
      }
      if (event.error === 'network') {
        this.statusCb({ state: 'error', message: 'Lỗi mạng: nhận dạng giọng nói của Chrome cần Internet. Đang thử lại…' });
        return;
      }
      this.statusCb({ state: 'error', message: `Lỗi nhận dạng: ${event.error}` });
    };
    // Chrome tự ngắt sau một lúc im lặng → khởi động lại nếu vẫn đang ghi
    rec.onend = () => {
      if (!this.running) return;
      this.session++;
      try {
        rec.start();
      } catch (err) {
        console.error('[Meeting Assistant] mic restart failed:', err);
      }
    };

    try {
      rec.start();
    } catch (err) {
      this.running = false;
      this.statusCb({ state: 'error', message: `Không khởi động được: ${(err as Error).message}` });
      return;
    }
    this.recognition = rec;
    this.statusCb({ state: 'live' });
  }

  async stop(): Promise<void> {
    this.running = false;
    this.recognition?.stop();
    this.recognition = null;
    this.statusCb({ state: 'stopped' });
  }
}

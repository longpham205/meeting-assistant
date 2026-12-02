// Bộ chuyển đổi cho từng nền tảng họp, chạy trong content script (ADR-0007, ADR-0008).
// Thêm nền tảng = thêm một file trong platforms/ và đăng ký trong platforms/index.ts.
import type { MeetCapture } from '../lib/settings';
import type { IncomingEntry } from '../lib/types';

export interface PlatformAdapter {
  readonly id: 'meet' | 'teams';
  matches(url: URL): boolean;
  /** Mã phòng họp; null khi chưa ở trong phòng. meetingKey = `${id}:${code}`. */
  meetingCode(): string | null;
  /** Giao diện cuộc họp đã sẵn sàng (đã vào phòng, có thanh điều khiển). */
  isInMeeting(): boolean;
  /** Theo dõi phụ đề; trả về hàm huỷ theo dõi. */
  observeCaptions?(cb: (entries: IncomingEntry[]) => void): () => void;
  /** Bật/tắt phụ đề, chọn ngôn ngữ; trả về câu trạng thái cho side panel. */
  controlCaptions?(cfg: MeetCapture): Promise<string>;
  /** Gọi định kỳ: giữ trạng thái ẩn khung phụ đề (nền tảng có thể vẽ lại DOM). */
  applyHide?(hide: boolean): void;
  /** Tên của chính người dùng nếu đọc được từ giao diện. */
  detectSelfName?(): string | null;
  observeSpeakerActivity?(cb: (e: { at: number; name: string; speaking: boolean }) => void): () => void;
}

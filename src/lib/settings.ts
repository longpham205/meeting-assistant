// Khoá trong chrome.storage.local: cài đặt nhỏ + kênh lệnh với content script (docs/architecture.md)
import type { Lang } from './types';

export const KEYS = {
  /** Cuộc họp đang ghi/hiển thị trong side panel. */
  currentMeetingId: 'currentMeetingId',
  selfName: 'selfName',
  /** Ngôn ngữ đang chọn trong side panel (Lang). */
  lang: 'lang',
  /** Ô "Ẩn phụ đề trên Meet" (boolean). */
  hideCaptions: 'hideCaptions',
  /** Mốc thời gian: 'elapsed' (từ lúc ghi) | 'clock' (giờ thực). */
  timeMode: 'timeMode',
  anthropicKey: 'anthropicKey',
  /** Lệnh từ side panel cho content script: bật/tắt phụ đề, ngôn ngữ, ẩn khung. */
  meetCapture: 'meetCapture',
  /** Trạng thái content script báo về. */
  meetStatus: 'meetStatus',
  /** Dữ liệu 0.4 — chỉ đọc khi chuyển đổi. */
  legacySession: 'session',
  legacyCaptions: 'captions',
} as const;

export interface MeetCapture {
  on: boolean;
  lang: Lang;
  hide: boolean;
}

export interface MeetStatus {
  text: string;
  at: number;
}

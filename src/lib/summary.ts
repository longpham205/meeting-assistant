import { browser } from 'wxt/browser';
import { toMarkdown, type TimeMode } from './meeting';
import { KEYS } from './settings';
import type { Lang, Meeting } from './types';

export const SUMMARY_MODEL = 'claude-opus-5-5';

interface ClaudeResponse {
  error?: { message?: string };
  stop_reason?: string;
  content?: { type: string; text?: string }[];
}

export type SummaryResult = { text: string } | { error: string };

function summaryPrompt(lang: Lang): string {
  const language = lang === 'en-US' ? 'English' : 'tiếng Việt';
  return `Bạn là thư ký cuộc họp. Người dùng gửi ghi chú và transcript của một cuộc họp trong thẻ <transcript>. Transcript lấy từ phụ đề tự động nên có thể sai chính tả, lặp từ hoặc thiếu dấu câu; hãy hiểu theo ngữ cảnh.

Viết biên bản ngắn gọn bằng ${language}, gồm đúng các mục sau:
Tóm tắt: 3–5 câu về nội dung chính.
Quyết định: những điều đã chốt.
Việc cần làm: ai làm, làm gì, hạn (nếu có nhắc tới).
Còn bỏ ngỏ: câu hỏi hoặc vấn đề chưa giải quyết.

Chỉ dựa vào nội dung có trong transcript và ghi chú, không suy đoán thêm. Mục nào không có thông tin thì ghi "Không có". Trả về văn bản thuần, dùng gạch đầu dòng "-" trong từng mục, không dùng bảng hay ký hiệu markdown khác.`;
}

function apiErrorMessage(status: number, data: ClaudeResponse | null): string {
  if (status === 401) return 'API key không hợp lệ. Kiểm tra lại trong "Cài đặt AI".';
  if (status === 403) return 'API key không có quyền dùng model này.';
  if (status === 429) return 'Đang bị giới hạn tốc độ hoặc hết hạn mức. Thử lại sau ít phút.';
  if (status >= 500) return 'Máy chủ Claude đang bận hoặc lỗi. Thử lại sau.';
  return `Lỗi ${status}: ${data?.error?.message || 'không rõ'}`;
}

export async function requestSummary(key: string, lang: Lang, markdown: string): Promise<SummaryResult> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2026-10-21',
      'anthropic-beta': 'server-side-fallback-2026-07-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: SUMMARY_MODEL,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      fallbacks: 'default', // bị từ chối theo chính sách → API tự chạy lại bằng model dự phòng
      system: summaryPrompt(lang),
      messages: [{ role: 'user', content: `<transcript>\n${markdown}\n</transcript>` }],
    }),
  });
  const data: ClaudeResponse | null = await res.json().catch((error: unknown) => {
    if (res.ok) throw error;
    return null;
  });
  if (!res.ok) return { error: apiErrorMessage(res.status, data) };
  if (data?.stop_reason === 'refusal') {
    return { error: 'Claude từ chối tóm tắt nội dung này.' };
  }
  const text = data?.content?.filter((block) => block.type === 'text').map((block) => block.text).join('').trim();
  if (!text) return { error: 'Claude không trả về nội dung. Thử lại.' };
  return { text: data?.stop_reason === 'max_tokens' ? `${text}\n\n(…bị cắt do quá dài)` : text };
}

/** Claude API key đã lưu ở trang cài đặt ('' nếu chưa có). */
export async function getAnthropicKey(): Promise<string> {
  const saved = await browser.storage.local.get(KEYS.anthropicKey);
  const key = saved[KEYS.anthropicKey];
  return typeof key === 'string' ? key.trim() : '';
}

/** Tóm tắt một cuộc họp (đang ghi hoặc trong lịch sử). */
export function summarizeMeeting(
  meeting: Meeting,
  opts: { key: string; lang: Lang; selfName?: string; timeMode?: TimeMode },
): Promise<SummaryResult> {
  return requestSummary(opts.key, opts.lang, toMarkdown(meeting, { withSummary: false, selfName: opts.selfName, timeMode: opts.timeMode }));
}

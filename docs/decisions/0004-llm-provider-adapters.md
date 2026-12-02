# ADR-0004: Gọi nhiều nhà cung cấp AI qua 3 adapter, gọi thẳng từ extension

- **Trạng thái:** Đề xuất
- **Ngày:** 2026-12-01
- **Giai đoạn:** 3

## Bối cảnh

Người dùng muốn chọn Claude, ChatGPT, Gemini, Grok, Groq… Bản 0.4 gọi Claude API bằng `fetch` trực tiếp từ side panel, key người dùng tự nhập.

## Các lựa chọn

1. **SDK chính thức của từng hãng** — đúng chuẩn từng hãng; nhưng 5+ SDK làm extension nặng, một số SDK chặn chạy trong trình duyệt trừ khi bật cờ riêng.
2. **Thư viện trung gian đa nhà cung cấp** (vd. Vercel AI SDK) — một API chung; thêm phụ thuộc lớn, che mất chi tiết lỗi của từng hãng.
3. **Tự viết 3 adapter mỏng bằng `fetch`** — Anthropic, OpenAI-compatible (dùng chung cho OpenAI, xAI/Grok, Groq, DeepSeek, OpenRouter…), Gemini; một interface chung.
4. **Server trung gian giữ key** — an toàn nhất khi dùng chung key; nhưng cần vận hành server, ngoài phạm vi.

## Quyết định

Chọn **3**. Interface:

```ts
interface LlmProvider {
  id: string;                                   // 'anthropic' | 'openai-compatible:<name>' | 'gemini'
  complete(req: {
    system: string;
    messages: { role: 'user' | 'assistant'; content: string }[];
    maxTokens: number;
    jsonSchema?: object;                        // cho mẫu "Bàn giao nhiệm vụ"
  }): Promise<{ text: string; json?: unknown; stopReason: string }>;
  testConnection(): Promise<void>;              // ném lỗi có thông điệp tiếng Việt rõ ràng
}
```

Mặc định Claude dùng `claude-opus-5-5`; model các hãng khác cho tự gõ, có danh sách gợi ý.

## Hệ quả

- Thêm hãng mới tương thích OpenAI chỉ cần base URL + key, không sửa code.
- Mỗi adapter phải tự chuẩn hoá lỗi (401/403/429/5xx, bị từ chối) → có test với `fetch` giả lập.
- Key nằm trên máy người dùng, gửi thẳng tới hãng; chỉ ổn khi **mỗi người dùng key riêng** — xem [data-and-privacy.md](../data-and-privacy.md).
- Quyền domain từng hãng xin lúc người dùng bật (`optional_host_permissions`).

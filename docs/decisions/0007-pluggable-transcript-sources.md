# ADR-0007: Nguồn transcript dạng plug-in, một đường nạp dữ liệu chung, chừa chỗ cho bot

- **Trạng thái:** Chấp nhận (2026-12-02)
- **Ngày:** 2026-12-01
- **Giai đoạn:** 0 (dựng khung), 8–9 (thêm nguồn)

## Bối cảnh

Hiện có hai nguồn chữ (phụ đề Meet, micro) gộp với nhau ngay trong side panel. Sắp tới sẽ có thêm: phụ đề Teams, âm thanh tab + speech-to-text, và **bot họp** (dự án riêng, đang phát triển, sẽ nối vào sau). Mỗi nguồn khác nhau về cách lấy dữ liệu, nhưng đầu ra giống nhau: câu nói + thời gian + (có thể) người nói.

## Các lựa chọn

1. **Giữ như hiện tại, thêm nguồn nào sửa side panel nguồn đó** — nhanh lúc đầu; mỗi nguồn mới phải sửa lưu trữ, hiển thị, tóm tắt, dễ vỡ.
2. **Interface chung cho nguồn + một hàm `ingest()` duy nhất** — tốn thêm chút công ở giai đoạn 0; thêm nguồn sau này chỉ là thêm một file.

## Quyết định

Chọn **2**:

- `TranscriptSource` cho mọi nguồn chữ; `SpeakerActivitySource` cho nguồn "ai đang nói"; `PlatformAdapter` cho mỗi nền tảng họp trong content script. Định nghĩa trong [architecture.md](../architecture.md#nguồn-transcript-dạng-plug-in).
- Mọi nguồn đổ vào `ingest(meetingKey, source, entries)`; cuộc họp được nhận diện bằng `meetingKey = <platform>:<mã phòng>` để nhiều nguồn (kể cả bot) của cùng một cuộc họp ghép vào một bản ghi.
- Mỗi cuộc họp có `primarySource` để chống ghi trùng; nguồn phụ vẫn lưu, dùng khi nguồn chính mất.
- Bot nối vào qua hợp đồng có đánh phiên bản: [bot-integration.md](../bot-integration.md). Nếu API thật của bot khác, chỉ viết lớp chuyển đổi trong `sources/bot.ts`.

## Hệ quả

- Giai đoạn 0 phải port hai nguồn hiện có sang interface mới, và có test với một nguồn giả.
- Thêm Teams / âm thanh tab / bot không đụng tới lưu trữ, hiển thị, tóm tắt.
- Hợp đồng bot là *bản nháp* cho đến khi biết API thật của bot (Q5) — có thể phải chỉnh, nhưng chỉ ở phía `sources/bot.ts`.

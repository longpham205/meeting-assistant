# ADR-0008: Thứ tự hỗ trợ nền tảng họp và cách xác định người nói

- **Trạng thái:** Đề xuất
- **Ngày:** 2026-12-01
- **Giai đoạn:** 8

## Bối cảnh

Ngoài Google Meet, người dùng có thể họp bằng Teams, Zoom, Webex, Zalo… Rào cản chính:

1. **App cài trên máy** (Zoom/Teams desktop): extension không thấy gì — rào cản lớn nhất.
2. Phụ đề không phải lúc nào cũng có: admin tắt, gói miễn phí không có, không hỗ trợ tiếng Việt, hoặc nền tảng không có phụ đề (Zalo, Messenger…).
3. Mỗi nền tảng một giao diện → bộ selector riêng, công bảo trì nhân theo số nền tảng.
4. Danh sách phụ đề có thể chỉ giữ vài dòng gần nhất → phải đọc kịp.

Với nguồn không có tên người nói, có thể dựa vào **đèn "đang nói"** trên giao diện (ô video sáng viền, biểu tượng mic) để gán tên.

## Các lựa chọn

1. **Hỗ trợ từng nền tảng bằng đọc phụ đề** — miễn phí, có tên; nhưng chỉ cho nền tảng web có phụ đề, bảo trì nhiều.
2. **Thu âm thanh tab + speech-to-text cho mọi nền tảng** — chạy ở mọi trang họp web; tốn phí/phút, chỉ có "Người 1/2".
3. **Để bot lo mọi nền tảng** — bot không phụ thuộc người dùng họp bằng app gì; phụ thuộc tiến độ dự án bot.

## Quyết định

Kết hợp, theo thứ tự:

1. **Meet** — đọc phụ đề (đã có).
2. **Teams web** — khảo sát trước 1–2 giờ; khả thi thì làm bộ chuyển đổi đọc phụ đề.
3. **Thu âm thanh tab** — phương án dự phòng chung cho mọi trang họp web.
4. **Gán tên người nói từ đèn "đang nói"** — cho nguồn 3 và nền tảng có phụ đề không kèm tên; ưu tiên ghép nhãn giọng (diarization) với dòng thời gian đèn sáng trên **toàn cuộc họp** thay vì gán từng câu.
5. **Zoom, Webex và người dùng app cài máy** — để bot lo, không làm bộ chuyển đổi riêng trong extension (trừ khi có nhu cầu cụ thể).

## Hệ quả

- Mỗi nền tảng là một file trong `platforms/`, tuân theo `PlatformAdapter` ([ADR-0007](0007-pluggable-transcript-sources.md)).
- Thuật toán gán tên (`lib/speakers.ts`) là hàm thuần, test tự động được bằng dòng thời gian giả; kỹ thuật này cũng dùng lại được trong bot.
- Hạn chế được chấp nhận: nói chen nhau, người không hiện ô trên màn hình, nhiều người chung một máy → độ tin cậy thấp, đánh dấu `speakerConfidence: 'low'`.
- Phương án thu âm thanh tab phát sinh chi phí và gửi âm thanh tới dịch vụ bên ngoài → cập nhật [data-and-privacy.md](../data-and-privacy.md), chọn dịch vụ ở Q6.

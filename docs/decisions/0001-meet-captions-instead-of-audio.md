# ADR-0001: Lấy transcript Meet bằng đọc phụ đề, không thu âm thanh

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-12-01
- **Giai đoạn:** đã làm (0.2–0.3)

## Bối cảnh

Cần transcript của **mọi người** trong cuộc họp, có **tên người nói**. Bản 0.1 dùng Web Speech API chỉ nghe micro của mình, thu cả tạp âm (nhạc phát qua loa) và không phân biệt người nói.

## Các lựa chọn

1. **Đọc phụ đề có sẵn của Meet (DOM)** — miễn phí, có tên thật người nói, Meet đã lọc tạp âm; nhưng phụ thuộc giao diện Meet, chỉ dùng được cho Meet.
2. **Thu âm thanh tab (`tabCapture` + offscreen document) + dịch vụ speech-to-text streaming** — dùng được cho mọi nền tảng web; nhưng tính phí theo phút, cần API key, chỉ phân biệt "Người 1/Người 2" (diarization) chứ không có tên thật, phức tạp hơn nhiều.

## Quyết định

Chọn **1**. Thêm điều khiển tự động (bật phụ đề, chọn ngôn ngữ, ẩn khung) để người dùng chỉ cần bấm **Ghi**.

## Hệ quả

- Transcript có tên thật, không tốn phí, chất lượng tiếng Việt do Google Meet quyết định.
- Meet đổi giao diện → phải sửa selector. Giảm rủi ro: selector dựa trên `aria-label`/`role`/`data-value`, gom một chỗ, tài liệu hoá trong [meet-integration.md](../meet-integration.md).
- Zoom/Teams cần cách khác (xem câu hỏi Q4 trong roadmap); lựa chọn 2 vẫn là phương án dự phòng.

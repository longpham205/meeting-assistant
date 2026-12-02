# Changelog

Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/); phiên bản theo `version` trong `manifest.json`.

## [Chưa phát hành]

### Thêm
- Bộ tài liệu dự án trong `docs/`: roadmap, kiến trúc, tích hợp Meet, dữ liệu & quyền riêng tư, kiểm thử, quyết định kỹ thuật (ADR).
- Kế hoạch giai đoạn 7–9 (đồng bộ & chia sẻ qua Drive, nền tảng họp khác + nhận diện người nói, kết nối bot), hợp đồng nháp với bot (`docs/bot-integration.md`), ADR-0006 → 0008.

## [0.4.0] — 2026-12-01

### Thêm
- Nút **✨ Tóm tắt**: tóm tắt cuộc họp bằng Claude API (`claude-opus-5-5`) — Tóm tắt / Quyết định / Việc cần làm / Còn bỏ ngỏ. API key nhập trong "Cài đặt AI".
- Copy / Tải .md kèm phần tóm tắt.

### Kiểm thử
- Giao diện và các nhánh lỗi (401, bị từ chối, thiếu key) kiểm tra với phản hồi giả lập. Chưa gọi API thật.

## [0.3.0] — 2026-12-01

### Thêm
- Nút **● Ghi**: tự bật phụ đề Meet, chọn ngôn ngữ phụ đề theo extension, ẩn khung phụ đề (tuỳ chọn).
- Nút **🎤 Micro** tách riêng cho họp ngoài Meet.
- Ô **Tên của bạn**: tự nhận diện từ danh sách Mọi người; file xuất thay "Bạn" bằng tên thật.

### Sửa
- Một câu phụ đề bị tách thành nhiều dòng khi Meet thêm/bỏ dấu câu.
- Micro tự tắt khi đang có phụ đề Meet (tránh ghi trùng, thu tạp âm).

### Kiểm thử
- Bật/tắt phụ đề, đổi ngôn ngữ, ẩn khung: chạy thật trên Google Meet. Đọc phụ đề khi khung đang ẩn: chưa kiểm tra với giọng nói thật.

## [0.2.0] — 2026-12-01

### Thêm
- Đọc phụ đề Google Meet kèm tên người nói ([ADR-0001](docs/decisions/0001-meet-captions-instead-of-audio.md)).

## [0.1.0] — 2026-12-01

### Thêm
- Side panel: transcript realtime từ micro (Web Speech API, tiếng Việt/Anh), ghi chú có mốc thời gian, Copy / tải `.md`.

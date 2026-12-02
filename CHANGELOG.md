# Changelog

Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/); phiên bản theo `version` trong `package.json` (từ 0.5; trước đó `manifest.json`).

## [0.5.0] — chưa phát hành (giai đoạn 0)

### Thay đổi
- Chuyển sang **WXT + Vite + TypeScript** ([ADR-0002](docs/decisions/0002-build-wxt-typescript.md)). Load extension từ `.output/chrome-mv3` sau `npm run build`.
- **Lưu nhiều cuộc họp** trong IndexedDB ([ADR-0003](docs/decisions/0003-storage-indexeddb.md)); nút **Xoá** đổi thành **Cuộc họp mới** (kết thúc, không xoá).
- **Nguồn transcript dạng plug-in** + một đường nạp dữ liệu chung `ingest()` ([ADR-0007](docs/decisions/0007-pluggable-transcript-sources.md)); phụ đề Meet gửi về background bằng message; Meet là một `PlatformAdapter`.
- Cùng link Meet dùng lại (họp định kỳ) → tự tách cuộc họp mới nếu đã kết thúc hoặc 2 giờ không có hoạt động.
- Tự chuyển dữ liệu 0.4 sang IndexedDB *(chỉ khi extension giữ nguyên ID — xem lưu ý cài đặt)*.

### Thêm
- Test tự động (Vitest, 34 test): logic cuộc họp, `ingest`, chuyển dữ liệu 0.4.
- Bộ tài liệu dự án trong `docs/`: roadmap 0–9, kiến trúc, tích hợp Meet, hợp đồng nháp với bot, dữ liệu & quyền riêng tư, kiểm thử, ADR 0001–0008.

### Kiểm thử
- Typecheck, 34/34 test, build: pass. Checklist thủ công trên Meet: *chưa chạy*.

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

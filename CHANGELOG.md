# Changelog

Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/); phiên bản theo `version` trong `package.json` (từ 0.5; trước đó `manifest.json`).

## [0.6.0] — 2026-12-02 (giai đoạn 1)

### Thêm
- **Trang cài đặt đầy đủ** (⚙ trong side panel), điều hướng theo mục:
  - **Lịch sử cuộc họp:** danh sách (ngày, thời lượng, nền tảng, nhãn "Đang ghi"), tìm theo tiêu đề / transcript / người nói / ghi chú / tóm tắt; chi tiết cuộc họp: đổi tiêu đề, **tóm tắt lại** (giữ các bản cũ), Copy, Tải .md, xoá có xác nhận ngay trên trang.
  - **Trợ lý AI:** API key + kiểm tra kết nối, hiện nhà cung cấp/model.
  - **Ghi:** ngôn ngữ mặc định, ẩn phụ đề, mốc giờ, tên của bạn — áp dụng ngay cho side panel đang mở.
  - **Dữ liệu:** dung lượng đã dùng, số cuộc họp, tải toàn bộ (JSON, không chứa API key), xoá toàn bộ (gõ "XOÁ" để xác nhận).
  - Chỗ dành sẵn cho Mẫu tóm tắt (gđ 2) và Tài liệu (gđ 5).
- Xoá một cuộc họp = xoá sạch nội dung, chỉ giữ dấu đã xoá (chuẩn bị đồng bộ ở gđ 7).

### Thay đổi
- Phần gọi Claude chuyển sang `src/lib/summary.ts`, dùng chung cho side panel và trang cài đặt.

### Kiểm thử
- Typecheck, 52/52 test, build: pass.
- Thử thật trong Chrome (2026-12-02): pass — lịch sử, tìm kiếm, chi tiết, đổi tiêu đề, tóm tắt lại, Tải .md, cài đặt áp dụng ngay cho side panel, xuất JSON, xoá một cuộc họp.

### Tài liệu
- Roadmap: thêm **giai đoạn 10 — ghi âm / ghi màn hình cuộc họp ra file** (`tabCapture` + offscreen + trộn micro, lưu qua `chrome.downloads`), câu hỏi mở Q8; kiến trúc thêm `Meeting.recordings` và quyền `downloads`.

## [0.5.0] — 2026-12-02 (giai đoạn 0)

### Sửa
- Chữ trên nút "Dừng ghi" bị mất (cùng màu nền).

### Thay đổi
- Chuyển sang **WXT + Vite + TypeScript** ([ADR-0002](docs/decisions/0002-build-wxt-typescript.md)). Load extension từ `.output/chrome-mv3` sau `npm run build`.
- **Lưu nhiều cuộc họp** trong IndexedDB ([ADR-0003](docs/decisions/0003-storage-indexeddb.md)); nút **Xoá** đổi thành **Cuộc họp mới** (kết thúc, không xoá).
- **Nguồn transcript dạng plug-in** + một đường nạp dữ liệu chung `ingest()` ([ADR-0007](docs/decisions/0007-pluggable-transcript-sources.md)); phụ đề Meet gửi về background bằng message; Meet là một `PlatformAdapter`.
- Cùng link Meet dùng lại (họp định kỳ) → tự tách cuộc họp mới nếu đã kết thúc hoặc 2 giờ không có hoạt động.
- Phụ đề Meet: tách câu khi ngừng nói > 4 giây (Meet gom lời cùng người vào một khối), chỉ lấy phần lời mới; không lặp lời cũ khi Meet sửa chữ.
- Tự chuyển dữ liệu 0.4 sang IndexedDB *(chỉ khi extension giữ nguyên ID — xem lưu ý cài đặt)*.

### Thêm
- Trang cài đặt tối giản (mở bằng ⚙): Claude API key + "Kiểm tra kết nối", tên của bạn. Ô API key bỏ khỏi side panel.
- Mốc giờ: "Từ lúc ghi" hoặc "Giờ thực" (cả khi xuất file).
- Test tự động (Vitest, 44 test): logic cuộc họp, `ingest`, chuyển dữ liệu 0.4.
- Bộ tài liệu dự án trong `docs/`: roadmap 0–9, kiến trúc, tích hợp Meet, hợp đồng nháp với bot, dữ liệu & quyền riêng tư, kiểm thử, ADR 0001–0008.

### Kiểm thử
- Typecheck, 44/44 test, build: pass.
- Checklist thủ công trên Google Meet thật (2026-12-02): pass — Ghi/Dừng ghi, ẩn phụ đề, tách câu theo khoảng ngừng, mốc giờ, ghi chú, Tải .md, trang cài đặt + kiểm tra key, tóm tắt, Cuộc họp mới.
- Chuyển dữ liệu 0.4: chỉ kiểm bằng test tự động — bản 0.5 load từ thư mục khác nên ID extension đổi, dữ liệu 0.4 thật không chuyển sang được.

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

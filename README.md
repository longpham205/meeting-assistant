# Meeting Assistant (Chrome extension)

Ghi transcript cuộc họp Google Meet kèm tên người nói, ghi chú có mốc thời gian và tóm tắt bằng AI — tất cả trong side panel của Chrome.

Phiên bản: 0.4.0 · Lịch sử: [CHANGELOG.md](CHANGELOG.md) · Tài liệu: [docs/](docs/README.md) · Kế hoạch: [docs/roadmap.md](docs/roadmap.md)

## Cài đặt
1. Mở `chrome://extensions`, bật **Developer mode**.
2. Bấm **Load unpacked**, chọn thư mục này.
3. Bấm icon extension trên thanh công cụ → side panel mở ra.
4. Trong cuộc họp Google Meet: bấm **● Ghi**. Họp ngoài Meet: bấm **🎤 Micro** (lần đầu sẽ mở tab xin quyền micro → bấm **Cấp quyền micro** → quay lại bấm **Micro**).

## Tính năng
- **Google Meet – nút "● Ghi":** extension tự bật phụ đề Meet, chọn ngôn ngữ phụ đề theo ô ngôn ngữ của extension, và (nếu tick "Ẩn phụ đề trên Meet") làm khung phụ đề trong suốt. Transcript ghi kèm **tên người nói**. "■ Dừng ghi" tắt phụ đề. Bấm Ghi trước khi vào họp cũng được — vào họp là tự bật.
- Đổi ngôn ngữ hoặc tick/bỏ tick ẩn phụ đề trong lúc đang ghi → áp dụng ngay.
- Nút "🎤 Micro": transcript realtime từ micro của bạn (Web Speech API của Chrome, cần Internet) — dùng khi họp ngoài Meet.
- **Tóm tắt AI (nút "✨ Tóm tắt"):** gửi ghi chú + transcript cho Claude (`claude-opus-5-5`) → biên bản gồm Tóm tắt / Quyết định / Việc cần làm / Còn bỏ ngỏ, theo ngôn ngữ đang chọn. Cần Claude API key (nhập trong "Cài đặt AI", chỉ lưu trên máy). Có phí theo token của tài khoản API.
- Ghi chú gõ tay, tự gắn mốc thời gian.
- Copy / tải file `.md` gồm ghi chú + transcript.
- Dữ liệu lưu cục bộ (`chrome.storage.local`), đóng panel không mất.

## Giới hạn
- Phụ đề Meet: phụ thuộc giao diện Meet; Meet đổi giao diện thì cần sửa selector ở đầu `content/meet-captions.js` và nhãn nút trong `LABEL` của `content/meet-control.js`.
- Ẩn phụ đề để lại một dải trống phía dưới video (Meet tự thu nhỏ video khi phụ đề bật).
- Có phụ đề Meet thì chế độ Micro tự tắt để không ghi trùng.
- Nút "Micro" chỉ nghe **micro của bạn**.
- Chrome tự ngắt nhận dạng khi im lặng; extension tự khởi động lại.

## Hướng phát triển
Xem [docs/roadmap.md](docs/roadmap.md): trang cài đặt + lịch sử cuộc họp, nhiều kiểu tóm tắt, nhiều nhà cung cấp AI, hỏi trợ lý bằng chữ/giọng nói, kho tài liệu nội bộ, Google Drive, đồng bộ & chia sẻ, nền tảng họp khác, kết nối bot họp.

## Tài liệu
| | |
|---|---|
| [docs/roadmap.md](docs/roadmap.md) | Kế hoạch theo giai đoạn + tiêu chí hoàn thành |
| [docs/architecture.md](docs/architecture.md) | Thành phần, luồng dữ liệu, mô hình lưu trữ |
| [docs/meet-integration.md](docs/meet-integration.md) | Selector Google Meet, cách sửa khi Meet đổi giao diện |
| [docs/bot-integration.md](docs/bot-integration.md) | Hợp đồng (bản nháp) với bot họp |
| [docs/data-and-privacy.md](docs/data-and-privacy.md) | Dữ liệu nào gửi đi đâu |
| [docs/testing.md](docs/testing.md) | Checklist kiểm thử |
| [docs/decisions/](docs/decisions/README.md) | Quyết định kỹ thuật (ADR) |

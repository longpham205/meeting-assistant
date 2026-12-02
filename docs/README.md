# Tài liệu Meeting Assistant

Chrome extension ghi transcript cuộc họp (Google Meet), ghi chú và tóm tắt bằng AI.

## Mục lục

| Tài liệu | Nội dung | Khi nào đọc |
|---|---|---|
| [roadmap.md](roadmap.md) | Kế hoạch theo giai đoạn, phạm vi, tiêu chí hoàn thành, trạng thái | Trước khi bắt đầu một giai đoạn mới |
| [architecture.md](architecture.md) | Các thành phần, luồng dữ liệu, mô hình lưu trữ (hiện tại → mục tiêu) | Khi sửa code hoặc thêm tính năng |
| [meet-integration.md](meet-integration.md) | Cách extension đọc/điều khiển giao diện Google Meet, selector đã khảo sát | Khi Meet đổi giao diện và extension hỏng |
| [bot-integration.md](bot-integration.md) | Hợp đồng (bản nháp) giữa extension và bot họp | Khi làm phía bot hoặc giai đoạn 9 |
| [data-and-privacy.md](data-and-privacy.md) | Dữ liệu nào nằm trên máy, dữ liệu nào gửi ra ngoài, gửi cho ai | Trước khi dùng với tài liệu nội bộ |
| [testing.md](testing.md) | Test tự động + checklist kiểm tra thủ công trên Meet | Trước mỗi lần phát hành |
| [decisions/](decisions/) | Các quyết định kỹ thuật (ADR) và lý do | Khi thắc mắc "sao lại làm thế này" |

Lịch sử phiên bản: [../CHANGELOG.md](../CHANGELOG.md).

## Quy ước

- **Ngôn ngữ:** tài liệu viết tiếng Việt; tên kỹ thuật (API, file, hàm) giữ nguyên tiếng Anh.
- **Trạng thái giai đoạn** trong roadmap: `Chưa bắt đầu` → `Đang làm` → `Xong`. Cập nhật ngay khi đổi.
- **Quyết định kỹ thuật** quan trọng (chọn thư viện, đổi cách lưu dữ liệu, thêm quyền Chrome…) → viết một ADR mới trong `decisions/`, đánh số tăng dần, không sửa ADR cũ mà viết ADR mới thay thế.
- **Mỗi lần phát hành** → thêm mục vào `CHANGELOG.md`, tăng `version` trong `manifest.json`.
- Tài liệu đi kèm code: thay đổi làm tài liệu sai thì sửa tài liệu trong cùng lần thay đổi.

# ADR-0005: Đọc Google Drive bằng `chrome.identity` + quyền `drive.readonly`

- **Trạng thái:** Đề xuất — chờ trả lời câu hỏi Q1 trong [roadmap](../roadmap.md#câu-hỏi-còn-mở)
- **Ngày:** 2026-12-01
- **Giai đoạn:** 6

## Bối cảnh

Người dùng muốn thêm tài liệu nội bộ bằng link Google Drive, đọc bằng **chính tài khoản Google của người cài extension**, tôn trọng phân quyền chia sẻ của Drive.

## Các lựa chọn

1. **`chrome.identity.getAuthToken`** — dùng tài khoản đang đăng nhập Chrome, Chrome tự quản token; chỉ chạy trên Chrome, không chọn được tài khoản khác.
2. **`chrome.identity.launchWebAuthFlow`** — cho chọn bất kỳ tài khoản Google nào (vd. Chrome đăng nhập Gmail cá nhân, tài liệu ở tài khoản công ty); tự quản token.
3. **Quyền `drive.file` + Google Picker** — quyền hẹp, không cần Google thẩm định; nhưng người dùng phải chọn file qua Picker (không dán link), và Picker cần tải script từ Google — MV3 cấm trong trang extension, phải làm vòng qua trang sandbox.
4. **Quyền `drive.readonly` + dán link** — dán link là đọc được; nhưng là quyền **bị hạn chế** của Google.

## Quyết định

Chọn **2 + 4**: `launchWebAuthFlow` (chọn được tài khoản) + `drive.readonly` (dán link). Nếu Chrome luôn đăng nhập đúng tài khoản công ty thì đổi sang **1** cho gọn.

Cấu hình OAuth theo trường hợp:

| Trường hợp | Cấu hình ứng dụng OAuth | Google duyệt? |
|---|---|---|
| Công ty dùng Google Workspace, chỉ dùng nội bộ | User type **Internal** | Không |
| Gmail cá nhân, nhóm nhỏ | **Testing**, thêm tối đa 100 người dùng thử | Không (phải đăng nhập lại định kỳ) |
| Phát hành công khai | **Production** | Có — thẩm định bảo mật cho quyền hạn chế |

## Hệ quả

- Cần Google Cloud project, bật Drive API, OAuth client loại Chrome Extension → extension phải có **ID cố định** (khai báo `key` trong manifest).
- Docs/Sheets/Slides tải bằng endpoint export (chữ thuần / CSV); PDF/DOCX tải file rồi đọc như giai đoạn 5.
- Người dùng chỉ đọc được file mà tài khoản của họ có quyền — đúng phân quyền Drive.

# ADR-0006: Sao lưu, đồng bộ và chia sẻ qua Google Drive của người dùng

- **Trạng thái:** Đề xuất
- **Ngày:** 2026-12-01
- **Giai đoạn:** 7 (trường dữ liệu chừa sẵn từ giai đoạn 0)

## Bối cảnh

Dữ liệu (lịch sử họp, tài liệu) nằm trong IndexedDB của một máy. Người dùng cần: đổi máy vẫn còn dữ liệu, chọn được cái gì được sao lưu, chia sẻ cho tài khoản khác. Extension hiện không có server.

## Các lựa chọn

1. **`chrome.storage.sync`** — tự đồng bộ theo tài khoản Chrome, không cần làm gì; nhưng chỉ ~100 KB → chỉ đủ cho cài đặt.
2. **Thư mục ẩn của ứng dụng trên Drive (`appDataFolder`)** — người dùng không thấy, không lẫn file; nhưng **không chia sẻ được** cho người khác.
3. **Thư mục thường trên Drive + quyền `drive.file`** — người dùng thấy thư mục "Meeting Assistant"; extension chỉ truy cập file do chính nó tạo (quyền nhẹ); chia sẻ được bằng cơ chế chia sẻ của Drive.
4. **Server riêng (Firebase/Supabase…)** — tài khoản, phân quyền, đồng bộ tức thì; nhưng chi phí vận hành, dữ liệu nội bộ nằm ở bên thứ ba, phải tự lo bảo mật.

## Quyết định

- **Cài đặt + mẫu tóm tắt:** lựa chọn **1** (trừ API key/token — không đồng bộ).
- **Cuộc họp + tài liệu:** lựa chọn **3**. Mỗi bản ghi một file JSON trong thư mục `Meeting Assistant/`.
- Mỗi bản ghi có `syncPolicy`: `local` · `backup` · `shared`; mặc định `local` (chờ Q7).
- Đồng bộ theo `updatedAt` (bản mới hơn thắng), xoá lan truyền qua `deletedAt`.
- Tuỳ chọn mã hoá trước khi tải lên (Web Crypto AES-GCM, khoá suy ra từ mật khẩu người dùng).
- Xem lại lựa chọn 4 nếu sản phẩm chuyển sang dùng chung cho cả nhóm với phân quyền phức tạp, hoặc khi đã có server cho bot.

## Hệ quả

- Không phát sinh server, không phát sinh chi phí; dữ liệu nằm trong Drive của chính người dùng.
- Chia sẻ cho người khác: người nhận cần quyền đọc file không do extension của họ tạo → dùng `drive.readonly` của [ADR-0005](0005-google-drive-oauth.md); hai giai đoạn dùng chung hạ tầng OAuth.
- Đồng bộ "bản mới hơn thắng" có thể mất sửa đổi nếu sửa cùng một cuộc họp trên hai máy cùng lúc — chấp nhận được vì dữ liệu chủ yếu ghi thêm.
- Mã hoá: quên mật khẩu = mất dữ liệu sao lưu; chia sẻ bản mã hoá phải gửi kèm mật khẩu.

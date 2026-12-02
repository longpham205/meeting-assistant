# ADR-0003: Lưu cuộc họp và tài liệu trong IndexedDB

- **Trạng thái:** Chấp nhận (2026-12-02)
- **Ngày:** 2026-12-01
- **Giai đoạn:** 0 (cuộc họp), 5 (tài liệu)

## Bối cảnh

0.4 lưu một cuộc họp duy nhất trong `chrome.storage.local`. Cần lưu nhiều cuộc họp, tìm kiếm, và sau này lưu tài liệu nội bộ (có thể vài chục MB). `chrome.storage.local` mỗi lần đọc/ghi là cả giá trị theo khoá, không có index, giới hạn mặc định 10 MB.

## Các lựa chọn

1. **`chrome.storage.local`, mỗi cuộc họp một khoá** — đơn giản; nhưng không có index/tìm kiếm, không hợp với tài liệu lớn.
2. **IndexedDB (qua thư viện `idb` nhỏ gọn)** — nhiều bản ghi, index, dung lượng lớn (thêm quyền `unlimitedStorage`); API dài dòng hơn.
3. **IndexedDB qua Dexie** — API dễ dùng hơn `idb`, có truy vấn; thư viện lớn hơn.

## Quyết định

Chọn **2 — IndexedDB qua `idb`**. Dữ liệu lớn (cuộc họp, mẫu tóm tắt, tài liệu, đoạn tài liệu) → IndexedDB. Cài đặt nhỏ và kênh lệnh với content script → vẫn `chrome.storage.local`.

## Hệ quả

- IndexedDB chỉ thuộc về origin của extension: **content script không ghi trực tiếp được** (trong content script, IndexedDB là của trang Meet) → content script đẩy phụ đề qua `chrome.storage.local`, trang extension chuyển vào DB.
- Cần hàm chuyển dữ liệu từ 0.4 lên (một lần, khi cập nhật).
- Cần đổi phiên bản schema DB khi thay đổi cấu trúc (`onupgradeneeded`).

*Ghi chú khi triển khai (0.5):* phụ đề đi từ content script về background bằng `runtime.sendMessage` thay vì qua `chrome.storage.local` (tránh hai bên cùng đọc-sửa-ghi một khoá) — chi tiết trong [architecture.md](../architecture.md#ghi-dữ-liệu-từ-05).

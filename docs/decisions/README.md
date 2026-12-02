# Quyết định kỹ thuật (ADR)

Mỗi quyết định quan trọng ghi thành một file: bối cảnh → quyết định → hệ quả. Không sửa ADR đã `Chấp nhận`; muốn đổi thì viết ADR mới và đánh dấu ADR cũ là `Bị thay thế bởi ADR-xxxx`.

Trạng thái: `Đề xuất` · `Chấp nhận` · `Bị thay thế` · `Huỷ`.

| # | Quyết định | Trạng thái |
|---|---|---|
| [0001](0001-meet-captions-instead-of-audio.md) | Lấy transcript Meet bằng đọc phụ đề, không thu âm thanh | Chấp nhận |
| [0002](0002-build-wxt-typescript.md) | Chuyển sang WXT + Vite + TypeScript | Chấp nhận |
| [0003](0003-storage-indexeddb.md) | Lưu cuộc họp và tài liệu trong IndexedDB | Chấp nhận |
| [0004](0004-llm-provider-adapters.md) | Gọi nhiều nhà cung cấp AI qua 3 adapter, gọi thẳng từ extension | Đề xuất |
| [0005](0005-google-drive-oauth.md) | Đọc Google Drive bằng `chrome.identity` + quyền `drive.readonly` | Đề xuất |
| [0006](0006-sync-via-google-drive.md) | Sao lưu, đồng bộ, chia sẻ qua Google Drive của người dùng | Đề xuất |
| [0007](0007-pluggable-transcript-sources.md) | Nguồn transcript dạng plug-in, một đường nạp dữ liệu chung, chừa chỗ cho bot | Chấp nhận |
| [0008](0008-platform-support-order.md) | Thứ tự hỗ trợ nền tảng họp và cách xác định người nói | Đề xuất |

Mẫu cho ADR mới: [template.md](template.md).

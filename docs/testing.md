# Kiểm thử

## Test tự động (từ giai đoạn 0)

```powershell
npm run typecheck
```

```powershell
npm test
```

Đã có (0.5): `tests/meeting.test.ts` (định dạng thời gian, gộp câu phụ đề, áp câu mới, chọn cuộc họp đang diễn ra, xuất Markdown, chuyển dữ liệu 0.4) và `tests/ingest.test.ts` (IndexedDB giả: tạo/gộp/tách cuộc họp, nguồn giả cắm vào, ghi chú, chuyển dữ liệu 0.4, sự kiện cập nhật). Sẽ thêm: adapter AI (với `fetch` giả lập), chia đoạn tài liệu, `attributeSpeakers()`.

Phần phụ thuộc giao diện Meet **không** test tự động được (Meet cần đăng nhập, giao diện thay đổi) → dùng checklist thủ công bên dưới.

## Checklist thủ công — chạy trước mỗi lần phát hành

Chuẩn bị: `npm run build` → `chrome://extensions` → reload extension (thư mục `.output/chrome-mv3`); mở một cuộc họp Meet (vào một mình được); bật micro.

### Google Meet

- [ ] Bấm **● Ghi** → phụ đề Meet tự bật, side panel báo "Đang ghi phụ đề Meet (Tiếng Việt)".
- [ ] Nói vài câu → transcript hiện kèm tên người nói; mỗi câu một dòng, không nhân bản khi Meet sửa câu.
- [ ] Tick **Ẩn phụ đề trên Meet** → khung phụ đề biến mất, transcript vẫn chạy.
- [ ] Đổi ngôn ngữ sang English khi đang ghi → Meet đổi ngôn ngữ phụ đề theo.
- [ ] Bấm **■ Dừng ghi** → phụ đề Meet tắt, video trở lại đủ cỡ.
- [ ] Bấm Ghi **trước** khi vào họp → vào họp là phụ đề tự bật.
- [ ] Mở danh sách Mọi người → ô "Tên của bạn" tự điền.
- [ ] Đóng side panel khi đang ghi, mở lại → transcript vẫn đủ.

### Micro

- [ ] Bấm **🎤 Micro** lần đầu → mở trang xin quyền; cấp quyền → nói → chữ hiện realtime.
- [ ] Đang bật Micro mà phụ đề Meet chạy → Micro tự tắt.

### Ghi chú, xuất file, tóm tắt

- [ ] Gõ ghi chú + Enter → có mốc thời gian.
- [ ] **Copy** / **Tải .md** → có Tóm tắt, Ghi chú, Transcript; "Bạn" đã thay bằng tên thật.
- [ ] **✨ Tóm tắt** với key đúng → có biên bản đủ 4 mục, đúng ngôn ngữ đang chọn.
- [ ] Key sai → báo "API key không hợp lệ".

### Nhiều cuộc họp (từ 0.5)

- [ ] Bấm **Cuộc họp mới** → side panel trống; ghi tiếp → cuộc họp mới; cuộc họp cũ vẫn còn trong IndexedDB (DevTools của side panel → Application → IndexedDB → `meeting-assistant`).
- [ ] Đóng và mở lại Chrome → cuộc họp hiện tại vẫn hiện đủ.

### Sau khi chạy xong

- [ ] Ghi kết quả (pass/fail, phiên bản Chrome, ngày) vào mục phiên bản tương ứng trong `CHANGELOG.md`.

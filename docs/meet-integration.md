# Tích hợp Google Meet

Cập nhật: 2026-12-01 · Khảo sát trên Meet giao diện tiếng Việt, Chrome desktop.

Extension không có API chính thức của Meet → đọc và điều khiển qua **giao diện (DOM)**. Meet đổi giao diện là phần này có thể hỏng. Tài liệu này ghi lại những gì đã khảo sát để sửa nhanh.

## Nguyên tắc chọn selector

1. **Ưu tiên `aria-label`, `role`, `data-value`** — ổn định hơn class CSS (class của Meet là chuỗi ngẫu nhiên như `a4cQT`, đổi theo bản build).
2. `aria-label` phụ thuộc ngôn ngữ giao diện → luôn khai báo cả **tiếng Việt và tiếng Anh**.
3. Class CSS chỉ dùng làm **phương án dự phòng**, và luôn có fallback đọc theo `innerText`.
4. Mọi selector gom ở **đầu file** (`SEL` và `LABEL` ở đầu `src/platforms/meet.ts`) — sửa một chỗ.

## Đã khảo sát

### Nút phụ đề

| Thành phần | Nhận diện | Ghi chú |
|---|---|---|
| Nút khay phụ đề | `button[aria-label="Phụ đề và bản dịch"]` | Bấm → mở khay nhỏ, **không** bật phụ đề. `aria-pressed="true"` khi phụ đề đang bật |
| Bật phụ đề | `button[aria-label^="Bật phụ đề"]` | Nằm trong khay; chỉ có trong DOM sau khi mở khay lần đầu |
| Tắt phụ đề | `button[aria-label^="Tắt phụ đề"]` (đầy đủ: "Tắt phụ đề trực tiếp") | |
| Khay | `[role="dialog"][aria-label="Phụ đề và bản dịch"]` | Bấm lại nút khay để đóng |
| Phím tắt | `c` hoặc `Shift + c` | Chưa dùng (sự kiện phím giả có thể bị Meet bỏ qua) |

Tiếng Anh (chưa khảo sát trực tiếp, đang dùng theo mẫu): "Captions and translations", "Turn on captions", "Turn off captions".

### Ngôn ngữ phụ đề

| Thành phần | Nhận diện |
|---|---|
| Ô chọn | `[role="combobox"][aria-label="Ngôn ngữ trong cuộc họp"]` |
| Danh sách | `[role="listbox"][aria-label="Ngôn ngữ trong cuộc họp"]` — 89 lựa chọn |
| Lựa chọn | `[role="option"][data-value="vi-VN"]`, `data-value="en-US"`… — `aria-selected="true"` là đang chọn |

`data-value` trùng mã ngôn ngữ BCP-47 của extension → chọn trực tiếp. Cách làm: bấm combobox → bấm option → chờ `aria-selected="true"`. Đổi ngôn ngữ không bật hộp thoại xác nhận.

Một số mã tiếng Anh: `en-US` (Tiếng Anh), `en-GB`, `en-IN`, `en-PH`, `en-AU`.

### Khung phụ đề

| Thành phần | Nhận diện |
|---|---|
| Vùng phụ đề | `[role="region"][aria-label="Phụ đề"]` (class `vNKgIf`) |
| Khung chứa cả vùng phụ đề + ô ngôn ngữ | `.a4cQT` (cha), `div[jsname="dsyhDe"]` |
| Một khối người nói | `.nMcdL` *(chưa xác nhận lại trên bản mới — đang có fallback innerText)* |
| Tên người nói | `.NWpY1d`, `.KcIKyf` *(như trên)* |
| Nội dung | `.ygicle`, `.bh44bd`, `.iTTPOb` *(như trên)* |

**Ẩn khung phụ đề:** đặt `opacity: 0; pointer-events: none` lên `.a4cQT`. Chữ vẫn trong DOM nên vẫn đọc được. Hạn chế: Meet tự thu nhỏ video khi bật phụ đề → để lại dải trống ~216px phía dưới. Không can thiệp bố cục của Meet để tránh vỡ giao diện.

### Tên của chính mình

Danh sách "Mọi người" hiện `Long Pham (Bạn)` / `Long Pham (You)` → regex `^(.+?)\s*\((Bạn|You)\)$`. Phụ đề ghi người nói là `Bạn` / `You`.

### Đèn "đang nói" *(chưa khảo sát)*

Cần cho `observeSpeakerActivity` (giai đoạn 8). Trên Meet không bắt buộc vì phụ đề đã có tên, nhưng hữu ích để đối chiếu và để dùng lại trong bot. Khi khảo sát: tìm thuộc tính/class thay đổi trên ô video khi có người nói, cách lấy tên từ ô đó, và hành vi khi ô nằm ngoài màn hình.

## Hành vi phụ đề cần biết

- Meet **sửa câu liên tục** khi đang nói (thêm/bỏ dấu câu, sửa từ) → so sánh câu sau khi bỏ dấu câu, không so chuỗi thô.
- Câu dài bị **cắt bớt phần đầu** → khi phần đầu khác hẳn thì tách thành dòng mới.
- Logic trong `isSameUtterance()` (`src/lib/meeting.ts`); có test trong `tests/meeting.test.ts`.

## Khi Meet đổi giao diện — cách sửa

1. Mở một cuộc họp Meet (vào một mình cũng được), bật phụ đề, nói vài câu.
2. DevTools → Console, chạy:
   ```js
   [...document.querySelectorAll('button[aria-label]')].map(b => b.getAttribute('aria-label'))
     .filter(l => /phụ đề|caption/i.test(l));
   [...document.querySelectorAll('[role=region],[role=combobox],[role=listbox]')]
     .map(e => [e.getAttribute('role'), e.getAttribute('aria-label')]);
   ```
3. Cập nhật `SEL` / `LABEL` và bảng ở tài liệu này.
4. Chạy checklist Meet trong [testing.md](testing.md).

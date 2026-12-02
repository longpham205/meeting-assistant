# Dữ liệu và quyền riêng tư

Cập nhật: 2026-12-01

## Nguyên tắc

- Extension **không có server riêng**. Dữ liệu nằm trên máy người dùng, trừ những gì được gửi tới các dịch vụ liệt kê dưới đây.
- Chỉ gửi dữ liệu ra ngoài khi người dùng **chủ động bấm** (Tóm tắt, Hỏi…) — trừ nhận dạng giọng nói của chế độ Micro.
- API key do người dùng nhập, lưu cục bộ, chỉ gửi tới chính nhà cung cấp đó.

## Dữ liệu nằm ở đâu

| Dữ liệu | Lưu ở | Rời khỏi máy? |
|---|---|---|
| Phụ đề Meet, transcript, ghi chú | `chrome.storage.local` (0.4) → IndexedDB (từ 0.5) | Chỉ khi bấm Tóm tắt / Hỏi |
| Bản tóm tắt | Như trên | Không |
| API key | `chrome.storage.local` | Chỉ tới nhà cung cấp tương ứng |
| Tài liệu nội bộ (gđ 5–6) | IndexedDB | Đoạn liên quan được gửi kèm câu hỏi |
| Token Google Drive (gđ 6) | Chrome quản lý (`chrome.identity`) | Chỉ tới Google |
| Bản sao lưu cuộc họp/tài liệu (gđ 7) | Thư mục `Meeting Assistant` trong Drive của người dùng | Chỉ bản ghi có `syncPolicy` là `backup`/`shared`; tuỳ chọn mã hoá trước khi tải lên |
| Cài đặt (gđ 7) | `chrome.storage.sync` | Đồng bộ qua tài khoản Chrome; **API key/token không đồng bộ** |
| Transcript do bot ghi (gđ 9) | Server bot → IndexedDB | Nằm trên server bot theo chính sách của dự án bot |
| File ghi âm/ghi màn hình (gđ 10) | Thư mục tải xuống trên máy (IndexedDB chỉ lưu tên file, thời lượng) | Không — trừ khi người dùng tự gửi/tải lên |

## Dữ liệu gửi đi đâu

| Khi nào | Gửi gì | Tới đâu |
|---|---|---|
| Chế độ Micro | Âm thanh micro | Google (Web Speech API của Chrome) |
| Phụ đề Meet | — (Meet tự xử lý, extension chỉ đọc chữ trên trang) | — |
| Bấm Tóm tắt | Transcript + ghi chú (tên người nói đã thay "Bạn" bằng tên thật) | Nhà cung cấp AI đang chọn |
| Hỏi trợ lý (gđ 4–5) | Câu hỏi + transcript và/hoặc đoạn tài liệu liên quan | Nhà cung cấp AI đang chọn |
| Đọc link Drive (gđ 6) | Yêu cầu tải file | Google Drive API |
| Sao lưu / chia sẻ (gđ 7) | Bản ghi được chọn sao lưu; chia sẻ = cấp quyền xem/sửa file cho email khác | Google Drive API |
| Thu âm thanh tab (gđ 8) | Âm thanh cuộc họp (của **mọi người** trong cuộc họp) | Dịch vụ speech-to-text đã chọn (Q6) |
| Mời bot (gđ 9) | Link cuộc họp; lệnh nhắn chat | Server bot |

Chính sách lưu trữ/huấn luyện dữ liệu khác nhau giữa các nhà cung cấp AI (Anthropic, OpenAI, Google, xAI, Groq…) — cần đọc điều khoản API của từng bên trước khi dùng với dữ liệu nhạy cảm.

## Cần thống nhất trước giai đoạn 5

- Loại tài liệu nội bộ nào **được phép** gửi cho nhà cung cấp AI, nhà cung cấp nào được dùng.
- Có cần thông báo cho người dự họp khi ghi transcript không (khuyến nghị: có).

## Cần thống nhất trước giai đoạn 7–10

- Mặc định sao lưu tự động hay người dùng tự bật; có bắt buộc mã hoá không (Q7).
- Thu âm thanh tab gửi giọng nói của **người khác** ra dịch vụ bên ngoài → nên thông báo cho người dự họp.
- Ghi âm/ghi màn hình (gđ 10): người dự họp **không** thấy biểu tượng "đang ghi" của Meet → người dùng phải tự thông báo và xin phép; ghi âm người khác khi chưa báo có thể vi phạm quy định. Extension nhắc trước mỗi lần ghi (Q8).
- Bot: transcript lưu trên server bot bao lâu, ai xem được; bot có tự thông báo đang ghi khi vào họp không (xem [bot-integration.md](bot-integration.md)).

## Lưu ý bảo mật

- Gọi API thẳng từ extension (kèm header cho phép gọi từ trình duyệt) chấp nhận được khi **mỗi người dùng key của chính mình**. Nếu sau này dùng chung một key cho nhiều người → phải chuyển qua server trung gian để không lộ key.
- Nội dung AI trả về được hiển thị bằng `textContent`, không chèn HTML → không chạy được mã độc từ câu trả lời.

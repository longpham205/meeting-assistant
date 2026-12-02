# Roadmap

Cập nhật: 2026-12-02 (giai đoạn 0 xong, thêm giai đoạn 10) · Phiên bản hiện tại: **0.6.0**

## Tổng quan

| # | Giai đoạn | Phụ thuộc | Ước lượng | Trạng thái |
|---|---|---|---|---|
| 0 | Nền tảng: build TypeScript + lưu nhiều cuộc họp | — | ~1 ngày | Xong (0.5.0) |
| 1 | Trang cài đặt + lịch sử cuộc họp | 0 | 1–2 ngày | Xong (0.6.0) |
| 2 | Nhiều kiểu tóm tắt (nội dung, bàn giao nhiệm vụ…) | 1 | vài giờ | Chưa bắt đầu |
| 3 | Nhiều nhà cung cấp AI (Claude, ChatGPT, Gemini, Grok, Groq…) | 1 | ~1 ngày | Chưa bắt đầu |
| 4 | Hỏi trợ lý về cuộc họp (gõ + giọng nói) | 3 | ~1 ngày | Chưa bắt đầu |
| 5 | Kho tài liệu nội bộ (tải file) + hỏi đáp trên tài liệu | 3, 4 | 2–4 ngày | Chưa bắt đầu |
| 6 | Kết nối Google Drive bằng tài khoản người dùng | 5 | 1–2 ngày + cấu hình Google Cloud | Chưa bắt đầu |
| 7 | Sao lưu, đồng bộ nhiều máy, chia sẻ qua Google Drive | 1, 6 | 2–3 ngày | Chưa bắt đầu |
| 8 | Nền tảng khác: Teams web + thu âm thanh tab + nhận diện người nói | 0, 3 | 3–5 ngày | Chưa bắt đầu |
| 9 | Kết nối bot họp (bot phát triển riêng) | 0, bot sẵn sàng | tuỳ API của bot | Chưa bắt đầu |
| 10 | Ghi âm / ghi màn hình cuộc họp ra file | 0 | 1–2 ngày | Chưa bắt đầu |

Ước lượng là sơ bộ. Giai đoạn 5–9 nên quyết định phạm vi sau khi đã dùng thật giai đoạn 0–4 vài buổi họp. Giai đoạn 7, 8, 9, 10 độc lập với nhau, làm theo thứ tự nào cũng được. **Số giai đoạn là mã định danh, không phải thứ tự bắt buộc.** Giai đoạn 10 và phần thu âm thanh tab của giai đoạn 8 dùng chung hạ tầng (`tabCapture` + offscreen document) → làm cùng nhau, hoặc làm 10 trước rồi 8 dùng lại.

**Thiết kế mở từ giai đoạn 0:** dù bot và nền tảng khác làm sau, giai đoạn 0 dựng sẵn **nguồn transcript dạng plug-in**, **một đường nạp dữ liệu chung** và các trường dữ liệu cho đồng bộ — để giai đoạn 7–9 chỉ cần *thêm*, không phải *sửa* ([ADR-0007](decisions/0007-pluggable-transcript-sources.md)).

**Ngoài phạm vi (hiện tại):** phát hành công khai trên Chrome Web Store, tự dựng bot họp trong repo này, app họp cài trên máy (Zoom/Teams desktop — để bot lo).

---

## Đã xong (0.1 → 0.4)

- Side panel: transcript realtime từ micro (Web Speech API), ghi chú có mốc thời gian, Copy / tải `.md`.
- Google Meet: đọc phụ đề kèm tên người nói; nút **Ghi** tự bật phụ đề, chọn ngôn ngữ, ẩn khung phụ đề; tự nhận diện tên mình để thay "Bạn" khi xuất file.
- Tóm tắt bằng Claude API (key người dùng nhập).

Chi tiết: [../CHANGELOG.md](../CHANGELOG.md).

---

## Giai đoạn 0 — Nền tảng

**Mục tiêu:** chuyển sang dự án có build để chứa được các giai đoạn sau, và lưu được nhiều cuộc họp thay vì một.

**Phạm vi**
- Chuyển sang **WXT + Vite + TypeScript** ([ADR-0002](decisions/0002-build-wxt-typescript.md)), giữ nguyên toàn bộ tính năng 0.4.
- Lưu cuộc họp vào **IndexedDB**, mỗi cuộc họp một bản ghi ([ADR-0003](decisions/0003-storage-indexeddb.md)); mô hình dữ liệu trong [architecture.md](architecture.md#mô-hình-dữ-liệu-mục-tiêu).
- Khái niệm "cuộc họp hiện tại": bấm **Ghi** trên tab Meet mới → tạo cuộc họp mới; nút **Xoá** đổi thành **Cuộc họp mới**.
- Chuyển dữ liệu cũ từ `chrome.storage.local` sang IndexedDB khi cập nhật lên 0.5.
- **Nguồn transcript dạng plug-in** ([ADR-0007](decisions/0007-pluggable-transcript-sources.md)): interface `TranscriptSource`; hai nguồn hiện có (phụ đề Meet, Micro) viết lại theo interface này; mọi nguồn đổ vào một hàm `ingest()` duy nhất.
- Content script tổ chức theo **bộ chuyển đổi nền tảng** (`platforms/meet.ts`) để thêm Teams… mà không đụng Meet.
- Trường dữ liệu chừa sẵn: `meetingKey` (ghép dữ liệu nhiều nguồn của cùng một cuộc họp), `externalRefs` (mã phiên bot), `updatedAt` / `syncPolicy` / `deletedAt` (đồng bộ, giai đoạn 7). Xem [architecture.md](architecture.md#mô-hình-dữ-liệu-mục-tiêu).
- Test tự động cho logic thuần: gộp câu phụ đề, định dạng thời gian, xuất Markdown, `ingest()` (ghép theo `meetingKey`, chống trùng).

**Tiêu chí hoàn thành**
- [x] `npm run build`, `npm run typecheck`, `npm test` đều pass.
- [x] Checklist thủ công trong [testing.md](testing.md) pass trên Meet thật.
- [x] Ghi 2 cuộc họp liên tiếp → cả 2 còn trong IndexedDB, dữ liệu không lẫn nhau.
- [x] Cập nhật từ 0.4 → dữ liệu cuộc họp đang có vẫn còn. *(test tự động; thực tế ID extension đổi khi chuyển sang WXT nên dữ liệu 0.4 không mang sang được)*
- [x] Test: một nguồn giả (fake `TranscriptSource`) đẩy dữ liệu → hiện trong side panel và lưu DB mà không sửa code lưu trữ/hiển thị.

---

## Giai đoạn 1 — Trang cài đặt + lịch sử cuộc họp

**Mục tiêu:** một trang riêng (mở trong tab) để cấu hình và xem lại các cuộc họp.

**Phạm vi** — các mục của trang:
1. **Lịch sử cuộc họp:** danh sách (ngày, tiêu đề, thời lượng, nền tảng), tìm theo nội dung, mở xem chi tiết, đổi tiêu đề, xuất `.md`, xoá.
2. **AI:** API key từng nhà cung cấp + nút "Kiểm tra kết nối"; nhà cung cấp/model mặc định. *(Giai đoạn 1 chỉ có Claude; giai đoạn 3 thêm các bên khác.)*
3. **Ghi:** ngôn ngữ mặc định, mặc định ẩn phụ đề Meet, tên của bạn.
4. **Mẫu tóm tắt:** *(làm ở giai đoạn 2)*.
5. **Tài liệu:** *(làm ở giai đoạn 5)*.
6. **Dữ liệu:** dung lượng đang dùng, xuất toàn bộ (JSON), xoá toàn bộ.

Side panel có nút ⚙ mở trang cài đặt; phần "Cài đặt AI" trong side panel chuyển hết sang trang này.

**Tiêu chí hoàn thành**
- [x] Mọi cài đặt đổi ở trang cài đặt có hiệu lực ngay trong side panel đang mở.
- [x] Mở lại cuộc họp cũ → xem transcript, ghi chú, tóm tắt; tóm tắt lại được.
- [x] "Kiểm tra kết nối" báo rõ: thành công / key sai / hết hạn mức / lỗi mạng.
- [x] Xoá toàn bộ dữ liệu có bước xác nhận ngay trên trang (gõ "XOÁ").

---

## Giai đoạn 2 — Nhiều kiểu tóm tắt

**Mục tiêu:** chọn kiểu tóm tắt theo mục đích; mặc định là tóm tắt nội dung.

**Phạm vi** — mẫu có sẵn:

| Mẫu | Đầu ra |
|---|---|
| Nội dung *(mặc định)* | Tóm tắt / Quyết định / Việc cần làm / Còn bỏ ngỏ (như 0.4) |
| Bàn giao nhiệm vụ | Bảng: người giao · người nhận · việc · hạn · trạng thái · ghi chú — xuất được CSV |
| Biên bản chính thức | Thành phần, nội dung từng mục, kết luận |
| Email follow-up | Email gửi người dự họp |
| Chỉ việc cần làm | Danh sách action item |

- Người dùng tự tạo/sửa mẫu (tên + prompt) trong trang cài đặt.
- Một cuộc họp lưu được nhiều bản tóm tắt (mỗi mẫu một bản).
- Mẫu "Bàn giao nhiệm vụ" dùng structured output (JSON theo schema) để ra bảng đúng cột, không phụ thuộc định dạng chữ.

**Tiêu chí hoàn thành**
- [ ] Mỗi mẫu có sẵn chạy được trên 1 transcript mẫu, đầu ra đúng cấu trúc.
- [ ] Bảng bàn giao xuất CSV mở được bằng Excel/Google Sheets, tiếng Việt không lỗi font (UTF-8 BOM).
- [ ] Mẫu tự tạo lưu lại sau khi tắt/mở Chrome.

---

## Giai đoạn 3 — Nhiều nhà cung cấp AI

**Mục tiêu:** chọn được Claude, ChatGPT, Gemini, Grok, Groq… cho từng việc.

**Phạm vi** — 3 adapter chung một interface ([ADR-0004](decisions/0004-llm-provider-adapters.md)):

| Adapter | Dùng cho |
|---|---|
| Anthropic | Claude |
| OpenAI-compatible | ChatGPT (OpenAI), Grok (xAI), Groq, DeepSeek, OpenRouter, máy chủ tự host… — chỉ khác base URL + key |
| Gemini | Google Gemini |

- Model: danh sách gợi ý + cho tự gõ tên model (khỏi sửa code khi nhà cung cấp ra model mới).
- Quyền truy cập domain của từng nhà cung cấp xin **lúc người dùng bật** (`optional_host_permissions`), không xin hết từ đầu.
- Cấu hình nhà cung cấp riêng cho từng việc: tóm tắt / hỏi đáp.

**Tiêu chí hoàn thành**
- [ ] Mỗi adapter: test tự động với `fetch` giả lập (đúng URL, header, body; đọc đúng câu trả lời; báo lỗi 401/429/5xx rõ ràng).
- [ ] Kiểm tra thật ít nhất 1 lần với mỗi nhà cung cấp người dùng có key.
- [ ] Đổi nhà cung cấp mặc định → tóm tắt dùng nhà cung cấp mới, không cần tải lại extension.

---

## Giai đoạn 4 — Hỏi trợ lý về cuộc họp

**Mục tiêu:** hỏi bằng chữ hoặc giọng nói về cuộc họp đang diễn ra hoặc cuộc họp cũ.

**Phạm vi**
- Khung chat trong side panel; hỏi về cuộc họp hiện tại (vd. "anh Long vừa nói gì về giá phòng?").
- Nút 🎤 để hỏi bằng giọng nói (dùng lại Web Speech API đang có).
- Ở trang lịch sử: hỏi về một cuộc họp cũ.
- Câu trả lời kèm mốc thời gian trong transcript để đối chiếu.
- **Trả lời trong chat Meet** (tuỳ chọn, mặc định tắt): ai gõ `@trợ lý …` trong khung chat Meet → extension trả lời vào chat, có tiền tố `[Trợ lý]`. Lưu ý: tin nhắn hiện dưới tên tài khoản của người cài extension; chỉ chạy khi người đó đang trong cuộc họp. Đây là bước đệm trước khi có bot.

**Tiêu chí hoàn thành**
- [ ] Câu hỏi về nội dung có trong transcript → trả lời đúng + mốc thời gian đúng.
- [ ] Câu hỏi về nội dung không có → trả lời "không thấy trong cuộc họp", không bịa.
- [ ] Hỏi bằng giọng nói tiếng Việt hoạt động.
- [ ] Chat Meet: `@trợ lý` được trả lời một lần (không lặp, không tự trả lời chính tin của trợ lý); tắt tuỳ chọn → không phản hồi.

---

## Giai đoạn 5 — Kho tài liệu nội bộ

**Mục tiêu:** đưa tài liệu nội bộ vào để trợ lý tra cứu và trả lời.

**Phạm vi**
- Tải lên PDF, DOCX, TXT, MD; đọc nội dung ngay trong trình duyệt; lưu IndexedDB.
- Chia đoạn + tìm kiếm theo từ khoá (BM25, chạy cục bộ); kho nhỏ thì gửi nguyên kho cho AI.
- Hỏi đáp trên tài liệu (chat + giọng nói), câu trả lời trích nguồn (tên tài liệu, trang/đoạn).
- Tuỳ chọn: tìm theo nghĩa (embeddings) — quyết định sau khi thử tìm theo từ khoá.

**Trước khi làm:** thống nhất loại tài liệu nào được phép gửi cho nhà cung cấp AI — xem [data-and-privacy.md](data-and-privacy.md).

**Tiêu chí hoàn thành**
- [ ] File PDF/DOCX tiếng Việt đọc ra chữ đúng (không lỗi dấu).
- [ ] Câu hỏi có đáp án trong tài liệu → trả lời đúng + trích đúng nguồn.
- [ ] Xoá tài liệu → không còn xuất hiện trong kết quả tìm kiếm.

---

## Giai đoạn 6 — Google Drive

**Mục tiêu:** thêm tài liệu bằng link Drive, đọc bằng chính tài khoản Google của người dùng ([ADR-0005](decisions/0005-google-drive-oauth.md)).

**Phạm vi**
- Nút "Kết nối Google Drive" → chọn tài khoản → cấp quyền đọc.
- Dán link → tải nội dung: Docs/Sheets/Slides xuất dạng chữ/CSV; PDF/DOCX tải file rồi đọc như giai đoạn 5.
- Chỉ đọc được file mà tài khoản đó có quyền xem.
- Làm mới tài liệu từ Drive khi file gốc thay đổi.

**Cần chuẩn bị:** Google Cloud project, bật Drive API, OAuth client loại Chrome Extension, extension ID cố định.

**Tiêu chí hoàn thành**
- [ ] Link file được chia sẻ cho mình → đọc được; link file không có quyền → báo lỗi rõ ràng.
- [ ] Ngắt kết nối Drive → token bị thu hồi.

---

## Giai đoạn 7 — Sao lưu, đồng bộ, chia sẻ

**Mục tiêu:** đổi máy vẫn có đủ lịch sử họp và tài liệu; chọn được cái gì được sao lưu; chia sẻ cho tài khoản khác ([ADR-0006](decisions/0006-sync-via-google-drive.md)).

**Phạm vi**
- **Cài đặt + mẫu tóm tắt** → `chrome.storage.sync` (tự theo tài khoản đăng nhập Chrome).
- **Cuộc họp + tài liệu** → thư mục `Meeting Assistant` trong Drive của người dùng, mỗi bản ghi một file JSON; quyền `drive.file` (chỉ thấy file do extension tạo).
- **Chọn phần sao lưu:** mỗi cuộc họp/tài liệu có `syncPolicy`: `local` (chỉ máy này) · `backup` · `shared`. Quy tắc mặc định đặt trong trang cài đặt; mặc định an toàn là `local`.
- **Đồng bộ:** đẩy bản ghi có `updatedAt` mới hơn; xoá lan truyền qua `deletedAt`; xung đột → bản `updatedAt` mới hơn thắng (dữ liệu chủ yếu là ghi thêm nên hiếm xung đột).
- **Khôi phục trên máy mới:** cài extension → đăng nhập Google → "Khôi phục".
- **Chia sẻ:** chia sẻ file cho email khác (xem / sửa) qua Drive API; người nhận thấy trong mục "Được chia sẻ với tôi" và nhập vào extension của họ (cần quyền đọc của giai đoạn 6).
- **Tuỳ chọn:** mã hoá trước khi tải lên bằng mật khẩu riêng (Web Crypto, AES-GCM). Quên mật khẩu = mất dữ liệu sao lưu.

**Tiêu chí hoàn thành**
- [ ] Máy A sao lưu → máy B (cùng tài khoản) khôi phục đủ cuộc họp/tài liệu có `syncPolicy ≠ local`; bản `local` không bị tải lên.
- [ ] Xoá ở máy A → máy B đồng bộ xong cũng mất.
- [ ] Chia sẻ một cuộc họp cho tài khoản C → C nhập được, đọc đúng nội dung; thu hồi chia sẻ → C không tải được bản mới.
- [ ] Bật mã hoá → file trên Drive không đọc được bằng mắt; khôi phục với đúng mật khẩu thì đọc được.

---

## Giai đoạn 8 — Nền tảng họp khác

**Mục tiêu:** ghi được transcript ngoài Google Meet ([ADR-0008](decisions/0008-platform-support-order.md)).

**Phạm vi** — theo thứ tự:
1. **Khảo sát Teams web** (1–2 giờ, như đã làm với Meet): phụ đề có tên người nói không, đọc kịp không, admin có tắt không. Ghi kết quả vào một file `docs/teams-integration.md`.
2. **Bộ chuyển đổi Teams web** (`platforms/teams.ts`) nếu khảo sát khả thi.
3. **Thu âm thanh tab** (`tabCapture` + offscreen document — dùng chung hạ tầng với giai đoạn 10) → dịch vụ speech-to-text streaming: phương án dự phòng cho **mọi** trang họp web, kể cả không có phụ đề. Là một `TranscriptSource` mới.
4. **Nhận diện người nói theo đèn "đang nói"** trên giao diện: `SpeakerActivitySource` cho từng nền tảng + hàm thuần `attributeSpeakers()` đổi "Người 1/2" thành tên thật ([architecture.md](architecture.md#nhận-diện-người-nói-từ-giao-diện)).

Zoom và người dùng app họp cài trên máy: để bot (giai đoạn 9) lo.

**Tiêu chí hoàn thành**
- [ ] Teams web: transcript có tên người nói, không mất câu khi nhiều người nói liên tục (nếu khảo sát khả thi).
- [ ] Thu âm thanh tab chạy trên một trang họp không có phụ đề; chi phí/phút được ghi lại.
- [ ] `attributeSpeakers()`: test tự động với dòng thời gian giả — gán đúng ≥ 90% từ ở đoạn không nói chen; đoạn nói chen không làm hỏng phần còn lại.
- [ ] Thêm nền tảng mới không phải sửa file của nền tảng cũ.

---

## Giai đoạn 9 — Kết nối bot họp

**Mục tiêu:** bot (dự án riêng, đang phát triển) vào họp như một người tham dự; extension là bảng điều khiển và nơi xem kết quả.

**Phạm vi**
- Thống nhất **hợp đồng tích hợp** — bản nháp: [bot-integration.md](bot-integration.md).
- `BotSource` (một `TranscriptSource`) nhận sự kiện từ server bot → `ingest()` → cùng một bản ghi cuộc họp (ghép theo `meetingKey`).
- Nút **"Mời trợ lý vào cuộc họp"** trong side panel; trạng thái bot (đang vào / đang ở trong / đã rời).
- Trang cài đặt: mục **Kết nối bot** (URL server + token).
- **Chống trùng:** cùng cuộc họp có cả bot và phụ đề Meet → chọn nguồn ưu tiên, nguồn kia dự phòng.
- Tuỳ chọn: tầng AI "remote" — bot/server làm tóm tắt, extension chỉ hiển thị.

**Tiêu chí hoàn thành**
- [ ] Mời bot từ extension → bot vào họp → transcript hiện trong side panel theo thời gian thực.
- [ ] Bật cả bot và phụ đề Meet → không có câu bị ghi hai lần.
- [ ] Mất kết nối server bot → extension báo rõ, tự kết nối lại, không mất dữ liệu đã nhận.

---

## Giai đoạn 10 — Ghi âm / ghi màn hình cuộc họp

**Mục tiêu:** lưu lại âm thanh (và tuỳ chọn hình ảnh) của cuộc họp thành file trên máy, gắn với cuộc họp trong lịch sử. Dành cho tài khoản không có tính năng ghi hình của Meet (chỉ có ở một số gói Google Workspace).

**Phạm vi**
- Hai nút riêng, độc lập với nút ghi transcript: **Ghi âm** (chỉ âm thanh) và **Ghi màn hình** (hình tab họp + âm thanh).
- Thu tab họp bằng `chrome.tabCapture` → `MediaRecorder` chạy trong **offscreen document** (service worker không giữ được luồng media).
- **Trộn thêm micro của người dùng** bằng Web Audio: âm thanh tab Meet *không* có giọng của chính người dùng (Meet không phát lại giọng mình).
- Lưu file `.webm` (thêm `.mp4` nếu Chrome hỗ trợ ghi trực tiếp) xuống máy qua `chrome.downloads`, tên file theo tiêu đề + ngày cuộc họp. Không lưu file lớn trong IndexedDB — chỉ lưu thông tin bản ghi vào `Meeting.recordings` ([architecture.md](architecture.md#mô-hình-dữ-liệu-mục-tiêu)).
- Trạng thái ghi theo máy trạng thái `idle → starting → recording → stopping` lưu trong `chrome.storage.session` (chống bấm hai lần gây lỗi "tab đang bị thu"); badge **REC** trên icon extension.
- Đóng side panel không làm dừng ghi; đóng tab họp → tự dừng và lưu phần đã ghi.
- **Nhắc thông báo:** trước khi bắt đầu, side panel nhắc người dùng thông báo cho người dự họp (người khác **không** thấy biểu tượng "đang ghi" như khi dùng tính năng ghi của Meet). Tuỳ chọn tự gửi một câu thông báo vào chat Meet (mặc định tắt — tin nhắn hiện dưới tên người dùng).

**Cần kiểm chứng trước khi làm:** gọi `tabCapture` từ nút trong side panel có được tính là thao tác người dùng hợp lệ không (nếu không → bắt đầu ghi từ nút trên icon extension).

**Tiêu chí hoàn thành**
- [ ] Ghi âm một cuộc họp 10 phút có hai người → file phát lại nghe rõ **cả hai giọng**, kể cả giọng người dùng.
- [ ] Ghi màn hình → file có hình tab Meet + âm thanh đầy đủ.
- [ ] Bấm Ghi liên tục / bấm Dừng hai lần → không lỗi, không tạo hai file.
- [ ] Đóng side panel giữa chừng → vẫn ghi; đóng tab Meet → file phần đã ghi vẫn được lưu.
- [ ] Bản ghi hiện trong thông tin cuộc họp (tên file, thời lượng, dung lượng).
- [ ] Thử ghi 60 phút: ghi lại dung lượng file và mức dùng CPU/RAM vào CHANGELOG.

---

## Câu hỏi còn mở

| # | Câu hỏi | Ảnh hưởng | Cần trả lời trước |
|---|---|---|---|
| Q1 | Công ty có dùng Google Workspace không? Extension chỉ dùng nội bộ? | Drive có cần Google duyệt không | Giai đoạn 6 |
| Q2 | Tài liệu nội bộ loại nào được phép gửi cho nhà cung cấp AI (Anthropic/OpenAI/Google/xAI/Groq)? | Phạm vi kho tài liệu, nhà cung cấp được dùng | Giai đoạn 5 |
| Q3 | Nhà cung cấp AI mặc định cho người dùng mới? | Cấu hình mặc định | Giai đoạn 3 |
| Q4 | Người dùng họp Teams bằng bản web hay app cài máy? Có cần Zoom không? | Giai đoạn 8 có đáng làm không, hay để bot lo | Giai đoạn 8 |
| Q5 | Bot dùng công nghệ gì, đẩy sự kiện ra ngoài thế nào (WebSocket/SSE/webhook), xác thực ra sao? | Hợp đồng tích hợp | Giai đoạn 9 (càng sớm càng tốt để giai đoạn 0 thiết kế khớp) |
| Q6 | Dịch vụ speech-to-text nào cho phương án thu âm thanh tab (chất lượng tiếng Việt, giá, có diarization)? | Chi phí, chất lượng | Giai đoạn 8 |
| Q7 | Mặc định sao lưu: tự động hay người dùng tự bật? Có bắt buộc mã hoá không? | Quyền riêng tư | Giai đoạn 7 |
| Q8 | Ghi âm/ghi màn hình: có tự gửi thông báo vào chat Meet không? Định dạng file và chất lượng video mặc định? | Quyền riêng tư, dung lượng file | Giai đoạn 10 |

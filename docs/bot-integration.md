# Hợp đồng tích hợp với bot họp

- **Trạng thái:** Bản nháp `v0` — chờ thông tin về bot (câu hỏi Q5 trong [roadmap](roadmap.md#câu-hỏi-còn-mở))
- **Cập nhật:** 2026-12-01
- **Liên quan:** [ADR-0007](decisions/0007-pluggable-transcript-sources.md), giai đoạn 9

Bot là dự án riêng: vào cuộc họp như một người tham dự (Meet, Zoom, Teams…), chạy trên server. Extension là **bảng điều khiển và nơi xem kết quả**. Tài liệu này là hợp đồng *mục tiêu*; nếu API thật của bot khác, chỉ cần viết lớp chuyển đổi trong `src/sources/bot.ts` — phần còn lại của extension không đổi.

## Vai trò

| Bên | Làm |
|---|---|
| **Bot / server bot** | Vào/rời cuộc họp, lấy transcript (+ tên người nói), đọc/gửi chat trong cuộc họp, (tuỳ chọn) chạy AI tóm tắt/trả lời |
| **Extension** | Gửi lệnh mời/rời/nhắn, nhận sự kiện, lưu vào cùng bản ghi cuộc họp (`ingest()`), hiển thị, tóm tắt (nếu không dùng AI của bot) |

## Kết nối

- **Base URL + token** người dùng nhập trong trang cài đặt (mục "Kết nối bot"). Extension xin quyền truy cập domain đó lúc lưu (`optional_host_permissions`).
- Xác thực: header `Authorization: Bearer <token>`.
- Phiên bản API trong đường dẫn: `/v0/...`. Thay đổi phá vỡ tương thích → `/v1/`.
- Kết nối nhận sự kiện giữ ở **side panel hoặc offscreen document** (service worker MV3 có thể bị tắt khi rảnh).

## Lệnh (extension → bot)

| Lệnh | Request | Response |
|---|---|---|
| Mời bot vào họp | `POST /v0/sessions` `{ meetingUrl, lang, botName? }` | `201 { sessionId, meetingKey, status }` |
| Xem trạng thái | `GET /v0/sessions/{id}` | `{ sessionId, meetingKey, status, startedAt, endedAt? }` |
| Cho bot rời họp | `DELETE /v0/sessions/{id}` | `204` |
| Nhắn vào chat cuộc họp | `POST /v0/sessions/{id}/chat` `{ text }` | `202` |
| Yêu cầu tóm tắt (tuỳ chọn) | `POST /v0/sessions/{id}/summaries` `{ templateId, prompt? }` | `202` → kết quả về qua sự kiện `summary.ready` |
| Nhận sự kiện | `GET /v0/sessions/{id}/events` (SSE) — hoặc WebSocket `/v0/sessions/{id}/ws` | luồng sự kiện bên dưới |
| Lấy lại sự kiện bị lỡ | `GET /v0/sessions/{id}/events?after=<seq>` | mảng sự kiện có `seq > after` |

`meetingKey` phải theo đúng quy ước của extension: `<platform>:<mã phòng>` (vd. `meet:abc-defg-hij`) — để transcript của bot và của extension trong **cùng cuộc họp** được ghép vào một bản ghi.

## Sự kiện (bot → extension)

Mọi sự kiện cùng một vỏ:

```json
{
  "v": 0,
  "seq": 42,
  "type": "transcript.entry",
  "sessionId": "bs_123",
  "meetingKey": "meet:abc-defg-hij",
  "at": 1796121250308,
  "data": {}
}
```

- `seq` tăng dần trong một phiên → extension nhớ `seq` cuối, mất kết nối thì lấy lại phần lỡ bằng `?after=seq` (SSE: header `Last-Event-ID`). **Không mất dữ liệu khi rớt mạng.**
- Sự kiện có thể đến trùng → extension xử lý theo `seq`, bỏ bản trùng.

| `type` | `data` | Extension làm gì |
|---|---|---|
| `session.status` | `{ status: 'joining' \| 'waiting_admission' \| 'in_meeting' \| 'left' \| 'error', message? }` | Hiện trạng thái bot trong side panel ("Đang chờ chủ phòng cho vào"…) |
| `transcript.entry` | `{ entryId, speaker?, speakerLabel?, text, final }` — cùng `entryId` = cập nhật câu đang nói dở | `ingest()` như mọi nguồn khác (`source: 'bot'`) |
| `speaker.activity` | `{ name, speaking }` | Đưa vào `attributeSpeakers()` nếu transcript chưa có tên |
| `participant.joined` / `participant.left` | `{ name, id? }` | Danh sách người dự (hiển thị, đưa vào biên bản) |
| `chat.message` | `{ from, text }` | Lưu; nếu bắt đầu bằng `@trợ lý` và bật trả lời tự động → xử lý như giai đoạn 4 |
| `summary.ready` | `{ templateId, text, data? }` | Lưu vào `Meeting.summaries` |
| `meeting.ended` | `{ reason }` | Đặt `endedAt`, đóng kết nối |

## Hành vi cần thống nhất với bot

- [ ] Bot có tự lấy tên người nói không, hay chỉ "Người 1/2" (cần `speaker.activity`)?
- [ ] Bot vào họp bằng tài khoản nào; chủ phòng có phải bấm cho vào không?
- [ ] Bot có báo cho người dự biết đang ghi (tin nhắn chat khi vào) không? *(khuyến nghị: có)*
- [ ] AI chạy ở bot hay ở extension? Nếu ở bot → extension dùng `LlmProvider` loại `remote`.
- [ ] Dữ liệu transcript lưu trên server bot bao lâu? → cập nhật [data-and-privacy.md](data-and-privacy.md).
- [ ] Giới hạn: số phiên đồng thời, thời lượng tối đa, chi phí/giờ.

## Chống trùng khi bot và extension cùng ghi

Cùng `meetingKey` có cả nguồn `caption` (extension) và `bot`: mặc định `primarySource = 'bot'` (bot không phụ thuộc người dùng còn trong cuộc họp hay không); nguồn còn lại vẫn lưu, ẩn khi hiển thị, tự lên thay khi nguồn chính mất kết nối quá 30 giây.

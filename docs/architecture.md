# Kiến trúc

Cập nhật: 2026-12-02 · Hiện tại: **0.6.0** · Đích: giai đoạn 0–9.

## Hiện tại (0.6.0)

WXT + Vite + TypeScript. Đã triển khai phần giai đoạn 0 của [cấu trúc mục tiêu](#mục-tiêu-sau-giai-đoạn-09):

| Phần | File |
|---|---|
| Entrypoints | `src/entrypoints/background.ts`, `sidepanel/`, `options/` (cài đặt + lịch sử, gđ 1), `meeting.content.ts`, `permission/` |
| Nền tảng | `src/platforms/meet.ts` (+ `types.ts`, `index.ts`) |
| Nguồn transcript | `src/sources/mic.ts`, `src/sources/captions.ts` (+ `types.ts`) |
| Lõi | `src/lib/types.ts`, `meeting.ts`, `db.ts`, `ingest.ts`, `settings.ts`, `summary.ts` |
| Test | `tests/meeting.test.ts`, `tests/ingest.test.ts` |

Cách ghi dữ liệu: [Ghi dữ liệu (từ 0.5)](#ghi-dữ-liệu-từ-05).

## Bản cũ 0.4.0 (JS thuần, đã thay ở 0.5 — giữ để tham khảo)

JavaScript thuần, không có bước build. Chrome Manifest V3.

```
manifest.json
service-worker.js            Bấm icon → mở side panel
sidepanel/                   Giao diện chính: Ghi, Micro, transcript, ghi chú, tóm tắt AI
  sidepanel.html / .css / .js
content/                     Chạy trong tab https://meet.google.com/*
  meet-captions.js           Đọc phụ đề Meet → chrome.storage.local.captions; nhận diện tên mình
  meet-control.js            Bật/tắt phụ đề, chọn ngôn ngữ, ẩn khung phụ đề theo lệnh từ side panel
permission/                  Trang xin quyền micro (side panel không tự hiện hộp thoại xin quyền)
```

### Thành phần và cách giao tiếp

```mermaid
flowchart LR
  SP[Side panel] -- "meetCapture {on, lang, hide}" --> ST[(chrome.storage.local)]
  ST -- onChanged --> MC[meet-control.js]
  MC -- bấm nút / chọn ngôn ngữ --> MEET[Trang Google Meet]
  MEET -- DOM phụ đề --> CAP[meet-captions.js]
  CAP -- "captions[], selfName" --> ST
  MC -- meetStatus --> ST
  ST -- onChanged --> SP
  SP -- fetch --> API[Claude API]
  SP -- Web Speech API --> MIC[Micro người dùng]
```

Mọi giao tiếp giữa side panel và tab Meet đi qua `chrome.storage.local` + sự kiện `onChanged`, không dùng message passing. Ưu điểm: side panel đóng vẫn ghi được, mở lại thấy đủ dữ liệu; không cần quyền `tabs`.

### Khoá trong `chrome.storage.local` (0.4.0)

| Khoá | Ghi bởi | Nội dung |
|---|---|---|
| `session` | side panel | `{ startTime, lang, transcript[], notes[], summary }` — **một** cuộc họp |
| `captions` | meet-captions | `[{ id, at, speaker, text }]` phụ đề Meet |
| `selfName` | meet-captions / side panel | Tên Meet của người dùng |
| `meetCapture` | side panel | Lệnh ghi: `{ on, lang, hide }` |
| `meetStatus` | meet-control | `{ text, at }` trạng thái báo về side panel |
| `anthropicKey` | side panel | Claude API key |

### Hạn chế đã biết

- Chỉ lưu một cuộc họp; bấm Xoá là mất.
- Không có test tự động; không có kiểm tra kiểu dữ liệu.
- Phụ đề và transcript micro dùng hai cấu trúc khác nhau, gộp lúc hiển thị.

---

## Mục tiêu (sau giai đoạn 0–9)

### Cấu trúc thư mục (WXT)

```
src/
  entrypoints/
    background.ts            Service worker: mở side panel, OAuth Drive (gđ 6), đồng bộ (gđ 7)
    sidepanel/               Ghi, transcript, ghi chú, tóm tắt, chat (gđ 4)
    options/                 Trang cài đặt + lịch sử cuộc họp (gđ 1)
    meeting.content.ts       Content script cho các trang họp — chọn bộ chuyển đổi theo URL
    offscreen/               Thu âm thanh/hình tab: speech-to-text (gđ 8), ghi âm/ghi màn hình ra file (gđ 10)
    permission/              Trang xin quyền micro
  platforms/                 Bộ chuyển đổi theo nền tảng (chạy trong content script)
    types.ts                 Interface PlatformAdapter
    meet.ts                  Phụ đề + điều khiển + đèn "đang nói" của Google Meet
    teams.ts                 (gđ 8)
  sources/                   Nguồn transcript (chạy trong trang extension)
    types.ts                 Interface TranscriptSource, SpeakerActivitySource
    captions.ts              Nhận phụ đề từ content script (qua chrome.storage)
    mic.ts                   Web Speech API
    tab-audio.ts             Âm thanh tab → speech-to-text (gđ 8)
    bot.ts                   Sự kiện từ server bot (gđ 9)
  lib/
    db.ts                    IndexedDB: meetings, templates, documents, chunks
    ingest.ts                Đường nạp dữ liệu chung: ghép theo meetingKey, chống trùng, lưu DB
    settings.ts              Cài đặt (chrome.storage.local/sync, có kiểu)
    meeting.ts               Logic thuần: gộp phụ đề, định dạng thời gian, xuất Markdown/CSV
    speakers.ts              attributeSpeakers(): ghép đèn "đang nói" với transcript (gđ 8)
    llm/
      types.ts               Interface LlmProvider
      anthropic.ts
      openai-compatible.ts   OpenAI, xAI (Grok), Groq, DeepSeek, OpenRouter…
      gemini.ts
      remote.ts              AI chạy ở server bot (gđ 9, tuỳ chọn)
    summary/templates.ts     Mẫu tóm tắt có sẵn (gđ 2)
    kb/                      Đọc file, chia đoạn, tìm kiếm (gđ 5)
    drive.ts                 Google Drive (gđ 6)
    sync.ts                  Sao lưu/đồng bộ/chia sẻ qua Drive (gđ 7)
    recording.ts             Máy trạng thái ghi âm/ghi màn hình, trộn micro, lưu file (gđ 10)
tests/                       Vitest cho lib/, sources/ (với dữ liệu giả)
docs/
```

Nguyên tắc:
- **Logic thuần nằm trong `lib/`** và có test; `entrypoints/` chỉ nối giao diện với `lib/`.
- **Thêm nền tảng = thêm một file trong `platforms/`. Thêm nguồn = thêm một file trong `sources/`.** Không sửa phần lưu trữ, hiển thị, tóm tắt ([ADR-0007](decisions/0007-pluggable-transcript-sources.md)).

### Nguồn transcript dạng plug-in

```mermaid
flowchart LR
  subgraph Trang họp
    PA[PlatformAdapter<br/>meet / teams]
  end
  PA -- phụ đề, đèn đang nói --> CS[sources/captions]
  MIC[sources/mic] --> ING
  TA[sources/tab-audio] --> ING
  BOT[sources/bot] --> ING
  CS --> ING[lib/ingest]
  ING --> DB[(IndexedDB)]
  ING --> UI[Side panel / Options]
  SPK[lib/speakers] -. gán tên người nói .-> ING
```

```ts
// Một nguồn chữ: phụ đề, micro, âm thanh tab, bot…
interface TranscriptSource {
  kind: 'caption' | 'mic' | 'tab-audio' | 'bot';
  start(ctx: { meetingKey: string; lang: string }): Promise<void>;
  stop(): Promise<void>;
  onEntries(cb: (entries: IncomingEntry[]) => void): void;   // bản mới hoặc bản sửa của cùng id
  onStatus(cb: (s: { state: 'starting' | 'live' | 'error' | 'stopped'; message?: string }) => void): void;
}
interface IncomingEntry {
  sourceEntryId: string;     // id do nguồn đặt — cùng id = cập nhật câu đang nói dở
  at: number;                // ms epoch
  speaker?: string;          // tên thật nếu nguồn biết
  speakerLabel?: string;     // "Người 1"… nếu nguồn chỉ biết theo giọng (diarization)
  text: string;
  final: boolean;
}

// Một nguồn "ai đang nói" lấy từ giao diện (đèn sáng, biểu tượng mic)
interface SpeakerActivitySource {
  onActivity(cb: (e: { at: number; name: string; speaking: boolean }) => void): void;
}

// Mỗi nền tảng họp, chạy trong content script
interface PlatformAdapter {
  id: 'meet' | 'teams';
  matches(url: URL): boolean;
  meetingCode(): string | null;                // → meetingKey = `${id}:${code}`
  observeCaptions?(cb: (entries: IncomingEntry[]) => void): void;
  observeSpeakerActivity?(cb: (e: { at: number; name: string; speaking: boolean }) => void): void;
  controlCaptions?(cfg: { on: boolean; lang: string; hide: boolean }): Promise<string>;
  selfName?(): string | null;
}
```

`ingest(meetingKey, source, entries)`:
1. Tìm hoặc tạo `Meeting` theo `meetingKey` (bot và extension cùng một cuộc họp → cùng một bản ghi).
2. Cập nhật câu theo `(source, sourceEntryId)`; câu mới thì thêm.
3. **Chống trùng giữa các nguồn:** mỗi cuộc họp có `primarySource`; nguồn khác vẫn lưu nhưng ẩn khi hiển thị/tóm tắt, dùng khi nguồn chính mất.
4. Ghi `updatedAt`; báo giao diện cập nhật.

### Nhận diện người nói từ giao diện

Dùng khi nguồn chữ không có tên thật (âm thanh tab, phụ đề không kèm tên):

1. `PlatformAdapter.observeSpeakerActivity` ghi lại dòng thời gian "ai đang sáng đèn".
2. Dịch vụ speech-to-text trả từng từ kèm mốc thời gian và nhãn giọng `speakerLabel` ("Người 1"…).
3. `attributeSpeakers(entries, activity)` — hàm thuần, có test:
   - Với mỗi `speakerLabel`, cộng thời gian trùng với từng người đang sáng đèn trên **toàn cuộc họp** → gán nhãn cho người trùng nhiều nhất (chịu được lệch giờ và nhiễu tốt hơn gán từng câu).
   - Không có diarization → gán từng từ theo người đang sáng đèn, lấy đa số trong câu; bỏ qua khoảng sáng < 300 ms (tạp âm).
   - Đoạn nhiều người cùng sáng đèn → giữ nhãn giọng, đánh dấu độ tin cậy thấp.
4. Giọng của chính người dùng xác định chắc chắn qua micro, không cần đoán.

Hạn chế: người không hiện ô trên màn hình (họp đông), nhiều người dùng chung một máy (phòng họp).

### Mô hình dữ liệu mục tiêu

**IndexedDB** — dữ liệu lớn, nhiều bản ghi ([ADR-0003](decisions/0003-storage-indexeddb.md)):

```ts
// Trường dùng chung cho mọi bản ghi được đồng bộ (gđ 7) — có từ gđ 0
interface Syncable {
  updatedAt: number;
  deletedAt?: number;                       // xoá mềm, để việc xoá lan sang máy khác
  syncPolicy: 'local' | 'backup' | 'shared';
}

interface Meeting extends Syncable {
  id: string;
  meetingKey: string;            // `${platform}:${code}`, vd. "meet:abc-defg-hij"; micro: "mic:<id>"
  title: string;                 // mặc định: "Họp <ngày giờ>", sửa được
  platform: 'meet' | 'teams' | 'mic' | 'other';
  lang: 'vi-VN' | 'en-US';
  startedAt: number;
  endedAt?: number;
  selfName?: string;
  primarySource?: TranscriptEntry['source'];  // nguồn hiển thị khi có nhiều nguồn
  externalRefs?: { botSessionId?: string; driveFileId?: string };
  recordings?: Recording[];      // gđ 10: file ghi âm/ghi màn hình (file nằm trên đĩa, đây chỉ là thông tin)
  entries: TranscriptEntry[];    // mọi nguồn, sắp theo thời gian
  notes: Note[];
  summaries: Summary[];          // nhiều bản, mỗi mẫu một bản (gđ 2)
}
interface TranscriptEntry {
  id: string;
  source: 'caption' | 'mic' | 'tab-audio' | 'bot';
  sourceEntryId: string;
  at: number;
  speaker?: string;
  speakerLabel?: string;
  speakerConfidence?: 'high' | 'low';
  text: string;
}
interface Note { id: string; at: number; text: string; }
interface Recording { id: string; kind: 'audio' | 'video'; startedAt: number; durationMs: number; filename: string; sizeBytes: number; mimeType: string; }
interface Summary { templateId: string; provider: string; model: string; createdAt: number; text: string; data?: unknown; }

interface SummaryTemplate extends Syncable { id: string; name: string; prompt: string; output: 'text' | 'handover-table'; builtIn: boolean; }

interface KbDocument extends Syncable { id: string; name: string; source: 'upload' | 'drive'; driveFileId?: string; mimeType: string; addedAt: number; }
interface KbChunk { id: string; documentId: string; index: number; text: string; page?: number; }
```

Object store: `meetings` (index `startedAt`, `meetingKey` duy nhất, `updatedAt`), `templates`, `documents`, `chunks` (index `documentId`).

`syncPolicy` mặc định `local` cho đến khi có quyết định Q7 trong [roadmap](roadmap.md#câu-hỏi-còn-mở).

**`chrome.storage.local`** — cài đặt nhỏ + kênh lệnh với content script:

Từ 0.5 (khoá thật nằm trong `src/lib/settings.ts`):

| Khoá | Nội dung |
|---|---|
| `currentMeetingId` | Cuộc họp đang ghi / đang hiển thị trong side panel |
| `lang`, `hideCaptions`, `selfName`, `anthropicKey` | Cài đặt |
| `meetCapture`, `meetStatus` | Kênh lệnh Ghi/Dừng với content script (như 0.4) |

Dự kiến từ giai đoạn 1–7: gom cài đặt vào một khoá `settings` `{ defaultLang, hideCaptions, selfName, providers: {...}, tasks: { summary, chat }, bot: { url, token } }`; phần không bí mật đồng bộ qua `chrome.storage.sync` (gđ 7); API key/token **không** đồng bộ.

### Ghi dữ liệu (từ 0.5)

- Content script **không** ghi được IndexedDB của extension (IndexedDB trong content script thuộc origin của trang Meet) → phụ đề gửi bằng `runtime.sendMessage({ type: 'captions', batch })` về **background**; background là nơi duy nhất ghi phụ đề (`sources/captions.ts` → `ingest()`). Message đánh thức service worker nên side panel đóng vẫn ghi được.
- Side panel ghi câu từ micro, ghi chú, tóm tắt cũng qua `ingest()` / `updateMeeting()`.
- Hai ngữ cảnh cùng ghi → mọi thao tác ghi chạy dưới một khoá **Web Locks** (`navigator.locks`, dùng chung theo origin của extension) để không ghi đè lẫn nhau.
- Sau mỗi lần ghi, `ingest` phát `{ type: 'updated', id }` trên `BroadcastChannel('meeting-assistant:meetings')` → side panel tải lại cuộc họp.
- **Cùng một link Meet dùng lại nhiều lần** (họp định kỳ): `meetingKey` giống nhau nhưng là cuộc họp khác. `ingest` chỉ ghép vào cuộc họp cùng `meetingKey` **chưa kết thúc** và **có hoạt động trong 2 giờ gần nhất**; không thì tạo cuộc họp mới. Nút "Cuộc họp mới" kết thúc cuộc họp hiện tại.

### Luồng tóm tắt (gđ 2–3)

```mermaid
sequenceDiagram
  participant U as Người dùng
  participant SP as Side panel / Options
  participant DB as IndexedDB
  participant P as LlmProvider (adapter)
  U->>SP: Chọn mẫu, bấm Tóm tắt
  SP->>DB: Đọc meeting + template
  SP->>P: complete({ system: template.prompt, user: transcript })
  P-->>SP: text (hoặc JSON cho bảng bàn giao)
  SP->>DB: Lưu Summary
  SP-->>U: Hiển thị + xuất .md / .csv
```

### Quyền Chrome (mục tiêu)

| Quyền | Lý do | Khi nào |
|---|---|---|
| `sidePanel`, `storage` | Giao diện chính, lưu cài đặt | Đã có |
| `unlimitedStorage` | Kho tài liệu lớn trong IndexedDB | gđ 5 |
| `identity` | Đăng nhập Google để đọc Drive | gđ 6 |
| host `meet.google.com` | Content script | Đã có |
| host `api.anthropic.com` | Claude | Đã có → chuyển sang optional ở gđ 3 |
| optional host: `api.openai.com`, `generativelanguage.googleapis.com`, `api.x.ai`, `api.groq.com`… | Xin khi người dùng bật nhà cung cấp | gđ 3 |
| host `www.googleapis.com` | Drive API | gđ 6–7 |
| host `teams.microsoft.com` (và các domain Teams liên quan) | Content script Teams web | gđ 8 |
| `tabCapture`, `offscreen` | Thu âm thanh/hình tab họp | gđ 8, 10 |
| `downloads` | Lưu file ghi âm/ghi màn hình xuống máy | gđ 10 |
| optional host: dịch vụ speech-to-text đã chọn | Gửi âm thanh tab | gđ 8 |
| optional host: server bot (người dùng nhập URL) | Nhận sự kiện / gửi lệnh cho bot | gđ 9 |

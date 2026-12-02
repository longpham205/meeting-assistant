const $ = (id) => document.getElementById(id);
const toggleBtn = $('toggle');
const micBtn = $('mic');
const hideChk = $('hide-cc');
const langSel = $('lang');
const timerEl = $('timer');
const statusEl = $('status');
const transcriptEl = $('transcript');
const interimEl = $('interim');
const notesEl = $('notes');
const noteInput = $('note-input');
const selfNameInput = $('self-name');
const summaryEl = $('summary');
const summarizeBtn = $('summarize');
const apiKeyInput = $('api-key');
const SELF_LABELS = ['Bạn', 'You']; // nhãn Meet dùng cho chính mình

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

// state lưu trong chrome.storage.local để đóng/mở panel không mất dữ liệu
let state = { startTime: null, lang: 'vi-VN', transcript: [], notes: [], summary: '' };
let captions = []; // phụ đề Meet do content script ghi: { id, at, speaker, text }
let recognition = null;
let running = false; // chế độ micro
let meetOn = false; // đang ghi Google Meet (phụ đề)

function fmt(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${m}:${sec}` : `${m}:${sec}`;
}
const elapsed = () => (state.startTime ? Date.now() - state.startTime : 0);

async function save() {
  try {
    await chrome.storage.local.set({ session: state });
  } catch (err) {
    console.error('save failed:', err);
  }
}

function setStatus(text) {
  statusEl.textContent = text;
}

function line(t, text, speaker) {
  const el = document.createElement('p');
  const ts = document.createElement('span');
  ts.className = 'ts';
  ts.textContent = fmt(t);
  el.append(ts);
  if (speaker) {
    const sp = document.createElement('strong');
    sp.className = 'speaker';
    sp.textContent = `${speaker}: `;
    el.append(sp);
  }
  el.append(document.createTextNode(text));
  return el;
}

// Gộp transcript micro + phụ đề Meet, sắp theo thời gian
function allEntries() {
  const fromCaptions = captions.map((c) => ({
    t: c.at - state.startTime,
    speaker: c.speaker,
    text: c.text,
  }));
  return [...state.transcript, ...fromCaptions].sort((a, b) => a.t - b.t);
}

function syncStartTime() {
  if (!state.startTime && captions.length) {
    state.startTime = Math.min(...captions.map((c) => c.at));
    save();
  }
}

function render() {
  syncStartTime();
  transcriptEl.replaceChildren(...allEntries().map((e) => line(e.t, e.text, e.speaker)));
  transcriptEl.scrollTop = transcriptEl.scrollHeight;
  notesEl.replaceChildren(
    ...state.notes.map((n) => {
      const li = document.createElement('li');
      li.append(line(n.t, n.text));
      return li;
    })
  );
  summaryEl.textContent = state.summary || '';
  langSel.value = state.lang;
  timerEl.textContent = fmt(elapsed());
}

function updateButton() {
  toggleBtn.textContent = meetOn ? '■ Dừng ghi' : '● Ghi';
  toggleBtn.classList.toggle('recording', meetOn);
  micBtn.textContent = running ? '■ Tắt micro' : '🎤 Micro';
  micBtn.classList.toggle('recording', running);
  langSel.disabled = running;
}

function createRecognition() {
  const rec = new SpeechRecognition();
  rec.lang = state.lang;
  rec.continuous = true;
  rec.interimResults = true;

  rec.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const text = res[0].transcript.trim();
      if (res.isFinal) {
        if (text) {
          state.transcript.push({ t: elapsed(), text });
          transcriptEl.append(line(elapsed(), text));
          transcriptEl.scrollTop = transcriptEl.scrollHeight;
          save();
        }
      } else {
        interim += text + ' ';
      }
    }
    interimEl.textContent = interim;
  };

  rec.onerror = (event) => {
    if (event.error === 'no-speech' || event.error === 'aborted') return; // onend sẽ tự chạy lại
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      stop();
      setStatus('Chưa có quyền micro. Đã mở tab cấp quyền — cấp xong quay lại bấm "Micro".');
      chrome.tabs.create({ url: chrome.runtime.getURL('permission/permission.html') });
      return;
    }
    if (event.error === 'network') {
      setStatus('Lỗi mạng: nhận dạng giọng nói của Chrome cần Internet. Đang thử lại…');
      return;
    }
    setStatus(`Lỗi nhận dạng: ${event.error}`);
  };

  // Chrome tự ngắt sau một lúc im lặng → khởi động lại nếu vẫn đang ghi
  rec.onend = () => {
    if (!running) return;
    try {
      rec.start();
    } catch (err) {
      console.error('restart failed:', err);
    }
  };
  return rec;
}

function start() {
  if (!SpeechRecognition) {
    setStatus('Trình duyệt không hỗ trợ Web Speech API.');
    return;
  }
  if (!state.startTime) state.startTime = Date.now();
  running = true;
  recognition = createRecognition();
  try {
    recognition.start();
  } catch (err) {
    running = false;
    setStatus(`Không khởi động được: ${err.message}`);
    updateButton();
    return;
  }
  setStatus('Đang nghe micro…');
  updateButton();
  save();
}

function stop() {
  running = false;
  recognition?.stop();
  recognition = null;
  interimEl.textContent = '';
  setStatus('Đã dừng.');
  updateButton();
}

function toMarkdown({ withSummary = true } = {}) {
  const date = state.startTime ? new Date(state.startTime).toLocaleString('vi-VN') : '';
  const summary = withSummary && state.summary ? `## Tóm tắt\n\n${state.summary}\n\n` : '';
  const selfName = selfNameInput.value.trim();
  const who = (s) => (selfName && SELF_LABELS.includes(s) ? selfName : s);
  const tr = allEntries()
    .map((e) => `- [${fmt(e.t)}] ${e.speaker ? `**${who(e.speaker)}:** ` : ''}${e.text}`)
    .join('\n');
  const nt = state.notes.map((n) => `- [${fmt(n.t)}] ${n.text}`).join('\n');
  return `# Cuộc họp ${date}\n\n${summary}## Ghi chú\n\n${nt || '_(trống)_'}\n\n## Transcript\n\n${tr || '_(trống)_'}\n`;
}

// ---- Tóm tắt bằng Claude API (gọi thẳng từ side panel, key của người dùng lưu ở chrome.storage.local) ----
function summaryPrompt(lang) {
  const language = lang === 'en-US' ? 'English' : 'tiếng Việt';
  return `Bạn là thư ký cuộc họp. Người dùng gửi ghi chú và transcript của một cuộc họp trong thẻ <transcript>. Transcript lấy từ phụ đề tự động nên có thể sai chính tả, lặp từ hoặc thiếu dấu câu; hãy hiểu theo ngữ cảnh.

Viết biên bản ngắn gọn bằng ${language}, gồm đúng các mục sau:
Tóm tắt: 3–5 câu về nội dung chính.
Quyết định: những điều đã chốt.
Việc cần làm: ai làm, làm gì, hạn (nếu có nhắc tới).
Còn bỏ ngỏ: câu hỏi hoặc vấn đề chưa giải quyết.

Chỉ dựa vào nội dung có trong transcript và ghi chú, không suy đoán thêm. Mục nào không có thông tin thì ghi "Không có". Trả về văn bản thuần, dùng gạch đầu dòng "-" trong từng mục, không dùng bảng hay ký hiệu markdown khác.`;
}

function apiErrorMessage(status, data) {
  if (status === 401) return 'API key không hợp lệ. Kiểm tra lại trong "Cài đặt AI".';
  if (status === 403) return 'API key không có quyền dùng model này.';
  if (status === 429) return 'Đang bị giới hạn tốc độ hoặc hết hạn mức. Thử lại sau ít phút.';
  if (status >= 500) return 'Máy chủ Claude đang bận hoặc lỗi. Thử lại sau.';
  return `Lỗi ${status}: ${data?.error?.message || 'không rõ'}`;
}

async function summarize() {
  const key = apiKeyInput.value.trim();
  if (!key) {
    $('ai-settings').open = true;
    apiKeyInput.focus();
    setStatus('Nhập Claude API key trong "Cài đặt AI" trước.');
    return;
  }
  if (!allEntries().length && !state.notes.length) {
    setStatus('Chưa có transcript hay ghi chú để tóm tắt.');
    return;
  }
  summarizeBtn.disabled = true;
  setStatus('Đang tóm tắt… (có thể mất 10–60 giây)');
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2026-10-21',
        'anthropic-beta': 'server-side-fallback-2026-07-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        output_config: { effort: 'medium' },
        fallbacks: 'default', // bị từ chối theo chính sách → API tự chạy lại bằng model dự phòng
        system: summaryPrompt(state.lang),
        messages: [{ role: 'user', content: `<transcript>\n${toMarkdown({ withSummary: false })}\n</transcript>` }],
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setStatus(apiErrorMessage(res.status, data));
      return;
    }
    if (data.stop_reason === 'refusal') {
      setStatus('Claude từ chối tóm tắt nội dung này.');
      return;
    }
    const text = data.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    if (!text) {
      setStatus('Claude không trả về nội dung. Thử lại.');
      return;
    }
    state.summary = data.stop_reason === 'max_tokens' ? `${text}\n\n(…bị cắt do quá dài)` : text;
    summaryEl.textContent = state.summary;
    save();
    setStatus('Đã tóm tắt. Copy / Tải .md sẽ kèm phần tóm tắt.');
  } catch (err) {
    setStatus(`Không gọi được Claude API: ${err.message}`);
  } finally {
    summarizeBtn.disabled = false;
  }
}

summarizeBtn.addEventListener('click', summarize);
apiKeyInput.addEventListener('change', () => {
  chrome.storage.local.set({ anthropicKey: apiKeyInput.value.trim() })
    .catch((err) => console.error('save key failed:', err));
});

// Gửi lệnh cho tab Meet (content/meet-control.js): bật/tắt phụ đề, ngôn ngữ, ẩn khung phụ đề
async function setMeetCapture(on) {
  meetOn = on;
  if (on && !state.startTime) {
    state.startTime = Date.now();
    save();
  }
  updateButton();
  setStatus(on ? 'Đang bật phụ đề trên Meet…' : 'Đã dừng ghi.');
  const sentAt = Date.now();
  try {
    await chrome.storage.local.set({ meetCapture: { on, lang: state.lang, hide: hideChk.checked } });
  } catch (err) {
    setStatus(`Lỗi: ${err.message}`);
    return;
  }
  if (!on) return;
  // Không tab Meet nào phản hồi → nhắc người dùng
  setTimeout(async () => {
    const { meetStatus } = await chrome.storage.local.get('meetStatus');
    if (meetOn && (!meetStatus || meetStatus.at < sentAt)) {
      setStatus('Chưa thấy cuộc họp Google Meet. Vào họp (hoặc tải lại tab Meet) — phụ đề sẽ tự bật.');
    }
  }, 5000);
}

toggleBtn.addEventListener('click', () => setMeetCapture(!meetOn));
micBtn.addEventListener('click', () => (running ? stop() : start()));

langSel.addEventListener('change', () => {
  state.lang = langSel.value;
  save();
  if (meetOn) setMeetCapture(true);
});

hideChk.addEventListener('change', () => {
  if (meetOn) setMeetCapture(true);
});

setInterval(() => {
  if (meetOn || running) timerEl.textContent = fmt(elapsed());
}, 1000);

$('note-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = noteInput.value.trim();
  if (!text) return;
  if (!state.startTime) state.startTime = Date.now();
  state.notes.push({ t: elapsed(), text });
  noteInput.value = '';
  render();
  save();
});

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(toMarkdown());
    setStatus('Đã copy vào clipboard.');
  } catch (err) {
    setStatus(`Copy lỗi: ${err.message}`);
  }
});

$('export').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([toMarkdown()], { type: 'text/markdown' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `meeting-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('clear').addEventListener('click', () => {
  if (running) stop();
  state = { startTime: meetOn ? Date.now() : null, lang: state.lang, transcript: [], notes: [], summary: '' };
  captions = [];
  render();
  save();
  chrome.storage.local.set({ captions: [] }).catch((err) => console.error('clear captions failed:', err));
  setStatus('Đã xoá. Sẵn sàng cho cuộc họp mới.');
});

selfNameInput.addEventListener('change', () => {
  chrome.storage.local.set({ selfName: selfNameInput.value.trim() }).catch((err) => console.error('save selfName failed:', err));
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.selfName && document.activeElement !== selfNameInput) {
    selfNameInput.value = changes.selfName.newValue || '';
  }
  if (changes.meetStatus?.newValue) setStatus(changes.meetStatus.newValue.text);
  if (changes.meetCapture) {
    meetOn = !!changes.meetCapture.newValue?.on;
    updateButton();
  }
  if (!changes.captions) return;
  captions = changes.captions.newValue || [];
  render();
  if (!captions.length) return;
  // Đã có phụ đề Meet (có tên người nói) → tắt micro để tránh ghi trùng và thu tạp âm
  if (running) {
    stop();
    setStatus('Đã tắt micro vì đang có phụ đề Google Meet.');
  } else if (!meetOn) {
    setStatus('Đang đọc phụ đề Google Meet…');
  }
});

(async () => {
  try {
    const { session, captions: saved, selfName, meetCapture, anthropicKey } =
      await chrome.storage.local.get(['session', 'captions', 'selfName', 'meetCapture', 'anthropicKey']);
    apiKeyInput.value = anthropicKey || '';
    if (session) state = { ...state, ...session };
    captions = saved || [];
    selfNameInput.value = selfName || '';
    meetOn = !!meetCapture?.on;
    hideChk.checked = meetCapture?.hide ?? true;
  } catch (err) {
    console.error('load failed:', err);
  }
  render();
  updateButton();
})();

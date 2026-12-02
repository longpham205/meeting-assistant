import { browser } from 'wxt/browser';
import { getMeeting } from '../../lib/db';
import {
  endCurrentMeeting,
  ensureCurrentMeeting,
  getCurrentMeetingId,
  ingest,
  MEETINGS_CHANNEL,
  updateMeeting,
  type MeetingEvent,
} from '../../lib/ingest';
import { addNote, formatElapsed, latestSummary, newId, timeLabel, toMarkdown, visibleEntries, type TimeMode } from '../../lib/meeting';
import { KEYS, type MeetCapture, type MeetStatus } from '../../lib/settings';
import type { Lang, Meeting } from '../../lib/types';
import { MicSource } from '../../sources/mic';
import { requestSummary, SUMMARY_MODEL } from './summarize';

const toggleBtn = document.querySelector<HTMLButtonElement>('#toggle')!;
const micBtn = document.querySelector<HTMLButtonElement>('#mic')!;
const hideChk = document.querySelector<HTMLInputElement>('#hide-cc')!;
const langSel = document.querySelector<HTMLSelectElement>('#lang')!;
const timerEl = document.querySelector('#timer')!;
const statusEl = document.querySelector('#status')!;
const transcriptEl = document.querySelector('#transcript')!;
const interimEl = document.querySelector('#interim')!;
const notesEl = document.querySelector('#notes')!;
const noteInput = document.querySelector<HTMLInputElement>('#note-input')!;
const selfNameInput = document.querySelector<HTMLInputElement>('#self-name')!;
const summaryEl = document.querySelector('#summary')!;
const summarizeBtn = document.querySelector<HTMLButtonElement>('#summarize')!;
const timeModeSel = document.querySelector<HTMLSelectElement>('#time-mode')!;
const clearBtn = document.querySelector<HTMLButtonElement>('#clear')!;

let timeMode: TimeMode = 'elapsed';

let currentMeetingId: string | undefined;
let meeting: Meeting | undefined;
let meetingLoad = 0;
let meetOn = false;
let capturePending = false;
let captureTimeout: number | undefined;
let captureRequest = 0;
let mic: MicSource | undefined;
let micStartedAt = 0;
let micPending = false;
let micWrite = Promise.resolve();
let savingNote = false;
let endingMeeting = false;

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));
const setStatus = (message: string) => { statusEl.textContent = message; };
const showError = (error: unknown) => setStatus(`Lỗi: ${errorMessage(error)}`);
const selectedLang = (): Lang => langSel.value === 'en-US' ? 'en-US' : 'vi-VN';
const context = () => ({ lang: selectedLang(), selfName: selfNameInput.value.trim() });

function line(time: string, text: string, speaker?: string): HTMLParagraphElement {
  const row = document.createElement('p');
  const timestamp = document.createElement('span');
  timestamp.className = 'ts';
  timestamp.textContent = time;
  row.append(timestamp);
  if (speaker) {
    const name = document.createElement('strong');
    name.className = 'speaker';
    name.textContent = `${speaker}:`;
    row.append(name);
  }
  const body = document.createTextNode('');
  body.textContent = speaker ? ` ${text}` : text;
  row.append(body);
  return row;
}

function updateTimer(): void {
  timerEl.textContent = formatElapsed(meeting ? (meeting.endedAt ?? Date.now()) - meeting.startedAt : 0);
}

function renderMeeting(): void {
  const transcript = document.createDocumentFragment();
  const notes = document.createDocumentFragment();
  if (meeting) {
    for (const entry of visibleEntries(meeting)) {
      transcript.append(line(timeLabel(entry.at, meeting.startedAt, timeMode), entry.text, entry.speaker));
    }
    for (const note of meeting.notes) {
      const item = document.createElement('li');
      item.append(line(timeLabel(note.at, meeting.startedAt, timeMode), note.text));
      notes.append(item);
    }
  }
  transcriptEl.replaceChildren(transcript);
  transcriptEl.scrollTop = transcriptEl.scrollHeight;
  notesEl.replaceChildren(notes);
  summaryEl.textContent = meeting ? latestSummary(meeting) : '';
  updateTimer();
}

function updateButtons(): void {
  toggleBtn.textContent = meetOn ? '■ Dừng ghi' : '● Ghi';
  toggleBtn.classList.toggle('recording', meetOn);
  toggleBtn.disabled = capturePending;
  micBtn.textContent = mic ? '■ Tắt micro' : '🎤 Micro';
  micBtn.classList.toggle('recording', !!mic);
  micBtn.disabled = micPending || endingMeeting;
  langSel.disabled = micPending || !!mic;
  clearBtn.disabled = micPending || savingNote || endingMeeting;
}

async function refreshMeeting(id: string | undefined, liveUpdate: boolean): Promise<void> {
  const load = ++meetingLoad;
  const previous = meeting;
  if (id !== currentMeetingId) {
    currentMeetingId = id;
    meeting = undefined;
    renderMeeting();
  }
  if (!id) return;
  try {
    const loaded = await getMeeting(id);
    if (load !== meetingLoad) return;
    meeting = loaded;
    renderMeeting();
    if (mic && meeting?.entries.some((entry) => entry.source === 'caption' && entry.at > micStartedAt)) {
      await stopMic('Đã tắt micro vì đang có phụ đề Google Meet.');
    } else if (liveUpdate && !meetOn && !mic && meeting) {
      const previousCaptions = new Map(previous?.entries
        .filter((entry) => entry.source === 'caption')
        .map((entry) => [entry.id, entry]));
      if (meeting.entries.some((entry) => {
        if (entry.source !== 'caption') return false;
        const old = previousCaptions.get(entry.id);
        return !old || old.text !== entry.text || old.speaker !== entry.speaker;
      })) {
        setStatus('Đang đọc phụ đề Google Meet…');
      }
    }
  } catch (error) {
    if (load === meetingLoad) showError(error);
  }
}

const meetingsChannel = new BroadcastChannel(MEETINGS_CHANNEL);
meetingsChannel.addEventListener('message', ({ data }: MessageEvent<MeetingEvent>) => {
  if (data?.type === 'updated' && data.id === currentMeetingId) void refreshMeeting(data.id, true);
});

async function checkMeetStatus(request: number, sentAt: number): Promise<void> {
  try {
    const saved = await browser.storage.local.get(KEYS.meetStatus);
    const status = saved[KEYS.meetStatus] as MeetStatus | undefined;
    if (request === captureRequest && meetOn && (!status || status.at <= sentAt)) {
      setStatus('Chưa thấy cuộc họp Google Meet. Vào họp (hoặc tải lại tab Meet) — phụ đề sẽ tự bật.');
    }
  } catch (error) {
    if (request === captureRequest) showError(error);
    else console.error('Không đọc được trạng thái Google Meet:', error);
  }
}

async function setMeetCapture(on: boolean, preferences: { lang?: Lang; hideCaptions?: boolean } = {}): Promise<void> {
  const request = ++captureRequest;
  window.clearTimeout(captureTimeout);
  const capture: MeetCapture = { on, lang: selectedLang(), hide: hideChk.checked };
  setStatus(on ? 'Đang bật phụ đề trên Meet…' : 'Đã dừng ghi.');
  const sentAt = Date.now();
  capturePending = true;
  updateButtons();
  try {
    await browser.storage.local.set({ ...preferences, [KEYS.meetCapture]: capture });
    if (on && request === captureRequest) {
      captureTimeout = window.setTimeout(() => {
        void checkMeetStatus(request, sentAt);
      }, Math.max(0, 5000 - (Date.now() - sentAt)));
    }
  } catch (error) {
    showError(error);
  } finally {
    if (request === captureRequest) {
      capturePending = false;
      updateButtons();
    }
  }
}

function saveSetting(key: string, value: string | boolean): void {
  void browser.storage.local.set({ [key]: value }).catch(showError);
}

toggleBtn.addEventListener('click', () => { void setMeetCapture(!meetOn); });
langSel.addEventListener('change', () => {
  const lang = selectedLang();
  if (meetOn) void setMeetCapture(true, { [KEYS.lang]: lang });
  else saveSetting(KEYS.lang, lang);
});
hideChk.addEventListener('change', () => {
  const hide = hideChk.checked;
  if (meetOn) void setMeetCapture(true, { [KEYS.hideCaptions]: hide });
  else saveSetting(KEYS.hideCaptions, hide);
});
selfNameInput.addEventListener('change', () => saveSetting(KEYS.selfName, selfNameInput.value.trim()));
timeModeSel.addEventListener('change', () => {
  timeMode = timeModeSel.value === 'clock' ? 'clock' : 'elapsed';
  renderMeeting();
  saveSetting(KEYS.timeMode, timeMode);
});
document.querySelector('#open-settings')!.addEventListener('click', () => {
  void browser.runtime.openOptionsPage().catch(showError);
});

async function stopMic(status?: string): Promise<void> {
  const source = mic;
  mic = undefined;
  interimEl.textContent = '';
  updateButtons();
  updateTimer();
  if (status) setStatus(status);
  try {
    await source?.stop();
  } catch (error) {
    console.error('Không dừng được micro:', error);
  }
}

async function openMicPermission(): Promise<void> {
  await stopMic('Chưa có quyền micro. Đã mở tab cấp quyền — cấp xong quay lại bấm "Micro".');
  try {
    await browser.tabs.create({ url: browser.runtime.getURL('/permission.html') });
  } catch (error) {
    showError(error);
  }
}

async function startMic(): Promise<void> {
  if (!MicSource.isSupported()) {
    setStatus('Trình duyệt không hỗ trợ Web Speech API.');
    return;
  }
  micPending = true;
  updateButtons();
  try {
    const ctx = context();
    const sessionId = newId();
    const active = await ensureCurrentMeeting(`mic:${sessionId}`, ctx);
    const source = new MicSource();
    let live = false;
    source.onEntries((batch) => {
      if (mic !== source) return;
      interimEl.textContent = batch.entries.filter((entry) => !entry.final).map((entry) => entry.text).join(' ');
      // MicSource result IDs restart at zero each time the mic is turned back on.
      const entries = batch.entries.filter((entry) => entry.final).map((entry) => ({
        ...entry,
        sourceEntryId: `${sessionId}:${entry.sourceEntryId}`,
      }));
      if (!entries.length) return;
      const ingestContext = context();
      micWrite = micWrite.then(async () => {
        await ingest({ meetingKey: batch.meetingKey, source: 'mic', entries }, ingestContext);
      }).catch(showError);
    });
    source.onStatus(({ state, message }) => {
      if (mic !== source) return;
      if (message === 'not-allowed') {
        void openMicPermission();
      } else if (state === 'live') {
        live = true;
        setStatus('Đang nghe micro…');
      } else if (state === 'error' && message) {
        setStatus(message);
      }
    });
    mic = source;
    micStartedAt = Date.now();
    await source.start({ meetingKey: active.meetingKey, lang: ctx.lang });
    if (mic === source && !live) await stopMic();
  } catch (error) {
    await stopMic(`Không khởi động được: ${errorMessage(error)}`);
  } finally {
    micPending = false;
    updateButtons();
    updateTimer();
  }
}

micBtn.addEventListener('click', () => {
  if (mic) void stopMic('Đã dừng.');
  else void startMic();
});

window.setInterval(() => {
  if (meetOn || mic) updateTimer();
}, 1000);

document.querySelector('#note-form')!.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = noteInput.value.trim();
  if (!text || savingNote || endingMeeting) return;
  savingNote = true;
  updateButtons();
  try {
    const id = await getCurrentMeetingId() ?? (await ensureCurrentMeeting(`other:${newId()}`, context())).id;
    const updated = await updateMeeting(id, (active) => addNote(active, text, Date.now()));
    if (!updated) throw new Error('Không tìm thấy cuộc họp.');
    if (noteInput.value.trim() === text) noteInput.value = '';
  } catch (error) {
    showError(error);
  } finally {
    savingNote = false;
    updateButtons();
  }
});

clearBtn.addEventListener('click', async () => {
  endingMeeting = true;
  updateButtons();
  try {
    if (mic) await stopMic();
    await micWrite;
    const endingId = currentMeetingId;
    await endCurrentMeeting();
    if (currentMeetingId === endingId) await refreshMeeting(undefined, false);
    setStatus('Đã kết thúc cuộc họp. Lần ghi tiếp theo sẽ tạo cuộc họp mới.');
  } catch (error) {
    showError(error);
  } finally {
    endingMeeting = false;
    updateButtons();
  }
});

function exportMarkdown(): string {
  return meeting
    ? toMarkdown(meeting, { selfName: selfNameInput.value.trim(), timeMode })
    : '# Cuộc họp \n\n## Ghi chú\n\n_(trống)_\n\n## Transcript\n\n_(trống)_\n';
}

document.querySelector('#copy')!.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(exportMarkdown());
    setStatus('Đã copy vào clipboard.');
  } catch (error) {
    setStatus(`Copy lỗi: ${errorMessage(error)}`);
  }
});

document.querySelector('#export')!.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([exportMarkdown()], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `meeting-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.md`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

summarizeBtn.addEventListener('click', async () => {
  let key = '';
  try {
    const saved = await browser.storage.local.get(KEYS.anthropicKey);
    key = typeof saved[KEYS.anthropicKey] === 'string' ? (saved[KEYS.anthropicKey] as string).trim() : '';
  } catch (error) {
    showError(error);
    return;
  }
  if (!key) {
    setStatus('Chưa có Claude API key — đã mở trang cài đặt để nhập.');
    void browser.runtime.openOptionsPage().catch(showError);
    return;
  }
  const active = meeting;
  if (!active || (!visibleEntries(active).length && !active.notes.length)) {
    setStatus('Chưa có transcript hay ghi chú để tóm tắt.');
    return;
  }
  summarizeBtn.disabled = true;
  setStatus('Đang tóm tắt… (có thể mất 10–60 giây)');
  try {
    const { lang, selfName } = context();
    const result = await requestSummary(key, lang, toMarkdown(active, { withSummary: false, selfName, timeMode }));
    if ('error' in result) {
      setStatus(result.error);
      return;
    }
    try {
      const now = Date.now();
      const updated = await updateMeeting(active.id, (stored) => ({
        ...stored,
        summaries: [...stored.summaries, {
          templateId: 'content',
          provider: 'anthropic',
          model: SUMMARY_MODEL,
          createdAt: now,
          text: result.text,
        }],
        updatedAt: now,
      }));
      if (!updated) throw new Error('Không tìm thấy cuộc họp.');
      if (currentMeetingId === active.id) {
        setStatus('Đã tóm tắt. Copy / Tải .md sẽ kèm phần tóm tắt.');
      }
    } catch (error) {
      setStatus(`Không lưu được tóm tắt: ${errorMessage(error)}`);
    }
  } catch (error) {
    setStatus(`Không gọi được Claude API: ${errorMessage(error)}`);
  } finally {
    summarizeBtn.disabled = false;
  }
});

const settingKeys = [
  KEYS.currentMeetingId, KEYS.meetCapture, KEYS.lang, KEYS.hideCaptions,
  KEYS.selfName, KEYS.timeMode,
];

function applySetting(key: string, value: unknown, liveUpdate: boolean): void {
  switch (key) {
    case KEYS.currentMeetingId:
      void refreshMeeting(typeof value === 'string' ? value : undefined, liveUpdate);
      break;
    case KEYS.meetCapture:
      meetOn = (value as MeetCapture | undefined)?.on === true;
      if (!meetOn) window.clearTimeout(captureTimeout);
      updateButtons();
      updateTimer();
      break;
    case KEYS.meetStatus: {
      const status = value as MeetStatus | undefined;
      if (status) setStatus(status.text);
      break;
    }
    case KEYS.lang:
      langSel.value = value === 'en-US' ? 'en-US' : 'vi-VN';
      break;
    case KEYS.hideCaptions:
      hideChk.checked = value !== false;
      break;
    case KEYS.selfName:
      if (document.activeElement !== selfNameInput) {
        selfNameInput.value = typeof value === 'string' ? value : '';
      }
      break;
    case KEYS.timeMode:
      timeMode = value === 'clock' ? 'clock' : 'elapsed';
      timeModeSel.value = timeMode;
      renderMeeting();
      break;
  }
}

// Avoid applying an older startup snapshot over a storage event received while loading it.
let changedDuringLoad: Set<string> | undefined = new Set();
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  for (const [key, change] of Object.entries(changes)) {
    changedDuringLoad?.add(key);
    applySetting(key, change.newValue, true);
  }
});

void browser.storage.local.get(settingKeys).then((saved) => {
  for (const key of settingKeys) {
    if (!changedDuringLoad?.has(key)) applySetting(key, saved[key], false);
  }
}).catch(showError).finally(() => {
  changedDuringLoad = undefined;
});

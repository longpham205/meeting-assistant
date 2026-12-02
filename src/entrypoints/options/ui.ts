import { formatElapsed, meetingDurationMs } from '../../lib/meeting';
import type { Meeting, Platform } from '../../lib/types';

const platforms: Record<Platform, string> = {
  meet: 'Google Meet',
  mic: 'Micro',
  teams: 'Teams',
  other: 'Khác',
};
const dateTimeFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
export const dateTime = (at: number) => dateTimeFormat.format(at);

export function describeMeeting(meeting: Meeting): string {
  return `${dateTime(meeting.startedAt)} · ${formatElapsed(meetingDurationMs(meeting))} · ${platforms[meeting.platform]}`;
}

export function element<T extends HTMLElement>(selector: string, root: ParentNode = document): T {
  const match = root.querySelector<T>(selector);
  if (!match) throw new Error(`Thiếu thành phần giao diện: ${selector}`);
  return match;
}

export function setStatus(node: HTMLElement, message: string, kind: 'ok' | 'error' | '' = ''): void {
  node.textContent = message;
  node.classList.toggle('ok', kind === 'ok');
  node.classList.toggle('error', kind === 'error');
}

export function download(text: string, type: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  try {
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function fileDate(at: number): string {
  return new Date(at).toLocaleDateString('sv-SE');
}

import { browser } from 'wxt/browser';
import { MEETINGS_CHANNEL, type MeetingEvent } from '../../lib/ingest';
import { KEYS } from '../../lib/settings';
import { refreshData } from './data';
import { openHistory, refreshHistory } from './history';
import './preferences';

type Section = 'history' | 'ai' | 'recording' | 'templates' | 'documents' | 'data';

const sections = document.querySelectorAll<HTMLElement>('main > section');
const links = document.querySelectorAll<HTMLAnchorElement>('nav a');
let activeSection: Section;

function meetingId(hash: string): string {
  const id = hash.slice('#history/'.length);
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

function route(moveFocus: boolean): void {
  const hash = location.hash;
  switch (hash) {
    case '#ai':
    case '#recording':
    case '#templates':
    case '#documents':
    case '#data':
      activeSection = hash.slice(1) as Section;
      break;
    default:
      activeSection = 'history';
  }
  for (const section of sections) section.hidden = section.id !== activeSection;
  for (const link of links) {
    if (link.hash === `#${activeSection}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (activeSection === 'history') openHistory(hash.startsWith('#history/') ? meetingId(hash) : undefined);
  if (activeSection === 'data') void refreshData();

  if (moveFocus) {
    const heading = document.querySelector<HTMLElement>('main > section:not([hidden]) h2:not([hidden] h2)');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }
}

const meetings = new BroadcastChannel(MEETINGS_CHANNEL);
meetings.addEventListener('message', (event: MessageEvent<MeetingEvent>) => {
  if (event.data?.type !== 'updated' || typeof event.data.id !== 'string') return;
  if (activeSection === 'history') refreshHistory(event.data.id);
  if (activeSection === 'data') void refreshData();
});

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || activeSection !== 'history') return;
  if (location.hash.startsWith('#history/')) {
    if (changes[KEYS.timeMode]) refreshHistory();
  } else if (changes[KEYS.currentMeetingId]) {
    refreshHistory();
  }
});

window.addEventListener('hashchange', () => route(true));
route(false);

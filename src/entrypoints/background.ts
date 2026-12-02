import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { ingest, migrateLegacyStorage } from '../lib/ingest';
import { KEYS, type MeetCapture } from '../lib/settings';
import { CaptionMessageSource } from '../sources/captions';

export default defineBackground(() => {
  // Bấm icon extension → mở side panel
  browser.runtime.onInstalled.addListener(async () => {
    try {
      await browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    } catch (err) {
      console.error('setPanelBehavior failed:', err);
    }
  });

  // Phụ đề từ content script → IndexedDB. Background là nơi duy nhất ghi phụ đề.
  const captions = new CaptionMessageSource();
  captions.onEntries(async (batch) => {
    try {
      const r = await browser.storage.local.get([KEYS.meetCapture, KEYS.selfName]);
      const lang = (r[KEYS.meetCapture] as MeetCapture | undefined)?.lang ?? 'vi-VN';
      await ingest(batch, { lang, selfName: r[KEYS.selfName] as string | undefined });
    } catch (err) {
      console.error('[Meeting Assistant] ingest captions failed:', err);
    }
  });

  // Dữ liệu 0.4 → IndexedDB (an toàn khi chạy lại)
  migrateLegacyStorage().catch((err) => console.error('[Meeting Assistant] legacy migration failed:', err));
});

import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

export default defineBackground(() => {
  // Bấm icon extension → mở side panel
  browser.runtime.onInstalled.addListener(async () => {
    try {
      await browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    } catch (err) {
      console.error('setPanelBehavior failed:', err);
    }
  });
});

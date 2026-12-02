// Content script cho trang họp: chọn bộ chuyển đổi theo URL, gửi phụ đề về background,
// thực hiện lệnh Ghi/Dừng (bật phụ đề, chọn ngôn ngữ, ẩn khung) từ side panel.
import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { KEYS, type MeetCapture, type MeetStatus } from '../lib/settings';
import { findPlatform } from '../platforms';
import { MEET_HIDE_CSS } from '../platforms/meet';
import type { CaptionsMessage } from '../sources/captions';

export default defineContentScript({
  matches: ['https://meet.google.com/*'],
  main(ctx) {
    const platform = findPlatform(new URL(location.href));
    if (!platform) return;

    const style = document.createElement('style');
    style.textContent = MEET_HIDE_CSS;
    document.documentElement.append(style);

    // Phụ đề → background (background ghi IndexedDB)
    const stopCaptions = platform.observeCaptions?.((entries) => {
      const code = platform.meetingCode();
      if (!code) return;
      const message: CaptionsMessage = {
        type: 'captions',
        batch: { meetingKey: `${platform.id}:${code}`, source: 'caption', entries },
      };
      browser.runtime.sendMessage(message).catch((err) => {
        // Extension vừa được reload → content script cũ mất kết nối, bỏ qua
        console.debug('[Meeting Assistant] send captions failed:', err);
      });
    });
    ctx.onInvalidated(() => stopCaptions?.());

    // Lệnh Ghi/Dừng từ side panel
    let cfg: MeetCapture = { on: false, lang: 'vi-VN', hide: true };
    let applied = true; // cfg đã áp lên giao diện chưa
    let busy = false;
    let selfName: string | null = null;
    let lastSelfCheck = 0;

    const report = (text: string) => {
      const status: MeetStatus = { text, at: Date.now() };
      browser.storage.local.set({ [KEYS.meetStatus]: status }).catch((err) => console.debug('[Meeting Assistant] report failed:', err));
    };

    const apply = async () => {
      busy = true;
      try {
        if (platform.controlCaptions) report(await platform.controlCaptions(cfg));
      } catch (err) {
        report(`Lỗi điều khiển ${platform.id}: ${(err as Error).message}`);
      } finally {
        platform.applyHide?.(cfg.on && cfg.hide);
        busy = false;
      }
    };

    // Áp dụng khi cfg đổi, hoặc khi vừa vào phòng (bấm Ghi trước khi vào họp)
    ctx.setInterval(() => {
      platform.applyHide?.(cfg.on && cfg.hide);
      if (!applied && !busy && platform.isInMeeting()) {
        applied = true;
        void apply();
      }
      if (!selfName && platform.detectSelfName && Date.now() - lastSelfCheck > 5000) {
        lastSelfCheck = Date.now();
        selfName = platform.detectSelfName();
        if (selfName) {
          browser.storage.local.set({ [KEYS.selfName]: selfName }).catch((err) => console.debug('[Meeting Assistant] save selfName failed:', err));
        }
      }
    }, 1000);

    browser.storage.onChanged.addListener((changes, area) => {
      const next = changes[KEYS.meetCapture]?.newValue as MeetCapture | undefined;
      if (area !== 'local' || !next) return;
      cfg = { ...cfg, ...next };
      applied = false;
    });

    void (async () => {
      try {
        const r = await browser.storage.local.get(KEYS.meetCapture);
        const saved = r[KEYS.meetCapture] as MeetCapture | undefined;
        if (saved?.on) {
          cfg = { ...cfg, ...saved };
          applied = false;
        }
      } catch (err) {
        console.debug('[Meeting Assistant] load meetCapture failed:', err);
      }
    })();
  },
});

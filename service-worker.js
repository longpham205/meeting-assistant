// Bấm icon extension → mở side panel
chrome.runtime.onInstalled.addListener(async () => {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch (err) {
    console.error('setPanelBehavior failed:', err);
  }
});

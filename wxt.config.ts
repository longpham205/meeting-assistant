import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: 'Meeting Assistant',
    description: 'Ghi transcript Google Meet kèm tên người nói, ghi chú và tóm tắt bằng AI.',
    permissions: ['sidePanel', 'storage'],
    host_permissions: ['https://api.anthropic.com/*'],
    action: { default_title: 'Mở Meeting Assistant' },
  },
});

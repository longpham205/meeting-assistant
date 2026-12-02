import { expect, test } from 'vitest';
import { browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing/fake-browser';

test('provides a fake browser', () => {
  expect(browser).toBe(fakeBrowser);
});

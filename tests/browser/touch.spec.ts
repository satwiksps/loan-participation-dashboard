import { test, expect } from './fixture.ts';

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

test('phone users can edit amounts and reach the other columns without losing the row ID', async ({
  page,
}) => {
  await page.goto('/');
  const atlas = page.locator('[row-id="P-101"] [col-id="participationAmount"]');
  await expect(atlas).toBeInViewport({ ratio: 0.99 });
  await atlas.tap();
  await atlas.locator('input').fill('30000');
  await page.getByRole('heading', { name: 'Participation records' }).tap();
  await expect(page.locator('.ag-row-pinned [col-id="participationAmount"]')).toHaveText(
    '$125,000.00',
  );
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.getByLabel('Jump to column').selectOption('ultimateLenderAmount');
  const allocated = page.locator('[row-id="P-101"] [col-id="ultimateLenderAmount"]');
  await expect(allocated).toBeInViewport({ ratio: 0.99 });
  await expect(allocated).toHaveText('$7,500.00');
  await expect(page.locator('[row-id="P-101"] [col-id="id"]')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

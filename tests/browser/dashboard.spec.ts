import { test, expect } from './fixture.ts';
import type { Page } from '@playwright/test';

const cell = (page: Page, field: string, id = 'P-101') =>
  page.locator(`[row-id="${id}"] [col-id="${field}"]`);
const total = (page: Page) => page.locator('.ag-row-pinned [col-id="participationAmount"]');

async function edit(page: Page, field: string, value: string, id?: string) {
  const target = cell(page, field, id);
  await target.dblclick();
  const editor = target.locator('input');
  await editor.fill(value);
  await editor.press('Enter');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(total(page)).toHaveText('$135,000.00');
});

test('sort, combine filters and reconcile totals after an edit and reload', async ({ page }) => {
  await page.getByRole('columnheader', { name: 'Participation amount' }).click();
  await expect(page.locator('[row-index="0"] [col-id="id"]').first()).toHaveText('P-104');
  await page.getByLabel('Filter by lender').selectOption('Bank North');
  await expect(total(page)).toHaveText('$100,000.00');
  await edit(page, 'participationAmount', '42,500.50');
  await expect(cell(page, 'remainingBalance')).toHaveText('$57,499.50');
  await expect(cell(page, 'ultimateLenderAmount')).toHaveText('$10,625.13');
  await expect(total(page)).toHaveText('$102,500.50');
  await expect(page.locator('.metric.participationAmount dd')).toHaveText('$102,500.50');
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.getByLabel('Search records').fill('Cedar');
  await expect(total(page)).toHaveText('$60,000.00');
  await page.getByLabel('Search records').fill('Beacon');
  await expect(total(page)).toHaveText('$0.00');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(total(page)).toHaveText('$137,500.50');
  await page.reload();
  await expect(cell(page, 'participationAmount')).toHaveText('$42,500.50');
});

test('null, zero and a positive percentage are distinct', async ({ page }) => {
  await edit(page, 'ultimateLender', '');
  await expect(cell(page, 'allocationPercentage')).toHaveText('—');
  await expect(cell(page, 'ultimateLenderAmount')).toHaveText('—');
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.reload();
  await expect(cell(page, 'ultimateLender')).toHaveText('—');
  await cell(page, 'allocationPercentage').dblclick();
  await expect(page.locator('.ag-cell input')).toHaveCount(0);
  await edit(page, 'ultimateLender', 'Fund Green');
  await expect(cell(page, 'allocationPercentage')).toHaveText('0%');
  await expect(cell(page, 'ultimateLenderAmount')).toHaveText('$0.00');
  await expect(page.getByText('All changes saved')).toBeVisible();
  await edit(page, 'allocationPercentage', '100%');
  await expect(cell(page, 'ultimateLenderAmount')).toHaveText('$40,000.00');
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.reload();
  await expect(cell(page, 'allocationPercentage')).toHaveText('100%');
});

test('reject invalid values without changing the participation or totals', async ({ page }) => {
  for (const value of ['-1', '12oops', '100000.01', '']) {
    await edit(page, 'participationAmount', value);
    await expect(page.getByRole('alert')).toContainText('P-101');
    await expect(cell(page, 'participationAmount')).toHaveText('$40,000.00');
    await expect(total(page)).toHaveText('$135,000.00');
    await page.getByLabel('Dismiss error').click();
  }
  await edit(page, 'allocationPercentage', '101');
  await expect(page.getByRole('alert')).toContainText('0 to 100');
  await expect(cell(page, 'allocationPercentage')).toHaveText('25%');
});

test('clear immediately, then restore dependent values on server rejection', async ({ page }) => {
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/participations/P-101', async (route) => {
    await delayed;
    await route.fulfill({ status: 500, json: { error: 'Save failed.' } });
  });
  await edit(page, 'ultimateLender', '');
  await expect(page.getByText('Saving…')).toBeVisible();
  await expect(cell(page, 'allocationPercentage')).toHaveText('—');
  await expect(cell(page, 'ultimateLenderAmount')).toHaveText('—');
  await expect(page.locator('.metric.ultimateLenderAmount dd')).toHaveText('$30,000.00');
  await edit(page, 'participationAmount', '20000', 'P-102');
  await expect(total(page)).toHaveText('$130,000.00');
  release();
  await expect(page.getByRole('alert')).toContainText('Save failed.');
  await expect(cell(page, 'ultimateLender')).toHaveText('Fund Red');
  await expect(cell(page, 'allocationPercentage')).toHaveText('25%');
  await expect(cell(page, 'ultimateLenderAmount')).toHaveText('$10,000.00');
  await expect(page.locator('.metric.ultimateLenderAmount dd')).toHaveText('$40,000.00');
  await expect(total(page)).toHaveText('$130,000.00');
});

test('export only matching rows with numeric amounts and literal lender names', async ({
  page,
}) => {
  await edit(page, 'ultimateLender', '=Example');
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.getByLabel('Search records').fill('Atlas');
  await expect(total(page)).toHaveText('$40,000.00');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const file = await download;
  const stream = await file.createReadStream();
  let csv = '';
  for await (const chunk of stream) csv += chunk;
  expect(csv.trim().split(/\r?\n/)).toHaveLength(2);
  expect(csv).toContain('"P-101"');
  expect(csv).toContain('"40000"');
  expect(csv).toContain("'=Example");
});

test('editing a numeric filter match removes it from the total but keeps the saved row', async ({
  page,
}) => {
  const header = page.getByRole('columnheader', { name: 'Participation amount' });
  await header.hover();
  await header.locator('.ag-header-cell-filter-button').click();
  const filter = page.locator('.ag-filter input').first();
  await filter.fill('40000');
  await expect(total(page)).toHaveText('$40,000.00');
  await filter.press('Escape');
  await edit(page, 'participationAmount', '40001');
  await expect(total(page)).toHaveText('$0.00');
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(cell(page, 'participationAmount')).toHaveText('$40,001.00');
  await expect(total(page)).toHaveText('$135,001.00');
});

test('a failed load offers refresh without showing a false zero balance', async ({ page }) => {
  await page.route('**/api/participations', (route) => route.abort(), { times: 1 });
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Refresh');
  await expect(page.locator('.summary')).not.toBeVisible();
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(total(page)).toHaveText('$135,000.00');
  await expect(page.getByRole('alert')).not.toBeVisible();
});

test('escape cancels an edit and a network failure restores the saved total', async ({ page }) => {
  const amount = cell(page, 'participationAmount');
  await amount.dblclick();
  const input = amount.locator('input');
  await input.fill('90000');
  await input.press('Escape');
  await expect(amount).toHaveText('$40,000.00');
  await page.route('**/api/participations/P-101', (route) => route.abort());
  await edit(page, 'participationAmount', '55000');
  await expect(page.getByRole('alert')).toContainText('could not be confirmed');
  await expect(amount).toHaveText('$40,000.00');
  await expect(total(page)).toHaveText('$135,000.00');
});

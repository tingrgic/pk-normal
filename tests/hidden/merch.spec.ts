import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('merch filters, favourites persistence, dialog focus and club return', async ({ page }) => {
  await page.goto('/#shop');
  await expect(page.locator('.merch-product')).toHaveCount(27);
  await page.getByRole('button', { name: 'Istraži kolekciju' }).click();
  await expect(page).toHaveURL(/#shop$/);
  await expect(page.locator('#merch-collection')).toBeFocused();
  const open = page.getByRole('button', { name: 'Pogledaj koncept: Double out', exact: true });
  await open.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Spremi u izbor' }).click();
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await page.getByRole('button', { name: 'Moj izbor' }).click();
  await expect(page.locator('.merch-product')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Moj izbor' })).toContainText('01');
  await page.getByRole('button', { name: 'Za igru', exact: true }).click();
  await expect(page.locator('.merch-product')).toHaveCount(1);
  await page.getByRole('button', { name: 'Sve', exact: true }).click();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
  // Newly added concepts use the shop's deferred translations, including details.
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: 'View concept: Kamagra dart', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('contains no medicine');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Deutsch', exact: true }).click();
  await expect(page.locator('.merch-grid')).toContainText('Notenheft');
  await page.getByRole('button', { name: 'Hrvatski', exact: true }).click();
});
for (const [width, height] of [[390,844],[430,932],[844,390],[932,430],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]]) {
  test(`merch viewport ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({width,height});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/#shop');
    await expect(page.locator('.merch-product')).toHaveCount(27);
    for (const image of await page.locator('.merch-page img').all()) await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => Array.from(document.querySelectorAll<HTMLImageElement>('.merch-page img')).every(i => i.complete && i.naturalWidth > 0));
    await page.evaluate(() => window.scrollTo(0,0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await expect(page.getByRole('heading',{level:1})).toHaveCount(1);
    await page.screenshot({path:`test-results/merch-${width}x${height}.png`,fullPage:true});
    const speak = async (language: string) => { await page.evaluate((value) => localStorage.setItem('pk-normal-language-v1', value), language); await page.reload(); await expect(page.locator('html')).toHaveAttribute('lang', language); await expect(page.locator('.merch-product')).toHaveCount(27); };
    await speak('en');
    await expect(page.locator('#merch-title')).toContainText('ABNORMAL');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await speak('de');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
}

const {test,expect}=require('@playwright/test');
const APP='/',INTERNAL_RECOVERY='/hear3-privacy/';

test('official website opens the one AudioCal Hear app without any version choice',async({page})=>{
 await page.goto(APP);
 await expect(page).toHaveURL(/\/$/);
 await expect(page.getByRole('heading',{level:1})).toContainText('Encuentra tu sonido.');
 await expect(page.getByTestId('focus-begin')).toBeVisible();
 await expect(page.locator('a[href*="/hear2/"]')).toHaveCount(0);
 await expect(page.locator('a[href*="hear3-preview"]')).toHaveCount(0);
 await expect(page.locator('audio')).toHaveCount(0);
});

test('opening the single app does not silently create or rewrite older records',async({page})=>{
 await page.goto(INTERNAL_RECOVERY);
 await page.evaluate(()=>localStorage.removeItem('audiocal-hear-profiles-v1'));
 await page.goto(APP);
 expect(await page.evaluate(()=>localStorage.getItem('audiocal-hear-profiles-v1')))
  .toBe(null);
 await expect(page.locator('audio')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=
  document.documentElement.clientWidth+2)).toBe(true);
});

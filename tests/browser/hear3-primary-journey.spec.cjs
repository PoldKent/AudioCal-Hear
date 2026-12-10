const {test,expect}=require('./fixtures.cjs');

test('official root starts the safe tonal exam; Mis EQ is optional',async({page})=>{
 await page.goto('/');
 await page.evaluate(()=>localStorage.setItem('audiocal-hear-profiles-v1','V2_UNALTERED'));
 await page.goto('/');
 await expect(page.getByTestId('focus-begin')).toBeVisible();
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.getByTestId('focus-confirm')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('audiocal-hear-profiles-v1'))).toBe('V2_UNALTERED');
 await page.locator('#ajustes > summary').click();
 await page.locator('#open-saved').click();
 await expect(page.getByTestId('focus-saved')).toBeVisible();
 await expect(page.locator('#saved-list li')).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('audiocal-hear-profiles-v1'))).toBe('V2_UNALTERED');
});


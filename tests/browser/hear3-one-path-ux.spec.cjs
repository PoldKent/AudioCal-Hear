const {test,expect}=require('./fixtures.cjs');

test('Home prioritizes one safe action while secondary functions remain on demand',async({page})=>{
 await page.goto('/');
 await expect(page.getByTestId('focus-begin')).toBeVisible();
 await expect(page.getByRole('heading',{name:'Encuentra tu sonido.'})).toBeVisible();
 await expect(page.locator('#ajustes')).not.toHaveAttribute('open');
 await expect(page.getByTestId('focus-ready')).toBeHidden();
 await expect(page.locator('nav,.app-grid,#profile-count,#eq-count')).toHaveCount(0);
 await page.locator('#ajustes > summary').click();
 await expect(page.getByRole('button',{name:'Mis EQ guardados'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Borrar mis datos de este navegador'})).toBeVisible();
 await page.locator('#ajustes > summary').click();
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.getByTestId('focus-tones')).toBeHidden();
});


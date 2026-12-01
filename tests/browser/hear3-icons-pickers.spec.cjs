const {test,expect}=require('@playwright/test');

test('device types and languages are icon/flag pickers that drive the real selects',async({page})=>{
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 // Device type: five buttons with an icon each; headphones chosen by default.
 const types=['headphones','speaker','car','application','interface'];
 for(const t of types)await expect(page.getByTestId('focus-category-'+t).locator('svg')).toHaveCount(1);
 await expect(page.getByTestId('focus-category-headphones')).toHaveAttribute('aria-pressed','true');
 await expect(page.getByTestId('focus-model')).toBeVisible();
 await page.getByTestId('focus-category-car').click();
 await expect(page.getByTestId('focus-category')).toHaveValue('car');
 await expect(page.getByTestId('focus-category-car')).toHaveAttribute('aria-pressed','true');
 await expect(page.getByTestId('focus-category-headphones')).toHaveAttribute('aria-pressed','false');
 await expect(page.getByTestId('focus-acoustic')).toBeVisible();
 await expect(page.getByTestId('focus-model')).toBeHidden();
 // Programmatic changes (e.g. a test or a restored choice) are mirrored too.
 await page.getByTestId('focus-category').selectOption('speaker');
 await expect(page.getByTestId('focus-category-speaker')).toHaveAttribute('aria-pressed','true');
 // Languages: eight flags drawn as SVG (emoji flags are not shown on Windows).
 await page.locator('#ajustes > summary').click();
 const langs=['es','en','fr','pt','it','de','zh','ja'];
 for(const l of langs)await expect(page.getByTestId('hear-language-'+l).locator('svg')).toHaveCount(1);
 await page.getByTestId('hear-language-de').click();
 await expect(page.locator('html')).toHaveAttribute('lang','de');
 await expect(page.getByTestId('hear-language')).toHaveValue('de');
 await expect(page.getByTestId('hear-language-de')).toHaveAttribute('aria-pressed','true');
 // Labels follow the language; icons stay.
 await expect(page.getByTestId('focus-category-car')).toContainText('Auto');
 await expect(page.locator('#new-test svg, #tone-stop svg').first()).toBeAttached();
 // Theme: system / light / dark with icons.
 await page.getByTestId('hear3-theme-dark').click();
 await expect(page.locator('html')).toHaveAttribute('data-hear3-theme','dark');
 await expect(page.getByTestId('hear3-theme-choice')).toHaveValue('dark');
});

test('buttons keep their icon after a language change',async({page})=>{
 await page.goto('/');
 await page.locator('#ajustes > summary').click();
 await page.getByTestId('hear-language-en').click();
 await page.getByTestId('focus-begin').click();
 await expect(page.locator('#noise-measure')).toContainText('noise');
 await expect(page.locator('#noise-measure .ui-icon svg')).toHaveCount(1);
 await page.locator('#ajustes > summary').click();
 await page.getByTestId('hear-language-ja').click();
 await expect(page.locator('#noise-measure .ui-icon svg')).toHaveCount(1);
 await expect(page.locator('#open-saved .ui-icon svg')).toHaveCount(1);
});

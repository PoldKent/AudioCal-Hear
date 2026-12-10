// Shared fixture for the older browser specs: they fill the preparation
// form directly, so every preparation step is shown at once, and the card
// between frequencies and the fine adjustment of the hold test are skipped. The real step-by-step flow and the card
// are covered by hear3-steps-and-switch.spec.cjs (plain @playwright/test).
// Every spec that uses it also fails on an uncaught page error.
const base=require('@playwright/test');
const test=base.test.extend({
 page:async({page},use)=>{
  await page.addInitScript(()=>{window.__hearAllSteps=true;window.__hearFreqSwitchMs=0;window.__hearHoldFineDefault=false;window.__hearMapDefault=false;});
  // Any uncaught error in the page fails the test, even if the screen looked right.
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await use(page);
  base.expect(errors,'uncaught errors in the page').toEqual([]);
 },
});
module.exports={...base,test,expect:base.expect};

const {test,expect}=require('@playwright/test');

// Real flow: one preparation step per screen, and the card between frequencies.
async function fakeAudio(page){
 await page.addInitScript(()=>{
  window.__pans=[];
  class Param{setValueAtTime(){}exponentialRampToValueAtTime(){}linearRampToValueAtTime(){}cancelScheduledValues(){}}
  class Node{connect(n){return n}disconnect(){}}
  class Context{
   constructor(){this.state='running';this.t0=performance.now();this.sampleRate=48000;this.destination=new Node();}
   get currentTime(){return (performance.now()-this.t0)/1000;}
   addEventListener(){}removeEventListener(){}
   createOscillator(){const ctx=this;const osc={frequency:new Param(),type:'sine',onended:null,connect(){},disconnect(){},
    start(){},stop(at){if(at-ctx.currentTime>15)setTimeout(()=>osc.onended?.(),120);}};return osc;}
   createGain(){const n=new Node();n.gain=new Param();window.__lastToneAudible=false;
    n.gain.linearRampToValueAtTime=v=>{if(v>0)window.__lastToneAudible=true;};return n;}
   createStereoPanner(){const n=new Node();n.pan=new Param();return n;}
   createMediaElementSource(){return new Node();}
   createChannelSplitter(){return new Node();}createChannelMerger(){return new Node();}
   createBiquadFilter(){const n=new Node();n.frequency=new Param();n.Q=new Param();n.gain=new Param();return n;}
   async resume(){}async close(){this.state='closed'}
  }
  window.AudioContext=Context;window.webkitAudioContext=Context;
 });
}
const num=t=>Number(t.replace(/−/g,'-').match(/-?\d+(\.\d+)?/)[0]);
const visibleStep=page=>page.locator('#ready .ready-step:not([hidden])');

test('preparation: one short screen per step, back and next, model only for headphones',async({page})=>{
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await expect(visibleStep(page)).toHaveCount(1);
 await expect(page.getByTestId('focus-step-device')).toBeVisible();
 await expect(page.getByTestId('focus-step-counter')).toHaveText('PASO 1 DE 6');
 await expect(page.getByTestId('focus-step-back')).toBeHidden();
 await expect(page.getByTestId('focus-confirm')).toBeHidden();
 const order=['eq','model','test','place','start'];
 for(const step of order){
  await page.getByTestId('focus-step-next').click();
  await expect(page.getByTestId('focus-step-'+step)).toBeVisible();
  await expect(visibleStep(page)).toHaveCount(1);
 }
 await expect(page.getByTestId('focus-step-counter')).toHaveText('PASO 6 DE 6');
 await expect(page.getByTestId('focus-step-next')).toBeHidden();
 await expect(page.getByTestId('focus-confirm')).toBeVisible();
 // Longer explanations stay folded away until asked for.
 await expect(page.locator('#ready .ready-step:not([hidden]) details.more-info p').first()).toBeHidden();
 await page.locator('#ready .ready-step:not([hidden]) details.more-info summary').first().click();
 await expect(page.locator('#ready .ready-step:not([hidden]) details.more-info p').first()).toBeVisible();
 // Speakers: no headphone model step (5 steps).
 for(let i=0;i<5;i++)await page.getByTestId('focus-step-back').click();
 await expect(page.getByTestId('focus-step-device')).toBeVisible();
 await page.getByTestId('focus-category').selectOption('speaker');
 await expect(page.getByTestId('focus-step-counter')).toHaveText('PASO 1 DE 5');
 await page.getByTestId('focus-step-next').click();
 await page.getByTestId('focus-step-next').click();
 await expect(page.getByTestId('focus-step-test')).toBeVisible();
});

test('the tone test shows a change card between frequencies',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 for(let i=0;i<5;i++)await page.getByTestId('focus-step-next').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 const first=await page.locator('#tone-hz').innerText();
 let seen=false;
 for(let i=0;i<40&&!seen;i++){
  await page.getByTestId('focus-tone-play').click();
  await expect(page.getByTestId('focus-tone-no')).toBeVisible();
  const level=num(await page.getByTestId('focus-tone-level').innerText());
  const audible=await page.evaluate(()=>window.__lastToneAudible);
  await page.getByTestId(audible&&level>=-70?'focus-tone-yes':'focus-tone-no').click();
  if(await page.getByTestId('focus-tones-switch').isVisible()){
   seen=true;
   await expect(page.getByTestId('focus-tones-switch')).toContainText('Nueva frecuencia');
   await expect(page.getByTestId('focus-tones-switch')).toContainText('Frecuencia 2 de');
   expect(await page.locator('#tone-hz').innerText()).not.toBe(first);
  }
 }
 expect(seen).toBe(true);
 // It goes away on its own.
 await expect(page.getByTestId('focus-tones-switch')).toBeHidden({timeout:4000});
});

test('the hold test pauses with a change card between frequencies',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await page.addInitScript(()=>{
  window.__hearHoldSpeed=8;
  setInterval(()=>{
   const pad=document.getElementById('hold-pad');if(!pad||pad.hidden)return;
   const level=Number(document.getElementById('hold-level').textContent.replace(/−/g,'-').match(/-?\d+/)?.[0]);
   const held=pad.classList.contains('is-held'),silent=pad.classList.contains('is-silent');
   const want=!silent&&level>=-75-(held?3:0);
   if(want&&!held)pad.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:1}));
   if(!want&&held)pad.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0,pointerId:1}));
  },15);
 });
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 for(let i=0;i<3;i++)await page.getByTestId('focus-step-next').click();
 await page.getByTestId('focus-test-type').selectOption('hold');
 for(let i=0;i<2;i++)await page.getByTestId('focus-step-next').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await page.getByTestId('focus-hold-start').click();
 await expect(page.getByTestId('focus-hold-switch')).toBeVisible({timeout:60000});
 await expect(page.getByTestId('focus-hold-switch')).toContainText('Frecuencia 2 de');
 await expect(page.getByTestId('focus-hold-switch')).toBeHidden({timeout:4000});
});

test('stopping a test returns straight to the last preparation step',async({page})=>{
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 for(let i=0;i<3;i++)await page.getByTestId('focus-step-next').click();
 await page.getByTestId('focus-test-type').selectOption('hold');
 for(let i=0;i<2;i++)await page.getByTestId('focus-step-next').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await page.getByTestId('focus-hold-start').click();
 await page.getByTestId('focus-hold-stop').click();
 await expect(page.getByTestId('focus-step-start')).toBeVisible();
 await expect(page.locator('#ready .ready-step[data-step="start"] h1')).toBeFocused();
 await expect(page.getByTestId('focus-volume')).not.toBeChecked();
});

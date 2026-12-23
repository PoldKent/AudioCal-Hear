const {test,expect}=require('./fixtures.cjs');
// Equal loudness, strength and taste chosen by ear, and the blind A/B test.

// Simulated Web Audio: verifies logic and levels, not real hearing or SPL.
async function fakeAudio(page){
 await page.addInitScript(()=>{
  window.__plays=0;window.__playing=false;window.__filters=[];window.__gains=[];
  class Param{constructor(){this.value=null}setValueAtTime(v){this.value=v}exponentialRampToValueAtTime(){}
   linearRampToValueAtTime(){}cancelScheduledValues(){}}
  class Node{connect(n){return n}disconnect(){}}
  class Context{
   constructor(){this.state='running';this.createdAt=performance.now();this.sampleRate=48000;this.destination=new Node();}
   get currentTime(){return (performance.now()-this.createdAt)/1000;}
   addEventListener(){}removeEventListener(){}
   createOscillator(){const ctx=this;const osc={frequency:new Param(),type:'sine',onended:null,connect(){},disconnect(){},
    start(){},stop(at){if(at-ctx.currentTime>15)setTimeout(()=>osc.onended?.(),120);}};return osc;}
   createGain(){const n=new Node();n.gain=new Param();window.__audible=false;window.__gains.push(n);
    n.gain.linearRampToValueAtTime=v=>{if(v>0)window.__audible=true;};return n;}
   createStereoPanner(){const n=new Node();n.pan=new Param();return n;}
   createMediaElementSource(){return new Node();}
   createChannelSplitter(n){const x=new Node();x.numberOfOutputs=n;return x;}
   createChannelMerger(n){const x=new Node();x.numberOfInputs=n;return x;}
   createBiquadFilter(){const n=new Node();n.frequency=new Param();n.Q=new Param();n.gain=new Param();window.__filters.push(n);return n;}
   async resume(){}async close(){}
  }
  window.AudioContext=Context;window.webkitAudioContext=Context;
  HTMLMediaElement.prototype.play=function(){window.__plays++;window.__playing=true;return Promise.resolve();};
  HTMLMediaElement.prototype.pause=function(){window.__playing=false;};
 });
}
const num=t=>Number(t.replace(/−/g,'-').match(/-?\d+(\.\d+)?/)[0]);
const ISO={63:37.5,250:11.4,1000:2.4,4000:-5.4,12000:12.6};
const heardAt=(worse={})=>Object.fromEntries(Object.entries(ISO).map(([f,v])=>[f,-70+v-2.3+(worse[f]??0)]));
// Speaker test (one curve for both ears) of a listener with these thresholds.
async function toResult(page,threshold){
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-category').selectOption('speaker');
 await finishTest(page,threshold);
}
async function finishTest(page,threshold){
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 for(let i=0;i<120&&!(await page.getByTestId('focus-result').isVisible());i++){
  if(await page.locator('#tone-uncertain').isVisible()){await page.locator('#tone-repeat').click();continue;}
  await page.getByTestId('focus-tone-play').click();
  await expect(page.getByTestId('focus-tone-no')).toBeVisible();
  const hz=num(await page.locator('#tone-hz').innerText()),level=num(await page.getByTestId('focus-tone-level').innerText());
  const yes=await page.evaluate(()=>window.__audible)&&level>=threshold[hz];
  await page.getByTestId(yes?'focus-tone-yes':'focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
}
const song={name:'cancion.mp3',mimeType:'audio/mpeg',buffer:Buffer.alloc(2048)};
const graph=async page=>(await page.locator('#eq-graph .eq-graph-gain').allTextContents()).map(num);
const filters=page=>page.evaluate(()=>window.__filters.map(f=>f.gain.value));
const preGain=page=>page.evaluate(()=>window.__gains.at(-1).gain.value);

test('a curve that boosts is turned down so that every option is equally loud',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await toResult(page,heardAt({4000:18}));
 await page.getByTestId('focus-preview-file').setInputFiles(song);
 await page.getByTestId('focus-preview-play').click();
 await expect(page.getByTestId('focus-preview-status')).toContainText('mismo volumen');
 const withEq=await preGain(page);
 await page.getByTestId('focus-preview-mode-off').check();
 const without=await preGain(page);
 expect(withEq).toBeLessThan(without);
 expect(without).toBeLessThanOrEqual(1);
});

test('strength, bass and treble are chosen by ear, keep manual edits and start neutral in a new test',async({page})=>{
 test.setTimeout(180000);
 await fakeAudio(page);
 await toResult(page,heardAt({4000:14}));
 const recommended=await graph(page);
 await expect(page.getByTestId('focus-strength-normal')).toBeChecked();
 await expect(page.getByTestId('focus-taste-reset')).toBeDisabled();
 await page.getByTestId('focus-strength-soft').check();
 const soft=await graph(page);
 expect(soft[3]).toBeLessThan(recommended[3]);
 await expect(page.getByTestId('focus-ratio-note')).toContainText('30 %');
 await page.getByTestId('focus-strength-strong').check();
 expect((await graph(page))[3]).toBeGreaterThan(recommended[3]);
 await page.getByTestId('focus-strength-normal').check();
 expect(await graph(page)).toEqual(recommended);
 // A band moved by hand stays moved when the taste changes.
 await page.getByTestId('focus-eq-band-2').locator('.eq-graph-area').click();
 await page.getByTestId('focus-eq-up').click();
 await page.getByTestId('focus-bass-up').click();
 await page.getByTestId('focus-bass-up').click();
 await expect(page.getByTestId('focus-bass')).toHaveText('+2 dB');
 let now=await graph(page);
 expect(now[0]).toBeGreaterThanOrEqual(recommended[0]+1.5);
 expect(now[2]).toBeGreaterThanOrEqual(recommended[2]+0.5);
 await page.getByTestId('focus-treble-down').click();
 await expect(page.getByTestId('focus-treble')).toHaveText('-1 dB');
 // Kept after a reload together with the finished test…
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.getByTestId('focus-bass')).toHaveText('+2 dB');
 await page.getByTestId('focus-taste-reset').click();
 expect(await graph(page)).toEqual(recommended);
 await page.getByTestId('focus-strength-soft').check();
 // …but a new test begins from the recommended calculation.
 page.once('dialog',d=>d.accept());
 await page.getByTestId('focus-new-test').click();
 await finishTest(page,heardAt({4000:14}));
 await expect(page.getByTestId('focus-strength-normal')).toBeChecked();
});

test('blind test: hides which one plays, needs both heard, and counts the preference',async({page})=>{
 test.setTimeout(180000);
 await fakeAudio(page);
 await toResult(page,heardAt({4000:18}));
 await expect(page.getByTestId('focus-blind-start')).toBeDisabled();
 await expect(page.getByTestId('focus-blind-message')).toContainText('elige una canción');
 await page.getByTestId('focus-preview-file').setInputFiles(song);
 await page.getByTestId('focus-blind-start').click();
 await expect(page.getByTestId('focus-preview')).toBeHidden();
 await expect(page.getByTestId('focus-taste')).toBeHidden();
 const eqPlays=async()=>(await filters(page)).some(v=>v!==0);
 let eqWasA=0;
 for(let i=1;i<=8;i++){
  await expect(page.getByTestId('focus-blind-count')).toHaveText('Ronda '+i+' de 8');
  await expect(page.getByTestId('focus-blind-prefer-a')).toBeDisabled();
  await page.getByTestId('focus-blind-a').click();
  await expect(page.getByTestId('focus-blind-a')).toHaveAttribute('aria-pressed','true');
  const a=await eqPlays();
  await expect(page.getByTestId('focus-blind-prefer-a')).toBeDisabled();
  await page.getByTestId('focus-blind-b').click();
  await expect(page.getByTestId('focus-blind-b')).toHaveAttribute('aria-pressed','true');
  expect(await eqPlays()).toBe(!a);
  if(a)eqWasA++;
  await page.getByTestId(a?'focus-blind-prefer-a':'focus-blind-prefer-b').click();
 }
 expect(eqWasA).toBe(4);
 await expect(page.getByTestId('focus-blind-message')).toContainText('Elegiste tu EQ 8 veces');
 await expect(page.getByTestId('focus-blind-message')).toContainText('con claridad');
 expect(await page.evaluate(()=>window.__playing)).toBe(false);
 await expect(page.getByTestId('focus-preview')).toBeVisible();
 // Changing the curve closes a test in progress and silences it.
 await page.getByTestId('focus-blind-start').click();
 await page.getByTestId('focus-blind-a').click();
 expect(await page.evaluate(()=>window.__playing)).toBe(true);
 await page.getByTestId('focus-eq-band-0').locator('.eq-graph-area').click();
 await page.getByTestId('focus-eq-up').click();
 await expect(page.getByTestId('focus-blind-message')).toContainText('El EQ cambió');
 expect(await page.evaluate(()=>window.__playing)).toBe(false);
 // Leaving the result also ends it.
 await page.getByTestId('focus-blind-start').click();
 await page.getByTestId('focus-blind-b').click();
 await page.getByTestId('focus-guide-start').click();
 expect(await page.evaluate(()=>window.__playing)).toBe(false);
});

test('blind test says there is nothing to compare when the EQ is flat',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await toResult(page,heardAt());
 for(const g of await graph(page))expect(g).toBe(0);
 await page.getByTestId('focus-preview-file').setInputFiles(song);
 await page.getByTestId('focus-blind-start').click();
 await expect(page.getByTestId('focus-blind-message')).toContainText('no hay qué comparar');
 await expect(page.getByTestId('focus-preview')).toBeVisible();
});

test('with a headphone correction the blind test can ask whether the hearing part adds anything',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-model-search').fill('liberty 2 pro');
 await page.getByTestId('focus-model-option').first().click();
 await expect(page.getByTestId('focus-model-selected')).toHaveText('Anker Soundcore Liberty 2 Pro');
 // A finished headphone test, opened again as «Ver mi último resultado».
 await page.evaluate(iso=>{
  const ear=worse=>Object.entries(iso).map(([f,v])=>({frequencyHz:Number(f),kind:'estimate',thresholdDbfs:-75+v+(worse[f]??0),seDbfs:0.5,turns:8}));
  localStorage.setItem('hear3:finished-test:v1',JSON.stringify({format:'hear3-finished-test-v1',savedAt:Date.now(),earMode:'binaural',
   category:'headphones',testMode:'quick',initialLevel:-60,session:{range:{minDbfs:-100,maxDbfs:-42},
    ears:{left:ear({4000:16}),right:ear({4000:12})},loud:{},silentChecks:{total:4,falseHolds:0}}}));
 },ISO);
 await page.reload();
 await page.getByTestId('focus-welcome-last').click();
 await page.getByTestId('focus-preview-file').setInputFiles(song);
 await expect(page.getByTestId('focus-blind-pair')).toBeVisible();
 await page.getByTestId('focus-preview-mode-device').check();
 await page.getByTestId('focus-preview-play').click();
 const device=await filters(page);
 await page.getByTestId('focus-preview-mode-full').check();
 const full=await filters(page);
 expect(full).not.toEqual(device);
 await page.getByTestId('focus-blind-pair').selectOption('device');
 await page.getByTestId('focus-blind-start').click();
 await page.getByTestId('focus-blind-a').click();
 await expect(page.getByTestId('focus-blind-a')).toHaveAttribute('aria-pressed','true');
 const a=await filters(page);
 await page.getByTestId('focus-blind-b').click();
 await expect(page.getByTestId('focus-blind-b')).toHaveAttribute('aria-pressed','true');
 const b=await filters(page);
 expect([a,b]).toContainEqual(device);
 expect([a,b]).toContainEqual(full);
});

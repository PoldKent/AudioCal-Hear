const {test,expect}=require('@playwright/test');

// Simulated Web Audio: verifies logic and consent, not real hearing or SPL.
async function fakeAudio(page){
 await page.addInitScript(()=>{
  window.__hearFocusStarts=0;window.__previewPlays=0;window.__previewFilters=[];window.__pans=[];
  class Param{constructor(){this.value=null}setValueAtTime(v){this.value=v}exponentialRampToValueAtTime(){}
   linearRampToValueAtTime(){}cancelScheduledValues(){}}
  class Node{connect(n){return n}disconnect(){}}
  class Context{
   constructor(){this.state='running';this.createdAt=performance.now();this.sampleRate=48000;this.destination=new Node();}
   get currentTime(){return (performance.now()-this.createdAt)/1000;}
   addEventListener(){}removeEventListener(){}
   createOscillator(){const ctx=this;const osc={frequency:new Param(),type:'sine',onended:null,connect(){},disconnect(){},
    start(){window.__hearFocusStarts++},stop(at){if(at-ctx.currentTime>15)setTimeout(()=>osc.onended?.(),120);}};return osc;}
   // Each tone has its own gain node: a silent control trial never ramps up.
   createGain(){const n=new Node();n.gain=new Param();window.__lastToneAudible=false;
    n.gain.linearRampToValueAtTime=v=>{if(v>0)window.__lastToneAudible=true;};return n;}
   createStereoPanner(){const n=new Node();n.pan=new Param();const set=n.pan.setValueAtTime.bind(n.pan);
    n.pan.setValueAtTime=(v,t)=>{window.__pans.push(v);set(v,t);};return n;}
   createMediaElementSource(){return new Node();}
   createChannelSplitter(n){const x=new Node();x.numberOfOutputs=n;return x;}
   createChannelMerger(n){const x=new Node();x.numberOfInputs=n;return x;}
   createBiquadFilter(){const n=new Node();n.frequency=new Param();n.Q=new Param();n.gain=new Param();
    window.__previewFilters.push(n);return n;}
   async resume(){this.state='running'}async close(){this.state='closed'}
  }
  window.AudioContext=Context;window.webkitAudioContext=Context;
  HTMLMediaElement.prototype.play=function(){window.__previewPlays++;return Promise.resolve();};
  HTMLMediaElement.prototype.pause=function(){};
 });
}
const num=t=>Number(t.replace(/−/g,'-').match(/-?\d+(\.\d+)?/)[0]);
// ISO 226-shaped normal listener on a flat device (910 Hz at -70 dBFS).
const ISO={60:37.0,230:12.4,910:2.3,3600:-5.7,14000:14.3};
const normal=hz=>-70+(ISO[hz]-ISO[910]);
// Answers like a listener whose threshold (dBFS) per frequency is known.
async function runListener(page,threshold,{until=null}={}){
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await answerTones(page,threshold,{until});
}
async function answerTones(page,threshold,{until=null}={}){
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 for(let i=0;i<200;i++){
  if(await page.getByTestId('focus-result').isVisible())return;
  if(until&&await until())return;
  if(await page.locator('#tone-uncertain').isVisible()){await page.locator('#tone-repeat').click();continue;}
  await page.getByTestId('focus-tone-play').click();
  await expect(page.getByTestId('focus-tone-no')).toBeVisible();
  const hz=num(await page.locator('#tone-hz').innerText());
  const level=num(await page.getByTestId('focus-tone-level').innerText());
  const audible=await page.evaluate(()=>window.__lastToneAudible);
  await page.getByTestId(audible&&level>=threshold[hz]?'focus-tone-yes':'focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
}

test('equipment and full-range bands are visible before starting',async({page})=>{
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-equipment')).toBeVisible();
 await expect(page.getByTestId('focus-bands')).toBeVisible();
 await expect(page.getByTestId('focus-bands')).toHaveValue('android-5');
 await expect(page.locator('#bands option[value="android-5"]')).toHaveText('5 bandas (60 Hz–14 kHz)');
 await expect(page.locator('#bands option[value="5"]')).toHaveText('5 bandas (125 Hz–2 kHz)');
});

test('too much physical volume is explained instead of a silent flat EQ',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await runListener(page,{60:-70,230:-88,910:-90,3600:-92,14000:-90});
 await expect(page.getByTestId('focus-level-advice')).toBeVisible();
 await expect(page.getByTestId('focus-level-advice')).toContainText('8 de 10');
 await expect(page.getByTestId('focus-level-advice')).toContainText('Baja un poco el volumen');
});

test('headphones are tested ear by ear and only the weaker band is boosted (HearID style)',async({page})=>{
 test.setTimeout(150000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await expect(page.locator('#ear-plan-note')).toBeVisible();
 await runListener(page,{60:normal(60),230:normal(230),910:normal(910),3600:normal(3600)+14,14000:normal(14000)});
 await expect(page.getByTestId('focus-level-advice')).toBeHidden();
 const pans=await page.evaluate(()=>[...new Set(window.__pans)]);
 expect(pans).toEqual([-1,1]); // left ear first, then right ear
 const rows=page.locator('#eq-graph .eq-graph-band');
 await expect(rows).toHaveCount(10);
 await expect(rows.first()).toHaveAttribute('data-channel','left');
 await expect(rows.nth(5)).toHaveAttribute('data-channel','right');
 await expect(page.locator('#eq-graph .eq-graph-caption')).toHaveText(['Oído izquierdo','Oído derecho']);
 const gains=(await page.locator('#eq-graph .eq-graph-gain').allInnerTexts()).map(t=>Number(t.replace(' dB','')));
 for(const [i,g] of gains.entries()){
  if(i%5===3)expect(g).toBeGreaterThanOrEqual(6);      // 3600 Hz, both ears
  else expect(Math.abs(g)).toBeLessThanOrEqual(0.5);   // normal bands stay flat
 }
 await expect(page.locator('#eq-quality')).toContainText('+12 / −8 dB');
});

test('one ear heard worse is boosted while the other stays flat',async({page})=>{
 test.setTimeout(150000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 // Left ear normal, then right ear 12 dB worse everywhere.
 await answerTones(page,{60:normal(60),230:normal(230),910:normal(910),3600:normal(3600),14000:normal(14000)},
  {until:async()=>/derecho/i.test(await page.getByTestId('focus-tone-ear').innerText())});
 await answerTones(page,{60:normal(60)+12,230:normal(230)+12,910:normal(910)+12,3600:normal(3600)+12,14000:normal(14000)+12});
 const gains=(await page.locator('#eq-graph .eq-graph-gain').allInnerTexts()).map(t=>Number(t.replace(' dB','')));
 expect(gains.slice(0,5).every(g=>Math.abs(g)<=0.5)).toBe(true);
 expect(gains.slice(6,10).every(g=>g>=5)).toBe(true);
 // A single equalizer gets the average of both ears; a per-ear one gets both curves.
 await page.getByTestId('focus-guide-start').click();
 await expect(page.locator('#guide-setup')).toBeVisible();
 await page.locator('#guide-single').click();
 await expect(page.locator('#guide-count')).toHaveText('Banda 1 de 5');
 await expect(page.locator('#guide-ear')).toBeHidden();
 await expect(page.locator('#guide-reason')).toHaveText('Promedio de ambos oídos');
 await page.locator('#guide-exit').click();
 await page.getByTestId('focus-guide-start').click();
 await page.locator('#guide-per-ear').click();
 await expect(page.locator('#guide-count')).toHaveText('Banda 1 de 10');
 await expect(page.locator('#guide-ear')).toHaveText('Oído izquierdo');
});

test('a reload during the right ear resumes it without losing the left ear',async({page})=>{
 test.setTimeout(150000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 const th={60:normal(60),230:normal(230),910:normal(910),3600:normal(3600),14000:normal(14000)};
 await answerTones(page,th,{until:async()=>/derecho/i.test(await page.getByTestId('focus-tone-ear').innerText())});
 await expect(page.getByTestId('focus-tone-ear')).toContainText('Oído izquierdo listo');
 for(let i=0;i<2;i++){
  await page.getByTestId('focus-tone-play').click();
  await page.getByTestId('focus-tone-yes').click();
 }
 await page.reload();
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tone-ear')).toContainText('derecho');
 await answerTones(page,th);
 await expect(page.locator('#eq-graph .eq-graph-band')).toHaveCount(10);
});

test('the EQ can be heard with a local song only after Play, and A/B keeps the same level',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await runListener(page,{60:normal(60),230:normal(230)+14,910:normal(910),3600:normal(3600),14000:normal(14000)});
 await page.locator('#eq-preview > summary').click();
 await expect(page.getByTestId('focus-preview-play')).toBeDisabled();
 await page.getByTestId('focus-preview-file').setInputFiles({name:'cancion.mp3',mimeType:'audio/mpeg',buffer:Buffer.alloc(2048)});
 await expect(page.getByTestId('focus-preview-status')).toContainText('cancion.mp3');
 expect(await page.evaluate(()=>window.__previewPlays)).toBe(0);
 await page.getByTestId('focus-preview-play').click();
 await expect(page.getByTestId('focus-preview-status')).toContainText('Sonando con tu EQ');
 expect(await page.evaluate(()=>window.__previewPlays)).toBe(1);
 const withEq=await page.evaluate(()=>window.__previewFilters.map(f=>f.gain.value));
 expect(withEq.some(v=>v!==0)).toBe(true);
 await page.getByTestId('focus-preview-bypass').check();
 await expect(page.getByTestId('focus-preview-status')).toContainText('sin EQ');
 expect(await page.evaluate(()=>window.__previewFilters.map(f=>f.gain.value))).toEqual(withEq.map(()=>0));
 // Editing the EQ updates the preview immediately.
 await page.getByTestId('focus-preview-bypass').uncheck();
 await page.locator('#eq-edit-options > summary').click();
 await page.locator('#focus-edit-band-0').fill('-2');
 await expect.poll(()=>page.evaluate(()=>window.__previewFilters[0].gain.value)).toBe(-2);
 await page.getByTestId('focus-preview-stop').click();
 await expect(page.getByTestId('focus-preview-status')).toContainText('Detenida');
});

test('preview rejects non-audio files',async({page})=>{
 test.setTimeout(120000);
 await fakeAudio(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await runListener(page,{60:-66,230:-66,910:-66,3600:-66,14000:-66});
 await page.locator('#eq-preview > summary').click();
 await page.getByTestId('focus-preview-file').setInputFiles({name:'notas.txt',mimeType:'text/plain',buffer:Buffer.from('hola')});
 await expect(page.getByTestId('focus-preview-status')).toContainText('archivo de audio');
 await expect(page.getByTestId('focus-preview-play')).toBeDisabled();
});

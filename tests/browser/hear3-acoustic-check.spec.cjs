const {test,expect}=require('./fixtures.cjs');

// Fake speakers + microphone: the microphone "hears" whichever measurement
// tone is playing, with a +9 dB room boom around 100 Hz.
async function fakeRoom(page){
 await page.addInitScript(()=>{
  window.__scheduled=[];window.__micOpen=0;window.__hearFocusStarts=0;
  class Param{constructor(){this.value=0}setValueAtTime(v){this.value=v}linearRampToValueAtTime(){}exponentialRampToValueAtTime(){}cancelScheduledValues(){}}
  class Node{connect(n){return n}disconnect(){}}
  class Context{
   constructor(){this.state='running';this.createdAt=performance.now();this.sampleRate=48000;this.destination=new Node();}
   get currentTime(){return (performance.now()-this.createdAt)/1000;}
   addEventListener(){}removeEventListener(){}
   createOscillator(){const ctx=this;const o={frequency:new Param(),type:'sine',onended:null,connect(){},disconnect(){},
    start(at=0){window.__hearFocusStarts++;o.t0=performance.now()+(at-ctx.currentTime)*1000;},
    stop(at){
     if(o.frequency.value>20&&o.t0!==undefined)window.__scheduled.push({f:o.frequency.value,t0:o.t0,t1:performance.now()+(at-ctx.currentTime)*1000});
     if(at-ctx.currentTime>15)setTimeout(()=>o.onended?.(),60);}};return o;}
   createGain(){const n=new Node();n.gain=new Param();return n;}
   createMediaStreamSource(){return new Node();}
   createAnalyser(){const ctx=this;return {fftSize:8192,frequencyBinCount:4096,smoothingTimeConstant:0,connect(){},
    getFloatFrequencyData(a){
     a.fill(-120);
     const now=performance.now();
     const on=window.__scheduled.find(s=>now>=s.t0&&now<=s.t1);
     if(on){const bin=Math.round(on.f/(ctx.sampleRate/8192));const boom=on.f>=80&&on.f<=125?9:0;
      for(let i=Math.max(1,bin-1);i<=bin+1;i++)a[i]=-45+boom;}
    },
    getFloatTimeDomainData(a){a.fill(0.00005);}};}
   async resume(){this.state='running'}async close(){this.state='closed'}
  }
  window.AudioContext=Context;window.webkitAudioContext=Context;
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
   async getUserMedia(){window.__micOpen++;
    return {getAudioTracks:()=>[{getSettings:()=>({autoGainControl:false,noiseSuppression:false,echoCancellation:false})}],
     getTracks:()=>[{stop(){window.__micOpen--;}}]};}}});
 });
}

// A normal (ISO 226-shaped) listener: the result's hearing part stays flat,
// so only the measured room/cabin correction changes the low bands.
const ISO={63:37.5,250:11.4,1000:2.4,4000:-5.4,12000:12.6};
const normalAt=hz=>-70+(ISO[hz]??0)-2.3;
test('speakers can be measured with the microphone; a room peak is reduced in the result',async({page})=>{
 test.setTimeout(180000);
 await fakeRoom(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-acoustic')).toBeHidden();          // headphones: not offered
 await page.getByTestId('focus-category').selectOption('speaker');
 await expect(page.getByTestId('focus-acoustic')).toBeVisible();
 await expect(page.getByTestId('focus-model')).toBeHidden();
 await page.getByTestId('focus-acoustic-measure').click();
 await expect(page.getByTestId('focus-acoustic-result')).toContainText('pico',{timeout:30000});
 await expect(page.getByTestId('focus-acoustic-result')).toContainText('Hz');
 expect(await page.evaluate(()=>window.__micOpen)).toBe(0);             // microphone closed
 // Hearing test (flat listener on these speakers: thresholds follow the room boom).
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 for(let i=0;i<80&&!(await page.getByTestId('focus-result').isVisible());i++){
  await page.getByTestId('focus-tone-play').click();
  const level=Number((await page.getByTestId('focus-tone-level').innerText()).replace(/−/g,'-').match(/-?\d+/)[0]);
  const hz=Number((await page.locator('#tone-hz').innerText()).match(/\d+/)[0]);
  await page.getByTestId(level>=normalAt(hz)?'focus-tone-yes':'focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.getByTestId('focus-factory-toggle')).toBeChecked();
 await expect(page.locator('#factory-text')).toContainText('micrófono');
 const gains=(await page.locator('#eq-graph .eq-graph-gain').allInnerTexts()).map(t=>Number(t.replace(' dB','')));
 expect(gains[0]).toBeLessThan(0);                                       // 60 Hz band: boom reduced
 await page.getByTestId('focus-factory-toggle').uncheck();
 const without=(await page.locator('#eq-graph .eq-graph-gain').allInnerTexts()).map(t=>Number(t.replace(' dB','')));
 expect(without[0]).toBeGreaterThan(gains[0]);
});

test('two devices: one listens and gives a code, the one connected to the car plays and uses it',async({browser})=>{
 test.setTimeout(240000);
 // Listening device (at the seat).
 const listenerCtx=await browser.newContext();const seat=await listenerCtx.newPage();
 await seat.addInitScript(()=>{window.__hearAllSteps=true;window.__hearFreqSwitchMs=0;window.__hearHoldFineDefault=false;window.__hearMapDefault=false;});
 await fakeRoom(seat);
 await seat.goto('/');
 await seat.getByTestId('focus-begin').click();
 await seat.getByTestId('focus-category').selectOption('car');
 await seat.locator('#acoustic-two > summary').click();
 await seat.getByTestId('focus-acoustic-listen-only').click();
 await expect(seat.getByTestId('focus-acoustic-result')).toContainText('Escuchando');
 expect(await seat.evaluate(()=>window.__micOpen)).toBe(1);
 // The other device plays the sequence (simulated: the seat microphone hears it).
 await seat.evaluate(()=>{
  const fs=[63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000];
  const t=performance.now()+200;fs.forEach((f,i)=>window.__scheduled.push({f,t0:t+i*300,t1:t+i*300+250}));
 });
 await seat.waitForTimeout(6800);
 await seat.getByTestId('focus-acoustic-listen-stop').click();
 await expect(seat.getByTestId('focus-acoustic-result')).toContainText('Código listo');
 const code=(await seat.getByTestId('focus-acoustic-code').innerText()).trim();
 expect(code).toMatch(/^A[2-9A-Z]{3}(-[2-9A-Z]{1,4}){5}$/);
 expect(await seat.evaluate(()=>window.__micOpen)).toBe(0);
 await listenerCtx.close();
 // Playing device (connected to the car): plays without opening the microphone, then types the code.
 const page=await browser.newPage();
 await page.addInitScript(()=>{window.__hearAllSteps=true;window.__hearFreqSwitchMs=0;window.__hearHoldFineDefault=false;window.__hearMapDefault=false;});
 await fakeRoom(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-category').selectOption('car');
 await page.locator('#acoustic-two > summary').click();
 await page.getByTestId('focus-acoustic-play-only').click();
 await expect(page.getByTestId('focus-acoustic-result')).toContainText('Escribe aquí el código',{timeout:30000});
 expect(await page.evaluate(()=>window.__micOpen)).toBe(0);
 await page.getByTestId('focus-acoustic-code-in').fill('A222-2222');
 await page.getByTestId('focus-acoustic-code-use').click();
 await expect(page.getByTestId('focus-acoustic-result')).toContainText('no es válido');
 await page.getByTestId('focus-acoustic-code-in').fill(code.toLowerCase());
 await page.getByTestId('focus-acoustic-code-use').click();
 await expect(page.getByTestId('focus-acoustic-result')).toContainText('pico');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 for(let i=0;i<80&&!(await page.getByTestId('focus-result').isVisible());i++){
  await page.getByTestId('focus-tone-play').click();
  const level=Number((await page.getByTestId('focus-tone-level').innerText()).replace(/−/g,'-').match(/-?\d+/)[0]);
  const hz=Number((await page.locator('#tone-hz').innerText()).match(/\d+/)[0]);
  await page.getByTestId(level>=normalAt(hz)?'focus-tone-yes':'focus-tone-no').click();
 }
 await expect(page.getByTestId('focus-result')).toBeVisible();
 await expect(page.locator('#factory-text')).toContainText('micrófono');
 const gains=(await page.locator('#eq-graph .eq-graph-gain').allInnerTexts()).map(t=>Number(t.replace(' dB','')));
 expect(gains[0]).toBeLessThan(0);                                       // boom reduced, measured by the other device
 await page.close();
});

test('the car measurement uses the phone’s own microphone, not the Bluetooth one',async({page})=>{
 test.setTimeout(120000);
 await fakeRoom(page);
 await page.addInitScript(()=>{
  const md=navigator.mediaDevices;const gum=md.getUserMedia.bind(md);
  window.__gum=[];window.__permission=false;
  md.getUserMedia=async c=>{window.__gum.push(JSON.stringify(c));window.__permission=true;return gum(c);};
  md.enumerateDevices=async()=>[
   {kind:'audioinput',deviceId:'default',label:window.__permission?'Default':''},
   {kind:'audioinput',deviceId:'bt-car',label:window.__permission?'Bluetooth hands-free (Car)':''},
   {kind:'audioinput',deviceId:'phone-mic',label:window.__permission?'Speakerphone':''}];
 });
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-category-car').click();
 await page.getByTestId('focus-acoustic-measure').click();
 await expect(page.getByTestId('focus-acoustic-result')).toContainText('pico',{timeout:30000});
 const calls=await page.evaluate(()=>window.__gum.map(c=>JSON.parse(c)));
 expect(calls.at(-1).audio.deviceId).toEqual({exact:'phone-mic'});    // measured with the phone's microphone
 await expect(page.getByTestId('focus-mic-choice')).toHaveValue('phone-mic');
 await expect(page.locator('#mic-warning')).toBeHidden();
 await page.getByTestId('focus-mic-choice').selectOption('bt-car');
 await expect(page.locator('#mic-warning')).toBeVisible();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('hear3:microphone:v1')).deviceId)).toBe('bt-car');
 expect(await page.evaluate(()=>window.__micOpen)).toBe(0);
});

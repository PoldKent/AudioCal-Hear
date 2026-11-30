const {test,expect}=require('@playwright/test');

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
  await page.getByTestId(level>=-66?'focus-tone-yes':'focus-tone-no').click();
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

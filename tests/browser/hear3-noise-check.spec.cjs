const {test,expect}=require('@playwright/test');

// Fake microphone and Web Audio: verifies the flow and privacy, not real noise.
async function fakeAudioAndMic(page,{deny=false}={}){
 await page.addInitScript((deny)=>{
  window.__micLevel=0.00005;          // amplitude of the fake room noise
  window.__micOpen=0;window.__hearFocusStarts=0;
  class Param{setValueAtTime(){}linearRampToValueAtTime(){}exponentialRampToValueAtTime(){}cancelScheduledValues(){}}
  class Node{connect(n){return n}disconnect(){}}
  class Context{
   constructor(){this.state='running';this.createdAt=performance.now();this.sampleRate=48000;this.destination=new Node();}
   get currentTime(){return (performance.now()-this.createdAt)/1000;}
   addEventListener(){}removeEventListener(){}
   createOscillator(){const ctx=this;const o={frequency:new Param(),type:'sine',onended:null,connect(){},disconnect(){},
    start(){window.__hearFocusStarts++},stop(at){if(at-ctx.currentTime>15)setTimeout(()=>o.onended?.(),60);}};return o;}
   createGain(){const n=new Node();n.gain=new Param();return n;}
   createMediaStreamSource(){return new Node();}
   createAnalyser(){return {fftSize:4096,frequencyBinCount:2048,smoothingTimeConstant:0,connect(){},
    getFloatFrequencyData(a){a.fill(20*Math.log10(window.__micLevel)-30);},
    getFloatTimeDomainData(a){a.fill(window.__micLevel);}};}
   async resume(){this.state='running'}async close(){this.state='closed'}
  }
  window.AudioContext=Context;window.webkitAudioContext=Context;
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
   async getUserMedia(){
    if(deny){const e=new Error('denied');e.name='NotAllowedError';throw e;}
    window.__micOpen++;
    return {getAudioTracks:()=>[{getSettings:()=>({autoGainControl:false,noiseSuppression:false})}],
     getTracks:()=>[{stop(){window.__micOpen--;}}]};
   }}});
 },deny);
}

test('the noise check is optional, closes the microphone and explains the result',async({page})=>{
 await fakeAudioAndMic(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-noise')).toBeVisible();
 expect(await page.evaluate(()=>window.__micOpen)).toBe(0);   // nothing opened without a click
 await expect(page.getByTestId('focus-effects-tips')).not.toHaveAttribute('open');
 await page.locator('#effects-tips > summary').click();
 expect(await page.locator('#effects-list li').count()).toBeGreaterThanOrEqual(2);
 await page.getByTestId('focus-noise-measure').click();
 await expect(page.getByTestId('focus-noise-result')).toContainText('Silencioso',{timeout:10000});
 expect(await page.evaluate(()=>window.__micOpen)).toBe(0);   // closed after measuring
 await expect(page.getByTestId('focus-noise-watch')).toBeVisible();
 await expect(page.getByTestId('focus-noise-watch')).not.toBeChecked();
 // A noisy room is reported.
 await page.evaluate(()=>{window.__micLevel=0.01;});
 await page.getByTestId('focus-noise-measure').click();
 await expect(page.getByTestId('focus-noise-result')).toContainText('Demasiado ruido',{timeout:10000});
});

test('a denied microphone does not block the test',async({page})=>{
 await fakeAudioAndMic(page,{deny:true});
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-noise-measure').click();
 await expect(page.getByTestId('focus-noise-result')).toContainText('No se dio permiso');
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
});

test('with noise watching on, a "not heard" during a noise burst is repeated',async({page})=>{
 test.setTimeout(90000);
 await fakeAudioAndMic(page);
 await page.goto('/');
 await page.getByTestId('focus-begin').click();
 await page.getByTestId('focus-category').selectOption('speaker');   // one curve, no ear split
 await page.getByTestId('focus-noise-measure').click();
 await expect(page.getByTestId('focus-noise-result')).toContainText('Silencioso',{timeout:10000});
 await page.getByTestId('focus-noise-watch').check();
 await page.getByTestId('focus-volume').check();
 await page.getByTestId('focus-confirm').click();
 await expect(page.getByTestId('focus-tones')).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.__micOpen)).toBe(1);   // watching during tones
 await page.getByTestId('focus-tone-play').click();
 const level=await page.getByTestId('focus-tone-level').innerText();
 await page.evaluate(()=>{window.__micLevel=0.05;});                 // a door slams
 await page.waitForTimeout(350);
 await page.getByTestId('focus-tone-no').click();
 await expect(page.getByTestId('focus-tone-feedback')).toContainText('Hubo ruido');
 await page.evaluate(()=>{window.__micLevel=0.00005;});
 await page.getByTestId('focus-tone-play').click();
 await expect(page.getByTestId('focus-tone-level')).toHaveText(level);   // same level again
 await expect(page.getByTestId('focus-tone-feedback')).toBeHidden();
 await page.getByTestId('focus-tone-no').click();
 await expect(page.getByTestId('focus-tone-feedback')).toBeHidden();   // quiet: answer counts
 // Leaving the tones (stop during a tone) closes the microphone.
 await page.getByTestId('focus-tone-play').click();
 await page.locator('#tone-stop').click();
 await expect.poll(()=>page.evaluate(()=>window.__micOpen)).toBe(0);
});

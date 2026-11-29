const {test,expect}=require('@playwright/test');

async function mockAudio(page){
 await page.addInitScript(()=>{
  window.__uxToneStarts=0;
  class Param{setValueAtTime(){}linearRampToValueAtTime(){}exponentialRampToValueAtTime(){}cancelScheduledValues(){}}
  class Audio{
   constructor(){this.state='running';this.currentTime=0;this.sampleRate=48000;this.destination={};}
   addEventListener(){}removeEventListener(){}
   createOscillator(){
    const osc={frequency:new Param(),type:'sine',onended:null,
     connect(){},disconnect(){},start(){window.__uxToneStarts++;},
     stop(at){if(at>15)setTimeout(()=>osc.onended?.(),60);}};
    return osc;
   }
   createGain(){return {gain:new Param(),connect(){},disconnect(){}};}
   async resume(){this.state='running';}async close(){this.state='closed';}
  }
  window.AudioContext=Audio;window.webkitAudioContext=Audio;
 });
}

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


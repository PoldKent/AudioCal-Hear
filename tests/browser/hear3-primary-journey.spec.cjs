const {test,expect}=require('@playwright/test');
const fs=require('node:fs');

async function virtualAudio(page){
 await page.addInitScript(()=>{
  window.__hear3VirtualStarts=0;
  class Param {
   setValueAtTime(){} linearRampToValueAtTime(){}
   exponentialRampToValueAtTime(){} cancelScheduledValues(){}
  }
  class FakeAudioContext{
   constructor(){this.state='running';this.sampleRate=48000;this.currentTime=0;this.destination={};}
   addEventListener(){} removeEventListener(){}
   createOscillator(){
    const osc={frequency:new Param(),type:'sine',onended:null,connect(){},disconnect(){},
     start(){window.__hear3VirtualStarts++;},
     stop(at){if(at>15)setTimeout(()=>osc.onended?.(),60);}};
    return osc;
   }
   createGain(){return {gain:new Param(),connect(){},disconnect(){}};}
   async resume(){this.state='running';}
   async close(){this.state='closed';}
  }
  window.AudioContext=FakeAudioContext;
  window.webkitAudioContext=FakeAudioContext;
 });
}

test('official root starts the safe tonal exam; history and editor are optional',async({page})=>{
 await page.goto('/hear3-privacy/');
 await page.evaluate(()=>localStorage.setItem('audiocal-hear-profiles-v1','V2_UNALTERED'));
 await page.goto('/');
 await expect(page.getByTestId('focus-begin')).toBeVisible();
 await page.getByTestId('focus-begin').click();
 await expect(page.getByTestId('focus-ready')).toBeVisible();
 await expect(page.getByTestId('focus-confirm')).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('audiocal-hear-profiles-v1'))).toBe('V2_UNALTERED');
 await page.locator('#ajustes > summary').click();
 await page.getByRole('link',{name:'Resultados guardados'}).click();
 await expect(page).toHaveURL(/\/hear3-library\/$/);
 await expect(page.getByTestId('summary')).toContainText('0 dispositivos, 0 perfiles, 0 resultados');
 await expect(page.getByTestId('delete-commit')).toBeDisabled();
 await page.getByRole('link',{name:'Mi ecualizador',exact:true}).click();
 await expect(page).toHaveURL(/\/hear3-eq-editor\/$/);
 await expect(page.getByTestId('review')).toBeDisabled();
 expect(await page.evaluate(()=>localStorage.getItem('audiocal-hear-profiles-v1'))).toBe('V2_UNALTERED');
});


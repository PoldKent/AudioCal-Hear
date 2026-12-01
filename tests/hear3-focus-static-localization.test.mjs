import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HEAR3_LANGUAGE_CHOICES,translateHear3Ui}
 from '../src/hear3/app-i18n.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const UI_KEYS=[
 'skip','pill','welcomeTag','begin','noAccount','readyTag','category','bands',
 'custom','categoryTip','restartTitle','restartTip','restartReset',
 'sweepTag','sweepWarning','tonesTag','toneUnit','uncertainWarning','uncertainRepeat',
 'footerSafety','footerHelp',
];
test('focus UI translations exist natively in all eight locale dictionaries',()=>{
 for(const lang of HEAR3_LANGUAGE_CHOICES)
  for(const key of UI_KEYS){
   const value=translateHear3Ui('focus.ui.'+key,lang);
   assert.equal(typeof value,'string',lang+' '+key);
   assert.ok(Array.from(value.trim()).length>=1,lang+' '+key);
  }
 for(const lang of HEAR3_LANGUAGE_CHOICES.filter(x=>x!=='es'))
  for(const key of ['begin','category','footerHelp','footerSafety'])
   assert.notEqual(translateHear3Ui('focus.ui.'+key,lang),
    translateHear3Ui('focus.ui.'+key,'es'),lang+' '+key+' fell back to Spanish');
});
test('production and build-source entries share all translated focus labels',()=>{
 const home=read('index.html');
 assert.equal(home,read('src/hear3-entry.html'));
 // readyTag is now written by the step counter of the preparation screens.
 for(const key of UI_KEYS.filter(k=>k!=='readyTag'))assert.ok(
  home.includes('data-hear-i18n="focus.ui.'+key+'"'),key);
 assert.ok(home.includes('id="step-counter"'));
 for(const key of [
  'common.language',
  'focus.d.confirm','choice.uncertain',
  'focus.guide.start','focus.guide.next','focus.guide.prev','focus.saved.saveOpen',
  'focus.saved.title','focus.clear.button',
 ])assert.ok(home.includes('data-hear-i18n="'+key+'"'),key);
 assert.match(home,/<span data-hear-i18n="focus.ui.begin">Empezar prueba<\/span>/);
 assert.match(home,/<span data-hear-i18n="focus.d.confirm">Empezar a escuchar<\/span>/);
 for(const id of ['focus-begin','focus-confirm','focus-sweep-loud',
  'focus-tone-loud','focus-review-tone','focus-result','focus-guide','focus-saved',
  'focus-guide-start'])
  assert.ok(home.includes('data-testid="'+id+'"'),id);
});
test('the retired offline copy is removed and no new one is offered',()=>{
 const home=read('index.html');
 const worker=read('hear3-offline-sw.js');
 assert.doesNotMatch(home,/offline|sin conexión/i);
 assert.match(worker,/registration\.unregister\(\)/);
 assert.match(worker,/caches\.delete/);
 assert.doesNotMatch(worker,/addEventListener\('fetch'/);
 assert.doesNotMatch(worker,/localStorage/);
});

test('support link is informational and translated in every locale',()=>{
 const home=read('index.html');
 assert.ok(home.includes('href="https://github.com/PoldKent/AudioCal-Hear/blob/main/SUPPORT.md" data-testid="hear-support-link"'));
 assert.ok(home.includes('data-hear-i18n="focus.ui.footSupport"'));
 assert.ok(read('SUPPORT.md').includes('Ethereum mainnet (ERC-20)'));
 assert.ok(read('.github/FUNDING.yml').includes('https://github.com/PoldKent/AudioCal-Hear/blob/main/SUPPORT.md'));
 for(const lang of ['es','en','fr','pt','it','de','zh','ja'])assert.ok(translateHear3Ui('focus.ui.footSupport',lang));
});

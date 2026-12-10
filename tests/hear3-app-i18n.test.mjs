import test from 'node:test';
import assert from 'node:assert/strict';
import {
 HEAR3_LANGUAGE_CHOICES,HEAR3_LANGUAGE_KEY,
 resolveHear3Language,translateHear3Ui,
} from '../src/hear3/app-i18n.mjs';

test('eight declared languages have a complete dictionary for core user journeys',()=>{
 assert.deepEqual(HEAR3_LANGUAGE_CHOICES,
  ['es','en','fr','pt','it','de','zh','ja']);
 assert.equal(HEAR3_LANGUAGE_KEY,'hear3:ui-language:v1');
 const core=[
  'focus.guide.start','focus.guide.next','focus.saved.title','focus.clear.button',
  'home.headline','home.lead','home.start','console.recover',
  'focus.ui.begin','focus.ready.lead','focus.tones.yes','focus.tones.no','focus.tones.loud',
  'focus.result.title','focus.result.lead','focus.preview.compare','focus.ear.plan',
  'choice.uncertain','common.note','focus.saved.saveOpen','focus.guide.doneTitle',
 ];
 for(const language of HEAR3_LANGUAGE_CHOICES)
  for(const key of core){
   const value=translateHear3Ui(key,language);
   assert.equal(typeof value,'string',language+' '+key);
   assert.ok(value.trim().length>=2,language+' '+key);
  }
});
test('language preference uses explicit value, then browser; unknown resolves to Spanish',()=>{
 assert.equal(resolveHear3Language({browser:'en-US'}),'en');
 assert.equal(resolveHear3Language({browser:'pt-BR'}),'pt');
 assert.equal(resolveHear3Language({browser:'zh-CN'}),'zh');
 assert.equal(resolveHear3Language({stored:'ja',browser:'en-US'}),'ja');
 assert.equal(resolveHear3Language({stored:'unsupported',browser:'de-DE'}),'de');
 assert.equal(resolveHear3Language({browser:'ko-KR'}),'es');
 assert.equal(resolveHear3Language({browser:null}),'es');
 assert.equal(translateHear3Ui('home.start','zz'),'Comenzar mi prueba');
 assert.equal(translateHear3Ui('not-a-key','en'),null);
});
test('translations preserve heard and not-heard as distinct affirmative/negative answers',()=>{
 for(const language of HEAR3_LANGUAGE_CHOICES){
  assert.notEqual(translateHear3Ui('focus.tones.yes',language),
   translateHear3Ui('focus.tones.no',language));
  assert.notEqual(translateHear3Ui('focus.m.earLeftLong',language),
   translateHear3Ui('focus.m.earRightLong',language));
 }
});

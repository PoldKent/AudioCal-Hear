import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeHear3AcousticResponse,HEAR3_ACOUSTIC_FREQUENCIES,HEAR3_ACOUSTIC_SETTINGS,
 playHear3MeasurementSignal} from '../src/hear3/acoustic-response.mjs';
import {addHear3FactoryCorrection} from '../src/hear3/headphone-models.mjs';

const levels=(shape,floor=-90)=>HEAR3_ACOUSTIC_FREQUENCIES.map(f=>({frequencyHz:f,peakDb:-40+shape(f),floorDb:floor}));

test('a room peak becomes a partial cut; flat stays flat',()=>{
 const flat=analyzeHear3AcousticResponse({levels:levels(()=>0)});
 assert.equal(flat.ok,true);
 assert.ok(HEAR3_ACOUSTIC_FREQUENCIES.every(f=>Math.abs(flat.atDb(f))<0.01));
 const boom=analyzeHear3AcousticResponse({levels:levels(f=>f>=80&&f<=125?9:0)});
 assert.ok(boom.atDb(100)<-4,'full estimate removes the peak: '+boom.atDb(100));
 assert.ok(boom.bandDb(100,1)<0&&boom.bandDb(100,1)>boom.atDb(100),'only part of it is applied');
 assert.equal(boom.atDb(10000),0,'above 5 kHz nothing is changed');
});

test('dips are filled by at most +3 dB',()=>{
 const dip=analyzeHear3AcousticResponse({levels:levels(f=>f>=630&&f<=1000?-20:0)});
 assert.ok(dip.bandDb(800,0.5)<=HEAR3_ACOUSTIC_SETTINGS.maxBoostDb);
});

test('too little signal over the background is rejected',()=>{
 const r=analyzeHear3AcousticResponse({levels:levels(()=>0,-45)});
 assert.equal(r.ok,false);
 assert.equal(r.reason,'low-signal');
});

test('the measurement correction plugs into the equalizer like a factory correction',()=>{
 const boom=analyzeHear3AcousticResponse({levels:levels(f=>f<=125?8:0)});
 const rows=[60,230,910,3600,14000].map(f=>({channel:'joint',frequencyHz:f,gainDb:0,source:'x'}));
 const out=addHear3FactoryCorrection({rows,correction:boom,limits:{boostDb:8,cutDb:6}});
 assert.ok(out[0].gainDb<0);
 assert.equal(out[4].gainDb,0);
});

test('the signal level is limited and the sequence can be stopped',async()=>{
 assert.throws(()=>playHear3MeasurementSignal({env:{},levelDbfs:-6}),/no permitido/);
 const started=[];
 class P{setValueAtTime(){}linearRampToValueAtTime(){}}
 const env={setInterval:()=>1,clearInterval(){},AudioContext:class{constructor(){this.state='running';this.currentTime=0;this.destination={};}
  createOscillator(){return {frequency:new P(),connect(){},start(){started.push(1);},stop(){}};}
  createGain(){return {gain:new P(),connect(){}};}close(){}}};
 const p=playHear3MeasurementSignal({env});
 await new Promise(r=>setTimeout(r,10));
 p.stop();
 assert.equal(await p.done,false);
 assert.ok(started.length>=HEAR3_ACOUSTIC_FREQUENCIES.length);
});

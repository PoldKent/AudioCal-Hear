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

test('two devices: the measured response travels as a short code and comes back the same',async()=>{
 const {encodeHear3AcousticCode,decodeHear3AcousticCode,analyzeHear3AcousticResponse,HEAR3_ACOUSTIC_FREQUENCIES}=
  await import('../src/hear3/acoustic-response.mjs');
 const levels=HEAR3_ACOUSTIC_FREQUENCIES.map(f=>({frequencyHz:f,peakDb:-40+(f>=80&&f<=125?9:0)+(f===4000?-35:0),floorDb:-80}));
 const analysis=analyzeHear3AcousticResponse({levels,reliable:true});
 const code=encodeHear3AcousticCode(analysis);
 assert.match(code,/^A[2-9A-HJ-NP-Z]{3}(-[2-9A-HJ-NP-Z]{1,4}){5}$/);
 const back=decodeHear3AcousticCode(code.toLowerCase().replace(/-/g,' '));
 assert.ok(back?.ok);assert.equal(back.reliable,true);
 assert.equal(back.points.length,analysis.points.length);
 for(const p of analysis.points){
  const q=back.points.find(x=>x.frequencyHz===p.frequencyHz);
  assert.ok(Math.abs(q.db-p.db)<=0.5,JSON.stringify({p,q}));
 }
 assert.ok(Math.abs(back.bandDb(100,1/3)-analysis.bandDb(100,1/3))<=0.3);
 assert.equal(back.atDb(8000),0);
 // A single wrong character is caught by the checksum; garbage is rejected.
 const chars=[...code];const at=code.indexOf('-')+1;
 chars[at]=chars[at]==='Z'?'Y':'Z';
 assert.equal(decodeHear3AcousticCode(chars.join('')),null);
 for(const bad of ['', 'hola', 'B'+code.slice(1), code.slice(0,-1), code+'2'])assert.equal(decodeHear3AcousticCode(bad),null);
 // The point the microphone barely heard (4 kHz) travels as "missing".
 assert.ok(!back.points.some(p=>p.frequencyHz===4000));
});

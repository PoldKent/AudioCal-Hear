import test from 'node:test';
import assert from 'node:assert/strict';
import {createHear3HoldTracker} from '../src/hear3/hold-tracker.mjs';
import {hear3NormalThresholdDb} from '../src/hear3/reference-hearing-eq.mjs';
import {buildHear3HearingMap,hear3MapFrequencies,hear3MapCurve,hear3MapDips,hear3MapSvg,
 loadHear3HearingMaps,saveHear3HearingMap,clearHear3HearingMaps,HEAR3_MAP_LIMITS,HEAR3_MAP_STORAGE_KEY} from '../src/hear3/hearing-map.mjs';
import {createVirtualHolder} from '../tools/simulate-hold-tracking.mjs';
import {seededRandom} from '../tools/simulate-threshold-precision.mjs';

const RANGE={minDbfs:-100,maxDbfs:-12};
// Normal-shaped ear on a flat device, with a 12 dB dip around 4 kHz.
const ear=(notchHz,depth=12)=>f=>-75+(hear3NormalThresholdDb(f)-hear3NormalThresholdDb(1000))
 +(notchHz?depth*Math.exp(-((Math.log2(f/notchHz)/0.2)**2)):0);
function sweep(thresholdAt,seed){
 const holder=createVirtualHolder({thresholdAt,random:seededRandom(seed)});
 const t=createHear3HoldTracker({mode:'sweep',minHz:HEAR3_MAP_LIMITS.minHz,maxHz:HEAR3_MAP_LIMITS.maxHz,range:RANGE,startDbfs:-60});
 let s=t.snapshot();
 for(let i=0;i<200000&&!s.done;i++)s=t.tick(0.05,holder.held(s.levelDbfs,s.frequencyHz,0.05,s.silent));
 assert.equal(s.done,true);
 return t.allTurns();
}
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};

test('map frequencies: 1/12 octave from 200 Hz to 10 kHz',()=>{
 const f=hear3MapFrequencies();
 assert.equal(f[0],200);assert.ok(f.at(-1)<=10000&&f.at(-1)>9500);
 assert.equal(f.length,Math.floor(Math.log2(50)*12)+1);
});

test('a normal ear gives a flat map near 0 dB and no dips',()=>{
 const curve=hear3MapCurve(sweep(ear(null),5));
 const known=curve.filter(p=>p.relativeDb!==null);
 assert.ok(known.length>curve.length*0.8,'most points measured');
 for(const p of known)assert.ok(Math.abs(p.relativeDb)<=6,JSON.stringify(p));
 assert.deepEqual(hear3MapDips(curve),[]);
});

test('a narrow 4 kHz dip shows up between the test frequencies',()=>{
 const map=buildHear3HearingMap({ears:{left:sweep(ear(4000),7),right:sweep(ear(null),8)}});
 const dips=map.ears.left.dips;
 assert.equal(dips.length,1,JSON.stringify(dips));
 assert.ok(Math.abs(Math.log2(dips[0].frequencyHz/4000))<0.2,JSON.stringify(dips));
 assert.ok(dips[0].depthDb>=6&&dips[0].depthDb<=16,JSON.stringify(dips));
 assert.deepEqual(map.ears.right.dips,[]);
});

test('a known headphone deviation is removed from the map',()=>{
 // Headphone 8 dB louder around 6 kHz: thresholds look 8 dB lower there.
 const boost=f=>-8*Math.exp(-((Math.log2(f/6000)/0.3)**2));
 const turns=sweep(f=>ear(null)(f)+boost(f),9);
 const raw=hear3MapCurve(turns),fixed=hear3MapCurve(turns,{deviceCorrectionDb:boost});
 const at=(c,f)=>c.reduce((b,p)=>Math.abs(p.frequencyHz-f)<Math.abs(b.frequencyHz-f)?p:b).relativeDb;
 assert.ok(at(fixed,6000)-at(raw,6000)>=5,'correction applied');
});

test('maps are stored newest first, at most 5, and invalid data is ignored',()=>{
 const store=memory();
 const turns=sweep(ear(null),11);
 for(let i=0;i<7;i++)saveHear3HearingMap(store,buildHear3HearingMap({ears:{joint:turns},createdAt:'2026-12-0'+(i+1)}));
 const list=loadHear3HearingMaps(store);
 assert.equal(list.length,5);assert.equal(list[0].createdAt,'2026-12-07');
 store.setItem(HEAR3_MAP_STORAGE_KEY,'[{"format":"x"},'+JSON.stringify(list[0])+']');
 assert.equal(loadHear3HearingMaps(store).length,1);
 store.setItem(HEAR3_MAP_STORAGE_KEY,'not json');
 assert.deepEqual(loadHear3HearingMaps(store),[]);
 clearHear3HearingMaps(store);assert.equal(store.getItem(HEAR3_MAP_STORAGE_KEY),null);
});

test('chart: one path per ear, dips marked, labels escaped',()=>{
 const map=buildHear3HearingMap({ears:{left:sweep(ear(4000),7),right:sweep(ear(null),8)}});
 const svg=hear3MapSvg(map,{aria:'Mapa <x>',best:'Mejor',worse:'Peor'});
 assert.match(svg,/^<svg /);
 assert.equal((svg.match(/class="ear ear-/g)??[]).length,2);
 assert.equal((svg.match(/class="dip /g)??[]).length,1);
 assert.ok(svg.includes('Mapa &lt;x&gt;')&&!svg.includes('<x>'));
 assert.throws(()=>buildHear3HearingMap({ears:{}}));
});

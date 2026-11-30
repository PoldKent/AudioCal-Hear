/**
 * Builds data/licensed-headphones-v1.json: factory corrections for headphones
 * that are not in OPRA, derived from measurements that their authors allowed
 * AudioCal Hear to use (see data/LICENSE-MEASUREMENTS.md).
 *
 *   node tools/build-licensed-headphones.mjs <AutoEq/targets folder> <measurement.csv>...
 *
 * Targets come from AutoEQ (MIT, https://github.com/jaakkopasanen/AutoEq/tree/master/targets).
 * Each measurement CSV (frequency,raw) must be listed in SOURCES below with
 * the target that matches its measurement rig.
 *
 * Only the derived correction curve is published, never the raw measurement.
 *  - B&K 5128 (SoundGuys): diffuse field, -1 dB/octave tilt, plus a +6 dB
 *    low shelf at 105 Hz (Harman-style bass), like Harman's 2024 proposal
 *    for the 5128.
 *  - Other ear simulators (igor'sLAB): Harman over-ear 2018.
 * The correction is target - measurement, centred on its median over
 * 125 Hz-8 kHz, smoothed (1/3 octave by default, 1/2 octave for less
 * controlled rigs)
 * (1/3 octave, 1/2 octave above 6 kHz), limited to +6 / -10 dB and held
 * flat outside the source's reliable range, because seal and treble
 * resonances change from head to head.
 */
import fs from 'node:fs';
import path from 'node:path';

const SOURCES={
 'soundguys-logitech-h390.csv':{brand:'Logitech',name:'H390',aliases:['ClearChat Comfort','USB Headset H390'],
  subtype:'on_ear',creator:'SoundGuys',rig:'B&K 5128',
  url:'https://www.soundguys.com/product/logitech-h390/',
  target:'Diffuse field 5128 -1dB per octave.csv',bassShelfDb:6,lowHz:50,highHz:12500},
 // Digitised from the published ARTA graph (1/24 octave, 0 dB at 1 kHz);
 // semi-professional rig, so the treble is only trusted up to 8 kHz.
 'igorslab-roccat-khan-aimo.csv':{brand:'Roccat',name:'Khan AIMO',aliases:['Khan Aimo 7.1'],
  subtype:'over_the_ear',creator:"igor'sLAB",rig:'measurement microphone (semi-professional), digitised graph',
  url:'https://www.igorslab.de/en/roccat-khan-aimo-in-test-better-than-the-roccat-khan-pro-or-just-other-and-colorful/',
  target:'Harman over-ear 2018.csv',bassShelfDb:0,lowHz:50,highHz:8000,smoothOctaves:0.5},
};
const POINTS=[40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000];
const LIMITS={boostDb:6,cutDb:10};

const [targetDir,...files]=process.argv.slice(2);
if(!targetDir||!files.length){
 console.error('Usage: node tools/build-licensed-headphones.mjs <AutoEq/targets folder> <measurement.csv>...');process.exit(1);
}
const readCsv=file=>fs.readFileSync(file,'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(',').map(Number))
 .filter(([f,v])=>Number.isFinite(f)&&Number.isFinite(v)&&f>0&&v>-100);
const interp=(rows,f)=>{
 const x=Math.log(f);
 if(f<=rows[0][0])return rows[0][1];
 if(f>=rows.at(-1)[0])return rows.at(-1)[1];
 const i=rows.findIndex(r=>r[0]>=f);
 const [f0,v0]=rows[i-1],[f1,v1]=rows[i];
 return v0+(v1-v0)*(x-Math.log(f0))/(Math.log(f1)-Math.log(f0));
};
const lowShelfDb=(f,f0=105,gain=6,q=0.71)=>{
 // Magnitude of an RBJ low shelf at 48 kHz (same family as the app's filters).
 const A=10**(gain/40),w0=2*Math.PI*f0/48000,alpha=Math.sin(w0)/(2*q),cw=Math.cos(w0),s=2*Math.sqrt(A)*alpha;
 const b0=A*((A+1)-(A-1)*cw+s),b1=2*A*((A-1)-(A+1)*cw),b2=A*((A+1)-(A-1)*cw-s);
 const a0=(A+1)+(A-1)*cw+s,a1=-2*((A-1)+(A+1)*cw),a2=(A+1)+(A-1)*cw-s;
 const w=2*Math.PI*f/48000,c1=Math.cos(w),s1=Math.sin(w),c2=Math.cos(2*w),s2=Math.sin(2*w);
 const nr=b0+b1*c1+b2*c2,ni=-(b1*s1+b2*s2),dr=a0+a1*c1+a2*c2,di=-(a1*s1+a2*s2);
 return 10*Math.log10((nr*nr+ni*ni)/(dr*dr+di*di));
};
const smooth=(fn,f,base=1/3)=>{
 const width=f>6000?Math.max(0.5,base):base,n=9;let sum=0;
 for(let i=0;i<n;i++)sum+=fn(f*2**((i/(n-1)-0.5)*width));
 return sum/n;
};
const round=n=>Math.round(n*10)/10;
const models=files.map(file=>{
 const source=SOURCES[path.basename(file)];
 if(!source)throw Error('Unknown measurement (add it to SOURCES with its permission): '+file);
 const {target:targetName,bassShelfDb,lowHz,highHz,smoothOctaves=1/3,...meta}=source;
 const target=readCsv(path.join(targetDir,targetName));
 const targetAt=f=>interp(target,f)+(bassShelfDb?lowShelfDb(f,105,bassShelfDb):0);
 const raw=readCsv(file);
 const diff=f=>{
  const g=Math.max(lowHz,Math.min(highHz,f));
  return targetAt(g)-interp(raw,g);
 };
 // Centred like the app does (median over 125 Hz-8 kHz) BEFORE limiting, so
 // the limits cut both ends evenly instead of only the boosts.
 const centre=[125,250,500,1000,2000,4000,8000].map(f=>smooth(diff,f,smoothOctaves)).sort((a,b)=>a-b)[3];
 const curve=POINTS.map(f=>[f,round(Math.max(-LIMITS.cutDb,Math.min(LIMITS.boostDb,smooth(diff,f,smoothOctaves)-centre)))]);
 return {...meta,target:targetName+(bassShelfDb?' + '+bassShelfDb+' dB low shelf at 105 Hz':''),
  range:[lowHz,highHz],curve};
});
const db={format:'hear3-licensed-headphones-v1',targets:'AutoEQ (MIT)',limits:LIMITS,models};
fs.mkdirSync('data',{recursive:true});
fs.writeFileSync('data/licensed-headphones-v1.json',JSON.stringify(db,null,1)+'\n');
for(const m of models)console.log(m.brand,m.name,m.curve.map(([f,v])=>f+':'+v).join(' '));

/**
 * Builds data/opra-headphones-v1.json from the OPRA database
 * (https://github.com/opra-project/OPRA, data under CC BY-SA 4.0, which in
 * turn includes AutoEQ data, MIT). One factory-correction preset per model.
 *
 *   node tools/build-headphone-db.mjs /path/to/OPRA/dist/database_v1.jsonl
 *
 * The output keeps only what the app needs: brand, model, type, who made
 * the preset, and its parametric filters (type, Hz, dB, Q). The derived
 * dataset is distributed under the same CC BY-SA 4.0 licence.
 */
import fs from 'node:fs';
const input=process.argv[2];
if(!input){console.error('Usage: node tools/build-headphone-db.mjs <database_v1.jsonl>');process.exit(1);}
const vendors=new Map(),products=new Map(),eqs=new Map();
for(const line of fs.readFileSync(input,'utf8').split('\n')){
 if(!line.trim())continue;
 const o=JSON.parse(line);
 if(o.type==='vendor')vendors.set(o.id,o.data.name);
 else if(o.type==='product')products.set(o.id,o.data);
 else if(o.type==='eq'&&o.data?.type==='parametric_eq')(eqs.get(o.data.product_id)??eqs.set(o.data.product_id,[]).get(o.data.product_id)).push(o.data);
}
// Preferred measurement sources (lower is better); target-only variants are skipped.
const rank=e=>{
 const d=e.details??'';
 if(/Consolidated|USound|Target_|HRTF|oratory1990 Target/i.test(d))return null;
 if(e.author==='oratory1990')return 0;
 const order=['Measured by oratory1990','Measured by Rtings','Harman Target','Measured by crinacle','Measured by Innerfidelity',
  'Measured by Filk','Measured by Kuulokenurkka','Measured by Super Review'];
 const i=order.findIndex(p=>d.startsWith(p));
 return i<0?20:1+i;
};
const TYPES={peak_dip:0,low_shelf:1,high_shelf:2};
const SUB={in_ear:0,over_the_ear:1,on_ear:2,earbuds:3};
const vendorList=[],vendorIndex=new Map();
const out=[];
let skipped=0;
for(const [id,p] of products){
 const options=(eqs.get(id)??[]).map(e=>({e,r:rank(e)})).filter(x=>x.r!==null)
  .filter(x=>x.e.parameters?.bands?.every(b=>Object.hasOwn(TYPES,b.type)))
  .sort((a,b)=>a.r-b.r);
 if(!options.length||p.type!=='headphones'){skipped++;continue;}
 const e=options[0].e;
 const vendor=vendors.get(p.vendor_id)??'';
 if(!vendorIndex.has(vendor)){vendorIndex.set(vendor,vendorList.length);vendorList.push(vendor);}
 const filters=e.parameters.bands.flatMap(b=>[TYPES[b.type],Math.round(b.frequency),Math.round(b.gain_db*10)/10,Math.round(b.q*100)/100]);
 out.push([vendorIndex.get(vendor),p.name,SUB[p.subtype]??1,e.author==='oratory1990'?'oratory1990':
  (e.details??'').replace(/^Measured by /,'AutoEQ · ')||e.author,filters]);
}
out.sort((a,b)=>(vendorList[a[0]]+' '+a[1]).localeCompare(vendorList[b[0]]+' '+b[1]));
const db={format:'hear3-headphone-models-v1',
 source:{name:'OPRA',url:'https://github.com/opra-project/OPRA',license:'CC BY-SA 4.0',
  licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',includes:'AutoEQ (MIT), oratory1990 and other measurement authors'},
 filterTypes:['peak','lowShelf','highShelf'],subtypes:['in_ear','over_the_ear','on_ear','earbuds'],
 vendors:vendorList,models:out};
fs.mkdirSync('data',{recursive:true});
fs.writeFileSync('data/opra-headphones-v1.json',JSON.stringify(db));
console.log(out.length,'models,',skipped,'skipped,',(fs.statSync('data/opra-headphones-v1.json').size/1024).toFixed(0),'KB');

import test from 'node:test';
import assert from 'node:assert/strict';
import {saveHear3OwnModel,loadHear3OwnModels,removeHear3OwnModel,hear3OwnModelForSearch,
 cleanHear3OwnModelName,HEAR3_OWN_MODELS_KEY,HEAR3_OWN_MODELS_MAX} from '../src/hear3/own-headphone-models.mjs';
import {createHear3ModelCorrection,searchHear3HeadphoneModels} from '../src/hear3/headphone-models.mjs';

const memory=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),raw:m};};
const pts=list=>list.map(([f,db])=>({frequencyHz:f,db}));
let seq=0;const random=()=>((++seq)*0.137)%1;

test('an estimated headphone is saved under the user’s name and found by the search',()=>{
 const storage=memory();
 const {model,merged}=saveHear3OwnModel({storage,name:'  Trust Roha II   Wireless ENC ',points:pts([[63,2],[250,0],[1000,-1],[4000,-6],[12000,1]]),random,now:1});
 assert.equal(merged,false);assert.equal(model.name,'Trust Roha II Wireless ENC');assert.equal(model.tests,1);
 const listed=loadHear3OwnModels(storage).map(hear3OwnModelForSearch);
 assert.equal(searchHear3HeadphoneModels({models:listed},'roha wireless')[0].fullName,'Trust Roha II Wireless ENC');
 const c=createHear3ModelCorrection(listed[0]);
 assert.equal(c.model.own,true);assert.equal(c.model.licensed,false);assert.equal(c.model.tests,1);
 // Only 70 % of the estimate is applied to the equalizer, as with the baseline estimate.
 assert.ok(Math.abs(c.bandDb(4000,0.1)-0.7*c.atDb(4000))<0.3);
});

test('saving again under the same name averages the tests',()=>{
 const storage=memory();
 saveHear3OwnModel({storage,name:'Roha',points:pts([[250,0],[1000,0],[4000,-6]]),random});
 const {model,merged}=saveHear3OwnModel({storage,name:'roha',points:pts([[250,0],[1000,0],[4000,-2]]),random});
 assert.equal(merged,true);assert.equal(model.tests,2);
 assert.equal(model.curve.find(p=>p[0]===4000)[1],-4);
 assert.equal(loadHear3OwnModels(storage).length,1);
});

test('names, limits and damaged storage fail safely',()=>{
 assert.equal(cleanHear3OwnModelName(' a '),null);
 assert.equal(cleanHear3OwnModelName('<b>x</b>'),'bx/b');
 const storage=memory();
 assert.throws(()=>saveHear3OwnModel({storage,name:'x',points:pts([[250,0],[1000,0],[4000,1]])}),/2 a 60/);
 assert.throws(()=>saveHear3OwnModel({storage,name:'ok name',points:pts([[250,0],[1000,0]])}),/estimación/);
 for(let i=0;i<HEAR3_OWN_MODELS_MAX;i++)saveHear3OwnModel({storage,name:'Model '+i,points:pts([[250,0],[1000,0],[4000,1]]),random});
 assert.throws(()=>saveHear3OwnModel({storage,name:'One more',points:pts([[250,0],[1000,0],[4000,1]]),random}),/20/);
 const id=loadHear3OwnModels(storage)[0].id;
 assert.equal(removeHear3OwnModel(storage,id),true);assert.equal(removeHear3OwnModel(storage,id),false);
 storage.setItem(HEAR3_OWN_MODELS_KEY,'{not json');
 assert.deepEqual(loadHear3OwnModels(storage),[]);
 storage.setItem(HEAR3_OWN_MODELS_KEY,JSON.stringify({format:'hear3-own-headphone-models-v1',models:[{id:'own-x',name:'Bad',curve:[[100,99]],tests:1,createdAt:1,updatedAt:1,modes:['quick']}]}));
 assert.deepEqual(loadHear3OwnModels(storage),[]);
});

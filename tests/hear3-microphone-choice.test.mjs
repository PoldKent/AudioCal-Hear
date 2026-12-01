import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyHear3Microphone,pickHear3Microphone,hear3MicrophoneConstraints,listHear3Microphones,
 loadHear3MicrophoneChoice,saveHear3MicrophoneChoice} from '../src/hear3/microphone-choice.mjs';

test('Bluetooth microphones are recognised and the device’s own one is preferred',()=>{
 for(const l of ['Bluetooth headset','AirPods Pro','Hands-Free AG Audio','Car Kit (Bluetooth)','Galaxy Buds2'])
  assert.equal(classifyHear3Microphone(l),'bluetooth',l);
 for(const l of ['Speakerphone','Built-in Microphone','Micrófono interno','Microphone Array (Realtek(R) Audio)','Bottom microphone'])
  assert.equal(classifyHear3Microphone(l),'built-in',l);
 const list=[{deviceId:'default',label:'Default',kind:'other',isDefault:true},
  {deviceId:'bt',label:'Bluetooth headset',kind:'bluetooth',isDefault:false},
  {deviceId:'phone',label:'Speakerphone',kind:'built-in',isDefault:false}];
 assert.equal(pickHear3Microphone(list).deviceId,'phone');
 assert.equal(pickHear3Microphone(list,{deviceId:'bt',label:'Bluetooth headset'}).deviceId,'bt','a remembered choice wins');
 assert.equal(pickHear3Microphone([list[1]]).deviceId,'bt','only Bluetooth: still usable');
 assert.equal(pickHear3Microphone([]),null);
});

test('constraints keep processing off and pin the chosen microphone',async()=>{
 assert.deepEqual(hear3MicrophoneConstraints(),{audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
 assert.deepEqual(hear3MicrophoneConstraints('abc').audio.deviceId,{exact:'abc'});
 assert.equal(hear3MicrophoneConstraints('default').audio.deviceId,undefined);
 const env={navigator:{mediaDevices:{enumerateDevices:async()=>[{kind:'audioinput',deviceId:'a',label:'Speakerphone'},
  {kind:'audiooutput',deviceId:'o',label:'Speaker'},{kind:'audioinput',deviceId:'',label:''}]}}};
 const listed=await listHear3Microphones(env);
 assert.equal(listed.length,1);assert.equal(listed[0].kind,'built-in');
 const m=new Map();const storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
 saveHear3MicrophoneChoice(storage,listed[0]);
 assert.deepEqual(loadHear3MicrophoneChoice(storage),{deviceId:'a',label:'Speakerphone'});
 m.set('hear3:microphone:v1','{bad');assert.equal(loadHear3MicrophoneChoice(storage),null);
});

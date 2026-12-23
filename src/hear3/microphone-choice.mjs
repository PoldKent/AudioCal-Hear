/**
 * AudioCal Hear — which microphone to open.
 *
 * Opening a Bluetooth microphone (a car, a headset) switches the Bluetooth
 * link to "hands-free": the music becomes low-quality phone audio and the
 * measurement is ruined. So the app prefers the device's own microphone and
 * lets the user pick another one. Browsers only reveal microphone names after
 * the first permission, so the first open may use the default one.
 */
const BLUETOOTH=/bluetooth|\bbt\b|hands[- ]?free|manos libres|headset|auricular|airpods|buds|\bcar\b|carplay|android auto|\bsco\b|hfp/i;
// "phone" only as a whole word (or iPhone): "Microphone (USB…)" and
// "Headphones" contain it too, and they are not the device's own microphone.
const BUILT_IN=/built[- ]?in|internal|interno|integrad|speakerphone|\biphone|\bphone\b|tel[eé]fono|bottom|front|back|inferior|del dispositivo|microphone array|matriz/i;
export const HEAR3_MICROPHONE_KEY='hear3:microphone:v1';

export function classifyHear3Microphone(label=''){
 const text=String(label);
 if(BLUETOOTH.test(text))return 'bluetooth';
 if(BUILT_IN.test(text))return 'built-in';
 return 'other';
}
/** Audio inputs with a kind; empty labels mean "no permission yet". */
export async function listHear3Microphones(env=globalThis){
 const media=env.navigator?.mediaDevices;
 if(typeof media?.enumerateDevices!=='function')return [];
 const devices=await media.enumerateDevices();
 return devices.filter(d=>d.kind==='audioinput'&&d.deviceId).map(d=>Object.freeze({
  deviceId:d.deviceId,label:d.label||'',kind:classifyHear3Microphone(d.label),
  isDefault:d.deviceId==='default'||d.deviceId==='communications',
 }));
}
/** Best choice: the remembered one, else the device's own microphone, never Bluetooth if avoidable. */
export function pickHear3Microphone(list,remembered=null){
 if(!list.length)return null;
 const known=remembered&&list.find(m=>m.deviceId===remembered.deviceId||(remembered.label&&m.label===remembered.label));
 if(known)return known;
 const real=list.filter(m=>!m.isDefault);
 return real.find(m=>m.kind==='built-in')??real.find(m=>m.kind==='other')??
  list.find(m=>m.isDefault&&m.kind!=='bluetooth')??list.find(m=>m.kind!=='bluetooth')??list[0];
}
export function loadHear3MicrophoneChoice(storage){
 try{
  const v=JSON.parse(storage?.getItem(HEAR3_MICROPHONE_KEY)??'null');
  return v&&typeof v.deviceId==='string'&&v.deviceId.length<=200&&typeof v.label==='string'&&v.label.length<=200?v:null;
 }catch{return null;}
}
export function saveHear3MicrophoneChoice(storage,mic){
 try{storage?.setItem(HEAR3_MICROPHONE_KEY,JSON.stringify({deviceId:mic.deviceId,label:mic.label}));}catch{}
}
/** getUserMedia audio constraints for measurements (no processing), on one microphone if chosen. */
export function hear3MicrophoneConstraints(deviceId=null){
 const audio={echoCancellation:false,noiseSuppression:false,autoGainControl:false};
 if(typeof deviceId==='string'&&deviceId&&deviceId!=='default')audio.deviceId={exact:deviceId};
 return {audio};
}

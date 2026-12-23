/**
 * AudioCal Hear — blind A/B preference test for the song preview.
 *
 * Each round hides which option is A and which is B. The order is balanced
 * (each option is A in half of the rounds) and shuffled. A preference can
 * only be given after hearing both. Pure logic: no audio and no storage.
 */
const check=(ok,message)=>{if(!ok)throw Error(message);};
export const HEAR3_BLIND_ROUNDS=8;
/** Same choice in at least 7 of 8 rounds: about 7 in 100 by pure chance. */
export const HEAR3_BLIND_CLEAR=7;
export function createHear3BlindComparison({options,rounds=HEAR3_BLIND_ROUNDS,clear=HEAR3_BLIND_CLEAR,
 random=Math.random}={}){
 check(Array.isArray(options)&&options.length===2&&options[0]!==options[1],'Se comparan dos opciones distintas.');
 check(Number.isInteger(rounds)&&rounds>=2&&rounds%2===0&&clear>rounds/2&&clear<=rounds,'Rondas inválidas.');
 const order=Array.from({length:rounds},(_,i)=>i%2);
 for(let i=rounds-1;i>0;i--){
  const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];
 }
 const answers=[];
 let heard=new Set(),playing=null;
 const done=()=>answers.length===rounds;
 const optionOf=side=>options[side==='A'?order[answers.length]:1-order[answers.length]];
 return Object.freeze({
  /** Marks a side as heard and says which option must sound. */
  listen(side){
   check(!done()&&['A','B'].includes(side),'Opción inválida.');
   heard.add(side);playing=side;
   return optionOf(side);
  },
  /** side: 'A', 'B' or 'same' (no difference noticed). */
  answer(side){
   check(!done()&&['A','B','same'].includes(side),'Respuesta inválida.');
   check(heard.size===2,'Escucha A y B antes de elegir.');
   answers.push(side==='same'?null:optionOf(side));
   heard=new Set();playing=null;
   return done();
  },
  getState:()=>Object.freeze({round:Math.min(answers.length+1,rounds),rounds,playing,
   canAnswer:!done()&&heard.size===2,done:done()}),
  result(){
   check(done(),'La prueba no ha terminado.');
   const wins=options.map(o=>answers.filter(a=>a===o).length);
   return Object.freeze({wins:Object.freeze({[options[0]]:wins[0],[options[1]]:wins[1]}),
    same:answers.filter(a=>a===null).length,rounds,
    preferred:wins[0]>=clear?options[0]:wins[1]>=clear?options[1]:null});
  },
 });
}

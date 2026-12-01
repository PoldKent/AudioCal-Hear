/**
 * AudioCal Hear — icons, flags and icon pickers.
 *
 * Everything is inline SVG (no fonts, no network): flag emoji are not drawn
 * on Windows, so flags are small drawings too. Icons are decorative
 * (aria-hidden); every control keeps its visible, translated text.
 */
const svg=(body,{viewBox='0 0 24 24',fill='none',stroke='currentColor'}={})=>
 `<svg viewBox="${viewBox}" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
const solid='fill="currentColor" stroke="none"';

export const HEAR3_ICONS=Object.freeze({
 play:svg(`<path ${solid} d="M8 5.5v13l10.5-6.5z"/>`),
 pause:svg(`<rect ${solid} x="6.5" y="5" width="4" height="14" rx="1"/><rect ${solid} x="13.5" y="5" width="4" height="14" rx="1"/>`),
 stop:svg(`<rect ${solid} x="6" y="6" width="12" height="12" rx="2"/>`),
 headphones:svg('<path d="M3 15v-3a9 9 0 0 1 18 0v3"/><rect x="2.5" y="14" width="5" height="7" rx="1.5"/><rect x="16.5" y="14" width="5" height="7" rx="1.5"/>'),
 speaker:svg('<rect x="5" y="2" width="14" height="20" rx="2.5"/><circle cx="12" cy="14.5" r="4"/><circle cx="12" cy="6.5" r="1.3"/>'),
 car:svg('<path d="M3 16.5v-4l2.2-5A2 2 0 0 1 7 6h10a2 2 0 0 1 1.8 1.5l2.2 5v4"/><path d="M3 12.5h18"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M9 17h6"/>'),
 application:svg('<path d="M9 18V5.5l11-2.5v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
 interface:svg('<rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="7" cy="12" r="2"/><circle cx="13" cy="12" r="2"/><path d="M17.5 10v4M20 10v4"/>'),
 mic:svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>'),
 save:svg('<path d="M6 3h12v18l-6-4-6 4z"/>'),
 improve:svg('<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>'),
 plus:svg('<path d="M12 5v14M5 12h14"/>'),
 sliders:svg('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'),
 list:svg('<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'),
 trash:svg('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'),
 undo:svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
 reset:svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
 globe:svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
 map:svg('<path d="M3 17c3 0 3-9 6-9s3 6 6 6 3-4 6-4"/><path d="M3 21h18"/>'),
 hold:svg('<path d="M9 11V5a2 2 0 0 1 4 0v6"/><path d="M13 10a2 2 0 0 1 4 0v2"/><path d="M17 12a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1.5a7 7 0 0 1-5.6-2.8L4 15.5a2 2 0 0 1 3-2.6L9 15"/>'),
 check:svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
 x:svg('<path d="M6 6l12 12M18 6 6 18"/>'),
 loud:svg('<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>'),
 help:svg('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17.2h.01"/>'),
 sun:svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
 moon:svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
 system:svg('<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'),
 music:svg('<path d="M9 18V5.5l11-2.5v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
});

// Flags (3:2), simplified so they stay legible at 20–30 px.
const flag=body=>`<svg viewBox="0 0 30 20" aria-hidden="true" focusable="false">${body}</svg>`;
function star(cx,cy,r,rotation=-90){
 const p=[];
 for(let i=0;i<10;i++){
  const a=(rotation+i*36)*Math.PI/180,rr=i%2?r*0.4:r;
  p.push((cx+rr*Math.cos(a)).toFixed(2)+','+(cy+rr*Math.sin(a)).toFixed(2));
 }
 return `<polygon fill="#ffde00" points="${p.join(' ')}"/>`;
}
const usStripes=Array.from({length:7},(_,k)=>`<rect y="${(2*k*20/13).toFixed(3)}" width="30" height="${(20/13).toFixed(3)}" fill="#b22234"/>`).join('');
const usStars=[[2,1.6],[4.8,1.6],[7.6,1.6],[10.4,1.6],[3.4,3.7],[6.2,3.7],[9,3.7],[2,5.8],[4.8,5.8],[7.6,5.8],[10.4,5.8],[3.4,7.9],[6.2,7.9],[9,7.9]]
 .map(([x,y])=>`<circle cx="${x}" cy="${y}" r="0.55" fill="#fff"/>`).join('');
export const HEAR3_FLAGS=Object.freeze({
 es:flag('<rect width="30" height="20" fill="#c60b1e"/><rect y="5" width="30" height="10" fill="#ffc400"/>'),
 en:flag(`<rect width="30" height="20" fill="#fff"/>${usStripes}<rect width="12.6" height="10.77" fill="#3c3b6e"/>${usStars}`),
 pt:flag('<rect width="30" height="20" fill="#009c3b"/><path d="M15 2.4 27.4 10 15 17.6 2.6 10z" fill="#ffdf00"/><circle cx="15" cy="10" r="4.3" fill="#002776"/><path d="M10.9 9.2a9 9 0 0 1 8.2 1.6" stroke="#fff" stroke-width=".8" fill="none"/>'),
 fr:flag('<rect width="10" height="20" fill="#0055a4"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ef4135"/>'),
 it:flag('<rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce2b37"/>'),
 de:flag('<rect width="30" height="6.67" fill="#000"/><rect y="6.67" width="30" height="6.67" fill="#dd0000"/><rect y="13.33" width="30" height="6.67" fill="#ffce00"/>'),
 zh:flag(`<rect width="30" height="20" fill="#de2910"/>${star(5,5,3)}${star(10,2,1,-60)}${star(12,4,1,-80)}${star(12,7,1,-100)}${star(10,9,1,-120)}`),
 ja:flag('<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>'),
});

/** Category → icon of the device type. */
export const HEAR3_CATEGORY_ICONS=Object.freeze({headphones:'headphones',speaker:'speaker',car:'car',
 application:'application',interface:'interface'});

/**
 * Puts an icon at the start of a button or link. Text that the translator
 * replaces (data-hear-i18n on the element itself) moves into an inner span,
 * so a language change never removes the icon. Returns the label span.
 */
export function addHear3Icon(element,name,{doc=element?.ownerDocument}={}){
 if(!element||!HEAR3_ICONS[name])return null;
 let label=element.querySelector(':scope > .btn-label');
 if(!label){
  label=doc.createElement('span');label.className='btn-label';
  if(element.id)label.id=element.id+'-label';
  const key=element.getAttribute('data-hear-i18n');
  if(key){label.setAttribute('data-hear-i18n',key);element.removeAttribute('data-hear-i18n');}
  label.append(...element.childNodes);
  element.append(label);
 }
 let icon=element.querySelector(':scope > .ui-icon');
 if(!icon){icon=doc.createElement('span');icon.className='ui-icon';icon.setAttribute('aria-hidden','true');element.prepend(icon);}
 if(icon.dataset.icon!==name){icon.dataset.icon=name;icon.innerHTML=HEAR3_ICONS[name];}
 element.classList.add('has-icon');
 return label;
}

/**
 * Shows a <select> as a row of buttons with icons or flags. The select stays
 * the source of truth (and keeps working for scripts and tests); it is only
 * visually hidden. sync() mirrors value and option texts (after a language
 * change or a programmatic value change).
 */
export function enhanceHear3SelectAsPicker(select,{graphic,testidPrefix,className=''}={}){
 const doc=select.ownerDocument;
 const group=doc.createElement('div');
 group.className='icon-picker '+className;
 group.setAttribute('role','group');
 const label=select.id?doc.querySelector(`label[for="${select.id}"]`):select.closest('label')?.querySelector('span');
 if(label){if(!label.id)label.id=(select.id||testidPrefix)+'-picker-label';group.setAttribute('aria-labelledby',label.id);}
 const buttons=[...select.options].map(option=>{
  const b=doc.createElement('button');b.type='button';b.className='icon-pick';
  b.dataset.value=option.value;
  if(testidPrefix)b.dataset.testid=testidPrefix+'-'+option.value;
  const g=doc.createElement('span');g.className='icon-pick-graphic';g.setAttribute('aria-hidden','true');
  g.innerHTML=graphic(option.value)??'';
  const text=doc.createElement('span');text.className='icon-pick-text';
  b.append(g,text);
  b.addEventListener('click',()=>{
   if(select.value===option.value)return;
   select.value=option.value;
   select.dispatchEvent(new (doc.defaultView?.Event??Event)('change',{bubbles:true}));
   sync();
  });
  group.append(b);
  return b;
 });
 select.classList.add('picker-native');
 select.tabIndex=-1;select.setAttribute('aria-hidden','true');
 (select.closest('label')??select).after(group);
 if(select.closest('label'))select.closest('label').classList.add('picker-label');
 function sync(){
  buttons.forEach((b,i)=>{
   const option=select.options[i];
   const on=select.value===option.value;
   if(b.getAttribute('aria-pressed')!==String(on))b.setAttribute('aria-pressed',String(on));
   b.disabled=option.disabled;
   const t=b.children[1];if(t.textContent!==option.textContent)t.textContent=option.textContent;
  });
 }
 select.addEventListener('change',sync);
 doc.defaultView?.addEventListener('hear3:language-change',sync);
 sync();
 return Object.freeze({element:group,sync});
}

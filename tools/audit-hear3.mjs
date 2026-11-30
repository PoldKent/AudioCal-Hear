/**
 * Read-only repository integrity audit for the single Hear 3 application.
 * No network, Web Audio, browser storage or generated artifacts are touched.
 * This complements (but never replaces) the existing CI and real-device QA.
 */
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {resolve,dirname,join,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export const HEAR3_PUBLIC_PAGES=Object.freeze(['index.html']);
// Old addresses kept only so bookmarks land on the single application.
export const HEAR3_LEGACY_REDIRECTS=Object.freeze([
 'hear3-exam/index.html','hear3-preview/index.html','hear3-library/index.html',
 'hear3-eq-editor/index.html','hear3-dual-restore/index.html','hear3-privacy/index.html',
 'hear3-photo-privacy/index.html','hear3-diagnostics/index.html',
]);
// Modules used by repository tooling rather than by the public page.
const TOOLING_MODULES=Object.freeze(['src/hear3/release-evidence-gate.mjs']);
const DEFAULT_ROOT=fileURLToPath(new URL('../',import.meta.url));
const LANGUAGES=Object.freeze(['es','en','fr','pt','it','de','zh','ja']);
const text=(root,path)=>readFileSync(resolve(root,path),'utf8');
const safeRelative=(root,file)=>{
 const rel=relative(root,file);
 return rel!==''&&!rel.startsWith('..'+sep)&&rel!=='..'&&!rel.startsWith(sep);
};
function modulesUnder(root,dir='src/hear3'){
 const target=resolve(root,dir);
 if(!existsSync(target))return [];
 const modules=[];
 for(const entry of readdirSync(target,{withFileTypes:true})){
  const path=join(target,entry.name);
  if(entry.isDirectory())modules.push(...modulesUnder(root,relative(root,path)));
  else if(entry.isFile()&&entry.name.endsWith('.mjs'))modules.push(path);
 }
 return modules;
}
export function auditHear3Repository({root=DEFAULT_ROOT}={}){
 const failures=[],stats={publicPages:0,moduleFiles:0,moduleImports:0,
  internalLinks:0,staticAssets:0,translationKeys:0,legacyRedirects:0};
 const fail=message=>failures.push(message);
 const found=path=>existsSync(resolve(root,path));
 const home='index.html',source='src/hear3-entry.html';
 for(const path of [...HEAR3_PUBLIC_PAGES,source,'src/hear3/app-i18n.mjs',
  'hear3-offline-sw.js','docs/hear3/release-evidence-gate.json']){
  if(!found(path))fail('Required Hear 3 asset missing: '+path);
 }
 if(failures.length)return {ok:false,stats,failures};
 if(text(root,home)!==text(root,source))
  fail('Public homepage differs from the build source (src/hear3-entry.html)');
 const i18n=text(root,'src/hear3/app-i18n.mjs');
 const languageKeys=new Set();
 const publicBase='https://hear.local.invalid/';
 for(const page of HEAR3_PUBLIC_PAGES){
  if(!found(page))continue;
  stats.publicPages++;
  const html=text(root,page);
  const base=new URL(page==='index.html'?'/':'/'+page.replace(/index\.html$/,''),publicBase);
  // Intentionally inspect only static DOM navigation/resources, not generated
  // script strings or external links, which are validated by browser tests.
  for(const match of html.matchAll(/\bhref\s*=\s*["']([^"'<>]+)["']/g)){
   const href=match[1];
   if(href.startsWith('#')||/^(https?:|mailto:|tel:|data:)/i.test(href))continue;
   let url;
   try{url=new URL(href,base);}catch{fail(page+': malformed href '+href);continue;}
   if(url.origin!==base.origin){fail(page+': unexpected link origin '+href);continue;}
   let target=decodeURIComponent(url.pathname).replace(/^\//,'');
   if(!target||target.endsWith('/'))target+='index.html';
   if(!found(target))fail(page+': broken internal link '+href+' -> '+target);
   stats.internalLinks++;
  }
  // Local scripts and shared CSS must resolve exactly, including when the
  // application is hosted under its GitHub Pages repository subdirectory.
  for(const match of html.matchAll(/<(script|link)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"'<>]+)["'][^>]*>/g)){
   const resource=match[2];
   if(!/\.(?:mjs|js|css)(?:[?#]|$)/i.test(resource)||/^(https?:|data:)/i.test(resource))continue;
   const target=new URL(resource,base);
   let file=decodeURIComponent(target.pathname).replace(/^\//,'');
   if(!found(file))fail(page+': missing static asset '+resource+' -> '+file);
   stats.staticAssets++;
  }
  for(const [,key] of html.matchAll(/data-hear-i18n=["']([^"']+)["']/g))
   languageKeys.add(key);
  if(/\b(?:localStorage|sessionStorage)\s*\.\s*clear\s*\(/.test(html))
   fail(page+': dangerous blanket browser storage clear');
 }
 const modules=modulesUnder(root);
 if(!modules.length)fail('No Hear 3 source modules found');
 for(const module of modules){
  stats.moduleFiles++;
  const content=readFileSync(module,'utf8');
  const rel=relative(root,module);
  // This catches standard ESM imports, side-effect imports, and re-exports.
  for(const match of content.matchAll(/\bfrom\s*["'](\.[^"']+)["']|\bimport\s*["'](\.[^"']+)["']/g)){
   const sourcePath=match[1]??match[2];
   const file=resolve(dirname(module),sourcePath);
   if(!safeRelative(root,file)||!existsSync(file))
    fail(rel+': missing or out-of-repo ESM dependency '+sourcePath);
   stats.moduleImports++;
  }
  if(/\b(?:localStorage|sessionStorage)\s*\.\s*clear\s*\(/.test(content))
   fail(rel+': dangerous blanket browser storage clear');
 }
 for(const key of languageKeys){
  const needle=JSON.stringify(key)+':';
  const occurrences=i18n.split(needle).length-1;
  if(occurrences!==LANGUAGES.length)
   fail('Localized UI key '+key+' occurs '+occurrences+' times, expected '+LANGUAGES.length);
  stats.translationKeys++;
 }
 // Every module must be reachable from the public page (or be tooling):
 // leftovers of removed features are flagged instead of silently shipped.
 const reached=new Set();
 const queue=[...text(root,home).matchAll(/<script\b[^>]*\bsrc=["']\.\/([^"']+\.mjs)["']/g)].map(m=>resolve(root,m[1]));
 while(queue.length){
  const file=queue.pop();
  if(reached.has(file)||!existsSync(file))continue;
  reached.add(file);
  for(const match of readFileSync(file,'utf8').matchAll(/\bfrom\s*["'](\.[^"']+)["']|\bimport\s*\(?\s*["'](\.[^"']+)["']/g))
   queue.push(resolve(dirname(file),match[1]??match[2]));
 }
 for(const module of modules){
  const rel=relative(root,module).split(sep).join('/');
  if(!reached.has(module)&&!TOOLING_MODULES.includes(rel))fail('Unused module (not reachable from the app): '+rel);
 }
 for(const page of HEAR3_LEGACY_REDIRECTS){
  if(!found(page)){fail('Legacy redirect missing: '+page);continue;}
  const html=text(root,page);
  if(!/http-equiv="refresh" content="0;url=\.\.\/"/.test(html)||/<script type="module"/.test(html))
   fail(page+': must only redirect to the application');
  stats.legacyRedirects++;
 }
 // Headphone model data (OPRA, CC BY-SA 4.0) ships with its licence notice.
 if(!found('data/opra-headphones-v1.json')||!found('data/LICENSE-OPRA.md')||!found('assets/opra-logo.png'))
  fail('Headphone model data, its licence notice or the OPRA logo is missing');
 else{
  try{
   const db=JSON.parse(text(root,'data/opra-headphones-v1.json'));
   if(db.format!=='hear3-headphone-models-v1'||db.source?.license!=='CC BY-SA 4.0'||!(db.models?.length>1000))
    fail('Headphone model data has an unexpected format or licence');
  }catch{fail('Headphone model data is not valid JSON');}
  if(!/CC BY-SA 4\.0/.test(text(root,'data/LICENSE-OPRA.md')))fail('OPRA licence notice is incomplete');
 }
 // Licensed measurements: every model must be listed with its permission.
 if(!found('data/licensed-headphones-v1.json')||!found('data/LICENSE-MEASUREMENTS.md'))
  fail('Licensed headphone data or its permission notice is missing');
 else{
  try{
   const db=JSON.parse(text(root,'data/licensed-headphones-v1.json'));
   const notice=text(root,'data/LICENSE-MEASUREMENTS.md');
   if(db.format!=='hear3-licensed-headphones-v1'||!Array.isArray(db.models))fail('Licensed headphone data has an unexpected format');
   for(const m of db.models??[])
    if(!m.url||!notice.includes(m.url)||!new RegExp('\\| '+(m.brand+' '+m.name).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+' \\|.*Granted').test(notice))
     fail('Licensed model without a recorded permission: '+m.brand+' '+m.name);
  }catch{fail('Licensed headphone data is not valid JSON');}
 }
 // The offline copy was retired: the worker may only clean up after itself.
 const worker=text(root,'hear3-offline-sw.js');
 if(/addEventListener\(\s*['"]fetch['"]/.test(worker)||!/registration\.unregister\(\)/.test(worker))
  fail('hear3-offline-sw.js must only remove the retired offline copy');
 if(/offline-enable|hear3-offline-manifest/.test(text(root,home)))fail('Home still offers the retired offline copy');
 const supportUrl='https://github.com/PoldKent/AudioCal-Hear/blob/main/SUPPORT.md';
 for(const path of ['README.md','README.es.md','SUPPORT.md','.github/FUNDING.yml','DEV_GUIDE.md','AUDIT.md','AUDIT.es.md'])if(!found(path))fail('Missing repository document: '+path);
 if(found('.github/FUNDING.yml')&&!text(root,'.github/FUNDING.yml').includes(supportUrl))fail('Funding link does not match the repository support guide');
 if(!text(root,home).includes('href="'+supportUrl+'"'))fail('Public support link missing or mismatched');
 const gate=JSON.parse(text(root,'docs/hear3/release-evidence-gate.json'));
 if(gate.stableReleaseClaim!==false)
  fail('Stable acoustic release gate must remain false without physical evidence');
 return {ok:failures.length===0,stats,failures};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=auditHear3Repository();
 for(const [name,count] of Object.entries(result.stats))console.log(name+': '+count);
 if(!result.ok){
  for(const problem of result.failures)console.error('AUDIT FAIL: '+problem);
  process.exitCode=1;
 }else console.log('Hear 3 repository static health audit: PASS (not a physical acoustic validation).');
}

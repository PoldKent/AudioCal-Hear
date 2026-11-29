import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
function logic(html){
 const marker='<script type="module">';
 assert.ok(html.includes(marker),'Missing the original module entry');
 return html.slice(html.indexOf(marker)+marker.length).split('</script>')[0];
}
test('the old exam address only redirects to the single Hear test',()=>{
 const exam=file('hear3-exam/index.html');
 assert.match(exam,/url=\.\.\//);
 assert.doesNotMatch(exam,/<script type="module"/);
 assert.ok(exam.length<1000,'The old duplicated exam is no longer shipped');
});
test('historial preserves the tested safe import/export/confirmation logic',()=>{
 const pilot=logic(file('tests/fixtures/hear3-catalog-pilot.html'));
 const publicLogic=logic(file('hear3-library/index.html')).replaceAll("from '../src/","from '../../src/");
 assert.equal(publicLogic,pilot);
 assert.match(file('hear3-library/index.html'),/No se envían a la nube/);
});
test('the official root is the application, not a preview or version chooser',()=>{
 const home=file('index.html');
 const lib=file('hear3-library/index.html'),editor=file('hear3-eq-editor/index.html');
 assert.match(home,/data-testid="focus-begin"/);
 assert.match(home,/data-testid="focus-ready"/);
 assert.match(home,/data-testid="focus-sweep"/);
 assert.match(home,/data-testid="focus-tones"/);
 assert.match(home,/data-testid="focus-result"/);
 assert.ok(home.includes('src/hear3/focus-experience.mjs'));
 assert.match(home,/<details class="foot-more"/);
 assert.doesNotMatch(home,/href="\.\/hear3-exam\/"|href="\.\/hear2\/|vista previa experimental/i);
 assert.match(file('hear3-preview/index.html'),/url=\.\.\//);
 for(const page of [lib,editor]){
  assert.match(page,/class="app-topbar"/);
  assert.match(page,/class="app-dot"/);
  assert.match(page,/href="\.\.\/hear3-library\/"/);
  assert.match(page,/href="\.\.\/hear3-eq-editor\/"/);
  assert.doesNotMatch(page,/href="\.\.\/hear3-exam\/"|href="\.\.\/hear2\/"|<style>/);
 }
 assert.throws(()=>file('hear2/index.html'),/ENOENT/,'The Hear 2 rollback copy was removed');
});

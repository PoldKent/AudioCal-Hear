import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('the old exam address only redirects to the single Hear test',()=>{
 const exam=file('hear3-exam/index.html');
 assert.match(exam,/url=\.\.\//);
 assert.doesNotMatch(exam,/<script type="module"/);
 assert.ok(exam.length<1000,'The old duplicated exam is no longer shipped');
});
test('the official root is the application, not a preview or version chooser',()=>{
 const home=file('index.html');
 assert.match(home,/data-testid="focus-begin"/);
 assert.match(home,/data-testid="focus-ready"/);
 assert.match(home,/data-testid="focus-sweep"/);
 assert.match(home,/data-testid="focus-tones"/);
 assert.match(home,/data-testid="focus-result"/);
 assert.ok(home.includes('src/hear3/focus-experience.mjs'));
 assert.match(home,/<details class="foot-more"/);
 assert.doesNotMatch(home,/href="\.\/hear3-exam\/"|href="\.\/hear2\/|vista previa experimental/i);
 assert.match(file('hear3-preview/index.html'),/url=\.\.\//);
 assert.throws(()=>file('hear2/index.html'),/ENOENT/,'The Hear 2 rollback copy was removed');
});

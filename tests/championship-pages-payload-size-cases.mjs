import test from 'node:test';
import assert from 'node:assert/strict';
import {assertPagesPayloadSize,PAGES_SITE_BYTE_LIMIT,deployedPagesRows,playtestBuildSize} from '../scripts/lib/pages-payload-size.mjs';
test('publication counts all actual output bytes, rather than transfer compression or only new assets',()=>{
 assert.equal(assertPagesPayloadSize([{path:'one',bytes:12},{path:'two',bytes:8}],20),20);
 assert.throws(()=>assertPagesPayloadSize([{path:'one',bytes:12},{path:'two',bytes:9}],20),/PUBLIC_PAGES_SITE_SIZE/);
 assert.equal(PAGES_SITE_BYTE_LIMIT,1_000_000_000);
 assert.throws(()=>assertPagesPayloadSize([{path:'old-site',bytes:1_367_200_749},{path:'new-pages',bytes:440_467_249}]),/PUBLIC_PAGES_SITE_SIZE/);
});
test('invalid output sizes cannot turn a quota failure into a passing receipt',()=>{
 for(const bytes of [-1,NaN,Infinity,'10'])assert.throws(()=>assertPagesPayloadSize([{path:'invalid',bytes}]),/PUBLIC_PAGES_FILE_SIZE_INVALID/);
});
test('a plain build leaves the externally hosted character art out of the deployed-site count',()=>{
 const rows=[{path:'assets/production/characters/a.webp',bytes:600},{path:'src/app.js',bytes:300}];
 assert.deepEqual(deployedPagesRows(rows,{characterPrefix:'assets/production/characters/'}).map(r=>r.path),['src/app.js']);
 assert.equal(deployedPagesRows(rows,{external:true,characterPrefix:'assets/production/characters/'}).length,2,'an external build counts every file it ships');
 assert.throws(()=>assertPagesPayloadSize(deployedPagesRows([{path:'src/big.js',bytes:30}],{characterPrefix:'assets/production/characters/'}),20),/PUBLIC_PAGES_SITE_SIZE/);
});
test('PL-007: a build over the limit without external characters fails with the fix in the message, unless it is a test build',()=>{
 const rows=[{path:'assets/production/characters/a.webp',bytes:600},{path:'src/app.js',bytes:500}];
 assert.deepEqual(playtestBuildSize([{path:'src/app.js',bytes:500}],{limit:1000}),{bytes:500,limit:1000,deployable:true,warning:null});
 assert.throws(()=>playtestBuildSize(rows,{limit:1000}),/PAGES_SITE_OVER_LIMIT_WITHOUT_EXTERNAL_CHARACTERS[^]*--external-characters/);
 const test=playtestBuildSize(rows,{limit:1000,testOnly:true});
 assert.equal(test.deployable,false);
 assert.match(test.warning,/--external-characters/);
 assert.throws(()=>playtestBuildSize(rows,{limit:1000,external:true,testOnly:true}),/PUBLIC_PAGES_SITE_SIZE/,'the deployed build is never let through');
 assert.throws(()=>playtestBuildSize([{path:'x',bytes:-1}]),/PUBLIC_PAGES_FILE_SIZE_INVALID/);
 assert.throws(()=>playtestBuildSize([{path:'old',bytes:1_319_180_000}]),/1319\.2 MB/,'the real default build size');
});

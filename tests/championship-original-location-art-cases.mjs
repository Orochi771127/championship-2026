import test from 'node:test';
import assert from 'node:assert/strict';
import {listCageDefinitions} from '../src/championship/cage/cageCatalog.js';
import {originalCageLocationArt} from '../src/championship/presentation/originalCageLocationArt.js';
import {cageUiImage,cageUiThumbnail} from '../src/championship/presentation/cageUiArt.js';
import {uiText} from '../src/championship/text/uiText.js';
import {setLocale} from '../src/championship/text/locale.js';
import { PUBLIC_PLAYTEST_BASE } from './lib/publicPlaytestUrl.mjs';

test('every existing cage keeps its identity and uses its accepted picture for the location marker',()=>{
 const base=PUBLIC_PLAYTEST_BASE;
 for(const definition of listCageDefinitions()){
  const actual=originalCageLocationArt(definition.cageDefinitionIndex,base);
  // Owner 2026-11-02: the shop picture is the 3D render of the cage.
  const expected=definition.cageDefinitionIndex===35?cageUiImage(definition.moduleId,base)
   :cageUiThumbnail(definition.moduleId);
  assert.equal(actual,expected);assert.doesNotMatch(actual,/internal-|assembled-ui/);
 }
 // Owner 2026-11-03: the gachapon's royal maps (36, 37) show their own card picture.
 assert.equal(originalCageLocationArt(36,base),cageUiThumbnail('championship:2026:cage:royal-ranch'));
 assert.equal(originalCageLocationArt(37,base),cageUiThumbnail('championship:2026:cage:stellar-zoo'));
 for(const value of [null,undefined,-1,38,'1'])assert.equal(originalCageLocationArt(value,base),null);
});

test('title prefetch status is localized and interpolated in all five supported languages',t=>{
 t.after(()=>setLocale('zh-Hant'));
 for(const locale of ['zh-Hant','en','ja','th','vi']){
  setLocale(locale);
  for(const key of ['RANCH_PREFETCH_PLANNING','RANCH_PREFETCH_COMPLETE','RANCH_PREFETCH_PARTIAL'])assert.notEqual(uiText(key),key);
  const status=uiText('RANCH_PREFETCH_PROGRESS',{done:2,files:12,mib:'8.7'});
  assert.match(status,/2\/12/);assert.match(status,/8\.7/);assert.doesNotMatch(status,/[{}]|RANCH_PREFETCH/);
 }
});

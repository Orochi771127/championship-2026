import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {shopGoodsPresentation,shopItemIcon,huntToolIconPresentation} from '../src/championship/presentation/shopGoodsUiArt.js';
import {HUNT_EQUIPMENT_ITEMS} from '../src/championship/hunt/loadout/huntEquipmentCatalog.js';
import {createBattlePresentationSource} from '../src/championship/app/battlePresentationSource.js';
import {originalToolbarArt} from '../src/championship/presentation/completedOriginalUi20261007.js';
import publicCare from '../assets/production/public-runtime/raising-care.v1.json' with {type:'json'};

test('bag and shop preserve all four pre-446 care drawings, independently of prize art',()=>{
  const expected=[
    ['care19/meat-0.png','57f4f8cb02bf67d696d573c3bc886e9c3a857e0b2031482119da92186650e418'],
    ['care19/protein-rest.png','b573a786ded64c0d2d2e97dfde8f47efa58ae2da664f613fa1b430ceab18d63f'],
    ['shop2/woundMedicine-rest.png','5e4afac03259ab5f70c36facec6b3cb1654aded52ba94de793c71e86997d9fab'],
    ['shop2/medicine-rest.png','6da84423031d1c26a8de930a48cef739df9b64f609a2e976f1929ca79027fad7']
  ];
  for(const [id,[file,sha]] of expected.entries()){
    const src='assets/production/original-ui-intake-20261007/items/'+file;
    assert.equal(createHash('sha256').update(readFileSync(new URL('../'+src,import.meta.url))).digest('hex'),sha);
    for(const url of ['http://127.0.0.1:8761/championship.html','https://orochi771127.github.io/championship-2026/']){
      const icon=shopItemIcon(id,url);
      assert.equal(icon.src,src);
      assert.deepEqual(icon,shopGoodsPresentation(id,url));
    }
  }
  assert.match(shopItemIcon(4)?.src,/hunt-tools-r1\/tool-04_160\.webp$/);
  assert.match(shopItemIcon(53)?.src,/hunt-cartridges-r1\/cartridge-53\.png$/);
});

test('Shop feed shares the full-quantity raising meat pixels while tools and hunt bait keep their identities',()=>{
  const field=publicCare.cells.find(cell=>cell.role==='meat'&&cell.pose===0);
  for(const url of ['http://127.0.0.1:18743/championship.html','https://orochi771127.github.io/championship-2026/']){
    const feed=shopGoodsPresentation(0,url);
    assert.equal(feed.src,field.src);assert.equal(feed.sha256,field.sha256);
    assert.equal(feed.width,field.nativeWidth);assert.equal(feed.height,field.nativeHeight);
    assert.equal(feed.itemIndex,0);assert.equal(feed.category,'TRAINING_GOODS');
    assert.match(originalToolbarArt('feed',url).src,/feed-rest\.png$/);
    assert.notEqual(originalToolbarArt('feed',url).src,feed.src);
    for(const item of HUNT_EQUIPMENT_ITEMS.filter(item=>item.equipmentClass==='ENTRAP'))
      assert.notEqual(shopGoodsPresentation(item.shopRecordIndex,url).src,feed.src,item.itemId);
  }
});

test('shop display follows original record/item permutation, including wound versus illness medicine',()=>{
  const rows=[0,1,2,3].map(shopGoodsPresentation);
  assert.deepEqual(rows.map(r=>r.itemIndex),[0,1,3,2]);
  assert.deepEqual(rows.map(r=>r.name),['飼料','蛋白質','傷藥','藥品']);
  assert.deepEqual(rows.map(r=>r.icon),['feed','protein','woundMedicine','medicine']);
  // One icon language: a shop row draws the same approved toolbar cell the rail
  // draws, in its rest pose. Asserting the exact cell is a stronger guard than
  // the atlas offset it replaces -- an offset can be right while the art is
  // from the wrong set.
  assert.deepEqual(rows.map(r=>r.backgroundPosition),['center','center','center','center']);
  assert.deepEqual(rows.map(r=>r.src),[
    'assets/production/toolbar/licensed-runtime-v1/feed-rest.png',
    'assets/production/toolbar/licensed-runtime-v1/protein-rest.png',
    'assets/production/toolbar/licensed-runtime-v1/woundMedicine-rest.png',
    'assets/production/toolbar/licensed-runtime-v1/medicine-rest.png'
  ]);
  for(const index of [4,83,-1,'0',null,1.5])assert.equal(shopGoodsPresentation(index),null);
});

test('battle identity projects the existing session species; unknown species does not become a guessed creature',()=>{
  const session={slots:[{speciesId:10},null,null,{speciesId:999},null,null]};
  const source=createBattlePresentationSource({session,step:()=>{}});
  assert.equal(source.getFrame().combatants[0].speciesId,'species-010');
  assert.equal(source.getFrame().combatants[0].displayName,'星豆芽');
  assert.equal(source.getFrame().combatants[3].speciesId,null);
  assert.equal(source.getFrame().combatants[3].displayName,null);
  assert.equal(session.slots[0].speciesId,10);
  source.dispose();
});

test('all 46 Hunt equipment variants use the same exact art as their Shop and Loadout identity',()=>{
 const local='http://127.0.0.1:18743/championship.html';
 const approved='https://orochi771127.github.io/championship-2026/';
 assert.equal(HUNT_EQUIPMENT_ITEMS.length,46);
 for(const item of HUNT_EQUIPMENT_ITEMS){
  const tool={id:item.equipmentClass,itemId:item.itemId,shopRecordIndex:item.shopRecordIndex};
  const expected=shopGoodsPresentation(item.shopRecordIndex,local);
  assert.equal(huntToolIconPresentation(tool,local)?.src,expected.src,item.itemId);
  assert.equal(huntToolIconPresentation(tool,approved)?.src,expected.src,item.itemId);
  assert.equal(huntToolIconPresentation({...tool,shopRecordIndex:item.shopRecordIndex+1},local),null);
 }
 assert.match(huntToolIconPresentation({id:'HAND'},local).src,/toolbar-point64-r1-20261009\/hand-rest\.png$/);
 assert.equal(huntToolIconPresentation({id:'ENTRAP',itemId:'unknown'},local),null);
 assert.equal(huntToolIconPresentation({id:'ROPE'},local),null);
 assert.equal(huntToolIconPresentation({id:'HAND'},'https://example.com/'),null);
});

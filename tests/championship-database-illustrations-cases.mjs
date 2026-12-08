import {APPROVED10,assertApproved20Registry as assert224} from './approved20-20261022-contract.cjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {getDatabaseIllustration,listDatabaseIllustrations,databaseIllustrationText,databaseIllustrationLinks,DATABASE_ILLUSTRATION_COPY} from '../src/championship/database/databaseIllustrations.js';
import {inspectScopedLocaleCopy} from '../scripts/check-locale-coverage.mjs';
import {DATABASE_DISPLAY_CATALOG,databaseDisplayRows} from '../src/championship/database/databaseDisplayCatalog.js';
import {projectDatabase} from '../src/championship/database/databaseRuntime.js';
import {getDatabaseSlot,listDatabaseSlots} from '../src/championship/database/databaseCatalog.js';
import {normalizeRegisteredSpecies} from '../src/championship/database/nativeBookRegistration.js';
import {getProductExtension,requirePlayableProductExtension} from '../src/championship/contracts/productSpeciesExtensions.js';
import {databaseStory,databaseVerifiedData} from '../src/championship/database/databaseStories.js';
import {databaseHeroPortrait} from '../src/championship/presentation/databaseHeroPortraits.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {makeView} from './helpers/dex-conditions-ui-fixture.mjs';
import {setLocale} from '../src/championship/text/locale.js';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const ids=[231,232,233,234,235,236,237,238,239,240,241,242];
// Owner 2026-11-03 & 2026-11-20: the nine with motion art (including B215) are playable book entries; the rest stay art-only.
const PLAYABLE=[231,232,234,235,236,237,238,239,240],artOnly=ids.filter(id=>!PLAYABLE.includes(id));
const rexmon=[243,244]; // art only, no authored story yet (tests/championship-rexmon-two-forms-cases.mjs)
const manifest=read('docs/art/production/characters/approved-six-illustrations-20261018/manifest.json');

test('gallery locale coverage recognizes only the exact complete five-language dictionary',()=>{
  const file='src/championship/database/databaseIllustrations.js';
  const checked=inspectScopedLocaleCopy(file,DATABASE_ILLUSTRATION_COPY);
  assert.deepEqual(checked.gaps,[]);assert.deepEqual(checked.keys.sort(),['label','status']);
  assert.equal(checked.covers({file,text:'未登記的新顯示文字'}),false);
  const incomplete=JSON.parse(JSON.stringify(DATABASE_ILLUSTRATION_COPY));delete incomplete.vi.status;
  assert.equal(inspectScopedLocaleCopy(file,incomplete).gaps.length,1);
  assert.equal(databaseIllustrationText('constructor'), '');
});

test('art-only entries stay masked as silhouettes in normal player view and reveal full planned detail only under fullView (Owner 2026-11-20 方案 A)',()=>{
  try{for(const locale of ['zh-Hant','en','ja','th','vi'])for(const id of artOnly){
    const masked=makeView({locale,selectedSpeciesIndex:id,registeredSpecies:[],collection:[]});
    try{
      assert.equal(masked.root.querySelector('.cm-dex-hero'),null,'no unowned hero leaked');
      assert.ok(masked.root.querySelector('.cm-dex-shadow__image'),'black silhouette shown like regular unowned species');
      assert.equal(masked.root.querySelector('.cm-dex-profile__text'),null,'story stays masked');
      assert.equal(masked.root.querySelector('.cm-dex-data'),null,'moves stay masked');
      masked.assertUnchanged();
    }finally{masked.dispose();}
    const f=makeView({locale,fullView:true,selectedSpeciesIndex:id,registeredSpecies:[],collection:[]});
    try{
      const hero=f.root.querySelector('.cm-dex-hero__image'),art=databaseHeroPortrait(id);
      assert.equal(hero.src,art.src);hero.naturalWidth=art.width;hero.naturalHeight=art.height;hero.onload();
      assert.equal(f.root.querySelector('.cm-dex-hero').dataset.art,'ready');
      assert.equal(f.root.querySelector('.cm-dex-profile__text')?.textContent,databaseStory(id,locale));
      // Planned data and links are shown in fullView; move icons are omitted so 623..636 never hijack Data Arena icons.
      assert.ok(f.root.querySelector('.cm-dex-data'),'planned data shown under fullView');
      assert.equal(f.root.querySelector('.cm-dex-move-card__icon'),null,'planned moves never render hijacked Data Arena icons');
      assert.equal(Boolean(f.root.querySelector('[data-showcase]')),false,'no previews without motion art');
      for(const selector of ['.cm-dex-conditions__toggle','input','.cm-dex-routes__target','.cm-dex-burst'])assert.equal(f.root.querySelector(selector),null);
      assert.equal(Boolean(f.root.querySelector('.cm-dex-planned')),databaseIllustrationLinks(id).length>0);
      assert.ok(f.root.textContent.includes(databaseIllustrationText('status',locale)));
      f.assertUnchanged();
    }finally{f.dispose();}
  }}finally{setLocale('zh-Hant');}
  assert.deepEqual(databaseIllustrationLinks(233).map(l=>[l.from,l.to,l.kind]),[
    [23,231,'EVOLVE'],[231,232,'EVOLVE'],[232,233,'AWAKEN'],[233,199,'AWAKEN_2'],[233,211,'AWAKEN_2']
  ]);
  assert.deepEqual(databaseIllustrationLinks(241).map(l=>[l.from,l.to,l.kind]),[
    [18,238,'EVOLVE'],[238,239,'EVOLVE'],[239,240,'EVOLVE'],[240,241,'AWAKEN'],[241,242,'AWAKEN_2']
  ]);
});

test('all 134 prior published hero selections remain exact',()=>{
  const registry={...read('src/data/championship/database-hero-portraits.public.v1.json'),entries:assert224(read('src/data/championship/database-hero-portraits.public.v1.json'))};
  const repairIds=new Set(read('docs/art/production/characters/approved-dex-repair-20261019/manifest.json').entries.map(e=>e.speciesIndex));
  const preserved={...registry,entries:registry.entries.filter(e=>e.speciesIndex<231&&![20,21,32,22,23,24,25,26,27,31,30,74,80,82,85,86,87,88,94,95].includes(e.speciesIndex)&&!repairIds.has(e.speciesIndex)&&![126,140,159,160,162,169,170,171,172,173,201,202].includes(e.speciesIndex)&&![142,143,145,149,151,155,156,158,183].includes(e.speciesIndex))};
  assert.equal(preserved.entries.length,134);
  assert.equal(sha(Buffer.from(JSON.stringify(preserved,null,2)+'\n')),'5c6491b57edad00bb1caba25398aca1a5da432be7dba25aa463ee07fe41d705b');
});

test('twelve storied encyclopedia identities, then the two Rexmon forms, are classified into confirmed stages with sequential display codes',()=>{
  assert.deepEqual(listDatabaseIllustrations().map(e=>e.speciesIndex),[...ids,...rexmon]);
  const codes=[...ids,...rexmon].map(id=>getDatabaseIllustration(id).displayCode);
  const expectedCodes=['GR39','MA65','AW52','MA66','MA67','MA68','GR40','B215','GR41','MA69','AW53','UL40','UL41','UL42'];
  assert.deepEqual(codes,expectedCodes);
  assert.equal(DATABASE_DISPLAY_CATALOG.entries.length,240);
  assert.equal(new Set(DATABASE_DISPLAY_CATALOG.entries.map(e=>e.speciesIndex)).size,240);
  assert.equal(new Set(DATABASE_DISPLAY_CATALOG.entries.map(e=>e.displayCode)).size,240);
  const book=projectDatabase(),rows=databaseDisplayRows(book,'ART');
  assert.deepEqual(rows.map(e=>e.speciesIndex),[233, 241, 242, 243, 244]);
  for(const row of rows){
    assert.equal(row.kind,'ILLUSTRATION');assert.equal(row.state,'NOT_TRACKED');assert.equal(row.viewable,false);
    assert.equal(typeof row.numberingStageIndex,'number');assert.equal(row.legacyBookOrdinal,null);assert.equal(row.instanceCount,0);
  }
  assert.ok(databaseDisplayRows(projectDatabase({fullView:true}),'ART').every(row=>row.viewable===true));
  const stageSpecies=[
    [],
    [],
    [238],
    [231,237,239],
    [232,234,235,236,240],
    [233,241],
    [242,243,244]
  ];
  for(let stage=0;stage<7;stage++){
    const stageRows=databaseDisplayRows(book,stage);
    for(const sp of stageSpecies[stage]){
      assert.ok(stageRows.some(e=>e.speciesIndex===sp),`stage ${stage} should include species ${sp}`);
    }
  }
  for(const locale of ['zh-Hant','en','ja','th','vi']){
    for(const key of ['label','status'])assert.ok(databaseIllustrationText(key,locale).length>0);
    for(const id of ids)assert.ok(databaseStory(id,locale)?.length>25,`species ${id} should have story in ${locale}`);
  }
});

test('art-only browsing cannot register, instantiate or invent gameplay/evolution data',()=>{
  assert.equal(listDatabaseSlots().length,227);
  for(const id of [...artOnly,...rexmon]){
    assert.throws(()=>getDatabaseSlot(id),/UNKNOWN_DATABASE_SLOT/);
    assert.throws(()=>normalizeRegisteredSpecies([id]));
    assert.equal(getProductExtension(id),null);assert.throws(()=>requirePlayableProductExtension(id));
    assert.equal(Boolean(databaseStory(id)),ids.includes(id));
    // Planned data is display only (Owner 2026-11-03): moves come from the data file, not the battle catalog.
    assert.ok(databaseVerifiedData(id).moves.every(m=>m.recordIndex>=596&&m.name&&m.name!=='????'));
    const book=projectDatabase({selectedSpeciesIndex:id,registeredSpecies:[id],starterSpeciesId:`species-${id}`,collection:[{speciesId:`species-${id}`,instanceId:'invalid-art-instance'}]});
    assert.equal(book.slotCount,227);assert.equal(book.regularCount,227);assert.equal(book.registeredCount,0);
    assert.equal(book.entries.length,227);assert.equal(book.selected.state,'NOT_TRACKED');assert.equal(book.selected.source,null);
    assert.deepEqual(book.selected.instances,[]);assert.deepEqual(book.selected.evolutionRoutes,[]);
  }
  assert.throws(()=>projectDatabase({selectedSpeciesIndex:245}),/UNKNOWN_DATABASE_SLOT/);
});

test('approved new boar revisions and all six hero/thumbnail pairs match public selected bytes',()=>{
  assert.deepEqual(manifest.entries.map(e=>e.speciesIndex),ids.slice(0,6));
  assert.equal(manifest.entries[1].master.sha256,'79541efce40c55a366c21116509d4dd4a8356d9a62713980170fb0b8bb55e004');
  assert.equal(manifest.entries[2].master.sha256,'8b91df854871ed98da64c0b776246209efcdadedf08da6d25c7be27a092abf59');
  const allow=read('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json');
  const input=read('docs/contracts/championship/WEB_BUILD_INPUTS.v1.json');
  for(const entry of manifest.entries){
    assert.equal(entry.approval.status,'owner_approved');assert.equal(entry.evolutionStageAssigned,false);
    const hero=databaseHeroPortrait(entry.speciesIndex);assert.equal(hero.displayCode,getDatabaseIllustration(entry.speciesIndex).displayCode);
    for(const [role,asset] of [['display',hero],['thumbnail',hero.thumbnail]]){
      const bytes=fs.readFileSync(asset.src);assert.equal(sha(bytes),asset.sha256);assert.equal(bytes.length,entry[role].bytes);
      for(const key of ['src','sha256','width','height'])assert.equal(asset[key],entry[role][key]);
      assert.equal(entry[role].alphaExactlyMatchesResizedMaster,true);
      assert.ok(Math.max(asset.width,asset.height)<=(role==='display'?768:128));
      assert.ok(allow.files.some(e=>e.path===asset.src&&e.sha256===asset.sha256));
      assert.ok(input.publicPlaytest.files.some(e=>e.path===asset.src&&e.sha256===asset.sha256));
      if(role==='thumbnail')assert.ok(bytes.includes(Buffer.from('VP8L')));
    }
  }
});

test('opening each illustration through the application preserves canonical save, RNG and branch history',async()=>{
  const save=read('qa/championship-full-qa-save.json'),key='championshipModernSave:v1',map=new Map([[key,JSON.stringify(save)]]);
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
  const app=createChampionshipStandaloneApp({storage,catalog:read('src/data/championship/catalogs/creature-species.r1.json'),cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages,now:()=>save.updatedAt});
  try{
    await app.continueGame();app.save();const stored=storage.getItem(key),raising=JSON.stringify(app.getRaisingState()),status=JSON.stringify(app.savePort.getStatus());
    app.openDatabase();
    for(const id of ids){app.selectDatabaseSpecies(id);assert.equal(app.getDatabaseFrame().selected.kind,PLAYABLE.includes(id)?'REGULAR':'ILLUSTRATION');}
    app.selectDatabaseSpecies(20);assert.equal(app.getDatabaseFrame().selected.kind,'REGULAR');
    app.selectDatabaseSpecies(null);app.leaveScreen();
    assert.equal(storage.getItem(key),stored);assert.equal(JSON.stringify(app.getRaisingState()),raising);assert.equal(JSON.stringify(app.savePort.getStatus()),status);
    assert.deepEqual([...map.keys()].filter(k=>k!=='championshipModernSave:backup:v1'),[key]); // PL-011: the save's own backup copy may sit beside it
  }finally{await app.dispose();}
});

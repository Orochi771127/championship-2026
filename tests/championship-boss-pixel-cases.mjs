import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campaignMechanic } from '../src/championship/contracts/productCampaign.js';
import { bossArtPacks, bossArtSources } from '../src/championship/presentation/dataArena/dataArenaBossArt.js';
import { preloadPbMoveParts, missingPbMoveParts } from '../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js';

test('the loading barrier decodes both Journey sheets before the first move, including a change of court', async t => {
  const before = { Image:globalThis.Image, document:globalThis.document, fetch:globalThis.fetch };
  t.after(async () => {
    await preloadPbMoveParts([]);
    for (const [key,value] of Object.entries(before)) {
      if (value===undefined) delete globalThis[key];
      else globalThis[key]=value;
    }
  });
  const requests=[];
  globalThis.document={baseURI:new URL('../',import.meta.url).href};
  globalThis.fetch=async url=>({ok:true,json:()=>JSON.parse(readFileSync(url))});
  globalThis.Image=class {
    async decode() {
      const url=new URL(this.src);
      assert.equal(readFileSync(url).toString('ascii',8,12),'WEBP');
      requests.push(url.pathname.split('/').at(-1));
    }
  };
  for(const [i,pack] of ['boss-grove','boss-tide','boss-caldera','boss-grove'].entries()) {
    const {field}=campaignMechanic(i%3+1,6);
    const ids=bossArtSources(field);
    assert.deepEqual(bossArtPacks(field),[pack,'boss-common']);
    assert.ok(missingPbMoveParts(ids).includes(pack));
    const loaded=await preloadPbMoveParts(ids);
    assert.ok(loaded.includes(pack) && loaded.includes('boss-common'));
    assert.deepEqual(missingPbMoveParts(ids),[]);
    const count=requests.length;
    await preloadPbMoveParts(ids);
    assert.equal(requests.length,count);
  }
  assert.equal(requests.filter(name=>name==='boss-common.webp').length,1);
});

test('Journey atlases retain the original grove and contain distinct addressable six-cel clips',()=>{
  for(const name of ['grove','tide','caldera','common']) {
    const root=new URL('../assets/production/data-arena/pb-pixel-parts/boss-'+name,import.meta.url);
    const png=readFileSync(new URL(root.href+'.png'));
    const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
    assert.ok(width<=2048 && height<=2048);
    const {clips,frames}=JSON.parse(readFileSync(new URL(root.href+'.json')));
    const first=name==='grove'?13:0;
    if(first) assert.deepEqual(Object.values(clips).flat().slice(0,13),Array.from({length:13},(_,i)=>i));
    for(const [key,ids] of Object.entries(clips)) {
      if(ids[0]<first) continue;
      assert.ok(new Set(ids).size>=6,key);
      for(const id of ids) {
        const [x,y,w,h,px,py]=frames[id];
        assert.ok(x>=0 && y>=0 && w>0 && h>0 && x+w<=width && y+h<=height);
        assert.ok(Number.isInteger(px) && Number.isInteger(py));
      }
    }
  }
});

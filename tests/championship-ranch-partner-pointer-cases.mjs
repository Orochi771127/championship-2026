// RANCH_PARTNER_POINTER_20261212 (Owner 2026-12-12 「好」): while no partner is in view, a key on the edge the
// nearest one walked past brings the camera to it. The camera is never moved for the player.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {partnerPointerTarget,createRanchPartnerPointer,POINTER_EDGE,POINTER_DWELL_MS,POINTER_SETTLE_MS} from '../src/championship/app/ui/ranchPartnerPointer.js';
import {uiText} from '../src/championship/text/uiText.js';
import {setLocale} from '../src/championship/text/locale.js';

const source=p=>fs.readFileSync(p,'utf8');
// A phone held upright: the field, and the band under neither the status bar nor the tool dock.
const PHONE={width:430,height:932,top:60,bottom:842};
const body=(creatureId,cx,cy)=>({creatureId,x:cx-12,y:cy-14,width:24,height:28});

test('a partner in view needs no key',()=>{
  assert.equal(partnerPointerTarget([body('a',215,450)],PHONE),null);
  assert.equal(partnerPointerTarget([body('a',20,70)],PHONE),null,'just inside the corner still counts');
  // A partner at the very end of its ranch stands half on the page: no camera move brings it further in.
  assert.equal(partnerPointerTarget([body('a',11.6,450)],PHONE),null,'half a body at the edge is seen');
  assert.equal(partnerPointerTarget([],PHONE),null,'nobody to point at');
  assert.equal(partnerPointerTarget([body('a',600,450)],{width:0,height:0}),null,'a field with no size yet');
});

test('a partner past an edge puts the key on that edge, at its height',()=>{
  // CI 2026-12-11: the hatched partner stood at x 547-696 on a 430-wide screen.
  assert.deepEqual(partnerPointerTarget([body('a',600,450)],PHONE),{creatureId:'a',side:'right',x:430-POINTER_EDGE,y:450,bodyX:600,bodyY:450});
  assert.deepEqual(partnerPointerTarget([body('a',-73,450)],PHONE),{creatureId:'a',side:'left',x:POINTER_EDGE,y:450,bodyX:-73,bodyY:450});
  const above=partnerPointerTarget([body('a',215,-40)],PHONE),below=partnerPointerTarget([body('a',215,1171)],PHONE);
  assert.equal(above.side,'up');assert.equal(above.x,215);
  assert.equal(below.side,'down');assert.equal(below.x,215);
  assert.ok(above.y<below.y);
});

test('the key keeps to the middle band, clear of the status bar, the goal line and the dock',()=>{
  for(const view of [PHONE,{width:375,height:812,top:60,bottom:722},{width:844,height:390,top:60,bottom:300},{width:1440,height:900,top:60,bottom:810}]){
    for(const [cx,cy] of [[view.width+300,-500],[view.width+300,view.height+500],[-300,5],[view.width/2,-900],[view.width/2,view.height+900]]){
      const at=partnerPointerTarget([body('a',cx,cy)],view);
      assert.ok(at.x>=POINTER_EDGE&&at.x<=view.width-POINTER_EDGE,`x ${at.x} on ${view.width}`);
      assert.ok(at.y>=view.top+POINTER_EDGE&&at.y<=view.bottom-POINTER_EDGE,`y ${at.y} on ${view.height}`);
      assert.ok(at.y>=view.height*0.24-1&&at.y<=view.height*0.62+1,`y ${at.y} keeps to the middle of ${view.height}`);
    }
  }
});

test('with several partners the key is for the nearest, and one in view is enough to need none',()=>{
  assert.equal(partnerPointerTarget([body('far',2000,450),body('near',520,450)],PHONE).creatureId,'near');
  assert.equal(partnerPointerTarget([body('far',-900,450),body('near',215,1000)],PHONE).creatureId,'near');
  assert.equal(partnerPointerTarget([body('far',2000,450),body('here',300,500)],PHONE),null);
});

// The smallest page the key needs.
function page(){
  const element=tag=>{
    const listeners=new Map(),node={tagName:tag.toUpperCase(),hidden:false,className:'',type:'',style:{},dataset:{},children:[],attributes:{},parent:null,
      setAttribute(k,v){node.attributes[k]=String(v);},getAttribute:k=>node.attributes[k]??null,
      append(...kids){for(const kid of kids){kid.parent=node;node.children.push(kid);}},
      remove(){if(node.parent)node.parent.children=node.parent.children.filter(k=>k!==node);node.parent=null;},
      addEventListener(type,fn){listeners.set(type,fn);},click(){listeners.get('click')?.({});}};
    return node;
  };
  return {createElement:element};
}
function mounted(extra={}){
  const went=[],faces=[];
  const portraits={set(slot,species){faces.push(['set',species]);return species?{species}:null;},clear(){faces.push(['clear']);}};
  const pointer=createRanchPartnerPointer({doc:page(),onGo:id=>went.push(id),portraits,readMs:0,...extra});
  return {pointer,went,faces};
}
const one=[{creatureId:'a',speciesId:'species-14'}];
const rects=map=>id=>map[id]??null;

test('the key waits out a partner that steps over the edge and back, then shows',()=>{
  const {pointer}=mounted(),away={a:body('a',600,450)};
  assert.equal(pointer.element.hidden,true);
  pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now:1000});
  assert.equal(pointer.element.hidden,true,'not at once');
  pointer.paint({residents:one,rectOf:rects({a:body('a',300,450)}),view:PHONE,now:1300});
  pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now:1400});
  pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now:1400+POINTER_DWELL_MS-1});
  assert.equal(pointer.element.hidden,true,'the wait starts again after it came back');
  pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now:1400+POINTER_DWELL_MS});
  assert.equal(pointer.element.hidden,false);
  assert.equal(pointer.element.dataset.side,'right');
  assert.equal(pointer.element.style.left,`${430-POINTER_EDGE}px`);
  assert.equal(pointer.element.style.top,'450px');
});

test('a tap asks for that partner; the key leaves the moment one is seen, and while something else owns the ranch',()=>{
  const {pointer,went}=mounted(),away={a:body('a',-200,500)};
  pointer.element.click();
  assert.deepEqual(went,[],'a hidden key asks for nothing');
  pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now:0});
  pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now:POINTER_DWELL_MS});
  assert.equal(pointer.element.hidden,false);
  pointer.element.click();
  assert.deepEqual(went,['a']);
  pointer.paint({residents:one,rectOf:rects({a:body('a',215,500)}),view:PHONE,now:POINTER_DWELL_MS+50});
  assert.equal(pointer.element.hidden,true,'seen again');
  pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now:5000});
  pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now:6000});
  assert.equal(pointer.element.hidden,false);
  pointer.paint({blocked:true,residents:one,rectOf:rects(away),view:PHONE,now:6100});
  assert.equal(pointer.element.hidden,true,'a card, a ceremony or the lesson');
  pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now:6200});
  assert.equal(pointer.element.hidden,true,'and the wait starts again afterwards');
  pointer.paint({residents:[],rectOf:rects(away),view:PHONE,now:9000});
  assert.equal(pointer.element.hidden,true,'an empty ranch');
  pointer.paint({residents:one,rectOf:rects({}),view:PHONE,now:9100});
  pointer.paint({residents:one,rectOf:rects({}),view:PHONE,now:9900});
  assert.equal(pointer.element.hidden,true,'a body the field has not drawn yet');
});

test('after a tap the key steps aside while the camera moves, and is not offered again for a partner it could not bring in',()=>{
  const {pointer,went}=mounted(),under={a:body('a',215,900)};
  pointer.paint({residents:one,rectOf:rects(under),view:PHONE,now:0});
  pointer.paint({residents:one,rectOf:rects(under),view:PHONE,now:800});
  assert.equal(pointer.element.dataset.side,'down');
  pointer.element.click();
  assert.equal(pointer.element.hidden,true,'gone under the finger');
  pointer.paint({residents:one,rectOf:rects(under),view:PHONE,now:800+POINTER_SETTLE_MS-1});
  assert.equal(pointer.element.hidden,true,'the camera is still easing over');
  // The ranch ends here: the partner is still behind the dock.
  for(const now of [2100,3000,9000])pointer.paint({residents:one,rectOf:rects(under),view:PHONE,now});
  assert.equal(pointer.element.hidden,true,'the same tap is not offered again');
  assert.deepEqual(went,['a']);
  // It walked on (or the player swiped the ranch): the key may speak again.
  const further={a:body('a',215,1100)};
  pointer.paint({residents:one,rectOf:rects(further),view:PHONE,now:9300});
  assert.equal(pointer.element.hidden,false);
  // A tap that worked leaves nothing behind.
  pointer.element.click();
  pointer.paint({residents:one,rectOf:rects({a:body('a',215,450)}),view:PHONE,now:9600});
  pointer.paint({residents:one,rectOf:rects(further),view:PHONE,now:12000});
  pointer.paint({residents:one,rectOf:rects(further),view:PHONE,now:12000+POINTER_DWELL_MS});
  assert.equal(pointer.element.hidden,false,'seen, then away again: an ordinary wait');
});

test('the key wears the partner\'s own action picture, set once and let go with the key',()=>{
  const {pointer,faces}=mounted(),away={a:body('a',600,450)};
  for(const now of [0,800,1000,1200])pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now});
  assert.deepEqual(faces.filter(f=>f[0]==='set'),[['set','species-14']],'not asked again on every read');
  assert.equal(pointer.element.dataset.face,'action');
  pointer.paint({residents:one,rectOf:rects({a:body('a',215,450)}),view:PHONE,now:1400});
  assert.deepEqual(faces.at(-1),['clear']);
  // A species with no action picture leaves the chevron alone.
  const bare=mounted({portraits:{set:()=>null,clear(){}}});
  for(const now of [0,800])bare.pointer.paint({residents:one,rectOf:rects(away),view:PHONE,now});
  assert.equal(bare.pointer.element.dataset.face,'none');
  assert.equal(bare.pointer.element.hidden,false);
});

test('a field that sits inside its frame is read through the view function, and the key is placed in the frame',()=>{
  const {pointer}=mounted();
  let asked=0;
  const view=()=>{asked++;return {...PHONE,offsetX:505,offsetY:10};};
  const away={a:body('a',600,450)};
  pointer.paint({residents:one,rectOf:rects(away),view,now:0});
  pointer.paint({residents:one,rectOf:rects(away),view,now:POINTER_DWELL_MS});
  assert.equal(pointer.element.style.left,`${430-POINTER_EDGE+505}px`);
  assert.equal(pointer.element.style.top,'460px');
  assert.equal(asked,2);
  pointer.dispose();
  assert.equal(pointer.element.hidden,true);
});

test('reads are spaced out: the ranch paints every frame, the key reads a few times a second',()=>{
  const {pointer}=mounted({readMs:200});
  let reads=0;
  const rectOf=id=>{reads++;return body(id,600,450);};
  for(let now=0;now<1000;now+=16)pointer.paint({residents:one,rectOf,view:PHONE,now});
  assert.ok(reads>=4&&reads<=6,`${reads} reads in a second`);
});

test('the ranch mounts the key in the field frame, and the label is in five languages',()=>{
  const view=source('src/championship/app/raisingHomeP1RView.js');
  assert.match(view,/if \(partnerPointer\) fieldFrame\.append\(partnerPointer\.element\);/);
  assert.match(view,/partnerPointer\?\.paint\(\{ blocked: busy,/,'the same "something owns the ranch" rule as the glance pill');
  assert.match(source('src/championship/app/main.js'),/mountPartnerPointer: createRanchPartnerPointer,/,'the page hands the key to the ranch');
  assert.match(view,/onGo: \(creatureId\) => \{ field\.focusResident\?\.\(creatureId, \{ reducedMotion: reducedMotion\(\), center: true \}\); \}/);
  assert.match(view,/partnerPointer\?\.dispose\(\);/);
  const css=source('src/championship/app/intRh2Styles.css');
  assert.match(css,/\.int-rh2-find\[hidden\],\s*\.int-rh2-root\[data-selection="selected"\] \.int-rh2-find \{ display: none; \}/);
  assert.match(css,/:root\[data-motion="reduced"\] \.int-rh2-find \{ animation: none; \}/);
  const said={};
  for(const locale of ['zh-Hant','en','ja','th','vi']){setLocale(locale);said[locale]=uiText('RANCH_FIND_PARTNER');}
  setLocale('zh-Hant');
  assert.equal(said['zh-Hant'],'找拍檔');
  assert.equal(new Set(Object.values(said)).size,5,JSON.stringify(said));
  for(const text of Object.values(said))assert.notEqual(text,'RANCH_FIND_PARTNER');
});

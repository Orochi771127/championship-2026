import test from 'node:test';
import assert from 'node:assert/strict';
import {createHuntFieldView} from '../src/championship/app/vs2Screens.js';

class Element {
  constructor(tag) {
    this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.listeners={};
    this.className='';this.style={setProperty(){},removeProperty(){}};
    this.classList={add:name=>{this.className+=' '+name;}};
  }
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(k,v){this.attributes[k]=String(v);}
  getAttribute(k){return this.attributes[k]??null;}
  removeAttribute(k){delete this.attributes[k];}
  addEventListener(k,fn){this.listeners[k]=fn;}
  remove(){}
}
const descendants=root=>[root,...root.children.flatMap(descendants)];

test('a return refused during capture keeps the live asset scope; an accepted return keeps it until the view goes',async t=>{
  const previous=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag)};
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  const root=new Element('main');
  let screen='HUNT_FIELD',canExit=false,signal,disposals=0;
  const source={getFrame:()=>({screen,huntField:{hud:{exitAvailable:true},toolbar:{slots:[],mode:{value:2},assetFamily:{value:'HUNT'}}}}),
    intents:{exitHunt(){if(canExit)screen='HUNT_RESULT';return source.getFrame();}}};
  const view=await createHuntFieldView({root,source,mountField:async options=>{
    signal=options.signal;
    return {render(){},dispose(){disposals++;}};
  }});
  const exit=descendants(root).find(n=>n.className.includes('cm-vs2-hud__exit'));
  exit.listeners.click();
  assert.equal(screen,'HUNT_FIELD');
  assert.equal(signal.aborted,false,'refused exit must not dispose textures used by capture animation');
  canExit=true;exit.listeners.click();
  // The mounted field still draws under the hunt end gate (2026-11-17): releasing its textures
  // here made Pixi throw on every gate frame and stopped the shared ticker. The router's
  // dispose of this view aborts and tears the scene down together.
  assert.equal(screen,'HUNT_RESULT');assert.equal(signal.aborted,false,'the live scene keeps its textures under the end gate');
  view.dispose();assert.equal(signal.aborted,true);assert.equal(disposals,1);
});

test('accepted return during loading releases the mount queue and disposes a late scene once',async t=>{
  const previous=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag)};
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  const root=new Element('main');let screen='HUNT_FIELD',signal,resolve,disposals=0;
  const source={getFrame:()=>({screen,huntField:{hud:{exitAvailable:true},toolbar:{slots:[],mode:{value:2},assetFamily:{value:'HUNT'}}}}),
    intents:{exitHunt(){screen='RAISING_HOME';}}};
  const mounting=createHuntFieldView({root,source,mountField:options=>{
    signal=options.signal;return new Promise(r=>{resolve=r;});
  }});
  await Promise.resolve();
  descendants(root).find(n=>n.className.includes('cm-vs2-hud__exit')).listeners.click();
  assert.equal(signal.aborted,true);assert.equal(screen,'RAISING_HOME');
  const view=await mounting;assert.equal(view.isPlayable,false);
  resolve({render(){},dispose(){disposals++;}});await new Promise(r=>setImmediate(r));
  assert.equal(disposals,1);view.dispose();assert.equal(disposals,1);
});

test('the loading line names the link to the field and never a size, a percentage or a finished download',async t=>{
  // Owner 2026-12-24: a finished download goes straight in, so nothing says it finished; a tip runs under the bar.
  const previous=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag)};
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  const root=new Element('main');let progress,resolve;
  const source={getFrame:()=>({screen:'HUNT_FIELD',huntField:{hud:{exitAvailable:true},toolbar:{slots:[],mode:{value:2},assetFamily:{value:'HUNT'}}}}),intents:{exitHunt(){}}};
  const mounting=createHuntFieldView({root,source,mountField:options=>{progress=options.onProgress;return new Promise(r=>{resolve=r;});}});
  await Promise.resolve();
  const part=name=>descendants(root).find(n=>n.className.split(' ').includes(name));
  const line=part('cm-vs2-field__loading-text'),bar=part('cm-vs2-field__progress');
  assert.ok(part('cm-load-tip').textContent.length>0);
  for(const [loaded,total,now] of [[50,100,'50'],[100,100,'99'],[120,200,'60']]){
    progress({loaded,total});
    assert.equal(line.textContent,'正在與狩獵場連線…');
    assert.equal(bar.getAttribute('aria-valuenow'),now);
  }
  assert.equal(part('cm-vs2-field__loading-bytes'),undefined);assert.equal(part('cm-vs2-field__loading-note'),undefined);
  resolve({render(){},dispose(){}});(await mounting).dispose();
});

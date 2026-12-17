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

test('with every byte here the loading line says the field is being set up, and the slow note stops blaming the network',async t=>{
  // Owner's phone 2026-12-16: 8.6 / 8.6 MB on screen, yet "90%" and 網路較慢.
  const previous=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag)};
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  const root=new Element('main');let progress,resolve;
  const source={getFrame:()=>({screen:'HUNT_FIELD',huntField:{hud:{exitAvailable:true},toolbar:{slots:[],mode:{value:2},assetFamily:{value:'HUNT'}}}}),intents:{exitHunt(){}}};
  const mounting=createHuntFieldView({root,source,slowNoticeMs:5,mountField:options=>{progress=options.onProgress;return new Promise(r=>{resolve=r;});}});
  await Promise.resolve();
  const part=name=>descendants(root).find(n=>n.className.split(' ').includes(name));
  const line=part('cm-vs2-field__loading-text'),note=part('cm-vs2-field__loading-note');
  progress({loaded:50,total:100});
  assert.equal(line.textContent,'正在下載狩獵場 50%');
  await new Promise(r=>setTimeout(r,25));
  assert.equal(note.hidden,false);assert.equal(note.textContent,'網路較慢，仍在下載中；也可以先返回牧場。');
  progress({loaded:100,total:100});
  assert.equal(line.textContent,'下載完成，正在佈置狩獵場…');
  assert.equal(note.textContent,'下載好了，場地佈置中；也可以先返回牧場。');
  // A later file raises the total: it is a download again.
  progress({loaded:120,total:200});
  assert.equal(line.textContent,'正在下載狩獵場 60%');
  assert.equal(note.textContent,'網路較慢，仍在下載中；也可以先返回牧場。');
  resolve({render(){},dispose(){}});(await mounting).dispose();
});

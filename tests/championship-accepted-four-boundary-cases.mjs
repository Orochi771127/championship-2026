import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
const root='docs/reports/accepted-four-only-20261102',read=p=>JSON.parse(fs.readFileSync(p,'utf8')),hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const before=read(`${root}/BEFORE_SELECTION.json`),after=(s=>({...s,characters:s.characters.filter(x=>x.artStyle!=='chibi-pixel-v1'||x.detail).map(x=>x.artStyle==='chibi-pixel-v1'?x.detail:x)}))(read('src/data/championship/reviewed-animation-selection.v1.json')),allow=read(`${root}/EVENT_PATH_ALLOWLIST.json`),roles=['GR03','GR14','GR15','GR16'];
const aw23Release=read('docs/reports/aw-ul-release-20261102/AW23_SELECTION.json');
const ul14Release=read('docs/reports/aw-ul-release-20261102/UL14_SELECTION.json');
const aw12Release=read('docs/reports/aw12-release-20261110/SELECTION.json');
const aw32Release=read('docs/reports/aw32-release-20261110/SELECTION.json');
const aw14Release=read('docs/reports/aw14-release-20261110/SELECTION.json');
// Two-set intake 2026-11-12: each pinned entry replaces or adds exactly one role (AW23 moves to its two-set release).
const twoSetReleases=read('docs/reports/two-set-intake-20261112/SELECTION.json');
const aw02Release=read('docs/reports/aw02-release-20261110/SELECTION.json');
const b215Release=read('docs/reports/b215-release-20261120/SELECTION.json');
const releases={AW02:aw02Release,AW14:aw14Release,AW23:aw23Release,UL14:ul14Release,AW12:aw12Release,AW32:aw32Release,B215:b215Release,...twoSetReleases};
// Owner 2026-11-03 「Fix now with existing art」: a role may leave the baseline only through its named patch, whose
// recorded parents are exactly the baseline entry; only the clips it lists change, from frames the role already has.
const PATCH_FILE='animation.web-patch-20261103.json';
const patchOf=entry=>entry?.authoringPath?.endsWith('/'+PATCH_FILE)?read(entry.authoringPath).patch20261103:null;
// 2026-11-04 new-art patches (dot's Arena KO for the eight originals, MA23/MA31/MA51 weak moves): the same parent
// rule; they add their own new frames and clips, which the role tests in championship-weak-walk-pose-cases cover.
// A later patch may sit on an earlier one (MA66: KO, then the four-slot weak cycle); its parents are followed back to
// the first patch, whose parents must be the baseline entry.
const NEW_ART=/\/animation\.web-(ko|weak)-20261104b?\.json$/;
const newArtPatchOf=entry=>{
 if(!NEW_ART.test(entry?.authoringPath??''))return null;
 let path=entry.authoringPath;
 for(;;){const d=read(path),p=d.patch20261104Weak??d.patch20261104KO,parent=path.replace(/[^/]+$/,p.parentAuthoring.path);
  if(!NEW_ART.test(parent))return p;path=parent;}
};
// 2026-11-12 ranch moonwalk fix: these General sets are drawn facing right, so the selection mirrors them.
// generalMirror is the only field allowed to differ from the pinned entry.
const FACING_FIX={GR26:true,GR28:true,GR29:true,MA57:true,MA64:true};
// 2026-12-03 IP hygiene rename: displayName metadata updated to match new public species names while keeping
// historical dated report snapshots immutable.
const IP_NAME_HYGIENE_RENAME={
 GR40:{from:'星核豆獸',to:'豆星仔'},
 UL42:{from:'雷克斯獸・戰鬥型態',to:'雷克霸・認真模式'}
};
// 2026-11-26: GR01-41 rows point at the chibi-pixel set; each keeps the row it replaced as `detail`, which is what this
// boundary pinned (`after` above is read that way too). GR04/GR13/GR32 had no reviewed row before and are new.
const legacyRows=selection=>({...selection,characters:selection.characters.filter(x=>x.artStyle!=='chibi-pixel-v1'||x.detail).map(x=>x.artStyle==='chibi-pixel-v1'?x.detail:x)});
function validateSelection(selection){selection=legacyRows(selection);selection={...selection,characters:selection.characters.map(x=>{let cur=x;if(cur.displayCode in FACING_FIX){assert.equal(cur.generalMirror,FACING_FIX[cur.displayCode],cur.displayCode+' facing fix');const {generalMirror,...rest}=cur;cur=rest;}if(cur.displayCode in IP_NAME_HYGIENE_RENAME){const rename=IP_NAME_HYGIENE_RENAME[cur.displayCode];assert.equal(cur.displayName,rename.to,cur.displayCode+' IP hygiene rename');cur={...cur,displayName:rename.from};}return cur;})};return validateSelectionPinned(selection);}
function validateSelectionPinned(selection){assert.deepEqual(selection.characters.filter(x=>!releases[x.displayCode]).map(x=>x.displayCode),before.characters.filter(x=>!releases[x.displayCode]).map(x=>x.displayCode));for(const [code,pin] of Object.entries(releases)){assert.equal(selection.characters.filter(x=>x.displayCode===code).length,1);assert.deepEqual(selection.characters.find(x=>x.displayCode===code),pin);}for(const e of before.characters){const q=selection.characters.find(x=>x.displayCode===e.displayCode),patch=patchOf(q);if(releases[e.displayCode])assert.deepEqual(q,releases[e.displayCode]);else if(patch){const {sha256,authoringPath,authoringSha256,frameCount,clipCount,...rest}=q,{sha256:s,authoringPath:a,authoringSha256:as,frameCount:f,clipCount:c,...was}=e;assert.deepEqual(rest,was,e.displayCode);assert.equal(patch.pixelsChanged,false);if(roles.includes(e.displayCode)){const v4=allow.paths.find(p=>p.path.includes('/'+e.displayCode+'/animation.web-v4'));assert.equal(patch.parentAuthoring.path,v4.path.split('/').pop());assert.equal(patch.parentAuthoring.sha256,v4.sha256);}else{assert.equal(patch.parentPublicSha256,e.sha256,e.displayCode);assert.equal(patch.parentAuthoring.sha256,e.authoringSha256,e.displayCode);}}else if(newArtPatchOf(q)){const na=newArtPatchOf(q),{sha256,authoringPath,authoringSha256,frameCount,clipCount,...rest}=q,{sha256:s,authoringPath:a,authoringSha256:as,frameCount:f,clipCount:c,...was}=e;assert.deepEqual(rest,was,e.displayCode);assert.equal(na.parentPublicSha256,e.sha256,e.displayCode);assert.equal(na.parentAuthoring.sha256,e.authoringSha256,e.displayCode);assert.ok(frameCount>=f,e.displayCode);}else if(!roles.includes(e.displayCode))assert.deepEqual(q,e,e.displayCode);else assert.equal(q.authoringPath,allow.paths.find(p=>p.path.includes('/'+e.displayCode+'/animation.web-v4')).path);}}
// 2026-11-18 Growth Data Arena fill: its added clips/frames (ids with -af:/-af-) are pinned by the two-set release entry, not by the accepted scope.
const withoutFill=p=>({...p,frames:p.frames.filter(f=>!/-af-/.test(f.id)),clips:p.clips.filter(c=>!/-af:/.test(String(c.id)))});
function validateRole(code,full){const p=withoutFill(full),base=read(`docs/reports/accepted-four-only-20261102/baseline/${code}.public.json`),scoped=allow.events.filter(x=>x.role===code),scopedIds=new Set(scoped.map(x=>x.clipId)),removed=new Set(allow.replacedOriginalClipIds[code]);const patched=new Set(patchOf(after.characters.find(x=>x.displayCode===code))?.replacedClips??[]);const expectedIds=new Set([...base.clips.filter(c=>!removed.has(c.id)).map(c=>c.id),...scopedIds]);assert.deepEqual(new Set(p.clips.map(c=>c.id)),expectedIds);for(const c of base.clips)if(!removed.has(c.id)&&!patched.has(c.id))assert.deepEqual(p.clips.find(x=>x.id===c.id),c,c.id);for(const id of patched)assert.ok(p.clips.find(x=>x.id===id).frames.every(f=>p.frames.some(x=>x.id===f.assetId)),id);for(const f of base.frames)assert.deepEqual(p.frames.find(x=>x.id===f.id),f,f.id);for(const c of scoped){const q=p.clips.find(x=>x.id===c.clipId);assert.deepEqual(q.frames,c.frames);assert.equal(q.mode,c.mode);assert.equal(q.action,c.action);assert.equal(q.direction,c.direction);}const baseFrames=new Set(base.frames.map(f=>f.id));for(const f of p.frames)if(!baseFrames.has(f.id))assert.ok(f.id.startsWith('accepted20261101_'+code+'_'));assert.equal(p.frames.length-base.frames.length,['GR03','GR16'].includes(code)?24:2);}
test('four accepted scopes remain exact alongside separately pinned AW23 and species196 releases',()=>{validateSelection(after);for(const code of roles){const e=after.characters.find(x=>x.displayCode===code);validateRole(code,read(e.path));}for(const p of allow.paths){// 2026-11-18 Growth Data Arena fill: the role now selects a new local manifest (the hosted public-v1 stays byte-identical),
 // so the old file is checked as it was before the move.
 const code=(p.path.match(/\/(GR\d\d)\//)??[])[1],moved=after.characters.find(x=>x.displayCode===code&&x.path!==p.path&&/\/animation\.public-v1\.json$/.test(p.path));const e=after.characters.find(x=>x.path===p.path)??(moved?{...moved,path:p.path,sha256:hash(p.path)}:undefined),patch=patchOf(e);if(patch&&hash(p.path)===e.sha256)assert.equal(patch.parentPublicSha256,p.sha256,p.path);else assert.equal(hash(p.path),p.sha256);}assert.equal(allow.events.length,20);assert.equal(allow.events.reduce((n,c)=>n+c.frames.length,0),72);});
test('release boundary rejects a changed mammoth hash or unreviewed additional role',()=>{const bad=structuredClone(after);bad.characters.find(x=>x.displayCode==='UL14').sha256='candidate';assert.throws(()=>validateSelection(bad));const extra=structuredClone(after);extra.characters.push({...ul14Release,displayCode:'UL13',speciesId:'species-216'});assert.throws(()=>validateSelection(extra));});
test('boundary rejects candidate-role selection, new candidate frames, and an extra GR14 gait mutation',()=>{const bad=structuredClone(after);bad.characters.find(x=>x.displayCode==='GR11').sha256='candidate';assert.throws(()=>validateSelection(bad));const e=after.characters.find(x=>x.displayCode==='GR14'),p=read(e.path),badFrame=structuredClone(p);badFrame.frames.push({...p.frames[0],id:'slice8_GR14_G015'});assert.throws(()=>validateRole('GR14',badFrame));const badClip=structuredClone(p),c=badClip.clips.find(x=>!allow.events.some(e=>e.role==='GR14'&&e.clipId===x.id));c.frames[0].durationMs+=1;assert.throws(()=>validateRole('GR14',badClip));});

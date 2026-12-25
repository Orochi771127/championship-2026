import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {setLocale} from '../src/championship/text/locale.js';
import {aiChanStoryText,fillAiChanText} from '../src/championship/text/aiChanStoryText.js';
import {getOpeningBrandTerms,PENDING_TERMS_REGISTRY} from '../src/championship/text/brandTerms.js';
import {uiText} from '../src/championship/text/uiText.js';
import {speciesName,starterName} from '../src/championship/text/zhHant.js';

test('shared tutorial, battle, database and error labels use neutral partner terms in five languages',()=>{
 const labels=['選擇參賽拍檔','選擇參賽拍檔（1 至 3 隻）','參賽拍檔',
   '目前沒有符合這場比賽條件的拍檔。','將自己培育的拍檔分成兩隊，每隊最多 3 隻。',
   '練習對戰需要至少兩隻可以參賽的拍檔。','選擇最多 3 隻自己的拍檔，產生可以分享給朋友的密碼。密碼保存的是現在的狀態。',
   '目前沒有可以密碼化的拍檔。','選擇本輪參賽拍檔；確認後抽出對手。','目前沒有可以參賽的拍檔。',
   '拍檔圖鑑','尚未登錄這隻拍檔。','這隻拍檔的名字無法更改。',
   '拍檔名稱會跟著顯示語言改變；你自己取的名字不會被翻譯。',
   '同一隻拍檔只能加入一隊。','通訊碼內含不能參戰的拍檔。','請選擇 1 至 3 隻拍檔。',
   '請選擇 1 至 {limit} 隻符合條件的拍檔。','選擇的拍檔已不在目前名冊。'];
 try{for(const locale of ['zh-Hant','zh-Hans','en','ja','th','vi']){
   setLocale(locale);
   for(const label of labels){const rendered=uiText(label,{limit:3});assert.ok(rendered.length>0);assert.doesNotMatch(rendered,/數碼獸|数码兽|Digimon|デジモン|ดิจิมอน/i,locale+': '+label);}
   assert.doesNotMatch(speciesName(-1),/數碼獸|数码兽|Digimon|デジモン|ดิจิมอน/i);
 }}finally{setLocale('zh-Hant');}
});

test('neutral authored labels never replace terms inside player nicknames or fallback parameters',()=>{
 const nickname='數碼獸小寶 Digimon デジモン';
 try{for(const locale of ['zh-Hant','zh-Hans','en','ja','th','vi']){
   setLocale(locale);assert.equal(starterName(nickname),nickname);
   assert.equal(uiText('{name}',{name:nickname}),nickname);
   assert.equal(speciesName(-1,nickname),nickname);
 }}finally{setLocale('zh-Hant');}
});
// Owner 2026-12-25: the walk home, a video call from Ai-chan (her slipped 「歡迎回來」 is paid off later), the world
// that people's photos and wishes became, and the box of eggs. The answer to the tap is still "your signal".
for(const [locale,signal,four,welcome,world,name]of [
 ['zh-Hant','你們的暗號','四年才一次','歡迎回來','這個世界','愛醬'],['zh-Hans','你们的暗号','四年才一次','欢迎回来','这个世界','爱酱'],
 ['en','secret signal','Once every four years','Welcome back','this world','Ai-chan'],
 ['ja','ふたりの合図','四年に一度','おかえりなさい','この世界','アイちゃん'],
 ['th','รหัสลับของทั้งคู่','สี่ปีถึงจะมีสักครั้ง','ยินดีต้อนรับกลับมา','โลกใบนี้','ไอจัง'],
 ['vi','ám hiệu của hai bạn','bốn năm mới có một lần','Mừng bạn trở lại','thế giới này','Ai-chan']])test(locale+' New Game story keeps the signal, the call and the world made of photos and wishes',()=>{
 try{
  setLocale(locale);const chapter=openingPrologueChapter(),copy=aiChanStoryText();
  const pages=[...chapter.beats.map(beat=>resolveOpeningStoryText(beat.text)).filter(Boolean),...Object.values(copy.live)];
  assert.ok(pages.every(page=>page.trim().length>0&&page.split('\n').length<=(locale.startsWith('zh')?2:4)));
  const all=pages.join('\n');
  for(const phrase of [signal,four,welcome,world,name])assert.ok(all.includes(phrase),locale+' '+phrase);
  assert.ok(!/數碼獸|數碼寶貝|Digimon|デジモン|ดิจิมอน|愛將|澄音/i.test(all));
  assert.ok(!/心輝|心辉|黑鐵|黑铁|Lumen|Black Iron|黒鉄|ลูเมน|Tâm Huy/.test(all),locale+' factions wait for part one');
  for(const choice of chapter.beats.flatMap(beat=>beat.choices))assert.ok(resolveOpeningStoryText(choice.label).length>0);
  // A name is the player's own: it goes in as typed, whatever it says.
  assert.ok(fillAiChanText(copy.live.signed,{tamer:'數碼獸小蛋'}).includes('數碼獸小蛋'));
 }finally{setLocale('zh-Hant');}
});
import {openingPrologueChapter,resolveOpeningStoryText} from '../src/championship/app/openingStoryPresentation.js';
test('the shared terms fall back to Traditional Chinese, and an unknown language is refused',()=>{
 assert.equal(setLocale('unsupported'),false);assert.equal(getOpeningBrandTerms('unsupported').egg,'培育蛋');
});
test('the zh-Hant story says what the Owner asked for, and nothing it ruled out',()=>{
 setLocale('zh-Hant');
 const pages=Object.fromEntries(openingPrologueChapter().beats.map(beat=>[beat.id,resolveOpeningStoryText(beat.text)])),all=Object.values(pages).join('\n');
 // Owner 2026-12-25, word for word.
 assert.equal(pages['river-wish'],'我也好想要有拍檔，\n可以一起參加比賽喔！');
 assert.equal(pages['poster-forgot'],'啊！\n我忘記看那場比賽了！');
 assert.equal(aiChanStoryText('zh-Hant').poster.title,'拍檔錦標賽');
 assert.doesNotMatch(all,/我也好想參加/);
 // Owner 2026-12-19: 「直接說啊，那是他們的暗號就好了」. The taps are heard and drawn; nobody explains them.
 assert.equal(aiChanStoryText('zh-Hant').live.answered,'牠回你了耶！\n這就是你們的暗號囉。');
 assert.doesNotMatch(all,/找到了|意思是|代表/);
 // Owner 2026-12-18: Ai-chan calls by phone, so there is no door.
 assert.doesNotMatch(all,/門/);
 // Owner 2026-12-19: the photos and wishes gather into a WORLD; they do not grow into partners.
 assert.match(pages['world-gather'],/照片和心願.*\n.*變成了這個世界/);assert.match(pages['world-home'],/拍檔.*住在這裡/);
 assert.doesNotMatch(all,/長成拍檔|變成拍檔/);
});

test('every film and picture of the prologue is in its art manifest, byte for byte and at the size the page reserves',async()=>{
 const {createHash}=await import('node:crypto');
 const {OPENING_STORY_PICTURES,OPENING_FILM_CLIPS,OPENING_FILM_STILLS,openingFilmSrc,openingStillSrc}=await import('../src/championship/app/openingStoryScript.js');
 const manifest=JSON.parse(fs.readFileSync('assets/production/opening/new-prologue-r1-20261225/manifest.json','utf8'));
 const files=new Map(manifest.files.map(file=>[file.src,file])),local=src=>src.replace(/^\.\//,'');
 const film={portrait:[1080,1920],landscape:[1920,1080]},used=[...Object.values(OPENING_STORY_PICTURES)];
 for(const shape of ['portrait','landscape']){const [width,height]=film[shape];
  for(const name of OPENING_FILM_STILLS)used.push({src:openingStillSrc(name,shape),width,height});
  for(const [clip,{forms}] of Object.entries(OPENING_FILM_CLIPS))for(const form of forms?['cat','catgirl']:['cat'])used.push({src:openingFilmSrc(clip,shape,form),width,height,film:true});
 }
 assert.deepEqual(used.map(picture=>local(picture.src)).sort(),[...files.keys()].sort(),'nothing missing, nothing left over');
 for(const picture of used){const file=files.get(local(picture.src)),bytes=fs.readFileSync(file.src);
  assert.equal(bytes.length,file.bytes,file.src);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,file.src);
  assert.deepEqual([picture.width,picture.height],[file.width,file.height],file.src);
  if(picture.film){
   // A phone line and the host's 25 MiB limit; playable before the whole file is there; silent.
   assert.ok(bytes.length<13*1024*1024,file.src+' '+bytes.length);assert.equal(bytes.subarray(4,8).toString(),'ftyp');
   assert.ok(bytes.indexOf('moov')<bytes.indexOf('mdat'),file.src+' starts at once');assert.equal(bytes.subarray(0,bytes.indexOf('mdat')).indexOf('soun'),-1,file.src+' is silent');
   assert.ok(file.seconds>0);
  }else{assert.equal(bytes.subarray(8,12).toString(),'WEBP',file.src);assert.ok(bytes.length<460*1024,file.src);}
 }
});

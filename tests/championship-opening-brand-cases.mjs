import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {setLocale} from '../src/championship/text/locale.js';
import {openingStoryText} from '../src/championship/text/openingStoryText.js';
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
// Owner 2026-12-18/19: somebody else's match, a video call from Ai-chan (her slipped 「歡迎回來」 is paid off in
// part three), the world that people's photos and wishes became, and the eggs waiting in it.
for(const [locale,signal,four,welcome,world,name]of [
 ['zh-Hant','他們的暗號','四年才一次','歡迎回來','這個世界','愛醬'],['zh-Hans','他们的暗号','四年才一次','欢迎回来','这个世界','爱酱'],
 ['en','secret signal','Once every four years','Welcome back','this world','Ai-chan'],
 ['ja','ふたりの合図','四年に一度','おかえりなさい','この世界','アイちゃん'],
 ['th','รหัสลับของทั้งคู่','สี่ปีถึงจะมีสักครั้ง','ยินดีต้อนรับกลับมา','โลกใบนี้','ไอจัง'],
 ['vi','ám hiệu của họ','bốn năm mới có một lần','Mừng bạn trở lại','thế giới này','Ai-chan']])test(locale+' New Game story keeps the signal, the call and the world made of photos and wishes',()=>{
 try{
  setLocale(locale);const chapter=openingPrologueChapter(),pages=chapter.beats.map(beat=>resolveOpeningStoryText(beat.text));
  assert.ok(pages.every(page=>typeof page==='string'&&page.trim().length>0&&page.split('\n').length<=(locale.startsWith('zh')?2:4)));
  const all=pages.join('\n');
  for(const phrase of [signal,four,welcome,world,name])assert.ok(all.includes(phrase),locale+' '+phrase);
  assert.ok(!/數碼獸|數碼寶貝|Digimon|デジモン|ดิจิมอน|愛將|澄音/i.test(all));
  assert.ok(!/心輝|心辉|黑鐵|黑铁|Lumen|Black Iron|黒鉄|ลูเมน|Tâm Huy/.test(all),locale+' factions wait for part one');
  for(const choice of chapter.beats.flatMap(beat=>beat.choices))assert.ok(resolveOpeningStoryText(choice.label).length>0);
 }finally{setLocale('zh-Hant');}
});
import {openingPrologueChapter,resolveOpeningStoryText} from '../src/championship/app/openingStoryPresentation.js';
test('five-language opening gift letters and egg naming use central terms without rewriting player input',()=>{
 const tamer='從現在起，你也是拍檔馴獸師了。\n與夥伴一起，朝冠軍賽優勝邁進吧！\n贈禮應該就快送到了。',egg='這顆培育蛋送給你。\n請替牠取個名字。';
 try{for(const locale of ['zh-Hant','zh-Hans','en','ja','th','vi']){
  setLocale(locale);const letters=[openingStoryText(tamer),openingStoryText(egg),openingStoryText('請替培育蛋取名字')];
  assert.ok(letters.every(text=>text&&![tamer,egg].includes(text)),locale);assert.ok(letters[0].includes('{tamer}'),locale+' greets the player by name');
  assert.ok(letters.every(t=>! /數碼獸|數碼蛋|Digimon|Digi[- ]?Egg|デジモン|デジタマ|ดิจิมอน/i.test(t)));
  assert.equal(openingStoryText('數碼獸小蛋'),'數碼獸小蛋');
 }
 setLocale('zh-Hant');assert.equal(setLocale('unsupported'),false);
 assert.equal(openingStoryText(tamer),'{tamer}，歡迎加入！\n協會要送你一顆蛋，自己挑吧。');
 assert.equal(openingStoryText('請替培育蛋取名字'),'這就是你們的暗號囉。\n要叫牠什麼名字？');
 assert.equal(getOpeningBrandTerms('unsupported').egg,'培育蛋');
 }finally{setLocale('zh-Hant');}
});
test('the zh-Hant story says what the Owner asked for, and nothing it ruled out',()=>{
 setLocale('zh-Hant');
 const pages=Object.fromEntries(openingPrologueChapter().beats.map(beat=>[beat.id,resolveOpeningStoryText(beat.text)])),all=Object.values(pages).join('\n');
 // Owner 2026-12-19: 「直接說啊，那是他們的暗號就好了」. The taps are heard and drawn; nobody explains them.
 assert.equal(pages['replay-tap'],'啊！那是他們的暗號！');
 assert.doesNotMatch(all,/找到了|意思是|代表/);
 // Owner 2026-12-18: Ai-chan calls by phone, so there is no door; the creature in the replay is not the player's partner.
 assert.doesNotMatch(all,/門/);
 for(const [id,page] of Object.entries(pages))if(id.startsWith('replay'))assert.doesNotMatch(page,/你/,id);
 // Owner 2026-12-19: the photos and wishes gather into a WORLD; they do not grow into partners.
 assert.match(pages['world-gather'],/照片.*\n.*願望/);assert.match(pages['world-born'],/變成了這個世界/);assert.match(pages['world-egg'],/蛋.*\n.*拍檔/);
 assert.doesNotMatch(all,/長成拍檔|變成拍檔/);
});

test('every opening picture is in its art manifest, byte for byte and at the size the page reserves',async()=>{
 const {createHash}=await import('node:crypto');
 const {OPENING_STORY_PICTURES,OPENING_STORY_PHOTOS}=await import('../src/championship/app/openingStoryScript.js');
 const manifest=JSON.parse(fs.readFileSync('assets/production/opening/match-replay-r1-20261219/manifest.json','utf8'));
 const files=new Map(manifest.files.map(file=>[file.src,file])),local=src=>src.replace(/^\.\//,'');
 const used=[...Object.values(OPENING_STORY_PICTURES),...Object.values(OPENING_STORY_PHOTOS).map(src=>({src}))];
 assert.deepEqual(used.map(picture=>local(picture.src)).sort(),[...files.keys()].sort(),'nothing missing, nothing left over');
 for(const picture of used){const file=files.get(local(picture.src)),bytes=fs.readFileSync(file.src);
  assert.equal(bytes.length,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);
  if(picture.width)assert.deepEqual([picture.width,picture.height],[file.width,file.height],file.src);
 }
});

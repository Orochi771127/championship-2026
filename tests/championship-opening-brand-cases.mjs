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
// Owner 2026-11-02: the New Game story is the Ai-chan layered v3 film. Owner 2026-12-18 「可以重寫開場」:
// the pages follow one distress call: the drifting question, the knock, Ai-chan's slipped 「歡迎回來」
// (part three pays it off), the four-yearly tournament. The factions are left to part one.
for(const [locale,four,call,knock,welcome,name]of [
 ['zh-Hant','四年一次','外面有人嗎','叩、叩','歡迎回來','愛醬'],['zh-Hans','四年一次','外面有人吗','叩、叩','欢迎回来','爱酱'],
 ['en','once every four years','Is anyone out there?','Knock, knock','Welcome back','Ai-chan'],
 ['ja','四年に一度','だれか、いますか','コン、コン','おかえりなさい','アイちゃん'],
 ['th','ทุกสี่ปี','มีใครอยู่ข้างนอกไหม','ก๊อก ก๊อก','ยินดีต้อนรับกลับมา','ไอจัง'],
 ['vi','bốn năm một lần','Có ai ngoài đó không','Cốc, cốc','Mừng bạn trở về','Ai-chan']])test(locale+' New Game story keeps the distress call, the knock and Ai-chan\'s name',()=>{
 try{
  setLocale(locale);const chapter=openingPrologueChapter(),pages=chapter.beats.map(beat=>resolveOpeningStoryText(beat.text));
  assert.ok(pages.every(page=>typeof page==='string'&&page.trim().length>0));
  const all=pages.join('\n');
  for(const phrase of [four,call,knock,welcome,name])assert.ok(all.includes(phrase),locale+' '+phrase);
  assert.ok(!/數碼獸|數碼寶貝|Digimon|デジモン|ดิจิมอน|愛將|澄音/i.test(all));
  assert.ok(!/心輝|心辉|黑鐵|黑铁|Lumen|Black Iron|黒鉄|ลูเมน|Tâm Huy/.test(all),locale+' factions wait for part one');
  for(const choice of chapter.beats.flatMap(beat=>beat.choices))assert.ok(resolveOpeningStoryText(choice.label).length>0);
 }finally{setLocale('zh-Hant');}
});
import {openingPrologueChapter,resolveOpeningStoryText} from '../src/championship/app/openingStoryPresentation.js';
test('five-language opening gift letters and egg naming use central terms without rewriting player input',()=>{
 const tamer='從現在起，你也是拍檔馴獸師了。\n與夥伴一起，朝冠軍賽優勝邁進吧！\n贈禮應該就快送到了。',egg='這顆培育蛋送給你。\n請替牠取個名字。';
 try{for(const locale of ['zh-Hant','zh-Hans','en','ja','th','vi']){
  setLocale(locale);const terms=getOpeningBrandTerms(locale),letters=[openingStoryText(tamer),openingStoryText(egg),openingStoryText('請替培育蛋取名字')];
  assert.ok(letters[0].includes(terms.creature));assert.ok(letters.slice(1).every(t=>t.includes(terms.egg)));
  assert.ok(letters.every(t=>! /數碼獸|數碼蛋|Digimon|Digi[- ]?Egg|デジモン|デジタマ|ดิจิมอน/i.test(t)));
  assert.equal(openingStoryText('數碼獸小蛋'),'數碼獸小蛋');
 }
 setLocale('zh-Hant');assert.equal(setLocale('unsupported'),false);
 assert.equal(openingStoryText(egg),'叩、叩。是培育蛋在敲殼。\n幫裡面的小傢伙取個名字吧。');
 assert.equal(openingStoryText(tamer).split('\n').at(-1),'箱子裡，有東西在敲。');
 assert.equal(openingStoryText('歡迎來到數位世界。\n首先，請輸入姓名，完成馴獸師登錄。'),'報名表到了。\n先在馴獸師欄寫上你的名字。');
 assert.equal(getOpeningBrandTerms('unsupported').egg,'培育蛋');
 }finally{setLocale('zh-Hant');}
});
test('the approved zh-Hant story is used verbatim, page by page, in the package order',()=>{
 setLocale('zh-Hant');
 const pages=openingPrologueChapter().beats.map(beat=>resolveOpeningStoryText(beat.text));
 assert.equal(pages[0],'「外面有人嗎？」');
 assert.equal(pages[8],'接通了！你也聽到敲門聲了吧？');assert.equal(pages[9],'聽、聽到了……可是你是貓？');
 assert.equal(pages[10],'我是接待員愛醬。爪子轉不動門把，等我一下。');assert.equal(pages[12],'門開了。……歡迎回來。');
 assert.equal(pages[13],'……啊，說錯了，你是第一次來。\n敲門的是那孩子。');
 assert.equal(pages.at(-1),'信封角落有兩個小爪印。\n走吧，牠在等你回話。');
});

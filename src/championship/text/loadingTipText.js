// PRODUCT_AUTHORED one-line tips under the loading bar (Owner 2026-12-24). Every line states a rule the game really has:
// ranch = tapped facilities, growth while away, food, sleep, droppings, mood; hunt = rope loop, weather, bait, wire, sleep shot.
// A scoped dictionary, registered in scripts/check-locale-coverage.mjs.
import { getLocale } from "./locale.js";
import { withHans } from "./zhHans.js";

export const LOADING_TIP_COPY = withHans({
  "zh-Hant": Object.freeze({
    facility: "點籠裡的設施，拍檔馬上去訓練", away: "離線時，拍檔也會繼續長大", food: "食物放 4 小時會壞，記得掃掉",
    night: "22:00–7:00 是睡覺時間，別吵醒牠", clean: "便便掃乾淨，拍檔比較不會生病", mood: "心情好，對戰表現也更好",
    rope: "按住野生拍檔畫個圈，就能套住牠", weather: "狩獵場每 2 小時換一次天氣", rare: "有些拍檔只在特定天氣出現",
    bait: "放下肉餌，引牠自己過來", wire: "洞口放鋼索，牠就逃不進去", sleep: "用睡眠步槍射中，牠會想睡"
  }),
  en: Object.freeze({
    facility: "Tap a facility: your partner trains right away", away: "Partners keep growing while you're away", food: "Food spoils after 4 h. Sweep it up",
    night: "Partners sleep 22:00–7:00. Don't wake them", clean: "A clean ranch keeps partners healthier", mood: "A happy partner battles better",
    rope: "Hold a wild partner and draw a circle to rope it", weather: "The weather changes every 2 hours", rare: "Some partners only come in one weather",
    bait: "Drop Meat Bait to lure one closer", wire: "Set a wire at the cave mouth to block its escape", sleep: "A Sleep Rifle hit makes it drowsy"
  }),
  ja: Object.freeze({
    facility: "施設をタップすると、すぐにトレーニング", away: "遊んでいない間も、パートナーは育つ", food: "エサは 4 時間で傷む。忘れずそうじ",
    night: "22:00–7:00 は就寝中。起こさないで", clean: "フンをそうじすると、病気になりにくい", mood: "ごきげんだと、バトルでも調子がいい",
    rope: "野生のパートナーを押さえて円を描くと捕まる", weather: "狩り場の天気は 2 時間ごとに変わる", rare: "決まった天気だけに出るパートナーもいる",
    bait: "ミートベイトを置いて、おびき寄せよう", wire: "洞穴の前にワイヤーを張れば、逃げ込めない", sleep: "スリープライフルが当たると眠くなる"
  }),
  th: Object.freeze({
    facility: "แตะสิ่งปลูกสร้าง คู่หูจะไปฝึกทันที", away: "ตอนออฟไลน์ คู่หูก็ยังโตต่อ", food: "อาหารเสียใน 4 ชม. อย่าลืมเก็บกวาด",
    night: "22:00–7:00 เป็นเวลานอน อย่าปลุกนะ", clean: "เก็บอึให้สะอาด คู่หูจะป่วยยากขึ้น", mood: "คู่หูอารมณ์ดี ต่อสู้ได้ดีขึ้น",
    rope: "กดคู่หูป่าค้างแล้ววาดวงกลมเพื่อคล้องเชือก", weather: "อากาศในพื้นที่ล่าเปลี่ยนทุก 2 ชม.", rare: "คู่หูบางตัวพบเฉพาะบางสภาพอากาศ",
    bait: "วางเหยื่อเนื้อ ล่อให้เข้ามาเอง", wire: "วางลวดที่ปากถ้ำ กันไม่ให้หนีเข้าไป", sleep: "ยิงโดนด้วยปืนไรเฟิลยาสลบแล้วจะง่วง"
  }),
  vi: Object.freeze({
    facility: "Chạm công trình, bạn đồng hành tập ngay", away: "Khi bạn vắng mặt, chúng vẫn lớn lên", food: "Thức ăn hỏng sau 4 giờ. Nhớ dọn đi",
    night: "22:00–7:00 là giờ ngủ, đừng đánh thức", clean: "Dọn phân sạch sẽ thì ít bị ốm hơn", mood: "Tâm trạng tốt thì đấu cũng tốt hơn",
    rope: "Giữ bạn đồng hành hoang dã rồi vẽ vòng tròn để bắt", weather: "Thời tiết bãi săn đổi mỗi 2 giờ", rare: "Có loài chỉ xuất hiện ở một thời tiết",
    bait: "Đặt mồi thịt để dụ nó lại gần", wire: "Đặt dây thép ở cửa hang để chặn đường trốn", sleep: "Trúng Súng trường gây ngủ là buồn ngủ"
  })
});

export function loadingTipText(key, locale = getLocale()) {
  return (LOADING_TIP_COPY[locale] ?? LOADING_TIP_COPY["zh-Hant"])[key] ?? "";
}

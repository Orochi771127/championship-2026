// ONBOARDING_FIRST_TEN_20261211: the session is the player's own start and keeps what it earns, so the invitation
// says how long it takes and that nothing is taken back.
// Preview-only controls use the existing locale owner. Existing five-language
// tutorial/brand dictionaries are read unchanged, including player names.
import {getLocale} from "./locale.js";
import { withHans } from "./zhHans.js";
const COPY=withHans({
 "zh-Hant":{title:"新手實戰預覽",invite:"2 分鐘學 4 件事：孵蛋、餵食、訓練、抓拍檔。成果都留下。",accept:"開始暖身",decline:"直接進牧場",next:"繼續",waiting:"等拍檔做完手邊動作喔！",watch:"看我示範！",caught:"抓到了！帶牠回牧場。",boundary:"牧場照顧課程就先到這邊啦！可以先留下這段練習進度，或直接回到你的起始牧場開展冒險。",keep:"保留練習進度",exit:"結束教學",retry:"重新保存",failed:"保存沒成功，再試一次就能繼續往下走。"},
 en:{title:"Warm-Up Preview",invite:"4 basics in 2 minutes: hatch, feed, train, catch. You keep everything.",accept:"Start Warm-Up",decline:"Go to Ranch",next:"Continue",waiting:"Wait for your partner to finish up!",watch:"Watch me!",caught:"Got it! Let's take it home.",boundary:"That wraps up ranch care basics! Keep this practice checkpoint, or head straight back to your starting ranch to begin your adventure.",keep:"Keep practice progress",exit:"End Tutorial",retry:"Retry save",failed:"Save didn't go through — tap retry to keep going."},
 ja:{title:"ビギナー実戦プレビュー",invite:"2分で4つ：ふ化・ごはん・訓練・捕獲。成果はぜんぶ残るよ。",accept:"体験スタート",decline:"牧場へ進む",next:"次へ",waiting:"パートナーの動きが終わるまで待ってね！",watch:"お手本を見てね！",caught:"捕まえた！牧場に帰ろう。",boundary:"牧場のお世話レッスンはここまで！練習データを残すか、元の牧場に戻って冒険を始めよう。",keep:"練習データを残す",exit:"チュートリアル終了",retry:"もう一度保存",failed:"保存がうまくいかなかったみたい。もう一度試すと先へ進めるよ。"},
 th:{title:"ตัวอย่างการเล่นสำหรับมือใหม่",invite:"2 นาที เรียน 4 เรื่อง: ฟักไข่ ให้อาหาร ฝึก และจับคู่หู ได้อะไรมาเก็บไว้ได้หมด",accept:"เริ่มวอร์มเครื่อง",decline:"เข้าฟาร์มเลย",next:"ต่อไป",waiting:"รอให้คู่หูทำเสร็จก่อนนะ!",watch:"ดูเราสาธิตนะ!",caught:"จับได้แล้ว! พากลับฟาร์มกัน",boundary:"บทเรียนดูแลฟาร์มจบแค่นี้ก่อนนะ! จะเก็บเซฟฝึกซ้อมนี้ไว้ หรือกลับไปเริ่มผจญภัยที่ฟาร์มเริ่มต้นของคุณเลยก็ได้",keep:"เก็บเซฟฝึกซ้อม",exit:"จบบทสอน",retry:"ลองบันทึกอีกครั้ง",failed:"บันทึกไม่สำเร็จ แตะลองใหม่เพื่อไปต่อได้เลย"},
 vi:{title:"Xem trước thực hành tân thủ",invite:"2 phút học 4 việc: ấp trứng, cho ăn, luyện tập, bắt bạn đồng hành. Thành quả giữ lại hết!",accept:"Bắt đầu khởi động",decline:"Vào trang trại",next:"Tiếp tục",waiting:"Chờ bạn đồng hành làm xong động tác đã nhé!",watch:"Xem mình làm mẫu nhé!",caught:"Bắt được rồi! Đưa về trang trại thôi.",boundary:"Bài học chăm sóc đến đây là xong! Bạn có thể giữ lại tiến độ luyện tập này, hoặc về thẳng trang trại ban đầu để bắt đầu phiêu lưu.",keep:"Giữ tiến độ luyện tập",exit:"Kết thúc hướng dẫn",retry:"Thử lưu lại",failed:"Lưu chưa thành công — chạm thử lại để đi tiếp nhé."}
});
const NORMAL=withHans({
 "zh-Hant":{title:"新手實戰教學",invite:"2 分鐘學 4 件事：孵蛋、餵食、訓練、抓拍檔。成果都留下。",accept:"開始教學",decline:"跳過教學",exit:"結束教學"},
 en:{title:"Beginner Tutorial",invite:"4 basics in 2 minutes: hatch, feed, train, catch. You keep everything.",accept:"Start Tutorial",decline:"Skip Tutorial",exit:"End Tutorial"},
 ja:{title:"ビギナー実戦チュートリアル",invite:"2分で4つ：ふ化・ごはん・訓練・捕獲。成果はぜんぶ残るよ。",accept:"チュートリアル開始",decline:"スキップ",exit:"チュートリアル終了"},
 th:{title:"บทสอนภาคสนามสำหรับมือใหม่",invite:"2 นาที เรียน 4 เรื่อง: ฟักไข่ ให้อาหาร ฝึก และจับคู่หู ได้อะไรมาเก็บไว้ได้หมด",accept:"เริ่มบทสอน",decline:"ข้ามบทสอน",exit:"จบบทสอน"},
 vi:{title:"Hướng dẫn thực chiến tân thủ",invite:"2 phút học 4 việc: ấp trứng, cho ăn, luyện tập, bắt bạn đồng hành. Thành quả giữ lại hết!",accept:"Bắt đầu hướng dẫn",decline:"Bỏ qua hướng dẫn",exit:"Kết thúc hướng dẫn"}
});
export function tutorialPreviewText(preview=true){const locale=getLocale(),copy=COPY[locale]??COPY["zh-Hant"];
 return preview?copy:{...copy,boundary:copy.failed,...(NORMAL[locale]??NORMAL["zh-Hant"])};}

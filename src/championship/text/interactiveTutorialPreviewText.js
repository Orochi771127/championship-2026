// ONBOARDING_FIRST_TEN_20261211: the session is the player's own start and keeps what it earns, so the invitation
// says how long it takes and that nothing is taken back.
// Preview-only controls use the existing locale owner. Existing five-language
// tutorial/brand dictionaries are read unchanged, including player names.
import {getLocale} from "./locale.js";
import { withHans } from "./zhHans.js";
const COPY=withHans({
 "zh-Hant":{title:"新手實戰預覽",invite:"2 分鐘學 4 件事：孵蛋、餵食、訓練、抓夥伴。成果都留下。",accept:"開始暖身",decline:"直接進牧場",next:"繼續",waiting:"等拍檔做完手邊動作喔！",boundary:"牧場照顧課程就先到這邊啦！可以先留下這段練習進度，或直接回到你的起始牧場開展冒險。",keep:"保留練習進度",exit:"結束教學",retry:"重新保存",failed:"保存沒成功，再試一次就能繼續往下走。"},
 en:{title:"Rookie Warm-Up Preview",invite:"4 basics in 2 minutes: hatch, feed, train, catch. You keep everything.",accept:"Start Warm-Up",decline:"Go to Ranch",next:"Continue",waiting:"Wait for your partner to finish up!",boundary:"That wraps up ranch care basics! Keep this practice checkpoint, or head straight back to your starting ranch to begin your adventure.",keep:"Keep practice save",exit:"End Tutorial",retry:"Retry save",failed:"Save didn't go through — tap retry to keep going."},
 ja:{title:"ビギナー実戦プレビュー",invite:"2分で4つ：ふ化・ごはん・訓練・捕獲。成果はぜんぶ残るよ。",accept:"体験スタート",decline:"牧場へ進む",next:"つぎへ",waiting:"パートナーの動きが終わるまで待ってね！",boundary:"牧場のお世話レッスンはここまで！練習データを残すか、元のスタート牧場へ戻って冒険を始めよう。",keep:"練習データを残す",exit:"チュートリアル終了",retry:"もう一度保存",failed:"保存がうまくいかなかったみたい。もう一度試すと先へ進めるよ。"},
 th:{title:"ตัวอย่างฝึกซ้อมมือใหม่",invite:"2 นาที 4 เรื่อง: ฟักไข่ ให้อาหาร ฝึก จับ เก็บไว้ได้ทั้งหมด",accept:"เริ่มวอร์มเครื่อง",decline:"เข้าฟาร์มเลย",next:"ต่อไป",waiting:"รอคู่หูทำท่าให้เสร็จก่อนนะ!",boundary:"จบคอร์สดูแลฟาร์มเบื้องต้นแล้ว! จะเก็บความคืบหน้าฝึกซ้อมนี้ไว้ หรือกลับสู่ฟาร์มเริ่มต้นเพื่อออกผจญภัยจริงก็ได้เลย",keep:"เก็บเซฟฝึกซ้อม",exit:"จบบทสอน",retry:"ลองบันทึกอีกครั้ง",failed:"บันทึกไม่สำเร็จ แตะลองใหม่เพื่อไปต่อได้เลย"},
 vi:{title:"Khởi động tân thủ",invite:"2 phút, 4 bài: ấp trứng, cho ăn, luyện tập, bắt. Giữ lại tất cả.",accept:"Bắt đầu khởi động",decline:"Vào trang trại",next:"Tiếp tục",waiting:"Chờ bạn đồng hành làm xong động tác đã nhé!",boundary:"Khóa chăm sóc cơ bản tạm dừng tại đây! Bạn có thể giữ lại mốc tập luyện này hoặc quay về trang trại ban đầu để bắt đầu chuyến phiêu lưu.",keep:"Giữ tiến độ tập",exit:"Kết thúc hướng dẫn",retry:"Thử lưu lại",failed:"Lưu chưa thành công — chạm thử lại để đi tiếp nhé."}
});
const NORMAL=withHans({
 "zh-Hant":{title:"新手實戰教學",invite:"2 分鐘學 4 件事：孵蛋、餵食、訓練、抓夥伴。成果都留下。",accept:"開始教學",decline:"跳過教學",exit:"結束教學"},
 en:{title:"Rookie Field Tutorial",invite:"4 basics in 2 minutes: hatch, feed, train, catch. You keep everything.",accept:"Start Tutorial",decline:"Skip Tutorial",exit:"End Tutorial"},
 ja:{title:"ビギナー実戦チュートリアル",invite:"2分で4つ：ふ化・ごはん・訓練・捕獲。成果はぜんぶ残るよ。",accept:"チュートリアル開始",decline:"スキップ",exit:"チュートリアル終了"},
 th:{title:"บทสอนภาคสนามมือใหม่",invite:"2 นาที 4 เรื่อง: ฟักไข่ ให้อาหาร ฝึก จับ เก็บไว้ได้ทั้งหมด",accept:"เริ่มบทสอน",decline:"ข้ามบทสอน",exit:"จบบทสอน"},
 vi:{title:"Hướng dẫn thực chiến tân thủ",invite:"2 phút, 4 bài: ấp trứng, cho ăn, luyện tập, bắt. Giữ lại tất cả.",accept:"Bắt đầu hướng dẫn",decline:"Bỏ qua hướng dẫn",exit:"Kết thúc hướng dẫn"}
});
export function tutorialPreviewText(preview=true){const locale=getLocale(),copy=COPY[locale]??COPY["zh-Hant"];
 return preview?copy:{...copy,boundary:copy.failed,...(NORMAL[locale]??NORMAL["zh-Hant"])};}

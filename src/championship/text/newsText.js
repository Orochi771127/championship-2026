// PRODUCT_AUTHORED copy of the announcement page, the customer service form, the turn-your-phone card and the save lines of
// Data & Account (Owner 2026-12-24). A scoped dictionary, registered in scripts/check-locale-coverage.mjs.
import { getLocale } from "./locale.js";
import { withHans } from "./zhHans.js";

export const NEWS_COPY = withHans({
  "zh-Hant": Object.freeze({
    newsKey: "公告", newsTitle: "官方公告", newsEmpty: "目前沒有公告。", newsFailed: "讀不到公告，請稍後再試。", close: "關閉", cancel: "取消",
    supportTitle: "聯絡客服", supportHint: "寫下問題，直接送給我們。", kind_bug: "遊戲出錯", kind_account: "帳號存檔", kind_idea: "建議", kind_other: "其他",
    messageLabel: "發生了什麼事？", messageHint: "在哪一頁、按了什麼", emailLabel: "回覆信箱（選填）", emailHint: "想收到回信再填", attached: "會附上馴獸師代碼、版本和裝置。",
    send: "送出", sending: "送出中…", sent: "已送出", sentBody: "我們收到了，謝謝你。", sentReply: "我們收到了，會寄信回覆你。",
    empty: "請先寫下問題。", badEmail: "信箱格式不對。", tooFast: "送太快了，請一分鐘後再試。", failed: "沒有送出。內容還在，請再試一次。",
    saveLine: "進度會自動保存。", saveCloudLine: "登入帳號，換手機也能接著玩。", advanced: "進階：備份檔",
    rotateWhy: "為了更好的遊玩體驗", rotate: "請將手機橫置"
  }),
  en: Object.freeze({
    newsKey: "News", newsTitle: "Announcements", newsEmpty: "No announcements yet.", newsFailed: "Couldn't load the news. Try again later.", close: "Close", cancel: "Cancel",
    supportTitle: "Contact support", supportHint: "Write it down and send it straight to us.", kind_bug: "Something broke", kind_account: "Account & save", kind_idea: "Idea", kind_other: "Other",
    messageLabel: "What happened?", messageHint: "Which page, what you tapped", emailLabel: "Reply email (optional)", emailHint: "Only if you want a reply", attached: "Your tamer code, version and device are sent too.",
    send: "Send", sending: "Sending…", sent: "Sent", sentBody: "We got it. Thank you!", sentReply: "We got it and will reply by email.",
    empty: "Please write the problem first.", badEmail: "That email doesn't look right.", tooFast: "Too fast. Try again in a minute.", failed: "Not sent. Your text is still here, please try again.",
    saveLine: "Progress saves by itself.", saveCloudLine: "Sign in to keep playing on any phone.", advanced: "Advanced: backup files",
    rotateWhy: "For the best experience", rotate: "Turn your phone sideways"
  }),
  ja: Object.freeze({
    newsKey: "お知らせ", newsTitle: "公式お知らせ", newsEmpty: "お知らせはありません。", newsFailed: "お知らせを読み込めません。後でお試しください。", close: "閉じる", cancel: "キャンセル",
    supportTitle: "お問い合わせ", supportHint: "困ったことを書いて、そのまま送れます。", kind_bug: "不具合", kind_account: "アカウント", kind_idea: "要望", kind_other: "その他",
    messageLabel: "何が起きましたか？", messageHint: "どの画面で、何を押したか", emailLabel: "返信先メール（任意）", emailHint: "返信が必要な場合のみ", attached: "テイマーコード・バージョン・端末情報も送ります。",
    send: "送信", sending: "送信中…", sent: "送信しました", sentBody: "受け取りました。ありがとうございます。", sentReply: "受け取りました。メールで返信します。",
    empty: "先に内容を書いてください。", badEmail: "メールの形式が正しくありません。", tooFast: "1分ほど待ってからお試しください。", failed: "送信できませんでした。内容は残っています。もう一度お試しください。",
    saveLine: "進行状況は自動で保存されます。", saveCloudLine: "ログインすると、機種変更しても続きから遊べます。", advanced: "詳細：バックアップファイル",
    rotateWhy: "より快適に遊ぶために", rotate: "スマホを横向きにしてください"
  }),
  th: Object.freeze({
    newsKey: "ประกาศ", newsTitle: "ประกาศทางการ", newsEmpty: "ยังไม่มีประกาศ", newsFailed: "โหลดประกาศไม่ได้ ลองใหม่ภายหลัง", close: "ปิด", cancel: "ยกเลิก",
    supportTitle: "ติดต่อเรา", supportHint: "เขียนปัญหาแล้วส่งถึงเราได้เลย", kind_bug: "เกมมีปัญหา", kind_account: "บัญชีและเซฟ", kind_idea: "ข้อเสนอแนะ", kind_other: "อื่น ๆ",
    messageLabel: "เกิดอะไรขึ้น?", messageHint: "อยู่หน้าไหน กดอะไร", emailLabel: "อีเมลตอบกลับ (ไม่บังคับ)", emailHint: "ใส่เมื่ออยากได้คำตอบ", attached: "จะส่งรหัสเทมเมอร์ เวอร์ชัน และรุ่นเครื่องไปด้วย",
    send: "ส่ง", sending: "กำลังส่ง…", sent: "ส่งแล้ว", sentBody: "เราได้รับแล้ว ขอบคุณ", sentReply: "เราได้รับแล้ว จะตอบทางอีเมล",
    empty: "เขียนปัญหาก่อนนะ", badEmail: "รูปแบบอีเมลไม่ถูกต้อง", tooFast: "ส่งเร็วไป ลองใหม่ในหนึ่งนาที", failed: "ยังส่งไม่ได้ ข้อความยังอยู่ ลองอีกครั้ง",
    saveLine: "เกมบันทึกให้อัตโนมัติ", saveCloudLine: "ล็อกอินไว้ เปลี่ยนมือถือก็เล่นต่อได้", advanced: "ขั้นสูง: ไฟล์สำรอง",
    rotateWhy: "เพื่อประสบการณ์ที่ดีกว่า", rotate: "หมุนมือถือเป็นแนวนอน"
  }),
  vi: Object.freeze({
    newsKey: "Thông báo", newsTitle: "Thông báo chính thức", newsEmpty: "Chưa có thông báo.", newsFailed: "Không tải được thông báo. Hãy thử lại sau.", close: "Đóng", cancel: "Hủy",
    supportTitle: "Liên hệ hỗ trợ", supportHint: "Viết ra và gửi thẳng cho chúng tôi.", kind_bug: "Game bị lỗi", kind_account: "Tài khoản & lưu", kind_idea: "Góp ý", kind_other: "Khác",
    messageLabel: "Chuyện gì đã xảy ra?", messageHint: "Ở trang nào, đã nhấn gì", emailLabel: "Email nhận trả lời (không bắt buộc)", emailHint: "Chỉ điền nếu muốn được trả lời", attached: "Sẽ gửi kèm mã Huấn luyện viên, phiên bản và thiết bị.",
    send: "Gửi", sending: "Đang gửi…", sent: "Đã gửi", sentBody: "Chúng tôi đã nhận được. Cảm ơn bạn!", sentReply: "Chúng tôi đã nhận được và sẽ trả lời qua email.",
    empty: "Hãy viết vấn đề trước.", badEmail: "Email chưa đúng.", tooFast: "Gửi nhanh quá. Hãy thử lại sau một phút.", failed: "Chưa gửi được. Nội dung vẫn còn, hãy thử lại.",
    saveLine: "Tiến trình được lưu tự động.", saveCloudLine: "Đăng nhập để đổi máy vẫn chơi tiếp được.", advanced: "Nâng cao: tệp sao lưu",
    rotateWhy: "Để chơi thoải mái hơn", rotate: "Hãy xoay ngang điện thoại"
  })
});

export function newsText(key, locale = getLocale()) {
  return (NEWS_COPY[locale] ?? NEWS_COPY["zh-Hant"])[key] ?? NEWS_COPY["zh-Hant"][key] ?? key;
}

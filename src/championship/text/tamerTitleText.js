import { getLocale } from "./locale.js";
import { showHant } from "./zhHans.js";

export const TITLE_COPY = {
  titles: ["稱號", "Titles", "称号", "ฉายา", "Danh hiệu"],
  equip: ["配戴稱號", "Equip a title", "称号を選ぶ", "เลือกฉายา", "Chọn danh hiệu"],
  wear: ["戴上稱號", "Wear title", "称号をつける", "ใช้ฉายา", "Đeo danh hiệu"],
  remove: ["取下稱號", "Remove title", "称号を外す", "ถอดฉายา", "Gỡ danh hiệu"],
  active: ["使用中", "In use", "使用中", "ใช้อยู่", "Đang dùng"],
  change: ["換稱號", "Change title", "称号を変更", "เปลี่ยนฉายา", "Đổi danh hiệu"],
  none: ["不戴", "None", "なし", "ไม่ใช้", "Không đeo"],
  earned: ["獲得稱號", "Title earned", "称号獲得", "ได้รับฉายา", "Nhận danh hiệu"],
  putOn: ["戴上", "Wear", "つける", "ใช้", "Đeo"],
  locked: ["打贏就能戴", "Win to wear it", "勝つとつけられる", "ชนะเพื่อใช้ฉายา", "Thắng để đeo"],
  win: ["贏得「{title}」就能戴", "Win “{title}” to wear it", "「{title}」に勝つとつけられる", "ชนะ “{title}” เพื่อใช้ฉายา", "Thắng “{title}” để đeo"],
  winBoss: ["打贏困難 {title} 的王就能戴", "Beat the {title} boss on Hard to wear it", "{title} のボスにハードで勝つとつけられる", "ชนะบอส {title} ระดับยากเพื่อใช้ฉายา", "Thắng trùm {title} mức Khó để đeo"],
  winAll: ["六隻王都打贏巔峰就能戴", "Beat all six bosses on Apex to wear it", "六体のボスすべてにアペックスで勝つとつけられる", "ชนะบอสทั้งหกที่ระดับขีดสุดเพื่อใช้ฉายา", "Thắng cả sáu trùm ở Đỉnh cao để đeo"],
  winFounder: ["商店的創始紀念禮盒會送", "Comes in the Founder's Keepsake Box in the Shop", "ショップの創始記念ボックスでもらえる", "ได้จากกล่องที่ระลึกผู้ก่อตั้งในร้านค้า", "Có trong Hộp Kỷ niệm Sáng lập ở Cửa hàng"],
  notSaved: ["沒有存到，再試一次", "Not saved. Try again.", "保存できませんでした。もう一度どうぞ", "บันทึกไม่ได้ ลองอีกครั้ง", "Chưa lưu được. Thử lại nhé."],
  all: ["全部", "All", "すべて", "ทั้งหมด", "Tất cả"],
  held: ["已取得", "Earned", "獲得済み", "ได้รับแล้ว", "Đã nhận"],
  frames: ["名片框", "Card frames", "カード枠", "กรอบการ์ด", "Khung thẻ"],
  plain: ["基本", "Basic", "基本", "พื้นฐาน", "Cơ bản"],
  founder: ["創始", "Founder", "創始者", "ผู้ก่อตั้ง", "Sáng lập"],
  hint: ["戴上你贏來的稱號", "Wear a title you’ve won", "勝ち取った称号をつけよう", "ใช้ฉายาที่คุณชนะมา", "Đeo danh hiệu bạn đã giành được"]
};

export function titleText(key, title = "", locale = getLocale()) {
  const column = { en: 1, ja: 2, th: 3, vi: 4 }[locale] ?? 0;
  return showHant(TITLE_COPY[key][column].replace("{title}", title), locale);
}

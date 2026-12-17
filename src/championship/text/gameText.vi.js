import { AWAKENED_FORM_NAMES, AWAKENED_SECOND_TIER_NAMES } from "./growthStageTerms.js";
// Vietnamese for the tables in zhHant.js. PRODUCT_AUTHORED, 2026-10-09.

export const GENERATIONS_VI = Object.freeze(["Trứng", "Sơ sinh I", "Sơ sinh II", "Thiếu niên", "Trưởng thành", AWAKENED_FORM_NAMES.vi, AWAKENED_SECOND_TIER_NAMES.vi]);
export const PERSONALITIES_VI = Object.freeze(["Thẳng thắn", "Bướng bỉnh", "Nóng vội", "Thảnh thơi", "Nhiệt huyết", "Điềm tĩnh", "Táo bạo", "Nhút nhát", "???"]);
export const ROSTER_FAMILIES_VI = Object.freeze(["Không", "Tộc Thú", "Tộc Máy", "Tộc Rừng", "Tộc Cánh", "Tộc Rồng", "Tộc Biển Sâu", "Tộc Sao", "Tộc U Minh"]);
export const TAMER_RANK_NAMES_VI = Object.freeze(["Xanh lá", "Xanh dương", "Đỏ", "Trắng", "Đồng", "Bạc", "Vàng", "Bạch kim", "Quán quân", "Bậc thầy"]);
export const SPECIAL_SKILLS_VI = Object.freeze(["Không", "Khiêu khích", "Hồi phục α", "Hồi phục β", "Hồi phục γ", "Hồi phục toàn đội α", "Hồi phục toàn đội β", "Hồi phục toàn đội γ",
  "Thanh tẩy", "Thanh tẩy toàn đội", "Tăng tấn công", "Tăng tấn công toàn đội", "Phòng thủ", "Phòng thủ toàn đội", "Tăng tốc", "Tăng tốc toàn đội", "Nhạy bén", "Nhạy bén toàn đội",
  "Kháng lửa", "Kháng lửa toàn đội", "Kháng nước", "Kháng nước toàn đội", "Kháng sét", "Kháng sét toàn đội", "Kháng quang", "Kháng quang toàn đội", "Kháng ám", "Kháng ám toàn đội", "Hồi sinh α", "Hồi sinh β", "Dũng cảm"]);

export const MODE_LABELS_VI = Object.freeze({ RAISING: "Nuôi dưỡng", BATTLE: "Chiến đấu", HUNT: "Săn bắt", SHOP: "Cửa hàng" });
export const STAT_LABELS_VI = Object.freeze({ HP: "HP", TP: "TP", ATTACK: "Tấn công", DEFENSE: "Phòng thủ", WISDOM: "Trí tuệ", SPEED: "Tốc độ" });
export const RESIST_LABELS_VI = Object.freeze({ ねつ: "Kháng nhiệt", さむさ: "Kháng lạnh", かみなり: "Kháng sét", ひかり: "Kháng quang", やみ: "Kháng ám" });
export const FAMILY_LABELS_VI = Object.freeze({
  ワクチン: "Tâm Huy", データ: "Hắc Thiết", リュウ: "Tộc Rồng", ケモノ: "Tộc Thú", ミズ: "Tộc Biển Sâu", トリ: "Tộc Cánh",
  キカイ: "Tộc Máy", セイ: "Tộc Sao", ムシクサ: "Tộc Rừng", アンコク: "Tộc U Minh", ウイルス: "Khe Nứt"
});

export const CAGE_NAMES_VI = Object.freeze({
  0: "Khu đất trống", 1: "Sân vận động", 2: "Đấu trường", 3: "Võ đường",
  4: "Phòng gym", 5: "Viện nghiên cứu", 6: "Núi lửa", 7: "Đồng cỏ",
  8: "Bãi biển", 9: "Núi cao", 10: "Rừng rậm", 11: "Rừng nhiệt đới",
  12: "Thánh điện", 13: "Nghĩa địa", 14: "Nhà máy", 15: "Phòng y tế nhỏ",
  16: "Bệnh viện", 17: "Vườn hoa", 18: "Suối nước nóng", 19: "Sa mạc",
  20: "Cánh đồng băng", 21: "Nhà máy điện", 22: "Phòng khí độc", 23: "Ngôi chùa",
  24: "Vườn thú", 25: "Trang trại", 26: "Võ đài", 27: "Sân vận động nhỏ",
  28: "Phòng y tế", 29: "Vườn hoa nhỏ", 30: "Phòng gym nhỏ", 31: "Núi lửa nhỏ",
  32: "Núi nhỏ", 33: "Bãi biển nhỏ", 34: "Hang động", 35: "Phòng chờ",
  36: "Trang trại Hoàng gia Tự động", 37: "Vườn thú Vũ trụ Tự động"
});

export const CAGE_EFFECT_LABELS_VI = Object.freeze({
  "STAT_UP:HP": "Tăng HP",
  "STAT_UP:TP": "Tăng TP",
  "STAT_UP:ATTACK": "Tăng tấn công",
  "STAT_UP:DEFENSE": "Tăng phòng thủ",
  "STAT_UP:SPEED": "Tăng tốc độ",
  "STAT_UP:WISDOM": "Tăng trí tuệ",
  "STAT_UP:BATTLE_COUNT": "Tăng số trận đấu",
  "RECOVER:HP_AND_STRESS": "Hồi phục HP và giảm căng thẳng",
  "AUTO_CARE:FOOD_AND_DROPPINGS": "Tự động cho ăn và dọn dẹp"
});

export const GATE_NAMES_VI = Object.freeze({
  0: "Đồng cỏ Dyna", 1: "Savanna Drive", 2: "Rừng Module", 3: "Rừng Boot",
  4: "Đầm lầy Bùn", 5: "Bờ biển Sóng", 6: "Hẻm núi Cầu Nam", 7: "Mỏ Clone",
  8: "Nhà máy Dolbi", 9: "Đường Cống ngầm", 10: "Xứ Tuyết", 11: "Vùng Đá Nứt",
  12: "Núi Magma", 13: "Sa mạc Nắng cháy", 14: "Ốc đảo Trong xanh", 15: "Tàn tích Tới Hạn",
  16: "Màn Hướng dẫn"
});

export const BATTLE_FACE_LABELS_VI = Object.freeze({
  HUB_JOURNEY: "Hành trình",
  HUB_TOURNAMENT: "Giải đấu",
  HUB_LINK: "Đấu trực tuyến",
  HUB_WORLD: "Bản đồ thế giới",
  WORLD_MAP: "Bản đồ thế giới",
  JOURNEY: "Hành trình",
  CHAMPIONSHIP: "Giải vô địch",
  TITLE_MATCH: "Trận tranh danh hiệu",
  FREE_BATTLE: "Đấu tự do",
  LINK_BATTLE: "Đấu liên kết",
  PASSWORD_BATTLE: "Đấu bằng mật khẩu",
  PRACTICE_BATTLE: "Đấu luyện tập"
});

export const BATTLE_MENU_LABELS_VI = Object.freeze({
  menu: "Menu chiến đấu", kicker: "Chiến đấu", chooseMatch: "Chọn trận đấu",
  faceNotice: "Vuốt trái phải để xoay lăng trụ, chạm một mặt để xem các chế độ.",
  availableMatches: "Các trận đấu khả dụng", noMatch: "Hiện không có trận đấu nào mở.",
  match: "Trận đấu", noPayout: "Không có tiền thưởng", returnHome: "Về trang trại", conference: "Giải đấu nhiều vòng"
});

export const BATTLE_FACE_TAGLINES_VI = Object.freeze({
  HUB_JOURNEY: "Tuyến chính · Tháp · Tamer",
  HUB_TOURNAMENT: "Trận tranh danh hiệu · Giải vô địch",
  HUB_LINK: "Nhập mã phòng, đấu với bạn",
  HUB_WORLD: "Sinh tồn hoang dã · Rút lui",
  WORLD_MAP: "Sinh tồn hoang dã · Rút lui",
  JOURNEY: "Tuyến chính, Tháp, Tamer",
  CHAMPIONSHIP: "Cúp nhiều vòng, giành huy chương",
  TITLE_MATCH: "Giải theo lịch, giành danh hiệu",
  FREE_BATTLE: "Tự chọn đối thủ để đấu",
  LINK_BATTLE: "Phòng 2 người · Đấu tự động trực tuyến",
  PASSWORD_BATTLE: "Thách đấu đội phòng thủ do AI điều khiển",
  PRACTICE_BATTLE: "Bạn đồng hành của mình đấu tập với nhau"
});

export const BATTLE_PRISM_LABELS_VI = Object.freeze({
  canvas: "Lăng trụ chế độ chiến đấu: vuốt để xoay, chạm một mặt để vào chế độ đó",
  enter: "Chạm để vào",
  current: "Đang chọn",
  previous: "Chế độ trước",
  next: "Chế độ sau"
});

export const UNKNOWN_PARTNER_VI = "Sinh vật chưa biết";
export const DIGI_EGG_VI = "Trứng";

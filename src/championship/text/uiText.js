// Display-only PRODUCT_AUTHORED copy. Never translate identifiers or saved input.
import { formatNumber, getLocale, pluralCategory } from "./locale.js";
import { growthStageUiAlias } from "./growthStageTerms.js";
import { isFixedNameZh, translatedNameFromZh } from "./speciesNames.js";
import { HANS_LOCALE, keepAsTyped, toHans, withoutKeepMarks } from "./zhHans.js";
import { PATTERNS_EN, TEXT_EN, UI_COPY_EN } from "./uiText.en.js";
import { PATTERNS_JA, TEXT_JA, UI_COPY_JA } from "./uiText.ja.js";
import { PATTERNS_TH, TEXT_TH, UI_COPY_TH } from "./uiText.th.js";
import { PATTERNS_VI, TEXT_VI, UI_COPY_VI } from "./uiText.vi.js";

export const UI_COPY = Object.freeze({
  "超新星合金": "超新星合金",
  "選一隻拍檔提升一星，保留現有融合進度。": "選一隻拍檔提升一星，保留現有融合進度。",
  "返回道具列表": "返回道具列表",
  "{name}　{n} 星": "{name}　{n} 星",
  "使用 1 份　{name}　{n} → {next} 星": "使用 1 份　{name}　{n} → {next} 星",
  "已提升一星": "已提升一星",
  "無可用合金或拍檔": "無可用合金或拍檔",
  "星等已變更或已達五星": "星等已變更或已達五星",
  "{n} / 5 星": "{n} / 5 星",
  "RANCH_JOURNAL_TITLE": "探索手帳",
  "STORY_BADGE": "裂縫觀測",
  "STORY_BADGE_LABEL": "開啟故事章節：裂縫觀測",
  "STORY_MENU": "故事章節",
  "STORY_MENU_HINT": "裂縫觀測與雜訊劇情",
  "STORY_AUTO": "自動",
  "STORY_SKIP": "跳過劇情",
  "STORY_LOG": "觀測紀錄",
  "FRIENDS_MENU": "好友與名片",
  "FRIENDS_MENU_HINT": "馴獸師代碼、好友申請與友誼切磋",
  "ACCOUNT_MENU": "帳號與雲端",
  "ACCOUNT_MENU_HINT": "遊客通行證、綁定帳號與雲端備份",
  "TAMER_OPEN_FRIENDS": "名片",
  "TAMER_OPEN_ACCOUNT": "同步",
  "RANCH_JOURNAL_ABOUT": "拍檔在打通的步道散步、相遇時，會撿到東西。",
  "RANCH_JOURNAL_EMPTY": "還沒撿到東西，晚點再來看。",
  "RANCH_JOURNAL_NONE": "等剛孵化的拍檔住進牧場，牠就會開始替你四處尋寶囉。",
  "RANCH_JOURNAL_FULL": "背包或錢包滿出來的戰利品會先寄放在這裡，清出空間隨時來領！",
  "RANCH_JOURNAL_COLLECT": "收下發現",
  "RANCH_JOURNAL_CLOSE": "繼續散步",
  "RANCH_JOURNAL_FOOD": "食物 ×2",
  "RANCH_JOURNAL_HERB": "草藥 ×1",
  "RANCH_JOURNAL_BITS": "位元幣 ×20",
  "RANCH_JOURNAL_RARE": "稀有發現：營養補給 ×1",
  "RANCH_JOURNAL_PARTNER": "拍檔",
  "RANCH_JOURNAL_PATH": "條步道已打通",
  "RANCH_JOURNAL_BLOCKED": "處同類接邊仍有阻隔",
  "RANCH_JOURNAL_SAVED": "已收進背包！",
  "RANCH_JOURNAL_FAILED": "保存沒成功，發現都還好好留著，待會再試一次吧。",
  "Zoom out ranch (overview)": "縮小牧場地圖（總覽）",
  "Zoom in ranch (detail)": "放大牧場地圖（近看）",
  "Pinch or scroll over the ranch to zoom": "雙指捏合或滾動滾輪，隨時切換近看與全景",
  "輕觸夥伴查看": "輕觸拍檔查看",
  "野生夥伴": "野生拍檔",
  "HUNT_RESULT_SAVE_RETRY": "儲存失敗。請留在結算頁，再按「返回牧場」重試。",
  "Your home roster is full. Your partner remains on the memory card.": "育成拍檔名單已滿，這隻拍檔先乖乖待在記憶卡裡！",
  "No partner in the roster.": "目前還沒有拍檔。",
  "One cage per hex. Rank opens 14–20. Overfill is allowed; extra partners stress more easily.": "每格六角地塊可放一座育成設施（隨階級開放至 20 格）。硬擠超過建議容納數也沒問題，但拍檔壓力會飆得比較快喔。",
  "RANCH_PREFETCH_PLANNING": "正在喚醒牧場拍檔…",
  "RANCH_PREFETCH_COMPLETE": "牧場拍檔已全數就位！",
  "RANCH_PREFETCH_PARTIAL": "其餘拍檔將在冒險途中陸續載入",
  "RANCH_PREFETCH_PROGRESS": "載入拍檔資料：{done}/{files} · {mib} MiB",

  "MODULE_LOAD_ERROR": "畫面載入卡住了，可能是剛更新版本或網路閃斷。請先保存再重新整理，你的牧場進度不會遺失！",
  "SCREEN_LOAD_ERROR": "畫面暫時打不開。請保存後重新載入，或先退回標題畫面。",
  "CAGE_SLOT_RANK_LOCKED": "第 {n} 格尚未開墾，馴獸師階級達 {rank} 即可解鎖！",
  // Ai-chan guide form setting (2026-11-03), PRODUCT_AUTHORED.
  "GUIDE_APPEARANCE_LABEL": "愛醬外觀",
  "GUIDE_APPEARANCE_HINT": "不管是小貓還是貓娘都是同一位愛醬，隨時都能切換陪你逛牧場！",

  // Display-only evolution thresholds. PRODUCT_AUTHORED, 2026-10-14.
  "DEX_CONDITIONS": "進化條件",
  "DEX_CONDITIONS_TOGGLE": "第 {branch} 進化分支",
  "DEX_CONDITIONS_RULES_ONLY": "參考進化門檻（實際進化仍會依階級、容量與養成狀況判定）。",
  "DEX_CONDITIONS_LIFETIME": "於壽命到期判定時觸發。",
  "DEX_CONDITIONS_NO_NUMERIC": "無額外數值門檻，達條件後自然觸發進化。",
  "DEX_CONDITIONS_LIMITS": "分支順位、馴獸師階級、牧場容量與血統皆會影響最終去向。",
  "DEX_CONDITIONS_GTE": "至少 {value}",
  "DEX_CONDITIONS_LTE": "至多 {value}",
  "DEX_CONDITIONS_PERCENT": "{value}%",
  "DEX_CONDITIONS_BATTLES": "{value} 場",
  "DEX_CONDITIONS_TIMES": "{value} 次",
  "DEX_CONDITION_VACCINE_ATTRIBUTE": "心輝聲望",
  "DEX_CONDITION_DATA_ATTRIBUTE": "黑鐵聲望",
  "DEX_CONDITION_VIRUS_ATTRIBUTE": "裂隙聲望",
  "DEX_CONDITION_DRAGON_ATTRIBUTE": "龍族點數",
  "DEX_CONDITION_BEAST_ATTRIBUTE": "獸族點數",
  "DEX_CONDITION_AQUATIC_ATTRIBUTE": "海淵族點數",
  "DEX_CONDITION_BIRD_ATTRIBUTE": "羽翼族點數",
  "DEX_CONDITION_INSECT_PLANT_ATTRIBUTE": "森羅族點數",
  "DEX_CONDITION_HOLY_ATTRIBUTE": "星靈族點數",
  "DEX_CONDITION_DARK_ATTRIBUTE": "幽冥族點數",
  "DEX_CONDITION_MACHINE_ATTRIBUTE": "機巧族點數",
  "DEX_CONDITION_MAX_HP": "最大生命值（HP）",
  "DEX_CONDITION_MAX_TP": "最大技力（TP）",
  "DEX_CONDITION_ATTACK": "攻擊",
  "DEX_CONDITION_DEFENSE": "防禦",
  "DEX_CONDITION_WISDOM": "智力",
  "DEX_CONDITION_SPEED": "速度",
  "DEX_CONDITION_HEAT_RESISTANCE": "耐熱",
  "DEX_CONDITION_COLD_RESISTANCE": "耐寒",
  "DEX_CONDITION_LIGHT_RESISTANCE": "耐光",
  "DEX_CONDITION_DARK_RESISTANCE": "耐暗",
  "DEX_CONDITION_THUNDER_RESISTANCE": "耐雷",
  "DEX_CONDITION_BATTLE_COUNT": "戰鬥次數",
  "DEX_CONDITION_EVOLUTION_WIN_PERCENT": "進化判定勝率",
  "DEX_CONDITION_REBIRTH_COUNT": "轉生次數",
  "DEX_CONDITION_CARE_MISTAKE_VALUE": "育成妨礙",
  "DEX_EVOLUTION": "進化候選",
  "DEX_ROUTE_RECORDED": "已有完成紀錄",
  "DEX_ROUTE_UNRECORDED": "尚無完成紀錄",
  "DEX_ROUTE_UNKNOWN": "紀錄未能確認",
  "DEX_NO_ROUTES": "此物種沒有候選路線。",
  "DEX_BURST": "覺醒（爆裂進化）",
  "DEX_BURST_NOTE": "成熟體在戰鬥中爆裂進化成以下覺醒體，戰鬥結束後變回成熟體。",
  "DEX_PLANNED": "神秘進化路線",
  "DEX_PLANNED_EVOLVE": "進化",
  "DEX_PLANNED_AWAKEN": "一段覺醒",
  "DEX_PLANNED_AWAKEN_2": "二段覺醒",
  "DEX_PLANNED_NOTE": "尚未現身的神秘形態，敬請期待後續開放！",
  "DEX_BURST_FROM": "戰鬥限定覺醒形態！由以下成熟體拍檔於實戰中引爆爆裂進化。",
  "DEX_BURST_TIER_1": "一段覺醒",
  "DEX_BURST_TIER_2": "二段覺醒",
  "DEX_BURST_METAL": "在牧場養到 100%，點頭上的徽記就能學會；碎片和金屬可以注入能量，UR 金屬一次充滿。",
  "BATTLE_BURST_GAUGE": "爆裂量表",
  "BATTLE_BURST_CALL": "爆裂進化！{name}",
  "BURST_UNLOCK_TOAST": "{name} 解鎖了覺醒形態：{form}！",
  "BATTLE_BURST_BUTTON": "爆裂進化",
  "BATTLE_BURST_BUTTON_FOR": "讓 {name} 爆裂進化",
  "AWAKENING_READY_TOAST": "{name} 可以覺醒了！點牠頭上的徽記",
  "NIGHT_DISTURBED_TOAST": "{name} 被吵醒了，有點不開心（育成妨礙）",
  "AWAKENING_LEARNED_TITLE": "學會爆裂進化！",
  "COCOON_KEY": "共鳴擊發",
  "COCOON_KEY_HINT": "連點 {taps} 次破繭！",
  "OVERDRIVE_ON": "臨界超載特訓：開啟中",
  "OVERDRIVE_OFF": "啟動臨界超載特訓",
  "OVERDRIVE_HEAT": "心核過熱度",
  "OVERDRIVE_HEAT_VALUE": "心核過熱 {heat}%",
  "OVERDRIVE_ABOUT": "每次籠舍訓練花 {cost} 位元幣，族點數 ×{low}～{high}，偶爾心核頓悟（四維一起成長）。",
  "OVERDRIVE_FATIGUED": "心核逆流後疲勞中，{seconds} 秒後才能再超載。",
  "OVERDRIVE_DANGER": "過熱超過 {limit}%！再超載會心核逆流，先到保健室或醫院旁降溫。",
  "OVERDRIVE_COOLING_INSIDE": "在恢復籠裡，過熱正快速消退。",
  "OVERDRIVE_COOLING_ADJACENT": "旁邊有保健室／醫院／花園／溫泉，降溫很快。",
  "OVERDRIVE_COOLING_BASE": "把訓練籠擺在保健室、醫院、花園或溫泉旁邊，降溫會快很多。",
  "OVERDRIVE_TOAST_BOOST": "{name} 超載特訓 ×{multiplier}！",
  "OVERDRIVE_TOAST_EPIPHANY": "{name} 心核頓悟！四維一起成長！",
  "OVERDRIVE_TOAST_BACKLASH": "{name} 心核逆流！這次訓練沒有加點，休息一下吧。",
  "OVERDRIVE_TOAST_NO_BITS": "位元幣不足，{name} 改為一般訓練。",
  "BATTLE_OVER_LIMIT_HINT": "長按：臨界超載",
  "BATTLE_OVER_LIMIT_LEFT": "臨界超載 {name} 剩 {seconds} 秒",
  "BATTLE_EXHAUSTED": "心核力竭 {seconds} 秒",
  "SPONSOR_TITLE": "贊助商對賭契約（選用）",
  "SPONSOR_REFUSED_NOT_ENOUGH_BITS": "位元幣不足押注，契約保留到下一場",
  "SPONSOR_REFUSED_DAILY_LIMIT": "今天已簽滿 {limit} 張契約，明天再來",
  "SPONSOR_REFUSED_OVER_CAP": "這場的押注上限是 {cap} 位元幣，契約保留到下一場",
  "SPONSOR_REFUSED_FOE_TOO_WEAK": "對手比你弱太多，贊助商不接單；契約保留到下一場",
  "SPONSOR_STARTED_BONUS": "贊助商看好對手：押金 {bits} 位元幣，賠率多 0.5 倍！",
  "SPONSOR_STARTED": "贊助商接單：押金 {bits} 位元幣已扣除",
  "SPONSOR_TODAY": "今日剩 {left}／{limit} 次",
  "SPONSOR_ARMED": "契約已簽：下一場生效",
  "SPONSOR_STAKE": "押注 {bits} 位元幣",
  "SPONSOR_STAKE_DOWN": "押注減少",
  "SPONSOR_STAKE_UP": "押注增加",
  "SPONSOR_NOTE": "勾選 1 張契約，押金在開打時扣除；失敗或中途離場則沒收。押注上限：自由對戰 {free}、頭銜賽 {title}、冠軍賽與數據競技場 {cup}。對手比你弱太多時贊助商不接單；對手比你強則多賠 0.5 倍。",
  "SPONSOR_NEED_BITS": "至少要有 {bits} 位元幣才能簽約。",
  "SPONSOR_HEART_GUARD_NAME": "心輝守護契約",
  "SPONSOR_HEART_GUARD_RULE": "不死一隻拍檔獲勝",
  "SPONSOR_HEART_GUARD_PAY": "成功 ×{payout}（{bits}）＋覺醒族點數 +15",
  "SPONSOR_IRON_RUSH_NAME": "黑鐵極速契約",
  "SPONSOR_IRON_RUSH_RULE": "60 秒內速勝",
  "SPONSOR_IRON_RUSH_PAY": "成功 ×{payout}（{bits}）＋金屬碎片 ×1",
  "SPONSOR_RIFT_GAMBIT_NAME": "裂隙狂徒契約",
  "SPONSOR_RIFT_GAMBIT_RULE": "對手強化 +20% 下獲勝",
  "SPONSOR_RIFT_GAMBIT_PAY": "成功 ×{payout}（{bits}）＋覺醒進度 +25%",
  "SPONSOR_WON": "契約達成！+{bits} 位元幣",
  "SPONSOR_LOST": "契約失敗，押金 {bits} 位元幣被沒收",
  "SPONSOR_GAIN_METAL": "獲得 {item} ×1",
  "SPONSOR_GAIN_POINTS": "{name} 覺醒族點數 +{points}",
  "SPONSOR_GAIN_PERCENT": "{name} 的「{form}」覺醒進度 +{percent}%",
  "WILD_INSTINCT_ELITE": "歷戰菁英",
  "WILD_INSTINCT_ANCESTOR": "先祖覺醒",
  "WILD_INSTINCT_ELITE_NOTE": "天生帶有 +15 本族覺醒點數與較高四維。",
  "PARTNER_GRADE": "資質",
  "FUSE": "融合",
  "CONFIRM FUSE": "確認融合",
  "FUSION_LOSE_LEVEL": "失去 Lv.{level} 拍檔",
  "FUSION_LOSE_STAR": "失去 ★{star} 拍檔",
  "FUSION_LOSE_BURST": "失去爆發形態",
  "FUSION_LOSE_BLOODLINE": "失去血統",
  "FUSION_LINE_MISMATCH": "不同進化線",
  "FIRST_PARTNER_STAYS": "最初的拍檔不能放生",
  "FUSION_ACTIVE_PARTNER": "主拍檔不能融合",
  "FUSION_NO_FODDER": "沒有同線拍檔",
  "FUSION_PICK": "選素材 {count}/{max}",
  "FUSION_LEFT": "剩 {exp} EXP",
  "FUSION_CRYSTALS": "+{count} 結晶",
  "FUSION_INHERIT": "傳承 {n} 項 +1",
  "STAR_LINE": "★{star} Lv.{level}／上限 Lv.{cap}",
  "STAR_METER": "升星 {points}/{need}",
  "STAR_FULL": "★ 最高",
  "FUSION_STAR_UP": "★{before} → ★{after}",
  "FUSION_CAPPED": "Lv.到上限，升星可再升",
  "STAR_UP_KICKER": "升星",
  "STAR_UP_META": "★{star}・等級上限 Lv.{cap}",
  "STAR_UP_META_POWER": "★{star}・上限 Lv.{cap}・3v3 戰力 +{power}%",
  "FUSION_POWER_BADGE": "3v3 戰力 +{power}%",
  "FUSION_POWER_DELTA": "3v3 戰力 +{before}% → +{after}%",
  "FUSION_DELTA_POWER_LABEL": "3v3 戰力",
  "FUSION_DELTA_VITAL_LABEL": "戰鬥 HP/TP",
  "FUSION_DELTA_LEVEL_LABEL": "同步等級",
  "FUSION_DELTA_STAR_LABEL": "星級進度",
  "FUSION_SAVE_FAILED": "存檔失敗，沒有融合",
  "LOOP_GO_BATTLE": "前往對戰",
  "LOOP_GO_HUNT": "去狩獵",
  "LOOP_GO_ROSTER": "去強化拍檔",
  "LOOP_RETRY_BATTLE": "調整戰術重戰",
  "FUSION_COMBAT_VITAL": "戰鬥 HP/TP +{before}% → +{after}%",
  "FUSION_BREAKTHROUGH_UNLOCK": "解鎖突破 Lv.{level}",
  "FUSION_READY_COUNT": "融合（{count}）",
  "ROSTER_FILTER_ALL": "全部",
  "ROSTER_FILTER_FUSABLE": "可融合（{count}）",
  "ROSTER_FILTER_STARS": "依星等",
  "ROSTER_FUSE_BADGE": "可融 ×{count}",
  "ROSTER_FILTER_EMPTY_FUSABLE": "目前沒有可融合的拍檔，去狩獵抓同線素材吧！",
  "FUSION_SAFE_PICK": "安全一鍵全選",
  "FUSION_CLEAR_PICK": "取消全選",
  "FUSION_SWAP_HEAD": "發現更高資質（{grade}）同線素材：{name}",
  "FUSION_SWAP_HINT": "建議改以 {grade} 資質為本體培育，避免消耗高資質拍檔！",
  "FUSION_SWAP_ACTION": "互換本體",
  "FUSION_DELTA_LEVEL": "同步等級",
  "FUSION_DELTA_VITAL": "戰鬥 HP/TP",
  "FUSION_DELTA_STAR": "升星進度",
  "FUSION_DELTA_BONUS": "突破／加成",
  "FUSION_GO_HUNT_CTA": "去狩獵補素材",
  "FUSION_DONE_CLOSE": "完成關閉",
  "FUSION_SHEET_CLOSE": "關閉融合",
  "FUSION_TOAST_SUCCESS": "融合成功！{summary}",
  // GROWTH_COMPASS_LOCK_WORKBENCH_20261227
  "FUSION_LOCKED": "已鎖定保護",
  "PARTNER_LOCK_ON": "已鎖定",
  "PARTNER_LOCK_OFF": "鎖定",
  "PARTNER_LOCK_BADGE": "已鎖定保護",
  "COMPASS_HEAD_NEXT": "下一步怎麼變強？選一條立刻去",
  "COMPASS_HEAD_CAPPED": "目前卡等級上限！先去「升星」突破",
  "COMPASS_TAP_HINT": "點一下直達",
  "COMPASS_LEVEL_TITLE": "提升同步等級",
  "COMPASS_LEVEL_WHERE": "打同步之塔 →",
  "COMPASS_LEVEL_EFFECT": "效果：+戰力・血量",
  "COMPASS_LEVEL_CAPPED_TAG": "已達上限",
  "COMPASS_STAR_TITLE_FUSE": "同系融合升星",
  "COMPASS_STAR_TITLE_HUNT": "抓同系來升星",
  "COMPASS_STAR_WHERE_FUSE": "去融合（{count} 隻）→",
  "COMPASS_STAR_WHERE_HUNT": "去狩獵抓同系 →",
  "COMPASS_STAR_EFFECT": "效果：上限 Lv.{cap}",
  "COMPASS_STAR_EFFECT_MAX": "已解鎖最高上限",
  "HUNT_RESULT_SAFE_QUICK_FUSE": "安全速融（{count}）",
  "HUNT_WB_TITLE": "整理融合",
  "HUNT_WB_DUAL_PILL": "記憶卡 ⇄ 籠舍",
  "HUNT_WB_KEEP_BASE": "保留主體",
  "HUNT_WB_CONSUME_FODDER": "消耗素材",
  "HUNT_WB_POOL_HOME": "籠舍",
  "HUNT_WB_SHORT_CARD": "卡",
  "HUNT_WB_SHORT_HOME": "籠",
  "HUNT_WB_PICK_BASE_HINT": "點下方選主體",
  "HUNT_WB_PICK_FODDER_HINT": "點下方勾選素材",
  "HUNT_WB_SWAP": "主體與素材互換",
  "HUNT_WB_CAP_UP": "上限→Lv.{cap}",
  "HUNT_WB_POWER_GAIN": "戰力 +{delta}%",
  "HUNT_WB_VITAL_GAIN": "血量 +{delta}%",
  "HUNT_WB_IDLE_PREVIEW": "Lv.{level}/{cap} · 選下方同系素材預覽",
  "HUNT_WB_TAB_CARD": "記憶卡（{count}）",
  "HUNT_WB_TAB_HOME": "籠舍（{count}）",
  "HUNT_WB_GUIDE_BASE": "點選下方任一隻 → 設為「保留主體」",
  "HUNT_WB_GUIDE_FODDER": "點選下方同系 → 加入「消耗素材」（已鎖定不可吃）",
  "HUNT_WB_IS_BASE": "目前主體",
  "HUNT_WB_PICKED_FODDER": "已選素材 ✓",
  "HUNT_WB_TAP_SET_BASE": "點此設為主體",
  "HUNT_WB_SAME_SPECIES": "同種 ×1.0",
  "HUNT_WB_LOWER_LINE": "同系 ×0.6",
  "HUNT_WB_BACK": "返回結算",
  "HUNT_WB_CONFIRM": "確認融合（保留 {base}）",
  "HUNT_WB_SUCCESS": "融合成功！{base} 升至 ★{star}・Lv.{level}（+{exp} EXP）",
  "HUNT_FUSION_IS_BASE": "目前主體",
  "HUNT_FUSION_STAGED_BASE": "已保留為融合主體",
  "HUNT_TAG_FUSABLE": "同線可融合",
  "HUNT_TAG_NEW_ROLE": "新入隊戰力",
  "HUNT_CARD_HUD": "已抓 {count} 隻 · {used}/{max} G",
  "HUNT_CARD_HUD_FULL": "記憶卡已滿 · {used}/{max} G",
  "HUNT_RESULT_HARVEST_TITLE": "本趟狩獵收穫",
  "HUNT_RESULT_CAUGHT_COUNT": "帶回 {count} 隻",
  "HUNT_RESULT_FUSED_COUNT": "已直融 {count} 隻",
  "HUNT_RESULT_STAT_CATCHES": "記憶卡",
  "HUNT_RESULT_STAT_BITS": "連攜獎勵",
  "HUNT_RESULT_STAT_TAMER_EXP": "馴獸師 EXP",
  "HUNT_RESULT_AUTO_FUSE": "安全一鍵直融（{count} 隻 · +{exp} EXP）",
  "HUNT_RESULT_AUTO_FUSE_NOTE": "自動保留 S 級、新圖鑑與異變體",
  "HUNT_RESULT_DIRECT_FUSE": "直融",
  "HUNT_RESULT_DIRECT_RELEASE": "釋放",
  "HUNT_RESULT_QUICK_FUSE_HINT": "直融 → {base} +{exp} EXP",
  "HUNT_RESULT_NEW_SPECIES": "NEW",
  "HUNT_RESULT_RENAME_OPEN": "改名",
  "HUNT_RESULT_RENAME_CLOSE": "收起改名",
  "HUNT_RESULT_HOME_TOGGLE": "牧場現有拍檔（{count} 隻）",
  "HUNT_RESULT_ALL_HANDLED": "本次捕獲已全數處理完成，可立即保存返回或再獵一場！",
  "HUNT_RESULT_HUNT_AGAIN": "確認並再獵一場",
  "HUNT_RESULT_RANCH_OVER": "牧場容量超出上限，請先直融或放生！",
  "DIAG_TITLE": "下場翻盤線索",
  "DIAG_WIN_TITLE": "賽場亮點",
  "DIAG_TP_DRY": "{name} 打到後段沒力出招（空轉 {sec} 秒）— 改用「普通攻擊」省 TP 或帶張回氣支援卡試試！",
  "DIAG_EARLY_KO": "{name} 開局第 {sec} 秒就被集火倒下 — 改配「支援優先」、護盾／治療卡，或融合升星扛前排！",
  "DIAG_NO_RESONANCE": "隊伍還沒湊出陣營共鳴 — 換 2 位同陣營或三陣營各 1 位就能點燃整隊光環！",
  "DIAG_STAR_CAPPED": "{name} 已經頂到 ★{star} 上限（Lv.{cap}）囉 — 找同系拍檔融合升星就能再破關！",
  "DIAG_CLOSE_FIGHT": "只差一點點！已經轟掉對手 {pct}% 血量，微調戰術或抓準支援卡時機就能翻盤！",
  "DIAG_WIN_RESONANCE": "陣營共鳴點燃全隊氣勢，彼此掩護默契滿分！",
  "DIAG_WIN_MVP": "{name} 火力全開，獨力轟出 {dmg} 傷害扛起全場！",
  "DIAG_WIN_CARDS": "關鍵時刻打出的 {n} 張支援卡漂亮扭轉戰局！",
  "DIAG_WIN_CLUTCH": "千鈞一髮！隊伍頂著殘血咬牙逆轉，贏得超驚險！",
  "DIAG_WIN_DOMINANT": "全員氣勢如虹，幾乎無傷漂亮完勝這場對決！",
  "DIAG_EVO_GATE_CROSSED": "{name} 突破 Lv.{level} 進化門檻了！回牧場看看牠的新變化吧！",
  "CHALLENGE_RULE_SAFE": "落敗保留已拾取戰利品・可隨時帶回",
  "CHALLENGE_THREAT_LINE": "第 1 波：敵 ×1・第 3 波起 3 敵・第 4 波起逐波強化",
  "CHALLENGE_TEAM_RESONANCE": "陣營共鳴：{label}",
  "CHALLENGE_NO_RESONANCE": "未觸發陣營共鳴（同陣營 2 隻，或三陣營各 1 隻）",
  "TAMER_UPGRADE_SHORT": "強化馴獸師",
  "TAMER_LADDER_TITLE": "馴獸師晉升階梯",
  "TAMER_LADDER_NEXT": "下一階 Lv.{level}（{rank}）",
  "TAMER_LADDER_MAX": "已達最高階級",
  "TAMER_LADDER_CRYSTALS": "經驗結晶 {count}",
  "TAMER_LADDER_POINTS": "未配天賦 {free} 點",
  "TAMER_LADDER_CTA": "結晶升級＆天賦網",
  "DATA_ARENA_SIDE_TAG": "手動接力支線",
  "JOURNEY_NO_TEAM_HINT": "目前還沒有可出戰的拍檔（培育蛋孵化後即可出戰，或先去狩獵捉第一隻拍檔）。",
  "JOURNEY_NO_TEAM_CTA": "前往狩獵捉拍檔",
  "BATTLE_CARD_LOG": "支援卡【{name}】：{effect}",
  "PVP_ADVANCED_MANUAL": "進階：手動交換隊伍代碼",
  "supply:vigor": "元氣飲",
  "supply:snack": "親密零食",
  "supply:growth": "成長粉",
  "supply:sleep": "安眠香",
  "supply:vigor:effect": "HP、TP 補滿",
  "supply:snack:effect": "+{value} 親密",
  "supply:growth:effect": "+{value}% 成長・2 小時",
  "supply:sleep:effect": "今晚不受妨礙",
  "SUPPLY_BUY": "買",
  "SUPPLY_USE": "使用",
  "SUPPLY_STARTED": "已啟用",
  "SUPPLY_ACTIVE_MINUTES": "剩 {minutes} 分",
  "SUPPLY_NO_BITS": "金幣不足",
  "SUPPLY_STACK_FULL": "已達 99 個",
  "SUPPLY_NONE_OWNED": "沒有這個補品",
  "SUPPLY_NO_EFFECT": "現在用了沒效果",
  "SUPPLY_ALREADY_ACTIVE": "已在生效",
  "SUPPLY_NOT_AVAILABLE": "現在不能使用",
  "supply:power": "力量錠",
  "supply:guard": "鐵壁錠",
  "supply:gale": "疾風錠",
  "supply:sync": "同步飲",
  "supply:power:effect": "下一場攻擊 +1 階",
  "supply:guard:effect": "下一場防禦 +1 階",
  "supply:gale:effect": "下一場速度 +1 階",
  "supply:sync:effect": "下一場同步 EXP +{value}%",
  "SUPPLY_CARRIED": "裝在 {name}",
  "SUPPLY_UNEQUIP": "卸下",
  "SUPPLY_CARRIED_BATTLES": "裝在 {name}・剩 {n} 場",
  "SUPPLY_PARTLY_USED": "已用過，打完才能換",
  "SUPPLY_NOT_BATTLE": "這個不能裝在拍檔身上",
  // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B: the 高級 kinds, the 高資質誘餌, 行商 and 萃取.
  "supply:grade-lure": "高資質誘餌",
  "supply:grade-lure:effect": "下次狩獵 S・A 機率 ×2",
  "SUPPLY_LURE_SET": "下次狩獵生效",
  "TALENT_NOT_OPEN": "還沒學會這個天賦",
  "FUSION_EXTRACT": "萃取",
  "FUSION_EXTRACT_PREVIEW": "萃取 → {items}",
  "FUSION_EXTRACTED": "萃取完成：{items}",
  "WILD_INSTINCT_ANCESTOR_NOTE": "天生帶有第一階段覺醒進度 +40% 與一種天然血統。",
  "AWAKENING_LEARNED_NOTE": "對戰時量表集滿，就能爆裂進化成牠",
  "AWAKENING_TITLE": "覺醒之路",
  "AWAKENING_TIER_1": "一段",
  "AWAKENING_TIER_2": "二段",
  "AWAKENING_STATE_LEARNED": "已學會",
  "AWAKENING_STATE_READY": "可以覺醒！",
  "AWAKENING_STATE_RAISING": "養成中",
  "AWAKENING_HINT_CAGES": "到 {cages} 訓練",
  "AWAKENING_HINT_BATTLES": "再打 {count} 場對戰",
  "AWAKENING_HINT_BATTLES_TOTAL": "對戰 {count} 場",
  "AWAKENING_HINT_WINS": "多贏幾場（勝率要過半）",
  "AWAKENING_HINT_VIA": "先學會 {name}",
  "AWAKENING_HINT_STARS": "需要心核星章 ×{count}",
  "AWAKENING_HINT_TAP": "回牧場點牠頭上的徽記",
  "AWAKENING_FEED": "注入能量",
  "AWAKENING_FEED_ITEM": "{name} +{amount}%",
  "AWAKENING_FEED_FILL": "{name}：一次充滿",
  "AWAKENING_ENERGY_FULL": "能量已滿，剩下靠訓練和對戰",
  "AWAKENING_SET_TARGET": "設為目標",
  "AWAKENING_TARGET": "目標",
  "AWAKENING_TRANSCEND": "心核超越",
  "AWAKENING_TRANSCEND_HINT": "羈絆夠高時，用 1 個金屬點亮 1 顆星章",
  "AWAKENING_TRANSCEND_BOND": "羈絆再高一點才能超越",
  "AWAKENING_LOOK": "切換覺醒姿態",
  "AWAKENING_LOOK_BASE": "平常的樣子",
  "AWAKENING_LOOK_ON": "牧場外觀",
  "BLOODLINE_PERK_emma": "艾瑪：量表集得更快",
  "BLOODLINE_PERK_beta": "貝塔：爆裂後不會虛弱",
  "BLOODLINE_PERK_chronoOre": "時晶：爆裂時間更長",
  "BLOODLINE_PERK_chronoMetal": "時鋼：爆裂時回復生命",
  "BLOODLINE_PERK_chronoAlloy": "時輪：爆裂時出手更快",
  "BLOODLINE_PERK_supernova": "星核：爆裂威力更強",
  "DEX_IMAGE_MISSING": "圖像暫缺",
  "DEX_STAGE": "成長階段",
  "DEX_ALL": "全部",
  "DEX_EGG_INDEX": "培育蛋孵化名錄（不計入常規圖鑑完成度）。",
  "DIAGNOSTIC_TITLE": "系統診斷",
  "DIAGNOSTIC_DOWNLOAD": "匯出診斷紀錄",
  "DIAGNOSTIC_HINT": "僅記錄最近 32 筆技術日誌以供排錯，不含玩家個資或存檔，也不會上傳。你同意的遊玩分析另見「資料分析」。",
  "DIAGNOSTIC_READY": "診斷檔已匯出，請於瀏覽器下載清單查看。",
  "DIAGNOSTIC_FAILED": "診斷檔匯出失敗，請再試一次。",
  "ANALYTICS_TITLE": "資料分析",
  "ANALYTICS_PROMPT_TITLE": "幫忙改善遊戲？",
  "ANALYTICS_PROMPT_BODY": "匿名記錄遊玩步驟（例：完成教學、關卡勝敗），不含名字、聊天與存檔。可隨時在設定關閉。",
  "ANALYTICS_ALLOW": "同意",
  "ANALYTICS_DENY": "不要",
  "ANALYTICS_SWITCH": "匿名遊玩分析",
  "ANALYTICS_HINT": "只記錄遊玩步驟與載入錯誤，不含名字、聊天與存檔。",
  "ANALYTICS_ID": "分析 ID：{id}…",
  "ANALYTICS_RESET_ID": "重設分析 ID",
  "ANALYTICS_RESET_DONE": "已換成新的分析 ID。",
  "ANALYTICS_ON_DONE": "已開啟，謝謝。",
  "ANALYTICS_OFF_DONE": "已關閉，分析 ID 已刪除。",
  "ANALYTICS_NOT_SAVED": "這台裝置無法保存選擇，只在本次有效。",
  "ANALYTICS_POLICY": "隱私權政策",
  "PLAYTEST_FEEDBACK_TITLE": "試玩回饋",
  "PLAYTEST_FEEDBACK_OPEN": "填寫匿名試玩回饋",
  "PLAYTEST_FEEDBACK_HINT": "不需帳號與個資，約 30 秒就能回報體感、UI 或問題。",
  "PLAYTEST_FEEDBACK_LEAD": "這份回饋會匿名送交開發團隊，協助調整公開試玩體驗。",
  "PLAYTEST_FEEDBACK_PRIVACY": "請勿在備註填寫真實姓名、Email、電話或任何個人資料。",
  "PLAYTEST_FEEDBACK_RATING_LABEL": "目前遊玩體驗評分",
  "PLAYTEST_FEEDBACK_CAT_LABEL": "回饋主題",
  "PLAYTEST_FEEDBACK_CAT_FUN": "玩法樂趣",
  "PLAYTEST_FEEDBACK_CAT_UI": "介面與操作",
  "PLAYTEST_FEEDBACK_CAT_BUG": "錯誤回報",
  "PLAYTEST_FEEDBACK_CAT_DIFFICULTY": "節奏與難度",
  "PLAYTEST_FEEDBACK_CAT_OTHER": "其他建議",
  "PLAYTEST_FEEDBACK_NOTE_LABEL": "補充說明（選填，最多 300 字）",
  "PLAYTEST_FEEDBACK_NOTE_PLACEHOLDER": "可寫下最喜歡的部分或卡住的畫面…",
  "PLAYTEST_FEEDBACK_SUBMIT": "送出回饋",
  "PLAYTEST_FEEDBACK_THANKS": "已收到你的匿名回饋，謝謝參與試玩！",
  "PLAYTEST_FEEDBACK_FAILED": "回饋暫時無法送出，請稍後再試。",
  "PLAYTEST_FEEDBACK_COOLDOWN": "剛剛已送出過回饋，請稍候 1 分鐘再填寫。",
  "HUD_CURRENCIES": "持有資產",
  "HUD_PREVIEW": "搶先看",
  "HUD_DIAMOND_TITLE": "鑽石補給站",
  "HUD_DIAMOND_OPEN": "查看鑽石資訊（儲值商店籌備中）",
  "HUD_DIAMOND_UNAVAILABLE": "鑽石儲值商店尚在籌備中，目前不會進行任何實際扣款。",

  "ENTER_GAME": "進入遊戲",
  "OPENING_ART_PENDING": "畫面仍在連線中，先跟著文字展開旅程吧！",
  "OPENING_TEXT_FIRST": "先讀劇情",
  "OPENING_RETURN": "返回標題",
  "FIELD_LOAD_START": "正在與牧場中的拍檔連線…",
  "FIELD_LOAD_ART": "正在與牧場中的拍檔連線…",
  "FIELD_LOAD_RETRY": "重新載入牧場",
  "FIELD_LOAD_RETURN": "保存並返回標題",
  "BATTLE_LOAD_ERROR_TUTORIAL": "對戰場地載入失敗。請保存並返回標題，再選擇繼續遊戲。",
  "FIELD_LOAD_RELOAD": "保存並重新載入遊戲",
  "FIELD_LOAD_TIMEOUT": "載入時間過長。請重試，或保存並重新載入遊戲。",
  "FIELD_LOAD_CANCELLED": "載入已取消，遊戲進度仍保留。",
  "FIELD_LOAD_ERROR": "牧場未能載入。請重試，或保存並重新載入遊戲。",
  "FIELD_LOAD_SAVE_FAILED": "保存未完成，已留在目前畫面。請重試或匯出進度。",
  "FIELD_LOAD_STALLED": "下載已停止回應。請重試，或保存並重新載入遊戲。",
  "HUNT_FEEDBACK_FALLBACK_NOTICE": "道具外觀素材未就緒，已切換為簡易圖形。",
  "HUNT_FEEDBACK_RETRY_BUTTON": "重試載入",
  "HUNT_FEEDBACK_RETRYING": "正在重試…",
  "LOAD_PROGRESS_LABEL": "載入進度",
  "LOAD_STEP_ENGINE": "畫面引擎",
  "LOAD_STEP_FACILITIES": "牧場設施",
  "LOAD_STEP_PARTNERS": "拍檔",
  "LOAD_STEP_SCENE": "準備場景",
  "LOAD_STEP_ARENA": "對戰場地",
  "LOAD_STEP_FIGHTERS": "參賽拍檔",
  "LOAD_STEP_EFFECTS": "招式特效",
  "EXPANSION_TITLE": "牧場擴建藍圖",
  "EXPANSION_LEAD": "在牧場南側新闢兩排熱土，一口氣增加 10 格設施空間！",
  "EXPANSION_MAP_CURRENT": "現有牧場",
  "EXPANSION_MAP_ANNEX": "南側新區 +10 格",
  "EXPANSION_POINT_RULES": "完整相容所有育成設施，就連超大型競技場也擺得下。",
  "EXPANSION_POINT_TRAINING": "拍檔可自由搬運進出，照常觸發設施特訓與互動。",
  "EXPANSION_POINT_CAPACITY": "拍檔收容上限維持 16 隻；設施分散擺放後更寬敞，壓力更不易爆表。",
  "EXPANSION_POINT_MORE": "更遠處的封印地塊將於未來版本陸續解禁！",
  "EXPANSION_STATUS_TITLE": "開墾進度：尚未開放",
  "EXPANSION_STATUS_NOTE": "南側擴建區即將開放，敬請期待！你目前的牧場配置完全不受影響。",
  "EXPANSION_INTEREST_CTA": "開放時通知我（表態興趣，不扣款）",
  "EXPANSION_INTEREST_DONE": "已記錄匿名興趣（無真實付費或扣款）。謝謝！",
  "EXPANSION_UNAVAILABLE": "尚未開放",
  "EXPANSION_CLOSE": "關閉",
  "EXPANSION_VIEW": "查看擴充",
  "EXPANSION_VIEW_BADGE": "+10 格",
  "EXPANSION_VIEW_LABEL": "查看牧場擴充：下方 10 格尚未開放",
  "EXPANSION_EDIT_LOCKED_LABEL": "擴充區 · 尚未開放",
  "EXPANSION_EDIT_LOCKED_GRID": "擴充區格位（尚未開放）",

  "CODE_PASTE": "貼上代碼",
  "CODE_PASTED": "已貼上代碼。",
  "CODE_PASTE_MANUAL": "請長按代碼欄位，使用貼上指令。",
  "CODE_PASTE_EMPTY": "剪貼簿沒有文字；可以在代碼欄位手動貼上。",
  "CODE_COPY": "複製通訊碼",
  "CODE_COPIED": "已複製通訊碼。",
  "CODE_COPY_MANUAL": "無法自動複製，已選取通訊碼；請長按或使用複製指令。",
  "TEAM_PICK_HINT": "請選擇 1 至 3 隻拍檔。",
  "TEAM_SELECTED": "目前選擇的隊伍",
  "TEAM_LOCKED": "此通訊碼鎖定的我方隊伍",
  "TEAM_OPPONENT_LOCKED": "此通訊碼鎖定的對方隊伍",
  "TEAM_EXCHANGE_RESET": "隊伍或邀請已更改，舊通訊碼已從此畫面清除。請重新交換雙方通訊碼。",
  "LINK_LOCAL_ONLY": "交換雙方通訊碼後，各自同步重現同一場熱血對決！",
  "LINK_STEP_1": "① 房主排陣，產生並送出邀請碼。",
  "LINK_STEP_2": "② 對手貼上邀請碼並排陣，回傳應戰碼。",
  "LINK_STEP_3": "③ 房主讀取應戰碼鎖定陣容，雙方立刻開打！",
  "LINK_READ_REPLY": "讀取應戰碼並鎖定陣容",
  "LINK_START_LOCAL": "通訊碼確認完畢，立刻開戰！",
  "PASSWORD_LOCAL_STEPS": "挑選王牌生成隊伍密碼（自動帶入 A 隊），再貼上朋友的密碼到 B 隊就能直接切磋！密碼會封存當下的最強狀態。",
  "PASSWORD_TEAM_LOCKED": "A 隊封存陣容",
  "BACKUP_DOWNLOAD": "下載存檔備份",
  "BACKUP_HINT": "將完整的牧場存檔匯出到本機留存，換裝置或重裝前建議先備份一份！",
  "BACKUP_PENDING_READY": "最新進度已通過校驗並開始下載，原存檔未受影響。",
  "BACKUP_STORED_READY": "牧場存檔備份已通過校驗並開始下載！",
  "BACKUP_FAILED": "暫時無法下載備份檔，請確認已有存檔後再試一次。",
  "BACKUP_IMPORT": "匯入本機備份檔（JSON）",
  "BACKUP_IMPORT_HINT": "選擇先前匯出的 .json 存檔備份來還原進度；系統會先驗證檔案格式與大小，確認後才覆寫目前存檔。",
  "BACKUP_IMPORT_CONFIRM_TITLE": "確定匯入此備份存檔？",
  "BACKUP_IMPORT_CONFIRM_BODY": "這份備份檔已通過格式校驗。套用後會覆寫這台裝置目前的進度並重新載入遊戲（原存檔會保留一份復原備份）。",
  "BACKUP_IMPORT_CONFIRM_OK": "套用備份並重載",
  "BACKUP_IMPORT_SUCCESS": "備份檔已匯入並通過校驗，正在重新載入遊戲…",
  "BACKUP_IMPORT_INVALID": "這不是有效的牧場存檔備份檔，原存檔未受任何影響。",
  "BACKUP_IMPORT_TOO_LARGE": "檔案超過 64 KB 存檔上限，已取消匯入，原存檔未受影響。",
  "BACKUP_IMPORT_READ_FAILED": "無法讀取選擇的檔案，請再試一次。",
  "BACKUP_IMPORT_FAILED": "無法寫入還原後的存檔，原存檔未受影響。",
  "SAVE_LAST_SUCCESS": "上次保存時間：{time}",
  "SAVE_NO_SUCCESS": "本次遊玩尚未手動保存。",
  "SAVE_PENDING": "正在寫入牧場紀錄…",
  "SAVE_SIZE_USAGE": "存檔容量：{used} KB／上限 {budget} KB",
  "SAVE_SIZE_HIGH": "存檔容量快滿了，建議先下載一份備份以防萬一！",
  "STORAGE_PERSISTED": "瀏覽器已開啟長期保存保護；為了雙重保險，仍建議偶爾下載存檔備份。",
  "STORAGE_NOT_PERSISTED": "瀏覽器空間不足時可能會清理暫存，建議偶爾下載存檔備份，或加入主畫面更安心！",

  "MUSIC_RAISING_PICK": "育成場景 BGM",
  "MUSIC_RAISING_PICK_HINT": "用於育成首頁與飼育場編輯；教學也使用此選擇。",
  "MUSIC_BATTLE_PICK": "對戰場景 BGM",
  "MUSIC_BATTLE_PICK_HINT": "用於一般對戰、決賽與資料競技場；勝敗結果音樂不變。",
  "MUSIC_SCENE_DEFAULT": "依場景預設",
  "MUSIC_SCENE_DEFAULT_HINT": "保留原本各場景的配樂安排。",
  "MUSIC_SCENE_PICK_NOTE": "選擇會自動保存。目前場景立即換曲，其他場景在進入時套用；不會解除靜音。",
  "MUSIC_TEST_SFX": "試聽音效",
  "MUSIC_VOLUME": "背景音樂",
  "MUSIC_VOLUME_HINT": "首頁、育成、探索與對戰音樂。",
  "MUSIC_GESTURE_NOTE": "點擊或按鍵後播放音樂；切到背景時暫停。",
  "TITLE_BACKGROUND_LOADING": "背景載入中，您仍可開始遊戲。",
  "TITLE_BACKGROUND_ERROR": "背景未能載入，您仍可開始遊戲。",
  "TITLE_BACKGROUND_RETRY": "重試背景",
  "RESIDENT_ART_LOADING": "正在載入拍檔外觀…",
  "RESIDENT_ART_ERROR": "拍檔外觀載入失敗，遊戲資料仍保留。",
  "RESIDENT_ART_RETRY": "重試外觀",
  "OPENING_COMIC_LOADING": "正在載入故事…",
  "GATE_FUSION_MATCH_COUNT": "可融合 ×{count}",
  "GATE_FUSION_TARGETS": "可刷同線素材 → {partners}",
  "GATE_WILD_HABITAT": "棲息野生（共 {count} 種）",
  "GATE_WILD_MORE": "+{count} 種",
  "HUNT_WEATHER_CLEAR": "天氣平穩",
  "HUNT_WEATHER_RAIN": "下雨",
  "HUNT_WEATHER_STORM": "雷雨",
  "HUNT_WEATHER_FOG": "起霧",
  "HUNT_WEATHER_SNOW": "大雪",
  "HUNT_WEATHER_SUN": "烈日",
  "HUNT_WEATHER_SAND": "沙塵暴",
  "HUNT_WEATHER_ASH": "火山灰",
  "HUNT_WEATHER_DUST": "礦塵",
  "HUNT_WEATHER_UNTIL": "到 {time}",
  "HUNT_WEATHER_ONLY": "這種天氣才會出現",
  "HUNT_WEATHER_MORE": "這種天氣較常出現",
  "WAVE_DEBRIEF_TITLE": "本趟挑戰結算",
  "WAVE_DEBRIEF_NEW_BEST": "最佳紀錄",
  "WAVE_DEBRIEF_BITS": "+{bits} 位元幣",
  "WAVE_DEBRIEF_ITEMS": "道具 ×{count}",
  "WAVE_DEBRIEF_SYNC_EXP": "隊伍獲得同步經驗 +{exp}",
  "WAVE_DEBRIEF_LEVEL_UP": "{name} Lv.{before}→Lv.{after}",
  "WAVE_DEBRIEF_CAPPED": "{name} 已達星級上限（建議融合升星）",
  "WAVE_DEBRIEF_DISMISS": "關閉結算",
  "RANCH_FUSION_STAR_UP": "可升星融合（{count}）",
  "RANCH_FUSION_AVAILABLE": "可融合（{count}）",
  "RANCH_STAR_CAPPED": "達星級上限",
  "BATTLE_COMBO_HIT": "{count} 連擊！",
  "BATTLE_SPEED_TOGGLE": "切換戰鬥速度（目前 {speed}x）",
  "WAVE_STREAK_NEXT": "同步 ×{now} → 下波 ×{next}",
  "WAVE_DEBRIEF_STREAK": "連戰加成 +{percent}%",
  "PARTNER_IDENTITY_TITLE": "個體養成履歷",
  "PARTNER_ARCHETYPE_TANK": "堅壁守護者",
  "PARTNER_ARCHETYPE_STRIKER": "強襲猛將",
  "PARTNER_ARCHETYPE_CASTER": "秘術智囊",
  "PARTNER_ARCHETYPE_SPEED": "疾風先鋒",
  "PARTNER_ARCHETYPE_BALANCED": "均衡旅伴",
  "PARTNER_TRAIT_TANK": "穩若磐石的守護體格",
  "PARTNER_TRAIT_STRIKER": "一馬當先的強襲猛將",
  "PARTNER_TRAIT_CASTER": "洞悉戰局的秘術智囊",
  "PARTNER_TRAIT_SPEED": "快如閃電的疾風先鋒",
  "PARTNER_TRAIT_BALANCED": "攻守兼備的可靠旅伴",
  "PARTNER_CARE_PHRASE_CLEAN": "細心照料",
  "PARTNER_CARE_PHRASE_LIVELY": "自在奔放的培育",
  "PARTNER_STORY_REBIRTH": "歷經 {rebirths} 次轉生淬鍊出{trait}，無論戰局多險惡都與你並肩作戰。",
  "PARTNER_STORY_VETERAN": "在{care}下長成{trait}，已陪你贏下 {wins} 場勝利，是默契十足的老戰友。",
  "PARTNER_STORY_BONDED": "最喜歡待在你身邊的{trait}，已經陪你走過 {battles} 場實戰、累積滿滿回憶。",
  "PARTNER_STORY_BONDED_CALM": "特別黏你的{trait}，在牧場裡總是滿眼期待，隨時準備好陪你出征！",
  "PARTNER_STORY_SCRAPPY": "雖然培育路上偶爾調皮出點小狀況，仍憑著拚勁長成{trait}，累積了 {battles} 場實戰歷練。",
  "PARTNER_STORY_FIGHTER": "以{trait}的姿態在實戰中快速成長，已經累積 {battles} 場出戰經驗（拿下 {wins} 勝）。",
  "PARTNER_STORY_ROOKIE": "剛展開牧場生活的新拍檔，眼神充滿好奇，正等著跟你踏出第一場冒險！",
  "PARTNER_MILESTONE_CARE_PERFECT": "細心養成",
  "PARTNER_MILESTONE_DEEP_BOND": "摯友羈絆",
  "PARTNER_MILESTONE_VETERAN": "常勝主力",
  "PARTNER_MILESTONE_REBIRTH": "轉生傳承",
  "EVOLUTION_COMPASS_PIN": "追蹤",
  "EVOLUTION_COMPASS_PINNED": "追蹤中",
  "EVOLUTION_PIN_UNKNOWN": "未發現分支",
  "EVOLUTION_PIN_CHIP_SYNC": "{target} · 差同步 Lv.{need}",
  "EVOLUTION_PIN_CHIP_READY": "{target} · 條件達標！",
  "EVOLUTION_PIN_CHIP_GAP": "{target} · {label}差 {gap}",
  "EVOLUTION_PIN_CHIP_LTE": "{target} · {label}≤{max}",
  "PARTNER_TACTIC_0": "必殺優先",
  "PARTNER_TACTIC_1": "普通攻擊",
  "PARTNER_TACTIC_2": "支援優先",
  "PARTNER_CARE_PERFECT": "細心照料（0 失誤）",
  "PARTNER_CARE_MISTAKES": "照料失誤 {count}",
  "PARTNER_BOND_DEEP": "羈絆深厚 {value}",
  "PARTNER_BOND_CLOSE": "親密度 {value}",
  "PARTNER_BATTLE_RECORD": "出戰 {battles} 場（勝率 {win}%）",
  "PARTNER_REBIRTH_LINEAGE": "輪迴 {count} 代",
  "EVOLUTION_COMPASS_TITLE": "進化趨勢羅盤",
  "EVOLUTION_COMPASS_UNKNOWN": "未發現進化分支 #{n}",
  "EVOLUTION_COMPASS_READY": "條件已達標！",
  "EVOLUTION_COMPASS_PROGRESS": "已達成 {met}/{total}",
  "EVOLUTION_COMPASS_SYNC_GATE": "需同步 Lv.{need}（目前 Lv.{level}）",
  "EVOLUTION_COMPASS_GAP_GTE": "{label} 差 {gap}（{current}/{target}）",
  "EVOLUTION_COMPASS_GAP_LTE": "{label} ≤{target}（目前 {current}）",
  "RANCH_GLANCE_EVOLVE_LEVEL": "{name} 進化條件已達標，同步達 Lv.{need} 即可進化",
  "RANCH_GLANCE_STAR_FUSION": "{name} 已達星級上限，可融合 {count} 位同系拍檔突破",
  "RANCH_GLANCE_PATROL_READY": "巡邏已累積 {amount} 晶礦，點擊前往領取",
  "RANCH_GLANCE_FUSION_READY": "{name} 有 {count} 位同系拍檔可融合升星",
  "RANCH_GLANCE_GO": "前往",
  "RANCH_GLANCE_DISMISS": "稍後再看",
  "RANCH_FIND_PARTNER": "找拍檔",
  "PARTNER_MORE": "詳細資料",
  "PARTNER_LESS": "收起",
  "PARTNER_BATTLE_STEP": "戰鬥 +1 階",
  // FIRST_STEPS_20261211: the new player's goal line on the ranch.
  "FIRST_STEPS_LABEL": "新手目標",
  "FIRST_STEPS_TAG": "目標",
  "FIRST_STEPS_HATCH_EGG": "點蛋孵化",
  "FIRST_STEPS_FIRST_BATTLE": "征途 1-1 過關",
  "FIRST_STEPS_CATCH_TWO": "抓到拍檔",
  "FIRST_STEPS_GO_LABEL": "前往這個目標",
  "FIRST_STEPS_MET": "目標達成！",
  "FIRST_STEPS_WELCOME_DONE": "拍檔到齊，先看第 1 章！",
  "FIRST_STEPS_WELCOME_LEFT": "照上面的目標，一步一步來。",
  "FIRST_STEPS_CAUGHT": "{name} 加入牧場！",
  // GOAL_CHAIN_20261211: the eight goals after the first battle, the claim key, the padlocks and the unlock card.
  "FIRST_STEPS_JOURNEY_1_3": "征途 1-3 過關",
  "FIRST_STEPS_TRAIN_THREE": "拍檔訓練",
  "FIRST_STEPS_FUSE_ONE": "拍檔融合強化",
  "FIRST_STEPS_ZONE_ONE": "征途第 1 戰區",
  "FIRST_STEPS_STORY_ONE": "讀完故事第 1 章",
  "FIRST_STEPS_STORY_TWO": "讀完故事第 2 章",
  "FIRST_STEPS_MAIN_CHAPTER": "第 {n} 章：{title}",
  "FIRST_STEPS_MAIN_STAGE": "征途 {stage} 過關",
  "FIRST_STEPS_TAMER_FIVE": "馴獸師等級",
  "FIRST_STEPS_ZONE_TWO": "征途第 2 戰區",
  "FIRST_STEPS_TITLE_ENTRY": "報名頭銜賽",
  "FIRST_STEPS_CLAIM": "領取",
  "FIRST_STEPS_CLAIM_LABEL": "領取目標獎勵",
  "FIRST_STEPS_REWARD": "Bits +{n}",
  "FIRST_STEPS_ALL_DONE": "新手目標全部完成！",
  "FIRST_STEPS_LOCKED": "完成「{goal}」後開放",
  "FIRST_STEPS_LOCKED_HINT": "鎖定：{goal}",
  "FIRST_STEPS_NEED_FIRST_BATTLE": "征途 1-1 過關",
  "FIRST_STEPS_NEED_CATCH_TWO": "抓到 2 隻拍檔",
  "FIRST_STEPS_NEED_JOURNEY_1_3": "征途 1-3 過關",
  "FIRST_STEPS_NEED_TRAIN_THREE": "訓練 3 次",
  "FIRST_STEPS_NEED_FUSE_ONE": "融合強化 1 次",
  "FIRST_STEPS_NEED_ZONE_ONE": "征途第 1 戰區全過",
  "FIRST_STEPS_NEED_STORY_ONE": "讀完故事第 1 章",
  "FIRST_STEPS_NEED_STORY_TWO": "讀完故事第 2 章",
  "FIRST_STEPS_NEED_TAMER_FIVE": "馴獸師 Lv.5",
  "FIRST_STEPS_NEED_ZONE_TWO": "征途第 2 戰區全過",
  "FIRST_STEPS_NEED_TITLE_ENTRY": "報名頭銜賽 1 次",
  "FIRST_STEPS_TRAIN_HOW": "點設施裡的道具，或打一場＝訓練 1 次",
  "FIRST_STEPS_UNLOCK_TITLE": "新玩法開放",
  "FIRST_STEPS_FEATURE_SHOP": "商店",
  "FIRST_STEPS_FEATURE_GACHA": "轉蛋",
  "FIRST_STEPS_FEATURE_CAGE_LAYOUT": "設施配置",
  "FIRST_STEPS_FEATURE_LAND": "擴地",
  "FIRST_STEPS_FEATURE_STORY": "故事章節",
  "FIRST_STEPS_FEATURE_ARENA": "數據競技場",
  "FIRST_STEPS_FEATURE_TALENTS": "天賦",
  "FIRST_STEPS_FEATURE_SKILL_CARDS": "技能卡",
  "FIRST_STEPS_FEATURE_HUNT_MAP_2": "新狩獵場",
  "FIRST_STEPS_FEATURE_WORLD_MAP": "大地圖",
  "FIRST_STEPS_FEATURE_CHAMPIONSHIP": "冠軍賽",
  "FIRST_STEPS_FEATURE_SCHEDULE": "賽程",
  // MODE_CARDS_20261212: the three first-visit cards of seven modes (a line is at most 12 characters in Chinese).
  "MODE_CARDS_TITLE_JOURNEY": "征途",
  "MODE_CARDS_TITLE_GACHA": "轉蛋",
  "MODE_CARDS_TITLE_CAGE_LAYOUT": "設施配置",
  "MODE_CARDS_TITLE_STORY": "故事",
  "MODE_CARDS_TITLE_TITLE_MATCH": "頭銜賽",
  "MODE_CARDS_TITLE_TALENTS": "天賦與技能卡",
  "MODE_CARDS_TITLE_WORLD_MAP": "大地圖",
  "MODE_CARDS_JOURNEY_1": "點關卡，按挑戰",
  "MODE_CARDS_JOURNEY_2": "三星：90 秒內無人倒下",
  "MODE_CARDS_JOURNEY_3": "巡航每小時送結晶",
  "MODE_CARDS_GACHA_1": "點單抽，機器自己轉",
  "MODE_CARDS_GACHA_2": "抽到的去晶片背包用",
  "MODE_CARDS_GACHA_3": "5 個晶片熔 1 塊金屬",
  "MODE_CARDS_CAGE_LAYOUT_1": "點設施，再點空格放",
  "MODE_CARDS_CAGE_LAYOUT_2": "擺在可連通設施旁",
  "MODE_CARDS_CAGE_LAYOUT_3": "擴充土地 +10 格",
  "MODE_CARDS_STORY_1": "點星點，選章節",
  "MODE_CARDS_STORY_2": "可自動播放或跳過",
  "MODE_CARDS_STORY_3": "首通獎勵在轉蛋禮盒",
  "MODE_CARDS_TITLE_MATCH_1": "依行事曆時段開賽",
  "MODE_CARDS_TITLE_MATCH_2": "賽程表看每天的場次",
  "MODE_CARDS_TITLE_MATCH_3": "贏了拿頭銜與徽章",
  "MODE_CARDS_TALENTS_1": "升級得點數，點亮天賦",
  "MODE_CARDS_TALENTS_2": "4 條路線各有專長",
  "MODE_CARDS_TALENTS_3": "同線投 3 點得技能卡",
  "MODE_CARDS_WORLD_MAP_1": "你走位，拍檔自動打",
  "MODE_CARDS_WORLD_MAP_2": "卡片、閃避靠你按",
  "MODE_CARDS_WORLD_MAP_3": "到撤離點站 3 秒帶走",
  "MODE_CARDS_SKIP": "跳過",
  "MODE_CARDS_NEXT": "下一張",
  "MODE_CARDS_START": "開始",
  "MODE_CARDS_STEP": "第 {n} 張，共 {total} 張",
  "MODE_CARDS_HELP_HEADING": "玩法圖卡",
  "MODE_CARDS_REPLAY": "再看一次",
  // FIRST_HINTS_20261212: the one line each first-time hint says beside its lit key.
  "FIRST_HINT_COLLAPSED": "拍檔倒下了！按亮起的工具救牠，太久沒救會離開",
  "FIRST_HINT_ILLNESS": "生病了！選藥品，點牠治療",
  "FIRST_HINT_INJURY": "受傷了！選傷藥，點牠治療",
  "FIRST_HINT_WASTE": "有便便！選清潔，點它掃掉",
  "FIRST_HINT_FOOD_OLD": "食物放 4 小時會壞，壞了要掃掉",
  "FIRST_HINT_NIGHT": "22:00–7:00 睡覺，吵醒親密 -5",
  "FIRST_HINT_TALENT_POINT": "有天賦點！到馴獸師點亮天賦",
  "FIRST_HINT_HUNT_BAIT": "選肉餌，點地面放下引牠來",
  "FIRST_HINT_HUNT_SLEEP_SHOT": "選睡眠步槍，點牠，射中會想睡",
  "FIRST_HINT_DISMISS": "點一下關閉提示",
  // Batch 1 (2026-12-27): collapse alert banner & departure/rebirth explanation card.
  "COLLAPSE_BANNER_ILLNESS": "{name} 生病倒下了！",
  "COLLAPSE_BANNER_INJURY": "{name} 受傷倒下了！",
  "COLLAPSE_BANNER_HUNGER": "{name} 餓倒了！",
  "COLLAPSE_BANNER_LOW_HP": "{name} 體力耗盡倒下了！",
  "COLLAPSE_BANNER_MORE": "（另有 {n} 隻）",
  "COLLAPSE_TIME_HM": "剩餘 {h} 小時 {m} 分",
  "COLLAPSE_TIME_M": "剩餘 {m} 分",
  "COLLAPSE_TIME_SOON": "不到 1 分鐘！",
  "COLLAPSE_TIME_PAUSED": "保健室照護中（已暫停倒數）",
  "COLLAPSE_ACTION_medicine": "選藥品治療",
  "COLLAPSE_ACTION_woundMedicine": "選傷藥治療",
  "COLLAPSE_ACTION_feed": "選食物餵食",
  "COLLAPSE_ACTION_infirmary": "查看並照護",
  "COLLAPSE_CARD_CHIP": "倒下危急・{time}",
  "DEPARTURE_KICKER_FIRST": "最初的拍檔",
  "DEPARTURE_KICKER_PROTECTED": "新手保護",
  "DEPARTURE_KICKER_REBORN": "輪迴轉生",
  "DEPARTURE_KICKER_DISAPPEARED": "牧場通知",
  "DEPARTURE_TITLE_RETURNED": "{name} 回到牧場了",
  "DEPARTURE_TITLE_REBORN": "{name} 變回培育蛋了",
  "DEPARTURE_TITLE_DISAPPEARED": "{name} 離開了牧場",
  "DEPARTURE_CAUSE_COLLAPSE_ILLNESS": "原因：生病太久沒有治療，倒下後體力耗盡。",
  "DEPARTURE_CAUSE_COLLAPSE_INJURY": "原因：受傷太久沒有治療，倒下後體力耗盡。",
  "DEPARTURE_CAUSE_COLLAPSE_HUNGER": "原因：肚子餓太久沒有餵食，倒下後體力耗盡。",
  "DEPARTURE_CAUSE_COLLAPSE_LOW_HP": "原因：體力剩不到 10% 太久沒有回復。",
  "DEPARTURE_CAUSE_LIFETIME_END": "原因：自然壽命已到，結束了這一段成長。",
  "DEPARTURE_CAUSE_PLAYER_REBIRTH": "原因：依你的選擇輪迴轉生，展開新一段成長。",
  "DEPARTURE_NOTE_FIRST": "牠會一直陪著你。同步等級 Lv.{level} 與 ★{star} 都已保留，點擊培育蛋即可再次孵化。",
  "DEPARTURE_NOTE_PROTECTED": "新手保護生效：已保留同步等級 Lv.{level} 與 ★{star}，點擊培育蛋即可再次孵化。",
  "DEPARTURE_NOTE_RETURNED": "牠不會再離開你了。Lv.{level} 與 ★{star} 都還在。",
  "DEPARTURE_NOTE_REBORN": "已傳承輪迴紀錄，點擊牧場裡的培育蛋就能再次孵化。",
  "DEPARTURE_NOTE_DISAPPEARED": "下次拍檔倒下時，照牧場上方紅色警報選對應工具治療或餵食即可救回。",
  "DEPARTURE_CARD_OK": "我知道了",

  "SWIPE TO VIEW": "滑動查看場地", "Waiting Room": "待機區",
  "Moonwell Pool": "月井池", "Quiet Hollow": "靜謐谷地",
  "TAMER RANK": "馴獸師階級", "ENTRY FEE": "報名費",
  "durability": "耐久度", "length": "長度",
  "ON MEMORY CARD": "已收入記憶卡", "MEMORY CARD": "記憶卡",
  "RELEASE": "放生", "CANCEL": "取消", "CONFIRM RELEASE": "確認放生", "NAME THIS ONE": "命名", "NAMING": "命名中",
  "Memory card and Home roster": "記憶卡與育成拍檔名單", "Confirm release": "確認放生",
  "Release is not yet available for this resident.": "目前尚無法放生這隻拍檔。",
  "FRIENDS_MEDAL_PREVIEW_NOTICE": "測試期間：後期徽章為外觀預覽，不計入實際勝利；前期徽章請透過遊戲取得。",
  "FRIENDS_MEDAL_PREVIEW_BADGE": "測試預覽",
  "CAGE_PUBLIC_TEST_GRID_HINT": "連續牧場 · 起始 20 格，最多 100 格 · 每排 10 格，200 鑽石起，逐階遞增至 2,200 鑽石。",
  "CAGE_TEST_ROW_TITLE": "擴充土地（第 {row} 區）",
  "CAGE_TEST_ROW_DETAILS": "花費 {price} 鑽石，開放 {count} 格可用土地。",
  "CAGE_TEST_ROW_BUY": "確認擴充",
  "CAGE_TEST_ROW_CANCEL": "取消",
  "CAGE_TEST_BUY_ROW": "擴充土地：第 {row} 區（{count} 格 · {price} 鑽石）",
  "CAGE_TEST_ROW_PURCHASED": "已扣除 {price} 鑽石，可用土地 +10 格。",
  "CAGE_TEST_ROW_UNAVAILABLE": "目前無法購買此排。",
  "CAGE_TEST_ROW_ALREADY_OPEN": "本排已開放，不會重複扣鑽。",
  "CAGE_TEST_DIAMONDS_INSUFFICIENT": "鑽石不足，尚未扣鑽或開放土地。",
  "CAGE_TEST_ROW_SAVE_FAILED": "存檔失敗，未扣鑽或開放格位。",
  "CAGE_TEST_DIAMOND_BALANCE": "鑽石：{amount}",
  "The full cage footprint must fit in free, unlocked cells.": "設施占用的所有格位都必須為已開放的空格。",
  "Waiting Room stays at the ranch entrance.": "待機區固定在育成區入口。",
  "Exploration field. Drag empty ground to look around. Touch a creature to select it.": "狩獵場地。拖曳空地移動視野，點選拍檔進行選取。",
  "Rotatable world destination view": "可旋轉的世界目的地視圖", "World destination nodes": "世界目的地節點",
  "CYBER PARTNER: TOURNAMENT · 2026": "網線拍檔：錦標賽 · 2026",
  "RAISING HOME": "育成基地", "Raising Home": "育成基地", "Training": "育成",
  "Spring": "春季", "Summer": "夏季", "Autumn": "秋季", "Winter": "冬季",
  "SPRING": "春季", "SUMMER": "夏季", "AUTUMN": "秋季", "WINTER": "冬季",
  "Day": "日", "END DAY": "結束今天", "End the day": "結束今天",
  "SAVE": "儲存", "BACK": "返回", "RETURN HOME": "返回牧場", "RETURN TO RANCH": "返回牧場", "CONTINUE": "繼續",
  "NEXT": "下一頁", "LEAVE": "離開", "CONFIRM": "確認", "LIST": "列表",
  "SHOP": "商店", "Shop": "商店", "HUNT": "狩獵", "Hunt": "狩獵",
  "Battle": "對戰", "Battle result": "對戰結果", "DATABASE": "圖鑑", "Database": "圖鑑",
  "HOME": "育成", "CAGE": "設施配置", "CAGES": "育成設施", "GOODS": "育成用品",
  "PLUGINS": "外掛程式", "EGG": "培育蛋", "EGGS": "培育蛋", "REGULAR": "一般物種",
  "SPECIES": "物種", "REGISTERED": "已登錄", "STARTER": "初始拍檔", "NEW": "新品",
  "HELD": "已達上限", "BUY": "購買", "Undiscovered": "尚未發現", "Unknown gate": "未知傳送門",
  "GIVEN NAME": "暱稱", "Given name": "暱稱", "NAME": "名稱", "FAMILY": "種族",
  "GEN.": "世代", "ATTR. INDEX": "屬性編號", "none set": "未設定",
  "HP": "生命值", "TP": "技力", "Partner": "拍檔",
  "ROSTER": "拍檔名單", "NAME EDIT": "更改名稱", "DELETE": "移除", "ENTRY": "報名",
  "TAMER": "馴獸師", "Tamer": "馴獸師", "TAMER INFO": "馴獸師資料",
  "SCHEDULE": "賽程", "Schedule": "賽程", "TITLE MATCHES": "頭銜賽", "RECORD": "編號",
  "HELP": "說明", "Help": "說明", "Cage Edit": "設施配置", "End Day": "結束今天",
  "Save & Quit": "回到標題", "MANAGE": "管理", "SYSTEM": "選單", "Settings": "設定",
  "Retry": "重試", "Saving...": "保存中…",
  "HAND": "手掌", "FEED": "餵食", "CLEAN": "清潔", "MED": "藥品", "WOUND": "傷藥", "PROTEIN": "蛋白質",
  "Move a resident, or stroke it": "移動或撫摸拍檔", "Place food beside a resident": "在拍檔身旁放置食物",
  "Clear droppings and leftovers": "清除排泄物與剩餘食物", "Cure sickness": "治療疾病",
  "Heal injury": "治療傷勢", "Raise attack for a time": "暫時提升攻擊力",
  "Contextual toolbar": "目前場景工具列", "In the original, not yet in this build": "此功能尚未開放",
  "Changes are waiting to be saved.": "有尚未儲存的變更。", "Raising Home is up to date.": "育成狀態已更新。",
  "Raising Home saved.": "育成狀態已儲存。", "Raising Home restored from save.": "已讀取育成存檔。",
  "The last safe Raising Home state was recovered.": "已復原最近一次有效的育成狀態。",
  "Save did not complete. You can try again.": "儲存未完成，請再試一次。",
  "Raising Home status updated.": "育成狀態已更新。", "Raising Home is ready.": "育成基地準備完成。",
  "Saved game restored.": "已讀取存檔。", "Raising Home is ready. Tap a creature to look after them.": "育成基地準備完成，點選拍檔查看狀態。",
  "Raising Home time": "育成時間", "Playable Raising field": "育成活動場地",
  "LIVE HABITAT": "育成場地", "FIELD ONLINE": "場地已就緒", "COMPANION LINK": "拍檔狀態",
  "SELECT A RESIDENT": "選擇拍檔", "Touch a resident in the habitat.": "點選場地中的拍檔。",
  "TAP A RESIDENT": "點拍檔看狀態",
  "Original toolbar structure, commands unverified": "牧場快捷工具列",
  "TRAINING TOOLBAR · MODE 1": "牧場工具列", "8-SLOT SHELL · ROM VERIFIED": "快捷工具欄",
  "Commands, icons, submenu membership, enable mask and slot 7 identity remain unverified.": "各項牧場指令將隨冒險進度陸續解鎖。",
  "Empty roster.": "拍檔名單是空的。",
  "No topic selected.": "點選左側主題查看指南。", "No fixture selected.": "點選賽事查看詳情。",
  "The original draws this field; this build has no traced source for it": "神秘情報欄位",
  "Buy goods, hunt gear, plugins and cages.": "補給糧食藥品、升級狩獵裝備與擴充牧場設施！",
  "Shop categories": "商品分類", "Purchased.": "入手成功！", "Not enough Bits.": "位元幣不夠囉。",
  "You already hold the maximum.": "背包裡已經裝滿這項物品了。", "That item is not for sale.": "這件商品尚未上架。",
  "That quantity cannot be bought.": "無法購買這個數量。", "Nothing listed in this category yet.": "這個櫃位暫時沒有商品。",
  "224 encyclopedia slots. Unlock filters remain untraced.": "收錄全網線世界 224 格拍檔檔案，等你一步步點亮！",
  "Database families": "圖鑑分類", "Return to Raising Home": "返回牧場", "Return to database list": "返回圖鑑列表",
  "This slot is in the 224-entry book. Unlock/filter logic is untraced.": "這隻神秘拍檔尚未現身，快去狩獵或探索進化路線吧！",
  "Registered by the opening partner. No Hunt instance yet.": "由你的初始拍檔搶先登錄，尚未在野外捕獲過。",
  "Cage editor": "設施配置",
  "Ranch hex slots": "牧場六角地塊", "Owned cages": "持有的育成設施", "Keep this ranch layout": "套用目前配置",
  "Lower stand-in rank until title matches write it": "調降測試階級", "Raise stand-in rank until title matches write it": "調升測試階級",
  "Placed.": "設置完成！", "Removed from the ranch.": "已收回倉庫。",
  "Layout kept. Save on Home to write it to disk.": "配置已套用！回牧場記得存檔喔。",
  "Select a cage first.": "先挑一座育成設施吧。", "That cage is already on the ranch.": "這座設施已經擺在牧場裡了。",
  "That hex already has a cage.": "這塊地已經擺了其他設施。", "That hex is outside the ranch.": "超出牧場邊界了。",
  "That hex is still locked.": "這塊地還沒開墾開放。", "You do not own that cage.": "還沒入手這座設施喔。",
  "Every owned cage is on the ranch.": "你擁有的設施都已經全數擺進牧場啦！",
  "GATE SELECT": "選擇傳送門", "Rotate the world and focus a biome node.": "轉動星球，鎖定你想探索的野外戰區！",
  "WORLD DESTINATION NETWORK": "世界傳送網路", "WORLD MODE": "星球視圖", "16 BIOME LINKS": "16 處傳送座標",
  "LIST VIEW": "列表視圖", "WORLD VIEW": "星球視圖", "DRAG TO ROTATE · TAP A NODE TO FOCUS": "拖曳旋轉 · 點選目的地",
  "SELECT A BIOME": "鎖定目的地", "DESTINATION NODE --": "目標座標 --", "STANDBY": "待機中", "READY": "傳送就緒",
  "DESTINATION INFORMATION": "戰區情報", "DESTINATION": "目的地", "ACCESSIBLE DESTINATION LIST": "已解鎖座標列表",
  "LOW GRAPHICS / DEVELOPER FALLBACK": "省電列表模式", "Biome destinations": "可前往的區域",
  "HUNT LOADOUT": "狩獵整備", "EXPEDITION CONFIGURATION": "出征裝備", "Equip your tools and fit your plugins.": "挑好捕捉裝備、裝上外掛晶片，準備出發！",
  "Equipment classes": "裝備種類", "Plugin positions": "外掛插槽", "None owned": "尚未入手", "BEGIN HUNT": "開始狩獵",
  "ROPE": "繩索", "SHOT": "射擊器", "WIRE": "攔阻線", "ENTRAP": "誘捕裝置", "DAMAGE TRAP": "傷害陷阱",
  "DURABILITY": "耐久度", "Durability": "耐久度", "Length": "長度", "LENGTH": "長度", "AMMO": "彈藥", "QUANTITY": "數量",
  "Hunt field": "狩獵場地", "Exploration field. Touch a creature to draw a circle. Empty ground moves you.": "野外狩獵場：點住野生拍檔畫圈套牢，點空地即可移動！",
  "TOUCH A CREATURE AND DRAW A CIRCLE. EMPTY GROUND MOVES YOU.": "點住野生拍檔畫圈套牢，點空地即可移動！",
  "Unavailable contextual controls": "尚未解鎖的操作", "CONTEXT BAR": "快捷工具列",
  "HUNT RESULT": "狩獵收穫", "BROUGHT HOME": "已帶回牧場", "EXPEDITION": "野外狩獵",
  "Name them, then return home. They will be waiting in the habitat.": "替新拍檔取個響亮的名字，回牧場就能見到牠囉！",
  "Match clock": "對戰時間", "Match record": "對戰紀錄", "Health": "生命值", "Action resource": "技力",
  "Battle field. The match runs on its own.": "錦標賽場開打！拍檔將依各自戰鬥風格自主迎戰。", "THE MATCH IS RUNNING.": "激戰中！",
  "YOUR TEAM": "我方獲勝", "OPPONENT": "對手獲勝", "LEVEL": "雙方平手", "UNDECIDED": "勝負未分",
  "IN PROGRESS": "激戰中", "TIME UP": "時間到", "TEAM DOWN": "全隊擊破", "NEITHER SIDE WAS AHEAD.": "勢均力敵，難分高下！",
  "PRIZE": "奪冠獎金", "Payout from the title-event record.": "本賽事專屬獎金。",
  "ROM VERIFIED": "經典規則", "PRODUCT AUTHORED": "錦標賽原創",
  "NORMAL": "一般場地", "GRASS": "草原", "COLOSSEUM": "競技場", "CYBERSPACE": "電腦空間", "DESERT": "沙漠",
  "DOMESTADIUM": "室內競技場", "HELL": "地獄", "ISLAND": "島嶼", "SOUTHPOLE": "南極", "STADIUM": "體育場", "VOLCANO": "火山",
  "A saved game was found but could not be read. You can start a new game.": "找到存檔，但無法讀取。你仍可開始新遊戲。",
  "That saved game could not be opened. Start a new game.": "無法開啟此存檔，請開始新遊戲。",
  "The live field view is unavailable. Screen controls and save remain available.": "目前無法顯示場地，仍可使用畫面控制與儲存功能。"
});

/**
 * Display text for `value` in the current language.
 *
 * `value` is either one of the English design keys above or a zh-Hant source
 * string (the language every product string is written in). A string may
 * carry `{name}` placeholders, filled from `params`; a numeric param is
 * formatted for the language. English comes from uiText.en.js. A string with
 * no English yet falls back to its zh-Hant source -- never to undefined and
 * never to a key -- and is recorded for the coverage report.
 */
// Exact authored-label aliases. Resolve before filling parameters so a player's
// nickname is never rewritten. Other locales retain their existing dictionaries.
const PARTNER_LABELS_ZH = Object.freeze({
  // Exact authored-source aliases for entry eligibility and system fallbacks.
  "數碼轉蛋中心": "網線轉蛋中心",
  "數碼轉蛋券": "網線轉蛋券",
  "數碼轉蛋券 ×{n}": "網線轉蛋券 ×{n}",
  "金幣": "位元幣",
  "依原作順序列出 {topics} 個說明主題與 {headings} 個分類標題。分類與主題的從屬關係尚待確認。": "共收錄 {topics} 條冒險指南與 {headings} 大分類，點選即可查閱。",
  "共 {total} 個欄位，其中 {unsourced} 個欄位的資料來源尚待確認，以橫線表示，並非零。": "馴獸師檔案共 {total} 項戰績紀錄（尚無紀錄的項目將以橫線顯示，共 {unsourced} 項）。",
  "點選主題閱讀說明。分類與主題依原作順序排列。": "點選任一主題，快速查閱培育、狩獵與對戰攻略。",
  // PARTNER_WORD_20261215: the game says 拍檔. Exact authored strings shown through uiText(); keys stay for the
  // other languages, and a player's nickname is never rewritten (aliases resolve before parameters are filled).
  "夥伴名單與能力值": "拍檔名單與能力值",
  "已登錄的夥伴": "已登錄的拍檔",
  "前往傳送門捕捉夥伴": "前往傳送門捕捉拍檔",
  "夥伴散步找到的東西": "拍檔散步找到的東西",
  "夥伴與牧場": "拍檔與牧場",
  "狩獵時最多可收納 {g} G 的夥伴。": "狩獵時最多可收納 {g} G 的拍檔。",
  "上次儲存的牧場配置無法讀取，已改回初始牧場。所有籠舍都收回倉庫，夥伴都在等候室，其他進度完整保留。": "上次儲存的牧場配置無法讀取，已改回初始牧場。所有籠舍都收回倉庫，拍檔都在等候室，其他進度完整保留。",
  "上次儲存的牧場配置有 {n} 個籠舍無法放置，已收回倉庫；夥伴移到等候室，其他進度完整保留。": "上次儲存的牧場配置有 {n} 個籠舍無法放置，已收回倉庫；拍檔移到等候室，其他進度完整保留。",
  "初始夥伴的名字在開場時決定，無法更改。": "初始拍檔的名字在開場時決定，無法更改。",
  "點選夥伴查看狀態・左右滑動查看牧場": "點選拍檔查看狀態・左右滑動查看牧場",
  "選取的夥伴": "選取的拍檔",
  "這個籠舍的夥伴總量超過目前馴獸師階級的容量。把一些夥伴移到別的籠舍，或提升階級後就能進化。": "這個籠舍的拍檔總量超過目前馴獸師階級的容量。把一些拍檔移到別的籠舍，或提升階級後就能進化。",
  "上一隻夥伴": "上一隻拍檔",
  "下一隻夥伴": "下一隻拍檔",
  "夥伴名單": "拍檔名單",
  "這隻夥伴的詳細資料暫時無法顯示。": "這隻拍檔的詳細資料暫時無法顯示。",
  "夥伴消失了。": "拍檔消失了。",
  "拍檔物種名稱與初始夥伴的自動名稱在英文正式名稱核定前，沿用已核定的繁體中文名稱；你取的名字不會被翻譯。": "拍檔物種名稱與初始拍檔的自動名稱在英文正式名稱核定前，沿用已核定的繁體中文名稱；你取的名字不會被翻譯。",
  "這次沒有夥伴": "這次沒有拍檔",
  "克隆繩：清醒的夥伴容易掙斷，先用陷阱、睡眠彈或肉餌": "克隆繩：清醒的拍檔容易掙斷，先用陷阱、睡眠炸彈或肉餌",
  "選擇要放生的夥伴": "選擇要放生的拍檔",
  "目前沒有可接受素材的牧場夥伴": "目前沒有可接受素材的牧場拍檔",
  "這裡是夥伴的家。請先把夥伴移到其他設施，再收回這個設施。": "這裡是拍檔的家。請先把拍檔移到其他設施，再收回這個設施。",
  "這隻夥伴的個體資料尚未完整。": "這隻拍檔的個體資料尚未完整。",
  "這隻夥伴還太幼小，暫時無法參賽。": "這隻拍檔還太幼小，暫時無法參賽。",
  "這隻夥伴目前的身體狀況無法參賽。": "這隻拍檔目前的身體狀況無法參賽。",
  "這隻夥伴不符合本場比賽的參賽條件。": "這隻拍檔不符合本場比賽的參賽條件。",
  "密碼中沒有可參戰的夥伴。": "密碼中沒有可參戰的拍檔。",
  "密碼中含有目前不能參戰的夥伴。": "密碼中含有目前不能參戰的拍檔。",
  "這隻夥伴還不能密碼化。": "這隻拍檔還不能密碼化。"
});

export function uiText(value, params) {
  if (typeof value !== "string") return value;
  const loc = getLocale();
  const stageAlias=growthStageUiAlias(value,loc);
  if(stageAlias!==null)return stageAlias;
  if (loc === "en") return englishText(value, params);
  if (loc === "ja") return localizedText(value, params, UI_COPY_JA, TEXT_JA, PATTERNS_JA);
  if (loc === "th") return localizedText(value, params, UI_COPY_TH, TEXT_TH, PATTERNS_TH);
  if (loc === "vi") return localizedText(value, params, UI_COPY_VI, TEXT_VI, PATTERNS_VI);
  if (loc === HANS_LOCALE) return simplifiedText(value, params);
  if (Object.hasOwn(PARTNER_LABELS_ZH, value)) return fillTemplate(PARTNER_LABELS_ZH[value], params);
  if (Object.hasOwn(UI_COPY, value)) return fillTemplate(UI_COPY[value], params);
  for (const [pattern, format] of PATTERNS) {
    const match = value.match(pattern);
    if (match) return format(...match.slice(1));
  }
  return fillTemplate(value, params);
}

/**
 * The zh-Hant wording in Simplified Chinese. The template is converted before
 * its placeholders are filled, and a string the game did not write itself is
 * left alone: a screen that hands a partner's nickname to the text layer gets
 * it back as the player typed it.
 */
function simplifiedText(value, params) {
  const source = withoutKeepMarks(value);
  if (Object.hasOwn(PARTNER_LABELS_ZH, source)) return fillTemplate(toHans(PARTNER_LABELS_ZH[source]), params);
  if (Object.hasOwn(UI_COPY, source)) return fillTemplate(toHans(UI_COPY[source]), params);
  for (const [pattern, format] of PATTERNS) {
    const match = source.match(pattern);
    if (match) return toHans(format(...match.slice(1).map((part) => (part && HAN.test(part) ? keepAsTyped(part) : part))));
  }
  return fillTemplate(isAuthored(source, params) ? toHans(source) : source, params);
}

/** A string from the game's own copy. TEXT_EN holds every line the source shows (check-locale-coverage). */
function isAuthored(value, params) {
  if (Object.hasOwn(TEXT_EN, value) || isFixedNameZh(value) || (params && value.includes("{"))) return true;
  if (HAN.test(value) && value !== toHans(value)) missing.add(value);
  return false;
}

function localizedText(value, params, uiCopyTable, textTable, patternsTable) {
  if (Object.hasOwn(UI_COPY, value)) {
    return fillTemplate(select(uiCopyTable?.[value] ?? UI_COPY[value] ?? value, params), params);
  }
  const contextual = params?.context ? `${params.context}|${value}` : null;
  if (contextual && Object.hasOwn(textTable, contextual)) {
    return fillTemplate(select(textTable[contextual], params), params);
  }
  if (Object.hasOwn(textTable, value)) {
    return fillTemplate(select(textTable[value], params), params);
  }
  for (const [pattern, format] of patternsTable) {
    const match = value.match(pattern);
    if (match) return format(...match.slice(1));
  }
  return translatedNameFromZh(value, getLocale()) ?? fillTemplate(value, params);
}

const HAN = /[㐀-鿿豈-﫿]/;
const missing = new Set();

function englishText(value, params) {
  if (Object.hasOwn(UI_COPY, value)) {
    // An English design key: its English display, else the key itself.
    return fillTemplate(select(UI_COPY_EN[value] ?? value, params), params);
  }
  // A word with two meanings (「關閉」 Close / Off) is told apart by an
  // optional params.context, looked up as "context|source" first.
  const contextual = params?.context ? `${params.context}|${value}` : null;
  if (contextual && Object.hasOwn(TEXT_EN, contextual)) return fillTemplate(select(TEXT_EN[contextual], params), params);
  if (Object.hasOwn(TEXT_EN, value)) return fillTemplate(select(TEXT_EN[value], params), params);
  for (const [pattern, format] of PATTERNS_EN) {
    const match = value.match(pattern);
    if (match) return format(...match.slice(1));
  }
  const name = translatedNameFromZh(value, "en");
  if (name) return name;
  if (HAN.test(value)) missing.add(value);
  return fillTemplate(value, params);
}

/** An English entry may be `{ one, other }`; `params.count` (or `n`) picks. */
function select(entry, params) {
  if (typeof entry === "string") return entry;
  const count = params?.count ?? params?.n;
  return entry[pluralCategory(count)] ?? entry.other ?? Object.values(entry)[0];
}

/** Replace `{name}` with params.name; numbers are formatted for the language. */
export function fillTemplate(template, params) {
  if (!params || typeof template !== "string" || !template.includes("{")) return template;
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (whole, name) => {
    if (!Object.hasOwn(params, name)) return whole;
    const value = params[name];
    if (value === null || value === undefined) return "";
    return typeof value === "number" ? String(formatNumber(value)) : String(value);
  });
}

/**
 * The text before and after one placeholder of a template, in the current
 * language: templateParts("第 {n} 日") is ["第", "日"] in zh-Hant and
 * ["Day", ""] in English. For layouts that style the value on its own.
 */
export function templateParts(template, name = "n") {
  const marker = "\u0000";
  const text = uiText(template, { [name]: marker });
  const at = text.indexOf(marker);
  if (at < 0) return [text.trim(), ""];
  return [text.slice(0, at).trim(), text.slice(at + marker.length).trim()];
}

/** zh-Hant strings shown in English this session without an English entry. */
export function listMissingTranslations() {
  return [...missing].sort();
}

// ---- Relabelling long-lived chrome after a language switch -------------------
//
// Screens are rebuilt when they mount, so they pick up the language by
// themselves. The chrome that outlives screens (status bar, toolbar, the Home
// view, the title) records which key produced each label, and retranslate()
// re-applies them in place: the page, its selection and its scroll stay put.

const I18N = Symbol.for("championship.i18n");

function remember(node, slot, key, params) {
  if (!node) return;
  (node[I18N] ??= {})[slot] = { key, params: params ?? null };
}

/** Set a node's text from a key and remember it for retranslate(). */
export function setText(node, key, params) {
  if (!node) return node;
  node.textContent = uiText(key, params);
  remember(node, "textContent", key, params);
  return node;
}

/** Set an attribute (aria-label, title, placeholder) from a key and remember it. */
export function setLabel(node, attribute, key, params) {
  if (!node) return node;
  node.setAttribute(attribute, uiText(key, params));
  remember(node, attribute, key, params);
  return node;
}

/** Re-apply every remembered label under `root` in the current language. */
export function retranslate(root) {
  if (!root?.querySelectorAll) return 0;
  let count = 0;
  for (const node of [root, ...root.querySelectorAll("*")]) {
    const labels = node[I18N];
    if (!labels) continue;
    for (const [slot, { key, params }] of Object.entries(labels)) {
      const text = uiText(key, params);
      if (slot === "textContent") {
        // A labelled node that later gained child elements keeps them: only
        // its own first text run is replaced.
        if (node.childElementCount === 0) node.textContent = text;
        else {
          const run = [...node.childNodes].find((child) => child.nodeType === 3);
          if (run) run.data = text;
        }
      } else node.setAttribute(slot, text);
      count += 1;
    }
  }
  return count;
}

const PATTERNS = [
  [/^ID:([A-Z0-9]+)$/, code => `代碼：${code}`],
  [/^Release (.+)\?$/, name => `要放生「${name}」嗎？`],
  [/^Release (.+)$/, name => `放生${name}`],
  [/^Select (.+) biome destination$/, name => `選擇目的地：${name}`],
  [/^Record (\d+)$/, n => `賽事 ${n}`],
  [/^(Spring|Summer|Autumn|Winter) — Day (\d+)$/, (season, day) => `${uiText(season)} · 第 ${day} 日`],
  [/^Required tamer rank: (\d+)\. Check the Battle menu for matches available today\.$/, rank => `需要馴獸師階級 ${rank}。請在對戰選單查看今日開放的賽事。`],
  [/^(\d+) scheduled fixtures across four seasons\.$/, n => `四季合計安排 ${n} 場賽事。`],
  [/^Entry (\d+) — title string (\d+), body string (\d+)\.$/, (entry, title, body) => `條目 ${entry}：標題編號 ${title}，內文編號 ${body}。`],
  [/^Saved game found: (.+)\.$/, name => `找到存檔：${name}。`],
  [/^Could not start a new game: .+$/, () => "無法開始新遊戲，請重新載入後再試一次。"],
  [/^Could not load your saved game: .+$/, () => "無法讀取存檔，請重新載入後再試一次。"],
  [/^Championship 2026 could not start: .+$/, () => "遊戲無法啟動，請重新載入後再試一次。"],
  [/^A saved game was found but this build cannot open it: .+ Start a new game\.$/, () => "找到存檔，但目前版本無法開啟。請開始新遊戲。"],
  [/^Living in (.+)$/, name => `目前位於${uiText(name)}`],
  [/^DESTINATION NODE (\d+)$/, n => `目的地 ${n}`],
  [/^PLUGIN (\d+)$/, n => `外掛程式 ${n}`],
  [/^MATCH (\d+)$/, n => `對戰 ${n}`],
  [/^SLOT (\d+)$/, n => `位置 ${n}`],
  [/^RAW_SLOT_(\d+)$/, n => `未設定欄位 ${n}`],
  [/^RAW (\d+)$/, n => `欄位 ${n}`],
  [/^Unavailable field control (\d+)$/, n => `尚未開放的場地控制 ${n}`],
  [/^RAW_SLOT_(\d+), unbound placeholder$/, n => `欄位 ${n}，尚未設定`],
  [/^([\d,]+) (?:BITS|Bits|bit)$/, n => `${n} 位元幣`],
  [/^Buy (.+)$/, name => `購買${uiText(name)}`],
  [/^Undiscovered slot (\d+)$/, n => `尚未發現的圖鑑位置 ${n}`],
  [/^(REGULAR|EGG) · (.+)$/, (kind, state) => `${uiText(kind)} · ${uiText(state)}`],
  [/^RANK (\d+) · (.+) HEX$/, (rank, n) => `階級 ${rank} · ${n} 格`],
  [/^Empty hex (\d+)$/, n => `空格 ${n}`],
  [/^Locked hex (\d+)$/, n => `尚未開放的格位 ${n}`],
  [/^(.+) on hex (\d+)\. (.*)$/, (name,n,effect) => `第 ${n} 格：${name}。${effect}`],
  [/^Select (.+)\. (.*)$/, (name,effect) => `選擇${name}。${effect}`],
  [/^(\d+) further rows the original shows are not traced yet\.$/, n => `另有 ${n} 項未解鎖情報欄位。`],
  [/^(.+) payout, from the title-event record\.$/, name => `${uiText(name)}的設定獎金。`],
  [/^Training Goods (\d+)$/, n => `育成用品 ${n}`],
  [/^Hunt Item (\d+)$/, n => `狩獵道具 ${n}`],
  [/^Plugin (\d+)$/, n => `外掛程式 ${n}`],
  [/^Cage (\d+)$/, n => `育成設施 ${n}`],
  [/^(Tether|Hold Shot|Line|Snare|Charge) (I{1,3})$/, (kind,tier) => `${({Tether:'繩索','Hold Shot':'定身射擊器',Line:'攔阻線',Snare:'誘捕裝置',Charge:'傷害陷阱'})[kind]} ${tier.length}`],
  [/^Card (\d+)G$/, n => `記憶卡 ${n} 容量`],
  [/^(Hp|Tp|Attack|Defense|Speed|Wisdom|Full) Analyzer$/, key => `${({Hp:'生命值',Tp:'技力',Attack:'攻擊',Defense:'防禦',Speed:'速度',Wisdom:'智力',Full:'完整'})[key]}分析器`],
  [/^(.+) Checker$/, key => `${({Full:'完整',Generation:'世代',Alignment:'屬性',Family:'種族',Size:'體型',Capacity:'容量',Resistance:'抗性',Personality:'個性'})[key] ?? '狀態'}檢查器`],
  [/^(Stage Radar|Attribute Radar|Capacity Readout)$/, key => ({'Stage Radar':'世代雷達','Attribute Radar':'屬性雷達','Capacity Readout':'容量顯示器'})[key]],
  [/^(durability|Durability|DURABILITY|length|Length|LENGTH|AMMO|QUANTITY) (.+)$/, (key,n) => `${uiText(key)} ${n}`],
  [/^x(\d+)$/, n => `數量 ${n}`]
];

const TAMER_FIELD_LABELS_ZH = Object.freeze({
  title: '頭銜完成度', guid: '圖鑑完成度', map: '地圖完成度', battle: '對戰次數', win: '勝率',
  name: '名稱', rank: '階級', money: '持有金額', time: '遊玩時間', license: '育成執照', have: '收納容量', cage: '設施格數'
});

// Over a copy: a proxy must answer a frozen target's own values, so over the frozen table every language
// but zh-Hant threw here and the tamer page did not open.
export const TAMER_FIELD_LABELS = new Proxy({ ...TAMER_FIELD_LABELS_ZH }, {
  get(target, prop) {
    if (typeof prop !== "string") return target[prop];
    const zh = target[prop];
    return zh ? uiText(zh) : undefined;
  }
});




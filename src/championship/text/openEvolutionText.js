// Five-locale copy for Open Blind-Box Evolution v1 (2026-11-21):
// vivid aura sensing (hiding undiscovered species names) and honest post-evolution causal chronicles.
import { deepFreeze } from '../contracts/championshipContracts.js';
import { getLocale } from './locale.js';
import {withHans} from './zhHans.js';

export const OPEN_EVOLUTION_COPY = withHans(deepFreeze({
  'zh-Hant': {
    'aura.title': '進化氣息感應',
    'aura.summary': '{race} · {faction} · {care}',
    'aura.raceValue': '{race}氣息 {points}',
    'aura.raceNone': '未成形氣息',
    'aura.factionValue': '{faction}陣營',
    'aura.factionNone': '無偏向陣營',
    'aura.pool': '感應到 {count} 種可能形態',
    'aura.unknownBadge': '✨ 含 {count} 種未知新拍檔',
    'aura.allKnown': '皆為已登錄形態',
    'aura.knownEchoes': '已知共鳴：{names}',
    'aura.tip': '放進不同育成籠累積種族與陣營點數，可引導出截然不同的進化盲盒！',
    'care.PRISTINE': '細心育成',
    'care.STEADY': '自然育成',
    'care.WILD': '狂野變異',
    'causal.firstDiscovery': '✨ 首次發現！',
    'causal.line': '{first}{race} × {faction} × {care}（失誤 {mistakes}）'
  },
  en: {
    'aura.title': 'Evolution Sense',
    'aura.summary': '{race} · {faction} · {care}',
    'aura.raceValue': '{race} aura {points}',
    'aura.raceNone': 'No clear aura yet',
    'aura.factionValue': '{faction} faction',
    'aura.factionNone': 'No faction leaning',
    'aura.pool': '{count} possible forms sensed',
    'aura.unknownBadge': '✨ Undiscovered forms: {count}',
    'aura.allKnown': 'You already know all of these',
    'aura.knownEchoes': 'Known forms: {names}',
    'aura.tip': 'Each facility builds different family and faction points. Mix them to steer your mystery evolution!',
    'care.PRISTINE': 'Devoted care',
    'care.STEADY': 'Steady care',
    'care.WILD': 'Wild mutation',
    'causal.firstDiscovery': '✨ First discovery! ',
    'causal.line': '{first}{race} × {faction} × {care} (care mistakes: {mistakes})'
  },
  ja: {
    'aura.title': '進化の気配センサー',
    'aura.summary': '{race}・{faction}・{care}',
    'aura.raceValue': '{race}の気配 {points}',
    'aura.raceNone': '気配はまだおぼろげ',
    'aura.factionValue': '{faction}陣営',
    'aura.factionNone': '陣営の偏りなし',
    'aura.pool': '{count} 種の進化候補を感知',
    'aura.unknownBadge': '✨ 未知のパートナー {count} 種を含む',
    'aura.allKnown': 'すべて登録済みの姿',
    'aura.knownEchoes': '既知の共鳴：{names}',
    'aura.tip': '育てる施設で種族・陣営ポイントがたまり、全く違う進化へ導けます。どの姿になるかはお楽しみ！',
    'care.PRISTINE': 'ていねい育成',
    'care.STEADY': '自然育成',
    'care.WILD': 'ワイルド変異',
    'causal.firstDiscovery': '✨ 初発見！',
    'causal.line': '{first}{race} × {faction} × {care}（ミス {mistakes}）'
  },
  th: {
    'aura.title': 'สัมผัสกลิ่นอายวิวัฒนาการ',
    'aura.summary': '{race} · {faction} · {care}',
    'aura.raceValue': 'กลิ่นอาย{race} {points}',
    'aura.raceNone': 'ยังไม่ชัดเจน',
    'aura.factionValue': 'ฝ่าย{faction}',
    'aura.factionNone': 'ไม่เอนไปฝ่ายใด',
    'aura.pool': 'รับรู้ร่างที่เป็นไปได้ {count} ร่าง',
    'aura.unknownBadge': '✨ มีคู่หูใหม่ที่ยังไม่เคยพบ {count} ร่าง',
    'aura.allKnown': 'พบร่างเหล่านี้ครบแล้ว',
    'aura.knownEchoes': 'ร่างที่เคยพบ: {names}',
    'aura.tip': 'เลี้ยงในสิ่งปลูกสร้างต่าง ๆ เพื่อสะสมแต้มเผ่าและฝ่าย แล้วลุ้นสายวิวัฒนาการที่ต่างกันสุดขั้ว!',
    'care.PRISTINE': 'ดูแลพิถีพิถัน',
    'care.STEADY': 'เลี้ยงตามธรรมชาติ',
    'care.WILD': 'กลายพันธุ์สุดดิบเถื่อน',
    'causal.firstDiscovery': '✨ ค้นพบครั้งแรก!',
    'causal.line': '{first}{race} × {faction} × {care} (พลาด {mistakes})'
  },
  vi: {
    'aura.title': 'Dấu hiệu tiến hóa',
    'aura.summary': '{race} · {faction} · {care}',
    'aura.raceValue': 'Dấu hiệu {race}: {points}',
    'aura.raceNone': 'Chưa định hình',
    'aura.factionValue': 'Phe {faction}',
    'aura.factionNone': 'Chưa nghiêng phe nào',
    'aura.pool': 'Cảm nhận {count} dạng có thể tiến hóa',
    'aura.unknownBadge': '✨ Có {count} bạn đồng hành mới chưa mở khóa',
    'aura.allKnown': 'Tất cả đều đã ghi nhận',
    'aura.knownEchoes': 'Cộng hưởng đã biết: {names}',
    'aura.tip': 'Nuôi ở các công trình khác nhau để tích điểm tộc và phe, mở ra hộp mù tiến hóa hoàn toàn khác!',
    'care.PRISTINE': 'Chăm sóc kỹ lưỡng',
    'care.STEADY': 'Nuôi tự nhiên',
    'care.WILD': 'Đột biến hoang dã',
    'causal.firstDiscovery': '✨ Lần đầu phát hiện!',
    'causal.line': '{first}{race} × {faction} × {care} (lỗi chăm sóc {mistakes})'
  }
}));

export function openEvolutionText(key, values = {}, locale = getLocale()) {
  const lang = Object.hasOwn(OPEN_EVOLUTION_COPY, locale) ? locale : 'zh-Hant';
  const raw = OPEN_EVOLUTION_COPY[lang][key] ?? OPEN_EVOLUTION_COPY['zh-Hant'][key] ?? '';
  return raw.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}

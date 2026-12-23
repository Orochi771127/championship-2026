// Dynamic battle presentation -- events read off the published battle view.
//
// OWNER_APPROVED_ADAPTATION 2026-10-12. The tracker only compares successive
// views the presentation source already publishes (HP, down flags, the live
// launch list and the hit runtime's own history). It never reaches into the
// session, so it cannot change a rule, a draw or a timing. Feeding it the same
// views always yields the same events.

/** History entries are copied per view; key one entry stably. */
const historyKey = (entry, index) => `${entry.frame}:${entry.slot}:${entry.type}:${index}`;

// Multiple native receipts can be coalesced into a single HP change between render ticks.
function coversDelta(contacts, before, after) {
  if (!contacts.length) return false;
  let hp=before;
  for (const c of contacts) {
    if (c.hpBefore !== hp) return false;
    hp=c.hpAfter;
  }
  return hp === after;
}

/**
 * Damage-over-time statuses and the share of max HP each tick takes (battle/battleStatus.js tickNegativeStatus:
 * poison 7 and curse 13 take 3 % every 180 ticks, burn 14 takes 5 % every 10 ticks). The presentation may not
 * import the battle runtime, so the table is copied here and a test keeps the two in step.
 */
export const BATTLE_FX_DOT_PERCENT = Object.freeze({7: 3, 13: 3, 14: 5});

/**
 * An HP drop that is a status tick, not a blow: no contact and no hit state wrote it, the fighter carried a
 * damage-over-time status, and the drop is whole ticks of it (or the last part-tick that emptied the bar). Owner
 * 2026-12-12 「燃燒狀態的只要閃一下不要一直閃」: a burn ticks six times a second, and each tick read as a full hit.
 */
export function battleFxDotTick({code, maxHp, hpBefore, hpAfter}) {
  const share = BATTLE_FX_DOT_PERCENT[code ?? 0];
  if (!share || !(hpAfter < hpBefore)) return false;
  const tick = Math.trunc((maxHp * share) / 100);
  if (tick <= 0) return false;
  const drop = hpBefore - hpAfter;
  // The tick that empties the bar takes what is left, never more than one tick: a bigger drop to 0 is a blow.
  return (drop % tick === 0 && drop / tick <= 6) || (hpAfter === 0 && drop < tick);
}

export function createBattleFxEventTracker() {
  let previous = null;
  let started = false, ended = false;
  const liveLaunches = new Set();
  const seenHistory = new Set();
  let historyFrame = -1;
  let lastContactId = 0, lastTauntId = 0;
  const seenNeutral = new Set();

  function launchesOf(view) {
    return (view.nativeLifecycle?.active ?? [])
      .filter(launch => Number.isInteger(launch?.ownerSlot) && Number.isInteger(launch?.moveId) && launch.phase !== 'DONE');
  }

  return Object.freeze({
    /** Events since the previous view, in a stable order. */
    consume(view) {
      const events = [];
      if (!view || !Array.isArray(view.combatants)) return events;
      const frame = view.animationFrame ?? view.clock?.frames ?? 0;
      const combatants = view.combatants;
      if (!started) {
        started = true;
        events.push(Object.freeze({type: 'START', frame}));
      }

      const live = new Set();
      for (const launch of launchesOf(view)) {
        const key = `${launch.object}:${launch.moveId}:${launch.ownerSlot}`;
        live.add(key);
        if (liveLaunches.has(key)) continue;
        events.push(Object.freeze({type: 'LAUNCH', frame, slot: launch.ownerSlot, moveId: launch.moveId}));
      }
      liveLaunches.clear();
      for (const key of live) liveLaunches.add(key);

      const history = view.nativeLifecycle?.reactions?.history ?? [];
      const hitMetaBySlot = new Map();
      if (history.length) {
        const latest = history[history.length - 1].frame;
        // Entries older than the last processed frame were already seen. Equal
        // (frame, slot, type) entries are told apart by their occurrence.
        const occurrences = new Map();
        history.forEach(entry => {
          const base = `${entry.frame}:${entry.slot}:${entry.type}`;
          const occurrence = occurrences.get(base) ?? 0;
          occurrences.set(base, occurrence + 1);
          if (entry.frame < historyFrame) return;
          const key = historyKey(entry, occurrence);
          if (seenHistory.has(key)) return;
          seenHistory.add(key);
          if (entry.type === 'STATUS_APPLIED') events.push(Object.freeze({type: 'STATUS', frame, slot: entry.slot, code: entry.code, ...(entry.tauntId ? {tauntId:entry.tauntId} : {})}));
          else if (entry.type === 'SUPPORT_APPLIED') events.push(Object.freeze({type: 'SUPPORT', frame, slot: entry.slot, statusCode: entry.statusCode, ...(entry.receipt ? {receipt:entry.receipt} : {})}));
          else if (entry.type === 'LANDED') events.push(Object.freeze({type: 'LANDED', frame, slot: entry.slot}));
          // REVIVE_RELEASE_20261210: getting back up with Revive alpha/beta plays that skill's own release.
          else if (entry.type === 'RECOVERED' && Number.isInteger(entry.moveId)) events.push(Object.freeze({type: 'NEUTRAL_RELEASE',
            actionId: `recovered:${entry.frame}:${entry.slot}`, moveId: entry.moveId, slot: entry.slot, frame, hp: entry.hp, recovered: true}));
          else if (entry.type === 'HIT_STATE_WRITTEN') {
            const prevMeta = hitMetaBySlot.get(entry.slot);
            hitMetaBySlot.set(entry.slot, {
              critical: Boolean(prevMeta?.critical || entry.critical === true),
              hp: entry.hp, single: !prevMeta, attackerSlot: entry.attackerSlot ?? null,
              moveId: !prevMeta && Number.isInteger(entry.moveId) ? entry.moveId : null
            });
          }
        });
        if (latest > historyFrame) {
          for (const key of [...seenHistory]) if (Number(key.split(':')[0]) < latest) seenHistory.delete(key);
          historyFrame = latest;
        }
      }

      const releases = view.nativeLifecycle?.neutralReleases ?? [];
      const current = new Set(releases.map(r => r.actionId));
      for (const id of seenNeutral) if (!current.has(id)) seenNeutral.delete(id);
      for (const release of releases) {
        if (seenNeutral.has(release.actionId)) continue;
        seenNeutral.add(release.actionId);
        events.push({type:'NEUTRAL_RELEASE', ...release});
      }

      for (const item of view.nativeLifecycle?.normalFlow?.history ?? []) {
        if (item.type!=='TAUNT_RECIPIENT' || item.receipt.id<=lastTauntId) continue;
        lastTauntId=item.receipt.id;
        events.push({type:'TAUNT_RECIPIENT',frame:item.frame,receipt:item.receipt});
      }
      const freshContacts = [];
      for (const contact of view.nativeLifecycle?.contacts?.confirmed ?? []) {
        if (contact.id <= lastContactId) continue;
        lastContactId = contact.id;
        if (contact.hpBefore <= contact.hpAfter) continue;
        freshContacts.push(contact);
        events.push(Object.freeze({type: 'MOVE_CONTACT', frame: contact.frame, contact}));
      }

      if (previous) {
        combatants.forEach((combatant, slot) => {
          const before = previous[slot];
          if (!combatant?.present || !before?.present) return;
          const hpAfter = combatant.hp?.current ?? 0, maxHp = Math.max(1, combatant.hp?.maximum ?? 1);
          // A new maximum is a new body (an evolution begins or ends): its HP is told in another scale, nobody struck or healed it.
          const hpBefore = (before.hp?.maximum ?? maxHp) === (combatant.hp?.maximum ?? maxHp) ? before.hp?.current ?? 0 : hpAfter;
          // Native hit procs update the slot directly without a STATUS_APPLIED
          // receipt. Only the transition is audible, never a duration refresh.
          const code = combatant.status?.code ?? 0;
          if (code && code !== before.status && hpAfter > 0 &&
              !events.some(e => e.type === 'STATUS' && e.slot === slot && e.code === code)) {
            events.push(Object.freeze({type: 'STATUS_SOUND', frame, slot, code}));
          }
          if (hpAfter < hpBefore) {
            const meta = hitMetaBySlot.get(combatant.slot ?? slot);
            const contacts = freshContacts.filter(c => c.targetSlot === slot);
            const ratio = (hpBefore-hpAfter)/maxHp;
            if (coversDelta(contacts, hpBefore, hpAfter)) {
              const anyCritical = contacts.some(c => c.critical === true) || meta?.critical === true;
              contacts.forEach((c, i) => {
                const damage = c.hpBefore-c.hpAfter;
                events.push(Object.freeze({type:'HIT', frame:c.frame, slot, damage, hpBefore:c.hpBefore,
                  hpAfter:c.hpAfter, maxHp, ratio:damage/maxHp, critical:c.critical ?? (contacts.length === 1 && anyCritical),
                  contactId:c.id, actionId:c.actionId, actorId:c.actorId, attackerSlot:c.slot, moveId:c.moveId, contact:c,
                  // The upstream audio and combo count consume one cue per observed target HP delta.
                  sound: i === contacts.length-1 ? {ratio, critical:anyCritical} : false}));
              });
            } else if (!contacts.length && !meta && battleFxDotTick({code: before.status, maxHp, hpBefore, hpAfter})) {
              // A burn, poison or curse tick: the HP bar drains, the status loop shows why; no flash, knock or hit sound.
              events.push(Object.freeze({type: 'DOT', frame, slot, damage: hpBefore-hpAfter, hpBefore, hpAfter, maxHp,
                ratio, code: before.status}));
            } else {
              const single = !contacts.length && meta?.single === true && meta.hp === hpAfter;
              events.push(Object.freeze({type:'HIT', frame, slot, damage:hpBefore-hpAfter, hpBefore, hpAfter, maxHp, ratio,
                critical:single && meta.critical === true, contactId:null, attackerSlot:single ? meta.attackerSlot : null,
                moveId:single ? meta.moveId : null, sound:{ratio, critical:meta?.critical === true}}));
            }
          } else if (hpAfter > hpBefore) {
            events.push(Object.freeze({type: 'HEAL', frame, slot, amount: hpAfter - hpBefore, maxHp}));
          }
          if (combatant.down && !before.down) {
            const teamLeft = combatants.filter(c => c?.present && c.team === combatant.team && !c.down).length;
            events.push(Object.freeze({type: 'KO', frame, slot, teamDown: teamLeft === 0}));
          }
        });
      }
      if (view.nativeLifecycle?.flash?.active) events.push(Object.freeze({type: 'FLASH', frame}));
      if (view.outcome?.ended && !ended) {
        ended = true;
        events.push(Object.freeze({type: 'END', frame, verdict: view.outcome.verdict, winningTeam: view.outcome.winningTeam ?? null}));
      }
      previous = combatants.map(c => c ? {present: c.present, down: c.down, hp: {current: c.hp?.current ?? 0, maximum: c.hp?.maximum ?? null}, status: c.status?.code ?? 0} : null);
      return events;
    }
  });
}

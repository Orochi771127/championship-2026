// World map survival: batch 0 PROTOTYPE simulation (2026-11-30).
//
// One zone, a tamer the player moves, one AI partner, packs of minions led by an
// elite, a boss with telegraphed area attacks, chests and a danger level that rises
// with time. Every number here is a placeholder chosen to make the prototype
// readable; the real rules (move kits, stat conversion, loot) arrive in batch 2.
// Pure: no DOM, no Pixi, no save. Positions are hunt world px (16 px per tile).

const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export const WORLD_STRATEGIES = Object.freeze(['BALANCED', 'GUARD', 'ATTACK']);

export const WORLD_PROTOTYPE_RULES = Object.freeze({
  tamer: { hp: 220, speed: 118, radius: 5 },
  partner: { hp: 420, speed: 150, radius: 6, attack: 22, attackEvery: 0.8, reach: 30, aggro: 190, leash: 150,
    skill: { damage: 70, radius: 52, cooldown: 4, range: 170 } },
  minion: { hp: 60, speed: 92, radius: 5, attack: 3, attackEvery: 1.1, reach: 22, aggro: 170, leash: 330 },
  elite: { hp: 260, speed: 84, radius: 7, attack: 11, attackEvery: 1.3, reach: 26, aggro: 190, leash: 360 },
  boss: { hp: 1500, speed: 40, radius: 14, aggro: 250, attackEvery: 2.6, warn: 1.1, enrageAt: 0.5 },
  danger: { every: 45, max: 10, hpPerLevel: 0.12, attackPerLevel: 0.1 },
  chest: { openSeconds: 1.5, reach: 26 }
});

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/**
 * terrain: createWorldZoneTerrain(). start: {x, y}. packs: [{x, y, minions, elite}].
 * boss: {x, y} or null. chests: [{x, y}].
 */
export function createWorldPrototypeSim({ terrain, start, packs = [], boss = null, chests = [], seed = 1, carry = null, rules = WORLD_PROTOTYPE_RULES }) {
  const random = mulberry32(seed);
  let nextId = 1;
  const events = [];
  const emit = event => { events.push(event); };

  const body = (kind, x, y, base, extra = {}) => ({
    id: nextId++, kind, x, y, vx: 0, vy: 0, facing: 1, hp: base.hp, maxHp: base.hp, radius: base.radius,
    hitUntil: 0, attackUntil: 0, attackAt: 0, attackAngle: 0, castId: 0, ...extra
  });

  const state = {
    time: 0, status: 'RUNNING', danger: 1, dangerProgress: 0, coins: 0, kills: 0,
    strategy: 'BALANCED', focusId: null, skillReadyAt: 0,
    tamer: body('TAMER', start.x, start.y, rules.tamer),
    partner: body('PARTNER', start.x + 18, start.y + 10, rules.partner),
    enemies: [], telegraphs: [], bullets: [], chests: chests.map((chest, index) => ({ id: index + 1, x: chest.x, y: chest.y, progress: 0, opened: false }))
  };

  // What the tamer and partner bring from the zone before (batch 1: hp, coins, clock, kills).
  if (carry) {
    for (const who of ['tamer', 'partner']) if (carry[who]) Object.assign(state[who], { hp: carry[who].hp, maxHp: carry[who].maxHp });
    state.coins = carry.coins ?? 0; state.kills = carry.kills ?? 0; state.time = carry.time ?? 0;
    state.danger = clamp(1 + Math.floor(state.time / rules.danger.every), 1, rules.danger.max);
  }
  const scaled = (base) => {
    const level = state.danger - 1;
    return { ...base, hp: Math.round(base.hp * (1 + rules.danger.hpPerLevel * level)), attack: (base.attack ?? 0) * (1 + rules.danger.attackPerLevel * level) };
  };
  function spawnPack(pack, packIndex) {
    const members = [];
    if (pack.elite) members.push({ kind: 'ELITE', base: scaled(rules.elite) });
    for (let i = 0; i < pack.minions; i++) members.push({ kind: 'MINION', base: scaled(rules.minion) });
    members.forEach((member, slot) => {
      const angle = slot / members.length * TAU, spread = slot === 0 && pack.elite ? 0 : 22 + random() * 16;
      const spot = terrain.nearestOpen(pack.x + Math.cos(angle) * spread, pack.y + Math.sin(angle) * spread, member.base.radius) ?? pack;
      state.enemies.push(body(member.kind, spot.x, spot.y, member.base, { rules: member.base, packIndex, homeX: spot.x, homeY: spot.y, slot, wander: random() * TAU, alert: false }));
    });
  }
  packs.forEach(spawnPack);
  if (boss) {
    state.enemies.push(body('BOSS', boss.x, boss.y, rules.boss, { rules: rules.boss, packIndex: -1, homeX: boss.x, homeY: boss.y, slot: 0, alert: false, pattern: 0, enraged: false }));
    // The boss's own guard: weaker bodies that gang up while the player watches the ground.
    spawnPack({ x: boss.x, y: boss.y + 46, minions: boss.minions ?? 4, elite: false }, -1);
  }

  const alive = unit => unit.hp > 0;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const enemiesAlive = () => state.enemies.filter(alive);

  function moveBody(unit, tx, ty, speed, dt, stopAt = 2) {
    const dx = tx - unit.x, dy = ty - unit.y, gap = Math.hypot(dx, dy);
    if (gap <= stopAt) { unit.vx = 0; unit.vy = 0; return; }
    const pace = speed * terrain.speedAt(unit.x, unit.y), step = Math.min(gap - stopAt, pace * dt);
    const next = terrain.slide(unit.x, unit.y, dx / gap * step, dy / gap * step, unit.radius);
    unit.vx = (next.x - unit.x) / dt; unit.vy = (next.y - unit.y) / dt;
    if (Math.abs(unit.vx) > 1) unit.facing = Math.sign(unit.vx);
    unit.x = next.x; unit.y = next.y;
  }

  function damage(target, amount, source) {
    if (!alive(target) || state.status !== 'RUNNING') return;
    const dealt = Math.max(1, Math.round(amount));
    target.hp = Math.max(0, target.hp - dealt);
    target.hitUntil = state.time + 0.22;
    emit({ type: 'HIT', targetId: target.id, kind: target.kind, x: target.x, y: target.y, amount: dealt, sourceKind: source?.kind ?? null });
    if (target.hp > 0) return;
    emit({ type: 'DOWN', targetId: target.id, kind: target.kind, x: target.x, y: target.y });
    if (target.kind === 'TAMER') { state.status = 'DEFEATED'; emit({ type: 'RUN_END', result: 'DEFEATED' }); return; }
    if (target.kind === 'PARTNER') return;
    state.kills++;
    const coins = target.kind === 'BOSS' ? 400 : target.kind === 'ELITE' ? 60 : 12;
    state.coins += coins;
    emit({ type: 'LOOT', x: target.x, y: target.y, coins, from: target.kind });
    if (state.focusId === target.id) state.focusId = null;
  }

  function strike(unit, target, rulesOf) {
    if (state.time < unit.attackAt) return;
    unit.attackAt = state.time + rulesOf.attackEvery;
    unit.attackUntil = state.time + 0.28;
    unit.attackAngle = Math.atan2(target.y - unit.y, target.x - unit.x);
    unit.castId++;
    emit({ type: 'ATTACK', sourceId: unit.id, kind: unit.kind, x: unit.x, y: unit.y, tx: target.x, ty: target.y });
    damage(target, rulesOf.attack, unit);
  }

  function stepPartner(dt) {
    const partner = state.partner, tamer = state.tamer, rule = rules.partner;
    if (!alive(partner)) { partner.vx = partner.vy = 0; return; }
    const foes = enemiesAlive();
    const focus = foes.find(foe => foe.id === state.focusId) ?? null;
    let target = focus;
    if (!target) {
      // GUARD answers whoever is closest to the tamer; ATTACK goes for whoever is closest to itself.
      const anchor = state.strategy === 'GUARD' ? tamer : partner;
      const reach = state.strategy === 'GUARD' ? 90 : state.strategy === 'ATTACK' ? rule.aggro * 1.5 : rule.aggro;
      let best = reach;
      for (const foe of foes) {
        if (!foe.alert && state.strategy !== 'ATTACK') continue;
        const gap = distance(foe, anchor);
        if (gap < best) { best = gap; target = foe; }
      }
    }
    const leash = state.strategy === 'ATTACK' ? rule.leash * 2 : state.strategy === 'GUARD' ? 80 : rule.leash;
    if (target && (focus || distance(target, tamer) <= leash + rule.aggro)) {
      const reach = rule.reach + target.radius;
      if (distance(partner, target) > reach) moveBody(partner, target.x, target.y, rule.speed, dt, reach - 2);
      else { partner.vx = partner.vy = 0; strike(partner, target, rule); }
      return;
    }
    // Nobody to fight: walk at the tamer's side.
    const side = tamer.facing >= 0 ? -1 : 1;
    moveBody(partner, tamer.x + side * 20, tamer.y + 12, rule.speed, dt, distance(partner, tamer) > 34 ? 6 : 26);
  }

  function stepEnemy(enemy, dt, pack) {
    const tamer = state.tamer, partner = state.partner, rule = enemy.rules;
    const prey = [tamer, partner].filter(alive);
    if (!prey.length) { enemy.vx = enemy.vy = 0; return; }
    const nearest = prey.reduce((a, b) => distance(enemy, a) <= distance(enemy, b) ? a : b);
    const fromHome = Math.hypot(enemy.x - enemy.homeX, enemy.y - enemy.homeY);
    if (!enemy.alert && distance(enemy, nearest) < rule.aggro) {
      // One body noticing wakes the whole pack: that is the gang-up.
      for (const mate of pack) if (!mate.alert) { mate.alert = true; emit({ type: 'ALERT', sourceId: mate.id, kind: mate.kind, x: mate.x, y: mate.y }); }
    }
    if (enemy.alert && rule.leash && fromHome > rule.leash && distance(enemy, nearest) > rule.aggro) enemy.alert = false;
    if (enemy.kind === 'BOSS') { stepBoss(enemy, dt, nearest); return; }
    if (!enemy.alert) {
      enemy.wander += dt * 0.5;
      moveBody(enemy, enemy.homeX + Math.cos(enemy.wander) * 14, enemy.homeY + Math.sin(enemy.wander * 0.8) * 10, rule.speed * 0.35, dt, 3);
      return;
    }
    // Every second minion keeps its distance and fires a plain pattern (Owner: 小怪招式…彈幕…不用很華麗).
    if (enemy.kind === 'MINION' && enemy.slot % 2 === 1) { stepShooter(enemy, dt, nearest); return; }
    // Minions take a slot round their prey so they surround it instead of stacking.
    const target = enemy.kind === 'ELITE' ? nearest : (enemy.slot % 3 === 0 && alive(tamer) ? tamer : nearest);
    const reach = rule.reach + target.radius;
    if (distance(enemy, target) > reach) {
      const angle = enemy.slot * 2.4 + enemy.packIndex;
      moveBody(enemy, target.x + Math.cos(angle) * (reach - 6), target.y + Math.sin(angle) * (reach - 6) * 0.8, rule.speed, dt, 3);
      if (distance(enemy, target) > reach) return;
    } else { enemy.vx = enemy.vy = 0; }
    strike(enemy, target, rule);
  }

  const SHOT = Object.freeze({ speed: 150, radius: 4, life: 2.4, damage: 3, every: 1.8, keep: 110, cap: 160 });
  function stepShooter(enemy, dt, target) {
    const gap = distance(enemy, target), angle = Math.atan2(target.y - enemy.y, target.x - enemy.x);
    if (gap > SHOT.keep + 30) moveBody(enemy, target.x, target.y, enemy.rules.speed, dt, SHOT.keep);
    else if (gap < SHOT.keep - 30) moveBody(enemy, enemy.x - Math.cos(angle) * 40, enemy.y - Math.sin(angle) * 40, enemy.rules.speed * 0.8, dt, 2);
    else { enemy.vx = enemy.vy = 0; }
    if (state.time < enemy.attackAt || gap > SHOT.keep * 2) return;
    enemy.attackAt = state.time + SHOT.every * (0.85 + random() * 0.3);
    enemy.attackUntil = state.time + 0.25; enemy.attackAngle = angle; enemy.castId++;
    // Three patterns: a fan of three, a line of three, a ring of eight.
    const pattern = (enemy.id + enemy.castId) % 5, shots = [];
    if (pattern < 3) for (const turn of [-0.28, 0, 0.28]) shots.push([angle + turn, 0]);
    else if (pattern === 3) for (const delay of [0, 0.16, 0.32]) shots.push([angle, delay]);
    else for (let i = 0; i < 8; i++) shots.push([angle + i * Math.PI / 4, 0]);
    for (const [heading, delay] of shots) {
      if (state.bullets.length >= SHOT.cap) break;
      state.bullets.push({ id: nextId++, x: enemy.x, y: enemy.y - 2, vx: Math.cos(heading) * SHOT.speed, vy: Math.sin(heading) * SHOT.speed,
        radius: SHOT.radius, color: 0xff7a5a, kind: 'MINION_SHOT', bornAt: state.time + delay, dieAt: state.time + delay + SHOT.life, damage: SHOT.damage, sourceId: enemy.id });
    }
  }

  function stepBullets(dt) {
    const prey = [state.tamer, state.partner].filter(alive);
    let kept = 0;
    for (const shot of state.bullets) {
      if (state.time < shot.bornAt) { state.bullets[kept++] = shot; continue; }
      shot.x += shot.vx * dt; shot.y += shot.vy * dt;
      if (state.time >= shot.dieAt || !terrain.walkableAt(shot.x, shot.y)) continue;
      const hit = prey.find(unit => Math.hypot(unit.x - shot.x, unit.y - shot.y) <= unit.radius + shot.radius + 2);
      if (hit) { damage(hit, shot.damage * (1 + rules.danger.attackPerLevel * (state.danger - 1)), { kind: 'MINION' }); continue; }
      state.bullets[kept++] = shot;
    }
    state.bullets.length = kept;
  }

  function stepBoss(bossUnit, dt, nearest) {
    const rule = bossUnit.rules;
    if (!bossUnit.alert) { bossUnit.vx = bossUnit.vy = 0; return; }
    if (!bossUnit.enraged && bossUnit.hp <= bossUnit.maxHp * rule.enrageAt) {
      bossUnit.enraged = true;
      emit({ type: 'BOSS_ENRAGE', x: bossUnit.x, y: bossUnit.y });
      spawnPack({ x: bossUnit.x, y: bossUnit.y, minions: 4, elite: false }, -1);
      for (const mate of state.enemies) if (mate.packIndex === -1) mate.alert = true;
    }
    if (Math.hypot(bossUnit.x - bossUnit.homeX, bossUnit.y - bossUnit.homeY) < 70) moveBody(bossUnit, nearest.x, nearest.y, rule.speed, dt, 70);
    else moveBody(bossUnit, bossUnit.homeX, bossUnit.homeY, rule.speed, dt, 30);
    if (state.time < bossUnit.attackAt) return;
    const every = rule.attackEvery * (bossUnit.enraged ? 0.7 : 1), warn = rule.warn * (bossUnit.enraged ? 0.85 : 1);
    bossUnit.attackAt = state.time + every;
    bossUnit.attackUntil = state.time + warn;
    bossUnit.attackAngle = Math.atan2(nearest.y - bossUnit.y, nearest.x - bossUnit.x);
    bossUnit.castId++;
    const shapes = bossUnit.enraged ? ['CIRCLE', 'CONE', 'LINE', 'RING'] : ['CIRCLE', 'CONE', 'LINE'];
    const shape = shapes[bossUnit.pattern++ % shapes.length];
    const common = { id: nextId++, shape, sourceId: bossUnit.id, startedAt: state.time, hitsAt: state.time + warn, damage: shape === 'RING' ? 34 : 42 };
    const angle = bossUnit.attackAngle;
    if (shape === 'CIRCLE') state.telegraphs.push({ ...common, x: nearest.x, y: nearest.y, radius: 58 });
    else if (shape === 'CONE') state.telegraphs.push({ ...common, x: bossUnit.x, y: bossUnit.y, angle, spread: 0.62, radius: 190 });
    else if (shape === 'LINE') state.telegraphs.push({ ...common, x: bossUnit.x, y: bossUnit.y, angle, length: 260, halfWidth: 22 });
    else state.telegraphs.push({ ...common, x: bossUnit.x, y: bossUnit.y, inner: 62, radius: 150 });
    emit({ type: 'TELEGRAPH', shape, x: bossUnit.x, y: bossUnit.y });
  }

  function insideTelegraph(mark, unit) {
    const dx = unit.x - mark.x, dy = unit.y - mark.y, gap = Math.hypot(dx, dy);
    if (mark.shape === 'CIRCLE') return gap <= mark.radius + unit.radius;
    if (mark.shape === 'RING') return gap >= mark.inner - unit.radius && gap <= mark.radius + unit.radius;
    if (mark.shape === 'CONE') {
      const turn = Math.atan2(Math.sin(Math.atan2(dy, dx) - mark.angle), Math.cos(Math.atan2(dy, dx) - mark.angle));
      return gap <= mark.radius + unit.radius && Math.abs(turn) <= mark.spread;
    }
    const along = dx * Math.cos(mark.angle) + dy * Math.sin(mark.angle), across = -dx * Math.sin(mark.angle) + dy * Math.cos(mark.angle);
    return along >= -unit.radius && along <= mark.length + unit.radius && Math.abs(across) <= mark.halfWidth + unit.radius;
  }

  function stepTelegraphs() {
    for (const mark of state.telegraphs) {
      if (mark.resolved || state.time < mark.hitsAt) continue;
      mark.resolved = true;
      emit({ type: 'TELEGRAPH_HIT', mark });
      const source = state.enemies.find(enemy => enemy.id === mark.sourceId) ?? null;
      for (const unit of [state.tamer, state.partner]) if (alive(unit) && insideTelegraph(mark, unit)) damage(unit, mark.damage * (1 + rules.danger.attackPerLevel * (state.danger - 1)), source);
    }
    state.telegraphs = state.telegraphs.filter(mark => state.time < mark.hitsAt + 0.35);
  }

  function stepChests(dt) {
    for (const chest of state.chests) {
      if (chest.opened) continue;
      const near = alive(state.tamer) && distance(chest, state.tamer) <= rules.chest.reach;
      chest.progress = near ? Math.min(1, chest.progress + dt / rules.chest.openSeconds) : 0;
      if (chest.progress < 1) continue;
      chest.opened = true;
      const coins = 80 + Math.floor(random() * 60);
      state.coins += coins;
      emit({ type: 'CHEST_OPEN', chestId: chest.id, x: chest.x, y: chest.y, coins });
    }
  }

  return Object.freeze({
    state, rules,
    /** What the next zone receives (see WORLD_MAP_WORK_SPLIT: carry / carryOut). */
    carryOut() {
      const keep = unit => ({ hp: unit.hp, maxHp: unit.maxHp });
      return { tamer: keep(state.tamer), partner: keep(state.partner), coins: state.coins, kills: state.kills, time: state.time };
    },
    /** Move the tamer and partner together (a warp, or a new entry point). */
    place(x, y) {
      state.tamer.x = x; state.tamer.y = y;
      const spot = terrain.nearestOpen(x + 18, y + 10, state.partner.radius) ?? { x, y };
      state.partner.x = spot.x; state.partner.y = spot.y;
      state.bullets.length = 0;
    },
    /** Drain the events raised since the last call. */
    takeEvents() { return events.splice(0, events.length); },
    setStrategy(strategy) { if (WORLD_STRATEGIES.includes(strategy)) state.strategy = strategy; },
    focus(enemyId) { state.focusId = enemiesAlive().some(enemy => enemy.id === enemyId) ? enemyId : null; },
    /** The partner's move button: an area hit on its focus (or the nearest alert enemy). */
    castSkill() {
      const partner = state.partner, rule = rules.partner.skill;
      if (state.status !== 'RUNNING' || !alive(partner) || state.time < state.skillReadyAt) return false;
      const foes = enemiesAlive();
      const target = foes.find(foe => foe.id === state.focusId)
        ?? foes.filter(foe => distance(foe, partner) <= rule.range).sort((a, b) => distance(a, partner) - distance(b, partner))[0];
      if (!target) return false;
      state.skillReadyAt = state.time + rule.cooldown;
      partner.attackUntil = state.time + 0.4; partner.attackAngle = Math.atan2(target.y - partner.y, target.x - partner.x); partner.castId++;
      emit({ type: 'SKILL', x: target.x, y: target.y, radius: rule.radius, fromX: partner.x, fromY: partner.y });
      for (const foe of foes) if (distance(foe, target) <= rule.radius + foe.radius) damage(foe, rule.damage, partner);
      return true;
    },
    /** input: {x, y} direction, each -1..1. */
    step(dt, input = { x: 0, y: 0 }) {
      if (state.status !== 'RUNNING' || !(dt > 0)) return state;
      dt = Math.min(dt, 0.1);
      state.time += dt;
      const level = clamp(1 + Math.floor(state.time / rules.danger.every), 1, rules.danger.max);
      if (level !== state.danger) { state.danger = level; emit({ type: 'DANGER_UP', level }); }
      state.dangerProgress = level >= rules.danger.max ? 1 : (state.time % rules.danger.every) / rules.danger.every;

      const tamer = state.tamer, push = Math.hypot(input.x, input.y);
      if (push > 0.08) {
        const scale = Math.min(1, push) / push, pace = rules.tamer.speed * terrain.speedAt(tamer.x, tamer.y);
        const next = terrain.slide(tamer.x, tamer.y, input.x * scale * pace * dt, input.y * scale * pace * dt, tamer.radius);
        tamer.vx = (next.x - tamer.x) / dt; tamer.vy = (next.y - tamer.y) / dt;
        if (Math.abs(tamer.vx) > 1) tamer.facing = Math.sign(tamer.vx);
        tamer.x = next.x; tamer.y = next.y;
      } else { tamer.vx = 0; tamer.vy = 0; }

      stepPartner(dt);
      const packsAlive = new Map();
      for (const enemy of state.enemies) if (alive(enemy)) { if (!packsAlive.has(enemy.packIndex)) packsAlive.set(enemy.packIndex, []); packsAlive.get(enemy.packIndex).push(enemy); }
      for (const enemy of state.enemies) if (alive(enemy)) stepEnemy(enemy, dt, packsAlive.get(enemy.packIndex));
      stepTelegraphs();
      stepBullets(dt);
      stepChests(dt);
      return state;
    }
  });
}

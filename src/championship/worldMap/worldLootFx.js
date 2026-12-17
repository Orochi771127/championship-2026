// World map: chests, coins and dropped items that move (Owner 2026-11-30: 「寶箱啊，金幣呀道具啊，
// 噴裝什麼的都要幫我做成動態的…這是一款網頁的動作遊戲不可能很死板」).
//
// Presentation only, in the zone's world layer, in world px. The battle owns what is in a chest,
// what a kill pays and what lies on the ground; this module turns its events and state into motion:
//   - a chest breathes and glints while it waits, rattles while the tamer opens it, then throws its
//     lid back, shines a beam and sprays its coins and items out in arcs (the loot spray);
//   - every coin spins, bounces twice, rests a moment, then is drawn into the tamer and counted;
//   - dropped items (batch 2's state.drops) pop in, bob under a beam in their rarity colour, and
//     fly to the tamer when picked up.
// Layered, short and eased (game-feel skill): pop with overshoot, settle with ease-out, return to rest.
// Pooled sprites, textures made once per zone, a hard cap on live coins; reduced motion keeps the
// counting and drops the travel.

const GRAVITY = 900;            // world px / s² on the height axis
const COIN_CAP = 140;
const CHEST_SCALE = 1.6;   // a chest reads at a glance on a phone
const COIN_SCALE = 1.35;
const RARITY = Object.freeze({ COMMON: 0xd9e2ea, RARE: 0x4d7cff, EPIC: 0xa259ff, LEGEND: 0xffd23f });
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const easeOutBack = t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
const easeOut = t => 1 - (1 - t) ** 3;

function makeTextures(PIXI, renderer, ink, coinTexture = null) {
  const bake = (draw, w, h) => {
    const g = new PIXI.Graphics(); draw(g);
    const texture = renderer.generateTexture({ target: g, frame: new PIXI.Rectangle(0, 0, w, h), resolution: 2 });
    g.destroy(); texture.source.scaleMode = 'nearest';
    return texture;
  };
  // A coin: the game's own coin picture (Bits), which the session lends at the size of the plain disc it
  // replaces (worldCoinMark.js); that disc (gold, ink rim, a bright notch) is still drawn when the picture did
  // not load. It spins by squeezing its width. A lent picture is not this zone's to destroy.
  const coin = coinTexture ?? bake(g => g.circle(7, 7, 6).fill(0xffd23f).stroke({ color: ink, width: 2 }).rect(5, 4, 2, 6).fill(0xfff6c2), 14, 14);
  // A chest body and its lid, drawn to sit on a hinge at the lid's back edge.
  const body = bake(g => {
    g.roundRect(1, 1, 24, 15, 3).fill(0xb86a2c).stroke({ color: ink, width: 2 });
    g.rect(1, 6, 24, 3).fill(0xffd23f).rect(11, 4, 4, 7).fill(0xfff2b0).stroke({ color: ink, width: 1.5 });
  }, 26, 17);
  const lid = bake(g => g.roundRect(1, 1, 24, 9, 4).fill(0xd8843a).stroke({ color: ink, width: 2 }).rect(1, 6, 24, 2).fill(0xffd23f), 26, 11);
  // A gem for items: white so a tint gives its rarity colour.
  const gem = bake(g => g.poly([7, 1, 13, 7, 7, 13, 1, 7]).fill(0xffffff).stroke({ color: ink, width: 2 }).poly([7, 3, 10, 7, 7, 7]).fill(0xffffff), 14, 14);
  // A four-point sparkle.
  const star = bake(g => g.poly([6, 0, 7.4, 4.6, 12, 6, 7.4, 7.4, 6, 12, 4.6, 7.4, 0, 6, 4.6, 4.6]).fill(0xffffff), 12, 12);
  // A soft vertical beam (canvas gradient), added on top for light.
  const canvas = document.createElement('canvas'); canvas.width = 16; canvas.height = 64;
  const ctx = canvas.getContext('2d'), fade = ctx.createLinearGradient(0, 0, 0, 64);
  fade.addColorStop(0, 'rgba(255,255,255,0)'); fade.addColorStop(0.5, 'rgba(255,255,255,.55)'); fade.addColorStop(1, 'rgba(255,255,255,.9)');
  ctx.fillStyle = fade; ctx.fillRect(4, 0, 8, 64);
  const beam = PIXI.Texture.from(canvas);
  return { coin, body, lid, gem, star, beam, list: [coin, body, lid, gem, star, beam].filter(texture => texture !== coinTexture) };
}

/**
 * layer: a world-px container in the zone scene. liftAt(x, y): screen lift of raised ground.
 * visible(x, y): fog says in sight. onCollect({coins, item}): a coin or item reached the tamer.
 */
export function createWorldLootFx({ PIXI, renderer, layer, battle, liftAt, visible, seen, onCollect = () => {}, reducedMotion = false, coinTexture = null }) {
  const ink = 0x14141f;
  const tex = makeTextures(PIXI, renderer, ink, coinTexture);
  const root = new PIXI.Container(); layer.addChild(root);
  const pool = [], coins = [], sparks = [], chests = new Map(), drops = new Map();
  let time = 0, disposed = false;

  const sprite = texture => {
    const node = pool.pop() ?? new PIXI.Sprite();
    node.texture = texture; node.anchor.set(0.5); node.alpha = 1; node.rotation = 0; node.scale.set(1); node.tint = 0xffffff; node.blendMode = 'normal'; node.visible = true;
    root.addChild(node);
    return node;
  };
  const release = node => { node.visible = false; root.removeChild(node); pool.push(node); };

  // ---- Coins and items thrown out of a chest or a fallen enemy ---------------------------------
  function spray(x, y, count, { items = [], power = 1 } = {}) {
    const pieces = [...Array(Math.min(count, 16)).fill(null).map(() => ({ kind: 'COIN' })), ...items.map(item => ({ kind: 'ITEM', item }))];
    pieces.forEach((piece, index) => {
      if (coins.length >= COIN_CAP) return;
      const angle = Math.random() * Math.PI * 2, speed = (70 + Math.random() * 90) * power;
      const node = sprite(piece.kind === 'ITEM' ? tex.gem : tex.coin);
      if (piece.kind === 'ITEM') node.tint = RARITY[piece.item?.rarity] ?? RARITY.RARE;
      coins.push({ node, kind: piece.kind, item: piece.item ?? null, x, y, z: 6, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * 0.7,
        vz: 220 + Math.random() * 140 * power, bounces: 0, state: reducedMotion ? 'HOME' : 'FLY', restUntil: 0, spin: Math.random() * 6, delay: index * 0.025 });
    });
  }
  function sparkle(x, y, color = 0xffffff, life = 0.5, size = 1) {
    if (reducedMotion) return;
    const node = sprite(tex.star); node.tint = color; node.blendMode = 'add';
    sparks.push({ node, x, y, life, at: time, size, drift: (Math.random() - 0.5) * 20 });
  }

  // ---- Chests ----------------------------------------------------------------------------------
  function chestView(chest) {
    let view = chests.get(chest.id);
    if (view) return view;
    const holder = new PIXI.Container(), shadow = new PIXI.Graphics().ellipse(0, 0, 15, 5).fill({ color: 0x02070a, alpha: 0.35 });
    const body = new PIXI.Sprite(tex.body), lid = new PIXI.Sprite(tex.lid), beam = new PIXI.Sprite(tex.beam);
    body.anchor.set(0.5, 1); lid.anchor.set(0.5, 1); lid.position.set(0, -13);
    beam.anchor.set(0.5, 1); beam.scale.set(3, 2.2); beam.blendMode = 'add'; beam.tint = 0xffe680; beam.alpha = 0;
    holder.addChild(shadow, beam, body, lid);
    holder.scale.set(CHEST_SCALE);
    root.addChildAt(holder, 0);
    view = { holder, body, lid, beam, openedAt: chest.opened ? -10 : null, glintAt: Math.random() * 2.5, phase: Math.random() * 6 };
    chests.set(chest.id, view);
    return view;
  }
  function drawChest(chest) {
    const view = chestView(chest), lift = liftAt(chest.x, chest.y);
    view.holder.visible = seen(chest.x, chest.y);
    if (!view.holder.visible) return;
    view.holder.position.set(chest.x, chest.y - lift);
    if (view.openedAt === null && chest.opened) view.openedAt = time;
    if (view.openedAt !== null) {
      // The lid flies back with an overshoot, the beam flares then fades, the chest settles.
      const t = clamp((time - view.openedAt) / 0.35, 0, 1), age = time - view.openedAt;
      view.lid.rotation = -1.9 * easeOutBack(t); view.lid.position.set(-4 * t, -13 - 4 * t);
      view.body.scale.set(1 + 0.25 * Math.max(0, 1 - age * 6), 1 - 0.2 * Math.max(0, 1 - age * 6));
      view.beam.alpha = age < 0.15 ? age / 0.15 : Math.max(0, 1 - (age - 0.15) / 0.9);
      view.holder.alpha = age > 4 ? 0.7 : 1;
      return;
    }
    // Waiting: it breathes and glints; while the tamer opens it, it rattles harder and the lid lifts.
    const progress = chest.progress ?? 0, breathe = reducedMotion ? 0 : Math.sin(time * 2.4 + view.phase);
    view.body.scale.set(1 + 0.03 * breathe, 1 - 0.03 * breathe);
    view.holder.rotation = progress > 0 && !reducedMotion ? Math.sin(time * 42) * 0.07 * progress : 0;
    view.lid.rotation = -0.25 * progress; view.lid.position.set(0, -13 - 3 * progress);
    view.beam.alpha = 0.25 * progress;
    if (time >= view.glintAt) { view.glintAt = time + 2.2 + Math.random() * 1.6; sparkle(chest.x + 12 - Math.random() * 24, chest.y - lift - 28, 0xfff2b0, 0.55, 1.1); }
  }

  // ---- Dropped items on the ground (batch 2's state.drops) --------------------------------------
  function dropView(drop) {
    let view = drops.get(drop.id);
    if (view) return view;
    const node = sprite(drop.kind === 'COINS' ? tex.coin : tex.gem);
    const beam = drop.kind === 'ITEM' ? sprite(tex.beam) : null;
    const color = drop.kind === 'ITEM' ? RARITY[drop.rarity] ?? RARITY.RARE : drop.kind === 'CHARGE' ? 0x2ec4f1 : 0xffd23f;
    if (drop.kind !== 'COINS') node.tint = color;
    if (beam) { beam.tint = color; beam.blendMode = 'add'; beam.anchor.set(0.5, 1); beam.scale.set(1.6, 1.4); }
    view = { node, beam, born: time, phase: Math.random() * 6 };
    drops.set(drop.id, view);
    return view;
  }

  function step(dt) {
    const state = battle.state, tamer = state.tamer;
    for (let i = coins.length - 1; i >= 0; i--) {
      const coin = coins[i];
      if (coin.delay > 0) { coin.delay -= dt; coin.node.visible = false; continue; }
      coin.node.visible = true;
      if (coin.state === 'FLY') {
        coin.x += coin.vx * dt; coin.y += coin.vy * dt; coin.vz -= GRAVITY * dt; coin.z += coin.vz * dt;
        if (coin.z <= 0) {
          coin.z = 0; coin.bounces++;
          if (coin.bounces >= 3) { coin.state = 'REST'; coin.restUntil = time + 0.5 + Math.random() * 0.4; }
          else { coin.vz = -coin.vz * 0.42; coin.vx *= 0.6; coin.vy *= 0.6; }
        }
      } else if (coin.state === 'REST') {
        coin.z = 1.5 + Math.sin(time * 6 + coin.spin) * 1.5;
        if (time >= coin.restUntil) coin.state = 'HOME';
      } else {
        // Drawn in: a pull that grows with time, aimed at the tamer's chest.
        const dx = tamer.x - coin.x, dy = tamer.y - coin.y, gap = Math.hypot(dx, dy) || 1;
        coin.pull = (coin.pull ?? 260) + 1400 * dt;
        const move = Math.min(gap, coin.pull * dt);
        coin.x += dx / gap * move; coin.y += dy / gap * move; coin.z += (16 - coin.z) * Math.min(1, dt * 8);
        if (gap < 8 || reducedMotion) {
          onCollect(coin.kind === 'ITEM' ? { item: coin.item } : { coins: 1 });
          sparkle(tamer.x, tamer.y - liftAt(tamer.x, tamer.y) - 16, coin.kind === 'ITEM' ? coin.node.tint : 0xffe680, 0.35, 0.7);
          release(coin.node); coins.splice(i, 1); continue;
        }
      }
      coin.spin += dt * 9;
      coin.node.scale.set((coin.kind === 'COIN' ? Math.max(0.15, Math.abs(Math.cos(coin.spin))) : 1) * COIN_SCALE, COIN_SCALE);
      coin.node.position.set(coin.x, coin.y - liftAt(coin.x, coin.y) - coin.z);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const spark = sparks[i], age = (time - spark.at) / spark.life;
      if (age >= 1) { release(spark.node); sparks.splice(i, 1); continue; }
      const pop = age < 0.3 ? easeOutBack(age / 0.3) : 1 - easeOut((age - 0.3) / 0.7);
      spark.node.scale.set(pop * spark.size); spark.node.alpha = 1 - age * 0.6; spark.node.rotation = age * 2;
      spark.node.position.set(spark.x + spark.drift * age, spark.y - 10 * age);
    }
    for (const chest of state.chests ?? []) drawChest(chest);
    // Drops from the battle state: pop in, bob under a beam, fly to the tamer when they leave the list.
    const live = new Set();
    for (const drop of state.drops ?? []) {
      live.add(drop.id);
      const view = dropView(drop), age = time - view.born, lift = liftAt(drop.x, drop.y);
      const inSight = visible(drop.x, drop.y);
      view.node.visible = inSight; if (view.beam) view.beam.visible = inSight;
      const pop = age < 0.35 ? easeOutBack(age / 0.35) : 1, bob = reducedMotion ? 0 : Math.sin(time * 3 + view.phase) * 2.5;
      view.node.scale.set(pop * (drop.kind === 'COINS' ? Math.max(0.2, Math.abs(Math.cos(time * 5 + view.phase))) : 1), pop);
      view.node.position.set(drop.x, drop.y - lift - 8 - bob);
      if (view.beam) { view.beam.position.set(drop.x, drop.y - lift); view.beam.alpha = 0.35 + 0.2 * Math.sin(time * 4 + view.phase); }
    }
    for (const [id, view] of drops) {
      if (live.has(id)) continue;
      // Taken: hand it to the coin path so it flies to the tamer and is counted there.
      const node = view.node;
      coins.push({ node, kind: 'ITEM', item: null, x: node.x, y: node.y + liftAt(node.x, node.y) + 8, z: 8, vx: 0, vy: 0, vz: 0, bounces: 3, state: 'HOME', spin: 0, delay: 0, counted: true });
      if (view.beam) release(view.beam);
      drops.delete(id);
    }
  }

  return Object.freeze({
    /** Events from the battle this frame; dt in seconds. */
    frame(dt, events) {
      if (disposed) return;
      time += dt;
      const usesDrops = Array.isArray(battle.state.drops), dropped = events.some(event => event.type === 'DROP');
      for (const event of events) {
        if (event.type === 'CHEST_OPEN') {
          // The spray is the show. When the battle puts the chest's loot on the ground (DROP), those
          // drops are the coins to watch; when it pays straight into the purse, the spray plays it out.
          if (!dropped) spray(event.x, event.y, 4 + Math.round((event.coins ?? 0) / 25), { items: event.items ?? [], power: 1.2 });
          for (let i = 0; i < 6; i++) sparkle(event.x + (Math.random() - 0.5) * 30, event.y - liftAt(event.x, event.y) - 10 - Math.random() * 30, 0xfff2b0, 0.6, 1.2);
        } else if (event.type === 'LOOT' && !usesDrops) {
          spray(event.x, event.y, 2 + Math.round((event.coins ?? 0) / 15), { power: event.from === 'BOSS' ? 1.6 : 0.8 });
        } else if (event.type === 'DROP' && usesDrops) {
          for (let i = 0; i < 3; i++) sparkle(event.x + (Math.random() - 0.5) * 16, event.y - liftAt(event.x, event.y) - 12, 0xffffff, 0.4, 0.8);
        }
      }
      step(dt);
    },
    diagnostics: () => ({ coins: coins.length, chests: chests.size, drops: drops.size, sparks: sparks.length, pooled: pool.length }),
    dispose() {
      if (disposed) return; disposed = true;
      root.destroy({ children: true });
      for (const node of pool) if (!node.destroyed) node.destroy();
      for (const texture of tex.list) texture.destroy(true);
      chests.clear(); drops.clear(); coins.length = 0; sparks.length = 0;
    }
  });
}

// Partners use the furniture of the cage they live in (Owner 2026-12-22, CAGE_PROPS_20261222): they hit bags,
// practice dummies and the dojo's drum, run on treadmills, pedal bikes, rest on cushions and drink at a dispenser. In the
// machine halls they run in the power wheel, throw the switch, charge on the pad, watch the hologram and the tanks, push
// the factory's button and turn valves. In the care rooms they lie on beds, stand in healing light and are scanned; in the
// hot spring they sit in the water.
//
// Product ranch only (ground.navigation). A use is one more thing an idle partner may do: it starts where the
// partner would have picked its next activity (a tap also calls one out of an ordinary walk), walks on the ranch navigation and ends in idle. It draws no random
// number and changes no stat, mood or save itself, and any other command (carry, stroke, tap, food, sleep) simply
// replaces it: `ranchCagePropUseOf` answers null as soon as the partner is doing something else. A use that was
// finished may be the partner's training (CAGE_USE_TRAINS_20261223, productTrainingPolicy.js): `called` = the player
// asked for it with a tap.
import { BATTLE_CHARACTER_PROFILES, BATTLE_SPECIES_ENTITIES } from '../../data/championship/battleCharacterProfiles.js';
import { battleSequenceTicks } from '../presentation/characterAnimationTimeline.js';

const Q12 = 4096, NEAR_Q12 = 6 * Q12, STRIKE_SHARE = .36, SETTLE_FRAMES = 12, LUNGE = 8, RUN = 1.15;

// Stations are native pixels inside the cage's own map, on walkable floor; `face` 1 looks right, 0 looks left. `mount`
// [x, y, lift] is where the partner is DRAWN while it uses the thing (up on a belt, in a saddle): the partner itself
// stays on its station, so no walk data and no meeting of two partners changes.
const spot = (x, y, face, mount = null) => Object.freeze({ x, y, face, mount: mount && Object.freeze(mount) });
const prop = (id, kind, ...stations) => Object.freeze({ id, kind, stations: Object.freeze(stations) });
const treadmill = (n, x) => prop(`treadmill-${n}`, 'RUN', spot(x, 51, 1, [-2, -10, 2]));
const bike = (n, x, y) => prop(`bike-${n}`, 'BIKE', spot(x, y + 8.5, 1, [-3, -8, 5]));
// Sports are routes: `legs` lead from the station along the map. `to` = [x, y, lift], `speed` native pixels a frame, `hop`
// how high the partner jumps on the way, `at` the part that answers (over the top of a hop, or at the leg's end).
const leg = (x, y, speed, more = {}) => Object.freeze({ to: Object.freeze([x, y, more.lift ?? 0]), speed, hop: more.hop ?? 0, at: more.at ?? null, end: more.end === true });
const sport = (id, kind, station, legs, also = []) => Object.freeze({ id, kind, also: Object.freeze(also), stations: Object.freeze([station]), legs: Object.freeze(legs) });
/** Once round an oval, against the clock like every athletics track: from the near straight to the right. */
const oval = (n, cx, cy, rx, ry, start) => { const steps = 40, a = Math.asin((start - cx) / rx), at = k => [cx + rx * Math.sin(a + k / steps * Math.PI * 2), cy + ry * Math.cos(a + k / steps * Math.PI * 2)];
  return sport(`lap-${n}`, 'LAP', spot(...at(0), 1), Array.from({ length: steps }, (_, k) => leg(...at(k + 1), RUN))); };
const course = (n, points) => sport(`lap-${n}`, 'LAP', spot(...points[0], 1), [...points.slice(1), points[0]].map(([x, y]) => leg(x, y, RUN)));
const also = (thing, ...ids) => Object.freeze({ ...thing, also: Object.freeze(ids) });
/** A bed with its curtain: the curtain opens for whoever lies down, and a tap on it is a tap on the bed. */
const curtained = (thing, curtain) => Object.freeze({ ...also(thing, curtain), at: curtain });

/** Furniture by the map a cage shows (its field definition). The waiting room's cushions keep clear of the logo on the floor. */
export const RANCH_CAGE_PROPS = Object.freeze({
  // The empty lot: the tyre under the tree, the chalk squares there and back, the pipes, the shade.
  0: Object.freeze([prop('tyre-swing', 'BAG', spot(44, 28, 1, [0, -4, 0]), spot(71, 28, 0, [0, -4, 0])),
    sport('hopscotch', 'LEAP', spot(24, 75, 1), [[25, 66.5], [31.5, 58.5], [26, 50.5], [20, 43], [33, 42], [26, 50.5], [18.5, 59.5], [25, 66.5], [24, 75]].map(([x, y], i) => leg(x, y, .55, { hop: i === 8 ? 3 : 6, at: 'hopscotch', end: true }))),
    prop('pipes', 'LOOK', spot(36, 84, 1)), prop('shade', 'REST', spot(40, 36, 1))]),
  // The sports ground.
  1: Object.freeze([also(prop('goal', 'KICK', spot(81, 72, 1), spot(111, 72, 0)), 'goal-2'), oval(1, 96, 70.5, 81.9, 39.4, 118), prop('pitch', 'BAT', spot(60, 166, 1)),
    prop('dispenser', 'DRINK', spot(124, 28, 1)), oval(2, 96, 70.5, 73.5, 32.7, 118)]),
  // The stadium.
  2: Object.freeze([course(1, [[151, 161], [208, 161], [215, 157], [219, 152], [220, 119], [223, 109], [230, 101], [241, 93], [260, 84], [264, 78], [263, 70], [259, 65], [252, 62], [35, 62], [28, 65], [24, 71], [24, 79], [28, 84], [54, 97], [62, 105], [67, 114], [69, 124], [69, 152], [73, 157], [79, 161], [105, 161]]),
    sport('high-jump', 'LEAP', spot(132, 150, 0), [leg(112, 129, 1.1), leg(105, 113, .62, { hop: 13, lift: 3.5, at: 'high-jump' }), leg(84, 122, .7, { hop: 5 })]),
    sport('hurdle-0', 'LEAP', spot(181, 156, 0), [leg(181, 147, 1.1), leg(181, 133, .8, { hop: 9, at: 'hurdle-2' }), leg(181, 118, .8, { hop: 9, at: 'hurdle-1' }), leg(181, 102, .8, { hop: 9, at: 'hurdle-0' }), leg(181, 95, 1.1)], ['hurdle-1', 'hurdle-2']),
    sport('long-jump', 'LEAP', spot(122, 80, 1), [leg(196, 80, 1.45), leg(222, 80, .95, { hop: 12 }), leg(222, 92, .5)]),
    course(2, [[151, 167], [208, 168], [218, 164], [224, 158], [227, 152], [228, 120], [232, 111], [239, 103], [266, 89], [271, 82], [273, 75], [271, 67], [266, 61], [258, 57], [248, 55], [35, 55], [25, 58], [19, 64], [16, 71], [16, 79], [19, 86], [27, 92], [49, 103], [56, 111], [60, 120], [61, 153], [64, 159], [71, 165], [81, 168]])]),
  // The volcano: a bath in the warm lava, the spring it falls from, the bubbles.
  6: Object.freeze([prop('lava-bath', 'REST', spot(108, 84, 1), spot(124, 156, 1)), prop('lava-spring', 'LOOK', spot(92, 60, 1)), prop('bubble-8', 'LOOK', spot(68, 108, 1)), prop('bubble-2', 'LOOK', spot(116, 156, 1))]),
  // The meadow: the grass nest, the white stone in the sun, and butterflies to watch.
  7: Object.freeze([prop('nest', 'REST', spot(79, 150, 1)), prop('butterfly-2', 'LOOK', spot(72, 76, 1)), prop('white-stone', 'REST', spot(103, 170, 1, [0, -10, 1.6])), prop('butterfly-0', 'LOOK', spot(84, 134, 0)),
    prop('butterfly-1', 'LOOK', spot(178, 173, 1))]),
  // The dojo.
  3: Object.freeze([prop('drum', 'DRUM', spot(262, 66, 1)),
    prop('dummy', 'DUMMY', spot(76, 30, 1, [4, 0, 0]), spot(116, 30, 0, [-4, 0, 0])),
    prop('rival', 'RIVAL', spot(172, 30, 1, [4, 0, 0]), spot(212, 30, 0, [-4, 0, 0]))]),
  // The gym.
  4: Object.freeze([prop('bag', 'BAG', spot(156, 50, 1, [0, -5, 0]), spot(189, 50, 0, [0, -5, 0])), treadmill(1, 95), bike(0, 120, 92.5),
    prop('dispenser', 'DRINK', spot(222, 50, 1)), prop('bag-2', 'BAG', spot(198, 86, 1)), bike(3, 148, 116.5), treadmill(2, 124),
    bike(1, 168, 92.5), treadmill(0, 66), bike(2, 100, 116.5)]),
  // The laboratory.
  5: Object.freeze([prop('hologram', 'LOOK', spot(100, 126, 1), spot(142, 126, 0)), prop('tank-3', 'LOOK', spot(236, 42, 0)), prop('tank-4', 'LOOK', spot(38, 132, 0)), prop('tank-1', 'LOOK', spot(156, 44, 1)), prop('tank-5', 'LOOK', spot(60, 124, 0)), prop('tank-2', 'LOOK', spot(187, 44, 1))]),
  // The beach: a towel under the parasol, the sand castle, surfboards, the surf, a float, the lighthouse, shade under a palm.
  8: Object.freeze([prop('towel', 'REST', spot(108, 180, 1)), prop('surf', 'SPLASH', spot(132, 140, 1), spot(172, 156, 0)), prop('castle', 'LOOK', spot(164, 172, 1)), prop('boards', 'LOOK', spot(68, 156, 0)),
    prop('palm-shade', 'REST', spot(84, 132, 0)), prop('beach-ball', 'LOOK', spot(188, 124, 1)), prop('lighthouse', 'LOOK', spot(236, 44, 1))]),
  // The high mountain: across the rope bridge and back, the hut with the light on, the open sky, a rest on the green ledge.
  9: Object.freeze([sport('bridge', 'LAP', spot(92, 148, 1), [leg(204, 148, RUN), leg(204, 156, .8), leg(92, 156, RUN), leg(92, 148, .8)]), prop('hut', 'LOOK', spot(252, 68, 1)), prop('ledge', 'REST', spot(44, 68, 1)), prop('view', 'LOOK', spot(148, 164, 0))]),
  // The forest: the owl in the hollow oak, the mossy log, mushrooms, the path between the firs.
  10: Object.freeze([prop('owl-oak', 'LOOK', spot(68, 140, 0), spot(44, 148, 1)), prop('log', 'REST', spot(116, 164, 0)), prop('mushrooms', 'LOOK', spot(28, 164, 0)), prop('fir-path', 'LOOK', spot(196, 44, 1))]),
  // The jungle: the giant flower, puddles to drink from, creepers on the rock.
  11: Object.freeze([prop('bloom', 'LOOK', spot(32, 68, 0)), prop('puddle-0', 'DRINK', spot(84, 60, 1)), prop('vines', 'LOOK', spot(156, 76, 1)), prop('puddle-1', 'DRINK', spot(172, 140, 1)), prop('butterfly-1', 'LOOK', spot(124, 44, 1)), prop('puddle-2', 'DRINK', spot(44, 36, 1))]),
  // The temple of the sun: the two winged statues, the great gate, a rest before the stairs.
  12: Object.freeze([prop('statue-l', 'LOOK', spot(76, 132, 0)), prop('altar', 'LOOK', spot(84, 76, 1)), prop('steps', 'REST', spot(96, 100, 1)), prop('statue-r', 'LOOK', spot(116, 132, 1))]),
  // The graveyard: the iron gate opens, the crow flies up, wisps, a nap by the old stones.
  13: Object.freeze([also(prop('gate-l', 'LOOK', spot(180, 172, 1)), 'gate-r'), prop('crow', 'LOOK', spot(140, 84, 0)), prop('wisp-0', 'LOOK', spot(44, 84, 0)), prop('graves', 'REST', spot(28, 44, 1)), prop('wisp-2', 'LOOK', spot(116, 36, 0))]),
  // The royal ranch: the rose swing, the ball, the trampoline, the coach, the canopy bed, dinner under a golden cover, the gate, the lion.
  36: Object.freeze([prop('swing', 'BAG', spot(36, 68, 0)), prop('ball', 'LOOK', spot(28, 84, 1)),
    sport('bounce', 'LEAP', spot(196, 164, 1), [leg(219.5, 163, .9, { hop: 14, lift: 4, at: 'bounce', end: true }), leg(219.5, 163, .8, { hop: 16, lift: 4, at: 'bounce', end: true }), leg(219.5, 163, .8, { hop: 16, lift: 4, at: 'bounce', end: true }), leg(196, 164, .9, { hop: 5 })]),
    also(prop('coach', 'LOOK', spot(196, 124, 1)), 'coach-wheels-0', 'coach-wheels-1'), prop('bed', 'LIE', spot(60, 44, 0, [-14, -8, 5.8])), also(prop('cover-0', 'DRINK', spot(172, 56, 0)), 'cover-1'), also(prop('gate-0', 'LOOK', spot(140, 164, 1)), 'gate-1'), prop('lion', 'LOOK', spot(84, 84, 0))]),
  // The stellar zoo: the saucer, the lift of light, the moon ball, two sleeping pods, the food machine, the rocket, the sign of light, the galaxy underfoot, the telescope.
  37: Object.freeze([also(prop('saucer', 'LOOK', spot(148, 100, 1)), 'saucer-glass-11'), also(prop('pod-1-lid', 'LIE', spot(36, 84, 0, [-10, -14, 4])), 'pod-1-lid-glass-10'), prop('ball', 'LOOK', spot(92, 100, 1)), prop('capsules', 'DRINK', spot(124, 52, 1)), also(prop('rocket', 'LOOK', spot(180, 60, 0)), 'rocket-bridge', 'rocket-fire', ...Array.from({ length: 8 }, (_, i) => `rocket-smoke-${i}`)), also(prop('pad', 'REST', spot(164, 164, 1, [14, 12.5, 1])), 'ring-0', 'ring-1', 'ring-2'),
    prop('hologram', 'LOOK', spot(76, 52, 1)), also(prop('pod-0-lid', 'LIE', spot(36, 60, 0, [-25, 2, 4])), 'pod-0-lid-glass-9'), prop('galaxy', 'LOOK', spot(92, 124, 1)), prop('telescope', 'LOOK', spot(204, 132, 1))]),
  // The factory.
  14: Object.freeze([prop('button', 'BUTTON', spot(186, 178, 0), spot(162, 168, 1)), prop('boiler-valve', 'VALVE', spot(196, 116, 1))]),
  // The small infirmary.
  15: Object.freeze([curtained(prop('bed', 'LIE', spot(60, 37, 1, [8, -11.5, 5.7])), 'curtain'), prop('scale', 'WEIGH', spot(13, 53, 1, [0, 0, 1])), prop('basket', 'LIE', spot(36, 84, 0, [-13.5, 3, 2.8]), spot(22, 76, 1, [.5, 11, 2.8]))]),
  // The hospital.
  16: Object.freeze([prop('pad-1', 'HEAL', spot(50, 163, 1, [0, 0, 1])), prop('scan-bed', 'SCAN', spot(148, 132, 1, [12, -11.4, 5])), also(prop('op-table', 'LIE', spot(84, 70, 1, [8, -14, 5.9])), 'op-lamp'), prop('capsule-1', 'LIE', spot(44, 117, 0, [-12, -10, 4.8])),
    prop('pad-2', 'HEAL', spot(142, 163, 0, [0, 0, 1])), prop('stretcher', 'LIE', spot(157, 173, 1, [6.5, 9, 6])), prop('capsule-2', 'LIE', spot(36, 147, 0, [-17.3, -4, 4.8]))]),
  // The hot spring: a bath is drawn lower than its bather stands, so the water closes round it.
  18: Object.freeze([prop('bath-1', 'BATHE', spot(148, 57, 1, [0, 0, -4])), prop('cushion-1', 'LIE', spot(309, 76, 1, [10, -5, 2.4])), prop('bath-2', 'BATHE', spot(208, 64, 0, [0, 0, -4])), prop('tipper', 'LISTEN', spot(294, 77, 1)),
    prop('bath-3', 'BATHE', spot(267, 49, 0, [0, 0, -4])), prop('cushion-3', 'LIE', spot(365, 76, 0, [-10, -5, 2.4])), prop('parasol', 'REST', spot(346, 34, 0)), prop('cushion-2', 'LIE', spot(340, 84, 0, [-3, -11, 2.4]))]),
  // The hall of the bear: sit on the cushion, strike the bowl and the wooden fish, look up at the keeper.
  23: Object.freeze([prop('cushion', 'LIE', spot(48, 84, 1, [0, 0, 1.4])), prop('singing-bowl', 'BELL', spot(68, 84, 1)), prop('wooden-fish', 'BELL', spot(28, 84, 0)), prop('statue', 'LOOK', spot(44, 68, 1))]),
  // The desert: baths in the soft sand, shade under the arch, old bones, the tumbleweed.
  19: Object.freeze([prop('sand-1', 'DUST', spot(140, 52, 1)), prop('arch', 'REST', spot(148, 28, 1)), prop('sand-3', 'DUST', spot(40, 84, 0)), prop('bones', 'LOOK', spot(212, 148, 1)), prop('sand-0', 'DUST', spot(84, 44, 1)), prop('tumbleweed', 'LOOK', spot(204, 172, 1)), prop('sand-2', 'DUST', spot(176, 132, 0))]),
  // The ice field: slide over the frozen lake, roll in the snow, the snowman, the igloo, a floe on the water.
  20: Object.freeze([sport('lake', 'SLIDE', spot(84, 76, 1), [leg(124, 84, 1.8), leg(164, 80, 1.5), leg(192, 70, 1.1), leg(208, 64, .6, { at: 'lake', end: true }), leg(200, 68, .5), leg(172, 82, 1.3), leg(140, 88, 1), leg(124, 88, .5)]), prop('snow', 'DUST', spot(92, 140, 1), spot(60, 148, 0)),
    prop('snowman', 'LOOK', spot(172, 132, 1)), prop('igloo', 'REST', spot(212, 84, 1)), prop('floe-5', 'LOOK', spot(108, 164, 0))]),
  // The garden: the bench under the roses, the flower beds, the barrow, a butterfly.
  17: Object.freeze([prop('bench', 'REST', spot(96, 28, 1, [0, -13, 3.4])), prop('bed-0', 'LOOK', spot(76, 68, 1)), prop('barrow', 'LOOK', spot(122, 68, 1)), prop('bed-1', 'LOOK', spot(76, 164, 0)), prop('butterfly-2', 'LOOK', spot(123, 44, 0))]),
  // The power plant.
  21: Object.freeze([prop('run-wheel', 'WHEEL', spot(142, 58, 1, [0, -16, 1.5])), prop('charge-pad', 'CHARGE', spot(96, 141, 1, [0, 0, 1.4])), prop('switch', 'SWITCH', spot(73, 130, 0))]),
  // The gas room.
  22: Object.freeze([prop('vat-1', 'LOOK', spot(68, 66, 1)), prop('valve-3', 'VALVE', spot(66, 150, 0)), prop('vat-2', 'LOOK', spot(28, 60, 0))]),
  // The zoo: the pond, the tyre swing, the waterfall, fruit in the trough, hay and straw.
  24: Object.freeze([prop('pond', 'DRINK', spot(28, 60, 1), spot(108, 60, 0)), prop('tyre', 'BAG', spot(36, 36, 0, [-3, -7, 0])), prop('straw-1', 'REST', spot(148, 76, 1, [0, 0, .9])), prop('falls', 'LOOK', spot(140, 60, 1)), also(prop('hay-1', 'RIVAL', spot(124, 84, 1)), 'hay-2'),
    prop('feed', 'DRINK', spot(164, 44, 1)), prop('straw-0', 'REST', spot(44, 36, 1, [0, 0, .9])), prop('hay-0', 'RIVAL', spot(52, 84, 0))]),
  // The small mountain: over the stepping stones, the flag on the summit, the signpost, a rest above the clouds.
  32: Object.freeze([sport('stones', 'LEAP', spot(60, 92, 0), [['stone-2', 62, 86], ['stone-3', 32, 78], ['stone-0', 41, 62], ['stone-1', 70, 48], ['stone-4', 74, 72]].map(([at, x, y]) => leg(x, y, .72, { hop: 8, at, end: true })).concat(leg(68, 84, .7, { hop: 4 })), ['stone-0', 'stone-1', 'stone-2', 'stone-3', 'stone-4']), prop('flag', 'LOOK', spot(68, 44, 1)), prop('clouds', 'REST', spot(28, 44, 0)), prop('signpost', 'LOOK', spot(36, 84, 0))]),
  // The small beach: the lagoon, the chest, the message in a bottle, shade under the palm.
  33: Object.freeze([prop('lagoon', 'SPLASH', spot(36, 52, 1), spot(52, 84, 0)), prop('chest', 'LOOK', spot(76, 52, 1)), prop('bottle', 'LOOK', spot(44, 68, 0)), prop('palm-shade', 'REST', spot(68, 84, 1))]),
  // The small volcano: a bath in the lava, the smoking vent, a bubble.
  31: Object.freeze([prop('lava-bath', 'REST', spot(68, 52, 1)), prop('vent', 'LOOK', spot(44, 28, 0)), prop('bubble-1', 'LOOK', spot(60, 60, 1))]),
  // The cave: the ore cart in its tunnel, the glowing puddle, the crystals, bats.
  34: Object.freeze([prop('cart', 'LOOK', spot(52, 36, 1)), prop('puddle', 'DRINK', spot(44, 60, 0)), prop('crystal-blue', 'LOOK', spot(36, 76, 0)), prop('crystal-purple', 'LOOK', spot(76, 76, 1)), prop('bat-1', 'LOOK', spot(68, 52, 1))]),
  // The farm: pump and drink, sleep in the straw, bathe in the sand, charge at the haystacks, see who is in the barn.
  25: Object.freeze([prop('pump-handle', 'PUMP', spot(94, 50, 1)), prop('straw-0', 'REST', spot(129, 80, 1, [0, 0, .9])), prop('trough', 'DRINK', spot(122, 76, 1, [0, -8, 0])), prop('bath-0', 'DUST', spot(84, 98, 1)), also(prop('hay-0', 'RIVAL', spot(203, 84, 1)), 'hay-2'),
    also(prop('barn-door-l', 'LOOK', spot(174, 76, 1)), 'barn-door-r'), prop('straw-1', 'REST', spot(59, 119, 1, [0, 0, .9])), prop('bath-2', 'DUST', spot(150, 117, 0)), prop('sunflowers', 'LOOK', spot(76, 60, 0)), prop('hay-1', 'RIVAL', spot(50, 180, 1)),
    prop('straw-2', 'REST', spot(115, 150, 0, [0, 0, .9])), prop('bath-1', 'DUST', spot(40, 139, 1))]),
  // The boxing ring.
  26: Object.freeze([also(prop('speed-r-3', 'SPEED', spot(86, 54, 0, [0, -4, 0])), 'speed-r-1', 'speed-r-2'), also(prop('bell', 'BELL', spot(70, 172, 1)), 'curtain-l', 'curtain-r'),
    sport('ring', 'ROPES', spot(96, 116, 1), [leg(115, 101, 1.3, { at: 'rope-1', end: true }), leg(77, 130, 1.3, { at: 'rope-3', end: true }), leg(77, 101, 1.3, { at: 'rope-2', end: true }), leg(115, 130, 1.3, { at: 'rope-0', end: true }), leg(96, 116, 1)], ['rope-0', 'rope-1', 'rope-2', 'rope-3']),
    also(prop('speed-b-1', 'SPEED', spot(106, 54, 1, [0, -4, 0])), 'speed-b-2', 'speed-b-3')]),
  // The small sports ground.
  27: Object.freeze([prop('hoop', 'SHOOT', spot(79, 84, 0)), prop('dispenser', 'DRINK', spot(42, 91, 0))]),
  // The infirmary.
  28: Object.freeze([curtained(prop('bed-1', 'LIE', spot(60, 38, 1, [11, -11, 5.7])), 'curtain-1'), prop('basket-2', 'LIE', spot(156, 84, 1, [12, 4, 2.8])), prop('scale', 'WEIGH', spot(14, 53, 1, [0, 0, 1])),
    curtained(prop('bed-2', 'LIE', spot(132, 38, 0, [-11, -11, 6])), 'curtain-2'), prop('basket-1', 'LIE', spot(36, 84, 0, [-13, 3, 2.8]))]),
  // The small garden: the flower wheel, the bird house, a butterfly.
  29: Object.freeze([prop('butterfly-0', 'LOOK', spot(77, 36, 0)), prop('bed', 'LOOK', spot(28, 68, 1), spot(68, 68, 0)), prop('birdhouse', 'LOOK', spot(56, 28, 0))]),
  // The small gym.
  30: Object.freeze([prop('bag', 'BAG', spot(36, 42, 1), spot(69, 42, 0))]),
  // The waiting room.
  35: Object.freeze([prop('cushion-0', 'REST', spot(44, 50, 1, [0, 0, 1.7])), prop('dispenser', 'DRINK', spot(84, 30, 0)), prop('cushion-3', 'REST', spot(216, 148, 0, [0, 0, 1.7])),
    prop('cushion-1', 'REST', spot(156, 48, 0, [0, 0, 1.7])), prop('cushion-2', 'REST', spot(76, 150, 1, [0, 0, 1.7]))])
});
/**
 * What stands at the outer edge of an outdoor cage goes when that edge joins a neighbour, so that the two maps open into each
 * other (openRanchCageEdges). By map and thing: the middle of that edge in the cage's own pixels. Nobody walks to a thing
 * that is gone, and a tap does not find it.
 */
export const RANCH_CAGE_EDGE_THINGS = Object.freeze({
  7: Object.freeze({ 'butterfly-2': [96, 56] }),
  8: Object.freeze({ towel: [120, 188], castle: [168, 188], boards: [48, 144] }),
  10: Object.freeze({ log: [120, 188], mushrooms: [0, 144] }),
  11: Object.freeze({ vines: [192, 56] }),
  13: Object.freeze({ 'gate-l': [168, 188], crow: [120, 100] }),
  17: Object.freeze({ barrow: [144, 56] }),
  19: Object.freeze({ arch: [168, 12], bones: [240, 144], tumbleweed: [216, 188] }),
  20: Object.freeze({ snowman: [192, 144], igloo: [216, 100], 'floe-5': [120, 188] }),
  24: Object.freeze({ feed: [192, 56] }),
  25: Object.freeze({ sunflowers: [48, 56] }),
  29: Object.freeze({ birdhouse: [72, 12] }),
  31: Object.freeze({ vent: [24, 12] }),
  32: Object.freeze({ flag: [72, 12], signpost: [24, 100] }),
  33: Object.freeze({ chest: [96, 56], 'palm-shade': [96, 56] }),
  34: Object.freeze({ 'crystal-purple': [96, 56], 'bat-1': [96, 56] }),
  36: Object.freeze({ 'gate-0': [120, 188] }),
  37: Object.freeze({ hologram: [72, 12] })
});
/** Frames a partner lives its ordinary life between two uses (40 to 60 seconds); the first comes sooner. */
export const RANCH_CAGE_PROP_GAP = Object.freeze({ first: 480, stagger: 420, base: 2400, spread: 150 });
const WAITING_ROOM = 35;
/** Frames a partner that is just busy with something small remembers the player's tap. */
export const RANCH_CAGE_PROP_CALL_FRAMES = 480;
/** `strike`: blows on the attack drawing. `beat`: keeps going, one count every so many frames. `effort`: not for a tired or sick partner. */
export const RANCH_CAGE_PROP_ROUTINE = Object.freeze({
  BAG: Object.freeze({ sequence: 7, repeats: 3, pause: 10, maxFrames: 420, strike: true, effort: true, sound: 'bag-hit' }),
  DUMMY: Object.freeze({ sequence: 7, repeats: 3, pause: 14, maxFrames: 440, strike: true, effort: true, sound: 'dummy-hit' }),
  RIVAL: Object.freeze({ sequence: 7, repeats: 3, pause: 12, maxFrames: 430, strike: true, effort: true, sound: 'straw-hit' }),
  DRUM: Object.freeze({ sequence: 7, repeats: 4, pause: 4, maxFrames: 480, strike: true, effort: true, sound: 'drum-hit' }),
  RUN: Object.freeze({ sequence: 2, beat: 28, maxFrames: 420, effort: true, sound: 'belt-step' }),
  BIKE: Object.freeze({ sequence: 2, beat: 44, maxFrames: 420, effort: true, sound: 'bike-turn' }),
  DRINK: Object.freeze({ sequence: 14, repeats: 2, pause: 12, maxFrames: 260, sound: 'drink' }),
  REST: Object.freeze({ sequence: 13, rest: true, maxFrames: 330 }),
  WHEEL: Object.freeze({ sequence: 3, beat: 24, maxFrames: 480, effort: true, sound: 'wheel-step' }),
  SWITCH: Object.freeze({ sequence: 7, repeats: 1, pause: 14, maxFrames: 260, strike: true, effort: true, sound: 'switch' }),
  BUTTON: Object.freeze({ sequence: 7, repeats: 1, pause: 14, maxFrames: 260, strike: true, effort: true, sound: 'press' }),
  PUMP: Object.freeze({ sequence: 7, repeats: 3, pause: 22, maxFrames: 420, strike: true, effort: true, sound: 'valve' }),
  // Rolls in the sand, happy.
  DUST: Object.freeze({ sequence: 30, repeats: 3, first: 20, pause: 16, maxFrames: 460, sound: 'straw-hit' }),
  SPLASH: Object.freeze({ sequence: 30, repeats: 3, first: 20, pause: 26, maxFrames: 480, sound: 'drink' }),
  VALVE: Object.freeze({ sequence: 7, repeats: 2, pause: 18, maxFrames: 360, strike: true, effort: true, sound: 'valve' }),
  // Balls need their time to fly, bounce and roll back before the next one (ranchCageBalls.js).
  SHOOT: Object.freeze({ sequence: 7, repeats: 3, first: 20, pause: 156, last: 130, maxFrames: 900, strike: true, still: true, effort: true, sound: 'ball-throw' }),
  KICK: Object.freeze({ sequence: 7, repeats: 3, first: 20, pause: 118, last: 90, maxFrames: 760, strike: true, effort: true, sound: 'ball-kick' }),
  BAT: Object.freeze({ sequence: 7, repeats: 4, first: 20, pause: 84, last: 70, maxFrames: 800, strike: true, still: true, effort: true, sound: 'bat-hit' }),
  SPEED: Object.freeze({ sequence: 7, repeats: 5, pause: 2, maxFrames: 460, strike: true, effort: true, sound: 'bag-tap' }),
  BELL: Object.freeze({ sequence: 7, repeats: 1, pause: 14, maxFrames: 260, strike: true, effort: true, sound: 'bell' }),
  LAP: Object.freeze({ sequence: 3, route: true, step: 24, effort: true, sound: 'run-step' }),
  LEAP: Object.freeze({ sequence: 3, route: true, effort: true, sound: 'hop' }),
  SLIDE: Object.freeze({ sequence: 28, route: true, step: 40, effort: true, sound: 'slide' }),
  ROPES: Object.freeze({ sequence: 3, route: true, effort: true, sound: 'rope' }),
  // Looks first, then likes what it sees.
  LOOK: Object.freeze({ sequence: 28, repeats: 2, first: 70, pause: 60, maxFrames: 460, sound: 'look' }),
  CHARGE: Object.freeze({ sequence: 30, repeats: 3, first: 30, pause: 20, maxFrames: 460, sound: 'charge' }),
  // Care, for everybody: `tell` counts once when the partner is down, `every` again and again while it lies there.
  LIE: Object.freeze({ sequence: 13, rest: true, tell: true, maxFrames: 600, sound: 'bed' }),
  SCAN: Object.freeze({ sequence: 13, rest: true, every: 118, maxFrames: 610, sound: 'scan' }),
  HEAL: Object.freeze({ sequence: 30, repeats: 2, first: 60, pause: 70, maxFrames: 480, sound: 'heal' }),
  WEIGH: Object.freeze({ sequence: 28, repeats: 1, first: 110, pause: 50, maxFrames: 400, sound: 'weigh' }),
  BATHE: Object.freeze({ sequence: 28, repeats: 3, first: 80, pause: 120, maxFrames: 780, sound: 'bathe' }),
  // `hit`: the bamboo falls back on its stone (ranchTip, .42 s after the cue).
  LISTEN: Object.freeze({ sequence: 28, hit: 25, repeats: 2, first: 60, pause: 130, maxFrames: 580, sound: 'knock' })
});
/** The thing of a cage a part belongs to: itself, or what it is a piece of (`also`). `map`: the field definition the cage shows. */
export const ranchCagePropAt = (map, id) => RANCH_CAGE_PROPS[map]?.find(p => p.id === id || p.also?.includes(id)) ?? null;
// Parts with a voice of their own; everything else sounds like what a partner does there (a bath, a stride on the belt, a hop on a stone).
const TAP_SOUND = Object.freeze({ door: 'look', flutter: 'look', hop: 'look', shuttle: 'valve', drum: 'drum-tap', holo: 'look', charge: 'charge', button: 'press', lever: 'switch', valve: 'valve', ball: 'ball-tap', bell: 'bell', rope: 'rope',
  net: 'hop', curtain: 'hop', bar: 'bat-hit', bed: 'bed', needle: 'weigh', pad: 'heal', tipper: 'knock', lamp: 'look', parasol: 'bed', bag: 'bag-tap', speed: 'bag-tap', spin: 'bag-tap', sway: 'bag-tap' });
/** What a finger on this part sounds like. */
export function ranchCagePropTapSound(map, id, motion) {
  const kind = ranchCagePropAt(map, id)?.kind, own = RANCH_CAGE_PROP_ROUTINE[kind]?.sound ?? 'look';
  if (id === 'run-wheel') return 'wheel-step'; if (id === 'pump-handle') return 'valve';
  // `net` is anything soft that gives: the net of a goal or a hoop, but also hay, sand and the giant flower. A cushion is no switch.
  if ((motion === 'net' && kind !== 'SHOOT' && kind !== 'KICK') || (motion === 'button' && kind !== 'BUTTON')) return own;
  return TAP_SOUND[motion] ?? own;
}
const STEP_OFF_FRAMES = 24, ROUTE_FRAMES = 900;

// A training that is due comes first. The waiting room never trains: a training due there waits for another cage and
// must not keep the partner off the cushions.
const trainingFirst = actor => Boolean(actor.trainingPending) && actor.cageDefinitionIndex !== WAITING_ROOM;
const px = p => [p[0] / Q12, p[1] / Q12];
const cageOf = (actor, ground) => ground.placement?.(actor.cageInstanceId ?? actor.cageDefinitionIndex) ?? null;
/** Is there furniture this partner could walk to in its cage? */
export function ranchCageHasProps(actor, ground) {
  if (!ground?.navigation?.route) return false;
  const placement = cageOf(actor, ground);
  return Boolean(RANCH_CAGE_PROPS[placement?.fieldDefinitionIndex ?? placement?.definitionIndex]?.length);
}

/** The use a partner is really in the middle of, or null. */
export function ranchCagePropUseOf(actor) {
  const use = actor?.propUse;
  if (!use || actor.detached) return null;
  if (use.phase === 'WALK') return actor.state === 2 && actor.mode === 0 && actor.foodSlot === null ? use : null;
  return actor.state === 9 && actor.activity === use.activity ? use : null;
}

function claimed(actor, actors, cage, prop) {
  for (const other of actors ?? []) {
    if (other === actor) continue;
    const use = ranchCagePropUseOf(other);
    if (use && use.cage === cage && use.prop === prop.id) return true;
  }
  return false;
}

/** Has the edge at which this thing stands joined a neighbour? The same edges open in the picture (ranchThreeScene.js `joined`). */
function atJoinedEdge(prop, placement, origin, nav) {
  const at = RANCH_CAGE_EDGE_THINGS[placement.fieldDefinitionIndex ?? placement.definitionIndex]?.[prop.id];
  if (!at || !nav.boundaries) return false;
  const x = origin[0] + at[0], y = origin[1] + at[1];
  return nav.boundaries.some(({ id, left, right, merged, a, b }) => (left === placement.ownerIndex || right === placement.ownerIndex)
    && Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y) < 3 && (merged || nav.connections.some(c => c.id === id)));
}

/** Send a partner to one piece of furniture, by its nearest free side. False when it cannot get there. */
export function startRanchCagePropUse(actor, prop, { ground, actors, request, called = false }) {
  const nav = ground?.navigation, placement = nav?.route ? cageOf(actor, ground) : null;
  const origin = placement ? ground.origin(placement.instanceId ?? placement.definitionIndex) : null;
  if (!origin || !actor.positionQ12 || claimed(actor, actors, placement.ownerIndex, prop) || atJoinedEdge(prop, placement, origin, nav)) return false;
  const from = px(actor.positionQ12);
  // A partner out for a stroll does not walk home for a rest.
  if (nav.ownerAt?.(from)?.ownerIndex !== placement.ownerIndex) return false;
  const stations = prop.stations.map(s => ({ ...s, at: [origin[0] + s.x, origin[1] + s.y] }))
    .sort((a, b) => Math.hypot(a.at[0] - from[0], a.at[1] - from[1]) - Math.hypot(b.at[0] - from[0], b.at[1] - from[1]));
  for (const station of stations) {
    if (ground.readTerrain(Math.floor(station.at[0] / 8), Math.floor(station.at[1] / 8)) === 1) continue;
    if (nav.reachable && !nav.reachable(from, station.at)) continue;
    if ((actors ?? []).some(o => o !== actor && !o.detached && o.positionQ12
      && Math.hypot(o.positionQ12[0] / Q12 - station.at[0], o.positionQ12[1] / Q12 - station.at[1]) < 9)) continue;
    const goal = [Math.round(station.at[0] * Q12), Math.round(station.at[1] * Q12), 0];
    const way = (nav.route(from, station.at) ?? []).slice(0, -1).map(([x, y]) => [Math.round(x * Q12), Math.round(y * Q12), 0]);
    const legs = prop.legs?.map(l => ({ ...l, x: origin[0] + l.to[0], y: origin[1] + l.to[1], lift: l.to[2] })) ?? null;
    actor.propUse = { cage: placement.ownerIndex, prop: prop.id, kind: prop.kind, legs, face: station.face, mount: station.mount, at: prop.at ?? null, called, phase: 'WALK', route: [...way, goal], goal, hits: 0, activity: null };
    actor.state = 2; actor.mode = 0; actor.destinationState = 1; actor.destinationQ12 = [...actor.propUse.route[0]];
    request(actor, actor.slow ? 12 : 2);
    return true;
  }
  return false;
}

/**
 * The nearest free partner of a cage goes to one of its props (the player tapped it). When all are in the middle of a
 * yawn or a stretch, the nearest of them goes as soon as it is done; when all are at other furniture, one that went
 * there by itself comes over afterwards. A partner whose training clock has run out goes before one that would only
 * play. The partner's slot, or null; a tap on a thing in use counts for whoever is there.
 */
export function callPartnerToCageProp(instanceId, propId, { ground, actors, request }) {
  const placement = ground?.placement?.(instanceId), origin = placement ? ground.origin(instanceId) : null;
  const prop = ranchCagePropAt(placement?.fieldDefinitionIndex ?? placement?.definitionIndex, propId);
  if (!origin || !prop || atJoinedEdge(prop, placement, origin, ground.navigation ?? {})) return null;
  propId = prop.id;
  const far = a => Math.hypot(a.positionQ12[0] / Q12 - origin[0] - prop.stations[0].x, a.positionQ12[1] / Q12 - origin[1] - prop.stations[0].y);
  const all = [...actors], here = all.filter(a => a.speciesIndex >= 8 && !a.detached && !a.autoCareRide && a.positionQ12 && (a.cageInstanceId ?? a.cageDefinitionIndex) === (placement.instanceId ?? placement.definitionIndex)
    && !a.explorationVisit && !trainingFirst(a) && !(RANCH_CAGE_PROP_ROUTINE[prop.kind].effort && a.slow)).sort((a, b) => (a.trainingCooldown > 0) - (b.trainingCooldown > 0) || far(a) - far(b) || a.poolSlot - b.poolSlot);
  for (const actor of here) if ((actor.state === 1 || (actor.state === 2 && actor.mode === 0 && actor.foodSlot === null && !ranchCagePropUseOf(actor))) && !(actor.greetingHold > 0)
    && startRanchCagePropUse(actor, prop, { ground, actors: all, request, called: true })) { actor.propCall = null; return actor.poolSlot; }
  const busy = all.map(ranchCagePropUseOf).find(use => use && use.cage === placement.ownerIndex && use.prop === prop.id);
  if (busy) { busy.called = true; return null; }
  const next = here.find(a => a.state === 9 && a.propCall?.prop === propId) ?? here.find(a => a.state === 9 && !ranchCagePropUseOf(a))
    ?? here.find(a => ranchCagePropUseOf(a) && !ranchCagePropUseOf(a).called);
  if (!next) return null;
  next.propCall = { cage: placement.ownerIndex, prop: propId, frames: RANCH_CAGE_PROP_CALL_FRAMES };
  return next.poolSlot;
}

/** Every frame, whatever the partner does: a remembered tap lapses in time, or at once when something bigger than a yawn (sleep, training, a hand) comes between. */
export function passRanchCagePropCall(actor) {
  if (!actor.propCall || ranchCagePropUseOf(actor)) return;
  if ((actor.state !== 9 && actor.state !== 1) || --actor.propCall.frames <= 0) actor.propCall = null;
}

/** One frame of ordinary life. */
export function passRanchCagePropGap(actor) {
  actor.propGap = Math.max(0, (actor.propGap ?? RANCH_CAGE_PROP_GAP.first + actor.poolSlot % 5 * RANCH_CAGE_PROP_GAP.stagger) - 1);
}

/** Called for an idle partner, before the native idle choice. True when it set off for the furniture. */
export function beginRanchCagePropUse(actor, context) {
  if (actor.propUse) actor.propUse = null;
  const { ground } = context;
  // Eggs (species 0 to 7) stay where they are. One that rides a cleaning robot goes where the robot goes.
  if (actor.speciesIndex < 8 || actor.autoCareRide || trainingFirst(actor) || !ground?.navigation?.route
    || (!actor.propCall && ((actor.propGap > 0 && !actor.trainingReady) || actor.idleElapsed + 1 < actor.idleCounter))) return false;
  const placement = cageOf(actor, ground), props = RANCH_CAGE_PROPS[placement?.fieldDefinitionIndex ?? placement?.definitionIndex];
  if (actor.propCall) {
    const { cage, prop: called } = actor.propCall, prop = props?.find(p => p.id === called);
    actor.propCall = null;
    return Boolean(prop) && placement.ownerIndex === cage && !(RANCH_CAGE_PROP_ROUTINE[prop.kind].effort && actor.slow) && startRanchCagePropUse(actor, prop, { ...context, called: true });
  }
  if (!props) return false;
  const turn = actor.propOrdinal = (actor.propOrdinal ?? 0) + 1, first = turn + actor.poolSlot;
  actor.propGap = RANCH_CAGE_PROP_GAP.base + (turn * 3 + actor.poolSlot * 5) % 9 * RANCH_CAGE_PROP_GAP.spread;
  for (let i = 0; i < props.length; i++) {
    const prop = props[(first + i) % props.length];
    // A sick or worn-out partner rests or drinks; it does not train.
    if (RANCH_CAGE_PROP_ROUTINE[prop.kind].effort && actor.slow) continue;
    if (startRanchCagePropUse(actor, prop, context)) return true;
  }
  return false;
}

/** The walk reached a waypoint. True while the use goes on; false hands the partner back to idle. */
export function arriveAtRanchCageProp(actor) {
  const use = ranchCagePropUseOf(actor);
  if (!use || use.phase !== 'WALK') return false;
  use.route.shift();
  if (use.route.length) { actor.destinationQ12 = [...use.route[0]]; return true; }
  if (Math.hypot(actor.positionQ12[0] - use.goal[0], actor.positionQ12[1] - use.goal[1]) > NEAR_Q12) { actor.propUse = null; return false; }
  Object.assign(use, { phase: 'USE', elapsed: 0, repeat: 0, wait: 0, ticks: 0, struck: false, playing: false, mounted: false, from: [...actor.positionQ12] });
  use.activity = actor.activity = { propUse: use.prop };
  actor.state = 9; actor.feedback = null; actor.activityReaction = -1;
  return true;
}

/** One frame at the furniture. True when the partner is done. */
export function stepRanchCagePropUse(actor, request, ground = null) {
  const use = ranchCagePropUseOf(actor), routine = RANCH_CAGE_PROP_ROUTINE[use.kind];
  if (++use.elapsed >= (routine.maxFrames ?? ROUTE_FRAMES)) return true;
  // A walk counts as arrived up to five pixels short: the last steps end on the spot itself, then the partner turns.
  if (use.elapsed <= SETTLE_FRAMES) {
    const share = use.elapsed / SETTLE_FRAMES;
    actor.positionQ12 = [0, 1].map(i => Math.round(use.from[i] + (use.goal[i] - use.from[i]) * share)).concat(0);
    if (use.elapsed < SETTLE_FRAMES) return false;
    actor.flipBits = use.face; use.mounted = true; use.wait = routine.first ?? (routine.strike ? routine.pause : 1);
    request(actor, routine.rest || routine.beat || routine.route ? routine.sequence : 0);
    if (routine.tell) use.hits++;
  }
  if (routine.rest) { if (routine.every && use.elapsed > SETTLE_FRAMES && (use.elapsed - SETTLE_FRAMES) % routine.every === 0) use.hits++; return false; }
  if (routine.route) return stepRoute(actor, use, routine, ground);
  if (routine.beat) {
    // Keeps going until it steps off, a moment before the end.
    if (use.elapsed === routine.maxFrames - STEP_OFF_FRAMES) { use.mounted = false; request(actor, 0); }
    else if (use.mounted && (use.elapsed - SETTLE_FRAMES) % routine.beat === 0 && use.elapsed > SETTLE_FRAMES) use.hits++;
    return false;
  }
  if (!use.playing) {
    if (--use.wait > 0) return false;
    if (use.repeat >= routine.repeats) return true;
    request(actor, routine.sequence, true); use.playing = true; use.struck = false; use.ticks = 0; use.cue = (use.cue ?? 0) + 1;
    return false;
  }
  use.ticks++;
  // The blow lands a little after the wind-up, on the attack drawing.
  const snapshot = actor.animator.getSnapshot(), length = use.length ??= sequenceTicks(actor);
  if (!use.struck && (use.ticks >= (routine.hit ?? length * STRIKE_SHARE) || !snapshot.active)) { use.struck = true; use.hits++; }
  if (snapshot.active && use.ticks < length) return false;
  use.playing = false; use.repeat++; use.wait = use.repeat >= routine.repeats ? routine.last ?? routine.pause * 2 : routine.pause;
  request(actor, 0);
  return false;
}
/** One frame along a route. The partner itself keeps to open floor; over a mat or a hurdle only its drawing goes on. True at the end. */
function stepRoute(actor, use, routine, ground) {
  const [x0, y0, lift0] = use.last ??= [use.goal[0] / Q12, use.goal[1] / Q12, 0], way = use.legs[use.leg ??= 0];
  if (!way) return true;
  const frames = Math.max(1, Math.round(Math.hypot(way.x - x0, way.y - y0) / way.speed)), share = (use.stride = (use.stride ?? 0) + 1) / frames;
  const x = x0 + (way.x - x0) * share, y = y0 + (way.y - y0) * share, lift = lift0 + (way.lift - lift0) * share + way.hop * 4 * share * (1 - share);
  if (Math.abs(way.x - x0) > .5) actor.flipBits = use.face = way.x > x0 ? 1 : 0;
  if (ground?.readTerrain && ground.readTerrain(Math.floor(x / 8), Math.floor(y / 8)) !== 1) actor.positionQ12 = [Math.round(x * Q12), Math.round(y * Q12), 0];
  use.away = [x - actor.positionQ12[0] / Q12, y - actor.positionQ12[1] / Q12, lift];
  if (routine.step && use.elapsed % routine.step === 0) { use.at = null; use.hits++; }
  // Every jump is heard; an empty name means it touches nothing.
  if ((way.at || way.hop) && !use.told && share >= (way.end || !way.hop ? 1 : .5)) { use.told = true; use.at = way.at ?? ''; use.hits++; }
  if (share >= 1) { use.last = [way.x, way.y, way.lift]; use.leg++; use.stride = 0; use.told = false; }
  return use.leg >= use.legs.length;
}
const sequenceTicks = actor => battleSequenceTicks(BATTLE_CHARACTER_PROFILES[BATTLE_SPECIES_ENTITIES[actor.speciesIndex]]
  ?.sequences.find(sequence => sequence.id === actor.sequenceId))?.ticks ?? 52;

/** How far a partner leans into its blow (native pixels towards the thing it hits): a small step back, in, and home. Drawing only. */
function leanOf(use) {
  if (!RANCH_CAGE_PROP_ROUTINE[use.kind].strike || RANCH_CAGE_PROP_ROUTINE[use.kind].still || use.phase !== 'USE' || !use.playing) return 0;
  const t = use.ticks / (use.length || 52), hit = STRIKE_SHARE;
  const reach = t < hit * .7 ? -.25 * Math.sin(t / (hit * .7) * Math.PI / 2) : t < hit ? -.25 + 1.25 * (t - hit * .7) / (hit * .3)
    : t < hit + .2 ? 1 : Math.max(0, 1 - (t - hit - .2) / .3);
  return Math.round(reach * LUNGE * 8) / 8 * (use.face ? 1 : -1);
}

const GROUND = Object.freeze([0, 0, 0]);
/** What the ranch draws: which prop, which side, how many blows (or beats) so far, and where the partner is drawn. */
export function projectRanchCagePropUse(actor) {
  const use = ranchCagePropUseOf(actor);
  return use ? Object.freeze({ cage: use.cage, prop: use.prop, kind: use.kind, phase: use.phase, face: use.face, hits: use.hits, cue: use.cue ?? 0, at: use.at ?? null, lean: leanOf(use),
    on: use.phase === 'USE' && use.mounted === true, exact: use.phase === 'USE' && Boolean(use.away), mount: use.phase === 'USE' && (use.away ?? (use.mounted && use.mount)) || GROUND }) : null;
}

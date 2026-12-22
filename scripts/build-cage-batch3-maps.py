"""Ranch cage batch 3 (Owner 2026-12-22): power plant, laboratory, gas room, factory, the three sports
grounds and the boxing ring, the two infirmaries, the hospital and the hot spring, modelled in full.

Original art built from primitives with scripts/ranch_cage_kit.py and ranch_cage_parts.py; the emblems are the ones the
game already draws (taxonomyBadgeArt.js). No scan, download or traced picture is used.

  blender -b --factory-startup --python scripts/build-cage-batch3-maps.py -- --cage cm22|cm06|cm23|cm15|cm30|cm02|cm03|cm27|cm16|cm31|cm17|cm19 --out DIR [--preview]

Without --preview it writes DIR/field_<cage>_01.glb: a floor and an atlas baked to one picture each, every moving part as
a node (userData.cageProp, propId), and lamps, light in the fibres, gas and bubbles as numbers (cageLights, cageFlows,
cageVapour, cageSpots; the hot spring's water: pool, pool_in, rings, sheet). What the game does with them: ranchCageProps.js, ranchCageAmbient.js and ranchCageBalls.js in
src/championship/presentation/.
"""
import argparse
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import ranch_cage_kit as kit
import ranch_cage_parts as parts

# cage: definition index, size in native pixels, the hexes it is made of
CAGES = dict(cm22=(21, (192, 200), [(0, 0), (96, 0), (48, 88)]),
             cm06=(5, (336, 200), [(144, 0), (240, 0), (0, 88), (96, 88)]),
             cm23=(22, (144, 200), [(0, 0), (48, 88)]),
             cm15=(14, (240, 200), [(0, 0), (48, 88), (144, 88)]),
             cm30=(27, (96, 112), [(0, 0)]),
             cm02=(1, (192, 200), [(0, 0), (96, 0), (48, 88)]),
             cm03=(2, (288, 200), [(0, 0), (96, 0), (192, 0), (48, 88), (144, 88)]),
             cm27=(26, (192, 200), [(48, 0), (0, 88), (96, 88)]),
             cm16=(15, (96, 112), [(0, 0)]),
             cm31=(28, (192, 112), [(0, 0), (96, 0)]),
             cm17=(16, (192, 200), [(48, 0), (0, 88), (96, 88)]),
             cm19=(18, (384, 112), [(0, 0), (96, 0), (192, 0), (288, 0)]))
ap = argparse.ArgumentParser()
ap.add_argument('--cage', choices=list(CAGES), required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--repo', default=os.path.join(HERE, '..'))
ap.add_argument('--preview', action='store_true')
ap.add_argument('--samples', type=int, default=48)
ap.add_argument('--atlas', type=int, default=1024)
args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
args.out = os.path.abspath(args.out)
args.definition, size, cells = CAGES[args.cage]
args.film = args.blend = False
args.ground, args.ground_h = 1024 if size[0] <= 192 else 1536 if size[0] <= 288 else 2048, 1024
kit.EXPORT = not args.preview
kit.setup(f'field_{args.cage}_01', size, parts.hex_outline(cells), 20261300 + args.definition)
F = kit.Build()
S = importlib.import_module(f'ranch_cage_{args.cage}').build(F)
if args.preview:
    parts.show(args, F, S)
else:
    args.preview = args.no_bake = False
    kit.finish(args, F, args.definition, args.repo, 'Championship scripts/build-cage-batch3-maps.py', 0)

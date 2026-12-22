"""The rideable surface of the factory's belt, read from the shipped model (ranch-conveyor.r1.json), and how high a partner
stands on it (the factory's rows of walk-surfaces.json).

    blender -b --factory-startup --python scripts/export-ranch-conveyor.py

The belt is the part with cageProp 'track' of field_cm15_01.glb: its own x axis is the way it runs. What lies inside the
press at its start is left out. The speed is the Owner-approved one of 2026-10-21; ranchCageAmbient.js draws belt and
goods at the same speed (RANCH_TRACK_SPEED), so riders, goods and slats keep step.
"""
import bpy, hashlib, json, math, sys
from pathlib import Path
from mathutils import Matrix, Vector

ROOT = Path(sys.argv[sys.argv.index('--root') + 1]) if '--root' in sys.argv else Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets/production/cage/three-20261021/field_cm15_01.glb'
S52, STEPS, PRESS, SPEED = math.sin(math.radians(52)), 12, 1.30, .14
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SOURCE))
belt = next(o for o in bpy.data.objects if o.get('cageProp') == 'track')
place = Matrix.Rotation(math.radians(-45), 4, 'Z') @ belt.matrix_world
xs, ys = ([v.co[i] for v in belt.data.vertices] for i in range(2))
x0, x1, y0, y1 = min(xs) + PRESS, max(xs) + belt['pitch'], min(ys), max(ys)


def native(x, y):
    p = place @ Vector((x, y, 0))
    return [round(p.x * 16, 4), round(-p.y * 16 * S52, 4)]


a, b = native(x0, 0), native(x1, 0)
length = math.hypot(b[0] - a[0], b[1] - a[1])
direction = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
height = round(max((place @ v.co).z for v in belt.data.vertices), 4)
surfaces = []
for k in range(STEPS):
    u, v = x0 + (x1 - x0) * k / STEPS, x0 + (x1 - x0) * (k + 1) / STEPS
    surfaces.append({'object': f'factory-belt-{k:02d}', 'polygon': [native(u, y1), native(v, y1), native(v, y0), native(u, y0)], 'height': height})
result = {'schemaVersion': 1, 'adaptation': 'OWNER_APPROVED_RIDEABLE_FACTORY_CONVEYOR_20261021', 'definitionIndex': 14, 'fieldId': 'field_cm15_01',
          'modelSha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(), 'nativePixelsPerTick': SPEED, 'direction': direction, 'surfaces': surfaces}
(ROOT / 'src/data/championship/catalogs/ranch-conveyor.r1.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8', newline='\n')
# Two triangles are the whole belt: x, y in native pixels and the height a partner's feet are lifted to.
corner = lambda x, y: [*native(x, y), height]
walk = ROOT / 'assets/production/cage/three-20261021/walk-surfaces.json'
table = json.loads(walk.read_text(encoding='utf-8'))
table['field_cm15_01'] = [[corner(x0, y1), corner(x1, y1), corner(x1, y0)], [corner(x0, y1), corner(x1, y0), corner(x0, y0)]]
walk.write_text(json.dumps(table), encoding='utf-8', newline='\n')
print('CAGE_BELT from', a, 'to', b, 'height', height, 'metres a second', round(math.hypot(direction[0] / 16, direction[1] / (16 * S52)) * SPEED * 60, 4))

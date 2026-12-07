# World map events: the four landmark props as small 3D scenes, rendered the way the hunt maps are seen.
# (batches 2-3, 2026-12-01; Owner chose "B": landmarks in 3D, the cursed chest stays pixel art.)
#
# Parts come from Kenney's CC0 kits (Survival, Fantasy Town, Graveyard, Nature; www.kenney.nl, CC0 1.0).
# The water, the mud and the composition are made here.
#
# Camera and light follow the hunt maps (presentation/vs2/huntThree):
#  - orthographic, 52 degrees above the ground (projection.mjs createMapProjection);
#  - 1 Blender unit = 32 world px (k = 32); one art px = 2 world px, as the maps' native texels (worldPxPerNativePx 2),
#    so an art px is 1/16 unit; rendered at twice that and halved by the packer;
#  - the sun of authoredMapAssets.mjs: from (-30, 65, 40) round the target in glTF space, which in the camera's
#    frame is 49.5 to the left, 7.1 toward the camera, 65 up; warm key 0xfff1db, sky 0xdce9ff, ground 0x574f3e.
# Runtime multiplies each prop by the map's actor light, as it does every body, so night maps darken them too.
#
# blender -b --factory-startup --python scripts/world-map/build-event-props-3d.py -- <kenney extracted dir> <out dir>
# Writes <out>/<frame>.png (RGBA, 32 px per unit) and <out>/renders.json (anchor of each frame in those pixels).
import bpy, sys, math, json, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:]
KIT, OUT = argv[0].rstrip('/\\') + '/', argv[1]
os.makedirs(OUT, exist_ok=True)
PX_PER_UNIT = 32           # render px per Blender unit (twice the art px)
ELEVATION = math.radians(52)
SIZE = 320                 # square render, px

PARTS = {
    'stall-red': 'fantasy-town-kit/Models/GLB format/stall-red.glb',
    'barrel': 'survival-kit/Models/GLB format/barrel.glb',
    'barrel-open': 'survival-kit/Models/GLB format/barrel-open.glb',
    'stall-bench': 'fantasy-town-kit/Models/GLB format/stall-bench.glb',
    'lantern': 'fantasy-town-kit/Models/GLB format/lantern.glb',
    'signpost-single': 'survival-kit/Models/GLB format/signpost-single.glb',
    'candle-multiple': 'graveyard-kit/Models/GLB format/candle-multiple.glb',
    'pillar-obelisk': 'graveyard-kit/Models/GLB format/pillar-obelisk.glb',
    'fire-basket': 'graveyard-kit/Models/GLB format/fire-basket.glb',
    'statue_head': 'nature-kit/Models/GLTF format/statue_head.glb',
    'platform_stone': 'nature-kit/Models/GLTF format/platform_stone.glb',
    'lily_large': 'nature-kit/Models/GLTF format/lily_large.glb',
    'lily_small': 'nature-kit/Models/GLTF format/lily_small.glb',
    'grass': 'nature-kit/Models/GLTF format/grass.glb',
    'grass_large': 'nature-kit/Models/GLTF format/grass_large.glb',
    **{f'stone_small{c}': f'nature-kit/Models/GLTF format/stone_small{c}.glb' for c in 'ABCDEF'},
}

# Kenney's stones are blue-grey (Nature) and lavender (Graveyard); the hunt maps' rock is warm grey.
STONE = (0.50, 0.48, 0.44, 1)
STONE_DARK = (0.36, 0.34, 0.31, 1)
GRASS = (0.30, 0.62, 0.20, 1)
LEAF = (0.22, 0.55, 0.22, 1)
LEAF_DARK = (0.16, 0.42, 0.18, 1)
FLAT_COLOURS = {'stone': STONE, 'stoneDark': STONE_DARK, 'grass': GRASS, 'leafsGreen': LEAF, 'leafsDark': LEAF_DARK}


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def part(name, at=(0, 0, 0), turn=0.0, scale=1.0, tone=None):
    """Import one Kenney part, place it (Kenney units, before the prop's own scale) and return its objects."""
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=KIT + PARTS[name])
    made = [o for o in bpy.context.scene.objects if o not in before]
    root = bpy.data.objects.new(f'{name}-root', None)
    bpy.context.scene.collection.objects.link(root)
    for o in made:
        if o.parent is None: o.parent = root
    root.location = at; root.rotation_euler = (0, 0, math.radians(turn)); root.scale = (scale,) * 3
    for o in made:
        if o.type != 'MESH': continue
        for slot in o.material_slots:
            m = slot.material
            if not m: continue
            bsdf = m.node_tree.nodes.get('Principled BSDF')
            if not bsdf: continue
            bsdf.inputs['Roughness'].default_value = 0.85
            base = m.name.split('.')[0]          # a second import of a part names its materials 'stone.001'
            if base in FLAT_COLOURS and not tone: bsdf.inputs['Base Color'].default_value = FLAT_COLOURS[base]
            if tone:  # pull a textured part's colours toward stone grey (Graveyard's lavender)
                tex = next((n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE'), None)
                if tex:
                    hsv = m.node_tree.nodes.new('ShaderNodeHueSaturation')
                    hsv.inputs['Saturation'].default_value = tone[0]; hsv.inputs['Value'].default_value = tone[1]
                    m.node_tree.links.new(tex.outputs['Color'], hsv.inputs['Color'])
                    m.node_tree.links.new(hsv.outputs['Color'], bsdf.inputs['Base Color'])
    return root


def flame(at, size=0.09):
    """A small flame: an orange cone round a yellow one (Kenney's basket is empty)."""
    made = []
    for scale, colour, strength in ((1.0, (1.0, 0.33, 0.05), 2.2), (0.55, (1.0, 0.72, 0.22), 3.5)):
        bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=size * scale, radius2=0, depth=size * scale * 2.6,
                                        location=(at[0], at[1], at[2] + size * scale * 1.1))
        o = bpy.context.active_object; o.name = 'flame'
        m = bpy.data.materials.new('flame'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Emission Color'].default_value = (*colour, 1)
        b.inputs['Emission Strength'].default_value = strength
        o.data.materials.append(m); o.visible_shadow = False
        made.append(o)
    return made


def disk(name, radius, colour, z=0.02, rough=0.15, emit=0.0, verts=40, depth=0.03):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=(0, 0, z - depth / 2))
    o = bpy.context.active_object; o.name = name
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*colour, 1); b.inputs['Emission Strength'].default_value = emit
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return o


def stage(scale):
    """Camera, sun, sky and a shadow catcher; returns the camera. `scale` = Blender units per Kenney unit."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
        for d in prefs.devices: d.use = True
        scene.cycles.device = 'GPU'
    except Exception:
        scene.cycles.device = 'CPU'
    scene.cycles.samples = 128; scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.filter_size = 0.75
    scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'
    scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'
    for o in scene.objects:
        if o.parent is None and o.type == 'EMPTY' and o.name.endswith('-root'):
            o.location = Vector(o.location) * scale; o.scale = tuple(v * scale for v in o.scale)
    for o in scene.objects:
        if o.type == 'MESH' and o.parent is None and o.name.startswith(('water', 'mud', 'rim', 'flame')):
            o.location = Vector(o.location) * scale; o.scale = tuple(v * scale for v in o.scale)
    # Shadow catcher ground.
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
    bpy.context.active_object.is_shadow_catcher = True
    # Camera: looks toward +Y, 52 degrees down; screen right = +X, toward the camera = -Y.
    cam_data = bpy.data.cameras.new('cam'); cam_data.type = 'ORTHO'; cam_data.ortho_scale = SIZE / PX_PER_UNIT
    cam = bpy.data.objects.new('cam', cam_data); scene.collection.objects.link(cam)
    cam.rotation_euler = (math.pi / 2 - ELEVATION, 0, 0)
    cam.location = (0, -30 * math.cos(ELEVATION), 30 * math.sin(ELEVATION))
    cam_data.clip_end = 200
    scene.camera = cam
    # Sun from the camera's left, a little toward it, high: the hunt maps' key.
    sun_data = bpy.data.lights.new('sun', 'SUN'); sun_data.energy = 3.2; sun_data.color = (1.0, 0.945, 0.86); sun_data.angle = math.radians(4)
    sun = bpy.data.objects.new('sun', sun_data); scene.collection.objects.link(sun)
    to_sun = Vector((-49.5, -7.07, 65)).normalized()
    sun.rotation_euler = (-to_sun).to_track_quat('-Z', 'Y').to_euler()
    # Sky above, earth below (hemisphere 0xdce9ff / 0x574f3e).
    world = bpy.data.worlds.new('sky'); scene.world = world; world.use_nodes = True
    nt = world.node_tree; bg = nt.nodes['Background']
    grad = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'; mix.inputs['A'].default_value = (0.34, 0.31, 0.24, 1); mix.inputs['B'].default_value = (0.86, 0.91, 1.0, 1)
    rng = nt.nodes.new('ShaderNodeMapRange'); rng.inputs['From Min'].default_value = -0.2; rng.inputs['From Max'].default_value = 0.4
    nt.links.new(grad.outputs['Generated'], sep.inputs[0])
    nt.links.new(grad.outputs['Normal'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], rng.inputs['Value']); nt.links.new(rng.outputs[0], mix.inputs['Factor'])
    nt.links.new(mix.outputs['Result'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 0.9
    return cam


def render(frame, cam, anchor=(0, 0, 0)):
    scene = bpy.context.scene
    scene.render.filepath = os.path.join(OUT, f'{frame}.png')
    bpy.ops.render.render(write_still=True)
    p = world_to_camera_view(scene, cam, Vector(anchor))
    return {'anchor': [p.x * SIZE, (1 - p.y) * SIZE], 'anchorWorld': list(anchor)}


renders = {}

# Merchant: a red-roofed stall, a bench and a lantern, barrels and a signpost.
S = 1.9
clear()
part('stall-bench', at=(-0.78, 0.1, 0), turn=90); part('lantern', at=(-0.62, -0.38, 0), scale=0.8)
part('stall-red', at=(0, 0, 0), turn=180)
part('barrel', at=(0.66, -0.12, 0)); part('barrel-open', at=(0.78, 0.22, 0))
part('signpost-single', at=(-0.72, -0.18, 0), turn=-25)
part('grass', at=(0.95, -0.35, 0)); part('grass', at=(-1.0, 0.2, 0), turn=60)
renders['merchant'] = render('merchant', stage(S)) | {'unitsPerKenney': S}

# Shrine: a stone head on a slab, candles either side.
S = 1.85
clear()
part('platform_stone', at=(0, 0.02, 0), scale=1.25)
part('statue_head', at=(0, 0.1, 0.03), turn=180, scale=1.05)
part('candle-multiple', at=(-0.42, -0.24, 0.03), tone=(0.9, 1.0)); flame((-0.42, -0.24, 0.2), 0.03)
part('candle-multiple', at=(0.44, -0.2, 0.03), turn=70, tone=(0.9, 1.0)); flame((0.44, -0.2, 0.2), 0.03)
part('grass', at=(-0.62, 0.15, 0)); part('grass', at=(0.6, 0.25, 0), turn=90)
renders['shrine'] = render('shrine', stage(S)) | {'unitsPerKenney': S}

# Trial: a dark obelisk between two fire baskets, small stones round it.
S = 1.85
clear()
part('pillar-obelisk', at=(0, 0.05, 0), scale=1.25, tone=(0.35, 0.8))
for x in (-0.5, 0.5):
    part('fire-basket', at=(x, -0.14, 0), scale=0.85, tone=(0.15, 0.45))
    flame((x, -0.14, 0.12), 0.08)
part('stone_smallB', at=(-0.3, 0.32, 0), scale=0.6); part('stone_smallD', at=(0.32, 0.36, 0), scale=0.55, turn=50)
part('stone_smallE', at=(0.05, -0.38, 0), scale=0.5)
renders['trial'] = render('trial', stage(S)) | {'unitsPerKenney': S}

# Spring and its dried-up state: a ring of stones round still water (or mud), lilies on it.
S = 1.3
R = 0.72
for frame in ('spring', 'spring-dry'):
    clear()
    letters = 'ABCDEFACEB'
    for i in range(10):
        a = math.tau * i / 10 + 0.2
        part(f'stone_small{letters[i]}', at=(math.cos(a) * R, math.sin(a) * R * 0.92, 0), turn=i * 37, scale=0.62 + 0.1 * (i % 3))
    if frame == 'spring':
        disk('water', R - 0.04, (0.10, 0.42, 0.58), z=0.03, rough=0.05)
        disk('rim', R + 0.02, (0.55, 0.8, 0.85), z=0.015, rough=0.3)
        part('lily_large', at=(-0.18, 0.12, 0.04), turn=30); part('lily_small', at=(0.22, -0.1, 0.04), turn=-40)
    else:
        disk('mud', R - 0.04, (0.20, 0.15, 0.10), z=0.012, rough=0.9)
    part('grass_large', at=(-0.9, 0.18, 0), scale=0.8); part('grass', at=(0.86, 0.3, 0), turn=120)
    cam = stage(S)
    # Laid flat on the ground at runtime (a decal), so a body standing in it is drawn over it.
    renders[frame] = render(frame, cam) | {'unitsPerKenney': S, 'flat': True}

renders['_meta'] = {'pxPerUnit': PX_PER_UNIT, 'size': SIZE, 'elevationDegrees': 52}
with open(os.path.join(OUT, 'renders.json'), 'w') as f: json.dump(renders, f, indent=1)
print('RENDERED', list(renders))

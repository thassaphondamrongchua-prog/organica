# จัดฉากโรงเตี๊ยมในปราสาทจากชุด CC0 ของ Quaternius แล้วอบแสงลง lightmap
# blender -b --factory-startup -P scripts/models/tavern.py -- <ชุดโมเดล> <ปลายทาง> [preview.png | samples]
import bpy, bmesh, sys, os, glob, math, random
from mathutils import Vector, Matrix, Euler
A = sys.argv[sys.argv.index('--') + 1:]
RAW, OUT, MODE = A[0], A[1], (A[2] if len(A) > 2 else '')
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene
FILES = {}
for pat in ('fantasy-props-megakit/Exports/glTF/*.gltf', 'medieval-village-megakit/*/glTF/*.gltf'):
    for f in glob.glob(os.path.join(glob.escape(RAW), pat)): FILES[os.path.basename(f)[:-5]] = f
LIB, ALL, FLAMES = {}, [], []
X, Z, H = 7, 9, 6  # ครึ่งกว้าง ครึ่งลึก ความสูงของห้อง (เมตร)

def lib(name):
    if name in LIB: return LIB[name]
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=FILES[name]); got = []
    bpy.context.view_layer.update()
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.type == 'MESH' and 'Icosphere' not in o.name and o.data.materials:
            me = o.data.copy(); me.transform(o.matrix_world); got.append(me)
    for o in [o for o in bpy.data.objects if o not in before]: bpy.data.objects.remove(o)
    # วัสดุเดียวกันจากหลายไฟล์ให้ใช้ก้อนเดียว
    for me in got:
        for i, m in enumerate(me.materials):
            base = m.name.split('.')[0]; keep = bpy.data.materials.get(base)
            if keep and keep != m: me.materials[i] = keep
            elif not keep: m.name = base
    for i, me in enumerate(got):
        n = sum(len(p.vertices) - 2 for p in me.polygons); ratio = 0.3 if n > 3500 else 0.42 if n > 1800 else 0.6 if n > 700 else 1
        if ratio == 1: continue
        o = bpy.data.objects.new('tmp', me); SC.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio
        got[i] = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    LIB[name] = got; return got

def put(name, x, y, z, ry=0, s=1, rx=0, rz=0):
    """พิกัดแบบเกม: y ขึ้น, z เข้าหาผู้เล่น, มุมเป็นองศา"""
    s = s if isinstance(s, tuple) else (s, s, s)
    turn = Euler((math.radians(rx), math.radians(rz) * -1, math.radians(ry)), 'XYZ').to_matrix().to_4x4()
    M = Matrix.Translation((x, -z, y)) @ turn @ Matrix.Diagonal((s[0], s[2], s[1], 1))
    for me in lib(name):
        o = bpy.data.objects.new(name, me.copy()); SC.collection.objects.link(o); o.matrix_world = M; ALL.append(o)
        if 'Candle' in name or name == 'Chandelier':
            tips = {}
            for p in me.polygons:
                if 'Props' not in me.materials[p.material_index].name: continue
                for v in p.vertices:
                    c = me.vertices[v].co; k = next((k for k in tips if (Vector(k) - c.xy).length < 0.09), None) or tuple(c.xy)
                    tips[k] = max(tips.get(k, -9), c.z)
            top = max(tips.values()) if tips else 0
            for k, h in tips.items():
                if name in ('Chandelier', 'CandleStick_Stand', 'CandleStick_Triple') or h > top - 0.05: FLAMES.append(M @ Vector((k[0], k[1], h + 0.03)))

def material(name, tex=None, color=(1, 1, 1), emit=0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = 0.9
    if emit: b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = emit
    return m

def box(x0, x1, y0, y1, z0, z1, mat, tile=2.0, bevel=0.03):
    """กล่องพิกัดเกม ลายผิวฉายจากสามด้านให้ต่อเนื่องกัน"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(x1 - x0, z1 - z0, y1 - y0), verts=bm.verts); bmesh.ops.translate(bm, vec=((x0 + x1) / 2, -(z0 + z1) / 2, (y0 + y1) / 2), verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES')
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        n = f.normal; a = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co; l[uv].uv = ((c.y, c.z) if a == 0 else (c.x, c.z) if a == 1 else (c.x, c.y)); l[uv].uv /= tile
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    o = bpy.data.objects.new('box', me); SC.collection.objects.link(o); ALL.append(o); return o

def beam(x, y, z, length, ry=0, up=False, w=1.0):
    n = max(1, round(length / 3)); s = length / (3 * n)
    for i in range(n):
        if up: put('Corner_Interior_Big', x - 0.16 * w, y + i * 3 * s, z - 0.14 * w, 0, (w, s, w))
        else:
            d = (i - n / 2) * 3 * s; a = math.radians(ry)
            for me in lib('Corner_Interior_Big'):
                o = bpy.data.objects.new('beam', me.copy()); SC.collection.objects.link(o); ALL.append(o)
                o.matrix_world = Matrix.Translation((x + math.cos(a) * d, -z + math.sin(a) * d, y)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Diagonal((w, w, s, 1)) @ Matrix.Translation((-0.16, -0.14, 0))

# ---------- ตัวห้อง ----------
for i in range(X):
    for k in range(Z): put('Floor_UnevenBrick', -X + 1 + 2 * i, 0, -Z + 1 + 2 * k, 90 * ((i + k) % 2))
for i in range(X):
    x = -X + 1 + 2 * i
    put('Wall_UnevenBrick_Straight', x, 0, -Z, 180); put('Wall_Plaster_Window_Wide_Round' if i in (1, 5) else 'Wall_Plaster_WoodGrid', x, 3, -Z, 180)
    if i != 3: put('Wall_UnevenBrick_Straight', x, 0, Z, 0)
    put('Wall_Plaster_WoodGrid', x, 3, Z, 0)
put('Wall_UnevenBrick_Door_Round', 0, 0, Z); put('DoorFrame_Round_WoodDark', 0, 0, Z); put('Door_1_Round', -0.51, 0, Z)
for k in range(Z):
    z = -Z + 1 + 2 * k; win = k % 2 == 0
    put('Wall_UnevenBrick_Straight', -X, 0, z, -90); put('Wall_UnevenBrick_Straight', X, 0, z, 90)
    for sx, ry in ((-X, -90), (X, 90)):
        win = k % 2 == 0 and not (sx < 0 and k == 4)  # เตาผิงบังหน้าต่างช่องนี้
        put('Wall_Plaster_Window_Wide_Round' if win else 'Wall_Plaster_Straight', sx, 3, z, ry)
        if win: put('Window_Wide_Round1', sx, 3, z, ry)
for i in (1, 5): put('Window_Wide_Round1', -X + 1 + 2 * i, 3, -Z, 180)
# เพดานไม้และคาน
for i in range(X):
    for k in range(Z): put('Floor_WoodDark', -X + 1 + 2 * i, H + 0.12, -Z + 1 + 2 * k, 0, 1, 180)
for z in (-6, -2, 2, 6):
    beam(0, H - 0.12, z, 2 * X, 0, w=1.3)
    for sx in (-1, 1):
        beam(sx * (X - 0.25), 0, z, H, up=True, w=1.25)
        put('Roof_Support2', sx * (X - 0.42), H - 0.36, z, -90 * sx if sx > 0 else 90, 1.5)
for x in (-3.4, 3.4): beam(x, H + 0.02, 0, 2 * Z, 90, w=0.9)

# ---------- เตาไฟฝั่งซ้าย ----------
brick, stone = lib('Floor_UnevenBrick')[0].materials[0], lib('Floor_Brick')[0].materials[0]
fx, fz = -X + 0.1, -1.0
box(fx, fx + 1.15, 0, 2.0, fz - 1.9, fz - 1.25, stone); box(fx, fx + 1.15, 0, 2.0, fz + 1.25, fz + 1.9, stone)
box(fx, fx + 1.3, 2.0, 2.45, fz - 2.05, fz + 2.05, stone); box(fx, fx + 0.85, 2.45, H, fz - 1.35, fz + 1.35, stone)
box(fx, fx + 1.7, 0, 0.14, fz - 1.9, fz + 1.9, brick)
soot = material('Soot', color=(0.02, 0.016, 0.014)); box(fx, fx + 0.12, 0.1, 2.05, fz - 1.3, fz + 1.3, soot, bevel=0)
put('Cauldron', fx + 0.75, 0.36, fz, 20, 1.05)
for a, z in ((8, -0.25), (-14, 0.2), (60, 0)): put('Corner_Interior_Big', fx + 0.55, 0.16, fz + z - 0.5, 90 + a, (0.45, 0.4, 0.45), 90)
for z, n in ((-1.5, 'Vase_4'), (-0.9, 'Candle_2'), (-0.75, 'Candle_1'), (0.1, 'Book_Stack_1'), (0.9, 'Candle_2'), (1.45, 'Potion_2')): put(n, fx + 1.05, 2.45, fz + z, random.randint(0, 90))

# ---------- เคาน์เตอร์ของเมธัส ด้านหลังสุด ----------
for i in range(4): put('Cabinet', -3.0 + i * 1.36 + 1.0, 0, -5.7, 180)
wood = material('Counter', color=(0.16, 0.075, 0.035)); box(-2.85, 2.85, 1.0, 1.09, -6.02, -5.36, wood, bevel=0.02)
for x in (-2.5, -1.05, 1.05, 2.5): put('Bookcase_2', x, 0, -8.55)
for x, z in ((-0.02, -8.5),): put('Barrel_Holder', x, 0, z, 0, 1.0)
for x in (-2.5, -1.05, 1.05, 2.5):
    for y in (0.62, 1.12, 1.62, 2.1):
        if random.random() < 0.55: put(random.choice(['BookGroup_Medium_1', 'BookGroup_Medium_2', 'BookGroup_Medium_3']), x, y, -8.52)
        else:
            for k in range(5): put(random.choice(['Potion_1', 'Potion_2', 'Potion_4', 'Bottle_1', 'SmallBottles_1']), x - 0.45 + k * 0.22, y, -8.5 + random.uniform(-0.04, 0.04), random.randint(0, 360))
put('Mug', -2.2, 1.09, -5.6, 30); put('Mug', -1.95, 1.09, -5.8, 80); put('Bottle_1', -1.6, 1.09, -5.8); put('CandleStick_Triple', 2.1, 1.09, -5.72, 10)
put('Scroll_1', 0.9, 1.09, -5.6, 25); put('Book_7', 1.35, 1.12, -5.65, 70); put('Coin_Pile_2', 0.5, 1.09, -5.75); put('Potion_4', -0.9, 1.09, -5.55)
for x in (-2.1, -0.75, 0.75, 2.1): put('Stool', x, 0, -4.75, random.randint(0, 90))

# ---------- โต๊ะกินข้าวกลางห้อง ----------
for x, z, r in ((-2.9, 1.7, 90), (2.7, 0.6, 90), (-2.7, 5.4, 88)):
    put('Table_Large', x, 0, z, r); put('Bench', x - 0.95, 0, z, r); put('Bench', x + 0.95, 0, z, r + 180)
    put('CandleStick_Triple', x, 0.81, z, r)
    for k in (-1.05, -0.45, 0.5, 1.05):
        sx = random.choice((-1, 1)); put('Table_Plate', x + sx * 0.3, 0.81, z + k); put('Mug', x + sx * 0.28, 0.81, z + k + 0.27, random.randint(0, 360))
        if random.random() < 0.6: put(random.choice(['Bottle_1', 'Chalice', 'Potion_2']), x - sx * 0.25, 0.81, z + k)

# ---------- ห้องสมุดของเอทิลา ฝั่งขวาด้านใน ----------
for z in (-7.4, -5.9, -4.4):
    put('Bookcase_2', X - 0.42, 0, z, -90)
    for y in (0.12, 0.62, 1.12, 1.62, 2.1): put(random.choice(['BookGroup_Medium_1', 'BookGroup_Medium_2', 'BookGroup_Medium_3']), X - 0.44, y, z, -90)
put('Table_Large', 5.0, 0, -3.0, 0, 0.82); put('Chair_1', 5.0, 0, -3.95, 0); put('BookStand', 3.9, 0, -6.9, 25)
put('Book_Stack_1', 4.2, 0.67, -2.9, 20); put('Book_Stack_2', 5.75, 0.67, -3.1, 70); put('CandleStick', 4.55, 0.67, -3.2); put('Candle_2', 4.6, 0.8, -3.2); put('Scroll_2', 5.1, 0.67, -2.85, 15); put('Book_5', 5.35, 0.7, -2.8, -20)
for k, n in enumerate(['Potion_1', 'Potion_2', 'Potion_4']): put(n, 5.95 + 0.0 * k, 0.67, -2.75 - 0.0 + 0.16 * k)

# ---------- โต๊ะช่างของโพรพา ฝั่งขวาด้านหน้า ----------
put('Workbench', X - 0.75, 0, 4.4, -90); put('Workbench_Drawers', X - 0.75, 0, 4.4, -90); put('Anvil_Log', 4.7, 0, 5.9, 40); put('WeaponStand', X - 0.7, 0, 7.6, -90)
put('Peg_Rack', X - 0.36, 1.75, 4.4, -90); put('Shelf_Small_Bottles', X - 0.36, 1.75, 2.6, -90); put('Whetstone', 5.9, 0, 2.6, -70); put('Crate_Wooden', 6.2, 0, 6.1, 12, 0.8); put('Dummy', 4.4, 0, 8.0, -150)
put('Potion_2', X - 0.7, 0.89, 3.8); put('Potion_4', X - 0.55, 0.89, 3.95); put('Book_7', X - 0.9, 0.92, 4.9, 30); put('Chest_Wood', 6.15, 0, 0.9, -90)

# ---------- มุมนายพรานบิวทัน และของริมผนัง ----------
put('Barrel', -6.3, 0, 7.9); put('Barrel_Apples', -5.5, 0, 8.3); put('Barrel', -6.35, 0, 7.05, 40); put('Crate_Metal', -6.2, 0, 6.0, 8, 0.9); put('Bag', -5.6, 0, 7.4, 60); put('FarmCrate_Apple', -4.6, 0, 8.35, 5); put('FarmCrate_Carrot', -4.6, 0.24, 8.35, 12)
put('Vase_2', -6.3, 0, -8.3); put('Vase_4', -5.75, 0, -8.45); put('Barrel', -6.3, 0, -7.4); put('Bucket_Wooden_1', -5.5, 0, -7.7); put('Rope_2', -6.3, 0.9, -7.4)
for z, s in ((-7, -1), (4, -1), (0.8, 1)): put('Lantern_Wall', s * (X - 0.34), 1.7, z, 90 if s < 0 else -90, 0.8)
for x in (-1.5, 1.5): put('Torch_Metal', x, 2.1, Z - 0.36, 180, 1.2)

# ---------- กระดานเควส ตั้งอยู่ระหว่างประตูกับเคาน์เตอร์ ----------
bx, bz = -4.55, -5.6
for dx in (-1.25, 1.25): beam(bx + dx, 0, bz, 2.75, up=True, w=0.6)
put('Floor_WoodDark', bx, 1.62, bz + 0.02, 0, (1.2, 1, 0.72), 90); beam(bx, 2.42, bz + 0.03, 2.9, w=0.6); beam(bx, 0.86, bz + 0.03, 2.7, w=0.45)
paper = material('Paper', color=(0.74, 0.62, 0.43))
notes = [(-0.86, 1.95, 0.42, 0.52, 3), (-0.3, 1.98, 0.36, 0.46, -4), (0.26, 1.9, 0.46, 0.58, 2), (0.84, 1.97, 0.4, 0.5, -3), (-0.8, 1.3, 0.46, 0.5, -2), (-0.22, 1.32, 0.4, 0.44, 5), (0.36, 1.24, 0.38, 0.42, -3), (0.88, 1.32, 0.42, 0.5, 2)]
for i, (dx, y, w, h, r) in enumerate(notes):
    me = bpy.data.meshes.new('note'); a = math.radians(r); c, s = math.cos(a), math.sin(a); q = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    me.from_pydata([(bx + dx + u * c - v * s, -(bz + 0.075), y + u * s + v * c) for u, v in q], [], [(0, 1, 2, 3)]); me.uv_layers.new(name='UVMap'); me.materials.append(paper)
    o = bpy.data.objects.new('note', me); SC.collection.objects.link(o); ALL.append(o)
put('CandleStick_Stand', bx + 1.85, 0, bz + 0.15); put('CandleStick_Stand', 3.5, 0, -4.2)

# ---------- พรมและโคม ----------
rug, trim = material('Rug', color=(0.22, 0.035, 0.05)), material('RugTrim', color=(0.45, 0.27, 0.09))
box(-0.95, 0.95, 0, 0.022, -4.1, 7.9, rug, bevel=0)
for x in (-0.86, 0.8): box(x, x + 0.06, 0.02, 0.026, -4.0, 7.8, trim, bevel=0)
box(3.7, 6.2, 0, 0.02, -4.8, -1.6, material('RugBlue', color=(0.03, 0.075, 0.12)), bevel=0)
for z in (-3.6, 1.0, 5.6): put('Chandelier', 0, H - 0.25, z, 15, 1.15)

print('OBJECTS', len(ALL), 'TRIS', sum(len(p.vertices) - 2 for o in ALL for p in o.data.polygons), 'FLAMES', len(FLAMES), 'MATS', sorted({m.name for o in ALL for m in o.data.materials}))

# ---------- แสง ----------
def lamp(kind, loc, color, power, size=0.3, aim=None):
    l = bpy.data.lights.new('l', kind); l.color = color; l.energy = power
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = size
    else: l.shadow_soft_size = size
    o = bpy.data.objects.new('l', l); SC.collection.objects.link(o); o.location = (loc[0], -loc[2], loc[1])
    if aim: o.rotation_euler = Vector((aim[0], -aim[2], aim[1])).to_track_quat('-Z', 'Y').to_euler()
WARM, FIRE, DUSK = (1, 0.62, 0.30), (1, 0.40, 0.12), (0.52, 0.56, 1)
lamp('POINT', (fx + 1.15, 0.7, fz), FIRE, 260, 0.35); lamp('POINT', (fx + 1.9, 1.1, fz), FIRE, 90, 0.5)
for z in (-3.6, 1.0, 5.6): lamp('POINT', (0, H - 1.75, z), WARM, 150, 0.45)
lamp('POINT', (bx + 0.4, 2.3, bz + 1.6), WARM, 60, 0.3); lamp('POINT', (-1.6, 2.5, -7.3), WARM, 45, 0.3); lamp('POINT', (1.6, 2.5, -7.3), WARM, 45, 0.3); lamp('POINT', (5.4, 2.4, -6.0), WARM, 40, 0.3); lamp('POINT', (5.0, 1.5, -3.0), WARM, 26, 0.2); lamp('POINT', (5.4, 2.4, 4.4), WARM, 40, 0.25)
for z, s in ((-7, -1), (4, -1), (0.8, 1)): lamp('POINT', (s * (X - 1.2), 2.2, z), WARM, 26, 0.12)
for x in (-1.5, 1.5): lamp('POINT', (x, 2.5, Z - 0.75), FIRE, 24, 0.12)
for s in (-1, 1):
    for z in (-8, -4, 0, 4, 8) if s > 0 else (-8, -4, 4, 8): lamp('AREA', (s * (X - 0.45), 4.95, z), DUSK, 34, (1.2, 1.5), (-s, -0.75, 0))
for x in (-4, 4): lamp('AREA', (x, 4.95, -Z + 0.45), DUSK, 30, (1.2, 1.5), (0, -0.7, 1))
SC.world = bpy.data.worlds.new('w'); SC.world.use_nodes = True; SC.world.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.045, 0.08, 1)
glass = bpy.data.materials.get('MI_WindowGlass')
if glass:
    b = glass.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (0.45, 0.48, 0.95, 1); b.inputs['Emission Strength'].default_value = 1.2; b.inputs['Alpha'].default_value = 1
    for l in list(b.inputs['Alpha'].links): glass.node_tree.links.remove(l)

from collections import Counter
C = Counter()
for o in ALL: C[o.name.split('.')[0]] += sum(len(p.vertices) - 2 for p in o.data.polygons)
print('TOP', C.most_common(14))
SC.render.engine = 'CYCLES'; cy = SC.cycles; cy.device = 'CPU'; cy.use_denoising = True; cy.max_bounces = 5; cy.diffuse_bounces = 4
if MODE.endswith('.png'):
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 21
    cy.samples = 24; SC.render.resolution_x, SC.render.resolution_y = 900, 480; SC.view_settings.view_transform = 'AgX'
    for i, (p, t) in enumerate((((0, 3.0, 8.4), (0, 1.7, -6)), ((-2.5, 2.2, -1), (6, 1.2, -4)), ((1, 2.6, -3), (-7, 1.2, -1.2)), ((-3, 2.4, 2), (6, 1, 5)))):
        if len(A) > 3 and str(i) not in A[3]: continue
        cam.location = (p[0], -p[2], p[1]); cam.rotation_euler = (Vector((t[0], -t[2], t[1])) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        SC.render.filepath = MODE.replace('.png', f'{i}.png'); bpy.ops.render.render(write_still=True)
    sys.exit()

# ---------- รวมเป็นก้อนเดียว คลี่ UV ที่สอง แล้วอบแสง ----------
SIZE = 2048
for o in ALL:
    me = o.data
    if len(me.uv_layers) == 0: me.uv_layers.new(name='UVMap')
    while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
    me.uv_layers[0].name = 'UVMap'
    has = [a for a in me.color_attributes]; keep = me.color_attributes.active_color if has else None
    for a in list(me.color_attributes):
        if keep and a.name != keep.name: me.color_attributes.remove(a)
    if me.color_attributes: me.color_attributes[0].name = 'Col'
    else:
        c = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); c.data.foreach_set('color', [1.0] * (len(c.data) * 4))
bpy.ops.object.select_all(action='DESELECT')
for o in ALL: o.select_set(True)
room = ALL[0]; bpy.context.view_layer.objects.active = room; bpy.ops.object.join(); room.name = room.data.name = 'room'
# ตัดผิวที่หันออกนอกอาคาร ผู้เล่นไม่เห็น และเปลืองที่ใน lightmap
bm = bmesh.new(); bm.from_mesh(room.data); bm.transform(room.matrix_world); bm.normal_update()
def outside(f):
    c, n = f.calc_center_median(), f.normal
    return (abs(c.x) > X + 0.01 and n.x * c.x > 0.5 * abs(c.x)) or (abs(c.y) > Z + 0.01 and n.y * c.y > 0.5 * abs(c.y)) or (c.z > H + 0.05 and n.z > 0.5) or (c.z < 0.005 and n.z < -0.5) or abs(c.x) > X + 0.6 or abs(c.y) > Z + 0.6
gone = [f for f in bm.faces if outside(f)]; print('CUT', len(gone), 'of', len(bm.faces)); bmesh.ops.delete(bm, geom=gone, context='FACES')
bm.to_mesh(room.data); bm.free(); room.matrix_world = Matrix.Identity(4)
me = room.data; lm = me.uv_layers.new(name='Light'); me.uv_layers.active = lm
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0006, area_weight=0, correct_aspect=False, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('light', SIZE, SIZE, float_buffer=True)
for m in me.materials:
    # โลหะไม่มีแสงกระจายให้อบ จึงให้ทุกวัสดุเป็นผิวด้านเฉพาะตอนอบ
    for b in [b for b in m.node_tree.nodes if b.type == 'BSDF_PRINCIPLED']:
        for k, v in (('Metallic', 0), ('Roughness', 1), ('Normal', None), ('Alpha', 1)):
            for l in list(b.inputs[k].links): m.node_tree.links.remove(l)
            if v is not None: b.inputs[k].default_value = v
    for c in m.node_tree.nodes: # สีจุดยอดถูกรวมไว้ในชั้นชื่อ Col แล้ว
        if c.type == 'VERTEX_COLOR': c.layer_name = 'Col'
        elif c.type == 'ATTRIBUTE': c.attribute_name = 'Col'
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
cy.samples = int(MODE or 64); cy.sample_clamp_indirect = 4; SC.render.bake.use_pass_color = False; SC.render.bake.margin = 6
import time; t = time.time()
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='Light'); print('BAKED', round(time.time() - t), 's')
import numpy as np
uvs = np.empty(len(me.loops) * 2, dtype=np.float32); me.uv_layers['Light'].data.foreach_get('uv', uvs); uvs = uvs.reshape(-1, 2)
def report(px):
    sums = {}
    for p in me.polygons[:][::9]:
        i = p.loop_start; u = uvs[i:i + p.loop_total].mean(0); q = px[min(SIZE - 1, int(u[1] * SIZE)), min(SIZE - 1, int(u[0] * SIZE))].max(); a = sums.setdefault(me.materials[p.material_index].name, [0, 0]); a[0] += float(q); a[1] += 1
    print('LIGHT', {k: round(a / b, 3) for k, (a, b) in sums.items()})
px = np.empty(SIZE * SIZE * 4, dtype=np.float32); img.pixels.foreach_get(px); px = px.reshape(SIZE, SIZE, 4)[..., :3]; report(px)
# ลดจุดรบกวนแบบ bilateral: เกลี่ยเฉพาะจุดข้างเคียงที่สว่างใกล้กัน ขอบเงาจึงยังคม
for r in (1, 2):
    lum = px.max(-1); acc = np.zeros_like(px); tot = np.zeros_like(lum)
    for dy in (-r, 0, r):
        for dx in (-r, 0, r):
            q = np.roll(px, (dy, dx), (0, 1)); l = np.roll(lum, (dy, dx), (0, 1))
            w = np.exp(-(((l - lum) / (0.35 * lum + 0.01)) ** 2)) * (0.7 if dx or dy else 1) * (l > 0); acc += q * w[..., None]; tot += w
    px = np.where(tot[..., None] > 0, acc / np.maximum(tot, 1e-6)[..., None], px)
MAX = 1.5  # ต้องตรงกับ LIGHT_MAX ใน src/tavern.js
v = np.clip(px / MAX, 0, 1); v = np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
out8 = bpy.data.images.new('out', SIZE, SIZE); out8.colorspace_settings.name = 'Non-Color'
out8.pixels.foreach_set(np.concatenate([v, np.ones((SIZE, SIZE, 1))], -1).astype(np.float32).ravel()); out8.filepath_raw = os.path.join(OUT, 'tavern_light.png'); out8.file_format = 'PNG'; out8.save()

for i, p in enumerate(FLAMES):
    e = bpy.data.objects.new(f'flame_{i}', None); SC.collection.objects.link(e); e.location = p
for o in list(bpy.data.objects):
    if o.type == 'LIGHT': bpy.data.objects.remove(o)
me.uv_layers.active = me.uv_layers['UVMap']
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'tavern.glb'), export_format='GLB', export_image_format='NONE', export_animations=False, export_normals=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)

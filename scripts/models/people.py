# ประกอบตัวละครจากชุด CC0 ของ Quaternius ให้เบาพอสำหรับมือถือ
# blender -b --factory-startup -P scripts/models/people.py -- <โฟลเดอร์ชุดโมเดลที่แตกแล้ว> <ปลายทาง>
import bpy, sys, os, glob
RAW, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
pick = lambda pat: sorted(glob.glob(os.path.join(glob.escape(RAW), pat)))[0]
LEG = 'modular-character-outfits-fantasy/*/Legacy/Exports/glTF*/Outfits/'
HAIR = 'universal-base-characters/*/Hairstyles/Rigged*/glTF*/'

def wipe():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def load(pat):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=pick(pat))
    new = [o for o in bpy.data.objects if o not in before]
    # ชุดเหล่านี้มีลูกทรงกลมช่วยแสดงกระดูกติดมา ตัดทิ้ง
    meshes = [o for o in new if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
    return next(o for o in new if o.type == 'ARMATURE'), meshes

def decimate(o, ratio):
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
    bpy.context.view_layer.objects.active = o
    while o.modifiers[0] != m: bpy.ops.object.modifier_move_up(modifier=m.name)
    bpy.ops.object.modifier_apply(modifier=m.name)

def head_only(o):
    """เหลือเฉพาะหัวและคอ ส่วนอื่นถูกเสื้อผ้าบัง"""
    keep = {g.index for g in o.vertex_groups if g.name in ('Head', 'neck_01')}
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); layer = bm.verts.layers.deform.active
    drop = [v for v in bm.verts if sum(w for g, w in v[layer].items() if g in keep) < 0.12]
    bmesh.ops.delete(bm, geom=drop, context='VERTS'); bm.to_mesh(o.data); bm.free()

def adopt(rig, meshes, prefix, ratio=1):
    for o in meshes:
        m = next(m for m in o.modifiers if m.type == 'ARMATURE'); m.object = rig
        w = o.matrix_world.copy(); o.parent = rig; o.matrix_world = w
        if ratio < 1: decimate(o, ratio)
    return meshes

def build(sex, out):
    wipe()
    rig, parts = load(LEG + f'{sex}_Peasant.gltf')
    named = [('peasant', adopt(rig, parts, 'peasant'))]
    r2, parts = load(LEG + f'{sex}_Ranger.gltf'); named.append(('ranger', adopt(rig, parts, 'ranger', 0.55))); bpy.data.objects.remove(r2)
    r2, parts = load(f'universal-base-characters/*/Base*/Godot*/Superhero_{sex}_FullBody.gltf')
    for o in parts:
        if len(o.data.polygons) > 9000: head_only(o)
    named.append(('head', adopt(rig, parts, 'head'))); bpy.data.objects.remove(r2)
    for h in ['Hair_Long', 'Hair_Buns'] if sex == 'Female' else ['Hair_SimpleParted', 'Hair_Buzzed', 'Hair_Beard']:
        r2, parts = load(HAIR + h + '.gltf'); named.append((h.lower(), adopt(rig, parts, h))); bpy.data.objects.remove(r2)
    used = set()
    for name, objs in named:
        for i, o in enumerate(objs):
            base = o.data.name.split('.')[0]
            label = f'{name}_{base.split("_", 2)[-1]}' if name in ('peasant', 'ranger') else name
            mat = o.data.materials[0].name if o.data.materials else ''
            if name == 'head': label = 'eyes' if 'Eye' in mat else 'brows' if 'Hair' in mat else 'head'
            while label in used: label += 'x'
            used.add(label); o.name = o.data.name = label
            if o.data.shape_keys: o.shape_key_clear()
            for a in list(o.data.color_attributes): o.data.color_attributes.remove(a)
            while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[-1])
            print('PART', label, [m.name for m in o.data.materials], len(o.data.polygons))
    for o in list(bpy.data.objects):
        if o != rig and o.name not in used: bpy.data.objects.remove(o)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    rig.name = 'rig'
    save(out)

def save(out, **kw):
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='NONE', export_tangents=False, export_animations=kw.get('anim', False),
        export_animation_mode='ACTIONS', export_optimize_animation_size=True, export_def_bones=False, export_yup=True)

CLIPS = {'Idle_Loop': 'idle', 'Idle_Talking_Loop': 'talk', 'Idle_FoldArms_Loop': 'fold', 'Jog_Fwd_Loop': 'jog', 'Walk_Loop': 'walk', 'Spell_Simple_Shoot': 'cast', 'Spell_Simple_Idle_Loop': 'ready',
         'Hit_Chest': 'hit', 'Death01': 'fall', 'Interact': 'interact', 'Sitting_Idle_Loop': 'sit', 'Sitting_Talking_Loop': 'sittalk', 'Yes': 'yes', 'Idle_Rail_Loop': 'lean'}
def clips(out):
    wipe()
    rig, m1 = load('universal-animation-library/*/Unreal-Godot/UAL1_Standard.glb')
    r2, m2 = load('universal-animation-library-2/*/Unreal-Godot/UAL2_Standard.glb')
    bpy.data.objects.remove(r2)
    for o in [o for o in bpy.data.objects if o != rig]: bpy.data.objects.remove(o)
    ad = rig.animation_data or rig.animation_data_create()
    for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
    ad.action = None
    names = {}
    for a in list(bpy.data.actions):
        base = a.name.split('.')[0]; key = next((k for k in CLIPS if base == k or base.startswith(k + '_Armature') or base == 'Armature|' + k), None)
        if key and CLIPS[key] not in names: names[CLIPS[key]] = a
        else: bpy.data.actions.remove(a)
    for n, a in names.items(): a.name = n
    print('CLIPS', sorted(names), 'missing', set(CLIPS.values()) - set(names))
    rig.name = 'rig'; save(out, anim=True)

build('Female', os.path.join(OUT, 'female.glb')); build('Male', os.path.join(OUT, 'male.glb')); clips(os.path.join(OUT, 'clips.glb'))

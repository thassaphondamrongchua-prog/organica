// ย่อโมเดลและลายผิวให้โหลดเร็วบนมือถือ: node scripts/models/pack.js <โฟลเดอร์ชุดโมเดล> <โฟลเดอร์ที่ Blender ส่งออก> [glb|tex|tavern]
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, meshopt, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { readdirSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { join, basename } from 'node:path';

const [raw, built, only] = process.argv.slice(2), out = 'public/models';
mkdirSync(out, { recursive: true });
const all = readdirSync(raw, { recursive: true }).map(String);
const find = (name, hint = '') => { const f = all.find((x) => basename(x) === name && x.includes(hint) && !x.includes('Unreal')); if (!f) throw new Error(`ไม่พบ ${name}`); return join(raw, f); };

async function models() {
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  for (const f of readdirSync(built).filter((x) => x.endsWith('.glb') && (only !== 'tavern' || x === 'tavern.glb'))) {
    const doc = await io.read(join(built, f));
    for (const m of doc.getRoot().listMaterials()) m.setName(m.getName().replace(/\.\d+$/, ''));
    // three.js เติมพิกัดลายผิวเองจากไฟล์ .webp จึงต้องเก็บ UV ไว้แม้ไม่มีรูปในไฟล์
    await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR] }), resample(), prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizeTexcoord: 14 }));
    await io.write(join(out, f), doc); console.log(f, statSync(join(built, f)).size >> 10, 'KB ->', statSync(join(out, f)).size >> 10, 'KB');
  }
}
/** ลายสี: อบเงาซอกมุม (AO) รวมไปเลย จะได้ไม่ต้องโหลดรูปเพิ่มอีกใบ */
async function colour(name, src, size, ao, q = 82) {
  let img = sharp(find(...[src].flat())).removeAlpha().resize(size, size);
  if (ao) { const a = await sharp(find(...[ao].flat())).extractChannel(0).resize(size, size).toColourspace('b-w').png().toBuffer(); img = sharp(await img.png().toBuffer()).composite([{ input: a, blend: 'multiply' }]); }
  await img.webp({ quality: q }).toFile(join(out, `${name}.webp`));
}
const normal = (name, src, size) => sharp(find(src)).removeAlpha().resize(size, size).webp({ quality: 86, smartSubsample: true }).toFile(join(out, `${name}.webp`));

async function textures() {
  await Promise.all([
    ...[['1', ''], ['2', '_2'], ['3', '_3']].flatMap(([n, s]) => ['Peasant', 'Ranger'].map((k) => colour(`${k.toLowerCase()}${n}`, `T_${k}${s}_BaseColor.png`, 1024, `T_${k}_ORM.png`))),
    normal('peasant_n', 'T_Peasant_Normal.png', 1024), normal('ranger_n', 'T_Ranger_Normal.png', 1024),
    colour('skin_f1', 'T_Superhero_Female_Light_BaseColor.png', 512), colour('skin_f2', 'T_Superhero_Female_Dark_BaseColor.png', 512),
    colour('skin_m1', 'T_Superhero_Male_Ligh.png', 512), colour('skin_m2', 'T_Superhero_Male_Dark.png', 512),
    normal('skin_fn', 'T_Superhero_Female_Normal.png', 512), normal('skin_mn', 'T_Superhero_Male_Normal.png', 512),
    colour('arm_f', 'T_Regular_Female_Dark_BaseColor.png', 512), colour('arm_m', 'T_Regular_Male_Dark_BaseColor.png', 512),
    colour('hair1', 'T_Hair_1_BaseColor.png', 256), colour('hair2', 'T_Hair_2_BaseColor.png', 256), normal('hair1_n', 'T_Hair_1_Normal.png', 512), normal('hair2_n', 'T_Hair_2_Normal.png', 512),
    colour('eyes', 'T_Eye_Brown.png', 256),
  ]);
}
/** ฉากโรงเตี๊ยมและลายหินที่ปราสาทด้านนอกใช้ร่วมกัน */
async function places() {
  const props = 'fantasy-props', town = 'medieval-village';
  await Promise.all([
    ...['Cloth', 'Furniture', 'Metal', 'Props'].map((k) => colour(`trim_${k.toLowerCase()}`, [`T_Trim_${k}_BaseColor.png`, props], 1024, [`T_Trim_${k}_ORM.png`, props])),
    ...['Brick', 'Plaster', 'UnevenBrick', 'WoodTrim', 'RoundTiles'].map((k) => colour(k.toLowerCase(), [`T_${k}_BaseColor.png`, town], 1024, null, 78)),
    colour('page', ['T_Page_Noise.png', props], 256),
    sharp(join(built, 'tavern_light.png')).webp({ quality: 88, smartSubsample: true }).toFile(join(out, 'tavern_light.webp')),
  ]);
}
if (only !== 'tex') await models();
if (!only || only === 'tex') await textures();
if (only !== 'glb') await places();
const total = readdirSync(out).reduce((t, f) => t + statSync(join(out, f)).size, 0);
console.log('รวม', (total / 2 ** 20).toFixed(2), 'MB');

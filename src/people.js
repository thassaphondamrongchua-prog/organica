// ตัวละครคนทั้งหมด: ชิ้นส่วนจากชุด CC0 ของ Quaternius ประกอบตามสูตรใน makePerson (ดู scripts/models)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const base = `${import.meta.env.BASE_URL}models/`;
export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const loadModel = (name) => gltf.loadAsync(`${base}${name}.glb`);
const tex = {}, texLoader = new THREE.TextureLoader();
export function texture(name, colour = true) {
  if (tex[name]) return tex[name];
  const t = tex[name] = texLoader.load(`${base}${name}.webp`);
  t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const bodies = {}, clips = {};
let hips = 1;
export async function loadPeople() {
  const [f, m, c] = await Promise.all(['female', 'male', 'clips'].map(loadModel));
  bodies.f = f.scene; bodies.m = m.scene;
  hips = c.scene.getObjectByName('pelvis').position.length();
  for (const a of c.animations) {
    // เก็บเฉพาะการหมุนกระดูกกับการขยับสะโพก เพื่อให้ใช้ได้กับทุกสัดส่วน
    a.tracks = a.tracks.filter((t) => t.name.endsWith('.quaternion') ? !t.name.startsWith('root') : t.name === 'pelvis.position');
    clips[a.name] = a;
  }
}

/** look: { sex:'f'|'m', outfit:'peasant'|'ranger', dye:1-3, skin:1|2, hair, hairColor, beard, hood, tint } */
export function makePerson(look) {
  const src = bodies[look.sex], root = clone(src), skin = `skin_${look.sex}${look.skin || 2}`, parts = {}, drop = [];
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const mats = {
    MI_Peasant: () => std({ map: texture(`peasant${look.dye || 1}`), normalMap: texture('peasant_n', false) }),
    MI_Ranger: () => std({ map: texture(`ranger${look.dye || 1}`), normalMap: texture('ranger_n', false) }),
    MI_Superhero: () => std({ map: texture(skin), normalMap: texture(`skin_${look.sex}n`, false), roughness: 0.62 }),
    MI_Regular: () => std({ map: texture(`arm_${look.sex}`), roughness: 0.62 }),
    MI_Hair_1: () => std({ map: texture('hair1'), normalMap: texture('hair1_n', false), color: look.hairColor || '#5a3d2b', roughness: 0.7 }),
    MI_Hair_2: () => std({ map: texture('hair2'), normalMap: texture('hair2_n', false), color: look.hairColor || '#5a3d2b', roughness: 0.7 }),
    MI_Eyes: () => std({ map: texture('eyes'), roughness: 0.25 }),
  }, made = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mat = o.material.name, node = /^(peasant|ranger|hair|head|brows|eyes)/.test(o.name) ? o.name : o.parent.name, kind = node.split('_')[0];
    const worn = kind === 'hair' ? node === `hair_${look.hair}` || (look.beard && node === 'hair_beard') : kind === 'peasant' || kind === 'ranger' ? kind === look.outfit && (look.hood || !node.includes('Hood')) && (look.shoulder !== false || !node.includes('Pauldron')) : true;
    if (!worn) return drop.push(o);
    const key = Object.keys(mats).find((k) => mat.startsWith(k)), part = /Body|Belt|Arms|Hood|Pauldron|Bracer|Legs|Feet/.exec(node)?.[0] || kind;
    o.material = part === 'Body' || part === 'Arms' ? mats[key]() : (made[key] ??= mats[key]());
    if (look.tint?.[part] && (key === 'MI_Peasant' || key === 'MI_Ranger')) { o.material = o.material.clone(); o.material.color.set(look.tint[part]); }
    o.castShadow = true; o.frustumCulled = false; (parts[part] ??= []).push(o);
  });
  for (const o of drop) o.removeFromParent();
  const g = new THREE.Group(); g.add(root);
  const mixer = new THREE.AnimationMixer(root), pelvis = root.getObjectByName('pelvis'), scale = pelvis.position.length() / hips, acts = {};
  let now = null;
  const action = (name) => acts[name] ??= mixer.clipAction((() => {
    const c = clips[name].clone(); for (const t of c.tracks) if (t.name === 'pelvis.position') t.values = t.values.map((v) => v * scale); return c;
  })());
  const person = {
    g, parts, mixer, bone: (n) => root.getObjectByName(n),
    play(name, fade = 0.2, speed = 1) { const a = action(name); a.timeScale = speed; if (now === a) return; a.reset().setLoop(THREE.LoopRepeat).fadeIn(fade).play(); now?.fadeOut(fade); now = a; },
    once(name, { fade = 0.1, speed = 1, hold = false, from = 0 } = {}) { const a = action(name); a.reset().setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = hold; a.timeScale = speed; a.time = from; a.fadeIn(fade).play(); return a; },
    stop(name, fade = 0.2) { acts[name]?.fadeOut(fade); },
  };
  g.userData.person = person;
  return person;
}

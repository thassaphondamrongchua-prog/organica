import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flaskGeometry } from './world.js';
import { makePerson } from './people.js';

// โครงโมเลกุล: a = [ธาตุ, x, y, จำนวน H], b = [อะตอม i, อะตอม j, อันดับพันธะ], eye = อะตอมที่มีตา
export const LAYOUT = {
  propane: { a: [['C', -0.95, -0.28, 3], ['C', 0, 0.28, 2], ['C', 0.95, -0.28, 3]], b: [[0, 1, 1], [1, 2, 1]], eye: 1 },
  propene: { a: [['C', -0.95, -0.28, 3], ['C', 0, 0.28, 1], ['C', 0.95, -0.28, 2]], b: [[0, 1, 1], [1, 2, 2]], eye: 1 },
  propanol: { a: [['C', -1.4, -0.28, 3], ['C', -0.45, 0.28, 2], ['C', 0.5, -0.28, 2], ['O', 1.4, 0.28, 1]], b: [[0, 1, 1], [1, 2, 1], [2, 3, 1]], eye: 1 },
  propanoic: { a: [['C', -1.4, -0.28, 3], ['C', -0.45, 0.28, 2], ['C', 0.5, -0.2, 0], ['O', 0.5, -1.25, 0], ['O', 1.4, 0.3, 1]], b: [[0, 1, 1], [1, 2, 1], [2, 3, 2], [2, 4, 1]], eye: 2 },
  methylethanoate: { a: [['C', -1.45, 0.25, 3], ['C', -0.5, -0.2, 0], ['O', -0.5, -1.25, 0], ['O', 0.45, 0.3, 0], ['C', 1.4, -0.2, 3]], b: [[0, 1, 1], [1, 2, 2], [1, 3, 1], [3, 4, 1]], eye: 1 },
  ethylamine: { a: [['C', -0.95, -0.28, 3], ['C', 0, 0.28, 2], ['N', 0.95, -0.28, 2]], b: [[0, 1, 1], [1, 2, 1]], eye: 1 },
};
const ATOM = { C: ['#23262f', 0.46], O: ['#c21d12', 0.44], N: ['#1f45d6', 0.44], H: ['#e9e4d6', 0.23] }; // สีตามแบบจำลองโมเลกุลมาตรฐาน

const paint = (geo, color) => {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); g.deleteAttribute('uv');
  return g;
};
const UP = new THREE.Vector3(0, 1, 0);
function stick(from, to, r, color) {
  const d = to.clone().sub(from), g = new THREE.CylinderGeometry(r, r, d.length(), 10);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  const mid = from.clone().add(to).multiplyScalar(0.5);
  return paint(g.translate(mid.x, mid.y, mid.z), color);
}
const ball = (p, r, color, d = 20) => paint(new THREE.SphereGeometry(r, d, Math.round(d * 0.7)).translate(p.x, p.y, p.z), color);

const cache = {};
export function moleculeGeometry(id) {
  if (cache[id]) return cache[id];
  const { a, b } = LAYOUT[id], parts = [];
  const pos = a.map(([, x, y]) => new THREE.Vector3(x, y, 0));
  a.forEach(([el, , , h], i) => {
    parts.push(ball(pos[i], ATOM[el][1], ATOM[el][0]));
    if (!h) return;
    const away = new THREE.Vector3();
    b.forEach(([p, q]) => { if (p === i || q === i) away.sub(pos[p === i ? q : p].clone().sub(pos[i]).normalize()); });
    away.normalize();
    const side = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3().crossVectors(side, away);
    const dirs = h === 1 ? [away.clone().addScaledVector(up, el === 'O' ? 0.5 : 0)]
      : h === 2 ? [1, -1].map((s) => away.clone().multiplyScalar(0.62).addScaledVector(side, s * 0.8))
        : [0, 1, 2].map((k) => { const t = k * 2.094 + 1.57; return away.clone().multiplyScalar(0.4).addScaledVector(up, Math.sin(t) * 0.92).addScaledVector(side, Math.cos(t) * 0.92); });
    for (const d of dirs) {
      const end = pos[i].clone().addScaledVector(d.normalize(), 0.74);
      parts.push(stick(pos[i], end, 0.08, '#d9d6ce'), ball(end, ATOM.H[1], ATOM.H[0], 9));
    }
  });
  for (const [i, j, order] of b) {
    if (order === 1) { parts.push(stick(pos[i], pos[j], 0.13, '#c9c5d2')); continue; }
    // พันธะคู่: เห็นเป็นแท่งสองเส้นชัดเจน
    const d = pos[j].clone().sub(pos[i]).normalize(), n = new THREE.Vector3(-d.y, d.x, 0).multiplyScalar(0.19);
    for (const s of [1, -1]) parts.push(stick(pos[i].clone().addScaledVector(n, s), pos[j].clone().addScaledVector(n, s), 0.1, '#ffe08a'));
  }
  return (cache[id] = mergeGeometries(parts));
}

// ดวงตาเป็นรอยแยกเรืองแสง บนอะตอมกลางของโมเลกุล
const slit = new THREE.SphereGeometry(1, 10, 8).scale(0.13, 0.034, 0.05), eyeMat = new THREE.MeshBasicMaterial({ color: '#ffd27a', toneMapped: false });
const veilGeo = new THREE.TorusGeometry(1.9, 0.02, 5, 48).rotateX(Math.PI / 2);
export function makeMonster(id, scale) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.12, envMapIntensity: 1.1, emissive: '#ffffff', emissiveIntensity: 0 });
  const mesh = new THREE.Mesh(moleculeGeometry(id), mat), { a, eye } = LAYOUT[id], [, x, y] = a[eye];
  mesh.castShadow = true; mesh.scale.setScalar(scale);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(slit, eyeMat); e.position.set(x + s * 0.16, y + 0.1, 0.415); e.rotation.set(-0.15, s * 0.36, s * 0.42); mesh.add(e); }
  // วงแสงใต้ตัวเหมือนกันทุกหมู่ จะได้ไม่บอกใบ้หมู่ฟังก์ชัน
  const veil = new THREE.Mesh(veilGeo, new THREE.MeshBasicMaterial({ color: '#b9a4ff', transparent: true, opacity: 0.4, depthWrite: false })); veil.position.y = -1.55 * scale; veil.scale.setScalar(scale * 0.7);
  const g = new THREE.Group(); g.add(mesh, veil); g.userData.mesh = mesh;
  return g;
}

/** ผู้เล่น: look 'f' หรือ 'm' ของที่สวมเห็นบนตัว สีบอกหมู่ฟังก์ชันของชิ้นนั้น */
export function makePlayer(look = 'f') {
  const person = makePerson(look === 'm' ? { sex: 'm', outfit: 'ranger', dye: 2, skin: 1, hair: 'simpleparted', hairColor: '#2a1f1c' } : { sex: 'f', outfit: 'ranger', dye: 1, skin: 1, hair: 'long', hairColor: '#2b1d1a' });
  const g = new THREE.Group(), body = person.g; g.add(body); body.updateMatrixWorld(true);
  // ติดของเข้ากระดูกตามตำแหน่งในท่ายืนกางแขน
  const pin = (obj, bone) => { obj.updateMatrix(); const b = person.bone(bone); obj.applyMatrix4(b.matrixWorld.clone().invert()); b.add(obj); return obj; };
  const at = (bone) => new THREE.Vector3().setFromMatrixPosition(person.bone(bone).matrixWorld);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.3, ...o });

  const rod = new THREE.Group(), glass = new THREE.MeshPhysicalMaterial({ color: '#dff2ff', roughness: 0.08, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  rod.add(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.015, 0.62, 8).rotateX(Math.PI / 2).translate(0, 0, 0.2), glass), new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.15, 8).rotateX(Math.PI / 2), std({ color: '#7a5130', roughness: 0.6 })));
  const tip = new THREE.Mesh(flaskGeometry(), glass), core = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), new THREE.MeshBasicMaterial({ color: '#6df0cc' }));
  core.position.y = 0.72; tip.add(core); tip.rotation.x = Math.PI / 2; tip.position.z = 0.46; rod.add(tip);
  const hand = at('hand_r'), knuckle = at('middle_01_r'); rod.position.copy(hand).lerp(knuckle, 0.85).add(new THREE.Vector3(0, -0.035, 0)); pin(rod, 'hand_r');

  const goggles = new THREE.Group(), frame = std({ color: '#3a2a20', roughness: 0.5 }), lens = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.55 });
  const eyes = new THREE.Box3(); for (const o of person.parts.eyes || []) eyes.expandByObject(o);
  const c = eyes.getCenter(new THREE.Vector3()), gap = Math.max(0.028, (eyes.max.x - eyes.min.x) * 0.31);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.006, 8, 20), frame), l = new THREE.Mesh(new THREE.CircleGeometry(0.027, 18), lens); r.position.x = l.position.x = s * gap; r.rotation.y = l.rotation.y = s * 0.2; goggles.add(r, l); }
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.007, 6, 28, Math.PI * 1.35).rotateX(Math.PI / 2).rotateY(Math.PI * 0.675 + Math.PI / 2), frame); strap.position.z = -0.075; strap.scale.set(1, 1.6, 1.15); goggles.add(strap);
  goggles.position.set(c.x, c.y, eyes.max.z + 0.022); pin(goggles, 'Head');

  const own = (part) => { for (const o of person.parts[part] || []) o.material = o.material.clone(); return person.parts[part] || []; };
  const coat = own('Body').concat(own('Arms')), shoulder = own('Pauldron'), cuff = own('Bracer');
  const orbs = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), std({ emissiveIntensity: 0.55, roughness: 0.12 })); m.visible = false; g.add(m); return m; });
  person.play('idle', 0);
  g.userData = { person, orbs, cast: 0, rod, dress(gear, colorOf) {
    for (const o of coat) o.material.color.setScalar(gear.coat ? 1.75 : 1);
    for (const [list, item] of [[shoulder, gear.coat], [cuff, gear.gloves]]) for (const o of list) { o.visible = !!item; if (item) o.material.color.set(colorOf(item)).multiplyScalar(1.6); }
    goggles.visible = !!gear.goggles; if (gear.goggles) lens.color.set(colorOf(gear.goggles));
    core.material.color.set(gear.wand ? colorOf(gear.wand) : '#6df0cc'); tip.scale.setScalar(gear.wand ? 0.042 + gear.wand.rar * 0.008 : 0.036);
  } };
  return g;
}

/** pace = ความเร็วจริง (เมตรต่อวินาทีในสัดส่วนตัวละคร), alert = มีศัตรูใกล้ */
export function animatePlayer(g, time, dt, { pace, alert, dead }) {
  const u = g.userData, p = u.person;
  if (dead) { if (!u.down) { u.down = p.once('fall', { hold: true, fade: 0.15 }); } } else {
    if (u.down) { p.stop('fall', 0.1); u.down = null; }
    if (pace > 2.2) p.play('jog', 0.15, pace / 3.6); else if (pace > 0.25) p.play('walk', 0.15, Math.max(0.6, pace / 1.4)); else p.play(alert ? 'ready' : 'idle', 0.25);
    if (u.cast === 1) p.once('cast', { fade: 0.06, speed: 1.5 });
    if (u.hit) { u.hit = false; p.once('hit', { fade: 0.05, speed: 1.3 }); }
  }
  p.mixer.update(dt);
  u.orbs.forEach((o, i) => { const a = time * 1.8 + i * 2.094; o.position.set(Math.sin(a) * 0.72, 1.35 + Math.sin(time * 2 + i) * 0.08, Math.cos(a) * 0.72); });
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flaskGeometry } from './world.js';

// โครงโมเลกุล: a = [ธาตุ, x, y, จำนวน H], b = [อะตอม i, อะตอม j, อันดับพันธะ], eye = อะตอมที่มีตา
export const LAYOUT = {
  propane: { a: [['C', -0.95, -0.28, 3], ['C', 0, 0.28, 2], ['C', 0.95, -0.28, 3]], b: [[0, 1, 1], [1, 2, 1]], eye: 1 },
  propene: { a: [['C', -0.95, -0.28, 3], ['C', 0, 0.28, 1], ['C', 0.95, -0.28, 2]], b: [[0, 1, 1], [1, 2, 2]], eye: 1 },
  propanol: { a: [['C', -1.4, -0.28, 3], ['C', -0.45, 0.28, 2], ['C', 0.5, -0.28, 2], ['O', 1.4, 0.28, 1]], b: [[0, 1, 1], [1, 2, 1], [2, 3, 1]], eye: 1 },
  propanoic: { a: [['C', -1.4, -0.28, 3], ['C', -0.45, 0.28, 2], ['C', 0.5, -0.2, 0], ['O', 0.5, -1.25, 0], ['O', 1.4, 0.3, 1]], b: [[0, 1, 1], [1, 2, 1], [2, 3, 2], [2, 4, 1]], eye: 2 },
  methylethanoate: { a: [['C', -1.45, 0.25, 3], ['C', -0.5, -0.2, 0], ['O', -0.5, -1.25, 0], ['O', 0.45, 0.3, 0], ['C', 1.4, -0.2, 3]], b: [[0, 1, 1], [1, 2, 2], [1, 3, 1], [3, 4, 1]], eye: 1 },
  ethylamine: { a: [['C', -0.95, -0.28, 3], ['C', 0, 0.28, 2], ['N', 0.95, -0.28, 2]], b: [[0, 1, 1], [1, 2, 1]], eye: 1 },
};
const ATOM = { C: ['#565c70', 0.46], O: ['#e2402f', 0.44], N: ['#4468ea', 0.44], H: ['#f3f1ea', 0.23] };

const paint = (geo, color) => {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); g.deleteAttribute('uv');
  return g;
};
const UP = new THREE.Vector3(0, 1, 0);
function stick(from, to, r, color) {
  const d = to.clone().sub(from), g = new THREE.CylinderGeometry(r, r, d.length(), 7);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  const mid = from.clone().add(to).multiplyScalar(0.5);
  return paint(g.translate(mid.x, mid.y, mid.z), color);
}
const ball = (p, r, color, d = 14) => paint(new THREE.SphereGeometry(r, d, Math.round(d * 0.7)).translate(p.x, p.y, p.z), color);

const cache = {};
export function moleculeGeometry(id) {
  if (cache[id]) return cache[id];
  const { a, b, eye } = LAYOUT[id], parts = [];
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
  for (const s of [-1, 1]) {
    const p = pos[eye].clone().add(new THREE.Vector3(s * 0.17, 0.1, 0.38));
    parts.push(ball(p, 0.13, '#ffffff', 8), ball(p.clone().add(new THREE.Vector3(-s * 0.02, -0.01, 0.09)), 0.065, '#1b1830', 7));
  }
  return (cache[id] = mergeGeometries(parts));
}

export function makeMonster(id, scale) {
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: '#665544', emissive: '#ffffff', emissiveIntensity: 0 });
  const mesh = new THREE.Mesh(moleculeGeometry(id), mat);
  mesh.castShadow = true; mesh.scale.setScalar(scale);
  const g = new THREE.Group(); g.add(mesh); g.userData.mesh = mesh;
  return g;
}

export function makePlayer() {
  const g = new THREE.Group(), lam = (color, extra) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const robe = lam('#2f3f78'), trim = lam('#d8a65a'), skin = lam('#e9b992'), hair = lam('#2b2230');
  const L = (pts) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 12);
  add(L([[0.62, 0], [0.5, 0.5], [0.34, 1.05], [0.36, 1.38], [0.16, 1.52]]), robe, 0, 0, 0).material.side = THREE.DoubleSide;
  add(new THREE.TorusGeometry(0.6, 0.045, 5, 16).rotateX(Math.PI / 2), trim, 0, 0.05, 0);
  add(new THREE.TorusGeometry(0.36, 0.05, 5, 14).rotateX(Math.PI / 2), trim, 0, 1.0, 0);
  const cape = add(L([[0.66, 0.12], [0.52, 0.75], [0.44, 1.42]]), lam('#7a3f5e', { side: THREE.DoubleSide }), 0, 0, -0.08); cape.scale.z = 0.95;
  cape.geometry = new THREE.LatheGeometry([[0.68, 0.12], [0.55, 0.75], [0.42, 1.44]].map((p) => new THREE.Vector2(...p)), 10, Math.PI * 0.6, Math.PI * 0.8);
  add(new THREE.SphereGeometry(0.3, 14, 10), skin, 0, 1.78, 0);
  add(new THREE.SphereGeometry(0.325, 12, 8, 0, 6.3, 0, 1.55), hair, 0, 1.83, -0.04).rotation.x = -0.35;
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: '#1b1830' }), s * 0.1, 1.78, 0.285);
  // แว่นนิรภัยห้องแล็บ
  for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.085, 0.018, 5, 14), trim, s * 0.1, 1.78, 0.29);
  const lens = new THREE.MeshPhongMaterial({ transparent: true, opacity: 0.6, shininess: 120 }), glove = lam('#ffffff');
  const goggles = add(new THREE.BoxGeometry(0.44, 0.19, 0.1), lens, 0, 1.79, 0.3); goggles.castShadow = goggles.visible = false;
  const legs = [-1, 1].map((s) => add(new THREE.BoxGeometry(0.17, 0.3, 0.26), lam('#3b2c2c'), s * 0.17, 0.1, 0.05));
  const hands = [], arm = (s) => { const p = new THREE.Group(); p.position.set(s * 0.36, 1.32, 0); g.add(p); add(new THREE.CylinderGeometry(0.09, 0.15, 0.62, 7), robe, 0, -0.28, 0, p); hands.push(add(new THREE.SphereGeometry(0.09, 7, 6), skin, 0, -0.62, 0, p)); return p; };
  const left = arm(-1), right = arm(1);
  add(new THREE.CylinderGeometry(0.035, 0.05, 1.9, 6), lam('#6b4a34'), 0, -0.45, 0.12, right);
  const tip = add(flaskGeometry(), new THREE.MeshPhongMaterial({ color: '#dff2ff', transparent: true, opacity: 0.45, shininess: 120 }), 0, 0.48, 0.12, right); tip.scale.setScalar(0.17);
  const core = add(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: '#6df0cc' }), 0, 0.63, 0.12, right);
  const orbs = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 9), new THREE.MeshPhongMaterial({ shininess: 100, emissiveIntensity: 0.45 })); m.visible = false; g.add(m); return m; });
  g.userData = { legs, left, right, core, orbs, cast: 0, dress(gear, colorOf) {
    // อุปกรณ์ที่สวมเห็นบนตัวละคร สีบอกหมู่ฟังก์ชันของชิ้นนั้น
    robe.color.set(gear.coat ? '#e9eef2' : '#2f3f78'); trim.color.set(gear.coat ? colorOf(gear.coat) : '#d8a65a');
    goggles.visible = !!gear.goggles; if (gear.goggles) lens.color.set(colorOf(gear.goggles));
    if (gear.gloves) glove.color.set(colorOf(gear.gloves)); for (const h of hands) { h.material = gear.gloves ? glove : skin; h.scale.setScalar(gear.gloves ? 1.35 : 1); }
    core.material.color.set(gear.wand ? colorOf(gear.wand) : '#6df0cc'); tip.scale.setScalar(gear.wand ? 0.19 + gear.wand.rar * 0.03 : 0.17);
  } };
  return g;
}

export function animatePlayer(g, time, speed) {
  const u = g.userData, sw = Math.sin(time * 11) * speed;
  u.legs[0].position.z = 0.05 + sw * 0.22; u.legs[1].position.z = 0.05 - sw * 0.22;
  u.left.rotation.x = -sw * 0.6;
  u.right.rotation.x = -0.25 - u.cast * 1.3 + sw * 0.15;
  u.orbs.forEach((o, i) => { const a = time * 1.8 + i * 2.094; o.position.set(Math.sin(a) * 1.05, 1.5 + Math.sin(time * 2 + i) * 0.12, Math.cos(a) * 1.05); });
}

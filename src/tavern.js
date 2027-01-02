// โรงเตี๊ยมขวดก้นกลมในปราสาท: ฉากหลักของเกม จัดผังและอบแสงไว้แล้วด้วย scripts/models/tavern.py
import * as THREE from 'three';
import { loadModel, texture, makePerson } from './people.js';
import { NPCS } from './quests.js';
import { CLASSES } from './chem.js';

const LIGHT_MAX = 1.5, GAIN = 1.3; // LIGHT_MAX ต้องตรงกับ MAX ใน scripts/models/tavern.py, GAIN = ความสว่างของห้อง
const MAP = { MI_Brick: 'brick', MI_Page_Empty: 'page', MI_Plaster: 'plaster', MI_UnevenBrick: 'unevenbrick', MI_WoodTrim: 'woodtrim', MI_WoodTrim_Wear: 'woodtrim', MI_Trim_Cloth: 'trim_cloth', MI_Trim_Furniture: 'trim_furniture', MI_Trim_Metal: 'trim_metal', MI_Trim_Metal_Vertex: 'trim_metal', MI_Trim_Props: 'trim_props', MI_Trim_Props_Vertex: 'trim_props' };

// สิ่งกีดขวาง: กล่อง [x0, x1, z0, z1] และวงกลม [x, z, รัศมี]
const BOXES = [
  [-3.1, 3.1, -9, -5.3], [-7, -5.4, -3, 1], [-5.95, -3.15, -5.95, -5.3], // เคาน์เตอร์ เตาไฟ กระดาน
  [-4.05, -1.75, 0.2, 3.2], [1.55, 3.85, -0.9, 2.1], [-3.85, -1.55, 3.9, 6.9], // โต๊ะกินข้าว
  [3.8, 6.2, -4.3, -2.5], [6.15, 7, -8.3, -3.6], [5.6, 7, 3.2, 5.6], [6, 7, 6.6, 8.4], [5.7, 7, 5.6, 6.6], // ห้องสมุดและโต๊ะช่าง
  [-7, -4, 7.9, 9], [-7, -5.2, 6.9, 8], [-7, -5.6, 5.4, 6.6], [-7, -5, -9, -7],
];
const ROUND = [[-2.1, -4.75, 0.3], [-0.75, -4.75, 0.3], [0.75, -4.75, 0.3], [2.1, -4.75, 0.3], [-2.7, -5.45, 0.3], [3.5, -4.2, 0.3], [3.9, -6.9, 0.4], [4.7, 5.9, 0.5], [5.9, 2.6, 0.6], [4.4, 8, 0.4], [6.15, 0.9, 0.75]];

const PEOPLE = {
  meth: { x: 0, z: -6.75, face: 0, reach: 3.4, idle: 'idle', look: { sex: 'm', outfit: 'peasant', dye: 1, skin: 2, hair: 'buzzed', beard: true, hairColor: '#8d8379' } },
  eth: { x: 3.55, z: -5.5, face: -0.5, reach: 2.6, idle: 'fold', look: { sex: 'f', outfit: 'peasant', dye: 2, skin: 1, hair: 'long', hairColor: '#7a3d22' } },
  prop: { x: 4.75, z: 4.3, face: -1.75, reach: 2.6, idle: 'idle', look: { sex: 'f', outfit: 'peasant', dye: 3, skin: 2, hair: 'buns', hairColor: '#2c201c' } },
  but: { x: -5.5, z: 4.3, face: 1.75, reach: 2.6, idle: 'fold', look: { sex: 'm', outfit: 'ranger', dye: 3, skin: 1, hair: 'simpleparted', hood: true } },
};

/** เปลวเทียนและกองไฟทั้งห้องวาดในคำสั่งเดียว */
function flames(tips, hearth) {
  const pos = [], info = [];
  for (const t of tips) { pos.push(t.x, t.y + 0.035, t.z); info.push(0.13, Math.random() * 9, 0); pos.push(t.x, t.y + 0.04, t.z); info.push(0.75, Math.random() * 9, 1); }
  for (let i = 0; i < 34; i++) { pos.push(hearth.x + (Math.random() - 0.5) * 0.35, hearth.y, hearth.z + (Math.random() - 0.5) * 0.9); info.push(0.5 + Math.random() * 0.35, i / 34, 2); }
  pos.push(hearth.x + 0.2, hearth.y + 0.3, hearth.z); info.push(4.2, 1, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('info', new THREE.Float32BufferAttribute(info, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, px: { value: 900 } },
    vertexShader: `attribute vec3 info; uniform float time, px; varying vec2 k;
      void main(){
        vec3 p = position; float s = info.x, a = 1.;
        if (info.z > 1.5) { float t = fract(time * .75 + info.y); p.y += t * 1.15; p.x += sin(time * 3. + info.y * 40.) * .08 * t; p.z *= 1.; s *= 1. - t * .75; a = smoothstep(0., .12, t) * (1. - t); }
        else a = .82 + .18 * sin(time * 11. + info.y * 7.) * sin(time * 6.3 + info.y * 3.);
        k = vec2(info.z, a);
        vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = s * px * projectionMatrix[1][1] / gl_Position.w;
      }`,
    fragmentShader: `varying vec2 k;
      void main(){
        vec2 q = gl_PointCoord * 2. - 1.; float f; vec3 c;
        if (k.x < .5) { q.x *= 1.9 + q.y * -.9; q.y += .1; f = smoothstep(1., .35, length(q)); c = mix(vec3(1., .42, .08), vec3(1., .86, .5), smoothstep(.35, .95, f)) * 2.4; }
        else if (k.x < 1.5) { f = pow(max(0., 1. - length(q)), 2.6) * .32; c = vec3(1., .5, .18); }
        else { f = pow(max(0., 1. - length(q)), 1.4) * .75; c = mix(vec3(1., .16, .02), vec3(1., .62, .2), k.y); }
        gl_FragColor = vec4(c, f * k.y);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 3;
  return p;
}

/** ผ้าแขวนหกผืน บอกหมู่ฟังก์ชันทั้งหกหมู่ของเกม */
const GROUPS = { alkane: ['C', 'C', 1], alkene: ['C', 'C', 2], alcohol: ['–OH'], acid: ['–COOH'], ester: ['–COO–'], amine: ['–NH₂'] };
function banner(cls) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'), base = new THREE.Color(CLASSES[cls].color).lerp(new THREE.Color('#1a1220'), 0.7);
  x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 0); x.lineTo(256, 440); x.lineTo(128, 510); x.lineTo(0, 440); x.closePath(); x.clip();
  x.fillStyle = `#${base.getHexString()}`; x.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${i % 2 ? '255,240,210' : '0,0,0'},.05)`; x.fillRect(Math.random() * 256, Math.random() * 512, i % 3 ? 1 : 14, i % 3 ? 14 : 1); }
  x.strokeStyle = '#c79a55'; x.lineWidth = 9; x.beginPath(); x.moveTo(14, -10); x.lineTo(14, 431); x.lineTo(128, 493); x.lineTo(242, 431); x.lineTo(242, -10); x.stroke();
  x.fillStyle = '#f1dfb8'; x.strokeStyle = '#f1dfb8'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const [a, b, bonds] = GROUPS[cls];
  if (b) { x.font = '600 92px "IBM Plex Sans Thai", sans-serif'; x.fillText(a, 62, 210); x.fillText(b, 194, 210); x.lineWidth = 9; for (const y of bonds === 2 ? [198, 220] : [209]) { x.beginPath(); x.moveTo(102, y); x.lineTo(154, y); x.stroke(); } }
  else { x.font = `600 ${a.length > 4 ? 66 : 84}px "IBM Plex Sans Thai", sans-serif`; x.fillText(a, 128, 210); }
  x.font = `600 ${CLASSES[cls].name.length > 10 ? 27 : 40}px "IBM Plex Sans Thai", sans-serif`; x.fillText(CLASSES[cls].name, 128, 330);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const g = new THREE.PlaneGeometry(1.05, 2.1, 6, 10).translate(0, -1.05, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7) * 0.035 * -p.getY(i) * 0.6);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, color: '#a99a8c', transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
}

let shadowTex;
export function blob(size = 0.95) {
  if (!shadowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.55, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); shadowTex = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.position.y = 0.04; m.renderOrder = 1; return m;
}

export async function buildTavern() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0c0910');
  const file = await loadModel('tavern'), room = file.scene, tips = [], made = {};
  await new Promise((ok) => setTimeout(ok));
  const light = texture('tavern_light'); light.wrapS = light.wrapT = THREE.ClampToEdgeWrapping; light.channel = 1; light.anisotropy = 1;
  room.updateMatrixWorld(true);
  room.traverse((o) => {
    if (o.name.startsWith('flame')) tips.push(o.getWorldPosition(new THREE.Vector3()));
    if (!o.isMesh) return;
    const { name, color } = o.material;
    o.material = made[name] ??= name === 'MI_WindowGlass' ? new THREE.MeshBasicMaterial({ color: '#5a6bb0' })
      : new THREE.MeshBasicMaterial({ map: MAP[name] ? texture(MAP[name]) : null, color: MAP[name] ? '#ffffff' : color, vertexColors: !!o.geometry.attributes.color, lightMap: light, lightMapIntensity: Math.PI * LIGHT_MAX * GAIN });
    o.matrixAutoUpdate = false;
  });
  scene.add(room);
  const lit = Object.values(made).filter((m) => m.lightMap);

  // ไฟสำหรับตัวละครเท่านั้น ตัวห้องใช้แสงที่อบไว้
  scene.add(new THREE.HemisphereLight('#ffd2a0', '#3b2a38', 1.5));
  const key = new THREE.DirectionalLight('#ffd09a', 2.1); key.position.set(-2, 5, 4); scene.add(key);
  const fire = new THREE.PointLight('#ff7a2c', 26, 9, 1.8); fire.position.set(-5, 1.1, -1); scene.add(fire);

  const flame = flames(tips, new THREE.Vector3(-6.2, 0.2, -1)); scene.add(flame);
  Object.keys(CLASSES).forEach((cls, i) => { const b = banner(cls); b.position.set(i % 2 ? 4.5 : -4.5, 5.72, [-2, 2, 6][Math.floor(i / 2)] + 0.22); scene.add(b); });

  const npcs = Object.entries(PEOPLE).map(([id, d]) => {
    const p = makePerson(d.look); p.g.position.set(d.x, 0, d.z); p.g.rotation.y = d.face; p.g.scale.setScalar(1.02); p.play(d.idle, 0); p.mixer.update(Math.random() * 4);
    scene.add(p.g); const s = blob(); s.position.x = d.x; s.position.z = d.z; scene.add(s);
    return { id, ...NPCS[id], ...d, person: p, pos: p.g.position, yaw: d.face };
  });
  // จุดโต้ตอบที่ไม่ใช่คน
  const spots = [{ id: 'board', name: 'กระดานเควส', role: 'ดูเควสทั้งหมด', x: -4.55, z: -5.6, reach: 2.4, top: 2.75 }, { id: 'door', name: 'ประตูปราสาท', role: 'ออกไปลานสถาบัน', x: 0, z: 8.9, reach: 2, top: 2.75 }];

  const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
  let talking = null; const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.3);
  return {
    scene, npcs, spots, start: { x: 0, z: 4.6, face: Math.PI },
    /** ดันผู้เล่นออกจากของในห้อง */
    collide(p, r = 0.32) {
      p.x = Math.min(6.6 - r, Math.max(-6.6 + r, p.x)); p.z = Math.min(8.75 - r, Math.max(-8.6 + r, p.z));
      for (const [a, b, c, d] of BOXES) {
        if (p.x <= a - r || p.x >= b + r || p.z <= c - r || p.z >= d + r) continue;
        const out = [[p.x - a + r, 'x', a - r], [b + r - p.x, 'x', b + r], [p.z - c + r, 'z', c - r], [d + r - p.z, 'z', d + r]].sort((m, n) => m[0] - n[0])[0]; p[out[1]] = out[2];
      }
      const push = (x, z, k) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < k + r && d > 0) { p.x = x + (dx / d) * (k + r); p.z = z + (dz / d) * (k + r); } };
      for (const c of ROUND) push(...c); for (const n of npcs) push(n.x, n.z, 0.32);
    },
    /** กล้องออกนอกห้องหรือชนเพดานไม่ได้ */
    blocked: (x, y, z) => Math.abs(x) > 6.45 || Math.abs(z) > 8.55 || y > 5.35 || y < 0.25,
    near(p) {
      let best = null, score = 1;
      for (const s of [...npcs, ...spots]) { const k = Math.hypot(p.x - s.x, p.z - s.z) / s.reach; if (k < score) { score = k; best = s; } }
      return best;
    },
    talk(npc) { talking?.person.play(talking.idle, 0.3); talking = npc; npc?.person.play('talk', 0.25); },
    nod(id) { npcs.find((n) => n.id === id)?.person.once('yes'); },
    update(time, dt, focus, camera) {
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      flame.material.uniforms.time.value = time;
      const f = 1 + Math.sin(time * 7.3) * 0.012 + Math.sin(time * 12.7) * 0.012; for (const m of lit) m.lightMapIntensity = Math.PI * LIGHT_MAX * GAIN * f;
      fire.intensity = 26 * (1 + (f - 1) * 6);
      for (const n of npcs) {
        const d = Math.hypot(focus.x - n.x, focus.z - n.z), to = d < 4.2 ? Math.atan2(focus.x - n.x, focus.z - n.z) : n.face;
        n.yaw = turn(n.yaw, to, dt * 3); n.person.g.rotation.y = n.yaw;
        // คนที่อยู่นอกจอไม่ต้องคำนวณท่าทางและไม่ต้องวาด
        ball.center.set(n.x, 1, n.z); n.person.g.visible = frustum.intersectsSphere(ball); if (n.person.g.visible) n.person.mixer.update(dt);
      }
    },
    size(h) { flame.material.uniforms.px.value = h / 2; },
  };
}

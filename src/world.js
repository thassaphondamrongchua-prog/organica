// ทุ่งรอบสถาบัน: รูปทรงสร้างด้วยโค้ด ลายหิน กระเบื้อง และไม้มาจากชุด CC0 ของ Quaternius
import * as THREE from 'three';
import { ZONES, CAMPUS } from './zones.js';
import { texture } from './people.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export { ZONES };
export const WORLD_R = 102;

const rand = (() => { let s = 20270312; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function height(x, z) {
  const r = Math.hypot(x, z);
  let h = Math.sin(x * 0.07) * Math.cos(z * 0.06) * 1.6 + Math.sin(x * 0.19 + z * 0.13) * 0.45;
  h *= smooth(18, 34, r);
  if (z < -14) h *= smooth(34, 60, Math.abs(x));
  for (const s of ZONES) h *= 0.25 + 0.75 * smooth(s.r * 0.5, s.r * 1.2, Math.hypot(x - s.x, z - s.z));
  const rim = smooth(WORLD_R - 6, WORLD_R + 34, r), a = Math.atan2(x, z);
  return h + rim * (24 + 9 * Math.sin(a * 5 + 1) + 6 * Math.sin(a * 13) + 3 * Math.sin(a * 29 + r * 0.2));
}

const colored = (geo, color) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
};
/** พิกัดลายผิวตามด้านที่หน้าหันไป ขนาดลายจึงเท่ากันทั้งปราสาท (tile = เมตรต่อหนึ่งรอบลาย) */
function wrap(g, tile) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.copy(b).sub(a).cross(t.copy(c).sub(a)).normalize();
    if (Math.abs(n.y) > 0.98) { t.set(1, 0, 0); up.set(0, 0, 1); } else { t.set(n.z, 0, -n.x).normalize(); up.crossVectors(n, t); }
    [a, b, c].forEach((q, k) => { uv[(i + k) * 2] = q.dot(t) / tile; uv[(i + k) * 2 + 1] = q.dot(up) / tile; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/** ลายจุดหญ้าและดินสำหรับพื้น */
function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#c9c9c9'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const l = 120 + Math.random() * 135 | 0, h = 3 + Math.random() * 8, px = Math.random() * 256, py = Math.random() * 256; x.strokeStyle = `rgba(${l},${l},${l},.55)`; for (const o of [0, -256]) { x.beginPath(); x.moveTo(px, py + o + 10); x.lineTo(px + (Math.random() - 0.5) * 5, py + o + 10 - h); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(110, 110); t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const place = (geo, x, y, z, ry = 0) => geo.rotateY(ry).translate(x, y, z);

function sky() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(320, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { low: { value: new THREE.Color(CAMPUS.air[0]) }, top: { value: new THREE.Color(CAMPUS.air[1]) }, sunny: { value: new THREE.Color(CAMPUS.air[2]) }, time: { value: 0 } },
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 p; uniform vec3 low, top, sunny; uniform float time;
        float h(vec3 q){ return fract(sin(dot(q, vec3(12.98,78.23,37.72))) * 43758.5); }
        float h2(vec2 q){ return fract(sin(dot(q, vec2(12.98,78.23))) * 43758.5); }
        float no(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x), mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.)),f.x), f.y); }
        void main(){
          float y = clamp(p.y, 0., 1.);
          vec3 c = mix(low, top, smoothstep(0., .5, y)); c = mix(c, top * .45, smoothstep(.45, 1., y));
          float s = max(dot(p, normalize(vec3(-.75,.42,-.45))), 0.);
          c += sunny * (pow(s, 5.) * .22 + pow(s, 90.) * .5);
          vec2 u = p.xz / (y + .16) * 1.5 + time * .006; float f = no(u) * .55 + no(u * 2.1 + 3.) * .28 + no(u * 4.3) * .17;
          c = mix(c, mix(low, sunny, .35 + .4 * s) * 1.12, smoothstep(.48, .82, f) * smoothstep(.02, .2, y) * .62);
          c += step(.9985, h(floor(p * 190.))) * smoothstep(.45, .8, y) * .5 * (1. - smoothstep(.4, .6, f));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
}

function castle(windows) {
  const parts = [], tiles = [], stone = ['#cfc6bd', '#b9b0aa', '#ded3c6'], roof = '#6f7c94';
  const tower = (x, z, r, h, rh, i = 0) => {
    parts.push(place(colored(new THREE.CylinderGeometry(r, r * 1.12, h, 18), stone[i % 3]), x, h / 2, z));
    parts.push(place(colored(new THREE.CylinderGeometry(r * 1.2, r * 1.05, 1.1, 18), '#e6dccd'), x, h, z));
    tiles.push(place(colored(new THREE.ConeGeometry(r * 1.32, rh, 14), roof), x, h + 0.5 + rh / 2, z));
    parts.push(place(colored(new THREE.SphereGeometry(0.28, 6, 5), '#e2b362'), x, h + 0.6 + rh, z));
    for (let y = 4; y < h - 1.5; y += 4) for (const a of [-0.5, 0.5]) if (rand() > 0.25)
      windows.push([x + Math.sin(a) * r * 1.06, y, z + Math.cos(a) * r * 1.06, a, 0.55, 1.3]);
  };
  const hall = (x, z, w, h, d, i = 0) => {
    parts.push(place(colored(new THREE.BoxGeometry(w, h, d), stone[i % 3]), x, h / 2, z));
    const s = new THREE.Shape([[-d * 0.58, 0], [d * 0.58, 0], [0, d * 0.62]].map((p) => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth: w + 0.8, bevelEnabled: false }).translate(0, 0, -(w + 0.8) / 2);
    tiles.push(place(colored(g, roof), x, h, z, Math.PI / 2));
    for (let k = -w / 2 + 2; k < w / 2 - 1; k += 2.6) windows.push([x + k, h * 0.55, z + d / 2 + 0.03, 0, 0.9, 2.6]);
  };
  hall(0, -34, 30, 11, 10); hall(-20, -40, 16, 8, 9, 1); hall(20, -40, 16, 8, 9, 1);
  tower(-15, -30, 3.2, 20, 9); tower(15, -30, 3.2, 20, 9, 1); tower(0, -43, 5, 33, 14, 2);
  tower(-9, -45, 2.4, 25, 8, 1); tower(9.5, -46, 2.6, 28, 9); tower(-29, -36, 3, 15, 8, 2); tower(29, -36, 3, 17, 8, 2);
  tower(-4.4, -28, 1.7, 13, 5); tower(4.4, -28, 1.7, 13, 5);
  parts.push(place(colored(new THREE.BoxGeometry(6.4, 7.5, 1.6), '#e6dccd'), 0, 3.75, -28.4));
  parts.push(place(colored(new THREE.CylinderGeometry(1.9, 1.9, 0.4, 14, 1, false, 0, Math.PI * 2).rotateX(Math.PI / 2), '#4a3528'), 0, 3.4, -27.5));
  parts.push(place(colored(new THREE.BoxGeometry(3.8, 3.4, 0.4), '#4a3528'), 0, 1.7, -27.5));
  // กำแพงลานหน้าสถาบัน
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = Math.PI * (0.62 + i * 0.1) * s, x = Math.sin(a) * 25, z = Math.cos(a) * 25;
    parts.push(place(colored(new THREE.CylinderGeometry(0.8, 0.95, 4.5, 8), stone[i % 3]), x, 2.2, z));
    tiles.push(place(colored(new THREE.ConeGeometry(1.1, 1.8, 8), roof), x, 5.3, z));
  }
  // ใบเสมาบนหลังคาโถงและซุ้มประตู
  for (let k = -14.4; k <= 14.4; k += 1.8) parts.push(place(colored(new THREE.BoxGeometry(1, 0.9, 0.7), stone[1]), k, 11.4, -28.9));
  for (const x of [-2.6, -0.9, 0.9, 2.6]) parts.push(place(colored(new THREE.BoxGeometry(1, 0.8, 1.7), stone[2]), x, 7.9, -28.4));
  return [wrap(mergeGeometries(parts), 3.2), wrap(mergeGeometries(tiles), 2.6)];
}

/** ขวดก้นกลมแก้วใส ใช้ทั้งน้ำพุกลางลานและโคมลอย */
export function flaskGeometry() {
  const pts = [[0, 0], [0.55, 0.08], [0.92, 0.42], [1, 0.9], [0.86, 1.38], [0.5, 1.75], [0.27, 1.95], [0.25, 2.75], [0.36, 2.85]];
  return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 18);
}

export function buildWorld(low) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(CAMPUS.air[0], 30, CAMPUS.air[4]);
  const dome = sky(); scene.add(dome);

  const sky2 = new THREE.HemisphereLight(CAMPUS.air[3], '#4a3f33', 1.9); scene.add(sky2);
  const sun = new THREE.DirectionalLight(CAMPUS.air[2], 3.1);
  sun.position.set(-34, 30, -18);
  scene.add(sun, sun.target);
  if (!low) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 130 });
    sun.shadow.bias = -0.002; sun.shadow.normalBias = 0.05;
  }

  // พื้น
  const seg = low ? 90 : 130;
  const ground = new THREE.PlaneGeometry(290, 290, seg, seg).rotateX(-Math.PI / 2);
  const p = ground.attributes.position, col = new Float32Array(p.count * 3);
  const base = new THREE.Color('#5c6840'), high = new THREE.Color('#5b5560'), court = new THREE.Color('#8f8068'), c = new THREE.Color(), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
    p.setY(i, height(x, z));
    c.copy(base).lerp(high, smooth(WORLD_R - 12, WORLD_R + 10, r));
    c.lerp(court, 1 - smooth(16, 20, r));
    if (z < -12 && Math.abs(x) < 36 && z > -54) c.lerp(court, 0.7);
    for (const s of ZONES) {
      const d = Math.hypot(x - s.x, z - s.z);
      c.lerp(t.set(s.ground), 1 - smooth(s.r * 0.55, s.r * 1.15, d));
      // ทางเดินจากลานกลางไปแต่ละเขต
      const len = Math.hypot(s.x, s.z), along = (x * s.x + z * s.z) / len, off = Math.abs(x * s.z - z * s.x) / len;
      if (along > 14 && along < len - 4 && off < 2.4) c.lerp(t.set('#8f7650'), 0.75);
    }
    c.offsetHSL(0, 0, (rand() - 0.5) * 0.035).toArray(col, i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ground.computeVertexNormals();
  const land = new THREE.Mesh(ground, new THREE.MeshLambertMaterial({ vertexColors: true, map: grain() }));
  land.receiveShadow = !low; scene.add(land);
  // ลานหินหน้าปราสาท
  const stones = texture('unevenbrick'), yard = new THREE.CircleGeometry(17.5, 40).rotateX(-Math.PI / 2), front = new THREE.PlaneGeometry(9, 16).rotateX(-Math.PI / 2).translate(0, 0, -21);
  const paved = mergeGeometries([yard, front]), pp = paved.attributes.position; for (let i = 0; i < pp.count; i++) paved.attributes.uv.setXY(i, pp.getX(i) / 3, pp.getZ(i) / 3);
  const court2 = new THREE.Mesh(paved, new THREE.MeshLambertMaterial({ map: stones, color: '#d8cfc4' })); court2.position.y = 0.05; court2.receiveShadow = !low; scene.add(court2);

  const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const windows = [];
  castle(windows).forEach((geo, i) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: texture(i ? 'roundtiles' : 'brick'), vertexColors: true })); m.castShadow = m.receiveShadow = !low; scene.add(m); });
  const gate = new THREE.PointLight('#ff9a4a', 60, 16); gate.position.set(0, 4.5, -24.5); scene.add(gate);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  const instanced = (geo, mat, list, shadow = false) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => {
      mesh.setMatrixAt(i, m.compose(v.set(o.x, o.y, o.z), q.setFromEuler(e.set(0, o.ry || 0, 0)), s3.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1)));
      if (o.color) mesh.setColorAt(i, c.set(o.color));
    });
    mesh.castShadow = shadow && !low;
    scene.add(mesh);
    return mesh;
  };
  instanced(new THREE.BoxGeometry(1, 1, 0.15), new THREE.MeshBasicMaterial({ color: '#c67a22', fog: true }),
    windows.map(([x, y, z, ry, w, h]) => ({ x, y, z, ry, sx: w, sy: h })));

  // ต้นไม้ เลี่ยงลาน เขต และทางเดิน
  const trees = [];
  for (let i = 0; i < 1400 && trees.length < (low ? 170 : 300); i++) {
    const a = rand() * Math.PI * 2, r = 26 + rand() * 96, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (z < -16 && z > -58 && Math.abs(x) < 38) continue;
    if (ZONES.some((s) => {
      const len = Math.hypot(s.x, s.z), along = (x * s.x + z * s.z) / len, off = Math.abs(x * s.z - z * s.x) / len;
      return Math.hypot(x - s.x, z - s.z) < s.r * 0.95 || (along > 0 && along < len && off < 5);
    })) continue;
    trees.push({ x, y: height(x, z) - 0.2, z, s: 0.8 + rand() * 0.9, ry: rand() * 6, color: ['#ffffff', '#dfe6c8', '#f0dcb8'][Math.floor(rand() * 3)] });
  }
  // สนที่กิ่งห้อยเป็นชั้น ปลายกิ่งสว่างกว่าโคน
  const layers = [place(colored(new THREE.CylinderGeometry(0.14, 0.32, 2.2, 7), '#4a382b'), 0, 1.1, 0)];
  for (let k = 0; k < 9; k++) {
    const w = 1.7 * (1 - k / 10), g = new THREE.ConeGeometry(w, 1.3 - k * 0.05, 11, 1, true), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const rr = Math.hypot(q.getX(i), q.getZ(i)) / w, j = 1 + (((i * 37 + k * 11) % 7) / 7 - 0.45) * 0.34 * rr; q.setXYZ(i, q.getX(i) * j, q.getY(i) - rr * rr * (i % 2 ? 0.32 : 0.05), q.getZ(i) * j); }
    g.computeVertexNormals(); const f = colored(g, '#ffffff'), fp = f.attributes.position, fc = f.attributes.color, dark = new THREE.Color('#0e1a14'), tip = new THREE.Color('#3f5636'), mixed = new THREE.Color();
    for (let i = 0; i < fp.count; i++) mixed.copy(dark).lerp(tip, Math.min(1, Math.hypot(fp.getX(i), fp.getZ(i)) / w) ** 1.6).toArray(fc.array, i * 3);
    layers.push(place(f, 0, 1.45 + k * 0.56, 0, k * 0.9));
  }
  const pine = mergeGeometries(layers), needles = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  instanced(pine, needles, trees, true);

  // กอผลึกประจำเขต โคนเข้มปลายสว่าง
  const crystals = [];
  for (const zone of ZONES) for (let i = 0; i < 11; i++) {
    const a = rand() * 6.28, r = zone.r * (0.72 + rand() * 0.3), x = zone.x + Math.sin(a) * r, z = zone.z + Math.cos(a) * r;
    crystals.push({ x, y: height(x, z) - 0.08, z, s: 0.55 + rand() * 0.6, ry: rand() * 6, color: zone.glow });
  }
  const shard = (h, w, lean, turn, dx, dz) => {
    const g = colored(mergeGeometries([new THREE.CylinderGeometry(w, w * 0.8, h, 6).translate(0, h / 2, 0).toNonIndexed(), new THREE.ConeGeometry(w, w * 2.1, 6).translate(0, h + w * 1.05, 0).toNonIndexed()]), '#ffffff'), p = g.attributes.position, k = g.attributes.color;
    for (let i = 0; i < p.count; i++) { const l = 0.32 + 0.6 * Math.min(1, p.getY(i) / (h + w * 2)) ** 1.5; k.setXYZ(i, l, l, l); }
    return g.rotateZ(lean).rotateY(turn).translate(dx, 0, dz);
  };
  const cluster = mergeGeometries([shard(1.5, 0.2, 0.06, 0, 0, 0), shard(0.95, 0.15, 0.42, 0.6, 0.2, 0.05), shard(0.75, 0.13, 0.5, 2.6, -0.16, 0.14), shard(0.55, 0.11, 0.62, 4.4, 0.02, -0.2)]);
  instanced(cluster, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.18, metalness: 0.1, envMapIntensity: 1.4 }), crystals, true);

  // หินและกอหญ้า ให้พื้นไม่โล่ง
  const clear = (x, z) => Math.hypot(x, z) < 19 || (z < -14 && Math.abs(x) < 38 && z > -56) || ZONES.some((s) => { const len = Math.hypot(s.x, s.z), along = (x * s.x + z * s.z) / len; return along > 0 && along < len - s.r * 0.5 && Math.abs(x * s.z - z * s.x) / len < 2.2; });
  const spread = (n, make) => { const out = []; for (let i = 0; i < n * 3 && out.length < n; i++) { const a = rand() * 6.283, r = 19 + Math.sqrt(rand()) * 84, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!clear(x, z)) out.push(make(x, z)); } return out; };
  const stone = new THREE.IcosahedronGeometry(1, 2), sp = stone.attributes.position;
  for (let i = 0; i < sp.count; i++) { v.fromBufferAttribute(sp, i); const n = 0.78 + 0.22 * Math.sin(v.x * 3.1 + v.y * 1.7) * Math.cos(v.z * 2.7 - v.y) + 0.08 * Math.sin(v.x * 9 + v.z * 7); sp.setXYZ(i, v.x * n, v.y * n * 0.66, v.z * n); }
  stone.computeVertexNormals();
  instanced(stone, new THREE.MeshLambertMaterial({ map: texture('plaster'), color: '#8d8a88' }), spread(low ? 90 : 170, (x, z) => { const k = 0.25 + rand() ** 3 * 1.7; return { x, y: height(x, z) + k * 0.1, z, sx: k, sy: k * (0.7 + rand() * 0.5), sz: k * (0.7 + rand() * 0.6), ry: rand() * 6 }; }), true);
  const blade = document.createElement('canvas'); blade.width = 128; blade.height = 64; const bx = blade.getContext('2d');
  for (let i = 0; i < 46; i++) { const x0 = 8 + rand() * 112, h = 24 + rand() * 38, d = (rand() - 0.5) * 30, l = 0.55 + rand() * 0.45; bx.strokeStyle = `rgb(${150 * l | 0},${165 * l | 0},${92 * l | 0})`; bx.lineWidth = 1.6 + rand() * 1.6; bx.beginPath(); bx.moveTo(x0, 64); bx.quadraticCurveTo(x0 + d * 0.2, 64 - h * 0.6, x0 + d, 64 - h); bx.stroke(); }
  const bt = new THREE.CanvasTexture(blade); bt.colorSpace = THREE.SRGBColorSpace;
  const tuft = mergeGeometries([0, 1.05, 2.1].map((a) => new THREE.PlaneGeometry(1.3, 0.62).translate(0, 0.29, 0).rotateY(a))), tn = tuft.attributes.normal; for (let i = 0; i < tn.count; i++) tn.setXYZ(i, 0, 1, 0);
  const tone = (x, z) => { const s = ZONES.find((k) => Math.hypot(x - k.x, z - k.z) < k.r); return s ? t.set(s.ground).multiplyScalar(2.3).getHex() : ['#c9cf9a', '#b4bd86', '#d8c98c'][Math.floor(rand() * 3)]; };
  const grass = new THREE.MeshLambertMaterial({ map: bt, alphaTest: 0.35, side: THREE.DoubleSide });
  // หญ้ารับแสงจากด้านบนทั้งสองหน้า
  grass.onBeforeCompile = (k) => { k.fragmentShader = k.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  instanced(tuft, grass, spread(low ? 1500 : 3600, (x, z) => ({ x, y: height(x, z) - 0.03, z, s: 0.7 + rand() * 0.8, ry: rand() * 3, color: tone(x, z) })));

  // น้ำในบึง
  const pond = new THREE.Mesh(new THREE.CircleGeometry(9, 28).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#3d86a8', transparent: true, opacity: 0.8, shininess: 90, specular: '#ffcfa0' }));
  pond.position.set(34, height(34, 50) + 0.18, 50); scene.add(pond);

  // น้ำพุขวดก้นกลมกลางลาน
  const glass = new THREE.MeshPhongMaterial({ color: '#dff2ff', transparent: true, opacity: 0.28, shininess: 140, specular: '#ffffff', side: THREE.DoubleSide, depthWrite: false });
  const flask = new THREE.Mesh(flaskGeometry(), glass); flask.scale.setScalar(2.1); flask.position.y = 1.5;
  const liquid = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), new THREE.MeshLambertMaterial({ color: '#12805f', emissive: '#0c7a58', emissiveIntensity: 0.9, side: THREE.DoubleSide }));
  liquid.position.y = 3.35;
  const plinth = new THREE.Mesh(mergeGeometries([
    place(colored(new THREE.CylinderGeometry(3.6, 4, 0.5, 6), '#a3978a'), 0, 0.25, 0),
    place(colored(new THREE.CylinderGeometry(2.4, 2.8, 0.9, 6), '#7d7266'), 0, 0.9, 0),
    place(colored(new THREE.TorusGeometry(1.5, 0.16, 6, 20).rotateX(Math.PI / 2), '#e2b362'), 0, 1.6, 0),
  ]), solid);
  plinth.castShadow = plinth.receiveShadow = !low;
  const glow = new THREE.PointLight('#6df0cc', 40, 22); glow.position.y = 4;
  scene.add(plinth, liquid, flask, glow);

  // โคมขวดแก้วลอย
  const lamps = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283, r = 11 + (i % 3) * 2.2;
    const g = new THREE.Group(), color = ['#ff8a1f', '#ffae3a', '#2fc795', '#a457ff'][i % 4];
    const body = new THREE.Mesh(flask.geometry, glass);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshBasicMaterial({ color })); core.position.y = 0.75;
    g.add(core, body); g.scale.setScalar(0.42);
    g.position.set(Math.sin(a) * r, 5 + (i % 4), Math.cos(a) * r); g.userData = { y: g.position.y, p: i };
    lamps.push(g); scene.add(g);
  }

  const colliders = [{ x: 0, z: 0, r: 4.2 }];
  // อากาศของเขตที่ยืนอยู่ ค่อย ๆ เปลี่ยนตอนเดิน และเปลี่ยนทันทีเมื่อย้ายฉาก
  const air = [CAMPUS, ...ZONES].map((z) => ({ x: z.x || 0, z: z.z || 0, r: z.r || 22, c: z.air.slice(0, 4).map((k) => new THREE.Color(k)), far: z.air[4] })), U = dome.material.uniforms, was = new THREE.Vector3(999, 0, 0);
  function breathe(focus, dt) {
    const near = air.reduce((a, b) => (Math.hypot(focus.x - b.x, focus.z - b.z) - b.r < Math.hypot(focus.x - a.x, focus.z - a.z) - a.r ? b : a)), k = was.distanceTo(focus) > 8 ? 1 : Math.min(1, dt * 0.9); was.copy(focus);
    [scene.fog.color, U.top.value, sun.color, sky2.color].forEach((c, i) => c.lerp(near.c[i], k)); U.low.value.copy(scene.fog.color); U.sunny.value.copy(sun.color);
    scene.fog.far += (near.far - scene.fog.far) * k; scene.fog.near = scene.fog.far * 0.16;
  }
  return {
    scene, sun, colliders,
    blocked: (x, y, z) => (z < -25.8 && z > -50 && Math.abs(x) < 33 && y < 16) || trees.some((t) => Math.abs(t.x - x) < 3 && Math.abs(t.z - z) < 3 && y < t.y + 6.2 * t.s && y > t.y + t.s && Math.hypot(t.x - x, t.z - z) < 1.9 * t.s * (1 - (y - t.y - t.s) / (5.4 * t.s)) + 1),
    update(time, focus, dt = 0) {
      breathe(focus, dt); U.time.value = time;
      dome.position.set(focus.x, 0, focus.z);
      sun.target.position.copy(focus); sun.position.set(focus.x - 34, focus.y + 30, focus.z - 18);
      for (const g of lamps) { g.position.y = g.userData.y + Math.sin(time * 0.9 + g.userData.p) * 0.35; g.rotation.y = time * 0.3 + g.userData.p; }
      liquid.material.emissiveIntensity = 0.8 + Math.sin(time * 1.6) * 0.2;
    },
  };
}

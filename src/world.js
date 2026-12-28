// ฉากทั้งหมดปั้นด้วยโค้ด ไม่มีโมเดลหรือภาพจากเกมอื่น
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ZONES = [
  { id: 'hydro', name: 'ทุ่งไฮโดรคาร์บอน', level: 1, x: 46, z: 2, r: 22, ground: '#6f8a5c', glow: '#8fe0b5' },
  { id: 'alcohol', name: 'บึงไฮดรอกซิล', level: 2, x: 34, z: 50, r: 20, ground: '#4d7a86', glow: '#74c8ff' },
  { id: 'acid', name: 'หุบเขาคาร์บอกซิล', level: 3, x: -34, z: 50, r: 20, ground: '#8a5a55', glow: '#ff8d78' },
  { id: 'ester', name: 'สวนกลิ่นเอสเทอร์', level: 4, x: -46, z: 2, r: 22, ground: '#8c7a4e', glow: '#ffc070' },
  { id: 'boss', name: 'ลานไคเมรา', level: 6, x: 0, z: 84, r: 15, ground: '#5b4b78', glow: '#c39bff' },
];
export const WORLD_R = 102;

const rand = (() => { let s = 20270312; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function height(x, z) {
  const r = Math.hypot(x, z);
  let h = Math.sin(x * 0.07) * Math.cos(z * 0.06) * 1.6 + Math.sin(x * 0.19 + z * 0.13) * 0.45;
  h *= smooth(18, 34, r);
  if (z < -14) h *= smooth(34, 60, Math.abs(x));
  for (const s of ZONES) h *= 0.25 + 0.75 * smooth(s.r * 0.5, s.r * 1.2, Math.hypot(x - s.x, z - s.z));
  return h + smooth(WORLD_R - 6, WORLD_R + 34, r) * 26;
}

const colored = (geo, color) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
};
const place = (geo, x, y, z, ry = 0) => geo.rotateY(ry).translate(x, y, z);

function sky() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(320, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 p;
        float h(vec3 q){ return fract(sin(dot(q, vec3(12.98,78.23,37.72))) * 43758.5); }
        void main(){
          float y = clamp(p.y, 0., 1.);
          vec3 c = mix(vec3(.93,.60,.50), vec3(.66,.44,.62), smoothstep(0., .16, y));
          c = mix(c, vec3(.29,.28,.52), smoothstep(.12, .42, y));
          c = mix(c, vec3(.11,.13,.30), smoothstep(.4, .95, y));
          c += vec3(.35,.18,.05) * pow(max(dot(p, normalize(vec3(-.75,.1,-.65))), 0.), 6.);
          vec3 q = floor(p * 190.);
          c += step(.9982, h(q)) * smoothstep(.25, .6, y) * .8;
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
}

function castle(windows) {
  const parts = [], stone = ['#8c88a3', '#7d7a98', '#9892a8'], roof = '#3d4a78';
  const tower = (x, z, r, h, rh, i = 0) => {
    parts.push(place(colored(new THREE.CylinderGeometry(r, r * 1.12, h, 10), stone[i % 3]), x, h / 2, z));
    parts.push(place(colored(new THREE.CylinderGeometry(r * 1.2, r * 1.05, 1.1, 10), '#a59db0'), x, h, z));
    parts.push(place(colored(new THREE.ConeGeometry(r * 1.32, rh, 10), roof), x, h + 0.5 + rh / 2, z));
    parts.push(place(colored(new THREE.SphereGeometry(0.28, 6, 5), '#e2b362'), x, h + 0.6 + rh, z));
    for (let y = 4; y < h - 1.5; y += 4) for (const a of [-0.5, 0.5]) if (rand() > 0.25)
      windows.push([x + Math.sin(a) * r * 1.06, y, z + Math.cos(a) * r * 1.06, a, 0.55, 1.3]);
  };
  const hall = (x, z, w, h, d, i = 0) => {
    parts.push(place(colored(new THREE.BoxGeometry(w, h, d), stone[i % 3]), x, h / 2, z));
    const s = new THREE.Shape([[-d * 0.58, 0], [d * 0.58, 0], [0, d * 0.62]].map((p) => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth: w + 0.8, bevelEnabled: false }).translate(0, 0, -(w + 0.8) / 2);
    parts.push(place(colored(g, roof), x, h, z, Math.PI / 2));
    for (let k = -w / 2 + 2; k < w / 2 - 1; k += 2.6) windows.push([x + k, h * 0.55, z + d / 2 + 0.03, 0, 0.9, 2.6]);
  };
  hall(0, -34, 30, 11, 10); hall(-20, -40, 16, 8, 9, 1); hall(20, -40, 16, 8, 9, 1);
  tower(-15, -30, 3.2, 20, 9); tower(15, -30, 3.2, 20, 9, 1); tower(0, -43, 5, 33, 14, 2);
  tower(-9, -45, 2.4, 25, 8, 1); tower(9.5, -46, 2.6, 28, 9); tower(-29, -36, 3, 15, 8, 2); tower(29, -36, 3, 17, 8, 2);
  tower(-4.4, -28, 1.7, 13, 5); tower(4.4, -28, 1.7, 13, 5);
  parts.push(place(colored(new THREE.BoxGeometry(6.4, 7.5, 1.6), '#a59db0'), 0, 3.75, -28.4));
  parts.push(place(colored(new THREE.CylinderGeometry(1.9, 1.9, 0.4, 14, 1, false, 0, Math.PI * 2).rotateX(Math.PI / 2), '#4a3528'), 0, 3.4, -27.5));
  parts.push(place(colored(new THREE.BoxGeometry(3.8, 3.4, 0.4), '#4a3528'), 0, 1.7, -27.5));
  // กำแพงลานหน้าสถาบัน
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = Math.PI * (0.62 + i * 0.1) * s, x = Math.sin(a) * 25, z = Math.cos(a) * 25;
    parts.push(place(colored(new THREE.CylinderGeometry(0.8, 0.95, 4.5, 8), stone[i % 3]), x, 2.2, z));
    parts.push(place(colored(new THREE.ConeGeometry(1.1, 1.8, 8), roof), x, 5.3, z));
  }
  return mergeGeometries(parts);
}

/** ขวดก้นกลมแก้วใส ใช้ทั้งน้ำพุกลางลานและโคมลอย */
export function flaskGeometry() {
  const pts = [[0, 0], [0.55, 0.08], [0.92, 0.42], [1, 0.9], [0.86, 1.38], [0.5, 1.75], [0.27, 1.95], [0.25, 2.75], [0.36, 2.85]];
  return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 18);
}

export function buildWorld(low) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#a878a0', 55, 190);
  const dome = sky(); scene.add(dome);

  scene.add(new THREE.HemisphereLight('#b9b4ff', '#6b5a58', 1.7));
  const sun = new THREE.DirectionalLight('#ffc48c', 2.6);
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
  const base = new THREE.Color('#5d7358'), high = new THREE.Color('#6d6488'), court = new THREE.Color('#a497a4'), c = new THREE.Color(), t = new THREE.Color();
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
      if (along > 14 && along < len - 4 && off < 2.4) c.lerp(t.set('#b39a86'), 0.65);
    }
    c.offsetHSL(0, 0, (rand() - 0.5) * 0.035).toArray(col, i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const land = new THREE.Mesh(ground, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  land.receiveShadow = !low; scene.add(land);

  const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const windows = [];
  const keep = new THREE.Mesh(castle(windows), solid);
  keep.castShadow = keep.receiveShadow = !low; scene.add(keep);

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
  instanced(new THREE.BoxGeometry(1, 1, 0.15), new THREE.MeshBasicMaterial({ color: '#ffd58a', fog: true }),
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
    trees.push({ x, y: height(x, z) - 0.2, z, s: 0.8 + rand() * 0.9, ry: rand() * 6, color: ['#ffffff', '#d8e8d0', '#e6cfe0'][Math.floor(rand() * 3)] });
  }
  const pine = mergeGeometries([
    place(colored(new THREE.CylinderGeometry(0.22, 0.32, 1.6, 6), '#5b4438'), 0, 0.8, 0),
    place(colored(new THREE.ConeGeometry(1.7, 2.6, 7), '#3f6a5a'), 0, 2.5, 0),
    place(colored(new THREE.ConeGeometry(1.3, 2.3, 7), '#4a7a64'), 0, 3.9, 0),
    place(colored(new THREE.ConeGeometry(0.8, 1.8, 7), '#5b8d72'), 0, 5.2, 0),
  ]);
  instanced(pine, solid, trees, true);

  // ผลึกหกเหลี่ยมประจำเขต
  const crystals = [];
  for (const zone of ZONES) for (let i = 0; i < 15; i++) {
    const a = rand() * 6.28, r = zone.r * (0.62 + rand() * 0.36), x = zone.x + Math.sin(a) * r, z = zone.z + Math.cos(a) * r;
    const h = 0.6 + rand() * 1.4;
    crystals.push({ x, y: height(x, z) + h * 0.4, z, sx: 0.3 + rand() * 0.3, sz: 0.3 + rand() * 0.3, sy: h, ry: rand() * 3, color: zone.glow });
  }
  const gem = mergeGeometries([new THREE.CylinderGeometry(0.7, 0.8, 1, 6).toNonIndexed(), new THREE.ConeGeometry(0.7, 0.5, 6).translate(0, 0.75, 0).toNonIndexed()]);
  instanced(gem, new THREE.MeshLambertMaterial({ flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.12 }), crystals, true);

  // น้ำในบึง
  const pond = new THREE.Mesh(new THREE.CircleGeometry(9, 28).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#3d86a8', transparent: true, opacity: 0.8, shininess: 90, specular: '#ffcfa0' }));
  pond.position.set(34, height(34, 50) + 0.18, 50); scene.add(pond);

  // น้ำพุขวดก้นกลมกลางลาน
  const glass = new THREE.MeshPhongMaterial({ color: '#dff2ff', transparent: true, opacity: 0.28, shininess: 140, specular: '#ffffff', side: THREE.DoubleSide, depthWrite: false });
  const flask = new THREE.Mesh(flaskGeometry(), glass); flask.scale.setScalar(2.1); flask.position.y = 1.5;
  const liquid = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), new THREE.MeshLambertMaterial({ color: '#58d6b4', emissive: '#2fae8c', emissiveIntensity: 0.9, side: THREE.DoubleSide }));
  liquid.position.y = 3.35;
  const plinth = new THREE.Mesh(mergeGeometries([
    place(colored(new THREE.CylinderGeometry(3.6, 4, 0.5, 6), '#b7abb5'), 0, 0.25, 0),
    place(colored(new THREE.CylinderGeometry(2.4, 2.8, 0.9, 6), '#8c88a3'), 0, 0.9, 0),
    place(colored(new THREE.TorusGeometry(1.5, 0.16, 6, 20).rotateX(Math.PI / 2), '#e2b362'), 0, 1.6, 0),
  ]), solid);
  plinth.castShadow = plinth.receiveShadow = !low;
  const glow = new THREE.PointLight('#6df0cc', 40, 22); glow.position.y = 4;
  scene.add(plinth, liquid, flask, glow);

  // โคมขวดแก้วลอย
  const lamps = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283, r = 11 + (i % 3) * 2.2;
    const g = new THREE.Group(), color = ['#ffb65c', '#ffd98a', '#7fe6c4', '#d59bff'][i % 4];
    const body = new THREE.Mesh(flask.geometry, glass);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshBasicMaterial({ color })); core.position.y = 0.75;
    g.add(core, body); g.scale.setScalar(0.42);
    g.position.set(Math.sin(a) * r, 5 + (i % 4), Math.cos(a) * r); g.userData = { y: g.position.y, p: i };
    lamps.push(g); scene.add(g);
  }

  const colliders = [{ x: 0, z: 0, r: 4.2 }];
  return {
    scene, sun, colliders,
    blocked: (x, y, z) => trees.some((t) => Math.abs(t.x - x) < 3 && Math.abs(t.z - z) < 3 && y < t.y + 6.2 * t.s && y > t.y + t.s && Math.hypot(t.x - x, t.z - z) < 1.9 * t.s * (1 - (y - t.y - t.s) / (5.4 * t.s)) + 1),
    update(time, focus) {
      dome.position.set(focus.x, 0, focus.z);
      sun.target.position.copy(focus); sun.position.set(focus.x - 34, focus.y + 30, focus.z - 18);
      for (const g of lamps) { g.position.y = g.userData.y + Math.sin(time * 0.9 + g.userData.p) * 0.35; g.rotation.y = time * 0.3 + g.userData.p; }
      liquid.material.emissiveIntensity = 0.8 + Math.sin(time * 1.6) * 0.2;
    },
  };
}

import * as THREE from 'three';

export function makeFX(scene) {
  const N = 700, pos = new Float32Array(N * 3).fill(-999), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), grav = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const x = dot.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.4, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.55, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false; scene.add(points);
  let next = 0; const c = new THREE.Color(), shots = [], rings = [];

  const spark = (p, color, spread, up, g, ttl) => {
    const i = next; next = (next + 1) % N;
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    vel[i * 3] = (Math.random() - 0.5) * spread; vel[i * 3 + 1] = (Math.random() - 0.3) * up; vel[i * 3 + 2] = (Math.random() - 0.5) * spread;
    c.set(color).toArray(col, i * 3); life[i] = ttl * (0.6 + Math.random() * 0.6); grav[i] = g;
  };
  const ball = new THREE.SphereGeometry(0.32, 12, 9), ringGeo = new THREE.RingGeometry(0.82, 1, 36).rotateX(-Math.PI / 2);

  return {
    burst(p, color, n = 34, spread = 9, up = 8, g = 9) { for (let i = 0; i < n; i++) spark(p, color, spread, up, g, 0.8); },
    bubbles(p, color) { for (let i = 0; i < 30; i++) spark(p, color, 5, 4, -2, 1.3); },
    ring(p, color, size) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      m.position.copy(p); m.userData = { t: 0, size }; rings.push(m); scene.add(m);
    },
    shoot(from, target, color, done) {
      const m = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color }));
      m.position.copy(from); m.userData = { target, color, done, t: 0 }; shots.push(m); scene.add(m);
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { pos[i * 3 + 1] = -999; continue; }
        vel[i * 3 + 1] -= grav[i] * dt;
        for (let k = 0; k < 3; k++) { pos[i * 3 + k] += vel[i * 3 + k] * dt; col[i * 3 + k] *= 1 - dt * 1.4; }
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      for (let i = shots.length - 1; i >= 0; i--) {
        const m = shots[i], u = m.userData, to = u.target(); u.t += dt;
        const d = to.clone().sub(m.position), step = (16 + u.t * 26) * dt;
        spark(m.position, u.color, 1.5, 1.5, 0, 0.35);
        if (d.length() <= step + 0.4 || u.t > 3) { scene.remove(m); m.material.dispose(); shots.splice(i, 1); u.done(to); } else m.position.add(d.setLength(step));
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const m = rings[i], u = m.userData; u.t += dt * 2;
        m.scale.setScalar(0.3 + u.t * u.size); m.material.opacity = 1 - u.t;
        if (u.t >= 1) { scene.remove(m); m.material.dispose(); rings.splice(i, 1); }
      }
    },
  };
}

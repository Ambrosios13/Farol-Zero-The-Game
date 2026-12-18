// Farol Zero V2 – partículas: pool fixo, sem alocação por frame.
// Uso: fx.burst(x, z, colorKey, count) → explosão curta que expira sozinha.
import * as THREE from 'three';
import { CONFIG } from './config.js';

export function createFX({ scene, config = CONFIG }) {
  const MAX = config.perf.maxParticles;
  const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const materials = new Map();
  let enabled = true;

  function material(color) {
    if (!materials.has(color)) {
      materials.set(color, new THREE.MeshBasicMaterial({ color }));
    }
    return materials.get(color);
  }

  const pool = [];
  for (let i = 0; i < MAX; i++) {
    const mesh = new THREE.Mesh(geo, material(config.colors.crystal));
    mesh.visible = false;
    scene.add(mesh);
    pool.push({ mesh, alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
  }
  let cursor = 0;

  function burst(x, z, color, count = 8, speed = 4) {
    if (!enabled) return;
    const mat = material(color);
    let spawned = 0;
    for (let tries = 0; tries < MAX && spawned < count; tries++) {
      const p = pool[cursor];
      cursor = (cursor + 1) % MAX;
      if (p.alive) continue; // pool cheio: salta (nunca bloqueia o jogo)
      p.alive = true;
      spawned++;
      p.mesh.material = mat;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.5 + Math.random() * 0.8);
      p.x = x; p.y = 1; p.z = z;
      p.vx = Math.cos(a) * s;
      p.vz = Math.sin(a) * s;
      p.vy = 3 + Math.random() * 3;
      p.maxLife = p.life = 0.45 + Math.random() * 0.35;
      p.mesh.visible = true;
      const sc = 0.7 + Math.random() * 0.9;
      p.mesh.scale.setScalar(sc);
      p.mesh.position.set(p.x, p.y, p.z);
    }
  }

  function update(dt) {
    for (const p of pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 12 * dt; // gravidade
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08) { p.y = 0.08; p.vy = Math.abs(p.vy) * 0.4; } // quica no chão
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.y += 6 * dt;
    }
  }

  function setEnabled(on) {
    enabled = on;
    if (!on) reset();
  }

  function reset() {
    for (const p of pool) {
      p.alive = false;
      p.mesh.visible = false;
    }
  }

  return { burst, update, setEnabled, reset };
}
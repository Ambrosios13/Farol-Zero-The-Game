// Farol Zero V2 – drones: spawn contínuo nas bordas, 4 tipos, perseguição,
// separação e artilharia (shooter atira no jogador via onShoot).
// Pools de grupos por tipo: restart não aloca/desaloca meshes.
import * as THREE from 'three';
import { CONFIG } from './config.js';

const TYPE_KEYS = ['regular', 'fast', 'tank', 'shooter'];

export function createEnemies({ scene, config, fx = null, onKill = null, onShoot = null }) {
  const { separation, minPlayerDist, spawnTries, types, enemyProjectileCap } = config.enemies;
  void enemyProjectileCap; // usado pelo combat via config direta

  // --- recursos visuais compartilhados -----------------------------------
  const bodyGeo = new THREE.BoxGeometry(1.1, 0.7, 1.1);
  const eyeGeo = new THREE.BoxGeometry(0.5, 0.22, 0.2);
  const finGeo = new THREE.BoxGeometry(1.5, 0.12, 0.3);
  const rotorGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.08, 12);
  const armorGeo = new THREE.BoxGeometry(1.35, 0.35, 1.35); // tanque: placa extra
  const barrelGeo = new THREE.BoxGeometry(0.22, 0.22, 0.9); // shooter: canhão
  const rotorMat = new THREE.MeshLambertMaterial({
    color: 0x2b6f8f, transparent: true, opacity: 0.55,
  });
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0x141b26 });
  const bodyMats = {};
  for (const key of TYPE_KEYS) {
    const colorName = { regular: 'enemy', fast: 'enemyFast', tank: 'enemyTank', shooter: 'enemyShooter' }[key];
    bodyMats[key] = new THREE.MeshLambertMaterial({ color: config.colors[colorName] });
  }
  const finMats = {
    regular: new THREE.MeshLambertMaterial({ color: 0xcf3f2c }),
    fast: new THREE.MeshLambertMaterial({ color: 0xd98a1f }),
    tank: new THREE.MeshLambertMaterial({ color: 0x6a34c9 }),
    shooter: new THREE.MeshLambertMaterial({ color: 0xb02a6e }),
  };

  // --- pools --------------------------------------------------------------
  const pools = { regular: [], fast: [], tank: [], shooter: [] };
  const list = [];
  let timer = 0;
  let halfLimit = 10;

  function buildDrone(kind) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, bodyMats[kind]);
    body.position.y = 1.1;
    group.add(body);
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(0, 1.15, 0.55); // +Z encara o jogador
    group.add(eye);
    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, finMats[kind]);
      fin.position.set(sx * 0.9, 1.05, 0);
      group.add(fin);
    }
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.y = 1.55;
    group.add(rotor);
    let extra = null;
    if (kind === 'tank') {
      extra = new THREE.Mesh(armorGeo, bodyMats.tank);
      extra.position.y = 1.62;
      group.add(extra);
    } else if (kind === 'shooter') {
      extra = new THREE.Mesh(barrelGeo, eyeMat);
      extra.position.set(0, 1.1, 0.75); // canhão aponta para +Z (o jogador)
      group.add(extra);
    }
    scene.add(group);
    return { kind, group, rotor, extra };
  }

  function acquire(kind) {
    const pooled = pools[kind].pop();
    if (pooled) {
      pooled.group.visible = true;
      return pooled;
    }
    return buildDrone(kind);
  }

  function release(d) {
    d.group.visible = false;
    pools[d.kind].push(d);
  }

  function spawnAt(x, z, kind = 'regular') {
    const t = types[kind];
    const d = acquire(kind);
    d.x = THREE.MathUtils.clamp(x, -halfLimit, halfLimit);
    d.z = THREE.MathUtils.clamp(z, -halfLimit, halfLimit);
    d.hp = t.hp;
    d.maxHp = t.hp;
    d.speed = t.speed;
    d.radius = t.radius;
    d.damage = t.damage;
    d.shootTimer = t.shootInterval ? Math.random() * t.shootInterval * 0.5 : 0;
    d.alive = true;
    const s = t.scale;
    d.group.scale.setScalar(s);
    d.group.position.set(d.x, 0, d.z);
    d.group.rotation.y = 0;
    list.push(d);
    return d;
  }

  function pickKind(weights) {
    let total = 0;
    const keys = [];
    for (const [k, w] of Object.entries(weights)) {
      total += w;
      keys.push([k, w]);
    }
    let r = Math.random() * total;
    for (const [k, w] of keys) {
      r -= w;
      if (r <= 0) return k;
    }
    return keys[0][0];
  }

  function edgeCandidate() {
    const t = THREE.MathUtils.randFloat(-halfLimit, halfLimit);
    const side = Math.floor(Math.random() * 4);
    if (side === 0) return [-halfLimit, t];
    if (side === 1) return [halfLimit, t];
    if (side === 2) return [t, -halfLimit];
    return [t, halfLimit];
  }

  function trySpawn(levelCfg, target) {
    const sp = levelCfg.spawn;
    if (list.length >= sp.maxEnemies) return false; // teto: adia, sem fila
    for (let i = 0; i < spawnTries; i++) {
      const [x, z] = edgeCandidate();
      if (Math.hypot(x - target.x, z - target.z) < minPlayerDist) continue;
      spawnAt(x, z, pickKind(sp.weights));
      return true;
    }
    return false;
  }

  function damage(d, dmg) {
    if (!d || !d.alive) return;
    d.hp -= dmg;
    if (fx && d.hp > 0) fx.burst(d.x, d.z, config.colors.enemy, 3, 3);
    if (d.hp <= 0) {
      d.alive = false;
      d.group.visible = false;
      if (fx) {
        const color = {
          regular: config.colors.enemy, fast: config.colors.enemyFast,
          tank: config.colors.enemyTank, shooter: config.colors.enemyShooter,
        }[d.kind];
        fx.burst(d.x, d.z, color, 12, 5);
      }
      if (onKill) onKill(d.x, d.z, d);
    }
  }

  function sweep() {
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      if (d.alive) continue;
      release(d);
      list.splice(i, 1);
    }
  }

  function reset(size) {
    halfLimit = size / 2 - config.player.radius;
    for (const d of list) release(d);
    list.length = 0;
    timer = 0;
  }

  function update(dt, target, litCount, levelCfg) {
    const sp = levelCfg.spawn;
    // 1) spawn: intervalo encurta a cada farol aceso
    timer += dt;
    const interval = Math.max(0.3, sp.interval - litCount * sp.intervalStep);
    if (timer >= interval) {
      timer = 0;
      trySpawn(levelCfg, target);
    }
    const minDist = 0.7 * 2 + separation; // distância média entre drones
    // 2) perseguição direta + cadência de tiro do artilheiro
    for (const d of list) {
      if (!d.alive) continue;
      const dx = target.x - d.x;
      const dz = target.z - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1e-4) {
        d.x += (dx / dist) * d.speed * dt;
        d.z += (dz / dist) * d.speed * dt;
        d.group.rotation.y = Math.atan2(dx, dz);
      }
      const t = types[d.kind];
      if (t.shootInterval && onShoot) {
        d.shootTimer -= dt;
        if (d.shootTimer <= 0 && dist <= t.shootRange && dist > 0.5) {
          d.shootTimer = t.shootInterval;
          onShoot(d.x, d.z, dx / dist, dz / dist, t.projSpeed, t.projDamage, t.projLifetime);
        }
      }
    }
    // 3) separação por pares (O(n²), n ≤ 30 — barato)
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist >= minDist) continue;
        const ux = dist > 1e-4 ? dx / dist : 1;
        const uz = dist > 1e-4 ? dz / dist : 0;
        const push = (minDist - dist) / 2;
        a.x -= ux * push;
        a.z -= uz * push;
        b.x += ux * push;
        b.z += uz * push;
      }
    }
    // 4) limites + sincronia visual
    for (const d of list) {
      if (!d.alive) continue;
      d.x = THREE.MathUtils.clamp(d.x, -halfLimit, halfLimit);
      d.z = THREE.MathUtils.clamp(d.z, -halfLimit, halfLimit);
      d.group.position.x = d.x;
      d.group.position.z = d.z;
      d.rotor.rotation.y += 4 * dt;
    }
  }

  return { list, update, damage, sweep, reset, spawnAt };
}
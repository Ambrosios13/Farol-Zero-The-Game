// Farol Zero V2 – combate: tiro automático do jogador + projéteis inimigos.
// Otimização: TODOS os projéteis (dos dois lados) vivem num pool fixo —
// zero alocação por frame, contagem sempre sob os tetos de config.
import * as THREE from 'three';
import { CONFIG } from './config.js';

const BULLET_RADIUS = 0.3;
const BULLET_Y = 1.2;

export function createCombat({ scene, config, enemies, fx = null }) {
  const {
    fireInterval, range, projectileSpeed, projectileDamage, projectileLifetime,
  } = config.combat;
  const playerCap = config.perf.maxProjectiles;
  const enemyCap = config.enemies.enemyProjectileCap;

  const bulletGeo = new THREE.BoxGeometry(0.32, 0.32, 0.62);
  const bulletMat = new THREE.MeshLambertMaterial({
    color: config.colors.projectile, emissive: 0x0a4a55,
  });
  const enemyBulletGeo = new THREE.BoxGeometry(0.3, 0.3, 0.5);
  const enemyBulletMat = new THREE.MeshBasicMaterial({ color: config.colors.enemyProjectile });

  function makePool(cap, geo, mat) {
    const pool = [];
    for (let i = 0; i < cap; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      pool.push({ mesh, alive: false, x: 0, z: 0, dx: 0, dz: 0, life: 0, damage: 0, hostile: false });
    }
    return { pool, cursor: 0 };
  }
  const playerPool = makePool(playerCap, bulletGeo, bulletMat);
  const enemyPool = makePool(enemyCap, enemyBulletGeo, enemyBulletMat);
  let fireTimer = 0;

  function takeFrom(p) {
    for (let i = 0; i < p.pool.length; i++) {
      const idx = (p.cursor + i) % p.pool.length;
      const b = p.pool[idx];
      if (!b.alive) {
        p.cursor = (idx + 1) % p.pool.length;
        b.alive = true;
        b.mesh.visible = true;
        return b;
      }
    }
    return null; // pool cheio: descarta o tiro (nunca bloqueia)
  }

  function nearestInRange(x, z, r) {
    let best = null;
    let bestD2 = Infinity;
    for (const e of enemies.list) {
      if (!e.alive) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      const d2 = dx * dx + dz * dz;
      const rr = r + e.radius;
      if (d2 <= rr * rr && d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  // Tiro do artilheiro inimigo — chamado pelo módulo de inimigos.
  function spawnEnemyShot(x, z, ux, uz, speed, damage, lifetime) {
    const b = takeFrom(enemyPool);
    if (!b) return;
    b.hostile = true;
    b.x = x + ux * 0.9;
    b.z = z + uz * 0.9;
    b.dx = ux;
    b.dz = uz;
    b.speed = speed;
    b.damage = damage;
    b.life = lifetime;
    b.mesh.material = enemyBulletMat;
    b.mesh.position.set(b.x, BULLET_Y, b.z);
    b.mesh.rotation.y = Math.atan2(ux, uz);
    if (fx) fx.burst(b.x, b.z, config.colors.enemyProjectile, 2, 2);
  }

  function update(dt, { player, onPlayerHit, fireRateMul = 1, damageMul = 1, bounds }) {
    // --- tiro automático: inimigo mais próximo dentro do alcance ----------
    fireTimer -= dt;
    if (fireTimer > 0 && player.hp <= 0) fireTimer = 0;
    if (fireTimer <= 0 && player.hp > 0) {
      const p = player.position;
      const target = nearestInRange(p.x, p.z, range);
      if (target) {
        const dx = target.x - p.x;
        const dz = target.z - p.z;
        const len = Math.hypot(dx, dz);
        const ux = len > 1e-6 ? dx / len : 0;
        const uz = len > 1e-6 ? dz / len : 1;
        const b = takeFrom(playerPool);
        if (b) {
          b.hostile = false;
          b.x = p.x + ux * player.radius;
          b.z = p.z + uz * player.radius;
          b.dx = ux;
          b.dz = uz;
          b.speed = projectileSpeed;
          b.damage = projectileDamage * damageMul;
          b.life = projectileLifetime;
          b.mesh.material = bulletMat;
          b.mesh.position.set(b.x, BULLET_Y, b.z);
          b.mesh.rotation.y = Math.atan2(ux, uz);
        }
        fireTimer = fireInterval / fireRateMul;
      }
    }

    // --- projéteis do jogador ----------------------------------------------
    stepPool(playerPool, dt, bounds, (b) => {
      let hit = null;
      for (const e of enemies.list) {
        if (!e.alive) continue;
        const rr = e.radius + BULLET_RADIUS;
        const dx = e.x - b.x;
        const dz = e.z - b.z;
        if (dx * dx + dz * dz <= rr * rr) { hit = e; break; }
      }
      if (hit) {
        enemies.damage(hit, b.damage);
        return true; // consome o projétil
      }
      return false;
    });

    // --- projéteis inimigos: colidem com o jogador (1 por frame) -----------
    if (onPlayerHit && player.hp > 0) {
      const p = player.position;
      let struck = false;
      stepPool(enemyPool, dt, bounds, (b) => {
        if (struck) return false;
        const rr = player.radius + BULLET_RADIUS;
        const dx = p.x - b.x;
        const dz = p.z - b.z;
        if (dx * dx + dz * dz <= rr * rr) {
          struck = true;
          onPlayerHit(b.damage);
          return true;
        }
        return false;
      });
    } else {
      stepPool(enemyPool, dt, bounds, () => false);
    }
  }

  function stepPool(pool, dt, bounds, onHit) {
    for (const b of pool.pool) {
      if (!b.alive) continue;
      b.life -= dt;
      b.x += b.dx * b.speed * dt;
      b.z += b.dz * b.speed * dt;
      const out = bounds
        && (Math.abs(b.x) > bounds || Math.abs(b.z) > bounds);
      if (b.life <= 0 || out) {
        b.alive = false;
        b.mesh.visible = false;
        continue;
      }
      if (onHit(b)) {
        b.alive = false;
        b.mesh.visible = false;
      } else {
        b.mesh.position.x = b.x;
        b.mesh.position.z = b.z;
      }
    }
  }

  function reset(size) {
    for (const b of playerPool.pool) { b.alive = false; b.mesh.visible = false; }
    for (const b of enemyPool.pool) { b.alive = false; b.mesh.visible = false; }
    fireTimer = 0;
    void size;
  }

  return {
    get liveProjectiles() {
      return playerPool.pool.filter((b) => b.alive).length
        + enemyPool.pool.filter((b) => b.alive).length;
    },
    update,
    reset,
    spawnEnemyShot,
  };
}
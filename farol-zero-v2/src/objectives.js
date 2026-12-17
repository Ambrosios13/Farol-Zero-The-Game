// Farol Zero V2 – objetivo por setor: cristais soltos + faróis.
// Regras herdadas da V1 (testadas): coleta por proximidade, drop no ponto de
// abate com teto de soltos, canal de 2 s na área com saldo ≥ custo, 1 farol
// progredindo por frame, custo cobrado 1× só na conclusão, vitória 1×.
// Novos na V2: conjuntos de faróis/tamanho por setor, ímã (raio de coleta
// multiplicável) e animação dos faróis acesos.
import * as THREE from 'three';
import { CONFIG } from './config.js';

// Pontos base dos cristais iniciais; escalados pelo tamanho da arena.
const START_SPOTS = [
  [0, 5], [-9, 3], [9, -3], [-13, -9], [13, -9], [5, 11],
];

export function createObjectives({ scene, config, fx = null }) {
  const res = config.resources;
  const colors = config.colors;

  const loose = [];
  let litCount = 0;
  let won = false;
  let animT = 0;
  let levelCfg = null;
  let beaconGroup = null;
  let beacons = [];

  const crystalGeo = new THREE.OctahedronGeometry(res.crystalRadius + 0.12);
  const crystalMat = new THREE.MeshLambertMaterial({
    color: colors.crystal, emissive: 0x0a4a55,
  });
  const baseGeo = new THREE.CylinderGeometry(1.1, 1.3, 0.5, 8);
  const baseMat = new THREE.MeshLambertMaterial({ color: colors.beaconOff });
  const columnGeo = new THREE.CylinderGeometry(0.5, 0.7, 3.2, 8);
  const columnMat = new THREE.MeshLambertMaterial({ color: colors.beaconOff });
  const coreGeo = new THREE.BoxGeometry(0.5, 1.2, 0.5);
  const coreLitMat = new THREE.MeshLambertMaterial({
    color: colors.beaconLit, emissive: 0x7a5a10,
  });
  const coreOffMat = new THREE.MeshLambertMaterial({ color: colors.beaconOff });
  const ringLitMat = new THREE.MeshBasicMaterial({
    color: colors.beaconLit, side: THREE.DoubleSide, transparent: true, opacity: 0.6,
  });
  const ringOffMat = new THREE.MeshBasicMaterial({
    color: colors.beaconOff, side: THREE.DoubleSide, transparent: true, opacity: 0.25,
  });

  let halfLimit = 10;

  function spawnCrystal(x, z) {
    const mesh = new THREE.Mesh(crystalGeo, crystalMat);
    const c = {
      x: THREE.MathUtils.clamp(x, -halfLimit, halfLimit),
      z: THREE.MathUtils.clamp(z, -halfLimit, halfLimit),
      mesh,
    };
    mesh.position.set(c.x, 0.5, c.z);
    scene.add(mesh);
    loose.push(c);
    return c;
  }

  function buildBeacons(cfg) {
    beaconGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(cfg.radius - 0.15, cfg.radius, 32);
    for (const [sx, sz] of cfg.spots) {
      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.set(sx, 0.25, sz);
      const column = new THREE.Mesh(columnGeo, columnMat);
      column.position.set(sx, 1.6, sz);
      const core = new THREE.Mesh(coreGeo, coreOffMat);
      core.position.set(sx, 3.6, sz);
      const ring = new THREE.Mesh(ringGeo, ringOffMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sx, 0.06, sz);
      beaconGroup.add(base, column, core, ring);
      beacons.push({ x: sx, z: sz, progress: 0, lit: false, core, ring });
    }
    scene.add(beaconGroup);
  }

  function disposeBeacons() {
    if (!beaconGroup) return;
    beaconGroup.traverse((obj) => {
      // Geometria do anel é por-setor; o resto é compartilhado.
      if (obj.geometry && obj.geometry.type === 'RingGeometry') obj.geometry.dispose();
    });
    scene.remove(beaconGroup);
    beaconGroup = null;
  }

  // Chamado no início de cada setor: restaura cristais e constrói faróis.
  function reset(size, level) {
    for (const c of loose) scene.remove(c.mesh);
    loose.length = 0;
    disposeBeacons();
    beacons.length = 0; // mantém a referência devolvida na API válida
    litCount = 0;
    won = false;
    animT = 0;
    levelCfg = level;
    halfLimit = size / 2 - res.crystalRadius;
    const scale = size / config.levels[0].arena.size;
    for (let i = 0; i < level.startCrystals; i++) {
      const [sx, sz] = START_SPOTS[i % START_SPOTS.length];
      spawnCrystal(sx * scale, sz * scale);
    }
    buildBeacons(level.beacons);
  }

  function dropCrystal(x, z, n = res.dropPerKill) {
    for (let i = 0; i < n; i++) {
      if (loose.length >= res.maxLoose) break;
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 1.2;
      spawnCrystal(x + Math.cos(a) * r, z + Math.sin(a) * r);
    }
  }

  // bank: { get(), add(n), spend(n) }; onCollect(cb) notifica a partida;
  // onWin dispara 1× quando todos os faróis do setor acendem.
  function update(dt, playerPos, bank, onWin, magnetMul = 1, onCollect = null) {
    if (won || !levelCfg) return;
    const bc = levelCfg.beacons;
    animT += dt;

    // 1) coleta automática por proximidade (ímã amplia o raio)
    const collectR = res.collectRadius * magnetMul;
    for (let i = loose.length - 1; i >= 0; i--) {
      const c = loose[i];
      const dx = playerPos.x - c.x;
      const dz = playerPos.z - c.z;
      if (dx * dx + dz * dz <= collectR * collectR) {
        scene.remove(c.mesh);
        loose.splice(i, 1);
        bank.add(1);
        if (fx) fx.burst(c.x, c.z, colors.crystal, 4, 3);
        if (onCollect) onCollect();
      }
    }

    // 2) canalização: exatamente 1 farol progredindo por frame (o mais próximo)
    if (bank.get() >= bc.cost) {
      let target = null;
      let targetD2 = Infinity;
      for (const b of beacons) {
        if (b.lit) continue;
        const dx = playerPos.x - b.x;
        const dz = playerPos.z - b.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > bc.radius * bc.radius) {
          b.progress = 0;
          continue;
        }
        if (d2 < targetD2) {
          targetD2 = d2;
          target = b;
        }
      }
      if (target) target.progress += dt;
    } else {
      for (const b of beacons) if (!b.lit && b.progress > 0) b.progress = 0;
    }

    // 3) conclusão: custo cobrado EXATAMENTE uma vez
    for (const b of beacons) {
      if (b.lit || b.progress < bc.channelTime) continue;
      b.lit = true;
      b.progress = 0;
      litCount++;
      bank.spend(bc.cost);
      b.core.material = coreLitMat;
      b.ring.material = ringLitMat;
      b.ring.scale.setScalar(1);
      if (fx) fx.burst(b.x, b.z, colors.beaconLit, 16, 6);
      if (litCount >= bc.count) {
        won = true;
        if (onWin) onWin();
      }
    }

    // 4) visuais: cristais giram/flutuam, anel cresce com o progresso,
    //    farol aceso pulsa (convite visual de setor concluído).
    for (const c of loose) {
      c.mesh.rotation.y += 1.5 * dt;
      c.mesh.position.y = 0.5 + Math.sin(animT * 3 + c.x) * 0.08;
    }
    for (const b of beacons) {
      if (b.lit) {
        const pulse = 1 + Math.sin(animT * 4) * 0.08;
        b.ring.scale.setScalar(pulse);
        continue;
      }
      const r = Math.min(1, b.progress / bc.channelTime);
      b.ring.scale.setScalar(0.5 + 0.5 * r);
    }
  }

  return {
    loose,
    beacons,
    get litCount() { return litCount; },
    get won() { return won; },
    get totalBeacons() { return levelCfg ? levelCfg.beacons.count : 0; },
    progressOf(x, z) {
      const b = beacons.find((bb) => bb.x === x && bb.z === z);
      return b ? b.progress : 0;
    },
    dropCrystal,
    reset,
    update,
  };
}
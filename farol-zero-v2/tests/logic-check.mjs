// Farol Zero V2 — checagens de lógica headless: `node tests/logic-check.mjs`.
// Cobre: framing da câmera, upgrades puros, faróis/cristais, inimigos e combate.
// Executa sem navegador usando uma cena fake; a cena Three é real (node_modules).
import assert from 'node:assert/strict';
import {
  CONFIG, PROJECTED_HEIGHT, computeOrthoBounds,
} from '../src/config.js';
import { freshBonuses, rollChoices, applyChoice, UPGRADES } from '../src/upgrades.js';
import { createObjectives } from '../src/objectives.js';
import { createEnemies } from '../src/enemies.js';
import { createCombat } from '../src/combat.js';
import { createFX } from '../src/fx.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}
const fakeScene = { add() {}, remove() {} };
const zero = { x: 0, z: 0 };

// --- Framing da câmera -------------------------------------------------------
check('framing cobre a arena em 16:9 retrato e paisagem', () => {
  const { wallHeight } = CONFIG.arena;
  const m = CONFIG.camera.margin;
  for (const [aspect, size] of [[0.5, 40], [0.75, 36], [1, 38], [16 / 9, 40], [2.4, 40]]) {
    const { width, height } = computeOrthoBounds(aspect, size, CONFIG);
    const needW = size * m;
    const needH = (size + wallHeight * 2) * m * PROJECTED_HEIGHT;
    assert.ok(width >= needW - 0.01, `largura p/ aspect ${aspect}: ${width} < ${needW}`);
    assert.ok(height >= needH - 0.01, `altura p/ aspect ${aspect}: ${height} < ${needH}`);
  }
});

// --- Upgrades ----------------------------------------------------------------
check('sorteia 3 escolhas distintas das 6 disponíveis', () => {
  assert.equal(UPGRADES.length, 6);
  for (let seed = 1; seed <= 50; seed += 1) {
    let s = (seed * 2654435761) >>> 0 || 12345;
    const rng = () => { // xorshift determinístico
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    const picks = rollChoices(rng, 3);
    assert.equal(picks.length, 3);
    assert.equal(new Set(picks.map((c) => c.id)).size, 3);
  }
});

check('aplicar melhoria altera o estado certo', () => {
  let b = freshBonuses();
  assert.equal(applyChoice(b, UPGRADES.find((u) => u.id === 'cadence')), 0);
  assert.equal(b.fireRateMul, 1.25);
  assert.equal(applyChoice(b, UPGRADES.find((u) => u.id === 'plating')), 25);
  assert.equal(b.maxHpBonus, 25);
  assert.equal(applyChoice(b, UPGRADES.find((u) => u.id === 'repair')), 40);
  b = freshBonuses();
  assert.equal(applyChoice(b, UPGRADES.find((u) => u.id === 'warheads')), 0);
  assert.ok(Math.abs(b.damageMul - 1.3) < 1e-9);
});

// --- Faróis e cristais --------------------------------------------------------
const level1 = CONFIG.levels[0];

check('setor 1: 3 faróis e 6 cristais iniciais', () => {
  const obj = createObjectives({ scene: fakeScene, config: CONFIG });
  obj.reset(level1.arena.size, level1);
  assert.equal(obj.totalBeacons, 3);
  assert.equal(obj.loose.length, level1.startCrystals);
});

check('canalizar exige saldo, cobra uma vez e acende o farol', () => {
  const obj = createObjectives({ scene: fakeScene, config: CONFIG });
  obj.reset(level1.arena.size, level1);
  let banked = 0;
  const bank = { get: () => banked, add: (n) => { banked += n; }, spend: (n) => { banked -= n; return banked >= 0; } };
  const b = obj.beacons[0];
  // Sem saldo: progresso não avança.
  for (let i = 0; i < 10; i += 1) obj.update(0.1, zero, bank, () => {}, 1);
  assert.equal(obj.litCount, 0);
  // Com saldo: fica junto do farol por 2,1 s → acende e cobra o custo uma vez.
  banked = 50;
  const pos = { x: b.x, z: b.z };
  for (let i = 0; i < 21; i += 1) obj.update(0.1, pos, bank, () => {}, 1);
  assert.equal(obj.litCount, 1);
  assert.equal(b.lit, true);
  assert.equal(banked, 50 - level1.beacons.cost);
  // Sobra de tempo junto do farol já aceso não cobra de novo.
  const after = banked;
  for (let i = 0; i < 10; i += 1) obj.update(0.1, pos, bank, () => {}, 1);
  assert.equal(banked, after);
});

check('acender todos dispara onWin uma única vez', () => {
  const obj = createObjectives({ scene: fakeScene, config: CONFIG });
  obj.reset(level1.arena.size, level1);
  let wins = 0;
  const bank = { get: () => 999, add() {}, spend() {} };
  for (const b of obj.beacons) {
    const pos = { x: b.x, z: b.z };
    for (let i = 0; i < 21; i += 1) obj.update(0.1, pos, bank, () => { wins += 1; }, 1);
  }
  assert.equal(obj.litCount, 3);
  assert.equal(obj.won, true);
  assert.equal(wins, 1);
});

check('cristal no chão é coletado por proximidade (com ímã)', () => {
  const obj = createObjectives({ scene: fakeScene, config: CONFIG });
  obj.reset(level1.arena.size, level1);
  let collected = 0;
  const bank = { get: () => 0, add: (n) => { collected += n; }, spend: () => true };
  obj.loose.splice(0); // isola o teste: só interessa o drop abaixo
  obj.dropCrystal(1.5, 0.5); // 5 cristais a ≤ 1,6 de (1,5;0,5): norma ≤ 3,2 < raio 3,9
  for (let i = 0; i < 5; i += 1) obj.update(0.1, zero, bank, () => {}, 3); // ímã ×3 → raio 3,9
  assert.equal(obj.loose.length, 0);
  assert.equal(collected, CONFIG.resources.dropPerKill);
});

// --- Inimigos e combate -------------------------------------------------------
function makeRig() {
  const fx = createFX({ scene: fakeScene, config: CONFIG });
  let kills = 0;
  const enemies = createEnemies({
    scene: fakeScene,
    config: CONFIG,
    fx,
    onKill: () => { kills += 1; },
    onShoot: (x, z, ux, uz, speed, damage, lifetime) => {
      combat.spawnEnemyShot(x, z, ux, uz, speed, damage, lifetime);
    },
  });
  const combat = createCombat({ scene: fakeScene, config: CONFIG, enemies, fx });
  return { fx, enemies, combat, getKills: () => kills };
}

check('população respeita o teto e spawn fora do player', () => {
  const { enemies } = makeRig();
  const level = CONFIG.levels[0];
  enemies.reset(level.arena.size);
  // Um spawn isolado (intervalo 2,2 s): a posição de NASCIMENTO respeita minPlayerDist.
  enemies.update(2.3, zero, 0, level);
  assert.equal(enemies.list.length, 1);
  for (const e of enemies.list) {
    const d = Math.hypot(e.x, e.z);
    assert.ok(d >= CONFIG.enemies.minPlayerDist - 0.01, `spawn muito perto: ${d}`);
  }
  // Depois de longtemps, o teto é respeitado (drones já perseguidos podem chegar perto).
  for (let i = 0; i < 400; i += 1) enemies.update(0.05, zero, 0, level);
  assert.ok(enemies.list.length <= level.spawn.maxEnemies);
  assert.ok(enemies.list.length > 1, 'deve continuar spawnando');
});

check('dano mata exatamente uma vez e onKill dispara uma vez', () => {
  const rig = makeRig();
  const level = CONFIG.levels[0];
  rig.enemies.reset(level.arena.size);
  const e = rig.enemies.spawnAt(6, 6, 'regular'); // hp 2
  rig.enemies.damage(e, 1); // sobra 1
  assert.equal(e.alive, true);
  rig.enemies.damage(e, 99);
  assert.equal(e.alive, false);
  rig.enemies.damage(e, 99); // já morto: não conta de novo
  assert.equal(rig.getKills(), 1);
});

check('combate: canhão automático mata drone; artilheiro atira e fere player', () => {
  const rig = makeRig();
  const level = CONFIG.levels[0];
  rig.enemies.reset(level.arena.size);
  rig.enemies.spawnAt(8, 0, 'regular'); // ao alcance 10 do player em (0,0)
  const target = { position: zero, radius: 0.8, hp: 100 };
  let hits = 0;
  const params = {
    player: target,
    onPlayerHit: () => { hits += 1; },
    fireRateMul: 1,
    damageMul: 1,
    bounds: 18,
  };
  // 3 s de jogo: o drone em 8 unidades deve levar pelo menos 2 salva.
  for (let i = 0; i < 60; i += 1) {
    rig.combat.update(0.05, params);
    rig.enemies.update(0.05, zero, 0, level);
  }
  assert.ok(rig.getKills() >= 1, `esperava ao menos 1 abate, tive ${rig.getKills()}`);

  // Artilheiro: spawna projéteis inimigos que acertam o player parado.
  rig.enemies.reset(level.arena.size);
  rig.enemies.spawnAt(6, 0, 'shooter');
  hits = 0;
  let sawShot = false;
  for (let i = 0; i < 80; i += 1) {
    rig.combat.update(0.05, params);
    rig.enemies.update(0.05, zero, 0, level);
    if (rig.combat.liveProjectiles > 0) sawShot = true;
  }
  assert.ok(sawShot, 'artilheiro deveria disparar em 4 s');
  assert.ok(hits > 0, 'projétil inimigo deveria acertar o player parado');
});

check('tipos de inimigo têm estatísticas distintas', () => {
  const t = CONFIG.enemies.types;
  assert.ok(t.fast.speed > t.regular.speed);
  assert.ok(t.tank.hp > t.regular.hp && t.tank.speed < t.regular.speed);
  assert.ok(t.shooter.shootRange === 9 && t.shooter.hp > t.regular.hp);
});

console.log(`\nFarol Zero V2: ${passed} grupo(s) de checagem passaram.`);
// Farol Zero V2 – entry point: um loop único, uma máquina de estados.
// Estados: menu | playing | paused | upgrading | won | lost
// Campanha: 5 setores; vida persiste entre setores; melhorias entre fases.
import { CONFIG } from './config.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createEnemies } from './enemies.js';
import { createCombat } from './combat.js';
import { createObjectives } from './objectives.js';
import { createFX } from './fx.js';
import { createUI } from './ui.js';
import { freshBonuses, rollChoices, applyChoice } from './upgrades.js';

const canvas = document.getElementById('game-canvas');
const win = window; // atalho local

const world = createWorld({ canvas });
const input = createInput({
  baseEl: document.getElementById('joystick'),
  knobEl: document.getElementById('joystick-knob'),
});
const fx = createFX({ scene: world.scene });
const player = createPlayer({ scene: world.scene });
const objectives = createObjectives({ scene: world.scene, config: CONFIG, fx });
let kills = 0;
const enemies = createEnemies({
  scene: world.scene,
  config: CONFIG,
  fx,
  onKill: (x, z) => { kills += 1; objectives.dropCrystal(x, z); },
  onShoot: (x, z, ux, uz, speed, damage, lifetime) =>
    combat.spawnEnemyShot(x, z, ux, uz, speed, damage, lifetime),
});
const combat = createCombat({ scene: world.scene, config: CONFIG, enemies, fx });

// --- Estado da campanha ----------------------------------------------------
let state = 'menu';
let levelIndex = 0;
let levelCfg = CONFIG.levels[0];
let simTime = 0;          // tempo total da campanha (congela fora de 'playing')
let hp = CONFIG.player.hp;
let crystals = 0;         // saldo de cristais (resetado a cada setor)
let invuln = 0;
let bonuses = freshBonuses();
let lowQuality = false;

function maxHp() { return CONFIG.player.hp + bonuses.maxHpBonus; }

// Ponte para combat: vida real da partida + posição do player.
const combatPlayer = {
  position: player.position,
  radius: player.radius,
  get hp() { return hp; },
};

const bank = {
  get: () => crystals,
  add: (n) => { crystals += n; },
  spend: (n) => { crystals = Math.max(0, crystals - n); },
};

function damage(dmg) {
  if (invuln > 0 || hp <= 0) return;
  hp = Math.max(0, hp - dmg);
  invuln = CONFIG.combat.invulnTime;
  ui.flashDamage();
  fx.burst(player.position.x, player.position.z, 0xff5555, 6, 4);
}

function setState(next) {
  state = next;
  if (state !== 'playing') input.reset();
  ui.show(state);
}

// --- Progressão -------------------------------------------------------------
function startLevel(index, { freshRun = false } = {}) {
  levelIndex = index;
  levelCfg = CONFIG.levels[index];
  const size = levelCfg.arena.size;
  if (freshRun) {
    hp = maxHp();
    bonuses = freshBonuses();
    kills = 0;
    simTime = 0;
  } else {
    hp = Math.min(maxHp(), hp + CONFIG.progression.levelClearHeal);
  }
  crystals = 0;
  invuln = 0;
  world.setLevel(levelCfg);
  player.reset(size);
  enemies.reset(size);
  combat.reset(size);
  objectives.reset(size, levelCfg);
  fx.reset();
  setState('playing');
}

function readBest() {
  try {
    const raw = win.localStorage.getItem(CONFIG.progression.bestTimeKey);
    return raw ? Number(raw) : null;
  } catch { return null; } // recorde é opcional: falha não interrompe o jogo
}

function saveBest(seconds) {
  try {
    const best = readBest();
    if (best === null || seconds < best) {
      win.localStorage.setItem(CONFIG.progression.bestTimeKey, String(Math.round(seconds * 10) / 10));
      return true;
    }
  } catch { /* ignora */ }
  return false;
}

function onLevelCleared() {
  if (state !== 'playing') return;
  const isFinal = levelIndex >= CONFIG.levels.length - 1;
  if (isFinal) {
    const newRecord = saveBest(simTime);
    ui.setOverlay('Vitória! Ilha reativada.', [
      `Tempo: ${formatTime(simTime)}${newRecord ? '  —  NOVO RECORDE!' : ''}`,
      `Eliminações: ${kills}`,
      readBest() !== null ? `Melhor tempo: ${formatTime(readBest())}` : '',
    ].filter(Boolean));
    setState('won');
    return;
  }
  // Entre setores: pausa e oferece 3 melhorias (escolha 1).
  setState('upgrading');
  ui.setUpgrade(`Setor ${levelIndex + 1} concluído! Escolhe uma melhoria:`, rollChoices(), (choice) => {
    const heal = applyChoice(bonuses, choice);
    if (heal) hp = Math.min(maxHp(), hp + heal);
    startLevel(levelIndex + 1);
  });
}

function restartRun() { startLevel(0, { freshRun: true }); }

const ui = createUI({
  onStart: restartRun,
  onResume: () => { if (state === 'paused') setState('playing'); },
  onRestart: restartRun,
  onTogglePause: () => {
    if (state === 'playing') setState('paused');
    else if (state === 'paused') setState('playing');
  },
  onToggleQuality: () => {
    lowQuality = !lowQuality;
    world.setQuality(lowQuality);
    fx.setEnabled(!lowQuality);
    ui.setQualityLabel(lowQuality);
  },
});

// formatTime local para os overlays (mesma formatação do HUD).
function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Debug (mesma convenção da V1):
win.farolDebug = {
  win: () => { if (state === 'playing') onLevelCleared(); },
  lose: () => { if (state === 'playing') { hp = 0; setState('lost'); } },
  level: (i) => { if (state === 'playing') startLevel(Math.min(i, CONFIG.levels.length - 1)); },
};

// Perder foco pausa e limpa comandos; retomar só via UI.
win.addEventListener('blur', () => { if (state === 'playing') setState('paused'); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') setState('paused');
});

function bestLabel() {
  const best = readBest();
  return best !== null ? `Recorde: ${formatTime(best)}` : 'Sem recorde ainda — acenda os 5 setores!';
}

ui.setMenuBest(bestLabel());
ui.setQualityLabel(lowQuality);

// --- Loop único --------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, CONFIG.perf.maxDt);
  last = now;

  if (state === 'playing') {
    simTime += dt;
    const v = input.getVector();
    player.update(dt, v, CONFIG.player.speed * bonuses.speedMul, invuln > 0);
    objectives.update(
      dt,
      player.position,
      bank,
      onLevelCleared,
      bonuses.magnetMul,
    );
    if (hp > 0) {
      invuln -= dt;
      enemies.update(dt, player.position, objectives.litCount, levelCfg);
      combat.update(dt, {
        player: combatPlayer,
        onPlayerHit: (dmg) => damage(dmg),
        fireRateMul: bonuses.fireRateMul,
        damageMul: bonuses.damageMul,
        bounds: levelCfg.arena.size / 2,
      });
      enemies.sweep();
      // Dano por contato: no máximo 1 fonte por frame, respeitando invuln.
      if (invuln <= 0) {
        const p = player.position;
        for (const e of enemies.list) {
          if (!e.alive) continue;
          const rr = e.radius + player.radius;
          const dx = e.x - p.x;
          const dz = e.z - p.z;
          if (dx * dx + dz * dz <= rr * rr) {
            damage(e.damage);
            break;
          }
        }
      }
    }
    if (hp <= 0 && state === 'playing') {
      ui.setOverlay('Derrota', [
        `Sobreviveste até ${formatTime(simTime)} no ${levelCfg.name}.`,
        `Eliminações: ${kills}`,
      ]);
      setState('lost');
    }
  }

  fx.update(dt);
  ui.setHud({
    hp,
    maxHp: maxHp(),
    crystals,
    time: simTime,
    beacons: objectives.litCount,
    totalBeacons: objectives.totalBeacons || 3,
    kills,
    level: levelCfg.name,
  });
  world.update(dt);
  world.renderer.render(world.scene, world.camera);
  requestAnimationFrame(frame);
}

// Primeiro quadro: pinta o menu. A arena do setor 1 já é construída no start.
world.setLevel(levelCfg);
ui.show(state);
requestAnimationFrame(frame);
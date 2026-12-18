// Farol Zero V2 – fonte única de números de balanceamento.
// Tudo que define dificuldade, economia e progression vive aqui.
export const THREE_VERSION = '0.186.0';

export const CONFIG = {
  arena: { wallHeight: 0.8 },

  player: {
    hp: 100,
    speed: 6,          // unidades/s
    radius: 0.8,
    spawn: [0, 4],     // posição inicial (x, z)
  },

  combat: {
    fireInterval: 0.6,     // s entre disparos do robô (base; melhorias multiplicam)
    range: 10,             // alcance do tiro automático
    projectileSpeed: 18,   // unidades/s
    projectileDamage: 1,
    projectileLifetime: 1, // expira após 1 s ou 1 alvo
    invulnTime: 0.8,       // invulnerabilidade global após dano
  },

  // Tipos de inimigo. Silhueta + cor distintos por tipo (legibilidade).
  enemies: {
    separation: 0.6,     // distância mínima entre drones antes de se empurrar
    minPlayerDist: 6,    // nunca surgir mais perto do jogador que isso
    spawnTries: 8,       // pontos de borda candidatos por tentativa de spawn
    types: {
      regular: { hp: 2, speed: 3.2, radius: 0.7, damage: 10, scale: 1.0 },
      fast:    { hp: 1, speed: 4.5, radius: 0.6, damage: 12, scale: 0.85 },
      tank:    { hp: 8, speed: 1.9, radius: 1.05, damage: 20, scale: 1.45 },
      shooter: {
        hp: 3, speed: 2.6, radius: 0.75, damage: 8, scale: 1.05,
        shootInterval: 2.4, // s entre tiros do artilheiro
        shootRange: 9,      // só atira a esta distância ou menos
        projSpeed: 8,
        projDamage: 8,
        projLifetime: 3,
      },
    },
    enemyProjectileCap: 30, // projéteis inimigos simultâneos
  },

  resources: {
    maxLoose: 30,        // limite de cristais soltos no campo
    crystalRadius: 0.35,
    collectRadius: 1.3,  // raio base de coleta (melhoria "ímã" multiplica)
    dropPerKill: 5,      // cristais soltos por drone abatido
  },

  // Progressão da campanha. Cada setor: arena, faróis, pressão e mix de inimigos.
  // weights: peso relativo de cada tipo no sorteio de spawn.
  progression: {
    levelClearHeal: 20, // vida restaurada ao concluir um setor (não passa do máx)
    bestTimeKey: 'farolzero2.bestTime',
  },

  levels: [
    {
      name: 'Setor 1 · Despertar',
      arena: { size: 36 },
      beacons: {
        count: 3, cost: 8, channelTime: 2, radius: 3,
        spots: [[-15, 2], [15, 2], [0, -13]],
      },
      spawn: { interval: 2.2, intervalStep: 0.3, maxEnemies: 18, weights: { regular: 1 } },
      startCrystals: 6,
    },
    {
      name: 'Setor 2 · Enxame',
      arena: { size: 36 },
      beacons: {
        count: 3, cost: 10, channelTime: 2, radius: 3,
        spots: [[-13, -12], [13, -12], [0, 13]],
      },
      spawn: { interval: 2.0, intervalStep: 0.3, maxEnemies: 22, weights: { regular: 1, fast: 0.6 } },
      startCrystals: 6,
    },
    {
      name: 'Setor 3 · Artilharia',
      arena: { size: 38 },
      beacons: {
        count: 3, cost: 12, channelTime: 2, radius: 3,
        spots: [[-16, -2], [16, -2], [0, 14]],
      },
      spawn: { interval: 1.8, intervalStep: 0.3, maxEnemies: 24, weights: { regular: 1, fast: 0.6, tank: 0.35, shooter: 0.3 } },
      startCrystals: 6,
    },
    {
      name: 'Setor 4 · Cerco',
      arena: { size: 40 },
      beacons: {
        count: 4, cost: 14, channelTime: 2, radius: 3,
        spots: [[-14, -13], [14, -13], [-14, 13], [14, 13]],
      },
      spawn: { interval: 1.6, intervalStep: 0.3, maxEnemies: 26, weights: { regular: 1, fast: 0.8, tank: 0.4, shooter: 0.4 } },
      startCrystals: 6,
    },
    {
      name: 'Setor 5 · Núcleo',
      arena: { size: 40 },
      beacons: {
        count: 4, cost: 16, channelTime: 2, radius: 3,
        spots: [[0, -15], [0, 15], [-15, 0], [15, 0]],
      },
      spawn: { interval: 1.4, intervalStep: 0.25, maxEnemies: 30, weights: { regular: 1, fast: 1, tank: 0.5, shooter: 0.5 } },
      startCrystals: 6,
    },
  ],

  // Melhorias offered entre setores (sorteadas 3 de 6 por vez).
  upgrades: { choicesPerOffer: 3 },

  colors: {
    background: 0x050b16,
    ground: 0x10233f,
    outerGround: 0x081426,
    grid: 0x1d3a63,
    wall: 0x2a4a78,
    wallTrim: 0x37e0ff,
    decoration: 0x16304f,
    robot: 0xf2f5f7,
    robotAccent: 0x37e0ff,
    enemy: 0xff6b57,        // coral (regular)
    enemyFast: 0xffb347,    // âmbar (veloz)
    enemyTank: 0x9a5cff,    // violeta (tanque)
    enemyShooter: 0xe84393, // rosa (artilheiro)
    enemyProjectile: 0xff4f6d,
    projectile: 0x37e0ff,
    crystal: 0x37e0ff,
    beaconOff: 0x51637d,
    beaconLit: 0xffd34d,
    light: 0xbfd4ff,
  },

  camera: {
    elevationDeg: 50,
    margin: 1.2,
    distance: 80, // profundidade ortográfica (só afeta near/far)
  },

  perf: {
    maxPixelRatio: 1.5,
    lowPixelRatio: 1,
    maxDt: 0.05,          // clamp de dt
    maxProjectiles: 40,   // projéteis do jogador
    maxParticles: 80,     // pool de partículas
  },
};

// Enquadramento ortográfico: a arena inteira entra na tela preservando aspect.
export const PROJECTED_HEIGHT = Math.sin((CONFIG.camera.elevationDeg * Math.PI) / 180);

export function computeOrthoBounds(aspect, arenaSize = CONFIG.levels[0].arena.size, config = CONFIG) {
  const { wallHeight } = CONFIG.arena;
  const m = config.camera.margin;
  const viewW = arenaSize * m;
  const viewH = (arenaSize + wallHeight * 2) * m * PROJECTED_HEIGHT;
  if (aspect * viewH < viewW) return { width: viewW, height: viewW / aspect };
  return { width: viewH * aspect, height: viewH };
}
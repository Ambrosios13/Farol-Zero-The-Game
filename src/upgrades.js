// Farol Zero V2 – melhorias entre setores. Lógica pura (testável sem DOM/three).
// bonuses é o estado de bônus da campanha: { fireRateMul, speedMul, damageMul, magnetMul, maxHpBonus }
import { CONFIG } from './config.js';

export function freshBonuses() {
  return { fireRateMul: 1, speedMul: 1, damageMul: 1, magnetMul: 1, maxHpBonus: 0 };
}

export const UPGRADES = [
  { id: 'cadence',  label: 'Sobrecarga de tiro', desc: '+25% de cadência',          apply: (b) => { b.fireRateMul *= 1.25; } },
  { id: 'thrusters',label: 'Motores turbo',      desc: '+20% de velocidade',        apply: (b) => { b.speedMul *= 1.2; } },
  { id: 'plating',  label: 'Blindagem extra',    desc: '+25 de vida máxima (e cura)', apply: (b) => { b.maxHpBonus += 25; }, heal: 25 },
  { id: 'warheads', label: 'Ogivas pesadas',     desc: '+30% de dano',              apply: (b) => { b.damageMul *= 1.3; } },
  { id: 'magnet',   label: 'Ímã quântico',       desc: '+50% de raio de coleta',    apply: (b) => { b.magnetMul *= 1.5; } },
  { id: 'repair',   label: 'Nanorreparo',        desc: 'Restaura 40 de vida',       apply: () => {}, heal: 40 },
];

// Sorteia n melhorias distintas ( Fisher-Yates parcial ). rng injetável para testes.
export function rollChoices(rng = Math.random, n = CONFIG.upgrades.choicesPerOffer) {
  const pool = UPGRADES.slice();
  const count = Math.min(n, pool.length);
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rng() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

// Aplica uma escolha; retorna a cura concedida (0 se nenhuma).
export function applyChoice(bonuses, choice) {
  choice.apply(bonuses);
  return choice.heal ?? 0;
}
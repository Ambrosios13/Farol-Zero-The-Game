# Farol Zero V2

Campanha completa em Three.js (sem build, ES Modules puros) — recriação otimizada do
Farol Zero (MVP), agora com **5 setores progressivos**, **4 tipos de inimigo**,
**melhorias entre fases** e **recorde de tempo**.

## Como rodar

```bash
node server.mjs        # ou: npm start
```

Abra <http://localhost:3000>. Nenhum `npm install` é necessário: o Three.js 0.186.0
já vive em `vendor/` (navegador, via import map) e em `node_modules/three/` (testes).

## Como jogar

- **Mover:** WASD / setas (desktop) ou joystick virtual (toque). A mira é automática.
- **Cristais ◆:** caem de drones abatidos; coletados por proximidade.
- **Faróis:** pare junto de um farol apagado por **2 s** com cristais em saldo para acendê-lo.
- **Objetivo:** acenda todos os faróis do setor para avançar. Entre setores, escolha
  1 de 3 melhorias. Reative os 5 setores o mais rápido possível.

| Setor | Nome | Faróis | Custo | Novidades |
|---|---|---|---|---|
| 1 | Despertar | 3 | 8 | drones regulares |
| 2 | Enxame | 3 | 10 | + rápidos (âmbar) |
| 3 | Artilharia | 3 | 12 | + blindados (violeta) e artilheiros (rosa, atiram projéteis) |
| 4 | Cerco | 4 | 14 | mais faróis, spawns mais rápidos |
| 5 | Núcleo | 4 | 16 | pressão máxima |

### Melhorias (entre setores)

Sobrecarga de tiro (+25% cadência) · Motores turbo (+20% velocidade) ·
Blindagem extra (+25 vida máx.) · Ogivas pesadas (+30% dano) ·
Ímã quântico (+50% raio de coleta) · Nanorreparo (+40 vida)

## Controles extras

- **P / Esc** — pausar/retomar (perder foco também pausa).
- **Gráficos leve/alta** no menu — reduz pixel ratio e desliga partículas.
- Debug no console: `farolDebug.win()`, `farolDebug.lose()`, `farolDebug.level(n)`.

## Estrutura

```
src/
  config.js     → todos os números de balanceamento (5 fases, tipos, recursos)
  world.js      → renderer, câmera ortográfica, arena por setor (InstancedMesh de decoração)
  player.js     → drone do jogador (animação, piscar em invulnerabilidade)
  enemies.js    → pools por tipo, spawn por pesos, perseguição, tiro do artilheiro
  combat.js     → pools de projéteis (jogador + inimigos), tiro automático
  objectives.js → cristais, canalização e faróis do setor
  upgrades.js   → melhorias (lógica pura, testável)
  fx.js         → partículas em pool fixo
  input.js      → teclado + joystick (Pointer Events)
  ui.js         → HUD, menus, tela de melhorias, flash de dano
  main.js       → máquina de estados da campanha e loop único
tests/logic-check.mjs → checagens headless (npm test)
```

## Diferenças vs. a V1 (nunca pior)

- Todos os números originais preservados: cadência 0,6 s, alcance 10, velocidade de
  projétil 18, dano 1, invulnerabilidade 0,8 s, vida 100, canalização 2 s, custo base 8,
  6 cristais iniciais, 5 cristais por abate, `maxLoose` 30, pixel ratio máx. 1,5, clamp de dt 0,05.
- **Pooling total** (projéteis, partículas, drones): zero alocação por frame.
- **1 draw call** para a decoração externa (InstancedMesh) e materiais compartilhados.
- Câmera ortográfica recalculada por setor/aspecto — a arena inteira cabe em qualquer
  proporção de tela (retrato ↔ paisagem).
- Progressão real: 5 fases com economia, ameaças e ritmo crescentes.

## Testes

```bash
npm test        # node tests/logic-check.mjs
```

Cobre framing da câmera, sorteio/aplicação de melhorias, canalização (saldo, cobrança
única, vitória única), coleta de cristais, teto de população, spawn longe do jogador,
morte única por inimigo, combate automático e projéteis do artilheiro.
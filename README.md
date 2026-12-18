# 🔦 Farol Zero — V2

> **Campanha completa de 5 setores em Three.js, sem build, sem API pay-per-use, sem nuvem — 100% desenvolvida com IA local.**

Farol Zero V2 é a evolução do MVP original: um jogo de ação e estratégia 3D onde você controla um robô de manutenção que coleta cristais de energia e reativa faróis tecnológicos numa ilha abandonada — agora em **5 setores progressivos**, com **4 tipos de inimigos**, **melhorias entre fases** e **recorde de tempo**.

**Vitória:** reative todos os faróis dos 5 setores. **Derrota:** zerou sua vida.

---

## 📸 Screenshots

| | |
|---|---|
| ![Menu principal](docs/screens/01-menu.png) | ![Gameplay — Setor 1: Despertar](docs/screens/02-gameplay-setor1.png) |
| **Menu principal** (com seletor de gráficos) | **Setor 1 — Despertar:** drones regulares |
| ![Gameplay — Setor 3: Artilharia](docs/screens/03-gameplay-setor3.png) | ![Gameplay — Setor 5: Núcleo](docs/screens/04-gameplay-setor5.png) |
| **Setor 3 — Artilharia:** blindados e artilheiros | **Setor 5 — Núcleo:** pressão máxima |
| ![Tela de melhorias](docs/screens/05-melhorias.png) | ![Pausa](docs/screens/06-pausa.png) |
| **Melhorias:** escolha 1 de 3 entre setores | **Pausa** (P / Esc / perda de foco) |

---

## 🎮 Como Rodar

### Pré-requisitos
- [Node.js](https://nodejs.org/) 18+
- Um navegador moderno (Chrome, Firefox, Edge)
- Opcional: celular na mesma rede Wi-Fi

### Instalação

```bash
git clone https://github.com/Ambrosios13/farol-zero.git
cd farol-zero
```

**Nenhum `npm install` é necessário** para jogar: o Three.js 0.186.0 já vive em `vendor/` (navegador, via import map). Para rodar os testes, instale com `npm install`.

### Como jogar

```bash
npm start        # ou: node server.mjs
```

Abra [http://localhost:3000](http://localhost:3000) no navegador.

**No celular** (mesma rede Wi-Fi): abra `http://IP-DO-SEU-PC:3000` no navegador do celular.

---

## 🎯 Como Jogar

| Plataforma | Controle |
|---|---|
| **Desktop** | WASD ou setas para mover · mira automática · **P / Esc** pausa |
| **Celular** | Joystick virtual (arraste) · toque para mover |

### Ciclo de jogo
1. **Cristais ◆** caem de drones abatidos; colete por proximidade
2. **Faróis:** pare junto de um farol apagado por **2 s** com cristais em saldo para acendê-lo
3. **Objetivo:** acenda todos os faróis do setor para avançar
4. Entre setores, **escolha 1 de 3 melhorias**
5. Reative os **5 setores** o mais rápido possível (recorde de tempo!)

### Progressão — 5 Setores

| Setor | Nome | Faróis | Custo | Novidades |
|---|---|---|---|---|
| 1 | Despertar | 3 | 8 | drones regulares |
| 2 | Enxame | 3 | 10 | + rápidos (âmbar) |
| 3 | Artilharia | 3 | 12 | + blindados (violeta) e artilheiros (rosa, atiram projéteis) |
| 4 | Cerco | 4 | 14 | mais faróis, spawns mais rápidos |
| 5 | Núcleo | 4 | 16 | pressão máxima |

### Melhorias (entre setores)

| Melhoria | Efeito |
|---|---|
| Sobrecarga de tiro | +25% cadência |
| Motores turbo | +20% velocidade |
| Blindagem extra | +25 vida máx. |
| Ogivas pesadas | +30% dano |
| Ímã quântico | +50% raio de coleta |
| Nanorreparo | +40 vida |

### Controles extras
- **P / Esc** — pausar/retomar (perder foco da janela também pausa)
- **Gráficos leve/alta** no menu — reduz pixel ratio e desliga partículas
- Debug no console: `farolDebug.win()`, `farolDebug.lose()`, `farolDebug.level(n)`

---

## 🏗️ Stack Técnica

- **Three.js 0.186** — WebGL com pooling total, InstancedMesh e materiais compartilhados
- **Vanilla JS ES Modules** — zero frameworks, zero bundlers, zero build
- **Node.js** — servidor de dev local (`server.mjs`)
- **Testes headless** — `npm test` (checagens lógicas em `tests/logic-check.mjs`)

### Arquitetura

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
tests/
  logic-check.mjs → checagens headless (npm test)
```

---

## ⚡ Diferenças vs. a V1 (nunca pior)

- Todos os números originais preservados: cadência 0,6 s, alcance 10, velocidade de projétil 18, dano 1, invulnerabilidade 0,8 s, vida 100, canalização 2 s, custo base 8, 6 cristais iniciais, 5 cristais por abate, `maxLoose` 30, pixel ratio máx. 1,5, clamp de dt 0,05.
- **Pooling total** (projéteis, partículas, drones): zero alocação por frame.
- **1 draw call** para a decoração externa (InstancedMesh) e materiais compartilhados.
- Câmera ortográfica recalculada por setor/aspecto — a arena inteira cabe em qualquer proporção de tela (retrato ↔ paisagem).
- **Progressão real:** 5 fases com economia, ameaças e ritmo crescentes.

> A V1 (MVP original — arena única, 3 faróis) está preservada na branch [`v1`](https://github.com/Ambrosios13/farol-zero/tree/v1) do repositório.

---

## 🧪 Testes

```bash
npm test        # node tests/logic-check.mjs
```

Cobre: framing da câmera, sorteio/aplicação de melhorias, canalização (saldo, cobrança única, vitória única), coleta de cristais, teto de população, spawn longe do jogador, morte única por inimigo, combate automático e projéteis do artilheiro.

---

## 🤖 Desenvolvido com IA Local

Este é o diferencial do projeto: **todo o código foi escrito com a ajuda de um LLM rodando localmente**, provando que é possível desenvolvimento de software sério sem depender de serviços cloud.

### Configuração de Hardware
| Componente | Especificação |
|---|---|
| **CPU** | Intel i7-3770K @ 3.5GHz (8MB cache) |
| **GPU** | NVIDIA RTX 2060 (12GB VRAM) |
| **RAM** | 16GB DDR3 |

### Configuração do Modelo
```
Modelo:      Qwen-3.8 27B Q3-XXS
Loader:      Ollama
Quantização: Q3-XXS (extremamente comprimida)
Harness:     Pi
```

### O pipeline de desenvolvimento
1. Descrevia-se o próximo passo do jogo em linguagem natural
2. O **harness pi** orquestrava a geração do código pelo Qwen local
3. O modelo gerava código, validava-se, e iterávamos

### O que isso prova?
- Modelos quantizados de ~27B podem ser **sérios colaboradores de programação**
- Com GPU dedicada (12GB VRAM), é possível rodar modelos potentes localmente
- O custo de desenvolvimento com IA local é **zero** — é tudo offline
- A qualidade do código gerado permite entregas funcionais e testáveis

---

## 📜 Licença

Este projeto é software livre. Sinta-se à vontade para estudar o código, forkar e adaptar.

## 🙌 Créditos

Criado por [Ambrosio](https://github.com/Ambrosios13) com assistência do modelo **Qwen 3.8 27B Q3-XXS** via Ollama + pi harness.

---

*"O futuro do desenvolvimento de software não está em nuvem — está na sua mesa."*
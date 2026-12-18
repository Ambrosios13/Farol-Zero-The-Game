// Farol Zero V2 – DOM UI: HUD, menu, pausa, melhorias e telas finais.
// Helpers puros exportados para teste; createUI toca no DOM.

export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function beaconLabel(lit, total) {
  return Array.from({ length: total }, (_, i) => (i < lit ? '●' : '○')).join(' ');
}

export function createUI({
  doc = document,
  win = window,
  onStart,
  onResume,
  onRestart,
  onTogglePause,
  onToggleQuality,
  onPickUpgrade,
}) {
  const $ = (id) => doc.getElementById(id);
  const menu = $('menu');
  const overlay = $('overlay');
  const overlayTitle = $('overlay-title');
  const overlayLines = $('overlay-lines');
  const btnResume = $('btn-resume');
  const hud = $('hud');
  const hudHpFill = $('hud-hp-fill');
  const hudHp = $('hud-hp');
  const hudEnergy = $('hud-energy');
  const hudBeacons = $('hud-beacons');
  const hudTimer = $('hud-timer');
  const hudKills = $('hud-kills');
  const hudLevel = $('hud-level');
  const btnPause = $('btn-pause');
  const btnStart = $('btn-start');
  const btnRestart = $('btn-restart');
  const btnQuality = $('btn-quality');
  const menuBest = $('menu-best');
  const upgradeScreen = $('upgrade');
  const upgradeTitle = $('upgrade-title');
  const upgradeButtons = [$('btn-up0'), $('btn-up1'), $('btn-up2')];
  const flash = $('flash');

  const last = { hp: null, maxHp: null, crystals: null, beacons: null, kills: null, level: null, time: null };
  let flashTimer = null;

  function showScreen(el, visible) { el.classList.toggle('hidden', !visible); }

  // Estados: 'menu' | 'playing' | 'paused' | 'upgrading' | 'won' | 'lost'
  function show(state) {
    showScreen(menu, state === 'menu');
    hud.classList.toggle('hidden', state === 'menu');
    showScreen(upgradeScreen, state === 'upgrading');
    const isOverlay = state === 'paused' || state === 'won' || state === 'lost';
    showScreen(overlay, isOverlay);
    btnPause.classList.toggle('hidden', state !== 'playing');
    btnResume.classList.toggle('hidden', state !== 'paused');
    $('btn-restart').classList.toggle('hidden', state === 'paused');
  }

  function setOverlay(title, lines = []) {
    overlayTitle.textContent = title;
    overlayLines.textContent = lines.join('\n');
  }

  function setMenuBest(text) { menuBest.textContent = text; }

  function setQualityLabel(low) {
    btnQuality.textContent = `Gráficos: ${low ? 'leve' : 'alta'}`;
  }

  // Flash vermelho de dano (vignette CSS, 220 ms) — não bloqueia nada.
  function flashDamage() {
    flash.classList.remove('on');
    // força reflow para reiniciar a animação em rajadas rápidas
    void flash.offsetWidth;
    flash.classList.add('on');
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(() => flash.classList.remove('on'), 240);
  }

  function setHud({ hp, maxHp, crystals, time, beacons = 0, totalBeacons = 3, kills = 0, level = '' }) {
    if (last.hp !== hp || last.maxHp !== maxHp) {
      hudHp.textContent = `${hp}/${maxHp}`;
      hudHpFill.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
      hudHpFill.classList.toggle('low', hp / maxHp <= 0.3);
      last.hp = hp;
      last.maxHp = maxHp;
    }
    if (last.crystals !== crystals) { hudEnergy.textContent = `◆ ${crystals}`; last.crystals = crystals; }
    const beaconKey = `${beacons}/${totalBeacons}`;
    if (last.beacons !== beaconKey) {
      hudBeacons.textContent = beaconLabel(beacons, totalBeacons);
      last.beacons = beaconKey;
    }
    if (last.kills !== kills) { hudKills.textContent = `☠ ${kills}`; last.kills = kills; }
    if (last.level !== level) { hudLevel.textContent = level; last.level = level; }
    const t = formatTime(time);
    if (last.time !== t) { hudTimer.textContent = t; last.time = t; }
  }

  // Tela de melhorias: preenche 3 botões e liga o callback de escolha.
  function showUpgrade(title, choices, onPick) {
    upgradeTitle.textContent = title;
    choices.forEach((choice, i) => {
      const btn = upgradeButtons[i];
      btn.replaceChildren();
      const strong = doc.createElement('strong');
      strong.textContent = choice.label;
      const span = doc.createElement('span');
      span.textContent = choice.desc;
      btn.append(strong, span);
      btn.onclick = () => { btn.onclick = null; onPick(choice); };
    });
    // Se a oferta tiver menos de 3, esconde os slots vazios.
    upgradeButtons.forEach((btn, i) => btn.classList.toggle('hidden', i >= choices.length));
  }

  btnStart.addEventListener('click', () => { btnStart.blur(); onStart(); });
  btnPause.addEventListener('click', () => { btnPause.blur(); onTogglePause(); });
  btnResume.addEventListener('click', () => { btnResume.blur(); onResume(); });
  btnRestart.addEventListener('click', () => { btnRestart.blur(); onRestart(); });
  btnQuality.addEventListener('click', () => { btnQuality.blur(); onToggleQuality(); });

  function keyDown(e) {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      onTogglePause();
    }
  }
  win.addEventListener('keydown', keyDown);

  function dispose() { win.removeEventListener('keydown', keyDown); }

  return {
    show, setOverlay, setHud, setMenuBest, setQualityLabel, setUpgrade: showUpgrade,
    flashDamage, dispose,
  };
}
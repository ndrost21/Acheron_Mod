// UI Component managing Sidebar, Floating HUD, Inventory Table & Combat Hit Forecast

import { store } from './state.js';
import { renderFloor, tileCoordsAt } from './renderer.js';
import { calculateCombatForecast } from './combat.js';

let rootEl = null;
let pillEl = null;
let canvasEl = null;
let titleEl = null;
let coordsEl = null;
let measureEl = null;
let viewportEl = null;
let zoomBtns = {};
let modeBtn = null;
let invBtn = null;
let leftPaneEl = null;
let rightPaneEl = null;
let combatCardEl = null;
let invPaneEl = null;

const ITEM_META = {
  bandage: { name: 'Bandage', icon: '🩹', effect: '+40% HP' },
  draught: { name: 'Draught', icon: '🧪', effect: '100% HP' },
  bomb: { name: 'Firebomb', icon: '💣', effect: '~15 Dmg' },
  smoke: { name: 'Smoke bomb', icon: '💨', effect: 'Escape' },
  tonic: { name: 'Stamina tonic', icon: '⚡', effect: '+12 Stamina' },
  whetstone: { name: 'Whetstone', icon: '🪨', effect: '+2 Attack' },
  compass: { name: 'Compass', icon: '🧭', effect: 'Find stairs' },
  boots: { name: 'Wading boots', icon: '🥾', effect: '1 stm slow' },
  beacon: { name: 'Beacon', icon: '🗼', effect: 'Find safe rm' },
  chart: { name: 'Chart', icon: '📜', effect: 'All safe rms' },
  hotdog: { name: 'Hot dog', icon: '🌭', effect: '+5 Stamina' },
  flare: { name: 'Flare', icon: '🎇', effect: 'Light 6 rms' },
  flyer: { name: 'Flyer', icon: '📜', effect: 'Find vendor' },
  energy: { name: 'Energy drink', icon: '🥤', effect: '+Stamina' },
  foam: { name: 'Foam finger', icon: '☝️', effect: '+1 Momentum' },
  cruncher: { name: 'Wall cruncher', icon: '🔨', effect: 'Break wall' },
  megaphone: { name: 'Megaphone', icon: '📢', effect: 'Map mobs' },
  poster: { name: 'Wanted poster', icon: '📜', effect: 'Find mini' },
  junk: { name: 'Junk', icon: '📦', effect: 'Sell for gold' },
};

const WEAPONS = [
  'Bare fists', 'Broken bottle', "Usher's baton", 'Fire axe',
  'Stadium flagpole', "Gladiator's blade", 'The Undefeated trident'
];

const ARMOUR = [
  'Street clothes', 'Padded vest', "Catcher's guard", 'Riot shield',
  "Linebacker pads", "Champion's plate", 'Gilded arena mail'
];

const TRINKETS = {
  charm: { name: 'Whetstone charm', effect: '+10% Crit' },
  fang: { name: 'Wolf fang', effect: '+25% Finisher' },
  band: { name: 'Iron band', effect: '+8% Brace' },
  hide: { name: 'Thick hide', effect: '-1 Dmg taken' },
  stone: { name: 'Bloodstone', effect: '+50% Bleed/Burn' },
  snake: { name: 'Snake charm', effect: 'Immune poison' },
  coin: { name: 'Lucky coin', effect: '+25% Gold' },
  glass: { name: 'Hourglass', effect: 'Spells faster' },
  sock: { name: 'Lucky sock', effect: 'Gambler guard' },
  armband: { name: 'Captain armband', effect: 'Team attack' }
};

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initUI() {
  if (rootEl) return;

  // Create Root Container
  rootEl = document.createElement('div');
  rootEl.id = 'acheron-mod-root';
  rootEl.className = `ach-mode-${store.mode} ${store.showInventory ? 'ach-show-inv' : 'ach-hide-inv'}`;
  if (store.minimized) rootEl.style.display = 'none';

  // Create Minimized Pill
  pillEl = document.createElement('button');
  pillEl.id = 'acheron-mod-pill';
  pillEl.innerHTML = `<span>🗺️</span> <span>Map</span>`;
  pillEl.style.display = store.minimized ? 'flex' : 'none';
  pillEl.onclick = () => store.setMinimized(false);
  document.body.appendChild(pillEl);

  // Header & Controls
  const header = document.createElement('div');
  header.className = 'ach-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'ach-title-wrap';

  titleEl = document.createElement('span');
  titleEl.className = 'ach-title';
  titleEl.textContent = 'Floor 1';

  coordsEl = document.createElement('span');
  coordsEl.className = 'ach-coords';
  coordsEl.textContent = '(--, --)';

  titleWrap.appendChild(titleEl);
  titleWrap.appendChild(coordsEl);

  const actions = document.createElement('div');
  actions.className = 'ach-actions';

  const makeBtn = (text, onClick, title) => {
    const btn = document.createElement('button');
    btn.className = 'ach-btn';
    btn.textContent = text;
    btn.title = title || text;
    btn.onclick = onClick;
    return btn;
  };

  invBtn = makeBtn(
    '🎒 Inv',
    () => store.setShowInventory(!store.showInventory),
    'Toggle inventory & combat forecast on left'
  );
  if (store.showInventory) invBtn.classList.add('ach-active');

  zoomBtns['fit'] = makeBtn('Fit', () => store.setZoom('fit'), 'Fit map to viewport');
  zoomBtns[1] = makeBtn('1×', () => store.setZoom(1), 'Normal zoom');
  zoomBtns[2] = makeBtn('2×', () => store.setZoom(2), '2x zoom');

  modeBtn = makeBtn(
    store.mode === 'sidebar' ? 'Float' : 'Dock',
    () => store.setMode(store.mode === 'sidebar' ? 'float' : 'sidebar'),
    'Switch display mode'
  );

  const minBtn = makeBtn('—', () => store.setMinimized(true), 'Minimize to pill');

  actions.appendChild(invBtn);
  actions.appendChild(zoomBtns['fit']);
  actions.appendChild(zoomBtns[1]);
  actions.appendChild(zoomBtns[2]);
  actions.appendChild(modeBtn);
  actions.appendChild(minBtn);

  header.appendChild(titleWrap);
  header.appendChild(actions);

  // Main Content Flex Row Container
  const mainContent = document.createElement('div');
  mainContent.className = 'ach-main-content';

  // Left Pane: Inventory Table & Combat Forecast
  leftPaneEl = document.createElement('div');
  leftPaneEl.className = 'ach-left-pane';
  leftPaneEl.id = 'ach-left-pane';

  combatCardEl = document.createElement('div');
  combatCardEl.className = 'ach-combat-card';
  combatCardEl.id = 'ach-combat-card';
  combatCardEl.style.display = 'none';

  invPaneEl = document.createElement('div');
  invPaneEl.className = 'ach-inventory-pane';
  invPaneEl.id = 'ach-inventory-pane';

  leftPaneEl.appendChild(combatCardEl);
  leftPaneEl.appendChild(invPaneEl);

  // Right Pane: Map Viewport, Distance, Legend
  rightPaneEl = document.createElement('div');
  rightPaneEl.className = 'ach-right-pane';

  viewportEl = document.createElement('div');
  viewportEl.className = 'ach-viewport';

  canvasEl = document.createElement('canvas');
  viewportEl.appendChild(canvasEl);

  measureEl = document.createElement('div');
  measureEl.className = 'ach-measure';
  measureEl.innerHTML = `<span>Click any tile to measure</span>`;

  // Legend
  const legendDetails = document.createElement('details');
  legendDetails.className = 'ach-legend-wrap';
  const legendSummary = document.createElement('summary');
  legendSummary.className = 'ach-legend-summary';
  legendSummary.innerHTML = `<span>Map Key</span> <span>▾</span>`;
  legendDetails.appendChild(legendSummary);

  const legendContent = document.createElement('div');
  legendContent.className = 'ach-legend-content';
  legendContent.innerHTML = `
    <div class="ach-legend-item"><span class="ach-legend-dot ach-dot-hero"></span><span>You</span></div>
    <div class="ach-legend-item"><span class="ach-legend-dot ach-dot-stairs"></span><span>Stairs</span></div>
    <div class="ach-legend-item"><span class="ach-legend-dot ach-dot-safe"></span><span>Safe Room</span></div>
    <div class="ach-legend-item"><span class="ach-legend-dot ach-dot-seen"></span><span>Explored</span></div>
    <div class="ach-legend-item"><span class="ach-legend-dot ach-dot-mon"></span><span>Monster</span></div>
    <div class="ach-legend-item"><span class="ach-legend-dot ach-dot-hunt"></span><span>Hunter</span></div>
    <div class="ach-legend-item"><span class="ach-legend-dot ach-dot-shop"></span><span>Shop / Clue</span></div>
    <div class="ach-legend-item"><span class="ach-legend-dot ach-dot-fog"></span><span>Unexplored</span></div>
  `;
  legendDetails.appendChild(legendContent);

  rightPaneEl.appendChild(viewportEl);
  rightPaneEl.appendChild(measureEl);
  rightPaneEl.appendChild(legendDetails);

  mainContent.appendChild(leftPaneEl);
  mainContent.appendChild(rightPaneEl);

  rootEl.appendChild(header);
  rootEl.appendChild(mainContent);

  document.body.appendChild(rootEl);

  // Setup Event Listeners
  setupDraggable(header, rootEl);
  setupCanvasInteraction(canvasEl);

  // Window resize observer
  window.addEventListener('resize', handleResize);

  // Subscribe to store updates
  store.subscribe(updateUI);
  updateUI(store);
}

function handleResize() {
  if (window.innerWidth < 960 && store.mode === 'sidebar') {
    store.setMode('float');
  }
}

function setupDraggable(handle, container) {
  let isDragging = false;
  let startX = 0, startY = 0;
  let initialLeft = 0, initialTop = 0;

  handle.addEventListener('pointerdown', (e) => {
    if (store.mode !== 'float') return;
    if (e.target.tagName === 'BUTTON') return;
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;

    const rect = container.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;

    container.style.right = 'auto';
    container.style.left = `${initialLeft}px`;
    container.style.top = `${initialTop}px`;
    handle.setPointerCapture(e.pointerId);
  });

  handle.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    container.style.left = `${Math.max(10, Math.min(window.innerWidth - container.offsetWidth - 10, initialLeft + dx))}px`;
    container.style.top = `${Math.max(10, Math.min(window.innerHeight - container.offsetHeight - 10, initialTop + dy))}px`;
  });

  const stopDrag = () => { isDragging = false; };
  handle.addEventListener('pointerup', stopDrag);
  handle.addEventListener('pointercancel', stopDrag);
}

function setupCanvasInteraction(canvas) {
  canvas.addEventListener('click', (e) => {
    if (!store.map) return;
    const coords = tileCoordsAt(canvas, store.map, e.clientX, e.clientY);
    if (!coords) return;

    if (store.pin && store.pin[0] === coords[0] && store.pin[1] === coords[1]) {
      store.setPin(null);
    } else {
      store.setPin(coords);
    }
  });
}

function renderInventory(crawler, container) {
  if (!container) return;
  if (!crawler) {
    container.innerHTML = `
      <div class="ach-inv-empty">
        <span class="ach-inv-title">🎒 Inventory</span>
        <p class="ach-dim">Waiting for crawler state...</p>
      </div>
    `;
    return;
  }

  const baseAtk = typeof crawler.atk === 'number' ? crawler.atk : 1;
  const wpnBonus = typeof crawler.wpn === 'number' ? crawler.wpn : 0;
  const whetBonus = (crawler.whet && crawler.whet > 0) ? 2 : 0;
  const totalAtk = baseAtk + wpnBonus + whetBonus;
  const totalDef = (crawler.def || 0) + (crawler.arm || 0);
  const gold = crawler.gold || 0;
  const hp = crawler.hp || 0;
  const maxHp = crawler.maxHp || hp || 1;

  const statsHtml = `
    <div class="ach-inv-stats">
      <div class="ach-stat-item" title="Attack Power (Base + Weapon + Whetstone)">
        <span class="ach-stat-icon">⚔️</span>
        <span class="ach-stat-val">${totalAtk}</span>
        <span class="ach-stat-lbl">Atk</span>
      </div>
      <div class="ach-stat-item" title="Total Guard / Armor Defense">
        <span class="ach-stat-icon">🛡️</span>
        <span class="ach-stat-val">${totalDef}</span>
        <span class="ach-stat-lbl">Def</span>
      </div>
      <div class="ach-stat-item" title="Gold Coins">
        <span class="ach-stat-icon">🪙</span>
        <span class="ach-stat-val">${gold}</span>
        <span class="ach-stat-lbl">Gold</span>
      </div>
      <div class="ach-stat-item" title="Health">
        <span class="ach-stat-icon">❤️</span>
        <span class="ach-stat-val">${hp}/${maxHp}</span>
        <span class="ach-stat-lbl">HP</span>
      </div>
    </div>
  `;

  let rows = '';

  // Weapon
  const wpnName = crawler.gear?.w?.name || WEAPONS[crawler.wpn || 0] || 'Bare fists';
  rows += `
    <tr class="ach-gear-row">
      <td class="col-item"><span class="ach-item-icon">🗡️</span><span class="ach-item-name" title="Weapon">${escapeHtml(wpnName)}</span></td>
      <td class="col-qty"><span class="ach-badge ach-gear-badge">Wpn</span></td>
      <td class="col-effect">+${crawler.wpn || 0} Atk</td>
    </tr>
  `;

  // Armour
  const armName = crawler.gear?.a?.name || ARMOUR[crawler.arm || 0] || 'Street clothes';
  rows += `
    <tr class="ach-gear-row">
      <td class="col-item"><span class="ach-item-icon">🛡️</span><span class="ach-item-name" title="Armour">${escapeHtml(armName)}</span></td>
      <td class="col-qty"><span class="ach-badge ach-gear-badge">Arm</span></td>
      <td class="col-effect">+${crawler.arm || 0} Def</td>
    </tr>
  `;

  // Offhand
  if (crawler.gear?.o) {
    rows += `
      <tr class="ach-gear-row">
        <td class="col-item"><span class="ach-item-icon">🗡️</span><span class="ach-item-name" title="Offhand">${escapeHtml(crawler.gear.o.name || 'Offhand')}</span></td>
        <td class="col-qty"><span class="ach-badge ach-gear-badge">Off</span></td>
        <td class="col-effect">Dual</td>
      </tr>
    `;
  }

  // Trinket
  if (crawler.trinket && TRINKETS[crawler.trinket]) {
    const t = TRINKETS[crawler.trinket];
    rows += `
      <tr class="ach-gear-row">
        <td class="col-item"><span class="ach-item-icon">💍</span><span class="ach-item-name" title="${escapeHtml(t.name)}">${escapeHtml(t.name)}</span></td>
        <td class="col-qty"><span class="ach-badge ach-trinket-badge">Trk</span></td>
        <td class="col-effect">${escapeHtml(t.effect)}</td>
      </tr>
    `;
  }

  // Whetstone active buff
  if (crawler.whet && crawler.whet > 0) {
    rows += `
      <tr class="ach-active-buff-row">
        <td class="col-item"><span class="ach-item-icon">✨</span><span class="ach-item-name">Whetstone</span></td>
        <td class="col-qty"><span class="ach-badge ach-buff-badge">${crawler.whet} wins</span></td>
        <td class="col-effect">+2 Atk</td>
      </tr>
    `;
  }

  // Consumable items
  const items = crawler.items || {};
  let consumableCount = 0;

  for (const [key, count] of Object.entries(items)) {
    if (count > 0) {
      consumableCount++;
      const meta = ITEM_META[key] || { name: key, icon: '📦', effect: 'Item' };
      rows += `
        <tr class="ach-item-row" data-item="${escapeHtml(key)}">
          <td class="col-item">
            <span class="ach-item-icon">${meta.icon}</span>
            <span class="ach-item-name">${escapeHtml(meta.name)}</span>
          </td>
          <td class="col-qty"><b>×${count}</b></td>
          <td class="col-effect">${escapeHtml(meta.effect)}</td>
        </tr>
      `;
    }
  }

  if (consumableCount === 0) {
    rows += `
      <tr class="ach-empty-row">
        <td colspan="3" class="ach-dim">No consumable items in pack</td>
      </tr>
    `;
  }

  container.innerHTML = `
    <div class="ach-pane-header">
      <span class="ach-pane-title">🎒 Inventory</span>
      <span class="ach-dim" style="font-size: 10px;">Floor ${crawler.floor || 1}</span>
    </div>
    ${statsHtml}
    <div class="ach-inv-table-wrap">
      <table class="ach-inv-table">
        <thead>
          <tr>
            <th class="col-item">Item / Gear</th>
            <th class="col-qty">Qty</th>
            <th class="col-effect">Effect</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

function renderCombatCard(crawler, container) {
  if (!container) return;
  const forecast = calculateCombatForecast(crawler);
  if (!forecast) {
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  container.style.display = 'block';

  const f = forecast;
  const hpPct = Math.max(0, Math.min(100, (f.enemyHp / f.enemyMax) * 100));

  let intentBadge = '';
  if (f.staggered) {
    intentBadge = '<span class="ach-tag ach-tag-reeling">💫 Reeling (Double Dmg!)</span>';
  } else if (f.isGuard) {
    intentBadge = '<span class="ach-tag ach-tag-guard">🛡️ Guard Up (Resists 75%)</span>';
  } else if (f.intent === 'heavy' || f.intent === 'unleash') {
    intentBadge = '<span class="ach-tag ach-tag-heavy">⚡ Heavy Blow Incoming!</span>';
  } else if (f.intent === 'gather') {
    intentBadge = '<span class="ach-tag ach-tag-gather">⏳ Gathering Power...</span>';
  } else if (f.intent === 'feint') {
    intentBadge = '<span class="ach-tag ach-tag-feint">🎭 Feinting!</span>';
  }

  let traitBadge = '';
  if (f.isArmoured) {
    traitBadge = '<span class="ach-tag ach-tag-armoured">🛡️ Armoured</span>';
  } else if (f.isThorny) {
    traitBadge = '<span class="ach-tag ach-tag-thorny">🌹 Thorny</span>';
  }

  let hint = '';
  if (f.strike.isLethal) {
    hint = '💡 <b>Strike</b> is lethal! Safe finish.';
  } else if (f.wild.isLethal) {
    hint = `🎯 <b>Wild Swing</b> is lethal (${Math.round(f.wild.chance * 100)}% kill chance)!`;
  } else if (f.isGuard) {
    hint = '⚠️ Guard active: Strike deals 25% dmg. Wild Swing breaks guard!';
  } else if (f.isArmoured) {
    hint = '⚠️ Armoured foe: Strikes resist. Wild Swing pierces!';
  } else if (f.staggered) {
    hint = '💫 Foe reeling: Free double-damage Strike lands for sure!';
  }

  container.innerHTML = `
    <div class="ach-combat-header">
      <div class="ach-combat-foe">
        <span class="ach-foe-title">⚔️ <b>${escapeHtml(f.enemyName)}</b></span>
        <span class="ach-foe-hp">${f.enemyHp} / ${f.enemyMax} HP</span>
      </div>
      <div class="ach-foe-hpbar"><i style="width: ${hpPct}%;"></i></div>
      <div class="ach-combat-tags">
        ${intentBadge}
        ${traitBadge}
      </div>
    </div>

    <table class="ach-combat-table">
      <thead>
        <tr>
          <th>Attack</th>
          <th>Hit %</th>
          <th>Likely Dmg</th>
          <th>To Kill</th>
        </tr>
      </thead>
      <tbody>
        <tr class="${f.strike.isLethal ? 'ach-lethal-row' : ''}">
          <td><b>🗡️ Strike</b></td>
          <td>${Math.round(f.strike.chance * 100)}%</td>
          <td><b class="ach-dmg-val">~${f.strike.dmg}</b></td>
          <td>${f.strike.isLethal ? '<span class="ach-kill-badge">💀 KILL</span>' : `${f.strike.hitsToKill} hit${f.strike.hitsToKill > 1 ? 's' : ''}`}</td>
        </tr>
        <tr class="${f.wild.isLethal ? 'ach-lethal-row' : ''}">
          <td><b>💥 Wild</b></td>
          <td>${Math.round(f.wild.chance * 100)}%</td>
          <td><b class="ach-dmg-val">~${f.wild.dmg}</b></td>
          <td>${f.wild.isLethal ? '<span class="ach-kill-badge">💀 KILL</span>' : `${f.wild.hitsToKill} hit${f.wild.hitsToKill > 1 ? 's' : ''}`}</td>
        </tr>
        <tr class="${f.finisher.isLethal ? 'ach-lethal-row' : ''}">
          <td><b>⚡ Finisher</b></td>
          <td>100%</td>
          <td><b class="ach-dmg-val">~${f.finisher.dmg}</b></td>
          <td>${f.finisher.isLethal ? '<span class="ach-kill-badge">💀 KILL</span>' : `${f.finisher.hitsToKill} hit`}</td>
        </tr>
        ${f.bomb.available ? `
          <tr class="${f.bomb.isLethal ? 'ach-lethal-row' : ''}">
            <td><b>💣 Bomb</b></td>
            <td>100%</td>
            <td><b class="ach-dmg-val">~${f.bomb.dmg}</b></td>
            <td>${f.bomb.isLethal ? '<span class="ach-kill-badge">💀 KILL</span>' : '1 hit'}</td>
          </tr>
        ` : ''}
      </tbody>
    </table>

    ${hint ? `<div class="ach-combat-hint">${hint}</div>` : ''}
  `;
}

function updateUI(st) {
  if (!rootEl) return;

  // Mode & Minimized State
  rootEl.className = `ach-mode-${st.mode} ${st.showInventory ? 'ach-show-inv' : 'ach-hide-inv'}`;
  rootEl.style.display = st.minimized ? 'none' : 'flex';
  pillEl.style.display = st.minimized ? 'flex' : 'none';
  modeBtn.textContent = st.mode === 'sidebar' ? 'Float' : 'Dock';

  if (st.showInventory) {
    invBtn.classList.add('ach-active');
  } else {
    invBtn.classList.remove('ach-active');
  }

  // Zoom active state
  for (const [key, btn] of Object.entries(zoomBtns)) {
    if (String(st.zoom) === String(key)) {
      btn.classList.add('ach-active');
    } else {
      btn.classList.remove('ach-active');
    }
  }

  // Title & Coordinates
  const floorName = st.crawler?.beyond?.live ? 'The Beyond' : `Floor ${st.floor || 1}`;
  titleEl.textContent = `🗺️ ${floorName}`;

  if (st.hero) {
    coordsEl.textContent = `(${st.hero[0]}, ${st.hero[1]})`;
    pillEl.innerHTML = `<span>🗺️</span> <span>Floor ${st.floor || 1} (${st.hero[0]}, ${st.hero[1]})</span>`;
  } else {
    coordsEl.textContent = '(--, --)';
  }

  // Measurement bar
  if (st.pin && st.hero) {
    const dx = st.pin[0] - st.hero[0];
    const dy = st.pin[1] - st.hero[1];
    const dist = Math.abs(dx) + Math.abs(dy);
    const parts = [];
    if (dx !== 0) parts.push(`${Math.abs(dx)} ${dx > 0 ? 'East' : 'West'}`);
    if (dy !== 0) parts.push(`${Math.abs(dy)} ${dy > 0 ? 'South' : 'North'}`);
    const dirStr = parts.length ? ` (${parts.join(', ')})` : ' (Here)';

    measureEl.innerHTML = `
      <span>Pin: <b>${dist} steps</b>${dirStr}</span>
      <span class="ach-measure-clear" onclick="window.__achClearPin()">Clear</span>
    `;
  } else {
    measureEl.innerHTML = `<span>Click any tile to measure</span>`;
  }

  // Render Left Pane (Inventory & Combat Forecast)
  if (st.showInventory) {
    renderCombatCard(st.crawler, combatCardEl);
    renderInventory(st.crawler, invPaneEl);
  }

  // Render Map Canvas
  if (st.map) {
    const boxW = viewportEl.clientWidth || 280;
    const boxH = viewportEl.clientHeight || 260;
    renderFloor(canvasEl, st.map, {
      floor: st.floor,
      zoom: st.zoom,
      boxWidth: boxW,
      boxHeight: boxH,
      pin: st.pin
    });
  }
}

// Global pin clearer for inline onclick
window.__achClearPin = () => {
  store.setPin(null);
};

// Combat Hit Forecasting Engine & Button Annotation for Acheron Mod

import { store } from './state.js';

let observer = null;
let lastForecast = null;

export function getPlayerTotalAttack(crawler) {
  if (!crawler) return 1;
  const baseAtk = typeof crawler.atk === 'number' ? crawler.atk : 1;
  const wpnBonus = typeof crawler.wpn === 'number' ? crawler.wpn : 0;
  const whetBonus = (crawler.whet && crawler.whet > 0) ? 2 : 0;
  let total = Math.max(1, baseAtk + wpnBonus + whetBonus);
  if (crawler.stance === 'guardian') {
    total = Math.max(1, Math.round(total * 0.95));
  }
  return total;
}

export function calculateCombatForecast(crawler) {
  if (!crawler || !crawler.enc) return null;
  const enc = crawler.enc;
  const enemyHp = Math.max(0, enc.hp || 0);
  const enemyMax = Math.max(1, enc.maxHp || enemyHp || 1);
  const totalAtk = getPlayerTotalAttack(crawler);

  const intent = enc.intent || 'strike';
  const staggered = !!(enc.staggered || intent === 'reel');
  const isGuard = intent === 'guard';
  const trait = enc.trait || null;
  const isArmoured = trait === 'armoured';
  const isThorny = trait === 'thorny';
  const isBoss = !!(enc.boss || enc.mini || enc.guardian || enc.hunter);

  // 1. Strike
  let strikeDmg = totalAtk;
  let strikeChance = 0.90;
  let strikeNote = 'Standard strike';

  if (staggered) {
    strikeDmg = totalAtk * 2;
    strikeChance = 1.0;
    strikeNote = 'Sure hit, double damage';
  } else if (isGuard) {
    strikeDmg = Math.max(1, Math.round(totalAtk * 0.25));
    strikeChance = 0.90;
    strikeNote = 'Guarded (25% damage)';
  } else if (isArmoured) {
    strikeDmg = Math.max(1, Math.round(totalAtk * 0.2));
    strikeChance = 0.90;
    strikeNote = 'Armoured (Resists strike)';
  }

  // 2. Wild Swing
  let wildDmg = totalAtk * 2;
  let wildChance = 0.55;
  let wildNote = isGuard ? 'Breaks guard!' : isArmoured ? 'Pierces armour!' : 'Double damage';

  if (staggered) {
    wildDmg = totalAtk * 3;
    wildChance = 0.65;
    wildNote = 'Reeling (Triple damage)';
  }

  // 3. Finisher
  let finishMult = 2.5;
  if (crawler.trinket === 'fang') {
    finishMult *= 1.25;
  }
  const finishDmg = Math.max(1, Math.round(totalAtk * finishMult));

  // 4. Bomb
  const bombCount = crawler.items?.bomb || 0;
  const bombDmg = isBoss ? 10 : 15;

  const strikeKills = Math.max(1, Math.ceil(enemyHp / Math.max(1, strikeDmg)));
  const wildKills = Math.max(1, Math.ceil(enemyHp / Math.max(1, wildDmg)));
  const finishKills = Math.max(1, Math.ceil(enemyHp / Math.max(1, finishDmg)));

  return {
    enemyName: enc.name || 'Monster',
    enemyHp,
    enemyMax,
    intent,
    staggered,
    isGuard,
    isArmoured,
    isThorny,
    isBoss,
    totalAtk,
    strike: {
      dmg: strikeDmg,
      chance: strikeChance,
      hitsToKill: strikeKills,
      isLethal: enemyHp > 0 && strikeDmg >= enemyHp,
      note: strikeNote
    },
    wild: {
      dmg: wildDmg,
      chance: wildChance,
      hitsToKill: wildKills,
      isLethal: enemyHp > 0 && wildDmg >= enemyHp,
      note: wildNote
    },
    finisher: {
      dmg: finishDmg,
      chance: 1.0,
      hitsToKill: finishKills,
      isLethal: enemyHp > 0 && finishDmg >= enemyHp,
      note: 'Guaranteed hit (2.5×)'
    },
    bomb: {
      available: bombCount > 0,
      count: bombCount,
      dmg: bombDmg,
      isLethal: enemyHp > 0 && bombDmg >= enemyHp
    }
  };
}

export function annotateCombatButtons(forecast) {
  if (!forecast) return;
  const btns = document.querySelectorAll('.acts button.btn');
  if (!btns || btns.length === 0) return;

  btns.forEach(btn => {
    const tSpan = btn.querySelector('.t');
    if (!tSpan) return;
    const title = tSpan.textContent.trim().toLowerCase();

    let sSpan = btn.querySelector('.s');
    if (!sSpan) {
      sSpan = document.createElement('span');
      sSpan.className = 's';
      btn.appendChild(sSpan);
    }

    let badge = btn.querySelector('.ach-btn-hit-forecast');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'ach-btn-hit-forecast';
      sSpan.appendChild(badge);
    }

    if (title.includes('strike')) {
      const f = forecast.strike;
      badge.textContent = ` [~${f.dmg} dmg${f.isLethal ? ' 💀 KILL' : ''}]`;
      badge.className = `ach-btn-hit-forecast ${f.isLethal ? 'ach-lethal' : ''}`;
    } else if (title.includes('wild')) {
      const f = forecast.wild;
      badge.textContent = ` [~${f.dmg} dmg${f.isLethal ? ' 💀 KILL' : ''}]`;
      badge.className = `ach-btn-hit-forecast ${f.isLethal ? 'ach-lethal' : ''}`;
    } else if (title.includes('finisher')) {
      const f = forecast.finisher;
      badge.textContent = ` [~${f.dmg} dmg${f.isLethal ? ' 💀 KILL' : ''}]`;
      badge.className = `ach-btn-hit-forecast ${f.isLethal ? 'ach-lethal' : ''}`;
    } else if (title.includes('firebomb') || title.includes('bomb')) {
      const f = forecast.bomb;
      badge.textContent = ` [~${f.dmg} dmg${f.isLethal ? ' 💀 KILL' : ''}]`;
      badge.className = `ach-btn-hit-forecast ${f.isLethal ? 'ach-lethal' : ''}`;
    }
  });
}

export function syncCombat() {
  const forecast = calculateCombatForecast(store.crawler);
  lastForecast = forecast;
  if (forecast) {
    annotateCombatButtons(forecast);
  }
}

export function initCombatObserver() {
  if (observer) return;

  // Run on store changes
  store.subscribe((st, evt) => {
    if (evt === 'crawler') {
      syncCombat();
    }
  });

  // Observe DOM for action button renders
  const target = document.getElementById('view') || document.body;
  observer = new MutationObserver(() => {
    if (store.crawler?.enc) {
      syncCombat();
    }
  });

  observer.observe(target, { childList: true, subtree: true });
  syncCombat();
}

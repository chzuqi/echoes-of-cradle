/* ============================================================
 * 《星轨回响：母星远征号》v0.6 精炼高压版主引擎
 * 3 艘差异化初始小船 + 逐格船体扩建 + 8 类零重叠核心舱室 + 6 枚流派芯片
 * 精锐 4 人船员小队 + 太空蜂群/舰内工蜂分工 + 蓄力红线死光破招打断
 * ============================================================ */

(() => {
  const {
    FULL_HULL_COORDS,
    STARTER_SHIPS,
    ROOM_TYPES,
    CREW_TEMPLATES,
    RELICS,
    BANTER,
    ZONES,
    EVENTS,
    ENEMY_TEMPLATES,
    SWARM_ENEMIES,
    ZONE_WAVES
  } = window.GAME_DATA;
  const { ShipGrid, DIRS } = window.ShipModel;
  const SFX = window.SFX;

  // DOM References
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const canvasWrap = document.getElementById('canvas-wrap');
  const overlayLayer = document.getElementById('overlay-layer');
  const bottomBar = document.getElementById('bottom-bar');
  const commLogEl = document.getElementById('comm-log');
  const crewRosterEl = document.getElementById('crew-roster');
  const relicTrayEl = document.getElementById('relic-tray');

  const hudZone = document.getElementById('hud-zone');
  const hudClues = document.getElementById('hud-clues');
  const hudScrap = document.getElementById('hud-scrap');
  const hudFuel = document.getElementById('hud-fuel');
  const btnMute = document.getElementById('btn-mute');
  const btnRestart = document.getElementById('btn-restart');
  const btnSkipBoss = document.getElementById('btn-skip-boss');
  const btnAddScrap = document.getElementById('btn-add-scrap');
  const btnSwarmDemo = document.getElementById('btn-swarm-demo');
  const btnChatSkit = document.getElementById('btn-chat-skit');

  let W = 436;
  let H = 610;
  let dpr = window.devicePixelRatio || 1;

  function resizeCanvas() {
    const rect = canvasWrap.getBoundingClientRect();
    W = Math.max(300, Math.floor(rect.width));
    H = Math.max(420, Math.floor(rect.height));
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);

  const stars = Array.from({ length: 88 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() * 1.6 + 0.4,
    speed: Math.random() * 0.032 + 0.008,
    alpha: Math.random() * 0.65 + 0.25
  }));

  const ambientProps = Array.from({ length: 14 }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 5 + Math.random() * 10,
    speed: 0.012 + Math.random() * 0.022,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 1.2
  }));

  const ALL_BUYABLE_MODULES = [
    'laser',
    'missile',
    'tesla',
    'drone_bay',
    'bot_bay',
    'shield',
    'reactor',
    'maglev'
  ];

  const MAX_CREW = 4;
  const ALL_CREW_IDS = Object.keys(CREW_TEMPLATES);

  let state = null;

  function createInitialState(shipId = 'hive') {
    const shipCfg = STARTER_SHIPS[shipId] || STARTER_SHIPS.hive;
    const playerShip = new ShipGrid(8, 6, false, shipCfg.hullCoords, FULL_HULL_COORDS);
    if (shipId === 'bastion') {
      playerShip.hpMult = 1.25;
    }

    // 中央 2×2 舰桥核心
    playerShip.addRoom(3, 2, 'core');
    playerShip.addRoom(4, 2, 'core');
    playerShip.addRoom(3, 3, 'core');
    playerShip.addRoom(4, 3, 'core');

    // 舰型专属初始舱室（少而精，留出紧张的构筑与扩建空间！）
    for (const r of shipCfg.rooms) {
      playerShip.addRoom(r.x, r.y, r.type);
    }
    playerShip.shield = playerShip.maxShield;

    const crew = shipCfg.crew.map((c) => makeCrew(c.id, c.x, c.y));

    return {
      mode: 'title', // title | dock | map | event | station | battle | loot | victory | gameover
      shipId: shipCfg.id,
      shipConfig: shipCfg,
      zoneIdx: 0,
      scrap: 45, // 紧巴巴的初始预算，够扩建 1~2 格船体或买件小装备！
      fuel: 9,
      clues: 0,
      battlesWon: 0,
      relics: [],
      usedEvents: new Set(),
      inventory: [...shipCfg.inventory], // 仅送 1 个流派核心模块，绝不胡乱塞大杂烩！
      selectedInvIdx: shipCfg.inventory.length > 0 ? 0 : -1,
      relocateMode: false,
      dockDrag: null,

      playerShip,
      crew,
      selectedCrewId: null,
      draggingCrew: null,
      dragPos: { x: 0, y: 0 },
      dragPreviewPath: null,
      manualSlowMo: false,
      overdriveCharge: 25, // 低初始过载，需靠激战与打断蓄力攒满！
      overdriveTimer: 0,

      zoneMap: null,
      currentNode: null,

      // Battle data
      enemyShip: null,
      enemyTemplate: null,
      enemyChargeTimer: 6.5,
      enemyCharge: null, // { sourceCell, targetCell, timer, maxTimer, dmgTaken, threshold, beamDamage }
      focusEnemyKey: null,
      focusSwarmId: null,
      swarmEnemies: [],
      allyDrones: [],
      miniBots: [],
      scrapDrops: [],
      waveList: [],
      waveIdx: 0,
      spawnQueue: [],
      spawnTimer: 0,
      bossEscortTimer: 8,
      waveBanner: null,
      killCount: 0,
      comboCount: 0,
      comboTimer: 0,
      projectiles: [],
      particles: [],
      floatingTexts: [],
      detachedDebris: [],
      boarders: [],
      hazardTimer: 8.5,
      boarderTimer: 10,
      battleTime: 0,
      shakeTimer: 0,
      shakeMag: 0,
      warpFlash: 0,
      skitIdx: 0,

      banterCooldowns: {},
      globalBanterCd: 0
    };
  }

  function makeCrew(templateId, gx, gy) {
    const t = CREW_TEMPLATES[templateId];
    return {
      id: `${templateId}_${Math.random().toString(36).slice(2, 6)}`,
      templateId,
      name: t.name,
      role: t.role,
      emoji: t.emoji,
      color: t.color,
      speed: t.speed,
      repairMult: t.repairMult,
      weaponMult: t.weaponMult,
      shieldMult: t.shieldMult,
      combatPower: t.combatPower,
      fireImmune: t.fireImmune,
      perkTag: t.perkTag,
      gx,
      gy,
      x: gx,
      y: gy,
      path: [],
      targetKey: ShipGrid.key(gx, gy),
      playerOrdered: false,
      hp: 100,
      maxHp: 100,
      bobPhase: Math.random() * Math.PI * 2,
      bubbleText: '',
      bubbleTimer: 0,
      actionState: 'idle',
      attackCd: 0,
      pulseCd: 3.2
    };
  }

  function hasRelic(id) {
    return state && state.relics.includes(id);
  }

  function grantRelic(relicId) {
    if (!state || !RELICS[relicId]) return false;
    if (state.relics.includes(relicId)) {
      state.scrap += 55;
      addCommLog('🔩 芯片折算', '#ffd166', `已有【${RELICS[relicId].name}】，提炼为 55 废料！`);
      return false;
    }
    state.relics.push(relicId);
    if (relicId === 'prism_reflector') {
      state.playerShip.bonusShieldFlat += 20;
      state.playerShip.recomputeMaxShield();
      state.playerShip.shield = Math.min(state.playerShip.maxShield, state.playerShip.shield + 20);
    }
    SFX.relic();
    const r = RELICS[relicId];
    addCommLog('⚡ 芯片上线', r.color, `装备【${r.icon} ${r.name}】：${r.desc}`);
    addFloatingText(W / 2, H * 0.34, `⚡ 获得芯片：${r.icon} ${r.name}`, r.color, true);
    triggerBanter('relicGet');
    updateHUD();
    return true;
  }

  function grantRandomRelic() {
    const unowned = Object.keys(RELICS).filter((id) => !state.relics.includes(id));
    if (unowned.length === 0) {
      state.scrap += 60;
      addCommLog('🔩 全芯片满编', '#ffd166', '6 枚核心芯片全部集齐，折算 60 废料！');
      return null;
    }
    const pick = unowned[Math.floor(Math.random() * unowned.length)];
    grantRelic(pick);
    return pick;
  }

  // ============================================================
  // 垃圾话通讯系统 (Banter Engine + 群口相声)
  // ============================================================
  function addCommLog(speaker, color, text) {
    const div = document.createElement('div');
    div.className = 'comm-item';
    div.style.borderLeftColor = color || '#38e8ff';
    div.innerHTML = `<span class="speaker" style="color:${color || '#38e8ff'}">${speaker}：</span>${text}`;
    commLogEl.prepend(div);
    while (commLogEl.children.length > 34) {
      commLogEl.removeChild(commLogEl.lastChild);
    }
  }

  function speakCrew(crewMember, text, duration = 3.8) {
    if (!crewMember || !text) return;
    crewMember.bubbleText = text;
    crewMember.bubbleTimer = duration;
    addCommLog(`${crewMember.emoji} ${crewMember.name}`, crewMember.color, text);
    SFX.blip();
  }

  function playRandomSkit() {
    if (!state || !BANTER.skits || BANTER.skits.length === 0) return;
    const owned = new Set(state.crew.map((c) => c.templateId));
    let matching = BANTER.skits.filter((skit) => skit.some((line) => owned.has(line.who)));
    if (matching.length === 0) matching = BANTER.skits;
    const chosen = matching[state.skitIdx % matching.length];
    state.skitIdx += 1;

    chosen.forEach((line, idx) => {
      setTimeout(() => {
        if (!state) return;
        const member = state.crew.find((c) => c.templateId === line.who) || state.crew[idx % state.crew.length];
        if (member) speakCrew(member, line.text, 4.2);
      }, idx * 1450);
    });
  }

  function triggerBanter(eventKey, preferredTemplateId = null, force = false) {
    if (!state) return;
    const now = performance.now() / 1000;
    const last = state.banterCooldowns[eventKey] || 0;
    if (!force && (now - last < 6.5 || state.globalBanterCd > 0)) return;

    const pool = BANTER[eventKey];
    if (!pool) return;

    if (Array.isArray(pool)) {
      pool.forEach((line, idx) => {
        setTimeout(() => {
          if (!state) return;
          const member =
            state.crew.find((c) => c.templateId === line.who) || state.crew[idx % state.crew.length];
          if (member) speakCrew(member, line.text, 4.2);
          else addCommLog('📡 舰桥通讯', '#38e8ff', line.text);
        }, idx * 1350);
      });
      state.banterCooldowns[eventKey] = now;
      state.globalBanterCd = 2.0;
      return;
    }

    let candidates = state.crew.filter((c) => pool[c.templateId] && pool[c.templateId].length > 0);
    if (preferredTemplateId) {
      const pref = candidates.find((c) => c.templateId === preferredTemplateId);
      if (pref) candidates = [pref];
    }
    if (candidates.length === 0) return;

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    const lines = pool[chosen.templateId];
    const line = lines[Math.floor(Math.random() * lines.length)];
    speakCrew(chosen, line, 3.8);
    state.banterCooldowns[eventKey] = now;
    state.globalBanterCd = 2.0;
  }

  // ============================================================
  // 4 大星域 2D 分支节点星图生成器
  // ============================================================
  function generateZoneMap(zoneIdx) {
    const layers = [];
    if (zoneIdx < 3) {
      const nextNames = ['霓虹自律星云', '炽焰恒星日冕', 'Final Zone · 静默之眼'];
      layers.push([{ id: 'L0_0', layer: 0, type: 'start', label: '跃迁入口', icon: '🌀', visited: true, links: [0, 1] }]);
      layers.push([
        { id: 'L1_0', layer: 1, type: 'battle', label: '蜂群截击战', icon: '⚔️', visited: false, links: [0, 1] },
        { id: 'L1_1', layer: 1, type: 'event', label: '未知信号', icon: '❓', visited: false, links: [1, 2] }
      ]);
      layers.push([
        { id: 'L2_0', layer: 2, type: 'event', label: '远古线索', icon: '📡', visited: false, links: [0] },
        { id: 'L2_1', layer: 2, type: 'station', label: '星际改装坞', icon: '🛠️', visited: false, links: [0, 1] },
        { id: 'L2_2', layer: 2, type: 'battle', label: '高压蜂潮', icon: '☄️', visited: false, links: [1] }
      ]);
      layers.push([
        { id: 'L3_0', layer: 3, type: 'battle', label: '星门守卫群', icon: '⚔️', visited: false, links: [0] },
        { id: 'L3_1', layer: 3, type: 'station', label: '补给改装站', icon: '🛠️', visited: false, links: [0] }
      ]);
      layers.push([
        {
          id: 'L4_0',
          layer: 4,
          type: 'gate',
          label: `跃迁 → ${nextNames[zoneIdx]}`,
          icon: '🌌',
          visited: false,
          links: []
        }
      ]);
    } else {
      layers.push([{ id: 'F0_0', layer: 0, type: 'start', label: '奇点边缘', icon: '👁️', visited: true, links: [0, 1] }]);
      layers.push([
        { id: 'F1_0', layer: 1, type: 'event', label: '最后记忆体', icon: '🧩', visited: false, links: [0, 1] },
        { id: 'F1_1', layer: 1, type: 'station', label: '远古决战坞', icon: '🛠️', visited: false, links: [0, 1] }
      ]);
      layers.push([
        { id: 'F2_0', layer: 2, type: 'battle', label: '圣殿卫队群', icon: '⚔️', visited: false, links: [0] },
        { id: 'F2_1', layer: 2, type: 'event', label: '前代补给仓', icon: '🚩', visited: false, links: [0] }
      ]);
      layers.push([
        { id: 'F3_0', layer: 3, type: 'boss', label: '终极Boss · 归零架构师', icon: '👑', visited: false, links: [] }
      ]);
    }
    return { zoneIdx, layers };
  }

  // ============================================================
  // 网格布局坐标换算
  // ============================================================
  function getPlayerLayout() {
    const isDock = state.mode === 'dock';
    const cols = state.playerShip.cols;
    const rows = state.playerShip.rows;
    const tileSize = isDock
      ? Math.max(34, Math.min(48, Math.floor((W - 24) / cols), Math.floor((H - 104) / rows)))
      : Math.max(30, Math.min(44, Math.floor((W - 24) / cols), Math.floor((H - 220) / rows)));
    const gridW = tileSize * cols;
    const gridH = tileSize * rows;
    const ox = Math.floor((W - gridW) / 2);
    const oy = isDock
      ? Math.floor((H - gridH) / 2) + 16
      : Math.floor(H - gridH - 22);
    return { ox, oy, tileSize, gridW, gridH };
  }

  function getEnemyLayout() {
    if (!state.enemyShip) return null;
    const cols = state.enemyShip.cols;
    const tileSize =
      cols >= 7
        ? Math.max(30, Math.min(42, Math.floor((W - 30) / cols)))
        : Math.max(34, Math.min(44, Math.floor((W - 56) / cols)));
    const gridW = tileSize * cols;
    const gridH = tileSize * state.enemyShip.rows;
    const ox = Math.floor((W - gridW) / 2);
    const oy = 42;
    return { ox, oy, tileSize, gridW, gridH };
  }

  function cellCenter(layout, gx, gy) {
    return {
      x: layout.ox + (gx + 0.5) * layout.tileSize,
      y: layout.oy + (gy + 0.5) * layout.tileSize
    };
  }

  function screenToGrid(layout, sx, sy) {
    const gx = Math.floor((sx - layout.ox) / layout.tileSize);
    const gy = Math.floor((sy - layout.oy) / layout.tileSize);
    return { gx, gy };
  }

  // ============================================================
  // HUD、船员档案、芯片槽与底部栏
  // ============================================================
  function updateHUD() {
    const zone = ZONES[state.zoneIdx];
    hudZone.textContent =
      state.mode === 'title'
        ? '🌍 母星轨道港'
        : `${state.shipConfig.icon}${state.shipConfig.short} · ${zone.name}`;
    hudClues.textContent = `🧩 ${state.clues}/4`;
    hudScrap.textContent = `🔩 ${state.scrap}`;
    hudFuel.textContent = `⛽ ${state.fuel}`;
    renderRoster();
    renderRelics();
  }

  function renderRoster() {
    crewRosterEl.innerHTML = '';
    // 舰体被动卡置顶显示
    const shipBadge = document.createElement('div');
    shipBadge.className = 'roster-item';
    shipBadge.style.borderColor = `${state.shipConfig.color}66`;
    shipBadge.innerHTML = `
      <div class="roster-avatar" style="background:${state.shipConfig.color}22;border:1px solid ${state.shipConfig.color}">${state.shipConfig.icon}</div>
      <div style="min-width:0;flex:1;">
        <div><strong>${state.shipConfig.name}</strong> · <span style="color:#7ceeff">${state.playerShip.hullMask.size}/38格</span></div>
        <div class="roster-perk" style="color:${state.shipConfig.color}">★ ${state.shipConfig.passiveTitle}</div>
        <div class="roster-desc">${state.shipConfig.passiveDesc}</div>
      </div>
    `;
    crewRosterEl.appendChild(shipBadge);

    for (const c of state.crew) {
      const div = document.createElement('div');
      div.className = 'roster-item';
      const cell = state.playerShip.getCell(c.gx, c.gy);
      const roomName = cell ? ROOM_TYPES[cell.type].short : '走廊';
      div.innerHTML = `
        <div class="roster-avatar" style="background:${c.color}28;border:1px solid ${c.color}">${c.emoji}</div>
        <div style="min-width:0;flex:1;">
          <div><strong>${c.name}</strong> · <span style="color:${c.color}">${c.role}</span></div>
          <div class="roster-perk" style="color:${c.color}">★ ${c.perkTag}</div>
          <div class="roster-desc">当前：${roomName}（小队 ${state.crew.length}/${MAX_CREW}）</div>
        </div>
      `;
      crewRosterEl.appendChild(div);
    }
  }

  function renderRelics() {
    if (!relicTrayEl) return;
    relicTrayEl.innerHTML = '';
    if (state.relics.length === 0) {
      relicTrayEl.innerHTML = `<div class="tiny-hint" style="margin:0;">暂无芯片（精英连胜 / 星门 / 奇遇获取）</div>`;
      return;
    }
    for (const rid of state.relics) {
      const r = RELICS[rid];
      if (!r) continue;
      const chip = document.createElement('div');
      chip.className = 'relic-chip';
      chip.style.borderColor = r.color;
      chip.title = `${r.name}：${r.desc}`;
      chip.innerHTML = `<span>${r.icon}</span><span>${r.name}</span>`;
      relicTrayEl.appendChild(chip);
    }
  }

  let battleBarCache = null;

  function renderBottomBar() {
    if (state.mode === 'battle') {
      updateBattleBottomBar(true);
      return;
    }

    battleBarCache = null;
    bottomBar.innerHTML = '';

    if (state.mode === 'dock') {
      const invRow = document.createElement('div');
      invRow.className = 'bar-scroll';

      if (state.inventory.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:12px;color:#8aa3c7;padding:8px 4px;';
        empty.textContent = `背包已清空 · 点船外 🔒 蓝图格可花 ${state.playerShip.getExpandCost()}🔩 扩建新船体！`;
        invRow.appendChild(empty);
      } else {
        state.inventory.forEach((typeId, idx) => {
          const cfg = ROOM_TYPES[typeId];
          const btn = document.createElement('button');
          btn.className = 'mod-btn' + (!state.relocateMode && state.selectedInvIdx === idx ? ' selected' : '');
          btn.innerHTML = `<span class="m-icon">${cfg.icon}</span><span>${cfg.short}</span><span class="m-cost">${cfg.tag || '拖入/点放'}</span>`;
          btn.title = `${cfg.name}：${cfg.desc}`;
          btn.addEventListener('pointerdown', (e) => {
            if (e.button !== undefined && e.button !== 0) return;
            state.relocateMode = false;
            state.selectedInvIdx = idx;
            startDockDrag({
              source: 'inventory',
              invIdx: idx,
              type: typeId,
              startX: e.clientX,
              startY: e.clientY,
              curX: e.clientX,
              curY: e.clientY,
              moved: false,
              hoverCell: null
            });
          });
          invRow.appendChild(btn);
        });
      }
      bottomBar.appendChild(invRow);

      const actRow = document.createElement('div');
      actRow.className = 'bar-row';

      // ♻️ 熔炼选中模块（拒绝背包堆杂物，直接换废料扩建船体！）
      const selMod =
        state.inventory.length > 0 && state.selectedInvIdx >= 0
          ? ROOM_TYPES[state.inventory[state.selectedInvIdx]]
          : null;
      if (selMod) {
        const refund = Math.max(10, Math.round(selMod.cost * 0.55));
        const btnSell = document.createElement('button');
        btnSell.className = 'action-btn warn';
        btnSell.textContent = `♻️ 熔炼 (+${refund}🔩)`;
        btnSell.title = `熔炼【${selMod.name}】换取废料，用来扩建船体或买核心并舱件`;
        btnSell.onclick = () => {
          state.inventory.splice(state.selectedInvIdx, 1);
          if (state.selectedInvIdx >= state.inventory.length) {
            state.selectedInvIdx = state.inventory.length - 1;
          }
          state.scrap += refund;
          SFX.coin();
          addFloatingText(W / 2, H * 0.52, `♻️ 熔炼 ${selMod.short} +${refund}🔩`, '#ffd166', true);
          updateHUD();
          renderBottomBar();
        };
        actRow.appendChild(btnSell);
      } else {
        const btnReloc = document.createElement('button');
        btnReloc.className = 'action-btn' + (state.relocateMode ? ' active' : '');
        btnReloc.textContent = state.relocateMode ? '✅ 点舱收回' : '📦 收回舱室';
        btnReloc.onclick = () => {
          state.relocateMode = !state.relocateMode;
          renderBottomBar();
        };
        actRow.appendChild(btnReloc);
      }

      const needHeal = state.playerShip.getAliveCells().some((c) => c.hp < c.maxHp);
      const btnRepair = document.createElement('button');
      btnRepair.className = 'action-btn warn';
      btnRepair.textContent = needHeal ? '🔧 修船(18🔩)' : '✨ 满血';
      btnRepair.disabled = !needHeal || state.scrap < 18;
      btnRepair.onclick = () => {
        if (state.scrap >= 18 && needHeal) {
          state.scrap -= 18;
          state.playerShip.fullRepair();
          SFX.weld();
          addFloatingText(W / 2, H / 2, '全船修复完毕！', '#42f59b', true);
          updateHUD();
          renderBottomBar();
        }
      };

      const btnMap = document.createElement('button');
      btnMap.className = 'action-btn go';
      btnMap.textContent = '🗺️ 星图跃迁';
      btnMap.onclick = () => openMapOverlay();

      actRow.append(btnRepair, btnMap);
      bottomBar.appendChild(actRow);
    } else {
      bottomBar.innerHTML = `<div style="margin:auto;font-size:12px;color:#8aa3c7;text-align:center;">
        📡 航行通讯中……请在上方界面做出舰长决策
      </div>`;
    }
  }

  function updateBattleBottomBar(forceRebuild = false) {
    if (state.mode !== 'battle') return;

    const needRebuild =
      forceRebuild ||
      !battleBarCache ||
      battleBarCache.root !== bottomBar ||
      battleBarCache.crewIds.length !== state.crew.length ||
      battleBarCache.crewIds.some((id, i) => id !== state.crew[i].id) ||
      !bottomBar.contains(battleBarCache.btnOverdrive);

    if (needRebuild) {
      bottomBar.innerHTML = '';

      const crewRow = document.createElement('div');
      crewRow.className = 'bar-row';
      const crewButtons = [];

      for (const c of state.crew) {
        const btn = document.createElement('button');
        btn.className = 'crew-card-btn';
        const titleSpan = document.createElement('span');
        titleSpan.style.fontSize = '13px';
        titleSpan.textContent = `${c.emoji} ${c.name}`;
        const stateSpan = document.createElement('span');
        stateSpan.className = 'c-state';
        btn.append(titleSpan, stateSpan);
        btn.onclick = () => {
          state.selectedCrewId = state.selectedCrewId === c.id ? null : c.id;
          updateBattleBottomBar(false);
        };
        crewRow.appendChild(btn);
        crewButtons.push({ id: c.id, btn, stateSpan });
      }
      bottomBar.appendChild(crewRow);

      const ctrlRow = document.createElement('div');
      ctrlRow.className = 'bar-row';

      const btnOverdrive = document.createElement('button');
      btnOverdrive.onclick = () => {
        if (state.overdriveCharge >= 100 && state.overdriveTimer <= 0) {
          activateOverdrive();
          updateBattleBottomBar(false);
        }
      };

      const btnSlow = document.createElement('button');
      btnSlow.style.flex = '0.48';
      btnSlow.onclick = () => {
        state.manualSlowMo = !state.manualSlowMo;
        updateBattleBottomBar(false);
      };

      ctrlRow.append(btnOverdrive, btnSlow);
      bottomBar.appendChild(ctrlRow);

      battleBarCache = {
        root: bottomBar,
        crewIds: state.crew.map((c) => c.id),
        crewButtons,
        btnOverdrive,
        btnSlow
      };
    }

    for (let i = 0; i < state.crew.length; i++) {
      const c = state.crew[i];
      const entry = battleBarCache.crewButtons[i];
      if (!entry) continue;
      const cell = state.playerShip.getCell(c.gx, c.gy);
      const stateLabel =
        c.actionState === 'moving'
          ? c.templateId === 'hamster'
            ? '⚡滚轮发电'
            : '🏃奔跑中'
          : c.actionState === 'fighting'
          ? '⚔️打虫'
          : c.actionState === 'repairing'
          ? '🧯灭火/修'
          : cell && cell.type !== 'corridor'
          ? `驻守·${ROOM_TYPES[cell.type].short}`
          : '走廊待命';
      entry.btn.className = 'crew-card-btn' + (state.selectedCrewId === c.id ? ' selected' : '');
      entry.stateSpan.textContent = stateLabel;
    }

    const ready = state.overdriveCharge >= 100;
    battleBarCache.btnOverdrive.className = 'action-btn ' + (ready ? 'go' : 'warn');
    battleBarCache.btnOverdrive.textContent =
      state.overdriveTimer > 0
        ? `⚡ 过载狂飙 (${state.overdriveTimer.toFixed(1)}s)`
        : ready
        ? '🐝 释放蜂群过载冲击！(满)'
        : `⚡ 核心过载 (${Math.floor(state.overdriveCharge)}%)`;

    battleBarCache.btnSlow.className = 'action-btn' + (state.manualSlowMo ? ' active' : '');
    battleBarCache.btnSlow.textContent = state.manualSlowMo ? '▶ 原速' : '⏱ 0.25x';
  }

  function activateOverdrive() {
    state.overdriveCharge = 0;
    state.overdriveTimer = 5.2;
    state.playerShip.shield = Math.min(state.playerShip.maxShield, state.playerShip.shield + 30);
    SFX.merge();
    triggerShake(0.3, 7.5);
    addFloatingText(W / 2, H * 0.54, '🐝 蜂群过载冲击波！全炮加速 + 黄金狂蜂出击！', '#ffbe3b', true);

    const pLayout = getPlayerLayout();
    const waveCx = pLayout.ox + pLayout.gridW / 2;
    const waveCy = pLayout.oy + pLayout.gridH * 0.32;
    state.particles.push({
      ring: true,
      x: waveCx,
      y: waveCy,
      r: 20,
      maxR: 280,
      color: '#ffbe3b',
      life: 0.45,
      maxLife: 0.45
    });

    for (const u of [...state.swarmEnemies]) {
      u.y = Math.max(48, u.y - 45);
      damageSwarmEnemy(u, 22, '#ffbe3b', false);
    }

    const droneBonus = state.shipId === 'hive' ? 5 : 3;
    for (let i = 0; i < droneBonus; i++) {
      const role = i === 0 ? 'bomber' : i === 1 ? 'interceptor' : 'attacker';
      spawnAllyDrone(waveCx + (i - (droneBonus - 1) / 2) * 26, waveCy, role, true);
    }

    const speaker = state.crew.find((c) => c.templateId === 'shiba') || state.crew[0];
    if (speaker) speakCrew(speaker, '功率拉满！冲散对面阵型，抢占先机！！', 3.4);
  }

  // ============================================================
  // Overlay 界面系统（3 舰型选船 / SVG星图 / 事件 / 商店 / 三选一 / 招人二选一）
  // ============================================================
  function hideOverlay() {
    overlayLayer.classList.add('hidden');
    overlayLayer.innerHTML = '';
  }

  function showTitleOverlay() {
    state.mode = 'title';
    state.dockDrag = null;
    dragGhostEl.classList.add('hidden');
    updateHUD();
    renderBottomBar();
    overlayLayer.classList.remove('hidden');

    const shipsHtml = Object.values(STARTER_SHIPS)
      .map((s) => {
        const roomIcons = s.rooms.map((r) => `${ROOM_TYPES[r.type].icon}${ROOM_TYPES[r.type].short}`).join(' + ');
        const crewIcons = s.crew.map((c) => `${CREW_TEMPLATES[c.id].emoji}${CREW_TEMPLATES[c.id].name}`).join(' · ');
        return `
          <button class="ship-pick-card" data-ship-id="${s.id}" style="border-color:${s.color}66;">
            <div class="sp-head">
              <span class="sp-icon">${s.icon}</span>
              <div>
                <div class="sp-name" style="color:${s.color}">${s.name}</div>
                <div class="sp-tag">${s.tagline}</div>
              </div>
            </div>
            <div class="sp-meta">初始：${roomIcons} ｜ 船员：${crewIcons}</div>
            <div class="sp-passive">★ ${s.passiveTitle}：${s.passiveDesc}</div>
          </button>
        `;
      })
      .join('');

    overlayLayer.innerHTML = `
      <div class="modal-card" style="margin:0;">
        <div class="tag-row">
          <span class="mini-tag">紧凑小艇→扩建巨舰</span>
          <span class="mini-tag">8核心舱零杂乱</span>
          <span class="mini-tag">红线死光打断</span>
        </div>
        <h2>🌍 选择你的初始远征舰</h2>
        <p style="margin-bottom:10px;">开局仅开放 <strong>13~14 格紧凑船体</strong>，赢战赚废料点击船外 <strong>🔒 蓝图格</strong> 一步步扩建成 38 格巨舰！战斗中务必及时 <strong>🎯 集火打断敌方红色蓄力死光</strong>！</p>
        <div class="ship-pick-list">${shipsHtml}</div>
      </div>
    `;

    overlayLayer.querySelectorAll('[data-ship-id]').forEach((btn) => {
      btn.onclick = () => {
        const sid = btn.dataset.shipId;
        commLogEl.innerHTML = '';
        state = createInitialState(sid);
        SFX.warp();
        state.warpFlash = 0.7;
        state.mode = 'dock';
        state.zoneMap = generateZoneMap(0);
        state.currentNode = state.zoneMap.layers[0][0];
        hideOverlay();
        updateHUD();
        renderBottomBar();
        addCommLog(
          '🚀 舰体启航',
          state.shipConfig.color,
          `已选择【${state.shipConfig.name}】！先拖入背包模块并舱，或点击船外 🔒 蓝图格扩建甲板！`
        );
        triggerBanter('launch', null, true);
      };
    });
  }

  function openMapOverlay() {
    state.mode = 'map';
    state.dockDrag = null;
    dragGhostEl.classList.add('hidden');
    updateHUD();
    renderBottomBar();
    const zone = ZONES[state.zoneIdx];
    const map = state.zoneMap;
    const cur = state.currentNode;
    const nextLayerIdx = cur.layer + 1;

    overlayLayer.classList.remove('hidden');

    let rowsHtml = '';
    map.layers.forEach((layerNodes, lIdx) => {
      let nodesHtml = '';
      layerNodes.forEach((node, nIdx) => {
        const isCurrent = cur.id === node.id;
        const isAvailable = lIdx === nextLayerIdx && cur.links.includes(nIdx);
        const cls = [
          'map-node',
          node.visited && !isCurrent ? 'visited' : '',
          isCurrent ? 'current' : '',
          isAvailable ? 'available' : '',
          node.type === 'boss' ? 'boss-node' : ''
        ]
          .filter(Boolean)
          .join(' ');
        nodesHtml += `
          <div class="${cls}" data-layer="${lIdx}" data-idx="${nIdx}" id="mnode_${lIdx}_${nIdx}">
            <span class="node-icon">${node.icon}</span>
            <div class="node-label">${node.label}</div>
          </div>
        `;
      });
      rowsHtml += `<div class="map-row">${nodesHtml}</div>`;
    });

    const zoneStepsHtml = ZONES.map(
      (z, i) =>
        `<span class="zone-step ${i === state.zoneIdx ? 'active' : i < state.zoneIdx ? 'done' : ''}">${i + 1}.${z.name.slice(0, 4)}</span>`
    ).join('');

    overlayLayer.innerHTML = `
      <div class="modal-card" style="margin:0;">
        <div class="map-header">
          <h2 style="margin:0;font-size:16px;color:${zone.accent};">${zone.badge}</h2>
          <button id="btn-back-dock" class="icon-btn" style="width:auto;padding:0 10px;font-size:12px;">🛠️ 回船坞扩建</button>
        </div>
        <div class="zone-progress">${zoneStepsHtml}</div>
        <div class="map-subtitle">${zone.subtitle}<br><span style="color:#ffbe3b;">环境特性：${zone.hazardDesc}</span></div>
        <div class="map-stage">
          <svg class="map-lines" id="map-svg-lines"></svg>
          <div class="map-layers" id="map-layers-box">${rowsHtml}</div>
        </div>
      </div>
    `;

    requestAnimationFrame(() => {
      const svg = document.getElementById('map-svg-lines');
      const box = document.getElementById('map-layers-box');
      if (!svg || !box) return;
      const boxRect = box.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${boxRect.width} ${boxRect.height}`);
      let linesSvg = '';
      map.layers.forEach((layerNodes, lIdx) => {
        if (lIdx >= map.layers.length - 1) return;
        layerNodes.forEach((node, nIdx) => {
          const elA = document.getElementById(`mnode_${lIdx}_${nIdx}`);
          if (!elA) return;
          const rA = elA.getBoundingClientRect();
          const ax = rA.left - boxRect.left + rA.width / 2;
          const ay = rA.top - boxRect.top + rA.height / 2;
          for (const targetIdx of node.links) {
            const elB = document.getElementById(`mnode_${lIdx + 1}_${targetIdx}`);
            if (!elB) continue;
            const rB = elB.getBoundingClientRect();
            const bx = rB.left - boxRect.left + rB.width / 2;
            const by = rB.top - boxRect.top + rB.height / 2;
            const isActivePath = cur.id === node.id;
            linesSvg += `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="${
              isActivePath ? '#38e8ff' : 'rgba(130,175,235,0.28)'
            }" stroke-width="${isActivePath ? 2.5 : 1.5}" stroke-dasharray="${isActivePath ? '' : '4 4'}" />`;
          }
        });
      });
      svg.innerHTML = linesSvg;
    });

    document.getElementById('btn-back-dock').onclick = () => {
      state.mode = 'dock';
      hideOverlay();
      renderBottomBar();
    };

    overlayLayer.querySelectorAll('.map-node.available').forEach((el) => {
      el.onclick = () => {
        const l = Number(el.dataset.layer);
        const idx = Number(el.dataset.idx);
        jumpToNode(map.layers[l][idx]);
      };
    });
  }

  function jumpToNode(node) {
    if (state.fuel > 0) {
      state.fuel -= 1;
    } else {
      const core = state.playerShip.getCore();
      if (core) state.playerShip.syncCoreHp(Math.max(20, core.hp - 18));
      addCommLog('⚠️ 航行警告', '#ff3e7f', '燃料耗尽！强行抽干核心余能完成跃迁！');
    }

    node.visited = true;
    state.currentNode = node;
    SFX.warp();
    state.warpFlash = 0.85;
    updateHUD();

    if (node.type === 'battle') {
      startBattleForZone(state.zoneIdx, false);
    } else if (node.type === 'event') {
      openEventOverlay();
    } else if (node.type === 'station') {
      openStationOverlay();
    } else if (node.type === 'gate') {
      state.zoneIdx += 1;
      state.fuel += 4;
      // 每跨一个星域免费扩建 +3 格新船体甲板！
      const grown = state.playerShip.expandFreeTiles(3);
      state.zoneMap = generateZoneMap(state.zoneIdx);
      state.currentNode = state.zoneMap.layers[0][0];
      updateHUD();
      addCommLog(
        '🌌 跨星域扩建',
        ZONES[state.zoneIdx].accent,
        `跃迁进入【${ZONES[state.zoneIdx].name}】！星门工程队免费为你扩建 +${grown.length} 格新船体甲板！`
      );
      if (state.zoneIdx === 1) triggerBanter('zone2', null, true);
      if (state.zoneIdx === 2) triggerBanter('zone3', null, true);
      if (state.zoneIdx === 3) triggerBanter('zone4', null, true);
      openRelicDraftOverlay(`🌌 抵达 ${ZONES[state.zoneIdx].name} · 星门超频芯片`);
    } else if (node.type === 'boss') {
      startBattleForZone(3, true);
    }
  }

  function openEventOverlay() {
    state.mode = 'event';
    renderBottomBar();
    let candidates = EVENTS.filter((e) => e.zone === state.zoneIdx && !state.usedEvents.has(e.id));
    if (candidates.length === 0) candidates = EVENTS.filter((e) => !state.usedEvents.has(e.id));
    if (candidates.length === 0) candidates = EVENTS;
    const ev = candidates[Math.floor(Math.random() * candidates.length)];
    state.usedEvents.add(ev.id);

    overlayLayer.classList.remove('hidden');
    let choicesHtml = '';
    ev.choices.forEach((ch, idx) => {
      choicesHtml += `
        <button class="btn-choice" data-idx="${idx}">
          <span>👉 ${ch.label}</span>
          <small>${ch.sub}</small>
        </button>
      `;
    });

    overlayLayer.innerHTML = `
      <div class="modal-card">
        <div class="tag-row">
          <span class="mini-tag">${ZONES[state.zoneIdx].badge}</span>
          ${ev.clue ? '<span class="mini-tag" style="color:#d8a6ff;border-color:#d8a6ff;">🧩 含母星真相线索</span>' : ''}
        </div>
        <h2>${ev.title}</h2>
        <p>${ev.body}</p>
        <div>${choicesHtml}</div>
      </div>
    `;

    overlayLayer.querySelectorAll('.btn-choice').forEach((btn) => {
      btn.onclick = () => {
        const ch = ev.choices[Number(btn.dataset.idx)];
        applyEventEffect(ch.effect);
      };
    });
  }

  function applyEventEffect(eff) {
    if (eff.scrap) state.scrap = Math.max(0, state.scrap + eff.scrap);
    if (eff.fuel) state.fuel = Math.max(0, state.fuel + eff.fuel);
    if (eff.clue) state.clues = Math.min(4, state.clues + eff.clue);
    if (eff.module) state.inventory.push(eff.module);
    if (eff.modules) state.inventory.push(...eff.modules);
    if (eff.expandHull) {
      const grown = state.playerShip.expandFreeTiles(eff.expandHull);
      if (grown.length > 0) {
        addFloatingText(W / 2, H * 0.45, `✨ 船体扩建 +${grown.length} 格！`, '#42f59b', true);
      }
    }
    if (state.selectedInvIdx < 0 && state.inventory.length > 0) {
      state.selectedInvIdx = 0;
    }
    if (eff.fullHeal) state.playerShip.fullRepair();
    if (eff.halfHeal) {
      for (const c of state.playerShip.getAliveCells()) {
        const h = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.5));
        if (c.type === 'core') state.playerShip.syncCoreHp(h);
        else c.hp = h;
      }
    }
    if (eff.hullDamage) {
      const alive = state.playerShip.getAliveCells();
      const target = alive[Math.floor(Math.random() * alive.length)];
      if (target) {
        const nextHp = Math.max(10, target.hp - eff.hullDamage);
        if (target.type === 'core') state.playerShip.syncCoreHp(nextHp);
        else target.hp = nextHp;
      }
    }
    if (eff.specificRelic) {
      if (!grantRelic(eff.specificRelic)) grantRandomRelic();
    }
    if (eff.relic) grantRandomRelic();

    if (eff.msg) addCommLog('📡 事件日志', '#d8a6ff', eff.msg);
    SFX.weld();

    if (eff.recruitDraft) {
      if (state.crew.length < MAX_CREW) {
        openRecruitDraftOverlay();
        return;
      } else {
        grantRandomRelic();
      }
    }

    state.mode = 'dock';
    hideOverlay();
    updateHUD();
    renderBottomBar();
  }

  function recruitCrewById(tid) {
    if (state.crew.length >= MAX_CREW) return null;
    if (state.crew.some((c) => c.templateId === tid)) return null;
    const core = state.playerShip.getCore();
    const nc = makeCrew(tid, core.x, core.y);
    state.crew.push(nc);
    const intros = {
      fox: '久等了舰长，我负责把护盾和走廊动线跑明白。',
      bot: '铁盒报到。本机自带防火外壳与 40% 硬抗死光免伤。',
      octopus: '墨博士入职！小船最适合我了，八条触手同时超频周围 4 个舱！',
      hamster: '仓鼠球报到！！快让我绕着走廊跑起来发电！',
      owl: '夜枭已上线。谁敢拉红线蓄力，我一枪暴击打断它。',
      shiba: '汪！柴老板来了，太空小弟们听我口令！',
      raccoon: '废废就位，扩建船体的废料交给我翻倍捡！',
      cat: '阿橘驾到，大炮归我！'
    };
    speakCrew(nc, intros[tid] || '新船员报到！', 4.2);
    updateHUD();
    return nc;
  }

  // 精锐 4 人小队：事件招募时「二选一」精挑细选！
  function openRecruitDraftOverlay() {
    const owned = new Set(state.crew.map((c) => c.templateId));
    const available = ALL_CREW_IDS.filter((id) => !owned.has(id)).sort(() => Math.random() - 0.5).slice(0, 2);
    if (available.length === 0) {
      state.mode = 'dock';
      hideOverlay();
      updateHUD();
      renderBottomBar();
      return;
    }

    state.mode = 'loot';
    renderBottomBar();
    overlayLayer.classList.remove('hidden');

    const cards = available
      .map((id) => {
        const t = CREW_TEMPLATES[id];
        return `
          <button class="draft-card" data-pick-crew="${id}" style="border-color:${t.color}88;">
            <div class="d-top">
              <span class="d-icon">${t.emoji}</span>
              <div>
                <div class="d-name" style="color:${t.color}">${t.name} <span class="d-tag">${t.role}</span></div>
                <div class="d-synergy" style="color:${t.color}">★ ${t.perkTag}</div>
              </div>
            </div>
            <div class="d-desc">${t.desc}</div>
          </button>
        `;
      })
      .join('');

    overlayLayer.innerHTML = `
      <div class="modal-card">
        <div class="tag-row">
          <span class="mini-tag" style="color:#ffd166;border-color:#ffd166;">👥 精锐小队 ${state.crew.length}/${MAX_CREW}</span>
        </div>
        <h2>二选一招募新船员</h2>
        <p style="margin-bottom:10px;">根据你的流派挑选最契合的伙伴入队！</p>
        <div class="draft-list">${cards}</div>
      </div>
    `;

    overlayLayer.querySelectorAll('[data-pick-crew]').forEach((btn) => {
      btn.onclick = () => {
        recruitCrewById(btn.dataset.pickCrew);
        SFX.merge();
        state.mode = 'dock';
        hideOverlay();
        updateHUD();
        renderBottomBar();
      };
    });
  }

  // 智能定向三选一（必保底 1 个能与现有舱室 n+n 并舱的同类件 + 1 火力/蜂群 + 1 辅助，拒绝杂乱大杂烩！）
  function openLootDraftOverlay(rewardScrap, defeatedName, grantRelicAfter = false) {
    state.mode = 'loot';
    renderBottomBar();

    const ownedMergeable = [
      ...new Set(
        state.playerShip
          .getAliveCells()
          .filter((c) => c.type !== 'core' && c.type !== 'corridor' && ROOM_TYPES[c.type].mergeable)
          .map((c) => c.type)
      )
    ];

    const options = [];
    // 槽位 1：定向保底流派并舱件！
    if (ownedMergeable.length > 0) {
      options.push(ownedMergeable[Math.floor(Math.random() * ownedMergeable.length)]);
    }
    // 槽位 2：主力输出/蜂群件
    const offensivePool = ['laser', 'missile', 'tesla', 'drone_bay'].filter((m) => !options.includes(m));
    if (offensivePool.length > 0) {
      options.push(offensivePool[Math.floor(Math.random() * offensivePool.length)]);
    }
    // 槽位 3：防御/续航/动线件
    const supportPool = ['shield', 'bot_bay', 'reactor', 'maglev'].filter((m) => !options.includes(m));
    if (supportPool.length > 0) {
      options.push(supportPool[Math.floor(Math.random() * supportPool.length)]);
    }
    while (options.length < 3) {
      const rem = ALL_BUYABLE_MODULES.filter((m) => !options.includes(m));
      if (rem.length === 0) break;
      options.push(rem[Math.floor(Math.random() * rem.length)]);
    }

    overlayLayer.classList.remove('hidden');
    let cardsHtml = '';
    options.forEach((mId) => {
      const cfg = ROOM_TYPES[mId];
      const canMerge = cfg.mergeable && ownedMergeable.includes(mId);
      cardsHtml += `
        <button class="draft-card ${canMerge ? 'synergy' : ''}" data-pick-mod="${mId}">
          <div class="d-top">
            <span class="d-icon">${cfg.icon}</span>
            <div style="flex:1;">
              <div class="d-name">${cfg.name} <span class="d-tag">${cfg.tag || '模块'}</span></div>
              ${canMerge ? '<div class="d-synergy">✨ 流派契合 · 放入即与现有舱室 n+n 并舱升级！</div>' : ''}
            </div>
          </div>
          <div class="d-desc">${cfg.desc}</div>
        </button>
      `;
    });

    overlayLayer.innerHTML = `
      <div class="modal-card">
        <div class="tag-row">
          <span class="mini-tag" style="color:#42f59b;border-color:#42f59b;">🏆 激战胜利</span>
          <span class="mini-tag" style="color:#ffd166;border-color:#ffd166;">🔩 +${rewardScrap} 废料</span>
          <span class="mini-tag">💥 击落 ${state.killCount} 敌机</span>
        </div>
        <h2>击溃【${defeatedName}】！三选一强化流派</h2>
        <p style="margin-bottom:10px;">优先叠加同类舱室形成 <strong>×2/×3 大并舱</strong>，或直接折现废料回船坞扩建甲板！</p>
        <div class="draft-list">${cardsHtml}</div>
        <button id="btn-skip-draft" class="btn-choice" style="text-align:center;margin-top:4px;opacity:0.88;">
          <span>🔩 折现不要模块（改为 +35 废料去扩建船体！）</span>
        </button>
      </div>
    `;

    const finish = () => {
      if (grantRelicAfter) {
        openRelicDraftOverlay('⚡ 精英连胜奖励 · 三选一流派芯片');
      } else {
        state.mode = 'dock';
        hideOverlay();
        updateHUD();
        renderBottomBar();
      }
    };

    overlayLayer.querySelectorAll('[data-pick-mod]').forEach((btn) => {
      btn.onclick = () => {
        const mId = btn.dataset.pickMod;
        state.inventory.push(mId);
        state.selectedInvIdx = state.inventory.length - 1;
        SFX.weld();
        addCommLog('🎁 战利品', '#42f59b', `挑选了【${ROOM_TYPES[mId].icon} ${ROOM_TYPES[mId].name}】！`);
        finish();
      };
    });

    document.getElementById('btn-skip-draft').onclick = () => {
      state.scrap += 35;
      SFX.coin();
      addCommLog('🔩 废料折现', '#ffd166', '将战利品折算为 +35 废料，准备扩建船体！');
      finish();
    };
  }

  function openRelicDraftOverlay(title) {
    const unowned = Object.keys(RELICS).filter((id) => !state.relics.includes(id));
    if (unowned.length === 0) {
      state.scrap += 60;
      state.mode = 'dock';
      hideOverlay();
      updateHUD();
      renderBottomBar();
      return;
    }

    state.mode = 'loot';
    renderBottomBar();
    const picks = unowned.sort(() => Math.random() - 0.5).slice(0, 3);
    overlayLayer.classList.remove('hidden');

    let cardsHtml = '';
    for (const rid of picks) {
      const r = RELICS[rid];
      cardsHtml += `
        <button class="draft-card relic-card" data-pick-relic="${rid}" style="border-color:${r.color}88;">
          <div class="d-top">
            <span class="d-icon">${r.icon}</span>
            <div>
              <div class="d-name" style="color:${r.color}">${r.name}</div>
              <div class="d-desc" style="margin-top:3px;">${r.desc}</div>
            </div>
          </div>
        </button>
      `;
    }

    overlayLayer.innerHTML = `
      <div class="modal-card">
        <div class="tag-row">
          <span class="mini-tag" style="color:#ffbe3b;border-color:#ffbe3b;">⚡ 核心流派芯片</span>
        </div>
        <h2>${title}</h2>
        <p style="margin-bottom:10px;">永久装备 1 枚构筑芯片，质变你的核心流派！</p>
        <div class="draft-list">${cardsHtml}</div>
      </div>
    `;

    overlayLayer.querySelectorAll('[data-pick-relic]').forEach((btn) => {
      btn.onclick = () => {
        grantRelic(btn.dataset.pickRelic);
        state.mode = 'dock';
        hideOverlay();
        updateHUD();
        renderBottomBar();
      };
    });
  }

  function openStationOverlay() {
    state.mode = 'station';
    renderBottomBar();
    // 精选 4 件在售核心舱室 + 2 名可选船员（不杂乱！）
    const shuffled = [...ALL_BUYABLE_MODULES].sort(() => Math.random() - 0.5).slice(0, 4);
    const availableRelics = Object.keys(RELICS).filter((id) => !state.relics.includes(id));
    const saleRelicId = availableRelics.length > 0 ? availableRelics[Math.floor(Math.random() * availableRelics.length)] : null;
    let soldRelic = false;

    const drawShop = () => {
      const ownedCrew = new Set(state.crew.map((c) => c.templateId));
      const recruitCandidates =
        state.crew.length < MAX_CREW
          ? ALL_CREW_IDS.filter((id) => !ownedCrew.has(id)).slice(0, 2)
          : [];

      let itemsHtml = '';
      shuffled.forEach((mId) => {
        const cfg = ROOM_TYPES[mId];
        const canBuy = state.scrap >= cfg.cost;
        itemsHtml += `
          <div class="shop-item ${canBuy ? '' : 'disabled'}" data-buy-mod="${mId}">
            <div class="s-head">${cfg.icon} ${cfg.name}</div>
            <div class="s-desc">${cfg.desc}</div>
            <div class="s-price">🔩 ${cfg.cost} 废料</div>
          </div>
        `;
      });

      const canHeal = state.scrap >= 20;
      const canFuel = state.scrap >= 15;
      const relicCfg = saleRelicId && !soldRelic ? RELICS[saleRelicId] : null;
      const canRelic = relicCfg && state.scrap >= 55;

      const crewHtml = recruitCandidates
        .map((cid) => {
          const t = CREW_TEMPLATES[cid];
          const ok = state.scrap >= 45;
          return `<button class="btn-choice" data-buy-crew="${cid}" style="border-color:${t.color};${ok ? '' : 'opacity:0.45;'}">
            <span>✨ 招募：${t.emoji} ${t.name}（${t.role}）· 🔩 45</span>
            <small>★ ${t.perkTag}</small>
          </button>`;
        })
        .join('');

      overlayLayer.classList.remove('hidden');
      overlayLayer.innerHTML = `
        <div class="modal-card" style="margin:0;">
          <h2>🛠️ ${ZONES[state.zoneIdx].name} · 精炼改装坞</h2>
          <p style="margin-bottom:8px;">挑最契合流派的舱室并舱，别忘了留废料回船坞点 🔒 扩建新甲板！</p>
          <div class="shop-list">${itemsHtml}</div>
          <div class="shop-list">
            <div class="shop-item ${canHeal ? '' : 'disabled'}" id="buy-heal">
              <div class="s-head">🔧 全船整修</div>
              <div class="s-desc">恢复所有舱室至 100% 耐久</div>
              <div class="s-price">🔩 20 废料</div>
            </div>
            <div class="shop-item ${canFuel ? '' : 'disabled'}" id="buy-fuel">
              <div class="s-head">⛽ 补给 4 燃料</div>
              <div class="s-desc">确保持续跃迁不耗核心血</div>
              <div class="s-price">🔩 15 废料</div>
            </div>
          </div>
          ${
            relicCfg
              ? `<button class="btn-choice" id="buy-relic" style="border-color:${relicCfg.color};${canRelic ? '' : 'opacity:0.45;'}">
                  <span>⚡ 限量芯片：${relicCfg.icon} ${relicCfg.name}（🔩 55）</span>
                  <small>${relicCfg.desc}</small>
                </button>`
              : ''
          }
          ${crewHtml}
          <button id="btn-leave-shop" class="btn-primary">🛠️ 返回船坞扩建 / 装舱</button>
        </div>
      `;

      overlayLayer.querySelectorAll('[data-buy-mod]').forEach((el) => {
        el.onclick = () => {
          const mId = el.dataset.buyMod;
          const cost = ROOM_TYPES[mId].cost;
          if (state.scrap < cost) return;
          state.scrap -= cost;
          state.inventory.push(mId);
          state.selectedInvIdx = state.inventory.length - 1;
          SFX.weld();
          updateHUD();
          drawShop();
        };
      });

      document.getElementById('buy-heal').onclick = () => {
        if (state.scrap < 20) return;
        state.scrap -= 20;
        state.playerShip.fullRepair();
        SFX.weld();
        updateHUD();
        drawShop();
      };

      document.getElementById('buy-fuel').onclick = () => {
        if (state.scrap < 15) return;
        state.scrap -= 15;
        state.fuel += 4;
        SFX.weld();
        updateHUD();
        drawShop();
      };

      const relicBtn = document.getElementById('buy-relic');
      if (relicBtn && relicCfg) {
        relicBtn.onclick = () => {
          if (state.scrap < 55 || soldRelic) return;
          state.scrap -= 55;
          soldRelic = true;
          grantRelic(saleRelicId);
          drawShop();
        };
      }

      overlayLayer.querySelectorAll('[data-buy-crew]').forEach((btn) => {
        btn.onclick = () => {
          if (state.scrap < 45 || state.crew.length >= MAX_CREW) return;
          state.scrap -= 45;
          recruitCrewById(btn.dataset.buyCrew);
          SFX.merge();
          updateHUD();
          drawShop();
        };
      });

      document.getElementById('btn-leave-shop').onclick = () => {
        state.mode = 'dock';
        hideOverlay();
        renderBottomBar();
      };
    };

    drawShop();
  }

  function showEndingOverlay(win) {
    state.mode = win ? 'victory' : 'gameover';
    renderBottomBar();
    overlayLayer.classList.remove('hidden');

    if (win) {
      const perfect = state.clues >= 4;
      const trueEnding = state.clues >= 2;
      const title = perfect
        ? '🌟 完美真结局：摇篮与群星的黎明'
        : trueEnding
        ? '✨ 真结局：摇篮方舟苏醒'
        : '🏆 结局：归零主脑坠落';
      const body = perfect
        ? `你驾驭亲手扩建至 ${state.playerShip.hullMask.size} 格的【${state.shipConfig.name}】击碎了「归零架构师」，并上传全部 4 块黑匣子密钥唤醒了摇篮方舟引擎，母星太阳重燃金光！`
        : trueEnding
        ? `随着「归零架构师」解体，你逆转了星体虹吸协议——母星「摇篮-0」的太阳重新燃起耀眼金光！`
        : `你凭借亲手从小艇扩建而成的钢铁战舰硬刚击碎了「归零架构师」！下次收集更多线索解锁完整真相吧！`;

      overlayLayer.innerHTML = `
        <div class="modal-card">
          <div class="tag-row">
            <span class="mini-tag" style="color:#42f59b;border-color:#42f59b;">🏆 远征成功</span>
            <span class="mini-tag" style="color:#7ceeff;border-color:#7ceeff;">🚢 ${state.playerShip.hullMask.size}/38 格</span>
            <span class="mini-tag" style="color:#d8a6ff;border-color:#d8a6ff;">🧩 ${state.clues}/4</span>
          </div>
          <h2>${title}</h2>
          <p>${body}</p>
          <button id="btn-replay" class="btn-primary">🔄 再开一局 · 换一艘初始舰挑战</button>
        </div>
      `;
      triggerBanter('victory', null, true);
    } else {
      overlayLayer.innerHTML = `
        <div class="modal-card">
          <div class="tag-row">
            <span class="mini-tag" style="color:#ff3e7f;border-color:#ff3e7f;">💥 舰桥核心失守</span>
          </div>
          <h2>远征折戟……</h2>
          <p>高压火力击穿了舰桥核心！紧急黑匣子已回传母星轨道港，下一艘远征舰会带着你的战术经验再次出征。</p>
          <p style="font-size:12px;color:#ffbe3b;">破局提示：看到敌机/旗舰拉出 <strong>红色蓄力死光线</strong> 时立刻点它 🎯 集火打断！前期优先扩建关键格并凑出 ×2 并舱！</p>
          <button id="btn-replay" class="btn-primary">🔄 重选初始舰再次挑战</button>
        </div>
      `;
    }

    document.getElementById('btn-replay').onclick = () => restartGame();
  }

  // ============================================================
  // 太空蜂群小弟系统（攻击蜂 / 护卫防空蜂 / 拾荒蜂 / 自爆突击蜂）
  // ============================================================
  const DRONE_ROLES = {
    attacker: { icon: '🐝', color: '#ffd166', speed: 175, fireCd: 0.95, dmg: 10 },
    salvager: { icon: '🧲', color: '#38e8ff', speed: 210, fireCd: 1.5, dmg: 7 },
    interceptor: { icon: '🛡️', color: '#42f59b', speed: 165, fireCd: 0.68, dmg: 14 },
    bomber: { icon: '💥', color: '#ff7847', speed: 220, fireCd: 99, dmg: 44 }
  };

  function getMaxAllyDrones() {
    let cap = 0;
    for (const g of state.playerShip.groups) {
      if (g.type === 'drone_bay') {
        const active = g.cells.filter((c) => !c.destroyed && !c.offline && c.empTimer <= 0 && c.lockTimer <= 0).length;
        if (active > 0) {
          cap += active === 1 ? 3 : active === 2 ? 6 : active * 3 + 1;
        }
      }
    }
    if (cap > 0) {
      if (state.shipId === 'hive') cap += 1;
      if (state.crew.some((c) => c.templateId === 'shiba')) cap += 2;
      if (hasRelic('hive_queen')) cap += 2;
    }
    return cap;
  }

  function spawnAllyDrone(x, y, role = 'attacker', temporary = false) {
    const cfg = DRONE_ROLES[role] || DRONE_ROLES.attacker;
    state.allyDrones.push({
      id: `dr_${Math.random().toString(36).slice(2, 7)}`,
      role,
      icon: cfg.icon,
      color: temporary ? '#ffe066' : cfg.color,
      x,
      y,
      speed: cfg.speed,
      fireCd: cfg.fireCd,
      fireTimer: 0.35 + Math.random() * 0.4,
      dmg: cfg.dmg,
      phase: Math.random() * Math.PI * 2,
      temporary,
      life: temporary ? 9.0 : 9999,
      beamTarget: null,
      beamTimer: 0
    });
    spawnParticles(x, y, cfg.color, 5, 50);
  }

  function updateAllyDrones(dt) {
    const pLayout = getPlayerLayout();
    const shibaManned = state.playerShip.groups.some(
      (g) => g.type === 'drone_bay' && g.mannedBy.some((m) => m.templateId === 'shiba')
    );
    const speedMult =
      (state.shipId === 'hive' ? 1.12 : 1.0) *
      (hasRelic('hive_queen') ? 1.25 : 1.0) *
      (state.overdriveTimer > 0 ? 1.35 : 1.0);
    const fireMult =
      (state.shipId === 'hive' ? 1.12 : 1.0) *
      (shibaManned ? 1.45 : 1.0) *
      (hasRelic('hive_queen') ? 1.25 : 1.0) *
      (state.overdriveTimer > 0 ? 1.55 : 1.0);

    for (const d of state.allyDrones) {
      d.phase += dt * 4.5;
      if (d.beamTimer > 0) d.beamTimer -= dt;
      if (d.temporary) {
        d.life -= dt;
        if (d.life <= 0) {
          d.dead = true;
          continue;
        }
      }

      const spd = d.speed * speedMult;

      if (d.role === 'salvager') {
        const drop = state.scrapDrops.find((sd) => !sd.collected);
        if (drop) {
          const dx = drop.x - d.x;
          const dy = drop.y - d.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          d.x += (dx / dist) * spd * dt;
          d.y += (dy / dist) * spd * dt;
          if (dist < 32) {
            collectScrapDrop(drop, d.x, d.y);
            d.beamTarget = { x: drop.x, y: drop.y };
            d.beamTimer = 0.16;
          }
          continue;
        }
      }

      if (d.role === 'interceptor') {
        const patrolX = W * 0.5 + Math.sin(d.phase * 0.7) * (W * 0.34);
        const patrolY = pLayout.oy - 28 + Math.cos(d.phase * 1.1) * 12;
        const dx = patrolX - d.x;
        const dy = patrolY - d.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        if (dist > 4) {
          d.x += (dx / dist) * Math.min(dist, spd * dt);
          d.y += (dy / dist) * Math.min(dist, spd * dt);
        }

        d.fireTimer -= dt * fireMult;
        if (d.fireTimer <= 0) {
          const proj = state.projectiles.find((p) => p.fromEnemy && p.interceptable && !p.dead);
          if (proj) {
            d.fireTimer = d.fireCd;
            proj.dead = true;
            spawnParticles(proj.x, proj.y, '#42f59b', 7, 70);
            addFloatingText(proj.x, proj.y - 6, '拦截!', '#42f59b');
            state.particles.push({
              beam: true,
              x1: d.x,
              y1: d.y,
              x2: proj.x,
              y2: proj.y,
              color: '#42f59b',
              life: 0.14,
              maxLife: 0.14
            });
            SFX.pd();
          } else {
            const kam = state.swarmEnemies.find((u) => u.hp > 0 && (u.interceptable || u.y > 140));
            if (kam) {
              d.fireTimer = d.fireCd;
              state.particles.push({
                beam: true,
                x1: d.x,
                y1: d.y,
                x2: kam.x,
                y2: kam.y,
                color: '#42f59b',
                life: 0.14,
                maxLife: 0.14
              });
              damageSwarmEnemy(kam, d.dmg, '#42f59b');
              SFX.pd();
            }
          }
        }
        continue;
      }

      if (d.role === 'bomber') {
        const tgt = pickPlayerTarget({ x: d.x, y: d.y });
        if (tgt) {
          let tx, ty;
          if (tgt.kind === 'swarm') {
            tx = tgt.unit.x;
            ty = tgt.unit.y;
          } else {
            const el = getEnemyLayout();
            const pt = el ? cellCenter(el, tgt.cell.x, tgt.cell.y) : { x: W / 2, y: 100 };
            tx = pt.x;
            ty = pt.y;
          }
          const dx = tx - d.x;
          const dy = ty - d.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          d.x += (dx / dist) * spd * dt;
          d.y += (dy / dist) * spd * dt;
          if (Math.random() < 0.4) spawnParticles(d.x, d.y, '#ff7847', 1, 20);
          if (dist < 18) {
            d.dead = true;
            SFX.explode();
            spawnParticles(tx, ty, '#ff7847', 16, 115);
            state.particles.push({
              ring: true,
              x: tx,
              y: ty,
              r: 8,
              maxR: 60,
              color: '#ff7847',
              life: 0.28,
              maxLife: 0.28
            });
            if (tgt.kind === 'swarm') {
              damageSwarmEnemy(tgt.unit, d.dmg, '#ff7847', true);
              for (const other of [...state.swarmEnemies]) {
                if (other !== tgt.unit && other.hp > 0 && Math.hypot(other.x - tx, other.y - ty) <= 60) {
                  damageSwarmEnemy(other, Math.round(d.dmg * 0.6), '#ff9b42');
                }
              }
            } else if (state.enemyShip) {
              resolveProjectileHit({
                kind: 'missile',
                fromEnemy: false,
                tx,
                ty,
                targetCell: tgt.cell,
                damage: d.dmg,
                shieldMult: 1,
                bypassShield: true,
                fireChance: 0.5,
                color: '#ff7847'
              });
            }
          }
          continue;
        }
      }

      const tgt = pickPlayerTarget({ x: d.x, y: d.y });
      if (tgt) {
        let tx, ty;
        if (tgt.kind === 'swarm') {
          tx = tgt.unit.x + Math.cos(d.phase) * 44;
          ty = tgt.unit.y + 40 + Math.sin(d.phase) * 18;
        } else {
          const el = getEnemyLayout();
          const pt = el ? cellCenter(el, tgt.cell.x, tgt.cell.y) : { x: W / 2, y: 100 };
          tx = pt.x + Math.cos(d.phase) * 46;
          ty = pt.y + 50 + Math.sin(d.phase) * 16;
        }
        tx = Math.max(20, Math.min(W - 20, tx));
        ty = Math.max(48, Math.min(pLayout.oy - 18, ty));
        const dx = tx - d.x;
        const dy = ty - d.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        d.x += (dx / dist) * Math.min(dist, spd * dt);
        d.y += (dy / dist) * Math.min(dist, spd * dt);

        d.fireTimer -= dt * fireMult;
        if (d.fireTimer <= 0) {
          d.fireTimer = d.fireCd * (0.85 + Math.random() * 0.3);
          if (tgt.kind === 'swarm') {
            spawnProjectile({
              kind: 'laser',
              fromEnemy: false,
              x: d.x,
              y: d.y,
              tx: tgt.unit.x,
              ty: tgt.unit.y,
              targetSwarm: tgt.unit,
              speed: 520,
              damage: d.dmg,
              shieldMult: 1.4,
              bypassShield: false,
              color: d.color,
              radius: 2.3
            });
          } else if (state.enemyShip) {
            const el = getEnemyLayout();
            const endPt = cellCenter(el, tgt.cell.x, tgt.cell.y);
            spawnProjectile({
              kind: 'laser',
              fromEnemy: false,
              x: d.x,
              y: d.y,
              tx: endPt.x,
              ty: endPt.y,
              targetCell: tgt.cell,
              speed: 500,
              damage: d.dmg,
              shieldMult: 1.4,
              bypassShield: false,
              color: d.color,
              radius: 2.3
            });
          }
        }
      } else {
        const idleX = W * 0.5 + Math.cos(d.phase * 0.8) * 105;
        const idleY = pLayout.oy - 40 + Math.sin(d.phase * 1.2) * 16;
        const dx = idleX - d.x;
        const dy = idleY - d.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        d.x += (dx / dist) * Math.min(dist, spd * 0.8 * dt);
        d.y += (dy / dist) * Math.min(dist, spd * 0.8 * dt);
      }
    }

    state.allyDrones = state.allyDrones.filter((d) => !d.dead);
  }

  // ============================================================
  // 舰内打工小弟系统（搬电仔 / 修船灭火仔 / 安保仔）
  // ============================================================
  const MINIBOT_ROLES = {
    chargebot: { icon: '⚡', color: '#ffd166', speed: 2.8, label: '搬电仔' },
    fixbot: { icon: '🔧', color: '#5eead4', speed: 2.6, label: '修船仔' },
    firebot: { icon: '🧯', color: '#fb923c', speed: 2.95, label: '灭火仔' },
    guardbot: { icon: '⚔️', color: '#f472b6', speed: 2.65, label: '安保仔' }
  };

  function getMaxMiniBots() {
    let cap = 0;
    for (const g of state.playerShip.groups) {
      if (g.type === 'bot_bay') {
        const active = g.cells.filter((c) => !c.destroyed && !c.offline && c.empTimer <= 0 && c.lockTimer <= 0).length;
        if (active > 0) {
          cap += active === 1 ? 2 : active === 2 ? 4 : active * 2 + 1;
        }
      }
    }
    if (cap > 0 && hasRelic('hive_queen')) cap += 2;
    return cap;
  }

  function spawnMiniBot(gx, gy, role) {
    const cfg = MINIBOT_ROLES[role] || MINIBOT_ROLES.chargebot;
    state.miniBots.push({
      id: `mb_${Math.random().toString(36).slice(2, 7)}`,
      role,
      icon: cfg.icon,
      color: cfg.color,
      speed: cfg.speed,
      gx,
      gy,
      x: gx,
      y: gy,
      path: [],
      carryingEnergy: false,
      workCd: 0,
      bobPhase: Math.random() * Math.PI * 2
    });
  }

  function updateMiniBots(dt) {
    const pShip = state.playerShip;
    const pLayout = getPlayerLayout();
    const speedBonus = (hasRelic('caffeine_dispenser') ? 1.4 : 1.0) * (hasRelic('hive_queen') ? 1.2 : 1.0);
    const repairBonus = hasRelic('caffeine_dispenser') ? 1.25 : 1.0;

    for (const b of state.miniBots) {
      b.bobPhase += dt * 15;
      if (b.workCd > 0) b.workCd -= dt;

      if (b.path.length > 0) {
        const next = b.path[0];
        const tileNow = pShip.getCell(Math.round(b.x), Math.round(b.y));
        const maglevBoost = tileNow && tileNow.type === 'maglev' ? 2.3 : 1.0;
        const step = b.speed * speedBonus * maglevBoost * dt;
        const dx = next.x - b.x;
        const dy = next.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= step) {
          b.x = next.x;
          b.y = next.y;
          b.gx = next.x;
          b.gy = next.y;
          b.path.shift();
        } else {
          b.x += (dx / dist) * step;
          b.y += (dy / dist) * step;
        }
        continue;
      }

      const curCell = pShip.getCell(b.gx, b.gy);
      if (curCell && curCell.empTimer > 0) {
        curCell.empTimer = 0;
        const pt = cellCenter(pLayout, b.x, b.y);
        addFloatingText(pt.x, pt.y - 10, '🤖 小弟重启!', '#5eead4');
      }

      const roomBoarder = state.boarders.find((bd) => bd.gx === b.gx && bd.gy === b.gy);
      if (roomBoarder && (b.role === 'guardbot' || b.role === 'firebot')) {
        if (b.workCd <= 0) {
          b.workCd = 0.48;
          roomBoarder.hp -= b.role === 'guardbot' ? 22 : 12;
          const pt = cellCenter(pLayout, b.x, b.y);
          spawnParticles(pt.x, pt.y, '#f472b6', 5, 55);
        }
        continue;
      }

      if (curCell && curCell.fire > 0 && (b.role === 'firebot' || b.role === 'fixbot')) {
        curCell.fire = Math.max(0, curCell.fire - (b.role === 'firebot' ? 54 : 30) * repairBonus * dt);
        if (Math.random() < 0.25) {
          const pt = cellCenter(pLayout, b.x, b.y);
          spawnParticles(pt.x, pt.y, '#e2f1ff', 1, 28);
        }
        continue;
      }

      if (curCell && curCell.type !== 'corridor' && curCell.hp < curCell.maxHp && (b.role === 'fixbot' || b.role === 'firebot')) {
        const healAmt = (b.role === 'fixbot' ? 22 : 12) * repairBonus * dt;
        const nextHp = Math.min(curCell.maxHp, curCell.hp + healAmt);
        if (curCell.type === 'core') pShip.syncCoreHp(nextHp);
        else curCell.hp = nextHp;
        continue;
      }

      if (b.role === 'chargebot') {
        if (!b.carryingEnergy) {
          if (curCell && curCell.type === 'core') {
            b.carryingEnergy = true;
            const pt = cellCenter(pLayout, b.x, b.y);
            spawnParticles(pt.x, pt.y, '#ffd166', 5, 45);
          } else {
            const core = pShip.getCore();
            if (core) {
              const path = pShip.findPath(b.gx, b.gy, core.x, core.y);
              if (path && path.length > 1) b.path = path.slice(1);
            }
          }
          continue;
        } else {
          const curGroup = curCell ? pShip.groupMap.get(curCell.key) : null;
          if (curGroup && ROOM_TYPES[curGroup.type].cooldown && curGroup.type !== 'bot_bay' && curGroup.charge < 0.95) {
            curGroup.charge = Math.min(1, curGroup.charge + 0.3);
            b.carryingEnergy = false;
            const pt = cellCenter(pLayout, b.x, b.y);
            spawnParticles(pt.x, pt.y, '#ffd166', 7, 60);
            addFloatingText(pt.x, pt.y - 10, '⚡小弟充能', '#ffd166');
            continue;
          }
          const weaponGroups = pShip.groups.filter(
            (g) => ROOM_TYPES[g.type].cooldown && g.type !== 'bot_bay' && g.cells.some((c) => !c.destroyed)
          );
          if (weaponGroups.length > 0) {
            const pickG = weaponGroups[Math.floor(Math.random() * weaponGroups.length)];
            const dst = pickG.cells.find((c) => !c.destroyed);
            if (dst) {
              const path = pShip.findPath(b.gx, b.gy, dst.x, dst.y);
              if (path && path.length > 1) b.path = path.slice(1);
            }
          }
          continue;
        }
      }

      let targetCell = null;
      if (b.role === 'guardbot' && state.boarders.length > 0) {
        const bd = state.boarders[0];
        targetCell = pShip.getCell(bd.gx, bd.gy);
      }
      if (!targetCell && (b.role === 'firebot' || b.role === 'guardbot')) {
        targetCell = pShip.getAliveCells().find((c) => c.fire > 0) || pShip.getAliveCells().find((c) => c.empTimer > 0);
      }
      if (!targetCell) {
        targetCell = pShip
          .getAliveCells()
          .filter((c) => c.hp < c.maxHp)
          .sort((a, b2) => a.hp / a.maxHp - b2.hp / b2.maxHp)[0];
      }
      if (targetCell && targetCell.key !== (curCell && curCell.key)) {
        const path = pShip.findPath(b.gx, b.gy, targetCell.x, targetCell.y);
        if (path && path.length > 1) b.path = path.slice(1);
      }
    }
  }

  // ============================================================
  // 漂浮废料晶体
  // ============================================================
  function spawnScrapDrop(x, y, value) {
    state.scrapDrops.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 30,
      vy: 18 + Math.random() * 18,
      value,
      life: 14,
      collected: false
    });
  }

  function collectScrapDrop(drop, fx, fy) {
    if (!drop || drop.collected) return;
    drop.collected = true;
    const mult = hasRelic('vacuum_magnet') ? 1.35 : 1.0;
    const gain = Math.max(1, Math.round(drop.value * mult));
    state.scrap += gain;
    SFX.coin();
    addFloatingText(fx, fy - 10, `+${gain}🔩`, '#ffd166');
    updateHUD();
  }

  function updateScrapDrops(dt) {
    const pLayout = getPlayerLayout();
    const shipCx = pLayout.ox + pLayout.gridW / 2;
    const shipCy = pLayout.oy + pLayout.gridH * 0.4;
    const magnet = hasRelic('vacuum_magnet');

    for (const sd of state.scrapDrops) {
      if (sd.collected) continue;
      sd.life -= dt;
      if (magnet) {
        const dx = shipCx - sd.x;
        const dy = shipCy - sd.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        sd.x += (dx / d) * 260 * dt;
        sd.y += (dy / d) * 260 * dt;
        if (d < 34) collectScrapDrop(sd, sd.x, sd.y);
      } else {
        sd.x += sd.vx * dt;
        sd.y += sd.vy * dt;
        sd.vx *= 0.96;
        if (sd.y >= pLayout.oy - 4) collectScrapDrop(sd, sd.x, sd.y);
      }
      if (sd.life <= 0 && !sd.collected) collectScrapDrop(sd, sd.x, sd.y);
    }
    state.scrapDrops = state.scrapDrops.filter((sd) => !sd.collected);
  }

  // ============================================================
  // 高压战斗系统：群敌波次 + 红线蓄力死光破招打断 + 旗舰拆翼
  // ============================================================
  function buildEnemyFlagship(tpl) {
    const cols = tpl.isBoss ? 7 : 5;
    const enemy = new ShipGrid(cols, 3, true);
    for (const r of tpl.rooms) {
      enemy.addRoom(r.x, r.y, r.type, r.hp);
    }
    enemy.shield = enemy.maxShield;
    return enemy;
  }

  function startWave(idx) {
    state.waveIdx = idx;
    const wave = state.waveList[idx];
    if (!wave) return;

    state.spawnQueue = [...(wave.spawns || [])];
    state.spawnTimer = 0.25;
    state.waveBanner = {
      text: wave.title,
      sub: wave.flagship
        ? '点击红光蓄力舱 🎯 打断死光 · 炸断咽喉格拆翼！'
        : '点击红色蓄力炮艇 🎯 集火破招 · 拖拽船员 0.25x 慢动作救场！',
      timer: 2.1,
      maxTimer: 2.1
    };
    SFX.wave();

    if (wave.flagship && !state.enemyShip) {
      state.enemyShip = buildEnemyFlagship(state.enemyTemplate);
      state.enemyChargeTimer = 4.2;
      state.enemyCharge = null;
      state.warpFlash = 0.45;
      addCommLog('🚨 旗舰进场', '#ff3e7f', `【${state.enemyTemplate.name}】跃迁入场！注意打断它的红色死光蓄力！`);
    } else if (idx === 0) {
      triggerBanter('swarmWave');
    }
  }

  function spawnSwarmEnemy(typeId) {
    const cfg = SWARM_ENEMIES[typeId];
    if (!cfg) return;
    const zoneScale = 1 + state.zoneIdx * 0.3;
    const hp = Math.round(cfg.hp * zoneScale);
    const hasFlagship = !!state.enemyShip;

    const spawnX = hasFlagship
      ? Math.random() < 0.5
        ? 34 + Math.random() * 88
        : W - 34 - Math.random() * 88
      : 36 + Math.random() * (W - 72);
    const cruiseY = hasFlagship
      ? 162 + Math.random() * 64
      : cfg.behavior === 'hover'
      ? 68 + Math.random() * 58
      : 80 + Math.random() * 98;

    let targetCell = null;
    if (cfg.behavior === 'kamikaze') {
      targetCell = pickTargetCell(state.playerShip, false);
      if (typeId === 'kamikaze') triggerBanter('kamikazeWarn');
    }

    state.swarmEnemies.push({
      id: `sw_${Math.random().toString(36).slice(2, 7)}`,
      type: typeId,
      name: cfg.name,
      hp,
      maxHp: hp,
      radius: cfg.radius,
      speed: cfg.speed * (1 + state.zoneIdx * 0.08),
      color: cfg.color,
      scrap: cfg.scrap,
      behavior: cfg.behavior,
      x: spawnX,
      y: -18 - Math.random() * 18,
      anchorX: Math.max(46, Math.min(W - 46, spawnX)),
      cruiseY,
      targetCell,
      phase: Math.random() * Math.PI * 2,
      fireCd: cfg.fireCd || 999,
      fireTimer: (cfg.fireCd || 999) * (0.4 + Math.random() * 0.45),
      damage: Math.round((cfg.damage || 10) * (1 + state.zoneIdx * 0.16)),
      fireChance: cfg.fireChance || 0,
      missile: !!cfg.missile,
      spawnsBoarder: !!cfg.spawnsBoarder,
      interceptable: !!cfg.interceptable,
      canChargeBeam: !!cfg.canChargeBeam,
      chargeCd: cfg.chargeCd || 7.5,
      chargeReadyTimer: (cfg.chargeCd || 7.5) * (0.45 + Math.random() * 0.35),
      beamDamage: Math.round((cfg.beamDamage || 48) * (1 + state.zoneIdx * 0.14)),
      charging: null, // { targetCell, timer, maxTimer, dmgTaken, threshold }
      stunTimer: 0,
      flashTimer: 0,
      slowTimer: 0,
      rot: Math.random() * Math.PI * 2
    });
  }

  function fireRedDeathBeam(x1, y1, targetCell, damage, label = '☢️ 死光重击!') {
    const pLayout = getPlayerLayout();
    const dst = cellCenter(pLayout, targetCell.x, targetCell.y);
    state.particles.push({
      railBeam: true,
      x1,
      y1,
      x2: dst.x,
      y2: dst.y,
      width: 14,
      color: '#ff2255',
      life: 0.42,
      maxLife: 0.42
    });
    state.particles.push({
      ring: true,
      x: dst.x,
      y: dst.y,
      r: 8,
      maxR: 54,
      color: '#ff2255',
      life: 0.34,
      maxLife: 0.34
    });
    SFX.railgun();
    triggerShake(0.28, 7.5);
    addFloatingText(dst.x, dst.y - 16, label, '#ff3e7f', true);

    resolveProjectileHit({
      kind: 'death_beam',
      fromEnemy: true,
      tx: dst.x,
      ty: dst.y,
      targetCell,
      damage,
      shieldMult: 1.4,
      bypassShield: false,
      fireChance: 0.85,
      color: '#ff2255'
    });
  }

  function damageSwarmEnemy(unit, dmg, color = '#ffbe3b', isCrit = false) {
    if (!unit || unit.hp <= 0) return;
    unit.hp -= dmg;
    unit.flashTimer = 0.12;
    spawnParticles(unit.x, unit.y, color, isCrit ? 9 : 4, isCrit ? 90 : 65);
    if (isCrit || dmg >= 16) {
      addFloatingText(unit.x, unit.y - 10, isCrit ? `💥${Math.round(dmg)}!` : `-${Math.round(dmg)}`, isCrit ? '#ffbe3b' : color, isCrit);
    }

    // ☢️ 破招打断检测：对正在拉红线蓄力的敌机打出足够伤害直接破招眩晕！
    if (unit.charging && unit.hp > 0) {
      unit.charging.dmgTaken += dmg;
      if (unit.charging.dmgTaken >= unit.charging.threshold) {
        unit.charging = null;
        unit.stunTimer = 2.6;
        unit.chargeReadyTimer = unit.chargeCd;
        state.overdriveCharge = Math.min(100, state.overdriveCharge + 16);
        SFX.merge();
        spawnParticles(unit.x, unit.y, '#38e8ff', 16, 110);
        addFloatingText(unit.x, unit.y - 20, '💥 破招打断! +16%过载', '#42f59b', true);
        triggerBanter('interrupt');
      }
    }

    if (unit.hp <= 0) {
      if (unit.charging) {
        state.overdriveCharge = Math.min(100, state.overdriveCharge + 12);
        addFloatingText(unit.x, unit.y - 20, '💥 击杀打断!', '#42f59b', true);
        triggerBanter('interrupt');
        unit.charging = null;
      }
      unit.hp = 0;
      state.killCount += 1;
      state.comboCount = state.comboTimer > 0 ? state.comboCount + 1 : 1;
      state.comboTimer = 2.5;
      state.overdriveCharge = Math.min(100, state.overdriveCharge + 6);
      if (state.focusSwarmId === unit.id) state.focusSwarmId = null;

      const hasRaccoon = state.crew.some((c) => c.templateId === 'raccoon');
      const bonusDouble = hasRaccoon && Math.random() < 0.3;
      spawnScrapDrop(unit.x, unit.y, unit.scrap * (bonusDouble ? 2 : 1));

      SFX.pop();
      spawnParticles(unit.x, unit.y, unit.color, 13, 110);
      state.particles.push({
        ring: true,
        x: unit.x,
        y: unit.y,
        r: 4,
        maxR: unit.radius * 2.0,
        color: unit.color,
        life: 0.24,
        maxLife: 0.24
      });
      if (state.comboCount >= 3) {
        addFloatingText(unit.x, unit.y - 28, `🔥 ${state.comboCount}连破!`, '#ffbe3b', true);
      }
    }
  }

  function updateSwarmEnemies(dt) {
    if (state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const nextType = state.spawnQueue.shift();
        spawnSwarmEnemy(nextType);
        state.spawnTimer = 0.45 + Math.random() * 0.3;
      }
    }

    if (state.enemyTemplate && state.enemyTemplate.isBoss && state.enemyShip) {
      const eCore = state.enemyShip.getCore();
      if (eCore && !eCore.destroyed) {
        state.bossEscortTimer -= dt;
        if (state.bossEscortTimer <= 0 && state.swarmEnemies.length < 5) {
          state.bossEscortTimer = 7.8;
          state.spawnQueue.push('monolith_orb', 'kamikaze', 'scout');
          state.spawnTimer = 0.2;
        }
      }
    }

    const pLayout = getPlayerLayout();

    for (const u of state.swarmEnemies) {
      if (u.hp <= 0) continue;
      if (u.flashTimer > 0) u.flashTimer -= dt;
      if (u.slowTimer > 0) u.slowTimer -= dt;
      if (u.stunTimer > 0) {
        u.stunTimer -= dt;
        continue;
      }
      const slowMult = u.slowTimer > 0 ? 0.42 : 1.0;

      u.phase += dt * 2.8 * slowMult;
      u.rot += dt * 2.4 * slowMult;

      if (u.behavior === 'kamikaze') {
        if (!u.targetCell || u.targetCell.destroyed) {
          u.targetCell = pickTargetCell(state.playerShip, false);
        }
        if (u.targetCell) {
          const dst = cellCenter(pLayout, u.targetCell.x, u.targetCell.y);
          const dx = dst.x - u.x;
          const dy = dst.y - u.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const accel = dist < 135 ? 1.4 : 1.0;
          u.x += (dx / dist) * u.speed * accel * slowMult * dt;
          u.y += (dy / dist) * u.speed * accel * slowMult * dt;
          u.rot = Math.atan2(dy, dx) - Math.PI / 2;

          if (dist <= 18) {
            u.hp = 0;
            spawnParticles(dst.x, dst.y, u.color, 16, 110);
            state.particles.push({
              ring: true,
              x: dst.x,
              y: dst.y,
              r: 6,
              maxR: 40,
              color: u.color,
              life: 0.28,
              maxLife: 0.28
            });
            resolveProjectileHit({
              kind: u.type,
              fromEnemy: true,
              tx: dst.x,
              ty: dst.y,
              targetCell: u.targetCell,
              damage: u.damage,
              shieldMult: 1.25,
              bypassShield: false,
              fireChance: u.fireChance,
              color: u.color
            });
          }
        }
        continue;
      }

      if (u.y < u.cruiseY) {
        u.y += Math.min(u.cruiseY - u.y, u.speed * 1.45 * slowMult * dt);
      } else {
        const swayAmp = u.charging ? 12 : u.behavior === 'strafe' ? 68 : 34;
        const targetX = Math.max(30, Math.min(W - 30, u.anchorX + Math.sin(u.phase) * swayAmp));
        const dx = targetX - u.x;
        u.x += Math.sign(dx) * Math.min(Math.abs(dx), u.speed * slowMult * dt);
        u.y = u.cruiseY + Math.cos(u.phase * 1.4) * 6;
      }

      if (u.y >= u.cruiseY - 12) {
        // ☢️ 红线蓄力死光状态机！
        if (u.charging) {
          if (!u.charging.targetCell || u.charging.targetCell.destroyed) {
            u.charging.targetCell = pickTargetCell(state.playerShip, false);
          }
          u.charging.timer -= dt * slowMult;
          if (u.charging.timer <= 0 && u.charging.targetCell) {
            fireRedDeathBeam(u.x, u.y + u.radius, u.charging.targetCell, u.beamDamage, '☢️ 死光命中!');
            u.charging = null;
            u.chargeReadyTimer = u.chargeCd;
          }
          continue;
        }

        if (u.canChargeBeam) {
          u.chargeReadyTimer -= dt * slowMult;
          if (u.chargeReadyTimer <= 0) {
            const targetCell = pickTargetCell(state.playerShip, false);
            if (targetCell) {
              u.charging = {
                targetCell,
                timer: 3.6,
                maxTimer: 3.6,
                dmgTaken: 0,
                threshold: Math.max(24, Math.round(u.maxHp * 0.36))
              };
              SFX.wave();
              addFloatingText(u.x, u.y - 18, '⚠️ 死光蓄力!快集火!', '#ff3e7f', true);
              triggerBanter('chargeWarn');
              continue;
            }
          }
        }

        u.fireTimer -= dt * slowMult;
        if (u.fireTimer <= 0) {
          u.fireTimer = u.fireCd * (0.82 + Math.random() * 0.28);
          if (u.spawnsBoarder && state.boarders.length < 2) {
            spawnBoarder();
          } else {
            const targetCell = pickTargetCell(state.playerShip, false);
            if (targetCell) {
              const endPt = cellCenter(pLayout, targetCell.x, targetCell.y);
              spawnProjectile({
                kind: u.missile ? 'missile' : 'laser',
                fromEnemy: true,
                x: u.x,
                y: u.y + u.radius * 0.6,
                tx: endPt.x,
                ty: endPt.y,
                targetCell,
                speed: u.missile ? 210 : 360,
                damage: u.damage,
                shieldMult: u.missile ? 1 : 1.35,
                bypassShield: u.missile,
                fireChance: u.fireChance || (u.missile ? 0.42 : 0),
                color: u.missile ? '#ff5938' : u.type === 'solar_wisp' ? '#ff8822' : '#ff3e7f',
                radius: u.missile ? 4.8 : 2.9,
                interceptable: u.missile
              });
              if (u.missile) SFX.missile();
            }
          }
        }
      }
    }

    state.swarmEnemies = state.swarmEnemies.filter((u) => u.hp > 0);
  }

  // 旗舰 / Boss 周期性红色死光蓄力！
  function updateEnemyFlagshipCharge(dt) {
    const eShip = state.enemyShip;
    const tpl = state.enemyTemplate;
    if (!eShip || !tpl || !tpl.chargeInterval) return;

    if (state.enemyCharge) {
      const ch = state.enemyCharge;
      if (ch.sourceCell.destroyed) {
        state.enemyCharge = null;
        state.enemyChargeTimer = tpl.chargeInterval;
        state.overdriveCharge = Math.min(100, state.overdriveCharge + 18);
        addFloatingText(W / 2, 110, '💥 摧毁蓄力舱！死光打断！', '#42f59b', true);
        triggerBanter('interrupt');
        return;
      }
      if (!ch.targetCell || ch.targetCell.destroyed) {
        ch.targetCell = pickTargetCell(state.playerShip, false);
      }
      ch.timer -= dt;
      if (ch.timer <= 0 && ch.targetCell) {
        const eLayout = getEnemyLayout();
        const srcPt = cellCenter(eLayout, ch.sourceCell.x, ch.sourceCell.y);
        fireRedDeathBeam(srcPt.x, srcPt.y, ch.targetCell, ch.beamDamage, '☢️ 旗舰毁灭死光!');
        state.enemyCharge = null;
        state.enemyChargeTimer = tpl.chargeInterval;
      }
      return;
    }

    state.enemyChargeTimer -= dt;
    if (state.enemyChargeTimer <= 0) {
      const candidates = eShip.getAliveCells().filter((c) => ['laser', 'missile', 'tesla', 'core'].includes(c.type));
      const src = candidates[Math.floor(Math.random() * candidates.length)];
      const dst = pickTargetCell(state.playerShip, false);
      if (src && dst) {
        state.enemyCharge = {
          sourceCell: src,
          targetCell: dst,
          timer: 3.8,
          maxTimer: 3.8,
          dmgTaken: 0,
          threshold: 34 + state.zoneIdx * 8,
          beamDamage: tpl.beamDamage || 55
        };
        SFX.wave();
        const srcPt = cellCenter(getEnemyLayout(), src.x, src.y);
        addFloatingText(srcPt.x, srcPt.y - 16, '☢️ 旗舰蓄力!点我打断!', '#ff3e7f', true);
        triggerBanter('chargeWarn');
      }
    }
  }

  function startBattleForZone(zoneIdx, isBoss) {
    let tplKey = 'pirate_scout';
    if (isBoss) {
      tplKey = 'final_boss';
    } else if (zoneIdx === 0) {
      const pool = ['pirate_scout', 'pirate_wing', 'swarm_carrier'];
      tplKey = pool[Math.floor(Math.random() * pool.length)];
    } else if (zoneIdx === 1) {
      const pool = ['nebula_cruiser', 'nebula_fortress'];
      tplKey = pool[Math.floor(Math.random() * pool.length)];
    } else if (zoneIdx === 2) {
      const pool = ['solar_dreadnought', 'solar_inferno'];
      tplKey = pool[Math.floor(Math.random() * pool.length)];
    } else {
      tplKey = 'silent_sentinel';
    }

    const tpl = ENEMY_TEMPLATES[tplKey];

    state.enemyTemplate = tpl;
    state.enemyShip = isBoss ? buildEnemyFlagship(tpl) : null;
    state.enemyChargeTimer = 5.2;
    state.enemyCharge = null;
    state.focusEnemyKey = null;
    state.focusSwarmId = null;
    state.swarmEnemies = [];
    state.allyDrones = [];
    state.miniBots = [];
    state.scrapDrops = [];
    state.waveList = isBoss
      ? [{ title: '👑 FINAL BOSS · 归零架构师阵列', flagship: true, spawns: ['monolith_orb', 'kamikaze', 'scout'] }]
      : ZONE_WAVES[zoneIdx] || ZONE_WAVES[0];
    state.waveIdx = 0;
    state.spawnQueue = [];
    state.spawnTimer = 0;
    state.bossEscortTimer = 8.0;
    state.waveBanner = null;
    state.killCount = 0;
    state.comboCount = 0;
    state.comboTimer = 0;
    state.projectiles = [];
    state.particles = [];
    state.detachedDebris = [];
    state.boarders = [];
    state.hazardTimer = 8.0;
    state.boarderTimer = tpl.boarderInterval || 999;
    state.battleTime = 0;
    state.manualSlowMo = false;
    state.draggingCrew = null;
    state.dragPreviewPath = null;
    state.selectedCrewId = null;
    state.dockDrag = null;
    dragGhostEl.classList.add('hidden');
    state.overdriveTimer = 0;
    state.playerShip.recomputeGroups();
    state.playerShip.shield = state.playerShip.maxShield;
    state.mode = 'battle';

    // 开战放出首批蜂群与工蜂小弟
    const pLayout = getPlayerLayout();
    const initDroneCap = Math.min(getMaxAllyDrones(), 5);
    const droneRoleCycle = ['attacker', 'interceptor', 'salvager', 'attacker', 'bomber'];
    const droneBays = state.playerShip.groups.filter((g) => g.type === 'drone_bay');
    for (let i = 0; i < initDroneCap; i++) {
      const bay = droneBays[i % Math.max(1, droneBays.length)];
      const pt = bay ? cellCenter(pLayout, bay.center.x, bay.center.y) : { x: W / 2, y: pLayout.oy };
      spawnAllyDrone(pt.x, pt.y, droneRoleCycle[i % droneRoleCycle.length], false);
    }

    const initBotCap = Math.min(getMaxMiniBots(), 4);
    const botRoleCycle = ['chargebot', 'fixbot', 'firebot', 'guardbot'];
    const botBays = state.playerShip.groups.filter((g) => g.type === 'bot_bay');
    for (let i = 0; i < initBotCap; i++) {
      const bay = botBays[i % Math.max(1, botBays.length)];
      const c0 = bay ? bay.cells[0] : state.playerShip.getCore();
      if (c0) spawnMiniBot(c0.x, c0.y, botRoleCycle[i % botRoleCycle.length]);
    }

    hideOverlay();
    updateHUD();
    renderBottomBar();
    startWave(0);

    if (tpl.isBoss) {
      addCommLog('👑 终极决战', '#ffbe3b', `遭遇【${tpl.name}】！务必点击红色蓄力舱 🎯 打断死光并切断左右外翼！`);
      triggerBanter('bossIntro', null, true);
    } else {
      addCommLog('⚔️ 高压敌群', '#ff3e7f', `遭遇 3 波敌军集群（关底旗舰：${tpl.name}）！注意红线蓄力预警！`);
    }
  }

  function updateBattle(dt) {
    const pShip = state.playerShip;
    const eShip = state.enemyShip;

    state.battleTime += dt;
    if (state.overdriveTimer > 0) state.overdriveTimer = Math.max(0, state.overdriveTimer - dt);
    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) state.comboCount = 0;
    }
    if (state.waveBanner) {
      state.waveBanner.timer -= dt;
      if (state.waveBanner.timer <= 0) state.waveBanner = null;
    }

    // 1. 统计各舱室驻守船员（含墨博士八爪同时超频周围 4 舱）
    for (const g of pShip.groups) g.mannedBy = [];
    for (const c of state.crew) {
      if (c.path.length === 0) {
        const cell = pShip.getCell(c.gx, c.gy);
        if (cell && !cell.destroyed) {
          const g = pShip.groupMap.get(cell.key);
          if (g && !g.mannedBy.includes(c)) g.mannedBy.push(c);

          if (c.templateId === 'octopus') {
            for (const [dx, dy] of DIRS) {
              const nb = pShip.getCell(c.gx + dx, c.gy + dy);
              if (nb && !nb.destroyed && nb.type !== 'corridor') {
                const ng = pShip.groupMap.get(nb.key);
                if (ng && !ng.mannedBy.includes(c)) ng.mannedBy.push(c);
              }
            }
          }

          if (cell.empTimer > 0) {
            cell.empTimer = 0;
            addFloatingText(
              cellCenter(getPlayerLayout(), cell.x, cell.y).x,
              cellCenter(getPlayerLayout(), cell.x, cell.y).y - 12,
              '⚡ 重启成功!',
              '#42f59b'
            );
          }
          if (cell.lockTimer > 0) cell.lockTimer = 0;
        }
      }
    }

    updateCrew(dt);
    updateMiniBots(dt);
    updateBoarders(dt);
    updateRoomStatuses(pShip, dt, false);
    if (eShip) updateRoomStatuses(eShip, dt, true);

    updateSwarmEnemies(dt);
    if (eShip) updateEnemyFlagshipCharge(dt);
    updateAllyDrones(dt);
    updateScrapDrops(dt);

    updateShipSystems(pShip, eShip, dt, false);
    if (eShip) updateShipSystems(eShip, pShip, dt, true);

    updateZoneHazards(dt);

    if (eShip && state.enemyTemplate && state.enemyTemplate.boarderInterval) {
      state.boarderTimer -= dt;
      if (state.boarderTimer <= 0 && state.boarders.length < 2) {
        state.boarderTimer = state.enemyTemplate.boarderInterval;
        spawnBoarder();
      }
    }

    updateProjectiles(dt);

    const pCore = pShip.getCore();
    if (pCore && pCore.destroyed) {
      SFX.explode();
      showEndingOverlay(false);
      return;
    }

    const eCore = eShip ? eShip.getCore() : null;
    if (eCore && eCore.destroyed) {
      state.enemyCharge = null;
      for (const u of [...state.swarmEnemies]) {
        damageSwarmEnemy(u, 9999, '#ffbe3b');
      }
      for (const sd of state.scrapDrops) collectScrapDrop(sd, sd.x, sd.y);
      handleBattleVictory();
      return;
    }

    if (!eShip && state.spawnQueue.length === 0 && state.swarmEnemies.length === 0) {
      if (state.waveIdx < state.waveList.length - 1) {
        startWave(state.waveIdx + 1);
      } else {
        for (const sd of state.scrapDrops) collectScrapDrop(sd, sd.x, sd.y);
        handleBattleVictory();
      }
    }
  }

  function updateCrew(dt) {
    const pShip = state.playerShip;
    const pLayout = getPlayerLayout();
    const speedBonus = hasRelic('caffeine_dispenser') ? 1.4 : 1.0;
    const repairBonus = hasRelic('caffeine_dispenser') ? 1.25 : 1.0;

    for (const c of state.crew) {
      c.bobPhase += dt * 11;
      if (c.bubbleTimer > 0) c.bubbleTimer -= dt;
      if (c.attackCd > 0) c.attackCd -= dt;

      const curCell = pShip.getCell(c.gx, c.gy);
      if (!curCell || curCell.destroyed) {
        const core = pShip.getCore();
        if (core) {
          c.gx = core.x;
          c.gy = core.y;
          c.x = core.x;
          c.y = core.y;
          c.path = [];
        }
      }

      if (c.path.length > 0) {
        c.actionState = 'moving';
        const nextNode = c.path[0];
        const tileNow = pShip.getCell(Math.round(c.x), Math.round(c.y));
        const maglevBoost = tileNow && tileNow.type === 'maglev' ? 2.3 : 1.0;
        const step = c.speed * speedBonus * maglevBoost * dt;
        const dx = nextNode.x - c.x;
        const dy = nextNode.y - c.y;
        const dist = Math.hypot(dx, dy);

        if (c.templateId === 'hamster') {
          state.overdriveCharge = Math.min(100, state.overdriveCharge + 5.8 * dt);
          if (Math.random() < 0.3) {
            const pt = cellCenter(pLayout, c.x, c.y);
            spawnParticles(pt.x, pt.y + 6, '#fbbf24', 1, 32);
          }
        }

        if (dist <= step) {
          c.x = nextNode.x;
          c.y = nextNode.y;
          c.gx = nextNode.x;
          c.gy = nextNode.y;
          c.path.shift();
          const pt = cellCenter(pLayout, c.x, c.y);
          spawnParticles(pt.x, pt.y + 10, maglevBoost > 1 ? '#b794ff' : '#cbd5e1', 2, 22);
        } else {
          c.x += (dx / dist) * step;
          c.y += (dy / dist) * step;
        }
        continue;
      }

      const roomBoarder = state.boarders.find((b) => b.gx === c.gx && b.gy === c.gy);
      if (roomBoarder) {
        c.actionState = 'fighting';
        if (c.attackCd <= 0) {
          c.attackCd = 0.5;
          roomBoarder.hp -= c.combatPower;
          const pt = cellCenter(pLayout, c.x, c.y);
          spawnParticles(pt.x, pt.y, '#38e8ff', 5, 65);
          SFX.pd();
          if (roomBoarder.hp <= 0) {
            addFloatingText(pt.x, pt.y - 12, '机械虫已清理!', '#42f59b', true);
          }
        }
        continue;
      }

      const cell = pShip.getCell(c.gx, c.gy);
      if (cell && !cell.destroyed) {
        if (cell.fire > 0) {
          c.actionState = 'repairing';
          cell.fire = Math.max(0, cell.fire - 40 * c.repairMult * repairBonus * dt);
          if (Math.random() < 0.25) {
            const pt = cellCenter(pLayout, c.x, c.y);
            spawnParticles(pt.x, pt.y, '#e2f1ff', 1, 35);
          }
          continue;
        }
        if (cell.hp < cell.maxHp) {
          c.actionState = 'repairing';
          const healed = Math.min(cell.maxHp, cell.hp + 17 * c.repairMult * repairBonus * dt);
          if (cell.type === 'core') pShip.syncCoreHp(healed);
          else cell.hp = healed;
          continue;
        }

        if (c.templateId === 'fox' && (cell.type === 'shield' || cell.type === 'reactor')) {
          c.pulseCd -= dt;
          if (c.pulseCd <= 0 && pShip.maxShield > 0) {
            c.pulseCd = 3.6;
            pShip.shield = Math.min(pShip.maxShield, pShip.shield + 12);
            const pt = cellCenter(pLayout, c.x, c.y);
            state.particles.push({
              ring: true,
              x: pt.x,
              y: pt.y,
              r: 6,
              maxR: 38,
              color: '#639bff',
              life: 0.28,
              maxLife: 0.28
            });
            addFloatingText(pt.x, pt.y - 12, '🦊+12盾', '#639bff');
          }
        }

        c.actionState =
          cell.type === 'core' || cell.type === 'maglev' || cell.type === 'corridor'
            ? 'idle'
            : 'operating';

        if (c.actionState === 'idle' && !c.playerOrdered) {
          const urgentCell =
            pShip.getAliveCells().find((x) => x.fire > 0) ||
            pShip.getAliveCells().find((x) => x.hp < x.maxHp * 0.78);
          if (urgentCell && urgentCell.key !== cell.key) {
            dispatchCrewTo(c, urgentCell.x, urgentCell.y, false);
          } else if (c.templateId === 'hamster') {
            const corridors = pShip.getDockableSlots();
            if (corridors.length > 0) {
              const rnd = corridors[Math.floor(Math.random() * corridors.length)];
              dispatchCrewTo(c, rnd.x, rnd.y, false);
            }
          }
        }
      }
    }
  }

  function dispatchCrewTo(crew, tx, ty, isPlayerOrder = true) {
    const pShip = state.playerShip;
    const path = pShip.findPath(crew.gx, crew.gy, tx, ty);
    if (!path || path.length <= 1) return false;

    const prevCell = pShip.getCell(crew.gx, crew.gy);
    const destCell = pShip.getCell(tx, ty);

    if (
      isPlayerOrder &&
      (crew.templateId === 'cat' || crew.templateId === 'owl') &&
      prevCell &&
      ['laser', 'missile', 'tesla'].includes(prevCell.type) &&
      destCell &&
      destCell.fire > 0
    ) {
      triggerBanter('dragOffGun', crew.templateId);
    } else if (isPlayerOrder && path.length >= 5) {
      triggerBanter('longRun', crew.templateId);
    }

    crew.path = path.slice(1);
    crew.targetKey = ShipGrid.key(tx, ty);
    crew.playerOrdered = isPlayerOrder;
    return true;
  }

  function spawnBoarder() {
    const alive = state.playerShip.getAliveCells().filter((c) => c.type !== 'core');
    if (alive.length === 0) return;
    const target = alive[Math.floor(Math.random() * alive.length)];
    state.boarders.push({
      id: Math.random().toString(36).slice(2),
      gx: target.x,
      gy: target.y,
      hp: 64,
      maxHp: 64,
      phase: 0
    });
    const pt = cellCenter(getPlayerLayout(), target.x, target.y);
    spawnParticles(pt.x, pt.y, '#ff3e7f', 12, 85);
    addFloatingText(pt.x, pt.y - 16, '🕷️ 虫子瘫痪舱室!', '#ff3e7f', true);
    triggerBanter('boarder');
  }

  function updateBoarders(dt) {
    state.boarders = state.boarders.filter((b) => b.hp > 0);
    for (const b of state.boarders) {
      b.phase += dt * 9;
      const cell = state.playerShip.getCell(b.gx, b.gy);
      if (cell && !cell.destroyed) {
        cell.hp = Math.max(1, cell.hp - 10 * dt); // 真正有压迫感的啃食掉血！
      }
    }
  }

  function updateRoomStatuses(ship, dt, isEnemy) {
    for (const c of ship.cells.values()) {
      if (c.flashTimer > 0) c.flashTimer -= dt;
      if (c.empTimer > 0) c.empTimer = Math.max(0, c.empTimer - dt);
      if (c.lockTimer > 0) c.lockTimer = Math.max(0, c.lockTimer - dt);
      if (c.destroyed) continue;

      if (c.fire > 0) {
        const fireDmg = (3.6 + c.fire * 0.032) * dt;
        if (c.type === 'core') {
          ship.syncCoreHp(c.hp - fireDmg);
        } else {
          c.hp -= fireDmg;
        }
        const group = ship.groupMap.get(c.key);
        if (group && group.size > 1 && c.type !== 'core' && Math.random() < 0.06 * dt) {
          const other = group.cells.find((gc) => !gc.destroyed && gc.fire <= 0);
          if (other) other.fire = 38;
        }
        if (c.hp <= 0) {
          destroyCell(ship, c, isEnemy);
        }
      }
    }
  }

  function isCellJammedByBoarder(cell, isEnemy) {
    if (isEnemy) return false;
    return state.boarders.some((b) => b.gx === cell.x && b.gy === cell.y);
  }

  function updateShipSystems(ship, targetShip, dt, isEnemy) {
    const layout = isEnemy ? getEnemyLayout() : getPlayerLayout();
    const targetLayout = isEnemy ? getPlayerLayout() : getEnemyLayout();

    let globalHaste = 1.0;
    for (const g of ship.groups) {
      if (g.type === 'reactor') {
        const active = g.cells.filter(
          (c) => !c.destroyed && !c.offline && c.empTimer <= 0 && c.lockTimer <= 0 && !isCellJammedByBoarder(c, isEnemy)
        ).length;
        if (active > 0) {
          globalHaste += ROOM_TYPES.reactor.haste * active;
          if (!isEnemy && g.mannedBy.length > 0) globalHaste += 0.32;
        }
      }
    }
    if (!isEnemy) {
      if (state.shipId === 'blade') globalHaste *= 1.15;
      if (state.overdriveTimer > 0) globalHaste *= 1.9;
      if (state.crew.some((c) => c.templateId === 'hamster' && c.path.length > 0)) {
        globalHaste += 0.14;
      }
    }

    // 护盾回复（被虫子占领的护盾舱无法回盾！）
    for (const g of ship.groups) {
      if (g.type === 'shield') {
        const active = g.cells.filter(
          (c) => !c.destroyed && !c.offline && c.empTimer <= 0 && c.lockTimer <= 0 && !isCellJammedByBoarder(c, isEnemy)
        ).length;
        if (active > 0) {
          const mergeMult = active === 1 ? 1 : active === 2 ? 2.2 : active * 1.2;
          let crewMult = 1.0;
          if (!isEnemy && g.mannedBy.length > 0) {
            const best = Math.max(...g.mannedBy.map((m) => m.shieldMult));
            crewMult = 1.85 * best;
          }
          ship.shield = Math.min(
            ship.maxShield,
            ship.shield + ROOM_TYPES.shield.regen * mergeMult * crewMult * (isEnemy ? 0.78 : 1.0) * dt
          );
        }
      }
    }

    for (const g of ship.groups) {
      const cfg = ROOM_TYPES[g.type];
      if (!cfg.cooldown) continue;

      const activeCells = g.cells.filter(
        (c) => !c.destroyed && !c.offline && c.empTimer <= 0 && c.lockTimer <= 0 && !isCellJammedByBoarder(c, isEnemy)
      );
      if (activeCells.length === 0) continue;

      let manMult = isEnemy ? 0.96 : 0.85;
      if (!isEnemy && g.mannedBy.length > 0) {
        const bestW = Math.max(...g.mannedBy.map((m) => m.weaponMult));
        manMult = 1.6 * bestW * (g.mannedBy.length >= 2 ? 1.22 : 1.0);
      }

      const firePenalty = activeCells.some((c) => c.fire > 0) ? 0.6 : 1.0;
      const chargeSpeed = (globalHaste * manMult * firePenalty) / cfg.cooldown;
      g.charge += chargeSpeed * dt;

      if (g.charge >= 1) {
        const size = activeCells.length;
        const originCell = activeCells[Math.floor(Math.random() * activeCells.length)];
        const startPt = cellCenter(layout, originCell.x, originCell.y);
        const hasOwl = !isEnemy && g.mannedBy.some((m) => m.templateId === 'owl');
        const hasCat = !isEnemy && g.mannedBy.some((m) => m.templateId === 'cat');
        const critDmgMult = state.shipId === 'blade' ? 2.2 : 1.9;

        if (g.type === 'laser') {
          let shots = size >= 3 ? 3 : size === 2 ? 2 : 1;
          if (hasCat && Math.random() < 0.28) shots += 1;
          const baseDmg = cfg.damage * (size >= 2 ? 1.22 : 1.0) * (isEnemy ? 0.86 : 1.0);
          let fired = false;
          const usedSwarmIds = new Set();

          for (let s = 0; s < shots; s++) {
            const critChance = (hasOwl ? 0.35 : 0) + (!isEnemy && hasRelic('arc_capacitor') ? 0.25 : 0);
            const isCrit = !isEnemy && Math.random() < critChance;
            const dmg = Math.round(baseDmg * (isCrit ? critDmgMult : 1.0));

            if (!isEnemy) {
              const tgt = pickPlayerTarget(startPt, usedSwarmIds);
              if (!tgt) break;
              if (tgt.kind === 'swarm') {
                usedSwarmIds.add(tgt.unit.id);
                spawnProjectile({
                  kind: 'laser',
                  fromEnemy: false,
                  x: startPt.x + (s - (shots - 1) / 2) * 11,
                  y: startPt.y,
                  tx: tgt.unit.x,
                  ty: tgt.unit.y,
                  targetSwarm: tgt.unit,
                  speed: 620,
                  damage: dmg,
                  isCrit,
                  shieldMult: cfg.shieldMult,
                  bypassShield: false,
                  color: isCrit ? '#ffbe3b' : size >= 2 ? '#78ffff' : '#38e8ff',
                  radius: size >= 2 ? 4.5 : 3.2
                });
                fired = true;
              } else if (tgt.kind === 'ship' && targetLayout) {
                const endPt = cellCenter(targetLayout, tgt.cell.x, tgt.cell.y);
                spawnProjectile({
                  kind: 'laser',
                  fromEnemy: false,
                  x: startPt.x + (s - (shots - 1) / 2) * 11,
                  y: startPt.y,
                  tx: endPt.x,
                  ty: endPt.y,
                  targetCell: tgt.cell,
                  speed: 580,
                  damage: dmg,
                  isCrit,
                  shieldMult: cfg.shieldMult,
                  bypassShield: false,
                  color: isCrit ? '#ffbe3b' : size >= 2 ? '#78ffff' : '#38e8ff',
                  radius: size >= 2 ? 4.5 : 3.2
                });
                fired = true;
              }
            } else if (targetShip && targetLayout) {
              const targetCell = pickTargetCell(targetShip, false);
              if (!targetCell) break;
              const endPt = cellCenter(targetLayout, targetCell.x, targetCell.y);
              spawnProjectile({
                kind: 'laser',
                fromEnemy: true,
                x: startPt.x + (s - (shots - 1) / 2) * 12,
                y: startPt.y,
                tx: endPt.x,
                ty: endPt.y,
                targetCell,
                speed: 490,
                damage: Math.round(baseDmg),
                shieldMult: cfg.shieldMult,
                bypassShield: false,
                color: '#ff3e7f',
                radius: size >= 2 ? 4.2 : 3.0
              });
              fired = true;
            }
          }
          if (fired) {
            g.charge = 0;
            SFX.laser();
          } else {
            g.charge = 1;
          }
        } else if (g.type === 'missile') {
          let volleys = size >= 3 ? 3 : size === 2 ? 2 : 1;
          if (hasCat && Math.random() < 0.25) volleys += 1;
          const aoeMult = !isEnemy && hasRelic('cluster_warhead') ? 1.4 : 1.0;
          const baseDmg = cfg.damage * (size >= 2 ? 1.15 : 1.0) * (isEnemy ? 0.8 : 1.0);
          let fired = false;
          const usedSwarmIds = new Set();

          for (let s = 0; s < volleys; s++) {
            const isCrit = hasOwl && Math.random() < 0.35;
            const dmg = Math.round(baseDmg * (isCrit ? critDmgMult : 1.0));

            if (!isEnemy) {
              const tgt = pickPlayerTarget(startPt, usedSwarmIds);
              if (!tgt) break;
              if (tgt.kind === 'swarm') {
                usedSwarmIds.add(tgt.unit.id);
                spawnProjectile({
                  kind: 'missile',
                  fromEnemy: false,
                  x: startPt.x + (s - (volleys - 1) / 2) * 14,
                  y: startPt.y,
                  tx: tgt.unit.x,
                  ty: tgt.unit.y,
                  targetSwarm: tgt.unit,
                  aoeRadius: Math.round((size >= 2 ? 68 : 54) * aoeMult),
                  cluster: hasRelic('cluster_warhead'),
                  speed: 275,
                  damage: dmg,
                  isCrit,
                  shieldMult: 1,
                  bypassShield: true,
                  fireChance: cfg.fireChance,
                  color: '#ffbe3b',
                  radius: 5.2,
                  interceptable: true
                });
                fired = true;
              } else if (tgt.kind === 'ship' && targetLayout) {
                const endPt = cellCenter(targetLayout, tgt.cell.x, tgt.cell.y);
                spawnProjectile({
                  kind: 'missile',
                  fromEnemy: false,
                  x: startPt.x + (s - (volleys - 1) / 2) * 14,
                  y: startPt.y,
                  tx: endPt.x,
                  ty: endPt.y,
                  targetCell: tgt.cell,
                  aoeRadius: Math.round((size >= 2 ? 56 : 42) * aoeMult),
                  cluster: hasRelic('cluster_warhead'),
                  speed: 255,
                  damage: dmg,
                  isCrit,
                  shieldMult: 1,
                  bypassShield: true,
                  fireChance: cfg.fireChance,
                  color: '#ffbe3b',
                  radius: 5.2,
                  interceptable: true
                });
                fired = true;
              }
            } else if (targetShip && targetLayout) {
              const targetCell = pickTargetCell(targetShip, false);
              if (!targetCell) break;
              const endPt = cellCenter(targetLayout, targetCell.x, targetCell.y);
              spawnProjectile({
                kind: 'missile',
                fromEnemy: true,
                x: startPt.x + (s - (volleys - 1) / 2) * 14,
                y: startPt.y,
                tx: endPt.x,
                ty: endPt.y,
                targetCell,
                speed: 230,
                damage: Math.round(baseDmg),
                shieldMult: 1,
                bypassShield: true,
                fireChance: cfg.fireChance,
                color: '#ff5938',
                radius: 5.0,
                interceptable: true
              });
              fired = true;
            }
          }
          if (fired) {
            g.charge = 0;
            SFX.missile();
          } else {
            g.charge = 1;
          }
        } else if (g.type === 'tesla') {
          if (isEnemy) {
            // 敌方电弧塔向玩家船发射高压麻痹雷击！
            g.charge = 0;
            if (targetShip && targetLayout) {
              const tCell = pickTargetCell(targetShip, false);
              if (tCell) {
                const endPt = cellCenter(targetLayout, tCell.x, tCell.y);
                state.particles.push({
                  lightning: true,
                  x1: startPt.x,
                  y1: startPt.y,
                  x2: endPt.x,
                  y2: endPt.y,
                  color: '#c084fc',
                  life: 0.25,
                  maxLife: 0.25
                });
                resolveProjectileHit({
                  kind: 'laser',
                  fromEnemy: true,
                  tx: endPt.x,
                  ty: endPt.y,
                  targetCell: tCell,
                  damage: 14,
                  shieldMult: 1.5,
                  bypassShield: false,
                  color: '#c084fc'
                });
                SFX.tesla();
              }
            }
          } else {
            const maxChains = (size >= 3 ? 10 : size === 2 ? 7 : 4) + (hasRelic('arc_capacitor') ? 3 : 0);
            const isCrit = hasOwl && Math.random() < 0.35;
            const dmg = Math.round(cfg.damage * (size >= 2 ? 1.2 : 1.0) * (isCrit ? critDmgMult : 1.0));
            const aliveSwarm = state.swarmEnemies.filter((u) => u.hp > 0);
            if (aliveSwarm.length === 0 && !state.enemyShip) {
              g.charge = 1;
            } else {
              g.charge = 0;
              const hitSet = new Set();
              let prevX = startPt.x;
              let prevY = startPt.y;
              let chains = 0;

              while (chains < maxChains) {
                let best = null;
                let bestD = Infinity;
                for (const u of state.swarmEnemies) {
                  if (u.hp <= 0 || hitSet.has(u.id)) continue;
                  const d = Math.hypot(u.x - prevX, u.y - prevY);
                  if (d < bestD && (chains === 0 || d <= 170)) {
                    bestD = d;
                    best = u;
                  }
                }
                if (!best) break;
                hitSet.add(best.id);
                state.particles.push({
                  lightning: true,
                  x1: prevX,
                  y1: prevY,
                  x2: best.x,
                  y2: best.y,
                  color: '#d8a6ff',
                  life: 0.24,
                  maxLife: 0.24
                });
                best.slowTimer = Math.max(best.slowTimer, 1.5);
                damageSwarmEnemy(best, dmg, '#c084fc', isCrit);
                prevX = best.x;
                prevY = best.y;
                chains++;
              }

              if (chains < maxChains && state.enemyShip && targetLayout) {
                const eCell = pickTargetCell(state.enemyShip, true);
                if (eCell) {
                  const endPt = cellCenter(targetLayout, eCell.x, eCell.y);
                  state.particles.push({
                    lightning: true,
                    x1: prevX,
                    y1: prevY,
                    x2: endPt.x,
                    y2: endPt.y,
                    color: '#d8a6ff',
                    life: 0.26,
                    maxLife: 0.26
                  });
                  resolveProjectileHit({
                    kind: 'laser',
                    fromEnemy: false,
                    tx: endPt.x,
                    ty: endPt.y,
                    targetCell: eCell,
                    damage: dmg,
                    shieldMult: 1.6,
                    bypassShield: false,
                    color: '#c084fc'
                  });
                  chains++;
                }
              }

              if (chains > 0) {
                SFX.tesla();
                if (chains >= 4) triggerBanter('teslaZap');
              }
            }
          }
        } else if (g.type === 'drone_bay' && !isEnemy) {
          const maxDrones = getMaxAllyDrones();
          const permanentDrones = state.allyDrones.filter((d) => !d.temporary);
          if (permanentDrones.length < maxDrones) {
            g.charge = 0;
            const spawnNum = size >= 2 ? 2 : 1;
            for (let k = 0; k < spawnNum && state.allyDrones.filter((d) => !d.temporary).length < maxDrones; k++) {
              const counts = { attacker: 0, salvager: 0, interceptor: 0, bomber: 0 };
              for (const d of state.allyDrones) if (!d.temporary) counts[d.role] = (counts[d.role] || 0) + 1;
              let role = 'attacker';
              if (counts.interceptor < Math.max(1, Math.floor(maxDrones / 3))) role = 'interceptor';
              else if (counts.salvager < 1) role = 'salvager';
              else if (size >= 2 && counts.bomber < Math.max(1, Math.floor(maxDrones / 4))) role = 'bomber';
              spawnAllyDrone(startPt.x, startPt.y, role, false);
            }
            SFX.drone();
            triggerBanter('droneLaunch');
          } else {
            g.charge = 1;
          }
        } else if (g.type === 'bot_bay' && !isEnemy) {
          const maxBots = getMaxMiniBots();
          if (state.miniBots.length < maxBots) {
            g.charge = 0;
            const roles = ['chargebot', 'fixbot', 'firebot', 'guardbot'];
            const nextRole = roles[state.miniBots.length % roles.length];
            spawnMiniBot(originCell.x, originCell.y, nextRole);
            SFX.drone();
            addFloatingText(startPt.x, startPt.y - 10, `🤖 ${MINIBOT_ROLES[nextRole].label}出动!`, '#5eead4');
            triggerBanter('minionBusy');
          } else {
            g.charge = 0;
            state.overdriveCharge = Math.min(100, state.overdriveCharge + 3);
          }
        } else {
          g.charge = 0;
        }
      }
    }
  }

  function pickPlayerTarget(originPt, excludeSwarmIds = null) {
    if (state.focusSwarmId) {
      const focused = state.swarmEnemies.find((u) => u.id === state.focusSwarmId && u.hp > 0);
      if (focused) return { kind: 'swarm', unit: focused };
      state.focusSwarmId = null;
    }

    if (state.focusEnemyKey && state.enemyShip) {
      const focusedCell = state.enemyShip.cells.get(state.focusEnemyKey);
      if (focusedCell && !focusedCell.destroyed) return { kind: 'ship', cell: focusedCell };
      state.focusEnemyKey = null;
    }

    const aliveSwarm = state.swarmEnemies.filter((u) => u.hp > 0);
    if (aliveSwarm.length > 0) {
      const pool =
        excludeSwarmIds && aliveSwarm.some((u) => !excludeSwarmIds.has(u.id))
          ? aliveSwarm.filter((u) => !excludeSwarmIds.has(u.id))
          : aliveSwarm;

      const urgent = pool
        .filter((u) => u.behavior === 'kamikaze' && u.y > 165)
        .sort((a, b) => b.y - a.y)[0];
      if (urgent) return { kind: 'swarm', unit: urgent };

      let best = pool[0];
      let bestScore = Infinity;
      for (const u of pool) {
        const score =
          Math.hypot(u.x - originPt.x, (u.y - originPt.y) * 0.7) -
          (u.behavior === 'kamikaze' ? 40 : 0) -
          (u.charging ? 35 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = u;
        }
      }
      if (best) return { kind: 'swarm', unit: best };
    }

    if (state.enemyShip) {
      const cell = pickTargetCell(state.enemyShip, true);
      if (cell) return { kind: 'ship', cell };
    }
    return null;
  }

  function pickTargetCell(targetShip, playerShooting) {
    if (!targetShip) return null;
    if (playerShooting && state.focusEnemyKey) {
      const focused = targetShip.cells.get(state.focusEnemyKey);
      if (focused && !focused.destroyed) return focused;
      state.focusEnemyKey = null;
    }
    const alive = targetShip.getAliveCells();
    if (alive.length === 0) return null;
    return alive[Math.floor(Math.random() * alive.length)];
  }

  function spawnProjectile(p) {
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    p.vx = (dx / dist) * p.speed;
    p.vy = (dy / dist) * p.speed;
    p.dead = false;
    state.projectiles.push(p);
  }

  function updateZoneHazards(dt) {
    const zone = ZONES[state.zoneIdx];
    state.hazardTimer -= dt;
    if (state.hazardTimer > 0) return;

    if (zone.hazard === 'meteor') {
      state.hazardTimer = 10.5;
      spawnSwarmEnemy('asteroid');
      spawnSwarmEnemy('asteroid');
    } else if (zone.hazard === 'emp') {
      state.hazardTimer = 10.5;
      const unmanned = state.playerShip.getAliveCells().filter((c) => {
        const g = state.playerShip.groupMap.get(c.key);
        return c.type !== 'core' && (!g || g.mannedBy.length === 0);
      });
      if (unmanned.length > 0) {
        const victim = unmanned[Math.floor(Math.random() * unmanned.length)];
        victim.empTimer = 6.0;
        const pt = cellCenter(getPlayerLayout(), victim.x, victim.y);
        spawnParticles(pt.x, pt.y, '#c084fc', 12, 70);
        addFloatingText(pt.x, pt.y - 12, '⚡ EMP瘫痪!', '#c084fc', true);
        triggerBanter('emp');
      }
    } else if (zone.hazard === 'flare') {
      state.hazardTimer = 10.5;
      const candidates = state.playerShip.getAliveCells().filter((c) => c.type !== 'core' && c.fire <= 0);
      const hits = Math.min(2, candidates.length);
      for (let i = 0; i < hits; i++) {
        const idx = Math.floor(Math.random() * candidates.length);
        const victim = candidates.splice(idx, 1)[0];
        victim.fire = 58;
        const pt = cellCenter(getPlayerLayout(), victim.x, victim.y);
        spawnParticles(pt.x, pt.y, '#ff7847', 14, 80);
        addFloatingText(pt.x, pt.y - 12, '🔥 耀斑引燃!', '#ff8a47', true);
      }
      if (hits > 0) {
        triggerShake(0.16, 3.5);
        triggerBanter('solarFlare');
      }
    } else if (zone.hazard === 'lock') {
      state.hazardTimer = 11.0;
      const singleRooms = state.playerShip.getAliveCells().filter((c) => {
        const g = state.playerShip.groupMap.get(c.key);
        return c.type !== 'core' && g && g.size === 1;
      });
      if (singleRooms.length > 0) {
        const victim = singleRooms[Math.floor(Math.random() * singleRooms.length)];
        victim.lockTimer = 5.5;
        const pt = cellCenter(getPlayerLayout(), victim.x, victim.y);
        addFloatingText(pt.x, pt.y - 12, '👁️ 空间锁舱!', '#ffbe3b', true);
      }
    }
  }

  function updateProjectiles(dt) {
    for (const p of state.projectiles) {
      if (p.dead) continue;

      if (p.targetSwarm) {
        if (p.targetSwarm.hp > 0) {
          p.tx = p.targetSwarm.x;
          p.ty = p.targetSwarm.y;
          const dx = p.tx - p.x;
          const dy = p.ty - p.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          p.vx = (dx / d) * p.speed;
          p.vy = (dy / d) * p.speed;
        } else if (p.kind === 'missile' && !p.fromEnemy) {
          const next = pickPlayerTarget({ x: p.x, y: p.y });
          if (next && next.kind === 'swarm') p.targetSwarm = next.unit;
          else p.targetSwarm = null;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.kind === 'missile' && Math.random() < 0.65) {
        spawnParticles(p.x, p.y, p.color, 1, 18);
      }

      const hitRadius = p.targetSwarm ? p.targetSwarm.radius + 6 : 8;
      const distToTarget = Math.hypot(p.tx - p.x, p.ty - p.y);
      if (distToTarget <= p.speed * dt + hitRadius) {
        p.dead = true;
        resolveProjectileHit(p);
      }
    }
    state.projectiles = state.projectiles.filter((p) => !p.dead);
  }

  function resolveProjectileHit(p) {
    if (!p.fromEnemy && p.targetSwarm) {
      state.overdriveCharge = Math.min(100, state.overdriveCharge + 4.0);
      if (p.targetSwarm.hp > 0) {
        damageSwarmEnemy(p.targetSwarm, p.damage, p.color, !!p.isCrit);
      }
      if (p.aoeRadius) {
        state.particles.push({
          ring: true,
          x: p.tx,
          y: p.ty,
          r: 8,
          maxR: p.aoeRadius,
          color: '#ffbe3b',
          life: 0.28,
          maxLife: 0.28
        });
        SFX.explode();
        triggerShake(0.1, 3.5);
        for (const other of [...state.swarmEnemies]) {
          if (other === p.targetSwarm || other.hp <= 0) continue;
          if (Math.hypot(other.x - p.tx, other.y - p.ty) <= p.aoeRadius + other.radius) {
            damageSwarmEnemy(other, Math.round(p.damage * 0.65), '#ff9b42');
          }
        }
        if (p.cluster) {
          const nearby = state.swarmEnemies.filter((u) => u.hp > 0 && u !== p.targetSwarm).slice(0, 2);
          for (const nb of nearby) {
            spawnProjectile({
              kind: 'missile',
              fromEnemy: false,
              x: p.tx,
              y: p.ty,
              tx: nb.x,
              ty: nb.y,
              targetSwarm: nb,
              speed: 310,
              damage: Math.round(p.damage * 0.55),
              shieldMult: 1,
              bypassShield: true,
              color: '#ff7847',
              radius: 3.4
            });
          }
        }
      } else {
        SFX.hit();
      }
      return;
    }

    const ship = p.fromEnemy ? state.playerShip : state.enemyShip;
    if (!ship) return;
    const isEnemyTarget = !p.fromEnemy;

    state.overdriveCharge = Math.min(100, state.overdriveCharge + (p.fromEnemy ? 4.2 : 4.5));

    if (!p.bypassShield && ship.shield > 0) {
      const shieldDmg = p.damage * (p.shieldMult || 1);
      const hadShield = ship.shield > 0;
      const overflow = Math.max(0, shieldDmg - ship.shield);
      ship.shield = Math.max(0, ship.shield - shieldDmg);
      spawnParticles(p.tx, p.ty, '#639bff', 7, 70);
      if (shieldDmg >= 14) {
        addFloatingText(p.tx, p.ty - 10, `-${Math.round(shieldDmg)}盾`, '#639bff');
      }
      SFX.shieldHit();

      if (!isEnemyTarget && hasRelic('prism_reflector')) {
        const retarget = pickPlayerTarget({ x: p.tx, y: p.ty });
        if (retarget && retarget.kind === 'swarm') {
          spawnProjectile({
            kind: 'laser',
            fromEnemy: false,
            x: p.tx,
            y: p.ty,
            tx: retarget.unit.x,
            ty: retarget.unit.y,
            targetSwarm: retarget.unit,
            speed: 620,
            damage: 24,
            shieldMult: 1.5,
            bypassShield: false,
            color: '#639bff',
            radius: 3.8
          });
        }
      }

      if (hadShield && ship.shield === 0 && !isEnemyTarget) {
        triggerBanter('shieldBreak');
      }
      // 死光击碎护盾后溢出的伤害继续穿透进船体！
      if (p.kind !== 'death_beam' || overflow <= 0) return;
      p = { ...p, damage: Math.round(overflow * 0.6), bypassShield: true };
    }

    let cell = p.targetCell;
    if (!cell || cell.destroyed) cell = pickTargetCell(ship, isEnemyTarget);
    if (!cell) return;

    let finalDmg = p.damage;
    if (!isEnemyTarget) {
      const hasBotInCell = state.crew.some(
        (c) => c.templateId === 'bot' && c.path.length === 0 && c.gx === cell.x && c.gy === cell.y
      );
      if (hasBotInCell) finalDmg = Math.round(finalDmg * 0.6);
    }

    if (cell.type === 'core') {
      ship.syncCoreHp(cell.hp - finalDmg, 0.14);
    } else {
      cell.hp -= finalDmg;
      cell.flashTimer = 0.14;
    }

    // ☢️ 旗舰蓄力舱破招打断检测！
    if (isEnemyTarget && state.enemyCharge && state.enemyCharge.sourceCell.key === cell.key) {
      state.enemyCharge.dmgTaken += finalDmg;
      if (state.enemyCharge.dmgTaken >= state.enemyCharge.threshold) {
        state.enemyCharge = null;
        state.enemyChargeTimer = state.enemyTemplate.chargeInterval || 7.5;
        ship.shield = Math.max(0, ship.shield - 25);
        state.overdriveCharge = Math.min(100, state.overdriveCharge + 18);
        SFX.merge();
        spawnParticles(p.tx, p.ty, '#42f59b', 18, 120);
        addFloatingText(p.tx, p.ty - 20, '💥 破招打断敌舰死光! +18%过载', '#42f59b', true);
        triggerBanter('interrupt');
      }
    }

    spawnParticles(p.tx, p.ty, p.color, 9, 85);
    if (finalDmg >= 14 || p.isCrit || p.fromEnemy) {
      addFloatingText(p.tx, p.ty - 10, `-${finalDmg}`, p.fromEnemy ? '#ff3e7f' : '#ffbe3b', !!p.isCrit);
    }
    SFX.hit();
    triggerShake(0.11, p.kind === 'missile' || p.kind === 'death_beam' ? 5.5 : 2.5);

    if (p.fireChance && Math.random() < p.fireChance && cell.hp > 0) {
      cell.fire = Math.min(100, cell.fire + 58);
      if (!isEnemyTarget) triggerBanter('fire');
    }

    if (cell.hp <= 0) {
      destroyCell(ship, cell, isEnemyTarget);
    }
  }

  function destroyCell(ship, cell, isEnemy) {
    if (cell.destroyed && cell.type !== 'core') return;
    if (cell.type === 'core') {
      ship.syncCoreHp(0);
    } else {
      cell.destroyed = true;
      cell.hp = 0;
      cell.fire = 0;
    }

    const layout = isEnemy ? getEnemyLayout() : getPlayerLayout();
    const pt = cellCenter(layout, cell.x, cell.y);
    spawnParticles(pt.x, pt.y, '#ff7847', 18, 130);
    SFX.explode();
    triggerShake(0.22, 6.5);

    const severed = ship.checkConnectivity();
    if (isEnemy && severed.length > 0) {
      for (const sc of severed) {
        const spt = cellCenter(layout, sc.x, sc.y);
        state.detachedDebris.push({
          x: spt.x,
          y: spt.y,
          vx: (sc.x - ship.getCore().x) * 38 + (Math.random() - 0.5) * 30,
          vy: -35 - Math.random() * 40,
          rot: 0,
          vrot: (Math.random() - 0.5) * 4.5,
          size: layout.tileSize - 6,
          icon: ROOM_TYPES[sc.type].icon,
          color: ROOM_TYPES[sc.type].color,
          life: 2.2
        });
        spawnParticles(spt.x, spt.y, '#ffbe3b', 14, 110);
      }
      addFloatingText(W / 2, 125, `💥 结构切断！外翼解体 ×${severed.length}！`, '#ffbe3b', true);
      triggerBanter('enemyWingBreak');
    }
  }

  function handleBattleVictory() {
    SFX.merge();
    const tpl = state.enemyTemplate;

    if (tpl.isBoss) {
      showEndingOverlay(true);
      return;
    }

    state.battlesWon += 1;
    const rewardScrap = tpl.rewardScrap || 50;
    state.scrap += rewardScrap;
    state.playerShip.restoreAfterBattle();
    state.enemyShip = null;
    state.enemyCharge = null;
    state.swarmEnemies = [];
    state.allyDrones = [];
    state.miniBots = [];
    state.scrapDrops = [];
    state.spawnQueue = [];
    state.waveBanner = null;
    state.focusEnemyKey = null;
    state.focusSwarmId = null;
    state.projectiles = [];
    state.boarders = [];
    state.draggingCrew = null;
    state.dragPreviewPath = null;
    state.selectedCrewId = null;
    state.manualSlowMo = false;

    addCommLog(
      '🏆 战斗胜利',
      '#42f59b',
      `击溃【${tpl.name}】（击落 ${state.killCount} 敌机）！缴获 🔩${rewardScrap} 废料！`
    );
    updateHUD();

    const grantRelicAfter = state.battlesWon % 2 === 0;
    openLootDraftOverlay(rewardScrap, tpl.name, grantRelicAfter);
  }

  // ============================================================
  // 粒子、节制飘字与镜头微震
  // ============================================================
  function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = Math.random() * speed + 12;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        r: Math.random() * 2.5 + 1.0,
        color,
        life: 0.32 + Math.random() * 0.28,
        maxLife: 0.6
      });
    }
  }

  function addFloatingText(x, y, text, color, important = false) {
    // 画面清爽控制：上限 14 条，重要提示优先保留，普通小数字不刷屏！
    if (!important && state.floatingTexts.length >= 10) return;
    if (state.floatingTexts.length >= 14) state.floatingTexts.shift();
    state.floatingTexts.push({ x, y, text, color, important, life: important ? 1.45 : 1.05, maxLife: important ? 1.45 : 1.05 });
  }

  function triggerShake(dur, mag) {
    state.shakeTimer = Math.max(state.shakeTimer, dur);
    state.shakeMag = Math.max(state.shakeMag, mag);
  }

  // ============================================================
  // 船坞拖放 + 逐格扩建蓝图 + 战斗指针交互
  // ============================================================
  const dragGhostEl = document.createElement('div');
  dragGhostEl.className = 'drag-ghost hidden';
  if (document.body && document.body.appendChild) {
    document.body.appendChild(dragGhostEl);
  }

  function updateDragGhost() {
    const dd = state && state.dockDrag;
    if (!dd || !dd.moved) {
      dragGhostEl.classList.add('hidden');
      return;
    }
    const cfg = ROOM_TYPES[dd.type];
    const overHull = dd.hoverCell !== null;
    dragGhostEl.classList.remove('hidden');
    dragGhostEl.style.left = `${dd.curX}px`;
    dragGhostEl.style.top = `${dd.curY}px`;
    if (dd.source === 'board' && !overHull) {
      dragGhostEl.innerHTML = `<span class="dg-icon">📦</span><span class="dg-label">松手收回背包</span>`;
      dragGhostEl.className = 'drag-ghost unpack';
    } else {
      const willMerge =
        dd.hoverCell &&
        state.playerShip.wouldMergeAt(
          dd.hoverCell.gx,
          dd.hoverCell.gy,
          dd.type,
          dd.source === 'board' ? ShipGrid.key(dd.gx, dd.gy) : null
        );
      dragGhostEl.innerHTML = `<span class="dg-icon">${cfg.icon}</span><span class="dg-label">${
        willMerge ? '✨ n+n并舱!' : cfg.short
      }</span>`;
      dragGhostEl.className = 'drag-ghost' + (willMerge ? ' merge' : '');
    }
  }

  function startDockDrag(dragInfo) {
    if (!state || state.mode !== 'dock') return;
    state.dockDrag = dragInfo;
    updateDragGhost();
  }

  function computeDockHover(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return null;
    }
    const sx = ((clientX - rect.left) / rect.width) * W;
    const sy = ((clientY - rect.top) / rect.height) * H;
    const layout = getPlayerLayout();
    const { gx, gy } = screenToGrid(layout, sx, sy);
    if (!state.playerShip.inHull(gx, gy)) return null;
    const cell = state.playerShip.getCell(gx, gy);
    if (!cell || cell.type === 'core') return null;
    return { gx, gy, cell };
  }

  function placeInventoryModuleAt(invIdx, gx, gy) {
    if (invIdx < 0 || invIdx >= state.inventory.length) return false;
    const target = state.playerShip.getCell(gx, gy);
    if (!target || target.type === 'core') return false;

    const modType = state.inventory[invIdx];
    const replacedType = target.type !== 'corridor' ? target.type : null;
    const willMerge = state.playerShip.wouldMergeAt(gx, gy, modType);

    state.playerShip.addRoom(gx, gy, modType);
    state.inventory.splice(invIdx, 1);
    if (replacedType) state.inventory.push(replacedType);
    if (state.selectedInvIdx >= state.inventory.length) {
      state.selectedInvIdx = state.inventory.length - 1;
    }

    const layout = getPlayerLayout();
    const cpt = cellCenter(layout, gx, gy);
    if (willMerge) {
      SFX.merge();
      spawnParticles(cpt.x, cpt.y, '#ffbe3b', 22, 110);
      addFloatingText(cpt.x, cpt.y - 12, '✨ n+n 并舱打通！', '#ffbe3b', true);
      triggerBanter('merge', null, true);
    } else {
      SFX.weld();
      spawnParticles(cpt.x, cpt.y, '#38e8ff', 14, 80);
      addFloatingText(
        cpt.x,
        cpt.y - 10,
        replacedType ? `替换 ${ROOM_TYPES[modType].short}` : `安装 ${ROOM_TYPES[modType].short}`,
        '#38e8ff',
        true
      );
      triggerBanter('weld');
    }
    state.playerShip.shield = state.playerShip.maxShield;
    renderBottomBar();
    renderRoster();
    return true;
  }

  function unpackRoomAt(gx, gy) {
    const existing = state.playerShip.getCell(gx, gy);
    if (!existing || existing.type === 'core' || existing.type === 'corridor') return false;
    if (!state.playerShip.canRemoveCell(gx, gy)) return false;

    state.inventory.push(existing.type);
    state.selectedInvIdx = state.inventory.length - 1;
    state.playerShip.removeRoom(gx, gy);
    state.playerShip.shield = state.playerShip.maxShield;
    SFX.weld();
    const cpt = cellCenter(getPlayerLayout(), gx, gy);
    addFloatingText(cpt.x, cpt.y - 8, '📦 已收回背包', '#ffbe3b', true);
    renderBottomBar();
    renderRoster();
    return true;
  }

  function finishDockDrag(clientX, clientY) {
    const dd = state && state.dockDrag;
    if (!dd) return;
    state.dockDrag = null;
    dragGhostEl.classList.add('hidden');
    if (state.mode !== 'dock') return;

    const hover = computeDockHover(clientX, clientY);
    if (!dd.moved) {
      if (dd.source === 'inventory') {
        state.relocateMode = false;
        state.selectedInvIdx = dd.invIdx;
        renderBottomBar();
      } else if (dd.source === 'board' && state.relocateMode) {
        unpackRoomAt(dd.gx, dd.gy);
      }
      return;
    }

    if (dd.source === 'inventory') {
      if (hover) placeInventoryModuleAt(dd.invIdx, hover.gx, hover.gy);
      else renderBottomBar();
    } else if (dd.source === 'board') {
      if (!hover) {
        unpackRoomAt(dd.gx, dd.gy);
      } else if (hover.gx !== dd.gx || hover.gy !== dd.gy) {
        const ignoreKey = ShipGrid.key(dd.gx, dd.gy);
        const willMerge = state.playerShip.wouldMergeAt(hover.gx, hover.gy, dd.type, ignoreKey);
        if (state.playerShip.moveOrSwapRoom(dd.gx, dd.gy, hover.gx, hover.gy)) {
          for (const c of state.crew) {
            if (c.gx === dd.gx && c.gy === dd.gy) {
              c.gx = hover.gx;
              c.gy = hover.gy;
              c.x = hover.gx;
              c.y = hover.gy;
            } else if (c.gx === hover.gx && c.gy === hover.gy) {
              c.gx = dd.gx;
              c.gy = dd.gy;
              c.x = dd.gx;
              c.y = dd.gy;
            }
          }
          const cpt = cellCenter(getPlayerLayout(), hover.gx, hover.gy);
          if (willMerge) {
            SFX.merge();
            spawnParticles(cpt.x, cpt.y, '#ffbe3b', 22, 110);
            addFloatingText(cpt.x, cpt.y - 12, '✨ n+n 并舱打通！', '#ffbe3b', true);
            triggerBanter('merge', null, true);
          } else {
            SFX.weld();
            spawnParticles(cpt.x, cpt.y, '#38e8ff', 12, 70);
            addFloatingText(cpt.x, cpt.y - 10, '✓ 舱位已调整', '#38e8ff');
          }
          state.playerShip.shield = state.playerShip.maxShield;
          renderBottomBar();
          renderRoster();
        }
      }
    }
  }

  window.addEventListener('pointermove', (e) => {
    if (!state || state.mode !== 'dock' || !state.dockDrag) return;
    const dd = state.dockDrag;
    dd.curX = e.clientX;
    dd.curY = e.clientY;
    if (!dd.moved && Math.hypot(dd.curX - dd.startX, dd.curY - dd.startY) >= 6) {
      dd.moved = true;
    }
    if (dd.moved) {
      dd.hoverCell = computeDockHover(e.clientX, e.clientY);
      updateDragGhost();
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (!state || !state.dockDrag) return;
    finishDockDrag(e.clientX, e.clientY);
  });

  window.addEventListener('pointercancel', () => {
    if (!state || !state.dockDrag) return;
    state.dockDrag = null;
    dragGhostEl.classList.add('hidden');
  });

  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    const pt = getCanvasPos(e);
    if (state.mode === 'dock') {
      handleDockPointerDown(e, pt);
    } else if (state.mode === 'battle') {
      canvas.setPointerCapture(e.pointerId);
      handleBattlePointerDown(pt);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.mode !== 'battle' || !state.draggingCrew) return;
    const pt = getCanvasPos(e);
    state.dragPos = pt;
    const layout = getPlayerLayout();
    const { gx, gy } = screenToGrid(layout, pt.x, pt.y);
    const cell = state.playerShip.getCell(gx, gy);
    if (cell && !cell.destroyed) {
      state.dragPreviewPath = state.playerShip.findPath(
        state.draggingCrew.gx,
        state.draggingCrew.gy,
        gx,
        gy
      );
    } else {
      state.dragPreviewPath = null;
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (state.mode !== 'battle' || !state.draggingCrew) return;
    const pt = getCanvasPos(e);
    const layout = getPlayerLayout();
    const { gx, gy } = screenToGrid(layout, pt.x, pt.y);
    const cell = state.playerShip.getCell(gx, gy);

    if (cell && !cell.destroyed) {
      dispatchCrewTo(state.draggingCrew, gx, gy, true);
      state.selectedCrewId = null;
    } else {
      state.selectedCrewId = state.draggingCrew.id;
    }
    state.draggingCrew = null;
    state.dragPreviewPath = null;
    updateBattleBottomBar(false);
  });

  canvas.addEventListener('pointercancel', () => {
    if (!state || !state.draggingCrew) return;
    state.draggingCrew = null;
    state.dragPreviewPath = null;
  });

  function handleDockPointerDown(e, pt) {
    const layout = getPlayerLayout();
    const { gx, gy } = screenToGrid(layout, pt.x, pt.y);

    // 1. 点击船外相邻的 🔒 锁定蓝图格 -> 花废料逐格扩建船体甲板！
    if (!state.playerShip.inHull(gx, gy) && state.playerShip.inBlueprint(gx, gy)) {
      const expandable = state.playerShip.getExpandableSlots();
      if (expandable.some((s) => s.x === gx && s.y === gy)) {
        const cost = state.playerShip.getExpandCost();
        const cpt = cellCenter(layout, gx, gy);
        if (state.scrap >= cost) {
          state.scrap -= cost;
          state.playerShip.unlockHullTile(gx, gy);
          SFX.merge();
          spawnParticles(cpt.x, cpt.y, '#42f59b', 18, 95);
          addFloatingText(cpt.x, cpt.y - 10, `✨ 船体扩建 +1格!`, '#42f59b', true);
          triggerBanter('expandHull');
          updateHUD();
          renderBottomBar();
        } else {
          SFX.blip();
          addFloatingText(cpt.x, cpt.y - 10, `扩建需 ${cost}🔩`, '#ff3e7f', true);
        }
      }
      return;
    }

    if (!state.playerShip.inHull(gx, gy)) return;

    const existing = state.playerShip.getCell(gx, gy);
    if (!existing || existing.type === 'core') return;

    if (existing.type !== 'corridor') {
      startDockDrag({
        source: 'board',
        gx,
        gy,
        type: existing.type,
        startX: e.clientX,
        startY: e.clientY,
        curX: e.clientX,
        curY: e.clientY,
        moved: false,
        hoverCell: { gx, gy, cell: existing }
      });
      return;
    }

    if (
      existing.type === 'corridor' &&
      !state.relocateMode &&
      state.inventory.length > 0 &&
      state.selectedInvIdx >= 0
    ) {
      placeInventoryModuleAt(state.selectedInvIdx, gx, gy);
    }
  }

  function handleBattlePointerDown(pt) {
    for (const u of state.swarmEnemies) {
      if (u.hp <= 0) continue;
      if (Math.hypot(pt.x - u.x, pt.y - u.y) <= u.radius + 12) {
        state.focusSwarmId = u.id;
        state.focusEnemyKey = null;
        SFX.blip();
        addFloatingText(u.x, u.y - 16, u.charging ? `🎯 集火打断 ${u.name}!` : `🎯 锁定 ${u.name}`, '#ff3e7f', true);
        return;
      }
    }

    const eLayout = getEnemyLayout();
    if (eLayout && state.enemyShip) {
      const eg = screenToGrid(eLayout, pt.x, pt.y);
      const eCell = state.enemyShip.getCell(eg.gx, eg.gy);
      if (eCell && !eCell.destroyed) {
        state.focusEnemyKey = eCell.key;
        state.focusSwarmId = null;
        SFX.blip();
        const cpt = cellCenter(eLayout, eCell.x, eCell.y);
        addFloatingText(cpt.x, cpt.y - 14, `🎯 集火 ${ROOM_TYPES[eCell.type].short}!`, '#ff3e7f', true);
        return;
      }
    }

    const pLayout = getPlayerLayout();
    let hitCrew = null;
    let bestDist = 28;
    for (const c of state.crew) {
      const cpt = cellCenter(pLayout, c.x, c.y);
      const d = Math.hypot(pt.x - cpt.x, pt.y - cpt.y);
      if (d < bestDist) {
        bestDist = d;
        hitCrew = c;
      }
    }

    if (hitCrew) {
      state.draggingCrew = hitCrew;
      state.dragPos = pt;
      state.dragPreviewPath = null;
      SFX.blip();
      return;
    }

    const pg = screenToGrid(pLayout, pt.x, pt.y);
    const pCell = state.playerShip.getCell(pg.gx, pg.gy);
    if (pCell && !pCell.destroyed) {
      if (state.selectedCrewId) {
        const chosen = state.crew.find((c) => c.id === state.selectedCrewId);
        if (chosen) {
          dispatchCrewTo(chosen, pg.gx, pg.gy, true);
          state.selectedCrewId = null;
          updateBattleBottomBar(false);
        }
      } else {
        const inRoomCrew = state.crew.find((c) => c.gx === pg.gx && c.gy === pg.gy);
        if (inRoomCrew) {
          state.draggingCrew = inRoomCrew;
          state.dragPos = pt;
          SFX.blip();
        }
      }
    }
  }

  // ============================================================
  // 渲染管线 (Canvas 2D)
  // ============================================================
  function drawZoneBackground(zone, nowSec) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, zone.bgTop);
    bgGrad.addColorStop(1, zone.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const nebGrad = ctx.createRadialGradient(W * 0.5, H * 0.3, 12, W * 0.5, H * 0.3, W * 0.78);
    nebGrad.addColorStop(0, zone.nebulaColor);
    nebGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = nebGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (zone.theme === 'debris') {
      ctx.fillStyle = 'rgba(85, 130, 190, 0.14)';
      ctx.strokeStyle = 'rgba(110, 180, 255, 0.16)';
      ctx.lineWidth = 1;
      for (const ap of ambientProps) {
        ctx.save();
        ctx.translate(ap.x * W, ap.y * H);
        ctx.rotate(ap.rot);
        ctx.fillRect(-ap.size / 2, -ap.size * 0.35, ap.size, ap.size * 0.7);
        ctx.strokeRect(-ap.size / 2, -ap.size * 0.35, ap.size, ap.size * 0.7);
        ctx.restore();
      }
    } else if (zone.theme === 'nebula') {
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(216, 110, 255, 0.14)' : 'rgba(56, 232, 255, 0.11)';
        ctx.lineWidth = 22 + i * 10;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 28) {
          const y = 90 + i * 110 + Math.sin(x * 0.015 + nowSec * (0.9 + i * 0.3) + i) * 32;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (zone.theme === 'solar') {
      const sunGrad = ctx.createRadialGradient(W * 0.5, -110, 50, W * 0.5, -110, 290);
      sunGrad.addColorStop(0, 'rgba(255, 230, 120, 0.42)');
      sunGrad.addColorStop(0.55, 'rgba(255, 95, 30, 0.22)');
      sunGrad.addColorStop(1, 'rgba(255, 60, 10, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, 240);

      for (const ap of ambientProps) {
        ctx.fillStyle = `rgba(255, 165, 65, ${0.25 + Math.sin(nowSec * 5 + ap.rot) * 0.15})`;
        ctx.beginPath();
        ctx.arc(ap.x * W, ap.y * H, 1.8 + (ap.size % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (zone.theme === 'singularity') {
      const ex = W * 0.5;
      const ey = H * 0.24;
      ctx.translate(ex, ey);
      ctx.strokeStyle = 'rgba(255, 200, 75, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 78, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(nowSec * 0.35);
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = 'rgba(255, 225, 125, 0.34)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 104, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.rotate(-nowSec * 0.7);
      ctx.strokeStyle = 'rgba(255, 190, 59, 0.2)';
      ctx.strokeRect(-48, -48, 96, 96);

      const coreGlow = ctx.createRadialGradient(0, 0, 8, 0, 0, 62);
      coreGlow.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
      coreGlow.addColorStop(0.55, 'rgba(255, 200, 75, 0.22)');
      coreGlow.addColorStop(1, 'rgba(255, 200, 75, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    for (const s of stars) {
      ctx.fillStyle = `rgba(220,240,255,${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function render(nowSec) {
    const zone = ZONES[state.zoneIdx];

    ctx.save();
    if (state.shakeTimer > 0) {
      const ox = (Math.random() - 0.5) * state.shakeMag * 2;
      const oy = (Math.random() - 0.5) * state.shakeMag * 2;
      ctx.translate(ox, oy);
    }

    drawZoneBackground(zone, nowSec);

    if (state.mode === 'dock') {
      ctx.fillStyle = '#eaf4ff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `🛠️ ${state.shipConfig.icon} ${state.shipConfig.name}（${state.playerShip.hullMask.size}/38 格）`,
        W / 2,
        24
      );

      ctx.fillStyle = '#9bb8dd';
      ctx.font = '12px sans-serif';
      const expCost = state.playerShip.getExpandCost();
      const tip =
        state.inventory.length > 0
          ? `拖入底栏模块装舱（同类紧贴 n+n 并舱）· 点船外 🔒 可花 ${expCost}🔩 扩建船体`
          : `点击船外 🔒 蓝图格花 ${expCost}🔩 扩建甲板，或点右下角「🗺️ 星图跃迁」`;
      ctx.fillText(tip, W / 2, 43);
    }

    if (state.mode === 'battle') {
      drawBattleTopHUD();
      if (state.enemyShip) {
        drawShip(state.enemyShip, getEnemyLayout(), true, nowSec);
      }
      drawScrapDrops(nowSec);
      drawSwarmEnemies(nowSec);
      drawAllyDrones(nowSec);
    }

    if (state.mode === 'dock' || state.mode === 'battle') {
      const pLayout = getPlayerLayout();
      drawShip(state.playerShip, pLayout, false, nowSec);
      drawMiniBots(pLayout, nowSec);
      drawCrew(pLayout, nowSec);
      drawBoarders(pLayout);
    }

    // 绘制敌方红色蓄力死光预警线（置顶在船体上方，一目了然！）
    if (state.mode === 'battle') {
      drawChargeLockWarnings(nowSec);
    }

    if (state.mode === 'battle' && (state.draggingCrew || state.manualSlowMo)) {
      drawBulletTimeHint(nowSec);
    }

    drawDetachedDebris();
    drawProjectiles();
    drawParticles();
    drawFloatingTexts();
    if (state.mode === 'battle' && state.waveBanner) {
      drawWaveBanner();
    }

    if (state.warpFlash > 0) {
      ctx.fillStyle = `rgba(140, 235, 255, ${state.warpFlash * 0.55})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  // 绘制敌机 & 旗舰的「☢️ 红色蓄力死光预警线 + 倒计时环 + 目标舱红框」
  function drawChargeLockWarnings(nowSec) {
    const pLayout = getPlayerLayout();
    const pulse = 0.65 + Math.sin(nowSec * 22) * 0.35;

    const drawWarning = (x1, y1, ch) => {
      if (!ch || !ch.targetCell || ch.targetCell.destroyed) return;
      const dst = cellCenter(pLayout, ch.targetCell.x, ch.targetCell.y);
      const ratio = Math.max(0, 1 - ch.timer / ch.maxTimer);

      ctx.save();
      // 醒目红色锁定激光线
      ctx.strokeStyle = `rgba(255, 34, 85, ${0.45 + ratio * 0.5})`;
      ctx.lineWidth = 1.6 + ratio * 3.0;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(dst.x, dst.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // 发射源蓄力倒计时环
      ctx.strokeStyle = '#ff2255';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x1, y1, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();

      ctx.fillStyle = '#ff3e7f';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`☢️ ${ch.timer.toFixed(1)}s`, x1, y1 - 26);

      // 目标玩家舱室红色闪烁警报框
      const sx = pLayout.ox + ch.targetCell.x * pLayout.tileSize;
      const sy = pLayout.oy + ch.targetCell.y * pLayout.tileSize;
      ctx.strokeStyle = `rgba(255, 34, 85, ${pulse})`;
      ctx.fillStyle = `rgba(255, 34, 85, ${0.15 + ratio * 0.22})`;
      ctx.lineWidth = 2.6;
      ctx.fillRect(sx + 2, sy + 2, pLayout.tileSize - 4, pLayout.tileSize - 4);
      ctx.strokeRect(sx + 2, sy + 2, pLayout.tileSize - 4, pLayout.tileSize - 4);
      ctx.restore();
    };

    for (const u of state.swarmEnemies) {
      if (u.hp > 0 && u.charging) {
        drawWarning(u.x, u.y, u.charging);
      }
    }

    if (state.enemyCharge && state.enemyShip) {
      const eLayout = getEnemyLayout();
      if (eLayout) {
        const srcPt = cellCenter(eLayout, state.enemyCharge.sourceCell.x, state.enemyCharge.sourceCell.y);
        drawWarning(srcPt.x, srcPt.y, state.enemyCharge);
      }
    }
  }

  function drawBattleTopHUD() {
    const eShip = state.enemyShip;
    const tpl = state.enemyTemplate;
    const totalWaves = Math.max(1, state.waveList.length);
    const remainingSwarm = state.swarmEnemies.length + state.spawnQueue.length;

    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#38e8ff';
    const waveText = tpl && tpl.isBoss ? '👑 FINAL BOSS' : `WAVE ${state.waveIdx + 1}/${totalWaves}`;
    ctx.fillText(waveText, 10, 17);

    if (state.allyDrones.length > 0 || state.miniBots.length > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(`🐝${state.allyDrones.length}  🤖${state.miniBots.length}`, 10, 31);
    }

    ctx.textAlign = 'right';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = state.comboCount >= 3 ? '#ffbe3b' : '#9bb8dd';
    const rightText =
      state.comboCount >= 2
        ? `🔥 ${state.comboCount}连破 · 击落 ${state.killCount}`
        : `💥 击落 ${state.killCount} · 敌机 ${remainingSwarm}`;
    ctx.fillText(rightText, W - 10, 17);

    ctx.textAlign = 'center';
    if (eShip && tpl) {
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = tpl.isBoss ? '#ffbe3b' : '#ff8fab';
      ctx.fillText(tpl.name, W / 2, 17);
      if (eShip.maxShield > 0) {
        const bw = 150;
        const bx = (W - bw) / 2;
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(bx, 25, bw, 5);
        ctx.fillStyle = '#639bff';
        ctx.fillRect(bx, 25, bw * (eShip.shield / eShip.maxShield), 5);
      }
    } else {
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = '#ff8fab';
      ctx.fillText(`敌机集群 · 剩余 ${remainingSwarm}`, W / 2, 17);
    }
    ctx.restore();
  }

  function drawScrapDrops(nowSec) {
    for (const sd of state.scrapDrops) {
      if (sd.collected) continue;
      ctx.save();
      ctx.translate(sd.x, sd.y);
      ctx.rotate(nowSec * 3.5);
      ctx.fillStyle = '#ffd166';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(0, 5);
      ctx.lineTo(-4.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawAllyDrones(nowSec) {
    for (const d of state.allyDrones) {
      ctx.save();
      if (d.beamTimer > 0 && d.beamTarget) {
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.beamTarget.x, d.beamTarget.y);
        ctx.stroke();
      }

      ctx.translate(d.x, d.y);
      ctx.fillStyle = d.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.shadowColor = d.color;
      ctx.shadowBlur = d.temporary ? 12 : 7;

      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(-7, 5);
      ctx.lineTo(0, 2);
      ctx.lineTo(7, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.font = '9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.icon, 0, -13 + Math.sin(nowSec * 10 + d.phase) * 1.2);
      ctx.restore();
    }
  }

  function drawMiniBots(layout, nowSec) {
    for (const b of state.miniBots) {
      const pt = cellCenter(layout, b.x, b.y);
      const bob = Math.abs(Math.sin(b.bobPhase)) * 2.5;
      const bx = pt.x + 10;
      const by = pt.y + 8 - bob;

      ctx.save();
      ctx.fillStyle = '#0a162a';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.icon, bx, by + 0.5);

      if (b.carryingEnergy) {
        ctx.fillStyle = '#ffd166';
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(bx, by - 11 + Math.sin(nowSec * 12) * 1.2, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawSwarmEnemies(nowSec) {
    const pLayout = getPlayerLayout();
    for (const u of state.swarmEnemies) {
      if (u.hp <= 0) continue;
      ctx.save();

      if (u.behavior === 'kamikaze' && u.targetCell && !u.targetCell.destroyed) {
        const dst = cellCenter(pLayout, u.targetCell.x, u.targetCell.y);
        ctx.strokeStyle =
          u.type === 'kamikaze'
            ? `rgba(255, 89, 56, ${0.38 + Math.sin(nowSec * 14) * 0.22})`
            : 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = u.type === 'kamikaze' ? 1.7 : 1.1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(dst.x, dst.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.translate(u.x, u.y);
      const fillCol =
        u.flashTimer > 0
          ? '#ffffff'
          : u.stunTimer > 0
          ? '#64748b'
          : u.charging
          ? '#ff2255'
          : u.slowTimer > 0
          ? '#c084fc'
          : u.color;
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.shadowColor = fillCol;
      ctx.shadowBlur = u.charging ? 15 : 9;

      if (u.type === 'scout' || u.type === 'solar_wisp') {
        ctx.beginPath();
        ctx.moveTo(0, u.radius);
        ctx.lineTo(-u.radius * 0.95, -u.radius * 0.7);
        ctx.lineTo(0, -u.radius * 0.35);
        ctx.lineTo(u.radius * 0.95, -u.radius * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (u.type === 'kamikaze') {
        ctx.rotate(u.rot);
        const pulseR = u.radius * (0.95 + Math.sin(nowSec * 18) * 0.14);
        ctx.beginPath();
        ctx.moveTo(0, pulseR);
        ctx.lineTo(-pulseR * 0.85, 0);
        ctx.lineTo(0, -pulseR);
        ctx.lineTo(pulseR * 0.85, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (u.type === 'gunboat') {
        ctx.beginPath();
        ctx.moveTo(0, u.radius * 0.85);
        ctx.lineTo(-u.radius * 1.1, 0);
        ctx.lineTo(-u.radius * 0.75, -u.radius * 0.85);
        ctx.lineTo(u.radius * 0.75, -u.radius * 0.85);
        ctx.lineTo(u.radius * 1.1, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (u.type === 'carrier' || u.type === 'monolith_orb') {
        ctx.beginPath();
        const sides = u.type === 'carrier' ? 6 : 4;
        for (let i = 0; i < sides; i++) {
          const a = ((Math.PI * 2) / sides) * i + nowSec * (u.type === 'carrier' ? 0.6 : 1.4);
          const px = Math.cos(a) * u.radius;
          const py = Math.sin(a) * u.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.rotate(u.rot * 0.6);
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = (Math.PI * 2 * i) / 7;
          const r = u.radius * (i % 2 === 0 ? 1.0 : 0.72);
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();

      if (u.hp < u.maxHp || u.maxHp >= 60) {
        const bw = u.radius * 2.1;
        const bx = u.x - bw / 2;
        const by = u.y - u.radius - 8;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(bx, by, bw, 3.5);
        ctx.fillStyle = u.charging ? '#ff2255' : u.color;
        ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), 3.5);
      }

      if (u.stunTimer > 0) {
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💫', u.x, u.y - u.radius - 12);
      }

      if (state.focusSwarmId === u.id) {
        ctx.save();
        ctx.strokeStyle = '#ff3e7f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(u.x, u.y, u.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎯', u.x + u.radius + 5, u.y - u.radius - 2);
        ctx.restore();
      }
    }
  }

  function drawWaveBanner() {
    const b = state.waveBanner;
    if (!b) return;
    const t = b.timer / b.maxTimer;
    const alpha = t < 0.25 ? t / 0.25 : t > 0.85 ? (1 - t) / 0.15 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const cy = H * 0.34;
    ctx.fillStyle = 'rgba(7, 13, 30, 0.84)';
    ctx.fillRect(0, cy - 26, W, 52);
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.68)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, cy - 26);
    ctx.lineTo(W, cy - 26);
    ctx.moveTo(0, cy + 26);
    ctx.lineTo(W, cy + 26);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffbe3b';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(b.text, W / 2, cy - 7);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '11px sans-serif';
    ctx.fillText(b.sub, W / 2, cy + 12);
    ctx.restore();
  }

  // 动态星舰底盘：推进器自动长在当前船体最底部的尾翼下方，随着扩建从小艇演化成巨舰！
  function drawPlayerHullChassis(ship, layout, nowSec) {
    const { ox, oy, tileSize } = layout;

    ctx.save();
    // 1. 船坞模式：绘制尚未扩建的远期巨舰暗淡蓝图轮廓，让玩家一眼看见成长目标！
    if (state.mode === 'dock' && ship.blueprintMask) {
      ctx.fillStyle = 'rgba(20, 40, 75, 0.18)';
      ctx.strokeStyle = 'rgba(72, 130, 200, 0.14)';
      ctx.lineWidth = 1;
      for (const k of ship.blueprintMask) {
        if (ship.hullMask.has(k)) continue;
        const [bx, by] = k.split(',').map(Number);
        ctx.fillRect(ox + bx * tileSize + 2, oy + by * tileSize + 2, tileSize - 4, tileSize - 4);
        ctx.strokeRect(ox + bx * tileSize + 2, oy + by * tileSize + 2, tileSize - 4, tileSize - 4);
      }

      // 相邻可扩建蓝图格：显示 🔒 价格标签，点一下立刻扩建！
      const expSlots = ship.getExpandableSlots();
      const cost = ship.getExpandCost();
      const canAfford = state.scrap >= cost;
      for (const s of expSlots) {
        const sx = ox + s.x * tileSize + 3;
        const sy = oy + s.y * tileSize + 3;
        const sz = tileSize - 6;
        ctx.save();
        ctx.strokeStyle = canAfford ? 'rgba(66, 245, 155, 0.62)' : 'rgba(130, 160, 200, 0.28)';
        ctx.fillStyle = canAfford ? 'rgba(66, 245, 155, 0.08)' : 'rgba(255, 255, 255, 0.03)';
        ctx.lineWidth = canAfford ? 1.5 : 1;
        ctx.setLineDash([4, 3]);
        roundRect(ctx, sx, sy, sz, sz, 6);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = canAfford ? '#6ef7b2' : '#647999';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`🔒${cost}`, sx + sz / 2, sy + sz / 2);
        ctx.restore();
      }
    }

    // 2. 自动在已解锁船体的最底行下方绘制动态离子尾焰！
    let maxRow = 0;
    for (const c of ship.cells.values()) if (c.y > maxRow) maxRow = c.y;
    const bottomCells = [...ship.cells.values()].filter((c) => c.y === maxRow);
    const flicker = 0.8 + Math.sin(nowSec * 28) * 0.22;
    const nozzleY = oy + (maxRow + 1) * tileSize;
    for (const bc of bottomCells) {
      if (bc.x === 3 || bc.x === 4 || bottomCells.length <= 2 || bc.x === 1 || bc.x === 2 || bc.x === 5 || bc.x === 6) {
        const tx = ox + (bc.x + 0.5) * tileSize;
        ctx.fillStyle = '#1c2c4d';
        ctx.fillRect(tx - tileSize * 0.26, nozzleY - 1, tileSize * 0.52, 5);
        const flameH = tileSize * (state.warpFlash > 0 ? 0.78 : 0.36) * flicker;
        const grad = ctx.createLinearGradient(tx, nozzleY + 4, tx, nozzleY + 4 + flameH);
        grad.addColorStop(0, 'rgba(130, 240, 255, 0.92)');
        grad.addColorStop(0.55, 'rgba(56, 160, 255, 0.5)');
        grad.addColorStop(1, 'rgba(56, 160, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(tx - tileSize * 0.22, nozzleY + 4);
        ctx.lineTo(tx, nozzleY + 4 + flameH);
        ctx.lineTo(tx + tileSize * 0.22, nozzleY + 4);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. 已解锁底盘填充
    ctx.fillStyle = '#091224';
    for (const c of ship.cells.values()) {
      ctx.fillRect(ox + c.x * tileSize - 1, oy + c.y * tileSize - 1, tileSize + 2, tileSize + 2);
    }
    ctx.restore();
  }

  function drawHullArmorOutline(ship, layout) {
    const { ox, oy, tileSize } = layout;
    const dirs = [
      { dx: 1, dy: 0, edge: 'r' },
      { dx: -1, dy: 0, edge: 'l' },
      { dx: 0, dy: 1, edge: 'b' },
      { dx: 0, dy: -1, edge: 't' }
    ];
    ctx.save();
    ctx.strokeStyle = state.shipConfig ? state.shipConfig.color : 'rgba(90, 200, 255, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const c of ship.cells.values()) {
      const sx = ox + c.x * tileSize;
      const sy = oy + c.y * tileSize;
      for (const d of dirs) {
        if (ship.inHull(c.x + d.dx, c.y + d.dy)) continue;
        if (d.edge === 't') {
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + tileSize, sy);
        } else if (d.edge === 'b') {
          ctx.moveTo(sx, sy + tileSize);
          ctx.lineTo(sx + tileSize, sy + tileSize);
        } else if (d.edge === 'l') {
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + tileSize);
        } else if (d.edge === 'r') {
          ctx.moveTo(sx + tileSize, sy);
          ctx.lineTo(sx + tileSize, sy + tileSize);
        }
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawShip(ship, layout, isEnemy, nowSec) {
    const { ox, oy, tileSize } = layout;

    if (!isEnemy && ship.hullMask) {
      drawPlayerHullChassis(ship, layout, nowSec);
    }

    if (!isEnemy && ship.maxShield > 0 && state.mode === 'battle') {
      const bw = 180;
      const bx = (W - bw) / 2;
      const by = oy - 18;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(ctx, bx, by, bw, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#5da4ff';
      roundRect(ctx, bx, by, bw * (ship.shield / ship.maxShield), 8, 4);
      ctx.fill();
      ctx.fillStyle = '#cfe8ff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🛡️ 护盾 ${Math.ceil(ship.shield)}/${ship.maxShield}`, W / 2, by - 4);
    }

    const activeDockDrag = !isEnemy && state.mode === 'dock' && state.dockDrag && state.dockDrag.moved ? state.dockDrag : null;
    const previewModType =
      !isEnemy && state.mode === 'dock'
        ? activeDockDrag
          ? activeDockDrag.type
          : !state.relocateMode && state.inventory.length > 0 && state.selectedInvIdx >= 0
          ? state.inventory[state.selectedInvIdx]
          : null
        : null;
    const dragIgnoreKey =
      activeDockDrag && activeDockDrag.source === 'board'
        ? ShipGrid.key(activeDockDrag.gx, activeDockDrag.gy)
        : null;
    const pulse = 0.5 + Math.sin(nowSec * 5) * 0.3;

    const dirs = [
      { dx: 1, dy: 0, edge: 'r' },
      { dx: -1, dy: 0, edge: 'l' },
      { dx: 0, dy: 1, edge: 'b' },
      { dx: 0, dy: -1, edge: 't' }
    ];

    // 1. 已解锁船体内的自动走廊格
    for (const c of ship.cells.values()) {
      if (c.destroyed || c.type !== 'corridor') continue;
      const sx = ox + c.x * tileSize;
      const sy = oy + c.y * tileSize;

      ctx.fillStyle = '#0c162b';
      ctx.fillRect(sx + 0.5, sy + 0.5, tileSize - 1, tileSize - 1);
      ctx.strokeStyle = 'rgba(72, 128, 195, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 1, sy + 1, tileSize - 2, tileSize - 2);

      ctx.fillStyle = 'rgba(95, 155, 220, 0.18)';
      ctx.beginPath();
      ctx.arc(sx + tileSize / 2, sy + tileSize / 2, 1.8, 0, Math.PI * 2);
      ctx.fill();

      if (previewModType) {
        const willMerge = ship.wouldMergeAt(c.x, c.y, previewModType, dragIgnoreKey);
        const isHover =
          activeDockDrag &&
          activeDockDrag.hoverCell &&
          activeDockDrag.hoverCell.gx === c.x &&
          activeDockDrag.hoverCell.gy === c.y;

        if (isHover || willMerge) {
          ctx.save();
          ctx.strokeStyle = willMerge
            ? `rgba(255, 190, 59, ${isHover ? 0.98 : pulse + 0.25})`
            : 'rgba(56, 232, 255, 0.95)';
          ctx.fillStyle = willMerge
            ? isHover
              ? 'rgba(255, 190, 59, 0.30)'
              : 'rgba(255, 190, 59, 0.13)'
            : 'rgba(56, 232, 255, 0.22)';
          ctx.lineWidth = isHover ? 2.4 : 1.7;
          ctx.setLineDash(isHover ? [] : [4, 3]);
          roundRect(ctx, sx + 3, sy + 3, tileSize - 6, tileSize - 6, 6);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = willMerge ? '#ffbe3b' : '#7ceeff';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(willMerge ? 'n+n并舱' : '放入', sx + tileSize / 2, sy + tileSize / 2);
          ctx.restore();
        } else {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 232, 255, 0.22)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(sx + 4, sy + 4, tileSize - 8, tileSize - 8);
          ctx.restore();
        }
      }
    }

    // 2. 功能舱室与核心
    for (const c of ship.cells.values()) {
      if (c.destroyed || c.type === 'corridor') continue;
      const cfg = ROOM_TYPES[c.type];
      const group = ship.groupMap.get(c.key);
      const isMultiCore = c.type === 'core' && group && group.size >= 2;
      const isBeingDragged = dragIgnoreKey === c.key;
      const isJammed = !isEnemy && isCellJammedByBoarder(c, false);
      const sx = ox + c.x * tileSize;
      const sy = oy + c.y * tileSize;
      const pad = 2;

      ctx.save();
      if (isBeingDragged) ctx.globalAlpha = 0.35;

      ctx.fillStyle = c.flashTimer > 0 ? '#ffffff' : c.offline || isJammed ? '#261829' : cfg.bg;
      ctx.fillRect(sx + pad, sy + pad, tileSize - pad * 2, tileSize - pad * 2);

      for (const d of dirs) {
        const nb = ship.getCell(c.x + d.dx, c.y + d.dy);
        const sameGroup = nb && !nb.destroyed && group && ship.groupMap.get(nb.key) === group;
        if (sameGroup) {
          ctx.fillStyle = c.flashTimer > 0 ? '#ffffff' : cfg.bg;
          if (d.edge === 'r') ctx.fillRect(sx + tileSize - pad - 1, sy + pad, pad * 2 + 2, tileSize - pad * 2);
          if (d.edge === 'b') ctx.fillRect(sx + pad, sy + tileSize - pad - 1, tileSize - pad * 2, pad * 2 + 2);
        }
      }

      ctx.strokeStyle = c.offline
        ? '#55607a'
        : isJammed
        ? '#ff3e7f'
        : c.type === 'core'
        ? '#2dd4ff'
        : group && group.size >= 2
        ? '#ffbe3b'
        : cfg.color;
      ctx.lineWidth = c.type === 'core' || (group && group.size >= 2) ? 2.2 : 1.5;

      for (const d of dirs) {
        const nb = ship.getCell(c.x + d.dx, c.y + d.dy);
        const sameGroup = nb && !nb.destroyed && group && ship.groupMap.get(nb.key) === group;
        if (sameGroup) continue;
        ctx.beginPath();
        if (d.edge === 't') {
          ctx.moveTo(sx + pad, sy + pad);
          ctx.lineTo(sx + tileSize - pad, sy + pad);
        } else if (d.edge === 'b') {
          ctx.moveTo(sx + pad, sy + tileSize - pad);
          ctx.lineTo(sx + tileSize - pad, sy + tileSize - pad);
        } else if (d.edge === 'l') {
          ctx.moveTo(sx + pad, sy + pad);
          ctx.lineTo(sx + pad, sy + tileSize - pad);
        } else if (d.edge === 'r') {
          ctx.moveTo(sx + tileSize - pad, sy + pad);
          ctx.lineTo(sx + tileSize - pad, sy + tileSize - pad);
        }
        ctx.stroke();

        if (nb && !nb.destroyed) {
          ctx.fillStyle = nb.type === 'corridor' ? 'rgba(56, 232, 255, 0.72)' : '#38e8ff';
          if (d.edge === 'r') ctx.fillRect(sx + tileSize - pad - 2, sy + tileSize / 2 - 4, 4, 8);
          if (d.edge === 'l') ctx.fillRect(sx + pad - 2, sy + tileSize / 2 - 4, 4, 8);
          if (d.edge === 'b') ctx.fillRect(sx + tileSize / 2 - 4, sy + tileSize - pad - 2, 8, 4);
          if (d.edge === 't') ctx.fillRect(sx + tileSize / 2 - 4, sy + pad - 2, 8, 4);
        }
      }

      if (!isMultiCore) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `${Math.floor(tileSize * 0.38)}px sans-serif`;
        ctx.fillText(cfg.icon, sx + tileSize / 2, sy + tileSize * 0.44);

        const hpRatio = Math.max(0, c.hp / c.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(sx + 5, sy + tileSize - 8, tileSize - 10, 4);
        ctx.fillStyle = hpRatio > 0.5 ? '#42f59b' : hpRatio > 0.25 ? '#ffbe3b' : '#ff3e7f';
        ctx.fillRect(sx + 5, sy + tileSize - 8, (tileSize - 10) * hpRatio, 4);
      }

      if (
        activeDockDrag &&
        activeDockDrag.hoverCell &&
        activeDockDrag.hoverCell.gx === c.x &&
        activeDockDrag.hoverCell.gy === c.y &&
        !isBeingDragged
      ) {
        ctx.strokeStyle = '#38e8ff';
        ctx.fillStyle = 'rgba(56, 232, 255, 0.24)';
        ctx.lineWidth = 2.4;
        ctx.fillRect(sx + 3, sy + 3, tileSize - 6, tileSize - 6);
        ctx.strokeRect(sx + 3, sy + 3, tileSize - 6, tileSize - 6);
      }

      if (c.fire > 0) {
        ctx.fillStyle = `rgba(255, 90, 20, ${0.28 + Math.sin(nowSec * 14) * 0.14})`;
        ctx.fillRect(sx + 3, sy + 3, tileSize - 6, tileSize - 6);
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔥', sx + tileSize - 11, sy + 12);
      }

      if (c.empTimer > 0) {
        ctx.fillStyle = 'rgba(180, 90, 255, 0.35)';
        ctx.fillRect(sx + 3, sy + 3, tileSize - 6, tileSize - 6);
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', sx + 11, sy + 12);
      }
      if (c.lockTimer > 0) {
        ctx.fillStyle = 'rgba(255, 190, 59, 0.32)';
        ctx.fillRect(sx + 3, sy + 3, tileSize - 6, tileSize - 6);
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔒', sx + 11, sy + 12);
      }

      if (isEnemy && state.focusEnemyKey === c.key) {
        ctx.strokeStyle = '#ff3e7f';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(sx + 3, sy + 3, tileSize - 6, tileSize - 6);
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎯', sx + tileSize - 11, sy + 12);
      }

      ctx.restore();
    }

    if (!isEnemy && ship.hullMask) {
      drawHullArmorOutline(ship, layout);
    }

    // 3. Group 充能条 & 2×2 大核心
    for (const g of ship.groups) {
      const cfg = ROOM_TYPES[g.type];
      const cx = ox + (g.center.x + 0.5) * tileSize;
      const cy = oy + (g.center.y + 0.5) * tileSize;

      if (g.type === 'core' && g.size >= 2) {
        const coreCell = g.cells[0];
        ctx.save();
        const ringR = tileSize * 0.56;
        ctx.strokeStyle = `rgba(45, 212, 255, ${0.35 + Math.sin(nowSec * 3.5) * 0.18})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy - 4, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `${Math.floor(tileSize * 0.58)}px sans-serif`;
        ctx.fillText('💠', cx, cy - 9);

        ctx.fillStyle = '#9be8ff';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('舰桥核心', cx, cy + tileSize * 0.34);

        const bw = tileSize * 1.55;
        const hpRatio = Math.max(0, coreCell.hp / coreCell.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        roundRect(ctx, cx - bw / 2, cy + tileSize * 0.58, bw, 6, 3);
        ctx.fill();
        ctx.fillStyle = hpRatio > 0.5 ? '#42f59b' : hpRatio > 0.25 ? '#ffbe3b' : '#ff3e7f';
        roundRect(ctx, cx - bw / 2, cy + tileSize * 0.58, bw * hpRatio, 6, 3);
        ctx.fill();
        ctx.restore();
        continue;
      }

      if (g.size >= 2) {
        ctx.fillStyle = '#ffbe3b';
        roundRect(ctx, cx - 18, cy - tileSize * 0.48, 36, 13, 6);
        ctx.fill();
        ctx.fillStyle = '#1b1100';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`×${g.size}并舱`, cx, cy - tileSize * 0.48 + 6.5);
      }

      if (state.mode === 'battle' && cfg.cooldown) {
        const bw = tileSize - 12;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(cx - bw / 2, cy + tileSize * 0.17, bw, 3.5);
        ctx.fillStyle = g.mannedBy && g.mannedBy.length > 0 ? '#ffbe3b' : '#38e8ff';
        ctx.fillRect(cx - bw / 2, cy + tileSize * 0.17, bw * Math.min(1, g.charge), 3.5);
      }
    }
  }

  function drawCrew(layout, nowSec) {
    for (const c of state.crew) {
      const pt = cellCenter(layout, c.x, c.y);
      const bob =
        c.actionState === 'moving'
          ? Math.abs(Math.sin(c.bobPhase)) * 4.5
          : Math.sin(nowSec * 3 + c.bobPhase) * 1.2;
      const cx = pt.x;
      const cy = pt.y - bob;

      if (c.templateId === 'octopus' && c.path.length === 0 && state.mode === 'battle') {
        ctx.save();
        ctx.strokeStyle = 'rgba(216, 166, 255, 0.55)';
        ctx.lineWidth = 2;
        for (const [dx, dy] of DIRS) {
          const nb = state.playerShip.getCell(c.gx + dx, c.gy + dy);
          if (nb && !nb.destroyed && nb.type !== 'corridor') {
            const npt = cellCenter(layout, nb.x, nb.y);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(npt.x, npt.y);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      if (state.selectedCrewId === c.id || state.draggingCrew === c) {
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 15, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = '#0c152c';
      ctx.beginPath();
      ctx.arc(cx, cy, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.emoji, cx, cy + 1);

      if (c.actionState === 'operating' && state.mode === 'battle') {
        ctx.font = '10px sans-serif';
        ctx.fillText('✨', cx + 11, cy - 10);
      } else if (c.actionState === 'repairing') {
        ctx.font = '10px sans-serif';
        ctx.fillText('🧯', cx + 11, cy - 10);
      } else if (c.templateId === 'hamster' && c.actionState === 'moving') {
        ctx.font = '10px sans-serif';
        ctx.fillText('⚡', cx + 11, cy - 10);
      }

      if (c.bubbleTimer > 0 && c.bubbleText) {
        drawSpeechBubble(cx, cy - 22, c.bubbleText, c.color);
      }
    }
  }

  function drawSpeechBubble(x, y, text, accentColor) {
    ctx.save();
    ctx.font = 'bold 11px sans-serif';
    const maxW = 195;
    const words = text.split('');
    const lines = [];
    let cur = '';
    for (const ch of words) {
      if (ctx.measureText(cur + ch).width > maxW - 14) {
        lines.push(cur);
        cur = ch;
      } else {
        cur += ch;
      }
    }
    if (cur) lines.push(cur);

    const bw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16);
    const bh = lines.length * 14 + 10;
    const bx = Math.max(8, Math.min(W - bw - 8, x - bw / 2));
    const by = Math.max(8, y - bh);

    ctx.fillStyle = 'rgba(11, 18, 38, 0.94)';
    ctx.strokeStyle = accentColor || '#38e8ff';
    ctx.lineWidth = 1.5;
    roundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => {
      ctx.fillText(l, bx + 8, by + 5 + i * 14);
    });
    ctx.restore();
  }

  function drawBoarders(layout) {
    for (const b of state.boarders) {
      const pt = cellCenter(layout, b.gx, b.gy);
      const jitter = Math.sin(b.phase) * 3;
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🕷️', pt.x + 8 + jitter, pt.y + 6);
    }
  }

  function drawBulletTimeHint() {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 120, 255, 0.08)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#38e8ff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('⏱ 0.25x 战术子弹时间', 10, H - 10);

    if (state.draggingCrew) {
      const layout = getPlayerLayout();
      const start = cellCenter(layout, state.draggingCrew.x, state.draggingCrew.y);

      if (state.dragPreviewPath && state.dragPreviewPath.length > 1) {
        ctx.strokeStyle = '#ffbe3b';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        state.dragPreviewPath.forEach((node, idx) => {
          const p = cellCenter(layout, node.x, node.y);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);

        const last = state.dragPreviewPath[state.dragPreviewPath.length - 1];
        const lp = cellCenter(layout, last.x, last.y);
        const eta = ((state.dragPreviewPath.length - 1) / state.draggingCrew.speed).toFixed(1);
        ctx.fillStyle = '#ffbe3b';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`预计 ${eta}s`, lp.x, lp.y - 20);
      } else {
        ctx.strokeStyle = 'rgba(56,232,255,0.6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(state.dragPos.x, state.dragPos.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  function drawProjectiles() {
    for (const p of state.projectiles) {
      ctx.save();
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      if (p.kind === 'laser') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.radius;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawDetachedDebris() {
    for (const d of state.detachedDebris) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, d.life / 2.2);
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = '#252c44';
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 2;
      ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size);
      ctx.strokeRect(-d.size / 2, -d.size / 2, d.size, d.size);
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.icon, 0, 0);
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const p of state.particles) {
      ctx.save();
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.ring) {
        const progress = 1 - alpha;
        const curR = p.r + (p.maxR - p.r) * progress;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, 3.2 * alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, curR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.railBeam) {
        ctx.strokeStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = p.width * (0.4 + alpha * 0.6);
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, p.width * 0.35 * alpha);
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();
      } else if (p.lightning) {
        ctx.strokeStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        const segs = 4;
        for (let i = 1; i < segs; i++) {
          const t = i / segs;
          const mx = p.x1 + (p.x2 - p.x1) * t + (Math.random() - 0.5) * 16;
          const my = p.y1 + (p.y2 - p.y1) * t + (Math.random() - 0.5) * 16;
          ctx.lineTo(mx, my);
        }
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();
      } else if (p.beam) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawFloatingTexts() {
    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = ft.important ? 'bold 12.5px sans-serif' : 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // ============================================================
  // 主帧循环
  // ============================================================
  let lastTime = performance.now();
  let uiTick = 0;

  function tick(now) {
    const rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    const timeScale =
      state.mode === 'battle' && (state.draggingCrew || state.manualSlowMo) ? 0.25 : 1.0;
    const dt = rawDt * timeScale;

    if (state.globalBanterCd > 0) state.globalBanterCd -= rawDt;
    if (state.shakeTimer > 0) state.shakeTimer -= rawDt;
    if (state.warpFlash > 0) state.warpFlash = Math.max(0, state.warpFlash - rawDt * 1.8);

    const starBoost = state.warpFlash > 0 ? 14 : 1;
    for (const s of stars) {
      s.y += s.speed * rawDt * starBoost;
      if (s.y > 1) {
        s.y = 0;
        s.x = Math.random();
      }
    }
    for (const ap of ambientProps) {
      ap.y += ap.speed * rawDt * starBoost;
      ap.rot += ap.vrot * rawDt;
      if (ap.y > 1.05) {
        ap.y = -0.05;
        ap.x = Math.random();
      }
    }

    if (state.mode !== 'battle') {
      for (const c of state.crew) {
        if (c.bubbleTimer > 0) c.bubbleTimer -= rawDt;
      }
    } else {
      updateBattle(dt);
      uiTick += rawDt;
      if (uiTick >= 0.22) {
        uiTick = 0;
        if (state.mode === 'battle') updateBattleBottomBar(false);
      }
    }

    for (const p of state.particles) {
      p.life -= rawDt;
      if (!p.beam && !p.ring && !p.railBeam && !p.lightning) {
        p.x += p.vx * rawDt;
        p.y += p.vy * rawDt;
      }
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    for (const d of state.detachedDebris) {
      d.life -= rawDt;
      d.x += d.vx * rawDt;
      d.y += d.vy * rawDt;
      d.rot += d.vrot * rawDt;
    }
    state.detachedDebris = state.detachedDebris.filter((d) => d.life > 0);

    for (const ft of state.floatingTexts) {
      ft.life -= rawDt;
      ft.y -= 24 * rawDt;
    }
    state.floatingTexts = state.floatingTexts.filter((ft) => ft.life > 0);

    render(now / 1000);
    requestAnimationFrame(tick);
  }

  // ============================================================
  // 顶栏与右侧调试 / 体验控制按钮
  // ============================================================
  function restartGame() {
    commLogEl.innerHTML = '';
    state = createInitialState('hive');
    showTitleOverlay();
  }

  btnMute.onclick = () => {
    const m = SFX.toggleMute();
    btnMute.textContent = m ? '🔇' : '🔊';
  };

  btnRestart.onclick = () => restartGame();

  if (btnChatSkit) {
    btnChatSkit.onclick = () => playRandomSkit();
  }

  btnAddScrap.onclick = () => {
    if (!state) return;
    state.scrap += 90;
    SFX.weld();
    updateHUD();
    if (state.mode === 'dock') renderBottomBar();
    addCommLog('🧪 扩建补给', '#ffbe3b', '空投 90 废料！可以直接点船外 🔒 蓝图格扩建船体或去空间站挑件！');
  };

  // 一键体验成型的后期蜂群扩建母舰 + Zone 3 日冕高压战
  if (btnSwarmDemo) {
    btnSwarmDemo.onclick = () => {
      commLogEl.innerHTML = '';
      state = createInitialState('hive');
      state.zoneIdx = 2;
      state.zoneMap = generateZoneMap(2);
      state.currentNode = state.zoneMap.layers[0][0];
      state.playerShip.expandFreeTiles(12); // 从 14 格一路扩建到 26 格！
      recruitCrewById('octopus');
      recruitCrewById('owl');
      grantRelic('hive_queen');
      grantRelic('arc_capacitor');

      const rooms = [
        [2, 1, 'drone_bay'],
        [3, 1, 'shield'],
        [4, 1, 'shield'],
        [5, 1, 'tesla'],
        [5, 3, 'tesla'],
        [2, 3, 'bot_bay'],
        [3, 4, 'reactor'],
        [4, 4, 'maglev']
      ];
      for (const [x, y, t] of rooms) {
        const c = state.playerShip.getCell(x, y);
        if (c && c.type === 'corridor') state.playerShip.addRoom(x, y, t);
      }
      state.playerShip.fullRepair();
      state.overdriveCharge = 80;
      startBattleForZone(2, false);
      addCommLog('🐝 中后期体验', '#ffd166', '已切入【26格扩建蜂后号】直面 Zone 3 日冕高压战！记得集火打断敌方红色蓄力死光！');
    };
  }

  btnSkipBoss.onclick = () => {
    commLogEl.innerHTML = '';
    state = createInitialState('blade');
    state.zoneIdx = 3;
    state.clues = 3;
    state.playerShip.expandFreeTiles(14);
    recruitCrewById('bot');
    recruitCrewById('fox');
    grantRelic('arc_capacitor');
    grantRelic('prism_reflector');

    const extras = [
      [3, 0, 'laser'],
      [4, 0, 'laser'],
      [2, 1, 'shield'],
      [5, 1, 'shield'],
      [2, 2, 'drone_bay'],
      [5, 2, 'missile'],
      [2, 3, 'bot_bay'],
      [5, 3, 'tesla']
    ];
    for (const [x, y, t] of extras) {
      const c = state.playerShip.getCell(x, y);
      if (c && c.type === 'corridor') state.playerShip.addRoom(x, y, t);
    }
    state.playerShip.fullRepair();
    state.zoneMap = generateZoneMap(3);
    state.currentNode = state.zoneMap.layers[3][0];
    startBattleForZone(3, true);
  };

  resizeCanvas();
  restartGame();
  requestAnimationFrame(tick);
})();

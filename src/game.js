/* ============================================================
 * 《星轨回响：母星远征号》主游戏循环、即时战斗、船员跑动与渲染引擎
 * ============================================================ */

(() => {
  const {
    ROOM_TYPES,
    CREW_TEMPLATES,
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

  const hudZone = document.getElementById('hud-zone');
  const hudClues = document.getElementById('hud-clues');
  const hudScrap = document.getElementById('hud-scrap');
  const hudFuel = document.getElementById('hud-fuel');
  const btnMute = document.getElementById('btn-mute');
  const btnRestart = document.getElementById('btn-restart');
  const btnSkipBoss = document.getElementById('btn-skip-boss');
  const btnAddScrap = document.getElementById('btn-add-scrap');

  // Canvas Logical Dimensions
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

  // Starfield background
  const stars = Array.from({ length: 85 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() * 1.6 + 0.4,
    speed: Math.random() * 0.03 + 0.008,
    alpha: Math.random() * 0.65 + 0.25
  }));

  // 玩家母星远征号：8×6 大格子星舰蓝图（共 38 格，中央 2×2 舰桥核心 + 34 格自由部署区，未占格自动为走廊！）
  const PLAYER_HULL_COORDS = [
    // Row 0: 舰首 (4格)
    [2, 0], [3, 0], [4, 0], [5, 0],
    // Row 1: 前甲板 (6格)
    [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1],
    // Row 2: 中前宽体舱段 (8格，中央 3,2 / 4,2 为核心)
    [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2],
    // Row 3: 中后宽体舱段 (8格，中央 3,3 / 4,3 为核心)
    [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3],
    // Row 4: 机翼主甲板 (8格)
    [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4],
    // Row 5: 双发推进器舱段 (4格)
    [1, 5], [2, 5], [5, 5], [6, 5]
  ];

  // Game State
  let state = null;

  function createInitialState() {
    const playerShip = new ShipGrid(8, 6, false, PLAYER_HULL_COORDS);
    // 中央 2×2 舰桥核心（4 格打通共享血量，气派大中枢！）
    playerShip.addRoom(3, 2, 'core');
    playerShip.addRoom(4, 2, 'core');
    playerShip.addRoom(3, 3, 'core');
    playerShip.addRoom(4, 3, 'core');

    // 初始功能舱（中间留出宽敞自动走廊，可直接拖动重组或贴靠触发 n+n 并舱！）
    playerShip.addRoom(3, 1, 'shield');
    playerShip.addRoom(1, 2, 'laser');
    playerShip.addRoom(6, 2, 'repair');
    playerShip.addRoom(4, 4, 'reactor');
    playerShip.shield = playerShip.maxShield;

    const crew = [
      makeCrew('cat', 1, 2),
      makeCrew('raccoon', 6, 2)
    ];

    return {
      mode: 'title', // title | dock | map | event | station | battle | victory | gameover
      zoneIdx: 0,
      scrap: 55,
      fuel: 8,
      clues: 0,
      usedEvents: new Set(),
      inventory: ['laser', 'pd', 'missile'], // 开局自带 激光(体验并舱) + 近防 + 导弹，直接拖进大船体！
      selectedInvIdx: 0,
      relocateMode: false,
      dockDrag: null, // { source: 'inventory'|'board', type, invIdx?, gx?, gy?, startX, startY, curX, curY, moved, hoverCell }

      playerShip,
      crew,
      selectedCrewId: null,
      draggingCrew: null,
      dragPos: { x: 0, y: 0 },
      dragPreviewPath: null,
      manualSlowMo: false,
      overdriveCharge: 50,
      overdriveTimer: 0,

      // Map data per zone
      zoneMap: null,
      currentNode: null,

      // Battle data
      enemyShip: null,
      enemyTemplate: null,
      focusEnemyKey: null,
      focusSwarmId: null,
      swarmEnemies: [],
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
      hazardTimer: 8,
      boarderTimer: 10,
      battleTime: 0,
      shakeTimer: 0,
      shakeMag: 0,
      warpFlash: 0,

      // Banter cooldowns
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
      earType: t.earType,
      speed: t.speed,
      repairMult: t.repairMult,
      weaponMult: t.weaponMult,
      shieldMult: t.shieldMult,
      combatPower: t.combatPower,
      fireImmune: t.fireImmune,
      gx,
      gy,
      x: gx, // float grid coordinate
      y: gy,
      path: [],
      targetKey: ShipGrid.key(gx, gy),
      playerOrdered: false,
      hp: 100,
      maxHp: 100,
      bobPhase: Math.random() * Math.PI * 2,
      bubbleText: '',
      bubbleTimer: 0,
      actionState: 'idle', // idle | moving | operating | repairing | fighting
      attackCd: 0
    };
  }

  // ============================================================
  // 垃圾话通讯系统 (Banter Engine)
  // ============================================================
  function addCommLog(speaker, color, text) {
    const div = document.createElement('div');
    div.className = 'comm-item';
    div.style.borderLeftColor = color || '#38e8ff';
    div.innerHTML = `<span class="speaker" style="color:${color || '#38e8ff'}">${speaker}：</span>${text}`;
    commLogEl.prepend(div);
    while (commLogEl.children.length > 26) {
      commLogEl.removeChild(commLogEl.lastChild);
    }
  }

  function speakCrew(crewMember, text, duration = 3.6) {
    if (!crewMember || !text) return;
    crewMember.bubbleText = text;
    crewMember.bubbleTimer = duration;
    addCommLog(`${crewMember.emoji} ${crewMember.name}`, crewMember.color, text);
    SFX.blip();
  }

  function triggerBanter(eventKey, preferredTemplateId = null, force = false) {
    if (!state) return;
    const now = performance.now() / 1000;
    const last = state.banterCooldowns[eventKey] || 0;
    if (!force && (now - last < 7 || state.globalBanterCd > 0)) return;

    const pool = BANTER[eventKey];
    if (!pool) return;

    // 固定台词序列（如 launch / zone2 / bossIntro）
    if (Array.isArray(pool)) {
      pool.forEach((line, idx) => {
        setTimeout(() => {
          if (!state) return;
          const member =
            state.crew.find((c) => c.templateId === line.who) || state.crew[0];
          if (member) speakCrew(member, line.text, 4.2);
          else addCommLog('📡 舰桥通讯', '#38e8ff', line.text);
        }, idx * 1400);
      });
      state.banterCooldowns[eventKey] = now;
      state.globalBanterCd = 2.0;
      return;
    }

    // 按当前在船上的船员挑选有台词的成员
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
    state.globalBanterCd = 2.2;
  }

  // ============================================================
  // 2D 分支节点星图生成器（零 3D 航行！）
  // ============================================================
  function generateZoneMap(zoneIdx) {
    const layers = [];
    if (zoneIdx < 2) {
      // Layer 0: 起点
      layers.push([{ id: 'L0_0', layer: 0, type: 'start', label: '跃迁入口', icon: '🌀', visited: true, links: [0, 1] }]);
      // Layer 1: 2 节点
      layers.push([
        { id: 'L1_0', layer: 1, type: 'battle', label: '敌舰巡逻', icon: '⚔️', visited: false, links: [0, 1] },
        { id: 'L1_1', layer: 1, type: 'event', label: '未知信号', icon: '❓', visited: false, links: [1, 2] }
      ]);
      // Layer 2: 3 节点
      layers.push([
        { id: 'L2_0', layer: 2, type: 'event', label: '远古残骸', icon: '📡', visited: false, links: [0] },
        { id: 'L2_1', layer: 2, type: 'station', label: '漂流空间站', icon: '🛠️', visited: false, links: [0, 1] },
        { id: 'L2_2', layer: 2, type: 'battle', label: '强敌突袭', icon: '☄️', visited: false, links: [1] }
      ]);
      // Layer 3: 2 节点
      layers.push([
        { id: 'L3_0', layer: 3, type: 'battle', label: '星门守卫', icon: '⚔️', visited: false, links: [0] },
        { id: 'L3_1', layer: 3, type: 'station', label: '黑市补给', icon: '🛠️', visited: false, links: [0] }
      ]);
      // Layer 4: 星域出口守关
      layers.push([
        {
          id: 'L4_0',
          layer: 4,
          type: 'gate',
          label: zoneIdx === 0 ? '跃迁至霓虹星云' : '闯入 Final Zone',
          icon: '🌌',
          visited: false,
          links: []
        }
      ]);
    } else {
      // Final Zone: 紧凑决战结构
      layers.push([{ id: 'F0_0', layer: 0, type: 'start', label: '静默边缘', icon: '👁️', visited: true, links: [0, 1] }]);
      layers.push([
        { id: 'F1_0', layer: 1, type: 'event', label: '最后记忆体', icon: '🧩', visited: false, links: [0, 1] },
        { id: 'F1_1', layer: 1, type: 'station', label: '远古补给坞', icon: '🛠️', visited: false, links: [0, 1] }
      ]);
      layers.push([
        { id: 'F2_0', layer: 2, type: 'battle', label: '圣殿卫队', icon: '⚔️', visited: false, links: [0] },
        { id: 'F2_1', layer: 2, type: 'event', label: '静默回廊', icon: '📡', visited: false, links: [0] }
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
    const tileSize = cols >= 7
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
  // HUD 与 UI 同步
  // ============================================================
  function updateHUD() {
    const zone = ZONES[state.zoneIdx];
    hudZone.textContent = state.mode === 'title' ? '🌍 母星轨道港' : zone.badge;
    hudClues.textContent = `🧩 ${state.clues}/3`;
    hudScrap.textContent = `🔩 ${state.scrap}`;
    hudFuel.textContent = `⛽ ${state.fuel}`;
    renderRoster();
  }

  function renderRoster() {
    crewRosterEl.innerHTML = '';
    for (const c of state.crew) {
      const div = document.createElement('div');
      div.className = 'roster-item';
      const cell = state.playerShip.getCell(c.gx, c.gy);
      const roomName = cell ? ROOM_TYPES[cell.type].short : '走廊';
      div.innerHTML = `
        <div class="roster-avatar" style="background:${c.color}28;border:1px solid ${c.color}">${c.emoji}</div>
        <div>
          <div><strong>${c.name}</strong> · <span style="color:${c.color}">${c.role}</span></div>
          <div class="roster-desc">当前：${roomName} | ${CREW_TEMPLATES[c.templateId].desc}</div>
        </div>
      `;
      crewRosterEl.appendChild(div);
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
      // 第一行：库存模块栏
      const invRow = document.createElement('div');
      invRow.className = 'bar-scroll';

      if (state.inventory.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'font-size:12px;color:#8aa3c7;padding:8px 4px;';
        empty.textContent = '背包空空如也（可直接拖动船内舱室调整布局，或跃迁获取新舱室！）';
        invRow.appendChild(empty);
      } else {
        state.inventory.forEach((typeId, idx) => {
          const cfg = ROOM_TYPES[typeId];
          const btn = document.createElement('button');
          btn.className = 'mod-btn' + (!state.relocateMode && state.selectedInvIdx === idx ? ' selected' : '');
          btn.innerHTML = `<span class="m-icon">${cfg.icon}</span><span>${cfg.short}</span><span class="m-cost">拖入/点放</span>`;
          btn.title = cfg.desc;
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

      // 第二行：船坞功能按钮
      const actRow = document.createElement('div');
      actRow.className = 'bar-row';

      const btnReloc = document.createElement('button');
      btnReloc.className = 'action-btn' + (state.relocateMode ? ' active' : '');
      btnReloc.textContent = state.relocateMode ? '✅ 点舱收回背包' : '📦 收回舱室';
      btnReloc.onclick = () => {
        state.relocateMode = !state.relocateMode;
        renderBottomBar();
      };

      const needHeal = state.playerShip.getAliveCells().some((c) => c.hp < c.maxHp);
      const btnRepair = document.createElement('button');
      btnRepair.className = 'action-btn warn';
      btnRepair.textContent = needHeal ? '🔧 紧急修船 (15🔩)' : '✨ 船体完好';
      btnRepair.disabled = !needHeal || state.scrap < 15;
      btnRepair.onclick = () => {
        if (state.scrap >= 15 && needHeal) {
          state.scrap -= 15;
          state.playerShip.fullRepair();
          SFX.weld();
          addFloatingText(W / 2, H / 2, '全船修复完毕！', '#42f59b');
          updateHUD();
          renderBottomBar();
        }
      };

      const btnMap = document.createElement('button');
      btnMap.className = 'action-btn go';
      btnMap.textContent = '🗺️ 星图跃迁';
      btnMap.onclick = () => openMapOverlay();

      actRow.append(btnReloc, btnRepair, btnMap);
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

      // 第一行：船员快捷头像栏（点选或看状态）
      const crewRow = document.createElement('div');
      crewRow.className = 'bar-row';
      const crewButtons = [];

      for (const c of state.crew) {
        const btn = document.createElement('button');
        btn.className = 'crew-card-btn';
        const titleSpan = document.createElement('span');
        titleSpan.style.fontSize = '15px';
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

      // 第二行：主动过载 + 战术慢动作
      const ctrlRow = document.createElement('div');
      ctrlRow.className = 'bar-row';

      const btnOverdrive = document.createElement('button');
      btnOverdrive.onclick = () => {
        if (state.overdriveCharge >= 100 && state.overdriveTimer <= 0) {
          state.overdriveCharge = 0;
          state.overdriveTimer = 5.5;
          state.playerShip.shield = Math.min(state.playerShip.maxShield, state.playerShip.shield + 28);
          SFX.merge();
          triggerShake(0.28, 7);
          addFloatingText(W / 2, H * 0.56, '⚡ 全船过载冲击波！射速翻倍！', '#ffbe3b');
          // 释放一道清屏冲击波：震伤并击退突脸群敌！
          const pLayout = getPlayerLayout();
          const waveCx = pLayout.ox + pLayout.gridW / 2;
          const waveCy = pLayout.oy + pLayout.gridH * 0.35;
          state.particles.push({
            ring: true,
            x: waveCx,
            y: waveCy,
            r: 18,
            maxR: 260,
            color: '#ffbe3b',
            life: 0.42,
            maxLife: 0.42
          });
          for (const u of [...state.swarmEnemies]) {
            u.y = Math.max(48, u.y - 45);
            damageSwarmEnemy(u, 24, '#ffbe3b');
          }
          const speaker = state.crew[0];
          if (speaker) speakCrew(speaker, '功率推到红区了！管它烧不烧保险丝，清屏！', 3.2);
          updateBattleBottomBar(false);
        }
      };

      const btnSlow = document.createElement('button');
      btnSlow.style.flex = '0.55';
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

    // 原地更新文字与样式，避免高频重建 DOM 吞掉玩家点击
    for (let i = 0; i < state.crew.length; i++) {
      const c = state.crew[i];
      const entry = battleBarCache.crewButtons[i];
      if (!entry) continue;
      const cell = state.playerShip.getCell(c.gx, c.gy);
      const stateLabel =
        c.actionState === 'moving'
          ? '🏃奔跑中'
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
        ? `⚡ 超频狂飙中 (${state.overdriveTimer.toFixed(1)}s)`
        : ready
        ? '⚡ 释放核心过载！(满)'
        : `⚡ 核心过载 (${Math.floor(state.overdriveCharge)}%)`;

    battleBarCache.btnSlow.className = 'action-btn' + (state.manualSlowMo ? ' active' : '');
    battleBarCache.btnSlow.textContent = state.manualSlowMo ? '▶ 恢复原速' : '⏱ 0.25x 慢动作';
  }

  // ============================================================
  // Overlay 界面系统（Title / Map / Event / Station / Ending）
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
    overlayLayer.innerHTML = `
      <div class="modal-card">
        <div class="tag-row">
          <span class="mini-tag">大船体自由拖放</span>
          <span class="mini-tag">自动内部走廊</span>
          <span class="mini-tag">n+n 同系并舱</span>
          <span class="mini-tag">即时船员跑动</span>
        </div>
        <h2>🌍 星轨回响：母星远征号</h2>
        <p>母星「摇篮-0」的太阳正在神秘熄灭，来自银河深处 <strong>Final Zone「静默之眼」</strong> 的未知频段吞噬了前三支远征队。</p>
        <p>你接管了一艘 38 格宽体探索舰（中央为 <strong>2×2 舰桥核心</strong>，未占格自动成为<strong>船员走廊</strong>）。把底栏的功能舱直接拖进船内，或拖到同类舱室旁体验 <strong>n+n 并舱打通</strong>，然后带着猫猫和浣熊启航吧！</p>
        <button id="btn-start-game" class="btn-primary">🚀 点火启航 · 进入母星船坞</button>
      </div>
    `;
    document.getElementById('btn-start-game').onclick = () => {
      SFX.warp();
      state.warpFlash = 0.7;
      state.mode = 'dock';
      state.zoneMap = generateZoneMap(0);
      state.currentNode = state.zoneMap.layers[0][0];
      hideOverlay();
      updateHUD();
      renderBottomBar();
      triggerBanter('launch', null, true);
    };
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
          <div class="${cls}" data-layer="${lIdx}" data-idx="${nIdx}">
            <span class="node-icon">${node.icon}</span>
            <div class="node-label">${node.label}</div>
          </div>
        `;
      });
      rowsHtml += `<div class="map-row">${nodesHtml}</div>`;
    });

    overlayLayer.innerHTML = `
      <div class="modal-card" style="margin:0;">
        <div class="map-header">
          <h2 style="margin:0;font-size:17px;">${zone.badge}</h2>
          <button id="btn-back-dock" class="icon-btn" style="width:auto;padding:0 10px;font-size:12px;">🛠️ 回船坞改装</button>
        </div>
        <div class="map-subtitle">${zone.subtitle}<br><span style="color:#ffbe3b;">环境特性：${zone.hazardDesc}</span></div>
        <div class="map-layers">${rowsHtml}</div>
      </div>
    `;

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
      // 燃料耗尽紧急耗损核心血量强行跃迁，保证原型不卡死
      const core = state.playerShip.getCore();
      if (core) state.playerShip.syncCoreHp(Math.max(15, core.hp - 15));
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
      // 跃迁至下一星域
      state.zoneIdx += 1;
      state.fuel += 3;
      state.zoneMap = generateZoneMap(state.zoneIdx);
      state.currentNode = state.zoneMap.layers[0][0];
      state.mode = 'dock';
      hideOverlay();
      updateHUD();
      renderBottomBar();
      addFloatingText(W / 2, H * 0.3, `🌌 跃迁进入 ${ZONES[state.zoneIdx].name}！`, '#38e8ff');
      if (state.zoneIdx === 1) triggerBanter('zone2', null, true);
      if (state.zoneIdx === 2) triggerBanter('zone3', null, true);
    } else if (node.type === 'boss') {
      startBattleForZone(2, true);
    }
  }

  function openEventOverlay() {
    state.mode = 'event';
    renderBottomBar();
    // 优先挑选当前星域未触发过的事件
    let candidates = EVENTS.filter((e) => e.zone === state.zoneIdx && !state.usedEvents.has(e.id));
    if (candidates.length === 0) {
      candidates = EVENTS.filter((e) => !state.usedEvents.has(e.id));
    }
    if (candidates.length === 0) {
      candidates = EVENTS;
    }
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
          <span class="mini-tag">深空奇遇</span>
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
    if (eff.clue) state.clues = Math.min(3, state.clues + eff.clue);
    if (eff.module) state.inventory.push(eff.module);
    if (eff.modules) state.inventory.push(...eff.modules);
    if (eff.randomModule) {
      const pool = ['laser', 'missile', 'shield', 'reactor', 'pd', 'repair'];
      state.inventory.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    if (state.selectedInvIdx < 0 && state.inventory.length > 0) {
      state.selectedInvIdx = 0;
    }
    if (eff.fullHeal) state.playerShip.fullRepair();
    if (eff.hullDamage) {
      const alive = state.playerShip.getAliveCells();
      const target = alive[Math.floor(Math.random() * alive.length)];
      if (target) {
        const nextHp = Math.max(10, target.hp - eff.hullDamage);
        if (target.type === 'core') state.playerShip.syncCoreHp(nextHp);
        else target.hp = nextHp;
      }
    }
    if (eff.recruit) {
      const recruited = recruitNextCrew();
      if (!recruited) {
        state.scrap += 55;
        state.playerShip.fullRepair();
      }
    }

    if (eff.msg) addCommLog('📡 事件日志', '#d8a6ff', eff.msg);
    SFX.weld();
    state.mode = 'dock';
    hideOverlay();
    updateHUD();
    renderBottomBar();
  }

  function recruitNextCrew() {
    const order = ['fox', 'bot'];
    for (const tid of order) {
      if (!state.crew.some((c) => c.templateId === tid)) {
        const core = state.playerShip.getCore();
        const nc = makeCrew(tid, core.x, core.y);
        state.crew.push(nc);
        speakCrew(nc, tid === 'fox' ? '久等了舰长，总算遇到艘像样的船。' : '铁盒报到。本机自带灭火器与冷笑话模块。', 4.2);
        return nc;
      }
    }
    return null;
  }

  function openStationOverlay() {
    state.mode = 'station';
    renderBottomBar();
    const modulePool = ['laser', 'missile', 'pd', 'shield', 'reactor', 'repair', 'maglev'];
    // 随机挑 4 种在售舱室
    const shuffled = [...modulePool].sort(() => Math.random() - 0.5).slice(0, 4);
    const missingCrew = ['fox', 'bot'].find((id) => !state.crew.some((c) => c.templateId === id));

    const drawShop = () => {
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
      const canCrew = missingCrew && state.scrap >= 45;

      overlayLayer.classList.remove('hidden');
      overlayLayer.innerHTML = `
        <div class="modal-card" style="margin:0;">
          <h2>🛠️ 漂流空间站 · 黑市改装坞</h2>
          <p style="margin-bottom:10px;">购买的模块会放进背包，关闭商店即可立刻在船坞焊接并触发 <strong>n+n 并舱</strong>！</p>
          <div class="shop-list">${itemsHtml}</div>
          <div class="shop-list">
            <div class="shop-item ${canHeal ? '' : 'disabled'}" id="buy-heal">
              <div class="s-head">🔧 全船整修</div>
              <div class="s-desc">恢复所有舱室至 100% 耐久</div>
              <div class="s-price">🔩 20 废料</div>
            </div>
            <div class="shop-item ${canFuel ? '' : 'disabled'}" id="buy-fuel">
              <div class="s-head">⛽ 补给 3 燃料</div>
              <div class="s-desc">确保能顺利跃迁至深空星域</div>
              <div class="s-price">🔩 15 废料</div>
            </div>
          </div>
          ${
            missingCrew
              ? `<button class="btn-choice" id="buy-crew" style="border-color:#ffbe3b;${canCrew ? '' : 'opacity:0.45;'}">
                  <span>✨ 招募新船员：${CREW_TEMPLATES[missingCrew].emoji} ${CREW_TEMPLATES[missingCrew].name}（${CREW_TEMPLATES[missingCrew].role}）</span>
                  <small>${CREW_TEMPLATES[missingCrew].desc} · 费用 🔩 45 废料</small>
                </button>`
              : ''
          }
          <button id="btn-leave-shop" class="btn-primary">🛠️ 返回船坞焊接模块</button>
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
        state.fuel += 3;
        SFX.weld();
        updateHUD();
        drawShop();
      };

      const crewBtn = document.getElementById('buy-crew');
      if (crewBtn) {
        crewBtn.onclick = () => {
          if (state.scrap < 45) return;
          state.scrap -= 45;
          recruitNextCrew();
          SFX.merge();
          updateHUD();
          openStationOverlay();
        };
      }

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
      const trueEnding = state.clues >= 2;
      overlayLayer.innerHTML = `
        <div class="modal-card">
          <div class="tag-row">
            <span class="mini-tag" style="color:#42f59b;border-color:#42f59b;">🏆 远征成功</span>
            <span class="mini-tag" style="color:#d8a6ff;border-color:#d8a6ff;">🧩 收集线索 ${state.clues}/3</span>
          </div>
          <h2>${trueEnding ? '🌟 真结局：摇篮方舟的黎明' : '✨ 结局：归零主脑坠落'}</h2>
          <p>${
            trueEnding
              ? '随着「归零架构师」在静默之眼中解体，你上传了收集到的远古黑匣子密钥。失控的星体虹吸彻底逆转——母星「摇篮-0」的太阳重新燃起耀眼金光，沉睡千年的远古方舟协议终于将控制权归还给了母星居民！'
              : '你凭借亲手焊接的钢铁怪物轰碎了「归零架构师」，母星太阳停止了熄灭！不过总觉得静默之眼深处还藏着更多关于母星来历的秘密……下次多收集几个黑匣子真相碎片吧！'
          }</p>
          <button id="btn-replay" class="btn-primary">🔄 再开一局 · 尝试不同拼船流派</button>
        </div>
      `;
      triggerBanter('victory', null, true);
    } else {
      overlayLayer.innerHTML = `
        <div class="modal-card">
          <div class="tag-row">
            <span class="mini-tag" style="color:#ff3e7f;border-color:#ff3e7f;">💥 舰桥核心失守</span>
          </div>
          <h2>远征中断……</h2>
          <p>舰桥在剧烈火光中失去了压力，但紧急救生信标已把你的黑匣子发回母星轨道港。下一艘远征舰会带着你的经验启航！</p>
          <p style="font-size:12px;color:#ffbe3b;">小贴士：把同类舱室紧贴拼成 n+n 大舱可由 1 人双倍超频；战斗中按住船员拖拽可触发 0.25x 子弹时间从容灭火！</p>
          <button id="btn-replay" class="btn-primary">🔄 返回母星重新启航</button>
        </div>
      `;
    }

    document.getElementById('btn-replay').onclick = () => restartGame();
  }

  // ============================================================
  // 即时战斗系统：一舰战群敌 × 波次弹幕清屏 + 旗舰/Boss 结构拆翼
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
        ? '点击旗舰舱室 🎯 集火拆翼，全灭敌军获胜！'
        : '全炮门自动扫射清屏 · 可点击敌机集火或派船员超频！',
      timer: 2.1,
      maxTimer: 2.1
    };
    SFX.wave();

    if (wave.flagship && !state.enemyShip) {
      state.enemyShip = buildEnemyFlagship(state.enemyTemplate);
      state.warpFlash = 0.45;
      addCommLog('🚨 旗舰进场', '#ff3e7f', `【${state.enemyTemplate.name}】跃迁入场！炸断连接舱可令外翼直接解体！`);
    } else if (idx === 0) {
      triggerBanter('swarmWave');
    }
  }

  function spawnSwarmEnemy(typeId) {
    const cfg = SWARM_ENEMIES[typeId];
    if (!cfg) return;
    const zoneScale = 1 + state.zoneIdx * 0.28;
    const hp = Math.round(cfg.hp * zoneScale);
    const hasFlagship = !!state.enemyShip;

    // 有旗舰在场时，护航机群偏向两侧或旗舰下方游弋，避免完全叠在一起
    const spawnX = hasFlagship
      ? Math.random() < 0.5
        ? 34 + Math.random() * 88
        : W - 34 - Math.random() * 88
      : 36 + Math.random() * (W - 72);
    const cruiseY = hasFlagship
      ? 162 + Math.random() * 64
      : cfg.behavior === 'hover'
      ? 68 + Math.random() * 62
      : 82 + Math.random() * 102;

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
      fireTimer: (cfg.fireCd || 999) * (0.45 + Math.random() * 0.55),
      damage: Math.round((cfg.damage || 8) * (1 + state.zoneIdx * 0.16)),
      fireChance: cfg.fireChance || 0,
      missile: !!cfg.missile,
      spawnsBoarder: !!cfg.spawnsBoarder,
      interceptable: !!cfg.interceptable,
      flashTimer: 0,
      rot: Math.random() * Math.PI * 2
    });
  }

  function damageSwarmEnemy(unit, dmg, color = '#ffbe3b') {
    if (!unit || unit.hp <= 0) return;
    unit.hp -= dmg;
    unit.flashTimer = 0.12;
    spawnParticles(unit.x, unit.y, color, 6, 75);
    addFloatingText(unit.x, unit.y - 10, `-${Math.round(dmg)}`, color);

    if (unit.hp <= 0) {
      unit.hp = 0;
      state.killCount += 1;
      state.comboCount = state.comboTimer > 0 ? state.comboCount + 1 : 1;
      state.comboTimer = 2.6;
      state.scrap += unit.scrap;
      state.overdriveCharge = Math.min(100, state.overdriveCharge + 7);
      if (state.focusSwarmId === unit.id) state.focusSwarmId = null;

      SFX.pop();
      spawnParticles(unit.x, unit.y, unit.color, 14, 115);
      state.particles.push({
        ring: true,
        x: unit.x,
        y: unit.y,
        r: 4,
        maxR: unit.radius * 2.1,
        color: unit.color,
        life: 0.24,
        maxLife: 0.24
      });
      addFloatingText(unit.x, unit.y - 18, `+${unit.scrap}🔩`, '#ffd166');
      if (state.comboCount >= 3) {
        addFloatingText(unit.x, unit.y - 32, `🔥 ${state.comboCount}连破!`, '#ffbe3b');
      }
      updateHUD();
    }
  }

  function updateSwarmEnemies(dt) {
    // 1. 波次流式刷怪
    if (state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const nextType = state.spawnQueue.shift();
        spawnSwarmEnemy(nextType);
        state.spawnTimer = 0.52 + Math.random() * 0.35;
      }
    }

    // Boss 战周期性派出护航群敌
    if (state.enemyTemplate && state.enemyTemplate.isBoss && state.enemyShip) {
      const eCore = state.enemyShip.getCore();
      if (eCore && !eCore.destroyed) {
        state.bossEscortTimer -= dt;
        if (state.bossEscortTimer <= 0 && state.swarmEnemies.length < 5) {
          state.bossEscortTimer = 8.5;
          state.spawnQueue.push('scout', 'kamikaze', 'scout');
          state.spawnTimer = 0.2;
        }
      }
    }

    const pLayout = getPlayerLayout();

    // 2. 更新每架敌机的飞行、撞击与开火
    for (const u of state.swarmEnemies) {
      if (u.hp <= 0) continue;
      if (u.flashTimer > 0) u.flashTimer -= dt;
      u.phase += dt * 2.8;
      u.rot += dt * 2.4;

      if (u.behavior === 'kamikaze') {
        if (!u.targetCell || u.targetCell.destroyed) {
          u.targetCell = pickTargetCell(state.playerShip, false);
        }
        if (u.targetCell) {
          const dst = cellCenter(pLayout, u.targetCell.x, u.targetCell.y);
          const dx = dst.x - u.x;
          const dy = dst.y - u.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          // 靠近船体时小幅加速冲刺
          const accel = dist < 130 ? 1.35 : 1.0;
          u.x += (dx / dist) * u.speed * accel * dt;
          u.y += (dy / dist) * u.speed * accel * dt;
          u.rot = Math.atan2(dy, dx) - Math.PI / 2;

          if (dist <= 18) {
            // 自爆撞击命中玩家飞船！
            u.hp = 0;
            spawnParticles(dst.x, dst.y, u.color, 16, 110);
            state.particles.push({
              ring: true,
              x: dst.x,
              y: dst.y,
              r: 6,
              maxR: 38,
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
              shieldMult: 1.2,
              bypassShield: false,
              fireChance: u.fireChance,
              color: u.color
            });
          }
        }
        continue;
      }

      // strafe / hover 敌机先飞进巡航高度，再横向游弋机动
      if (u.y < u.cruiseY) {
        u.y += Math.min(u.cruiseY - u.y, u.speed * 1.45 * dt);
      } else {
        const swayAmp = u.behavior === 'strafe' ? 68 : 34;
        const targetX = Math.max(30, Math.min(W - 30, u.anchorX + Math.sin(u.phase) * swayAmp));
        const dx = targetX - u.x;
        u.x += Math.sign(dx) * Math.min(Math.abs(dx), u.speed * dt);
        u.y = u.cruiseY + Math.cos(u.phase * 1.4) * 7;
      }

      // 开火 / 投放登舰虫
      if (u.y >= u.cruiseY - 12) {
        u.fireTimer -= dt;
        if (u.fireTimer <= 0) {
          u.fireTimer = u.fireCd * (0.85 + Math.random() * 0.3);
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
                speed: u.missile ? 195 : 340,
                damage: u.damage,
                shieldMult: u.missile ? 1 : 1.35,
                bypassShield: u.missile,
                fireChance: u.missile ? 0.35 : 0,
                color: u.missile ? '#ff5938' : '#ff3e7f',
                radius: u.missile ? 4.8 : 2.8,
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
    } else {
      tplKey = 'silent_sentinel';
    }

    const tpl = ENEMY_TEMPLATES[tplKey];

    state.enemyTemplate = tpl;
    state.enemyShip = isBoss ? buildEnemyFlagship(tpl) : null;
    state.focusEnemyKey = null;
    state.focusSwarmId = null;
    state.swarmEnemies = [];
    state.waveList = isBoss
      ? [{ title: '👑 FINAL BOSS · 归零架构师阵列', flagship: true, spawns: ['scout', 'kamikaze', 'scout'] }]
      : ZONE_WAVES[zoneIdx] || ZONE_WAVES[0];
    state.waveIdx = 0;
    state.spawnQueue = [];
    state.spawnTimer = 0;
    state.bossEscortTimer = 9.0;
    state.waveBanner = null;
    state.killCount = 0;
    state.comboCount = 0;
    state.comboTimer = 0;
    state.projectiles = [];
    state.particles = [];
    state.detachedDebris = [];
    state.boarders = [];
    state.hazardTimer = 9.5;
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

    hideOverlay();
    updateHUD();
    renderBottomBar();
    startWave(0);

    if (tpl.isBoss) {
      addCommLog('👑 终极决战', '#ffbe3b', `遭遇【${tpl.name}】！先拆掉它的左右连接舱让外翼解体，同时清剿护航群敌！`);
      triggerBanter('bossIntro', null, true);
    } else {
      addCommLog('⚔️ 群敌警报', '#ff3e7f', `雷达捕捉到 3 波敌机集群（关底旗舰：${tpl.name}）！全炮门自动清屏开始！`);
    }
  }

  function updateBattle(dt) {
    const pShip = state.playerShip;
    const eShip = state.enemyShip;

    state.battleTime += dt;
    if (state.overdriveTimer > 0) {
      state.overdriveTimer = Math.max(0, state.overdriveTimer - dt);
    }
    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer === 0) state.comboCount = 0;
    }
    if (state.waveBanner) {
      state.waveBanner.timer -= dt;
      if (state.waveBanner.timer <= 0) state.waveBanner = null;
    }

    // 1. 统计各舱室驻守船员
    for (const g of pShip.groups) g.mannedBy = [];
    for (const c of state.crew) {
      if (c.path.length === 0) {
        const cell = pShip.getCell(c.gx, c.gy);
        if (cell && !cell.destroyed) {
          const g = pShip.groupMap.get(cell.key);
          if (g) g.mannedBy.push(c);
          // 船员进舱立刻解除 EMP 瘫痪与空间锁！
          if (cell.empTimer > 0) {
            cell.empTimer = 0;
            addFloatingText(
              cellCenter(getPlayerLayout(), cell.x, cell.y).x,
              cellCenter(getPlayerLayout(), cell.x, cell.y).y - 12,
              '⚡ 重启成功!',
              '#42f59b'
            );
          }
          if (cell.lockTimer > 0) {
            cell.lockTimer = 0;
          }
        }
      }
    }

    // 2. 更新船员移动、抢修、打登舰虫
    updateCrew(dt);

    // 3. 更新登舰机械虫
    updateBoarders(dt);

    // 4. 更新船舱起火 & EMP & 空间锁
    updateRoomStatuses(pShip, dt, false);
    if (eShip) updateRoomStatuses(eShip, dt, true);

    // 5. 更新群敌波次飞行与攻击
    updateSwarmEnemies(dt);

    // 6. 更新双方飞船功能舱室（充能、开火、回盾、近防拦截、纳米维修）
    updateShipSystems(pShip, eShip, dt, false);
    if (eShip) updateShipSystems(eShip, pShip, dt, true);

    // 7. 更新星域环境危害（陨石 / EMP / Final Zone 锁舱）
    updateZoneHazards(dt);

    // 8. 敌旗舰投放登舰机械虫
    if (eShip && state.enemyTemplate && state.enemyTemplate.boarderInterval) {
      state.boarderTimer -= dt;
      if (state.boarderTimer <= 0 && state.boarders.length < 2) {
        state.boarderTimer = state.enemyTemplate.boarderInterval;
        spawnBoarder();
      }
    }

    // 9. 更新弹幕与碰撞
    updateProjectiles(dt);

    // 10. 检查玩家战败 / 波次推进 / 旗舰击破连锁清屏胜利
    const pCore = pShip.getCore();
    if (pCore && pCore.destroyed) {
      SFX.explode();
      showEndingOverlay(false);
      return;
    }

    const eCore = eShip ? eShip.getCore() : null;
    if (eCore && eCore.destroyed) {
      // 旗舰/Boss 核心引爆：残留护航小怪全部连锁自爆，爽感拉满！
      for (const u of [...state.swarmEnemies]) {
        damageSwarmEnemy(u, 9999, '#ffbe3b');
      }
      handleBattleVictory();
      return;
    }

    // 当前波次清空后，自动推进下一波（直到第 3 波旗舰进场）
    if (!eShip && state.spawnQueue.length === 0 && state.swarmEnemies.length === 0) {
      if (state.waveIdx < state.waveList.length - 1) {
        startWave(state.waveIdx + 1);
      } else {
        handleBattleVictory();
      }
    }
  }

  function updateCrew(dt) {
    const pShip = state.playerShip;
    const pLayout = getPlayerLayout();

    for (const c of state.crew) {
      c.bobPhase += dt * 11;
      if (c.bubbleTimer > 0) c.bubbleTimer -= dt;
      if (c.attackCd > 0) c.attackCd -= dt;

      // 确保脚下格子存活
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

      // 沿 BFS 路径实时跑动
      if (c.path.length > 0) {
        c.actionState = 'moving';
        const nextNode = c.path[0];
        const tileNow = pShip.getCell(Math.round(c.x), Math.round(c.y));
        const maglevBoost = tileNow && tileNow.type === 'maglev' ? 2.2 : 1.0;
        const step = c.speed * maglevBoost * dt;
        const dx = nextNode.x - c.x;
        const dy = nextNode.y - c.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= step) {
          c.x = nextNode.x;
          c.y = nextNode.y;
          c.gx = nextNode.x;
          c.gy = nextNode.y;
          c.path.shift();
          // 奔跑扬尘粒子
          const pt = cellCenter(pLayout, c.x, c.y);
          spawnParticles(pt.x, pt.y + 10, maglevBoost > 1 ? '#b794ff' : '#cbd5e1', 2, 22);
        } else {
          c.x += (dx / dist) * step;
          c.y += (dy / dist) * step;
        }
        continue;
      }

      // 到达当前舱室：先检查是否有登舰机械虫！
      const roomBoarder = state.boarders.find((b) => b.gx === c.gx && b.gy === c.gy);
      if (roomBoarder) {
        c.actionState = 'fighting';
        if (c.attackCd <= 0) {
          c.attackCd = 0.55;
          roomBoarder.hp -= c.combatPower;
          const pt = cellCenter(pLayout, c.x, c.y);
          spawnParticles(pt.x, pt.y, '#38e8ff', 5, 65);
          SFX.pd();
          if (roomBoarder.hp <= 0) {
            addFloatingText(pt.x, pt.y - 12, '机械虫已清理!', '#42f59b');
          }
        }
        continue;
      }

      // 其次：检查当前舱室或同并舱内是否起火 / 受损
      const cell = pShip.getCell(c.gx, c.gy);
      if (cell && !cell.destroyed) {
        if (cell.fire > 0) {
          c.actionState = 'repairing';
          cell.fire = Math.max(0, cell.fire - 38 * c.repairMult * dt);
          if (Math.random() < 0.25) {
            const pt = cellCenter(pLayout, c.x, c.y);
            spawnParticles(pt.x, pt.y, '#e2f1ff', 1, 35); // 灭火器白雾
          }
          continue;
        }
        if (cell.hp < cell.maxHp) {
          c.actionState = 'repairing';
          const healed = Math.min(cell.maxHp, cell.hp + 16 * c.repairMult * dt);
          if (cell.type === 'core') pShip.syncCoreHp(healed);
          else cell.hp = healed;
          continue;
        }

        // 正常驻守超频（核心/走廊/滑轨视为待命，有火情会自动前去救急）
        c.actionState =
          cell.type === 'core' || cell.type === 'maglev' || cell.type === 'corridor'
            ? 'idle'
            : 'operating';

        // 智能应急 AI：如果船员没在重要岗位（或当前闲置）且船上有火/虫，自动去救急！
        if (c.actionState === 'idle' && !c.playerOrdered) {
          const urgentCell =
            pShip.getAliveCells().find((x) => x.fire > 0) ||
            pShip.getAliveCells().find((x) => x.hp < x.maxHp * 0.75);
          if (urgentCell && urgentCell.key !== cell.key) {
            dispatchCrewTo(c, urgentCell.x, urgentCell.y, false);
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

    // 彩蛋垃圾话：如果玩家把阿橘从武器舱硬拉去灭火，阿橘会吐槽！
    if (
      isPlayerOrder &&
      crew.templateId === 'cat' &&
      prevCell &&
      (prevCell.type === 'laser' || prevCell.type === 'missile') &&
      destCell &&
      destCell.fire > 0
    ) {
      triggerBanter('dragOffGun', 'cat');
    } else if (isPlayerOrder && path.length >= 5) {
      // 跑 4 格以上吐槽走廊太长像跑半马！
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
      hp: 58,
      maxHp: 58,
      phase: 0
    });
    const pt = cellCenter(getPlayerLayout(), target.x, target.y);
    spawnParticles(pt.x, pt.y, '#ff3e7f', 12, 85);
    addFloatingText(pt.x, pt.y - 16, '🕷️ 机械虫登舰!', '#ff3e7f');
    triggerBanter('boarder');
  }

  function updateBoarders(dt) {
    state.boarders = state.boarders.filter((b) => b.hp > 0);
    for (const b of state.boarders) {
      b.phase += dt * 9;
      const cell = state.playerShip.getCell(b.gx, b.gy);
      if (cell && !cell.destroyed) {
        cell.hp = Math.max(1, cell.hp - 5.5 * dt);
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
        // 火焰持续烧血
        const fireDmg = (3.2 + c.fire * 0.03) * dt;
        if (c.type === 'core') {
          ship.syncCoreHp(c.hp - fireDmg);
        } else {
          c.hp -= fireDmg;
        }
        // n+n 并舱内火焰更容易蔓延至同组其他格子（策略取舍！）
        const group = ship.groupMap.get(c.key);
        if (group && group.size > 1 && c.type !== 'core' && Math.random() < 0.06 * dt) {
          const other = group.cells.find((gc) => !gc.destroyed && gc.fire <= 0);
          if (other) other.fire = 35;
        }
        if (c.hp <= 0) {
          destroyCell(ship, c, isEnemy);
        }
      }
    }
  }

  function updateShipSystems(ship, targetShip, dt, isEnemy) {
    const layout = isEnemy ? getEnemyLayout() : getPlayerLayout();
    const targetLayout = isEnemy ? getPlayerLayout() : getEnemyLayout();

    // 全局能源舱加速倍率
    let globalHaste = 1.0;
    for (const g of ship.groups) {
      if (g.type === 'reactor') {
        const active = g.cells.filter((c) => !c.destroyed && !c.offline && c.empTimer <= 0 && c.lockTimer <= 0).length;
        if (active > 0) {
          globalHaste += ROOM_TYPES.reactor.haste * active;
          if (!isEnemy && g.mannedBy.length > 0) {
            globalHaste += 0.3;
          }
        }
      }
    }
    if (!isEnemy && state.overdriveTimer > 0) {
      globalHaste *= 1.95;
    }

    // 护盾回复
    for (const g of ship.groups) {
      if (g.type === 'shield') {
        const active = g.cells.filter((c) => !c.destroyed && !c.offline && c.empTimer <= 0 && c.lockTimer <= 0).length;
        if (active > 0) {
          const mergeMult = active === 1 ? 1 : active === 2 ? 2.2 : active * 1.2;
          let crewMult = 1.0;
          if (!isEnemy && g.mannedBy.length > 0) {
            const best = Math.max(...g.mannedBy.map((m) => m.shieldMult));
            crewMult = 1.8 * best;
          }
          ship.shield = Math.min(
            ship.maxShield,
            ship.shield + ROOM_TYPES.shield.regen * mergeMult * crewMult * (isEnemy ? 0.65 : 1.0) * dt
          );
        }
      }
    }

    // 武器、近防炮、纳米维修舱充能与触发
    for (const g of ship.groups) {
      const cfg = ROOM_TYPES[g.type];
      if (!cfg.cooldown) continue;

      const activeCells = g.cells.filter(
        (c) => !c.destroyed && !c.offline && c.empTimer <= 0 && c.lockTimer <= 0
      );
      if (activeCells.length === 0) continue;

      // 有人驻守（无论 n+n 多大，只要 1 人站进并舱就能整组超频！）
      let manMult = isEnemy ? 0.85 : 0.88; // 群敌清屏节奏更爽快，无人也能稳定倾泻火力
      if (!isEnemy && g.mannedBy.length > 0) {
        const bestW = Math.max(...g.mannedBy.map((m) => m.weaponMult));
        manMult = 1.65 * bestW * (g.mannedBy.length >= 2 ? 1.25 : 1.0);
      }

      const firePenalty = activeCells.some((c) => c.fire > 0) ? 0.6 : 1.0;
      const chargeSpeed = (globalHaste * manMult * firePenalty) / cfg.cooldown;
      g.charge += chargeSpeed * dt;

      if (g.charge >= 1) {
        const size = activeCells.length; // n+n 规模决定联装形态！
        const originCell = activeCells[Math.floor(Math.random() * activeCells.length)];
        const startPt = cellCenter(layout, originCell.x, originCell.y);

        if (g.type === 'laser') {
          const shots = size >= 3 ? 3 : size === 2 ? 2 : 1;
          const dmg = Math.round(cfg.damage * (size >= 2 ? 1.2 : 1.0) * (isEnemy ? 0.72 : 1.0));
          let fired = false;
          const usedSwarmIds = new Set();

          for (let s = 0; s < shots; s++) {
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
                  speed: 600,
                  damage: dmg,
                  shieldMult: cfg.shieldMult,
                  bypassShield: false,
                  color: size >= 2 ? '#78ffff' : '#38e8ff',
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
                  speed: 560,
                  damage: dmg,
                  shieldMult: cfg.shieldMult,
                  bypassShield: false,
                  color: size >= 2 ? '#78ffff' : '#38e8ff',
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
                speed: 480,
                damage: dmg,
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
            g.charge = 1; // 没有目标时蓄满待发，新敌机一露头瞬间开火！
          }
        } else if (g.type === 'missile') {
          const volleys = size >= 3 ? 3 : size === 2 ? 2 : 1;
          const dmg = Math.round(cfg.damage * (size >= 2 ? 1.15 : 1.0) * (isEnemy ? 0.68 : 1.0));
          let fired = false;
          const usedSwarmIds = new Set();

          for (let s = 0; s < volleys; s++) {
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
                  aoeRadius: size >= 2 ? 68 : 54,
                  speed: 270,
                  damage: dmg,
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
                  aoeRadius: size >= 2 ? 56 : 42,
                  speed: 255,
                  damage: dmg,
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
                speed: 225,
                damage: dmg,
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
        } else if (g.type === 'pd') {
          // 近防炮：半空点射拦截敌方导弹/陨石 + 优先扫射俯冲过来的自爆蜂与陨石群！
          const interceptCount = size >= 2 ? 2 : 1;
          let zapped = 0;

          const incoming = state.projectiles.filter(
            (p) => p.fromEnemy !== isEnemy && p.interceptable && !p.dead
          );
          for (let i = 0; i < incoming.length && zapped < interceptCount; i++) {
            const p = incoming[i];
            p.dead = true;
            zapped++;
            spawnParticles(p.x, p.y, '#42f59b', 8, 75);
            addFloatingText(p.x, p.y - 8, '拦截!', '#42f59b');
            state.particles.push({
              beam: true,
              x1: startPt.x,
              y1: startPt.y,
              x2: p.x,
              y2: p.y,
              color: '#42f59b',
              life: 0.14,
              maxLife: 0.14
            });
          }

          // 己方近防炮还可直接点射防空，优先击落俯冲自爆蜂/陨石或近距无人机！
          if (!isEnemy && zapped < interceptCount) {
            const airTargets = state.swarmEnemies
              .filter((u) => u.hp > 0 && (u.interceptable || u.y > 110))
              .sort((a, b) => (b.interceptable ? 1 : 0) - (a.interceptable ? 1 : 0) || b.y - a.y);
            for (const u of airTargets) {
              if (zapped >= interceptCount) break;
              zapped++;
              state.particles.push({
                beam: true,
                x1: startPt.x,
                y1: startPt.y,
                x2: u.x,
                y2: u.y,
                color: '#42f59b',
                life: 0.13,
                maxLife: 0.13
              });
              damageSwarmEnemy(u, size >= 2 ? 15 : 11, '#42f59b');
            }
          }

          if (zapped > 0) {
            g.charge = 0;
            SFX.pd();
          } else {
            g.charge = 1;
          }
        } else if (g.type === 'repair' && !isEnemy) {
          g.charge = 0;
          // 纳米维修舱：有人驻守可全船修，无人只修自身与相邻格
          const isManned = g.mannedBy.length > 0;
          const damaged = ship
            .getAliveCells()
            .filter((c) => {
              if (!(c.hp < c.maxHp || c.fire > 0)) return false;
              if (isManned) return true;
              return activeCells.some((ac) => Math.abs(ac.x - c.x) + Math.abs(ac.y - c.y) <= 1);
            })
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
          const target = damaged[0];
          if (target) {
            const healAmt = cfg.heal * (size >= 2 ? 1.8 : 1.0) * (g.mannedBy.length > 0 ? 1.6 : 1.0);
            const healed = Math.min(target.maxHp, target.hp + healAmt);
            if (target.type === 'core') ship.syncCoreHp(healed);
            else target.hp = healed;
            if (target.fire > 0) target.fire = Math.max(0, target.fire - 22);
            const endPt = cellCenter(layout, target.x, target.y);
            state.particles.push({
              beam: true,
              x1: startPt.x,
              y1: startPt.y,
              x2: endPt.x,
              y2: endPt.y,
              color: '#7ef9ff',
              life: 0.25,
              maxLife: 0.25
            });
          }
        } else {
          g.charge = 0;
        }
      }
    }
  }

  // 智能索敌：支持点击锁定敌机/敌舱，未锁定时按方位就近清屏 + 优先点杀俯冲自爆蜂！
  function pickPlayerTarget(originPt, excludeSwarmIds = null) {
    // 1. 优先玩家手动集火的群敌目标
    if (state.focusSwarmId) {
      const focused = state.swarmEnemies.find((u) => u.id === state.focusSwarmId && u.hp > 0);
      if (focused) return { kind: 'swarm', unit: focused };
      state.focusSwarmId = null;
    }

    // 2. 优先玩家手动集火的旗舰舱室
    if (state.focusEnemyKey && state.enemyShip) {
      const focusedCell = state.enemyShip.cells.get(state.focusEnemyKey);
      if (focusedCell && !focusedCell.destroyed) return { kind: 'ship', cell: focusedCell };
      state.focusEnemyKey = null;
    }

    // 3. 紧急威胁：俯冲过半屏的自爆蜂/陨石优先点杀！
    const aliveSwarm = state.swarmEnemies.filter((u) => u.hp > 0);
    if (aliveSwarm.length > 0) {
      const pool =
        excludeSwarmIds && aliveSwarm.some((u) => !excludeSwarmIds.has(u.id))
          ? aliveSwarm.filter((u) => !excludeSwarmIds.has(u.id))
          : aliveSwarm;

      const urgent = pool
        .filter((u) => u.behavior === 'kamikaze' && u.y > 160)
        .sort((a, b) => b.y - a.y)[0];
      if (urgent) return { kind: 'swarm', unit: urgent };

      // 就近方位索敌：左翼炮自然清左边，右翼炮自然清右边！
      let best = pool[0];
      let bestScore = Infinity;
      for (const u of pool) {
        const score = Math.hypot(u.x - originPt.x, (u.y - originPt.y) * 0.7) - (u.behavior === 'kamikaze' ? 45 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = u;
        }
      }
      if (best) return { kind: 'swarm', unit: best };
    }

    // 4. 群敌清空或无群敌时，集火敌方旗舰/Boss 舱室！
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
      state.hazardTimer = 11.5;
      const target = pickTargetCell(state.playerShip, false);
      if (target) {
        const endPt = cellCenter(getPlayerLayout(), target.x, target.y);
        spawnProjectile({
          kind: 'meteor',
          fromEnemy: true,
          x: Math.random() * W,
          y: -12,
          tx: endPt.x,
          ty: endPt.y,
          targetCell: target,
          speed: 175,
          damage: 16,
          shieldMult: 1,
          bypassShield: false,
          color: '#a3b1c6',
          radius: 7,
          interceptable: true
        });
      }
    } else if (zone.hazard === 'emp') {
      state.hazardTimer = 12;
      const unmanned = state.playerShip.getAliveCells().filter((c) => {
        const g = state.playerShip.groupMap.get(c.key);
        return c.type !== 'core' && (!g || g.mannedBy.length === 0);
      });
      if (unmanned.length > 0) {
        const victim = unmanned[Math.floor(Math.random() * unmanned.length)];
        victim.empTimer = 5.5;
        const pt = cellCenter(getPlayerLayout(), victim.x, victim.y);
        spawnParticles(pt.x, pt.y, '#c084fc', 12, 70);
        addFloatingText(pt.x, pt.y - 12, '⚡ EMP瘫痪!', '#c084fc');
        triggerBanter('emp');
      }
    } else if (zone.hazard === 'lock') {
      state.hazardTimer = 13;
      // 优先锁单格孤立小舱室（凸显 n+n 并舱抗性优势！）
      const singleRooms = state.playerShip.getAliveCells().filter((c) => {
        const g = state.playerShip.groupMap.get(c.key);
        return c.type !== 'core' && g && g.size === 1;
      });
      if (singleRooms.length > 0) {
        const victim = singleRooms[Math.floor(Math.random() * singleRooms.length)];
        victim.lockTimer = 5.0;
        const pt = cellCenter(getPlayerLayout(), victim.x, victim.y);
        addFloatingText(pt.x, pt.y - 12, '👁️ 空间锁舱!', '#ffbe3b');
      }
    }
  }

  function updateProjectiles(dt) {
    for (const p of state.projectiles) {
      if (p.dead) continue;

      // 追踪导弹或射向移动群敌的弹幕实时修正飞行方向！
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
          // 目标刚被打爆，追踪导弹自动转火最近敌机！
          const next = pickPlayerTarget({ x: p.x, y: p.y });
          if (next && next.kind === 'swarm') {
            p.targetSwarm = next.unit;
          } else {
            p.targetSwarm = null;
          }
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
    // 1. 命中群敌小怪（追踪导弹带范围爆炸 AOE 清屏！）
    if (!p.fromEnemy && p.targetSwarm) {
      state.overdriveCharge = Math.min(100, state.overdriveCharge + 4.5);
      if (p.targetSwarm.hp > 0) {
        damageSwarmEnemy(p.targetSwarm, p.damage, p.color);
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
      } else {
        SFX.hit();
      }
      return;
    }

    const ship = p.fromEnemy ? state.playerShip : state.enemyShip;
    if (!ship) return;
    const isEnemyTarget = !p.fromEnemy;

    // 充能核心过载
    state.overdriveCharge = Math.min(100, state.overdriveCharge + (p.fromEnemy ? 4.5 : 5.5));

    // 护盾拦截判定
    if (!p.bypassShield && ship.shield > 0) {
      const shieldDmg = p.damage * (p.shieldMult || 1);
      const hadShield = ship.shield > 0;
      ship.shield = Math.max(0, ship.shield - shieldDmg);
      spawnParticles(p.tx, p.ty, '#639bff', 7, 70);
      addFloatingText(p.tx, p.ty - 10, `-${Math.round(shieldDmg)} 盾`, '#639bff');
      SFX.shieldHit();
      if (hadShield && ship.shield === 0 && !isEnemyTarget) {
        triggerBanter('shieldBreak');
      }
      return;
    }

    // 直接命中舱室
    let cell = p.targetCell;
    if (!cell || cell.destroyed) {
      cell = pickTargetCell(ship, isEnemyTarget);
    }
    if (!cell) return;

    if (cell.type === 'core') {
      ship.syncCoreHp(cell.hp - p.damage, 0.14);
    } else {
      cell.hp -= p.damage;
      cell.flashTimer = 0.14;
    }
    spawnParticles(p.tx, p.ty, p.color, 10, 90);
    addFloatingText(p.tx, p.ty - 10, `-${p.damage}`, p.fromEnemy ? '#ff3e7f' : '#ffbe3b');
    SFX.hit();
    triggerShake(0.11, p.kind === 'missile' ? 5 : 2.5);

    // 导弹或暴击可能引燃舱室
    if (p.fireChance && Math.random() < p.fireChance && cell.hp > 0) {
      cell.fire = Math.min(100, cell.fire + 55);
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

    // 检查结构断裂！（敌舰外翼断连直接解体飞走！）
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
      addFloatingText(W / 2, 125, `💥 结构切断！外翼解体 ×${severed.length}！`, '#ffbe3b');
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

    const rewardScrap = tpl.rewardScrap || 40;
    state.scrap += rewardScrap;
    const modPool = ['laser', 'missile', 'pd', 'shield', 'reactor', 'repair', 'maglev'];
    const lootMod = modPool[Math.floor(Math.random() * modPool.length)];
    state.inventory.push(lootMod);
    state.selectedInvIdx = state.inventory.length - 1;
    state.playerShip.restoreAfterBattle();
    state.enemyShip = null;
    state.swarmEnemies = [];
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
    state.mode = 'dock';

    addCommLog(
      '🏆 战斗胜利',
      '#42f59b',
      `全灭敌军机群并击沉【${tpl.name}】（共击落 ${state.killCount} 架敌机）！缴获 🔩${rewardScrap} 废料 +【${ROOM_TYPES[lootMod].name}】！`
    );
    addFloatingText(W / 2, H * 0.35, `🏆 胜利！+${rewardScrap}🔩 +${ROOM_TYPES[lootMod].short}`, '#42f59b');
    updateHUD();
    renderBottomBar();
  }

  // ============================================================
  // 粒子、飘字与镜头微震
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
        r: Math.random() * 2.6 + 1.1,
        color,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    state.floatingTexts.push({ x, y, text, color, life: 1.35, maxLife: 1.35 });
  }

  function triggerShake(dur, mag) {
    state.shakeTimer = Math.max(state.shakeTimer, dur);
    state.shakeMag = Math.max(state.shakeMag, mag);
  }

  // 船坞拖放悬浮预览元素（支持从底部背包跨区拖进船舱，或船内直接拖动换位）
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
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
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
    if (replacedType) {
      state.inventory.push(replacedType);
    }
    if (state.selectedInvIdx >= state.inventory.length) {
      state.selectedInvIdx = state.inventory.length - 1;
    }

    const layout = getPlayerLayout();
    const cpt = cellCenter(layout, gx, gy);
    if (willMerge) {
      SFX.merge();
      spawnParticles(cpt.x, cpt.y, '#ffbe3b', 22, 110);
      addFloatingText(cpt.x, cpt.y - 12, '✨ n+n 并舱打通！', '#ffbe3b');
      triggerBanter('merge', null, true);
    } else {
      SFX.weld();
      spawnParticles(cpt.x, cpt.y, '#38e8ff', 14, 80);
      addFloatingText(
        cpt.x,
        cpt.y - 10,
        replacedType ? `替换 ${ROOM_TYPES[modType].short}` : `安装 ${ROOM_TYPES[modType].short}`,
        '#38e8ff'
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
    addFloatingText(cpt.x, cpt.y - 8, '📦 已收回背包', '#ffbe3b');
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
      // 未拖动 -> 点击行为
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
      if (hover) {
        placeInventoryModuleAt(dd.invIdx, hover.gx, hover.gy);
      } else {
        renderBottomBar();
      }
    } else if (dd.source === 'board') {
      if (!hover) {
        // 拖出飞船范围 -> 收回背包！
        unpackRoomAt(dd.gx, dd.gy);
      } else if (hover.gx !== dd.gx || hover.gy !== dd.gy) {
        const ignoreKey = ShipGrid.key(dd.gx, dd.gy);
        const willMerge = state.playerShip.wouldMergeAt(hover.gx, hover.gy, dd.type, ignoreKey);
        if (state.playerShip.moveOrSwapRoom(dd.gx, dd.gy, hover.gx, hover.gy)) {
          // 舱内驻守的船员随舱室一起移动/互换位置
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
            addFloatingText(cpt.x, cpt.y - 12, '✨ n+n 并舱打通！', '#ffbe3b');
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

  // ============================================================
  // 指针与触摸交互（船坞拖放 + 战斗划线 0.25x 子弹时间 + 点选集火）
  // ============================================================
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
      // 短按选中该船员（支持先点人再点格）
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
    if (!state.playerShip.inHull(gx, gy)) return;

    const existing = state.playerShip.getCell(gx, gy);
    if (!existing || existing.type === 'core') return;

    // 按住已有功能舱：可直接拖动移位/换位/拖出收回背包；若开启收回模式则点一下即收回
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

    // 点选空闲走廊格：快捷安装当前选中的背包模块（拖放 & 点放双支持！）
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
    // 1. 先检查是否点了空中的群敌小怪 -> 🎯 锁定集火！
    for (const u of state.swarmEnemies) {
      if (u.hp <= 0) continue;
      if (Math.hypot(pt.x - u.x, pt.y - u.y) <= u.radius + 10) {
        state.focusSwarmId = u.id;
        state.focusEnemyKey = null;
        SFX.blip();
        addFloatingText(u.x, u.y - 16, `🎯 锁定 ${u.name}!`, '#ff3e7f');
        return;
      }
    }

    // 2. 再检查是否点了敌方旗舰/Boss 舱室 -> 切换 🎯 集火目标！
    const eLayout = getEnemyLayout();
    if (eLayout && state.enemyShip) {
      const eg = screenToGrid(eLayout, pt.x, pt.y);
      const eCell = state.enemyShip.getCell(eg.gx, eg.gy);
      if (eCell && !eCell.destroyed) {
        state.focusEnemyKey = eCell.key;
        state.focusSwarmId = null;
        SFX.blip();
        const cpt = cellCenter(eLayout, eCell.x, eCell.y);
        addFloatingText(cpt.x, cpt.y - 14, `🎯 集火 ${ROOM_TYPES[eCell.type].short}!`, '#ff3e7f');
        return;
      }
    }

    // 2. 检查是否按到了某个己方船员 -> 开始划线拖拽（自动进入 0.25x 子弹时间！）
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

    // 3. 如果已通过底部按钮/短按选中了船员，直接点任意己方舱室派过去
    const pg = screenToGrid(pLayout, pt.x, pt.y);
    const pCell = state.playerShip.getCell(pg.gx, pg.gy);
    if (pCell && !pCell.destroyed) {
      if (state.selectedCrewId) {
        const chosen = state.crew.find((c) => c.id === state.selectedCrewId);
        if (chosen) {
          dispatchCrewTo(chosen, pg.gx, pg.gy, true);
          state.selectedCrewId = null;
          renderBottomBar();
        }
      } else {
        // 如果点击某舱室里刚好有船员，也可以直接拖他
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
  function render(nowSec) {
    const zone = ZONES[state.zoneIdx];

    ctx.save();
    // 镜头微震
    if (state.shakeTimer > 0) {
      const ox = (Math.random() - 0.5) * state.shakeMag * 2;
      const oy = (Math.random() - 0.5) * state.shakeMag * 2;
      ctx.translate(ox, oy);
    }

    // 1. 深空渐变背景与星云光晕
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, zone.bgTop);
    bgGrad.addColorStop(1, zone.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const nebGrad = ctx.createRadialGradient(W * 0.5, H * 0.35, 10, W * 0.5, H * 0.35, W * 0.72);
    nebGrad.addColorStop(0, zone.nebulaColor);
    nebGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = nebGrad;
    ctx.fillRect(0, 0, W, H);

    // 视差星空
    for (const s of stars) {
      ctx.fillStyle = `rgba(220,240,255,${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 船坞模式提示标题
    if (state.mode === 'dock') {
      ctx.fillStyle = '#eaf4ff';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🛠️ 飞船改装坞 · 大船舱自由拖放', W / 2, 24);

      ctx.fillStyle = '#9bb8dd';
      ctx.font = '12px sans-serif';
      const tip =
        state.relocateMode
          ? '点击已装功能舱收回背包（空位自动恢复为走廊）'
          : state.inventory.length > 0
          ? '从底栏拖动/点击功能舱放入船体 · 未占格自动为走廊 · 同类紧贴 n+n 并舱'
          : '可直接拖动船内舱室调整动线 · 点击右下角「🗺️ 星图跃迁」出发';
      ctx.fillText(tip, W / 2, 43);
    }

    // 3. 绘制战斗顶部波次 HUD、旗舰/Boss 与漫天群敌
    if (state.mode === 'battle') {
      drawBattleTopHUD();
      if (state.enemyShip) {
        drawShip(state.enemyShip, getEnemyLayout(), true, nowSec);
      }
      drawSwarmEnemies(nowSec);
    }

    // 4. 绘制玩家拼接星舰
    if (state.mode === 'dock' || state.mode === 'battle') {
      drawShip(state.playerShip, getPlayerLayout(), false, nowSec);
      drawCrew(getPlayerLayout(), nowSec);
      drawBoarders(getPlayerLayout());
    }

    // 5. 船员拖拽预览路径 + 0.25x 子弹时间滤镜提示
    if (state.mode === 'battle' && (state.draggingCrew || state.manualSlowMo)) {
      drawBulletTimeHint(nowSec);
    }

    // 6. 弹幕、解体漂浮外翼、粒子、飘字、波次横幅
    drawDetachedDebris();
    drawProjectiles();
    drawParticles();
    drawFloatingTexts();
    if (state.mode === 'battle' && state.waveBanner) {
      drawWaveBanner();
    }

    // 7. 曲率跃迁闪光
    if (state.warpFlash > 0) {
      ctx.fillStyle = `rgba(140, 235, 255, ${state.warpFlash * 0.55})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  function drawBattleTopHUD() {
    const eShip = state.enemyShip;
    const tpl = state.enemyTemplate;
    const totalWaves = Math.max(1, state.waveList.length);
    const remainingSwarm = state.swarmEnemies.length + state.spawnQueue.length;

    ctx.save();
    // 左上角：波次标签
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#38e8ff';
    const waveText = tpl && tpl.isBoss ? '👑 BOSS 战' : `WAVE ${state.waveIdx + 1}/${totalWaves}`;
    ctx.fillText(waveText, 12, 19);

    // 右上角：击落数 & 连破
    ctx.textAlign = 'right';
    ctx.fillStyle = state.comboCount >= 3 ? '#ffbe3b' : '#9bb8dd';
    const rightText =
      state.comboCount >= 2
        ? `🔥 ${state.comboCount}连破 · 击落 ${state.killCount}`
        : `💥 击落 ${state.killCount} · 敌机 ${remainingSwarm}`;
    ctx.fillText(rightText, W - 12, 19);

    // 中央：旗舰名称+护盾条 或 当前波次敌机数提示
    ctx.textAlign = 'center';
    if (eShip && tpl) {
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = tpl.isBoss ? '#ffbe3b' : '#ff8fab';
      ctx.fillText(tpl.name, W / 2, 19);

      if (eShip.maxShield > 0) {
        const bw = 150;
        const bx = (W - bw) / 2;
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(bx, 26, bw, 5);
        ctx.fillStyle = '#639bff';
        ctx.fillRect(bx, 26, bw * (eShip.shield / eShip.maxShield), 5);
      }
    } else {
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = '#ff8fab';
      ctx.fillText(`敌机集群接近 · 剩余 ${remainingSwarm}`, W / 2, 19);
    }
    ctx.restore();
  }

  function drawSwarmEnemies(nowSec) {
    const pLayout = getPlayerLayout();
    for (const u of state.swarmEnemies) {
      if (u.hp <= 0) continue;
      ctx.save();

      // 自爆蜂/陨石俯冲红虚线预警，让玩家一眼看清它撞向哪个舱室！
      if (u.behavior === 'kamikaze' && u.targetCell && !u.targetCell.destroyed) {
        const dst = cellCenter(pLayout, u.targetCell.x, u.targetCell.y);
        ctx.strokeStyle =
          u.type === 'kamikaze'
            ? `rgba(255, 89, 56, ${0.35 + Math.sin(nowSec * 14) * 0.2})`
            : 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = u.type === 'kamikaze' ? 1.6 : 1.1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(dst.x, dst.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.translate(u.x, u.y);
      const fillCol = u.flashTimer > 0 ? '#ffffff' : u.color;
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.shadowColor = u.color;
      ctx.shadowBlur = 9;

      if (u.type === 'scout') {
        // 敏捷三角侦察机（朝下）
        ctx.beginPath();
        ctx.moveTo(0, u.radius);
        ctx.lineTo(-u.radius * 0.95, -u.radius * 0.7);
        ctx.lineTo(0, -u.radius * 0.35);
        ctx.lineTo(u.radius * 0.95, -u.radius * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (u.type === 'kamikaze') {
        // 闪烁红光菱形自爆蜂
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
        // 宽体双翼重装炮艇
        ctx.beginPath();
        ctx.moveTo(0, u.radius * 0.85);
        ctx.lineTo(-u.radius * 1.1, 0);
        ctx.lineTo(-u.radius * 0.75, -u.radius * 0.85);
        ctx.lineTo(u.radius * 0.75, -u.radius * 0.85);
        ctx.lineTo(u.radius * 1.1, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (u.type === 'carrier') {
        // 六边形紫色裂解母蜂
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i + nowSec * 0.6;
          const px = Math.cos(a) * u.radius;
          const py = Math.sin(a) * u.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // 旋转不规则陨石
        ctx.rotate(u.rot * 0.6);
        ctx.beginPath();
        const verts = 7;
        for (let i = 0; i < verts; i++) {
          const a = (Math.PI * 2 * i) / verts;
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

      // 血条（受损或大型敌机显示）
      if (u.hp < u.maxHp || u.maxHp >= 50) {
        const bw = u.radius * 2.1;
        const bx = u.x - bw / 2;
        const by = u.y - u.radius - 8;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(bx, by, bw, 3.5);
        ctx.fillStyle = u.color;
        ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), 3.5);
      }

      // 玩家手动锁定 🎯 光圈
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
    ctx.fillStyle = 'rgba(7, 13, 30, 0.82)';
    ctx.fillRect(0, cy - 26, W, 52);
    ctx.strokeStyle = 'rgba(56, 232, 255, 0.65)';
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

  function drawPlayerHullChassis(ship, layout, nowSec) {
    const { ox, oy, tileSize } = layout;

    // 1. 舰首整流罩（Row 0 上方）
    ctx.save();
    ctx.fillStyle = '#0f1c38';
    ctx.strokeStyle = 'rgba(72, 200, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox + 2 * tileSize + 4, oy + 2);
    ctx.lineTo(ox + 3.2 * tileSize, oy - tileSize * 0.34);
    ctx.lineTo(ox + 4.8 * tileSize, oy - tileSize * 0.34);
    ctx.lineTo(ox + 6 * tileSize - 4, oy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. 双发主推进器喷口与动态蓝焰（Row 5 下方：cols 1-2 & 5-6）
    const thrusterCenters = [ox + 2 * tileSize, ox + 6 * tileSize];
    const nozzleY = oy + 6 * tileSize;
    const flicker = 0.8 + Math.sin(nowSec * 28) * 0.22;
    for (const tx of thrusterCenters) {
      // 喷口金属环
      ctx.fillStyle = '#1c2c4d';
      ctx.strokeStyle = 'rgba(88, 175, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(tx - tileSize * 0.45, nozzleY - 1, tileSize * 0.9, 6);
      ctx.strokeRect(tx - tileSize * 0.45, nozzleY - 1, tileSize * 0.9, 6);

      // 离子尾焰
      const flameH = tileSize * (state.warpFlash > 0 ? 0.85 : 0.42) * flicker;
      const grad = ctx.createLinearGradient(tx, nozzleY + 5, tx, nozzleY + 5 + flameH);
      grad.addColorStop(0, 'rgba(130, 240, 255, 0.95)');
      grad.addColorStop(0.5, 'rgba(56, 160, 255, 0.55)');
      grad.addColorStop(1, 'rgba(56, 160, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(tx - tileSize * 0.34, nozzleY + 5);
      ctx.lineTo(tx, nozzleY + 5 + flameH);
      ctx.lineTo(tx + tileSize * 0.34, nozzleY + 5);
      ctx.closePath();
      ctx.fill();
    }

    // 3. 整体底盘填充（消除格间缝隙，形成一体船壳感）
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
    ctx.strokeStyle = 'rgba(90, 200, 255, 0.68)';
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

    // 玩家大格子飞船：先画外层星舰装甲底盘与引擎尾焰
    if (!isEnemy && ship.hullMask) {
      drawPlayerHullChassis(ship, layout, nowSec);
    }

    // 玩家蓝盾光环总条
    if (!isEnemy && ship.maxShield > 0 && state.mode === 'battle') {
      const bw = 180;
      const bx = (W - bw) / 2;
      const by = oy - 22;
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

    // 1. 先绘制所有自动走廊格（干净的舰内甲板地板 + 船坞拖放高亮提示）
    for (const c of ship.cells.values()) {
      if (c.destroyed || c.type !== 'corridor') continue;
      const sx = ox + c.x * tileSize;
      const sy = oy + c.y * tileSize;

      // 走廊甲板底板
      ctx.fillStyle = '#0c162b';
      ctx.fillRect(sx + 0.5, sy + 0.5, tileSize - 1, tileSize - 1);

      // 细微甲板纹路与中心通道点
      ctx.strokeStyle = 'rgba(72, 128, 195, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 1, sy + 1, tileSize - 2, tileSize - 2);

      ctx.fillStyle = 'rgba(95, 155, 220, 0.18)';
      ctx.beginPath();
      ctx.arc(sx + tileSize / 2, sy + tileSize / 2, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // 船坞模式：若有待放/拖动中的功能舱，走廊格显示柔和可放槽位；相邻同系格亮起金色 n+n 并舱提示！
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
          // 其余空闲走廊保持克制的浅虚线，视觉清爽不杂乱
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 232, 255, 0.2)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(sx + 4, sy + 4, tileSize - 8, tileSize - 8);
          ctx.restore();
        }
      }
    }

    // 2. 绘制所有功能舱室与舰桥核心（n+n 并舱自动打通内部隔墙！）
    for (const c of ship.cells.values()) {
      if (c.destroyed || c.type === 'corridor') continue;
      const cfg = ROOM_TYPES[c.type];
      const group = ship.groupMap.get(c.key);
      const isMultiCore = c.type === 'core' && group && group.size >= 2;
      const isBeingDragged = dragIgnoreKey === c.key;
      const sx = ox + c.x * tileSize;
      const sy = oy + c.y * tileSize;
      const pad = 2;

      ctx.save();
      if (isBeingDragged) ctx.globalAlpha = 0.35;

      // 背景底板
      ctx.fillStyle = c.flashTimer > 0 ? '#ffffff' : c.offline ? '#1f2333' : cfg.bg;
      ctx.fillRect(sx + pad, sy + pad, tileSize - pad * 2, tileSize - pad * 2);

      // 与同组相邻格无缝打通
      for (const d of dirs) {
        const nb = ship.getCell(c.x + d.dx, c.y + d.dy);
        const sameGroup = nb && !nb.destroyed && group && ship.groupMap.get(nb.key) === group;
        if (sameGroup) {
          ctx.fillStyle = c.flashTimer > 0 ? '#ffffff' : cfg.bg;
          if (d.edge === 'r') ctx.fillRect(sx + tileSize - pad - 1, sy + pad, pad * 2 + 2, tileSize - pad * 2);
          if (d.edge === 'b') ctx.fillRect(sx + pad, sy + tileSize - pad - 1, tileSize - pad * 2, pad * 2 + 2);
        }
      }

      // 外边框（仅在非同组边绘制）
      ctx.strokeStyle = c.offline
        ? '#55607a'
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

        // 若紧邻走廊或其他功能舱，画发光气密门提示船员可通行！
        if (nb && !nb.destroyed) {
          ctx.fillStyle = nb.type === 'corridor' ? 'rgba(56, 232, 255, 0.72)' : '#38e8ff';
          if (d.edge === 'r') ctx.fillRect(sx + tileSize - pad - 2, sy + tileSize / 2 - 4, 4, 8);
          if (d.edge === 'l') ctx.fillRect(sx + pad - 2, sy + tileSize / 2 - 4, 4, 8);
          if (d.edge === 'b') ctx.fillRect(sx + tileSize / 2 - 4, sy + tileSize - pad - 2, 8, 4);
          if (d.edge === 't') ctx.fillRect(sx + tileSize / 2 - 4, sy + pad - 2, 8, 4);
        }
      }

      // 若是 2×2 大核心，图标和总血条留到 Group 层统一居中绘制，更气派！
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

      // 拖拽悬停在已有功能舱上时提示「⇄ 交换」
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

      // 火焰特效
      if (c.fire > 0) {
        ctx.fillStyle = `rgba(255, 90, 20, ${0.28 + Math.sin(nowSec * 14) * 0.14})`;
        ctx.fillRect(sx + 3, sy + 3, tileSize - 6, tileSize - 6);
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔥', sx + tileSize - 11, sy + 12);
      }

      // EMP / 空间锁提示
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

      // 敌舰 🎯 集火标记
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

    // 3. 玩家大格子飞船外装甲轮廓线
    if (!isEnemy && ship.hullMask) {
      drawHullArmorOutline(ship, layout);
    }

    // 4. 绘制每个 Group 的充能进度条、2×2 大核心全息中枢 & n+n 并舱徽章！
    for (const g of ship.groups) {
      const cfg = ROOM_TYPES[g.type];
      const cx = ox + (g.center.x + 0.5) * tileSize;
      const cy = oy + (g.center.y + 0.5) * tileSize;

      // 2×2 大舰桥核心统一全息中心 & 总血条
      if (g.type === 'core' && g.size >= 2) {
        const coreCell = g.cells[0];
        ctx.save();
        // 全息能量环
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

      // n+n 并舱闪亮徽章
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

      // 武器/维修充能条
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
      const bob = c.actionState === 'moving' ? Math.abs(Math.sin(c.bobPhase)) * 4.5 : Math.sin(nowSec * 3 + c.bobPhase) * 1.2;
      const cx = pt.x;
      const cy = pt.y - bob;

      // 选中高亮圈
      if (state.selectedCrewId === c.id || state.draggingCrew === c) {
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 15, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 萌系动物头像素风徽章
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

      // 工作中角标（超频星 / 灭火）
      if (c.actionState === 'operating' && state.mode === 'battle') {
        ctx.font = '10px sans-serif';
        ctx.fillText('✨', cx + 11, cy - 10);
      } else if (c.actionState === 'repairing') {
        ctx.font = '10px sans-serif';
        ctx.fillText('🧯', cx + 11, cy - 10);
      }

      // 实时垃圾话气泡！
      if (c.bubbleTimer > 0 && c.bubbleText) {
        drawSpeechBubble(cx, cy - 22, c.bubbleText, c.color);
      }
    }
  }

  function drawSpeechBubble(x, y, text, accentColor) {
    ctx.save();
    ctx.font = 'bold 11px sans-serif';
    const maxW = 190;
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

  function drawBulletTimeHint(nowSec) {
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
      ctx.font = 'bold 12px sans-serif';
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
  // 主帧循环 (requestAnimationFrame)
  // ============================================================
  let lastTime = performance.now();
  let uiTick = 0;

  function tick(now) {
    const rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // 拖拽船员或手动慢动作时进入 0.25x 子弹时间
    const timeScale =
      state.mode === 'battle' && (state.draggingCrew || state.manualSlowMo) ? 0.25 : 1.0;
    const dt = rawDt * timeScale;

    if (state.globalBanterCd > 0) state.globalBanterCd -= rawDt;
    if (state.shakeTimer > 0) state.shakeTimer -= rawDt;
    if (state.warpFlash > 0) state.warpFlash = Math.max(0, state.warpFlash - rawDt * 1.8);

    // 星空漂移
    const starBoost = state.warpFlash > 0 ? 14 : 1;
    for (const s of stars) {
      s.y += s.speed * rawDt * starBoost;
      if (s.y > 1) {
        s.y = 0;
        s.x = Math.random();
      }
    }

    // 船坞里也要递减船员气泡计时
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

    // 更新粒子、漂浮碎片、飘字
    for (const p of state.particles) {
      p.life -= rawDt;
      if (!p.beam && !p.ring) {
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
  // 顶栏与右侧调试按钮事件
  // ============================================================
  function restartGame() {
    commLogEl.innerHTML = '';
    state = createInitialState();
    showTitleOverlay();
  }

  btnMute.onclick = () => {
    const m = SFX.toggleMute();
    btnMute.textContent = m ? '🔇' : '🔊';
  };

  btnRestart.onclick = () => restartGame();

  btnAddScrap.onclick = () => {
    if (!state) return;
    state.scrap += 80;
    state.inventory.push('laser', 'missile');
    if (state.selectedInvIdx < 0) state.selectedInvIdx = 0;
    SFX.weld();
    updateHUD();
    if (state.mode === 'dock') renderBottomBar();
    addCommLog('🧪 调试补给', '#ffbe3b', '空投 80 废料 + 激光舱 + 导弹井，请尽情体验 n+n 并舱！');
  };

  btnSkipBoss.onclick = () => {
    if (!state) return;
    // 贴心补齐一点装备和船员，直接空降 Final Zone 体验 Boss 拆翼战！
    state.zoneIdx = 2;
    state.clues = Math.max(state.clues, 2);
    recruitNextCrew();
    recruitNextCrew();
    if (state.playerShip.getFunctionalCount() < 8) {
      const extras = [
        [1, 3, 'laser'],
        [4, 1, 'shield'],
        [2, 4, 'pd'],
        [5, 3, 'missile'],
        [6, 3, 'missile']
      ];
      for (const [x, y, t] of extras) {
        const c = state.playerShip.getCell(x, y);
        if (c && c.type === 'corridor') {
          state.playerShip.addRoom(x, y, t);
        }
      }
    }
    state.playerShip.fullRepair();
    state.zoneMap = generateZoneMap(2);
    state.currentNode = state.zoneMap.layers[3][0];
    startBattleForZone(2, true);
  };

  // 启动！
  resizeCanvas();
  restartGame();
  requestAnimationFrame(tick);
})();

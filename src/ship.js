/* ============================================================
 * 2D 模块化飞船引擎：核心区 + 自由拼接 + n+n 并舱 + BFS 寻路 + 结构断裂
 * ============================================================ */

window.ShipModel = (() => {
  const { ROOM_TYPES } = window.GAME_DATA;
  const DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];

  class ShipGrid {
    constructor(cols, rows, isEnemy = false, hullCoords = null, blueprintCoords = null) {
      this.cols = cols;
      this.rows = rows;
      this.isEnemy = isEnemy;
      this.hullMask = hullCoords ? new Set(hullCoords.map(([x, y]) => ShipGrid.key(x, y))) : null;
      this.blueprintMask = blueprintCoords
        ? new Set(blueprintCoords.map(([x, y]) => ShipGrid.key(x, y)))
        : this.hullMask
        ? new Set(this.hullMask)
        : null;
      this.cells = new Map(); // key "x,y" -> cell obj
      this.groups = [];       // Flood-fill merged room groups
      this.groupMap = new Map(); // key "x,y" -> group
      this.shield = 0;
      this.maxShield = 0;
      this.bonusShieldFlat = 0;
      this.bonusShieldPerMerge = 0;
      this.hpMult = 1.0;
      this.expandedCount = 0;
      this.coreKey = null;

      // 已解锁的船体内部格子自动初始化为走廊
      if (this.hullMask) {
        for (const [x, y] of hullCoords) {
          if (this.inBounds(x, y)) {
            this.cells.set(ShipGrid.key(x, y), this._makeCell(x, y, 'corridor'));
          }
        }
      }
    }

    static key(x, y) {
      return `${x},${y}`;
    }

    inBounds(x, y) {
      return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
    }

    inHull(x, y) {
      if (!this.inBounds(x, y)) return false;
      if (!this.hullMask) return true;
      return this.hullMask.has(ShipGrid.key(x, y));
    }

    inBlueprint(x, y) {
      if (!this.inBounds(x, y)) return false;
      if (!this.blueprintMask) return false;
      return this.blueprintMask.has(ShipGrid.key(x, y));
    }

    // 返回所有紧邻当前船体的「可扩建锁定蓝图格」（用于船坞逐格扩建船体！）
    getExpandableSlots() {
      if (!this.hullMask || !this.blueprintMask) return [];
      const seen = new Set();
      const res = [];
      for (const k of this.hullMask) {
        const [cx, cy] = k.split(',').map(Number);
        for (const [dx, dy] of DIRS) {
          const nx = cx + dx;
          const ny = cy + dy;
          const nk = ShipGrid.key(nx, ny);
          if (this.blueprintMask.has(nk) && !this.hullMask.has(nk) && !seen.has(nk)) {
            seen.add(nk);
            res.push({ x: nx, y: ny, key: nk });
          }
        }
      }
      return res;
    }

    getExpandCost() {
      return Math.min(55, 22 + this.expandedCount * 4);
    }

    unlockHullTile(x, y) {
      if (!this.hullMask || !this.blueprintMask) return false;
      const k = ShipGrid.key(x, y);
      if (!this.blueprintMask.has(k) || this.hullMask.has(k)) return false;
      // 必须紧邻已解锁船体
      const adjacent = DIRS.some(([dx, dy]) => this.hullMask.has(ShipGrid.key(x + dx, y + dy)));
      if (!adjacent) return false;
      this.hullMask.add(k);
      this.cells.set(k, this._makeCell(x, y, 'corridor'));
      this.expandedCount += 1;
      return true;
    }

    // 免费扩建 N 格（优先从离中心最近的蓝图格对称向外生长！）
    expandFreeTiles(count) {
      const unlocked = [];
      for (let i = 0; i < count; i++) {
        const slots = this.getExpandableSlots();
        if (slots.length === 0) break;
        slots.sort((a, b) => {
          const da = Math.hypot(a.x - 3.5, a.y - 2.5);
          const db = Math.hypot(b.x - 3.5, b.y - 2.5);
          return da - db;
        });
        const pick = slots[0];
        if (this.unlockHullTile(pick.x, pick.y)) {
          unlocked.push(pick);
        }
      }
      return unlocked;
    }

    getCell(x, y) {
      return this.cells.get(ShipGrid.key(x, y)) || null;
    }

    _makeCell(x, y, type, customHp = null) {
      const cfg = ROOM_TYPES[type];
      const baseHp = customHp || cfg.maxHp;
      const maxHp = type === 'corridor' ? baseHp : Math.round(baseHp * (this.isEnemy ? 1.0 : this.hpMult));
      return {
        x,
        y,
        key: ShipGrid.key(x, y),
        type,
        hp: maxHp,
        maxHp,
        fire: 0,         // 0 ~ 100 火势强度
        empTimer: 0,     // EMP 瘫痪剩余秒数
        lockTimer: 0,    // Final Zone 空间侵蚀锁舱
        offline: false,  // 与核心断连时离线
        flashTimer: 0,   // 受击闪白
        destroyed: false
      };
    }

    addRoom(x, y, type, customHp = null) {
      if (!this.inHull(x, y)) return null;
      const cfg = ROOM_TYPES[type];
      if (!cfg) return null;
      const cell = this._makeCell(x, y, type, customHp);
      this.cells.set(cell.key, cell);
      if (type === 'core' && !this.coreKey) {
        this.coreKey = cell.key;
      }
      this.recomputeGroups();
      return cell;
    }

    removeRoom(x, y) {
      const k = ShipGrid.key(x, y);
      const cell = this.cells.get(k);
      if (!cell || cell.type === 'core' || cell.type === 'corridor') return false;
      if (this.hullMask) {
        // 大格子船体：拆走功能舱后自动恢复为内部走廊
        this.cells.set(k, this._makeCell(x, y, 'corridor'));
      } else {
        this.cells.delete(k);
      }
      this.recomputeGroups();
      return true;
    }

    moveOrSwapRoom(x1, y1, x2, y2) {
      if (!this.hullMask) return false;
      if (x1 === x2 && y1 === y2) return false;
      if (!this.inHull(x1, y1) || !this.inHull(x2, y2)) return false;
      const c1 = this.getCell(x1, y1);
      const c2 = this.getCell(x2, y2);
      if (!c1 || !c2) return false;
      if (c1.type === 'core' || c1.type === 'corridor' || c2.type === 'core') return false;

      const k1 = ShipGrid.key(x1, y1);
      const k2 = ShipGrid.key(x2, y2);
      c1.x = x2;
      c1.y = y2;
      c1.key = k2;
      c2.x = x1;
      c2.y = y1;
      c2.key = k1;
      this.cells.set(k2, c1);
      this.cells.set(k1, c2);
      this.recomputeGroups();
      return true;
    }

    getCoreCells() {
      const arr = [];
      for (const c of this.cells.values()) {
        if (c.type === 'core') arr.push(c);
      }
      return arr;
    }

    syncCoreHp(newHp, flashTimer = null) {
      const coreCells = this.getCoreCells();
      const clamped = Math.max(0, newHp);
      for (const cc of coreCells) {
        cc.hp = Math.min(cc.maxHp, clamped);
        if (flashTimer !== null) cc.flashTimer = Math.max(cc.flashTimer, flashTimer);
        if (cc.hp <= 0) {
          cc.hp = 0;
          cc.destroyed = true;
          cc.fire = 0;
        }
      }
    }

    // 返回存活的功能舱室与核心（不含普通走廊，用于武器索敌/维修/事件目标）
    getAliveCells(includeCorridor = false) {
      const arr = [];
      for (const c of this.cells.values()) {
        if (!c.destroyed && (includeCorridor || c.type !== 'corridor')) {
          arr.push(c);
        }
      }
      return arr;
    }

    getFunctionalCount() {
      let count = 0;
      for (const c of this.cells.values()) {
        if (!c.destroyed && c.type !== 'corridor' && c.type !== 'core') count++;
      }
      return count;
    }

    getCore() {
      return this.coreKey ? this.cells.get(this.coreKey) : null;
    }

    // Flood Fill：相邻同类型可并舱模块自动打通为 n+n 大型复合舱室！
    recomputeGroups() {
      const visited = new Set();
      const oldCharges = new Map();
      for (const g of this.groups) {
        for (const c of g.cells) {
          oldCharges.set(c.key, g.charge || 0);
        }
      }

      this.groups = [];
      this.groupMap.clear();
      let gid = 1;

      for (const cell of this.cells.values()) {
        if (cell.destroyed || cell.type === 'corridor' || visited.has(cell.key)) continue;
        const cfg = ROOM_TYPES[cell.type];
        const groupCells = [];
        const queue = [cell];
        visited.add(cell.key);

        while (queue.length > 0) {
          const cur = queue.shift();
          groupCells.push(cur);

          if (cfg.mergeable) {
            for (const [dx, dy] of DIRS) {
              const nb = this.getCell(cur.x + dx, cur.y + dy);
              if (
                nb &&
                !nb.destroyed &&
                !visited.has(nb.key) &&
                nb.type === cell.type
              ) {
                visited.add(nb.key);
                queue.push(nb);
              }
            }
          }
        }

        // 继承已有充能进度，避免战中刷新丢失进度
        let maxOldCharge = 0;
        for (const gc of groupCells) {
          const oc = oldCharges.get(gc.key) || 0;
          if (oc > maxOldCharge) maxOldCharge = oc;
        }

        const group = {
          id: `g${gid++}`,
          type: cell.type,
          cells: groupCells,
          size: groupCells.length, // n+n 规模
          charge: maxOldCharge,
          mannedBy: [],
          center: {
            x: groupCells.reduce((s, c) => s + c.x, 0) / groupCells.length,
            y: groupCells.reduce((s, c) => s + c.y, 0) / groupCells.length
          }
        };

        this.groups.push(group);
        for (const gc of groupCells) {
          this.groupMap.set(gc.key, group);
        }
      }

      // 更新护盾上限
      this.recomputeMaxShield();
    }

    recomputeMaxShield() {
      let total = 0;
      let mergedCount = 0;
      for (const g of this.groups) {
        if (g.type !== 'core' && g.size >= 2) {
          mergedCount++;
        }
        if (g.type === 'shield') {
          const activeCount = g.cells.filter((c) => !c.destroyed && !c.offline).length;
          if (activeCount > 0) {
            // n+n 并舱护盾有额外协同加成！
            const mult = activeCount === 1 ? 1 : activeCount === 2 ? 2.3 : activeCount * 1.25;
            total += Math.round(ROOM_TYPES.shield.shieldCap * mult);
          }
        }
      }
      if (this.bonusShieldPerMerge > 0) {
        total += mergedCount * this.bonusShieldPerMerge;
      }
      if (this.bonusShieldFlat > 0) {
        total += this.bonusShieldFlat;
      }
      this.maxShield = total;
      if (this.shield > this.maxShield) this.shield = this.maxShield;
    }

    // 检查某格在船坞中是否允许拆移
    canRemoveCell(x, y) {
      const k = ShipGrid.key(x, y);
      const cell = this.cells.get(k);
      if (!cell || cell.type === 'core' || cell.type === 'corridor') return false;
      // 大格子船体有自动走廊保底连通，任意功能舱都可随时自由拆移！
      if (this.hullMask) return true;

      const core = this.getCore();
      if (!core) return false;

      const visited = new Set([core.key]);
      const queue = [core];
      while (queue.length > 0) {
        const cur = queue.shift();
        for (const [dx, dy] of DIRS) {
          const nk = ShipGrid.key(cur.x + dx, cur.y + dy);
          if (nk === k || visited.has(nk)) continue;
          const nb = this.cells.get(nk);
          if (nb && !nb.destroyed) {
            visited.add(nk);
            queue.push(nb);
          }
        }
      }

      let expectedAlive = 0;
      for (const c of this.cells.values()) {
        if (!c.destroyed && c.key !== k) expectedAlive++;
      }
      return visited.size === expectedAlive;
    }

    // 获取所有可部署模块的位置（大格子船体下为所有空闲走廊格）
    getDockableSlots() {
      if (this.hullMask) {
        const res = [];
        for (const c of this.cells.values()) {
          if (!c.destroyed && c.type === 'corridor') {
            res.push({ x: c.x, y: c.y });
          }
        }
        return res;
      }

      const set = new Set();
      const res = [];
      for (const c of this.cells.values()) {
        if (c.destroyed) continue;
        for (const [dx, dy] of DIRS) {
          const nx = c.x + dx;
          const ny = c.y + dy;
          const nk = ShipGrid.key(nx, ny);
          if (this.inBounds(nx, ny) && !this.cells.has(nk) && !set.has(nk)) {
            set.add(nk);
            res.push({ x: nx, y: ny });
          }
        }
      }
      return res;
    }

    // 判断放置 (x,y) 是否会触发 n+n 同系并舱（支持拖拽移动时忽略源格 ignoreKey）
    wouldMergeAt(x, y, type, ignoreKey = null) {
      const cfg = ROOM_TYPES[type];
      if (!cfg || !cfg.mergeable || type === 'core') return false;
      for (const [dx, dy] of DIRS) {
        const nb = this.getCell(x + dx, y + dy);
        if (nb && !nb.destroyed && nb.key !== ignoreKey && nb.type === type) {
          return true;
        }
      }
      return false;
    }

    // BFS 检测与核心断连的舱室（敌舰直接结构断裂解体！己方标记为 offline 离线）
    checkConnectivity() {
      const core = this.getCore();
      if (!core || core.destroyed) return [];

      const reachable = new Set([core.key]);
      const queue = [core];
      while (queue.length > 0) {
        const cur = queue.shift();
        for (const [dx, dy] of DIRS) {
          const nb = this.getCell(cur.x + dx, cur.y + dy);
          if (nb && !nb.destroyed && !reachable.has(nb.key)) {
            reachable.add(nb.key);
            queue.push(nb);
          }
        }
      }

      const severed = [];
      for (const c of this.cells.values()) {
        if (!c.destroyed && !reachable.has(c.key)) {
          if (this.isEnemy) {
            c.destroyed = true;
            c.hp = 0;
            severed.push(c);
          } else {
            c.offline = true;
          }
        } else if (!c.destroyed) {
          c.offline = false;
        }
      }

      this.recomputeGroups();
      return severed;
    }

    // BFS 船员舱内最短寻路
    findPath(sx, sy, tx, ty) {
      const startKey = ShipGrid.key(sx, sy);
      const targetKey = ShipGrid.key(tx, ty);
      if (startKey === targetKey) return [{ x: sx, y: sy }];
      const startCell = this.cells.get(startKey);
      const targetCell = this.cells.get(targetKey);
      if (!startCell || !targetCell || targetCell.destroyed) return null;

      const queue = [[sx, sy]];
      const parent = new Map();
      parent.set(startKey, null);

      while (queue.length > 0) {
        const [cx, cy] = queue.shift();
        const ck = ShipGrid.key(cx, cy);
        if (ck === targetKey) {
          const path = [];
          let curK = targetKey;
          while (curK) {
            const [px, py] = curK.split(',').map(Number);
            path.push({ x: px, y: py });
            curK = parent.get(curK);
          }
          return path.reverse();
        }
        for (const [dx, dy] of DIRS) {
          const nx = cx + dx;
          const ny = cy + dy;
          const nk = ShipGrid.key(nx, ny);
          if (parent.has(nk)) continue;
          const nb = this.cells.get(nk);
          if (nb && !nb.destroyed) {
            parent.set(nk, ck);
            queue.push([nx, ny]);
          }
        }
      }
      return null;
    }

    restoreAfterBattle() {
      for (const c of this.cells.values()) {
        c.fire = 0;
        c.empTimer = 0;
        c.lockTimer = 0;
        c.offline = false;
        if (c.destroyed) {
          // 战后紧急打捞修复至 35% 耐久，不直接永久没收玩家辛辛苦苦焊的舱室
          c.destroyed = false;
          c.hp = Math.round(c.maxHp * 0.35);
        }
      }
      this.recomputeGroups();
      this.shield = this.maxShield;
    }

    fullRepair() {
      for (const c of this.cells.values()) {
        c.destroyed = false;
        c.fire = 0;
        c.empTimer = 0;
        c.lockTimer = 0;
        c.offline = false;
        c.hp = c.maxHp;
      }
      this.recomputeGroups();
      this.shield = this.maxShield;
    }
  }

  return { ShipGrid, DIRS };
})();

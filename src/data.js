/* ============================================================
 * 《星轨回响：母星远征号》v0.6 精炼高压版数据配置
 * 3 艘差异化初始小船 + 逐格船体扩建 + 8 类零重叠核心舱室 + 6 枚流派芯片
 * 8 名个性船员（上限 4 人精锐小队）+ 高压蓄力红线打断 + 4 大特色星域
 * ============================================================ */

window.GAME_DATA = (() => {
  // 8×6 完整星舰最大蓝图（共 38 格，开局仅开放 13~14 格，其余为可逐格扩建的锁定蓝图位）
  const FULL_HULL_COORDS = [
    [2, 0], [3, 0], [4, 0], [5, 0],
    [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1],
    [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2],
    [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3],
    [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4],
    [1, 5], [2, 5], [5, 5], [6, 5]
  ];

  // 3 艘开局三选一特色小船（各具专属轮廓、定位、初始舱室与永久被动）
  const STARTER_SHIPS = {
    hive: {
      id: 'hive',
      name: '蜂后号 · 蜂群母艇',
      short: '蜂后号',
      icon: '🐝',
      color: '#ffd166',
      tagline: '14格宽翼小艇 · 太空蜂群 + 拾荒压制流',
      passiveTitle: '舰体特性：母巢协频',
      passiveDesc: '太空无人机上限 +1，无人机冷却 -12%，小弟攻速更高。',
      hullCoords: [
        [2, 1], [3, 1], [4, 1], [5, 1],
        [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2],
        [2, 3], [3, 3], [4, 3], [5, 3]
      ],
      rooms: [
        { x: 2, y: 2, type: 'drone_bay' },
        { x: 5, y: 2, type: 'laser' }
      ],
      crew: [
        { id: 'shiba', x: 2, y: 2 },
        { id: 'raccoon', x: 5, y: 2 }
      ],
      inventory: ['drone_bay']
    },
    blade: {
      id: 'blade',
      name: '尖刀号 · 突击巡洋',
      short: '尖刀号',
      icon: '⚡',
      color: '#38e8ff',
      tagline: '13格狭长突击艇 · 高频暴击打断流',
      passiveTitle: '舰体特性：突击超频',
      passiveDesc: '全船武器充能 +15%，暴击伤害额外 +20%，极擅打断红线死光。',
      hullCoords: [
        [3, 0], [4, 0],
        [2, 1], [3, 1], [4, 1], [5, 1],
        [2, 2], [3, 2], [4, 2], [5, 2],
        [3, 3], [4, 3],
        [3, 4]
      ],
      rooms: [
        { x: 3, y: 1, type: 'laser' },
        { x: 4, y: 1, type: 'reactor' },
        { x: 3, y: 4, type: 'maglev' }
      ],
      crew: [
        { id: 'cat', x: 3, y: 1 },
        { id: 'owl', x: 4, y: 1 }
      ],
      inventory: ['laser']
    },
    bastion: {
      id: 'bastion',
      name: '铁壁号 · 重装堡垒',
      short: '铁壁号',
      icon: '🛡️',
      color: '#639bff',
      tagline: '14格敦实重巡 · 护盾抗线 + 工蜂续航流',
      passiveTitle: '舰体特性：重甲船壳',
      passiveDesc: '舰桥核心与所有舱室最大耐久 +25%，正面硬吃死光底气十足。',
      hullCoords: [
        [2, 1], [3, 1], [4, 1], [5, 1],
        [2, 2], [3, 2], [4, 2], [5, 2],
        [2, 3], [3, 3], [4, 3], [5, 3],
        [3, 4], [4, 4]
      ],
      rooms: [
        { x: 3, y: 1, type: 'shield' },
        { x: 2, y: 2, type: 'missile' },
        { x: 5, y: 2, type: 'bot_bay' }
      ],
      crew: [
        { id: 'bot', x: 3, y: 1 },
        { id: 'raccoon', x: 5, y: 2 }
      ],
      inventory: ['shield']
    }
  };

  // 8 类零重叠核心功能舱（+ 走廊 + 2×2 核心）
  const ROOM_TYPES = {
    corridor: {
      id: 'corridor',
      name: '舰内走廊',
      short: '走廊',
      icon: '',
      color: '#2b4368',
      bg: '#0c162b',
      maxHp: 999,
      cost: 0,
      mergeable: false,
      isCorridor: true,
      desc: '已扩建船体内部的自动通行走廊，可自由拖入功能舱。'
    },
    core: {
      id: 'core',
      name: '舰桥核心',
      short: '核心',
      icon: '💠',
      color: '#2dd4ff',
      bg: '#103552',
      maxHp: 210,
      cost: 0,
      mergeable: true,
      desc: '飞船 2×2 中央舰桥中枢，血量归零即战败！'
    },
    laser: {
      id: 'laser',
      name: '脉冲激光舱',
      short: '激光',
      icon: '⚡',
      tag: '破盾打断',
      category: 'weapon',
      color: '#38e8ff',
      bg: '#102e4a',
      maxHp: 75,
      cost: 32,
      cooldown: 1.9,
      damage: 15,
      shieldMult: 2.0,
      mergeable: true,
      desc: '高频扫射且双倍破盾，点射打断敌方红线蓄力首选！n+n并舱升级多联发！'
    },
    missile: {
      id: 'missile',
      name: '追踪导弹井',
      short: '导弹',
      icon: '🚀',
      tag: 'AOE爆破',
      category: 'weapon',
      color: '#ff7847',
      bg: '#42201b',
      maxHp: 72,
      cost: 38,
      cooldown: 3.1,
      damage: 28,
      fireChance: 0.5,
      mergeable: true,
      desc: '无视护盾追踪爆破，引发大范围冲击波与灼烧！n+n并舱化身蜂巢齐射！'
    },
    tesla: {
      id: 'tesla',
      name: '特斯拉电弧塔',
      short: '电弧',
      icon: '🌩️',
      tag: '连锁清群',
      category: 'weapon',
      color: '#c084fc',
      bg: '#2c164a',
      maxHp: 74,
      cost: 40,
      cooldown: 2.35,
      damage: 15,
      chains: 4,
      mergeable: true,
      desc: '高压闪电在敌群间弹跳 4→7→10 次并麻痹减速，应对蜂群与俯冲自爆蜂神技！'
    },
    drone_bay: {
      id: 'drone_bay',
      name: '蜂群无人机坞',
      short: '蜂巢',
      icon: '🐝',
      tag: '太空小弟',
      category: 'swarm',
      color: '#ffd166',
      bg: '#3f310f',
      maxHp: 82,
      cost: 38,
      cooldown: 3.1,
      droneCap: 3,
      mergeable: true,
      desc: '放出攻击蜂(扫射)/护卫蜂(防空拦截敌弹与自爆蜂)/拾荒蜂(吸废料)！n+n并舱解锁自爆突击蜂！'
    },
    bot_bay: {
      id: 'bot_bay',
      name: '舰内工蜂站',
      short: '工蜂站',
      icon: '🤖',
      tag: '舰内打工',
      category: 'swarm',
      color: '#5eead4',
      bg: '#10383a',
      maxHp: 84,
      cost: 34,
      cooldown: 3.4,
      botCap: 2,
      mergeable: true,
      desc: '在走廊放出搬电充能仔(给大炮瞬充+30%)、修船灭火仔与安保清虫仔满船干活！'
    },
    shield: {
      id: 'shield',
      name: '护盾发生器',
      short: '护盾',
      icon: '🛡️',
      tag: '扛死光',
      category: 'support',
      color: '#639bff',
      bg: '#172b59',
      maxHp: 86,
      cost: 35,
      shieldCap: 40,
      regen: 6.2,
      mergeable: true,
      desc: '提供全船蓝盾。硬抗敌方红线蓄力死光必备，船员进驻极速回盾，n+n并舱扩容穹顶！'
    },
    reactor: {
      id: 'reactor',
      name: '聚变能源舱',
      short: '能源',
      icon: '⚙️',
      tag: '全船提速',
      category: 'support',
      color: '#ffbe3b',
      bg: '#423310',
      maxHp: 76,
      cost: 34,
      haste: 0.16,
      mergeable: true,
      desc: '全船武器与蜂巢充能加速 +16%/格！船员进驻额外注入 +32% 过载电力。'
    },
    maglev: {
      id: 'maglev',
      name: '磁浮走廊',
      short: '滑轨',
      icon: '🚄',
      tag: '高速通道',
      category: 'support',
      color: '#b794ff',
      bg: '#2a1d4f',
      maxHp: 95,
      cost: 18,
      mergeable: false,
      desc: '船员与舰内打工小弟经过移速 +130%，打造核心到前线炮台的黄金高速路！'
    }
  };

  // 8 名个性船员（单局精锐小队上限 4 人，招募时二选一精挑细选！）
  const CREW_TEMPLATES = {
    cat: {
      id: 'cat',
      name: '阿橘',
      role: '暴躁炮手猫',
      emoji: '🐱',
      color: '#ff9b42',
      speed: 2.0,
      repairMult: 1.0,
      weaponMult: 1.4,
      shieldMult: 1.0,
      combatPower: 16,
      fireImmune: false,
      perkTag: '炮舱+40%射速/28%连射',
      desc: '进武器舱射速暴涨且概率追加一发暴击弹，最讨厌被拉去灭火。'
    },
    raccoon: {
      id: 'raccoon',
      name: '废废',
      role: '抠门浣熊技师',
      emoji: '🦝',
      color: '#9db4c9',
      speed: 2.3,
      repairMult: 2.2,
      weaponMult: 1.0,
      shieldMult: 1.05,
      combatPower: 13,
      fireImmune: false,
      perkTag: '2.2x速修 + 30%双倍废料',
      desc: '灭火修舱速度翻倍！在船上时击落敌机有 30% 概率翻倍搜刮废料（扩建船体利器）。'
    },
    shiba: {
      id: 'shiba',
      name: '柴老板',
      role: '蜂群驯兽柴',
      emoji: '🐶',
      color: '#ffd166',
      speed: 2.25,
      repairMult: 1.1,
      weaponMult: 1.2,
      shieldMult: 1.0,
      combatPower: 16,
      fireImmune: false,
      perkTag: '无人机上限+2 & 攻速+45%',
      desc: '全船太空蜂群上限 +2，驻守蜂巢时无人机进入狂暴攻速！'
    },
    fox: {
      id: 'fox',
      name: '莉莉丝',
      role: '毒舌领航狐',
      emoji: '🦊',
      color: '#ff667a',
      speed: 3.0,
      repairMult: 1.15,
      weaponMult: 1.08,
      shieldMult: 1.55,
      combatPower: 13,
      fireImmune: false,
      perkTag: '3.0x跑酷 + 定时回盾脉冲',
      desc: '全船最快跑酷手！驻守护盾/能源舱时定期释放 +12 护盾脉冲。'
    },
    bot: {
      id: 'bot',
      name: '铁盒',
      role: '冷幽默防暴机',
      emoji: '🤖',
      color: '#63e2ff',
      speed: 1.75,
      repairMult: 1.45,
      weaponMult: 1.12,
      shieldMult: 1.0,
      combatPower: 34,
      fireImmune: true,
      perkTag: '防火 + 驻守舱免伤40%',
      desc: '免疫火焰灼伤！秒杀登舰虫王者，所在舱室承受伤害降低 40%（硬接红线死光神器）。'
    },
    octopus: {
      id: 'octopus',
      name: '墨博士',
      role: '八爪并行学家',
      emoji: '🐙',
      color: '#d8a6ff',
      speed: 1.85,
      repairMult: 1.35,
      weaponMult: 1.18,
      shieldMult: 1.2,
      combatPower: 14,
      fireImmune: false,
      perkTag: '八爪同时超频周围4舱！',
      desc: '紧凑小船最强核心！站中间用八条触手同时给上下左右 4 个舱室辅助超频！'
    },
    hamster: {
      id: 'hamster',
      name: '仓鼠球',
      role: '滚轮发电鼠',
      emoji: '🐹',
      color: '#fbbf24',
      speed: 2.95,
      repairMult: 1.1,
      weaponMult: 1.05,
      shieldMult: 1.1,
      combatPower: 10,
      fireImmune: false,
      perkTag: '走廊奔跑发电+狂充过载',
      desc: '在走廊跑动时自动用滚轮给全船加速并猛涨过载槽，配磁浮滑轨爽飞！'
    },
    owl: {
      id: 'owl',
      name: '夜枭',
      role: '冷面狙击鸮',
      emoji: '🦉',
      color: '#7dd3fc',
      speed: 2.1,
      repairMult: 1.0,
      weaponMult: 1.32,
      shieldMult: 1.05,
      combatPower: 15,
      fireImmune: false,
      perkTag: '35%致命暴击(2x打断)',
      desc: '驻守武器舱赋予 35% 双倍暴击率，专点敌方蓄力红线炮艇与旗舰连接舱！'
    }
  };

  // 6 枚高辨识度流派芯片（少而精，每枚都显著改变构筑手感！）
  const RELICS = {
    hive_queen: {
      id: 'hive_queen',
      name: '蜂后超载协议',
      icon: '👑',
      color: '#ffd166',
      desc: '太空无人机与舰内工蜂上限各 +2，小弟移速与攻速 +25%！'
    },
    vacuum_magnet: {
      id: 'vacuum_magnet',
      name: '全屏真空拾荒器',
      icon: '🧲',
      color: '#38e8ff',
      desc: '废料晶体自动高速吸回飞船，且废料收益 +35%（极速扩建大船）！'
    },
    arc_capacitor: {
      id: 'arc_capacitor',
      name: '超导连锁电容',
      icon: '🌩️',
      color: '#c084fc',
      desc: '特斯拉电弧额外弹跳 +3 次，所有激光获得 +25% 暴击率！'
    },
    cluster_warhead: {
      id: 'cluster_warhead',
      name: '集束子母弹头',
      icon: '💥',
      color: '#ff7847',
      desc: '导弹爆炸范围 +40%，命中后分裂 2 枚小型追踪弹并提高打断力！'
    },
    prism_reflector: {
      id: 'prism_reflector',
      name: '棱镜反伤护盾',
      icon: '🔮',
      color: '#639bff',
      desc: '我方护盾受击时自动反击一道 24 伤跟踪激光，并额外获得 +20 护盾上限！'
    },
    caffeine_dispenser: {
      id: 'caffeine_dispenser',
      name: '太空浓缩咖啡机',
      icon: '☕',
      color: '#fbbf24',
      desc: '全船船员与舰内打工小弟移速 +40%，灭火修船效率额外 +25%！'
    }
  };

  // 活人味垃圾话与群口相声对话库
  const BANTER = {
    launch: [
      { who: 'cat', text: '小破船看着紧凑，但跑起来省走廊！先拿第一战的废料把两翼焊出来！' },
      { who: 'shiba', text: '汪！蜂群甲板就绪！虽然地方小了点，但放出去的小弟可一点不少！' },
      { who: 'raccoon', text: '别嫌船小！每一块扩建甲板都要真金白银的废料，咱们得精打细算！' }
    ],
    expandHull: {
      raccoon: [
        '咔嚓！又多焊出一格甲板！咱们的小破船越来越有旗舰范儿了！',
        '这笔废料花得值！空间一大，马上就能摆 n+n 大并舱了！'
      ],
      cat: ['不错不错，地方大了就能给我再并一门大炮！'],
      shiba: ['扩建成功！又多出一块走廊，小弟们起飞空间更宽敞了！'],
      fox: ['终于不用在过道里侧着身子挤过去了。'],
      bot: ['船体扩建完成。内部宜居指数上升 14%。'],
      octopus: ['太好了！给我留个四周都能贴满功能舱的黄金中心位！'],
      hamster: ['新地板！！又多了一格能跑酷发电的赛道！'],
      owl: ['视野拓宽，布局余地增加。']
    },
    chargeWarn: {
      fox: ['警报！对面拉红线蓄力死光了！快点击它 🎯 集火打断！'],
      cat: ['那家伙敢拿红线瞄咱？！全炮门转火轰碎它！'],
      owl: ['检测到高能蓄力。立刻集火锁定目标，3 秒内破招！'],
      bot: ['高危红线预警：若未及时打断，护盾与装甲将承受毁灭性打击。'],
      raccoon: ['别让那道死光打出来！修一次要倾家荡产的！快集火它！'],
      shiba: ['小弟们别管杂兵了，快咬死那个冒红光的家伙！']
    },
    interrupt: {
      cat: ['哈哈哈哈！蓄了半天直接给你一炮打哑火！憋死你！'],
      owl: ['蓄力中断。干脆利落。'],
      fox: ['漂亮的破招打断，顺便白嫖了一波过载能量。'],
      bot: ['敌方高能主炮强制下线。已向对方发送嘲讽信号。'],
      shiba: ['好样的！小弟们把它的蓄力管咬断啦！']
    },
    merge: {
      cat: ['漂亮！隔墙一拆，这 n+n 大并舱口径看着就霸气！'],
      raccoon: ['两间房打通省出一个船员位，性价比直接拉满！'],
      shiba: ['大号蜂巢搭好了！解锁自爆突击蜂，冲啊！！'],
      fox: ['紧凑空间里的神级并舱，动线舒服多了。'],
      bot: ['检测到违章扩建。评估结果：火力显著上升，批准通过。'],
      octopus: ['妙极了！大并舱刚好够我八条触手同时按发射键！'],
      hamster: ['哇好宽敞！里面能不能塞个跑步机？！'],
      owl: ['口径倍增，猎物存活概率归零。']
    },
    weld: {
      raccoon: ['新舱室装上了！剩下的空格自动是走廊，寸土寸金啊！'],
      cat: ['给力！多堆同类炮打并舱，别装一堆杂牌货！'],
      shiba: ['新模块入列！小船塞得满满当当超有安全感！'],
      fox: ['空间算计得不错，这布局看着顺眼多了。'],
      bot: ['船体拓扑更新完成。'],
      octopus: ['放我旁边舰长，我拿触手顺手帮你超频！'],
      hamster: ['新舱上线！冲冲冲！'],
      owl: ['射界已校准。']
    },
    droneLaunch: {
      shiba: ['小弟们出动！攻击蜂咬人，护卫蜂挡导弹，拾荒蜂捡废料！'],
      cat: ['柴老板让你那群护卫蜂挡好自爆蜂，别让它们贴我脸！'],
      raccoon: ['拾荒蜂真乖！一颗废料都不落全叼回来给我扩建船体！'],
      bot: ['蜂群编队已释放。']
    },
    minionBusy: {
      raccoon: ['工蜂小弟全员上岗！搬电仔快给大炮塞电池，修船仔顶住！'],
      bot: ['迷你工蜂加班效率 140%，建议继续压榨。'],
      hamster: ['工蜂小弟们跟我赛跑啊！'],
      fox: ['有工蜂在走廊救火搬电，总算不用全员疲于奔命了。']
    },
    teslaZap: {
      octopus: ['高压电弧连锁麻痹！俯冲自爆蜂一电一个准！'],
      cat: ['滋啦滋啦的，整片机群一秒全变烤铁皮！'],
      bot: ['高压电磁弧释放完毕。']
    },
    relicGet: {
      raccoon: ['发财了！这枚核心芯片一装，咱流派直接成型！'],
      octopus: ['珍贵的架构芯片！流派质变就在今朝！'],
      fox: ['总算拿到决定胜负的关键芯片了。'],
      shiba: ['快插上！让我的小弟们直接起飞！']
    },
    longRun: {
      raccoon: ['走廊有点绕，下个空间站装条磁浮滑轨吧！'],
      cat: ['跑得我猫毛都炸了！'],
      hamster: ['太棒了！跑越远我发电越猛！']
    },
    dragOffGun: {
      cat: ['我是炮手！拿灭火器算加班费不？！'],
      owl: ['……让狙击手去救火，真有创意。']
    },
    fire: {
      cat: ['着火了！再不扑灭炮台射速要掉光了！'],
      raccoon: ['快灭火！别烧我花废料辛辛苦苦装的舱室！'],
      fox: ['提醒一下，船里快成桑拿房了。'],
      bot: ['舱室起火。碳基同事请远离，本机无所畏惧。']
    },
    shieldBreak: {
      fox: ['护盾碎了！下一发蓄力死光要是硬吃就真要出大事了！'],
      cat: ['盾没了！快集火打爆对面！'],
      raccoon: ['装甲板在哀嚎啊！快派人进护盾舱回盾！'],
      bot: ['护盾归零。危险等级：极高。']
    },
    enemyWingBreak: {
      raccoon: ['喔！！对面外翼直接断了！拆迁办满分！'],
      cat: ['一炮截肢！看它拿什么蓄力大招！'],
      fox: ['结构切断成功，敌舰火力直接腰斩！'],
      owl: ['精准切断承力点。优雅。']
    },
    boarder: {
      bot: ['机械虫登舰并瘫痪了舱室！请立刻派我过去物理退票！'],
      cat: ['大铁蟑螂把我的炮台卡死了！！快弄死它！'],
      raccoon: ['舱室被虫子咬瘫痪了！谁离得近快去拍死它！']
    },
    emp: {
      fox: ['EMP 短路了！派船员或工蜂踩进去立刻重启！'],
      raccoon: ['老祖宗拍机器大法该上场了！']
    },
    solarFlare: {
      fox: ['日冕耀斑来袭！两处舱室同时起火，准备切慢动作救火！'],
      cat: ['热死喵了！快叫灭火工蜂和铁盒顶住！'],
      bot: ['高能耀斑命中。本机散热正常。']
    },
    swarmWave: {
      cat: ['敌群压力上来了！优先点杀红线蓄力炮艇和自爆蜂！'],
      shiba: ['比人多？放蜂群跟它们对冲！！'],
      fox: ['别发呆舰长，这一波火力可不弱，随时准备切 0.25x 子弹时间调人！']
    },
    kamikazeWarn: {
      raccoon: ['自爆蜂冲过来了！撞上就是一团大火，快集火或让护卫蜂拦住！'],
      cat: ['想撞我大炮？先过我枪口！'],
      shiba: ['护卫蜂顶上去拦住它！']
    },
    skits: [
      [
        { who: 'cat', text: '废废，咱船刚开始这么小，你是不是把扩建经费贪污了？' },
        { who: 'raccoon', text: '胡说！母星造船厂预算紧，打赢几仗赚废料咱亲手焊成超级无畏舰！' }
      ],
      [
        { who: 'shiba', text: '我给护卫蜂取名叫大黄，专门咬对面飞过来的导弹和自爆蜂！' },
        { who: 'fox', text: '挺好，只要它别在死光蓄力时去追陨石就行。' }
      ],
      [
        { who: 'hamster', text: '呼哧呼哧……舰长！多装两条磁浮滑轨，我能把过载槽跑爆！' },
        { who: 'bot', text: '经检测，你刚才发出的电力刚好够激光多闪一下。继续努力。' }
      ],
      [
        { who: 'octopus', text: '船小反而是我的主场！站核心边上，八条触手刚好够到全船一半的舱室！' },
        { who: 'owl', text: '手多不如打断蓄力准。一炮破招，胜过千言万语。' }
      ],
      [
        { who: 'bot', text: '提醒全员：面对红色蓄力死光时，祈祷的减伤系数为 0%，建议直接点击目标集火。' },
        { who: 'cat', text: '闭嘴铁盒，干活去！' }
      ]
    ],
    zone2: [
      { who: 'fox', text: '跃迁至【Zone 2 · 霓虹自律星云】！星门顺手解锁了 3 格新船体扩建位！' },
      { who: 'raccoon', text: '注意这里的 EMP 闪电和重装蓄力炮艇，节奏要明显变快了！' }
    ],
    zone3: [
      { who: 'fox', text: '警报！闯入【Zone 3 · 炽焰恒星日冕】！恒星耀斑会同时引燃多处船舱！' },
      { who: 'bot', text: '高温高压区。建议备好护盾、工蜂站与足够扩建的并舱火力。' }
    ],
    zone4: [
      { who: 'fox', text: '抵达终点——【Final Zone · 静默之眼】。这艘从小艇焊成巨舰的船，终于站到了奇点面前。' },
      { who: 'cat', text: '全员最高戒备！准备拆掉「归零架构师」！' }
    ],
    bossIntro: [
      { who: 'bot', text: '最高危警报：【归零架构师阵列】已锁定本舰！它的主脑与双翼会周期性蓄力毁灭红光！' },
      { who: 'fox', text: '优先 🎯 集火打断它的蓄力舱，并炸断左右咽喉连接舱让外翼直接解体！' }
    ],
    victory: [
      { who: 'cat', text: '拆光了！！从小破艇一路打爆归零架构师，母星太阳保住了！' },
      { who: 'shiba', text: '全体蜂群小弟凯旋！旺财来福加餐！！' },
      { who: 'fox', text: '干得漂亮舰长……这次确实配得上十年带薪年假。' }
    ]
  };

  // 4 大特色星域
  const ZONES = [
    {
      id: 0,
      name: '远征残骸带',
      badge: '☄️ Zone 1 · 远征残骸带',
      bgTop: '#081530',
      bgBot: '#040814',
      nebulaColor: 'rgba(56, 155, 255, 0.16)',
      accent: '#38e8ff',
      theme: 'debris',
      hazard: 'meteor',
      hazardDesc: '成对碎星陨石雨袭来（护卫蜂或集火击碎掉废料）',
      subtitle: '前代远征舰队的金属坟场，趁现在多赚废料扩建船体、凑出第一组 n+n 并舱！'
    },
    {
      id: 1,
      name: '霓虹自律星云',
      badge: '⚡ Zone 2 · 霓虹自律星云',
      bgTop: '#210b3e',
      bgBot: '#070618',
      nebulaColor: 'rgba(204, 62, 255, 0.22)',
      accent: '#d8a6ff',
      theme: 'nebula',
      hazard: 'emp',
      hazardDesc: '高能 EMP 瘫痪无人舱室 + 蓄力红线炮艇成群出没',
      subtitle: '紫色极光笼罩的古老自动化防线，必须频繁集火打断敌方蓄力红光！'
    },
    {
      id: 2,
      name: '炽焰恒星日冕',
      badge: '🔥 Zone 3 · 炽焰恒星日冕',
      bgTop: '#36110a',
      bgBot: '#0d0508',
      nebulaColor: 'rgba(255, 110, 45, 0.22)',
      accent: '#ff8a47',
      theme: 'solar',
      hazard: 'flare',
      hazardDesc: '恒星耀斑周期性引燃 2 处舱室（工蜂与铁盒主场！）',
      subtitle: '垂死恒星外层的炽热火海，高烈度火攻与重型无畏旗舰正在等你。'
    },
    {
      id: 3,
      name: '静默之眼 (Final Zone)',
      badge: '👁️ Final Zone · 静默之眼',
      bgTop: '#241b0a',
      bgBot: '#06050a',
      nebulaColor: 'rgba(255, 205, 80, 0.22)',
      accent: '#ffbe3b',
      theme: 'singularity',
      hazard: 'lock',
      hazardDesc: '奇点空间锁优先封印孤立单格舱（n+n 并舱完全免疫！）',
      subtitle: '银河深处缓缓旋转的纯金奇点，母星太阳熄灭的终极秘密就在前方。'
    }
  ];

  // 12 个精炼奇遇事件（严格只产出 8 类核心舱室 & 6 枚流派芯片 + 船体免费扩建！）
  const EVENTS = [
    // Zone 0
    {
      id: 'z0_blackbox',
      zone: 0,
      title: '📡 漂流的二号远征舰残骸',
      body: '一艘涂着母星徽记的旧型号残骸在碎石中翻滚，它的反应堆从内部被手动引爆，仿佛在封锁航道。',
      clue: true,
      choices: [
        {
          label: '强行读取黑匣子 + 提取芯片',
          sub: '获得 🧩 真相碎片 + 1 枚超频芯片 + 30 废料（随机 1 舱受损 20）',
          effect: {
            clue: 1,
            relic: true,
            scrap: 30,
            hullDamage: 20,
            msg: '黑匣子录音：“别相信恒星老化论……静默之眼是活的！它在吞吃摇篮的太阳！”'
          }
        },
        {
          label: '切割残骸装甲直接扩建我舰船体',
          sub: '免费扩建 +2 格新船体甲板 + 25 废料',
          effect: { expandHull: 2, scrap: 25, msg: '废废就地取材，直接给咱小船外扩了 2 格新甲板！' }
        }
      ]
    },
    {
      id: 'z0_escape_pod',
      zone: 0,
      title: '🆘 闪烁的求救逃生舱',
      body: '雷达截获急促的求救电码，一个贴着“内有专业船员”贴纸的逃生舱卡在小行星裂缝里。',
      choices: [
        {
          label: '耗 1 燃料救援（二选一招募新船员）',
          sub: '挑选 1 名新船员入队（上限 4 人；满编则获 1 枚芯片）',
          effect: { fuel: -1, recruitDraft: true, scrap: 15, msg: '成功对接逃生舱，准备迎接新伙伴！' }
        },
        {
          label: '打捞周围的蜂群军火箱',
          sub: '获得【🐝 蜂群无人机坞】+ 30 废料 + 1 燃料',
          effect: { module: 'drone_bay', scrap: 30, fuel: 1, msg: '回收了一套完好的蜂群无人机坞！' }
        }
      ]
    },
    {
      id: 'z0_bot_wreck',
      zone: 0,
      title: '🤖 废弃工蜂维修平台',
      body: '半塌的轨道维修坞里，一群迷你的搬电仔和修船仔还在认真地对着空气拧螺丝。',
      choices: [
        {
          label: '全员收编上船打工！',
          sub: '获得【🤖 舰内工蜂站】+【🚄 磁浮走廊】',
          effect: { modules: ['bot_bay', 'maglev'], msg: '迷你工蜂们排着队爬进了你的走廊！' }
        },
        {
          label: '拆解平台扩建 2 格船体 + 提炼废料',
          sub: '免费扩建 +2 格船体 + 35 废料',
          effect: { expandHull: 2, scrap: 35, msg: '船体规模明显大了一圈！' }
        }
      ]
    },
    // Zone 1
    {
      id: 'z1_emp_archive',
      zone: 1,
      title: '⚡ 失控自律灯塔的加密日志',
      body: '紫色中继塔不断向银河中心传输着母星太阳的光谱。它的防火墙正发出刺耳警报。',
      clue: true,
      choices: [
        {
          label: '切入频段截获真相 + 下载电弧蓝图',
          sub: '获得 🧩 真相碎片 +【🌩️ 特斯拉电弧塔】（耗 1 燃料）',
          effect: {
            clue: 1,
            fuel: -1,
            module: 'tesla',
            msg: '日志破译：“摇篮-0 是旧纪元的方舟！主脑正抽干恒星以启动全星系格式化！”'
          }
        },
        {
          label: '顺走超导芯片并修复船体',
          sub: '获得 1 枚超频芯片 + 全船回血 50%',
          effect: { relic: true, halfHeal: true, msg: '成功拔走超导芯片并顺手补了波船壳！' }
        }
      ]
    },
    {
      id: 'z1_smuggler',
      zone: 1,
      title: '🕶️ 霓虹黑市改装商',
      body: '走私船闪着霓虹灯牌：“船太挤了？给我 35 废料，我帮你当场扩建 3 格船体外加送门导弹井！”',
      choices: [
        {
          label: '花 35 废料极速扩建 + 买导弹井',
          sub: '消耗 35 废料 → 扩建 +3 格船体 +【🚀 追踪导弹井】',
          effect: { scrap: -35, expandHull: 3, module: 'missile', msg: '黑市焊工手艺贼快，船体瞬间扩张 3 格！' }
        },
        {
          label: '免费整修船体 + 二选一招募酒吧船员',
          sub: '全船满血 + 招募 1 名新船员',
          effect: { fullHeal: true, recruitDraft: true, msg: '船体焕然一新，还从霓虹酒吧拐来了强力伙伴！' }
        }
      ]
    },
    {
      id: 'z1_drone_arena',
      zone: 1,
      title: '🐝 霓虹无人机地下擂台',
      body: '小行星内部藏着全自动蜂群斗兽场，冠军奖品是传奇「蜂后超载协议」芯片！',
      choices: [
        {
          label: '派小弟上场踢馆！',
          sub: '获得【👑 蜂后超载协议】芯片（或随机芯片）+ 40 废料',
          effect: { specificRelic: 'hive_queen', scrap: 40, msg: '三秒拆光擂台，传奇芯片到手！' }
        },
        {
          label: '打包能源与护盾稳扎稳打',
          sub: '获得【⚙️ 聚变能源舱】+【🛡️ 护盾发生器】',
          effect: { modules: ['reactor', 'shield'], msg: '防御与电力双双升级！' }
        }
      ]
    },
    // Zone 2
    {
      id: 'z2_solar_probe',
      zone: 2,
      title: '🔥 恒星虹吸塔的炙热核心',
      body: '千米长的金色管道正从日冕深处抽取恒星能源。管壁刻着前代远征队留下的弱点密钥。',
      clue: true,
      choices: [
        {
          label: '顶着高温拓印密钥 + 拿芯片',
          sub: '获得 🧩 真相碎片 + 1 枚超频芯片 + 50 废料（随机 1 舱受损 25）',
          effect: {
            clue: 1,
            relic: true,
            scrap: 50,
            hullDamage: 25,
            msg: '密钥破译：“切断归零架构师左右咽喉连接舱，虹吸协议就会永久崩溃！”'
          }
        },
        {
          label: '截流等离子体修船并扩建 2 格',
          sub: '全船满血 + 扩建 +2 格船体 + 2 燃料',
          effect: { fullHeal: true, expandHull: 2, fuel: 2, msg: '船体彻底修复并再度扩建！' }
        }
      ]
    },
    {
      id: 'z2_forge_ship',
      zone: 2,
      title: '⚒️ 日冕熔炉铸造舰',
      body: '沐浴在火海中的铸造舰正在批量锻造高阶炮塔，休眠舱里还有幸存船员。',
      choices: [
        {
          label: '劫走高阶武器包（电弧+导弹）',
          sub: '获得【🌩️ 特斯拉电弧塔】+【🚀 追踪导弹井】',
          effect: { modules: ['tesla', 'missile'], msg: '滚烫的顶级武器装入背包！' }
        },
        {
          label: '唤醒船员 + 全船满血补给',
          sub: '二选一招募新船员 + 全船满血 + 40 废料',
          effect: { recruitDraft: true, fullHeal: true, scrap: 40, msg: '强力船员加入，全船恢复最佳状态！' }
        }
      ]
    },
    {
      id: 'z2_ember_vault',
      zone: 2,
      title: '💎 熔岩陨石里的远古芯片库',
      body: '被恒星熔穿一半的陨石中央，封存着稀有的超频芯片与高品质合金。',
      choices: [
        {
          label: '耗 1 燃料取出超频芯片 + 扩建 2 格',
          sub: '获得 1 枚超频芯片 + 免费扩建 +2 格船体',
          effect: { fuel: -1, relic: true, expandHull: 2, msg: '芯片与新甲板一举两得！' }
        },
        {
          label: '拖走整块矿脉换海量废料',
          sub: '获得 95 废料 + 1 燃料',
          effect: { scrap: 95, fuel: 1, msg: '废废笑得合不拢嘴，够扩建好几格船体了！' }
        }
      ]
    },
    // Zone 3
    {
      id: 'z3_silent_echo',
      zone: 3,
      title: '👁️ 静默回廊的最后记忆',
      body: '奇点正前方的金色记忆体映出了母星「摇篮-0」的诞生蓝图与「归零架构师」的结构弱点。',
      clue: true,
      choices: [
        {
          label: '吸收记忆 + 全船整备决战',
          sub: '获得 🧩 真相碎片 + 全船满血 + 1 枚超频芯片 + 55 废料',
          effect: {
            clue: 1,
            fullHeal: true,
            relic: true,
            scrap: 55,
            msg: '终极真相大白！粉碎归零架构师双翼，将太阳归还母星！'
          }
        },
        {
          label: '拆解黄金装甲扩建 3 格 + 护盾',
          sub: '免费扩建 +3 格船体 +【🛡️ 护盾发生器】+【🐝 蜂群无人机坞】',
          effect: { expandHull: 3, modules: ['shield', 'drone_bay'], msg: '巨舰最后冲刺扩建完成！' }
        }
      ]
    },
    {
      id: 'z3_final_rally',
      zone: 3,
      title: '🚩 前代远征队的遗留补给仓',
      body: '前三支远征队留下的应急补给仓亮起蓝光：“后来者，带着我们的装备与希望打穿奇点！”',
      choices: [
        {
          label: '接收前辈遗志（招人+芯片+满血）',
          sub: '二选一招募船员 + 1 枚芯片 + 全船满血',
          effect: { recruitDraft: true, relic: true, fullHeal: true, msg: '全员士气拉满！' }
        },
        {
          label: '装载决战重火力包',
          sub: '获得【⚡ 脉冲激光舱】+【🚀 追踪导弹井】+ 60 废料',
          effect: { modules: ['laser', 'missile'], scrap: 60, msg: '决战火力装填完毕！' }
        }
      ]
    },
    {
      id: 'z3_time_shard',
      zone: 3,
      title: '⏳ 奇点边缘的时间裂隙',
      body: '裂隙中漂浮着完好无损的黄金芯片与满载的燃料罐。',
      choices: [
        {
          label: '抓取芯片并补满燃料',
          sub: '获得 1 枚超频芯片 + 70 废料 + 2 燃料',
          effect: { relic: true, scrap: 70, fuel: 2, msg: '决战补给全部到位！' }
        },
        {
          label: '扩建最后 3 格船体并全船满血',
          sub: '扩建 +3 格船体 + 全船满血 +【🤖 舰内工蜂站】',
          effect: { expandHull: 3, fullHeal: true, module: 'bot_bay', msg: '巨舰彻底成型，直面终极 Boss！' }
        }
      ]
    }
  ];

  // 高压群敌小怪（血量、速度、攻击显著加强；炮艇与奇点浮游炮会拉红线蓄力死光，必须集火打断！）
  const SWARM_ENEMIES = {
    scout: {
      id: 'scout',
      name: '蜂群侦察机',
      hp: 34,
      radius: 13,
      speed: 88,
      color: '#ff6b9d',
      scrap: 3,
      fireCd: 2.15,
      damage: 10,
      behavior: 'strafe'
    },
    kamikaze: {
      id: 'kamikaze',
      name: '自爆撞击蜂',
      hp: 28,
      radius: 14,
      speed: 86,
      color: '#ff5938',
      scrap: 4,
      damage: 28,
      fireChance: 0.78,
      interceptable: true,
      behavior: 'kamikaze'
    },
    gunboat: {
      id: 'gunboat',
      name: '蓄力死光炮艇',
      hp: 82,
      radius: 18,
      speed: 48,
      color: '#ffbe3b',
      scrap: 7,
      fireCd: 2.2,
      damage: 14,
      missile: true,
      canChargeBeam: true, // 会拉 3.6s 红线蓄力死光，必须集火打断！
      chargeCd: 7.5,
      beamDamage: 48,
      behavior: 'hover'
    },
    carrier: {
      id: 'carrier',
      name: '裂解母蜂',
      hp: 105,
      radius: 20,
      speed: 38,
      color: '#c084fc',
      scrap: 9,
      fireCd: 4.0,
      damage: 12,
      spawnsBoarder: true,
      behavior: 'hover'
    },
    asteroid: {
      id: 'asteroid',
      name: '高密陨石',
      hp: 40,
      radius: 15,
      speed: 62,
      color: '#94a3b8',
      scrap: 3,
      damage: 22,
      interceptable: true,
      behavior: 'kamikaze'
    },
    solar_wisp: {
      id: 'solar_wisp',
      name: '日冕烈焰蜂',
      hp: 50,
      radius: 15,
      speed: 94,
      color: '#ff8822',
      scrap: 5,
      fireCd: 1.85,
      damage: 13,
      fireChance: 0.75,
      behavior: 'strafe'
    },
    monolith_orb: {
      id: 'monolith_orb',
      name: '奇点死光浮游炮',
      hp: 94,
      radius: 17,
      speed: 58,
      color: '#fde047',
      scrap: 9,
      fireCd: 1.85,
      damage: 16,
      canChargeBeam: true,
      chargeCd: 6.8,
      beamDamage: 56,
      behavior: 'hover'
    }
  };

  // 4 大星域 × 3 波高压编队（从第 1 波起就有明确压力与红线打断博弈！）
  const ZONE_WAVES = [
    // Zone 0: 远征残骸带
    [
      { title: 'WAVE 1 · 拾荒先遣蜂群', spawns: ['scout', 'scout', 'kamikaze', 'scout', 'asteroid', 'kamikaze'] },
      { title: 'WAVE 2 · 死光炮艇 + 自爆潮', spawns: ['gunboat', 'kamikaze', 'scout', 'scout', 'kamikaze', 'gunboat', 'asteroid'] },
      { title: 'WAVE 3 · 海盗旗舰 + 护航死光', flagship: true, spawns: ['kamikaze', 'scout', 'kamikaze', 'scout'] }
    ],
    // Zone 1: 霓虹自律星云
    [
      { title: 'WAVE 1 · 霓虹死光截击群', spawns: ['gunboat', 'scout', 'kamikaze', 'scout', 'gunboat', 'kamikaze', 'scout'] },
      { title: 'WAVE 2 · 裂解母蜂 + 登舰突袭', spawns: ['carrier', 'kamikaze', 'gunboat', 'scout', 'kamikaze', 'gunboat', 'kamikaze'] },
      { title: 'WAVE 3 · 自律战舰 + 高压护航', flagship: true, spawns: ['gunboat', 'kamikaze', 'scout', 'kamikaze'] }
    ],
    // Zone 2: 炽焰恒星日冕
    [
      { title: 'WAVE 1 · 日冕烈焰突击群', spawns: ['solar_wisp', 'solar_wisp', 'gunboat', 'kamikaze', 'solar_wisp', 'kamikaze', 'gunboat'] },
      { title: 'WAVE 2 · 熔岩焦土总攻潮', spawns: ['carrier', 'solar_wisp', 'gunboat', 'kamikaze', 'solar_wisp', 'gunboat', 'kamikaze', 'solar_wisp'] },
      { title: 'WAVE 3 · 日冕无畏旗舰 + 火灵群', flagship: true, spawns: ['solar_wisp', 'kamikaze', 'gunboat', 'kamikaze'] }
    ],
    // Zone 3: Final Zone 静默之眼
    [
      { title: 'WAVE 1 · 奇点死光哨戒阵', spawns: ['monolith_orb', 'kamikaze', 'scout', 'monolith_orb', 'gunboat', 'kamikaze', 'solar_wisp'] },
      { title: 'WAVE 2 · 静默圣殿高压潮', spawns: ['carrier', 'monolith_orb', 'kamikaze', 'monolith_orb', 'kamikaze', 'gunboat', 'carrier'] },
      { title: 'WAVE 3 · 圣殿旗舰 + 奇点亲卫', flagship: true, spawns: ['monolith_orb', 'kamikaze', 'gunboat', 'kamikaze'] }
    ]
  ];

  // 4 大星域旗舰 & Boss（均带蓄力死光红线 + 结构拆翼弱点！且严格只使用 8 类核心舱室）
  const ENEMY_TEMPLATES = {
    pirate_scout: {
      name: '拾荒海盗突击艇',
      zone: 0,
      rewardScrap: 48,
      chargeInterval: 8.5,
      beamDamage: 48,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 135 },
        { x: 1, y: 1, type: 'laser', hp: 74 },
        { x: 3, y: 1, type: 'shield', hp: 74 }
      ]
    },
    pirate_wing: {
      name: '宽翼导弹劫掠舰',
      zone: 0,
      rewardScrap: 56,
      chargeInterval: 8.0,
      beamDamage: 52,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 155 },
        { x: 1, y: 1, type: 'reactor', hp: 70 },
        { x: 0, y: 1, type: 'missile', hp: 78 },
        { x: 3, y: 1, type: 'shield', hp: 82 },
        { x: 4, y: 1, type: 'laser', hp: 74 }
      ]
    },
    swarm_carrier: {
      name: '残骸带裂解母巢',
      zone: 0,
      rewardScrap: 60,
      boarderInterval: 11,
      chargeInterval: 8.2,
      beamDamage: 50,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 165 },
        { x: 2, y: 2, type: 'shield', hp: 84 },
        { x: 1, y: 1, type: 'laser', hp: 78 },
        { x: 3, y: 1, type: 'missile', hp: 82 }
      ]
    },
    nebula_cruiser: {
      name: '自律巡逻双联舰',
      zone: 1,
      rewardScrap: 72,
      boarderInterval: 10,
      chargeInterval: 7.4,
      beamDamage: 58,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 195 },
        { x: 1, y: 1, type: 'laser', hp: 90 },
        { x: 1, y: 2, type: 'laser', hp: 90 },
        { x: 3, y: 1, type: 'shield', hp: 96 },
        { x: 4, y: 1, type: 'missile', hp: 90 }
      ]
    },
    nebula_fortress: {
      name: '电磁蜂巢战列艇',
      zone: 1,
      rewardScrap: 80,
      boarderInterval: 9,
      chargeInterval: 7.2,
      beamDamage: 60,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 215 },
        { x: 2, y: 2, type: 'shield', hp: 108 },
        { x: 1, y: 1, type: 'reactor', hp: 84 },
        { x: 0, y: 1, type: 'missile', hp: 94 },
        { x: 3, y: 1, type: 'tesla', hp: 90 },
        { x: 4, y: 1, type: 'laser', hp: 94 }
      ]
    },
    solar_dreadnought: {
      name: '日冕烈焰无畏舰',
      zone: 2,
      rewardScrap: 92,
      boarderInterval: 9.5,
      chargeInterval: 6.8,
      beamDamage: 65,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 245 },
        { x: 2, y: 2, type: 'shield', hp: 120 },
        { x: 1, y: 1, type: 'reactor', hp: 94 },
        { x: 0, y: 1, type: 'missile', hp: 104 },
        { x: 0, y: 2, type: 'missile', hp: 104 },
        { x: 3, y: 1, type: 'laser', hp: 104 },
        { x: 4, y: 1, type: 'laser', hp: 104 }
      ]
    },
    solar_inferno: {
      name: '恒星虹吸焦土艇',
      zone: 2,
      rewardScrap: 98,
      boarderInterval: 8.5,
      chargeInterval: 6.6,
      beamDamage: 68,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 255 },
        { x: 1, y: 1, type: 'shield', hp: 112 },
        { x: 0, y: 1, type: 'laser', hp: 104 },
        { x: 3, y: 1, type: 'reactor', hp: 94 },
        { x: 4, y: 1, type: 'missile', hp: 108 },
        { x: 2, y: 2, type: 'tesla', hp: 98 }
      ]
    },
    silent_sentinel: {
      name: '静默圣殿护卫舰',
      zone: 3,
      rewardScrap: 110,
      boarderInterval: 9,
      chargeInterval: 6.5,
      beamDamage: 72,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 280 },
        { x: 2, y: 2, type: 'shield', hp: 132 },
        { x: 1, y: 1, type: 'laser', hp: 112 },
        { x: 0, y: 1, type: 'laser', hp: 112 },
        { x: 3, y: 1, type: 'missile', hp: 116 },
        { x: 4, y: 1, type: 'missile', hp: 116 }
      ]
    },
    final_boss: {
      name: '👑 终极Boss · 归零架构师阵列',
      zone: 3,
      isBoss: true,
      rewardScrap: 260,
      boarderInterval: 8.5,
      chargeInterval: 6.0,
      beamDamage: 78,
      rooms: [
        { x: 3, y: 1, type: 'core', hp: 460 },
        { x: 3, y: 2, type: 'shield', hp: 160 },
        { x: 2, y: 2, type: 'shield', hp: 160 },
        { x: 2, y: 1, type: 'reactor', hp: 130 },
        { x: 1, y: 1, type: 'missile', hp: 135 },
        { x: 0, y: 1, type: 'missile', hp: 135 },
        { x: 4, y: 1, type: 'tesla', hp: 130 },
        { x: 5, y: 1, type: 'laser', hp: 135 },
        { x: 6, y: 1, type: 'laser', hp: 135 }
      ]
    }
  };

  return {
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
  };
})();

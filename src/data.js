/* ============================================================
 * 《星轨回响：母星远征号》核心配置、8 名个性船员、12 类肉鸽舱室、
 * 10 种超频芯片、4 大特色星域、12 个奇遇事件与群口相声对话库
 * ============================================================ */

window.GAME_DATA = (() => {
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
      desc: '飞船内部自动生成的通行走廊，可自由拖入功能舱室改造。'
    },
    core: {
      id: 'core',
      name: '舰桥核心',
      short: '核心',
      icon: '💠',
      color: '#2dd4ff',
      bg: '#103552',
      maxHp: 240,
      cost: 0,
      mergeable: true,
      desc: '飞船 2×2 中央舰桥中枢，血量归零即坠毁！四周走廊可自由部署功能舱。'
    },
    laser: {
      id: 'laser',
      name: '脉冲激光舱',
      short: '激光',
      icon: '⚡',
      tag: '高频扫射',
      color: '#38e8ff',
      bg: '#102e4a',
      maxHp: 78,
      cost: 30,
      cooldown: 1.85,
      damage: 15,
      shieldMult: 2.0,
      mergeable: true,
      desc: '高频自动扫射群敌且克制护盾。n+n并舱升级多联发扇面光束！'
    },
    missile: {
      id: 'missile',
      name: '追踪导弹井',
      short: '导弹',
      icon: '🚀',
      tag: '范围爆破',
      color: '#ff7847',
      bg: '#42201b',
      maxHp: 75,
      cost: 36,
      cooldown: 3.1,
      damage: 26,
      fireChance: 0.48,
      mergeable: true,
      desc: '发射自动追踪导弹，命中引发范围冲击波并引燃！n+n并舱变身齐射蜂巢！'
    },
    flak: {
      id: 'flak',
      name: '霰弹破片炮',
      short: '霰弹',
      icon: '💣',
      tag: '贴脸清屏',
      color: '#ff9b42',
      bg: '#472814',
      maxHp: 82,
      cost: 34,
      cooldown: 2.35,
      damage: 10,
      pellets: 5,
      mergeable: true,
      desc: '朝敌群方向狂喷扇形破片弹幕，贴脸蒸发整片蜂群！n+n并舱弹幕翻倍！'
    },
    tesla: {
      id: 'tesla',
      name: '特斯拉电弧塔',
      short: '电弧',
      icon: '🌩️',
      tag: '连锁麻痹',
      color: '#c084fc',
      bg: '#2c164a',
      maxHp: 75,
      cost: 38,
      cooldown: 2.25,
      damage: 14,
      chains: 4,
      mergeable: true,
      desc: '高压闪电在敌群间连续弹跳 4→7→10 次并短暂减速，清群敌神技！'
    },
    railgun: {
      id: 'railgun',
      name: '电磁轨道炮',
      short: '磁轨',
      icon: '🎯',
      tag: '直线贯通',
      color: '#60a5fa',
      bg: '#13264d',
      maxHp: 76,
      cost: 42,
      cooldown: 3.7,
      damage: 44,
      mergeable: true,
      desc: '蓄力射出贯通全屏的电磁光柱，直线洞穿沿途所有敌机与旗舰整列舱室！'
    },
    drone_bay: {
      id: 'drone_bay',
      name: '蜂群无人机坞',
      short: '蜂巢',
      icon: '🐝',
      tag: '太空小弟',
      color: '#ffd166',
      bg: '#3f310f',
      maxHp: 85,
      cost: 36,
      cooldown: 3.2,
      droneCap: 3,
      mergeable: true,
      desc: '持续放出攻击蜂/拾荒蜂/自爆蜂/护卫蜂出舱自动干活！n+n并舱化身遮天蜂群母舰！'
    },
    bot_bay: {
      id: 'bot_bay',
      name: '小弟工蜂站',
      short: '工蜂站',
      icon: '🤖',
      tag: '舰内小弟',
      color: '#5eead4',
      bg: '#10383a',
      maxHp: 85,
      cost: 32,
      cooldown: 3.6,
      botCap: 2,
      mergeable: true,
      desc: '在舰内走廊放出灭火仔、修船仔、搬电充能仔与安保小弟满船奔跑打工！n+n并舱加倍扩编！'
    },
    pd: {
      id: 'pd',
      name: '近防点防炮',
      short: '近防',
      icon: '🔫',
      tag: '防空拦截',
      color: '#42f59b',
      bg: '#123b2c',
      maxHp: 82,
      cost: 28,
      cooldown: 0.92,
      mergeable: true,
      desc: '半空极速点射拦截敌弹、陨石与自爆蜂！n+n并舱多联装防空弹幕网。'
    },
    shield: {
      id: 'shield',
      name: '护盾发生器',
      short: '护盾',
      icon: '🛡️',
      tag: '穹顶防御',
      color: '#639bff',
      bg: '#172b59',
      maxHp: 88,
      cost: 34,
      shieldCap: 38,
      regen: 6.2,
      mergeable: true,
      desc: '提供全船蓝盾。船员进驻极速回盾，n+n并舱大幅扩容护盾穹顶。'
    },
    reactor: {
      id: 'reactor',
      name: '聚变能源舱',
      short: '能源',
      icon: '⚙️',
      tag: '全船加速',
      color: '#ffbe3b',
      bg: '#423310',
      maxHp: 78,
      cost: 32,
      haste: 0.16,
      mergeable: true,
      desc: '全船武器与蜂巢充能加速！船员进驻额外注入 +32% 过载电力。'
    },
    repair: {
      id: 'repair',
      name: '纳米维修舱',
      short: '维修',
      icon: '🔧',
      tag: '光束抢修',
      color: '#7ef9ff',
      bg: '#153b42',
      maxHp: 82,
      cost: 30,
      cooldown: 2.5,
      heal: 12,
      mergeable: true,
      desc: '自动修补相邻格；船员进驻派出光束全船抢修并降温灭火！'
    },
    maglev: {
      id: 'maglev',
      name: '磁浮走廊',
      short: '滑轨',
      icon: '🚄',
      tag: '高速动线',
      color: '#b794ff',
      bg: '#2a1d4f',
      maxHp: 95,
      cost: 16,
      mergeable: false,
      desc: '造价便宜的高速通道，船员与舰内打工小弟经过移速 +130%！'
    }
  };

  // 8 名个性迥异、自带独特肉鸽机制的萌系动物/机械船员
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
      combatPower: 15,
      fireImmune: false,
      perkTag: '炮舱+40%射速/25%连射',
      desc: '进武器舱射速暴涨且 25% 概率追加一发暴击弹，最讨厌被拉去灭火。'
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
      combatPower: 12,
      fireImmune: false,
      perkTag: '2.2x速修 + 捡废料+30%',
      desc: '灭火与修舱速度翻倍！在船上时击落敌机有 30% 概率翻倍搜刮废料。'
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
      desc: '“好狗狗们上！”全船太空蜂群上限 +2，驻守蜂巢时无人机进入狂暴攻速！'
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
      combatPower: 12,
      fireImmune: false,
      perkTag: '3.0x跑酷 + 护盾脉冲',
      desc: '全船最快跑酷手！驻守护盾/能源舱时定期释放极速回盾脉冲。'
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
      combatPower: 30,
      fireImmune: true,
      perkTag: '防火 + 驻守舱免伤40%',
      desc: '免疫火焰灼伤！单挑登舰机械虫王者，所在舱室承受伤害降低 40%。'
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
      combatPower: 13,
      fireImmune: false,
      perkTag: '八爪同时超频周围4舱！',
      desc: '八条触手隔墙干活！能同时给上下左右相邻 4 个舱室施加辅助超频！'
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
      perkTag: '奔跑发电+疯狂充过载',
      desc: '在走廊跑动时会用仓鼠滚轮给全船加速充能，并持续猛涨核心过载槽！'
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
      combatPower: 14,
      fireImmune: false,
      perkTag: '35%致命暴击(2x伤害)',
      desc: '驻守任意武器舱时赋予 35% 暴击率（双倍伤害），专点敌舰核心与精英炮艇。'
    }
  };

  // 10 种局内构筑芯片（Roguelike Relics）
  const RELICS = {
    hive_queen: {
      id: 'hive_queen',
      name: '蜂后超载协议',
      icon: '👑',
      color: '#ffd166',
      desc: '太空无人机与舰内打工小弟上限各 +2，小弟移速与攻速 +25%！'
    },
    vacuum_magnet: {
      id: 'vacuum_magnet',
      name: '全屏真空拾荒器',
      icon: '🧲',
      color: '#38e8ff',
      desc: '敌机掉落的废料晶体自动高速吸回飞船，且所有废料收益 +35%！'
    },
    arc_capacitor: {
      id: 'arc_capacitor',
      name: '超导连锁电容',
      icon: '🌩️',
      color: '#c084fc',
      desc: '特斯拉闪电链额外弹跳 +3 次，所有激光获得 +25% 暴击率！'
    },
    cluster_warhead: {
      id: 'cluster_warhead',
      name: '集束子母弹头',
      icon: '💥',
      color: '#ff7847',
      desc: '导弹爆炸范围 +40%，命中后额外分裂 2 枚小型追踪弹清场！'
    },
    caffeine_dispenser: {
      id: 'caffeine_dispenser',
      name: '太空浓缩咖啡机',
      icon: '☕',
      color: '#fbbf24',
      desc: '全船船员与舰内打工小弟移速 +40%，跑图灭火快如闪电！'
    },
    prism_reflector: {
      id: 'prism_reflector',
      name: '棱镜反伤护盾',
      icon: '🔮',
      color: '#639bff',
      desc: '我方护盾每次受击时，自动向敌群反击一道 22 伤跟踪激光！'
    },
    pyro_overclock: {
      id: 'pyro_overclock',
      name: '烈焰狂热引擎',
      icon: '🔥',
      color: '#ff5938',
      desc: '我方或敌方每有起火，全船武器射速狂飙 +18%（越烧越猛）！'
    },
    wing_breaker: {
      id: 'wing_breaker',
      name: '结构爆破专精',
      icon: '🪓',
      color: '#ff3e7f',
      desc: '对旗舰与 Boss 伤害 +30%，每次拆断敌舰外翼额外缴获 40 废料！'
    },
    weld_shield: {
      id: 'weld_shield',
      name: '扩容装甲焊枪',
      icon: '🛡️',
      color: '#42f59b',
      desc: '每拥有 1 个 n+n 并舱组合，永久额外提供 +18 最大护盾上限！'
    },
    rail_overcharge: {
      id: 'rail_overcharge',
      name: '磁轨超导线圈',
      icon: '🎯',
      color: '#60a5fa',
      desc: '电磁轨道炮与霰弹炮冷却缩减 25%，伤害额外 +30%！'
    }
  };

  // 超丰富「人味」垃圾话对话库（覆盖 8 名船员 + 群口相声接梗！）
  const BANTER = {
    launch: [
      { who: 'cat', text: '引擎点火了！母星那帮老头说这趟九死一生，那剩下的十分之一归我！' },
      { who: 'shiba', text: '汪！无人机甲板检查完毕，我的小蜂群已经迫不及待要咬对面了！' },
      { who: 'raccoon', text: '出发前我把走廊螺丝又拧了半圈，多出来三个零件，应该不重要吧……' }
    ],
    merge: {
      cat: [
        '漂亮，终于不用拿滋水枪跟对面礼尚往来了！',
        '隔墙一拆，这大通间炮台口径看着就顺眼多了！',
        'n+n 并舱才是浪漫，让我站这儿爽两把！'
      ],
      raccoon: [
        '两间房打通了！我连承重墙都锯了，放心，拿工字钢顶着呢。',
        '合体完成！虽然违章建筑感很强，但省人又翻倍啊！'
      ],
      shiba: [
        '大号蜂巢搭好了！小弟们排队起飞，冲啊！！',
        '并舱扩容！以后咱们走到哪儿天上都是咱的无人机！'
      ],
      fox: [
        '空间利用率不错嘛，至少不用让我满船找开关了。',
        '这大通间挺宽敞，等会着火了跑起来也方便。'
      ],
      bot: ['检测到违章扩建。评估结果：火力显著上升，批准通过。'],
      octopus: ['妙极了！大并舱刚好够我八条触手同时按八个发射键！'],
      hamster: ['哇好宽敞！里面能不能顺便塞个跑步机？！'],
      owl: ['口径倍增。猎物的存活概率已降至小数点后两位。']
    },
    weld: {
      raccoon: [
        '右边焊缝别用力靠，我缠了三圈工业胶带，撑到下个星域问题不大。',
        '新舱室装好了！空出来的地方自动走走廊，动线真顺滑！'
      ],
      cat: [
        '越塞越满了，咱们这艘大船马上要变成移动军火库了！',
        '给力！多装点大炮，少装点花里胡哨的。'
      ],
      shiba: ['新舱上线！如果能再多焊几个蜂巢站就更完美了！'],
      fox: ['新模块入列。希望重心别偏到转弯漂移。'],
      bot: ['船体拓扑结构已更新。走廊通畅率：99.2%。'],
      octopus: ['把它放在我旁边吧舰长，我顺手拿两根触手帮它超频！'],
      hamster: ['新舱室！新走廊！太好了，跑道又变有趣了！'],
      owl: ['位置尚可。视野与射界均已校准。']
    },
    droneLaunch: {
      shiba: [
        '小弟们出动！攻击蜂咬左边，拾荒蜂把掉下来的废料全叼回来！',
        '看到没！这就是蜂群战术！对面雷达肯定已经花屏了！',
        '好狗狗们，把那群苍蝇给我啃得渣都不剩！'
      ],
      cat: ['喂柴老板，让你那群小飞机别挡我激光视线！'],
      raccoon: ['拾荒蜂真乖！连对面掉下来的一颗螺丝都给我叼回来了！'],
      octopus: ['多智能体协同作战……嗯，比我带的研究生听话多了。'],
      bot: ['蜂群编队已释放。友军单位数量已超过本舰船员总数。']
    },
    minionBusy: {
      raccoon: [
        '哈哈哈太爽了！放出一堆工蜂小弟去灭火修船搬电池，我终于能摸鱼了！',
        '搬电仔快跑！那门大炮差一格电就满充能了！'
      ],
      bot: ['检测到迷你工蜂正在积极加班。已自动为它们取消休假申请。'],
      hamster: ['工蜂小弟们跟我赛跑啊！看看谁在磁浮滑轨上跑得更快！'],
      fox: ['养一群小机器人干脏活累活，舰长总算有点资本家的觉悟了。'],
      octopus: ['太优雅了——小弟修船、蜂群清屏、我负责喝茶顺便超频四个舱。']
    },
    teslaZap: {
      octopus: ['高压电弧连锁弹跳！物理学就是如此令人愉悦！'],
      cat: ['滋啦滋啦的，对面整片机群一秒全变烤铁皮了！'],
      bot: ['检测到高频电磁电弧。警告：请勿在甲板上舔电池。']
    },
    railgunBoom: {
      owl: ['一发入魂。弹道上所有目标均已物理蒸发。'],
      cat: ['哇！！这磁轨炮一炮穿一串，比我滋激光还解压！'],
      shiba: ['好家伙！这一炮差点把我前排无人机毛都吹秃了！']
    },
    relicGet: {
      raccoon: ['发财了发财了！这颗远古芯片拿去黑市能换三吨小鱼干！'],
      octopus: ['珍贵的超频架构芯片！让我立刻插进舰桥主板里！'],
      fox: ['哟，总算捡到点像样的黑科技了。'],
      shiba: ['只要能让我的小弟们跑得更快咬得更狠，芯片越多越好！'],
      hamster: ['是不是咖啡机芯片？！快插上！我要跑出残影了！！']
    },
    longRun: {
      raccoon: ['喘死了……大船虽好，走廊跑个对角线也跟跑半马似的！'],
      cat: ['腿都要跑细了，下次把炮台贴着核心摆！'],
      fox: ['还好我腿快，换铁盒来跑这趟估计船都炸完了。'],
      hamster: ['太棒了！走廊越长我发电越爽！冲鸭！！'],
      octopus: ['八条腿一起迈步其实很容易自己绊倒的，舰长……']
    },
    dragOffGun: {
      cat: [
        '我是炮手！炮手懂吗！拿灭火器算加班费不？',
        '再让我补一炮啊——好好好我灭我灭，尾毛都焦了！'
      ],
      owl: ['……让狙击手去当消防员，真是极具创意的指挥。']
    },
    fire: {
      cat: ['着火了着火了！谁把辣椒酱打翻在电路板上了？！'],
      raccoon: ['别烧我新装的模块！那可是花真金白银买的！'],
      fox: ['温馨提示，咱船上暖气好像开太大了。'],
      bot: ['当前舱室温度 420°C。友情提示：碳基同事请勿入内，会变烤串。'],
      shiba: ['工蜂小弟！灭火仔快冲啊！'],
      hamster: ['好烫好烫好烫！脚底着火跑得更快了！']
    },
    shieldBreak: {
      fox: ['护盾提前下班了，祝大家骨骼结实。'],
      cat: ['盾没了？没事，最好的防御就是把对面全扬了！'],
      raccoon: ['我的宝贝装甲板啊！轻点打！修一次很贵的！'],
      bot: ['护盾归零。已为全员开启祈祷模式。'],
      owl: ['防护失效。建议在 3 秒内解决所有威胁。']
    },
    enemyWingBreak: {
      raccoon: ['轻点炸轻点炸！那块破铁皮漂走了，快叫拾荒蜂去捡！'],
      cat: ['哈哈哈哈！一炮截肢！看它还拿啥跟我对轰！'],
      fox: ['结构切断成功，对面现在飞起来估计得画圆圈了。'],
      bot: ['目标失去结构连通性。正在欣赏优美的太空解体。'],
      owl: ['精准切断承力点。优雅。']
    },
    boarder: {
      bot: ['检测到未购票乘客。正在执行物理退票。'],
      cat: ['哪来的大铁蟑螂！滚出我的炮舱！'],
      raccoon: ['别咬我电线！那根线我刚接好的！'],
      shiba: ['敢上咱的船？安保小弟们给我咬它！']
    },
    emp: {
      fox: ['星云放电了！无人舱室掉线，快派人过去拍两下重启！'],
      raccoon: ['EMP 闪了一下！老祖宗传下来的拍机器大法该上场了！'],
      bot: ['电磁脉冲干扰。我的风扇转出了电音节拍。']
    },
    solarFlare: {
      fox: ['日冕耀斑爆发了！全体做好防晒，船舱要升温了！'],
      cat: ['热死喵了！这星域简直是个巨型空气炸锅！'],
      bot: ['外部辐射飙升。本机散热良好，但建议碳基生物远离窗边。'],
      raccoon: ['快叫灭火工蜂待命！别把咱的弹药库烤爆米花了！']
    },
    swarmWave: {
      cat: ['好多小苍蝇！全炮门自由开火，看我把天打成烟花！'],
      shiba: ['对面玩蜂群？笑死，比小弟多咱还没输过！放蜂群！！'],
      raccoon: ['漫天都是会飞的废料！全打下来够我焊三层装甲板了！'],
      fox: ['雷达屏幕红成一片了，舰长，准备享受弹幕清屏吧。'],
      octopus: ['如此密集的敌群……正适合用闪电链和霰弹做群控实验！'],
      owl: ['目标数量过多。建议开启全弹幕覆盖。']
    },
    kamikazeWarn: {
      raccoon: ['喂！那个冒红光的自爆蜂冲着咱船撞过来了！快拦截！'],
      cat: ['想跟我同归于尽？先问问我炮口答不答应！'],
      shiba: ['护卫蜂顶上去！别让那疯子碰咱船壳！'],
      bot: ['检测到高能撞击轨迹。建议提前将其物理气化。']
    },
    // 舰内闲聊群口相声（随机触发或点按钮触发！）
    skits: [
      [
        { who: 'cat', text: '喂废废，你昨天是不是又偷偷把我的激光电容换成二手货了？' },
        { who: 'raccoon', text: '胡说！那叫“经过实战检验的循环再生电容”，省了 12 块废料呢！' }
      ],
      [
        { who: 'shiba', text: '我给 3 号攻击蜂起名叫旺财，7 号拾荒蜂叫来福，怎么样？' },
        { who: 'fox', text: '挺好，前提是它们别每次返航都在我护盾控制台上蹭机油。' }
      ],
      [
        { who: 'hamster', text: '呼哧呼哧……舰长！刚才我绕船跑了八圈，是不是给过载槽充满啦？' },
        { who: 'bot', text: '经检测，你发出的电力刚好够给舰桥咖啡机烧开半杯水。继续加油。' }
      ],
      [
        { who: 'octopus', text: '真搞不懂两只手的生物是怎么开飞船的，同时修盾开炮泡咖啡很难吗？' },
        { who: 'owl', text: '手多不如准头好。一炮能解决的事，何必按八个按钮。' }
      ],
      [
        { who: 'raccoon', text: '舰长，这趟要是顺利救回母星，咱们能把捡来的破烂全卖了吗？' },
        { who: 'cat', text: '卖完废铁全给我换特大号金枪鱼罐头，少一罐我都把你工字钢拆了！' }
      ],
      [
        { who: 'bot', text: '舰内心理健康播报：当前全员精神状态极其稳定，除了阿橘想炸掉一切。' },
        { who: 'cat', text: '哈？！铁盒你再说一句信不信我拿扳手给你装个猫耳？！' }
      ]
    ],
    zone2: [
      { who: 'fox', text: '进入【Zone 2 · 霓虹自律星云】。注意这里的闪电会让无人舱室短路。' },
      { who: 'octopus', text: '迷人的高能紫雾！我的特斯拉电弧塔在这里应该会非常开心。' },
      { who: 'raccoon', text: '紫得跟老家夜市灯牌似的……等等，那群失控无人机冲咱来了！' }
    ],
    zone3: [
      { who: 'fox', text: '警报！前方是【Zone 3 · 炽焰恒星日冕】！恒星耀斑会周期性引燃船舱！' },
      { who: 'bot', text: '高温环境检测完成。本机与灭火工蜂小弟已进入主场优势模式。' },
      { who: 'shiba', text: '穿好防晒服小弟们！穿过这片火海，后面就是静默之眼了！' }
    ],
    zone4: [
      { who: 'fox', text: '我们终于到了……【Final Zone · 静默之眼】。整个星系都在向那个纯白奇点坍缩。' },
      { who: 'owl', text: '终极猎物就在眼前。全员校准完毕。' },
      { who: 'cat', text: '管它什么远古架构师，放蜂群！开大炮！给母星把太阳抢回来！' }
    ],
    bossIntro: [
      { who: 'bot', text: '识别到最高级信号：【归零架构师阵列】。它正在虹吸母星恒星的全部能量。' },
      { who: 'fox', text: '先集火拆掉它的左右咽喉连接舱！一旦结构切断，它的双翼弹幕阵列就会直接解体！' },
      { who: 'shiba', text: '全体蜂群小弟总攻！！把它拆成漫天烟花！！' }
    ],
    victory: [
      { who: 'cat', text: '拆光了！母星的太阳保住了！回去必须给我加三份罐头！' },
      { who: 'shiba', text: '旺财来福全员凯旋！咱们的蜂群大军天下第一！' },
      { who: 'fox', text: '……干完这一票，母星要是不批十年带薪年假，我就把船开去星云度假。' }
    ]
  };

  // 4 大全面加工的特色星域（各带专属背景动态特效、环境机制、敌群配色与事件池）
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
      hazardDesc: '碎星陨石雨袭来（近防炮与护卫蜂可拦截，打碎掉废料）',
      subtitle: '前代远征舰队的金属坟场，漂浮着未寄出的黑匣子与拾荒海盗蜂群。'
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
      hazardDesc: '星云高能电弧间歇瘫痪无人舱室（船员或工蜂经过秒重启）',
      subtitle: '被紫色极光与失控自律防线笼罩的霓虹星域，机械蜂巢在此巡逻。'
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
      hazardDesc: '周期性恒星耀斑引燃暴露舱室（铁盒/灭火小弟大显神威！）',
      subtitle: '正在被虹吸的垂死恒星外层日冕，熔岩火羽与日冕炮舰封锁着通往奇点的航道。'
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
      hazardDesc: '奇点空间锁优先封印孤立单格舱室（n+n 并舱可完全免疫！）',
      subtitle: '银河深处缓缓旋转的纯金奇点之眼，母星太阳熄灭的终极真相近在咫尺。'
    }
  ];

  // 12 个深空奇遇事件（4 大星域各有 3 个专属事件！包含 4 块真相碎片、船员招募与芯片获取）
  const EVENTS = [
    // === Zone 0: 远征残骸带 ===
    {
      id: 'z0_blackbox',
      zone: 0,
      title: '📡 漂流的二号远征舰残骸',
      body: '一艘涂着母星徽记的旧型号残骸在碎石中翻滚。它的反应堆并未中弹，而是从内部被手动引爆了——仿佛前辈们在故意封锁身后的航道。',
      clue: true,
      choices: [
        {
          label: '强行接舷读取黑匣子 + 搜刮芯片',
          sub: '获得 🧩 真相碎片 + 1 枚随机超频芯片 + 30 废料（随机 1 舱轻伤）',
          effect: {
            clue: 1,
            relic: true,
            scrap: 30,
            hullDamage: 18,
            msg: '黑匣子最后录音：“别相信恒星老化论……静默之眼是活的！它在吞吃摇篮的太阳！”'
          }
        },
        {
          label: '拆走完好的蜂群无人机坞',
          sub: '安全获得【🐝 蜂群无人机坞】+ 20 废料',
          effect: { module: 'drone_bay', scrap: 20, msg: '废废三分钟拆下了一套还能嗡嗡响的无人机坞！' }
        }
      ]
    },
    {
      id: 'z0_escape_pod',
      zone: 0,
      title: '🆘 闪烁的求救逃生舱',
      body: '雷达截获急促的求救电码，一个贴着“别丢下我的实验器材”贴纸的逃生舱卡在小行星群里。',
      choices: [
        {
          label: '耗 1 燃料温柔拖曳救援',
          sub: '招募 1 名新船员入队 + 25 废料（若全员已满则获芯片+修船）',
          effect: { fuel: -1, recruit: true, scrap: 25, msg: '舱门弹开，新伙伴抖了抖太空灰：“总算遇到艘像样的大船了！”' }
        },
        {
          label: '只回收周围漂流的军火箱',
          sub: '获得【💣 霰弹破片炮】+ 35 废料 + 1 燃料',
          effect: { module: 'flak', scrap: 35, fuel: 1, msg: '拖回了一箱保存完好的高爆破片炮！' }
        }
      ]
    },
    {
      id: 'z0_bot_wreck',
      zone: 0,
      title: '🤖 废弃工蜂维修站',
      body: '一座半塌的轨道维修平台里，几十个迷你的修船小机器人还在对着空气认真拧螺丝。',
      choices: [
        {
          label: '全部打包带回咱船上打工！',
          sub: '获得【🤖 小弟工蜂站】+【🚄 磁浮走廊】',
          effect: { modules: ['bot_bay', 'maglev'], msg: '一群迷你打工仔欢天喜地爬进了你的船舱走廊！' }
        },
        {
          label: '拆解核心主板提炼芯片',
          sub: '获得 1 枚随机超频芯片 + 20 废料',
          effect: { relic: true, scrap: 20, msg: '从维修站主控台拔出了一枚发光的高阶芯片！' }
        }
      ]
    },

    // === Zone 1: 霓虹自律星云 ===
    {
      id: 'z1_emp_archive',
      zone: 1,
      title: '⚡ 失控自律灯塔的加密日志',
      body: '星云深处悬着一座巨大的紫色中继塔。它并没有向你们开火，而是在不断向银河中心传输着某种极其熟悉的光谱——那是母星太阳的光谱！',
      clue: true,
      choices: [
        {
          label: '切入频段截获真相 + 下载武装蓝图',
          sub: '获得 🧩 真相碎片 +【🌩️ 特斯拉电弧塔】（耗 1 燃料）',
          effect: {
            clue: 1,
            fuel: -1,
            module: 'tesla',
            msg: '日志破译：“摇篮-0 不是普通星球，而是旧纪元的种子方舟。主脑正在抽干它的恒星以启动格式化！”'
          }
        },
        {
          label: '顺手薅走灯塔超导芯片',
          sub: '获得 1 枚超频芯片 + 35 废料',
          effect: { relic: true, scrap: 35, msg: '废废顶着静电薅下了一整块超导芯片！' }
        }
      ]
    },
    {
      id: 'z1_smuggler',
      zone: 1,
      title: '🕶️ 霓虹黑市走私船',
      body: '一艘拼得花里胡哨的霓虹走私船闪着灯牌：“哟，大船同行？花 35 废料我把压箱底的狠货卖给你，或者帮你叫个厉害船员上船！”',
      choices: [
        {
          label: '花 35 废料入手顶级军火包',
          sub: '获得【🎯 电磁轨道炮】+【🐝 蜂群无人机坞】',
          effect: { scrap: -35, modules: ['railgun', 'drone_bay'], msg: '走私贩竖起大拇指：“磁轨炮穿一串、蜂群咬全场，爽翻！”' }
        },
        {
          label: '免费整修船体 + 招募酒吧里的神秘船员',
          sub: '全船满血 + 招募 1 名新船员',
          effect: { fullHeal: true, recruit: true, msg: '不仅补满了装甲，还在霓虹酒吧拐回了一位硬核新船员！' }
        }
      ]
    },
    {
      id: 'z1_drone_arena',
      zone: 1,
      title: '🐝 霓虹无人机黑市斗兽场',
      body: '星云小行星内部竟藏着一座全自动无人机斗兽场，胜者能拿走传奇蜂后芯片！',
      choices: [
        {
          label: '派咱的小弟上场踢馆！',
          sub: '获得【👑 蜂后超载协议】芯片（或随机芯片）+ 40 废料',
          effect: { specificRelic: 'hive_queen', scrap: 40, msg: '柴老板吹了一声口哨，咱的蜂群三秒拆光了擂台！' }
        },
        {
          label: '趁乱顺走两套能源与维修设备',
          sub: '获得【⚙️ 聚变能源舱】+【🔧 纳米维修舱】+ 1 燃料',
          effect: { modules: ['reactor', 'repair'], fuel: 1, msg: '趁裁判没注意，废废打包了两套顶级后勤舱！' }
        }
      ]
    },

    // === Zone 2: 炽焰恒星日冕 ===
    {
      id: 'z2_solar_probe',
      zone: 2,
      title: '🔥 恒星虹吸塔的炙热核心',
      body: '一根千米长的金色能量管正从日冕深处源源不断抽取等离子体送往静默之眼。管壁上刻着第一代远征队长的血字密码。',
      clue: true,
      choices: [
        {
          label: '顶着高温拓印真相密钥',
          sub: '获得 🧩 真相碎片 + 1 枚超频芯片 + 50 废料（随机 1 舱轻伤）',
          effect: {
            clue: 1,
            relic: true,
            scrap: 50,
            hullDamage: 22,
            msg: '密钥解码：“归零架构师并非敌国武器，而是失控的宇宙清道夫！切断它的虹吸双翼就能逼它强制关机！”'
          }
        },
        {
          label: '直接截流等离子体给全船充能修理',
          sub: '全船满血 + 2 燃料 +【🚀 追踪导弹井】',
          effect: { fullHeal: true, fuel: 2, module: 'missile', msg: '船体在温暖的日冕光中彻底焕然一新！' }
        }
      ]
    },
    {
      id: 'z2_forge_ship',
      zone: 2,
      title: '⚒️ 日冕熔炉铸造舰',
      body: '一艘沐浴在恒星火海中的自动铸造舰正在批量锻造重型兵器与防暴船员舱。',
      choices: [
        {
          label: '劫走热腾腾的重武器套餐',
          sub: '获得【🎯 电磁轨道炮】+【🌩️ 特斯拉电弧塔】',
          effect: { modules: ['railgun', 'tesla'], msg: '滚烫的磁轨炮和电弧塔直接焊进了背包！' }
        },
        {
          label: '唤醒休眠舱里的新伙伴并满血补给',
          sub: '招募 1 名新船员 + 全船满血 + 45 废料',
          effect: { recruit: true, fullHeal: true, scrap: 45, msg: '一位耐高温狠角色加入了远征小队！' }
        }
      ]
    },
    {
      id: 'z2_ember_vault',
      zone: 2,
      title: '💎 熔岩陨石里的远古芯片库',
      body: '一块被恒星熔穿一半的巨型陨石中央，赫然封存着两枚完好无损的黄金超频芯片。',
      choices: [
        {
          label: '消耗 1 燃料小心切割取出两枚芯片',
          sub: '获得 2 枚随机超频芯片！',
          effect: { fuel: -1, relicCount: 2, msg: '一次性入手两枚传奇芯片，全船战力飙升！' }
        },
        {
          label: '顺便把整块稀有矿脉拖走换钱',
          sub: '获得 95 废料 + 1 燃料',
          effect: { scrap: 95, fuel: 1, msg: '废废眼睛都直了：“这辈子没见过这么多废料！”' }
        }
      ]
    },

    // === Zone 3: Final Zone · 静默之眼 ===
    {
      id: 'z3_silent_echo',
      zone: 3,
      title: '👁️ 静默回廊的最后记忆',
      body: '在奇点之眼的正前方，无数金色记忆立方体环绕着你们的巨舰。它映出了母星「摇篮-0」诞生之初的蓝图与主脑的致命弱点。',
      clue: true,
      choices: [
        {
          label: '吸收远古记忆并超频全船',
          sub: '获得 🧩 真相碎片 + 全船满血 + 1 枚超频芯片 + 60 废料',
          effect: {
            clue: 1,
            fullHeal: true,
            relic: true,
            scrap: 60,
            msg: '终极真相揭晓：只要粉碎「归零架构师」的左右连接舱，摇篮方舟协议就会把恒星彻底归还母星！'
          }
        },
        {
          label: '拆解回廊的黄金阵列武装自己',
          sub: '获得【🐝 蜂群无人机坞】+【🛡️ 护盾发生器】+【🤖 小弟工蜂站】',
          effect: { modules: ['drone_bay', 'shield', 'bot_bay'], msg: '获得了三套远古黄金级舱室！准备总攻！' }
        }
      ]
    },
    {
      id: 'z3_final_rally',
      zone: 3,
      title: '🚩 前代远征队的遗留补给仓',
      body: '前三支远征队在最后关头留下的应急补给仓正闪烁着蓝光：“后来者，带上我们的装备和伙伴，替我们回家！”',
      choices: [
        {
          label: '全盘接收前辈遗志（船员+芯片+满血）',
          sub: '招募 1 名新船员 + 1 枚芯片 + 全船满血',
          effect: { recruit: true, relic: true, fullHeal: true, msg: '全员士气拉满！这艘船承载着四代远征队的希望！' }
        },
        {
          label: '装满重火力模块决战 Boss',
          sub: '获得【🎯 电磁轨道炮】+【🚀 追踪导弹井】+ 60 废料',
          effect: { modules: ['railgun', 'missile'], scrap: 60, msg: '弹药库堆到天花板了，准备给 Boss 放烟花！' }
        }
      ]
    },
    {
      id: 'z3_time_shard',
      zone: 3,
      title: '⏳ 奇点边缘的时间裂隙',
      body: '一道时间裂隙中映出了你们出发前的母星港口，空间褶皱里漂浮着未曾损耗的顶级能源块。',
      choices: [
        {
          label: '抓取裂隙中的超导芯片',
          sub: '获得 1 枚超频芯片 + 75 废料 + 2 燃料',
          effect: { relic: true, scrap: 75, fuel: 2, msg: '时间裂隙馈赠了丰厚的决战补给！' }
        },
        {
          label: '复制两座蜂群与近防阵列',
          sub: '获得【🐝 蜂群无人机坞】+【🔫 近防点防炮】+ 全船满血',
          effect: { modules: ['drone_bay', 'pd'], fullHeal: true, msg: '全船防空与蜂群规模再次翻倍！' }
        }
      ]
    }
  ];

  // 7 种群敌小怪（横跨 4 大星域，含日冕火灵与奇点方碑）
  const SWARM_ENEMIES = {
    scout: {
      id: 'scout',
      name: '蜂群侦察机',
      hp: 24,
      radius: 13,
      speed: 80,
      color: '#ff6b9d',
      scrap: 3,
      fireCd: 2.7,
      damage: 7,
      behavior: 'strafe'
    },
    kamikaze: {
      id: 'kamikaze',
      name: '自爆撞击蜂',
      hp: 20,
      radius: 14,
      speed: 74,
      color: '#ff5938',
      scrap: 4,
      damage: 20,
      fireChance: 0.65,
      interceptable: true,
      behavior: 'kamikaze'
    },
    gunboat: {
      id: 'gunboat',
      name: '重装炮艇',
      hp: 58,
      radius: 18,
      speed: 45,
      color: '#ffbe3b',
      scrap: 6,
      fireCd: 2.4,
      damage: 11,
      missile: true,
      behavior: 'hover'
    },
    carrier: {
      id: 'carrier',
      name: '裂解母蜂',
      hp: 76,
      radius: 20,
      speed: 35,
      color: '#c084fc',
      scrap: 8,
      fireCd: 4.6,
      damage: 9,
      spawnsBoarder: true,
      behavior: 'hover'
    },
    asteroid: {
      id: 'asteroid',
      name: '碎星陨石',
      hp: 30,
      radius: 15,
      speed: 52,
      color: '#94a3b8',
      scrap: 3,
      damage: 16,
      interceptable: true,
      behavior: 'kamikaze'
    },
    solar_wisp: {
      id: 'solar_wisp',
      name: '日冕烈焰蜂',
      hp: 36,
      radius: 15,
      speed: 86,
      color: '#ff8822',
      scrap: 5,
      fireCd: 2.2,
      damage: 10,
      fireChance: 0.7,
      behavior: 'strafe'
    },
    monolith_orb: {
      id: 'monolith_orb',
      name: '静默奇点浮游炮',
      hp: 66,
      radius: 17,
      speed: 54,
      color: '#fde047',
      scrap: 8,
      fireCd: 2.0,
      damage: 13,
      behavior: 'hover'
    }
  };

  // 4 大星域 × 3 波群敌编队配置（前两波漫天弹幕清屏割草，第 3 波旗舰进场 + 护航！）
  const ZONE_WAVES = [
    // Zone 0: 远征残骸带
    [
      { title: 'WAVE 1 · 拾荒蜂群先遣队', spawns: ['scout', 'scout', 'scout', 'asteroid', 'scout', 'asteroid', 'scout'] },
      { title: 'WAVE 2 · 自爆蜂与炮艇编队', spawns: ['kamikaze', 'scout', 'gunboat', 'kamikaze', 'scout', 'asteroid', 'kamikaze', 'scout'] },
      { title: 'WAVE 3 · 海盗旗舰 + 护航编队', flagship: true, spawns: ['scout', 'scout', 'kamikaze', 'scout', 'kamikaze'] }
    ],
    // Zone 1: 霓虹自律星云
    [
      { title: 'WAVE 1 · 霓虹失控无人机群', spawns: ['scout', 'scout', 'gunboat', 'scout', 'kamikaze', 'scout', 'kamikaze', 'scout'] },
      { title: 'WAVE 2 · 裂解母蜂突击群', spawns: ['carrier', 'kamikaze', 'gunboat', 'scout', 'kamikaze', 'scout', 'gunboat', 'kamikaze'] },
      { title: 'WAVE 3 · 自律战舰 + 机群护航', flagship: true, spawns: ['scout', 'kamikaze', 'gunboat', 'kamikaze', 'scout'] }
    ],
    // Zone 2: 炽焰恒星日冕
    [
      { title: 'WAVE 1 · 日冕烈焰先遣群', spawns: ['solar_wisp', 'solar_wisp', 'kamikaze', 'solar_wisp', 'gunboat', 'solar_wisp', 'kamikaze'] },
      { title: 'WAVE 2 · 熔岩炮艇与母蜂潮', spawns: ['carrier', 'solar_wisp', 'kamikaze', 'gunboat', 'solar_wisp', 'kamikaze', 'gunboat', 'solar_wisp'] },
      { title: 'WAVE 3 · 日冕火炮旗舰 + 火灵群', flagship: true, spawns: ['solar_wisp', 'kamikaze', 'gunboat', 'solar_wisp', 'kamikaze'] }
    ],
    // Zone 3: Final Zone 静默之眼
    [
      { title: 'WAVE 1 · 静默哨戒浮游阵', spawns: ['monolith_orb', 'scout', 'kamikaze', 'monolith_orb', 'gunboat', 'kamikaze', 'scout'] },
      { title: 'WAVE 2 · 奇点圣殿总攻潮', spawns: ['carrier', 'monolith_orb', 'kamikaze', 'monolith_orb', 'kamikaze', 'solar_wisp', 'carrier'] },
      { title: 'WAVE 3 · 圣殿旗舰 + 奇点亲卫', flagship: true, spawns: ['monolith_orb', 'kamikaze', 'gunboat', 'monolith_orb', 'kamikaze'] }
    ]
  ];

  // 4 大星域专属模块化旗舰 + 终极 Boss 蓝图（全部支持结构切断解体！）
  const ENEMY_TEMPLATES = {
    pirate_scout: {
      name: '拾荒海盗快艇',
      zone: 0,
      rewardScrap: 42,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 105 },
        { x: 1, y: 1, type: 'laser', hp: 58 },
        { x: 3, y: 1, type: 'shield', hp: 58 }
      ]
    },
    pirate_wing: {
      name: '宽翼导弹劫掠舰',
      zone: 0,
      rewardScrap: 52,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 125 },
        { x: 1, y: 1, type: 'reactor', hp: 58 },
        { x: 0, y: 1, type: 'missile', hp: 62 },
        { x: 3, y: 1, type: 'shield', hp: 68 },
        { x: 4, y: 1, type: 'laser', hp: 58 }
      ]
    },
    swarm_carrier: {
      name: '残骸带裂解母巢',
      zone: 0,
      rewardScrap: 56,
      boarderInterval: 13,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 130 },
        { x: 2, y: 2, type: 'shield', hp: 68 },
        { x: 1, y: 1, type: 'laser', hp: 62 },
        { x: 3, y: 1, type: 'missile', hp: 68 }
      ]
    },
    nebula_cruiser: {
      name: '自律巡逻双联舰',
      zone: 1,
      rewardScrap: 68,
      boarderInterval: 11,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 155 },
        { x: 1, y: 1, type: 'laser', hp: 72 },
        { x: 1, y: 2, type: 'laser', hp: 72 },
        { x: 3, y: 1, type: 'shield', hp: 78 },
        { x: 4, y: 1, type: 'missile', hp: 72 }
      ]
    },
    nebula_fortress: {
      name: '电磁蜂巢战列艇',
      zone: 1,
      rewardScrap: 76,
      boarderInterval: 9.5,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 170 },
        { x: 2, y: 2, type: 'shield', hp: 88 },
        { x: 1, y: 1, type: 'reactor', hp: 68 },
        { x: 0, y: 1, type: 'missile', hp: 76 },
        { x: 3, y: 1, type: 'pd', hp: 72 },
        { x: 4, y: 1, type: 'laser', hp: 76 }
      ]
    },
    solar_dreadnought: {
      name: '日冕烈焰无畏舰',
      zone: 2,
      rewardScrap: 88,
      boarderInterval: 10,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 195 },
        { x: 2, y: 2, type: 'shield', hp: 98 },
        { x: 1, y: 1, type: 'reactor', hp: 78 },
        { x: 0, y: 1, type: 'missile', hp: 85 },
        { x: 0, y: 2, type: 'missile', hp: 85 },
        { x: 3, y: 1, type: 'laser', hp: 85 },
        { x: 4, y: 1, type: 'laser', hp: 85 }
      ]
    },
    solar_inferno: {
      name: '恒星虹吸焦土艇',
      zone: 2,
      rewardScrap: 94,
      boarderInterval: 9,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 205 },
        { x: 1, y: 1, type: 'shield', hp: 92 },
        { x: 0, y: 1, type: 'laser', hp: 85 },
        { x: 3, y: 1, type: 'reactor', hp: 78 },
        { x: 4, y: 1, type: 'missile', hp: 88 },
        { x: 2, y: 2, type: 'pd', hp: 80 }
      ]
    },
    silent_sentinel: {
      name: '静默圣殿护卫舰',
      zone: 3,
      rewardScrap: 105,
      boarderInterval: 10,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 225 },
        { x: 2, y: 2, type: 'shield', hp: 110 },
        { x: 1, y: 1, type: 'laser', hp: 92 },
        { x: 0, y: 1, type: 'laser', hp: 92 },
        { x: 3, y: 1, type: 'missile', hp: 95 },
        { x: 4, y: 1, type: 'missile', hp: 95 }
      ]
    },
    final_boss: {
      name: '👑 终极Boss · 归零架构师阵列',
      zone: 3,
      isBoss: true,
      rewardScrap: 250,
      boarderInterval: 9.5,
      rooms: [
        // 中央主脑与双联护盾
        { x: 3, y: 1, type: 'core', hp: 360 },
        { x: 3, y: 2, type: 'shield', hp: 130 },
        { x: 2, y: 2, type: 'shield', hp: 130 },
        // 左翼：咽喉能源舱连接双联导弹井（炸断 (2,1) 一举解体整个左翼！）
        { x: 2, y: 1, type: 'reactor', hp: 105 },
        { x: 1, y: 1, type: 'missile', hp: 110 },
        { x: 0, y: 1, type: 'missile', hp: 110 },
        // 右翼：咽喉近防舱连接双联激光阵（炸断 (4,1) 一举解体整个右翼！）
        { x: 4, y: 1, type: 'pd', hp: 105 },
        { x: 5, y: 1, type: 'laser', hp: 110 },
        { x: 6, y: 1, type: 'laser', hp: 110 }
      ]
    }
  };

  return {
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

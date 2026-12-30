/* ============================================================
 * 《星轨回响：母星远征号》核心配置、星域事件与「人味」垃圾话对话库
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
      maxHp: 220,
      cost: 0,
      mergeable: true,
      desc: '飞船 2×2 中央舰桥中枢，血量归零即坠毁！四周走廊可自由部署功能舱。'
    },
    laser: {
      id: 'laser',
      name: '脉冲激光舱',
      short: '激光',
      icon: '⚡',
      color: '#38e8ff',
      bg: '#102e4a',
      maxHp: 75,
      cost: 30,
      cooldown: 2.3,
      damage: 14,
      shieldMult: 2.0,
      mergeable: true,
      desc: '克制护盾。船员进驻射速翻倍；n+n并舱升级穿透联装光束！'
    },
    missile: {
      id: 'missile',
      name: '追踪导弹井',
      short: '导弹',
      icon: '🚀',
      color: '#ff7847',
      bg: '#42201b',
      maxHp: 70,
      cost: 35,
      cooldown: 3.6,
      damage: 24,
      fireChance: 0.48,
      mergeable: true,
      desc: '无视护盾直炸舱室且易引燃。n+n并舱变身齐射蜂巢！'
    },
    pd: {
      id: 'pd',
      name: '近防点防炮',
      short: '近防',
      icon: '🔫',
      color: '#42f59b',
      bg: '#123b2c',
      maxHp: 80,
      cost: 28,
      cooldown: 1.05,
      mergeable: true,
      desc: '自动半空拦截敌方导弹与弹幕！n+n并舱大幅提升拦截频率。'
    },
    shield: {
      id: 'shield',
      name: '护盾发生器',
      short: '护盾',
      icon: '🛡️',
      color: '#639bff',
      bg: '#172b59',
      maxHp: 85,
      cost: 34,
      shieldCap: 35,
      regen: 5.5,
      mergeable: true,
      desc: '提供全船蓝盾。船员进驻极速回盾，n+n并舱扩容护盾穹顶。'
    },
    reactor: {
      id: 'reactor',
      name: '聚变能源舱',
      short: '能源',
      icon: '⚙️',
      color: '#ffbe3b',
      bg: '#423310',
      maxHp: 75,
      cost: 32,
      haste: 0.14,
      mergeable: true,
      desc: '全船充能加速！船员进驻额外注入 +30% 过载电力。'
    },
    repair: {
      id: 'repair',
      name: '纳米维修舱',
      short: '维修',
      icon: '🔧',
      color: '#7ef9ff',
      bg: '#153b42',
      maxHp: 80,
      cost: 30,
      cooldown: 2.8,
      heal: 10,
      mergeable: true,
      desc: '自动修补相邻格；船员进驻派出无人机全船抢修并降温！'
    },
    maglev: {
      id: 'maglev',
      name: '磁浮走廊',
      short: '滑轨',
      icon: '🚄',
      color: '#b794ff',
      bg: '#2a1d4f',
      maxHp: 90,
      cost: 15,
      mergeable: false,
      desc: '造价便宜的加厚通道，船员经过时移速 +120%！'
    }
  };

  const CREW_TEMPLATES = {
    cat: {
      id: 'cat',
      name: '阿橘',
      role: '暴躁炮手猫',
      emoji: '🐱',
      color: '#ff9b42',
      earType: 'cat',
      speed: 1.9,
      repairMult: 1.0,
      weaponMult: 1.35,
      shieldMult: 1.0,
      combatPower: 14,
      fireImmune: false,
      desc: '进武器舱额外 +35% 充能与暴击，讨厌被拉去干杂活。'
    },
    raccoon: {
      id: 'raccoon',
      name: '废废',
      role: '抠门浣熊技师',
      emoji: '🦝',
      color: '#9db4c9',
      earType: 'raccoon',
      speed: 2.25,
      repairMult: 2.1,
      weaponMult: 1.0,
      shieldMult: 1.05,
      combatPower: 12,
      fireImmune: false,
      desc: '灭火与修舱速度翻倍！胶带修飞船大师。'
    },
    fox: {
      id: 'fox',
      name: '莉莉丝',
      role: '毒舌领航狐',
      emoji: '🦊',
      color: '#ff667a',
      earType: 'fox',
      speed: 2.75,
      repairMult: 1.15,
      weaponMult: 1.05,
      shieldMult: 1.5,
      combatPower: 11,
      fireImmune: false,
      desc: '全船最快跑酷手！进护盾/能源舱收益极高。'
    },
    bot: {
      id: 'bot',
      name: '铁盒',
      role: '冷幽默防暴机',
      emoji: '🤖',
      color: '#63e2ff',
      earType: 'bot',
      speed: 1.65,
      repairMult: 1.4,
      weaponMult: 1.1,
      shieldMult: 1.0,
      combatPower: 26,
      fireImmune: true,
      desc: '免疫火焰灼伤！单挑登舰机械虫的绝对王者。'
    }
  };

  // 人味垃圾话对话库：按事件触发 & 角色性格区分
  const BANTER = {
    launch: [
      { who: 'cat', text: '引擎点火了！母星那帮老头说这趟九死一生，那剩下的十分之一归我。' },
      { who: 'raccoon', text: '出发前我把走廊螺丝又拧了半圈，多出来三个零件，应该不重要吧。' },
      { who: 'fox', text: '路线图画好了。先说好，要是迷路了算舰长决策失误。' }
    ],
    merge: {
      cat: [
        '漂亮，终于不用拿滋水枪跟对面礼尚往来了！',
        '隔墙一拆，这炮台口径看着就顺眼多了！',
        'n+n 并舱才是浪漫，等会让我站这儿爽两把！'
      ],
      raccoon: [
        '两间房打通了！我连承重墙都锯了，放心，拿工字钢顶着呢。',
        '合体完成！虽然看起来违章建筑感很强，但功率翻倍啊！'
      ],
      fox: [
        '空间利用率不错嘛，至少不用让我满船找开关了。',
        '这大通间挺宽敞，等会着火了跑起来也方便。'
      ],
      bot: [
        '检测到违章扩建。评估结果：火力显著上升，批准通过。'
      ]
    },
    weld: {
      raccoon: [
        '右边焊缝别用力靠，我缠了三圈工业胶带，撑到下个星域问题不大。',
        '新舱室焊上了！别问哪来的，太空捡垃圾不丢人。'
      ],
      cat: [
        '越拼越大了，咱们这船再焊下去要成太空违建城寨了。',
        '给力！多焊点炮，少焊点花里胡哨的。'
      ],
      fox: [
        '新模块上线。希望重心别偏到转弯漂移。'
      ],
      bot: [
        '船体拓扑结构已更新。新增舱室气密性：大概 98.4%。'
      ]
    },
    longRun: {
      raccoon: [
        '舰长，把舱室焊在十里开外，是想让我顺便跑个半马吗？',
        '喘死了……下个空间站求买条磁浮滑轨行不行！'
      ],
      cat: [
        '路这么长！等我跑过去黄花菜都凉了！',
        '腿都要跑细了，下次把炮台贴着核心焊！'
      ],
      fox: [
        '还好我腿快，换铁盒来跑这趟估计船都炸完了。'
      ],
      bot: [
        '检测到长距离折返跑。建议优化舰内动线，或给本机加装轮滑。'
      ]
    },
    dragOffGun: {
      cat: [
        '我是炮手！炮手懂吗！拿灭火器算加班费不？',
        '再让我补一炮啊——好好好我灭我灭，尾毛都焦了！'
      ]
    },
    fire: {
      cat: [
        '着火了着火了！谁把辣椒酱打翻在电路板上了？！',
        '好烫！这火再烧下去我直接变烤橘猫！'
      ],
      raccoon: [
        '别烧我新焊的模块！那可是花真金白银买的！',
        '灭火器呢！谁把灭火器拿去冰可乐了？！'
      ],
      fox: [
        '温馨提示，咱船上暖气好像开太大了。',
        '起火了，哪位勇士去当一下消防员？'
      ],
      bot: [
        '当前舱室温度 420°C。友情提示：碳基同事请勿入内，会变烤串。'
      ]
    },
    shieldBreak: {
      fox: [
        '护盾提前下班了，祝大家骨骼结实。',
        '护盾碎了！现在全靠船壳硬度硬抗！'
      ],
      cat: [
        '盾没了？没事，最好的防御就是把对面扬了！'
      ],
      raccoon: [
        '我的宝贝装甲板啊！轻点打！修一次很贵的！'
      ],
      bot: [
        '护盾归零。已为全员开启祈祷模式。'
      ]
    },
    enemyWingBreak: {
      raccoon: [
        '轻点炸轻点炸！那块破铁皮漂走了，还能拆俩螺母呢！',
        '喔！对面机翼直接断了！这波拆迁办满分！'
      ],
      cat: [
        '哈哈哈哈！一炮截肢！看它还拿啥跟我对轰！',
        '干得漂亮！直接把对面拆成零件大礼包！'
      ],
      fox: [
        '结构切断成功，对面现在飞起来估计得画圆圈了。'
      ],
      bot: [
        '目标失去结构连通性。正在欣赏优美的太空解体。'
      ]
    },
    boarder: {
      bot: [
        '检测到未购票乘客。正在执行物理退票。',
        '机械虫登舰？同行见面，分外眼红。'
      ],
      cat: [
        '哪来的大铁蟑螂！滚出我的炮舱！'
      ],
      raccoon: [
        '别咬我电线！那根线我刚接好的！'
      ],
      fox: [
        '有不速之客进屋了，铁盒或者阿橘去招呼一下！'
      ]
    },
    emp: {
      fox: [
        '星云放电了！无人舱室掉线，快派人过去拍两下重启！'
      ],
      raccoon: [
        'EMP 闪了一下！老祖宗传下来的拍机器大法该上场了！'
      ],
      bot: [
        '电磁脉冲干扰。我的风扇转出了电音节拍。'
      ]
    },
    swarmWave: {
      cat: [
        '好多小苍蝇！全炮门自由开火，看我把天打成烟花！',
        '冲过来的那批交给我，双联激光教它们做机！'
      ],
      raccoon: [
        '漫天都是会飞的废料！全打下来够我焊三层装甲板了！',
        '近防炮别省子弹，那些自爆蜂撞上来修船超贵的！'
      ],
      fox: [
        '雷达屏幕红成一片了，舰长，准备享受弹幕清屏吧。'
      ],
      bot: [
        '敌方集群接近。火力覆盖模式已就绪，祝对方好运。'
      ]
    },
    kamikazeWarn: {
      raccoon: [
        '喂！那个冒红光的自爆蜂冲着咱船撞过来了！快拦截！'
      ],
      cat: [
        '想跟我同归于尽？先问问我炮口答不答应！'
      ],
      fox: [
        '自爆机群来袭，近防炮和导弹该加班了。'
      ],
      bot: [
        '检测到高能撞击轨迹。建议提前将其物理气化。'
      ]
    },
    zone2: [
      { who: 'fox', text: '进入【霓虹自律星云】。注意这里的闪电会让无人舱室短路。' },
      { who: 'raccoon', text: '哇，紫得跟老家夜市灯牌似的……等等，那些失控无人机好像冲咱来了！' }
    ],
    zone3: [
      { who: 'fox', text: '我们到了……【Final Zone · 静默之眼】。雷达上除了那座巨型阵列，什么都没有。' },
      { who: 'cat', text: '管它什么远古真相，挡在母星活路前面，照拆不误！' }
    ],
    bossIntro: [
      { who: 'bot', text: '识别到最高级信号：【归零架构师】。它正在抽取母星恒星的能量。' },
      { who: 'fox', text: '先集火拆掉它的左右外翼！一旦打断连接舱，它的弹幕阵列就会解体！' }
    ],
    victory: [
      { who: 'cat', text: '拆光了！母星的太阳保住了！回去必须给我加双份罐头！' },
      { who: 'fox', text: '……干完这一票，母星要是不批十年带薪年假，我就把船开去度假。' }
    ]
  };

  const ZONES = [
    {
      id: 0,
      name: '远征残骸带',
      badge: '☄️ Zone 1 · 远征残骸带',
      bgTop: '#081229',
      bgBot: '#040814',
      nebulaColor: 'rgba(56, 145, 255, 0.14)',
      hazard: 'meteor',
      hazardDesc: '周期性小陨石袭来（近防炮可拦截）',
      subtitle: '前代远征舰队的坟场，散落着未寄出的黑匣子与拾荒海盗。'
    },
    {
      id: 1,
      name: '霓虹自律星云',
      badge: '⚡ Zone 2 · 霓虹自律星云',
      bgTop: '#1c0c36',
      bgBot: '#070618',
      nebulaColor: 'rgba(204, 62, 255, 0.18)',
      hazard: 'emp',
      hazardDesc: '间歇电磁脉冲瘫痪无人舱室（派船员进舱立刻重启）',
      subtitle: '被高能电磁雾笼罩的古老自动化防线，失控机械群仍在巡逻。'
    },
    {
      id: 2,
      name: '静默之眼 (Final Zone)',
      badge: '👁️ Final Zone · 静默之眼',
      bgTop: '#1f180b',
      bgBot: '#07060a',
      nebulaColor: 'rgba(255, 200, 75, 0.18)',
      hazard: 'lock',
      hazardDesc: '空间坍缩波会干扰孤立小舱室，n+n 并舱更具韧性',
      subtitle: '银河深处的纯白奇点，母星恒星熄灭的终极秘密就在前方。'
    }
  ];

  // 深空奇遇事件库（包含母星秘密真相碎片！）
  const EVENTS = [
    {
      id: 'blackbox_1',
      zone: 0,
      title: '📡 漂流的二号远征舰残骸',
      body: '一艘涂着母星徽记的旧型号残骸在碎石中翻滚。它的反应堆并未中弹，而是从内部被手动引爆了——仿佛前辈们在故意封锁身后的航道。',
      clue: true,
      choices: [
        {
          label: '强行接舷读取黑匣子',
          sub: '获得 🧩 真相碎片 + 35 废料，随机 1 舱室轻微受损',
          effect: { clue: 1, scrap: 35, hullDamage: 18, msg: '黑匣子最后一条录音：“别相信恒星老化论……静默之眼是活的！”' }
        },
        {
          label: '只拆外层完好的激光炮',
          sub: '安全获得 1 个【脉冲激光舱】模块 + 15 废料',
          effect: { module: 'laser', scrap: 15, msg: '废废三分钟拆下了一门状态不错的激光炮！' }
        }
      ]
    },
    {
      id: 'escape_pod',
      zone: 0,
      title: '🆘 闪烁的民用逃生舱',
      body: '雷达截获微弱的喵喵摩斯电码。一个小巧的逃生舱卡在小行星裂缝里，舱门上贴着“内有暴躁维修工”的贴纸。',
      choices: [
        {
          label: '消耗 1 燃料小心拖曳救援',
          sub: '招募新船员（或若已满员则获 55 废料 + 全船修血）',
          effect: { fuel: -1, recruit: true, scrap: 20, msg: '舱门弹开，新伙伴抖了抖灰尘：“终于来人了，我快把应急压缩饼干啃吐了！”' }
        },
        {
          label: '投递信号标并回收周边废铁',
          sub: '稳定获得 40 废料 + 1 燃料',
          effect: { scrap: 40, fuel: 1, msg: '回收了一批高品质合金板。' }
        }
      ]
    },
    {
      id: 'emp_archive',
      zone: 1,
      title: '⚡ 失控自律灯塔的加密日志',
      body: '星云深处悬着一座巨大的黄金中继塔。它并没有向你们开火，而是在不断向银河中心传输着某种极其熟悉的光谱——那是母星太阳的光谱！',
      clue: true,
      choices: [
        {
          label: '切入频段截获全部真相',
          sub: '获得 🧩 真相碎片 + 1 个随机高级模块（消耗 1 燃料）',
          effect: { clue: 1, fuel: -1, randomModule: true, msg: '日志破译：“摇篮-0 不是普通星球，而是旧纪元的方舟。主脑正在抽干它的恒星以启动全星系格式化！”' }
        },
        {
          label: '趁机白嫖中继塔备用电容',
          sub: '获得 1 个【聚变能源舱】 + 25 废料',
          effect: { module: 'reactor', scrap: 25, msg: '废废顺手薅走了一座还能冒火星的聚变电容！' }
        }
      ]
    },
    {
      id: 'smuggler_cat',
      zone: 1,
      title: '🕶️ 星云黑市走私船',
      body: '一艘拼得歪七扭八的走私船闪烁着霓虹灯：“哟，也是自己焊船的同行？给我 30 废料，我把压箱底的狠货卖给你，或者免费给你修船。”',
      choices: [
        {
          label: '花 30 废料盲盒换军火',
          sub: '获得【追踪导弹井】+【磁浮走廊】各 1 个',
          effect: { scrap: -30, modules: ['missile', 'maglev'], msg: '走私贩竖起大拇指：“把导弹井并排拼一起，效果包你满意！”' }
        },
        {
          label: '让他帮忙把船体免费补满',
          sub: '全船所有舱室耐久恢复 100% + 1 燃料',
          effect: { fullHeal: true, fuel: 1, msg: '船体焕然一新，连阿橘炮台上的焦痕都刷了新漆！' }
        }
      ]
    },
    {
      id: 'silent_echo',
      zone: 2,
      title: '👁️ 静默回廊的最后记忆',
      body: '在 Final Zone 的门槛前，无数发光的记忆立方体环绕着飞船。其中一个映出了第一代母星建设计划的蓝图——以及主脑「归零架构师」的致命弱点。',
      clue: true,
      choices: [
        {
          label: '吸收远古记忆并校准武器',
          sub: '获得 🧩 真相碎片 + 全船满血 + 50 废料',
          effect: { clue: 1, fullHeal: true, scrap: 50, msg: '真相大白：只要击碎「归零架构师」的外翼连接舱，它的星体虹吸协议就会永久瓦解！' }
        },
        {
          label: '拆解周围的黄金防护装甲',
          sub: '获得【护盾发生器】+【近防点防炮】各 1 个',
          effect: { modules: ['shield', 'pd'], msg: '获得了两套古老但崭新的防御舱室！' }
        }
      ]
    }
  ];

  // 敌舰蓝图模板：全都是可被「结构切断」的 2D 拼接舰！
  const ENEMY_TEMPLATES = {
    pirate_scout: {
      name: '拾荒海盗快艇',
      zone: 0,
      rewardScrap: 38,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 95 },
        { x: 1, y: 1, type: 'laser', hp: 55 },
        { x: 3, y: 1, type: 'shield', hp: 55 }
      ]
    },
    pirate_wing: {
      name: '宽翼导弹劫掠舰',
      zone: 0,
      rewardScrap: 48,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 115 },
        { x: 1, y: 1, type: 'reactor', hp: 55 },
        { x: 0, y: 1, type: 'missile', hp: 60 }, // 打爆 (1,1) 会让 (0,1) 直接解体漂走！
        { x: 3, y: 1, type: 'shield', hp: 65 },
        { x: 4, y: 1, type: 'laser', hp: 55 }    // 打爆 (3,1) 会让 (4,1) 直接解体！
      ]
    },
    swarm_carrier: {
      name: '残骸带裂解母巢',
      zone: 0,
      rewardScrap: 52,
      boarderInterval: 13,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 120 },
        { x: 2, y: 2, type: 'shield', hp: 65 },
        { x: 1, y: 1, type: 'laser', hp: 60 },
        { x: 3, y: 1, type: 'missile', hp: 65 }
      ]
    },
    nebula_cruiser: {
      name: '自律巡逻双联舰',
      zone: 1,
      rewardScrap: 62,
      boarderInterval: 11,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 145 },
        { x: 1, y: 1, type: 'laser', hp: 70 },
        { x: 1, y: 2, type: 'laser', hp: 70 }, // 敌方也会 n+n 并舱！
        { x: 3, y: 1, type: 'shield', hp: 75 },
        { x: 4, y: 1, type: 'missile', hp: 70 }
      ]
    },
    nebula_fortress: {
      name: '电磁蜂巢战列艇',
      zone: 1,
      rewardScrap: 72,
      boarderInterval: 9.5,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 160 },
        { x: 2, y: 2, type: 'shield', hp: 85 },
        { x: 1, y: 1, type: 'reactor', hp: 65 },
        { x: 0, y: 1, type: 'missile', hp: 75 },
        { x: 3, y: 1, type: 'pd', hp: 70 },
        { x: 4, y: 1, type: 'laser', hp: 75 }
      ]
    },
    silent_sentinel: {
      name: '静默圣殿护卫舰',
      zone: 2,
      rewardScrap: 85,
      boarderInterval: 10,
      rooms: [
        { x: 2, y: 1, type: 'core', hp: 185 },
        { x: 2, y: 2, type: 'shield', hp: 95 },
        { x: 1, y: 1, type: 'laser', hp: 80 },
        { x: 0, y: 1, type: 'laser', hp: 80 },
        { x: 3, y: 1, type: 'missile', hp: 85 },
        { x: 4, y: 1, type: 'missile', hp: 85 }
      ]
    },
    final_boss: {
      name: '👑 终极Boss · 归零架构师阵列',
      zone: 2,
      isBoss: true,
      rewardScrap: 200,
      boarderInterval: 9.5,
      rooms: [
        // 中央主脑与双联护盾
        { x: 3, y: 1, type: 'core', hp: 280 },
        { x: 3, y: 2, type: 'shield', hp: 110 },
        { x: 2, y: 2, type: 'shield', hp: 110 },
        // 左翼：咽喉能源舱连接双联导弹井（炸断 (2,1) 可一举解体整个左翼！）
        { x: 2, y: 1, type: 'reactor', hp: 90 },
        { x: 1, y: 1, type: 'missile', hp: 95 },
        { x: 0, y: 1, type: 'missile', hp: 95 },
        // 右翼：咽喉近防舱连接双联激光阵（炸断 (4,1) 可解体整个右翼！）
        { x: 4, y: 1, type: 'pd', hp: 90 },
        { x: 5, y: 1, type: 'laser', hp: 95 },
        { x: 6, y: 1, type: 'laser', hp: 95 }
      ]
    }
  };

  // 群敌波次小怪定义（一舰战群敌 × 弹幕清屏！）
  const SWARM_ENEMIES = {
    scout: {
      id: 'scout',
      name: '蜂群侦察机',
      hp: 24,
      radius: 13,
      speed: 78,
      color: '#ff6b9d',
      scrap: 2,
      fireCd: 2.8,
      damage: 7,
      behavior: 'strafe'
    },
    kamikaze: {
      id: 'kamikaze',
      name: '自爆撞击蜂',
      hp: 20,
      radius: 14,
      speed: 72,
      color: '#ff5938',
      scrap: 3,
      damage: 20,
      fireChance: 0.65,
      interceptable: true, // 近防炮可半空点射拦截！
      behavior: 'kamikaze'
    },
    gunboat: {
      id: 'gunboat',
      name: '重装炮艇',
      hp: 58,
      radius: 18,
      speed: 44,
      color: '#ffbe3b',
      scrap: 5,
      fireCd: 2.5,
      damage: 11,
      missile: true,
      behavior: 'hover'
    },
    carrier: {
      id: 'carrier',
      name: '裂解母蜂',
      hp: 72,
      radius: 20,
      speed: 34,
      color: '#c084fc',
      scrap: 7,
      fireCd: 4.8,
      damage: 9,
      spawnsBoarder: true,
      behavior: 'hover'
    },
    asteroid: {
      id: 'asteroid',
      name: '碎星陨石',
      hp: 30,
      radius: 15,
      speed: 50,
      color: '#94a3b8',
      scrap: 2,
      damage: 16,
      interceptable: true,
      behavior: 'kamikaze'
    }
  };

  // 各星域 3 波群敌编队配置（前两波弹幕清屏割草，第 3 波旗舰进场 + 护航群敌！）
  const ZONE_WAVES = [
    // Zone 0: 远征残骸带
    [
      { title: 'WAVE 1 · 拾荒蜂群先遣队', spawns: ['scout', 'scout', 'scout', 'asteroid', 'scout', 'asteroid'] },
      { title: 'WAVE 2 · 自爆蜂与炮艇编队', spawns: ['kamikaze', 'scout', 'gunboat', 'kamikaze', 'scout', 'asteroid', 'kamikaze'] },
      { title: 'WAVE 3 · 海盗旗舰 + 护航编队', flagship: true, spawns: ['scout', 'scout', 'kamikaze', 'scout'] }
    ],
    // Zone 1: 霓虹自律星云
    [
      { title: 'WAVE 1 · 失控巡逻无人机群', spawns: ['scout', 'scout', 'gunboat', 'scout', 'kamikaze', 'scout', 'kamikaze'] },
      { title: 'WAVE 2 · 裂解母蜂突击群', spawns: ['carrier', 'kamikaze', 'gunboat', 'scout', 'kamikaze', 'scout', 'gunboat'] },
      { title: 'WAVE 3 · 自律战舰 + 机群护航', flagship: true, spawns: ['scout', 'kamikaze', 'gunboat', 'kamikaze'] }
    ],
    // Zone 2: Final Zone 静默之眼
    [
      { title: 'WAVE 1 · 静默哨戒阵列', spawns: ['gunboat', 'scout', 'kamikaze', 'gunboat', 'scout', 'kamikaze', 'scout'] },
      { title: 'WAVE 2 · 圣殿蜂巢总攻', spawns: ['carrier', 'kamikaze', 'gunboat', 'kamikaze', 'carrier', 'scout', 'kamikaze'] },
      { title: 'WAVE 3 · 圣殿旗舰 + 亲卫机群', flagship: true, spawns: ['gunboat', 'kamikaze', 'scout', 'kamikaze'] }
    ]
  ];

  return {
    ROOM_TYPES,
    CREW_TEMPLATES,
    BANTER,
    ZONES,
    EVENTS,
    ENEMY_TEMPLATES,
    SWARM_ENEMIES,
    ZONE_WAVES
  };
})();

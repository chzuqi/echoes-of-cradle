# 🌍 星轨回响：母星远征号 (*Echoes of Cradle*)

2D 即时制模块化造船 × 船员跑酷协同 × 一舰战群敌弹幕清屏肉鸽（竖屏 9:16 网页可玩原型）。

- 🎮 **在线试玩（GitHub Pages）**：https://chzuqi.github.io/echoes-of-cradle/
- 📘 **策划文档**：[GDD.md](./GDD.md)

## 核心玩法特性

- **38 格星舰大甲板 + 2×2 中央舰桥核心**：内置星舰轮廓、外装甲与双发离子推进器，未安装功能舱的内部格子自动生成船员通行走廊。
- **船坞自由拖放 + `n+n` 同系并舱**：底栏模块可直接拖进（或点放）船体走廊，船内舱室可随时拖动移位/换位或拖出收回；相邻同系功能舱自动打通隔墙升级为双联/重型大舱，1 名船员即可全额超频。
- **一舰战群敌 × 波次清屏 + 旗舰拆翼**：每场遭遇战迎战 3 波群敌机队（蜂群侦察机、自爆撞击蜂、重装炮艇、裂解母蜂、碎星陨石），关底迎战可被**结构切断解体**的模块化旗舰与终极 Boss「归零架构师」。
- **即时船员跑动 + 0.25x 子弹时间**：战斗中按住船员拖拽划线自动进入 0.25x 战术慢动作，派猫猫/浣熊/狐狸/防暴机器人沿走廊奔跑超频、回盾、灭火、打虫，自带实时吐槽气泡。
- **零外部依赖**：纯原生 HTML5 Canvas 2D + CSS + JavaScript + Web Audio 合成音效，双击 `index.html` 即可运行。

## 本地运行与在家同步维护

```bash
# 克隆仓库
git clone https://github.com/chzuqi/echoes-of-cradle.git
cd echoes-of-cradle

# 直接用浏览器打开 index.html，或启动任意本地静态服务
npx serve .
```

## 目录结构

```text
echoes-of-cradle/
├── index.html      # 竖屏 9:16 入口页与 HUD / 通讯栏 / 调试面板
├── style.css       # 深空霓虹蓝图 UI 与拖放预览样式
├── GDD.md          # 游戏设计文档
└── src/
    ├── data.js     # 舱室/船员/星域/事件/群敌波次/旗舰蓝图与垃圾话库
    ├── audio.js    # 零依赖 Web Audio 科幻合成音效
    ├── ship.js     # ShipGrid 引擎（大船体自动走廊 / Flood Fill 并舱 / BFS 寻路 / 结构切断）
    └── game.js     # 主循环、船坞拖放、2D 星图、波次群敌战斗与 Canvas 渲染
```

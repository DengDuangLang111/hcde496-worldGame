# First Thing VR - Multiplayer

一个基于 Three.js + React 的多人 VR 文字联想游戏。玩家在沉浸式 3D 环境中轮流说出脑海中浮现的第一个词，词语以发光球体的形式汇聚到中心平台，形成视觉化的"思维链"。

## 项目概览

### 游戏流程

1. **选择头像** - 玩家从 8 个可选头像中选择一个代表自己
2. **等待房间** - 等待所有玩家（含 AI 玩家）准备就绪
3. **游戏进行** - 轮流输入词语（支持键盘输入和语音识别），每轮限时 5 秒
4. **选人机制** - 你的回合结束后，通过点击 3D 场景中的玩家卡片选择下一位发言者

### 核心特性

- Three.js 3D 沉浸式场景（粒子系统、动态光照、雾效）
- 词语球体（MetaBall）物理吸引与合并动画
- 玩家卡片悬浮动画 + 倒计时可视化
- Web Speech API 语音输入支持
- 射线拾取（Raycasting）实现 3D 玩家选择交互
- AI 玩家自动应答逻辑

## 技术栈

| 技术 | 用途 |
|------|------|
| React 18 | UI 组件化 & 状态管理 |
| Three.js | 3D 场景渲染 |
| Vite | 构建工具 & 开发服务器 |
| Web Speech API | 浏览器原生语音识别 |

## 项目结构

```
first-thing-vr-multiplayer-react/
├── index.html                      # 入口 HTML
├── package.json                    # 依赖与脚本
├── vite.config.js                  # Vite 配置
├── README.md                       # 项目文档
└── src/
    ├── main.jsx                    # React 入口
    ├── App.jsx                     # 根组件 - 游戏状态机
    ├── App.css                     # 全局样式
    ├── utils/
    │   └── constants.js            # 常量、配色、头像、工具函数
    ├── hooks/
    │   └── useSpeechRecognition.js # 语音识别 Hook
    ├── three/
    │   └── VRScene.js              # Three.js 场景类（封装全部 3D 逻辑）
    └── components/
        ├── AvatarSelection/        # 头像选择页
        │   ├── AvatarSelection.jsx
        │   └── AvatarSelection.css
        ├── WaitingRoom/            # 等待房间
        │   ├── WaitingRoom.jsx
        │   └── WaitingRoom.css
        ├── GameView/               # 游戏主视图（Three.js + HUD）
        │   ├── GameView.jsx
        │   └── GameView.css
        └── ExitDialog/             # 退出确认弹窗
            ├── ExitDialog.jsx
            └── ExitDialog.css
```

## 架构设计

### 状态管理

`App.jsx` 作为顶层状态机，管理三个游戏阶段：

```
avatar_selection → waiting → playing
```

- **avatar_selection**: 渲染 `<AvatarSelection>`, 用户选择头像后回调触发状态切换
- **waiting**: 渲染 `<WaitingRoom>`, AI 玩家自动 ready, 全部就绪后进入游戏
- **playing**: 渲染 `<GameView>`, 接管全部游戏逻辑

### Three.js 集成

`VRScene` 是一个纯 JS 类，不依赖 React。通过 `useRef` + `useEffect` 在 `GameView` 中管理其生命周期：

```jsx
// GameView.jsx
const containerRef = useRef(null);
const vrSceneRef = useRef(null);

useEffect(() => {
  const vrScene = new VRScene(containerRef.current);
  vrScene.init();
  vrSceneRef.current = vrScene;
  return () => vrScene.dispose();  // 清理
}, []);
```

这样做的好处：
- Three.js 渲染循环独立于 React 渲染周期，不会互相干扰
- 通过 `dispose()` 方法确保资源正确释放
- 游戏逻辑通过回调函数（如 `onPlayerSelected`）与 React 状态双向通信

### 自定义 Hook

`useSpeechRecognition` 封装了 Web Speech API：
- 自动检测浏览器支持情况
- 提供 `startListening` / `stopListening` 控制
- 通过 `transcript` 状态暴露识别结果
- 组件卸载时自动清理

## 快速开始

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 预览构建结果
npm run preview
```

## 浏览器要求

- 推荐 Chrome / Edge（语音识别需要 Web Speech API 支持）
- 需要 WebGL 支持（Three.js 渲染）

## 与原版的对比

| 维度 | 原版（单文件 HTML） | React 版 |
|------|---------------------|----------|
| 文件数 | 1 个（~2000 行） | 17 个文件，按职责拆分 |
| 状态管理 | 全局变量 | React useState + props |
| 3D 场景 | 全局函数 | 封装为 VRScene 类 |
| 样式 | 内联 `<style>` | 组件级 CSS 文件 |
| 语音识别 | 内联逻辑 | 独立 Hook |
| 可维护性 | 低 | 高 - 组件化、关注点分离 |
| 可扩展性 | 低 | 高 - 易于添加新组件/功能 |

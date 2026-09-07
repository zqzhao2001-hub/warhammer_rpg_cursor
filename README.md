# 黄金王座之影 · Shadow of the Golden Throne

一个由 AI 驱动的战锤 40K 虚拟桌面跑团（VTT）平台。

## 特性

- **12 个可选时代**：从 M-60 天堂之战到 M42 黑暗帝国晚期
- **30+ 阵营**：帝国 / 混沌 / 异形 / 特殊历史阵营
- **AI GM + Skills**：AI 掌控剧情，可调用 30+ 系统 Skill（掷骰、腐蚀度、亚空间危险、NPC 生成…）
- **D100 判定**（Dark Heresy 2e 风格）：9 大属性、成功等级、义怒连击
- **腐蚀度 / 理智 / 灵能反噬** 完整系统
- **亚空间回溯**（Echo of the Warp）：按难度分配回溯次数
- **经验之书**（Tome of Legacy）：角色死亡后跨战役传承
- **Grimdark UI**：哥特式金黑红审美 + 亚空间特效 + 审判庭彩蛋

## 快速开始

```bash
npm install
cp .env.example .env
# 编辑 .env 填入你的 AI API 配置
npm run dev
```

## 技术栈

- Vite + React 18 + TypeScript
- TailwindCSS 3
- Zustand + Immer
- React Router 6
- Framer Motion

## AI 接入

支持任意 **OpenAI Chat Completions 兼容 + Function Calling** 接口：

- OpenAI GPT-4o / 4o-mini
- Claude (通过兼容网关)
- DeepSeek
- Kimi / 月之暗面
- 通义千问
- 豆包

在 `.env` 配置 3 项即可：`VITE_AI_ENDPOINT`、`VITE_AI_KEY`、`VITE_AI_MODEL`。

## 目录结构

```
src/
├── ai/                  # AI 客户端 + Skills 定义 + System Prompt
├── components/          # 可复用 UI 组件
├── data/                # 时代 / 阵营等静态数据
├── routes/              # 页面路由
├── store/               # Zustand 状态管理
├── systems/             # 骰子 / 回溯 / 经验之书 等核心系统
└── types/               # TypeScript 类型定义
```

## 许可

Warhammer 40,000 及相关商标归 Games Workshop Limited 所有。
本项目为粉丝用爱发电，非商业用途。

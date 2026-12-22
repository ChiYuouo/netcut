<div align="center">

# NetCut

**运行在 Cloudflare Workers + D1 上的端到端加密云剪贴板**

输入同一个名称即可跨设备同步多个便签。内容在浏览器完成加密后再上传，支持密码保护、原子阅后即焚、本地草稿防丢与 PWA 安装。

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white)
![Cloudflare D1](https://img.shields.io/badge/Cloudflare-D1-F38020?style=flat-square&logo=sqlite&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-4.7-E36002?style=flat-square)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat-square)
![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg?style=flat-square)

</div>

---

## 核心特性

- **浏览器端加密**：原生 Web Crypto API，使用随机 `salt` + `PBKDF2-SHA-256`（600,000 次）+ `AES-256-GCM`，并将 `noteId` 绑定为 AAD。会话内缓存派生密钥，计算全程在浏览器完成，不消耗 Cloudflare CPU。
- **密码保护与鉴权**：通过 HKDF 隔离派生加密密钥与 `X-Auth-Token`，设密后读写删均需校验令牌，服务端仅保存其 `SHA-256` 哈希。
- **原子阅后即焚**：服务端使用 `DELETE ... RETURNING` 原子读取并立即销毁，防止链接预加载或并发重复查看。
- **多标签与并发控制**：同一名称下支持多便签页、乐观锁冲突检测（`409`），底部实时显示工作区容量占用（加密前约 `384 KB`）。
- **防丢与高频交互**：手动上云 + 本地草稿暂存与恢复、最近访问快捷入口、`Ctrl+S` / `Cmd+S` 保存、二维码分享与 `.txt` 导出。
- **PWA & 零运维**：支持安装到桌面与手机主屏幕（`/api/*` 永不缓存）；前后端同源部署在单一 Worker + D1，内置每日 Cron 自动清理过期数据（支持 `1 小时 / 1 天 / 3 天 / 7 天 / 阅后即焚`）。

---

## 加密与安全

```text
  noteId (+ 可选密码) + 16B 随机 salt
                  │
                  ▼  PBKDF2-SHA-256 (600,000 次，浏览器本地)
             256-bit 主密钥
                  │
        ┌─────────┴─────────┐  HKDF-SHA-256
        ▼                   ▼
   AES-256-GCM 密钥     auth_token (32B)
   (仅留在浏览器)        │  SHA-256
        │                   ▼
        ▼              服务端 auth_hash
    密文 + IV ─────►  Cloudflare D1
```

- 默认同源部署，统一附带 `Referrer-Policy: no-referrer`、`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY` 与严格 `Content-Security-Policy`（含 `manifest-src 'self'`、`worker-src 'self'`）。
- 敏感内容请设置访问密码或使用随机名称；设密与阅后即焚工作区不会写入本地明文草稿。
- 若面向公网开放，建议在 Cloudflare 控制台为 `/api/*` 开启 WAF Rate Limiting。

---

## 部署到你的 Cloudflare

只需一个 Cloudflare 账号（免费版即可运行）和 Node.js `20.19+`（运行单元测试需 `22.6+`）：

### 1. 安装依赖并创建配置

```bash
npm ci
cp wrangler.example.jsonc wrangler.jsonc
```

> Windows PowerShell 可使用：`Copy-Item wrangler.example.jsonc wrangler.jsonc`

### 2. 登录并创建 D1 数据库

```bash
npx wrangler login
npx wrangler d1 create netcut-notes
```

将终端输出的 `database_id` 填入 `wrangler.jsonc`：

```jsonc
{
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "netcut-notes",
      "database_id": "替换为你的 database_id"
    }
  ]
}
```

### 3. 初始化远程数据库并部署

```bash
npm run db:migrate:remote
npm run check
npm run deploy
```

部署完成后会输出 Worker 地址，也可在 Cloudflare 控制台绑定自定义域名。

### 后续更新

```bash
npm run db:migrate:remote  # 仅在新增 migrations/ 时需要
npm run check
npm run deploy
```

### 使用 Git 自动部署（可选）

如果通过 Cloudflare Workers 的 Git 集成自动构建（无需把 `wrangler.jsonc` 提交到仓库）：

1. 在 Worker 的 **Settings → Builds → Build variables** 中添加 `D1_DATABASE_ID`（填入你的 D1 `database_id`，建议加密保存）。
2. 将 **Build command** 设为 `npm run build:ci`，**Deploy command** 保持 `npx wrangler deploy`。

> 首次部署前仍需在本地执行一次 `npm run db:migrate:remote` 初始化数据库表结构；若后续新增 `migrations/`，也需手动执行迁移。

---

## 本地开发与常用命令

```bash
npm run db:migrate:local
npm run dev
```

启动后访问 `http://127.0.0.1:8787`。

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 构建前端并启动本地 Worker + D1 服务 |
| `npm run preview:frontend` | 仅启动 Vite 前端热更新预览 |
| `npm run typecheck` | 执行客户端与 Worker 类型检查 |
| `npm test` | 运行加解密、Worker API、草稿、最近访问与容量测试 |
| `npm run build` | 构建前端产物至 `dist/` |
| `npm run build:ci` | 从 `D1_DATABASE_ID` 生成 `wrangler.jsonc` 并执行构建（用于 CI） |
| `npm run check` | 类型检查 + 生产构建 |
| `npm run deploy` | 构建并部署到 Cloudflare Workers |

---

## 技术栈

| 领域 | 选型 |
| --- | --- |
| 前端 | React 19、TypeScript、React Router 7、Zustand 5 |
| 界面 | Tailwind CSS 4、Radix UI、Sonner、Lucide React、`qrcode.react` |
| 后端与存储 | Cloudflare Workers、Hono 4、Cloudflare D1、Cron Triggers |
| 工具 | Vite 8、Wrangler 4、Node Test Runner |

---

## API 概览

| 方法与路径 | 说明 |
| --- | --- |
| `GET /api/health` | 健康检查 |
| `POST /api/notes` | 创建新便签（`id` 已存在返回 `409`） |
| `GET /api/notes/:id` | 读取公开密文；设密或阅后即焚仅返回元数据 |
| `POST /api/notes/:id/access` | 校验令牌并获取密文；阅后即焚将原子销毁 |
| `PUT /api/notes/:id` | 创建或更新便签，支持乐观锁与密码鉴权 |
| `DELETE /api/notes/:id` | 校验密码令牌后彻底删除工作区 |

---

## 项目结构

```text
netcut/
├── migrations/
│   └── 0001_create_notes.sql    # D1 表结构与索引
├── public/                      # manifest.webmanifest、sw.js 与 PWA 图标
├── src/
│   ├── index.ts                 # Worker + Hono API 与 Cron 清理
│   └── client/
│       ├── api.ts               # API 封装与错误类型
│       ├── components/          # 顶栏、编辑器、侧栏、弹窗与 ui/ 原语
│       ├── store/               # Zustand 工作区状态
│       ├── utils/               # 加解密缓存、草稿、最近访问、容量与时间工具
│       └── views/               # 首页与工作台
├── tests/                       # 核心单元测试
├── index.html
├── package.json
└── wrangler.example.jsonc
```

---

## 开源协议

本项目基于 [GNU Affero General Public License v3.0 (AGPL-3.0)](./LICENSE) 开源。

Copyright (C) 2026 ChiYuouo

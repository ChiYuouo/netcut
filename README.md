<div align="center">

# NetCut

**运行在 Cloudflare Workers + D1 上的端到端加密云剪贴板**

输入同一个专属名称即可跨设备同步多个便签；内容在浏览器完成加密后再上传，支持密码保护、原子阅后即焚与多端并发冲突检测。

![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white)
![Cloudflare D1](https://img.shields.io/badge/Cloudflare-D1-F38020?style=flat-square&logo=sqlite&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-4.7-E36002?style=flat-square)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)

</div>

---

## 核心特性

- **浏览器端加密**：基于原生 Web Crypto API，使用每条记录独立的随机 `salt` + PBKDF2-SHA-256（600,000 次迭代）+ AES-256-GCM，并将 `noteId` 绑定为认证附加数据（AAD）。
- **HKDF 密钥隔离与写删鉴权**：由主密钥通过 HKDF 隔离派生加密密钥与服务端鉴权令牌（`X-Auth-Token`）；设置密码后，读取密文、修改、覆盖或销毁均需校验令牌，服务端仅保存其 `SHA-256` 哈希。
- **服务端原子阅后即焚**：支持无密码确认弹窗与密码解锁双重防护，通过 `DELETE ... RETURNING` 在服务端原子读取并立即销毁记录，防止链接预加载或并发重复读取。
- **乐观锁并发控制**：保存时携带版本号，多设备同时编辑触发冲突（`409`）时提示「拉取云端最新」或「覆盖云端（强制保存）」。
- **多便签工作区与顺手交互**：同一名称下支持多标签页、自定义便签标题、`Ctrl+S` / `Cmd+S` 快捷保存、未保存离开提醒、一键复制与二维码分享、文件导出与彻底销毁工作区。
- **边缘无服务器零运维**：前后端同源部署在单一 Cloudflare Worker，数据存于 D1，内置每日 Cron 自动清理过期便签（最长保留 7 天，支持 `1 小时 / 1 天 / 3 天 / 7 天 / 阅后即焚`）。

---

## 加密与安全设计

```text
  noteId (+ 可选密码) + 16B 随机 salt
                  │
                  ▼  PBKDF2-SHA-256 (600,000 次)
             256-bit 主密钥
                  │
        ┌─────────┴─────────┐  HKDF-SHA-256
        ▼                   ▼
   AES-256-GCM 密钥     auth_token (32B)
   (仅留在浏览器)        │  SHA-256
        │                   ▼
        ▼              服务端 auth_hash
   密文 + IV ──────►  Cloudflare D1
```

- **同源收敛与安全响应头**：API 默认同源访问，统一附带 `Referrer-Policy: no-referrer`、`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY` 与严格 `Content-Security-Policy`。
- **请求体与大小保护**：单次加密内容上限 `512 KB`（请求体上限 `600 KB`），前端预检与服务端校验双重拦截。
- **安全边界说明**：
  - 未设置访问密码时，仅凭名称即可跨设备读取和修改；**敏感信息请务必设置访问密码**或使用高熵随机名称。
  - 若面向公网开放部署，建议在 Cloudflare 控制台为 `/api/*` 按需配置 WAF Rate Limiting 规则以防在线枚举与暴力试错。

---

## 技术栈

| 领域 | 选型 |
| --- | --- |
| 前端框架 | React 19、TypeScript、React Router 7、Zustand 5 |
| 样式与组件 | Tailwind CSS 4、Radix UI（含 Sheet 移动端抽屉）、Sonner（Toast）、Lucide React、`qrcode.react` |
| 边缘后端 | Cloudflare Workers、Hono 4 |
| 数据存储 | Cloudflare D1（SQLite）+ Workers Cron Triggers |
| 构建工具 | Vite 8、Wrangler 4 |

---

## 快速开始（本地开发）

### 环境要求

- Node.js `20.19` 或更高版本
- Cloudflare 账号（用于后续部署或远程 D1 操作）

### 1. 安装依赖并生成本地配置

`wrangler.jsonc` 已被 `.gitignore` 忽略，不会提交到版本库：

```powershell
npm.cmd ci
Copy-Item wrangler.example.jsonc wrangler.jsonc
```

### 2. 初始化本地 D1 数据库并启动服务

```powershell
npm.cmd run db:migrate:local
npm.cmd run dev
```

启动后访问 `http://127.0.0.1:8787`（包含完整前端页面与 Worker API）。如果只需要调试前端界面样式，也可运行：

```powershell
npm.cmd run preview:frontend
```

---

## 部署到 Cloudflare

### 首次部署

1. 登录 Cloudflare：

```powershell
npx wrangler login
```

2. 创建你的 D1 数据库：

```powershell
npx wrangler d1 create netcut-notes
```

3. 复制 `wrangler.example.jsonc` 为 `wrangler.jsonc`（如已创建可跳过），将命令输出的 `database_id` 填入 `wrangler.jsonc`：

```jsonc
{
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "netcut-notes",
      "database_id": "替换为新创建数据库的 ID"
    }
  ]
}
```

4. 应用远程数据库迁移并构建部署：

```powershell
npm.cmd run db:migrate:remote
npm.cmd run check
npm.cmd run deploy
```

部署完成后，终端会输出 Worker 访问地址（可在 Cloudflare 控制台绑定自定义域名）。

### 后续更新

- **普通代码更新**：

```powershell
npm.cmd run check
npm.cmd run deploy
```

- **新增了 `migrations/` 迁移文件时**，请先执行远程迁移再部署：

```powershell
npm.cmd run db:migrate:remote
npm.cmd run deploy
```

---

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm.cmd run dev` | 构建前端并启动本地 Workers + D1 开发服务（`127.0.0.1:8787`） |
| `npm.cmd run preview:frontend` | 仅启动 Vite 前端热更新预览（`127.0.0.1:5173`） |
| `npm.cmd run typecheck` | 执行 `tsc --noEmit` 类型检查 |
| `npm.cmd test` | 运行加解密与 Worker API 单元测试 |
| `npm.cmd run build` | 执行 Vite 生产构建，输出至 `dist/` |
| `npm.cmd run check` | 依次执行类型检查与生产构建 |
| `npm.cmd run db:migrate:local` | 对本地 D1 应用数据库迁移 |
| `npm.cmd run db:migrate:remote` | 对远程 D1 应用数据库迁移 |
| `npm.cmd run deploy` | 构建并部署至 Cloudflare Workers |

---

## API 概览

| 方法与路径 | 说明 |
| --- | --- |
| `GET /api/health` | 健康检查 |
| `GET /api/notes/:id` | 读取公开便签密文；受密码保护或阅后即焚便签仅返回元数据（`locked: true`），不销毁数据 |
| `POST /api/notes/:id/access` | 校验 `X-Auth-Token` 并获取受保护密文；若为阅后即焚则通过 `DELETE ... RETURNING` 原子销毁 |
| `PUT /api/notes/:id` | 创建或更新便签，支持乐观锁（`expected_version` / `force`）与密码鉴权校验 |
| `DELETE /api/notes/:id` | 校验密码令牌后彻底删除云端工作区 |

---

## 项目结构

```text
netcut/
├── migrations/
│   └── 0001_create_notes.sql          # Cloudflare D1 表结构与索引初始化脚本
├── src/
│   ├── index.ts                       # Cloudflare Worker + Hono API 与 Cron 清理入口
│   └── client/
│       ├── api.ts                     # 前端 API 封装与错误类型
│       ├── App.tsx                    # 路由与全局 Toaster 配置
│       ├── styles.css                 # Tailwind 与动效样式变量
│       ├── components/                # Header、EditorPane、Sidebar、PasswordDialog、MobileActionSheet 与 ui/ 原语
│       ├── store/                     # Zustand 工作区与标签状态管理
│       ├── utils/                     # Web Crypto 加解密、HKDF 派生与时间格式化
│       └── views/                     # 首页（HomeView）与工作台（WorkspaceView）
├── index.html                         # 前端页面入口
├── package.json                       # 依赖与脚本定义
└── wrangler.example.jsonc             # Wrangler 部署配置模板
```

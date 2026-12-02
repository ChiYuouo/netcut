# NetCut

NetCut 是一个运行在 Cloudflare Workers + D1 上的私密云剪贴板。输入同一个专属名称即可进入同一工作区；内容会在浏览器加密后再上传。

## 功能

- 浏览器端 AES-256-GCM 加密：独立随机 salt + PBKDF2-SHA-256（600,000 次迭代），并通过 HKDF 隔离派生加密密钥与服务端鉴权令牌（服务端仅存储鉴权哈希，不接触明文与加密密钥）。
- 密码保护与写删鉴权：受保护便签未通过令牌校验时服务端不返回密文，修改、覆盖或删除均需校验密码，支持修改与移除密码。
- 服务端原子阅后即焚：首次打开需确认（或输入密码解锁），通过服务端 `DELETE ... RETURNING` 原子读取并销毁。
- 多设备乐观锁冲突检测：检测到云端版本更新时提示拉取最新内容或强制覆盖。
- 多便签工作区、分享链接、二维码、文本复制与下载。
- 编辑优先的桌面与移动端界面，统一同源收敛与安全响应头（`Referrer-Policy: no-referrer`、CSP 等）。

> 安全提示：未设置访问密码时，仅凭名称即可跨设备读写；敏感内容请务必设置访问密码。如用于公网开放部署，建议在 Cloudflare 控制台为 `/api/*` 按需配置 WAF Rate Limiting 防暴力试错。

## 开发

### 环境要求

- Node.js 20.19 或更高版本
- Cloudflare 账号

安装依赖并基于模板创建本地配置文件（`wrangler.jsonc` 已被 `.gitignore` 忽略，不会提交到仓库）：

~~~powershell
npm.cmd ci
Copy-Item wrangler.example.jsonc wrangler.jsonc
~~~

应用本地数据库迁移：

~~~powershell
npm.cmd run db:migrate:local
~~~

启动完整本地服务：

~~~powershell
npm.cmd run dev
~~~

页面和 API 默认位于 http://127.0.0.1:8787。

仅预览前端界面：

~~~powershell
npm.cmd run preview:frontend
~~~

## 检查与构建

~~~powershell
npm.cmd run check
~~~

## 部署到 Cloudflare

首次部署时，先登录 Cloudflare：

~~~powershell
npx wrangler login
~~~

创建你自己的 D1 数据库：

~~~powershell
npx wrangler d1 create netcut-notes
~~~

命令会输出 `database_id`。若尚未创建 `wrangler.jsonc`，先复制 `wrangler.example.jsonc` 为 `wrangler.jsonc`，再将 `<YOUR_D1_DATABASE_ID>` 替换为新创建数据库的 ID（`wrangler.jsonc` 不会被 Git 跟踪）：

~~~jsonc
{
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "netcut-notes",
      "database_id": "替换为新创建数据库的 ID"
    }
  ]
}
~~~

应用远程数据库迁移并部署：

~~~powershell
npm.cmd run db:migrate:remote
npm.cmd run deploy
~~~

部署完成后，终端会显示 Worker 的访问地址。

### 后续更新

普通代码修改：

~~~powershell
npm.cmd run check
npm.cmd run deploy
~~~

如果本次增加了 migrations 目录中的迁移文件（例如本次升级至 v3 的 `0006_add_security_and_versioning.sql`），必须先执行远程迁移再部署：

~~~powershell
npm.cmd run db:migrate:remote
npm.cmd run deploy
~~~


## 项目结构

~~~text
src/          React 前端、Worker API 与加密工具
migrations/   Cloudflare D1 数据库迁移
~~~

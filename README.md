# 黑河·藏踪公网版

这个版本使用校园园林风格地图、人物小人绘制、约 60 FPS 本地移动、远端位置平滑和分散的躲藏者出生区。房间大厅支持玩家选择捉捕者或躲藏者，每局需 1 名捉捕者与至少 1 名躲藏者；更新 worker.js 并重新部署会沿用原有 workers.dev 地址。

### Cloudflare 部署

这个仓库现在使用 Cloudflare Worker + Durable Objects 保存房间状态，支持 2–4 人通过 4G/5G 联机，不需要 Render 或 Firebase。

### GitHub 自动部署

连接 GitHub 自动部署后，更新仓库根目录的 `worker.js`、`wrangler.toml`、`package.json` 和 `README.md` 即会触发 Cloudflare 发布；确认部署成功即可，原有 `workers.dev` 地址不变。若仓库尚未连接自动部署，则在 Cloudflare 手动执行一次 `npx wrangler deploy`。

```text
https://heihe-hide-seek-public.<你的账号>.workers.dev
```

### 游戏中填写

在新版 APK 点击「创建房间」或「加入房间」，填写：

- Cloudflare Worker 地址：上面的 `workers.dev` 地址
- 房间号：例如 `HEIHE`
- 昵称
- 游戏时长

所有玩家填写同一个 Worker 地址和房间号即可通过 4G/5G 联机。

新版角色选择接口需要使用包含 `/api/role` 的 Worker。提交或更新 GitHub 仓库后，Cloudflare 自动部署完成即可，无须再次手动点击部署；随后安装兼容签名的新版 APK。

### 房间保留与更新说明

新版 APK 使用本机稳定玩家身份。关闭或切到后台时只停止连接、不退出房间；重新打开游戏会自动恢复上次的房间和位置。只有点击游戏里的「退出房间」才会从房间名单移除。

要启用自动恢复与大厅选身份，Cloudflare 必须部署最新版 `worker.js`。GitHub 自动部署完成后安装新版 APK，即可在大厅选择身份。

### 浏览器健康检查

把地址后面加上：

```text
/health
```

如果返回 JSON 或页面能打开，说明地址可访问。房间接口为 `/api/state?room=HEIHE`。

### 本地检查

```bash
npx wrangler deploy
```

`server.js` 仍保留作旧版本地 Node 服务；Cloudflare 部署入口是 `worker.js`。

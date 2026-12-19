# 黑河·藏踪公网版

这个版本使用校园园林风格地图、人物小人绘制、约 60 FPS 本地移动、远端位置平滑和分散的躲藏者出生区。更新 worker.js 并重新部署会沿用原有 workers.dev 地址。

### Cloudflare 部署

这个仓库现在使用 Cloudflare Worker + Durable Objects 保存房间状态，支持 2–4 人通过 4G/5G 联机，不需要 Render 或 Firebase。

### GitHub 页面填写

仓库：`yononzy/heihe-hide-seek-public`

```text
项目名称：heihe-hide-seek-public
构建命令：留空
部署命令：npx wrangler deploy
```

点击「部署」。仓库根目录的 `wrangler.toml` 会自动读取 `worker.js`，首次部署会创建房间状态存储。完成后复制 Cloudflare 给出的：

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

新版房间支持稳定设备身份：退出应用或退到后台不会退房，下次打开会自动重连并恢复位置；点游戏中的「退出房间」才删除该成员。启用此行为需要把最新版 `worker.js` 提交到 GitHub，并让 Cloudflare Worker 完成一次重新部署。

### 房间保留与更新说明

新版 APK 使用本机稳定玩家身份。关闭或切到后台时只停止连接、不退出房间；重新打开游戏会自动恢复上次的房间和位置。只有点击游戏里的「退出房间」才会从房间名单移除。

要启用自动恢复，Cloudflare 必须部署包含 `clientId` 恢复和 `/api/leave` 清理逻辑的最新版 `worker.js`。更新 GitHub 根目录的 `worker.js` 后，在 Cloudflare 的 Worker 页面点「重新部署」；同时安装与当前签名兼容的最新版 APK。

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

# 黑河·藏踪公网版

## Cloudflare 部署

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
https://heihe-hide-seek.<你的账号>.workers.dev
```

### 游戏中填写

在新版 APK 点击「创建房间」或「加入房间」，填写：

- Cloudflare Worker 地址：上面的 `workers.dev` 地址
- 房间号：例如 `HEIHE`
- 昵称
- 游戏时长

所有玩家填写同一个 Worker 地址和房间号即可通过 4G/5G 联机。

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

# 黑河·藏踪公网联机版

这是一个可部署到 GitHub + Render 的公网房间服务。部署成功后，安卓 APK 和浏览器都可以通过同一个 HTTPS 地址，在 4G/5G 下进入同一个房间。

## 一、上传 GitHub

在 GitHub 新建一个空仓库，例如 `heihe-hide-seek-public`，然后在本目录执行：

```bash
git init
git add .
git commit -m "黑河藏踪公网联机版"
git branch -M main
git remote add origin https://github.com/[你的账号]/heihe-hide-seek-public.git
git push -u origin main
```

也可以直接在 GitHub 网页中上传本目录中的全部文件：

- `server.js`
- `index.html`
- `package.json`
- `render.yaml`

## 二、Render 部署

1. 打开 https://render.com
2. 使用 GitHub 登录。
3. 点击 **New → Web Service**。
4. 选择刚才的 GitHub 仓库。
5. 设置如下：

| 项目 | 值 |
|---|---|
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Plan | Free |
| Health Check Path | `/health` |

6. 点击 **Create Web Service**。
7. 等待部署完成，得到地址：

```text
https://你的服务名.onrender.com
```

首次访问免费服务可能需要等待几十秒唤醒。

## 三、安卓游戏使用

重新安装公网版 APK 后：

1. 点击「创建房间」或「加入房间」。
2. Render 公网地址填：

```text
https://你的服务名.onrender.com
```

3. 房间号例如：`HEIHE`。
4. 所有玩家使用同一个 Render 地址和房间号。
5. 房主进入房间后点击开始游戏。

不需要填写手机 IP，不需要同一 Wi‑Fi，不需要开放手机端口。4G、5G、不同城市网络都可以连接到 Render 服务。

## 四、部署前本地验证

```bash
npm start
curl http://127.0.0.1:4173/health
curl -X POST http://127.0.0.1:4173/api/join \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data 'room=HEIHE&name=测试玩家'
```

`/health` 返回 `{"ok":true}` 即代表服务启动正常。

## 注意

Render Free 服务重启后，内存里的房间会清空；房间数据只用于实时对局，不保存账号和密码。

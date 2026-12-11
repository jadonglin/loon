# Loon 抓 Cookie 自动推送青龙面板插件

> 开启本插件 → 打开对应 App/网页 → 登录 → Loon 弹窗「抓到 XX Cookie」→ 自动写入 Loon 持久化 → 手动触发或定时推送到青龙环境变量。

## 一、它能解决什么

原来的流程：开抓包 → 开 App 登录 → 关抓包 → 历史记录里翻请求 → 手动复制 → 手动粘到青龙。
现在：装好插件后，**开 App 登录一下就行**，Loon 自动匹配域名、提取 Cookie/Token、弹通知。之后一键（或定时）推送到青龙的对应环境变量。

## 二、插件覆盖的任务（与《青龙任务配置指南》对应）

| 任务 | App/网站 | 匹配域名 | 提取内容 | 青龙变量 |
|------|---------|---------|---------|---------|
| 中国移动云盘 | 中国移动云盘 App | `authTokenRefresh.do` / `caiyun.feinno.com` / `yj.139cm.com` | Authorization 头 | `ydyp_ck` |
| 东方烟草报 | 东方烟草报 App | `eapp.eastobacco.com` | POST body 中 token | `dfycToken` |
| 北京现代 | 北京现代 App | `app.beijing-hyundai.com.cn` | Authorization / token 头 | `BJXD` |
| 夸克网盘 | 夸克 App | `drive-m.quark.cn/1/clouddrive/act/growth/reward` | 整段带参 URL | `COOKIE_QUARK` |
| 得物 | 得物 App | `app.dewu.com/api` | x-auth-token 头（去 Bearer） | `dwck` |
| 摩托范 | 摩托范 App | `api.58moto.com` | token + uid（`#` 连接） | `mtf` |
| 蔚来 | 蔚来 App / nio.cn | `app.nio.com` / `nio.cn` | authorization 头（去 Bearer） | `weilai` |
| 奇瑞汽车 | 奇瑞汽车 App | `uaa2c.chery.cn` | 响应 JSON 中 access_token | `chery` |
| 360 社区 | bbs.360.cn | `bbs.360.cn` | Cookie 头 | `BBS360_COOKIE` |
| 什么值得买 | smzdm.com | `smzdm.com` | Cookie 头（须含 user=） | `SMZDM_COOKIE` |
| V2EX | v2ex.com | `v2ex.com` | Cookie 头（须含 A2=） | `V2EX_COOKIE` |
| 飞牛社区 | fnnas.com | `fnnas.com` | Cookie 头（须含 bbs_sid） | `FAMMI_COOKIE` |
| 恩山论坛 | right.com.cn | `right.com.cn` | Cookie 头 | `ENSHAN_COOKIE` |
| 有道云笔记 | note.youdao.com | `note.youdao.com` | Cookie 头（须含 YNOTE_SESS） | `YOUDAO_COOKIE` |
| 爱奇艺 | iqiyi.com | `iqiyi.com` | Cookie 头 | `IQIYI_COOKIE` |

> 注：B 站/贴吧/百度网盘等 Sitoi 库任务走 `config.json` 而非环境变量，插件抓了也推不进去，未收录。微信小程序类约 140 个任务依赖 wx_server 中转、不走 Cookie，也不适用本插件。

## 三、安装步骤

1. **Loon → 配置 → 插件 → 安装插件**，粘贴 `loon_ql_cookie.plugin` 全文（或填你的 GitHub raw 链接）。
2. 首次安装后 Loon 会弹出插件的两个配置项，按需填写：
   - `ql_url`：青龙地址，如 `http://192.168.2.10:5700`（**不要带末尾斜杠**）
   - `ql_token`：青龙 OpenAPI 的 token。获取方法：青龙面板 → 系统设置 → 应用凭证 → 新建应用，权限勾选「环境变量」，把生成的 `client_id` 和 `client_secret` 用 `client_id:client_secret` 格式拼接（或直接用 token 接口换出的 token 值）
3. **Loon → 配置 → MitM**：确认已安装并信任 Loon CA 证书，且「SSL解密主机名」包含插件里的 `hostname` 列表（插件安装时会自动追加）。iOS 15+ 需在 设置 → 通用 → 关于本机 → 证书信任设置 里手动开启对 Loon CA 的完全信任。
4. 重启 Loon（或重载配置）。

## 四、日常使用流程

1. 打开 Loon（正常运行即可，无需手动开「抓包」开关——插件用的是 MitM 劫持，只要 Loon 在跑就生效）。
2. 打开对应 App / 网页，登录（或刷新一下「我的」页面）。
3. Loon 弹通知：「✅ 已捕获 北京现代 token（第 N 次）」。Cookie 存在 Loon 持久化里，**重复登录会自动更新**，多账号自动按捕获顺序编号追加。
4. 推送到青龙，两种方式任选：
   - **手动**：Loon → 配置 → 插件 → 「青龙Cookie同步」点开关旁的 ⚙️ → 「立即同步到青龙」。
   - **自动**：插件自带 cron（默认每天 09:30），到点自动把 Loon 里存的所有 Cookie 合并写入青龙对应环境变量（已存在的变量是**追加**多账号，不是覆盖）。

## 五、GitHub 仓库结构（建议）

```
loon-ql-cookie/
├── loon_ql_cookie.plugin          # 主插件（http-request/response 重写 + cron + Argument 配置面板）
├── scripts/
│   ├── ql_cookie_capture.js       # 抓包脚本：域名匹配 → 提取 → 存持久化 → 即时推青龙
│   └── ql_sync.js                 # 定时兜底同步：全量读持久化 → 批量 upsert 青龙环境变量
├── README.md                      # 本文件
└── LICENSE
```

发布方法（本机已有 git 时）：

```bash
cd E:/workbuddy/work/loon-cookie-plugin
git init && git add . && git commit -m "init: loon cookie capture to qinglong"
gh repo create loon-ql-cookie --public --source=. --push
# 或手动：GitHub 建仓库后 git remote add origin <url> && git push -u origin main
```

插件内脚本地址已全部指向 `jadonglin`，推送后即可安装。

发布后，插件安装链接用 raw 地址：
`https://raw.githubusercontent.com/jadonglin/loon-ql-cookie/main/loon_ql_cookie.plugin`

## 六、安全提醒

- `ql_token` 存在 Loon 配置里，等于青龙面板的写权限凭证，**不要把带真实 token 的插件/配置截图或提交到公开仓库**。插件里默认值留空，token 只填在你手机本地的 Loon 配置中。
- GitHub 仓库里只放插件模板与脚本，不放任何真实 Cookie/token。
- 青龙建议专门为同步建一个只有「环境变量」权限的应用凭证，最小权限原则。

## 七、常见问题

- **弹窗没出现？** 检查 MitM 是否对该域名生效（Loon → 调试 → 请求历史，看目标域名是否显示解密图标）；App 有 SSL Pinning 时 Loon 抓不到（同 Stream 的限制）。
- **推送到青龙失败 401？** token 过期或格式不对。推荐直接填 `client_id:client_secret`，脚本会自动先换 token 再调用。
- **同一个 App 想抓两个号？** 退出当前账号 → 登录第二个号 → 再刷新一次页面。两次捕获会以 `&` 拼接进同一个变量。
- **想重新抓？** Loon → 配置 → 插件 → ⚙️ → 「清空全部已捕获 Cookie」，然后重新登录一次。

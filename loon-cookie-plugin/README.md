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
| 什么值得买 | smzdm.com | `smzdm.com` | Cookie 头（须含 `sess=`；按 `smzdm_id` 去重，同一账号只留 1 段） | `SMZDM_COOKIE` |
| V2EX | v2ex.com | `v2ex.com` | Cookie 头（须含 A2=） | `V2EX_COOKIE` |
| 飞牛社区 | fnnas.com | `fnnas.com` | Cookie 头（须含 bbs_sid） | `FAMMI_COOKIE` |
| 恩山论坛 | right.com.cn | `right.com.cn` | Cookie 头 | `ENSHAN_COOKIE` |
| 有道云笔记 | note.youdao.com | `note.youdao.com` | Cookie 头（须含 YNOTE_SESS） | `YOUDAO_COOKIE` |
| 爱奇艺 | iqiyi.com | `iqiyi.com` | Cookie 头 | `IQIYI_COOKIE` |
| 九号出行 | 九号出行 App | `cn-cbu-gateway.ninebot.com` | Authorization 头 + deviceId | `NINEBOT` |
| 滴滴 | 滴滴出行 App | `game.xiaojukeji.com` | body 中 uid+token | `ddgyToken` |
| 美团 | 美团 App | `*.meituan.com` / `*.meituan.cn` / `*.meituan.net` | 请求头 token（Ag 开头，也兼容 Cookie 的 token= 与 Authorization） | `meituanCookie` |
| 今日头条极速版 | 今日头条极速版 App | `*.snssdk.com` / `*.toutiaoapi.com` | 请求头 Cookie（须含 ssid/sessionid/sid_tt/uid_tt/open_id 等登录态） | `jrttjsbHeader`（+ 自动附 `jrttjsbUA`） |
| 高德地图 | 高德地图 App | `m5.amap.com` / `m5-zb.amap.com` / `dache.amap.com` | **响应体** `content.uid`/`content.adiu` + 请求头 `sessionid` → JSON | `GD_Val` |
| 喜马拉雅极速版 | 喜马拉雅极速版 App | `*.ximalaya.com` / `*.ximalaya.cn` | 请求头 Cookie（须同时含 `1&_token=` 与 `1&_device=`） | `XMLY_SPEED_COOKIE` |
| 小豆苗 | 小豆苗 App | `*.yeemiao.com` | 请求头 `token` | `XDM_Header` |
| 网易新闻 | 网易新闻 App | `c.m.163.com/uc/api/sign/v2/commit` | 请求头 JSON + body（登录态在 `User-tk`/`User-id`，不一定有 Cookie） | `NETEASE_NEWS_COOKIE` + `NETEASE_NEWS_BODY` |
| 春风摩托 | 春风摩托 App | `c.cfmoto.com/jv/user/user_info` | 请求头 Cookie + 响应体 `data.id` → JSON 数组 `{userId,avatar,token,userName}` | `cfmoto_data` |
| 阿里云社区 | developer.aliyun.com | `developer.aliyun.com/developer/api/my/user/getUser` | 整段 Cookie（须含 `login_aliyunid`/`tfstk` 等） | `aliyunWeb_data`（`@` 分隔） |
| 柠季 | 柠季小程序 | `pos.meituan.com/api/v1/crm/frontend/campaign/display` | 请求头 `x-token` + `campaignid` + 响应体 `cardInfo.cardId` | `ningji_data`（JSON 数组） |
| 吉利汽车 | 吉利汽车 App | `app.geely.com/my/getActionPost` | 请求头 `token` + `devicesn` | `geely_val`（`{"token","devicesn"}`） |
| 沃尔沃汽车 | 沃尔沃 App | `apigateway.digitalvolvo.com/app/iam/api` | 响应体 `data.refreshToken` | `volvo_val`（`{"refreshToken"}`） |
| 极氪汽车 | 极氪 App | `api-gw-toc.zeekrlife.com/zeekrlife-app-user` | 请求头 `authorization`（含 Bearer） | `zeekr_val`（`{"authorization"}`） |
| 星星充电 | 星星充电小程序 | `gateway.starcharge.com/.../starPoint/sign` | 请求头 `authorization` + `userid` + `x-uid` | `HISENSE_CPS`（`jwt,userId,wxopenId`） |
| hifini | hifini.com | `*.hifini.com` | Cookie 头（须含 `bbs_token=`） | `hifini_KEY` |
| 哔哩哔哩漫画 | 哔哩哔哩漫画 App | `app.bilibili.com/x/v2/account/myinfo` | 头 `x-bili-mid` + Cookie 的 `SESSDATA` + URL `access_key` | `BILI_COMICS_CHECKIN`（`{account:{uid:{cookie,access_key}}}`） |
| 建行生活 | 建行生活 App | `yunbusiness.ccb.com/(clp_coupon\|clp_service)/txCtrl?txcode=(A3341A038\|autoLogin)` | `A3341A038` 请求体+`mid` 头；`autoLogin` 头 `deviceid`/`mbc-user-agent`+body | `JHSH_BODY` + `JHSH_LOGIN_INFO`（`\|` 分隔） |
| 永旺 Aeon | 永旺小程序 | `api.aeonbuy.com/.../silentWechatMiniLogin` | 响应体 `data{mobile,token,nickname}` | `aeon_data`（JSON 数组） |
| 万达智慧商业 | 万达小程序 | `www.wandawic.com/api/wic-member-application/api/user/queryUser` | 请求头 `wic-member-token` + 响应体 `data.userId` | `wdzhsy_token`（JSON 数组） |
| 顺丰速运 | 顺丰速运 App / 微信小程序 | **`mcs-mimp-web.sf-express.com`**（只认会员业务域） | 请求头 Cookie 中只抽 `sessionId` + `_login_mobile_`（必填）、`_login_user_id_`、`suuid`（可选）→ `sessionId=xxx; _login_mobile_=xxx; _login_user_id_=xxx`；丢弃 `HWWAFSESID`/`HWWAFSESTIME`/`sensorsdata*`/`sajssdk*`/`HSESSION` 等埋点风控 Cookie；按 `_login_mobile_` 判重，多账号 `&` 分隔 | `sfsyUrl` |

> 九号出行变量格式为 `authorization##deviceId`（`##` 分隔），配套脚本见下方「签到脚本」说明。
> 网上国网用电查询（state-grid 脚本）用账号密码登录、无需抓包，不经过本插件，直接在青龙配 `WSGW_USERNAME`/`WSGW_PASSWORD`。

> 注：B 站/贴吧/百度网盘等 Sitoi 库任务走 `config.json` 而非环境变量，插件抓了也推不进去，未收录。微信小程序类约 140 个任务依赖 wx_server 中转、不走 Cookie，也不适用本插件。

## 三、安装步骤

1. **Loon → 配置 → 插件 → 安装插件**，填下面的远程地址（推荐，更新自动生效）；也可以直接粘贴 `.plugin` 全文：
   - 主版本（脚本走 GitHub raw）：`https://raw.githubusercontent.com/jadonglin/loon/master/loon-cookie-plugin/loon_ql_cookie.plugin`
   - CDN 版（脚本走 jsDelivr，**raw 连不上时用这个**）：`https://fastly.jsdelivr.net/gh/jadonglin/loon@77bc7cff8074c0a16553764f0e5cb6807a0b01c3/loon-cookie-plugin/loon_ql_cookie.cdn.plugin`
   - 两版只差脚本下载地址，功能完全一致。
2. **填写参数（关键步骤）**：安装完成后，在插件列表里**点击插件名称**进入插件详情页 →「**参数**」区域会显示 `ql_url`、`ql_token` 两项 → 点击填写：
   - `ql_url`：青龙地址，如 `http://192.168.2.10:5700`（**不要带末尾斜杠**）
   - `ql_token`：青龙 OpenAPI 凭证。青龙面板 → 系统设置 → 应用凭证 → 新建应用，权限勾选「环境变量」，把 `client_id:client_secret` 拼接填入（脚本会自动换 token，无需手动换）
   - **找不到参数入口？** 参数不在插件列表页，要点进插件**详情页**才显示。参数由插件里的 `[Argument]` 段声明（Loon 官方标准语法，Build 733+），字符串 `ql_url`/`ql_token` 通过每条 Script 规则的 `argument={ql_url,ql_token}` 传给脚本，脚本再从 `$argument` 读取（读不到会回退到 `$persistentStore` 的同名 key，兼容旧版）。若看不到「参数」区域，请删除旧插件后重新安装一次（旧版本把参数声明写成了 `#!input`，Loon 不识别，参数输入框不会出现）。
3. **Loon → 配置 → MitM**：确认已安装并信任 Loon CA 证书，且「SSL解密主机名」包含插件里的 `hostname` 列表（插件安装时会自动追加）。iOS 15+ 需在 设置 → 通用 → 关于本机 → 证书信任设置 里手动开启对 Loon CA 的完全信任。
4. 重启 Loon（或重载配置）。

## 四、日常使用流程

1. 打开 Loon（正常运行即可，无需手动开「抓包」开关——插件用的是 MitM 劫持，只要 Loon 在跑就生效）。
2. 打开对应 App / 网页，登录（或刷新一下「我的」页面）。
3. Loon 弹通知：「✅ 已捕获 北京现代 token（第 N 次）」。Cookie 存在 Loon 持久化里，**重复登录会自动更新**，多账号自动按捕获顺序编号追加。
4. 推送到青龙，两种方式任选：
   - **手动**：Loon → 配置 → 脚本，找到「青龙Cookie兜底同步」→ 点击立即运行（▶）。
   - **自动**：插件自带 cron（默认每天 09:30），到点自动把 Loon 里存的所有 Cookie 合并写入青龙对应环境变量（已存在的变量是**追加**多账号，不是覆盖）。

## 五、配套青龙签到脚本（新增 App 用）

| App | 推荐脚本来源 | 青龙变量 | 说明 |
|-----|-------------|---------|------|
| 北京现代 | `ql repo https://gitcode.com/GitHub_Trending/ql/QLScriptPublic`（daily/bjxd.py） | `BJXD`（逗号分隔多账号） | 签到+浏览+答题，可选接 AI 答题 |
| 九号出行 | `ql repo https://github.com/waistu/Ninebot`（sign_ninebot.js，需装 axios/moment/dotenv 依赖） | `NINEBOT`（本插件抓的格式为 `authorization##deviceId`，需把 `##` 拆成脚本要的 `NINEBOT_AUTHORIZATION`/`NINEBOT_DEVICE_ID`，或用支持该格式的自写适配脚本） | 每日签到，含连续天数统计 |
| 滴滴（签到打卡领券） | `ql raw https://raw.githubusercontent.com/bobbyleu/zyqinglong/main/dddc.py` | `ddgyToken`（格式 `uid&token`，与插件抓取格式一致，直接可用）；可选 `didijw`（经纬度） | 签到+领券+福利金，cron 建议 `0 0,7,12,17,21 * * *` |
| 美团（领券） | `ql raw https://raw.githubusercontent.com/leafTheFish/DeathNote/main/meituanV3.js` | `meituanCookie`（Ag 开头 token，与插件抓取格式一致，多账号 @ 或换行） | 领外卖券+三餐奖励，cron 建议 `2 0,10,15,17,21 * * *`，注意风控 |
| 网上国网 | `ql raw https://raw.githubusercontent.com/x2rr/state-grid/main/state-grid.js` | `WSGW_USERNAME`/`WSGW_PASSWORD`（账号密码登录，无需抓包） | 查电费/用电量（无签到），配 MQTT 可接 Home Assistant |

> 注：九号出行的 `NINEBOT` 变量（`authorization##deviceId`）与 zhuian/waistu 脚本的两个独立变量格式不同。用ql_sync 同步上去后，要么手拆一次，要么我后续给你补一个格式适配小脚本。

## 七、GitHub 仓库结构（建议）

```
loon/loon-cookie-plugin/
├── loon_ql_cookie.plugin          # 主插件（http-request/response 重写 + cron + [Argument] 参数声明，脚本走 raw）
├── loon_ql_cookie.cdn.plugin      # CDN 版插件（同上，脚本走 fastly.jsdelivr.net）
├── scripts/
│   ├── ql_cookie_capture.js       # 抓包脚本：域名匹配 → 提取 → 存持久化 → 即时推青龙
│   └── ql_sync.js                 # 定时兜底同步：全量读持久化 → 批量 upsert 青龙环境变量
├── README.md                      # 本文件
└── LICENSE
```

发布方法（本仓库已在 https://github.com/jadonglin/loon/tree/master/loon-cookie-plugin ）：

```bash
# 更新插件后重新发布：
cd E:/github/jadonglin/loon
git add loon-cookie-plugin && git commit -m "update loon-cookie-plugin" && git push origin master
```

插件内脚本地址已全部指向 `jadonglin/loon` 仓库 master 分支，推送后即可安装。

发布后，插件安装链接：
- raw：`https://raw.githubusercontent.com/jadonglin/loon/master/loon-cookie-plugin/loon_ql_cookie.plugin`
- CDN：`https://fastly.jsdelivr.net/gh/jadonglin/loon@77bc7cff8074c0a16553764f0e5cb6807a0b01c3/loon-cookie-plugin/loon_ql_cookie.cdn.plugin`（raw 被墙/超时用这个）

## 八、安全提醒

- `ql_token` 存在 Loon 配置里，等于青龙面板的写权限凭证，**不要把带真实 token 的插件/配置截图或提交到公开仓库**。插件里默认值留空，token 只填在你手机本地的 Loon 配置中。
- GitHub 仓库里只放插件模板与脚本，不放任何真实 Cookie/token。
- 青龙建议专门为同步建一个只有「环境变量」权限的应用凭证，最小权限原则。

## 九、常见问题

- **弹窗没出现？** 检查 MitM 是否对该域名生效（Loon → 调试 → 请求历史，看目标域名是否显示解密图标）；App 有 SSL Pinning 时 Loon 抓不到（同 Stream 的限制）。
- **推送到青龙失败 401？** token 过期或格式不对。推荐直接填 `client_id:client_secret`，脚本会自动先换 token 再调用。
- **同一个 App 想抓两个号？** 退出当前账号 → 登录第二个号 → 再刷新一次页面。两次捕获会以 `&` 拼接进同一个变量。
- **想重新抓？** 直接重新登录一次即可，同账号会自动覆盖更新（不会重复追加）。若要清空本地已捕获数据：Loon → 数据 → 找到 `QLCK_` 开头的 key 删除。
- **高德抓不到 uid/adiu？** 高德插件的规则必须是 `http-response`（不是 `http-request`）：`sessionid` 在请求头，`uid`/`adiu` 只在响应体里。打开高德 App → 打车 → 福利中心/领券页任意操作一次即可。
- **头条抓不到？** 打开今日头条极速版 → 我的 → 任务中心（会请求 `luckycat/lite/v1/task/page_data`），登录后随便点两下。插件会同时把 `User-Agent` 抓到 `jrttjsbUA`。
- **喜马拉雅极速版抓不到？** 需打开 App 进入「极速赚」页面并确保已登录，Cookie 必须同时带 `1&_token` 和 `1&_device` 两个字段，否则青龙脚本会报「cookie填写出错」。
- **小豆苗抓不到？** 打开小豆苗 App 首页刷新（任意 `dm.yeemiao.com` 请求都带 `token` 头）。注意其 token 每日过期。
- **网易新闻抓不到？** 进网易新闻 App → 我的 → 签到（触发 `c.m.163.com/uc/api/sign/v2/commit`）。登录态在 `User-tk`/`User-id` 自定义头，插件已不再强制要求 Cookie 头。
- **顺丰抓不到 / `sfsyUrl` 里全是 `HWWAFSESID` 之类的埋点？** 必须是**已登录**状态下、打开顺丰速运 App 或微信小程序进入会员/签到/我的页面，让 `mcs-mimp-web.sf-express.com` 的业务请求（`/mcs-mimp/commonPost/...` 或 `/mcs-mimp/commonRoutePost/...`）经过 Loon。脚本只从该域请求的 Cookie 中抽 `sessionId`、`_login_mobile_`（两者必须同时存在，否则视为未登录直接忽略）、`_login_user_id_`、`suuid`，拼成 `sessionId=xxx; _login_mobile_=xxx; _login_user_id_=xxx` 存入 `sfsyUrl`。旧版插件推上去的整段 Cookie 脏值会在下次捕获/同步时自动清掉（青龙变量只保留有效段）。若青龙里 `sfsyUrl` 长期是 `请重新抓包...` 占位，说明还没抓到有效登录态。

### 全部抓不到任何 Cookie？按顺序自查

1. **确认是最新版插件**：插件详情页看描述，或重装一次（规则里的脚本地址带 `?v=nomiss19` 指纹，版本不对说明还是旧插件）。
2. **Loon 三个总开关**：插件开关为开启；配置页顶部「全局代理」不是直连；**Profile（配置）页的 `Script` 开关为开**（关了任何脚本都不执行）。
3. **MitM 生效**：MitM 开关已开、Loon CA 证书已安装且在 iOS「证书信任设置」里完全信任、「SSL 解密主机名」包含 `hostname` 列表。
4. **没走 QUIC/HTTP3**：App 用 HTTP/3 时 Loon 看不到明文，可关闭 App 的 QUIC 或换用代理节点重试。
5. **脚本拉不下来**：raw.githubusercontent.com 在你网络下可能超时。用 CDN 版插件（安装链接见「安装步骤」）；或在 Loon → 配置 → 脚本，手动打开一条远程脚本看能否下载。
6. **改完插件必须重载配置**，并杀掉 App 重新登录一次（旧连接/旧进程不会重新过 Loon）。
7. **还不行就看日志**：Loon → 调试/日志，搜索 `ql_cookie_capture` 或 `未命中规则`，把报错内容发出来定位。

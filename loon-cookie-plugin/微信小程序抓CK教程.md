# 微信小程序 / App 抓 CK 通用教程（Loon → 青龙）

> 适用：微信小程序与 App 内 H5 活动页的签到/积分类活动。原理：用 Loon 的 MitM 抓到请求里的 Cookie/Token，由插件自动推送到青龙环境变量。
> 插件：`loon_ql_cookie.plugin`（订阅：`https://raw.githubusercontent.com/jadonglin/loon/master/loon-cookie-plugin/loon_ql_cookie.plugin`），脚本指纹 `?v=nomiss4`（版本 v20261214-app5，commit `ae6d7d9`）。

## 一、前提

1. iPhone 装 Loon，已安装 `loon_ql_cookie.plugin` 并填好 `ql_url` / `ql_token` 参数
2. Loon 已安装并信任 CA 证书（设置 → MITM → 证书管理安装；再到 iOS 设置 → 通用 → 关于本机 → 证书信任设置里开启）
3. **Loon 重载插件**（配置 → 插件 → 青龙Cookie自动抓取 → 更新/重载），确保脚本带 `?v=nomiss4` 指纹
4. 青龙面板可访问（同一局域网或公网可达）

## 二、通用四步抓取流程

### 第 1 步：确定目标域名（最关键）

小程序/App 的请求域名大多不在微信域上，而是各厂商自己的 API 域名。

1. Loon 首页 → 右下角「调试」→ 开启「请求记录」
2. 微信里打开目标小程序（或打开 App 操作），进入「我的」或签到页
3. 回到 Loon 请求记录，按域名分组，找**高频出现、带 `token`/`authorization`/`cookie` 头**的那个域名
4. 典型特征：路径含 `sign`、`checkin`、`point`、`member`、`user/info`
5. 排除：`*.qq.com`、`*.wechat.com`、`mp.weixin.qq.com`（微信自身）、静态 CDN

### 第 2 步：确认要抓的字段

点开请求记录里的一条请求，看「请求头」：

| 常见字段 | 说明 |
|---|---|
| `Cookie` | 最常见，整串复制 |
| `Authorization` / `token` | Bearer Token 类，去掉 `Bearer ` 前缀 |
| Body 里的 `uid`/`token`/`deviceId` | 需要 requires-body=true（本插件对这些 App 均已配置） |

### 第 3 步：插件规则已就位

本文所有 App 的 `http-request` 规则与 MitM hostname **均已内置**（见第七节规则清单），直接触发抓包即可，无需改插件。抓新 App 时才需要：在 `[Script]` 加 `http-request` 行 + 把域名追加到 `[MitM]` 的 `hostname`。

### 第 4 步：验证

1. 操作 App/小程序 → 通知栏看「✅ xx 已同步青龙」（silent 类型无通知，需看 Loon 日志）
2. 青龙「环境变量」里变量值从 `TO_BE_FILLED` 变为真值
3. 青龙跑对应签到脚本验证

## 三、7 个 App 逐个抓包指引（统一手动抓包用）

> 「变量状态」为 2026-12-14 青龙实时查询结果。抓到后插件自动更新变量，无需手动填。

### 1. 快手极速版 ⏳ 待抓

| 项 | 内容 |
|---|---|
| 抓包入口 | **快手极速版 App**（独立 App，非微信小程序） |
| App 内操作 | 登录态下刷 3~5 个视频 |
| 抓包软件检索域名 | `api.kuaishou.com`、`nebula.kuaishou.com` |
| 需收集的字段 | **整串 Cookie**，必须含 `passToken=` 或 `userId=数字`（无登录态的匿名 Cookie 会被插件丢弃） |
| 青龙变量 | `ks_ck`（多账号换行分隔） |
| 对应签到脚本 | `ks_nebula_daily.js`（签到+宝箱+任务卡）；注意另有 `ksjsb.js` 读的是 `ksck`（不同名，勿混淆） |

### 2. 滴滴（领券游戏签到）⏳ 待抓

| 项 | 内容 |
|---|---|
| 抓包入口 | **滴滴出行 App** → 首页「领券」/「福利中心」→ 签到/领券游戏页 |
| App 内操作 | 进页后点一个可领的奖励，触发 mission/get 或 coaster/sign 请求 |
| 抓包软件检索域名 | `game.xiaojukeji.com` |
| 需收集的字段 | body 或 URL 里的 **`uid` + `token`** 两个值（插件自动拼成 `uid&token`；uid 只是账号标识，值不严格校验） |
| 青龙变量 | `ddgyToken`（多账号换行或 @ 分隔） |
| 对应签到脚本 | `dddc.py`（滴滴瓜分金币） |
| 原脚本抓法注释 | 「捉任意 game.xiaojukeji.com 的包，把 body 里的 uid 和 token 用 & 连起来填到变量 ddgyToken」 |

### 3. 九号出行 ⏳ 待抓

| 项 | 内容 |
|---|---|
| 抓包入口 | **九号出行 App**（Segway-Ninebot） |
| App 内操作 | 打开 App 首页刷新车况，或进「我的」页（触发签到状态接口） |
| 抓包软件检索域名 | `cn-cbu-gateway.ninebot.com` |
| 需收集的字段 | 请求头 **`Authorization`**（≥16 字符的 token）**和** body/URL 里的 **`deviceId`**，两者缺一不可；插件自动拼 `token##deviceId` |
| 青龙变量 | 自动拆成 `NINEBOT_AUTHORIZATION` + `NINEBOT_DEVICE_ID` 两个独立变量 |
| 对应签到脚本 | `sign_ninebot.js`（签到） |
| 触发请求示例 | `cn-cbu-gateway.ninebot.com/portal/api/user-sign/v2/status` |

### 4. 美团 ⚠️ 半可用（已抓到主 CK）

| 项 | 内容 |
|---|---|
| 抓包入口 | **美团 App** |
| App 内操作 | 进「我的」页面停留几秒，触发 user 类接口 |
| 抓包软件检索域名 | 任意 `*.meituan.com`（meituan.cn 也可） |
| 需收集的字段 | 请求头 **`token`**（`Ag` 开头的长串） |
| 青龙变量 | `meituanCookie`（多账号换行） |
| 对应签到脚本 | `meituanV3.js`（签到+小团币） |
| 现状 | 已有 152 字符真值，主签到可跑；如需小团币功能，补抓带 `#UUID` 的完整值（`token#uuid` 格式） |

### 5. 头条极速版 ⏳ 待抓

| 项 | 内容 |
|---|---|
| 抓包入口 | **今日头条极速版 App**（jrttjsb = 极速版金币脚本） |
| App 内操作 | 登录态下刷 3~5 个视频 |
| 抓包软件检索域名 | `i.snssdk.com`、`is.snssdk.com`、`api3-normal-lq.toutiaoapi.com`、`api3-normal-c.snssdk.com` |
| 需收集的字段 | **整段 Cookie**，必须含 `ssid=` 或 `open_id=`（匿名 Cookie 丢弃）；**User-Agent 头会一并自动捕获**（签到脚本同时需要 UA） |
| 青龙变量 | `jrttjsbHeader`（Cookie，多账号 @ 分隔）+ `jrttjsbUA`（自动存本地，同步脚本一并发青龙） |
| 对应签到脚本 | `jrttjsb.js`（金币签到） |
| 自带抓取说明 | 脚本内置重写抓取域名即 `i.snssdk.com` 的 `luckycat/lite/v1/task/page_data` 等任务页请求 |

### 6. PP停车 ⏳ 待抓

| 项 | 内容 |
|---|---|
| 抓包入口 | **PP停车 App**，或微信小程序「PP停车」（均可） |
| App/小程序内操作 | 进「我的」→ 车位/缴费页面；小程序打开首页即触发 |
| 抓包软件检索域名 | `user-api.4pyun.com` 或 `api.660pp.com` |
| 需收集的字段 | 请求头 **`Authorization: Bearer eyJxxx...`**（JWT 格式）+ 报文任意位置（URL/body/header）的 **11 位手机号** |
| 青龙变量 | `pp_token` = `手机号#token`（多账号 & 分隔） |
| 对应签到脚本 | `pppark_sign.py`（签到，每天跑 2 次） |
| 重要备注 | 脚本拿到初始 token 后会自动换 refresh_token 并持久化——**只需抓一次**，之后脚本自己刷新 |

### 7. 淘宝闪购 ✅ 已通

| 项 | 内容 |
|---|---|
| 抓包入口 | 淘宝 App → 闪购频道/下单页 |
| 抓包软件检索域名 | `waimai-guide.ele.me`、`apppernf.waimai.ele.me`、`h5api.m.taobao.com` |
| 需收集的字段 | 整段 Cookie（需含 `unb=`） |
| 青龙变量 | `SHANGOU_CK`（多账号换行） |
| 对应签到脚本 | `shangou_daily.js` |
| 现状 | ✅ 已抓到（473 字符），签到跑通 |

## 四、手动抓包兜底流程（插件没反应时）

如果按上面操作后 Loon 无通知、青龙变量仍是 `TO_BE_FILLED`：

1. Loon 首页 → 右下角「调试」→ 开「请求记录」
2. 操作目标 App，回 Loon 看该域名请求是否出现
3. **域名出现了但没捕获** → 点开请求逐项核对：
   - 快手：Cookie 里有没有 `passToken`/`userId`？
   - 滴滴：body 里有没有 `uid` + `token`？
   - 九号：`Authorization` 头和 `deviceId` 是否都在？
   - 头条：Cookie 有没有 `ssid=`/`open_id=`？
4. **域名没出现** → 该 App 做了 SSL Pinning（证书绑定），Loon 解不开 → 手动兜底：
   - 在 Loon 请求记录里把该请求的「请求头 Cookie/Authorization + URL + body」全选复制
   - 手动粘到青龙对应变量（格式见各 App 表格）

## 五、当前青龙变量状态（2026-12-14）

| 变量 | id | 状态 |
|---|---|---|
| SHANGOU_CK | 54 | ✅ 真值 473 字符 |
| meituanCookie | 36 | ⚠️ 真值 152 字符（主签到可跑，缺 #UUID 段） |
| ks_ck | — | ⏳ 占位符 |
| ddgyToken | 48 | ⏳ 占位符 |
| NINEBOT_AUTHORIZATION | 49 | ⏳ 占位符 |
| NINEBOT_DEVICE_ID | 50 | ⏳ 占位符 |
| jrttjsbHeader | 51 | ⏳ 占位符（jrttjsbUA 会在抓到后一并生成） |
| pp_token | 38 | ⏳ 占位符 |

## 六、快速清单（打印用）

- [ ] Loon 重载插件（指纹 ?v=nomiss4）
- [ ] 快手极速版：刷视频 → 核对 `ks_ck`
- [ ] 滴滴：领券游戏页点奖励 → 核对 `ddgyToken`
- [ ] 九号出行：首页刷新 → 核对 `NINEBOT_AUTHORIZATION` + `NINEBOT_DEVICE_ID`
- [ ] 头条极速版：刷视频 → 核对 `jrttjsbHeader`（UA 自动）
- [ ] PP停车：车位/缴费页 → 核对 `pp_token`
- [ ] 全部抓完后青龙逐个跑脚本验证签到

## 七、本次涉及的插件规则（已内置，供核对）

```
http-request https:\/\/(api\.kuaishou\.com|nebula\.kuaishou\.com|www\.kuaishou\.com)  tag=快手极速版, requires-body=true
http-request https:\/\/game\.xiaojukeji\.com                                          tag=滴滴, requires-body=true
http-request https:\/\/cn-cbu-gateway\.ninebot\.com                                   tag=九号出行, requires-body=true
http-request https:\/\/([a-z0-9-]+\.)?meituan\.(com|cn)                               tag=美团
http-request https:\/\/(api3-normal-lq\.toutiaoapi\.com|i\.snssdk\.com|api3-normal-c\.snssdk\.com|is\.snssdk\.com) tag=头条极速版
http-request https:\/\/(user-api\.4pyun\.com|api\.660pp\.com)                         tag=PP停车, requires-body=true
http-request https:\/\/(waimai-guide\.ele\.me|apppernf\.waimai\.ele\.me|h5api\.m\.taobao\.com) tag=淘宝闪购, requires-body=true
```

MitM hostname 已含：`api.kuaishou.com, nebula.kuaishou.com, www.kuaishou.com, game.xiaojukeji.com, cn-cbu-gateway.ninebot.com, *.meituan.com, *.meituan.cn, api3-normal-lq.toutiaoapi.com, i.snssdk.com, api3-normal-c.snssdk.com, is.snssdk.com, user-api.4pyun.com, api.660pp.com, waimai-guide.ele.me, apppernf.waimai.ele.me, h5api.m.taobao.com`

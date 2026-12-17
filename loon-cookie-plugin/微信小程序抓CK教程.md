# 青龙签到任务全景 · 抓 CK 完整手册

> 更新时间：**2026-12-17**（全面重整版）
>
> 数据来源：青龙 OpenAPI `http://10.10.10.60:5700` 全量导出 —— **462 条 cron（372 启用 / 90 禁用）+ 95 个环境变量 + 19 个订阅**；
> 发布仓库 `loon-cookie-plugin` 现版插件 —— **92 条抓包规则 + 2 条 cron**（脚本指纹 `?v=nomiss19`，覆盖 89 个 App/网站目标）；
> 抓包脚本 `scripts/ql_cookie_capture.js` 1423 行源码逐段复核（本次新增第三章「小程序抓包」依据）。
>
> 本文回答四个问题：**现役有哪些任务 → 插件能自动抓哪些 → 小程序到底怎么抓 → 剩下每个变量怎么手动填**。
> 已禁用、已下线、上游 404、占位未实现的任务已从正文移除，只在 §5.4 留下"已停用清单"备查。

---

## 一、总览统计

### 1.1 现状数字

| 指标 | 数量 | 说明 |
|---|---:|---|
| 青龙 cron 总数 | **462** | `isDisabled=0` 启用 **372**，`=1` 禁用 **90**（注意：`status` 只是运行态，不是启用标志） |
| 环境变量 | **95** | 其中 18 个是旧京东容器迁移来的 `JOY_RUN_*` / `MARKET_REWARD_*` 参数 |
| 订阅 | **19** | id 5–23（Faker4、QLScriptPublic、dailycheckin、ZaiZaiCat、ohhh、qlym、mortal-shaco、Minato、L0NE-6、88lin 等） |
| 插件抓包规则 | **92** | `http-request` 83 条 + `http-response` 9 条；另有 2 条 cron（青龙兜底同步 09:30 / 高德凭据检查 09:10） |
| 插件覆盖目标 | **89** | 插件描述里的 App/网站数；MAP 实际 90 条，覆盖 90 个独立变量名 |
| 微信 wxapp 框架任务 | **170** | 启用 163 / 禁用 7；共用 `wx_server_url` + `wx_auth`，**不走 Cookie**，插件抓不到 |
| 插件 MAP 变量状态 | 90 | ✅ 有值 29 / 🟡 `TO_BE_FILLED` 占位 10 / ⬜ 未创建 47 / ⚠️ 面板停用 1 / 🟠 值待重抓 1 / 🟠 有值待核验 2 |

### 1.2 四个结论

1. **插件不再只是"14 个直抓 + 18 个 ZZ 转换"**。现版 92 条规则覆盖 90 个变量：大到京东、美团、快手，小到柠季、植白说、春风摩托、永旺 Aeon，都能自动抓并直接推青龙。
2. **小程序分两类，别混为一谈**：
   - **直连 Cookie/Token 型**（Mist 系列 ohhh154 等，约 20 个 + P0 批次约 16 个）→ 报文里就有凭证，**Loon 能抓**，详见 §3；
   - **wxapp 框架型**（smallfawn `wxapp/` 目录 170 个）→ 变量存的是 **openid**，靠自建 `wx_server` 换 code，**报文里根本没有 openid**，Loon 抓不到，详见 §4。
3. **京东链路已打通**：插件抓 `JD_WSCK`（`pin=xxx;wskey=yyy;`）→ cron 2 `wskey.py` 自动换出 `JD_COOKIE` → 19 个 faker4/smallfawn 京东任务共用。旧 `jd_wskey` 变量已无脚本消费。
4. **最大缺口仍是 `wx_server_url` + `wx_auth`**：95 个 env 里没有这两个变量，163 个启用的 wxapp 任务全部处于"缺凭证"状态；这不是抓包能解决的问题，要么搭中转服务，要么改用能直连的同名任务（见 §3.5 植白说案例）。

### 1.3 环境变量占位与遗留

| 类别 | 变量 | 处理建议 |
|---|---|---|
| 🟡 待抓占位（`TO_BE_FILLED`） | `fmz200_chery_account`、`IQIYI_COOKIES`、`CTRIP_AUTH`、`TUHU_TOKEN`、`hzh_url`、`ZIPPO_ACCOUNTS`、`ZEEKR_TOKEN`、`startoken`、`QIDIAN_ACCOUNTS`、`CHEVROLET_ACCOUNTS`、`OPPOSHOP_ACCOUNTS`、`TOKEN_LIST`、`CODESERVER_ADDRESS`、`LYNKCO_ACCOUNTS`、`MIFAN_ACCOUNTS` | 打开对应 App/小程序触发一次，插件自动覆盖占位 |
| 🟠 有值但可疑 | `sfsyUrl`（旧值含"请重新抓包"文案）、`CTRIP_AUTH`（64 位十六进制占位样值）、`WEILAI_TOKEN`（备注仍写占位） | 重新登录 App 触发抓包；插件会按身份键自愈覆盖 |
| ⚠️ 面板停用 | `chinaUnicom`（id 53，status=1，583012 字符旧 Cookie） | 现用 `unicom`（手机号:密码）走 `unicom_signin.js` 自动登录 |
| 历史遗留（规则已迁移） | `jd_wskey`、`chinaUnicomCookie`、`NINEBOT_AUTHORIZATION` / `NINEBOT_DEVICE_ID`、`cfmoto_data`、`ZZ_WORKBUDDY`、`mtf` | 新脚本已改读新变量，旧值可保留观察一段后清理 |

---

## 二、Loon 插件规则与青龙变量全表（92 条抓包规则）

### 2.1 全表

说明：
- **方向**：`请求` = `http-request`；`响应` = `http-response`；`·B` = 规则带 `requires-body=true`（需要读请求体/响应体，缺了会读到空串）。
- **env 状态**取自 2026-12-17 OpenAPI 实读：✅ 有值 / 🟡 占位待抓 / ⬜ 未创建（规则已就绪，抓一次自动建） / 🟠 待核验。
- 与 README §二覆盖表冲突时，**一律以本表和脚本 `MAP` 为准**（README 部分变量名仍是旧版，如摩托范 `MOTO_TOKEN`、爱奇艺 `IQIYI_COOKIES`、九号 `NINEBOT_ACCOUNTS` 已更新，但 README 未同步）。
- `MAP.find` 取**首个命中**，顺序敏感：柠季 `pos.meituan.com` 必须排在美团前；WorkBuddy 续期 `token/refresh` 必须排在 CodeBuddy/WorkBuddy 前；途虎 `cl-gateway.tuhu.cn` 覆盖 `api.tuhu.cn`。
- 京东 `sh.jd.com/d` 只认登录回调路径 `/d`，整域抓会把无关页面也触发。

| # | 方向 | tag | 抓包域名正则（插件原文） | 变量 | 取值方式 | 账号分隔 | env 状态 |
|---:|---|---|---|---|---|---|---|
| 1 | 请求·B | 移动云盘 | `https:\/\/(caiyun\.feinno\.com\|139cm\.com)` | `ydyp_ck` | 请求头 `Authorization` | 青龙 & | ⬜ 未创建 |
| 2 | 请求·B | 东方烟草报 | `https:\/\/eapp\.eastobacco\.com` | `dfycToken` | 请求体 `token` | 青龙 & | ⬜ 未创建 |
| 3 | 请求 | 北京现代 | `https:\/\/(bm2-api\.bluemembers\.com\.cn\|app\.beijing-hyundai\.com\.cn)` | `BJXD` | Authorization 头 | 青龙 , | ✅ 有值 |
| 4 | 请求 | 夸克网盘 | `https:\/\/drive-m\.quark\.cn` | `COOKIE_QUARK` | 完整 URL（须含 kps/sign/vcode） | 青龙 \n | ✅ 有值 |
| 5 | 请求 | 得物 | `https:\/\/app\.dewu\.com` | `dwck` | 请求头 `x-auth-token`，剥 `Bearer` | 青龙 & | ✅ 有值 |
| 6 | 请求·B | 摩托范 | `https:\/\/(api\|jsapi)\.58moto\.com` | `MOTO_TOKEN` | moto 专用解析 | 青龙 \n | ✅ 有值 |
| 7 | 请求 | 蔚来 | `https:\/\/(app\.nio\.com\|www\.nio\.cn)` | `WEILAI_TOKEN` | 请求头 `authorization`，剥 `Bearer` | 青龙 \n | 🟠 有值待核验 |
| 8 | 响应·B | 奇瑞 | `https:\/\/uaa2c\.chery\.cn` | `fmz200_chery_account` | 响应 JSON `access_token` | 青龙 \n | 🟡 占位待抓 |
| 9 | 请求 | 360社区 | `https:\/\/bbs\.360\.cn` | `BBS360_COOKIE` | 请求头 `Cookie` | 青龙 & | ⬜ 未创建 |
| 10 | 请求 | 什么值得买 | `https:\/\/([a-z0-9-]+\.)?smzdm\.com` | `SMZDM_COOKIE` | Cookie（须含 `sess`） | 青龙 & | ✅ 有值 |
| 11 | 请求 | V2EX | `https:\/\/www\.v2ex\.com` | `V2EX_COOKIE` | Cookie（须含 `A2`） | 青龙 & | ⬜ 未创建 |
| 12 | 请求 | 飞牛社区 | `https:\/\/www\.fnnas\.com` | `FAMMI_COOKIE` | Cookie（须含 `bbs_sid`） | 青龙 & | ✅ 有值 |
| 13 | 请求 | 恩山论坛 | `https:\/\/www\.right\.com\.cn` | `ENSHAN_COOKIE` | 请求头 `Cookie` | 青龙 & | ⬜ 未创建 |
| 14 | 请求 | 有道云 | `https:\/\/note\.youdao\.com` | `YOUDAO_COOKIE` | Cookie（须含 `YNOTE_SESS`） | 青龙 & | ⬜ 未创建 |
| 15 | 请求 | 爱奇艺 | `https:\/\/www\.iqiyi\.com` | `IQIYI_COOKIES` | 请求头 `Cookie` | 本地 \n / 青龙 \n | 🟡 占位待抓 |
| 16 | 请求·B | 九号出行 | `https:\/\/cn-cbu-gateway\.ninebot\.com` | `NINEBOT_ACCOUNTS` | ninebot 专用解析 | 本地 \n / 青龙 \n | ✅ 有值 |
| 17 | 请求·B | 滴滴 | `https:\/\/game\.xiaojukeji\.com` | `ddgyToken` | didi 专用解析 | 青龙 \n | ✅ 有值 |
| 18 | 请求 | 美团 | `https:\/\/([a-z0-9-]+\.)*meituan\.(com\|cn\|net)` | `meituanCookie` | meituan 专用解析 | 青龙 \n | ✅ 有值 |
| 19 | 请求·B | 中国移动 | `https:\/\/wx\.10086\.cn` | `chinaMobile` | Cookie 中 `QWHD_SESSION_TOKEN` 的值 | 青龙 & | ⬜ 未创建 |
| 20 | 请求 | 中国联通 | `https:\/\/([a-z0-9-]+\.)?(10010\.com\|wo\.cn)` | `chinaUnicom` | 请求头 `Cookie` | 青龙 & | ⚠️ 面板已停用 |
| 21 | 请求 | 顺丰速运 | `https:\/\/mcs-mimp-web\.sf-express\.com` | `sfsyUrl` | sfsy 专用解析 | 青龙 & | 🟠 值待重抓 |
| 22 | 请求·B | 海底捞 | `https:\/\/superapp-public\.kiwa-tech\.com\|https:\/\/(kiwa-tech\.com)` | `hdl` | hdl 专用解析 | 青龙 & | ⬜ 未创建 |
| 23 | 请求 | 华住会 | `https:\/\/([a-z0-9-]+\.)?huazhu\.com` | `huazhu` | huazhu 专用解析 | 青龙 & | ✅ 有值 |
| 24 | 请求 | Keep | `https:\/\/api\.gotokeep\.com` | `Keep` | 请求头 `authorization`，剥 `Bearer` | 青龙 \n | ✅ 有值 |
| 25 | 请求·B | 淘宝闪购 | `https:\/\/([a-z0-9-]+\.)?(waimai-guide\.ele\.me\|apppernf\.waimai\.ele\.me)\|https:\/…` | `SHANGOU_CK` | Cookie（须含 `unb`） | 青龙 \n | ✅ 有值 |
| 26 | 请求·B | 酷狗概念版 | `https:\/\/gateway\.kugou\.com` | `KG_CK` | kugou 专用解析 | 青龙 & | ⬜ 未创建 |
| 27 | 请求 | 名创优品 | `https:\/\/api[-\.](saas\|multibrands)\.miniso\.com` | `MINISO_CK` | miniso 专用解析 | 青龙 & | ✅ 有值 |
| 28 | 请求·B | 哈啰 | `https:\/\/(api\|app)\.hellobike\.com` | `HELLOBIKE_CK` | hellobike 专用解析 | 青龙 & | ✅ 有值 |
| 29 | 请求 | CodeBuddy | `https:\/\/(www\|api)\.codebuddy\.cn\|https:\/\/codebuddy\.cn` | `WORKBUDDY_TOKEN` | workbuddy 专用解析 | 青龙 \n | ⬜ 未创建 |
| 30 | 请求 | WorkBuddy | `https:\/\/([a-z0-9-]+\.)?workbuddy\.cn` | `WORKBUDDY_CN_TOKEN` | workbuddy 专用解析 | 青龙 \n | ✅ 有值 |
| 31 | 响应·B | WorkBuddy续期 | `https:\/\/copilot\.tencent\.com\/v2\/plugin\/auth\/token\/refresh` | `WORKBUDDY_REFRESH_TOKEN` | workbuddyrt 专用解析 | 本地 \n / 青龙 \n | ✅ 有值 |
| 32 | 请求·B | 快手极速版 | `https:\/\/(api\.kuaishou\.com\|nebula\.kuaishou\.com\|www\.kuaishou\.com\|kuaishou\.com)` | `ks_ck` | ksck 专用解析 | 青龙 \n | ✅ 有值 |
| 33 | 请求·B | PP停车 | `https:\/\/(user-api\.4pyun\.com\|api\.660pp\.com\|4pyun\.com)` | `pp_token` | pppark 专用解析 | 青龙 & | ✅ 有值 |
| 34 | 请求 | 京东 | `https:\/\/([a-z0-9-]+\.)?(api\.m\.jd\.com\|me-api\.jd\.com\|wq\.jd\.com\|im-x\.jd\.co…` | `JD_WSCK` | jdwskey 专用解析 | 本地 \n / 青龙 & | ✅ 有值 |
| 35 | 响应 | 京东-登录响应 | `https:\/\/([a-z0-9-]+\.)?(api\.m\.jd\.com\|me-api\.jd\.com\|wq\.jd\.com\|im-x\.jd\.co…` | `JD_WSCK` | jdwskey 专用解析 | 本地 \n / 青龙 & | ✅ 有值 |
| 36 | 请求·B | 多多果园 | `https:\/\/([a-z0-9-]+\.)?(mobile\.yangkeduo\.com\|applecare\.pinduoduo\.com\|shop\.pi…` | `pdd_apple` | pdd 专用解析 | 青龙 \n | ✅ 有值 |
| 37 | 请求·B | 上海杨浦 | `https:\/\/app\.ypmedia\.cn\|https:\/\/mall-api\.shmedia\.tech\|https:\/\/ypmedia\.cn` | `ZZ_SHYP_TOKEN` | 请求头 `token` | 青龙 \n | ⬜ 未创建 |
| 38 | 请求 | 看雪论坛 | `https:\/\/bbs\.kanxue\.com` | `ZZ_KANXUE_CK` | Cookie（须含 `vx`） | 青龙 \n | ⬜ 未创建 |
| 39 | 请求·B | 华润通 | `https:\/\/(cloud\|mid)\.huaruntong\.cn` | `ZZ_HRT_TOKEN` | 请求头 `token` | 青龙 \n | ⬜ 未创建 |
| 40 | 请求·B | 鸿星尔克 | `https:\/\/hope\.demogic\.com` | `ZZ_ERKE` | erke 专用解析 | 青龙 \n | ⬜ 未创建 |
| 41 | 请求 | WPS会员 | `https:\/\/(personal-act\|tiance\|personal-bus)\.wps\.cn` | `ZZ_WPS_CK` | Cookie（须含 `wps_sid`） | 青龙 \n | ⬜ 未创建 |
| 42 | 请求·B | Trae | `https:\/\/(www\|api)\.trae\.cn` | `ZZ_TRAE_SID` | trae 专用解析 | 青龙 \n | ⬜ 未创建 |
| 43 | 请求 | AgentRouter | `https:\/\/github\.com` | `ZZ_AGENTROUTER` | Cookie 中 `user_session` 的值 | 青龙 \n | ⬜ 未创建 |
| 44 | 请求 | iTSK论坛 | `https:\/\/(api\|www)\.itsk\.com` | `ZZ_ITSK` | itsk 专用解析 | 青龙 \n | ⬜ 未创建 |
| 45 | 请求·B | 大潮 | `https:\/\/m\.aihoge\.com\|https:\/\/vapp\.tmuyun\.com` | `ZZ_DACHAO` | 请求头 `token` | 青龙 \n | ⬜ 未创建 |
| 46 | 请求 | 头条极速版 | `https:\/\/([a-z0-9-]+\.)*(snssdk\.com\|toutiaoapi\.com)` | `jrttjsbHeader` | jrtt 专用解析 | 本地 \n / 青龙 @ | ✅ 有值 |
| 47 | 请求 | 书旗小说 | `https:\/\/([a-z0-9-]+\.)?shuqireader\.com` | `shuqiCookie` | shuqi 专用解析 | 本地 \n / 青龙 @ | ⬜ 未创建 |
| 48 | 响应·B | 高德地图 | `https:\/\/(m5(-zb)?\|dache)\.amap\.com` | `GD_Val` | amap 专用解析 | 本地 \n / 青龙 \n | ✅ 有值 |
| 49 | 请求 | 喜马拉雅极速版 | `https:\/\/([a-z0-9-]+\.)?ximalaya\.(com\|cn)` | `XMLY_SPEED_COOKIE` | xmly 专用解析 | 青龙 \n | ✅ 有值 |
| 50 | 请求 | 小豆苗 | `https:\/\/([a-z0-9-]+\.)?yeemiao\.com` | `XDM_Header` | xdm 专用解析 | 本地 \n / 青龙 @ | ✅ 有值 |
| 51 | 请求·B | 携程 | `https:\/\/m\.ctrip\.com\/restapi\/soa2` | `CTRIP_AUTH` | ctrip 专用解析 | 本地 \n / 青龙 \n | 🟠 有值待核验 |
| 52 | 请求·B | 途虎养车 | `https:\/\/api\.tuhu\.cn` | `TUHU_TOKEN` | tuhu 专用解析 | 本地 \n / 青龙 \n | 🟡 占位待抓 |
| 53 | 请求·B | 途虎养车 | `https:\/\/cl-gateway\.tuhu\.cn` | `TUHU_TOKEN` | tuhu 专用解析 | 本地 \n / 青龙 \n | 🟡 占位待抓 |
| 54 | 请求·B | 网易新闻 | `https:\/\/c\.m\.163\.com\/uc\/api\/sign` | `NETEASE_NEWS` | neteasenews 专用解析 | 青龙 \n | ⬜ 未创建 |
| 55 | 请求·B | 华住会H5 | `https:\/\/hweb-minilogin\.huazhu\.com` | `hzh_url` | hzhurl 专用解析 | 青龙 \n | 🟡 占位待抓 |
| 56 | 请求·B | 塔斯汀 | `https:\/\/sss-web\.tastientech\.com` | `tasiting` | 请求头 `user-token` | 青龙 & | ⬜ 未创建 |
| 57 | 请求 | 联想 | `https:\/\/mmembership\.lenovo\.com\.cn` | `lenovo` | 请求头 `accesstoken` | 青龙 & | ⬜ 未创建 |
| 58 | 请求 | 南方航空 | `https:\/\/wxapi\.csair\.com` | `CSAIR_CK` | Cookie 中 `cs1246643sso` 的值 | 青龙 \n | ⬜ 未创建 |
| 59 | 请求·B | 好奇车生活 | `https:\/\/channel\.cheryfs\.cn` | `hqcsh` | 请求体 `accountId` | 青龙 # | ⬜ 未创建 |
| 60 | 请求·B | 美的会员 | `https:\/\/mvip\.midea\.cn` | `WX_MIDEA` | wxmidea 专用解析 | 青龙 \n | ⬜ 未创建 |
| 61 | 请求 | Zippo芝宝 | `https:\/\/wx-center\.zippo\.com\.cn` | `ZIPPO_ACCOUNTS` | 请求头 `authorization` | 本地 \n / 青龙 \n | 🟡 占位待抓 |
| 62 | 请求 | 雀巢俱乐部 | `https:\/\/crm\.nestlechinese\.com` | `qchyjlb` | 请求头 `authorization`，剥 `Bearer` | 青龙 \n | ⬜ 未创建 |
| 63 | 请求 | 毛铺草本荟 | `https:\/\/mpb\.jingjiu\.com` | `mpcbh` | 请求头 `authorization`，剥 `Bearer` | 青龙 \n | ⬜ 未创建 |
| 64 | 请求 | 仰韶俱乐部 | `https:\/\/hy\.51pt\.top` | `yshyjlb` | 请求头 `authorization`，剥 `Bearer` | 青龙 \n | ⬜ 未创建 |
| 65 | 请求 | 日清体验馆 | `https:\/\/prod-api\.nissinfoodium\.com\.cn` | `rqtyg` | 请求头 `token`，剥 `Bearer` | 青龙 \n | ⬜ 未创建 |
| 66 | 请求 | 欧普照明 | `https:\/\/kfscrm\.opple\.com` | `opple_ck` | 请求头 `token`，剥 `Bearer` | 青龙 & | ⬜ 未创建 |
| 67 | 请求 | 叮当快药 | `https:\/\/hapi\.ddky\.com\|https:\/\/m\.ddky\.com` | `ddky` | URL 参数 `loginToken` | 青龙 \n | ⬜ 未创建 |
| 68 | 请求 | 活力伊利 | `https:\/\/msmarket\.msx\.digitalyili\.com` | `hlyl` | 请求头 `access-token` | 青龙 \n | ⬜ 未创建 |
| 69 | 请求 | 爷爷不泡茶 | `https:\/\/webapi\.qmai\.cn` | `yybpc` | 请求头 `qm-user-token` | 青龙 \n | ⬜ 未创建 |
| 70 | 请求·B | 顾家家居 | `https:\/\/mc\.kukahome\.com` | `GJJJ` | gjjj 专用解析 | 青龙 \n | ⬜ 未创建 |
| 71 | 请求·B | 富士instax | `https:\/\/instax\.app\.xcxd\.net\.cn` | `FSINSTAX` | fsinstax 专用解析 | 青龙 \n | ⬜ 未创建 |
| 72 | 请求·B | 健达福利社 | `https:\/\/mole\.ferrero\.com\.cn` | `JDFLS` | jdfls 专用解析 | 青龙 \n | ⬜ 未创建 |
| 73 | 请求·B | 海天美味馆 | `https:\/\/cmallapi\.haday\.cn\|https:\/\/cmallwap\.haday\.cn` | `HTMWG` | htmwg 专用解析 | 青龙 \n | ⬜ 未创建 |
| 74 | 请求 | 长虹智慧家居 | `https:\/\/hongke\.changhong\.com` | `chmlck` | 请求头 `token` | 青龙 \n | ⬜ 未创建 |
| 75 | 请求 | 鑫禧 | `https:\/\/api\.xinc818\.com\|https:\/\/cdn-api\.xinc818\.com` | `xinxi` | 请求头 `sso` | 青龙 \n | ⬜ 未创建 |
| 76 | 请求 | 荷叶健康 | `https:\/\/tuan\.api\.ybm100\.com\|https:\/\/www\.heyejk\.com` | `hyjk` | 请求头 `token` | 青龙 \n | ⬜ 未创建 |
| 77 | 请求 | 植白说 | `https:\/\/www\.kozbs\.com\|https:\/\/kozbs\.com` | `zbs_token` | 请求头 `x-dts-token` | 青龙 \n | ✅ 有值 |
| 78 | 响应·B | 春风摩托 | `https:\/\/c\.cfmoto\.com\/jv\/user\/user_info` | `CFMOTO_COOKIE` | cfmoto 专用解析 | 本地 \n / 青龙 \n | ✅ 有值 |
| 79 | 请求 | 阿里云社区 | `https:\/\/developer\.aliyun\.com\/developer\/api\/my\/user\/getUser` | `aliyunWeb_data` | aliyun 专用解析 | 本地 \n / 青龙 @ | ⬜ 未创建 |
| 80 | 响应·B | 柠季 | `https:\/\/pos\.meituan\.com\/api\/v1\/crm\/frontend\/campaign\/display` | `ningji_data` | ningji 专用解析 | 本地 \n / 青龙 \n | ⬜ 未创建 |
| 81 | 请求 | 吉利汽车 | `https:\/\/app\.geely\.com\/my\/getActionPost` | `geely_val` | geely 专用解析 | 青龙 \n | ✅ 有值 |
| 82 | 响应·B | 沃尔沃汽车 | `https:\/\/apigateway\.digitalvolvo\.com\/app\/iam\/api` | `volvo_val` | volvo 专用解析 | 青龙 \n | ✅ 有值 |
| 83 | 请求 | 极氪汽车 | `https:\/\/api-gw-toc\.zeekrlife\.com` | `ZEEKR_TOKEN` | zeekr 专用解析 | 本地 \n / 青龙 \n | 🟡 占位待抓 |
| 84 | 请求 | 星星充电 | `https:\/\/gateway\.starcharge\.com` | `startoken` | xxcd 专用解析 | 本地 \n / 青龙 & | 🟡 占位待抓 |
| 85 | 请求 | 起点阅读 | `https:\/\/druidv6\.if\.qidian\.com` | `QIDIAN_ACCOUNTS` | qidian 专用解析 | 本地 \n / 青龙 \n | 🟡 占位待抓 |
| 86 | 请求 | 雪佛兰 | `https:\/\/ctwx\.sgmlink\.com` | `CHEVROLET_ACCOUNTS` | chevrolet 专用解析 | 本地 \n / 青龙 \n | 🟡 占位待抓 |
| 87 | 请求 | OPPO商城 | `https:\/\/(hd\.opposhop\.cn\|store\.oppo\.com)` | `OPPOSHOP_ACCOUNTS` | opposhop 专用解析 | 本地 \n / 青龙 \n | 🟡 占位待抓 |
| 88 | 请求 | hifini | `https:\/\/([a-z0-9-]+\.)?hifini\.com` | `hifini_KEY` | Cookie（须含 `bbs_token=`） | 本地 \n / 青龙 \n | ⬜ 未创建 |
| 89 | 请求 | 哔哩哔哩漫画 | `https:\/\/app\.bilibili\.com\/x\/v2\/account\/myinfo` | `BILI_COMICS_CHECKIN` | manga 专用解析 | 本地 \n / 青龙 \n | ✅ 有值 |
| 90 | 请求·B | 建行生活 | `https:\/\/yunbusiness\.ccb\.com\/(clp_coupon\|clp_service)\/txCtrl\?txcode=(A3341A038…` | `JHSH` | jhsh 专用解析 | 本地 \n / 青龙 \| | ⬜ 未创建 |
| 91 | 响应·B | 永旺Aeon | `https:\/\/api\.aeonbuy\.com\/api\/access-auth-api\/auth\/third\/silentWechatMiniLogin` | `aeon_data` | aeon 专用解析 | 本地 \n / 青龙 \n | ⬜ 未创建 |
| 92 | 响应·B | 万达智慧商业 | `https:\/\/www\.wandawic\.com\/api\/wic-member-application\/api\/user\/queryUser` | `wdzhsy_token` | wdzhsy 专用解析 | 本地 \n / 青龙 \n | ⬜ 未创建 |
| 93 | cron | cron "30 9 * * *" script-path=https://raw.githubusercontent.com/jadong | — | — | — | — | — |
| 94 | cron | cron "10 9 * * *" script-path=https://raw.githubusercontent.com/jadong | — | — | — | — | — |

### 2.2 9 条 `http-response` 规则（凭证只在响应里）

| # | tag | 域名 / 路径 | 从响应取什么 | 变量 |
|---:|---|---|---|---|
| 8 | 奇瑞 | `uaa2c.chery.cn` | `access_token`（登录响应） | `fmz200_chery_account` |
| 31 | WorkBuddy续期 | `copilot.tencent.com/v2/plugin/auth/token/refresh` | `data.accessToken` + `data.refreshToken` → `手机号:AT:RT` | `WORKBUDDY_REFRESH_TOKEN` |
| 35 | 京东-登录响应 | JD 15 域 | 请求 Cookie + **响应 Set-Cookie** 里的 `wskey`/`pin` | `JD_WSCK` |
| 48 | 高德地图 | `m5.amap.com` / `m5-zb` / `dache.amap.com` | 响应 `content.uid` / `content.adiu` + 请求头 `sessionid` | `GD_Val` |
| 78 | 春风摩托 | `c.cfmoto.com/jv/user/user_info` | 请求 Cookie（须含 `ticket=`） | `CFMOTO_COOKIE` |
| 80 | 柠季 | `pos.meituan.com/api/v1/crm/frontend/campaign/display` | 请求头 `x-token` + 响应 `data.userInfo.cardInfo.cardId` | `ningji_data` |
| 82 | 沃尔沃汽车 | `apigateway.digitalvolvo.com/app/iam/api` | 响应 `data.refreshToken` | `volvo_val` |
| 91 | 永旺Aeon | `api.aeonbuy.com/api/access-auth-api/auth/third/silentWechatMiniLogin` | 响应 `data{mobile,token,nickname}` | `aeon_data` |
| 92 | 万达智慧商业 | `www.wandawic.com/api/wic-member-application/api/user/queryUser` | 请求头 `wic-member-token` + 响应 `data.userId` | `wdzhsy_token` |

> 这 9 条如果写成 `http-request` 永远抓不到——凭证在**响应体/Set-Cookie**里。改规则时务必保留 `http-response` + `requires-body=true`。

### 2.3 多账号与合并格式速查（源码 `SPLIT_RULES` 与 `normalizeValue` 实证）

| 变量 | 本地存储 → 青龙值 | 身份键（判重） | 说明 |
|---|---|---|---|
| `NINEBOT_ACCOUNTS` | `Authorization##deviceId` → 每行 `Authorization\|deviceId` | deviceId | Authorization 原样保留 `Bearer`，脚本直接回放 |
| `TUHU_TOKEN` | 每账号一个 token → JSON 数组 `["tok1","tok2"]` | token 本身 | 脚本自己补 `Bearer`；与青龙现有数组按 token 去重合并 |
| `NETEASE_NEWS` | `headers##body` → `NETEASE_NEWS_COOKIE` + `NETEASE_NEWS_BODY` | — | 登录态在自定义头 `User-tk`/`User-id`，不强求 Cookie |
| `WX_MIDEA` → `wx_midea` | `cookie##ucAccessToken` → `uid=..;sukey=..#AT` | Cookie 里的 `uid` | 小程序 Mist 系列，见 §3 |
| `GJJJ` → `gjjj` | `identityValue##openid##unionid` → `&` 连接 | identityValue | `openid`/`unionid` 缺失时留空段 |
| `FSINSTAX` → `fsinstax` | `uid##Authorization` → `uid&Authorization` | uid | uid 从 URL `/user/<数字>` 或 body 取 |
| `JDFLS` → `jdfls` | `PROJECT-ID##KUMI-TOKEN` → `PROJECT-ID&KUMI-TOKEN` | KUMI-TOKEN | ⚠️ 头部注释写反了，以代码 `ck_info[0]=PROJECT-ID` 为准 |
| `HTMWG` → `htmwg` | `Authorization##uuid` → `Authorization&uuid` | Authorization | uuid 从 URL 或 body 取 |
| `JD_WSCK` | `pin=..;wskey=..;` 多账号 `&` | pt_pin | pin 与 wskey 常在不同请求，插件有 12h pin 记忆；`wskey.py` 再换 `JD_COOKIE` |
| `sfsyUrl` | 只抽 `sessionId` / `_login_mobile_` / `_login_user_id_` / 可选 `suuid` | `_login_mobile_` | 埋点 Cookie 全丢；旧整段 Cookie 值会被自动清洗 |
| `COOKIE_QUARK` | 整段 URL 写成 `url=<URL>`，须含 `kps`/`sign`/`vcode` | — | 裸 URL 会让 quark.py 三段全空（历史 bug） |
| `pp_token` | `手机号#JWT`；手机号只是缓存 key，取不到时用 JWT 里的 identity/uid 或 payload 前段 | 手机号段 | JWT 必须 `eyJ` 开头且 ≥40 位 |
| `jrttjsbHeader` | 整段 Cookie，`@` 分隔多账号；UA 自动写 `jrttjsbUA` | `install_id` | 登录态关键字 `ssid`/`sessionid`/`open_id` 等任一 |
| `aeon_data` / `wdzhsy_token` | JSON 数组，按 `mobile` / `userId` 合并 | identKey | 同账号 token 更新覆盖该行 |
| `geely_val` / `volvo_val` | 单账号 JSON 对象（`{token,devicesn}` / `{refreshToken}`） | `__SINGLE__` | 永远只保留 1 槽，后抓覆盖前抓 |

### 2.4 京东系为什么不用再手动抓 `JD_COOKIE`

```
手机京东 App 登录/切账号
   ↓ 插件规则 34（请求 Cookie）/ 35（响应 Set-Cookie）
青龙变量 JD_WSCK = pin=jadonglin;wskey=AAJ...;
   ↓ cron 2「wskey转换」Zy143L_wskey_main/wskey.py
青龙变量 JD_COOKIE = pt_key=...;pt_pin=...
   ↓ 19 个京东任务（faker4 16 个 + smallfawn 2 个 + mortal-shaco daily_sign）
```

- 只在**带真实凭据**（`pt_key` 或 `wskey`）的请求里提取，避免探针请求塞入 `pt_pin=unitRouterTest` 脏值。
- `sh.jd.com` 只认 `/d` 登录回调路径。
- 青龙里 `jd_wskey`（id 29）和 `jd_wskey` 旧值已无消费脚本，可忽略。

### 2.5 变量状态汇总

MAP 共 90 个条目（对应 90 个独立青龙变量）：✅ 有值 29，🟡 占位待抓 10，⬜ 未创建 47，⚠️ 面板已停用 1，🟠 值待重抓 1，🟠 有值待核验 2

| 目标 | 青龙变量 | 状态 |
|---|---|---|
| 移动云盘 | `ydyp_ck` | ⬜ 未创建 |
| 东方烟草报 | `dfycToken` | ⬜ 未创建 |
| 北京现代 | `BJXD` | ✅ 有值 |
| 夸克网盘 | `COOKIE_QUARK` | ✅ 有值 |
| 得物 | `dwck` | ✅ 有值 |
| 摩托范 | `MOTO_TOKEN` | ✅ 有值 |
| 蔚来 | `WEILAI_TOKEN` | 🟠 有值待核验 |
| 奇瑞汽车 | `fmz200_chery_account` | 🟡 占位待抓 |
| 360社区 | `BBS360_COOKIE` | ⬜ 未创建 |
| 什么值得买 | `SMZDM_COOKIE` | ✅ 有值 |
| V2EX | `V2EX_COOKIE` | ⬜ 未创建 |
| 飞牛社区 | `FAMMI_COOKIE` | ✅ 有值 |
| 恩山论坛 | `ENSHAN_COOKIE` | ⬜ 未创建 |
| 有道云笔记 | `YOUDAO_COOKIE` | ⬜ 未创建 |
| 爱奇艺 | `IQIYI_COOKIES` | 🟡 占位待抓 |
| 九号出行 | `NINEBOT_ACCOUNTS` | ✅ 有值 |
| 滴滴 | `ddgyToken` | ✅ 有值 |
| 柠季 | `ningji_data` | ⬜ 未创建 |
| 美团 | `meituanCookie` | ✅ 有值 |
| 中国移动 | `chinaMobile` | ⬜ 未创建 |
| 中国联通 | `chinaUnicom` | ⚠️ 面板已停用 |
| 顺丰速运 | `sfsyUrl` | 🟠 值待重抓 |
| 海底捞 | `hdl` | ⬜ 未创建 |
| 华住会 | `huazhu` | ✅ 有值 |
| Keep | `Keep` | ✅ 有值 |
| 淘宝闪购 | `SHANGOU_CK` | ✅ 有值 |
| 酷狗概念版 | `KG_CK` | ⬜ 未创建 |
| 名创优品 | `MINISO_CK` | ✅ 有值 |
| 哈啰 | `HELLOBIKE_CK` | ✅ 有值 |
| WorkBuddy续期 | `WORKBUDDY_REFRESH_TOKEN` | ✅ 有值 |
| CodeBuddy | `WORKBUDDY_TOKEN` | ⬜ 未创建 |
| WorkBuddy | `WORKBUDDY_CN_TOKEN` | ✅ 有值 |
| 快手极速版 | `ks_ck` | ✅ 有值 |
| PP停车 | `pp_token` | ✅ 有值 |
| 京东 | `JD_WSCK` | ✅ 有值 |
| 多多果园 | `pdd_apple` | ✅ 有值 |
| 上海杨浦 | `ZZ_SHYP_TOKEN` | ⬜ 未创建 |
| 看雪论坛 | `ZZ_KANXUE_CK` | ⬜ 未创建 |
| 华润通 | `ZZ_HRT_TOKEN` | ⬜ 未创建 |
| 鸿星尔克 | `ZZ_ERKE` | ⬜ 未创建 |
| WPS会员 | `ZZ_WPS_CK` | ⬜ 未创建 |
| Trae | `ZZ_TRAE_SID` | ⬜ 未创建 |
| AgentRouter | `ZZ_AGENTROUTER` | ⬜ 未创建 |
| iTSK论坛 | `ZZ_ITSK` | ⬜ 未创建 |
| 大潮 | `ZZ_DACHAO` | ⬜ 未创建 |
| 头条极速版 | `jrttjsbHeader` | ✅ 有值 |
| 书旗小说 | `shuqiCookie` | ⬜ 未创建 |
| 高德地图 | `GD_Val` | ✅ 有值 |
| 喜马拉雅极速版 | `XMLY_SPEED_COOKIE` | ✅ 有值 |
| 小豆苗 | `XDM_Header` | ✅ 有值 |
| 携程 | `CTRIP_AUTH` | 🟠 有值待核验 |
| 途虎养车 | `TUHU_TOKEN` | 🟡 占位待抓 |
| 网易新闻 | `NETEASE_NEWS` | ⬜ 未创建 |
| 华住会H5 | `hzh_url` | 🟡 占位待抓 |
| 塔斯汀 | `tasiting` | ⬜ 未创建 |
| 联想 | `lenovo` | ⬜ 未创建 |
| 南方航空 | `CSAIR_CK` | ⬜ 未创建 |
| 好奇车生活 | `hqcsh` | ⬜ 未创建 |
| 美的会员 | `WX_MIDEA` | ⬜ 未创建 |
| Zippo芝宝 | `ZIPPO_ACCOUNTS` | 🟡 占位待抓 |
| 雀巢俱乐部 | `qchyjlb` | ⬜ 未创建 |
| 毛铺草本荟 | `mpcbh` | ⬜ 未创建 |
| 仰韶俱乐部 | `yshyjlb` | ⬜ 未创建 |
| 日清体验馆 | `rqtyg` | ⬜ 未创建 |
| 欧普照明 | `opple_ck` | ⬜ 未创建 |
| 叮当快药 | `ddky` | ⬜ 未创建 |
| 活力伊利 | `hlyl` | ⬜ 未创建 |
| 爷爷不泡茶 | `yybpc` | ⬜ 未创建 |
| 顾家家居 | `GJJJ` | ⬜ 未创建 |
| 富士instax | `FSINSTAX` | ⬜ 未创建 |
| 健达福利社 | `JDFLS` | ⬜ 未创建 |
| 海天美味馆 | `HTMWG` | ⬜ 未创建 |
| 长虹智慧家居 | `chmlck` | ⬜ 未创建 |
| 鑫禧 | `xinxi` | ⬜ 未创建 |
| 荷叶健康 | `hyjk` | ⬜ 未创建 |
| 植白说 | `zbs_token` | ✅ 有值 |
| 春风摩托 | `CFMOTO_COOKIE` | ✅ 有值 |
| 阿里云社区 | `aliyunWeb_data` | ⬜ 未创建 |
| 吉利汽车 | `geely_val` | ✅ 有值 |
| 沃尔沃汽车 | `volvo_val` | ✅ 有值 |
| 极氪汽车 | `ZEEKR_TOKEN` | 🟡 占位待抓 |
| 星星充电 | `startoken` | 🟡 占位待抓 |
| 起点阅读 | `QIDIAN_ACCOUNTS` | 🟡 占位待抓 |
| 雪佛兰 | `CHEVROLET_ACCOUNTS` | 🟡 占位待抓 |
| OPPO商城 | `OPPOSHOP_ACCOUNTS` | 🟡 占位待抓 |
| hifini | `hifini_KEY` | ⬜ 未创建 |
| 哔哩哔哩漫画 | `BILI_COMICS_CHECKIN` | ✅ 有值 |
| 建行生活 | `JHSH` | ⬜ 未创建 |
| 永旺Aeon | `aeon_data` | ⬜ 未创建 |
| 万达智慧商业 | `wdzhsy_token` | ⬜ 未创建 |


---

## 三、Loon 插件支持的小程序抓包完整清单（源码逐条核对）

> 本章是本次重整**新增的重点章节**。依据 `scripts/ql_cookie_capture.js`（1423 行）源码中 `MAP`、`pickValue()`、`SPLIT_RULES`、`normalizeValue()` 四个部分逐条核对，而不是按 README 的旧表抄写。
>
> 需要先区分三种"小程序"：
>
> | 类型 | 代表 | 凭证在哪 | Loon 能否抓 |
> |---|---|---|---|
> | **A. 直连 Cookie/Token 型** | 美的会员、Zippo、雀巢、植白说、永旺、柠季、携程、途虎 | HTTP 报文的 Header / Body / Response 里就有登录态 | ✅ **能抓**，本章逐一列出 |
> | **B. wxapp 框架型**（smallfawn `wxapp/` 目录 170 个） | 中通快递、唯品会、海尔智家 | 变量存的是 **openid**，靠自建 `wx_server` 把 openid 换成一次性 `code` 再登录；openid 产生在服务端，**报文里没有** | ❌ **抓不到**，见 §4 |
> | **C. 无签到脚本 / 脚本已禁用** | 极氪六条、星星充电、建行生活、万达 | 规则已就绪，但青龙侧任务禁用 | ⚠️ 规则能抓，但**没有现役脚本消费**，见 §5.4 |

### 3.1 可抓小程序的完整对照表（38 条）

表格字段说明：
- **触发入口**：打开哪个 App/小程序、进到哪个页面才会发出带凭证的请求（很多"抓不到"只是没触发过）。
- **源字段**：`pickValue()` 实际读取的字段名与校验条件（源码实证）。
- **青龙值格式**：`SPLIT_RULES` 合并后落库的最终形态。
- **cron 状态**：对应的青龙任务 ID 与启用状态；"无"表示插件抓到变量但青龙没有消费任务。
- **env 状态**：2026-12-17 OpenAPI 实读。

| 小程序 / 目标 | 触发入口（抓包域名） | 源字段与校验（源码） | 青龙变量 / 值格式 | 对应 cron | env 状态 |
|---|---|---|---|---:|---|
| **美的会员** | 微信打开美的会员小程序 → 会员中心；`mvip.midea.cn` | Cookie 须含 `uid=` + `sukey=`；头 `ucAccessToken`（兼容 `uc-access-token`） | `wx_midea` = `uid=..;sukey=..#ucAccessToken`；多账号换行 | 206 ⛔（wxapp 版已禁用，暂无直连任务） | ⬜ 未创建 |
| **Zippo 芝宝** | Zippo 会员中心小程序 → 我的；`wx-center.zippo.com.cn` | 头 `authorization` **原样保留 `Bearer`**（新 `zippo.py` 直接回放整串，禁止再用 `#`） | `ZIPPO_ACCOUNTS` 每行一个完整 Authorization；多账号换行 | 477 ✅ `zippo.py` | 🟡 占位待抓 |
| **雀巢会员俱乐部** | 小程序会员页；`crm.nestlechinese.com` | 头 `authorization`，剥 `Bearer ` | `qchyjlb` 换行多账号 | 360 ⛔（旧 ohhh 版）；wxapp 148 E 用另一变量 `nestle` | ⬜ 未创建 |
| **毛铺草本荟** | 小程序会员页；`mpb.jingjiu.com` | 头 `authorization`，剥 `Bearer ` | `mpcbh` 换行 | 354 ⛔；wxapp 134 E 用 `maopu` | ⬜ 未创建 |
| **仰韶会员俱乐部** | 小程序会员页；`hy.51pt.top` | 头 `authorization`，剥 `Bearer ` | `yshyjlb` 换行 | 375 ✅ `yshyjlb.js` | ⬜ 未创建 |
| **日清体验馆** | 小程序 → 兑换/签到；`prod-api.nissinfoodium.com.cn` | 头 `token`，剥 `Bearer ` | `rqtyg` 换行 | 363 ✅ `rqtyg.js` | ⬜ 未创建 |
| **欧普照明** | 欧普家游记小程序；`kfscrm.opple.com` | 头 `token`，剥 `Bearer `；`FALLBACK_CASE_ID=1000883` | `opple_ck`，多账号 `&` | 356 ✅ `opple_daily.py` | ⬜ 未创建 |
| **叮当快药** | 小程序登录后任意请求；`hapi.ddky.com` / `m.ddky.com` | **URL 参数** `loginToken`（长度 > 8） | `ddky` 换行 | 36 ✅ `ddsy.js` | ⬜ 未创建 |
| **活力伊利（小程序版）** | 小程序会员页；`msmarket.msx.digitalyili.com` | 头 `access-token` | `hlyl` 换行；与 `yili_daily.js` 同域不同变量 | 41 ⛔ `hlyl.js`；374 E `yili_daily.js` 用另一变量 | ⬜ 未创建 |
| **爷爷不泡茶** | 小程序会员页；`webapi.qmai.cn` | 头 `qm-user-token` | `yybpc` 换行 | 376 ✅ `yybpc.js` | ⬜ 未创建 |
| **顾家家居** | 小程序会员页；`mc.kukahome.com` | 头 `identityValue`（必需）+ `openid` + `unionid` | `gjjj` = `identityValue&openid&unionid`；多账号换行 | 327 ⛔（wxapp 95 E 用 `gujiajiaju`） | ⬜ 未创建 |
| **富士 instax 玩拍由我** | 小程序 → 我的；`instax.app.xcxd.net.cn` | 头 `Authorization`（剥 Bearer）+ uid（URL `/user/<数字>` 或 body） | `fsinstax` = `uid&Authorization` | 326 ✅ `fsinstax.js` | ⬜ 未创建 |
| **健达福利社** | 小程序 → 我的；`mole.ferrero.com.cn` | 头 `PROJECT-ID` + `KUMI-TOKEN`（顺序以代码为准） | `jdfls` = `PROJECT-ID&KUMI-TOKEN` | 332 ✅ `jdfls.js` | ⬜ 未创建 |
| **海天美味馆** | 小程序 → 会员页；`cmallapi.haday.cn` / `cmallwap.haday.cn` | 头 `Authorization`（剥 Bearer）+ `uuid`（URL 或 body） | `htmwg` = `Authorization&uuid` | 331 ⛔（wxapp 99 E 用 `haitian`） | ⬜ 未创建 |
| **长虹智慧家居** | 小程序绑定页；`hongke.changhong.com` | 头 `token`，长度校验 | `chmlck`，格式 `token#备注`，换行多账号 | 29 ✅ `changhongmeiling.py` | ⬜ 未创建 |
| **鑫禧 / 心喜** | 小程序会员页；`api.xinc818.com` / `cdn-api.xinc818.com` | 头 `sso` | `xinxi`，`&` 或换行 | 53 ✅ `xinxi.js` | ⬜ 未创建 |
| **荷叶健康** | 小程序 → 拼团/签到；`tuan.api.ybm100.com` / `www.heyejk.com` | 头 `token` | `hyjk` 换行 | 42 ✅ `hyjk.js` | ⬜ 未创建 |
| **植白说** | 小程序 → 登录；`www.kozbs.com` / `kozbs.com` | 头 `X-Dts-Token`（**业务 token，不是 openid**） | `zbs_token` 换行；配合 `ZBS_USER_ID` | 228 ✅ `zbs_checkin.py`（直连）；440 ⛔ `zbs.js` | ✅ 有值（32 字符） |
| **飞牛社区** | 网页版登录；`www.fnnas.com` | Cookie 含 `bbs_sid` | `FAMMI_COOKIE` | 279 ✅ `fnnasclub_sign.py`（读 `FNNASCLUB`，需核对） | ✅ 有值 |
| **Keep 奖牌** | Keep App/小程序；`api.gotokeep.com` | 头 `authorization`，剥 `Bearer ` | `Keep` 换行 | 333 ✅ `keep.js` | ✅ 有值 |
| **高德地图（小程序入口）** | 高德小程序 → 打车/登录；`dache.amap.com/common/wxmini?_ENCRYPT=` | **响应** `content.uid`/`adiu` + 头 `sessionid`；小程序入口会 base64 解 `_ENCRYPT` 拿 userId/deviceId/sessionId | `GD_Val` = `{"userId":"","adiu":"","sessionid":"..."}` | 无青龙 cron（插件内有 09:10 `amap_checkin.js` 凭据检查） | 🟠 有值待核验 |
| **柠季** | 小程序 → 顶部轮播「签到」活动页；`pos.meituan.com/api/v1/crm/frontend/campaign/display`（响应规则） | 头 `x-token` + 响应 `data.userInfo.cardInfo.cardId`（可带头 `campaignid`） | `ningji_data` = JSON `{"cardId":"..","campaignId":"..","token":".."}`，按 cardId 去重 | 444 ⛔（无现役脚本） | ⬜ 未创建 |
| **携程旅行** | 微信小程序 → 我的 → 签到；`m.ctrip.com/restapi/soa2/*` | **请求体 JSON** `head.auth`（长度 ≥ 8），body 必须能 `JSON.parse` | `CTRIP_AUTH` 每行一个 auth 串 | 465 ✅ `ctrip.js` | 🟠 有值待核验（64 位十六进制样值） |
| **途虎养车** | 小程序 → 会员/积分页；`cl-gateway.tuhu.cn` / `api.tuhu.cn` | 头 `token` / `authorization`（剥 Bearer，长度 ≥ 16） | `TUHU_TOKEN` = JSON 数组 `["tok1","tok2"]`，脚本自补 Bearer | 470 ✅ `tuhu.js`（paperclip） | 🟡 占位待抓 |
| **华住会 H5** | 小程序静默登录跳转；`hweb-minilogin.huazhu.com/bridge/jump` | **完整 URL**（须含 `redirectUrl=` 或 `/bridge/jump`） | `hzh_url` 整段 URL | 433 ⛔（wxapp 106 D 也停） | 🟡 占位待抓 |
| **好奇车生活** | 小程序签到页；`channel.cheryfs.cn` | 请求体参数 `accountId` | `hqcsh`，多账号 `#` | 330 ✅ `hqcsh.js` | ⬜ 未创建 |
| **春风摩托** | 春风动力 App → 我的；`c.cfmoto.com/jv/user/user_info`（响应规则） | 请求 Cookie 须含 `ticket=`，原样保留整段 | `CFMOTO_COOKIE` 每行一个整 Cookie（值不能含 `\|`） | 462 ✅ `cfmoto_checkin.py` | ✅ 有值 |
| **阿里云社区** | 网页登录 → 我的；`developer.aliyun.com/developer/api/my/user/getUser` | Cookie 须含 `login_aliyunid` / `login_aliyunid_ticket` / `tfstk` 等 | `aliyunWeb_data` 整段 Cookie，`@` 分隔 | 443 ✅ `aliyun_web.js` | ⬜ 未创建 |
| **吉利汽车** | App → 我的；`app.geely.com/my/getActionPost` | 头 `token` + `devicesn`（两者都要） | `geely_val` 单账号 JSON `{"token":"..","devicesn":".."}` | 445 ✅ `geely.js` | ✅ 有值（98 字符） |
| **沃尔沃汽车** | App 登录；`apigateway.digitalvolvo.com/app/iam/api`（响应规则） | 响应 `data.refreshToken` 或 URL `refreshToken=` | `volvo_val` 单账号 JSON `{"refreshToken":".."}` | 446 ✅ `volvo.js` | ✅ 有值（55 字符） |
| **极氪汽车** | App 登录后任意请求；`api-gw-toc.zeekrlife.com` | 头 `authorization` 原样（`Bearer eyJ...`，长度 ≥ 20） | `ZEEKR_TOKEN` 每行一个 Bearer 串；按 JWT 内 accountId 判重 | 447 ⛔ + 454–459 ⛔（六条全停） | 🟡 占位待抓 |
| **星星充电** | 小程序 → 积分签到页；`gateway.starcharge.com` | 头 `authorization` 原样（脚本**不加** Bearer） | `startoken` 每行一个；仅单账号 | 448 ⛔ `xxcd.js`（死循环）、461 ⛔ `xxcd.py` | 🟡 占位待抓 |
| **起点阅读** | App 签到页；`druidv6.if.qidian.com` | 头 `QDSign`（40+ 位 base64）+ 完整 `Cookie` | `QIDIAN_ACCOUNTS` 每行 `QDSign\|Cookie`（仅首个竖线分割） | 475 ✅ `task_fbfb17a0.py` | 🟡 占位待抓 |
| **雪佛兰** | App 签到；`ctwx.sgmlink.com` | 头 `cpctoken`（长度 ≥ 8） | `CHEVROLET_ACCOUNTS` 每行一个 | 464 ✅ `chevrolet.js` | 🟡 占位待抓 |
| **OPPO 商城** | App → 我的；`hd.opposhop.cn` / `store.oppo.com` | 头 `User-Agent` + 完整 `Cookie`（均须可打印 ASCII） | `OPPOSHOP_ACCOUNTS` 每行 `UA\|Cookie`（仅首个竖线分割） | 474 ✅ `sudojia_opposhop.js` | 🟡 占位待抓 |
| **建行生活** | App → 领券；`yunbusiness.ccb.com/clp_coupon` `txCtrl?txcode=A3341A038` 与 `autoLogin` | body + 头 `MID`；`autoLogin` 取 `DeviceId`/`MBCUserAgent`/`Body` | `JHSH_BODY` / `JHSH_LOGIN_INFO`，`\|` 分隔多账号 | 451 ⛔（无现役脚本） | ⬜ 未创建 |
| **永旺 Aeon** | 小程序静默登录；`api.aeonbuy.com/.../silentWechatMiniLogin`（响应规则） | 响应 `data{mobile,token,nickname}` | `aeon_data` JSON 数组，按 `mobile` 去重 | 452 ⛔（无现役脚本） | ⬜ 未创建 |
| **万达智慧商业** | 小程序会员页；`www.wandawic.com/api/wic-member-application/api/user/queryUser`（响应规则） | 头 `wic-member-token` + 响应 `data.userId` | `wdzhsy_token` JSON 数组，按 `userId` 去重 | 453 ⛔（无现役脚本） | ⬜ 未创建 |
| **网易新闻** | App → 我的 → 签到 → 点「签到」触发 `commit`；`c.m.163.com/uc/api/sign/v2/commit` | 保留 21 个自定义头（含 `User-tk`/`User-id`）+ 完整 body | `NETEASE_NEWS_COOKIE`（headers JSON）+ `NETEASE_NEWS_BODY` | 437 ✅ `neteasenews_ql.js` | ⬜ 未创建 |
| **哔哩哔哩漫画** | App → 我的；`app.bilibili.com/x/v2/account/myinfo` | 头 `x-bili-mid` + Cookie 中 `SESSDATA` + URL `access_key` | `BILI_COMICS_CHECKIN` = `{"account":{"<uid>":{"cookie":"SESSDATA=..","access_key":".."}}}` | 450 ✅ `Manga.js` | ✅ 有值 |
| **小豆苗** | App → 我的；`dm.yeemiao.com` | 头 `token`（长度 ≥ 16，非中文、非占位） | `XDM_Header` 换行，`@` 拼接 | 441 ✅ `yeemiao_xdm.js` | ✅ 有值 |
| **喜马拉雅极速版** | App → 我的；`m.ximalaya.com` | Cookie 必须同时含 `1&_token=` 与 `1&_device=` | `XMLY_SPEED_COOKIE` 单行 | 435 ✅ `xmly_speed.py` | ✅ 有值 |

> 表内 `⛔` 的脚本并非规则失效，而是**青龙任务被禁用**。规则仍然会在你触发时抓到变量；如果将来恢复任务，变量已就绪。

### 3.2 关键抓包动作速查（按"没触发 = 抓不到"排序）

| 目标 | 必做动作（只打开 App 不够） |
|---|---|
| 夸克网盘 | 进「奖励/抽奖」页，触发 `drive-m.quark.cn/1/clouddrive/act/growth/reward`，且 URL 必须带 `kps` + `sign` + `vcode` |
| 摩托范 | 重登 App → 我的页（`api.58moto.com/user/center/info/principal`）或抽奖页（`jsapi.58moto.com/coins/turntable/activity/draw`），需同时出现 token 和 uid |
| 高德地图 | 进小程序「打车/登录」，触发 `dache.amap.com/common/wxmini?_ENCRYPT=...`，且必须开 `http-response` 才能拿到响应里的 uid/adiu |
| 柠季 | 小程序顶部轮播图 → 签到活动页，触发 `pos.meituan.com/api/v1/crm/frontend/campaign/display` 的**响应** |
| 携程 | 微信「携程」小程序 → 我的 → 点一下签到按钮；抓 body 里含 `head.auth` 的 `/restapi/soa2*` 请求 |
| 途虎 | 小程序 → 会员/积分页，触发 `cl-gateway.tuhu.cn` 任意带 `token` 头的请求 |
| PP 停车 | App 登录后进「我的/车位/缴费」，`user-api.4pyun.com/rest/2.0/user/whoami`（头 `Authorization: Bearer eyJ…`）即可，手机号不是必需 |
| 网易新闻 | 我的 → 签到 → **点签到按钮**，触发 `commit`（不是打开 App） |
| 永旺 Aeon | 小程序 → 会员/签到页，触发 `silentWechatMiniLogin` 的**响应** |
| 万达 | 小程序会员页，触发 `queryUser` 的**响应**（同时需要头 `wic-member-token`） |
| 美的会员 | 小程序会员中心，抓带 `uid`/`sukey` Cookie + `ucAccessToken` 头的请求 |
| 植白说 | 小程序完成微信授权登录，触发带 `X-Dts-Token` 头的请求 |
| Zippo | 会员中心「我的」，抓 `wx-center.zippo.com.cn` 下带 `authorization` 的请求 |
| 星星充电 | 小程序积分签到页，触发 `gateway.starcharge.com/apph5/.../starPoint/sign` |
| 京东 | App 登录或切换账号那一下（wskey 只在 Set-Cookie 里出现），或普通带登录 Cookie 的请求 |

### 3.3 小程序多字段拼接（手工填变量时照这个格式）

| 变量 | 拼接顺序 | 示例 | 判重键 |
|---|---|---|---|
| `wx_midea` | `uid=..;sukey=..` **#** `ucAccessToken` | `uid=123456;sukey=abcdef#eyJhbGci...` | Cookie 里 `uid` |
| `gjjj` | `identityValue` **&** `openid` **&** `unionid` | `idv_xxx&o1234567...&u1234567...` | identityValue |
| `fsinstax` | `uid` **&** `Authorization` | `88812345&Bearer eyJhbGci...` | uid |
| `jdfls` | `PROJECT-ID` **&** `KUMI-TOKEN` | `proj_88&kumi_abc123` | KUMI-TOKEN（PROJECT-ID 是共用项目号，**不能**用来判重） |
| `htmwg` | `Authorization` **&** `uuid` | `auth_xxx&uuid_yyy` | Authorization |
| `NINEBOT_ACCOUNTS` | `Authorization` **\|** `deviceId`，每行一个 | `Bearer eyJ...\|abc123def` | deviceId |
| `QIDIAN_ACCOUNTS` | `QDSign` **\|** `Cookie`，每行一个 | `abc...\|QDSign=xx; ...` | `\|` 后的 Cookie 段 |
| `OPPOSHOP_ACCOUNTS` | `User-Agent` **\|** `Cookie`，每行一个 | `Mozilla/5.0 (...)...\|token=xx; ...` | `\|` 后的 Cookie 段 |
| `aeon_data` / `wdzhsy_token` | JSON 数组 `[{...},{...}]` | `[{"mobile":"138...","token":"...","nickname":"..."}]` | `mobile` / `userId` |
| `BILI_COMICS_CHECKIN` | JSON 对象，按 uid 分账号 | `{"account":{"12345":{"cookie":"SESSDATA=...","access_key":"..."}}}` | uid |

> **插件已经自动做拼接**：你只需在 Loon 里触发请求，收通知确认"✅ 已同步青龙"即可。手工拼接仅用于插件不可用时的兜底。

### 3.4 植白说：为什么要分 `zbs` 与 `zbs_token`

- `zbs`（wxapp `zbs.js` 的变量）存的是 **openid**，脚本拿它向自建 `wx_server` 换 code，再调 `login_by_weixin` 换业务 token；**openid 不会出现在任何 HTTP 报文里**，所以 Loon 抓不到。
- `zbs_token` 存的是登录后业务接口头里的 `X-Dts-Token`，这是**终态凭证**，能直接调 `https://www.kozbs.com/demo/wx/*`。插件第 77 条规则把它单独存进 `zbs_token`，**不会覆盖 `zbs`**。
- 青龙里 440 `zbs.js` 已连续多天只有"开始!"没有"结束!"，且 `zbs`/`wx_server_url`/`wx_auth` 三个依赖均未配置 → 该任务实际跑不起来。
- 现在用的是 **228 `zbs_checkin.py`**（命令 `task zbs_checkin.py`）：只读 `zbs_token` + `ZBS_USER_ID`（默认 653092），调用链 `home/signDay` 查状态 → `home/sign` 签到 → `user/getUserIntegral` 复核积分；2026-12-15 实测积分 42 → 43 成功。
- **建议**：保留 228，停用 440；只要偶尔打开一次小程序让插件刷新 `zbs_token`，直连签到就能长期跑。

### 3.5 小程序抓不到时，按这个顺序排查

1. **确认请求进没进脚本**：Loon → 插件参数加 `QL_DEBUG=1`，打开小程序点几下：
   - 连通知都没有 → MitM/证书没生效，回 §6.2；
   - 收到「🔍 未命中规则」→ 域名没在插件里，需补 `MAP` + `[MITM] hostname`；
   - 收到「命中 XXX 但未捕获凭证」→ 多半是没登录，或这条请求不带凭证（比如只打开了首页）。
2. **确认是否触发了正确页面**：见 §3.2 的"必做动作"。90% 的"抓不到"是没点签到/会员中心。
3. **确认是 B 类 wxapp 框架**：如果目标在 §4 的 170 行清单里，那本来就抓不到——要么搭 `wx_server`，要么找对应的直连脚本（如植白说 228）。
4. **确认源字段是否匹配**：例如高德要响应体、携程要 body 里的 `head.auth`、Zippo 要完整 `Bearer` 串不剥前缀、美的要 `uid`+`sukey` 同时出现。
5. **确认青龙任务是否还启用**：极氪、星星充电、建行、永旺、万达、柠季的规则还在，但任务已禁用（§5.4），抓到变量也没有脚本跑。

---

## 四、微信 wxapp 框架（170 个任务）—— 一次抓包全部激活？先看清前提

### 4.1 框架原理（必须先读懂，否则会白抓）

这 170 个小程序的脚本**不存 Cookie**，共用一套"微信小程序 code 中转"框架：

```js
const wechat = new WeChatServer({
    url:   process.env.wx_server_url || "http://192.168.31.196:8787",  // 自建微信 code 服务
    appid: MINI_APP_ID,   // 每个小程序不同，脚本内置
    auth:  process.env.wx_auth || "",                                  // 调用凭证
});
// 脚本拿 wx_server 返回的 code → 调小程序自身 login_by_weixin 换 token → 签到
```

所以：
- 变量存的是 **openid / 账号标识**，不是登录态；
- openid 产生在**微信服务端**（`jscode2session`），小程序只把一次性 `code` 发给业务服务器，**openid 根本不出现在 HTTP 报文里**；
- `wx_server` 是你自己部署的私有中转（默认 `http://192.168.31.196:8787`），靠微信开发者工具预先绑定 openid 才能按 openid 换 code；
- **Loon 插件抓不到这 170 个任务的凭证**。旧文档里"一次抓包全部激活"的说法只在"你已经搭好 wx_server"时成立。

> **当前最大缺口**：青龙 95 个 env 里**没有** `wx_server_url` 和 `wx_auth`。也就是说 163 个启用的 wxapp 任务目前全部处于缺凭证状态，跟抓包没关系。

### 4.2 `openid` / 账号标识怎么来

| 项目 | 内容 |
|---|---|
| 前提 | 先部署 `wx_server` 服务（青龙里的 `wcs.js`，cron 200，是通用节点），并在微信开发者工具里绑定小程序 openid |
| 抓包入口 | 打开对应小程序 → 完成微信授权 → 进「我的/会员中心」；检索该小程序业务域名 + `servicewechat.com` |
| 收什么 | 登录/鉴权请求里的 **openid** 或账号标识；部分脚本用头 `X-Dts-Token` / `user-token` |
| 校验特征 | openid 常以 `o` 开头 28 位；token 为 JWT 或长随机串 |
| 填入变量 | 每个脚本头部注释标注的小写变量（下表"变量名"列），多账号按脚本要求用 `&` 或换行 |
| 准确变量名 | 下表是从脚本文件名推断的通用规律，**以脚本头注释"变量名称："为准**：`docker exec qinglong head -20 <脚本路径>` |

### 4.3 wxapp 任务全清单（170 条：163 启用 / 7 禁用）

| cron ID | 小程序 / 任务 | 脚本文件 | 状态 | 变量名（脚本头） | AppID | 抓包检索域名 |
|---:|---|---|:---:|---|---|---|
| 440 | 植白说小程序 | `zbs.js` | ✅ 启用 | — | — | — |
| 232 | 提现免费券.py | `提现免费券.py` | ⛔ 禁用 | 提现免费券 | - | https://discount.wxpapp.wechatpay.cn |
| 231 | 中通快递 | `ztkd.js` | ✅ 启用 | ztkd | wx7ddec43d9d27276a | https://hdgateway.zto.com |
| 230 | zippo会员 | `zippo.js` | ⛔ 禁用 | zippo | wxaa75ffd8c2d75da7 | https://wx-center.zippo.com.cn |
| 229 | zhanma.js | `zhanma.js` | ✅ 启用 | — | — | — |
| 227 | 微盟会员签到 | `yzyj.js` | ✅ 启用 | yzyj | wxa61f98248d20178b | https://xapi.weimob.com |
| 226 | 戴可思小程序签到 | `yz9d.js` | ✅ 启用 | dks | wx9d46d96c4c35a53a | https://h5.youzan.com |
| 225 | tuoluzhe拓路者小程序签到 | `yz19.js` | ✅ 启用 | tuoluzhe | wx19afe76fc30d5c37 | https://h5.youzan.com |
| 224 | 云朵叮叮微信小程序签到 | `yunduodingding.js` | ✅ 启用 | yunduodingding | wx5dbc7b1ca99bca9c | https://h5.youzan.com |
| 223 | 中粮悦喜荟 | `yuexihui.js` | ✅ 启用 | yuexihui | wx4a9b92a0680e7b29 | https://yxh.cofco.com |
| 222 | 视软ytb2统一签到 | `ytb2_all.js` | ✅ 启用 | ytb2_all | wx0a73bcd6f11e05e3 | https://ytb2.zs-shiruan.cn/api |
| 221 | 有赞通用签到 | `youzan.js` | ✅ 启用 | youzan | - | https://uic.youzan.com |
| 220 | ykb_huiyuan统一签到 | `ykb_all.js` | ✅ 启用 | ykb_all | wxf133aa0a4f191ffc | https://pw.gzych.vip |
| 219 | 伊家乐享会 | `yjlxh.js` | ✅ 启用 | yjlxh | wxd606233dfaf91cae | https://msmarket.msx.digitalyili.com |
| 218 | 华润壹票达 | `yipiaoda.js` | ✅ 启用 | yipiaoda | wx70c418a86bc52a9f | https://crld.caiyicloud.com |
| 217 | 影视飓风小程序签到 | `yingshujufeng.js` | ✅ 启用 | yingshijufeng | wx92782ef90ebc836d | https://h5.youzan.com |
| 216 | 衣城通 | `yichengtong.js` | ✅ 启用 | yichengtong | wxc4eaf0fd0c97862f | https://api.yctjob.com |
| 215 | 优点云创 | `ydyc.js` | ✅ 启用 | ydyc | wx96eb3beaea480465 | https://youdianyunchuan.weimbo.com/api/ind… |
| 214 | 小紫有约签到 | `xzyy.js` | ✅ 启用 | xzyy | wx3db193ecdebd3fea | 走 wxapp 框架（wx_server_url 中转，无需业务域名） |
| 213 | 小米社区签到 | `xmsq.js` | ✅ 启用 | xmsq | wx240a4a764023c444 | https://account.xiaomi.com |
| 212 | 芯享会签到 | `xinxianghui.py` | ✅ 启用 | xinxianghui | wx13ce9eedfb50ea1b | https://jbl-xxh-api.91dh.com.cn |
| 211 | 小铛家 | `xiaodangjia.js` | ✅ 启用 | xiaodangjia | wx7f5bc6f204abc629 | https://lm.api.sujh.net |
| 210 | 携程会员签到 | `xchy.js` | ✅ 启用 | xchy | wx0e6ed4f51db9d078 | https://m.ctrip.com |
| 209 | 喂自由签到 | `wzy.js` | ✅ 启用 | wzy | wx75813e4a771649e5 | https://phapi.nutriciaeln.com.cn |
| 208 | 提现笔笔省领券 | `wxzf.js` | ✅ 启用 | wxzf | wxdb3c0e388702f785 | https://servicewechat.com |
| 207 | 骁龙骁友会 | `wx_xlxyh.js` | ✅ 启用 | wx_xlxyh | wx026c06df6adc5d06 | https://qualcomm.boysup.cn/qualcomm-app |
| 206 | 微信小程序 - 美的会员 | `wx_midea.js` | ⛔ 禁用 | — | — | — |
| 205 | 无影云电脑签到 | `wuyingyundiannao.py` | ✅ 启用 | wuyingyundiannao | wx66f97ce0a56f08c7 | https://account.aliyun.com |
| 204 | 五个女博士微信小程序签到 | `wugenvboshi.js` | ✅ 启用 | wugenvboshi | wx271704a01704744b | https://h5.youzan.com |
| 203 | 薇诺娜签到 | `wrn.js` | ✅ 启用 | wrn | wx250394ab3f680bfa | https://api.qiumeiapp.com/zg-activity/zg-d… |
| 202 | WPS | `wps.js` | ⛔ 禁用 | wps | wx2f333d84a103825d | https://account.wps.cn |
| 201 | 唯品会签到 | `wph.js` | ✅ 启用 | wph | wxe9714e742209d35f | https://mapi.vip.com |
| 200 | wcs.js | `wcs.js` | ✅ 启用 | — | — | — |
| 199 | 花生帮粉丝俱乐部签到任务 | `wb.js` | ✅ 启用 | wb | wx841a8e9e6972a9a6 | https://restapi.supercarrier8.com |
| 198 | 丸丫甄选签到 | `wanyazhenxuan.js` | ✅ 启用 | wyzx | wx35322299c6492f6e | https://h5.youzan.com |
| 197 | 万家乐会员俱乐部 | `wanjiale.js` | ✅ 启用 | wanjiale | wx07b7a339bb2cf065 | https://wakecloud.chinamacro.com |
| 196 | 汤星球 | `txq.js` | ✅ 启用 | txq | wx9bb6d5ac457bd69d | https://vip.by-health.com |
| 195 | 腾讯地图 | `txdt.js` | ✅ 启用 | txdt | wx7643d5f831302ab0 | https://miniapp.map.qq.com |
| 194 | 谢瑞麟小程序签到 | `tslj.js` | ✅ 启用 | tslj | wx439d0e0cc6742818 | https://tslmember-crm.tslj.com.cn |
| 193 | 甜润世界签到 | `trsj.js` | ✅ 启用 | trsj | wx210e40a77dbe7a27 | https://m.ahzyssl.com |
| 191 | 天牛旧衣服回收签到 | `tnjy.js` | ✅ 启用 | tnjy | wx887c2f947bffa76e | https://tianniunew.fzjingzhou.com |
| 189 | 谭木匠会员俱乐部签到 | `tmj.js` | ✅ 启用 | tmj | wxc6f9e3b38b25b840 | https://mall-mobile-v6.vecrp.com/mobile |
| 187 | 天机观签到 | `tjg.js` | ✅ 启用 | tjg | wx7829675630d0305e | https://xcx.tianjiguan.cn |
| 185 | 途虎养车签到 | `thyc.js` | ✅ 启用 | thyc | wx27d20205249c56a3 | https://cl-gateway.tuhu.cn |
| 184 | 同程旅行里程签到 | `tclx_lc.js` | ✅ 启用 | tclx_lc | wx336dcaf6a1ecf632 | https://wx.17u.cn |
| 183 | 深圳春茧未来荟签到 | `szgc.js` | ✅ 启用 | szgc | wx6b10d95e92283e1c | 走 wxapp 框架（wx_server_url 中转，无需业务域名） |
| 182 | stokke小程序 | `stokke.js` | ✅ 启用 | stokke | wxe232c36aaca3dc1a | https://www.stokkeshop.cn |
| 181 | 上美广场签到 | `smgc.js` | ✅ 启用 | smgc | wx383a677b99e64655 | https://m.mallcoo.cn |
| 180 | 创维会员中心 | `skyworth.js` | ✅ 启用 | skyworth | wxff438d3c60c63fb6 | https://uc-api.skyallhere.com/miniprogram/… |
| 179 | sinsin微信小程序签到 | `sinsin.js` | ✅ 启用 | sinsin | wxdc40acf03fc92e6f | https://h5.youzan.com |
| 178 | 申工社 | `shengongshe.js` | ✅ 启用 | shengongshe | wx63d70210fcc108fd | https://fwdt.shszgh.cn |
| 177 | 社服益寿活动 | `shefuyishou.js` | ✅ 启用 | shefuyishou | wx8ac1f54b8fc39c6c | https://ylapi.luckystarpay.com |
| 176 | 善羿科技 | `shanyi.js` | ✅ 启用 | shanyi | wxc59eee06736849e8 | https://net.todaypayforyou.fun |
| 175 | 顺丰速运签到 | `sf.js` | ✅ 启用 | sf | wxd4185d00bf7e08ac | https://ucmp.sf-express.com |
| 174 | 三福会员签到 | `sanf.js` | ✅ 启用 | sanf | wxfe13a2a5df88b058 | https://crm.sanfu.com |
| 173 | 认养一头牛签到 | `rytyn.js` | ✅ 启用 | rytyn | wx0408f3f20d769a2f | https://www.milkcard.mall.ryytngroup.com |
| 172 | 红人库签到 | `rrk.js` | ✅ 启用 | rrk | wx44356198837c0121 | https://xapi.weimob.com |
| 171 | 老板电器ROKI签到 | `roki.js` | ✅ 启用 | roki | wxba70fb8e3eb3aab9 | https://aio.myroki.com |
| 170 | RIO微醺俱乐部 | `rio.js` | ✅ 启用 | rio | wx225b10f204323da5 | https://club.rioalc.com/api/miniprogram |
| 169 | 期云积签兑 | `qyqd.js` | ✅ 启用 | qyqd | wx958515f1809b73c0 | https://api.jiqiandui.cn |
| 168 | 趣蛙/匠心优选 | `quwa_jxyx.js` | ✅ 启用 | quwa_jxyx | wxddaa0832e6acc5f1 | https://api.quwayouxuan.com |
| 167 | 趣淘卡 | `qutaoka.js` | ✅ 启用 | qutaoka | wx479a4a95ec031d79 | https://taotaoka.languoyun.cn |
| 166 | 群脉平台签到 | `quncrm.js` | ✅ 启用 | quncrm | - | https://oauth.quncrm.com |
| 165 | 全棉时代签到 | `quanmianshidai.py` | ⛔ 禁用 | quanmianshidai | wxdfcaa44b1aa891a7 | https://sg01.purcotton.com |
| 164 | 腾讯电脑管家登录 | `qqpcmgr.js` | ✅ 启用 | qqpcmgr | - | https://open.weixin.qq.com |
| 163 | 洽洽会员俱乐部 | `qqhyjlb.js` | ✅ 启用 | qqhyjlb | wxc72491b6cd007333 | https://vip.qiaqiafood.com |
| 162 | 全棉时代签到 | `qmsd.js` | ✅ 启用 | qmsd | wxdfcaa44b1aa891a7 | https://nmp.pureh2b.com |
| 161 | 企迈qmai平台签到 | `qmai.js` | ✅ 启用 | qmai | - | https://webapi.qmai.cn |
| 160 | 千金健康生活微信小程序签到 | `qianjinjiankang.js` | ✅ 启用 | qianjinjiankang | wxf5a93358ebb65e29 | https://rs-crm.qjyy.com |
| 159 | 拼多多果园签到 | `pddgy.js` | ✅ 启用 | pddgy | wx32540bd863b27570 | https://api.pinduoduo.com |
| 158 | 拼多多果园公众号版 | `pddgy-公众号版.js` | ✅ 启用 | pddgy_gzh | wx839691cce7c102bb | https://api.pinduoduo.com |
| 157 | 呼啦圈小程序签到 | `parkson.js` | ✅ 启用 | parkson | wx89a714fb03b61b99 | https://smp-api.iyouke.com/dtapi |
| 156 | OPPO | `oppo.js` | ✅ 启用 | oppo | wxe705c556754a1de2 | https://omoapplet-api-cn.heytap.com |
| 155 | Ole超市签到 | `olecs.js` | ✅ 启用 | olecs | wx6c61aaeba1551439 | https://ole-app.crvole.com.cn |
| 154 | 奈雪签到 | `nxdc.js` | ✅ 启用 | nxdc | wxab7430e6e8b9a4ab | https://tm-api.pin-dao.cn |
| 153 | 浓五的酒馆 | `nwdjg.js` | ✅ 启用 | nwdjg | wxed3cf95a14b58a26 | https://servicewechat.com |
| 152 | 牛牛短剧签到 | `nndj.js` | ✅ 启用 | nndj | wxcb95401f250e9a53 | https://api.tianjinzhitongdaohe.com/sqx_fa… |
| 151 | 牛油谷 | `niuyougu.js` | ✅ 启用 | niuyougu | wxfa2a1ee65e3c9122 | https://app.niuyougu.com.cn |
| 150 | 日清食品签到 | `nissin.js` | ✅ 启用 | nissin | wx21b71db59d93bd6d | https://foodhall-prod-api.nissinfoodium.co… |
| 149 | 纳爱斯品质生活签到 | `nice.js` | ✅ 启用 | nice | wx231879a144b5879e | https://m.pailifan.com/xcx |
| 148 | 雀巢会员俱乐部 | `nestle.js` | ✅ 启用 | nestle | wxc5db704249c9bb31 | https://crm.nestlechinese.com/openapi/ |
| 147 | 蜜雪冰城 | `mxbc.js` | ✅ 启用 | mxbc | wx7696c66d2245d107 | https://mxsa.mxbc.net/api |
| 146 | 慕斯小程序签到 | `musi.js` | ✅ 启用 | musi | wx03527497c5369a2c | https://atom.musiyoujia.com |
| 145 | 每天有乐 | `mtyl.js` | ✅ 启用 | mtyl | wxd84920ac8965ee21 | https://bcportal.app.swirecocacola.com |
| 144 | 玛氏宠享会签到 | `mscxh.js` | ✅ 启用 | mscxh | wxd96d7e6249780c6a | 走 wxapp 框架（wx_server_url 中转，无需业务域名） |
| 143 | 美孚臻享俱乐部签到 | `mobil.js` | ✅ 启用 | mobil | wx46f9572cac706c22 | https://www.rewards.mobil.com.cn |
| 142 | 米其林会员小程序 | `miqilin.js` | ✅ 启用 | miqilin | wx14413dafd16b9540 | https://ulp.michelin.com.cn |
| 141 | 米萌生活 | `mimengshenghuo.js` | ✅ 启用 | mimengshenghuo | wx9939a74ee8a8522a | https://shd.luxingiot.com |
| 140 | 蜜蜂惊喜社微信小程序签到 | `mifengjingxishe.js` | ✅ 启用 | mifengjingxishe | wx3aa848f81dfa0967 | https://h5.youzan.com |
| 139 | 麦富迪会员签到 | `mfd.js` | ✅ 启用 | mfd | wx278a2ed79c5182f8 | https://cdp.myfoodiepet.com |
| 138 | 梦想家TSE微信小程序签到 | `mengxiangjia.js` | ✅ 启用 | mengxiangjia | wx696605f7e70c1e24 | https://smp-api.iyouke.com/dtapi |
| 137 | 美的小天鹅 | `mdxtn.js` | ✅ 启用 | mdxtn | wx33856a6b31431c6e | https://littleswanmp.midea.com |
| 136 | 美的会员签到 | `mdhy.js` | ✅ 启用 | mdhy | wx49a622805968d156 | https://mcsp.midea.com |
| 135 | 名创优品签到 | `mcyp.js` | ✅ 启用 | mcyp | wx2a212470bade49bf | https://cdn-storeexpress.miniso.com |
| 134 | 毛铺草本荟 | `maopu.js` | ✅ 启用 | maopu | wxefd0fe341e06b815 | https://mpb.jingjiu.com |
| 133 | 绿鼻子微信小程序签到 | `lvbizi.js` | ✅ 启用 | lvbizi | wxb5e0776d46610093 | https://h5.youzan.com |
| 132 | 骆驼户外运动城签到 | `lthwy.js` | ✅ 启用 | lthwy | wx3d2bdbf67041d80e | https://xapi.weimob.com |
| 131 | 龙湖天街签到 | `longfor.js` | ✅ 启用 | longfor | wx50282644351869da | https://gw2c-hw-open.longfor.com |
| 130 | 绿蜜蜂签到 | `lmf.js` | ✅ 启用 | lmf | wx6fcde446296d9588 | https://lmf.lvmifo.com/api |
| 129 | 漓泉啤酒签到 | `liquanpijiu.py` | ✅ 启用 | liquanpijiu | wx08dabaec2783f4e9 | https://api.mbr.liquan.com/api |
| 128 | 烈儿宝贝小程序签到 | `lieer.js` | ✅ 启用 | lieer | wxf98a118ca21bbf5f | https://smp-api.iyouke.com/dtapi |
| 127 | 绿动新球签到 | `ldxq.js` | ✅ 启用 | ldxq | wxa61a45f180dec800 | https://servicewechat.com |
| 126 | 老板服务微商城 | `laobanfw.js` | ✅ 启用 | laobanfw | wxc8c90950cf4546f6 | https://vip.foxech.com |
| 125 | 快集合 | `kuaijihe.js` | ✅ 启用 | kuaijihe | wx02092e8c44221583 | https://exp2.jintaocms.top |
| 124 | 可口可乐小程序 | `kekoukele.js` | ✅ 启用 | kekoukele | wxa5811e0426a94686 | https://member-api.icoke.cn |
| 123 | 康师傅畅饮社 | `kangshifu.js` | ✅ 启用 | ksfcys | wx54f3e6a00f7973a7 | https://club.biqr.cn/ |
| 122 | 旧衣小二 | `jyxe.js` | ✅ 启用 | jyxe | wx426d52c8130b8559 | https://jiuyixiaoer.fzjingzhou.com |
| 121 | 旧衣客签到 | `jyk.js` | ✅ 启用 | jyk | wx3f0209cc35a953a4 | https://jyk.scjyx.com |
| 120 | 酒仙签到 | `jx.js` | ✅ 启用 | jx | wx244a18142bb0c78a | https://newappuser.jiuxian.com |
| 119 | 橘子樱桃微信小程序签到 | `juziyingtao.js` | ✅ 启用 | juziyingtao | wx6a81bb0575a8b55c | https://h5.youzan.com |
| 118 | 君品荟 | `junpinhui.js` | ✅ 启用 | junpinhui | wx8d41cdc44c8aeaab | https://fm.exijiu.com |
| 117 | 捷停车签到 | `jtc.js` | ✅ 启用 | jtc | wx24b70f0ad2a9a89a | https://www.jslife.com.cn |
| 116 | 杰士邦会员中心 | `jsb.js` | ✅ 启用 | jsb | wx5966681b4a895dee | https://api.vshop.hchiv.cn |
| 115 | 嘉立创签到 | `jlc.js` | ✅ 启用 | jlc | wx6c7b851c877dba42 | https://m.jlc.com |
| 114 | 劲友家小程序签到 | `jingyoujia.js` | ✅ 启用 | jingyoujia | wx10bc773e0851aedd | https://jjw.jingjiu.com/app-jingyoujia |
| 113 | jingjianx统一签到 | `jingjianx_all.js` | ✅ 启用 | jingjianx_all | wx533baf4b9428d47f | https://capi.jingjianx.vip |
| 112 | 金典有机生活签到 | `jdyj.js` | ✅ 启用 | jdyj | wxf32616183fb4511e | https://msmarket.msx.digitalyili.com |
| 111 | 京东Code采集 | `jdcode.js` | ✅ 启用 | jdcode | wx2f5d8f9715c59d10 | https://wq.jd.com |
| 110 | 加多宝Club签到 | `jdbclub.js` | ✅ 启用 | jdbclub | wx8371875e443e177f | https://api-mp.jdbchina.com |
| 109 | iyouke平台签到 | `iyouke.js` | ✅ 启用 | iyouke | - | https://smp-api.iyouke.com |
| 108 | iqoo社区 | `iqoo.js` | ✅ 启用 | iqoo | wxcf4266fbc9463132 | https://bbs-api.iqoo.com/api/ |
| 107 | demogic会员 | `hxek.js` | ✅ 启用 | hxek | wxa1f1fa3785a47c7d | https://hope.demogic.com |
| 106 | 华住会 | `huazhu.js` | ⛔ 禁用 | huazhu | wx286efc12868f2559 | https://hweb-minilogin.huazhu.com |
| 105 | 好人家签到 | `hrj.js` | ✅ 启用 | hrj | wx160c589739c6f8b0 | https://xapi.weimob.com |
| 104 | 厚工坊 | `hougongfang.js` | ✅ 启用 | hougongfang | wx5dd1e38d5312e70b | https://api.hgf1862.com |
| 103 | 红色火箭签到 | `hongsehuojian.py` | ✅ 启用 | hongsehuojian | wx1b44c3ad181bde16 | https://index.amcfortune.com |
| 102 | 海澜之家签到 | `hlzj.js` | ✅ 启用 | hlzj | wx315431cc3b5e930f | https://gmdevpro.hlzjppgl.cn |
| 101 | 活力伊利 | `hlyili.js` | ✅ 启用 | hlyili | wx06af0ef532292cd3 | https://msmarket.msx.digitalyili.com |
| 100 | 海信爱家 | `hisense_aijia.js` | ✅ 启用 | hisense_aijia | wxf488d623a17cd7b5 | https://mobile-aiot.hismarttv.com |
| 99 | 海天美味馆小程序 | `haitian.js` | ✅ 启用 | haitian | wx7a890ea13f50d7b6 | https://cmallapi.xkmm.cn/buyer-api |
| 98 | 海尔智家签到 | `haier.js` | ✅ 启用 | haier | wxe24b2f1f4e378891 | https://zj.haier.net |
| 97 | 国乐酱酒 | `gyjj.js` | ✅ 启用 | gyjj | wxeff120e4d11594c0 | https://member.guoyuejiu.com/api |
| 96 | 谷雨小程序 | `guyu.js` | ✅ 启用 | guyu | wxda948f3be0afc375 | https://mall-mobile-v6.vecrp.com |
| 95 | 顾家小程序签到 | `gujiajiaju.js` | ✅ 启用 | gujiajiaju | wx0770280d160f09fe | https://mc.kukahome.com/club-server |
| 94 | 广汽丰田新能源签到 | `gac.js` | ✅ 启用 | gac | wxd8a42d1c0c59c15d | https://xcx.nevapp.gtmc.com.cn |
| 93 | 风云再起北京 | `fyzq.js` | ✅ 启用 | fyzq | wxbc00cc79a68e2305 | https://applet.njqsmx.com |
| 92 | 一汽丰田丰享汇 | `fxh.js` | ✅ 启用 | fxh | wxdc0171c19d8ff575 | https://fxh.ftms.com.cn |
| 91 | 复游会 | `fuyouhui.js` | ✅ 启用 | fuyouhui | wx1fa4da2889526a37 | https://apis.folidaymall.com |
| 90 | 逢三得利吧小程序 | `fsdlb.js` | ✅ 启用 | fsdlb | wxb33ed03c6c715482 | https://xiaodian.miyatech.com/api |
| 89 | 飞蚂蚁旧衣回收 | `fmy.js` | ✅ 启用 | fmy | wx501990400906c9ff | https://openapp.fmy90.com |
| 88 | 飞鹤星妈会 | `fhxmh.js` | ✅ 启用 | fhxmh | wxc83b55d61c7fc51d | https://momclub.feihe.com |
| 87 | 敷尔佳小程序签到 | `fej.js` | ✅ 启用 | fej | wx7ff0b3a99cb13b43 | https://h5.youzan.com |
| 86 | 飞鹤微信小程序签到 | `feihe.js` | ✅ 启用 | feihe | wx4205ec55b793245e | https://www.feihevip.com |
| 85 | 发发藏宝洞小程序签到 | `fafa.js` | ✅ 启用 | fafa | wxd15ddc3916302f35 | https://smp-api.iyouke.com/dtapi |
| 84 | 得物种树签到 | `dw.js` | ✅ 启用 | dw | wx3c12cdd0ae8b1a7b | https://app.dewu.com |
| 83 | DT生活签到 | `dtsh.js` | ✅ 启用 | dtsh | wx51a2021dd921f747 | https://ebeikeapi.ebeck.cn |
| 82 | 都市甜心签到 | `dstx.js` | ✅ 启用 | dstx | wx46abbbcfa7cf571a | 走 wxapp 框架（wx_server_url 中转，无需业务域名） |
| 81 | 袋鼠妈妈会员商城签到 | `dsmmhy.js` | ✅ 启用 | dsmmhy | wxb27b46293d405a20 | https://uic.youzan.com |
| 80 | 东风日产签到 | `dfrc.js` | ✅ 启用 | dfrc | wxe3fd49854884240e | https://wxapi.dongfeng-nissan.com.cn |
| 79 | 巅峰美缝师签到 | `dfmfs.js` | ✅ 启用 | dfmfs | wx444ddc3d46767f9d | https://api.dfmeifeng.com |
| 78 | 铛铛一下签到 | `ddyx.js` | ✅ 启用 | ddyx | wxe378d2d7636c180e | https://vues.dd1x.cn |
| 77 | 大参林小程序签到 | `dasenlin.js` | ✅ 启用 | dasenlin | wx16ed9a8bbb188228 | https://crmweixin.dslbuy.com |
| 76 | colorful七彩虹 | `colorful.js` | ✅ 启用 | colorful | wx49018277e65fc3e1 | https://interface.skycolorful.com |
| 75 | 臭宝乐园 | `choubao.js` | ✅ 启用 | choubaoleyuan | wx2206cca563f6f937 | https://cb-bags-slb.weinian.com.cn |
| 74 | CASETiFY 签到 | `casetify.js` | ✅ 启用 | casetify | wxd0c71d6bf928a416 | https://mini-app-api.casetify.cn/api/v4 |
| 73 | 金巴厘杯中空间签到 | `campari.js` | ✅ 启用 | campari | wx059d0e2508ab7045 | https://camparicrm.81680.cn |
| 72 | 骆驼CAMEL签到 | `camel.js` | ✅ 启用 | camel | wxa82836302320ca29 | https://h5.youzan.com |
| 71 | 比亚迪海洋签到 | `bydhy.js` | ✅ 启用 | bydhy | wxf62054ec313d6f53 | https://mina.bydoceanauto.com |
| 70 | 倍轻松签到 | `bqs.js` | ✅ 启用 | bqs | wx61457400e4212cec | https://breoplus.breo.cn |
| 69 | 宝妈上班 | `bmsb.js` | ✅ 启用 | bmsb | - | https://api.next.bspapp.com/client |
| 68 | BLUE DASH 布鲁大师签到 | `bluedash.js` | ✅ 启用 | bluedash | wx73555499305578f8 | https://wxsc.blue-dash.com/prod-api |
| 67 | 北京环球签到 | `bjhqbwz.py` | ✅ 启用 | bjhqbwz | wx21f6790118783b83 | https://bmp.app.universalbeijingresort.com |
| 66 | 白马智选 | `baimazhixuan.js` | ✅ 启用 | baimazhixuan | wx51f8cb2a7578f42f | https://min.51afa.com |
| 65 | Babycare官方旗舰店 | `babycare.js` | ✅ 启用 | babycare | wxab5642d7bced2dcc | https://api.bckid.com.cn |
| 64 | 爱康会员签到 | `ardywj.js` | ✅ 启用 | ardywj | wx342d760f674b013b | https://api.ikbang.cn/v2 |
| 63 | 安吉尔会员 | `ajier.js` | ✅ 启用 | ajier | wxc4a1f99a6c90c1a4 | https://userone.angelgroup.com.cn |
| 62 | 爱玛会员俱乐部 | `aima.js` | ✅ 启用 | aima | - | https://scrm.aimatech.com |
| 61 | 爱果乐之家微信小程序签到 | `aiguoyue.js` | ✅ 启用 | aiguoyue | wxa1086b8081476f46 | https://h5.youzan.com |
| 60 | 爱裹旧衣回收 | `aiguo.js` | ✅ 启用 | aiguo | wx4ff260333d3c5ddd | https://alipay.haliaeetus.cn |
| 59 | BREO | `BREO.py` | ⛔ 禁用 | BREO | wx61457400e4212cec | http://mx.qrurl.net |

### 4.4 清单变化与例外（相对旧版 167 条）

| 变化 | 说明 |
|---|---|
| 新增 200 `wcs.js` | wx_server 通用节点/工具脚本，本身无业务变量 |
| 新增 206 微信小程序 - 美的会员 `wx_midea.js` | ⛔ 已禁用；它的凭证现在由插件 `WX_MIDEA` → `wx_midea` 直连型规则供给（见 §3.1） |
| 新增 229 `zhanma.js` | 工具脚本，无独立变量 |
| 新增 440 植白说小程序 `zbs.js` | ⛔ 建议停用；缺 `zbs`/`wx_server_url`/`wx_auth`，实测跑不起来。生产走 228 `zbs_checkin.py` + `zbs_token` |
| 旧 228 的角色变了 | 旧表的 228 是 `wxapp/zbs.js`；现 228 是根目录 `zbs_checkin.py`（直连） |
| 7 条禁用 | 59 BREO、106 华住会、165 全棉时代、202 WPS、206 美的会员、230 zippo 会员、232 提现免费券 |
| 走 wxapp 框架、无业务域名 | 82 都市甜心、144 玛氏宠享会、183 深圳春茧未来荟、214 小紫有约、144 等十余条，`wx_server_url` 中转，无需抓业务域名 |

---

## 五、青龙任务侧：插件覆盖、无需抓包、新增脚本与已下线清单

### 5.1 插件变量 → 启用任务速查（已抓到变量就能跑）

| 变量 | 消费任务（cron ID） | 备注 |
|---|---|---|
| `JD_WSCK` → `JD_COOKIE` | 2 wskey 转换 → 3–20、57–58、466 共 19 个京东任务 | 一次抓包，全京东系通用 |
| `MOTO_TOKEN` | 473 摩托范每日签到（`sudojia_moto.js`） | 格式 `token#uid`，按 uid 判重 |
| `NINEBOT_ACCOUNTS` | 471 九号出行每日签到 | `Authorization\|deviceId` 每行一个 |
| `CFMOTO_COOKIE` | 462 春风动力签到 | 整段含 `ticket=` 的 Cookie |
| `ZIPPO_ACCOUNTS` | 477 Zippo 会员中心 | 完整 Bearer 串 |
| `QIDIAN_ACCOUNTS` | 475 起点阅读 | `QDSign\|Cookie` |
| `CHEVROLET_ACCOUNTS` | 464 雪佛兰 | 每行 cpctoken |
| `OPPOSHOP_ACCOUNTS` | 474 OPPO 商城 | `UA\|Cookie` |
| `CTRIP_AUTH` | 465 携程旅行签到 | body `head.auth`，旧 438 已禁用 |
| `TUHU_TOKEN` | 470 途虎养车（paperclip） | JSON 数组，旧 436 已禁用 |
| `pp_token` | 460 PP 停车（`PPark.py`，订阅 18） | 旧 432 已禁用 |
| `IQIYI_COOKIES` | 467 爱奇艺签到 | 🟡 占位；Sitoi 271 已禁用 |
| `fmz200_chery_account` | 463 奇瑞汽车 App 签到 | 🟡 占位；旧 31 已禁用 |
| `ZEEKR_TOKEN` | 无（447 + 454–459 全禁用） | 规则已就绪，脚本未启用 |
| `startoken` | 无（448/461 全禁用） | 星星充电脚本死循环，已停用 |
| `JHSH` / `aeon_data` / `wdzhsy_token` / `ningji_data` | 无（451/452/453/444 全禁用） | 建行、永旺、万达、柠季 |
| `WORKBUDDY_REFRESH_TOKEN` | 32 WorkBuddy 每日自动签到 | 90 天滚动续期；旧 33 国际版已禁用 |
| `WORKBUDDY_CN_TOKEN` | 32（同脚本国内版分支） | 已过滤 `cf-publish` 短 token |
| `QODER_TOKEN` / `TELEAGENT_TOKEN` | 531 / 532（Minato） | 旧 28 Qoder 已禁用 |
| `TRAE_ACCOUNTS` + `TRAE_DEVICE_ID/MACHINE_ID/DEVICE_KEY_PEM/DEVICE_PUB_PEM` | 534 Trae 签到（L0NE-6） | 旧 30、415 已禁用 |
| `ZZ_AGENTROUTER` | 533 AgentRouter 签到（88lin） | 旧 380 ZaiZaiCat 版已禁用 |
| `ZZ_SHYP_TOKEN` / `ZZ_KANXUE_CK` / `ZZ_HRT_TOKEN` / `ZZ_ERKE` / `ZZ_ITSK` / `ZZ_DACHAO` | 408 / 402 / 391,394,398 / 389 / 400 / 385 | 由 426 `zz_env_to_tokenjson.py` 合并进 `config/token.json`；WPS 三条 421/423/424 与 396 Ole 已禁用 |
| `zbs_token` + `ZBS_USER_ID` | 228 `zbs_checkin.py` | 直连，已实测成功 |
| `FNNASCLUB` | 279 `fnnasclub_sign.py` | 注意与插件推的 `FAMMI_COOKIE` 不是同一个变量 |

### 5.2 无需抓 CK（账号密码 / 浏览器 / 设备绑定）

| cron | 任务 | 需要填什么 |
|---:|---|---|
| 439 | 网上国网签到 | `WSGW_USERNAME` / `WSGW_PASSWORD`（账号密码 + 首次短信验证码），脚本内用 `sgcc_session` 存登录态；`sgcc_detail` 可留签到战报明细。零抓包。 |
| 371 | 中国联通签到 | `unicom` = `手机号:密码`（id 61）或 `ecs_token`；`unicom_signin.js` v1.3 能在 token 失效时自动密码登录续期；旧 35/322/369/370/372 全部已停用 |
| 534 | Trae（L0NE-6） | `TRAE_ACCOUNTS` JSON 数组 + 4 个设备证明变量；脚本会读 Trae 客户端 `storage.json` 自动解 token、ECDSA P-256 设备证明（旧版报 20405） |
| 531 / 532 | Qoder / TeleAgent（Minato） | `QODER_TOKEN` / `TELEAGENT_TOKEN` |
| 533 | AgentRouter（88lin） | 浏览器登录 `github.com` 后插件可抓 `ZZ_AGENTROUTER`，或手填 |
| 26 | MiniMax Agent 网页版 | `MINIMAX_SIGNIN_URL`（含 token 的完整签到 URL）+ `MINIMAX_WEB_COOKIE`；浏览器 F12 点签到抓 `/signin/clami` |
| 24 | 聚宽社区 | 浏览器 CDP 自动化，无需 Cookie |
| 362 | 雨云 | puppeteer/CChrome 自动登录；旧 361 验证码版已弃用 |

### 5.3 新增脚本清单（本次补入）

| 订阅 | 数量（启用/禁用） | 关键任务 | 凭证来源 |
|---|---:|---|---|
| **sub20 qlym**（MarsSunshine/qlym） | 44 / 6 | 479 萤石云视频、481 NFT 博物馆、482 渤海宣传员、483 百事乐元、484 乘风寻宝记、485–490 dd/得间/饿了么/返利、491–514 晶彩看点系列、519 快音、524 链萌优选、527 源火星球、528 足乐商城 | 大多是脚本自带手机号/公众号逻辑，**插件 MAP 暂无对应条目**；准确变量名需 `docker exec qinglong head -20 <脚本>` 核对（见 §7） |
| **sub16 mortal-shaco** | 14 / 1 | 462 春风、463 奇瑞、464 雪佛兰、465 携程、466 京东签到、467 爱奇艺、468 领克、469 米饭、471 九号、473–477 摩托/OPPO/起点/蔚来/Zippo | 大部分已被插件 MAP 覆盖；468 领克用 `LYNKCO_ACCOUNTS` + `LYNKCO_APP_SECRETS`（均占位），469 米饭用 `MIFAN_ACCOUNTS`（占位） |
| **sub17 zeekr-checkin** | 0 / 6 | 454–459 凌晨/早间/晚间各一场 + 补领 | `ZEEKR_TOKEN` 占位，脚本全禁用；规则保留，需人工确认后再启用 |
| **sub21 Minato** | 2 / 0 | 531 Qoder、532 TeleAgent | `QODER_TOKEN` / `TELEAGENT_TOKEN` |
| **sub22 L0NE-6** | 1 / 0 | 534 Trae | `TRAE_ACCOUNTS` + 4 个设备证明变量 |
| **sub23 88lin** | 1 / 0 | 533 AgentRouter | `ZZ_AGENTROUTER` |
| **sub15 ZaiZaiCat** | 10 / 8 | 385 大潮、387 恩山、389 鸿星尔克、391/394/398 华润通、400 iTSK、402 看雪、405 顺丰、408 上海杨浦 | `ZZ_*` → 426 转换器 → token.json；WPS/Trae/WorkBuddy/AgentRouter/Ole 8 条已禁用 |
| **根目录直连** | 30 / 15 | 428 书旗、429 头条、435 喜马、437 网易、439 国网、441 小豆苗、443 阿里云、445 吉利、446 沃尔沃、449 hifini、450 B 漫、478 顺丰补丁守护 | 多为 2026-12-16 前后新增，已被插件覆盖 |
| **小天鹅/飞牛等** | — | 373 小天鹅（鹅仔养成）、279 飞牛社区、529 Sitoi fnnasclub | 373 用 `XTE_*` 系列变量；279 用 `FNNASCLUB`；529 为 Sitoi 内部模块 |

### 5.4 已停用 / 已下线清单（不要再从旧文档照抄）

| cron | 任务 | 停用原因 / 替代 |
|---:|---|---|
| 461 `xxcd.py` / 448 `xxcd.js` | 星星充电 | 脚本死循环，已禁用；规则 84 + `startoken` 保留 |
| 454–459 / 447 | 极氪六条 + 旧 `zeekr.js` | 全部禁用，`ZEEKR_TOKEN` 仍占位；恢复前需先验证脚本 |
| 432 / 433 / 436 / 438 / 442 / 444 / 451 / 452 / 453 | P0 单脚本批次（PP 停车/华住/途虎/携程/春风/柠季/建行/永旺/万达） | 全部改用新版脚本（460/436→470/465/462…）或无现役脚本；规则仍在 |
| 369 / 370 / 372 / 322 / 35 / 480 | 中国联通旧系列 + qlym 联通 | 上游 404 / 容器缺脚本（`unicom_cmf=off`、`unicom_all_skip=enable_ltzf`）；现用 371 `unicom_signin.js` |
| 380 / 396 / 411 / 415 / 419 / 421 / 423 / 424 | ZaiZaiCat 的 AgentRouter/Ole/smzdm/Trae/WorkBuddy/WPS 三条 | 已由 533 / 186–192 / 534 / 32 替代 |
| 28 / 30 / 33 | Qoder、Trae、WorkBuddy 国际版（lzwme 旧版） | 由 531 / 534 / 32 替代 |
| 271 / 277 / 278 / 411 / 472 | Sitoi 爱奇艺/smzdm/恩山 + mortal smzdm | 由 467 / 186–192 / 387 替代 |
| 316 / 430 | 网上国网电费查询（playwright / 查询型） | 未跑通；签到走 439 |
| 328 / 349 / 357–359 / 366 / 368 | 龙湖取 Token、OPPO 取 CK/登录/签到旧版、淘宝闪购 QX 取 CK 旧版 | 环境缺浏览器 / 上游风控，已禁用；OPPO 现用 474 |
| 41 / 206 / 327 / 331 / 354 / 360 | 活力伊利小程序、美的会员 wxapp、顾家、海天、毛铺、雀巢旧版 | 部分由 Mist 系列直连脚本（374/356/332/363…）或 wxapp 同名任务替代，抓取见 §3 |
| 495 / 510 / 516 / 517 / 523 / 480 | qlym 中重复/跑不通的 6 条 | 保留订阅记录，任务禁用 |

### 5.5 启用任务全清单（非 wxapp，209 条）

| cron ID | 任务名 | 脚本 | 订阅 | 状态 |
|---:|---|---|---|---|
| 1 | Ninja-Token刷新 | `bash /ql/data/config/ninja_refresh_token.sh` | 根目录 | ✅ 启用 |
| 2 | wskey转换 | `Zy143L_wskey_main/wskey.py` | 根目录 | ✅ 启用 |
| 3 | 带图评价晒单 | `shufflewzc_faker4_main/jd_AutoEval.js` | Faker4纯净版 | ✅ 启用 |
| 4 | 一键价保 | `shufflewzc_faker4_main/jd_OnceApply.js` | Faker4纯净版 | ✅ 启用 |
| 5 | 新东东农场幸运抽奖 | `shufflewzc_faker4_main/jd_XinFarm_draw.js` | Faker4纯净版 | ✅ 启用 |
| 6 | 新东东农场指定浇水 | `shufflewzc_faker4_main/jd_XinFarm_water.js` | Faker4纯净版 | ✅ 启用 |
| 7 | 京东资产统计 | `shufflewzc_faker4_main/jd_bean_change.js` | Faker4纯净版 | ✅ 启用 |
| 8 | 升级赚京豆 | `shufflewzc_faker4_main/jd_bean_home.js` | Faker4纯净版 | ✅ 启用 |
| 11 | 批量店铺签到 | `shufflewzc_faker4_main/jd_dpqd_sign.js` | Faker4纯净版 | ✅ 启用 |
| 12 | 积分换话费 | `shufflewzc_faker4_main/jd_dwapp.js` | Faker4纯净版 | ✅ 启用 |
| 13 | 新农场CK顺序助力 | `shufflewzc_faker4_main/jd_farmnew_ck_help.js` | Faker4纯净版 | ✅ 启用 |
| 14 | 新农场助力码助力 | `shufflewzc_faker4_main/jd_farmnew_code_help.js` | Faker4纯净版 | ✅ 启用 |
| 15 | 新农场任务 | `shufflewzc_faker4_main/jd_fruit_new.js` | Faker4纯净版 | ✅ 启用 |
| 16 | 新农场幸运转盘 | `shufflewzc_faker4_main/jd_newfarmlottery.js` | Faker4纯净版 | ✅ 启用 |
| 17 | 种豆得豆任务 | `shufflewzc_faker4_main/jd_plantBean.js` | Faker4纯净版 | ✅ 启用 |
| 18 | 种豆得豆收取好友营养液 | `shufflewzc_faker4_main/jd_plantBean_friend.js` | Faker4纯净版 | ✅ 启用 |
| 19 | 种豆得豆互助 | `shufflewzc_faker4_main/jd_plantBean_help.js` | Faker4纯净版 | ✅ 启用 |
| 20 | 新农场浇水 | `shufflewzc_faker4_main/jd_water_new.js` | Faker4纯净版 | ✅ 启用 |
| 21 | 360社区签到 | `smallfawn_QLScriptPublic_main/daily/360.py` | QLScriptPublic综合库 | ✅ 启用 |
| 22 | 青龙sendNotify通知修改拦截 | `lzwme_ql-scripts_main/ql_ModifySendNotify.js` | ql-scripts小众平台库 | ✅ 启用 |
| 23 | 51代理自动签到 | `smallfawn_QLScriptPublic_main/daily/51dalili.py` | QLScriptPublic综合库 | ✅ 启用 |
| 24 | 聚宽社区每日签到 | `lzwme_ql-scripts_main/ql_joinquant_checkin.py` | ql-scripts小众平台库 | ✅ 启用 |
| 25 | 阿里云盘签到 | `smallfawn_QLScriptPublic_main/daily/aliyunpan.py` | QLScriptPublic综合库 | ✅ 启用 |
| 26 | MiniMax Agent网页版每日签到 | `lzwme_ql-scripts_main/ql_minimax_checkin.js` | ql-scripts小众平台库 | ✅ 启用 |
| 27 | 北京现代 | `smallfawn_QLScriptPublic_main/daily/bjxd.py` | QLScriptPublic综合库 | ✅ 启用 |
| 29 | 长虹智慧家居每日签到 | `smallfawn_QLScriptPublic_main/daily/changhongmeiling.py` | QLScriptPublic综合库 | ✅ 启用 |
| 32 | WorkBuddy每日自动签到 | `lzwme_ql-scripts_main/ql_workbuddy_daily.py` | ql-scripts小众平台库 | ✅ 启用 |
| 34 | 中国移动APP | `smallfawn_QLScriptPublic_main/daily/chinaMobile.js` | QLScriptPublic综合库 | ✅ 启用 |
| 36 | 叮当快药 | `smallfawn_QLScriptPublic_main/daily/ddsy.js` | QLScriptPublic综合库 | ✅ 启用 |
| 37 | 东方烟草报 | `smallfawn_QLScriptPublic_main/daily/dfyc.js` | QLScriptPublic综合库 | ✅ 启用 |
| 38 | 得物0元抽 | `smallfawn_QLScriptPublic_main/daily/dw.js` | QLScriptPublic综合库 | ✅ 启用 |
| 40 | 海底捞 | `smallfawn_QLScriptPublic_main/daily/hdl.js` | QLScriptPublic综合库 | ✅ 启用 |
| 42 | 荷叶健康小程序 | `smallfawn_QLScriptPublic_main/daily/hyjk.js` | QLScriptPublic综合库 | ✅ 启用 |
| 43 | 快手极速版 | `smallfawn_QLScriptPublic_main/daily/ksjsb.js` | QLScriptPublic综合库 | ✅ 启用 |
| 44 | lenovo联想 | `smallfawn_QLScriptPublic_main/daily/lenovo.js` | QLScriptPublic综合库 | ✅ 启用 |
| 45 | 立乐家会员俱乐部 | `smallfawn_QLScriptPublic_main/daily/llj.js` | QLScriptPublic综合库 | ✅ 启用 |
| 48 | 统一快乐星球茄皇（五期） | `smallfawn_QLScriptPublic_main/daily/qiehuang.py` | QLScriptPublic综合库 | ✅ 启用 |
| 49 | 夸克自动签到 | `smallfawn_QLScriptPublic_main/daily/quark.py` | QLScriptPublic综合库 | ✅ 启用 |
| 50 | 顺丰速运日常任务 | `smallfawn_QLScriptPublic_main/daily/sfsy.py` | QLScriptPublic综合库 | ✅ 启用 |
| 51 | 塔斯汀小程序签到 | `smallfawn_QLScriptPublic_main/daily/tasiting.js` | QLScriptPublic综合库 | ✅ 启用 |
| 53 | 心喜小程序 | `smallfawn_QLScriptPublic_main/daily/xinxi.js` | QLScriptPublic综合库 | ✅ 启用 |
| 54 | 中国移动云盘 | `smallfawn_QLScriptPublic_main/daily/ydyp.js` | QLScriptPublic综合库 | ✅ 启用 |
| 55 | 益禾堂 | `smallfawn_QLScriptPublic_main/daily/yht.js` | QLScriptPublic综合库 | ✅ 启用 |
| 56 | 硬声 | `smallfawn_QLScriptPublic_main/daily/yingsheng.js` | QLScriptPublic综合库 | ✅ 启用 |
| 57 | 积分换话费 | `smallfawn_QLScriptPublic_main/jd/jd_dwapp.js` | QLScriptPublic综合库 | ✅ 启用 |
| 58 | 新农场任务 | `smallfawn_QLScriptPublic_main/jd/jd_fruit_new.js` | QLScriptPublic综合库 | ✅ 启用 |
| 186 | smzdm 签到 | `hex-ci_smzdm_script_main/smzdm_checkin.js` | smzdm_script什么值得买 | ✅ 启用 |
| 188 | smzdm 抽奖 | `hex-ci_smzdm_script_main/smzdm_lottery.js` | smzdm_script什么值得买 | ✅ 启用 |
| 190 | smzdm 每日任务 | `hex-ci_smzdm_script_main/smzdm_task.js` | smzdm_script什么值得买 | ✅ 启用 |
| 192 | smzdm 全民众测能量值任务 | `hex-ci_smzdm_script_main/smzdm_testing.js` | smzdm_script什么值得买 | ✅ 启用 |
| 228 | 植白说小程序 | `zbs_checkin.py` | QLScriptPublic综合库 | ✅ 启用 |
| 272 | 百度贴吧签到 | `Sitoi_dailycheckin_main/dailycheckin/tieba/main.py` | 根目录 | ✅ 启用 |
| 273 | 哔哩哔哩签到 | `Sitoi_dailycheckin_main/dailycheckin/bilibili/main.py` | 根目录 | ✅ 启用 |
| 274 | 阿里云盘签到2 | `Sitoi_dailycheckin_main/dailycheckin/aliyun/main.py` | 根目录 | ✅ 启用 |
| 275 | AcFun签到 | `Sitoi_dailycheckin_main/dailycheckin/acfun/main.py` | 根目录 | ✅ 启用 |
| 276 | i茅台申购 | `Sitoi_dailycheckin_main/dailycheckin/imaotai/main.py` | 根目录 | ✅ 启用 |
| 279 | 飞牛社区签到 | `fnnasclub_sign.py` | 根目录 | ✅ 启用 |
| 280 | 奥拉星签到 | `Sitoi_dailycheckin_main/dailycheckin/aolaxing/main.py` | 根目录 | ✅ 启用 |
| 281 | 百度文库签到 | `Sitoi_dailycheckin_main/dailycheckin/baiduwp/main.py` | 根目录 | ✅ 启用 |
| 282 | 百度百科签到 | `Sitoi_dailycheckin_main/dailycheckin/baidu/main.py` | 根目录 | ✅ 启用 |
| 283 | 小米运动修改步数 | `Sitoi_dailycheckin_main/dailycheckin/mimotion/main.py` | 根目录 | ✅ 启用 |
| 284 | 有道云笔记签到 | `Sitoi_dailycheckin_main/dailycheckin/youdao/main.py` | 根目录 | ✅ 启用 |
| 285 | V2EX签到 | `Sitoi_dailycheckin_main/dailycheckin/v2ex/main.py` | 根目录 | ✅ 启用 |
| 286 | 携趣白名单自动更新 | `xiequ_whitelist.sh` | 根目录 | ✅ 启用 |
| 287 | notify.py | `smallfawn_QLScriptPublic_main/daily/notify.py` | QLScriptPublic综合库 | ✅ 启用 |
| 288 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 289 | __version__.py | `Sitoi_dailycheckin_main/dailycheckin/__version__.py` | dailycheckin经典库 | ✅ 启用 |
| 290 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/acfun/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 291 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/aliyun/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 292 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/aolaxing/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 293 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/baidu/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 294 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/baiduwp/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 295 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/bilibili/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 296 | configs.py | `Sitoi_dailycheckin_main/dailycheckin/configs.py` | dailycheckin经典库 | ✅ 启用 |
| 297 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/enshan/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 298 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/fnnasclub/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 299 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/imaotai/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 300 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/iqiyi/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 301 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/kgqq/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 302 | main.py | `Sitoi_dailycheckin_main/dailycheckin/kgqq/main.py` | dailycheckin经典库 | ✅ 启用 |
| 303 | main.py | `Sitoi_dailycheckin_main/dailycheckin/main.py` | dailycheckin经典库 | ✅ 启用 |
| 304 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/mimotion/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 305 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/smzdm/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 306 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/tieba/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 307 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/utils/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 308 | message.py | `Sitoi_dailycheckin_main/dailycheckin/utils/message.py` | dailycheckin经典库 | ✅ 启用 |
| 309 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/v2ex/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 310 | __init__.py | `Sitoi_dailycheckin_main/dailycheckin/youdao/__init__.py` | dailycheckin经典库 | ✅ 启用 |
| 311 | leafTheFish_DeathNote.git | `raw_leafTheFish_DeathNote.git` | meituan美团领券 | ✅ 启用 |
| 312 | bobbyleu_zyqinglong.git | `raw_bobbyleu_zyqinglong.git` | dddc滴滴签到领券 | ✅ 启用 |
| 315 | 滴滴打车 | `raw_main_dddc.py` | dddc滴滴签到领券 | ✅ 启用 |
| 317 | 美团 | `raw_main_meituanV3.js` | meituan美团领券 | ✅ 启用 |
| 323 | 南方航空签到 | `yang7758258_ohhh_QL-Script_main/csair_signin.js` | ohhh_QL-Script | ✅ 启用 |
| 326 | vx富士instax玩拍由我俱乐部 | `yang7758258_ohhh_QL-Script_main/fsinstax.js` | ohhh_QL-Script | ✅ 启用 |
| 329 | 哈啰出行（福利中心） | `yang7758258_ohhh_QL-Script_main/hellobike_welfare.js` | ohhh_QL-Script | ✅ 启用 |
| 330 | vx好奇车生活 | `yang7758258_ohhh_QL-Script_main/hqcsh.js` | ohhh_QL-Script | ✅ 启用 |
| 332 | vx健达福利社 | `yang7758258_ohhh_QL-Script_main/jdfls.js` | ohhh_QL-Script | ✅ 启用 |
| 333 | Keep奖牌 | `yang7758258_ohhh_QL-Script_main/keep.js` | ohhh_QL-Script | ✅ 启用 |
| 334 | 快手极速版（抓鸭子） | `yang7758258_ohhh_QL-Script_main/ks_catch_duck.js` | ohhh_QL-Script | ✅ 启用 |
| 335 | 快手极速版（招财鸭） | `yang7758258_ohhh_QL-Script_main/ks_duck_signin.js` | ohhh_QL-Script | ✅ 启用 |
| 336 | 快手极速版（看视频） | `yang7758258_ohhh_QL-Script_main/ks_ios_watch.js` | ohhh_QL-Script | ✅ 启用 |
| 337 | 快手极速版（主站金币） | `yang7758258_ohhh_QL-Script_main/ks_nebula_daily.js` | ohhh_QL-Script | ✅ 启用 |
| 338 | 酷狗概念版（任务中心） | `yang7758258_ohhh_QL-Script_main/kugou_concept_daily.js` | ohhh_QL-Script | ✅ 启用 |
| 339 | 酷狗概念版（提现巡检） | `yang7758258_ohhh_QL-Script_main/kugou_withdraw.js` | ohhh_QL-Script | ✅ 启用 |
| 350 | 龙湖天街（签到） | `yang7758258_ohhh_QL-Script_main/longhu_signin.js` | ohhh_QL-Script | ✅ 启用 |
| 351 | 绿地尊享会（签到） | `yang7758258_ohhh_QL-Script_main/lvdi_zunxiang_signin.js` | ohhh_QL-Script | ✅ 启用 |
| 352 | 麦门认证机 | `yang7758258_ohhh_QL-Script_main/maimen_signin.js` | ohhh_QL-Script | ✅ 启用 |
| 353 | 名创优品 MINISO | `yang7758258_ohhh_QL-Script_main/miniso_signin.js` | ohhh_QL-Script | ✅ 启用 |
| 355 | vx麦斯威尔福利社 | `yang7758258_ohhh_QL-Script_main/mswefls.js` | ohhh_QL-Script | ✅ 启用 |
| 356 | 欧普照明 | `yang7758258_ohhh_QL-Script_main/opple_daily.py` | ohhh_QL-Script | ✅ 启用 |
| 362 | 雨云（签到） | `yang7758258_ohhh_QL-Script_main/rainyun_signin.js` | ohhh_QL-Script | ✅ 启用 |
| 363 | vx日清体验馆 | `yang7758258_ohhh_QL-Script_main/rqtyg.js` | ohhh_QL-Script | ✅ 启用 |
| 365 | 顺丰速运+ | `yang7758258_ohhh_QL-Script_main/sf_qinglong.js` | ohhh_QL-Script | ✅ 启用 |
| 367 | 淘宝闪购（免单+幸运星） | `yang7758258_ohhh_QL-Script_main/shangou_daily.js` | ohhh_QL-Script | ✅ 启用 |
| 371 | 中国联通（签到） | `yang7758258_ohhh_QL-Script_main/unicom_signin.js` | ohhh_QL-Script | ✅ 启用 |
| 373 | 小天鹅（鹅仔养成） | `yang7758258_ohhh_QL-Script_main/xiaotiane_daily.js` | ohhh_QL-Script | ✅ 启用 |
| 374 | 活力伊利（签到+抽奖） | `yang7758258_ohhh_QL-Script_main/yili_daily.js` | ohhh_QL-Script | ✅ 启用 |
| 375 | vx仰韶会员俱乐部 | `yang7758258_ohhh_QL-Script_main/yshyjlb.js` | ohhh_QL-Script | ✅ 启用 |
| 376 | vx爷爷不泡茶 | `yang7758258_ohhh_QL-Script_main/yybpc.js` | ohhh_QL-Script | ✅ 启用 |
| 385 | 大潮App新流程 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/dachao/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 387 | 恩山论坛签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/enshan/sign_in.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 389 | 鸿星尔克签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/erke/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 391 | 华润通999答题 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/huaruntong/999/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 394 | 华润通微信版签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/huaruntong/huaruntong_wx/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 398 | 华润通文体未来荟签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/huaruntong/wentiweilaihui/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 400 | iTSK签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/itsk/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 402 | 看雪论坛签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/kanxue/sign_in.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 405 | 顺丰快递积分任务 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/sf/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 408 | 上海杨浦App任务 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/shyp/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ✅ 启用 |
| 426 | ZaiZaiCat凭证转换器(Loon→token.json) | `zz_env_to_tokenjson.py` | 根目录 | ✅ 启用 |
| 428 | 书旗小说签到 | `shuqi_signin.js` | 根目录 | ✅ 启用 |
| 429 | 头条极速版签到+阅读 | `jrttjsb.js` | 根目录 | ✅ 启用 |
| 431 | CK无效清理 | `unset SMZDM_COOKIE JD_COOKIE JD_WSCK jd_wskey; python3 /ql/data/scripts/ck_cleaner.py` | 根目录 | ✅ 启用 |
| 434 | 嘉立创签到 | `jlc_sign.py` | 根目录 | ✅ 启用 |
| 435 | 喜马拉雅极速版签到 | `xmly_speed.py` | 根目录 | ✅ 启用 |
| 437 | 网易新闻签到 | `neteasenews_ql.js` | 根目录 | ✅ 启用 |
| 439 | 网上国网签到 | `sgcc/sgcc.js` | 根目录 | ✅ 启用 |
| 441 | 小豆苗签到 | `yeemiao_xdm.js` | 根目录 | ✅ 启用 |
| 443 | 阿里云社区 | `aliyun_web.js` | 根目录 | ✅ 启用 |
| 445 | 吉利汽车签到 | `geely.js` | 根目录 | ✅ 启用 |
| 446 | 沃尔沃汽车签到 | `volvo.js` | 根目录 | ✅ 启用 |
| 449 | hifini签到 | `hifini.js` | 根目录 | ✅ 启用 |
| 450 | 哔哩哔哩漫画签到 | `Manga.js` | 根目录 | ✅ 启用 |
| 460 | PP停车签到 | `lksky8_sign-ql_main/PPark.py` | lksky8-sign-ql | ✅ 启用 |
| 462 | 春风动力签到 | `mortal-shaco_shaco-checkin_main/scripts/cfmoto_checkin.py` | shaco-checkin | ✅ 启用 |
| 463 | 奇瑞汽车App签到 | `mortal-shaco_shaco-checkin_main/scripts/cheryappsignin.js` | shaco-checkin | ✅ 启用 |
| 464 | 雪佛兰APP签到 | `mortal-shaco_shaco-checkin_main/scripts/chevrolet.js` | shaco-checkin | ✅ 启用 |
| 465 | 携程旅行签到 | `mortal-shaco_shaco-checkin_main/scripts/ctrip.js` | shaco-checkin | ✅ 启用 |
| 466 | 京东每日签到领京豆 | `mortal-shaco_shaco-checkin_main/scripts/daily_sign.py` | shaco-checkin | ✅ 启用 |
| 467 | 爱奇艺签到 | `mortal-shaco_shaco-checkin_main/scripts/iqiyi_checkin.py` | shaco-checkin | ✅ 启用 |
| 468 | 领克App每日签到分享 | `mortal-shaco_shaco-checkin_main/scripts/lynkco_qinglong_single.py` | shaco-checkin | ✅ 启用 |
| 469 | 米饭APP日常维护 | `mortal-shaco_shaco-checkin_main/scripts/mifan_optimized.py` | shaco-checkin | ✅ 启用 |
| 470 | 途虎养车 | `MaYIHEI_paperclip_main/miniprogram/tuhu/tuhu.js` | paperclip | ✅ 启用 |
| 471 | 九号出行每日签到 | `mortal-shaco_shaco-checkin_main/scripts/nine_bot_checkin.py` | shaco-checkin | ✅ 启用 |
| 473 | 摩托范每日签到 | `mortal-shaco_shaco-checkin_main/scripts/sudojia_moto.js` | shaco-checkin | ✅ 启用 |
| 474 | OPPO商城每日签到与任务领奖 | `mortal-shaco_shaco-checkin_main/scripts/sudojia_opposhop.js` | shaco-checkin | ✅ 启用 |
| 475 | 起点阅读 App 签到 | `mortal-shaco_shaco-checkin_main/scripts/task_fbfb17a0.py` | shaco-checkin | ✅ 启用 |
| 476 | 蔚来APP每日签到 | `mortal-shaco_shaco-checkin_main/scripts/weilai_auto_checkin.js` | shaco-checkin | ✅ 启用 |
| 477 | Zippo会员中心 | `mortal-shaco_shaco-checkin_main/scripts/zippo.py` | shaco-checkin | ✅ 启用 |
| 478 | 顺丰补丁守护 | `sfsy_patch_guard.sh` | 根目录 | ✅ 启用 |
| 479 | 萤石云视频 | `MarsSunshine_qlym_master/ysy.js` | qlym萤石云视频 | ✅ 启用 |
| 481 | NFT博物馆 | `MarsSunshine_qlym_master/NFT.js` | qlym萤石云视频 | ✅ 启用 |
| 482 | 渤海宣传员 | `MarsSunshine_qlym_master/bhxcy.js` | qlym萤石云视频 | ✅ 启用 |
| 483 | 百事乐元 | `MarsSunshine_qlym_master/bsly.js` | qlym萤石云视频 | ✅ 启用 |
| 484 | 乘风寻宝记 | `MarsSunshine_qlym_master/cfxbj.js` | qlym萤石云视频 | ✅ 启用 |
| 485 | dd_bucketWater.js | `MarsSunshine_qlym_master/dd_bucketWater.js` | qlym萤石云视频 | ✅ 启用 |
| 486 | dd_cookie.js | `MarsSunshine_qlym_master/dd_cookie.js` | qlym萤石云视频 | ✅ 启用 |
| 487 | dd_fruit.js | `MarsSunshine_qlym_master/dd_fruit.js` | qlym萤石云视频 | ✅ 启用 |
| 488 | 得间小说 | `MarsSunshine_qlym_master/djxs.js` | qlym萤石云视频 | ✅ 启用 |
| 489 | dygy.js | `MarsSunshine_qlym_master/dygy.js` | qlym萤石云视频 | ✅ 启用 |
| 490 | dyjs.js | `MarsSunshine_qlym_master/dyjs.js` | qlym萤石云视频 | ✅ 启用 |
| 491 | 饿了么吃货豆 | `MarsSunshine_qlym_master/elm.js` | qlym萤石云视频 | ✅ 启用 |
| 492 | 返利购 | `MarsSunshine_qlym_master/flg.js` | qlym萤石云视频 | ✅ 启用 |
| 493 | 返利好省 | `MarsSunshine_qlym_master/flhs.js` | qlym萤石云视频 | ✅ 启用 |
| 494 | 高佣金 | `MarsSunshine_qlym_master/gyj.js` | qlym萤石云视频 | ✅ 启用 |
| 496 | 机场签到 | `MarsSunshine_qlym_master/jcCheck.js` | qlym萤石云视频 | ✅ 启用 |
| 497 | 晶彩看点福利视频 | `MarsSunshine_qlym_master/jckd/jc_Adv_video.js` | qlym萤石云视频 | ✅ 启用 |
| 498 | 晶彩看点大转盘抽奖 | `MarsSunshine_qlym_master/jckd/jc_Rotary.js` | qlym萤石云视频 | ✅ 启用 |
| 499 | 晶彩看点任务宝箱领取 | `MarsSunshine_qlym_master/jckd/jc_box.js` | qlym萤石云视频 | ✅ 启用 |
| 500 | 晶彩看点看看赚 | `MarsSunshine_qlym_master/jckd/jc_kkz.js` | qlym萤石云视频 | ✅ 启用 |
| 501 | 晶彩看点签到 | `MarsSunshine_qlym_master/jckd/jc_qd.js` | qlym萤石云视频 | ✅ 启用 |
| 502 | 晶彩看点收益统计 | `MarsSunshine_qlym_master/jckd/jc_today_score.js` | qlym萤石云视频 | ✅ 启用 |
| 503 | 晶彩看点提现 | `MarsSunshine_qlym_master/jckd/jc_withdraw.js` | qlym萤石云视频 | ✅ 启用 |
| 504 | 晶彩看点阅读文章 | `MarsSunshine_qlym_master/jckd/jc_wz.js` | qlym萤石云视频 | ✅ 启用 |
| 505 | jckd_risk.js | `MarsSunshine_qlym_master/jckd/jckd_risk.js` | qlym萤石云视频 | ✅ 启用 |
| 506 | jctq_daily.js | `MarsSunshine_qlym_master/jctq/jctq_daily.js` | qlym萤石云视频 | ✅ 启用 |
| 507 | jctq_kkz.js | `MarsSunshine_qlym_master/jctq/jctq_kkz.js` | qlym萤石云视频 | ✅ 启用 |
| 508 | jctq_read.js | `MarsSunshine_qlym_master/jctq/jctq_read.js` | qlym萤石云视频 | ✅ 启用 |
| 509 | jctq_reward.js | `MarsSunshine_qlym_master/jctq/jctq_reward.js` | qlym萤石云视频 | ✅ 启用 |
| 511 | jztt.js | `MarsSunshine_qlym_master/jztt.js` | qlym萤石云视频 | ✅ 启用 |
| 512 | function | `MarsSunshine_qlym_master/kgyy.js` | qlym萤石云视频 | ✅ 启用 |
| 513 | 科勒优选·小程序 | `MarsSunshine_qlym_master/klyx.js` | qlym萤石云视频 | ✅ 启用 |
| 514 | ks.js | `MarsSunshine_qlym_master/ks.js` | qlym萤石云视频 | ✅ 启用 |
| 515 | ks_fruit.js | `MarsSunshine_qlym_master/ks_fruit.js` | qlym萤石云视频 | ✅ 启用 |
| 518 | 可推版本22/03/23_0 | `MarsSunshine_qlym_master/kt.js` | qlym萤石云视频 | ✅ 启用 |
| 519 | 快音 | `MarsSunshine_qlym_master/kyin.js` | qlym萤石云视频 | ✅ 启用 |
| 520 | _0x1b1b89,_0x5ac198 | `MarsSunshine_qlym_master/meituan.js` | qlym萤石云视频 | ✅ 启用 |
| 521 | txstock.js | `MarsSunshine_qlym_master/txstock.js` | qlym萤石云视频 | ✅ 启用 |
| 522 | jsname | `MarsSunshine_qlym_master/txstockV2.js` | qlym萤石云视频 | ✅ 启用 |
| 524 | 链萌优选 | `MarsSunshine_qlym_master/wx_lmyx.js` | qlym萤石云视频 | ✅ 启用 |
| 525 | 微娱推客 | `MarsSunshine_qlym_master/wytk.js` | qlym萤石云视频 | ✅ 启用 |
| 526 | function | `MarsSunshine_qlym_master/xqz.js` | qlym萤石云视频 | ✅ 启用 |
| 527 | 源火星球版本22/03/25_0 | `MarsSunshine_qlym_master/yhxq.js` | qlym萤石云视频 | ✅ 启用 |
| 528 | 足乐商城 | `MarsSunshine_qlym_master/zlsc.js` | qlym萤石云视频 | ✅ 启用 |
| 529 | main.py | `Sitoi_dailycheckin_main/dailycheckin/fnnasclub/main.py` | dailycheckin经典库 | ✅ 启用 |
| 531 | Qoder每日签到-Minato | `Minatoxiaohu_agent-auto-signin_main/scripts/qoder_signin.py` | Minato多平台AI签到 | ✅ 启用 |
| 532 | TeleAgent每日签到-Minato | `Minatoxiaohu_agent-auto-signin_main/scripts/teleagent_signin.py` | Minato多平台AI签到 | ✅ 启用 |
| 533 | AgentRouter签到-88lin | `88lin_agentrouter-auto-signin_main/checkin.py` | 88lin-AgentRouter-AnyRouter签到 | ✅ 启用 |
| 534 | Trae签到-L0NE-6 | `L0NE-6_Trae-AutoCheckin_main/trae_checkin.py` | L0NE-6-Trae-AutoCheckin | ✅ 启用 |

### 5.6 禁用任务全清单（非 wxapp，83 条，备查）

| cron ID | 任务名 | 脚本 | 订阅 | 状态 |
|---:|---|---|---|---|
| 9 | jd_cookie_helper.py | `shufflewzc_faker4_main/jd_cookie_helper.py` | Faker4纯净版 | ⛔ 禁用 |
| 10 | jd_daily.py | `shufflewzc_faker4_main/jd_daily.py` | Faker4纯净版 | ⛔ 禁用 |
| 28 | Qoder每日签到 | `lzwme_ql-scripts_main/ql_qoder_daily.py` | ql-scripts小众平台库 | ⛔ 禁用 |
| 30 | Trae每日自动签到 | `lzwme_ql-scripts_main/ql_trace_checkin.py` | ql-scripts小众平台库 | ⛔ 禁用 |
| 31 | 奇瑞汽车 | `smallfawn_QLScriptPublic_main/daily/chery.js` | QLScriptPublic综合库 | ⛔ 禁用 |
| 33 | WorkBuddy国际版签到 | `lzwme_ql-scripts_main/ql_workbuddy_intl_daily.py` | ql-scripts小众平台库 | ⛔ 禁用 |
| 35 | 中国联通 | `smallfawn_QLScriptPublic_main/daily/chinaUnicom.py` | QLScriptPublic综合库 | ⛔ 禁用 |
| 39 | 鸿星尔克签到 | `smallfawn_QLScriptPublic_main/daily/erke.py` | QLScriptPublic综合库 | ⛔ 禁用 |
| 41 | 活力伊利小程序 | `smallfawn_QLScriptPublic_main/daily/hlyl.js` | QLScriptPublic综合库 | ⛔ 禁用 |
| 46 | 摩托范 | `smallfawn_QLScriptPublic_main/daily/mtf.js` | QLScriptPublic综合库 | ⛔ 禁用 |
| 52 | 蔚来签到 | `smallfawn_QLScriptPublic_main/daily/weilai.js` | QLScriptPublic综合库 | ⛔ 禁用 |
| 271 | 爱奇艺签到 | `Sitoi_dailycheckin_main/dailycheckin/iqiyi/main.py` | 根目录 | ⛔ 禁用 |
| 277 | 什么值得买2 | `Sitoi_dailycheckin_main/dailycheckin/smzdm/main.py` | 根目录 | ⛔ 禁用 |
| 278 | 恩山论坛签到 | `Sitoi_dailycheckin_main/dailycheckin/enshan/main.py` | 根目录 | ⛔ 禁用 |
| 314 | 九号出行签到 | `raw_main_sign_ninebot.js` | ninebot九号出行 | ⛔ 禁用 |
| 316 | 网上国网电费查询 | `raw_main_state-grid.js` | state-grid网上国网 | ⛔ 禁用 |
| 318 | 酷狗概念版（整点对齐） | `yang7758258_ohhh_QL-Script_main/_align.js` | ohhh_QL-Script | ⛔ 禁用 |
| 319 | 酷狗概念版（单实例锁） | `yang7758258_ohhh_QL-Script_main/_lock.js` | ohhh_QL-Script | ⛔ 禁用 |
| 320 | 彩云天气（去广告·QX 重写） | `yang7758258_ohhh_QL-Script_main/caiyun_ad.js` | ohhh_QL-Script | ⛔ 禁用 |
| 321 | 中国联通（验证码核心） | `yang7758258_ohhh_QL-Script_main/cap_solver.py` | ohhh_QL-Script | ⛔ 禁用 |
| 322 | 中国联通 | `yang7758258_ohhh_QL-Script_main/chinaUnicom.py` | ohhh_QL-Script | ⛔ 禁用 |
| 324 | 淘宝闪购（QX 诊断） | `yang7758258_ohhh_QL-Script_main/diag.js` | ohhh_QL-Script | ⛔ 禁用 |
| 325 | 淘宝闪购（QX 诊断 v2） | `yang7758258_ohhh_QL-Script_main/diag2.js` | ohhh_QL-Script | ⛔ 禁用 |
| 327 | 顾家家居 | `yang7758258_ohhh_QL-Script_main/gjjj.js` | ohhh_QL-Script | ⛔ 禁用 |
| 328 | 龙湖天街（取 Token 工具） | `yang7758258_ohhh_QL-Script_main/grab_longhu_token.js` | ohhh_QL-Script | ⛔ 禁用 |
| 331 | vx海天美味馆 | `yang7758258_ohhh_QL-Script_main/htmwg.js` | ohhh_QL-Script | ⛔ 禁用 |
| 340 | __init__.py | `yang7758258_ohhh_QL-Script_main/lhbili/__init__.py` | ohhh_QL-Script | ⛔ 禁用 |
| 341 | captcha.py | `yang7758258_ohhh_QL-Script_main/lhbili/captcha.py` | ohhh_QL-Script | ⛔ 禁用 |
| 342 | __init__.py | `yang7758258_ohhh_QL-Script_main/lhbili/captcha_support/__init__.py` | ohhh_QL-Script | ⛔ 禁用 |
| 343 | ac_encoder_full.py | `yang7758258_ohhh_QL-Script_main/lhbili/captcha_support/ac_encoder_full.py` | ohhh_QL-Script | ⛔ 禁用 |
| 344 | decode_o_string.py | `yang7758258_ohhh_QL-Script_main/lhbili/captcha_support/decode_o_string.py` | ohhh_QL-Script | ⛔ 禁用 |
| 345 | image_recognition_v2.py | `yang7758258_ohhh_QL-Script_main/lhbili/captcha_support/image_recognition_v2.py` | ohhh_QL-Script | ⛔ 禁用 |
| 346 | restore_correct.py | `yang7758258_ohhh_QL-Script_main/lhbili/captcha_support/restore_correct.py` | ohhh_QL-Script | ⛔ 禁用 |
| 347 | trajectory_enhanced.py | `yang7758258_ohhh_QL-Script_main/lhbili/captcha_support/trajectory_enhanced.py` | ohhh_QL-Script | ⛔ 禁用 |
| 348 | solve_once.py | `yang7758258_ohhh_QL-Script_main/lhbili/solve_once.py` | ohhh_QL-Script | ⛔ 禁用 |
| 349 | 龙湖天街（指纹模块） | `yang7758258_ohhh_QL-Script_main/longhu_dxrisk.js` | ohhh_QL-Script | ⛔ 禁用 |
| 354 | vx毛铺草本荟 | `yang7758258_ohhh_QL-Script_main/mpcbh.js` | ohhh_QL-Script | ⛔ 禁用 |
| 357 | OPPO 商城（取 CK 面板） | `yang7758258_ohhh_QL-Script_main/oppo_ck_panel.js` | ohhh_QL-Script | ⛔ 禁用 |
| 358 | OPPO 商城（登录核心） | `yang7758258_ohhh_QL-Script_main/oppo_login.js` | ohhh_QL-Script | ⛔ 禁用 |
| 359 | OPPO 商城（签到） | `yang7758258_ohhh_QL-Script_main/oppo_store_daily.js` | ohhh_QL-Script | ⛔ 禁用 |
| 360 | 雀巢会员俱乐部 | `yang7758258_ohhh_QL-Script_main/qchyjlb.js` | ohhh_QL-Script | ⛔ 禁用 |
| 361 | 雨云（旧版验证码·已弃用） | `yang7758258_ohhh_QL-Script_main/rainyun_cap.py` | ohhh_QL-Script | ⛔ 禁用 |
| 364 | 推送模块 | `yang7758258_ohhh_QL-Script_main/sendNotify.js` | ohhh_QL-Script | ⛔ 禁用 |
| 366 | 淘宝闪购（QX 取 CK） | `yang7758258_ohhh_QL-Script_main/sgqx_v2.js` | ohhh_QL-Script | ⛔ 禁用 |
| 368 | 淘宝闪购（QX 取 CK 旧版） | `yang7758258_ohhh_QL-Script_main/shangou_qx_ck.js` | ohhh_QL-Script | ⛔ 禁用 |
| 369 | 中国联通（自动登录） | `yang7758258_ohhh_QL-Script_main/unicom_auto_login.py` | ohhh_QL-Script | ⛔ 禁用 |
| 370 | 中国联通（云盘活动） | `yang7758258_ohhh_QL-Script_main/unicom_cmf.py` | ohhh_QL-Script | ⛔ 禁用 |
| 372 | 中国联通（全任务包装器） | `yang7758258_ohhh_QL-Script_main/unicom_tasks.py` | ohhh_QL-Script | ⛔ 禁用 |
| 377 | zippo | `yang7758258_ohhh_QL-Script_main/zippo.js` | ohhh_QL-Script | ⛔ 禁用 |
| 380 | AgentRouter签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/agentrouter/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ⛔ 禁用 |
| 396 | 华润通Ole签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/huaruntong/ole/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ⛔ 禁用 |
| 411 | 什么值得买 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/smzdm/sign_daily_task/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ⛔ 禁用 |
| 415 | TraeCN签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/trae/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ⛔ 禁用 |
| 419 | WorkBuddy签到 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/workbuddy/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ⛔ 禁用 |
| 421 | WPS天天领福利 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/wps/daily_benefits.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ⛔ 禁用 |
| 423 | WPS签到抽奖 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/wps/main.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ⛔ 禁用 |
| 424 | WPS任务中心 | `Cat-zaizai_ZaiZaiCat-Checkin_main/script/wps/task_center.py` | Cat-zaizai_ZaiZaiCat-Checkin_main | ⛔ 禁用 |
| 430 | 网上国网电费查询(playwright) | `bash /ql/data/scripts/run_ql.sh` | 根目录 | ⛔ 禁用 |
| 432 | PP停车签到 | `pppark_sign.py` | 根目录 | ⛔ 禁用 |
| 433 | 华住会签到 | `hzh.js` | 根目录 | ⛔ 禁用 |
| 436 | 途虎养车签到 | `tuhu_sign.js` | 根目录 | ⛔ 禁用 |
| 438 | 携程签到 | `ctrip_sign_ql.js` | 根目录 | ⛔ 禁用 |
| 442 | 春风摩托 | `cfmoto.js` | 根目录 | ⛔ 禁用 |
| 444 | 柠季 | `ningji.js` | 根目录 | ⛔ 禁用 |
| 447 | 极氪汽车签到 | `zeekr.js` | 根目录 | ⛔ 禁用 |
| 448 | 星星充电 | `xxcd.js` | 根目录 | ⛔ 禁用 |
| 451 | 建行生活 | `jhsh_checkIn.js` | 根目录 | ⛔ 禁用 |
| 452 | 永旺Aeon | `aeon_sign.js` | 根目录 | ⛔ 禁用 |
| 453 | 万达智慧商业 | `wdzhsy.js` | 根目录 | ⛔ 禁用 |
| 454 | 极氪签到·凌晨场 | `m20104600_zeekr-checkin_main/qinglong/zeekr_0001_all.js` | zeekr-checkin | ⛔ 禁用 |
| 455 | 极氪签到·凌晨补领 | `m20104600_zeekr-checkin_main/qinglong/zeekr_0010_claim.js` | zeekr-checkin | ⛔ 禁用 |
| 456 | 极氪签到·早间场 | `m20104600_zeekr-checkin_main/qinglong/zeekr_0810_all.js` | zeekr-checkin | ⛔ 禁用 |
| 457 | 极氪签到·早间补领 | `m20104600_zeekr-checkin_main/qinglong/zeekr_0820_claim.js` | zeekr-checkin | ⛔ 禁用 |
| 458 | 极氪签到·晚间场 | `m20104600_zeekr-checkin_main/qinglong/zeekr_2130_all.js` | zeekr-checkin | ⛔ 禁用 |
| 459 | 极氪签到·晚间补领 | `m20104600_zeekr-checkin_main/qinglong/zeekr_2140_claim.js` | zeekr-checkin | ⛔ 禁用 |
| 461 | 星星充电签到 | `lksky8_sign-ql_main/xxcd.py` | lksky8-sign-ql | ⛔ 禁用 |
| 472 | 什么值得买签到 | `mortal-shaco_shaco-checkin_main/scripts/smzdm_checkin.js` | shaco-checkin | ⛔ 禁用 |
| 480 | 中国联通 | `MarsSunshine_qlym_master/Chinaunicom.js` | qlym萤石云视频 | ⛔ 禁用 |
| 495 | function | `MarsSunshine_qlym_master/haier.js` | qlym萤石云视频 | ⛔ 禁用 |
| 510 | jrttjsb.js | `MarsSunshine_qlym_master/jrttjsb.js` | qlym萤石云视频 | ⛔ 禁用 |
| 516 | jsname | `MarsSunshine_qlym_master/ksfcys.js` | qlym萤石云视频 | ⛔ 禁用 |
| 517 | ksjsb.js | `MarsSunshine_qlym_master/ksjsb.js` | qlym萤石云视频 | ⛔ 禁用 |
| 523 | 悟空浏览器 | `MarsSunshine_qlym_master/wkllq.js` | qlym萤石云视频 | ⛔ 禁用 |

---

## 六、手动抓包通用流程（适用于以上所有任务）

### 6.1 标准七步

1. **抓包软件**：iPhone 用 Loon / Stream / Thor；Android 用 HttpCanary / Charles；网页用 Chrome F12。
2. **开启 MitM**：Loon 把目标域名加入 `[MITM] hostname`，安装证书；iOS 需在「设置 → 通用 → 关于本机 → 证书信任设置」信任。
3. **触发请求**：登录 App/小程序 → 按 §3.2 / §4.2 进入对应页面 → 让签到/领取请求真正发出。
4. **检索域名**：在抓包列表搜目标域名（注意裸域，见 §6.3）。
5. **复制字段**：从请求头 / 请求体 / 响应体复制 §2、§3 表中的字段。
6. **填入青龙**：青龙面板 → 环境变量 → 新增/编辑对应变量名 → 粘贴值 → 保存 → 手动运行一次任务验证。
7. **多账号**：按变量要求用 `&`、`@`、`#`、`|` 或换行分隔；**不要凭直觉**，看 §2.3 / §3.3 或脚本头注释。

### 6.2 SSL Pinning（证书绑定）兜底

若某 App 在抓包软件里**完全看不到请求**，多半做了证书绑定，MitM 失效：
- 改用该 App 的**微信小程序版**（小程序通常不做 Pinning）；
- 找现成的"取 CK 脚本"（青龙已内置 OPPO/龙湖等取 CK 工具，但旧版已禁用，见 §5.4）；
- 改用账号密码登录脚本（网上国网 439、联通 371），绕开抓 CK。

### 6.3 插件抓不到东西？三步自助诊断

**第 1 步：确认证书真的生效了。** Loon → 设置 → MitM → 「MitM 已开启」+「HTTPS 证书已安装」+ iOS 系统里证书信任已勾选。这一步没做，所有 HTTPS 请求都不进脚本，表现是一条通知都收不到。

**第 2 步：开 `QL_DEBUG=1`，区分「没进脚本」和「规则没覆盖」。**

| 现象 | 含义 | 下一步 |
|---|---|---|
| 连通知都没有 | 请求根本没进脚本 | 回第 1 步查证书 / 确认域名在 `[MITM] hostname` 里 |
| 收到「🔍 未命中规则（请求已进脚本）」 | MitM 正常，规则正则没覆盖这条 URL | 看通知里的 URL，把域名/路径补进 `MAP` 与 MitM |
| 收到「命中 XXX」但没凭证 | 规则匹配了，但这条请求没带凭证 | 多半没登录，或页面不发凭证；换操作路径再试 |

> 源码里「未捕获凭证」通知默认被 `throttleNotify()` 里的 `return` 屏蔽了（避免打扰），所以现在主要靠 `QL_DEBUG` 的控制台日志判断。

**第 3 步：核对域名是否在 MitM 列表里（最常见的坑）。** Loon 的 `*.smzdm.com` **不匹配** `smzdm.com` 裸域（纯字符串后缀匹配，不是 DNS 语义）。2026-12-15 审计补过 12 处裸域漏洞（`smzdm.com`/`10010.com`/`wo.cn`/`sf-express.com`/`huazhu.com`/`meituan.com`/`4pyun.com`/`kuaishou.com`/`139cm.com` 等）。自查时把实际要抓的**完整域名**贴进 `[MITM] hostname`。

### 6.4 已修复的四类结构性问题（2026-12-15 审计）

| 类别 | 问题 | 条数 | 修法 |
|---|---|---:|---|
| D | MitM 漏裸域，请求不进脚本 | 12 | 补 `smzdm.com`、`10010.com`、`sf-express.com` 等裸域 |
| E | 需要 body 但没加 `requires-body=true`，读 BODY 恒空 | 7 | 补途虎×2、华住会 H5、美的、顾家、健达、塔斯汀 |
| B | 正则写死接口路径，接口改版即永久失效 | 7 | 携程去掉写死 `16575`、途虎去掉 `/User/GetMemberSignInInfoAsync` 等 |
| C | 域名正则与实际域名不符 | 4 | 名创优品 `api-saas`（连字符）≠ `api.saas`；得物去掉 `/api`；恩山去掉 `/forum` |

修后 72/72 条规则均能命中真实 URL。新增规则时记住两条原则：**URL 正则只写到域名级，不写接口路径**；**凡 `pickValue` 里读 BODY/RESP_BODY 的 type，必须加 `requires-body=true`**。

### 6.5 插件的账号槽位机制（为什么不用手动去重）

源码 `normalizeValue()` + `slotOf()` 实现三层身份：
1. **ident 稳定身份键**：pt_pin、deviceId、哈啰 token、uid 等，决定"是不是同一个账号"；
2. **slot 槽位键**：有 `rotKey` 的用 rotKey（美团 `Ag` 前缀、滴滴 uid 段），否则用 ident；同槽位新值**覆盖**旧值（token 轮换/先错后对自愈，无时间窗口）；
3. **value 原始值**：同身份不同值走值级自愈，静默覆盖。

推送节流 10 分钟一次，通知节流 2 小时一次；`QLCK_<变量>` 存本地，`QLPUSH_<变量>` 记推送时间。定时任务 `ql_sync.js`（Loon cron `30 9 * * *`）做兜底同步。

### 6.6 插件指纹 `?v=nomiss19`

- 现版规则里的脚本 URL 是 `...ql_cookie_capture.js?v=nomiss19`（CDN 版 commit `77bc7cff8074c0a16553764f0e5cb6807a0b01c3`）。
- **改了插件或脚本必须升指纹**，否则 Loon 会一直用旧缓存。
- 手机端需要**刷新/重装插件**才会拿到新脚本；装完再去对应页面触发一次。
- 青龙侧的兜底同步由 `ql_sync.js`（仓库 `scripts/`）承担，与 Loon 本地持久化共用同名 `SPLIT_RULES`。

---

## 七、如何核对某个任务的准确变量名

本文变量名以**脚本源码 + Loon 插件 MAP**为准；个别脚本用间接引用（`process.env[env_name]`），可能和文件名推断不同。核对方法：

```bash
# 1. 查看脚本头部的变量说明和抓包指引（最权威）
docker exec qinglong head -60 /ql/data/scripts/<脚本路径>

# 2. 列出脚本读取的所有环境变量
docker exec qinglong grep -oE "process\.env\.[A-Za-z0-9_]+" /ql/data/scripts/<脚本路径> | sort -u

# 3. 查看某个 cron 的完整信息（拿到脚本全路径、订阅、定时）
curl -s -H "Authorization: Bearer $TOKEN" \
  "http://10.10.10.60:5700/api/crons?id=<cron_id>"

# 4. 查看青龙该变量当前是否有值（面板：环境变量 → 搜索变量名）
curl -s -H "Authorization: Bearer $TOKEN" \
  "http://10.10.10.60:5700/api/envs?searchValue=<变量名>"
```

> 无法直连容器（无 SSH 权限）时，用上面的 OpenAPI 查 cron/env，再从本文 §2 / §3 / §5 表格反查变量名。qlym（订阅 20）的 50 条脚本插件 MAP 暂无对应规则，务必用 `head -20` 看脚本头注释再填变量。

---

## 附：发布与日常维护

- 发布仓库：`E:/github/jadonglin/loon/loon-cookie-plugin/`，本教程与插件同目录。
- 规则改动后升 `?v=` 指纹 + 重新 `git add/commit/push`；青龙脚本侧改动需重建容器/重新同步（视脚本部署方式）。
- 青龙 API 登录：`POST /api/user/login` body `{"username":"admin","password":"asdf@123"}` → `data.token`；后续请求带 `Authorization: Bearer <token>`。
- 环境判定：**启用看 `isDisabled`（0=启用，1=禁用）**，`status` 只是运行态。

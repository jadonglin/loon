# 青龙签到任务全景 · 抓 CK 完整手册

> 生成时间：2026-12-15　|　数据来源：青龙 `10.10.10.60:5700` 全量 cron（368 条）+ 容器内 320 个签到脚本源码逐行分析
>
> 本文回答三个问题：**一共有多少签到任务 / Loon 插件已覆盖多少 / 剩下的每一个怎么手动抓 CK**。

---

## 一、总览统计

| 指标 | 数量 | 说明 |
|---|---:|---|
| 青龙 cron 总数 | 368 | 含仓库同步、内部模块、辅助脚本 |
| **实际签到/任务类** | **320** | 排除 `__init__.py`/`notify.py`/`.git` 同步/诊断辅助等噪声后的真实任务 |
| ├─ Loon 直接抓取 | 14 | 插件有对应抓包规则 + 变量已对齐（见 §2.1） |
| ├─ ZZ_* 转换覆盖 | 18 | ZaiZaiCat 系列，Loon 推 ZZ_* → 转换器落地 token.json（见 §2.2） |
| ├─ 京东系（需 JD_COOKIE） | 19 | 共用 `JD_COOKIE`/`jd_wskey`，需浏览器登录抓一次（见 §2.3） |
| ├─ 微信 wxapp 框架 | 167 | **共用一套** `wx_auth`+`wx_server_url`，抓一次框架通吃（见 §3） |
| └─ 独立脚本 | 102 | 每个需单独抓包（见 §4） |

### 结论

- **可通过 Loon 插件自动获取：32 个任务**（直接 14 + token.json 转换 18）
- **未能通过 Loon 插件获取：288 个任务** = 微信框架 167 + 独立脚本 102 + 京东系 19
- 但注意：这 288 个"未覆盖"里，**167 个（微信框架）只需要抓一次通用凭证就能全部激活**，并非要抓 167 次。
- 京东系 19 个只共用 1 个 `JD_COOKIE`，也只需抓一次。
- 真正需要**逐个单独抓包**的独立脚本约 102 个，其中已有账号密码（如网上国网）或浏览器自动化（雨云/OPPO 等）的不需要抓 CK。

> **重要事实**：当前青龙 51 个环境变量里，`wx_auth`/`wx_server_url` **根本不存在**——这 167 个微信框架任务目前全部处于"缺凭证"状态，Loon 插件也没有这两条抓包规则。这是当前最大的缺口。

---

## 二、Loon 插件已能自动获取的任务（32 个）

### 2.1 直接抓取（14 个）

| cron ID | 任务名 | 青龙变量 | 抓取方式 |
|---:|---|---|---|
| 432 | PP停车签到 | `pp_token` | PP停车 App：进车位/缴费页，请求需带 `Authorization: Bearer eyJ…`（JWT，长≥40）+ 11 位手机号（URL/body/phone/mobile 头任一），值自动存 `手机号#token` |
| 429 | 头条极速版签到+阅读 | `jrttjsbHeader` | 头条极速版：刷视频，抓含 ssid=/open_id= 的完整 Cookie 头 |
| 353 | 名创优品 MINISO | `MINISO_CK` | 名创优品 App：抓登录态 Cookie |
| 335 | 快手极速版（招财鸭） | `ks_ck` | 快手极速版：刷视频，抓含 passToken=/userId= 的 Cookie |
| 334 | 快手极速版（抓鸭子） | `ks_ck` | 快手极速版：刷视频，抓含 passToken=/userId= 的 Cookie |
| 333 | Keep奖牌 | `Keep` | Keep App：抓 Authorization（Bearer token） |
| 329 | 哈啰出行（福利中心） | `HELLOBIKE_CK` | 哈啰出行 App：抓登录态 token |
| 315 | 滴滴打车 | `ddgyToken` | 滴滴 App：进领券游戏页点奖励，抓 uid&token |
| 314 | 九号出行签到 | `NINEBOT_AUTHORIZATION,NINEBOT_DEVICE_ID` | 九号出行 App：抓 Authorization + deviceId（插件自动拆两个变量） |
| 49 | 夸克自动签到 | `COOKIE_QUARK` | 夸克 App/网盘：进「奖励/抽奖」页，抓 `drive-m.quark.cn/.../act/growth/reward` 的**整段 URL**，值须写成 `url=<URL>`（含 kps/sign/vcode），多账号换行 |
| 33 | WorkBuddy国际版签到 | `WORKBUDDY_TOKEN` | WorkBuddy 国际版：抓登录 token |
| 27 | 北京现代 | `BJXD` | 北京现代 App：抓 JWT token |
| 21 | 360社区签到 | `BBS360_COOKIE` | 360 社区：抓登录 Cookie |
| 2 | wskey转换 | `JD_COOKIE` | 京东：浏览器 F12 复制 pt_key/pt_pin（wskey 转换） |

### 2.2 ZZ_* 转换覆盖（18 个，ZaiZaiCat 系列）

这些脚本不直接读环境变量，而是读 `config/token.json`。Loon 插件把抓取结果推送为 `ZZ_*` 变量，
由 cron 426「ZaiZaiCat凭证转换器」自动合并进 token.json。所以**只要 Loon 规则里有对应 ZZ_* 条目即视为已覆盖**。

| cron ID | 任务名 | 对应 token.json 键 / ZZ_* 变量 |
|---:|---|---|
| 424 | WPS任务中心 | `ZZ_WPS_CK`（Loon 推送 `ZZ_*`） |
| 423 | WPS签到抽奖 | `ZZ_WPS_CK`（Loon 推送 `ZZ_*`） |
| 421 | WPS天天领福利 | `ZZ_WPS_CK`（Loon 推送 `ZZ_*`） |
| 419 | WorkBuddy签到 | `ZZ_WORKBUDDY`（Loon 推送 `ZZ_*`） |
| 415 | TraeCN签到 | `ZZ_TRAE_SID`（Loon 推送 `ZZ_*`） |
| 411 | 什么值得买 | `ZZ_SMZDM_CK`（Loon 推送 `ZZ_*`） |
| 408 | 上海杨浦App任务 | `ZZ_SHYP_TOKEN`（Loon 推送 `ZZ_*`） |
| 405 | 顺丰快递积分任务 | `ZZ_SF_CK`（Loon 推送 `ZZ_*`） |
| 402 | 看雪论坛签到 | `ZZ_KANXUE_CK`（Loon 推送 `ZZ_*`） |
| 400 | iTSK签到 | `ZZ_ITSK`（Loon 推送 `ZZ_*`） |
| 398 | 华润通文体未来荟签到 | `ZZ_HRT_TOKEN`（Loon 推送 `ZZ_*`） |
| 394 | 华润通微信版签到 | `ZZ_HRT_TOKEN`（Loon 推送 `ZZ_*`） |
| 391 | 华润通999答题 | `ZZ_HRT_TOKEN`（Loon 推送 `ZZ_*`） |
| 389 | 鸿星尔克签到 | `ZZ_ERKE`（Loon 推送 `ZZ_*`） |
| 387 | 恩山论坛签到 | `ZZ_ENSHAN_CK`（Loon 推送 `ZZ_*`） |
| 385 | 大潮App新流程 | `ZZ_DACHAO`（Loon 推送 `ZZ_*`） |
| 380 | AgentRouter签到 | `ZZ_AGENTROUTER`（Loon 推送 `ZZ_*`） |
| 396 | 华润通Ole签到 | `ZZ_HRT_TOKEN`（Loon 推送 `ZZ_*`） |

### 2.3 京东系（19 个，共用 JD_COOKIE）

京东脚本（faker4 / smallfawn jd / JD 农场、种豆得豆、积分换话费等）共用同一个 `JD_COOKIE`。
Loon 插件目前推 `jd_wskey`，**但京东签到主体依赖 `JD_COOKIE`**，这是缺口。

**抓取方法**：浏览器登录 `passport.jd.com` → F12 开发者工具 → Application → Cookies → 复制 `pt_key` 和 `pt_pin`，
拼成 `pt_key=xxx;pt_pin=xxx` 填入 `JD_COOKIE`。或使用「京东 wskey 转换」工具由 `jd_wskey` 自动续期。

---

## 三、微信 wxapp 框架（167 个任务）—— 一次抓包，全部激活

### 3.1 框架原理（必须先读懂）

这 167 个小程序脚本不直接存 Cookie，而是共用一套"微信小程序 code 中转"框架：
```
const wechat = new WeChatServer({
    url:   process.env.wx_server_url || "http://192.168.31.196:8787",  // 自建微信 code 服务
    appid: MINI_APP_ID,   // 每个小程序不同，脚本内置
    auth:  process.env.wx_auth || "",                                  // 调用凭证
});
// 脚本拿 wx_server 返回的 code → 调小程序自身 login_by_weixin 换 token → 签到
```

**所以你不需要抓 167 个小程序的 Cookie**，只需要：
1. 部署/确认 `wx_server` 服务（青龙里有 `wcs.js` 这个通用节点，cron 200）
2. 配置两个青龙变量：`wx_server_url`（服务地址）、`wx_auth`（服务鉴权）
3. 每个小程序的 `openid/账号标识` 存进对应的小写变量（如植白说是 `zbs`）

> ⚠️ **重要：这 159 个脚本 MitM 抓不到 Cookie**
>
> 已逐一核对 `smallfawn_QLScriptPublic_main/wxapp/*.js` 共 171 个文件，结论：
> - **159 个**走上述 `WeChatCodeServer` 中转（`wx_server_url` + `wx_auth`），脚本里 `code` 换 token，**全程不读取任何 Cookie 头**，所以 Loon 抓包抓不到东西；
> - **仅 1 个**（`wxapp/wx_midea.js` 美的会员）是真 Cookie 型，头部写明"抓 mvip.midea.cn headers 中的 COOKIE 只写 uid=xxx;sukey=yyy;#headers 中 ucAccessToken 的值"——**已集成进插件**（见 §4.1 补充）；
> - 0 个用 Cookie 的其他 wxapp 脚本。
>
> 也就是说：**wxapp 框架类任务，Loon 插件帮不上忙**，你只需要按本节配好 `wx_server_url` / `wx_auth` / 各小程序 openid 即可，不用抓包。
>
> 而你能"抓到小程序 Cookie"的来源，是另一批脚本（`yang7758258_ohhh_QL-Script_main/` Mist 系列），它们的脚本头部直接写明了「域名 + 字段」，这批才是可抓的 —— 已全部转成插件规则（17 个新域名，见 §4.1 补充表）。

### 3.2 抓包获取 openid / 账号标识（每个小程序一次）

| 项目 | 内容 |
|---|---|
| 抓包入口 | 手机微信 → 打开对应小程序 → 完成微信授权登录 → 进入「我的/会员中心」页面 |
| 抓包软件检索域名 | 小程序自身的业务域名（见下表"业务域名"列）+ `servicewechat.com` |
| 需要收集的字段 | 登录/鉴权请求里的 **openid** 或账号标识；部分脚本用请求头 `X-Dts-Token` / `user-token` |
| 校验特征 | openid 通常以 `o` 开头的 28 位字符串；token 为 JWT 或长随机串 |
| 填入变量 | 每个小程序脚本头部注释标注的变量名（见下表），多账号用 `&` 或换行分隔 |

### 3.3 wxapp 任务全清单（167 个，按名称检索你要抓的小程序）

| cron ID | 小程序/任务名称 | 变量名 | 小程序 AppID | 检索域名（抓包时搜这个） |
|---:|---|---|---|---|
| 232 | 提现免费券.py | `提现免费券` | `-` | `https://discount.wxpapp.wechatpay.cn` |
| 231 | 中通快递 | `ztkd` | `wx7ddec43d9d27276a` | `https://hdgateway.zto.com` |
| 230 | zippo会员 | `zippo` | `wxaa75ffd8c2d75da7` | `https://wx-center.zippo.com.cn` |
| 228 | 植白说小程序 | `zbs` | `wx6b6c5243359fe265` | `https://www.kozbs.com/demo/wx/` |
| 227 | 微盟会员签到 | `yzyj` | `wxa61f98248d20178b` | `https://xapi.weimob.com` |
| 226 | 戴可思小程序签到 | `dks` | `wx9d46d96c4c35a53a` | `https://h5.youzan.com` |
| 225 | tuoluzhe拓路者小程序签到 | `tuoluzhe` | `wx19afe76fc30d5c37` | `https://h5.youzan.com` |
| 224 | 云朵叮叮微信小程序签到 | `yunduodingding` | `wx5dbc7b1ca99bca9c` | `https://h5.youzan.com` |
| 223 | 中粮悦喜荟 | `yuexihui` | `wx4a9b92a0680e7b29` | `https://yxh.cofco.com` |
| 222 | 视软ytb2统一签到 | `ytb2_all` | `wx0a73bcd6f11e05e3` | `https://ytb2.zs-shiruan.cn/api` |
| 221 | 有赞通用签到 | `youzan` | `-` | `https://uic.youzan.com` |
| 220 | ykb_huiyuan统一签到 | `ykb_all` | `wxf133aa0a4f191ffc` | `https://pw.gzych.vip` |
| 219 | 伊家乐享会 | `yjlxh` | `wxd606233dfaf91cae` | `https://msmarket.msx.digitalyili.com` |
| 218 | 华润壹票达 | `yipiaoda` | `wx70c418a86bc52a9f` | `https://crld.caiyicloud.com` |
| 217 | 影视飓风小程序签到 | `yingshijufeng` | `wx92782ef90ebc836d` | `https://h5.youzan.com` |
| 216 | 衣城通 | `yichengtong` | `wxc4eaf0fd0c97862f` | `https://api.yctjob.com` |
| 215 | 优点云创 | `ydyc` | `wx96eb3beaea480465` | `https://youdianyunchuan.weimbo.com/api/ind…` |
| 214 | 小紫有约签到 | `xzyy` | `wx3db193ecdebd3fea` | `走 wxapp 框架（wx_server_url 中转，无需业务域名）` |
| 213 | 小米社区签到 | `xmsq` | `wx240a4a764023c444` | `https://account.xiaomi.com` |
| 212 | 芯享会签到 | `xinxianghui` | `wx13ce9eedfb50ea1b` | `https://jbl-xxh-api.91dh.com.cn` |
| 211 | 小铛家 | `xiaodangjia` | `wx7f5bc6f204abc629` | `https://lm.api.sujh.net` |
| 210 | 携程会员签到 | `xchy` | `wx0e6ed4f51db9d078` | `https://m.ctrip.com` |
| 209 | 喂自由签到 | `wzy` | `wx75813e4a771649e5` | `https://phapi.nutriciaeln.com.cn` |
| 208 | 提现笔笔省领券 | `wxzf` | `wxdb3c0e388702f785` | `https://servicewechat.com` |
| 207 | 骁龙骁友会 | `wx_xlxyh` | `wx026c06df6adc5d06` | `https://qualcomm.boysup.cn/qualcomm-app` |
| 205 | 无影云电脑签到 | `wuyingyundiannao` | `wx66f97ce0a56f08c7` | `https://account.aliyun.com` |
| 204 | 五个女博士微信小程序签到 | `wugenvboshi` | `wx271704a01704744b` | `https://h5.youzan.com` |
| 203 | 薇诺娜签到 | `wrn` | `wx250394ab3f680bfa` | `https://api.qiumeiapp.com/zg-activity/zg-d…` |
| 202 | WPS | `wps` | `wx2f333d84a103825d` | `https://account.wps.cn` |
| 201 | 唯品会签到 | `wph` | `wxe9714e742209d35f` | `https://mapi.vip.com` |
| 199 | 花生帮粉丝俱乐部签到任务 | `wb` | `wx841a8e9e6972a9a6` | `https://restapi.supercarrier8.com` |
| 198 | 丸丫甄选签到 | `wyzx` | `wx35322299c6492f6e` | `https://h5.youzan.com` |
| 197 | 万家乐会员俱乐部 | `wanjiale` | `wx07b7a339bb2cf065` | `https://wakecloud.chinamacro.com` |
| 196 | 汤星球 | `txq` | `wx9bb6d5ac457bd69d` | `https://vip.by-health.com` |
| 195 | 腾讯地图 | `txdt` | `wx7643d5f831302ab0` | `https://miniapp.map.qq.com` |
| 194 | 谢瑞麟小程序签到 | `tslj` | `wx439d0e0cc6742818` | `https://tslmember-crm.tslj.com.cn` |
| 193 | 甜润世界签到 | `trsj` | `wx210e40a77dbe7a27` | `https://m.ahzyssl.com` |
| 191 | 天牛旧衣服回收签到 | `tnjy` | `wx887c2f947bffa76e` | `https://tianniunew.fzjingzhou.com` |
| 189 | 谭木匠会员俱乐部签到 | `tmj` | `wxc6f9e3b38b25b840` | `https://mall-mobile-v6.vecrp.com/mobile` |
| 187 | 天机观签到 | `tjg` | `wx7829675630d0305e` | `https://xcx.tianjiguan.cn` |
| 185 | 途虎养车签到 | `thyc` | `wx27d20205249c56a3` | `https://cl-gateway.tuhu.cn` |
| 184 | 同程旅行里程签到 | `tclx_lc` | `wx336dcaf6a1ecf632` | `https://wx.17u.cn` |
| 183 | 深圳春茧未来荟签到 | `szgc` | `wx6b10d95e92283e1c` | `走 wxapp 框架（wx_server_url 中转，无需业务域名）` |
| 182 | stokke小程序 | `stokke` | `wxe232c36aaca3dc1a` | `https://www.stokkeshop.cn` |
| 181 | 上美广场签到 | `smgc` | `wx383a677b99e64655` | `https://m.mallcoo.cn` |
| 180 | 创维会员中心 | `skyworth` | `wxff438d3c60c63fb6` | `https://uc-api.skyallhere.com/miniprogram/…` |
| 179 | sinsin微信小程序签到 | `sinsin` | `wxdc40acf03fc92e6f` | `https://h5.youzan.com` |
| 178 | 申工社 | `shengongshe` | `wx63d70210fcc108fd` | `https://fwdt.shszgh.cn` |
| 177 | 社服益寿活动 | `shefuyishou` | `wx8ac1f54b8fc39c6c` | `https://ylapi.luckystarpay.com` |
| 176 | 善羿科技 | `shanyi` | `wxc59eee06736849e8` | `https://net.todaypayforyou.fun` |
| 175 | 顺丰速运签到 | `sf` | `wxd4185d00bf7e08ac` | `https://ucmp.sf-express.com` |
| 174 | 三福会员签到 | `sanf` | `wxfe13a2a5df88b058` | `https://crm.sanfu.com` |
| 173 | 认养一头牛签到 | `rytyn` | `wx0408f3f20d769a2f` | `https://www.milkcard.mall.ryytngroup.com` |
| 172 | 红人库签到 | `rrk` | `wx44356198837c0121` | `https://xapi.weimob.com` |
| 171 | 老板电器ROKI签到 | `roki` | `wxba70fb8e3eb3aab9` | `https://aio.myroki.com` |
| 170 | RIO微醺俱乐部 | `rio` | `wx225b10f204323da5` | `https://club.rioalc.com/api/miniprogram` |
| 169 | 期云积签兑 | `qyqd` | `wx958515f1809b73c0` | `https://api.jiqiandui.cn` |
| 168 | 趣蛙/匠心优选 | `quwa_jxyx` | `wxddaa0832e6acc5f1` | `https://api.quwayouxuan.com` |
| 167 | 趣淘卡 | `qutaoka` | `wx479a4a95ec031d79` | `https://taotaoka.languoyun.cn` |
| 166 | 群脉平台签到 | `quncrm` | `-` | `https://oauth.quncrm.com` |
| 165 | 全棉时代签到 | `quanmianshidai` | `wxdfcaa44b1aa891a7` | `https://sg01.purcotton.com` |
| 164 | 腾讯电脑管家登录 | `qqpcmgr` | `-` | `https://open.weixin.qq.com` |
| 163 | 洽洽会员俱乐部 | `qqhyjlb` | `wxc72491b6cd007333` | `https://vip.qiaqiafood.com` |
| 162 | 全棉时代签到 | `qmsd` | `wxdfcaa44b1aa891a7` | `https://nmp.pureh2b.com` |
| 161 | 企迈qmai平台签到 | `qmai` | `-` | `https://webapi.qmai.cn` |
| 160 | 千金健康生活微信小程序签到 | `qianjinjiankang` | `wxf5a93358ebb65e29` | `https://rs-crm.qjyy.com` |
| 159 | 拼多多果园签到 | `pddgy` | `wx32540bd863b27570` | `https://api.pinduoduo.com` |
| 158 | 拼多多果园公众号版 | `pddgy_gzh` | `wx839691cce7c102bb` | `https://api.pinduoduo.com` |
| 157 | 呼啦圈小程序签到 | `parkson` | `wx89a714fb03b61b99` | `https://smp-api.iyouke.com/dtapi` |
| 156 | OPPO | `oppo` | `wxe705c556754a1de2` | `https://omoapplet-api-cn.heytap.com` |
| 155 | Ole超市签到 | `olecs` | `wx6c61aaeba1551439` | `https://ole-app.crvole.com.cn` |
| 154 | 奈雪签到 | `nxdc` | `wxab7430e6e8b9a4ab` | `https://tm-api.pin-dao.cn` |
| 153 | 浓五的酒馆 | `nwdjg` | `wxed3cf95a14b58a26` | `https://servicewechat.com` |
| 152 | 牛牛短剧签到 | `nndj` | `wxcb95401f250e9a53` | `https://api.tianjinzhitongdaohe.com/sqx_fa…` |
| 151 | 牛油谷 | `niuyougu` | `wxfa2a1ee65e3c9122` | `https://app.niuyougu.com.cn` |
| 150 | 日清食品签到 | `nissin` | `wx21b71db59d93bd6d` | `https://foodhall-prod-api.nissinfoodium.co…` |
| 149 | 纳爱斯品质生活签到 | `nice` | `wx231879a144b5879e` | `https://m.pailifan.com/xcx` |
| 148 | 雀巢会员俱乐部 | `nestle` | `wxc5db704249c9bb31` | `https://crm.nestlechinese.com/openapi/` |
| 147 | 蜜雪冰城 | `mxbc` | `wx7696c66d2245d107` | `https://mxsa.mxbc.net/api` |
| 146 | 慕斯小程序签到 | `musi` | `wx03527497c5369a2c` | `https://atom.musiyoujia.com` |
| 145 | 每天有乐 | `mtyl` | `wxd84920ac8965ee21` | `https://bcportal.app.swirecocacola.com` |
| 144 | 玛氏宠享会签到 | `mscxh` | `wxd96d7e6249780c6a` | `走 wxapp 框架（wx_server_url 中转，无需业务域名）` |
| 143 | 美孚臻享俱乐部签到 | `mobil` | `wx46f9572cac706c22` | `https://www.rewards.mobil.com.cn` |
| 142 | 米其林会员小程序 | `miqilin` | `wx14413dafd16b9540` | `https://ulp.michelin.com.cn` |
| 141 | 米萌生活 | `mimengshenghuo` | `wx9939a74ee8a8522a` | `https://shd.luxingiot.com` |
| 140 | 蜜蜂惊喜社微信小程序签到 | `mifengjingxishe` | `wx3aa848f81dfa0967` | `https://h5.youzan.com` |
| 139 | 麦富迪会员签到 | `mfd` | `wx278a2ed79c5182f8` | `https://cdp.myfoodiepet.com` |
| 138 | 梦想家TSE微信小程序签到 | `mengxiangjia` | `wx696605f7e70c1e24` | `https://smp-api.iyouke.com/dtapi` |
| 137 | 美的小天鹅 | `mdxtn` | `wx33856a6b31431c6e` | `https://littleswanmp.midea.com` |
| 136 | 美的会员签到 | `mdhy` | `wx49a622805968d156` | `https://mcsp.midea.com` |
| 135 | 名创优品签到 | `mcyp` | `wx2a212470bade49bf` | `https://cdn-storeexpress.miniso.com` |
| 134 | 毛铺草本荟 | `maopu` | `wxefd0fe341e06b815` | `https://mpb.jingjiu.com` |
| 133 | 绿鼻子微信小程序签到 | `lvbizi` | `wxb5e0776d46610093` | `https://h5.youzan.com` |
| 132 | 骆驼户外运动城签到 | `lthwy` | `wx3d2bdbf67041d80e` | `https://xapi.weimob.com` |
| 131 | 龙湖天街签到 | `longfor` | `wx50282644351869da` | `https://gw2c-hw-open.longfor.com` |
| 130 | 绿蜜蜂签到 | `lmf` | `wx6fcde446296d9588` | `https://lmf.lvmifo.com/api` |
| 129 | 漓泉啤酒签到 | `liquanpijiu` | `wx08dabaec2783f4e9` | `https://api.mbr.liquan.com/api` |
| 128 | 烈儿宝贝小程序签到 | `lieer` | `wxf98a118ca21bbf5f` | `https://smp-api.iyouke.com/dtapi` |
| 127 | 绿动新球签到 | `ldxq` | `wxa61a45f180dec800` | `https://servicewechat.com` |
| 126 | 老板服务微商城 | `laobanfw` | `wxc8c90950cf4546f6` | `https://vip.foxech.com` |
| 125 | 快集合 | `kuaijihe` | `wx02092e8c44221583` | `https://exp2.jintaocms.top` |
| 124 | 可口可乐小程序 | `kekoukele` | `wxa5811e0426a94686` | `https://member-api.icoke.cn` |
| 123 | 康师傅畅饮社 | `ksfcys` | `wx54f3e6a00f7973a7` | `https://club.biqr.cn/` |
| 122 | 旧衣小二 | `jyxe` | `wx426d52c8130b8559` | `https://jiuyixiaoer.fzjingzhou.com` |
| 121 | 旧衣客签到 | `jyk` | `wx3f0209cc35a953a4` | `https://jyk.scjyx.com` |
| 120 | 酒仙签到 | `jx` | `wx244a18142bb0c78a` | `https://newappuser.jiuxian.com` |
| 119 | 橘子樱桃微信小程序签到 | `juziyingtao` | `wx6a81bb0575a8b55c` | `https://h5.youzan.com` |
| 118 | 君品荟 | `junpinhui` | `wx8d41cdc44c8aeaab` | `https://fm.exijiu.com` |
| 117 | 捷停车签到 | `jtc` | `wx24b70f0ad2a9a89a` | `https://www.jslife.com.cn` |
| 116 | 杰士邦会员中心 | `jsb` | `wx5966681b4a895dee` | `https://api.vshop.hchiv.cn` |
| 115 | 嘉立创签到 | `jlc` | `wx6c7b851c877dba42` | `https://m.jlc.com` |
| 114 | 劲友家小程序签到 | `jingyoujia` | `wx10bc773e0851aedd` | `https://jjw.jingjiu.com/app-jingyoujia` |
| 113 | jingjianx统一签到 | `jingjianx_all` | `wx533baf4b9428d47f` | `https://capi.jingjianx.vip` |
| 112 | 金典有机生活签到 | `jdyj` | `wxf32616183fb4511e` | `https://msmarket.msx.digitalyili.com` |
| 111 | 京东Code采集 | `jdcode` | `wx2f5d8f9715c59d10` | `https://wq.jd.com` |
| 110 | 加多宝Club签到 | `jdbclub` | `wx8371875e443e177f` | `https://api-mp.jdbchina.com` |
| 109 | iyouke平台签到 | `iyouke` | `-` | `https://smp-api.iyouke.com` |
| 108 | iqoo社区 | `iqoo` | `wxcf4266fbc9463132` | `https://bbs-api.iqoo.com/api/` |
| 107 | demogic会员 | `hxek` | `wxa1f1fa3785a47c7d` | `https://hope.demogic.com` |
| 106 | 华住会 | `huazhu` | `wx286efc12868f2559` | `https://hweb-minilogin.huazhu.com` |
| 105 | 好人家签到 | `hrj` | `wx160c589739c6f8b0` | `https://xapi.weimob.com` |
| 104 | 厚工坊 | `hougongfang` | `wx5dd1e38d5312e70b` | `https://api.hgf1862.com` |
| 103 | 红色火箭签到 | `hongsehuojian` | `wx1b44c3ad181bde16` | `https://index.amcfortune.com` |
| 102 | 海澜之家签到 | `hlzj` | `wx315431cc3b5e930f` | `https://gmdevpro.hlzjppgl.cn` |
| 101 | 活力伊利 | `hlyili` | `wx06af0ef532292cd3` | `https://msmarket.msx.digitalyili.com` |
| 100 | 海信爱家 | `hisense_aijia` | `wxf488d623a17cd7b5` | `https://mobile-aiot.hismarttv.com` |
| 99 | 海天美味馆小程序 | `haitian` | `wx7a890ea13f50d7b6` | `https://cmallapi.xkmm.cn/buyer-api` |
| 98 | 海尔智家签到 | `haier` | `wxe24b2f1f4e378891` | `https://zj.haier.net` |
| 97 | 国乐酱酒 | `gyjj` | `wxeff120e4d11594c0` | `https://member.guoyuejiu.com/api` |
| 96 | 谷雨小程序 | `guyu` | `wxda948f3be0afc375` | `https://mall-mobile-v6.vecrp.com` |
| 95 | 顾家小程序签到 | `gujiajiaju` | `wx0770280d160f09fe` | `https://mc.kukahome.com/club-server` |
| 94 | 广汽丰田新能源签到 | `gac` | `wxd8a42d1c0c59c15d` | `https://xcx.nevapp.gtmc.com.cn` |
| 93 | 风云再起北京 | `fyzq` | `wxbc00cc79a68e2305` | `https://applet.njqsmx.com` |
| 92 | 一汽丰田丰享汇 | `fxh` | `wxdc0171c19d8ff575` | `https://fxh.ftms.com.cn` |
| 91 | 复游会 | `fuyouhui` | `wx1fa4da2889526a37` | `https://apis.folidaymall.com` |
| 90 | 逢三得利吧小程序 | `fsdlb` | `wxb33ed03c6c715482` | `https://xiaodian.miyatech.com/api` |
| 89 | 飞蚂蚁旧衣回收 | `fmy` | `wx501990400906c9ff` | `https://openapp.fmy90.com` |
| 88 | 飞鹤星妈会 | `fhxmh` | `wxc83b55d61c7fc51d` | `https://momclub.feihe.com` |
| 87 | 敷尔佳小程序签到 | `fej` | `wx7ff0b3a99cb13b43` | `https://h5.youzan.com` |
| 86 | 飞鹤微信小程序签到 | `feihe` | `wx4205ec55b793245e` | `https://www.feihevip.com` |
| 85 | 发发藏宝洞小程序签到 | `fafa` | `wxd15ddc3916302f35` | `https://smp-api.iyouke.com/dtapi` |
| 84 | 得物种树签到 | `dw` | `wx3c12cdd0ae8b1a7b` | `https://app.dewu.com` |
| 83 | DT生活签到 | `dtsh` | `wx51a2021dd921f747` | `https://ebeikeapi.ebeck.cn` |
| 82 | 都市甜心签到 | `dstx` | `wx46abbbcfa7cf571a` | `走 wxapp 框架（wx_server_url 中转，无需业务域名）` |
| 81 | 袋鼠妈妈会员商城签到 | `dsmmhy` | `wxb27b46293d405a20` | `https://uic.youzan.com` |
| 80 | 东风日产签到 | `dfrc` | `wxe3fd49854884240e` | `https://wxapi.dongfeng-nissan.com.cn` |
| 79 | 巅峰美缝师签到 | `dfmfs` | `wx444ddc3d46767f9d` | `https://api.dfmeifeng.com` |
| 78 | 铛铛一下签到 | `ddyx` | `wxe378d2d7636c180e` | `https://vues.dd1x.cn` |
| 77 | 大参林小程序签到 | `dasenlin` | `wx16ed9a8bbb188228` | `https://crmweixin.dslbuy.com` |
| 76 | colorful七彩虹 | `colorful` | `wx49018277e65fc3e1` | `https://interface.skycolorful.com` |
| 75 | 臭宝乐园 | `choubaoleyuan` | `wx2206cca563f6f937` | `https://cb-bags-slb.weinian.com.cn` |
| 74 | CASETiFY 签到 | `casetify` | `wxd0c71d6bf928a416` | `https://mini-app-api.casetify.cn/api/v4` |
| 73 | 金巴厘杯中空间签到 | `campari` | `wx059d0e2508ab7045` | `https://camparicrm.81680.cn` |
| 72 | 骆驼CAMEL签到 | `camel` | `wxa82836302320ca29` | `https://h5.youzan.com` |
| 71 | 比亚迪海洋签到 | `bydhy` | `wxf62054ec313d6f53` | `https://mina.bydoceanauto.com` |
| 70 | 倍轻松签到 | `bqs` | `wx61457400e4212cec` | `https://breoplus.breo.cn` |
| 69 | 宝妈上班 | `bmsb` | `-` | `https://api.next.bspapp.com/client` |
| 68 | BLUE DASH 布鲁大师签到 | `bluedash` | `wx73555499305578f8` | `https://wxsc.blue-dash.com/prod-api` |
| 67 | 北京环球签到 | `bjhqbwz` | `wx21f6790118783b83` | `https://bmp.app.universalbeijingresort.com` |
| 66 | 白马智选 | `baimazhixuan` | `wx51f8cb2a7578f42f` | `https://min.51afa.com` |
| 65 | Babycare官方旗舰店 | `babycare` | `wxab5642d7bced2dcc` | `https://api.bckid.com.cn` |
| 64 | 爱康会员签到 | `ardywj` | `wx342d760f674b013b` | `https://api.ikbang.cn/v2` |
| 63 | 安吉尔会员 | `ajier` | `wxc4a1f99a6c90c1a4` | `https://userone.angelgroup.com.cn` |
| 62 | 爱玛会员俱乐部 | `aima` | `-` | `https://scrm.aimatech.com` |
| 61 | 爱果乐之家微信小程序签到 | `aiguoyue` | `wxa1086b8081476f46` | `https://h5.youzan.com` |
| 60 | 爱裹旧衣回收 | `aiguo` | `wx4ff260333d3c5ddd` | `https://alipay.haliaeetus.cn` |
| 59 | BREO | `BREO` | `wx61457400e4212cec` | `http://mx.qrurl.net` |

> 提示：上表变量名是从脚本文件名推断的通用规律。**准确变量名以每个脚本头部注释"变量名称："为准**
> （例如植白说 `zbs.js` 头部写明"变量名称：zbs"）。抓包前请先 `docker exec qinglong head -20 <脚本路径>` 核对。

---

## 四、独立脚本逐个抓包指引（102 个）

下面按"已有明确抓包说明"→"需浏览器/账号密码"→"其他"分组。每组内每个任务给出：
**App/小程序/网站名称 → 进入后的操作 → 检索域名 → 收集的字段 → 变量名**。

### 4.1 脚本头部自带明确抓包说明（优先参考）

| cron ID | 任务 | 名称/入口 | 操作 | 检索域名 | 收集字段 | 变量 |
|---:|---|---|---|---|---|---|
| 439 | 网上国网签到 | 网上国网签到 | 打开 App→我的/签到页 | `1.1.1.1, github.com` | 见上列域名 |
| 438 | 携程签到 | 携程签到 | 打开对应小程序→完成授权→进会员页 | `m.ctrip.com, raw.githubusercontent.com` | CTRIP_BODY,CTRIP_HEADER |
| 437 | 网易新闻签到 | 网易新闻签到 | 打开 App→我的/签到页 | `raw.githubusercontent.com` | 见上列域名 |
| 436 | 途虎养车签到 | 途虎养车签到 | 打开对应小程序→完成授权→进会员页 | `raw.githubusercontent.com` | TUHU_TOKEN,TUHU_XSTK |
| 435 | 喜马拉雅极速版签到 | 喜马拉雅极速版签到 | 打开 App→我的/签到页 | `github.com` | SCKEY,TG_BOT_TOKEN,TG_USER_ID,XMLY_SPEED_COOKIE |
| 426 | ZaiZaiCat凭证转换器(Loon→token.json) | ZaiZaiCat凭证转换器(Loon→token.json) | 打开 App→我的/签到页 | `account.wps.cn, bbs.kanxue.com, personal-act.wps.cn` | 见上列域名 |
| 377 | zippo | zippo | 抓 servicewechat.com | `servicewechat.com` | zippo |
| 374 | 活力伊利（签到+抽奖） | 活力伊利（签到+抽奖） | 打开对应小程序→完成授权→进会员页 | `msmarket.msx.digitalyili.com` | QL_DIR |
| 371 | 中国联通（签到） | 中国联通（签到） | 打开 App→我的/签到页 | `loginhl.10010.com` | QYWX_AM,UNICOM_CK,unicom_device_os,unicom_device_seed |
| 369 | 中国联通（自动登录） | 中国联通（自动登录） | 打开 App→我的/签到页 | `mirrors.aliyun.com` | ANTICAP_PASS,ANTICAP_URL,ANTICAP_USER,CHROME_PATH |
| 365 | 顺丰速运+ | 顺丰速运+ | 打开对应小程序→完成授权→进会员页 | `mcs-mimp-web.sf-express.com, servicewechat.com` | DD_BOT_SECRET,DD_BOT_TOKEN,PUSH_PLUS_TOKEN,QYWX_AM |
| 359 | OPPO 商城（签到） | OPPO 商城（签到） | 打开 App→我的/签到页 | `（需手动抓包，参考脚本头注释）` | QL_DIR |
| 356 | 欧普照明 | 欧普照明 | 打开 App→我的/签到页 | `kfscrm.opple.com, servicewechat.com` | 见上列域名 |
| 351 | 绿地尊享会（签到） | 绿地尊享会（签到） | 打开对应小程序→完成授权→进会员页 | `IP` | LD_CACHE_DIR |
| 337 | 快手极速版（主站金币） | 快手极速版（主站金币） | 抓 encourage.kuaishou.com, nebula.kuaishou.com | `127.0.0.1, encourage.kuaishou.com` | 见上列域名 |
| 331 | vx海天美味馆 | vx海天美味馆 | 打开对应小程序→完成授权→进会员页 | `cmallapi.haday.cn, servicewechat.com` | htmwg,zippoCookie |
| 330 | vx好奇车生活 | vx好奇车生活 | 打开对应小程序→完成授权→进会员页 | `channel.cheryfs.cn` | hqcsh,zippoCookie |
| 323 | 南方航空签到 | 南方航空签到 | 打开对应小程序→完成授权→进会员页 | `servicewechat.com, wxapi.csair.com` | QL_DIR |
| 322 | 中国联通 | 中国联通 | 打开 App→我的/签到页 | `...` | UNICOM_ATTEMPT_COUNT,UNICOM_CLOUD_LOTTERY_ACTIVITY_ID,UNICOM_CLOUD_UPLOAD_FILE,UNICOM_CLOUD_UPLOAD_FILENAME |
| 317 | 美团 | 美团 | 需手动抓包（参考脚本头注释） | `（需手动抓包，参考脚本头注释）` | 见上列域名 |
| 279 | Fa米家签到 | Fa米家签到 | 抓 club.fnnas.com | `club.fnnas.com` | 见上列域名 |
| 56 | 硬声 | 硬声 | 打开 App→我的/签到页 | `yingsheng.elecfans.com, ysapi.elecfans.com` | 见上列域名 |
| 54 | 中国移动云盘 | 中国移动云盘 | 打开 App→我的/签到页 | `github.com` | 见上列域名 |
| 53 | 心喜小程序 | 心喜小程序 | 打开对应小程序→完成授权→进会员页 | `api.xinc818.com` | 见上列域名 |
| 52 | 蔚来签到 | 蔚来签到 | 打开 App→我的/签到页 | `www.nio.cn` | 见上列域名 |
| 51 | 塔斯汀小程序签到 | 塔斯汀小程序签到 | 打开对应小程序→完成授权→进会员页 | `sss-web.tastientech.com` | 见上列域名 |
| 46 | 摩托范 | 摩托范 | 打开 App→我的/签到页 | `api.58moto.com, jsapi.58moto.com` | 见上列域名 |
| 45 | 立乐家会员俱乐部 | 立乐家会员俱乐部 | 打开 App→我的/签到页 | `clubwx.hm.liby.com.cn` | 见上列域名 |
| 44 | lenovo联想 | lenovo联想 | 打开 App→我的/签到页 | `mmembership.lenovo.com.cn` | 见上列域名 |
| 42 | 荷叶健康小程序 | 荷叶健康小程序 | 打开对应小程序→完成授权→进会员页 | `tuan.api.ybm100.com, www.heyejk.com` | HYJK_BROWSE_SECONDS,HYJK_BROWSE_WAIT_PADDING,HYJK_CHANNEL_CODE,HYJK_HTTP_TIMEOUT |
| 41 | 活力伊利小程序 | 活力伊利小程序 | 打开对应小程序→完成授权→进会员页 | `msmarket.msx.digitalyili.com` | 见上列域名 |
| 40 | 海底捞 | 海底捞 | 打开对应小程序→完成授权→进会员页 | `superapp-public.kiwa-tech.com` | 见上列域名 |
| 38 | 得物0元抽 | 得物0元抽 | 打开 App→我的/签到页 | `app.dewu.com` | 见上列域名 |
| 35 | 中国联通 | 中国联通 | 打开 App→我的/签到页 | `...` | UNICOM_ATTEMPT_COUNT,UNICOM_CLOUD_LOTTERY_ACTIVITY_ID,UNICOM_CLOUD_UPLOAD_FILE,UNICOM_CLOUD_UPLOAD_FILENAME |
| 32 | WorkBuddy每日自动签到 | WorkBuddy每日自动签到 | 打开对应小程序→完成授权→进会员页 | `api.day.app, gh-proxy.org` | BARK_URL,DINGTALK_SECRET,DINGTALK_WEBHOOK,PUSHPLUS_TOKEN |
| 31 | 奇瑞汽车 | 奇瑞汽车 | 打开 App→我的/签到页 | `logintools.smallfawn.top` | 见上列域名 |
| 30 | Trae每日自动签到 | Trae每日自动签到 | 抓 gh-proxy.org | `gh-proxy.org` | APPDATA,PLUSHPLUS_TOKEN,PLUSPLUS_TOKEN,PUSHPLUS_TOKEN |
| 29 | 长虹智慧家居每日签到 | 长虹智慧家居每日签到 | 打开对应小程序→完成授权→进会员页 | `hongke.changhong.com` | 见上列域名 |
| 26 | MiniMax Agent网页版每日签到 | MiniMax Agent网页版每日签到 | 抓 agent.minimax.cn, agent.minimaxi.com, gh-proxy.org | `agent.minimax.cn, agent.minimaxi.com` | MINIMAX_DEBUG,MINIMAX_DRY_RUN,MINIMAX_NOTIFY |
| 358 | OPPO 商城（登录核心） | OPPO 商城（登录核心） | 需手动抓包（参考脚本头注释） | `（需手动抓包，参考脚本头注释）` | OPPO_BROWSER_PROFILE,OPPO_CHROME,OPPO_DEBUG_PORT,OPPO_HEADLESS |
| 328 | 龙湖天街（取 Token 工具） | 龙湖天街（取 Token 工具） | 打开对应小程序→完成授权→进会员页 | `127.0.0.1, gw2c-hw-open.longfor.com` | QL_PASS,QL_URL,QL_USER |

#### 4.1 补充：脚本头部的原文抓包说明（域名 + 字段，逐条摘录）

**网上国网签到（cron 439, 变量 见下）**
- `抓取:无需抓包,在 Loon 插件设置或 BoxJS 填写网上国网手机号和密码(首次登录按提示填短信验证码)`
- `// 签到明细:签到时把要弹的通知原文存进 sgcc_detail(一次运行弹多条就拼在一起),签到战报点开时显示;抓 Cookie 时不存;再跑只得到「今日已签」时战报仍显示上次的明细`
- `const KEY_SESS = "sgcc_session";      // 登录凭证 {user,token,userId,province,exp}`
- `// ----- 设备与请求头(按 Android App 3.2.3)-----`
- `const life = Number(biz.tokenExpireTime) || 1296000;`
- `const signin = (sess) => call(P_SIGN, { sourceAddr: "0101-1015", timestamp: Date.now(), activityCode: "ACT20201212" }, { sess });`

**携程签到（cron 438, 变量 CTRIP_BODY,CTRIP_HEADER）**
- `Loon抓包方法(原版cookie重写可用):`
- `抓包: 微信打开"携程"小程序->我的->签到, 触发 https://m.ctrip.com/restapi/soa2/16575/signin 请求即抓到（2026-12-16 已放宽：路径匹配 /restapi/soa2* 且含 signin/checkin，请求头全量保留去掉 hop-by-hop，body 需可 JSON.parse）`
- `CTRIP_BODY    signin请求完整body(JSON字符串)`
- `CTRIP_HEADER  signin请求完整headers(JSON字符串)`
- `const options = { url: 'https://m.ctrip.com/restapi/soa2/16575/signin', headers: JSON.parse(headerVal), body: JSON.parse(bodyVal) }`

**网易新闻签到（cron 437, 变量 见下）**
- `Loon抓包方法(配合neteasenews.cookie.js重写):`
- `抓包: 打开网易新闻App->我的->签到, 触发commit请求即抓到header+body`
- `NETEASE_NEWS_COOKIE  抓包请求完整headers(JSON字符串, cookie.js通知里可复制)`
- `NETEASE_NEWS_BODY    抓包请求body(commit的表单体)`

**途虎养车签到（cron 436, 变量 TUHU_TOKEN,TUHU_XSTK）**
- `脚本说明：添加重写进入途虎养车小程序【会员/积分】页面即可获取 Token + x-s-tk，支持多账号，兼容 Loon / Surge / Quantumult X / Stash / Node.js。`
- `https:\/\/api\.tuhu\.cn\/User\/GetMemberSignInInfoAsync url script-request-header https://raw.githubusercontent.com/W925666/tuhu/main/tuhu.js`
- `// 抓包时命中的请求（用于识别哪些请求要抓）`
- `// ===== 通用请求头 =====`

**喜马拉雅极速版签到（cron 435, 变量 SCKEY,TG_BOT_TOKEN,TG_USER_ID）**
- `TG_BOT_TOKEN = ''           # telegram bot token 自行申请`
- `非iOS设备的需要的自行修改,自己抓包 与cookie形式类似`
- `assert dict_cookie["1&_token"].split("&")[0]`

**ZaiZaiCat凭证转换器(Loon→token.json)（cron 426, 变量 见下）**
- `zz_env_to_tokenjson.py — ZaiZaiCat 环境变量 → config/token.json 转换器`
- `背景：ZaiZaiCat 仓库 14 个节点的脚本全部从 config/token.json 读凭证（不走环境变量）。`
- `本脚本把 Loon 抓包推送的 ZZ_* 环境变量合并进 config/token.json，`
- `ZZ_SHYP_TOKEN     token（上海杨浦，每行一个）`
- `ZZ_KANXUE_CK      看雪完整 Cookie（含 vx=...），csrf_token 自动回源 bbs.kanxue.com 提取`
- `ZZ_HRT_TOKEN      华润通 token（cloud/mid.huaruntong.cn 抓的 Authorization）`

**zippo（cron 377, 变量 zippo）**
- `抓域名wx-center.zippo.com.cn/下 请求authorization`
- `export zippo=    多账号换行或者&`

**活力伊利（签到+抽奖）（cron 374, 变量 QL_DIR）**
- `必需：yili_ck        access-token（抓包一次，数小时～数天有效，过期重抓）`
- `多账号换行或 & 分隔，支持「备注#token」`
- `1. 鉴权只有一个头 access-token，没有 sign / nonce / 时间戳签名，`
- `point/info 都不变（写操作依赖云托管注入的 openid/unionid）。`
- `5. 抽奖走 GET luckDraw，官方前端会先取网易易盾 token；`
- `const maskToken = (t) => { const s = String(t || ''); return s.length <= 10 ? (s ? s.slice(0, 2) + '****' : '(空)') : s.slice(0, 6) + '****' + s.slice(-4); };`

**中国联通（签到）（cron 371, 变量 QYWX_AM,UNICOM_CK,unicom_device_os）**
- `脚本文件：unicom_signin.js`
- `cron "45 8 * * *" unicom_signin.js`
- `版    本：v1.3（新增：推送排版紧凑化；token 失效自动密码登录续期）`
- `iOS 抓包（10973 条）→ 筛出 act.10010.com / activity.10010.com 两组签到接口`
- `→ 把抓包 Cookie 拆成 43 个逐个二分，测出「只靠 ecs_token 一个就够」`
- `→ 再用 ecs_token 单独跑通签到、任务、月签、余额、积分五条链路，逐条对账。`

**中国联通（自动登录）（cron 369, 变量 ANTICAP_PASS,ANTICAP_URL,ANTICAP_USER）**
- `中国联通 App 账号密码全自动登录 —— 过腾讯点选验证码，拿 ecs_token`
- `4. 抓取提示条(img_index=0) + 背景图(img_index=1)`
- `8. POST validateTencentCaptcha（**明文 JSON，encrypt-key/scene-key 为空**）→ resultToken`
- `9. POST login.htm（带 resultToken）→ code=0 + ecs_token`

**顺丰速运+（cron 365, 变量 DD_BOT_SECRET,DD_BOT_TOKEN,PUSH_PLUS_TOKEN）**
- `顺丰速运+ 青龙一键脚本 · v3（抓包实证版）`
- `也接受直接贴 Cookie 串（含 sessionId/_login_mobile_）。`
- `sfhost    可选。UCM 域名，默认 https://ucmp.sf-express.com`
- `// ---- A 引擎：UCM（真实值，来自小程序 config/sign.js 解密 + 抓包验证）----`

**OPPO 商城（签到）（cron 359, 变量 QL_DIR）**
- `没有 constToken / timeStamp / sentry-trace 之类的前端签名校验。`
- `实测「Cookie 里只留一个 TOKENSID」就能把整套流程跑通 —— 也就是说，`
- `Cookie 全是埋点用的，抓包时看着吓人，脚本一个都不用带。`
- `（抽奖还要 creditsDeductActionId）。它不是每次变化的一次性 token，`
- `六、账号密码登录：已从本脚本移除（只保留 Cookie 登录）`
- `抓包里看到的是 base64，解开是定长二进制，不是明文 JSON：`

**欧普照明（cron 356, 变量 见下）**
- `FALLBACK_CASE_ID = 1000883       # 抓包时的案例 (欧普家游记 VOL.79)`

**绿地尊享会（签到）（cron 351, 变量 LD_CACHE_DIR）**
- `脚本文件：lvdi_zunxiang_signin.js`
- `cron "10 8 * * *" lvdi_zunxiang_signin.js`
- `const ENV_CK = 'ld_ck';              // 手动塞 memberToken（可选，一行一个）`
- `const ENV_OPENID = 'ld_openid';      // 指定 openid（一般不用填）`
- `// ── 站点常量（全部来自抓包，别乱改）────────────────────────────────────────`
- `// 二、终端输出（和 youzan_signin.js 保持同一套风格）`

**快手极速版（主站金币）（cron 337, 变量 见下）**
- `const ENV_CK = 'ks_ck';                 // 必需：Cookie 整串，多账号换行`
- `/** 任务中心来源标识，抓包里就是这几个 */`
- `/** 参与签名的 Cookie 字段白名单（其余一律不进签名串） */`
- `/** 默认 UA：照抄抓包里 ksNebula 的 WebView UA，别改 */`
- `//        sig3 = $encode( 排序拼接(sigCatVer + Cookie白名单 + query) + JSON.stringify(body) )`

**vx海天美味馆（cron 331, 变量 htmwg,zippoCookie）**
- `抓域名cmallapi.haday.cn下 Authorization&uuid`
- `export htmwg= Authorization&uuid 多账号换行或者#分隔`
- `const env_name = 'htmwg' //环境变量名字`
- `const env = process.env[env_name] || '' //或 process.env.zippoCookie, node读取变量方法. 后面的 || 表示如果前面结果为false或者空字符串或者null或者undifined, 就取后面的值`
- `//let sectoken = ck_info[4]`
- `//sectoken,`

**vx好奇车生活（cron 330, 变量 hqcsh,zippoCookie）**
- `抓域名https://channel.cheryfs.cn/下 accountId`
- `export hqcsh= accountId 多账号换行或者#分隔`
- `const env_name = 'hqcsh' //环境变量名字`
- `const env = process.env[env_name] || '' //或 process.env.zippoCookie, node读取变量方法. 后面的 || 表示如果前面结果为false或者空字符串或者null或者undifined, 就取后面的值`

**南方航空签到（cron 323, 变量 QL_DIR）**
- `脚本文件：csair_signin.js`
- `cron "22 8 * * *" csair_signin.js`
- `抓包样本：2026-11-01 432 条请求（Windows 微信 4.x 小程序 wx729238547ac7a14c v472）`
- `命令行：task csair_signin.js probe`
- `// 二、常量（全部来自抓包 / H5 包，原样照抄）`

**中国联通（cron 322, 变量 UNICOM_ATTEMPT_COUNT,UNICOM_CLOUD_LOTTERY_ACTIVITY_ID,UNICOM_CLOUD_UPLOAD_FILE）**
- `- 权益超市：恢复浇花签名并对齐 H5 请求头。`
- `1. 账号变量 (chinaUnicomCookie):`
- `a. 填账号密码 (自动获取Token - 推荐):`
- `export chinaUnicomCookie="18600000000#123456"`
- `b. 填Token#AppId (免密模式 - 推荐):`
- `export chinaUnicomCookie="a3e4c1ff2xxxxxxxxx#912d30xxxxxx"`

**美团（cron 317, 变量 见下）**
- `不想运行每日赚钱的, 设置变量 meituanMrzqTask 为 false: export meituanMrzqTask="false"`
- `不想运行抽月符的, 设置变量 meituanCyfTask 为 false: export meituanCyfTask="false"`
- `自行捉包把meituan.com里面的token(一般在请求头里)填到变量 meituanCookie 中, 多账号换行或&或@隔开`
- `export meituanCookie="AgGZIgsYHyxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx#UUID(如需运行小团币)"`

**Fa米家签到（cron 279, 变量 见下）**
- `匹配签到按钮，抓取sign参数`

**硬声（cron 56, 变量 见下）**
- `账号#密码 或者 请求头authorization#userid`

**中国移动云盘（cron 54, 变量 见下）**
- `变量名ydyp_ck`
- `变量值 [注意事项: 简易方法，开抓包进App，搜refresh，找到authTokenRefresh.do ，请求头中的Authorization，响应体<token> xxx</token> 中xxx值（新版加密抓这个）]`

**心喜小程序（cron 53, 变量 见下）**
- `抓api.xinc818.com 请求头的sso 多账户&或换行`
- `变量名 xinxi`

**蔚来签到（cron 52, 变量 见下）**
- `变量名 weilai`
- `APP抓请求头app.nio.com 请求头里面的authorization 去掉Bearer后面部分就是变量值，`
- `或者抓网页版https://www.nio.cn/ 右上角登录后请求头里面的authorization  去掉Bearer后面部分就是变量值，`

**塔斯汀小程序签到（cron 51, 变量 见下）**
- `抓包小程序塔斯汀，获取https://sss-web.tastientech.com/api 请求头的user-token参数，填入环境变量，格式如下：`
- `变量名：tasiting`

**摩托范（cron 46, 变量 见下）**
- `变量名 ：mtf`
- `抓域名 api.58moto.com（header token + form body uid=）或 jsapi.58moto.com（form body token=&uid=）下请求中 token和uid 的值填入变量 用#连接  多账户&或换行`
- `2026-12-16：uid 改为 form body(uid=)/URL/请求头/响应体多路提取，旧逻辑在「header token + body uid=」形态下 uid 取空成 token#；jsapi.58moto.com 已纳入抓取与 MitM`
- `2026-12-16：抓包已按 uid 判重（同账号换 token 只覆盖原行），TO_BE_FILLED 占位符会被过滤`
- `//做任务需要wtoken逆向 不想写`

**立乐家会员俱乐部（cron 45, 变量 见下）**
- `变量名 lljtoken 填写的是`
- `域名https://clubwx.hm.liby.com.cn/miniprogram  请求头 unionid # x-wxb9f68ca2da513bb2-token`

**lenovo联想（cron 44, 变量 见下）**
- `登录APP或者网页获取请求头的accesstoken参数`
- `变量名: lenovo`

**荷叶健康小程序（cron 42, 变量 HYJK_BROWSE_SECONDS,HYJK_BROWSE_WAIT_PADDING,HYJK_CHANNEL_CODE）**
- `抓tuan.api.ybm100.com/miniapp中请求头的token 多账户&或换行`

**活力伊利小程序（cron 41, 变量 见下）**
- `变量名 hlyl`
- `抓取 https://msmarket.msx.digitalyili.com/请求头access-token 多账户&或换行`

**海底捞（cron 40, 变量 见下）**
- `如果微信小程序抓包的写变量值前面加上wx#`
- `https://superapp-public.kiwa-tech.com/api/gateway/login/center/login/wechatLogin 接口的请求参数openId#uid`
- `如果是APP抓包的写变量值前面加上app#`
- `抓包https://superapp-public.kiwa-tech.com/api/gateway/login/center/login/wechatLogin 接口的请求参数token`

**得物0元抽（cron 38, 变量 见下）**
- `得物0元抽 抓https://app.dewu.com/api 请求头的x-auth-token 去掉Bearer 多账户&或换行`

**中国联通（cron 35, 变量 UNICOM_ATTEMPT_COUNT,UNICOM_CLOUD_LOTTERY_ACTIVITY_ID,UNICOM_CLOUD_UPLOAD_FILE）**
- `- 权益超市：恢复浇花签名并对齐 H5 请求头。`
- `1. 账号变量 (chinaUnicomCookie):`
- `a. 填账号密码 (自动获取Token - 推荐):`
- `export chinaUnicomCookie="18600000000#123456"`
- `b. 填Token#AppId (免密模式 - 推荐):`
- `export chinaUnicomCookie="a3e4c1ff2xxxxxxxxx#912d30xxxxxx"`

**WorkBuddy每日自动签到（cron 32, 变量 BARK_URL,DINGTALK_SECRET,DINGTALK_WEBHOOK）**
- `一个脚本搞定 WorkBuddy 全部自动化：Token 自动续期、积分/用量查询、`
- `🔐 Token 永续     只配一个刷新令牌变量，脚本自动续期（90 天滚动，永不过期）`
- `青龙环境会自动读面板 token，直接用面板里配好的通知渠道`
- `python workbuddy_daily.py --refresh     仅刷新所有账号 Token`
- `sctp 开头的是「方糖」专属通道，脚本会自动走对应域名`

**奇瑞汽车（cron 31, 变量 见下）**
- `APP 抓包的登录接口uaa2c.chery.cn 里面的返回的access_token就是环境变量需要的token，多个账号换行或者&`

**Trae每日自动签到（cron 30, 变量 APPDATA,PLUSHPLUS_TOKEN,PLUSPLUS_TOKEN）**
- `一个零依赖的 Trae 积分签到脚本：缓存 token、自动续期、多账号轮签、`
- `• Token 缓存 复用未过期的 accessToken，失效才用 refreshToken 续期`
- `• 链式续期   refreshToken 会轮换，脚本自动回写最新值，长期不失效`
- `• 自动解密   直接读 Trae 客户端 storage.json，免抓包免手抄 token`
- `• 续期带设备证明（纯标准库 ECDSA P-256 签名）：新版 ExchangeToken 缺了会报 20405`
- `TRAE_REFRESH_TOKEN       第 1 个账号的 refreshToken（兼容旧部署，accessToken 自动换取）`

**长虹智慧家居每日签到（cron 29, 变量 见下）**
- `环境变量 chmlck 取url请求头中的token，`
- `变量格式 token#备注，多账号换行`

**MiniMax Agent网页版每日签到（cron 26, 变量 MINIMAX_DEBUG,MINIMAX_DRY_RUN,MINIMAX_NOTIFY）**
- `MINIMAX_SIGNIN_URL   完整签到领取 URL。访问 https://agent.minimax.cn 并登录，打开浏览器 F12，然后点击左下角的 签到 按钮，从 network 请求中过滤 /minimax-cloud/v1/signin/clami 的请求 URL`
- `MINIMAX_WEB_COOKIE    同一网页登录会话的完整 Cookie；接口要求时填写。`
- `const CLAIM_PATH = '/minimax-cloud/api/v1/signin/claim';`
- `const parts = String(token || '').split('.');`
- `const payload = decodeJwtPayload(token);`
- `const token = String(url.searchParams.get('token') || '').trim();`

**OPPO 商城（登录核心）（cron 358, 变量 OPPO_BROWSER_PROFILE,OPPO_CHROME,OPPO_DEBUG_PORT）**
- `UC 账号中心的 /identity/v1/authn/check 要请求头 x-euler-const ——`
- `那是网易易盾的静默风控 token，由页面 SDK 实时生成，纯 HTTP 合成不出来。`

**龙湖天街（取 Token 工具）（cron 328, 变量 QL_PASS,QL_URL,QL_USER）**
- `grab_longhu_token.js —— 从 HAR / cURL 里抠出龙湖 token，校验后落盘（可选写青龙）`
- `容器里没有浏览器就跑不了。所以 token 只能抓一次包拿，之后再靠脚本`
- `每天续期（这脚本配套的主脚本 longhu_signin.js 就是干这个的）。`
- `手工复制 token 容易粘错、粘漏（请求头里有三个地方都可能带 token），`
- `所以这里做成一条命令：读 HAR → 抠 token → 逐个校验 → 落本地 → 推青龙。`
- `node grab_longhu_token.js                          # 自动找当前目录/项目里的 .har`

> 上面是脚本作者写在源码头部的一手抓包说明（原文摘录），**域名和字段名以此为准**。
> 完整说明请用 `docker exec qinglong head -60 /ql/data/scripts/<脚本路径>` 查看。

#### 4.1 补充二：已集成进 Loon 插件的 17 个微信小程序域名（2026-12-15 第二批）

以下规则全部来自 `yang7758258_ohhh_QL-Script_main/` 脚本**头部的原文说明**，插件已可直接采集，抓到时自动推送青龙：

| 小程序 | 抓包域名 | 采集字段 | 青龙变量 | 多账号格式 |
|---|---|---|---|---|
| 美的会员 | `mvip.midea.cn` | Cookie 的 `uid`+`sukey`，头 `ucAccessToken` | `wx_midea` | `cookie#ucAccessToken` |
| Zippo芝宝 | `wx-center.zippo.com.cn` | 头 `authorization`（自动剥 Bearer） | `zippo` | `&` 分隔 |
| 雀巢俱乐部 | `crm.nestlechinese.com` | 头 `authorization` | `qchyjlb` | 换行 |
| 毛铺草本荟 | `mpb.jingjiu.com` | 头 `authorization` | `mpcbh` | 换行 |
| 仰韶俱乐部 | `hy.51pt.top` | 头 `authorization` | `yshyjlb` | 换行 |
| 日清体验馆 | `prod-api.nissinfoodium.com.cn` | 头 `token` | `rqtyg` | 换行 |
| 欧普照明 | `kfscrm.opple.com` | 头 `token` | `opple_ck` | `&` 分隔 |
| 叮当快药 | `hapi.ddky.com` / `m.ddky.com` | URL 参数 `loginToken` | `ddky` | 换行 |
| 活力伊利 | `msmarket.msx.digitalyili.com` | 头 `access-token` | `hlyl` | 换行 |
| 爷爷不泡茶 | `webapi.qmai.cn` | 头 `qm-user-token` | `yybpc` | 换行 |
| 顾家家居 | `mc.kukahome.com` | 头 `identityValue` + `openid` + `unionid` | `gjjj` | `identityValue&openid&unionid` |
| 富士instax | `instax.app.xcxd.net.cn` | URL 路径/body 的 `uid` + 头 `Authorization` | `fsinstax` | `uid&Authorization` |
| 健达福利社 | `mole.ferrero.com.cn` | 头 `PROJECT-ID` + `KUMI-TOKEN` | `jdfls` | `PROJECT-ID&KUMI-TOKEN` |
| 海天美味馆 | `cmallapi.haday.cn` / `cmallwap.haday.cn` | 头 `Authorization` + `uuid` | `htmwg` | `Authorization&uuid` |
| 长虹智慧家居 | `hongke.changhong.com` | 头 `token` | `chmlck` | 换行 |
| 鑫禧 | `api.xinc818.com` / `cdn-api.xinc818.com` | 头 `sso` | `xinxi` | 换行 |
| 荷叶健康 | `tuan.api.ybm100.com` / `www.heyejk.com` | 头 `token` | `hyjk` | 换行 |
| 植白说 | `www.kozbs.com` / `kozbs.com` | 头 `X-Dts-Token` | `zbs_token` ⚠️ | 换行 |

> ⚠️ **植白说的特殊之处（务必看）**：`zbs.js` 的变量 `zbs` 存的是 **openid**（走 wx_server 换 code 再登录），
> 而你抓包得到的是**登录成功后的业务 token**（`X-Dts-Token`）。两者**不能混用**——
> 把 token 塞进 `zbs` 会被当成 openid 送 wx_server，账号直接失败。
> 所以插件把它单独存进 `zbs_token`（第 72 条规则，2026-12-15 新增）。
>
> - `zbs` = openid（小程序 openid，来自 wx_server 绑定），用于自动签到
> - `zbs_token` = 业务 token（`X-Dts-Token`），可直接调 `https://www.kozbs.com/demo/wx/*` 接口做排查/手工请求
> - 若两者都有，脚本仍走 `zbs` + wx_server（token 会自动刷新，不依赖抓包）

### ✅ 植白说实测结论：原版 `zbs.js` 跑不起来，改用直连方案

2026-12-15 排查发现，青龙里「植白说小程序」任务连续 4 天（12/12–12/15）日志都**只有一行**：

```
🔔植白说小程序,开始!
```

既没有 `共找到 N 个账号`（`checkEnv` 的输出），也没有 `结束!`（`done()` 的输出）。
对比同期正常任务：`中通快递` 打印 `未配置 ztkd` → 正常收尾；`zippo会员` 打印 `未找到变量 zippo` → 正常收尾。
**缺 `结束!` 说明进程被异常中断**，而且 `zbs` / `wx_server_url` / `wx_auth` 三个依赖在青龙里**一个都没配**。

> 结论：`zbs.js` 是 wx_server 中转型脚本（openid → 换 code → 换 token），中转服务没搭就没有任何输出。
> 好在 `zbs_token` 本身能直接调全部业务接口，**可绕过 wx_server**。

**直连方案**（`zbs_checkin.py`，已部署青龙根目录，任务命令 `task zbs_checkin.py`）：

| 项 | 值 |
|---|---|
| 脚本 | `/ql/data/scripts/zbs_checkin.py`（本地副本 `E:\workbuddy\work\zbs_checkin.py`） |
| 依赖变量 | `zbs_token`（必填）、`ZBS_USER_ID`（可选，默认 653092） |
| 调用链 | `home/signDay?userId=` 查状态 → 未签则 `home/sign` → `user/getUserIntegral` 复核积分 |
| 首次实测 | 2026-12-15 积分 **42 → 43**，签到成功 |
| 巡检日志 | `植白说签到 \| userId=... / 当前积分：43 / 今日已签到，无需重复 / 耗时 1 秒` ✅ |

> 为什么能这样：`X-Dts-Token` 是登录态终态凭证，`userId` 是明文数字ID，两者足以覆盖签到全部接口，
> 不需要 openid 也不需要 wx_server 换 code。**前提是 token 别过期**——插件已挂 `www.kozbs.com` 自动刷新，
> 只要偶尔打开一次小程序，`zbs_token` 就会被覆盖成新值。


> **多字段合并型**（美的/顾家/instax/健达/海天）：脚本内部是 `ck.split('&')` 或 `split('#')` 取第 0/1/2 段，
> 所以青龙变量里必须用**指定的连接符**把多段拼起来（插件 `SPLIT_RULES` 的 `joinSep` 已自动处理）。
>
> **手工拼接示例**（青龙 → 环境变量直接粘贴）：
> - 顾家家居 `gjjj`：`idv_xxx&o1234567...&u1234567...`
> - 富士instax `fsinstax`：`88812345&Bearer eyJhbGci...`
> - 健达 `jdfls`：`proj_88&kumi_abc123`  ← 注意 PB 顺序：**PROJECT-ID 在前，KUMI-TOKEN 在后**（与脚本头部注释相反，以代码实际 `ck_info[0]/[1]` 为准）
> - 海天 `htmwg`：`auth_xxx&uuid_yyy`
> - 美的 `wx_midea`：`uid=123456;sukey=abcdef#AT-token-xx`
>
> **注意**：Keep 奖牌（`api.gotokeep.com`）原本就在插件里（沿用既有 `Keep` 变量），未重复挂载。

### 4.2 无需抓 CK（账号密码 / 浏览器自动化 / 设备绑定）

| cron ID | 任务 | Credential 方式 | 需要填的内容 |
|---:|---|---|---|
| 439 | 网上国网签到 | 账号密码+短信 | 脚本头注释（hostname 见 §3 / §4 表格） / 已有变量 |
| 316 | 网上国网电费查询 | 账号密码 | 脚本头注释（hostname 见 §3 / §4 表格） / 已有变量 |

### 4.3 其余独立任务（需按脚本变量名单独抓）

| cron ID | 任务 | 脚本 | 变量名 | 抓包要点（按脚本推断） |
|---:|---|---|---|---|
| 434 | 嘉立创签到 | `jlc_sign.py` | 见上列域名 | 域名: m.jlc.com, sctapi.ftqq.com |
| 433 | 华住会签到 | `hzh.js` | 见上列域名 | 域名: github.com, hweb-minilogin.huazhu.com |
| 376 | vx爷爷不泡茶 | `yybpc.js` | yybpc | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 375 | vx仰韶会员俱乐部 | `yshyjlb.js` | yshyjlb | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 373 | 小天鹅（鹅仔养成） | `xiaotiane_daily.js` | XTE_MODULES,XTE_PASSWORD,XTE_PHONE,XTE_PUSH | 域名: servicewechat.com |
| 372 | 中国联通（全任务包装器） | `unicom_tasks.py` | UNICOM_CU_SRC,UNICOM_CU_WOREAD,UNICOM_TEST_MODE,chinaUnicomCookie | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 370 | 中国联通（云盘活动） | `unicom_cmf.py` | UNICOM_CMF_SRC,UNICOM_TEST_MODE,UNICOM_TOKEN_CACHE_PATH,chinaUnicomCookie | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 367 | 淘宝闪购（免单+幸运星） | `shangou_daily.js` | 见上列域名 | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 363 | vx日清体验馆 | `rqtyg.js` | rqtyg | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 362 | 雨云（签到） | `rainyun_signin.js` | CHROME_PATH,DISPLAY,PUPPETEER_EXECUTABLE_PATH,RY_CHROME | 域名: api.v2.rainyun.com, app.rainyun.com |
| 360 | 雀巢会员俱乐部 | `qchyjlb.js` | qchyjlb | 域名: t.me |
| 355 | vx麦斯威尔福利社 | `mswefls.js` | mswefls | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 354 | vx毛铺草本荟 | `mpcbh.js` | mpcbh | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 352 | 麦门认证机 | `maimen_signin.js` | MAIMEN_MCP_TOKEN,MAIMEN_MCP_URL,MAIMEN_PUSH,MAIMEN_TOKEN | 域名: mcp.mcd.cn |
| 350 | 龙湖天街（签到） | `longhu_signin.js` | QL_DIR | 域名: gw2c-hw-open.longfor.com |
| 339 | 酷狗概念版（提现巡检） | `kugou_withdraw.js` | KG_ALIGN_MAX_WAIT_MS,KG_ALIGN_POST_MS,KG_ONLY_WITHDRAW | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 338 | 酷狗概念版（任务中心） | `kugou_concept_daily.js` | KG_ONLY_WITHDRAW | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 336 | 快手极速版（看视频） | `ks_ios_watch.js` | 见上列域名 | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 332 | vx健达福利社 | `jdfls.js` | jdfls | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 327 | 顾家家居 | `gjjj.js` | gjjj | 域名: t.me |
| 326 | vx富士instax玩拍由我俱乐部 | `fsinstax.js` | fsinstax | 域名: instax.app.xcxd.net.cn |
| 303 | main.py | `main.py` | 见上列域名 | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 302 | main.py | `main.py` | 见上列域名 | 域名: node.kg.qq.com |
| 285 | V2EX签到 | `main.py` | 见上列域名 | 域名: www.v2ex.com |
| 284 | 有道云笔记签到 | `main.py` | 见上列域名 | 域名: note.youdao.com |
| 283 | 小米运动修改步数 | `main.py` | 见上列域名 | 域名: account.zepp.com, acs.m.taobao.com |
| 282 | 百度百科签到 | `main.py` | 见上列域名 | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 281 | 百度文库签到 | `main.py` | 见上列域名 | 域名: pan.baidu.com |
| 280 | 奥拉星签到 | `main.py` | 见上列域名 | 域名: service.100bt.com, www.100bt.com |
| 278 | 恩山论坛签到 | `main.py` | 见上列域名 | 域名: www.right.com.cn |
| 277 | 什么值得买2 | `main.py` | 见上列域名 | 域名: user-api.smzdm.com |
| 276 | i茅台申购 | `main.py` | 见上列域名 | 域名: itunes.apple.com |
| 275 | AcFun签到 | `main.py` | 见上列域名 | 域名: id.app.acfun.cn, www.acfun.cn |
| 274 | 阿里云盘签到2 | `main.py` | 见上列域名 | 域名: auth.aliyundrive.com, member.aliyundrive.com |
| 273 | 哔哩哔哩签到 | `main.py` | 见上列域名 | 域名: api.bilibili.com, api.live.bilibili.com |
| 272 | 百度贴吧签到 | `main.py` | 见上列域名 | 域名: c.tieba.baidu.com, tieba.baidu.com |
| 271 | 爱奇艺签到 | `main.py` | 见上列域名 | 域名: act.vip.iqiyi.com, serv.vip.iqiyi.com |
| 229 | zhanma.js | `zhanma.js` | zmnlxq | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 206 | 微信小程序 - 美的会员 | `wx_midea.js` | 见上列域名 | 域名: github.com, mvip.midea.cn |
| 200 | wcs.js | `wcs.js` | 见上列域名 | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 192 | smzdm 全民众测能量值任务 | `smzdm_testing.js` | SMZDM_TASK_TESTING | 域名: github.com, test-api.smzdm.com |
| 190 | smzdm 每日任务 | `smzdm_task.js` | 见上列域名 | 域名: github.com, user-api.smzdm.com |
| 188 | smzdm 抽奖 | `smzdm_lottery.js` | 见上列域名 | 域名: github.com, m.smzdm.com |
| 186 | smzdm 签到 | `smzdm_checkin.js` | SMZDM_DEBUG,SMZDM_SK | 域名: github.com, user-api.smzdm.com |
| 55 | 益禾堂 | `yht.js` | 见上列域名 | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 50 | 顺丰速运日常任务 | `sfsy.py` | 见上列域名 | 域名: sm.9999.blue |
| 48 | 统一快乐星球茄皇（五期） | `qiehuang.py` | 见上列域名 | 域名: farmgames.ioutu.cn |
| 43 | 快手极速版 | `ksjsb.js` | 见上列域名 | 打开对应App/小程序→我的→抓登录态Cookie/token |
| 39 | 鸿星尔克签到 | `erke.py` | 见上列域名 | 域名: hope.demogic.com, servicewechat.com |
| 37 | 东方烟草报 | `dfyc.js` | 见上列域名 | 域名: eapp.eastobacco.com |
| 36 | 叮当快药 | `ddsy.js` | 见上列域名 | 域名: hapi.ddky.com, m.ddky.com |
| 34 | 中国移动APP | `chinaMobile.js` | 见上列域名 | 域名: wx.10086.cn |
| 28 | Qoder每日签到 | `ql_qoder_daily.py` | COMPUTERNAME,HOSTNAME,LOCALAPPDATA,QODER_GLOBAL_TOKENS | 域名: gh-proxy.org |
| 25 | 阿里云盘签到 | `aliyunpan.py` | 见上列域名 | 域名: api.aliyundrive.com, auth.aliyundrive.com |
| 24 | 聚宽社区每日签到 | `ql_joinquant_checkin.py` | BROWSER_CDP_LAUNCH_RETRIES,BROWSER_CDP_PORT,BROWSER_CDP_WAIT_SEC,BROWSER_CHROMIUM_ARGS | 域名: localhost |
| 23 | 51代理自动签到 | `51dalili.py` | daili51pass,dali51user | 域名: www.51daili.com |
| 22 | 青龙sendNotify通知修改拦截 | `ql_ModifySendNotify.js` | QL_NOTIFY_ALLOW_WORD,QL_NOTIFY_BAN_WORD,QL_NOTIFY_REPO_WORD,QL_SCRIPTS_DIR | 域名: github.com |
| 364 | 推送模块 | `sendNotify.js` | SKIP_PUSH_TITLE | 域名: 127.0.0.1, chronocat.vercel.app |
| 357 | OPPO 商城（取 CK 面板） | `oppo_ck_panel.js` | OPPO_BROWSER_PROFILE,OPPO_DEBUG_PORT,OPPO_HEADLESS,OPPO_PANEL_PORT | 域名: hd.opposhop.cn, www.opposhop.cn |
| 318 | 酷狗概念版（整点对齐） | `_align.js` | KG_ALIGN_WINDOWS | 打开对应App/小程序→我的→抓登录态Cookie/token |

---

## 五、手动抓包通用流程（适用于以上所有任务）

1. **抓包软件**：iPhone 用 Loon / Stream / Thor；Android 用 HttpCanary / Charles；电脑网页用 Chrome F12。
2. **开启 MitM**：Loon 里把目标域名加入 `[MITM] hostname`，并安装证书（iOS 需在设置里信任）。
3. **触发请求**：登录 App/小程序 → 按上表"操作"列进入对应页面 → 让签到/领取请求发出。
4. **检索域名**：在抓包列表搜索上表"检索域名"列的关键词，找到对应请求。
5. **复制字段**：按"收集字段"列，从请求头（Headers）/请求体（Body）/响应体（Response）复制值。
6. **填入青龙**：青龙面板 → 环境变量 → 新增/编辑对应变量名 → 粘贴值 → 保存 → 手动运行一次任务验证。
7. **多账号**：多数变量用 `&` 或换行分隔多个账号；具体看脚本头部说明。

### SSL Pinning（证书绑定）兜底

若某 App 在抓包软件里**完全看不到请求**，说明它做了证书绑定，MitM 失效。备选方案：
- 改用该 App 的**微信小程序版**（小程序通常不做 Pinning，用微信内置证书）
- 用抓包工具导出流量后手工分析，或找现成的"取 CK 脚本"（本青龙已内置 OPPO/龙湖 等取 CK 工具）
- 改用账号密码登录的脚本（如网上国网、联通），绕开抓 CK

### 插件抓不到东西？先做这三步自助诊断

装了 `loon_ql_cookie.plugin` 却大量抓不到时，按顺序排除，别盲目改规则：

**第 1 步：确认证书真的生效了**

Loon → 设置 → MitM → 确认「MitM 已开启」+「HTTPS 证书已安装」+ iOS 设置里「通用 → 关于本机 → 证书信任设置」已勾选。这一步没做，**所有 HTTPS 请求都不进脚本**，表现为一条通知都收不到。

**第 2 步：开 DEBUG 开关，区分「没进脚本」与「规则没覆盖」**

Loon → 插件 → 参数里新增一条（或直接在持久化里写）：

```
QL_DEBUG = 1
```

然后打开目标 App/小程序随便点几下，看两种结果：

| 现象 | 含义 | 下一步 |
|---|---|---|
| 连通知都没有 | 请求**根本没进脚本** | 回第 1 步查证书；或确认该域名在 `[MITM] hostname` 里 |
| 收到「🔍 未命中规则（请求已进脚本）」 | MitM 正常，**规则正则没覆盖这条 URL** | 看通知里的 URL，把该域名/路径补进 MAP 与 MitM |
| 收到「命中 XXX」但没凭证 | 规则匹配了，但这条请求**没带凭证** | 多半是还没登录，或该页面不发凭证，换个操作路径再试 |

**第 3 步：核对域名是否在 MitM 列表里（最常见的坑）**

Loon 的 `*.smzdm.com` **不匹配** `smzdm.com` 裸域，这是纯字符串后缀匹配，不是 DNS 语义。2026-12-15 审计发现 12 处这种漏洞（`smzdm.com`/`10010.com`/`wo.cn`/`sf-express.com`/`huazhu.com`/`meituan.com`/`meituan.cn`/`4pyun.com`/`kuaishou.com`/`139cm.com`/`taobao.com` 等），已全部补入（MitM 113 → 129）。

自查方法：把你实际要抓的**完整域名**贴进 `[MITM] hostname`，不要只写通配。

### 2026-12-15 已修复的四类结构性问题

插件在同一天做过一次全量审计（`audit_real.js`，用真实 URL 形态逐条验证 72 条规则），修复结果：

| 类别 | 问题 | 条数 | 修法 |
|---|---|---|---|
| D | MitM 漏裸域，请求不进脚本 | 12 | 补 `smzdm.com`、`10010.com`、`sf-express.com` 等裸域 |
| E | 需要 body 但没加 `requires-body=true`，读 `BODY` 恒空 | 7 | 补途虎×2、华住会H5、美的、顾家、健达、塔斯汀 |
| B | 正则写死接口路径，接口改版即永久失效 | 7 | 携程去掉写死的 `16575`、途虎去掉 `/User/GetMemberSignInInfoAsync` 等 |
| C | 域名正则与实际域名不符 | 4 | 名创优品 `api-saas`（连字符）≠ `api.saas`（点）；得物去掉 `/api`；恩山去掉 `/forum` |

修复后 **72/72 条规则均能命中真实 URL**。若你自己加新规则，记住两个原则：

1. **URL 正则只写到域名级，不写接口路径**——路径一改就失效，而且很难察觉；
2. **凡是 pickValue 里读 `BODY` / `RESP_BODY` 的 type，规则必须加 `requires-body=true`**，否则读到的是空串。

### wx_server 中转型脚本（如植白说 zbs.js）为什么抓不到

`zbs.js` 这类脚本的 `zbs` 变量存的是 **openid**，不是 Cookie/Token：

```js
// wcs.js：getCode(openid) → POST {wx_server_url}/wx/code  body:{appid, openid}  header:{auth}
// zbs.js : 拿 code → POST https://www.kozbs.com/demo/wx/auth/login_by_weixin  body:{code,userInfo:{},shareUserId:1}
```

**openid 永远不会出现在任何 HTTP 报文里**——小程序只把一次性的 `code` 发给业务服务器，服务器再拿 code 去微信 `jscode2session` 换 openid，openid 产生在**服务端**。`wx_server` 是你自己部署的私有中转（默认 `http://192.168.31.196:8787`），靠微信开发者工具预先绑定 openid 才能按 openid 换 code。

结论：**这条路 Loon 抓不到，只能自己在 wx_server 扫码绑定**。替代方案是抓登录后的业务 token（如植白说的 `X-Dts-Token`），那才是终点凭证，抓到就能直接调接口——植白说已按此方案落地（第 72 条规则 + `zbs_token` 变量）。

---

### 2026-12-16 P0 批次：8 个任务自动抓不到的排查结论（附触发指引）

先分三类，**很多「抓不到」不是脚本坏了，是那条接口你从来没在 Loon 里触发过**：

| 任务 | cron | 变量 | 当前状态 | 真实原因 | 要去哪里触发一次 |
|---|---:|---|---|---|---|
| 夸克 | 49 | `COOKIE_QUARK` | ✅ 已修并实测通过 | 变量值是**裸 URL**，`quark.py` 按 `;` 拆段再按 `=` 取键，读不到 `url` → kps/sign/vcode 全空 | 夸克 App/网盘 → 进入「奖励/抽奖」页触发 `drive-m.quark.cn/1/clouddrive/act/growth/reward` |
| 摩托范 | 46 | `mtf` | ✅ 已按源码修（等触发） | 旧 `case 'moto'` 只认 `?token=`/`?uid=`，真实请求是 header `token` + body `uid=1296520`（无前导 ? 或 &）→ uid 取空产出 `token#` | 重登「摩托范」App → 我的页（触发 `api.58moto.com/user/center/info/principal`），或签到/抽奖页（`jsapi.58moto.com/coins/turntable/activity/draw`，body 带 `token=&uid=`） |
| 携程 | 438 | `CTRIP_BODY` `CTRIP_HEADER` | ✅ 已按源码修（等触发） | 旧逻辑写死 `/restapi/soa2/16575/signin`，且请求头只留固定白名单 + 强制含 cookie/token/authorization，小程序自定义鉴权头会被整条丢弃 | 微信打开「携程」小程序 → 我的 → 签到，点一下签到按钮（任何 `/restapi/soa2*` 含 signin/checkin 的请求都能抓） |
| PP停车 | 432 | `pp_token` | ✅ 已按源码修（等触发） | 旧逻辑强制 URL/body 里要有 11 位手机号，但 `whoami` 只有 `Authorization: Bearer eyJ…`、`660pp` 只有 `rest_api_token` 头 → 永不命中；且 `pp_token` 的 phone 段只是脚本 `PPark_data.json` 的缓存 key，不校验格式 | PP停车 App 登录后进「我的/车位/缴费」任一请求（`user-api.4pyun.com/rest/2.0/user/whoami` 或 `api.660pp.com/rest/1.6/...`）即可，手机号会从 JWT payload 的 identity/phone/mobile/sub 或 payload 前段自动生成稳定 key |
| 春风摩托 | 442 | `cfmoto_data` | ✅ 核对一致（未改） | 脚本 `getCookie` 读 `$request.headers.cookie` + 响应体 `data{id,nickname,photo}`，按 `userId` find 更新/追加；cron 端 `JSON.parse(userCookie)` 按 JSON 数组解析（`envSplitor=["@"]` 只是非 JSON 时的 fallback） | 春风动力 App → 我的页，触发 `c.cfmoto.com/jv/user/user_info`（http-response，需 Cookie 头 + 响应 `data.id`） |
| 永旺 Aeon | 452 | `aeon_data` | ✅ 核对一致（未改） | 脚本 `GetCookie` 读响应 `data{mobile,token,nickname}`，按 mobile find 更新/追加，写 `aeon_data` JSON 数组，与插件完全一致 | Aeon 永旺小程序 → 会员/签到页，触发 `silentWechatMiniLogin` 响应 |
| 柠季 | 444 | `ningji_data` | ✅ 核对一致（未改） | 脚本读请求头 `x-token`/`campaignid` + 响应 `data.userInfo.cardInfo.cardId`，按 cardId 更新/追加写 JSON 数组；`campaignId` 脚本里硬编码 `1009719221`，抓包的 campaignid 兜底即可 | 柠季小程序 → 顶部轮播图「签到」活动页，触发 `pos.meituan.com/api/v1/crm/frontend/campaign/display` |
| 星星充电 | 448 | `HISENSE_CPS` | ✅ 已按源码修（等触发） | 脚本只支持单账号（`main` 里 `xxcdCookie.split(',')` 取 3 段），旧配置多行会写坏 2 号账号；已固定单槽（换号即覆盖）。`http-request` 已补 `requires-body` | 星星充电小程序 → 积分签到页，触发 `gateway.starcharge.com/apph5/xcxApiV2/wechat/starPoint/sign`（头 `authorization`/`userid`/`x-uid`） |
| 万达智慧商业 | 453 | `wdzhsy_token` | ⛔ 已按要求禁用 | — | — |

**两条硬性要求（2026-12-16）**

1. **夸克的 `COOKIE_QUARK` 写法**：必须是 `url=<整段URL>`（或官方格式 `user=张三; url=https://…&kps=..&sign=..&vcode=..;`）。整段 URL 要同时含 `kps` / `sign` / `vcode` 三个参数，缺一即「❌ 签到异常: 获取成长信息失败」。多账号用换行或 `&&` 分隔。
2. **摩托范 `mtf` 按 uid 判重**：`token#uid` 的多账号用 `&` 拼接，同一账号换 token 只会覆盖原行（不再追加）。
3. **星星充电 `HISENSE_CPS` 只支持单账号**：`xxcd.js` 里 `xxcdCookie.split(',')` 只取 `token[0..2]` 三段，多行数据会把 2 号账号拼成脏 token。插件已固定单槽（后抓的覆盖前面的），脚本本身要新增账号需自行改造。
4. **PP停车 `pp_token` 的 phone 段只是缓存 key**：脚本 `re.split("@|&")` 后按 `#` 拆 `phone` 与 `token`，`phone` 只用于 `PPark_data.json` 文件名内 key 与日志，不校验是否为真实手机号——所以插件从 JWT 里取不到手机号时会生成 `uid_<payload前段>` 也能正常用。
5. **携程 `CTRIP_BODY` 必须能 `JSON.parse`**：抓包脚本会对 body 做 `JSON.parse` 校验，非 JSON 请求体直接跳过不收。

**改完插件怎么生效**：本次指纹已升到 `?v=nomiss14`。手机 Loon 需要**刷新/重装插件**（拿到新版 `?v=nomiss14` 的脚本）后再去对应页面触发一次，Loon 才会缓存到新脚本——不升指纹的话 Loon 会一直用旧缓存。

---

## 六、如何核对某个任务的准确变量名

本文变量名来自脚本静态分析，个别脚本用间接引用（`process.env[env_name]`）可能不准。核对方法：
```bash
# 查看脚本头部的变量说明和抓包指引（最权威）
docker exec qinglong head -60 /ql/data/scripts/<脚本路径>
# 查看脚本读取的所有环境变量
docker exec qinglong grep -oE "process\.env\.[A-Za-z0-9_]+" /ql/data/scripts/<脚本路径> | sort -u
# 查看当前青龙该变量是否有值
#   青龙面板 → 环境变量 → 搜索变量名
```

脚本全路径可从本文各表格的 cron ID 反查：`GET http://10.10.10.60:5700/api/crons?id=<ID>`。

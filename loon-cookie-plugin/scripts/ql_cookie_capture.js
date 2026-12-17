/**
 * Loon 抓包捕获脚本 —— ql_cookie_capture.js
 * 功能：按域名匹配请求，提取 Cookie/Token，存 Loon 持久化，
 *      并（若已配置 ql_url/ql_token）立即推送到青龙环境变量。
 *
 * 存储 key：QLCK_<变量名>，值格式：多账号用 @@ 分隔（同步时转成青龙侧分隔符）
 * 配置读取：$persistentStore.read("ql_url") / $persistentStore.read("ql_token")
 *          由插件头部 #!input 声明的参数写入（Loon 标准机制：参数名即持久化 key）
 */

const MAP = [
  { host: 'authTokenRefresh.do',           domains: ['caiyun.feinno.com', '139cm.com'],        label: '移动云盘',   env: 'ydyp_ck',       sep: '&',  type: 'header', field: 'Authorization', strip: '' },
  { host: 'eapp.eastobacco.com',           domains: ['eapp.eastobacco.com'],                   label: '东方烟草报', env: 'dfycToken',     sep: '&',  type: 'bodyparam', field: 'token', strip: '' },
  { host: 'app.beijing-hyundai.com.cn',    domains: ['bm2-api.bluemembers.com.cn', 'app.beijing-hyundai.com.cn'], label: '北京现代', env: 'BJXD', sep: ',', type: 'authheader', field: '', strip: '' },
  { host: 'drive-m.quark.cn/1/clouddrive/act/growth/reward', domains: ['drive-m.quark.cn'],    label: '夸克网盘',   env: 'COOKIE_QUARK',  sep: '\n', type: 'fullurl', field: '', strip: '', ident: 'dn=([^&]+)' },
  { host: 'app.dewu.com/api',              domains: ['app.dewu.com'],                          label: '得物',       env: 'dwck',          sep: '&',  type: 'header', field: 'x-auth-token', strip: 'Bearer ' },
  // 摩托范：api.58moto.com 请求头 token + form body uid=（登录态）；jsapi.58moto.com 抽奖接口 body 带 token= 与 uid=（同 token 可用）
  { host: 'api.58moto.com',                domains: ['api.58moto.com', 'jsapi.58moto.com'],    label: '摩托范',     env: 'MOTO_TOKEN',    sep: '\n', type: 'moto',   field: '', strip: '' },
  { host: 'app.nio.com',                   domains: ['app.nio.com', 'www.nio.cn'],             label: '蔚来',       env: 'WEILAI_TOKEN',  sep: '\n', type: 'header', field: 'authorization', strip: 'Bearer ' },
  { host: 'uaa2c.chery.cn',                domains: ['uaa2c.chery.cn'],                        label: '奇瑞汽车',   env: 'fmz200_chery_account', sep: '\n', type: 'respjson', field: 'access_token', strip: '' },
  { host: 'bbs.360.cn',                    domains: ['bbs.360.cn'],                            label: '360社区',    env: 'BBS360_COOKIE', sep: '&',  type: 'header', field: 'Cookie', strip: '' },
  { host: 'smzdm.com',                     domains: ['smzdm.com'],                             label: '什么值得买', env: 'SMZDM_COOKIE',  sep: '&',  type: 'cookie_with', need: 'sess', field: 'Cookie', strip: '' },
  { host: 'www.v2ex.com',                  domains: ['www.v2ex.com'],                          label: 'V2EX',       env: 'V2EX_COOKIE',   sep: '&',  type: 'cookie_with', need: 'A2', field: 'Cookie', strip: '' },
  { host: 'www.fnnas.com',                 domains: ['www.fnnas.com'],                         label: '飞牛社区',   env: 'FAMMI_COOKIE',  sep: '&',  type: 'cookie_with', need: 'bbs_sid', field: 'Cookie', strip: '' },
  { host: 'www.right.com.cn/forum',        domains: ['www.right.com.cn'],                      label: '恩山论坛',   env: 'ENSHAN_COOKIE', sep: '&',  type: 'header', field: 'Cookie', strip: '' },
  { host: 'note.youdao.com',               domains: ['note.youdao.com'],                       label: '有道云笔记', env: 'YOUDAO_COOKIE', sep: '&',  type: 'cookie_with', need: 'YNOTE_SESS', field: 'Cookie', strip: '' },
  { host: 'www.iqiyi.com',                 domains: ['www.iqiyi.com'],                         label: '爱奇艺',     env: 'IQIYI_COOKIES', sep: '\n', lsep: '\n', type: 'header', field: 'Cookie', strip: '' },
  // 九号出行：新脚本 nine_bot_checkin.py 读 NINEBOT_ACCOUNTS（每行 `Authorization令牌|device_id`，仅首个竖线分割；不加 Bearer）
  { host: 'cn-cbu-gateway.ninebot.com',    domains: ['cn-cbu-gateway.ninebot.com'],            label: '九号出行',   env: 'NINEBOT_ACCOUNTS', sep: '\n', lsep: '\n', type: 'ninebot', field: '', strip: '' },
  { host: 'game.xiaojukeji.com',           domains: ['game.xiaojukeji.com'],                   label: '滴滴',       env: 'ddgyToken',     sep: '\n', type: 'didi',   field: '', strip: '', rotKey: '^[^&]{12}' },
  // 柠季（小程序）：pos.meituan.com 的 campaign/display 接口 —— 请求头 x-token/campaignid + 响应体 cardId
  // ⚠️ 必须排在「美团」条目之前：美团 domains 含 meituan.com，否则 pos.meituan.com 会被美团条目抢先命中
  { host: 'pos.meituan.com/api/v1/crm/frontend/campaign/display', domains: ['pos.meituan.com'], label: '柠季', env: 'ningji_data', sep: '\n', lsep: '\n', type: 'ningji', field: '', strip: '', jsonMode: 'array', identKey: 'cardId' },
  { host: 'meituan.com',                   domains: ['meituan.com', 'meituan.cn', 'meituan.net'], label: '美团',     env: 'meituanCookie', sep: '\n', type: 'meituan', field: '', strip: '', rotKey: '^.{0,8}' },
  { host: 'wx.10086.cn',                   domains: ['wx.10086.cn'],                           label: '中国移动',   env: 'chinaMobile',   sep: '&',  type: 'cookie_value', need: 'QWHD_SESSION_TOKEN', field: 'Cookie', strip: '' },
  { host: '10010.com',                     domains: ['10010.com', 'wo.cn'],                    label: '中国联通',   env: 'chinaUnicom',   sep: '&',  type: 'header', field: 'Cookie', strip: '' },
  // 顺丰速运：只从 Cookie 里抽登录态三字段 sessionId / _login_mobile_ / _login_user_id_（可选 suuid），
  // 拼成 sfsy.py 直接可用的 `sessionId=xxx; _login_mobile_=xxx; _login_user_id_=xxx`；
  // 同域其它请求里的埋点/风控 Cookie（HWWAFSESID、HWWAFSESTIME、sensorsdata*、sajssdk*、HSESSION…）一律丢弃
  { host: 'mcs-mimp-web.sf-express.com',    domains: ['mcs-mimp-web.sf-express.com'],          label: '顺丰速运',   env: 'sfsyUrl',       sep: '&',  type: 'sfsy',   field: 'Cookie', strip: '', silent: true },
  { host: 'kiwa-tech.com',                 domains: ['superapp-public.kiwa-tech.com'],         label: '海底捞',     env: 'hdl',           sep: '&',  type: 'hdl',     field: '', strip: '' },
  { host: 'huazhu.com',                    domains: ['huazhu.com'],                            label: '华住会',     env: 'huazhu',        sep: '&',  type: 'huazhu',  field: '', strip: '' },
  { host: 'api.gotokeep.com',              domains: ['api.gotokeep.com'],                      label: 'Keep',       env: 'Keep',          sep: '\n', type: 'header', field: 'authorization', strip: 'Bearer ' },
  { host: 'waimai-guide.ele.me',           domains: ['waimai-guide.ele.me', 'apppernf.waimai.ele.me', 'h5api.m.taobao.com'], label: '淘宝闪购', env: 'SHANGOU_CK', sep: '\n', type: 'cookie_with', need: 'unb', field: 'Cookie', strip: '', silent: true },
  { host: 'gateway.kugou.com',             domains: ['gateway.kugou.com'],                     label: '酷狗概念版', env: 'KG_CK',         sep: '&',  type: 'kugou',   field: '', strip: '', silent: true },
  { host: 'api-saas.miniso.com',           domains: ['api-saas.miniso.com', 'api.multibrands.miniso.com'], label: '名创优品', env: 'MINISO_CK', sep: '&', type: 'miniso', field: '', strip: '' },
  { host: 'api.hellobike.com',             domains: ['api.hellobike.com', 'app.hellobike.com'], label: '哈啰',       env: 'HELLOBIKE_CK',  sep: '&',  type: 'hellobike', field: '', strip: '', silent: true },
  // WorkBuddy 刷新接口响应（copilot.tencent.com 的 /v2/plugin/auth/token/refresh）→ 自动带出 手机号:AT:RT
  // ⚠️ 必须排在 CodeBuddy/WorkBuddy 两条之前：MAP.find 取首个命中
  { host: 'token/refresh',                domains: ['copilot.tencent.com'],                   label: 'WorkBuddy续期', env: 'WORKBUDDY_REFRESH_TOKEN', sep: '\n', lsep: '\n', type: 'workbuddyrt', field: '', strip: '', silent: true },
  { host: 'www.codebuddy.cn',              domains: ['codebuddy.cn'],                          label: 'CodeBuddy',  env: 'WORKBUDDY_TOKEN', sep: '\n', type: 'workbuddy', field: '', strip: '', silent: true },
  { host: 'www.workbuddy.cn',              domains: ['workbuddy.cn'],                          label: 'WorkBuddy',  env: 'WORKBUDDY_CN_TOKEN', sep: '\n', type: 'workbuddy', field: '', strip: '', silent: true },
  { host: 'kuaishou.com',                  domains: ['api.kuaishou.com', 'www.kuaishou.com', 'nebula.kuaishou.com'], label: '快手极速版', env: 'ks_ck', sep: '\n', type: 'ksck', field: 'Cookie', strip: '', silent: true },
  { host: '4pyun.com',                     domains: ['user-api.4pyun.com', 'api.660pp.com'],   label: 'PP停车',     env: 'pp_token',      sep: '&',  type: 'pppark',  field: '', strip: '', silent: true },
  // 京东：抓登录态 Cookie 里的 wskey（App 登录/切换账号请求头）→ 写 JD_WSCK（pin=xxx;wskey=yyy; 多账号 & 分隔），
  // 由青龙 cron「wskey转换」(Zy143L_wskey_main/wskey.py) 消费并自动换出 JD_COOKIE（旧 jd_wskey 无人消费，已弃用）
  // domains 覆盖 JD App 实际会带登录 Cookie 的域名；sh.jd.com 只认登录回调路径 /d（整域抓会把其他页面也触发）
  { host: 'api.m.jd.com',                  domains: ['api.m.jd.com', 'me-api.jd.com', 'wq.jd.com', 'home.mi.jd.com', 'im-x.jd.com', 'plogin.m.jd.com', 'un.m.jd.com', 'blackhole.m.jd.com', 'seq.jd.com', 'gia.jd.com', 'gias.jd.com', 'jra.jd.com', 'sso.jd.com', 'sh.jd.com/d'], label: '京东',       env: 'JD_WSCK',      sep: '&', lsep: '\n', type: 'jdwskey', field: '', strip: '', silent: true },
  { host: 'applecare.pinduoduo.com',       domains: ['applecare.pinduoduo.com', 'mobile.yangkeduo.com', 'shop.pinduoduo.com', 'jinbao.pinduoduo.com'], label: '多多果园', env: 'pdd_apple', sep: '\n', type: 'pdd', field: '', strip: '', silent: true },
  // —— ZaiZaiCat token.json 文件型节点（环境变量 ZZ_* 前缀，由青龙转换器落地到 config/token.json）——
  { host: 'ypmedia.cn',                    domains: ['app.ypmedia.cn', 'mall-api.shmedia.tech'], label: '上海杨浦', env: 'ZZ_SHYP_TOKEN', sep: '\n', type: 'header', field: 'token', strip: '', silent: true },
  { host: 'bbs.kanxue.com',                domains: ['bbs.kanxue.com', 'kanxue.com'],          label: '看雪论坛',   env: 'ZZ_KANXUE_CK',  sep: '\n', type: 'cookie_with', need: 'vx', field: 'Cookie', strip: '', silent: true },
  { host: 'huaruntong.cn',                 domains: ['cloud.huaruntong.cn', 'mid.huaruntong.cn'], label: '华润通',  env: 'ZZ_HRT_TOKEN',  sep: '\n', type: 'header', field: 'token', strip: '', silent: true },
  { host: 'hope.demogic.com',              domains: ['hope.demogic.com'],                      label: '鸿星尔克',   env: 'ZZ_ERKE',       sep: '\n', type: 'erke',   field: '', strip: '', silent: true },
  { host: 'wps.cn',                        domains: ['personal-act.wps.cn', 'tiance.wps.cn', 'personal-bus.wps.cn'], label: 'WPS会员', env: 'ZZ_WPS_CK', sep: '\n', type: 'cookie_with', need: 'wps_sid', field: 'Cookie', strip: '' },
  { host: 'trae.cn',                       domains: ['www.trae.cn', 'api.trae.cn'],            label: 'Trae',       env: 'ZZ_TRAE_SID',   sep: '\n', type: 'trae',   field: '', strip: '', silent: true },
  { host: 'github.com',                    domains: ['github.com'],                            label: 'AgentRouter', env: 'ZZ_AGENTROUTER', sep: '\n', type: 'cookie_value', need: 'user_session', field: 'Cookie', strip: '', silent: true },
  { host: 'itsk.com',                      domains: ['api.itsk.com', 'www.itsk.com'],          label: 'iTSK论坛',   env: 'ZZ_ITSK',       sep: '\n', type: 'itsk',   field: '', strip: '', silent: true },
  { host: 'aihoge.com',                    domains: ['m.aihoge.com', 'vapp.tmuyun.com'],       label: '大潮',       env: 'ZZ_DACHAO',     sep: '\n', type: 'header', field: 'token', strip: '', silent: true },
  // —— 2026-12-13 新增：头条极速版 / 书旗小说 / 高德地图 ——
  { host: 'score_task',                    domains: ['snssdk.com', 'toutiaoapi.com'], label: '头条极速版', env: 'jrttjsbHeader', sep: '@', lsep: '\n', type: 'jrtt', field: '', strip: '', silent: true },
  { host: 'shuqireader.com',               domains: ['shuqireader.com', 'api-novel.shuqireader.com', 'render.shuqireader.com', 'h5-novel.shuqireader.com'], label: '书旗小说', env: 'shuqiCookie', sep: '@', lsep: '\n', type: 'shuqi', field: '', strip: '', silent: true },
  // 高德：上游 ampDache.js 从【响应体】content.uid / content.adiu 取值，sessionid 取请求头，插件规则必须是 http-response
  { host: 'amap.com',                      domains: ['m5.amap.com', 'm5-zb.amap.com', 'dache.amap.com'], label: '高德地图', env: 'GD_Val', sep: '\n', lsep: '\n', type: 'amap', field: '', strip: '', silent: true },
  // 喜马拉雅极速版：m.ximalaya.com 请求 Cookie，必须含 1&_token 登录态（xmly_speed.py 读 XMLY_SPEED_COOKIE）
  { host: 'm.ximalaya.com',                domains: ['ximalaya.com', 'ximalaya.cn'], label: '喜马拉雅极速版', env: 'XMLY_SPEED_COOKIE', sep: '\n', type: 'xmly', field: '', strip: '', silent: true },
  // 小豆苗：dm.yeemiao.com 任意请求头 token（xdm 脚本读 XDM_Header）
  { host: 'dm.yeemiao.com',                domains: ['dm.yeemiao.com', 'yeemiao.com'], label: '小豆苗', env: 'XDM_Header', sep: '@', lsep: '\n', type: 'xdm', field: 'token', strip: '', silent: true },
  // —— 2026-12-15 新增：携程 / 途虎 / 网易新闻 / 华住 / 塔斯汀 / 联想 / 南航 / 好奇车生活 ——
  // 携程：新脚本 ctrip.js 读 CTRIP_AUTH（每行一个 auth 串，请求体 head.auth）；抓 m.ctrip.com/restapi/soa2 请求体 head.auth
  { host: 'm.ctrip.com/restapi/soa2',      domains: ['m.ctrip.com'],                            label: '携程',       env: 'CTRIP_AUTH',    sep: '\n', lsep: '\n', type: 'ctrip', field: '', strip: '', silent: true },
  // 途虎：新脚本 tuhu.js 读 TUHU_TOKEN（JSON 数组字符串 ["tok1","tok2"]，脚本自己补 Bearer）；请求全走 cl-gateway.tuhu.cn
  { host: 'cl-gateway.tuhu.cn',            domains: ['api.tuhu.cn', 'cl-gateway.tuhu.cn'],      label: '途虎养车',   env: 'TUHU_TOKEN',    sep: '\n', lsep: '\n', type: 'tuhu',  field: '', strip: '', silent: true },
  // 网易新闻：c.m.163.com/uc/api/sign/v2/commit 抓整段 headers JSON + body，本地 headers##body
  { host: 'c.m.163.com/uc/api/sign',       domains: ['c.m.163.com'],                            label: '网易新闻',   env: 'NETEASE_NEWS',  sep: '\n', type: 'neteasenews', field: '', strip: '', silent: true },
  // 华住会：hweb-minilogin.huazhu.com/bridge/jump 完整 URL（含 redirectUrl token）
  { host: 'hweb-minilogin.huazhu.com',     domains: ['hweb-minilogin.huazhu.com'],              label: '华住会H5',   env: 'hzh_url',       sep: '\n', type: 'hzhurl', field: '', strip: '', silent: true },
  // 塔斯汀：sss-web.tastientech.com/api 请求头 user-token
  { host: 'sss-web.tastientech.com',       domains: ['sss-web.tastientech.com'],                label: '塔斯汀',     env: 'tasiting',      sep: '&',  type: 'header', field: 'user-token', strip: '', silent: true },
  // 联想：mmembership.lenovo.com.cn 请求头 accesstoken
  { host: 'mmembership.lenovo.com.cn',     domains: ['mmembership.lenovo.com.cn'],              label: '联想',       env: 'lenovo',        sep: '&',  type: 'header', field: 'accesstoken', strip: '', silent: true },
  // 南航：wxapi.csair.com Cookie 里的 cs1246643sso
  { host: 'wxapi.csair.com',               domains: ['wxapi.csair.com'],                        label: '南方航空',   env: 'CSAIR_CK',      sep: '\n', type: 'cookie_value', need: 'cs1246643sso', field: 'Cookie', strip: '', silent: true },
  // 好奇车生活：channel.cheryfs.cn body 里 accountId
  { host: 'channel.cheryfs.cn',            domains: ['channel.cheryfs.cn'],                     label: '好奇车生活', env: 'hqcsh',         sep: '#',  type: 'bodyparam', field: 'accountId', strip: '', silent: true },
  // ================= 微信小程序（Mist 系列 ohhh154）=================
  // 这批脚本头部明确写"抓 xx 域名的 yy 字段"，全部可从 MitM 报文直接采集
  // 【美的会员】mvip.midea.cn headers 中的 COOKIE(uid/sukey) + ucAccessToken —— 本地存 cookie##token
  { host: 'mvip.midea.cn',                 domains: ['mvip.midea.cn'],                          label: '美的会员',   env: 'WX_MIDEA',      sep: '\n', type: 'wxmidea',  field: '', strip: '', silent: true },
  // 【芝宝】wx-center.zippo.com.cn/ 请求头 authorization → 新脚本 zippo.py 读 ZIPPO_ACCOUNTS（每行一个完整 Authorization，禁止 #，故不剥 Bearer）
  { host: 'wx-center.zippo.com.cn',        domains: ['wx-center.zippo.com.cn'],                 label: 'Zippo芝宝',   env: 'ZIPPO_ACCOUNTS', sep: '\n', lsep: '\n', type: 'header', field: 'authorization', strip: '', silent: true },
  // 【Keep奖牌】api.gotokeep.com 请求头 Authorization —— 已在文件上方第 35 行有条目（env Keep），此处不重复挂载
  // 【雀巢会员俱乐部】crm.nestlechinese.com 请求头 Authorization
  { host: 'crm.nestlechinese.com',         domains: ['crm.nestlechinese.com'],                  label: '雀巢俱乐部', env: 'qchyjlb',      sep: '\n', type: 'header', field: 'authorization', strip: 'Bearer ', silent: true },
  // 【毛铺草本荟】mpb.jingjiu.com 请求头 authorization
  { host: 'mpb.jingjiu.com',               domains: ['mpb.jingjiu.com'],                        label: '毛铺草本荟', env: 'mpcbh',        sep: '\n', type: 'header', field: 'authorization', strip: 'Bearer ', silent: true },
  // 【仰韶会员俱乐部】hy.51pt.top 请求头 Authorization
  { host: 'hy.51pt.top',                   domains: ['hy.51pt.top'],                            label: '仰韶俱乐部', env: 'yshyjlb',      sep: '\n', type: 'header', field: 'authorization', strip: 'Bearer ', silent: true },
  // 【日清体验馆】prod-api.nissinfoodium.com.cn 请求头 token
  { host: 'prod-api.nissinfoodium.com.cn', domains: ['prod-api.nissinfoodium.com.cn'],          label: '日清体验馆', env: 'rqtyg',        sep: '\n', type: 'header', field: 'token', strip: 'Bearer ', silent: true },
  // 【欧普照明】kfscrm.opple.com 请求头 token
  { host: 'kfscrm.opple.com',              domains: ['kfscrm.opple.com'],                       label: '欧普照明',   env: 'opple_ck',     sep: '&',  type: 'header', field: 'token', strip: 'Bearer ', silent: true },
  // 【叮当快药】hapi.ddky.com URL 参数 loginToken
  { host: 'hapi.ddky.com',                 domains: ['hapi.ddky.com', 'm.ddky.com'],            label: '叮当快药',   env: 'ddky',         sep: '\n', type: 'urlparam', field: 'loginToken', strip: '', silent: true },
  // 【活力伊利】msmarket.msx.digitalyili.com 请求头 access-token（yili_daily 与 hlyl 共用同域名不同变量名）
  { host: 'msmarket.msx.digitalyili.com',  domains: ['msmarket.msx.digitalyili.com'],           label: '活力伊利',   env: 'hlyl',         sep: '\n', type: 'header', field: 'access-token', strip: '', silent: true },
  // 【爷爷不泡茶】webapi.qmai.cn 请求头 qm-user-token
  { host: 'webapi.qmai.cn',                domains: ['webapi.qmai.cn'],                         label: '爷爷不泡茶', env: 'yybpc',        sep: '\n', type: 'header', field: 'qm-user-token', strip: '', silent: true },
  // 【顾家家居】mc.kukahome.com identityValue&openid&unionid 三字段 —— 本地存 a##b##c
  { host: 'mc.kukahome.com',               domains: ['mc.kukahome.com'],                        label: '顾家家居',   env: 'GJJJ',         sep: '\n', type: 'gjjj',    field: '', strip: '', silent: true },
  // 【富士instax】instax.app.xcxd.net.cn uid&Authorization （脚本读 ck_info[0]=uid, ck_info[1]=Authorization）
  { host: 'instax.app.xcxd.net.cn',        domains: ['instax.app.xcxd.net.cn'],                 label: '富士instax', env: 'FSINSTAX',     sep: '\n', type: 'fsinstax', field: '', strip: '', silent: true },
  // 【健达福利社】mole.ferrero.com.cn KUMI-TOKEN&PROJECT-ID（脚本读 ck_info[0]=PROJECT-ID, ck_info[1]=KUMI-TOKEN）
  { host: 'mole.ferrero.com.cn',           domains: ['mole.ferrero.com.cn'],                    label: '健达福利社', env: 'JDFLS',        sep: '\n', type: 'jdfls',   field: '', strip: '', silent: true },
  // 【海天美味馆】cmallapi.haday.cn Authorization&uuid
  { host: 'cmallapi.haday.cn',             domains: ['cmallapi.haday.cn', 'cmallwap.haday.cn'], label: '海天美味馆', env: 'HTMWG',        sep: '\n', type: 'htmwg',   field: '', strip: '', silent: true },
  // 【长虹智慧家居】hongke.changhong.com 请求头 Token（变量格式 token#备注）
  { host: 'hongke.changhong.com',          domains: ['hongke.changhong.com'],                   label: '长虹智慧家居', env: 'chmlck',     sep: '\n', type: 'header', field: 'token', strip: '', silent: true },
  // 【鑫禧】api.xinc818.com 请求头 sso
  { host: 'api.xinc818.com',               domains: ['api.xinc818.com', 'cdn-api.xinc818.com'], label: '鑫禧',       env: 'xinxi',        sep: '\n', type: 'header', field: 'sso', strip: '', silent: true },
  // 【荷叶健康】tuan.api.ybm100.com 请求头 token
  { host: 'tuan.api.ybm100.com',           domains: ['tuan.api.ybm100.com', 'www.heyejk.com'],  label: '荷叶健康',   env: 'hyjk',         sep: '\n', type: 'header', field: 'token', strip: '', silent: true },
  // 【植白说】www.kozbs.com 请求头 X-Dts-Token（登录后业务 token，非 openid）
  // ⚠️ 该 token 与 zbs.js 的变量 zbs（openid）不是同一物：zbs 走 wx_server 换 code 再登录拿 token
  // 所以存到独立变量 zbs_token，不覆盖 zbs；可直接用于接口调用 / 手工排查
  { host: 'www.kozbs.com',                 domains: ['www.kozbs.com', 'kozbs.com'],             label: '植白说',     env: 'zbs_token',    sep: '\n', type: 'header', field: 'x-dts-token', strip: '', rotKey: '^.{0,6}' },
  // ================= 2026-12-16 P0 批次（12 个青龙脚本，对应 cron 442-453）=================
  // 春风摩托：新脚本 cfmoto_checkin.py 读 CFMOTO_COOKIE（整段 Cookie 头，每行一个账号；值不能含 |）
  { host: 'c.cfmoto.com/jv/user/user_info', domains: ['c.cfmoto.com'],                          label: '春风摩托',   env: 'CFMOTO_COOKIE', sep: '\n', lsep: '\n', type: 'cfmoto', field: '', strip: '', silent: true },
  // 阿里云社区：developer.aliyun.com/developer/api/my/user/getUser 请求头 Cookie → aliyunWeb_data（多账号 @ 分隔）
  { host: 'developer.aliyun.com',           domains: ['developer.aliyun.com'],                  label: '阿里云社区', env: 'aliyunWeb_data', sep: '@',  lsep: '\n', type: 'aliyun', field: '', strip: '', silent: true },
  // 吉利汽车：app.geely.com/my/getActionPost 请求头 token + devicesn → geely_val（单账号 JSON 对象）
  { host: 'app.geely.com',                  domains: ['app.geely.com'],                         label: '吉利汽车',   env: 'geely_val',     sep: '\n', type: 'geely',  field: '', strip: '', single: true, silent: true },
  // 沃尔沃：apigateway.digitalvolvo.com/app/iam/api/v1/(auth|refreshToken=) 响应体 data.refreshToken → volvo_val
  { host: 'apigateway.digitalvolvo.com',    domains: ['apigateway.digitalvolvo.com'],           label: '沃尔沃汽车', env: 'volvo_val',     sep: '\n', type: 'volvo',  field: '', strip: '', single: true, silent: true },
  // 极氪：新脚本 zeekr_0001_all.js 读 ZEEKR_TOKEN（每行一个 `Bearer eyJ...`；多路径 /zeekrlife-mp-val|mkt|sic/...）
  { host: 'api-gw-toc.zeekrlife.com',       domains: ['api-gw-toc.zeekrlife.com'],              label: '极氪汽车',   env: 'ZEEKR_TOKEN',   sep: '\n', lsep: '\n', type: 'zeekr',  field: '', strip: '', silent: true },
  // 星星充电：新脚本 xxcd.py 读 startoken（把 Authorization 头原样填入，脚本不加 Bearer）→ 每行一个
  { host: 'gateway.starcharge.com',         domains: ['gateway.starcharge.com'],                label: '星星充电',   env: 'startoken',     sep: '&',  lsep: '\n', type: 'xxcd', field: '', strip: '', silent: true },
  // 起点阅读：druidv6.if.qidian.com 请求头 QDSign + Cookie → QIDIAN_ACCOUNTS（每行 `QDSign|Cookie`，仅首个竖线分割）
  { host: 'druidv6.if.qidian.com',          domains: ['druidv6.if.qidian.com'],                 label: '起点阅读',   env: 'QIDIAN_ACCOUNTS', sep: '\n', lsep: '\n', type: 'qidian', field: '', strip: '', silent: true },
  // 雪佛兰：ctwx.sgmlink.com/api/check/submit 请求头 cpctoken → CHEVROLET_ACCOUNTS（每行一个 cpctoken）
  { host: 'ctwx.sgmlink.com',               domains: ['ctwx.sgmlink.com'],                      label: '雪佛兰',     env: 'CHEVROLET_ACCOUNTS', sep: '\n', lsep: '\n', type: 'chevrolet', field: 'cpctoken', strip: '', silent: true },
  // OPPO商城：hd.opposhop.cn / store.oppo.com 请求头 User-Agent + Cookie → OPPOSHOP_ACCOUNTS（每行 `UA|Cookie`）
  { host: 'hd.opposhop.cn',                 domains: ['hd.opposhop.cn', 'store.oppo.com'],      label: 'OPPO商城',   env: 'OPPOSHOP_ACCOUNTS', sep: '\n', lsep: '\n', type: 'opposhop', field: '', strip: '', silent: true },
  // hifini：hifini.com 请求头 Cookie（须含 bbs_token=）
  { host: 'hifini.com',                     domains: ['hifini.com'],                            label: 'hifini',     env: 'hifini_KEY',    sep: '\n', lsep: '\n', type: 'cookie_with', need: 'bbs_token=', field: 'Cookie', strip: '', silent: true },
  // 哔哩哔哩漫画：app.bilibili.com/x/v2/account/myinfo 头 x-bili-mid + Cookie(SESSDATA) + URL access_key → BILI_COMICS_CHECKIN（{account:{uid:{cookie,access_key}}}）
  { host: 'app.bilibili.com',               domains: ['app.bilibili.com'],                      label: '哔哩哔哩漫画', env: 'BILI_COMICS_CHECKIN', sep: '\n', lsep: '\n', type: 'manga', field: '', strip: '', jsonMode: 'manga', silent: true },
  // 建行生活：yunbusiness.ccb.com/(clp_coupon|clp_service)/txCtrl?txcode=(A3341A038|autoLogin) → JHSH_BODY / JHSH_LOGIN_INFO（| 分隔多账号）
  { host: 'yunbusiness.ccb.com',            domains: ['yunbusiness.ccb.com'],                   label: '建行生活',   env: 'JHSH',          sep: '|',  lsep: '\n', type: 'jhsh', field: '', strip: '', silent: true },
  // 永旺 Aeon：api.aeonbuy.com/.../silentWechatMiniLogin 响应体 data{mobile,token,nickname} → aeon_data（JSON 数组）
  { host: 'api.aeonbuy.com',                domains: ['api.aeonbuy.com'],                       label: '永旺Aeon',   env: 'aeon_data',     sep: '\n', lsep: '\n', type: 'aeon', field: '', strip: '', jsonMode: 'array', identKey: 'mobile', silent: true },
  // 万达智慧商业：www.wandawic.com/api/wic-member-application/api/user/queryUser 头 wic-member-token + 响应体 data.userId → wdzhsy_token（JSON 数组）
  { host: 'www.wandawic.com',               domains: ['www.wandawic.com'],                      label: '万达智慧商业', env: 'wdzhsy_token', sep: '\n', lsep: '\n', type: 'wdzhsy', field: '', strip: '', jsonMode: 'array', identKey: 'userId', silent: true },
];

// 需要拆分推送的变量：本地合并格式 -> 青龙多个独立变量（与 ql_sync.js 保持一致）
// NINEBOT：本地 authorization##deviceId（多账号 @@ 分隔）→ 青龙 NINEBOT_ACCOUNTS（每行 `authorization|deviceId`）
const SPLIT_RULES = {
  'NINEBOT_ACCOUNTS': { localSep: '\n', pairSep: '##', sep: '\n', targets: ['NINEBOT_ACCOUNTS'], joinSep: '|' },
  // 途虎：本地每个账号一个 token（多账号 @@ 分隔）→ 青龙 TUHU_TOKEN（JSON 数组字符串 ["tok1","tok2"]）
  'TUHU_TOKEN': { localSep: '\n', pairSep: '##', sep: '\n', targets: ['TUHU_TOKEN'], jsonArray: true },
  // 网易新闻：本地 headers##body → 青龙 NETEASE_NEWS_COOKIE + NETEASE_NEWS_BODY
  'NETEASE_NEWS': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['NETEASE_NEWS_COOKIE', 'NETEASE_NEWS_BODY'] },
  // 美的会员：本地 cookie##ucAccessToken（多账号 @@）→ 青龙 wx_midea（单变量 cookie#token，用 # 连接）
  'WX_MIDEA': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['wx_midea'], joinSep: '#' },
  // 顾家家居：本地 identityValue##openid##unionid → 青龙 gjjj（单变量 & 连接）
  'GJJJ': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['gjjj'], joinSep: '&' },
  // 富士instax：本地 uid##Authorization → 青龙 fsinstax（单变量 uid&Authorization）
  'FSINSTAX': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['fsinstax'], joinSep: '&' },
  // 健达福利社：本地 PROJECT-ID##KUMI-TOKEN → 青龙 jdfls（单变量 PROJECT-ID&KUMI-TOKEN）
  'JDFLS': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['jdfls'], joinSep: '&' },
  // 海天美味馆：本地 Authorization##uuid → 青龙 htmwg（单变量 Authorization&uuid）
  'HTMWG': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['htmwg'], joinSep: '&' },
};

const URL_S = typeof $request !== 'undefined' ? $request.url : '';
const HDRS = typeof $request !== 'undefined' ? $request.headers || {} : {};
const BODY = typeof $request !== 'undefined' ? ($request.body || '') : '';
const RESP_BODY = (typeof $response !== 'undefined' && $response && $response.body) ? $response.body : '';
const RESP_HDRS = (typeof $response !== 'undefined' && $response && $response.headers) ? $response.headers : {};

// 京东专用：登录成功那一下 wskey 只在响应 Set-Cookie 里返回（请求 Cookie 里还没有），
// 一并在「请求 Cookie」和「响应 Set-Cookie」里找 wskey + pin（两处任一命中即可）
// 京东 App 走 HTTP/2 时会把 Cookie 拆成十几个同名头（cookie: a=1 / cookie: b=2 ... 或数组 / cookie#1..#N），
// 有的代理把同名头合并成 ", " 或换行；这里把所有 cookie* 头（含分片键）全部聚合，绝不会只看到第一个分片
function jdHeaderPick(obj, base) {
  const out = [];
  if (!obj) return out;
  for (const k in obj) {
    const lk = String(k).toLowerCase();
    if (lk !== base && lk.indexOf(base + '#') !== 0) continue;   // cookie / cookie#1 / cookie#2
    const v = obj[k];
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) v.forEach((x) => { if (x !== undefined && x !== null && x !== '') out.push(String(x)); });
    else out.push(String(v));
  }
  return out;
}

function jdCookieSources() {
  const out = [];
  const reqParts = [];
  jdHeaderPick(HDRS, 'cookie').forEach((s) => {
    s.split(/\r?\n/).forEach((x) => { if (x.trim()) reqParts.push(x.trim()); });
  });
  if (reqParts.length) out.push(reqParts.join('; '));
  // 登录成功那一下 wskey 可能只在响应 Set-Cookie 里返回
  const respParts = [];
  jdHeaderPick(RESP_HDRS, 'set-cookie').forEach((s) => {
    s.split(/\r?\n/).forEach((x) => { if (x.trim()) respParts.push(x.trim()); });
  });
  if (respParts.length) out.push(respParts.join('; '));
  return out;
}

// 从 Cookie/Set-Cookie 串里取某个键的值（容忍每个 Set-Cookie 行用 ; 或 , 或 \n 分隔；值里允许 % 编码与空格外字符）
function jdCookieField(src, names) {
  const s = String(src || '');
  for (let i = 0; i < names.length; i++) {
    const re = new RegExp('(?:^|[;,])\\s*' + names[i] + '=([^;,]+)', 'i');
    const m = s.match(re);
    if (m && m[1]) {
      const v = String(m[1]).trim();
      if (v) return v;
    }
  }
  return '';
}

// 京东 pin 记忆：pin（pt_pin）与 wskey 常分属不同请求，且 netDiag 之类探针会塞 pt_pin=unitRouterTest 占位值。
// 规则：① 只有带 pt_key / wskey 的真实凭据请求才允许写入记忆；② 12 小时过期；③ 30 分钟内的重复写落盘节流。
const JD_PIN_KEY = 'QLJD_PIN';
const JD_PIN_TTL = 12 * 60 * 60 * 1000;
const JD_PIN_JUNK = /^(unitRouterTest|unknown|test|null|undefined)$/i;

function jdDecodePin(raw) {
  let p = String(raw || '').trim();
  try { p = decodeURIComponent(p); } catch (e) {}
  p = p.replace(/[;\s"']/g, '');
  if (!p || JD_PIN_JUNK.test(p)) return '';
  return p;
}

function jdReadPinMem() {
  try {
    const raw = $persistentStore.read(JD_PIN_KEY) || '';
    if (!raw) return '';
    const j = JSON.parse(raw);
    if (!j || !j.p) return '';
    if (Date.now() - (j.t || 0) > JD_PIN_TTL) return '';
    return jdDecodePin(j.p);
  } catch (e) { return ''; }
}

function jdWritePinMem(pin) {
  const p = jdDecodePin(pin);
  if (!p) return;
  try {
    const raw = $persistentStore.read(JD_PIN_KEY) || '';
    const j = raw ? JSON.parse(raw) : null;
    if (j && j.p === p && Date.now() - (j.t || 0) < 30 * 60 * 1000) return;
    $persistentStore.write(JSON.stringify({ p: p, t: Date.now() }), JD_PIN_KEY);
  } catch (e) {}
}
const LOWURL = URL_S.toLowerCase();

function lowerKeys(o) { const r = {}; for (const k in o) r[k.toLowerCase()] = o[k]; return r; }

// Loon 脚本运行环境不保证有 atob，这里手写 base64 解码（仅用于高德小程序 _ENCRYPT 参数）
function _b64d(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/=]/g, '');
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '', i = 0;
  while (i < s.length) {
    const e1 = chars.indexOf(s.charAt(i++)), e2 = chars.indexOf(s.charAt(i++)),
      e3 = chars.indexOf(s.charAt(i++)), e4 = chars.indexOf(s.charAt(i++));
    if (e1 < 0 || e2 < 0) break;
    out += String.fromCharCode((e1 << 2) | (e2 >> 4));
    if (e3 >= 0) {
      out += String.fromCharCode(((e2 & 15) << 4) | (e3 >> 2));
      if (e4 >= 0) out += String.fromCharCode(((e3 & 3) << 6) | e4);
    }
  }
  try { return decodeURIComponent(escape(out)); } catch (e) { return out; }
}

// 解析 JWT payload（Base64Url）；非 JWT 返回 null。用于区分 WorkBuddy 登录 AT / 短时发布 token
// 注意：_b64d 不补 '=' 填充，长度 mod 4 为 2/3 时尾部会解错，这里先补齐再解
function wbJwtPayload(tok) {
  try {
    const parts = String(tok).split('.');
    if (parts.length < 2) return null;
    let seg = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (seg.length % 4) seg += '=';
    return JSON.parse(_b64d(seg));
  } catch (e) { return null; }
}

// 顺丰 sfsyUrl 有效性判定：一段必须同时含 sessionId= 与 _login_mobile_=（且非 xxx 占位），
// 用于过滤旧版插件推上来的整段 Cookie（埋点/风控碎片）与「请重新抓包」占位文案
function isSfsyValidPart(s) {
  const t = String(s || '');
  if (!t || /请重新抓包|TO_BE_FILLED/i.test(t)) return false;
  const sid = (t.match(/(?:^|[;\s])sessionId=([^;\s]+)/) || [])[1] || '';
  const phone = (t.match(/(?:^|[;\s])_login_mobile_=([^;\s]+)/) || [])[1] || '';
  const bad = (x) => !x || /^xxx$/i.test(x);
  return !bad(sid) && !bad(phone);
}

function pickValue(item) {
  const h = lowerKeys(HDRS);
  switch (item.type) {
    case 'sfsy': {
      // 顺丰：登录态 Cookie 只在 mcs-mimp-web 业务请求里，且常与埋点 Cookie 混在同一串；
      // 只抽三个登录字段（suuid 有则附带）。兼容 HTTP/2 把 Cookie 拆成多个同名头（cookie / cookie#1…）
      // 只认会员业务域名 mcs-mimp-web.sf-express.com，其它 sf-express 子域（埋点/官网/H5）一律忽略
      if (LOWURL.indexOf('mcs-mimp-web.sf-express.com') === -1) return null;
      const srcs = jdCookieSources();
      let sid = '', phone = '', uid = '', suuid = '';
      for (let i = 0; i < srcs.length; i++) {
        if (!sid) sid = jdCookieField(srcs[i], ['sessionId']);
        if (!phone) phone = jdCookieField(srcs[i], ['_login_mobile_']);
        if (!uid) uid = jdCookieField(srcs[i], ['_login_user_id_']);
        if (!suuid) suuid = jdCookieField(srcs[i], ['suuid']);
      }
      // sessionId 与 _login_mobile_ 必须同时存在（sfsy.py 的 is_ck_valid 判据），否则视为未登录/纯埋点请求
      const ok = (x) => !!x && !/[\s\u0080-\uffff]/.test(x) && !/^(xxx|undefined|null|test)$/i.test(x);
      if (!ok(sid) || !ok(phone)) return null;
      const parts = ['sessionId=' + sid, '_login_mobile_=' + phone];
      if (ok(uid)) parts.push('_login_user_id_=' + uid);
      if (ok(suuid)) parts.push('suuid=' + suuid);
      return parts.join('; ');
    }
    case 'header':
    case 'cookie_with': {
      let v = h[item.field.toLowerCase()] || '';
      if (!v) return null;
      if (item.type === 'cookie_with' && v.indexOf(item.need) === -1) return null; // 未登录态的匿名 Cookie 不收
      // strip 大小写不敏感（服务器常返回 Bearer / bearer 混写，严格 startsWith 会漏剥）
      if (item.strip && v.toLowerCase().startsWith(item.strip.toLowerCase())) v = v.slice(item.strip.length);
      return v.trim();
    }
    case 'authheader': {
      let v = h['authorization'] || h['token'] || '';
      if (!v) return null;
      if (v.startsWith('Bearer ')) v = v.slice(7);
      return v.trim();
    }
    case 'bodyparam': {
      if (!BODY) return null;
      const m = BODY.match(new RegExp('[&?^]' + item.field + '=([^&\\s]+)'));
      return m ? decodeURIComponent(m[1]) : null;
    }
    case 'fullurl':
      // 夸克：quark.py 的 V2 校验要求整段 URL 同时含 kps / sign / vcode 三个参数，缺任一即「获取成长信息失败」
      // ⚠️ 必须写成 user...; url=<URL> 的 key=value 形式：脚本按 ';' 拆段再按 '=' 取键，
      //    裸 URL 会让 kps/sign/vcode 全落空（历史 bug，2026-12-16 修）
      return (LOWURL.indexOf(item.host) !== -1 && /[?&]kps=/.test(LOWURL) && /[?&]sign=/.test(LOWURL) && /[?&]vcode=/.test(LOWURL)) ? ('url=' + URL_S.trim().replace(/;/g, '%3B')) : null;
    case 'respjson': {
      if (!RESP_BODY) return null;
      try {
        const j = JSON.parse(RESP_BODY);
        const v = (j.data && typeof j.data === 'object') ? (j.data[item.field] || j[item.field]) : j[item.field];
        return v ? String(v) : null;
      } catch (e) { return null; }
    }
    case 'moto': {
      // 摩托范 mtf.js：mtf = token#uid
      //   登录信息接口 api.58moto.com/user/center/info/principal：header token + form body "uid=xxx"
      //   抽奖接口 jsapi.58moto.com/coins/turntable/activity/draw：form body "token=xxx&uid=xxx&autherid=xxx"
      // 两种请求任一命中即可；uid 必须拿到（脚本 split('#') 取 user[1]，缺了会拼成 token#undefined）
      const src = URL_S + '&' + (BODY || '');
      const pick = (k) => {
        const m = src.match(new RegExp('(?:^|[?&"\'\\s,{])' + k + '["\\s]*[=:]\\s*"?([^&\\s"\',}]+)'));
        return m ? decodeURIComponent(m[1]).trim() : '';
      };
      let tok = (h['token'] || h['authorization'] || '').replace(/^Bearer\s+/i, '').trim();
      if (!tok) tok = pick('token');
      let uid = pick('uid') || (h['uid'] || '').trim();
      if (!uid) { // 兜底：响应体 data.mobile 不能当 uid，仅当响应体明确带 uid/userId 时才用
        try { const d = (JSON.parse(RESP_BODY || '{}')).data || {}; if (d.uid || d.userId) uid = String(d.uid || d.userId); } catch (e) {}
      }
      if (!tok || !uid) return null;
      return tok + '#' + uid;
    }
    case 'ninebot': {
      // 九号出行：token 头（Authorization 兼容，原样保留 Bearer，脚本直接回放 Authorization 头）+ deviceId（body JSON 或 URL 参数）
      // 本地存 auth##deviceId → SPLIT_RULES.NINEBOT_ACCOUNTS 拼 `auth|deviceId`（每行一个账号）写 NINEBOT_ACCOUNTS
      const t1 = (h['token'] || '').trim();
      const a1 = (h['authorization'] || '').trim();
      const auth = a1.length >= 16 ? a1 : (t1.length >= 16 ? t1 : (a1 || t1));
      if (!auth || auth.length < 16) return null;
      let dev = '';
      const bm = BODY.match(/"deviceId"\s*:\s*"?([A-Za-z0-9_-]+)"?/) || URL_S.match(/[?&]deviceId=([^&\s]+)/);
      if (bm) dev = bm[1];
      if (!dev) return null;
      return auth + '##' + dev;
    }
    case 'didi': {
      // 滴滴：uid + token（body JSON 或 URL 参数都扫），存 uid&token（对应 ddgyToken 格式）
      const src = URL_S + '&' + (BODY || '');
      const tm = src.match(/[?&"]token["\s:="]+([^&"\s]+)/);
      const um = src.match(/[?&"]uid["\s:="]+([^&"\s,}]+)/);
      if (!tm) return null;
      return (um ? um[1] : 'acc') + '&' + tm[1];
    }
    case 'ksck': {
      // 快手极速版：App 端 Cookie 无 kuaishou.server.web 字段，认 passToken/userId/ud 任一登录态字段
      const v = h['cookie'] || '';
      if (!v) return null;
      if (!/passToken=|userId=\d|(^|;\s*)ud=\d/.test(v)) return null;
      return v.trim();
    }
    case 'meituan': {
      // 美团：token 一般在请求头（部分接口放 Cookie 的 token= 字段），统一 Ag 开头校验
      let t = h['token'] || '';
      if (!t) {
        const c = h['cookie'] || '';
        const m = c.match(/(?:^|;\s*)token=([^;]+)/);
        if (m) t = m[1];
      }
      if (!t) t = (h['authorization'] || '').replace(/^Bearer\s+/i, '');
      t = (t || '').trim();
      return (/^Ag/.test(t) && t.length > 30 ? t : null);
    }
    case 'xmly': {
      // 喜马拉雅极速版：m.ximalaya.com 请求 Cookie，xmly_speed.py 的 str2dict 强依赖
      //   1&_token（登录态）+ 1&_device（设备指纹），缺任一个都会抛「cookie填写出错」
      const v = h['cookie'] || '';
      if (!v) return null;
      if (v.indexOf('1&_token=') === -1 || v.indexOf('1&_device=') === -1) return null;
      const tm = v.match(/1&_token=([^;]+)/);
      if (!tm || !tm[1] || tm[1].length < 8) return null; // 匿名/空 token 不收
      // 去掉可能夹带的空格与换行，保持单行（青龙按换行分账号）
      return v.replace(/[\r\n]+/g, '').trim();
    }
    case 'xdm': {
      // 小豆苗：dm.yeemiao.com 任意请求头 token（xdm.js 只认 $request.headers['token']）
      const t = (h['token'] || '').trim();
      if (!t || t.length < 16 || /[\u4e00-\u9fa5]/.test(t)) return null;
      if (/^TO_BE_FILLED$/i.test(t)) return null;
      return t;
    }
    case 'pppark': {
      // PP停车 pppark_sign.py：pp_token = 手机号#token（多账号用 & 或 @ 分隔，脚本 re.split("@|&")）
      //   登录态 token：user-api.4pyun.com/rest/2.0/user/whoami 走 Authorization: Bearer <JWT>；
      //                api.660pp.com/rest/1.6/... 走 rest_api_token: <JWT>
      //   手机号只是脚本缓存文件 PPark_data.json 的 key（不校验格式），真实请求通常不带手机号：
      //     优先从 URL/body/response/header 找 11 位手机号，其次 JWT payload 的 identity/phone/mobile/sub 等，仍无则取 JWT 中段
      let t = (h['authorization'] || h['rest_api_token'] || h['token'] || '').replace(/^Bearer\s+/i, '').trim();
      if (!/^eyJ/i.test(t) || t.length < 40) return null; // JWT 形如 eyJhbGci...
      let payload = {};
      try { payload = wbJwtPayload(t) || {}; } catch (e) { payload = {}; }
      const src = URL_S + '&' + (BODY || '') + '&' + (RESP_BODY || '').slice(0, 3000)
        + '&' + (h['phone'] || '') + '&' + (h['mobile'] || '');
      let phone = '';
      const pm = src.match(/(?:^|[?&"':\s=])(1[3-9]\d{9})(?![\d])/);
      if (pm) phone = pm[1];
      if (!phone) {
        const pp = payload.phone || payload.mobile || payload.telephone || payload.identity || payload.userId || payload.uid || payload.sub || payload.openId || '';
        if (pp && String(pp).length >= 4) phone = /^1[3-9]\d{9}$/.test(String(pp)) ? String(pp) : 'uid_' + String(pp);
      }
      if (!phone) {
        const seg = t.split('.')[1] || '';
        if (seg.length < 8) return null;
        phone = 'uid_' + seg.slice(0, 12); // 最后兜底：用 JWT payload 前段当稳定 key（脚本不校验 key 格式）
      }
      return phone + '#' + t;
    }
    case 'cookie_value': {
      // 从 Cookie 头里取指定键的值（如中国移动 QWHD_SESSION_TOKEN）
      const v = h['cookie'] || '';
      if (!v) return null;
      const m = v.match(new RegExp('(?:^|;\\s*)' + item.need + '=([^;\\s]+)'));
      return m ? m[1] : null;
    }
    case 'hdl': {
      // 海底捞 app 模式：kiwa-tech wechatLogin 请求参数里的 token -> 存 app#token
      if (LOWURL.indexOf('/login/center/login/wechatLogin') === -1) return null;
      const bm = (BODY || '').match(/"token"\s*:\s*"([^"]+)"/) || (BODY || '').match(/[?&]token=([^&\s"]+)/);
      const hm = h['token'] || '';
      const t = bm ? bm[1] : hm;
      return t ? 'app#' + t : null;
    }
    case 'huazhu': {
      // 华住会：抓业务域名的 token 头/Cookie，存成脚本可识别的 sId 形式（无 openid 时纯 token 也可识别）
      const t = h['token'] || h['authorization'] || '';
      const ck = h['cookie'] || '';
      const sm = ck.match(/(?:^|;\s*)(?:sId|sid|token)=([^;\s]+)/);
      const v = (t.replace(/^Bearer\s+/i, '') || sm ? (t.replace(/^Bearer\s+/i, '') || sm[1]) : '');
      return v && v.length > 16 ? v : null;
    }
    case 'kugou': {
      // 酷狗概念版：gateway.kugou.com 请求 URL 参数里的 userid/token/mid/dfid -> 存 备注#uid#token#mid#dfid
      // 注意 URL 里的 token 带 h5 前缀、可能含 % 等转义，保持原样不 decode
      const q = URL_S.split('?')[1] || '';
      const get = (k) => { const m = q.match(new RegExp('(?:^|&)' + k + '=([^&]+)')); return m ? m[1] : ''; };
      const uid = get('userid');
      const token = get('token');
      const mid = get('mid');
      const dfid = get('dfid');
      if (!uid || !token || !mid || !dfid) return null;
      if (token.length < 100) return null; // H5 token 是 258 位长串，短的都是无效请求
      return 'Loon#' + uid + '#' + token + '#' + mid + '#' + dfid;
    }
    case 'miniso': {
      // 名创优品：请求头 content-skey + content-uid -> 存 skey#uid（unionId 可选第三段）
      const skey = h['content-skey'] || h['content-token'] || '';
      const uid = h['content-uid'] || '';
      if (!skey || !uid) return null;
      return skey + '#' + uid;
    }
    case 'hellobike': {
      // 哈啰：请求头 token（16 位以上 hex/alnum）；城市码从 body 的 geo.city/geo.ad 或 URL 参数取，取不到留默认
      const t = h['token'] || '';
      if (!/^[0-9a-f]{16,}$/i.test(t)) return null;
      let city = '', ad = '';
      try {
        const j = JSON.parse(BODY || '{}');
        if (j.geo) { city = String(j.geo.city || ''); ad = String(j.geo.ad || ''); }
      } catch (e) {}
      if (!city) { const m = ((BODY || '') + '&' + URL_S).match(/[?&"]city["\s:="]+(\d{3,6})/); if (m) city = m[1]; }
      if (!ad)   { const m = ((BODY || '') + '&' + URL_S).match(/[?&"]ad["\s:="]+(\d{5,8})/); if (m) ad = m[1]; }
      return t + '#' + (city || '0') + '#' + (ad || '0');
    }
    case 'workbuddy': {
      // WorkBuddy(CodeBuddy)：只要登录态 AT（typ=Bearer / aud=account），
      // 丢弃 aud=cf-publish（iss=agentserver）的 30 分钟短 token —— 那个不是登录凭据，混进变量会污染整段值
      const auth = h['authorization'] || '';
      if (auth.indexOf('Bearer ') === -1) return null;
      const tok = auth.replace(/^Bearer\s+/i, '').trim();
      if (tok.length < 20) return null;
      const jp = wbJwtPayload(tok);
      if (jp) {
        if (String(jp.aud || '').indexOf('cf-publish') !== -1) return null;
        if (jp.typ && String(jp.typ) !== 'Bearer') return null;
      }
      const uid = h['x-user-id'] || (jp && jp.sub ? jp.sub : '');
      return tok + (uid ? '##' + uid : '');
    }
    case 'workbuddyrt': {
      // WorkBuddy 刷新接口响应：data.accessToken + data.refreshToken -> 手机号:AT:RT（lzwme 日任务续期用）
      if (!RESP_BODY) return null;
      if (LOWURL.indexOf('token/refresh') === -1) return null;
      let j;
      try { j = JSON.parse(RESP_BODY); } catch (e) { return null; }
      const inner = (j && j.data) || {};
      const at = inner.accessToken || inner.access_token || '';
      const rt = inner.refreshToken || inner.refresh_token || '';
      if (!at || String(at).indexOf('.') === -1) return null;
      const ja = wbJwtPayload(at) || {};
      const phone = String(ja.preferred_username || '').replace(/[^0-9A-Za-z@._+-]/g, '');
      const parts = [];
      if (phone) parts.push(phone);
      parts.push(at);
      if (rt) parts.push(rt);
      return parts.join(':');
    }
    case 'jrtt': {
      // 今日头条极速版：luckycat/lite/v1/task/page_data 请求的整段 Cookie（青龙 jrttjsbHeader，多账号 @ 分隔）
      // 对齐上游 jrttjsb.js GetRewrite：只判 URL 路径，不挑 Cookie 字段；这里加一层登录态校验，避免把匿名 Cookie 存进去
      const v = h['cookie'] || '';
      if (!v) return null;
      // 登录态关键字：ssid / sessionid / sid_tt / uid_tt / open_id（不同版本字段不一，命中任一即认；
      // 实际常见 sessionid_ss / sid_guard / uid_tt_ss 等带后缀写法，所以允许键名后缀）
      if (!/(?:^|;\s*)(?:ssid|sessionid|sid_tt|uid_tt|open_id|sid_guard|sid_ucp)\w*\s*=/.test(v)) return null;
      // URL 优先收 task/page_data（与上游一致）；其它路径也接，靠上面的登录态字段兜底
      return v.replace(/[\r\n]+/g, '').trim();
    }
    case 'shuqi': {
      // 书旗小说：*.shuqireader.com 登录后任意请求的整段 Cookie，要求含登录态关键字（多账号 @ 分隔）
      const v = h['cookie'] || '';
      if (!v) return null;
      if (!/user_id=|token=|ticket=|sessionid=/i.test(v)) return null;
      return v.trim();
    }
    case 'amap': {
      // 高德地图（对齐上游 ampDache.js getToken）：
      //   userId/adiu 来自【响应体】content.uid / content.adiu（authed 响应）
      //   sessionid 来自【请求头】sessionid 或 Cookie 里的 sessionid=xxx
      // 插件规则必须是 http-response + requires-body=true，旧版 http-request 永远拿不到 uid/adiu
      const v = h['cookie'] || '';
      let sess = (h['sessionid'] || '').trim();
      if (!sess) {
        const sm = v.match(/(?:^|;\s*)(?:sessionid|session_id|amapToken)=([^;\s]+)/i);
        if (sm) sess = sm[1];
      }
      if (!sess) return null;
      let uid = '', adiu = '';
      // 1) 响应体 JSON：{"content":{"uid":"...","adiu":"..."}}
      if (RESP_BODY) {
        const um = RESP_BODY.match(/"uid"\s*:\s*"?([^",}\s]+)"?/);
        const dm = RESP_BODY.match(/"adiu"\s*:\s*"?([^",}\s]+)"?/);
        if (um && um[1] && um[1] !== 'null') uid = um[1];
        if (dm && dm[1] && dm[1] !== 'null') adiu = dm[1];
      }
      // 2) 兼容：userId/adiu 也可能在 URL 或请求 body
      if (!uid) { const m = URL_S.match(/[?&]userId=([^&\s]+)/) || (BODY || '').match(/"userId"\s*:\s*"([^"]+)"/); if (m) uid = m[1]; }
      if (!adiu) { const m = URL_S.match(/[?&]adiu=([^&\s]+)/) || (BODY || '').match(/"adiu"\s*:\s*"([^"]+)"/); if (m) adiu = m[1]; }
      // 3) 小程序入口：dache.amap.com/common/(alipaymini|wxmini)?_ENCRYPT=<base64>，解出 userId/deviceId/sessionId
      if (LOWURL.indexOf('/common/') !== -1 && URL_S.indexOf('_ENCRYPT=') !== -1) {
        try {
          const enc = URL_S.split('_ENCRYPT=')[1].split('&')[0];
          const dec = _b64d(decodeURIComponent(enc));
          const kv = {};
          dec.split('&').forEach((x) => { const p = x.split('='); if (p[0]) kv[p[0]] = p[1] || ''; });
          if (!uid && kv.userId) uid = kv.userId;
          if (!adiu && kv.deviceId) adiu = kv.deviceId;
          if (kv.sessionId) sess = kv.sessionId;
        } catch (e) {}
      }
      if (sess.length < 30) return null;
      return JSON.stringify({ userId: uid, adiu: adiu, sessionid: sess });
    }
    case 'erke': {
      // 鸿星尔克：hope.demogic.com 请求头/参数里的 openid/unionid/token -> 存 openid|unionid|token（转换器映射到 erke 节点）
      const q = URL_S.split('?')[1] || '';
      const get = (k) => { const m = (q + '&' + BODY).match(new RegExp('[?&]' + k + '=([^&\\s"]+)')); return m ? decodeURIComponent(m[1]) : ''; };
      const oid = get('openid') || get('OpenId') || h['openid'] || '';
      const uid = get('unionid') || h['unionid'] || '';
      const tk = get('token') || get('access_token') || h['token'] || h['authorization'] || '';
      const t = tk.replace(/^Bearer\s+/i, '');
      if (!oid && !t) return null;
      return [oid, uid, t.replace(/^Bearer\s+/i, '')].join('|');
    }
    case 'trae': {
      // Trae：Cookie 里的 sessionid（长效 60 天，登录后任意 trae.cn 请求都带）
      const v = h['cookie'] || '';
      if (!v) return null;
      const m = v.match(/(?:^|;\s*)sessionid=([^;\s]+)/);
      return m && m[1].length > 10 ? m[1] : null;
    }
    case 'jdwskey': {
      // 京东：只认登录态 Cookie 里的 wskey（AAJ 开头的长效串），产出 pin=<pt_pin>;wskey=<wskey>;
      // 该串会作为请求头 cookie 直接打 api.m.jd.com/client.action 换 pt_key（见 wskey.py getToken）
      // 来源两处：① 请求 Cookie（已登录后的日常请求）② 响应 Set-Cookie（登录成功那一下）
      // 注意：纯 pt_key 响应（浏览商品等匿名/半登录请求）不提，免得脏值污染 JD_WSCK；
      // 旧逻辑提取的 pt_pin@@pt_key 写 jd_wskey 无任何脚本消费，已弃用
      const srcs = jdCookieSources();
      let ws = '', pin = '', anyCred = false;
      for (let i = 0; i < srcs.length; i++) {
        if (!ws) ws = jdCookieField(srcs[i], ['wskey']);
        // pin 候选顺序：pt_pin -> pin -> pwdt_id
        if (!pin) pin = jdCookieField(srcs[i], ['pt_pin', 'pin', 'pwdt_id']);
        if (jdCookieField(srcs[i], ['pt_key']) || ws) anyCred = true;
        if (ws && pin) break;
      }
      // pin 与 wskey 常分属不同请求：本次缺 pin 时回填最近一次「带真实凭据」的请求所记忆的 pin
      if (ws && !pin) pin = jdReadPinMem();
      if (!ws || ws.length < 16 || !pin) {
        // 即便没抓到 wskey，只要这次带真实凭据就顺手刷新 pin 记忆（供下一次只带 wskey 的请求用）
        if (anyCred && pin) jdWritePinMem(pin);
        return null;
      }
      pin = jdDecodePin(pin);
      if (!pin) return null;
      // 仅在请求确实带真实凭据时刷新记忆，避免 netDiag 之类探针的占位 pt_pin 污染
      jdWritePinMem(pin);
      return 'pin=' + pin + ';wskey=' + ws + ';';
    }
    case 'pdd': {
      // 多多果园：Cookie 里的 PDDAccessToken，身份键取 PDDAccessToken 本身
      const v = h['cookie'] || '';
      if (!v) return null;
      const am = v.match(/(?:^|;\s*)PDDAccessToken=([^;\s]+)/);
      if (!am || am[1].length < 16) return null;
      return am[1];
    }
    case 'itsk': {
      // iTSK：请求头 token/authorization（登录后 API 请求），转换器只记录 token，账密仍需手动维护
      const t = (h['token'] || h['authorization'] || '').replace(/^Bearer\s+/i, '').trim();
      if (t.length < 16 || /[\u4e00-\u9fa5]/.test(t)) return null; // 排除中文说明文字（itsk 脚本同样校验）
      return t;
    }
    case 'zzcookie': {
      // ZaiZaiCat 通用整段 Cookie（看雪）：要求包含看雪登录态关键字 vx
      const v = h['cookie'] || '';
      if (!v || v.indexOf(item.need) === -1) return null;
      return v.trim();
    }
    case 'ctrip': {
      // 携程新脚本 ctrip.js：读 CTRIP_AUTH（每行一个 auth 串），请求体写 `{head:{auth}}`
      // 抓 m.ctrip.com/restapi/soa2/* 的【请求体】JSON 里的 head.auth（无 cookie 头、无 signin 路径限制）
      if (LOWURL.indexOf('/restapi/soa2') === -1) return null;
      const bodyTxt = String(BODY || '');
      if (bodyTxt.length < 10) return null;
      try {
        const j = JSON.parse(bodyTxt);
        const a = j && j.head && j.head.auth;
        if (typeof a === 'string' && a.trim().length >= 8) return a.trim();
      } catch (e) {}
      return null;
    }
    case 'tuhu': {
      // 途虎新脚本 tuhu.js：读 TUHU_TOKEN（JSON 数组，脚本自己补 Bearer）；请求全走 cl-gateway.tuhu.cn
      const t = (h['token'] || h['authorization'] || '').replace(/^Bearer\s+/i, '').trim();
      if (!t || t.length < 16) return null;
      return t;
    }
    case 'neteasenews': {
      // 网易新闻：c.m.163.com/uc/api/sign/v2/commit 抓 headers JSON + body -> 本地存 headers##body
      // 注意：网易 App 的登录态在自定义头 User-tk / User-id / User-U / User-D / User-N / User-C 里，
      // 并【不一定】带标准 Cookie 头；旧逻辑强求 keep.cookie 会把真实请求全部丢掉。
      if (LOWURL.indexOf('/uc/api/sign/v2/commit') === -1) return null;
      if (!BODY || BODY.length < 5) return null;
      const keepKeys = [
        'cookie', 'content-type', 'user-agent', 'referer', 'origin', 'accept', 'accept-encoding',
        'accept-language', 'connection', 'host', 'content-length', 'isDirectRequest',
        'x-nr-trace-id', 'user-da', 'user-d', 'user-u', 'user-id', 'user-c', 'user-tk',
        'user-n', 'user-l', 'user-lc', 'x-nos-sign', 'x-nos-timestamp'
      ];
      const keep = {};
      for (const k of keepKeys) { if (h[k]) keep[k] = h[k]; }
      const hasLogin = keep.cookie || keep['user-tk'] || keep['user-id'];
      if (!hasLogin) return null; // 未登录请求不收
      return JSON.stringify(keep) + '##' + BODY;
    }
    case 'hzhurl': {
      // 华住会：hweb-minilogin.huazhu.com/bridge/jump 完整 URL（含 redirectUrl token），脚本头注释明确要求"抓完整 url"
      if (LOWURL.indexOf('hweb-minilogin.huazhu.com') === -1) return null;
      if (LOWURL.indexOf('redirecturl=') === -1 && LOWURL.indexOf('/bridge/jump') === -1) return null;
      return URL_S;
    }
    // ============ 微信小程序（Mist 系列 ohhh154）共 6 个新解析器 ============
    case 'urlparam': {
      // 从 URL 查询串直接取字段（hapi.ddky.com 的 loginToken 只出现在 URL 参数里）
      const q = URL_S.split('?')[1] || '';
      const m = q.match(new RegExp('(?:^|&)' + item.field + '=([^&\\s#]+)'));
      return m && m[1].length > 8 ? decodeURIComponent(m[1]) : null;
    }
    case 'wxmidea': {
      // 美的会员 wx_midea.js：头部要求「headers 中的 COOKIE 只写 uid=xxxx;sukey=yyyy;#headers 中 ucAccessToken 的值」
      // 本地存 cookie##token，青龙变量 wx_midea 用 # 连接（SPLIT_RULES joinSep '#'）
      const ck = h['cookie'] || '';
      if (!ck || ck.indexOf('uid=') === -1 || ck.indexOf('sukey=') === -1) return null;
      const at = h['ucaccesstoken'] || h['uc-access-token'] || '';
      if (!at) return null;
      return ck.trim() + '##' + at.trim();
    }
    case 'gjjj': {
      // 顾家家居 gjjj.js：ck.split('&') -> [0]=identityValue（另有 openid/unionid 备用）
      // 本地存 identityValue##openid##unionid，青龙变量 gjjj 用 & 连接
      const idv = h['identityvalue'] || h['identity-value'] || '';
      if (!idv) return null;
      const oid = h['openid'] || h['open-id'] || '';
      const uid = h['unionid'] || h['union-id'] || '';
      return idv.trim() + '##' + oid.trim() + '##' + uid.trim();
    }
    case 'fsinstax': {
      // 富士instax fsinstax.js：ck.split('&') -> [0]=uid, [1]=Authorization
      // uid 出现在 URL 路径 /api/user/{uid}/ 或 body 里，Authorization 在请求头
      const auth = (h['authorization'] || '').replace(/^Bearer\s+/i, '').trim();
      if (!auth || auth.length < 16) return null;
      let uid = h['uid'] || h['x-uid'] || '';
      const um = URL_S.match(/\/user\/(\d{5,})/) || URL_S.match(/[?&]uid=([^&\s]+)/)
              || (BODY || '').match(/[?&]uid=([^&\s]+)/);
      if (um) uid = um[1];
      if (!uid) {
        try { const j = JSON.parse(BODY || '{}'); if (j.uid) uid = String(j.uid); } catch (e) {}
      }
      if (!uid) return null;
      return uid.trim() + '##' + auth;
    }
    case 'jdfls': {
      // 健达福利社 jdfls.js：ck.split('&') -> [0] 送 PROJECT-ID 头, [1] 送 KUMI-TOKEN 头
      // 注意头部注释写「KUMI-TOKEN&PROJECT-ID」与代码实际顺序相反，此处按代码实际顺序 [0]=PROJECT-ID
      const pid = h['project-id'] || '';
      const kt  = h['kumi-token'] || '';
      if (!pid || !kt) return null;
      return pid.trim() + '##' + kt.trim();
    }
    case 'htmwg': {
      // 海天美味馆 htmwg.js：ck.split('&') -> [0]=Authorization, [1]=uuid
      const auth = (h['authorization'] || '').replace(/^Bearer\s+/i, '').trim();
      if (!auth || auth.length < 16) return null;
      let uv = h['uuid'] || h['x-uuid'] || '';
      const um = URL_S.match(/[?&]uuid=([^&\s]+)/) || (BODY || '').match(/"uuid"\s*:\s*"([A-Za-z0-9_-]{8,})"/);
      if (um) uv = um[1];
      if (!uv) return null;
      return auth + '##' + uv.trim();
    }
    // ============ 2026-12-16 P0 批次（12 个青龙脚本）============
    case 'cfmoto': {
      // 春风摩托新脚本 cfmoto_checkin.py：读 CFMOTO_COOKIE（整段 Cookie 头，每行一个账号，接受裸 ticket 或含 ticket= 的完整 Cookie）
      const ck = (h['cookie'] || '').trim().replace(/[\r\n]+/g, '');
      if (!ck) return null;
      if (!/ticket=/.test(ck)) return null;
      return ck;
    }
    case 'aliyun': {
      // 阿里云社区 aliyun_web.js：整段 Cookie（多账号 @ 分隔），必须带登录态字段
      const ck = (h['cookie'] || '').trim();
      if (!ck) return null;
      if (!/(?:^|;\s*)(?:login_aliyunid|login_aliyunid_ticket|tfstk|csrf|login_aliyunid_pk)=/.test(ck)) return null;
      return ck.replace(/[\r\n]+/g, '');
    }
    case 'ningji': {
      // 柠季 ningji.js：请求头 x-token + campaignid（可选）+ 响应体 data.userInfo.cardInfo.cardId
      if (LOWURL.indexOf('/campaign/display') === -1) return null;
      const t = (h['x-token'] || '').trim();
      if (!t || t.length < 16) return null;
      let cardId = '';
      try {
        const j = JSON.parse(RESP_BODY || '{}');
        cardId = String((((j.data || {}).userInfo || {}).cardInfo || {}).cardId || '');
      } catch (e) {}
      if (!cardId) return null;
      const campaignId = (h['campaignid'] || '').trim();
      const o = { cardId: cardId, campaignId: campaignId, token: t };
      return JSON.stringify(o);
    }
    case 'geely': {
      // 吉利汽车 geely.js：请求头 token + devicesn → geely_val={"token":"..","devicesn":".."}
      const t = (h['token'] || h['authorization'] || '').replace(/^Bearer\s+/i, '').trim();
      const d = (h['devicesn'] || '').trim();
      if (!t || !d || t.length < 8) return null;
      return JSON.stringify({ token: t, devicesn: d });
    }
    case 'volvo': {
      // 沃尔沃 volvo.js：响应体 data.refreshToken → volvo_val={"refreshToken":".."}
      let rt = '';
      try { rt = String(((JSON.parse(RESP_BODY || '{}')).data || {}).refreshToken || ''); } catch (e) {}
      if (!rt) { const m = URL_S.match(/refreshToken=([^&\s]+)/); if (m) rt = m[1]; }
      if (!rt || rt.length < 16) return null;
      return JSON.stringify({ refreshToken: rt });
    }
    case 'zeekr': {
      // 极氪新脚本 zeekr_0001_all.js：读 ZEEKR_TOKEN（每行 `Bearer eyJ...`，多账号换行）
      // 抓 api-gw-toc.zeekrlife.com 全路径（/zeekrlife-mp-val|mkt|sic/... 等）请求头 authorization 原样
      const a = (h['authorization'] || '').trim();
      if (!a || a.length < 20) return null;
      return a;
    }
    case 'xxcd': {
      // 星星充电新脚本 xxcd.py：读 startoken（把 Authorization 头原样填入，脚本不加 Bearer）
      // 抓 gateway.starcharge.com 全路径（/apph5/webApiV2/starPoint/sign 等）请求头 authorization
      const jwt = (h['authorization'] || '').trim();
      if (!jwt || jwt.length < 20) return null;
      return jwt;
    }
    case 'qidian': {
      // 起点阅读 task_fbfb17a0.py：读 QIDIAN_ACCOUNTS（每行 `QDSign|Cookie`，仅首个竖线分割，Cookie 可含 |）
      const q = (h['qdsign'] || '').trim();
      const ck = (h['cookie'] || '').trim();
      if (!q || !ck) return null;
      if (/[^\x21-\x7e]/.test(q) || /^[A-Za-z0-9+/=_-]{40,}$/.test(q) === false) return null;
      if (/[\r\n]/.test(ck) || ck.indexOf('=') === -1) return null;
      return q + '|' + ck;
    }
    case 'chevrolet': {
      // 雪佛兰 chevrolet.js：读 CHEVROLET_ACCOUNTS（每行一个 cpctoken，可打印 ASCII 校验）
      const t = (h['cpctoken'] || '').trim();
      if (!t || t.length < 8) return null;
      if (/[^\x20-\x7e\x80-\xff]/.test(t)) return null;
      return t;
    }
    case 'opposhop': {
      // OPPO 商城 sudojia_opposhop.js：读 OPPOSHOP_ACCOUNTS（每行 `User-Agent|Cookie`，仅首个竖线分割，均须可打印 ASCII）
      const ua = (h['user-agent'] || '').trim();
      const ck = (h['cookie'] || '').trim();
      if (!ua || !ck) return null;
      if (/[^\x20-\x7e]/.test(ua) || /[^\x20-\x7e]/.test(ck)) return null;
      if (!/(?:^|;\s*)[^=;\s]+=[^;]*/.test(ck)) return null;
      return ua + '|' + ck;
    }
    case 'manga': {
      // 哔哩哔哩漫画 Manga.js：BILI_COMICS_CHECKIN={"account":{"<x-bili-mid>":{"cookie":"SESSDATA=..","access_key":".."}}}
      const uid = (h['x-bili-mid'] || '').trim();
      if (!uid) return null;
      const ckRaw = h['cookie'] || '';
      const cm = ckRaw.split(/(SESSDATA=[a-zA-Z0-9%_-]+)/)[1] || '';
      const am = URL_S.match(/access_key=([a-zA-Z0-9_-]+)/);
      const ak = am ? am[1] : '';
      if (cm.indexOf('SESSDATA=') === -1 && !ak) return null;
      const acc = {};
      if (cm) acc.cookie = cm;
      if (ak) acc.access_key = ak;
      return JSON.stringify({ account: { [uid]: acc } });
    }
    case 'jhsh': {
      // 建行生活 jhsh_checkIn.js：A3341A038 存 body+MID 到 JHSH_BODY；autoLogin 存 {DeviceId,MBCUserAgent,Body} 到 JHSH_LOGIN_INFO
      if (/A3341A038/.test(URL_S)) {
        if (!BODY) return null;
        let b = BODY;
        try { const j = JSON.parse(BODY); if (h['mid']) j.MID = h['mid']; b = JSON.stringify(j); } catch (e) {}
        return 'BODY###' + b;
      }
      if (/autoLogin/i.test(URL_S)) {
        const dev = h['deviceid'] || '', ua = h['mbc-user-agent'] || '';
        if (!dev || !ua || !BODY) return null;
        return 'LOGIN###' + JSON.stringify({ DeviceId: dev, MBCUserAgent: ua, Body: BODY });
      }
      return null;
    }
    case 'aeon': {
      // 永旺 aeon_sign.js：响应体 data{mobile,token,nickname} → aeon_data JSON 数组 [{mobile,token,nickname}]
      let d = null;
      try { d = (JSON.parse(RESP_BODY || '{}')).data || null; } catch (e) {}
      if (!d) return null;
      const mobile = String(d.mobile || d.phone || '').trim();
      const token = String(d.token || d.accessToken || '').trim();
      if (!mobile || !token) return null;
      return JSON.stringify({ mobile: mobile, token: token, nickname: String(d.nickname || '') });
    }
    case 'wdzhsy': {
      // 万达智慧商业 wdzhsy.js：请求头 wic-member-token + 响应体 data.userId → wdzhsy_token JSON 数组 [{userId,token}]
      const t = (h['wic-member-token'] || '').trim();
      if (!t) return null;
      let uid = '';
      try { uid = String(((JSON.parse(RESP_BODY || '{}')).data || {}).userId || ''); } catch (e) {}
      if (!uid) return null;
      return JSON.stringify({ userId: uid, token: t });
    }
    default: return null;
  }
}

function getCfg() {
  // 参数来源优先级：① Loon 插件 [Argument]（脚本以 $argument 对象收到）
  // ② 同名为 key 的持久化 ③ 旧版 QL_QLURL / QL_QLTOKEN
  const arg = (typeof $argument === 'object' && $argument) ? $argument : {};
  const a = (typeof $argument === 'string') ? $argument : '';
  const kv = {};
  if (a) { a.split('&').forEach(function (p) { const i = p.indexOf('='); if (i > 0) kv[p.slice(0, i)] = p.slice(i + 1); }); }
  const rd = function (k, old) {
    const v = arg[k] !== undefined && arg[k] !== null ? String(arg[k]) : (kv[k] !== undefined ? kv[k] : '');
    return v || $persistentStore.read(k) || (old ? $persistentStore.read(old) : '') || '';
  };
  return {
    url: rd('ql_url', 'QL_QLURL').replace(/\/+$/, ''),
    token: rd('ql_token', 'QL_QLTOKEN'),
  };
}

// ---------- 青龙 OpenAPI ----------
function qlRequest(cfg, path, method, body, cb) {
  const opt = { url: cfg.url + path, headers: { 'Authorization': 'Bearer ' + cfg.token, 'Content-Type': 'application/json' }, timeout: 10000 };
  if (body) { opt.body = JSON.stringify(body); }
  $httpClient[method](opt, (err, resp, data) => cb(err, resp, data));
}

// client_id:client_secret 或直接 token
function resolveToken(cfg, cb) {
  if (cfg.token.indexOf(':') === -1) return cb(cfg.token);
  const [id, sec] = cfg.token.split(':');
  $httpClient.get({ url: cfg.url + '/open/auth/token?client_id=' + encodeURIComponent(id) + '&client_secret=' + encodeURIComponent(sec), timeout: 10000 },
    (err, resp, data) => {
      if (err || resp.status !== 200) return cb(null);
      try { cb(JSON.parse(data).data.token); } catch (e) { cb(null); }
    });
}

function pushToQinglong(item, cb) {
  const cfg = getCfg();
  if (!cfg.url || !cfg.token) return cb('未配置 ql_url/ql_token，仅存本地');
  // 数据源统一取本地存储；与青龙现有值按「身份键」合并，无新增则不发写请求
  const local = $persistentStore.read('QLCK_' + item.env) || '';
  if (!local) return cb(null);
  resolveToken(cfg, (tk) => {
    if (!tk) return cb('获取青龙 token 失败（检查凭证）');
    cfg.token = tk;
    // 拆分型变量（如 NETEASE_NEWS -> NETEASE_NEWS_COOKIE + NETEASE_NEWS_BODY）：逐目标 upsert 后回调
    const rule = SPLIT_RULES[item.env];
    if (item.jsonMode) return pushJsonEnv(cfg, item, local, cb);
    if (item.env === 'JHSH') {
      const lines = local.split('\n');
      const bodies = [], logins = [];
      lines.forEach((ln) => {
        if (ln.indexOf('BODY###') === 0) bodies.push(ln.slice(7));
        else if (ln.indexOf('LOGIN###') === 0) logins.push(ln.slice(8));
      });
      const tasks = [];
      if (bodies.length) tasks.push({ n: 'JHSH_BODY', v: bodies.join('|') });
      if (logins.length) tasks.push({ n: 'JHSH_LOGIN_INFO', v: logins.join('|') });
      if (!tasks.length) return cb(null);
      (function next(i) {
        if (i >= tasks.length) return cb(null);
        const t = tasks[i++];
        upsertEnvValue(cfg, t.n, t.v, '|', (err) => { if (err) return cb(err); next(i); });
      })(0);
      return;
    }
    if (rule) {
      // joinSep 模式（单目标多字段）：每个账号的 pairSep 段用 joinSep 拼成一个值，多账号再用 sep 连接
      // 例：美的 wx_midea -> cookie#ucAccessToken；顾家 gjjj -> identityValue&openid&unionid
      if (rule.jsonArray && rule.targets.length === 1) {
        // 途虎 TUHU_TOKEN：青龙变量是 JSON 数组字符串 ["tok1","tok2"]，脚本 $.toObj 解析；按 token 去重合并
        const accs = local.split(rule.localSep).map((s) => s.trim()).filter((s) => s && !/^TO_BE_FILLED$/i.test(s));
        if (!accs.length) return cb(null);
        return mergeJsonArrayEnv(cfg, rule.targets[0], accs, cb);
      }
      if (rule.joinSep && rule.targets.length === 1) {
        const accs = [];
        local.split(rule.localSep).filter((s) => s).forEach((line) => {
          const parts = line.split(rule.pairSep).map((x) => x.trim()).filter((x) => x);
          if (parts.length) accs.push(parts.join(rule.joinSep));
        });
        if (!accs.length) return cb(null);
        return upsertEnvValue(cfg, rule.targets[0], accs.join(rule.sep), rule.sep, cb);
      }
      const auths = [], devs = [];
      local.split(rule.localSep).filter((s) => s).forEach((line) => {
        const idx = line.indexOf(rule.pairSep);
        if (idx === -1) { auths.push(line); devs.push(''); }
        else { auths.push(line.slice(0, idx).trim()); devs.push(line.slice(idx + rule.pairSep.length).trim()); }
      });
      const targets = [];
      if (auths.length) targets.push({ name: rule.targets[0], value: auths.join(rule.sep) });
      if (devs.some((d) => d)) targets.push({ name: rule.targets[1], value: devs.join(rule.sep) });
      if (!targets.length) return cb(null);
      (function next(i) {
        if (i >= targets.length) return cb(null);
        const t = targets[i++];
        upsertEnvValue(cfg, t.name, t.value, rule.sep, (err) => { if (err) return cb(err); next(i); });
      })(0);
      return;
    }
    upsertEnvValue(cfg, item.env, local.split(item.lsep || '@@').join(item.sep), item.sep, (err) => {
      // 头条极速版附加：青龙 jrttjsb.js 还需要 jrttjsbUA（多账号时 UA 也用 @ 分隔，与 Cookie 序号对齐；
      // 单账号只存一条 UA，多账号则重复/拼接同一 UA 即可，脚本按 userIdx%UAcount 取）
      if (item.env === 'jrttjsbHeader') {
        const ua = ($persistentStore.read('QLCK_jrttjsbUA') || '').trim();
        if (ua) {
          const n = local.split(item.lsep || '@@').filter((s) => s).length || 1;
          const uas = [];
          for (let i = 0; i < n; i++) uas.push(ua);
          return setEnvValue(cfg, 'jrttjsbUA', uas.join('@'), '头条极速版UA（Loon自动抓取）', () => cb(err));
        }
      }
      cb(err);
    }, (x) => normalizeValue(item, x));
  });
}

// JSON 字符串数组型变量合并（TUHU_TOKEN：["tok1","tok2"]）；远端已有同 token 不重复追加
function mergeJsonArrayEnv(cfg, name, tokens, cb) {
  qlRequest(cfg, '/open/envs?searchValue=' + name, 'get', null, (e1, r1, d1) => {
    let list = [];
    try { list = JSON.parse(d1).data || []; } catch (ex) {}
    const target = list.find((x) => x.name === name);
    const remoteRaw = target ? (target.value || '').trim() : '';
    const arr = [];
    if (remoteRaw) {
      try { const a = JSON.parse(remoteRaw); if (Array.isArray(a)) a.forEach((x) => { if (typeof x === 'string' && x) arr.push(x); }); } catch (e) {}
    }
    const have = new Set(arr);
    tokens.forEach((t) => { if (!have.has(t)) { arr.push(t); have.add(t); } });
    const merged = JSON.stringify(arr);
    if (target && remoteRaw === merged) return cb(null);
    if (!target) {
      return qlRequest(cfg, '/open/envs', 'post', [{ name: name, value: merged, remarks: 'Loon抓包' }], (e2) => cb(e2 ? '创建变量失败' : null));
    }
    qlRequest(cfg, '/open/envs', 'put', { id: target.id, name: name, value: merged, remarks: target.remarks || 'Loon抓包' }, (e3) => cb(e3 ? '更新变量失败' : null));
  });
}

// 直接设定青龙变量为固定值（不做多账号合并；用于 UA 这类随账号数生成的值）
function setEnvValue(cfg, name, value, remarks, cb) {
  qlRequest(cfg, '/open/envs?searchValue=' + name, 'get', null, (e1, r1, d1) => {
    let list = [];
    try { list = JSON.parse(d1).data || []; } catch (ex) {}
    const target = list.find((x) => x.name === name);
    if (!target) {
      return qlRequest(cfg, '/open/envs', 'post', [{ name: name, value: value, remarks: remarks || 'Loon抓包' }], (e2) => cb(e2 || null));
    }
    if ((target.value || '') === value) return cb(null);
    qlRequest(cfg, '/open/envs', 'put', { id: target.id, name: name, value: value, remarks: target.remarks || remarks || 'Loon抓包' }, (e3) => cb(e3 || null));
  });
}

// JSON 型变量推送（cfmoto/aeon/wdzhsy 为 JSON 数组；Manga 为 {account:{uid:{...}}}；geely/volvo/zeekr 为单对象）
// 与青龙现有 JSON 按身份键合并：已有同键则跳过，不覆盖（新值由值级自愈在本地覆盖后再推）
function pushJsonEnv(cfg, item, local, cb) {
  const name = item.env;
  qlRequest(cfg, '/open/envs?searchValue=' + name, 'get', null, (e1, r1, d1) => {
    let list = [];
    try { list = JSON.parse(d1).data || []; } catch (ex) {}
    const target = list.find((x) => x.name === name);
    const remoteRaw = target ? (target.value || '').trim() : '';
    const localLines = local.split('\n').map((s) => s.trim()).filter((s) => s && !/^TO_BE_FILLED$/i.test(s));
    if (!localLines.length) return cb(null);
    let merged; let changed = false;
    if (item.jsonMode === 'manga') {
      const remote = {};
      try { Object.assign(remote, (JSON.parse(remoteRaw) || {}).account || {}); } catch (e) {}
      localLines.forEach((ln) => {
        try {
          const a = (JSON.parse(ln) || {}).account || {};
          Object.keys(a).forEach((uid) => { remote[uid] = Object.assign({}, remote[uid] || {}, a[uid]); changed = true; });
        } catch (e) {}
      });
      merged = JSON.stringify({ account: remote });
    } else if (item.jsonMode === 'array') {
      const arr = [];
      try { const a = JSON.parse(remoteRaw); if (Array.isArray(a)) arr.push(...a); } catch (e) {}
      const key = item.identKey || 'id';
      const have = new Set(arr.map((x) => String(x && x[key])));
      localLines.forEach((ln) => {
        try {
          const o = JSON.parse(ln);
          const k = String(o && o[key]);
          if (k && k !== 'undefined' && !have.has(k)) { arr.push(o); have.add(k); changed = true; }
        } catch (e) {}
      });
      merged = JSON.stringify(arr);
    } else {
      // 单对象（geely/volvo/zeekr）：只保留本地最新一个对象
      try { merged = JSON.stringify(JSON.parse(localLines[localLines.length - 1])); changed = (remoteRaw !== merged); } catch (e) { return cb(null); }
      if (remoteRaw && remoteRaw !== merged) changed = true;
    }
    if (!changed && target) return cb(null);
    if (!target) {
      return qlRequest(cfg, '/open/envs', 'post', [{ name: name, value: merged, remarks: 'Loon抓包' }], (e2) => cb(e2 ? '创建变量失败' : null));
    }
    if (remoteRaw === merged) return cb(null);
    qlRequest(cfg, '/open/envs', 'put', { id: target.id, name: name, value: merged, remarks: target.remarks || 'Loon抓包' }, (e3) => cb(e3 ? '更新变量失败' : null));
  });
}

// 按身份键合并 upsert 单个青龙变量（capture 与 sync 共用逻辑）
function upsertEnvValue(cfg, name, value, sep, cb, identFn) {
  qlRequest(cfg, '/open/envs?searchValue=' + name, 'get', null, (e1, r1, d1) => {
    let list = [];
    try { list = JSON.parse(d1).data || []; } catch (ex) {}
    const target = list.find((x) => x.name === name);
    const remoteVal = target ? (target.value || '') : '';
    // 过滤青龙里的占位值（TO_BE_FILLED），否则占位会被当成一个「账号」与新抓到的值叠加；
    // 顺丰 sfsyUrl 额外清洗：旧版插件推上去的整段 Cookie（埋点碎片）/「请重新抓包」占位段一并丢弃，避免永远残留在环境变量里
    const clean = (name === 'sfsyUrl') ? isSfsyValidPart : (() => true);
    const remoteParts = remoteVal ? remoteVal.split(sep).filter((s) => s && !/^TO_BE_FILLED$/i.test(s.trim()) && clean(s)) : [];
    const localParts = value.split(sep).filter((s) => s && clean(s));
    // identFn 提供时按「身份键」合并（同账号轮换只覆盖该行，不再无限追加）；
    // 未提供则退回整值比对（保持老行为，其它 App 不受影响）
    const keyOf = identFn || ((x) => String(x).trim());
    const remoteKeys = remoteParts.map(keyOf);
    const merged = remoteParts.slice();
    let changed = false;
    localParts.forEach((s) => {
      const k = keyOf(s);
      const i = remoteKeys.indexOf(k);
      if (i === -1) {
        remoteKeys.push(k);
        merged.push(s);
        changed = true;
      } else if (String(merged[i]).trim() !== String(s).trim()) {
        merged[i] = s;   // 同账号新值（token 轮换）→ 覆盖原行
        changed = true;
      }
    });
    if (!target) {
      qlRequest(cfg, '/open/envs', 'post', [{ name: name, value: localParts.join(sep), remarks: 'Loon抓包' }], (e2) => cb(e2 ? '创建变量失败' : null));
    } else if (!changed) {
      return cb(null); // 青龙已有全部账号且值一致，无需写
    } else {
      qlRequest(cfg, '/open/envs', 'put', { id: target.id, name: name, value: merged.join(sep), remarks: target.remarks || 'Loon抓包' }, (e3) => cb(e3 ? '更新变量失败' : null));
    }
  });
}

// 命中域名但没提取到凭证时给一次提示（Loon 脚本每次独立执行，节流状态只能存持久化；5 分钟一次防骚扰）
function throttleNotify(item, reason) {
  // 2026-12-13 按需求屏蔽「未捕获凭证」通知（命中域名但请求里没凭证时不再打扰）；如需恢复删除下面的 return 即可
  return;
  const key = 'QLMISS_' + item.env; // 与成功通知的 QLNOTIFY_ 分离，避免互相挤占节流窗口
  const last = parseInt($persistentStore.read(key) || '0', 10);
  const now = Date.now();
  if (now - last < 5 * 60 * 1000) return;
  $persistentStore.write(String(now), key);
  $notification.post('🟡 检测到 ' + item.label + ' 请求', '未捕获凭证：' + reason, '未登录请先登录一次；已登录仍反复出现请反馈');
}

// ---------- 值规范化：消除同一账号不同请求间的无关抖动 ----------
// 目标：同一账号的值应当稳定可比（哈啰 city/ad 随定位变、部分 App token 带时间戳后缀）
function normalizeValue(item, v) {
  if (item.type === 'hellobike') return v.split('#')[0];      // 哈啰：token 段判重（city/ad 不参与）
  if (item.type === 'sfsy') {                                  // 顺丰：按 _login_mobile_ 手机号判重（同账号 sessionId 轮换/换设备只留 1 槽）
    const m = v.match(/_login_mobile_=([^;\s]+)/);
    return m ? 'sf:' + m[1] : v;
  }
  if (item.type === 'moto')     return v.split('#')[1] || v;  // 摩托范：token#uid，按 uid 判重（同账号换 token 覆盖原槽）
  if (item.type === 'pppark')   return v.split('#')[0] || v;  // PP停车：手机号#token，按手机号判重
  if (item.type === 'jdwskey')  {                              // 京东：pin=xxx;wskey=yyy; 按 pin 判重（兼容旧 @@ 格式）
    const m = v.match(/pin=([^;]+)/);
    if (m) return m[1];
    return v.split('@@')[0];
  }
  if (item.type === 'pdd')      return v;                     // 多多：PDDAccessToken 本身即身份
  if (item.type === 'jrtt')     { const m = v.match(/install_id=([^;@]+)/); return m ? m[1] : v; } // 头条极速版：install_id 判重（同安装=同账号位）
  if (item.type === 'shuqi')    { const m = v.match(/user_id=([^;@]+)/i);   return m ? m[1] : v; } // 书旗：user_id 判重
  if (item.type === 'amap')     { try { const j = JSON.parse(v); return j.userId || j.sessionid || v; } catch (e) { return v; } } // 高德：userId 判重（sessionid 轮换走槽位覆盖）
  if (item.type === 'xmly')     { const m = v.match(/1&_token=([^;]+)/); return m ? m[1] : v; } // 喜马拉雅：1&_token 判重
  if (item.type === 'workbuddy') {
    // 同一账号换 AT 只留 1 槽：优先 ## 后的 uid，其次 JWT 的 sub / preferred_username
    const seg = v.split('##');
    if (seg[1]) return seg[1];
    const jp = wbJwtPayload(seg[0]);
    if (jp) return String(jp.sub || jp.preferred_username || v);
    return v;
  }
  if (item.type === 'workbuddyrt') {
    // 手机号:AT:RT → 取 JWT sub 做身份（手机号可能缺失，故先找含 '.' 的段当 AT）
    const segs = v.split(':');
    const atSeg = segs.find((x) => x.indexOf('.') !== -1) || v;
    const jp = wbJwtPayload(atSeg) || {};
    return String(jp.sub || segs[0] || v);
  }
  if (item.type === 'xdm')      { return v; }                                                 // 小豆苗：token 本身即身份
  if (item.env === 'SMZDM_COOKIE') { const m = v.match(/smzdm_id=(\d+)/); if (m) return m[1]; }  // 什么值得买：只看 smzdm_id，同一账号不同 Cookie 串/编码变体只保留 1 段
  // ===== 2026-12-16 P0 批次身份键（按新签到脚本变量格式对齐） =====
  if (item.type === 'aeon' || item.type === 'wdzhsy') {
    try { const j = JSON.parse(v); return String(j[item.identKey] || v); } catch (e) { return v; }
  }
  if (item.type === 'cfmoto')      { const m = v.match(/(?:^|;\s*)ticket=([^;]+)/); return m ? m[1] : v; } // 春风：Cookie 里的 ticket
  if (item.type === 'ningji')      { try { return String(JSON.parse(v).cardId || v); } catch (e) { return v; } }
  if (item.type === 'manga')       { try { return Object.keys(JSON.parse(v).account || {})[0] || v; } catch (e) { return v; } }
  if (item.type === 'xxcd')        { return v; }   // 星星充电 startoken：Authorization 整值即身份（换 token 覆盖）
  if (item.type === 'ctrip')       { return v; }   // 携程 CTRIP_AUTH：auth 整值即身份（轮换由值级自愈覆盖）
  if (item.type === 'tuhu')        { return v; }   // 途虎 TUHU_TOKEN：token 整值（每行一个）
  if (item.type === 'qidian')      { const i = v.indexOf('|'); return i === -1 ? v : v.slice(i + 1); } // 起点：| 后 Cookie 段
  if (item.type === 'chevrolet')   { return v; }   // 雪佛兰：cpctoken 整值
  if (item.type === 'opposhop')    { const i = v.indexOf('|'); return i === -1 ? v : v.slice(i + 1); } // OPPO：| 后 Cookie 段
  if (item.type === 'ninebot')     { const p = v.split('##'); return p[1] || v; } // 九号：## 后 deviceId
  if (item.env === 'ZIPPO_ACCOUNTS') {
    // Zippo：整值归一（bearer 前缀统一 Bearer 后判重）
    return v.replace(/^bearer\s+/i, 'Bearer ');
  }
  if (item.env === 'ZEEKR_TOKEN') {
    // 极氪：JWT payload 的 sub 是 JSON 字符串，内含 accountInfoDTO.accountId（可能是超 2^53 的大整数，需先加引号再 parse）
    try {
      const parts = String(v).split('.');
      if (parts.length >= 2) {
        let seg = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        while (seg.length % 4) seg += '=';
        const raw = _b64d(seg).replace(/("accountId"\s*:\s*)(\d+)/g, '$1"$2"');
        const jp = JSON.parse(raw);
        if (jp && jp.sub) {
          const sj = typeof jp.sub === 'string' ? JSON.parse(jp.sub) : jp.sub;
          const aid = sj && sj.accountInfoDTO && sj.accountInfoDTO.accountId;
          if (aid !== undefined && aid !== null && String(aid)) return String(aid);
        }
      }
    } catch (e) {}
    return v;
  }
  if (item.env === 'WEILAI_TOKEN') {
    // 蔚来：值格式 `备注|Bearer token`（可无备注）→ 取 token 段判重
    const i = v.indexOf('|');
    return (i === -1 ? v : v.slice(i + 1)).replace(/^Bearer\s+/i, '').trim() || v;
  }
  if (item.env === 'aliyunWeb_data' || item.type === 'aliyun') { const m = v.match(/(?:^|;\s*)login_aliyunid=([^;\s]+)/); return m ? m[1] : v; }
  if (item.type === 'geely' || item.type === 'volvo') return '__SINGLE__'; // 单账号 JSON：永远只保留 1 槽
  if (item.type === 'jhsh')        { const i = v.indexOf('###'); return i === -1 ? v : v.slice(0, i); } // BODY / LOGIN 各只留 1 槽
  // 小程序多字段（本地 value 里用 ## 分隔）：取每账号唯一的那一段做身份，避免 token 轮换被当成新账号反复追加
  if (item.type === 'wxmidea')  { const m = v.match(/uid=([^;\s]+)/); return m ? m[1] : v; }   // 美的：Cookie 里的 uid
  if (item.type === 'jdfls')    { const p = v.split('##'); return p[1] || v; }                   // 健达：KUMI-TOKEN（PROJECT-ID 是全账号共用项目号，不能判重）
  if (item.type === 'gjjj' || item.type === 'fsinstax' || item.type === 'htmwg') { return v.split('##')[0] || v; } // 顾家 identityValue / instax uid / 海天 Authorization
  if (item.ident) return identKey(item, v);                   // 配置 ident 正则取稳定段判重（九号 deviceId、京东 pt_pin）
  return v;                                                   // 默认整段值即身份（轮换型 token 完整值比对，known 恒 false，靠 rotation 覆盖）
}

// 稳定身份提取（known 判重用）：有捕获组取组1，否则取整个匹配
function identKey(item, v) {
  const m = v.match(new RegExp(item.ident));
  if (!m) return v;
  return m[1] !== undefined ? m[1] : m[0];
}

// 轮换键提取（rotation 判定用）：有捕获组取组1，否则取整个匹配；未配置返回原值
function rotKey(item, v) {
  if (!item.rotKey) return v;
  const m = v.match(new RegExp(item.rotKey));
  if (!m) return v;
  return m[1] !== undefined ? m[1] : m[0];
}

// ---------- 主逻辑 ----------
// 调试自检：QL_DEBUG=1 时，即使没命中规则也会打印，用于区分
//   「请求没进脚本（MitM/证书没生效）」 vs 「进了但规则没覆盖这条 URL」
const DEBUG = ['1', 'true', 'on'].indexOf(($persistentStore.read('QL_DEBUG') || '').toLowerCase()) !== -1;

(function main() {
  const hit = MAP.find((m) => m.domains.some((d) => LOWURL.indexOf(d.toLowerCase()) !== -1));
  if (!hit) {
    if (DEBUG) {
      console.log('[QLCapture][DEBUG] 请求已进入脚本但未命中规则 url=' + URL_S.slice(0, 200));
      $notification.post('\ud83d\udd0d 未命中规则（请求已进脚本）', URL_S.slice(0, 80), '说明 MitM 正常，缺的是规则覆盖');
    }
    return $done({});
  }
  if (DEBUG) console.log('[QLCapture][DEBUG] 命中 ' + hit.label + ' type=' + hit.type + ' url=' + URL_S.slice(0, 160));
  const value = pickValue(hit);
  if (!value) {
    console.log('[QLCapture] \u547d\u4e2d ' + hit.label + ' \u4f46\u672a\u63d0\u53d6\u5230\u51ed\u8bc1 url=' + URL_S.slice(0, 120));
    if (!hit.silent) throttleNotify(hit, '\u8be5\u8bf7\u6c42\u672a\u643a\u5e26/\u672a\u89e3\u6790\u51fa\u51ed\u8bc1\uff0c\u591a\u534a\u662f\u672a\u767b\u5f55');
    return $done({});
  }

  // 头条极速版：青龙脚本 jrttjsb.js 需要 UA 变量，同请求顺手捕获（iOS 必须用自己的 UA）
  if (hit.type === 'jrtt') {
    const ua = (HDRS['User-Agent'] || HDRS['user-agent'] || '').trim();
    if (ua && $persistentStore.read('QLCK_jrttjsbUA') !== ua) $persistentStore.write(ua, 'QLCK_jrttjsbUA');
  }

  const now = Date.now();
  const ident = normalizeValue(hit, value);       // 身份键：判断是否同一个账号
  const storeKey = 'QLCK_' + hit.env;
  const LSEP = hit.lsep || '@@';                  // 本地多账号分隔符（默认 @@；京东值内含 @@，改用 \n）
  const old = $persistentStore.read(storeKey) || '';
  // 顺丰：本地旧数据里若混有旧版插件整段 Cookie 碎片/「请重新抓包」占位，直接扔掉（否则会永久占着一个假账号槽）
  const rawOldParts = old ? old.split(LSEP) : [];
  const oldParts = rawOldParts.filter((s) => hit.type !== 'sfsy' || isSfsyValidPart(s));
  const cleaned = oldParts.length !== rawOldParts.length;
  if (cleaned) $persistentStore.write(oldParts.join(LSEP), storeKey);   // 清洗结果落盘，后续推送不再带脏段
  const oldIdents = oldParts.map((s) => normalizeValue(hit, s));
  const known = oldIdents.indexOf(ident) !== -1;

  // ================= 账号槽位机制（无时间窗口） =================
  // 旧时间窗口方案的问题：先抓到错误值、后抓到正确值，一旦跨窗口就永久留下坏值。
  // 改为槽位：同一「槽位键」= 同一个账号位，新值永远覆盖同槽位旧值（先错后对自愈，与时间无关）。
  //
  // 三层身份，从稳到动：
  //   ident  稳定身份键（normalizeValue）：pt_pin、deviceId、哈啰 token、默认整段值
  //          -> 决定 known 判重：命中即已捕获过该账号
  //   slot   槽位键：配置了 rotKey 的 App 用 rotKey（美团 Ag 前缀=一个账号、滴滴 uid 段），
  //          其余 App 用 ident。同槽位 -> 覆盖该条（token 轮换/先错后对都走这里，账号数不变）
  //   value  原始值：同身份不同值 -> 值级自愈覆盖（refresh 场景，静默）
  function slotOf(v) { return hit.rotKey ? rotKey(hit, v) : normalizeValue(hit, v); }

  if (known) {
    const i = oldIdents.indexOf(ident);
    if (oldParts[i] !== value) {
      // 值级自愈：同账号凭证刷新，静默覆盖（账号数不变，由后台 cron 同步青龙）
      oldParts[i] = value;
      $persistentStore.write(oldParts.join(LSEP), storeKey);
    }
    // 顺丰：已知账号的重复请求也允许「补推一次」——用于把青龙里旧版插件留下的整段 Cookie 脏值清干净
    // （upsertEnvValue 会清洗远端脏段；无变化则不会写。7 天内只补推一次，避免高频请求青龙）
    const CLN_KEY = 'QLSFSYCLN';
    const needCleanPush = hit.type === 'sfsy' && now - parseInt($persistentStore.read(CLN_KEY) || '0', 10) > 7 * 24 * 60 * 60 * 1000;
    if (cleaned || needCleanPush) {
      if (now - parseInt($persistentStore.read('QLPUSH_' + hit.env) || '0', 10) > 10 * 60 * 1000) {
        $persistentStore.write(String(now), 'QLPUSH_' + hit.env);
        pushToQinglong(hit, (err) => {
          if (!err) $persistentStore.write(String(now), CLN_KEY);
          $done({});
        });
        return;
      }
    }
    return $done({});
  }

  const slot = slotOf(value);
  const slotIdx = oldParts.map((s) => slotOf(s)).indexOf(slot);

  // 推送节流：同一 App 10 分钟内最多推 1 次青龙（防高频触发限流）
  const PT = 10 * 60 * 1000;
  const pushOk = now - parseInt($persistentStore.read('QLPUSH_' + hit.env) || '0', 10) > PT;
  // 通知节流：同一 App 2 小时内最多提醒 1 次
  const NT = 2 * 60 * 60 * 1000;
  const cntKey = 'QLNOTIFY_' + hit.env;
  const notifyOk = now - parseInt($persistentStore.read(cntKey) || '0', 10) > NT;

  if (slotIdx !== -1) {
    // 同槽位：同一账号的凭证轮换/修正 -> 覆盖该账号位（先错后对自愈，无窗口限制）
    oldParts[slotIdx] = value;
    $persistentStore.write(oldParts.join(LSEP), storeKey);
    if (pushOk) {
      $persistentStore.write(String(now), 'QLPUSH_' + hit.env);
      pushToQinglong(hit, (err) => {
        if (notifyOk) {
          $persistentStore.write(String(now), cntKey);
          $notification.post('\ud83d\udd04 ' + hit.label + ' 凭证已更新', err ? '青龙推送失败：' + err : 'token 轮换，覆盖账号#' + (slotIdx + 1) + '（青龙已同步）', value.length > 24 ? value.slice(0, 24) + '…' : value);
        }
        $done({});
      });
    } else {
      if (notifyOk) {
        $persistentStore.write(String(now), cntKey);
        $notification.post('\ud83d\udd04 ' + hit.label + ' 凭证已更新', 'token 轮换，覆盖账号#' + (slotIdx + 1), '稍后由定时同步兜底推送青龙');
      }
      $done({});
    }
    return;
  }

  // 真正的新账号：追加存储
  const arr = oldParts.concat([value]);
  $persistentStore.write(arr.join(LSEP), storeKey);
  const idx2 = arr.length;
  if (pushOk) {
    $persistentStore.write(String(now), 'QLPUSH_' + hit.env);
    pushToQinglong(hit, (err) => {
      if (notifyOk) {
        $persistentStore.write(String(now), cntKey);
        if (err) {
          $notification.post('\ud83d\udfe1 ' + hit.label + ' Cookie \u5df2\u5b58\u672c\u5730', '\u9752\u9f99\u63a8\u9001\u5931\u8d25\uff1a' + err, '\u8d26\u53f7#' + idx2 + '\uff0c\u7a0d\u540e\u7531\u5b9a\u65f6\u540c\u6b65\u5151\u5e95');
        } else {
          $notification.post('\u2705 ' + hit.label + ' \u5df2\u540c\u6b65\u9752\u9f99', '\u53d8\u91cf ' + hit.env + '\uff08\u8d26\u53f7#' + idx2 + '\uff09', value.length > 24 ? value.slice(0, 24) + '\u2026' : value);
        }
      }
      $done({});
    });
  } else {
    if (notifyOk) {
      $persistentStore.write(String(now), cntKey);
      $notification.post('\u2705 ' + hit.label + ' \u65b0\u8d26\u53f7\u5df2\u6355\u83b7', '\u8d26\u53f7#' + idx2 + '\uff08\u63a8\u9001\u8282\u6d41\u4e2d\uff0c\u5b9a\u65f6\u540c\u6b65\u5151\u5e95\uff09', value.length > 24 ? value.slice(0, 24) + '\u2026' : value);
    }
    $done({});
  }
})();

/**
 * Loon 定时任务脚本 —— ql_sync.js
 * 功能：读取本地持久化的所有 QLCK_* Cookie，批量推送到青龙对应环境变量。
 * 供「青龙Cookie同步」cron（每天 09:30）与插件面板手动触发使用。
 */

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

function qlRequest(cfg, path, method, body, cb) {
  const opt = { url: cfg.url + path, headers: { 'Authorization': 'Bearer ' + cfg.token, 'Content-Type': 'application/json' }, timeout: 10000 };
  if (body) opt.body = JSON.stringify(body);
  $httpClient[method](opt, (err, resp, data) => cb(err, resp, data));
}

function resolveToken(cfg, cb) {
  if (cfg.token.indexOf(':') === -1) return cb(cfg.token);
  const [id, sec] = cfg.token.split(':');
  $httpClient.get({ url: cfg.url + '/open/auth/token?client_id=' + encodeURIComponent(id) + '&client_secret=' + encodeURIComponent(sec), timeout: 10000 },
    (err, resp, data) => {
      if (err || resp.status !== 200) return cb(null);
      try { cb(JSON.parse(data).data.token); } catch (e) { cb(null); }
    });
}

// 各变量的多账号分隔符（与抓包脚本 MAP 保持一致）
const SEP = {
  'ydyp_ck': '&', 'dfycToken': '&', 'BJXD': ',', 'COOKIE_QUARK': '\n', 'dwck': '&',
  'BBS360_COOKIE': '&', 'SMZDM_COOKIE': '&', 'V2EX_COOKIE': '&',
  'FAMMI_COOKIE': '&', 'ENSHAN_COOKIE': '&', 'YOUDAO_COOKIE': '&', 'IQIYI_COOKIES': '\n',
  'NINEBOT_ACCOUNTS': '\n',
  'ddgyToken': '\n', 'meituanCookie': '\n',
  'ks_ck': '\n', 'pp_token': '&',
  'chinaMobile': '&', 'chinaUnicom': '&', 'sfsyUrl': '&', 'hdl': '&', 'huazhu': '&',
  'Keep': '\n', 'SHANGOU_CK': '\n', 'KG_CK': '&', 'MINISO_CK': '&', 'HELLOBIKE_CK': '&', 'WORKBUDDY_TOKEN': '\n',
  'JD_WSCK': '&', 'pdd_apple': '\n',
  'jrttjsbHeader': '@', 'shuqiCookie': '@', 'GD_Val': '\n', 'WORKBUDDY_CN_TOKEN': '\n', 'jrttjsbUA': '@',
  // WorkBuddy 刷新响应（手机号:AT:RT）与转换器用的 ZZ_WORKBUDDY（AT##uid##RT）
  'WORKBUDDY_REFRESH_TOKEN': '\n', 'ZZ_WORKBUDDY': '\n',
  // 2026-12-15 第三批（喜马拉雅极速版 / 小豆苗）
  'XMLY_SPEED_COOKIE': '\n', 'XDM_Header': '@',
  'ZZ_SHYP_TOKEN': '\n', 'ZZ_KANXUE_CK': '\n', 'ZZ_HRT_TOKEN': '\n', 'ZZ_ERKE': '\n',
  'ZZ_WPS_CK': '\n', 'ZZ_TRAE_SID': '\n', 'ZZ_AGENTROUTER': '\n', 'ZZ_ITSK': '\n', 'ZZ_DACHAO': '\n',
  // 2026-12-15 新增（脚本头部原文规则转换）
  'CTRIP_AUTH': '\n',
  'TUHU_TOKEN': '\n',
  'NETEASE_NEWS': '\n', 'NETEASE_NEWS_COOKIE': '\n', 'NETEASE_NEWS_BODY': '\n',
  'hzh_url': '\n', 'tasiting': '&', 'lenovo': '&', 'CSAIR_CK': '\n', 'hqcsh': '#',
  // 2026-12-15 第二批（Mist 系列 ohhh154 小程序头部规则）
  'WX_MIDEA': '\n', 'wx_midea': '\n',
  'GJJJ': '\n', 'gjjj': '\n',
  'FSINSTAX': '\n', 'fsinstax': '\n',
  'JDFLS': '\n', 'jdfls': '\n',
  'HTMWG': '\n', 'htmwg': '\n',
  'ZIPPO_ACCOUNTS': '\n', 'Keep': '\n', 'qchyjlb': '\n', 'mpcbh': '\n', 'yshyjlb': '\n',
  'rqtyg': '\n', 'opple_ck': '&', 'ddky': '\n', 'hlyl': '\n', 'yybpc': '\n',
  'chmlck': '\n', 'xinxi': '\n', 'hyjk': '\n',
  'zbs_token': '\n',
  // 2026-12-16 P0 批次（12 个青龙脚本，cron 442-453）+ nomiss16 新脚本变量名对齐
  'CFMOTO_COOKIE': '\n', 'aliyunWeb_data': '@', 'ningji_data': '\n',
  'geely_val': '\n', 'volvo_val': '\n', 'startoken': '&',
  'MOTO_TOKEN': '\n', 'WEILAI_TOKEN': '\n', 'fmz200_chery_account': '\n',
  'ZEEKR_TOKEN': '\n', 'QIDIAN_ACCOUNTS': '\n', 'CHEVROLET_ACCOUNTS': '\n', 'OPPOSHOP_ACCOUNTS': '\n',
  'hifini_KEY': '\n', 'BILI_COMICS_CHECKIN': '\n',
  'JHSH': '\n', 'JHSH_BODY': '|', 'JHSH_LOGIN_INFO': '|',
  'aeon_data': '\n', 'wdzhsy_token': '\n',
};

// JSON 型变量：本地每行一个单对象（lsep=\n），需合并成 JSON 再推（与抓包脚本 pushJsonEnv 对齐）
// 值 = 'array:身份键' | 'manga' | 'single'
const JSON_KIND = {
  'aeon_data': 'array:mobile',
  'wdzhsy_token': 'array:userId',
  'ningji_data': 'array:cardId',
  'BILI_COMICS_CHECKIN': 'manga',
  'geely_val': 'single',
  'volvo_val': 'single',
  'TUHU_TOKEN': 'jsonarray',
};

// 需要拆分的变量：本地合并格式 -> 青龙多个独立变量
// NINEBOT_ACCOUNTS：本地 authorization##deviceId（多账号 @@ 分隔），青龙每行 `authorization|deviceId`
const SPLIT_RULES = {
  'NINEBOT_ACCOUNTS': { localSep: '\n', pairSep: '##', sep: '\n', targets: ['NINEBOT_ACCOUNTS'], joinSep: '|' },
  'NETEASE_NEWS': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['NETEASE_NEWS_COOKIE', 'NETEASE_NEWS_BODY'] },
  // 小程序多字段合并成单变量（joinSep）：本地 a##b[##c] -> 青龙 a<joinSep>b
  'WX_MIDEA': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['wx_midea'], joinSep: '#' },
  'GJJJ': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['gjjj'], joinSep: '&' },
  'FSINSTAX': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['fsinstax'], joinSep: '&' },
  'JDFLS': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['jdfls'], joinSep: '&' },
  'HTMWG': { localSep: '@@', pairSep: '##', sep: '\n', targets: ['htmwg'], joinSep: '&' },
};

// 本地持久化里多账号的分隔符（与抓包脚本 MAP 的 lsep 一致；未列出的默认 @@）
const LOCAL_SEP = {
  'jrttjsbHeader': '\n', 'shuqiCookie': '\n', 'GD_Val': '\n', 'XDM_Header': '\n', 'JD_WSCK': '\n',
  // nomiss16：抓包脚本 MAP 里 lsep 为 \n 的变量
  'CFMOTO_COOKIE': '\n', 'aliyunWeb_data': '\n', 'ningji_data': '\n', 'startoken': '\n',
  'ZEEKR_TOKEN': '\n', 'ZIPPO_ACCOUNTS': '\n', 'IQIYI_COOKIES': '\n', 'NINEBOT_ACCOUNTS': '\n',
  'CTRIP_AUTH': '\n', 'TUHU_TOKEN': '\n', 'QIDIAN_ACCOUNTS': '\n', 'CHEVROLET_ACCOUNTS': '\n', 'OPPOSHOP_ACCOUNTS': '\n',
  'hifini_KEY': '\n', 'BILI_COMICS_CHECKIN': '\n', 'JHSH': '\n', 'aeon_data': '\n', 'wdzhsy_token': '\n',
};

// 把本地存储的原始串（按 lsep 分隔）转成青龙变量用的分隔格式
// Loon 不保证有 atob，手写 base64 解码（仅用于解析 WorkBuddy JWT 的 sub 身份）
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

function _jwtPayload(tok) {
  try {
    const parts = String(tok || '').split('.');
    if (parts.length < 2) return null;
    let seg = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (seg.length % 4) seg += '=';
    return JSON.parse(_b64d(seg));
  } catch (e) { return null; }
}

// 身份键：同账号 token 轮换时覆盖原行（避免青龙里越堆越多），与抓包脚本 normalizeValue 对齐
function identKeyOf(name, v) {
  const t = String(v || '').trim();
  if (name === 'WORKBUDDY_TOKEN' || name === 'WORKBUDDY_CN_TOKEN' || name === 'ZZ_WORKBUDDY') {
    const i = t.indexOf('##');
    if (i !== -1) return 'wb:' + t.slice(i + 2);
    const jp = _jwtPayload(t);
    if (jp) return 'wb:' + String(jp.sub || jp.preferred_username || t);
    return t;
  }
  if (name === 'WORKBUDDY_REFRESH_TOKEN') {
    const segs = t.split(':');
    const at = segs.find((x) => x.indexOf('.') !== -1) || t;
    const jp = _jwtPayload(at) || {};
    return 'wb:' + String(jp.sub || segs[0] || t);
  }
  // 夸克：整段 URL 里的 dn 即设备/账号标识，同账号换参数只留 1 槽
  if (name === 'COOKIE_QUARK') {
    const m = t.match(/[?&]dn=([^&]+)/);
    return m ? 'qk:' + m[1] : t;
  }
  // 摩托范：token#uid，按 uid 判重（同账号换 token 覆盖原行）
  if (name === 'MOTO_TOKEN') {
    const seg = t.split('#');
    return seg[1] ? 'mtf:' + seg[1] : t;
  }
  // PP停车：手机号#token，按手机号判重
  if (name === 'pp_token') {
    const seg = t.split('#');
    return seg[0] ? 'pp:' + seg[0] : t;
  }
  // 京东 JD_WSCK：pin=xxx;wskey=yyy; 按 pin 判重（旧 jd_wskey 的 pt_pin@@pt_key 也按 @@ 前段判重）
  if (name === 'JD_WSCK') {
    const m = t.match(/pin=([^;]+)/);
    return m ? 'jd:' + m[1] : t;
  }
  // 顺丰 sfsyUrl：按 _login_mobile_ 手机号判重（同账号 sessionId 轮换只留 1 槽，与抓包脚本 normalizeValue 一致）
  if (name === 'sfsyUrl') {
    const m = t.match(/_login_mobile_=([^;\s]+)/);
    return m ? 'sf:' + m[1] : t;
  }
  // 九号：Authorization|device_id，按 device_id 判重
  if (name === 'NINEBOT_ACCOUNTS') {
    const i = t.indexOf('|');
    return i === -1 ? t : 'nb:' + t.slice(i + 1);
  }
  // 起点阅读：QDSign|Cookie，按 Cookie 段判重
  if (name === 'QIDIAN_ACCOUNTS') {
    const i = t.indexOf('|');
    return i === -1 ? t : 'qd:' + t.slice(i + 1);
  }
  // OPPO商城：UA|Cookie，按 Cookie 段判重
  if (name === 'OPPOSHOP_ACCOUNTS') {
    const i = t.indexOf('|');
    return i === -1 ? t : 'op:' + t.slice(i + 1);
  }
  // 春风：Cookie 串里的 ticket 判重
  if (name === 'CFMOTO_COOKIE') {
    const m = t.match(/(?:^|;\s*)ticket=([^;]+)/);
    return m ? 'cf:' + m[1] : t;
  }
  // 极氪：JWT sub 里的 accountInfoDTO.accountId 判重（大整数先加引号）
  if (name === 'ZEEKR_TOKEN') {
    try {
      let seg = t.replace(/^Bearer\s+/i, '').split('.')[1] || '';
      if (seg) {
        seg = seg.replace(/-/g, '+').replace(/_/g, '/');
        while (seg.length % 4) seg += '=';
        const raw = _b64d(seg).replace(/("accountId"\s*:\s*)(\d+)/g, '$1"$2"');
        const jp = JSON.parse(raw);
        const sj = typeof jp.sub === 'string' ? JSON.parse(jp.sub) : jp.sub;
        const aid = sj && sj.accountInfoDTO && sj.accountInfoDTO.accountId;
        if (aid) return 'zk:' + String(aid);
      }
    } catch (e) {}
    return t;
  }
  // 蔚来：备注|Bearer token，按 token 判重
  if (name === 'WEILAI_TOKEN') {
    const i = t.indexOf('|');
    return 'wl:' + (i === -1 ? t : t.slice(i + 1)).replace(/^Bearer\s+/i, '');
  }
  return t;
}

// 顺丰 sfsyUrl 有效段判定：必须同时含 sessionId= 与 _login_mobile_=（非 xxx 占位），
// 用于过滤旧版插件推上去的整段 Cookie（埋点/风控碎片）与「请重新抓包」占位文案
function isSfsyValidPart(s) {
  const t = String(s || '');
  if (!t || /请重新抓包|TO_BE_FILLED/i.test(t)) return false;
  const sid = (t.match(/(?:^|[;\s])sessionId=([^;\s]+)/) || [])[1] || '';
  const phone = (t.match(/(?:^|[;\s])_login_mobile_=([^;\s]+)/) || [])[1] || '';
  const bad = (x) => !x || /^xxx$/i.test(x);
  return !bad(sid) && !bad(phone);
}

function normalizeLocal(name, v, sep) {
  const lsep = LOCAL_SEP[name] || '@@';
  const parts = String(v || '').split(lsep).map((s) => s.trim()).filter((s) => s);
  if (name === 'sfsyUrl') {
    // 顺丰：只保留含完整登录字段（sessionId + _login_mobile_）的段，旧版插件留下的整段 Cookie 碎片全部丢弃
    return parts.filter((s) => isSfsyValidPart(s)).join(sep);
  }
  return parts.join(sep);
}

function upsertEnv(cfg, name, value, results, done) {
  qlRequest(cfg, '/open/envs?searchValue=' + name, 'get', null, (e1, r1, d1) => {
    if (e1) { results.push('❌ ' + name + ' 查询失败'); return done(); }
    let list = [];
    try { list = JSON.parse(d1).data || []; } catch (ex) {}
    const target = list.find((x) => x.name === name);
    const jk = JSON_KIND[name];
    if (jk) {
      const remoteRaw = target ? (target.value || '').trim() : '';
      const lines = String(value || '').split('\n').map((s) => s.trim()).filter((s) => s && !/^TO_BE_FILLED$/i.test(s));
      if (!lines.length) { results.push('⏭ ' + name + ' 本地为空'); return done(); }
      let merged;
      if (jk === 'jsonarray') {
        // JSON 字符串数组（TUHU_TOKEN）：远端数组按值去重追加
        const arr = [];
        try { const a = JSON.parse(remoteRaw); if (Array.isArray(a)) a.forEach((x) => { if (typeof x === 'string' && x) arr.push(x); }); } catch (e) {}
        const have = new Set(arr);
        lines.forEach((ln) => { if (!have.has(ln)) { arr.push(ln); have.add(ln); } });
        merged = JSON.stringify(arr);
      } else if (jk === 'manga') {
        const acc = {};
        try { Object.assign(acc, (JSON.parse(remoteRaw) || {}).account || {}); } catch (e) {}
        lines.forEach((ln) => { try { const a = (JSON.parse(ln) || {}).account || {}; Object.keys(a).forEach((u) => { acc[u] = Object.assign({}, acc[u] || {}, a[u]); }); } catch (e) {} });
        merged = JSON.stringify({ account: acc });
      } else if (jk.indexOf('array:') === 0) {
        const key = jk.slice(6);
        const arr = [];
        try { const a = JSON.parse(remoteRaw); if (Array.isArray(a)) arr.push(...a); } catch (e) {}
        const have = new Set(arr.map((x) => String(x && x[key])));
        lines.forEach((ln) => { try { const o = JSON.parse(ln); const k = String(o && o[key]); if (k && k !== 'undefined' && !have.has(k)) { arr.push(o); have.add(k); } } catch (e) {} });
        merged = JSON.stringify(arr);
      } else {
        try { merged = JSON.stringify(JSON.parse(lines[lines.length - 1])); } catch (e) { results.push('❌ ' + name + ' JSON 解析失败'); return done(); }
      }
      if (!target) {
        return qlRequest(cfg, '/open/envs', 'post', [{ name, value: merged, remarks: 'Loon抓包' }], (e2) => {
          results.push(e2 ? '❌ ' + name + ' 创建失败' : '✅ ' + name + ' 新建（JSON）');
          done();
        });
      }
      if (remoteRaw === merged) { results.push('⏭ ' + name + ' 无变化'); return done(); }
      return qlRequest(cfg, '/open/envs', 'put', { id: target.id, name, value: merged, remarks: target.remarks || 'Loon抓包' }, (e3) => {
        results.push(e3 ? '❌ ' + name + ' 更新失败' : '✅ ' + name + ' 更新（JSON）');
        done();
      });
    }
    const sep = SEP[name] || '&';
    if (!target) {
      qlRequest(cfg, '/open/envs', 'post', [{ name, value, remarks: 'Loon抓包' }], (e2) => {
        results.push(e2 ? '❌ ' + name + ' 创建失败' : '✅ ' + name + ' 新建（' + value.split(sep).length + ' 账号）');
        done();
      });
    } else if (target.value === value) {
      results.push('⏭ ' + name + ' 无变化');
      done();
    } else {
      // 合并：青龙已有的 + 本地新捕获；按身份键去重，同账号轮换覆盖原行
      const merged = [];
      const keys = [];
      const put = (s) => {
        const t = s.trim();
        if (!t || /^TO_BE_FILLED$/i.test(t)) return;
        if (name === 'sfsyUrl' && !isSfsyValidPart(t)) return;   // 顺丰：丢弃埋点碎片/占位文案
        const k = identKeyOf(name, t);
        const idx = keys.indexOf(k);
        if (idx === -1) { keys.push(k); merged.push(t); }
        else merged[idx] = t;
      };
      target.value.split(sep).forEach(put);
      value.split(sep).forEach(put);
      qlRequest(cfg, '/open/envs', 'put', { id: target.id, name, value: merged.join(sep), remarks: target.remarks || 'Loon抓包' }, (e3) => {
        results.push(e3 ? '❌ ' + name + ' 更新失败' : '✅ ' + name + ' 更新（' + merged.length + ' 账号）');
        done();
      });
    }
  });
}

(function main() {
  const cfg = getCfg();
  if (!cfg.url || !cfg.token) {
    $notification.post('🟡 青龙同步跳过', '未配置 ql_url / ql_token', '请在插件配置里填写');
    return $done({});
  }
  // 收集所有 QLCK_ 前缀 key（Loon 没有枚举 API，靠已知变量名清单）
  const NAMES = Object.keys(SEP);
  const pending = [];
  NAMES.forEach((n) => {
    const v = $persistentStore.read('QLCK_' + n);
    if (!v) return;
    const rule = SPLIT_RULES[n];
    if (n === 'JHSH') {
      // 建行生活：本地行形如 BODY###<json> / LOGIN###<json> → 拆成 JHSH_BODY 与 JHSH_LOGIN_INFO（| 分隔多账号）
      const bs = [], ls = [];
      v.split('\n').forEach((ln) => {
        const t = ln.trim();
        if (t.indexOf('BODY###') === 0) bs.push(t.slice(7));
        else if (t.indexOf('LOGIN###') === 0) ls.push(t.slice(8));
      });
      if (bs.length) pending.push({ name: 'JHSH_BODY', value: bs.join('|') });
      if (ls.length) pending.push({ name: 'JHSH_LOGIN_INFO', value: ls.join('|') });
      return;
    }
    if (rule) {
      // joinSep 模式（单目标多字段）：每账号的 pairSep 段用 joinSep 拼成一个值，多账号再用 sep 连接
      if (rule.joinSep && rule.targets.length === 1) {
        const accs = [];
        v.split(rule.localSep).forEach((line) => {
          const t = line.trim();
          if (!t) return;
          const parts = t.split(rule.pairSep).map((x) => x.trim()).filter((x) => x);
          if (parts.length) accs.push(parts.join(rule.joinSep));
        });
        if (accs.length) pending.push({ name: rule.targets[0], value: accs.join(rule.sep) });
        return;
      }
      // 合并格式拆分：每行 authorization##deviceId -> 两个独立变量
      const auths = [], devs = [];
      v.split(rule.localSep).forEach((line) => {
        const t = line.trim();
        if (!t) return;
        const idx = t.indexOf(rule.pairSep);
        if (idx === -1) { auths.push(t); devs.push(''); }
        else { auths.push(t.slice(0, idx).trim()); devs.push(t.slice(idx + rule.pairSep.length).trim()); }
      });
      if (auths.length) pending.push({ name: rule.targets[0], value: auths.join(rule.sep) });
      if (devs.some((d) => d)) pending.push({ name: rule.targets[1], value: devs.join(rule.sep) });
      return;
    }
    const localVal = normalizeLocal(n, v, SEP[n] || '&');
    // 顺丰：本地只剩埋点碎片时（过滤后为空）不推，避免把青龙变量写成空值或建一个空变量
    if (n === 'sfsyUrl' && !localVal) return;
    pending.push({ name: n, value: localVal });
  });
  if (!pending.length) {
    $notification.post('🟡 青龙同步', '本地无已捕获 Cookie', '先打开对应 App 登录一次');
    return $done({});
  }
  resolveToken(cfg, (tk) => {
    if (!tk) {
      $notification.post('❌ 青龙同步失败', '获取 token 失败', '检查 ql_token / client_id:client_secret');
      return $done({});
    }
    cfg.token = tk;
    const results = [];
    let i = 0;
    (function next() {
      if (i >= pending.length) {
        $notification.post('✅ 青龙同步完成', pending.length + ' 个变量处理完毕', results.join('\n'));
        return $done({});
      }
      const cur = pending[i++];
      upsertEnv(cfg, cur.name, cur.value, results, next);
    })();
  });
})();

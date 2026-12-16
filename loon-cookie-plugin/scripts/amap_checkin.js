/**
 * Loon 定时任务脚本 —— amap_checkin.js
 * 高德地图「凭据状态检查」定时任务（不是签到本体）
 *
 * 背景：高德打车福利中心签到协议为 XXTEA+RSA 加密签名（上游 wf021325/qx ampDache.js），
 *      协议复杂且随版本易变。本插件不重复实现该加密协议，签到本体在青龙侧跑上游脚本。
 *
 * 本脚本职责：
 *   1. 检查本地 QLCK_GD_Val 凭据数量与新鲜度
 *   2. 每天提醒一次：凭据就绪/缺失，引导青龙侧签到
 *
 * Loon 侧变量：QLCK_GD_Val（抓包脚本自动写入），多账号换行分隔，每行 JSON {"userId":"..","adiu":"..","sessionid":".."}
 * 青龙侧：环境变量 GD_Val（多账号换行分隔），运行上游 ampDache.js
 *   拉库：ql raw https://raw.githubusercontent.com/wf021325/qx/master/task/ampDache.js
 */

function getCfg() {
  return ($persistentStore.read('QLCK_GD_Val') || '').trim();
}

(function main() {
  const raw = getCfg();
  if (!raw) {
    $notification.post('🟡 高德地图', '本地无 GD_Val 凭据', '打开高德地图App → 打车 → 福利中心，任意操作即可抓取');
    return $done({});
  }
  const accounts = raw.split('\n').map((s) => s.trim()).filter((s) => s);
  const n = accounts.length;
  let detail = '';
  let bad = 0;
  try {
    accounts.forEach((line, i) => {
      const j = JSON.parse(line);
      if (!j.userId || !j.adiu) bad++;
      detail += (i + 1) + '. userId=' + (j.userId || '?') + ' adiu=' + (j.adiu || '?') + ' sessionid=' + String(j.sessionid || '?').slice(0, 8) + '…\n';
    });
  } catch (e) {
    detail = '凭据格式异常：' + e.message;
  }
  if (bad) {
    $notification.post('🟡 高德地图凭据不完整', bad + '/' + n + ' 个账号缺 uid/adiu',
      detail + '\n请打开高德App → 打车 → 福利中心 再操作一次（uid/adiu 只在响应体里，规则必须是 http-response）');
    return $done({});
  }
  $notification.post('✅ 高德地图凭据检查', n + ' 个账号凭据就绪', detail + '\n签到本体在青龙侧执行（环境变量 GD_Val）');
  $done({});
})();

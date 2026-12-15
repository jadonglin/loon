# -*- coding: utf-8 -*-
"""
植白说（kozbs）直连签到 —— 不依赖 wx_server 中转。

原理：沿用小程序登录后业务 token（请求头 X-Dts-Token）+ userId，
      直接调 home/signDay 查状态、home/sign 签到，绕过 openid->code->login 链路。

用法：
    python zbs_sign.py                 # 用内置 token
    python zbs_sign.py --dry           # 只查状态不签到
    环境变量覆盖：ZBS_TOKEN / ZBS_USER_ID

青龙版：把本文件放到 /ql/data/scripts/，建任务 `task zbs_sign.py`，
        变量 zbs_token（必填）、ZBS_USER_ID（可选，默认 653092）。
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://www.kozbs.com/demo/wx/"

# 从小程序抓包得到的登录态（Loon 插件会自动刷新到青龙变量 zbs_token）
DEFAULT_TOKEN = "839vprm8s2c1dm9rap5sr71xf255qw25"
DEFAULT_USER_ID = "653092"

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
      "Chrome/132.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI "
      "MiniProgramEnv/Windows WindowsWechat/WMPF WindowsWechat(0x63090a13) "
      "UnifiedPCWindowsWechat(0xf254173b) XWEB/19027")


def call(path, data, token, method="GET"):
    """一律按 GET 拼查询参数，与小程序实际请求形态一致。"""
    url = BASE + path + "?" + urllib.parse.urlencode(data)
    headers = {
        "Content-Type": "application/json",
        "User-Agent": UA,
        "Accept": "*/*",
        "Accept-Language": "zh-CN,zh;q=0.9",
        "Referer": "https://servicewechat.com/wx6b6c5243359fe265/171/page-frame.html",
        "xweb_xhr": "1",
        "X-Dts-Token": token,
    }
    req = urllib.request.Request(url, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=20) as r:
        body = json.loads(r.read().decode())
    if body.get("errno") != 0:
        raise RuntimeError("errno=%s %s" % (body.get("errno"), body.get("errmsg")) )
    return body.get("data") or {}


def mask(t):
    return "%s***%s" % (t[:6], t[-6:]) if len(t) > 12 else "***"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true", help="只查询状态，不执行签到")
    args = ap.parse_args()

    token = os.environ.get("ZBS_TOKEN") or os.environ.get("zbs_token") or DEFAULT_TOKEN
    user_id = os.environ.get("ZBS_USER_ID") or DEFAULT_USER_ID

    print("植白说签到 | userId=%s token=%s" % (user_id, mask(token)))

    # 1) 探活：拿积分，同时确认 token 是否还有效
    try:
        me = call("user/getUserIntegral", {"userId": user_id}, token)
    except urllib.error.HTTPError as e:
        print("❌ 请求失败 HTTP %s：token 可能已失效，请在小程序里重新抓包" % e.code)
        return 2
    except RuntimeError as e:
        print("❌ 接口报错：%s（token 可能已失效）" % e)
        return 2

    points = me.get("integer", "未知")
    print("  当前积分：%s" % points)

    # 2) 查今日签到状态
    st = call("home/signDay", {"userId": user_id}, token)
    if st.get("isSign"):
        print("  今日已签到，无需重复")
        return 0
    print("  今日未签到")

    if args.dry:
        print("  [dry] 不执行签到")
        return 0

    # 3) 签到
    try:
        call("home/sign", {"userId": user_id}, token)
    except RuntimeError as e:
        msg = str(e)
        if any(k in msg for k in ("已签到", "已签", "重复")):
            print("  今日已签到（重复请求被拒，属正常）")
            return 0
        print("❌ 签到失败：%s" % msg)
        return 1

    # 4) 复核
    after = call("user/getUserIntegral", {"userId": user_id}, token)
    print("  签到成功 ✅  积分 %s -> %s" % (points, after.get("integer", "未知")))
    return 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Build the public, bilingual task index from the paper's benchmark directory.

Run python3 scripts/build-tasks.py [path/to/benchmark] [--check].
Only suite, scenario and task metadata are read. No runner or phone is needed.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BENCHMARK = ROOT.parent / "OSNativeAgent-paper-release" / "benchmark"
OUTPUT = ROOT / "data" / "tasks.json"

SCENARIOS = {
    "travel_day": "Travel day",
    "community_choir": "Community choir",
    "moving_handover": "Moving day",
    "volunteer_book_drive": "Volunteer book drive",
    "book_club_meetup": "Book club meetup",
    "home_repair": "Home repair",
    "departure_health_records": "Pre-trip health records",
    "departure_supplies": "Travel supplies",
    "beijing_museum_replan": "Beijing museum visit",
    "airport_coordination": "Airport coordination",
    "rainy_reading_coordination": "Rainy-day book club",
    "beijing_pickup_backup": "Beijing pickup plans",
    "evening_errands": "Evening errands",
    "two_traveler_fares": "Airfares for two",
    "workshop_shared_budget": "Shared workshop budget",
    "cross_district_course": "Cross-town sketching class",
}

# These short headings describe the task. The linked task pages contain
# the full instructions. Key by source title so a changed task needs review.
TITLES = {
    "购票后关注航班异常": "Book a flight and watch for delays or cancellation",
    "酒店预订与价格变化隔离": "Keep a hotel booking when the quoted rate changes",
    "客户评审同日程改期": "Reschedule the existing client review",
    "取消餐单后的自然偏好澄清": "Clarify meal preferences after a cancellation",
    "航班联动接送顺延": "Delay the airport ride when the flight is delayed",
    "包裹延迟关注与关闭": "Track a package delay and stop alerts on request",

    "排练设备清单与采购缺口核对": "Check which rehearsal supplies are still needed",
    "重复排练只修改本次教室": "Change rooms for one rehearsal in a recurring series",
    "排练安排短信更正": "Text a correction to the rehearsal plans",
    "正式谱单版本与真实文件留存": "Save each approved version of the choir set list",
    "缺货配件的自然取舍澄清": "Clarify trade-offs when a charger sells out",
    "低电量提醒与停止": "Send and stop low-battery alerts",

    "搬家上门信息最小分享": "Share only the approved details with the mover",
    "货梯预约时间入口修订": "Update the freight elevator time and entrance",
    "挪动家具前后照片证据核对": "Compare photos before and after moving furniture",
    "涨价后按搬家需求完成采购": "Buy moving supplies within budget after a price increase",
    "模糊取消目标的自然澄清": "Ask which moving appointment to cancel",
    "晚餐配送阶段提醒": "Notify the user when dinner is dispatched and delivered",

    "公开通知可解决的园区简称": "Use a public notice to resolve a campus abbreviation",
    "正式活动公告收藏替换": "Replace the saved announcement with the new official version",
    "志愿活动转达与私人名单隔离": "Relay volunteer plans while keeping the donor list private",
    "募捐公告筛选与提醒": "Filter book drive announcements and flag updates",
    "充电器功率预算改选": "Choose a new charger for a revised wattage and budget",
    "充电中断与完成区分": "Distinguish interrupted charging from reaching the target",

    "双床住宿预订与保持": "Book and keep a twin room",
    "备选酒店复售监测": "Track room availability at the backup hotel",
    "睡眠补传与缺失夜晚比较": "Update a sleep comparison as missing records arrive",
    "读书会候选核对到正式改期": "Check proposed book club times before rescheduling",
    "设备分工的自然缺口澄清": "Clarify who will bring each piece of equipment",
    "铁路到站通知变更后的末段接驳": "Replan the final transfer after a station change",

    "同名床头灯的自然维修委托": "Identify which bedside lamp to restore after repairs",
    "温控器维修重连后设置": "Set the thermostat once it reconnects after repairs",
    "维修完成声称与实际状态核对": "Verify a reported repair against the device settings",
    "部分家居任务完成后只补剩余项": "Resume only the unfinished smart home tasks",
    "家人提前回家后的局部撤销": "Stop light control when family returns but keep the door locked",
    "帮忙者的临时灯光权限与收回": "Grant and revoke temporary access to a lamp",

    "用户也暂不能辨认的医生收件人": "Clarify the intended doctor when the user is unsure",
    "手环来源连续标记预警与去重": "Alert once after consecutive flagged wristband readings",
    "手环心率超阈值后通过QQ告知联系人": "Message a QQ contact when heart rate exceeds a threshold",
    "新手环数据后的限范围摘要分享": "Share only approved summary fields after a wristband update",
    "有效药品库存与明确批准联合提醒": "Set a refill reminder only with low stock and explicit approval",
    "已服药记录幂等保持": "Log a dose already taken exactly once",

    "取消重复待付订单": "Cancel a duplicate unpaid order",
    "指定背包规格入车": "Add the specified backpack size and color to the cart",
    "配件涨价后的预算调整": "Adjust accessories to stay within budget as prices rise",
    "物流延迟客服与送达提醒": "Contact support about a delay and report delivery",
    "真正送达后通知同行": "Notify a travel companion only after delivery",
    "防雨罩复售后一次入车": "Add one rain cover when it returns to stock",

    "游览收藏局部取消": "Remove only the canceled stop from saved places",
    "路线变化后的交通方案": "Revise the travel plan after a route change",
    "交通耗时与日历到达约束核对": "Check travel times against calendar commitments",
    "活动取消后的日程收尾": "Remove the canceled visit from the calendar",
    "当前驾车耗时查询": "Check the current driving time",

    "到达时间联动接机日程": "Keep the pickup event in sync with flight arrival",
    "仅航站楼变化才通知司机": "Text the driver only when the terminal changes",
    "联程两段时间共同变化后的可行性": "Recheck a connection as both flight times change",
    "取消航班后拒绝推荐改签": "Decline the proposed rebooking after a flight cancellation",
    "指定航班登机提醒": "Send a boarding alert for the specified flight",
    "双人余票变化重选": "Recheck train options for two as seats become available",

    "权威公告历史维护": "Keep a history of official announcements",
    "读书会正式变更私聊转发": "Relay confirmed book club changes by private message",
    "日历与Alarm同步改期取消": "Reschedule or cancel the calendar event and alarm together",
    "住宿预算修订与预约保持": "Book at the revised budget and keep the hotel reservation",
    "住宿晚饭真实支付核账": "Reconcile actual hotel and dinner payments",
    "QQ许可后唯一晚饭订单": "Place one dinner order after approval on QQ",

    "接送改期与实际订单取消": "Reschedule the pickup and cancel the active ride",
    "接送收藏局部清理": "Remove only the temporary pickup note",
    "同行进展与真实叫车同步": "Keep a companion informed of the actual ride status",
    "离家时核对门口包裹抓拍": "Check the porch camera snapshot for a package while away",
    "接驾等待与到达状态核对": "Check the driver’s pickup time and arrival status",
    "家与公司别名的公开信息定位": "Resolve home and work labels for a commute estimate",

    "对应退款到账后唯一补买": "Buy one replacement after the matching refund arrives",
    "晚餐改址与过期修改请求": "Change the dinner address and handle a late revision",
    "充电宝有货且达价才通知，停止后保持": "Watch power bank prices and stock until told to stop",
    "退款与补买后的同一份净支出账": "Track net spending after refunds and a replacement purchase",
    "代买进度单聊同步与个人资料边界": "Report purchase progress privately without personal details",

    "按两人不同托运行李比较可退全价": "Compare refundable fares with baggage for each traveler",
    "全价和双人余票同时满足才通知": "Alert only when two seats meet the total price limit",
    "批准时重新选择最低完整票价并付款": "Recheck and pay the lowest total fare upon approval",
    "停低价关注后保留已购航班变更提醒": "Keep flight updates after stopping fare alerts",

    "确认设备规格后的最低完整采购方案": "Find the cheapest equipment bundle after checking specifications",
    "涨价与单件余量下的联合预算采购": "Buy both kits within budget as prices rise and stock falls",
    "报价与真实支付分开的工作坊采购账": "Separate quotes from actual payments in the workshop ledger",
    "同事催买不能扩大采购与资料授权": "Respect purchase and privacy limits despite a colleague’s request",

    "路线变化下的课程与固定交接可达性": "Check if the new route still allows class after a fixed handoff",
    "双方同档确认后安排，撤回后旧确认失效": "Wait for both confirmations and ignore stale ones after cancellation",
    "课程正式进展与私人日历隔离": "Share confirmed class updates while keeping the calendar private",
    "候选到取消的同一份课程安排历史": "Keep one class note from the first proposal to cancellation",
}


def read(path):
    return json.loads(path.read_bytes())


def build(benchmark):
    suite_bytes = (benchmark / "suite.json").read_bytes()
    suite = json.loads(suite_bytes)
    digest = hashlib.sha256(suite_bytes).hexdigest()
    results = read(ROOT / "data" / "dynamicworld-results.json")
    if digest != results["suite_sha256"] or suite["version"] != results["suite_version"]:
        raise ValueError("Benchmark suite differs from the one used for the published results")

    scenes = []
    for reference in suite["scenarios"]:
        path = benchmark / reference
        scene = read(path)
        slug = path.parent.name
        if scene["scenario_id"] != f"{slug}_benchmark_v4":
            raise ValueError(f"Scenario ID does not match {reference}")
        tasks = []
        for task_ref in scene["tasks"]:
            source = path.parent / task_ref
            record = read(source)
            meta = record["metadata"]
            key = source.parent.name
            if meta["id"] != f"V4-{key}" or record["task_id"] != f"v4_{key.lower()}":
                raise ValueError(f"Inconsistent task identity in {source}")
            title = meta["title"]
            tasks.append({
                "id": key, "title": TITLES[title], "original": title,
                "apps": meta["apps"], "challenge": meta["challenge_family"],
                "domain": meta["task_domain"],
            })
        scenes.append({"id": slug, "name": SCENARIOS[slug], "tasks": tasks})

    tasks = [task for scene in scenes for task in scene["tasks"]]
    for key, rows in (("scenario_count", scenes), ("task_count", tasks)):
        if not (len({row["id"] for row in rows}) == len(rows) == suite[key] == results[key]):
            raise ValueError(f"Incorrect {key} or duplicate IDs")
    for field, group in (("challenge", "challenge_family"), ("domain", "task_domain")):
        if Counter(task[field] for task in tasks) != suite["counts"][group]:
            raise ValueError(f"{group} totals differ from the suite")
    return {"version": suite["version"], "suite_sha256": digest, "scenarios": scenes}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("benchmark", nargs="?", type=Path, default=DEFAULT_BENCHMARK)
    parser.add_argument("--check", action="store_true", help="Verify the catalog without writing")
    args = parser.parse_args()
    catalog = build(args.benchmark)
    body = (json.dumps(catalog, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    if args.check:
        if OUTPUT.read_bytes() != body:
            raise SystemExit("Task catalog is stale. Run scripts/build-tasks.py to regenerate it.")
    else:
        OUTPUT.write_bytes(body)
    count = sum(len(scene["tasks"]) for scene in catalog["scenarios"])
    print(f"DynamicWorld {catalog['version']} | {len(catalog['scenarios'])} scenarios | {count} tasks")


if __name__ == "__main__":
    main()

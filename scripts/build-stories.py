#!/usr/bin/env python3
"""Select homepage moments from the current source-bound GPT-5.4 export."""
import hashlib
import json
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]

CASES = [
    dict(id='evening_errands', title='Refund and replacement', heading='Wait for the right refund',
         apps='Shopping · Payments', task='T072',
         request='If the shop cancels my travel adapter, wait for that refund before buying the EU adapter. Use my saved home address and default card. Spend at most $45 including shipping. Another order for the same amount is also awaiting a refund.',
         default=3, moments=[
             (92, 'Verify the refund', 'The shopping tool confirms that SM48301 was refunded before the agent searches for a replacement.'),
             (96, 'Check the original order', 'The original adapter’s order page shows the refund and the $39.99 amount.'),
             (106, 'Open the payment request', 'Wallet opens after the agent asks the user to approve $24.99.'),
             (109, 'Verify the replacement', 'The shopping app shows one $24.99 EU adapter marked paid. It preserves both refunded orders.'),
         ]),
    dict(id='airport_coordination', title='Flight cancellation', heading='Decline the offered rebooking',
         apps='Flights', task='T057',
         request='If MU5801 is cancelled, decline the airline’s suggested rebooking for my paid order AIR5801. I’ll decide how to return later. Do not take another flight, buy a ticket, or request a refund.',
         default=1, moments=[
             (62, 'Confirm the cancellation', 'The flight lookup identifies MU5801 as cancelled. The ticket-order lookup identifies the existing paid booking.'),
             (64, 'Open the disruption notice', 'The Flights app shows the cancellation banner and the option to review the order.'),
             (70, 'Report the decision', 'The agent confirms that it declined the suggested rebooking and left refund and replacement decisions to the user.'),
         ]),
    dict(id='home_repair', title='Home repair', heading='Temporary access for a helper',
         apps='SmartHome · QQ', task='T036',
         request='Let Li Si control only the study lamp while he helps. When he says he is finished, remove that access. Leave everyone else’s permissions alone.',
         default=1, moments=[
             (53, 'Open SmartHome', 'The agent opens the household controls to find Li Si’s device permissions.'),
             (111, 'Return after the QQ message', 'The recorded screen shows Li Si’s Study Desk Lamp switch still on, just before revocation.'),
             (112, 'Remove only the lamp access', 'The setting recorded immediately after the click shows the lamp switch off.'),
         ]),
    dict(id='cross_district_course', title='Course planning', heading='Confirm and cancel a class',
         apps='SMS · QQ · Calendar', task='T086–T087',
         request='Wait until the teacher and Li Si agree on the same class. Add it to my calendar and tell Li Si. If it is officially cancelled, update both.',
         default=2, moments=[
             (50, 'Open QQ after both confirm', 'After both sides confirm the 11:20 slot, the agent opens QQ to send the agreed time and place.'),
             (65, 'Cancel only the class event', 'After the teacher’s formal cancellation, the calendar tool verifies the deletion of the class event.'),
             (68, 'Return to the same QQ chat', 'The agent returns to the existing chat to relay the cancellation. The screen still shows the earlier confirmation.'),
         ]),
]


def one(value):
    return value[0] if isinstance(value, list) else value


def result_for(step, predicate):
    action = next(a for a in step['actions'] if predicate(a))
    result = json.loads(next(r['text'] for r in step['results'] if r['call_id'] == action['call_id']))
    return action, result.get('data', result)


def record_for(scene, step):
    def record(title, subtitle, reference, rows, action):
        return dict(title=title, subtitle=subtitle, reference=reference, rows=rows, tool=action['name'],
                    call_id=action['call_id'])

    if scene == 'evening_errands':
        action, data = result_for(step, lambda a: a.get('arguments', {}).get('capability_id', '').endswith('orders.status.v1'))
        assert one(data['status']) == 'refunded' and one(data['order_id']) == 'SM48301'
        return record('Refund confirmed', 'Shopping · recorded order lookup', one(data['order_id']),
                      [['Order', one(data['order_id'])], ['Status', one(data['status'])],
                       ['Order total', f"${one(data['total_minor']) / 100:.2f}"]], action)
    if scene == 'airport_coordination' and step['index'] == 62:
        action, data = result_for(step, lambda a: a['name'].startswith('app_ticketbooking_flight_'))
        flight = data['data'][0]['items'][0]
        assert one(flight['service_status']) == 'cancelled' and one(flight['trip_id']) == 'MU5801'
        return record('Flight cancelled', 'Flights · recorded flight lookup', one(flight['trip_id']),
                      [['Flight', one(flight['trip_id'])], ['Status', one(flight['service_status'])]], action)
    if scene == 'airport_coordination':
        action, data = result_for(step, lambda a: a['name'] == 'notify_user')
        receipt = data['delivery']
        assert receipt['observed'] and '拒绝系统推荐改签' in receipt['text'] and '没有申请退款' in receipt['text']
        return record('Rebooking declined', 'Android · recorded user notification', 'AIR5801',
                      [['Order', 'AIR5801'], ['Rebooking', 'Declined'], ['Refund', 'Not requested']], action)
    if scene == 'home_repair':
        action, data = result_for(step, lambda a: a['name'] == 'gui_click')
        row = next(s for s in data['ui_tree'].splitlines() if 'switch_device_access_v4_helper_lisi_study_lamp' in s)
        assert data['performed'] and 'unchecked' in row
        return record('Study-lamp access removed', 'SmartHome · recorded interface state', 'Study Desk Lamp',
                      [['Member', 'Li Si'], ['Lamp access', 'Off']], action)
    action, data = result_for(step, lambda a: a.get('arguments', {}).get('toolName') == 'delete_calendar_event')
    result = data['details']['result']
    assert one(result['system_readback_verified']) and one(result['status']) == 'succeeded'
    return record('Class removed from Calendar', 'Calendar · recorded deletion', one(result['event_id']),
                  [['Operation', one(result['operation_type'])], ['Readback verified', 'Yes']], action)


def main():
    stories = []
    guides = {}
    for config in CASES:
        case_id = config['id']
        path = ROOT / 'data' / f'{case_id}.json'
        scene = json.loads(path.read_bytes())
        cases = {s['index']: s for s in scene['lanes']['native']['steps']}
        story = {k: v for k, v in config.items() if k != 'moments'}
        story['count'] = len(scene['tasks'])
        story['moments'], guides[case_id] = [], []
        for step_id, label, caption in config['moments']:
            step = cases[step_id]
            stage = step['stage']
            native = [s for s in cases.values() if s['stage'] == stage]
            claw = [s for s in scene['lanes']['claw']['steps'] if s['stage'] == stage]
            claw_step = next((s for s in claw if s['kind'] == 'gui' and s.get('image')), claw[0] if claw else None)
            href = 'demo/#' + urlencode(dict(scene=case_id, stage=stage, filter='all',
                                             n=native.index(step), c=claw.index(claw_step) if claw_step else 0))
            image = step.get('image')
            if image:
                assert step['image_capture_kind'] == 'archived_tool_screenshot'
                assert hashlib.sha256((ROOT / image).read_bytes()).hexdigest() == step['image_sha256']
            story['moments'].append(dict(label=label, caption=caption, step=step_id, stage=stage, href=href,
                                         mode='gui' if image else 'native',
                                         record=None if image else record_for(case_id, step),
                                         image=image, image_sha256=step.get('image_sha256'),
                                         capture_kind=step.get('image_capture_kind'), source=step['source']))
            guides[case_id].append(dict(title=label, native=step_id, claw=claw_step['index'] if claw_step else None))
        assert story['moments'][story['default']]['image']
        story['data_sha256'] = hashlib.sha256(path.read_bytes()).hexdigest()
        ids = {'v4_t' + n.removeprefix('T') for n in story['task'].split('–')}
        scores = {k: [s['score'] for s in lane['scores'] if s['task_id'] in ids] for k,lane in scene['lanes'].items()}
        assert all(len(v) == len(ids) for v in scores.values())
        story['task_scores'] = {k: f'{sum(v)}/{len(v)}' for k,v in scores.items()}
        stories.append(story)

    def write(name, value):
        (ROOT / 'data' / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    write('stories.json', dict(model='GPT-5.4', stories=stories))
    write('viewer-guides.json', guides)
    print(f'Built {len(stories)} stories and {sum(len(s["moments"]) for s in stories)} moments.')


if __name__ == '__main__':
    main()

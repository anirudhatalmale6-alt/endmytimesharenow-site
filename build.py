#!/usr/bin/env python3
"""Builds the End My Timeshare Now site from src/ into the repo root.
Edit CONFIG, then run:  python3 build.py"""
import json, html, os
H = os.path.dirname(os.path.abspath(__file__))

CONFIG = {
    'DOMAIN':   'endmytimesharenow.com',
    'BRAND':    'End My Timeshare Now',
    'BRAND_HTML': 'End My Timeshare <b>Now</b>',
    'MARK':     'EMT',
    'COMPANY':  'Legal Advocate Group',
    'ADDRESS':  '4400 RT 9 South, Suite 1000, Freehold, NJ 07728',
    'PHONE':    '',
    'LAW_STATE': 'New Jersey',
    # Who the visitor agrees can call/text them. Must name the company that will actually call.
    'CONSENT_PARTY': 'End My Timeshare Now, operated by Legal Advocate Group, and the timeshare exit companies and attorneys it works with',
    'UPDATED':  '31 December 2026',
    # Google Sheet script /exec URL. '' = test mode (nothing sent, noindex).
    'ENDPOINT': 'https://script.google.com/macros/s/AKfycbwDNgI6kS38KeKG1Urw-Qu8WadMY19hi6-IL7-BjfCWcR4y2LkU0Y4EP4956sMuydW6/exec',
    'LEAD_SECRET': 'emt-Qx7Lr2Vw9Kd4Tz',
    # Buyer's rules. e.g. {'mustAnswer': {'mortgage': 'Yes'}, 'excludedResorts': ['RCI']}
    'RULES':    {'mustAnswer': {}, 'excludedResorts': []},
    # Media buyer's Google Tag Manager container, e.g. 'GTM-XXXXXXX'. '' = none.
    'GTM_ID':   '',
    # Direct Google Ads conversion 'AW-123/label' (only if NOT done through GTM). '' = none.
    'GADS_SEND_TO': '',
}

def gtm(cid):
    if not cid: return ''
    return ('<!-- Media buyer\'s Google tag (%s) -->\n<script async src="https://www.googletagmanager.com/gtm.js?id=%s"></script>\n'
            '<script>\n  window.dataLayer = window.dataLayer || [];\n  function gtag(){dataLayer.push(arguments);}\n  gtag(\'js\', new Date());\n</script>\n') % (cid, cid)

def fill(s, extra=None):
    c = dict(CONFIG); c.update(extra or {})
    live = bool(c['ENDPOINT'])
    rep = {
        '{{GTM}}': gtm(c['GTM_ID']) if live else '',
        '{{ROBOTS}}': 'index,follow' if live else 'noindex,nofollow',
        '{{ADDRESS_BR}}': '<br>'.join(html.escape(x.strip()) for x in c['ADDRESS'].split(',', 1)),
        '{{PHONE_LINE}}': ('<br>\n      Telephone: ' + html.escape(c['PHONE'])) if c['PHONE'] else '',
        '{{ENDPOINT}}': json.dumps(c['ENDPOINT']),
        '{{LEAD_SECRET}}': json.dumps(c['LEAD_SECRET']),
        '{{RULES}}': json.dumps(c['RULES']),
        '{{GADS_SEND_TO}}': json.dumps(c['GADS_SEND_TO']),
    }
    for k in ('BODY', 'SCRIPT'):
        if k in c: rep['{{%s}}' % k] = c[k]
    for k in ('BRAND_HTML', 'MARK'):
        rep['{{%s}}' % k] = c[k]
    for k in ('DOMAIN', 'BRAND', 'COMPANY', 'ADDRESS', 'CONSENT_PARTY', 'UPDATED', 'LAW_STATE', 'TITLE'):
        if k in c: rep['{{%s}}' % k] = html.escape(c[k])
    for a, b in rep.items():
        s = s.replace(a, b)
    assert '{{' not in s, s[s.index('{{'):s.index('{{') + 40]
    return s

def rd(p): return open(os.path.join(H, 'src', p)).read()

script = fill(rd('page.js'))
open(os.path.join(H, 'index.html'), 'w').write(fill(rd('index.tpl.html'), {'SCRIPT': script}))
for name, title in (('privacy', 'Privacy Policy'), ('terms', 'Terms & Conditions')):
    body = fill(rd(name + '.body.html'))
    open(os.path.join(H, name + '.html'), 'w').write(fill(rd('legal.tpl.html'), {'BODY': body, 'TITLE': title}))
open(os.path.join(H, 'CNAME'), 'w').write(CONFIG['DOMAIN'] + '\n')
print('built', 'LIVE' if CONFIG['ENDPOINT'] else 'TEST MODE')

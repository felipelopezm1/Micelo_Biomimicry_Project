#!/usr/bin/env python3
"""
RI³ v2 · link check. Not part of the site: a tool for whoever maintains it.

Opens /v2/ in a real browser (Playwright), in Spanish and in English, collects
every href and src of the rendered page, of the demo portal once entered and of
every panel (the featured event, each person, nucleus, symposium and
publication), and checks each one:

  #anchor            the element exists in the page, or it is a panel's address
  /docs /media ...   the file is served, with the right kind of content
                     (the dev server answers a missing file with the app's HTML,
                     so the content type is checked, not only the status)
  mailto:            a well-formed address
  http(s)://         listed; fetched only with --external (they are other people's sites)

Run:  python3 src/v2/tools/check-links.py [--base http://127.0.0.1:5170] [--external]
Needs Playwright for Python and a Chrome (PLAYWRIGHT_PATH and CHROME_PATH may point at them).
Exit code 0 when every internal link is good.
"""
import json, os, re, sys, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

if os.environ.get('PLAYWRIGHT_PATH'):
    sys.path.insert(0, os.environ['PLAYWRIGHT_PATH'])
from playwright.sync_api import sync_playwright

ARGS = sys.argv[1:]
BASE = ARGS[ARGS.index('--base') + 1] if '--base' in ARGS else 'http://127.0.0.1:5170'
EXTERNAL = '--external' in ARGS
CHROME = os.environ.get('CHROME_PATH') or None

COLLECT = '''(scope) => [...scope.querySelectorAll('[href], [src]')].map((el) => ({
  tag: el.tagName.toLowerCase(), url: el.getAttribute('href') ?? el.getAttribute('src'),
  text: (el.textContent || el.getAttribute('alt') || '').trim().replace(/\\s+/g, ' ').slice(0, 60) }))'''

KIND = [(r'\.pdf$', 'application/pdf'), (r'\.(jpe?g|png|webp|gif|avif)$', 'image/'), (r'\.svg$', 'image/svg'), (r'\.(js|mjs)$', 'javascript'), (r'\.css$', 'css'), (r'\.ics$', 'text/calendar')]


def fetch(url, method='GET'):
    try:
        req = urllib.request.Request(url, method=method, headers={'User-Agent': 'ri3-link-check'})
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, r.headers.get('content-type', ''), int(r.headers.get('content-length') or 0)
    except urllib.error.HTTPError as e:
        return e.code, '', 0
    except Exception as e:  # noqa
        return 0, str(e)[:80], 0


def main():
    found = {}  # url -> set of places
    ids = set()
    routes = set()

    def add(items, where):
        for it in items:
            if it['url'] is None:
                continue
            found.setdefault(it['url'], set()).add(f"{where} <{it['tag']}> {it['text']}".strip())

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME) if CHROME else p.chromium.launch()
        for lang in ('es', 'en'):
            page = browser.new_page(viewport={'width': 1280, 'height': 800})
            page.goto(f'{BASE}/v2/?lang={lang}')
            page.wait_for_function('window.__site && window.__site.ready')
            add(page.evaluate(f'({COLLECT})(document)'), f'{lang} page')
            ids |= set(page.evaluate('[...document.querySelectorAll("[id]")].map((e) => e.id)'))
            # the members list is written when it is first shown
            page.evaluate('''() => { const b = document.querySelector('[data-view-toggle]'); if (document.querySelector('[data-people-list]').hidden) b.click(); }''')
            add(page.evaluate(f'({COLLECT})(document.querySelector("#miembros"))'), f'{lang} members list')
            # inside the demo portal
            page.evaluate('''() => { const f = document.querySelector('[data-portal-form]'); f?.requestSubmit(); }''')
            page.wait_for_timeout(300)
            add(page.evaluate(f'({COLLECT})(document.querySelector("#portal"))'), f'{lang} portal (inside the demo)')
            page.evaluate('''() => document.querySelector('[data-portal-leave]')?.click()''')
            # every panel, by its own address
            here = sorted(set(page.evaluate('[...document.querySelectorAll("[data-open]")].map((e) => e.dataset.open)')))
            content = page.evaluate('''async () => (await import('/src/shared/i18n.js')).loadContent()''')
            here = sorted(set(here) | {'persona-' + x['id'] for x in content['members']['people']} | {'nucleo-' + x['id'] for x in content['nuclei']}
                          | {'simposio-' + x['id'] for x in content['events']['symposia']} | {'publicacion-' + x['id'] for x in content['publications']['items']} | {'evento-mar-cantabrico'})
            for route in here:
                page.evaluate('(r) => { location.hash = r; }', route)
                page.wait_for_function('(r) => document.getElementById("panel").open && location.hash === "#" + r && document.querySelector("#panel-title")', arg=route, timeout=8000)
                add(page.evaluate(f'({COLLECT})(document.getElementById("panel"))'), f'{lang} panel #{route}')
                routes.add(route)
            page.close()
        browser.close()

    internal, anchors, mails, external, other = [], [], [], [], []
    for url in found:
        if url.startswith('#'):
            anchors.append(url)
        elif url.startswith('mailto:'):
            mails.append(url)
        elif re.match(r'https?://', url):
            external.append(url)
        elif url.startswith('/'):
            internal.append(url)
        else:
            other.append(url)

    bad = []
    for a in anchors:
        name = urllib.request.unquote(a[1:])
        if name and name not in ids and name not in routes:
            bad.append((a, 'no element and no panel with this address'))
    for m in mails:
        if not re.match(r'^mailto:[^@\s?]+@[^@\s?]+\.[a-z]{2,}(\?.*)?$', m):
            bad.append((m, 'malformed mailto'))
    for o in other:
        bad.append((o, 'relative or unknown kind of address'))

    def check(url):
        status, ctype, size = fetch(BASE + url)
        path = url.split('?')[0].split('#')[0].lower()
        want = next((kind for pattern, kind in KIND if re.search(pattern, path)), None)
        if status != 200:
            return url, f'HTTP {status} {ctype}'
        if want == 'css' and 'javascript' in ctype:
            return url, None  # the dev server hands a stylesheet to a plain request as a module
        if want and want not in ctype:
            return url, f'served as {ctype or "nothing"}, expected {want} (missing file?)'
        if not want and not (path.endswith('/') or 'html' in ctype or 'javascript' in ctype or 'css' in ctype):
            return url, f'unexpected content type {ctype}'
        return url, None

    with ThreadPoolExecutor(8) as pool:
        for url, problem in pool.map(check, internal):
            if problem:
                bad.append((url, problem))

    ext_bad = []
    if EXTERNAL:
        def check_ext(url):
            status, info, _ = fetch(url, 'GET')
            return url, status, info
        with ThreadPoolExecutor(2) as pool:  # gently: these are other people's servers
            for url, status, info in pool.map(check_ext, external):
                if status == 0 or status >= 400:
                    ext_bad.append((url, status, info))

    by = lambda prefix: sum(1 for u in internal if u.startswith(prefix))
    print(f'addresses found: {len(found)} (in the page, the members list, the demo portal and {len(routes)} panels, es + en)')
    print(f'  anchors inside the page: {len(anchors)}   mailto: {len(mails)}   external: {len(external)}')
    print(f'  internal files and pages: {len(internal)}  (/docs/ {by("/docs/")}, /media/ {by("/media/")}, /brand/ {by("/brand/")}, /src/ {by("/src/")}, other {len(internal) - by("/docs/") - by("/media/") - by("/brand/") - by("/src/")})')
    print(f'broken internal links: {len(bad)}')
    for url, problem in bad:
        print(f'  BROKEN {url}  ·  {problem}  ·  {sorted(found[url])[:3]}')
    if EXTERNAL:
        print(f'external addresses that did not answer well: {len(ext_bad)} of {len(external)} (other sites: some refuse robots)')
        for url, status, info in ext_bad:
            print(f'  {status or "no answer"} {url} {info}  ·  {sorted(found[url])[:1]}')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()

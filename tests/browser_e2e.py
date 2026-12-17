"""Real Chromium acceptance tests. Run --target angular against `npm start`.

--target preview --fixture uses exact local preview source and assets fulfilled by
Playwright, without network navigation (for restricted CI environments).
"""
import argparse
import json
import mimetypes
import os
from pathlib import Path
import re
import sys
import traceback
from urllib.parse import unquote, urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
CATEGORIES = ['All Songs','Danish','Top 100','Party','Pop','Rock','Dance','90\u2019s','80\u2019s','70\u2019s','Duets','Oldies','Halloween','Christmas']
parser = argparse.ArgumentParser()
parser.add_argument('--target', choices=['angular','preview'], default='angular')
parser.add_argument('--url', default='http://localhost:4201')
parser.add_argument('--fixture', action='store_true')
parser.add_argument('--chromium', default=os.environ.get('CHROMIUM_PATH'))
parser.add_argument('--evidence', type=Path, default=ROOT/'docs'/'acceptance-evidence'/'angular-browser')
parser.add_argument('--only', choices=['desktop','responsive','no-recording','room-b','offline-screen','preload-failure','short-session'])
args = parser.parse_args()
if args.fixture and args.target != 'preview': parser.error('--fixture tests the offline preview, not Angular')
args.evidence.mkdir(parents=True, exist_ok=True)
passed = []
failures = []

def note(name):
    passed.append(name)
    print('PASS:', name, flush=True)

def open_app(page):
    if not args.fixture:
        url=args.url if args.target=='angular' else args.url.rstrip('/')+'/preview.html'
        page.goto(url, timeout=10000)
        if args.target=='angular':
            expect(page.locator('app-root[ng-version]')).to_be_attached(timeout=10000)
        return
    # All HTTP requests for the virtual origin are resolved to the real archive files.
    # No external web access, mocked component behavior, or production API is used.
    def fulfill(route):
        path = (ROOT / unquote(urlsplit(route.request.url).path).lstrip('/')).resolve()
        if ROOT not in path.parents or not path.is_file():
            route.abort(); return
        route.fulfill(path=str(path), content_type=mimetypes.guess_type(path.name)[0] or 'application/octet-stream')
    page.route('https://karaoke.invalid/**', fulfill)
    html = (ROOT/'preview.html').read_text().replace('<head>','<head><base href="https://karaoke.invalid/">')
    for f in ['preview/flow.css','preview/preview.css']:
        css=(ROOT/f).read_text().replace('../src/assets/','src/assets/')
        html=html.replace(f'<link rel="stylesheet" href="{f}">',f'<style>{css}</style>')
    for f in ['preview/core.js','preview/preview.js']:
        html=html.replace(f'<script src="{f}" defer></script>','')
    page.set_content(html)
    for f in ['preview/core.js','preview/preview.js']:
        page.add_script_tag(content=(ROOT/f).read_text())


def button(page, pattern):
    return page.get_by_role('button', name=re.compile(pattern, re.I))

def click(page, pattern):
    button(page,pattern).click()

def heading(page, text):
    expect(page.get_by_role('heading',name=re.compile(text,re.I))).to_be_visible()

def login(page, *, check_invalid=False):
    open_app(page)
    field=page.locator('#securityCode' if args.target=='angular' else '#code')
    if check_invalid:
        field.fill('   ');click(page,'^Sign In with Code$');expect(page.get_by_role('alert')).to_be_visible()
    field.fill('demo');click(page,'^Sign In with Code$')
    expect(page.get_by_role('navigation', name='Song categories')).to_be_visible()

def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), f'page horizontal overflow at {page.viewport_size}'

def check_images(page):
    page.wait_for_function("Array.from(document.images).filter(i=>i.loading!=='lazy').every(i=>i.complete&&i.naturalWidth>0)")

def shot(page,name):
    page.screenshot(path=str(args.evidence/f'{args.target}-{name}.png'), animations='disabled')

def choose_theme(page, name='Maximum Gold'):
    click(page,'^MP3 Karaoke');heading(page,'Choose your LED background')
    expect(button(page,'Find a song')).to_be_disabled()
    click(page,'^'+name);expect(button(page,'Find a song')).to_be_enabled();click(page,'Find a song')
    heading(page,'Select your karaoke song')

def choose_screen(page, room='A'):
    click(page,'Choose screens');heading(page,'Choose the LED destination');expect(button(page,'Review selection')).to_be_disabled()
    click(page,'Karaoke Room '+room);expect(button(page,'Review selection')).to_be_enabled();click(page,'Review selection');heading(page,'Confirm before playback')

def assert_sync(page):
    video=page.locator('.screens video.original-video')
    if page.locator('.video-label').count():
        expect(video).to_be_attached()
        # The audience uses the unchanged video pixels; only the singer uses HTML lyrics.
        expect(page.locator('.screens .screen').first.locator('.lyrics')).to_have_count(0)
        page.wait_for_function("""() => {const v=document.querySelector('.original-video'),s=document.querySelector('#flow-seek');return v && s && v.readyState>=2 && !v.seeking && Math.abs(v.currentTime - Number(s.value)) < 1.35;}""",timeout=8000)
        expect(video).to_be_visible()
        expect(page.locator('.screens .singer .active-line')).to_have_count(1)
        texts=page.locator('.screens .singer .active-line').all_text_contents()
        assert len(texts)==1, texts
        return texts[0]
    expect(page.locator('.screens .active-line')).to_have_count(2)
    texts=page.locator('.screens .active-line').all_text_contents()
    assert len(texts)==2 and texts[0]==texts[1], texts
    return texts[0]

def set_range(page,value,which='seek'):
    selector = '#flow-'+which if args.target=='angular' else '#'+which
    page.locator(selector).fill(str(value))
    return page.locator(selector)


def desktop(page):
    login(page,check_invalid=True)
    nav=page.get_by_role('navigation',name='Song categories')
    labels=nav.get_by_role('button').all_inner_texts()
    assert [x.strip() for x in labels]==CATEGORIES, labels
    check_images(page);no_overflow(page)
    assert nav.evaluate('(e)=>e.scrollWidth <= e.clientWidth + 1'), 'desktop category strip clipped'
    shot(page,'desktop-home');note('desktop login validation, 14 ordered categories, local assets, no clipping')
    search=page.locator('#karaoke-search' if args.target=='angular' else '#home-search')
    click(page,'^Danish$');search.fill('Nordlys');expect(page.get_by_text('Northern Light Parade',exact=True)).to_be_visible()
    search.fill('zz-not-a-song');expect(page.get_by_text('No matching songs',exact=False).first).to_be_visible()
    search.fill('');click(page,'^All Songs$');note('dashboard category + artist search and empty state')
    if args.target=='angular':
        guest=page.get_by_role('navigation',name='Guest navigation')
        for name in ['Home','Search','Playlists','Genres','New','Favorites','History']:
            expect(guest.get_by_role('button',name=name,exact=True)).to_be_visible()
        guest.get_by_role('button',name='Playlists',exact=True).click();expect(page.locator('.playlist-tile').first).to_be_visible();page.locator('.playlist-tile').first.click()
        guest.get_by_role('button',name='Home',exact=True).click();click(page,'Advanced filters');expect(page.locator('#karaoke-feature-panel')).to_be_visible();page.keyboard.press('Escape');expect(page.locator('#karaoke-feature-panel')).to_have_count(0)
        guest.get_by_role('button',name='Home',exact=True).click();click(page,r'^Song details: APT\. by');click(page,'Add to favorites');click(page,'Close content preview');guest.get_by_role('button',name='Favorites',exact=True).click();expect(page.get_by_text('Your Favorites',exact=True)).to_be_visible();expect(page.get_by_text('APT.',exact=True)).to_be_visible();click(page,r'^Song details: APT\. by');click(page,'Remove from favorites');click(page,'Close content preview');expect(page.get_by_text('Nothing here yet',exact=True)).to_be_visible()
        guest.get_by_role('button',name='History',exact=True).click();expect(page.get_by_text('Preview History',exact=True)).to_be_visible()
        guest.get_by_role('button',name='New',exact=True).click();expect(page.get_by_text('New Songs',exact=True)).to_be_visible()
        guest.get_by_role('button',name='Home',exact=True).click();note('all restored guest navigation controls, playlists and advanced filter panel')
    # Early optional preference does not constitute consent.
    page.locator('#record-preference').check()
    choose_theme(page)
    expect(button(page,'Choose screens')).to_be_disabled()
    field=page.locator('#flow-search');field.fill('zz-not-a-song');expect(page.get_by_text('No matching demo tracks',exact=False)).to_be_visible()
    field.fill('paper satellites');click(page,'^Select Saturday Satellites$');expect(field).to_have_value('paper satellites')
    click(page,'Clear filters');click(page,'^Add December Lanterns to queue$');click(page,'^Add Two Voices, One Sky to queue$')
    click(page,'^Move Two Voices, One Sky up$');expect(page.locator('.queued').first).to_contain_text('1. Two Voices')
    click(page,'^Remove December Lanterns from queue$');expect(page.locator('.queued')).to_have_count(1)
    field.fill('Saturday');click(page,'Back$');click(page,'Back$');click(page,'^MP3 Karaoke');click(page,'Find a song')
    expect(field).to_have_value('Saturday');expect(page.locator('.queue-panel')).to_contain_text('Two Voices, One Sky');expect(button(page,'Choose screens')).to_be_enabled()
    shot(page,'mp3-catalog');note('MP3 theme gating, mode search, selection, ordered queue and Back draft preservation')
    choose_screen(page,'A');expect(page.get_by_text('Main LED Wall A',exact=True)).to_be_visible();expect(page.get_by_text('Singer Monitor A',exact=True)).to_be_visible()
    expect(page.get_by_role('checkbox',name=re.compile('Request recording',re.I))).to_be_checked()
    expect(button(page,'Start Karaoke')).to_be_disabled();page.get_by_role('checkbox',name=re.compile('I confirm',re.I)).check();expect(button(page,'Start Karaoke')).to_be_enabled()
    click(page,'Back$');expect(button(page,'Karaoke Room B')).to_have_count(0);click(page,'Back$');click(page,'Back$');click(page,'^Neon Stage');click(page,'Find a song');click(page,'Choose screens');click(page,'Review selection');expect(button(page,'Start Karaoke')).to_be_disabled();page.get_by_role('checkbox',name=re.compile('I confirm',re.I)).check()
    shot(page,'review');note('room-only linked screen pair, consent gate, changed theme invalidates consent')
    click(page,'Start Karaoke');heading(page,'Now singing.*Saturday Satellites');page.wait_for_timeout(1250)
    click(page,'^Pause$');assert_sync(page);pos=page.locator('#flow-seek' if args.target=='angular' else '#seek').input_value();page.wait_for_timeout(700);assert page.locator('#flow-seek' if args.target=='angular' else '#seek').input_value()==pos
    set_range(page,9);first=assert_sync(page);set_range(page,45);assert_sync(page)
    assert page.locator('.screens .lyrics p:visible').count()==8
    set_range(page,9);assert assert_sync(page)==first
    set_range(page,37,'volume');expect(page.get_by_text('37%',exact=True)).to_be_visible()
    click(page,'^Resume$');page.wait_for_timeout(450);shot(page,'mp3-playback');click(page,'Next song');heading(page,'Now singing.*Two Voices');assert assert_sync(page)!=first
    expect(button(page,'Next song')).to_be_disabled();page.wait_for_timeout(1250)
    page.once('dialog',lambda d:d.dismiss());click(page,'Stop.*return home');heading(page,'Now singing')
    page.once('dialog',lambda d:d.accept());click(page,'Stop.*return home');expect(nav).to_be_visible();note('shared track-specific lyrics, pause/resume, seek, volume, queue advance and stop cancel/confirm')
    if args.target=='angular':
        expect(page.get_by_text('Signage restored (simulation)',exact=True)).to_be_visible();page.get_by_role('navigation',name='Guest navigation').get_by_role('button',name='History',exact=True).click();expect(page.get_by_text('Two Voices, One Sky',exact=True)).to_be_visible()
    click(page,'My Recordings');heading(page,'My Recordings');assert page.locator('.record-row').count()==2
    page.locator('.record-row').first.get_by_role('button',name='Review',exact=True).click();heading(page,'Performance details')
    with page.expect_download() as download_info:
        page.locator('.record-row').first.get_by_role('button',name='Download details').click()
    downloaded=json.loads(Path(download_info.value.path()).read_text());assert downloaded['demo'] and downloaded['consent'] and not downloaded['mediaAvailable'];assert downloaded['duration']>0
    page.once('dialog',lambda d:d.dismiss());page.locator('.record-row').first.get_by_role('button',name='Delete').click();expect(page.locator('.record-row')).to_have_count(2)
    page.once('dialog',lambda d:d.accept());page.locator('.record-row').first.get_by_role('button',name='Delete').click();expect(page.locator('.record-row')).to_have_count(1)
    shot(page,'recordings');click(page,'Back$');note('recording metadata list, review, JSON download and safe deletion')
    # Explicit media card routes and direct MP3 action. Test category filtering in the guided catalog.
    click(page,'^Music Videos');heading(page,'Select your music video');assert 'Theme' not in page.locator('.steps').inner_text()
    page.locator('#flow-category').select_option('danish');expect(button(page,'^Select Northern Light Parade$')).to_be_visible();expect(button(page,'^Select Neon Afterglow$')).to_have_count(0)
    page.locator('#flow-category').select_option('halloween');expect(page.get_by_text('No matching demo tracks',exact=False)).to_be_visible();click(page,'Clear filters');expect(button(page,'^Select Neon Afterglow$')).to_be_visible()
    click(page,'Back$');search.fill('Saturday Satellites');click(page,'^Sing Saturday Satellites$');heading(page,'Choose your LED background');expect(button(page,'Find a song')).to_be_disabled();click(page,'^Neon Stage');click(page,'Find a song');expect(button(page,'Choose screens')).to_be_enabled();expect(page.locator('.queue-panel')).to_contain_text('Saturday Satellites')
    click(page,'Back$');click(page,'Back$');note('explicit video mode, guided category filtering, direct MP3 selection without theme bypass')
    # Direct song and no-theme video route, including automatic completion.
    search.fill('Northern Light Parade');click(page,'^Sing Northern Light Parade$');heading(page,'Select your music video');assert 'Theme' not in page.locator('.steps').inner_text();assert page.locator('.theme-reminder').count()==0
    expect(button(page,'Choose screens')).to_be_enabled();choose_screen(page,'A');expect(page.get_by_role('checkbox',name=re.compile('Request recording',re.I))).not_to_be_checked();click(page,'Start Karaoke');heading(page,'Now singing.*Northern Light Parade');expect(page.locator('.video-label')).to_be_visible();assert_sync(page);shot(page,'video-playback')
    set_range(page,59);expect(nav).to_be_visible(timeout=8000);click(page,'My Recordings');expect(page.locator('.record-row')).to_have_count(1);click(page,'Back$');click(page,'Sign Out');expect(page.locator('#securityCode' if args.target=='angular' else '#code')).to_be_visible();note('direct video selection, no theme, automatic completion, no unconsented record, sign-out')


def responsive(page, width):
    login(page);no_overflow(page);check_images(page);shot(page,f'{width}-home')
    choose_theme(page,'Disco Lights');no_overflow(page);click(page,'^Select Saturday Satellites$');click(page,'^Add December Lanterns to queue$');no_overflow(page);shot(page,f'{width}-catalog')
    choose_screen(page,'A');no_overflow(page);click(page,'Start Karaoke');heading(page,'Now singing');assert_sync(page);no_overflow(page);shot(page,f'{width}-playback')
    page.once('dialog',lambda d:d.accept());click(page,'Stop.*return home');search=page.locator('#karaoke-search' if args.target=='angular' else '#home-search');search.fill('Neon Afterglow');click(page,'^Sing Neon Afterglow$');heading(page,'Select your music video');no_overflow(page);choose_screen(page,'A');no_overflow(page);click(page,'Start Karaoke');heading(page,'Now singing');no_overflow(page);assert_sync(page);page.once('dialog',lambda d:d.accept());click(page,'Stop.*return home');click(page,'My Recordings');heading(page,'My Recordings');no_overflow(page);expect(page.get_by_text('No demo recordings yet',exact=False)).to_be_visible();note(f'{width}px responsive MP3 and video journeys + empty recordings')

def scenario(page, name):
    global args
    original=args.url
    args.url=original.rstrip('/')+'/#/login?demoScenario='+name
    try:
        login(page)
        print('SCENARIO',name,'URL',page.url,'BOOKING',page.locator('.booking-banner').inner_text(),flush=True)
        if name=='no-recording':
            expect(page.locator('#record-preference')).to_be_disabled();choose_theme(page);click(page,'^Select Saturday Satellites$');choose_screen(page);expect(page.get_by_role('checkbox',name=re.compile('Request recording',re.I))).to_be_disabled();click(page,'Start Karaoke');heading(page,'Now singing');expect(page.get_by_text('Recording off',exact=True)).to_be_visible()
        elif name=='room-b':
            choose_theme(page);click(page,'^Select Saturday Satellites$');click(page,'Choose screens');expect(button(page,'Karaoke Room A')).to_have_count(0);click(page,'Karaoke Room B');click(page,'Review selection');heading(page,'Confirm before playback');expect(page.get_by_text('Main LED Wall B',exact=True)).to_be_visible()
        elif name=='offline-screen':
            choose_theme(page);click(page,'^Select Saturday Satellites$');click(page,'Choose screens');click(page,'Karaoke Room A');expect(button(page,'Review selection')).to_be_disabled();expect(page.get_by_text('This pair is unavailable',exact=False)).to_be_visible()
        elif name=='preload-failure':
            choose_theme(page);click(page,'^Select Saturday Satellites$');choose_screen(page);click(page,'Start Karaoke');expect(page.get_by_role('alert')).to_contain_text('Preparation failed');heading(page,'Confirm before playback');shot(page,'preload-error');click(page,'Retry Start Karaoke');heading(page,'Now singing')
        elif name=='short-session':
            choose_theme(page);click(page,'^Select Saturday Satellites$');choose_screen(page);click(page,'Start Karaoke');heading(page,'Now singing');click(page,'^Pause$');expect(page.locator('#securityCode')).to_be_visible(timeout=25000);expect(page.get_by_text('Demo session expired',exact=False)).to_be_visible()
        note('Angular demo scenario: '+name)
    finally: args.url=original

with sync_playwright() as p:
    options={'headless':True}
    if args.chromium: options['executable_path']=args.chromium
    browser=p.chromium.launch(**options)
    print('Chromium:',browser.version,'target:',args.target,'fixture:',args.fixture,flush=True)
    scenarios=[(1440,900,desktop),(768,1024,lambda pg:responsive(pg,768)),(390,844,lambda pg:responsive(pg,390)),(320,800,lambda pg:responsive(pg,320))]
    if args.target=='angular':
        scenarios += [(1280,900,lambda pg,n=n:scenario(pg,n)) for n in ['no-recording','room-b','offline-screen','preload-failure','short-session']]
    if args.only:
        scenarios = [item for item in scenarios if (args.only=='desktop' and item[0]==1440) or (args.only=='responsive' and item[0] in (768,390,320)) or (args.only not in ('desktop','responsive') and item[0]==1280 and item[2].__defaults__==(args.only,))]
    for width,height,fn in scenarios:
        page=browser.new_page(viewport={'width':width,'height':height},accept_downloads=True)
        page.set_default_timeout(5000)
        errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('response',lambda r: errors.append(f'HTTP {r.status} {r.url}') if r.status>=400 else None)
        try:
            fn(page)
            assert not errors, errors
            note(f'{width}px no uncaught JavaScript errors')
        except Exception as exc:
            failures.append({'viewport':width,'error':str(exc),'traceback':traceback.format_exc()});print('FAIL:',width,repr(exc),traceback.format_exc(),flush=True)
            if args.target=='angular' and not page.locator('app-root[ng-version]').count():
                page.close(); print('BLOCKED: no actual Angular application loaded; remaining scenarios not executed.',flush=True); break
            if args.target=='preview' or page.locator('app-root[ng-version]').count(): shot(page,f'{width}-failure')
        finally:page.close()
    browser.close()
result={'target':args.target,'fixture':args.fixture,'passed':passed,'failures':failures}
(args.evidence/f'{args.target}-results.json').write_text(json.dumps(result,indent=2))
print(f'{len(passed)} passed checks; {len(failures)} failed scenarios',flush=True)
sys.exit(bool(failures))

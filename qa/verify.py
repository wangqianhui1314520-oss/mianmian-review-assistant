"""End-to-end test of the shipped Windows executable, isolated from real data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,subprocess,json,tempfile,time,urllib.request,urllib.error,re,hashlib,shutil
from concurrent.futures import ThreadPoolExecutor
base=Path(__file__).resolve().parents[1]
root=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else base
exe=root/'启动回评台-Kimi.exe'
screens=base/'screens'/'regression';screens.mkdir(parents=True,exist_ok=True)
http=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def launch(tmp):
 global proc,url,host,key
 proc=subprocess.Popen([str(exe),'--test'],cwd=root,env=dict(os.environ,TAO_DATA=tmp,PYTHONUTF8='1',PYTHONIOENCODING='utf8'),stdout=subprocess.PIPE,encoding='utf8',errors='replace',creationflags=subprocess.CREATE_NO_WINDOW)
 proc.stdout.readline()
 url=proc.stdout.readline().strip()
 assert url.startswith('http://127.0.0.1:'),url[:5]
 host,key=url.split('#')
def api(endpoint,data=None,expected=200,owner=True):
 req=urllib.request.Request(host+'api/'+endpoint,headers={'X-Owner':key if owner else '','Content-Type':'application/json'},data=None if data is None else json.dumps(data).encode())
 try:
    with http.open(req,timeout=60) as res:status,body=res.status,json.load(res)
 except urllib.error.HTTPError as err:
    status,body=err.code,json.load(err)
 assert status==expected or expected is None,(endpoint,status,str(body)[:100])
 return body if expected else status
def shutdown():
 try:api('exit',{});assert proc.wait(15)==0
 except Exception:
    if proc.poll() is None:proc.terminate()
    raise
def shot(name):
 p.mouse.move(6,6);p.wait_for_timeout(300)
 p.screenshot(path=screens/name,animations='disabled')
def click(t):p.get_by_text(t,exact=True).last.click()
def dialog(t):p.locator('dialog').get_by_text(t,exact=True).click()
def consent(code,first=False):
 p.locator('dialog input[type=password]').first.fill(code)
 if first:p.locator('dialog input[type=password]').last.fill(code)
 p.locator('dialog input[type=checkbox]').check()
def screen():
 global p
 errors=[]
 with sync_playwright() as w:
    browser=w.chromium.launch(channel='chrome')
    p=browser.new_page(viewport={'width':1440,'height':900})
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(5500)
    p.goto(url);p.wait_for_selector('#review:enabled')
    assert '汤洒出来' in p.locator('.composer textarea').input_value()
    shot('01-工作台.png')
    for wd,ht in [(390,844),(320,740),(1024,768),(1366,768)]:
        p.set_viewport_size({'width':wd,'height':ht})
        assert p.evaluate("document.body.scrollWidth")<=wd
        box=p.locator('#review').bounding_box()
        if wd>=1024:assert box['y']+box['height']<=ht
    p.set_viewport_size({'width':1440,'height':900})
    click('简短直接');t=p.locator('.composer textarea').input_value()
    click('正式周到');assert t!=p.locator('.composer textarea').input_value()
    click('亲切自然')
    if api('state')['model']:
        click('本机复核')
        p.locator('dialog').wait_for(timeout=52000)
        assert 'Qwen2.5' in p.locator('dialog').inner_text()
        print('QWEN local model running, review returned:',p.locator('dialog .tag').inner_text())
        dialog('保留原稿')
    click('录入评价')
    p.fill('#input','卤蛋和筷子都没给，怎么吃？ 王女士，电话 13800000000\n鱼籽拌面口感很棒\n汤有点淡，其他还行')
    dialog('分类并生成草稿')
    p.wait_for_selector('aside');assert '13800000000' not in p.inner_text('body') and '王女士' not in p.inner_text('body')
    shot('02-差评提醒.png')
    click('立即查看')
    body=p.locator('.composer textarea')
    assert '卤蛋和筷子' in body.input_value()
    good=body.input_value()
    body.fill('麻烦您拨打电话 13800000000')
    p.wait_for_selector('.screening.bad')
    assert p.is_disabled('#review')
    body.fill('给五星好评返现')
    p.locator('.screening').filter(has_text='诱导').wait_for()
    assert p.is_disabled('#review')
    body.fill(good+'谢谢您指出来。')
    click('保存草稿');p.wait_for_selector('.toast')
    p.reload();p.wait_for_selector('#review')
    p.locator('.item').first.click()
    assert body.input_value()==good+'谢谢您指出来。'
    p.click('#review');assert p.is_disabled('#send');dialog('返回修改')
    assert all(r['status']=='open' for r in api('state')['rows'])
    p.click('#review');p.wait_for_selector('dialog');shot('03-店主审核.png')
    consent('418593',True);p.click('#send');p.wait_for_selector('a.primary')
    with p.expect_popup() as pop:p.locator('a.primary').click()
    viewer=pop.value
    assert '卤蛋和筷子' in viewer.inner_text('body')
    assert '王女士' not in viewer.inner_text('body') and '1380' not in viewer.inner_text('body')
    viewer.close()
    assert not p.locator('#review').count()
    click('经营洞察');p.wait_for_selector('.ratingRing');p.wait_for_selector('.toast',state='hidden')
    shot('04-经营洞察.png')
    click('分类验收');p.wait_for_selector('tbody tr')
    shot('05-分类验收.png')
    click('现场测试');p.locator('dialog textarea').fill('好评 非常好吃\n差评 太难吃了\n好评 送错了')
    dialog('开始测试');p.get_by_text('66.7%').wait_for()
    p.locator('input[type=checkbox]').check();assert p.locator('tbody tr').count()==1
    with p.expect_download() as event:click('导出结果')
    assert '送错了' in Path(event.value.path()).read_text('utf-8-sig')
    click('评价工作台');click('店铺区');p.locator('header .primary').click();p.fill('#input','发错了，其他都还好');dialog('分类并生成草稿')
    p.wait_for_selector('aside');click('立即查看');p.click('#review');consent('987123');p.click('#send')
    p.locator('dialog .error').wait_for();assert api('state')['rows'][0]['status']=='open'
    consent('418593');p.click('#send');click('复制回复');p.wait_for_selector('.toast')
    click('标记已发布');dialog('我已在原平台发布');p.locator('.editor').get_by_text(re.compile('并非平台回执')).wait_for()
    assert api('state')['rows'][0]['receipt'] is None
    browser.close()
    assert not errors,errors
 print('UI 4 sizes, 3 tones, alert, masking, filters, cancel, save, receipt, PIN, manual, eval/export: PASS')
def backend():
 api('state',expected=403,owner=False)
 rows=api('state')['rows']
 assert len(rows)==50 and not api('state')['pin']
 for r in rows:assert len(set(r['drafts']))==3,r['id']
 score=api('eval',{})
 right=sum(r['expected']==r['pred'] for r in score)
 print('DEVELOPMENT',str(right)+'/50')
 assert right>=45
 extra=[dict(text=l.split('\t')[1],label=['好评','中评','差评'].index(l.split('\t')[0])) for l in (base/'qa/new.tsv').read_text('utf8').splitlines() if l]
 result=api('eval',dict(cases=extra))
 print('NEW',str(sum(x['expected']==x['pred'] for x in result))+'/'+str(len(result)),[i+1 for i,x in enumerate(result) if x['expected']!=x['pred']])
 (base/'proof/new-results.json').write_text(json.dumps(result,ensure_ascii=False,indent=1),'utf8')
 for x in ['李先生，您好','张三','武汉市江岸区江汉路三十六号','电话一三八零零零零零零零零','请联系一三八-零零零零-零零零零','A@sample.com','您的订单号：123456789','请给五星好评','改好评返现','保证退款','第一名','请加微信','<script>']:
    assert api('risk',dict(body=x))['risk'],x
 api('import',{'lines':['很好吃','  '],'source':'demo'},400)
 assert len(api('state')['rows'])==50
 for r in rows:
    for t in r['drafts']: assert not api('risk',{'body':t})['risk'],t
def guards():
 a=api('state')['rows']
 assert a[0]['status']=='manual' and sum(r['status']=='demo' for r in a)==1
 rid={'id':34,'rev':1}
 api('preview',dict(**rid,body='13800000000'),400)
 api('approve',dict(**rid,confirm=True,pin='418593'),409)
 t=api('preview',dict(**rid,body='汤洒了，对不起。我们会核查打包情况。'))
 att=dict(**rid,ticket=t['ticket'],body=t['body'],pin='418593',confirm=True)
 api('approve',dict(att,confirm=False),403)
 api('approve',dict(att,body='换成另一份草稿'),409)
 api('cancel',{'ticket':t['ticket']});api('approve',att,409)
 t=api('preview',dict(**rid,body=att['body']));att['ticket']=t['ticket']
 a=api('edit',dict(**rid,label=1))
 assert a['pred']==2 and a['label']==1
 api('approve',att,409)
 rid['rev']=a['rev']
 t=api('preview',dict(**rid,body=att['body']));att.update(rev=rid['rev'],ticket=t['ticket'])
 with ThreadPoolExecutor(3) as pool:codes=sorted(pool.map(lambda i:api('approve',att,None),range(3)))
 assert codes==[200,409,409],codes
 print('AUTH 403; RISK 13/13; STORED 150/150; RESTART OK; STALE/CANCEL 409; CONCURRENT',codes)
with tempfile.TemporaryDirectory() as tmp:
 launch(tmp)
 try:backend();screen()
 finally:shutdown()
 launch(tmp)
 try:guards()
 finally:shutdown()
 print('PASS')

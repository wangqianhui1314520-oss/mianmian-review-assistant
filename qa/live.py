"""One voluntary live call, synthetic #34 only. No customer data or account in report."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,sys,os,tempfile,json,time,urllib.request,urllib.error,re
from contextlib import contextmanager
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base))
import vault
@contextmanager
def running(target):
    with tempfile.TemporaryDirectory() as td:
        proc=subprocess.Popen([str(target),'--test'],cwd=target.parent,stdout=subprocess.PIPE,encoding='utf8',errors='replace',
            env={**os.environ,'PYTHONIOENCODING':'utf-8','TAO_DATA':td},creationflags=subprocess.CREATE_NO_WINDOW)
        proc.stdout.readline()
        url=proc.stdout.readline().strip()
        assert url.startswith('http://127.0.0.1:')
        host,token=url.split('#')
        def api(endpoint,payload=None,expected=200):
            req=urllib.request.Request(host+'api/'+endpoint,headers={'X-Owner':token,'Content-Type':'application/json'},
                data=None if payload is None else json.dumps(payload).encode('utf-8'))
            try:
                with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req,timeout=15) as r:
                    status=r.status
                    out=r.read()
            except urllib.error.HTTPError as err:
                status=err.code;out=err.read()
            assert status==expected,(endpoint,status)
            if vault.read():assert vault.read().encode('utf8') not in out
            return json.loads(out)
        try:yield url,api
        finally:
            try:api('exit',{});assert proc.wait(18)==0
            finally:
                if proc.poll() is None:proc.terminate()
def check(target):
    with running(target) as (url,api):
        state=api('state')
        sample=next(x for x in state['rows'] if x['id']==34)
        assert sample['status']=='open' and sample['source']=='sample'
        assert sample['contents']=='面是好吃，可汤全洒了，袋子里都是，怎么吃？'
        assert sample['label']==2
        assert state['provider']=='kimi-k3.1-pro' and state['cloud']
        api('kimi',dict(id=34,rev=1,text=sample['contents']),403)
        api('kimi',dict(id=34,rev=1,consent=True,text='额外的无关内容'),400)
        api('kimi',dict(id=34,rev=99,consent=True,text=sample['contents']),409)
        with sync_playwright() as w:
            b=w.chromium.launch(channel='chrome')
            p=b.new_page(viewport={'width':1440,'height':900})
            errors=[];outside=[];requests=[]
            p.on('pageerror',lambda e:errors.append(type(e).__name__))
            def watch(req):
                if req.url.endswith('/api/kimi'):requests.append(1)
                if not req.url.startswith('http://127.0.0.1:'):outside.append(1)
            p.on('request',watch)
            p.set_default_timeout(6000)
            p.goto(url)
            p.wait_for_selector('#kimi')
            assert p.locator('#kimi').inner_text()=='Kimi 生成'
            p.wait_for_timeout(300);p.screenshot(path=base/'screens/01-Kimi工作台.png')
            before=p.locator('.composer textarea').input_value()
            p.click('#kimi')
            assert not requests
            with p.expect_response(lambda r:r.url.endswith('/api/kimi'),timeout=128000) as pending:
                p.click('#kRun')
            response=pending.value
            assert response.status==200, (response.status,response.json().get('detail',''))
            ans=response.json()
            assert ans['matched'] and ans['engine']=='kimi-k3.1-pro'
            assert ans['cat']==2 and any(ans['drafts']),('NO_ELIGIBLE',ans['cat'])
            assert all(vault.read() not in s for s in ans['drafts'])
            assert vault.read() not in p.content()
            p.wait_for_selector('#kApply')
            p.mouse.move(8,10);p.wait_for_timeout(350)
            p.screenshot(path=base/'screens/02-Kimi真实返回.png')
            for width,height in [(1366,768),(390,844),(320,736)]:
                p.set_viewport_size({'width':width,'height':height})
                assert p.evaluate('document.body.scrollWidth')<=width
                assert p.locator('dialog').evaluate('(x)=>x.scrollWidth<=x.clientWidth+1')
                if width==390:p.screenshot(path=base/'screens/03-Kimi手机.png')
            p.set_viewport_size({'width':1440,'height':900})
            p.get_by_text('保留原稿',exact=True).click()
            assert p.locator('.composer textarea').input_value()==before
            p.click('#kimi');p.locator('button.option').first.click();p.click('#kApply')
            p.wait_for_selector('#review:enabled')
            assert p.locator('.composer textarea').input_value() in ans['drafts']
            p.click('#review')
            assert p.is_disabled('#send')
            p.get_by_text('返回修改',exact=True).click()
            assert all(x['status']=='open' for x in api('state')['rows'])
            p.get_by_text('保存草稿',exact=True).click()
            p.wait_for_selector('.toast')
            assert next(x for x in api('state')['rows'] if x['id']==34)['draft'] in ans['drafts']
            p.locator('header .primary').click()
            p.fill('#input','卤蛋没给，联系电话 13800000000，王女士')
            p.locator('dialog .primary').click()
            p.wait_for_selector('aside')
            p.get_by_text('立即查看',exact=True).click()
            p.click('#kimi')
            assert p.is_disabled('#kRun') and '13800000000' not in p.input_value('#kInput') and '王女士' not in p.input_value('#kInput')
            p.locator('dialog input[type=checkbox]').check();assert p.is_enabled('#kRun')
            p.locator('dialog').get_by_text('取消',exact=True).click()
            assert not errors and not outside and len(requests)==1
            b.close()
            result=dict(model=ans['engine'],response_model_matches=True,http=200,elapsed_ms=ans['ms'],usable=sum(map(bool,ans['drafts'])),
                        sample=sample['contents'],category='差评',drafts=ans['drafts'],confirmation='PIN required, cancelled, no message sent',
                        api_calls=len(requests),direct_browser_calls=len(outside))
            (base/'proof/live.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),'utf8')
            print('KIMI 200 MATCH NEG drafts='+str(result['usable'])+' PIN OK')
if __name__=='__main__':check(Path(sys.argv[1]).resolve() if len(sys.argv)>1 else base/'启动回评台-Kimi.exe')

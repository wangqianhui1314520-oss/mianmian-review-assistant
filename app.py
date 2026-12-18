import os,sys,time,sqlite3,json,secrets,hashlib,hmac,re,threading,webbrowser,socket,contextlib,html,logging
from pathlib import Path
from fastapi import FastAPI,Request,HTTPException
from fastapi.responses import FileResponse,HTMLResponse,JSONResponse
from fastapi.staticfiles import StaticFiles
import uvicorn,local_ai,cloud_ai,vault
from engine import mask,risk,analyze,classify,NAMES

HERE=Path(__file__).resolve().parent
HOME=Path(sys.executable).parent if getattr(sys,'frozen',False) else HERE
DATA=Path(os.getenv('TAO_DATA',str(HOME/'data')))
MODEL=HOME/'model'
if not getattr(sys,'frozen',False) and not MODEL.is_dir() and HOME.name=='Kimi':
    MODEL=HOME.parent/'model'
samples=json.loads((HERE/'samples.json').read_text('utf8'))
app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
TOKEN=secrets.token_urlsafe(32)
PORT=0
srv=None
def fail(reason,code=400):raise HTTPException(code,reason)
def now():return int(time.time()*1000)

@contextlib.contextmanager
def db(write=False):
    conn=sqlite3.connect(DATA/'reviews.sqlite3',timeout=10)
    conn.row_factory=sqlite3.Row
    try:
        if write:conn.execute('BEGIN IMMEDIATE')
        yield conn
        conn.commit()
    finally:conn.close()
def init():
    DATA.mkdir(parents=True,exist_ok=True)
    with db(True) as d:
        d.execute("""CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY AUTOINCREMENT, contents TEXT, source TEXT,
          created INTEGER, pred INTEGER, label INTEGER, draft TEXT, rev INTEGER DEFAULT 1, status TEXT DEFAULT 'open',
          approved INTEGER, receipt TEXT UNIQUE, marked INTEGER)""")
        d.execute('CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY,v TEXT)')
        d.execute('CREATE TABLE IF NOT EXISTS tickets(token TEXT PRIMARY KEY, rid INTEGER, rev INTEGER, body TEXT, expires INTEGER)')
        if not d.execute("SELECT 1 FROM settings WHERE k='seed'").fetchone():
            for x in samples:add(d,x['text'],'sample')
            d.execute("INSERT INTO settings VALUES ('seed','1')")
def add(d,t,source):
    p=classify(t)[0]
    return d.execute("INSERT INTO reviews(contents,source,created,pred,label) VALUES (?,?,?,?,?)",(t,source,now(),p,p)).lastrowid
def record(r):
    a=analyze(r['contents'],r['label'])
    return dict(**dict(r),why=a['why'],tags=a['tags'],drafts=a['drafts'],advice=a['advice'])
def fetch(d,x):
    r=d.execute('SELECT * FROM reviews WHERE id=?',(x.get('id'),)).fetchone()
    if not r:fail('这条评价已不存在',404)
    if x.get('rev')!=r['rev']:fail('内容已变更，请刷新后重新核对',409)
    return r
def require_open(r):
    if r['status']!='open':fail('该条已审核，请勿重复操作',409)
def pin_hash(pin,salt):return hashlib.pbkdf2_hmac('sha256',pin.encode(),salt.encode(),350000).hex()
def pinof(d):return d.execute("SELECT v FROM settings WHERE k='pin'").fetchone()
def hasai():return (MODEL/'models/qwen.gguf').is_file() and (MODEL/'runtime/llama-server.exe').is_file()

@app.middleware('http')
async def guard(request:Request,call_next):
    if request.headers.get('host')!=f'127.0.0.1:{PORT}':return JSONResponse({'detail':'本机访问'},403)
    if request.url.path.startswith('/api/'):
        if not secrets.compare_digest(request.headers.get('x-owner','').encode(),TOKEN.encode()):
            return JSONResponse({'detail':'请从启动程序打开店主工作台'},403)
        if int(request.headers.get('content-length',0))>400000:return JSONResponse({'detail':'单次数据过长'},413)
    resp=await call_next(request)
    resp.headers.update({'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; object-src 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'"})
    return resp
@app.get('/')
def index():return FileResponse(HERE/'web/index.html')
app.mount('/static',StaticFiles(directory=HERE/'web'),name='assets')

@app.get('/api/state')
def state():
    with db() as d:
        return {'rows':[record(r) for r in d.execute('SELECT * FROM reviews ORDER BY id DESC')],
                'pin':bool(pinof(d)),'model':hasai(),'cloud':bool(vault.read()),'provider':cloud_ai.MODEL}
@app.post('/api/import')
def ingest(x:dict):
    source=x.get('source')
    if source not in ('demo','shop'):fail('请指定导入方式')
    lines=x.get('lines')
    if not isinstance(lines,list) or not 1<=len(lines)<=100:fail('一次 1–100 条')
    out=[]
    with db(True) as d:
        for s in lines:
            if not isinstance(s,str) or not 1<=len(s.strip())<=500:fail('每条需 1–500 字')
            t=mask(s)
            if not t or t=='〔已遮盖〕':fail('请去掉个人信息，保留评价内容后重试')
            out.append(add(d,t,source))
    return {'ids':out}
@app.post('/api/risk')
def check(x:dict):return {'risk':risk(str(x.get('body','')))}
@app.post('/api/edit')
def edit(x:dict):
    with db(True) as d:
        r=fetch(d,x);require_open(r)
        label=x.get('label',r['label'])
        if type(label)!=int or label not in range(3):fail('分类无效')
        body=x.get('body')
        if body is not None and (not isinstance(body,str) or risk(body)):fail('请检查草稿中的敏感信息或长度')
        d.execute('UPDATE reviews SET draft=?,label=?,rev=rev+1 WHERE id=?',(body,label,r['id']))
        d.execute('DELETE FROM tickets WHERE rid=?',(r['id'],))
        return record(d.execute('SELECT * FROM reviews WHERE id=?',(r['id'],)).fetchone())
@app.post('/api/preview')
def preview(x:dict):
    with db(True) as d:
        r=fetch(d,x);require_open(r)
        body=str(x.get('body','')).strip()
        if risk(body):fail(risk(body))
        n=secrets.token_urlsafe(30)
        d.execute('DELETE FROM tickets WHERE rid=? OR expires<?',(r['id'],now()))
        d.execute('INSERT INTO tickets VALUES (?,?,?,?,?)',(n,r['id'],r['rev'],body,now()+180000))
        return {'body':body,'ticket':n,'pin':bool(pinof(d))}
@app.post('/api/cancel')
def cancel(x:dict):
    with db(True) as d:d.execute('DELETE FROM tickets WHERE token=?',(x.get('ticket'),))
    return {'ok':True}
@app.post('/api/approve')
def approve(x:dict):
    if x.get('confirm') is not True:fail('请店主先核对并确认',403)
    pin=str(x.get('pin',''))
    if not re.fullmatch('[0-9]{6}',pin):fail('请输入六位数字店主码')
    with db(True) as d:
        r=fetch(d,x);require_open(r)
        t=d.execute('SELECT * FROM tickets WHERE token=? AND rid=? AND rev=? AND expires>=?',(x.get('ticket'),r['id'],r['rev'],now())).fetchone()
        if not t or x.get('body')!=t['body']:fail('确认已过期或内容已更改，请重新审核',409)
        if risk(t['body']):fail(risk(t['body']))
        saved=pinof(d)
        tries=d.execute("SELECT v FROM settings WHERE k='tries'").fetchone()
        counter,until=json.loads(tries[0]) if tries else [0,0]
        if until>now():fail('尝试过多，请稍后再试',429)
        if saved:
            salt,expected=saved[0].split(':')
            if not hmac.compare_digest(expected,pin_hash(pin,salt)):
                counter+=1
                d.execute("INSERT OR REPLACE INTO settings VALUES('tries',?)",(json.dumps([0,now()+30000] if counter>=5 else [counter,0]),))
                d.commit();fail('店主码不正确，未发送',403)
        else:
            if x.get('repeat')!=pin:fail('两次店主码不一致')
            salt=secrets.token_hex(16)
            d.execute("INSERT INTO settings VALUES('pin',?)",(salt+':'+pin_hash(pin,salt),))
        d.execute("DELETE FROM settings WHERE k='tries'")
        d.execute('DELETE FROM tickets WHERE rid=?',(r['id'],))
        state,token=('ready',None) if r['source']=='shop' else ('demo',secrets.token_urlsafe(22))
        d.execute('UPDATE reviews SET draft=?,status=?,approved=?,rev=rev+1,receipt=? WHERE id=?',(t['body'],state,now(),token,r['id']))
        return record(d.execute('SELECT * FROM reviews WHERE id=?',(r['id'],)).fetchone())
@app.post('/api/published')
def publish(x:dict):
    with db(True) as d:
        r=fetch(d,x)
        if r['status']!='ready' or r['source']!='shop' or x.get('confirm') is not True:fail('请先审核并自行在平台发布')
        d.execute("UPDATE reviews SET status='manual',marked=?,rev=rev+1 WHERE id=?",(now(),r['id']))
    return {'ok':True}
@app.get('/receipt/{token}',response_class=HTMLResponse)
def receipt(token:str):
    with db() as d:r=d.execute("SELECT draft,id,approved FROM reviews WHERE receipt=? AND status='demo' AND source!='shop'",(token,)).fetchone()
    if not r:fail('没有该回执',404)
    return f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>模拟顾客端 · 陶仙居</title><style>body{{background:#f6f4ed;color:#252c29;font:16px/1.8 'Microsoft YaHei';padding:7vh 14px}}
    article{{padding:36px;border-radius:20px;margin:auto;max-width:530px;background:white;border-top:6px solid #c64926}}
    small{{color:#777}}p{{padding:18px;background:#f8f4ee;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere}}</style>
    <article><small>本机模拟顾客端　/　评价 #{r['id']:03d}</small><h2>陶仙居回复了你的评价</h2>
    <p>{html.escape(r['draft'])}</p><small>{time.strftime('%Y-%m-%d %H:%M:%S',time.localtime(r['approved']/1000))}　店主已确认 · 未发布到外卖平台</small></article></html>"""
@app.post('/api/kimi')
def ask_kimi(x:dict):
    with db() as d:
        r=fetch(d,x);require_open(r)
        contents=r['contents']
    if x.get('consent') is not True:
        fail('请先核对发往 Kimi 的评价内容。',403)
    # Restrict input to a redacted subsequence of this review, not a general chat relay.
    t=x.get('text')
    if not isinstance(t,str) or not 1<=len(t)<=500:fail('请保留有效的评价内容。')
    chars=iter(contents.replace('〔已遮盖〕',''))
    if not all(c in chars for c in t.strip()):fail('仅可删除原评价中的敏感内容。')
    try:
        res=cloud_ai.generate(t)
    except cloud_ai.CloudFailure as e:
        fail(str(e),e.code)
    except Exception:
        fail('Kimi 暂时未返回可用结果，本地草稿已保留。',502)
    # A draft may be edited or approved by a second page while the model runs.
    with db() as d:require_open(fetch(d,x))
    return res

@app.post('/api/ai')
def ai(x:dict):
    with db() as d:
        r=fetch(d,x);require_open(r)
    if not hasai():fail('未放置本地 Qwen 模型包，仍可使用本地策略草稿。')
    try:return local_ai.propose(MODEL,r['contents'],analyze(r['contents'],r['label']))
    except Exception:fail('本地模型未就绪，原草稿已保留。可稍后重试。',503)
@app.post('/api/eval')
def evaluate(x:dict):
    cases=x.get('cases',samples)
    if not isinstance(cases,list) or not 1<=len(cases)<=200:fail('每批 1–200 条')
    out=[]
    for item in cases:
        if not isinstance(item,dict) or type(item.get('label'))!=int or item['label'] not in range(3):fail('参考标签必须是好评、中评或差评')
        t=mask(str(item.get('text','')))
        if not t or len(t)>500:fail('评价请填写 1–500 字')
        p,e=classify(t)
        out.append(dict(text=t,expected=item['label'],pred=p,why=e))
    return out
@app.post('/api/exit')
def end():
    def halt():srv.should_exit=True
    threading.Timer(.5,halt).start()
    return {'ok':True}
def main():
    global PORT,srv
    init()
    with socket.socket() as s:
        s.bind(('127.0.0.1',0));PORT=s.getsockname()[1]
    url=f'http://127.0.0.1:{PORT}/#'+TOKEN
    srv=uvicorn.Server(uvicorn.Config(app,host='127.0.0.1',port=PORT,log_level='warning',access_log=False,ws='none',http='h11',loop='asyncio',proxy_headers=False))
    def go():
        for _ in range(150):
            if srv.started:
                if '--test' in sys.argv: print(url,flush=True)
                else:webbrowser.open(url)
                return
            time.sleep(.1)
    threading.Thread(target=go,daemon=True).start()
    try:srv.run()
    finally:local_ai.stop()
if __name__=='__main__':
    if '--configure' in sys.argv:
        try:
            print('Kimi · llm.markyin.com  |  请粘贴新密钥后回车。输入不会显示。仅保存在当前 Windows 用户下。')
            vault.install()
            print('已更新，请回到工作台。')
        except (EOFError,KeyboardInterrupt,ValueError,OSError,RuntimeError):
            print('未成功更新，请检查输入和当前 Windows 用户。')
            sys.exit(1)
        sys.exit(0)
    print('陶仙居 · 面面俱到 · Kimi  |  请保留此窗口。结束时点击页面右上角退出，或按 Ctrl+C。',flush=True)
    main()

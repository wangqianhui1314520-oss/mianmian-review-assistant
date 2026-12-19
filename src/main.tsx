import React,{useState as state,useEffect as effect,useRef as ref} from 'react'
import {createRoot} from 'react-dom/client'
import {Bell,ChevronDown,Check,ShieldCheck,ShieldAlert,Plus,Clock3,MessageSquareText,MessagesSquare,ChartNoAxesCombined,ClipboardCheck,ClipboardList,ArrowRight,Sparkles,PenLine,ArrowLeft,Power,Smile,Meh,Frown,Download,Upload,X,CheckCheck,LockKeyhole,Inbox,FileCheck2,Lightbulb,Volume2,VolumeX,CircleAlert,Copy,Undo2,BookOpen,Eye,Search,Save,CircleCheck,LoaderCircle,ChevronRight,SlidersHorizontal,Store,FlaskConical,ArrowUpRight,FileText,Info} from 'lucide-react'
import type {LucideIcon} from 'lucide-react'

type Row={id:number,contents:string,created:number,source:string,status:string,rev:number,why:string,label:number,pred:number,tags:string[],drafts:string[],draft:string,receipt:string,approved:number,advice:string,marked:number}
type Eval={text:string,pred:number,expected:number,why:string}
type AI={cat:number,text:string,engine:string}
const token=location.hash.slice(1)||sessionStorage.getItem('tao-key')||''
sessionStorage.setItem('tao-key',token)
history.replaceState({},'',location.pathname)
async function api(route:string,data?:any){
  const r=await fetch('/api/'+route,{method:data?'POST':'GET',headers:{'X-Owner':token,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined})
  const res=await r.json()
  if(!r.ok)throw Error(typeof res.detail==='string'?res.detail:'请检查输入')
  return res
}
const names=['好评','中评','差评'],modes=['亲切自然','简短直接','正式周到']
const code=(r:Row)=>'#'+String(r.id).padStart(3,'0')
const channel=(r:Row)=>r.source==='shop'?'店铺录入':r.source==='sample'?'模拟样本':'现场演示'
const moment=(n:number)=>new Date(n).toLocaleString('zh-CN',{hour12:false,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
const sourceOf=(r:Row)=>r.source==='shop'?1:0
const statusName=(r:Row)=>({open:'待回复',ready:'待平台发布',manual:'已手动发布',demo:'已模拟送达'}[r.status])
const sort=(a:Row,b:Row)=>Number(a.status!=='open')-Number(b.status!=='open')||b.label-a.label||((a.source==='sample'&&b.source==='sample')?a.id-b.id:b.id-a.id)
const cap=(s:string)=>s.replace(/^[=+@\-\t\r]/,"'$&").replace(/[\n\t\r]/g,' ')
function Tag({i}:{i:number}){const F=[Smile,Meh,Frown][i];return <span className={'tag c'+i}><F size={16}/>{names[i]}</span>}
function quoted(s:string,q:string){
  const i=s.indexOf(q)
  return i<0||!q?s:<>{s.slice(0,i)}<mark>{q}</mark>{s.slice(i+q.length)}</>
}
function Overlay({title,children,close,wide=false}:{title:string,children:React.ReactNode,close:()=>void,wide?:boolean}){
  const dialog=ref<HTMLDialogElement>(null)
  effect(()=>{const d=dialog.current!;d.showModal();return ()=>d.close()},[])
  return <dialog ref={dialog} className={wide?'wide':''} onCancel={e=>{e.preventDefault();close()}}><div className="between mb-5"><h2>{title}</h2><button className="icon" aria-label="关闭" onClick={close}><X/></button></div>{children}</dialog>
}
function Zone({all,scope,set}:{all:Row[],scope:number,set:(i:number)=>void}){
  return <div className="switcher">{['演示区','店铺区'].map((x,i)=><button key={i} title={i?'仅手动发布到外卖平台':'本机模拟收件'} className={scope===i?'selected':''} onClick={()=>set(i)}>{i?<Store size={15}/>:<FlaskConical size={15}/>}{x}</button>)}</div>
}
function ThemeButton(){
  const [t,setT]=state<'light'|'dark'>(document.documentElement.dataset.theme==='dark'?'dark':'light')
  const flip=()=>{const n=t==='dark'?'light':'dark';document.documentElement.dataset.theme=n;try{localStorage.setItem('mianmian-theme',n)}catch(e){};setT(n)}
  return <button className="icon" title={t==='dark'?'切换到浅色主题':'切换到深色主题'} aria-label="切换浅色/深色主题" onClick={flip}>{t==='dark'?'☀':'☾'}</button>
}
function Header({tab,go,open,sound,setSound}:{tab:number,go:(i:number)=>void,open:(s:string)=>void,sound:boolean,setSound:()=>void}){
  return <header><div className="shell between"><div className="brand"><img src="/static/logo.svg"/><b>面面俱到</b></div>
    <nav>{['评价工作台','经营洞察','分类验收'].map((t,i)=>{const I=[MessagesSquare,ChartNoAxesCombined,ClipboardCheck][i];return <button className={tab===i?'here':''} key={i} onClick={()=>go(i)}><I/>{t}</button>})}</nav>
    <div className="flex gap-1 items-center"><button className="icon" aria-label="切换差评提示音" title={sound?'关闭差评提示音':'开启差评提示音'} onClick={setSound}>{sound?<Volume2/>:<VolumeX/>}</button><ThemeButton/><button className="icon" title="使用说明" aria-label="使用说明" onClick={()=>open('help')}><BookOpen/></button><button className="icon" aria-label="退出工作台" title="关闭本次本地服务" onClick={()=>open('exit')}><Power/></button><i className="line"/><button className="primary" onClick={()=>open('new')}><Plus size={18}/>录入评价</button></div>
  </div></header>
}
function Hero({rows,scope,show}:{rows:Row[],scope:number,show:(i:number)=>void}){
  const waiting=rows.filter(r=>r.status==='open')
  return <div className="hero"><img src="/static/noodles.svg" alt="鱼籽炸酱面"/><div className="shopname"><div className="eyebrow"><span/> {scope?'店铺区 · 人工发布':'演示区 · 本机模拟'}</div><h1>陶仙居鱼籽炸酱面</h1></div>
    <div className="metrics">{['差评待回','全部待回',scope?'待平台发布':'已模拟送达'].map((name,i)=>{const I=[Bell,Clock3,CheckCheck][i];return <button key={i} onClick={()=>show(i)}><span><I size={16}/>{name}</span><b>{[waiting.filter(r=>r.label===2).length,waiting.length,rows.filter(r=>r.status===(scope?'ready':'demo')).length][i]}</b></button>})}</div>
  </div>
}
function UploadBox({scope,done,close}:{scope:number,done:(ids:number[],scope:number)=>void,close:()=>void}){
 const [s,set]=state(''),[area,areaSet]=state(scope),[err,warn]=state(''),[busy,wait]=state(false)
 const lines=s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 return <Overlay title="录入评价" close={close}><Zone all={[]} scope={area} set={areaSet}/>
 <p className="notice">{area?'店铺区只接收已去标识的真实评价。审核后可复制回复到原平台。':'演示区仅用于模拟测试，确认后送达本机模拟顾客页。'}</p>
 <textarea id="input" rows={7} value={s} placeholder="每行一条，可直接粘贴一列文字。请先去掉姓名、联系方式、门牌号和订单号。" onChange={e=>set(e.target.value)}/>
 <div className="between mt-2"><label className="link flex items-center gap-1 cursor-pointer"><Upload size={15}/>导入 TXT 文件<input type="file" hidden accept=".txt,text/plain" onChange={async e=>{const f=e.target.files?.[0];if(f){if(f.size>250000)warn('文件过大');else set(await f.text())}}}/></label><small>{lines.length} / 100 条 · 每条最多 500 字</small></div>
 {err&&<p className="error">{err}</p>}
 <div className="end"><button className="borderBtn" onClick={close}>取消</button><button className="primary" disabled={busy||lines.length<1||lines.length>100} onClick={async()=>{wait(true);try{const res=await api('import',{lines,source:area?'shop':'demo'});done(res.ids,area)}catch(e){warn((e as Error).message);wait(false)}}}>分类并生成草稿<ArrowRight size={16}/></button></div></Overlay>
}
function Approval({r,ticket,onDone,onCancel}:{r:Row,ticket:any,onDone:(x:Row)=>void,onCancel:()=>void}){
 const [pin,set]=state(''),[repeat,re]=state(''),[ok,check]=state(false),[err,warn]=state(''),[busy,wait]=state(false)
 const demo=!sourceOf(r)
 const field=(value:string,change:(s:string)=>void,p:string)=><input type="password" inputMode="numeric" autoComplete="new-password" placeholder={p} aria-label={p} maxLength={6} value={value} onChange={e=>change(e.target.value.replace(/\D/g,''))}/>
 return <Overlay title={'店主审核 · '+code(r)} close={()=>!busy&&onCancel()}>
   <small>顾客评价</small><p className="original">{r.contents}</p><small>最终回复</small><p className="reviewBody">{ticket.body}</p>
   <div className="flex gap-2 items-center font-bold mb-2"><LockKeyhole size={16}/>{ticket.pin?'输入店主码':'首次审核 · 设置六位店主码'}</div>
   <div className="flex gap-2">{field(pin,set,ticket.pin?'六位数字店主码':'设置六位数字')}{!ticket.pin&&field(repeat,re,'再输入一次')}</div>
   <small className="block mt-2">{ticket.pin?'本次确认三分钟内有效':'请记好店主码。该目录两区后续审核均需输入。'}</small>
   <label className="consent"><input type="checkbox" checked={ok} onChange={e=>check(e.target.checked)}/>我是店主，已核对原文和回复，确认不含个人信息、不实承诺或诱导评价。</label>
   <div className="muted">{demo?'仅送达本机模拟顾客页，不对外发布。':'确认后解锁复制。请到外卖平台手动发布。'}</div>{err&&<p className="error">{err}</p>}
   <div className="end"><button className="borderBtn" disabled={busy} onClick={onCancel}>返回修改</button><button id="send" className="primary" disabled={busy||!ok||pin.length!==6||(!ticket.pin&&repeat.length!==6)} onClick={async()=>{wait(true);try{onDone(await api('approve',{id:r.id,rev:r.rev,body:ticket.body,ticket:ticket.ticket,pin,repeat,confirm:ok}))}catch(e){warn((e as Error).message);set('');wait(false)}}}><Check size={17}/>{demo?'确认模拟发送':'确认并解锁复制'}</button></div>
 </Overlay>
}
type KimiResult={cat:number,engine:string,drafts:string[],ms:number,matched:boolean}
function KimiPanel({row,enabled,apply,changeBoth}:{row:Row,enabled:boolean,apply:(value:string)=>void,changeBoth:(value:string,cat:number)=>Promise<void>}){
 const [opened,setOpen]=state(false),[sending,send]=state(false),[failed,fail]=state(''),[answer,show]=state<KimiResult|null>(null)
 const [picked,select]=state(0),[elapsed,clock]=state(0),[both,setBoth]=state(false),[saving,save]=state(false)
 const [text,write]=state(row.contents.replaceAll('〔已遮盖〕','').replace(/[，、；。\s]+$/g,'').trim()),[ok,approve]=state(false)
 const custom=row.source!=='sample'
 const inFlight=ref(false)
 effect(()=>{if(!sending)return;const started=Date.now();const timer=setInterval(()=>clock(Math.floor((Date.now()-started)/1000)),1000);return()=>clearInterval(timer)},[sending])
 const generate=async()=>{
   if(inFlight.current)return
   inFlight.current=true;clock(0);fail('');send(true);setBoth(false)
   try{
     const out:KimiResult=await api('kimi',{id:row.id,rev:row.rev,consent:true,text:text.trim()})
     select(out.drafts.findIndex(Boolean));show(out)
   }catch(e){fail(e instanceof TypeError?'连接中断，本地草稿已保留。':(e as Error).message)}
   finally{inFlight.current=false;send(false)}
 }
 const choose=async()=>{
   if(!answer||!answer.drafts[picked])return
   if(!both){apply(answer.drafts[picked]);setOpen(false);return}
   save(true)
   try{await changeBoth(answer.drafts[picked],answer.cat);setOpen(false)}
   catch(e){fail((e as Error).message)}
   finally{save(false)}
 }
 const close=()=>{if(!saving)setOpen(false)}
 return <><button id="kimi" className="kimiBtn" onClick={()=>setOpen(true)} title="单条云端分析 · kimi-k3.1-pro">
 {sending?<LoaderCircle className="animate-spin" size={15}/>:<Sparkles size={16}/>}
 {sending?'生成中 '+elapsed+'s':!enabled?'配置 Kimi':answer?'Kimi 候选稿':'Kimi 生成'}</button>
 {opened&&<Overlay wide title={answer?'选择一版回复':'Kimi 云端生成'} close={close}>
   <div className="kbMeta"><span>kimi-k3.1-pro</span><small>{answer?(answer.matched?'网关已返回':'按请求模型显示')+' · '+(answer.ms/1000).toFixed(1)+' 秒':'llm.markyin.com'}</small></div>
   {!enabled?<div className="notice">请在本机双击「配置 Kimi 密钥.cmd」，粘贴密钥后按回车。密钥只在 Windows 当前用户下保存，完成后返回此页。</div>
   :sending?<div className="kWait"><LoaderCircle size={32} className="animate-spin"/><strong>正在判断情绪，起草三种回复</strong><small>已等待 {elapsed} 秒 · 关闭弹窗后仍可在本条评价查看结果</small><p>{text}</p><button className="borderBtn" onClick={close}>先看本地草稿</button></div>
   :!answer?<><label className="kLabel" htmlFor="kInput">仅发送以下评价内容</label>
      <textarea id="kInput" rows={3} value={text} maxLength={500} readOnly={!custom} onChange={e=>{write(e.target.value);approve(false)}}/>
      <p className="kNote">{custom?'仅可删减原文。去掉姓名、电话、地址及订单号后再提交。':'内置模拟样本。'}本次调用仅带此条评价和固定回复指令，不上传草稿或其他订单。</p>
      {custom&&<label className="consent"><input type="checkbox" checked={ok} onChange={e=>approve(e.target.checked)}/>已核对以上文字不含个人信息，同意发往云端。</label>}
      {failed&&<p role="alert" className="error">{failed}</p>}
      <div className="end"><button className="borderBtn" onClick={close}>取消</button><button className="kimiBtn" id="kRun" onClick={generate} disabled={sending||!text.trim()||(custom&&!ok)}><Sparkles size={16}/>发送并生成</button></div>
   </>:<>
     <div className="kQuote"><Tag i={answer.cat}/><strong>{text}</strong></div>
     {answer.cat!==row.label&&<p className="disagree">Kimi 判断为{names[answer.cat]}，与本地的{names[row.label]}不同，请核对。</p>}
     {answer.drafts.some(Boolean)?<div className="kList" role="radiogroup" aria-label="候选回复">{answer.drafts.map((s,i)=>
       s?<button key={i} role="radio" aria-checked={picked===i} className={picked===i?'option chosen':'option'} onClick={()=>select(i)}><b>{modes[i]} <span>{s.length} 字</span>{picked===i&&<CircleCheck size={17}/>}</b><span>{s}</span></button>:<div className="muted" key={i}>{modes[i]} · 已过滤重复或未通过检查的内容</div>
     )}</div>:<p className="notice">模型已返回分类，候选回复均未通过本地检查。请使用原有草稿。</p>}
     {picked>=0&&answer.cat!==row.label&&<label className="consent"><input type="checkbox" checked={both} onChange={e=>setBoth(e.target.checked)}/>同时纠正分类并保存新稿，保留原始初判。</label>}
     {failed&&<p role="alert" className="error">{failed}</p>}
     <div className="kFooter"><button className="light" onClick={()=>{show(null);fail('');approve(false)}}>重新生成</button><div className="flex gap-2"><button className="borderBtn" onClick={close}>保留原稿</button>{picked>=0&&<button className="kimiBtn" id="kApply" disabled={saving} onClick={choose}>{both?'纠正并保存':'填入草稿'}<ArrowRight size={15}/></button>}</div></div>
     <small className="kMessage"><LockKeyhole size={13}/>仅更改草稿，发送仍需店主审核。</small>
   </>}
 </Overlay>}</>
}

function Detail({r,hasAI,cloud,refresh,sent,back,toast,dirty}:{r:Row,hasAI:boolean,cloud:boolean,refresh:(r:Row)=>void,sent:(x:Row)=>void,back:()=>void,toast:(x:string)=>void,dirty:React.MutableRefObject<boolean>}){
 const [body,change]=state(r.draft||r.drafts[0]),[mode,set]=state(r.draft?-1:0),[error,warn]=state(''),[tested,test]=state(''),[ticket,review]=state<any>(null),[ai,showAI]=state<AI|null>(null),[busy,wait]=state(false),[llm,think]=state(false),[publish,mark]=state(false),[correction,fix]=state(false)
 const closed=r.status!=='open'
 effect(()=>{if(closed)return;let stale=false;let id=setTimeout(()=>api('risk',{body}).then(x=>{if(!stale){warn(x.risk);test(body)}}).catch(()=>warn('检查失败，请重新启动')),110)
 return ()=>{clearTimeout(id);stale=true}},[body])
 effect(()=>()=>{dirty.current=false},[])
 const edit=(s:string,i:number)=>{change(s);set(i);dirty.current=s!==(r.draft||r.drafts[0])}
 async function action(route:string,data:any={}){
   wait(true)
   try{
    const res=await api(route,{id:r.id,rev:r.rev,...data})
    if(route==='edit'){dirty.current=false;refresh(res);toast(data.label!=null?'已纠正分类，保留初判':'草稿已保存')}
    if(route==='preview')review(res)
    if(route==='published')sent({...r,status:'manual'})
   }catch(e){toast((e as Error).message)}finally{wait(false)}
 }
 const ready=tested===body&&!error&&!!body.trim()&&!busy
 return <section className="card details">
 <div className="detailTop">
   <div className="flex items-center flex-wrap gap-2"><Tag i={r.label}/><b className="text-sm">{r.label===2&&!closed?'优先处理':closed?statusName(r):'待店主审核'}</b>
   <small className="ml-auto">{channel(r)} · {code(r)}</small>
   {!closed&&<button className="light adjust" onClick={()=>fix(true)}>纠正分类<ChevronDown size={14}/></button>}</div>
   <p className={'quote hl'+r.label}>{quoted(r.contents,r.why)}</p>
   <div className="evidence flex flex-wrap items-center gap-2">
   {r.tags.map(t=><span key={t}>{t}</span>)}<i className="line"/><small>{r.label!==r.pred?'初判'+names[r.pred]+'，店主已纠正':r.why?'判断依据：'+r.why:'语义不明确，暂列中评，请复核'}</small></div>
 </div>
 <div className="editor">
   <div className="between"><h2 className="flex gap-2 items-center">{closed?<FileCheck2 size={20}/>:<PenLine size={19}/>}{closed?'审核记录':'回复草稿'}</h2>
   {closed?<small>{moment(r.approved)} · 店主已确认</small>:<div className="kActions">{hasAI&&<button title="本地 Qwen 复核，无需联网" disabled={llm} className="ai" onClick={async()=>{think(true);try{showAI(await api('ai',{id:r.id,rev:r.rev}))}catch(e){toast((e as Error).message)}finally{think(false)}}}>{llm?<LoaderCircle className="animate-spin" size={16}/>:<Sparkles size={16}/>}{llm?'本机分析中…':'本机复核'}</button>}
      <KimiPanel row={r} enabled={cloud} apply={value=>edit(value,-3)}
        changeBoth={async(value,cat)=>{const x=await api('edit',{id:r.id,rev:r.rev,body:value,label:cat});dirty.current=false;refresh(x);toast('已纠正分类并保存草稿，等待店主审核')}}/>
      </div>}</div>
   {closed?<><div className="reviewBody">{r.draft}</div><p className="muted">{r.status==='demo'?'本机模拟顾客页已收到回复，未发布到真实平台。':r.status==='ready'?'请复制已审核的回复，回到原平台手动发布。':'店主于 '+moment(r.marked)+' 手动标记已发布，并非平台回执。'}</p>
   <div className="end flex-wrap"><button className="borderBtn" onClick={back}><ArrowLeft size={16}/>返回待回复</button>{r.receipt?<a className="primary" href={'/receipt/'+r.receipt} target="_blank" rel="noreferrer">看模拟顾客页<ArrowUpRight size={17}/></a>:r.status==='ready'?<><button className="borderBtn" onClick={async()=>{try{await navigator.clipboard.writeText(r.draft);toast('已复制，请到外卖平台发布')}catch{toast('请选中审核记录中的回复手动复制')}}}><Copy size={15}/>复制回复</button><button className="primary" onClick={()=>mark(true)}>标记已发布</button></>:null}</div></>:<>
   <div className="modes">{modes.map((m,i)=><button key={i} className={mode===i?'picked':''} onClick={()=>{if(mode<0&&body!==r.drafts[i]&&!confirm('用这版替换目前的草稿？'))return;edit(r.drafts[i],i)}}>{m}</button>)}
   {mode<0&&<button className="light ml-auto" title="恢复上次保存的内容" onClick={()=>edit(r.draft||r.drafts[0],r.draft?-1:0)}><Undo2 size={14}/>还原</button>}</div>
   <div className="composer"><textarea aria-label="回复草稿" maxLength={240} rows={4} value={body} onChange={e=>edit(e.target.value,-1)}/><div className="between"><span className="muted">{mode===-3?'Kimi 云端生成 · 可编辑':mode===-2?'本地模型改写':mode===-1?r.draft===body?'已保存':'手动编辑':'本地策略生成 · 可编辑'}</span><small>{body.length} / 240</small></div></div>
   <div className={'screening '+(error?'bad':'')}>{error?<ShieldAlert size={16}/>:<ShieldCheck size={16}/>}{error|| (tested!==body?'检查中…':'常见隐私和敏感词初筛通过，仍需店主核对')}</div>
   <div className="foot between"><small><LockKeyhole size={15}/>确认前不会发送</small><button className="borderBtn ml-auto" disabled={!ready||r.draft===body} onClick={()=>action('edit',{body})}><Save size={16}/>保存草稿</button><button className="primary" id="review" disabled={!ready} onClick={()=>action('preview',{body})}>店主审核<ArrowRight size={17}/></button></div>
   </>}
 </div>
 {ticket&&<Approval r={r} ticket={ticket} onDone={x=>{dirty.current=false;review(null);sent(x)}} onCancel={()=>{api('cancel',{ticket:ticket.ticket}).catch(()=>{});review(null)}}/>}
 {correction&&<Overlay title="纠正分类" close={()=>fix(false)}><p>{r.contents}</p><p className="notice">改分类会重新生成草稿并保留初判，不会影响验收成绩。原有编辑将被替换。</p><div className="flex gap-3">{names.map((n,i)=><button key={i} disabled={i===r.label} className="borderBtn" onClick={()=>{fix(false);action('edit',{label:i})}}><Tag i={i}/></button>)}</div></Overlay>}
 {ai&&<Overlay title="本机 AI 复核" close={()=>showAI(null)}><div className="between"><Tag i={ai.cat}/><small>{ai.engine} · 第二意见</small></div><p className="original">{r.contents}</p>
 <p>{ai.cat!==r.label?'模型和当前分类不一致，请对照原文判断。系统不会自动改分类。':'模型与当前分类一致。'}</p>
 {ai.text?<><div className="reviewBody">{ai.text}</div><small>本地模型建议，请检查具体事实。采用后还需审核。</small></>:<p className="notice">当前没有更合适的改写，已保留原草稿。</p>}
 <div className="end"><button className="borderBtn" onClick={()=>showAI(null)}>保留原稿</button>{ai.text&&<button className="primary" onClick={()=>{edit(ai.text,-2);showAI(null)}}>采用改写</button>}</div></Overlay>}
 {publish&&<Overlay title="已在外卖平台发布？" close={()=>mark(false)}><p>这里只记录店主手工操作，不会连接或代发。</p><div className="end"><button className="borderBtn" onClick={()=>mark(false)}>还没有</button><button className="primary" onClick={()=>{mark(false);action('published',{confirm:true})}}>我已在原平台发布</button></div></Overlay>}
 </section>
}
function Insights({rows,area,setArea,jump}:{rows:Row[],area:number,setArea:(i:number)=>void,jump:(r:Row)=>void}){
 const hits:Record<string,Row[]>={}
 rows.filter(r=>r.label!==0).forEach(r=>r.tags.forEach(t=>(hits[t]??=[]).push(r)))
 const total=rows.length
 const counts=names.map((_,i)=>rows.filter(r=>r.label===i).length)
 const pct=(n:number)=>total?Math.round(1000*n/total)/10:0
 const top=Object.keys(hits).sort((a,b)=>hits[b].length-hits[a].length)
 const actionTopic=top.find(k=>!['整体体验','拌面风味'].includes(k))||top[0]
 const pcts=[pct(counts[0]),pct(counts[0]+counts[1])]
 return <><div className="pageTitle between"><div><h1>经营洞察</h1><small>当前区域全部 {total} 条评价 · 按店主纠正后的分类统计</small></div><Zone all={rows} scope={area} set={setArea}/></div>
 <div className="grid md:grid-cols-[.85fr_1.25fr] gap-5"><section className="card stats"><h2>口碑分布</h2>
 <div className="ratingRing" style={{background:total?'conic-gradient(#408572 '+pcts[0]+'%,#dfa74e 0 '+pcts[1]+'%,#d35337 0)':'#eee'}}><div><b>{pct(counts[0])}%</b><small>好评占比</small></div></div>
 {names.map((n,i)=><div className="between rank" key={i}><Tag i={i}/><b className="ml-auto">{counts[i]} 条</b><small>{pct(counts[i])}%</small></div>)}</section>
 <section className="card stats"><h2>中差评关注点</h2><small>每条可涉及多个主题，点击查看相关评价</small>
 {top.slice(0,6).map(k=><button key={k} className="bar" onClick={()=>jump(hits[k][0])}><b>{k}</b><span><i style={{width:hits[k].length/hits[top[0]].length*100+'%'}}/></span>{hits[k].length} 条<ChevronRight size={16}/></button>)}
 {!top.length?<p className="notice">没有中差评记录。</p>:<div className="notice"><b className="flex gap-2 mb-2"><Lightbulb size={17}/>优先检查「{actionTopic}」</b>{hits[actionTopic].find(x=>x.tags[0]===actionTopic)?.advice||hits[actionTopic][0].advice}</div>}</section></div></>
}
function Exam(){
 const [built,fill]=state<Eval[]>([]),[custom,save]=state<Eval[]|null>(null),[use,toggle]=state(false),[err,warn]=state(''),[only,cut]=state(false),[source,write]=state(''),[input,open]=state(false)
 effect(()=>{api('eval',{}).then(fill).catch(e=>warn(e.message))},[])
 const rows=use?custom||[]:built, correct=rows.filter(x=>x.pred===x.expected).length,pct=rows.length?correct/rows.length*100:0
 async function run(){
  try{
   const cases=source.split(/\r?\n/).filter(x=>x.trim()).map((s,i)=>{
    const match=s.match(/^\s*(好评|中评|差评)[\s，,|]+(.+)/)
    if(!match)throw Error('第 '+(i+1)+' 行缺少开头的参考分类或评价内容')
    return {text:match[2],label:names.indexOf(match[1])}
   })
   const results=await api('eval',{cases})
   save(results);toggle(true);cut(false);open(false);warn('')
  }catch(e){warn((e as Error).message)}
 }
 function download(){
  const t=rows.map(x=>[cap(x.text),names[x.expected],names[x.pred],x.why,x.expected===x.pred?'是':'否'].join('\t')).join('\r\n')
  const u=URL.createObjectURL(new Blob(['\uFEFF模拟评价\t参考\t预测\t命中\t正确\r\n'+t],{type:'text/tab-separated-values'}))
  const a=document.createElement('a');a.href=u;a.download=(use?'现场':'开发集')+'-分类结果.tsv';a.click();setTimeout(()=>URL.revokeObjectURL(u),800)
 }
 return <><div className="pageTitle between flex-wrap"><div><h1>分类验收</h1><small>自动初判只读文本 · 参考标签仅用于计分 · 不含人工纠正或模型复核</small></div><div className="flex gap-3"><button className="borderBtn" onClick={download}><Download size={16}/>导出结果</button><button className="primary" onClick={()=>{open(true);warn('')}}><Plus size={16}/>现场测试</button></div></div>
 <div className="card stats">
 <div className="between flex-wrap gap-2"><div className="switcher"><button className={!use?'selected':''} onClick={()=>toggle(false)}>内置模拟集</button><button disabled={!custom} className={use?'selected':''} onClick={()=>toggle(true)}>现场批次</button></div>
 <small>{use?'本次结果仅在当前验收页保留，请及时导出':'自编开发集，不代表真实评价准确率'}</small></div>
 <div className="evalstats"><div><small>分类准确率 · 验收线 90%</small><b style={{color:pct>=90?'#246952':'#bc4020'}}>{pct.toFixed(1)}%</b></div><div><small>正确 / 总条数</small><b>{correct} / {rows.length}</b></div>{names.map((n,i)=><div key={i}><small>{n}命中</small><b>{rows.filter(x=>x.expected===i&&x.pred===i).length} / {rows.filter(x=>x.expected===i).length}</b></div>)}</div>
 <div className="between mb-4"><h2>逐条对照</h2><label className="flex gap-2 items-center"><input type="checkbox" checked={only} onChange={e=>cut(e.target.checked)}/>只看误判 ({rows.length-correct})</label></div>
 <div className="overflow-auto"><table><thead><tr>{['评价内容','参考','初判','判断依据','结果'].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{rows.map((x,i)=>only&&x.pred===x.expected?null:<tr key={i}><td>{x.text}</td><td>{names[x.expected]}</td><td><Tag i={x.pred}/></td><td>{x.why||'待复核'}</td><td>{x.pred===x.expected?<CircleCheck color="#318263" size={18}/>:<CircleAlert color="#c44122" size={18}/>}</td></tr>)}</tbody></table></div>
 {only&&correct===rows.length&&<p className="notice">本批次未发现误判。</p>}</div>
 {input&&<Overlay title="现场独立测试" close={()=>open(false)}><p>每行先填参考标签，再用空格或制表符分隔评价。只用模拟数据，最多 200 条，不进入收件箱。</p><textarea rows={8} placeholder={'好评 鱼籽拌面好吃\\n中评 还行，有点咸\\n差评 汤都洒了'.replaceAll('\\n','\n')} value={source} onChange={e=>write(e.target.value)}/>{err&&<p className="error">{err}</p>}<div className="end"><button className="primary" onClick={run}>开始测试</button></div></Overlay>}
 </>
}
function Main(){
 const [rows,store]=state<Row[]>([]),[loading,load]=state(true),[fatal,block]=state(''),[ai,allow]=state(false),[cloud,setCloud]=state(false),[scope,zone]=state(0),[tab,page]=state(0),[status,setStatus]=state('open'),[cat,label]=state(-1),[id,pick]=state<number>(34),[q,query]=state(''),[search,find]=state(false)
 const [modal,open]=state(''),[tip,note]=state(''),[sound,turn]=state(false),[alert,signal]=state<Row[]>([]),[lost,offline]=state(false)
 const last=ref(0),timer=ref<number>(0),dirty=ref(false),audio=ref<AudioContext|null>(null),listing=ref<HTMLDivElement>(null),seq=ref(0)
 const zoneRows=rows.filter(r=>sourceOf(r)===scope)
 const pool=zoneRows.filter(r=>(status==='all'||r.status===status)&&r.contents.includes(q))
 const shown=pool.filter(r=>cat<0||r.label===cat).sort(sort)
 const r=shown.find(r=>r.id===id)||shown[0]
 const isDirty=()=>dirty.current&&!confirm('当前编辑还未保存，放弃修改并继续？')
 const toast=(t:string)=>{note(t);window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>note(''),3600)}
 const next=(zoneId=scope,s='open',c=-1,target=0)=>{if(isDirty())return;zone(zoneId);setStatus(s);label(c);query('');pick(target);find(false);page(0);if(listing.current)listing.current.scrollTop=0}
 const jump=(x:Row)=>{next(sourceOf(x),x.status,-1,x.id);signal([])}
 function notify(list:Row[]){
    const bad=list.filter(x=>x.label===2).sort(sort)
    if(!bad.length)return
    signal(bad)
    if(sound&&audio.current){const a=audio.current,o=a.createOscillator(),g=a.createGain();o.frequency.value=698;g.gain.setValueAtTime(.075,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.45);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.48)}
 }
 async function sync(ids?:number[],area?:number,after?:Row){
   const n=++seq.current
   try{
    const data=await api('state')
    if(n<seq.current&&!ids&&!after)return
    const a:Row[]=data.rows
    if(last.current)notify(a.filter(x=>(x.id>last.current||ids?.includes(x.id))&&x.status==='open'))
    last.current=Math.max(last.current,...a.map(x=>x.id))
    if(dirty.current&&!ids&&!after&&r)pick(r.id)
    store(old=>dirty.current&&!ids&&!after?a.map(x=>x.id===(r?.id??id)?old.find(y=>y.id===x.id)||x:x):a)
    setCloud(data.cloud);allow(data.model);load(false);offline(false)
    if(ids){dirty.current=false;let added=a.filter(x=>ids.includes(x.id)).sort(sort);next(area,'open',-1,added[0].id);if(!added.some(x=>x.label===2))toast('已录入 '+added.length+' 条评价')}
    if(after){jump(after);toast(statusName(after)||'已完成')}
   }catch(e){if(loading)block((e as Error).message);else offline(true)}
 }
 effect(()=>{sync()
  const leave=(e:BeforeUnloadEvent)=>{if(dirty.current){e.preventDefault();e.returnValue=true}}
  window.addEventListener('beforeunload',leave)
  return ()=>window.removeEventListener('beforeunload',leave)
 },[])
 effect(()=>{if(loading||fatal)return;const tick=setInterval(()=>{if(!modal)sync()},3500);return()=>clearInterval(tick)},[loading,modal,sound,fatal,id,r?.id])
 effect(()=>{document.title=(alert.length?'【新差评】':'')+'面面俱到 · Kimi 回评台'},[alert])
 effect(()=>{if(r&&listing.current&&window.innerWidth>760){const el=listing.current.querySelector('.active') as HTMLElement;if(el){const p=listing.current;if(el.offsetTop<p.scrollTop||el.offsetTop+el.offsetHeight>p.scrollTop+p.clientHeight)p.scrollTop=el.offsetTop}}},[id,status,cat,tab,r?.id])
 if(fatal)return <main className="shell card stats mt-12"><h2>{fatal}</h2><p>如需重新打开，请双击「启动回评台-Kimi.exe」。</p></main>
 if(loading)return <p className="p-12">正在读取本地评价…</p>
 const change=(x:Row)=>{store(old=>old.map(y=>y.id===x.id?x:y));if(x.label!==r?.label)jump(x);else pick(x.id)}
 return <><Header tab={tab} go={i=>{if(!isDirty())page(i)}} open={m=>{if(m!=='new'||!isDirty()){open(m)}}} sound={sound} setSound={()=>{if(!sound){audio.current??=new AudioContext();audio.current.resume()}toast(sound?'已关闭差评提示音':'已开启差评提示音');turn(!sound)}}/>
 <main className="shell">{lost&&<p className="error">本地服务连接中断，请重新启动后再处理。</p>}
 {tab===0?<><Hero rows={zoneRows} scope={scope} show={i=>next(scope,i===2?(scope?'ready':'demo'):'open',i===0?2:-1)}/>
 <div className="work"><section className="card inbox">
   <div className="inTop"><div className="between"><h2>评价收件箱</h2><button className="icon ml-auto" title="搜索评价" aria-label="搜索评价" onClick={()=>{if(!isDirty()){find(!search);query('')}}}><Search size={17}/></button>
   <select aria-label="回复状态" value={status} onChange={e=>next(scope,e.target.value)}><option value="open">待回复</option>{scope?<><option value="ready">待平台发布</option><option value="manual">已手动发布</option></>:<option value="demo">已模拟送达</option>}<option value="all">全部状态</option></select></div>
   {search&&<input autoFocus className="mt-3" placeholder="按评价内容搜索" value={q} onChange={e=>{if(!isDirty())query(e.target.value)}}/>}
   <div className="filters">{[-1,2,1,0].map(i=><button key={i} className={i===cat?'on':''} onClick={()=>{if(!isDirty()){label(i);pick(0);if(listing.current)listing.current.scrollTop=0}}}>{names[i]||'全部'} <b>{pool.filter(x=>i===-1||x.label===i).length}</b></button>)}</div></div>
   <div id="list" className="inList" ref={listing}>{shown.map(x=>{const Face=[Smile,Meh,Frown][x.label];return <button className={'item '+(r?.id===x.id?'active':'')} key={x.id} onClick={()=>{if(x.id!==r?.id&&!isDirty())pick(x.id);if(window.innerWidth<761)document.querySelector('.details')?.scrollIntoView({behavior:'smooth'})}}>
   <span className={'avatar c'+x.label}><Face size={22}/></span><div className="min-w-0 grow"><div className="between"><b>{x.tags[0]}</b><small>{x.status!=='open'?statusName(x):x.source==='sample'?'模拟 '+code(x):moment(x.created)}</small></div><p>{x.contents}</p></div></button>})}{!shown.length&&<div className="blank">当前筛选下没有评价</div>}</div>
 </section>
 {r?<Detail key={r.id+':'+r.rev} r={r} hasAI={ai} cloud={cloud} refresh={change} sent={x=>sync(undefined,scope,x)} dirty={dirty} toast={toast} back={()=>next()}/>:<section className="card blank"><Inbox size={40}/><h2>{!zoneRows.length?'开始处理店铺评价':'这里暂时没有评价'}</h2><p>录入新评价，或切换左侧筛选条件。</p><button className="primary" onClick={()=>open('new')}>录入评价</button></section>}
 </div></>:tab===1?<Insights rows={zoneRows} area={scope} setArea={i=>{zone(i);label(-1);setStatus('open');query('')}} jump={jump}/>:<Exam/>}
 <footer className="between">{tab===0&&<Zone all={rows} scope={scope} set={i=>next(i)}/>}<small className="flex gap-2 items-center"><ShieldCheck size={15}/>{scope&&tab!==2?'店主审核后复制到原平台 · 不自动外发':tab===2?'测试结果独立计算 · 不影响日常评价':'演示区 · 不向外卖平台发布'}</small><small className="engine">{cloud?'Kimi K3.1 Pro · 已配置':'Kimi · 待配置'}　/　{ai?'本机 Qwen':'本地策略'}</small></footer>
 </main>
 {!!alert.length&&<aside role="alert"><span className="avatar c2"><Bell size={18}/></span><div><b>收到 {alert.length} 条新差评</b><small>{channel(alert[0])} · {alert[0].tags[0]}</small></div><button className="link ml-auto" onClick={()=>jump(alert[0])}>立即查看<ChevronRight size={15}/></button><button aria-label="关闭提醒" className="icon" onClick={()=>signal([])}><X size={16}/></button></aside>}
 {tip&&<div className="toast" role="status">{tip}</div>}
 {modal==='new'&&<UploadBox scope={scope} close={()=>open('')} done={(ids,s)=>{open('');sync(ids,s)}}/>}
 {modal==='exit'&&<Overlay title="退出本地工作台？" close={()=>open('')}><p>已保存的草稿和审核记录会保留。未保存的编辑将丢失，本次服务和模型进程会关闭。</p><div className="end"><button className="borderBtn" onClick={()=>open('')}>取消</button><button className="primary" onClick={async()=>{try{await api('exit',{});block('本地工作台已关闭，可以关闭本页。')}catch{block('连接已断开。')}}}>确认退出</button></div></Overlay>}
 {modal==='help'&&<Overlay title="使用说明" close={()=>open('')}><div className="help"><b>演示区和店铺区相互独立</b><p>左下角切换区域。演示区有 50 条模拟数据，店主确认后仅投递至本机模拟顾客页。店铺区只录入已去标识的真实评价，审核后手动复制到原平台。</p><b>先看差评，再核对草稿</b><p>录入时自动分类，新差评弹窗提醒。可纠正分类、切换风格、手动编辑、保存草稿。本机复核调用本地 Qwen。选择「Kimi 生成」后，确认才将单条去标识评价发往 llm.markyin.com，模型为 kimi-k3.1-pro。结果会经过筛选，可能有误。回复不会自动发送。</p><b>店主确认是最后一步</b><p>核查事实、个人信息与承诺。首次审核设置六位店主码，以后每次审核均需输入。请保管好该码和本机数据目录。</p><b>分类验收</b><p>内置样本与现场题分开计分。只评系统原始分类，纠正不会刷高分数。</p></div></Overlay>}
 </>
}
createRoot(document.getElementById('app')!).render(<Main/>)

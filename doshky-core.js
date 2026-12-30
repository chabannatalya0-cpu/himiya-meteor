/* «Живі дошки»: спільне для doshka.html (учень) і doshky-ekran.html (вчитель). Потрібен test-core.js.
   Дані в Firebase:
     worksheets/<id>                    — відкрите для учнів: {title,open,name,cls, live:{t,n,q,st,end,at,show}, mk:{<h>:{<завдання>:{v,k}}}}
        id = "zz"+6 символів; st: w — пишемо, s — стоп, x — урок завершено; h — хеш учня, тож за оцінками не видно, чиї вони
     worksheets/doshky_uroky/meta/<id>  — урок учителя із завданнями (закрито для учнів); …/sum/<id> — підсумок для журналу
     results/<id>/<учень>-<завдання>-<№> — доповнення до дошки. Правила дозволяють учневі лише додавати, тому дошка = послідовність доповнень:
        {name,cls,score,max,ts, p,t,k, w,h, b — скільки старих штрихів лишити, s — нові штрихи, x — текст, d — «готово», g — вийшов зі сторінки, aw — скільки разів виходив} */
const DK=(()=>{
const PRIV="doshky_uroky";
const hid=p=>{let a=5381,b=2166136261;for(const c of String(p)){const n=c.codePointAt(0);a=(Math.imul(a,33)^n)>>>0;b=Math.imul(b^n,16777619)>>>0}return"h"+a.toString(36)+b.toString(36)};
function put(tree,path,data){const k=path.split("/").filter(Boolean);if(!k.length)return data;const root=tree&&typeof tree==="object"?tree:{};let o=root;k.slice(0,-1).forEach(x=>{if(!o[x]||typeof o[x]!=="object")o[x]={};o=o[x]});const l=k[k.length-1];if(data==null)delete o[l];else o[l]=data;return root}

/* Живий зв'язок із базою (потік подій). Якщо мережа його не пропускає — запитуємо раз на кілька секунд. */
function listen(url,onput,{poll,ms=2500,renew,state=()=>{}}){let es=null,live=false,stop=false,pt=0,wt=0;
  const off=()=>{clearInterval(pt);pt=0};
  const ev=fn=>e=>{let m=null;try{m=JSON.parse(e.data)}catch(_){}live=true;off();state("live");if(m)fn(m)};
  const polling=()=>{if(pt||stop)return;const f=()=>poll().then(()=>state("poll"),()=>state("off"));f();pt=setInterval(f,ms)};
  const again=async t=>{if(es)es.close();if(stop)return;setTimeout(async()=>{if(renew)await renew();open()},t)};
  function open(){if(stop)return;if(typeof EventSource==="undefined")return polling();live=false;const s=es=new EventSource(url());
    s.addEventListener("put",ev(m=>onput(m.path,m.data)));s.addEventListener("patch",ev(m=>Object.keys(m.data||{}).forEach(k=>onput(m.path.replace(/\/$/,"")+"/"+k,m.data[k]))));
    s.addEventListener("keep-alive",()=>state("live"));s.addEventListener("auth_revoked",()=>again(200));s.addEventListener("cancel",()=>again(3000));
    s.onerror=()=>{if(s!==es||stop)return;state("off");if(s.readyState===2){polling();again(5000)}};
    clearTimeout(wt);wt=setTimeout(()=>{if(!live)polling()},6000)}
  open();return()=>{stop=true;off();clearTimeout(wt);if(es)es.close()}}

/* Збираємо дошку з доповнень */
function board(recs){const l=recs.slice().sort((a,b)=>a.k-b.k);let e=[],x="",d=0,w=1000,h=620,ts=0,k=0;
  l.forEach(r=>{const keep=Math.max(0,+r.b||0);e=e.slice(0,keep).concat(String(r.s||"").split(";").filter(Boolean));if(r.x!=null)x=String(r.x);d=+r.d||0;w=+r.w||w;h=+r.h||h;ts=Math.max(ts,+r.ts||0);k=Math.max(k,+r.k||0)});
  return{e,x,d,w:Math.min(3000,Math.max(200,w)),h:Math.min(4000,Math.max(150,h)),ts,k,empty:!e.length&&!x.trim()}}
/* css — ширина на екрані. Показуємо не весь аркуш, а частину, де писали, щоб почерк було видно й на маленькій дошці; ratio — потрібні пропорції (0 — за змістом) */
function paint(cv,b,css,ratio){const K=TZ.dec(b.e.join(";"));let x0=1e9,y0=1e9,x1=0,y1=0;K.forEach(s=>{if(s.m)return;for(let i=0;i<s.p.length;i+=2){x0=Math.min(x0,s.p[i]);x1=Math.max(x1,s.p[i]);y0=Math.min(y0,s.p[i+1]);y1=Math.max(y1,s.p[i+1])}});
  if(x1<x0){x0=y0=0;x1=b.w;y1=b.h}const pd=26;x0-=pd;y0-=pd;x1+=pd;y1+=pd;let w=Math.max(x1-x0,b.w*.42),h=y1-y0;if(ratio){if(w/h<ratio)w=h*ratio;else h=w/ratio}else h=Math.max(h,w*.3);
  const d=Math.min(2,window.devicePixelRatio||1),k=Math.min(3,css*Math.max(d,1.5)/w);cv.width=Math.round(w*k);cv.height=Math.round(h*k);const c=cv.getContext("2d");c.scale(k,k);c.translate(-x0+Math.max(0,(w-(x1-x0))/(ratio?2:9)),-y0+(h-(y1-y0))/2);
  const th=Math.max(1,(css<420?2:2.6)*w/css/4);K.forEach(s=>TZ.stroke(c,s,th))}

/* ---------- поле для письма учня ---------- */
const tool={m:0,c:0,b:0};
function pad(box,b,on){
  box.innerHTML=`<div class="dk-tools"><button type="button" data-m="0">✏️ <span>Олівець</span></button><button type="button" data-m="1">🧽 <span>Гумка</span></button>
   ${TZ.COL.map((c,i)=>`<button type="button" data-c="${i}" aria-label="${["Синій","Чорний","Зелений"][i]}"><i style="background:${c}"></i></button>`).join("")}
   <button type="button" data-x="undo" aria-label="Скасувати">↶</button><button type="button" data-x="clear" aria-label="Очистити">🗑 <span>Очистити</span></button><span class="sp"></span><button type="button" data-x="full">⛶ <span>Збільшити</span></button></div>
   <div class="dk-sheet cells"><canvas aria-label="Дошка для письма від руки"></canvas></div>`;
  const cv=box.querySelector("canvas"),sh=box.querySelector(".dk-sheet");
  if(!b.w){const css=Math.max(280,Math.min(900,sh.clientWidth||600));b.w=Math.round(css*2);b.h=Math.round(2*Math.max(260,Math.min(css*.72,innerWidth>800?innerHeight-480:340,500)))}
  cv.width=b.w;cv.height=b.h;const ctx=cv.getContext("2d");let cur=null,lastPen=0,lock=false;const hist=[];
  const redraw=()=>{ctx.clearRect(0,0,b.w,b.h);TZ.dec(b.e.join(";")).forEach(s=>TZ.stroke(ctx,s))};redraw();
  const mark=()=>{box.querySelectorAll("[data-m]").forEach(x=>x.setAttribute("aria-pressed",+x.dataset.m===tool.m));box.querySelectorAll("[data-c]").forEach(x=>x.setAttribute("aria-pressed",!tool.m&&+x.dataset.c===tool.c));sh.classList.toggle("er",!!tool.m)};mark();
  const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*b.w/r.width,(e.clientY-r.top)*b.h/r.height]};
  const step=e=>{hist.push(b.e);if(hist.length>60)hist.shift();b.e=e;redraw();on()};
  cv.onpointerdown=e=>{if(e.pointerType==="pen")lastPen=Date.now();if(lock||cur||e.button>0||e.pointerType==="touch"&&Date.now()-lastPen<4000)return;e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}
    cur={id:e.pointerId,at:0,s:{m:tool.m,c:tool.c,b:0,p:pt(e)}};TZ.stroke(ctx,cur.s)};
  cv.onpointermove=e=>{if(!cur||e.pointerId!==cur.id)return;if(e.pointerType==="pen")lastPen=Date.now();const v=e.getCoalescedEvents?e.getCoalescedEvents():[];(v.length?v:[e]).forEach(y=>cur.s.p.push(...pt(y)));const p=cur.s.p;TZ.stroke(ctx,{...cur.s,p:p.slice(Math.max(0,cur.at-2))});cur.at=p.length};
  const up=e=>{if(!cur||e.pointerId!==cur.id)return;const s={...cur.s,p:TZ.thin(cur.s.p,1.1)};cur=null;step([...b.e,TZ.enc([s])])};cv.onpointerup=up;cv.onpointercancel=up;
  cv.oncontextmenu=e=>e.preventDefault();cv.addEventListener("touchstart",e=>e.preventDefault(),{passive:false});
  box.querySelector(".dk-tools").onclick=e=>{const x=e.target.closest("button");if(!x)return;const d=x.dataset;if(d.m)tool.m=+d.m;if(d.c){tool.c=+d.c;tool.m=0}mark();
    if(d.x==="undo"&&hist.length&&!lock){b.e=hist.pop();redraw();on()}if(d.x==="clear"&&b.e.length&&!lock)step([]);
    if(d.x==="full"){const f=box.classList.toggle("full");x.innerHTML=f?"✕ <span>Згорнути</span>":"⛶ <span>Збільшити</span>";document.body.style.overflow=f?"hidden":""}};
  return{lock(v){lock=v;cur=null;box.classList.toggle("lock",v)},close(){if(box.classList.contains("full")){box.classList.remove("full");document.body.style.overflow=""}}}}
return{PRIV,hid,put,listen,board,paint,pad}
})();

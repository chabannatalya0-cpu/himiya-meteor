/* Спільне ядро «Тестів із розв'язком» (test.html — учень, test-konstruktor.html — вчитель, results.html — журнал).
   Дані в Firebase:
     worksheets/<id>                    — відкрите для учнів: {title,open,deadline,t:{…питання БЕЗ відповідей}}; id = "zz"+6 символів (8 символів — межа відкритого читання в правилах)
     worksheets/testy_klyuchi/meta/<id> — список тестів учителя
     worksheets/testy_klyuchi/src/<id>  — тест для редагування
     worksheets/testy_klyuchi/key/<id>  — ключ відповідей (вузол довший за 8 символів, учні його не читають)
     worksheets/testy_klyuchi/g/<id>/<робота>/<питання> = {a,w} — бали вчителя: a — за відповідь (якщо змінив автоматичний), w — за запис
     worksheets/testy_klyuchi/sum/<id>  — підсумок для журналу
     results/<id>/<робота>              — здана робота: {name,cls,score:0,max,ts,a:{відповіді},z:{записи},away,…} */
const TZ=(()=>{
const FB="https://batareya-znan-daa00-default-rtdb.europe-west1.firebasedatabase.app",API_KEY="AIzaSyAGOncvJIlGaJu14uqEWy6rQxdF7-pQYUI",PRIV="testy_klyuchi",PREFIX="zz";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#x27;"}[c]));
const arr=v=>Array.isArray(v)?v:v&&typeof v==="object"?Object.values(v):[];
const LET="АБВГДЕЖИКЛМН";

const TYPES=[
 {k:"one",n:"Одна правильна",g:"Вибір відповіді",i:"◉",d:"Кілька варіантів, правильний один"},
 {k:"many",n:"Кілька правильних",g:"Вибір відповіді",i:"☑",d:"Правильних варіантів два або більше"},
 {k:"tf",n:"Правда чи неправда",g:"Вибір відповіді",i:"±",d:"Твердження, з яким учень погоджується або ні"},
 {k:"pick",n:"Вибір у тексті",g:"Вибір відповіді",i:"▾",d:"Списки просто в реченні"},
 {k:"text",n:"Ввести відповідь",g:"Введення відповіді",i:"Аа",d:"Слово або формула з клавіатури"},
 {k:"num",n:"Число",g:"Введення відповіді",i:"12",d:"Відповідь задачі з допустимою похибкою"},
 {k:"gaps",n:"Пропуски в тексті",g:"Введення відповіді",i:"__",d:"Учень вписує пропущені слова"},
 {k:"free",n:"Лише розв'язок",g:"Введення відповіді",i:"✎",d:"Без варіантів: рівняння, задача, схема від руки"},
 {k:"match",n:"Відповідність",g:"Відповідність і порядок",i:"⇄",d:"З'єднати пари"},
 {k:"seq",n:"Послідовність",g:"Відповідність і порядок",i:"1·2",d:"Розставити по порядку"},
 {k:"sort",n:"Сортування",g:"Відповідність і порядок",i:"▤",d:"Розподілити за групами"}];
const typeOf=k=>TYPES.find(t=>t.k===k)||TYPES[0];

/* ---------- формули: H2SO4, SO4^2-, x_1, -> ---------- */
const pre=s=>String(s??"").replace(/<->|<=>/g,"⇄").replace(/->/g,"→");
const RSUP=/\^\{([^{}]{1,12})\}|\^(\d*[+\-−](?!\d)|[\-−]?\d+|[a-zа-яіїє])/g,RSUB=/_\{([^{}]{1,24})\}|_(\d+|[a-zA-Zа-яіїєА-ЯІЇЄ]+)/g,REL=/([A-ZАВЕІКМНОРСТХ][a-z]?)(\d+)/g;
function fmt(s){let t=esc(pre(s));
  t=t.replace(RSUP,(m,a,b)=>"<sup>"+(a??b).replace(/-/g,"−")+"</sup>").replace(RSUB,(m,a,b)=>"<sub>"+(a??b)+"</sub>");
  t=t.replace(REL,(m,a,d,i,all)=>all[i-1]==="p"?m:a+"<sub>"+d+"</sub>").replace(/([A-Za-z>]\))(\d+)/g,"$1<sub>$2</sub>");
  return t.replace(/\n/g,"<br>")}
const US="₀₁₂₃₄₅₆₇₈₉",UP={"0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹","+":"⁺","-":"⁻","−":"⁻"};
const usub=d=>[...d].map(c=>/\d/.test(c)?US[+c]:c).join("");
function fmtU(s){return pre(s).replace(RSUP,(m,a,b)=>[...(a??b)].map(c=>UP[c]||c).join("")).replace(RSUB,(m,a,b)=>usub(a??b))
  .replace(REL,(m,a,d,i,all)=>all[i-1]==="p"?m:a+usub(d)).replace(/([A-Za-z₀-₉]\))(\d+)/g,(m,a,d)=>a+usub(d))}

/* ---------- порівняння введених відповідей ---------- */
const LOOK={"А":"A","В":"B","Е":"E","І":"I","К":"K","М":"M","Н":"H","О":"O","Р":"P","С":"C","Т":"T","Х":"X","а":"a","е":"e","і":"i","о":"o","р":"p","с":"c","у":"y","х":"x"};
const lat=s=>s.replace(/[А-Яа-яІі]/g,c=>LOOK[c]||c);
const plain=s=>String(s??"").replace(/[⁰¹²³⁴-⁹⁺⁻]+/g,m=>"^"+m.normalize("NFKC")).normalize("NFKC").replace(/[−–—]/g,"-").replace(/[’ʼ`´‘]/g,"'").replace(/(\d),(?=\d)/g,"$1.").replace(/<->|<=>|⇄/g,"=").replace(/->|→/g,"=").replace(/[·×•]/g,"*").trim();
const isFormula=s=>{const t=lat(plain(s));return /^[A-Za-z0-9()\[\]+\-=*.^_{}\s]+$/.test(t)&&/[A-Z]/.test(t)&&!/[a-z]{3}/.test(t)};
function same(got,want){const f=isFormula(want),n=s=>{const t=plain(s);return lat(f?t:t.toLowerCase()).replace(/[\s_^{}]/g,"").replace(/\.$/,"")};return n(got)!==""&&n(got)===n(want)}
function num(s){const t=plain(s).replace(/\s+/g,"");const m=t.match(/(-?\d+(?:\.\d+)?)(?:\*10\^?(-?\d+))?/);return m?parseFloat(m[1]+(m[2]?"e"+m[2]:"")):NaN}

/* ---------- тест учителя → відкрита частина для учня + закритий ключ ---------- */
function perm(n){const a=[...Array(n).keys()];if(n<2)return a;do{for(let i=n-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}}while(a.every((v,i)=>v===i));return a}
function cut(tx){const parts=[],gaps=[];let last=0;const re=/\[\[([\s\S]+?)\]\]/g;let m;while((m=re.exec(tx||""))){parts.push(tx.slice(last,m.index));gaps.push(m[1].split("|").map(x=>x.trim()).filter(Boolean));last=m.index+m[0].length}parts.push((tx||"").slice(last));return{parts,gaps}}
function split(q,old){
  const P={id:q.id,t:q.t,q:q.q||"",p:q.t==="free"?0:+q.p||0,w:q.t==="free"||!!q.w},K={t:q.t};P.wp=P.w?+q.wp||0:0;if(q.img)P.img=q.img;
  const om=old&&old.t===q.t?arr(old.m).map(arr):[],pm=(i,n)=>om[i]&&om[i].length===n?om[i]:perm(n);
  if(q.t==="one"||q.t==="many"){P.o=q.o.map(x=>x.trim());K.c=q.c}
  else if(q.t==="tf")K.c=q.c?1:0;
  else if(q.t==="text")K.a=String(q.a||"").split("|").map(x=>x.trim()).filter(Boolean);
  else if(q.t==="num"){if(q.u)P.u=q.u;K.v=num(q.v);K.tol=Math.abs(num(q.tol))||0}
  else if(q.t==="gaps"){const c=cut(q.tx);P.x=c.parts;K.a=c.gaps}
  else if(q.t==="pick"){const c=cut(q.tx);P.x=c.parts;K.m=c.gaps.map((g,i)=>pm(i,g.length));P.s=c.gaps.map((g,i)=>K.m[i].map(j=>g[j]));K.c=K.m.map(m=>m.indexOf(0))}
  else if(q.t==="match"){const n=q.pr.length,m=pm(0,n);P.l=q.pr.map(x=>x[0].trim());P.r=m.map(i=>q.pr[i][1].trim());K.m=[m];K.c=q.pr.map((_,i)=>m.indexOf(i))}
  else if(q.t==="seq"){const n=q.i.length,m=pm(0,n);P.i=m.map(i=>q.i[i].trim());K.m=[m];K.c=q.i.map((_,i)=>m.indexOf(i))}
  else if(q.t==="sort"){const fl=[];q.g.forEach((g,c)=>lines(g.i).forEach(x=>fl.push([x,c])));let m=pm(0,fl.length);
    const oi=old&&old.t==="sort"?arr(old.i):[],tx=fl.map(x=>x[0]);if(oi.length===tx.length&&[...oi].sort().join("\n")===[...tx].sort().join("\n")){const used=new Set();m=oi.map(x=>{const j=tx.findIndex((y,k)=>y===x&&!used.has(k));used.add(j);return j})}
    P.c=q.g.map(g=>g.n.trim());P.i=m.map(i=>fl[i][0]);K.m=[m];K.c=m.map(i=>fl[i][1]);K.i=P.i}
  return{P,K}}
const lines=s=>String(s||"").split("\n").map(x=>x.trim()).filter(Boolean);

/* ---------- перевірка ---------- */
function hasAns(q,a){if(a==null)return false;switch(q.t){case"one":case"tf":return typeof a==="number"&&a>=0;case"many":return arr(a).length>0;case"text":case"num":return String(a).trim()!=="";
  case"gaps":return arr(a).some(x=>String(x??"").trim()!=="");case"pick":case"match":case"sort":return arr(a).some(x=>+x>=0);case"seq":return arr(a).length>0}return false}
function fullAns(q,a){if(!hasAns(q,a))return false;const v=arr(a);switch(q.t){case"gaps":return q.x.slice(1).every((_,i)=>String(v[i]??"").trim()!=="");case"pick":return arr(q.s).every((_,i)=>+(v[i]??-1)>=0);case"match":return q.l.every((_,i)=>+(v[i]??-1)>=0);
  case"sort":return q.i.every((_,i)=>+(v[i]??-1)>=0);case"seq":return v.length===q.i.length}return true}
const hasRec=z=>!!(z&&(z.p||z.s));
/* marks: по одному true/false на частину відповіді */
function check(q,k,a){if(!k||!hasAns(q,a))return{f:0,m:[]};const v=arr(a),c=arr(k.c),all=m=>({m,f:m.length?m.filter(Boolean).length/m.length:0});
  switch(q.t){case"one":case"tf":return{f:+a===+k.c?1:0,m:[+a===+k.c]};
   case"many":{const ok=v.filter(x=>c.map(Number).includes(+x)).length;return{f:Math.max(0,(ok-(v.length-ok))/c.length),m:v.map(x=>c.map(Number).includes(+x))}}
   case"text":{const r=arr(k.a).some(w=>same(a,w));return{f:r?1:0,m:[r]}}
   case"num":{const x=num(a),r=Math.abs(x-k.v)<=(+k.tol||0)+Math.abs(k.v)*1e-9;return{f:r?1:0,m:[r]}}
   case"gaps":return all(arr(k.a).map((w,i)=>arr(w).some(y=>same(v[i]??"",y))));
   case"pick":case"sort":return all(c.map((x,i)=>+(v[i]??-1)===+x));
   case"match":return all(c.map((x,i)=>v[i]!=null&&+v[i]>=0&&q.r[+v[i]]===q.r[+x]));
   case"seq":return all(c.map((x,i)=>v[i]!=null&&q.i[+v[i]]===q.i[+x]))}
  return{f:0,m:[]}}
const maxOf=T=>arr(T.q).reduce((s,q)=>s+(+q.p||0)+(q.w?+q.wp||0:0),0);
/* Відповідь без обов'язкового запису не зараховується (вчитель може змінити бал вручну) */
function grade(T,KEY,rec,g){let got=0,pend=0;const max=maxOf(T);
  const it=arr(T.q).map(q=>{const a=(rec.a||{})[q.id],z=(rec.z||{})[q.id],o=(g||{})[q.id]||{},k=(KEY||{})[q.id],has=hasAns(q,a),rz=hasRec(z),ch=check(q,k,a),noRec=q.w&&q.p>0&&has&&!rz;
    const auto=noRec?0:Math.round(ch.f*q.p*2)/2,A=o.a!=null?+o.a:auto,W=q.w?(o.w!=null?+o.w:rz?null:0):0;
    got+=A+(W||0);if(W==null)pend++;return{q,a,z,has,rz,ch,noRec,auto,A,W,over:o.a!=null}});
  return{it,got,max,pend,mark:max?Math.max(1,Math.round(got/max*12)):0}}

/* ---------- показ відповіді вчителеві ---------- */
function ansHTML(q,k,a){if(q.t==="free")return'<span class="tz-mut">лише запис розв’язку</span>';if(!hasAns(q,a))return'<span class="tz-mut">немає відповіді</span>';
  const v=arr(a),{m}=check(q,k,a),t=(ok,h)=>`<span class="tz-a ${ok?"y":"n"}">${ok?"✓":"✗"} ${h}</span>`;
  switch(q.t){case"one":return t(m[0],`${LET[+a]||""}) ${fmt(arr(q.o)[+a])}`);case"tf":return t(m[0],+a?"Правда":"Неправда");
   case"many":return v.map((x,i)=>t(m[i],`${LET[+x]||""}) ${fmt(arr(q.o)[+x])}`)).join(" ");case"text":return t(m[0],fmt(a));case"num":return t(m[0],esc(a)+(q.u?" "+esc(q.u):""));
   case"gaps":return m.map((ok,i)=>t(ok,fmt(v[i]||"—"))).join(" ");case"pick":return m.map((ok,i)=>t(ok,fmt((arr(q.s)[i]||[])[+(v[i]??-1)]??"—"))).join(" ");
   case"match":return m.map((ok,i)=>t(ok,`${fmt(q.l[i])} — ${fmt(q.r[+(v[i]??-1)]??"?")}`)).join("<br>");
   case"seq":return m.map((ok,i)=>t(ok,`${i+1}. ${fmt(q.i[+(v[i]??-1)]??"—")}`)).join("<br>");
   case"sort":return m.map((ok,i)=>t(ok,`${fmt(q.i[i])} → ${fmt(q.c[+(v[i]??-1)]??"?")}`)).join("<br>")}
  return""}
function keyHTML(q,k){if(!k||q.t==="free")return"";const c=arr(k.c);switch(q.t){case"one":return`${LET[+k.c]}) ${fmt(arr(q.o)[+k.c])}`;case"tf":return+k.c?"Правда":"Неправда";case"many":return c.map(x=>`${LET[+x]}) ${fmt(q.o[+x])}`).join("; ");
  case"text":return arr(k.a).map(fmt).join(" або ");case"num":return String(k.v).replace(".",",")+(+k.tol?" ± "+String(k.tol).replace(".",","):"")+(q.u?" "+esc(q.u):"");
  case"gaps":return arr(k.a).map(w=>fmt(arr(w)[0])).join("; ");case"pick":return c.map((x,i)=>fmt(q.s[i][+x])).join("; ");
  case"match":return c.map((x,i)=>`${fmt(q.l[i])} — ${fmt(q.r[+x])}`).join("; ");case"seq":return c.map((x,i)=>`${i+1}. ${fmt(q.i[+x])}`).join(" ");
  case"sort":return arr(q.c).map((n,j)=>`<b>${fmt(n)}:</b> ${q.i.filter((_,i)=>+c[i]===j).map(fmt).join(", ")}`).join("; ")}return""}
/* коротко, звичайним текстом — для CSV */
function ansText(q,a){if(!hasAns(q,a))return"";const v=arr(a);switch(q.t){case"one":return fmtU(q.o[+a]);case"tf":return+a?"Правда":"Неправда";case"many":return v.map(x=>fmtU(q.o[+x])).join("; ");case"text":case"num":return String(a);case"gaps":return v.join("; ");
  case"pick":return v.map((x,i)=>fmtU((q.s[i]||[])[+x]??"—")).join("; ");case"match":return v.map((x,i)=>`${fmtU(q.l[i])} — ${fmtU(q.r[+x]??"?")}`).join("; ");case"seq":return v.map(x=>fmtU(q.i[+x])).join(" → ");case"sort":return v.map((x,i)=>`${fmtU(q.i[i])}: ${fmtU(q.c[+x]??"?")}`).join("; ")}return""}

/* ---------- питання на екрані учня (і в перегляді конструктора) ---------- */
function drawQ(box,q,a,set,order){
  const stem=`${q.q?`<div class="tz-stem">${fmt(q.q)}</div>`:""}${q.img&&okImg(q.img)?`<img class="tz-img" src="${q.img}" alt="Рисунок до запитання">`:""}`,nm="n"+q.id;let h="";const v=arr(a);
  if(q.t==="one"||q.t==="many"){const ord=order&&order.length===q.o.length?order:q.o.map((_,i)=>i),sel=q.t==="one"?[a]:v.map(Number);
    h=`<div class="tz-opts">${ord.map((i,k)=>`<label class="tz-opt"><input type="${q.t==="one"?"radio":"checkbox"}" name="${nm}" value="${i}" ${sel.includes(i)?"checked":""}><b>${LET[k]}</b><span>${fmt(q.o[i])}</span></label>`).join("")}</div>${q.t==="many"?'<p class="tz-tip">Правильних варіантів кілька.</p>':""}`}
  else if(q.t==="tf")h=`<div class="tz-opts two">${[[1,"Правда","✓"],[0,"Неправда","✗"]].map(([i,t,s])=>`<label class="tz-opt"><input type="radio" name="${nm}" value="${i}" ${a===i?"checked":""}><b>${s}</b><span>${t}</span></label>`).join("")}</div>`;
  else if(q.t==="text"||q.t==="num")h=`<label class="tz-in"><span>Відповідь</span><input type="text" data-t ${q.t==="num"?'inputmode="decimal"':""} maxlength="200" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(a??"")}">${q.u?`<em>${esc(q.u)}</em>`:""}</label>${q.t==="text"?'<p class="tz-tip">Формули пишіть звичайними цифрами: H2SO4.</p>':""}`;
  else if(q.t==="gaps")h=`<div class="tz-text">${q.x.map((p,i)=>fmt(p)+(i<q.x.length-1?`<input type="text" data-g="${i}" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Пропуск ${i+1}" value="${esc(v[i]??"")}">`:"")).join("")}</div>`;
  else if(q.t==="pick")h=`<div class="tz-text">${q.x.map((p,i)=>fmt(p)+(i<q.x.length-1?`<select data-g="${i}" aria-label="Вибір ${i+1}"><option value="-1">…</option>${arr(q.s[i]).map((o,j)=>`<option value="${j}" ${+v[i]===j&&v[i]!=null?"selected":""}>${esc(fmtU(o))}</option>`).join("")}</select>`:"")).join("")}</div>`;
  else if(q.t==="match"){const uniq=q.r.map((r,j)=>[r,j]).filter(([r],j)=>q.r.indexOf(r)===j);
    h=`<div class="tz-rows">${q.l.map((l,i)=>`<div class="tz-pair"><span>${fmt(l)}</span><select data-g="${i}" aria-label="Пара до ${esc(fmtU(l))}"><option value="-1">оберіть…</option>${uniq.map(([r,j])=>`<option value="${j}" ${+v[i]===j&&v[i]!=null?"selected":""}>${esc(fmtU(r))}</option>`).join("")}</select></div>`).join("")}</div>`}
  else if(q.t==="seq")h=`<p class="tz-tip">Натискайте по черзі: перше, друге, третє… Повторне натискання знімає номер.</p><div class="tz-rows">${q.i.map((x,i)=>{const n=v.map(Number).indexOf(i);return`<button type="button" class="tz-seq ${n>=0?"on":""}" data-s="${i}"><b>${n>=0?n+1:""}</b><span>${fmt(x)}</span></button>`}).join("")}</div>`;
  else if(q.t==="sort")h=`<div class="tz-rows">${q.i.map((x,i)=>`<div class="tz-sort"><span>${fmt(x)}</span><div>${q.c.map((c,j)=>`<button type="button" data-i="${i}" data-c="${j}" aria-pressed="${v[i]!=null&&+v[i]===j}">${fmt(c)}</button>`).join("")}</div></div>`).join("")}</div>`;
  box.innerHTML=stem+h;
  const again=x=>{a=x;set(x);drawQ(box,q,x,set,order)};
  if(q.t==="one"||q.t==="tf")box.querySelectorAll("input").forEach(e=>e.onchange=()=>set(a=+e.value));
  if(q.t==="many")box.querySelectorAll("input").forEach(e=>e.onchange=()=>{const s=[...box.querySelectorAll("input:checked")].map(x=>+x.value).sort((x,y)=>x-y);set(s.length?s:null)});
  const t=box.querySelector("[data-t]");if(t)t.oninput=()=>set(t.value.trim()?t.value:null);
  const gs=[...box.querySelectorAll("[data-g]")];gs.forEach(e=>{const f=()=>{const s=gs.map(x=>q.t==="gaps"?x.value:+x.value);set(s.some(x=>q.t==="gaps"?x.trim():x>=0)?s:null)};e.tagName==="SELECT"?e.onchange=f:e.oninput=f});
  box.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{const i=+b.dataset.s,s=arr(a).map(Number),p=s.indexOf(i);p>=0?s.splice(p,1):s.push(i);again(s.length?s:null)});
  box.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{const s=q.i.map((_,i)=>+(arr(a)[i]??-1)),i=+b.dataset.i,c=+b.dataset.c;s[i]=s[i]===c?-1:c;again(s.some(x=>x>=0)?s:null)});
}
const okImg=s=>/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(String(s));

/* ---------- рукопис: штрихи зберігаються лініями, а не картинкою (легко й чітко в будь-якому масштабі) ---------- */
const COL=["#1b3fa6","#14213d","#0b7a5b"],WID=[4,8];
function thin(p,eps){const n=p.length/2;if(n<3)return p;const keep=new Uint8Array(n);keep[0]=keep[n-1]=1;const st=[[0,n-1]];
  while(st.length){const[a,b]=st.pop(),ax=p[2*a],ay=p[2*a+1],dx=p[2*b]-ax,dy=p[2*b+1]-ay,L=Math.hypot(dx,dy)||1;let mx=0,mi=-1;
    for(let i=a+1;i<b;i++){const x=p[2*i]-ax,y=p[2*i+1]-ay,d=dx||dy?Math.abs(x*dy-y*dx)/L:Math.hypot(x,y);if(d>mx){mx=d;mi=i}}
    if(mx>eps){keep[mi]=1;st.push([a,mi],[mi,b])}}
  const o=[];for(let i=0;i<n;i++)if(keep[i])o.push(p[2*i],p[2*i+1]);return o}
const enc=S=>S.map(s=>{let x=0,y=0;const o=[s.m+""+s.c+s.b];for(let i=0;i<s.p.length;i+=2){const a=Math.round(s.p[i]),b=Math.round(s.p[i+1]);o.push(a-x,b-y);x=a;y=b}return o.join(" ")}).join(";");
const dec=str=>String(str||"").split(";").filter(Boolean).map(t=>{const f=t.split(" "),h=f[0],p=[];let x=0,y=0;for(let i=1;i+1<f.length;i+=2){x+=parseInt(f[i])||0;y+=parseInt(f[i+1])||0;p.push(x,y)}return{m:+h[0]||0,c:+h[1]||0,b:+h[2]||0,p}});
function stroke(ctx,s,thick=1){const p=s.p,n=p.length/2;if(!n)return;ctx.save();ctx.globalCompositeOperation=s.m?"destination-out":"source-over";ctx.strokeStyle=ctx.fillStyle=COL[s.c]||COL[0];ctx.lineWidth=s.m?46:(WID[s.b]||4)*thick;ctx.lineCap=ctx.lineJoin="round";ctx.beginPath();
  if(n===1){ctx.arc(p[0],p[1],ctx.lineWidth/2,0,7);ctx.fill()}
  else{ctx.moveTo(p[0],p[1]);for(let i=1;i<n-1;i++)ctx.quadraticCurveTo(p[2*i],p[2*i+1],(p[2*i]+p[2*i+2])/2,(p[2*i+1]+p[2*i+3])/2);ctx.lineTo(p[2*n-2],p[2*n-1]);ctx.stroke()}
  ctx.restore()}
function ink(cv,z,k=1){cv.width=Math.round(Math.min(4000,+z.w||1000)*k);cv.height=Math.round(Math.min(8000,+z.h||600)*k);const c=cv.getContext("2d");c.scale(k,k);dec(z.s).forEach(s=>stroke(c,s))}
/* фото стискаємо до ~120 КБ, щоб не займати базу й трафік */
async function shrink(file,side=1300,cap=170000){const u=URL.createObjectURL(file);try{const im=new Image();im.src=u;await im.decode();let out="";
  for(const ql of [.62,.5,.42,.35]){const k=Math.min(1,side/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
    out=c.toDataURL("image/webp",ql);if(!out.startsWith("data:image/webp"))out=c.toDataURL("image/jpeg",ql);if(out.length<cap)break;side-=130}
  return out}finally{URL.revokeObjectURL(u)}}

/* ---------- роботи учнів: здана робота не змінюється, тож кожну завантажуємо лише раз ---------- */
async function sync(id,get,cache){
  /* ключ роботи створює браузер учня — беремо лише безпечні */
  const ks=Object.keys(await get(`results/${id}`,"shallow=true")||{}).filter(k=>/^[\w-]{4,40}$/.test(k)),add=ks.filter(k=>!cache[k]);
  for(let i=0;i<add.length;i+=8)await Promise.all(add.slice(i,i+8).map(async k=>{const r=await get(`results/${id}/${k}`);if(r&&r.name)cache[k]=r}));return add.length}
const who=x=>(String(x.name||"")+"|"+String(x.cls||"")).trim().toLowerCase().replace(/\s+/g," ");
function works(cache){const l=Object.entries(cache).map(([rid,x])=>({...x,rid,ts:+x.ts||0})).sort((a,b)=>a.ts-b.ts),n={};l.forEach(x=>{const k=who(x);x.try=n[k]=(n[k]||0)+1});return l}
const flag=x=>(+x.away||0)>=3||(+x.awaySec||0)>=120||(+x.paste||0)>0;
function summary(T,KEY,list,G){const f=list.filter(x=>x.try===1).map(x=>grade(T,KEY,x,(G||{})[x.rid])),d=f.filter(x=>!x.pend);return{n:f.length,done:d.length,avg:d.length?Math.round(d.reduce((s,x)=>s+x.mark,0)/d.length*100)/100:null,last:Math.max(0,...list.map(x=>x.ts))}}
const n1=v=>String(Math.round(v*10)/10).replace(".",",");
return{FB,API_KEY,PRIV,PREFIX,TYPES,LET,esc,arr,typeOf,fmt,fmtU,same,num,perm,cut,lines,split,hasAns,fullAns,hasRec,check,maxOf,grade,ansHTML,keyHTML,ansText,drawQ,okImg,COL,WID,thin,enc,dec,stroke,ink,shrink,sync,works,flag,summary,n1}
})();

// R3, anywhere (18 Dec 2026): the installable app, photos taken with no signal, volunteer setup and a first-time guide,
// family abroad (read-only), the lock-screen card picture, and the same names on earlier papers. Loaded after patient.js and r2.js, and
// uses patient.js helpers (el, $, REC, api, post, load, paint, paintForm, fmt, GUEST, tab, F, NOWY, bsOrder, ME).
//
// Rules this file keeps (Never-break):
// - The image is the record: a photo waits on the phone exactly as taken, and is refused if its SHA-256 changes on the way.
// - The patient confirms: family abroad and the lock-screen picture show only what the patient picked.
// - The patient controls access: removing a family member is one tap, with no PIN.
// - No advice and no reminders: Abhilekh never tells anyone what to do or when. It is theirs to use or not.
(function(){
// ---------------------------------------------------------------- R3.1 installable app
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
let installEv=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e;if(REC&&REC.docs)paint()});
window.addEventListener('appinstalled',()=>{installEv=null;if(REC&&REC.docs)paint()});
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;

// ---------------------------------------------------------------- R3.1 photos taken with no signal
// They wait in this phone's own storage (IndexedDB), each with the account and person it was taken for, and are sent when
// there is signal. Nothing is read or shown to anyone until it reaches the server. Removed from the phone once kept.
const acctKey=()=>ME?String(ME.created||'')+'|'+String(ME.label||''):'';
let DB=null;
const db=()=>DB||(DB=new Promise((ok,no)=>{const r=indexedDB.open('abhilekh',1);r.onupgradeneeded=()=>r.result.createObjectStore('queue',{keyPath:'id',autoIncrement:true});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
const tx=async(mode,fn)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('queue',mode),s=t.objectStore('queue');const out=fn(s);t.oncomplete=()=>ok(out&&out.result!==undefined?out.result:out);t.onerror=()=>no(t.error)})};
const all=async()=>{try{return (await tx('readonly',s=>s.getAll())).filter(x=>x.acct===acctKey())}catch(e){return []}};
const put=x=>tx('readwrite',s=>s.put(x));
const drop=id=>tx('readwrite',s=>s.delete(id));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const sha=async f=>{try{return hex(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()))}catch(e){return null}};
let QN=0;
// One photo, for the person in view (or the person it was taken for). Kept on the phone when there is no signal.
async function upload(f,to){
  to=to||{};const h=await sha(f);
  const send=()=>api('/api/papers',{method:'POST',headers:{'content-type':f.type||'image/jpeg','x-abhilekh-upload':'1',...(h?{'x-abhilekh-sha256':h}:{}),...(to.person?{'x-abhilekh-person':to.person}:{})},body:f});
  const later=async()=>{await put({acct:acctKey(),person:to.person||(REC&&REC.person)||null,blob:f,type:f.type||'image/jpeg',sha:h,added:new Date().toISOString(),tries:0,err:''});await count();return {queued:true}};
  if(to.noQueue)return send(); // sending from the queue: a failure leaves it where it is
  if(navigator.onLine===false)return later();
  try{return await send()}catch(e){if(!e.status)return later();throw e}
}
async function count(){QN=(await all()).length;const b=$('r3q');if(b)paintQueue(b)}
let flushing=false;
async function flush(){
  if(flushing||navigator.onLine===false||!ME)return;flushing=true;let sent=0;
  try{
    for(const x of await all()){
      const f=new File([x.blob],'photo',{type:x.type});
      try{const h=await sha(f);if(x.sha&&h&&h!==x.sha)throw Object.assign(new Error('This photo changed on the phone. It was not sent.'),{status:422});
        const r=await upload(f,{person:x.person,noQueue:true});
        await drop(x.id);sent++;if(r.docs)REC=r}
      catch(e){if(!e.status)break;x.tries=(x.tries||0)+1;x.err=e.message;await put(x)}
    }
  }finally{flushing=false}
  await count();
  if(sent&&REC&&REC.docs){try{await load()}catch(e){}}
}
window.addEventListener('online',()=>flush());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')flush()});
setInterval(()=>{if(QN)flush()},30000);
function paintQueue(box){
  box.replaceChildren();if(!QN){box.style.display='none';return}
  box.style.display='';
  const list=el('div',{});
  box.append(el('b',{},QN===1?'1 photo will send when there is signal':QN+' photos will send when there is signal'),
    el('div',{class:'mute'},'Kept on this phone exactly as taken until it is sent.'),list,
    el('button',{class:'sec',type:'button',onclick:()=>flush()},'Send now'));
  all().then(xs=>xs.forEach(x=>{
    const u=URL.createObjectURL(x.blob);
    list.append(el('div',{class:'qrow'},el('img',{src:u,alt:'A photo waiting to be sent',class:'qthumb'}),
      el('div',{},el('div',{},'Taken '+fmt(x.added)),x.err?el('div',{class:'mute',style:'color:#a01212'},x.err):el('div',{class:'mute'},'Will send when there is signal'),
        el('button',{class:'orig',type:'button',onclick:async()=>{await drop(x.id);URL.revokeObjectURL(u);count()}},'Remove from this phone'))));
  }));
}
function queueBox(){const b=el('div',{class:'card',id:'r3q',style:'display:none'});paintQueue(b);return b}
// When the app opens with no signal: the last person is remembered on this phone (by id only), so a photo can still be taken.
const LAST='abhR3Last';
const remember=()=>{try{if(ME&&REC&&REC.person)localStorage.setItem(LAST,JSON.stringify({acct:acctKey(),person:REC.person}))}catch(e){}};
function down(){
  const d=$('down');if(!d||d.querySelector('.r3down'))return;
  let last=null;try{last=JSON.parse(localStorage.getItem(LAST)||'null')}catch(e){}
  if(!last)return;
  const inp=el('input',{type:'file',accept:'image/*',capture:'environment',style:'display:none'});
  const msg=el('div',{class:'mute','aria-live':'polite'});
  inp.onchange=async()=>{const fs=[...inp.files];inp.value='';
    for(const f of fs){if(f.size>15*1024*1024){msg.textContent='This photo is larger than 15 MB.';continue}
      const h=await sha(f);await put({acct:last.acct,person:last.person,blob:f,type:f.type||'image/jpeg',sha:h,added:new Date().toISOString(),tries:0,err:''})}
    const n=(await tx('readonly',s=>s.getAll())).filter(x=>x.acct===last.acct).length;
    msg.textContent=n===1?'1 photo will send when there is signal':n+' photos will send when there is signal'};
  d.append(el('div',{class:'r3down card'},el('b',{},'No signal'),el('p',{class:'mute'},'You can still photograph a paper for the person you last had open. It waits on this phone and sends when there is signal.'),
    el('button',{class:'go',type:'button',onclick:()=>inp.click()},'Take a photo of a paper'),inp,msg));
}

// ---------------------------------------------------------------- full-screen panels
let FS=null;
const closeFs=()=>{if(FS){FS.remove();FS=null}};
const fsBox=(label,...kids)=>{closeFs();if(window.R2)R2.closeFs();FS=el('div',{class:'fs',role:'dialog','aria-modal':'true','aria-label':label},el('div',{class:'fsbody'},...kids,el('button',{class:'go',type:'button',onclick:closeFs},'Close')));document.body.append(FS);return FS};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeFs()});
const who=()=>REC.label?REC.label.replace(/^papers of\s+/i,''):'this person';
const red=()=>el('div',{class:'mute',style:'color:#a01212'});
const paperName=d=>[(d.title||'Paper'),'Paper dated '+(d.date||'(no date on the paper)'),d.facility].filter(Boolean).join(' · ');
const pinBox=()=>el('input',{type:'password',inputmode:'numeric',autocomplete:'off',maxlength:'6','aria-label':'Your PIN',placeholder:'Your PIN'});
function paperPicks(box,chosen){
  const ds=REC.docs||[];
  if(!ds.length){box.append(el('div',{class:'mute'},'No checked papers yet.'));return ()=>[]}
  const xs=ds.map(d=>{const x=el('input',{type:'checkbox'});x.checked=(chosen||[]).includes(d.id);box.append(el('label',{class:'chk'},x,' '+paperName(d)));return x});
  return ()=>ds.filter((_,i)=>xs[i].checked).map(d=>d.id);
}

// ---------------------------------------------------------------- R3.5 family abroad, read-only
// The patient's side: who may look, which checked papers, until when, every time they looked, and Remove (no PIN).
const stateText=f=>f.state==='live'?'Can look until '+fmt(f.until):f.state==='waiting'?'Waiting for them to type the code':f.state==='unused'?'The code was not used. Remove this and make a new one.':'Ended on '+fmt(f.until);
function abroad(){
  const list=el('div',{}),codeBox=el('div',{}),err=red();
  const paintList=()=>{list.replaceChildren();const fs=REC.abroad||[];
    if(!fs.length)list.append(el('p',{class:'mute'},'No family member can look at the papers of '+who()+'.'));
    for(const f of fs){
      const card=el('div',{class:'card'},el('b',{},f.name),el('div',{class:'mute'},stateText(f)),el('div',{class:'mute'},'Can see '+f.docs.length+' paper'+(f.docs.length===1?'':'s')));
      const log=el('ul',{class:'log'},...(f.opens.length?f.opens.map(o=>el('li',{},(o.what==='original'?'Opened an original photo':'Opened the papers')+' · '+fmt(o.at))):[el('li',{},'Not opened yet')]));
      card.append(el('div',{class:'mute',style:'margin-top:6px'},'Who looked'),log,
        el('div',{class:'row'},
          el('button',{class:'sec',type:'button',onclick:()=>change(f)},'Change papers'),
          el('button',{class:'sec danger',type:'button',onclick:async e=>{e.target.disabled=true;try{REC=await post('/api/abroad/'+f.id+'/remove',{});paint();paintList()}catch(x){err.textContent=x.message;e.target.disabled=false}}},'Remove')));
      list.append(card);
    }};
  const change=f=>{const box=el('div',{class:'fsform'}),pin=pinBox(),e2=red();const get=paperPicks(box,f.docs);
    fsBox('Change papers',el('h1',{},'Papers '+f.name+' can see'),box,pin,e2,
      el('button',{class:'go',type:'button',onclick:async e=>{e.target.disabled=true;e2.textContent='';try{REC=await post('/api/abroad/'+f.id+'/papers',{docs:get(),...await confirmAuth(pin.value)});paint();abroad()}catch(x){e2.textContent=x.message;e.target.disabled=false}}},'Save'))};
  const name=el('input',{type:'text',maxlength:'40',autocomplete:'off','aria-label':'Their name',placeholder:'Their name'});
  const picks=el('div',{class:'fsform'}),get=paperPicks(picks,[]);
  const days=el('div',{class:'fsform'},...[30,90,365].map((n,i)=>{const x=el('input',{type:'radio',name:'abDays',value:String(n)});if(!i)x.checked=true;return el('label',{class:'chk'},x,' Look for '+n+' days')}));
  const pin=pinBox();
  paintList();
  fsBox('Family abroad',el('h1',{},'Family abroad'),
    el('p',{class:'sub'},'A son or daughter far away can look at the papers you choose for '+who()+', on their own phone. They can only look: no download, their name across the page, and you see each time they open it. Remove them at any time, with no PIN.'),
    list,err,
    el('div',{class:'card fsform'},el('b',{},'Let a family member look'),name,el('div',{class:'mute'},'Which checked papers'),picks,el('div',{class:'mute'},'For how long'),days,pin,
      el('button',{class:'go',type:'button',onclick:async e=>{e.target.disabled=true;err.textContent='';
        try{const d=document.querySelector('input[name=abDays]:checked');const c=await post('/api/abroad/invite',{name:name.value,docs:get(),days:d?+d.value:0,...await confirmAuth(pin.value)});
          REC=c.record;paint();paintList();pin.value='';name.value='';
          codeBox.replaceChildren(el('div',{class:'card'},el('div',{class:'mute'},'Code for the family member'),el('div',{class:'hcode'},c.code.replace(/(....)(....)/,'$1 $2')),
            el('div',{class:'mute'},'Works once, until '+fmt(c.expires)+'. They sign in to Abhilekh on their own phone and type it under Records I can look at.')))}
        catch(x){err.textContent=x.message}e.target.disabled=false}},'Make a code')),codeBox);
}
// The family member's side: join with a code, then look. Nothing is kept on their phone.
async function looking(){
  const body=el('div',{}),err=red();
  const paintL=ls=>{body.replaceChildren();
    if(!ls.length)body.append(el('p',{class:'mute'},'No records to look at yet.'));
    for(const l of ls)body.append(el('button',{class:'card',type:'button',style:'width:100%;text-align:left;font-weight:400;color:var(--ink)',onclick:()=>look(l.id)},
      el('b',{},'Papers of '+(l.person||'this person')),el('div',{class:'mute'},'Can look until '+fmt(l.until)),el('div',{class:'mute'},'Can see '+l.papers+' paper'+(l.papers===1?'':'s'))))};
  const code=el('input',{type:'text',autocomplete:'off',maxlength:'12','aria-label':'Code from your family member',placeholder:'Code from your family member'});
  fsBox('Records I can look at',el('h1',{},'Records I can look at'),
    el('p',{class:'sub'},'Papers a family member chose for you to see. You can only look.'),body,
    el('div',{class:'card'},el('b',{},'Type a new code'),code,err,
      el('button',{class:'sec',type:'button',onclick:async e=>{e.target.disabled=true;err.textContent='';try{const r=await post('/api/looking/join',{code:code.value});code.value='';paintL(r.looking);load().catch(()=>{})}catch(x){err.textContent=x.message}e.target.disabled=false}},'Start looking')));
  try{paintL((await api('/api/looking')).looking)}catch(e){err.textContent=e.message}
}
async function look(id){
  let r;try{r=await api('/api/looking/'+id)}catch(e){fsBox('Records I can look at',el('h1',{},'This access has ended.'),el('p',{class:'mute'},e.message));return}
  const docs=r.docs.map(d=>{
    const card=el('div',{class:'card'},el('b',{},d.title||'Paper'),el('div',{class:'mute'},['Paper dated '+(d.date||'(no date on the paper)'),d.facility].filter(Boolean).join(' · ')));
    for(const x of d.results||[])card.append(el('div',{class:'res'},el('div',{},el('div',{},[x.test,[x.value,x.unit].filter(Boolean).join(' ')].filter(Boolean).join(': ')),el('div',{class:'mute'},[x.range?'Printed range '+x.range:'',x.flag?'Printed flag '+x.flag:''].filter(Boolean).join(' · ')))));
    for(const m of d.medicines||[])card.append(el('div',{class:'res'},el('div',{},el('b',{},m.as_written||'(as written)'),el('div',{class:'mute'},[m.dose,m.duration].filter(Boolean).join(' · ')))));
    if(d.photo){const im=el('img',{class:'crop',alt:'The whole original page',draggable:'false',style:'display:none'});
      card.append(el('button',{class:'orig',type:'button',onclick:e=>{im.src='/api/looking/'+id+'/original/'+d.id;im.style.display='';e.target.remove()}},'See the original photo'),im)}
    return card});
  const o=fsBox('Papers of '+(r.person||'this person'),el('h1',{},'Papers of '+(r.person||'this person')),
    el('p',{class:'sub'},'Chosen for you to see, until '+fmt(r.until)+'. Exactly as the papers print it. No advice.'),...docs,
    el('button',{class:'sec danger',type:'button',onclick:async()=>{try{await post('/api/looking/'+id+'/leave',{})}catch(x){}closeFs();load().catch(()=>{})}},'Stop looking'));
  // Look, don't keep: the viewer's name across everything, no long-press menu, no dragging an image out.
  const t=('Seen by '+r.viewer+' · opened '+fmt(new Date().toISOString())).replace(/[<&>]/g,'');
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="470" height="200"><text x="20" y="115" transform="rotate(-24 235 100)" font-family="sans-serif" font-size="15" fill="rgba(160,18,18,0.16)">'+t+'</text></svg>';
  o.classList.add('lookonly');o.append(el('div',{class:'wm','aria-hidden':'true',style:'background-image:url("data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'")'}));
  o.addEventListener('contextmenu',e=>e.preventDefault());o.addEventListener('dragstart',e=>e.preventDefault());
}

// ---------------------------------------------------------------- lock-screen emergency card
// A web page cannot put anything on the lock screen itself. So the patient saves a picture of their own card and sets it
// as the lock-screen picture. It holds only the lines they picked for the card, with the date it was made. No link, no QR.
const T=s=>window.i18n?i18n.tr(s):s;
function lockLines(){
  const c=window.R2&&R2.cardLines?R2.cardLines():null;if(!c)return null;
  const L=[{t:T('Emergency card'),s:76,b:1}];
  if(c.name)L.push({t:c.name,s:64,b:1});
  if(c.blood)L.push({t:T('Blood group, as printed on a paper dated '+(c.blood.d.date||'(no date on the paper)')),s:34,m:1},{t:c.blood.l.test+': '+c.blood.l.value,s:64,b:1});
  if(c.allergies.length)L.push({t:T('Allergies · told by the patient, not from a paper'),s:34,m:1},...c.allergies.map(a=>({t:a.substance+(a.reaction?' · '+a.reaction:''),s:50,b:1})));
  if(c.meds.length){L.push({t:T('Medicines, as written on the papers'),s:34,m:1});c.meds.slice(0,8).forEach(({l})=>L.push({t:[l.as_written,l.dose].filter(Boolean).join(' · '),s:42}));if(c.meds.length>8)L.push({t:T('and '+(c.meds.length-8)+' more in the app'),s:34,m:1})}
  if(c.contact.name||c.contact.phone)L.push({t:T('Who to call'),s:34,m:1},{t:[c.contact.name,c.contact.phone].filter(Boolean).join(' · '),s:56,b:1});
  const e=REC.emergency||{};
  L.push({t:T('Made by the patient in Abhilekh. Copied exactly as the checked papers print it. No advice.'),s:30,m:1},{t:T('Updated '+fmt(e.updated||new Date().toISOString())),s:30,m:1});
  return L;
}
function lockPicture(){
  const L=lockLines();if(!L)return;
  const W=1080,H=2340,cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const g=cv.getContext&&cv.getContext('2d');
  if(!g){fsBox('Picture for the lock screen',el('h1',{},'Picture for the lock screen'),el('p',{class:'mute'},'This phone cannot make the picture. You can print the card instead.'));return}
  const wrap=(t,size,b)=>{g.font=(b?'700 ':'400 ')+size+'px sans-serif';const out=[];let line='';for(const w of String(t).split(' ')){const x=line?line+' '+w:w;if(g.measureText(x).width>W-160&&line){out.push(line);line=w}else line=x}out.push(line);return out};
  let k=1,rows;
  for(;;){rows=L.flatMap(l=>wrap(l.t,Math.round(l.s*k),l.b).map(t=>({t,s:Math.round(l.s*k),b:l.b,m:l.m})));const h=rows.reduce((a,r)=>a+r.s*1.35,0)+60;if(h<H-900||k<0.5)break;k-=0.05}
  g.fillStyle='#14213d';g.fillRect(0,0,W,H);
  const h=rows.reduce((a,r)=>a+r.s*1.35,0);let y=H-200-h;
  g.fillStyle='#ffffff';g.globalAlpha=0.08;g.fillRect(40,y-60,W-80,h+100);g.globalAlpha=1;
  for(const r of rows){y+=r.s*1.35;g.font=(r.b?'700 ':'400 ')+r.s+'px sans-serif';g.fillStyle=r.m?'#c9d2e3':'#ffffff';g.fillText(r.t,80,y-r.s*0.3)}
  const url=cv.toDataURL('image/png');
  const steps=el('ol',{class:'fsform'},el('li',{},'Save the picture.'),el('li',{},'Open it in your phone’s Photos or Gallery.'),el('li',{},'Choose Use as wallpaper, then Lock screen.'));
  const btns=[el('a',{class:'go',href:url,download:'abhilekh-emergency-card.png',style:'display:block;text-decoration:none'},'Save the picture')];
  cv.toBlob&&cv.toBlob(b=>{if(!b||!navigator.canShare)return;const f=new File([b],'abhilekh-emergency-card.png',{type:'image/png'});
    if(navigator.canShare({files:[f]}))btns[0].after(el('button',{class:'sec',type:'button',onclick:()=>navigator.share({files:[f]}).catch(()=>{})},'Share or save to Photos'))});
  fsBox('Picture for the lock screen',el('h1',{},'Picture for the lock screen'),
    el('img',{src:url,alt:'Your emergency card as a picture',style:'max-height:55vh;max-width:100%;margin:0 auto;border-radius:12px;border:1px solid var(--line)'}),
    ...btns,steps,
    el('p',{class:'mute'},'Anyone who picks up your phone can see this picture, even when it is locked. It shows only what you picked for your card. After you change the card, make a new picture.'));
}

// ---------------------------------------------------------------- R3.4 the same names on earlier papers
function namesOf(rd){
  const t=f=>f?(f.text||f.a||f.b||''):'';
  return [...(rd.results||[]).map(x=>({type:'result',name:t(x.test)})),...(rd.medicines||[]).map(x=>({type:'medicine',name:t(x.as_written)}))];
}
function earlier(card,p){
  if(!p.reading||!REC.docs||!REC.docs.length)return;
  const hits=F.sameNamesBefore(namesOf(p.reading),REC.docs.filter(d=>d.paperId!==p.id),NOWY,bsOrder());
  if(!hits.length)return;
  const body=el('div',{style:'display:none'});
  for(const h of hits){
    body.append(el('div',{class:'yearhead'},h.name));
    for(const it of h.past){
      const line=it.type==='result'?[it.value,it.unit,it.range?'Printed range '+it.range:'',it.flag?'Printed flag '+it.flag:''].filter(Boolean).join(' · '):[it.dose,it.duration].filter(Boolean).join(' · ');
      const row=el('div',{class:'res'},el('div',{},el('div',{},line||'(as written)'),el('div',{class:'mute'},'Paper dated '+(it.doc.date||'(no date on the paper)'))));
      if(it.crop)row.append(el('button',{class:'orig',type:'button',onclick:e=>{const im=el('img',{class:'crop',alt:'This line on the original photo',src:'/api/docs/'+it.doc.id+'/crop/'+(it.type==='result'?'r':'m')+'/'+it.i});e.target.replaceWith(im)}},'See the original'));
      body.append(row);
    }
  }
  card.append(el('button',{class:'orig',type:'button',onclick:e=>{const o=body.style.display==='none';body.style.display=o?'':'none';e.target.textContent=o?'Hide earlier papers':'Same names on earlier papers ('+hits.length+')'}},'Same names on earlier papers ('+hits.length+')'),body);
}

// ---------------------------------------------------------------- R3.2 volunteer setup and first-time guide
// A health volunteer's printed sheet carries a QR to /?v=V-012. The number waits on this phone and is sent once, by the
// new account itself. The account keeps only "set up with V-012"; the volunteer never gets any access to the record.
const VKEY='abhVolunteer';
(()=>{try{const v=new URLSearchParams(location.search).get('v');if(v&&/^v-?\d{1,4}$/i.test(v.trim())){localStorage.setItem(VKEY,v.trim().toUpperCase());history.replaceState(null,'',location.pathname+location.hash)}}catch(e){}})();
let vSending=false;
async function sendVolunteer(){
  let v=null;try{v=localStorage.getItem(VKEY)}catch(e){}
  if(!v||vSending||GUEST||!ME)return;vSending=true;
  try{await post('/api/setup-by',{v});try{localStorage.removeItem(VKEY)}catch(e){}}
  catch(e){if(e&&e.status)try{localStorage.removeItem(VKEY)}catch(x){}} // kept, to send again, only when there was no signal
  vSending=false;
}
// The guide: a few first steps, each ticked from what the person has done. Shown for a new account until it is closed.
const GKEY=()=>'abhGuide|'+acctKey();
const gGet=()=>{try{return JSON.parse(localStorage.getItem(GKEY())||'{}')}catch(e){return {}}};
const gSet=k=>{if(!ME)return;try{const g=gGet();if(g[k])return;g[k]=1;localStorage.setItem(GKEY(),JSON.stringify(g))}catch(e){}};
document.addEventListener('abhSpoke',()=>gSet('heard'));
document.addEventListener('abhDoctor',()=>gSet('doctor'));
function guide(){
  const g=gGet();
  if(!ME||g.closed||!ME.created||Date.now()-Date.parse(ME.created)>30*864e5)return null;
  const own=REC.docs.some(d=>d.origin!=='sample')||(REC.papers||[]).length>0;
  const voice=!!(REC.voice&&window.speechSynthesis);
  const steps=[
    {done:true,t:'Sign up with your own phone number'},
    {done:true,t:'Set your own PIN. Keep it to yourself.'},
    {done:own,t:'Add your first paper',go:()=>{tab('home');const b=$('tilePhoto');if(b&&!b.disabled&&$('addPaper').style.display==='none')b.click();$('addPaper').scrollIntoView({block:'nearest'})}},
    {done:!!g.doctor,t:'Look at the doctor screen',go:()=>{gSet('doctor');tab('share');paint()}},
    voice?{done:!!g.heard,t:'Hear a paper read aloud',go:()=>{tab('papers')},note:'Open a checked paper and tap Read aloud. It uses the phone’s own voice.'}:null,
    {done:(REC.people||[]).length>1,t:'Add the family you look after',go:()=>{tab('home');$('personBtn').click()}}
  ].filter(Boolean);
  const left=steps.filter(x=>!x.done).length;
  const box=el('div',{class:'card guide'},el('b',{},left?'Getting started':'All set'),el('p',{class:'mute',style:'margin:4px 0 8px'},left?'A few first steps. Do them in any order, or not at all.':'You have done the first steps.'));
  const ol=el('ol',{class:'gsteps'});
  for(const x of steps){
    const li=el('li',{class:x.done?'done':''},el('span',{class:'gmark','aria-hidden':'true'},x.done?'\u2713':''));
    li.append(x.go&&!x.done?el('button',{class:'orig',type:'button',onclick:x.go},x.t):el('span',{},x.t));
    if(x.note&&!x.done)li.append(el('div',{class:'mute'},x.note));
    ol.append(li);
  }
  box.append(ol,el('button',{class:'orig',type:'button',onclick:()=>{try{const g2=gGet();g2.closed=1;localStorage.setItem(GKEY(),JSON.stringify(g2))}catch(e){}paint()}},left?'Hide this':'Done'));
  return box;
}

// ---------------------------------------------------------------- Home
function home(hc){
  if(GUEST||!REC.docs)return;
  remember();sendVolunteer();
  hc.prepend(queueBox());count();
  const gd=guide();if(gd)hc.prepend(gd);
  const fs=(REC.abroad||[]).filter(f=>f.state!=='ended');
  hc.append(el('button',{class:'card',type:'button',style:'width:100%;text-align:left;font-weight:400;color:var(--ink)',onclick:abroad},
    el('b',{},fs.length?'Family abroad: '+fs.map(f=>f.name).join(', '):'Family abroad'),el('div',{class:'mute'},'Let a family member far away look at papers you choose')));
  hc.append(el('button',{class:'orig',type:'button',style:'margin:0 2px 8px',onclick:looking},REC.looking?'Records I can look at ('+REC.looking+')':'Records I can look at'));
  if(installEv&&!standalone())hc.append(el('button',{class:'card',type:'button',style:'width:100%;text-align:left;font-weight:400;color:var(--ink)',onclick:async()=>{const e=installEv;installEv=null;try{e.prompt();await e.userChoice}catch(x){}paint()}},
    el('b',{},'Put Abhilekh on your home screen'),el('div',{class:'mute'},'It opens like an app, even with no signal')));
  flush();
}

window.R3={upload,flush,count,down,home,guide,sendVolunteer,abroad,looking,look,lockLines,lockPicture,earlier,namesOf,closeFs};
})();

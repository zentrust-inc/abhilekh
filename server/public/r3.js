// R3, anywhere (18 Dec 2026): the installable app, photos taken with no signal, helper mode for health volunteers,
// reminders copied from the prescription, and the same names on earlier papers. Loaded after patient.js and r2.js, and
// uses patient.js helpers (el, $, REC, api, post, load, paint, paintForm, fmt, GUEST, tab, F, NOWY, bsOrder, ME).
//
// Rules this file keeps (Never-break):
// - The image is the record: a photo waits on the phone exactly as taken, and is refused if its SHA-256 changes on the way.
// - The patient confirms: a paper a helper added needs the patient's own PIN before it joins the record.
// - The patient controls access: removing a helper and stopping a reminder are one tap, with no PIN.
// - No advice: a reminder says only what the paper prints. The times are the patient's own; none is suggested.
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
// One photo: to the person in view, or (helper) to the person the volunteer helps. Kept on the phone when there is no signal.
async function upload(f,to){
  to=to||{};const h=await sha(f);
  const send=()=>api(to.helper?'/api/helping/'+to.helper+'/papers':'/api/papers',{method:'POST',headers:{'content-type':f.type||'image/jpeg','x-abhilekh-upload':'1',...(h?{'x-abhilekh-sha256':h}:{}),...(!to.helper&&to.person?{'x-abhilekh-person':to.person}:{})},body:f});
  const later=async()=>{await put({acct:acctKey(),person:to.person||(REC&&REC.person)||null,helper:to.helper||null,blob:f,type:f.type||'image/jpeg',sha:h,added:new Date().toISOString(),tries:0,err:''});await count();return {queued:true}};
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
        const r=await upload(f,{person:x.person,helper:x.helper,noQueue:true});
        await drop(x.id);sent++;if(!x.helper&&r.docs)REC=r}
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
      el('div',{},el('div',{},'Taken '+fmt(x.added)+(x.helper?' · as a helper':'')),x.err?el('div',{class:'mute',style:'color:#a01212'},x.err):el('div',{class:'mute'},'Will send when there is signal'),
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
      const h=await sha(f);await put({acct:last.acct,person:last.person,helper:null,blob:f,type:f.type||'image/jpeg',sha:h,added:new Date().toISOString(),tries:0,err:''})}
    const n=(await tx('readonly',s=>s.getAll())).filter(x=>x.acct===last.acct).length;
    msg.textContent=n===1?'1 photo will send when there is signal':n+' photos will send when there is signal'};
  d.append(el('div',{class:'r3down card'},el('b',{},'No signal'),el('p',{class:'mute'},'You can still photograph a paper for the person you last had open. It waits on this phone and sends when there is signal.'),
    el('button',{class:'go',type:'button',onclick:()=>inp.click()},'Take a photo of a paper'),inp,msg));
}

// ---------------------------------------------------------------- R3.2 helper mode
let FS=null;
const closeFs=()=>{if(FS){FS.remove();FS=null}};
const fsBox=(label,...kids)=>{closeFs();if(window.R2)R2.closeFs();FS=el('div',{class:'fs',role:'dialog','aria-modal':'true','aria-label':label},el('div',{class:'fsbody'},...kids,el('button',{class:'go',type:'button',onclick:closeFs},'Close')));document.body.append(FS);return FS};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeFs()});
const who=()=>REC.label?REC.label.replace(/^papers of\s+/i,''):'this person';
// The patient's side: who may add papers for the person in view, a one-time code for a new helper, and Remove.
function helpers(){
  const list=el('div',{}),codeBox=el('div',{}),err=el('div',{class:'mute',style:'color:#a01212'});
  const paintList=()=>{list.replaceChildren();const hs=REC.helpers||[];
    if(!hs.length)list.append(el('p',{class:'mute'},'No helper can add papers for '+who()+'.'));
    for(const h of hs)list.append(el('div',{class:'res'},el('div',{},el('b',{},h.name+', helper'),el('div',{class:'mute'},'Since '+fmt(h.created)+' · '+h.added+' photo'+(h.added===1?'':'s')+' added')),
      el('button',{class:'sec danger',type:'button',onclick:async e=>{e.target.disabled=true;try{REC=await post('/api/helpers/'+h.id+'/remove',{});paint();paintList()}catch(x){err.textContent=x.message;e.target.disabled=false}}},'Remove')))};
  paintList();
  fsBox('Helpers',el('h1',{},'Helpers for '+who()),
    el('p',{class:'sub'},'A health volunteer can photograph papers for '+who()+'. Each one is marked with the helper’s name. Nothing joins the record until '+who()+' checks it and types their own PIN. The helper never sees what the papers say.'),
    list,err,
    el('button',{class:'go',type:'button',onclick:async e=>{e.target.disabled=true;err.textContent='';try{const c=await post('/api/helpers/invite',{});
      codeBox.replaceChildren(el('div',{class:'card'},el('div',{class:'mute'},'Code for the helper'),el('div',{class:'hcode'},c.code.replace(/(....)(....)/,'$1 $2')),
        el('div',{class:'mute'},'Works once, until '+fmt(c.expires)+'. The helper types it in Abhilekh on their own phone, under I am a helper.')))}catch(x){err.textContent=x.message}e.target.disabled=false}},'Give a code to a new helper'),codeBox);
}
// The volunteer's side: join with a code, then add photos for each person. Only waiting or checked is ever shown.
async function helping(){
  const body=el('div',{}),err=el('div',{class:'mute',style:'color:#a01212'});
  const paintH=hs=>{body.replaceChildren();
    for(const h of hs){
      const inp=el('input',{type:'file',accept:'image/*',capture:'environment',multiple:'',style:'display:none'}),msg=el('div',{class:'mute','aria-live':'polite'});
      inp.onchange=async()=>{const fs=[...inp.files];inp.value='';let n=0,q=0;
        for(const f of fs){if(f.size>15*1024*1024){msg.textContent='This photo is larger than 15 MB.';continue}
          try{const r=await upload(f,{helper:h.id});if(r.queued)q++;else{n++;if(r.helping)hs=r.helping}}catch(x){msg.textContent=x.message}}
        paintH(hs);const m=body.querySelector('[data-h="'+h.id+'"] .mute[aria-live]');if(m)m.textContent=[n?n+' kept':'',q?q+' will send when there is signal':''].filter(Boolean).join(' · ')};
      body.append(el('div',{class:'card','data-h':h.id},el('b',{},'Papers for '+(h.name||'this person')),
        el('div',{class:'mute'},'Added by you. They join the record only after the patient checks them.'),
        el('button',{class:'go',type:'button',onclick:()=>inp.click()},'Take a photo of a paper'),inp,msg,
        el('ul',{class:'log'},...h.papers.map(p=>el('li',{},fmt(p.added)+' · '+(p.checked?'Checked by the patient':'Waiting for the patient to check'))))));
    }
  };
  const code=el('input',{type:'text',autocomplete:'off',inputmode:'text',maxlength:'12','aria-label':'Code from the patient',placeholder:'Code from the patient'});
  const name=el('input',{type:'text',autocomplete:'name',maxlength:'40','aria-label':'Your name',placeholder:'Your name, as the patient knows you'});
  fsBox('I am a helper',el('h1',{},'I am a helper'),
    el('p',{class:'sub'},'For health volunteers who add papers for a patient. You see only whether each photo is waiting or checked.'),
    body,el('div',{class:'card'},el('b',{},'Help a new person'),code,name,err,
      el('button',{class:'sec',type:'button',onclick:async e=>{e.target.disabled=true;err.textContent='';try{const r=await post('/api/helping/join',{code:code.value,name:name.value});code.value='';paintH(r.helping)}catch(x){err.textContent=x.message}e.target.disabled=false}},'Start helping')));
  try{paintH((await api('/api/helping')).helping)}catch(e){err.textContent=e.message}
}
// On a paper a helper added: its mark, and the patient's PIN before it joins the record.
function paperTag(card,p){if(p.addedBy)card.insertBefore(el('div',{class:'chip helper'},'Added by '+p.addedBy.name+', helper'),card.children[1]||null)}
function pinField(view,go){
  const pin=el('input',{type:'password',inputmode:'numeric',autocomplete:'off',maxlength:'6','aria-label':'Your own PIN'});
  view.insertBefore(el('div',{class:'card'},el('b',{},'A helper added this paper'),el('div',{class:'mute'},'Type your own PIN to add it to your record. Use fingerprint or face if it is on for this phone.'),pin),go);
  return pin;
}

// ---------------------------------------------------------------- R3.3 reminders copied from the prescription
const medOf=x=>{const d=REC.docs.find(d=>d.id===x.doc);const m=d&&(d.medicines||[])[x.i];return m?{d,m}:null};
const said=m=>[m.as_written,m.dose,m.duration].filter(Boolean).join(' · ');
function remind(d,i){
  const m=d.medicines[i],was=(REC.reminders||[]).find(x=>x.doc===d.id&&x.i===i);
  const times=el('div',{class:'rtimes'}),err=el('div',{class:'mute',style:'color:#a01212'});
  const addT=v=>{if(times.children.length>=6)return;const t=el('input',{type:'time',value:v||'','aria-label':'Time'});times.append(el('div',{class:'row'},t,el('button',{class:'orig',type:'button',onclick:e=>e.target.parentNode.remove()},'Remove')))};
  (was?was.times:[]).forEach(addT);if(!was)addT('');
  const ch=REC.remind&&REC.remind.channel;
  fsBox('Reminder',el('h1',{},'Reminder'),
    el('div',{class:'card'},el('div',{class:'mute'},'Exactly as written on the paper dated '+(d.date||'(no date on the paper)')),el('div',{class:'ebig'},said(m))),
    el('p',{class:'sub'},'Pick the times. Abhilekh does not choose them for you.'),times,
    el('button',{class:'orig',type:'button',onclick:()=>addT('')},'Add a time'),err,
    el('button',{class:'go',type:'button',onclick:async e=>{e.target.disabled=true;err.textContent='';
      const ts=[...times.querySelectorAll('input')].map(t=>t.value).filter(Boolean);
      try{REC=await post('/api/reminders',{doc:d.id,i,times:ts});closeFs();paint()}catch(x){err.textContent=x.message;e.target.disabled=false}}},'Save the times'),
    was?el('button',{class:'go danger',type:'button',onclick:async e=>{e.target.disabled=true;try{REC=await post('/api/reminders/'+was.id+'/stop',{});closeFs();paint()}catch(x){err.textContent=x.message;e.target.disabled=false}}},'Stop this reminder'):'',
    el('p',{class:'mute'},ch?'Reminders reach you by '+ch+'.':'How reminders reach you is not chosen yet. For now they are shown in the app, and nothing is sent.'));
}
function remindBtn(row,d,i){if(GUEST||!REC.docs||!d||d.origin==='sample'&&!REC.testMode)return;const on=(REC.reminders||[]).some(x=>x.doc===d.id&&x.i===i);row.append(el('button',{class:'orig',type:'button',onclick:()=>remind(d,i)},on?'Reminder times':'Remind me'))}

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

// ---------------------------------------------------------------- Home
function home(hc){
  if(GUEST||!REC.docs)return;
  remember();
  hc.prepend(queueBox());count();
  const rs=(REC.reminders||[]).map(x=>({x,l:medOf(x)})).filter(r=>r.l);
  if(rs.length){
    const today=rs.flatMap(r=>r.x.times.map(t=>({t,r}))).sort((a,b)=>a.t.localeCompare(b.t));
    hc.append(el('div',{class:'card'},el('b',{},'Reminders'),
      ...today.map(({t,r})=>el('button',{class:'res rrow',type:'button',onclick:()=>remind(r.l.d,r.x.i)},el('b',{},t),el('span',{},' '+said(r.l.m)))),
      el('div',{class:'mute'},REC.remind&&REC.remind.channel?'Reminders reach you by '+REC.remind.channel+'.':'How reminders reach you is not chosen yet. Nothing is sent.')));
  }
  hc.append(el('button',{class:'card',type:'button',style:'width:100%;text-align:left;font-weight:400;color:var(--ink)',onclick:helpers},
    el('b',{},(REC.helpers||[]).length?'Helpers: '+REC.helpers.map(h=>h.name).join(', '):'Helpers'),el('div',{class:'mute'},'Let a health volunteer add papers')));
  hc.append(el('button',{class:'orig',type:'button',style:'margin:0 2px 8px',onclick:helping},REC.helping?'I am a helper ('+REC.helping+')':'I am a helper'));
  if(installEv&&!standalone())hc.append(el('button',{class:'card',type:'button',style:'width:100%;text-align:left;font-weight:400;color:var(--ink)',onclick:async()=>{const e=installEv;installEv=null;try{e.prompt();await e.userChoice}catch(x){}paint()}},
    el('b',{},'Put Abhilekh on your home screen'),el('div',{class:'mute'},'It opens like an app, even with no signal')));
  flush();
}

window.R3={upload,flush,count,down,home,helpers,helping,paperTag,pinField,remindBtn,remind,earlier,namesOf,closeFs};
})();

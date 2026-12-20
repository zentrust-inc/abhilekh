// R4, connected (18 Dec 2026). Records back from the clinic ("Waiting for you"), QR check-in at the clinic, SMART Health
// Links, and the country pack (display only). Loaded after r3.js, and uses
// patient.js helpers (el, $, REC, api, load, paint, fmt, GUEST).
//
// A clinic using Aangan shows a QR for a paper it keeps (a lab report, a discharge summary). The QR opens
// app.abhilekh.org/?r=<id>#k=<key>. The key is after "#", so it never leaves this phone. The phone fetches the locked
// paper, opens it here with that key, and shows it under "Waiting for you".
//
// Rules this file keeps (Never-break):
// - The patient confirms: nothing joins the record until the patient taps "Add to my papers". "Not mine" throws it away.
// - The image is the record: each page is kept byte for byte, and refused if its SHA-256 is not the one the clinic sent.
// - No advice: the paper is shown as the clinic sent it. Nothing is read, explained or turned into a reminder.
(function(){
const WKEY='abhWaiting',DAY=864e5;
const MIMES=['image/jpeg','image/png','image/webp','application/pdf'];
const wGet=()=>{try{return JSON.parse(localStorage.getItem(WKEY)||'[]').filter(x=>x&&/^[a-z2-9]{20}$/.test(x.id)&&Date.now()-x.at<DAY)}catch(e){return []}};
const wSet=a=>{try{localStorage.setItem(WKEY,JSON.stringify(a))}catch(e){}};
const wDrop=id=>wSet(wGet().filter(x=>x.id!==id));
// The QR's link: keep the id and key on this phone, then take them out of the address bar.
(()=>{try{
  const id=new URLSearchParams(location.search).get('r'),k=new URLSearchParams(location.hash.slice(1)).get('k');
  if(id&&/^[a-z2-9]{20}$/.test(id)&&k&&/^[A-Za-z0-9_-]{43}$/.test(k)){const a=wGet().filter(x=>x.id!==id);a.push({id,k,at:Date.now()});wSet(a)}
  if(id||k)history.replaceState(null,'',location.pathname);
}catch(e){}})();

const b64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const clean=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n):'';
// Opens the locked bytes with the key from the QR. Returns the package, or throws a plain message.
async function open(buf,k){
  const key=await crypto.subtle.importKey('raw',b64u(k),'AES-GCM',false,['decrypt']);
  let plain;try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},key,buf.slice(12))}
  catch(e){throw new Error('This QR does not open this paper. Ask the clinic to show the QR again.')}
  let p;try{p=JSON.parse(new TextDecoder().decode(plain))}catch(e){throw new Error('This paper could not be read. Ask the clinic to show the QR again.')}
  if(!p||p.format!=='zentrust.return.v1'||!Array.isArray(p.pages)||!p.pages.length||p.pages.length>20)throw new Error('This paper could not be read. Ask the clinic to show the QR again.');
  const pages=[];
  for(const pg of p.pages){
    if(!MIMES.includes(pg.mime))throw new Error('This paper could not be read. Ask the clinic to show the QR again.');
    const bytes=b64(String(pg.data||''));const sha=hex(await crypto.subtle.digest('SHA-256',bytes));
    if(sha!==String(pg.sha256||'').toLowerCase())throw new Error('This paper changed on the way. Ask the clinic to show the QR again.');
    pages.push({mime:pg.mime,sha256:sha,blob:new Blob([bytes],{type:pg.mime})});
  }
  return {clinic:clean(p.clinic,120),docType:clean(p.doc_type,60),date:clean(p.date_written,40),name:clean(p.patient_as_registered,120),sent:clean(p.sent_at,40),pages};
}
const OPEN=new Map(); // id -> {pkg} or {err}
async function fetchOne(w){
  if(OPEN.has(w.id))return OPEN.get(w.id);
  let out;
  try{
    const r=await fetch('/api/handover/'+w.id);
    if(!r.ok){const j=await r.json().catch(()=>({}));out={err:j.error||'This has ended. Ask the clinic to show the QR again.',gone:r.status===410}}
    else out={pkg:await open(await r.arrayBuffer(),w.k)};
  }catch(e){out={err:e.message||'Something went wrong.'}}
  OPEN.set(w.id,out);return out;
}
async function accept(w,pkg,btn,msg){
  btn.disabled=true;msg.textContent='Adding…';
  // The person chosen on the first tap keeps the whole paper: a retry after an interruption goes to them even if another
  // person is open now (the server holds the same rule), so a paper is never split between two people.
  const bound=wGet().find(x=>x.id===w.id)||w;
  const person=bound.person||REC.person,name=bound.person?bound.name:personName();let first=null;
  if(!bound.person)wSet(wGet().map(x=>x.id===w.id?{...x,person,name}:x));
  try{
    for(const pg of pkg.pages){
      const r=await fetch('/api/papers',{method:'POST',body:pg.blob,headers:{'content-type':pg.mime,'x-abhilekh-upload':'1','x-abhilekh-sha256':pg.sha256,
        'x-abhilekh-from':w.id,'x-abhilekh-from-clinic':encodeURIComponent(pkg.clinic),
        ...(/^\d{4}-\d{2}-\d{2}$/.test(pkg.date||'')?{'x-abhilekh-from-date':pkg.date}:{}),...(person?{'x-abhilekh-person':person}:{})}});
      if(r.status===409){const j=await r.json().catch(()=>({}));
        if(j.person){wSet(wGet().map(x=>x.id===w.id?{...x,person:j.person,name:j.name||''}:x));KEEP.delete('w:'+w.id+'@'+REC.person);paint()}
        throw new Error(j.error||'Something went wrong.')}
      if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(j.error||'Something went wrong.')}
      const j=await r.json().catch(()=>({}));const kept=(j.papers||[]).find(x=>x.sha256===pg.sha256);
      if(!first&&kept)first={id:kept.id,mime:kept.mime};
    }
    await fetch('/api/handover/'+w.id+'/done',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
    wDrop(w.id);OPEN.delete(w.id);
    if(first)SAVED={person,name:name||'(no name yet)',paper:first,clinic:pkg.clinic||''};
    await load();
  }catch(e){msg.textContent=e.message;btn.disabled=false}
}
async function notMine(w,btn){
  btn.disabled=true;
  try{await fetch('/api/handover/'+w.id+'/done',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})}catch(e){}
  wDrop(w.id);OPEN.delete(w.id);paint();
}
// Home is redrawn often (after every change, and every 10 seconds to pick up a doctor's opens). These cards are kept
// across redraws, so what the patient has ticked, typed or started is not wiped while they are still choosing.
const KEEP=new Map();
const kept=(key,make)=>{if(!KEEP.has(key))KEEP.set(key,make());return KEEP.get(key)};
function card(w){
  const box=el('div',{class:'card waiting'},el('b',{},'Waiting for you'),el('p',{class:'mute',style:'margin:4px 0 8px'},'Opening…'));
  fetchOne(w).then(o=>{
    box.replaceChildren(el('b',{},'Waiting for you'));
    if(o.err){box.append(el('p',{class:'mute',style:'margin:4px 0 8px'},o.err),el('button',{class:'orig',type:'button',onclick:()=>{wDrop(w.id);OPEN.delete(w.id);paint()}},'Hide this'));return}
    const p=o.pkg,dl=el('dl',{class:'wfacts'});
    const row=(k,v)=>{if(v)dl.append(el('dt',{},k),el('dd',{},v))};
    row('From',p.clinic||'a clinic');row('Kind of paper',p.docType);row('Date on the paper',p.date);row('Name at the clinic',p.name);
    box.append(el('p',{class:'mute',style:'margin:4px 0 8px'},'A clinic sent you a paper. It joins your record only if you add it.'),dl);
    const pages=el('div',{class:'wpages'});
    p.pages.forEach((pg,i)=>{const u=URL.createObjectURL(pg.blob);
      pages.append(pg.mime==='application/pdf'?el('a',{class:'orig',href:u,target:'_blank',rel:'noopener'},'Open the PDF'+(p.pages.length>1?' ('+(i+1)+')':'')):el('img',{class:'crop',alt:'The page the clinic sent',src:u}))});
    const b=wGet().find(x=>x.id===w.id)||w,started=!!b.person;
    const who=(started?b.name:personName())||'(no name yet)',msg=el('div',{class:'mute'});
    const add=el('button',{class:'go',type:'button',onclick:e=>accept(w,p,e.target,msg)},started?'Add the rest to '+who:'Add to my papers');
    box.append(pages,el('p',{class:'mute',style:'margin:8px 0 4px'},started
      ?'Adding to the papers of '+who+' was started and stopped. The rest goes there too, even if another person is open now.'
      :'It will be added to the papers of '+who+'. To add it for someone else, switch person first.'),
      add,el('button',{class:'orig',type:'button',onclick:e=>notMine(w,e.target)},'Not mine'),msg);
  });
  return box;
}

// ---- R4.3 QR check-in at the clinic ----
// The desk's QR opens app.abhilekh.org/?c=<id>. The phone asks which clinic it is, the patient picks the papers, and
// confirms with fingerprint, face or PIN. That makes an ordinary 15-minute share named to the clinic, shown under Share,
// where it can be stopped at any time. Nothing is picked for the patient: every box starts empty.
const CKEY='abhCheckin',TEN=10*6e4;
const cGet=()=>{try{const x=JSON.parse(localStorage.getItem(CKEY)||'null');return x&&/^[a-z2-9]{20}$/.test(x.id)&&Date.now()-x.at<TEN?x:null}catch(e){return null}};
const cDrop=()=>{CBOX=null;try{localStorage.removeItem(CKEY)}catch(e){}};
// The check-in card is made once and kept while the check-in lasts. The app redraws the home page every 10 seconds, and
// a new card each time threw away what the patient had ticked and typed (see home(), below).
let CBOX=null; // {id, person, node}: made again for another check-in or when the person in view changes
(()=>{try{const id=new URLSearchParams(location.search).get('c');
  if(id&&/^[a-z2-9]{20}$/.test(id))localStorage.setItem(CKEY,JSON.stringify({id,at:Date.now()}));
  if(id!==null)history.replaceState(null,'',location.pathname+location.hash);
}catch(e){}})();
let CLOOK=null; // {id, clinic, expires} or {id, err}
let CDONE=null; // {clinic, expires}: the share just made, shown on the home page until it ends
async function cLook(c){
  if(CLOOK&&CLOOK.id===c.id)return CLOOK;
  try{const r=await api('/api/checkin/'+c.id);CLOOK={id:c.id,clinic:clean(r.clinic,120),expires:r.expires_at}}
  catch(e){CLOOK={id:c.id,err:e.message||'This check-in has ended. Ask the clinic to show the QR again.'}}
  return CLOOK;
}
function checkinCard(c){
  const box=el('div',{class:'card waiting checkin'},el('b',{},'Check in at the clinic'),el('p',{class:'mute',style:'margin:4px 0 8px'},'Opening…'));
  cLook(c).then(o=>{
    box.replaceChildren(el('b',{},'Check in at '+(o.clinic||'the clinic')));
    if(o.err){box.append(el('p',{class:'mute',style:'margin:4px 0 8px'},o.err),el('button',{class:'orig',type:'button',onclick:()=>{cDrop();CLOOK=null;paint()}},'Hide this'));return}
    box.append(el('p',{class:'mute',style:'margin:4px 0 8px'},'This clinic asked to see your papers. If you share, they see only what you pick here, for 15 minutes, and the name you type. You can stop it any time under Share.'));
    const picks=el('div',{}),boxes=[];
    const opt=(id,label,sub)=>{const cb=el('input',{type:'checkbox',id});boxes.push(cb);picks.append(el('label',{class:'opt',for:id},cb,el('span',{},label,el('br'),el('span',{class:'mute'},...sub))));return cb};
    const docs=(REC.docs||[]).map(d=>[d.id,opt('ck-'+d.id,d.title,[(d.facility||'')+' · ',d.date||el('span',{},'No date on the paper')])]);
    const told=STATED().length?opt('ck-told','Allergies you told Abhilekh',['Shown as told by you, not from a paper']):null;
    const me=hasDet()?opt('ck-me','My details',['Date of birth and sex, shown as told by you']):null;
    if(!boxes.length)picks.append(el('p',{class:'mute'},'You have no checked papers to share yet.'));
    const keep=el('input',{type:'checkbox',id:'ck-keep'});
    const name=el('input',{type:'text',id:'ck-name',maxlength:80,autocomplete:'name',value:REC.label||''});
    const pin=el('input',{type:'password',id:'ck-pin',inputmode:'numeric',autocomplete:'off',maxlength:6,placeholder:'PIN (6 digits)'});
    const msg=el('div',{class:'mute',role:'status'});
    const form=el('div',{}),rev=el('div',{style:'display:none'});
    const look=el('button',{class:'go',type:'button'},'Review what you share');if(!boxes.length)look.disabled=true;
    const go=el('button',{class:'go',type:'button'},'Share with this clinic');
    const back=el('button',{class:'orig',type:'button',style:'display:block;margin:0 0 10px',onclick:()=>{look.before(pinL,pin);rev.style.display='none';form.style.display='';look.focus()}},'Change what I share');
    look.onclick=()=>{
      const pick=docs.filter(([,cb])=>cb.checked).map(([id])=>id),stated=!!(told&&told.checked),details=!!(me&&me.checked);
      if(!pick.length&&!stated&&!details){msg.textContent='Choose what to share.';return}
      msg.textContent='';
      const items=[...pick.map(id=>{const d=REC.docs.find(x=>x.id===id);return d.title+' · '+(d.date||'No date on the paper')}),...(details?['My details']:[]),...(stated?['Allergies you told Abhilekh']:[])];
      rev.replaceChildren(el('b',{},'Check before you share'),shareReview({whose:personName(),items,
        who:(o.clinic||'The clinic')+"'s desk gets a link. Anyone who has that link can open it until it ends.",
        ends:'15 minutes from now, about '+endsAt(15)+'. You can stop it sooner under Share.',keep:keep.checked}),back,pinL,pin,go);
      form.style.display='none';rev.style.display='';box.scrollIntoView({block:'start'});go.focus({preventScroll:true});
    };
    go.onclick=async()=>{
      const pick=docs.filter(([,cb])=>cb.checked).map(([id])=>id),stated=!!(told&&told.checked),details=!!(me&&me.checked);
      if(!pick.length&&!stated&&!details){msg.textContent='Choose what to share.';return}
      go.disabled=true;msg.textContent='';
      try{
        const s=await post('/api/checkin/'+c.id+'/share',{docs:pick,stated,details,name:name.value.trim(),allowClinicSave:keep.checked,...await confirmAuth(pin.value)});
        cDrop();CLOOK=null;CDONE={clinic:o.clinic,expires:s.expires};await load();
      }catch(e){msg.textContent=e.message;go.disabled=false}
    };
    const pinL=el('label',{for:'ck-pin',class:'mute'},'Confirm with fingerprint, face or PIN');
    form.append(el('p',{class:'mute',style:'margin:0 0 6px'},'Nothing is picked until you pick it.'),picks,
      el('div',{class:'mute keephead'},'A separate permission, off unless you turn it on'),
      el('label',{class:'opt',for:'ck-keep'},keep,el('span',{},'Allow the clinic to keep a copy in Aangan',el('br'),el('span',{class:'mute'},'Shared text and results only. A saved copy stays in the clinic record after sharing stops.'))),
      el('label',{for:'ck-name',class:'mute'},'Your name, as the clinic will see it'),name,pinL,pin,look);
    box.append(form,rev,
      el('button',{class:'sec decline',type:'button',style:'width:100%;margin-top:8px',onclick:async e=>{e.target.disabled=true;try{await post('/api/checkin/'+c.id+'/decline',{})}catch(x){}cDrop();CLOOK=null;paint()}},'Decline, share nothing'),msg);
  });
  return box;
}
function home(hc){
  // The check-in card sits just above the home cards, in a box of its own that the 10-second redraw does not empty, so
  // the box the patient is typing in keeps the cursor (and the phone keeps its keyboard up) through a redraw.
  let top=document.getElementById('checkinTop');if(!top){top=el('div',{id:'checkinTop'});hc.before(top)}
  const c=GUEST||!REC.docs?null:cGet();
  if(c){if(!CBOX||CBOX.id!==c.id||CBOX.person!==REC.person)CBOX={id:c.id,person:REC.person,node:checkinCard(c)};if(top.firstChild!==CBOX.node)top.replaceChildren(CBOX.node)}
  else if(top.firstChild)top.replaceChildren();
  if(GUEST||!REC.docs)return;
  const ws=wGet();
  // Waiting cards are kept between redraws, but only for the person whose papers are open: after a switch they are made
  // again, so a card never names the papers of a person who is no longer open. The check-in card is kept the same way.
  const who='@'+REC.person,live=new Set(ws.map(w=>'w:'+w.id+who));
  for(const k of [...KEEP.keys()])if(!live.has(k))KEEP.delete(k); // gone: added, Not mine, ended or another person
  for(const w of ws.slice().reverse())hc.prepend(kept('w:'+w.id+who,()=>card(w)));
  if(CDONE&&Date.now()<Date.parse(CDONE.expires))hc.prepend(el('div',{class:'card waiting checkin'},el('b',{},'Shared with '+(CDONE.clinic||'the clinic')),el('p',{class:'mute',style:'margin:4px 0 8px'},'Until '+fmt(CDONE.expires)+'. You can stop it any time under Share.')));
}

// ---- R4.4 SMART Health Links, for another health app or system ----
// The patient picks papers, a passcode and how long the link lasts. The server makes an International Patient Summary
// and a FHIR R4 copy of only those papers, locks them, and gives the link to this phone once. The key is in the link,
// so the link is kept on this phone only (to show it again while it lasts). Nothing is picked for her.
const LKEY='abhShl';
const lGet=()=>{try{return JSON.parse(localStorage.getItem(LKEY)||'{}')||{}}catch(e){return {}}};
const lSet=o=>{try{localStorage.setItem(LKEY,JSON.stringify(o))}catch(e){}};
const LENGTHS=[['15m','15 minutes'],['1d','1 day'],['7d','7 days'],['30d','30 days']];
let LINKS=null,MAKING=false,JUST=null;
async function lLoad(){try{LINKS=(await api('/api/shl')).links;const keep=lGet(),live=new Set(LINKS.filter(l=>l.state==='live').map(l=>l.id));for(const k of Object.keys(keep))if(!live.has(k))delete keep[k];lSet(keep)}catch(e){LINKS=LINKS||[]}}
function showLink(link,l){
  const qb=el('div',{class:'qr'});qb.innerHTML=qrSvg(link);
  const msg=el('div',{class:'mute',role:'status'});
  const copy=el('button',{class:'sec',type:'button',onclick:async()=>{try{await navigator.clipboard.writeText(link);msg.textContent='Copied.'}catch(e){msg.textContent='Copy did not work on this phone. Show the QR instead.'}}},'Copy the link');
  return el('div',{},qb,el('p',{class:'mute'},'Show this QR to the other app, or send the link. Tell the passcode separately: by voice, not in the same message.'),
    el('p',{class:'mute'},'Works until '+fmt(l.expires)+'.'),copy,msg);
}
function linkCard(l){
  const live=l.state==='live';
  const pill=el('span',{class:'pill '+(live?'live':'dead')},live?'Active':l.state==='revoked'?'Stopped by you':l.state==='locked'?'Stopped after 10 wrong passcodes':'Time ran out');
  const card=el('div',{class:'card'},el('div',{},pill,' ',el('span',{class:'mute'},(live?'until ':'ended ')+fmt(l.state==='revoked'?l.revokedAt:l.expires))));
  card.append(el('div',{class:'t',style:'margin-top:6px'},'SMART Health Link'),el('div',{class:'mute'},[...l.docs.map(id=>(REC.docs.find(d=>d.id===id)||{title:id}).title),...(l.stated?['Allergies you told Abhilekh']:[]),...(l.details?['My details']:[])].join(', ')));
  const link=lGet()[l.id];
  if(live&&link&&JUST!==l.id){const b=el('button',{class:'sec',type:'button',onclick:()=>{b.replaceWith(showLink(link,l))}},'Show the QR again');card.append(b)}
  if(live&&JUST===l.id&&link)card.append(showLink(link,l));
  if(live){
    const err=el('div',{class:'mute',style:'color:#a01212'});let armed=false,t=null;
    const stop=el('button',{class:'danger',type:'button',onclick:async()=>{
      if(!armed){armed=true;stop.textContent='Yes, stop now';clearTimeout(t);t=setTimeout(()=>{armed=false;stop.textContent='Stop this link'},5000);return}
      try{await post('/api/shl/'+l.id+'/stop',{});const k=lGet();delete k[l.id];lSet(k);await lLoad();load()}catch(e){err.textContent=e.message;armed=false;stop.textContent='Stop this link'}}},'Stop this link');
    card.append(el('div',{class:'row'},stop,err));
  }
  card.append(el('div',{class:'mute',style:'margin-top:8px'},'Who opened it, and when:'));
  const ul=el('ul',{class:'log'});l.log.forEach(e=>ul.append(el('li',{},fmt(e.at)+' · '+e.t)));card.append(ul);
  return card;
}
function makeForm(box){
  const f=el('div',{class:'card shl-make'},el('b',{},'Make a link for another health app'));
  const picks=el('div',{}),boxes=[];
  const opt=(id,label,sub)=>{const cb=el('input',{type:'checkbox',id});boxes.push(cb);picks.append(el('label',{class:'opt',for:id},cb,el('span',{},label,el('br'),el('span',{class:'mute'},...sub))));return cb};
  const docs=(REC.docs||[]).map(d=>[d.id,opt('sl-'+d.id,d.title,[(d.facility||'')+' · ',d.date||el('span',{},'No date on the paper')])]);
  const told=STATED().length?opt('sl-told','Allergies you told Abhilekh',['Shown as told by you, not from a paper']):null;
  const me=hasDet()?opt('sl-me','My details',['Date of birth and sex, shown as told by you']):null;
  const len=el('select',{id:'sl-len'},...LENGTHS.map(([v,t])=>el('option',{value:v},t)));
  const pass=el('input',{type:'text',id:'sl-pass',maxlength:32,autocomplete:'off',autocapitalize:'off',spellcheck:'false',placeholder:'At least 6 letters or digits'});
  const pin=el('input',{type:'password',id:'sl-pin',inputmode:'numeric',autocomplete:'off',maxlength:6,placeholder:'PIN (6 digits)'});
  const msg=el('div',{class:'mute',role:'status'});
  const go=el('button',{class:'go',type:'button'},'Make the link');
  const look=el('button',{class:'go',type:'button'},'Review what you share'),form=el('div',{}),rev=el('div',{style:'display:none'});
  const pinL=el('label',{for:'sl-pin',class:'mute'},'Confirm with fingerprint, face or PIN');
  const back=el('button',{class:'sec',type:'button',style:'width:100%;margin-top:8px',onclick:()=>{form.append(pinL,pin,look);rev.style.display='none';form.style.display='';look.focus()}},'Change what I share');
  look.onclick=()=>{
    const pick=docs.filter(([,cb])=>cb.checked).map(([id])=>id),stated=!!(told&&told.checked),details=!!(me&&me.checked);
    if(!pick.length&&!stated){msg.textContent='Choose what to share.';return}
    if(!/^\S{6,32}$/.test(pass.value)){msg.textContent='Choose a passcode of 6 to 32 letters or digits, with no spaces.';return}
    msg.textContent='';
    const items=[...pick.map(id=>{const d=REC.docs.find(x=>x.id===id);return d.title+' · '+(d.date||'No date on the paper')}),...(details?['My details']:[]),...(stated?['Allergies you told Abhilekh']:[])];
    const lenTxt=(LENGTHS.find(([v])=>v===len.value)||[,''])[1];
    rev.replaceChildren(el('b',{},'Check before you share'),shareReview({whose:personName(),items,
      who:'Any app or person that has both the link and the passcode, until it ends.',ends:lenTxt+' from now. You can stop it sooner.',keep:null}),pinL,pin,go,back);
    form.style.display='none';rev.style.display='';f.scrollIntoView({block:'start'});go.focus({preventScroll:true});
  };
  go.onclick=async()=>{
    const pick=docs.filter(([,cb])=>cb.checked).map(([id])=>id),stated=!!(told&&told.checked),details=!!(me&&me.checked);
    if(!pick.length&&!stated){msg.textContent='Choose what to share.';return}
    if(!/^\S{6,32}$/.test(pass.value)){msg.textContent='Choose a passcode of 6 to 32 letters or digits, with no spaces.';return}
    go.disabled=true;msg.textContent='';
    try{
      const r=await post('/api/shl',{docs:pick,stated,details,choice:len.value,passcode:pass.value,...await confirmAuth(pin.value)});
      const k=lGet();k[r.shl.id]=r.link;lSet(k);JUST=r.shl.id;MAKING=false;await lLoad();load();
    }catch(e){msg.textContent=e.message;go.disabled=false}
  };
  f.append(el('p',{class:'mute',style:'margin:4px 0 8px'},'For a hospital or app, in Nepal or abroad, that reads SMART Health Links. It gets only what you pick, as printed on your papers, in the international formats FHIR and Patient Summary. It needs the passcode you choose, and you can stop it any time.'),
    form,rev,el('button',{class:'orig',type:'button',onclick:()=>{MAKING=false;shareTab(box)}},'Not now'),msg);
  form.append(el('p',{class:'mute',style:'margin:0 0 6px'},'Nothing is picked until you pick it.'),
    picks,el('label',{for:'sl-len',class:'mute'},'How long the link lasts'),len,
    el('label',{for:'sl-pass',class:'mute'},'A passcode for the other side to type'),pass,pinL,pin,look);
  if(!boxes.length){look.disabled=true;go.disabled=true;picks.append(el('p',{class:'mute'},'You have no checked papers to share yet.'))}
  return f;
}
// Under Share, after the doctor's shares.
function shareTab(box){
  if(GUEST||!REC.docs)return;
  let sec=document.getElementById('shl');
  if(!sec){sec=el('section',{id:'shl'});box.append(sec)}
  const paint=()=>{
    sec.replaceChildren(el('h3',{},'For another health app'));
    if(MAKING)sec.append(makeForm(box));
    else sec.append(el('button',{class:'sec',type:'button',onclick:()=>{MAKING=true;JUST=null;paint()}},'Make a SMART Health Link'));
    for(const l of LINKS||[])sec.append(linkCard(l));
    sec.append(el('p',{class:'mute'},el('a',{href:'/api/fhir',download:''},'Save my checked papers as FHIR'),' (a file for your own health apps).'));
  };
  if(LINKS)paint();
  lLoad().then(paint); // always fresh: a link may have ended or been opened since
}
// ---- R4.7 Country packs: display only ----
// The server says which pack it uses. The pack picks the languages offered, which calendar comes first for a date of
// birth, and an optional link out to the country's own national health record. It changes nothing that is stored.
let PACK=null;
async function packLoad(){
  try{PACK=await (await fetch('/api/pack',{credentials:'same-origin'})).json()}catch(e){return}
  if(!PACK||!Array.isArray(PACK.languages))return;
  document.querySelectorAll('[data-lang]').forEach(b=>{b.hidden=!PACK.languages.includes(b.getAttribute('data-lang'))});
  if(window.i18n&&!PACK.languages.includes(i18n.lang())&&PACK.languages[0])i18n.set(PACK.languages[0]);
  const cal=document.querySelector('[data-cal]');
  if(cal&&Array.isArray(PACK.calendars)){const box=cal.parentNode,bs=[...box.querySelectorAll('[data-cal]')];
    bs.forEach(b=>{b.hidden=!PACK.calendars.includes(b.dataset.cal)});
    PACK.calendars.slice().reverse().forEach(c=>{const b=bs.find(x=>x.dataset.cal===c);if(b)box.prepend(b)})}
  const line=document.getElementById('packLine');
  if(line)line.textContent='Country pack: '+PACK.name+' · '+PACK.publisher+' · version '+PACK.version;
}
function natCard(hc){
  const n=PACK&&PACK.national_record;if(!n||!/^https:\/\//.test(n.url))return;
  hc.append(el('div',{class:'card natrec'},el('a',{href:n.url,target:'_blank',rel:'noopener noreferrer'},n.label),
    el('p',{class:'mute',style:'margin:4px 0 0'},'This opens another website. Abhilekh sends it nothing.')));
}
packLoad();
const home0=home;
function homeAll(hc){home0(hc);if(!GUEST)natCard(hc)}

window.R4={home:homeAll,open,wGet,cGet,shareTab,lGet,pack:()=>PACK};
})();

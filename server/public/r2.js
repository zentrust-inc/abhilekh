// R2, show and speak (18 Dec 2026): show the doctor full screen, Who looked, one page to print with the QR, the
// emergency card, and the read-aloud buttons. Loaded after patient.js and uses its helpers (el, $, REC, SH, post, load,
// qrSvg, fmt, GUEST, tab, whereFrom, STATED, detLines, bsOrder, F, NOWY).
//
// Rules this file keeps (Never-break):
// - No advice: lines are shown and said exactly as the checked paper prints them; no colours or arrows for good or bad.
// - The patient controls access: Stop is one tap, needs no PIN, and works from the full-screen view.
// - The emergency card opens no record: it has no link and no QR. It shows only what the patient picked.
// - Told by the patient is always labelled as not from a paper.
(function(){
const ne=()=>!!(window.i18n&&window.i18n.lang()==='ne');
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const hhmm=iso=>new Date(iso).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const mins=ms=>Math.max(0,Math.round(ms/60000));
let lock=null;
const wake=async on=>{try{if(on&&navigator.wakeLock&&!lock){lock=await navigator.wakeLock.request('screen')}else if(!on&&lock){await lock.release();lock=null}}catch(e){lock=null}};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&document.querySelector('.fs'))wake(true)});
const closeFs=()=>{const o=document.querySelector('.fs');if(o){clearInterval(+o.dataset.timer);o.remove()}wake(false)};
const fsBox=(label,...kids)=>{closeFs();const o=el('div',{class:'fs',role:'dialog','aria-modal':'true','aria-label':label},...kids);document.body.append(o);wake(true);return o};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeFs()});

// ---- R2.1 Show the doctor: one big QR, the time left, a one-tap Stop ----
function show(id){
  const s=SH.find(x=>x.id===id);if(!s)return;
  const url=location.origin+'/s/'+s.id;
  const qb=el('div',{class:'qr fsqr'});qb.innerHTML=qrSvg(url);
  const left=el('div',{class:'fstime','aria-hidden':'true'}),said=el('div',{class:'mute','aria-live':'polite'});
  const err=el('div',{class:'mute',style:'color:#a01212'});
  const stop=el('button',{class:'go danger fsstop',type:'button',onclick:async()=>{
    stop.disabled=true;err.textContent='';
    try{await post('/api/shares/'+s.id+'/stop',{});await load();ended('revoked')}catch(e){err.textContent=e.message;stop.disabled=false}}},'Stop sharing now');
  const body=el('div',{class:'fsbody'},
    el('div',{class:'fshead'},'Show this to the doctor'),
    el('div',{class:'mute'},s.who||'Doctor (no name given)'),
    qb,left,said,
    el('div',{class:'mute'},'The doctor scans it with their phone camera. They can look; they cannot download.'),
    el('div',{class:'mute'},'A web page cannot stop a screenshot or a photo of the screen.'),
    stop,err,
    el('button',{class:'sec',type:'button',onclick:closeFs},'Close (keeps sharing)'));
  const o=fsBox('Show this to the doctor',body);
  let lastMin=-1;
  const tick=()=>{
    const now=SH.find(x=>x.id===s.id)||s;
    if(now.state!=='live')return ended(now.state);
    const ms=Date.parse(now.expires)-Date.now();
    if(ms<=0)return ended('expired');
    left.textContent=mmss(ms);
    const m=Math.ceil(ms/60000);if(m!==lastMin){lastMin=m;said.textContent=m===1?'1 minute left':m+' minutes left'}
  };
  function ended(state){
    clearInterval(+o.dataset.timer);
    o.replaceChildren(el('div',{class:'fsbody'},
      el('div',{class:'fshead'},'This share has ended.'),
      el('div',{class:'mute','aria-live':'polite'},state==='revoked'?'You stopped it. The link and the QR no longer open anything.':'Time ran out. The link and the QR no longer open anything.'),
      el('button',{class:'go',type:'button',onclick:closeFs},'Close')));
  }
  tick();o.dataset.timer=setInterval(tick,1000);
  stop.focus();
}
// The Show doctor tile: the newest live share full screen, or the Sharing tab to make one.
function tile(){if(GUEST)return tab('share');const s=SH.filter(x=>x.state==='live').sort((a,b)=>Date.parse(b.created)-Date.parse(a.created))[0];if(s)show(s.id);else tab('share')}
// Right after a share is made, it opens full screen, ready to show.
function afterCreate(){const s=SH.filter(x=>x.state==='live').sort((a,b)=>Date.parse(b.created)-Date.parse(a.created))[0];if(s)show(s.id)}
// Buttons on each live share card.
function card(s,c){
  if(s.state!=='live')return;
  c.append(el('div',{class:'row'},
    el('button',{class:'go',type:'button',style:'width:100%;margin-top:0',onclick:()=>show(s.id)},'Show full screen'),
    el('button',{class:'sec',type:'button',style:'width:100%',onclick:()=>printShare(s.id)},'Print one page')));
}

// ---- R2.6 Who looked: each open, when, for about how long, and where ----
function whoLooked(box){
  const rows=[];
  for(const s of SH)for(const o of s.opens||[])rows.push({s,o});
  const stopped=SH.filter(s=>s.state==='revoked'&&s.revokedAt);
  if(!rows.length&&!stopped.length)return;
  rows.sort((a,b)=>Date.parse(b.o.at)-Date.parse(a.o.at));
  const c=el('div',{class:'card'},el('h2',{},'Who looked'),el('div',{class:'mute'},'Each time a doctor opened one of your shares.'));
  if(!rows.length)c.append(el('div',{class:'mute',style:'margin-top:6px'},'No one has opened your shares yet.'));
  const ul=el('ul',{class:'log'});
  for(const {s,o} of rows.slice(0,30)){
    const m=mins(Date.parse(o.last||o.at)-Date.parse(o.at));
    const long=m<1?'Open for less than a minute':m===1?'Open for about 1 minute':'Open for about '+m+' minutes';
    ul.append(el('li',{},fmt(o.at)+' · '+(o.where==='aangan'?'In a clinic\u2019s Aangan':'On a doctor\u2019s phone')+' · '+long+' · '+(s.who||'Doctor (no name given)')));
  }
  if(rows.length)c.append(ul);
  for(const s of stopped){const early=mins(Date.parse(s.expires)-Date.parse(s.revokedAt));
    if(early>=1)c.append(el('div',{class:'mute'},(s.who||'Doctor (no name given)')+' · '+(early===1?'You stopped it 1 minute early':'You stopped it '+early+' minutes early')))}
  box.prepend(c);
}

// ---- R2.4 One page to print: the shared lines, newest paper first, with the QR ----
function printShare(id){
  const s=SH.find(x=>x.id===id);if(!s)return;
  const url=location.origin+'/s/'+s.id,d=$('printDoc');d.replaceChildren();if(d.parentNode!==document.body)document.body.append(d);
  const close=()=>{d.style.display='none';document.body.classList.remove('printing','onepage');d.replaceChildren()};
  d.append(el('div',{class:'ptools'},el('button',{class:'go',type:'button',onclick:()=>print()},'Save as PDF or print'),el('button',{class:'orig',type:'button',onclick:close},'Close')));
  d.append(el('h1',{},'Papers shared with the doctor'),el('p',{class:'pname'},REC.label||''),
    el('p',{class:'mute'},'This page shows what each paper says. It gives no advice. The photo of each paper is the record.'));
  if(s.details&&REC.details&&(REC.details.dob||REC.details.sex))d.append(el('h2',{},'My details'),el('p',{class:'mute'},'Told by the patient · not from a paper'),...detLines(REC.details).map(t=>el('div',{},t)));
  if(s.stated&&STATED().length){d.append(el('h2',{},'Allergies'),el('p',{class:'mute'},'Told by the patient · not from a paper'));
    for(const a of STATED())d.append(el('div',{},a.substance+(a.reaction?' · '+a.reaction:'')))}
  const docs=s.docs.map(x=>REC.docs.find(dd=>dd.id===x)).filter(Boolean);
  const items=F.byPaperDate(F.itemsOf(docs),NOWY,bsOrder());
  if(items.length){
    const tb=el('table',{class:'ptable'},el('tr',{},...['Date on the paper','Test or medicine','As printed','Printed range','Printed flag'].map(h=>el('th',{},h))));
    for(const it of items){const date=it.doc.date||'Not written on the paper';
      if(it.type==='result')tb.append(el('tr',{},...[date,it.name,[it.value,it.unit].filter(Boolean).join(' '),it.range,it.flag].map(v=>el('td',{},v||''))));
      else tb.append(el('tr',{},...[date,it.name,[it.dose,it.duration].filter(Boolean).join(' · '),'',''].map(v=>el('td',{},v||''))))}
    d.append(el('h2',{},'From the checked papers'),tb);
  }
  const qb=el('div',{class:'qr pqr'});qb.innerHTML=qrSvg(url);
  d.append(el('div',{class:'pshare'},qb,el('div',{},
    el('b',{},'To see the papers and the original photos, scan this with a phone.'),
    el('div',{},'Works until '+hhmm(s.expires)+'. After that it shows: This share has ended.'),
    el('div',{class:'mute'},'The patient can stop it at any time.'))));
  document.body.classList.add('printing','onepage');d.style.display='';scrollTo(0,0);
}

// ---- R2.5 Emergency card: what the patient picks, no link and no QR ----
const E=()=>REC.emergency||null;
const lineOf=(ref,kind)=>{if(!ref)return null;const d=REC.docs.find(x=>x.id===ref.doc);const l=d&&(kind==='r'?d.results:d.medicines||[])[ref.i];return l?{d,l}:null};
function home(hc){
  if(GUEST||!REC.docs)return;
  const e=E();
  hc.append(el('button',{class:'card',type:'button',style:'width:100%;text-align:left;font-weight:400;color:var(--ink)',onclick:()=>e?view():edit()},
    el('b',{},e?'Emergency card':'Make an emergency card'),
    el('div',{class:'mute'},e?'Tap to show it':'Blood group, allergies, medicines and who to call')));
}
function cardLines(){
  const e=E();if(!e)return null;
  const out={name:e.name&&REC.label?REC.label:'',blood:lineOf(e.blood,'r'),allergies:e.allergies?STATED():[],meds:(e.medicines||[]).map(m=>lineOf(m,'m')).filter(Boolean),contact:e.contact||{}};
  return out;
}
function cardBody(){
  const c=cardLines(),b=el('div',{class:'ecard'});
  b.append(el('div',{class:'ehead'},'Emergency card'));
  if(c.name)b.append(el('div',{class:'ename'},c.name));
  if(c.blood)b.append(el('div',{class:'erow'},el('div',{class:'mute'},'Blood group, as printed on a paper dated '+(c.blood.d.date||'(no date on the paper)')),el('div',{class:'ebig'},c.blood.l.test+': '+c.blood.l.value)));
  if(c.allergies.length){b.append(el('div',{class:'erow'},el('div',{class:'mute'},'Allergies · told by the patient, not from a paper'),...c.allergies.map(a=>el('div',{class:'ebig'},a.substance+(a.reaction?' · '+a.reaction:'')))))}
  if(c.meds.length)b.append(el('div',{class:'erow'},el('div',{class:'mute'},'Medicines, as written on the papers'),...c.meds.map(({d,l})=>el('div',{},el('b',{},l.as_written),el('span',{class:'mute'},' · '+[l.dose,d.date||'No date on the paper'].filter(Boolean).join(' · '))))));
  if(c.contact.name||c.contact.phone)b.append(el('div',{class:'erow'},el('div',{class:'mute'},'Who to call'),el('div',{class:'ebig'},c.contact.name||''),c.contact.phone?el('a',{href:'tel:'+c.contact.phone.replace(/[^0-9+]/g,''),class:'ephone'},c.contact.phone):''));
  b.append(el('div',{class:'mute',style:'margin-top:10px'},'Made by the patient in Abhilekh. Copied exactly as the checked papers print it. No advice.'));
  return b;
}
function view(){
  if(!E())return edit();
  fsBox('Emergency card',el('div',{class:'fsbody'},cardBody(),
    el('div',{class:'row'},el('button',{class:'sec',type:'button',onclick:printCard},'Print'),el('button',{class:'sec',type:'button',onclick:edit},'Change')),
    window.R3?el('button',{class:'sec',type:'button',onclick:()=>R3.lockPicture()},'Picture for the lock screen'):'',
    el('button',{class:'go',type:'button',onclick:closeFs},'Close')));
}
function printCard(){
  closeFs();const d=$('printDoc');d.replaceChildren();if(d.parentNode!==document.body)document.body.append(d);
  const close=()=>{d.style.display='none';document.body.classList.remove('printing','onepage');d.replaceChildren()};
  d.append(el('div',{class:'ptools'},el('button',{class:'go',type:'button',onclick:()=>print()},'Save as PDF or print'),el('button',{class:'orig',type:'button',onclick:close},'Close')),cardBody());
  document.body.classList.add('printing','onepage');d.style.display='';scrollTo(0,0);
}
function edit(){
  const e=E()||{},bloods=[],meds=[];
  REC.docs.forEach(d=>{(d.results||[]).forEach((r,i)=>{if(F.isBloodGroup(r.test))bloods.push({d,r,i})});(d.medicines||[]).forEach((m,i)=>meds.push({d,m,i}))});
  const same=(a,b)=>a&&b&&a.doc===b.doc&&a.i===b.i;
  const nameBox=el('input',{type:'checkbox',id:'eName'});nameBox.checked=!!e.name;
  const allBox=el('input',{type:'checkbox',id:'eAll'});allBox.checked=!!e.allergies;
  const cName=el('input',{type:'text',id:'eCName',maxlength:'40',autocomplete:'off','aria-label':'Name of the person to call'});cName.value=(e.contact&&e.contact.name)||'';
  const cPhone=el('input',{type:'tel',id:'eCPhone',maxlength:'20',autocomplete:'off','aria-label':'Their phone number'});cPhone.value=(e.contact&&e.contact.phone)||'';
  const err=el('div',{class:'mute',style:'color:#a01212'});
  const body=el('div',{class:'fsbody fsform'},el('div',{class:'fshead'},'Emergency card'),
    el('div',{class:'mute'},'Pick what it shows. It has no link and no QR, so it opens nothing else. It shows inside Abhilekh after you sign in.'));
  if(REC.label)body.append(el('label',{class:'chk'},nameBox,' Show the name: '+REC.label));
  body.append(el('h2',{},'Blood group'));
  if(!bloods.length)body.append(el('div',{class:'mute'},'No blood group on your checked papers yet. When a checked paper shows it, you can add it here.'));
  else{const none=el('input',{type:'radio',name:'eBlood',value:''});none.checked=!e.blood;body.append(el('label',{class:'chk'},none,' Don\u2019t show a blood group'));
    bloods.forEach(({d,r,i},n)=>{const x=el('input',{type:'radio',name:'eBlood',value:String(n)});x.checked=same(e.blood,{doc:d.id,i});body.append(el('label',{class:'chk'},x,' '+r.test+': '+r.value+' · '+whereFrom(d)))})}
  body.append(el('h2',{},'Allergies'));
  if(!STATED().length)body.append(el('div',{class:'mute'},'None added. You can add allergies on the Home page.'));
  else body.append(el('label',{class:'chk'},allBox,' Show the allergies you told Abhilekh: '+STATED().map(a=>a.substance).join(', ')),el('div',{class:'mute'},'Shown as told by you, not from a paper.'));
  body.append(el('h2',{},'Medicines'));
  if(!meds.length)body.append(el('div',{class:'mute'},'No medicines on your checked papers yet.'));
  const medBoxes=meds.map(({d,m,i})=>{const x=el('input',{type:'checkbox'});x.checked=(e.medicines||[]).some(y=>same(y,{doc:d.id,i}));body.append(el('label',{class:'chk'},x,' '+m.as_written+' · '+whereFrom(d)));return x});
  body.append(el('h2',{},'Who to call'),el('label',{},'Name',cName),el('label',{},'Phone number',cPhone),err);
  const save=el('button',{class:'go',type:'button',onclick:async()=>{
    err.textContent='';const pick=document.querySelector('input[name=eBlood]:checked');
    const b=pick&&pick.value!==''?bloods[+pick.value]:null;
    const chosen=meds.filter((_,n)=>medBoxes[n].checked).map(({d,i})=>({doc:d.id,i}));
    if(chosen.length>20){err.textContent='Choose up to 20 medicines.';return}
    save.disabled=true;
    try{REC=await post('/api/emergency',{name:nameBox.checked,blood:b?{doc:b.d.id,i:b.i}:null,allergies:allBox.checked,medicines:chosen,contact:{name:cName.value,phone:cPhone.value}});paint();view()}
    catch(x){err.textContent=x.message;save.disabled=false}}},'Save the card');
  body.append(save);
  if(E())body.append(el('button',{class:'danger',type:'button',onclick:async()=>{try{REC=await post('/api/emergency',{clear:true});paint();closeFs()}catch(x){err.textContent=x.message}}},'Remove the card'));
  body.append(el('button',{class:'sec',type:'button',onclick:closeFs},'Close'));
  fsBox('Emergency card',body);
}

// ---- R2.2 Read aloud: a speaker button on each line, in the phone's own voice ----
// The phone speaks the words itself (speechSynthesis). Nothing is sent anywhere and no other voice is used. If the phone
// has no voice at all, no button is shown. If it has no Nepali voice, the page says so once, and the phone reads as it can.
const S=window.abkSpeak;
const SYN=()=>typeof speechSynthesis!=='undefined'&&typeof SpeechSynthesisUtterance!=='undefined'?speechSynthesis:null;
const voices=()=>{const s=SYN();try{return s?s.getVoices():[]}catch(e){return []}};
const voiceFor=lang=>{const vs=voices(),k=lang==='ne'?['ne']:['en'];return vs.find(v=>k.some(x=>String(v.lang||'').toLowerCase().startsWith(x)))||null};
function sayNote(t){let out=$('sayOut');if(!out){out=el('div',{id:'sayOut',class:'sayout',role:'status','aria-live':'polite'});document.body.append(out)}
  out.textContent=t;out.style.display='';clearTimeout(+out.dataset.t);out.dataset.t=setTimeout(()=>{out.style.display='none'},8000)}
let toldNoNe=false;
function speak(words){
  const s=SYN();if(!REC.voice||!s)return;
  const lang=ne()?'ne':'en',u=new SpeechSynthesisUtterance(words),v=voiceFor(lang);
  u.lang=lang==='ne'?'ne-NP':'en-IN';if(v)u.voice=v;u.rate=0.9;
  if(lang==='ne'&&!v&&voices().length&&!toldNoNe){toldNoNe=true;sayNote('This phone has no Nepali voice. It reads as best it can. A Nepali voice can be added in the phone’s settings.')}
  try{s.cancel();s.speak(u);document.dispatchEvent(new Event('abhSpoke'))}catch(e){}
}
function sayBtn(row,fn){if(!REC.voice||!S||!SYN())return;row.append(el('button',{class:'say',type:'button','aria-label':'Read this line aloud',onclick:()=>speak(fn(ne()?'ne':'en'))},'\u{1F50A}',el('span',{},' Read aloud')))}
const sayResult=(row,r)=>sayBtn(row,l=>S.resultWords(r,l));
const sayMed=(row,m)=>sayBtn(row,l=>S.medicineWords(m,l));
// Long press on a big button reads its words in the phone's voice.
document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('[data-say]');if(!t||!REC.voice||!SYN())return;
  const h=setTimeout(()=>speak(t.innerText.replace(/\s+/g,' ').trim()),650);const up=()=>{clearTimeout(h);removeEventListener('pointerup',up);removeEventListener('pointercancel',up)};addEventListener('pointerup',up);addEventListener('pointercancel',up)});

window.R2={show,tile,afterCreate,card,whoLooked,printShare,home,view,edit,cardLines,speak,sayResult,sayMed,closeFs};
})();

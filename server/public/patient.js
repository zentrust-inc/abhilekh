const $=id=>document.getElementById(id);
const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[n,v]of Object.entries(a))n.startsWith('on')?e.addEventListener(n.slice(2),v):e.setAttribute(n,v);k.forEach(x=>e.append(x));return e};
let SAVED=null; // the paper just added from a clinic: {person, name, paper:{id,mime}, clinic}, shown on Home until put away
const fmt=iso=>new Date(iso).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const api=async(p,o)=>{const r=await fetch(p,o);const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||'Something went wrong.');e.status=r.status;e.body=j;throw e}return j};
const post=(p,b)=>api(p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b||{})});
let REC={docs:[]},SH=[],SHARE_PERSON=null;
const qrSvg=url=>{const q=qrcode(0,'M');q.addData(url);q.make();return q.createSvgTag({cellSize:4,margin:2,scalable:true})};
const LABEL={15:'15 minutes',1:'1 minute (test only)'};
function render(){
  $('shHead').style.display=SH.length?'':'none';
  const box=$('shares');box.replaceChildren();
  for(const s of SH){
    const live=s.state==='live',url=location.origin+'/s/'+s.id;
    const card=el('div',{class:'card'+(live?'':' off')});
    card.append(el('div',{},el('span',{class:'pill '+(live?'live':'dead')},live?'Active':(s.state==='revoked'?'Stopped by you':'Time ran out')),' ',el('span',{class:'mute'},(live?'until ':'ended ')+fmt(s.state==='revoked'?s.revokedAt:s.expires))));
    card.append(el('div',{class:'t',style:'margin-top:6px'},s.who||'Doctor (no name given)'),el('div',{class:'mute'},[...s.docs.map(id=>(REC.docs.find(d=>d.id===id)||{title:id}).title),...(s.stated?['Allergies you told Abhilekh']:[])].join(', ')));
    if(s.allowClinicSave)card.append(el('div',{class:'mute'},'You allowed the clinic to keep a copy in Aangan.'));
    if(live){const qb=el('div',{class:'qr'});qb.innerHTML=qrSvg(url);card.append(qb,el('div',{class:'url'},url));}
    const row=el('div',{class:'row'});
    if(live){const ne=window.i18n&&window.i18n.lang()==='ne';
      const msg=ne?'अभिलेख: मेरा चिकित्सा कागजातहरू तपाईंसँग साझा गरिएको छ। यो लिङ्क खोल्नुहोस्: '+url+' (यो '+fmt(s.expires)+' सम्म चल्छ, र म जुनसुकै बेला रोक्न सक्छु)।':'Abhilekh: my medical papers, shared with you. Open this link: '+url+' (it works until '+fmt(s.expires)+', and I can stop it any time).';
      row.append(el('a',{href:'https://wa.me/?text='+encodeURIComponent(msg),target:'_blank',rel:'noopener',style:'width:100%'},el('button',{class:'go',style:'width:100%;margin-top:0'},'Send by WhatsApp')),
        el('a',{href:url,target:'_blank',rel:'noopener'},el('button',{class:'sec',style:'width:100%'},'Open the link')));
      const err=el('div',{class:'mute',style:'color:#a01212;width:100%'});
      let armed=false,t=null;
      const stop=el('button',{class:'danger',onclick:async()=>{
        if(!armed){armed=true;stop.textContent='Yes, stop now';clearTimeout(t);t=setTimeout(()=>{armed=false;stop.textContent='Stop sharing'},5000);return}
        try{await post('/api/shares/'+s.id+'/stop',{});await load()}catch(e){err.textContent=e.message;armed=false;stop.textContent='Stop sharing'}}},'Stop sharing');
      row.append(stop,err)}
    card.append(row,el('div',{class:'mute',style:'margin-top:8px'},'Who looked, and when:'));
    const ul=el('ul',{class:'log'});s.log.forEach(e=>ul.append(el('li',{},fmt(e.at)+' · '+e.t)));card.append(ul);
    if(window.R2)R2.card(s,card);
    box.append(card);
  }
  if(window.R2)R2.whoLooked(box);
  if(window.R4)R4.shareTab(box);
}
async function load(){try{SH=(await api('/api/shares')).shares;if(REC.docs){REC=await api('/api/record');paintForm()}render();if(REC.docs)paint()}catch(e){if(e.status===401)return showAuth();throw e}}
window.addEventListener('langchange',()=>{if(SH&&document.getElementById('shares'))render()});
let PHONE='',TICKET='';
const show=(...ids)=>{['stepWelcome','stepPhone','stepCode','stepPin'].forEach(i=>$(i).style.display=ids.includes(i)?'':'none');const t=document.querySelector('.tryfirst');if(t)t.style.display=ids.includes('stepPhone')||ids.includes('stepWelcome')?'':'none'};
function showDown(){$('app').style.display='none';$('auth').style.display='none';$('start').style.display='none';$('down').style.display='';if(window.R3)R3.down()}
// Start page (16 Dec 2026): what a signed-out visitor sees first, in Aangan's style. Sign in opens the same sign-in steps as before.
function showStart(){
  leaveGuest();$('startErr').textContent='';
  for(const i of ['auth','app','down'])$(i).style.display='none';
  $('start').style.display='';
}
$('startSignIn').onclick=()=>{OTHER=false;showAuth()};
$('startClinic').onclick=()=>{const p=$('doorClinic'),o=p.style.display==='none';p.style.display=o?'':'none';$('startClinic').setAttribute('aria-expanded',o);if(o)p.scrollIntoView({block:'nearest'})}; // R4.6: directs only, opens no record
$('startTry').onclick=async()=>{$('startErr').textContent='';try{await startGuest(true)}catch(e){$('startErr').textContent=e.message}};
$('authBack').onclick=()=>{authErr();showStart()};
$('downRetry').onclick=()=>enter();
let OTHER=false;
async function showAuth(){
  leaveGuest();
  $('down').style.display='none';$('app').style.display='none';$('start').style.display='none';$('auth').style.display='';show('stepPhone');head(true);
  if(OTHER)return;
  try{const h=await api('/api/auth/hello');
    if(h.known&&$('stepPhone').style.display!=='none'){ // a returning browser: greet it, do not show the new-user form
      $('welcomeWho').textContent=h.label;
      const can=PK_ON&&PK_OK,pk=can&&h.passkeys>0; // both ways in are always shown when this phone can do fingerprint or face
      $('welcomePasskey').style.display=can?'':'none';$('welcomePasskey').disabled=!pk;
      $('welcomeNote').style.display=can&&!pk?'':'none';$('welcomeNote').textContent='Not turned on yet. Sign in with your PIN, then turn it on from the home screen.';
      $('welcomeOr').style.display=can?'':'none';$('welcomePinLbl').textContent='Your PIN (6 digits)';
      show('stepWelcome');head(false);if(!pk)$('welcomePin').focus()}}catch(e){}
}
const head=on=>{$('authHead').style.display=$('authSub').style.display=on?'':'none'};
$('welcomeOther').onclick=()=>{OTHER=true;authErr();show('stepPhone');head(true)};
$('welcomeBtn').onclick=async()=>{authErr();try{await post('/api/auth/login',{pin:$('welcomePin').value});$('welcomePin').value='';await enter()}catch(e){if(e.body&&e.body.needCode){OTHER=true;show('stepPhone');head(true)}authErr(e)}};
const authErr=e=>{$('authErr').textContent=e?e.message:''};
$('loginBtn').onclick=async()=>{authErr();try{await post('/api/auth/login',{id:$('phone').value,pin:$('loginPin').value});$('loginPin').value='';await enter()}catch(e){authErr(e)}};
$('codeBtn').onclick=async()=>{authErr();PHONE=$('phone').value;try{const r=await post('/api/auth/code',{id:PHONE});$('testCode').textContent=r.testCode?'Test mode, nothing sent. Code: '+r.testCode:'';show('stepCode');$('code').focus()}catch(e){authErr(e)}};
$('verifyBtn').onclick=async()=>{authErr();try{const r=await post('/api/auth/verify',{id:PHONE,code:$('code').value});TICKET=r.ticket;$('code').value='';
  $('pinIntro').textContent=r.isNew?'Welcome. Choose a 6-digit PIN. You will use it on this device instead of a code.':'Set a new PIN. Other devices are signed out, and new shares wait 24 hours. You can still stop shares at once.';show('stepPin');$('pin1').focus()}catch(e){authErr(e)}};
$('pinBtn').onclick=async()=>{authErr();if($('pin1').value!==$('pin2').value)return authErr(new Error('The two PINs are not the same.'));
  try{await post('/api/auth/pin',{ticket:TICKET,pin:$('pin1').value});$('pin1').value=$('pin2').value='';await enter()}catch(e){authErr(e)}};
$('logoutBtn').onclick=async()=>{await post('/api/auth/logout');OTHER=false;showStart()};
// Fingerprint or face (passkeys). The phone's own unlock does the check; Abhilekh never sees a fingerprint or a face.
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const PK_OK=!!(window.PublicKeyCredential&&navigator.credentials&&window.AuthenticatorAttestationResponse&&'getPublicKey' in AuthenticatorAttestationResponse.prototype);
let PK_ON=false,ME=null;
// This device remembers that fingerprint or face is already on for it (the server only knows the account has some). Light use of browser storage.
const pkHere=()=>{try{return localStorage.getItem('abhPk')==='1'}catch(e){return false}};
const pkMark=on=>{try{on?localStorage.setItem('abhPk','1'):localStorage.removeItem('abhPk')}catch(e){}};
// Proof for creating or stopping a share: the PIN if typed, otherwise fingerprint or face on a phone set up for this account.
async function confirmAuth(pin){
  if(pin)return{pin};
  if(!(PK_ON&&PK_OK&&ME&&ME.passkeys>0))throw new Error('Enter your PIN.');
  try{
    const o=await post('/api/auth/passkey/begin',{purpose:'confirm'});
    const c=await navigator.credentials.get({publicKey:{challenge:unb64u(o.challenge),rpId:o.rpId,allowCredentials:o.allow.map(id=>({type:'public-key',id:unb64u(id)})),userVerification:'required',timeout:60000}});
    const r=c.response;
    return{passkey:{challenge:o.challenge,id:c.id,clientDataJSON:b64u(r.clientDataJSON),authenticatorData:b64u(r.authenticatorData),signature:b64u(r.signature)}};
  }catch(e){throw e.name==='NotAllowedError'?new Error('Cancelled. Type your PIN instead.'):e}
}
const pkErr=e=>{$('pkErr').textContent=e?(e.name==='NotAllowedError'?'Cancelled. Nothing was changed.':e.message):''};
let PINMODE=false;
function shareMode(){ // fingerprint or face is the normal way to confirm a share; the PIN is the backup
  const pk=!!(ME&&ME.passkeys>0&&PK_ON&&PK_OK);
  $('sharePinBox').style.display=(!pk||PINMODE)?'':'none';
  $('usePinInstead').style.display=(pk&&!PINMODE)?'':'none';
  $('create').textContent=pk&&!PINMODE?'Create share link (fingerprint or face)':'Create share link';
}
$('usePinInstead').onclick=()=>{PINMODE=true;shareMode();$('sharePin').focus()};
function pkShow(me){
  ME=me;
  $('pkNudge').style.display=(PK_ON&&PK_OK&&!(me.passkeys>0))?'':'none';
  shareMode();
  const n=me.passkeys||0;
  if(!n)pkMark(false); // turned off elsewhere: this device forgets too
  $('rowPk').style.display=PK_ON&&PK_OK?'':'none';
  if(!PK_ON||!PK_OK)return;
  const here=pkHere();
  $('pkText').textContent=here?'On for this device'+(n>1?' and '+(n-1)+' more':'')+'. One touch signs you in, and a touch confirms creating a share; your PIN still works.'
    :n?'On for '+n+' device'+(n>1?'s':'')+', not yet for this one. Add it to sign in with one touch here too.'
    :'Off. Turn it on to sign in with one touch instead of typing a PIN. Your device does the check; Abhilekh never sees a fingerprint or a face.';
  $('pkAdd').style.display=here?'none':'';$('pkOn').textContent=n?'Add this device':'Turn on for this device';$('pkOff').style.display=n?'':'none';
}
$('passkeyBtn').onclick=async()=>{authErr();try{
  const o=await post('/api/auth/passkey/begin',{purpose:'login'});
  const c=await navigator.credentials.get({publicKey:{challenge:unb64u(o.challenge),rpId:o.rpId,userVerification:'required',timeout:60000}});
  const r=c.response;
  await post('/api/auth/passkey/login',{challenge:o.challenge,id:c.id,clientDataJSON:b64u(r.clientDataJSON),authenticatorData:b64u(r.authenticatorData),signature:b64u(r.signature)});
  pkMark(true);
  await enter()}catch(e){authErr(e.name==='NotAllowedError'?new Error('Cancelled. Use your PIN or a code.'):e)}};
$('welcomePasskey').onclick=$('passkeyBtn').onclick;
$('pkOn').onclick=async()=>{pkErr();try{
  const o=await post('/api/auth/passkey/begin',{purpose:'register',pin:$('pkPin').value});
  const c=await navigator.credentials.create({publicKey:{rp:{id:o.rpId,name:'Abhilekh'},user:{id:unb64u(o.user.id),name:o.user.name,displayName:o.user.name},challenge:unb64u(o.challenge),pubKeyCredParams:o.algs.map(alg=>({type:'public-key',alg})),authenticatorSelection:{residentKey:'required',userVerification:'required'},excludeCredentials:o.exclude.map(id=>({type:'public-key',id:unb64u(id)})),attestation:'none',timeout:60000}});
  const r=c.response;
  const me=await post('/api/auth/passkey/register',{challenge:o.challenge,id:c.id,clientDataJSON:b64u(r.clientDataJSON),authenticatorData:b64u(r.getAuthenticatorData()),publicKey:b64u(r.getPublicKey()),publicKeyAlgorithm:r.getPublicKeyAlgorithm()});
  $('pkPin').value='';pkMark(true);pkShow(me)}catch(e){pkErr(e)}};
$('pkOff').onclick=async()=>{pkErr();try{const me=await post('/api/auth/passkey/remove');pkMark(false);pkShow(me)}catch(e){pkErr(e)}};
let started=false;
async function enter(){
  let me;try{me=await api('/api/me')}catch(e){return e.status===401?showStart():showDown()}
  leaveGuest();$('down').style.display='none';closeMenu();tab('home');
  $('auth').style.display='none';$('start').style.display='none';$('app').style.display='';$('who-am-i').textContent='Signed in: '+(me.label||me.phone);pkShow(me);
  $('paused').style.display=me.sharesPausedUntil?'':'none';
  if(me.sharesPausedUntil)$('paused').textContent='Your PIN was reset with a new code, so new shares are paused until '+fmt(me.sharesPausedUntil)+'. You can still stop shares.';
  if(!started){started=true;await setup()}else await load();
}
// ---- Try it first (6 Dec 2026): a read-only SAMPLE record, no account. Invented papers only; nothing is saved. ----
// Anything that would add, save or share (marked data-acct) asks to sign in instead.
let GUEST=false;
async function startGuest(fromStart){
  authErr();
  try{REC=await api('/api/sample')}catch(e){if(fromStart===true)throw e;return authErr(e)}
  GUEST=true;SH=[];
  $('auth').style.display='none';$('start').style.display='none';$('down').style.display='none';$('app').style.display='';
  $('guestBar').style.display='';$('guestNeed').style.display='none';$('paused').style.display='none';
  closeMenu();tab('home');paint();
}
function leaveGuest(){if(!GUEST)return;GUEST=false;REC={docs:[]};$('guestBar').style.display='none';$('guestNeed').style.display='none'}
$('tryFirst').onclick=startGuest;
$('guestOut').onclick=()=>{OTHER=false;showAuth()};
$('guestNeedIn').onclick=$('guestOut').onclick;
$('guestNeedStay').onclick=()=>{$('guestNeed').style.display='none'};
document.addEventListener('click',e=>{
  if(!GUEST||!e.target.closest('[data-acct]'))return;
  e.preventDefault();e.stopImmediatePropagation();
  $('guestNeed').style.display='';$('guestNeed').scrollIntoView({block:'center',behavior:'smooth'});
},true);
// Enlarged photo inside the app (26 Nov 2026): the tab bar stays at the bottom; nothing opens outside Abhilekh.
function viewPhoto(id){
  closePhoto();
  const big=el('img',{class:'big',alt:'The original photo, as taken',src:'/api/papers/'+id+'/original'});
  const box=el('div',{class:'viewer',id:'viewer',role:'dialog','aria-label':'The original photo, as taken'},
    el('button',{class:'orig',type:'button',onclick:closePhoto},'\u2039 ',el('span',{},'Back')),
    el('div',{class:'mute'},'The original photo, as taken. Tap it to zoom in or out.'),
    el('div',{class:'pane'},big));
  big.onclick=()=>box.classList.toggle('zoom');
  document.body.append(box);
}
// ---- UI brief (20 Dec 2026): whose record is open, and one "check before you share" list for every kind of share ----
function personName(){const p=(REC&&REC.people||[]).find(x=>x.id===REC.person);return (p&&p.name)||(REC&&REC.label?REC.label.replace(/^papers of\s+/i,''):'')}
function endsAt(minutes){const t=new Date(Date.now()+minutes*6e4);return t.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
// whose: the person whose papers these are; items: exactly what is picked; who: who can open it; ends: when access ends;
// keep: whether the clinic may keep a copy (a separate permission, off unless turned on), or null where it does not apply
const SCREENSHOT='A web page cannot stop a screenshot or a photo of the screen.'; // R0.8, said before she shares
function shareReview({whose,items,who,ends,keep}){
  const dl=el('dl',{class:'wfacts review-facts'});
  const row=(k,...v)=>dl.append(el('dt',{},k),el('dd',{},...v));
  row('Whose papers',whose||'My papers');
  row('What you share',el('ul',{class:'picked'},...items.map(t=>el('li',{},t))));
  row('Who can open it',who,el('div',{class:'mute'},SCREENSHOT));
  row('When it ends',ends);
  if(keep!==null&&keep!==undefined)row('Clinic may keep a copy',keep?'Yes, you allowed it':'No, not allowed');
  return dl;
}
window.shareReview=shareReview;window.personName=personName;window.endsAt=endsAt;
function closePhoto(){const v=document.getElementById('viewer');if(v)v.remove()}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closePhoto()});
function tab(name){
  closePhoto();
  for(const t of ['home','papers','share','check'])$('tab-'+t).style.display=t===name?'':'none';
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===name));
  scrollTo(0,0);
}
document.querySelectorAll('#nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
$('tileShow').onclick=()=>{document.dispatchEvent(new Event('abhDoctor'));window.R2?R2.tile():tab('share')};
const VIEWS={list:['vList','Menu'],pk:['vPk','Fingerprint or face'],pin:['vPin','Change PIN'],help:['vHelp','Help'],me:['vMe','My details'],dl:['vDl','Download my record'],del:['vDel','Delete my account']};
function openMenu(v){$('ov').style.display='';for(const k in VIEWS)$(VIEWS[k][0]).style.display=k===v?'':'none';$('sheetTitle').textContent=VIEWS[v][1];$('acctBtn').setAttribute('aria-expanded',true);pkErr();$('pinMsg').textContent='';if(v==='pk'&&$('pkAdd').style.display!=='none')$('pkPin').focus()}
function closeMenu(){$('ov').style.display='none';$('acctBtn').setAttribute('aria-expanded',false)}
$('acctBtn').onclick=()=>openMenu('list');
$('sheetClose').onclick=closeMenu;
$('ov').onclick=e=>{if(e.target===$('ov'))closeMenu()};
document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>openMenu('list'));
$('rowPk').onclick=()=>openMenu('pk');$('rowPin').onclick=()=>openMenu('pin');
// ---- Help (26 Nov 2026): questions and answers, photo tips, contact; the words live in help.js ----
function renderHelp(){
  const H=window.HELP||{faq:[],tips:[]},b=$('helpBody');b.replaceChildren();
  b.append(el('h2',{},'Questions and answers'));
  for(const f of H.faq)b.append(el('details',{id:'faq-'+f.id},el('summary',{},f.q),...f.a.map(x=>el('p',{class:'mute'},x))));
  b.append(el('h2',{id:'faq-tips',style:'margin-top:14px'},'How to take a good photo'),el('ul',{class:'mute'},...H.tips.map(t=>el('li',{},t))));
  const wa=REC&&REC.help&&REC.help.whatsapp;
  if(wa)b.append(el('h2',{style:'margin-top:14px'},'Contact us'),el('a',{class:'go',href:'https://wa.me/'+wa,target:'_blank',rel:'noopener',style:'display:block;text-align:center;text-decoration:none'},'Write to us on WhatsApp'));
}
function openHelp(id){
  renderHelp();openMenu('help');
  const d=id&&document.getElementById('faq-'+id);
  if(d){if(d.tagName==='DETAILS')d.open=true;setTimeout(()=>d.scrollIntoView({block:'start'}),0)}
}
$('rowHelp').onclick=()=>openHelp();$('rowDel').onclick=()=>{$('delErr').textContent='';$('delWord').value=$('delPin').value='';openMenu('del')};
// ---- My details (26 Nov 2026): identity only, as typed. The date of birth is shown as typed, never as a computed age.
const DET=()=>(REC&&REC.details)||{};
const hasDet=()=>{const d=DET();return !!(d.dob||d.sex)};
const SEX={female:'Female',male:'Male',other:'Other'};
// Date of birth from Year, Month, Day lists: BS days from the checked BS table (bs-months.json, BS 1983-2090), AD days
// from the AD calendar. Up to 100 years back, never in the future. Saved as picked; never converted, never an age.
let meCal=null,BSM=null;
const BS_MONTHS=['Baisakh बैशाख','Jestha जेठ','Asar असार','Shrawan साउन','Bhadra भदौ','Asoj असोज','Kartik कात्तिक','Mangsir मंसिर','Poush पुस','Magh माघ','Falgun फागुन','Chaitra चैत'];
const AD_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const pad=n=>String(n).padStart(2,'0');
const todayAD=()=>new Date().toISOString().slice(0,10);
function bsToday(){const t=todayAD();let y=null;for(const k in BSM.first_baisakh_ad)if(BSM.first_baisakh_ad[k]<=t)y=+k;
  let left=Math.round((Date.parse(t)-Date.parse(BSM.first_baisakh_ad[y]))/864e5),m=0;while(left>=BSM.months[y][m]){left-=BSM.months[y][m];m++}return[y,m+1,left+1]}
function nowParts(){if(meCal==='AD'){const t=todayAD();return[+t.slice(0,4),+t.slice(5,7),+t.slice(8,10)]}return bsToday()}
function monthLen(y,m){return meCal==='AD'?new Date(Date.UTC(y,m,0)).getUTCDate():BSM.months[y][m-1]}
function opts(sel,list,keep){const v=keep??sel.value;sel.replaceChildren(el('option',{value:''},sel.getAttribute('aria-label')),...list.map(([val,txt])=>el('option',{value:val},txt)));if(list.some(([x])=>String(x)===String(v)))sel.value=v}
function fillDob(keep){
  if(!meCal){$('meDobPick').style.display='none';return}
  $('meDobPick').style.display='';const[ty,tm,td]=nowParts(),Y=$('meY'),M=$('meM'),D=$('meD');
  const lo=meCal==='AD'?ty-100:1983,ys=[];for(let y=ty;y>=lo;y--)ys.push([y,String(y)]);opts(Y,ys,keep&&keep[0]);
  const y=+Y.value,names=meCal==='AD'?AD_MONTHS:BS_MONTHS,ms=[];if(y)for(let m=1;m<=12&&!(y===ty&&m>tm);m++)ms.push([m,names[m-1]]);opts(M,ms,keep&&keep[1]);
  const m=+M.value,ds=[];if(y&&m){const n=monthLen(y,m);for(let d=1;d<=n&&!(y===ty&&m===tm&&d>td);d++)ds.push([d,String(d)])}opts(D,ds,keep&&keep[2]);
}
async function bsReady(){if(!BSM)BSM=await (await fetch('/bs-months.json')).json()}
const paintCal=()=>document.querySelectorAll('[data-cal]').forEach(b=>{b.classList.toggle('on',b.dataset.cal===meCal);b.setAttribute('aria-checked',b.dataset.cal===meCal)});
document.querySelectorAll('[data-cal]').forEach(b=>b.onclick=async()=>{if(meCal!==b.dataset.cal){meCal=b.dataset.cal;await bsReady();paintCal();fillDob([null,null,null])}});
['meY','meM'].forEach(i=>$(i).onchange=()=>fillDob());
const dobValue=()=>{const y=$('meY').value,m=$('meM').value,d=$('meD').value;return meCal&&y&&m&&d?y+'-'+pad(m)+'-'+pad(d):''};
function detLines(d){const out=[];
  if(d.dob)out.push('Date of birth: '+d.dob+' '+d.calendar);
  if(d.sex)out.push('Sex: '+SEX[d.sex]);
  return out}
async function paintMe(){const d=DET();$('meSex').value=d.sex||'';meCal=d.calendar||null;await bsReady();paintCal();
  fillDob(d.dob?d.dob.split('-').map(Number):[null,null,null]);
  const l=detLines(d);$('meNow').replaceChildren(...(l.length?l.map(x=>el('div',{},x)):[el('div',{},'Nothing added yet.')]))}
$('rowMe').onclick=()=>{$('meErr').textContent='';paintMe();openMenu('me')};
$('meSave').onclick=async()=>{
  const err=$('meErr');err.textContent='';$('meSave').disabled=true;
  try{if(meCal&&!dobValue()&&($('meY').value||$('meM').value))throw new Error('Choose the year, month and day of your date of birth.');
    REC=await post('/api/person/details',{dob:dobValue(),calendar:meCal,sex:$('meSex').value});paintMe();paint();paintForm();err.style.color='';err.textContent='Saved.'}
  catch(e){err.style.color='#a01212';err.textContent=e.message}
  finally{$('meSave').disabled=false}
};
$('rowDl').onclick=()=>{$('dlErr').textContent='';openMenu('dl')};
// ---- Download my record (26 Nov 2026): the patient's own copy, word for word, with every photo. The phone's
// "Save as PDF" makes the PDF (Nepali script prints correctly). The stamp is on every page and stays in English.
$('dlGo').onclick=async()=>{
  const err=$('dlErr');err.textContent='';$('dlGo').disabled=true;
  try{const x=await post('/api/record/export');closeMenu();printView(x)}
  catch(e){err.textContent=e.message}
  finally{$('dlGo').disabled=false}
};
const saveBlob=(b,name)=>{const u=URL.createObjectURL(b),a=el('a',{href:u,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)};
// Everything in one ZIP (28 Dec 2026): the data file and each original photo, byte for byte. Each photo is checked against
// its SHA-256 before it goes in. If one cannot be fetched, no file is saved: a copy with a hole must not look complete.
async function saveAll(x,btn,said){
  btn.disabled=true;
  try{
    const z=abkZip.zipper(new Date(x.made_at)),enc=t=>new TextEncoder().encode(t),ph=[...new Map(x.papers.filter(p=>p.photo).map(p=>[p.photo.paper,p.photo])).values()];
    z.add('record.json',enc(JSON.stringify(x,null,2)));
    z.add('READ ME.txt',enc(README_COPY));
    let n=0;
    for(const p of ph){
      n++;said.textContent='Photo '+n+' of '+ph.length;
      let r=null;try{r=await fetch('/api/papers/'+p.paper+'/original')}catch(e){}
      if(!r||!r.ok)throw new Error('A photo could not be fetched, so no file was saved. Check the internet and try again.');
      const b=await r.blob(),bytes=new Uint8Array(await b.arrayBuffer());
      const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');
      if(h!==p.sha256)throw new Error('A photo did not match the original, so no file was saved. Try again.');
      z.add(p.file,bytes,b);
    }
    saveBlob(new Blob(z.parts(),{type:'application/zip'}),'abhilekh-record-'+x.made_at.slice(0,10)+'.zip');
    said.textContent='Saved. It holds the data and every photo. Anyone who opens the file can read it, so keep it safe.';
  }catch(e){said.textContent=e.message}
  finally{btn.disabled=false}
}
const README_COPY='Abhilekh: a copy of one health record, made by the patient. Not verified by a hospital or lab.\r\n\r\n'
  +'record.json: everything in the record. "results" and "medicines" are what the patient checked, as printed on the paper.\r\n'
  +'"reading" is what the readers found before anyone checked it.\r\n'
  +'photos: every original, exactly as taken. The photo is the record.\r\n'
  +'The format is described at https://github.com/zentrust-inc/abhilekh/blob/main/docs/record-file-v2.md\r\n\r\n'
  +'अभिलेख: बिरामीले आफैं बनाएको स्वास्थ्य अभिलेखको प्रतिलिपि। अस्पताल वा ल्याबले प्रमाणित गरेको होइन।\r\n'
  +'record.json मा अभिलेखको सबै विवरण छ। photos मा हरेक कागजको मूल फोटो छ, खिचेजस्तै।\r\n';
function printView(x){
  const d=$('printDoc');d.replaceChildren();if(d.parentNode!==document.body)document.body.append(d); // outside the app, so only the copy shows
  const stamp=t=>el('div',{class:'stamp'},t);
  const save=()=>saveBlob(new Blob([JSON.stringify(x,null,2)],{type:'application/json'}),'abhilekh-record-'+x.made_at.slice(0,10)+'.json');
  const said=el('p',{class:'mute ptools','role':'status','aria-live':'polite'});
  d.append(el('div',{class:'ptools'},el('button',{class:'go',type:'button',onclick:()=>print()},'Save as PDF or print'),
    el('button',{class:'sec',type:'button',onclick:e=>saveAll(x,e.currentTarget,said)},'Download everything (data and photos)'),
    el('button',{class:'orig',type:'button',onclick:save},'Download the data file'),
    el('button',{class:'orig',type:'button',onclick:()=>{d.style.display='none';document.body.classList.remove('printing');d.replaceChildren()}},'Close')),
    el('p',{class:'mute ptools'},'To make a PDF: tap “Save as PDF or print”, then choose “Save as PDF”.'),said,
    stamp(x.stamp));
  const val=v=>v===null||v===''?'Not written on the paper':v;
  d.append(el('h1',{},'Health record'),el('p',{class:'pname'},x.person.name||''),
    el('p',{class:'mute'},'This copy shows what each paper says. It gives no advice. The photo of each paper is the record.'));
  if(x.details_told){d.append(el('h2',{},'My details'),el('p',{class:'mute'},'Told by the patient · not from a paper'),...detLines(x.details_told).map(t=>el('div',{},t)))}
  d.append(el('h2',{},'Allergies'),el('p',{class:'mute'},'Told by the patient · not from a paper'));
  if(!x.allergies_told.length)d.append(el('p',{class:'mute'},'None added.'));
  for(const a of x.allergies_told)d.append(el('div',{class:'res'},el('div',{class:'t'},a.substance),a.reaction?el('div',{},a.reaction):''));
  const checked=x.papers.filter(p=>p.kind!=='not_checked'),rest=x.papers.filter(p=>p.kind==='not_checked');
  d.append(el('h2',{},'Checked papers'));
  if(!checked.length)d.append(el('p',{class:'mute'},'None yet.'));
  for(const p of checked){
    const s=el('section',{class:'ppaper'},el('h3',{},p.title||'Paper',p.kind==='sample'?el('span',{class:'pill dead',style:'margin-left:6px'},'SAMPLE · नमूना'):''),
      el('div',{class:'mute'},[p.facility,p.clinician].filter(Boolean).join(' · ')),
      el('div',{class:'mute'},'Date on the paper: '+(p.date_as_written||'Not written on the paper')));
    if(p.results.length){const tb=el('table',{class:'ptable'},el('tr',{},...['Test','Value','Unit','Printed range','Printed flag'].map(h=>el('th',{},h))));
      for(const r of p.results)tb.append(el('tr',{},...[r.test,r.value,r.unit,r.range,r.flag].map(v=>el('td',{},v??''))));s.append(tb)}
    if(p.medicines.length){const tb=el('table',{class:'ptable'},el('tr',{},...['Medicine, as written','Dose','Duration'].map(h=>el('th',{},h))));
      for(const m of p.medicines)tb.append(el('tr',{},...[m.as_written,m.dose,m.duration].map(v=>el('td',{},v??''))));s.append(tb)}
    if(p.photo)s.append(el('img',{class:'pphoto',alt:'The original photo, as taken',src:'/api/papers/'+p.photo.paper+'/original'}));
    d.append(s);
  }
  if(rest.length){d.append(el('h2',{},'Papers not checked yet'),el('p',{class:'mute'},'Only the photo is printed here. You have not checked these papers yet.'));
    for(const p of rest)d.append(el('section',{class:'ppaper'},el('div',{class:'mute'},'Added on '+fmt(p.added)),p.photo.mime==='application/pdf'?el('p',{},'A PDF from a clinic, kept exactly as sent. Open it in Abhilekh to print it.'):el('img',{class:'pphoto',alt:'The original photo, as taken',src:'/api/papers/'+p.photo.paper+'/original'})))}
  document.body.classList.add('printing');d.style.display='';scrollTo(0,0);
}
document.querySelectorAll('[data-help]').forEach(b=>b.onclick=()=>openHelp(b.dataset.help));
$('delGo').onclick=async()=>{
  const err=$('delErr');err.textContent='';
  if($('delWord').value.trim().toUpperCase()!=='DELETE'){err.textContent='Type DELETE to confirm.';return}
  $('delGo').disabled=true;
  try{await post('/api/account/delete',{pin:$('delPin').value,confirm:'DELETE'});location.reload()}
  catch(e){err.textContent=e.message;$('delGo').disabled=false}
};
// ---- Allergies told by the patient (26 Nov 2026): kept apart from papers; stored as typed; removing needs the PIN ----
const STATED=()=>(REC&&REC.stated&&REC.stated.allergies)||[];
function paintTold(){
  const l=$('toldList');l.replaceChildren();
  if(!STATED().length)l.append(el('div',{class:'mute'},'None added.'));
  for(const a of STATED())l.append(el('div',{class:'res'},el('div',{class:'t'},a.substance),a.reaction?el('div',{class:'mute'},a.reaction):'',
    el('div',{class:'mute'},'Told by you on '+fmt(a.added)),el('div',{},...deleteBox('/api/stated/allergies/'+a.id+'/delete','Remove'))));
}
$('toldAdd').onclick=async()=>{
  const err=$('toldErr');err.textContent='';
  try{REC=await post('/api/stated/allergies',{substance:$('toldWhat').value,reaction:$('toldReaction').value});$('toldWhat').value=$('toldReaction').value='';paint();paintForm()}
  catch(e){err.textContent=e.message}
};
// Delete one paper (or a SAMPLE page): an inline box with the PIN; nothing happens without it.
function deleteBox(url,label){
  const pin=el('input',{type:'password',inputmode:'numeric',maxlength:'6',autocomplete:'current-password','aria-label':'Your PIN, to confirm'});
  const err=el('div',{class:'mute',style:'margin-top:6px;color:#a01212'});
  const box=el('div',{style:'display:none;margin-top:8px'},
    el('p',{class:'mute',style:'margin:0 0 6px'},'It is gone from the app at once, and from every copy within 30 days. This cannot be undone.'),
    el('label',{class:'mute',style:'display:block'},'Your PIN, to confirm'),pin,
    el('div',{class:'row'},el('button',{class:'go danger',type:'button',style:'margin-top:6px',onclick:async e=>{
      e.target.disabled=true;err.textContent='';
      try{REC=await post(url,{pin:pin.value});paint();paintForm();await load()}catch(x){err.textContent=x.message;e.target.disabled=false}}},label),
      el('button',{class:'sec',type:'button',style:'margin-top:6px',onclick:()=>{box.style.display='none';open.style.display=''}},'Cancel')),err);
  const open=el('button',{class:'orig',type:'button','data-acct':'',style:'color:#a01212',onclick:()=>{box.style.display='';open.style.display='none';pin.focus()}},label);
  return [open,box];
}
$('pkNudgeBtn').onclick=()=>openMenu('pk');
$('pinChange').onclick=async()=>{const m=$('pinMsg');m.style.color='#a01212';m.textContent='';
  if($('newPin1').value!==$('newPin2').value){m.textContent='The two new PINs are not the same.';return}
  try{await post('/api/auth/pin/change',{pin:$('oldPin').value,newPin:$('newPin1').value});$('oldPin').value=$('newPin1').value=$('newPin2').value='';m.style.color='#1d6b4a';m.textContent='PIN changed. Your other devices stay signed in.'}catch(e){m.textContent=e.message}};
$('labelBtn').onclick=()=>{$('labelIn').value=REC.label||'';$('labelBox').style.display='';$('labelIn').focus()};
$('labelCancel').onclick=()=>{$('labelBox').style.display='none'};
$('labelSave').onclick=async()=>{try{REC=await post('/api/record/label',{label:$('labelIn').value});$('labelBox').style.display='none';paint();paintForm()}catch(e){alert(e.message)}};
$('trySample').onclick=async()=>{try{REC=await post('/api/record/sample');paint();paintForm()}catch(e){alert(e.message)}};
function resultRows(d){
  const box=el('div',{class:'res-list'});
  (d.medicines||[]).forEach((m,i)=>{const row=el('div',{class:'res'});medRows(row,m.as_written,m.register,m.dose,m.duration);lineLinks(row,d,'m',i,m.crop,true);if(window.R2)R2.sayMed(row,m);box.append(row)});
  d.results.forEach((r,i)=>{
    const row=el('div',{class:'res'});
    row.append(el('div',{class:'t'},r.test),el('div',{class:'v'},r.value+' ',el('span',{class:'u'},r.unit||''),r.flag?el('span',{class:'flag',title:'printed on the paper'},r.flag):''));
    row.append(el('div',{class:'mute'},'Printed range: '+(r.range||'—')+(r.flag?' · flag printed on the paper: '+r.flag:'')));
    lineLinks(row,d,'r',i,r.crop,true);
    sameLink(row,r.test);
    if(window.R2)R2.sayResult(row,r);
    box.append(row);
  });
  return box;
}
// This line on the photo (cut when the paper was checked) and the whole page. The photo is the record.
function lineLinks(row,d,kind,i,crop,page){
  const links=el('div',{});let im=null;
  if(!GUEST&&crop){
    im=el('img',{class:'crop',alt:'This line on the original photo',style:'display:none'});
    links.append(el('button',{class:'orig',type:'button',onclick:e=>{const o=im.style.display==='none';if(o&&!im.getAttribute('src'))im.src='/api/docs/'+d.id+'/crop/'+kind+'/'+i;im.style.display=o?'block':'none';e.target.textContent=o?'Hide this line on the photo':'See this line on the photo'}},'See this line on the photo'));
  }
  if(page&&d.paper){if(links.childNodes.length)links.append(el('span',{},' · '));links.append(el('button',{class:'orig',type:'button',onclick:()=>viewPhoto(d.paper)},'See the whole page'))}
  if(links.childNodes.length)row.append(links);
  if(im)row.append(im);
}
// ---- family: whose papers are in view; changing person asks for the PIN (or fingerprint/face) ----
let TARGET=null;
function paintPeople(){
  const many=(REC.people||[]).length>1;
  $('personBtn').textContent=many?'Switch person':'Add a family member';
  const pl=$('peopleList');pl.replaceChildren();
  for(const p of REC.people||[]){
    const on=p.id===REC.person;
    pl.append(el('button',{type:'button',class:'opt-person'+(on?' on':'')+(TARGET===p.id?' pick':''),onclick:()=>{if(!on)askSwitch(p.id)}},
      el('b',{},p.name||'(no name yet)'),el('span',{class:'mute'},' · '),el('span',{class:'mute'},on?'open now':p.papers+' paper'+(p.papers===1?'':'s'))));
  }
}
async function switchTo(proof){
  $('peopleErr').textContent='';
  try{REC=await post('/api/people/switch',{person:TARGET,...proof});TARGET=null;$('switchBox').style.display='none';$('peopleBox').style.display='none';paintForm();await load()}
  catch(e){$('peopleErr').textContent=e.message}
}
$('personBtn').onclick=()=>{const o=$('peopleBox').style.display==='none';$('peopleBox').style.display=o?'':'none';TARGET=null;$('switchBox').style.display='none';$('peopleErr').textContent='';paintPeople();if(o)$('peopleBox').scrollIntoView({block:'nearest'})};
$('peopleClose').onclick=()=>{$('peopleBox').style.display='none';TARGET=null};
$('switchGo').onclick=()=>switchTo({pin:$('switchPin').value});
$('switchPk').onclick=async()=>{try{await switchTo(await confirmAuth(''))}catch(e){$('peopleErr').textContent=e.message}};
$('addPerson').onclick=async()=>{$('peopleErr').textContent='';
  try{REC=await post('/api/people',{name:$('newPerson').value});$('newPerson').value='';$('peopleBox').style.display='none';paintForm();await load()}catch(e){$('peopleErr').textContent=e.message}};
// ---- photos: sent as taken; the server keeps the original and its SHA-256 ----
$('tilePhoto').onclick=()=>{const o=$('addPaper').style.display==='none';$('addPaper').style.display=o?'':'none';$('addMsg').textContent=''};
$('camBtn').onclick=()=>$('camIn').click();
$('galBtn').onclick=()=>$('galIn').click();
// One photo or many (chosen together from the gallery). Sent one at a time, so a weak connection only has to carry one;
// if one fails, the others still go, and the message says which did not.
async function sendPhotos(files){
  const m=$('addMsg');m.style.color='';files=[...files];if(!files.length)return;
  let kept=0,same=0,later=0;const failed=[];
  for(let i=0;i<files.length;i++){
    const f=files[i];
    m.textContent=files.length>1?'Keeping the originals: '+(i+1)+' of '+files.length:'Keeping the original…';
    if(f.size>15*1024*1024){failed.push(f.name+': larger than 15 MB');continue}
    try{const r=window.R3?await R3.upload(f):await api('/api/papers',{method:'POST',headers:{'content-type':f.type||'image/jpeg','x-abhilekh-upload':'1'},body:f});if(r.queued){later++;paint();continue}REC=r;r.already?same++:kept++;paint();paintForm()}
    catch(e){failed.push(f.name+': '+e.message)}
  }
  m.style.color=failed.length?'#a01212':'#1d6b4a';
  m.textContent=files.length===1&&!failed.length?(later?'No signal. The photo will send when there is signal.':same?'This photo is already kept.':'Original kept. It will be read in the next step.')
    :[kept+' kept',same?same+' already kept':'',later?later+' will send when there is signal':'',failed.length?failed.length+' not kept':''].filter(Boolean).join(' · ')+'.';
  if(failed.length)m.append(el('ul',{class:'log'},...failed.map(t=>el('li',{},t))));
}
$('camIn').onchange=e=>{sendPhotos(e.target.files);e.target.value=''};
$('galIn').onchange=e=>{sendPhotos(e.target.files);e.target.value=''};
// What the two readers found. Shown as copies of the paper only: agreed, for you to confirm, or Unresolved. Never a meaning.
const UNRES='Unresolved. Original document available.';
// The DDA register entry for a medicine line, matched on the exact name. Facts from the register, not advice.
function regLine(reg){
  if(!reg)return null;
  if(reg.mixed)return el('div',{class:'mute reg'},'On the DDA register: several products share this name ('+reg.products.map(p=>p.registered).slice(0,3).join('; ')+').');
  const p=reg.products[0];
  return el('div',{class:'mute reg'},'On the DDA register: '+[p.registered,p.manufacturer].filter(Boolean).join(' · ')+(p.valid?'':' · registration lapsed'));
}
// One medicine line, as it is shown everywhere: the medicine (without the form word in front), its form, the generic from the
// DDA register (exact name match only), how often and how long. The line as written stays whole in the record and on the photo.
function labelled(label,value,cls){return el('div',{class:cls||'mute'},el('span',{},label),': '+value)}
function medRows(row,asWritten,reg,dose,duration){
  const sp=medline.split(asWritten),form=medline.form(reg,sp),gen=medline.generic(reg);
  row.append(el('div',{class:'t'},sp.name||asWritten));
  if(form)row.append(el('div',{class:'mute'},el('span',{},'Form'),': ',el('span',{},form)));
  if(gen)row.append(labelled('Generic (DDA register)',gen,'reg'));
  if(dose)row.append(labelled('How often',dose));
  if(duration)row.append(labelled('How long',duration));
  const rl=regLine(reg);if(rl)row.append(rl);
}
function fv(f){if(!f||f.state==='empty')return '';return f.state==='unresolved'?UNRES:f.text}
function readingView(r){
  const box=el('div',{class:'res-list'});
  const line=(label,f)=>{if(!f||f.state==='empty')return;const row=el('div',{class:'res'});
    row.append(el('div',{class:'t'},label),el('div',{class:'v'+(f.state==='unresolved'?' unres':'')},fv(f)));
    if(f.state==='confirm')row.append(el('div',{class:'mute'},'Check this against the paper.'));box.append(row)};
  line('Date on the paper',r.date);line('Clinic, hospital or lab',r.facility);line('Doctor',r.clinician);
  for(const t of r.results){
    const row=el('div',{class:'res'});
    const name=t.test.state==='unresolved'?(t.test.a||t.test.b):t.test.text;
    row.append(el('div',{class:'t'},name),el('div',{class:'v'+(t.value.state==='unresolved'?' unres':'')},fv(t.value)+' ',el('span',{class:'u'},t.unit.state==='agreed'?t.unit.text:''),t.flag.state==='agreed'&&t.flag.text?el('span',{class:'flag',title:'printed on the paper'},t.flag.text):''));
    row.append(el('div',{class:'mute'},'Printed range: '+(t.range.state==='agreed'?t.range.text:t.range.state==='unresolved'?UNRES:'—')));
    if(t.value.state==='confirm')row.append(el('div',{class:'mute'},'Check this against the paper.'));
    if(t.test.state==='unresolved')row.append(el('div',{class:'mute'},'Only one reader saw this line.'));
    box.append(row);
  }
  for(const m of r.medicines){
    const row=el('div',{class:'res'});
    medRows(row,m.as_written.state==='unresolved'?(m.as_written.a||m.as_written.b):m.as_written.text,m.register,fv(m.dose),fv(m.duration));
    if(m.as_written.state==='unresolved')row.append(el('div',{class:'mute'},'The readers did not agree on this line. '+UNRES));
    if(m.as_written.byRegister)row.append(el('div',{class:'mute'},'The readers did not agree, but this copy is on the DDA register exactly. Check it against the paper.'));
    if(!m.register&&m.as_written.state!=='unresolved'&&m.dda==='not_found')row.append(el('div',{class:'mute'},'Not found on the DDA register: shown as written.'));
    box.append(row);
  }
  return box;
}
// ---- M3: check against the paper, then add to my record ----
// Agreed: filled in and ticked (the patient can still change it). A date: filled in only when both readers agree, and it
// needs its own tick (decided 25 Nov 2026); otherwise she types it. A value with a decimal point: needs its own tick.
// Unresolved: typed from the paper, or left Unresolved. There is no "confirm all".
function checkField(label,f,opt={}){
  const wrap=el('div',{class:'chk'});
  const st=f?f.state:'empty';
  const inp=el('input',{type:'text',value:st==='agreed'||st==='confirm'?f.text:'',maxlength:'200','aria-label':label});
  const tick=el('input',{type:'checkbox'});if(st==='agreed')tick.checked=true;
  const leave=el('input',{type:'checkbox'});
  const none=el('input',{type:'checkbox'}); // the date only: "No date on the paper", when the readers did not both read one
  const note=el('div',{class:'mute'});
  wrap.append(el('div',{class:'t'},label),inp);
  if(opt.date&&st==='confirm')note.textContent='Both readers read this date the same. Check it against the paper.';
  else if(opt.date){inp.placeholder='Type it exactly as printed';note.textContent='The readers did not agree on the date. Type it yourself, exactly as printed (any calendar).'}
  else if(st==='agreed')note.textContent='Both readers read this the same.';
  else if(st==='confirm')note.textContent='Has a decimal point: check it against the paper yourself.';
  else if(st==='unresolved'){inp.placeholder='Unresolved. Original document available.';note.textContent='The readers did not agree. Type it from the paper, or leave it Unresolved.'}
  wrap.append(note);
  if(st==='agreed'||st==='confirm')wrap.append(el('label',{class:'opt'},tick,el('span',{},'Matches the paper')));
  if(!opt.date&&st==='unresolved')wrap.append(el('label',{class:'opt'},leave,el('span',{},'Leave it Unresolved')));
  if(opt.date&&st!=='confirm'){wrap.append(el('label',{class:'opt'},none,el('span',{},'No date on the paper')));
    none.addEventListener('change',()=>{if(none.checked){inp.value='';inp.disabled=true}else inp.disabled=false})}
  inp.addEventListener('input',()=>{if(st==='agreed'||st==='confirm')tick.checked=false;if(inp.value){leave.checked=false;none.checked=false}});
  return{node:wrap,get:()=>none.checked?{value:'',none:true}:({value:inp.value.trim(),ok:tick.checked,unresolved:leave.checked}),
    done:()=>opt.date&&st!=='confirm'?(!!inp.value.trim()||none.checked):st==='confirm'?tick.checked&&!!inp.value.trim():st==='unresolved'?(!!inp.value.trim()||leave.checked):true,mark:on=>wrap.classList.toggle('need',on)};
}
// How often: chosen from the usual ways it is written (shown exactly as written), or typed under "Other".
function doseField(f){
  const st=f?f.state:'empty',now=st==='agreed'||st==='confirm'?f.text:st==='unresolved'?(f.a||''):'';
  const wrap=el('div',{class:'chk'}),sel=el('select',{'aria-label':'How often'});
  sel.append(el('option',{value:''},'Choose from the paper'));
  medline.DOSES.forEach(d=>sel.append(el('option',{value:d},d)));
  sel.append(el('option',{value:'other'},'Other (type it as written)'),el('option',{value:'none'},'Not written on the paper'));
  const other=el('input',{type:'text',maxlength:'60',placeholder:'As written on the paper','aria-label':'How often, as written'});
  const tick=el('input',{type:'checkbox'}),leave=el('input',{type:'checkbox'}),note=el('div',{class:'mute'});
  if(st==='agreed'||st==='confirm'){const o=medline.doseOption(now);if(o)sel.value=o;else{sel.value='other';other.value=now}
    // a dose with a decimal point ("0.5-0-0.5") is never pre-ticked: the patient ticks it herself (Never-break rule)
    if(st==='agreed'){tick.checked=true;note.textContent='Both readers read this the same.'}else note.textContent='Has a decimal point: check it against the paper yourself.'}
  else if(st==='unresolved')note.textContent='The readers did not agree. Choose it from the paper, or leave it Unresolved.';
  else sel.value='none';
  const show=()=>{other.style.display=sel.value==='other'?'':'none'};show();
  wrap.append(el('div',{class:'t'},'How often'),sel,other,note);
  if(st==='agreed'||st==='confirm')wrap.append(el('label',{class:'opt'},tick,el('span',{},'Matches the paper')));
  if(st==='unresolved')wrap.append(el('label',{class:'opt'},leave,el('span',{},'Leave it Unresolved')));
  sel.addEventListener('change',()=>{show();tick.checked=false;if(sel.value)leave.checked=false});
  other.addEventListener('input',()=>{tick.checked=false;if(other.value)leave.checked=false});
  const value=()=>sel.value==='other'?other.value.trim():sel.value==='none'?'':sel.value;
  // ok: chosen or typed from the paper counts as checked, except a decimal dose still shown as the readers copied it,
  // which needs its own tick
  const same=()=>st==='confirm'&&value()===now;
  return{node:wrap,get:()=>({value:value(),ok:same()?tick.checked:true,none:sel.value==='none',unresolved:leave.checked}),
    done:()=>same()?tick.checked:sel.value==='none'||!!value()||(st==='unresolved'&&leave.checked),mark:on=>wrap.classList.toggle('need',on)};
}
function openCheck(p){
  const r=p.reading,v=$('checkView');v.replaceChildren();tab('check');
  const fields=[];const add=(box,label,f,opt)=>{const c=checkField(label,f,opt);box.append(c.node);fields.push(c);return c};
  v.append(el('button',{class:'orig',type:'button',onclick:()=>tab('papers')},'\u2039 ',el('span',{},'Back to my papers')),el('h1',{},'Check against the paper',el('button',{class:'qhelp',type:'button','aria-label':'Help',onclick:()=>openHelp('check')},'?')),
    el('p',{class:'sub'},'Look at the paper and at each line below. Nothing reaches a doctor until you add it to your record.'));
  const img=el('img',{class:'crop',alt:'The original photo, as taken',src:'/api/papers/'+p.id+'/original'});
  v.append(el('div',{class:'card'},img,el('div',{class:'mute'},'Tap the photo to see it larger.')));
  img.onclick=()=>viewPhoto(p.id);
  const top=el('div',{class:'card'});v.append(top);
  const date=add(top,'Date on the paper',r.date,{date:true});
  const fac=add(top,'Clinic, hospital or lab',r.facility);const doc=add(top,'Doctor',r.clinician);
  const rows=[],meds=[];
  if(r.results.length){v.append(el('h2',{},'Results'));}
  r.results.forEach(t=>{const c=el('div',{class:'card'});v.append(c);
    const row={removed:false,f:{}};
    const rm=el('button',{class:'orig',type:'button',onclick:()=>{row.removed=!row.removed;c.classList.toggle('off',row.removed);rm.textContent=row.removed?'Put this line back':'This line is not on the paper'}},'This line is not on the paper');
    row.f.test=add(c,'Test',t.test);row.f.value=add(c,'Value',t.value);row.f.unit=add(c,'Unit',t.unit);row.f.range=add(c,'Printed range',t.range);row.f.flag=add(c,'Flag printed by the lab',t.flag);
    c.append(rm);rows.push(row)});
  if(r.medicines.length){v.append(el('h2',{},'Medicines'));}
  r.medicines.forEach(m=>{const c=el('div',{class:'card'});v.append(c);
    const row={removed:false,f:{}};
    const rm=el('button',{class:'orig',type:'button',onclick:()=>{row.removed=!row.removed;c.classList.toggle('off',row.removed);rm.textContent=row.removed?'Put this line back':'This line is not on the paper'}},'This line is not on the paper');
    const sp=medline.split(m.as_written.text||m.as_written.a||m.as_written.b||'');
    const nf={...m.as_written,text:medline.split(m.as_written.text).name,a:m.as_written.a&&medline.split(m.as_written.a).name};
    const name=add(c,'Medicine',nf);row.name=name;
    row.f.as_written={get:()=>{const g=name.get();return{...g,value:g.value?(sp.prefix?sp.prefix+' ':'')+g.value:''}}};
    const form=medline.form(m.register,sp),gen=medline.generic(m.register);
    if(form)c.append(el('div',{class:'mute'},el('span',{},'Form'),': ',el('span',{},form),sp.prefix?' ('+sp.prefix+')':''));
    if(gen)c.append(labelled('Generic (DDA register)',gen,'reg'));
    const rl=regLine(m.register);if(rl)c.append(rl);else if(m.dda==='not_found')c.append(el('div',{class:'mute'},'Not found on the DDA register: kept as written.'));
    const dose=doseField(m.dose);c.append(dose.node);fields.push(dose);row.f.dose=dose;
    // how long: only when the paper says it (most prescriptions for long-term medicines do not)
    row.f.duration=m.duration&&m.duration.state!=='empty'?add(c,'How long (as written)',m.duration):{get:()=>({value:''})};
    if(m.as_written.byRegister)c.append(el('div',{class:'mute'},'The readers did not agree, but this copy is on the DDA register exactly. Check it against the paper.'));
    c.append(rm);meds.push(row)});
  const err=el('div',{class:'mute',style:'color:#a01212;margin-top:6px'});
  const go=el('button',{class:'go',type:'button'},'Add to my record');
  v.append(go,err,el('p',{class:'mute'},'Abhilekh keeps what the paper says. It gives no advice.'));
  go.onclick=async()=>{
    let missing=0;
    const live=f=>!rows.concat(meds).some(r=>r.removed&&(Object.values(r.f).includes(f)||r.name===f));
    for(const f of fields){const need=live(f)&&!f.done();f.mark(need);if(need)missing++}
    if(missing){err.textContent=missing+' line'+(missing>1?'s':'')+' still to check. They are marked in yellow.';const n=v.querySelector('.need');if(n)n.scrollIntoView({block:'center'});return}
    err.textContent='';go.disabled=true;
    const pack=row=>row.removed?{removed:true}:Object.fromEntries(Object.entries(row.f).map(([k,c])=>[k,c.get()]));
    try{REC=await post('/api/papers/'+p.id+'/confirm',{date:date.get(),facility:fac.get().value,clinician:doc.get().value,results:rows.map(pack),medicines:meds.map(pack)});
      paint();paintForm();tab('papers')}
    catch(e){err.textContent=e.message;go.disabled=false}
  };
}
const STATUS={confirmed:'Checked and added to your record',waiting:'Original kept · waiting to be read',reading:'Being read…',paused:'Waiting: the reading limit for this month is reached',failed:'Could not be read. The original is kept.',ready:'Read · ready to check',kept:'Kept exactly as the clinic sent it'};
function paperCard(p){
  const card=el('div',{class:'card'});
  // R4.2: a PDF the patient accepted from a clinic. Kept exactly as sent; the phone's own PDF viewer opens it.
  if(p.mime==='application/pdf'){
    card.append(el('div',{},el('span',{class:'chip'},'PDF')),
      ...(p.from?[el('div',{class:'t',style:'margin-top:6px'},'From '+(p.from.clinic||'a clinic')+' · added by you on '+fmt(p.from.accepted))]:[]),
      el('a',{class:'go',href:'/api/papers/'+p.id+'/original',target:'_blank',rel:'noopener'},'Open the PDF'),
      el('div',{class:'mute',style:'margin-top:6px'},STATUS[p.status]||p.status));
    return card}
  const img=el('img',{class:'crop',alt:'The original photo, as taken',loading:'lazy',src:'/api/papers/'+p.id+'/original'});
  img.onclick=()=>viewPhoto(p.id);img.style.cursor='zoom-in';
  card.append(el('div',{},el('span',{class:'chip'},'Photo')),...(p.from?[el('div',{class:'t',style:'margin-top:6px'},'From '+(p.from.clinic||'a clinic')+' · added by you on '+fmt(p.from.accepted))]:[]),img,
    el('div',{class:'t',style:'margin-top:6px'},STATUS[p.status]||p.status));
  if(p.status==='failed'&&p.retriesLeft>0){const m=el('div',{class:'mute'});
    card.append(el('button',{class:'go',type:'button',onclick:async e=>{e.target.disabled=true;try{REC=await post('/api/papers/'+p.id+'/retry',{});paint()}catch(x){m.textContent=x.message;e.target.disabled=false}}},'Read it again'),m)}
  if(p.status==='ready'&&p.reading){
    const s=p.reading.summary;
    card.append(el('div',{class:'mute'},s.agreed+' agreed by both readers · '+s.confirm+' for you to check · '+s.unresolved+' unresolved'));
    if(p.reading.oneReader)card.append(el('div',{class:'mute'},'Only one reader answered, so nothing is marked as agreed.'));
    const body=el('div',{style:'display:none'},readingView(p.reading));
    card.append(el('button',{class:'go',type:'button',onclick:()=>openCheck(p)},'Check and add to my record'));
    card.append(el('button',{class:'orig',type:'button',onclick:e=>{const o=body.style.display==='none';body.style.display=o?'':'none';e.target.textContent=o?'Hide what the readers found':'See what the readers found'}},'See what the readers found'),body);
    if(window.R3)R3.earlier(card,p);
  }
  card.append(el('div',{class:'mute'},'Added '+fmt(p.added)),el('div',{class:'mute'},Math.round(p.bytes/1024)+' KB'),
    el('div',{class:'mute',style:'font-size:12px;word-break:break-all'},'SHA-256 '+p.sha256));
  card.append(el('div',{},...deleteBox('/api/papers/'+p.id+'/delete','Delete this paper')));
  return card;
}
// ---- Kind of paper (6 Dec 2026): one tap to see only lab results, medicines, X-rays and scans, or other papers. ----
// The kind comes from the paper itself (what the readers saw, as checked by the patient), never from a guess about health.
// A paper can be in two kinds (a lab report with medicines on it). Papers not checked yet show under All only.
const KINDS=[['all','All'],['lab','Lab results'],['med','Medicines'],['img','X-ray and scans'],['other','Other']];
let KIND='all',VIEW='paper';
function kindsOf(d){
  const k=[],t=d.kind||(d.title==='Prescription'?'prescription':d.title==='Lab report'?'lab_report':'');
  if(t==='lab_report'||(d.results&&d.results.length))k.push('lab');
  if(t==='prescription'||(d.medicines&&d.medicines.length))k.push('med');
  if(t==='imaging_report')k.push('img');
  if(!k.length)k.push('other');
  return k;
}
function paintKinds(){
  const box=$('kinds');box.replaceChildren();
  const count={all:REC.docs.length+(REC.papers||[]).filter(p=>p.status!=='confirmed').length};
  for(const d of REC.docs)for(const k of kindsOf(d))count[k]=(count[k]||0)+1;
  if(!REC.docs.length){box.style.display='none';KIND='all';return}
  box.style.display='';if(KIND!=='all'&&!count[KIND])KIND='all';
  for(const[k,label]of KINDS){
    if(k!=='all'&&!count[k])continue; // a kind with no papers is not shown
    box.append(el('button',{type:'button',class:KIND===k?'on':'','aria-pressed':String(KIND===k),onclick:()=>{KIND=k;paint()}},el('span',{},label),' '+count[k]));
  }
}
// ---- Allergies and medicines, pinned at the top of My papers (6 Dec 2026). For showing a doctor: exactly as written,
// each with where it comes from. Abhilekh does not decide which medicines are current: it lists what each paper says.
function paintPin(){
  const c=$('pinCard');c.replaceChildren();
  c.append(el('b',{},'Allergies and medicines'),el('p',{class:'mute',style:'margin:4px 0 8px'},'As written on your papers and as told by you. Abhilekh does not check them and gives no advice.'));
  c.append(el('div',{class:'pinhead'},'Allergies'));
  const told=STATED();
  for(const a of told)c.append(el('div',{class:'res'},el('div',{class:'t'},a.substance),a.reaction?el('div',{},a.reaction):'',el('div',{class:'mute'},'Told by you · not from a paper')));
  c.append(el('div',{class:'mute'},told.length?'Abhilekh does not read allergies from papers yet. Look at the photos too.':'None told by you. Abhilekh does not read allergies from papers yet, so look at the photos too.'));
  c.append(el('button',{class:'orig',type:'button','data-acct':'',onclick:()=>{$('toldCard').scrollIntoView({block:'start',behavior:'smooth'});setTimeout(()=>$('toldWhat').focus(),400)}},'Add an allergy you know'));
  c.append(el('div',{class:'pinhead'},'Medicines written on your papers'));
  const withMeds=REC.docs.filter(d=>(d.medicines||[]).length);
  if(!withMeds.length)c.append(el('div',{class:'mute'},'No medicines on your checked papers yet.'));
  for(const d of withMeds){
    const g=el('div',{class:'pingroup'},el('div',{class:'mute'},[d.title,d.facility,d.date].filter(Boolean).join(' · ')));
    for(const m of d.medicines){const row=el('div',{class:'res'});medRows(row,m.as_written,m.register,m.dose,m.duration);g.append(row)}
    if(d.paper)g.append(el('button',{class:'orig',type:'button',onclick:()=>viewPhoto(d.paper)},'See the photo'));
    c.append(g);
  }
}
// ---- R1, find and follow (18 Dec 2026): search by test or medicine name, values as items, the same test side by side. ----
// What a paper says is shown as printed: no arrows, colours or words saying better or worse. Search is exact (find.js).
const F=window.abkFind,NOWY=new Date().getFullYear();
let BSM_ASKED=false;
function bsOrder(){if(!BSM&&!BSM_ASKED){BSM_ASKED=true;bsReady().then(()=>{if(REC.docs.length)paint()}).catch(()=>{})}return BSM}
const whereFrom=d=>[d.date||'No date on the paper',d.facility,d.title].filter(Boolean).join(' · ');
function itemRow(it,same=true){
  const d=it.doc,row=el('div',{class:'res'});
  if(it.type==='result'){
    row.append(el('div',{class:'t'},it.name),el('div',{class:'v'},it.value+' ',el('span',{class:'u'},it.unit),it.flag?el('span',{class:'flag',title:'printed on the paper'},it.flag):''));
    row.append(el('div',{class:'mute'},'Printed range: '+(it.range||'—')+(it.flag?' · flag printed on the paper: '+it.flag:'')));
  }else medRows(row,it.name,it.register,it.dose,it.duration);
  row.append(el('div',{class:'mute'},d.origin==='sample'?el('span',{class:'chip'},'SAMPLE'):'',d.origin==='sample'?' ':'',whereFrom(d)));
  lineLinks(row,d,it.type==='result'?'r':'m',it.i,it.crop,true);
  if(same&&it.type==='result')sameLink(row,it.name);
  if(window.R2)it.type==='result'?R2.sayResult(row,{test:it.name,value:it.value,unit:it.unit,range:it.range,flag:it.flag}):R2.sayMed(row,{as_written:it.name,dose:it.dose,duration:it.duration});
  return row;
}
// What changed (R1.5): every checked value of this test, from all papers, side by side. Shown only when the test is on
// two or more papers. As printed, each with its own range; Abhilekh does not compare them.
function sameLink(row,name){
  const items=F.sameTest(REC.docs,name,NOWY,BSM);
  if(new Set(items.map(x=>x.doc.id)).size<2)return;
  const box=el('div',{style:'display:none'});
  row.append(el('button',{class:'orig',type:'button','aria-expanded':'false',onclick:e=>{const o=box.style.display==='none';if(o&&!box.childNodes.length)box.append(sideBySide(F.sameTest(REC.docs,name,NOWY,BSM)));box.style.display=o?'':'none';e.currentTarget.setAttribute('aria-expanded',String(o));e.currentTarget.textContent=o?'Hide this test on other papers':'See this test on every paper'}},'See this test on every paper'),box);
}
// One test from several papers, side by side, newest paper first. Each value exactly as printed, with its own range and flag.
function sideBySide(items){
  const t=el('table',{class:'sbs'});
  t.append(el('thead',{},el('tr',{},el('th',{},'Date on the paper'),el('th',{},'As printed'),el('th',{},'Printed range'),el('th',{},''))));
  const tb=el('tbody',{});
  for(const it of items){
    const d=it.doc;
    // both originals one tap away: this line cut from the photo, and the whole page
    const crop=el('tr',{style:'display:none'},el('td',{colspan:'4'},el('img',{class:'crop',alt:'This line on the original photo'})));
    const line=!GUEST&&it.crop?el('button',{class:'orig',type:'button',onclick:e=>{const o=crop.style.display==='none';const im=crop.querySelector('img');if(o&&!im.getAttribute('src'))im.src='/api/docs/'+d.id+'/crop/r/'+it.i;crop.style.display=o?'':'none';e.target.textContent=o?'Hide line':'Line'}},'Line'):'';
    tb.append(el('tr',{},el('td',{},d.date||el('span',{class:'mute'},'No date on the paper'),d.origin==='sample'?el('div',{},el('span',{class:'chip'},'SAMPLE')):''),
      el('td',{class:'val'},it.value+' ',el('span',{class:'u'},it.unit),it.flag?el('span',{class:'flag',title:'printed on the paper'},it.flag):''),
      el('td',{},it.range||'—'),
      el('td',{},line,line&&d.paper?el('br'):'',d.paper?el('button',{class:'orig',type:'button',onclick:()=>viewPhoto(d.paper)},'Page'):'')),crop);
  }
  t.append(tb);
  return t;
}
function paintSeen(){
  const c=$('seenCard');c.replaceChildren();
  const seen=F.seenTwice(REC.docs,NOWY,BSM);
  if(!seen.length){c.style.display='none';return}
  c.style.display='';
  c.append(el('b',{},'Tests on more than one paper'),el('p',{class:'mute',style:'margin:4px 0 0'},'Side by side, exactly as printed, each with its own printed range. Abhilekh does not compare them or say what they mean.'));
  for(const g of seen){
    const body=el('div',{style:'display:none'},sideBySide(g.items));
    const n=new Set(g.items.map(x=>x.doc.id)).size;
    c.append(el('button',{class:'seenbtn',type:'button','aria-expanded':'false',onclick:e=>{const o=body.style.display==='none';body.style.display=o?'':'none';e.currentTarget.setAttribute('aria-expanded',String(o))}},el('span',{},g.name),el('span',{class:'mute'},n+' papers')),body);
  }
}
function paintFind(){
  const q=$('findIn').value.trim(),out=$('findOut');out.replaceChildren();
  $('findClear').style.display=q?'':'none';$('browse').style.display=q?'none':'';
  if(!q)return;
  const found=F.search(REC.docs,q,NOWY,BSM);
  const card=el('div',{class:'card'});
  if(!found.length){
    card.append(el('b',{},'Nothing found'),el('p',{class:'mute',style:'margin:4px 0 0'},'Abhilekh looks for the name exactly as printed on your checked papers, or a listed spelling of it. Try the name as it is printed, or look at the photos.'));
    out.append(card);return;
  }
  card.append(el('b',{},found.length===1?'1 found':found.length+' found'),el('p',{class:'mute',style:'margin:4px 0 0'},'Newest paper first, by the date on the paper. Each exactly as printed.'));
  // the same test on two or more papers sits side by side first; every line is also listed on its own below
  const groups=new Map();for(const it of found)if(it.type==='result'){const k=F.sameKey(it.name);groups.set(k,[...(groups.get(k)||[]),it])}
  const shown=new Set();
  for(const[k,items]of groups)if(new Set(items.map(x=>x.doc.id)).size>1){shown.add(k);card.append(el('div',{class:'pinhead'},items[0].name),sideBySide(items))}
  for(const it of found)card.append(itemRow(it,!(it.type==='result'&&shown.has(F.sameKey(it.name)))));
  out.append(card);
}
$('findIn').addEventListener('input',paintFind);
$('findIn').addEventListener('search',paintFind);
$('findClear').onclick=()=>{$('findIn').value='';paintFind();$('findIn').focus()};
// Family home (R1): one big card per person. Opening another person asks for the PIN, as before.
function askSwitch(id){
  TARGET=id;$('peopleBox').style.display='';$('peopleErr').textContent='';$('switchBox').style.display='';
  $('switchPk').style.display=(ME&&ME.passkeys>0&&PK_ON&&PK_OK)?'':'none';paintPeople();PADS.switch&&PADS.switch.reset();
  $('peopleBox').scrollIntoView({block:'nearest'});
}
const fmtDay=iso=>new Date(iso).toLocaleDateString([],{day:'numeric',month:'short',year:'numeric'});
function familyCards(){
  const ppl=REC.people||[];if(GUEST||!ppl.length)return null;
  const box=el('div',{},el('div',{class:'pinhead',style:'margin:0 2px 8px'},ppl.length>1?'Whose papers?':'Your papers'));
  for(const p of ppl){
    const on=p.id===REC.person;
    box.append(el('button',{type:'button',class:'person'+(on?' on':''),onclick:()=>on?tab('papers'):askSwitch(p.id)},
      el('b',{},p.name||'(no name yet)'),
      el('div',{class:'mute'},p.papers===1?'1 paper':p.papers+' papers'),
      // R1.6: the date printed on the newest paper, as typed from it; otherwise when the last photo came in
      p.lastPaperDate?el('div',{class:'mute'},'Newest paper dated '+p.lastPaperDate):p.lastAdded?el('div',{class:'mute'},'Last paper added '+fmtDay(p.lastAdded)):'',
      el('div',{class:'mute'},on?'Open now · tap to see the papers':'Tap to open · asks for your PIN')));
  }
  if(ppl.length<6)box.append(el('button',{class:'orig',type:'button',style:'margin:0 2px 12px',onclick:()=>{TARGET=null;$('switchBox').style.display='none';$('peopleErr').textContent='';$('peopleBox').style.display='';paintPeople();$('newPerson').focus();$('peopleBox').scrollIntoView({block:'nearest'})}},'Add someone I look after'));
  return box;
}
function paint(){
  paintPeople();
  $('tilePhoto').disabled=!REC.photos&&!GUEST;$('tilePhotoSub').textContent=REC.photos||GUEST?'Kept exactly as taken':'Coming soon';
  $('toldAddBox').style.display=GUEST?'none':'';if(GUEST)$('pkNudge').style.display='none';
  const n=REC.docs.length+(REC.papers||[]).length;
  // whose papers lead: the person's name, or plainly "My papers" until the record has a name (never a bare "Hello")
  const nm=personName();$('homeTitle').textContent=nm||(GUEST?'Hello':'My papers');$('whoseLbl').style.display=nm?'':'none';
  $('labelBtn').textContent=REC.label?'Change name':'Add a name for this record';
  $('firstUse').style.display=n?'none':'';
  $('tileShow').disabled=!REC.docs.length&&!GUEST;$('tileShowSub').textContent=REC.docs.length?'Choose papers, set the time':'Add a checked paper first';
  const hc=$('homeCards');hc.replaceChildren();
  const fam=familyCards();if(fam)hc.append(fam);
  if(n){
    const live=SH.filter(s=>s.state==='live').length;
    hc.append(recentCard(n));
    hc.append(el('button',{class:'card',style:'width:100%;text-align:left;font-weight:400;color:var(--ink)',...(GUEST?{'data-acct':''}:{}),onclick:()=>tab('share')},el('b',{},live?live+' active share'+(live>1?'s':''):'Nothing is being shared'),el('div',{class:'mute'},live?'Tap to see who looked':'Only you can see your papers')));
  }
  if(window.R2)R2.home(hc);
  if(window.R3)R3.home(hc);
  if(window.R4)R4.home(hc);
  // Home's order: what waits for the patient (a check-in, a clinic's paper), then where a paper just went, then the
  // newest paper, and the first-steps guide after them, so the paper itself is on the first screen of a small phone.
  {const waits=[...hc.children].filter(e=>e.classList.contains('waiting')),top=waits[waits.length-1];
   const place=n=>top?top.after(n):hc.prepend(n),rc=hc.querySelector(':scope > .recent');
   if(rc)place(rc);
   if(SAVED&&SAVED.person===REC.person){const sv=savedCard();rc?rc.before(sv):place(sv)}}
  paintTold();paintPin();
  const pl=$('papers');pl.replaceChildren();
  if(!n)pl.append(el('div',{class:'card mute'},'No papers yet. Photograph a paper from Home.'));
  paintKinds();
  // R1: the timeline by the date typed from the paper, newest first, under its year. Papers not checked yet come first.
  const docs=REC.docs.filter(d=>KIND==='all'||kindsOf(d).includes(KIND));
  // R1.4 values as items: for Lab results and Medicines, each checked value can be listed on its own, newest paper first.
  const vtype=KIND==='lab'?'result':KIND==='med'?'medicine':null;
  if(vtype){
    const vw=el('div',{class:'kinds',role:'group','aria-label':'How to list'});
    for(const[v,label]of[['paper','Paper by paper'],['value','Each value on its own']])vw.append(el('button',{type:'button',class:VIEW===v?'on':'','aria-pressed':String(VIEW===v),onclick:()=>{VIEW=v;paint()}},label));
    pl.append(vw);
  }
  for(const g of F.timeline(docs,KIND==='all'?REC.papers:[],NOWY,bsOrder())){
    if(!g.docs.length&&!g.papers.length)continue;
    if(vtype&&VIEW==='value'){
      const its=F.itemsOf(g.docs).filter(it=>it.type===vtype);if(!its.length)continue;
      pl.append(el('div',{class:'yearhead'},g.label));
      const card=el('div',{class:'card'});for(const it of its)card.append(itemRow(it));pl.append(card);
      continue;
    }
    pl.append(el('div',{class:'yearhead'},g.label));
    for(const p of g.papers)pl.append(paperCard(p));
    for(const d of g.docs)pl.append(docCard(d));
  }
  paintSeen();paintFind();
  document.dispatchEvent(new Event('abhPainted'));
}
// Home leads with the newest paper itself: what it is, where it came from and the date on it, with the original a tap away.
function openOriginal(id,mime){return mime==='application/pdf'
  ?el('a',{class:'go',href:'/api/papers/'+id+'/original',target:'_blank',rel:'noopener'},'Open original')
  :el('button',{class:'go',type:'button',onclick:()=>viewPhoto(id)},'Open original')}
function recentCard(n){
  const P=REC.papers||[],added=id=>{const p=P.find(x=>x.id===id);return p?p.added:''};
  const c=[...REC.docs.map(d=>({d,at:added(d.paper)})),...P.filter(p=>p.status!=='confirmed').map(p=>({p,at:p.added}))].sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0];
  const card=el('div',{class:'card recent'},el('div',{class:'mute'},'Newest paper'));
  if(c&&c.d){const d=c.d,pp=P.find(x=>x.id===d.paper);
    if(pp&&pp.mime!=='application/pdf')card.append(el('img',{class:'thumb',alt:'',loading:'lazy',src:'/api/papers/'+pp.id+'/original'}));
    card.append(el('div',{class:'t'},d.title),el('div',{class:'mute'},d.facility||'Source not written'),el('div',{class:'mute'},'Date on the paper: '+(d.date||'Not written on the paper')));
    const acts=el('div',{class:'row'});if(pp)acts.append(openOriginal(pp.id,pp.mime));card.append(acts)}
  else if(c&&c.p){const p=c.p,pdf=p.mime==='application/pdf';
    if(!pdf)card.append(el('img',{class:'thumb',alt:'',loading:'lazy',src:'/api/papers/'+p.id+'/original'}));
    card.append(el('div',{class:'t'},pdf?'PDF, kept exactly as sent':'Photo, not checked yet'),
      el('div',{class:'mute'},p.from?'From '+(p.from.clinic||'a clinic'):'Photographed by you'),
      el('div',{class:'mute'},p.from&&p.from.date?'Date on the paper: '+p.from.date:'Added on '+fmt(p.added)),
      el('div',{class:'row'},openOriginal(p.id,p.mime)))}
  card.append(el('button',{class:'orig',type:'button',onclick:()=>tab('papers')},n>1?'See all '+n+' papers':'See the paper'));
  return card;
}
// After a paper from a clinic is added: whose papers it went to, and the original, exactly as sent.
function savedCard(){
  return el('div',{class:'card saved',role:'status'},el('b',{},'Saved to '+SAVED.name),
    el('div',{class:'mute'},'From '+(SAVED.clinic||'a clinic')+'. Kept exactly as sent.'),
    el('p',{class:'mute'},'At your next visit, scan the clinic’s check-in QR with your phone camera. You choose what to share.'),
    el('div',{class:'row'},openOriginal(SAVED.paper.id,SAVED.paper.mime),el('button',{class:'sec',type:'button',onclick:()=>{SAVED=null;paint()}},'OK')));
}
// Share just this one paper: the form opens with this paper picked and nothing else.
function shareOnly(id){
  if($('reviewCard').style.display!=='none')$('reviewBack').click();
  document.querySelectorAll('#docs input,#meShare,#toldShare,#clinicSave').forEach(c=>{c.checked=false});
  const cb=$('d-'+id);if(cb)cb.checked=true;
  tab('share');$('make').scrollIntoView({block:'start'});$('review').focus();
}
function docCard(d){
  const card=el('div',{class:'card'});
  const body=el('div',{style:'display:none'},resultRows(d));
  card.append(el('div',{},d.origin==='sample'?el('span',{class:'chip'},'SAMPLE'):el('span',{class:'chip'},'Checked by you')),el('div',{class:'t',style:'margin-top:6px'},d.title),el('div',{class:'mute'},d.facility+' · ',d.date||el('span',{},'No date on the paper')),
    el('button',{class:'orig',type:'button',onclick:e=>{const o=body.style.display==='none';body.style.display=o?'':'none';e.target.textContent=o?'Hide what it says':'See what it says'}},'See what it says'),
    d.paper?el('span',{},' · ',el('button',{class:'orig',type:'button',onclick:()=>viewPhoto(d.paper)},'See the photo')):'',
    el('div',{},el('button',{class:'sec',type:'button','data-acct':'',style:'margin-top:8px',onclick:()=>shareOnly(d.id)},'Share only this paper')),body,
    el('div',{},...deleteBox('/api/docs/'+d.id+'/delete',d.origin==='sample'?'Remove this SAMPLE page':'Delete this paper')));
  return card;
}
function paintForm(){
  const n=REC.docs.length;
  const person=REC.person,samePerson=person===SHARE_PERSON;
  const picked=new Map([...$('docs').querySelectorAll('input')].map(input=>[input.id,input.checked]));
  if(!samePerson){$('clinicSave').checked=false;$('meShare').checked=false;$('toldShare').checked=false;SHARE_PERSON=person}
  $('docs').replaceChildren();
  const told=STATED().length,details=hasDet();$('toldPick').style.display=told?'':'none';$('mePick').style.display=details?'':'none';
  $('noPapers').style.display=n||told||details?'none':'';$('create').disabled=!(n||told||details);
  REC.docs.forEach(d=>{const id='d-'+d.id,cb=el('input',{type:'checkbox',id});cb.checked=samePerson&&picked.get(id)===true;$('docs').append(el('label',{class:'opt',for:id},cb,el('span',{},d.title,el('br'),el('span',{class:'mute'},d.facility+' · ',d.date||el('span',{},'No date on the paper')))))});
}
async function setup(){
  REC=await api('/api/record');
  const mins=REC.testMode?[1,...REC.minutes]:REC.minutes;
  mins.forEach(m=>{const o=el('option',{value:m},LABEL[m]);if(m===15)o.selected=true;$('dur').append(o)});
  const picks=()=>({docs:REC.docs.filter(d=>$('d-'+d.id)&&$('d-'+d.id).checked).map(d=>d.id),
    stated:$('toldShare').checked&&STATED().length>0,details:$('meShare').checked&&hasDet()});
  $('review').onclick=()=>{
    const p=picks();
    if(!p.docs.length&&!p.stated&&!p.details){$('makeErr').textContent='Choose what to share.';return}
    $('makeErr').textContent='';$('reviewErr').textContent='';
    const m=+$('dur').value,items=[...p.docs.map(id=>{const d=REC.docs.find(x=>x.id===id);return d.title+' · '+(d.date||'No date on the paper')}),
      ...(p.details?['My details']:[]),...(p.stated?['Allergies you told Abhilekh']:[])];
    $('reviewBody').replaceChildren(shareReview({whose:personName(),items,
      who:'Anyone you show the code or link to, until it ends. The name you typed is only a label on your list; it does not lock the share to one person.',
      ends:LABEL[m]+' from now, about '+endsAt(m)+'. You can stop it sooner.',keep:$('clinicSave').checked}));
    $('reviewPin').append($('sharePinBox'),$('usePinInstead'));
    $('make').style.display='none';$('reviewCard').style.display='';$('reviewCard').scrollIntoView({block:'start'});$('create').focus({preventScroll:true});
  };
  const backToForm=()=>{$('review').after($('sharePinBox'));$('sharePinBox').after($('usePinInstead'));$('reviewCard').style.display='none';$('make').style.display=''};
  $('reviewBack').onclick=()=>{backToForm();$('review').focus()};
  $('create').onclick=async()=>{
    const p=picks();
    if(!p.docs.length&&!p.stated&&!p.details){backToForm();$('makeErr').textContent='Choose what to share.';return}
    $('reviewErr').textContent='';
    try{await post('/api/shares',{...p,allowClinicSave:$('clinicSave').checked,who:$('who').value.trim(),minutes:+$('dur').value,...await confirmAuth($('sharePin').value)});
      $('who').value='';$('sharePin').value='';$('clinicSave').checked=false;
      document.querySelectorAll('#docs input,#meShare,#toldShare').forEach(c=>{c.checked=false}); // the next share starts with nothing picked
      backToForm();await load();if(window.R2)R2.afterCreate()}
    catch(e){$('reviewErr').textContent=e.message;if(/Cancelled|PIN/.test(e.message)){PINMODE=true;shareMode()}}
  };
  paint();paintForm();
  await load();setInterval(()=>{if($('app').style.display!=='none')load()},10000); // pick up opens made on the doctor's phone
}
const GERR={expired:'That sign-in took too long or came from another browser. Try again.',cancelled:'Google sign-in was cancelled.',failed:'Google sign-in did not work. Try again in a few minutes.',unverified:'This Google account has no verified email, so it cannot be used.',noaccount:'No Abhilekh account uses this Google account yet. Choose Continue with Google to create one.'};
(async()=>{
  const q=new URLSearchParams(location.search);
  try{const o=await api('/api/auth/options');for(const i of ['googleBtn','orLine','googleReset'])$(i).style.display=o.google?'':'none';PK_ON=!!o.passkey;$('passkeyBtn').style.display=PK_ON&&PK_OK?'':'none'}catch(e){}
  if(q.get('gerr')){history.replaceState(null,'','/');showAuth();authErr(new Error(GERR[q.get('gerr')]||'Google sign-in did not work. Try again.'));return}
  if(q.get('g')==='1'){history.replaceState(null,'','/');
    try{const r=await post('/api/auth/google/ticket');TICKET=r.ticket;showAuth();
      $('pinIntro').textContent=r.isNew?'Welcome. Choose a 6-digit PIN. Google signs you in on any device; the PIN protects sharing.':'Set a new PIN. Other devices are signed out, and new shares wait 24 hours. You can still stop shares at once.';
      show('stepPin');$('pin1').focus()}catch(e){showAuth();authErr(e)}
    return}
  if(q.get('try')==='1'){history.replaceState(null,'','/');if(window.i18n&&!i18n.chosen())i18n.set('ne');return startGuest()} // abhilekh.org "See a sample first": straight to Parbati's SAMPLE record
  enter();
})();

// ---- PIN keypad: big number buttons, dots that fill, and the next step happens by itself at six digits ----
// The original <input> stays (hidden) so the rest of the page reads and writes its value as before.
const PADS={};
function pinpad(key,ids,labels,onDone,opts={}){
  const ins=ids.map($);
  const vd=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  let idx=0;
  const host=el('div',{class:'pad',tabindex:'0',role:'group','aria-label':'PIN entry'});
  const lab=el('div',{class:'plabel'}),dots=el('div',{class:'dots','aria-live':'polite'}),err=el('div',{class:'perr'});
  let show=false;
  const dot=[...Array(6)].map(()=>el('i'));dot.forEach(d=>dots.append(d));
  const eye=el('button',{type:'button',class:'eye','aria-label':'Show digits','aria-pressed':'false',onclick:()=>{show=!show;eye.setAttribute('aria-pressed',show);eye.setAttribute('aria-label',show?'Hide digits':'Show digits');eye.textContent=show?'\u{1F648}':'\u{1F441}';paint()}},'\u{1F441}');
  const row=el('div',{class:'boxrow'});row.append(dots,eye);
  const cur=()=>vd.get.call(ins[idx]);
  const paint=()=>{const v=cur(),n=v.length;px.value=v;dot.forEach((d,i)=>{d.classList.toggle('on',i<n);d.classList.toggle('now',i===n);d.textContent=i<n?(show?v[i]:'\u25CF'):''});lab.textContent=labels[idx];dots.setAttribute('aria-label',n+' of 6 digits')};
  ins.forEach(i=>{Object.defineProperty(i,'value',{get(){return vd.get.call(i)},set(v){vd.set.call(i,v);if(!String(v)&&ins.every(x=>!vd.get.call(x)))idx=0;paint()}});
    i.style.display='none';const l=document.querySelector('label[for="'+i.id+'"]');if(l)l.style.display='none'});
  const press=d=>{if(!/^\d$/.test(d)||cur().length>=6)return;vd.set.call(ins[idx],cur()+d);err.textContent='';paint();
    if(cur().length===6){if(idx<ins.length-1)setTimeout(()=>{idx++;paint()},180);else setTimeout(()=>onDone(api),180)}};
  const back=()=>{if(!cur()&&idx>0){idx--}vd.set.call(ins[idx],cur().slice(0,-1));err.textContent='';paint()};
  const px=el('input',{class:'pxin',type:'tel',inputmode:'numeric',pattern:'[0-9]*',autocomplete:'off',maxlength:'6','aria-label':'PIN, six digits'});
  dots.append(px);
  px.addEventListener('input',()=>{const v=px.value.replace(/\D/g,'').slice(0,6),c=cur();
    if(v.length>c.length)for(const d of v.slice(c.length))press(d);else if(v.length<c.length)back();px.value=cur()});
  px.addEventListener('keydown',e=>{if(e.key==='Backspace'&&!cur()&&idx>0){e.preventDefault();back()}});
  host.append(lab,row,err);
  ins[0].parentNode.insertBefore(host,(document.querySelector('label[for="'+ids[0]+'"]')||ins[0]));
  const api={goto(i){idx=i;paint();px.focus()},reset(msg){ins.forEach(i=>vd.set.call(i,''));idx=0;err.textContent=msg||'';paint();px.focus()},error(m){err.textContent=m||''},host};
  paint();PADS[key]=api;
  if(opts.hide)opts.hide.forEach(i=>{$(i).style.display='none'});
  return api;
}
const autoReset=(p,ms)=>setTimeout(()=>p.reset(),ms||900); // after an attempt: empty keypad again (a wrong PIN, or the screen has changed)
pinpad('welcome',['welcomePin'],['Your PIN'],p=>{$('welcomeBtn').click();autoReset(p)},{hide:['welcomeBtn']});
pinpad('login',['loginPin'],['Your PIN'],p=>{if(!$('phone').value.trim()){p.reset('Type your number or email first.');$('phone').focus();return}$('loginBtn').click();autoReset(p)},{hide:['loginBtn']});
pinpad('setpin',['pin1','pin2'],['Choose a 6-digit PIN','Type the same PIN again'],p=>{
  if($('pin1').value!==$('pin2').value){p.reset('The two PINs are not the same. Start again.');return}
  $('pinBtn').click();autoReset(p,1200)},{hide:['pinBtn']});
pinpad('pk',['pkPin'],['Your PIN, to turn it on'],p=>{$('pkOn').click();autoReset(p)},{hide:['pkOn']});
pinpad('share',['sharePin'],['Your PIN, to confirm'],()=>{});
pinpad('switch',['switchPin'],['Your PIN, to open these papers'],p=>{$('switchGo').click();autoReset(p)},{hide:['switchGo']});
pinpad('change',['oldPin','newPin1','newPin2'],['Your current PIN','Choose a new 6-digit PIN','Type the new PIN again'],p=>{
  if($('newPin1').value!==$('newPin2').value){$('newPin1').value=$('newPin2').value='';p.goto(1);p.error('The two new PINs are not the same. Type the new PIN again.');return}
  $('pinChange').click();autoReset(p,1200)},{hide:['pinChange']});

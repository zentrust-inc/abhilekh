// R4, connected (18 Dec 2026). Part 1: records back from the clinic ("Waiting for you"). Loaded after r3.js, and uses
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
  try{
    for(const pg of pkg.pages){
      const r=await fetch('/api/papers',{method:'POST',body:pg.blob,headers:{'content-type':pg.mime,'x-abhilekh-upload':'1','x-abhilekh-sha256':pg.sha256,
        'x-abhilekh-from':w.id,'x-abhilekh-from-clinic':encodeURIComponent(pkg.clinic),...(REC.person?{'x-abhilekh-person':REC.person}:{})}});
      if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(j.error||'Something went wrong.')}
    }
    await fetch('/api/handover/'+w.id+'/done',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
    wDrop(w.id);OPEN.delete(w.id);await load();
  }catch(e){msg.textContent=e.message;btn.disabled=false}
}
async function notMine(w,btn){
  btn.disabled=true;
  try{await fetch('/api/handover/'+w.id+'/done',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})}catch(e){}
  wDrop(w.id);OPEN.delete(w.id);paint();
}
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
    const who=REC.label||'Me',msg=el('div',{class:'mute'});
    const add=el('button',{class:'go',type:'button',onclick:e=>accept(w,p,e.target,msg)},'Add to my papers');
    box.append(pages,el('p',{class:'mute',style:'margin:8px 0 4px'},'It will be added to the papers of '+who+'. To add it for someone else, switch person first.'),
      add,el('button',{class:'orig',type:'button',onclick:e=>notMine(w,e.target)},'Not mine'),msg);
  });
  return box;
}
function home(hc){
  if(GUEST||!REC.docs)return;
  const ws=wGet();
  for(const w of ws.slice().reverse())hc.prepend(card(w));
}
window.R4={home,open,wGet};
})();

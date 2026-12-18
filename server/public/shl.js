// R4.4: a SMART Health Link opened with a phone camera. A health app or system that reads SMART Health Links reads the
// link itself; this page is for a person who has only a phone. With the passcode the patient told them, it opens the
// Patient Summary here, on this phone: as printed, under a watermark, with nothing to save. Every open is logged for
// the patient. The key is after "#" in the link, so it never reaches the server.
const $=id=>document.getElementById(id);
const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[n,v]of Object.entries(a))n.startsWith('on')?e.addEventListener(n.slice(2),v):e.setAttribute(n,v);k.forEach(x=>e.append(x));return e};
const fmt=iso=>new Date(iso).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('dragstart',e=>e.preventDefault());
const b64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
function watermark(text){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="470" height="200"><text x="20" y="115" transform="rotate(-24 235 100)" font-family="sans-serif" font-size="15" fill="rgba(160,18,18,0.16)">'+text.replace(/[<&>]/g,'')+'</text></svg>';
  document.body.append(el('div',{class:'wm','aria-hidden':'true',style:'background-image:url("data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'")'}));
}
// The link must be this site's own: nothing else is fetched.
function readLink(){
  const m=/^#shlink:\/([A-Za-z0-9_-]+)$/.exec(location.hash);if(!m)return null;
  let p;try{p=JSON.parse(new TextDecoder().decode(b64u(m[1])))}catch(e){return null}
  if(!p||typeof p.url!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(p.key||''))return null;
  let u;try{u=new URL(p.url)}catch(e){return null}
  if(u.origin!==location.origin||!/^\/shl\/[A-Za-z0-9_-]{43}$/.test(u.pathname))return null;
  return {path:u.pathname,key:p.key,exp:p.exp,label:p.label,flag:p.flag||''};
}
async function openJwe(jwe,k){
  const [prot,,iv,ct,tag]=jwe.split('.');
  const key=await crypto.subtle.importKey('raw',b64u(k),'AES-GCM',false,['decrypt']);
  const data=new Uint8Array([...b64u(ct),...b64u(tag)]);
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64u(iv),additionalData:new TextEncoder().encode(prot)},key,data);
  return JSON.parse(new TextDecoder().decode(plain));
}
const ended=t=>$('shl').replaceChildren(el('div',{class:'gone'},t,el('div',{class:'mute',style:'font-weight:400;margin-top:6px'},'Ask the patient for a new link.')));
// Shown as printed. Every line is built from fields; no text from the file is put in as HTML.
function show(ips){
  const all=new Map((ips.entry||[]).map(e=>[e.fullUrl,e.resource]));
  const comp=ips.entry&&ips.entry[0]&&ips.entry[0].resource;
  const pt=[...all.values()].find(r=>r.resourceType==='Patient');
  const ph=$('shl');ph.replaceChildren();
  watermark('Shared by the patient · opened '+fmt(new Date().toISOString()));
  ph.append(el('div',{class:'banner'},'Patient-provided records. Not institution-verified. May be incomplete.'));
  if(pt&&pt.name&&pt.name[0]&&pt.name[0].text)ph.append(el('h2',{},pt.name[0].text));
  if(comp&&comp.date)ph.append(el('div',{class:'mute'},'Shared by the patient on '+fmt(comp.date)));
  for(const s of (comp&&comp.section)||[]){
    const box=el('div',{class:'card'},el('b',{},s.title||''));
    const items=(s.entry||[]).map(x=>all.get(x.reference)).filter(Boolean);
    if(!items.length){const p=document.createElement('p');p.className='mute';p.textContent=(s.text&&s.text.div||'').replace(/<[^>]*>/g,'').trim();box.append(p)}
    for(const r of items){
      const row=el('div',{class:'res'});
      if(r.resourceType==='Observation'){
        const v=r.valueQuantity?String(r.valueQuantity.value)+(r.valueQuantity.unit?' '+r.valueQuantity.unit:''):r.valueString||'';
        row.append(el('div',{class:'t'},r.code&&r.code.text||''),el('div',{},v+(r.interpretation&&r.interpretation[0]?' '+r.interpretation[0].text:'')));
        if(r.referenceRange&&r.referenceRange[0])row.append(el('div',{class:'mute'},'Printed range: '+r.referenceRange[0].text));
      }else if(r.resourceType==='MedicationStatement'){
        row.append(el('div',{class:'t'},r.medicationCodeableConcept&&r.medicationCodeableConcept.text||''));
        if(r.dosage&&r.dosage[0])row.append(el('div',{},r.dosage[0].text));
      }else if(r.resourceType==='AllergyIntolerance'){
        row.append(el('div',{class:'t'},r.code&&r.code.text||''));
        if(r.reaction&&r.reaction[0])row.append(el('div',{},r.reaction[0].manifestation.map(m=>m.text).join(', ')));
      }
      for(const n of r.note||[])row.append(el('div',{class:'mute'},n.text));
      box.append(row);
    }
    ph.append(box);
  }
  ph.append(el('p',{class:'mute'},'The original papers stay with the patient in Abhilekh.'));
}
(()=>{
  const l=readLink();
  try{history.replaceState(null,'',location.pathname)}catch(e){} // the key leaves the address bar
  if(!l)return ended('This link is not valid.');
  if(l.exp&&Date.now()/1000>l.exp)return ended('This link has ended.');
  const ph=$('shl');
  const who=el('input',{type:'text',id:'who',maxlength:80,autocomplete:'name'});
  const pass=el('input',{type:'text',id:'pass',maxlength:32,autocomplete:'off',autocapitalize:'off',spellcheck:'false'});
  const msg=el('div',{class:'mute',role:'status'});
  const go=el('button',{class:'go',type:'button'},'Open');
  go.onclick=async()=>{
    if(!who.value.trim()){msg.textContent='Type your name. The patient sees who opened it.';return}
    go.disabled=true;msg.textContent='';
    try{
      const r=await fetch(l.path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({recipient:who.value.trim(),passcode:pass.value})});
      const j=await r.json().catch(()=>({}));
      if(r.status===401){msg.textContent=j.remainingAttempts?'Wrong passcode. '+j.remainingAttempts+' tries left.':'Wrong passcode. The link has stopped.';go.disabled=!j.remainingAttempts;return}
      if(!r.ok)return ended(r.status===404?'This link has ended.':j.error||'Something went wrong.');
      const f=(j.files||[])[0];if(!f||!f.embedded)return ended('Something went wrong.');
      show(await openJwe(f.embedded,l.key));
    }catch(e){msg.textContent='This link could not be opened. Ask the patient for a new link.';go.disabled=false}
  };
  ph.replaceChildren(el('h2',{},'A patient shared a summary with you'),
    el('p',{class:'mute'},'A health app or system that reads SMART Health Links can read this link directly. To read it here, type your name and the passcode the patient told you.'),
    el('label',{for:'who',class:'mute'},'Your name'),who,
    el('label',{for:'pass',class:'mute'},'Passcode from the patient'),pass,go,msg);
})();

const $=id=>document.getElementById(id);
const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[n,v]of Object.entries(a))n.startsWith('on')?e.addEventListener(n.slice(2),v):e.setAttribute(n,v);k.forEach(x=>e.append(x));return e};
const fmt=iso=>new Date(iso).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function watermark(text){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="470" height="200"><text x="20" y="115" transform="rotate(-24 235 100)" font-family="sans-serif" font-size="15" fill="rgba(160,18,18,0.16)">'+text.replace(/[<&>]/g,'')+'</text></svg>';
  document.body.append(el('div',{class:'wm','aria-hidden':'true',style:'background-image:url("data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'")'}));
}
// No saving: no right-click or long-press menu, no dragging an image out, no printing (style.css hides the page in print).
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('dragstart',e=>e.preventDefault());
// R2.1: one message when a share ends, however it ended, with the reason under it.
function ended(state){
  $('doctor').replaceChildren(el('div',{class:'gone'},'This share has ended.',
    el('div',{class:'mute',style:'font-weight:400;margin-top:6px'},state==='revoked'?'The patient stopped it.':'Time ran out.'),
    el('div',{class:'mute',style:'font-weight:400;margin-top:6px'},'Ask the patient for a new link.')));
}
(async()=>{
  const ph=$('doctor');ph.replaceChildren();
  const id=location.pathname.split('/').pop();
  const r=await fetch('/api/s/'+id);const j=await r.json().catch(()=>({}));
  if(r.status===404||r.status===429){ph.append(el('div',{class:'gone'},'This link is not valid.',el('div',{class:'mute',style:'font-weight:400;margin-top:6px'},'Ask the patient for a new link.')));return}
  if(r.status===410)return ended(j.state);
  // PRD v2.1 FR-064A: watermark on, no download. The watermark names who shared it and when it was opened;
  // it lies over every page and every crop of the original. Saving, dragging and printing are switched off.
  watermark('Shared by the patient · opened '+fmt(new Date().toISOString()));
  ph.append(el('div',{class:'banner'},'Patient-provided records. Not institution-verified. May be incomplete.'));
  const left=el('div',{class:'mute'});ph.append(left);
  const tick=()=>{const ms=Date.parse(j.expires)-Date.now();
    if(ms<=0)return ended('expired');
    left.textContent='Patient-confirmed record · visible for '+Math.ceil(ms/60000)+' more minute'+(Math.ceil(ms/60000)>1?'s':'')+' (until '+fmt(j.expires)+')';setTimeout(tick,15000)};
  tick();
  // Who looked (R2.6): every 30 seconds the page tells Abhilekh it is still open, so the patient sees for how long.
  // Nothing about the doctor or the phone is sent. If the patient stopped the share, the page ends at once.
  const seen=()=>{if(!j.open)return;fetch('/api/s/'+id+'/seen',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({open:j.open})}).then(x=>{if(x.status===410)x.json().then(b=>ended(b.state)).catch(()=>ended('expired'))}).catch(()=>{})};
  const beat=setInterval(seen,30000);
  addEventListener('pagehide',()=>{clearInterval(beat);seen()});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')seen()});
  // Details told by the patient (date of birth as typed; sex; never an age): only if she included
  // them; never turned into an age; shown apart from the papers, as not from a paper.
  if(j.details){
    const d=j.details,c=el('div',{class:'card told',style:'margin-top:10px'});
    c.append(el('h2',{},'Patient details'),el('div',{class:'mute'},'Told by the patient · not from a paper'));
    if(d.dob)c.append(el('div',{class:'res'},'Date of birth, as typed by the patient: '+d.dob+' '+d.calendar));
    if(d.sex)c.append(el('div',{class:'res'},'Sex: '+({female:'Female',male:'Male',other:'Other'}[d.sex]||d.sex)));
    ph.append(c);
  }
  // R2.1: what a doctor checks first, on top. Allergies the patient told (never from a paper), then every medicine as
  // written on the shared papers, newest paper date as written. Each medicine still has its own line further down.
  const told=(j.stated&&j.stated.allergies)||[],meds=j.docs.flatMap(d=>(d.medicines||[]).map(m=>({m,d})));
  if(told.length||meds.length){
    const c=el('div',{class:'card first',style:'margin-top:10px'});c.append(el('h2',{},'Allergies and medicines'));
    c.append(el('h3',{},'Allergies'),el('div',{class:'mute'},'Told by the patient · not from a paper'));
    if(!told.length)c.append(el('div',{class:'mute'},'The patient did not include allergies in this share.'));
    for(const a of told)c.append(el('div',{class:'res'},el('div',{class:'t'},a.substance),
      a.reaction?el('div',{class:'mute'},'What happened, in the patient\u2019s words: '+a.reaction):'',el('div',{class:'mute'},'Entered by the patient on '+fmt(a.added))));
    c.append(el('h3',{},'Medicines, as written on the shared papers'));
    if(!meds.length)c.append(el('div',{class:'mute'},'No medicines on the shared papers.'));
    for(const {m,d} of meds)c.append(el('div',{class:'res'},el('div',{class:'t'},m.as_written),el('div',{class:'mute'},[m.dose,m.duration,d.date_as_written||'No date on the paper',d.facility].filter(Boolean).join(' · '))));
    ph.append(c);
  }
  for(const d of j.docs){
    const c=el('div',{class:'card',style:'margin-top:10px'});
    c.append(el('h2',{},d.title),el('div',{class:'mute'},[d.facility,d.patient,d.date_as_written||(d.origin==='photo'?'No date on the paper':'')].filter(Boolean).join(' · ')));
    if(d.clinician)c.append(el('div',{class:'mute'},'Doctor, as written: '+d.clinician));
    // every line links to where it stands on the original page (the image is the record)
    const orig=(img,what,parent)=>{if(!img)return;const im=el('img',{class:'crop',src:img,alt:'Region of the original page for '+what,style:'display:none',draggable:'false'});parent.append(el('button',{class:'orig',onclick:()=>{im.style.display=im.style.display==='none'?'block':'none'}},'See the original: '+what),im)};
    if(d.origin==='photo'){orig(d.date_img,'the date',c);orig(d.facility_img,'the clinic',c);orig(d.clinician_img,'the doctor',c)}
    d.results.forEach(r=>{
      const row=el('div',{class:'res'});
      row.append(el('div',{class:'t'},r.test),el('div',{class:'v'},r.value+' ',el('span',{class:'u'},r.unit||''),r.flag?el('span',{class:'flag',title:'printed on the paper'},r.flag):''));
      row.append(el('div',{class:'mute'},'Printed range: '+(r.range||'—')+(r.flag?' · flag printed on the paper: '+r.flag:'')));
      if(r.img){const im=el('img',{class:'crop',src:r.img,alt:'Region of the original page for '+r.test,style:'display:none',draggable:'false'});row.append(el('button',{class:'orig',onclick:()=>{im.style.display=im.style.display==='none'?'block':'none'}},'See the original'),im)}
      else row.append(el('div',{class:'mute'},'Original region not found; see the whole page.'));
      c.append(row)});
    for(const m of d.medicines||[]){const row=el('div',{class:'res'});const r=m.register,sp=medline.split(m.as_written),form=medline.form(r,sp),gen=medline.generic(r);
      row.append(el('div',{class:'t'},sp.name||m.as_written),el('div',{class:'mute'},'As written: '+m.as_written));
      if(form)row.append(el('div',{class:'mute'},'Form: '+form));
      if(gen)row.append(el('div',{class:'mute'},'Generic (DDA register): '+gen));
      if(m.dose)row.append(el('div',{class:'mute'},'How often: '+m.dose));
      if(m.duration)row.append(el('div',{class:'mute'},'How long: '+m.duration));
      if(r&&!r.mixed){const p=r.products[0];row.append(el('div',{class:'mute'},'DDA register: '+[p.registered,p.manufacturer].filter(Boolean).join(' · ')+(p.valid?'':' · registration lapsed')))}
      else if(r&&r.mixed)row.append(el('div',{class:'mute'},'DDA register: several products share this name'));
      // not on the register: said plainly, so a doctor never takes the line as checked (same words as the patient's screen)
      if(!r&&m.dda==='not_found')row.append(el('div',{class:'mute'},'Not found on the DDA register: shown as written.'));
      if(m.img){const im=el('img',{class:'crop',src:m.img,alt:'Region of the original page for '+m.as_written,style:'display:none',draggable:'false'});row.append(el('button',{class:'orig',onclick:()=>{im.style.display=im.style.display==='none'?'block':'none'}},'See the original'),im)}
      else if(d.origin==='photo')row.append(el('div',{class:'mute'},'Original region not found; see the whole page.'));
      c.append(row)}
    if(d.origin==='photo'){ // the whole original, under the same watermark; asked for, not loaded by itself
      const big=el('img',{class:'crop',alt:'The whole original page',style:'display:none',draggable:'false'});
      c.append(el('button',{class:'orig',onclick:e=>{if(!big.src)big.src='/api/s/'+id+'/original/'+d.id;const o=big.style.display==='none';big.style.display=o?'block':'none';e.target.textContent=o?'Hide the whole original':'See the whole original page'}},'See the whole original page'),big);
    }
    ph.append(c);
  }
  ph.append(el('p',{class:'mute'},'Only what the paper says: value, unit, printed range and any printed flag. Abhilekh gives no advice.'));
})();

// R3.2 (18 Dec 2026): the volunteer page for the Abhilekh team. Counts per volunteer per month, and a printable sheet.
// Rules it keeps: no resident's name, number or paper appears here; the volunteer gets no access to any record; the
// sheet gives no advice and makes no promise about health.
(function(){
const $=id=>document.getElementById(id);
const el=(t,a={},...k)=>{const e=document.createElement(t);for(const[x,v]of Object.entries(a)){if(x.startsWith('on'))e[x]=v;else e.setAttribute(x,v)}for(const c of k)e.append(c);return e};
const api=async(p,o)=>{const r=await fetch(p,o);const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.error||'Something went wrong.');e.status=r.status;throw e}return j};
const monthName=m=>{const[y,mo]=m.split('-');return new Date(Date.UTC(+y,+mo-1,15)).toLocaleString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'})};
const link=code=>location.origin+'/?v='+encodeURIComponent(code);
const qr=url=>{const q=qrcode(0,'M');q.addData(url);q.make();return q.createSvgTag({cellSize:6,margin:2,scalable:true})};

function paint(d){
  $('adminMsg').textContent='';$('adminBody').style.display='';
  const months=[d.thisMonth,...d.months.filter(m=>m!==d.thisMonth)].slice(0,6);
  const t=el('table',{class:'vtable'});
  t.append(el('tr',{},el('th',{},'Number'),el('th',{},'Name'),...months.map(m=>el('th',{},monthName(m))),el('th',{},'Set up'),el('th',{},'Counted'),el('th',{},'')));
  for(const v of d.volunteers)t.append(el('tr',{},el('td',{},el('b',{},v.code)),el('td',{},v.name),...months.map(m=>el('td',{},String(v.months[m]||0))),
    el('td',{},String(v.setUp)),el('td',{},String(v.counted)),el('td',{},el('button',{class:'orig',type:'button',onclick:()=>print(v)},'Print sheet'))));
  $('vTable').replaceChildren(d.volunteers.length?t:el('p',{class:'mute'},'No volunteers yet.'));
}
// The one-page Nepali how-to sheet. The resident scans it with their OWN phone.
function print(v){
  const url=link(v.code);
  const s=$('sheet');s.replaceChildren();
  const q=el('div',{class:'sqr'});q.innerHTML=qr(url);
  s.append(el('h1',{},'अभिलेख'),el('p',{class:'sub'},'तपाईंका स्वास्थ्य कागज, तपाईंकै फोनमा'),q,
    el('p',{class:'surl'},url.replace(/^https?:\/\//,'')),
    el('ol',{},
      el('li',{},'आफ्नै फोनको क्यामेराले माथिको QR स्क्यान गर्नुहोस्।'),
      el('li',{},'आफ्नो मोबाइल नम्बर हाल्नुहोस्। SMS मा आएको कोड हाल्नुहोस्।'),
      el('li',{},'आफ्नै ६ अङ्कको PIN बनाउनुहोस्। यो PIN कसैलाई नभन्नुहोस्, स्वयंसेविकालाई पनि होइन।'),
      el('li',{},'पहिलो कागजको फोटो खिच्नुहोस्।'),
      el('li',{},'बाँकी कुरा एपको “सुरु गर्दै” भागले देखाउँछ।')),
    el('p',{class:'snote'},'स्वयंसेविकाले तपाईंका कागज हेर्न सक्नुहुन्न। तपाईंका कागज तपाईंकै खातामा रहन्छन्। अभिलेखले कुनै सल्लाह दिँदैन।'),
    el('p',{class:'scode'},'स्वयंसेविका नम्बर ',el('b',{},v.code)));
  window.print();
}
async function load(){
  try{paint(await api('/api/admin'))}
  catch(e){$('adminMsg').textContent=e.status===401?'Sign in on the Abhilekh app first, then open this page again.':e.message;
    if(e.status===401)$('adminMsg').append(' ',el('a',{href:'/'},'Open Abhilekh'))}
}
$('vAdd').onclick=async()=>{$('vErr').textContent='';
  try{paint(await api('/api/admin/volunteers',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:$('vName').value})}));$('vName').value=''}
  catch(e){$('vErr').textContent=e.message}};
load();
})();

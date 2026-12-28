// R5, ask my papers (28 Dec 2026): one microphone. She asks; the page shows, and the phone says, the lines of her checked
// papers that answer, exactly as printed, with the photo one tap away. The question is understood in ask.js, on the phone.
//
// About the microphone: the phone's own speech service turns the voice into words. On most phones that service belongs to
// the browser's maker (Google, Apple), and the sound goes to them. Abhilekh never receives or keeps the sound. The page
// says this before the first use, and typing always works instead.
(function(){
const A=window.abkAsk,S=window.abkSpeak,ne=()=>!!(window.i18n&&window.i18n.lang()==='ne');
const SR=window.SpeechRecognition||window.webkitSpeechRecognition||null,KEY='abhMicTold';
const told=()=>{try{return localStorage.getItem(KEY)==='1'}catch(e){return false}};
let rec=null,SHOWN='';
const out=()=>$('askOut');
const card=(...k)=>{const c=el('div',{class:'card asked',role:'region','aria-label':'Answer from your papers'},...k);out().replaceChildren(c);return c};
const clear=()=>{if(out())out().replaceChildren();SHOWN=''};
const nameNow=()=>REC.label||'';

function paint(q,o={},aloud=false){
  const a=A.answer(q,{docs:REC.docs,papers:REC.papers,stated:REC.stated,label:REC.label,person:REC.person,people:REC.people},NOWY,bsOrder(),o);
  SHOWN=q;$('findIn').value='';$('askGo').style.display='none';paintFind();
  const c=card(el('div',{class:'mute'},'You asked'),el('div',{class:'askq','data-q':''},q));
  if(REC.voice&&window.speechSynthesis)c.append(el('button',{class:'say',type:'button',onclick:()=>R2.speak(A.words(a,ne()?'ne':'en',S))},'\u{1F50A}',el('span',{},' Read aloud')));
  if((REC.people||[]).length>1&&nameNow())c.append(el('div',{class:'mute'},'From the papers of '+nameNow()));
  if(a.kind==='person'){
    c.append(el('p',{},'This looks like a question about someone else. Only the papers open now can answer.'),
      el('div',{class:'row'},(REC.people||[]).length>1?el('button',{class:'go',type:'button',style:'margin-top:0',onclick:()=>{tab('home');$('personBtn').click()}},'Open another person\u2019s papers'):'',
      el('button',{class:'sec',type:'button',onclick:()=>paint(q,{here:true})},'Answer from the papers open now')));
  }else if(a.kind==='unknown'){
    c.append(el('p',{},'No test or medicine name was found in the question.'),el('p',{class:'mute'},'Say or type the name as it is printed on the paper, for example HbA1c.'));
  }else if(a.kind==='allergies'){
    c.append(el('div',{class:'mute'},'Told by you · not from a paper'));
    for(const x of a.allergies)c.append(el('div',{class:'res'},el('div',{class:'t'},x.substance),x.reaction?el('div',{},x.reaction):''));
    c.append(el('p',{class:'mute'},a.allergies.length?'Abhilekh does not read allergies from papers yet. Look at the photos too.':'None told by you. Abhilekh does not read allergies from papers yet, so look at the photos too.'));
  }else for(const g of a.groups){
    if(a.groups.length>1)c.append(el('div',{class:'pinhead'},g.said));
    if(!g.items.length){c.append(el('p',{},'Not found on your checked papers.'));continue}
    c.append(el('div',{class:'mute'},g.order==='newest'?'From the newest paper that shows it, by the date on the paper':'Every line that shows it, newest paper first'));
    for(const it of g.items)c.append(itemRow(it));
    if(g.undated&&g.order==='newest')c.append(el('p',{class:'mute'},'Some papers that show it have no date Abhilekh can put in order. They may be newer.'));
    if(g.total>g.items.length)c.append(el('button',{class:'orig',type:'button',onclick:()=>paint(q,{...o,every:true})},'See every one'));
  }
  if(a.medicines&&a.groups[0].items.length)c.append(el('p',{class:'mute'},'This is what that paper says. Abhilekh does not know which medicines are taken now.'));
  if(a.judge&&a.kind==='lines')c.append(el('p',{},'Abhilekh shows what the paper says. It does not say what a result means.'));
  if(a.waiting&&a.kind!=='person')c.append(el('p',{class:'mute'},a.waiting===1?'1 paper is not checked yet, so it was not looked at.':a.waiting+' papers are not checked yet, so they were not looked at.'));
  c.append(el('button',{class:'orig',type:'button',onclick:()=>{clear();$('findIn').focus()}},'Clear the answer'));
  if(aloud)R2.speak(A.words(a,ne()?'ne':'en',S));
}

const typed=note=>{tab('papers');if(note)card(el('p',{},note));$('findIn').focus();$('findCard').scrollIntoView({block:'start'})};
const WHY={'not-allowed':'The microphone is not allowed. Allow it in the browser\u2019s settings, or type the question.','service-not-allowed':'This phone does not turn speech into words here. Type the question, or use the microphone on the phone\u2019s keyboard.',
  'language-not-supported':'This phone does not understand spoken Nepali here. Type the question, or use the microphone on the phone\u2019s keyboard.',
  network:'Speaking needs internet. Type the question instead.','no-speech':'Nothing was heard. Tap the microphone and speak again.','audio-capture':'No microphone was found. Type the question instead.'};
function listen(){
  if(rec){rec.stop();return}
  if(!SR)return typed('This phone does not turn speech into words here. Type the question, or use the microphone on the phone\u2019s keyboard.');
  if(!told())return explain();
  tab('papers');$('findCard').scrollIntoView({block:'start'});
  try{speechSynthesis.cancel()}catch(e){}
  const r=rec=new SR();r.lang=ne()?'ne-NP':'en-IN';r.interimResults=true;r.maxAlternatives=3;r.continuous=false;
  const heard=el('div',{class:'askq'},'');let got=false,bad='';
  card(el('b',{},'Listening\u2026'),el('div',{class:'mute'},'Ask for a test or a medicine by its name.'),heard,el('button',{class:'sec',type:'button',onclick:()=>{bad='stopped';r.abort()}},'Stop listening'));
  on(true);
  r.onresult=e=>{
    const last=e.results[e.results.length-1];heard.textContent=last[0].transcript;
    if(!last.isFinal)return;
    got=true;
    // the phone gives up to three hearings: the first one that names something on her papers, otherwise the first
    const all=[...last].map(x=>String(x.transcript||'').trim().slice(0,200)).filter(Boolean);
    const known=all.find(t=>A.answer(t,{docs:REC.docs,papers:[],label:REC.label,person:REC.person,people:REC.people},NOWY,bsOrder()).kind!=='unknown');
    if(all.length)paint(known||all[0],{},true);
  };
  r.onerror=e=>{bad=bad||e.error||'other'};
  r.onend=()=>{rec=null;on(false);if(got)return;if(bad==='stopped')return clear();card(el('p',{},WHY[bad]||WHY['no-speech']))};
  try{r.start()}catch(e){rec=null;on(false);card(el('p',{},WHY['service-not-allowed']))}
}
function on(x){document.querySelectorAll('[data-ask]').forEach(b=>{b.classList.toggle('on',x);b.setAttribute('aria-pressed',String(x))})}
function explain(){
  tab('papers');$('findCard').scrollIntoView({block:'start'});
  card(el('b',{},'Before you speak'),
    el('p',{},'Your phone\u2019s own speech service turns your voice into words. The sound may go to the company that makes the browser, such as Google or Apple. It does not come to Abhilekh, and Abhilekh keeps none of it.'),
    el('div',{class:'row'},el('button',{class:'go',type:'button',style:'margin-top:0',onclick:()=>{try{localStorage.setItem(KEY,'1')}catch(e){}if(told())listen();else typed('Type the question here.')}},'Speak'),
      el('button',{class:'sec',type:'button',onclick:()=>{clear();typed()}},'Type instead')));
}
// The search box answers a typed question when Enter or Ask is pressed. A plain name still searches as she types.
const ask=()=>{const q=$('findIn').value.trim();if(q)paint(q)};
$('findIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();ask()}});
$('findIn').addEventListener('input',()=>{if($('findIn').value.trim())clear();$('askGo').style.display=$('findIn').value.trim().includes(' ')?'':'none'});
$('askGo').onclick=()=>{ask()};
document.querySelectorAll('[data-ask]').forEach(b=>b.onclick=listen);
// An answer belongs to the person whose papers were open. After a switch, a delete or a sign-out it must not stay.
let WHO=null;
document.addEventListener('abhPainted',()=>{const w=REC.person+'|'+(REC.docs||[]).map(d=>d.id).join();if(WHO!==null&&w!==WHO)clear();WHO=w});
window.R5={paint,listen,clear,shown:()=>SHOWN};
})();

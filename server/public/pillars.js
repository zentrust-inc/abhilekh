// Four Pillars of Well-being (decided 5 Dec 2026): the patient's own reflection on the past four weeks.
// One question per screen. The 1 to 5 answer comes first; only then the matching list opens (1-2 circumstances: one,
// 3 what varies: up to three, 4-5 what sustains it: one). Every list also offers "Something else" (own words),
// "I'm not sure" and "Prefer to skip". A note in her own words after each pillar. Nothing is scored, compared between
// pillars or interpreted: the reflection shows her own answers back to her. It stays in her record; no share includes it.
// Text comes from /pillars.json in English and Nepali; the language switch decides which is large and which is small.
(function(){
let BANK=null,STEP=0,ANS={},NOTES={},VIEW='home',OPEN=null;
const ne=()=>window.i18n&&window.i18n.lang()==='ne';
const T=o=>o?(ne()?o.ne:o.en):'';
const U=o=>o?(ne()?o.en:o.ne):''; // the other language, small
const L=(en,np)=>ne()?np:en;
const both=(o,big='pq',small='mute')=>[el('div',{class:big,'data-pil':''},T(o)),el('div',{class:small,'data-pil':''},U(o))];
const box=()=>$('pilView');
// i18n translates English lines it knows; these lines are already in the chosen language, so keep them as written.
const keep=n=>{n.setAttribute('translate','no');return n};

async function bank(){if(!BANK)BANK=await (await fetch('/pillars.json')).json();return BANK}
const steps=()=>{const out=[];for(const p of BANK.pillars){for(const q of BANK.questions)if(q.pillar===p.key)out.push({q});out.push({note:p})}return out};
const bandOf=s=>{for(const[k,b]of Object.entries(BANK.bands))if(b.scores.includes(s))return k;return null};
const scaleLabel=s=>BANK.scale.find(x=>x.value===s);
const RECS=()=>REC.reflections||[];
const dateOf=iso=>new Date(iso).toLocaleDateString([],{day:'numeric',month:'short',year:'numeric'});

function home(){
  VIEW='home';const b=box();if(!b)return;b.replaceChildren();
  b.append(keep(el('div',{class:'card'},
    el('h1',{},T(BANK.name)),el('div',{class:'mute'},U(BANK.name)),
    el('p',{style:'margin:10px 0 4px'},T(BANK.intro)),el('p',{class:'mute',style:'margin:0'},U(BANK.intro)),
    el('p',{class:'mute',style:'margin:10px 0 0'},L('Your own reflection. It stays in your record and no share includes it. Do it whenever you choose.','यो तपाईंको आफ्नै चिन्तन हो। यो तपाईंको अभिलेखमै रहन्छ, कुनै सेयरमा जाँदैन। जहिले मन लाग्छ, त्यही बेला गर्नुहोस्।')),
    el('button',{class:'go',type:'button',onclick:start},L('Start · 12 questions','सुरु गर्नुहोस् · १२ प्रश्न')))));
  if(RECS().length){
    b.append(keep(el('h2',{style:'margin-top:6px'},L('Your reflections','तपाईंका चिन्तनहरू'))));
    for(const r of RECS())b.append(keep(el('button',{class:'card',type:'button',style:'width:100%;text-align:left;font-weight:400;color:var(--ink)',onclick:()=>report(r)},
      el('b',{},dateOf(r.at)),el('div',{class:'mute'},answered(r)+' / 12 '+L('answered','उत्तर दिइयो')))));
  }
}
const answered=r=>Object.values(r.answers).filter(a=>!a.skipped).length;

function start(){ANS={};NOTES={};STEP=0;VIEW='ask';ask()}

function ask(){
  const b=box();b.replaceChildren();VIEW='ask';
  const S=steps(),s=S[STEP];
  const pillar=BANK.pillars.find(p=>p.key===(s.q?s.q.pillar:s.note.key));
  const qn=S.slice(0,STEP+1).filter(x=>x.q).length;
  const head=keep(el('div',{class:'pilhead'},
    el('button',{class:'orig',type:'button',onclick:()=>{if(STEP===0)return leave();STEP--;ask()}},'‹ '+L('Back','पछाडि')),
    el('span',{class:'mute'},s.q?qn+' / 12 · '+T(pillar.title):T(pillar.title)),
    el('button',{class:'orig',type:'button',onclick:leave},L('Stop','रोक्नुहोस्'))));
  const bar=el('div',{class:'pilbar'});for(let i=0;i<S.length;i++)bar.append(el('i',{class:i<=STEP?'on':''}));
  b.append(head,bar);
  if(s.note)return askNote(b,s.note);
  const q=s.q,a=ANS[q.id]||(ANS[q.id]={});
  const card=keep(el('div',{class:'card'}));
  card.append(el('div',{class:'mute'},T(BANK.window)+' · '+T(q.occasion)),...both(q.core,'pq big'));
  const scale=el('div',{class:'pscale',role:'radiogroup','aria-label':T(q.core)});
  for(const x of BANK.scale)scale.append(el('button',{type:'button',role:'radio','aria-checked':String(a.score===x.value),class:'pscore'+(a.score===x.value?' on':''),onclick:()=>{if(a.score!==x.value){const was=a.score&&bandOf(a.score);a.score=x.value;delete a.not_applicable;delete a.skipped;if(bandOf(x.value)!==was){a.picks=[];delete a.other}}ask()}},
    el('span',{class:'pn'},String(x.value)),el('span',{},T(x)),el('span',{class:'mute'},U(x))));
  card.append(scale);
  if(q.not_applicable)card.append(el('button',{type:'button',class:'pna'+(a.not_applicable?' on':''),onclick:()=>{const on=!a.not_applicable;for(const k in a)delete a[k];if(on)a.not_applicable=true;ask()}},T(q.not_applicable)));
  b.append(card);
  if(a.score)b.append(follow(q,a));
  b.append(keep(el('div',{class:'row'},
    el('button',{class:'sec',type:'button',onclick:()=>{for(const k in a)delete a[k];a.skipped=true;next()}},L('Skip this question','यो प्रश्न छोड्नुहोस्')),
    el('button',{class:'go',type:'button',style:'margin-top:0',onclick:next},L('Next','अर्को')))));
  scrollTo(0,0);
}

function follow(q,a){
  const band=bandOf(a.score),list=q.bands[band],limit=list.select==='up_to_3'?3:1;
  a.picks=a.picks||[];
  const card=keep(el('div',{class:'card pfollow'}));
  card.append(el('div',{class:'mute'},T(BANK.bands[band].label)),...both(list.prompt,'pq'));
  const alone=k=>{const c=/^c\d+$/.test(k)?list.choices[+k.slice(1)]:BANK.always.find(x=>x.key===k);return !!(c&&c.exclusive)};
  const toggle=k=>{
    const i=a.picks.indexOf(k);
    if(i>=0)a.picks.splice(i,1);
    else if(alone(k)||a.picks.some(alone))a.picks=[k];
    else if(limit===1)a.picks=[k];
    else if(a.picks.length<limit)a.picks.push(k);
    if(!a.picks.includes('something_else'))delete a.other;
    ask();
  };
  const opt=(k,o)=>el('button',{type:'button',class:'pchoice'+(a.picks.includes(k)?' on':''),'aria-pressed':String(a.picks.includes(k)),onclick:()=>toggle(k)},el('span',{},T(o)),el('span',{class:'mute'},U(o)));
  list.choices.forEach((c,i)=>card.append(opt('c'+i,c)));
  for(const x of BANK.always)card.append(opt(x.key,x));
  if(a.picks.includes('something_else')){
    const t=el('textarea',{rows:'2',maxlength:'300','aria-label':L('In your own words','आफ्नै शब्दमा'),placeholder:L('In your own words (optional)','आफ्नै शब्दमा (इच्छा भए)')});
    t.value=a.other||'';t.oninput=()=>{a.other=t.value};card.append(t);
  }
  if(limit===3)card.append(el('div',{class:'mute'},L('Up to three','बढीमा तीनवटा')+' · '+a.picks.filter(k=>!alone(k)).length+' / 3'));
  return card;
}

function askNote(b,p){
  const t=el('textarea',{rows:'4',maxlength:'1000','aria-label':T(BANK.pillar_note)});t.value=NOTES[p.key]||'';t.oninput=()=>{NOTES[p.key]=t.value};
  b.append(keep(el('div',{class:'card'},el('div',{class:'mute'},T(p.title)+' · '+L('optional','इच्छा भए')),...both(BANK.pillar_note,'pq'),t,
    el('div',{class:'mute',style:'margin-top:6px'},L('Only for you to ponder. It is not scored.','केवल तपाईंले मनन गर्नका लागि। यसको अङ्क हुँदैन।')))));
  const last=STEP===steps().length-1;
  b.append(keep(el('div',{class:'row'},el('button',{class:'go',type:'button',style:'margin-top:0',onclick:last?finish:next},last?L('Finish and keep','सकेर राख्नुहोस्'):L('Next','अर्को')))));
  const err=el('div',{class:'mute',id:'pilErr',style:'margin-top:6px;color:#a01212'});b.append(err);
  scrollTo(0,0);
}

function next(){STEP++;ask()}
function leave(){if(Object.keys(ANS).length&&!confirm(L('Stop now? These answers are not kept.','अहिले रोक्ने? यी उत्तर राखिँदैनन्।')))return;home()}

async function finish(){
  const answers={};
  for(const q of BANK.questions){const a=ANS[q.id]||{};
    if(a.not_applicable)answers[q.id]={not_applicable:true};
    else if(a.score)answers[q.id]={score:a.score,picks:a.picks||[],...(a.other?{other:a.other}:{})};
    else answers[q.id]={skipped:true};}
  try{REC=await post('/api/reflections',{answers,notes:NOTES});report(RECS()[0])}
  catch(e){const x=$('pilErr');if(x)x.textContent=e.message}
}

// The reflection shown back: her adaptive answers first, grouped by pillar in the fixed order, each with the rating that
// opened it. No totals, no averages, no comparison between pillars, no advice.
function report(r){
  VIEW='report';OPEN=r.id;const b=box();b.replaceChildren();
  b.append(keep(el('div',{class:'pilhead'},el('button',{class:'orig',type:'button',onclick:home},'‹ '+L('All reflections','सबै चिन्तन')),el('span',{class:'mute'},dateOf(r.at)))));
  b.append(keep(el('h1',{},L('Your reflection','तपाईंको चिन्तन'))),keep(el('p',{class:'sub'},T(BANK.window)+' · '+L('Your own answers, as you gave them.','तपाईंले दिनुभएका उत्तर, जस्ताको तस्तै।'))));
  let any=false;
  for(const p of BANK.pillars){
    const card=keep(el('div',{class:'card'}));card.append(el('h2',{},T(p.title)));
    for(const q of BANK.questions.filter(x=>x.pillar===p.key)){
      const a=r.answers[q.id]||{skipped:true};
      const line=el('div',{class:'pres'});line.append(el('div',{class:'t'},T(q.title)));
      if(a.skipped){line.append(el('div',{class:'mute'},L('Skipped','छोडियो')));card.append(line);continue}
      if(a.not_applicable){line.append(el('div',{class:'mute'},T(q.not_applicable)));card.append(line);continue}
      line.append(el('div',{},L('You rated this','तपाईंले दिनुभएको उत्तर')+': “'+T(scaleLabel(a.score))+'”'));
      const list=q.bands[a.band]||q.bands[bandOf(a.score)];
      const picked=(a.picks||[]).filter(k=>!['not_sure','skip'].includes(k));
      if(picked.length){any=true;
        line.append(el('div',{class:'mute',style:'margin-top:4px'},T(list.prompt)));
        const ul=el('ul',{class:'log'});
        for(const k of picked){
          if(k==='something_else')ul.append(el('li',{},a.other?'“'+a.other+'”':T(BANK.always.find(x=>x.key===k))));
          else{const c=list.choices[+k.slice(1)];if(c)ul.append(el('li',{},'“'+T(c)+'”'))}
        }
        line.append(ul);
      }
      card.append(line);
    }
    if(r.notes&&r.notes[p.key]){any=true;card.append(el('div',{class:'pnote'},el('div',{class:'mute'},L('In your own words','आफ्नै शब्दमा')),el('div',{},r.notes[p.key])))}
    b.append(card);
  }
  if(!any)b.append(keep(el('p',{class:'mute'},L('You can add a reflection by revisiting a question.','कुनै प्रश्नमा फर्केर चिन्तन थप्न सक्नुहुन्छ।'))));
  b.append(keep(el('div',{class:'mute',style:'margin:4px 0 8px'},L('Kept in your record only. No share includes it.','तपाईंको अभिलेखमा मात्र राखिएको छ। कुनै सेयरमा जाँदैन।'))));
  b.append(el('div',{},...deleteBox('/api/reflections/'+r.id+'/delete','Delete this reflection')));
  scrollTo(0,0);
}

async function open(){await bank();tab('pillars');home()}
window.PILLARS={open,refresh(){if(!BANK||!box())return;if(VIEW==='report'){const r=RECS().find(x=>x.id===OPEN);return r?report(r):home()}if(VIEW==='home')home()}};
window.addEventListener('langchange',()=>{if(!BANK)return;if(VIEW==='ask')ask();else window.PILLARS.refresh()});
})();

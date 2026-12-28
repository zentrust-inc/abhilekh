// Ask my papers (28 Dec 2026): a spoken or typed question, answered only with lines from her checked papers, exactly as
// printed. Pure functions, no page access, so the tests can load this file on its own. Loaded after find.js.
//
// Rules this file keeps (Never-break):
// - No AI and no guessing. The question is only searched for names: a listed spelling (find.js, and HEARD below), or a
//   name printed on her own checked papers. If there is none, it says so. The answer is always a line of a checked paper.
// - No advice. A question about good, bad, high or safe gets the printed line and the plain note that Abhilekh does not
//   say what a result means.
// - One person at a time. A question about someone else is not answered from these papers until she says so.
// - "Newest" only when the dates can be put in order. A question about another time gets every value, not one of them.
(function(root){
const F=root.abkFind||(typeof require==='function'?require('./find.js'):null);
// Names as people say them, or as the phone writes them down when it hears them -> a listed name in find.js.
// Tests only. A medicine name is never mapped: it is found only as it is printed. The owner reviews this list.
const HEARD=[
  ['sugar',['सुगर','शुगर','सूगर','ब्लड सुगर','ब्लड शुगर','रगतको चिनी','रगतमा चिनी','गुलुकोज','ग्लुकोज']],
  ['thyroid',['थाइरोइड','थाइरोड','थायराइड','थाईराइड','थाइरइड']],
  ['cholesterol',['कोलेस्ट्रोल','कोलेस्टेरोल','कोलेस्ट्रॉल','कोलस्ट्रोल']],
  ['hba1c',['hb a 1c','hb a 1 c','hba 1c','a 1 c','a 1c','एचबीएवानसी','एचबीए1सी','एच बी ए वान सी','एचबी एवान सी','एवानसी']],
  ['hemoglobin',['हिमोग्लोबिन','हेमोग्लोबिन','हिमोग्लोविन']],
  ['creatinine',['क्रियाटिनिन','क्रिएटिनिन','क्रियटिनिन']],
  ['urea',['युरिया','यूरिया']],
  ['uric acid',['युरिक एसिड','यूरिक एसिड','युरिक']],
  ['tsh',['टीएसएच','टिएसएच','टी एस एच','टि एस एच','t s h']],
  ['platelets',['प्लेटलेट','प्लेटलेट्स']],
  ['vitamin d',['भिटामिन डी','भिटामिन डि']],
  ['vitamin b12',['भिटामिन बी12','भिटामिन बी 12','भिटामिन बि 12','vitamin b 12']]
].map(([k,w])=>[F.norm(k),w.map(F.norm)]);
const W=s=>new Set(s.trim().split(/\s+/).map(F.norm));
const MED=W('medicine medicines medication medications drug drugs tablet tablets pill pills prescription prescriptions औषधि औषधी ओखती दबाई दवाई दवाइ चक्की'),
  ALLERGY=W('allergy allergies allergic एलर्जी एलर्जि'),
  // another time than the newest, or a urine test (its printed name often does not say urine): every value is shown, so nothing is picked wrongly
  TIME=W('year years month months week weeks yesterday today ago first oldest earliest all every each before previous earlier history change changed changes trend compare compared since between वर्ष बर्ष साल महिना हप्ता हिजो आज पहिले पहिलो सुरु सबै सब अघि अगाडि पोहोर परार गत बदलियो बदलिएको फरक तुलना देखि urine पिसाब पिसाबको'),
  JUDGE=W('high low normal abnormal good bad ok okay fine safe danger dangerous serious better worse should why mean means meaning cure ठीक ठिक राम्रो नराम्रो बढी घटी धेरै कम खतरा सामान्य किन मतलब अर्थ बढ्यो घट्यो'),
  KIN=W('mother mom mum father dad wife husband son daughter brother sister grandmother grandfather uncle aunt aama ama buwa baba आमा बुबा बुवा बाबा श्रीमान श्रीमती छोरा छोरी दाजु दाइ भाइ दिदी बहिनी हजुरआमा हजुरबुबा हजुरबुवा सासू ससुरा काका काकी'),
  // words that also stand in printed names but, alone, ask for nothing in particular
  LOOSE=W('a an the my your his her i is was are were be do does did of in on at to for from and or with what which when where who how much many last latest newest recent show tell me give see read please test tests report reports result results value values level levels total serum blood urine count free tab tabs cap caps syp syrup inj mg mcg g gm ml iu day days time times lab paper papers old new जाँच रिपोर्ट नतिजा रगत रगतको पिसाब मेरो को मा कति के कुन थियो छ हो पछिल्लो नयाँ');
const ENDS=['हरूको','हरुको','हरूमा','हरू','हरु','लाई','बाट','को','का','की','मा','ले'];
const stems=t=>{const out=[t];for(const e of ENDS)if(t.length>e.length+1&&t.endsWith(e)){out.push(t.slice(0,-e.length));break}return out};
const hasAny=(tokens,set)=>tokens.some(t=>stems(t).some(s=>set.has(s)));
const LISTED=new Set([...F.SAME.flat(),...F.SEARCH.flatMap(([w])=>w)]);

// The names in a question: longest first, left to right, never overlapping.
function subjects(tokens,docs){
  const out=[],used=tokens.map(()=>false),names=F.itemsOf(docs).map(it=>it.name);
  for(let len=Math.min(6,tokens.length);len>0;len--)for(let i=0;i+len<=tokens.length;i++){
    if(used.slice(i,i+len).some(Boolean))continue;
    const head=tokens.slice(i,i+len-1),last=stems(tokens[i+len-1]);
    for(const l of last){
      const said=[...head,l].join(' ');
      if(len===1&&(LOOSE.has(said)||/^\d+$/.test(said)||(said.length<2)))continue;
      if(len>1&&[...head,l].every(t=>LOOSE.has(t)||/^\d+$/.test(t)))continue;
      if(len>1&&(LOOSE.has(tokens[i])&&!isListed(said))) continue; // "my metformin" is found as "metformin"
      const h=HEARD.find(([,w])=>w.includes(said)),q=h?h[0]:said;
      if(!isListed(q)&&!names.some(n=>F.hasWords(n,q)))continue;
      if(!out.some(x=>x.q===q))out.push({q,said,at:i});
      for(let k=i;k<i+len;k++)used[k]=true;
      break;
    }
  }
  return out.sort((a,b)=>a.at-b.at);
}
const isListed=q=>LISTED.has(q)||HEARD.some(([k,w])=>k===q||w.includes(q));

// Lines of the newest paper, when the dates say which that is. order: 'newest' | 'all'. undated: lines on papers with no
// date that can be put in order, so "newest" cannot speak for them.
function newestOf(items,nowYear,bsm){
  const key=it=>{const r=F.readDate(it.doc.date,nowYear,bsm);return r?r.key:null};
  const dated=items.filter(it=>key(it)!==null);
  if(!dated.length)return {order:'all',items,undated:items.length};
  const top=Math.max(...dated.map(key));
  return {order:'newest',items:dated.filter(it=>key(it)===top),undated:items.length-dated.length};
}

// rec: { docs, papers, stated, label, person, people }. Returns what to show; the page writes the words.
//   { kind:'person'|'allergies'|'lines'|'unknown', judge, waiting, groups:[{ said, order, items, total, undated }] }
function answer(question,rec,nowYear,bsm,opts){
  const o=opts||{},tokens=F.norm(question).split(' ').filter(Boolean),docs=rec.docs||[];
  const base={judge:hasAny(tokens,JUDGE),waiting:(rec.papers||[]).filter(p=>p.status!=='confirmed').length,groups:[]};
  if(!tokens.length)return {...base,kind:'unknown'};
  if(!o.here){
    const mine=new Set(F.norm(rec.label).split(' '));
    const others=(rec.people||[]).filter(p=>p.id!==rec.person&&F.norm(p.name)).map(p=>F.norm(p.name));
    const kin=tokens.some(t=>stems(t).some(s=>KIN.has(s)&&!mine.has(s)));
    const named=others.some(n=>stems(tokens.at(-1)).concat(tokens.map(t=>stems(t).at(-1)).join(' '),tokens.join(' ')).some(s=>F.hasWords(s,n)));
    if(kin||named)return {...base,kind:'person'};
  }
  if(hasAny(tokens,ALLERGY))return {...base,kind:'allergies',allergies:(rec.stated&&rec.stated.allergies)||[]};
  const every=o.every||hasAny(tokens,TIME)||tokens.some(t=>/^(19|20|21)\d\d$/.test(t));
  const group=(said,items)=>{
    if(!items.length)return {said,order:'none',items:[],total:0,undated:0};
    const n=every?{order:'all',items,undated:0}:newestOf(items,nowYear,bsm);
    return {said,...n,total:items.length};
  };
  const subs=subjects(tokens,docs);
  if(subs.length)return {...base,kind:'lines',groups:subs.map(s=>group(s.said,F.search(docs,s.q,nowYear,bsm)))};
  if(hasAny(tokens,MED))return {...base,kind:'lines',medicines:true,groups:[group('',F.values(docs,'medicine',nowYear,bsm))]};
  return {...base,kind:'unknown'};
}

// ---- the words the phone says: where each line comes from, then the line exactly as Read aloud says it (speak.js) ----
const SAY={
  en:{from:'From',nodate:'no date on the paper',none:'Not found on your checked papers.',more:n=>n+' more on the screen.',person:'These are not that person’s papers.',unknown:'No test or medicine name was found in the question.',told:'Told by you, not from a paper',noall:'You have not told Abhilekh about any allergy. It does not read allergies from papers.',judge:'Abhilekh does not say what a result means.'},
  ne:{from:'यो कागजबाट',nodate:'कागजमा मिति छैन',none:'तपाईंले जाँचेका कागजमा भेटिएन।',more:n=>'अरू '+n+' वटा स्क्रिनमा छन्।',person:'यी ती व्यक्तिका कागजात होइनन्।',unknown:'प्रश्नमा कुनै जाँच वा औषधिको नाम भेटिएन।',told:'तपाईंले बताएको, कागजबाट होइन',noall:'तपाईंले कुनै एलर्जी बताउनुभएको छैन। अभिलेखले कागजबाट एलर्जी पढ्दैन।',judge:'नतिजाको अर्थ अभिलेखले बताउँदैन।'}
};
const MAX_SAID=4;
function words(a,lang,S){
  const w=SAY[lang]||SAY.en,out=[];
  if(a.kind==='person')return w.person;
  if(a.kind==='unknown')return w.unknown;
  if(a.kind==='allergies')return a.allergies.length?w.told+': '+a.allergies.map(x=>[x.substance,x.reaction].filter(Boolean).join(', ')).join('. ')+'.':w.noall;
  let n=0,left=0,doc=null;
  for(const g of a.groups){
    if(!g.items.length){out.push((g.said?g.said+': ':'')+w.none);continue}
    for(const it of g.items){
      if(n>=MAX_SAID){left++;continue}
      n++;
      if(it.doc.id!==doc){doc=it.doc.id;out.push(w.from+': '+[it.doc.origin==='sample'?'SAMPLE':'',it.doc.title,it.doc.facility,it.doc.date||w.nodate].filter(Boolean).join(', ')+'.')}
      out.push(it.type==='result'?S.resultWords({test:it.name,value:it.value,unit:it.unit,range:it.range,flag:it.flag},lang):S.medicineWords({as_written:it.name,dose:it.dose,duration:it.duration},lang));
    }
  }
  if(left)out.push(w.more(left));
  if(a.judge)out.push(w.judge);
  return out.join(' ');
}
const api={answer,subjects,words,HEARD};
root.abkAsk=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

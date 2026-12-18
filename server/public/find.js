// R1, find and follow (18 Dec 2026): the timeline by the paper's date, search by test or medicine name, and the same test
// side by side. Pure functions, no page access, so the tests can load this file on its own.
//
// Rules this file keeps (Never-break):
// - Nothing is converted or reworded. A date is shown exactly as typed from the paper; the calendar is never changed.
//   A date is read here only to put papers in order and under their year.
// - Search is exact: the printed name, or a spelling on the short list below. No guessing, no "did you mean", no fuzzy match.
// - The same test side by side shows values, units, printed ranges and printed flags as printed. No arrows, no colours,
//   no words saying better or worse.
(function(root){
const DIGITS='०१२३४५६७८९';
const asciiDigits=s=>String(s).replace(/[०-९]/g,c=>String(DIGITS.indexOf(c)));
// Lower case, Nepali digits as 0-9, punctuation as spaces. Used to compare names, never to show them.
const norm=s=>asciiDigits(String(s||'').normalize('NFC')).toLowerCase().replace(/[.,:;()[\]{}\/\\_*'"`~!?+=<>|-]+/g,' ').replace(/\s+/g,' ').trim();

// Listed spellings. SAME: names that mean the very same test, so their values sit together under "seen more than once".
// SEARCH: a word that finds a family of tests (such as चिनी for every sugar test). It never merges their values.
// The owner reviews this list. A name not on it is matched only as printed.
const SAME=[
  ['hba1c','hb a1c','a1c','glycated hemoglobin','glycated haemoglobin','glycosylated hemoglobin','glycosylated haemoglobin','haemoglobin a1c','hemoglobin a1c'],
  ['hemoglobin','haemoglobin','hb','hgb'],
  ['tsh','thyroid stimulating hormone','s tsh','serum tsh'],
  ['creatinine','serum creatinine','s creatinine'],
  ['urea','blood urea','serum urea','s urea'],
  ['uric acid','serum uric acid','s uric acid'],
  ['total cholesterol','cholesterol total','s cholesterol','serum cholesterol'],
  ['triglycerides','triglyceride','tg','s triglycerides','serum triglycerides'],
  ['hdl','hdl cholesterol','hdl c'],
  ['ldl','ldl cholesterol','ldl c'],
  ['fasting blood sugar','fbs','fasting blood glucose','fbg','fasting sugar'],
  ['random blood sugar','rbs','random blood glucose','random sugar'],
  ['pp blood sugar','ppbs','post prandial blood sugar','postprandial blood sugar','pp sugar','post prandial blood glucose'],
  ['sgpt','alt','alanine aminotransferase','sgpt alt','alt sgpt'],
  ['sgot','ast','aspartate aminotransferase','sgot ast','ast sgot'],
  ['wbc','tlc','total leucocyte count','total leukocyte count','white blood cells','total wbc count'],
  ['platelets','platelet count','plt'],
  ['esr','erythrocyte sedimentation rate'],
  ['vitamin d','vit d','25 oh vitamin d','25 hydroxy vitamin d'],
  ['vitamin b12','vit b12','b12']
].map(g=>g.map(norm));
const SEARCH=[ // [words that start the search, names it finds]
  [['चिनी','sugar','glucose','blood sugar','blood glucose'],['sugar','glucose','blood sugar','blood glucose','fasting blood sugar','fbs','fasting blood glucose','fbg','fasting sugar','random blood sugar','rbs','random blood glucose','random sugar','pp blood sugar','ppbs','post prandial blood sugar','postprandial blood sugar','pp sugar','post prandial blood glucose']],
  [['थाइराइड','thyroid'],['tsh','thyroid stimulating hormone','t3','t4','ft3','ft4','free t3','free t4']],
  [['कोलेस्टेरोल','lipid','lipids','lipid profile'],['cholesterol','total cholesterol','hdl','hdl cholesterol','ldl','ldl cholesterol','triglycerides','vldl']],
  [['हेमोग्लोबिन'],['hemoglobin','haemoglobin','hb','hgb']]
].map(([w,f])=>[w.map(norm),f.map(norm)]);

// The key that puts the same test together: the first name of its SAME group, or the printed name itself.
function sameKey(name){const n=norm(name);for(const g of SAME)if(g.includes(n))return g[0];return n}
// What a search for q looks for: q itself and every listed spelling in a group that holds q exactly.
function expand(q){
  const n=norm(q);if(!n)return [];
  const out=new Set([n]);
  for(const g of SAME)if(g.includes(n))g.forEach(x=>out.add(x));
  for(const [w,f] of SEARCH)if(w.includes(n))f.forEach(x=>out.add(x));
  return [...out];
}
// Whole words only: "metformin" finds "Tab Metformin 500 mg"; "met" finds nothing.
function hasWords(name,words){
  const a=norm(name).split(' '),b=words.split(' ');
  if(!b.length||!b[0])return false;
  for(let i=0;i+b.length<=a.length;i++){let ok=true;for(let j=0;j<b.length;j++)if(a[i+j]!==b[j]){ok=false;break}if(ok)return true}
  return false;
}

// ---- dates: read only to put papers in order. Shown as typed. ----
const MONTHS={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12,january:1,february:2,march:3,april:4,june:6,july:7,august:8,september:9,october:10,november:11,december:12};
// A year after next year (AD) can only be Bikram Sambat (BS): 2083 BS is 2026-27 AD. Earlier years are AD.
function readDate(s,nowYear,bsm){
  const t=asciiDigits(String(s||'')).trim();if(!t)return null;
  let y,m,d,ok=false;
  let x=t.match(/^(\d{4})[-\/. ](\d{1,2})[-\/. ](\d{1,2})$/);
  if(x){y=+x[1];m=+x[2];d=+x[3];ok=true}
  if(!ok&&(x=t.match(/^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{4})$/))){
    y=+x[3];const a=+x[1],b=+x[2];
    if(a>12){d=a;m=b}else if(b>12){m=a;d=b}else{d=a;m=b} // day first, as written in Nepal, unless the numbers say otherwise
    ok=true;
  }
  if(!ok&&(x=t.match(/^(\d{1,2})(?:st|nd|rd|th)?[ -]([A-Za-z]{3,9})\.?,?[ -](\d{4})$/))&&MONTHS[x[2].toLowerCase()]){d=+x[1];m=MONTHS[x[2].toLowerCase()];y=+x[3];ok=true}
  if(!ok&&(x=t.match(/^([A-Za-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/))&&MONTHS[x[1].toLowerCase()]){m=MONTHS[x[1].toLowerCase()];d=+x[2];y=+x[3];ok=true}
  if(!ok&&(x=t.match(/^(\d{4})$/))){y=+x[1];m=0;d=0;ok=true}
  if(!ok||y<1900||y>2200||m>12||d>32)return null;
  const cal=y>nowYear+1?'BS':'AD';
  // An order number in days. AD: the day itself. BS: the AD day it falls on, from the checked BS table (bs-months.json)
  // when it covers the year; otherwise about right, since BS starts in mid-April AD, 56 or 57 years earlier by number.
  const mm=m||6,dd=d||15;
  let key;
  if(cal==='AD')key=Date.UTC(y,mm-1,dd)/864e5;
  else if(bsm&&bsm.first_baisakh_ad&&bsm.first_baisakh_ad[y]&&bsm.months[y]){
    key=Date.parse(bsm.first_baisakh_ad[y])/864e5+dd-1;for(let i=0;i<mm-1;i++)key+=bsm.months[y][i];
  }else key=Date.UTC(y-57,3+mm-1,13+dd)/864e5;
  return {year:y,cal,key};
}

// ---- the timeline: groups in order. Papers not checked yet come first, because they wait for her. ----
// docs: checked papers (newest added first, as the server sends them). papers: photos, any status.
function timeline(docs,papers,nowYear,bsm){
  const groups=[],byYear=new Map(),other=[],none=[];
  const waiting=(papers||[]).filter(p=>p.status!=='confirmed');
  if(waiting.length)groups.push({id:'unchecked',label:'Date not checked',papers:waiting,docs:[]});
  const dated=[];
  (docs||[]).forEach((d,i)=>{
    if(!d.date){none.push(d);return}
    const r=readDate(d.date,nowYear,bsm);
    if(!r){other.push(d);return}
    dated.push({d,r,i});
  });
  dated.sort((a,b)=>b.r.key-a.r.key||a.i-b.i);
  for(const {d,r} of dated){
    const id=r.cal+r.year;
    if(!byYear.has(id)){const g={id,label:r.year+' '+r.cal,year:r.year,cal:r.cal,docs:[],papers:[]};byYear.set(id,g);groups.push(g)}
    byYear.get(id).docs.push(d);
  }
  if(other.length)groups.push({id:'other',label:'Date written another way',docs:other,papers:[]});
  if(none.length)groups.push({id:'nodate',label:'No date on the paper',docs:none,papers:[]});
  return groups;
}

// ---- items: every checked value and medicine as its own row ----
function itemsOf(docs){
  const out=[];
  for(const d of docs||[]){
    (d.results||[]).forEach((r,i)=>out.push({type:'result',name:r.test,value:r.value,unit:r.unit||'',range:r.range||'',flag:r.flag||'',crop:!!r.crop,i,doc:d}));
    (d.medicines||[]).forEach((m,i)=>out.push({type:'medicine',name:m.as_written,dose:m.dose||'',duration:m.duration||'',register:m.register||null,crop:!!m.crop,i,doc:d}));
  }
  return out;
}
// Newest paper first, by the paper's own date; papers with no date or a date written another way come last.
function byPaperDate(items,nowYear,bsm){
  const k=it=>{const r=readDate(it.doc.date,nowYear,bsm);return r?r.key:-Infinity};
  return items.map((it,n)=>({it,n,k:k(it)})).sort((a,b)=>b.k-a.k||a.n-b.n).map(x=>x.it);
}
function search(docs,q,nowYear,bsm){
  const words=expand(q);if(!words.length)return [];
  return byPaperDate(itemsOf(docs).filter(it=>words.some(w=>hasWords(it.name,w))),nowYear,bsm);
}
// Tests that appear on more than one paper, each with its values side by side, newest paper first.
function seenTwice(docs,nowYear,bsm){
  const m=new Map();
  for(const it of itemsOf(docs)){
    if(it.type!=='result')continue;
    const k=sameKey(it.name);if(!k)continue;
    if(!m.has(k))m.set(k,[]);m.get(k).push(it);
  }
  const out=[];
  for(const [key,items] of m){
    if(new Set(items.map(x=>x.doc.id)).size<2)continue;
    out.push({key,name:items[0].name,items:byPaperDate(items,nowYear,bsm)});
  }
  return out.sort((a,b)=>norm(a.name)<norm(b.name)?-1:1);
}

// Every confirmed value of one test (the same test by its listed spellings), newest paper first. For "What changed":
// the values sit side by side exactly as printed; nothing here compares them.
function sameTest(docs,name,nowYear,bsm){
  const k=sameKey(name);if(!k)return [];
  return byPaperDate(itemsOf(docs).filter(it=>it.type==='result'&&sameKey(it.name)===k),nowYear,bsm);
}
// Every value of one kind (results or medicines), each its own row, newest paper first.
function values(docs,type,nowYear,bsm){return byPaperDate(itemsOf(docs).filter(it=>it.type===type),nowYear,bsm)}
// The date of the newest paper, exactly as typed from it, for Family home. Only dates that can be read count;
// null when no paper has one. Never a date made up or converted.
function newestDate(docs,nowYear,bsm){
  let best=null;
  for(const d of docs||[]){const r=readDate(d.date,nowYear,bsm);if(r&&(!best||r.key>best.k))best={k:r.key,date:d.date}}
  return best?best.date:null;
}

// A line that is a blood group test, by its printed name (for the emergency card, R2.5). Exact names only.
const BLOOD=['blood group','blood grouping','abo group','abo grouping','abo and rh','abo rh','abo rh type','abo and rh d','blood group and rh','blood group abo rh','abo rhd','blood group rh','abo'];
function isBloodGroup(name){return BLOOD.includes(norm(name))}

// R3.4 slip to history: for each test or medicine name the readers found on a new paper, the checked lines of earlier
// papers that print exactly the same name. Compared only as norm() compares (case, spaces, punctuation, Nepali digits):
// never a listed spelling, never a guess. Newest paper first. Shown as printed; nothing is compared or judged.
function sameNamesBefore(names,docs,nowYear,bsm){
  const its=itemsOf(docs),out=[],seen=new Set();
  for(const {type,name} of names||[]){
    const n=norm(name),k=type+'|'+n;if(!n||seen.has(k))continue;seen.add(k);
    const past=byPaperDate(its.filter(it=>it.type===type&&norm(it.name)===n),nowYear,bsm);
    if(past.length)out.push({type,name,past});
  }
  return out;
}
const api={norm,expand,hasWords,sameKey,readDate,timeline,itemsOf,byPaperDate,search,seenTwice,sameTest,values,newestDate,isBloodGroup,sameNamesBefore,SAME,SEARCH};
root.abkFind=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

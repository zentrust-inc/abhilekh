// R2.2 Read aloud (18 Dec 2026): turns one checked line into the words a voice would say. Pure functions, no page
// access, so the tests can load this file on its own. Which voice speaks waits on a decision (PRD open decision 5),
// so nothing here plays sound; public/r2.js passes these words to the voice once one is chosen.
//
// Rules this file keeps (Never-break):
// - No advice. Only what the paper prints is said: the name, the value, the unit, the printed range and any printed
//   flag, letter for letter. A flag "H" is said as "H", never as "high"; nothing says good, bad, normal or worse.
// - Nothing is converted. Numbers and units stay as printed; a range is only joined with plain words ("to",
//   "less than", "more than") so it can be heard. Text it does not know is said exactly as written.
(function(root){
const WORDS={
  en:{range:'printed range',to:'to',lt:'less than',gt:'more than',le:'up to',ge:'at least',flag:'flag printed on the paper',
    asWritten:'as written',often:'how often',long:'how long',none:'no range printed'},
  ne:{range:'छापिएको दायरा',to:'देखि',toEnd:'सम्म',lt:'भन्दा कम',gt:'भन्दा बढी',le:'सम्म',ge:'कम्तीमा',flag:'कागजमा छापिएको चिन्ह',
    asWritten:'लेखिए अनुसार',often:'कति पटक',long:'कति दिनसम्म',none:'दायरा छापिएको छैन'}
};
const clean=s=>String(s==null?'':s).replace(/\s+/g,' ').trim();
const NUM='[-+]?\\d+(?:[.,]\\d+)?';
// A printed range in words. Only these shapes are joined; anything else is kept exactly as printed.
function rangeWords(range,lang){
  const w=WORDS[lang]||WORDS.en,r=clean(range);
  if(!r)return '';
  let m=new RegExp('^('+NUM+')\\s*(?:-|–|—|to)\\s*('+NUM+')(.*)$','i').exec(r);
  if(m){const rest=clean(m[3]);return lang==='ne'?[m[1],w.to,m[2],w.toEnd,rest].filter(Boolean).join(' '):[m[1],w.to,m[2],rest].filter(Boolean).join(' ')}
  m=new RegExp('^(<=|≤|>=|≥|<|>)\\s*('+NUM+')(.*)$').exec(r);
  if(m){const k={'<':'lt','>':'gt','<=':'le','≤':'le','>=':'ge','≥':'ge'}[m[1]],rest=clean(m[3]);
    if(lang==='ne')return k==='ge'?[w.ge,m[2],rest].filter(Boolean).join(' '):[m[2],rest,w[k]].filter(Boolean).join(' ');
    return [w[k],m[2],rest].filter(Boolean).join(' ')}
  return r;
}
// One result line: name, value, unit, then the printed range and the printed flag, as printed.
function resultWords(x,lang){
  const w=WORDS[lang]||WORDS.en,out=[];
  const name=clean(x.test||x.name),val=clean(x.value),unit=clean(x.unit),range=rangeWords(x.range,lang),flag=clean(x.flag);
  out.push([name,val,unit].filter(Boolean).join(', '));
  out.push(range?w.range+': '+range:w.none);
  if(flag)out.push(w.flag+': '+flag);
  return out.filter(Boolean).join('. ')+'.';
}
// One medicine line: exactly as written, then dose and duration as written.
function medicineWords(m,lang){
  const w=WORDS[lang]||WORDS.en,out=[clean(m.as_written||m.name)];
  if(clean(m.dose))out.push(w.often+': '+clean(m.dose));
  if(clean(m.duration))out.push(w.long+': '+clean(m.duration));
  return out.join('. ')+'.';
}
const api={rangeWords,resultWords,medicineWords,WORDS};
root.abkSpeak=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

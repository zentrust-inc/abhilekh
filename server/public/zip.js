// A small ZIP writer for "Download everything" (28 Dec 2026): the data file and every original photo in one file that any
// phone or computer can open. Files are stored as they are, not squeezed, so each photo stays byte for byte the original.
// Pure functions, no page access, so the tests can load this file on its own.
(function(root){
const T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
const LIMIT=0xFFFFFFFF; // the plain ZIP format ends at 4 GB
// add(name, bytes, body): body is what is stored (a Blob keeps big photos out of memory); bytes are only read for the check sum.
function zipper(date){
  const d=date||new Date(),parts=[],central=[];let at=0,n=0;
  const time=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),day=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  const head=(sig,len,name,crc,size)=>{const b=new Uint8Array(len+name.length),v=new DataView(b.buffer),o=len===46?2:0;
    v.setUint32(0,sig,true);if(o)v.setUint16(4,20,true);v.setUint16(4+o,20,true);v.setUint16(6+o,0x0800,true);v.setUint16(8+o,0,true);
    v.setUint16(10+o,time,true);v.setUint16(12+o,day,true);v.setUint32(14+o,crc,true);v.setUint32(18+o,size,true);v.setUint32(22+o,size,true);v.setUint16(26+o,name.length,true);
    b.set(name,len);return [b,v]};
  return {
    add(name,bytes,body){
      const nm=new TextEncoder().encode(name),crc=crc32(bytes),size=bytes.length;
      if(at+size+central.length>LIMIT)throw new Error('This record is too large for one file.');
      const [l]=head(0x04034b50,30,nm,crc,size),[c,cv]=head(0x02014b50,46,nm,crc,size);
      cv.setUint32(42,at,true);parts.push(l,body||bytes);central.push(c);at+=l.length+size;n++;
    },
    parts(){
      const size=central.reduce((s,c)=>s+c.length,0),e=new Uint8Array(22),v=new DataView(e.buffer);
      v.setUint32(0,0x06054b50,true);v.setUint16(8,n,true);v.setUint16(10,n,true);v.setUint32(12,size,true);v.setUint32(16,at,true);
      return [...parts,...central,e];
    }
  };
}
const api={crc32,zipper};
root.abkZip=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

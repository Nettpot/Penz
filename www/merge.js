const stable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort()):x);
function merge(base,l,r){const pick=(b,x,y)=>stable(x)===stable(b)?y:x,out={...l};
  for(const k of ['wallets','transactions','plans','goals','pending']){
    const m=a=>new Map((a||[]).map(i=>[i.id,i])),B=m(base&&base[k]),L=m(l[k]),R=m(r[k]);
    out[k]=[...new Set([...L.keys(),...R.keys()])].map(id=>pick(B.get(id),L.get(id),R.get(id))).filter(Boolean)}
  const L=l.settings||{},R=r.settings||{};
  out.settings=base?Object.fromEntries([...new Set([...Object.keys(L),...Object.keys(R)])].map(k=>[k,pick((base.settings||{})[k],L[k],R[k])])):{...L,...R};
  return out}
if(typeof module!=='undefined')module.exports={merge,stable};

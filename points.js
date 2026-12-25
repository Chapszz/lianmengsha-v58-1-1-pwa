export function breakdown(role,winner,kills){
  const won=role===winner || (role==="护卫" && winner==="执政官");
  const draw=winner==="平局";
  const base=draw?0:won?(role==="潜客"?30:10):-10;
  const bonus=!draw&&(won||role==="潜客")?2*kills:0;
  return {base,bonus,total:base+bonus};
}
export function settle(book,id,amount){
  if(Object.hasOwn(book.entries,id))return book;
  return {score:book.score+amount,entries:{...book.entries,[id]:book.score+amount}};
}

// Portable snapshot. Checksum detects typing mistakes, not ownership.
function check55(s){
  let n=0;
  for(const c of s)n=(n*31+c.charCodeAt(0))>>>0;
  return n.toString(36);
}
export function exportPoints(book){
  const data=btoa(JSON.stringify([book.score,Object.entries(book.entries)]))
    .replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  return "LMS1."+data+"."+check55(data);
}
export function importPoints(code){
  const value=code.replace(/\s/g,"");
  const fail=()=>{throw Error("继承码无效，请检查是否复制完整")};
  if(value.length>3000000||!/^LMS1\.[\w-]+\.[a-z0-9]+$/.test(value))fail();
  const [,data,sum]=value.split(".");
  if(check55(data)!==sum)fail();
  let raw;
  try{raw=JSON.parse(atob(data.replaceAll("-","+").replaceAll("_","/")))}catch{fail()}
  if(!Array.isArray(raw)||raw.length!==2)fail();
  const [score,rows]=raw,entries={};
  if(!Array.isArray(rows)||!Number.isSafeInteger(score))fail();
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==2||typeof row[0]!=="string"||!/^\d{1,17}$/.test(row[0])||
      Object.hasOwn(entries,row[0])||!Number.isSafeInteger(row[1]))fail();
    entries[row[0]]=row[1];
  }
  if((rows.at(-1)?.[1]??0)!==score)fail();
  return {score,entries};
}

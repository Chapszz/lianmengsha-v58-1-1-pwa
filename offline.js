(()=>{
 const notice=document.createElement("div");
 notice.setAttribute("role","status");
 notice.style.cssText="position:fixed;z-index:2147483647;bottom:max(8px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);font:14px system-ui;color:#ffe7ac;background:#061925ed;border:1px solid #bb944c;padding:6px 14px;border-radius:16px;white-space:nowrap;pointer-events:none";
 let timer;
 function show(t,ms){
   notice.textContent=t;document.body.append(notice);clearTimeout(timer);
   if(ms)timer=setTimeout(()=>notice.remove(),ms);
 }
 if(!('serviceWorker' in navigator))return show("离线游玩需要 HTTPS 或 localhost",6000);
 const sw=navigator.serviceWorker;
 let registration;
 function fail(){show("离线资源未就绪，请联网并检查可用空间后重试",8500)}
 sw.addEventListener("message",({data:d})=>{
   if(d?.kind==="arena-cache")show((registration?.active?"更新":"下载")+"离线资源 "+d.percent+"% · "+d.n+"/"+d.total);
 });
 function watch(w){
   if(!w)return;
   const state=()=>{
    if(w.state==="activated")show("已支持离线游玩",4500);
    if(w.state==="installed"&&registration.active)show("更新已下载，关闭所有游戏窗口后生效",5000);
    if(w.state==="redundant")fail();
   };
   w.addEventListener("statechange",state);state();
 }
 async function start(){
   try{
     registration=await sw.register("./sw.js",{updateViaCache:"none"});
     registration.onupdatefound=()=>watch(registration.installing);
     watch(registration.installing);
     if(!registration.active&&!registration.installing)await registration.update();
     if(registration.active && !registration.installing && navigator.onLine)registration.update().catch(()=>{});
   }catch{if(!sw.controller)fail()}
 }
 start();
 window.addEventListener("online",start);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&navigator.onLine)registration?.update().catch(()=>{})});
})();

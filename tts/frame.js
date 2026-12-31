// 語音合成在獨立的框架和背景執行緒裡跑，畫面才不會卡。只轉送文字和聲音，不連網
(function(){let w=null;const out=(m,t)=>window.parent.postMessage(m,location.hostname==="appassets.androidplatform.net"?"*":location.origin,t||[]);   // 網頁版只回給自己的網站；App 的外層是 file://，沒有網域可填

  try{w=new Worker("worker.js",{type:"module"});w.onmessage=e=>out({lrf:1,...e.data},e.data.pcm?[e.data.pcm]:[]);w.onerror=e=>{e.preventDefault();out({lrf:1,dead:1});};}catch(e){out({lrf:1,dead:1});}
  window.addEventListener("message",e=>{if(e.source!==window.parent||!e.data||!e.data.lrf||!w)return;w.postMessage(e.data);});
  out({lrf:1,up:1});})();

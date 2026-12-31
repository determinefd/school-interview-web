// 離線台灣口音：luroufan-tts（Apache-2.0）。模型包在 App 裡，不用金鑰、不連網，文字不離開裝置
const LRF=(()=>{
// 引擎只懂中文。數字、日期和常見英文先改寫成要唸的字
const digits=y=>[...y].map(d=>"零一二三四五六七八九"[d]).join(""),EW=[["PowerPoint","帕爾波因特"],["Excel","艾克塞爾"],["Office","歐菲斯"],["Word","沃德"],["E-?mail","伊妹兒"],["Google","咕狗"],["LINE","賴"],["Wi-?Fi","歪壞"],["APP","欸批批"],["AI","欸唉"],["PDF","批低欸夫"]];
const RULES=[[/(^|[^\d,])(\d{1,3}(?:,\d{3})+)(?!\d)/g,(m,a,n)=>a+n.replace(/,/g,"")],[/((?:19|20)\d\d)[/-](1[0-2]|0?[1-9])[/-](3[01]|[12]\d|0?[1-9])(?!\d)/g,(m,y,a,b)=>`${digits(y)}年${+a}月${+b}日`],[/((?:19|20)\d\d)(?=\s?年)/g,(m,y)=>digits(y)],
 [/(^|[^\d:])([01]?\d|2[0-4]):([0-5]\d)(?![\d:])/g,(m,p,a,b)=>`${p}${+a}點${+b?+b+"分":""}`],[/(\d)\s?[~～]\s?(?=\d)/g,(m,a)=>a+"到"],[/(^|[^\d.第到])2(?=\s?(個|位|次|本|張|天|週|年|份|件|條|台|間|種|元|倍|萬|人|分鐘|小時|場|組|題))/g,(m,a)=>a+"兩"]].concat(EW.map(([a,b])=>[new RegExp("(^|[^A-Za-z])"+a+"(?![A-Za-z])","gi"),(m,p)=>p+b]));
const clean=t=>RULES.reduce((s,[r,f])=>s.replace(r,f),String(t||"")).replace(/（[^）]{0,12}(沒有說話|停了一下|眼神|下一頁)[^）]*）/g,"").replace(/[「」『』（）()]/g,"，").replace(/……+/g,"。").replace(/，{2,}/g,"，").replace(/^，|，(?=[。！？\n]|$)/gm,"").trim();
// 一口氣一句，一句只有一種情緒
const lines=t=>(clean(t).match(/[^。！？!?\n]+[。！？!?]*/g)||[]).map(x=>x.trim()).filter(x=>/[\u4e00-\u9fffA-Za-z0-9]/.test(x));
// 語速、音高（半音）、音量、句後停頓。變化都很小：音高最多上下 3 個半音，太大會像機器
const FEEL={calm:[1,0,.9,.26],warm:[.96,.7,.88,.34],curious:[.97,1,.93,.3],firm:[.93,-.7,1,.44],tense:[1.08,.4,1,.18],tired:[.93,-1,.8,.46]};
const BASE={warm:.8,doubt:-.6,cold:-1.4,chase:-.4,rush:.9,pick:-.5,rule:-1.2,drift:.5,push:.2,panel:.2};
function act(L,p,speed=1){const m=typeof p.mood==="number"?p.mood:58,low=m<35,high=m>66,n=L.length;return L.map((t,i)=>{const ask=/[？?]$/.test(t),hi=/^(您好|你好|謝謝|辛苦|請坐|不急|慢慢來|沒關係)/.test(t);
  const f=hi?(p.id==="cold"||p.id==="rush"?"calm":"warm"):ask?(low?"firm":high?"warm":"curious"):low?(p.id==="rush"?"tense":i%2?"calm":"firm"):p.id==="drift"&&i%2?"tired":"calm",[a,b,g,r]=FEEL[f];
  // 整段有起伏：開頭收一點，最後的問題放慢，讓人聽得清楚重點
  const arc=n>1?(i===0?1.02:i===n-1&&ask?.95:1):1;return {t,f,speed:Math.round(Math.max(.75,Math.min(1.35,(p.rate||1)*speed*a*arc))*100)/100,pitch:Math.round(Math.max(-3,Math.min(3,(BASE[p.id]||0)+b))*100)/100,gain:g,gap:i===n-1?.05:r};});}
// 引擎要用到 2021 年以後的運算指令。舊手機先測出來，直接換下一種聲音，不讓人乾等
let sm=null;const simd=()=>{if(sm===null)try{sm=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));}catch(e){sm=false;}return sm;};
// 開始載入時記一筆，真的出聲才擦掉。連續兩次都沒擦掉，表示它在這支手機上會害畫面當掉，就先停用
const tries=v=>{try{if(v===undefined)return +localStorage.getItem("lrfTry")||0;v?localStorage.setItem("lrfTry",v):localStorage.removeItem("lrfTry");}catch(e){}return 0;},T0=typeof window!=="undefined"?tries():0;let off=T0>=2;
const reset=()=>{off=false;dead=false;up=null;tries(0);};
const have=()=>!off&&typeof window!=="undefined"&&!window.NOLRF&&!!(window.WebAssembly&&window.Worker&&(window.AudioContext||window.webkitAudioContext)&&simd());
let fr=null,up=null,dead=false,ac=null,an=null,id=0,job=null,timer=0;
function ctx(){if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();an=ac.createAnalyser();an.fftSize=512;an.connect(ac.destination);}if(ac.state!=="running")ac.resume().catch(()=>{});return ac;}
if(typeof document!=="undefined")document.addEventListener("click",()=>{if(have())try{ctx();}catch(e){}},true);   // 瀏覽器規定要在點擊後才能放聲音
const ORIGIN=typeof location!=="undefined"&&location.protocol==="file:"?"https://appassets.androidplatform.net":"";
function open(){if(up)return up;tries(T0+1);up=new Promise((res,rej)=>{const t=setTimeout(()=>{dead=true;rej({kind:"slow"});},9000);fr=document.createElement("iframe");fr.hidden=true;fr.title="語音合成";fr.setAttribute("aria-hidden","true");
   window.addEventListener("message",e=>{const m=e.data;if(!fr||e.source!==fr.contentWindow||!m||!m.lrf)return;if(m.dead){dead=true;clearTimeout(t);rej({kind:"bad"});if(job)job.fail({kind:"bad"});return;}if(m.up){clearTimeout(t);res();return;}if(m.fail&&warmed[m.id]){dead=true;warmed[m.id](false);delete warmed[m.id];return;}if(m.warm){tries(0);if(warmed[m.id]){warmed[m.id]();delete warmed[m.id];}return;}if(job&&m.id===job.id)job.got(m);});
   fr.src=(ORIGIN?ORIGIN+"/tts/":"tts/")+"frame.html";document.body.append(fr);});up.catch(()=>{});return up;}
const send=m=>fr.contentWindow.postMessage({lrf:1,...m},ORIGIN||location.origin),warmed={};
function warm(voice){if(!have()||dead)return Promise.resolve(false);const n=++id;return open().then(()=>new Promise(r=>{const t=setTimeout(()=>r(false),30000);warmed[n]=(ok=true)=>{clearTimeout(t);r(ok);};send({id:n,warm:1,text:"您好。",voice,speed:1,pitch:0});}),()=>false);}
function stop(){if(!job)return;const j=job;job=null;clearInterval(timer);j.src.forEach(s=>{try{s.stop();}catch(e){}});if(fr&&fr.contentWindow)send({stop:1,id:j.id});j.end("ok");}
// 念完回傳 "ok"；還沒出聲就失敗才回傳原因，讓後面的語音接手
function say(text,p,speed,male,level){stop();const A=act(lines(text),p,speed);if(!A.length)return Promise.resolve("ok");if(!have()||dead)return Promise.resolve({kind:"bad"});
  return open().then(()=>new Promise(res=>{const c=ctx(),j={id:++id,src:[],at:0,left:A.length,wait:0,end:r=>{clearTimeout(j.wait);clearInterval(timer);res(r);}};job=j;const buf=new Float32Array(512);
    const arm=()=>{clearTimeout(j.wait);j.wait=setTimeout(()=>{if(job===j)j.fail({kind:"slow"});},25000);};
    j.fail=k=>{if(job!==j)return;if(j.src.length){j.left=0;j.done();return;}job=null;dead=dead||k.kind==="bad";j.end(k);};
    j.done=()=>{clearTimeout(j.wait);const ms=Math.max(0,(j.at-c.currentTime)*1000)+60;j.wait=setTimeout(()=>{if(job===j){job=null;j.end("ok");}},ms);};
    j.got=m=>{if(m.fail)return j.fail({kind:"bad"});tries(0);const x=A[m.i],pcm=new Float32Array(m.pcm),b=c.createBuffer(1,Math.max(1,pcm.length),m.rate);b.getChannelData(0).set(pcm);const s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=x.gain;s.connect(g);g.connect(an);const t=Math.max(c.currentTime+.04,j.at);s.start(t);j.at=t+b.duration+x.gap/x.speed;j.src.push(s);if(--j.left<=0)j.done();else arm();};
    timer=setInterval(()=>{an.getFloatTimeDomainData(buf);let n=0;for(const v of buf)n+=v*v;if(level)level(Math.min(1,Math.sqrt(n/buf.length)*7));},40);
    arm();A.forEach((x,i)=>send({id:j.id,i,text:x.t,speed:x.speed,pitch:x.pitch,voice:male?1:0}));}),k=>k);}
return {clean,lines,reset,act,FEEL,have:()=>have()&&!dead,warm,say,stop};})();
if(typeof module!=="undefined") module.exports=LRF;

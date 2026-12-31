"use strict";
const $=id=>document.getElementById(id), app=$("app"), nav=$("nav");
const N=window.Native||null;           // Android 原生橋接
// ── 儲存（只在手機本機）
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v);}catch(e){return d;}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){toast("儲存空間不足，這筆沒有存到");return false;}}};
const DEF={field:"school",mode:"formal",imp:"some",lobby:true,harsh:false,date:"",minePct:100,eng:"rand",odd:"",introT:"rand",prepT:"",reflect:true,role:"admin",school:"大學",level:2,persona:"rand",count:9,follow:2,cats:[],target:"",unit:"",lead:"",pd:"",trait:"",cult:"",grip:true,weak:[],jobUrl:"",azRes:"",azDep:"",azRegion:"",azHd:false,voice:"free",title:"",thesis:"",years:"",mbti:"",psize:0,burst:true,profile:"",job:"",provider:"gemini",models:{},speed:1,subtitle:true,cap:120};
let S=Object.assign({},DEF,store.get("settings",{}));
// 1.5 起預設隨機面試官。舊設定只改這一次，之後照使用者選的
if(!S.v15){S.v15=1;if(S.persona!=="panel")S.persona="rand";store.set("settings",S);}
const save=()=>store.set("settings",S);
const RAWQ=BANK.concat(BANK2_Q,buildTopicQs(),BANK3_Q),OLDZH=new Set(RAWQ.filter(x=>REVIEW.drop(x)||REVIEW.NEW[x.id]||x.fm==="doubt"||x.fm==="num").map(x=>x.q));   // 刪改過的中文題，對應的英文題也不用
const BIG=RAWQ.filter(x=>!REVIEW.drop(x)).map(REVIEW.fix).map(LEVEL.tag).concat(LEVEL.Q,ENG_Q,buildEnglishQs(buildTopicQs()).filter(x=>!OLDZH.has(x.zh)&&x.en!=="life"),FIELD.Q);
const allQ=()=>BIG.concat(extraQs(S),store.get("mine",[]));
const playQ=()=>allQ().filter(x=>!x.lang&&(S.field==="school"?!x.field&&LEVEL.ok(x,S.school):x.field===S.field||x.field==="*"||x.id[0]==="m"));   // 英文題只由「英文」選項放進場次
const QMAP=new Map(RAWQ.concat(BIG,FIXED,IMP.Q).map(x=>[x.id,x]));
const qOf=t=>QMAP.get(t.qid)||allQ().find(x=>x.id===t.qid||x.q===t.q)||null;
if(!S.v110){S.v110=1;if(S.eng==="")S.eng="rand";store.set("settings",S);}   // 1.10 起英文預設隨機，之後照使用者選的
if(!S.v119){S.v119=1;S.count={3:5,5:9,8:12}[S.count]||9;store.set("settings",S);}   // 1.19 起題數變多，舊設定往上調一級，只調一次
if(!S.v120){S.v120=1;if(S.voice!=="yating")S.voice="free";store.set("settings",S);}   // 1.20 起預設依序用免費語音，沒填金鑰就和以前一樣用內建
// 只給自動測試用：指定面試官。畫面上沒有任何地方可以打開
let FORCED=false;
if(!S.v123){S.v123=1;if(S.odd==="some")S.odd="";if(S.voice==="free"&&(store.get("ttsBlk",null)||0)===0)S.voice="free";store.set("settings",S);}   // 1.23 起是正式面試：怪題、高壓預設關閉
// ── 建立元素（一律用文字節點，避免把內容當成網頁程式執行）
function h(tag,attr,...kids){const e=document.createElement(tag);
  for(const k in attr||{}){const v=attr[k];if(k==="on")for(const t in v)e.addEventListener(t,v[t]);
    else if(k==="cls")e.className=v;else if(["value","checked","disabled","hidden","open"].includes(k))e[k]=v;else if(v!==null&&v!==undefined)e.setAttribute(k,v);}
  for(const c of kids.flat(9))if(c!==null&&c!==undefined&&c!==false)e.append(c);return e;}
const btn=(t,fn,cls="btn",a={})=>h("button",Object.assign({cls,type:"button",on:{click:fn}},a),t);
let toastT;function toast(t){const e=$("toast");e.textContent=t;e.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove("on"),3200);}
// ── 原生事件
let ttsWarned=false,enWarned=false;const waits={};let seq=0,onSpeech=null,speakDone=null;
window.onNative=m=>{
  if(m.type==="ai"){const w=waits[m.id];if(w){delete waits[m.id];m.ok?w.res(m.text):w.rej(new Error(m.text));}}
  else if(m.type==="ttsDone"){if(m.id===speakId&&speakDone){const f=speakDone;speakDone=null;f();}}
  else if(m.type==="ttsMissing"&&m.text==="en"){if(IV&&IV.last)IV.say.textContent=IV.last;if(!enWarned){enWarned=true;toast("沒有英文語音，請看文字作答，或換一個瀏覽器");}}
  else if(m.type==="ttsMissing"){if(IV&&IV.last)IV.say.textContent=IV.last;if(!ttsWarned){ttsWarned=true;toast("這個裝置沒有中文語音，請看文字作答");}}
  else if(m.type==="rms"){ROOM.level(+m.text||0);}
  else if(m.type==="ttsNext"){if(m.id===speakId&&speakDone){const f=speakDone;speakDone=null;f(m);}}
  else if(m.type==="key"){store.set("ttsBlk",{});ttsSaid={};render();toast(m.text);}
  else if(onSpeech)onSpeech(m);
};
window.onBack=()=>{ // 回傳 true 代表已處理
  if(view==="iv"){leaveInterview();return true;}
  if(view==="vid"&&arg){go("rep",arg);return true;}
  if(view!=="home"){go(backTo[view]||"home");return true;}
  return false;};
function native(fn,...a){return new Promise((res,rej)=>{if(!N)return rej(new Error("這個瀏覽器無法使用這個功能"));const id=++seq;waits[id]={res,rej};N[fn](id,...a);});}
const prov=()=>S.provider==="azure"?"azure:"+S.azRes.trim().toLowerCase():S.provider;
if(!S.models.mine)S.models={...S.models,mine:"gemma-4"};   // 私人雲端的模型由伺服器決定
const hasKey=()=>!!(N&&N.hasKey(S.provider));
// ── 私人雲端的額度：即時顯示，上限由使用者自己設，用完就提醒換自己的金鑰
const per=()=>60*Math.max(3,S.count);   // 一場大約用掉的額度：5 題實測約 300（對話、逐題評分、講評），其他題數照比例估
let QT=null,qtBusy=false,qtErr="";
const mineLimit=()=>QT?Math.round(QT.cap*(S.minePct||100)/100):0;
const mineLeft=()=>QT?Math.max(0,Math.min(QT.left,mineLimit()-QT.used)):null;
const mineOut=()=>S.provider==="mine"&&store.get("mineOut","")===new Date().toISOString().slice(0,10);   // 額度依世界時間換日，台灣是早上 8 點
const games=n=>n<per()*.6?"不到 1 場":"約 "+Math.max(1,Math.round(n/per()))+" 場";
async function refreshQuota(){if(S.provider!=="mine"||!hasKey()||!N.quota||qtBusy)return;qtBusy=true;try{const q=JSON.parse(await native("quota"));if(q&&typeof q.left==="number"){QT=q;qtErr="";if(mineLeft()>per())store.set("mineOut","");}}catch(e){QT=null;qtErr=e.message||"讀取失敗";}qtBusy=false;
  const e=$("qt");if(e)e.replaceWith(quotaBar());const c=$("qi");if(c)c.textContent=quotaLine();}
const quotaLine=()=>QT&&!mineOut()?`雲端額度剩 ${Math.round(mineLeft()/Math.max(1,mineLimit())*100)}%`:mineOut()?"雲端額度用完，改用內建追問":"";
function quotaBar(){const box=h("div",{id:"qt",cls:"card"});if(!QT)return box.append(h("p",{cls:"mute"},qtErr?"讀不到今天的額度："+qtErr:"正在讀取今天的額度……"),qtErr?btn("再讀一次",()=>{qtErr="";const e=$("qt");if(e)e.replaceWith(quotaBar());refreshQuota();},"btn sub"):""),box;const L=mineLimit(),l=mineLeft(),b=h("b",{});b.style.width=Math.min(100,(1-l/Math.max(1,L))*100)+"%";
  box.append(h("b",{},l?`今天還能練${games(l)}`:"今天的額度用完了"),h("div",{cls:"bar"},"已用",h("i",{},b),Math.round((1-l/Math.max(1,L))*100)+"%"),h("p",{cls:"mute"},"每天早上 8 點恢復。場數是估計，題數多或回答長會用得快一點。"));return box;}
const swapCard=()=>h("div",{cls:"card"},h("b",{},"今天的雲端額度用完了"),h("p",{},"還想用 AI 繼續練，可以換成你自己的 API 金鑰。Gemini 有免費額度，但免費版的內容會被 Google 拿去改進產品。"),btn("換成自己的金鑰",()=>{S.provider="gemini";save();go("set");}),(S.minePct||100)<100&&QT&&QT.left>per()*.5&&btn("提高我設的上限",()=>go("set"),"btn sub"),h("p",{cls:"mute"},"不換也能練：會改用內建追問，明天早上 8 點自動恢復 AI。"));
const aiReady=()=>!mineOut()&&hasKey()&&!!S.models[S.provider]&&(S.provider!=="azure"||!!S.azRes.trim());
function takeQuota(){const d=new Date().toDateString();let u=store.get("usage",{d,n:0});if(u.d!==d)u={d,n:0};if(u.n>=S.cap)throw new Error("今天的 AI 次數已達你設定的上限");u.n++;store.set("usage",u);}
// 送出前最後一關：對話遮名字和聯絡方式，指示裡只遮聯絡方式
async function ai(system,msgs,max,steady){const mine=S.provider==="mine";if(!mine)takeQuota();else if(!QT)await refreshQuota();
  try{return await native("callAI",prov(),mine?"gemma-4"+(QT?":"+mineLimit():""):S.models[S.provider],contact(system),JSON.stringify(msgs.map(m=>({...m,content:typeof m.content==="string"?mask(m.content):m.content}))),max,!!steady);}
  catch(e){if(mine&&/^今天的雲端額度/.test(e.message)){store.set("mineOut",new Date().toISOString().slice(0,10));if(view==="home"||view==="set")redraw();}throw e;}finally{if(mine)refreshQuota();}}
let speakId=0,sayTok=0;
// ── 語音：依序試，前一個用完、連不上或金鑰錯就換下一個，最後一定有內建語音，口試不會停
let ttsSaid={},ttsHdBad=false;
const ttsMode=()=>["yating","phone","gem","lrf"].includes(S.voice)?S.voice:"free",ttsHas=k=>k==="lrf"?LRF.have():!!(N&&N.speakCloud&&N.hasKey(k)),azReg=()=>S.azRegion.trim().toLowerCase();
const ttsNow=inter=>ttsPlan({mode:ttsMode(),has:ttsHas,region:azReg(),blk:store.get("ttsBlk",{}),now:Date.now(),inter});
const useDay=(k,d,n)=>{const u=store.get(k,{d:"",n:0});store.set(k,{d,n:(u.d===d?u.n:0)+n});},useOf=(k,d)=>{const u=store.get(k,{d:"",n:0});return u.d===d?u.n:0;};
const gemDay=()=>new Date(pacificMidnight(Date.now())).toISOString().slice(0,10),azMon=()=>new Date().toISOString().slice(0,7);
// 各家要的內容。text 已經遮過個資
function ttsJob(k,text,p){const rate=(p.rate||1)*S.speed;
  if(k==="yt")return {k,text,...ytParams(p,rate,p.mood,PERSONAS.findIndex(x=>x.id===p.id))};
  if(k==="az")return {k,region:azReg(),segs:azSegs({...p,base:persona(p.id).rate},rate,text,S.azHd&&!ttsHdBad)};
  return {k:"gem",model:GEM_MODELS[+k.slice(3)],voice:(GEM_VOICE[p.id]||GEM_VOICE.panel)[0],style:gemStyle(p,p.mood,rate,text),text};}
// 送一次。回傳 "ok"（念完或被停止）或失敗原因
function cloudSay(k,job){return new Promise(res=>{const id=++speakId,n=(job.text||job.segs.map(x=>x.t).join("")).length;let t;speakDone=m=>{clearTimeout(t);res(m&&m.kind?m:"ok");};
  t=setTimeout(()=>{if(id===speakId&&speakDone){speakDone=null;res("ok");}},45000+n*600);
  if(k==="yt")useDay("ytUse",new Date().toDateString(),ytUnits(job.text));else if(k==="az")useDay("azUse",azMon(),job.segs.reduce((s,x)=>s+ytUnits(x.t),0));else useDay("gemUse",gemDay(),1);
  N.speakCloud(id,JSON.stringify(job));});}
function ttsBlock(k,m){const b=store.get("ttsBlk",{}),key=m.kind==="key"&&/^gem/.test(k)?"gem":k,o=b[key],n=o&&o.kind===m.kind?(o.n||1)+1:1;b[key]={kind:m.kind,n,until:ttsHold(m.kind,Date.now(),n,m.retry)};store.set("ttsBlk",b);}
const ttsFree=k=>{const b=store.get("ttsBlk",{});if(b[k]){delete b[k];store.set("ttsBlk",b);}};
async function speak(text,p,full){stopSpeak();const tok=sayTok,safe=mask(text);let slow=false;
  for(let plan=ttsNow(!!full||!!IV),i=0;i<plan.length;i++){const k=plan[i];if(slow&&/^gem/.test(k))continue;   // 等太久過一次，這一句就不再等同一家
    if(/^gem/.test(k)&&(store.get("ttsBlk",{}).gem||{}).until>Date.now())continue;
    // 離線台灣口音：中文用它，英文段落用內建英文
    if(k==="lrf"){let z="ok";for(const g of langSegs(safe).length?langSegs(safe):[{lang:"",text:safe}]){if(tok!==sayTok)return;if(g.lang){ROOM.live=0;await speakOne(g.text,p,g.lang);}else{z=await LRF.say(g.text,p,S.speed,sexOf(p)==="男",x=>ROOM.level(x));if(z!=="ok")break;}}if(tok!==sayTok)return;if(z==="ok")return;ttsBlock(k,z);continue;}
    let r="ok";for(const x of k==="yt"?ytSplit(safe):[safe]){const job=ttsJob(k,x,p);r=await cloudSay(k,job);if(tok!==sayTok)return;
      if(r!=="ok"&&k==="az"&&!ttsHdBad&&job.segs.some(g=>g.v===AZ_HD)&&["model","bad","key"].includes(r.kind)){ttsHdBad=true;r=await cloudSay(k,ttsJob(k,x,p));if(tok!==sayTok)return;}
      if(r!=="ok")break;}
    if(r==="ok"){ttsFree(k);return;}
    slow=slow||r.kind==="slow";ttsBlock(k,r);
    if(!ttsSaid[k+r.kind]){ttsSaid[k+r.kind]=1;const nx=plan.slice(i+1).find(x=>!(slow&&/^gem/.test(x))&&!(r.kind==="key"&&/^gem/.test(k)&&/^gem/.test(x)));toast(`${TTS_NAME[k]}${TTS_WHY[r.kind]||TTS_WHY.bad}，改用${nx?TTS_NAME[nx]:"內建語音"}`);}}
  await localSay(text,p,tok);}
// 內建語音：中英夾雜時分段，中文用中文的聲音、英文用英文的聲音
const sexOf=p=>(GEM_VOICE[p.id]||GEM_VOICE.panel)[1];
async function localSay(text,p,tok){const L=langSegs(text);for(const g of L.length?L:[{lang:"",text}]){if(tok!==sayTok)return;await speakOne(g.text,p,g.lang);}}
function speakOne(text,p,lang){return new Promise(res=>{if(!N){setTimeout(res,30);return;}
  const id=++speakId;let t;speakDone=()=>{clearTimeout(t);res();};
  t=setTimeout(()=>{if(id===speakId&&speakDone){speakDone=null;res();}},4000+text.length*(lang?160:450));
  const who=p.who===undefined?PERSONAS.findIndex(x=>x.id===p.id):p.who;
  if(lang&&N.speakEn)return N.speakEn(id,text,p.pitch,Math.min(1.05,p.rate)*S.speed,who);
  N.speak(id,text,p.pitch,p.rate*S.speed,who);});}
// 設定頁試聽：只試指定的那一種，失敗就說原因，不偷換成別的聲音
const TRYTEXT="您好，請先簡單介紹一下自己，並說明為什麼想來我們學校。";
async function tryVoice(job){stopSpeak();const tok=sayTok;if(job.k==="phone")return speakOne(TRYTEXT,{...persona("panel"),who:job.who},"");toast("正在準備聲音……");
  let r="ok",k=job.k;if(k==="gem"){for(let i=0;i<GEM_MODELS.length;i++){k="gem"+i;r=await cloudSay(k,{...job,model:GEM_MODELS[i],text:TRYTEXT,style:gemStyle(persona("panel"),60,1,TRYTEXT)});if(tok!==sayTok)return;if(r==="ok")break;ttsBlock(k,r);if(r.kind==="key"||r.kind==="slow")break;}}
  else r=await cloudSay(k,job);
  if(tok!==sayTok)return;if(r==="ok"){ttsFree(k);if(k!=="az"&&k!=="yt")ttsFree("gem");}else toast(`${TTS_NAME[k]}${TTS_WHY[r.kind]||TTS_WHY.bad}`+(r.text?`（${r.text}）`:""));if(view==="set")redraw();}
// 設定頁的一種語音現在能不能用
const hm=t=>new Date(t).toLocaleTimeString("zh-TW",{hour:"2-digit",minute:"2-digit",hour12:false});
function ttsState(ks){const b=store.get("ttsBlk",{}),L=ks.map(k=>b[k]).filter(x=>x&&x.until>Date.now());if(b.gem&&ks[0]==="gem0"&&b.gem.until>Date.now())return TTS_WHY.key+"，請重新輸入";if(L.length<ks.length)return "可以用";const x=L.sort((a,c)=>a.until-c.until)[0];return `${TTS_WHY[x.kind]}，${x.kind==="key"?"請重新輸入":hm(x.until)+" 後再試"}`;}
const tryRow=(L,f)=>h("div",{cls:"chips"},L.map(x=>btn("▶ "+x[1],()=>f(x[0]),"chip",{"aria-label":"試聽 "+x[1]})));
function keyBtns(slot,name){if(/^[A-Z]/.test(name))name=" "+name;const has=!!(N&&N.hasKey(slot));return [btn(has?`更換${name}金鑰`:`輸入${name}金鑰`,()=>N?N.askKey(slot):toast("這個瀏覽器無法使用這個功能"),"btn sub"),has&&btn(`刪除${name}金鑰`,()=>{if(confirm(`確定刪除${name}金鑰？`)){N.clearKey(slot);render();}},"btn warn")];}
function voiceSet(){const G=ttsHas("gemtts"),A=ttsHas("azspeech"),Y=ttsHas("yating"),n=N&&N.voiceCount?N.voiceCount():1,reg=/^[a-z0-9]{3,30}$/.test(azReg()),now=ttsNow(true)[0];
  const gem=h("div",{cls:"card"},h("b",{},"Gemini 免費層"),h("p",{},G?ttsState(["gem0","gem1"]):"還沒設定金鑰"),G&&h("p",{cls:"mute"},`今天從這裡送出 ${useOf("gemUse",gemDay())} 次`),keyBtns("gemtts","Gemini 語音"),
    G&&[h("p",{},"試聽（每按一次新的聲音，會用掉一次今天的次數）"),tryRow(Object.values(GEM_VOICE).map(v=>[v[0],`${v[0]} ${v[1]}，${v[2]}`]),v=>tryVoice({k:"gem",voice:v}))],
    h("p",{},"Gemini 沒有台灣專用的聲音，只能用文字要求口音，念出來可能不像台灣人。請先試聽。"),h("details",{},h("summary",{},"怎麼申請、次數、隱私"),h("p",{},"到 aistudio.google.com 用 Google 帳號建立 API 金鑰。請用沒有開啟付款的專案；開了付款就會收費。可以和上面接 AI 的 Gemini 金鑰相同，但要在這裡再填一次。"),h("p",{},"免費次數很少。多位使用者回報每個模型一天約 10 次，Google 沒有在文件公布，請以 AI Studio 顯示的為準。所以只有正式口試才用 Gemini，朗讀題目和念結果用下一個語音。台灣時間下午三、四點重新計算。"),
      h("p",{},h("b",{},"免費層的內容會被 Google 用來改進產品，可能有真人看到。"),"委員說的話裡可能提到你的回答。姓名、電話和信箱會先遮掉再送出，但不保證全部認得出來。不想讓 Google 使用，就不要填這把金鑰。")));
  const az=h("div",{cls:"card"},h("b",{},"Azure 免費方案 F0（台灣聲音）"),h("p",{},!A?"還沒設定金鑰":!reg?"還沒填地區":ttsState(["az"])),A&&h("p",{cls:"mute"},`這個月從這裡送出約 ${useOf("azUse",azMon()).toLocaleString("en-US")} 個計費字元，免費方案一個月 500,000`),
    h("label",{cls:"f",for:"f-azRegion"},"語音資源的地區"),h("input",{id:"f-azRegion",type:"text",placeholder:"例：eastasia",maxlength:"30",value:S.azRegion,autocapitalize:"off",on:{input:e=>{S.azRegion=e.target.value;save();},change:()=>redraw()}}),h("p",{},""),keyBtns("azspeech","Azure 語音"),
    A&&reg&&[h("p",{},"試聽台灣口音的聲音"),tryRow(AZ_VOICES.map(v=>[v[0],`${v[2]} ${v[1]}`]),v=>tryVoice({k:"az",region:azReg(),segs:[{v,t:TRYTEXT,p:0,r:0}]})),h("label",{cls:"switch"},"曉臻改用 HD 版",h("input",{type:"checkbox",checked:!!S.azHd,on:{change:e=>{S.azHd=e.target.checked;ttsHdBad=false;save();}}})),h("p",{cls:"mute"},"HD 不確定包含在免費方案，也不是每個地區都有。先按試聽，不行會自動用一般版。")],
    h("details",{},h("summary",{},"怎麼申請、費用、隱私"),h("p",{},"在 Azure 入口網站建立「語音」資源，定價層一定要選 Free F0。選到 S0 會收費。地區和金鑰在資源的「金鑰和端點」頁。"),h("p",{},"同一分鐘最多 20 次，太頻繁時會先換下一個語音。中文一個字算 2 個字元。"),h("p",{},"委員說的話會傳到微軟轉成語音，姓名、電話和信箱會先遮掉。")));
  const lr=h("div",{cls:"card"},h("b",{},"離線台灣口音"),h("p",{},"不用金鑰、不連網，文字不會離開裝置。女聲和男聲各一，每位委員的語速、音高和語氣不同。"),tryRow([["warm","女聲，溫和"],["rush","女聲，明快"],["doubt","男聲，沉穩"],["cold","男聲，嚴肅"]],id=>{stopSpeak();LRF.say("您好，請坐。我們先請您簡單介紹自己。當時您為什麼這樣決定？",persona(id),S.speed,sexOf(persona(id))==="男").then(r=>{if(r!=="ok")toast("這個裝置不能用離線語音，會改用其他語音");});}),h("p",{cls:"mute"},"採用開源的 luroufan-tts（Apache 2.0），訓練資料是台灣口音的公開語料。模型很小，聽得出是合成的。"));
  const ph=h("div",{cls:"card"},h("b",{},"最後：瀏覽器內建語音"),h("p",{cls:"mute"},"不用金鑰、不限次數。前面都不能用時，自動用這個把口試做完。"),tryRow(Array.from({length:Math.max(1,Math.min(6,n))},(_,i)=>[i,"內建 "+(i+1)]),i=>tryVoice({k:"phone",who:i})));
  const yt=()=>{const u=useOf("ytUse",new Date().toDateString());return h("div",{cls:"card"},h("b",{},"雅婷（台灣口音，用完要自己付費）"),h("p",{},Y?ttsState(["yt"]):"還沒設定金鑰"),keyBtns("yating","雅婷"),
    Y&&[h("p",{},"試聽"),tryRow([["zh_en_female_1","女聲 1"],["zh_en_female_2","女聲 2"],["zh_en_male_1","男聲 1"],["zh_en_male_2","男聲 2"]],m=>tryVoice({k:"yt",text:TRYTEXT,model:m,speed:1,pitch:1,energy:1}))],h("p",{},`今天送出 ${u} 個計費字元，最多約 NT$${ytCost(u)}。`),
    h("p",{cls:"mute"},"到 developer.yating.tw 註冊就能拿到金鑰，官網寫新會員送等值 NT$1,000 的點數，用完要自己付費。中文一個字算 2 個字元，實際扣多少以雅婷的後台為準。"),h("p",{cls:"mute"},"委員說的話會傳給雅婷智慧，姓名、電話和信箱會先遮掉。它沒有情緒選項，App 用語速、音調和力度表現心情。不能用時，會依下面的順序換。"));};
  return [h("h2",{},"面試官的聲音"),chips([["free","台灣口音，自動切換（建議）"],["lrf","離線台灣口音"],["yating","雅婷"],["gem","Gemini"],["phone","只用裝置內建"]],ttsMode(),v=>{store.set("ttsBlk",{});ttsSaid={};if(v==="lrf"||v==="free")LRF.reset();setv("voice",v);}),
    h("p",{},"下一場會先用：",h("b",{},now?TTS_NAME[now]:"內建語音")),h("p",{cls:"mute"},"中文只用台灣的聲音。找不到時只顯示文字，不會換成其他地區的口音。"),LRF.have()&&ttsMode()!=="phone"&&lr,ttsMode()==="yating"&&yt(),ttsMode()==="gem"&&gem,!["phone","lrf"].includes(ttsMode())&&az,ph];}
function stopSpeak(){speakId++;sayTok++;LRF.stop();if(N)N.stopSpeak();const f=speakDone;speakDone=null;if(f)f();}
// ── 導覽
const fill=(e,kids)=>{e.textContent="";e.append(...kids);};
let view="home",arg=null;const VIDTEXT=["他問你核銷出錯的經驗，你說你大學辦過活動。", "講得很順，可是沒有答到。", "先抓題目裡的字：一次、核銷、出錯。", "他要聽的，是一件真的發生過的事。", "救法很簡單。", "第一句，就用他的題目開頭：我遇過一次核銷出錯，是收據抬頭打錯。", "接著說三件事：發生什麼，你做了什麼，最後怎麼樣。", "沒聽清楚，不要硬答。", "先問：您想了解的是哪一部分？", "被當場吐槽，也別慌。", "停一秒，說：您說得對，我剛才沒有回答到重點。", "然後馬上回到題目。", "先答題目，再講故事。", "現在，去練一題。"];
const backTo={lobby:"home",human:"log",vid:"home",refs:"set",care:"home",q:"bank",add:"bank",rep:"log",setup:"home",prep:"home",single:"bank",reflect:"log",talk:"home",backup:"set"};
const TABS=[["home","練習"],["bank","題庫"],["log","紀錄"],["set","設定"]];
let repTab="top";
function go(v,a=null){if(v==="home"||v==="set")setTimeout(refreshQuota,0);stopSpeak();document.querySelectorAll("video").forEach(x=>x.pause());if(TK&&TK.on)tkEnd(true);if(v==="rep")repTab="top";view=v;arg=a;render();scrollTo(0,0);}
function render(){
  const full=view==="iv";nav.hidden=full||view==="lobby";document.body.classList.toggle("inroom",full);if(!full&&!IV)ROOM.stop();app.className=full?"full":"";
  fill(nav,TABS.map(([v,t])=>btn(t,()=>go(v),"",{"aria-current":(v===view||backTo[view]===v)?"page":null})));
  fill(app,[VIEWS[view]()].flat(9).filter(Boolean));}
const chips=(opts,val,fn,multi)=>h("div",{cls:"chips"},opts.map(([v,t])=>btn(t,()=>fn(v),"chip",{"aria-pressed":String(multi?val.includes(v):val===v)})));
const setv=(k,v)=>{S[k]=v;save();const y=scrollY;render();scrollTo(0,y);};
const field=(label,k,ph,rows)=>[h("label",{cls:"f",for:"f-"+k},label),h("textarea",{id:"f-"+k,placeholder:ph,maxlength:"6000",value:S[k],on:{input:e=>{S[k]=e.target.value;save();}}})];
const line=(label,k,ph,max=40)=>[h("label",{cls:"f",for:"f-"+k},label),h("input",{id:"f-"+k,type:"text",placeholder:ph,maxlength:String(max),value:S[k],on:{input:e=>{S[k]=e.target.value;save();},change:()=>{const g=k==="target"&&S.field==="school"?LEVEL.guess(S.target):"";if(g&&g!==S.school){setv("school",g);toast("已改用"+g+"的題目");}}}})];
const card=x=>x&&h("div",{cls:"notice"},h("p",{},x.desc),h("p",{},"應對："+x.tip),x.src&&h("p",{cls:"mute"},"出處："+x.src));
let SND=0;   // SND：1 剛試聽完、2 沒有聲音
const SNDHELP=["把媒體音量調大。邊放聲音邊按音量鍵，鈴聲音量不算。","關掉靜音模式，拔掉或關掉藍牙耳機再試。","Android：系統設定搜尋「文字轉語音」，選 Google 語音服務，安裝中文（台灣）。","iPhone：設定、輔助使用、朗讀內容、聲音，下載中文（台灣）。","不要在 LINE、Facebook 裡面開網頁，請改用 Chrome 或 Safari 打開。"];
async function soundTest(){SND=0;const v=N&&N.volume?N.volume():-1;if(v===0)toast("手機的媒體音量是 0，請先調大");await speak("你好，我是今天的面試官。聽得到我的聲音嗎？",persona("warm"));if(view==="home"){SND=1;redraw();}}
const redraw=()=>{const y=scrollY;render();scrollTo(0,y);};
const VIEWS={
 home(){
  const due=dueNow(store.get("due",[]),Date.now());
  return [
  h("h1",{},"校務口試室"),h("p",{cls:"mute"},S.target.trim()?`準備應徵：${S.target.trim()} ${S.unit.trim()}`:"台灣職場面試練習，含學校行政與七種職類"),
  S.plan&&h("div",{cls:"notice"},h("b",{},"你的計畫"),h("p",{},S.plan),btn("不用提醒了",()=>{S.plan="";save();redraw();},"link")),
  due.length>0&&h("div",{cls:"card"},h("b",{},`今天有 ${due.length} 題該複習`),h("p",{cls:"mute"},"上次沒答好的題目，隔幾天再答一次，比同一天一直重看記得久。"),btn(`複習 ${Math.min(5,due.length)} 題`,()=>startInterview(due.slice(0,5).map(x=>x.q),false,true),"btn sub")),
  h("div",{cls:"row"},btn("試聽聲音",soundTest,"btn sub"),btn(resumeBusy||(S.profile.trim()?"更換履歷":"上傳履歷"),importResume,"btn sub",{disabled:!!resumeBusy})),
  S.profile.trim()?h("p",{cls:"mute"},"已有履歷內容，",btn("查看或刪除",()=>go("setup"),"link")):h("p",{cls:"mute"},"可用 Word、PDF、照片或純文字。只放自己的，別人的個資會先遮掉。"),
  SND&&h("div",{cls:"card"},h("b",{},SND===1?"有聽到面試官說話嗎？":"沒有聲音時，照順序試"),SND===1?h("div",{cls:"row"},btn("有",()=>{SND=0;redraw();},"btn sub"),btn("沒有",()=>{SND=2;redraw();},"btn sub")):[h("ol",{},SNDHELP.map(t=>h("li",{},t))),btn("再試一次",soundTest,"btn sub"),btn("關閉",()=>{SND=0;redraw();},"link")]),
  (d=>d&&h("div",{cls:"card"},h("b",{},d.t),h("p",{},d.s),d.go==="add"?btn("記下被問到的題目",()=>go("add"),"btn sub"):d.go?btn("打開面試準備",()=>go("prep"),"btn sub"):null,d.d<0&&btn("換下一間，清除日期",()=>{S.date="";save();redraw();},"link")))(dayPlan(S.date,Date.now())),
  (r=>r&&r.turns&&r.turns.length&&h("div",{cls:"card"},h("b",{},"上次口試沒有做完"),h("p",{},`已回答 ${r.turns.length} 次，內容還在。`),btn("看結果",()=>{const L=store.get("log",[]);L.unshift(r);store.set("log",L.slice(0,40));store.set("draft",null);go("rep",r.id);},"btn sub"),btn("不用了",()=>{store.set("draft",null);redraw();},"link")))(store.get("draft",null)),
  h("div",{cls:"notice"},h("b",{},"正式視訊面試，會有三到五位主管"),h("p",{},"每位主管的職稱和溝通風格不同，評估標準都一樣。聽不清楚可以請他再說一次，也可以反問。")),
  h("h2",{},"題數"),chips([[5,"5 題，短"],[9,"9 題，一般"],[12,"12 題，完整"]],S.count,v=>setv("count",v)),h("p",{cls:"mute"},`約 ${FLOW.mins(S.count)} 分鐘。主管會依回答追問，每題最多兩次。可以隨時結束，已經回答的仍會整理成報告。`),
  h("h2",{},"應徵職類"),chips(FIELD.names,S.field,v=>{S.title="";setv("field",v);}),S.field==="school"&&[h("h2",{},"學校類型"),chips(LEVEL.NAMES.map(x=>[x,x]),S.school,v=>setv("school",v)),h("p",{cls:"mute"},"大學問系所、選課、計畫和助理聘用；高中職問課務、段考、學習歷程和家長；國中、國小各有自己的題目。"),h("h2",{},"應徵職務")],S.field==="school"?chips([["admin","行政助理"],["project","專案助理"]],S.role,v=>setv("role",v)):chips(FIELD.F[S.field].jobs.map(x=>[x,x]),S.title,v=>setv("title",S.title===v?"":v)),h("p",{cls:"mute"},"每個職類的題目、能力和占比都不同。"),
  h("h2",{},"面試方式"),chips([["formal","正式面試"],["practice","練習回饋"]],S.mode,v=>setv("mode",v)),h("p",{cls:"mute"},S.mode==="practice"?"每個階段結束後，先給具體評論再繼續。評估標準和正式面試相同。":"過程中不評論也不顯示分數，結束後才看報告。"),
  h("h2",{},"英文"),chips([["rand","隨機"],["","不考"],["few","偶爾問 1 題"],["mix","突然問 1 到 2 題"],["half","一半英文"],["all","全英文"]],S.eng,v=>setv("eng",v)),
  S.eng&&h("p",{cls:"mute"},(S.eng==="rand"?"多半不考，有時突然問一兩題，偶爾整場都是英文。":S.eng==="few"?"大約三場會有一場，突然問一題英文。":S.eng==="mix"||S.eng==="half"?"中文面試到一半，會突然請你用英文回答。":"面試官全程說英文，看不懂可以按「看中文意思」。")+"用簡單的短句就好。"+(aiReady()?"":"沒有接 AI 時，只檢查長度、例子和連接詞，不會改文法。")),
  h("p",{},""),btn("更多設定：職缺、履歷、論文、題目類別",()=>go("setup"),"btn sub"),btn(`面試準備：我的故事（${STORIES.filter(x=>storyDone(store.get("stories",{})[x.id])).length} / 5）與檢查表`,()=>go("prep"),"btn sub"),btn("固定題檢測：同樣 5 題，看有沒有進步",()=>startInterview(null,true),"btn sub"),btn("教學短片：答到點上（48 秒）",()=>go("vid"),"btn sub"),btn("口語練習：同一段話講三遍",()=>{TK=null;go("talk");},"btn sub"),
  mineOut()?swapCard():S.provider==="mine"&&hasKey()?[quotaBar(),QT&&mineLeft()<per()*1.2&&h("p",{cls:"mute"},"剩下的額度可能不夠練完一場。用完會自動改用內建追問，不會中斷。")]:null,
  !aiReady()&&!mineOut()&&h("div",{cls:"notice"},h("p",{},"目前沒有接 AI，面試官照固定規則追問，一樣可以練。接上後會聽懂內容並講評。"),btn("設定 AI",()=>go("set"),"link")),
  h("div",{cls:"startbar"},h("p",{cls:"mute"},`${jobName(S)}，${S.count} 題，委員隨機${S.eng==="all"?"，全英文":S.eng?"，可能問英文":""}`),btn("開始口試",begin))];},
 vid(){const v=h("video",{src:"onpoint.mp4",poster:"onpoint.jpg",controls:"",playsinline:"",preload:"metadata","aria-label":"教學短片：答到點上，內容和下面的文字相同"}),bad=h("p",{cls:"no",hidden:true},"這個裝置播不出影片，請看下面的文字，內容一樣。");v.addEventListener("error",()=>{bad.hidden=false;});
  return [h("h1",{},"答到點上"),h("p",{cls:"mute"},"48 秒，有聲音也有字幕。"),h("div",{cls:"vid"},v),bad,h("details",{},h("summary",{},"看文字版"),VIDTEXT.map(t=>h("p",{},t))),h("p",{},""),btn("開始口試",begin),btn("先練說故事：我的故事",()=>go("prep"),"btn sub"),h("p",{cls:"mute"},"影片用開源工具 explainer-video（MIT）製作，配音是開源語音模型 Kokoro（Apache 2.0）合成的，不是真人。")];},
 prep(){const all=store.get("stories",{}),ck=store.get("prep",{}),n=STORIES.filter(x=>storyDone(all[x.id])).length;
  const put=(id,k,v)=>{const a=store.get("stories",{});a[id]={...(a[id]||{}),[k]:v};store.set("stories",a);};
  return [h("h1",{},"面試準備"),
  h("h2",{},"我的故事"),h("p",{cls:"mute"},`已備好 ${n} / 5 件。只寫真的發生過的事，幾個關鍵字就夠，不用寫成稿子。`),
  STORIES.map(x=>{const s=all[x.id]||{};return h("details",{cls:"box"},h("summary",{},x.name+(storyDone(s)?"（已備好）":"")),
    [["s","當時的情況",x.ph],["a","我做了什麼","例：我先……，再……"],["r","結果","例：三天完成，沒有再被退件"]].map(([k,t,ph])=>[h("label",{cls:"f",for:`s-${x.id}-${k}`},t),h("input",{id:`s-${x.id}-${k}`,type:"text",maxlength:"120",placeholder:ph,value:s[k]||"",on:{input:e=>put(x.id,k,e.target.value)}})]));}),
  h("p",{cls:"mute"},"存在這個瀏覽器。接上 AI 時，講評會用到這些故事，請不要寫別人的姓名或電話。"),
  h("h2",{},"面試前檢查表"),h("div",{cls:"card"},["看完徵才公告，圈出三個重點工作","查這所學校最近的一則新聞或活動","確認薪資、契約期間與上班時間","五件故事各講過一次，不看稿","準備兩個想問他們的問題","找一位真人練過一次","證件、作品和履歷各印一份","查好路線，抓提早二十分鐘到","練敲門、問好、坐下，到講出第一句話"].map((t,i)=>h("label",{cls:"switch"},t,h("input",{type:"checkbox",checked:!!ck[i],on:{change:e=>{const c=store.get("prep",{});c[i]=e.target.checked;store.set("prep",c);}}})))),
  btn("清空檢查表，準備下一間",()=>{store.set("prep",{});redraw();},"btn sub"),
  h("h2",{},"你也在選他們"),h("div",{cls:"card"},h("p",{},"面試時留意這幾件事，結束後自己想一遍："),h("ul",{},["這個職位為什麼出缺？上一位做了多久？","遇到問題，誰會教你、誰能代理你？","他們怎麼談離開的人和現在的同事？","加班、假日活動和補休怎麼算？","面試時他們有沒有尊重你？","最忙的是哪幾個月？那時候每天做到幾點？","這份工作最多人不喜歡的是哪一部分？"].map(t=>h("li",{},t))),h("p",{cls:"mute"},"先知道工作好和不好的兩面，進去後落差比較小。參考：Earnest、Allen 與 Landis（2011，Personnel Psychology）的真實工作預覽研究。")),
  h("h2",{},"怎麼練表達"),h("div",{cls:"card"},h("ol",{},["先說結論，再說一件真的事，最後說結果。","同一段話講三遍：2 分鐘、90 秒、60 秒，每遍都講完。","隔幾天換一題再練，不要同一天一直重複同一段。","聽自己的錄音或逐字稿，一次只改一件事：語速、停頓或口頭禪。","講給一位會點頭的朋友聽，再講給比較嚴格的人聽。"].map(t=>h("li",{},t))),btn("開始口語練習",()=>{TK=null;go("talk");},"btn sub")),
  h("h2",{},"如果單位只有你一個助理"),h("div",{cls:"card"},h("p",{},"先想好你適合哪一種方式："),h("p",{},h("b",{},"專注把事做好"),"　排出工作月曆、看得到進度，適合重視自主的人。"),h("p",{},h("b",{},"主動經營往來"),"　固定找其他處室的窗口互相幫忙，適合重視關係的人。"),
   h("p",{cls:"mute"},"參考：張琦等（2026，管理學報）。226 位中國大陸員工的問卷，兩種方式的效果看個人傾向；不是因果證明，也不是學校的資料。長期覺得孤單、影響到生活時，找信任的人或專業人員聊聊。"))];},
 setup(){return [
  h("h1",{},"這場口試的設定"),
  h("h2",{},"應徵的職缺"),line("職缺連結","jobUrl","貼上徵才公告的網址",500),h("p",{},""),h("p",{cls:"mute"},"網頁版不會自動讀網址，請把公告內容貼到下面的「職缺說明」。"),
  line("學校","target","例：國立臺灣大學"),line("單位或計畫","unit","例：教務處"),
  line("職缺名稱","title","例：營養午餐助理"),
  h("label",{cls:"f",for:"f-date"},"面試日期（可以不填）"),h("input",{id:"f-date",type:"date",value:S.date,on:{change:e=>{S.date=e.target.value;save();}}}),
  field("職缺說明","job","也可以直接把工作內容貼在這裡"),
  S.field==="school"&&h("p",{cls:"mute"},"目前選的是"+S.school+"。填校名會自動判斷，也可以在首頁改。"),
  h("h2",{},"你的工作年資"),chips([["none","沒有工作經驗"],["lt1","不到 1 年"],["y3","1 到 3 年"],["y5","3 年以上"]],S.years,v=>setv("years",S.years===v?"":v)),
  h("h2",{},"自我介紹限時"),chips([["rand","隨機 1、3、5 分鐘"],[60,"1 分鐘"],[180,"3 分鐘"],[300,"5 分鐘"],["","不限時"]],S.introT,v=>setv("introT",v)),h("p",{cls:"mute"},"按下「開始回答」就倒數，時間到自動停止。只有自我介紹會限時。五分鐘不用講滿，重點說完就可以停。"),
  h("h2",{},"回答前先準備"),chips([["","不要，直接回答"],[60,"每題給 60 秒"]],S.prepT,v=>setv("prepT",v)),h("p",{cls:"mute"},"剛開始練時可以先想再說，想好了隨時能開始。真的口試多半不會給你時間，熟了就關掉。"),
  h("h2",{},"不當提問的應對練習"),chips([["some","隨機出現"],["often","常常出現"],["off","不要出現"]],S.imp,v=>setv("imp",v)),h("p",{cls:"mute"},"每場抽籤決定，有的場次完全沒有，有的一到三題。內容是婚姻、生育、家庭、私人生活、不合理加班或帶偏見的問題。只練怎麼守住界線，不進能力評分。"),
  h("label",{cls:"switch"},"高壓面試：主管會打斷、質疑，語氣較硬",h("input",{type:"checkbox",checked:S.harsh,on:{change:e=>{S.harsh=e.target.checked;save();}}})),h("p",{cls:"mute"},"預設關閉。一般正式面試不會這樣，想練習面對壓力時再打開。"),
  h("label",{cls:"switch"},"看結果前，先自己檢討一分鐘",h("input",{type:"checkbox",checked:S.reflect,on:{change:e=>{S.reflect=e.target.checked;save();}}})),
  h("h2",{},"題目類別"),h("p",{cls:"mute"},"都不選就是綜合出題。"),
  chips(Object.entries(CATS).filter(x=>x[0]!=="eng"),S.cats,v=>setv("cats",S.cats.includes(v)?S.cats.filter(x=>x!==v):S.cats.concat(v)),true),
  h("h2",{},"我的履歷"),btn(resumeBusy||"匯入履歷檔案",importResume,"btn sub",{disabled:!!resumeBusy}),
  h("p",{cls:"mute"},"可用 Word（.docx）、PDF、照片或純文字。Word 和純文字在瀏覽器裡直接讀取；PDF 和照片要傳給你選的 AI 判讀。"),
  h("div",{cls:"notice"},h("b",{},"只放你自己的履歷"),h("p",{},"推薦人、主管、同事、學生的姓名和聯絡方式會先遮掉，再存進來。名字沒辦法全部認出來，請自己再看一次。")),
  S.profile.trim()&&h("div",{cls:"row"},btn("再遮一次個資",()=>{const a=S.profile,b=redact(a);S.profile=b;save();redraw();toast(a===b?"沒有找到新的個資，請自己再看一次":"已遮掉找到的個資");},"btn sub"),btn("刪除履歷",()=>{if(confirm("確定刪除「我的經歷」和履歷專屬題？練習紀錄裡的回答不會刪除。")){S.profile="";save();store.set("mine",store.get("mine",[]).filter(x=>!x.gen));const L=store.get("log",[]);L.forEach(r=>{r.profile="";});store.set("log",L);store.set("draft",null);redraw();toast("已刪除");}},"btn warn")),
  field("我的經歷","profile","例：大學行銷系畢業，做過兩年門市人員，辦過一場八十人的講座……"),
  line("論文題目","thesis","沒有寫過就留空",120),
  S.weak.length>0&&[h("h2",{},"面試官記得的弱點"),h("p",{cls:"mute"},"下一場會繼續追打。已經改善的可以按一下刪除。"),h("div",{cls:"chips"},S.weak.map(w=>btn(w+"　刪除",()=>setv("weak",S.weak.filter(x=>x!==w)),"chip")))],
  btn(resumeBusy||"依履歷出 8 題質疑題",makeResumeQ,"btn sub",{disabled:!!resumeBusy}),
  allQ().some(x=>x.gen)&&h("p",{cls:"mute"},`目前有 ${allQ().filter(x=>x.gen).length} 題履歷專屬題，綜合出題時會自動加入。`),
  h("p",{cls:"mute"},"這兩段存在這個瀏覽器裡，使用 AI 時會傳給你選的 AI 服務。請不要寫身分證字號、電話或地址。"),
  btn("開始口試",begin)];},
 bank(){const f=arg||{};const mark=store.get("mark",{});
  const list=allQ().filter(x=>((g=>g==="all"||(g==="school"?!x.field:x.field===g||x.field==="*"))(f.g||S.field))&&(!f.l||LEVEL.ok(x,f.l)&&(!x.lv||(x.lv==="u")===(f.l==="大學")))&&(!f.c||x.c===f.c)&&(!f.s||(x.q+(x.zh||"")+(x.k||[]).join("")).toLowerCase().includes(f.s.toLowerCase()))&&(!f.m||mark[x.id]===f.m)&&(!f.t||(f.t==="real"?x.src==="real":f.t==="core"?!x.fm:x.fm===f.t)));
  const lim=f.n||40;
  const box=h("div",{},list.slice(0,lim).map(x=>h("button",{type:"button",cls:"item",on:{click:()=>go("q",x.id)}},x.q,h("span",{cls:"mute"},(x.zh?x.zh+" · ":"")+catOf(x)+(mark[x.id]==="ok"?" · 已熟":mark[x.id]==="weak"?" · 待加強":"")))));
  if(list.length>lim)box.append(btn(`再顯示 40 題，還有 ${list.length-lim} 題`,()=>{const y=scrollY;arg={...f,n:lim+40};render();scrollTo(0,y);},"btn sub"));
  if(!list.length)box.append(h("p",{cls:"mute"},"沒有符合的題目，換個條件試試。"));
  const inp=h("input",{type:"text",placeholder:"搜尋題目或要點","aria-label":"搜尋題目",value:f.s||"",on:{change:e=>go("bank",{...f,s:e.target.value.trim()})}});
  return [h("div",{cls:"top"},h("h1",{},"題庫"),btn("新增題目",()=>go("add"),"link")),h("p",{cls:"mute"},`共 ${allQ().length} 題，目前顯示 ${list.length} 題`),inp,
   h("label",{cls:"f",for:"fg"},"職類"),h("select",{id:"fg",on:{change:e=>go("bank",{...f,n:0,c:"",g:e.target.value})}},FIELD.names.concat([["all","全部職類"]]).map(([v,t])=>{const o=h("option",{value:v},t);if((f.g||S.field)===v)o.selected=true;return o;})),
   (f.g||S.field)==="school"&&[h("label",{cls:"f",for:"fl"},"學校類型"),h("select",{id:"fl",on:{change:e=>go("bank",{...f,n:0,l:e.target.value})}},[["","全部"]].concat(LEVEL.NAMES.map(x=>[x,x])).map(([v,t])=>{const o=h("option",{value:v},t);if((f.l||"")===v)o.selected=true;return o;}))],
   h("label",{cls:"f",for:"cat"},"類別"),h("select",{id:"cat",on:{change:e=>go("bank",{...f,c:e.target.value})}},h("option",{value:""},"全部類別"),Object.entries(CATS).map(([v,t])=>{const o=h("option",{value:v},t);if(f.c===v)o.selected=true;return o;})),
   h("label",{cls:"f",for:"fm"},"問法"),h("select",{id:"fm",on:{change:e=>go("bank",{...f,n:0,t:e.target.value})}},[["","全部問法"],["real","網友實戰題"],["core","一般提問"]].concat(Object.entries(FORMS).map(([v,x])=>[v,x.n])).map(([v,t])=>{const o=h("option",{value:v},t);if((f.t||"")===v)o.selected=true;return o;})),
   h("p",{},""),chips([["","全部"],["weak","待加強"],["ok","已熟"]],f.m||"",v=>go("bank",{...f,m:v})),box];},
 q(){const x=allQ().find(y=>y.id===arg);if(!x)return h("p",{},"找不到這一題。");const mark=store.get("mark",{});
  const setM=v=>{mark[x.id]=mark[x.id]===v?"":v;store.set("mark",mark);render();};
  return [h("div",{cls:"top"},h("span",{cls:"mute"},catOf(x)+(x.fm?"，"+FORMS[x.fm].n:x.src?"，網友實戰題":"")),btn("回題庫",()=>go("bank",{c:x.c}),"link")),h("h1",{},x.q),x.zh&&h("p",{cls:"mute"},x.zh),x.zh&&glossFor(x.zh).length>0&&h("p",{cls:"mute"},"用語："+glossFor(x.zh).map(g=>g[0]+" "+g[1]).join("；")),
   btn("練這一題",()=>startInterview([x])),x.tp&&btn("同一情境，換五種問法連續練",()=>startInterview(shuffle(BIG.filter(y=>y.tp===x.tp)).slice(0,5)),"btn sub"),btn("朗讀題目",()=>speak(x.q,persona("warm")),"btn sub"),
   aimOf(x)&&h("p",{},h("b",{},"可能在考："),aimOf(x)),h("h2",{},"答題要點"),(x.k||[]).length?h("ul",{cls:"card",style:null},x.k.map(t=>h("li",{},t))):h("p",{cls:"mute"},"沒有填寫要點。"),
   (x.f||[]).length?[h("h2",{},"可能的追問"),h("ul",{},x.f.map(t=>h("li",{},t)))]:null,
   x.sm&&[h("h2",{},"可以這樣說"),h("div",{cls:"card"},h("p",{},x.sm),h("p",{cls:"mute"},"方括號換成你自己的真實內容，不要整段背。"),btn("聽這一段",()=>speak(x.sm,persona("warm")),"btn sub"))],
   x.n&&h("div",{cls:"notice"},x.n),
   !x.lang&&h("details",{cls:"box"},h("summary",{},"題目資料"),[["適用產業",x.field?x.field==="*"?"各職類共用":FIELD.name(x.field):"學校行政與教育"],["適用職務",x.field&&FIELD.F[x.field]?FIELD.F[x.field].jobs.join("、"):x.r==="admin"?"行政助理":x.r==="project"?"專案助理":"行政助理、專案助理"],["對應能力",SC.compsOf(x,SC.jobModel({field:x.field&&x.field!=="*"?x.field:"school",role:x.r==="project"?"project":"admin"})).map(c=>SC.COMP[c].n).join("、")||"不評能力，只了解動機或背景"],["設計目的",x.aim||aimOf(x)],["要蒐集的證據",(x.k||[]).join("、")],["適用學校",!x.field&&(x.sl?x.sl.join("、"):x.lv==="u"?"大學":x.lv==="k"?"高中職、國中、國小":"各級學校")],["依據",x.lq?x.src2:x.src2?FIELD.SRC[x.src2]:x.src==="real"?"台灣求職者公開分享的面試題，文字重寫":"依學校工作內容拆解設計"],["最後審查",x.rev||REVIEW.DAY]].map(([a,b])=>b&&h("p",{},h("b",{},a+"："),b)),SC.compsOf(x,SC.jobModel({field:x.field&&x.field!=="*"?x.field:"school",role:"admin"})).map(c=>h("details",{},h("summary",{},SC.COMP[c].n+"的評分標準"),SC.COMP[c].b.map((t,i)=>h("p",{cls:"mute"},`${i+1} 分：${t}。`))))),
   h("h2",{},"熟練度"),chips([["weak","待加強"],["ok","已熟"]],mark[x.id],setM),
   x.id[0]==="m"&&[h("p",{},""),btn("刪除這一題",()=>{if(confirm("確定刪除這一題？刪除後無法復原。")){store.set("mine",store.get("mine",[]).filter(y=>y.id!==x.id));go("bank");}},"btn warn")]];},
 add(){const q=h("textarea",{id:"aq",maxlength:"300",placeholder:"例：你如何處理學生申訴？"}),k=h("textarea",{id:"ak",placeholder:"一行寫一個要點"}),f=h("textarea",{id:"af",placeholder:"一行寫一個追問，可以留空"}),
  c=h("select",{id:"ac"},Object.entries(CATS).map(([v,t])=>h("option",{value:v},t)));const L=e=>e.value.split("\n").map(t=>t.trim()).filter(Boolean).slice(0,12);
  return [h("h1",{},"新增題目"),h("label",{cls:"f",for:"aq"},"題目"),q,h("label",{cls:"f",for:"ac"},"類別"),c,h("label",{cls:"f",for:"ak"},"答題要點"),k,h("label",{cls:"f",for:"af"},"可能的追問"),f,h("p",{},""),
   btn("儲存題目",()=>{if(!q.value.trim())return toast("請先填寫題目");const m=store.get("mine",[]);m.push({id:"m"+Date.now(),...(lineLang(q.value)?{lang:"en"}:{}),c:lineLang(q.value)?"eng":c.value,r:"both",d:2,q:q.value.trim(),k:L(k),f:L(f)});if(store.set("mine",m)){toast("已新增");go("bank",{c:c.value});}}),btn("取消",()=>go("bank"),"btn sub")];},
 log(){const L=store.get("log",[]);return [h("h1",{},"練習紀錄"),!L.length&&h("p",{cls:"mute"},"還沒有紀錄。完成一場口試後會存在這裡。"),
  (z=>z.length>1&&h("div",{cls:"card"},h("b",{},"最近的職務能力"),h("p",{},z.join(" → ")),h("p",{cls:"mute"},"滿分 5。題目不同，差 0.5 以內不代表進步或退步。舊算法的分數不列入。")))(L.filter(r=>!r.std).map(scoreOf).filter(f=>f&&f.score).slice(0,6).reverse().map(f=>f.score.toFixed(1))),
  (A=>A.length>0&&h("div",{cls:"card"},h("b",{},"能力累積"),A.map(x=>[cBar(SC.COMP[x.c].n,x.v*20,x.n>=3?x.v.toFixed(1):"未定"),h("p",{cls:"mute"},`${x.n} 題證據`+(x.n<3?"，至少 3 題才列分數":""))]),h("p",{cls:"mute"},"最近 20 場、AI 評過的題目平均。只和自己比，不能預測錄取。")))((()=>{const o={};L.filter(r=>!r.again).slice(0,20).forEach(r=>r.turns.forEach(t=>{if(t.sc)for(const c in t.sc.R){const y=t.sc.R[c];if(y.s!==null&&y.cf!=="low")(o[c]=o[c]||[]).push(y.s);}}));return Object.keys(SC.COMP).filter(c=>o[c]).map(c=>({c,n:o[c].length,v:o[c].reduce((a,b)=>a+b,0)/o[c].length}));})()),
  (K=>K.length>0&&h("div",{cls:"card"},h("b",{},"你各種題型的表現"),K.map(x=>{const b=h("b",{});b.style.width=x.avg*20+"%";return h("div",{cls:"bar"},x.name,h("i",{},b),`${x.avg} 分`);}),K[0].avg<4&&btn(`專練最弱的「${K[0].name}」`,()=>{const q=pickKind(allQ(),K[0].k,5,S);q.length?startInterview(q):toast("這類題目不夠");},"btn sub"),h("p",{cls:"mute"},"滿分 5 分，最近 20 場的平均，至少兩題才列。題數少時只供參考。")))(kindStats(L,qOf)),
  L.map(r=>h("button",{type:"button",cls:"item",on:{click:()=>go("rep",r.id)}},`${r.std?"固定題檢測":persona(r.persona).name} · ${r.role==="project"?"專案助理":"行政助理"}`,h("span",{cls:"mute"},new Date(r.id).toLocaleString("zh-TW",{dateStyle:"medium",timeStyle:"short"})+`，回答 ${r.turns.length} 次`+(f=>f?"，"+scoreLine(f):"")(scoreOf(r))+(r.ai?"，已講評":"")+(r.pre&&r.post&&r.pre.anx&&r.post.anx?`，緊張 ${r.pre.anx}→${r.post.anx}`:"")+(r.pre&&r.post&&r.pre.conf&&r.post.conf?`，信心 ${r.pre.conf}→${r.post.conf}`:"")))),
  L.length>0&&btn("清除全部紀錄",()=>{if(confirm("確定清除全部練習紀錄和複習清單？清除後無法復原。")){store.set("log",[]);store.set("due",[]);store.set("draft",null);render();}},"btn warn")];},
 rep(){return reportView(arg);},reflect(){return reflectView(arg);},human(){return humanView(arg);},lobby(){return lobbyView();},talk(){return talkView();},backup(){return backupView();},
 set(){const K=hasKey(),provs={gemini:"Google Gemini",claude:"Claude（Anthropic）",openai:"OpenAI",mine:"私人雲端"},az=S.provider==="azure";const u=store.get("usage",{d:"",n:0});
  const list=store.get("modelList",{})[S.provider]||[];
  return [h("h1",{},"設定"),h("h2",{},"AI 面試官"),h("p",{},"使用你自己的 API 金鑰，費用由該服務向你收取。金鑰只留在這個分頁，關掉就消失。它會直接傳給你選的 AI 服務，網站主人收不到。"),
   chips(Object.entries(provs),S.provider,v=>setv("provider",v)),h("p",{},""),
   az&&[line("資源名稱","azRes","網址 https:// 後面、.openai.azure.com 前面那段",64),h("label",{cls:"f",for:"azd"},"部署名稱"),h("input",{id:"azd",type:"text",placeholder:"你在 Azure 建立的模型部署名稱",maxlength:"100",value:S.models.azure||"",on:{input:e=>{S.models.azure=e.target.value.trim();save();}}})],
   S.provider==="mine"&&[h("div",{cls:"notice"},h("b",{},"要有主人核准的通行碼才能用"),h("p",{},"沒有通行碼的人，請改用上面其他服務和自己的金鑰。"),h("p",{},"這裡用的是開源模型 Gemma 4，放在主人的 Cloudflare 帳號。你的回答會經過那個帳號處理，程式不記錄內容。每天有用量上限，用完隔天恢復。")),
    !K&&btn("申請通行碼",makeCode,"btn sub"),!K&&NEWCODE&&h("div",{cls:"card"},h("b",{},"1. 通行碼，自己收好，不要給任何人"),h("textarea",{id:"nc",readonly:"",rows:"2",value:NEWCODE.code}),h("p",{cls:"mute"},"只顯示這一次。建議存進密碼管理工具。"),h("b",{},"2. 登記碼，傳給主人核准"),h("textarea",{id:"nh",readonly:"",rows:"3",value:NEWCODE.hash}),h("p",{cls:"mute"},"登記碼算不回通行碼，傳出去沒關係。"),h("b",{},"3. 核准後，按下面的「輸入金鑰」貼上通行碼"))],
   h("p",{},"金鑰：",h("b",{},K?"已設定":"尚未設定")),
   h("div",{cls:"row"},btn(K?"更換金鑰":"輸入金鑰",()=>N?N.askKey(S.provider):toast("這個瀏覽器無法使用這個功能"),K?"btn sub":"btn"),K&&btn("刪除金鑰",()=>{if(confirm("確定從這個分頁刪除金鑰？")){N.clearKey(S.provider);render();}},"btn warn")),
   K&&(az||S.provider==="mine")&&[h("p",{},""),btn("測試連線",testAI,"btn sub",{id:"ta"})],
   K&&!az&&S.provider!=="mine"&&[h("p",{},""),btn(list.length?"重新讀取模型清單":"第二步：讀取可用模型",loadModels,list.length?"btn sub":"btn",{id:"lm"}),
    list.length>0&&[h("label",{cls:"f",for:"md"},"使用的模型"),h("select",{id:"md",on:{change:e=>{S.models[S.provider]=e.target.value;save();}}},list.map(m=>{const o=h("option",{value:m},m);if(m===S.models[S.provider])o.selected=true;return o;})),h("p",{cls:"mute"},"名稱有 flash、haiku、mini 的通常較快也較便宜，適合口試對話。"),
    btn("測試連線",testAI,"btn sub",{id:"ta"})]],
   S.provider==="mine"&&K&&[mineOut()?swapCard():quotaBar(),h("h2",{},"我每天最多用多少"),chips([[25,"四分之一"],[50,"一半"],[75,"四分之三"],[100,"全部"]],S.minePct||100,v=>{store.set("mineOut","");setv("minePct",v);}),h("p",{cls:"mute"},QT?`目前設定${games(mineLimit())}。達到後會停用雲端，提醒你換自己的金鑰。`:"達到後會停用雲端，提醒你換自己的金鑰。")],
   S.provider!=="mine"&&[h("label",{cls:"f",for:"cap"},"每天最多呼叫 AI"),h("select",{id:"cap",on:{change:e=>{S.cap=+e.target.value;save();}}},[60,120,300].map(n=>{const o=h("option",{value:n},n+" 次");if(n===S.cap)o.selected=true;return o;})),h("p",{cls:"mute"},`今天已用 ${u.d===new Date().toDateString()?u.n:0} 次`)],
   h("h2",{},"口試畫面"),h("label",{cls:"switch"},"顯示面試官說的文字",h("input",{type:"checkbox",checked:S.subtitle,on:{change:e=>{S.subtitle=e.target.checked;save();}}})),h("p",{cls:"mute"},"關掉後只能用聽的，更接近真實口試。"),
   voiceSet(),
   h("h2",{},"說話速度"),chips([[.8,"慢"],[1,"正常"],[1.2,"快"]],S.speed,v=>setv("speed",v)),h("p",{},""),btn("試聽聲音",()=>speak("你好，我是今天的面試官。聽得到我的聲音嗎？",persona("warm")),"btn sub"),
   h("h2",{},"資料"),btn("備份與還原",()=>go("backup"),"btn sub"),
   h("h2",{},"隱私"),h("p",{cls:"mute"},"經歷和紀錄存在這個瀏覽器裡，清除瀏覽資料就會消失，換裝置也看不到。公用電腦請不要填個資。語音辨識由瀏覽器處理，可能會把聲音傳到瀏覽器廠商的服務。使用 AI 時，你的回答、經歷和職缺說明會傳給上面選的 AI 服務。使用雲端語音時，委員說的話會傳給該語音服務；Gemini 免費層的內容會被 Google 用來改進產品。"),
   h("p",{cls:"mute"},"目前版本："+(N&&N.version?N.version():"開發版")+"。重新整理就是最新版。"),
   h("h2",{},"這個 App 的盲點"),h("ul",{},["真人不會只有一型，也會隨時間改變。類型只是練習用的角色，別拿來判斷真的面試官。",
     "研究發現題目相同、不追問的面試比較準。隨機委員是拿來練抗壓，要看自己有沒有進步，請用固定題檢測。",
     "會面試不等於會工作。研究裡，表現自己的技巧對面試分數的影響，比對工作表現大得多。",
     "每種類型出現的機會是我們設定的，不代表你真的會遇到的比例。",
     "研究多半來自企業、國外或學生樣本，不一定適用台灣的學校行政。",
     "「回答方式」和「弱點」是看用字判斷，會看錯，也看不到表情、聽不出語氣。",
     "這個 App 不會判斷你有沒有說謊。研究發現一般人分辨謊話的正確率平均只有 54%，跟猜的差不多，緊張也不等於說謊。",
     "能力分數對照事先訂好的行為標準，每一分都引用你的原句。沒接 AI 就不打分數。委員的反應是角色扮演，不是錄取結果。",
     "怪題和私人問題出現的機會是我們設定的，不代表真的常遇到。",
     "AI 的分數不能預測錄取。它可能太客氣、太嚴，或講錯規定。",
     "英文題離線只看長度、例子和連接詞，聽不出發音，也不會改文法。",
     "只練這個容易變成背稿。面試前至少找一位真人練一次，並查那所學校的公告。"].map(x=>h("li",{},x))),
   h("h2",{},"研究怎麼變成功能"),h("ul",{},["直接作答，不只看答案：自我測驗在幾天後比重複閱讀記得多（Roediger 與 Karpicke，2006，Psychological Science）。",
     "間隔複習：分散練習的統合分析（Cepeda 等，2006，Psychological Bulletin）。1、3、7 天是本 App 設定的。",
     "「如果…我就…」計畫：94 項檢驗的統合分析，效果中到大（Gollwitzer 與 Sheeran，2006，Advances in Experimental Social Psychology）。",
     "講評只談做法：超過三分之一的回饋反而讓表現變差，注意力轉到「自己這個人」時效果較弱（Kluger 與 DeNisi，1996，Psychological Bulletin）。",
     "在有壓力、被注視的情境下練：能減少臨場失常，但實驗做的是高爾夫推桿，不是面試（Beilock 與 Carr，2001，Journal of Experimental Psychology: General）。",
     "從做得到的開始：自己成功的經驗是信心的主要來源之一（Bandura，1977，Psychological Review）。"].map(x=>h("li",{},x))),
   h("h2",{},"研究依據"),btn("看完整參考文獻",()=>go("refs"),"btn sub"),h("p",{cls:"mute"},"領導風格 15 種，出處寫在每一種的說明裡。威權、仁慈、德行：樊景立、鄭伯壎的家長式領導三元模式（2000）。轉型、交易、放任：Bass 與 Avolio 的全範圍領導。面試官 16 型：取自 MBTI 的四個向度。研究指出它的類型測量並不穩定，不適合用來篩選人，所以這裡只當成說話風格。性格描述：五大人格，參考 Judge 等人（2002）的統合分析。組織文化：Cameron 與 Quinn 的競值架構。"),
   h("p",{cls:"mute"},"隨機參數與偏誤：面試官情緒不穩會影響對應徵者的評價（Personality and Individual Differences，2004）；故事、類似故事與自我描述的區分（Computers in Human Behavior Reports，2025）；經驗題、情境題與背景題的比較（Journal of Business Research，2019）；主管人格與不當督導（Current Opinion in Psychology，2025）。以上在 ScienceDirect 只讀到摘要。把研究轉成 1 到 5 的參數是本 App 的設計。"),
   h("p",{cls:"mute"},"AI 評分怎麼做才穩：Stockdale、Hickman 與 Liu（2026，Journal of Applied Psychology）建議寫清楚標準、一次只評一個回答、隨機程度設為 0、合併多次結果，並且用來輔助真人，不是取代。本 App 照著做，但自己的分數還沒有和真人比對過。追問：Brosy 等（2020）讓面試官在回答不具體時追問，每題最多兩次，說出具體故事的比例由 62% 升到 85%。準備時間：Basch 等（2021）給 60 秒準備的人表現較好，但緊張沒有減少。回答長度：Orji（2025，博士論文）限時一、三、五分鐘裡，三分鐘表現最好，實際大約講兩分鐘。"),
   h("p",{cls:"mute"},"為什麼題目要多、要有難題：Eva 等（2004，Academic Medicine）和 Hissbach 等（2014，BMC Medical Education）用醫學院的多站口試，發現增加站數比增加評分的人更能讓分數穩定。Soderstrom 與 Bjork（2015，Perspectives on Psychological Science）整理多項研究：練習時很順不等於學會了，克服得了的困難，長期反而有幫助。這些都不是學校助理的口試，5、9、12 題和每場幾題難題是本 App 訂的。"),
   h("p",{cls:"mute"},"遊戲怎麼評分：每題的證據和能力累積，參考遊戲裡的證據累積做法，Rahimi 與 Shute（2024，Educational Technology Research and Development）。沒有用對戰積分（Elo），因為至少要一百人作答才估得準題目難度，Pelánek（2016，Computers & Education）。沒有做排行榜：遊戲化對學習有幫助，但只看嚴謹研究時，對動機的效果不明顯，Sailer 與 Homner（2020，Educational Psychology Review）。要看哪幾盞燈、四種能力怎麼分、等級怎麼切，都是本 App 訂的。"),
   h("p",{cls:"mute"},"練習有沒有用：接受口試教練的人表現較好，Maurer 等（1998、2001，Journal of Applied Psychology）；和虛擬面試官練過的人比只看教材的人好，Langer 等（2016）；模擬練習的統合分析，Chernikova 等（2020，Review of Educational Research）。這些研究用的不是本 App，不能當成本 App 有效的證明，也不能保證錄取。面試官很兇能不能練膽量，目前沒有找到好的證據。"),
   h("p",{cls:"mute"},"面談前印象：Dipboye（1982，Academy of Management Review）。開放傾聽：Detert 與 Burris（2007，Academy of Management Journal）。建言方式：Annual Review of Organizational Psychology and Organizational Behavior（2019）。知識分享與隱藏：Journal of Innovation & Knowledge（2023、2024）。面試焦慮：McCarthy 與 Goffin（2004）、Powell 等（2018）、政大論文。面試信心與回饋：Petruzziello 等（2021）。印象管理：Peck 與 Levashina（2017，讀過全文）、政大論文。其餘多數只讀到摘要。"),
   h("p",{cls:"mute"},"組織文化：競值架構（Cameron 與 Quinn）；人與組織適配：O'Reilly、Chatman 與 Caldwell（1991，Academy of Management Journal）；用文化相似挑人：Rivera（2012，American Sociological Review）；台灣學校：吳勁甫、張德銳（2024，教育行政與評鑑學刊）、教育研究與發展期刊（2025）。"),
   h("p",{cls:"mute"},"台灣情境：人情與面子，黃光國（1987，American Journal of Sociology）；集體與個人取向，Oyserman 等（2002，Psychological Bulletin）；基層公務人員的裁量，Lipsky（1980）；前台與後台，Goffman。2025 年一項 102 國研究指出，「西方個人主義、東方集體主義」是過度簡化，所以兩種取向都可能抽到。行政中立題依公務人員行政中立法第 17 條與銓敘部問答撰寫，是否準用要看進用方式。"),
   h("p",{cls:"mute"},"社會學與政治學怎麼研究錄用：面試官的情緒與評價，Rivera（2015，American Journal of Sociology）；公部門錄用中的政治酬庸與主管偏好熟人，Hassan、Larreguy 與 Russell（2024，American Political Science Review，肯亞地方政府資料）；公共服務動機與錄用決定，Bromberg 與 Charbonneau（2020，Public Personnel Management）。答到重點：Grice 的合作原則；訊號理論：Spence（這兩項依教科書知識）。"),
   h("p",{cls:"mute"},"評分：同一套標準、固定比重計算，參考 Kuncel 等（2013，Journal of Applied Psychology）機械式合併資料比憑印象合併更能預測表現。猜考點：Ingold 等（2015，Journal of Business and Psychology）。先檢討再看結果：Tannenbaum 與 Cerasoli（2013，Human Factors）。口語：de Jong 與 Perfetti（2011，Language Learning）；聲音與評價，DeGroot 與 Motowidlo（1999，Journal of Applied Psychology）；非語言線索統合分析，Martín-Raugh 等（2023，Journal of Organizational Behavior）。比重、60 分及格和加減分是本 App 的設計，沒有做過效度驗證。"),
   h("p",{cls:"mute"},"新評分（1.22）：結構化面試是目前預測工作表現最有力的方法之一，但各研究差異很大，Sackett 等（2022，Journal of Applied Psychology）。經驗題搭配有文字說明的評分標準，效度較高（.35 對 .26），Levashina 等（2014，Personnel Psychology）。每一級寫成看得到的行為，Smith 與 Kendall（1963，Journal of Applied Psychology）。先定能力、再定證據、最後才出題，Mislevy 等的證據中心設計。這裡的能力、占比和每一級文字是本 App 訂的。"),
   h("p",{cls:"mute"},"委員的反應：依題型寫好每一級的樣子再打分，叫定錨評量。考選部《國家考試口試參考手冊》與結構化口試的做法；經驗題搭配有文字說明的評分表時效度較高，Taylor 與 Small（2002，Journal of Occupational and Organizational Psychology）。這裡每一級的文字是本 App 訂的，不是考選部的評分表。"),
   h("p",{cls:"mute"},"怎麼回答，台灣的研究：被質疑時，合理說明能提高面試官對能力的評價，單純開脫沒有得到支持，蔡維奇、吳祉芸（2012，組織與管理）；應徵者有禮貌，專業能力的評價也較高，羅新興等（2009，人力資源管理學報）；151 位應徵者、25 家公司，面談時間長，自我推銷的效果就不明顯，Tsai、Chen 與 Chiu（2005，Journal of Management）。國外：說故事，Bangerter 等（2014，Journal of Business and Psychology）；回答延遲，Brosy 等（2016，Discourse Processes）、Ziano 與 Wang（2021，Journal of Personality and Social Psychology）；假謙虛，Sezer 等（2018，同一期刊）；反問，Bitterly 與 Schweitzer（2020，同一期刊）。多數只讀到摘要。"),
   h("p",{cls:"mute"},"職缺要的有沒有講到：人與工作適配的統合分析，Kristof-Brown 等（2005，Personnel Psychology）。沒考好時先善待自己：Breines 與 Chen（2012，Personality and Social Psychology Bulletin）的四個實驗，考差後這樣做的人花更多時間準備下一次。開場幾分鐘的印象和最後評價有關（r = .42）：Barrick 等（2010，Journal of Applied Psychology）。都只讀到摘要，用字比對是本 App 的設計。"),
   h("p",{cls:"mute"},"工作壓力：工作要求與資源模型，Demerouti 等（2001，Journal of Applied Psychology）、Lesener 等（2019，Work & Stress）；挑戰與阻礙型壓力，LePine 等（2005，Academy of Management Journal）；要求與控制，Karasek（1979，Administrative Science Quarterly）；下班後恢復，Bennett 等（2018，Journal of Organizational Behavior）。核銷題依政府支出憑證處理要點（2021 年修正）撰寫，各校可能更嚴。"),
   h("p",{cls:"mute"},"怪題、私人題與 Office 題的方向，參考 Dcard、PTT、Reddit、104、1111、面試趣上的公開經驗與整理，文字重寫。英文題由中文題庫翻譯，專有名詞參考臺灣大學等校的雙語詞彙。"),
   h("p",{cls:"mute"},"團隊合作：五個核心要素，Salas、Sims 與 Burke（2005，Small Group Research）；團隊歷程與表現的統合分析，LePine 等（2008，Personnel Psychology）；說出只有自己知道的資訊，Mesmer-Magnus 與 DeChurch（2009，Journal of Applied Psychology）；人際衝突和分工衝突對團隊不利，De Wit、Greer 與 Jehn（2012，Journal of Applied Psychology）；信任與團隊表現，De Jong、Dirks 與 Gillespie（2016，Journal of Applied Psychology）；研究回顧，Mathieu 等（2019，Annual Review of Organizational Psychology and Organizational Behavior）。台灣大學學務團隊：張同廟、劉維群（2010，教育與社會研究）。多數只讀到摘要；用字判斷六個方向是本 App 的設計。"),
   h("p",{cls:"mute"},"職場孤獨：張琦、邢志傑、陳思源、高凱（2026），職場孤獨感對員工績效的作用機制研究，管理學報（武漢），23(11)，全文讀過。"),
   h("p",{cls:"mute"},"權力距離：Hofstede，原本用來比較國家或組織，套用到單一面試官是本 App 的設計。內外控：Rotter（1966）。A、B 型：Friedman 與 Rosenman。自我監控：Snyder。馬基維利：Christie 與 Geis。X、Y 理論：McGregor。Z 理論：Ouchi。題目另外參考衝突處理（Thomas 與 Kilmann）、情緒勞務（Hochschild）、組織公民行為（Organ）與權力來源（French 與 Raven）。"),
   h("p",{cls:"mute"},"面試官的對話方式是依這些分類設計的練習角色，不能用來判斷真人的性格。"),
   h("p",{cls:"mute"},"題庫提到的法規以 2026 年 12 月查到的資料為準，面試前請再確認最新規定。")];},
 iv(){return IV.el;},
 refs(){const N=window.REFS.reduce((n,x)=>n+x[1].length,0),web=/^http/.test(location.protocol),LV={"全":"讀過全文","法":"讀過方法、結果和結論","摘":"讀過摘要或節錄","書":"依教科書知識","典":"經典，未逐一核對","目":"只核對書目"};
  return [h("div",{cls:"top"},h("h1",{},"參考文獻"),btn("回設定",()=>go("set"),"link")),h("p",{cls:"mute"},`共 ${N} 筆。★ 在 Financial Times 研究排名採用的 50 種期刊內；◆ 我們認為的心理、管理、社會、政治學頂尖期刊，不是官方名單。`),
   h("p",{cls:"mute"},"研究說的是整體傾向。轉成分數、機率和對話規則，是本 App 的設計，沒有做過效度驗證。"),
   window.REFS.map(([t,L])=>h("details",{cls:"box"},h("summary",{},`${t}（${L.length}）`),L.map(([a,d,l,s])=>h("div",{cls:"qa ref"},h("p",{},(s?s+" ":"")+a),h("p",{cls:"mute"},(LV[l]||"")+(d?"　":""),d&&(web?h("a",{href:"https://doi.org/"+d,target:"_blank",rel:"noopener noreferrer"},"doi:"+d):"doi:"+d))))))];},
 care(){return [h("h1",{},"我們先停下來"),h("div",{cls:"card"},h("p",{},"剛才你說的話，讓我想先關心你，面試的事可以等。"),h("p",{},"你現在安全嗎？如果有傷害自己的念頭，請馬上找一位信任的人陪你，或打電話給有人接聽的專線。"),h("p",{},h("b",{},"安心專線 1925"),"（24 小時）"),h("p",{},h("b",{},"生命線 1995　張老師 1980")),h("p",{},"有立即危險時，請打 119 或 110。")),h("p",{cls:"mute"},"這場沒有存進紀錄，剛才那句話也沒有傳給 AI。如果我聽錯了，你隨時可以回去練習。"),btn("回首頁",()=>go("home"),"btn sub")];}
};
async function loadModels(){const b=$("lm");b.disabled=true;b.textContent="讀取中……";
  try{const t=await native("listModels",S.provider);const l=JSON.parse(t);if(!l.length)throw new Error("這組金鑰沒有可用的模型");
    const all=store.get("modelList",{});all[S.provider]=l;store.set("modelList",all);
    if(!l.includes(S.models[S.provider])){const like={gemini:/^gemini-[\d.]+-flash$/,claude:/haiku|sonnet/,openai:/mini$/}[S.provider];S.models[S.provider]=l.filter(m=>like.test(m)).sort((a,b)=>b.localeCompare(a,"en",{numeric:true}))[0]||l[0];save();}
    toast("已讀取模型清單");}catch(e){toast(e.message);}
  if(view==="set")setv("provider",S.provider);}
// 通行碼在這個裝置上產生，只有指紋（登記碼）會交給主人
let NEWCODE=null;
async function makeCode(){if(!window.crypto||!crypto.subtle)return toast("這個裝置不支援，請用電腦或新版瀏覽器打開網頁版申請");
  const A="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";let c="iv-";while(c.length<43){const b=crypto.getRandomValues(new Uint8Array(64));for(const x of b)if(x<A.length*4&&c.length<43)c+=A[x%A.length];}
  const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(c));NEWCODE={code:c,hash:[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("")};if(view==="set")redraw();}
async function testAI(){const b=$("ta");b.disabled=true;b.textContent="連線中……";try{await ai("只回覆：連線成功",[{role:"user",content:"測試"}],1024);toast("連線成功，可以開始口試");}catch(e){toast(e.message);}if(view==="set")render();}

// ── 職缺連結：在獨立視窗打開網頁，由使用者按下後才讀取文字
async function importJob(){
  if(!N)return toast("這個瀏覽器無法使用這個功能");
  const m=S.jobUrl.match(/https?:\/\/[^\s]+/i);if(!m)return toast("請先貼上完整的網址，開頭是 https://");
  try{
    const raw=await native("openJob",m[0]);if(raw.trim().length<30)throw new Error("這一頁讀不到文字，可能是圖片或 PDF，請手動貼上工作內容");
    let r=null;
    if(aiReady()){setBusy("AI 正在整理職缺……");r=parseJob(await ai(jobPrompt,[{role:"user",content:"<網頁文字>"+mask(raw.slice(0,20000))+"</網頁文字>"}],4096));if(!r)throw new Error("這一頁看起來不是徵才公告，沒有匯入");}
    else r={job:mask(cleanJob(raw))};
    if(S.job.trim()&&!confirm("要取代目前的職缺說明嗎？"))return;
    for(const k of ["title","target","unit","role","school","job"])if(r[k])S[k]=r[k];
    save();toast(aiReady()?"已讀取職缺，請檢查內容":"已讀取網頁文字，請刪掉不需要的部分");
  }catch(e){toast(e.message);}finally{setBusy("");}
}
// ── 履歷匯入與出題
let resumeBusy="";
const setBusy=t=>{resumeBusy=t;if(view==="setup"||view==="home"){const y=scrollY;render();scrollTo(0,y);}};
async function importResume(){
  if(!N)return toast("這個瀏覽器無法使用這個功能");
  try{
    const r=JSON.parse(await native("pickResume"));let t=r.text;
    if(r.mime){
      if(S.provider==="mine")throw new Error("私人雲端不讀 PDF 和照片，請改用 Word 檔，或直接貼上文字");
      if(!aiReady())throw new Error("PDF 和照片需要先到設定接上 AI。也可以改用 Word 檔，或直接貼上文字");
      if(!confirm("PDF 和照片沒辦法先遮，會整份傳給你選的 AI 服務，包含照片、聯絡資料，還有推薦人等其他人的資料。\n\n如果裡面有別人的個資，請按取消，改用 Word 檔或貼上文字，會先遮掉再用。\n\n確定要整份傳出去嗎？"))return;
      setBusy("AI 正在讀履歷……");takeQuota();
      t=await native("readResume",prov(),S.models[S.provider],RESUME_PROMPT);
    }
    const t0=t;t=redact(t);const hid=maskCount(t0,t),cut=t.length>6000;t=t.slice(0,6000);
    if(!t)throw new Error("這份履歷讀不到可用的內容");
    if(S.profile.trim()&&!confirm("要用履歷取代目前「我的經歷」的內容嗎？"))return;
    S.profile=t;save();toast((cut?"已匯入前 6000 字":"已匯入")+(hid?`，遮掉 ${hid} 處個資`:"")+"。請再看一次有沒有漏掉的名字");if(view==="home")go("setup");
  }catch(e){toast(e.message);}finally{setBusy("");}
}
async function makeResumeQ(){
  if(S.profile.trim().length<30)return toast("請先匯入履歷，或在「我的經歷」多寫一些");
  if(!aiReady())return toast("這個功能要先到設定接上 AI");
  const old=store.get("mine",[]);if(old.some(x=>x.gen)&&!confirm("要用新的題目取代之前的履歷專屬題嗎？"))return;
  setBusy("AI 正在出題……");
  try{const q=parseResumeQ(await ai(resumeQPrompt({...S,profile:redact(S.profile),job:mask(S.job)}),[{role:"user",content:"請出題"}],4096));if(!q.length)throw new Error("題目不完整，請再試一次");
    if(store.set("mine",store.get("mine",[]).filter(x=>!x.gen).concat(q)))toast(`已新增 ${q.length} 題，在題庫的「履歷專屬」`);
  }catch(e){toast(e.message);}finally{setBusy("");}
}
// ── 口試流程
let IV=null;
const ANY={psize:0,lead:"rand",pd:"rand",trait:"rand",cult:"rand",mbti:"rand",burst:true,grip:true};
const CAM=(()=>{let st=null;return {on:()=>!!st,async start(){try{if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw 0;st=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:480},height:{ideal:640}},audio:false});}catch(e){st=null;toast("鏡頭沒有打開。可以不用鏡頭，照樣面試");}return !!st;},off(){if(st)st.getTracks().forEach(t=>t.stop());st=null;},show(v){if(!v)return;v.hidden=!st;v.srcObject=st;if(st){const p=v.play();if(p&&p.catch)p.catch(()=>{});}}};})();   // 只在自己的畫面顯示，不錄影、不上傳、不評分
let LB=null;
function openLobby(){LB={spk:0,mic:0,heard:"",msg:""};go("lobby");if(LRF.have()&&ttsNow(true).includes("lrf"))LRF.warm(0).then(ok=>{if(ok)LRF.warm(1);});}
function lobbyView(){const b=LB||(LB={spk:0,mic:0,heard:"",msg:""}),row=(k,v)=>h("p",{cls:"kv"},h("span",{},k),h("b",{},v)),job=S.title.trim()||(S.field==="school"?S.role==="project"?"專案助理":"行政助理":FIELD.name(S.field)),me=h("video",{cls:"lme",playsinline:"",hidden:true});me.muted=true;setTimeout(()=>CAM.show(me),0);
  const test=async()=>{b.spk=1;redraw();await speak("您好，這裡是面試前的聲音測試。聽得清楚嗎？",persona("warm"));if(view==="lobby"){b.spk=2;redraw();}};
  const listen=()=>{if(!N){b.msg="這個裝置不能語音輸入，請用打字作答";return redraw();}stopSpeak();b.mic=1;b.heard="";b.msg="";redraw();onSpeech=m=>{if(view!=="lobby")return;if(m.type==="speech"){b.heard=m.text;const e=$("lb-h");if(e)e.textContent=m.text;}else if(m.type==="speechErr"){b.mic=0;b.msg=m.text;redraw();}};N.listen();};
  const done=()=>{if(N)N.stopListen();setTimeout(()=>{onSpeech=null;b.mic=b.heard?2:0;if(!b.heard)b.msg="沒有聽到聲音，請再試一次，或用打字作答";if(view==="lobby")redraw();},700);};
  return [h("h1",{},"面試前確認"),h("div",{cls:"card"},h("h3",{},"應徵資料"),row("應徵職務",job),row("職類",FIELD.name(S.field)),S.field==="school"&&row("學校類型",S.school),row("單位",[S.target.trim(),S.unit.trim()].filter(Boolean).join(" ")||"未填寫"),row("履歷",S.profile.trim()?"已匯入，主管會參考":"未提供"),row("預計時間",`約 ${FLOW.mins(S.count)} 分鐘`),btn("修改資料",()=>go("setup"),"btn sub")),
   h("div",{cls:"card"},h("h3",{},"設備測試"),h("div",{cls:"dev"},h("div",{},h("b",{},"喇叭"),h("p",{cls:"mute"},b.spk===2?"聽得到就可以了":b.spk?"播放中":"聽一句測試語音")),btn(b.spk===2?"再聽一次":"測試",test,"btn sub")),
    h("div",{cls:"dev"},h("div",{},h("b",{},"麥克風"),h("p",{cls:"mute",id:"lb-h"},b.mic===1?"請說一句話":b.mic===2?"聽到了："+b.heard:b.msg||"說一句話，看文字對不對")),btn(b.mic===1?"說完了":"測試",b.mic===1?done:listen,"btn sub")),
    h("div",{cls:"dev"},h("div",{},h("b",{},"鏡頭（可以不開）"),h("p",{cls:"mute"},"只有您看得到，不錄影、不上傳，也不評分")),btn(CAM.on()?"關閉":"開啟",async()=>{if(CAM.on())CAM.off();else await CAM.start();if(view==="lobby")redraw();},"btn sub")),me),
   h("div",{cls:"card"},h("h3",{},"面試流程"),h("ol",{cls:"flow"},["主管開場，說明流程","自我介紹","工作經歷與背景","職務專業能力","過去經驗","工作情境討論","您向主管提問","結束與評估報告"].map(x=>h("li",{},x)))),
   h("div",{cls:"notice"},h("p",{},"主持面試的是 AI 虛擬主管。結束後依固定標準整理回饋，不會決定錄不錄取。"),h("p",{},"語速、口音、外貌都不列入評估。"),S.imp!=="off"&&h("p",{},"為了貼近真實狀況，可能隨機出現不合適的私人問題或不合理要求，供您練習應對。可以拒絕回答，不影響評分，結束後會說明。"),h("p",{},"需要重聽、改用打字或休息，隨時都可以。")),
   h("label",{cls:"switch"},"每次面試前都先確認",h("input",{type:"checkbox",checked:S.lobby,on:{change:e=>{S.lobby=e.target.checked;save();}}})),
   btn("進入面試室",()=>{if(b.mic===1&&N)N.stopListen();onSpeech=null;LB=null;stopSpeak();startInterview();}),btn("先回首頁",()=>{CAM.off();go("home");},"btn sub")];}
const begin=()=>S.lobby?openLobby():startInterview();
function startInterview(single,std,rev,again){const old={};if(!FORCED&&!std){const set={...ANY,persona:single&&single.length===1?"rand":"panel",level:pick([1,1,2,2,2,3,3]),follow:pick([1,1,2,2,3])};if(S.eng==="rand"){const x=Math.random();set.eng=x<.5?"":x<.92?"mix":"all";}for(const k in set){old[k]=S[k];S[k]=set[k];}}
  else if(S.eng==="rand"){old.eng="rand";S.eng="";}
  try{return beginInterview(single,std,rev,again);}finally{Object.assign(S,old);}}
function beginInterview(single,std,rev,again){
  // 「每場隨機」在這裡抽成實際的類型，結束後才公布；評選小組本來就全部隨機
  const blind=!std&&S.persona==="rand",pid=std?"warm":blind?pick(PERSONAS.filter(x=>!x.panel)).id:S.persona,R=x=>!std&&(x==="rand"||(blind&&!x));
  const panel=pid==="panel",okLead=!std&&leadsFor(S.school).some(l=>l.id===S.lead)?S.lead:"";
  const ld=!panel&&R(okLead||(S.lead==="rand"?"rand":""))?randLead(S.school,pid):okLead;
  const pd=!std&&PD[S.pd]?S.pd:R(S.pd)&&!panel?randPd(ld):"",tr=!std&&trait(S.trait)?S.trait:R(S.trait)&&!panel?randTrait(ld):"";
  const ind=panel||std?null:makeInd(pid,ld),cu=!std&&cult(S.cult)?S.cult:panel||R(S.cult)?randCult(S.school):"";
  // 隨機抽到的只挑一項出專屬題，免得整場都在問領導風格；自己指定的一定會出
  const one=pick(["lead","pd","trait","bias","cult"]),use=(k,mine,v)=>mine||one===k?v:"";
  const mem0=panel?makeMembers({school:S.school,role:S.role,unit:S.field==="school"?S.unit:"",size:S.psize,lead:ld,pd,trait:tr}):null,members=mem0&&S.field!=="school"&&!std&&!single?FIELD.seats(S.field,mem0):mem0;
  // 這場由幾位委員主問，每位連問 2 到 4 題
  let nMem=members?members.length:0,sizes=turnSizes(single?single.length:S.count,nMem);const askers=members?pickAskers(members,sizes.length):null;
  // 履歷、職稱、論文這些個人資料一律優先
  let qs=(std?FIXED:single?single.map((x,i)=>({...x,own:members?i%members.length:0})):(S.cats.length?x=>x:x=>withClose(x,playQ()))(buildSet(playQ(),{role:S.role,cats:S.cats,count:S.count,pid,lead:use("lead",okLead,ld),pd:use("pd",PD[S.pd],pd),trait:use("trait",trait(S.trait),tr),bias:ind?use("bias",false,ind.bias):"",cult:use("cult",cult(S.cult),cu),school:S.school,unit:S.unit,years:S.years,members:members?askers.map(i=>members[i]):null,kw:topicKw(S.title,S.unit,S.job)}).map(x=>members?{...x,own:askers[x.own]}:x))).map(x=>withSchool(x,S));
  const eng=!std&&!single?S.eng:"";
  const fld=S.field!=="school"&&!std&&!single,model=SC.jobModel({field:S.field,role:S.role,title:S.title,job:S.job});
  if(fld)qs=FIELD.build(S.field,S.count,model,shuffle).map(x=>({...x,own:0}));   // 標準在開始前就定好，整場不變
  const EO={role:S.role,years:S.years};
  if(!std&&!single&&!S.cats.length&&eng!=="all"&&qs.length>=3&&!fld&&S.odd&&(S.odd==="often"||Math.random()<.4))qs=oddOne(qs,playQ().filter(x=>!x.ex||!S.years||x.ex===(S.years==="none"?"n":"e")),S.odd==="often"&&qs.length>=8?2:1);
  if(!fld&&!std&&!single&&eng!=="all")qs=addHard(qs,playQ(),hardNeed(qs.length),{role:S.role,school:S.school,years:S.years,cats:S.cats});
  if(eng==="all")qs=buildEnglish(allQ(),S.count,S.school,EO).map((x,i)=>({...x,own:members?i%members.length:0}));else if(eng&&(eng!=="few"||Math.random()<.35))qs=mixEnglish(qs,allQ(),S.school,eng==="few"?1:eng==="half"?Math.max(1,Math.floor(qs.length/2)):0,EO);
  if(!fld&&!std&&!single&&!S.cats.length&&eng!=="all")qs=SC.cover(qs,playQ(),model,{role:S.role,years:S.years,k12:S.school!=="大學",shuffle});
  if(!std&&!single&&!S.cats.length&&eng!=="all"&&S.field==="school")qs=FLOW.mix(qs,playQ(),q=>SC.compsOf(q,model),{role:S.role,years:S.years,k12:S.school!=="大學",shuffle});
  if(!std&&!single&&!S.cats.length&&eng!=="all"&&S.field==="school")qs=LEVEL.fill(qs,S.school,q=>SC.compsOf(q,model),shuffle,topicKw(S.title,S.unit,S.job));   // 這種學校才會問的題目
  if(members&&qs.length!==sizes.reduce((a,b)=>a+b,0))sizes=turnSizes(qs.length,nMem);
  if(members&&(single||eng==="all"))qs=takeTurns(qs,members,askers,sizes);else if(!std&&!single)qs=FLOW.order(qs,members,askers,sizes);
  if(!S.harsh)[ind].concat((members||[]).map(m=>m.ind)).forEach(x=>{if(x)delete x.rude;});   // 當眾給人難堪不是正常的面試，要自己打開才會出現
  if(!std&&S.introT)qs=qs.map((x,i)=>i===0&&(x.id==="en1"||/介紹(你)?自己/.test(x.q))?{...x,lim:S.introT==="rand"?pick([60,180,300]):S.introT}:x);
  const hist=store.get("impHist",[]);if(!std&&!single&&eng!=="all"){qs=IMP.draw(qs,members,hist,FORCED?"off":S.imp);const I=qs.filter(x=>x.c==="imp");if(!FORCED)store.set("impHist",[{n:I.length,ids:I.map(x=>x.id)}].concat(hist).slice(0,8));}   // 抽籤
  const en=qs.length>0&&qs.every(x=>x.lang);
  if(!qs.length)return toast("這個職務和類別沒有題目，請換一個類別");
  const p=std?{...persona("warm"),name:"固定題檢測",seal:"定",open:"每題只問一次，不追問。請直接回答。",ack:["好，下一題。"]}:{...withInd(persona(pid),ind),...(blind?{name:"面試官",seal:"？",real:persona(pid).name}:{})};
  if(S.burst&&S.harsh&&!single&&!std&&qs.length>=3){const first=1+Math.floor(Math.random()*(qs.length-1));
    qs.forEach((q,i)=>{if(q.lang||q.fm==="role"||i===0||q.c==="close")return;if(i===first||Math.random()<.12){const b=makeBurst(q,Math.random()<.3?4:3);q.burst=b.list;q.full=b.text;}});}
  IV={br:BRAIN.fresh(),notes:[],staged:!std&&!single&&eng!=="all",en,minds:{},mem:[],asides:0,again:again||null,std:!!std,rev:!!rev,follow:std?0:S.follow,pre:{},members,mb:std?"":S.mbti==="rand"?randType():S.mbti,holes:S.weak.map(w=>({w,n:1})),cfg:{model,field:S.field,mode:S.mode,title:S.title.trim(),thesis:S.thesis.trim(),years:S.years,target:S.target.trim(),unit:S.unit.trim(),lead:ld,pd,trait:tr,cult:cu,grip:S.grip&&!std,role:S.role,school:S.school,level:S.level,profile:redact(S.profile),job:mask(S.job)},p,qs,qi:0,fu:0,turn:0,turns:[],used:[],useAI:aiReady(),state:"idle",text:"",t0:0,sec:0,alive:true,
    seal:h("div",{hidden:true},p.seal),name:h("b",{},p.name),say:h("div",{cls:"say","aria-live":"polite"}),chip:h("span",{cls:"rchip"},"準備中"),
    clock:h("div",{cls:"clock"}),mic:null,ans:h("textarea",{placeholder:"按麥克風開始說，也可以直接打字","aria-label":"你的回答",rows:"2",maxlength:"6000",on:{input:()=>{const v=IV;if(v&&v.lim&&v.state==="ready"&&!v.t0){v.t0=Date.now();tickOn(v);}}}}),prog:h("span",{cls:"rstage"}),send:null};
  IV.mic=btn("開始回答",toggleMic,"mic");IV.send=btn("送出回答",()=>submit(),"btn rsend");
  IV.steps=qs.length>2&&IV.staged?[...new Set(qs.map((q,i)=>FLOW.stageOf(q,i)))].filter(x=>x>=0).map(x=>[x,h("i",{})]):[];
  IV.cv=h("canvas",{cls:"boss",role:"img","aria-label":"AI 虛擬主管"});IV.wave=h("canvas",{cls:"wave","aria-hidden":"true"});IV.me=h("video",{cls:"me",playsinline:"",hidden:true,"aria-label":"你的鏡頭畫面，只有你看得到"});IV.me.muted=true;
  IV.camb=btn(CAM.on()?"關閉鏡頭":"開啟鏡頭",async()=>{const v=IV;if(CAM.on())CAM.off();else await CAM.start();if(IV!==v)return;CAM.show(v.me);v.camb.textContent=CAM.on()?"關閉鏡頭":"開啟鏡頭";},"rbtn");
  IV.el=h("div",{cls:"room"},h("div",{cls:"rtop"},h("div",{},IV.prog,IV.steps.length>0&&h("div",{cls:"rsteps","aria-hidden":"true"},IV.steps.map(x=>x[1]))),btn("結束口試",leaveInterview,"rend")),
   h("div",{cls:"tile"},IV.cv,IV.me,h("div",{cls:"plate"},h("div",{},IV.name,IV.sub=h("span",{},"AI 虛擬主管")),IV.wave),IV.chip),IV.seal,
   members&&h("div",{cls:"panel"},IV.seats=members.map(m=>h("span",{},ROOM.thumb(m.name,sexOf(m)),m.name))),
   h("div",{cls:"rcap"},IV.say,IV.zh=h("p",{cls:"mute",hidden:true}),IV.zhb=btn("看中文意思",()=>{const v=IV;v.zh.hidden=!v.zh.hidden;v.zhb.textContent=v.zh.hidden?"看中文意思":"收起中文";},"link",{hidden:true})),
   h("p",{id:"qi",cls:"mute"},S.provider==="mine"&&hasKey()?quotaLine():""),IV.res=h("p",{cls:"rhint",hidden:true}),
   h("div",{cls:"rmic"},IV.mic,IV.clock),h("div",{cls:"rbar"},btn("重聽問題",()=>{if(IV.state==="ready"){interviewer(IV.last,IV.sp);}},"rbtn"),IV.resb=btn("一時想不到",()=>{const v=IV;v.res.textContent="可以先說："+RESCUE.map(x=>"「"+x[v.lang?1:0]+"」").join("　");v.res.hidden=!v.res.hidden;},"rbtn"),IV.camb),
   IV.ans,IV.send);
  setTimeout(()=>{if(IV&&view==="iv"){ROOM.start(IV.cv,IV.wave);CAM.show(IV.me);}},0);
  (members||[p]).forEach(x=>{IV.minds[x.name]=newMind(x);});go("iv");
  if(members&&en)return ask(`Hello, there are ${members.length} of us today. Let's begin.\n${qs[0].q}`,members[qs[0].own]);
  if(en)return ask(enSay(p)[0]+"\n"+qs[0].q,p);
  if(std||single)return ask((members?"您好，請坐。":p.open)+"\n"+qText(qs[0]),members?members[qs[0].own]:p);
  const who=members?members[qs[0].own]:p;ask(FLOW.greet(who,who.name,sexOf(who),members?members.length:1)+"\n"+FLOW.agenda(qs.length)+"\n"+qText(qs[0]),who);
}
const MIN={60:["一分鐘","one minute"],180:["三分鐘","three minutes"],300:["五分鐘","five minutes"]};
const qText=q=>q.lang?(IV&&IV.en?"":EN_CUE+"\n")+q.q+(q.lim?` You have ${MIN[q.lim][1]}.`:""):q.lim?q.q.replace(/請用[一二兩三五]分鐘/,"請")+`給你${MIN[q.lim][0]}，時間到就停。`:q.full||q.q;
function ivState(st){const v=IV;v.state=st;v.seal.classList.toggle("talk",st==="talk");
  v.mic.disabled=st==="think";v.mic.classList.toggle("on",st==="rec");v.mic.textContent=st==="rec"?"說完了":st==="think"?"思考中":st==="talk"?"直接回答":"開始回答";
  v.send.disabled=!(st==="ready"||st==="rec");let st0=FLOW.stageOf(v.qs[v.qi],v.qi);if(st0<0)st0=FLOW.stageOf(v.qs[v.qi-1],v.qi-1);v.prog.textContent=v.staged?FLOW.NAME[st0]:`第 ${v.qi+1} 題，共 ${v.qs.length} 題`;v.steps.forEach(x=>{x[1].className=x[0]<st0?"done":x[0]===st0?"now":"";});
  ROOM.mode({talk:"talk",rec:"hear",think:"note"}[st]||"idle");v.chip.textContent={talk:"說話中",rec:"聆聽中",think:"記錄中"}[st]||"等您回答";v.chip.className="rchip "+st;}
async function ask(text,sp){const v=IV;v.last=text;v.root=text;v.clarN=0;v.sp=sp;
  const q=v.qs[v.qi];v.lang=lineLang(text.split("\n").pop());v.zh.hidden=true;v.lim=(q&&q.lim&&v.fu===0&&!v.final)?q.lim:0;v.spoke=false;v.out=false;v.zh.textContent=q&&q.zh?q.zh+(glossFor(q.zh).length?"\n用語："+glossFor(q.zh).map(g=>g[0]+" "+g[1]).join("；"):""):"";v.zhb.textContent="看中文意思";v.zhb.hidden=!(v.lang&&q&&q.zh&&v.fu===0&&!v.final);
  v.ans.placeholder=v.lang?"按麥克風用英文回答，也可以直接打字":"按麥克風開始說，也可以直接打字";v.ans.value="";v.pauses=0;v.gap=-1;v.res.hidden=true;v.sec=0;v.cutDone=false;v.clock.textContent=v.lim?`限時 ${v.lim/60} 分鐘，按下就開始倒數${v.lim>180?"。不用講滿":""}`:"";v.clock.classList.remove("over");v.asideN=0;await interviewer(text,sp);if(IV===v&&v.jump){v.jump=false;if(v.state==="ready"&&N)rec();}else if(IV===v&&v.alive&&v.state==="ready"&&S.prepT&&!v.lim&&!v.fu&&!v.final)prepOn(v,+S.prepT);}
// 準備時間：倒數時想重點，隨時可以開始；這段不算進「多久才開口」
function prepOn(v,n){const end=Date.now()+n*1000,q=v.qi;clearInterval(v.tick);v.tick=setInterval(()=>{if(IV!==v||v.state!=="ready"||v.qi!==q)return clearInterval(v.tick);v.rd=Date.now();const l=Math.ceil((end-Date.now())/1000);
    if(l<=0){clearInterval(v.tick);v.clock.textContent="準備時間到，請開始回答";return;}v.clock.textContent=`準備時間剩 ${l} 秒，想好了就可以開始`;},250);}
async function interviewer(text,sp,voice){const v=IV;text=FIELD.local(text,v.cfg.field);if(voice)voice=FIELD.local(voice,v.cfg.field);
  if(!S.harsh&&!v.std&&!v.lang){const Y=t=>t.replace(/你(?!們)/g,"您");text=Y(text);if(voice)voice=Y(voice);}   // 一般面試用敬稱
  ivState("talk");v.seal.textContent=sp.seal;v.name.textContent=v.std?sp.name:FLOW.fname(sp.name,sexOf(sp));v.sub.textContent=(sp.name==="面試官"?"面試主管":sp.name)+"，AI 虛擬人物";ROOM.person(sp.name,sexOf(sp));if(v.seats)v.seats.forEach((e,i)=>e.classList.toggle("on",v.members[i]===sp));
  v.say.textContent=S.subtitle||!N?text:"（請仔細聽）";
  const M=v.minds[sp.name],P=M&&!v.std?pressure(M,sp,lvOf(v,sp)):{rate:1,pause:0};
  // 停頓時畫面會寫出他在做什麼，免得以為當機
  if((P.pause||P.brk)&&v.turns.length){const keep=v.say.textContent;v.say.textContent=P.brk&&S.harsh?pick(BREAKS):pick(PAUSES);await new Promise(f=>setTimeout(f,P.pause||1100));if(IV!==v||!v.alive)return;v.say.textContent=keep;}
  await speak(voice||text,{...sp,rate:sp.rate*P.rate,mood:M?M.m:undefined});if(IV===v&&v.alive&&v.state==="talk"){ivState("ready");v.rd=Date.now();}}
function toggleMic(){const v=IV;if(v.state==="talk"){v.jump=!!N;stopSpeak();return;}
  if(v.state==="ready"){if(!N)return toast("這個瀏覽器不能語音輸入，請直接打字");rec();}
  else if(v.state==="rec"){submit();}}
function tickOn(v){clearInterval(v.tick);v.tick=setInterval(()=>{if(IV!==v)return clearInterval(v.tick);const s=v.sec+(v.t0?(Date.now()-v.t0)/1000:0),mm=x=>`${Math.floor(x/60)}:${String(Math.floor(x%60)).padStart(2,"0")}`;
    if(v.lim){const left=Math.max(0,Math.ceil(v.lim-s));v.clock.textContent="剩下 "+mm(left);v.clock.classList.toggle("over",left<=10);if(left<=0){clearInterval(v.tick);v.out=true;toast("時間到");submit();}return;}
    v.clock.textContent=mm(s)+(s>120?"，已超過兩分鐘，請收尾":s>=100?"，快兩分鐘了，準備收尾":"");v.clock.classList.toggle("over",s>120);
    if(v.state==="rec"&&v.sp.cut&&!v.cutDone&&s>v.sp.cut-(v.cfg.level-2)*10)cutIn(v);},250);}
function rec(){const v=IV;stopSpeak();if(v.t0)stopClock(v);v.spoke=true;if(v.gap<0&&!v.ans.value)v.gap=Math.round((Date.now()-(v.rd||Date.now()))/100)/10;v.base=v.ans.value?v.ans.value+(v.lang?" ":"，"):"";v.live="";v.t0=Date.now();v.lastW=v.t0;v.pauses=v.pauses||0;ivState("rec");
  onSpeech=m=>{if(IV!==v)return;
    if(m.type==="speech"){if(m.text!==v.live){const n=Date.now();if(v.live&&n-v.lastW>1800)v.pauses++;v.lastW=n;}v.live=m.text;v.ans.value=v.base+m.text;if(m.done&&v.fin){const f=v.fin;v.fin=null;f();}}
    else if(m.type==="speechErr"){toast(m.text);if(v.fin){const f=v.fin;v.fin=null;f();}else if(v.state==="rec"){stopClock(v);ivState("ready");}}};
  if(v.lang&&N.listenEn)N.listenEn();else N.listen();tickOn(v);}
function stopClock(v){clearInterval(v.tick);if(v.t0){v.sec+=(Date.now()-v.t0)/1000;v.t0=0;}}
function endRec(v){stopClock(v);return new Promise(res=>{let t;v.fin=()=>{clearTimeout(t);res();};t=setTimeout(()=>{if(v.fin){v.fin=null;res();}},2500);N.stopListen();});}
async function cutIn(v){v.cutDone=true;ivState("think");await endRec(v);if(IV!==v)return;v.cuts=(v.cuts||0)+1;await interviewer(pick(v.lang?EN_CUTS:v.sp.cuts),v.sp);}
async function submit(){const v=IV;if(v.state!=="ready"&&v.state!=="rec")return;stopSpeak();
  const was=v.state;ivState("think");if(was==="rec")await endRec(v);else stopClock(v);if(IV!==v)return;
  const a=v.ans.value.trim()||(v.out?"（時間到，沒有回答）":"");if(!a){toast("還沒有收到回答，請再說一次或打字");return ivState("ready");}
  const q=v.qs[v.qi],said=v.last,sp0=v.sp;
  if(isDistress(a))return careStop(v);
  // 他記錯你說的話，你剛回應完：不計分，回到原本的題目
  if(v.mis){const w=v.mis;v.mis=null;const k=fixReply(a,w);v.fixes=(v.fixes||[]).concat({w,k,a});return aside(v,k==="wrong"?"好。":"喔，是我記錯了，謝謝你說明。",said);}
  // 先聽懂他是不是在反問
  const X=v.std?null:v.lang?askEn(a,q):askOf(a,q),isAsk=!v.std&&(ASKQ.test(q.q)||q.en==="close");
  let skip=false;
  if(X&&X.only&&(v.asideN||0)<3){v.asideN=(v.asideN||0)+1;v.asides++;
    if(X.k==="think")return aside(v,v.lang?"Sure, take your time.":pick(["可以，你想一下。","好，不急。","嗯，請。"]),said,true);
    if(X.k==="repeat")return aside(v,v.lang?"Sure.":pick(["好，我再說一次。","可以。"]),said);
    if(X.k==="clarify"){v.clarN=(v.clarN||0)+1;
      if(v.lang)return aside(v,v.clarN>1?"No problem. Just tell me one simple example.":"Yes. Please tell me what you did, and how it ended.",said,true);
      if(v.clarN<2||v.fu===0){const s=clarify(q,v.used,v.root||said,v.clarN);v.ans.value="";v.sec=0;v.res.hidden=true;v.pauses=0;v.last=s;return interviewer(s,v.sp);}
      skip=true;}   // 追問解釋過還是聽不懂：不扣分，直接往下一題
    if(!skip&&!v.useAI){const A=v.lang?{say:enAnswer(X)}:answerAsk(X,q,sp0,v.used,{members:v.members,need:needOf(v.cfg.job)});if(A.second){await interviewer(A.say,sp0);if(IV!==v)return;await interviewer(A.second.say,A.second.by);if(IV!==v)return;return aside(v,pick(["回到剛才的問題。","那我們繼續。"]),said);}
      return aside(v,A.say+(v.lang?" Now, back to my question.":pick(["那我們回到剛才的問題。","好，回到剛才那題。"])),said);}}
  // 反問時間說「沒有了」：不算一次回答
  const quit=skip||isAsk&&v.fu>0&&!X&&doneAsk(a);
  if(!quit)v.turns.push({...(v.ask0?{pr:v.ask0}:{}),...(v.hint?{h:1}:{}),...(q.c==="imp"?{imp:1}:{}),qi:v.qi,qid:q.id,q:q.q,ask:said,by:v.sp.key?`${v.sp.name}（${v.sp.style}）`:v.sp.name,a,...(v.lim?{lim:v.lim,out:v.out?1:0}:{}),...(v.spoke&&v.gap>=0?{gap:v.gap}:{}),...(v.spoke&&v.sec>=4?{ps:+(v.pauses/v.sec*60).toFixed(1),vr:N&&N.voiceVar?N.voiceVar():0}:{}),...stats(a,v.spoke?Math.round(v.sec):0,v.lang?qLang(q)||"en":"")});v.used.push(said);
  store.set("draft",makeRec(v));   // 來電或 App 被關掉時，已回答的還救得回來
  const grip=v.cfg.grip&&v.sp.id!=="warm";if(grip&&!quit&&!v.useAI)addHole(v.holes,HOLES[weakness(a,v.sp.ind?v.sp.ind.d.strict:3,v.lang?qLang(q)||"en":"")]);
  if(!v.std)await beat(v);if(IV!==v)return;
  // 每一位委員都聽到了，各自打分、各自改變心情；問話的人感受最深
  const st=v.lang?styleEn(a):styleOf(a,v.turns.length?v.turns[v.turns.length-1]:{});
  if(!quit&&!v.std){(v.members||[sp0]).forEach(m=>{const M=v.minds[m.name];if(M)feel(M,m,markQ([v.turns[v.turns.length-1]],q,m).his,st,v.qi,m===sp0?1:.55);});
    if(st)v.turns[v.turns.length-1].st=st;wordsOf(a).forEach(w=>{if(!v.mem.some(m=>m.w===w))v.mem.push({w,qi:v.qi,by:v.members?sp0.name:""});});}
  if(v.final)return closing(v,v.en?"Okay, thank you.":"好，我知道了。",v.sp);
  // 弱點還沒補上時多追一次。每題最多追兩次，和 Brosy 等（2020）的做法一樣
  const M0=v.minds[sp0.name],P0=M0&&!v.std?pressure(M0,sp0,lvOf(v,sp0)):{extra:0},can=!v.std&&v.follow>0&&!v.final&&SC.scorable(q,v.cfg.model),left=quit?0:isAsk?Math.max(0,3-v.fu):can?Math.max(0,2-v.fu):(v.follow>0?clamp(v.follow+(grip&&v.holes.some(x=>x.n>=2)?1:0)+depthPlus(v.sp.ind)+P0.extra,1,2):0)-v.fu,isB=can&&!S.harsh&&!v.en&&!q.lang;let nextQ=v.qs[v.qi+1];v.turn++;
  // 評選小組：多半由原本的委員追問，偶爾別的委員插話
  const others=v.members?v.members.filter(m=>m!==v.sp):[];const sp=others.length&&!quit&&!isAsk&&Math.random()<.3?pick(others):v.sp,mb=sp.mb||v.mb;let r=null;
  if(quit)r={follow:false,say:skip?pick(["沒關係，這個先放著，我們往下。","好，這題先到這裡，換下一個。"]):v.lang?pick(enSay(sp)[1]):pick(["好，謝謝你。","好，了解。"])};
  if(!r&&v.useAI&&!v.std&&!isB&&q.c!=="imp"){try{
      const msgs=[];v.turns.slice(-6).forEach(t=>msgs.push({role:"assistant",content:t.ask},{role:"user",content:t.a}));
      msgs.unshift({role:"user",content:"（口試開始）"});
      const t=await ai(FIELD.local(turnPrompt(sp.ld?{...v.cfg,lead:sp.ld,pd:sp.pd,trait:sp.tr}:v.cfg,sp,q,left,nextQ,v.holes,mb,(v.minds[sp.name]?mindAI(v.minds[sp.name],v.mem,sp,lvOf(v,sp)):"")+SC.askNow(q,v.cfg.model)+(S.harsh?"":"\n語氣一律客氣、自然，用「您」。不諷刺、不打斷、不說刻薄的話，一次只問一件事。")),v.cfg.field),msgs,2048);r=parseTurn(t,left);if(r){const t=v.turns[v.turns.length-1];if(r.mark){t.mk=r.mark;t.nt=r.note;}if(r.on)t.on=r.on;if(r.on==="no"&&left>0&&!r.follow&&!q.lang&&!q.pv&&!isAsk){const s=fresh((isRude(sp)?ROAST.off:OFFSAY).map(x=>x.replace("{q}",shortQ(q))),v.used);if(s){v.used.push(s);r={...r,follow:true,say:s};}}}if(r&&grip)addHole(v.holes,r.weak);if(!r)toast("AI 回覆格式不完整，這次改用內建追問");
    }catch(e){toast(e.message+"。這次改用內建追問");}
    if(IV!==v)return;}
  const M1=v.minds[sp.name],tn=M1?tone(M1,sp):"mid";
  // 反問：先回答他，再看他還有沒有問題；其他委員可能有不同看法
  if(!r&&X&&X.k==="topic"){const A=v.lang?{say:enAnswer(X)}:answerAsk(X,q,sp,v.used,{members:v.members,need:needOf(v.cfg.job)});
    if(isAsk){const more=left>0?(v.lang?"Anything else?":fresh(MOREASK,v.used)||"還有嗎？"):"";v.used.push(more);
      if(A.second){await interviewer(A.say,sp);if(IV!==v)return;r={follow:left>0,say:A.second.say+(left>0?more:""),by:A.second.by};}else r={follow:left>0,say:A.say+(left>0?more:"")};}
    else{await interviewer(A.say,sp);if(IV!==v)return;if(A.second){await interviewer(A.second.say,A.second.by);if(IV!==v)return;}}}
  // 不當提問：看他怎麼回，再自然接話；不評分
  if(!r&&q.c==="imp"){const f=IMP.follow(q,a,sp,v.fu);r=f?{follow:true,say:f}:{follow:false,say:IMP.ack()};v.ask0=f?{act:"follow",why:"依您的回應接著問"}:null;}
  // 面試引擎：聽懂、記下證據、決定追問。要不要追問只看證據，主管的個性只影響語氣
  if(!r&&isB){const T=v.turns.filter(t=>t.qi===v.qi),cs=SC.compsOf(q,v.cfg.model),said=mask(T.map(t=>t.a).join("\n")),qt=BRAIN.quits(a),B=v.br,old=(B.qs.find(x=>x.qi===v.qi)||{}).ev||[0,0,0,0];let U=null;
    if(v.useAI){try{const o={said,before:mask(v.turns.filter(t=>t.qi!==v.qi).map(t=>t.a).join("\n")),left,lv:B.lv,used:v.used};U=BRAIN.parse(await ai(BRAIN.sys({q,cs,B,left,ev:old,persona:sp.style||sp.name,job:jobName(v.cfg),field:v.cfg.field==="school"?v.cfg.school:FIELD.name(v.cfg.field),stage:FLOW.NAME[FLOW.stageOf(q,v.qi)]||"",next:!!nextQ,quit:qt}),T.flatMap(t=>[{role:"user",content:"主管："+t.ask+"\n應徵者："+t.a}]).slice(-3),1200),o);if(!U)toast("AI 回覆格式不完整，這次改用內建追問");}catch(e){toast(e.message+"。這次改用內建追問");}if(IV!==v)return;}
    const R=U||BRAIN.read(q,T);BRAIN.add(B,v.qi,q,cs,R,v.hint);v.turns[v.turns.length-1].g=R.gist||"";v.ask0=null;
    if(U&&U.ok){r={follow:U.act!=="next",say:U.say};if(r.follow)v.ask0={act:U.act,why:U.why};if(U.act==="guide")v.hint=1;}
    else if(left>0&&R.on==="no"){r={follow:true,say:"謝謝您的說明。我想再請教的是："+shortQ(q)};v.ask0={act:"back",why:"還沒有回答到題目"};}
    else{const P=left>0?BRAIN.probe(q,T,R.ev,v.used,qt):null;if(P){r={follow:true,say:P.say};v.ask0={act:qt?"guide":"follow",why:P.why};if(qt)v.hint=1;}else r={follow:false,say:pick(["好的，謝謝您的說明。","了解，謝謝您。","好，這部分我清楚了。"])};}
    if(r.follow)v.used.push(r.say);
    if(!r.follow&&nextQ){const n=BRAIN.fit(nextQ,playQ(),B,{used:new Set(v.qs.map(x=>x.id)),tp:new Set(v.qs.map(x=>x.tp).filter(Boolean)),comps:x=>SC.compsOf(x,v.cfg.model),stage:x=>FLOW.stageOf(x,9)});if(n!==nextQ){nextQ=n;v.qs[v.qi+1]=n;}}}
  // 自我介紹、動機、反問這些不評能力的題目：客氣地問一次就往下
  if(!r&&!S.harsh&&!v.std&&!q.lang&&!can){const say=v.fu===0&&left>0&&!isAsk&&a.replace(/\s/g,"").length<40&&!BRAIN.quits(a)?(v.qi===0?"謝謝您。可以再多介紹一點學經歷，還有應徵的原因嗎？":"謝謝您。可以再多說一點您的想法嗎？"):"";if(say)v.used.push(say);r=say?{follow:true,say}:{follow:false,say:isAsk?"好的，謝謝您。":pick(["好的，謝謝您。","了解，謝謝您的說明。"])};}
  // 沒答到點上、只有口號，當場點出來；不客氣的委員會洗臉
  if(!r&&!v.std&&!isAsk&&!q.lang){const m=markQ([v.turns[v.turns.length-1]],q,sp),s=chide(q,a,sp,v.used,{left,his:m?m.his:3});if(s){const pb=can&&left>0&&!s.includes(shortQ(q))?SC.probe(q,v.turns.filter(t=>t.qi===v.qi),v.used,v.cfg.model):null,say=pb?s+pb.say:s;v.used.push(s);if(pb)v.used.push(pb.say);r={follow:left>0,say};}}
  // 可以評能力的題目：缺哪一項證據就問哪一項，每位面試官都一樣；都有了，第二次就不再追
  if(!r&&can&&!isB&&!(v.fu===0&&q.burst)){const pb=left>0?SC.probe(q,v.turns.filter(t=>t.qi===v.qi),v.used,v.cfg.model):null;if(pb){v.used.push(pb.say);r={follow:true,say:pb.say};}else if(v.fu>0)r={follow:false,say:ackOf(a,sp,v.used,{tone:tn})};}
  if(!r&&!v.std&&q.lang&&left>0&&isRude(sp)&&EN_ROAST[st]){const s=fresh(EN_ROAST[st],v.used);if(s){v.used.push(s);r={follow:true,say:s};}}
  // 他心裡已經給滿分，而且追問過了，就不再糾纏
  if(!r&&v.fu>0&&!v.std){const m=markQ([v.turns[v.turns.length-1]],q,sp);if(m&&m.his===5)r={follow:false,say:pick(q.lang?enSay(sp)[1]:sp.ack)};}
  if(!r&&q.lang&&left>0&&st&&!v.std&&Math.random()<.6){const f=enReact(st,tn,v.used);if(f){v.used.push(f);r={follow:true,say:f};}}
  if(!r&&q.lang){const f=left>0?enFollow(q,a,sp,v.used):"";r=f?{follow:true,say:f}:{follow:false,say:pick(enSay(sp)[1])};if(f)v.used.push(f);}
  // 偶爾記錯你說過的話，一場最多一次
  if(!r&&S.harsh&&!v.std&&!v.misDone&&v.qi>0&&v.turns.length>=3&&v.mem.length&&!v.lang&&Math.random()<.05){const x=misremember(v.mem,v.used);if(x){v.misDone=true;v.mis=x.w;v.backTo=said;return ask0(v,x.say,sp);}}
  if(!r&&left>0&&!v.std&&!(v.fu===0&&q.burst)&&Math.random()<.72){const f=mindFollow(q,a,sp,v.used,{tone:tn,style:st,mem:v.mem,qi:v.qi,panel:!!v.members});if(f){v.used.push(f);r={follow:true,say:f};}}
  if(!r&&left<=0&&!v.std)r={follow:false,say:ackOf(a,sp,v.used,{tone:tn})};
  if(!r){const f=left>0?offlineFollow(q,a,sp,v.used,lvOf(v,sp),lead(sp.ld||v.cfg.lead),grip?v.holes:null,{mb,pd:sp.pd||v.cfg.pd,tr:sp.tr||v.cfg.trait,cult:v.cfg.cult,burst:v.fu===0?q.burst:null}):"";r=f?{follow:true,say:f}:{follow:false,say:pick(sp.ack)};if(r.follow)v.used.push(f);}
  if(r.follow){v.fu++;return ask(r.say,r.by||sp);}
  if(!v.std&&r.say&&!(X&&X.k==="topic"))r.say=BRAIN.noAsk(r.say,v.lang);   // 要換題就不夾問句；有問就一定等他回答
  if(r.by){await interviewer(r.say,r.by);if(IV!==v)return;r.say="";}
  if(v.cfg.mode==="practice"&&v.staged){const a0=FLOW.stageOf(q,v.qi),nj=v.qs.findIndex((x,i)=>i>v.qi&&x.c!=="imp"),b0=nj>0?FLOW.stageOf(v.qs[nj],nj):9;if(b0!==a0&&a0>0&&a0<5&&b0>=0){if(r.say){await interviewer(r.say,r.by||sp);if(IV!==v)return;r.say="";}await stageNote(v,a0);if(IV!==v)return;}}
  v.hint=0;v.ask0=null;v.qi++;v.fu=0;
  if(nextQ){let pj=v.qi-1;while(pj>0&&v.qs[pj].c==="imp")pj--;const s0=FLOW.stageOf(v.qs[pj],pj),s1=FLOW.stageOf(nextQ,v.qi),mv=s0>=0&&!v.std&&!v.en&&!nextQ.lang&&!v.again&&!v.rev&&v.staged&&s1>s0?FLOW.move(s1):"",text=(mv?mv+"\n":"")+qText(nextQ),np=v.members?v.members[nextQ.own]:sp,was=v.members?v.members[v.qs[v.qi-1].own]:sp;
    // 換人問：前一位交棒，或下一位自己接話
    if(np!==was){const E1=!!v.en,hand=Math.random()<.65,h0=(fresh(E1?EN_HAND:HAND,v.used)||(E1?EN_HAND:HAND)[0]),t0=pick(E1?EN_TAKE:TAKE);if(hand&&!E1)v.used.push(h0);
      if(r.say&&(sp!==was||!hand)){await interviewer(r.say,sp);if(IV!==v)return;r.say="";}
      if(hand){await interviewer((r.say?r.say+"\n":"")+h0.replace("{n}",np.name),was);if(IV!==v)return;return ask(text,np);}
      return ask(t0+"\n"+text,np);}
    if(np===sp)return ask((r.say?r.say+"\n":"")+text,sp);
    if(r.say)await interviewer(r.say,sp);if(IV!==v)return;return ask(text,np);}
  v.qi--;const top=S.harsh&&grip&&topHole(v.holes);
  if(top&&v.qs.length>1){v.final=true;v.fu=0;return ask(r.say+"\n"+(v.en?EN_LAST:LAST.replace("{w}",top.w)),sp);}
  return closing(v,r.say,sp);}
// 溫和的人壓力低一級，專挑弱點和勸退的人高一點
const lvOf=(v,sp)=>clamp(v.cfg.level+(sp.id==="warm"?-1:(sp.id==="pick"||sp.id==="push")&&v.cfg.level<3&&v.minds[sp.name]&&v.minds[sp.name].m<40?1:0),1,3);
const jobName=c=>c.title||(c.field&&c.field!=="school"?FIELD.name(c.field):c.role==="project"?"專案助理":"行政助理");
// 練習回饋模式：一個階段結束時給評論，不顯示分數。每一句都要對得到原話
async function stageNote(v,st){const T=v.turns.filter(t=>!t.imp&&FLOW.stageOf(v.qs[t.qi],t.qi)===st);if(!T.length)return;ivState("think");const said=mask(T.map(t=>t.a).join("\n")),qis=[...new Set(T.map(t=>t.qi))],cs=[...new Set(qis.flatMap(i=>SC.compsOf(v.qs[i],v.cfg.model)))];let n=null;
  if(v.useAI)try{n=BRAIN.parseNote(await ai(BRAIN.noteSys(null,cs),[{role:"user",content:"逐字稿：\n"+T.map(t=>`主管：${t.ask}\n應徵者：${t.a}`).join("\n\n")}],900,true),said);}catch(e){}if(IV!==v)return;
  if(!n){const ev=v.br.qs.filter(x=>qis.includes(x.qi)),g=ev.length?BRAIN.tips(ev[ev.length-1].ev):[];n={quote:"",good:"",open:"",work:"",next:g[0]||"這一段四個重點都有說到，下次維持這樣的說法。"};}
  v.notes.push({st,...n});const row=(a,b)=>b&&h("p",{},h("b",{},a),b);
  await new Promise(f=>{const c=h("div",{cls:"rnote",role:"dialog","aria-label":"階段回饋"},h("h3",{},FLOW.NAME[st]+"：回饋"),n.quote&&h("p",{},"您說：「"+n.quote+"」"),row("做得好：",n.good),row("還可以說清楚：",n.open),row("工作上要注意：",n.work),row("下次可以：",n.next),btn("繼續面試",()=>{c.remove();f();}));v.el.append(c);c.scrollIntoView({block:"center"});});}
// 真的主管不會立刻接話：先點頭、低頭記一下
const beat=v=>new Promise(f=>{ROOM.nod();setTimeout(f,window.NOBEAT?0:700+Math.random()*1000);});
// 插話：不算一次回答，念完回到原本的題目。think 時不重念題目，讓你安靜想
async function aside(v,say,q0,quiet){v.ans.value="";v.sec=0;v.res.hidden=true;v.pauses=0;v.last=q0;const t=q0.split("\n").pop();await interviewer(say+"\n"+t,v.sp,quiet?say:say+"\n"+t);}
async function ask0(v,say,sp){v.ans.value="";v.sec=0;v.res.hidden=true;v.sp=sp;v.last=v.backTo;await interviewer(say,sp);}
async function careStop(v){v.alive=false;clearInterval(v.tick);stopSpeak();if(N)N.stopListen();onSpeech=null;IV=null;ROOM.stop();CAM.off();store.set("draft",null);go("care");}
async function closing(v,say,sp){const end="\n"+(v.en?EN_END:v.staged?FLOW.BYE(sp||v.p):"今天的練習到這裡，謝謝您。");ivState("talk");v.zhb.hidden=v.zh.hidden=true;v.say.textContent=say+end;await speak(say+end,sp);if(IV===v)finish();}
const makeRec=v=>({seed:Math.random(),eng:v.en?"all":v.turns.some(t=>t.lang)?"mix":"",members:v.members?v.members.map(m=>({id:m.id,seed:Math.random(),name:m.name,style:m.style,mb:m.mb,ld:m.ld,pd:m.pd,tr:m.tr,ind:m.ind})):null,id:Date.now(),persona:v.p.id,role:v.cfg.role,level:v.cfg.level,minds:v.minds,fixes:v.fixes||[],asked:v.asides,cuts:v.cuts||0,turns:v.turns,title:v.cfg.title,years:v.cfg.years,profile:v.cfg.profile,lead:v.cfg.lead,pd:v.cfg.pd,trait:v.cfg.trait,cult:v.cfg.cult,ind:v.p.ind||null,pre:v.pre,stories:redact(storyText(store.get("stories",{}))),...(v.again?{again:v.again}:{}),need:needOf(v.cfg.job),model:v.cfg.model,field:v.cfg.field,mode:v.cfg.mode,br:{log:v.br.log,lv:v.br.lv,clash:v.br.clash},notes:v.notes,...(v.std?{std:1}:{}),holes:v.holes.filter(x=>x.n>1||v.turns.length<4).slice(0,6)});
function finish(){const v=IV;v.alive=false;ROOM.stop();CAM.off();clearInterval(v.tick);if(N)N.stopListen();onSpeech=null;IV=null;
  if(!v.turns.length){store.set("draft",null);return go("home");}
  const rec=makeRec(v);store.set("draft",null);
  // 沒接 AI 時，把重複出現的弱點留到下一場；有 AI 則由講評決定
  if(v.cfg.grip&&!v.useAI){S.weak=v.holes.filter(x=>x.n>=2).sort((a,b)=>b.n-a.n).slice(0,3).map(x=>x.w);save();}
  if(v.std){rec.std=1;rec.holes=[];v.turns.forEach(t=>addHole(rec.holes,HOLES[weakness(t.a)]));}
  // 固定題不進複習清單，免得檢測題被練熟
  if(!v.std&&!v.again){const seen=new Set(),it=[];v.turns.forEach(t=>{if(seen.has(t.qi))return;seen.add(t.qi);const q=v.qs[t.qi];if(q&&q.c!=="close")it.push({q,a:t.a});});store.set("due",nextDue(store.get("due",[]),it,Date.now()));}
  const L=store.get("log",[]);L.unshift(rec);store.set("log",L.slice(0,40));if(S.reflect&&!v.std&&!v.rev&&!v.again&&rec.turns.length>=2){RF=null;go("reflect",rec.id);}else go("rep",rec.id);if(v.useAI)review(rec.id);}
function leaveInterview(){const v=IV;if(!v)return go("home");if(!confirm(v.turns.length?"結束這場口試並查看結果？":"離開這場口試？"))return;finish();}

// ── 分數。四種結果分開看：能力分數、職務適配、證據完整度、信心程度
function ratesOf(r){const by={};r.turns.forEach(t=>{if(!t.imp&&!by[t.qi])by[t.qi]=t;});const L=Object.values(by).map(t=>t.rt);return L.length&&L.every(Boolean)?L:null;}
// kind：new＝新的評分；old＝1.21 以前的算法；off＝沒接 AI，只有線索，沒有能力分數
function scoreOf(r){if(!r.turns.length)return null;const M=modelOf(r),base=(fairScore(r.turns,qOf)||{total:50}).total;if(r.turns.some(t=>t.sc)){const t=SC.total(r.turns,M,qOf),S1=t.req.filter(x=>x.s!==null),v=t.score!==null?t.score:S1.length?S1.reduce((n,x)=>n+x.s,0)/S1.length:0;return {...t,kind:"new",M,base:v?Math.round(v*20):40};}
  const R0=ratesOf(r);if(R0){const o=rateTotal(R0);return {kind:"old",total:o.total,base:o.total,M};}const x=r.ai&&ai100(r.ai.scores);if(x)return {kind:"old",total:x,base:x,M};return {kind:"off",...SC.clues(r.turns,qOf,M),base,M};}
// 紀錄清單用的一句話
const scoreLine=f=>!f?"":f.kind==="new"?(f.score!==null?`${f.score.toFixed(1)} / 5`:"證據不足，不給總分"):f.kind==="old"?`舊算法 ${f.total} 分`:f.full!==null?`線索 ${f.full}%`:"未評分";
function decide(r,total){if(r.std)return null;const one=m=>verdict(total,r.turns,{id:m.id,ind:m.ind,seed:m.seed,mind:r.minds&&r.minds[m.name]});
  if(r.members&&r.members.length){if(!r.members[0].id)return null;const L=discuss(r.members.map(m=>({name:m.name,style:m.style,...one(m)}))),yes=L.filter(x=>x.ok).length,ok=yes*2===L.length?L[0].ok:yes*2>L.length;return {ok,list:L,yes};}
  const v=one({id:r.persona,ind:r.ind,seed:r.seed,mind:r.minds&&Object.values(r.minds)[0]});return {ok:v.ok,list:[{name:persona(r.persona).name,...v}],yes:v.ok?1:0};}
const cBar=(n,v,t)=>{const b=h("b",{});b.style.width=Math.max(0,Math.min(100,v))+"%";return h("div",{cls:"bar"},n,h("i",{},b),t);};
function modelBox(M){return h("details",{},h("summary",{},`這個職務看哪些能力：${M.name}`),M.req.map(x=>h("p",{},h("b",{},`${SC.COMP[x.c].n} ${x.w}%`),`　${SC.COMP[x.c].d}。`,h("span",{cls:"mute"},"來自："+x.why.join("、")))),M.plus.length>0&&h("p",{},h("b",{},"加分，不進總分："),M.plus.map(c=>SC.COMP[c].n).join("、")),h("p",{cls:"mute"},"占比＝任務的重要程度 × 頻率 × 和能力的關聯，由程式算出。"+(M.fromJob?"已依你貼的職缺說明調整。":"貼上職缺說明會更準。")+"數值是本 App 訂的。"));}
// 能力雷達圖。證據不足的能力畫成空心點，不當成 0 分
function radar(L){if(L.length<3)return null;const NS="http://www.w3.org/2000/svg",E=(t,a,x)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);if(x!==undefined)e.textContent=x;return e;},P=(i,v)=>{const a=-Math.PI/2+i*2*Math.PI/L.length;return [165+Math.cos(a)*v*18,125+Math.sin(a)*v*18];},pt=f=>L.map((x,i)=>P(i,f(x)).map(n=>n.toFixed(1)).join()).join(" ");
  const g=E("svg",{class:"radar",viewBox:"0 0 330 250",role:"img","aria-label":"能力圖："+L.map(x=>SC.COMP[x.c].n+(x.s===null?"證據不足":x.s.toFixed(1)+"分")).join("、")});[1,2,3,4,5].forEach(n=>g.append(E("polygon",{class:"grid",points:pt(()=>n)})));
  const K=L.map((x,i)=>[x,i]).filter(x=>x[0].s!==null);if(K.length>=3)g.append(E("polygon",{class:"area",points:K.map(([x,i])=>P(i,x.s).map(n=>n.toFixed(1)).join()).join(" ")}));
  L.forEach((x,i)=>{const [a,b]=P(i,x.s===null?.3:x.s),[c,d]=P(i,5.7);g.append(E("circle",{class:x.s===null?"none":"dot",cx:a.toFixed(1),cy:b.toFixed(1),r:4}),E("text",{x:c.toFixed(1),y:(d+4).toFixed(1),"text-anchor":Math.abs(c-165)<12?"middle":c>165?"start":"end"},SC.COMP[x.c].n));});return g;}
function scoreCard(r){const f=scoreOf(r);if(!f)return null;const d=decide(r,f.base),out=[];
  if(f.kind==="new"){out.push(h("div",{cls:"score"},h("b",{cls:f.score!==null&&f.score<2.5?"no":""},f.score!==null?f.score.toFixed(1):"—"),h("span",{},h("b",{},f.score!==null?SC.word(f.score):"證據不夠，不給總分"),h("span",{cls:"mute"},f.score!==null?`職務能力，滿分 5。AI 重評範圍 ${f.lo.toFixed(1)} 到 ${f.hi.toFixed(1)}`:f.cov<SC.MINCOV?`必要能力只看到 ${f.cov}%，要 ${SC.MINCOV}% 才算總分`:`可評的題目只有 ${f.nq} 題，要 ${SC.MINQ} 題`))),
      f.off>0&&h("p",{},h("b",{},`${f.off} 題沒有答到題目。`),"再問一次仍沒答到，該題給 1 分。"),
      radar(f.req),f.req.some(x=>x.s===null)&&h("p",{cls:"mute"},"空心點是證據不足，不是 0 分。"),
      f.req.map(x=>[cBar(SC.COMP[x.c].n,x.s?x.s*20:0,x.s!==null?x.s.toFixed(1):"—"),h("p",{cls:"mute"},`占 ${x.w}%　${SC.word(x.s)}`+(x.s!==null?(x.single?"，只有 1 題證據":`，${x.n} 題證據`):x.cf==="low"?"，AI 幾次評得不一樣，請真人看":""))]),
      f.plus.filter(x=>x.s!==null).length>0&&h("p",{},h("b",{},"加分能力："),f.plus.filter(x=>x.s!==null).map(x=>`${SC.COMP[x.c].n} ${x.s.toFixed(1)}`).join("、"),h("span",{cls:"mute"},"　不進總分")),
      h("h3",{},"另外三個指標"),h("p",{},h("b",{},"職務適配："),`${f.req.length} 項必要能力，${f.fit.ok} 項達到基本要求，${f.fit.low} 項還不到，${f.fit.none} 項證據不足。`),h("p",{},h("b",{},"證據完整度："),`${f.full}%。看你說清楚了多少，不代表能力高低。`),h("p",{},h("b",{},"信心程度："),`${SC.CF[f.cf]}。看 AI 評得穩不穩，不代表分數一定對。`));
    if((r.clash||[]).length)out.push(h("h3",{},"需要說明的地方"),r.clash.map(x=>h("div",{cls:"qa"},h("p",{},`「${x.a}」`),h("p",{},`「${x.b}」`),h("p",{},"可能會被問："+x.ask))),h("p",{cls:"mute"},"兩句話看起來對不上，可能是說錯、聽錯或講不同的事。沒有扣分。"));
    if(r.turns.some(t=>t.sc&&t.sc.inj))out.push(h("p",{cls:"mute"},"有回答提到評分規則或要求給分，那幾句沒有當成證據。"));
    if(r.turns.some(t=>t.sc&&t.sc.viol))out.push(h("div",{cls:"notice"},"有一題的做法可能牽涉造假、隱瞞或外洩資料，請優先看「逐題」。"));
    out.push(btn(r.human?"看真人和 AI 的差別":"請真人先評一次",()=>go("human",r.id),"btn sub"));}
  else if(f.kind==="old")out.push(h("div",{cls:"score"},h("b",{},String(f.total)),h("span",{},h("b",{},"舊算法的分數"),h("span",{cls:"mute"},"1.21 以前算的，不能和新分數比較"))),aiReady()&&h("p",{cls:"mute"},"要用新的方式評，請按「用新標準重新評分」。"));
  else{out.push(h("h2",{},"沒接 AI，這裡不打能力分數"),h("p",{},"只看用字分不出內容好壞，硬給分會誤導你。下面列的是你說清楚了哪些事。"),f.full!==null&&cBar("線索",f.full,f.full+"%"),h("p",{cls:"mute"},f.full===null?"這場沒有可以看線索的題目。":"線索多不代表能力好，接上 AI 才會對照標準評分。"));}
  out.push(modelBox(f.M),h("details",{},h("summary",{},"分數怎麼算"),h("p",{},"1. 每題只評一到兩項能力，對照事先寫好的 1 到 5 分行為標準。"),h("p",{},"2. 每個分數都要引用你說過的原句，由程式核對。找不到就標「證據不足」，不給分也不猜。"),h("p",{},"3. 每題評兩次，標準的排列順序不同；結果不一樣就評第三次，取中間。"),h("p",{},"4. 能力分數是各題平均，總分依職務占比加權。追問幾次、講多長都不加分。"),h("p",{},"5. 評分程式不知道面試官是誰，也收不到語速、口音和緊張程度。"),h("p",{cls:"mute"},"這套分數還沒有和足夠的真人評分比對過，只適合練習，不能用來決定錄不錄取。")),
    d&&h("details",{},h("summary",{},"角色扮演：今天的委員怎麼想"),h("p",{cls:"mute"},"這是照每位面試官的個性演出來的反應，不是能力分數，也不是錄取結果。"),d.list.map(x=>h("div",{cls:"qa"},h("b",{},x.style?`${x.name}（${x.style}）`:x.name,x.ok?"：印象不錯":"：還有疑慮"),h("p",{},"「"+x.say+"」"),x.why.length>0&&h("p",{cls:"mute"},"受這些影響："+x.why.map(w=>w[1]).join("、"))))));
  return h("div",{cls:"card"},out);}
// 每項能力的證據、理由和標準
function compDetail(r,f){if(!f||f.kind!=="new")return null;const L=f.req.concat(f.plus).filter(x=>x.items.length);return [h("h2",{},"每一分的理由"),h("div",{cls:"card"},L.map(x=>h("details",{cls:"qa"},h("summary",{},`${SC.COMP[x.c].n}　${x.s!==null?x.s.toFixed(1)+" 分":"證據不足"}`),x.items.map(i=>h("div",{cls:"qa"},h("b",{},i.q0),
    i.s!==null?[h("p",{},h("b",{},`${i.s} 分`),"　標準："+SC.COMP[x.c].b[i.s-1].replace(/^另外/,"")+"。"),i.why&&h("p",{},"理由："+i.why),i.q.length>0&&h("p",{},"你說的："+i.q.map(z=>"「"+z+"」").join("")),i.s<5&&h("p",{},"為什麼不是 "+(i.s+1)+" 分："+SC.whyUp(x.c,i)),i.s>1&&h("p",{cls:"mute"},"為什麼不是 "+(i.s-1)+" 分："+SC.whyDown(x.c,i)),h("p",{cls:"mute"},`信心${SC.CF[i.cf]||"低"}，${i.all.length} 次評分：${i.all.map(z=>z===null?"不給分":z).join("、")}`+(i.cf==="low"?"。差太多，沒有算進總分。":""))]:h("p",{},"證據不足："+(i.cut||"沒有說到和這項能力有關的事")+"。"))),h("details",{},h("summary",{},"看五級標準"),SC.COMP[x.c].b.map((t,n)=>h("p",{cls:"mute"},`${n+1} 分：${t}。`)))))),h("p",{cls:"mute"},"標準在口試開始前就訂好，每位面試官都用同一套。")];}
// ── 真人盲評：先看原文和標準自己評，評完才看得到 AI 的分數
let HM=null;
function humanView(id){const r=store.get("log",[]).find(x=>x.id===id),f=r&&scoreOf(r);if(!r||!f||f.kind!=="new")return h("p",{},"這筆紀錄沒有可以比對的分數。");
  const it=f.Q.filter(x=>x.sc).flatMap(x=>Object.keys(x.sc.R).map(c=>({k:x.qi+"-"+c,c,T:x.T,ai:x.sc.R[c].s})));
  if(r.human&&!HM){const P=it.filter(x=>r.human[x.k]!==undefined),both=P.filter(x=>r.human[x.k]>0&&x.ai!==null),far=both.filter(x=>Math.abs(r.human[x.k]-x.ai)>=2),all=store.get("log",[]).filter(z=>z.human).flatMap(z=>{const o=[];z.turns.forEach(t=>{if(t.sc)for(const c in t.sc.R){const a=z.human[t.qi+"-"+c],b=t.sc.R[c].s;if(a>0&&b!==null)o.push([a,b]);}});return o;}),kq=all.length>=30?SC.qwk(all.map(x=>x[0]),all.map(x=>x[1])):null;
    return [h("h1",{},"真人和 AI 的差別"),h("div",{cls:"card"},P.map(x=>h("div",{cls:"qa"},h("b",{},SC.COMP[x.c].n),h("p",{cls:"mute"},x.T[0].q),h("p",{},`真人 ${r.human[x.k]>0?r.human[x.k]+" 分":"證據不足"}，AI ${x.ai!==null?x.ai+" 分":"證據不足"}`),far.includes(x)&&h("p",{},"差 2 分以上，以真人重新看過的為準。")))),r.note&&h("p",{},"真人的說明："+r.note),
      h("p",{},`目前累積 ${all.length} 個可以比對的分數。`+(kq!==null?`加權 Kappa ${kq.toFixed(2)}，`+(kq>=.7?"達到自動評分常用的 .70 門檻，仍要持續檢查。":"還沒達到常用的 .70 門檻，AI 分數只能參考。"):"滿 30 個才算一致程度。")),btn("重新評",()=>{HM={id,v:{},note:""};redraw();},"btn sub"),btn("回結果",()=>go("rep",id))];}
  if(!HM||HM.id!==id)HM={id,v:{},note:""};
  return [h("h1",{},"請真人先評"),h("p",{},"請老師、主管或朋友看原文評分。送出前看不到 AI 的分數，才不會被影響。"),it.map(x=>h("div",{cls:"card"},h("b",{},SC.COMP[x.c].n),x.T.map(t=>[h("p",{cls:"who"},t.ask),h("pre",{},t.a)]),h("details",{open:""},h("summary",{},"標準"),SC.COMP[x.c].b.map((t,n)=>h("p",{cls:"mute"},`${n+1} 分：${t}。`))),chips([[1,"1"],[2,"2"],[3,"3"],[4,"4"],[5,"5"],[0,"證據不足"]],HM.v[x.k],v=>{HM.v[x.k]=v;redraw();}))),
    h("label",{cls:"f",for:"hn"},"想補充的說明（可不填）"),h("input",{id:"hn",type:"text",maxlength:"300",value:HM.note,on:{input:e=>{HM.note=e.target.value;}}}),h("p",{},""),btn("送出，和 AI 比對",()=>{if(!Object.keys(HM.v).length)return toast("請至少評一項");const L=store.get("log",[]),z=L.find(y=>y.id===id);z.human=HM.v;z.note=HM.note.trim();store.set("log",L);HM=null;render();}),btn("取消",()=>{HM=null;go("rep",id);},"btn sub")];}
const w15=x=>x.why.reduce((a,w)=>a+w[0],0);
// ── 看結果前先自己檢討
let RF=null;
function reflectView(id){const L=store.get("log",[]),r=L.find(x=>x.id===id);if(!r)return h("p",{},"找不到這筆紀錄。");
  if(!RF||RF.id!==id){const seen=new Set(),Q=[];r.turns.forEach(t=>{if(seen.has(t.qi))return;seen.add(t.qi);const q=qOf(t),z=q&&q.c!=="close"&&aimQuiz(q);if(z)Q.push({q:t.q,zh:q.zh,...z,pick:""});});RF={id,Q:shuffle(Q).slice(0,3),self:0,a:"",b:"",c:""};}
  const done=skip=>{const L=store.get("log",[]),x=L.find(y=>y.id===id);if(x&&!skip){x.rf={hit:RF.Q.filter(q=>q.pick===q.a).length,n:RF.Q.filter(q=>q.pick).length,self:RF.self,a:RF.a.trim().slice(0,300),b:RF.b.trim().slice(0,300),c:RF.c.trim().slice(0,300)};store.set("log",L);if(RF.c.trim()){S.plan="上次決定要改："+RF.c.trim().slice(0,100);save();}}RF=null;go("rep",id);};
  const ta=(k,l,ph)=>[h("label",{cls:"f",for:"rf-"+k},l),h("input",{id:"rf-"+k,type:"text",maxlength:"300",placeholder:ph,value:RF[k],on:{input:e=>{RF[k]=e.target.value;}}})];
  return [h("h1",{},"先自己想一分鐘"),h("p",{cls:"mute"},"先檢討再看分數，比直接看答案學得多。不想填可以跳過。"),
    RF.Q.length>0&&h("h2",{},"他問這題，可能在考什麼？"),RF.Q.map(q=>h("div",{cls:"card"},h("p",{},h("b",{},q.q)),q.zh&&h("p",{cls:"mute"},q.zh),chips(q.opts.map(o=>[o,o]),q.pick,v=>{if(!q.pick){q.pick=v;redraw();}}),q.pick&&h("p",{},q.pick===q.a?"對，多半在看這一點。":"比較可能是："+q.a+"。"))),
    h("h2",{},"你覺得自己的表現？"),chips([[1,"1 明顯不足"],[2,"2 還不到要求"],[3,"3 符合要求"],[4,"4 良好"],[5,"5 優異"]],RF.self,v=>{RF.self=v;redraw();}),
    h("h2",{},"三句話檢討"),ta("a","我原本想講什麼","例：想講辦講座的經驗"),ta("b","實際上講了什麼","例：講到一半忘了說結果"),ta("c","下次改哪一句","例：第一句先說「我負責報名」"),h("p",{},""),
    btn("看結果",()=>done(false)),btn("跳過",()=>done(true),"btn sub"),h("p",{cls:"mute"},"考點是依題目類別整理的，真的面試官可能另有用意。")];}
// ── 口語練習：同一段話講三遍，時間越來越短
let TK=null;const TK_T=[120,90,60];
const TK_Q=[["請介紹你自己。","Please introduce yourself."],["你最大的優點是什麼？講一件事證明。","What is your biggest strength? Prove it with one story."],["說一次你出錯，後來怎麼補救。","Tell me about a mistake you made and how you fixed it."],["你為什麼想在學校工作？","Why do you want to work at a school?"],["說一次你壓力很大的時候，你怎麼處理。","Tell me about a stressful time and how you handled it."]];
function tkEnd(quit){const k=TK;if(!k||!k.on)return;k.on=false;clearInterval(k.tick);const sec=Math.round((Date.now()-k.t0)/1000);let t;const fin=()=>{clearTimeout(t);k.fin=null;onSpeech=null;if(quit)return;k.res.push({...stats(k.live,sec,k.en?"en":""),sec,text:k.live});
    if(k.res.length===3){const L=store.get("talks",[]);L.unshift({id:Date.now(),q:TK_Q[k.i][k.en?1:0],r:k.res.map(x=>({n:x.n,sec:x.sec,cpm:x.cpm,fill:x.fill}))});store.set("talks",L.slice(0,20));}k.wait=false;if(view==="talk")redraw();};
  if(quit){if(N)N.stopListen();return fin();}k.wait=true;redraw();if(!N)return fin();k.fin=fin;t=setTimeout(fin,2500);N.stopListen();}
function tkStart(){const k=TK;stopSpeak();k.live="";k.err="";k.on=true;k.t0=Date.now();const lim=TK_T[k.res.length];
  onSpeech=m=>{if(TK!==k)return;if(m.type==="speech"){k.live=m.text;const e=$("tk-live");if(e)e.textContent=m.text;if(m.done&&k.fin)k.fin();}else if(m.type==="speechErr"){k.err=m.text;const e=$("tk-live");if(e)e.textContent=m.text+"。計時會繼續，你可以照樣開口練。";if(k.fin)k.fin();}};
  if(N){if(k.en&&N.listenEn)N.listenEn();else N.listen();}redraw();
  k.tick=setInterval(()=>{const left=Math.max(0,Math.ceil(lim-(Date.now()-k.t0)/1000)),c=$("tk-c");if(c){c.textContent=`剩下 ${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`;c.classList.toggle("over",left<=10);}if(left<=0){toast("時間到");tkEnd();}},250);}
function talkView(){if(!TK)TK={i:0,en:false,res:[],on:false,live:""};const k=TK,n=k.res.length,past=store.get("talks",[]);
  const say=()=>{const [a,,c]=k.res;if(!k.res.some(x=>x.n))return "這次沒有聽到文字，只完成計時。下次確認麥克風權限，或自己錄音來聽。";const out=[];if(c.cpm&&a.cpm)out.push(c.cpm>a.cpm*1.1?"第三遍講得比第一遍順。":"語速沒有變快也沒關係，重點是有沒有講完。");if(c.fill<a.fill)out.push("口頭禪變少了。");else if(c.fill>=3)out.push("想說「然後、就是」的時候，改成停一秒。");out.push(c.n<a.n*.35?"第三遍可能漏了內容，下次先決定哪一句一定要講。":"最後一遍還保留了主要內容。");return out.join("");};
  return [h("h1",{},"口語練習"),h("p",{cls:"mute"},"同一段話講三遍：2 分鐘、90 秒、60 秒。每一遍都要從頭講完，內容可以變短，重點不能少。"),
   !n&&!k.on&&[h("h2",{},"講什麼"),h("div",{cls:"picks"},TK_Q.map((q,i)=>h("button",{type:"button",cls:"item","aria-pressed":String(k.i===i),on:{click:()=>{k.i=i;redraw();}}},(k.i===i?"✓ ":"")+q[k.en?1:0]))),chips([[false,"中文"],[true,"英文"]],k.en,v=>{k.en=v;redraw();})],
   (n>0||k.on)&&h("div",{cls:"say"},TK_Q[k.i][k.en?1:0]),
   n<3&&h("div",{cls:"stage"},btn(k.on?"說完了":k.wait?"整理中":`第 ${n+1} 遍`,()=>k.on?tkEnd():tkStart(),"mic"+(k.on?" on":""),{disabled:!!k.wait}),h("div",{cls:"clock",id:"tk-c"},k.on?"":`這一遍 ${TK_T[n]} 秒`)),
   k.on&&h("p",{id:"tk-live",cls:"mute","aria-live":"off"},k.live||"開始說吧"),
   n>0&&h("div",{cls:"card"},k.res.map((x,i)=>h("p",{},h("b",{},`第 ${i+1} 遍`),`　${x.sec} 秒`+(x.n?`，${x.n} ${k.en?"個英文字":"字"}${x.cpm?`，每分鐘 ${x.cpm}`:""}，口頭禪 ${x.fill} 次`:"，沒有聽到文字")))),
   n===3&&[h("div",{cls:"next"},h("b",{},"結果"),h("p",{},say())),btn("換一題再練",()=>{TK={...TK,i:(k.i+1)%TK_Q.length,res:[],live:""};redraw();}),h("p",{cls:"mute"},"今天練一兩題就好，隔一兩天再回來。")],
   past.length>0&&!k.on&&h("details",{cls:"box"},h("summary",{},`之前的練習（${past.length}）`),past.map(p=>h("p",{},h("b",{},p.q),"　"+p.r.map(x=>x.cpm?`${x.cpm} 字/分`:`${x.sec} 秒`).join(" → ")))),
   h("p",{cls:"mute"},"參考：de Jong 與 Perfetti（2011，Language Learning），重複講同一主題、時間逐次縮短，流暢度進步較多，效果也能帶到新題目。研究對象是學英文的人，用在中文面試是我們的延伸。Suzuki 與 Hanzawa（2022）提醒，不要全擠在同一天練。")];}
// ── 備份：只含練習資料，不含任何金鑰
const BK=["settings","log","mine","mark","due","stories","prep","talks"];
function backupView(){const out=h("textarea",{id:"bk",readonly:"",rows:"5",value:JSON.stringify({app:"school-interview",v:1,data:Object.fromEntries(BK.map(k=>[k,store.get(k,null)]))})}),inp=h("textarea",{id:"rs",placeholder:"把之前複製的備份貼在這裡"});
  return [h("h1",{},"備份與還原"),h("p",{},"紀錄只存在這個裝置。換手機、移除 App 或清除瀏覽資料之前，先把備份複製到記事本或寄給自己。"),h("h2",{},"備份"),out,h("p",{},""),btn("複製備份",()=>{out.focus();out.select();let ok=false;try{ok=document.execCommand("copy");}catch(e){}toast(ok?"已複製，請貼到安全的地方":"沒有複製成功，請長按文字全選複製");}),h("p",{cls:"mute"},"備份裡有你的經歷和逐字稿，不要貼到公開的地方。金鑰不會放進備份。"),
   h("h2",{},"還原"),inp,h("p",{},""),btn("還原備份",()=>{let j=null;try{j=JSON.parse(inp.value.trim());}catch(e){}if(!j||j.app!=="school-interview"||!j.data||typeof j.data!=="object")return toast("這不是備份內容，或沒有複製完整");
     const arr=["log","mine","due","talks"];if(BK.some(k=>j.data[k]!==undefined&&j.data[k]!==null&&(typeof j.data[k]!=="object"||Array.isArray(j.data[k])!==arr.includes(k))))return toast("備份內容格式不對，沒有還原");
     if(!confirm("還原會蓋掉現在的練習紀錄和設定，確定嗎？"))return;for(const k of BK){const v=j.data[k];if(v!==undefined&&v!==null&&k!=="settings")store.set(k,v);}
     if(j.data.settings){const n={};for(const k in DEF)if(typeof j.data.settings[k]===typeof DEF[k]||((k==="introT"||k==="prepT")&&["string","number"].includes(typeof j.data.settings[k])))n[k]=j.data.settings[k];S=Object.assign({},DEF,{v15:1},n);save();}toast("已還原");go("home");},"btn sub")];}

// ── 結果
const busy=new Set();
// 逐題評分。能評能力的題目用評分引擎（score.js），其他題目只給回饋、不進總分。每題評兩次，不同才評第三次，取中間
const modelOf=r=>r.model||SC.jobModel({field:r.field,role:r.role,title:r.title,job:(r.need||[]).join("、")});
const catOf=x=>x.field?(x.field==="*"?"各職類共用":FIELD.name(x.field))+"，"+(FIELD.ST[x.st]||(x.st===5?"您的提問":"自我介紹")):(CATS[x.c]||"其他")+(x.sl?"，"+x.sl.join("、"):x.lv==="u"?"，大學":x.lv==="k"?"，高中以下":"");
const qText0=T=>{const q=qOf(T[0])||{q:T[0].q,c:"",k:[]};return {...q,q:T[0].q};};
async function rateAll(id){const r=store.get("log",[]).find(x=>x.id===id);if(!r)return;const by={},out={},M=modelOf(r);r.turns.forEach(t=>{(by[t.qi]=by[t.qi]||[]).push(t);});
  for(const k in by){const T=by[k];if(T[0].rt||T[0].imp)continue;const q=qText0(T),said=mask(T.map(t=>t.a).join("\n")),msg=[{role:"user",content:"逐字稿：\n"+T.map(t=>`面試官：${t.ask}\n應徵者：${t.a}`).join("\n\n")}],cs=SC.compsOf(q,M),L=[];let bad=0;
    const once=async()=>{const x=cs.length?SC.parse(await ai(SC.sys(q,cs,L.length),msg,2048,true),said,cs,T.length>1,T.some(t=>t.h)):parseRate(await ai(rateSys(q,L.length),msg,2048,true),said);if(x)L.push(x);else bad++;};
    while(L.length<2&&bad<2)await once();
    if(L.length===2&&(cs.length?SC.differ(L[0],L[1],cs):L[0].m!==L[1].m))await once();
    if(!L.length)continue;
    if(cs.length){const z=SC.merge(L,cs),A=Object.keys(z.R).map(c=>z.R[c]),S0=A.filter(x=>x.s!==null),f=S0[0]||A[0];out[k]={sc:z,rt:{m:S0.length?Math.round(S0.reduce((n,x)=>n+x.s,0)/S0.length):0,on:z.on,miss:z.on==="yes"?"":f.cut||f.up||"",q:(f.q||[])[0]||"",why:f.why||"",fil:z.slogan,...(A.some(x=>x.cf==="low")?{un:1}:{})}};}
    else{const ms=L.map(x=>x.m);out[k]={rt:{...midRate(L),ms,...(Math.max(...ms)-Math.min(...ms)>1?{un:1}:{})}};}}
  // 前後對不上的說法：只列出兩句原話，請他說明，不扣分
  let clash=null;if(r.turns.length>1&&!r.clash)try{clash=SC.parseClash(await ai(SC.clashSys,[{role:"user",content:"逐字稿：\n"+r.turns.map(t=>`面試官：${t.ask}\n應徵者：${t.a}`).join("\n\n")}],1024,true),mask(r.turns.map(t=>t.a).join("\n")));}catch(e){}
  const A=store.get("log",[]),z=A.find(y=>y.id===id);if(!z)return;const seen={};z.turns.forEach(t=>{if(!seen[t.qi]){seen[t.qi]=1;if(out[t.qi])Object.assign(t,out[t.qi]);}});if(clash||(r.br&&r.br.clash||[]).length)z.clash=(clash||[]).concat((r.br&&r.br.clash||[]).filter(x=>!(clash||[]).some(y=>y.a===x.a||y.b===x.b)).map(x=>({...x,ask:"這兩句想請您再說明一下。"})));z.model=M;store.set("log",A);}
async function review(id){const r=store.get("log",[]).find(x=>x.id===id);if(!r||busy.has(id))return;busy.add(id);if(view==="rep")render();
  try{if(!ratesOf(r))await rateAll(id);}catch(e){}
  try{const body=r.turns.filter(t=>!t.imp).map((t,i)=>`【${i+1}】${t.by}：${t.ask}\n應徵者（${t.sec} 秒）：${t.a}`).join("\n\n");
    const j=parseJSON(await ai(FIELD.local(reportPrompt(r),r.field),[{role:"user",content:"逐字稿：\n"+body}],8192));if(!j||!j.summary)throw new Error("講評內容不完整，請再試一次");
    const L=store.get("log",[]),x=L.find(y=>y.id===id);if(x){x.ai=j;store.set("log",L);if(Array.isArray(j.weak)&&L[0]===x){S.weak=j.weak.filter(w=>typeof w==="string"&&w.trim()).map(w=>w.trim().slice(0,40)).slice(0,3);save();}}
  }catch(e){toast(e.message);}busy.delete(id);if(view==="rep"&&arg===id)render();}
// 結束後公布這位面試官抽到的參數
function indCard(ind,ans){if(!ind||!focus(ind.focus)||!bias(ind.bias))return null;const F=focus(ind.focus),B=bias(ind.bias),hit=ans.filter(a=>F.re.test(a)).length;
  return [DIALS.filter(([k])=>ind.d[k]).map(([k,n])=>{const b=h("b",{});b.style.width=ind.d[k]*20+"%";return h("div",{cls:"bar"},n,h("i",{},b),ind.d[k]+" / 5");}),
   h("p",{},h("b",{},"最看重："+F.name)),h("p",{cls:"mute"},F.desc+(ans.length?`你回答他 ${ans.length} 次，有 ${hit} 次用到相關的說法。`:"")),h("p",{},"應對："+F.tip),
   h("p",{},h("b",{},"判斷習慣："+B.name)),h("p",{cls:"mute"},B.desc),h("p",{},"應對："+B.tip)];}
// 更正語音聽寫：重算統計，並丟掉照舊文字打的分數
let FX=null,FXK="",fxE=null;
function fixText(id,i,text){const a=text.trim();if(!a)return toast("不能是空的");const L=store.get("log",[]),r=L.find(x=>x.id===id),t=r&&r.turns[i];FX=null;FXK="";if(!t||a===t.a)return redraw();
  Object.assign(t,{a,ed:1},stats(a,t.sec,t.lang?(t.sit?"ens":"en"):""));delete t.mk;delete t.nt;delete t.on;delete r.clash;r.turns.forEach(x=>{if(x.qi===t.qi){delete x.rt;delete x.sc;}});
  if(!r.ai){const H=[];r.turns.forEach(x=>addHole(H,HOLES[weakness(x.a,3,x.lang?(x.sit?"ens":"en"):"")]));r.holes=H.filter(x=>x.n>1||r.turns.length<4).slice(0,6);}else r.aiOld=1;
  store.set("log",L);toast("已更正，分數重新算過");redraw();}
function reportView(id){const r=store.get("log",[]).find(x=>x.id===id);if(!r)return h("p",{},"找不到這筆紀錄。");
  const a=r.ai,T=r.turns,TZ=T.filter(t=>!t.lang),TE=T.filter(t=>t.lang),sum=(L,k)=>L.reduce((s,t)=>s+t[k],0),n=sum(TZ,"n"),secZ=sum(TZ,"sec"),sec=sum(T,"sec"),fill=sum(TZ,"fill"),tl=t=>t.lang?(t.sit?"ens":"en"):"",list=x=>Array.isArray(x)?x.map(String):[];
  const shown=new Set();if(FXK){const [a,b]=FXK.split("-");FX=+a===id?T[+b]:null;if(!FX)FXK="";}
  const top=[],each=[],who=[];
  const out=[h("h1",{},"面試評估報告"),h("p",{cls:"mute"},`${r.std?"固定題檢測":persona(r.persona).name}${r.eng==="all"?"、全英文":r.eng?"、有英文題":""}${lead(r.lead)?"、"+lead(r.lead).name+"型主管":""}，回答 ${T.length} 次，壓力${["","輕","中","強"][r.level]||"中"}`+(sec?`，說話 ${Math.floor(sec/60)} 分 ${sec%60} 秒`:"")+(r.cuts?`，被打斷 ${r.cuts} 次`:""))];
  if(cult(r.cult)){const c=cult(r.cult);who.push(h("h2",{},"這個單位的文化："+c.name),h("div",{cls:"card"},h("p",{},c.desc),h("p",{},"應對："+c.tip),h("p",{},"你可以反問："+c.ask)));}
  if(r.members)who.push(h("h2",{},"今天的委員其實是"),h("div",{cls:"card"},r.members.map(m=>h("div",{cls:"qa"},h("b",{},`${m.name}：${m.style}`),h("p",{cls:"mute"},[m.mb,lead(m.ld).name+"型領導",PD[m.pd]&&PD[m.pd].name,trait(m.tr)&&trait(m.tr).name].filter(Boolean).join("、")+"。"),[lead(m.ld),PD[m.pd],trait(m.tr)].filter(Boolean).map(x=>h("p",{cls:"mute"},x.name+"："+x.tip)),m.ind&&h("details",{},h("summary",{},"看他抽到的參數"),indCard(m.ind,TZ.filter(t=>t.by===`${m.name}（${m.style}）`).map(t=>t.a)))))));
  else{const L=[lead(r.lead),PD[r.pd],trait(r.trait)].filter(Boolean);if(L.length)who.push(h("h2",{},"這位面試官其實是"),h("div",{cls:"card"},L.map(x=>h("div",{cls:"qa"},h("b",{},x.name),h("p",{cls:"mute"},x.desc),h("p",{},"應對："+x.tip)))));}
  if(r.ind)who.push(h("h2",{},"他今天抽到的參數"),h("div",{cls:"card"},indCard(r.ind,TZ.map(t=>t.a)),h("p",{cls:"mute"},"參數每場重抽，用來讓每位面試官不一樣，不是測驗分數。")));
  // 溫和引導不會記弱點，所以沒有紀錄時直接從回答找
  let hs=Array.isArray(r.holes)?r.holes:[];if(!firstFix(hs)){hs=[];T.filter(t=>!answeredWell(t.a,tl(t))).forEach(t=>addHole(hs,HOLES[weakness(t.a,3,tl(t))]));}
  const plan=planFor(hs);
  const ff=a&&list(a.fixes)[0]?{w:"",fix:list(a.fixes)[0]}:firstFix(hs);
  if(r.again&&r.again.pub&&T[0].rt&&T[0].rt.m){const m=markQ(T.filter(t=>t.qi===0),qOf(T[0]));out.push(h("div",{cls:"card"},h("b",{},`同一題：上次 ${r.again.pub} 分，這次 ${m.pub} 分`),h("p",{},m.pub>r.again.pub?"有進步。隔幾天再答一次，才會變成你的。":m.pub===r.again.pub?"差不多。看「逐題」裡這題還缺什麼，只補那一項。":"這次比較低。先看清楚要補哪一項，休息一下再試。")));}
  const sc=scoreOf(r);
  if(T.length)out.push(btn("把結果念給我聽",()=>{const f=firstFix(Array.isArray(r.holes)?r.holes:[]),m=markQ(T.filter(t=>t.qi===T[0].qi),qOf(T[0])),x=a&&list(a.fixes)[0]||f&&f.fix;speak(`${sc.kind==="new"?(sc.score!==null?`這場職務能力 ${sc.score.toFixed(1)} 分，滿分 5 分，${SC.word(sc.score)}。`:"這場證據不夠，沒有總分。"):"這場沒有能力分數。"}${m.lack?"第一題可以再補"+m.lack+"。":""}${x?"下一場先改這一件："+x:"這場沒有明顯的漏洞。"}`,persona("warm"));},"btn sub"));
  if(sc&&sc.score&&sc.score<2.5&&!r.std)out.push(h("div",{cls:"notice"},h("p",{},"很多人練習時也會卡在這裡。這個分數說的是這場回答，不是你這個人。先看下面那一件，只改它就好。")));
  if(mineOut()&&!r.ai)out.push(swapCard());
  if(r.aiOld)out.push(h("p",{cls:"mute"},"你更正過聽寫，AI 的總分和講評還是看舊的文字。"));
  out.push(scoreCard(r),r.rf&&(r.rf.self||r.rf.n)&&h("p",{cls:"mute"},[r.rf.self&&r.rf.self<=5&&(f=>`你給自己 ${r.rf.self} 分`+(f.score?`，AI 給 ${f.score.toFixed(1)} 分，`+(r.rf.self-f.score>=1?"你評得比較高，下次多找證據":f.score-r.rf.self>=1?"你評得比較低，回答比你想的好":"很接近"):""))(scoreOf(r)),r.rf.n&&`考點猜對 ${r.rf.hit}/${r.rf.n} 題`].filter(Boolean).join("；")+"。"),h("div",{cls:"next"},h("b",{},ff?"下一場先改這一件":"下一場可以這樣練"),h("p",{},ff?ff.fix:T.length?"這場沒有明顯的漏洞。下一場增加題數，或把英文打開試試。":"這場沒有回答內容。先從 3 題開始就好。"),ff&&ff.w&&h("p",{cls:"mute"},"因為："+ff.w),plan&&h("p",{},"把它變成一句計畫："+plan),plan&&btn(S.plan===plan?"已設定，下次開始前會提醒你":"下次開始前提醒我",()=>{S.plan=plan;save();redraw();},"btn sub",{disabled:S.plan===plan})),
    h("div",{cls:"tabs"},[["top","重點"],["each","逐題"],["who","面試官"]].map(([k,t])=>btn(t,()=>{repTab=k;redraw();},"tab",{"aria-pressed":String(repTab===k)}))));
  if(r.std){const old=store.get("log",[]).find(x=>x.std&&x.id<r.id&&x.turns.length===T.length),s=fixedScore(T),o=old&&fixedScore(old.turns);
    top.push(h("h2",{},"跟上次比"),h("div",{cls:"card"},[["story","講成完整故事"],["num","有具體數字"],["own","沒有推給別人"]].map(([k,t])=>h("p",{},h("b",{},`${t}：${s[k]} / ${s.n} 題`),o?`　上次 ${o[k]} 題`:"")),h("p",{cls:"mute"},o?"題目相同，所以能比較。依用字判斷，差一題不一定代表進步或退步。":"這是第一次。過一週再做一次，就能看出變化。")));}
  if(busy.has(id))top.push(h("div",{cls:"card"},h("b",{},"正在分析面試資料"),h("ol",{cls:"ana"},["整理逐字稿","逐題對照職務標準","檢查前後說法","產出評估報告"].map(t=>h("li",{},t))),h("p",{cls:"mute"},"大約需要一到兩分鐘，可以先離開這一頁。")));
  if(a){top.push(h("div",{cls:"card"},h("p",{},String(a.summary)),Object.entries(T.some(t=>t.rt)?{}:a.scores||{}).map(([k,v])=>{v=Math.max(0,Math.min(5,+v||0));const b=h("b",{});b.style.width=v*20+"%";return h("div",{cls:"bar"},k,h("i",{},b),v+" 分");})),
     h("h2",{},"先改這幾點"),h("ol",{},list(a.fixes).map(t=>h("li",{},t))),h("h2",{},"做得好的地方"),h("ul",{},list(a.strengths).map(t=>h("li",{},t))),sc&&sc.kind==="old"&&aiReady()&&btn("用新標準重新評分",()=>{const L=store.get("log",[]),x=L.find(y=>y.id===id);x.turns.forEach(t=>{delete t.rt;delete t.sc;});delete x.clash;store.set("log",L);review(id);},"btn sub"),h("p",{cls:"mute"},"講評由 AI 依文字寫的，看不到表情，也聽不出語氣。"));if(a.culture)who.unshift(h("h2",{},"和這位主管合不合拍"),h("p",{},String(a.culture)));
     if(list(a.items).length)each.push(h("h2",{},"逐題講評"),h("div",{cls:"card"},a.items.map(i=>h("div",{cls:"qa"},h("b",{},String(i.q||"")),i.good&&h("p",{},"好："+i.good),i.fix&&h("p",{},"改："+i.fix),i.better&&[h("p",{cls:"who"},"示範回答"),h("pre",{},String(i.better))]))));}
  else if(!busy.has(id)){top.push(aiReady()?btn("請 AI 評分和講評",()=>review(id)):h("div",{cls:"notice"},"到「逐題」對照要點，自己勾選有沒有講到。"));}
  if(Array.isArray(r.holes)&&r.holes.length)top.push(h("h2",{},"被盯上的弱點"),h("ul",{cls:"card"},r.holes.map(x=>h("li",{},x.w+(x.n>1?`（${x.n} 次）`:"")))));
  if(TE.length){const es=sum(TE,"sec"),C=TE.map(t=>engCheck(t.a,t.sit));top.push(h("h2",{},"英文回答"),h("div",{cls:"card"},ENGC.map(([k,nm,d])=>{const c=C.filter(x=>x[k]).length,b=h("b",{});b.style.width=c/TE.length*100+"%";return [h("div",{cls:"bar"},nm,h("i",{},b),`${c}/${TE.length}`),h("p",{cls:"mute"},d)];}),
    es>=5&&h("p",{},`平均每分鐘 ${Math.round(sum(TE,"n")/es*60)} 個英文字。講慢沒關係，中間停頓太久可以說 Let me think for a second。`),sum(TE,"fill")>0&&h("p",{},`um、uh、you know 這類口頭禪約 ${sum(TE,"fill")} 次。`),
    h("p",{cls:"mute"},"依用字粗略判斷，數字標準是本 App 訂的，不是英文檢定分數。發音聽不出來；文法和更自然的說法要接 AI 才會講評。")));}
  {const F=fitOf(r.need,T.map(t=>t.a));if(F.length>1){const no=F.filter(x=>!x[1]).map(x=>x[0]);top.push(h("h2",{},"職缺要的，你講到了嗎"),h("div",{cls:"card"},F.map(([n,ok])=>h("p",{cls:ok?"":"mute"},h("b",{},(ok?"有講到　":"沒講到　")+n))),no.length>0&&h("p",{},`下次先為「${no[0]}」準備一件做過的事。沒做過就說最接近的經驗。`),h("p",{cls:"mute"},"依職缺說明和你的用字比對。題目沒問到的不用硬講，自我介紹和收尾是補上的好時機。")));}}
  if(TZ.length)top.push(h("h2",{},"說話狀況"),h("div",{cls:"card"},h("p",{},secZ>=5?`平均每分鐘 ${Math.round(n/secZ*60)} 字。一般口語大約 180 到 240 字，太快會聽不清楚。`:"這場多為打字，沒有語速資料。"),((G)=>G.length>0&&h("p",{},`題目念完到你開始回答，平均 ${(sum(G,"gap")/G.length).toFixed(1)} 秒，最久 ${Math.max(...G.map(t=>t.gap))} 秒。`+(G.some(t=>t.gap>5)?"超過 5 秒容易讓人覺得你沒準備，先說一句「我想一下最接近的例子」。":"反應時間沒有問題。")+"（5 秒是本 App 訂的）"))(TZ.filter(t=>t.gap>=0&&!t.lim)),h("p",{},`口頭禪（然後、就是、那個、其實等）約 ${fill} 次。`),TZ.some(t=>blames(t.a))&&h("p",{},`有 ${TZ.filter(t=>blames(t.a)).length} 次把原因放在別人或環境，沒有提到自己做了什麼。這是外控的說法，下次先講你能控制的部分，再說明當時為什麼那樣判斷。單純找理由，補不回別人對你能力的評價。這只看用字，不代表你的個性。`)));
  const mine=store.get("stories",{});
  const ty=TZ.map(t=>answerType(t.a)),cnt=Object.keys(ATYPES).map(k=>[k,ty.filter(x=>x.k===k).length]).filter(x=>x[1]);
  if(cnt.length)top.push(h("h2",{},"你的回答方式"),h("div",{cls:"card"},cnt.map(([k,c])=>h("p",{},h("b",{},`${ATYPES[k][0]} ${c} 次`),"　"+ATYPES[k][1])),h("p",{cls:"mute"},"經驗題最好講成完整故事。這是依用字粗略分類，可能分錯。")));
  const qk=t=>{const q=qOf(t);return maxims(t.q,q&&q.k,t.a);},mx=TZ.map(qk);
  const tq=TZ.filter(t=>{const q=qOf(t);return q&&q.c==="team";});
  if(tq.length){const got=new Set(tq.flatMap(t=>teamwork(t.a)));top.push(h("h2",{},"團隊合作講到了哪些"),h("div",{cls:"card"},TEAMW.map(([k,nm,d])=>h("p",{cls:got.has(k)?"":"mute"},h("b",{},(got.has(k)?"有講到　":"沒講到　")+nm),"　"+d)),h("p",{cls:"mute"},"依用字粗略判斷，不需要每項都講。挑兩項真的做過的，講清楚就好。")));}
  if(TZ.length)top.push(h("h2",{},"份量、證據和條理"),h("div",{cls:"card"},MAXIMS.filter(x=>x[0]!=="on").map(([k,n,d])=>{const c=mx.filter(x=>x[k]).length,b=h("b",{});b.style.width=c/TZ.length*100+"%";return [h("div",{cls:"bar"},n,h("i",{},b),`${c}/${TZ.length}`),h("p",{cls:"mute"},d)];}),h("p",{cls:"mute"},"依用字粗略判斷。")));
  {const by={};T.filter(t=>!t.imp).forEach(t=>{(by[t.qi]=by[t.qi]||[]).push(t);});const QS=Object.values(by),st=L=>{const t=L[0],q=qOf(t);if(t.rt)return {v:t.rt.fil?"filler":t.rt.on,miss:t.rt.miss,un:t.rt.un};const P=L.map(x=>x.on?{v:x.on,want:""}:onPoint(q,x.q,x.a)),z=P[0],end=P[P.length-1];return {v:z.v&&z.v!=="yes"&&L.length>1&&(!end.v||end.v==="yes")?"late":z.v,said:z.said,want:z.want};},
     NM={no:"沒答到",off:"可能沒答到",part:"只答到一部分",late:"被追問才答到",filler:"只有口號"},Z=QS.map(L=>[L,st(L)]),bad=Z.filter(x=>NM[x[1].v]),rated=!!ratesOf(r);
   if(QS.length&&!r.std)top.unshift(h("h2",{},"有沒有答到點上"),h("div",{cls:"card"},h("p",{},h("b",{},bad.length?`${QS.length} 題裡有 ${bad.length} 題要注意`:rated?`${QS.length} 題都有答到`:"沒有看出明顯答非所問的題目")),
     bad.map(([L,x])=>h("div",{cls:"qa"},h("p",{},h("b",{cls:"no"},NM[x.v]),"　他問的是：「"+shortQ({q:L[0].q})+"」"),h("p",{cls:"mute"},x.miss?"還沒回答的："+x.miss:x.said?`你講的比較像是「${x.said}」，他想聽的是${x.want}。`:x.want?"他想聽的是"+x.want+"。":""),x.un&&h("p",{cls:"mute"},"這題 AI 幾次評得不一樣，分數比較不確定。"))),
     bad.length>0&&btn("看 48 秒短片：怎麼答到點上",()=>go("vid",r.id),"btn sub"),bad.length>0&&h("p",{},"救法：第一句就用他的題目開頭。例如他問「核銷出錯的經驗」，你就說「我遇過一次核銷出錯，是……」。聽不清楚就先問：「您想了解的是哪一部分？」"),h("p",{cls:"mute"},rated?"由 AI 逐題判斷，可能看錯，請自己再對一次題目。":"沒接 AI 時只看用字，只抓得到很明顯的，沒列出來不代表都答到了。")));}
  // 每題的證據：明確、部分、不足、還沒問到，四種標記
  if(!r.std){const by={};T.forEach(t=>{(by[t.qi]=by[t.qi]||[]).push(t);});const M=sc?sc.M:modelOf(r),past=store.get("log",[]).filter(x=>x.id<r.id),val=L=>L[0].sc?(x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null)(Object.values(L[0].sc.R).map(y=>y.s).filter(y=>y!==null)):null,ai=T.some(t=>t.sc);
   const rows=Object.values(by).map(L=>{const q=qText0(L);if(!SC.scorable(q,M))return null;const E1=SC.EV[SC.evKind(rulerOf(q).k)],v=L[0].sc?L[0].sc.ev:SC.evOff(SC.evKind(rulerOf(q).k),L.map(t=>t.a).join("。")),m=val(L),b=past.map(x=>x.turns.filter(t=>t.q===L[0].q)).find(x=>x.length),old=b?val(b):null;
     return h("div",{cls:"qa"},h("p",{},L[0].sc&&h("b",{},(m===null?"證據不足":m.toFixed(1)+" 分")+"　"),shortQ({q:L[0].q})),h("ul",{cls:"lts"},E1.map((x,i)=>h("li",{cls:v[i]===2?"on":v[i]===1?"half":""},h("span",{"aria-hidden":"true"},v[i]===2?"●":v[i]===1?"◐":"○"),x[1]+"："+(v[i]===0&&L.length<2?"還沒問到":SC.EVS[v[i]].slice(0,2)==="證據"?"不足":SC.EVS[v[i]].slice(0,2))))),m!==null&&old!==null&&h("p",{cls:"mute"},`上次同一題 ${old.toFixed(1)} 分，這次 ${m.toFixed(1)} 分`));}).filter(Boolean);
   if(rows.length)top.splice(Math.min(2,top.length),0,h("h2",{},"每題的證據"),h("div",{cls:"card"},rows,h("p",{cls:"mute"},(ai?"由 AI 判斷，可能看錯。":"沒接 AI 時只看用字，常會看錯。")+"情境題不要求真的做過。")));}
  {const by={};T.filter(t=>t.imp).forEach(t=>{(by[t.qi]=by[t.qi]||[]).push(t);});const L=Object.values(by);if(L.length)top.push(h("h2",{},"不當提問的應對"),h("div",{cls:"card"},h("p",{},`這場有 ${L.length} 題是刻意安排的不合適提問，只練應對，沒有列入任何分數。`),L.map(x=>{const q=IMP.get(x[0].qid),v=q&&IMP.review(q,x);return v&&h("div",{cls:"qa"},h("p",{cls:"mute"},v.kind),h("b",{},q.q),h("p",{},"您的回答："+x.map(t=>"「"+t.a+"」").join("")),v.good.map(t=>h("p",{},"做得好："+t)),v.next.map(t=>h("p",{},"下次可以："+t)),h("p",{},h("b",{},"參考說法："),"「"+v.say+"」"),v.law&&h("p",{cls:"mute"},v.law+"。"));}),h("p",{cls:"mute"},"真的遇到時，可以婉拒、反問用途，或記下時間和內容，向當地勞工局申訴。這裡是一般資訊，不是法律意見。")));}
  if(sc&&sc.kind==="new"){const L=[];sc.Q.forEach(x=>{if(!x.sc)return;for(const c in x.sc.R){const y=x.sc.R[c];if(y.cf==="low")L.push(`${SC.COMP[c].n}：AI 幾次評得不一樣（${shortQ({q:x.T[0].q})}）`);}if(x.T.some(t=>t.h))L.push(`給過提示才回答：${shortQ({q:x.T[0].q})}`);if(x.sc.viol)L.push(`做法可能違反規定：${shortQ({q:x.T[0].q})}`);});sc.req.filter(x=>x.s===null).forEach(x=>L.push(`${SC.COMP[x.c].n}：還沒有足夠證據，請再問一題`));(r.clash||[]).forEach(x=>L.push(`前後說法：「${x.a}」和「${x.b}」`));if(L.length)top.push(h("h2",{},"需要真人確認"),h("ul",{cls:"card"},[...new Set(L)].map(t=>h("li",{},t))));
   const miss={};sc.Q.forEach(x=>{if(x.sc)BRAIN.gaps(x.sc.ev).forEach(k=>miss[k]=(miss[k]||0)+1);});const G=Object.keys(miss).sort((a,b)=>miss[b]-miss[a]).slice(0,3);if(G.length)top.push(h("h2",{},"具體改善建議"),h("ol",{cls:"card adv"},G.map(k=>h("li",{},BRAIN.TIP[k],h("span",{cls:"mute"},`　這場有 ${miss[k]} 題缺這一項`)))));}
  if((r.br&&r.br.log||[]).length)top.push(h("h2",{},"問題深度的變化"),h("div",{cls:"card"},r.br.log.map(x=>h("p",{},`第 ${x.qi+1} 題之後，由${["","基礎","中階","進階"][x.from]}調整為${["","基礎","中階","進階"][x.to]}：${x.why}。`)),h("p",{cls:"mute"},"深度只影響後面問什麼，不影響評分標準。")));
  if((r.notes||[]).length)each.push(h("h2",{},"各階段回饋"),h("div",{cls:"card"},r.notes.map(n=>h("div",{cls:"qa"},h("b",{},FLOW.NAME[n.st]),[["您說：",n.quote&&"「"+n.quote+"」"],["做得好：",n.good],["還可以說清楚：",n.open],["工作上要注意：",n.work],["下次可以：",n.next]].map(([a,b])=>b&&h("p",{},a+b))))));
  if(r.ind&&r.ind.rude||(r.members||[]).some(m=>m.ind&&m.ind.rude))who.unshift(h("h2",{},"這是高壓面試的設定"),h("div",{cls:"card"},h("p",{},h("b",{},(r.members||[]).filter(m=>m.ind&&m.ind.rude).map(m=>m.name).join("、")||"這位面試官"),"設定成說話很不客氣，不是你特別差。"),h("p",{},"應對：不頂嘴、也不道歉個沒完。停一秒，說「您說得對，我剛才沒有回答到重點」，馬上用一句話回到題目。"),h("p",{cls:"mute"},"這是練習用的角色。真的工作場合裡，對人這樣說話並不恰當，遇到了可以把它當成你選不選這個單位的參考。")));
  const tc=TACTICS.map(x=>[x,TZ.filter(t=>tactics(t.a).includes(x.id)).length]).filter(x=>x[1]);
  if(tc.length)top.push(h("h2",{},"你怎麼表現自己"),h("div",{cls:"card"},tc.map(([x,c])=>h("p",{},h("b",{},`${x.name} ${c} 次`),"　"+x.tip)),h("p",{cls:"mute"},"依用字粗略判斷。這些方法都可以用，前提是內容屬實。")));
  {const V=voiceState(T);if(V){const row=(n,p,u)=>p&&h("p",{},h("b",{},n+"："),`第一次 ${p[0]}${u}，之後平均 ${p[1]}${u}`);top.push(h("h2",{},"從說話方式看你的狀態"),h("div",{cls:"card"},h("p",{},V.say),row("語速",V.cpm," 字／分"),row("開口前",V.gap," 秒"),row("中途停頓",V.ps," 次／分"),row("每百字口頭禪",V.fill," 次"),row("音量起伏",V.vr,""),h("p",{cls:"mute"},"跟你自己的第一次回答比，不跟別人比。只看節奏，沒有保存錄音，也不能判斷你真的緊不緊張。")),h("p",{cls:"mute"},"另外，研究發現人常高估別人看出自己緊張的程度。你覺得很明顯，對方多半沒注意到。"));}}
  if((r.fixes||[]).length)top.push(h("h2",{},"他記錯了你說的話"),h("div",{cls:"card"},r.fixes.map(x=>h("p",{},x.k==="good"?`他以為你做過「${x.w}」，你有禮貌地更正了，很好。`:x.k==="blunt"?`他以為你做過「${x.w}」，你有更正。加一句「不好意思，可能是我沒說清楚」會更順。`:`他以為你做過「${x.w}」，你沒有更正。之後被查到會變成你說謊，記得當場說明。`)),h("p",{cls:"mute"},"這是故意安排的，不計分。")));
  // 他心裡的尺：每題一張
  {const by={},who1=t=>r.members?r.members.find(m=>t.by===`${m.name}（${m.style}）`)||{}:r.std?{}:{ind:r.ind};T.forEach(t=>{(by[t.qi]=by[t.qi]||[]).push(t);});
   each.push(compDetail(r,sc),h("h2",{},"角色扮演：他的反應"),h("p",{cls:"mute"},"照這位面試官的個性演出來的，會受他的嚴格程度和偏好影響。不是能力分數。"),h("div",{cls:"card"},Object.values(by).map(L=>{const q=qOf(L[0]),m=markQ(L,q,who1(L[0]));return h("div",{cls:"qa"},h("b",{},L[0].q),
     h("p",{},"「"+m.thought+"」"),m.note&&h("p",{},"理由："+m.note),m.why.length>0&&h("p",{cls:"mute"},m.why.join("，")+"。"),m.lack&&h("p",{},"可以補："+m.lack+"。"),
     L.some(t=>humble(t.q,t.a))&&h("p",{},"「太認真、完美主義」聽起來像在誇自己，反而讓人覺得不真誠。"),
     !r.std&&L[0].qi!==undefined&&btn("這題再答一次",()=>startInterview([q||{id:L[0].qid||"",c:"",q:L[0].q,k:[],f:[],...(L[0].lang?{lang:"en"}:{})}],false,false,{pub:L[0].rt?m.pub:0,q:L[0].q}),"btn sub"),
     h("details",{},h("summary",{},"看這題的尺"),h("p",{},"他想看："+m.want+"。"),[1,3,5].map((n,i)=>h("p",{cls:"mute"},n+" 分："+m.a[i]+"。"))));})),
     h("p",{cls:"mute"},"每一級的說明是本 App 依題型訂的，參考定錨評量的做法。"));}
  each.push(h("h2",{},"逐字稿與要點"),h("div",{cls:"card"},T.map(t=>{const q=qOf(t),first=!shown.has(t.q);shown.add(t.q);
    return h("div",{cls:"qa"},h("p",{cls:"who"},t.by),h("pre",{},t.ask),t.pr&&h("p",{cls:"mute"},"為什麼這樣問："+(t.pr.why||"接著您的回答")+(t.imp?"":"")),h("p",{cls:"who"},"你"+(t.lim?`（限時 ${t.lim/60} 分鐘${t.out?"，時間到被停止":""}）`:"")+(t.ed?"（改過聽寫）":"")),FX===t?[fxE=h("textarea",{"aria-label":"更正聽寫",maxlength:"6000",value:t.a}),h("p",{cls:"mute"},"只改聽錯的字，不要補沒說過的內容，分數才準。"),btn("存起來，重新算分",()=>fixText(id,T.indexOf(t),fxE.value),"btn sub"),btn("取消",()=>{FX=null;FXK="";redraw();},"link")]:[h("pre",{},t.a),btn("聽寫錯了，改一下",()=>{FX=t;FXK=id+"-"+T.indexOf(t);redraw();},"link")],q&&q.pv&&first&&h("p",{cls:"mute"},q.n),t.lim&&t.out&&h("p",{},"時間到還沒講完。先講結論和一件最相關的事，其他放後面。"),t.lang?h("p",{cls:"mute"},(c=>{const m=ENGC.filter(x=>!c[x[0]]).map(x=>x[1]);return m.length?"還沒做到："+m.join("、"):"四項都有做到";})(engCheck(t.a,t.sit))):h("p",{cls:"mute"},(x=>ATYPES[x.k][0]+(x.miss.length?"，可以補："+x.miss.join("、"):""))(answerType(t.a))),(z=>z&&h("p",{},"可以改用你的故事：「"+z.name+"」，"+mine[z.id].a.trim()))(answeredWell(t.a,tl(t))?null:storyFor(q,mine)),first&&q&&(q.k||[]).length?h("details",{},h("summary",{},"這一題的要點"+(q.sm?"和說法":"")),q.zh&&h("p",{},q.zh),q.sm&&h("p",{},"可以這樣說："+q.sm),q.k.map(k=>h("label",{cls:"switch"},k,h("input",{type:"checkbox"})))):null);})));
  if(r.minds&&!r.std&&T.length){const mv=Object.entries(r.minds).filter(([,M])=>M.log&&M.log.length);if(mv.length)who.push(h("h2",{},"當時沒有告訴你的事"),h("details",{cls:"box"},h("summary",{},"看他們的心情和手上的事"),mv.map(([n,M])=>h("div",{cls:"qa"},h("b",{},n),h("p",{cls:"mute"},"當天："+(DAYS.find(x=>x[0]===M.day)||DAYS[0])[1]+"，"+(LOADS.find(x=>x[0]===M.load)||LOADS[0])[1]+"。"),h("p",{},"心情："+M.log.map(x=>x[1]).join(" → ")),(w=>w&&h("p",{},`轉變最大：第 ${w[0]+1} 題之後${w[4]<0?"變差":"變好"}${w[3]?"，因為你"+STYLENAME[w[3]]:""}。`))(M.log.map((x,i)=>[...x,i?x[1]-M.log[i-1][1]:0]).sort((a,b)=>Math.abs(b[4])-Math.abs(a[4])).filter(x=>Math.abs(x[4])>=6)[0]))),h("p",{cls:"mute"},"0 到 100，開場隨機，之後隨你的回答變動。真的面試官不會告訴你，你也只能從問話方式感覺。")));}
  if(!who.length)who.push(h("p",{cls:"mute"},"這場沒有設定面試官的特性。"));
  out.push({top,each,who}[repTab],btn("再練一場",()=>go("home")),btn("分享逐字稿",()=>{const t=mask(T.map(x=>`${x.by}：${x.ask}\n我：${x.a}`).join("\n\n")+(a?"\n\n講評："+a.summary:""));N?N.share(t):toast("這個瀏覽器無法使用這個功能");},"btn sub"),
    btn("刪除這筆紀錄",()=>{if(confirm("確定刪除這筆紀錄？")){store.set("log",store.get("log",[]).filter(x=>x.id!==id));go("log");}},"btn warn"));
  return out;}
window.onPause=()=>{if(CAM.on()){CAM.off();if(IV)CAM.show(IV.me);}document.querySelectorAll("video").forEach(x=>x.pause());stopSpeak();if(IV&&IV.state==="rec"){const v=IV;ivState("think");endRec(v).then(()=>{if(IV===v)ivState("ready");});}};
render();setTimeout(refreshQuota,0);

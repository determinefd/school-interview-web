"use strict";
const $=id=>document.getElementById(id), app=$("app"), nav=$("nav");
const N=window.Native||null;           // Android 原生橋接
// ── 儲存（只在手機本機）
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v);}catch(e){return d;}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){toast("儲存空間不足，這筆沒有存到");return false;}}};
const DEF={date:"",minePct:100,eng:"rand",odd:"some",introT:"rand",prepT:"",reflect:true,role:"admin",school:"大學",level:2,persona:"rand",count:9,follow:2,cats:[],target:"",unit:"",lead:"",pd:"",trait:"",cult:"",grip:true,weak:[],jobUrl:"",azRes:"",azDep:"",azRegion:"",azHd:false,voice:"free",title:"",thesis:"",years:"",mbti:"",psize:0,burst:true,profile:"",job:"",provider:"gemini",models:{},speed:1,subtitle:true,cap:120};
let S=Object.assign({},DEF,store.get("settings",{}));
// 1.5 起預設隨機面試官。舊設定只改這一次，之後照使用者選的
if(!S.v15){S.v15=1;if(S.persona!=="panel")S.persona="rand";store.set("settings",S);}
const save=()=>store.set("settings",S);
const BIG=BANK.concat(BANK2_Q,buildTopicQs(),BANK3_Q,ENG_Q,buildEnglishQs(buildTopicQs()));
const allQ=()=>BIG.concat(extraQs(S),store.get("mine",[]));
const playQ=()=>allQ().filter(x=>!x.lang);   // 英文題只由「英文」選項放進場次
const QMAP=new Map(BIG.concat(FIXED).map(x=>[x.id,x]));
const qOf=t=>QMAP.get(t.qid)||allQ().find(x=>x.id===t.qid||x.q===t.q)||null;
if(!S.v110){S.v110=1;if(S.eng==="")S.eng="rand";store.set("settings",S);}   // 1.10 起英文預設隨機，之後照使用者選的
if(!S.v119){S.v119=1;S.count={3:5,5:9,8:12}[S.count]||9;store.set("settings",S);}   // 1.19 起題數變多，舊設定往上調一級，只調一次
if(!S.v120){S.v120=1;if(S.voice!=="yating")S.voice="free";store.set("settings",S);}   // 1.20 起預設依序用免費語音，沒填金鑰就和以前一樣用內建
// 只給自動測試用：指定面試官。畫面上沒有任何地方可以打開
let FORCED=false;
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
const ttsMode=()=>["yating","phone"].includes(S.voice)?S.voice:"free",ttsHas=k=>!!(N&&N.speakCloud&&N.hasKey(k)),azReg=()=>S.azRegion.trim().toLowerCase();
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
    let r="ok";for(const x of k==="yt"?ytSplit(safe):[safe]){const job=ttsJob(k,x,p);r=await cloudSay(k,job);if(tok!==sayTok)return;
      if(r!=="ok"&&k==="az"&&!ttsHdBad&&job.segs.some(g=>g.v===AZ_HD)&&["model","bad","key"].includes(r.kind)){ttsHdBad=true;r=await cloudSay(k,ttsJob(k,x,p));if(tok!==sayTok)return;}
      if(r!=="ok")break;}
    if(r==="ok"){ttsFree(k);return;}
    slow=slow||r.kind==="slow";ttsBlock(k,r);
    if(!ttsSaid[k+r.kind]){ttsSaid[k+r.kind]=1;const nx=plan.slice(i+1).find(x=>!(slow&&/^gem/.test(x))&&!(r.kind==="key"&&/^gem/.test(k)&&/^gem/.test(x)));toast(`${TTS_NAME[k]}${TTS_WHY[r.kind]||TTS_WHY.bad}，改用${nx?TTS_NAME[nx]:"內建語音"}`);}}
  await localSay(text,p,tok);}
// 內建語音：中英夾雜時分段，中文用中文的聲音、英文用英文的聲音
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
  const gem=h("div",{cls:"card"},h("b",{},"第一順位：Gemini 免費層"),h("p",{},G?ttsState(["gem0","gem1"]):"還沒設定金鑰"),G&&h("p",{cls:"mute"},`今天從這裡送出 ${useOf("gemUse",gemDay())} 次`),keyBtns("gemtts","Gemini 語音"),
    G&&[h("p",{},"試聽（每按一次新的聲音，會用掉一次今天的次數）"),tryRow(Object.values(GEM_VOICE).map(v=>[v[0],`${v[0]} ${v[1]}，${v[2]}`]),v=>tryVoice({k:"gem",voice:v}))],
    h("details",{},h("summary",{},"怎麼申請、次數、隱私"),h("p",{},"到 aistudio.google.com 用 Google 帳號建立 API 金鑰。請用沒有開啟付款的專案；開了付款就會收費。可以和上面接 AI 的 Gemini 金鑰相同，但要在這裡再填一次。"),h("p",{},"免費次數很少。多位使用者回報每個模型一天約 10 次，Google 沒有在文件公布，請以 AI Studio 顯示的為準。所以只有正式口試才用 Gemini，朗讀題目和念結果用下一個語音。台灣時間下午三、四點重新計算。"),
      h("p",{},h("b",{},"免費層的內容會被 Google 用來改進產品，可能有真人看到。"),"委員說的話裡可能提到你的回答。姓名、電話和信箱會先遮掉再送出，但不保證全部認得出來。不想讓 Google 使用，就不要填這把金鑰。")));
  const az=h("div",{cls:"card"},h("b",{},"第二順位：Azure 免費方案 F0"),h("p",{},!A?"還沒設定金鑰":!reg?"還沒填地區":ttsState(["az"])),A&&h("p",{cls:"mute"},`這個月從這裡送出約 ${useOf("azUse",azMon()).toLocaleString("en-US")} 個計費字元，免費方案一個月 500,000`),
    h("label",{cls:"f",for:"f-azRegion"},"語音資源的地區"),h("input",{id:"f-azRegion",type:"text",placeholder:"例：eastasia",maxlength:"30",value:S.azRegion,autocapitalize:"off",on:{input:e=>{S.azRegion=e.target.value;save();},change:()=>redraw()}}),h("p",{},""),keyBtns("azspeech","Azure 語音"),
    A&&reg&&[h("p",{},"試聽台灣口音的聲音"),tryRow(AZ_VOICES.map(v=>[v[0],`${v[2]} ${v[1]}`]),v=>tryVoice({k:"az",region:azReg(),segs:[{v,t:TRYTEXT,p:0,r:0}]})),h("label",{cls:"switch"},"曉臻改用 HD 版",h("input",{type:"checkbox",checked:!!S.azHd,on:{change:e=>{S.azHd=e.target.checked;ttsHdBad=false;save();}}})),h("p",{cls:"mute"},"HD 不確定包含在免費方案，也不是每個地區都有。先按試聽，不行會自動用一般版。")],
    h("details",{},h("summary",{},"怎麼申請、費用、隱私"),h("p",{},"在 Azure 入口網站建立「語音」資源，定價層一定要選 Free F0。選到 S0 會收費。地區和金鑰在資源的「金鑰和端點」頁。"),h("p",{},"同一分鐘最多 20 次，太頻繁時會先換下一個語音。中文一個字算 2 個字元。"),h("p",{},"委員說的話會傳到微軟轉成語音，姓名、電話和信箱會先遮掉。")));
  const ph=h("div",{cls:"card"},h("b",{},"最後：瀏覽器內建語音"),h("p",{cls:"mute"},"不用金鑰、不限次數。前面都不能用時，自動用這個把口試做完。"),tryRow(Array.from({length:Math.max(1,Math.min(6,n))},(_,i)=>[i,"內建 "+(i+1)]),i=>tryVoice({k:"phone",who:i})));
  const yt=()=>{const u=useOf("ytUse",new Date().toDateString());return h("div",{cls:"card"},h("b",{},"雅婷（台灣口音，用完要自己付費）"),h("p",{},Y?ttsState(["yt"]):"還沒設定金鑰"),keyBtns("yating","雅婷"),
    Y&&[h("p",{},"試聽"),tryRow([["zh_en_female_1","女聲 1"],["zh_en_female_2","女聲 2"],["zh_en_male_1","男聲 1"],["zh_en_male_2","男聲 2"]],m=>tryVoice({k:"yt",text:TRYTEXT,model:m,speed:1,pitch:1,energy:1}))],h("p",{},`今天送出 ${u} 個計費字元，最多約 NT$${ytCost(u)}。`),
    h("p",{cls:"mute"},"到 developer.yating.tw 註冊就能拿到金鑰，官網寫新會員送等值 NT$1,000 的點數，用完要自己付費。中文一個字算 2 個字元，實際扣多少以雅婷的後台為準。"),h("p",{cls:"mute"},"委員說的話會傳給雅婷智慧，姓名、電話和信箱會先遮掉。它沒有情緒選項，App 用語速、音調和力度表現心情。不能用時，會依下面的順序換。"));};
  return [h("h2",{},"面試官的聲音"),chips([["free","免費語音，自動切換"],["yating","雅婷"],["phone","只用內建"]],ttsMode(),v=>{store.set("ttsBlk",{});ttsSaid={};setv("voice",v);}),
    h("p",{},"下一場會先用：",h("b",{},now?TTS_NAME[now]:"內建語音")),ttsMode()==="yating"&&yt(),ttsMode()!=="phone"&&[gem,az],ph];}
function stopSpeak(){speakId++;sayTok++;if(N)N.stopSpeak();const f=speakDone;speakDone=null;if(f)f();}
// ── 導覽
const fill=(e,kids)=>{e.textContent="";e.append(...kids);};
let view="home",arg=null;const VIDTEXT=["他問你核銷出錯的經驗，你說你大學辦過活動。", "講得很順，可是沒有答到。", "先抓題目裡的字：一次、核銷、出錯。", "他要聽的，是一件真的發生過的事。", "救法很簡單。", "第一句，就用他的題目開頭：我遇過一次核銷出錯，是收據抬頭打錯。", "接著說三件事：發生什麼，你做了什麼，最後怎麼樣。", "沒聽清楚，不要硬答。", "先問：您想了解的是哪一部分？", "被當場吐槽，也別慌。", "停一秒，說：您說得對，我剛才沒有回答到重點。", "然後馬上回到題目。", "先答題目，再講故事。", "現在，去練一題。"];
const backTo={vid:"home",refs:"set",care:"home",q:"bank",add:"bank",rep:"log",setup:"home",prep:"home",single:"bank",reflect:"log",talk:"home",backup:"set"};
const TABS=[["home","練習"],["bank","題庫"],["log","紀錄"],["set","設定"]];
let repTab="top";
function go(v,a=null){if(v==="home"||v==="set")setTimeout(refreshQuota,0);stopSpeak();document.querySelectorAll("video").forEach(x=>x.pause());if(TK&&TK.on)tkEnd(true);if(v==="rep")repTab="top";view=v;arg=a;render();scrollTo(0,0);}
function render(){
  const full=view==="iv";nav.hidden=full;app.className=full?"full":"";
  fill(nav,TABS.map(([v,t])=>btn(t,()=>go(v),"",{"aria-current":(v===view||backTo[view]===v)?"page":null})));
  fill(app,[VIEWS[view]()].flat(9).filter(Boolean));}
const chips=(opts,val,fn,multi)=>h("div",{cls:"chips"},opts.map(([v,t])=>btn(t,()=>fn(v),"chip",{"aria-pressed":String(multi?val.includes(v):val===v)})));
const setv=(k,v)=>{S[k]=v;save();const y=scrollY;render();scrollTo(0,y);};
const field=(label,k,ph,rows)=>[h("label",{cls:"f",for:"f-"+k},label),h("textarea",{id:"f-"+k,placeholder:ph,maxlength:"6000",value:S[k],on:{input:e=>{S[k]=e.target.value;save();}}})];
const line=(label,k,ph,max=40)=>[h("label",{cls:"f",for:"f-"+k},label),h("input",{id:"f-"+k,type:"text",placeholder:ph,maxlength:String(max),value:S[k],on:{input:e=>{S[k]=e.target.value;save();}}})];
const card=x=>x&&h("div",{cls:"notice"},h("p",{},x.desc),h("p",{},"應對："+x.tip),x.src&&h("p",{cls:"mute"},"出處："+x.src));
let SND=0;   // SND：1 剛試聽完、2 沒有聲音
const SNDHELP=["把媒體音量調大。邊放聲音邊按音量鍵，鈴聲音量不算。","關掉靜音模式，拔掉或關掉藍牙耳機再試。","Android：系統設定搜尋「文字轉語音」，選 Google 語音服務，安裝中文（台灣）。","iPhone：設定、輔助使用、朗讀內容、聲音，下載中文（台灣）。","不要在 LINE、Facebook 裡面開網頁，請改用 Chrome 或 Safari 打開。"];
async function soundTest(){SND=0;const v=N&&N.volume?N.volume():-1;if(v===0)toast("手機的媒體音量是 0，請先調大");await speak("你好，我是今天的面試官。聽得到我的聲音嗎？",persona("warm"));if(view==="home"){SND=1;redraw();}}
const redraw=()=>{const y=scrollY;render();scrollTo(0,y);};
const VIEWS={
 home(){
  const due=dueNow(store.get("due",[]),Date.now());
  return [
  h("h1",{},"校務口試室"),h("p",{cls:"mute"},S.target.trim()?`準備應徵：${S.target.trim()} ${S.unit.trim()}`:"學校專案助理與行政助理的口試練習"),
  S.plan&&h("div",{cls:"notice"},h("b",{},"你的計畫"),h("p",{},S.plan),btn("不用提醒了",()=>{S.plan="";save();redraw();},"link")),
  due.length>0&&h("div",{cls:"card"},h("b",{},`今天有 ${due.length} 題該複習`),h("p",{cls:"mute"},"上次沒答好的題目，隔幾天再答一次，比同一天一直重看記得久。"),btn(`複習 ${Math.min(5,due.length)} 題`,()=>startInterview(due.slice(0,5).map(x=>x.q),false,true),"btn sub")),
  h("div",{cls:"row"},btn("試聽聲音",soundTest,"btn sub"),btn(resumeBusy||(S.profile.trim()?"更換履歷":"上傳履歷"),importResume,"btn sub",{disabled:!!resumeBusy})),
  S.profile.trim()?h("p",{cls:"mute"},"已有履歷內容，",btn("查看或刪除",()=>go("setup"),"link")):h("p",{cls:"mute"},"可用 Word、PDF、照片或純文字。只放自己的，別人的個資會先遮掉。"),
  SND&&h("div",{cls:"card"},h("b",{},SND===1?"有聽到面試官說話嗎？":"沒有聲音時，照順序試"),SND===1?h("div",{cls:"row"},btn("有",()=>{SND=0;redraw();},"btn sub"),btn("沒有",()=>{SND=2;redraw();},"btn sub")):[h("ol",{},SNDHELP.map(t=>h("li",{},t))),btn("再試一次",soundTest,"btn sub"),btn("關閉",()=>{SND=0;redraw();},"link")]),
  (d=>d&&h("div",{cls:"card"},h("b",{},d.t),h("p",{},d.s),d.go==="add"?btn("記下被問到的題目",()=>go("add"),"btn sub"):d.go?btn("打開面試準備",()=>go("prep"),"btn sub"):null,d.d<0&&btn("換下一間，清除日期",()=>{S.date="";save();redraw();},"link")))(dayPlan(S.date,Date.now())),
  (r=>r&&r.turns&&r.turns.length&&h("div",{cls:"card"},h("b",{},"上次口試沒有做完"),h("p",{},`已回答 ${r.turns.length} 次，內容還在。`),btn("看結果",()=>{const L=store.get("log",[]);L.unshift(r);store.set("log",L.slice(0,40));store.set("draft",null);go("rep",r.id);},"btn sub"),btn("不用了",()=>{store.set("draft",null);redraw();},"link")))(store.get("draft",null)),
  h("div",{cls:"notice"},h("b",{},"今天會有三到五位委員"),h("p",{},"人數、職位、個性、壓力和當天的狀況全部隨機，跟真的面試一樣不能挑。結束後才公布。"),h("p",{},"聽不懂可以請他再說一次，也可以反問他問題。"),h("p",{},"有些委員很不客氣，答非所問會被當場吐槽。他說的是你的回答，不是你這個人。不舒服隨時可以按結束。")),
  h("h2",{},"題數"),chips([[5,"5 題，短"],[9,"9 題，一般"],[12,"12 題，完整"]],S.count,v=>setv("count",v)),h("p",{cls:"mute"},"追問另外算，每題最多兩次。每場一定有難題，哪一題結束後才知道。時間不夠可以隨時結束，已經答的照樣算分。"),
  h("h2",{},"應徵職務"),chips([["admin","行政助理"],["project","專案助理"]],S.role,v=>setv("role",v)),
  h("h2",{},"英文"),chips([["rand","隨機"],["","不考"],["few","偶爾問 1 題"],["mix","突然問 1 到 2 題"],["half","一半英文"],["all","全英文"]],S.eng,v=>setv("eng",v)),
  S.eng&&h("p",{cls:"mute"},(S.eng==="rand"?"多半不考，有時突然問一兩題，偶爾整場都是英文。":S.eng==="few"?"大約三場會有一場，突然問一題英文。":S.eng==="mix"||S.eng==="half"?"中文面試到一半，會突然請你用英文回答。":"面試官全程說英文，看不懂可以按「看中文意思」。")+"用簡單的短句就好。"+(aiReady()?"":"沒有接 AI 時，只檢查長度、例子和連接詞，不會改文法。")),
  h("p",{},""),btn("更多設定：職缺、履歷、論文、題目類別",()=>go("setup"),"btn sub"),btn(`面試準備：我的故事（${STORIES.filter(x=>storyDone(store.get("stories",{})[x.id])).length} / 5）與檢查表`,()=>go("prep"),"btn sub"),btn("固定題檢測：同樣 5 題，看有沒有進步",()=>startInterview(null,true),"btn sub"),btn("教學短片：答到點上（48 秒）",()=>go("vid"),"btn sub"),btn("口語練習：同一段話講三遍",()=>{TK=null;go("talk");},"btn sub"),
  mineOut()?swapCard():S.provider==="mine"&&hasKey()?[quotaBar(),QT&&mineLeft()<per()*1.2&&h("p",{cls:"mute"},"剩下的額度可能不夠練完一場。用完會自動改用內建追問，不會中斷。")]:null,
  !aiReady()&&!mineOut()&&h("div",{cls:"notice"},h("p",{},"目前沒有接 AI，面試官照固定規則追問，一樣可以練。接上後會聽懂內容並講評。"),btn("設定 AI",()=>go("set"),"link")),
  h("div",{cls:"startbar"},h("p",{cls:"mute"},`${S.role==="project"?"專案助理":"行政助理"}，${S.count} 題，委員隨機${S.eng==="all"?"，全英文":S.eng?"，可能問英文":""}`),btn("開始口試",()=>startInterview()))];},
 vid(){const v=h("video",{src:"onpoint.mp4",poster:"onpoint.jpg",controls:"",playsinline:"",preload:"metadata","aria-label":"教學短片：答到點上，內容和下面的文字相同"}),bad=h("p",{cls:"no",hidden:true},"這個裝置播不出影片，請看下面的文字，內容一樣。");v.addEventListener("error",()=>{bad.hidden=false;});
  return [h("h1",{},"答到點上"),h("p",{cls:"mute"},"48 秒，有聲音也有字幕。"),h("div",{cls:"vid"},v),bad,h("details",{},h("summary",{},"看文字版"),VIDTEXT.map(t=>h("p",{},t))),h("p",{},""),btn("開始口試",()=>startInterview()),btn("先練說故事：我的故事",()=>go("prep"),"btn sub"),h("p",{cls:"mute"},"影片用開源工具 explainer-video（MIT）製作，配音是開源語音模型 Kokoro（Apache 2.0）合成的，不是真人。")];},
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
  h("h2",{},"學校類型"),chips(["大學","高中職","國中","國小"].map(x=>[x,x]),S.school,v=>setv("school",v)),
  h("h2",{},"你的工作年資"),chips([["none","沒有工作經驗"],["lt1","不到 1 年"],["y3","1 到 3 年"],["y5","3 年以上"]],S.years,v=>setv("years",S.years===v?"":v)),
  h("h2",{},"自我介紹限時"),chips([["rand","隨機 1、3、5 分鐘"],[60,"1 分鐘"],[180,"3 分鐘"],[300,"5 分鐘"],["","不限時"]],S.introT,v=>setv("introT",v)),h("p",{cls:"mute"},"按下「開始回答」就倒數，時間到自動停止。只有自我介紹會限時。五分鐘不用講滿，重點說完就可以停。"),
  h("h2",{},"回答前先準備"),chips([["","不要，直接回答"],[60,"每題給 60 秒"]],S.prepT,v=>setv("prepT",v)),h("p",{cls:"mute"},"剛開始練時可以先想再說，想好了隨時能開始。真的口試多半不會給你時間，熟了就關掉。"),
  h("h2",{},"突發怪題"),chips([["","不要"],["some","偶爾出現"],["often","每場都有"]],S.odd,v=>setv("odd",v)),h("p",{cls:"mute"},"像是「你家有幾個兄弟姊妹」「會不會抽菸」「你是哪一種廚房用具」。私人問題可以練習婉拒。"),
  h("label",{cls:"switch"},"看結果前，先自己檢討一分鐘",h("input",{type:"checkbox",checked:S.reflect,on:{change:e=>{S.reflect=e.target.checked;save();}}})),
  h("h2",{},"題目類別"),h("p",{cls:"mute"},"都不選就是綜合出題。「不當提問」和「收尾」只有選了才會出現，「怪題與私人問題」由上面的突發怪題控制。"),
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
  btn("開始口試",()=>startInterview())];},
 bank(){const f=arg||{};const mark=store.get("mark",{});
  const list=allQ().filter(x=>(!f.c||x.c===f.c)&&(!f.s||(x.q+(x.zh||"")+(x.k||[]).join("")).toLowerCase().includes(f.s.toLowerCase()))&&(!f.m||mark[x.id]===f.m)&&(!f.t||(f.t==="real"?x.src==="real":f.t==="core"?!x.fm:x.fm===f.t)));
  const lim=f.n||40;
  const box=h("div",{},list.slice(0,lim).map(x=>h("button",{type:"button",cls:"item",on:{click:()=>go("q",x.id)}},x.q,h("span",{cls:"mute"},(x.zh?x.zh+" · ":"")+CATS[x.c]+(mark[x.id]==="ok"?" · 已熟":mark[x.id]==="weak"?" · 待加強":"")))));
  if(list.length>lim)box.append(btn(`再顯示 40 題，還有 ${list.length-lim} 題`,()=>{const y=scrollY;arg={...f,n:lim+40};render();scrollTo(0,y);},"btn sub"));
  if(!list.length)box.append(h("p",{cls:"mute"},"沒有符合的題目，換個條件試試。"));
  const inp=h("input",{type:"text",placeholder:"搜尋題目或要點","aria-label":"搜尋題目",value:f.s||"",on:{change:e=>go("bank",{...f,s:e.target.value.trim()})}});
  return [h("div",{cls:"top"},h("h1",{},"題庫"),btn("新增題目",()=>go("add"),"link")),h("p",{cls:"mute"},`共 ${allQ().length} 題，目前顯示 ${list.length} 題`),inp,
   h("label",{cls:"f",for:"cat"},"類別"),h("select",{id:"cat",on:{change:e=>go("bank",{...f,c:e.target.value})}},h("option",{value:""},"全部類別"),Object.entries(CATS).map(([v,t])=>{const o=h("option",{value:v},t);if(f.c===v)o.selected=true;return o;})),
   h("label",{cls:"f",for:"fm"},"問法"),h("select",{id:"fm",on:{change:e=>go("bank",{...f,n:0,t:e.target.value})}},[["","全部問法"],["real","網友實戰題"],["core","一般提問"]].concat(Object.entries(FORMS).map(([v,x])=>[v,x.n])).map(([v,t])=>{const o=h("option",{value:v},t);if((f.t||"")===v)o.selected=true;return o;})),
   h("p",{},""),chips([["","全部"],["weak","待加強"],["ok","已熟"]],f.m||"",v=>go("bank",{...f,m:v})),box];},
 q(){const x=allQ().find(y=>y.id===arg);if(!x)return h("p",{},"找不到這一題。");const mark=store.get("mark",{});
  const setM=v=>{mark[x.id]=mark[x.id]===v?"":v;store.set("mark",mark);render();};
  return [h("div",{cls:"top"},h("span",{cls:"mute"},CATS[x.c]+(x.fm?"，"+FORMS[x.fm].n:x.src?"，網友實戰題":"")),btn("回題庫",()=>go("bank",{c:x.c}),"link")),h("h1",{},x.q),x.zh&&h("p",{cls:"mute"},x.zh),x.zh&&glossFor(x.zh).length>0&&h("p",{cls:"mute"},"用語："+glossFor(x.zh).map(g=>g[0]+" "+g[1]).join("；")),
   btn("練這一題",()=>startInterview([x])),x.tp&&btn("同一情境，換五種問法連續練",()=>startInterview(shuffle(BIG.filter(y=>y.tp===x.tp)).slice(0,5)),"btn sub"),btn("朗讀題目",()=>speak(x.q,persona("warm")),"btn sub"),
   aimOf(x)&&h("p",{},h("b",{},"可能在考："),aimOf(x)),h("h2",{},"答題要點"),(x.k||[]).length?h("ul",{cls:"card",style:null},x.k.map(t=>h("li",{},t))):h("p",{cls:"mute"},"沒有填寫要點。"),
   (x.f||[]).length?[h("h2",{},"可能的追問"),h("ul",{},x.f.map(t=>h("li",{},t)))]:null,
   x.sm&&[h("h2",{},"可以這樣說"),h("div",{cls:"card"},h("p",{},x.sm),h("p",{cls:"mute"},"方括號換成你自己的真實內容，不要整段背。"),btn("聽這一段",()=>speak(x.sm,persona("warm")),"btn sub"))],
   x.n&&h("div",{cls:"notice"},x.n),
   h("h2",{},"熟練度"),chips([["weak","待加強"],["ok","已熟"]],mark[x.id],setM),
   x.id[0]==="m"&&[h("p",{},""),btn("刪除這一題",()=>{if(confirm("確定刪除這一題？刪除後無法復原。")){store.set("mine",store.get("mine",[]).filter(y=>y.id!==x.id));go("bank");}},"btn warn")]];},
 add(){const q=h("textarea",{id:"aq",maxlength:"300",placeholder:"例：你如何處理學生申訴？"}),k=h("textarea",{id:"ak",placeholder:"一行寫一個要點"}),f=h("textarea",{id:"af",placeholder:"一行寫一個追問，可以留空"}),
  c=h("select",{id:"ac"},Object.entries(CATS).map(([v,t])=>h("option",{value:v},t)));const L=e=>e.value.split("\n").map(t=>t.trim()).filter(Boolean).slice(0,12);
  return [h("h1",{},"新增題目"),h("label",{cls:"f",for:"aq"},"題目"),q,h("label",{cls:"f",for:"ac"},"類別"),c,h("label",{cls:"f",for:"ak"},"答題要點"),k,h("label",{cls:"f",for:"af"},"可能的追問"),f,h("p",{},""),
   btn("儲存題目",()=>{if(!q.value.trim())return toast("請先填寫題目");const m=store.get("mine",[]);m.push({id:"m"+Date.now(),...(lineLang(q.value)?{lang:"en"}:{}),c:lineLang(q.value)?"eng":c.value,r:"both",d:2,q:q.value.trim(),k:L(k),f:L(f)});if(store.set("mine",m)){toast("已新增");go("bank",{c:c.value});}}),btn("取消",()=>go("bank"),"btn sub")];},
 log(){const L=store.get("log",[]);return [h("h1",{},"練習紀錄"),!L.length&&h("p",{cls:"mute"},"還沒有紀錄。完成一場口試後會存在這裡。"),
  (z=>z.length>1&&h("div",{cls:"card"},h("b",{},"最近的分數"),h("p",{},z.join(" → ")),h("p",{cls:"mute"},"題目和面試官不同，差十分以內不一定代表進步或退步。要比較請用固定題檢測。")))(L.filter(r=>!r.std).slice(0,6).reverse().map(r=>(scoreOf(r)||{total:0}).total)),
  (A=>A.some(x=>x.n)&&h("div",{cls:"card abil"},h("b",{},"能力條"),A.map(x=>{const b=h("b",{});b.style.width=(x.n?x.v:0)+"%";return h("div",{cls:"bar"+(x.sure?"":" un")},x.name,h("i",{},b),h("span",{},x.sure?GRADE(x.hard?x.v/25+1:Math.min(3,x.v/25+1))+(x.d>0?" ↑":x.d<0?" ↓":""):x.n?"未定":"—"),h("p",{cls:"mute"},x.sure?`累積 ${x.n} 題，難題 ${x.hard} 題`+(x.hard?"":"，沒答過難題先不給優")+(x.d>0?"，比前面幾場好":x.d<0?"，比前面幾場低":""):x.n?`只有 ${x.n} 題，還不確定`:"還沒遇到這類題目"));}),h("p",{cls:"mute"},"看最近 20 場，越近的越重要，沒接 AI 的題目只算一半。至少 4 題、2 場才給等級。只和自己比，不能代表你的真實能力，也不能預測錄取。")))(abilStats(L,qOf)),
  (K=>K.length>0&&h("div",{cls:"card"},h("b",{},"你各種題型的表現"),K.map(x=>{const b=h("b",{});b.style.width=x.avg*20+"%";return h("div",{cls:"bar"},x.name,h("i",{},b),`${x.avg} 分`);}),K[0].avg<4&&btn(`專練最弱的「${K[0].name}」`,()=>{const q=pickKind(allQ(),K[0].k,5,S);q.length?startInterview(q):toast("這類題目不夠");},"btn sub"),h("p",{cls:"mute"},"滿分 5 分，最近 20 場的平均，至少兩題才列。題數少時只供參考。")))(kindStats(L,qOf)),
  L.map(r=>h("button",{type:"button",cls:"item",on:{click:()=>go("rep",r.id)}},`${r.std?"固定題檢測":persona(r.persona).name} · ${r.role==="project"?"專案助理":"行政助理"}`,h("span",{cls:"mute"},new Date(r.id).toLocaleString("zh-TW",{dateStyle:"medium",timeStyle:"short"})+`，回答 ${r.turns.length} 次`+(f=>f?`，${f.total} 分`:"")(scoreOf(r))+(r.ai?"，已講評":"")+(r.pre&&r.post&&r.pre.anx&&r.post.anx?`，緊張 ${r.pre.anx}→${r.post.anx}`:"")+(r.pre&&r.post&&r.pre.conf&&r.post.conf?`，信心 ${r.pre.conf}→${r.post.conf}`:"")))),
  L.length>0&&btn("清除全部紀錄",()=>{if(confirm("確定清除全部練習紀錄和複習清單？清除後無法復原。")){store.set("log",[]);store.set("due",[]);store.set("draft",null);render();}},"btn warn")];},
 rep(){return reportView(arg);},reflect(){return reflectView(arg);},talk(){return talkView();},backup(){return backupView();},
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
     "公正分數只看文字，看不到表情、聽不出語氣。錄取結果是模擬這位面試官的個性，真的錄取還要看名額和其他人。",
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
   h("p",{cls:"mute"},"遊戲怎麼評分：逐題亮燈和能力條，參考遊戲裡的證據累積做法，Rahimi 與 Shute（2024，Educational Technology Research and Development）。沒有用對戰積分（Elo），因為至少要一百人作答才估得準題目難度，Pelánek（2016，Computers & Education）。沒有做排行榜：遊戲化對學習有幫助，但只看嚴謹研究時，對動機的效果不明顯，Sailer 與 Homner（2020，Educational Psychology Review）。要看哪幾盞燈、四種能力怎麼分、等級怎麼切，都是本 App 訂的。"),
   h("p",{cls:"mute"},"練習有沒有用：接受口試教練的人表現較好，Maurer 等（1998、2001，Journal of Applied Psychology）；和虛擬面試官練過的人比只看教材的人好，Langer 等（2016）；模擬練習的統合分析，Chernikova 等（2020，Review of Educational Research）。這些研究用的不是本 App，不能當成本 App 有效的證明，也不能保證錄取。面試官很兇能不能練膽量，目前沒有找到好的證據。"),
   h("p",{cls:"mute"},"面談前印象：Dipboye（1982，Academy of Management Review）。開放傾聽：Detert 與 Burris（2007，Academy of Management Journal）。建言方式：Annual Review of Organizational Psychology and Organizational Behavior（2019）。知識分享與隱藏：Journal of Innovation & Knowledge（2023、2024）。面試焦慮：McCarthy 與 Goffin（2004）、Powell 等（2018）、政大論文。面試信心與回饋：Petruzziello 等（2021）。印象管理：Peck 與 Levashina（2017，讀過全文）、政大論文。其餘多數只讀到摘要。"),
   h("p",{cls:"mute"},"組織文化：競值架構（Cameron 與 Quinn）；人與組織適配：O'Reilly、Chatman 與 Caldwell（1991，Academy of Management Journal）；用文化相似挑人：Rivera（2012，American Sociological Review）；台灣學校：吳勁甫、張德銳（2024，教育行政與評鑑學刊）、教育研究與發展期刊（2025）。"),
   h("p",{cls:"mute"},"台灣情境：人情與面子，黃光國（1987，American Journal of Sociology）；集體與個人取向，Oyserman 等（2002，Psychological Bulletin）；基層公務人員的裁量，Lipsky（1980）；前台與後台，Goffman。2025 年一項 102 國研究指出，「西方個人主義、東方集體主義」是過度簡化，所以兩種取向都可能抽到。行政中立題依公務人員行政中立法第 17 條與銓敘部問答撰寫，是否準用要看進用方式。"),
   h("p",{cls:"mute"},"社會學與政治學怎麼研究錄用：面試官的情緒與評價，Rivera（2015，American Journal of Sociology）；公部門錄用中的政治酬庸與主管偏好熟人，Hassan、Larreguy 與 Russell（2024，American Political Science Review，肯亞地方政府資料）；公共服務動機與錄用決定，Bromberg 與 Charbonneau（2020，Public Personnel Management）。答到重點：Grice 的合作原則；訊號理論：Spence（這兩項依教科書知識）。"),
   h("p",{cls:"mute"},"評分：同一把尺、固定比重計算，參考 Kuncel 等（2013，Journal of Applied Psychology）機械式合併資料比憑印象合併更能預測表現。猜考點：Ingold 等（2015，Journal of Business and Psychology）。先檢討再看結果：Tannenbaum 與 Cerasoli（2013，Human Factors）。口語：de Jong 與 Perfetti（2011，Language Learning）；聲音與評價，DeGroot 與 Motowidlo（1999，Journal of Applied Psychology）；非語言線索統合分析，Martín-Raugh 等（2023，Journal of Organizational Behavior）。比重、60 分及格和加減分是本 App 的設計，沒有做過效度驗證。"),
   h("p",{cls:"mute"},"心裡的尺：依題型寫好每一級的樣子再打分，叫定錨評量。考選部《國家考試口試參考手冊》與結構化口試的做法；經驗題搭配有文字說明的評分表時效度較高，Taylor 與 Small（2002，Journal of Occupational and Organizational Psychology）。這裡每一級的文字是本 App 訂的，不是考選部的評分表。"),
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
  const members=panel?makeMembers({school:S.school,role:S.role,unit:S.unit,size:S.psize,lead:ld,pd,trait:tr}):null;
  // 這場由幾位委員主問，每位連問 2 到 4 題
  let nMem=members?members.length:0,sizes=turnSizes(single?single.length:S.count,nMem);const askers=members?pickAskers(members,sizes.length):null;
  // 履歷、職稱、論文這些個人資料一律優先
  let qs=(std?FIXED:single?single.map((x,i)=>({...x,own:members?i%members.length:0})):(S.cats.length?x=>x:x=>withClose(x,playQ()))(buildSet(playQ(),{role:S.role,cats:S.cats,count:S.count,pid,lead:use("lead",okLead,ld),pd:use("pd",PD[S.pd],pd),trait:use("trait",trait(S.trait),tr),bias:ind?use("bias",false,ind.bias):"",cult:use("cult",cult(S.cult),cu),school:S.school,unit:S.unit,years:S.years,members:members?askers.map(i=>members[i]):null,kw:topicKw(S.title,S.unit,S.job)}).map(x=>members?{...x,own:askers[x.own]}:x))).map(x=>withSchool(x,S));
  const eng=!std&&!single?S.eng:"";
  const EO={role:S.role,years:S.years};
  if(!std&&!single&&!S.cats.length&&eng!=="all"&&qs.length>=3&&S.odd&&(S.odd==="often"||Math.random()<.4))qs=oddOne(qs,playQ().filter(x=>!x.ex||!S.years||x.ex===(S.years==="none"?"n":"e")),S.odd==="often"&&qs.length>=8?2:1);
  if(!std&&!single&&eng!=="all")qs=addHard(qs,playQ(),hardNeed(qs.length),{role:S.role,school:S.school,years:S.years,cats:S.cats});
  if(eng==="all")qs=buildEnglish(allQ(),S.count,S.school,EO).map((x,i)=>({...x,own:members?i%members.length:0}));else if(eng&&(eng!=="few"||Math.random()<.35))qs=mixEnglish(qs,allQ(),S.school,eng==="few"?1:eng==="half"?Math.max(1,Math.floor(qs.length/2)):0,EO);
  if(members){if(qs.length!==sizes.reduce((a,b)=>a+b,0))sizes=turnSizes(qs.length,nMem);qs=takeTurns(qs,members,askers,sizes);}
  if(!std&&S.introT)qs=qs.map((x,i)=>i===0&&(x.id==="en1"||x.q.includes("介紹你自己"))?{...x,lim:S.introT==="rand"?pick([60,180,300]):S.introT}:x);
  const en=qs.length>0&&qs.every(x=>x.lang);
  if(!qs.length)return toast("這個職務和類別沒有題目，請換一個類別");
  const p=std?{...persona("warm"),name:"固定題檢測",seal:"定",open:"每題只問一次，不追問。請直接回答。",ack:["好，下一題。"]}:{...withInd(persona(pid),ind),...(blind?{name:"面試官",seal:"？",real:persona(pid).name}:{})};
  if(S.burst&&!single&&!std&&qs.length>=3){const first=1+Math.floor(Math.random()*(qs.length-1));
    qs.forEach((q,i)=>{if(q.lang||q.fm==="role"||i===0||q.c==="close")return;if(i===first||Math.random()<.12){const b=makeBurst(q,Math.random()<.3?4:3);q.burst=b.list;q.full=b.text;}});}
  IV={en,minds:{},mem:[],asides:0,again:again||null,std:!!std,rev:!!rev,follow:std?0:S.follow,pre:{},members,mb:std?"":S.mbti==="rand"?randType():S.mbti,holes:S.weak.map(w=>({w,n:1})),cfg:{title:S.title.trim(),thesis:S.thesis.trim(),years:S.years,target:S.target.trim(),unit:S.unit.trim(),lead:ld,pd,trait:tr,cult:cu,grip:S.grip&&!std,role:S.role,school:S.school,level:S.level,profile:redact(S.profile),job:mask(S.job)},p,qs,qi:0,fu:0,turn:0,turns:[],used:[],useAI:aiReady(),state:"idle",text:"",t0:0,sec:0,alive:true,
    seal:h("div",{cls:"seal big","aria-hidden":"true"},p.seal),name:h("p",{cls:"mute"},p.name),say:h("div",{cls:"say","aria-live":"polite"}),
    clock:h("div",{cls:"clock"}),mic:null,ans:h("textarea",{placeholder:"按麥克風開始說，也可以直接打字","aria-label":"你的回答",maxlength:"6000",on:{input:()=>{const v=IV;if(v&&v.lim&&v.state==="ready"&&!v.t0){v.t0=Date.now();tickOn(v);}}}}),prog:h("span",{cls:"mute"}),send:null};
  IV.mic=btn("開始回答",toggleMic,"mic");IV.send=btn("送出回答",()=>submit());
  IV.el=[h("div",{cls:"top"},IV.prog,btn("結束口試",leaveInterview,"link")),h("div",{cls:"stage"},IV.seal,IV.name,members&&h("div",{cls:"panel"},IV.seats=members.map(m=>h("span",{},m.name)))),IV.say,IV.zh=h("p",{cls:"mute",hidden:true}),IV.zhb=btn("看中文意思",()=>{const v=IV;v.zh.hidden=!v.zh.hidden;v.zhb.textContent=v.zh.hidden?"看中文意思":"收起中文";},"link",{hidden:true}),h("div",{cls:"stage"},IV.mic,IV.clock),h("p",{id:"qi",cls:"mute"},S.provider==="mine"&&hasKey()?quotaLine():""),IV.resb=btn("一時想不到",()=>{const v=IV;v.res.textContent="可以先說："+RESCUE.map(x=>"「"+x[v.lang?1:0]+"」").join("　");v.res.hidden=!v.res.hidden;},"link"),IV.res=h("p",{cls:"mute",hidden:true}),IV.ans,h("p",{},""),h("div",{cls:"row"},btn("重聽問題",()=>{if(IV.state==="ready"){interviewer(IV.last,IV.sp);}},"btn sub"),IV.send)];
  (members||[p]).forEach(x=>{IV.minds[x.name]=newMind(x);});go("iv");
  if(members&&en)return ask(`Hello, there are ${members.length} of us today. Let's begin.\n${qs[0].q}`,members[qs[0].own]);
  if(en)return ask(enSay(p)[0]+"\n"+qs[0].q,p);
  if(members)return ask(`你好，今天由我們 ${members.length} 位一起面談，我是${members[0].name}。\n${qText(qs[0])}`,members[qs[0].own]);
  ask(p.open+"\n"+qText(qs[0]),p);
}
const MIN={60:["一分鐘","one minute"],180:["三分鐘","three minutes"],300:["五分鐘","five minutes"]};
const qText=q=>q.lang?(IV&&IV.en?"":EN_CUE+"\n")+q.q+(q.lim?` You have ${MIN[q.lim][1]}.`:""):q.lim?q.q.replace(/請用[一二兩三五]分鐘/,"請")+`給你${MIN[q.lim][0]}，時間到就停。`:q.full||q.q;
function ivState(st){const v=IV;v.state=st;v.seal.classList.toggle("talk",st==="talk");
  v.mic.disabled=st==="think";v.mic.classList.toggle("on",st==="rec");v.mic.textContent=st==="rec"?"說完了":st==="think"?"思考中":st==="talk"?"直接回答":"開始回答";
  v.send.disabled=!(st==="ready"||st==="rec");v.prog.textContent=(v.final?"最後追問":`第 ${v.qi+1} / ${v.qs.length} 題`)+(v.fu?`，追問 ${v.fu}`:"");}
async function ask(text,sp){const v=IV;v.last=text;v.root=text;v.clarN=0;v.sp=sp;
  const q=v.qs[v.qi];v.lang=lineLang(text.split("\n").pop());v.zh.hidden=true;v.lim=(q&&q.lim&&v.fu===0&&!v.final)?q.lim:0;v.spoke=false;v.out=false;v.zh.textContent=q&&q.zh?q.zh+(glossFor(q.zh).length?"\n用語："+glossFor(q.zh).map(g=>g[0]+" "+g[1]).join("；"):""):"";v.zhb.textContent="看中文意思";v.zhb.hidden=!(v.lang&&q&&q.zh&&v.fu===0&&!v.final);
  v.ans.placeholder=v.lang?"按麥克風用英文回答，也可以直接打字":"按麥克風開始說，也可以直接打字";v.ans.value="";v.pauses=0;v.gap=-1;v.res.hidden=true;v.sec=0;v.cutDone=false;v.clock.textContent=v.lim?`限時 ${v.lim/60} 分鐘，按下就開始倒數${v.lim>180?"。不用講滿":""}`:"";v.clock.classList.remove("over");v.asideN=0;await interviewer(text,sp);if(IV===v&&v.jump){v.jump=false;if(v.state==="ready"&&N)rec();}else if(IV===v&&v.alive&&v.state==="ready"&&S.prepT&&!v.lim&&!v.fu&&!v.final)prepOn(v,+S.prepT);}
// 準備時間：倒數時想重點，隨時可以開始；這段不算進「多久才開口」
function prepOn(v,n){const end=Date.now()+n*1000,q=v.qi;clearInterval(v.tick);v.tick=setInterval(()=>{if(IV!==v||v.state!=="ready"||v.qi!==q)return clearInterval(v.tick);v.rd=Date.now();const l=Math.ceil((end-Date.now())/1000);
    if(l<=0){clearInterval(v.tick);v.clock.textContent="準備時間到，請開始回答";return;}v.clock.textContent=`準備時間剩 ${l} 秒，想好了就可以開始`;},250);}
async function interviewer(text,sp,voice){const v=IV;ivState("talk");v.seal.textContent=sp.seal;v.name.textContent=sp.name;if(v.seats)v.seats.forEach((e,i)=>e.classList.toggle("on",v.members[i]===sp));
  v.say.textContent=S.subtitle||!N?text:"（請仔細聽）";
  const M=v.minds[sp.name],P=M&&!v.std?pressure(M,sp,lvOf(v,sp)):{rate:1,pause:0};
  // 停頓時畫面會寫出他在做什麼，免得以為當機
  if((P.pause||P.brk)&&v.turns.length){const keep=v.say.textContent;v.say.textContent=P.brk?pick(BREAKS):pick(PAUSES);await new Promise(f=>setTimeout(f,P.pause||1100));if(IV!==v||!v.alive)return;v.say.textContent=keep;}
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
  if(!quit)v.turns.push({qi:v.qi,qid:q.id,q:q.q,ask:said,by:v.sp.key?`${v.sp.name}（${v.sp.style}）`:v.sp.name,a,...(v.lim?{lim:v.lim,out:v.out?1:0}:{}),...(v.spoke&&v.gap>=0?{gap:v.gap}:{}),...(v.spoke&&v.sec>=4?{ps:+(v.pauses/v.sec*60).toFixed(1),vr:N&&N.voiceVar?N.voiceVar():0}:{}),...stats(a,v.spoke?Math.round(v.sec):0,v.lang?qLang(q)||"en":"")});v.used.push(said);
  store.set("draft",makeRec(v));   // 來電或 App 被關掉時，已回答的還救得回來
  const grip=v.cfg.grip&&v.sp.id!=="warm";if(grip&&!quit&&!v.useAI)addHole(v.holes,HOLES[weakness(a,v.sp.ind?v.sp.ind.d.strict:3,v.lang?qLang(q)||"en":"")]);
  // 每一位委員都聽到了，各自打分、各自改變心情；問話的人感受最深
  const st=v.lang?styleEn(a):styleOf(a,v.turns.length?v.turns[v.turns.length-1]:{});
  if(!quit&&!v.std){(v.members||[sp0]).forEach(m=>{const M=v.minds[m.name];if(M)feel(M,m,markQ([v.turns[v.turns.length-1]],q,m).his,st,v.qi,m===sp0?1:.55);});
    if(st)v.turns[v.turns.length-1].st=st;wordsOf(a).forEach(w=>{if(!v.mem.some(m=>m.w===w))v.mem.push({w,qi:v.qi,by:v.members?sp0.name:""});});}
  if(v.final)return closing(v,v.en?"Okay, thank you.":"好，我知道了。",v.sp);
  // 弱點還沒補上時多追一次。每題最多追兩次，和 Brosy 等（2020）的做法一樣
  const M0=v.minds[sp0.name],P0=M0&&!v.std?pressure(M0,sp0,lvOf(v,sp0)):{extra:0},left=quit?0:isAsk?Math.max(0,3-v.fu):(v.follow>0?clamp(v.follow+(grip&&v.holes.some(x=>x.n>=2)?1:0)+depthPlus(v.sp.ind)+P0.extra,1,2):0)-v.fu,nextQ=v.qs[v.qi+1];v.turn++;
  // 評選小組：多半由原本的委員追問，偶爾別的委員插話
  const others=v.members?v.members.filter(m=>m!==v.sp):[];const sp=others.length&&!quit&&!isAsk&&Math.random()<.3?pick(others):v.sp,mb=sp.mb||v.mb;let r=null;
  if(quit)r={follow:false,say:skip?pick(["沒關係，這個先放著，我們往下。","好，這題先到這裡，換下一個。"]):v.lang?pick(enSay(sp)[1]):pick(["好，謝謝你。","好，了解。"])};
  if(!r&&v.useAI&&!v.std){try{
      const msgs=[];v.turns.slice(-6).forEach(t=>msgs.push({role:"assistant",content:t.ask},{role:"user",content:t.a}));
      msgs.unshift({role:"user",content:"（口試開始）"});
      const t=await ai(turnPrompt(sp.ld?{...v.cfg,lead:sp.ld,pd:sp.pd,trait:sp.tr}:v.cfg,sp,q,left,nextQ,v.holes,mb,v.minds[sp.name]?mindAI(v.minds[sp.name],v.mem,sp,lvOf(v,sp)):""),msgs,2048);r=parseTurn(t,left);if(r){const t=v.turns[v.turns.length-1];if(r.mark){t.mk=r.mark;t.nt=r.note;}if(r.on)t.on=r.on;if(r.on==="no"&&left>0&&!r.follow&&!q.lang&&!q.pv&&!isAsk){const s=fresh((isRude(sp)?ROAST.off:OFFSAY).map(x=>x.replace("{q}",shortQ(q))),v.used);if(s){v.used.push(s);r={...r,follow:true,say:s};}}}if(r&&grip)addHole(v.holes,r.weak);if(!r)toast("AI 回覆格式不完整，這次改用內建追問");
    }catch(e){toast(e.message+"。這次改用內建追問");}
    if(IV!==v)return;}
  const M1=v.minds[sp.name],tn=M1?tone(M1,sp):"mid";
  // 反問：先回答他，再看他還有沒有問題；其他委員可能有不同看法
  if(!r&&X&&X.k==="topic"){const A=v.lang?{say:enAnswer(X)}:answerAsk(X,q,sp,v.used,{members:v.members,need:needOf(v.cfg.job)});
    if(isAsk){const more=left>0?(v.lang?"Anything else?":fresh(MOREASK,v.used)||"還有嗎？"):"";v.used.push(more);
      if(A.second){await interviewer(A.say,sp);if(IV!==v)return;r={follow:left>0,say:A.second.say+(left>0?more:""),by:A.second.by};}else r={follow:left>0,say:A.say+(left>0?more:"")};}
    else{await interviewer(A.say,sp);if(IV!==v)return;if(A.second){await interviewer(A.second.say,A.second.by);if(IV!==v)return;}}}
  // 沒答到點上、只有口號，當場點出來；不客氣的委員會洗臉
  if(!r&&!v.std&&!isAsk&&!q.lang){const m=markQ([v.turns[v.turns.length-1]],q,sp),s=chide(q,a,sp,v.used,{left,his:m?m.his:3});if(s){v.used.push(s);r={follow:left>0,say:s};}}
  if(!r&&!v.std&&q.lang&&left>0&&isRude(sp)&&EN_ROAST[st]){const s=fresh(EN_ROAST[st],v.used);if(s){v.used.push(s);r={follow:true,say:s};}}
  // 他心裡已經給滿分，而且追問過了，就不再糾纏
  if(!r&&v.fu>0&&!v.std){const m=markQ([v.turns[v.turns.length-1]],q,sp);if(m&&m.his===5)r={follow:false,say:pick(q.lang?enSay(sp)[1]:sp.ack)};}
  if(!r&&q.lang&&left>0&&st&&!v.std&&Math.random()<.6){const f=enReact(st,tn,v.used);if(f){v.used.push(f);r={follow:true,say:f};}}
  if(!r&&q.lang){const f=left>0?enFollow(q,a,sp,v.used):"";r=f?{follow:true,say:f}:{follow:false,say:pick(enSay(sp)[1])};if(f)v.used.push(f);}
  // 偶爾記錯你說過的話，一場最多一次
  if(!r&&!v.std&&!v.misDone&&v.qi>0&&v.turns.length>=3&&v.mem.length&&!v.lang&&Math.random()<.05){const x=misremember(v.mem,v.used);if(x){v.misDone=true;v.mis=x.w;v.backTo=said;return ask0(v,x.say,sp);}}
  if(!r&&left>0&&!v.std&&!(v.fu===0&&q.burst)&&Math.random()<.72){const f=mindFollow(q,a,sp,v.used,{tone:tn,style:st,mem:v.mem,qi:v.qi,panel:!!v.members});if(f){v.used.push(f);r={follow:true,say:f};}}
  if(!r&&left<=0&&!v.std)r={follow:false,say:ackOf(a,sp,v.used,{tone:tn})};
  if(!r){const f=left>0?offlineFollow(q,a,sp,v.used,lvOf(v,sp),lead(sp.ld||v.cfg.lead),grip?v.holes:null,{mb,pd:sp.pd||v.cfg.pd,tr:sp.tr||v.cfg.trait,cult:v.cfg.cult,burst:v.fu===0?q.burst:null}):"";r=f?{follow:true,say:f}:{follow:false,say:pick(sp.ack)};if(r.follow)v.used.push(f);}
  if(r.follow){v.fu++;return ask(r.say,r.by||sp);}
  if(r.by){await interviewer(r.say,r.by);if(IV!==v)return;r.say="";}
  v.qi++;v.fu=0;
  if(nextQ){const text=qText(nextQ),np=v.members?v.members[nextQ.own]:sp,was=v.members?v.members[v.qs[v.qi-1].own]:sp;
    // 換人問：前一位交棒，或下一位自己接話
    if(np!==was){const E1=!!v.en,hand=Math.random()<.65,h0=(fresh(E1?EN_HAND:HAND,v.used)||(E1?EN_HAND:HAND)[0]),t0=pick(E1?EN_TAKE:TAKE);if(hand&&!E1)v.used.push(h0);
      if(r.say&&(sp!==was||!hand)){await interviewer(r.say,sp);if(IV!==v)return;r.say="";}
      if(hand){await interviewer((r.say?r.say+"\n":"")+h0.replace("{n}",np.name),was);if(IV!==v)return;return ask(text,np);}
      return ask(t0+"\n"+text,np);}
    if(np===sp)return ask((r.say?r.say+"\n":"")+text,sp);
    if(r.say)await interviewer(r.say,sp);if(IV!==v)return;return ask(text,np);}
  v.qi--;const top=grip&&topHole(v.holes);
  if(top&&v.qs.length>1){v.final=true;v.fu=0;return ask(r.say+"\n"+(v.en?EN_LAST:LAST.replace("{w}",top.w)),sp);}
  return closing(v,r.say,sp);}
// 溫和的人壓力低一級，專挑弱點和勸退的人高一點
const lvOf=(v,sp)=>clamp(v.cfg.level+(sp.id==="warm"?-1:(sp.id==="pick"||sp.id==="push")&&v.cfg.level<3&&v.minds[sp.name]&&v.minds[sp.name].m<40?1:0),1,3);
// 插話：不算一次回答，念完回到原本的題目。think 時不重念題目，讓你安靜想
async function aside(v,say,q0,quiet){v.ans.value="";v.sec=0;v.res.hidden=true;v.pauses=0;v.last=q0;const t=q0.split("\n").pop();await interviewer(say+"\n"+t,v.sp,quiet?say:say+"\n"+t);}
async function ask0(v,say,sp){v.ans.value="";v.sec=0;v.res.hidden=true;v.sp=sp;v.last=v.backTo;await interviewer(say,sp);}
async function careStop(v){v.alive=false;clearInterval(v.tick);stopSpeak();if(N)N.stopListen();onSpeech=null;IV=null;store.set("draft",null);go("care");}
async function closing(v,say,sp){const end="\n"+(v.en?EN_END:"今天的口試到這裡。");ivState("talk");v.zhb.hidden=v.zh.hidden=true;v.say.textContent=say+end;await speak(say+end,sp);if(IV===v)finish();}
const makeRec=v=>({seed:Math.random(),eng:v.en?"all":v.turns.some(t=>t.lang)?"mix":"",members:v.members?v.members.map(m=>({id:m.id,seed:Math.random(),name:m.name,style:m.style,mb:m.mb,ld:m.ld,pd:m.pd,tr:m.tr,ind:m.ind})):null,id:Date.now(),persona:v.p.id,role:v.cfg.role,level:v.cfg.level,minds:v.minds,fixes:v.fixes||[],asked:v.asides,cuts:v.cuts||0,turns:v.turns,title:v.cfg.title,years:v.cfg.years,profile:v.cfg.profile,lead:v.cfg.lead,pd:v.cfg.pd,trait:v.cfg.trait,cult:v.cfg.cult,ind:v.p.ind||null,pre:v.pre,stories:redact(storyText(store.get("stories",{}))),...(v.again?{again:v.again}:{}),need:needOf(v.cfg.job),...(v.std?{std:1}:{}),holes:v.holes.filter(x=>x.n>1||v.turns.length<4).slice(0,6)});
function finish(){const v=IV;v.alive=false;clearInterval(v.tick);if(N)N.stopListen();onSpeech=null;IV=null;
  if(!v.turns.length){store.set("draft",null);return go("home");}
  const rec=makeRec(v);store.set("draft",null);
  // 沒接 AI 時，把重複出現的弱點留到下一場；有 AI 則由講評決定
  if(v.cfg.grip&&!v.useAI){S.weak=v.holes.filter(x=>x.n>=2).sort((a,b)=>b.n-a.n).slice(0,3).map(x=>x.w);save();}
  if(v.std){rec.std=1;rec.holes=[];v.turns.forEach(t=>addHole(rec.holes,HOLES[weakness(t.a)]));}
  // 固定題不進複習清單，免得檢測題被練熟
  if(!v.std&&!v.again){const seen=new Set(),it=[];v.turns.forEach(t=>{if(seen.has(t.qi))return;seen.add(t.qi);const q=v.qs[t.qi];if(q&&q.c!=="close")it.push({q,a:t.a});});store.set("due",nextDue(store.get("due",[]),it,Date.now()));}
  const L=store.get("log",[]);L.unshift(rec);store.set("log",L.slice(0,40));if(S.reflect&&!v.std&&!v.rev&&!v.again&&rec.turns.length>=2){RF=null;go("reflect",rec.id);}else go("rep",rec.id);if(v.useAI)review(rec.id);}
function leaveInterview(){const v=IV;if(!v)return go("home");if(!confirm(v.turns.length?"結束這場口試並查看結果？":"離開這場口試？"))return;finish();}

// ── 公正分數與錄取結果
// 每一題都有評到才用；少一題就退回原本的算法
function ratesOf(r){const by={};r.turns.forEach(t=>{if(!by[t.qi])by[t.qi]=t;});const L=Object.values(by).map(t=>t.rt);return L.length&&L.every(Boolean)?L:null;}
function scoreOf(r){const f=fairScore(r.turns,qOf);if(!f)return null;const R0=ratesOf(r);if(R0)return {...f,...rateTotal(R0),off:f.total,offQ:rateTotal(R0).off,ai:true,rated:true};const x=r.ai&&ai100(r.ai.scores);return x===null||x===undefined||x===false?{...f,ai:false}:{...f,total:x,off:f.total,ai:true};}
function decide(r,total){if(r.std)return null;const one=m=>verdict(total,r.turns,{id:m.id,ind:m.ind,seed:m.seed,mind:r.minds&&r.minds[m.name]});
  if(r.members&&r.members.length){if(!r.members[0].id)return null;const L=discuss(r.members.map(m=>({name:m.name,style:m.style,...one(m)}))),yes=L.filter(x=>x.ok).length,ok=yes*2===L.length?L[0].ok:yes*2>L.length;return {ok,list:L,yes};}
  const v=one({id:r.persona,ind:r.ind,seed:r.seed,mind:r.minds&&Object.values(r.minds)[0]});return {ok:v.ok,list:[{name:persona(r.persona).name,...v}],yes:v.ok?1:0};}
function scoreCard(r){const f=scoreOf(r);if(!f)return null;const d=decide(r,f.total),pass=f.total>=60;
  const bar=(n,v,m)=>{const b=h("b",{});b.style.width=v/m*100+"%";return h("div",{cls:"bar"},n,h("i",{},b),`${v}/${m}`);};
  return h("div",{cls:"card"},h("div",{cls:"score"},h("b",{cls:pass?"":"no"},String(f.total)),h("span",{},h("b",{},pass?"及格":"不及格"),h("span",{cls:"mute"},f.ai?"公正分數，滿分 100，60 分及格":"公正分數（沒接 AI 的粗估，不要當真），60 分及格"))),
    f.offQ>0&&h("p",{},h("b",{},`${f.n} 題裡有 ${f.offQ} 題沒答到點上。`),f.cap?"超過三分之一沒答到，最高只能拿 59 分。":"沒答到的題目最多 1 分，講得再順也一樣。"),
    d&&h("p",{cls:"verdict"},h("b",{cls:d.ok?"":"no"},d.ok?"這場會錄取你":"這場不會錄取你"),d.list.length>1?`　${d.list.length} 位委員，${d.yes} 位同意`:`　${d.list[0].name}給 ${d.list[0].total} 分`),
    d&&d.list.map(x=>h("div",{cls:"qa"},d.list.length>1&&h("b",{},`${x.name}（${x.style}）：${x.total} 分，${x.ok?"錄取":"不錄取"}`),h("p",{},"「"+x.say+"」"),x.why.length>0&&h("p",{cls:"mute"},x.why.map(w=>`${w[1]} ${w[0]>0?"+":""}${w[0]}`).join("、")+(x.add===w15(x)?"":"（最多加減 15 分）")+(x.total0!==undefined&&x.total0!==x.total?`；討論後 ${x.total0} → ${x.total}${x.moved?"，改變了決定":""}`:"")))),
    h("details",{},h("summary",{},"分數怎麼算的"),f.dims.map(([n,v,m])=>bar(n,v,m)),
      f.rated&&h("p",{},`上面的 ${f.total} 分是逐題評的：先看有沒有答到點上，再對照每種題型的文字標準給 1 到 5 分，每分換算 20 分後平均。沒答到最多 1 分，只答到一部分最多 3 分，被追問才答到最多 4 分，只有口號最多 2 分，找不到你的原句當證據最多 3 分。這五條是離線用字判斷，合計 ${f.off} 分。`),
      f.ai&&!f.rated&&h("p",{},`上面的 ${f.total} 分，是用 AI 評的五項分數，由程式照固定比重換算。這五條是離線用字判斷，合計 ${f.off} 分，可以互相對照。`),
      h("p",{cls:"mute"},"公正分數：每個人、每位面試官都用同一把尺。錄取結果：從公正分數出發，再依這位面試官抽到的嚴格程度、看重的項目和偏誤加減。所以同一場回答，換一位可能結果不同。"),
      h("p",{cls:"mute"},(f.ai?"":"沒有接 AI 時只看用字，不懂內容對錯，誤差可能有十幾分。")+"真的錄取還要看名額和其他應徵者，這個分數不能預測結果。"),h("p",{cls:"mute"},"這套分數還沒有和真人面試官的評分比對過，只適合拿來看自己有沒有進步。")));}
const w15=x=>x.why.reduce((a,w)=>a+w[0],0);
// ── 看結果前先自己檢討
let RF=null;
function reflectView(id){const L=store.get("log",[]),r=L.find(x=>x.id===id);if(!r)return h("p",{},"找不到這筆紀錄。");
  if(!RF||RF.id!==id){const seen=new Set(),Q=[];r.turns.forEach(t=>{if(seen.has(t.qi))return;seen.add(t.qi);const q=qOf(t),z=q&&q.c!=="close"&&aimQuiz(q);if(z)Q.push({q:t.q,zh:q.zh,...z,pick:""});});RF={id,Q:shuffle(Q).slice(0,3),self:0,a:"",b:"",c:""};}
  const done=skip=>{const L=store.get("log",[]),x=L.find(y=>y.id===id);if(x&&!skip){x.rf={hit:RF.Q.filter(q=>q.pick===q.a).length,n:RF.Q.filter(q=>q.pick).length,self:RF.self,a:RF.a.trim().slice(0,300),b:RF.b.trim().slice(0,300),c:RF.c.trim().slice(0,300)};store.set("log",L);if(RF.c.trim()){S.plan="上次決定要改："+RF.c.trim().slice(0,100);save();}}RF=null;go("rep",id);};
  const ta=(k,l,ph)=>[h("label",{cls:"f",for:"rf-"+k},l),h("input",{id:"rf-"+k,type:"text",maxlength:"300",placeholder:ph,value:RF[k],on:{input:e=>{RF[k]=e.target.value;}}})];
  return [h("h1",{},"先自己想一分鐘"),h("p",{cls:"mute"},"先檢討再看分數，比直接看答案學得多。不想填可以跳過。"),
    RF.Q.length>0&&h("h2",{},"他問這題，可能在考什麼？"),RF.Q.map(q=>h("div",{cls:"card"},h("p",{},h("b",{},q.q)),q.zh&&h("p",{cls:"mute"},q.zh),chips(q.opts.map(o=>[o,o]),q.pick,v=>{if(!q.pick){q.pick=v;redraw();}}),q.pick&&h("p",{},q.pick===q.a?"對，多半在看這一點。":"比較可能是："+q.a+"。"))),
    h("h2",{},"你給自己幾分？"),chips([40,50,60,70,80,90].map(x=>[x,String(x)]),RF.self,v=>{RF.self=v;redraw();}),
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
// 逐題評分。每題評兩次（標準正著列、倒著列），不一樣就評第三次取中間。私人雲端另外把隨機程度設成 0；其他家的新模型多半不接受這個設定，所以不送
async function rateAll(id){const r=store.get("log",[]).find(x=>x.id===id);if(!r)return;const by={},out={};r.turns.forEach(t=>{(by[t.qi]=by[t.qi]||[]).push(t);});const want=2;
  for(const k in by){const T=by[k],q=qOf(T[0])||{q:T[0].q,k:[]},said=T.map(t=>t.a).join("\n"),body=T.map(t=>`面試官：${t.ask}\n應徵者：${t.a}`).join("\n\n"),L=[];let bad=0;
    while(L.length<want&&bad<2){const x=parseRate(await ai(rateSys({...q,q:T[0].q},L.length),[{role:"user",content:"逐字稿：\n"+body}],2048,true),mask(said));if(x)L.push(x);else bad++;}
    if(L.length===2&&L[0].m!==L[1].m){const x=parseRate(await ai(rateSys({...q,q:T[0].q},L.length),[{role:"user",content:"逐字稿：\n"+body}],2048,true),mask(said));if(x)L.push(x);}
    if(!L.length)return;const ms=L.map(x=>x.m),m=midRate(L);out[k]={...m,ms,...(Math.max(...ms)-Math.min(...ms)>1?{un:1}:{})};}
  const A=store.get("log",[]),z=A.find(y=>y.id===id);if(!z)return;const seen={};z.turns.forEach(t=>{if(!seen[t.qi]){seen[t.qi]=1;if(out[t.qi])t.rt=out[t.qi];}});store.set("log",A);}
async function review(id){const r=store.get("log",[]).find(x=>x.id===id);if(!r||busy.has(id))return;busy.add(id);if(view==="rep")render();
  try{if(!ratesOf(r))await rateAll(id);}catch(e){}
  try{const body=r.turns.map((t,i)=>`【${i+1}】${t.by}：${t.ask}\n應徵者（${t.sec} 秒）：${t.a}`).join("\n\n");
    const j=parseJSON(await ai(reportPrompt(r),[{role:"user",content:"逐字稿：\n"+body}],8192));if(!j||!j.summary)throw new Error("講評內容不完整，請再試一次");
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
  Object.assign(t,{a,ed:1},stats(a,t.sec,t.lang?(t.sit?"ens":"en"):""));delete t.mk;delete t.nt;delete t.on;r.turns.forEach(x=>{if(x.qi===t.qi)delete x.rt;});
  if(!r.ai){const H=[];r.turns.forEach(x=>addHole(H,HOLES[weakness(x.a,3,x.lang?(x.sit?"ens":"en"):"")]));r.holes=H.filter(x=>x.n>1||r.turns.length<4).slice(0,6);}else r.aiOld=1;
  store.set("log",L);toast("已更正，分數重新算過");redraw();}
function reportView(id){const r=store.get("log",[]).find(x=>x.id===id);if(!r)return h("p",{},"找不到這筆紀錄。");
  const a=r.ai,T=r.turns,TZ=T.filter(t=>!t.lang),TE=T.filter(t=>t.lang),sum=(L,k)=>L.reduce((s,t)=>s+t[k],0),n=sum(TZ,"n"),secZ=sum(TZ,"sec"),sec=sum(T,"sec"),fill=sum(TZ,"fill"),tl=t=>t.lang?(t.sit?"ens":"en"):"",list=x=>Array.isArray(x)?x.map(String):[];
  const shown=new Set();if(FXK){const [a,b]=FXK.split("-");FX=+a===id?T[+b]:null;if(!FX)FXK="";}
  const top=[],each=[],who=[];
  const out=[h("h1",{},"口試結果"),h("p",{cls:"mute"},`${r.std?"固定題檢測":persona(r.persona).name}${r.eng==="all"?"、全英文":r.eng?"、有英文題":""}${lead(r.lead)?"、"+lead(r.lead).name+"型主管":""}，回答 ${T.length} 次，壓力${["","輕","中","強"][r.level]||"中"}`+(sec?`，說話 ${Math.floor(sec/60)} 分 ${sec%60} 秒`:"")+(r.cuts?`，被打斷 ${r.cuts} 次`:""))];
  if(cult(r.cult)){const c=cult(r.cult);who.push(h("h2",{},"這個單位的文化："+c.name),h("div",{cls:"card"},h("p",{},c.desc),h("p",{},"應對："+c.tip),h("p",{},"你可以反問："+c.ask)));}
  if(r.members)who.push(h("h2",{},"今天的委員其實是"),h("div",{cls:"card"},r.members.map(m=>h("div",{cls:"qa"},h("b",{},`${m.name}：${m.style}`),h("p",{cls:"mute"},[m.mb,lead(m.ld).name+"型領導",PD[m.pd]&&PD[m.pd].name,trait(m.tr)&&trait(m.tr).name].filter(Boolean).join("、")+"。"),[lead(m.ld),PD[m.pd],trait(m.tr)].filter(Boolean).map(x=>h("p",{cls:"mute"},x.name+"："+x.tip)),m.ind&&h("details",{},h("summary",{},"看他抽到的參數"),indCard(m.ind,TZ.filter(t=>t.by===`${m.name}（${m.style}）`).map(t=>t.a)))))));
  else{const L=[lead(r.lead),PD[r.pd],trait(r.trait)].filter(Boolean);if(L.length)who.push(h("h2",{},"這位面試官其實是"),h("div",{cls:"card"},L.map(x=>h("div",{cls:"qa"},h("b",{},x.name),h("p",{cls:"mute"},x.desc),h("p",{},"應對："+x.tip)))));}
  if(r.ind)who.push(h("h2",{},"他今天抽到的參數"),h("div",{cls:"card"},indCard(r.ind,TZ.map(t=>t.a)),h("p",{cls:"mute"},"參數每場重抽，用來讓每位面試官不一樣，不是測驗分數。")));
  // 溫和引導不會記弱點，所以沒有紀錄時直接從回答找
  let hs=Array.isArray(r.holes)?r.holes:[];if(!firstFix(hs)){hs=[];T.filter(t=>!answeredWell(t.a,tl(t))).forEach(t=>addHole(hs,HOLES[weakness(t.a,3,tl(t))]));}
  const plan=planFor(hs);
  const ff=a&&list(a.fixes)[0]?{w:"",fix:list(a.fixes)[0]}:firstFix(hs);
  if(r.again){const m=markQ(T.filter(t=>t.qi===0),qOf(T[0]));out.push(h("div",{cls:"card"},h("b",{},`同一題：上次 ${r.again.pub} 分，這次 ${m.pub} 分`),h("p",{},m.pub>r.again.pub?"有進步。隔幾天再答一次，才會變成你的。":m.pub===r.again.pub?"差不多。看「逐題」裡這題還缺什麼，只補那一項。":"這次比較低。先看清楚要補哪一項，休息一下再試。")));}
  const sc=scoreOf(r);
  if(T.length)out.push(btn("把結果念給我聽",()=>{const f=firstFix(Array.isArray(r.holes)?r.holes:[]),m=markQ(T.filter(t=>t.qi===T[0].qi),qOf(T[0])),x=a&&list(a.fixes)[0]||f&&f.fix;speak(`這場公正分數 ${sc.total} 分，${sc.total>=60?"及格":"還沒及格"}。第一題，${m.thought}${m.lack?"可以再補"+m.lack+"。":""}${x?"下一場先改這一件："+x:"這場沒有明顯的漏洞。"}`,persona("warm"));},"btn sub"));
  if(sc&&sc.total<60&&!r.std)out.push(h("div",{cls:"notice"},h("p",{},"很多人練習時也會卡在這裡。這個分數說的是這場回答，不是你這個人。先看下面那一件，只改它就好。")));
  if(mineOut()&&!r.ai)out.push(swapCard());
  if(r.aiOld)out.push(h("p",{cls:"mute"},"你更正過聽寫，AI 的總分和講評還是看舊的文字。"));
  out.push(scoreCard(r),r.rf&&(r.rf.self||r.rf.n)&&h("p",{cls:"mute"},[r.rf.self&&(f=>`你給自己 ${r.rf.self} 分，實際 ${f.total} 分，`+(r.rf.self-f.total>=10?"偏高，下次多找證據":f.total-r.rf.self>=10?"偏低，你比自己想的好":"很接近"))(scoreOf(r)),r.rf.n&&`考點猜對 ${r.rf.hit}/${r.rf.n} 題`].filter(Boolean).join("；")+"。"),h("div",{cls:"next"},h("b",{},ff?"下一場先改這一件":"下一場可以這樣練"),h("p",{},ff?ff.fix:T.length?"這場沒有明顯的漏洞。下一場增加題數，或把英文打開試試。":"這場沒有回答內容。先從 3 題開始就好。"),ff&&ff.w&&h("p",{cls:"mute"},"因為："+ff.w),plan&&h("p",{},"把它變成一句計畫："+plan),plan&&btn(S.plan===plan?"已設定，下次開始前會提醒你":"下次開始前提醒我",()=>{S.plan=plan;save();redraw();},"btn sub",{disabled:S.plan===plan})),
    h("div",{cls:"tabs"},[["top","重點"],["each","逐題"],["who","面試官"]].map(([k,t])=>btn(t,()=>{repTab=k;redraw();},"tab",{"aria-pressed":String(repTab===k)}))));
  if(r.std){const old=store.get("log",[]).find(x=>x.std&&x.id<r.id&&x.turns.length===T.length),s=fixedScore(T),o=old&&fixedScore(old.turns);
    top.push(h("h2",{},"跟上次比"),h("div",{cls:"card"},[["story","講成完整故事"],["num","有具體數字"],["own","沒有推給別人"]].map(([k,t])=>h("p",{},h("b",{},`${t}：${s[k]} / ${s.n} 題`),o?`　上次 ${o[k]} 題`:"")),h("p",{cls:"mute"},o?"題目相同，所以能比較。依用字判斷，差一題不一定代表進步或退步。":"這是第一次。過一週再做一次，就能看出變化。")));}
  if(busy.has(id))top.push(h("div",{cls:"card"},"AI 正在看你的逐字稿，大約需要一分鐘以內……"));
  if(a){top.push(h("div",{cls:"card"},h("p",{},String(a.summary)),Object.entries(ratesOf(r)?{}:a.scores||{}).map(([k,v])=>{v=Math.max(0,Math.min(5,+v||0));const b=h("b",{});b.style.width=v*20+"%";return h("div",{cls:"bar"},k,h("i",{},b),v+" 分");})),
     h("h2",{},"先改這幾點"),h("ol",{},list(a.fixes).map(t=>h("li",{},t))),h("h2",{},"做得好的地方"),h("ul",{},list(a.strengths).map(t=>h("li",{},t))),h("p",{cls:"mute"},"分數是 AI 依文字給的參考，看不到表情，也聽不出語氣。"));if(a.culture)who.unshift(h("h2",{},"和這位主管合不合拍"),h("p",{},String(a.culture)));
     if(list(a.items).length)each.push(h("h2",{},"逐題講評"),h("div",{cls:"card"},a.items.map(i=>h("div",{cls:"qa"},h("b",{},String(i.q||"")),i.good&&h("p",{},"好："+i.good),i.fix&&h("p",{},"改："+i.fix),i.better&&[h("p",{cls:"who"},"示範回答"),h("pre",{},String(i.better))]))));}
  else if(!busy.has(id)){top.push(aiReady()?btn("請 AI 講評",()=>review(id)):h("div",{cls:"notice"},"離線分數只看用字。到「逐題」對照要點，自己勾選有沒有講到。"));}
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
  {const by={};T.forEach(t=>{(by[t.qi]=by[t.qi]||[]).push(t);});const QS=Object.values(by),st=L=>{const t=L[0],q=qOf(t);if(t.rt)return {v:t.rt.fil?"filler":t.rt.on,miss:t.rt.miss,un:t.rt.un};const P=L.map(x=>x.on?{v:x.on,want:""}:onPoint(q,x.q,x.a)),z=P[0],end=P[P.length-1];return {v:z.v&&z.v!=="yes"&&L.length>1&&(!end.v||end.v==="yes")?"late":z.v,said:z.said,want:z.want};},
     NM={no:"沒答到",off:"可能沒答到",part:"只答到一部分",late:"被追問才答到",filler:"只有口號"},Z=QS.map(L=>[L,st(L)]),bad=Z.filter(x=>NM[x[1].v]),rated=!!ratesOf(r);
   if(QS.length&&!r.std)top.unshift(h("h2",{},"有沒有答到點上"),h("div",{cls:"card"},h("p",{},h("b",{},bad.length?`${QS.length} 題裡有 ${bad.length} 題要注意`:rated?`${QS.length} 題都有答到`:"沒有看出明顯答非所問的題目")),
     bad.map(([L,x])=>h("div",{cls:"qa"},h("p",{},h("b",{cls:"no"},NM[x.v]),"　他問的是：「"+shortQ({q:L[0].q})+"」"),h("p",{cls:"mute"},x.miss?"還沒回答的："+x.miss:x.said?`你講的比較像是「${x.said}」，他想聽的是${x.want}。`:x.want?"他想聽的是"+x.want+"。":""),x.un&&h("p",{cls:"mute"},"這題 AI 幾次評得不一樣，分數比較不確定。"))),
     bad.length>0&&btn("看 48 秒短片：怎麼答到點上",()=>go("vid",r.id),"btn sub"),bad.length>0&&h("p",{},"救法：第一句就用他的題目開頭。例如他問「核銷出錯的經驗」，你就說「我遇過一次核銷出錯，是……」。聽不清楚就先問：「您想了解的是哪一部分？」"),h("p",{cls:"mute"},rated?"由 AI 逐題判斷，可能看錯，請自己再對一次題目。":"沒接 AI 時只看用字，只抓得到很明顯的，沒列出來不代表都答到了。")));}
  // 逐題亮燈：缺哪一塊一眼看到，等級只和自己上次同一題比
  if(!r.std){const by={};T.forEach(t=>{(by[t.qi]=by[t.qi]||[]).push(t);});const past=store.get("log",[]).filter(x=>x.id<r.id),rows=Object.values(by).map(L=>{const q=qOf(L[0]),g=lights(L,q);if(!g)return null;const m=markQ(L,q),b=past.map(x=>x.turns.filter(t=>t.q===L[0].q)).find(x=>x.length),old=b&&markQ(b,q);
     return h("div",{cls:"qa"},h("p",{},h("b",{cls:"gr g"+(m.pub>=4?3:m.pub>=3?2:1)},GRADE(m.pub)),"　"+shortQ({q:L[0].q})),h("ul",{cls:"lts"},g.L.map(([n,on])=>h("li",{cls:on?"on":""},h("span",{"aria-hidden":"true"},on?"●":"○"),n,h("span",{cls:"sr"},on?"：有":"：還沒有")))),
      (q&&q.d>=3||L.length>2)&&h("p",{cls:"mute"},[q&&q.d>=3&&"這是難題",L.length>2&&"被追問兩次"].filter(Boolean).join("，")+"。不另外加分。"),old&&h("p",{cls:"mute"},`上次同一題：${GRADE(old.pub)}，這次：${GRADE(m.pub)}`));}).filter(Boolean),ai=T.some(t=>t.rt&&t.rt.ev);
   if(rows.length)top.splice(Math.min(2,top.length),0,h("h2",{},"逐題亮燈"),h("div",{cls:"card"},rows,h("p",{cls:"mute"},(ai?"由 AI 判斷你有沒有說到，可能看錯。":"沒接 AI 時只看用字，抓不到意思，常會看錯。")+"沒答到點上時，後面三盞不亮。優是 4 到 5 分，可是 3 分，弱是 1 到 2 分。燈不影響分數。")));}
  if(r.ind&&r.ind.rude||(r.members||[]).some(m=>m.ind&&m.ind.rude))who.unshift(h("h2",{},"今天有人給你洗臉"),h("div",{cls:"card"},h("p",{},h("b",{},(r.members||[]).filter(m=>m.ind&&m.ind.rude).map(m=>m.name).join("、")||"這位面試官"),"設定成說話很不客氣，不是你特別差。"),h("p",{},"應對：不頂嘴、也不道歉個沒完。停一秒，說「您說得對，我剛才沒有回答到重點」，馬上用一句話回到題目。"),h("p",{cls:"mute"},"這是練習用的角色。真的工作場合裡，對人這樣說話並不恰當，遇到了可以把它當成你選不選這個單位的參考。")));
  const tc=TACTICS.map(x=>[x,TZ.filter(t=>tactics(t.a).includes(x.id)).length]).filter(x=>x[1]);
  if(tc.length)top.push(h("h2",{},"你怎麼表現自己"),h("div",{cls:"card"},tc.map(([x,c])=>h("p",{},h("b",{},`${x.name} ${c} 次`),"　"+x.tip)),h("p",{cls:"mute"},"依用字粗略判斷。這些方法都可以用，前提是內容屬實。")));
  {const V=voiceState(T);if(V){const row=(n,p,u)=>p&&h("p",{},h("b",{},n+"："),`第一次 ${p[0]}${u}，之後平均 ${p[1]}${u}`);top.push(h("h2",{},"從說話方式看你的狀態"),h("div",{cls:"card"},h("p",{},V.say),row("語速",V.cpm," 字／分"),row("開口前",V.gap," 秒"),row("中途停頓",V.ps," 次／分"),row("每百字口頭禪",V.fill," 次"),row("音量起伏",V.vr,""),h("p",{cls:"mute"},"跟你自己的第一次回答比，不跟別人比。只看節奏，沒有保存錄音，也不能判斷你真的緊不緊張。")),h("p",{cls:"mute"},"另外，研究發現人常高估別人看出自己緊張的程度。你覺得很明顯，對方多半沒注意到。"));}}
  if((r.fixes||[]).length)top.push(h("h2",{},"他記錯了你說的話"),h("div",{cls:"card"},r.fixes.map(x=>h("p",{},x.k==="good"?`他以為你做過「${x.w}」，你有禮貌地更正了，很好。`:x.k==="blunt"?`他以為你做過「${x.w}」，你有更正。加一句「不好意思，可能是我沒說清楚」會更順。`:`他以為你做過「${x.w}」，你沒有更正。之後被查到會變成你說謊，記得當場說明。`)),h("p",{cls:"mute"},"這是故意安排的，不計分。")));
  // 他心裡的尺：每題一張
  {const by={},who1=t=>r.members?r.members.find(m=>t.by===`${m.name}（${m.style}）`)||{}:r.std?{}:{ind:r.ind};T.forEach(t=>{(by[t.qi]=by[t.qi]||[]).push(t);});
   each.push(h("h2",{},"他心裡的尺"),h("p",{cls:"mute"},"每題滿分 5 分，追問一起算。3 分是可以接受。"),h("div",{cls:"card"},Object.values(by).map(L=>{const q=qOf(L[0]),m=markQ(L,q,who1(L[0]));return h("div",{cls:"qa"},h("b",{},L[0].q),
     h("p",{cls:"mk"},h("b",{cls:m.his>=3?"":"no"},`他心裡給 ${m.his} 分`),m.his!==m.pub?`　共用的尺是 ${m.pub} 分`:""),h("p",{},"「"+m.thought+"」"),m.note&&h("p",{},"理由："+m.note),m.why.length>0&&h("p",{cls:"mute"},m.why.join("，")+"。"),r.members&&r.members.length>1&&r.members[0].ind&&h("p",{cls:"mute"},"其他委員也聽到了："+r.members.filter(x=>L[0].by!==`${x.name}（${x.style}）`).map(x=>x.name+" "+markQ(L,q,x).his+" 分").join("、")+"。"),m.lack&&h("p",{},"想再高一點，要補："+m.lack+"。"),
     L.some(t=>humble(t.q,t.a))&&h("p",{},"「太認真、完美主義」聽起來像在誇自己，反而讓人覺得不真誠。"),
     !r.std&&L[0].qi!==undefined&&btn("這題再答一次",()=>startInterview([q||{id:L[0].qid||"",c:"",q:L[0].q,k:[],f:[],...(L[0].lang?{lang:"en"}:{})}],false,false,{pub:m.pub,q:L[0].q}),"btn sub"),
     h("details",{},h("summary",{},"看這題的尺"),h("p",{},"他想看："+m.want+"。"),[1,3,5].map((n,i)=>h("p",{cls:"mute"},n+" 分："+m.a[i]+"。"))));})),
     h("p",{cls:"mute"},(r.std||!T.some(t=>t.mk)?"離線時依用字判斷，可能差一級。":"有接 AI 的題目，是 AI 扮演的面試官當場打的分。")+"每一級的說明是本 App 依題型訂的，參考定錨評量的做法。"));}
  each.push(h("h2",{},"逐字稿與要點"),h("div",{cls:"card"},T.map(t=>{const q=qOf(t),first=!shown.has(t.q);shown.add(t.q);
    return h("div",{cls:"qa"},h("p",{cls:"who"},t.by),h("pre",{},t.ask),h("p",{cls:"who"},"你"+(t.lim?`（限時 ${t.lim/60} 分鐘${t.out?"，時間到被停止":""}）`:"")+(t.ed?"（改過聽寫）":"")),FX===t?[fxE=h("textarea",{"aria-label":"更正聽寫",maxlength:"6000",value:t.a}),h("p",{cls:"mute"},"只改聽錯的字，不要補沒說過的內容，分數才準。"),btn("存起來，重新算分",()=>fixText(id,T.indexOf(t),fxE.value),"btn sub"),btn("取消",()=>{FX=null;FXK="";redraw();},"link")]:[h("pre",{},t.a),btn("聽寫錯了，改一下",()=>{FX=t;FXK=id+"-"+T.indexOf(t);redraw();},"link")],q&&q.pv&&first&&h("p",{cls:"mute"},q.n),t.lim&&t.out&&h("p",{},"時間到還沒講完。先講結論和一件最相關的事，其他放後面。"),t.lang?h("p",{cls:"mute"},(c=>{const m=ENGC.filter(x=>!c[x[0]]).map(x=>x[1]);return m.length?"還沒做到："+m.join("、"):"四項都有做到";})(engCheck(t.a,t.sit))):h("p",{cls:"mute"},(x=>ATYPES[x.k][0]+(x.miss.length?"，可以補："+x.miss.join("、"):""))(answerType(t.a))),(z=>z&&h("p",{},"可以改用你的故事：「"+z.name+"」，"+mine[z.id].a.trim()))(answeredWell(t.a,tl(t))?null:storyFor(q,mine)),first&&q&&(q.k||[]).length?h("details",{},h("summary",{},"這一題的要點"+(q.sm?"和說法":"")),q.zh&&h("p",{},q.zh),q.sm&&h("p",{},"可以這樣說："+q.sm),q.k.map(k=>h("label",{cls:"switch"},k,h("input",{type:"checkbox"})))):null);})));
  if(r.minds&&!r.std&&T.length){const mv=Object.entries(r.minds).filter(([,M])=>M.log&&M.log.length);if(mv.length)who.push(h("h2",{},"當時沒有告訴你的事"),h("details",{cls:"box"},h("summary",{},"看他們的心情和手上的事"),mv.map(([n,M])=>h("div",{cls:"qa"},h("b",{},n),h("p",{cls:"mute"},"當天："+(DAYS.find(x=>x[0]===M.day)||DAYS[0])[1]+"，"+(LOADS.find(x=>x[0]===M.load)||LOADS[0])[1]+"。"),h("p",{},"心情："+M.log.map(x=>x[1]).join(" → ")),(w=>w&&h("p",{},`轉變最大：第 ${w[0]+1} 題之後${w[4]<0?"變差":"變好"}${w[3]?"，因為你"+STYLENAME[w[3]]:""}。`))(M.log.map((x,i)=>[...x,i?x[1]-M.log[i-1][1]:0]).sort((a,b)=>Math.abs(b[4])-Math.abs(a[4])).filter(x=>Math.abs(x[4])>=6)[0]))),h("p",{cls:"mute"},"0 到 100，開場隨機，之後隨你的回答變動。真的面試官不會告訴你，你也只能從問話方式感覺。")));}
  if(!who.length)who.push(h("p",{cls:"mute"},"這場沒有設定面試官的特性。"));
  out.push({top,each,who}[repTab],btn("再練一場",()=>go("home")),btn("分享逐字稿",()=>{const t=mask(T.map(x=>`${x.by}：${x.ask}\n我：${x.a}`).join("\n\n")+(a?"\n\n講評："+a.summary:""));N?N.share(t):toast("這個瀏覽器無法使用這個功能");},"btn sub"),
    btn("刪除這筆紀錄",()=>{if(confirm("確定刪除這筆紀錄？")){store.set("log",store.get("log",[]).filter(x=>x.id!==id));go("log");}},"btn warn"));
  return out;}
window.onPause=()=>{document.querySelectorAll("video").forEach(x=>x.pause());stopSpeak();if(IV&&IV.state==="rec"){const v=IV;ivState("think");endRec(v).then(()=>{if(IV===v)ivState("ready");});}};
render();setTimeout(refreshQuota,0);

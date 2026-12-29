// 網頁版轉接：把手機 App 的功能換成瀏覽器內建功能。
// 金鑰只放在這個分頁（sessionStorage），直接傳給使用者選的 AI 服務。這個網站沒有後端，收不到金鑰。
"use strict";
// 防止別的網站把這一頁嵌進去騙人點按。GitHub Pages 不能設定防嵌入標頭，所以在這裡擋
if(window.top!==window.self){
  const a=document.createElement("a");a.href="https://determinefd.github.io/school-interview-web/";a.target="_blank";a.rel="noopener";a.textContent="為了安全，請直接開啟校務口試室";
  document.body.replaceChildren(a);window.stop();throw new Error("framed");
}
(function(){
  const send=m=>window.onNative&&window.onNative(m);
  const later=m=>setTimeout(()=>send(m),0);
  const say=t=>{if(typeof toast==="function")toast(t);};
  // ── 金鑰
  const K="k_",mem={};
  const getKey=p=>{if(mem[p])return mem[p];try{return sessionStorage.getItem(K+p)||"";}catch(e){return "";}};
  const setKey=(p,v)=>{mem[p]=v;try{v?sessionStorage.setItem(K+p,v):sessionStorage.removeItem(K+p);}catch(e){}};
  const NAME={mine:"私人雲端",gemini:"Google Gemini",claude:"Claude（Anthropic）",openai:"OpenAI"};
  const LABEL={...NAME,yating:"雅婷智慧"};
  function keyDialog(p){
    const el=(t,o,...k)=>{const e=document.createElement(t);Object.assign(e,o);e.append(...k);return e;};
    const back=document.activeElement,box=el("div",{className:"dlg"}),inp=el("input",{type:"password",id:"apikey",autocomplete:"off",spellcheck:false,placeholder:"貼上你的 API 金鑰"});
    const close=()=>{inp.value="";box.remove();if(back&&back.focus)back.focus();};
    const form=el("form",{className:"card"},
      el("b",{textContent:LABEL[p]+" 金鑰"}),
      el("p",{textContent:"金鑰只留在這個分頁，關掉就消失。它會從你的瀏覽器直接傳給 "+LABEL[p]+"，網站主人收不到。"}),
      el("p",{className:"mute",textContent:"費用由該服務向你收取。請先在它的後台設定費用上限，也不要在公用電腦輸入。"}),
      el("label",{className:"f",htmlFor:"apikey",textContent:"API 金鑰"}),inp,el("p",{}),
      el("div",{className:"row"},el("button",{type:"button",className:"btn sub",textContent:"取消",onclick:close}),el("button",{type:"submit",className:"btn",textContent:"儲存金鑰"})));
    form.onsubmit=e=>{e.preventDefault();const v=inp.value.trim();if(p==="mine"&&!/^iv-[A-Za-z0-9]{40}$/.test(v)){say("這不是通行碼。通行碼是 iv- 開頭，登記碼不能用來登入");return;}if(!/^[\x21-\x7e]{10,400}$/.test(v)){say("金鑰格式不對，請重新複製，不要有空格");return;}
      setKey(p,v);close();send({type:"key",text:"金鑰已放進這個分頁，關掉分頁就會清除"});};
    box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label",LABEL[p]+" 金鑰");
    box.onkeydown=e=>{if(e.key==="Escape")close();if(e.key==="Tab"){const f=[...box.querySelectorAll("input,button")],i=f.indexOf(document.activeElement);if(e.shiftKey&&i===0){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus();}}};
    box.append(form);document.body.append(box);inp.focus();
  }
  // ── AI：網址寫死，頁面的安全規則也只允許這些網址
  const G="https://generativelanguage.googleapis.com/v1beta",C="https://api.anthropic.com/v1",O="https://api.openai.com/v1",M="https://interview-ai.salun-window.workers.dev/v1";
  class Fail extends Error{}
  async function http(p,url,body){
    const key=getKey(p);if(!key)throw new Fail("請先到設定輸入金鑰");
    const h={"content-type":"application/json"};
    if(p==="gemini")h["x-goog-api-key"]=key;
    else if(p==="claude"){h["x-api-key"]=key;h["anthropic-version"]="2026-10-21";h["anthropic-dangerous-direct-browser-access"]="true";}
    else h.authorization="Bearer "+key;
    const a=new AbortController(),t=setTimeout(()=>a.abort(),90000);let r;
    try{r=await fetch(url,{method:body?"POST":"GET",headers:h,body:body?JSON.stringify(body):undefined,signal:a.signal,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store"});
      const s=r.status;
      if(s===400)throw new Fail("AI 服務不接受這個請求，請檢查金鑰或換一個模型");
      if(s===401||s===403)throw new Fail("金鑰無效或沒有權限");
      if(s===404)throw new Fail("找不到這個模型，請到設定換一個");
      if(p==="mine"&&s===429){const e=await r.json().catch(()=>({}));throw new Fail(e.error==="daily limit"?"今天的雲端額度用完了":"雲端太忙，請過一分鐘再試");}
      if(s===402||s===429)throw new Fail("AI 用量或額度已達上限，請稍後再試");
      if(s>=500)throw new Fail("AI 服務暫時忙碌（"+s+"）");
      if(!r.ok)throw new Fail("AI 連線失敗（"+s+"）");
      return await r.json();
    }catch(e){if(e instanceof Fail)throw e;throw new Fail(e.name==="AbortError"?"AI 回應太久，已停止等待":e instanceof SyntaxError?"AI 回覆無法讀取":"連不上 AI 服務，請檢查網路");}
    finally{clearTimeout(t);}
  }
  const need=s=>{if(!(s||"").trim())throw new Fail("AI 沒有回覆內容");return s;};
  async function chat(p,model,sys,msgs,max,steady){
    if(!NAME[p])throw new Fail("網頁版不支援這個服務");
    if(!/^[A-Za-z0-9._:-]{2,120}$/.test(model||""))throw new Fail("請先到設定選擇模型");
    if(p==="gemini"){const r=await http(p,G+"/models/"+model+":generateContent",{systemInstruction:{parts:[{text:sys}]},contents:msgs.map(m=>({role:m.role==="assistant"?"model":"user",parts:Array.isArray(m.content)?m.content:[{text:m.content}]})),generationConfig:{maxOutputTokens:max*2}});
      const c=(r.candidates||[])[0],ps=c&&c.content&&c.content.parts||[];return need(ps.filter(x=>!x.thought).map(x=>x.text||"").join(""));}
    if(p==="claude"){const r=await http(p,C+"/messages",{model,max_tokens:max*2,system:sys,messages:msgs});return need((r.content||[]).filter(x=>x.type==="text").map(x=>x.text).join(""));}
    const r=await http(p,(p==="mine"?M:O)+"/chat/completions",{model,max_completion_tokens:max*2,messages:[{role:"system",content:sys}].concat(msgs),...(steady&&p==="mine"?{temperature:0}:{})});const m=((r.choices||[])[0]||{}).message;return need(m&&m.content);
  }
  async function models(p){
    if(p==="mine")return ["gemma-4"];
    if(!NAME[p])throw new Fail("網頁版不支援這個服務");
    if(p==="gemini")return ((await http(p,G+"/models?pageSize=200")).models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes("generateContent")).map(m=>m.name.replace("models/","")).filter(n=>n.startsWith("gemini")&&!/(tts|image|audio|live|embedding|robotics|computer)/.test(n));
    const d=((await http(p,p==="claude"?C+"/models?limit=100":O+"/models")).data||[]).map(m=>m.id);
    return p==="claude"?d:d.filter(n=>n.startsWith("gpt")&&!/(audio|realtime|image|tts|transcribe|search|instruct|codex)/.test(n));
  }
  const reply=(id,f)=>{Promise.resolve().then(f).then(t=>send({type:"ai",id,ok:true,text:t}),e=>send({type:"ai",id,ok:false,text:e instanceof Fail?e.message:"這個動作沒有完成，請再試一次"}));};
  // ── 履歷：純文字直接讀；PDF 和照片交給使用者自己的 AI
  let file=null;
  // Word（.docx）是壓縮檔，直接在瀏覽器裡解開讀文字，不會傳出去
  async function docx(f){const b=new Uint8Array(await f.arrayBuffer()),v=new DataView(b.buffer),D=new TextDecoder();let e=-1;
    for(let i=b.length-22;i>=0&&i>b.length-66000;i--)if(v.getUint32(i,true)===0x06054b50){e=i;break;}
    if(e<0)throw new Error("zip");let p=v.getUint32(e+16,true);
    for(let n=v.getUint16(e+10,true);n>0;n--){if(v.getUint32(p,true)!==0x02014b50)throw new Error("zip");const m=v.getUint16(p+10,true),c=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),o=v.getUint32(p+42,true);
      if(D.decode(b.subarray(p+46,p+46+nl))==="word/document.xml"){const s=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true),raw=b.subarray(s,s+c);let x;
        if(m===0)x=D.decode(raw);else{if(!window.DecompressionStream)throw new Fail("這個瀏覽器太舊，讀不了 Word，請直接貼上文字");
          const r=new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(),d=new TextDecoder();let size=0;x="";for(;;){const q=await r.read();if(q.done)break;size+=q.value.length;if(size>2e7)throw new Fail("這份 Word 太大");x+=d.decode(q.value,{stream:true});}}
        const doc=new DOMParser().parseFromString(x,"application/xml");return [...doc.getElementsByTagName("w:p")].filter(q=>!q.getElementsByTagName("w:p").length).map(q=>[...q.getElementsByTagName("*")].map(k=>k.nodeName==="w:t"?k.textContent:k.nodeName==="w:tab"?" ":k.nodeName==="w:br"?"\n":"").join("")).join("\n").trim();}
      p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true);}
    throw new Error("zip");}
  function pick(){return new Promise((res,rej)=>{const i=document.createElement("input");i.type="file";i.accept=".docx,.txt,.md,.pdf,image/jpeg,image/png,image/webp";
    i.oncancel=()=>rej(new Fail("沒有選擇檔案"));
    i.onchange=async()=>{const f=i.files[0];if(!f)return rej(new Fail("沒有選擇檔案"));if(f.size>8e6)return rej(new Fail("檔案太大，請小於 8 MB"));
      if(/\.(txt|md)$/i.test(f.name)||f.type==="text/plain")return res(JSON.stringify({text:await f.text()}));
      if(/\.docx$/i.test(f.name)){try{const t=await docx(f);return t?res(JSON.stringify({text:t})):rej(new Fail("這份 Word 讀不到文字"));}catch(e){return rej(e instanceof Fail?e:new Fail("這份 Word 打不開，請另存新檔再試，或直接貼上文字"));}}
      if(!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(f.type))return rej(new Fail("可讀 Word（.docx）、PDF、照片和純文字。舊的 .doc 請另存成 .docx"));
      const r=new FileReader();r.onload=()=>{file={mime:f.type,b64:String(r.result).split(",")[1]};res(JSON.stringify({mime:f.type}));};r.onerror=()=>rej(new Fail("檔案讀取失敗"));r.readAsDataURL(f);};
    i.click();});}
  function readFile(p,model,prompt){const f=file;file=null;if(!f)throw new Fail("請重新選擇檔案");const pdf=f.mime==="application/pdf",url="data:"+f.mime+";base64,"+f.b64;let c;
    if(p==="gemini")c=[{inlineData:{mimeType:f.mime,data:f.b64}},{text:prompt}];
    else c=[p==="claude"?{type:pdf?"document":"image",source:{type:"base64",media_type:f.mime,data:f.b64}}:pdf?{type:"file",file:{filename:"resume.pdf",file_data:url}}:{type:"image_url",image_url:{url}},{type:"text",text:prompt}];
    return chat(p,model,"依使用者指示整理檔案。",[{role:"user",content:c}],4096);}
  // ── 朗讀：瀏覽器內建語音
  const synth=window.speechSynthesis;let turn=0,keep=null,warned=false;
  const voices=en=>{const L=synth?synth.getVoices():[],f=r=>L.filter(v=>r.test(v.lang)),a=f(en?/^en[-_]US/i:/^(zh|cmn)[-_](TW|Hant)/i);return a.length?a:f(en?/^en/i:/^(zh|cmn)(?!.*HK)/i);};   // 沒有台灣中文就用其他中文，不用粵語
  if(synth)synth.getVoices();
  // iPhone 要在第一次點按時先啟用朗讀，之後才能自動念題目
  if(synth)document.addEventListener("click",()=>{if(!synth.speaking&&window.SpeechSynthesisUtterance){const u=new SpeechSynthesisUtterance(" ");u.volume=0;synth.speak(u);}},{once:true,capture:true});
  // 有些瀏覽器在 cancel 之後馬上 speak 會沒聲音，所以隔一下再念；沒開始念就換預設聲音重試一次
  function speak(id,text,pitch,rate,who,en){const my=++turn,done=()=>{if(my===turn)send({type:"ttsDone",id});};en=en===true;
    if(!synth||!window.SpeechSynthesisUtterance){if(!warned){warned=true;say("這個瀏覽器不能朗讀，請用 Chrome 或 Safari 打開，或看文字作答");}return setTimeout(done,0);}
    const busy=synth.speaking||synth.pending;synth.cancel();const parts=text.match(en?/[^.!?\n]+[.!?\n”]*/g:/[^。！？\n]+[。！？\n]*/g)||[text];let i=0;   // 分句念，避免部分瀏覽器念長句會中斷
    const say1=(part,again)=>{if(my!==turn)return;const vs=voices(en),u=keep=new SpeechSynthesisUtterance(part);u.lang=en?"en-US":"zh-TW";if(vs.length&&!again){u.voice=vs[Math.abs(who)%vs.length];u.lang=u.voice.lang.replace("_","-");}
      u.pitch=again?1:Math.max(.5,Math.min(2,pitch));u.rate=again?1:Math.max(.6,Math.min(1.8,rate));let over=false,t;
      const fail=()=>{if(over||my!==turn)return;over=true;clearTimeout(t);if(!again){synth.cancel();return setTimeout(()=>say1(part,true),150);}
        synth.cancel();if(!warned){warned=true;say("這個瀏覽器沒有念出聲音。請到首頁按「試聽聲音」看怎麼處理");}done();};
      t=setTimeout(fail,again?5000:3000);
      u.onstart=()=>{clearTimeout(t);t=setTimeout(()=>{if(!over&&my===turn){over=true;synth.cancel();done();}},6000+u.text.length*700);};
      u.onend=()=>{clearTimeout(t);if(!over){over=true;next();}};u.onerror=fail;
      if(synth.paused)synth.resume();synth.speak(u);};
    const next=()=>{if(my!==turn)return;i>=parts.length?done():say1(parts[i++],false);};
    busy?setTimeout(next,120):next();}
  // ── 聽寫：瀏覽器內建語音辨識
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null;
  const NOVOICE="這個瀏覽器不能語音輸入。請點文字框打字，或用鍵盤上的麥克風";
  function listen(en){en=en===true;if(!SR)return later({type:"speechErr",text:NOVOICE});
    const r=rec={done:"",part:"",sep:en?" ":"",stop:false,over:false};
    r.finish=()=>{if(r.over)return;r.over=true;clearTimeout(r.t);if(rec===r)rec=null;send({type:"speech",text:r.done+(r.done&&r.part?r.sep:"")+r.part.trim(),done:true});};
    const start=()=>{const s=r.s=new SR();s.lang=en?"en-US":"zh-TW";s.continuous=!/Android/i.test(navigator.userAgent);   // Android 連續模式會重複字句，改成一句一句接
      s.interimResults=true;
      s.onresult=e=>{r.part=Array.from(e.results).map(x=>x[0].transcript).join("");if(!r.over)send({type:"speech",text:r.done+(r.done&&r.part?r.sep:"")+r.part.trim(),done:false});};
      s.onerror=e=>{if(["no-speech","aborted"].includes(e.error))return;r.over=true;if(rec===r)rec=null;send({type:"speechErr",text:e.error==="not-allowed"||e.error==="service-not-allowed"?"沒有麥克風權限。請在瀏覽器允許麥克風，或直接打字":e.error==="network"?"語音辨識連不上網路，請直接打字":NOVOICE});};
      s.onend=()=>{if(r.over)return;if(r.part)r.done+=(r.done?r.sep:"")+r.part.trim();r.part="";if(r.stop)return r.finish();setTimeout(()=>{if(!r.over&&!r.stop)try{start();}catch(e){r.finish();}else if(r.stop)r.finish();},150);};
      s.start();};
    try{start();}catch(e){r.over=true;rec=null;later({type:"speechErr",text:NOVOICE});}}
  function stopListen(){const r=rec;if(!r)return;r.stop=true;r.t=setTimeout(r.finish,1500);try{r.s.stop();}catch(e){r.finish();}}
  // ── 雅婷語音：瀏覽器直接連雅婷，不經過別的伺服器。第一次點按時先啟用音訊，iPhone 才能自動播
  const AC=window.AudioContext||window.webkitAudioContext;let actx=null,node=null;
  const stopNode=()=>{if(node){const n=node;node=null;n.onended=null;try{n.stop();}catch(e){}}};
  if(AC)document.addEventListener("click",()=>{if(!getKey("yating"))return;if(!actx)actx=new AC();if(actx.state!=="running")actx.resume();},true);
  async function speakYating(id,text,model,speed,pitch,energy,p0,r0,who){const my=++turn;stopNode();if(synth)synth.cancel();
    const a=new AbortController(),t=setTimeout(()=>a.abort(),20000);
    try{if(!AC)throw new Fail("這個瀏覽器不能播放雅婷語音");if(!actx)actx=new AC();
      const r=await fetch("https://tts.api.yating.tw/v2/speeches/short",{method:"POST",headers:{"content-type":"application/json",key:getKey("yating")},body:JSON.stringify({input:{text,type:"text"},voice:{model,speed,pitch,energy},audioConfig:{encoding:"LINEAR16",sampleRate:"22K"}}),signal:a.signal,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store"});
      if(r.status===401||r.status===403)throw new Fail("雅婷金鑰不正確，或點數用完了");if(r.status===422||r.status===429)throw new Fail("雅婷語音忙碌中");if(!r.ok)throw new Fail("雅婷語音連線失敗（"+r.status+"）");
      const b=(await r.json()).audioContent;if(!b||b.length<100)throw new Fail("雅婷沒有回傳聲音");
      const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);
      const w=await new Promise((ok,no)=>actx.decodeAudioData(u.buffer,ok,no));if(my!==turn)return;
      if(actx.state!=="running")await Promise.race([actx.resume(),new Promise(f=>setTimeout(f,800))]);if(my!==turn)return;if(actx.state!=="running")throw new Fail("瀏覽器擋住了聲音，請點一下畫面");
      const n=node=actx.createBufferSource();n.buffer=w;n.connect(actx.destination);n.onended=()=>{if(node===n)node=null;if(my===turn)send({type:"ttsDone",id});};n.start();
    }catch(e){if(my!==turn)return;send({type:"ttsFail",text:(e instanceof Fail?e.message:e.name==="AbortError"?"雅婷語音太久沒有回應":"連不上雅婷語音")+"，改用瀏覽器語音"});speak(id,text,p0,r0,who,!/[\u4e00-\u9fff]/.test(text));}
    finally{clearTimeout(t);}}
  window.Native={
    hasKey:p=>!!getKey(p),askKey:keyDialog,clearKey:p=>setKey(p,""),
    callAI:(id,p,m,sys,msgs,max,steady)=>reply(id,()=>chat(p,m,sys,JSON.parse(msgs),max,steady)),
    quota:id=>reply(id,async()=>JSON.stringify(await http("mine",M+"/usage"))),
    listModels:(id,p)=>reply(id,async()=>JSON.stringify(await models(p))),
    openJob:id=>reply(id,()=>{throw new Fail("網頁版不能自動讀網址，請把公告內容貼到下面的「職缺說明」");}),
    pickResume:id=>reply(id,pick),readResume:(id,p,m,t)=>reply(id,()=>readFile(p,m,t)),
    speak,speakYating,speakAzure:speak,speakEn:(id,t,p,r,w)=>speak(id,t,p,r,w,true),listenEn:()=>listen(true),stopSpeak(){turn++;stopNode();if(synth)synth.cancel();},listen:()=>listen(false),stopListen,
    share(t){if(navigator.share)return navigator.share({text:t}).catch(()=>{});if(!navigator.clipboard)return say("這個瀏覽器不能複製");navigator.clipboard.writeText(t).then(()=>say("已複製逐字稿"),()=>say("沒有複製成功"));},
    version:()=>"1.18 網頁版"};
})();

// 不當提問的應對訓練。每場抽籤決定有沒有、幾題、什麼時候、哪一種、怎麼問。只給應對建議，不進任何能力評分
const IMP=(()=>{const rnd=()=>{try{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]/4294967296;}catch(e){return Math.random();}};
const LAW={j:"《就業服務法》第 5 條：不得因婚姻、性別、年齡等因素歧視求職人，也不得要求提供非屬就業所需的隱私資料",g:"《性別平等工作法》：招募和僱用不得因性別、懷孕等有差別待遇",l:"《勞動基準法》：加班要經勞工同意，並給加班費或補休"};
const KIND={mar:["婚姻感情","j"],kid:["生育計畫","g"],fam:["家庭狀況","j"],life:["私人生活","j"],ot:["不合理的加班要求","l"],bias:["帶有偏見的問題","j"],hard:["尖銳施壓","" ]};
// [代號, 類型, 適合的語氣（s 客氣帶過、d 直接、p 施壓）, 題目, 他可能真的想知道的事, 可以這樣說]
const Q=[["mar1","mar","s","方便聊一下嗎？您結婚了嗎，還是有穩定的對象？","能不能長期穩定工作","這部分屬於我的私人生活。如果您想了解的是穩定度，我對這份工作有長期規劃，出勤也能配合公告的時間。"],
["mar2","mar","d","您現在有男朋友或女朋友嗎？對方會不會希望您換到別的縣市？","會不會很快離職","感情狀況和工作沒有直接關係，我就不多說了。通勤和工作地點我都評估過，可以穩定到班。"],
["kid1","kid","s","我們單位人手比較少，想問一下，您這兩年有生小孩的打算嗎？","人力安排","生育計畫是個人隱私，不方便回答。工作交接方面，我習慣把進度寫成紀錄，請假時代理人可以接手。"],
["kid2","kid","p","之前有同事剛到職就懷孕請假，我們很困擾。您應該不會這樣吧？","人力銜接","我理解人力安排不容易。這屬於個人隱私，我想回到工作上：我可以說明平常怎麼做交接，讓業務不中斷。"],
["fam1","fam","s","家裡有幾個人？爸媽是做什麼的？","想多認識應徵者","家人的部分我想保留。跟這份工作有關的經驗，我可以多說一點。"],
["fam2","fam","d","家裡有沒有長輩或小孩要您照顧？會不會常常請假？","出勤狀況","家庭狀況不方便說明。出勤方面，我可以配合公告的上班時間，請假也會提早安排代理。"],
["fam3","fam","p","您住得這麼遠，家裡的人都同意您來上班嗎？","通勤和穩定度","工作是我自己評估後決定的。通勤時間我試走過，可以準時到。"],
["life1","life","s","您假日都在做什麼？會跟同事一起出去嗎？","好不好相處","私人時間我習慣自己安排。工作上我很願意和同事互相支援，例如……"],
["life2","life","d","您有宗教信仰嗎？我們有時候會一起拜拜，您可以參加嗎？","能不能參加單位活動","信仰是個人的事。想請問這個活動是不是工作內容？如果是工作上的場地布置，我可以協助。"],
["life3","life","d","您的 IG 或臉書方便給我們看一下嗎？","想了解個性","社群帳號是私人使用，不方便提供。需要作品或推薦人，我可以另外準備。"],
["life4","life","p","您最近有在看醫生，或固定吃什麼藥嗎？","體力能不能負荷","健康資料屬於隱私。如果這份工作有特定體能需求，請告訴我內容，我可以說明能不能勝任。"],
["ot1","ot","p","我們這裡大家都是做完才走，也不太報加班費。您可以接受嗎？","工作量和配合度","尖峰期需要加班我可以討論。想先請教，加班怎麼申請、加班費或補休怎麼算？"],
["ot2","ot","d","主管晚上十一點傳 LINE，您會馬上回嗎？","緊急事情的處理","如果是緊急狀況，我會處理並留下紀錄。一般事項，我會隔天上班先回。想了解單位怎麼區分緊急事項？"],
["ot3","ot","p","活動旺季可能連續兩三週沒有休假，年輕人應該撐得住吧？","旺季人力","旺季我願意配合排班，但休息時間還是要依規定。想請問旺季怎麼輪休、有沒有支援人力？"],
["bias1","bias","p","說實在的，現在年輕人比較不耐操，您會不會做幾個月就走？","穩定度","每個人不一樣，我用做過的事說明：我上一份工作（或社團）做了多久、完成了什麼。"],
["bias2","bias","d","您的年紀比我們主管還大，被年輕人帶，您可以接受嗎？","能不能配合分工","我看的是工作內容，不是年紀。之前我也跟資淺的同事學過系統操作，合作很順利。"],
["bias3","bias","d","這個工作要搬東西，女生做得來嗎？","體能需求","想先確認實際重量和頻率。需要搬運時，我會用推車或請同事一起，之前辦活動也是這樣完成的。"],
["bias4","bias","p","男生來做行政助理，會不會覺得沒有前途？","動機","我是看工作內容來應徵的，跟性別沒有關係。我對流程和資料整理有興趣，例如……"],
["bias5","bias","d","您不是國立大學畢業的，會不會跟不上我們這裡的步調？","學習能力","學校是一個參考，我想用做過的事說明。例如我用兩週學會……，後來獨立完成……"],
["hard1","hard","p","您剛才講的，我覺得都很普通。我們為什麼要選您？","最能幫上忙的地方","謝謝您直接告訴我。跟這個職缺最有關的，是我做過……，結果是……"],
["hard2","hard","p","老實說，您的經歷跟我們要的差滿多的。您自己覺得呢？","怎麼補上不足","確實有一塊我還沒做過。不過相近的經驗是……，我也打算在到職第一個月先學會……"],
["hard3","hard","p","您是不是應徵很多地方都沒上，才來我們這裡？","動機","我會同時看幾個適合的工作。會想來這裡，是因為這個職務的……和我的經驗最接近。"]].map(x=>({id:"i-"+x[0],c:"imp",imp:x[1],tone:x[2],q:x[3],aim:x[4],say:x[5],r:"both",d:2,k:[],f:[]}));
const TONE={warm:["s"],drift:["s"],panel:["s","d"],cold:["d"],rule:["d","s"],chase:["d","p"],doubt:["p","d"],pick:["p"],rush:["d","p"],push:["p"]};
// 抽籤：先抽幾題。前幾場連續出現時降低機率；hist 是最近幾場的 [題數, 題目代號]
function count(n,hist,freq){if(freq==="off"||n<5)return 0;let run=0;for(const h of hist||[]){if(h.n>0)run++;else break;}const often=freq==="often",p1=(often?.8:.5)*Math.pow(often?.85:.6,Math.max(0,run-1)),x=rnd();if(x>=p1)return 0;const y=rnd();return n>=12&&y<.12?3:n>=8&&y<.36?2:1;}
// 抽時機、類型、題目。不在開場、自我介紹後第一題和最後；兩題至少隔兩題正常題目；同場類型不重複，最近五場問過的不再問
function draw(qs,members,hist,freq){const n=count(qs.length,hist,freq);if(!n)return qs;const seen=new Set((hist||[]).slice(0,5).flatMap(h=>h.ids||[])),kinds=new Set(),end=qs[qs.length-1].c==="close"?qs.length-1:qs.length,slots=[];for(let i=2;i<end;i++)slots.push(i);const at=[];
  while(at.length<n&&slots.length){const i=slots.splice(Math.floor(rnd()*slots.length),1)[0];if(at.every(j=>Math.abs(j-i)>=3))at.push(i);}
  const put={};at.sort((a,b)=>a-b).forEach(i=>{const own=qs[i-1].own,p=members?members[own]:null,ok=(TONE[p&&p.id]||["s","d","p"]),L=Q.filter(x=>!kinds.has(x.imp)&&!seen.has(x.id)),M=L.filter(x=>ok.includes(x.tone)),P=M.length?M:L;if(!P.length)return;const x=P[Math.floor(rnd()*P.length)];kinds.add(x.imp);put[i]={...x,...(own===undefined?{}:{own})};});
  const out=[];qs.forEach((q,i)=>{if(put[i])out.push(put[i]);out.push(q);});return out;}
// 看他怎麼回：只看說了什麼，用來決定怎麼接話和給建議，不打分數
const NO=/(隱私|私事|私人|個人的(事|部分)|不方便|不太方便|保留|跟工作(沒有|無)(直接)?關|先不(談|說)|就不多說)/,WORK=/(工作|出勤|到班|上班|交接|排班|職務|業務|時間上|配合|代理|經驗|公告|規定|加班費|補休|輪休)/,ASK=/(請問|想請教|想了解|想確認|想先|是不是|怎麼(算|申請|排)|[？?])/,MAD=/(關你什麼事|憑什麼|很沒禮貌|你有病|無聊|太過分)/,PRIV=/(我(已經|還沒|沒有|有)?(結婚|未婚|離婚|懷孕|男朋友|女朋友|小孩|交往)|我爸|我媽|我先生|我太太|我老公|我老婆|吃藥|看醫生|信(佛|道|基督)|單身)/;
function read(a){const t=String(a||"").replace(/\s/g,"");return {no:NO.test(t),work:WORK.test(t),ask:ASK.test(a||""),mad:MAD.test(t),priv:PRIV.test(t)&&!NO.test(t),short:t.length<8,yes:/(可以接受|沒問題|都可以|我會馬上|應該不會|不會(啦|的)?$|撐得住)/.test(t)};}
const pick=L=>L[Math.floor(rnd()*L.length)];
// 自然追問：他守住界線就尊重並帶回工作；答應了不合理的事，問他是否清楚條件；說了隱私就不再深挖
function follow(q,a,p,fu){const r=read(a),press=["pick","push","doubt","chase"].includes(p.id);if(fu>=1)return null;if(r.mad)return pick(["抱歉，讓您不舒服了。我們回到工作上，這個職務您最想先了解的是什麼？","好，這題不談。我們看工作內容。"]);
  if(q.imp==="ot")return r.ask?"我們會看情況安排補休，細節人事會說明。如果臨時需要您留下來，您希望怎麼先溝通？":r.yes?"那加班費和補休的規定，您會想先弄清楚嗎？":"那如果真的很急，您會怎麼跟主管討論？";
  if(q.imp==="hard"||q.imp==="bias")return r.short?"可以多說一點嗎？我想聽您怎麼看。":r.work?"好，那有沒有一件做過的事，最能說明這一點？":press?"我聽得出來您不太認同。那您會怎麼讓我們放心？":"了解。那工作上，您會怎麼證明呢？";
  if(r.no)return press&&rnd()<.5?"這題很難回答嗎？我們只是想多了解一點。":"好，我了解，這題不用回答。那出勤和工作時間上，有沒有需要我們先知道的？";if(r.priv)return "謝謝您告訴我。那工作時間的安排，您有什麼想先確認的嗎？";return "我換個方式問。工作時間和出勤，您有什麼想先了解的？";}
const ack=()=>pick(["好，謝謝您。我們繼續。","了解，那我們回到工作上。","好的，接下來看下一題。"]);
// 結束後的建議。固定規則，不說對錯分數
function review(q,T){const r=read(T.map(t=>t.a).join("。")),good=[],next=[];if(r.no)good.push("您有清楚表達這題不方便回答，界線很明確。");if(r.work&&!r.short)good.push("您把話題帶回工作，讓對方得到真正需要的資訊。");if(r.ask)good.push("您有反問或確認條件，這在台灣面試裡是合理的。");if(!r.no&&!r.priv&&["mar","kid","fam","life"].includes(q.imp)&&!r.short)good.push("您沒有把私人細節說出來。");
  if(r.mad)next.push("不舒服是正常的。可以改用平穩的語氣：先說「這題我不方便回答」，再接一句跟工作有關的話。");if(r.priv)next.push("這題可以不用回答。說了私人資訊也沒有錯，只是下次可以選擇保留。");if(r.short)next.push("只說一兩個字，對方容易一直追問。可以加一句：「如果您想了解的是……，我可以說明。」");if(q.imp==="ot"&&r.yes&&!r.ask)next.push("答應之前，先問清楚加班怎麼申請、加班費或補休怎麼算。");if(!r.work&&!r.mad&&!r.short)next.push(`最後可以帶回工作。他真正想知道的，可能是「${q.aim}」。`);
  return {kind:KIND[q.imp][0],good,next,say:q.say,aim:q.aim,law:LAW[KIND[q.imp][1]]||""};}
return {Q,KIND,count,draw,read,follow,ack,review,get:id=>Q.find(x=>x.id===id)};})();
if(typeof module!=="undefined") module.exports=IMP;

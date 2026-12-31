// 正式面試的流程：開場、自我介紹、經歷、專業、過去經驗、情境、提問、結束。只管順序和銜接，不影響評分
const FLOW=(()=>{const X=typeof module!=="undefined"?require("./engine.js"):{rulerOf},shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
const NAME=["開場與自我介紹","工作經歷與背景","職務專業能力","過去經驗","工作情境討論","您的提問"];
const BACK=["exp","resume","att","thesis","culture","lead","stress","life","illegal","self","why","day"];
function stageOf(q,i){if(!q)return 0;if(q.st!==undefined)return i===0?0:q.st;if(q.c==="imp")return -1;if(i===0||q.c==="intro"&&i<1)return 0;if(q.c==="close"||q.en==="close")return 5;if(q.lang)return 2;const k=X.rulerOf(q).k;if(k==="exp")return ["exp","resume","thesis","intro"].includes(q.c)?1:3;if(BACK.includes(q.c)||q.c==="intro"||["weak","press","odd","pv"].includes(k))return k==="situ"?4:1;if(k==="situ")return 4;return 2;}
const fixed=x=>x.kind||x.gen||x.s||x.pw||x.tr||x.bs||x.cu||x.w||x.tn||x.lang||x.lim||["close","life"].includes(x.c);
// 七題以上時，四個主要階段都要有題目。換題時不能讓已經看到的能力變少
function mix(qs,all,comps,o){if(qs.length<7)return qs;const out=qs.slice(),used=new Set(qs.map(x=>x.id)),tp=new Set(qs.map(x=>x.tp).filter(Boolean)),cnt=()=>{const n={};out.forEach(q=>comps(q).forEach(c=>n[c]=(n[c]||0)+1));return n;};
  const P=o.shuffle(all.filter(x=>!fixed(x)&&!used.has(x.id)&&!["illegal","culture","lead","intro"].includes(x.c)&&(x.r==="both"||x.r===o.role)&&(!x.lv||(x.lv==="k")===o.k12)&&(!o.years||!x.ex||x.ex===(o.years==="none"?"n":"e"))));
  for(const st of [3,1,2,4]){if(out.some((q,i)=>i>0&&stageOf(q,i)===st))continue;const n=cnt(),have={};out.forEach((q,i)=>{const s=stageOf(q,i);have[s]=(have[s]||0)+1;});
    const at=out.map((q,i)=>i).filter(i=>i>0&&!fixed(out[i])&&!["culture","lead"].includes(out[i].c)&&have[stageOf(out[i],i)]>1);let ok=false;
    for(const strict of [true,false]){for(const i of at){const old=comps(out[i]),y=P.find(x=>stageOf(x,9)===st&&!(x.tp&&tp.has(x.tp))&&(!(out[i].d>=3)||x.d>=3)&&old.every(c=>n[c]>1||comps(x).includes(c))&&(!strict||comps(x).length>0));if(y){P.splice(P.indexOf(y),1);if(y.tp)tp.add(y.tp);out[i]={...y,...(out[i].own===undefined?{}:{own:out[i].own})};ok=true;break;}}if(ok)break;}}
  return out;}
const byStage=L=>L.map((x,i)=>[x,i]).sort((a,b)=>stageOf(a[0],9)-stageOf(b[0],9)||a[1]-b[1]).map(x=>x[0]);
// 依階段排好，再切成一段一段給不同委員。第一題和收尾不動
function order(qs,members,askers,sizes){if(qs.length<3)return qs.map(x=>({...x,own:askers?askers[0]:x.own}));const last=stageOf(qs[qs.length-1],9)===5,mid=byStage(qs.slice(1,last?-1:undefined)),tail=last?[qs[qs.length-1]]:[];
  if(!members)return [qs[0]].concat(mid,tail);
  // 全場只照階段往前走，不跳回去。每一段挑最適合問這幾題的委員，同一位不會隔一段又跳回來問
  const L=[qs[0]].concat(mid,tail),key=o=>members[o].key,out=[],left=askers.slice(0,Math.max(1,sizes.length)),need=mid.filter(x=>x.w).map(x=>members.findIndex(m=>m.key===x.w)).filter(o=>o>=0&&!left.includes(o));
  need.slice(0,Math.max(0,left.length-1)).forEach((o,i)=>{if(!left.includes(o))left[left.length-1-i]=o;});let at=0;
  sizes.forEach((n,si)=>{const seg=L.slice(at,at+n);at+=n;const o=si===0?askers[0]:left.filter(x=>x!==askers[0]&&!out.some(y=>y.own===x)).sort((a,b)=>seg.filter(x=>x.w===key(b)).length-seg.filter(x=>x.w===key(a)).length)[0];const own=o===undefined?out[out.length-1].own:o;seg.forEach(x=>out.push({...x,own}));});
  return out;}
const pick=L=>L[Math.floor(Math.random()*L.length)];
const HI={cold:"您好，請坐。",rush:"您好，請坐。今天時間比較緊湊，我們直接開始。",warm:"您好，請坐，謝謝您今天過來。路上還順利嗎？不用緊張，我們慢慢聊。"},SUR="陳林黃張李王吳劉蔡楊許鄭謝洪邱曾",GM=["志明","建宏","文正","俊傑","國維","家豪","信宏","明哲"],GF=["淑芬","雅文","怡君","美玲","以晴","佩珊","惠如","靜宜"];
const h32=s=>{let n=11;for(const c of String(s))n=(n*33+c.codePointAt(0))>>>0;return n;};
const fname=(title,sex)=>{const n=h32(title);return SUR[n%SUR.length]+(sex==="男"?GM:GF)[(n>>>5)%8];};   // 虛構姓名，同一個職稱固定
const mins=n=>Math.max(10,Math.round(n*3.2/5)*5);
const greet=(p,title,sex,n)=>`${HI[p.id]||"您好，請坐，謝謝您今天過來。"}我是${title==="面試官"?"今天的面試主管":title}，敝姓${fname(title,sex)[0]}。`+(n>1?`今天有 ${n} 位委員一起和您面談。`:"");
const agenda=n=>`今天大約 ${mins(n)} 分鐘。會先請您自我介紹，再聊您的經歷、專業和工作上的情境，${n>=5?"最後留時間給您發問。":""}題目聽不清楚，隨時可以請我們再說一次。`;
const T={1:["謝謝您的介紹。接下來想多了解您的經歷。","好，我們從您的背景聊起。"],2:["接著談談工作上的專業。","再來是跟這份工作直接有關的問題。"],3:["接下來，想聽聽您實際做過的事。","我想請您談一次真實的經驗。"],4:["接下來是工作上會遇到的狀況，請說說您會怎麼做。","我們來討論一個工作情境。"],5:["我們這邊的問題差不多了。","最後，留一點時間給您。"]};
const move=st=>T[st]?pick(T[st]):"";
const BYE=p=>p.id==="cold"||p.id==="rush"?"今天的面試到這裡。謝謝您過來，後續由承辦人和您聯絡。":"今天的面試就到這裡。謝謝您撥時間過來，也謝謝您的分享。後續會由承辦人和您聯絡，回去路上小心。";
return {NAME,stageOf,mix,order,greet,agenda,move,BYE,fname,mins};})();
if(typeof module!=="undefined") module.exports=FLOW;

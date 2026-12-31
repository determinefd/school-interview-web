// 視訊面試室：會眨眼、呼吸、點頭、低頭記錄的虛擬主管。畫面用程式即時繪製，是虛構人物，沒有使用任何真人照片
const ROOM=(()=>{const hash=s=>{let n=7;for(const c of String(s))n=(n*31+c.codePointAt(0))>>>0;return n;},TAU=Math.PI*2;
const SKIN=[["#f3d3bb","#dba888","#b67c5e"],["#eec8ab","#d39c78","#a96f50"],["#e3b592","#c48a65","#956043"]],HAIR=[["#2a2523","#4a403b","#15110f"],["#33302f","#5b5550","#1b1918"],["#6f6d6c","#a3a09d","#484645"]],SUIT=[["#27364a","#35485f","#192434"],["#33363d","#474b54","#212329"],["#3b2f3b","#524252","#271e27"],["#24423f","#335954","#162b29"]],TIE=["#7a2f38","#2f5a7a","#5a5f73","#80632f"];
// 同一個職位名稱每次長相相同；性別和聲音一致
function look(name,sex){const n=hash(name),old=/(校長|院長|處長|主任|教授|所長)/.test(name);return {f:sex==="女",skin:SKIN[n%3],hair:HAIR[old&&n%5<2&&sex!=="女"?2:old&&n%2?1:n%2],suit:SUIT[(n>>>3)%4],tie:TIE[(n>>>5)%4],style:(n>>>7)%3,glass:(n>>>9)%5<2,old,jaw:((n>>>11)%7-3)*.9,eye:((n>>>13)%5-2)*.35,brow:(n>>>15)%3,bg:(n>>>17)%3};}
let P=null,cv=null,cx=null,raf=0,mode="idle",lv=0,want=0,shown=0,seed=0,t0=0,nod=0,noteT=0,wave=null,wc=null,hist=[],bgc=null,still=false,off=[],real=0;
const noise=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.1)*.3+Math.sin(t*4.3+s*.7)*.2;
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
// 背景：失焦的辦公室。先畫很小再放大，不必用濾鏡，舊手機也能跑
function backdrop(k){const s=document.createElement("canvas");s.width=48;s.height=48;const c=s.getContext("2d"),g=c.createLinearGradient(0,0,48,48),W=[["#8fa3ad","#4d606b"],["#a59f94","#5d574f"],["#8d9aa8","#454f5c"]][k];g.addColorStop(0,W[0]);g.addColorStop(1,W[1]);c.fillStyle=g;c.fillRect(0,0,48,48);
  c.fillStyle="rgba(236,244,247,.75)";c.fillRect(1,3,11,24);c.fillStyle="rgba(120,140,150,.6)";c.fillRect(6,3,1,24);c.fillStyle="rgba(60,48,38,.55)";c.fillRect(35,2,13,34);
  for(let r=0;r<4;r++)for(let i=0;i<6;i++){c.fillStyle=["rgba(150,96,70,.7)","rgba(70,96,120,.7)","rgba(196,186,160,.7)","rgba(80,110,90,.7)"][(r*3+i+k)%4];c.fillRect(36+i*2,4+r*8,1.6,5+(i+r)%2);}
  c.fillStyle="rgba(58,96,66,.7)";c.beginPath();c.arc(29,30,4,0,TAU);c.fill();return s;}
function draw(c,W,H,t){const p=P,s=Math.max(W/600,H/560),b=still?0:Math.sin(t*1.25)*1.6;c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=true;c.drawImage(bgc,0,0,W,H);c.fillStyle="rgba(14,24,32,.2)";c.fillRect(0,0,W,H);
  c.setTransform(s,0,0,s,W/2-300*s,H-560*s);const S0=p.skin,Hc=p.hair,U=p.suit;
  // 頭的動作
  const talk=mode==="talk",note=mode==="note",e=still?0:1,nd=nod>0?Math.sin((1-nod)*Math.PI*2)*5*nod:0;
  const hx=e*(noise(t*.45,seed)*(talk?4.2:2.4)),hy=e*(noise(t*.6,seed+3)*(talk?2.8:1.4)+shown*1.6)+nd+(note?9:0),tilt=e*noise(t*.38,seed+9)*(talk?.026:.014);
  const headT=()=>{c.translate(300+hx,356+hy);c.rotate(tilt);c.scale(1.15,1.13);c.translate(-300,-340);};
  // 後面的頭髮要在衣服後面
  let g;c.save();headT();g=c.createLinearGradient(200,120,400,380);g.addColorStop(0,Hc[1]);g.addColorStop(.4,Hc[0]);g.addColorStop(1,Hc[2]);c.fillStyle=g;
  if(p.f){c.beginPath();c.moveTo(300,96);if(p.style===0){c.bezierCurveTo(178,92,190,250,196,330);c.bezierCurveTo(200,372,232,384,250,366);c.lineTo(350,366);c.bezierCurveTo(368,384,400,372,404,330);c.bezierCurveTo(410,250,422,92,300,96);}else if(p.style===1){c.bezierCurveTo(176,90,184,260,180,360);c.bezierCurveTo(178,416,214,436,236,420);c.lineTo(364,420);c.bezierCurveTo(386,436,422,416,420,360);c.bezierCurveTo(416,260,424,90,300,96);}else{c.bezierCurveTo(192,94,206,220,214,290);c.lineTo(386,290);c.bezierCurveTo(394,220,408,94,300,96);}c.fill();}
  c.restore();
  // 肩膀與外套
  g=c.createLinearGradient(90,400,520,560);g.addColorStop(0,U[1]);g.addColorStop(.5,U[0]);g.addColorStop(1,U[2]);const sw=p.f?0:18;
  c.fillStyle=g;c.beginPath();c.moveTo(48-sw,580);c.bezierCurveTo(58-sw,482+b,96-sw,446+b,176,426+b);c.lineTo(250,396+b);c.lineTo(350,396+b);c.lineTo(424,426+b);c.bezierCurveTo(504+sw,446+b,542+sw,482+b,552+sw,580);c.closePath();c.fill();
  c.strokeStyle="rgba(0,0,0,.28)";c.lineWidth=2;c.beginPath();c.moveTo(142-sw,580);c.quadraticCurveTo(150-sw,520,134-sw,486+b);c.moveTo(458+sw,580);c.quadraticCurveTo(450+sw,520,466+sw,486+b);c.stroke();
  // 襯衫
  c.fillStyle="#f1f4f6";c.beginPath();c.moveTo(246,398+b);c.lineTo(300,p.f?520:560);c.lineTo(354,398+b);c.closePath();c.fill();g=c.createLinearGradient(246,0,354,0);g.addColorStop(0,"rgba(110,125,140,.35)");g.addColorStop(.5,"rgba(255,255,255,0)");g.addColorStop(1,"rgba(80,95,110,.45)");c.fillStyle=g;c.fill();
  // 脖子
  g=c.createLinearGradient(250,0,350,0);g.addColorStop(0,S0[1]);g.addColorStop(.45,S0[0]);g.addColorStop(1,S0[2]);c.fillStyle=g;const nw=p.f?35:44;c.beginPath();c.moveTo(300-nw+hx*.4,340);c.bezierCurveTo(300-nw,380,296-nw,396+b,262-(p.f?0:6),412+b);c.quadraticCurveTo(300,p.f?462+b:438+b,338+(p.f?0:6),412+b);c.bezierCurveTo(304+nw,396+b,300+nw,380,300+nw+hx*.4,330);c.closePath();c.fill();
  g=c.createLinearGradient(0,338,0,398);g.addColorStop(0,"rgba(70,36,22,.55)");g.addColorStop(1,"rgba(70,36,22,0)");c.fillStyle=g;c.fill();
  if(!p.f){// 領子與領帶
    c.fillStyle=p.tie;c.beginPath();c.moveTo(289,430+b);c.lineTo(311,430+b);c.lineTo(306,452+b);c.lineTo(322,580);c.lineTo(278,580);c.lineTo(294,452+b);c.closePath();c.fill();c.fillStyle="rgba(255,255,255,.12)";c.beginPath();c.moveTo(294,452+b);c.lineTo(300,452+b);c.lineTo(296,580);c.lineTo(278,580);c.closePath();c.fill();
    c.fillStyle="#fafcfd";c.strokeStyle="rgba(90,105,120,.5)";c.lineWidth=1.2;c.beginPath();c.moveTo(252,400+b);c.lineTo(298,432+b);c.lineTo(272,458+b);c.closePath();c.fill();c.stroke();c.beginPath();c.moveTo(348,400+b);c.lineTo(302,432+b);c.lineTo(328,458+b);c.closePath();c.fill();c.stroke();}
  // 翻領
  for(const d of [-1,1]){c.save();c.translate(300,0);c.scale(d,1);g=c.createLinearGradient(30,400,120,560);g.addColorStop(0,d<0?U[1]:U[0]);g.addColorStop(1,U[2]);c.fillStyle=g;c.strokeStyle="rgba(0,0,0,.35)";c.lineWidth=1.4;c.beginPath();c.moveTo(50,396+b);c.lineTo(94,430+b);c.lineTo(84,462+b);c.lineTo(100,470+b);c.lineTo(12,p.f?560:590);c.lineTo(p.f?4:10,p.f?516:560);c.closePath();c.fill();c.stroke();c.restore();}
  // 頭：以下半跟著轉動
  c.save();headT();const j=p.jaw,fw=p.f?77:83;
  // 耳朵
  for(const d of [-1,1]){c.fillStyle=d<0?S0[1]:S0[2];c.beginPath();c.ellipse(300+d*(fw+3),246,10,20,d*.12,0,TAU);c.fill();c.strokeStyle="rgba(120,64,44,.45)";c.lineWidth=1.6;c.beginPath();c.arc(300+d*(fw+4),244,8,d<0?1.6:-1.3,d<0?4.6:1.6);c.stroke();}
  // 臉
  const face=()=>{c.beginPath();c.moveTo(300-fw,220);c.bezierCurveTo(300-fw-3,272,300-fw+9+j,304,262-j*.6,338);c.bezierCurveTo(280,357,320,357,338+j*.6,338);c.bezierCurveTo(300+fw-9-j,304,300+fw+3,272,300+fw,220);c.bezierCurveTo(300+fw,118,300-fw,118,300-fw,220);c.closePath();};
  g=c.createRadialGradient(272,206,14,300,240,140);g.addColorStop(0,S0[0]);g.addColorStop(.58,S0[0]);g.addColorStop(.86,S0[1]);g.addColorStop(1,S0[2]);c.fillStyle=g;c.beginPath();c.ellipse(300,196,fw-1.5,78,0,0,TAU);c.fill();face();c.fill();c.save();face();c.clip();
  g=c.createLinearGradient(300,0,392,0);g.addColorStop(0,"rgba(120,62,40,0)");g.addColorStop(1,"rgba(92,46,30,.4)");c.fillStyle=g;c.fillRect(200,100,200,270);
  for(const d of [-1,1]){g=c.createRadialGradient(300+d*46,272,2,300+d*46,272,30);g.addColorStop(0,p.f?"rgba(214,108,92,.26)":"rgba(196,104,84,.15)");g.addColorStop(1,"rgba(214,108,92,0)");c.fillStyle=g;c.fillRect(200,230,200,90);
    g=c.createRadialGradient(300+d*34,222,3,300+d*34,226,27);g.addColorStop(0,"rgba(112,60,42,.3)");g.addColorStop(1,"rgba(112,60,42,0)");c.fillStyle=g;c.fillRect(200,190,200,64);}
  if(!p.f){g=c.createRadialGradient(300,326,16,300,316,64);g.addColorStop(0,"rgba(70,62,62,.18)");g.addColorStop(1,"rgba(70,62,62,0)");c.fillStyle=g;c.fillRect(220,280,160,80);}
  g=c.createLinearGradient(0,330,0,356);g.addColorStop(0,"rgba(90,46,30,0)");g.addColorStop(1,"rgba(90,46,30,.32)");c.fillStyle=g;c.fillRect(220,330,160,30);
  g=c.createLinearGradient(0,128,0,186);g.addColorStop(0,"rgba(60,34,24,.42)");g.addColorStop(1,"rgba(60,34,24,0)");c.fillStyle=g;c.fillRect(200,110,200,80);c.restore();
  // 眼睛
  const bk=still?0:blink(t),gz=note?5.5:0,gx=e*noise(t*.33,seed+5)*1.7+(note?-3:0),open=(1-bk)*(note?.62:1);
  for(const d of [-1,1]){const x=300+d*34,y=228,w=17,ho=(p.f?8.4:7.2)+p.eye,o=ho*open;
    c.save();c.beginPath();c.moveTo(x-w,y+1.5);c.quadraticCurveTo(x-2*d,y-o*1.55,x+w,y+.5);c.quadraticCurveTo(x+1,y+o*1.02,x-w,y+1.5);c.closePath();c.fillStyle="#f6f1ec";c.fill();c.clip();c.fillStyle="rgba(80,46,34,.3)";c.fillRect(x-20,y-13,40,7);
    g=c.createRadialGradient(x+gx,y+gz-.5,1,x+gx,y+gz-.5,7.6);g.addColorStop(0,"#120b08");g.addColorStop(.42,"#1b110c");g.addColorStop(.5,"#54331f");g.addColorStop(.92,"#382012");g.addColorStop(1,"#1c100a");c.fillStyle=g;c.beginPath();c.arc(x+gx,y+gz-.5,7.6,0,TAU);c.fill();c.fillStyle="rgba(255,255,255,.92)";c.beginPath();c.arc(x+gx-2.6,y+gz-3.2,1.9,0,TAU);c.fill();c.restore();
    c.strokeStyle="#2b1a14";c.lineCap="round";c.lineWidth=p.f?3:2.3;c.beginPath();c.moveTo(x-w,y+1.5);c.quadraticCurveTo(x-2*d,y-o*1.55+(open<.2?3:0),x+w,y+.5);c.stroke();if(p.f&&open>.3){c.lineWidth=2;c.beginPath();c.moveTo(x+d*w,y+.5);c.lineTo(x+d*(w+4),y-3);c.stroke();}
    c.strokeStyle="rgba(116,64,46,.55)";c.lineWidth=1.3;c.beginPath();c.moveTo(x-w+2,y-7);c.quadraticCurveTo(x-d,y-o*1.5-6.5,x+w-2,y-7);c.stroke();c.strokeStyle="rgba(116,64,46,.3)";c.beginPath();c.moveTo(x-w+4,y+9);c.quadraticCurveTo(x,y+13,x+w-4,y+8);c.stroke();
    if(p.old){c.strokeStyle="rgba(120,70,50,.28)";c.lineWidth=1;for(const k of [-3,2,7]){c.beginPath();c.moveTo(x+d*(w+5),y+k*.7);c.lineTo(x+d*(w+13),y+k*1.5);c.stroke();}}
    // 眉毛
    const by=205-(talk?shown*2.2:0)+(p.brow-1)*1.2+(note?2:0);c.fillStyle=p.old&&Hc===HAIR[2]?"#5b534e":"#33261f";c.globalAlpha=.88;c.beginPath();c.moveTo(x-d*17,by+4);c.quadraticCurveTo(x,by-(p.f?4.5:3),x+d*22,by+1.5);c.quadraticCurveTo(x+d*2,by+(p.f?.6:3.4),x-d*16,by+(p.f?7:9));c.closePath();c.fill();c.globalAlpha=1;}
  // 鼻子
  g=c.createLinearGradient(288,0,316,0);g.addColorStop(0,"rgba(130,74,52,.1)");g.addColorStop(.42,"rgba(255,240,226,.36)");g.addColorStop(1,"rgba(116,62,42,.3)");c.fillStyle=g;c.beginPath();c.moveTo(293,214);c.quadraticCurveTo(291,250,285,270);c.quadraticCurveTo(300,282,315,270);c.quadraticCurveTo(309,250,307,214);c.closePath();c.fill();
  c.strokeStyle="rgba(122,62,44,.4)";c.lineWidth=1.6;c.beginPath();c.moveTo(283,269);c.quadraticCurveTo(281,276,288,277);c.moveTo(317,269);c.quadraticCurveTo(319,276,312,277);c.stroke();c.fillStyle="rgba(84,36,26,.6)";c.beginPath();c.ellipse(292,276.5,4,2,.15,0,TAU);c.ellipse(308,276.5,4,2,-.15,0,TAU);c.fill();
  c.strokeStyle="rgba(122,66,48,"+(p.old?.2:.09)+")";c.lineWidth=1.7;c.beginPath();c.moveTo(278,272);c.quadraticCurveTo(264,286,262,304);c.moveTo(322,272);c.quadraticCurveTo(336,286,338,304);c.stroke();
  // 嘴巴：張開的程度跟著聲音
  const m=talk?shown:0,mw=22+(talk?noise(t*5,seed)*2.2:0)+(mode==="smile"?4:0)-m*2.5,my=306,op=m*13,cu=mode==="smile"?3:.8,lip=p.f?["#b85a55","#d17b72"]:["#a8675a","#bd8071"];
  if(op>.8){c.fillStyle="#3b1210";c.beginPath();c.moveTo(300-mw,my-cu*.4);c.quadraticCurveTo(300,my-3-op*.18,300+mw,my-cu*.4);c.quadraticCurveTo(300,my+op*1.75,300-mw,my-cu*.4);c.fill();c.save();c.clip();c.fillStyle="#f4efe8";rr(c,300-mw*.72,my-6,mw*1.44,6.5+op*.12,3);c.fill();c.fillStyle="#a3453f";c.beginPath();c.ellipse(300,my+op*1.1+3,mw*.5,op*.42,0,0,TAU);c.fill();c.restore();}
  c.fillStyle=lip[0];c.beginPath();c.moveTo(300-mw-2,my-cu*.5);c.quadraticCurveTo(290,my-7.5,300,my-4.6);c.quadraticCurveTo(310,my-7.5,300+mw+2,my-cu*.5);c.quadraticCurveTo(300,my-.6-op*.2,300-mw-2,my-cu*.5);c.fill();
  c.fillStyle=lip[1];c.beginPath();c.moveTo(300-mw,my);c.quadraticCurveTo(300,my+op*1.75+cu*.6,300+mw,my);c.quadraticCurveTo(300,my+op*1.75+(p.f?15:12)+cu,300-mw,my);c.fill();c.fillStyle="rgba(255,235,228,.28)";c.beginPath();c.ellipse(298,my+op*.88+(p.f?5.4:4.4),9,1.7,0,0,TAU);c.fill();
  if(op<=.8){c.strokeStyle="rgba(84,30,26,.75)";c.lineWidth=1.6;c.beginPath();c.moveTo(300-mw-1,my-cu*.5);c.quadraticCurveTo(300,my+cu,300+mw+1,my-cu*.5);c.stroke();}
  // 前面的頭髮
  g=c.createLinearGradient(230,96,380,240);g.addColorStop(0,Hc[1]);g.addColorStop(.45,Hc[0]);g.addColorStop(1,Hc[2]);c.fillStyle=g;c.beginPath();
  if(p.f){c.moveTo(300,94);c.bezierCurveTo(212,90,206,170,212,246);c.bezierCurveTo(222,214,230,188,250,172);c.bezierCurveTo(286,164,318,150,334,136);c.bezierCurveTo(346,166,372,184,388,246);c.bezierCurveTo(396,170,390,90,300,94);}
  else if(p.style===0){c.moveTo(214,226);c.bezierCurveTo(196,140,236,92,304,92);c.bezierCurveTo(372,92,404,140,386,226);c.lineTo(380,196);c.bezierCurveTo(374,170,360,160,338,154);c.bezierCurveTo(306,162,270,160,246,152);c.bezierCurveTo(228,164,222,180,220,198);c.closePath();}
  else if(p.style===1){c.moveTo(214,226);c.bezierCurveTo(196,136,240,88,308,92);c.bezierCurveTo(376,94,404,142,386,226);c.lineTo(381,192);c.bezierCurveTo(378,164,352,146,318,142);c.bezierCurveTo(280,142,238,152,220,196);c.closePath();}
  else{c.moveTo(214,226);c.bezierCurveTo(198,146,236,98,300,98);c.bezierCurveTo(364,98,402,146,386,226);c.lineTo(381,190);c.bezierCurveTo(364,152,336,136,300,136);c.bezierCurveTo(264,136,236,152,219,190);c.closePath();}
  c.fill();c.save();c.clip();c.lineWidth=1.3;for(let i=0;i<26;i++){const x=206+i*7.6;c.strokeStyle=i%3?"rgba(255,255,255,.055)":"rgba(0,0,0,.2)";c.beginPath();c.moveTo(300+(x-300)*.35,90);c.quadraticCurveTo(x,120,x+(x-300)*.12,250);c.stroke();}g=c.createRadialGradient(272,122,4,272,122,56);g.addColorStop(0,"rgba(255,255,255,.17)");g.addColorStop(1,"rgba(255,255,255,0)");c.fillStyle=g;c.fillRect(200,80,200,100);c.restore();
  if(p.glass){c.strokeStyle="rgba(28,30,36,.92)";c.lineWidth=2.6;for(const d of [-1,1]){rr(c,300+d*35-24,212,48,33,11);c.fillStyle="rgba(210,232,244,.1)";c.fill();c.stroke();c.beginPath();c.moveTo(300+d*59,222);c.lineTo(300+d*(fw+4),226);c.stroke();}c.beginPath();c.moveTo(289,224);c.quadraticCurveTo(300,219,311,224);c.stroke();}
  c.restore();
  // 畫面整體的光
  c.setTransform(1,0,0,1,0,0);g=c.createLinearGradient(0,H*.6,0,H);g.addColorStop(0,"rgba(8,16,24,0)");g.addColorStop(1,"rgba(8,16,24,.62)");c.fillStyle=g;c.fillRect(0,0,W,H);}
let bn=2;function blink(t){if(t>bn+.17){bn=t+2.2+Math.random()*3.4;}const x=(t-bn)/.17;return x>0&&x<1?Math.sin(x*Math.PI):0;}
// 沒有真的音量可用時，依說話節奏推估
function pace(t){const w=Math.sin(t*2.1)+Math.sin(t*3.7+1);return w<-1.25?0:Math.max(0,.42+.4*Math.sin(t*25)+.24*Math.sin(t*15.3+2));}
function bars(t){if(!wc)return;const W=wave.width,H=wave.height,n=36,on=mode==="talk"||mode==="hear";hist.push(on?shown:0);if(hist.length>n)hist.shift();wc.clearRect(0,0,W,H);wc.fillStyle=mode==="hear"?"#ffb4a4":"#7fd6d2";const w=W/n;for(let i=0;i<n;i++){const v=hist[hist.length-n+i]||0,h0=Math.max(2,v*H*.92);wc.globalAlpha=.35+.65*i/n;wc.fillRect(i*w+w*.22,(H-h0)/2,w*.56,h0);}wc.globalAlpha=1;}
let last=0;function loop(ms){raf=requestAnimationFrame(loop);if(ms-last<30||document.hidden||!cx)return;const dt=Math.min(.1,(ms-last)/1000);last=ms;const t=(ms-t0)/1000;
  if(mode==="talk")want=Date.now()-real<260?lv:pace(t);else if(mode==="hear")want=Date.now()-real<400?lv:.05;else want=0;
  shown+=(want-shown)*Math.min(1,dt*22);if(nod>0)nod=Math.max(0,nod-dt*.9);if(mode==="hear"&&!still&&nod===0&&Math.random()<dt*.16)nod=1;
  draw(cx,cv.width,cv.height,t);bars(t);}
function size(){if(!cv)return;const r=cv.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);if(r.width<10)return;cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);if(wave){wave.width=216;wave.height=36;}}
function person(name,sex){const k=name+sex;if(P&&P.k===k)return;P=look(name,sex);P.k=k;seed=hash(name)%50;bgc=backdrop(P.bg);}
function start(c,w){stop();cv=c;cx=c.getContext("2d");wave=w||null;wc=w?w.getContext("2d"):null;still=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches);t0=performance.now();hist=[];if(!P)person("面試官","女");setTimeout(size,0);window.addEventListener("resize",size);raf=requestAnimationFrame(loop);}
function stop(){cancelAnimationFrame(raf);raf=0;cx=null;cv=null;wc=null;window.removeEventListener("resize",size);}
// 其他委員的小頭像
function thumb(name,sex,w=96,hh=96){const c=document.createElement("canvas");c.width=w;c.height=hh;const k=[P,bgc,mode,seed,still,shown];P=look(name,sex);bgc=backdrop(P.bg);mode="idle";seed=hash(name)%50;still=true;shown=0;draw(c.getContext("2d"),w,hh,1);[P,bgc,mode,seed,still,shown]=k;return c;}
return {start,stop,person,thumb,look,mode(m){mode=m;if(m==="note")noteT=Date.now();},get now(){return mode;},level(x){lv=Math.max(0,Math.min(1,x));real=Date.now();},nod(){if(!still)nod=1;}};})();

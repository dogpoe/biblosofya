/* TEMPORARY new-year theme: crystal snow on the library page only (not while reading). */
(()=>{const lib=document.getElementById("library"),rd=document.getElementById("reader");
  if(matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  const c=document.createElement("canvas");c.id="kar";c.setAttribute("aria-hidden","true");c.style.cssText="position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:5";lib.append(c);
  const x=c.getContext("2d");let W=0,H=0,fl=[],last=0;
  // one six-armed crystal, drawn once per colour and then stamped
  const kristal=renk=>{const s=document.createElement("canvas");s.width=s.height=64;const g=s.getContext("2d");g.translate(32,32);g.strokeStyle=renk;g.lineWidth=3.4;g.lineCap="round";
    for(let i=0;i<6;i++){g.beginPath();g.moveTo(0,0);g.lineTo(0,-29);g.moveTo(0,-13);g.lineTo(-8,-20);g.moveTo(0,-13);g.lineTo(8,-20);g.moveTo(0,-21);g.lineTo(-5,-26);g.moveTo(0,-21);g.lineTo(5,-26);g.stroke();g.rotate(Math.PI/3)}return s};
  const gunduz=kristal("rgba(86,146,200,.9)"),gece=kristal("rgba(255,255,255,.92)");
  const yeni=y=>({x:Math.random()*W,y:y===undefined?Math.random()*H:y,r:8+Math.random()*12,v:18+Math.random()*30,a:Math.random()*6.28,d:(Math.random()-.5)*1.2,t:Math.random()*6.28});
  const olc=()=>{const d=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*d;c.height=H*d;x.setTransform(d,0,0,d,0,0);fl=Array.from({length:Math.min(60,Math.round(W*H/18000))},()=>yeni())};
  addEventListener("resize",olc);olc();
  const kare=t=>{requestAnimationFrame(kare);const dt=Math.min(.05,(t-last)/1000);last=t;if(!rd.hidden||lib.hidden)return;
    const im=document.documentElement.dataset.tema==="gece"?gece:gunduz;x.clearRect(0,0,W,H);
    for(let i=0;i<fl.length;i++){const p=fl[i];p.y+=p.v*dt;p.a+=p.d*dt;p.t+=dt;p.x+=Math.sin(p.t)*12*dt;if(p.y>H+20)fl[i]=yeni(-20);x.save();x.translate(p.x,p.y);x.rotate(p.a);x.drawImage(im,-p.r/2,-p.r/2,p.r,p.r);x.restore()}};
  requestAnimationFrame(kare)})();

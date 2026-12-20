/* Orman arka planı: gece/gündüz seçimi + sakin, derinlikli kar (yalnız kütüphane ekranında) */
(()=>{const h=document.documentElement,lib=document.getElementById("library"),rd=document.getElementById("reader");
  const arka=document.createElement("div");arka.id="arka";arka.setAttribute("aria-hidden","true");document.body.prepend(arka);
  const gece=()=>{h.classList.toggle("ormG",/dark/.test(getComputedStyle(h).colorScheme))};
  gece();new MutationObserver(gece).observe(h,{attributes:true,attributeFilter:["data-tema","data-kenar"]});
  try{matchMedia("(prefers-color-scheme:dark)").addEventListener("change",gece)}catch(e){}
  const c=document.createElement("canvas");c.id="kar";c.setAttribute("aria-hidden","true");arka.after(c);
  const x=c.getContext("2d");let W=0,H=0,fl=[],son=0,calis=false;
  // kar seviyeleri: [ad, hız çarpanı, yoğunluk çarpanı]; 0 = kapalı
  const SEV=window.KAR_SEV||[["Kar kapalı",0,0],["Çok sakin",.3,.35],["Sakin",1,1],["Orta",1.5,1.6],["Yoğun",2.2,2.4]];
  let sev=2;try{const v=parseInt(localStorage.getItem("karsev"));if(v>=0&&v<SEV.length)sev=v}catch(e){}
  const azalt=matchMedia("(prefers-reduced-motion:reduce)").matches;
  // yumuşak beyaz top: bir kez çizilir, sonra damgalanır
  const top=(a,sert)=>{const s=document.createElement("canvas");s.width=s.height=64;const g=s.getContext("2d"),r=g.createRadialGradient(32,32,0,32,32,32);
    r.addColorStop(0,"rgba(255,255,255,"+a+")");r.addColorStop(sert,"rgba(255,255,255,"+a*.65+")");r.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=r;g.fillRect(0,0,64,64);return s};
  // derinlik: uzak=küçük/yavaş/keskin/çok, yakın=büyük/hızlı/yumuşak/az
  const kat=[{s:top(.6,.5),r:[1.1,2.4],v:[10,18],b:1100},{s:top(.85,.55),r:[2.6,4.6],v:[22,34],b:3800},{s:top(.6,.25),r:[6,11],v:[48,70],b:19000}];
  const yeni=(k,y)=>({k,x:Math.random()*W,y:y===undefined?Math.random()*H:y,r:k.r[0]+Math.random()*(k.r[1]-k.r[0]),v:k.v[0]+Math.random()*(k.v[1]-k.v[0]),t:Math.random()*6.28,w:.3+Math.random()*.5});
  const ciz=dt=>{x.clearRect(0,0,W,H);const ol=Math.sqrt(Math.max(W,H)/900);
    for(const p of fl){if(dt){p.y+=p.v*SEV[sev][1]*dt;p.t+=dt*p.w*SEV[sev][1];p.x+=Math.sin(p.t)*p.k.v[0]*.5*SEV[sev][1]*dt;if(p.y>H+14)Object.assign(p,yeni(p.k,-14));if(p.x>W+14)p.x=-14;if(p.x<-14)p.x=W+14}
      const r=p.r*ol;x.drawImage(p.k.s,p.x-r,p.y-r,r*2,r*2)}};
  const olc=()=>{const D=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*D;c.height=H*D;x.setTransform(D,0,0,D,0,0);
    fl=[];for(const k of kat){const n=Math.min(Math.round(W*H/k.b*SEV[sev][2]),700);for(let i=0;i<n;i++)fl.push(yeni(k))}ciz(0)};
  const nt=document.getElementById("notes");
  const gorunur=()=>sev>0&&!document.hidden&&((!lib.hidden&&rd.hidden)||(nt&&!nt.hidden));   // kütüphane ya da Notlar açıkken (kitap okurken yok)
  const kare=t=>{if(!gorunur()){calis=false;return}requestAnimationFrame(kare);const dt=Math.min(.05,(t-son)/1000);son=t;ciz(dt)};
  const basla=()=>{if(azalt||calis||!gorunur())return;calis=true;son=performance.now();requestAnimationFrame(kare)};
  addEventListener("resize",olc);document.addEventListener("visibilitychange",basla);
  new MutationObserver(basla).observe(rd,{attributes:true,attributeFilter:["hidden"]});
  new MutationObserver(basla).observe(lib,{attributes:true,attributeFilter:["hidden"]});
  if(nt)new MutationObserver(basla).observe(nt,{attributes:true,attributeFilter:["hidden"]});
  // ayar kutusu: kar simgesine dokununca açılır (puan ver çubuğu gibi)
  const flake='<svg viewBox="0 0 24 24" aria-hidden="true">'+[0,60,120,180,240,300].map(r=>'<path transform="rotate('+r+' 12 12)" d="M12 12V2.6M12 6.6l-2.6-2M12 6.6l2.6-2"/>').join("")+'</svg>';
  const pop=document.createElement("div");pop.id="karPop";pop.hidden=true;pop.setAttribute("role","group");pop.setAttribute("aria-label","Kar yoğunluğu");
  pop.innerHTML='<div class="kptit">Kar</div><div class="kpsira"><button type="button" data-s="0" aria-label="Kar kapalı" class="kp0"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'+[1,2,3,4].map(i=>'<button type="button" data-s="'+i+'" aria-label="'+SEV[i][0]+'">'+flake+'</button>').join("")+'</div><div class="kpad" id="kpad"></div>';
  document.body.append(pop);
  const isaret=()=>{pop.querySelectorAll("button").forEach(b=>{const n=+b.dataset.s;b.classList.toggle("on",n>0&&n<=sev);b.classList.toggle("sec",n===sev);b.setAttribute("aria-pressed",n===sev)});document.getElementById("kpad").textContent=SEV[sev][0]};
  const konum=()=>{const b=document.getElementById("btnKar");if(!b)return;const r=b.getBoundingClientRect(),w=pop.offsetWidth;pop.style.top=Math.round(r.bottom+8)+"px";pop.style.left=Math.max(8,Math.min(innerWidth-w-8,Math.round(r.left+r.width/2-w/2)))+"px"};
  const kapat=()=>{pop.hidden=true;const b=document.getElementById("btnKar");if(b)b.setAttribute("aria-expanded","false")};
  window.karPop=()=>{if(!pop.hidden){kapat();return}isaret();pop.hidden=false;konum();const b=document.getElementById("btnKar");if(b)b.setAttribute("aria-expanded","true")};
  pop.addEventListener("click",e=>{const b=e.target.closest("button[data-s]");if(b)window.karDegis(+b.dataset.s)});
  document.addEventListener("pointerdown",e=>{if(!pop.hidden&&!e.target.closest("#karPop,#btnKar"))kapat()},true);
  document.addEventListener("keydown",e=>{if(e.key==="Escape")kapat()});addEventListener("resize",()=>{if(!pop.hidden)konum()});
  new MutationObserver(()=>{if(!gorunur())kapat()}).observe(rd,{attributes:true,attributeFilter:["hidden"]});
  window.karDegis=n=>{sev=n;try{localStorage.setItem("karsev",sev)}catch(e){}olc();basla();const b=document.getElementById("btnKar");if(b){b.dataset.sev=sev;b.title=b.ariaLabel="Kar: "+SEV[sev][0]}isaret();return SEV[sev][0]};
  window.karDegis(sev);
})();

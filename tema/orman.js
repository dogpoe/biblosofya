/* Orman arka planı: gece/gündüz seçimi + hava (kar, yağmur, bahar). Kütüphane ve Notlar ekranında; kitap okurken yok. */
/* Hava seçimi localStorage "hava" ("kar" varsayılan | "yagmur" | "bahar"); her havanın kendi ayarı: karsev, yagsev, baharsev. */
/* Kar ve yağmur burada, #kar tuvalinde çizilir. Bahar ayrı modülde (bahar.js, #bahar tuvali); burası yalnızca açıp kapatır. */
(()=>{const h=document.documentElement,lib=document.getElementById("library"),rd=document.getElementById("reader"),nt=document.getElementById("notes");
  const TURLER=["kar","yagmur","bahar"],ADLAR={kar:"Kar",yagmur:"Yağmur",bahar:"Bahar"},ANAHTAR={kar:"karsev",yagmur:"yagsev",bahar:"baharsev"};
  let rzT=0;let hava="kar";try{const v=localStorage.getItem("hava");if(TURLER.includes(v))hava=v}catch(e){}
  const arka=document.createElement("div");arka.id="arka";arka.setAttribute("aria-hidden","true");document.body.prepend(arka);
  h.dataset.hava=hava;const gece=()=>{const g=/dark/.test(getComputedStyle(h).colorScheme);if(g!==h.classList.contains("ormG")){h.classList.toggle("ormG",g);clearTimeout(rzT);rzT=setTimeout(()=>ruzgarUygula(),60)}};
  gece();new MutationObserver(gece).observe(h,{attributes:true,attributeFilter:["data-tema","data-kenar"]});
  try{matchMedia("(prefers-color-scheme:dark)").addEventListener("change",gece)}catch(e){}
  const c=document.createElement("canvas");c.id="kar";c.setAttribute("aria-hidden","true");arka.after(c);
  const x=c.getContext("2d");let W=0,H=0,fl=[],dr=[],sis=[],son=0,calis=false;
  // seviyeler: [ad, hız çarpanı, yoğunluk çarpanı]; 0 = kapalı
  const SEVLER={
    kar:window.KAR_SEV||[["Kar kapalı",0,0],["Çok sakin",.3,.35],["Sakin",1,1],["Orta",1.5,1.6],["Yoğun",2.2,2.4]],
    yagmur:[["Yağmur kapalı",0,0],["Çok sakin",.7,.35],["Sakin",.9,1],["Orta",1.15,1.6],["Yoğun",1.4,2.4]],
    bahar:[["Sabit resim",0,0],["Çok sakin",0,0],["Sakin",0,0],["Orta",0,0],["Yoğun",0,0]]   // bahar ayarlarının içeriği bahar.js'te
  };
  const sevOku=t=>{let v=2;try{const n=parseInt(localStorage.getItem(ANAHTAR[t]));if(n>=0&&n<5)v=n}catch(e){}return v};
  let sev=sevOku(hava),SEV=SEVLER[hava];
  const azalt=matchMedia("(prefers-reduced-motion:reduce)").matches;
  // yumuşak beyaz top: bir kez çizilir, sonra damgalanır
  const top=(a,sert)=>{const s=document.createElement("canvas");s.width=s.height=64;const g=s.getContext("2d"),r=g.createRadialGradient(32,32,0,32,32,32);
    r.addColorStop(0,"rgba(255,255,255,"+a+")");r.addColorStop(sert,"rgba(255,255,255,"+a*.55+")");r.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=r;g.fillRect(0,0,64,64);return s};
  // derinlik: uzak=küçük/yavaş/keskin/çok, yakın=büyük/hızlı/yumuşak/az
  const kat=[{s:top(.6,.5),r:[1.1,2.4],v:[10,18],b:1100},{s:top(.85,.55),r:[2.6,4.6],v:[22,34],b:3800},{s:top(.6,.25),r:[6,11],v:[48,70],b:19000}];
  const yeni=(k,y)=>({k,x:Math.random()*W,y:y===undefined?Math.random()*H:y,r:k.r[0]+Math.random()*(k.r[1]-k.r[0]),v:k.v[0]+Math.random()*(k.v[1]-k.v[0]),t:Math.random()*6.28,w:.3+Math.random()*.5});
  // yağmur: ince eğik çizgiler (iki hız katmanı) + vadide yavaş kayan sis
  const yeniD=y=>({x:Math.random()*(W+120),y:y===undefined?Math.random()*H:y,l:14+Math.random()*20,v:520+Math.random()*380,a:.18+Math.random()*.32,w:.6+Math.random()*.7});
  const cizY=dt=>{x.clearRect(0,0,W,H);const N=h.classList.contains("ormG"),col=N?"150,170,205":"235,240,245",dcol=N?"185,200,225":"235,242,250",sp=SEV[sev][1];
    for(const m of sis){if(dt){m.x+=m.v*dt*sp;if(m.x>W+m.r)m.x=-m.r;if(m.x<-m.r)m.x=W+m.r}
      const g=x.createRadialGradient(m.x,m.y,0,m.x,m.y,m.r);g.addColorStop(0,"rgba("+col+","+m.a+")");g.addColorStop(1,"rgba("+col+",0)");x.fillStyle=g;x.fillRect(m.x-m.r,m.y-m.r,m.r*2,m.r*2)}
    x.lineCap="round";for(const r of dr){if(dt){r.y+=r.v*dt*sp;r.x-=r.v*dt*sp*.16;if(r.y>H+40){r.y=-40;r.x=Math.random()*(W+120)}}
      x.strokeStyle="rgba("+dcol+","+r.a+")";x.lineWidth=r.w;x.beginPath();x.moveTo(r.x,r.y);x.lineTo(r.x+r.l*.16,r.y-r.l);x.stroke()}};
  const olcY=()=>{dr=[];const n=Math.min(Math.round(W*H/2080*SEV[sev][2]),650);for(let i=0;i<n;i++)dr.push(yeniD());
    sis=Array.from({length:7},(_,i)=>({x:Math.random()*W,y:H*(.45+Math.random()*.5),r:140+Math.random()*120,v:(4+Math.random()*8)*(i%2?1:-1),a:.10+Math.random()*.12}))};
  const ciz=dt=>{if(hava==="yagmur")return cizY(dt);x.clearRect(0,0,W,H);const ol=Math.sqrt(Math.max(W,H)/900);
    for(const p of fl){if(dt){p.y+=p.v*SEV[sev][1]*dt;p.t+=dt*p.w*SEV[sev][1];p.x+=Math.sin(p.t)*p.k.v[0]*.5*SEV[sev][1]*dt;if(p.y>H+14)Object.assign(p,yeni(p.k,-14));if(p.x>W+14)p.x=-14;if(p.x<-14)p.x=W+14}
      const r=p.r*ol;x.drawImage(p.k.s,p.x-r,p.y-r,r*2,r*2)}};
  const olc=()=>{const D=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;c.width=W*D;c.height=H*D;x.setTransform(D,0,0,D,0,0);
    fl=[];dr=[];sis=[];if(hava==="bahar")return;   // bahar kendi tuvalinde
    if(hava==="yagmur"){olcY();ciz(0);return}
    for(const k of kat){const n=Math.min(Math.round(W*H/k.b*SEV[sev][2]),700);for(let i=0;i<n;i++)fl.push(yeni(k))}ciz(0)};
  // kütüphane ya da Notlar açıkken (kitap okurken yok); bahar bu döngüde çizilmez
  const ekranda=()=>!document.hidden&&((!lib.hidden&&rd.hidden)||(nt&&!nt.hidden));
  const gorunur=()=>hava!=="bahar"&&sev>0&&ekranda();
  const kare=t=>{if(!gorunur()){calis=false;return}requestAnimationFrame(kare);const dt=Math.min(.05,(t-son)/1000);son=t;ciz(dt)};
  const basla=()=>{if(azalt||calis||!gorunur())return;calis=true;son=performance.now();requestAnimationFrame(kare)};
  addEventListener("resize",olc);document.addEventListener("visibilitychange",basla);
  new MutationObserver(basla).observe(rd,{attributes:true,attributeFilter:["hidden"]});
  new MutationObserver(basla).observe(lib,{attributes:true,attributeFilter:["hidden"]});
  if(nt)new MutationObserver(basla).observe(nt,{attributes:true,attributeFilter:["hidden"]});
  // rüzgâr (ağaç salınımı, tema/ruzgar.js): yağmurda ayarla artar (1-4); karda yalnız en şiddetli ayarda (hafif-orta);
  // bahar'da ayar kaç olursa olsun hep hafif; sabit resim / kapalı (ayar 0)'da yok. Kar bahar resimlerini kullanır.
  const ruzgarGucu=()=>sev<=0?0:hava==="yagmur"?sev:hava==="kar"?(sev===4?2:0):1;
  function ruzgarUygula(){try{const R=window.RUZGAR;if(!R)return;R.varyant({hava:hava==="yagmur"?"yagmur":"bahar",gece:h.classList.contains("ormG")});R.guc(ruzgarGucu())}catch(e){}}
  // simgeler (üst düğme seçili havayı gösterir; gece/gündüz düğmesiyle karışmasın diye güneş yok)
  const sv=ic=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+ic+'</svg>';
  const IKON={
    kar:sv([0,60,120,180,240,300].map(r=>'<path transform="rotate('+r+' 12 12)" d="M12 12V2.6M12 6.6l-2.6-2M12 6.6l2.6-2"/>').join("")),
    yagmur:sv('<path d="M12 3.2c3 3.8 5.2 6.6 5.2 9.4a5.2 5.2 0 0 1-10.4 0c0-2.8 2.2-5.6 5.2-9.4z"/>'),
    bahar:sv('<path d="M12 21v-8.5"/><path d="M12 14C8 14.2 5.3 11.8 5 7.8c4-.2 6.9 2 7 6.2z"/><path d="M12 12.2C12 8 14.4 4.8 19 4.4c.3 4.4-2.4 7.6-7 7.8z"/>')};
  const ISE=sv('<path d="M6 6l12 12M18 6L6 18"/>');
  const pop=document.createElement("div");pop.id="karPop";pop.hidden=true;pop.setAttribute("role","group");pop.setAttribute("aria-label","Hava");
  document.body.append(pop);
  const ad=()=>ADLAR[hava]+" · "+(sev>0?SEV[sev][0]:(hava==="bahar"?"sabit resim":"kapalı"));
  const yaz=()=>{   // açılır kutu: üstte hava türü, altta o havanın 4 ayarı
    pop.innerHTML='<div class="kptit">Hava</div><div class="hvtur" role="group" aria-label="Hava türü">'+TURLER.map(t=>'<button type="button" data-h="'+t+'" aria-pressed="'+(t===hava)+'" class="'+(t===hava?"sec":"")+'">'+IKON[t]+'<span>'+ADLAR[t]+'</span></button>').join("")+'</div>'+
      '<div class="kpsira"><button type="button" data-s="0" aria-label="'+ADLAR[hava]+(hava==="bahar"?" sabit resim":" kapalı")+'" class="kp0">'+ISE+'</button>'+[1,2,3,4].map(i=>'<button type="button" data-s="'+i+'" aria-label="'+ADLAR[hava]+" "+SEV[i][0]+'">'+IKON[hava]+'</button>').join("")+'</div><div class="kpad" id="kpad"></div>'};
  const isaret=()=>{pop.querySelectorAll("button[data-s]").forEach(b=>{const n=+b.dataset.s;b.classList.toggle("on",n>0&&n<=sev);b.classList.toggle("sec",n===sev);b.setAttribute("aria-pressed",n===sev)});const k=document.getElementById("kpad");if(k)k.textContent=ad()};
  const dugme=()=>{const b=document.getElementById("btnKar");if(!b)return;b.innerHTML=IKON[hava];b.dataset.sev=sev;b.dataset.hava=hava;b.title=b.ariaLabel="Hava: "+ad()};
  const konum=()=>{const b=document.getElementById("btnKar");if(!b)return;const r=b.getBoundingClientRect(),w=pop.offsetWidth;pop.style.top=Math.round(r.bottom+8)+"px";pop.style.left=Math.max(8,Math.min(innerWidth-w-8,Math.round(r.left+r.width/2-w/2)))+"px"};
  const kapat=()=>{pop.hidden=true;const b=document.getElementById("btnKar");if(b)b.setAttribute("aria-expanded","false")};
  window.karPop=()=>{if(!pop.hidden){kapat();return}yaz();isaret();pop.hidden=false;konum();const b=document.getElementById("btnKar");if(b)b.setAttribute("aria-expanded","true")};
  pop.addEventListener("click",e=>{const t=e.target.closest("button[data-h]");if(t){window.havaDegis(t.dataset.h);return}const b=e.target.closest("button[data-s]");if(b)window.karDegis(+b.dataset.s)});
  document.addEventListener("pointerdown",e=>{if(!pop.hidden&&!e.target.closest("#karPop,#btnKar"))kapat()},true);
  document.addEventListener("keydown",e=>{if(e.key==="Escape")kapat()});addEventListener("resize",()=>{if(!pop.hidden)konum()});
  new MutationObserver(()=>{if(!gorunur()&&!(hava==="bahar"&&ekranda()))kapat()}).observe(rd,{attributes:true,attributeFilter:["hidden"]});
  const baharaBildir=()=>{try{if(window.BAHAR&&window.BAHAR.etkin)window.BAHAR.etkin(hava==="bahar",sev)}catch(e){}};
  // seçili havanın ayarını değiştirir
  window.karDegis=n=>{sev=n;try{localStorage.setItem(ANAHTAR[hava],sev)}catch(e){}
    if(hava==="bahar"){try{if(window.baharDegis)window.baharDegis(n)}catch(e){}}else{olc();basla()}
    dugme();isaret();ruzgarUygula();return SEV[sev][0]};
  // havayı değiştirir (kar / yağmur / bahar); her havanın kendi ayarı korunur
  window.havaDegis=t=>{if(!TURLER.includes(t)||t===hava)return hava;hava=t;try{localStorage.setItem("hava",hava)}catch(e){}
    h.dataset.hava=hava;SEV=SEVLER[hava];sev=sevOku(hava);calis=false;olc();baharaBildir();basla();
    if(!pop.hidden){yaz();konum()}dugme();isaret();ruzgarUygula();return hava};
  olc();dugme();basla();
  // ruzgar.js ayrı bir dosya olarak sonra yüklenir: yüklendiğinde (load) kayıtlı hava ve ayara göre rüzgârı başlat
  if(document.readyState==="complete")setTimeout(ruzgarUygula,0);else addEventListener("load",()=>ruzgarUygula());
})();

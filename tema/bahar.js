/* ============================================================================
 * BibloSofya — Bahar Havası Arka Plan Modülü (cikti5/bahar.js)
 * ============================================================================
 * orman.js içindeki HAVA/KAR yapısına uyumlu, bağımsız Canvas 2D modülü.
 * - Gece/gündüz durumu: html.ormG sınıfı (data-tema / data-kenar / colorScheme
 *   veya doğrudan ormG sınıfı üzerinden algılanır).
 * - Yoğunluk seviyeleri: window.BAHAR_SEV || SEV (0..4, 0 = sabit resim).
 * - Hareket azaltma: prefers-reduced-motion: reduce etkinse animasyon durur ve
 *   tüm ayarlarda ayar 0 ile aynı sabit sahne çizicisi kullanılır.
 * - Pil dostu çizim: Ayar 0'da (ve hareket azaltma açıkken) animasyon döngüsü
 *   hiç çalışmaz (requestAnimationFrame = 0); sahne yalnızca bir kez (ve boyut
 *   veya gece/gündüz değişince bir kez daha) çizilir. Hareketli ayarlarda (1–4)
 *   damgalar başlangıçta bir kez çizilip drawImage ile damgalanır.
 * - Ekrana hiçbir yazı, ışık huzmesi, lens parlaması veya ekstra parıltı/kıvılcım
 *   çizilmez (gecedeki tek ışık hareketi renkli, yumuşak kayan yıldızlardır).
 *
 * AYARLAR (0 - 4):
 * ----------------
 * 0 — Sabit resim (hareketsiz, pil dostu):
 *     Animasyon döngüsü çalışmaz (requestAnimationFrame yok); sahne tek kare
 *     olarak çizilir.
 *     Gündüz: Ayar 1–2'deki sıcak sarı/kâğıt görünüm (mavi yok); güneş sabit
 *             konumda, ayar 1 parlaklığında sabit (nefes almadan); kelebek ve
 *             kuş yok.
 *     Gece  : Koyu bulutsuz gökyüzü, tam sayıda sabit yıldız (telefon 190,
 *             bilgisayar 265; yanıp sönmeden), ay üst gökyüzünde doğal sabit
 *             konumda, ay ışığı lekesi ayın altındaki ormanda sabit ve hafif
 *             (ayar 1 düzeyi). Kayan yıldız yok.
 *
 * 1 — Çok sakin:
 *     Gündüz: Sıcak sarı/kâğıt gökyüzü aynen kalır (mavi yok); yavaşça nefes
 *             alır gibi parlayıp sönen yumuşak sulu boya güneşi ve gökyüzünde
 *             1–2 uzak kuş silueti. Kelebek yok.
 *     Gece  : Berrak karanlık ve bulutsuz gökyüzünde tam yoğunlukta sulu boya
 *             yıldızlar (telefon 190, bilgisayar 265); soldan sağa hafif yay
 *             çizerek yavaşça ilerleyen ay (~63–70 sn görünür geçiş) ve ayı
 *             izleyen hafif ay ışığı lekesi; nadir geçen kayan yıldızlar
 *             (10–15 sn'de bir).
 *
 * 2 — Sakin:
 *     Gündüz: Sıcak sarı/kâğıt gökyüzü aynen kalır (mavi yok); güneş biraz daha
 *             parlak ve geniş; arka planda/uzakta ağır ağır uçan az sayıda
 *             derinlikli kelebek başlar; kelebeklerden daha az sayıda 2–3 kuş.
 *     Gece  : Aynı tam yoğunlukta sabit yıldızlar; ayı izleyen ay ışığı lekesi
 *             büyür; daha sık kayan yıldızlar (aynı anda en fazla 2).
 *
 * 3 — Orta:
 *     Gündüz: Gökyüzünün üst bölümüne hafif, açık, yumuşak bahar mavisi
 *             (sulu boya gök mavisi; kâğıt/bulut dokusu altından seçilir,
 *             ağaçlara inmeden ufka doğru yumuşakça söner, ~1,25 sn geçiş);
 *             daha parlak nefes alan güneş; 3 derinlik katmanlı daha fazla
 *             kelebek; kelebeklerden az sayıda kalacak biçimde 4–5 kuş.
 *     Gece  : Aynı tam yoğunlukta sabit yıldızlar (gökyüzü koyu kalır); daha
 *             geniş izleyen ay ışığı lekesi; sık ve çeşitli kayan yıldızlar
 *             (aynı anda en fazla 3, ara sıra ikili geçiş).
 *
 * 4 — Yoğun:
 *     Gündüz: Aynı açık bahar sabahı mavisi daha belirgin ve geniş (kâğıt dokusu
 *             görünür kalır; sarı sıcaklık yalnızca güneş çevresinde ve ufuk
 *             yakınında hafifçe kalır, ağaçlar korunur); en parlak nefes alan
 *             güneş; zengin derinlikli kelebekler; daha fazla tekil kuş ve ara
 *             sıra küçük bir kuş sürüsü (toplam kuş sayısı kelebeklerden az).
 *     Gece  : Aynı tam yoğunlukta sabit yıldızlar (gökyüzü koyu ve bulutsuz);
 *             en geniş izleyen ay ışığı lekesi; çok sık ama sakin, büyük/küçük
 *             ve yumuşak renkli kayan yıldızlar (aynı anda 3–4 tane görülebilir,
 *             ara sıra 2–3 yıldızlık küçük bir kayan yıldız yağmuru).
 * ============================================================================ */
(() => {
  "use strict";

  const h = document.documentElement;
  const lib = document.getElementById("library");
  const rd = document.getElementById("reader");

  // Arka plan katmanı (#arka) yoksa oluştur (orman.js ile aynı yapı)
  let arka = document.getElementById("arka");
  if (!arka) {
    arka = document.createElement("div");
    arka.id = "arka";
    arka.setAttribute("aria-hidden", "true");
    document.body.prepend(arka);
  }

  // Tuval (#bahar) oluştur veya var olanı kullan
  let c = document.getElementById("bahar");
  if (!c) {
    c = document.createElement("canvas");
    c.id = "bahar";
    c.setAttribute("aria-hidden", "true");
    arka.after(c);
  }
  const x = c.getContext("2d");

  // Gündüz bahar gökyüzü renk harmanlama katmanı (#baharGok):
  // #arka ile #bahar arasına yerleşir; mix-blend-mode: color ile kâğıt/bulut
  // parlaklık dokusunu %100 koruyarak sarı kâğıt tonunu açık gök mavisine çevirir.
  // Küçük (192x192) tek tuvaldir; yalnızca 1,25 sn geçiş sırasında güncellenir.
  let gok = document.getElementById("baharGok");
  if (!gok) {
    gok = document.createElement("canvas");
    gok.id = "baharGok";
    gok.setAttribute("aria-hidden", "true");
    c.before(gok);
  }
  gok.width = 192;
  gok.height = 192;
  gok.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;mix-blend-mode:color;display:none;";
  const gxCtx = gok.getContext("2d");

  // Bahar seviyeleri: [ad, hız/parlaklık çarpanı, yoğunluk çarpanı]; 0 = sabit resim
  const SEV = window.BAHAR_SEV || [
    ["Sabit resim", 0, 0],
    ["Çok sakin", 0.35, 0.35],
    ["Sakin", 0.75, 0.85],
    ["Orta", 1.15, 1.35],
    ["Yoğun", 1.55, 1.9],
  ];

  // Gece/gündüz tespiti (orman.js ile aynı mantık + doğrudan ormG desteği)
  const syncOrmG = () => {
    h.classList.toggle("ormG", /dark/.test(getComputedStyle(h).colorScheme));
  };
  if (h.hasAttribute("data-tema") || h.hasAttribute("data-kenar")) {
    syncOrmG();
  }
  const geceMi = () => h.classList.contains("ormG");

  let sev = 2;
  try {
    const v = parseInt(localStorage.getItem("baharsev"), 10);
    if (v >= 0 && v < SEV.length) sev = v;
  } catch (e) {}

  const mqAzalt = matchMedia("(prefers-reduced-motion: reduce)");
  let azalt = mqAzalt.matches;

  let W = 0;
  let H = 0;
  let D = 1;
  let zaman = 0;
  let son = 0;
  let calis = false;
  let rafId = 0;
  let sonGece = geceMi();

  // Sahne nesneleri
  let kelebekler = [];
  let kuslar = [];
  let suruSayac = 0;
  let yildizHavuz = [];
  let kayanlar = [];
  let kayanKuyrukBekleyen = [];
  let kayanSayac = 2.5;
  let yagmurSayac = 3.2;

  // Ay hareketi sabitleri (ekran geçişi: görünür ~63-70 sn, toplam geçiş 78 sn + 7 sn görünmez ara)
  const AY_GECIS = 78;
  const AY_BEKLE = 7;
  const AY_DONGU = AY_GECIS + AY_BEKLE;
  const AY_BAS_U = 0.20;   // Hareketli açılışta sol-üstte yumuşak ve dengeli başlangıç
  const AY_SABIT_U = 0.68; // Ayar 0 / sabit resim konumu: üst sağ-orta, üst çubuğun altında
  let ayFazOfset = AY_BAS_U * AY_GECIS;

  // Sabit resim <-> hareketli mod yumuşak başlangıç harmanı (0 -> 1 geçişinde ~0,85 sn)
  const HAREKET_KARIS_SURE = 0.85;
  const SABIT_YILDIZ_TIT = 0.80;
  let hareketKaris = 1;

  // Gündüz bahar gökyüzü mavisi yumuşak geçiş durumu (~1,25 sn)
  // p3: Ayar 3 üst gökyüzü katmanı (0..1), p4: Ayar 4 ek bahar sabahı katmanı (0..1)
  const MAVI_GECIS_SURE = 1.25;
  let maviP3 = 0;
  let maviP4 = 0;
  let maviBas3 = 0;
  let maviBas4 = 0;
  let maviHedef3 = 0;
  let maviHedef4 = 0;
  let maviGecis = 1;
  let gokSonP3 = -1;
  let gokSonP4 = -1;
  let gokSonYatay = null;

  // Deterministik hafif üreteç
  const makeRng = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smoothstep = (t) => {
    const u = clamp(t, 0, 1);
    return u * u * (3 - 2 * u);
  };
  const yatayMi = () => W >= 700 && W > H;

  // ==========================================================================
  // PİL DOSTU ÖN-ÇİZİMLİ DAMGALAR (her karede gradyan üretmemek için bir kez çizilir)
  // ==========================================================================
  const tuvalYap = (w, hPx) => {
    const t = document.createElement("canvas");
    t.width = w;
    t.height = hPx;
    return t;
  };

  // 0. Gündüz bahar gökyüzü mavisi damgaları (başlangıçta bir kez üretilir, kare başına 0 gradyan)
  // Renk seçimi: Gündüz arayüzünün sıcak turuncu-kahve tonlarına (#5A2E12, #7A3410, #F39A1F; ~25-35°)
  // bütünleyici olan yumuşak sulu boya gök mavisi (Serülean / Cerulean Sky, ~207°):
  // - Renk harmanlama katmanı (#baharGok, mix-blend-mode: color): #52A2E6 (82, 162, 230)
  // - Hafif sabah açıklığı katmanı (#bahar, source-over): #96CCF2 (150, 204, 242)
  const gokDamgaUret = (yatay) => {
    const N = 192;
    const renkA = tuvalYap(N, N);
    const renkB = tuvalYap(N, N);
    const havaA = tuvalYap(N, N);
    const havaB = tuvalYap(N, N);

    const gRA = renkA.getContext("2d");
    const gRB = renkB.getContext("2d");
    const gHA = havaA.getContext("2d");
    const gHB = havaB.getContext("2d");

    const idRA = gRA.createImageData(N, N);
    const idRB = gRB.createImageData(N, N);
    const idHA = gHA.createImageData(N, N);
    const idHB = gHB.createImageData(N, N);

    const aspect = yatay ? 1280 / 800 : 390 / 844;
    const sunX = 0.74;
    const sunY = yatay ? 0.17 : 0.13;

    // Dikey sönme: orman/ağaç çizgisine (dikey ~%68, yatay ~%56) inmeden yumuşakça sıfırlanır
    const yTop3 = yatay ? 0.04 : 0.08;
    const yEnd3 = yatay ? 0.51 : 0.62;
    const yTop4 = yatay ? 0.19 : 0.25;
    const yEnd4 = yatay ? 0.59 : 0.70;
    const sunR3 = yatay ? 0.24 : 0.19;
    const sunR4 = yatay ? 0.21 : 0.17;

    const rCol = 82, gCol = 162, bCol = 230;   // #52A2E6 — sulu boya gök mavisi (~207.6°)
    const rHav = 150, gHav = 204, bHav = 242;  // #96CCF2 — açık bahar sabahı tülü (~204.8°)

    for (let py = 0; py < N; py++) {
      const ny = (py + 0.5) / N;
      const vm3 = Math.pow(1 - smoothstep((ny - yTop3) / (yEnd3 - yTop3)), 1.15);
      const vm4 = Math.pow(1 - smoothstep((ny - yTop4) / (yEnd4 - yTop4)), 1.18);
      const dy = ny - sunY;

      for (let px = 0; px < N; px++) {
        const nx = (px + 0.5) / N;
        const dx = (nx - sunX) * aspect;
        const d2 = dx * dx + dy * dy;

        // Çok hafif organik sulu boya bulut/yıkama dalgalanması (±%4,5; düz boya hissini kırar)
        const yikama =
          1 +
          0.032 * Math.sin(nx * 4.8 + ny * 2.6 + 0.5) +
          0.022 * Math.cos(nx * 8.2 - ny * 5.4 + 1.9);

        // Güneş çevresinde yumuşak sıcak açıklık (sarı sıcaklık güneş etrafında korunur)
        const gunes3 = 1 - 0.42 * Math.exp(-d2 / (sunR3 * sunR3));
        const gunes4 = 1 - 0.36 * Math.exp(-d2 / (sunR4 * sunR4));

        const m3 = clamp(vm3 * yikama * gunes3, 0, 1);
        const m4 = clamp(vm4 * yikama * gunes4, 0, 1);

        // 1) Color-blend katmanı (#baharGok): Ayar 3 (0.82) -> Ayar 4 (0.98)
        const cA3 = m3 * 0.82;
        const cA4 = Math.max(cA3, m4 * 0.98);
        const cEx = cA3 >= 0.999 ? 0 : (cA4 - cA3) / (1 - cA3);

        // 2) İnce bahar sabahı açıklık katmanı (#bahar): Ayar 3 (0.12) -> Ayar 4 (0.24)
        const hA3 = m3 * 0.12;
        const hA4 = Math.max(hA3, m4 * 0.24);
        const hEx = hA3 >= 0.999 ? 0 : (hA4 - hA3) / (1 - hA3);

        const idx = (py * N + px) * 4;
        idRA.data[idx] = rCol; idRA.data[idx + 1] = gCol; idRA.data[idx + 2] = bCol;
        idRA.data[idx + 3] = Math.round(cA3 * 255);

        idRB.data[idx] = rCol; idRB.data[idx + 1] = gCol; idRB.data[idx + 2] = bCol;
        idRB.data[idx + 3] = Math.round(cEx * 255);

        idHA.data[idx] = rHav; idHA.data[idx + 1] = gHav; idHA.data[idx + 2] = bHav;
        idHA.data[idx + 3] = Math.round(hA3 * 255);

        idHB.data[idx] = rHav; idHB.data[idx + 1] = gHav; idHB.data[idx + 2] = bHav;
        idHB.data[idx + 3] = Math.round(hEx * 255);
      }
    }

    gRA.putImageData(idRA, 0, 0);
    gRB.putImageData(idRB, 0, 0);
    gHA.putImageData(idHA, 0, 0);
    gHB.putImageData(idHB, 0, 0);
    return { renkA, renkB, havaA, havaB };
  };

  const gokSprites = {
    dikey: gokDamgaUret(false),
    yatay: gokDamgaUret(true),
  };

  // 1. Gündüz güneşi dış sıcaklık halesi damgası
  const gunesHaleSprite = (() => {
    const s = tuvalYap(256, 256);
    const g = s.getContext("2d");
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, "rgba(255, 232, 166, 1)");
    r.addColorStop(0.42, "rgba(250, 206, 126, 0.52)");
    r.addColorStop(0.76, "rgba(244, 188, 108, 0.16)");
    r.addColorStop(1, "rgba(244, 188, 108, 0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return s;
  })();

  // 2. Gündüz güneşi çekirdek damgası
  const gunesCekSprite = (() => {
    const s = tuvalYap(160, 160);
    const g = s.getContext("2d");
    const off = (80 * 0.08) / 1.35;
    const r = g.createRadialGradient(80 - off, 80 - off, 0, 80, 80, 80);
    r.addColorStop(0, "rgba(255, 252, 236, 1)");
    r.addColorStop(0.45, "rgba(255, 238, 184, 0.78)");
    r.addColorStop(0.78, "rgba(252, 212, 136, 0.26)");
    r.addColorStop(1, "rgba(252, 204, 122, 0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 160, 160);
    return s;
  })();

  // 3. Gece berrak karanlık gökyüzü örtüsü damgası
  const geceOrtuSprite = (() => {
    const s = tuvalYap(4, 256);
    const g = s.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "rgba(5, 10, 24, 0.60)");
    gr.addColorStop(0.45, "rgba(7, 13, 29, 0.50)");
    gr.addColorStop(0.74, "rgba(6, 11, 24, 0.36)");
    gr.addColorStop(1, "rgba(4, 8, 18, 0.26)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
    return s;
  })();

  // 4. Sulu boya yıldız damgaları (4 yumuşak gece tonu, kaba/abartılı parıltı yok)
  const YILDIZ_RENK = [
    [246, 248, 255], // kâğıt beyazı
    [252, 241, 214], // ılık krem-altın
    [214, 230, 255], // serin gümüş-mavi
    [242, 238, 228], // soluk fildişi
  ];
  const yildizSprites = YILDIZ_RENK.map((rgb) => {
    const s = tuvalYap(32, 32);
    const g = s.getContext("2d");
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",1)");
    r.addColorStop(0.24, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0.88)");
    r.addColorStop(0.55, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0.28)");
    r.addColorStop(1, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
    return s;
  });

  // 5. Ay dar kenar halesi ve sulu boya ay diski damgaları
  const ayHaleSprite = (() => {
    const s = tuvalYap(160, 160);
    const g = s.getContext("2d");
    const r = g.createRadialGradient(80, 80, 80 * (0.7 / 2.15), 80, 80, 80);
    r.addColorStop(0, "rgba(218, 230, 248, 1)");
    r.addColorStop(0.55, "rgba(182, 202, 232, 0.32)");
    r.addColorStop(1, "rgba(150, 175, 212, 0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 160, 160);
    return s;
  })();

  const ayDiskSprite = (() => {
    const s = tuvalYap(128, 128);
    const g = s.getContext("2d");
    const cx = 64;
    const cy = 64;
    const R = 60;

    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.clip();

    const disc = g.createRadialGradient(cx - R * 0.22, cy - R * 0.20, R * 0.08, cx, cy, R);
    disc.addColorStop(0, "rgba(248, 246, 236, 1)");
    disc.addColorStop(0.68, "rgba(228, 232, 238, 0.94)");
    disc.addColorStop(0.92, "rgba(192, 206, 228, 0.80)");
    disc.addColorStop(1, "rgba(176, 194, 222, 0)");
    g.fillStyle = disc;
    g.fillRect(0, 0, 128, 128);

    const krater = (ox, oy, lr, op) => {
      const lg = g.createRadialGradient(cx + ox * R, cy + oy * R, 0, cx + ox * R, cy + oy * R, lr * R);
      lg.addColorStop(0, "rgba(138, 154, 184, " + op + ")");
      lg.addColorStop(1, "rgba(138, 154, 184, 0)");
      g.fillStyle = lg;
      g.beginPath();
      g.arc(cx + ox * R, cy + oy * R, lr * R, 0, Math.PI * 2);
      g.fill();
    };
    krater(0.24, -0.18, 0.42, 0.22);
    krater(-0.22, 0.26, 0.36, 0.18);
    krater(0.18, 0.34, 0.28, 0.15);
    g.restore();
    return s;
  })();

  // 6. Ormandaki yumuşak ay ışığı lekesi damgası
  const lekeSprite = (() => {
    const s = tuvalYap(256, 256);
    const g = s.getContext("2d");
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, "rgba(218, 232, 250, 1)");
    r.addColorStop(0.38, "rgba(182, 206, 238, 0.62)");
    r.addColorStop(0.72, "rgba(148, 178, 218, 0.22)");
    r.addColorStop(1, "rgba(132, 162, 206, 0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return s;
  })();

  // 7. Yumuşak sulu boya renkli kayan yıldız kuyruk ve baş damgaları (önceden çizilir)
  // Dağılım: çoğu serin beyaz/gümüş, bir kısmı soluk mavi, bir kısmı sıcak altın/kehribar,
  // az sayıda soluk gül/pembe ve soluk yeşil. Neon/sert değil, gece sulu boyasına uyumlu.
  const KAYAN_RENK = [
    { ad: "gumus", agirlik: 0.44, bas: [244, 248, 255], orta: [208, 222, 244], kuyruk: [168, 192, 226] },
    { ad: "mavi",  agirlik: 0.22, bas: [224, 240, 255], orta: [148, 198, 248], kuyruk: [104, 158, 224] },
    { ad: "altin", agirlik: 0.19, bas: [255, 244, 214], orta: [244, 200, 124], kuyruk: [216, 158, 86] },
    { ad: "gul",   agirlik: 0.08, bas: [252, 232, 240], orta: [236, 174, 198], kuyruk: [204, 134, 166] },
    { ad: "yesil", agirlik: 0.07, bas: [226, 250, 238], orta: [156, 218, 192], kuyruk: [112, 182, 156] },
  ];

  // Her renk için tek seferde yumuşak sulu boya geçişli ince kuyruk damgası (sert kenar/koni yok)
  const kayanKuyrukSprites = KAYAN_RENK.map((rk) => {
    const s = tuvalYap(256, 32);
    const g = s.getContext("2d");
    const cy = 16;

    // 1. Çok yumuşak dış sulu boya tülü (yatay + dikey yumuşama, yalnızca başlangıçta bir kez çizilir)
    const disGr = g.createLinearGradient(6, cy, 248, cy);
    disGr.addColorStop(0, "rgba(" + rk.kuyruk[0] + "," + rk.kuyruk[1] + "," + rk.kuyruk[2] + ",0)");
    disGr.addColorStop(0.35, "rgba(" + rk.kuyruk[0] + "," + rk.kuyruk[1] + "," + rk.kuyruk[2] + ",0.15)");
    disGr.addColorStop(0.75, "rgba(" + rk.orta[0] + "," + rk.orta[1] + "," + rk.orta[2] + ",0.34)");
    disGr.addColorStop(1, "rgba(" + rk.bas[0] + "," + rk.bas[1] + "," + rk.bas[2] + ",0.42)");
    g.save();
    g.filter = "blur(3px)";
    g.fillStyle = disGr;
    g.beginPath();
    g.moveTo(6, cy);
    g.quadraticCurveTo(154, cy - 1.8, 248, cy - 2.6);
    g.arc(248, cy, 2.6, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(154, cy + 1.8, 6, cy);
    g.closePath();
    g.fill();
    g.restore();

    // 2. İnce, zarif çekirdek çizgisi
    const icGr = g.createLinearGradient(14, cy, 249, cy);
    icGr.addColorStop(0, "rgba(" + rk.kuyruk[0] + "," + rk.kuyruk[1] + "," + rk.kuyruk[2] + ",0)");
    icGr.addColorStop(0.32, "rgba(" + rk.orta[0] + "," + rk.orta[1] + "," + rk.orta[2] + ",0.36)");
    icGr.addColorStop(0.76, "rgba(" + rk.orta[0] + "," + rk.orta[1] + "," + rk.orta[2] + ",0.82)");
    icGr.addColorStop(1, "rgba(" + rk.bas[0] + "," + rk.bas[1] + "," + rk.bas[2] + ",0.98)");
    g.fillStyle = icGr;
    g.beginPath();
    g.moveTo(14, cy);
    g.quadraticCurveTo(166, cy - 0.85, 249, cy - 1.35);
    g.arc(249, cy, 1.35, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(166, cy + 0.85, 14, cy);
    g.closePath();
    g.fill();
    return s;
  });

  const kayanBasSprites = KAYAN_RENK.map((rk) => {
    const s = tuvalYap(32, 32);
    const g = s.getContext("2d");
    const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "rgba(" + rk.bas[0] + "," + rk.bas[1] + "," + rk.bas[2] + ",1)");
    r.addColorStop(0.28, "rgba(" + rk.bas[0] + "," + rk.bas[1] + "," + rk.bas[2] + ",0.78)");
    r.addColorStop(0.62, "rgba(" + rk.orta[0] + "," + rk.orta[1] + "," + rk.orta[2] + ",0.22)");
    r.addColorStop(1, "rgba(" + rk.kuyruk[0] + "," + rk.kuyruk[1] + "," + rk.kuyruk[2] + ",0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
    return s;
  });

  // ==========================================================================
  // GÜNDÜZ NESNELERİ: Kelebekler (görünüm ve sayı aynı) ve Kuşlar (görünüm aynı)
  // ==========================================================================
  const KEL_RENK = [
    ["#D88A3C", "#ECC07A", "#6A4222"],
    ["#C86F3E", "#E3A070", "#5F3722"],
    ["#CCA75E", "#E9D197", "#634B28"],
    ["#BC7A44", "#DCA470", "#583921"],
  ];

  const KEL_KAT = [
    { olcek: [0.58, 0.78], hiz: [9, 15], op: [0.42, 0.56], kanat: [2.7, 3.5], yAralik: [0.46, 0.80] },
    { olcek: [0.88, 1.15], hiz: [16, 25], op: [0.64, 0.78], kanat: [3.2, 4.1], yAralik: [0.36, 0.76] },
    { olcek: [1.28, 1.58], hiz: [25, 36], op: [0.80, 0.90], kanat: [3.8, 4.7], yAralik: [0.30, 0.72] },
  ];

  const yeniKelebek = (katIdx, rastgeleX, rnd) => {
    const k = KEL_KAT[katIdx];
    const r = rnd || Math.random;
    const yon = r() < 0.5 ? 1 : -1;
    const yatay = yatayMi();
    const yMin = yatay ? k.yAralik[0] * 0.84 : k.yAralik[0];
    const yMax = yatay ? k.yAralik[1] * 0.96 : k.yAralik[1];
    const xPos = rastgeleX ? r() * W : yon > 0 ? -30 - r() * 40 : W + 30 + r() * 40;
    const yBase = H * (yMin + r() * (yMax - yMin));
    const renk = KEL_RENK[Math.floor(r() * KEL_RENK.length)];
    return {
      kat: katIdx,
      x: xPos,
      y: yBase,
      yBase,
      yon,
      olcek: k.olcek[0] + r() * (k.olcek[1] - k.olcek[0]),
      vx: (k.hiz[0] + r() * (k.hiz[1] - k.hiz[0])) * yon,
      op: k.op[0] + r() * (k.op[1] - k.op[0]),
      kanatHiz: k.kanat[0] + r() * (k.kanat[1] - k.kanat[0]),
      kanatFaz: r() * Math.PI * 2,
      salFaz: r() * Math.PI * 2,
      salHiz: 0.45 + r() * 0.45,
      salGen: 10 + katIdx * 7 + r() * 12,
      renk,
    };
  };

  const KUS_KAT = [
    { boy: [10, 14], hiz: [24, 34], op: [0.36, 0.48], kanat: [3.4, 4.1], yAralik: [0.14, 0.36] },
    { boy: [16, 22], hiz: [42, 58], op: [0.55, 0.68], kanat: [3.8, 4.6], yAralik: [0.16, 0.45] },
    { boy: [24, 31], hiz: [66, 86], op: [0.72, 0.84], kanat: [4.2, 5.0], yAralik: [0.20, 0.47] },
  ];

  const yeniKus = (katIdx, baslangicX, rnd, ozel) => {
    const k = KUS_KAT[katIdx];
    const r = rnd || Math.random;
    const yon = ozel && ozel.yon !== undefined ? ozel.yon : r() < 0.55 ? 1 : -1;
    const yatay = yatayMi();
    const yMin = k.yAralik[0];
    const yMax = yatay ? k.yAralik[1] * 0.86 : k.yAralik[1];
    const xPos =
      baslangicX !== undefined
        ? baslangicX
        : yon > 0
        ? -40 - r() * 90
        : W + 40 + r() * 90;
    const yPos = ozel && ozel.y !== undefined ? ozel.y : H * (yMin + r() * (yMax - yMin));
    const hiz = ozel && ozel.hiz !== undefined ? ozel.hiz : k.hiz[0] + r() * (k.hiz[1] - k.hiz[0]);
    return {
      kat: katIdx,
      x: xPos,
      y: yPos,
      yon,
      vx: hiz * yon,
      vy: ozel && ozel.vy !== undefined ? ozel.vy : (r() - 0.5) * 6,
      boy: ozel && ozel.boy !== undefined ? ozel.boy : k.boy[0] + r() * (k.boy[1] - k.boy[0]),
      op: ozel && ozel.op !== undefined ? ozel.op : k.op[0] + r() * (k.op[1] - k.op[0]),
      kanatHiz: k.kanat[0] + r() * (k.kanat[1] - k.kanat[0]),
      kanatFaz: r() * Math.PI * 2,
      suzDongu: 4.5 + r() * 3.0,
      suzFaz: r() * 6.0,
      suru: !!(ozel && ozel.suru),
    };
  };

  const suruEkle = (ekranIciBasla) => {
    const yon = Math.random() < 0.6 ? 1 : -1;
    const yatay = yatayMi();
    const liderY = H * (yatay ? 0.22 + Math.random() * 0.14 : 0.23 + Math.random() * 0.16);
    const liderX = ekranIciBasla ? (yon > 0 ? W * 0.08 : W * 0.92) : yon > 0 ? -55 : W + 55;
    const temelHiz = yatay ? 56 : 42;
    const adet = yatay ? 6 : 5;
    for (let i = 0; i < adet; i++) {
      const sira = Math.ceil(i / 2);
      const taraf = i === 0 ? 0 : i % 2 === 1 ? -1 : 1;
      const dx = -yon * (sira * (yatay ? 28 : 20) + (Math.random() - 0.5) * 8);
      const dy = taraf * (sira * (yatay ? 13 : 11) + (Math.random() - 0.5) * 5);
      const kus = yeniKus(0, liderX + dx, Math.random, {
        yon,
        y: liderY + dy,
        hiz: temelHiz + (Math.random() - 0.5) * 3,
        vy: -2.2 + (Math.random() - 0.5) * 1.4,
        boy: (yatay ? 14.5 : 12.5) + (Math.random() - 0.5) * 2.5,
        op: 0.48 + (Math.random() - 0.5) * 0.10,
        suru: true,
      });
      kus.kanatFaz = i * 0.95 + Math.random() * 0.4;
      kuslar.push(kus);
    }
  };

  // ==========================================================================
  // GECE NESNELERİ: Hareketli / Sabit Ay, Yıldız Havuzu ve Kayan Yıldızlar
  // ==========================================================================
  const ayKonumU = (u) => {
    const yatay = yatayMi();
    const minBoy = Math.min(W, H);
    const r = clamp(minBoy * 0.046, 17, 28);
    const kenarPay = r * 2.5;
    const xBas = -kenarPay;
    const xBit = W + kenarPay;
    const ax = xBas + (xBit - xBas) * u;
    const yay = Math.sin(u * Math.PI);
    const yKenar = yatay ? H * 0.23 : H * 0.215;
    const yTepe = yatay ? H * 0.125 : H * 0.115;
    const ay = yKenar - (yKenar - yTepe) * yay;
    const kenarGor = smoothstep(u / 0.06) * smoothstep((1 - u) / 0.06);

    return { gorunur: true, x: ax, y: ay, r, u, kenarGor };
  };

  const ayKonumSabit = () => ayKonumU(AY_SABIT_U);

  const ayKonum = (t) => {
    const minBoy = Math.min(W, H);
    const r = clamp(minBoy * 0.046, 17, 28);
    const kenarPay = r * 2.5;
    const fazT = (((t + ayFazOfset) % AY_DONGU) + AY_DONGU) % AY_DONGU;

    if (fazT >= AY_GECIS) {
      return { gorunur: false, x: -kenarPay, y: H * 0.22, r, u: 0, kenarGor: 0 };
    }

    return ayKonumU(fazT / AY_GECIS);
  };

  // Ayar arttıkça yıldızların mevcut yerleri bozulmadan eklenmesi için sabit havuz
  const yildizHavuzuKur = () => {
    const yatay = yatayMi();
    const rng = makeRng(yatay ? 5317 : 2909);
    const maxAdet = yatay ? 265 : 190;
    const gokUst = H * 0.022;
    const gokAlt = yatay ? H * 0.56 : H * 0.64;
    const solmaBas = yatay ? H * 0.41 : H * 0.49;
    const minAra = Math.sqrt((W * (gokAlt - gokUst)) / maxAdet) * 0.42;

    yildizHavuz = [];
    let deneme = 0;
    while (yildizHavuz.length < maxAdet && deneme < maxAdet * 24) {
      deneme++;
      const sx = W * (0.02 + rng() * 0.96);
      // Üst gökyüzünde biraz daha yoğun, ağaç siluetlerine doğru doğal seyrelme
      const yr = Math.pow(rng(), 0.88);
      const sy = gokUst + yr * (gokAlt - gokUst);

      let yakin = false;
      for (let j = 0; j < yildizHavuz.length; j++) {
        const dx = sx - yildizHavuz[j].x;
        const dy = sy - yildizHavuz[j].y;
        if (dx * dx + dy * dy < minAra * minAra) {
          yakin = true;
          break;
        }
      }
      if (yakin) continue;

      // Her seviyede dengeli küçük/orta/belirgin dağılım (ince yıldızlar ağırlıkta)
      const idx = yildizHavuz.length;
      const tip = idx % 10 === 0 ? 2 : idx % 3 === 0 ? 1 : 0;
      const r =
        tip === 2
          ? 3.8 + rng() * 1.4
          : tip === 1
          ? 2.4 + rng() * 1.2
          : 1.5 + rng() * 0.9;
      const bazOp =
        tip === 2
          ? 0.78 + rng() * 0.18
          : tip === 1
          ? 0.54 + rng() * 0.24
          : 0.32 + rng() * 0.22;
      const altSolma = sy > solmaBas ? 1 - smoothstep((sy - solmaBas) / (gokAlt - solmaBas)) * 0.86 : 1;

      yildizHavuz.push({
        x: sx,
        y: sy,
        r,
        bazOp: bazOp * altSolma,
        hiz: 0.55 + rng() * 0.95,
        hiz2: 1.15 + rng() * 1.1,
        faz: rng() * Math.PI * 2,
        faz2: rng() * Math.PI * 2,
        tip,
        renkIdx: Math.floor(rng() * yildizSprites.length),
      });
    }
  };

  // Ayar 0, 1, 2, 3 ve 4'ün HEPSİNDE sabit yıldız sayısı tam yoğunluktadır (telefon 190, bilgisayar 265)
  const yildizHedefAdet = (s) => {
    const yatay = yatayMi();
    if (s < 0) return 0;
    return yatay ? 265 : 190;
  };

  // Kayan yıldız renk seçimi (ağırlıklı dağılım)
  const kayanRenkSec = () => {
    const r = Math.random();
    let birik = 0;
    for (let i = 0; i < KAYAN_RENK.length; i++) {
      birik += KAYAN_RENK[i].agirlik;
      if (r <= birik) return i;
    }
    return 0;
  };

  // Kayan yıldız sıklığı: ayar 1 nadir (10-15 sn), ayar 2 daha sık, ayar 3 sık,
  // ayar 4 çok sık (aynı anda 3-4 görülebilsin + ara sıra 2-3 yıldızlık küçük yağmur)
  const kayanAralik = (s, ilkMi) => {
    if (ilkMi) return [99, 3.4, 1.7, 0.85, 0.35][s] || 4.0;
    const aralik = [
      [99, 99],
      [10.2, 14.8], // Ayar 1: nadir (10-15 sn'de bir)
      [3.6, 5.8],   // Ayar 2: sakin ama belirgin daha sık
      [1.35, 2.35], // Ayar 3: sık
      [0.36, 0.72], // Ayar 4: çok sık, aynı anda 3-4 yıldız görülebilir
    ][s] || [10, 15];
    return aralik[0] + Math.random() * (aralik[1] - aralik[0]);
  };

  const yagmurAralik = (ilkMi) => (ilkMi ? 2.1 + Math.random() * 1.1 : 5.2 + Math.random() * 3.4);

  const yeniKayanYildiz = (ozel) => {
    const yatay = yatayMi();
    const ay = ayKonum(zaman);
    const yon = ozel && ozel.yon !== undefined ? ozel.yon : Math.random() < 0.5 ? 1 : -1;

    // Boy sınıfı: küçük (~48%), orta (~34%), büyük (~18%, uzun zarif kuyruklu olabilir)
    const boyR = Math.random();
    const boyTip =
      ozel && ozel.boyTip !== undefined
        ? ozel.boyTip
        : boyR < 0.48
        ? 0
        : boyR < 0.82
        ? 1
        : 2;

    // Farklı eğimler (~11..37 derece aşağı)
    const egim =
      ozel && ozel.egim !== undefined
        ? clamp(ozel.egim + (Math.random() - 0.5) * 0.11, 0.18, 0.68)
        : 0.20 + Math.random() * 0.45;
    const aciRad = yon > 0 ? egim : Math.PI - egim;

    let sx = 0;
    let sy = 0;
    if (ozel && ozel.sx !== undefined && ozel.sy !== undefined) {
      sx = clamp(ozel.sx, W * 0.05, W * 0.95);
      sy = clamp(ozel.sy, H * 0.05, H * (yatay ? 0.36 : 0.39));
    } else {
      for (let deneme = 0; deneme < 8; deneme++) {
        sx = yon > 0 ? W * (0.06 + Math.random() * 0.62) : W * (0.32 + Math.random() * 0.62);
        sy = H * (0.055 + Math.random() * (yatay ? 0.27 : 0.31));
        if (!ay.gorunur || Math.hypot(sx - ay.x, sy - ay.y) > ay.r * 2.8) break;
      }
    }

    let mesafe;
    let sure;
    let kuyruk;
    let kalinlik;
    let parlaklik;
    let uzunKuyruk = false;

    if (boyTip === 0) {
      // Küçük, ince ve narin kayan yıldız
      mesafe = W * (yatay ? 0.12 + Math.random() * 0.09 : 0.16 + Math.random() * 0.12);
      sure = 0.72 + Math.random() * 0.42;
      kuyruk = yatay ? 48 + Math.random() * 38 : 34 + Math.random() * 26;
      kalinlik = 0.85 + Math.random() * 0.40;
      parlaklik = 0.52 + Math.random() * 0.20;
    } else if (boyTip === 1) {
      // Orta boy dengeli kayan yıldız
      mesafe = W * (yatay ? 0.18 + Math.random() * 0.11 : 0.23 + Math.random() * 0.14);
      sure = 1.02 + Math.random() * 0.46;
      kuyruk = yatay ? 88 + Math.random() * 58 : 58 + Math.random() * 38;
      kalinlik = 1.28 + Math.random() * 0.52;
      parlaklik = 0.66 + Math.random() * 0.18;
    } else {
      // Büyük kayan yıldız; çoğunlukla uzun ve zarif bir kuyruk bırakır
      uzunKuyruk = Math.random() < 0.72;
      mesafe = W * (yatay ? 0.25 + Math.random() * 0.14 : 0.32 + Math.random() * 0.18);
      sure = uzunKuyruk ? 1.48 + Math.random() * 0.54 : 1.22 + Math.random() * 0.42;
      kuyruk = uzunKuyruk
        ? yatay ? 185 + Math.random() * 95 : 120 + Math.random() * 68
        : yatay ? 128 + Math.random() * 48 : 86 + Math.random() * 34;
      kalinlik = 1.55 + Math.random() * 0.55;
      parlaklik = 0.78 + Math.random() * 0.16;
    }

    const renkIdx = ozel && ozel.renkIdx !== undefined ? ozel.renkIdx : kayanRenkSec();

    return {
      x0: sx,
      y0: sy,
      vx: (Math.cos(aciRad) * mesafe) / sure,
      vy: (Math.sin(aciRad) * mesafe) / sure,
      aci: aciRad,
      yas: 0,
      sure,
      kuyruk,
      kalinlik,
      parlaklik,
      renkIdx,
      uzunKuyruk,
    };
  };

  // Ayar 4'te (ve nadiren ayar 3'te ikili) 2-3 yıldızlık sakin küçük yağmur kuyruğa alır
  const kucukYagmurPlanla = (adet) => {
    const yatay = yatayMi();
    const yon = Math.random() < 0.5 ? 1 : -1;
    const temelEgim = 0.24 + Math.random() * 0.34;
    const merkezX = yon > 0 ? W * (0.14 + Math.random() * 0.44) : W * (0.42 + Math.random() * 0.44);
    const merkezY = H * (0.08 + Math.random() * (yatay ? 0.20 : 0.24));

    for (let i = 0; i < adet; i++) {
      const gecikme = i === 0 ? 0 : i * (0.17 + Math.random() * 0.15);
      const boyTip = i === 0 ? (Math.random() < 0.55 ? 2 : 1) : Math.random() < 0.55 ? 0 : 1;
      const sx = merkezX + (Math.random() - 0.5) * W * (yatay ? 0.24 : 0.32);
      const sy = merkezY + (Math.random() - 0.5) * H * 0.13;
      kayanKuyrukBekleyen.push({
        bekle: gecikme,
        ozel: { yon, egim: temelEgim, sx, sy, boyTip },
      });
    }
  };

  // ==========================================================================
  // SAHNE KURULUMU
  // ==========================================================================
  const sabitMi = () => sev === 0 || azalt;

  const sahneKur = (tamYenile) => {
    const yatay = yatayMi();
    const sabit = sabitMi();
    const rng = makeRng(sev * 7919 + (yatay ? 313 : 107));

    // --- Gündüz: Kelebekler (sabit modda ve ayar 0-1'de yok; ayar 2-4 aynı) ---
    kelebekler = [];
    if (!sabit && sev >= 2) {
      const adetler =
        sev === 2
          ? yatay ? [5, 3, 0] : [4, 2, 0]
          : sev === 3
          ? yatay ? [7, 5, 2] : [5, 4, 2]
          : yatay ? [10, 8, 4] : [7, 6, 3];
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < adetler[k]; i++) {
          kelebekler.push(yeniKelebek(k, true, rng));
        }
      }
    }

    // --- Gündüz: Kuşlar (sabit modda ve ayar 0'da yok; ayar 1-4 aynı) ---
    kuslar = [];
    suruSayac = 9.5;
    if (!sabit && sev >= 1) {
      // Telefon: 2 -> 3 -> 4 -> 5 (+5'li sürü); Bilgisayar: 2 -> 3 -> 5 -> 6 (+6'lı sürü)
      const tekil =
        sev === 1
          ? [2, 0, 0]
          : sev === 2
          ? [2, 1, 0]
          : sev === 3
          ? yatay ? [3, 2, 0] : [2, 2, 0]
          : yatay ? [2, 2, 2] : [2, 2, 1];
      let idx = 0;
      const toplam = tekil[0] + tekil[1] + tekil[2];
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < tekil[k]; i++) {
          const bx =
            toplam === 1
              ? W * 0.26
              : W * (0.12 + ((idx + 0.35 + rng() * 0.3) / Math.max(1, toplam)) * 0.74);
          const ozel = toplam === 1 ? { yon: 1, y: H * 0.24 } : undefined;
          kuslar.push(yeniKus(k, bx, rng, ozel));
          idx++;
        }
      }
      if (sev === 4) {
        suruEkle(true);
      }
    }

    // --- Gece: Yıldız havuzu yalnızca boyut değişince yenilenir ---
    if (tamYenile || !yildizHavuz.length) {
      yildizHavuzuKur();
    }

    // Kayan yıldız zamanlayıcısını ayara uyarla (sabit modda tamamen temizle)
    if (sabit || tamYenile) {
      kayanlar = [];
      kayanKuyrukBekleyen = [];
      kayanSayac = kayanAralik(sev, true);
      yagmurSayac = yagmurAralik(true);
    } else {
      kayanKuyrukBekleyen = [];
      kayanSayac = kayanAralik(sev, true);
      if (sev === 4) yagmurSayac = yagmurAralik(true);
    }
  };

  // ==========================================================================
  // ÇİZİM FONKSİYONLARI
  // ==========================================================================

  // Gündüz bahar gökyüzü mavisi geçiş hedefini ayarla (anlik=true ise hemen oturur)
  const maviHedefle = (s, anlik) => {
    const h3 = s >= 3 ? 1 : 0;
    const h4 = s >= 4 ? 1 : 0;
    if (anlik || azalt || s <= 0) {
      maviP3 = maviBas3 = maviHedef3 = h3;
      maviP4 = maviBas4 = maviHedef4 = h4;
      maviGecis = 1;
      return;
    }
    if (h3 === maviHedef3 && h4 === maviHedef4) return;
    maviBas3 = maviP3;
    maviBas4 = maviP4;
    maviHedef3 = h3;
    maviHedef4 = h4;
    maviGecis = 0;
  };

  const gokKonumEsitle = () => {
    const cs = getComputedStyle(c);
    gok.style.position = cs.position === "absolute" ? "absolute" : "fixed";
    gok.style.zIndex = cs.zIndex && cs.zIndex !== "auto" ? cs.zIndex : "";
  };

  // #baharGok (mix-blend-mode: color) katmanını görünürlük ve geçişe göre güncelle
  // Yalnızca geçiş sırasında veya yön değişince damgalar; sabit durumda 0 çizim yapar.
  const gokKatmanGuncelle = (zorla) => {
    const aktifGok =
      etkin &&
      sev > 0 &&
      !geceMi() &&
      ekranda() &&
      (maviP3 > 0.001 || maviP4 > 0.001);

    if (!aktifGok) {
      if (gok.style.display !== "none") {
        gok.style.display = "none";
      }
      return;
    }

    if (gok.style.display !== "block") {
      gok.style.display = "block";
    }

    const yatay = yatayMi();
    if (
      !zorla &&
      yatay === gokSonYatay &&
      Math.abs(maviP3 - gokSonP3) < 0.0015 &&
      Math.abs(maviP4 - gokSonP4) < 0.0015
    ) {
      return;
    }

    const sp = yatay ? gokSprites.yatay : gokSprites.dikey;
    gxCtx.clearRect(0, 0, gok.width, gok.height);
    if (maviP3 > 0.001) {
      gxCtx.globalAlpha = clamp(maviP3, 0, 1);
      gxCtx.drawImage(sp.renkA, 0, 0);
    }
    if (maviP4 > 0.001) {
      gxCtx.globalAlpha = clamp(maviP4, 0, 1);
      gxCtx.drawImage(sp.renkB, 0, 0);
    }
    gxCtx.globalAlpha = 1;
    gokSonP3 = maviP3;
    gokSonP4 = maviP4;
    gokSonYatay = yatay;
  };

  // #bahar üstüne ince bahar sabahı açıklık tülünü damgalar (kare başına 0 gradyan)
  const cizGokMavisi = () => {
    gokKatmanGuncelle(false);
    if (maviP3 <= 0.001 && maviP4 <= 0.001) return;
    const sp = yatayMi() ? gokSprites.yatay : gokSprites.dikey;
    x.save();
    if (maviP3 > 0.001) {
      x.globalAlpha = clamp(maviP3, 0, 1);
      x.drawImage(sp.havaA, 0, 0, W, H);
    }
    if (maviP4 > 0.001) {
      x.globalAlpha = clamp(maviP4, 0, 1);
      x.drawImage(sp.havaB, 0, 0, W, H);
    }
    x.restore();
  };

  // Gündüz: Yavaş nefes alan (veya sabit modda nefes almadan sabit) yumuşak sulu boya güneşi
  const cizGunes = (t, sabit, gSev, hk) => {
    const yatay = yatayMi();
    const minBoy = Math.min(W, H);
    const gx = W * 0.74;
    const gy = yatay ? H * 0.17 : H * 0.13;
    const canliNefes = 0.5 + 0.5 * Math.sin(t * 0.84 - 0.5);
    const nefes = sabit ? 0.5 : 0.5 + (canliNefes - 0.5) * hk;

    const cekirdekOlcek = [0, 0.056, 0.068, 0.080, 0.094][gSev];
    const haleOlcek = [0, 0.19, 0.24, 0.30, 0.36][gSev];
    const cekirdekOp = [0, 0.32, 0.46, 0.62, 0.76][gSev] + nefes * [0, 0.10, 0.12, 0.14, 0.15][gSev];
    const haleOp = [0, 0.15, 0.23, 0.31, 0.40][gSev] + nefes * [0, 0.06, 0.08, 0.09, 0.10][gSev];

    const rCek = minBoy * cekirdekOlcek * (1 + nefes * 0.07) * 1.35;
    const rHal = minBoy * haleOlcek * (1 + nefes * 0.09);

    x.save();
    x.translate(gx, gy);

    // 1. Dış yumuşak sıcaklık yayılımı (damga)
    x.save();
    x.scale(1.04, 0.97);
    x.globalAlpha = clamp(haleOp, 0, 0.95);
    x.drawImage(gunesHaleSprite, -rHal, -rHal, rHal * 2, rHal * 2);
    x.restore();

    // 2. Yumuşak kenarlı güneş çekirdeği (damga)
    x.globalAlpha = clamp(cekirdekOp, 0, 0.94);
    x.drawImage(gunesCekSprite, -rCek, -rCek, rCek * 2, rCek * 2);

    x.restore();
  };

  // Gündüz: Sulu boya kelebek çizimi (değiştirilmedi; 0->1 başlangıcında yumuşak belirme destekli)
  const cizKelebek = (b, ol, opCarpan) => {
    const s = 9.8 * b.olcek * ol;
    const faz = b.kanatFaz;
    const acik = 0.20 + 0.80 * Math.pow(0.5 + 0.5 * Math.sin(faz), 0.85);
    const yukari = Math.cos(faz);

    x.save();
    x.translate(b.x, b.y);
    x.scale(b.yon, 1);
    x.rotate(-0.14 + yukari * 0.07);
    x.globalAlpha = b.op * opCarpan;

    const kanatCiz = (uzakMi, olcekY, egim, anaRenk, icRenk) => {
      x.save();
      if (uzakMi) {
        x.translate(-s * 0.09, -s * 0.12);
        x.globalAlpha *= 0.70;
      }
      x.rotate(egim);
      x.scale(1, olcekY);

      x.fillStyle = anaRenk;
      x.beginPath();
      x.moveTo(s * 0.08, -s * 0.02);
      x.bezierCurveTo(s * 0.28, -s * 1.18, -s * 0.70, -s * 1.32, -s * 0.96, -s * 0.52);
      x.bezierCurveTo(-s * 1.02, -s * 0.26, -s * 0.46, -s * 0.12, -s * 0.02, -s * 0.02);
      x.closePath();
      x.fill();

      x.beginPath();
      x.moveTo(-s * 0.05, s * 0.05);
      x.bezierCurveTo(-s * 0.34, s * 0.02, -s * 0.86, s * 0.18, -s * 0.62, s * 0.62);
      x.bezierCurveTo(-s * 0.40, s * 0.88, -s * 0.04, s * 0.54, -s * 0.05, s * 0.05);
      x.closePath();
      x.fill();

      if (!uzakMi && b.kat >= 1) {
        x.fillStyle = icRenk;
        x.globalAlpha *= 0.46;
        x.beginPath();
        x.ellipse(-s * 0.46, -s * 0.56, s * 0.28, s * 0.21, -0.35, 0, Math.PI * 2);
        x.fill();
      }
      x.restore();
    };

    kanatCiz(true, 0.36 + acik * 0.58, -0.24 - (1 - acik) * 0.28, b.renk[0], b.renk[1]);

    x.fillStyle = b.renk[2];
    x.beginPath();
    x.ellipse(0, s * 0.04, s * 0.34, s * 0.085, -0.22, 0, Math.PI * 2);
    x.fill();

    kanatCiz(false, 0.22 + acik * 0.78, 0.06 - (1 - acik) * 0.34, b.renk[0], b.renk[1]);
    x.restore();
  };

  // Gündüz: Zarif iki eklemli sulu boya kuş silueti (değiştirilmedi; 0->1 başlangıcında yumuşak belirme destekli)
  const cizKus = (k, ol, opCarpan) => {
    const s = k.boy * ol;
    const donguKonum = (k.suzFaz % k.suzDongu) / k.suzDongu;
    let cirpis = 1;
    if (donguKonum > 0.72) {
      const u = (donguKonum - 0.72) / 0.28;
      cirpis = 1 - Math.sin(u * Math.PI) * 0.82;
    }

    const icY = Math.sin(k.kanatFaz) * cirpis - 0.16;
    const ucY = Math.sin(k.kanatFaz - 0.58) * cirpis - 0.05;
    const suzEgri = (1 - cirpis) * -0.22;

    x.save();
    x.translate(k.x, k.y + icY * s * 0.07);
    x.scale(k.yon, 1);
    x.globalAlpha = k.op * opCarpan;

    const renk = k.kat === 0 ? "#766251" : k.kat === 1 ? "#634F3F" : "#513E30";
    x.fillStyle = renk;

    x.beginPath();
    x.moveTo(s * 0.42, -s * 0.01);
    x.quadraticCurveTo(s * 0.16, -s * 0.07, -s * 0.06, -s * 0.04);
    x.lineTo(-s * 0.44, -s * 0.01);
    x.lineTo(-s * 0.35, s * 0.05);
    x.quadraticCurveTo(0, s * 0.08, s * 0.34, s * 0.03);
    x.closePath();
    x.fill();

    const arkaDirsekY = (icY * 0.58 + suzEgri) * s * 0.58;
    const arkaUcY = (ucY * 0.94 + suzEgri) * s * 0.82;
    x.save();
    x.globalAlpha *= 0.80;
    x.beginPath();
    x.moveTo(s * 0.12, -s * 0.02);
    x.quadraticCurveTo(s * 0.04, arkaDirsekY - s * 0.22, -s * 0.22, arkaUcY - s * 0.18);
    x.quadraticCurveTo(-s * 0.04, arkaDirsekY - s * 0.02, -s * 0.06, s * 0.01);
    x.closePath();
    x.fill();
    x.restore();

    const onDirsekY = (icY * 0.64 + suzEgri) * s * 0.64;
    const onUcY = (ucY * 1.0 + suzEgri) * s * 0.94;
    x.beginPath();
    x.moveTo(s * 0.15, -s * 0.01);
    x.quadraticCurveTo(-s * 0.01, onDirsekY - s * 0.16, -s * 0.42, onUcY - s * 0.08);
    x.quadraticCurveTo(-s * 0.15, onDirsekY + s * 0.08, -s * 0.09, s * 0.03);
    x.closePath();
    x.fill();

    x.restore();
  };

  // Gece: Berrak koyu gökyüzü örtüsü (gökyüzü asla aydınlanmaz)
  const cizGeceKaranlik = () => {
    x.drawImage(geceOrtuSprite, 0, 0, W, H);
  };

  // Gece: Sulu boya yıldızları (ayar 0..4 hepsinde tam yoğunlukta; sabit modda yanıp sönmez)
  const cizYildizlar = (t, ay, sabit, hk) => {
    const adet = Math.min(yildizHavuz.length, yildizHedefAdet(sev));
    if (adet <= 0) return;
    const sevPar = 1.04;
    const ayKacis = ay.gorunur ? ay.r * 1.75 : 0;

    x.save();
    for (let i = 0; i < adet; i++) {
      const s = yildizHavuz[i];
      let ayGizle = 1;
      if (ay.gorunur) {
        const d = Math.hypot(s.x - ay.x, s.y - ay.y);
        if (d < ay.r * 1.12) continue;
        if (d < ayKacis) {
          ayGizle = smoothstep((d - ay.r * 1.12) / (ayKacis - ay.r * 1.12));
        }
      }
      let tit = SABIT_YILDIZ_TIT;
      if (!sabit) {
        const canliTit =
          0.58 +
          0.32 * Math.sin(t * s.hiz + s.faz) +
          0.10 * Math.sin(t * s.hiz2 + s.faz2);
        tit = hk < 1 ? SABIT_YILDIZ_TIT + (canliTit - SABIT_YILDIZ_TIT) * hk : canliTit;
      }
      const a = clamp(s.bazOp * tit * sevPar * ayGizle, 0.05, 0.96);
      const R = s.r * (0.94 + tit * 0.10);
      x.globalAlpha = a;
      x.drawImage(yildizSprites[s.renkIdx], s.x - R, s.y - R, R * 2, R * 2);
    }
    x.restore();
  };

  // Gece: Çeşitli boy, hız, eğim ve yumuşak sulu boya renklerinde kayan yıldızlar (damgalı)
  const cizKayanlar = () => {
    if (!kayanlar.length) return;
    x.save();
    for (let i = 0; i < kayanlar.length; i++) {
      const m = kayanlar[i];
      const u = clamp(m.yas / m.sure, 0, 1);
      const zarf = Math.pow(Math.sin(u * Math.PI), 0.76);
      if (zarf <= 0.01) continue;

      const hx = m.x0 + m.vx * m.yas;
      const hy = m.y0 + m.vy * m.yas;
      // Girişte kuyruk zarifçe uzar; büyük uzun kuyruklular sönüşte izini biraz daha uzun korur
      const sonEsik = m.uzunKuyruk ? 0.74 : 0.66;
      const kuyrukOran =
        u < 0.24
          ? 0.28 + 0.72 * (u / 0.24)
          : u > sonEsik
          ? 1 - 0.58 * ((u - sonEsik) / (1 - sonEsik))
          : 1;
      const len = m.kuyruk * kuyrukOran;
      const thick = m.kalinlik;
      const kuyrukSprite = kayanKuyrukSprites[m.renkIdx];
      const basSprite = kayanBasSprites[m.renkIdx];

      x.save();
      x.translate(hx, hy);
      x.rotate(m.aci);
      x.globalAlpha = zarf * m.parlaklik;
      const yuk = thick * (m.uzunKuyruk ? 4.8 : 4.2);
      x.drawImage(kuyrukSprite, -len, -yuk, len + thick * 1.4, yuk * 2);
      const hr = thick * (m.uzunKuyruk ? 2.4 : 2.0);
      x.drawImage(basSprite, -hr, -hr, hr * 2, hr * 2);
      x.restore();
    }
    x.restore();
  };

  // Gece: Hareketli (ayar 1..4) veya sabit (ayar 0 / azalt) yumuşak sulu boya ayı (damgalı)
  const cizAy = (t, ay, sabit, gSev, hk) => {
    if (!ay.gorunur || ay.kenarGor <= 0.005) return;
    const r = ay.r;
    const canliNefes = 0.5 + 0.5 * Math.sin(t * 0.55);
    const nefes = sabit ? 0.5 : 0.5 + (canliNefes - 0.5) * hk;
    const haleOp = ([0, 0.11, 0.14, 0.17, 0.20][gSev] + nefes * 0.02) * ay.kenarGor;
    const haleR = r * 2.15;
    const ayPar = [0, 0.86, 0.90, 0.94, 0.98][gSev] * ay.kenarGor;

    x.save();
    x.globalAlpha = haleOp;
    x.drawImage(ayHaleSprite, ay.x - haleR, ay.y - haleR, haleR * 2, haleR * 2);

    x.globalAlpha = ayPar;
    const diskR = r * (64 / 60);
    x.drawImage(ayDiskSprite, ay.x - diskR, ay.y - diskR, diskR * 2, diskR * 2);
    x.restore();
  };

  // Gece: Ayın altındaki ormanda yumuşak ay ışığı lekesi (ayar 0'da sabit ve ayar 1 düzeyinde)
  const cizAyLekesi = (t, ay, sabit, gSev, hk) => {
    if (!ay.gorunur || ay.kenarGor <= 0.005) return;
    const yatay = yatayMi();
    const olcek = [0, 0.72, 1.0, 1.32, 1.64][gSev];
    const parlaklik = [0, 0.12, 0.22, 0.33, 0.43][gSev];
    const rx = (yatay ? W * 0.078 : W * 0.128) * olcek;
    const ry = (yatay ? H * 0.088 : H * 0.060) * olcek;
    const canliNefes = 0.96 + 0.04 * Math.sin(t * 0.62 + 0.8);
    const nefes = sabit ? 0.96 : 0.96 + (canliNefes - 0.96) * hk;
    const a = parlaklik * nefes * ay.kenarGor;

    // Işık lekesi ormanın o an ayın altındaki bölgesine düşer ve onunla birlikte kayar
    const cx = ay.x;
    const cy = (yatay ? H * 0.79 : H * 0.825) + Math.sin(ay.u * Math.PI * 2) * H * 0.014;

    x.save();
    x.globalCompositeOperation = "screen";

    // Ana yumuşak açıklık havuzu (önceden çizilmiş damga)
    x.save();
    x.translate(cx, cy);
    x.rotate(yatay ? -0.10 : -0.07);
    x.globalAlpha = a;
    x.drawImage(lekeSprite, -rx, -ry, rx * 2, ry * 2);
    x.restore();

    // İkinci hafif kayık sulu boya lekesi (ağaçlar arasında organik yayılım)
    x.save();
    x.translate(cx - rx * 0.14, cy + ry * 0.22);
    x.globalAlpha = a * 0.34;
    const rx2 = rx * 0.86;
    const ry2 = ry * 0.70;
    x.drawImage(lekeSprite, -rx2, -ry2, rx2 * 2, ry2 * 2);
    x.restore();

    x.restore();
  };

  // ==========================================================================
  // GÜNCELLEME VE ANA ÇİZİM DÖNGÜSÜ
  // ==========================================================================
  const guncelleGunduz = (dt) => {
    if (maviGecis < 1) {
      maviGecis = Math.min(1, maviGecis + dt / MAVI_GECIS_SURE);
      const e = smoothstep(maviGecis);
      maviP3 = maviBas3 + (maviHedef3 - maviBas3) * e;
      maviP4 = maviBas4 + (maviHedef4 - maviBas4) * e;
    }

    const hizCarpan = 0.85 + sev * 0.08;

    for (let i = 0; i < kelebekler.length; i++) {
      const b = kelebekler[i];
      b.kanatFaz += dt * b.kanatHiz * Math.PI * 2;
      b.salFaz += dt * b.salHiz;
      const kanatKaldir = Math.sin(b.kanatFaz) * (1.2 + b.kat * 0.7);
      b.x += b.vx * hizCarpan * dt;
      b.y = b.yBase + Math.sin(b.salFaz) * b.salGen + kanatKaldir;

      if (b.yon > 0 && b.x > W + 45) {
        kelebekler[i] = yeniKelebek(b.kat, false);
        kelebekler[i].yon = 1;
        kelebekler[i].vx = Math.abs(kelebekler[i].vx);
        kelebekler[i].x = -35;
      } else if (b.yon < 0 && b.x < -45) {
        kelebekler[i] = yeniKelebek(b.kat, false);
        kelebekler[i].yon = -1;
        kelebekler[i].vx = -Math.abs(kelebekler[i].vx);
        kelebekler[i].x = W + 35;
      }
    }

    for (let i = kuslar.length - 1; i >= 0; i--) {
      const k = kuslar[i];
      k.kanatFaz += dt * k.kanatHiz * Math.PI * 2;
      k.suzFaz += dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;

      const disarda = (k.yon > 0 && k.x > W + 90) || (k.yon < 0 && k.x < -90);
      if (disarda) {
        if (k.suru) {
          kuslar.splice(i, 1);
        } else {
          kuslar[i] = yeniKus(k.kat, undefined);
        }
      }
    }

    if (sev === 4) {
      suruSayac -= dt;
      if (suruSayac <= 0) {
        if (!kuslar.some((k) => k.suru)) suruEkle(false);
        suruSayac = 10 + Math.random() * 5;
      }
    }
  };

  const guncelleGece = (dt) => {
    for (let i = kayanlar.length - 1; i >= 0; i--) {
      kayanlar[i].yas += dt;
      if (kayanlar[i].yas >= kayanlar[i].sure) {
        kayanlar.splice(i, 1);
      }
    }

    const maxAyniAnda = [0, 1, 2, 3, 5][sev] || 1;

    // Planlanmış küçük yağmur yıldızlarını sırasıyla bırak
    for (let i = kayanKuyrukBekleyen.length - 1; i >= 0; i--) {
      kayanKuyrukBekleyen[i].bekle -= dt;
      if (kayanKuyrukBekleyen[i].bekle <= 0) {
        if (kayanlar.length < maxAyniAnda) {
          kayanlar.push(yeniKayanYildiz(kayanKuyrukBekleyen[i].ozel));
        }
        kayanKuyrukBekleyen.splice(i, 1);
      }
    }

    // Ayar 4'te ara sıra 2-3 yıldızlık küçük kayan yıldız yağmuru
    if (sev === 4) {
      yagmurSayac -= dt;
      if (yagmurSayac <= 0) {
        if (kayanKuyrukBekleyen.length === 0) {
          kucukYagmurPlanla(Math.random() < 0.5 ? 2 : 3);
        }
        yagmurSayac = yagmurAralik(false);
      }
    }

    kayanSayac -= dt;
    if (kayanSayac <= 0) {
      if (kayanlar.length < maxAyniAnda) {
        kayanlar.push(yeniKayanYildiz());
        // Ayar 3'te ara sıra yumuşak bir eşlikçi yıldız
        if (sev === 3 && Math.random() < 0.22 && kayanKuyrukBekleyen.length === 0) {
          kayanKuyrukBekleyen.push({ bekle: 0.22 + Math.random() * 0.25 });
        }
      }
      kayanSayac = kayanAralik(sev, false);
    }
  };

  const ciz = (dt) => {
    x.clearRect(0, 0, W, H);
    if (!etkin) {
      gokKatmanGuncelle(false);
      return;
    }

    const sabit = sabitMi();
    const gSev = sev === 0 ? 1 : sev;
    const g = geceMi();
    if (g !== sonGece) {
      sonGece = g;
      if (!g) maviHedefle(sev, true);
      sahneKur(false);
    }

    if (!sabit && dt > 0) {
      zaman += dt;
      if (hareketKaris < 1) {
        hareketKaris = Math.min(1, hareketKaris + dt / HAREKET_KARIS_SURE);
      }
      if (!g) guncelleGunduz(dt);
      else guncelleGece(dt);
    }

    const hk = sabit ? 0 : smoothstep(hareketKaris);
    const ol = Math.sqrt(Math.max(W, H) / 900);

    if (!g) {
      cizGokMavisi();
      cizGunes(zaman, sabit, gSev, hk);
      if (!sabit && hk > 0.001) {
        for (let kat = 0; kat < 3; kat++) {
          for (let i = 0; i < kuslar.length; i++) {
            if (kuslar[i].kat === kat) cizKus(kuslar[i], ol, hk);
          }
          for (let i = 0; i < kelebekler.length; i++) {
            if (kelebekler[i].kat === kat) cizKelebek(kelebekler[i], ol, hk);
          }
        }
      }
    } else {
      gokKatmanGuncelle(false);
      const ay = sabit ? ayKonumSabit() : ayKonum(zaman);
      cizGeceKaranlik();
      cizYildizlar(zaman, ay, sabit, hk);
      if (!sabit) cizKayanlar();
      cizAy(zaman, ay, sabit, gSev, hk);
      cizAyLekesi(zaman, ay, sabit, gSev, hk);
    }
  };

  const olc = () => {
    D = Math.min(2, devicePixelRatio || 1);
    const kutu = c.getBoundingClientRect();
    W = Math.max(1, Math.round(kutu.width || innerWidth));
    H = Math.max(1, Math.round(kutu.height || innerHeight));
    c.width = Math.round(W * D);
    c.height = Math.round(H * D);
    x.setTransform(D, 0, 0, D, 0, 0);
    gokKonumEsitle();
    gokSonYatay = null;
    sahneKur(true);
    ciz(0);
  };

  // Uygulamada yalnızca "Bahar" havası seçiliyken çalışır (orman.js açıp kapatır: BAHAR.etkin). Kütüphane ve Notlar ekranında çizilir, kitap okurken çizilmez.
  let etkin = false;
  try { etkin = localStorage.getItem("hava") === "bahar"; } catch (e) {}
  const nt = document.getElementById("notes");
  const ekranda = () => ((!lib || !lib.hidden) && (!rd || rd.hidden)) || (nt && !nt.hidden);
  const gorunur = () => etkin && sev > 0 && !azalt && !document.hidden && ekranda();

  const dur = () => {
    calis = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    gokKatmanGuncelle(false);
  };

  const kare = (t) => {
    if (!gorunur()) {
      dur();
      return;
    }
    rafId = requestAnimationFrame(kare);
    const dt = Math.min(0.05, Math.max(0, (t - son) / 1000));
    son = t;
    ciz(dt);
  };

  const basla = () => {
    gokKatmanGuncelle(false);
    if (calis || !gorunur()) return;
    calis = true;
    son = performance.now();
    rafId = requestAnimationFrame(kare);
  };

  const ekranDegisti = () => {
    if (gorunur()) {
      basla();
    } else {
      dur();
      if (!document.hidden && etkin && ekranda() && sabitMi()) {
        ciz(0);
      }
    }
  };

  addEventListener("resize", () => { if (etkin) olc(); });
  document.addEventListener("visibilitychange", () => (gorunur() ? basla() : dur()));
  new MutationObserver((list) => {
    for (let i = 0; i < list.length; i++) {
      if (list[i].attributeName === "data-tema" || list[i].attributeName === "data-kenar") {
        syncOrmG();
      }
    }
    if (geceMi() !== sonGece) {
      sonGece = geceMi();
      if (!sonGece) maviHedefle(sev, true);
      if (etkin) {
        sahneKur(false);
        ciz(0);
      } else {
        gokKatmanGuncelle(false);
      }
    }
  }).observe(h, { attributes: true, attributeFilter: ["class", "data-tema", "data-kenar"] });

  try {
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (h.hasAttribute("data-tema") || h.hasAttribute("data-kenar")) syncOrmG();
    });
  } catch (e) {}

  try {
    mqAzalt.addEventListener("change", (e) => {
      azalt = e.matches;
      if (azalt) {
        hareketKaris = 0;
        maviHedefle(sev, true);
        dur();
        sahneKur(false);
        if (etkin) ciz(0);
      } else {
        if (sev > 0) {
          ayFazOfset = AY_SABIT_U * AY_GECIS - zaman;
          hareketKaris = 0;
          sahneKur(false);
          if (etkin) {
            ciz(0);
            basla();
          }
        }
      }
    });
  } catch (e) {}

  if (rd) new MutationObserver(ekranDegisti).observe(rd, { attributes: true, attributeFilter: ["hidden"] });
  if (lib) new MutationObserver(ekranDegisti).observe(lib, { attributes: true, attributeFilter: ["hidden"] });
  if (nt) new MutationObserver(ekranDegisti).observe(nt, { attributes: true, attributeFilter: ["hidden"] });

  window.baharDegis = (n) => {
    const oncekiSev = sev;
    const yeniSev = clamp(parseInt(n, 10) || 0, 0, SEV.length - 1);
    sev = yeniSev;
    try {
      localStorage.setItem("baharsev", String(sev));
    } catch (e) {}

    if (sev === 0) {
      dur();
      hareketKaris = 0;
      maviHedefle(0, true);
      sahneKur(false);
      if (etkin) ciz(0);
      else gokKatmanGuncelle(false);
    } else {
      if (oncekiSev === 0 && !azalt) {
        ayFazOfset = AY_SABIT_U * AY_GECIS - zaman;
        hareketKaris = 0;
      } else if (azalt) {
        hareketKaris = 0;
      }
      maviHedefle(sev, false);
      sahneKur(false);
      if (etkin) {
        ciz(0);
        basla();
      } else {
        gokKatmanGuncelle(false);
      }
    }

    const b = document.getElementById("btnBahar");
    if (b) {
      b.dataset.sev = String(sev);
      b.title = b.ariaLabel = "Bahar: " + SEV[sev][0];
    }
    return SEV[sev][0];
  };

  window.BAHAR = {
    SEV,
    ayarla: window.baharDegis,
    seviye: () => sev,
    gece: (aktif) => {
      if (typeof aktif === "boolean") {
        h.classList.toggle("ormG", aktif);
        const g = geceMi();
        if (g !== sonGece) {
          sonGece = g;
          if (!g) maviHedefle(sev, true);
          if (etkin) {
            sahneKur(false);
            ciz(0);
          } else {
            gokKatmanGuncelle(false);
          }
        }
      }
      return geceMi();
    },
    etkin: (aktif, n) => {
      etkin = !!aktif;
      if (!etkin) {
        dur();
        x.clearRect(0, 0, c.width, c.height);
        gxCtx.clearRect(0, 0, gok.width, gok.height);
        gok.style.display = "none";
        gokSonP3 = -1;
        gokSonP4 = -1;
        return;
      }
      const hedefSev = typeof n === "number" ? clamp(n, 0, SEV.length - 1) : sev;
      sev = hedefSev;
      hareketKaris = sev > 0 && !azalt ? 1 : 0;
      maviHedefle(sev, true);
      olc();
      if (sev > 0) basla();
      else dur();
      const b = document.getElementById("btnBahar");
      if (b) {
        b.dataset.sev = String(sev);
        b.title = b.ariaLabel = "Bahar: " + SEV[sev][0];
      }
    },
    yenile: olc,
    basla,
    dur,
  };

  if (etkin) {
    hareketKaris = sev > 0 && !azalt ? 1 : 0;
    maviHedefle(sev, true);
    olc();
    if (sev > 0) basla();
    else dur();
    const b = document.getElementById("btnBahar");
    if (b) {
      b.dataset.sev = String(sev);
      b.title = b.ariaLabel = "Bahar: " + SEV[sev][0];
    }
  }
})();

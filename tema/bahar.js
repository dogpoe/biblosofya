/* ============================================================================
 * BibloSofya — Bahar Havası Arka Plan Modülü (cikti2/bahar.js)
 * ============================================================================
 * orman.js içindeki HAVA/KAR yapısına uyumlu, bağımsız Canvas 2D modülü.
 * - Gece/gündüz durumu: html.ormG sınıfı (data-tema / data-kenar / colorScheme
 *   veya doğrudan ormG sınıfı üzerinden algılanır).
 * - Yoğunluk seviyeleri: window.BAHAR_SEV || SEV (0..4, 0 = kapalı).
 * - Hareket azaltma: prefers-reduced-motion: reduce etkinse animasyon durur.
 * - Pil dostu çizim: Güneş, gece karanlık örtüsü, yıldızlar, ay, ay ışığı
 *   lekesi ve kayan yıldız kuyruğu başlangıçta küçük yardımcı tuvallere çizilir
 *   ve her karede yeniden gradyan üretmeden drawImage ile damgalanır.
 * - Ekrana hiçbir yazı, ışık huzmesi, lens parlaması veya ekstra parıltı/kıvılcım
 *   çizilmez (gecedeki tek ışık hareketi ince ve kısa kayan yıldızdır).
 *
 * AYARLAR (0 - 4):
 * ----------------
 * 0 — Bahar kapalı:
 *     Tuval temizlenir, animasyon döngüsü çalışmaz.
 *
 * 1 — Çok sakin:
 *     Gündüz: Yavaşça nefes alır gibi parlayıp sönen yumuşak sulu boya güneşi
 *             ve gökyüzünde 1–2 uzak kuş silueti. Kelebek yok.
 *     Gece  : Berrak karanlık ve bulutsuz gökyüzünde soldan sağa hafif bir yay
 *             çizerek yavaşça ilerleyen ay (~63–70 sn görünür geçiş; kenardan
 *             çıkınca kısa bir görünmez aradan sonra soldan yumuşakça doğar);
 *             ayın altındaki orman bölgesini izleyen çok hafif küçük ay ışığı
 *             lekesi; farklı boy ve parlaklıkta hafifçe yanıp sönen yıldızlar;
 *             nadir geçen ince, kısa bir kayan yıldız.
 *
 * 2 — Sakin:
 *     Gündüz: Güneş biraz daha parlak ve geniş; arka planda/uzakta ağır ağır
 *             uçan az sayıda derinlikli kelebek başlar; kelebeklerden daha az
 *             sayıda 2–3 kuş süzülür.
 *     Gece  : Daha fazla yıldız; ayı izleyen ay ışığı lekesi büyür ve belirginleşir;
 *             kayan yıldız biraz daha sık görünür (aynı anda en fazla 1).
 *
 * 3 — Orta:
 *     Gündüz: Daha parlak nefes alan güneş; 3 derinlik katmanlı daha fazla
 *             kelebek; kelebeklerden az sayıda kalacak biçimde 4–5 kuş.
 *     Gece  : Zenginleşen yıldızlı gökyüzü (gökyüzü koyu kalır); daha geniş ve
 *             parlak izleyen ay ışığı lekesi; orta sıklıkta kayan yıldız
 *             (aynı anda en fazla 1–2).
 *
 * 4 — Yoğun:
 *     Gündüz: En parlak ve sıcak nefes alan güneş; zengin derinlikli kelebekler;
 *             daha fazla tekil kuş ve ara sıra küçük bir kuş sürüsü (toplam kuş
 *             sayısı kelebeklerden her zaman az kalır).
 *     Gece  : En zengin sulu boya yıldızlı gece (gökyüzü yine koyu ve bulutsuz);
 *             en geniş ve parlak izleyen ay ışığı lekesi; daha sık ama bunaltıcı
 *             olmayan kayan yıldızlar (aynı anda en fazla 1–2).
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

  // Bahar seviyeleri: [ad, hız/parlaklık çarpanı, yoğunluk çarpanı]; 0 = kapalı
  const SEV = window.BAHAR_SEV || [
    ["Bahar kapalı", 0, 0],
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
  let kayanSayac = 2.5;

  // Ay hareketi sabitleri (ekran geçişi: görünür ~63-70 sn, toplam geçiş 78 sn + 7 sn görünmez ara)
  const AY_GECIS = 78;
  const AY_BEKLE = 7;
  const AY_DONGU = AY_GECIS + AY_BEKLE;
  const AY_BAS_U = 0.20; // Açılışta sol-üstte yumuşak ve dengeli başlangıç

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

  // 7. İnce, kısa kayan yıldız kuyruğu damgası (sağa bakan, ucu sağda)
  const kayanSprite = (() => {
    const s = tuvalYap(160, 16);
    const g = s.getContext("2d");
    const gr = g.createLinearGradient(2, 8, 154, 8);
    gr.addColorStop(0, "rgba(182, 206, 242, 0)");
    gr.addColorStop(0.35, "rgba(208, 226, 250, 0.26)");
    gr.addColorStop(0.76, "rgba(236, 244, 255, 0.72)");
    gr.addColorStop(1, "rgba(255, 253, 246, 0.98)");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(2, 8);
    g.quadraticCurveTo(96, 6.9, 154, 6.2);
    g.arc(154, 8, 1.8, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(96, 9.1, 2, 8);
    g.closePath();
    g.fill();
    return s;
  })();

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
  // GECE NESNELERİ: Hareketli Ay, Yıldız Havuzu ve Kayan Yıldızlar
  // ==========================================================================
  const ayKonum = (t) => {
    const yatay = yatayMi();
    const minBoy = Math.min(W, H);
    const r = clamp(minBoy * 0.046, 17, 28);
    const kenarPay = r * 2.5;
    const fazT = (t + AY_BAS_U * AY_GECIS) % AY_DONGU;

    if (fazT >= AY_GECIS) {
      return { gorunur: false, x: -kenarPay, y: H * 0.22, r, u: 0, kenarGor: 0 };
    }

    const u = fazT / AY_GECIS;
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

  const yildizHedefAdet = (s) => {
    const yatay = yatayMi();
    if (s <= 0) return 0;
    return yatay ? [0, 64, 118, 185, 265][s] : [0, 44, 82, 130, 190][s];
  };

  // Kayan yıldız sıklığı (ayar 1'de nadir, ayar 4'te daha sık ama bunaltıcı değil; en fazla 1-2)
  const kayanAralik = (s, ilkMi) => {
    if (ilkMi) return [99, 3.3, 2.2, 1.5, 1.0][s] || 4.0;
    const aralik = [
      [99, 99],
      [10.5, 15.5], // Ayar 1: nadir
      [5.4, 8.2],   // Ayar 2: sakin
      [3.3, 5.2],   // Ayar 3: orta
      [2.0, 3.4],   // Ayar 4: sık ama dingin
    ][s] || [10, 15];
    return aralik[0] + Math.random() * (aralik[1] - aralik[0]);
  };

  const yeniKayanYildiz = () => {
    const yatay = yatayMi();
    const ay = ayKonum(zaman);
    const yon = Math.random() < 0.55 ? 1 : -1;
    const aci = (0.28 + Math.random() * 0.27) * (yon > 0 ? 1 : -1); // ~16..31 derece aşağı
    const aciRad = yon > 0 ? aci : Math.PI + aci;

    let sx = 0;
    let sy = 0;
    for (let deneme = 0; deneme < 8; deneme++) {
      sx = yon > 0 ? W * (0.08 + Math.random() * 0.58) : W * (0.34 + Math.random() * 0.58);
      sy = H * (0.07 + Math.random() * (yatay ? 0.25 : 0.30));
      if (!ay.gorunur || Math.hypot(sx - ay.x, sy - ay.y) > ay.r * 3.0) break;
    }

    const mesafe = W * (yatay ? 0.16 + Math.random() * 0.12 : 0.22 + Math.random() * 0.16);
    const sure = 0.82 + Math.random() * 0.36;
    const kuyruk = yatay ? 74 + Math.random() * 54 : 50 + Math.random() * 34;
    const kalinlik = 1.25 + Math.random() * 0.65;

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
      parlaklik: 0.78 + Math.random() * 0.20,
    };
  };

  // ==========================================================================
  // SAHNE KURULUMU
  // ==========================================================================
  const sahneKur = (tamYenile) => {
    const yatay = yatayMi();
    const rng = makeRng(sev * 7919 + (yatay ? 313 : 107));

    // --- Gündüz: Kelebekler (eskisiyle birebir aynı sayılar) ---
    kelebekler = [];
    if (sev >= 2) {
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

    // --- Gündüz: Kuşlar (ayar 1'den başlar; kelebeklerden her zaman az) ---
    kuslar = [];
    suruSayac = 9.5;
    if (sev >= 1) {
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

    // Kayan yıldız zamanlayıcısını ayara uyarla (uçanları kesme)
    if (sev <= 0 || tamYenile) {
      kayanlar = [];
      kayanSayac = kayanAralik(sev, true);
    } else {
      kayanSayac = Math.min(kayanSayac, kayanAralik(sev, true));
    }
  };

  // ==========================================================================
  // ÇİZİM FONKSİYONLARI
  // ==========================================================================

  // Gündüz: Yavaş nefes alan yumuşak sulu boya güneşi (önceden çizilmiş damgalarla)
  const cizGunes = (t) => {
    const yatay = yatayMi();
    const minBoy = Math.min(W, H);
    const gx = W * 0.74;
    const gy = yatay ? H * 0.17 : H * 0.13;
    const nefes = 0.5 + 0.5 * Math.sin(t * 0.84 - 0.5);

    const cekirdekOlcek = [0, 0.056, 0.068, 0.080, 0.094][sev];
    const haleOlcek = [0, 0.19, 0.24, 0.30, 0.36][sev];
    const cekirdekOp = [0, 0.32, 0.46, 0.62, 0.76][sev] + nefes * [0, 0.10, 0.12, 0.14, 0.15][sev];
    const haleOp = [0, 0.15, 0.23, 0.31, 0.40][sev] + nefes * [0, 0.06, 0.08, 0.09, 0.10][sev];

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

  // Gündüz: Sulu boya kelebek çizimi (değiştirilmedi)
  const cizKelebek = (b, ol) => {
    const s = 9.8 * b.olcek * ol;
    const faz = b.kanatFaz;
    const acik = 0.20 + 0.80 * Math.pow(0.5 + 0.5 * Math.sin(faz), 0.85);
    const yukari = Math.cos(faz);

    x.save();
    x.translate(b.x, b.y);
    x.scale(b.yon, 1);
    x.rotate(-0.14 + yukari * 0.07);
    x.globalAlpha = b.op;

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

  // Gündüz: Zarif iki eklemli sulu boya kuş silueti (değiştirilmedi)
  const cizKus = (k, ol) => {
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
    x.globalAlpha = k.op;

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

  // Gece: Sulu boya yıldızları (ayar 1'den itibaren artarak, önceden çizilmiş damgalarla)
  const cizYildizlar = (t, ay) => {
    const adet = Math.min(yildizHavuz.length, yildizHedefAdet(sev));
    if (adet <= 0) return;
    const sevPar = [0, 0.88, 0.94, 0.98, 1.04][sev];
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
      const tit =
        0.58 +
        0.32 * Math.sin(t * s.hiz + s.faz) +
        0.10 * Math.sin(t * s.hiz2 + s.faz2);
      const a = clamp(s.bazOp * tit * sevPar * ayGizle, 0.05, 0.96);
      const R = s.r * (0.94 + tit * 0.10);
      x.globalAlpha = a;
      x.drawImage(yildizSprites[s.renkIdx], s.x - R, s.y - R, R * 2, R * 2);
    }
    x.restore();
  };

  // Gece: İnce, kısa kayan yıldızlar
  const cizKayanlar = () => {
    if (!kayanlar.length) return;
    x.save();
    for (let i = 0; i < kayanlar.length; i++) {
      const m = kayanlar[i];
      const u = clamp(m.yas / m.sure, 0, 1);
      const zarf = Math.pow(Math.sin(u * Math.PI), 0.72);
      if (zarf <= 0.01) continue;

      const hx = m.x0 + m.vx * m.yas;
      const hy = m.y0 + m.vy * m.yas;
      // Girişte kuyruk uzar, sönerken başa doğru zarifçe kısalır
      const kuyrukOran = u < 0.25 ? 0.35 + 0.65 * (u / 0.25) : u > 0.68 ? 1 - 0.65 * ((u - 0.68) / 0.32) : 1;
      const len = m.kuyruk * kuyrukOran;
      const thick = m.kalinlik;

      x.save();
      x.translate(hx, hy);
      x.rotate(m.aci);
      x.globalAlpha = zarf * m.parlaklik;
      x.drawImage(kayanSprite, -len, -thick * 4, len + thick * 1.2, thick * 8);
      const hr = thick * 2.2;
      x.drawImage(yildizSprites[0], -hr, -hr, hr * 2, hr * 2);
      x.restore();
    }
    x.restore();
  };

  // Gece: Soldan sağa hafif yay çizerek ilerleyen yumuşak sulu boya ayı (damgalı)
  const cizAy = (t, ay) => {
    if (!ay.gorunur || ay.kenarGor <= 0.005) return;
    const r = ay.r;
    const nefes = 0.5 + 0.5 * Math.sin(t * 0.55);
    const haleOp = ([0, 0.11, 0.14, 0.17, 0.20][sev] + nefes * 0.02) * ay.kenarGor;
    const haleR = r * 2.15;
    const ayPar = [0, 0.86, 0.90, 0.94, 0.98][sev] * ay.kenarGor;

    x.save();
    x.globalAlpha = haleOp;
    x.drawImage(ayHaleSprite, ay.x - haleR, ay.y - haleR, haleR * 2, haleR * 2);

    x.globalAlpha = ayPar;
    const diskR = r * (64 / 60);
    x.drawImage(ayDiskSprite, ay.x - diskR, ay.y - diskR, diskR * 2, diskR * 2);
    x.restore();
  };

  // Gece: Ayı izleyerek ormanın ayın altındaki bölgesinde yavaşça kayan ay ışığı lekesi
  const cizAyLekesi = (t, ay) => {
    if (!ay.gorunur || ay.kenarGor <= 0.005 || sev <= 0) return;
    const yatay = yatayMi();
    const olcek = [0, 0.72, 1.0, 1.32, 1.64][sev];
    const parlaklik = [0, 0.12, 0.22, 0.33, 0.43][sev];
    const rx = (yatay ? W * 0.078 : W * 0.128) * olcek;
    const ry = (yatay ? H * 0.088 : H * 0.060) * olcek;
    const nefes = 0.96 + 0.04 * Math.sin(t * 0.62 + 0.8);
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

    const maxAyniAnda = sev >= 3 ? 2 : 1;
    kayanSayac -= dt;
    if (kayanSayac <= 0) {
      if (kayanlar.length < maxAyniAnda) {
        kayanlar.push(yeniKayanYildiz());
      }
      kayanSayac = kayanAralik(sev, false);
    }
  };

  const ciz = (dt) => {
    x.clearRect(0, 0, W, H);
    if (sev <= 0) return;

    const g = geceMi();
    if (g !== sonGece) {
      sonGece = g;
      sahneKur(false);
    }

    if (dt > 0) {
      zaman += dt;
      if (!g) guncelleGunduz(dt);
      else guncelleGece(dt);
    }

    const ol = Math.sqrt(Math.max(W, H) / 900);

    if (!g) {
      cizGunes(zaman);
      for (let kat = 0; kat < 3; kat++) {
        for (let i = 0; i < kuslar.length; i++) {
          if (kuslar[i].kat === kat) cizKus(kuslar[i], ol);
        }
        for (let i = 0; i < kelebekler.length; i++) {
          if (kelebekler[i].kat === kat) cizKelebek(kelebekler[i], ol);
        }
      }
    } else {
      const ay = ayKonum(zaman);
      cizGeceKaranlik();
      cizYildizlar(zaman, ay);
      cizKayanlar();
      cizAy(zaman, ay);
      cizAyLekesi(zaman, ay);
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
    sahneKur(true);
    ciz(0);
  };

  // Uygulamada yalnızca "Bahar" havası seçiliyken çalışır (orman.js açıp kapatır: BAHAR.etkin). Kütüphane ve Notlar ekranında çizilir, kitap okurken çizilmez.
  let etkin = false;
  try { etkin = localStorage.getItem("hava") === "bahar"; } catch (e) {}
  const nt = document.getElementById("notes");
  const gorunur = () => etkin && sev > 0 && !document.hidden && (((!lib || !lib.hidden) && (!rd || rd.hidden)) || (nt && !nt.hidden));

  const dur = () => {
    calis = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const kare = (t) => {
    if (azalt || !gorunur()) {
      dur();
      return;
    }
    rafId = requestAnimationFrame(kare);
    const dt = Math.min(0.05, Math.max(0, (t - son) / 1000));
    son = t;
    ciz(dt);
  };

  const basla = () => {
    if (azalt || calis || !gorunur()) return;
    calis = true;
    son = performance.now();
    rafId = requestAnimationFrame(kare);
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
      if (etkin) {
        sahneKur(false);
        ciz(0);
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
        dur();
        ciz(0);
      } else {
        basla();
      }
    });
  } catch (e) {}

  if (rd) new MutationObserver(() => (gorunur() ? basla() : dur())).observe(rd, { attributes: true, attributeFilter: ["hidden"] });
  if (lib) new MutationObserver(() => (gorunur() ? basla() : dur())).observe(lib, { attributes: true, attributeFilter: ["hidden"] });
  if (nt) new MutationObserver(() => (gorunur() ? basla() : dur())).observe(nt, { attributes: true, attributeFilter: ["hidden"] });

  window.baharDegis = (n) => {
    const yeniSev = clamp(parseInt(n, 10) || 0, 0, SEV.length - 1);
    sev = yeniSev;
    try {
      localStorage.setItem("baharsev", String(sev));
    } catch (e) {}
    sahneKur(false);
    ciz(0);
    if (sev > 0) basla();
    else dur();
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
      if (typeof aktif === "boolean") h.classList.toggle("ormG", aktif);
      return geceMi();
    },
    etkin: (aktif, n) => {
      etkin = !!aktif;
      if (!etkin) {
        dur();
        x.clearRect(0, 0, c.width, c.height);
        return;
      }
      if (typeof n === "number") sev = clamp(n, 0, SEV.length - 1);
      olc();
      window.baharDegis(sev);
    },
    yenile: olc,
    basla,
    dur,
  };

  if (etkin) {
    olc();
    window.baharDegis(sev);
  }
})();

(() => {
  'use strict';

  const DEFAULT_BASE = 'tema/ruzgar';
  const MAX_DPR = 1.5;
  const MIN_FRAME_MS = 1000 / 30 - 2.0; // ~30 fps cap (tolerance avoids 60Hz jitter drops)
  const FADE_MS = 350;
  const RAMP_MS = 1000;
  const STRIPS_Y = 14;
  const COLS_X = 2;
  const MAX_BATCH_TREES = 48;
  const MAX_GL_ASSETS = 4;

  // Wind intensity presets (0 = stopped, 1 = whisper, 4 = noticeable yet calm)
  const WIND_PRESETS = [
    { amp: 0.000, speed: 0.00, gustDepth: 0.00, tipLagAmp: 0.00 },
    { amp: 0.015, speed: 0.72, gustDepth: 0.58, tipLagAmp: 0.20 },
    { amp: 0.030, speed: 0.88, gustDepth: 0.66, tipLagAmp: 0.24 },
    { amp: 0.048, speed: 1.04, gustDepth: 0.74, tipLagAmp: 0.28 },
    { amp: 0.068, speed: 1.20, gustDepth: 0.80, tipLagAmp: 0.34 },
  ];

  // ---- Media queries ----
  const mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const mqLand = window.matchMedia ? window.matchMedia('(orientation: landscape) and (min-width: 700px)') : null;

  function addMQListener(mq, fn) {
    if (!mq) return;
    if (mq.addEventListener) mq.addEventListener('change', fn);
    else if (mq.addListener) mq.addListener(fn);
  }

  function computeOrient() {
    if (mqLand) return mqLand.matches ? 'yat' : 'dik';
    return (window.innerWidth > window.innerHeight && window.innerWidth >= 700) ? 'yat' : 'dik';
  }

  // ---- Module state ----
  let weather = 'bahar'; // 'bahar' | 'yagmur'
  let isNight = false;
  let orient = computeOrient();
  let reducedMotion = mqReduce ? mqReduce.matches : false;

  let targetWind = 0;
  let smoothWind = 0;
  let rampFrom = 0;
  let rampTo = 0;
  let rampStartMs = 0;

  let simTime = 0;
  let lastRenderTs = 0;
  let rafId = 0;

  let canvas = null;
  let canvasVisible = false;
  let domObserver = null;
  const observedEls = new Set();

  let gl = null;
  let glReady = false;
  let glFailed = false;
  let contextLost = false;
  let progBg = null;
  let progTree = null;
  let bgVbo = null;
  let locBg = null;
  let locTree = null;
  const swayBuf = new Float32Array(MAX_BATCH_TREES * 3);

  const assetCache = new Map();
  const pendingLoads = new Map();
  const glAssetOrder = [];
  let activeAsset = null;
  let loadSeq = 0;

  // ---- Path & Variant Helpers ----
  function getBasePath() {
    const raw = (typeof window.RUZGAR_YOL === 'string' && window.RUZGAR_YOL.length > 0)
      ? window.RUZGAR_YOL
      : DEFAULT_BASE;
    return raw.replace(/\/+$/, '');
  }

  function currentVariantKey() {
    return `${weather}-${isNight ? 'gece' : 'gunduz'}-${orient}`;
  }

  function isElVisible(el) {
    if (!el) return false;
    if (el.hidden || el.hasAttribute('hidden')) return false;
    if (el.style && el.style.display === 'none') return false;
    return true;
  }

  function isElHidden(el) {
    if (!el) return true;
    return Boolean(el.hidden || el.hasAttribute('hidden') || (el.style && el.style.display === 'none'));
  }

  function uiAllows() {
    const lib = document.getElementById('library');
    const reader = document.getElementById('reader');
    const notes = document.getElementById('notes');
    return (isElVisible(lib) && isElHidden(reader)) || isElVisible(notes);
  }

  function canRun() {
    return targetWind > 0
      && !reducedMotion
      && !document.hidden
      && !glFailed
      && !contextLost
      && Boolean(canvas && canvas.isConnected)
      && uiAllows();
  }

  // ---- Deterministic per-tree wind physics ----
  function hashFloat(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function enrichTrees(meta) {
    const W = Math.max(1, meta.width || 1);
    const trees = Array.isArray(meta.trees) ? meta.trees : [];
    let maxTreeH = 1;
    for (let i = 0; i < trees.length; i++) {
      if (trees[i].height > maxTreeH) maxTreeH = trees[i].height;
    }
    return trees.map((t, idx) => {
      const h1 = hashFloat(t.id * 17.3 + t.tipX * 0.13);
      const h2 = hashFloat(t.id * 43.1 + t.tipY * 0.19);
      const h3 = hashFloat(t.id * 91.7 + idx * 7.1);
      const heightRatio = t.height / maxTreeH;
      const period = 3.6 + 2.3 * heightRatio + h1 * 1.1;
      const omega = (Math.PI * 2) / period;
      const phase = idx * 2.3999632 + h2 * 1.4;
      const depthAmp = Math.pow(t.depth, 1.75);
      const ampVar = 0.84 + h3 * 0.34;
      return {
        id: t.id,
        ax: t.ax,
        ay: t.ay,
        w: t.w,
        h: t.h,
        x: t.x,
        y: t.y,
        tipX: t.tipX,
        tipY: t.tipY,
        baseY: t.baseY,
        xNorm: t.tipX / W,
        omega,
        phase,
        depthAmp,
        ampVar,
        effH: Math.max(40, t.baseY - t.tipY),
      };
    });
  }

  function writeTreeSway(out, offset, tree, t, windLevel) {
    if (windLevel <= 0.0001) {
      out[offset] = 0;
      out[offset + 1] = 0;
      out[offset + 2] = 0;
      return;
    }

    const clamped = windLevel < 0 ? 0 : (windLevel > 4 ? 4 : windLevel);
    const lo = Math.floor(clamped);
    const hi = lo < 4 ? lo + 1 : 4;
    const frac = clamped - lo;
    const pLo = WIND_PRESETS[lo];
    const pHi = WIND_PRESETS[hi];

    const amp = pLo.amp + (pHi.amp - pLo.amp) * frac;
    const spd = pLo.speed + (pHi.speed - pLo.speed) * frac;
    const gustDepth = pLo.gustDepth + (pHi.gustDepth - pLo.gustDepth) * frac;
    const tipLagAmp = pLo.tipLagAmp + (pHi.tipLagAmp - pLo.tipLagAmp) * frac;

    const ts = t * spd;

    const g1 = 0.5 + 0.5 * Math.sin(ts * 0.62 - tree.xNorm * 2.15);
    const g2 = 0.5 + 0.5 * Math.sin(ts * 0.97 - tree.xNorm * 3.10 + 1.35);
    const g3 = 0.5 + 0.5 * Math.sin(ts * 0.37 - tree.xNorm * 1.25 + 2.70);
    const gustWave = Math.pow(0.50 * g1 + 0.32 * g2 + 0.18 * g3, 1.35);
    const gust = (1.0 - gustDepth) + gustDepth * gustWave;

    const ph = ts * tree.omega + tree.phase;
    const osc = 0.64 * Math.sin(ph)
              + 0.25 * Math.sin(ph * 1.618 + 0.9)
              + 0.11 * Math.sin(ph * 2.37 + 2.1);

    const sway = 0.38 * gust + 0.68 * gust * osc;

    const phLag = (ts - 0.32) * tree.omega + tree.phase;
    const oscLag = 0.68 * Math.sin(phLag) + 0.32 * Math.sin(phLag * 1.618 + 0.9);
    const tipWhip = tipLagAmp * gust * oscLag;

    const maxPx = tree.effH * amp * tree.depthAmp * tree.ampVar;
    const trunkDx = maxPx * sway;
    const tipWhipDx = maxPx * tipWhip;
    const flutterDx = Math.sin(t * (tree.omega * 2.15) + tree.phase * 1.9) * (Math.abs(trunkDx) * 0.14);

    out[offset] = trunkDx;
    out[offset + 1] = tipWhipDx;
    out[offset + 2] = flutterDx;
  }

  // ---- On-demand Asset Loading ----
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('img'));
      img.src = src;
    });
  }

  function loadVariant(vkey) {
    if (assetCache.has(vkey)) return Promise.resolve(assetCache.get(vkey));
    if (pendingLoads.has(vkey)) return pendingLoads.get(vkey);

    const dir = `${getBasePath()}/${vkey}`;
    const p = fetch(`${dir}/meta.json`, { cache: 'default' })
      .then((res) => {
        if (!res.ok) throw new Error('meta');
        return res.json();
      })
      .then((meta) => {
        const bgFile = meta.bg || 'bg.webp';
        const atlasFile = meta.atlas || 'trees.webp';
        return Promise.all([
          Promise.resolve(meta),
          loadImage(`${dir}/${bgFile}`),
          loadImage(`${dir}/${atlasFile}`),
        ]);
      })
      .then(([meta, bgImg, atlasImg]) => {
        const entry = {
          key: vkey,
          meta,
          trees: enrichTrees(meta),
          bgImg,
          atlasImg,
          glBgTex: null,
          glAtlasTex: null,
          treeVbo: null,
          treeIbo: null,
          batches: null,
        };
        assetCache.set(vkey, entry);
        pendingLoads.delete(vkey);
        return entry;
      })
      .catch(() => {
        pendingLoads.delete(vkey);
        return null;
      });

    pendingLoads.set(vkey, p);
    return p;
  }

  // ---- WebGL1 Single-Pass Renderer ----
  function compileShader(ctx, type, src) {
    const sh = ctx.createShader(type);
    if (!sh) return null;
    ctx.shaderSource(sh, src);
    ctx.compileShader(sh);
    if (!ctx.getShaderParameter(sh, ctx.COMPILE_STATUS)) {
      ctx.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(ctx, vsSrc, fsSrc) {
    const vs = compileShader(ctx, ctx.VERTEX_SHADER, vsSrc);
    const fs = compileShader(ctx, ctx.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) {
      if (vs) ctx.deleteShader(vs);
      if (fs) ctx.deleteShader(fs);
      return null;
    }
    const prog = ctx.createProgram();
    if (!prog) {
      ctx.deleteShader(vs);
      ctx.deleteShader(fs);
      return null;
    }
    ctx.attachShader(prog, vs);
    ctx.attachShader(prog, fs);
    ctx.linkProgram(prog);
    ctx.deleteShader(vs);
    ctx.deleteShader(fs);
    if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
      ctx.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  function initGL() {
    if (glReady && gl && !gl.isContextLost()) return true;
    if (!canvas || contextLost) return false;

    const opts = {
      alpha: false,
      antialias: true,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    };

    let ctx = null;
    try {
      ctx = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    } catch (_) {
      ctx = null;
    }

    if (!ctx || ctx.isContextLost()) {
      glFailed = true;
      glReady = false;
      return false;
    }

    const bgVS = `
      attribute vec2 a_pos;
      attribute vec2 a_uv;
      uniform vec2 u_imgSize;
      uniform vec4 u_viewRect;
      varying vec2 v_uv;
      void main() {
        vec2 imgPx = a_pos * u_imgSize;
        vec2 ndc = imgPx * u_viewRect.zw + u_viewRect.xy;
        gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
        v_uv = a_uv;
      }
    `;

    const commonFS = `
      precision mediump float;
      uniform sampler2D u_tex;
      varying vec2 v_uv;
      void main() {
        gl_FragColor = texture2D(u_tex, v_uv);
      }
    `;

    // Single-pass batched tree vertex shader: exact cantilever bending + vertical drop + outer-branch flutter
    const treeVS = `
      attribute vec2 a_pos;
      attribute vec2 a_uv;
      attribute vec4 a_bend;
      attribute float a_idx;
      uniform vec3 u_sway[${MAX_BATCH_TREES}];
      uniform vec4 u_viewRect;
      varying vec2 v_uv;
      void main() {
        vec3 sw = u_sway[int(a_idx + 0.5)];
        float dx = sw.x * a_bend.x + sw.y * a_bend.y + sw.z * a_bend.z;
        float dy = dx * dx * a_bend.w;
        vec2 posPx = vec2(a_pos.x + dx, a_pos.y + dy);
        vec2 ndc = posPx * u_viewRect.zw + u_viewRect.xy;
        gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
        v_uv = a_uv;
      }
    `;

    const pBg = createProgram(ctx, bgVS, commonFS);
    const pTree = createProgram(ctx, treeVS, commonFS);
    if (!pBg || !pTree) {
      if (pBg) ctx.deleteProgram(pBg);
      if (pTree) ctx.deleteProgram(pTree);
      glFailed = true;
      glReady = false;
      return false;
    }

    const vbo = ctx.createBuffer();
    if (!vbo) {
      ctx.deleteProgram(pBg);
      ctx.deleteProgram(pTree);
      glFailed = true;
      glReady = false;
      return false;
    }
    ctx.bindBuffer(ctx.ARRAY_BUFFER, vbo);
    ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([
      0, 0, 0, 0,
      1, 0, 1, 0,
      0, 1, 0, 1,
      1, 1, 1, 1,
    ]), ctx.STATIC_DRAW);

    gl = ctx;
    progBg = pBg;
    progTree = pTree;
    bgVbo = vbo;

    locBg = {
      a_pos: ctx.getAttribLocation(pBg, 'a_pos'),
      a_uv: ctx.getAttribLocation(pBg, 'a_uv'),
      u_imgSize: ctx.getUniformLocation(pBg, 'u_imgSize'),
      u_viewRect: ctx.getUniformLocation(pBg, 'u_viewRect'),
      u_tex: ctx.getUniformLocation(pBg, 'u_tex'),
    };
    locTree = {
      a_pos: ctx.getAttribLocation(pTree, 'a_pos'),
      a_uv: ctx.getAttribLocation(pTree, 'a_uv'),
      a_bend: ctx.getAttribLocation(pTree, 'a_bend'),
      a_idx: ctx.getAttribLocation(pTree, 'a_idx'),
      u_sway: ctx.getUniformLocation(pTree, 'u_sway[0]'),
      u_viewRect: ctx.getUniformLocation(pTree, 'u_viewRect'),
      u_tex: ctx.getUniformLocation(pTree, 'u_tex'),
    };

    ctx.blendFunc(ctx.SRC_ALPHA, ctx.ONE_MINUS_SRC_ALPHA);
    glReady = true;
    glFailed = false;
    return true;
  }

  function createGLTexture(ctx, img) {
    const tex = ctx.createTexture();
    ctx.bindTexture(ctx.TEXTURE_2D, tex);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
    ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, ctx.RGBA, ctx.UNSIGNED_BYTE, img);
    return tex;
  }

  function releaseAssetGL(entry) {
    if (!entry) return;
    if (gl && !gl.isContextLost()) {
      if (entry.glBgTex) gl.deleteTexture(entry.glBgTex);
      if (entry.glAtlasTex) gl.deleteTexture(entry.glAtlasTex);
      if (entry.treeVbo) gl.deleteBuffer(entry.treeVbo);
      if (entry.treeIbo) gl.deleteBuffer(entry.treeIbo);
    }
    entry.glBgTex = null;
    entry.glAtlasTex = null;
    entry.treeVbo = null;
    entry.treeIbo = null;
    entry.batches = null;
  }

  function invalidateAllGL() {
    assetCache.forEach((entry) => {
      entry.glBgTex = null;
      entry.glAtlasTex = null;
      entry.treeVbo = null;
      entry.treeIbo = null;
      entry.batches = null;
    });
    glAssetOrder.length = 0;
    gl = null;
    progBg = null;
    progTree = null;
    bgVbo = null;
    locBg = null;
    locTree = null;
  }

  function buildTreeMesh(ctx, entry) {
    const trees = entry.trees;
    const atlasW = entry.meta.atlasW;
    const atlasH = entry.meta.atlasH;
    const vertsPerTree = (COLS_X + 1) * (STRIPS_Y + 1);
    const indicesPerTree = COLS_X * STRIPS_Y * 6;
    const totalVerts = trees.length * vertsPerTree;
    const totalIndices = trees.length * indicesPerTree;

    // 9 floats per vertex: pos(2), uv(2), bend(4), localIdx(1)
    const verts = new Float32Array(totalVerts * 9);
    const indices = new Uint16Array(totalIndices);
    const batches = [];

    let vOff = 0;
    let iOff = 0;
    let baseVert = 0;
    const stride = COLS_X + 1;

    for (let start = 0; start < trees.length; start += MAX_BATCH_TREES) {
      const count = Math.min(MAX_BATCH_TREES, trees.length - start);
      const batchIndexOffset = iOff;

      for (let localIdx = 0; localIdx < count; localIdx++) {
        const tr = trees[start + localIdx];
        const trunkNormX = (tr.tipX - tr.x) / Math.max(1, tr.w);
        const effH = tr.effH;
        const invEffH = 0.35 / Math.max(effH, 40.0);

        for (let j = 0; j <= STRIPS_Y; j++) {
          const gy = j / STRIPS_Y;
          const imgY = tr.y + gy * tr.h;
          const uvY = (tr.ay + gy * tr.h) / atlasH;
          const rawU = (tr.baseY - imgY) / Math.max(effH, 1.0);
          const u = rawU < 0 ? 0 : (rawU > 1 ? 1 : rawU);
          const u2 = u * u;
          const b1 = 0.26 * u2 + 0.74 * u2 * u;
          const b2 = u2 * u2;

          for (let i = 0; i <= COLS_X; i++) {
            const gx = i / COLS_X;
            const imgX = tr.x + gx * tr.w;
            const uvX = (tr.ax + gx * tr.w) / atlasW;
            const b3 = Math.abs(gx - trunkNormX) * u2;

            verts[vOff++] = imgX;
            verts[vOff++] = imgY;
            verts[vOff++] = uvX;
            verts[vOff++] = uvY;
            verts[vOff++] = b1;
            verts[vOff++] = b2;
            verts[vOff++] = b3;
            verts[vOff++] = invEffH;
            verts[vOff++] = localIdx;
          }
        }

        for (let j = 0; j < STRIPS_Y; j++) {
          for (let i = 0; i < COLS_X; i++) {
            const a = baseVert + j * stride + i;
            const b = a + 1;
            const c = a + stride;
            const d = c + 1;
            indices[iOff++] = a;
            indices[iOff++] = b;
            indices[iOff++] = c;
            indices[iOff++] = b;
            indices[iOff++] = d;
            indices[iOff++] = c;
          }
        }
        baseVert += vertsPerTree;
      }

      batches.push({
        start,
        count,
        indexByteOffset: batchIndexOffset * 2,
        indexCount: count * indicesPerTree,
      });
    }

    const treeVbo = ctx.createBuffer();
    ctx.bindBuffer(ctx.ARRAY_BUFFER, treeVbo);
    ctx.bufferData(ctx.ARRAY_BUFFER, verts, ctx.STATIC_DRAW);

    const treeIbo = ctx.createBuffer();
    ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, treeIbo);
    ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, indices, ctx.STATIC_DRAW);

    entry.treeVbo = treeVbo;
    entry.treeIbo = treeIbo;
    entry.batches = batches;
  }

  function ensureVariantGL(entry) {
    if (!gl || gl.isContextLost()) return false;
    if (!entry.glBgTex) entry.glBgTex = createGLTexture(gl, entry.bgImg);
    if (!entry.glAtlasTex) entry.glAtlasTex = createGLTexture(gl, entry.atlasImg);
    if (!entry.treeVbo || !entry.treeIbo || !entry.batches) buildTreeMesh(gl, entry);

    const pos = glAssetOrder.indexOf(entry);
    if (pos !== -1) glAssetOrder.splice(pos, 1);
    glAssetOrder.push(entry);
    while (glAssetOrder.length > MAX_GL_ASSETS) {
      const oldest = glAssetOrder.shift();
      if (oldest && oldest !== entry && oldest !== activeAsset) {
        releaseAssetGL(oldest);
      }
    }
    return true;
  }

  // Exact match to CSS: background: ... 50% 100% / cover no-repeat
  function syncCanvasSize() {
    if (!canvas) return { vw: 1, vh: 1 };
    const vw = Math.max(1, canvas.clientWidth || window.innerWidth || 1);
    const vh = Math.max(1, canvas.clientHeight || window.innerHeight || 1);
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const cw = Math.max(1, Math.round(vw * dpr));
    const ch = Math.max(1, Math.round(vh * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    return { vw, vh };
  }

  function renderWebGL(entry, t, windLevel) {
    if (!glReady || !gl || gl.isContextLost() || !entry) return;
    if (!ensureVariantGL(entry)) return;

    const { vw, vh } = syncCanvasSize();
    gl.viewport(0, 0, canvas.width, canvas.height);

    const imgW = entry.meta.width;
    const imgH = entry.meta.height;
    const scale = Math.max(vw / imgW, vh / imgH);
    const offX = (vw - imgW * scale) * 0.5;
    const offY = vh - imgH * scale;

    const sx = (2.0 * scale) / vw;
    const sy = (2.0 * scale) / vh;
    const ox = (2.0 * offX) / vw - 1.0;
    const oy = (2.0 * offY) / vh - 1.0;

    // 1. Draw inpainted background quad
    gl.disable(gl.BLEND);
    gl.useProgram(progBg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, entry.glBgTex);
    gl.uniform1i(locBg.u_tex, 0);
    gl.uniform2f(locBg.u_imgSize, imgW, imgH);
    gl.uniform4f(locBg.u_viewRect, ox, oy, sx, sy);

    gl.bindBuffer(gl.ARRAY_BUFFER, bgVbo);
    gl.enableVertexAttribArray(locBg.a_pos);
    gl.enableVertexAttribArray(locBg.a_uv);
    gl.vertexAttribPointer(locBg.a_pos, 2, gl.FLOAT, false, 16, 0);
    gl.vertexAttribPointer(locBg.a_uv, 2, gl.FLOAT, false, 16, 8);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(locBg.a_pos);
    gl.disableVertexAttribArray(locBg.a_uv);

    if (!entry.trees.length || !entry.batches.length) return;

    // 2. Draw all trees in a single pass
    gl.enable(gl.BLEND);
    gl.useProgram(progTree);
    gl.bindTexture(gl.TEXTURE_2D, entry.glAtlasTex);
    gl.uniform1i(locTree.u_tex, 0);
    gl.uniform4f(locTree.u_viewRect, ox, oy, sx, sy);

    gl.bindBuffer(gl.ARRAY_BUFFER, entry.treeVbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, entry.treeIbo);

    const strideBytes = 36; // 9 * 4
    gl.enableVertexAttribArray(locTree.a_pos);
    gl.enableVertexAttribArray(locTree.a_uv);
    gl.enableVertexAttribArray(locTree.a_bend);
    gl.enableVertexAttribArray(locTree.a_idx);
    gl.vertexAttribPointer(locTree.a_pos, 2, gl.FLOAT, false, strideBytes, 0);
    gl.vertexAttribPointer(locTree.a_uv, 2, gl.FLOAT, false, strideBytes, 8);
    gl.vertexAttribPointer(locTree.a_bend, 4, gl.FLOAT, false, strideBytes, 16);
    gl.vertexAttribPointer(locTree.a_idx, 1, gl.FLOAT, false, strideBytes, 32);

    const trees = entry.trees;
    for (let b = 0; b < entry.batches.length; b++) {
      const batch = entry.batches[b];
      for (let i = 0; i < batch.count; i++) {
        writeTreeSway(swayBuf, i * 3, trees[batch.start + i], t, windLevel);
      }
      gl.uniform3fv(locTree.u_sway, swayBuf);
      gl.drawElements(gl.TRIANGLES, batch.indexCount, gl.UNSIGNED_SHORT, batch.indexByteOffset);
    }

    gl.disableVertexAttribArray(locTree.a_pos);
    gl.disableVertexAttribArray(locTree.a_uv);
    gl.disableVertexAttribArray(locTree.a_bend);
    gl.disableVertexAttribArray(locTree.a_idx);
  }

  // ---- Loop & Visibility Control ----
  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastRenderTs = 0;
  }

  function hideCanvas() {
    if (canvas) {
      canvas.style.transition = 'none';
      canvas.style.opacity = '0';
      canvas.style.display = 'none';
    }
    canvasVisible = false;
  }

  function revealAndStart(entry) {
    if (!canRun() || !entry) return;
    if (!initGL()) {
      hideCanvas();
      stopLoop();
      return;
    }

    activeAsset = entry;
    const now = performance.now();

    // Start at rest while fading in so #arka -> #ruzgar has zero jump/ghosting, then smoothly ramp wind
    smoothWind = 0;
    rampFrom = 0;
    rampTo = targetWind;
    rampStartMs = now + FADE_MS;

    canvas.style.transition = 'none';
    canvas.style.opacity = '0';
    canvas.style.display = 'block';
    renderWebGL(entry, simTime, 0);
    void canvas.offsetWidth;
    canvas.style.transition = `opacity ${FADE_MS}ms ease`;
    canvas.style.opacity = '1';
    canvasVisible = true;

    startLoop();
  }

  function tick(ts) {
    rafId = 0;
    if (!canRun() || !activeAsset || !glReady || contextLost) {
      if (!uiAllows() || targetWind <= 0 || reducedMotion) hideCanvas();
      return;
    }

    if (lastRenderTs && (ts - lastRenderTs) < MIN_FRAME_MS) {
      rafId = requestAnimationFrame(tick);
      return;
    }

    const rawDt = lastRenderTs ? Math.min(0.1, (ts - lastRenderTs) / 1000) : (1 / 30);
    lastRenderTs = ts;

    if (ts <= rampStartMs) {
      smoothWind = rampFrom;
    } else if (smoothWind !== rampTo) {
      const p = Math.min(1, (ts - rampStartMs) / RAMP_MS);
      const ease = p * p * (3 - 2 * p);
      smoothWind = rampFrom + (rampTo - rampFrom) * ease;
      if (p >= 1) smoothWind = rampTo;
    }

    simTime += rawDt;
    renderWebGL(activeAsset, simTime, smoothWind);
    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (rafId || !canRun() || !activeAsset || !glReady || contextLost) return;
    lastRenderTs = 0;
    rafId = requestAnimationFrame(tick);
  }

  // ---- Central State Synchronization ----
  function syncState() {
    attachDOM();
    observeUiElements();

    if (targetWind <= 0 || reducedMotion || glFailed || contextLost || !uiAllows()) {
      loadSeq++;
      stopLoop();
      hideCanvas();
      if (targetWind <= 0) {
        smoothWind = 0;
        rampFrom = 0;
        rampTo = 0;
      }
      return;
    }

    if (document.hidden) {
      stopLoop();
      return;
    }

    if (!canvas || !canvas.isConnected) return;

    if (!initGL()) {
      stopLoop();
      hideCanvas();
      return;
    }

    const wantedKey = currentVariantKey();
    if (activeAsset && activeAsset.key === wantedKey && canvasVisible) {
      // Already showing the right variant; ensure smooth ramp & active loop
      if (rampTo !== targetWind) {
        rampFrom = smoothWind;
        rampTo = targetWind;
        rampStartMs = performance.now();
      }
      startLoop();
      return;
    }

    // Switching variant or revealing from hidden state
    if (activeAsset && activeAsset.key !== wantedKey) {
      stopLoop();
      hideCanvas();
      activeAsset = null;
    }

    const cached = assetCache.get(wantedKey);
    if (cached) {
      revealAndStart(cached);
      return;
    }

    // Fetch on-demand; keep canvas hidden (#arka visible) while loading
    stopLoop();
    hideCanvas();
    const seq = ++loadSeq;
    loadVariant(wantedKey).then((entry) => {
      if (seq !== loadSeq) return;
      if (!entry || !canRun() || currentVariantKey() !== wantedKey) return;
      revealAndStart(entry);
    });
  }

  // ---- DOM Attachment & Observers ----
  function attachDOM() {
    if (canvas && canvas.isConnected) return;
    const arka = document.getElementById('arka');
    if (!arka) return;

    if (!canvas) {
      const existing = document.getElementById('ruzgar');
      canvas = (existing && existing.tagName === 'CANVAS') ? existing : document.createElement('canvas');
      canvas.id = 'ruzgar';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.position = 'fixed';
      canvas.style.inset = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.zIndex = '-1';
      canvas.style.pointerEvents = 'none';
      canvas.style.display = 'none';
      canvas.style.opacity = '0';

      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        contextLost = true;
        glReady = false;
        stopLoop();
        hideCanvas();
        invalidateAllGL();
      }, false);

      canvas.addEventListener('webglcontextrestored', () => {
        contextLost = false;
        glFailed = false;
        invalidateAllGL();
        syncState();
      }, false);
    }

    if (canvas.previousElementSibling !== arka) {
      arka.insertAdjacentElement('afterend', canvas);
    }
  }

  function observeUiElements() {
    if (typeof MutationObserver === 'undefined') return;
    if (!domObserver) {
      domObserver = new MutationObserver(() => {
        syncState();
      });
    }
    const ids = ['library', 'reader', 'notes'];
    for (let i = 0; i < ids.length; i++) {
      const el = document.getElementById(ids[i]);
      if (el && !observedEls.has(el)) {
        observedEls.add(el);
        domObserver.observe(el, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
      }
    }
  }

  function onLayoutChange() {
    const nextOrient = computeOrient();
    if (nextOrient !== orient) {
      orient = nextOrient;
      syncState();
    } else if (canvasVisible && activeAsset && canRun() && glReady && !contextLost) {
      renderWebGL(activeAsset, simTime, smoothWind);
    }
  }

  document.addEventListener('visibilitychange', syncState);
  window.addEventListener('resize', onLayoutChange);
  window.addEventListener('orientationchange', onLayoutChange);

  addMQListener(mqLand, onLayoutChange);
  addMQListener(mqReduce, () => {
    reducedMotion = mqReduce ? mqReduce.matches : false;
    syncState();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncState, { once: true });
  } else {
    attachDOM();
    observeUiElements();
  }

  // ---- Public API ----
  function varyant(opts) {
    if (opts && typeof opts === 'object') {
      if (opts.hava !== undefined) {
        weather = (opts.hava === 'yagmur') ? 'yagmur' : 'bahar';
      }
      if (opts.gece !== undefined) {
        isNight = Boolean(opts.gece);
      }
    }
    orient = computeOrient();
    syncState();
  }

  function guc(n) {
    const num = Number(n);
    const next = Number.isFinite(num) ? Math.max(0, Math.min(4, num)) : 0;
    if (next === targetWind && (next === 0 || (canvasVisible && rafId))) {
      return;
    }
    targetWind = next;
    syncState();
  }

  function durum() {
    return {
      etkin: Boolean(rafId && canvasVisible && activeAsset && glReady && !contextLost),
      guc: targetWind,
      varyant: currentVariantKey(),
      motor: (glReady && !contextLost && !reducedMotion) ? 'webgl' : 'pasif',
    };
  }

  window.RUZGAR = Object.freeze({ varyant, guc, durum });
})();

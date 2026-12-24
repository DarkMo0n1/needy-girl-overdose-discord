/**
 * @name NeedyOverdoseLive
 * @author DarkMo0n1
 * @version 2.2.0
 * @source https://github.com/DarkMo0n1/needy-girl-overdose-discord
 * @description Движок фонов для тем Needy Overdose. Тема сама указывает, какой фон нужен (переменная --yk-bg-pack), плагин подключает живые обои или видео из файлов NeedyOverdoseBG-<имя>.pack в папке плагинов.
 */

const PACK_VAR = "--yk-bg-pack";
const TRAIL_VAR = "--yk-trail";

const SKIP = '[role="dialog"],[aria-modal="true"],[class*="standardSidebarView"],[class*="menu_"],[class*="popout"],[class*="tooltip"],[class*="contextMenu"]';

const MINI_CSS = `
#yk-bg-video{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
html.yk-video body,html.yk-video #app-mount{background:transparent !important}
html [data-yk-clear]{background:transparent !important;backdrop-filter:none !important}
#yk-trail{position:fixed;inset:0;width:100%;height:100%;z-index:2147483000;pointer-events:none}`;

const VERT = `attribute vec2 a;varying vec2 v;void main(){v=a*0.5+0.5;v.y=1.0-v.y;gl_Position=vec4(a,0.0,1.0);}`;

const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D uBg,uM0,uM1,uM2,uNoise;
uniform float uTime;
uniform vec2 uVis;
uniform vec2 uPar;
uniform vec2 uIris;
uniform float uPlay;

const float TA = 1.7777778;

vec2 rot(vec2 p, float r){ vec2 cs = vec2(cos(r), sin(r)); return vec2(p.x*cs.x - p.y*cs.y, p.x*cs.y + p.y*cs.x); }

float mask(int k, vec2 uv){
  if(k==0) return texture2D(uM0, uv).r;
  if(k==1) return texture2D(uM0, uv).g;
  if(k==2) return texture2D(uM0, uv).b;
  if(k==3) return texture2D(uM1, uv).r;
  if(k==4) return texture2D(uM1, uv).g;
  if(k==5) return texture2D(uM1, uv).b;
  return texture2D(uM2, uv).r;
}

vec2 sway(vec2 uv, int mk, float phase, float power, float ratio, float scale, float dir, float speed, float strength){
  float aspect = TA * ratio;
  vec2 nz = rot(vec2(1.0/aspect, aspect), dir);
  vec2 prm = rot(uv, dir);
  float amp = strength*strength*0.005;
  amp *= mask(mk, uv);
  if(amp <= 0.0) return uv;
  float noise = texture2D(uNoise, uv*scale).g;
  float ph = (noise*6.2831853 + prm.x*10.0 + prm.y*5.0)*phase;
  vec4 s = ph + speed*uTime*vec4(1.0,-0.16161616,0.0083333,-0.00019841);
  s = sin(s);
  vec4 c = 0.4 + ph + speed*uTime*vec4(-0.5,0.041666666,-0.0013888889,0.000024801587);
  c = sin(c);
  s = pow(abs(s), vec4(power))*sign(s);
  c = pow(abs(c), vec4(power))*sign(c);
  return uv + vec2(nz.x*dot(s,vec4(amp)), nz.y*dot(c,vec4(amp)));
}

void main(){
  vec2 uv = 0.5 + (v-0.5)*uVis;
  uv = 0.5 + (uv-0.5)/1.05 + uPar;

  uv += uIris * mask(5, uv);

  uv = sway(uv,4,0.5,1.0,0.3,0.05,1.4271497,5.0,0.47);
  uv = sway(uv,3,0.5,1.0,0.3,0.05,1.1868238,5.0,0.44);
  uv = sway(uv,2,1.02,1.0,0.74,0.06,1.5823699,3.86,0.31);
  uv = sway(uv,1,0.0,0.92,0.58,0.05,-2.8114638,3.86,0.57);
  uv = sway(uv,0,0.31,0.99,2.72,0.05,-0.015855957,3.97,0.39);

  vec2 d = (uv-vec2(0.5))*0.0084;
  vec4 sc = texture2D(uBg, uv);
  vec4 s0 = texture2D(uBg, uv+d);
  vec4 s1 = texture2D(uBg, uv-d);
  vec4 al = sc; al.r = s0.r; al.b = s1.b;
  float m = mask(6, uv);
  gl_FragColor = vec4(mix(sc.rgb, al.rgb, m), 1.0);
}`;

function b64blob(b64, type){
  const bin = atob(b64); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type });
}

module.exports = class NeedyOverdoseLive {
  constructor(){
    this.cfg = { trail: true, trailLife: 0.3, trailSize: 1, fps: 30, parallax: true, scale: 1 };
  }

  toast(t, type){ try { (BdApi.UI && BdApi.UI.showToast ? BdApi.UI.showToast : BdApi.showToast)(t, { type }); } catch (e) {} }

  loadCfg(){
    try {
      const s = BdApi.Data.load("NeedyOverdoseLive", "settings");
      if (s) Object.assign(this.cfg, s);
    } catch (e) {}
  }
  saveCfg(){ try { BdApi.Data.save("NeedyOverdoseLive", "settings", this.cfg); } catch (e) {} }

  async start(){
    this.stop();
    this.alive = true;
    this.loadCfg();
    try {
      if (BdApi.DOM && BdApi.DOM.addStyle) BdApi.DOM.addStyle("NeedyOverdoseLive", MINI_CSS);
      else BdApi.injectCSS("NeedyOverdoseLive", MINI_CSS);

      this.initInput();
      this.keep = () => {
        if (!this.video) return;
        if (!this.video.isConnected) document.body.appendChild(this.video);
        if (!document.documentElement.classList.contains("yk-video")) document.documentElement.classList.add("yk-video");
        if (this.video.tagName === "VIDEO" && this.video.paused) { const pp = this.video.play(); if (pp && pp.catch) pp.catch(() => {}); }
      };
      this.sweep = () => { try { this.clearLayers(); } catch (e) {} };
      this.timer = setInterval(() => { this.keep(); this.sweep(); this.syncPack(); }, 1200);
      this.obs = new MutationObserver(this.keep);
      this.obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      this.obs.observe(document.body, { childList: true });
      document.addEventListener("visibilitychange", this.keep);
      window.addEventListener("focus", this.keep);
      window.addEventListener("click", this.sweep, true);
      this.raf = requestAnimationFrame(this.frame);
      let crashed = null;
      try { crashed = BdApi.Data.load("NeedyOverdoseLive", "boot"); } catch (e) {}
      if (crashed) {
        this.safe = true;
        this.setBoot(null);
        this.toast("Needy Overdose: прошлая загрузка фона «" + crashed + "» не завершилась, фон отключён. Включите его кнопкой в настройках плагина.", "warning");
      } else {
        await this.syncPack();
      }
    } catch (e) {
      this.toast("Needy Overdose Live: ошибка " + e.message, "error");
      console.error("[NeedyOverdoseLive]", e);
    }
  }

  readVar(name){
    const v = getComputedStyle(document.documentElement).getPropertyValue(name);
    return String(v || "").replace(/["'\s]/g, "");
  }

  enabledThemeCss(){
    const out = [];
    try {
      const T = BdApi.Themes;
      const list = T && T.getAll ? T.getAll() : [];
      for (const t of list) {
        const on = T.isEnabled ? T.isEnabled(t.id || t.name) : true;
        if (on && t.css) out.push(String(t.css));
      }
    } catch (e) {}
    return out;
  }

  wantedPack(){
    let v = this.readVar(PACK_VAR);
    let tr = this.readVar(TRAIL_VAR);
    if (!v) {
      for (const css of this.enabledThemeCss()) {
        const m = css.match(/--yk-bg-pack\s*:\s*["']?([\w.-]+)/);
        if (m) { v = m[1]; const t = css.match(/--yk-trail\s*:\s*["']?(\w+)/); if (t) tr = t[1]; break; }
      }
    }
    this.themeTrail = tr === "on";
    return v;
  }

  setBoot(v){ try { BdApi.Data.save("NeedyOverdoseLive", "boot", v); } catch (e) {} }

  async syncPack(){
    if (!this.alive || this.busy || this.safe) return;
    const want = this.wantedPack();
    if (want === (this.pack || "")) return;
    this.lastErr = null;
    this.busy = true;
    try { this.setBoot(want); await this.setPack(want); this.setBoot(null); } catch (e) { this.lastErr = String(e && e.stack || e); this.toast("Needy Overdose: " + e.message, "error"); console.error("[NeedyOverdoseLive]", e); }
    this.busy = false;
  }

  teardownBg(){
    this.mode = null;
    if (this.video) {
      try { this.video.removeEventListener("webglcontextlost", this.lostH); this.video.removeEventListener("webglcontextrestored", this.restH); } catch (e) {}
      if (this.gl) { const ext = this.gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); }
      this.video.remove();
      this.video = null;
    }
    this.gl = null; this.imgs = null;
    if (this.url) { URL.revokeObjectURL(this.url); this.url = null; }
    document.querySelectorAll("[data-yk-clear]").forEach((e) => e.removeAttribute("data-yk-clear"));
  }

  async setPack(name){
    const token = (this.token = (this.token || 0) + 1);
    this.teardownBg();
    this.pack = name;
    if (!name) { document.documentElement.classList.remove("yk-video"); return; }
    const fs = require("fs"), path = require("path");
    const dir = BdApi.Plugins.folder;
    const packFile = path.join(dir, "NeedyOverdoseBG-" + name + ".pack");
    if (fs.existsSync(packFile)) {
      const A = JSON.parse(fs.readFileSync(packFile, "utf8"));
      if (A.video) {
        const blob = b64blob(A.video, "video/webm");
        this.fileInfo = packFile + " blob=" + blob.size;
        this.url = URL.createObjectURL(blob);
        const el = document.createElement("video");
        el.id = "yk-bg-video";
        el.src = this.url;
        el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true; el.disablePictureInPicture = true;
        el.onerror = () => { this.lastErr = "video error code=" + (el.error && el.error.code) + " " + (el.error && el.error.message); };
        document.body.appendChild(el);
        document.documentElement.classList.add("yk-video");
        const p = el.play();
        if (p && p.catch) p.catch(() => {});
        this.video = el;
        this.mode = "video";
      } else {
        const cv = document.createElement("canvas");
        cv.id = "yk-bg-video";
        document.body.appendChild(cv);
        this.video = cv;
        document.documentElement.classList.add("yk-video");
        const load = (b64, type) => createImageBitmap(b64blob(b64, type), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
        const imgs = await Promise.all([load(A.bg, "image/jpeg"), load(A.m0, "image/png"), load(A.m1, "image/png"), load(A.m2, "image/png"), load(A.noise, "image/png")]);
        if (token !== this.token || !this.alive) return;
        this.imgs = imgs;
        this.initGL();
        this.t0 = performance.now();
        this.last = 0;
        this.mode = "live";
      }
    } else {
      this.toast("Needy Overdose: не найден файл NeedyOverdoseBG-" + name + ".pack в папке плагинов", "error");
      return;
    }
    this.toast("Needy Overdose: фон «" + name + "» включён", "success");
    setTimeout(this.sweep, 400);
  }

  initGL(){
    const cv = this.video;
    const gl = cv.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: "default" });
    if (!gl) throw new Error("WebGL недоступен");
    this.gl = gl;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    this.pr = pr;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    const names = ["uBg", "uM0", "uM1", "uM2", "uNoise"];
    this.tex = [];
    this.imgs.forEach((im, i) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      const rep = i === 4;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(gl.getUniformLocation(pr, names[i]), i);
      this.tex.push(t);
    });
    this.u = {
      time: gl.getUniformLocation(pr, "uTime"),
      vis: gl.getUniformLocation(pr, "uVis"),
      par: gl.getUniformLocation(pr, "uPar"),
      iris: gl.getUniformLocation(pr, "uIris"),
    };
    this.lostH = (e) => { e.preventDefault(); this.ctxLost = true; };
    this.restH = () => { this.ctxLost = false; try { this.initGL(); } catch (e) {} };
    cv.addEventListener("webglcontextlost", this.lostH);
    cv.addEventListener("webglcontextrestored", this.restH);
  }

  initInput(){
    this.mx = 0.5; this.my = 0.5; this.px = 0; this.py = 0;
    this.parts = [];
    this.onMove = (e) => {
      this.mx = e.clientX / window.innerWidth;
      this.my = e.clientY / window.innerHeight;
      if (this.cfg.trail && this.themeTrail) this.emit(e.clientX, e.clientY);
    };
    window.addEventListener("mousemove", this.onMove, true);
    this.tc = document.createElement("canvas");
    this.tc.id = "yk-trail";
    document.body.appendChild(this.tc);
    this.tctx = this.tc.getContext("2d");
    this.lx = null; this.ly = null;
  }

  emit(x, y){
    const now = performance.now();
    if (this.lx === null) { this.lx = x; this.ly = y; }
    const dx = x - this.lx, dy = y - this.ly;
    const dist = Math.hypot(dx, dy);
    const step = 4;
    const n = Math.min(40, Math.floor(dist / step));
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      this.parts.push({ x: this.lx + dx * k, y: this.ly + dy * k, t: now, r: (2.2 + Math.random() * 2.2) * (this.cfg.trailSize || 1), h: (Date.now() / 2000 * 0.2) % 1 });
    }
    if (n > 0) { this.lx = x; this.ly = y; }
    if (this.parts.length > 256) this.parts.splice(0, this.parts.length - 256);
  }

  hsv(h){
    const i = Math.floor(h * 6), f = h * 6 - i, q = 1 - f;
    const c = [[1, f, 0], [q, 1, 0], [0, 1, f], [0, q, 1], [f, 0, 1], [1, 0, q]][i % 6];
    return c.map((x) => Math.round(255 * x));
  }

  drawTrail(now){
    const c = this.tc, ctx = this.tctx;
    if (c.width !== window.innerWidth || c.height !== window.innerHeight) { c.width = window.innerWidth; c.height = window.innerHeight; }
    ctx.clearRect(0, 0, c.width, c.height);
    if (!this.cfg.trail || !this.themeTrail) { this.parts.length = 0; return; }
    ctx.globalCompositeOperation = "lighter";
    const life = (this.cfg.trailLife || 0.3) * 1000;
    this.parts = this.parts.filter((p) => now - p.t < life);
    for (const p of this.parts) {
      const age = (now - p.t) / life;
      const a = Math.min(age / 0.12, 1) * Math.min((1 - age) / 0.12, 1);
      const col = this.hsv(p.h);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 1.4);
      g.addColorStop(0, `rgba(255,255,255,${0.85 * a})`);
      g.addColorStop(0.4, `rgba(${col[0]},${col[1]},${col[2]},${0.6 * a})`);
      g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.4, 0, 6.2832); ctx.fill();
    }
  }

  irisOffset(t){
    const speed = 1, rough = 0.27, noise = 1.02, phase = -0.11, scale = 3.16;
    const time = t * speed + phase;
    const lowDt = Math.floor(time);
    const m2 = [Math.sin(1.9 * lowDt), Math.sin(1.9 * (lowDt + 1))];
    const m4 = [
      Math.sin(2.5 * lowDt + 1), Math.sin(2.5 * lowDt + 2),
      Math.sin(2.5 * (lowDt + 1) + 1), Math.sin(2.5 * (lowDt + 1) + 2),
    ];
    const s0 = [m2[0] + m4[0], m2[0] + m4[1]];
    const s1 = [m2[1] + m4[2], m2[1] + m4[3]];
    const x = Math.cos((time - lowDt) * Math.PI) * -0.5 + 0.5;
    let k = Math.min(Math.max((x - (1 - rough)) / rough, 0), 1);
    k = k * k * (3 - 2 * k);
    const dx = (s0[0] + (s1[0] - s0[0]) * k + Math.sin(time) * noise) * scale * 0.001;
    const dy = (s0[1] + (s1[1] - s0[1]) * k + Math.cos(time) * noise) * scale * 0.001;
    return [dx, dy];
  }

  frame = (ts) => {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.frame);
    const now = performance.now();
    this.drawTrail(now);
    if (this.mode !== "live" || !this.gl) return;
    const minDt = 1000 / (this.cfg.fps || 30) - 2;
    if (now - this.last < minDt || this.ctxLost) return;
    this.last = now;
    const gl = this.gl, cv = this.video;
    const W = Math.max(2, Math.round(window.innerWidth * (this.cfg.scale || 1)));
    const H = Math.max(2, Math.round(window.innerHeight * (this.cfg.scale || 1)));
    const cw = Math.min(W, 1920), ch = Math.round(cw * H / W);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    gl.viewport(0, 0, cw, ch);
    const t = (now - this.t0) / 1000;
    const A = cw / ch, I = 16 / 9;
    const vis = A > I ? [1, I / A] : [A / I, 1];
    const tx = this.cfg.parallax ? (this.mx - 0.5) * -0.02 : 0;
    const ty = this.cfg.parallax ? (this.my - 0.5) * -0.02 : 0;
    this.px += (tx - this.px) * 0.08; this.py += (ty - this.py) * 0.08;
    const io = this.irisOffset(t);
    gl.uniform1f(this.u.time, t);
    gl.uniform2f(this.u.vis, vis[0], vis[1]);
    gl.uniform2f(this.u.par, this.px, this.py);
    gl.uniform2f(this.u.iris, io[0], io[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  alphaOf(c){
    if (!c || c === "transparent") return 0;
    let m = c.match(/\/\s*([\d.]+)(%?)\s*\)/);
    if (m) return parseFloat(m[1]) / (m[2] ? 100 : 1);
    m = c.match(/^rgba\(([^)]+)\)/);
    if (m) { const a = m[1].split(","); return a.length > 3 ? parseFloat(a[3]) : 1; }
    return 1;
  }

  clearLayers(){
    const W = window.innerWidth, H = window.innerHeight, area = W * H;
    const pts = [[.5, .5], [.5, .25], [.5, .75], [.3, .5], [.7, .5], [.9, .5], [.5, .92], [.2, .2]];
    const seen = new Set();
    for (const [fx, fy] of pts) {
      for (const e of document.elementsFromPoint(W * fx, H * fy)) {
        if (seen.has(e) || e === this.video || e === this.tc) continue;
        seen.add(e);
        if (e.hasAttribute("data-yk-clear")) continue;
        if (e.closest(SKIP)) continue;
        const r = e.getBoundingClientRect();
        if (r.width * r.height < area * 0.4) continue;
        const cs = getComputedStyle(e);
        if (this.alphaOf(cs.backgroundColor) >= 0.5 || (cs.backgroundImage !== "none" && !cs.backgroundImage.includes("blob:"))) {
          e.setAttribute("data-yk-clear", "");
        }
      }
    }
  }

  dirInfo(){
    try {
      const fs = require("fs"), dir = BdApi.Plugins.folder;
      return dir + " -> " + fs.readdirSync(dir).filter((f) => /^NeedyOverdose/i.test(f)).join(", ");
    } catch (e) { return "ошибка: " + e.message; }
  }

  report(){
    const v = this.video, cs = (e) => getComputedStyle(e);
    const L = [];
    L.push("NeedyOverdoseLive 2.2.0 | пакет фона: " + (this.pack || "нет (в теме не задан --yk-bg-pack)") + " | режим: " + this.mode + " | фон: " + (v ? `${v.tagName} z=${cs(v).zIndex}` : "НЕТ") + (this.mode === "video" && v ? ` | video ready=${v.readyState} paused=${v.paused}` : ""));
    L.push("папка плагинов: " + this.dirInfo());
    L.push("var --yk-bg-pack=" + this.readVar(PACK_VAR) + " | --yk-trail=" + this.readVar(TRAIL_VAR) + " | след темы: " + this.themeTrail + (this.lastErr ? " | ОШИБКА: " + this.lastErr.slice(0, 300) : "") + (this.fileInfo ? " | файл: " + this.fileInfo : ""));
    L.push("настройки: " + JSON.stringify(this.cfg));
    L.push("html class: " + document.documentElement.className);
    L.push("помечено прозрачными: " + document.querySelectorAll("[data-yk-clear]").length);
    for (const e of document.elementsFromPoint(960, 500).slice(0, 14)) {
      L.push(e.tagName.toLowerCase() + "." + String(e.className).split(" ")[0].slice(0, 30) + " | bg=" + cs(e).backgroundColor + (e.hasAttribute("data-yk-clear") ? " [cleared]" : ""));
    }
    return L.join("\n");
  }

  getSettingsPanel(){
    const wrap = document.createElement("div");
    const ta = document.createElement("textarea");
    wrap.style.cssText = "padding:8px;color:#eee;font:14px sans-serif";
    const row = (label, el) => { const d = document.createElement("div"); d.style.margin = "8px 0"; d.append(label + " ", el); wrap.append(d); };
    const cb = (key, label) => {
      const i = document.createElement("input"); i.type = "checkbox"; i.checked = !!this.cfg[key];
      i.onchange = () => { this.cfg[key] = i.checked; this.saveCfg(); };
      row(label, i);
    };
    cb("trail", "Радужный след курсора");
    cb("parallax", "Параллакс от мыши");
    const sel = (key, label, opts) => {
      const s = document.createElement("select");
      for (const [val, txt] of opts) { const o = document.createElement("option"); o.value = val; o.textContent = txt; if (String(this.cfg[key]) === String(val)) o.selected = true; s.append(o); }
      s.onchange = () => { this.cfg[key] = parseFloat(s.value); this.saveCfg(); };
      row(label, s);
    };
    sel("trailLife", "Длина следа", [[0.15, "Очень короткий"], [0.3, "Короткий"], [0.6, "Средний"], [1, "Длинный"]]);
    sel("trailSize", "Толщина следа", [[0.6, "Тонкий"], [1, "Обычный"], [1.8, "Толстый"]]);
    sel("fps", "Частота кадров", [[20, "20"], [30, "30"], [60, "60"]]);
    sel("scale", "Качество (разрешение)", [[0.5, "Низкое"], [0.75, "Среднее"], [1, "Полное"]]);
    ta.style.cssText = "width:100%;height:220px;font:12px Consolas,monospace;background:#111;color:#eee;border:1px solid #666;margin-top:8px";
    ta.value = this.report();
    const b = document.createElement("button");
    b.textContent = "Обновить отчёт"; b.style.cssText = "margin:8px 8px 0 0;padding:6px 12px";
    b.onclick = () => { this.sweep && this.sweep(); ta.value = this.report(); };
    const b2 = document.createElement("button");
    b2.textContent = "Включить фон вручную"; b2.style.cssText = "margin:8px 8px 0 0;padding:6px 12px";
    b2.onclick = () => { this.safe = false; this.syncPack().then(() => { ta.value = this.report(); }); };
    wrap.append(ta, b, b2);
    return wrap;
  }

  stop(){
    this.alive = false;
    this.token = (this.token || 0) + 1;
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = null; }
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.obs) { this.obs.disconnect(); this.obs = null; }
    if (this.keep) { document.removeEventListener("visibilitychange", this.keep); window.removeEventListener("focus", this.keep); this.keep = null; }
    if (this.sweep) { window.removeEventListener("click", this.sweep, true); this.sweep = null; }
    if (this.onMove) { window.removeEventListener("mousemove", this.onMove, true); this.onMove = null; }
    this.teardownBg();
    if (this.tc) { this.tc.remove(); this.tc = null; }
    document.documentElement.classList.remove("yk-video");
    try {
      if (BdApi.DOM && BdApi.DOM.removeStyle) BdApi.DOM.removeStyle("NeedyOverdoseLive");
      else BdApi.clearCSS("NeedyOverdoseLive");
    } catch (e) {}
  }
};

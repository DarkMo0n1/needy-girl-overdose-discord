/**
 * @name NeedyOverdoseBG
 * @author Needy Overdose contributors
 * @version 1.0.0
 * @description Анимированный видеофон для темы Needy Overdose. Берёт файл NeedyOverdoseBG.webm из папки плагинов.
 * @source https://github.com/DarkMo0n1/needy-girl-overdose-discord
 */

const MINI_CSS = `
#yk-bg-video{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;pointer-events:none}
html.yk-video body,html.yk-video #app-mount{background:transparent !important}
html [data-yk-clear]{background:transparent !important;backdrop-filter:none !important}`;

const SKIP = '[role="dialog"],[aria-modal="true"],[class*="standardSidebarView"],[class*="menu_"],[class*="popout"],[class*="tooltip"],[class*="contextMenu"]';

module.exports = class NeedyOverdoseBG {
  start() {
    this.stop();
    const toast = (t, type) => { try { (BdApi.UI && BdApi.UI.showToast ? BdApi.UI.showToast : BdApi.showToast)(t, { type }); } catch (e) {} };
    try {
      if (BdApi.DOM && BdApi.DOM.addStyle) BdApi.DOM.addStyle("NeedyOverdoseBG", MINI_CSS);
      else BdApi.injectCSS("NeedyOverdoseBG", MINI_CSS);

      const fs = require("fs");
      const path = require("path");
      const file = path.join(BdApi.Plugins.folder, "NeedyOverdoseBG.webm");
      if (!fs.existsSync(file)) {
        toast("NeedyOverdoseBG: не найден файл NeedyOverdoseBG.webm в папке плагинов", "error");
        this.stop();
        return;
      }
      this.url = URL.createObjectURL(new Blob([fs.readFileSync(file)], { type: "video/webm" }));

      const v = document.createElement("video");
      v.id = "yk-bg-video";
      v.src = this.url;
      v.muted = true;
      v.loop = true;
      v.autoplay = true;
      v.playsInline = true;
      v.disablePictureInPicture = true;
      document.body.appendChild(v);
      document.documentElement.classList.add("yk-video");
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
      this.video = v;

      this.keep = () => {
        if (!this.video) return;
        if (!this.video.isConnected) document.body.appendChild(this.video);
        if (!document.documentElement.classList.contains("yk-video")) document.documentElement.classList.add("yk-video");
        if (this.video.paused) { const pp = this.video.play(); if (pp && pp.catch) pp.catch(() => {}); }
      };
      this.sweep = () => { try { this.clearLayers(); } catch (e) {} };
      this.timer = setInterval(() => { this.keep(); this.sweep(); }, 1200);
      this.obs = new MutationObserver(this.keep);
      this.obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      this.obs.observe(document.body, { childList: true });
      document.addEventListener("visibilitychange", this.keep);
      window.addEventListener("focus", this.keep);
      window.addEventListener("click", this.sweep, true);
      setTimeout(this.sweep, 400);
      toast("Needy Overdose 1.0.0: фон включён", "success");
    } catch (e) {
      toast("Needy Overdose: ошибка " + e.message, "error");
      console.error("[NeedyOverdoseBG]", e);
    }
  }

  alphaOf(c) {
    if (!c || c === "transparent") return 0;
    let m = c.match(/\/\s*([\d.]+)(%?)\s*\)/);
    if (m) return parseFloat(m[1]) / (m[2] ? 100 : 1);
    m = c.match(/^rgba\(([^)]+)\)/);
    if (m) { const a = m[1].split(","); return a.length > 3 ? parseFloat(a[3]) : 1; }
    return 1;
  }

  clearLayers() {
    const W = window.innerWidth, H = window.innerHeight, area = W * H;
    const pts = [[.5, .5], [.5, .25], [.5, .75], [.3, .5], [.7, .5], [.9, .5], [.5, .92], [.2, .2]];
    const seen = new Set();
    for (const [fx, fy] of pts) {
      for (const e of document.elementsFromPoint(W * fx, H * fy)) {
        if (seen.has(e) || e === this.video) continue;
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

  report() {
    const v = document.getElementById("yk-bg-video");
    const cs = (e) => getComputedStyle(e);
    const lines = [];
    lines.push("NeedyOverdoseBG 1.0.0 | video: " + (v ? `ready=${v.readyState} paused=${v.paused} size=${v.videoWidth}x${v.videoHeight} z=${cs(v).zIndex} opacity=${cs(v).opacity}` : "НЕТ"));
    lines.push("html class: " + document.documentElement.className);
    lines.push("html bg: " + cs(document.documentElement).backgroundColor + " | body bg: " + cs(document.body).backgroundColor);
    lines.push("помечено прозрачными: " + document.querySelectorAll("[data-yk-clear]").length);
    for (const [x, y] of [[960, 500], [1200, 300]]) {
      lines.push("--- элементы в точке " + x + "," + y + " (сверху вниз) ---");
      for (const e of document.elementsFromPoint(x, y).slice(0, 14)) {
        lines.push(e.tagName.toLowerCase() + "." + String(e.className).split(" ")[0].slice(0, 30) + " | bg=" + cs(e).backgroundColor + (cs(e).backgroundImage !== "none" ? " +img" : "") + (e.hasAttribute("data-yk-clear") ? " [cleared]" : ""));
      }
    }
    return lines.join("\n");
  }

  getSettingsPanel() {
    const wrap = document.createElement("div");
    wrap.style.cssText = "padding:8px;color:#eee";
    const info = document.createElement("div");
    info.textContent = "Отчёт для диагностики. Нажмите «Обновить», скопируйте текст и пришлите его.";
    info.style.marginBottom = "8px";
    const ta = document.createElement("textarea");
    ta.style.cssText = "width:100%;height:320px;font:12px Consolas,monospace;background:#111;color:#eee;border:1px solid #666";
    ta.value = this.report();
    const btn = document.createElement("button");
    btn.textContent = "Обновить отчёт";
    btn.style.cssText = "margin:8px 8px 0 0;padding:6px 12px";
    btn.onclick = () => { this.sweep && this.sweep(); ta.value = this.report(); };
    const btn2 = document.createElement("button");
    btn2.textContent = "Скопировать";
    btn2.style.cssText = "margin-top:8px;padding:6px 12px";
    btn2.onclick = () => { ta.select(); document.execCommand("copy"); };
    wrap.append(info, ta, btn, btn2);
    return wrap;
  }

  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.obs) { this.obs.disconnect(); this.obs = null; }
    if (this.keep) { document.removeEventListener("visibilitychange", this.keep); window.removeEventListener("focus", this.keep); this.keep = null; }
    if (this.sweep) { window.removeEventListener("click", this.sweep, true); this.sweep = null; }
    document.querySelectorAll("[data-yk-clear]").forEach((e) => e.removeAttribute("data-yk-clear"));
    if (this.video) { this.video.remove(); this.video = null; }
    document.documentElement.classList.remove("yk-video");
    if (this.url) { URL.revokeObjectURL(this.url); this.url = null; }
    try {
      if (BdApi.DOM && BdApi.DOM.removeStyle) BdApi.DOM.removeStyle("NeedyOverdoseBG");
      else BdApi.clearCSS("NeedyOverdoseBG");
    } catch (e) {}
  }
};

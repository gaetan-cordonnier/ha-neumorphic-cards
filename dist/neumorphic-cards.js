/*! neumorphic-cards — cartes Lovelace neumorphiques (thermostat, …). MIT. */
const NM = {
  bg: "var(--nm-bg, var(--card-background-color, #edf1f4))",
  raised: "var(--nm-raised, -5px -5px 9px rgba(255,255,255,.9), 4px 4px 9px var(--c-s2))",
  inset: "var(--nm-inset, inset 4px 4px 8px var(--c-s2), inset -4px -4px 8px rgba(255,255,255,.9))",
  insetSm: "var(--nm-inset-sm, inset 2px 2px 5px var(--c-s2), inset -2px -2px 5px rgba(255,255,255,.9))",
  btn: "var(--nm-btn, -5px -5px 10px rgba(255,255,255,.9), 5px 5px 10px var(--c-s2))",
  btnBg: "var(--nm-btn-bg, var(--nm-bg, #edf1f4))",
  knob: "var(--kn-sh, 0 0 0 2px var(--nm-bg, #edf1f4), 0 0 0 3px color-mix(in srgb, var(--c-ink, #0d2750) 8%, transparent), -4px -4px 8px rgba(255,255,255,.45), 5px 5px 10px var(--c-s2), inset 1px 1px 1px rgba(255,255,255,.25))",
  radius: "var(--nm-radius, 24px)",
  engrave: "var(--nm-engrave-text, 1px 1px 1px rgba(255,255,255,.9))",
};

const START = 135; // degrés (0 = droite, sens horaire) : minimum en bas à gauche
const SWEEP = 270; // le maximum est en bas à droite

const rad = (d) => (d * Math.PI) / 180;
const pt = (a, r) => [50 + r * Math.cos(rad(a)), 50 + r * Math.sin(rad(a))];
function arcPath(a0, a1, r) {
  const [x0, y0] = pt(a0, r);
  const [x1, y1] = pt(a1, r);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${x0.toFixed(3)} ${y0.toFixed(3)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(3)} ${y1.toFixed(3)}`;
}

let _cctx;
function parseColor(c) {
  try {
    _cctx = _cctx || document.createElement("canvas").getContext("2d");
    _cctx.fillStyle = "#000"; _cctx.fillStyle = String(c);
    const v = _cctx.fillStyle;
    if (v[0] === "#") return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
    const m = v.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0];
  } catch (e) { return [0, 0, 0]; }
}
function gradAt(stops, t) {
  if (stops.length === 1) return stops[0];
  const x = Math.min(Math.max(t, 0), 1) * (stops.length - 1);
  const i = Math.min(Math.floor(x), stops.length - 2), f = x - i;
  return stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
}

// Couleurs par mode : menthe/jaune/rose en sombre, indigo -> cyan -> vert -> jaune en clair.
// `gradient: theme` (et le dégradé par défaut des cartes appareils) suit le mode du thème ; un tableau `gradient` garde la priorité.
const NM_G_DARK = ["#5dffb8", "#e6e96f", "#ff4fb0"];
const NM_G_LIGHT = ["#7c3aed", "#e0409a", "#f5873a", "#f2d03b"];
function nmGrad(g, dark, always, mirror) {
  if (Array.isArray(g) && g.length > 1) return g;
  if (g !== "theme" && !always) return null;
  const b = dark ? NM_G_DARK : NM_G_LIGHT;
  return mirror ? b.concat(b.slice(0, -1).reverse()) : b;
}

// Jauges des cartes électroménager / borne / véhicule : rail de GAUGE_R px, sans poignée (GAUGE_K = marge de calcul)
const GAUGE_R = 33, GAUGE_K = 10;

class NeumorphicThermostatCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => k.startsWith("climate."));
    return { type: "custom:neumorphic-thermostat-card", entity: e || "climate.salon" };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("L'option « entity » est obligatoire (une entité climate).");
    this._config = { show_modes: false, show_presets: true, show_power: true, show_led: true, ...config };
    this._pending = null;
    this._build();
  }

  getCardSize() { return 7; }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card, .card { background: ${NM.bg}; border-radius: ${NM.radius}; box-shadow: ${NM.raised}; padding: 16px 16px 20px; text-shadow: ${NM.engrave}; color: var(--secondary-text-color); }
        .head { display: flex; justify-content: center; font-size: 16px; padding: 4px 0 8px; }
        .dial { container-type: inline-size; position: relative; width: 100%; max-width: 330px; aspect-ratio: 1; margin: 0 auto; touch-action: none; user-select: none; -webkit-user-select: none; }
        .plate { position: absolute; inset: 2%; border-radius: 50%; background: ${NM.bg}; box-shadow: var(--nm-raised-sm, ${NM.raised}); }
        .well { position: absolute; inset: 11%; border-radius: 50%; background: ${NM.bg}; box-shadow: inset 6px 7px 12px var(--c-s1), inset -5px -5px 9px var(--c-light); }
        .seat { position: absolute; inset: 20.5%; border-radius: 50%; background: ${NM.bg}; box-shadow: inset 2px 3px 5px var(--c-s2), inset -2px -2px 4px var(--c-light); }
        .knob { position: absolute; inset: 23%; border-radius: 50%;
          background: linear-gradient(145deg, var(--c-light) 0%, var(--c-ch1) 55%, var(--c-ch2) 100%);
          box-shadow: 10px 14px 20px var(--c-s1); }
        .knob::before { content: ""; position: absolute; inset: 3%; border-radius: 50%;
          background: linear-gradient(145deg, var(--nm-knob-hi, #f6f8fa) 0%, ${NM.bg} 60%, var(--nm-knob-edge, #e4e8ee) 100%);
          box-shadow: 1px 1px 1.5px -.5px var(--c-s3); }
        .dimple-wrap { position: absolute; inset: 23%; border-radius: 50%; pointer-events: none; transform: rotate(var(--a, 0deg)); transition: transform .15s ease-out; }
        .dimple { position: absolute; top: 50%; left: 89%; width: 14%; aspect-ratio: 1; transform: translate(-50%, -50%) rotate(calc(-1 * var(--a, 0deg))); border-radius: 50%;
          background: ${NM.bg}; box-shadow: ${NM.insetSm}; }
        svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
        .track { stroke: var(--c-s3); }
        .center { position: absolute; inset: 23%; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; text-align: center; }
        .label { font-size: clamp(8px, 3.4cqw, 11px); font-weight: 600; letter-spacing: .02em; opacity: .75; max-width: 80%; }
        .target { font-size: clamp(14px, 15cqw, 48px); font-weight: 300; line-height: 1.05; font-variant-numeric: tabular-nums; }
        .target small { font-size: .4em; vertical-align: top; position: relative; top: .25em; margin-left: 2px; }
        .current { font-size: clamp(9px, 4cqw, 13px); font-weight: 600; opacity: .85; margin-top: 2px; }
        .row { display: flex; justify-content: center; gap: 40px; margin-top: -4px; position: relative; }
        .round { width: 48px; height: 48px; border-radius: 50%; border: none; cursor: pointer; background: ${NM.btnBg}; box-shadow: ${NM.btn}; color: var(--secondary-text-color); font-size: 24px; line-height: 1; display: flex; align-items: center; justify-content: center; padding: 0; text-shadow: ${NM.engrave}; }
        .round:active { box-shadow: ${NM.insetSm}; background: ${NM.bg}; }
        ha-card { position: relative;
          --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
          --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent);
          --c-ch1: #f3f5f8; --c-ch2: #e1e6ec; }
        ha-card.dark { --kn-sh: ${NM.btn}; --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent);
          --c-ch1: #2c2f35; --c-ch2: #1c1e22; }
        .power { position: absolute; top: 14px; left: 16px; width: 38px; height: 38px; border-radius: 50%; border: none; cursor: pointer; padding: 0; display: flex; align-items: center; justify-content: center; background: ${NM.btnBg}; box-shadow: ${NM.btn}; color: var(--secondary-text-color); --mdc-icon-size: 20px; }
        .power.on { background: ${NM.bg}; box-shadow: ${NM.insetSm}; color: var(--nm-power-color, var(--primary-color)); }
        .power.hidden { display: none; }
        .led { position: absolute; top: 26px; right: 28px; width: 14px; height: 14px; border-radius: 50%; background: ${NM.bg}; box-shadow: inset 1.5px 1.5px 2.5px var(--c-s1), inset -1px -1px 2px var(--c-light), inset 0 0 0 1px var(--c-s2), 0 0 0 1px var(--c-light); }
        .led::after { content: ""; position: absolute; inset: 2px; border-radius: 50%; background: radial-gradient(circle at 60% 62%, rgba(150,160,175,.35), rgba(110,120,135,.45)); box-shadow: inset 1px 1px 2px var(--c-s2), inset -1px -1px 1.5px color-mix(in srgb, var(--c-light) 30%, transparent); transition: background .3s, box-shadow .3s; }
        .led.on::after { background: radial-gradient(circle at 62% 64%, color-mix(in srgb, var(--led, #3fb98f) 70%, #fff) 0%, var(--led, #3fb98f) 55%, color-mix(in srgb, var(--led, #3fb98f) 75%, #000) 100%); box-shadow: inset 1px 1px 2px var(--c-s2), inset -1px -1px 1.5px color-mix(in srgb, var(--c-light) 30%, transparent), 0 0 4px 0 color-mix(in srgb, var(--led, #3fb98f) 60%, transparent); }
        .led::before { content: ""; position: absolute; z-index: 1; top: 3.2px; left: 3.5px; width: 4px; height: 2.4px; border-radius: 50%; background: radial-gradient(ellipse at center, rgba(255,255,255,.95), rgba(255,255,255,0) 75%); transform: rotate(-35deg); opacity: .35; transition: opacity .3s; pointer-events: none; }
        .led.on::before { opacity: 1; }
        .led.on { box-shadow: inset 1.5px 1.5px 2.5px var(--c-s1), inset -1px -1px 2px var(--c-light), inset 0 0 0 1px var(--c-s2), 0 0 0 1px var(--c-light), 0 0 9px 1px color-mix(in srgb, var(--led, #3fb98f) 28%, transparent), 0 0 18px 3px color-mix(in srgb, var(--led, #3fb98f) 12%, transparent); }
        .led.hidden { display: none; }
        .modes { display: flex; justify-content: center; flex-wrap: wrap; gap: 12px; margin-top: 20px; }
        .mode { border: none; cursor: pointer; padding: 0 16px; height: 36px; border-radius: var(--nm-radius-sm, 14px); background: ${NM.bg}; box-shadow: var(--nm-raised-sm, ${NM.btn}); color: var(--secondary-text-color); font: inherit; font-size: 13px; font-weight: 600; text-shadow: ${NM.engrave}; }
        .mode.on { box-shadow: ${NM.insetSm}; color: var(--primary-color); }
      </style>
      <ha-card>
        <button class="power" aria-label="Marche / Arrêt"><ha-icon icon="mdi:power"></ha-icon></button>
        <span class="led" aria-hidden="true"></span>
        <div class="head"><span class="name"></span></div>
        <div class="dial">
          <div class="well"></div>
          <svg viewBox="0 0 100 100">
            <defs>
              <filter id="inl" x="-20%" y="-20%" width="140%" height="140%">
                <feComponentTransfer in="SourceAlpha" result="inv"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
                <feOffset in="inv" dx="0.5" dy="0.6" result="o1"/>
                <feGaussianBlur in="o1" stdDeviation="0.25" result="b1"/>
                <feFlood style="flood-color: var(--c-ink)" flood-opacity="0.55" result="c1"/>
                <feComposite in="c1" in2="b1" operator="in" result="s1"/>
                <feComposite in="s1" in2="SourceAlpha" operator="in" result="in1"/>
                <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="in1"/></feMerge>
              </filter>
            </defs>
            <path class="track" fill="none" stroke-width="5.4" stroke-linecap="round" filter="url(#inl)" d="${arcPath(START, START + SWEEP, 33.8)}"></path>
            <path class="fill" fill="none" stroke-width="5.4" stroke-linecap="round" filter="url(#inl)"></path>
            <g class="grad" filter="url(#inl)"></g>
          </svg>
          <div class="knob"></div>
          <div class="dimple-wrap"><div class="dimple"></div></div>
          <div class="center">
            
            <div class="target"></div>
            <div class="current"></div>
          </div>
        </div>
        <div class="row">
          <button class="round minus" aria-label="Diminuer">−</button>
          <button class="round plus" aria-label="Augmenter">+</button>
        </div>
        <div class="modes"></div>
        <div class="modes presets"></div>
      </ha-card>`;
    const $ = (s) => this.shadowRoot.querySelector(s);
    this._els = { card: $("ha-card"), name: $(".name"), fill: $(".fill"), grad: $(".grad"), dimple: $(".dimple-wrap"), target: $(".target"), current: $(".current"), modes: $(".modes:not(.presets)"), presets: $(".presets"), power: $(".power"), led: $(".led"), dial: $(".dial") };
    this._els.power.addEventListener("click", () => this._togglePower());
    $(".minus").addEventListener("click", () => this._nudge(-1));
    $(".plus").addEventListener("click", () => this._nudge(1));
    const dial = this._els.dial;
    dial.addEventListener("pointerdown", (e) => this._drag(e, true));
    dial.addEventListener("pointermove", (e) => this._drag(e, false));
    dial.addEventListener("pointerup", (e) => this._release(e));
    dial.addEventListener("pointercancel", (e) => this._release(e));
    if (this._hass) this._update();
  }

  get _state() { return this._hass?.states?.[this._config.entity]; }
  get _min() { return this._config.min ?? this._state?.attributes?.min_temp ?? 7; }
  get _max() { return this._config.max ?? this._state?.attributes?.max_temp ?? 35; }
  get _step() { return this._config.step ?? this._state?.attributes?.target_temp_step ?? this._state?.attributes?.target_temperature_step ?? 0.5; }

  _fmt(v) {
    const lang = this._hass?.locale?.language || this._hass?.language || "fr";
    return new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);
  }

  _update() {
    const st = this._state;
    if (!st || !this._els) return;
    const a = st.attributes;
    const value = this._pending ?? a.temperature ?? this._min;
    const frac = Math.min(1, Math.max(0, (value - this._min) / (this._max - this._min)));
    const ang = START + SWEEP * frac;
    const heating = a.hvac_action === "heating";
    const accent = this._config.color || (heating ? "var(--state-climate-heat-color, #ff8100)" : "var(--primary-color, #3fb98f)");
    this._els.name.textContent = this._config.name || a.friendly_name || this._config.entity;
    const fill = this._els.fill;
    const gl0 = nmGrad(this._config.gradient, !!this._hass.themes?.darkMode, false, true);
    const gstops = gl0 ? gl0.map(parseColor) : null;
    if (gstops) {
      fill.style.opacity = 0;
      const gk = `${gstops.join("|")}|${ang.toFixed(2)}`;
      if (this._gradKey !== gk) {
        this._gradKey = gk;
        const g = this._els.grad, NS = "http://www.w3.org/2000/svg", step = 2.5;
        g.innerHTML = "";
        if (frac > 0.002) {
          const col = (a) => { const [r, gg, b] = gradAt(gstops, (a - START) / SWEEP); return `rgb(${r},${gg},${b})`; };
          for (let a = START; a < ang - 0.01; a += step) {
            const b = Math.min(a + step, ang);
            const p = document.createElementNS(NS, "path");
            p.setAttribute("d", arcPath(a, Math.min(b + 0.5, ang + 0.0001), 33.8));
            p.setAttribute("fill", "none"); p.setAttribute("stroke-width", "5.4");
            p.setAttribute("stroke", col((a + b) / 2));
            g.appendChild(p);
          }
          [[START, col(START)], [ang, col(ang)]].forEach(([a, c]) => {
            const [x, y] = pt(a, 33.8), d = document.createElementNS(NS, "circle");
            d.setAttribute("cx", x); d.setAttribute("cy", y); d.setAttribute("r", 2.7); d.setAttribute("fill", c);
            g.appendChild(d);
          });
        }
      }
    } else {
      this._els.grad.innerHTML = ""; this._gradKey = null;
      if (frac > 0.002) { fill.setAttribute("d", arcPath(START, ang, 33.8)); fill.style.opacity = 1; } else { fill.style.opacity = 0; }
      fill.setAttribute("stroke", accent);
    }
    this._els.dimple.style.setProperty("--a", `${ang}deg`);
    const off = st.state === "off";
    this._els.card.classList.toggle("dark", !!this._hass.themes?.darkMode);
    this._els.target.innerHTML = off ? "—" : `${this._fmt(value)}<small>°C</small>`;
    this._els.current.textContent = a.current_temperature != null ? `${this._fmt(a.current_temperature)} °C` : "";
    // bouton marche / arrêt
    this._els.power.classList.toggle("hidden", this._config.show_power === false);
    this._els.power.classList.toggle("on", !off);
    // LED de fonctionnement : éteinte à l'arrêt, couleur selon le préréglage
    const ledColors = { program: "var(--primary-color, #3fb98f)", manual: "#ff9800", eco: "#ffa000", ...(this._config.led_colors || {}) };
    const ledColor = ledColors[!a.preset_mode || a.preset_mode === "none" ? "manual" : a.preset_mode] || accent;
    this._els.led.classList.toggle("hidden", this._config.show_led === false);
    this._els.led.classList.toggle("on", !off);
    this._els.led.style.setProperty("--led", ledColor);
    // préréglages (ex. Manuel / Programme)
    if (this._config.show_presets !== false && Array.isArray(a.preset_modes)) {
      const pm = a.preset_mode, manualNow = !pm || pm === "none";
      const pk = a.preset_modes.join("|") + "|" + (off ? "off" : pm || "manual");
      if (this._presetsKey !== pk) {
        this._presetsKey = pk;
        this._els.presets.innerHTML = "";
        // « manual » = en marche sans préréglage (clé virtuelle, ajoutée en premier par défaut)
        const avail = ["manual", ...a.preset_modes.filter((m) => m !== "none")];
        const list = Array.isArray(this._config.presets) ? this._config.presets.filter((m) => avail.includes(m)) : avail;
        list.forEach((m) => {
          const b = document.createElement("button");
          const active = !off && (m === "manual" ? manualNow : m === pm);
          b.className = "mode" + (active ? " on" : "");
          b.textContent = this._config.preset_labels?.[m] ?? (m === "manual" ? "Manuel" : this._hass.formatEntityAttributeValue ? this._hass.formatEntityAttributeValue(st, "preset_mode", m) : m);
          b.addEventListener("click", () => this._setPreset(m));
          this._els.presets.appendChild(b);
        });
      }
    }
    // modes
    if (this._config.show_modes && Array.isArray(a.hvac_modes)) {
      const key = a.hvac_modes.join("|") + "|" + st.state;
      if (this._modesKey !== key) {
        this._modesKey = key;
        this._els.modes.innerHTML = "";
        const wanted = Array.isArray(this._config.modes) ? this._config.modes.filter((m) => a.hvac_modes.includes(m)) : a.hvac_modes;
        wanted.forEach((m) => {
          const b = document.createElement("button");
          b.className = "mode" + (m === st.state ? " on" : "");
          b.textContent = this._config.mode_labels?.[m] ?? (this._hass.formatEntityState ? this._hass.formatEntityState({ ...st, state: m }) : m);
          b.addEventListener("click", () => this._call("set_hvac_mode", { hvac_mode: m }));
          this._els.modes.appendChild(b);
        });
      }
    }
  }

  _onMode() {
    const st = this._state;
    return this._config.on_mode || (st?.attributes?.hvac_modes || []).find((m) => m !== "off") || "heat";
  }
  _setPreset(m) {
    const st = this._state;
    if (!st) return;
    const wasOff = st.state === "off";
    if (m === "manual") {
      // comme un mode manuel : chauffage en marche, sans préréglage
      if ((st.attributes.preset_modes || []).includes("none")) this._call("set_preset_mode", { preset_mode: "none" });
      else this._call("set_hvac_mode", { hvac_mode: this._onMode() });
      return;
    }
    if (wasOff) {
      this._call("set_hvac_mode", { hvac_mode: this._onMode() });
      setTimeout(() => this._call("set_preset_mode", { preset_mode: m }), 2000);
    } else this._call("set_preset_mode", { preset_mode: m });
  }
  _togglePower() {
    const st = this._state;
    if (!st) return;
    this._call("set_hvac_mode", { hvac_mode: st.state === "off" ? this._onMode() : "off" });
  }

  _call(service, data) {
    if (this._config.readonly) return;
    this._hass.callService("climate", service, { entity_id: this._config.entity, ...data });
  }

  _commit() {
    clearTimeout(this._t);
    this._t = setTimeout(() => {
      if (this._pending != null) this._call("set_temperature", { temperature: this._pending });
      setTimeout(() => { this._pending = null; this._update(); }, 1500);
    }, 600);
  }

  _nudge(dir) {
    const cur = this._pending ?? this._state?.attributes?.temperature ?? this._min;
    const v = Math.min(this._max, Math.max(this._min, Math.round((cur + dir * this._step) / this._step) * this._step));
    this._pending = Math.round(v * 100) / 100;
    this._update();
    this._commit();
  }

  _valueAt(e) {
    const r = this._els.dial.getBoundingClientRect();
    let deg = (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
    let rel = (deg - START + 720) % 360;
    if (rel > SWEEP) rel = rel - SWEEP < (360 - SWEEP) / 2 ? SWEEP : 0; // zone morte en bas
    const raw = this._min + (rel / SWEEP) * (this._max - this._min);
    const v = Math.min(this._max, Math.max(this._min, Math.round(raw / this._step) * this._step));
    return Math.round(v * 100) / 100;
  }

  _drag(e, start) {
    const r = this._els.dial.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (start) {
      const d = Math.hypot(e.clientX - cx, e.clientY - cy) / (r.width / 2);
      if (d < 0.12) return; // tout au centre : l'angle n'a pas de sens
      this._els.dial.setPointerCapture(e.pointerId);
      this._down = { x: e.clientX, y: e.clientY };
      // sur l'anneau : réaction immédiate ; sur le bouton central : seulement si on tourne (évite les appuis accidentels)
      this._dragging = d >= 0.5;
    }
    if (!this._down) return;
    if (!this._dragging) {
      if (Math.hypot(e.clientX - this._down.x, e.clientY - this._down.y) < 6) return;
      this._dragging = true;
    }
    this._pending = this._valueAt(e);
    this._update();
  }

  _release(e) {
    const was = this._dragging;
    this._dragging = false; this._down = null;
    try { this._els.dial.releasePointerCapture(e.pointerId); } catch (_) {}
    if (was) this._commit();
  }
}

customElements.define("neumorphic-thermostat-card", NeumorphicThermostatCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "neumorphic-thermostat-card",
  name: "Thermostat neumorphique",
  description: "Thermostat rotatif à gorge creusée, bouton en relief et repère.",
  preview: false,
});
// ─────────────────────────────────────────────────────────────────────────────
// Jauges verticales en pilule (rail creux, remplissage en dégradé)
// ─────────────────────────────────────────────────────────────────────────────
class NeumorphicGaugeCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).filter((k) => k.startsWith("sensor.") && !isNaN(parseFloat(hass.states[k].state))).slice(0, 4);
    return { type: "custom:neumorphic-gauge-card", entities: e.length ? e : ["sensor.exemple"] };
  }

  setConfig(config) {
    if (!Array.isArray(config.entities) || !config.entities.length) throw new Error("`entities` est requis (liste d'entités)");
    this._config = { height: 170, show_value: true, show_name: true, show_ticks: true, show_knob: true, ...config };
    this._items = config.entities.map((e) => (typeof e === "string" ? { entity: e } : e));
    this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }

  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 4; }

  _render() {
    const H = Number(this._config.height) || 170;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card { padding: 18px 12px 16px; background: ${NM.bg}; box-shadow: ${NM.raised}; border-radius: ${NM.radius};
          --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
          --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent); }
        ha-card.dark { --kn-sh: ${NM.btn}; --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent); }
        .title { text-align: center; font-weight: 600; font-size: 16px; margin: 0 8px 14px; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
        .row { display: flex; justify-content: space-evenly; align-items: flex-end; gap: 6px; }
        .g { display: flex; flex-direction: column; align-items: center; min-width: 54px; flex: 1 1 0; max-width: 110px; }
        .val { font-size: 14px; font-weight: 600; height: 20px; line-height: 20px; margin-bottom: 8px; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; white-space: nowrap; }
        .wrap { position: relative; width: 48px; height: ${H + 10}px; touch-action: none; user-select: none; -webkit-user-select: none; }
        .wrap.set { cursor: pointer; }
        .rail { position: absolute; left: 5px; top: 5px; width: 38px; height: ${H}px; border-radius: 19px; background: ${NM.bg}; box-shadow: ${NM.inset}; overflow: hidden; }
        .ticks { position: absolute; inset: 0; }
        .tick { position: absolute; left: 50%; width: 14px; height: 2px; margin: 0 0 -1px -7px; border-radius: 1px; background: color-mix(in srgb, var(--secondary-text-color) 45%, transparent); }
        .fill { position: absolute; left: 5px; right: 5px; bottom: 5px; border-radius: 14px; min-height: 0; transition: height .35s ease; box-shadow: inset 1px 1px 1.5px color-mix(in srgb, var(--c-light) 55%, transparent), inset -1px -1px 2px var(--c-s2), 1px 1px 2px var(--c-s3); }
        .knob { position: absolute; left: 4px; bottom: 0; width: 40px; height: 40px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: transform .35s ease; pointer-events: none; }
        .wrap.drag .fill, .wrap.drag .knob { transition: none; }
        .name { margin-top: 10px; font-size: 12.5px; text-align: center; line-height: 1.25; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; max-width: 100%; overflow-wrap: anywhere; }
        ha-icon { --mdc-icon-size: 18px; color: var(--secondary-text-color); margin-top: 8px; }
      </style>
      <ha-card>
        ${this._config.title ? `<div class="title">${this._config.title}</div>` : ""}
        <div class="row">
          ${this._items.map((_, i) => `<div class="g" data-i="${i}"><div class="val"></div><div class="wrap"><div class="rail"><div class="ticks"></div><div class="fill"></div></div>${this._config.show_knob === false ? "" : `<div class="knob"></div>`}</div>${this._items[i].icon ? `<ha-icon icon="${this._items[i].icon}"></ha-icon>` : ""}<div class="name"></div></div>`).join("")}
        </div>
      </ha-card>`;
    this._els = { card: this.shadowRoot.querySelector("ha-card"), g: [...this.shadowRoot.querySelectorAll(".g")] };
    this._els.g.forEach((g, i) => this._bind(g, i));
    this._built = true;
    this._pending = {};
    if (this._hass) this._update();
  }

  _opts(i) {
    const it = this._items[i], st = this._hass?.states?.[it.entity], a = st?.attributes || {};
    const dom = it.entity.split(".")[0];
    const min = Number(it.min ?? this._config.min ?? a.min ?? 0);
    const max = Number(it.max ?? this._config.max ?? a.max ?? 100);
    const step = Number(it.step ?? this._config.step ?? a.step ?? 1) || 1;
    const settable = !this._config.readonly && !it.readonly && (dom === "number" || dom === "input_number");
    return { it, st, a, dom, min, max, step, settable };
  }

  _fill(i, o) {
    const grad = it_grad(o.it, this._config, !!this._hass?.themes?.darkMode);
    const H = (Number(this._config.height) || 170) - (this._config.show_knob === false ? 10 : 24);
    if (grad) {
      const c = grad.map((x) => x);
      return `background-image: linear-gradient(to top, ${c.join(", ")}); background-size: 100% ${H}px; background-position: bottom; background-repeat: no-repeat;`;
    }
    return `background: ${o.it.color || this._config.color || "var(--primary-color, #3fb98f)"};`;
  }

  _update() {
    this._els.card.classList.toggle("dark", !!this._hass.themes?.darkMode);
    const HH = Number(this._config.height) || 170;
    const knob = this._config.show_knob !== false;
    this._els.g.forEach((g, i) => {
      const o = this._opts(i);
      const raw = this._pending[i] ?? parseFloat(o.st?.state);
      const ok = !isNaN(raw);
      const frac = ok ? Math.min(1, Math.max(0, (raw - o.min) / (o.max - o.min || 1))) : 0;
      const fill = g.querySelector(".fill");
      // avec la poignée, le remplissage s'arrête au centre de celle-ci ; sans, une pilule minimale reste visible
      const cy = 20 + frac * (HH + 10 - 40);
      const px = knob ? (ok && frac > 0 ? Math.max(0, cy - 10) : 0) : (ok && frac > 0 ? Math.max(28, frac * (HH - 10)) : 0);
      const kn = g.querySelector(".knob");
      if (kn) kn.style.transform = `translateY(${-(cy - 20)}px)`;
      const tk = g.querySelector(".ticks");
      if (this._config.show_ticks && !tk.childElementCount) {
        const e = knob ? 20 : 10, span = (knob ? HH + 10 - 40 : HH - 10);
        for (let k = 1; k < 10; k++) { const t = document.createElement("div"); t.className = "tick"; t.style.bottom = (e - 5 + (k / 10) * span) + "px"; tk.appendChild(t); }
      } else if (!this._config.show_ticks) tk.innerHTML = "";
      fill.style.height = px + "px";
      fill.style.cssText += this._fill(i, o);
      fill.style.display = px ? "" : "none";
      g.querySelector(".wrap").classList.toggle("set", o.settable);
      if (this._config.show_value) {
        const v = g.querySelector(".val");
        if (this._pending[i] != null) v.textContent = `${this._fmtNum(raw, o.step)}${o.it.unit ?? o.a.unit_of_measurement ? " " + (o.it.unit ?? o.a.unit_of_measurement) : ""}`;
        else v.textContent = o.st ? (this._hass.formatEntityState && o.it.unit == null ? this._hass.formatEntityState(o.st) : `${o.st.state}${o.it.unit ?? o.a.unit_of_measurement ? " " + (o.it.unit ?? o.a.unit_of_measurement) : ""}`) : "—";
      }
      if (this._config.show_name) g.querySelector(".name").textContent = o.it.name ?? o.a.friendly_name ?? o.it.entity;
    });
  }

  _fmtNum(v, step) {
    const d = step < 1 ? (String(step).split(".")[1] || "").length : 0;
    return Number(v).toFixed(d).replace(".", ",");
  }

  _bind(g, i) {
    const rail = g.querySelector(".wrap");
    const val = (e) => {
      const o = this._opts(i), r = rail.getBoundingClientRect();
      const e0 = this._config.show_knob === false ? 10 : 24;
      const f = Math.min(1, Math.max(0, 1 - (e.clientY - r.top - e0) / (r.height - 2 * e0)));
      const v = Math.min(o.max, Math.max(o.min, Math.round((o.min + f * (o.max - o.min)) / o.step) * o.step));
      return Math.round(v * 1000) / 1000;
    };
    rail.addEventListener("pointerdown", (e) => {
      if (!this._opts(i).settable) return;
      rail.setPointerCapture(e.pointerId); this._drag = i; rail.classList.add("drag");
      this._pending[i] = val(e); this._update();
    });
    rail.addEventListener("pointermove", (e) => { if (this._drag !== i) return; this._pending[i] = val(e); this._update(); });
    const end = (e) => {
      if (this._drag !== i) return;
      this._drag = null; rail.classList.remove("drag");
      try { rail.releasePointerCapture(e.pointerId); } catch (_) {}
      const o = this._opts(i), v = this._pending[i];
      this._hass.callService(o.dom, "set_value", { entity_id: o.it.entity, value: v });
      setTimeout(() => { delete this._pending[i]; this._update(); }, 1500);
    };
    rail.addEventListener("pointerup", end);
    rail.addEventListener("pointercancel", end);
  }
}
function it_grad(it, cfg, dark) {
  return nmGrad(it.gradient || cfg.gradient, dark);
}

customElements.define("neumorphic-gauge-card", NeumorphicGaugeCard);
window.customCards.push({
  type: "neumorphic-gauge-card",
  name: "Jauges verticales neumorphiques",
  description: "Jauges verticales en pilule : rail creux, remplissage uni ou en dégradé, réglables si l'entité est un number.",
  preview: false,
});

// ─────────────────────────────────────────────────────────────────────────────
// Jauge horizontale : rail creux, remplissage en dégradé, poignée ronde en relief
// ─────────────────────────────────────────────────────────────────────────────
class NeumorphicSliderCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).filter((k) => /^(input_)?number\./.test(k)).slice(0, 1);
    return { type: "custom:neumorphic-slider-card", entities: e.length ? e : ["number.exemple"] };
  }

  setConfig(config) {
    const list = config.entities || (config.entity ? [config.entity] : null);
    if (!Array.isArray(list) || !list.length) throw new Error("`entity` ou `entities` est requis");
    this._config = { height: 44, show_name: true, show_value: true, show_max: true, show_ticks: true, show_knob: true, ...config };
    this._items = config.entities
      ? list.map((e) => (typeof e === "string" ? { entity: e } : e))
      : [{ entity: config.entity, name: config.name, icon: config.icon, unit: config.unit }];
    this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }

  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 1 + this._items.length; }

  _render() {
    const R = Number(this._config.height) || 44, K = R;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card { padding: 14px 16px 16px; background: ${NM.bg}; box-shadow: ${NM.raised}; border-radius: ${NM.radius};
          --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
          --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent); }
        ha-card.dark { --kn-sh: ${NM.btn}; --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent); }
        .title { font-weight: 600; font-size: 16px; margin: 0 4px 12px; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
        .row + .row { margin-top: 18px; }
        .head { display: flex; align-items: center; gap: 8px; margin: 0 4px 10px; min-height: 20px; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
        .head ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
        .name { font-size: 14px; font-weight: 600; }
        .box { position: relative; height: ${K}px; touch-action: none; user-select: none; -webkit-user-select: none; }
        .rail { position: absolute; left: 0; right: 0; top: ${(K - R) / 2}px; height: ${R}px; border-radius: ${R / 2}px; background: ${NM.bg}; box-shadow: ${NM.inset}; overflow: hidden; }
        .ticks { position: absolute; inset: 0; }
        .tick { position: absolute; top: 50%; width: 2px; height: 14px; margin: -7px 0 0 -1px; border-radius: 1px; background: color-mix(in srgb, var(--secondary-text-color) 45%, transparent); }
        .max { position: absolute; right: ${R / 2 + 2}px; top: 0; bottom: 0; display: flex; align-items: center; font-size: 13px; font-weight: 600; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
        .fill { position: absolute; left: 5px; top: 5px; bottom: 5px; width: 0; border-radius: ${R / 2 - 5}px; overflow: hidden; transition: width .35s ease; box-shadow: inset 1px 1px 1.5px color-mix(in srgb, var(--c-light) 55%, transparent), inset -1px -1px 2px var(--c-s2); }
        .gl { position: absolute; left: 0; top: 0; bottom: 0; }
        .val { position: absolute; left: ${R / 2 + 2}px; top: ${(K - R) / 2}px; height: ${R}px; display: flex; align-items: center; box-sizing: border-box; padding-top: 2px; font-size: 14px; font-weight: 700; color: var(--nm-gauge-ink, var(--nm-gi, #ffffff)); text-shadow: var(--nm-gi-sh, 0 1px 0 rgba(0,0,0,.22)); pointer-events: none; white-space: nowrap; }
        .knob { position: absolute; top: 0; left: 0; width: ${K}px; height: ${K}px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: transform .35s ease; pointer-events: none; }
        .box.set { cursor: pointer; }
        .box.drag .fill, .box.drag .knob { transition: none; }
      </style>
      <ha-card>
        ${this._config.title ? `<div class="title">${this._config.title}</div>` : ""}
        ${this._items.map((it, i) => `<div class="row" data-i="${i}">
          ${this._config.show_name ? `<div class="head">${it.icon ? `<ha-icon icon="${it.icon}"></ha-icon>` : ""}<span class="name"></span></div>` : ""}
          <div class="box"><div class="rail"><div class="ticks"></div>${this._config.show_max ? `<div class="max"></div>` : ""}<div class="fill"><div class="gl"></div></div></div>
            ${this._config.show_value ? `<div class="val"></div>` : ""}${this._config.show_knob === false ? "" : `<div class="knob"></div>`}</div></div>`).join("")}
      </ha-card>`;
    this._els = { card: this.shadowRoot.querySelector("ha-card"), rows: [...this.shadowRoot.querySelectorAll(".row")] };
    this._els.rows.forEach((r, i) => this._bind(r, i));
    this._pending = {};
    this._built = true;
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => { if (this._hass) this._update(); });
      this._ro.observe(this._els.card);
    }
    if (this._hass) this._update();
  }

  disconnectedCallback() { this._ro?.disconnect(); }

  _opts(i) {
    const it = this._items[i], st = this._hass?.states?.[it.entity], a = st?.attributes || {};
    const dom = it.entity.split(".")[0];
    const min = Number(it.min ?? this._config.min ?? a.min ?? 0);
    const max = Number(it.max ?? this._config.max ?? a.max ?? 100);
    const step = Number(it.step ?? this._config.step ?? a.step ?? 1) || 1;
    const unit = it.unit ?? a.unit_of_measurement ?? "";
    const settable = !it.attribute && !this._config.readonly && !it.readonly && (dom === "number" || dom === "input_number");
    const val = it.attribute ? a[it.attribute] : st?.state;
    return { it, st, a, dom, min, max, step, unit, settable, val };
  }

  _fmt(v, step, unit) {
    const d = step < 1 ? (String(step).split(".")[1] || "").length : 0;
    return Number(v).toFixed(d).replace(".", ",") + (unit ? " " + unit : "");
  }

  _update() {
    this._els.card.classList.toggle("dark", !!this._hass.themes?.darkMode);
    const R = Number(this._config.height) || 44;
    const K = this._config.show_knob === false ? 10 : R;
    this._els.rows.forEach((row, i) => {
      const o = this._opts(i);
      const box = row.querySelector(".box"), rail = row.querySelector(".rail");
      const W = box.clientWidth;
      if (!W) { requestAnimationFrame(() => this._built && this._update()); return; }
      const raw = this._pending[i] ?? parseFloat(o.val);
      const ok = !isNaN(raw);
      const frac = ok ? Math.min(1, Math.max(0, (raw - o.min) / (o.max - o.min || 1))) : 0;
      const cx = K / 2 + frac * (W - K);
      let fw = Math.max(0, cx - 5);
      if (this._config.show_knob === false && frac > 0) fw = Math.max(R - 10, fw);
      row.querySelector(".fill").style.width = fw + "px";
      const kn = row.querySelector(".knob"); if (kn) kn.style.transform = `translateX(${cx - K / 2}px)`;
      const gl = row.querySelector(".gl"), grad = it_grad(o.it, this._config, !!this._hass.themes?.darkMode);
      gl.style.width = (W - 10) + "px";
      gl.style.background = grad ? `linear-gradient(to right, ${grad.join(", ")})` : (o.it.color || this._config.color || "var(--primary-color, #3fb98f)");
      box.classList.toggle("set", o.settable);
      const ticks = row.querySelector(".ticks");
      if (this._config.show_ticks && !ticks.childElementCount) {
        for (let k = 1; k < 10; k++) { const t = document.createElement("div"); t.className = "tick"; t.style.left = (K / 2 + (k / 10) * (W - K)) + "px"; ticks.appendChild(t); }
      } else if (!this._config.show_ticks) ticks.innerHTML = "";
      const mx = row.querySelector(".max");
      if (mx) mx.textContent = this._fmt(o.max, o.step, o.unit);
      // les repères ne passent pas sous le libellé du maximum
      const lim = W - (mx ? mx.offsetWidth + R / 2 + 14 : 0);
      [...ticks.children].forEach((t) => { t.style.display = parseFloat(t.style.left) > lim ? "none" : ""; });
      const v = row.querySelector(".val");
      if (v) {
        v.textContent = ok ? this._fmt(raw, o.step, o.unit) : "—";
        v.style.opacity = frac > 0.28 ? "1" : "0";
      }
      const n = row.querySelector(".name");
      if (n) n.textContent = o.it.name ?? o.a.friendly_name ?? o.it.entity;
      row.dataset.w = W;
    });
  }

  _bind(row, i) {
    const box = row.querySelector(".box");
    const val = (e) => {
      const o = this._opts(i), r = box.getBoundingClientRect(), K = this._config.show_knob === false ? 10 : (Number(this._config.height) || 44);
      const f = Math.min(1, Math.max(0, (e.clientX - r.left - K / 2) / (r.width - K)));
      const v = Math.min(o.max, Math.max(o.min, Math.round((o.min + f * (o.max - o.min)) / o.step) * o.step));
      return Math.round(v * 1000) / 1000;
    };
    box.addEventListener("pointerdown", (e) => {
      if (!this._opts(i).settable) return;
      box.setPointerCapture(e.pointerId); this._drag = i; box.classList.add("drag");
      this._pending[i] = val(e); this._update();
    });
    box.addEventListener("pointermove", (e) => { if (this._drag !== i) return; this._pending[i] = val(e); this._update(); });
    const end = (e) => {
      if (this._drag !== i) return;
      this._drag = null; box.classList.remove("drag");
      try { box.releasePointerCapture(e.pointerId); } catch (_) {}
      const o = this._opts(i), v = this._pending[i];
      this._hass.callService(o.dom, "set_value", { entity_id: o.it.entity, value: v });
      setTimeout(() => { delete this._pending[i]; this._update(); }, 1500);
    };
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);
  }
}
customElements.define("neumorphic-slider-card", NeumorphicSliderCard);
window.customCards.push({
  type: "neumorphic-slider-card",
  name: "Jauge horizontale neumorphique",
  description: "Jauge horizontale : rail creux, remplissage en dégradé, poignée ronde en relief ; réglable si l'entité est un number.",
  preview: false,
});

// ─────────────────────────────────────────────────────────────────────────────
// Interrupteur : rail creux rempli quand c'est allumé, poignée ronde en relief
// ─────────────────────────────────────────────────────────────────────────────
class NeumorphicSwitchCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => /^(switch|input_boolean|light)\./.test(k));
    return { type: "custom:neumorphic-switch-card", entity: e || "switch.exemple" };
  }

  setConfig(config) {
    if (!config.entity) throw new Error("`entity` est requis");
    this._config = { width: 48, height: 26, show_icon: true, show_name: true, show_state: true, ...config };
    this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }

  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 1; }

  _dims() {
    const Wd = Number(this._config.width) || 56, R = Number(this._config.height) || 32;
    // P : marge du remplissage ; K : diamètre de la poignée (2px de plus que le rail, centrée) ; T : décalage de la poignée sur le rail
    const K = R - 2;
    return { Wd, R, P: 4, K, T: (R - K) / 2 };
  }

  _render() {
    const { Wd, R, P, K, T } = this._dims();
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card { padding: 14px 18px; background: ${NM.bg}; box-shadow: ${NM.raised}; border-radius: ${NM.radius}; cursor: pointer;
          --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
          --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent); }
        ha-card.dark { --kn-sh: ${NM.btn}; --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent); }
        ha-card.na { cursor: default; }
        .head { display: flex; align-items: center; gap: 14px; min-height: ${Math.max(36, R)}px; text-shadow: ${NM.engrave}; }
        .ico { --mdc-icon-size: 26px; color: var(--secondary-text-color); display: flex; flex: none; transition: color .3s; }
        .ico.on { color: var(--nm-switch-icon, color-mix(in srgb, var(--sw-color) 70%, #0f8f64)); }
        .txt { display: flex; flex-direction: column; line-height: 1.25; min-width: 0; flex: 1 1 auto; }
        .name { font-size: 15px; font-weight: 600; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .state { font-size: 13px; color: var(--secondary-text-color); opacity: .8; }
        .box { position: relative; flex: none; width: ${Wd}px; height: ${R}px; touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer; }
        .na .box { opacity: .55; cursor: default; }
        .rail { position: absolute; inset: 0; border-radius: ${R / 2}px; background: ${NM.bg}; box-shadow: ${NM.inset}; overflow: hidden; }
        .fill { position: absolute; left: ${P}px; top: ${P}px; bottom: ${P}px; width: 0; border-radius: ${(R - 2 * P) / 2}px; overflow: hidden; transition: width .25s ease; box-shadow: inset 1px 1px 1px color-mix(in srgb, var(--c-light) 50%, transparent), inset -1px -1px 2px var(--c-s2); }
        .gl { position: absolute; left: 0; top: 0; bottom: 0; width: ${Wd - 2 * P}px; }
        .knob { display: flex; align-items: center; justify-content: center; --mdc-icon-size: ${Math.round(K * 0.53)}px; color: var(--secondary-text-color); position: absolute; top: ${T}px; left: 0; width: ${K}px; height: ${K}px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: transform .25s ease, color .3s; pointer-events: none; }
        .knob.on { color: var(--nm-switch-icon, color-mix(in srgb, var(--kn-color, var(--sw-color)) 70%, #0f8f64)); }
        .box.drag .fill, .box.drag .knob { transition: none; }
      </style>
      <ha-card>
        <div class="head">
          ${this._config.show_icon ? `<span class="ico"></span>` : ""}
          <div class="txt">${this._config.show_name ? `<span class="name"></span>` : ""}${this._config.show_state ? `<span class="state"></span>` : ""}</div>
          <div class="box"><div class="rail"><div class="fill"><div class="gl"></div></div></div><div class="knob">${this._config.knob_icon || this._config.knob_icon_off ? `<ha-icon></ha-icon>` : ""}</div></div>
        </div>
      </ha-card>`;
    this._els = { card: this.shadowRoot.querySelector("ha-card"), box: this.shadowRoot.querySelector(".box"), ico: this.shadowRoot.querySelector(".ico") };
    this._bind();
    this._built = true;
    if (this._hass) this._update();
  }

  _on() {
    const st = this._hass?.states?.[this._config.entity];
    if (this._pending != null) return this._pending;
    return !!st && !["off", "unavailable", "unknown", "closed", "locked"].includes(st.state);
  }

  _update() {
    const h = this._hass, c = this._config, st = h.states?.[c.entity];
    const { Wd, P, K, T } = this._dims();
    this._els.card.classList.toggle("dark", !!h.themes?.darkMode);
    const dark0 = !!h.themes?.darkMode;
    const color = c.color || (dark0 ? "#5dffb8" : "#7c3aed");
    const grad = nmGrad(c.gradient, dark0);
    this._els.card.style.setProperty("--sw-color", grad ? grad[0] : color);
    const avail = !!st && st.state !== "unavailable";
    this._els.card.classList.toggle("na", !avail);
    const on = this._on();
    const maxX = Wd - K - T;
    const x = this._dragX != null ? Math.min(maxX, Math.max(T, this._dragX - K / 2)) : (on ? maxX : T);
    this.shadowRoot.querySelector(".fill").style.width = (on || this._dragX != null ? Math.max(0, x + K / 2 - P) : 0) + "px";
    const knob = this.shadowRoot.querySelector(".knob");
    knob.style.transform = `translateX(${x}px)`;
    knob.classList.toggle("on", on);
    // couleur de l'icône : celle du dégradé sous la poignée (couleur unie sinon)
    if (grad) {
      const [r, g, b] = gradAt(grad.map(parseColor), (x + K / 2 - P) / Math.max(1, Wd - 2 * P));
      knob.style.setProperty("--kn-color", `rgb(${r},${g},${b})`);
    } else knob.style.removeProperty("--kn-color");
    const kic = knob.firstElementChild, kname = on ? c.knob_icon : (c.knob_icon_off ?? c.knob_icon);
    if (kic) { kic.style.display = kname ? "" : "none"; if (kname) kic.setAttribute("icon", kname); }
    this.shadowRoot.querySelector(".gl").style.background = grad ? `linear-gradient(to right, ${grad.join(", ")})` : color;
    const nm = this.shadowRoot.querySelector(".name");
    if (nm) nm.textContent = c.name ?? st?.attributes?.friendly_name ?? c.entity;
    const sx = this.shadowRoot.querySelector(".state");
    if (sx) sx.textContent = !st ? "—" : (h.formatEntityState ? h.formatEntityState(st) : st.state);
    const ico = this._els.ico;
    if (ico) {
      ico.classList.toggle("on", on);
      if (c.icon) {
        if (!ico.firstChild || ico.firstChild.tagName !== "HA-ICON") ico.innerHTML = `<ha-icon></ha-icon>`;
        ico.firstChild.setAttribute("icon", c.icon);
      } else {
        if (!ico.firstChild || ico.firstChild.tagName !== "HA-STATE-ICON") ico.innerHTML = `<ha-state-icon></ha-state-icon>`;
        ico.firstChild.hass = h; ico.firstChild.stateObj = st;
      }
    }
  }

  _toggle(target) {
    this._pending = target;
    this._update();
    this._hass.callService("homeassistant", target ? "turn_on" : "turn_off", { entity_id: this._config.entity });
    clearTimeout(this._pt);
    this._pt = setTimeout(() => { this._pending = null; this._dragX = null; if (this._hass) this._update(); }, 2500);
  }

  _avail() { const st = this._hass?.states?.[this._config.entity]; return !!st && st.state !== "unavailable"; }

  _bind() {
    // un appui n'importe où sur la carte (rail et poignée compris) bascule l'entité : pas de glissement
    this._els.card.addEventListener("click", () => {
      if (!this._avail()) return;
      this._toggle(!this._on());
    });
  }
}
customElements.define("neumorphic-switch-card", NeumorphicSwitchCard);
window.customCards.push({
  type: "neumorphic-switch-card",
  name: "Interrupteur neumorphique",
  description: "Interrupteur : rail creux rempli quand c'est allumé, poignée ronde en relief ; un appui ou un glissement bascule l'entité.",
  preview: false,
});

// ─────────────────────────────────────────────────────────────────────────────
// Volet : icône, nom, état, trois boutons en relief (ouvrir / stop / fermer)
// et, en option, un rail de position (comme la jauge horizontale)
// ─────────────────────────────────────────────────────────────────────────────
const COVER_ICONS = {
  garage: ["mdi:garage", "mdi:garage-open"], gate: ["mdi:gate", "mdi:gate-open"],
  door: ["mdi:door-closed", "mdi:door-open"], window: ["mdi:window-closed", "mdi:window-open"],
  curtain: ["mdi:curtains-closed", "mdi:curtains"], blind: ["mdi:blinds", "mdi:blinds-open"],
  awning: ["mdi:awning-outline", "mdi:awning-outline"],
};
// Pictogrammes des boutons de volets : triangles et carré dessinés ici, identiques dans toutes les cartes
const NM_ICO = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:block;fill:currentColor;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round">${d}</svg>`;
const TRI_UP = NM_ICO('<path d="M12 6L20 18H4z"/>'), TRI_DOWN = NM_ICO('<path d="M12 18L4 6H20z"/>'), SQ_STOP = NM_ICO('<rect x="6" y="6" width="12" height="12" rx="2"/>');
const COVER_LABELS = { open: "Ouvert", closed: "Fermé", opening: "Ouverture…", closing: "Fermeture…", unavailable: "Indisponible", unknown: "Inconnu" };

class NeumorphicCoverCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => k.startsWith("cover."));
    return { type: "custom:neumorphic-cover-card", entity: e || "cover.volet_salon", show_slider: true };
  }

  setConfig(config) {
    if (!config || !config.entity || !String(config.entity).startsWith("cover.")) throw new Error("L'option « entity » est obligatoire (une entité cover).");
    this._config = { show_slider: true, show_ticks: true, show_knob: true, show_state: true, show_icon: true, show_name: true, height: 40, ...config };
    this._built = false;
    this._pending = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }

  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return this._config?.show_slider === false ? 1 : 2; }
  disconnectedCallback() { this._ro?.disconnect(); }

  _render() {
    const c = this._config, R = Number(c.height) || 40, K = c.show_knob === false ? 10 : R - 2;
    const slider = c.show_slider !== false;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card { padding: ${slider ? "14px 18px 18px" : "12px 18px"}; background: ${NM.bg}; box-shadow: ${NM.raised}; border-radius: ${NM.radius};
          --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
          --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent);
          --acc: ${c.color || "var(--primary-color, #3fb98f)"}; --acct: ${c.color || "#7c3aed"}; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
        ha-card.dark { --kn-sh: ${NM.btn}; --acct: ${c.color || "#5dffb8"}; --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent); }
        .head { display: flex; align-items: center; gap: 14px; }
        .ico { --mdc-icon-size: 28px; flex: none; color: var(--secondary-text-color); }
        .ico.on { color: var(--acc); }
        .txt { flex: 1 1 auto; min-width: 0; line-height: 1.25; }
        .name { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .state { font-size: 13px; opacity: .8; }
        .btns { display: flex; gap: 10px; flex: none; }
        button { width: 38px; height: 38px; border-radius: 50%; border: 0; padding: 0; cursor: pointer; background: ${NM.btnBg}; box-shadow: ${NM.btn};
          color: var(--acct); display: flex; align-items: center; justify-content: center; --mdc-icon-size: 20px; transition: box-shadow .2s; -webkit-tap-highlight-color: transparent; }
        button.press { box-shadow: ${NM.insetSm}; }
        button.press:disabled { opacity: 1; }
        button[hidden] { display: none; }
        button:disabled { opacity: .4; cursor: default; }
        .na { opacity: .55; }
        ha-card.off { opacity: .4; filter: grayscale(1); pointer-events: none; }
        .box { position: relative; height: ${K + 6}px; margin-top: 12px; touch-action: none; user-select: none; -webkit-user-select: none; }
        .rail { position: absolute; left: 0; right: 0; top: ${(K + 6 - R) / 2}px; height: ${R}px; border-radius: ${R / 2}px; background: ${NM.bg}; box-shadow: ${NM.inset}; overflow: hidden; }
        .ticks { position: absolute; inset: 0; }
        .tick { position: absolute; top: 50%; width: 2px; height: 14px; margin: -7px 0 0 -1px; border-radius: 1px; background: color-mix(in srgb, var(--secondary-text-color) 45%, transparent); }
        .fill { position: absolute; left: 5px; top: 5px; bottom: 5px; width: 0; border-radius: ${R / 2 - 5}px; overflow: hidden; transition: width .35s ease; box-shadow: inset 1px 1px 1.5px color-mix(in srgb, var(--c-light) 55%, transparent), inset -1px -1px 2px var(--c-s2); }
        .gl { position: absolute; left: 0; top: 0; bottom: 0; }
        .val { position: absolute; left: ${R / 2 + 2}px; top: ${(K + 6 - R) / 2}px; height: ${R}px; display: flex; align-items: center; box-sizing: border-box; padding-top: 2px; font-size: 14px; font-weight: 700; color: var(--nm-gauge-ink, var(--nm-gi, #ffffff)); text-shadow: var(--nm-gi-sh, 0 1px 0 rgba(0,0,0,.22)); pointer-events: none; white-space: nowrap; }
        .knob { position: absolute; top: 3px; left: 0; width: ${K}px; height: ${K}px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: transform .35s ease; pointer-events: none; }
        .box.set { cursor: pointer; }
        .box.drag .fill, .box.drag .knob { transition: none; }
        .box[hidden] { display: none; }
      </style>
      <ha-card>
        <div class="head">
          ${c.show_icon === false ? "" : `<ha-icon class="ico"></ha-icon>`}
          <div class="txt">${c.show_name === false ? "" : `<div class="name"></div>`}${c.show_state === false ? "" : `<div class="state"></div>`}</div>
          <div class="btns">
            <button class="up" aria-label="Ouvrir">${TRI_UP}</button>
            <button class="stop" aria-label="Stop">${SQ_STOP}</button>
            <button class="down" aria-label="Fermer">${TRI_DOWN}</button>
          </div>
        </div>
        ${slider ? `<div class="box" hidden><div class="rail"><div class="ticks"></div><div class="fill"><div class="gl"></div></div></div><div class="val"></div>${c.show_knob === false ? "" : `<div class="knob"></div>`}</div>` : ""}
      </ha-card>`;
    const q = (s) => this.shadowRoot.querySelector(s);
    this._els = { card: q("ha-card"), ico: q(".ico"), name: q(".name"), state: q(".state"), up: q(".up"), stop: q(".stop"), down: q(".down"), box: q(".box"), head: q(".head") };
    this._els.up.addEventListener("click", () => this._svc("open_cover"));
    this._els.stop.addEventListener("click", () => this._svc("stop_cover"));
    this._els.down.addEventListener("click", () => this._svc("close_cover"));
    if (this._els.box) this._bind(this._els.box);
    this._built = true;
    if (typeof ResizeObserver !== "undefined" && this._els.box) {
      this._ro = new ResizeObserver(() => { if (this._hass) this._update(); });
      this._ro.observe(this._els.card);
    }
    this._update();
  }

  _svc(service, data) {
    if (!this._hass) return;
    this._hass.callService("cover", service, { entity_id: this._config.entity, ...(data || {}) });
  }

  _info() {
    const c = this._config, st = this._hass?.states?.[c.entity], a = st?.attributes || {};
    const state = st ? st.state : "unavailable";
    const avail = !!st && state !== "unavailable" && state !== "unknown";
    const f = Number(a.supported_features ?? 11) || 0;
    const posRaw = a.current_position;
    const pos = posRaw === undefined || posRaw === null || isNaN(Number(posRaw)) ? null : Math.min(100, Math.max(0, Number(posRaw)));
    const moving = state === "opening" || state === "closing";
    return { st, a, state, avail, f, pos, moving, canPos: (f & 4) !== 0 && pos !== null, settable: avail && !c.readonly && (f & 4) !== 0 };
  }

  _update() {
    if (!this._built) return;
    const c = this._config, e = this._els, i = this._info();
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode);
    e.card.classList.toggle("off", !!c.inactive);
    const open = i.state === "open" || i.state === "opening" || (i.pos !== null && i.pos > 0 && i.state !== "closed");
    const dc = i.a.device_class, pair = COVER_ICONS[dc] || ["mdi:window-shutter", "mdi:window-shutter-open"];
    if (e.ico) { e.ico.setAttribute("icon", c.icon || i.a.icon || pair[open ? 1 : 0]); e.ico.classList.toggle("on", open && i.avail); }
    if (e.name) e.name.textContent = c.name ?? i.a.friendly_name ?? c.entity;
    if (e.state) {
      let txt = this._hass?.formatEntityState ? this._hass.formatEntityState(i.st || { state: "unavailable", attributes: {}, entity_id: c.entity }) : (COVER_LABELS[i.state] || i.state);
      if (i.pos !== null && i.pos > 0 && i.pos < 100) txt += " · " + i.pos + " %";
      e.state.textContent = txt;
    }
    e.head.classList.toggle("na", !i.avail);
    e.up.hidden = !(i.f & 1); e.stop.hidden = !(i.f & 8); e.down.hidden = !(i.f & 2);
    const fullyOpen = i.state === "open" && (i.pos === null || i.pos >= 100), fullyClosed = i.state === "closed" && (i.pos === null || i.pos <= 0);
    e.up.disabled = !i.avail || fullyOpen || i.state === "opening";
    e.down.disabled = !i.avail || fullyClosed || i.state === "closing";
    e.stop.disabled = !i.avail || !i.moving;
    e.up.classList.toggle("press", i.state === "opening");
    e.down.classList.toggle("press", i.state === "closing");
    if (e.box) this._updateRail(i);
  }

  _updateRail(i) {
    const c = this._config, box = this._els.box;
    const show = i.canPos || (this._pending !== null && i.settable);
    box.hidden = !show;
    this._els.card.style.paddingBottom = show ? "" : "12px";
    if (!show) return;
    box.classList.toggle("na", !i.avail);
    const R = Number(c.height) || 40, K = c.show_knob === false ? 10 : R - 2;
    const W = box.clientWidth;
    if (!W) { requestAnimationFrame(() => this._built && this._update()); return; }
    const raw = this._pending ?? i.pos;
    const frac = raw === null ? 0 : raw / 100;
    const cx = K / 2 + frac * (W - K);
    let fw = Math.max(0, cx - 5);
    if (c.show_knob === false && frac > 0) fw = Math.max(R - 10, fw);
    const fill = box.querySelector(".fill");
    fill.style.width = fw + "px"; fill.style.display = frac > 0 ? "" : "none";
    const kn = box.querySelector(".knob"); if (kn) kn.style.transform = `translateX(${cx - K / 2}px)`;
    const gl = box.querySelector(".gl"), grad = it_grad({}, c);
    gl.style.width = (W - 10) + "px";
    gl.style.background = grad ? `linear-gradient(to right, ${grad.join(", ")})` : (c.color || "var(--primary-color, #3fb98f)");
    box.classList.toggle("set", i.settable);
    const ticks = box.querySelector(".ticks");
    if (c.show_ticks && !ticks.childElementCount) {
      for (let k = 1; k < 10; k++) { const t = document.createElement("div"); t.className = "tick"; t.style.left = (K / 2 + (k / 10) * (W - K)) + "px"; ticks.appendChild(t); }
    } else if (!c.show_ticks) ticks.innerHTML = "";
    const v = box.querySelector(".val");
    v.textContent = raw === null ? "—" : Math.round(raw) + " %";
    v.style.opacity = frac > 0.18 ? "1" : "0";
  }

  _bind(box) {
    const val = (e) => {
      const r = box.getBoundingClientRect(), R = Number(this._config.height) || 40, K = this._config.show_knob === false ? 10 : R - 2;
      return Math.round(Math.min(1, Math.max(0, (e.clientX - r.left - K / 2) / (r.width - K))) * 100);
    };
    box.addEventListener("pointerdown", (e) => {
      if (!this._info().settable) return;
      box.setPointerCapture(e.pointerId); this._drag = true; box.classList.add("drag");
      this._pending = val(e); this._update();
    });
    box.addEventListener("pointermove", (e) => { if (!this._drag) return; this._pending = val(e); this._update(); });
    const end = (e) => {
      if (!this._drag) return;
      this._drag = false; box.classList.remove("drag");
      try { box.releasePointerCapture(e.pointerId); } catch (_) {}
      this._svc("set_cover_position", { position: this._pending });
      setTimeout(() => { this._pending = null; this._update(); }, 2500);
    };
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);
  }
}
customElements.define("neumorphic-cover-card", NeumorphicCoverCard);
window.customCards.push({
  type: "neumorphic-cover-card",
  name: "Volet neumorphique",
  description: "Volet : boutons ouvrir / stop / fermer en relief et, en option, rail de position à poignée ronde (réglé au relâchement).",
  preview: false,
});

// ─────────────────────────────────────────────────────────────────────────────
// Lave-vaisselle : programme, départ (aucun / maintenant / intelligent / différé),
// option de séchage, estimations, avancement en dégradé, lancer / pause / stop
// ─────────────────────────────────────────────────────────────────────────────
const DW_PROGS = {
  Eco50: ["Eco", "50 °C"], Auto1: ["Auto", "capteurs"], Auto2: ["Auto", "capteurs"], Auto3: ["Auto", "capteurs"],
  Intensiv70: ["Intensif", "70 °C"], Quick65: ["Rapide", "65 °C"], Quick45: ["Rapide", "45 °C"],
  MachineCare: ["Entretien", "machine"], PreRinse: ["Prélavage", "froid"], Glas40: ["Verres", "40 °C"],
  NightWash: ["Nuit", "silencieux"], Silent50: ["Silence", "50 °C"],
};
const DW_STATES = { Run: "En cours", Pause: "En pause", DelayedStart: "Départ différé", Ready: "Prêt", Finished: "Terminé", Inactive: "Éteint", Aborting: "Arrêt en cours", ActionRequired: "Action requise", Error: "Erreur" };
const DW_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v3h12V4H6zm0 5v11h12V9H6zm3 2h2v2H9v-2zm4 0h2v2h-2v-2zm-4 4h2v2H9v-2zm4 0h2v2h-2v-2z"/></svg>';
const dwSuffix = (v) => String(v ?? "").split(".").pop();
const dwHuman = (v) => dwSuffix(v).replace(/([a-z])([A-Z0-9])/g, "$1 $2");
const dwDelay = (o) => { const [h, m] = String(o).split(":"); return `${Number(h)} h ${m ?? "00"}`; };
function dwDuration(min) { min = Math.max(0, Math.round(min)); const h = Math.floor(min / 60), m = min % 60; return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`; }

class NeumorphicDishwasherCard extends HTMLElement {
  static getStubConfig(hass) {
    const p = Object.keys(hass?.states || {}).find((k) => k.startsWith("select.") && /program/i.test(k));
    return { type: "custom:neumorphic-dishwasher-card", name: "Lave-vaisselle", program: p || "select.lave_vaisselle_programmes" };
  }

  setConfig(config) {
    if (!config || !config.program) throw new Error("L'option « program » est obligatoire (le select des programmes).");
    this._config = { show_estimates: true, show_options: true, ...config };
    this._built = false;
    this._pend = {};
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }

  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 8; }
  disconnectedCallback() { this._ro?.disconnect(); }

  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card { padding: 16px 18px 18px; background: ${NM.bg}; box-shadow: ${NM.raised}; border-radius: ${NM.radius};
          --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
          --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent);
          --acc: ${c.color || "#b79af7"}; --acct: ${c.color || "#7c3aed"}; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
        ha-card.dark { --kn-sh: ${NM.btn}; --acc: ${c.color || "#5dffb8"}; --acct: ${c.color || "#5dffb8"}; --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent); }
        ha-card.off { opacity: .5; pointer-events: none; }
        [hidden] { display: none !important; }
        .head { display: flex; align-items: center; gap: 14px; }
        .ico { width: 30px; height: 30px; flex: none; }
        .ico.on { color: var(--acct); }
        .txt { flex: 1 1 auto; min-width: 0; line-height: 1.25; }
        .name { font-size: 16px; font-weight: 600; }
        .state { font-size: 13px; opacity: .8; }
        .badges { display: flex; gap: 8px; }
        .badge { font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 999px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; color: #e0a030; }
        .sec { font-size: 12px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; margin: 18px 4px 10px; opacity: .85; }
        .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
        .pill { height: 54px; border-radius: 18px; border: 0; padding: 0; font: inherit; color: inherit; text-shadow: inherit; cursor: pointer; background: ${NM.btnBg}; box-shadow: ${NM.btn};
          display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 13px; font-weight: 600; line-height: 1.2; -webkit-tap-highlight-color: transparent; }
        .pill small { font-size: 11px; font-weight: 400; opacity: .75; }
        .pill.sel { box-shadow: ${NM.insetSm}; color: var(--acct); }
        .grid.lock { opacity: .45; pointer-events: none; }
        .seg { display: flex; padding: 5px; border-radius: 999px; background: ${NM.bg}; box-shadow: ${NM.inset}; gap: 4px; }
        .seg button { flex: 1; border: 0; padding: 10px 0; border-radius: 999px; background: transparent; font: inherit; font-size: 13px; font-weight: 600; color: inherit; text-shadow: inherit; cursor: pointer; }
        .seg button.on { background: ${NM.btnBg}; box-shadow: ${NM.btn}; color: var(--acct); }
        .line { display: flex; align-items: center; justify-content: space-between; margin: 14px 4px 0; font-size: 14px; font-weight: 600; }
        .line .v { color: var(--acct); }
        .chip { position: relative; padding: 8px 18px; border-radius: 999px; background: ${NM.btnBg}; box-shadow: ${NM.btn}; font-size: 15px; font-weight: 700; color: var(--acct); }
        .chip input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
        .hint { font-size: 13px; opacity: .85; margin: 8px 4px 0; }
        .box { position: relative; height: ${GAUGE_R + 10}px; margin-top: 10px; touch-action: none; user-select: none; -webkit-user-select: none; }
        .rail { position: absolute; left: 0; right: 0; top: 5px; height: ${GAUGE_R}px; border-radius: ${GAUGE_R / 2}px; background: ${NM.bg}; box-shadow: ${NM.inset}; overflow: hidden; }
        .ticks { position: absolute; inset: 0; }
        .tick { position: absolute; top: 50%; width: 2px; height: 14px; margin: -7px 0 0 -1px; border-radius: 1px; background: color-mix(in srgb, var(--secondary-text-color) 45%, transparent); }
        .fill { position: absolute; left: 5px; top: 5px; bottom: 5px; width: 0; border-radius: ${GAUGE_R / 2 - 5}px; overflow: hidden; transition: width .35s ease; box-shadow: inset 1px 1px 1.5px color-mix(in srgb, var(--c-light) 55%, transparent), inset -1px -1px 2px var(--c-s2); }
        .gl { position: absolute; left: 0; top: 0; bottom: 0; }
        .val { position: absolute; left: ${GAUGE_R / 2 + 2}px; top: 5px; height: ${GAUGE_R}px; display: flex; align-items: center; box-sizing: border-box; padding-top: 0; font-size: 14px; font-weight: 700; color: var(--nm-gauge-ink, var(--nm-gi, #ffffff)); text-shadow: var(--nm-gi-sh, 0 1px 0 rgba(0,0,0,.22)); pointer-events: none; white-space: nowrap; }
        .knob { display: none; position: absolute; top: 3px; left: 0; width: 46px; height: 46px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: transform .35s ease; pointer-events: none; }
        .box.set { cursor: pointer; }
        .box.drag .fill, .box.drag .knob { transition: none; }
        .mini { display: flex; gap: 14px; }
        .mini > div { flex: 1; }
        .mini .t { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; margin: 0 4px 6px; }
        .mini .r { height: 16px; border-radius: 999px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; padding: 3px; }
        .mini .r i { display: block; height: 100%; border-radius: 999px; background: var(--acc); }
        .opt { display: flex; align-items: center; justify-content: space-between; margin: 12px 4px 0; font-size: 14px; font-weight: 600; }
        .opt.lock { opacity: .45; pointer-events: none; }
        .tg { width: 48px; height: 26px; border: 0; padding: 0; border-radius: 13px; background: ${NM.bg}; box-shadow: ${NM.inset}; position: relative; cursor: pointer; }
        .tg i { position: absolute; left: 3px; top: 3px; bottom: 3px; right: 3px; border-radius: 10px; background: var(--acc); display: none; }
        .tg.on i { display: block; }
        .tg b { position: absolute; top: 1px; left: 1px; width: 24px; height: 24px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: left .25s; }
        .tg.on b { left: 23px; }
        .actions { display: flex; gap: 14px; margin-top: 20px; }
        .go { flex: 1; height: 56px; border: 0; border-radius: 28px; background: ${NM.btnBg}; box-shadow: ${NM.btn}; display: flex; align-items: center; justify-content: center; gap: 10px;
          font: inherit; font-size: 16px; font-weight: 700; color: var(--acct); text-shadow: inherit; cursor: pointer; --mdc-icon-size: 22px; -webkit-tap-highlight-color: transparent; }
        .go.sm { flex: 0 0 56px; width: 56px; padding: 0; color: var(--secondary-text-color); }
        .go:disabled { opacity: .4; cursor: default; } .go.wait { animation: gowait .8s ease-in-out infinite alternate; } @keyframes gowait { from { color: color-mix(in srgb, var(--acct) 25%, transparent); } to { color: var(--acct); } }
        .go:not(:disabled):active { box-shadow: ${NM.insetSm}; }
      </style>
      <ha-card>
        <div class="head"><span class="ico">${DW_ICON}</span>
          <div class="txt"><div class="name"></div><div class="state"></div></div><div class="badges"></div></div>
        <div class="sec">Programme</div><div class="grid"></div>
        <div class="avance" hidden><div class="sec">Avancement</div>
          <div class="box" data-r="prog"><div class="rail"><div class="fill"><div class="gl"></div></div></div><div class="val"></div><div class="knob"></div></div></div>
        <div class="depart">
          <div class="sec">Départ</div><div class="seg"></div>
          <div class="differe" hidden><div class="line"><span class="dl">Démarre dans</span><span class="v"></span></div>
            <div class="box" data-r="delay"><div class="rail"><div class="ticks"></div><div class="fill"><div class="gl"></div></div></div><div class="val"></div><div class="knob"></div></div>
            <div class="hint">La valeur est envoyée au relâchement.</div></div>
        </div>
        <div class="opt" hidden><span>Séchage renforcé</span><button class="tg" aria-label="Séchage renforcé"><i></i><b></b></button></div>
        <div class="est" hidden><div class="sec">Consommation estimée</div><div class="mini"></div></div>
        <div class="actions"><button class="go main"></button><button class="go sm stop" aria-label="Stop"><ha-icon icon="mdi:stop"></ha-icon></button></div>
      </ha-card>`;
    const q = (s) => this.shadowRoot.querySelector(s);
    this._e = { card: q("ha-card"), ico: q(".ico"), name: q(".name"), state: q(".state"), badges: q(".badges"), grid: q(".grid"), avance: q(".avance"), depart: q(".depart"),
      seg: q(".seg"), differe: q(".differe"), dl: q(".dl"), opt: q(".opt"), tg: q(".tg"), est: q(".est"), mini: q(".mini"), main: q(".main"), stop: q(".stop"),
      prog: q('[data-r="prog"]'), delay: q('[data-r="delay"]'), dline: q(".differe .v") };
    const e = this._e;
    e.grid.addEventListener("click", (ev) => { const b = ev.target.closest(".pill"); if (b) this._call("select", "select_option", c.program, { option: b.dataset.o }); });
    e.seg.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b && c.start_mode) this._call("input_select", "select_option", c.start_mode, { option: b.dataset.o }); });
    e.tg.addEventListener("click", () => c.extra_dry && this._call("switch", "toggle", c.extra_dry));
    e.main.addEventListener("click", () => this._main());
    e.stop.addEventListener("click", () => c.stop_button && this._call("button", "press", c.stop_button));
    this._bindDelay(e.delay);
    this._built = true;
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => { if (this._hass) this._update(); });
      this._ro.observe(e.card);
    }
    this._update();
  }

  _call(domain, service, entity, data) {
    if (!this._hass || !entity) return;
    this._hass.callService(domain, service, { entity_id: entity, ...(data || {}) });
  }

  _st(id) { return id ? this._hass?.states?.[id] : undefined; }
  _val(id) { const s = this._st(id); return s && s.state !== "unavailable" && s.state !== "unknown" ? s.state : undefined; }
  _mode() { return String(this._val(this._config.start_mode) ?? "").toLowerCase(); }
  _info() {
    const c = this._config, op = dwSuffix(this._val(c.operation_state));
    const active = ["Run", "Pause", "DelayedStart", "Aborting"].includes(op);
    return { op, active, run: op === "Run" || op === "Pause", avail: !!this._st(c.program) && this._st(c.program).state !== "unavailable" || !!op, doorOpen: this._val(c.door) === "on" };
  }

  _main() {
    const c = this._config, i = this._info();
    if (i.active) { this._call("button", "press", c.start_button); return; }
    this._starting = Date.now(); setTimeout(() => this._update(), 90000);
    const m = this._mode(), run = (id, data) => this._hass?.callService("script", String(id).split(".").pop(), data || {});
    if (m === "maintenant" && c.start_script) run(c.start_script, { differe: false });
    else if (m === "intelligent" && c.smart_script) run(c.smart_script);
    else if (m === "différé" && c.start_time && c.start_script) run(c.start_script, { differe: true });
    else if (c.start_button) this._call("button", "press", c.start_button);
  }

  _dOpts() {
    if (this._config.start_time) { const o = []; for (let h = 0; h < 24; h++) { o.push(String(h).padStart(2, "0") + ":00"); o.push(String(h).padStart(2, "0") + ":30"); } return o; }
    return this._st(this._config.delay)?.attributes?.options || [];
  }
  // pendant un programme, Home Connect rend l'option indisponible : on relit le dernier état connu dans l'historique
  _xdHist(ent, key) {
    this._xdKey = key;
    this._hass?.callWS({ "type": "history/history_during_period", "start_time": new Date(Date.now() - 24 * 3600e3).toISOString(), "entity_ids": [ent], "minimal_response": true, "no_attributes": true })
      .then((r) => { const l = (r[ent] || []).filter((x) => x.s === "on" || x.s === "off"); if (l.length) { this._xdLast = l[l.length - 1].s; this._hass && this._update(); } })
      .catch(() => {});
  }

  _dFmt(o) { return this._config.start_time ? o : dwDelay(o); }
  _dCur() {
    const c = this._config;
    if (c.start_time) { const t = String(this._val(c.start_time) ?? "22:00:00"), h = Number(t.slice(0, 2)), m = Number(t.slice(3, 5)); const r = Math.round((h * 60 + m) / 30) % 48; return String(Math.floor(r / 2)).padStart(2, "0") + (r % 2 ? ":30" : ":00"); }
    return this._val(c.delay);
  }

  _update() {
    if (!this._built) return;
    const c = this._config, e = this._e, i = this._info();
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode);
    e.card.classList.toggle("off", !!c.inactive);
    e.name.textContent = c.name ?? "Lave-vaisselle";
    e.ico.classList.toggle("on", i.active);
    // état
    const progOpt = this._val(c.program), mode = this._mode(), opts = this._dOpts();
    const pending = this._pend.delay;
    let txt = DW_STATES[i.op] || (i.op ? dwHuman(i.op) : "Indisponible");
    if (i.doorOpen && !i.active) txt = "Porte ouverte";
    const prog = progOpt ? (DW_PROGS[dwSuffix(progOpt)] || [dwHuman(progOpt)])[0] : "";
    const rem = this._val(c.remaining_time), remMin = rem && !isNaN(Date.parse(rem)) ? (Date.parse(rem) - Date.now()) / 60000 : null;
    if (i.run && remMin !== null && remMin > 0) {
      const end = new Date(Date.parse(rem)).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      txt = `${prog ? prog + " · " : ""}reste ${dwDuration(remMin)} · fin vers ${end}`;
    } else if (!i.active && mode === "différé" && opts.length) {
      if (c.start_time) txt += ` · départ à ${this._dCur()}`;
      else { const dv = this._val(c.delay); if (dv && dv !== "0:00") txt += ` · départ différé dans ${dwDelay(dv)}`; }
    }
    e.state.textContent = txt;
    // alertes
    const badges = [[c.salt_alert, "Sel"], [c.rinse_alert, "Rinçage"]].filter(([id]) => this._val(id) === "on").map(([, t]) => `<span class="badge">${t}</span>`).join("");
    if (e.badges.innerHTML !== badges) e.badges.innerHTML = badges;
    // programmes
    const plist = this._st(c.program)?.attributes?.options || [];
    const sig = plist.join("|") + "#" + progOpt;
    if (e.grid.dataset.sig !== sig) {
      e.grid.dataset.sig = sig;
      e.grid.innerHTML = plist.map((o) => { const [t, s] = DW_PROGS[dwSuffix(o)] || [dwHuman(o), ""]; return `<button class="pill ${o === progOpt ? "sel" : ""}" data-o="${o}">${t}${s ? `<small>${s}</small>` : ""}</button>`; }).join("");
    }
    e.grid.classList.toggle("lock", i.active);
    // avancement / départ
    e.avance.hidden = !i.run; e.depart.hidden = i.active;
    if (i.run) {
      const pv = parseFloat(this._val(c.progress)), ok = !isNaN(pv);
      this._rail(e.prog, ok ? Math.min(1, Math.max(0, pv / 100)) : 0, ok ? Math.round(pv) + " %" : "—", true);
    }
    if (!i.active) {
      const modes = this._st(c.start_mode)?.attributes?.options || (c.start_mode ? [] : []);
      const ssig = modes.join("|") + "#" + mode;
      if (e.seg.dataset.sig !== ssig) { e.seg.dataset.sig = ssig; e.seg.innerHTML = modes.map((o) => `<button data-o="${o}" class="${o.toLowerCase() === mode ? "on" : ""}">${o}</button>`).join(""); }
      e.seg.hidden = !modes.length;
      e.differe.hidden = !(mode === "différé" && opts.length);
      if (!e.differe.hidden) {
        const cur = pending ?? this._dCur() ?? opts[0], idx = Math.max(0, opts.indexOf(cur));
        e.dl.textContent = c.start_time ? "Départ à" : "Démarre dans";
        e.dline.textContent = this._dFmt(cur);
        this._rail(e.delay, opts.length > 1 ? idx / (opts.length - 1) : 0, this._dFmt(cur), false, true);
        e.delay.classList.toggle("set", true);
      }
    }
    // option séchage
    const xd = c.extra_dry && this._st(c.extra_dry);
    e.opt.hidden = !(c.show_options && xd);
    if (xd) {
      const gone = xd.state === "unavailable" || xd.state === "unknown";
      if (!gone) this._xdLast = xd.state;
      else if (this._xdKey !== xd.last_changed) this._xdHist(c.extra_dry, xd.last_changed);
      e.tg.classList.toggle("on", (gone ? this._xdLast : xd.state) === "on");
      e.opt.classList.toggle("lock", i.active || gone);
      const lb = e.opt.firstElementChild, tx = gone && this._xdLast ? "Séchage renforcé · verrouillé" : "Séchage renforcé";
      if (lb && lb.textContent !== tx) lb.textContent = tx;
    }
    // estimations
    const en = parseFloat(this._val(c.energy)), wa = parseFloat(this._val(c.water));
    e.est.hidden = !(c.show_estimates && (!isNaN(en) || !isNaN(wa)));
    const mini = [["Énergie", en], ["Eau", wa]].filter(([, v]) => !isNaN(v)).map(([t, v]) => `<div><div class="t"><span>${t}</span><span>${Math.round(v)} %</span></div><div class="r"><i style="width:${Math.min(100, Math.max(0, v))}%"></i></div></div>`).join("");
    if (e.mini.innerHTML !== mini) e.mini.innerHTML = mini;
    // actions
    const icon = (n, t) => `<ha-icon icon="mdi:${n}"></ha-icon>${t}`;
    const label = i.active ? (i.op === "Pause" ? icon("play", "Reprendre") : icon("pause", "Pause")) : icon("play", "Lancer");
    if (e.main.dataset.l !== label) { e.main.dataset.l = label; e.main.innerHTML = label; }
    const canStart = !i.active && !i.doorOpen && mode !== "aucun" && (!!c.start_button || !!c.start_script || !!c.smart_script);
    e.main.disabled = i.active ? !c.start_button || i.op === "Aborting" : !canStart;
    if (i.active) this._starting = 0;
    e.main.classList.toggle("wait", !i.active && Date.now() - (this._starting || 0) < 90000);
    e.stop.disabled = !i.active || !this._val(c.stop_button) && this._st(c.stop_button)?.state === "unavailable";
  }

  _rail(box, frac, text, gradient, ticks) {
    const W = box.clientWidth;
    if (!W) { requestAnimationFrame(() => this._built && this._update()); return; }
    const K = GAUGE_K, cx = K / 2 + frac * (W - K);
    box.querySelector(".fill").style.width = Math.max(0, cx - 5) + "px";
    box.querySelector(".fill").style.display = frac > 0 || gradient ? "" : "none";
    box.querySelector(".knob").style.transform = `translateX(${cx - K / 2}px)`;
    const gl = box.querySelector(".gl"); gl.style.width = (W - 10) + "px";
    gl.style.background = gradient ? `linear-gradient(to right, ${nmGrad(this._config.gradient, !!this._hass?.themes?.darkMode, true, true).join(", ")})` : "var(--acc)";
    const v = box.querySelector(".val"); v.textContent = text; v.style.opacity = frac > 0.18 ? "1" : "0";
    if (ticks) {
      const t = box.querySelector(".ticks");
      if (!t.childElementCount) for (let k = 1; k < 10; k++) { const d = document.createElement("div"); d.className = "tick"; d.style.left = (K / 2 + (k / 10) * (W - K)) + "px"; t.appendChild(d); }
    }
  }

  _bindDelay(box) {
    const pick = (ev) => {
      const o = this._dOpts(); if (!o.length) return null;
      const r = box.getBoundingClientRect(), f = Math.min(1, Math.max(0, (ev.clientX - r.left - GAUGE_K / 2) / (r.width - GAUGE_K)));
      return o[Math.round(f * (o.length - 1))];
    };
    box.addEventListener("pointerdown", (ev) => {
      if (this._info().active) return;
      box.setPointerCapture(ev.pointerId); this._drag = true; box.classList.add("drag");
      this._pend.delay = pick(ev); this._update();
    });
    box.addEventListener("pointermove", (ev) => { if (!this._drag) return; this._pend.delay = pick(ev); this._update(); });
    const end = (ev) => {
      if (!this._drag) return;
      this._drag = false; box.classList.remove("drag");
      try { box.releasePointerCapture(ev.pointerId); } catch (_) {}
      if (this._pend.delay) {
        if (this._config.start_time) this._call("input_datetime", "set_datetime", this._config.start_time, { time: this._pend.delay + ":00" });
        else this._call("select", "select_option", this._config.delay, { option: this._pend.delay });
      }
      setTimeout(() => { delete this._pend.delay; this._update(); }, 2500);
    };
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);
  }
}
customElements.define("neumorphic-dishwasher-card", NeumorphicDishwasherCard);
window.customCards.push({
  type: "neumorphic-dishwasher-card",
  name: "Lave-vaisselle neumorphique",
  description: "Lave-vaisselle : programme, type de départ (différé réglable), option de séchage, estimations, avancement en dégradé, lancer / pause / stop.",
  preview: false,
});

// ─────────────────────────────────────────────────────────────────────────────
// Congélateur : consigne de température (rail), super congélation, mode éco, éclairage
// ─────────────────────────────────────────────────────────────────────────────

class NeumorphicFreezerCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => k.startsWith("number.") && /freezer|congel/i.test(k));
    return { type: "custom:neumorphic-freezer-card", name: "Congélateur", entity: e || "number.congelateur_temperature" };
  }

  setConfig(config) {
    if (!config || !config.entity) throw new Error("L'option « entity » est obligatoire (le number de la consigne de température).");
    this._config = { show_super_freeze: true, show_eco: true, show_light: true, show_ticks: true, ...config };
    this._built = false;
    this._pending = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }

  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 4; }
  disconnectedCallback() { this._ro?.disconnect(); }

  _rows() {
    const c = this._config, r = [];
    if (c.super_freeze && c.show_super_freeze !== false) r.push({ key: "super_freeze", ent: c.super_freeze, name: "Super congélation", icon: "mdi:flash", on: "Activée", off: "Désactivée" });
    if (c.eco_mode && c.show_eco !== false) r.push({ key: "eco_mode", ent: c.eco_mode, name: "Mode éco", icon: "mdi:leaf", on: "Activé", off: "Désactivé" });
    if (c.light && c.show_light !== false) r.push({ key: "light", ent: c.light, name: "Éclairage intérieur", icon: "mdi:lightbulb", on: "Allumé", off: "Éteint" });
    return r;
  }

  _render() {
    const c = this._config, rows = this._rows();
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card { padding: 16px 18px 18px; background: ${NM.bg}; box-shadow: ${NM.raised}; border-radius: ${NM.radius};
          --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
          --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent);
          --acc: ${c.color || "#b79af7"}; --acct: ${c.color || "#7c3aed"}; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
        ha-card.dark { --kn-sh: ${NM.btn}; --acc: ${c.color || "#5dffb8"}; --acct: ${c.color || "#5dffb8"}; --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent); }
        ha-card.off { opacity: .4; filter: grayscale(1); pointer-events: none; }
        [hidden] { display: none !important; }
        .head { display: flex; align-items: center; gap: 14px; }
        .ico { --mdc-icon-size: 30px; width: 30px; height: 30px; flex: none; color: var(--secondary-text-color); display: inline-flex; }
        .ico.on { color: var(--acct); }
        .txt { flex: 1 1 auto; min-width: 0; line-height: 1.25; }
        .name { font-size: 16px; font-weight: 600; }
        .state { font-size: 13px; opacity: .8; }
        .badge { font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 999px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; color: #e0603a; white-space: nowrap; }
        .temp { font-size: 30px; font-weight: 700; color: var(--acct); line-height: 1; white-space: nowrap; }
        .temp small { font-size: 15px; font-weight: 600; margin-left: 2px; }
        .sec { font-size: 12px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; margin: 18px 4px 8px; opacity: .85; }
        .box { position: relative; height: ${GAUGE_R + 10}px; touch-action: none; user-select: none; -webkit-user-select: none; }
        .rail { position: absolute; left: 0; right: 0; top: 5px; height: ${GAUGE_R}px; border-radius: ${GAUGE_R / 2}px; background: ${NM.bg}; box-shadow: ${NM.inset}; overflow: hidden; }
        .ticks { position: absolute; inset: 0; }
        .tick { position: absolute; top: 50%; width: 2px; height: 14px; margin: -7px 0 0 -1px; border-radius: 1px; background: color-mix(in srgb, var(--secondary-text-color) 45%, transparent); }
        .fill { position: absolute; left: 5px; top: 5px; bottom: 5px; width: 0; border-radius: ${GAUGE_R / 2 - 5}px; overflow: hidden; transition: width .35s ease; box-shadow: inset 1px 1px 1.5px color-mix(in srgb, var(--c-light) 55%, transparent), inset -1px -1px 2px var(--c-s2); }
        .gl { position: absolute; left: 0; top: 0; bottom: 0; }
        .val { position: absolute; left: ${GAUGE_R / 2 + 2}px; top: 5px; height: ${GAUGE_R}px; display: flex; align-items: center; box-sizing: border-box; padding-top: 0; font-size: 14px; font-weight: 700; color: var(--nm-gauge-ink, var(--nm-gi, #ffffff)); text-shadow: var(--nm-gi-sh, 0 1px 0 rgba(0,0,0,.22)); pointer-events: none; white-space: nowrap; }
        .knob { display: none; position: absolute; top: 3px; left: 0; width: 46px; height: 46px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: transform .35s ease; pointer-events: none; }
        .box.set { cursor: pointer; }
        .box.drag .fill, .box.drag .knob { transition: none; }
        .ends { display: flex; justify-content: space-between; margin: 0 10px; font-size: 12px; opacity: .75; }
        .sep { height: 1px; background: color-mix(in srgb, var(--secondary-text-color) 14%, transparent); margin: 14px 0 0; }
        .row { display: flex; align-items: center; gap: 14px; margin-top: 14px; }
        .row .ico { --mdc-icon-size: 24px; width: 24px; height: 24px; }
        .row .name { font-size: 14px; }
        .row .state { font-size: 12px; }
        .row.un { opacity: .45; pointer-events: none; }
        .tg { width: 48px; height: 26px; border: 0; padding: 0; border-radius: 13px; background: ${NM.bg}; box-shadow: ${NM.inset}; position: relative; cursor: pointer; flex: none; }
        .tg i { position: absolute; left: 3px; top: 3px; bottom: 3px; right: 3px; border-radius: 10px; background: var(--acc); display: none; }
        .tg.on i { display: block; }
        .tg b { position: absolute; top: 1px; left: 1px; width: 24px; height: 24px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: left .25s; }
        .tg.on b { left: 23px; }
      </style>
      <ha-card>
        <div class="head">
          ${c.show_icon === false ? "" : `<ha-icon class="ico" icon="${c.icon || "mdi:snowflake"}"></ha-icon>`}
          <div class="txt"><div class="name"></div><div class="state"></div></div>
          <span class="badge" hidden></span>
          <div class="temp"></div>
        </div>
        <div class="sec">Température réglée</div>
        <div class="box"><div class="rail"><div class="ticks"></div><div class="fill"><div class="gl"></div></div></div><div class="val"></div><div class="knob"></div></div>
        <div class="ends"><span class="lo"></span><span class="hi"></span></div>
        ${rows.length ? `<div class="sep"></div>` : ""}
        ${rows.map((r) => `<div class="row" data-k="${r.key}"><ha-icon class="ico" icon="${r.icon}"></ha-icon><div class="txt"><div class="name">${r.name}</div><div class="state"></div></div><button class="tg" aria-label="${r.name}"><i></i><b></b></button></div>`).join("")}
      </ha-card>`;
    const q = (s) => this.shadowRoot.querySelector(s);
    this._e = { card: q("ha-card"), head: q(".head .ico"), name: q(".head .name"), state: q(".head .state"), badge: q(".badge"), temp: q(".temp"),
      box: q(".box"), fill: q(".fill"), gl: q(".gl"), ticks: q(".ticks"), val: q(".val"), knob: q(".knob"), lo: q(".lo"), hi: q(".hi") };
    this._rowEls = [...this.shadowRoot.querySelectorAll(".row")];
    this._rowEls.forEach((el) => {
      const r = rows.find((x) => x.key === el.dataset.k);
      el.querySelector(".tg").addEventListener("click", () => {
        const dom = r.ent.split(".")[0];
        this._hass?.callService(["switch", "input_boolean", "light", "fan"].includes(dom) ? dom : "homeassistant", "toggle", { entity_id: r.ent });
      });
    });
    this._bind();
    this._built = true;
    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => { if (this._hass) this._update(); });
      this._ro.observe(this._e.card);
    }
    if (this._hass) this._update();
  }

  _st(id) { return id ? this._hass?.states?.[id] : undefined; }
  _opts() {
    const c = this._config, st = this._st(c.entity), a = st?.attributes || {}, dom = c.entity.split(".")[0];
    const ok = !!st && st.state !== "unavailable" && st.state !== "unknown" && !isNaN(parseFloat(st.state));
    const min = Number(c.min ?? a.min ?? -24), max = Number(c.max ?? a.max ?? -16), step = Number(c.step ?? a.step ?? 1) || 1;
    return { st, ok, min, max, step, unit: c.unit ?? a.unit_of_measurement ?? "°C",
      settable: ok && !c.readonly && (dom === "number" || dom === "input_number"), dom };
  }
  _fmt(v, unit) { return String(Math.round(v * 10) / 10).replace(".", ",").replace("-", "−") + (unit ? " " + unit : ""); }

  _update() {
    if (!this._built) return;
    const c = this._config, e = this._e, o = this._opts();
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode);
    e.card.classList.toggle("off", !!c.inactive);
    if (c.show_name === false) e.name.parentElement.hidden = true;
    e.name.textContent = c.name ?? "Congélateur";
    const raw = this._pending ?? (o.ok ? parseFloat(o.st.state) : NaN), ok = !isNaN(raw);
    const door = c.door ? this._st(c.door)?.state : undefined, doorOpen = door === "on";
    const sf = c.super_freeze ? this._st(c.super_freeze) : undefined;
    e.head?.classList.toggle("on", !!o.ok && !c.inactive);
    e.badge.hidden = !doorOpen;
    e.badge.textContent = "Porte ouverte";
    e.state.textContent = !o.st ? "Entité introuvable" : (!o.ok ? (o.st.state === "unavailable" ? "Indisponible" : "Inconnu")
      : `${c.door && door && door !== "unavailable" && door !== "unknown" ? (doorOpen ? "Porte ouverte" : "Porte fermée") + " · " : ""}consigne ${this._fmt(parseFloat(o.st.state), o.unit)}`);
    e.state.hidden = c.show_state === false;
    e.temp.innerHTML = ok ? `${this._fmt(raw).replace(/ $/, "")}<small>${o.unit}</small>` : "—";
    e.temp.style.opacity = ok ? "1" : ".5";
    e.lo.textContent = this._fmt(o.min, o.unit); e.hi.textContent = this._fmt(o.max, o.unit);
    // rail
    const W = e.box.clientWidth;
    if (!W) { requestAnimationFrame(() => this._built && this._update()); return; }
    const K = GAUGE_K, frac = ok ? Math.min(1, Math.max(0, (raw - o.min) / (o.max - o.min || 1))) : 0;
    const cx = K / 2 + frac * (W - K), fw = ok ? Math.max(0, cx - 5) : 0;
    e.fill.style.width = fw + "px";
    e.knob.style.transform = `translateX(${cx - K / 2}px)`;
    e.knob.style.opacity = ok ? "1" : ".5";
    const g = nmGrad(c.gradient, !!this._hass?.themes?.darkMode, true, true);
    e.gl.style.width = (W - 10) + "px";
    e.gl.style.background = `linear-gradient(to right, ${g.join(", ")})`;
    e.val.textContent = ok ? this._fmt(raw, o.unit) : "";
    e.val.style.opacity = fw > 78 ? "1" : "0";
    e.box.classList.toggle("set", o.settable);
    const n = Math.round((o.max - o.min) / o.step);
    if (c.show_ticks && n > 1 && n <= 40) {
      if (e.ticks.childElementCount !== n - 1) {
        e.ticks.innerHTML = "";
        for (let k = 1; k < n; k++) { const t = document.createElement("div"); t.className = "tick"; e.ticks.appendChild(t); }
      }
      [...e.ticks.children].forEach((t, k) => { t.style.left = (K / 2 + ((k + 1) / n) * (W - K)) + "px"; });
    } else e.ticks.innerHTML = "";
    // interrupteurs
    this._rowEls.forEach((el) => {
      const r = this._rows().find((x) => x.key === el.dataset.k), s = this._st(r.ent), un = !s || s.state === "unavailable" || s.state === "unknown", on = s?.state === "on";
      el.classList.toggle("un", un || !!c.readonly);
      el.querySelector(".tg").classList.toggle("on", on);
      el.querySelector(".ico").classList.toggle("on", on);
      el.querySelector(".state").textContent = !s ? "Entité introuvable" : un ? "Indisponible" : (on ? r.on : r.off);
    });
  }

  _bind() {
    const box = this._e.box, K = GAUGE_K;
    const val = (ev) => {
      const o = this._opts(), r = box.getBoundingClientRect();
      const f = Math.min(1, Math.max(0, (ev.clientX - r.left - K / 2) / (r.width - K)));
      const v = Math.min(o.max, Math.max(o.min, Math.round((o.min + f * (o.max - o.min)) / o.step) * o.step));
      return Math.round(v * 1000) / 1000;
    };
    box.addEventListener("pointerdown", (ev) => {
      if (!this._opts().settable) return;
      box.setPointerCapture(ev.pointerId); this._drag = true; box.classList.add("drag");
      this._pending = val(ev); this._update();
    });
    box.addEventListener("pointermove", (ev) => { if (!this._drag) return; this._pending = val(ev); this._update(); });
    const end = (ev) => {
      if (!this._drag) return;
      this._drag = false; box.classList.remove("drag");
      try { box.releasePointerCapture(ev.pointerId); } catch (_) {}
      const o = this._opts(), v = this._pending;
      if (v != null) this._hass?.callService(o.dom, "set_value", { entity_id: this._config.entity, value: v });
      setTimeout(() => { this._pending = null; this._update(); }, 1500);
    };
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);
  }
}
customElements.define("neumorphic-freezer-card", NeumorphicFreezerCard);
window.customCards.push({
  type: "neumorphic-freezer-card",
  name: "Congélateur neumorphique",
  description: "Congélateur : consigne de température sur un rail en dégradé, super congélation, mode éco et éclairage intérieur en option.",
  preview: false,
});

// ─────────────────────────────────────────────────────────────────────────────
// Lave-linge : état, avancement, heure de fin, lancement maintenant ou à l'heure, arrêt
// ─────────────────────────────────────────────────────────────────────────────
const WM_STATES = { power_off: "Éteint", initial: "Prêt", running: "Lavage en cours", detecting: "Détection de la charge", prewash: "Prélavage", rinsing: "Rinçage", spinning: "Essorage", drying: "Séchage", pause: "En pause", reserved: "Départ différé programmé", end: "Terminé", error: "Erreur", cool_down: "Refroidissement", refreshing: "Rafraîchissement", steam_softening: "Adoucissement vapeur", rinse_hold: "Arrêt cuve pleine", sleep: "Veille", unavailable: "Indisponible", unknown: "Inconnu" };
const WM_RUN = ["running", "detecting", "prewash", "rinsing", "spinning", "drying", "steam_softening", "rinse_hold", "cool_down", "refreshing", "pause", "reserved"];

class NeumorphicWasherCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => k.startsWith("sensor.") && /lave_linge|washer|washing/i.test(k) && /status|state/i.test(k));
    return { type: "custom:neumorphic-washer-card", name: "Lave-linge", status: e || "sensor.lave_linge_current_status" };
  }

  setConfig(config) {
    if (!config || !config.status) throw new Error("L'option « status » est obligatoire (le capteur d'état de la machine).");
    this._config = { confirm: true, ...config };
    this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }

  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 5; }
  disconnectedCallback() { this._ro?.disconnect(); }

  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card { padding: 16px 18px 18px; background: ${NM.bg}; box-shadow: ${NM.raised}; border-radius: ${NM.radius};
          --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
          --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent);
          --acc: ${c.color || "#b79af7"}; --acct: ${c.color || "#7c3aed"}; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
        ha-card.dark { --kn-sh: ${NM.btn}; --acc: ${c.color || "#5dffb8"}; --acct: ${c.color || "#5dffb8"}; --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent); }
        ha-card.off { opacity: .4; filter: grayscale(1); pointer-events: none; }
        [hidden] { display: none !important; }
        .head { display: flex; align-items: center; gap: 14px; }
        .ico { --mdc-icon-size: 30px; width: 30px; height: 30px; flex: none; color: var(--secondary-text-color); display: inline-flex; }
        .ico.on { color: var(--acct); }
        .txt { flex: 1 1 auto; min-width: 0; line-height: 1.25; }
        .name { font-size: 16px; font-weight: 600; }
        .state { font-size: 13px; opacity: .8; }
        .badge { font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 999px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; color: #e0a030; white-space: nowrap; }
        .sec { font-size: 12px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; margin: 18px 4px 8px; opacity: .85; }
        .box { position: relative; height: ${GAUGE_R + 10}px; user-select: none; -webkit-user-select: none; }
        .rail { position: absolute; left: 0; right: 0; top: 5px; height: ${GAUGE_R}px; border-radius: ${GAUGE_R / 2}px; background: ${NM.bg}; box-shadow: ${NM.inset}; overflow: hidden; }
        .fill { position: absolute; left: 5px; top: 5px; bottom: 5px; width: 0; border-radius: ${GAUGE_R / 2 - 5}px; overflow: hidden; transition: width .35s ease; box-shadow: inset 1px 1px 1.5px color-mix(in srgb, var(--c-light) 55%, transparent), inset -1px -1px 2px var(--c-s2); }
        .gl { position: absolute; left: 0; top: 0; bottom: 0; }
        .val { position: absolute; left: ${GAUGE_R / 2 + 2}px; top: 5px; height: ${GAUGE_R}px; display: flex; align-items: center; box-sizing: border-box; padding-top: 0; font-size: 14px; font-weight: 700; color: var(--nm-gauge-ink, var(--nm-gi, #ffffff)); text-shadow: var(--nm-gi-sh, 0 1px 0 rgba(0,0,0,.22)); pointer-events: none; white-space: nowrap; }
        .knob { display: none; position: absolute; top: 3px; left: 0; width: 46px; height: 46px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: transform .35s ease; pointer-events: none; }
        .line { display: flex; align-items: center; justify-content: space-between; margin: 0 4px; font-size: 14px; font-weight: 600; }
        .chip { position: relative; padding: 8px 18px; border-radius: 999px; background: ${NM.btnBg}; box-shadow: ${NM.btn}; font-size: 15px; font-weight: 700; color: var(--acct); }
        .chip input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
        .chip.lock { opacity: .45; pointer-events: none; }
        .actions { display: flex; gap: 12px; margin-top: 18px; }
        .actions + .actions { margin-top: 12px; }
        .go { flex: 1; height: 52px; border: 0; border-radius: 26px; background: ${NM.btnBg}; box-shadow: ${NM.btn}; display: flex; align-items: center; justify-content: center; gap: 8px;
          font: inherit; font-size: 15px; font-weight: 700; color: var(--acct); text-shadow: inherit; cursor: pointer; --mdc-icon-size: 20px; -webkit-tap-highlight-color: transparent; }
        .go.sm { flex: 0 0 52px; width: 52px; padding: 0; color: var(--secondary-text-color); }
        .go.neutral { color: var(--secondary-text-color); }
        .go:disabled { opacity: .4; cursor: default; } .go.wait { animation: gowait .8s ease-in-out infinite alternate; } @keyframes gowait { from { color: color-mix(in srgb, var(--acct) 25%, transparent); } to { color: var(--acct); } }
        .go:not(:disabled):active { box-shadow: ${NM.insetSm}; }
      </style>
      <ha-card>
        <div class="head">
          ${c.show_icon === false ? "" : `<ha-icon class="ico" icon="${c.icon || "mdi:washing-machine"}"></ha-icon>`}
          <div class="txt"><div class="name"></div><div class="state"></div></div>
          <span class="badge" hidden>Télécommande désactivée</span>
        </div>
        <div class="avance" hidden><div class="sec">Avancement</div>
          <div class="box"><div class="rail"><div class="fill"><div class="gl"></div></div></div><div class="val"></div><div class="knob"></div></div></div>
        <div class="fin" hidden><div class="sec">Fin du lavage</div>
          <div class="line"><span>Heure de fin</span><label class="chip"><span class="hm">—</span><input type="time"></label></div></div>
        <div class="actions"><button class="go now"><ha-icon icon="mdi:play"></ha-icon>Maintenant</button><button class="go at"><ha-icon icon="mdi:clock-end"></ha-icon>Fin à l'heure</button></div>
        <div class="actions"><button class="go sm pow" aria-label="Éteindre"><ha-icon icon="mdi:power"></ha-icon></button><button class="go neutral stop"><ha-icon icon="mdi:stop"></ha-icon>Arrêter</button></div>
      </ha-card>`;
    const q = (x) => this.shadowRoot.querySelector(x);
    this._e = { card: q("ha-card"), ico: q(".head .ico"), name: q(".name"), state: q(".state"), badge: q(".badge"), avance: q(".avance"), box: q(".box"), fill: q(".fill"), gl: q(".gl"), val: q(".val"), knob: q(".knob"),
      fin: q(".fin"), chip: q(".chip"), hm: q(".hm"), time: q(".chip input"), now: q(".now"), at: q(".at"), pow: q(".pow"), stop: q(".stop"), actions: [...this.shadowRoot.querySelectorAll(".actions")] };
    const e = this._e;
    const ask = (txt) => !c.confirm || window.confirm(txt);
    e.now.addEventListener("click", () => ask("Démarrer le lave-linge maintenant ?") && this._script({ a_l_heure: false }));
    e.at.addEventListener("click", () => ask("Programmer le lavage pour finir à l'heure indiquée ?") && this._script({ a_l_heure: true }));
    e.pow.addEventListener("click", () => ask("Éteindre le lave-linge ?") && c.power && this._call("switch", "turn_off", c.power));
    e.stop.addEventListener("click", () => ask("Arrêter le lavage en cours ?") && c.operation && this._call("select", "select_option", c.operation, { option: "stop" }));
    e.time.addEventListener("change", () => { if (c.end_time && e.time.value) this._call("input_datetime", "set_datetime", c.end_time, { time: e.time.value.slice(0, 5) + ":00" }); });
    this._built = true;
    if (typeof ResizeObserver !== "undefined") { this._ro = new ResizeObserver(() => { if (this._hass) this._update(); }); this._ro.observe(e.card); }
    if (this._hass) this._update();
  }

  _st(id) { return id ? this._hass?.states?.[id] : undefined; }
  _val(id) { const s = this._st(id); return s && s.state !== "unavailable" && s.state !== "unknown" ? s.state : undefined; }
  _call(domain, service, entity, data) { if (this._hass && entity) this._hass.callService(domain, service, { entity_id: entity, ...(data || {}) }); }
  _script(data) {
    const id = this._config.start_script; if (!id || !this._hass) return;
    this._starting = Date.now(); setTimeout(() => this._update(), 90000);
    this._hass.callService("script", id.split(".")[1], data);
  }
  // durée en minutes : nombre (unité s / min / h), « H:MM(:SS) » ou horodatage futur
  _minutes(id) {
    const s = this._st(id), v = this._val(id); if (v === undefined) return undefined;
    const u = String(s.attributes?.unit_of_measurement || "").toLowerCase();
    if (/^-?\d+([.,]\d+)?$/.test(v)) { const n = parseFloat(v.replace(",", ".")); return u === "s" ? n / 60 : u === "h" ? n * 60 : n; }
    const m = v.match(/^(\d+):(\d{2})(?::(\d{2}))?$/); if (m) return Number(m[1]) * 60 + Number(m[2]) + (Number(m[3] || 0) / 60);
    const t = Date.parse(v); if (!isNaN(t)) return Math.max(0, (t - Date.now()) / 60000);
    return undefined;
  }

  _update() {
    if (!this._built) return;
    const c = this._config, e = this._e;
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode);
    e.card.classList.toggle("off", !!c.inactive);
    e.name.textContent = c.name ?? "Lave-linge";
    const stSt = this._st(c.status), raw = stSt?.state, run = WM_RUN.includes(raw);
    const remote = c.remote_start ? this._st(c.remote_start)?.state : undefined;
    e.ico.classList.toggle("on", run);
    e.badge.hidden = remote !== "off";
    const rem = this._minutes(c.remaining_time), tot = this._minutes(c.total_time);
    e.state.textContent = !stSt ? "Entité introuvable" : (WM_STATES[raw] ?? raw) + (run && rem !== undefined && raw !== "reserved" ? " · reste " + dwDuration(rem) : "");
    // avancement
    const showProg = run && raw !== "reserved" && rem !== undefined && tot !== undefined && tot > 0;
    e.avance.hidden = !showProg;
    if (showProg) {
      const W = e.box.clientWidth;
      if (!W) { requestAnimationFrame(() => this._built && this._update()); return; }
      const f = Math.min(1, Math.max(0, 1 - rem / tot)), K = GAUGE_K, cx = K / 2 + f * (W - K), fw = Math.max(0, cx - 5);
      const g = nmGrad(c.gradient, !!this._hass?.themes?.darkMode, true, true);
      e.fill.style.width = fw + "px"; e.knob.style.transform = `translateX(${cx - K / 2}px)`;
      e.gl.style.width = (W - 10) + "px"; e.gl.style.background = `linear-gradient(to right, ${g.join(", ")})`;
      e.val.textContent = Math.round(f * 100) + " %"; e.val.style.opacity = fw > 70 ? "1" : "0";
    }
    // heure de fin
    const et = c.end_time ? this._st(c.end_time) : undefined;
    e.fin.hidden = !c.end_time;
    if (et) { const t = this._val(c.end_time); e.hm.textContent = t ? t.slice(0, 5) : "—"; if (t && e.time.value !== t.slice(0, 5)) e.time.value = t.slice(0, 5); }
    e.chip.classList.toggle("lock", run || !et || et.state === "unavailable");
    // boutons
    const ok = !!stSt && raw !== "unavailable" && raw !== "unknown";
    e.now.disabled = e.at.disabled = !ok || run || !c.start_script;
    if (run) this._starting = 0;
    const wt = !run && Date.now() - (this._starting || 0) < 90000; e.now.classList.toggle("wait", wt); e.at.classList.toggle("wait", wt);
    e.at.hidden = !c.end_time;
    e.pow.disabled = !ok || run || raw === "power_off" || !c.power;
    e.pow.hidden = !c.power;
    e.stop.disabled = !ok || !run || !c.operation;
    e.stop.hidden = !c.operation;
    e.actions[1].hidden = !c.power && !c.operation;
  }
}
customElements.define("neumorphic-washer-card", NeumorphicWasherCard);
window.customCards.push({
  type: "neumorphic-washer-card",
  name: "Lave-linge neumorphique",
  description: "Lave-linge : état, avancement en dégradé, heure de fin, lancement maintenant ou à l'heure, arrêt et extinction avec confirmation.",
  preview: false,
});

// ─────────────────────────────────────────────────────────────────────────────
// Entretien : échéance d'une tâche (rail d'avancement, bouton « Fait ») ou niveaux d'encre d'une imprimante
// ─────────────────────────────────────────────────────────────────────────────
class NeumorphicMaintenanceCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => k.startsWith("sensor.") && /entretien/i.test(k));
    return { type: "custom:neumorphic-maintenance-card", name: "Entretien", entity: e || "sensor.entretien_exemple", every: "tous les 2 mois", period_days: 61 };
  }

  setConfig(config) {
    if (!config || (!config.entity && !config.inks)) throw new Error("L'option « entity » est obligatoire (ou « inks » pour une imprimante).");
    this._config = { soon_days: 7, low: 10, confirm: true, ...config };
    this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }

  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 3; }

  _render() {
    const c = this._config, ink = Array.isArray(c.inks);
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; height: 100%; }
        ha-card { height: 100%; box-sizing: border-box; display: flex; flex-direction: column; padding: 16px 18px; background: ${NM.bg}; box-shadow: ${NM.raised}; border-radius: ${NM.radius};
          --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
          --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent);
          --st: ${c.color || "#7c3aed"}; color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
        ha-card.dark { --kn-sh: ${NM.btn}; --st: ${c.color || "#5dffb8"}; --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent); }
        ha-card.soon { --st: #e0a030; } ha-card.late { --st: #e0603a; }
        ha-card.off { opacity: .4; filter: grayscale(1); pointer-events: none; }
        [hidden] { display: none !important; }
        .top { display: flex; align-items: center; gap: 10px; }
        .ic { width: 38px; height: 38px; border-radius: 50%; background: ${NM.bg}; box-shadow: ${NM.insetSm}; display: flex; align-items: center; justify-content: center; flex: none; color: var(--st); --mdc-icon-size: 20px; }
        .nm { font-size: 14px; font-weight: 700; line-height: 1.2; }
        .big { font-size: 21px; font-weight: 800; margin: 14px 2px 2px; color: var(--st); line-height: 1.15; }
        .big.sm { font-size: 17px; }
        .sub { font-size: 12px; opacity: .85; margin: 0 2px; }
        .mr { height: 14px; border-radius: 999px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; padding: 3px; margin: 12px 2px 0; }
        .mr i { display: block; height: 100%; border-radius: 999px; background: var(--st); transition: width .35s ease; }
        .fait { margin-top: auto; padding-top: 14px; }
        .btn { width: 100%; height: 40px; border: 0; border-radius: 20px; background: ${NM.btnBg}; box-shadow: ${NM.btn}; display: flex; align-items: center; justify-content: center; gap: 8px;
          font: inherit; font-size: 14px; font-weight: 700; color: var(--st); text-shadow: inherit; cursor: pointer; --mdc-icon-size: 18px; -webkit-tap-highlight-color: transparent; }
        .btn:disabled { opacity: .4; cursor: default; }
        .btn:not(:disabled):active { box-shadow: ${NM.insetSm}; }
        .inks { margin: 12px 2px 0; display: grid; gap: 7px; }
        .inks > div { display: grid; grid-template-columns: 54px 1fr 36px; align-items: center; font-size: 12px; gap: 8px; }
        .inks .r { height: 12px; border-radius: 999px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; padding: 2px; }
        .inks .r i { display: block; height: 100%; border-radius: 999px; transition: width .35s ease; }
        .inks .v { text-align: right; }
        .pap { margin-top: auto; padding-top: 10px; }
      </style>
      <ha-card>
        <div class="top"><span class="ic"><ha-icon icon="${c.icon || (ink ? "mdi:printer" : "mdi:wrench-clock")}"></ha-icon></span><span class="nm"></span></div>
        <div class="big"></div><div class="sub"></div>
        ${ink ? `<div class="inks"></div><div class="sub pap"></div>` : `<div class="mr" hidden><i></i></div><div class="fait"><button class="btn"><ha-icon icon="mdi:check"></ha-icon>Fait</button></div>`}
      </ha-card>`;
    const q = (x) => this.shadowRoot.querySelector(x);
    this._e = { card: q("ha-card"), nm: q(".nm"), big: q(".big"), sub: q(".sub"), mr: q(".mr"), bar: q(".mr i"), btn: q(".btn"), inks: q(".inks"), pap: q(".pap") };
    if (this._e.btn) {
      const b = this._e.btn; let t = null, held = false;
      b.addEventListener("pointerdown", () => { held = false; t = setTimeout(() => { held = true; if (c.done) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: c.done } })); }, 700); });
      const up = () => clearTimeout(t);
      b.addEventListener("pointerup", up); b.addEventListener("pointerleave", up); b.addEventListener("pointercancel", up);
      b.addEventListener("click", () => {
        if (held) { held = false; return; }
        if (!c.done_script || !c.done || !this._hass) return;
        if (c.confirm && !window.confirm(c.confirm_text || `« ${c.name || "Entretien"} » : entretien fait aujourd’hui ?`)) return;
        this._hass.callService("script", c.done_script.split(".")[1], { date_entretien: c.done });
      });
    }
    this._built = true;
    if (this._hass) this._update();
  }

  _st(id) { return id ? this._hass?.states?.[id] : undefined; }
  _num(id) { const s = this._st(id); if (!s || s.state === "unavailable" || s.state === "unknown") return undefined; const n = parseFloat(String(s.state).replace(",", ".")); return isNaN(n) ? undefined : n; }

  _update() {
    if (!this._built) return;
    const c = this._config, e = this._e;
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode);
    e.card.classList.toggle("off", !!c.inactive);
    e.nm.textContent = c.name ?? this._st(c.entity)?.attributes?.friendly_name ?? "Entretien";
    if (Array.isArray(c.inks)) return this._updateInks();
    const s = this._st(c.entity), a = s?.attributes || {};
    let j = this._num(c.entity), txt, level;
    if (j === undefined && s) {
      const t = String(a.texte ?? "").toLowerCase(), m = t.match(/\d+/);
      j = /demain/.test(t) ? 1 : /aujourd/.test(t) ? 0 : m ? (/retard/.test(t) ? -Number(m[0]) : Number(m[0])) : undefined;
      txt = a.texte ?? (s.state === "unavailable" ? "Indisponible" : "–");
      level = { rouge: "late", orange: "soon", vert: "ok" }[String(s.state).toLowerCase()];
    } else if (j !== undefined) {
      txt = j > 1 ? `dans ${j} jours` : j === 1 ? "demain" : j === 0 ? "à faire aujourd’hui" : j === -1 ? "en retard d’un jour" : `en retard de ${-j} jours`;
    } else txt = !s ? "Entité introuvable" : "–";
    if (!level) level = j === undefined ? "ok" : j < 0 ? "late" : j <= Number(c.soon_days) ? "soon" : "ok";
    e.card.classList.toggle("soon", level === "soon"); e.card.classList.toggle("late", level === "late");
    e.big.textContent = txt;
    e.sub.textContent = [c.every, a.echeance ? "échéance " + a.echeance : ""].filter(Boolean).join(" · ");
    const P = Number(c.period_days);
    e.mr.hidden = !(P > 0 && j !== undefined);
    if (!e.mr.hidden) e.bar.style.width = Math.max(8, Math.min(100, ((P - j) / P) * 100)) + "%";
    const d = this._st(c.done);
    e.btn.disabled = !c.done_script || !d || d.state === "unavailable";
  }

  _updateInks() {
    const c = this._config, e = this._e, low = Number(c.low);
    const rows = c.inks.map((k) => ({ ...k, v: this._num(k.entity) }));
    const bad = rows.filter((k) => k.v !== undefined && k.v <= low).map((k) => k.name);
    const stS = this._st(c.status), reason = String(stS?.attributes?.state_reason ?? "");
    const vide = /media-empty|media-needed/.test(reason), peu = /media-low/.test(reason), bourr = /media-jam/.test(reason);
    const level = bad.length || vide || bourr ? "late" : peu ? "soon" : "ok";
    e.card.classList.toggle("soon", level === "soon"); e.card.classList.toggle("late", level === "late");
    e.big.textContent = bad.length ? "À remplacer : " + bad.join(", ") : "Niveaux d’encre corrects";
    e.big.classList.add("sm"); e.sub.hidden = true;
    const html = rows.map((k) => `<div><span>${k.name}</span><span class="r"><i style="width:${k.v === undefined ? 0 : Math.max(0, Math.min(100, k.v))}%;background:${k.color || "var(--st)"}"></i></span><span class="v">${k.v === undefined ? "–" : Math.round(k.v) + " %"}</span></div>`).join("");
    if (e.inks.innerHTML !== html) e.inks.innerHTML = html;
    e.pap.textContent = "Papier : " + (bourr ? "bourrage" : vide ? "bac vide" : peu ? "presque vide" : "aucune alerte");
  }
}
customElements.define("neumorphic-maintenance-card", NeumorphicMaintenanceCard);
window.customCards.push({
  type: "neumorphic-maintenance-card",
  name: "Entretien neumorphique",
  description: "Tâche d'entretien : échéance, rail d'avancement, bouton « Fait » avec confirmation ; ou niveaux d'encre d'une imprimante.",
  preview: false,
});

// ─────────────────────────────────────────────────────────────────────────────
// Borne de recharge (Easee) et véhicule (charge cible, heure cible, Octopus)
// ─────────────────────────────────────────────────────────────────────────────
const EV_BASE_CSS = `
  :host { display: block; }
  ha-card { padding: 16px 18px 18px; background: ${NM.bg}; box-shadow: ${NM.raised}; border-radius: ${NM.radius};
    --c-light: var(--nm-shadow-light, #ffffff); --c-ink: var(--nm-shadow-dark, #0d2750);
    --c-s1: color-mix(in srgb, var(--c-ink) 38%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 20%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 12%, transparent);
    --acc: var(--ev-color, #b79af7); --acct: var(--ev-color, #7c3aed); color: var(--secondary-text-color); text-shadow: ${NM.engrave}; }
  ha-card.dark { --kn-sh: ${NM.btn}; --acc: var(--ev-color, #5dffb8); --acct: var(--ev-color, #5dffb8); --c-s1: color-mix(in srgb, var(--c-ink) 90%, transparent); --c-s2: color-mix(in srgb, var(--c-ink) 65%, transparent); --c-s3: color-mix(in srgb, var(--c-ink) 45%, transparent); }
  ha-card.off { opacity: .4; filter: grayscale(1); pointer-events: none; }
  [hidden] { display: none !important; }
  .head { display: flex; align-items: center; gap: 14px; }
  .ico { --mdc-icon-size: 30px; width: 30px; height: 30px; flex: none; color: var(--secondary-text-color); display: inline-flex; }
  .ico.on { color: var(--acct); }
  .txt { flex: 1 1 auto; min-width: 0; line-height: 1.25; }
  .name { font-size: 16px; font-weight: 600; }
  .state { font-size: 13px; opacity: .8; }
  .badge { font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 999px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; color: #e0a030; white-space: nowrap; }
  .badge.ok { color: var(--acct); } .badge.bad { color: #e0603a; }
  .sec { font-size: 12px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; margin: 18px 4px 8px; opacity: .85; }
  .box { position: relative; height: ${GAUGE_R + 10}px; touch-action: none; user-select: none; -webkit-user-select: none; }
  .rail { position: absolute; left: 0; right: 0; top: 5px; height: ${GAUGE_R}px; border-radius: ${GAUGE_R / 2}px; background: ${NM.bg}; box-shadow: ${NM.inset}; overflow: hidden; }
  .ticks { position: absolute; inset: 0; }
  .tick { position: absolute; top: 50%; width: 2px; height: 14px; margin: -7px 0 0 -1px; border-radius: 1px; background: color-mix(in srgb, var(--secondary-text-color) 45%, transparent); }
  .fill { position: absolute; left: 5px; top: 5px; bottom: 5px; width: 0; border-radius: ${GAUGE_R / 2 - 5}px; overflow: hidden; transition: width .35s ease; box-shadow: inset 1px 1px 1.5px color-mix(in srgb, var(--c-light) 55%, transparent), inset -1px -1px 2px var(--c-s2); }
  .gl { position: absolute; left: 0; top: 0; bottom: 0; }
  .val { position: absolute; left: ${GAUGE_R / 2 + 2}px; top: 5px; height: ${GAUGE_R}px; display: flex; align-items: center; box-sizing: border-box; padding-top: 0; font-size: 14px; font-weight: 700; color: var(--nm-gauge-ink, var(--nm-gi, #ffffff)); text-shadow: var(--nm-gi-sh, 0 1px 0 rgba(0,0,0,.22)); pointer-events: none; white-space: nowrap; }
  .knob { display: none; position: absolute; top: 3px; left: 0; width: 46px; height: 46px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: transform .35s ease; pointer-events: none; }
  .box.set { cursor: pointer; } .box.drag .fill, .box.drag .knob { transition: none; }
  .ends { display: flex; justify-content: space-between; margin: 0 10px; font-size: 12px; opacity: .75; }
  .sep { height: 1px; background: color-mix(in srgb, var(--secondary-text-color) 14%, transparent); margin: 14px 0 0; }
  .row { display: flex; align-items: center; gap: 14px; margin-top: 14px; }
  .row .ico { --mdc-icon-size: 24px; width: 24px; height: 24px; }
  .row .name { font-size: 14px; } .row .state { font-size: 12px; }
  .row.un { opacity: .45; pointer-events: none; }
  .tg { width: 48px; height: 26px; border: 0; padding: 0; border-radius: 13px; background: ${NM.bg}; box-shadow: ${NM.inset}; position: relative; cursor: pointer; flex: none; }
  .tg i { position: absolute; left: 3px; top: 3px; bottom: 3px; right: 3px; border-radius: 10px; background: var(--acc); display: none; }
  .tg.on i { display: block; }
  .tg b { position: absolute; top: 1px; left: 1px; width: 24px; height: 24px; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.knob}; transition: left .25s; }
  .tg.on b { left: 23px; }
  .go { width: 100%; height: 52px; margin-top: 18px; border: 0; border-radius: 26px; background: ${NM.btnBg}; box-shadow: ${NM.btn}; display: flex; align-items: center; justify-content: center; gap: 8px;
    font: inherit; font-size: 15px; font-weight: 700; color: var(--acct); text-shadow: inherit; cursor: pointer; --mdc-icon-size: 20px; -webkit-tap-highlight-color: transparent; }
  .go:disabled { opacity: .4; cursor: default; } .go.wait { animation: gowait .8s ease-in-out infinite alternate; } @keyframes gowait { from { color: color-mix(in srgb, var(--acct) 25%, transparent); } to { color: var(--acct); } } .go:not(:disabled):active { box-shadow: ${NM.insetSm}; }
`;

// pose le remplissage et la poignée d'un rail (frac de 0 à 1) dans l'élément racine « el »
function evRail(el, frac, grad, label, ok) {
  const box = el.querySelector(".box"), W = box.clientWidth; if (!W) return false;
  const K = GAUGE_K, f = ok ? Math.min(1, Math.max(0, frac)) : 0, cx = K / 2 + f * (W - K), fw = ok ? Math.max(0, cx - 5) : 0;
  el.querySelector(".fill").style.width = fw + "px";
  el.querySelector(".knob").style.transform = `translateX(${cx - K / 2}px)`;
  const gl = el.querySelector(".gl"); gl.style.width = (W - 10) + "px"; gl.style.background = `linear-gradient(to right, ${grad.join(", ")})`;
  const v = el.querySelector(".val"); v.textContent = ok ? label : ""; v.style.opacity = fw > 70 ? "1" : "0";
  return true;
}
function evTicks(el, n) {
  const box = el.querySelector(".box"), W = box.clientWidth, K = GAUGE_K, t = el.querySelector(".ticks");
  if (t.childElementCount !== n - 1) { t.innerHTML = ""; for (let k = 1; k < n; k++) { const d = document.createElement("div"); d.className = "tick"; t.appendChild(d); } }
  [...t.children].forEach((d, k) => { d.style.left = (K / 2 + ((k + 1) / n) * (W - K)) + "px"; });
}
function evCall(self, domain, service, entity, data) { if (self._hass && entity) self._hass.callService(domain, service, { entity_id: entity, ...(data || {}) }); }
function evToggleRows(self, defs) {
  return defs.map((d) => `<div class="row" data-k="${d.key}"><ha-icon class="ico" icon="${d.icon}"></ha-icon><div class="txt"><div class="name">${d.name}</div><div class="state"></div></div><button class="tg" aria-label="${d.name}"><i></i><b></b></button></div>`).join("");
}
function evToggleUpdate(self, root, defs) {
  defs.forEach((d) => {
    const el = root.querySelector(`.row[data-k="${d.key}"]`), s = self._hass?.states?.[self._config[d.key]];
    const un = !s || s.state === "unavailable" || s.state === "unknown", on = s?.state === "on";
    el.classList.toggle("un", un || !!self._config.readonly);
    el.querySelector(".tg").classList.toggle("on", on); el.querySelector(".ico").classList.toggle("on", on);
    el.querySelector(".state").textContent = !s ? "Entité introuvable" : un ? "Indisponible" : (on ? d.on : d.off);
  });
}
function evToggleBind(self, root, defs) {
  defs.forEach((d) => root.querySelector(`.row[data-k="${d.key}"] .tg`).addEventListener("click", () => {
    const id = self._config[d.key], dom = id.split(".")[0];
    evCall(self, ["switch", "input_boolean", "light", "fan"].includes(dom) ? dom : "homeassistant", "toggle", id);
  }));
}

const CH_STATES = { disconnected: "Voiture déconnectée", awaiting_start: "En attente", awaiting_authorization: "Autorisation requise", charging: "En charge", completed: "Charge terminée", error: "Erreur", ready_to_charge: "Prête à charger", unavailable: "Indisponible", unknown: "Inconnu" };

function chargerSvg(on) {
  const leds = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => `<circle cx="111.5" cy="${78 + k * 11}" r="2.1" fill="${on ? "#5dffb8" : "#8a8b90"}" opacity="${on ? 1 : .55}"/>`).join("");
  return `<svg viewBox="0 0 223 302" width="96" class="wb"><defs><linearGradient id="wg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#55565a"/><stop offset="1" stop-color="#2c2d30"/></linearGradient><linearGradient id="wg2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#47484c"/><stop offset=".5" stop-color="#5d5e63"/><stop offset="1" stop-color="#47484c"/></linearGradient></defs><path d="M30 4h163c15 0 26 11 26 26v168c0 20-8 36-22 50l-38 38c-8 8-18 12-30 12h-45c-12 0-22-4-30-12L26 248C12 234 4 218 4 198V30C4 15 15 4 30 4z" fill="url(#wg1)"/><path d="M72 4h79l36 190c2 12-2 22-10 32l-30 34h-71l-30-34c-8-10-12-20-10-32z" fill="url(#wg2)" opacity=".85"/>${leds}<circle cx="111.5" cy="272" r="26" fill="#141416"/><circle cx="111.5" cy="272" r="26" fill="none" stroke="#3a3b3f" stroke-width="2"/></svg>`;
}

class NeumorphicChargerCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => k.startsWith("sensor.") && /easee|charger|borne/i.test(k) && /statut|status/i.test(k));
    return { type: "custom:neumorphic-charger-card", name: "Borne", status: e || "sensor.easee_statut" };
  }
  setConfig(config) {
    if (!config || !config.status) throw new Error("L'option « status » est obligatoire (le capteur d'état de la borne).");
    this._config = { confirm: true, show_image: true, ...config };
    this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 6; }
  disconnectedCallback() { this._ro?.disconnect(); }

  _defs() {
    const c = this._config, d = [];
    if (c.enabled) d.push({ key: "enabled", icon: "mdi:flash", name: "Borne activée", on: "Activée", off: "Désactivée" });
    if (c.cable_lock) d.push({ key: "cable_lock", icon: "mdi:lock", name: "Câble verrouillé en permanence", on: "Activé", off: "Désactivé" });
    return d;
  }
  _render() {
    const c = this._config, defs = this._defs();
    const stat = (k, l) => `<div class="stat" data-k="${k}" hidden><span>${l}</span><b></b></div>`;
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        .top { display: flex; gap: 18px; align-items: center; }
        .wb { flex: none; filter: drop-shadow(3px 5px 6px rgba(13,39,80,.28)); }
        .side { flex: 1; min-width: 0; }
        .stats { display: grid; gap: 8px; margin-top: 12px; }
        .stat { display: flex; justify-content: space-between; align-items: baseline; padding: 8px 16px; border-radius: 18px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; font-size: 12px; }
        .stat b { font-size: 18px; font-weight: 800; } .stat b small { font-size: 12px; font-weight: 600; margin-left: 2px; }
        .stat.on b { color: var(--acct); }
      </style>
      <ha-card>
        <div class="top">${c.show_image === false ? "" : `<span class="wbw"></span>`}<div class="side">
          <div class="head" style="gap:10px"><div class="txt"><div class="name"></div><div class="state"></div></div><ha-icon class="ico wifi" icon="mdi:wifi" style="--mdc-icon-size:22px;width:22px;height:22px" hidden></ha-icon></div>
          <div class="stats">${stat("energy", "Session")}${stat("power", "Puissance")}${stat("cost", "Aujourd’hui")}</div></div></div>
        <div class="cur" hidden><div class="sec">Courant</div><div class="box"><div class="rail"><div class="fill"><div class="gl"></div></div></div><div class="val"></div><div class="knob"></div></div><div class="ends"><span>0 A</span><span class="mx"></span></div></div>
        <button class="go"><ha-icon icon="mdi:play"></ha-icon><span>Démarrer la charge</span></button>
        ${defs.length ? `<div class="sep"></div>${evToggleRows(this, defs)}` : ""}
      </ha-card>`;
    const q = (x) => this.shadowRoot.querySelector(x), root = this.shadowRoot;
    this._e = { card: q("ha-card"), wbw: q(".wbw"), name: q(".name"), state: q(".state"), wifi: q(".wifi"), cur: q(".cur"), mx: q(".mx"), go: q(".go"), gol: q(".go span"), goi: q(".go ha-icon") };
    q(".go").addEventListener("click", () => {
      const run = this._st(c.status)?.state === "charging", cmd = run ? "stop" : "start";
      if (c.confirm && !window.confirm(run ? "Arrêter la charge sur la borne ?" : "Autoriser et démarrer la charge sur la borne ?")) return;
      if (!run) { this._starting = Date.now(); setTimeout(() => this._update(), 90000); }
      if (c.device_id) this._hass?.callService("easee", "action_command", { device_id: c.device_id, action_command: cmd });
    });
    evToggleBind(this, root, defs);
    this._built = true;
    if (typeof ResizeObserver !== "undefined") { this._ro = new ResizeObserver(() => { if (this._hass) this._update(); }); this._ro.observe(this._e.card); }
    if (this._hass) this._update();
  }
  _st(id) { return id ? this._hass?.states?.[id] : undefined; }
  _n(id) { const s = this._st(id); if (!s || ["unavailable", "unknown"].includes(s.state)) return undefined; const n = parseFloat(s.state); return isNaN(n) ? undefined : n; }
  _fmt(v, d) { return v.toFixed(d).replace(".", ","); }

  _update() {
    if (!this._built) return;
    const c = this._config, e = this._e, root = this.shadowRoot;
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode);
    e.card.classList.toggle("off", !!c.inactive);
    const st = this._st(c.status), raw = st?.state, on = raw === "charging";
    if (on) this._starting = 0;
    e.go.classList.toggle("wait", !on && Date.now() - (this._starting || 0) < 90000);
    e.name.textContent = c.name ?? "Borne de recharge";
    e.state.textContent = !st ? "Entité introuvable" : (CH_STATES[raw] ?? raw);
    if (e.wbw) { const key = on ? "1" : "0"; if (e.wbw.dataset.k !== key) { e.wbw.dataset.k = key; e.wbw.innerHTML = chargerSvg(on); } }
    if (c.wifi) { const w = this._st(c.wifi); e.wifi.hidden = false; e.wifi.style.opacity = !w || ["unavailable", "unknown"].includes(w.state) ? ".3" : ".7"; }
    [["energy", 1, "kWh"], ["power", 1, "kW"], ["cost", 2, "€"]].forEach(([k, d, u]) => {
      const el = root.querySelector(`.stat[data-k="${k}"]`), id = c[k], v = this._n(id);
      el.hidden = !id; if (!id) return;
      el.querySelector("b").innerHTML = v === undefined ? "–" : `${this._fmt(v, d)}<small>${u}</small>`;
      el.classList.toggle("on", on && k !== "cost");
    });
    // courant
    const cur = this._n(c.current), mx = this._n(c.current_max) ?? Number(c.max_current ?? 32);
    e.cur.hidden = !(on && c.current && cur !== undefined);
    if (!e.cur.hidden) {
      e.mx.textContent = Math.round(mx) + " A";
      const g = nmGrad(c.gradient, !!this._hass?.themes?.darkMode, true, true);
      if (!evRail(e.cur, cur / mx, g, this._fmt(cur, cur % 1 ? 1 : 0) + " A", true)) requestAnimationFrame(() => this._built && this._update());
    }
    // bouton
    e.gol.textContent = on ? "Arrêter la charge" : "Démarrer la charge";
    e.goi.setAttribute("icon", on ? "mdi:stop" : "mdi:play");
    e.go.disabled = !st || ["unavailable", "unknown"].includes(raw) || !c.device_id;
    evToggleUpdate(this, root, this._defs());
  }
}
customElements.define("neumorphic-charger-card", NeumorphicChargerCard);
window.customCards.push({ type: "neumorphic-charger-card", name: "Borne de recharge neumorphique", description: "Borne Easee : état, visuel, session, puissance, coût du jour, courant en charge, démarrage et arrêt avec confirmation.", preview: false });

const EV_OCTOPUS = { SMART_CONTROL_NOT_AVAILABLE: ["Charge intelligente Octopus indisponible", "Octopus indisponible", ""], SMART_CONTROL_CAPABLE: ["Charge intelligente Octopus prête", "Octopus prêt", "ok"], SMART_CONTROL_IN_PROGRESS: ["Charge intelligente Octopus active", "Octopus actif", "ok"],
  BOOSTING: ["Charge intelligente Octopus désactivée (marche forcée)", "Marche forcée", ""], SMART_CONTROL_OFF: ["Charge intelligente Octopus désactivée", "Octopus désactivé", ""], LOST_CONNECTION: ["Connexion perdue", "Connexion perdue", "bad"] };

class NeumorphicVehicleCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => k.startsWith("number.") && /charge_cible|target/i.test(k));
    return { type: "custom:neumorphic-vehicle-card", name: "Véhicule", target: e || "number.vehicule_charge_cible" };
  }
  setConfig(config) {
    if (!config || !config.target) throw new Error("L'option « target » est obligatoire (le number de la charge cible).");
    this._config = { ...config };
    this._built = false; this._pending = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 5; }
  disconnectedCallback() { this._ro?.disconnect(); }
  _defs() {
    const c = this._config, d = [];
    if (c.fast_charge) d.push({ key: "fast_charge", icon: "mdi:flash", name: "Recharge rapide", on: "Activée", off: "Désactivée" });
    if (c.smart_control) d.push({ key: "smart_control", icon: "mdi:leaf", name: "Contrôle intelligent", on: "Activé", off: "Désactivé" });
    return d;
  }
  _render() {
    const c = this._config, defs = this._defs();
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        .line { display: flex; align-items: center; justify-content: space-between; margin: 0 4px; font-size: 14px; font-weight: 600; }
        .chip { position: relative; padding: 8px 18px; border-radius: 999px; background: ${NM.btnBg}; box-shadow: ${NM.btn}; font-size: 15px; font-weight: 700; color: var(--acct); }
        .chip select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
        .chip.lock { opacity: .45; pointer-events: none; }
      </style>
      <ha-card>
        <div class="head"><ha-icon class="ico on" icon="${c.icon || "mdi:car-electric"}"></ha-icon><div class="txt"><div class="name"></div><div class="state"></div></div><span class="badge" hidden></span></div>
        <div class="sec">Charge cible</div>
        <div class="box"><div class="rail"><div class="ticks"></div><div class="fill"><div class="gl"></div></div></div><div class="val"></div><div class="knob"></div></div>
        <div class="ends"><span class="lo"></span><span class="hi"></span></div>
        ${c.time ? `<div class="sec">Heure cible</div><div class="line"><span>Prête à</span><label class="chip"><span class="hm">–</span><select></select></label></div>` : ""}
        ${defs.length ? `<div class="sep"></div>${evToggleRows(this, defs)}` : ""}
      </ha-card>`;
    const q = (x) => this.shadowRoot.querySelector(x);
    this._e = { card: q("ha-card"), name: q(".name"), state: q(".state"), badge: q(".badge"), box: q(".box"), lo: q(".lo"), hi: q(".hi"), chip: q(".chip"), hm: q(".hm"), sel: q(".chip select") };
    if (this._e.sel) this._e.sel.addEventListener("change", () => evCall(this, "select", "select_option", c.time, { option: this._e.sel.value }));
    evToggleBind(this, this.shadowRoot, defs);
    this._bind();
    this._built = true;
    if (typeof ResizeObserver !== "undefined") { this._ro = new ResizeObserver(() => { if (this._hass) this._update(); }); this._ro.observe(this._e.card); }
    if (this._hass) this._update();
  }
  _st(id) { return id ? this._hass?.states?.[id] : undefined; }
  _o() {
    const c = this._config, st = this._st(c.target), a = st?.attributes || {}, dom = c.target.split(".")[0];
    const ok = !!st && !["unavailable", "unknown"].includes(st.state) && !isNaN(parseFloat(st.state));
    return { st, ok, min: Number(c.min ?? a.min ?? 0), max: Number(c.max ?? a.max ?? 100), step: Number(c.step ?? a.step ?? 1) || 1, unit: c.unit ?? a.unit_of_measurement ?? "%", dom,
      settable: ok && !c.readonly && (dom === "number" || dom === "input_number") };
  }
  _update() {
    if (!this._built) return;
    const c = this._config, e = this._e, o = this._o();
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode);
    e.card.classList.toggle("off", !!c.inactive);
    e.name.textContent = c.name ?? "Véhicule";
    const oc = this._st(c.octopus), ov = oc ? EV_OCTOPUS[oc.state] : undefined;
    e.state.textContent = oc ? (ov ? ov[0] : (["unavailable", "unknown"].includes(oc.state) ? "Indisponible" : oc.state)) : (c.subtitle || "");
    e.state.hidden = !e.state.textContent;
    e.badge.hidden = !(oc && ov); if (ov) { e.badge.textContent = ov[1]; e.badge.className = "badge " + ov[2]; }
    const raw = this._pending ?? (o.ok ? parseFloat(o.st.state) : NaN), ok = !isNaN(raw);
    e.lo.textContent = o.min + " " + o.unit; e.hi.textContent = o.max + " " + o.unit;
    const g = nmGrad(c.gradient, !!this._hass?.themes?.darkMode, true, true);
    if (!evRail(this.shadowRoot, (raw - o.min) / (o.max - o.min || 1), g, Math.round(raw) + " " + o.unit, ok)) { requestAnimationFrame(() => this._built && this._update()); return; }
    evTicks(this.shadowRoot, 10);
    e.box.classList.toggle("set", o.settable);
    if (c.time) {
      const t = this._st(c.time), opts = t?.attributes?.options || [], cur = t && !["unavailable", "unknown"].includes(t.state) ? t.state : undefined;
      if (e.sel.options.length !== opts.length) e.sel.innerHTML = opts.map((x) => `<option>${x}</option>`).join("");
      if (cur) e.sel.value = cur;
      e.hm.textContent = cur ? cur.slice(0, 5) : "–";
      e.chip.classList.toggle("lock", !t || !cur || !!c.readonly);
    }
    evToggleUpdate(this, this.shadowRoot, this._defs());
  }
  _bind() {
    const box = this._e.box, K = GAUGE_K;
    const val = (ev) => {
      const o = this._o(), r = box.getBoundingClientRect(), f = Math.min(1, Math.max(0, (ev.clientX - r.left - K / 2) / (r.width - K)));
      return Math.round(Math.min(o.max, Math.max(o.min, Math.round((o.min + f * (o.max - o.min)) / o.step) * o.step)) * 1000) / 1000;
    };
    box.addEventListener("pointerdown", (ev) => { if (!this._o().settable) return; box.setPointerCapture(ev.pointerId); this._drag = true; box.classList.add("drag"); this._pending = val(ev); this._update(); });
    box.addEventListener("pointermove", (ev) => { if (!this._drag) return; this._pending = val(ev); this._update(); });
    const end = (ev) => {
      if (!this._drag) return; this._drag = false; box.classList.remove("drag");
      try { box.releasePointerCapture(ev.pointerId); } catch (_) {}
      const o = this._o(), v = this._pending;
      if (v != null) evCall(this, o.dom, "set_value", this._config.target, { value: v });
      setTimeout(() => { this._pending = null; this._update(); }, 1500);
    };
    box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
  }
}
customElements.define("neumorphic-vehicle-card", NeumorphicVehicleCard);
window.customCards.push({ type: "neumorphic-vehicle-card", name: "Véhicule électrique neumorphique", description: "Véhicule : charge cible sur un rail en dégradé, heure cible, état Octopus et options de recharge.", preview: false });

// ─────────────────────────────────────────────────────────────────────────────
// Alarme (alarm_control_panel, compatible Alarmo) et volets groupés
// ─────────────────────────────────────────────────────────────────────────────
const AL_MODES = {
  armed_away: { name: "Absent", icon: "mdi:lock", svc: "alarm_arm_away", label: "Armée – Absent" },
  armed_night: { name: "Nuit", icon: "mdi:weather-night", svc: "alarm_arm_night", label: "Armée – Nuit" },
  armed_vacation: { name: "Vacances", icon: "mdi:airplane", svc: "alarm_arm_vacation", label: "Armée – Vacances" },
  armed_home: { name: "Maison", icon: "mdi:home", svc: "alarm_arm_home", label: "Armée – Maison" },
  armed_custom_bypass: { name: "Perso", icon: "mdi:shield-star", svc: "alarm_arm_custom_bypass", label: "Armée – Perso" },
};
const AL_STATES = { disarmed: "Désactivée", arming: "Armement en cours…", pending: "Délai d’entrée", triggered: "Déclenchée !", disarming: "Désarmement…", unavailable: "Indisponible", unknown: "Inconnu" };

class NeumorphicAlarmCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => k.startsWith("alarm_control_panel."));
    return { type: "custom:neumorphic-alarm-card", entity: e || "alarm_control_panel.alarmo", name: "Alarme" };
  }
  setConfig(config) {
    if (!config || !config.entity) throw new Error("L'option « entity » est obligatoire (alarm_control_panel).");
    const modes = (config.modes && config.modes.length ? config.modes : ["armed_away", "armed_night", "armed_vacation"]).filter((m) => AL_MODES[m]);
    this._config = { show_keypad: true, ...config, modes };
    this._code = ""; this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 8; }
  _render() {
    const c = this._config, ms = c.modes;
    const KP = Math.round(64 * (Number(c.keypad_scale) || 1)), KS = Number(c.keypad_scale) || 1;
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        .shield { width: 54px; height: 54px; border-radius: 50%; background: ${NM.bg}; box-shadow: ${NM.inset}; display: grid; place-items: center; flex: none; --mdc-icon-size: 28px; color: var(--secondary-text-color); }
        .shield.on { color: var(--acct); } .shield.bad { color: #e0603a; }
        .head .name { font-size: 18px; font-weight: 700; } .head .state { font-size: 13px; }
        .modes { display: grid; grid-template-columns: repeat(${ms.length + 1}, 1fr); gap: 8px; margin-top: 16px; padding: 8px; border-radius: 26px; background: ${NM.bg}; box-shadow: ${NM.inset}; }
        .m { height: 64px; border: 0; border-radius: 20px; background: transparent; color: var(--secondary-text-color); text-shadow: inherit; font: inherit; font-size: 12px; font-weight: 600; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; cursor: pointer; --mdc-icon-size: 22px; -webkit-tap-highlight-color: transparent; }
        .m.on { background: linear-gradient(145deg, color-mix(in srgb, var(--acc) 62%, #fff), color-mix(in srgb, var(--acc) 78%, var(--acct))); box-shadow: inset 2px 2px 5px rgba(13,39,80,.22), inset -1px -1px 2px rgba(255,255,255,.35); color: #fff; text-shadow: 0 1px 1px rgba(13,60,40,.35); }
        .m.wait { animation: alwait 1.1s ease-in-out infinite alternate; }
        @keyframes alwait { from { opacity: .55; } to { opacity: 1; } }
        ha-card.dark .m.on { color: #10261d; text-shadow: none; box-shadow: inset 2px 2px 5px rgba(0,0,0,.3), inset -1px -1px 2px rgba(255,255,255,.25); }
        .code { margin: 16px auto 0; width: ${Math.round(250 * KS)}px; max-width: 100%; height: ${Math.round(44 * KS)}px; border-radius: ${Math.round(22 * KS)}px; background: ${NM.bg}; box-shadow: ${NM.inset}; display: flex; align-items: center; justify-content: center; font-size: 16px; letter-spacing: 6px; }
        .code.need { color: #e0603a; letter-spacing: 0; font-size: 13px; }
        ha-card.dark .code.has { color: var(--primary-color, var(--acct)); }
        .pad { display: grid; grid-template-columns: repeat(3, ${KP}px); gap: ${Math.round(12 * KS)}px; justify-content: center; margin-top: 16px; }
        .k { width: ${KP}px; height: ${KP}px; border: 0; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.btn}; color: var(--secondary-text-color); text-shadow: inherit; font: inherit; font-size: 20px; font-weight: 600; cursor: pointer; display: grid; place-items: center; -webkit-tap-highlight-color: transparent; }
        .k:active, .m:active { box-shadow: ${NM.insetSm}; } .k.sp { visibility: hidden; }
        .msg { margin-top: 16px; padding: 9px 16px; border-radius: 18px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; font-size: 12px; display: flex; justify-content: space-between; gap: 10px; }
        .msg b { color: var(--acct); text-align: right; } .msg.warn b { color: #e0a030; }
      </style>
      <ha-card>
        <div class="head"><div class="shield"><ha-icon icon="mdi:shield"></ha-icon></div><div class="txt"><div class="name"></div><div class="state"></div></div><span class="badge"></span></div>
        <div class="modes"><button class="m" data-m="disarmed"><ha-icon icon="mdi:shield-off"></ha-icon>Désarmé</button>${ms.map((m) => `<button class="m" data-m="${m}"><ha-icon icon="${AL_MODES[m].icon}"></ha-icon>${AL_MODES[m].name}</button>`).join("")}</div>
        <div class="code" hidden></div>
        <div class="pad" hidden>${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "x"].map((k) => k === "" ? `<span class="k sp"></span>` : `<button class="k" data-k="${k}">${k === "x" ? `<ha-icon icon="mdi:backspace-outline"></ha-icon>` : k}</button>`).join("")}</div>
        <div class="msg"><span></span><b></b></div>
      </ha-card>`;
    const q = (x) => this.shadowRoot.querySelector(x);
    this._e = { card: q("ha-card"), shield: q(".shield"), sic: q(".shield ha-icon"), name: q(".name"), state: q(".state"), badge: q(".badge"), code: q(".code"), pad: q(".pad"), msg: q(".msg"), ml: q(".msg span"), mr: q(".msg b") };
    this.shadowRoot.querySelectorAll(".k[data-k]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.k; this._need = false;
      this._code = k === "x" ? this._code.slice(0, -1) : (this._code + k).slice(0, 12); this._update();
    }));
    this.shadowRoot.querySelectorAll(".m").forEach((b) => b.addEventListener("click", () => this._act(b.dataset.m)));
    this._built = true;
    if (this._hass) this._update();
  }
  _act(m) {
    const st = this._hass?.states?.[this._config.entity]; if (!st || this._config.readonly) return;
    const a = st.attributes || {}, hasCode = !!a.code_format, cur = st.state;
    if (m === "disarmed") { if (cur === "disarmed") return; }
    else if (cur === m) return;
    const needCode = hasCode && (m === "disarmed" ? true : a.code_arm_required !== false);
    if (needCode && !this._code) { this._need = true; this._update(); return; }
    const data = { entity_id: this._config.entity }; if (this._code) data.code = this._code;
    this._hass.callService("alarm_control_panel", m === "disarmed" ? "alarm_disarm" : AL_MODES[m].svc, data);
    this._code = ""; this._need = false; this._update();
  }
  _update() {
    if (!this._built) return;
    const c = this._config, e = this._e, st = this._hass?.states?.[c.entity], a = st?.attributes || {}, s = st?.state;
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode); e.card.classList.toggle("off", !!c.inactive);
    e.name.textContent = c.name ?? a.friendly_name ?? "Alarme";
    const armed = !!s && s.startsWith("armed_");
    e.state.textContent = !st ? "Entité introuvable" : armed ? (AL_MODES[s]?.label ?? s) : (AL_STATES[s] ?? s);
    e.shield.classList.toggle("on", armed || s === "disarmed"); e.shield.classList.toggle("bad", s === "triggered");
    e.sic.setAttribute("icon", s === "triggered" ? "mdi:shield-alert" : armed ? "mdi:shield-lock" : s === "disarmed" ? "mdi:shield-off" : "mdi:shield");
    const open = a.open_sensors && typeof a.open_sensors === "object" ? Object.keys(a.open_sensors) : [], byp = Array.isArray(a.bypassed_sensors) ? a.bypassed_sensors : [];
    const nm = (id) => this._hass?.states?.[id]?.attributes?.friendly_name || id;
    e.badge.textContent = s === "triggered" ? "Alerte" : armed ? "Armée" : s === "disarmed" ? (open.length ? "Non prête" : "Prête") : "…";
    e.badge.className = "badge " + (s === "triggered" ? "bad" : armed || (s === "disarmed" && !open.length) ? "ok" : "");
    const wait = s === "arming" || s === "pending" ? (a.arm_mode || a.next_state) : null;
    this.shadowRoot.querySelectorAll(".m").forEach((b) => { const m = b.dataset.m; b.classList.toggle("on", m === s || m === wait || (m === "disarmed" && s === "disarmed")); b.classList.toggle("wait", m === wait); });
    const hasCode = (!!a.code_format || !!c.keypad_always) && c.show_keypad !== false;
    e.code.hidden = e.pad.hidden = !hasCode;
    e.code.classList.toggle("need", !!this._need); e.code.classList.toggle("has", !this._need && !!this._code);
    e.code.textContent = this._need ? "Saisissez le code" : (this._code ? "●".repeat(this._code.length).split("").join(" ") : "Code");
    let l = "Tous les capteurs sont fermés", r = "", w = false;
    if (open.length) { l = open.length + " capteur" + (open.length > 1 ? "s" : "") + " ouvert" + (open.length > 1 ? "s" : ""); r = open.map(nm).slice(0, 3).join(", "); w = true; }
    else if (byp.length) { l = "Capteurs contournés"; r = byp.map(nm).slice(0, 3).join(", "); w = true; }
    else if (armed && a.changed_by) { l = "Armée par"; r = a.changed_by; }
    if (!st || ["unavailable", "unknown"].includes(s)) { l = "Indisponible"; r = ""; }
    e.ml.textContent = l; e.mr.textContent = r; e.msg.classList.toggle("warn", w);
  }
}
customElements.define("neumorphic-alarm-card", NeumorphicAlarmCard);
window.customCards.push({ type: "neumorphic-alarm-card", name: "Alarme neumorphique", description: "Alarme (compatible Alarmo) : modes d’armement, clavier à code, capteurs ouverts.", preview: false });

class NeumorphicShuttersCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).filter((k) => k.startsWith("cover.")).slice(0, 2);
    return { type: "custom:neumorphic-shutters-card", name: "Volets", covers: e.map((x) => ({ entity: x })) };
  }
  setConfig(config) {
    if (!config || !Array.isArray(config.covers) || !config.covers.length) throw new Error("L'option « covers » est obligatoire (liste de { entity, name }).");
    this._config = { ...config, covers: config.covers.map((x) => (typeof x === "string" ? { entity: x } : x)) };
    this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 2 + this._config.covers.length; }
  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        .sec { margin-top: 0; }
        .row .btns { display: flex; gap: 8px; flex: none; }
        .cb { width: 38px; height: 38px; border: 0; padding: 0; border-radius: 50%; background: ${NM.btnBg}; box-shadow: ${NM.btn}; color: var(--acct); cursor: pointer; display: grid; place-items: center; --mdc-icon-size: 22px; -webkit-tap-highlight-color: transparent; }
        .cb:active { box-shadow: ${NM.insetSm}; }
        .cb.mv { box-shadow: ${NM.insetSm}; }
      </style>
      <ha-card>
        ${c.name === false ? "" : `<div class="sec">${c.name ?? "Volets"}</div>`}
        ${c.covers.map((x, i) => `<div class="row" data-i="${i}" style="${i ? "" : "margin-top:0"}"><ha-icon class="ico" icon="mdi:window-shutter"></ha-icon><div class="txt"><div class="name"></div><div class="state"></div></div>
          <div class="btns"><button class="cb" data-s="open_cover">${TRI_UP}</button><button class="cb" data-s="stop_cover">${SQ_STOP}</button><button class="cb" data-s="close_cover">${TRI_DOWN}</button></div></div>`).join("")}
      </ha-card>`;
    this._e = this.shadowRoot.querySelector("ha-card");
    this.shadowRoot.querySelectorAll(".row").forEach((row) => row.querySelectorAll(".cb").forEach((b) => b.addEventListener("click", () => {
      if (c.readonly) return; const id = c.covers[+row.dataset.i].entity; this._hass?.callService("cover", b.dataset.s, { entity_id: id });
    })));
    this._built = true; if (this._hass) this._update();
  }
  _update() {
    const c = this._config, L = { open: "Ouvert", closed: "Fermé", opening: "Ouverture…", closing: "Fermeture…", unavailable: "Indisponible", unknown: "Inconnu" };
    this._e.classList.toggle("dark", !!this._hass?.themes?.darkMode); this._e.classList.toggle("off", !!c.inactive);
    this.shadowRoot.querySelectorAll(".row").forEach((row) => {
      const x = c.covers[+row.dataset.i], st = this._hass?.states?.[x.entity], s = st?.state, pos = st?.attributes?.current_position;
      row.querySelector(".name").textContent = x.name ?? st?.attributes?.friendly_name ?? x.entity;
      row.querySelector(".state").textContent = !st ? "Entité introuvable" : (L[s] ?? s) + (s === "open" && typeof pos === "number" && pos < 100 ? ` (${pos} %)` : "");
      row.querySelector(".ico").classList.toggle("on", s === "open" || s === "opening");
      row.querySelector(".ico").setAttribute("icon", s === "closed" ? "mdi:window-shutter" : "mdi:window-shutter-open");
      row.classList.toggle("un", !st || ["unavailable", "unknown"].includes(s));
      row.querySelector('[data-s="open_cover"]').classList.toggle("mv", s === "opening");
      row.querySelector('[data-s="close_cover"]').classList.toggle("mv", s === "closing");
    });
  }
}
customElements.define("neumorphic-shutters-card", NeumorphicShuttersCard);
window.customCards.push({ type: "neumorphic-shutters-card", name: "Volets groupés neumorphiques", description: "Plusieurs volets dans une carte : état et boutons monter, stop, descendre.", preview: false });

// ─────────────────────────────────────────────────────────────────────────────
// Météo (weather.*) et carte d'information à pictogramme gravé
// ─────────────────────────────────────────────────────────────────────────────
const WX_ICONS = { "clear-night": "mdi:weather-night", cloudy: "mdi:weather-cloudy", exceptional: "mdi:alert-circle-outline", fog: "mdi:weather-fog", hail: "mdi:weather-hail", lightning: "mdi:weather-lightning", "lightning-rainy": "mdi:weather-lightning-rainy", partlycloudy: "mdi:weather-partly-cloudy", pouring: "mdi:weather-pouring", rainy: "mdi:weather-rainy", snowy: "mdi:weather-snowy", "snowy-rainy": "mdi:weather-snowy-rainy", sunny: "mdi:weather-sunny", windy: "mdi:weather-windy", "windy-variant": "mdi:weather-windy-variant" };
const WX_LABELS = { "clear-night": "Nuit claire", cloudy: "Nuageux", exceptional: "Exceptionnel", fog: "Brouillard", hail: "Grêle", lightning: "Orageux", "lightning-rainy": "Orage et pluie", partlycloudy: "Éclaircies", pouring: "Pluie forte", rainy: "Pluvieux", snowy: "Neigeux", "snowy-rainy": "Neige fondue", sunny: "Ensoleillé", windy: "Venteux", "windy-variant": "Venteux", unavailable: "Indisponible", unknown: "Inconnu" };
// Pictogrammes météo colorés (dessinés pour ces cartes, viewBox 17 x 17)
const WX_SUN = '<circle cx="8.5" cy="8.5" r="5.2" fill="#fdd93c"/>';
const WX_CLOUD = (c, dx, dy, k) => `<path transform="translate(${dx} ${dy}) scale(${k})" d="M4.6 14.2h8.2a3.2 3.2 0 0 0 .5-6.35 4.5 4.5 0 0 0-8.6-1A3.8 3.8 0 0 0 4.6 14.2z" fill="${c}"/>`;
const WX_DROPS = (n, y) => Array.from({ length: n }, (_, i) => { const x = n === 2 ? 6.2 + i * 4.6 : 5 + i * 3.5; return `<path d="M${x} ${y}l-.9 2.2" stroke="#4fa3e8" stroke-width="1.5" stroke-linecap="round"/>`; }).join("");
const WX_SVG = {
  sunny: WX_SUN,
  "clear-night": '<path d="M12.6 11.6A6 6 0 0 1 5.4 3.2a6 6 0 1 0 7.2 8.4z" fill="#fdd93c"/>',
  partlycloudy: '<circle cx="5.6" cy="5.6" r="3.6" fill="#fdd93c"/>' + WX_CLOUD("#a9b2bc", 1.6, 1.4, .82),
  cloudy: WX_CLOUD("#9aa4af", 0, -0.4, 1),
  fog: WX_CLOUD("#a9b2bc", 0, -2, .9) + '<path d="M3.5 12.4h10M5 14.6h8" stroke="#9aa4af" stroke-width="1.3" stroke-linecap="round"/>',
  rainy: WX_CLOUD("#8d98a4", 0, -2.2, .95) + WX_DROPS(3, 12.4),
  pouring: WX_CLOUD("#7b8794", 0, -2.6, .95) + WX_DROPS(3, 11.2) + '<path d="M6.8 14.2l-.7 1.8M10.3 14.2l-.7 1.8" stroke="#2f80d0" stroke-width="1.5" stroke-linecap="round"/>',
  lightning: WX_CLOUD("#6d7885", 0, -2.2, .95) + '<path d="M9.4 9.4L6.9 13h1.9l-.8 3.4 3.1-4.4H9.3z" fill="#fdd93c"/>',
  "lightning-rainy": WX_CLOUD("#6d7885", 0, -2.6, .95) + '<path d="M9 9.2L6.7 12.4h1.7l-.7 3 2.8-3.9H8.8z" fill="#fdd93c"/>' + '<path d="M4.2 11.8l-.7 1.8M13 11.8l-.7 1.8" stroke="#4fa3e8" stroke-width="1.5" stroke-linecap="round"/>',
  snowy: WX_CLOUD("#a9b2bc", 0, -2.4, .95) + '<g fill="#8fd0ff"><circle cx="5.2" cy="13" r="1.1"/><circle cx="8.5" cy="14.4" r="1.1"/><circle cx="11.8" cy="13" r="1.1"/></g>',
  "snowy-rainy": WX_CLOUD("#a9b2bc", 0, -2.4, .95) + '<circle cx="5.4" cy="13.2" r="1.1" fill="#8fd0ff"/><circle cx="11.8" cy="13.2" r="1.1" fill="#8fd0ff"/><path d="M8.5 11.8l-.8 2.2" stroke="#4fa3e8" stroke-width="1.5" stroke-linecap="round"/>',
  hail: WX_CLOUD("#8d98a4", 0, -2.4, .95) + '<g fill="#cfe9ff" stroke="#8fd0ff" stroke-width=".6"><circle cx="5.4" cy="13" r="1.2"/><circle cx="8.5" cy="14.4" r="1.2"/><circle cx="11.6" cy="13" r="1.2"/></g>',
  windy: '<path d="M2 6.2h8.2a2 2 0 1 0-2-2M2 9.4h11a2.2 2.2 0 1 1-2.2 2.2M2 12.6h5" fill="none" stroke="#8d98a4" stroke-width="1.4" stroke-linecap="round"/>',
  exceptional: '<path d="M8.5 2.2l6.4 11.4H2.1z" fill="#e8962e"/><path d="M8.5 6.6v3.4" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/><circle cx="8.5" cy="11.9" r=".9" fill="#fff"/>',
};
WX_SVG["windy-variant"] = WX_SVG.windy;
function wxSvg(cond, px, m) { return `<svg viewBox="0 0 17 17" width="${px}" height="${px}" style="display:block;margin:${m ?? "5px auto"};filter:drop-shadow(1px 2px 1.5px rgba(13,39,80,.22))">${WX_SVG[cond] ?? WX_SVG.cloudy}</svg>`; }

const WX_COMPASS = ["N", "N-NE", "NE", "E-NE", "E", "E-SE", "SE", "S-SE", "S", "S-SO", "SO", "O-SO", "O", "O-NO", "NO", "N-NO"];

class NeumorphicWeatherCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((k) => k.startsWith("weather."));
    return { type: "custom:neumorphic-weather-card", entity: e || "weather.home" };
  }
  setConfig(config) {
    if (!config || !config.entity) throw new Error("L'option « entity » est obligatoire (weather.*).");
    this._config = { days: 5, show_stats: true, compact: false, ...config };
    this._built = false; this._unsub?.then?.((u) => u && u()); this._unsub = null; this._fc = null; this._sub = null;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { const first = !this._hass; this._hass = h; if (this._built) { this._update(); if (first || !this._unsub) this._subscribe(); } }
  getCardSize() { return 4; }
  connectedCallback() { if (this._built && this._hass) this._subscribe(); }
  disconnectedCallback() { this._unsub?.then?.((u) => u && u()); this._unsub = null; }
  _subscribe() {
    if (this._unsub || !this._hass?.connection) return;
    try {
      this._unsub = this._hass.connection.subscribeMessage((ev) => { this._fc = ev?.forecast || []; this._update(); }, { "type": "weather/subscribe_forecast", "forecast_type": "daily", "entity_id": this._config.entity }).catch(() => { this._unsub = null; return null; });
    } catch (_) { this._unsub = null; }
  }
  _render() {
    const c = this._config, n = Math.max(1, Math.min(7, Number(c.days) || 5));
    const eng = "text-shadow: 1px 1px 1px rgba(255,255,255,.9), -1px -1px 1px rgba(13,39,80,.14);";
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        .big { --mdc-icon-size: 52px; width: 52px; height: 52px; color: var(--acct); flex: none; display: inline-flex; filter: drop-shadow(2px 3px 3px var(--c-s2)); }
        .big ha-icon { width: 52px; height: 52px; }
        .head .name { font-size: 22px; font-weight: 700; } .head .state { font-size: 13px; }
        .tmp { margin-left: auto; text-align: right; font-size: 34px; font-weight: 800; line-height: 1; } .tmp small { display: block; font-size: 12px; font-weight: 500; margin-top: 6px; opacity: .85; }
        .sub { margin-top: 2px; font-size: 12px; opacity: .85; text-align: right; line-height: 1.5; }
        .stats { display: flex; justify-content: space-between; margin: 16px 4px 0; gap: 6px; }
        .st { flex: 1; text-align: center; font-size: 11px; ${eng} } .st b { display: block; font-size: 15px; font-weight: 700; margin-top: 2px; } .st[hidden] { display: none; }
        ha-card.dark .st { text-shadow: 1px 1px 1px rgba(0,0,0,.6), -1px -1px 0 rgba(255,255,255,.05); }
        .days { display: grid; grid-template-columns: repeat(${n}, 1fr); gap: 8px; margin-top: 16px; }
        .d { padding: 10px 2px 12px; border-radius: 20px; background: ${NM.btnBg}; box-shadow: ${NM.btn}; text-align: center; font-size: 12px; min-width: 0; }
        .d ha-icon { --mdc-icon-size: 28px; width: 28px; height: 28px; display: block; margin: 5px auto; color: var(--acct); }
        .d b { display: block; font-size: 14px; } .d span { opacity: .8; }
        .d.today { background: ${NM.bg}; box-shadow: ${NM.insetSm}; }
      </style>
      <ha-card>
        <div class="head"><span class="big"></span><div class="txt"><div class="name"></div><div class="state"></div></div><div class="tmp"><span class="t"></span><small class="fl"></small></div></div>
        <div class="sub" hidden></div>
        <div class="stats"><div class="st" data-k="wind">Vent<b></b></div><div class="st" data-k="hum">Humidité<b></b></div><div class="st" data-k="pres">Pression<b></b></div><div class="st" data-k="uv">UV<b></b></div></div>
        <div class="days"></div>
      </ha-card>`;
    this._e = { sub: this.shadowRoot.querySelector(".sub"), card: this.shadowRoot.querySelector("ha-card"), big: this.shadowRoot.querySelector(".big"), name: this.shadowRoot.querySelector(".name"), state: this.shadowRoot.querySelector(".state"), t: this.shadowRoot.querySelector(".t"), fl: this.shadowRoot.querySelector(".fl"), days: this.shadowRoot.querySelector(".days") };
    this._built = true;
    if (this._hass) { this._update(); this._subscribe(); }
  }
  _f(v, d = 0) { return Number(v).toFixed(d).replace(".", ","); }
  _update() {
    if (!this._built) return;
    const c = this._config, e = this._e, st = this._hass?.states?.[c.entity], a = st?.attributes || {}, s = st?.state;
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode); e.card.classList.toggle("off", !!c.inactive);
    e.name.textContent = WX_LABELS[s] ?? s ?? "Entité introuvable";
    let nm = c.name ?? a.friendly_name ?? "";
    if (c.name_from) { const ne = this._hass?.states?.[c.name_from.entity]; const v = ne ? (c.name_from.attribute ? ne.attributes?.[c.name_from.attribute] : ne.state) : undefined; if (v) nm = v; }
    e.state.textContent = nm;
    e.big.innerHTML = wxSvg(s, 50, "0");
    const tu = a.temperature_unit ?? "°C", num = (x) => typeof x === "number" || (x !== null && x !== undefined && !isNaN(parseFloat(x)));
    e.t.textContent = num(a.temperature) ? `${this._f(a.temperature, 1)} ${tu}` : "–";
    e.fl.textContent = num(a.apparent_temperature) ? `Ressenti ${this._f(a.apparent_temperature, 1)}°` : "";
    const set = (k, txt) => { const el = this.shadowRoot.querySelector(`.st[data-k="${k}"]`); el.hidden = !txt; if (txt) el.querySelector("b").textContent = txt; };
    const st2 = c.show_stats !== false;
    const dir = num(a.wind_bearing) ? WX_COMPASS[Math.round(((parseFloat(a.wind_bearing) % 360) / 22.5)) % 16] : (typeof a.wind_bearing === "string" ? a.wind_bearing : "");
    set("wind", st2 && num(a.wind_speed) ? `${this._f(a.wind_speed, a.wind_speed < 10 ? 1 : 0)} ${a.wind_speed_unit ?? "km/h"}${dir ? " " + dir : ""}` : "");
    set("hum", st2 && num(a.humidity) ? `${Math.round(a.humidity)} %` : "");
    set("pres", st2 && num(a.pressure) ? `${Math.round(a.pressure)} ${a.pressure_unit ?? "hPa"}` : "");
    const uvs = c.uv ? this._hass?.states?.[c.uv] : undefined, uvv = uvs && num(uvs.state) ? uvs.state : (num(a.uv_index) ? a.uv_index : undefined);
    set("uv", st2 && uvv !== undefined ? this._f(uvv, 0) : "");
    // mode compact : pas de pastilles ni de jours ; vent et risque de pluie sous la température
    if (c.compact) {
      this.shadowRoot.querySelector(".stats").hidden = true; e.days.hidden = true;
      const parts = [];
      if (num(a.wind_speed)) parts.push(`${this._f(a.wind_speed, 1)} ${a.wind_speed_unit ?? "km/h"}${dir ? " (" + dir + ")" : ""}`);
      const rr = c.rain_risk;
      if (rr) {
        const H = this._hass?.states, ville = rr.position ? H?.[rr.position]?.attributes?.ville : undefined, home = ville === rr.home_city;
        const m = rr.entity ? H?.[rr.entity]?.state : undefined, ok = m !== undefined && !["unknown", "unavailable"].includes(m) && !isNaN(parseFloat(m));
        let p = "–";
        if (home && ok) p = parseFloat(m) <= 10 ? "≤ 10" : String(Math.round(parseFloat(m)));
        else if (!home && rr.fallback_entity) { const fv = H?.[rr.fallback_entity]?.attributes?.[rr.fallback_attribute]; if (fv !== undefined && fv !== null) p = String(Math.round(Number(fv))); }
        parts.push(`Risque de pluie : ${p} %`);
      }
      e.sub.hidden = !parts.length; e.sub.innerHTML = parts.join("<br>");
      return;
    }
    const n = Math.max(1, Math.min(7, Number(c.days) || 5)), fc = (this._fc || []).slice(0, n), jours = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
    e.days.innerHTML = fc.map((f, i) => { const d = new Date(f.datetime); return `<div class="d ${i === 0 ? "today" : ""}">${jours[d.getDay()]}${wxSvg(f.condition, 30)}<b>${num(f.temperature) ? this._f(f.temperature, 1) + "°" : "–"}</b><span>${num(f.templow) ? this._f(f.templow, 1) + "°" : ""}</span></div>`; }).join("");
    e.days.hidden = !fc.length;
  }
}
customElements.define("neumorphic-weather-card", NeumorphicWeatherCard);
window.customCards.push({ type: "neumorphic-weather-card", name: "Météo neumorphique", description: "Météo actuelle, vent, humidité, pression, UV et prévisions sur plusieurs jours.", preview: false });

class NeumorphicInfoCard extends HTMLElement {
  static getStubConfig() { return { type: "custom:neumorphic-info-card", name: "Information", icon: "mdi:information-outline", lines: [] }; }
  setConfig(config) {
    if (!config) throw new Error("Configuration manquante.");
    this._config = { lines: [], ...config };
    this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 1; }
  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        ha-card { padding: 14px 16px; display: flex; align-items: center; gap: 14px; cursor: ${c.script || c.tap_action ? "pointer" : "default"}; }
        .eng { --mdc-icon-size: 28px; width: 28px; height: 28px; flex: none; display: inline-flex; color: var(--c-ink); opacity: .55; text-shadow: none; filter: drop-shadow(1px 1px 0 var(--c-light)); }
        ha-card.dark .eng { color: var(--secondary-text-color); opacity: 1; filter: none; }
        .name { font-size: 14px; font-weight: 600; } .state { font-size: 12px; opacity: .85; }
        ${c.layout === "vertical" ? "ha-card { flex-direction: column; justify-content: center; text-align: center; gap: 8px; padding: 18px 12px; min-height: 96px; } .eng { --mdc-icon-size: 34px; width: 34px; height: 34px; }" : ""}
      </style>
      <ha-card><ha-icon class="eng" icon="${c.icon ?? "mdi:information-outline"}"></ha-icon><div class="txt"><div class="name"></div><div class="state"></div></div></ha-card>`;
    this._e = { card: this.shadowRoot.querySelector("ha-card"), name: this.shadowRoot.querySelector(".name"), state: this.shadowRoot.querySelector(".state") };
    this._e.card.addEventListener("click", () => {
      if (c.readonly) return;
      if (c.script) { const [d, sv] = c.script.split("."); this._hass?.callService(d, sv, c.script_data || {}); }
    });
    this._built = true; if (this._hass) this._update();
  }
  _update() {
    const c = this._config, e = this._e;
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode); e.card.classList.toggle("off", !!c.inactive);
    e.name.textContent = c.name ?? "";
    const parts = (c.lines || []).map((l) => {
      const o = typeof l === "string" ? { entity: l } : l, st = this._hass?.states?.[o.entity];
      if (!st || ["unavailable", "unknown"].includes(st.state)) return "–";
      const n = parseFloat(st.state), u = o.unit ?? st.attributes?.unit_of_measurement ?? "";
      return isNaN(n) ? st.state : `${String(Math.round(n * 10) / 10).replace(".", ",")}${u ? " " + u : ""}`;
    });
    e.state.textContent = parts.length ? parts.join(" · ") : (c.subtitle ?? "");
  }
}
customElements.define("neumorphic-info-card", NeumorphicInfoCard);
window.customCards.push({ type: "neumorphic-info-card", name: "Information neumorphique", description: "Pictogramme gravé, nom et valeurs d’entités ; appui optionnel pour lancer un script.", preview: false });

// ─────────────────────────────────────────────────────────────────────────────
// Page météo smartphone : vigilance, prévisions horaires / par moments, pluie dans l'heure, éphéméride
// ─────────────────────────────────────────────────────────────────────────────
const VG = { 1: ["#2e7d32", "verte"], 2: ["#fdd835", "jaune"], 3: ["#fb8c00", "orange"], 4: ["#d32f2f", "rouge"] };

class NeumorphicVigilanceCard extends HTMLElement {
  static getStubConfig() { return { type: "custom:neumorphic-vigilance-card", today: "sensor.vigilance_today", region: "Département" }; }
  setConfig(config) {
    if (!config || !config.today) throw new Error("L'option « today » est obligatoire (capteur Météo-France de vigilance).");
    this._config = { ...config }; this._tab = "today"; this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 2; }
  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        ha-card { padding: 14px 16px; }
        .seg { display: grid; grid-template-columns: ${c.tomorrow ? "1fr 1fr" : "1fr"}; padding: 5px; border-radius: 20px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; }
        .seg button { border: 0; background: transparent; color: var(--secondary-text-color); text-shadow: inherit; font: inherit; font-size: 13px; font-weight: 600; padding: 8px; border-radius: 16px; cursor: pointer; }
        .seg button.on { background: ${NM.btnBg}; box-shadow: ${NM.btn}; color: var(--acct); }
        .v { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
        .bar { flex: none; width: 12px; height: 38px; border-radius: 6px; box-shadow: inset 1px 1px 1.5px rgba(255,255,255,.45), 1px 1px 3px var(--c-s2); }
        .t { font-size: 15px; font-weight: 700; } .p { font-size: 13px; opacity: .85; }
      </style>
      <ha-card><div class="seg"><button data-t="today" class="on">Aujourd’hui</button>${c.tomorrow ? `<button data-t="tomorrow">Demain</button>` : ""}</div>
        <div class="v"><div class="bar"></div><div class="txt"><div class="t"></div><div class="p"></div></div></div></ha-card>`;
    this._e = { card: this.shadowRoot.querySelector("ha-card"), bar: this.shadowRoot.querySelector(".bar"), t: this.shadowRoot.querySelector(".t"), p: this.shadowRoot.querySelector(".p") };
    this.shadowRoot.querySelectorAll(".seg button").forEach((b) => b.addEventListener("click", () => { this._tab = b.dataset.t; this._update(); }));
    this._built = true; if (this._hass) this._update();
  }
  _update() {
    const c = this._config, e = this._e, H = this._hass?.states, R = { Vert: 1, Jaune: 2, Orange: 3, Rouge: 4 }, S = { green: 1, yellow: 2, orange: 3, red: 4 };
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode); e.card.classList.toggle("off", !!c.inactive);
    this.shadowRoot.querySelectorAll(".seg button").forEach((b) => b.classList.toggle("on", b.dataset.t === this._tab));
    let level = 0, list = [];
    if (this._tab === "today") {
      const st = H?.[c.today];
      if (st) { level = S[st.state] || 0; list = Object.entries(st.attributes || {}).filter(([, v]) => R[v]).map(([k, v]) => [k, R[v]]); }
    } else {
      const st = H?.[c.tomorrow], ph = st?.attributes?.phenomenes;
      if (ph) { list = Object.entries(ph).map(([k, v]) => [k.charAt(0).toUpperCase() + k.slice(1), Number(v)]); level = list.length ? Math.max(...list.map((x) => x[1])) : 0; }
    }
    const col = VG[level];
    if (!col) { e.bar.style.background = "var(--secondary-text-color)"; e.bar.style.opacity = ".3"; e.t.textContent = "Vigilance indisponible"; e.p.textContent = ""; return; }
    e.bar.style.opacity = "1"; e.bar.style.background = col[0];
    e.t.textContent = `Vigilance ${col[1]}${c.region ? " · " + c.region : ""}`;
    const ph = list.filter((x) => x[1] > 1).sort((a, b) => b[1] - a[1]).map((x) => `${x[0]} (${VG[x[1]][1]})`);
    e.p.textContent = ph.length ? ph.join(", ") : "Aucune vigilance particulière";
  }
}
customElements.define("neumorphic-vigilance-card", NeumorphicVigilanceCard);
window.customCards.push({ type: "neumorphic-vigilance-card", name: "Vigilance météo neumorphique", description: "Vigilance Météo-France aujourd’hui et demain avec les phénomènes.", preview: false });

class NeumorphicForecastCard extends HTMLElement {
  static getStubConfig() { return { type: "custom:neumorphic-forecast-card", entity: "sensor.meteo_moments", hours: "heures_home", days: "home" }; }
  setConfig(config) {
    if (!config || !config.entity) throw new Error("L'option « entity » est obligatoire (capteur avec les attributs de prévisions).");
    this._config = { ...config }; this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 6; }
  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        ha-card { padding: 14px 14px 16px; }
        .sec { margin: 0 2px 10px; }
        .scroll { overflow-x: auto; scrollbar-width: none; padding: 4px 4px 10px; margin: -4px -4px 0; } .scroll::-webkit-scrollbar { display: none; }
        .hrs { display: flex; gap: 8px; width: max-content; }
        .h { flex: none; width: 54px; padding: 9px 0; border-radius: 18px; background: ${NM.btnBg}; box-shadow: ${NM.btn}; text-align: center; font-size: 12px; }
        .h.now { background: ${NM.bg}; box-shadow: ${NM.insetSm}; }
        .h ha-icon { --mdc-icon-size: 24px; width: 24px; height: 24px; display: block; margin: 5px auto; color: var(--acct); } .h b { font-size: 14px; }
        .dg { display: flex; gap: 6px; width: max-content; align-items: stretch; }
        .lab { flex: none; width: 64px; display: flex; flex-direction: column; padding-top: 46px; }
        .lab div { height: 62px; display: flex; align-items: center; font-size: 12px; opacity: .8; }
        .day { flex: none; width: 66px; text-align: center; font-size: 12px; }
        .day .j { height: 24px; white-space: nowrap; font-size: 13px; font-weight: 600; } .day .mm { height: 22px; font-size: 12px; font-weight: 700; white-space: nowrap; }
        .mn { color: #5aa8e8; } .mx { color: #e8962e; }
        .cell { height: 62px; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 14px; }
        .cell ha-icon { --mdc-icon-size: 26px; width: 26px; height: 26px; color: var(--acct); } .cell.none { opacity: .4; }
        .big { height: 186px; display: flex; align-items: center; justify-content: center; } .big ha-icon { --mdc-icon-size: 38px; width: 38px; height: 38px; color: var(--acct); }
        .sep { margin: 8px 0 12px; }
      </style>
      <ha-card><div class="sec">Aujourd’hui</div><div class="scroll"><div class="hrs"></div></div><div class="sep"></div><div class="sec">Prochains jours</div><div class="scroll"><div class="dg"></div></div></ha-card>`;
    const q = (x) => this.shadowRoot.querySelector(x);
    this._e = { card: q("ha-card"), hrs: q(".hrs"), dg: q(".dg") };
    this._built = true; if (this._hass) this._update();
  }
  _update() {
    const c = this._config, e = this._e, a = this._hass?.states?.[c.entity]?.attributes || {};
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode); e.card.classList.toggle("off", !!c.inactive);
    const ic = (k) => WX_ICONS[k] ?? "mdi:weather-cloudy", H = Array.isArray(a[c.hours]) ? a[c.hours] : [], D = Array.isArray(a[c.days]) ? a[c.days] : [];
    const sig = JSON.stringify([H, D]); if (this._sig === sig) return; this._sig = sig;
    e.hrs.innerHTML = H.map((h, i) => `<div class="h ${i ? "" : "now"}">${i === 0 ? "Maint." : (h[3] && h[0] === 0 ? "Demain" : h[0] + " h")}${wxSvg(h[1], 28)}<b>${h[2]}°</b></div>`).join("");
    const lab = `<div class="lab"><div>Matin</div><div>Après-midi</div><div>Nuit</div></div>`;
    const days = D.map((x) => {
      const d = x.d || [], s2 = x.s || [], full = s2.length && s2.every((v) => v && v.length);
      let y = `<div class="j">${x.j}</div><div class="mm">${d.length ? `<span class="mn">${d[2]}°</span> <span class="mx">${d[1]}°</span>` : ""}</div>`;
      if (full || x.t || !d.length) y += [0, 1, 2].map((k) => { const v = s2[k]; return !v || !v.length ? `<div class="cell none">–</div>` : `<div class="cell">${wxSvg(k === 2 && v[0] === "sunny" ? "clear-night" : v[0], 30, "0")}${v[1]}°</div>`; }).join("");
      else y += `<div class="big">${wxSvg(d[0], 42, "0")}</div>`;
      return `<div class="day">${y}</div>`;
    }).join("");
    e.dg.innerHTML = lab + days;
  }
}
customElements.define("neumorphic-forecast-card", NeumorphicForecastCard);
window.customCards.push({ type: "neumorphic-forecast-card", name: "Prévisions horaires neumorphiques", description: "Bande horaire et grille matin / après-midi / nuit à partir d’un capteur de prévisions.", preview: false });

class NeumorphicRainCard extends HTMLElement {
  static getStubConfig() { return { type: "custom:neumorphic-rain-card", forecast: "sensor.next_rain" }; }
  setConfig(config) {
    if (!config || !config.forecast) throw new Error("L'option « forecast » est obligatoire (capteur « prochaine pluie » Météo-France).");
    this._config = { home_city: "", ...config }; this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 3; }
  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        .t { font-size: 16px; font-weight: 700; } .m { font-size: 13px; opacity: .85; margin: 2px 0 12px; }
        .wrap { display: flex; gap: 8px; }
        .y { flex: none; width: 62px; height: 96px; display: flex; flex-direction: column; font-size: 12px; opacity: .8; }
        .y div { flex: 1; display: flex; align-items: center; }
        .plot { flex: 1; position: relative; height: 96px; border-radius: 14px; background: ${NM.bg}; box-shadow: ${NM.insetSm}; overflow: hidden; }
        .plot .g { position: absolute; left: 0; right: 0; border-top: 1px dashed color-mix(in srgb, var(--secondary-text-color) 28%, transparent); }
        .bars { position: absolute; inset: 0 6px; display: flex; align-items: flex-end; gap: 3px; } .bars i { display: block; border-radius: 3px 3px 0 0; }
        .ax { display: flex; justify-content: space-between; margin: 6px 4px 0 70px; font-size: 12px; opacity: .8; }
        .src { font-size: 11px; opacity: .55; text-align: right; padding-top: 6px; }
      </style>
      <ha-card><div class="t">Précipitations dans l’heure</div><div class="m"></div>
        <div class="wrap"><div class="y"><div>Forte</div><div>Modérée</div><div>Faible</div></div><div class="plot"><span class="g" style="top:33%"></span><span class="g" style="top:66%"></span><div class="bars"></div></div></div>
        <div class="ax"><span></span><span></span><span></span></div><div class="src"></div></ha-card>`;
    const q = (x) => this.shadowRoot.querySelector(x);
    this._e = { card: q("ha-card"), m: q(".m"), bars: q(".bars"), ax: this.shadowRoot.querySelectorAll(".ax span"), src: q(".src"), wrap: q(".wrap"), axw: q(".ax") };
    this._built = true; if (this._hass) this._update();
  }
  _update() {
    const c = this._config, e = this._e, H = this._hass?.states;
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode); e.card.classList.toggle("off", !!c.inactive);
    const pos = c.position ? H?.[c.position] : undefined, nr = H?.[c.forecast], pp = c.fallback ? H?.[c.fallback] : undefined;
    const atHome = !pos || pos.state !== "GPS" || pos.attributes?.ville === c.home_city, mf = nr?.attributes?.["1_hour_forecast"];
    let pts = [], src = "";
    if (atHome && mf) {
      const NIV = { "Temps sec": 0, "Pluie faible": 1, "Pluie modérée": 2, "Pluie forte": 3 }, t0 = new Date(nr.attributes.forecast_time_ref).getTime(), w = [5, 5, 5, 5, 5, 10, 10, 10, 5];
      pts = Object.entries(mf).map(([k, v], i) => ({ t: t0 + parseInt(k) * 60000, n: NIV[v] ?? 0, w: w[i] || 5 })); src = "Météo-France";
    } else if (pp?.attributes?.heures) {
      const mm = pp.attributes.mm || [];
      pts = pp.attributes.heures.slice(0, 4).map((h, i) => { const v = Number(mm[i]) || 0; return { t: new Date(h).getTime(), w: 15, n: v <= 0 ? 0 : v < 0.625 ? 1 : v < 1.9 ? 2 : 3 }; }); src = "Open-Meteo";
    }
    const hm = (t) => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), first = pts.find((p) => p.n > 0);
    e.m.textContent = !pts.length ? "Données indisponibles" : !first ? "Pas de pluie prévue dans l’heure" : first === pts[0] ? "Pluie en cours ou imminente" : "Pluie prévue vers " + hm(first.t);
    const COL = ["color-mix(in srgb, var(--secondary-text-color) 30%, transparent)", "#90caf9", "#42a5f5", "#1565c0"];
    e.bars.innerHTML = pts.map((p) => `<i style="flex:${p.w} 1 0;height:${p.n ? (p.n * 100) / 3 + "%" : "4px"};background:${COL[p.n]}"></i>`).join("");
    e.wrap.hidden = e.axw.hidden = !pts.length;
    if (pts.length) { const t0 = pts[0].t, end = pts[pts.length - 1].t + pts[pts.length - 1].w * 60000; e.ax[0].textContent = hm(t0); e.ax[1].textContent = hm((t0 + end) / 2); e.ax[2].textContent = hm(end); }
    e.src.textContent = src ? "Source : " + src : "";
  }
}
customElements.define("neumorphic-rain-card", NeumorphicRainCard);
window.customCards.push({ type: "neumorphic-rain-card", name: "Pluie dans l’heure neumorphique", description: "Précipitations dans l’heure (Météo-France ou Open-Meteo selon la position).", preview: false });

class NeumorphicEphemerisCard extends HTMLElement {
  static getStubConfig() { return { type: "custom:neumorphic-ephemeris-card", moon: "sensor.moon_phase", saint: "sensor.saint_du_jour" }; }
  setConfig(config) {
    this._config = { ...(config || {}) }; this._built = false;
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return 2; }
  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ${c.color ? `ha-card { --ev-color: ${c.color}; }` : ""}
        ha-card { padding: 14px 16px; } .n { font-size: 15px; font-weight: 700; } .d { font-size: 13px; opacity: .85; margin: 2px 0 8px; }
        .r { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 14px; } .ph { display: flex; align-items: center; gap: 8px; text-align: right; } .ph b { font-size: 26px; font-weight: 400; text-shadow: none; }
      </style>
      <ha-card><div class="n">Éphéméride</div><div class="d"></div><div class="r"><span class="s"></span><span class="ph"><span class="pn"></span><b class="pi"></b></span></div></ha-card>`;
    const q = (x) => this.shadowRoot.querySelector(x);
    this._e = { card: q("ha-card"), d: q(".d"), s: q(".s"), pn: q(".pn"), pi: q(".pi") };
    this._built = true; if (this._hass) this._update();
  }
  _update() {
    const c = this._config, e = this._e, H = this._hass?.states;
    e.card.classList.toggle("dark", !!this._hass?.themes?.darkMode); e.card.classList.toggle("off", !!c.inactive);
    const P = { new_moon: ["Nouvelle lune", "🌑"], waxing_crescent: ["Premier croissant", "🌒"], first_quarter: ["Premier quartier", "🌓"], waxing_gibbous: ["Lune gibbeuse croissante", "🌔"], full_moon: ["Pleine lune", "🌕"], waning_gibbous: ["Lune gibbeuse décroissante", "🌖"], last_quarter: ["Dernier quartier", "🌗"], waning_crescent: ["Dernier croissant", "🌘"] };
    const date = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    e.d.textContent = date.charAt(0).toUpperCase() + date.slice(1);
    const nom = c.saint ? (H?.[c.saint]?.state || "") : "", feast = /^(Jour|Présentation|Conversion|Notre-Dame|Annonciation|Fête|Victoire|Visitation|Assomption|Transfiguration|Nativité|La Croix|Toussaint|Défunts|Armistice|Immaculée|Noël)/.test(nom);
    e.s.textContent = nom && !["unknown", "unavailable"].includes(nom) ? (feast ? "" : "Fête : ") + nom : "";
    const ms = c.moon ? H?.[c.moon]?.state : undefined, p = P[ms] || ["Phase indisponible", ""];
    e.pn.textContent = p[0]; e.pi.textContent = p[1];
  }
}
customElements.define("neumorphic-ephemeris-card", NeumorphicEphemerisCard);
window.customCards.push({ type: "neumorphic-ephemeris-card", name: "Éphéméride neumorphique", description: "Date du jour, saint du jour et phase de la lune.", preview: false });

// ─────────────────────────────────────────────────────────────────────────────
// Ouvertures : fenêtres, portes, Velux… (tuiles d'état) et bandeau de synthèse
// ─────────────────────────────────────────────────────────────────────────────
class NeumorphicOpeningsCard extends HTMLElement {
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).filter((k) => k.startsWith("binary_sensor.") && /window|door|fenetre|porte/.test(k)).slice(0, 4);
    return { type: "custom:neumorphic-openings-card", title: "Fenêtres", entities: e };
  }
  setConfig(config) {
    if (!config || !Array.isArray(config.entities) || !config.entities.length) throw new Error("L'option « entities » est obligatoire (liste d'entités ou de { entity, name, icon }).");
    this._config = { columns: 2, ...config };
    this._items = config.entities.map((x) => (typeof x === "string" ? { entity: x } : x));
    this._built = false; this._sig = "";
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._render();
  }
  set hass(h) { this._hass = h; if (this._built) this._update(); }
  getCardSize() { return this._config.summary ? 1 : 1 + Math.ceil(this._items.length / (Number(this._config.columns) || 2)) * 1; }
  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `
      <style>${EV_BASE_CSS}
        ha-card { padding: 0; background: none; box-shadow: none; border-radius: 0; }
        ha-card.sm { padding: 0 14px; height: 44px; border-radius: 22px; background: ${NM.bg}; box-shadow: ${NM.inset}; display: flex; align-items: center; gap: 12px; font-size: 14px; font-weight: 600; }
        .dot { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; flex: none; background: ${NM.btnBg}; box-shadow: ${NM.btn}; color: var(--acct); --mdc-icon-size: 18px; }
        .dot.warn { color: #e0902a; } ha-card.dark .dot.warn { color: #ffb85d; }
        .sm .who { margin-left: auto; font-size: 12px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .gh { display: flex; align-items: center; gap: 8px; margin: 0 4px 10px; font-size: 14px; font-weight: 700; min-height: 24px; }
        .gh ha-icon { --mdc-icon-size: 18px; flex: none; }
        .gh .badge { margin-left: auto; }
        .badge.warn { color: #e0902a; } ha-card.dark .badge.warn { color: #ffb85d; }
        .grid { display: grid; grid-template-columns: repeat(${Number(c.columns) || 2}, minmax(0, 1fr)); gap: 12px; }
        .t { display: flex; align-items: center; gap: 10px; padding: 8px 12px; height: 54px; border: 0; border-radius: 18px; background: ${NM.bg}; box-shadow: ${NM.raised}; font: inherit; color: inherit; text-shadow: inherit; text-align: left; cursor: pointer; min-width: 0; -webkit-tap-highlight-color: transparent; }
        .t .w { width: 32px; height: 32px; border-radius: 50%; box-shadow: ${NM.insetSm}; display: grid; place-items: center; flex: none; --mdc-icon-size: 18px; }
        .t .tx { min-width: 0; }
        .t .n { font-size: 13px; font-weight: 700; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .t .s { font-size: 11px; font-weight: 600; margin-top: 1px; }
        .t.ok .s { color: var(--acct); }
        .t.open { box-shadow: ${NM.inset}; } .t.open .w { color: #e0902a; box-shadow: ${NM.btn}; } .t.open .s { color: #e0902a; }
        ha-card.dark .t.open .w, ha-card.dark .t.open .s { color: #ffb85d; }
        .t { position: relative; }
        .led { position: absolute; bottom: 7px; right: 9px; width: 12px; height: 12px; border-radius: 50%; background: ${NM.bg}; box-shadow: inset 1.5px 1.5px 2.5px var(--c-s1), inset -1px -1px 2px var(--c-light), inset 0 0 0 1px var(--c-s2), 0 0 0 1px var(--c-light); }
        .led::after { content: ""; position: absolute; inset: 2px; border-radius: 50%; background: radial-gradient(circle at 60% 62%, rgba(150,160,175,.35), rgba(110,120,135,.45)); box-shadow: inset 1px 1px 2px var(--c-s2); }
        .led.on::after { background: radial-gradient(circle at 62% 64%, color-mix(in srgb, var(--led) 70%, #fff) 0%, var(--led) 55%, color-mix(in srgb, var(--led) 75%, #000) 100%); }
        .led.on { box-shadow: inset 1.5px 1.5px 2.5px var(--c-s1), inset -1px -1px 2px var(--c-light), inset 0 0 0 1px var(--c-s2), 0 0 0 1px var(--c-light), 0 0 8px 1px color-mix(in srgb, var(--led) 28%, transparent); }
        .t.mute { opacity: .75; box-shadow: ${NM.inset}; } .t.mute .w { color: #e0603a; box-shadow: none; } .t.mute .s { color: #e0603a; }
      </style>
      <ha-card class="${c.summary ? "sm" : ""}"></ha-card>`;
    this._e = this.shadowRoot.querySelector("ha-card");
    this._e.addEventListener("click", (ev) => {
      const t = ev.target.closest?.(".t"); if (!t) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: t.dataset.e }, bubbles: true, composed: true }));
    });
    this._built = true; if (this._hass) this._update();
  }
  _kind(it) {
    const st = this._hass?.states?.[it.entity], s = st?.state;
    return !st || s === "unavailable" || s === "unknown" ? "mute" : s === "on" || s === "open" ? "open" : "ok";
  }
  // pile : capteur en % (≤ battery_critical rouge, ≤ battery_low orange, sinon vert) ou binaire (on = faible)
  _batt(it) {
    if (!it.battery) return null;
    const st = this._hass?.states?.[it.battery], c = this._config, v = st?.state;
    if (!st || v === "unavailable" || v === "unknown") return { color: "", label: "Pile : inconnue" };
    if (v === "on" || v === "off") return v === "on" ? { color: "#e5484d", label: "Pile faible" } : { color: "#2fbf71", label: "Pile : bonne" };
    const n = parseFloat(v); if (isNaN(n)) return { color: "", label: "Pile : inconnue" };
    const crit = Number(c.battery_critical ?? 20), low = Number(c.battery_low ?? 40);
    return { color: n <= crit ? "#e5484d" : n <= low ? "#ffa000" : "#2fbf71", label: `Pile : ${Math.round(n)} %` };
  }
  _icons(it) {
    const c = this._config, closed = it.icon ?? c.icon ?? "mdi:window-closed-variant";
    return { ok: closed, open: it.icon_open ?? c.icon_open ?? closed.replace("closed", "open"), mute: "mdi:alert" };
  }
  _update() {
    const c = this._config, items = this._items, e = this._e;
    e.classList.toggle("dark", !!this._hass?.themes?.darkMode); e.classList.toggle("off", !!c.inactive);
    const ks = items.map((it) => this._kind(it));
    const names = items.map((it) => it.name ?? this._hass?.states?.[it.entity]?.attributes?.friendly_name ?? it.entity);
    const bs = items.map((it) => this._batt(it));
    const sig = JSON.stringify([ks, names, bs, !!this._hass?.themes?.darkMode]);
    if (sig === this._sig) return; this._sig = sig;
    const o = ks.filter((k) => k === "open").length, m = ks.filter((k) => k === "mute").length;
    const pl = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;
    if (c.summary) {
      const txt = !o && !m ? `Tout est fermé · ${pl(items.length, "ouverture")} surveillée${items.length > 1 ? "s" : ""}` : [o ? pl(o, "ouverture") : "", m ? `${pl(m, "capteur")} muet${m > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ");
      const who = names.filter((_, i) => ks[i] === "open").join(", ");
      e.innerHTML = `<span class="dot ${o || m ? "warn" : ""}"><ha-icon icon="${o || m ? "mdi:alert-circle-outline" : "mdi:check"}"></ha-icon></span><span>${txt}</span><span class="who">${who}</span>`;
      return;
    }
    const badge = m ? ["Capteur muet", "bad"] : o ? [pl(o, "ouvert"), "warn"] : [c.closed_label ?? "Tout fermé", "ok"];
    const head = c.title === false ? "" : `<div class="gh">${c.icon ? `<ha-icon icon="${c.icon}"></ha-icon>` : ""}<span>${c.title ?? ""}</span><span class="badge ${badge[1]}">${badge[0]}</span></div>`;
    const L = { ok: "Fermé", open: "Ouvert", mute: "Indisponible" };
    e.innerHTML = head + `<div class="grid">${items.map((it, i) => `<button class="t ${ks[i]}" data-e="${it.entity}">${bs[i] ? `<i class="led ${bs[i].color ? "on" : ""}" style="--led:${bs[i].color || "#999"}" title="${bs[i].label}"></i>` : ""}<span class="w"><ha-icon icon="${this._icons(it)[ks[i]]}"></ha-icon></span><span class="tx"><div class="n">${names[i]}</div><div class="s">${L[ks[i]]}</div></span></button>`).join("")}</div>`;
  }
}
customElements.define("neumorphic-openings-card", NeumorphicOpeningsCard);
window.customCards.push({ type: "neumorphic-openings-card", name: "Ouvertures neumorphiques", description: "État des fenêtres, portes, Velux : tuiles fermé / ouvert / capteur muet, ou bandeau de synthèse.", preview: false });

// Option commune « value_color » : couleur du texte à l'intérieur des jauges (par défaut blanc en clair, encre verte foncée en sombre)
for (const C of [NeumorphicSliderCard, NeumorphicCoverCard, NeumorphicDishwasherCard, NeumorphicFreezerCard, NeumorphicWasherCard, NeumorphicChargerCard, NeumorphicVehicleCard]) {
  const base = C.prototype.setConfig;
  C.prototype.setConfig = function (config) {
    base.call(this, config);
    if (config && config.value_color) this.style.setProperty("--nm-gauge-ink", config.value_color);
    else this.style.removeProperty("--nm-gauge-ink");
  };
  // Texte dans les jauges : blanc en thème clair (sur violet), encre verte foncée en thème sombre (sur menthe)
  const d = Object.getOwnPropertyDescriptor(C.prototype, "hass");
  if (d && d.set) {
    Object.defineProperty(C.prototype, "hass", {
      configurable: true,
      get: d.get,
      set(h) {
        const dark = !!(h && h.themes && h.themes.darkMode);
        this.style.setProperty("--nm-gi", dark ? "#0f3a2c" : "#ffffff");
        this.style.setProperty("--nm-gi-sh", dark ? "0 1px 0 rgba(255,255,255,.28)" : "0 1px 0 rgba(0,0,0,.22)");
        d.set.call(this, h);
      },
    });
  }
}

console.info("%c NEUMORPHIC-CARDS %c 0.29.3 ", "color:#fff;background:#3fb98f;font-weight:700", "color:#3fb98f");

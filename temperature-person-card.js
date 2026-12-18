/**
 * Temperature Person Card for Home Assistant
 *
 * A hand-drawn SVG girl who dresses for the outdoor temperature, with a mercury
 * thermometer and optional rain and wind (umbrella, rain boots, flying hair, leaves, snow).
 *
 * Languages: English, Czech (auto-detected from Home Assistant, or set `language`).
 * License: MIT
 * Created by a human together with an AI assistant (Claude, by Anthropic).
 */

const CARD_VERSION = "1.0.0";

const I18N = {
  en: {
    locale: "en-US", name: "Outside", rain: "Rain", wind: "Wind",
    unknown: "Temperature unavailable", freezing: "Freezing cold", winter: "Winter clothes",
    jacket: "Jacket", hoodie: "Hoodie", light: "Light clothes", summer: "Summer clothes", heat: "Go for a swim!"
  },
  cs: {
    locale: "cs-CZ", name: "Venku", rain: "Déšť", wind: "Vítr",
    unknown: "Teplota není dostupná", freezing: "Pořádná zima", winter: "Zimní oblečení",
    jacket: "Bunda", hoodie: "Mikina", light: "Lehké oblečení", summer: "Letní oblečení", heat: "Do vody!"
  }
};

class TemperaturePersonCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._lastKey = null;
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("temperature-person: please set `entity`, e.g. sensor.outdoor_temperature");
    }
    this._config = {
      show_temperature: true,
      cold: -10,
      chilly: 0,
      cool: 8,
      mild: 15,
      warm: 22,
      hot: 28,
      // optional: rain (mm/h) and wind (m/s) – without these entities the card works as a plain temperature card
      language: "auto",    // auto | en | cs
      max_width: 220,       // px
      rain_light: 0.1,      // drizzle starts here (mm/h)
      rain_moderate: 1,     // rain (umbrella, rain boots)
      rain_heavy: 4,        // heavy rain
      wind_fresh: 5,        // m/s – fresh wind
      wind_strong: 10,      // m/s – strong wind
      show_weather_text: true,
      ...config
    };
    this._lastKey = null;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  // active translation: `language` option, else the Home Assistant UI language, else English
  _t() {
    const cfg = this._config && this._config.language;
    const l = String(cfg && cfg !== "auto" ? cfg : (this._hass?.locale?.language || this._hass?.language || "en"))
      .toLowerCase().slice(0, 2);
    return I18N[l] || I18N.en;
  }

  getCardSize() {
    return 7;
  }

  _render() {
    if (!this._config || !this._hass) return;

    const raw = this._hass.states[this._config.entity]?.state;
    // redraw only when a watched entity (temperature, rain, wind) or the language changes
    const st = id => (id ? this._hass.states[id] : undefined);
    const key = [
      this._t().locale,
      raw,
      st(this._config.wind_entity)?.state, st(this._config.wind_entity)?.attributes?.unit_of_measurement,
      st(this._config.rain_entity)?.state, st(this._config.rain_entity)?.attributes?.unit_of_measurement
    ].map(String).join("|");
    if (key === this._lastKey) return;
    this._lastKey = key;

    const value = Number(raw);
    const valid = raw !== undefined && raw !== "" && raw !== "unknown" &&
      raw !== "unavailable" && Number.isFinite(value);

    const c = this._config;
    const t = this._t();
    const name = c.name ?? t.name;
    let outfit, description;

    if (!valid) {
      outfit = "unknown"; description = t.unknown;
    } else if (value < c.cold) {
      outfit = "freezing"; description = t.freezing;
    } else if (value < c.chilly) {
      outfit = "winter"; description = t.winter;
    } else if (value < c.cool) {
      outfit = "jacket"; description = t.jacket;
    } else if (value < c.mild) {
      outfit = "hoodie"; description = t.hoodie;
    } else if (value < c.warm) {
      outfit = "light"; description = t.light;
    } else if (value < c.hot) {
      outfit = "summer"; description = t.summer;
    } else {
      outfit = "heat"; description = t.heat;
    }

    const wx = this._weather(valid ? value : null, t);
    // reserve room above the head for the umbrella, but only when rain/wind entities are configured
    const top = (c.rain_entity || c.wind_entity) ? 72 : 0;

    // shrink the description if needed so the longest line fits into the left column
    const descLines = this._lines(description);
    const descSize = Math.min(30, Math.floor(168 / (0.56 * Math.max(...descLines.map(l => l.length)))));

    const tempText = valid ? `${value.toLocaleString(t.locale, {
      maximumFractionDigits: 1
    })} °C` : "—";

    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; }
        ha-card {
          max-width: ${Number(c.max_width) || 220}px; /* card width, set with max_width */
          margin: 0 auto;
          display:block; box-sizing:border-box; overflow:hidden; padding:12px;
          color:var(--primary-text-color);
          background:var(--ha-card-background, var(--card-background-color));
        }
        .layout { display:block; width:100%; max-width:480px; height:auto; margin:0 auto; }
        .temperature { font-size:42px; font-weight:700; fill:var(--primary-text-color); }
        .description { font-size:30px; fill:var(--secondary-text-color); }
        .detail { font-size:24px; fill:var(--secondary-text-color); }
        .fall { animation: fall var(--d,1s) linear infinite; }
        @keyframes fall { to { transform: translateY(128px); } }
        .gust { animation: gust var(--d,1.6s) linear infinite; }
        @keyframes gust { to { stroke-dashoffset: -150; } }
        .fly { animation: fly var(--d,5s) linear infinite; }
        @keyframes fly { from { transform: translateX(-40px); } to { transform: translateX(480px); } }
        .spin { transform-box: fill-box; transform-origin: center; animation: spin 1.1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { .fall, .gust, .fly, .spin { animation: none; } }
      </style>
      <ha-card>
        <svg class="layout" viewBox="0 ${-top} 440 ${428 + top}" role="img"
             aria-label="${this._escape([`${name}: ${tempText}`, description, ...wx.details].join(", "))}">
          ${c.show_temperature ? `<text class="temperature" x="87" y="72" text-anchor="middle">${tempText}</text>` : ""}
          ${descLines.map((line, i) =>
            `<text class="description" style="font-size:${descSize}px" x="87" y="${108 + i * 25}" text-anchor="middle">${this._escape(line)}</text>`
          ).join("")}
          ${c.show_weather_text ? this._details(wx) : ""}
          ${this._weatherBack(wx)}
          ${this._figure(outfit, description, wx)}
          ${this._weatherFront(wx)}
          <g transform="translate(40 0)">${this._thermometer(valid ? value : null)}</g>
        </svg>
      </ha-card>
    `;
  }

  // wrap the description so it fits the left column
  _lines(text) {
    return text.split(" ").reduce((lines, word) => {
      const last = lines[lines.length - 1];
      if (last && `${last} ${word}`.length <= 14) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
      return lines;
    }, []);
  }

  // reads rain (→ mm/h) and wind (→ m/s); a missing or unavailable entity simply counts as "nothing"
  _weather(temp, t) {
    const c = this._config;
    const read = id => {
      if (!id) return null;
      const s = this._hass.states[id];
      if (!s || s.state === "" || s.state === "unknown" || s.state === "unavailable") return null;
      const v = Number(s.state);
      if (!Number.isFinite(v)) return null;
      return { v, unit: String(s.attributes?.unit_of_measurement || "") };
    };
    const fmt = (v, d = 1) => v.toLocaleString(t.locale, { maximumFractionDigits: d });

    let wind = null, rain = null;
    const details = [];

    const w = read(c.wind_entity);
    if (w) {
      const unit = String(c.wind_unit || w.unit).toLowerCase().replace(/\s/g, "");
      const k = { "km/h": 1 / 3.6, "kmh": 1 / 3.6, "mph": 0.44704, "kn": 0.514444, "kt": 0.514444,
                  "knots": 0.514444, "ft/s": 0.3048 }[unit] ?? 1;
      wind = Math.max(0, w.v * k);
      details.push(`${t.wind} ${fmt(w.v)} ${w.unit || "m/s"}`);
    }
    const r = read(c.rain_entity);
    if (r) {
      const unit = String(c.rain_unit || r.unit).toLowerCase().replace(/\s/g, "");
      const k = { "in/h": 25.4, "in/hr": 25.4, "inch/h": 25.4 }[unit] ?? 1;
      rain = Math.max(0, r.v * k);
      details.unshift(`${t.rain} ${fmt(r.v, r.v < 1 ? 2 : 1)} ${r.unit || "mm/h"}`);
    }

    const rainLevel = rain === null ? 0 : rain >= c.rain_heavy ? 3 : rain >= c.rain_moderate ? 2 : rain >= c.rain_light ? 1 : 0;
    const windLevel = wind === null ? 0 : wind >= c.wind_strong ? 2 : wind >= c.wind_fresh ? 1 : 0;
    const calm = !!(typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);

    return { rain, wind, rainLevel, windLevel, snow: temp !== null && temp <= 0, details, calm };
  }

  // rain and wind values under the description in the left column
  _details(wx) {
    return wx.details.map((t, i) =>
      `<text class="detail" x="87" y="${182 + i * 28}" text-anchor="middle">${this._escape(t)}</text>`).join("");
  }

  // the figure's right hand (where the umbrella handle goes)
  get _hand() { return { x: 340, y: 258 }; }

  // deterministic random generator (drops don't jump around on every redraw)
  _rand(seed) {
    let s = seed >>> 0;
    return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  }

  // layer behind the figure: puddle, wind, umbrella
  _weatherBack(wx) {
    const HAND = this._hand;
    let out = "";
    const O = `stroke="#3d2314" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

    // puddle (or snow) under the feet
    if (wx.rainLevel >= 2) {
      out += wx.snow
        ? `<ellipse cx="276" cy="424" rx="82" ry="10" fill="#fff" stroke="#cfe4f5" stroke-width="2"/>`
        : `<ellipse cx="276" cy="424" rx="${wx.rainLevel === 3 ? 92 : 76}" ry="11" fill="#7fbfe8" opacity="0.55"/>
           <ellipse cx="250" cy="424" rx="16" ry="3.5" fill="none" stroke="#fff" stroke-width="2" opacity="0.7"/>
           <ellipse cx="310" cy="426" rx="11" ry="2.5" fill="none" stroke="#fff" stroke-width="2" opacity="0.7"/>`;
    }

    // wind gusts
    if (wx.windLevel) {
      const ys = wx.windLevel === 2 ? [255, 295, 335, 375, 410] : [275, 335, 395];
      ys.forEach((y, i) => {
        out += `<path class="gust" style="--d:${wx.windLevel === 2 ? 0.9 : 1.8}s; animation-delay:-${(i * 0.37).toFixed(2)}s"
          d="M6 ${y} q45 -16 90 0 t90 0 t90 0 t90 0" fill="none" stroke="var(--secondary-text-color, #666)"
          stroke-width="${wx.windLevel === 2 ? 3.5 : 2.5}" stroke-linecap="round" stroke-dasharray="90 60" opacity="0.5"/>`;
      });
    }

    // umbrella: held in the right hand, turned inside out in strong wind
    if (wx.rainLevel >= 2) {
      const col = "#e8605a";
      if (wx.windLevel === 2) {
        out += `<g transform="translate(325 -26) rotate(-25)">
          <path d="M-62 -8 C-52 44 -24 56 0 56 C24 56 52 44 62 -8 Q41 -2 31 -8 Q15 -2 0 -8 Q-15 -2 -31 -8 Q-41 -2 -62 -8Z" fill="${col}" ${O}/>
          <path d="M0 56 L-31 -8 M0 56 L0 -8 M0 56 L31 -8" stroke="#3d2314" stroke-width="1.5" opacity="0.5" fill="none"/>
          <path d="M0 56 V108 q0 14 -13 14" fill="none" stroke="#3d2314" stroke-width="4" stroke-linecap="round"/>
        </g>`;
      } else {
        const tilt = 0;
        // the figure holds the umbrella in her right hand (HAND), the canopy sits above and to the right of her head
        out += `<g transform="rotate(${tilt} ${HAND.x} ${HAND.y})"><g transform="translate(55 0)">
          <path d="M271 -62 V-71" stroke="#3d2314" stroke-width="4" stroke-linecap="round"/>
          <path d="M171 -4 C190 -48 240 -62 271 -62 C302 -62 352 -48 371 -4 Q346 -14 321 -4 Q296 -14 271 -4 Q246 -14 221 -4 Q196 -14 171 -4Z" fill="${col}" ${O}/>
          <path d="M271 -62 L171 -4 M271 -62 L221 -4 M271 -62 L271 -4 M271 -62 L321 -4 M271 -62 L371 -4" stroke="#3d2314" stroke-width="1.5" opacity="0.4" fill="none"/>
        </g></g>`;
      }
    }
    return out;
  }

  // layer in front of the figure: falling rain / snow and flying leaves
  _weatherFront(wx) {
    let out = "";

    // umbrella shaft in front of the figure, the fist grips it
    if (wx.rainLevel >= 2 && wx.windLevel < 2) {
      const H = this._hand, tilt = 0;
      out += `<g transform="rotate(${tilt} ${H.x} ${H.y})">
        <path d="M326 -4 L${H.x} ${H.y + 6}" stroke="#3d2314" stroke-width="4" stroke-linecap="round"/>
        <circle cx="${H.x - 1}" cy="${H.y - 2}" r="8" fill="#fac596" stroke="#3d2314" stroke-width="3"/>
        <path d="M${H.x - 6} ${H.y - 5} h10 M${H.x - 6} ${H.y - 1} h10" stroke="#d98a5c" stroke-width="2" stroke-linecap="round"/>
      </g>`;
    }
    const P = 128;           // height of the repeating tile, must match @keyframes fall
    const k = Math.min(0.45, (wx.wind || 0) * 0.05);   // rain slant follows the wind

    if (wx.rainLevel) {
      const lvl = wx.rainLevel;
      const rnd = this._rand(11);
      const per = wx.snow ? [0, 6, 12, 20][lvl] : [0, 6, 14, 24][lvl];
      const proto = Array.from({ length: per }, () => ({ x: 8 + rnd() * 377, y: rnd() * P, r: 2.4 + rnd() * 1.8 }));
      let shapes = "";
      for (let t = 0; t < 6; t++) {
        for (const p of proto) {
          const y = -72 - P + t * P + p.y;
          if (wx.snow) {
            shapes += `<circle cx="${p.x.toFixed(1)}" cy="${y.toFixed(1)}" r="${p.r.toFixed(1)}" fill="#fff" stroke="#9fc3e6" stroke-width="0.8"/>`;
          } else {
            const len = [0, 14, 18, 24][lvl];
            shapes += `<path d="M${p.x.toFixed(1)} ${y.toFixed(1)} l${(k * len).toFixed(1)} ${len}"/>`;
          }
        }
      }
      const dur = wx.snow ? [0, 6, 5, 4][lvl] : [0, 1.6, 1.0, 0.7][lvl];
      // mask: dry under the umbrella, text on the left and thermometer on the right stay clean
      const dry = (lvl >= 2 && wx.windLevel < 2)
        ? `<polygon points="${226 - k * 68},-72 ${426 - k * 68},-72 ${226 + k * 432 + 200},428 ${226 + k * 432},428" fill="#000"/>` : "";
      out += `
        <mask id="wxmask" maskUnits="userSpaceOnUse" x="0" y="-72" width="440" height="500">
          <rect x="0" y="-72" width="440" height="500" fill="#fff"/>
          <rect x="0" y="-72" width="176" height="${wx.details.length ? 312 : 222}" fill="#000"/>
          <rect x="385" y="-72" width="60" height="500" fill="#000"/>
          ${dry}
        </mask>
        <g mask="url(#wxmask)">
          <g class="fall" style="--d:${dur}s" ${wx.snow ? "" : `fill="none" stroke="#4f9fd8" stroke-width="${lvl === 3 ? 2.4 : 1.8}" stroke-linecap="round" opacity="0.75"`}>${shapes}</g>
        </g>`;
    }

    // leaves in strong wind
    if (wx.windLevel === 2) {
      const cols = ["#c8924e", "#d98a2b", "#8aa84a", "#b5532f"];
      [[225, 5.2, 0], [300, 6.4, 2.1], [350, 4.6, 3.3], [180, 7.2, 4.4]].forEach(([y, d, delay], i) => {
        out += `<g class="fly" style="--d:${d}s; animation-delay:-${delay}s"><g transform="translate(0 ${y}) rotate(${i * 40 - 30})">
          <g class="spin" style="animation-duration:${(0.9 + i * 0.25).toFixed(2)}s">
            <path d="M0 0 C6 -9 17 -9 24 0 C17 9 6 9 0 0Z" fill="${cols[i]}" stroke="#3d2314" stroke-width="1.5"/>
            <path d="M0 0 H24" stroke="#3d2314" stroke-width="1" opacity="0.6"/>
          </g></g></g>`;
      });
    }
    return out;
  }

  // mercury thermometer with a -10 to +30 °C scale
  _thermometer(value) {
    const MIN = -10, MAX = 30, BOTTOM = 372, TOP = 32;
    const y = t => BOTTOM - (Math.min(MAX, Math.max(MIN, t)) - MIN) / (MAX - MIN) * (BOTTOM - TOP);
    const color = value === null ? "#9a9a9a" : value < 0 ? "#2f7de1" : "#e0393e";

    let scale = "";
    for (let t = MIN; t <= MAX; t += 5) {
      const major = t % 10 === 0;
      scale += `<path d="M370 ${y(t)} h${major ? 10 : 6}" stroke="var(--secondary-text-color, #666)" stroke-width="${t === 0 ? 2.5 : 1.5}"/>`;
      if (major) {
        scale += `<text x="398" y="${y(t) + 4}" text-anchor="end" font-size="12" font-weight="${t === 0 ? 700 : 400}" fill="var(--secondary-text-color, #666)">${t}</text>`;
      }
    }

    return `
      <g>
        <path d="M348 18 a9 9 0 0 1 18 0 V386.4 a19 19 0 1 1 -18 0 Z"
              fill="rgba(160,190,210,0.18)" stroke="var(--secondary-text-color, #666)" stroke-width="2.5"/>
        ${value === null ? "" : `<rect x="352.5" y="${y(value)}" width="9" height="${404 - y(value)}" rx="4.5" fill="${color}"/>`}
        <circle cx="357" cy="404" r="14" fill="${color}"/>
        <circle cx="352" cy="399" r="4" fill="#fff" opacity="0.45"/>
        <path d="M351.5 22 V370" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity="0.5"/>
        ${scale}
      </g>`;
  }

  _figure(outfit, label, wx = { windLevel: 0, rainLevel: 0, calm: true }) {
    const is = (...list) => list.includes(outfit);
    const when = (cond, svg) => (cond ? svg : "");

    const heat = is("heat");
    const longPants = is("freezing", "winter", "jacket", "hoodie", "light", "unknown");
    const coat = is("winter", "jacket");
    const hoodie = is("hoodie");
    const tee = is("light", "summer", "unknown");

    // "head" and "body" coordinates are traced from the reference artwork
    const HEAD = `transform="translate(165 40) scale(0.1666667)"`;
    const BODY = `transform="translate(160 180) scale(0.2)"`;

    const O = `stroke="#3d2314" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"`;

    // rain boots when it rains
    const boot = wx.rainLevel >= 2 ? "#f2c230" : "#6a4a3c";

    // hair blows sideways (skew around the hair roots, sways in the wind)
    const sway = (inner) => {
      if (!wx.windLevel) return inner;
      const a = wx.windLevel === 2 ? 9 : 4;
      const anim = wx.calm ? "" :
        `<animateTransform attributeName="transform" type="skewX" values="${a};${a * 1.7};${a}" dur="${wx.windLevel === 2 ? 1.1 : 2.4}s" repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .6 1;.4 0 .6 1"/>`;
      return `<g transform="translate(0 300)"><g transform="skewX(${a})">${anim}<g transform="translate(0 -300)">${inner}</g></g></g>`;
    };

    // Sleeves: colour and length (end y)
    const longSleeves = (fill) => `
      <path fill="${fill}" ${O} d="M262 -55 C232 -38 222 15 220 70 C214 140 205 195 193 240 C170 320 130 400 103 475 Q135 500 180 490 C210 420 260 330 285 260 C300 200 310 130 312 70 Z"/>
      <path fill="${fill}" ${O} d="M642 -55 C672 -38 682 15 684 70 C690 140 699 195 711 240 C734 320 774 400 801 475 Q769 500 724 490 C694 420 644 330 619 260 C604 200 594 130 592 70 Z"/>`;
    const shortSleeves = (fill) => `
      <path fill="${fill}" ${O} d="M262 -55 C232 -38 222 15 220 70 C216 120 212 150 207 180 Q245 205 292 196 C303 150 310 110 312 70 Z"/>
      <path fill="${fill}" ${O} d="M642 -55 C672 -38 682 15 684 70 C688 120 692 150 697 180 Q659 205 612 196 C601 150 594 110 592 70 Z"/>`;

    return `
    <svg x="172" y="0" width="200" height="428" viewBox="150 36 200 432">
      <defs>
        <linearGradient id="skin" gradientUnits="userSpaceOnUse" x1="0" y1="-100" x2="0" y2="1400">
          <stop offset="0" stop-color="#fac596"/><stop offset="1" stop-color="#f5b882"/>
        </linearGradient>
        <linearGradient id="hair" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="1150">
          <stop offset="0" stop-color="#a9713f"/><stop offset="0.45" stop-color="#bf8950"/>
          <stop offset="1" stop-color="#e9bd7c"/>
        </linearGradient>
        <linearGradient id="hairBack" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="1150">
          <stop offset="0" stop-color="#84522c"/><stop offset="1" stop-color="#cf9b5e"/>
        </linearGradient>
      </defs>

      <ellipse cx="254" cy="458" rx="66" ry="9" fill="var(--divider-color, #999)" opacity="0.3"/>

      <!-- Back hair -->
      <g ${HEAD}>
        ${sway(`<path fill="url(#hairBack)" stroke="#6b3f20" stroke-width="9" stroke-linejoin="round" d="M490 62
          C370 70 290 170 245 300 C205 420 205 450 150 540 C90 640 80 690 120 730
          C160 700 150 650 175 600 C165 700 120 780 65 850 C25 900 40 960 80 985
          C60 1020 90 1070 130 1080 C130 1130 180 1170 240 1150 C215 1120 225 1100 250 1085
          C330 1140 420 1050 430 900 L600 900 C610 1060 700 1140 790 1085
          C820 1100 830 1125 800 1155 C865 1165 905 1125 895 1070 C940 1050 935 990 905 960
          C935 900 900 850 860 800 C810 730 800 690 840 620 C870 540 845 470 815 430
          C780 350 780 280 730 190 C680 100 630 90 590 92 C560 65 525 56 490 62 Z"/>
        <path fill="none" stroke="#6f4122" stroke-width="7" stroke-linecap="round" opacity="0.55" d="
          M250 620 C250 760 190 850 160 930 M330 660 C350 800 300 930 260 1020
          M765 640 C750 780 820 880 850 960 M690 660 C670 810 720 950 770 1030"/>`)}
      </g>

      <g ${BODY}>
        ${when(!longPants, `
        <!-- Legs -->
        <path fill="url(#skin)" ${O} d="M268 505 C255 560 262 640 282 720 C298 790 318 830 320 885
          C310 940 298 985 308 1060 C318 1140 352 1210 348 1275 C340 1320 290 1360 260 1390
          C245 1420 275 1425 300 1422 C330 1430 370 1420 385 1405 C405 1395 428 1385 425 1360
          C410 1320 415 1300 420 1270 C430 1200 440 1110 437 1040 C435 980 420 950 428 890
          C430 830 445 760 448 690 L452 560 L466 560 L470 690 C478 780 492 840 496 890
          C505 960 492 990 495 1050 C500 1130 530 1200 535 1270 C540 1300 538 1330 528 1365
          C525 1390 540 1400 558 1405 C570 1420 615 1430 645 1422 C670 1425 690 1410 670 1385
          C645 1355 605 1320 602 1275 C598 1210 622 1140 630 1060 C638 985 620 940 604 885
          C598 830 615 790 625 720 C645 640 655 560 640 505 C560 470 350 470 268 505 Z"/>
        <path fill="none" stroke="#c9784a" stroke-width="7" stroke-linecap="round" d="M346 898 q4 14 14 18 M408 898 q-4 14 -14 18 M517 898 q4 14 14 18 M580 898 q-4 14 -14 18"/>
        <path fill="none" stroke="#3d2314" stroke-width="6" stroke-linecap="round" d="M282 1400 l6 16 M308 1397 l4 20 M335 1395 l2 20 M615 1395 l-2 20 M642 1397 l-4 20 M668 1400 l-6 14"/>`)}

        <!-- Arms and torso in one outline -->
        <path fill="url(#skin)" ${O} d="M404 -150 L408 -100 C385 -75 330 -70 285 -55
          C245 -40 232 10 230 60 C225 140 215 190 205 240 C185 310 140 390 115 460
          C85 495 75 540 80 570 C88 610 130 615 150 595 C175 570 180 540 180 500
          C190 460 215 420 245 370 C270 325 285 290 298 215
          C310 240 325 255 332 270 C335 330 305 390 285 435 C270 465 265 490 268 520
          C330 545 420 555 448 557 L466 557 C500 553 590 540 640 520
          C640 480 630 460 620 440 C600 390 575 340 572 280 C578 250 595 230 606 215
          C619 290 634 325 659 370 C689 420 714 460 724 500 C724 540 729 570 754 595
          C774 615 816 610 824 570 C829 540 819 495 789 460 C764 390 719 310 699 240
          C689 190 679 140 674 60 C672 10 659 -40 619 -55 C574 -70 525 -75 502 -100 L504 -150 Z"/>
        ${when(!longPants, `<path fill="url(#skin)" d="M276 490 L630 490 L638 540 L560 575 L466 552 L448 552 L350 575 L268 540Z"/>`)}
        <path fill="none" stroke="#3d2314" stroke-width="7" stroke-linecap="round" d="M140 535 q-16 28 -4 48 M764 535 q16 28 4 48"/>
        <path fill="none" stroke="#d98a5c" stroke-width="7" stroke-linecap="round" d="M340 -20 q35 2 65 14 M565 -20 q-35 2 -65 14"/>
        <path fill="#d98a5c" d="M452 366 q12 14 6 24 q-4 8 -10 0 q-4 -12 4 -24Z"/>
        <path fill="#e0935f" opacity="0.6" d="M408 -108 Q454 -78 500 -108 L500 -125 L408 -125Z"/>

        ${when(heat, `
        <!-- Bikini -->
        <g fill="#ee5f98" stroke="#6e1438" stroke-width="10" stroke-linejoin="round" stroke-linecap="round">
          <path d="M355 5 C335 40 300 85 297 120 C292 165 315 180 350 183 C385 187 425 180 443 165 C420 120 385 50 355 5Z"/>
          <path d="M548 8 C568 42 603 85 606 120 C611 165 588 180 553 183 C518 187 482 180 465 165 C485 120 518 52 548 8Z"/>
          <rect x="439" y="150" width="30" height="28" rx="10"/>
          <path d="M278 440 C350 478 420 484 455 482 C500 484 570 470 626 440 C580 480 520 520 480 568 Q462 578 440 568 C400 510 340 475 278 440Z"/>
        </g>
        <g fill="none" stroke="#a81d55" stroke-width="10" stroke-linecap="round">
          <path d="M355 5 C372 -40 388 -85 392 -112 M548 8 C530 -40 514 -85 510 -112"/>
          <path d="M392 -112 C350 -135 355 -95 392 -100 M510 -112 C552 -135 547 -95 510 -100"/>
          <path d="M278 440 C230 440 200 500 222 512 C245 520 265 475 278 440 C255 480 215 560 232 572 C255 582 268 500 278 440 C292 480 312 535 290 538 C270 535 275 480 278 440 C280 500 290 575 268 580 C250 575 268 490 278 440"/>
          <path d="M626 440 C674 440 704 500 682 512 C659 520 639 475 626 440 C649 480 689 560 672 572 C649 582 636 500 626 440 C612 480 592 535 614 538 C634 535 629 480 626 440 C624 500 614 575 636 580 C654 575 636 490 626 440"/>
        </g>`)}

        ${when(longPants, `
        <path fill="#46618a" ${O} d="M305 385 Q454 410 600 385 C625 430 650 480 652 530 C660 640 628 740 620 860
          C625 940 645 1000 630 1100 L605 1300 L525 1300 C515 1180 488 1060 482 960 C480 850 465 700 459 600
          C453 700 440 850 438 960 C432 1060 405 1180 395 1300 L343 1300 L305 1100
          C290 1000 310 940 312 860 C300 740 252 640 256 530 C258 480 280 430 305 385Z"/>
        <path fill="none" stroke="#2f4566" stroke-width="7" d="M309 420 Q454 445 597 420 M456 440 L458 570"/>`)}

        ${when(is("summer"), `
        <path fill="#5e8f78" ${O} d="M305 385 Q454 410 600 385 C625 430 650 480 652 540 L655 660 Q565 685 485 665 L459 590 L432 665 Q350 685 260 660 L256 530 C258 480 280 430 305 385Z"/>`)}

        ${when(!heat, `
        <!-- Shoes -->
        <path fill="${boot}" ${O} d="M345 1260 Q385 1280 422 1262 C412 1300 415 1330 430 1360 C440 1400 410 1420 370 1420 C330 1440 250 1435 248 1405 C245 1370 340 1340 345 1260Z"/>
        <path fill="${boot}" ${O} d="M603 1260 Q565 1280 528 1262 C538 1300 535 1330 522 1360 C512 1400 540 1420 582 1420 C622 1440 695 1435 690 1405 C680 1365 608 1340 603 1260Z"/>`)}

        ${when(tee, `
        <path fill="#f4efe2" ${O} d="M404 -90 C385 -70 320 -68 275 -50 L292 80 C300 180 325 240 335 270 C335 330 315 380 300 420 Q454 450 606 420 C590 370 568 330 570 275 C580 230 610 180 612 80 L629 -50 C584 -68 519 -70 502 -90 Q454 -20 404 -90Z"/>
        ${shortSleeves("#f4efe2")}`)}

        ${when(hoodie, `
        <path fill="#e0924f" ${O} d="M404 -100 C385 -75 320 -70 265 -50 L285 80 C300 180 310 250 310 300 L270 470 Q454 505 638 470 L596 300 C595 250 608 180 620 80 L639 -50 C584 -70 525 -75 502 -100 Q454 -40 404 -100Z"/>
        ${longSleeves("#e0924f")}
        <path fill="none" stroke="#f6c99a" stroke-width="14" d="M395 -95 Q400 0 454 20 Q508 0 512 -95"/>
        <path fill="none" stroke="#3d2314" stroke-width="8" stroke-linecap="round" d="M425 10 L420 120 M483 10 L488 120 M360 400 L385 300 L523 300 L548 400"/>`)}

        ${when(coat, `
        <path fill="#3f86ad" ${O} d="M404 -105 C385 -80 320 -75 260 -52 L280 80 C290 180 310 250 310 300 L255 540 Q454 580 655 540 L598 300 C595 250 618 180 628 80 L645 -52 C584 -75 525 -80 502 -105 Q454 -50 404 -105Z"/>
        ${longSleeves("#3f86ad")}
        <path fill="none" stroke="#e4edf0" stroke-width="14" stroke-linecap="round" d="M454 -50 L454 545 M320 340 L385 365 M523 365 L590 340"/>`)}

        ${when(is("freezing"), `
        <path fill="#6b4c8f" ${O} d="M404 -105 C385 -80 320 -75 250 -50 L265 80 C270 180 290 250 290 300 C270 420 225 560 215 900 Q454 945 693 900 C683 560 638 420 618 300 C618 250 638 180 643 80 L655 -50 C585 -75 525 -80 502 -105 Q454 -50 404 -105Z"/>
        ${longSleeves("#6b4c8f")}
        <path fill="none" stroke="#4d346b" stroke-width="10" stroke-linecap="round" d="M285 180 Q454 205 623 180 M290 310 Q454 335 618 310 M260 440 Q454 470 648 440 M238 580 Q454 612 670 580 M225 730 Q454 765 683 730"/>
        <path fill="none" stroke="#e8dff2" stroke-width="12" stroke-linecap="round" d="M454 -40 L454 910"/>
        <path fill="#eee9df" ${O} d="M216 865 Q454 912 692 865 L694 915 Q454 965 214 915Z"/>`)}

        ${when(is("freezing", "winter"), `
        <path fill="#d0473f" ${O} d="M495 -55 L570 -40 L560 190 L490 180Z"/>
        <path fill="#d0473f" ${O} d="M375 -125 Q454 -75 533 -125 L560 -55 Q454 10 348 -55Z"/>`)}

        ${when(is("freezing"), `
        <path fill="#d0473f" ${O} d="M103 465 Q140 490 182 480 C190 540 180 600 135 612 C90 620 65 580 78 535 C85 505 95 480 103 465Z"/>
        <path fill="#d0473f" ${O} d="M801 465 Q764 490 722 480 C714 540 724 600 769 612 C814 620 839 580 826 535 C819 505 809 480 801 465Z"/>`)}
      </g>

      <!-- Head -->
      <g ${HEAD}>
        <path fill="#fac596" stroke="#3d2314" stroke-width="13" stroke-linejoin="round" d="M300 420 C250 395 225 430 243 480 C255 525 285 540 310 535 C345 610 440 662 510 662 C580 662 660 610 700 535 C725 540 752 525 765 480 C782 430 755 395 710 420 C720 250 620 140 505 140 C385 140 290 250 300 420Z"/>
        <path fill="none" stroke="#d98a5c" stroke-width="10" stroke-linecap="round" d="M268 440 q30 10 30 55 M740 440 q-30 10 -30 55"/>
        <ellipse cx="370" cy="525" rx="48" ry="25" fill="#f08a78" opacity="0.45"/>
        <ellipse cx="648" cy="525" rx="48" ry="25" fill="#f08a78" opacity="0.45"/>
        <circle cx="293" cy="521" r="13" fill="#fff" stroke="#b9a89c" stroke-width="4"/>
        <circle cx="716" cy="519" r="13" fill="#fff" stroke="#b9a89c" stroke-width="4"/>
        <g fill="none" stroke="#3d2314" stroke-linecap="round" stroke-linejoin="round">
          <path stroke-width="14" d="M385 345 Q410 328 442 344 M568 343 Q605 322 650 346"/>
          <path stroke-width="12" d="M497 455 C490 475 472 500 482 508 Q488 515 502 512"/>
          <path stroke-width="14" d="M457 545 C475 585 535 588 560 543"/>
        </g>
        ${when(!heat, `
        <g fill="#3d2314"><ellipse cx="408" cy="425" rx="23" ry="28"/><ellipse cx="610" cy="423" rx="23" ry="28"/></g>
        <g fill="#fff"><circle cx="400" cy="414" r="8"/><circle cx="602" cy="412" r="8"/></g>`)}
      </g>

      <!-- Front hair -->
      <g ${HEAD}>
        ${sway(`<g fill="url(#hair)" stroke="#6b3f20" stroke-width="9" stroke-linejoin="round">
          <path d="M590 92 C540 60 470 50 405 85 C300 140 245 250 215 370 C195 450 170 500 130 560
            C85 630 75 690 115 725 C100 670 125 620 160 580 C140 660 100 720 70 780 C30 850 25 920 75 975
            C55 900 95 850 135 800 C175 750 190 690 185 630 C200 540 235 500 270 450
            C290 410 305 385 325 370 C420 340 500 280 545 210 C565 185 590 150 590 92Z"/>
          <path d="M590 92 C640 85 685 115 715 170 C770 260 780 350 800 420 C820 490 860 540 850 620
            C840 700 800 710 830 770 C860 830 920 870 915 950 C912 990 890 1010 870 1020
            C885 940 850 900 815 860 C760 800 750 730 765 660 C785 590 780 540 750 480
            C730 420 715 400 700 370 C640 300 600 240 580 180 C570 150 575 110 590 92Z"/>
        </g>
        <g fill="none" stroke-linecap="round">
          <path stroke="#8a5530" stroke-width="7" d="M545 100 C480 110 350 230 290 390 M520 140 C500 220 420 310 340 355 M615 130 C640 230 690 290 735 390 M210 520 C190 650 110 750 75 840 M790 560 C810 660 760 700 800 790"/>
          <path stroke="#f0c68a" stroke-width="16" opacity="0.65" d="M470 105 C390 140 320 220 285 300 M490 185 C450 250 400 300 350 330 M635 150 C680 190 715 250 730 300 M150 720 C110 790 70 850 72 900 M815 790 C850 840 885 880 890 930"/>
        </g>`)}

        ${when(heat, `
        <!-- Sunglasses -->
        <g>
          <path fill="none" stroke="#3b2c25" stroke-width="18" stroke-linecap="round" d="M325 402 L285 415 M695 400 L732 412 M483 398 Q510 385 537 397"/>
          <g fill="#2a1c15" stroke="#4a3830" stroke-width="15" stroke-linejoin="round">
            <path d="M330 385 Q405 365 480 385 Q490 395 480 440 Q470 495 420 497 L370 495 Q338 485 330 440 Q320 395 330 385Z"/>
            <path d="M537 383 Q612 363 687 383 Q695 393 687 438 Q678 490 645 493 L595 495 Q545 490 537 440 Q528 393 537 383Z"/>
          </g>
          <path fill="#fff" opacity="0.4" d="M350 395 L385 390 L345 445Z M560 393 L595 388 L555 443Z"/>
        </g>`)}

        ${when(is("freezing", "winter"), `
        <path fill="#3f86ad" stroke="#3d2314" stroke-width="12" stroke-linejoin="round" d="M262 290 C255 120 380 30 505 30 C640 30 765 120 752 290 Q505 190 262 290Z"/>
        <path fill="#eee9df" stroke="#3d2314" stroke-width="12" stroke-linejoin="round" d="M250 255 Q505 155 765 255 L760 335 Q505 240 256 335Z"/>
        <circle cx="505" cy="45" r="48" fill="#eee9df" stroke="#3d2314" stroke-width="12"/>`)}
      </g>
    </svg>`;
  }

  _escape(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  static getStubConfig() { return { entity: "sensor.outdoor_temperature" }; }
}

customElements.define("temperature-person", TemperaturePersonCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "temperature-person",
  name: "Temperature Person",
  description: "A hand-drawn girl who dresses for the outdoor temperature, with optional rain and wind.",
  preview: true,
  documentationURL: "https://github.com/tomthewolfx/temperature-person-card"
});

console.info(`%c TEMPERATURE-PERSON-CARD %c v${CARD_VERSION} `, "color:#fff;background:#3f86ad;font-weight:700", "color:#3f86ad;background:#fff;font-weight:700");

/* Plotly defaults from the design tokens, shared by every chart.
 *
 * Load it after Plotly and before the page script. It reads the tokens in
 * static/css/tokens.css when called, so a theme change needs no edits here.
 *
 *   Outpost.chartTheme.tokens()          -> { font, mono, text, secondary, muted, grid,
 *                                             axis, surface, raised, border, series[] }
 *   Outpost.chartTheme.layout(overrides) -> layout: transparent background, faint grid,
 *                                           no tick marks, Inter, styled hover label,
 *                                           rounded bars. overrides are merged in
 *                                           (xaxis, yaxis and yaxis2 key by key)
 *   Outpost.chartTheme.axis(overrides)   -> one axis with the same defaults
 *   Outpost.chartTheme.config(overrides) -> { displayModeBar: false, displaylogo: false,
 *                                             responsive: true }
 *   Outpost.chartTheme.color(i)          -> series color i (0-based). The first is
 *                                           --chart-series-1; each next hue steps
 *                                           by the golden angle, so a long list
 *                                           of devices stays spread around the wheel
 *   Outpost.chartTheme.fade(color, a)    -> the color at opacity a, as rgba()
 */
(function () {
  "use strict";

  function tokens() {
    const style = getComputedStyle(document.documentElement);
    function read(name, fallback) {
      return style.getPropertyValue(name).trim() || fallback;
    }
    const series = [];
    for (let i = 1; i <= 12; i += 1) {
      const color = style.getPropertyValue("--chart-series-" + i).trim();
      if (!color) break;
      series.push(color);
    }
    return {
      font: read("--font-ui", "sans-serif"),
      mono: read("--font-mono", "monospace"),
      text: read("--color-text", "#f1f3f5"),
      secondary: read("--color-text-secondary", "#b0b8c1"),
      muted: read("--chart-text", "#89939d"),
      grid: read("--chart-grid", "#252a2e"),
      axis: read("--chart-axis", "#303840"),
      surface: read("--color-surface", "#171c21"),
      raised: read("--chart-hover-bg", "#1d2329"),
      border: read("--color-border", "#303840"),
      series: series.length ? series : ["#e64b17"],
    };
  }

  function isObject(value) {
    return value && typeof value === "object" && !Array.isArray(value);
  }

  function merge(base, extra) {
    const out = Object.assign({}, base);
    Object.keys(extra || {}).forEach(function (key) {
      out[key] = isObject(out[key]) && isObject(extra[key]) ? merge(out[key], extra[key]) : extra[key];
    });
    return out;
  }

  function axis(overrides, t) {
    t = t || tokens();
    return merge(
      {
        showgrid: true,
        gridcolor: t.grid,
        gridwidth: 1,
        zeroline: false,
        showline: false,
        linecolor: t.axis,
        ticks: "",
        ticklen: 0,
        tickfont: { family: t.font, size: 11, color: t.muted },
        title: { font: { family: t.font, size: 12, color: t.muted }, standoff: 8 },
        automargin: true,
        fixedrange: false,
      },
      overrides
    );
  }

  function layout(overrides, t) {
    t = t || tokens();
    const extra = overrides || {};
    const base = {
      font: { family: t.font, size: 12, color: t.secondary },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
      margin: { l: 8, r: 8, t: 8, b: 8, pad: 4 },
      colorway: t.series,
      showlegend: false,
      legend: {
        orientation: "h",
        x: 0,
        y: 1.02,
        yanchor: "bottom",
        bgcolor: "rgba(0,0,0,0)",
        font: { family: t.font, size: 12, color: t.secondary },
      },
      hovermode: "x",
      hoverlabel: {
        bgcolor: t.raised,
        bordercolor: t.border,
        font: { family: t.font, size: 12, color: t.text },
        align: "left",
        namelength: -1,
      },
      bargap: 0.35,
      barcornerradius: 4,
      xaxis: axis(extra.xaxis, t),
      yaxis: axis(extra.yaxis, t),
    };
    // A right axis (yaxis2) gets the same styling when a plot uses one.
    if (extra.yaxis2) base.yaxis2 = axis(extra.yaxis2, t);
    const rest = Object.assign({}, extra);
    delete rest.xaxis;
    delete rest.yaxis;
    delete rest.yaxis2;
    return merge(base, rest);
  }

  function config(overrides) {
    return Object.assign({ displayModeBar: false, displaylogo: false, responsive: true }, overrides || {});
  }

  // Golden-angle hue walk: each step jumps 137.5 degrees, the conjugate of
  // the golden ratio. Neighbors stay far apart, and the sequence does not
  // close after a short palette. Lightness and chroma are fixed in OKLCH so
  // every hue stays above 8:1 on the dark surface.
  const GOLDEN_ANGLE = 137.507764;
  const WALK_L = 0.78;
  const WALK_C = 0.14;

  function linToSrgb(c) {
    c = Math.max(0, Math.min(1, c));
    return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  }

  function srgbToLin(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function parseHex(value) {
    const hex = String(value || "").trim().replace("#", "");
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
    const n = parseInt(hex, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function hueOf(value) {
    const rgb = parseHex(value);
    if (!rgb) return 41.4;
    const r = srgbToLin(rgb[0]);
    const g = srgbToLin(rgb[1]);
    const b = srgbToLin(rgb[2]);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    const bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360;
  }

  function oklchHex(lightness, chroma, hue) {
    const rad = hue * Math.PI / 180;
    let lo = 0;
    let hi = chroma;
    let best = [lightness, 0, 0];
    for (let step = 0; step < 16; step += 1) {
      const mid = (lo + hi) / 2;
      const lab = [lightness, mid * Math.cos(rad), mid * Math.sin(rad)];
      const rgb = oklabRgb(lab[0], lab[1], lab[2]);
      if (rgb.every(function (c) { return c >= -0.001 && c <= 1.001; })) {
        best = lab;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const rgb = oklabRgb(best[0], best[1], best[2]).map(function (c) {
      return Math.round(linToSrgb(c) * 255);
    });
    return "#" + rgb.map(function (c) {
      return Math.max(0, Math.min(255, c)).toString(16).padStart(2, "0");
    }).join("");
  }

  function oklabRgb(L, a, b) {
    const l = L + 0.3963377774 * a + 0.2158037573 * b;
    const m = L - 0.1055613458 * a - 0.0638541728 * b;
    const s = L - 0.0894841775 * a - 1.2914855480 * b;
    const l3 = l * l * l;
    const m3 = m * m * m;
    const s3 = s * s * s;
    return [
      4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
      -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
      -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3,
    ];
  }

  function color(index, t) {
    const list = (t || tokens()).series;
    const i = Math.max(0, index | 0);
    if (i === 0) return list[0];
    return oklchHex(WALK_L, WALK_C, (hueOf(list[0]) + i * GOLDEN_ANGLE) % 360);
  }

  function fade(value, alpha) {
    const hex = String(value).trim().replace("#", "");
    if (!/^[0-9a-f]{6}$/i.test(hex)) return value;
    const n = parseInt(hex, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + alpha + ")";
  }

  window.Outpost = window.Outpost || {};
  window.Outpost.chartTheme = {
    tokens: tokens,
    layout: layout,
    axis: axis,
    config: config,
    color: color,
    fade: fade,
  };
})();

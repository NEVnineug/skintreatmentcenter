// Generates the brand "skin lines" graphic — flowing parallel contour lines
// echoing the wave mark in the Skin Treat logo. Used as a CSS mask so it can be
// tinted with any brand color and cached as a single file.

const W = 1440;
const H = 640;

function catmullRom(pts) {
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

export function wavesSvg({ lines = 26, samples = 18 } = {}) {
  const paths = [];
  for (let i = 0; i < lines; i++) {
    const t = i / (lines - 1);
    const base = 120 + Math.pow(t, 0.9) * 470;
    const pts = [];
    for (let s = 0; s <= samples; s++) {
      const x = (s / samples) * (W + 80) - 40;
      const nx = x / W;
      const bump1 = Math.exp(-Math.pow((nx - 0.28) / 0.17, 2)) * (150 - t * 115);
      const bump2 = Math.exp(-Math.pow((nx - 0.82) / 0.13, 2)) * (70 - t * 50);
      const ripple = Math.sin(nx * 7 + t * 2.4) * (10 + t * 8);
      pts.push([x, base - bump1 - bump2 + ripple]);
    }
    paths.push(`<path d="${catmullRom(pts)}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#000" stroke-width="1.1">${paths.join('')}</svg>`;
}

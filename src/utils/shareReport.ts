import { isValidYmd } from '../../shared/astrologyEngine';
import type { AstrologyTradition, BirthInput, NatalChart } from '../../shared/types';
import { deduceChartScenario } from '../../shared/chartDeduction';
import { calculateVimshottariDasha } from '../../shared/vedicEngine';

export interface SharedChartPayload {
  input: BirthInput;
  tradition: AstrologyTradition;
}

export function encodeChartShareUrl(
  input: BirthInput,
  tradition: AstrologyTradition,
  baseHref: string = typeof window !== 'undefined' ? window.location.href : 'https://astrumoracle.sk17.workers.dev/',
): string {
  const payload: SharedChartPayload = {
    input: {
      name: input.name,
      date: input.date,
      time: input.time,
      city: input.city,
      latitude: input.latitude,
      longitude: input.longitude,
      timezoneOffsetHours: input.timezoneOffsetHours,
      nodeType: input.nodeType ?? 'mean',
      ayanamsaType: input.ayanamsaType ?? 'lahiri',
      topocentricMoon: input.topocentricMoon === true,
    },
    tradition,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const cleanBase = baseHref.split('#')[0];
  return `${cleanBase}#chart=${b64}`;
}

export function decodeChartShareHash(hash: string): SharedChartPayload | null {
  if (!hash || !hash.startsWith('#chart=') || hash.length > 4096) return null;
  try {
    const raw = hash.slice(7).replace(/-/g, '+').replace(/_/g, '/');
    const pad = raw.length % 4 === 0 ? raw : raw + '='.repeat(4 - (raw.length % 4));
    const binary = atob(pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<SharedChartPayload>;
    const inp = parsed?.input;
    if (!inp || typeof inp !== 'object') return null;
    if (typeof inp.date !== 'string' || !isValidYmd(inp.date)) return null;
    if (typeof inp.time !== 'string' || !/^\d{2}:\d{2}$/.test(inp.time)) return null;

    const latitude =
      typeof inp.latitude === 'number' && Number.isFinite(inp.latitude)
        ? Math.max(-89.9, Math.min(89.9, inp.latitude))
        : 28.6139;
    const longitude =
      typeof inp.longitude === 'number' && Number.isFinite(inp.longitude)
        ? Math.max(-180, Math.min(180, inp.longitude))
        : 77.209;
    const timezoneOffsetHours =
      typeof inp.timezoneOffsetHours === 'number' &&
      Number.isFinite(inp.timezoneOffsetHours) &&
      inp.timezoneOffsetHours >= -12 &&
      inp.timezoneOffsetHours <= 14
        ? inp.timezoneOffsetHours
        : 0;
    const tradition: AstrologyTradition =
      parsed.tradition === 'western' ? 'western' : 'vedic';

    return {
      input: {
        name: typeof inp.name === 'string' && inp.name.trim() ? inp.name.trim().slice(0, 80) : 'Shared Chart',
        date: inp.date,
        time: inp.time,
        city: typeof inp.city === 'string' && inp.city.trim() ? inp.city.trim().slice(0, 80) : 'Unknown',
        latitude,
        longitude,
        timezoneOffsetHours,
        nodeType: inp.nodeType === 'true' ? 'true' : 'mean',
        ayanamsaType:
          inp.ayanamsaType === 'kp' || inp.ayanamsaType === 'raman' ? inp.ayanamsaType : 'lahiri',
        topocentricMoon: inp.topocentricMoon === true,
      },
      tradition,
    };
  } catch {
    return null;
  }
}

export function downloadCosmicCardPng(chart: NatalChart, tradition: AstrologyTradition): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Obsidian backdrop
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 1200, 675);

  // Swept iridescent ribbons
  const colors = [
    'rgba(34, 211, 238, 0.35)',
    'rgba(168, 85, 247, 0.35)',
    'rgba(236, 72, 153, 0.28)',
    'rgba(245, 158, 11, 0.22)',
  ];
  for (let i = 0; i < 9; i++) {
    const x = 140 + i * 115;
    const g = ctx.createLinearGradient(x - 100, 0, x + 120, 675);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, colors[i % colors.length]);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.beginPath();
    ctx.moveTo(x - 80, 0);
    ctx.bezierCurveTo(x + 60, 220, x - 60, 450, x + 110, 675);
    ctx.lineTo(x + 155, 675);
    ctx.bezierCurveTo(x - 15, 450, x + 105, 220, x - 35, 0);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  }

  // Framing panel
  ctx.fillStyle = 'rgba(5, 6, 12, 0.84)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.fillRect(56, 56, 1088, 563);
  ctx.strokeRect(56, 56, 1088, 563);

  const sun = chart.planets.find((p) => p.planet === 'Sun')!;
  const moon = chart.planets.find((p) => p.planet === 'Moon')!;
  const isW = tradition === 'western';
  const dasha = calculateVimshottariDasha(chart);
  const deduction = deduceChartScenario(chart, tradition);

  ctx.fillStyle = '#67E8F9';
  ctx.font = '600 18px monospace';
  ctx.fillText(
    `ASTRUM.ORACLE · ${tradition.toUpperCase()} EPHEMERIS · ${chart.input.date} ${chart.input.city.toUpperCase()}`,
    96,
    112,
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px sans-serif';
  ctx.fillText(chart.input.name.toUpperCase(), 96, 174);

  const boxes = [
    { label: 'SUN SIGN', val: isW ? sun.tropicalSign : sun.siderealSign, sub: `House ${isW ? sun.houseWestern : sun.houseVedic}`, col: '#67E8F9' },
    { label: 'MOON SIGN', val: isW ? moon.tropicalSign : moon.siderealSign, sub: isW ? `House ${moon.houseWestern}` : `${moon.nakshatra} P${moon.nakshatraPada}`, col: '#C084FC' },
    { label: 'RISING', val: isW ? chart.ascendantSignWestern : chart.ascendantSignVedic, sub: isW ? `Age ${chart.annualProfection.age} Profection` : `${dasha.currentMahadasha.lord}/${dasha.currentAntardasha.lord} Dasha`, col: '#F472B6' },
  ];

  boxes.forEach((b, idx) => {
    const bx = 96 + idx * 340;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeStyle = b.col;
    ctx.lineWidth = 1.5;
    ctx.fillRect(bx, 220, 316, 150);
    ctx.strokeRect(bx, 220, 316, 150);

    ctx.fillStyle = b.col;
    ctx.font = '600 14px monospace';
    ctx.fillText(b.label, bx + 22, 256);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 32px sans-serif';
    ctx.fillText(b.val.toUpperCase(), bx + 22, 304);

    ctx.fillStyle = '#CBD2E0';
    ctx.font = '500 16px monospace';
    ctx.fillText(b.sub, bx + 22, 342);
  });

  // Headline quote wrapped cleanly
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '400 22px sans-serif';
  const words = deduction.headline.split(' ');
  let line = '';
  let y = 435;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > 980) {
      ctx.fillText(line, 96, y);
      line = word;
      y += 34;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 96, y);

  ctx.fillStyle = '#9BA3B8';
  ctx.font = '500 15px monospace';
  ctx.fillText('astrumoracle.sk17.workers.dev · Celestial Telemetry Decoded', 96, 582);

  const link = document.createElement('a');
  link.download = `astrum-oracle-${chart.input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function openPrintableObservatoryReport(
  chart: NatalChart,
  tradition: AstrologyTradition,
): void {
  // Note: passing 'noopener,noreferrer' to window.open('', '_blank', ...) returns null in
  // modern browsers per the WHATWG HTML spec, silently aborting report generation.
  const win = window.open('', '_blank');
  if (!win) return;
  win.opener = null;

  const deduction = deduceChartScenario(chart, tradition);
  const dasha = calculateVimshottariDasha(chart);
  const isW = tradition === 'western';

  const rowsHtml = chart.planets
    .map((p) => {
      const sign = isW ? p.tropicalSign : `${p.siderealSign} (${p.vedicSignName})`;
      const house = isW ? p.houseWestern : p.houseVedic;
      const deg = (isW ? p.tropicalDegree : p.siderealDegree).toFixed(2);
      return `<tr>
        <td>${escapeHtml(p.symbol)} ${escapeHtml(p.planet)}</td>
        <td>${escapeHtml(sign)}</td>
        <td>${deg}°</td>
        <td>H${house}</td>
        <td>${escapeHtml(p.nakshatra)} P${p.nakshatraPada}</td>
        <td>${p.retrograde ? 'Rx' : 'Direct'}${p.dignity !== 'Neutral' ? ` · ${escapeHtml(p.dignity)}` : ''}</td>
      </tr>`;
    })
    .join('');

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Astrum Oracle Report — ${escapeHtml(chart.input.name)}</title>
  <style>
    body { font-family: system-ui, sans-serif; color: #0f172a; max-width: 860px; margin: 32px auto; padding: 0 20px; line-height: 1.55; }
    h1, h2 { margin-bottom: 6px; letter-spacing: 0.03em; }
    .meta { font-family: monospace; font-size: 12px; color: #475569; border-bottom: 2px solid #0f172a; padding-bottom: 12px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 18px 0; }
    .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 13px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 7px 6px; text-align: left; }
    th { background: #f8fafc; font-size: 11px; text-transform: uppercase; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  <button id="astrum-print-btn" type="button" style="float:right;padding:8px 14px;cursor:pointer;">Print / Save PDF</button>
  <h1>ASTRUM ORACLE — ${escapeHtml(chart.input.name)}</h1>
  <div class="meta">
    ${escapeHtml(chart.input.date)} ${escapeHtml(chart.input.time)} · ${escapeHtml(chart.input.city)} (${chart.input.latitude}°, ${chart.input.longitude}°, UTC${chart.input.timezoneOffsetHours >= 0 ? '+' : ''}${chart.input.timezoneOffsetHours}) · ${tradition.toUpperCase()} · Ayanamsa ${chart.ayanamsa}°
  </div>

  <h2>Plain-English Scenario Deduction</h2>
  <p><strong>${escapeHtml(deduction.headline)}</strong></p>
  <div class="grid">
    ${deduction.bigThree
      .map(
        (b) => `<div class="box"><strong>${escapeHtml(b.title)}</strong><br/><small>${escapeHtml(b.placement)}</small><p style="font-size:12px;margin:6px 0 0">${escapeHtml(b.plainMeaning)}</p></div>`,
      )
      .join('')}
  </div>
  <div class="box">
    <p><strong>Current Chapter (${escapeHtml(dasha.currentMahadasha.lord)} / ${escapeHtml(dasha.currentAntardasha.lord)} / ${escapeHtml(dasha.currentPratyantardasha.lord)}):</strong> ${escapeHtml(deduction.currentScenario.summary)}</p>
    <p><strong>Career &amp; Money:</strong> ${escapeHtml(deduction.currentScenario.careerAndMoney)}</p>
    <p><strong>Relationships &amp; Mind:</strong> ${escapeHtml(deduction.currentScenario.relationshipsAndMind)}</p>
    <p><strong>Next Action:</strong> ${escapeHtml(deduction.currentScenario.nextStep)}</p>
  </div>

  <h2>Planetary Ephemeris</h2>
  <table>
    <thead><tr><th>Body</th><th>Sign</th><th>Deg</th><th>House</th><th>Nakshatra</th><th>Motion / Dignity</th></tr></thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <p style="font-size:11px;color:#64748b;margin-top:20px;">Use your browser Print menu (Ctrl/Cmd + P) or the button above to save as PDF.</p>
</body>
</html>`);
  win.document.close();
  const printBtn = win.document.getElementById('astrum-print-btn');
  printBtn?.addEventListener('click', () => win.print());
}

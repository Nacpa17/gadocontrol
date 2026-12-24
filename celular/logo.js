// ── LOGO GADOCONTROL (SVG inline) ─────────────────────────────────────────────
// Cabeça de boi geométrica — mesma da identidade visual
function logoMark(size, color) {
  const s = size, c = color || 'currentColor';
  return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <!-- chifres -->
    <path d="M11 34 Q14 17 28.5 22.5" stroke="${c}" stroke-width="5.5" stroke-linecap="round" fill="none"/>
    <path d="M89 34 Q86 17 71.5 22.5" stroke="${c}" stroke-width="5.5" stroke-linecap="round" fill="none"/>
    <!-- orelhas -->
    <ellipse cx="18" cy="40" rx="8" ry="6" fill="${c}"/>
    <ellipse cx="82" cy="40" rx="8" ry="6" fill="${c}"/>
    <!-- rosto -->
    <path d="M26.5 30 L73.5 30 L69.5 66 L63.5 80 L36.5 80 L30.5 66 Z" fill="${c}"/>
    <!-- olhos vazados -->
    <circle cx="39.5" cy="41.5" r="4.2" fill="var(--card,#19241f)"/>
    <circle cx="60.5" cy="41.5" r="4.2" fill="var(--card,#19241f)"/>
    <!-- focinho vazado -->
    <rect x="40" y="60" width="20" height="13.5" rx="4.5" fill="var(--card,#19241f)"/>
    <circle cx="45.5" cy="65.5" r="2.1" fill="${c}"/>
    <circle cx="54.5" cy="65.5" r="2.1" fill="${c}"/>
  </svg>`;
}

function logoMarkOn(size, color, bg) {
  // versão com cor de fundo explícita nos vazados
  return logoMark(size, color).replace(/var\(--card,#19241f\)/g, bg);
}

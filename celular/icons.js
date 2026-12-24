'use strict';
// ══════════════════════════════════════════════════════════════════════════════
// GadoControl — Biblioteca de ícones SVG (traço, preto e branco)
// Substitui emojis por ícones vetoriais que renderizam igual em qualquer Windows.
// Baseado no estilo Lucide (MIT). currentColor herda a cor do contexto.
// ══════════════════════════════════════════════════════════════════════════════

const ICON_PATHS = {
  // ── Navegação / geral ──
  home:      '<path d="M3 9.5 12 3l9 6.5"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
  help:      '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-2.9 2.6-2.9 4"/><path d="M12 17.4h.01"/>',
  settings:  '<circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  calendar:  '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  report:    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
  chart:     '<path d="M3 3v18h18"/><path d="M7 14l3-3 3 3 5-6"/>',
  chartBar:  '<path d="M3 3v18h18"/><rect x="7" y="10" width="3" height="8"/><rect x="12" y="6" width="3" height="12"/><rect x="17" y="13" width="3" height="5"/>',
  trendDown: '<path d="M3 7l6 6 4-4 8 8"/><path d="M21 17v-4h-4"/>',
  trendUp:   '<path d="M3 17l6-6 4 4 8-8"/><path d="M21 7v4h-4"/>',
  target:    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',

  // ── Ações ──
  plus:      '<path d="M12 5v14M5 12h14"/>',
  menu:      '<path d="M4 6h16M4 12h16M4 18h16"/>',
  share:     '<path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/>',
  addHome:   '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  edit:      '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash:     '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>',
  print:     '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  refresh:   '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
  check:     '<path d="M20 6 9 17l-5-5"/>',
  x:         '<path d="M18 6 6 18M6 6l12 12"/>',
  save:      '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  upload:    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/>',
  download:  '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
  search:    '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/>',
  camera:    '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  copy:      '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  swap:      '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="M16 21l4-4-4-4"/><path d="M20 17H4"/>',

  // ── Rebanho / animais ──
  cow:       '<path d="M4 8c0-1 1-2 2-2M20 8c0-1-1-2-2-2"/><path d="M6 6c-1.5 0-3 1-3 3s1 2 2 2M18 6c1.5 0 3 1 3 3s-1 2-2 2"/><path d="M8 6h8l-1 8a3 3 0 0 1-3 3h0a3 3 0 0 1-3-3z"/><circle cx="10" cy="10" r=".8" fill="currentColor" stroke="none"/><circle cx="14" cy="10" r=".8" fill="currentColor" stroke="none"/><path d="M10.5 14h3"/>',
  paw:       '<circle cx="7" cy="9" r="1.6"/><circle cx="12" cy="7" r="1.6"/><circle cx="17" cy="9" r="1.6"/><path d="M12 12c-2.5 0-4.5 2-4.5 4 0 1.5 1 2.5 2.5 2.5.8 0 1.3-.4 2-.4s1.2.4 2 .4c1.5 0 2.5-1 2.5-2.5 0-2-2-4-4.5-4z"/>',
  horse:     '<path d="M5 21c0-4 2-7 5-8l1-4-3-1 2-3 4 2h3c2 0 4 2 4 5 0 4-3 5-3 8"/><circle cx="17" cy="7" r=".6" fill="currentColor" stroke="none"/>',
  pig:       '<circle cx="12" cy="13" r="7"/><path d="M9 13h6"/><circle cx="10" cy="13" r=".6" fill="currentColor" stroke="none"/><circle cx="14" cy="13" r=".6" fill="currentColor" stroke="none"/><path d="M7 8l-2-2M17 8l2-2"/><circle cx="9" cy="10" r=".5" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r=".5" fill="currentColor" stroke="none"/>',
  goat:      '<path d="M7 21c-1-3-1-6 0-9l-2-4M17 21c1-3 1-6 0-9l2-4"/><path d="M8 8h8l-.5 7a3 3 0 0 1-3 2.5h-1a3 3 0 0 1-3-2.5z"/><path d="M10 18v3M14 18v3"/>',
  sheep:     '<circle cx="8" cy="9" r="2"/><circle cx="12" cy="7" r="2.2"/><circle cx="16" cy="9" r="2"/><circle cx="10" cy="12" r="2.2"/><circle cx="14" cy="12" r="2.2"/><path d="M9 16h6l-.5 4h-5z"/>',
  bird:      '<path d="M16 7a3 3 0 1 0-6 0c0 3-3 4-6 5 3 1 4 4 4 7 1-2 3-3 5-3 3 0 5-2 5-5 0-2-1-3-1-3z"/><circle cx="14" cy="6" r=".6" fill="currentColor" stroke="none"/>',
  duck:      '<path d="M6 16c0-3 2-5 5-5h2c2 0 3-1 3-3a3 3 0 0 0-6 0"/><path d="M4 17c2 2 5 3 8 3s6-2 6-5"/><circle cx="13" cy="7" r=".6" fill="currentColor" stroke="none"/><path d="M16 8l3-1"/>',
  tag:       '<path d="M20.6 13.4 12 22l-9-9V4a1 1 0 0 1 1-1h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  milk:      '<path d="M8 2h8M8 2l-1 4v14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V6l-1-4"/><path d="M7 10h10"/>',
  baby:      '<circle cx="12" cy="8" r="4"/><path d="M9 7h.01M15 7h.01"/><path d="M9.5 10a3 3 0 0 0 5 0"/><path d="M6 22c0-4 2-6 6-6s6 2 6 6"/>',
  skull:     '<path d="M12 2a8 8 0 0 0-8 8c0 3 2 5 3 6v3a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3c1-1 3-3 3-6a8 8 0 0 0-8-8z"/><circle cx="9" cy="10" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r="1.5" fill="currentColor" stroke="none"/><path d="M12 14v2"/>',

  // ── Saúde ──
  syringe:   '<path d="m18 2 4 4M17 3l4 4-9 9-4 1 1-4z"/><path d="m9 11 4 4M6 14l1 1M4 16l4 4"/>',
  vaccine:   '<path d="M12 2v6M9 5h6"/><rect x="8" y="8" width="8" height="12" rx="2"/><path d="M8 12h8M8 16h8"/>',

  // ── Fazenda ──
  farm:      '<path d="M3 21V10l9-6 9 6v11"/><path d="M9 21v-6h6v6"/><path d="M3 10h18"/>',
  sprout:    '<path d="M12 21v-9"/><path d="M12 13C12 8.5 9 6 4 6c0 4.8 3 7 8 7z"/><path d="M12 10.5C12 6.5 14.6 4 20 4c0 4.4-2.8 6.5-8 6.5z"/>',
  grass:     '<path d="M12 20v-8"/><path d="M12 12c0-3-2-5-4-6 0 3 1 5 4 6zM12 12c0-3 2-5 4-6 0 3-1 5-4 6zM12 15c0-2-2-3-4-3 1 2 2 3 4 3z"/>',
  wrench:    '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.3L3 18l3 3 6.4-6.3a4 4 0 0 0 5.3-5.4l-2.6 2.6-2.3-2.3z"/>',
  worker:    '<circle cx="12" cy="8" r="4"/><path d="M6 21c0-4 2.7-6 6-6s6 2 6 6"/><path d="M8 5c1-1.5 2.5-2 4-2s3 .5 4 2"/>',
  note:      '<path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4M8 9h8M8 13h5"/>',
  box:       '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  toolbox:   '<rect x="3" y="8" width="18" height="12" rx="1"/><path d="M8 8V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3M3 13h18"/>',
  tractor:   '<circle cx="7" cy="17" r="3"/><circle cx="18" cy="17" r="2"/><path d="M4 17V9h6l2 4h6v4M10 9V6h3"/>',
  fence:     '<path d="M4 8v13M10 8v13M16 8v13M4 4l3 2 3-2 3 2 3-2v4H4z"/><path d="M2 13h20M2 17h20"/>',

  // ── Financeiro ──
  money:     '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
  cash:      '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  bank:      '<path d="M3 21h18M3 10h18M5 21V10M9 21V10M15 21V10M19 21V10M12 3 3 8h18z"/>',
  megaphone: '<path d="M3 10v4a1.5 1.5 0 0 0 1.5 1.5H7l9 4.5V4L7 8.5H4.5A1.5 1.5 0 0 0 3 10z"/><path d="M7 15.5 8.3 21h2.6l-1-4.2M19.5 9a4.2 4.2 0 0 1 0 6"/>',
  calculator:'<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 6.5h7v3h-7z"/><path d="M8.7 13.4h.01M12 13.4h.01M15.3 13.4h.01M8.7 17.4h.01M12 17.4h.01M15.3 17.4h.01" stroke-width="2.4"/>',
  invoice:   '<path d="M6 2h9l5 5v15H6z"/><path d="M15 2v5h5"/><path d="M9 12h6M9 16h6M9 8h2"/>',
  book:      '<path d="M4 4a2 2 0 0 1 2-2h12v18H6a2 2 0 0 0-2 2z"/><path d="M4 20a2 2 0 0 1 2-2h12"/><path d="M8 7h6M8 11h6"/>',

  // ── Alertas / status ──
  warning:   '<path d="M10.3 3.3 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.3a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  info:      '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  bell:      '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  bulb:      '<path d="M9 18h6M10 22h4"/><path d="M12 2a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z"/>',
  lock:      '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock:    '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  key:       '<circle cx="8" cy="15" r="4"/><path d="M11 13 22 2M18 6l2 2M15 9l2 2"/>',
  dotRed:    '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>',
  shield:    '<path d="M12 2 4 6v6c0 5 3.5 8 8 10 4.5-2 8-5 8-10V6z"/>',
  trophy:    '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/><path d="M9 15h6l1 5H8z"/>',

  // ── Diversos ──
  rain:      '<path d="M6 12a5 5 0 0 1 .5-10 6 6 0 0 1 11 2 4 4 0 0 1-1 8H6z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  drop:      '<path d="M12 2s6 7 6 12a6 6 0 0 1-12 0c0-5 6-12 6-12z"/>',
  scale:     '<path d="M12 3v18M7 21h10"/><path d="M5 7h14l-3 6a3 3 0 0 1-8 0z"/><path d="M12 3 5 7M12 3l7 4"/>',
  balance:   '<path d="M12 3v18M7 21h10M3 7h18"/><path d="M6 7l-3 6a3 3 0 0 0 6 0zM18 7l-3 6a3 3 0 0 0 6 0z"/>',
  truck:     '<path d="M1 3h15v13H1z"/><path d="M16 8h4l3 3v5h-7z"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  route:     '<circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h6a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6"/>',
  clipboard: '<rect x="6" y="4" width="12" height="18" rx="2"/><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"/><path d="M9 10h6M9 14h6M9 18h4"/>',
  folder:    '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  cloud:     '<path d="M6 18a5 5 0 0 1 .5-10 6 6 0 0 1 11.5 2 4 4 0 0 1-.5 8z"/>',
  wifi:      '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/><path d="M2 9a15 15 0 0 1 20 0"/>',
  phone:     '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  plug:      '<path d="M12 22v-5M9 2v6M15 2v6M7 8h10v3a5 5 0 0 1-10 0z"/>',
  user:      '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/>',
  users:     '<circle cx="9" cy="8" r="3.5"/><path d="M2 21c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M16 4a3.5 3.5 0 0 1 0 7M22 21c0-3-2-5.5-5-6"/>',
  ruler:     '<path d="M3 8 8 3l13 13-5 5z"/><path d="M8 8l1 1M11 11l1 1M14 14l1 1"/>',
  medal:     '<circle cx="12" cy="15" r="6"/><path d="M9 9 6 2h3l3 4 3-4h3l-3 7"/><path d="M12 13v4M10 15h4" stroke-width="1"/>',
  handshake: '<path d="M11 17 8 20a2 2 0 0 1-3-3l4-4"/><path d="M2 12l4-4 4 3 4-3 4 4"/><path d="M13 17l3 3a2 2 0 0 0 3-3l-4-4"/>',
  wheat:     '<path d="M12 22V8"/><path d="M12 8c-2 0-3-2-3-4 2 0 3 2 3 4zM12 8c2 0 3-2 3-4-2 0-3 2-3 4zM12 13c-2 0-3-2-3-4 2 0 3 2 3 4zM12 13c2 0 3-2 3-4-2 0-3 2-3 4zM12 18c-2 0-3-2-3-4 2 0 3 2 3 4zM12 18c2 0 3-2 3-4-2 0-3 2-3 4z"/>',
  building:  '<path d="M3 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M13 9h6a2 2 0 0 1 2 2v10"/><path d="M6 7h2M6 11h2M6 15h2M16 13h2M16 17h2"/>',
  rocket:    '<path d="M5 13c-1 1-2 4-2 4s3-1 4-2M12 2c4 4 5 9 4 14l-6 .5C9 11 8 6 12 2z"/><circle cx="14" cy="9" r="1.5"/>',
  cloudSun:  '<circle cx="8.5" cy="8" r="3.2"/><path d="M8.5 1.8v1.4M2.3 8h1.4M4.1 3.6l1 1M12.9 3.6l-1 1"/><path d="M9.5 21a4 4 0 0 1 .3-8 5.2 5.2 0 0 1 9.9 1.6A3.3 3.3 0 0 1 19 21z"/>',
  snow:      '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17"/><path d="m9.5 3.8 2.5 2.4 2.5-2.4M9.5 20.2l2.5-2.4 2.5 2.4"/>',
  sun:       '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  moon:      '<path d="M21 12.8A8 8 0 1 1 11 3a6 6 0 0 0 10 9.8z"/>',
  palette:   '<path d="M12 2a10 10 0 0 0 0 20c1.5 0 2-1 2-2s-.5-1-.5-2 1-1.5 2-1.5H18a4 4 0 0 0 4-4c0-5-4.5-8-10-8z"/><circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="16.5" cy="10.5" r="1" fill="currentColor" stroke="none"/>',
  map:       '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  female:    '<circle cx="12" cy="8" r="5"/><path d="M12 13v8M9 18h6"/>',
  male:      '<circle cx="10" cy="14" r="5"/><path d="M14 10 20 4M15 4h5v5"/>',
  qr:        '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M20 14v.01M14 20v.01M17 17v.01M20 17v3M17 20h3"/>',

  // ── Adicionais ──
  medal1:    '<circle cx="12" cy="15" r="6"/><path d="M9 9 6 2h3l3 4 3-4h3l-3 7"/><path d="M12 12v6M9.5 15h5" stroke-width="1.3"/>',
  medal2:    '<circle cx="12" cy="15" r="6"/><path d="M9 9 6 2h3l3 4 3-4h3l-3 7"/><path d="M10 13h3l-3 4h3" stroke-width="1.3"/>',
  medal3:    '<circle cx="12" cy="15" r="6"/><path d="M9 9 6 2h3l3 4 3-4h3l-3 7"/><path d="M10 13h3l-1.5 2 1.5 2h-3" stroke-width="1.3"/>',
  star:      '<path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.8 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/>',
  starFill:  '<path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.8 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z" fill="currentColor" stroke="none"/>',
  female:    '<circle cx="12" cy="8" r="5"/><path d="M12 13v8M9 18h6"/>',
  male:      '<circle cx="10" cy="14" r="5"/><path d="M14.5 9.5 20 4M15 4h5v5"/>',
  checkboxOn:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6" stroke="#fff"/>',
  checkboxOff:'<rect x="3" y="3" width="18" height="18" rx="3"/>',
  bolt:      '<path d="M13 2 3 14h7l-1 8 10-12h-7z"/>',
  cone:      '<path d="M12 3 5 21h14z"/><path d="M8.5 12h7M7 16.5h10"/>',
  eye:       '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  party:     '<path d="M3 21 8 8l8 8z"/><path d="M14 5c1-1 3-1 4 0M18 3v3M21 8h-2M15 2l1 2"/>',
  family:    '<circle cx="8" cy="6" r="2.5"/><circle cx="16" cy="6" r="2.5"/><path d="M3 20c0-3 2-5 5-5s5 2 5 5M13 20c0-3 2-5 5-5s3 1 3 3"/>',
  alertTri:  '<path d="M10.3 3.3 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.3a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  pregnant:  '<circle cx="12" cy="4" r="2"/><path d="M12 7v6M12 10c3 0 4 2 4 4s-1 3-4 3M9 21v-8"/>',
  arrowR:    '<path d="M5 12h14M13 6l6 6-6 6"/>',
  ruler2:    '<rect x="2" y="8" width="20" height="8" rx="1"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>',
  scissors:  '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
  home2:     '<path d="M3 9.5 12 3l9 6.5"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/>',
  circleWhite:'<circle cx="12" cy="12" r="8"/>',
  dotYellow: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>',
};

// Cores de fundo por "família" de ícone para dar contraste
const ICON_BG = {
  cow:'#4a9e6e', paw:'#9c88b5', horse:'#8B7355', pig:'#c97b84', goat:'#C4A35A',
  sheep:'#a9b5c9', bird:'#c9a227', duck:'#c9a227',
  syringe:'#e6a817', vaccine:'#e6a817', skull:'#8899aa', baby:'#c97b84', milk:'#6ab0de',
  money:'#4a9e6e', cash:'#4a9e6e', bank:'#3d8fe0', invoice:'#3d8fe0', book:'#8B7355',
  warning:'#e05252', bell:'#e6a817', dotRed:'#e05252', lock:'#8899aa',
  wrench:'#c4884a', tractor:'#4a9e6e', box:'#f0a500', toolbox:'#6ab0de', fence:'#8B7355',
  rain:'#3d8fe0', drop:'#3d8fe0', truck:'#c97b84', clipboard:'#3d8fe0',
  trophy:'#c9a227', medal:'#c9a227', target:'#c97b84', chart:'#9c88b5', chartBar:'#9c88b5',
  wifi:'#3d8fe0', phone:'#4a9e6e', qr:'#3d8fe0',
};

// ── Renderiza um ícone SVG ──
// ic(name, size=18, color=null) → string SVG (herda currentColor por padrão)
window.ic = function(name, size, color){
  size = size || 18;
  const p = ICON_PATHS[name];
  if(!p) return ''; // ícone desconhecido → nada (evita quadrado)
  // ♀ e ♂ sem cor definida pegam a cor escolhida em "Config. Rebanho" (v5.9).
  if(!color && (name === 'female' || name === 'male') && typeof window.corSexo === 'function'){
    try { color = window.corSexo(name === 'female' ? 'F' : 'M'); } catch(e) {}
  }
  const stroke = color || 'currentColor';
  return `<svg class="ic ic-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;flex-shrink:0">${p}</svg>`;
};

// ── Renderiza ícone com "chip" de fundo colorido (contraste) ──
// icChip(name, size=18, opts) → ícone branco sobre fundo colorido arredondado
window.icChip = function(name, size, opts){
  size = size || 18;
  opts = opts || {};
  const bg = opts.bg || ICON_BG[name] || '#4a9e6e';
  const pad = opts.pad != null ? opts.pad : Math.round(size*0.45);
  const box = size + pad*2;
  const p = ICON_PATHS[name];
  if(!p) return '';
  return `<span class="ic-chip" style="display:inline-flex;align-items:center;justify-content:center;width:${box}px;height:${box}px;background:${bg};border-radius:${Math.round(box*0.28)}px;flex-shrink:0">
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>
  </span>`;
};

// ── Ícone de animal por espécie/subtipo (substitui animalEmoji/otherEmoji) ──
window.speciesIcon = function(subtype){
  const map = {
    'Cavalo':'horse','Égua':'horse','Potro':'horse','Potra':'horse',
    'Burro':'horse','Mula':'horse','Jumento':'horse','Jegue':'horse',
    'Porco':'pig','Porca':'pig','Leitão':'pig','Leitoa':'pig','Cachaço':'pig',
    'Bode':'goat','Cabra':'goat','Cabrito':'goat',
    'Carneiro':'sheep','Ovelha':'sheep','Cordeiro':'sheep',
    'Ganso':'bird','Pato':'duck','Marreco':'duck','Galinha':'bird','Galo':'bird','Frango':'bird','Peru':'bird',"Galinha d'Angola":'bird',
    'Cão':'paw','Gato':'paw','Coelho':'paw','Abelha (colmeia)':'paw','Peixe (tanque)':'paw','Outro':'paw',
  };
  return map[subtype] || 'paw';
};

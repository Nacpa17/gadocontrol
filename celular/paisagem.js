// ── A FAZENDA NO PAINEL (6.5) ──────────────────────────────────────────────────
// Uma paisagem desenhada no próprio programa (sem imagem de fora): pasto, cerca, ipê-amarelo, nelores e garças.
// O céu acompanha a hora do computador. Os bichos e as nuvens são peças separadas, para mexer sem pesar.
const NELORE = {
  // de pé, olhando para a esquerda (140 x 100)
  pe: `<g class="longe"><path d="M77 60 76 80 77 95h6l1-15 2-18z"/><path d="M111 58l2 16-1 21h6l2-21 1-15z"/></g>
    <path class="rabo" d="M131 35c6 9 6 21 4 31" fill="none" stroke-width="2.6" stroke-linecap="round"/><g class="rabo"><path class="escuro" d="M135 64c3 3 3 9 0 13-3-4-4-10 0-13z"/></g>
    <path class="corpo" d="M44 34c6-3 11-6 16-9 1-9 10-14 17-8 4 3 5 7 7 9 12 1 26 1 37 2 8 1 12 6 12 13 0 7-2 12-3 17l-2 15 1 22h-7l-1-21c-2-6-6-10-11-12-12 4-26 4-38 0l-1 33h-7l0-28c-4-2-8-6-10-11-3 3-6 2-8-1-3 2-6-1-7-6l-3-8z"/>
    <path class="sombra" d="M72 62c12 4 26 4 38 0 5 2 9 6 11 12l0-9c-4-6-8-9-13-10-12 3-26 3-38-1z"/><path class="sombra" d="M46 54c2 3 5 4 8 1 1 3 3 5 5 7l0-9c-5-1-10-6-13-13l-6 1c0 6 2 11 6 13z" opacity=".55"/>
    <path class="escuro" d="M64 92h7v3.4h-7zM122 92h7.4v3.4H122z"/>
    <g class="cabeca"><path class="escuro" d="M39 32c-3-4-4-9-2-14 3 3 5 9 5 14z"/><path class="corpo" d="M46 33c-5-4-11-3-14 2L21 47c-3 3-2 8 2 8 6 1 11-2 15-6 5-3 9-9 8-16z"/><path class="sombra" d="M41 35c6 2 10 8 9 16-6-1-10-7-11-14z"/><circle class="olho" cx="32" cy="41" r="1.3"/><path class="escuro" d="M20 50c-1 3 1 5 4 5l2-3c-2-2-4-3-6-2z"/></g>`,
  // pastando
  pasta: `<g class="longe"><path d="M77 60 76 80 77 95h6l1-15 2-18z"/><path d="M111 58l2 16-1 21h6l2-21 1-15z"/></g>
    <path class="rabo" d="M131 35c6 9 6 21 4 31" fill="none" stroke-width="2.6" stroke-linecap="round"/><g class="rabo"><path class="escuro" d="M135 64c3 3 3 9 0 13-3-4-4-10 0-13z"/></g>
    <g class="cabeca"><path class="corpo" d="M66 27c-12 6-21 20-28 37l14 14c5-9 10-15 17-20z"/><path class="sombra" d="M52 78c5-9 10-15 17-20l0-9c-9 4-16 12-21 23z" opacity=".6"/><path class="escuro" d="M38 64c-4-1-8-4-10-9 5 0 10 3 12 7z"/><path class="corpo" d="M39 62c-5 2-8 8-10 15l-4 11c-1 4 3 7 7 5 7-3 14-9 19-17 2-6-4-16-12-14z"/><path class="sombra" d="M44 65c6 0 11 4 13 11-6 1-12-3-14-8z"/><circle class="olho" cx="35" cy="74" r="1.3"/><path class="escuro" d="M25 87c-2 4 2 8 6 6l1-4c-2-2-5-3-7-2z"/></g>
    <path class="corpo" d="M58 32c2-3 2-5 2-7 1-9 10-14 17-8 4 3 5 7 7 9 12 1 26 1 37 2 8 1 12 6 12 13 0 7-2 12-3 17l-2 15 1 22h-7l-1-21c-2-6-6-10-11-12-12 4-26 4-38 0l-1 33h-7l0-28c-5-4-8-12-8-20z"/>
    <path class="sombra" d="M72 62c12 4 26 4 38 0 5 2 9 6 11 12l0-9c-4-6-8-9-13-10-12 3-26 3-38-1z"/><path class="escuro" d="M64 92h7v3.4h-7zM122 92h7.4v3.4H122z"/>`,
};
const GARCA = `<path d="M9 21v9M13 21v9" stroke="#5d5a4e" stroke-width="1.1" fill="none"/><path class="pena" d="M4 13c5-4 12-3 18 3-5 5-13 7-17 3-2-2-2-4-1-6z"/><path d="M5 15C1 11 8 8 5 4" fill="none" class="pescoco" stroke-width="2.4" stroke-linecap="round"/><path d="M4 2.6 0 4.4l4.6 1z" fill="#e8a020"/>`;

function periodoDoDia(h) { return h < 5 ? 'noite' : h < 8 ? 'manha' : h < 16.5 ? 'dia' : h < 18.9 ? 'tarde' : 'noite'; }
function saudacao(d) { const h = d.getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }

function ipe(dx, dy, k) {
  return `<g class="ipe" transform="translate(${dx} ${dy}) scale(${k})"><path class="tronco" d="M-9 0c3-22 2-34-4-48l6-3 5 17 7-20 6 2-9 27c-1 9 0 17 2 25z"/>
    <g class="copa1"><circle cx="-24" cy="-66" r="21"/><circle cx="2" cy="-84" r="25"/><circle cx="29" cy="-66" r="21"/><circle cx="0" cy="-58" r="22"/></g>
    <g class="copa2"><circle cx="-30" cy="-72" r="14"/><circle cx="-6" cy="-94" r="17"/><circle cx="20" cy="-80" r="16"/><circle cx="6" cy="-66" r="14"/></g>
    <g class="copa3"><circle cx="-35" cy="-78" r="6"/><circle cx="-11" cy="-102" r="8"/><circle cx="15" cy="-89" r="7"/><circle cx="28" cy="-72" r="5"/><circle cx="-2" cy="-76" r="6"/></g>
    <path class="petalas" d="M-40 2h6M-24 6h7M8 3h6M22 7h5M-8 8h5M36 4h4"/></g>`;
}

// tipo: nada = faixa do Painel (o texto fica à esquerda); 'cheia' = fundo das telas de entrada
function paisagem(agora, tipo) {
  const cheia = tipo === 'cheia', U = n => `calc(${n} * var(--u, 1px))`;
  const h = agora.getHours() + agora.getMinutes() / 60, per = periodoDoDia(h);
  // o sol nasce atrás do morro, sobe e se põe do outro lado; à noite, a lua
  const t = per === 'noite' ? .72 : Math.min(1, Math.max(0, (h - 5) / 13.9)), x = cheia ? 6 + t * 88 : 40 + t * 50, y0 = per === 'noite' ? 24 : 78 - Math.sin(t * Math.PI) * 62, y = cheia ? 10 + (y0 - 16) * 1.12 : y0;
  const nelore = (pose, left, base, larg, vira, i) => `<div class="bicho" style="left:${left}%;bottom:${U(base)};width:${U(larg)};--i:${i}"><svg viewBox="0 0 140 100"${vira ? ' style="transform:scaleX(-1)"' : ''}>${NELORE[pose]}</svg></div>`;
  const garca = (left, base, larg, vira) => `<div class="garca" style="left:${left}%;bottom:${U(base)};width:${U(larg)}"><svg viewBox="0 0 24 31"${vira ? ' style="transform:scaleX(-1)"' : ''}>${GARCA}</svg></div>`;
  const nuvem = (top, larg, dur, atraso) => `<div class="nuvem" style="top:${top};width:${U(larg)};animation-duration:${dur}s;animation-delay:-${atraso}s"><svg viewBox="0 0 120 40"><path d="M18 34c-9 0-14-5-14-11 0-7 6-11 13-10C20 5 29 1 38 4c6-4 17-3 21 4 9-4 20 0 22 8 8-3 18 0 20 8 1 6-4 10-11 10z"/></svg></div>`;
  const ceu = `<div class="astro" style="left:${x.toFixed(1)}%;top:${y.toFixed(0)}%"></div>${per === 'noite' ? '<div class="estrelas"></div>' : ''}
    ${cheia ? nuvem('9%', 150, 210, 60) + nuvem('24%', 96, 280, 190) + nuvem('5%', 80, 240, 130) + nuvem('36%', 60, 320, 40) : nuvem('18px', 120, 170, 40) + nuvem('46px', 76, 230, 150) + nuvem('8px', 64, 200, 110)}`;
  const de = cheia ? 0 : 560, cerca = a => `M${de} ${(171 + a + (560 - de) * .0094).toFixed(1)}L1200 ${165 + a}`;
  let mouroes = ''; for (let mx = de + 36; mx < 1200; mx += 80) mouroes += `M${mx} ${(163 + (560 - mx) * .0094).toFixed(1)}v33`;
  const chao = `<svg class="chao" viewBox="0 0 1200 200" preserveAspectRatio="xMaxYMax slice">
      <path class="m1" d="M0 118C120 92 210 84 330 100s200 12 320-10 210-26 320-6 170 8 230-4v120H0z"/>
      <path class="m2" d="M0 104c110-18 260-18 400 14s230 24 360 4 220-26 440 2v76H0z"/>
      <path class="m3" d="M0 86c140-14 280 4 420 44s300 28 450 10 210-14 330 0v60H0z"/>
      ${ipe(1090, 150, 1)}${cheia ? ipe(118, 128, .86) : ''}
      <path class="m4" d="M0 122c160-6 320 20 480 44s330 6 460-2 180-4 260 2v34H0z"/>
      <g class="cerca"><path d="${cerca(0)}${cerca(8)}${cerca(16)}"/><path class="mourao" d="${mouroes}"/></g>
    </svg>`;
  const bichos = cheia
    ? nelore('pe', 14, 57, 62, true, 0) + nelore('pasta', 21.5, 47, 66, false, 1) + nelore('pe', 19.2, 52, 36, false, 2) + nelore('pasta', 73, 43, 68, true, 3) + nelore('pe', 82.5, 41, 74, false, 4) + garca(28.5, 42, 13, false) + garca(80.4, 40, 14, true)
    : nelore('pasta', 57, 44, 62, false, 0) + nelore('pe', 67.5, 47, 66, true, 1) + nelore('pasta', 77.5, 40, 74, true, 2) + nelore('pe', 73.5, 43, 38, false, 3) + garca(64.6, 41, 13, false) + garca(84.6, 39, 14, true);
  const petalas = (cheia ? [8, 11, 89, 92] : [89, 91.5, 93.5]).map((l, i) => `<div class="petala" style="left:${l}%;--i:${i}"></div>`).join('');
  return cheia
    ? `<div class="entrada-fundo p-${per}" aria-hidden="true">${ceu}<div class="paisagem">${chao}${bichos}${petalas}</div></div>`
    : `<div class="paisagem p-${per}" aria-hidden="true">${ceu}${chao}${bichos}${petalas}<div class="veu"></div></div>`;
}

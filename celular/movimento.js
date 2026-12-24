// ── MOVIMENTO (6.5) ────────────────────────────────────────────────────────────
// Tudo o que se mexe passa por aqui. Regras: curto, em resposta a um gesto, e mostrando o que mudou.
// O conteúdo já está certo na tela antes de qualquer animação começar: se ela não rodar, nada se perde.
// Desliga sozinho em computador lento, em Windows com "mostrar animações" desligado e nos testes sem tela.
const Mov = (() => {
  const raiz = document.documentElement, calmo = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const CURVA = 'cubic-bezier(.2,.75,.25,1)';
  let querido = true, lento = false, toque = null, pagina = null, pctAntes = 0;
  const pode = () => raiz.dataset.mov === 'sim';
  function aplicar() { raiz.dataset.mov = querido && !lento && !calmo.matches && typeof Element.prototype.animate === 'function' ? 'sim' : 'nao'; }
  function ligar(v) { querido = v !== false; lento = false; aplicar(); if (querido) medir(); }
  if (calmo.addEventListener) calmo.addEventListener('change', aplicar);
  const anima = (el, quadros, o) => { try { return el.animate(quadros, { easing: CURVA, ...o }); } catch (e) { return null; } };
  window.addEventListener('pointerdown', e => { toque = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);

  // ── Computador fraco: conta os quadros por segundo. Duas medidas ruins seguidas e as animações param.
  let medindo = false;
  function medir() {
    if (medindo || !pode() || !window.requestAnimationFrame) return; medindo = true; let ruins = 0;
    const uma = () => { if (document.hidden || !pode()) { medindo = false; return; } let n = 0; const t0 = performance.now(); const q = t => { n++; if (t - t0 < 1000) requestAnimationFrame(q); else { ruins = n < 22 ? ruins + 1 : 0; if (ruins >= 2) { lento = true; medindo = false; aplicar(); } else if (ruins) setTimeout(uma, 2500); else medindo = false; } }; requestAnimationFrame(q); };
    setTimeout(uma, 5000);
  }
  // ── Ninguém mexe há 40 segundos: a paisagem descansa e não gasta processador.
  let sono = null; const acorda = () => { if (!document.body) return; document.body.classList.remove('quieta'); clearTimeout(sono); sono = setTimeout(() => document.body.classList.add('quieta'), 40000); };
  ['pointermove', 'keydown', 'wheel', 'pointerdown', 'focus'].forEach(e => window.addEventListener(e, acorda, { passive: true, capture: true }));

  // ── Sair de cena: a peça já foi tirada do programa; o que some devagar é só a imagem dela.
  function fantasma(el, o = {}) {
    if (!el || !pode() || !document.body) return; const ficou = document.activeElement;
    el.dataset.fantasma = '1'; el.removeAttribute('id'); el.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); el.querySelectorAll('[name]').forEach(x => x.removeAttribute('name'));
    ['modal-overlay', 'confirm-overlay'].forEach(c => el.classList.remove(c)); el.classList.add('saindo', o.classe || 'fantasma'); el.setAttribute('aria-hidden', 'true'); el.inert = true;
    document.body.appendChild(el); const ms = o.ms || 150; anima(el, [{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
    if (o.miolo && el.firstElementChild) anima(el.firstElementChild, [{ transform: 'none' }, { transform: 'translateY(8px) scale(.975)' }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
    if (ficou && ficou.isConnected && ficou !== document.activeElement && ficou.focus) try { ficou.focus({ preventScroll: true }); } catch (e) {}
    setTimeout(() => el.remove(), ms + 20);
  }
  function sair(el) { if (!el || !el.isConnected) return; if (!pode()) { el.remove(); return; } const a = anima(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(24px)' }], { duration: 190, easing: 'ease-in', fill: 'forwards' }); setTimeout(() => el.remove(), a ? 200 : 0); }
  // ── Janelas: nascem do lugar onde a pessoa tocou e voltam para lá.
  const ehJanela = n => n.nodeType === 1 && !n.dataset.fantasma && n.classList && (n.classList.contains('modal-overlay') || n.classList.contains('confirm-overlay'));
  function vigiar() {
    if (typeof MutationObserver === 'undefined' || !document.body) return;
    new MutationObserver(ms => { if (!pode()) return; for (const m of ms) {
      m.addedNodes.forEach(n => { if (!ehJanela(n)) return; const c = n.firstElementChild; anima(n, [{ opacity: 0 }, { opacity: 1 }], { duration: 130, easing: 'linear' }); if (!c) return; let dx = 0, dy = 14; if (toque && Date.now() - toque.t < 700) { dx = Math.max(-90, Math.min(90, (toque.x - innerWidth / 2) * .16)); dy = Math.max(-70, Math.min(70, (toque.y - innerHeight / 2) * .16)); } anima(c, [{ opacity: 0, transform: `translate(${dx}px,${dy}px) scale(.94)` }, { opacity: 1, transform: 'none' }], { duration: 230 }); });
      m.removedNodes.forEach(n => { if (ehJanela(n) && !n.isConnected) fantasma(n, { classe: n.classList.contains('confirm-overlay') ? 'fantasma-pergunta' : 'fantasma-janela', miolo: true }); });
    } }).observe(document.body, { childList: true });
  }

  // ── Troca de tela: o destaque do menu escorrega e o conteúdo vem do mesmo lado.
  function trilho() {
    const nav = document.querySelector('.sidebar-nav'); if (!nav) return; const a = nav.querySelector('.nav-item.active'); let t = nav.querySelector('.trilho');
    if (!pode() || !a) { if (t) t.remove(); nav.classList.remove('com-trilho'); return; }
    if (!t) { t = document.createElement('div'); t.className = 'trilho'; t.style.transition = 'none'; nav.prepend(t); nav.classList.add('com-trilho'); requestAnimationFrame(() => requestAnimationFrame(() => { t.style.transition = ''; })); }
    t.style.height = a.offsetHeight + 'px'; t.style.transform = `translateY(${a.offsetTop}px)`;
  }
  function tela(de, para) {
    trilho(); const c = document.getElementById('content'); if (!c) return; const mudou = de !== para || pagina === null; pagina = para; if (!mudou) return; c.scrollTop = 0; if (!pode()) return;
    const itens = [...document.querySelectorAll('.nav-item')], i = itens.findIndex(n => n.dataset.page === de), j = itens.findIndex(n => n.dataset.page === para), lado = i < 0 || j < 0 || i === j ? 1 : Math.sign(j - i);
    anima(c, [{ opacity: 0, transform: `translateY(${lado * 16}px)` }, { opacity: 1, transform: 'none' }], { duration: 240 });
    const ti = document.getElementById('page-title'); if (ti) anima(ti, [{ opacity: 0, transform: `translateY(${lado * 7}px)` }, { opacity: 1, transform: 'none' }], { duration: 200 });
    c.classList.add('entrando'); setTimeout(() => c.classList.remove('entrando'), 1000);
  }

  // ── O que mudou: depois de salvar, a linha nova ou alterada acende e o número novo entra rolando.
  const NUM = '.stat-number, .numero, .porteira .total b, .especie b', chaveDe = el => (/\((?:&#39;|'|&quot;)([\w-]+)(?:&#39;|'|&quot;)/.exec(el.outerHTML) || [])[1];   // o id do animal ou lançamento, tirado do primeiro botão da linha
  const pecas = c => [...c.querySelectorAll('tbody tr, .card')].filter(e => e.tagName === 'TR' || !e.querySelector('.card, table'));
  function retrato() { const c = document.getElementById('content'); if (!pode() || !c || c.childElementCount === 0) return null; const l = new Map(); for (const e of pecas(c).slice(0, 600)) { const k = chaveDe(e); if (k) l.set(k, e.textContent); } return { pagina, l, n: [...c.querySelectorAll(NUM)].map(e => e.textContent) }; }
  function comparar(antes) {
    const c = document.getElementById('content'); if (!antes || !pode() || !c || antes.pagina !== pagina) return; const cor = getComputedStyle(raiz).getPropertyValue('--accent').trim() || '#4fb57f', novas = [], mexidas = [];
    if (antes.l.size) for (const e of pecas(c).slice(0, 600)) { const k = chaveDe(e); if (!k) continue; if (!antes.l.has(k)) novas.push(e); else if (antes.l.get(k) !== e.textContent) mexidas.push(e); }
    if (novas.length + mexidas.length && novas.length + mexidas.length <= 6) { for (const e of [...novas, ...mexidas]) { if (e.tagName === 'TR') anima(e, [{ backgroundColor: `color-mix(in srgb, ${cor} 34%, transparent)` }, { backgroundColor: `color-mix(in srgb, ${cor} 22%, transparent)`, offset: .45 }, { backgroundColor: 'transparent' }], { duration: 1700, easing: 'ease-out' }); else anima(e, [{ boxShadow: `0 0 0 3px ${cor}` }, { boxShadow: `0 0 0 3px ${cor}`, offset: .35 }, { boxShadow: '0 0 0 3px transparent' }], { duration: 1500, easing: 'ease-out' }); } novas.forEach(e => anima(e, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 260 })); }
    const n = [...c.querySelectorAll(NUM)]; if (n.length === antes.n.length) n.forEach((e, i) => { if (e.textContent !== antes.n[i]) rola(e); });
  }
  // Gravou: tira o retrato antes de a tela ser redesenhada. Quando ela mudar, mostra a diferença.
  let guardado = null;
  function salvou() { if (!pode()) return; const r = retrato(); if (r) guardado = { r, t: Date.now() }; }
  function casa() {   // a moldura do programa acabou de ser montada (abertura ou troca de modo)
    pagina = null; const c = document.getElementById('content'); if (!c || typeof MutationObserver === 'undefined') return;
    new MutationObserver(() => { if (!guardado || c.childElementCount === 0) return; const g = guardado; guardado = null; if (Date.now() - g.t < 4000 && !(toque && toque.t > g.t + 30)) comparar(g.r); }).observe(c, { childList: true });
  }
  const rola = e => anima(e, [{ opacity: 0, transform: 'translateY(.55em)' }, { opacity: 1, transform: 'none' }], { duration: 340 });

  // ── Passo a passo (Modo Campo e assistente): avançar vem da direita, voltar vem da esquerda.
  function passo(el, lado, pct) {
    if (!el || !pode()) { pctAntes = pct || 0; return; } if (lado) anima(el, [{ opacity: 0, transform: `translateX(${lado * 46}px)` }, { opacity: 1, transform: 'none' }], { duration: 250 }); else anima(el, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 250 });
    const b = el.parentElement && el.parentElement.querySelector('.progress-fill'); if (b && pct !== undefined) { anima(b, [{ width: pctAntes + '%' }, { width: pct + '%' }], { duration: 320 }); pctAntes = pct; }
  }
  // ── Claro e escuro: a cor nova se abre a partir do botão.
  function tema(troca) {
    if (!pode() || !document.startViewTransition || document.hidden) { troca(); return Promise.resolve(); }
    const x = toque && Date.now() - toque.t < 900 ? toque.x : innerWidth - 80, y = toque && Date.now() - toque.t < 900 ? toque.y : 32, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    raiz.classList.add('trocando-tema'); const v = document.startViewTransition(troca);
    v.ready.then(() => raiz.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {}); v.finished.catch(() => {}).then(() => raiz.classList.remove('trocando-tema'));
    return v.updateCallbackDone.catch(() => {});
  }
  // ── Dia de festa: pétalas de ipê (bezerro nascido, teste liberado, pagamento confirmado).
  function festa() {
    if (!pode() || !document.body) return; const cx = document.createElement('div'); cx.className = 'festa'; cx.setAttribute('aria-hidden', 'true'); document.body.appendChild(cx);
    for (let i = 0; i < 34; i++) { const p = document.createElement('i'), x = Math.random() * 100, t = 9 + Math.random() * 9; p.style.cssText = `left:${x}%;width:${t}px;height:${t * .72}px;background:${['#ffd968', '#f7bf32', '#e0a01f'][i % 3]}`; cx.appendChild(p); anima(p, [{ transform: 'translate(0,-40px) rotate(0)', opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .75 }, { transform: `translate(${(Math.random() - .5) * 220}px,${innerHeight * (.7 + Math.random() * .4)}px) rotate(${(Math.random() - .5) * 900}deg)`, opacity: 0 }], { duration: 1900 + Math.random() * 1500, delay: Math.random() * 420, easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'both' }); }
    setTimeout(() => cx.remove(), 4000);
  }
  function escorrega(el, lado) { if (el && pode()) anima(el, [{ transform: `translateX(${lado < 0 ? 0 : 100}%)` }, { transform: `translateX(${lado < 0 ? 100 : 0}%)` }], { duration: 240 }); }
  function chega(el) { if (el && pode()) anima(el, [{ opacity: 0, transform: 'translateY(16px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 320 }); }
  aplicar(); if (document.body) vigiar(); else document.addEventListener('DOMContentLoaded', vigiar); acorda();
  return { ligar, pode, tela, trilho, salvou, casa, passo, rola: e => { if (e && pode()) rola(e); }, escorrega, tema, festa, chega, sair, fantasma, medir };
})();

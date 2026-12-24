// ══════════════════════════════════════════════════════════════════════════════
// O JEITO DO CELULAR (7.0): menu embaixo, voltar do Android, tabela em cartão, instalar, atualizar e lembrar da cópia
// ══════════════════════════════════════════════════════════════════════════════
// Carrega por último. O app.js chama Cel.moldura() quando a moldura do programa fica pronta; o resto se liga sozinho.
'use strict';
const Cel = window.Cel = (() => {
  const raiz = document.documentElement, pequena = matchMedia('(max-width:899px)'), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  raiz.classList.add('cel');

  // ── Menu de baixo e menu inteiro ────────────────────────────────────────────
  const BARRA = { office: [['dashboard', 'home', 'Início'], ['animals', 'cow', 'Bovinos'], ['field', 'plus', 'Registrar', 1], ['finance', 'cash', 'Dinheiro'], ['', 'menu', 'Menu']], field: [['field', 'home', 'Início'], ['animals', 'cow', 'Bovinos'], ['tasks', 'check', 'Tarefas'], ['', 'menu', 'Menu']] };
  function moldura() {
    const r = $('root'); $('cel-barra')?.remove(); $('cel-veu')?.remove(); const b = document.createElement('nav'); b.id = 'cel-barra'; b.setAttribute('aria-label', 'Telas principais');
    b.innerHTML = BARRA[APP_MODE === 'field' ? 'field' : 'office'].filter(x => !x[0] || (temTela(x[0]) && planAllows(x[0]))).map(([p, i, n, mais]) => `<button type="button" data-p="${p}" class="${mais ? 'mais' : ''}">${mais ? `<i>${ic(i, 26)}</i>` : ic(i, 22)}<span>${n}</span></button>`).join('');
    b.onclick = e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.p) { menu(false); navigate(x.dataset.p); $('content').scrollTop = 0; } else menu(!raiz.classList.contains('menu-aberto')); }; r.appendChild(b);
    const v = document.createElement('div'); v.id = 'cel-veu'; v.onclick = () => menu(false); r.appendChild(v); $('sidebar').addEventListener('click', e => { if (e.target.closest('button,.nav-item')) menu(false); }); menu(false); tela();
  }
  const temTela = p => p === 'field' || !Lida.escondidas().has(p);
  const menu = v => { raiz.classList.toggle('menu-aberto', !!v); if (v) { const a = document.querySelector('#sidebar .nav-item.active'); if (a) a.scrollIntoView({ block: 'center' }); } };
  function tela() { if (raiz.dataset.tela !== currentPage) { raiz.dataset.tela = currentPage; menu(false); } $$('#cel-barra button').forEach(b => b.classList.toggle('ativo', !!b.dataset.p && b.dataset.p === currentPage)); }

  // ── Tabela em cartão ────────────────────────────────────────────────────────
  // Cada casa ganha o nome da coluna dela. Só as largas: tabela de duas ou três colunas cabe do jeito que é.
  function cartoes(onde) {
    if (!pequena.matches) return; $$('table', onde).forEach(t => {
      if (t.dataset.cel === '1' || t.closest('.sem-cartao')) return; const ths = $$('thead tr:last-child th', t); if (!ths.length) return; t.dataset.cel = '1';
      const largo = t.closest('.table-wrap') || t.parentElement; if (ths.length < 4 && t.scrollWidth <= largo.clientWidth + 1) return; const nomes = ths.map(h => h.textContent.replace(/\s+/g, ' ').replace(/[↑↓▲▼]/g, '').trim()); t.classList.add('cartoes'); $$('tbody tr, tfoot tr', t).forEach(tr => linha(tr, nomes));
    });
  }
  const DO_NUMERO = /^(n[º°o]|n[uú]mero|brinco|sisbov)\b/i;
  function linha(tr, nomes) {
    const comBrinco = nomes[1] === 'Animal' && tr.children.length > 3; if (comBrinco) { tr.children[0].className = 'brinco-da-lista'; tr.children[1].className = 'nome-da-lista'; }
    let c = 0; [...tr.children].forEach((td, i) => { const n = nomes[c] || '', vao = +td.colSpan || 1, txt = td.textContent.trim(), bts = td.querySelectorAll('button,a.btn').length; c += vao; if (comBrinco && i < 2) return; td.classList.remove('titulo', 'inteira', 'botoes', 'vazia');
      if (vao > 1) td.classList.add('inteira'); else if (bts && (!n || /^a[çc][õo]es$/i.test(n)) ) td.classList.add('botoes'); else if (!txt && !td.querySelector('svg,img,input')) td.classList.add('vazia'); else if (i === 0 || (i === 1 && !nomes[0])) td.classList.add('titulo'); else if (n) td.dataset.th = n; });
  }
  // Botões do alto: o principal na frente, os de nome curto juntos, os compridos por último. Assim cabem em menos linhas.
  function botoesDoTopo() { $$('#topbar-actions > button').forEach(b => { const o = b.classList.contains('btn-primary') ? '-1' : b.textContent.trim().length > 11 ? '2' : '1'; if (b.style.order !== o) b.style.order = o; }); }
  // Filtros dos Bovinos: ficam atrás de um botão, para a lista aparecer logo.
  let comFiltros = false;
  function filtros() {
    const c = document.getElementById('content'); if (!c || currentPage !== 'animals' || !pequena.matches || c.querySelector('.cel-filtros')) return; const l = [...c.children].filter(e => e.classList.contains('flex') && e.classList.contains('mb-14')); if (!l.length) return;
    const x = filters, n = [x.status !== 'Ativo', x.sex !== 'Todos', x.breed !== 'Todas', x.lote, x.age !== 'Todas', x.jeito, x.minWeight || x.maxWeight, x.flag !== 'Todos'].filter(Boolean).length, w = document.createElement('div'), total = l[l.length - 1].querySelector('.text-sm:last-child');
    w.className = 'cel-filtros' + (comFiltros ? ' aberto' : ''); w.innerHTML = `<button type="button" class="btn btn-secondary">${ic('search', 15)} Filtrar${n ? ` (${n})` : ''}</button><span>${escHtml(total ? total.textContent : '')}</span>`; w.firstChild.onclick = () => { comFiltros = !comFiltros; w.classList.toggle('aberto', comFiltros); }; c.insertBefore(w, l[0]); l.forEach(e => w.appendChild(e));
  }
  let vez = 0; const olhar = () => { if (vez) return; vez = requestAnimationFrame(() => { vez = 0; filtros(); cartoes(document.body); botoesDoTopo(); tela(); ultimaCopia(); }); };

  // ── Teclado aberto ──────────────────────────────────────────────────────────
  // No iPhone o teclado cobre a página sem avisar: a janela encolhe até caber acima dele, e o Salvar continua à vista.
  // No Android a página já encolhe sozinha (interactive-widget, no index.html). Nos dois, o menu de baixo sai da frente.
  const vv = window.visualViewport || { height: innerHeight, offsetTop: 0, scale: 1, addEventListener() {} }; let alta = 0, larga = 0;
  const digitando = () => { const e = document.activeElement; return !!e && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|file|range|color|date|month|time)$/.test(e.type))); };
  function teclado() {
    if (innerWidth !== larga) { larga = innerWidth; alta = 0; } alta = Math.max(alta, innerHeight); const era = raiz.classList.contains('teclado'), aberto = pequena.matches && digitando() && vv.scale < 1.05 && (innerHeight - vv.height > 120 || innerHeight < alta * .78);
    if (aberto) { raiz.style.setProperty('--alto', Math.round(vv.offsetTop) + 'px'); raiz.style.setProperty('--visivel', Math.round(vv.height) + 'px'); } raiz.classList.toggle('teclado', aberto);
    if (aberto && !era) setTimeout(() => { if (digitando()) document.activeElement.scrollIntoView({ block: 'center' }); }, 60); else if (!aberto && era) scrollTo(0, 0);
  }
  vv.addEventListener('resize', teclado); vv.addEventListener('scroll', teclado); addEventListener('resize', teclado); addEventListener('focusin', () => setTimeout(teclado, 350)); addEventListener('focusout', () => setTimeout(teclado, 120));

  // ── O botão "voltar" do Android ─────────────────────────────────────────────
  // Fecha o que está por cima; sem nada por cima, volta para o Início; no Início, avisa e sai no segundo toque.
  let guarda = false, saindo = 0; const armar = () => { if (!guarda) { guarda = true; try { history.pushState({ gc: 1 }, ''); } catch (e) {} } };
  function voltar() {
    const folhaAberta = $$('.cel-folha').pop(); if (folhaAberta) { folhaAberta.remove(); return true; } const janelas = () => $$('.modal-overlay,.confirm-overlay'), n = janelas().length, topo = janelas().pop();
    if (topo) {   // o mesmo caminho da tecla Esc: se já havia algo digitado, pergunta antes de perder
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); if (topo.isConnected && janelas().length === n) { const x = topo.querySelector('#cn,#modal-cancel,#modal-close-btn,.modal-close:not(.modal-ajuda)'); if (x) x.click(); else topo.remove(); } return true;
    }
    if (raiz.classList.contains('menu-aberto')) { menu(false); return true; } if (window.Ajuda && Ajuda.aberta && Ajuda.aberta()) { Ajuda.fechar(); return true; }
    const f = document.getElementById('flow-overlay'); if (f) { const x = f.querySelector('[data-voltar],.flow-back') || [...f.querySelectorAll('button')].find(b => /voltar|cancelar|sair|fechar/i.test(b.textContent + b.title)); if (x) { x.click(); return true; } }
    const casa = APP_MODE === 'field' ? 'field' : 'dashboard'; if (document.getElementById('content') && currentPage !== casa) { navigate(casa); $('content').scrollTop = 0; return true; } return false;
  }
  addEventListener('popstate', () => { guarda = false; if (voltar()) { armar(); return; } if (Date.now() - saindo < 2500) { history.back(); return; } saindo = Date.now(); if (typeof toast === 'function' && document.getElementById('toast-container')) toast('Toque em voltar mais uma vez para sair.', 'info'); });
  addEventListener('click', armar, true);

  // ── Folha para imprimir ou mandar ───────────────────────────────────────────
  // O computador abre outra janela. Aqui a folha aparece por cima, do tamanho da tela; dá para aproximar, imprimir ou mandar.
  function folha(html) {
    const nome = ((/<title>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || 'Relatório').replace(/&amp;/g, '&').replace(/<[^>]+>/g, ''), d = document.createElement('div'); d.className = 'cel-folha';
    d.innerHTML = `<header><b></b><button type="button" class="btn-icon" data-f="zoom" title="Aproximar">${ic('search', 18)}</button><button type="button" class="btn-icon" data-f="fecha" title="Fechar">${ic('x', 18)}</button></header><div><div class="rolo"><iframe title="Folha"></iframe></div></div><footer><button type="button" class="btn btn-secondary" data-f="manda">${ic('share', 16)} Mandar</button><button type="button" class="btn btn-primary" data-f="imprime">${ic('print', 16)} Imprimir ou PDF</button></footer>`;
    d.querySelector('b').textContent = nome; const f = d.querySelector('iframe'), rolo = d.querySelector('.rolo'), area = rolo.parentElement; let perto = false;
    const ajusta = () => { try { const alt = Math.max(400, f.contentDocument.documentElement.scrollHeight), z = perto ? 1 : Math.min(1, (area.clientWidth - 20) / 794); f.style.height = alt + 'px'; f.style.transform = `scale(${z})`; rolo.style.width = 794 * z + 'px'; rolo.style.height = alt * z + 'px'; } catch (e) {} };
    f.onload = () => { ajusta(); setTimeout(ajusta, 400); }; f.srcdoc = html;
    d.onclick = async e => { const b = e.target.closest('[data-f]'); if (!b) return; const q = b.dataset.f; if (q === 'fecha') d.remove(); else if (q === 'zoom') { perto = !perto; ajusta(); } else if (q === 'imprime') { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (x) { toast('Este navegador não imprime. Use Mandar.', 'warn'); } } else { const r = await window.gadoAPI.shareHtml(nome, html); if (r.como === 'baixou') toast('A folha ficou nos downloads do celular.', 'info'); } };
    document.body.appendChild(d);
  }

  // ── Instalar na tela inicial ────────────────────────────────────────────────
  const UA = navigator.userAgent, iphone = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), android = /Android/.test(UA), dentroDeOutro = /Instagram|FBAN|FBAV|FB_IAB|Line\/|MicroMessenger|TikTok|musical_ly|Snapchat/i.test(UA);
  const instalado = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches; let convite = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; if (typeof currentPage !== 'undefined' && currentPage === 'dashboard' && document.getElementById('content')) renderPage(); }); addEventListener('appinstalled', () => { convite = null; try { localStorage.setItem('gc_instalou', '1'); } catch (e) {} });
  window.instalarNoCelular = async () => { if (!convite) { comoInstalar(); return; } const c = convite; convite = null; c.prompt(); try { const r = await c.userChoice; if (r.outcome === 'accepted') toast('Pronto! Procure o GadoControl na tela inicial.', 'success'); } catch (e) {} if (currentPage === 'dashboard') renderPage(); };
  const PASSOS = { iphone: ['Toque em <b>Compartilhar</b> ' + ic('share', 20) + ', no pé da tela ou nos três pontinhos.', 'Role e toque em <b>Adicionar à Tela de Início</b>.', 'Toque em <b>Adicionar</b> e abra pelo desenho novo na tela do celular.'], android: ['Toque nos <b>três pontinhos</b>, no alto do navegador.', 'Toque em <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>.', 'Abra pelo desenho novo na tela do celular.'] };
  const passos = l => `<ol class="cel-passos">${l.map((t, i) => `<li><i>${i + 1}</i><span>${t}</span></li>`).join('')}</ol>`;
  function comoInstalar() { openModal(`${ic('addHome', 18)} Pôr na tela inicial`, passos(PASSOS[iphone ? 'iphone' : 'android']) + '<div class="text-sm text-muted">Ele abre como um aplicativo e funciona sem internet.</div>', null); }

  // Antes de tudo: o navegador guarda dados? Está dentro do Instagram? É iPhone sem instalar?
  async function antesDeAbrir() {
    if (dentroDeOutro) {
      const jeito = passos(['Toque nos <b>três pontinhos</b>, no alto da tela.', `Toque em <b>Abrir no navegador</b> ou <b>Abrir no ${iphone ? 'Safari' : 'Chrome'}</b>.`]), botao = `<a class="btn btn-primary w-full mt-16" href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end">Abrir no Chrome</a><div class="text-sm text-muted mt-16">Não abriu? Faça assim:</div>`;
      entrada('Abra no navegador do celular', 'Você está no navegador de dentro de outro aplicativo. Ele não guarda os seus dados.', (android ? botao : '') + jeito, ''); return true;
    }
    try { await window.gadoAPI.pronto; } catch (e) { entrada('Este navegador não guarda dados', 'O GadoControl grava tudo no próprio celular, e aqui não dá para gravar. Pode ser uma aba anônima, ou o celular sem espaço.', passos(['Feche a aba anônima, se for o caso.', `Abra no <b>${iphone ? 'Safari' : 'Chrome'}</b>, em uma aba comum.`, 'Se continuar, libere espaço no celular.']), '<button type="button" class="btn btn-primary w-full" onclick="location.reload()">Tentar de novo</button>'); return true; }
    if (iphone && !instalado() && !sabeDoRisco()) {
      const lic = await window.gadoAPI.checkLicense().catch(() => null); if (lic && lic.activated) return false;   // já estava usando: abre, e o Painel avisa
      entrada('Primeiro, ponha na tela do iPhone', 'Leva dez segundos. Assim ele abre como um aplicativo, funciona sem internet e o iPhone não apaga os seus dados.', passos(PASSOS.iphone), `<button type="button" class="btn-ghost w-full" style="justify-content:center" onclick="Cel.semInstalar()">Só quero experimentar aqui</button>`); return true;
    } return false;
  }
  const sabeDoRisco = () => { try { return sessionStorage.getItem('gc_sem_instalar') === '1'; } catch (e) { return false; } };
  const semInstalar = () => { try { sessionStorage.setItem('gc_sem_instalar', '1'); } catch (e) {} init(); };
  const entrada = (titulo, texto, meio, pe) => { molduraEntrada(`<div class="card"><div class="mb-14" style="display:flex;align-items:center;gap:14px"><div style="line-height:0">${logoMark(50, '#5cbf86')}</div><div style="font-family:var(--font-head);font-size:25px;font-weight:700;line-height:1.12">${titulo}</div></div><div style="font-size:15.5px;line-height:1.55">${texto}</div>${meio}${pe}</div>`); };

  // ── Lembretes no Painel ─────────────────────────────────────────────────────
  // Perdeu o celular, perdeu os dados. Por isso o lembrete da cópia é mais insistente que o do computador.
  let mandou; const dias = d => (d ? Math.floor((Date.now() - new Date(d)) / 864e5) : null), adiado = k => { try { return +localStorage.getItem('gc_adia_' + k) > Date.now(); } catch (e) { return false; } };
  window.adiarAviso = (k, n) => { try { localStorage.setItem('gc_adia_' + k, Date.now() + n * 864e5); } catch (e) {} renderPage(); };
  function lembretes() {
    const s = STATE.settings || {}, r = []; if (isReadOnly()) return ''; if (mandou === undefined) { mandou = null; window.gadoAPI.ultimaCopiaFora().then(v => { mandou = v || null; if (v && currentPage === 'dashboard') renderPage(); }); }
    if (iphone && !instalado()) r.push(`<div class="cel-aviso alerta">${ic('warning', 24)}<div><b>Os dados podem sumir daqui.</b><br>Sem estar na tela inicial, o iPhone apaga o que fica 7 dias sem uso.</div><button class="btn btn-primary" onclick="instalarNoCelular()">Como pôr na tela</button></div>`);
    else if (!instalado() && !adiado('instalar') && (convite || android)) r.push(`<div class="cel-aviso">${ic('addHome', 26)}<div><b>Deixe na tela do celular</b><br>Abre como um aplicativo, com e sem internet.</div><button class="btn btn-primary" onclick="instalarNoCelular()">Instalar</button><button class="btn-ghost" onclick="adiarAviso('instalar',7)">Depois</button></div>`);
    const n = dias(mandou), usa = dias(s.desde); if (!s.exemplos && STATE.animals.length > 4 && !adiado('copia') && (n === null ? usa !== null && usa >= 2 : n >= 7)) r.push(`<div class="cel-aviso alerta">${ic('shield', 24)}<div><b>${n === null ? 'A fazenda só existe neste celular.' : `Faz ${n} dias que você não guarda uma cópia fora.`}</b><br>Mande a cópia para você mesmo no WhatsApp. Se o celular se perder, você abre tudo em outro.</div><button class="btn btn-primary" onclick="exportData()">${ic('share', 16)} Mandar a cópia</button><button class="btn-ghost" onclick="adiarAviso('copia',2)">Depois</button></div>`);
    return r.join('');
  }
  const copiou = () => { mandou = new Date().toISOString(); if (currentPage === 'dashboard') renderPage(); else ultimaCopia(); };
  function ultimaCopia() { const e = document.getElementById('cel-ultima'); if (!e) return; const n = dias(mandou), t = n === null ? 'Você ainda não mandou nenhuma cópia.' : `Última cópia mandada: ${n === 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`}.`; if (e.textContent !== t) e.textContent = t; if (mandou === undefined) { mandou = null; window.gadoAPI.ultimaCopiaFora().then(v => { mandou = v || null; ultimaCopia(); }); } }

  // ── Abrir sem internet e versão nova ────────────────────────────────────────
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    let troca = false; const ini = Date.now(); navigator.serviceWorker.addEventListener('controllerchange', () => { if (troca) location.reload(); });
    const pronta = w => { if (!navigator.serviceWorker.controller) return;   // primeira vez: não há versão velha para trocar
      const vai = () => { troca = true; w.postMessage('trocar'); }; if (Date.now() - ini < 4000 && !$$('.modal-overlay').length) { vai(); return; }   // acabou de abrir: troca já
      if (document.getElementById('cel-nova')) return; const d = document.createElement('div'); d.id = 'cel-nova'; d.innerHTML = '<span>Tem versão nova do GadoControl.</span><button type="button">Atualizar</button><button type="button" class="x" title="Depois">✕</button>'; d.children[1].onclick = vai; d.children[2].onclick = () => d.remove(); document.body.appendChild(d); };
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(reg => { const olha = w => { if (!w) return; const f = () => { if (w.state === 'installed') pronta(w); }; f(); w.addEventListener('statechange', f); }; olha(reg.waiting); reg.addEventListener('updatefound', () => olha(reg.installing)); let ult = Date.now(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - ult > 36e5) { ult = Date.now(); reg.update().catch(() => {}); } }); }).catch(e => console.error('Abrir sem internet:', e && e.message)));
  }

  document.addEventListener('DOMContentLoaded', () => { new MutationObserver(olhar).observe(document.body, { childList: true, subtree: true }); olhar(); });
  return { moldura, menu, tela, cartoes, voltar, pequena, folha, antesDeAbrir, semInstalar, lembretes, copiou, comoInstalar, instalado };
})();

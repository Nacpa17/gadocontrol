'use strict';
// ══════════════════════════════════════════════════════════════════════════════
// ── LOTES, HORA DE VENDER, QUEM FICOU PARA TRÁS E ABATES (6.7) ────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Lote é um grupo que a pessoa acompanha junto, mesmo mudando de pasto. (No código, animal.lot é o PASTO; animal.groupId é o lote.)
//   STATE.groups     = { id, name, start, goal, buy, notes, closed }          goal = peso de venda, buy = quanto pagou no lote
//   STATE.slaughters = { id, date, buyer, heads, live, carcass, price, value, notes }
(() => {
const num = Lida.num, mais = (iso, n) => isoLocal(addDias(iso, n)), vale = v => $(v) ? $(v).value.trim() : '';
const grupos = () => STATE.groups || [], grupo = id => grupos().find(g => g.id === id);
const ativos = () => STATE.animals.filter(a => a.status === 'Ativo');
const doGrupo = id => ativos().filter(a => a.groupId === id);
const media = l => l.length ? l.reduce((s, x) => s + x, 0) / l.length : null;
Lida.nomeDoLote = a => (a.groupId && grupo(a.groupId)?.name) || '';

// ── Contas do peso ────────────────────────────────────────────────────────────
// Ganho por dia de agora: da última pesagem até a primeira com pelo menos 45 dias de distância. Pesagens muito juntas enganam.
Lida.ganho = l => {
  if (!l || l.length < 2) return null; const u = l[l.length - 1]; let i = l.length - 2; while (i > 0 && diasEntre(l[i].date, u.date) < 45) i--;
  const d = diasEntre(l[i].date, u.date); return d >= 7 ? (u.weight - l[i].weight) / d : null;
};
// Peso de hoje: a última pesagem mais o que ele deve ter ganhado de lá para cá (no máximo 120 dias de conta)
Lida.pesoHoje = (a, l) => { const u = l && l[l.length - 1], base = u ? u.weight : a.weight || 0; if (!u || !base) return { kg: base, dias: 0, conta: false }; const g = Lida.ganho(l), d = Math.max(0, diasEntre(u.date, hojeISO()));
  return g && g > 0 && d > 0 ? { kg: base + g * Math.min(d, 120), dias: d, conta: true } : { kg: base, dias: d, conta: false }; };
// Rendimento de carcaça: o que a pessoa escolheu, a média dos abates dela nos últimos dois anos (10 cabeças ou mais) ou 52%
Lida.rendimento = () => { const s = num((STATE.settings || {}).rendimento); if (s >= 40 && s <= 65) return s / 100; const m = mediaDosAbates(mais(hojeISO(), -730)); return m && m.heads >= 10 ? Math.min(.65, Math.max(.4, m.pct)) : .52; };
const mediaDosAbates = de => { const l = (STATE.slaughters || []).filter(x => num(x.live) > 0 && num(x.carcass) > 0 && (!de || x.date >= de)); if (!l.length) return null; const v = l.reduce((s, x) => s + num(x.live), 0), c = l.reduce((s, x) => s + num(x.carcass), 0); return { pct: c / v, heads: l.reduce((s, x) => s + num(x.heads), 0), n: l.length }; };
const pct = v => `${nf(v * 100, 1).replace(',0', '')}%`;
Lida.pctRend = () => pct(Lida.rendimento());
// Quanto custa um animal por dia: o trato do lote dele, quando existe, mais as outras despesas divididas por cabeça
const COMIDA = ['Ração', 'Sal mineral', 'Suplemento'];
Lida.custoPorDia = () => { const s = num((STATE.settings || {}).custoDia); if (s > 0) return { fixo: s, resto: s, comida: 0 };
  const c = custoDoRebanho(), n = c.ativos.length; if (!n) return { resto: 0, comida: 0 }; const ate = hojeISO(), de = mais(ate, -365), f = (STATE.financial || []).map(normalizeFinRecord).filter(x => x.date > de && x.date <= ate && x.kind === 'Despesa' && COMIDA.includes(x.category)).reduce((t, x) => t + (x.value || 0), 0);
  return { resto: Math.max(0, c.total - f) / n / 365, comida: f / n / 365 }; };
const custoDoAnimal = (a, c) => c.fixo ? c.fixo : c.resto + ((c.trato = c.trato || Lida.contaDoTrato())(a) || c.comida);

// ══ LOTES ═════════════════════════════════════════════════════════════════════
const tratoDoLote = id => (STATE.feedLog || []).filter(f => f.alvo && f.alvo.k === 'g' && f.alvo.v === id).reduce((s, f) => s + (f.itens || []).reduce((t, i) => t + num(i.custo), 0), 0);
function resumo(g, pes) {
  const l = doGrupo(g.id), h = l.map(a => ({ a, p: Lida.pesoHoje(a, pes.get(a.id)), g: Lida.ganho(pes.get(a.id)) })), comPeso = h.filter(x => x.p.kg > 0), kg = media(comPeso.map(x => x.p.kg)), gan = media(h.filter(x => x.g !== null).map(x => x.g));
  const vend = STATE.animals.filter(a => a.groupId === g.id && a.status === 'Vendido'), mort = STATE.animals.filter(a => a.groupId === g.id && a.status === 'Morto');
  const falta = g.goal && kg ? g.goal - kg : null, quando = falta === null ? '' : falta <= 0 ? 'ja' : gan > 0 ? mais(hojeISO(), Math.ceil(falta / gan)) : '';
  return { l, n: l.length, kg, gan, semPeso: l.length - comPeso.length, vend, mort, quando, trato: tratoDoLote(g.id), dias: Math.max(0, diasEntre(g.start, g.closed || hojeISO())), pastos: [...new Set(l.map(a => a.lot).filter(Boolean))], pct: g.goal && kg ? Math.min(100, kg / g.goal * 100) : null };
}
window.renderLots = function () {
  $('topbar-actions').innerHTML = `<button class="btn btn-secondary" onclick="showPurchases()">${ic('cow', 16)} Comprar gado</button><button class="btn btn-primary" onclick="showLotForm()">${ic('plus', 16)} Novo lote</button>`;
  if (!grupos().length) { $('content').innerHTML = Lida.vazio('cow', 'Nenhum lote', 'Junte os animais que você acompanha juntos: o lote da engorda, os bezerros deste ano, as novilhas. O lote continua o mesmo quando muda de pasto.', `<button class="btn btn-primary" onclick="showLotForm()">${ic('plus', 16)} Criar o primeiro lote</button>`); return; }
  const pes = pesagensPorAnimal(), ab = grupos().filter(g => !g.closed), fe = grupos().filter(g => g.closed), sem = ativos().filter(a => !a.groupId || !grupo(a.groupId)).length;
  $('content').innerHTML = `
    <div class="grade-est">${ab.map(g => cartaoLote(g, resumo(g, pes))).join('') || '<div class="card text-sm text-muted">Nenhum lote aberto.</div>'}</div>
    ${sem ? `<div class="text-sm text-muted mt-16">${qtos(sem, 'animal está', 'animais estão')} sem lote.</div>` : ''}
    ${fe.length ? `<div class="section-title mb-12 mt-20">${ic('check', 16)} Lotes encerrados</div><div class="card" style="padding:0;overflow-x:auto"><table><thead><tr><th>Lote</th><th>De</th><th>Até</th><th>Vendidos</th><th>Recebeu</th><th>Compra e trato</th><th>Sobrou</th><th></th></tr></thead><tbody>${fe.map(g => { const r = resumo(g, pes), v = r.vend.reduce((s, a) => s + num(a.soldValue), 0), c = num(g.buy) + r.trato; return `<tr><td style="font-weight:600">${escHtml(g.name)}</td><td>${fmtDate(g.start)}</td><td>${fmtDate(g.closed)}</td><td>${r.vend.length}</td><td>${fmt(v)}</td><td>${c ? fmt(c) : '—'}</td><td style="font-weight:700;color:var(--${v - c < 0 ? 'danger' : 'accent'})">${c ? fmt(v - c) : '—'}</td><td><div class="flex gap-4"><button class="btn-ghost btn-sm" onclick="reopenLot(${jsAttr(g.id)})">Reabrir</button><button class="btn-icon" title="Excluir" onclick="delLot(${jsAttr(g.id)})">${ic('trash', 16)}</button></div></td></tr>`; }).join('')}</tbody></table></div><div class="text-xs text-muted mt-8">Sobrou é o que recebeu menos a compra e o trato lançado. Não conta pasto, salário nem vacina.</div>` : ''}`;
};
function cartaoLote(g, r) {
  const linha = (a, b, c = '') => `<div class="flex justify-between gap-8" style="font-size:13px;padding:3px 0"><span class="text-muted">${a}</span><b${c ? ` style="color:var(--${c})"` : ''}>${b}</b></div>`;
  return `<div class="card est-card" style="--c:var(--accent)">
      <div class="flex justify-between items-start gap-8"><div style="min-width:0"><div class="est-nome">${escHtml(g.name)}</div><div class="text-xs text-muted">${nDias(r.dias)}${r.pastos.length ? ' · ' + escHtml(r.pastos.slice(0, 2).join(' e ')) + (r.pastos.length > 2 ? ` e mais ${r.pastos.length - 2}` : '') : ''}</div></div>
        <div class="flex gap-4">${btEditar(`showLotForm(${jsAttr(g.id)})`)}<button class="btn-icon" title="Excluir" onclick="delLot(${jsAttr(g.id)})">${ic('trash', 16)}</button></div></div>
      <div class="est-saldo">${qtos(r.n, 'cabeça', 'cabeças')}</div>
      <div class="mt-6">${linha('Peso médio hoje', r.kg ? `${nf(r.kg, 0)} kg` : 'sem peso')}${linha('Ganho por dia', r.gan === null ? 'pese duas vezes' : `${r.gan.pt(3)} kg`, r.gan === null ? '' : r.gan >= .4 ? 'accent' : r.gan > 0 ? 'warn' : 'danger')}
      ${planAllows('feed') && r.trato ? linha('Trato até hoje', `${fmt(r.trato)}${r.n ? ` (${fmt(r.trato / r.n)} por cabeça)` : ''}`) : ''}${r.vend.length ? linha('Já vendidos', `${r.vend.length}, ${fmt(r.vend.reduce((s, a) => s + num(a.soldValue), 0))}`) : ''}${r.mort.length ? linha('Morreram', r.mort.length, 'danger') : ''}</div>
      ${g.goal ? `<div class="progress-bar mt-10 mb-6"><div class="progress-fill" style="width:${r.pct || 0}%;background:var(--accent)"></div></div><div style="font-size:13px;font-weight:600">${r.quando === 'ja' ? `<span style="color:var(--accent)">Já chegou nos ${nf(g.goal)} kg</span>` : r.quando ? `Chega nos ${nf(g.goal)} kg em ${fmtDate(r.quando)}` : `Meta de ${nf(g.goal)} kg`}</div>` : ''}
      ${r.semPeso ? `<div class="text-xs mt-4" style="color:var(--warn)">${qtos(r.semPeso, 'animal', 'animais')} sem peso</div>` : ''}
      <div class="est-bts"><button class="btn btn-secondary btn-sm" onclick="showLotAnimals(${jsAttr(g.id)})">Escolher animais</button>${r.n ? `<button class="btn btn-secondary btn-sm" onclick="showLotMove(${jsAttr(g.id)})">Mudar de pasto</button><button class="btn btn-secondary btn-sm" onclick="sellLot(${jsAttr(g.id)})">Vender</button>` : ''}
        <button class="btn-ghost btn-sm" onclick="closeLot(${jsAttr(g.id)})">Encerrar</button></div>
    </div>`;
}
window.showLotForm = function (editId, depois) {
  const ex = grupo(editId);
  openModal(`${ic('cow', 18)} ${ex ? 'Editar' : 'Novo'} lote`, `
    <div class="form-group mb-12"><div class="label">Nome *</div><input id="gr-n" placeholder="Ex: Engorda 2027, Novilhas, Bezerros de agosto" maxlength="50"></div>
    <div class="grid-2 gap-12 mb-12"><div class="form-group"><div class="label">Começou em</div><input type="date" id="gr-d" value="${hojeISO()}"></div>
      <div class="form-group"><div class="label">Vender com quantos kg?</div><input type="number" id="gr-g" placeholder="Ex: 540 (opcional)"></div></div>
    <div class="grid-2 gap-12"><div class="form-group"><div class="label">Quanto pagou no lote? (R$)</div><input type="number" id="gr-b" placeholder="Se comprou"></div>
      <div class="form-group"><div class="label">Observação</div><input id="gr-o" placeholder="Opcional" maxlength="200"></div></div>`, async close => {
    const name = vale('gr-n'); if (!name) { toast('Escreva o nome do lote.', 'error'); return; }
    if (grupos().some(g => g !== ex && !g.closed && semAcento(g.name) === semAcento(name))) { toast('Já existe um lote com esse nome.', 'error'); return; }
    const g = guardarEm('groups', ex, { name, start: vale('gr-d'), goal: num(vale('gr-g')) || 0, buy: num(vale('gr-b')) || 0, notes: vale('gr-o'), closed: ex ? ex.closed || '' : '' });
    await saveState(); toast(ex ? 'Lote atualizado!' : 'Lote criado! Agora escolha os animais.'); close(); if (depois) return depois(g); if (currentPage === 'lots') renderLots(); if (!ex) showLotAnimals(g.id);
  });
  if (ex) preencher({ 'gr-n': ex.name, 'gr-d': ex.start, 'gr-g': ex.goal || '', 'gr-b': ex.buy || '', 'gr-o': ex.notes });
};
// Lista de animais para marcar, com busca e atalhos. Serve ao lote e ao tratamento.
Lida.listaDeAnimais = (p, marcados, extra = () => '', so = () => true) => { const m = new Set(marcados), o = ordenarPorNumero(ativos().filter(so)), l = [...o.filter(a => m.has(a.id)), ...o.filter(a => !m.has(a.id))]; return `
    <div class="flex gap-8 mb-8" style="flex-wrap:wrap"><input id="${p}-b" placeholder="Nome ou número" oninput="Lida.filtrar('${p}')" style="flex:1;min-width:130px">
      <select id="${p}-f" onchange="Lida.filtrar('${p}')" style="width:auto;max-width:190px"><option value="">Todos os pastos</option>${STATE.pastures.map(x => `<option value="p:${escAttr(x.name)}">${escHtml(x.name)}</option>`).join('')}${grupos().filter(g => !g.closed).map(g => `<option value="g:${escAttr(g.id)}">Lote ${escHtml(g.name)}</option>`).join('')}</select>
      <button type="button" class="btn-ghost btn-sm" onclick="Lida.marcar('${p}',true)">Marcar os da lista</button><button type="button" class="btn-ghost btn-sm" onclick="Lida.marcar('${p}',false)">Limpar</button></div>
    <div style="max-height:250px;overflow-y:auto;background:var(--bg);border-radius:8px;padding:8px" onchange="Lida.contar('${p}')">${l.map(a => `<label class="checkbox-row ${p}-l" data-n="${escAttr(semAcento(a.name) + ' ' + semAcento(numAnimal(a)))}" data-p="${escAttr(a.lot || '')}" data-g="${escAttr(a.groupId || '')}" style="padding:6px 4px"><input type="checkbox" class="${p}-c" value="${escAttr(a.id)}" ${m.has(a.id) ? 'checked' : ''}>
      <span style="font-size:13px">${escHtml(a.name || 'Sem nome')} <span class="text-muted">nº ${escHtml(numAnimal(a))}</span></span><span style="margin-left:auto;font-size:12px" class="text-muted">${extra(a) || classifyAnimal(a)}</span></label>`).join('')}</div>
    <div class="text-xs text-muted mt-8" id="${p}-q">${m.size === 1 ? '1 marcado' : `${m.size} marcados`}</div>`; };
Lida.filtrar = p => { const q = semAcento(vale(p + '-b')), f = vale(p + '-f'); document.querySelectorAll(`.${p}-l`).forEach(e => { e.style.display = (!q || e.dataset.n.includes(q)) && (!f || (f[0] === 'p' ? e.dataset.p : e.dataset.g) === f.slice(2)) ? '' : 'none'; }); };
Lida.marcar = (p, on) => { document.querySelectorAll(`.${p}-l`).forEach(e => { if (e.style.display !== 'none') e.querySelector('input').checked = on; }); Lida.contar(p); };
Lida.marcados = p => [...document.querySelectorAll(`.${p}-c:checked`)].map(c => c.value);
Lida.contar = p => { const n = Lida.marcados(p).length; if ($(p + '-q')) $(p + '-q').textContent = n === 1 ? '1 marcado' : `${n} marcados`; };
window.showLotAnimals = function (id) {
  const g = grupo(id); if (!g) return;
  openModal(`${ic('cow', 18)} Animais do lote ${escHtml(g.name)}`, `<div class="text-xs text-muted mb-10">Cada animal fica em um lote só. Marcar aqui tira ele do outro.</div>${Lida.listaDeAnimais('ga', doGrupo(id).map(a => a.id), a => a.groupId && a.groupId !== id && grupo(a.groupId) ? 'está em ' + escHtml(grupo(a.groupId).name) : '')}`, async close => {
    const m = new Set(Lida.marcados('ga')); ativos().forEach(a => { if (m.has(a.id)) a.groupId = id; else if (a.groupId === id) delete a.groupId; });
    await saveState(); toast(`${qtos(m.size, 'animal', 'animais')} no lote ${g.name}.`); close(); renderPage();
  });
};
window.showLotMove = function (id) {
  const g = grupo(id), l = doGrupo(id); if (!g || !l.length) return;
  openModal(`${ic('refresh', 18)} Mudar o lote ${escHtml(g.name)} de pasto`, `<div class="form-group"><div class="label">Para onde vão as ${l.length} cabeças?</div><select id="gm-p">${STATE.pastures.map(p => `<option value="${escAttr(p.name)}">${escHtml(p.name)}</option>`).join('')}</select></div>`, async close => {
    const d = vale('gm-p'); l.forEach(a => { a.lot = d; }); await saveState(); toast(`Lote ${g.name} em ${d}.`); close(); renderPage();
  }, { rotulo: 'Mudar' });
};
window.sellLot = id => showSaleForm(doGrupo(id).map(a => a.id));
window.closeLot = function (id) {
  const g = grupo(id), n = doGrupo(id).length; if (!g) return;
  confirmDialog(`Encerrar o lote <strong>${escHtml(g.name)}</strong>?${n ? `<br><span style="font-size:12px;color:var(--muted)">${n === 1 ? 'O animal que ainda está nele fica' : `Os ${n} animais que ainda estão nele ficam`} sem lote.</span>` : ''}`, async () => { g.closed = hojeISO(); doGrupo(id).forEach(a => { delete a.groupId; }); STATE.feedPlans = (STATE.feedPlans || []).filter(p => !(p.alvo.k === 'g' && p.alvo.v === id)); await saveState(); toast('Lote encerrado.'); renderLots(); });
};
window.reopenLot = async function (id) { const g = grupo(id); if (!g) return; if (grupos().some(x => x !== g && !x.closed && semAcento(x.name) === semAcento(g.name))) { toast('Já existe um lote aberto com esse nome.', 'error'); return; } g.closed = ''; await saveState(); toast('Lote aberto de novo.'); renderLots(); };
window.delLot = function (id) {
  const g = grupo(id); if (!g) return; const n = STATE.animals.filter(a => a.groupId === id).length;
  confirmDialog(`Excluir o lote <strong>${escHtml(g.name)}</strong>?<br><span style="font-size:12px;color:var(--muted)">Os animais continuam no rebanho${n ? ', sem lote' : ''}. O histórico do lote se perde. Para guardar, use Encerrar.</span>`, async () => { STATE.groups = grupos().filter(x => x !== g); STATE.animals.forEach(a => { if (a.groupId === id) delete a.groupId; }); STATE.feedPlans = (STATE.feedPlans || []).filter(p => !(p.alvo.k === 'g' && p.alvo.v === id)); await saveState(); toast('Lote excluído.', 'warn'); renderLots(); });
};

// ══ HORA DE VENDER ════════════════════════════════════════════════════════════
let aba = 'venda';
window.abaVender = a => { aba = a; renderSellTime(); };
window.renderSellTime = function () {
  $('topbar-actions').innerHTML = aba === 'abates' ? `<button class="btn btn-primary" onclick="showSlaughterForm()">${ic('plus', 16)} Registrar abate</button>` : aba === 'venda' ? `<button class="btn btn-secondary" onclick="showLoading()">${ic('truck', 16)} Lista de embarque</button><button class="btn btn-secondary" onclick="showSellSettings()">${ic('settings', 16)} Ajustar a conta</button><button class="btn btn-secondary" onclick="showPoster()">${ic('megaphone', 16)} Fazer cartaz</button>` : '';
  $('content').innerHTML = `<div class="filter-pills mb-16">${[['venda', 'Quando vender'], ['jeito', 'Quem dá trabalho'], ['atras', 'Quem ficou para trás'], ['abates', 'Abates']].map(([k, n]) => `<button class="pill${aba === k ? ' active' : ''}" onclick="abaVender('${k}')">${n}</button>`).join('')}</div>` + (aba === 'venda' ? quando() : aba === 'jeito' ? Lida.vendaDoJeito() : aba === 'atras' ? atrasados() : abates());
};
const TRINTA = a => { if (!a.birthDate) return ''; const d = dataLocal(a.birthDate); return isoLocal(new Date(d.getFullYear(), d.getMonth() + 30, d.getDate(), 12)); };
Lida.analiseDeVenda = () => {
  const pes = pesagensPorAnimal(), preco = currentArrobaPrice(), rend = Lida.rendimento(), c = Lida.custoPorDia(), h = hojeISO(), premio = num((STATE.settings || {}).premioChina);
  return ativos().map(a => { const st = animalStatus(a); if (ehTouro(a) || (a.sex === 'F' && (st.mode === 'cria' || st.mode === 'misto') && !(grupo(a.groupId) && grupo(a.groupId).goal)) || st.mode === 'cria') return null;
    const l = pes.get(a.id), p = Lida.pesoHoje(a, l), g = Lida.ganho(l), alvo = (grupo(a.groupId) && grupo(a.groupId).goal) || st.targetKg; if (p.kg && p.kg < alvo * .55 && !(grupo(a.groupId) && grupo(a.groupId).goal)) return null; if (!p.kg && (st.age === null || st.age < 18)) return null;
    const rende = g === null ? null : g * rend / 15 * preco, custa = custoDoAnimal(a, c), falta = alvo - p.kg, chega = !p.kg ? '' : falta <= 0 ? h : g > 0 ? mais(h, Math.ceil(falta / g)) : '', t30 = a.sex === 'M' ? TRINTA(a) : '', arrobas = p.kg * rend / 15;
    const sit = !p.kg || (g === null && falta > 0) ? 'pesar' : falta <= 0 ? 'pronto' : g <= 0 || (preco && custa && rende < custa * .9) ? 'perde' : 'segura', empata = sit === 'segura' && preco && custa && rende < custa * 1.1;
    return { a, p, g, alvo, rende, custa, falta, chega, t30, vale: arrobas * preco, sit, empata, passa: !!(t30 && t30 >= h && chega && chega > t30), premio: premio * arrobas, velho: !!(t30 && t30 < h) }; }).filter(Boolean);
};
const SIT = { pronto: ['Pode vender', 'accent'], perde: ['Não está pagando', 'danger'], segura: ['Vale segurar', 'info'], pesar: ['Falta pesar', 'warn'] };
let filtroVenda = 'Todos';
window.filtrarVenda = f => { filtroVenda = filtroVenda === f ? 'Todos' : f; renderSellTime(); };
function quando() {
  const l = Lida.analiseDeVenda(), preco = currentArrobaPrice(), n = k => l.filter(x => x.sit === k).length, h = hojeISO(); if (filtroVenda !== 'Todos' && !n(filtroVenda)) filtroVenda = 'Todos';
  if (!l.length) return Lida.vazio('target', 'Nenhum animal de venda', STATE.farmProfile?.farmingMode === 'cria' ? 'Na cria, a venda é no desmame. Esta tela é para recria, engorda e ciclo completo. Quer acompanhar um grupo? Crie um lote com peso de venda.' : 'Aqui aparecem os animais de recria e engorda, quando passam da metade do peso de venda. Para incluir novilhas ou vacas, crie um lote com peso de venda.', `<button class="btn btn-secondary" onclick="navigate('lots')">Ir para Lotes</button>`);
  const v = l.filter(x => filtroVenda === 'Todos' || x.sit === filtroVenda).sort((x, y) => ['pronto', 'perde', 'segura', 'pesar'].indexOf(x.sit) - ['pronto', 'perde', 'segura', 'pesar'].indexOf(y.sit) || String(x.chega || '9').localeCompare(String(y.chega || '9')) || compararNumero(x.a, y.a)), prontos = l.filter(x => x.sit === 'pronto'), china = l.filter(x => x.passa);
  return `
    ${!preco ? `<div class="alert-bar mb-16" style="background:var(--warn-dim);border:1px solid color-mix(in srgb,var(--warn) 30%,transparent);align-items:center"><span class="alert-icon">${ic('warning', 16)}</span><div class="text-sm" style="flex:1">Sem o preço da arroba, a conta do dinheiro não sai.</div><button class="btn btn-secondary btn-sm" onclick="navigate('prices')">Pôr o preço</button></div>` : ''}
    <div class="grid-4 mb-16">${['pronto', 'perde', 'segura', 'pesar'].map(k => `<div class="card stat-card" style="cursor:pointer;${filtroVenda === k ? `border-color:var(--${SIT[k][1]})` : ''}" onclick="filtrarVenda('${k}')"><div class="stat-number" style="font-size:26px;color:var(--${n(k) ? SIT[k][1] : 'dim'})">${n(k)}</div><div class="stat-label">${SIT[k][0]}</div></div>`).join('')}</div>
    ${prontos.length ? `<div class="flex items-center gap-12 mb-16" style="flex-wrap:wrap"><button class="btn btn-primary" onclick="sellReady()">${ic('money', 16)} Vender ${prontos.length === 1 ? 'o pronto' : `os ${prontos.length} prontos`}</button>${preco ? `<span class="text-sm">Valem cerca de <b>${fmt(prontos.reduce((s, x) => s + x.vale, 0))}</b> hoje.</span>` : ''}</div>` : ''}
    ${china.length ? `<div class="card mb-16"><div class="section-title mb-6" style="color:var(--warn)">${ic('calendar', 16)} Boi China: ${china.length === 1 ? '1 passa' : `${china.length} passam`} dos 30 meses antes do peso</div><div class="text-sm" style="line-height:1.6">Para a China, o frigorífico quer boi de até 30 meses, com no máximo quatro dentes. ${china.slice(0, 6).map(x => `<b>${escHtml(x.a.name || 'nº ' + numAnimal(x.a))}</b> até ${fmtDate(x.t30)}`).join(', ')}${china.length > 6 ? ` e mais ${china.length - 6}` : ''}.${num((STATE.settings || {}).premioChina) ? ` Perder o prêmio custa cerca de ${fmt(china.reduce((s, x) => s + x.premio, 0))}.` : ''}</div></div>` : ''}
    <div class="card" style="padding:0;overflow:hidden"><div class="table-wrap"><table><thead><tr><th>Animal</th><th>Situação</th><th>Peso hoje</th><th>Ganha por dia</th>${preco ? '<th>Rende por dia</th>' : ''}<th>Custa por dia</th><th>Peso de venda</th></tr></thead><tbody>${parteDaLista('vender', v, filtroVenda).map(x => `<tr onclick="showAnimalDetail(${jsAttr(x.a.id)})">
      <td><div class="flex items-center gap-10">${brinco(numAnimal(x.a), x.a.sex)}<div><div style="font-weight:600;font-size:13px">${escHtml(x.a.name || 'Sem nome')} ${Lida.chipDoJeito(x.a, true)}</div><div class="text-xs text-muted">${escHtml(Lida.nomeDoLote(x.a) || x.a.lot || '')}</div></div></div></td>
      <td><span class="chip" style="background:var(--${SIT[x.sit][1]}-dim);color:var(--${SIT[x.sit][1]});white-space:nowrap">${SIT[x.sit][0]}</span><div class="text-xs text-muted mt-4">${x.sit === 'pronto' ? 'Já tem o peso' : x.sit === 'segura' ? `${x.empata ? 'Está empatando. ' : ''}Chega em ${fmtDate(x.chega)}` : x.sit === 'pesar' ? 'Pese duas vezes, com 7 dias ou mais' : x.g <= 0 ? 'Parado ou perdendo peso' : 'Custa mais do que rende'}${x.t30 && x.t30 >= h && diasEntre(h, x.t30) <= 90 ? `<br>30 meses em ${fmtDate(x.t30)}` : ''}</div></td>
      <td style="white-space:nowrap"><b>${x.p.kg ? nf(x.p.kg, 0) + ' kg' : '—'}</b>${x.p.conta ? `<div class="text-xs text-muted">pela conta: pesou há ${nDias(x.p.dias)}</div>` : ''}</td>
      <td style="white-space:nowrap">${x.g === null ? '—' : x.g.pt(3) + ' kg'}</td>${preco ? `<td>${x.rende === null ? '—' : fmt(x.rende)}</td>` : ''}<td>${x.custa ? fmt(x.custa) : '—'}</td>
      <td style="white-space:nowrap">${nf(x.alvo)} kg</td></tr>`).join('')}${linhaMostrarMais('vender', v.length)}</tbody></table></div></div>
    <div class="text-xs text-muted mt-10" style="line-height:1.6">Rende por dia: o ganho de peso virado em arroba, com ${Lida.pctRend()} de rendimento e a arroba a ${preco ? fmt(preco) : 'sem preço'}. Custa por dia: ${num((STATE.settings || {}).custoDia) ? 'o valor que você pôs em Ajustar a conta' : 'as despesas dos últimos 12 meses divididas pelo gado, com o trato do lote quando você lança'}. É uma estimativa para ajudar a decidir.</div>`;
}
window.sellReady = () => showSaleForm(Lida.analiseDeVenda().filter(x => x.sit === 'pronto').map(x => x.a.id));
window.showSellSettings = function () {
  const s = STATE.settings || {}, m = mediaDosAbates(mais(hojeISO(), -730)), c = Lida.custoPorDia();
  openModal(`${ic('settings', 18)} Ajustar a conta`, `
    <div class="form-group mb-12"><div class="label">Rendimento de carcaça (%)</div><input type="number" id="aj-r" placeholder="${m && m.heads >= 10 ? `Em branco: ${pct(m.pct)}, a média dos seus abates` : 'Em branco: 52%'}"><div class="text-xs text-muted mt-4">Quanto do peso vivo vira carcaça. Vale para todas as contas de arroba do programa.</div></div>
    <div class="form-group mb-12"><div class="label">Custo de um animal por dia (R$)</div><input type="number" id="aj-c" placeholder="Em branco: o programa calcula${c.resto + c.comida && !c.fixo ? ` (hoje, ${fmt(c.resto + c.comida)})` : ''}"></div>
    <div class="form-group"><div class="label">Prêmio do boi China (R$ por arroba)</div><input type="number" id="aj-p" placeholder="Se o frigorífico paga"><div class="text-xs text-muted mt-4">Quanto o frigorífico paga a mais por arroba. Pergunte ao comprador.</div></div>`, async close => {
    if (!STATE.settings) STATE.settings = {}; [['aj-r', 'rendimento'], ['aj-c', 'custoDia'], ['aj-p', 'premioChina']].forEach(([i, k]) => { const v = num(vale(i)); if (v > 0) STATE.settings[k] = v; else delete STATE.settings[k]; });
    await saveState(); toast('Conta ajustada!'); close(); renderPage();
  });
  preencher({ 'aj-r': s.rendimento || '', 'aj-c': s.custoDia || '', 'aj-p': s.premioChina || '' });
};

// ══ QUEM FICOU PARA TRÁS ══════════════════════════════════════════════════════
// Compara o ganho de cada um com o do meio da turma dele: o lote ou, sem lote, mesmo sexo e idade parecida.
Lida.ficaramParaTras = () => {
  const pes = pesagensPorAnimal(), t = new Map(), faixa = m => m === null ? '' : m <= 12 ? 'até 12 meses' : m <= 24 ? 'de 13 a 24 meses' : m <= 36 ? 'de 25 a 36 meses' : 'com mais de 36 meses';
  ativos().forEach(a => { const l = pes.get(a.id), g = Lida.ganho(l); if (g === null) return; const u = l[l.length - 1]; if (diasEntre(u.date, hojeISO()) > 240) return; const f = faixa(calcAgeMonths(a.birthDate)); const gr = a.groupId && grupo(a.groupId); if (!gr && !f) return;
    const k = gr ? 'g:' + gr.id : a.sex + f, n = gr ? `No lote ${gr.name}` : `Nas ${a.sex === 'F' ? 'fêmeas' : 'machos'} ${f}`.replace('Nas machos', 'Nos machos'); if (!t.has(k)) t.set(k, { nome: n, l: [] }); t.get(k).l.push({ a, g, u }); });
  const r = []; t.forEach(x => { if (x.l.length < 4) return; const o = x.l.map(y => y.g).sort((p, q) => p - q), m = o.length % 2 ? o[(o.length - 1) / 2] : (o[o.length / 2 - 1] + o[o.length / 2]) / 2; if (m <= .05) return; x.l.forEach(y => { if (y.g < m * .6 && m - y.g >= .1) r.push({ ...y, meio: m, turma: x.nome, n: x.l.length }); }); });
  return { l: r.sort((p, q) => (q.meio - q.g) - (p.meio - p.g)), turmas: [...t.values()].filter(x => x.l.length >= 4).length };
};
function atrasados() {
  const { l, turmas } = Lida.ficaramParaTras(), preco = currentArrobaPrice(), rend = Lida.rendimento();
  if (!turmas) return Lida.vazio('balance', 'Ainda não dá para comparar', 'Pese o gado duas vezes, com um mês ou mais entre uma e outra. Com quatro animais parecidos pesados, o programa mostra quem não está ganhando.', `<button class="btn btn-secondary" onclick="navigate('weights')">Ir para Pesagens</button>`);
  if (!l.length) return `<div class="card"><b style="color:var(--accent)">${ic('check', 16)} Ninguém ficou para trás.</b><div class="text-sm text-muted mt-6">Nenhum animal está ganhando muito menos do que os parecidos com ele.</div></div>`;
  return `<div class="text-sm mb-12">Estes ganham bem menos do que os parecidos com eles. Vale olhar de perto: dente, casco, verme, carrapato ou briga no cocho.</div>
    ${l.slice(0, 200).map(x => { const kg = (x.meio - x.g) * 30, t = `Olhar o nº ${numAnimal(x.a)}${x.a.name ? ' ' + x.a.name : ''}: não está ganhando peso`, ja = (STATE.tasks || []).some(k => k.title === t); return `<div class="card card-sm mb-8"><div class="flex items-center gap-12" style="flex-wrap:wrap">${brinco(numAnimal(x.a), x.a.sex)}<div style="flex:1;min-width:210px"><div style="font-weight:600;font-size:14px">${escHtml(x.a.name || 'Sem nome')} <span class="text-xs text-muted">${escHtml(x.a.lot || '')}</span></div>
      <div class="text-sm">${x.g <= 0 ? 'Não ganhou peso' : `Ganha <b>${x.g.pt(3)} kg</b> por dia`}. ${escHtml(x.turma)}, o normal é <b>${x.meio.pt(3)}</b>.</div><div class="text-xs text-muted">Em 30 dias, ${nf(kg, 0)} kg a menos${preco ? `, cerca de ${fmt(kg * rend / 15 * preco)}` : ''}. Pesou em ${fmtDate(x.u.date)}.</div></div>
      <div class="flex gap-6"><button class="btn btn-secondary btn-sm" onclick="showAnimalDetail(${jsAttr(x.a.id)})">Ver a ficha</button><button class="btn-ghost btn-sm" ${ja ? 'disabled' : ''} onclick="taskForAnimal(${jsAttr(x.a.id)})">${ja ? 'Já está nas tarefas' : 'Pôr nas tarefas'}</button></div></div></div>`; }).join('')}`;
}
window.taskForAnimal = async function (id) { const a = STATE.animals.find(x => x.id === id); if (!a) return; guardarEm('tasks', null, { title: `Olhar o nº ${numAnimal(a)}${a.name ? ' ' + a.name : ''}: não está ganhando peso`, date: hojeISO(), rep: null, dia: dataLocal(hojeISO()).getDate(), workerId: '', where: a.lot || '', notes: '' }); await saveState(); toast('Está nas tarefas de hoje.'); renderSellTime(); };

// ══ ABATES ════════════════════════════════════════════════════════════════════
const rendDe = x => num(x.live) > 0 && num(x.carcass) > 0 ? num(x.carcass) / num(x.live) : null;
function abates() {
  const l = (STATE.slaughters || []).slice().sort((a, b) => b.date.localeCompare(a.date)); if (!l.length) return Lida.vazio('truck', 'Nenhum abate registrado', 'Quando o frigorífico mandar o romaneio, lance aqui o peso vivo e o peso da carcaça. O programa mostra o rendimento de cada frigorífico e passa a usar a sua média nas contas.', `<button class="btn btn-primary" onclick="showSlaughterForm()">${ic('plus', 16)} Registrar o primeiro abate</button>`);
  const por = new Map(); l.forEach(x => { const k = x.buyer || 'Sem nome'; por.set(k, [...(por.get(k) || []), x]); }); const s = num((STATE.settings || {}).rendimento), m = mediaDosAbates(mais(hojeISO(), -730));
  return `<div class="card mb-16"><b>Nas contas de arroba, o programa usa ${Lida.pctRend()} de rendimento.</b><div class="text-sm text-muted mt-4">${s ? 'É o número que você pôs em Ajustar a conta.' : m && m.heads >= 10 ? 'É a média dos seus abates dos últimos dois anos.' : 'É a média do mercado. Com 10 cabeças lançadas, passa a ser a sua.'}</div></div>
    ${por.size > 1 || l.length > 1 ? `<div class="section-title mb-10">${ic('chartBar', 16)} Por frigorífico</div><div class="card mb-16" style="padding:0;overflow-x:auto"><table><thead><tr><th>Frigorífico</th><th>Cabeças</th><th>Rendimento</th><th>Preço médio da @</th></tr></thead><tbody>${[...por].map(([k, x]) => { const v = x.filter(rendDe), r = v.length ? v.reduce((s2, y) => s2 + num(y.carcass), 0) / v.reduce((s2, y) => s2 + num(y.live), 0) : null, p = x.filter(y => num(y.price) > 0 && num(y.carcass) > 0), pr = p.length ? p.reduce((s2, y) => s2 + num(y.price) * num(y.carcass), 0) / p.reduce((s2, y) => s2 + num(y.carcass), 0) : 0; return { k, n: x.reduce((s2, y) => s2 + num(y.heads), 0), r, pr }; }).sort((a, b) => (b.r || 0) - (a.r || 0)).map(x => `<tr><td style="font-weight:600">${escHtml(x.k)}</td><td>${nf(x.n)}</td><td style="font-weight:700;color:var(--accent)">${x.r ? pct(x.r) : '—'}</td><td>${x.pr ? fmt(x.pr) : '—'}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="section-title mb-10">${ic('clipboard', 16)} Abates</div><div class="card" style="padding:0;overflow-x:auto"><table><thead><tr><th>Dia</th><th>Frigorífico</th><th>Cabeças</th><th>Peso vivo</th><th>Carcaça</th><th>Rendimento</th><th>Recebeu</th><th></th></tr></thead><tbody>${l.map(x => `<tr><td>${fmtDate(x.date)}</td><td>${escHtml(x.buyer || '—')}</td><td>${nf(x.heads)}</td><td>${nf(num(x.live), 0)} kg</td><td>${nf(num(x.carcass), 0)} kg<div class="text-xs text-muted">${nf(num(x.carcass) / 15, 1)} @</div></td><td style="font-weight:700">${rendDe(x) ? pct(rendDe(x)) : '—'}</td><td>${num(x.value) ? fmt(x.value) : '—'}</td><td><div class="flex gap-4">${btEditar(`showSlaughterForm(${jsAttr(x.id)})`)}<button class="btn-icon" title="Excluir" onclick="delSlaughter(${jsAttr(x.id)})">${ic('trash', 16)}</button></div></td></tr>`).join('')}</tbody></table></div>`;
}
window.showSlaughterForm = function (editId) {
  const ex = (STATE.slaughters || []).find(x => x.id === editId), nomes = [...new Set([...(STATE.slaughters || []).map(x => x.buyer), ...STATE.animals.map(a => a.soldTo)].filter(Boolean))].sort();
  openModal(`${ic('truck', 18)} ${ex ? 'Editar' : 'Registrar'} abate`, `
    <div class="grid-2 gap-12 mb-12"><div class="form-group"><div class="label">Data</div><input type="date" id="ab-d" value="${hojeISO()}"></div><div class="form-group"><div class="label">Frigorífico</div><input id="ab-b" list="ab-l" placeholder="Nome" maxlength="80"><datalist id="ab-l">${nomes.map(n => `<option value="${escAttr(n)}">`).join('')}</datalist></div></div>
    <div class="grid-2 gap-12 mb-12"><div class="form-group"><div class="label">Quantas cabeças? *</div><input type="number" id="ab-n" placeholder="Ex: 18"></div><div class="form-group"><div class="label">Preço da arroba (R$)</div><input type="number" id="ab-p" placeholder="Opcional" oninput="contaDoAbate()"></div></div>
    <div class="grid-2 gap-12 mb-12"><div class="form-group"><div class="label">Peso vivo de todos (kg) *</div><input type="number" id="ab-v" placeholder="Na balança da fazenda" oninput="contaDoAbate()"></div><div class="form-group"><div class="label">Carcaça de todos (kg) *</div><input type="number" id="ab-c" placeholder="No romaneio" oninput="contaDoAbate()"></div></div>
    <div class="card card-sm mb-12" style="background:var(--bg)" id="ab-r"></div>
    <div class="grid-2 gap-12"><div class="form-group"><div class="label">Quanto recebeu? (R$)</div><input type="number" id="ab-t" placeholder="Opcional"></div><div class="form-group"><div class="label">Observação</div><input id="ab-o" placeholder="Opcional" maxlength="200"></div></div>
    <div class="text-xs text-muted mt-10">Isto não lança a venda. O dinheiro entra em Bovinos, no botão Vender.</div>`, async close => {
    const live = num(vale('ab-v')), carcass = num(vale('ab-c')), r = carcass / live; if (r >= 1) { toast('A carcaça não pode pesar mais do que o boi vivo. Confira os dois pesos.', 'error'); return; }
    if ((r < .4 || r > .65) && !await perguntar(`O rendimento deu <b>${pct(r)}</b>. O comum fica entre 48% e 58%. Os pesos estão certos?`)) return;
    guardarEm('slaughters', ex, { date: vale('ab-d'), buyer: vale('ab-b'), heads: Math.round(num(vale('ab-n'))), live, carcass, price: num(vale('ab-p')), value: num(vale('ab-t')), notes: vale('ab-o') }); await saveState(); toast(`Abate salvo: ${pct(r)} de rendimento.`); close(); aba = 'abates'; renderPage();
  });
  if (ex) preencher({ 'ab-d': ex.date, 'ab-b': ex.buyer, 'ab-n': ex.heads, 'ab-p': ex.price || '', 'ab-v': ex.live, 'ab-c': ex.carcass, 'ab-t': ex.value || '', 'ab-o': ex.notes }); contaDoAbate();
};
window.contaDoAbate = function () { const r = $('ab-r'); if (!r) return; const v = num(vale('ab-v')), c = num(vale('ab-c')), p = num(vale('ab-p')); r.innerHTML = v && c ? `<div class="flex justify-between" style="font-size:14px"><span>Rendimento</span><b style="color:var(--${c / v >= .4 && c / v <= .65 ? 'accent' : 'danger'})">${pct(c / v)}</b></div><div class="flex justify-between mt-4" style="font-size:13px"><span>Arrobas</span><b>${nf(c / 15, 1)} @${p ? `, ${fmt(c / 15 * p)}` : ''}</b></div>` : '<div class="text-xs text-muted">Ponha os dois pesos para ver o rendimento.</div>'; };
window.delSlaughter = function (id) { const x = (STATE.slaughters || []).find(y => y.id === id); if (!x) return; confirmDialog(`Excluir o abate de <strong>${qtos(num(x.heads), 'cabeça', 'cabeças')}</strong> do dia ${fmtDate(x.date)}?`, async () => { STATE.slaughters = STATE.slaughters.filter(y => y !== x); await saveState(); toast('Abate excluído.', 'warn'); renderSellTime(); }); };

// ── Avisos para o Painel ──────────────────────────────────────────────────────
Lida.avisosDeVenda = () => {
  const r = []; if (!planAllows('selltime')) return r; const h = hojeISO(), l = Lida.analiseDeVenda(), c = l.filter(x => x.t30 && x.t30 >= h && diasEntre(h, x.t30) <= 30 && x.p.kg >= x.alvo * .85);
  if (c.length) r.push(['warn', 'calendar', `${c.length === 1 ? '1 boi faz' : `${c.length} bois fazem`} 30 meses em até 30 dias`, 'Depois disso não vale para a China', "abaVender('venda');navigate('selltime')"]);
  grupos().filter(g => !g.closed && g.goal).forEach(g => { const pes = pesagensPorAnimal(), x = resumo(g, pes); if (x.n && x.quando === 'ja') r.push(['info', 'target', `Lote ${escHtml(g.name)} chegou no peso`, `${qtos(x.n, 'cabeça', 'cabeças')}, média de ${nf(x.kg, 0)} kg`, "navigate('lots')"]); });
  return r;
};
Object.assign(REGRAS, {
  'gr-d': { d: 1, obr: 1, pas: 1, nome: 'A data' }, 'gr-g': { n: 1, min: 50, max: 1500, nome: 'O peso de venda', un: ' kg' }, 'gr-b': { n: 1, min: 0, max: 1000000000, nome: 'O valor' },
  'aj-r': { n: 1, min: 40, max: 65, nome: 'O rendimento', un: '%' }, 'aj-c': { n: 1, min: 0.1, max: 1000, nome: 'O custo por dia' }, 'aj-p': { n: 1, min: 0, max: 500, nome: 'O prêmio' },
  'ab-d': { d: 1, obr: 1, pas: 1, nome: 'A data' }, 'ab-n': { n: 1, obr: 1, min: 1, max: 100000, nome: 'O número de cabeças' }, 'ab-p': { n: 1, min: 0, max: 5000, nome: 'O preço da arroba' }, 'ab-v': { n: 1, obr: 1, min: 50, max: 100000000, nome: 'O peso vivo', un: ' kg' }, 'ab-c': { n: 1, obr: 1, min: 20, max: 100000000, nome: 'A carcaça', un: ' kg' }, 'ab-t': { n: 1, min: 0, max: 1000000000, nome: 'O valor' },
});
})();

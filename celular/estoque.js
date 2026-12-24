'use strict';
// ══════════════════════════════════════════════════════════════════════════════
// ── ESTOQUE E TRATO (6.7) ─────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Estoque: Comprei (entra), Usei (sai) e Contei (acerta). O saldo nunca é digitado: é sempre a soma dos lançamentos.
// A vacina aplicada, o remédio e o trato do gado baixam sozinhos. Apagou a aplicação ou o trato? O produto volta.
// A compra pode entrar no Financeiro. Apagou a compra, o lançamento sai junto.
//   STATE.stock      = { id, name, kind, unit, pack, min, notes }          pack = quanto vem em cada saco ou frasco
//   STATE.stockMoves = { id, itemId, t:'in'|'out'|'adj', qty, date, value, batch, exp, note, ref:{k,id} }
//   STATE.feedPlans  = { id, alvo:{k:'p'|'g', v}, itens:[{itemId,kg}] }    kg por cabeça, por dia
//   STATE.feedLog    = { id, planId, date, nome, heads, itens:[{itemId,name,kg,custo}], cocho, note }
(() => {
const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; };
const arred = (n, c = 3) => Math.round(n * 10 ** c) / 10 ** c;
const vale = v => $(v) ? $(v).value.trim() : '';
Lida.num = num;
// Folha para imprimir, com o cabeçalho dos relatórios
Lida.folha = (titulo, corpo) => {
  const html = `<html><head><title>${escHtml(titulo)}</title><style>body{font-family:Arial,sans-serif;padding:26px;color:#000}h1{font-size:22px;margin:0 0 4px}h3{margin:16px 0 6px}.header{border-bottom:3px solid #4a9e6e;padding-bottom:10px;margin-bottom:18px}.sub{color:#555;font-size:13px}table{width:100%;border-collapse:collapse}th{text-align:left;padding:8px;border-bottom:2px solid #333;font-size:12.5px}td{padding:8px;border-bottom:1px solid #ddd;font-size:13px;vertical-align:top}.q{display:inline-block;width:18px;height:18px;border:2px solid #333;border-radius:3px}.c{text-align:center}</style></head>
    <body><div class="header"><h1>${escHtml(titulo)}</h1><div class="sub">${escHtml(STATE.farmProfile?.farmName || LICENSE_INFO.farmName || 'GadoControl')} · ${new Date().toLocaleString('pt-BR').slice(0, 17)}</div></div>${corpo}</body></html>`;
  abrirFolha(html);
};
Lida.vazio = (icone, titulo, texto, botao = '') => `<div class="card"><div class="empty-state"><div class="empty-icon">${ic(icone, 46)}</div><div class="empty-title">${titulo}</div><div class="text-muted text-sm mb-16" style="max-width:460px;margin-left:auto;margin-right:auto">${texto}</div>${botao}</div></div>`;
Lida.stat = (n, rotulo, cor = '', fn = '') => `<div class="card stat-card"${fn ? ` style="cursor:pointer" onclick="${fn}"` : ''}><div class="stat-number" style="font-size:26px${cor ? ';color:var(--' + cor + ')' : ''}">${n}</div><div class="stat-label">${rotulo}</div></div>`;
Lida.aviso = (cor, icone, titulo, texto, fn) => `
          <div class="alert-bar mb-8" style="background:var(--${cor}-dim);border:1px solid color-mix(in srgb,var(--${cor}) 30%,transparent);cursor:pointer" onclick="${fn}">
            <span class="alert-icon">${ic(icone, 16)}</span>
            <div><div style="font-weight:600;color:var(--${cor});font-size:13px">${titulo}</div>
            <div class="text-muted text-sm">${texto}</div></div>
          </div>`;

// ── Contas ────────────────────────────────────────────────────────────────────
const TIPOS = {
  'Ração':        { un: 'kg', ic: 'wheat', cat: ['Gado', 'Ração'] },
  'Sal e núcleo': { un: 'kg', ic: 'box', cat: ['Gado', 'Sal mineral'] },
  'Vacina':       { un: 'doses', ic: 'syringe', cat: ['Gado', 'Vacinas'] },
  'Remédio':      { un: 'ml', ic: 'drop', cat: ['Gado', 'Medicamentos'] },
  'Sêmen':        { un: 'doses', ic: 'drop', cat: ['Gado', 'Inseminação/Sêmen'] },
  'Combustível':  { un: 'litros', ic: 'truck', cat: ['Fazenda', 'Combustível'] },
  'Adubo':        { un: 'kg', ic: 'grass', cat: ['Fazenda', 'Adubo/Calcário'] },
  'Semente':      { un: 'kg', ic: 'grass', cat: ['Fazenda', 'Sementes'] },
  'Outro':        { un: 'unidades', ic: 'toolbox', cat: ['Fazenda', 'Outras despesas'] },
};
const UNIDADES = ['kg', 'doses', 'ml', 'litros', 'unidades'], UM = { doses: 'dose', litros: 'litro', unidades: 'unidade' };
const itens = () => STATE.stock || [], item = id => itens().find(x => x.id === id);
const lancs = id => (STATE.stockMoves || []).filter(m => m.itemId === id).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
const efeito = m => m.t === 'out' ? -num(m.qty) : num(m.qty);
const qt = (n, un) => `${nf(arred(n, 2))} ${Math.abs(arred(n, 2)) === 1 && UM[un] ? UM[un] : un}`;
Lida.qt = qt; Lida.um = u => UM[u] || u;
const saldo = id => arred((STATE.stockMoves || []).reduce((s, m) => m.itemId === id ? s + efeito(m) : s, 0));
Lida.saldo = saldo;
// preço de cada unidade na última compra que tem valor
const preco = id => { const c = lancs(id).find(m => (m.t === 'in' || m.t === 'adj') && num(m.value) > 0 && num(m.qty) > 0); return c ? num(c.value) / num(c.qty) : 0; };
Lida.preco = preco;
// Quanto sai por dia. O trato cadastrado conta certo: cabeças vezes quilos. O resto é a média dos últimos 30 dias,
// ou do tempo que os usos cobrem, se for menos (nunca menos de uma semana). Um uso só é compra de tanque ou de mês: divide pelos 30.
const usoPorDia = id => { const h = hojeISO(), de = isoLocal(addDias(h, -30)), l = lancs(id), s = l.filter(m => m.t === 'out' && m.date > de && m.date <= h && !(m.ref && m.ref.k === 'trato')), t = planos().reduce((x, p) => x + (p.itens || []).filter(i => i.itemId === id).reduce((y, i) => y + num(i.kg), 0) * doAlvo(p.alvo).length, 0); if (!s.length) return t;
  const n = s.length, pri = s[n - 1].date, dias = Math.min(30, Math.max(7, n > 1 ? Math.max(diasEntre(pri, h) + 1, Math.round(diasEntre(pri, s[0].date) / (n - 1) * n)) : diasEntre(l[l.length - 1].date, h) + 1)); return t + s.reduce((x, m) => x + num(m.qty), 0) / dias; };
const duraDias = id => { const u = usoPorDia(id), s = saldo(id); return u > 0 ? Math.max(0, Math.floor(s / u)) : null; };
// validade do que ainda pode estar na prateleira: as compras mais novas até completar o saldo
const vence = id => { let falta = saldo(id), v = ''; for (const m of lancs(id)) { if (falta <= 0) break; if (efeito(m) <= 0) continue; if (m.exp && (!v || m.exp < v)) v = m.exp; falta -= num(m.qty); } return v; };
const situacao = x => { const s = saldo(x.id), d = duraDias(x.id), v = s > 0 ? vence(x.id) : '', dv = v ? diasAte(v) : null;
  const acabou = s <= 0 && lancs(x.id).length > 0, pouco = !acabou && ((num(x.min) > 0 && s <= num(x.min)) || (d !== null && d <= 7));
  return { s, d, v, dv, acabou, pouco, vencido: dv !== null && dv < 0, vencendo: dv !== null && dv >= 0 && dv <= 30, negativo: s < 0, valor: Math.max(0, s) * preco(x.id) }; };
Lida.situacaoEstoque = situacao;

// ── Baixa automática (vacina, tratamento e trato) ─────────────────────────────
// Um lançamento por origem e por produto. Corrigiu a aplicação? O antigo sai e entra o certo.
Lida.desfazerBaixa = (k, id) => { STATE.stockMoves = (STATE.stockMoves || []).filter(m => !(m.ref && m.ref.k === k && m.ref.id === id)); };
Lida.baixar = (k, id, itemId, qty, date, note) => { if (!item(itemId) || !(qty > 0)) return false; if (!STATE.stockMoves) STATE.stockMoves = []; STATE.stockMoves.push({ id: uid(), itemId, t: 'out', qty: arred(qty), date, note: note || '', ref: { k, id } }); return true; };
// O produto do estoque que combina com o nome da vacina: o que ficou ligado da última vez ou o de mesmo nome
Lida.itemDaVacina = nome => { const n = semAcento(nome || ''); if (!n) return null; const l = itens().filter(x => x.kind === 'Vacina' || x.kind === 'Remédio'); return l.find(x => (x.liga || []).includes(n)) || l.find(x => semAcento(x.name) === n) || l.find(x => semAcento(x.name).includes(n) || n.includes(semAcento(x.name))) || null; };
Lida.opcoesEstoque = (tipos, atual) => `<option value="">Não baixar do estoque</option>` + itens().filter(x => tipos.includes(x.kind)).map(x => `<option value="${escAttr(x.id)}"${x.id === atual ? ' selected' : ''}>${escHtml(x.name)} (tem ${escHtml(qt(saldo(x.id), x.unit))})</option>`).join('');

// ── Tela ──────────────────────────────────────────────────────────────────────
let filtro = 'Todos';
window.renderStock = function () {
  $('topbar-actions').innerHTML = `
    <button class="btn btn-secondary" onclick="showReadInvoice()">${ic('invoice', 16)} Ler nota fiscal</button>
    <button class="btn btn-secondary" onclick="listaDeCompras()">${ic('print', 16)} Lista de compras</button>
    <button class="btn btn-secondary" onclick="showStockItem()">${ic('plus', 16)} Novo produto</button>
    <button class="btn btn-secondary" onclick="showStockMove('out')">${ic('arrowR', 16)} Usei</button>
    <button class="btn btn-primary" onclick="showStockMove('in')">${ic('plus', 16)} Comprei</button>`;
  const l = itens().map(x => ({ x, z: situacao(x) }));
  if (!l.length) { $('content').innerHTML = Lida.vazio('box', 'Nenhum produto no estoque', 'Cadastre a ração, o sal, a vacina e o remédio. Depois é só dizer o que comprou e o que usou: o programa avisa antes de acabar.', `<button class="btn btn-primary" onclick="showStockItem()">${ic('plus', 16)} Cadastrar o primeiro produto</button>`); return; }
  const ordem = o => o.z.vencido || o.z.negativo ? 0 : o.z.acabou ? 1 : o.z.pouco ? 2 : o.z.vencendo ? 3 : 4;
  const tipos = [...new Set(l.map(o => o.x.kind))]; if (filtro !== 'Todos' && !tipos.includes(filtro)) filtro = 'Todos';
  const v = l.filter(o => filtro === 'Todos' || o.x.kind === filtro).sort((a, b) => ordem(a) - ordem(b) || (a.z.d ?? 9999) - (b.z.d ?? 9999) || a.x.name.localeCompare(b.x.name, 'pt-BR'));
  const acab = l.filter(o => o.z.acabou || o.z.pouco || o.z.negativo).length, venc = l.filter(o => o.z.vencido || o.z.vencendo).length;
  $('content').innerHTML = `
    <div class="grid-4 mb-20">
      ${Lida.stat(l.length, l.length === 1 ? 'Produto' : 'Produtos')}
      ${Lida.stat(fmt(l.reduce((s, o) => s + o.z.valor, 0)), 'Valor no estoque', 'gold')}
      ${Lida.stat(acab, acab === 1 ? 'Acabando ou em falta' : 'Acabando ou em falta', acab ? 'danger' : 'accent')}
      ${Lida.stat(venc, 'Vencendo em 30 dias', venc ? 'warn' : 'accent')}
    </div>
    ${tipos.length > 1 ? `<div class="filter-pills mb-16">${['Todos', ...tipos].map(t => `<button class="pill${filtro === t ? ' active' : ''}" onclick="filtrarEstoque(${jsAttr(t)})">${escHtml(t)}</button>`).join('')}</div>` : ''}
    <div class="grade-est">${v.map(({ x, z }) => cartao(x, z)).join('')}</div>`;
};
window.filtrarEstoque = t => { filtro = t; renderStock(); };
function cartao(x, z) {
  const cor = z.vencido || z.negativo || z.acabou ? 'danger' : z.pouco || z.vencendo ? 'warn' : 'accent';
  const frase = z.negativo ? 'Saiu mais do que entrou. Toque em Contei e acerte.' : z.acabou ? 'Acabou' : z.d !== null ? z.d === 0 ? 'Acaba hoje' : z.d > 365 ? 'Dá para mais de um ano' : `Dá para ${nDias(z.d)}` : 'Lance o uso para saber até quando dá';
  const cheio = z.d === null ? 100 : Math.min(100, z.d / 30 * 100);
  return `<div class="card est-card" style="--c:var(--${cor})">
      <div class="flex justify-between items-start gap-8">
        <div class="flex gap-10 items-center" style="min-width:0"><span class="est-ic">${ic(TIPOS[x.kind]?.ic || 'box', 20)}</span>
          <div style="min-width:0"><div class="est-nome">${escHtml(x.name)}</div><div class="text-xs text-muted">${escHtml(x.kind)}</div></div></div>
        <div class="flex gap-4">${btEditar(`showStockItem(${jsAttr(x.id)})`)}<button class="btn-icon" title="Excluir" onclick="delStockItem(${jsAttr(x.id)})">${ic('trash', 16)}</button></div>
      </div>
      <div class="est-saldo">${escHtml(qt(z.s, x.unit))}</div>
      ${x.pack > 0 && z.s >= x.pack ? `<div class="text-xs text-muted">${nf(arred(z.s / x.pack, 1), 1)} ${escHtml(embalagem(x, z.s / x.pack))} de ${escHtml(qt(x.pack, x.unit))}</div>` : ''}
      <div class="progress-bar mt-10 mb-6"><div class="progress-fill" style="width:${z.acabou || z.negativo ? 0 : Math.max(4, cheio)}%;background:var(--c)"></div></div>
      <div style="font-size:13px;font-weight:600;color:var(--c)">${frase}</div>
      ${z.v ? `<div class="text-xs mt-4" style="color:var(--${z.vencido ? 'danger' : z.vencendo ? 'warn' : 'muted'})">${z.vencido ? 'Venceu' : 'Vence'} em ${fmtDate(z.v)}</div>` : ''}
      ${preco(x.id) ? `<div class="text-xs text-muted mt-4">${fmt(preco(x.id))} por ${escHtml(UM[x.unit] || x.unit)} na última compra</div>` : ''}
      <div class="est-bts">
        <button class="btn btn-secondary btn-sm" onclick="showStockMove('in',${jsAttr(x.id)})">Comprei</button>
        <button class="btn btn-secondary btn-sm" onclick="showStockMove('out',${jsAttr(x.id)})">Usei</button>
        <button class="btn btn-secondary btn-sm" onclick="showStockCount(${jsAttr(x.id)})">Contei</button>
        <button class="btn-ghost btn-sm" onclick="showStockHistory(${jsAttr(x.id)})">Histórico</button>
      </div>
    </div>`;
}
const embalagem = (x, n) => { const f = ['ml', 'doses'].includes(x.unit) ? ['frasco', 'frascos'] : x.unit === 'litros' ? ['galão', 'galões'] : ['saco', 'sacos']; return Math.abs(n) === 1 ? f[0] : f[1]; };

// ── Produto ───────────────────────────────────────────────────────────────────
window.showStockItem = function (editId, depois) {
  const ex = item(editId), t0 = ex ? ex.kind : 'Ração';
  const body = `
    <div class="form-group mb-12"><div class="label">Nome *</div><input id="st-n" placeholder="Ex: Sal mineral 80, Ração engorda" maxlength="60"></div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Tipo</div><select id="st-k" onchange="tipoDoProduto()">${Object.keys(TIPOS).map(k => `<option>${k}</option>`).join('')}</select></div>
      <div class="form-group"><div class="label">Medido em</div><select id="st-u" onchange="tipoDoProduto(1)">${UNIDADES.map(u => `<option>${u}</option>`).join('')}</select></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label" id="st-pl">Quantos kg vêm em cada saco?</div><input type="number" id="st-p" placeholder="Ex: 30 (se vier em saco)"></div>
      <div class="form-group"><div class="label">Avisar quando tiver menos de</div><input type="number" id="st-m" placeholder="Em branco: avisa pelo uso"></div>
    </div>
    ${ex ? '' : `<div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label" id="st-ql">Quanto tem hoje? (kg)</div><input type="number" id="st-q" placeholder="0"></div>
      <div class="form-group"><div class="label" id="st-vl">Quanto pagou em tudo isso? (R$)</div><input type="number" id="st-v" placeholder="Se lembrar"></div>
    </div>`}
    <div class="form-group"><div class="label">Observação</div><input id="st-o" placeholder="Opcional" maxlength="200"></div>`;
  openModal(`${ic('box', 18)} ${ex ? 'Editar' : 'Novo'} produto do estoque`, body, async close => {
    const name = vale('st-n'); if (!name) { toast('Escreva o nome do produto.', 'error'); return; }
    if (itens().some(x => x !== ex && semAcento(x.name) === semAcento(name))) { toast('Já existe um produto com esse nome.', 'error'); return; }
    const un = vale('st-u');
    if (ex && ex.unit !== un && lancs(ex.id).length && !await perguntar(`Trocar de <b>${escHtml(ex.unit)}</b> para <b>${escHtml(un)}</b>? Os lançamentos antigos ficam com os mesmos números.`)) return;
    const x = guardarEm('stock', ex, { name, kind: vale('st-k'), unit: un, pack: num(vale('st-p')) || 0, min: num(vale('st-m')) || 0, notes: vale('st-o') });
    if (!ex && num(vale('st-q')) > 0) { if (!STATE.stockMoves) STATE.stockMoves = []; STATE.stockMoves.push({ id: uid(), itemId: x.id, t: 'adj', qty: num(vale('st-q')), value: num(vale('st-v')), date: hojeISO(), note: 'O que já tinha' }); }
    await saveState(); toast(ex ? 'Produto atualizado!' : 'Produto cadastrado!'); close(); if (depois) depois(x); else if (currentPage === 'stock') renderStock();
  });
  if (ex) preencher({ 'st-n': ex.name, 'st-k': ex.kind, 'st-u': ex.unit, 'st-p': ex.pack || '', 'st-m': ex.min || '', 'st-o': ex.notes }); else { $('st-k').value = t0; }
  tipoDoProduto(1);
};
window.tipoDoProduto = function (soRotulo) {
  if (!soRotulo && $('st-u')) $('st-u').value = TIPOS[vale('st-k')]?.un || 'kg';
  const u = vale('st-u'), e = embalagem({ unit: u }, 1);
  if ($('st-pl')) $('st-pl').textContent = `${u === 'kg' || u === 'ml' ? 'Quantos' : u === 'litros' ? 'Quantos' : 'Quantas'} ${u} vêm em cada ${e}?`;
  if ($('st-p')) $('st-p').placeholder = u === 'doses' ? 'Ex: 50' : u === 'ml' ? 'Ex: 500' : u === 'litros' ? 'Ex: 20' : 'Ex: 30';
  if ($('st-ql')) $('st-ql').textContent = `Quanto tem hoje? (${u})`;
};
window.delStockItem = function (id) {
  const x = item(id); if (!x) return; const n = lancs(id).length;
  confirmDialog(`Excluir <strong>${escHtml(x.name)}</strong> do estoque?${n ? `<br><span style="font-size:12px;color:var(--muted)">${n === 1 ? 'O lançamento dele sai' : `Os ${n} lançamentos dele saem`} junto. O que já entrou no Financeiro continua lá.</span>` : ''}`, async () => {
    const dele = new Set(lancs(id).map(m => m.id)); (STATE.financial || []).forEach(f => { if (dele.has(f.stockMoveId)) delete f.stockMoveId; });
    STATE.stock = itens().filter(y => y.id !== id); STATE.stockMoves = (STATE.stockMoves || []).filter(m => m.itemId !== id);
    (STATE.feedPlans || []).forEach(p => { p.itens = (p.itens || []).filter(i => i.itemId !== id); });
    await saveState(); toast('Produto excluído.', 'warn'); renderStock();
  });
};

// ── Comprei e Usei ────────────────────────────────────────────────────────────
window.showStockMove = function (t, itemId, editId) {
  const ex = (STATE.stockMoves || []).find(m => m.id === editId); if (ex) { t = ex.t; itemId = ex.itemId; }
  if (!itens().length) { toast('Cadastre primeiro o produto.', 'warn'); return showStockItem(null, x => showStockMove(t, x.id)); }
  if (ex && ex.t === 'adj') return showStockCount(ex.itemId, ex.id);
  const entra = t === 'in', l = itens().slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const body = `
    <div class="form-group mb-12"><div class="label">Produto</div><select id="sm-i" onchange="produtoDoLancamento()">${l.map(x => `<option value="${escAttr(x.id)}">${escHtml(x.name)}</option>`).join('')}</select>
      <div class="text-xs text-muted mt-4" id="sm-tem"></div></div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Quantidade *</div><div class="flex gap-8"><input type="number" id="sm-q" oninput="contaDoLancamento()" style="flex:1;min-width:0"><select id="sm-e" onchange="contaDoLancamento()" style="width:auto;max-width:150px"></select></div>
        <div class="text-xs text-muted mt-4" id="sm-c"></div></div>
      <div class="form-group"><div class="label">Data</div><input type="date" id="sm-d" value="${hojeISO()}"></div>
    </div>
    ${entra ? `<div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Quanto pagou no total? (R$)</div><input type="number" id="sm-v" placeholder="0,00" oninput="contaDoLancamento()"></div>
      <div class="form-group"><div class="label">Validade</div><input type="date" id="sm-x"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">De quem comprou</div><input id="sm-o" placeholder="Opcional" maxlength="100"></div>
      <div class="form-group"><div class="label">Nº do lote do produto</div><input id="sm-l" placeholder="Opcional" maxlength="40"></div>
    </div>
    ${planAllows('finance') ? `<label class="checkbox-row"><input type="checkbox" id="sm-f" checked> Lançar a despesa no Financeiro</label>` : ''}`
    : `<div class="form-group"><div class="label">Para quê</div><input id="sm-o" placeholder="Ex: cocho do Pasto Principal" maxlength="100"></div>`}`;
  openModal(`${ic(entra ? 'plus' : 'arrowR', 18)} ${ex ? 'Corrigir' : ''} ${entra ? 'Comprei' : 'Usei'}`, body, async close => {
    const x = item(vale('sm-i')), q = qtdDigitada(x); if (!(q > 0)) { toast('Diga a quantidade.', 'error'); $('sm-q').focus(); return; }
    const sobra = saldo(x.id) - (ex && ex.itemId === x.id ? efeito(ex) : 0);
    if (!entra && q > sobra + 1e-6 && !await perguntar(`No programa só tem <b>${escHtml(qt(Math.max(0, sobra), x.unit))}</b>. Lançar assim mesmo? Depois toque em <b>Contei</b> para acertar.`)) return;
    const m = guardarEm('stockMoves', ex, { itemId: x.id, t, qty: arred(q), date: vale('sm-d'), note: vale('sm-o'), ...(entra ? { value: num(vale('sm-v')), exp: vale('sm-x') || '', batch: vale('sm-l') } : {}) });
    STATE.financial = (STATE.financial || []).filter(f => f.stockMoveId !== m.id); m.lancada = false;
    if (entra && num(m.value) > 0 && $('sm-f') && $('sm-f').checked) {
      const c = TIPOS[x.kind]?.cat || TIPOS.Outro.cat; m.lancada = true;
      STATE.financial.push({ id: uid(), kind: 'Despesa', sector: c[0], category: c[1], description: `${x.name}: ${qt(q, x.unit)}${m.note ? ` (${m.note})` : ''}`, value: m.value, totalValue: m.value, type: 'Compra', date: m.date, notes: 'Lançada pelo Estoque', stockMoveId: m.id });
    }
    await saveState(); toast(entra ? m.lancada ? 'Entrou no estoque e no Financeiro.' : 'Entrou no estoque.' : `Saiu do estoque. ${saldo(x.id) >= 0 ? 'Restam ' + qt(saldo(x.id), x.unit) + '.' : ''}`); close(); renderPage();
  });
  if (ex) { preencher({ 'sm-i': ex.itemId, 'sm-d': ex.date, 'sm-o': ex.note, 'sm-v': ex.value || '', 'sm-x': ex.exp, 'sm-l': ex.batch }); if ($('sm-f')) $('sm-f').checked = !!ex.lancada; } else if (itemId) $('sm-i').value = itemId;
  produtoDoLancamento(); if (ex) { $('sm-e').value = 'un'; $('sm-q').value = ex.qty; contaDoLancamento(); }
};
const qtdDigitada = x => { const q = num(vale('sm-q')); return x && x.pack > 0 && vale('sm-e') === 'pack' ? q * x.pack : q; };
window.produtoDoLancamento = function () {
  const x = item(vale('sm-i')); if (!x) return;
  $('sm-tem').textContent = `Tem ${qt(saldo(x.id), x.unit)}`;
  $('sm-e').innerHTML = `${x.pack > 0 ? `<option value="pack">${escHtml(embalagem(x, 2))}</option>` : ''}<option value="un">${escHtml(x.unit)}</option>`;
  contaDoLancamento();
};
window.contaDoLancamento = function () {
  const x = item(vale('sm-i')), q = qtdDigitada(x), v = num(vale('sm-v')), p = []; if (!x || !$('sm-c')) return;
  if (vale('sm-e') === 'pack' && q > 0) p.push(`${qt(q, x.unit)} ao todo`);
  if (v > 0 && q > 0) p.push(`${fmt(v / q)} por ${UM[x.unit] || x.unit}`);
  $('sm-c').textContent = p.join(', ');
};

// ── Contei: o que está na prateleira de verdade ───────────────────────────────
window.showStockCount = function (id, editId) {
  const x = item(id); if (!x) return; const ex = (STATE.stockMoves || []).find(m => m.id === editId), tinha = saldo(id) - (ex ? efeito(ex) : 0), atual = ex ? arred(tinha + num(ex.qty)) : '';
  const body = `<div class="text-sm mb-12">Pelo programa, tem <b>${escHtml(qt(tinha, x.unit))}</b> de ${escHtml(x.name)}.</div>
    <div class="grid-2 gap-12 mb-12"><div class="form-group"><div class="label">Quanto você contou? (${escHtml(x.unit)}) *</div><input type="number" id="sc-q" value="${atual}" oninput="diferencaDaConta(${tinha},${preco(id)},${jsAttr(x.unit)})"></div>
    <div class="form-group"><div class="label">Data</div><input type="date" id="sc-d" value="${escAttr(ex ? ex.date : hojeISO())}"></div></div>
    <div id="sc-r" class="text-sm mb-12" style="font-weight:600"></div>
    <div class="form-group"><div class="label">O que aconteceu?</div><input id="sc-n" value="${escAttr(ex ? ex.note : '')}" placeholder="Ex: rato, saco rasgado, não lancei o uso" maxlength="120"></div>`;
  openModal(`${ic('check', 18)} Contei: ${escHtml(x.name)}`, body, async close => {
    if (vale('sc-q') === '') { toast('Diga quanto você contou.', 'error'); return; }
    const c = num(vale('sc-q')), dif = arred(c - tinha); if (c < 0) { toast('Não dá para contar menos que zero.', 'error'); return; }
    if (ex && !ex.value) { if (!dif) STATE.stockMoves = STATE.stockMoves.filter(m => m !== ex); else Object.assign(ex, { qty: dif, date: vale('sc-d'), note: vale('sc-n') }); }
    else if (ex) Object.assign(ex, { qty: dif, date: vale('sc-d'), note: vale('sc-n') });
    else if (dif) guardarEm('stockMoves', null, { itemId: id, t: 'adj', qty: dif, date: vale('sc-d'), note: vale('sc-n') });
    await saveState(); toast(dif ? `Acertado: agora tem ${qt(c, x.unit)}.` : 'Bateu certinho!'); close(); renderPage();
  });
  if (ex) diferencaDaConta(tinha, preco(id), x.unit);
};
window.diferencaDaConta = function (tinha, p, un) {
  const r = $('sc-r'); if (!r) return; if (vale('sc-q') === '') { r.textContent = ''; return; }
  const d = arred(num(vale('sc-q')) - tinha, 2);
  r.style.color = d < 0 ? 'var(--danger)' : 'var(--accent)'; r.textContent = !d ? 'Bateu certinho.' : d < 0 ? `Sumiram ${qt(-d, un)}${p ? `, cerca de ${fmt(-d * p)}` : ''}.` : `Tem ${qt(d, un)} a mais.`;
};

// ── Histórico ─────────────────────────────────────────────────────────────────
const ORIGEM = { vacina: 'Vacina aplicada', trato: 'Trato do gado', tratamento: 'Tratamento', iatf: 'Inseminação em lote', ia: 'Inseminação', nota: 'Nota fiscal' };
window.showStockHistory = function (id) {
  const x = item(id); if (!x) return;
  const linhas = () => { const l = lancs(id); return l.length ? l.map(m => { const e = efeito(m), auto = m.ref && ORIGEM[m.ref.k]; return `<div class="flex items-center gap-12" style="padding:10px 0;border-bottom:1px solid var(--border)">
      <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13px">${m.t === 'in' ? 'Comprei' : m.t === 'adj' ? num(m.value) > 0 || m.note === 'O que já tinha' ? 'O que já tinha' : 'Contei' : auto || 'Usei'}</div>
        <div class="text-xs text-muted">${fmtDate(m.date)}${m.note && m.note !== 'O que já tinha' ? ' · ' + escHtml(m.note) : ''}${num(m.value) ? ' · ' + fmt(m.value) : ''}${m.exp ? ' · vence em ' + fmtDate(m.exp) : ''}${m.batch ? ' · lote ' + escHtml(m.batch) : ''}</div></div>
      <div style="font-weight:700;color:var(--${e < 0 ? 'danger' : 'accent'});white-space:nowrap">${e > 0 ? '+' : ''}${escHtml(qt(e, x.unit))}</div>
      ${auto ? `<span class="text-xs text-muted" title="Corrija onde foi lançado">automático</span>` : `<div class="flex gap-4">${btEditar(`this.closest('.modal-overlay').remove();showStockMove('',${jsAttr(id)},${jsAttr(m.id)})`)}<button class="btn-icon" title="Apagar" onclick="delStockMove(${jsAttr(m.id)})">${ic('trash', 15)}</button></div>`}
    </div>`; }).join('') : '<div class="text-muted text-sm">Nada lançado ainda.</div>'; };
  openModal(`${ic('clipboard', 18)} Histórico: ${escHtml(x.name)}`, `<div class="text-sm mb-12">Saldo: <b>${escHtml(qt(saldo(id), x.unit))}</b></div><div id="sh-l" style="max-height:52vh;overflow:auto;padding-right:10px">${linhas()}</div>`, null);
};
window.delStockMove = function (id) {
  const m = (STATE.stockMoves || []).find(y => y.id === id), x = m && item(m.itemId); if (!x) return;
  confirmDialog(`Apagar este lançamento de <strong>${escHtml(x.name)}</strong> (${escHtml(qt(Math.abs(efeito(m)), x.unit))})?${m.lancada ? '<br><span style="font-size:12px;color:var(--muted)">A despesa dele no Financeiro também sai.</span>' : ''}`, async () => {
    STATE.stockMoves = STATE.stockMoves.filter(y => y.id !== id); STATE.financial = (STATE.financial || []).filter(f => f.stockMoveId !== id);
    await saveState(); toast('Lançamento apagado.', 'warn'); document.querySelectorAll('.modal-overlay').forEach(o => o.remove()); renderPage(); showStockHistory(x.id);
  });
};
window.listaDeCompras = function () {
  const l = itens().map(x => ({ x, z: situacao(x), u: usoPorDia(x.id) })).filter(o => o.z.acabou || o.z.pouco || o.z.negativo || (o.z.d !== null && o.z.d <= 15));
  if (!l.length) { toast('Nada acabando nos próximos 15 dias.', 'info'); return; }
  Lida.folha('Lista de compras', `<table><tr><th></th><th>Produto</th><th>Tem</th><th>Dura</th><th>Para 30 dias, comprar</th></tr>${l.map(({ x, z, u }) => { const f = Math.max(num(x.min), u * 30) - Math.max(0, z.s), sc = x.pack > 0 && f > 0 ? Math.ceil(f / x.pack) : 0;
    return `<tr><td><span class="q"></span></td><td><b>${escHtml(x.name)}</b></td><td>${escHtml(qt(z.s, x.unit))}</td><td>${z.d === null ? '' : nDias(z.d)}</td><td>${f > 0 ? sc ? `${sc} ${escHtml(embalagem(x, sc))} de ${escHtml(qt(x.pack, x.unit))}` : escHtml(qt(Math.ceil(f), x.unit)) : ''}</td></tr>`; }).join('')}</table>`);
};

// ══════════════════════════════════════════════════════════════════════════════
// ── TRATO: quanto cada lote come e quanto custa ───────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const planos = () => STATE.feedPlans || [], plano = id => planos().find(p => p.id === id);
const doAlvo = a => STATE.animals.filter(x => x.status === 'Ativo' && (a.k === 'g' ? x.groupId === a.v : x.lot === a.v));
const nomeAlvo = a => a.k === 'g' ? ((STATE.groups || []).find(g => g.id === a.v)?.name || 'Lote apagado') : a.v;
const comida = () => itens().filter(x => ['Ração', 'Sal e núcleo', 'Outro'].includes(x.kind));
const tratos = id => (STATE.feedLog || []).filter(f => f.planId === id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
const custoDoPlano = p => (p.itens || []).reduce((s, i) => s + num(i.kg) * preco(i.itemId), 0);   // por cabeça, por dia
// Custo do trato por cabeça. A conta de cada trato é feita uma vez só: em rebanho grande, repetir por animal travava a tela.
Lida.contaDoTrato = () => { const t = new Map(); planos().forEach(p => { const k = p.alvo.k + ':' + p.alvo.v; t.set(k, (t.get(k) || 0) + custoDoPlano(p)); }); return a => (a.groupId ? t.get('g:' + a.groupId) || 0 : 0) + (t.get('p:' + a.lot) || 0); };
Lida.custoDoTrato = a => Lida.contaDoTrato()(a);
const semTrato = p => { const u = tratos(p.id)[0], n = doAlvo(p.alvo).length; if (!n || !u) return 0; return Math.max(0, diasEntre(u.date, hojeISO()) - 1); };   // dias inteiros sem lançar
window.renderFeed = function () {
  $('topbar-actions').innerHTML = `
    <button class="btn btn-secondary" onclick="imprimirTrato()">${ic('print', 16)} Folha do trato</button>
    <button class="btn btn-primary" onclick="showFeedPlan()">${ic('plus', 16)} Novo trato</button>`;
  if (!planos().length) { $('content').innerHTML = Lida.vazio('wheat', 'Nenhum trato cadastrado', 'Diga o que cada lote come por dia. O programa calcula quanto levar para o cocho, baixa do estoque e mostra quanto custa cada cabeça.', `<button class="btn btn-primary" onclick="showFeedPlan()">${ic('plus', 16)} Cadastrar o primeiro trato</button>`); return; }
  const l = planos().map(p => { const n = doAlvo(p.alvo).length; return { p, n, c: custoDoPlano(p), feito: tratos(p.id).some(t => t.date === hojeISO()), falta: semTrato(p) }; }), tot = l.reduce((s, o) => s + o.c * o.n, 0), cab = l.reduce((s, o) => s + o.n, 0), faltam = l.filter(o => !o.feito && o.n).length;
  $('content').innerHTML = `
    <div class="grid-4 mb-20">
      ${Lida.stat(nf(cab), 'Cabeças no trato')}
      ${Lida.stat(fmt(tot), 'Custo por dia', 'gold')}
      ${Lida.stat(cab ? fmt(tot / cab) : '—', 'Por cabeça, por dia', 'gold')}
      ${Lida.stat(faltam, faltam === 1 ? 'Falta tratar hoje' : 'Faltam tratar hoje', faltam ? 'warn' : 'accent')}
    </div>
    <div class="grade-est">${l.map(cartaoTrato).join('')}</div>
    ${ultimosTratos()}`;
};
function cartaoTrato({ p, n, c, feito, falta }) {
  const u = tratos(p.id)[0];
  return `<div class="card est-card" style="--c:var(--${!n ? 'muted' : feito ? 'accent' : falta ? 'danger' : 'warn'})">
      <div class="flex justify-between items-start gap-8"><div style="min-width:0"><div class="est-nome">${escHtml(nomeAlvo(p.alvo))}</div><div class="text-xs text-muted">${n ? qtos(n, 'cabeça', 'cabeças') : 'Sem animal agora'}</div></div>
        <div class="flex gap-4">${btEditar(`showFeedPlan(${jsAttr(p.id)})`)}<button class="btn-icon" title="Excluir" onclick="delFeedPlan(${jsAttr(p.id)})">${ic('trash', 16)}</button></div></div>
      <div class="mt-10">${(p.itens || []).map(i => { const x = item(i.itemId); return x ? `<div class="flex justify-between gap-8" style="font-size:13px;padding:3px 0"><span>${escHtml(x.name)}</span><span><b>${escHtml(qt(num(i.kg) * n, x.unit))}</b> <span class="text-muted">(${nf(num(i.kg), 3)} por cabeça)</span></span></div>` : ''; }).join('') || '<div class="text-xs" style="color:var(--danger)">Sem produto. Toque no lápis.</div>'}</div>
      <div class="flex justify-between mt-8" style="font-size:13px"><span class="text-muted">Custo por cabeça</span><b>${c ? fmt(c) + ' por dia' : 'sem preço de compra'}</b></div>
      <div class="mt-10" style="font-size:13px;font-weight:600;color:var(--c)">${!n ? 'Nada para tratar' : feito ? 'Tratado hoje' : falta ? `Sem lançar há ${nDias(falta)}` : 'Falta tratar hoje'}</div>
      ${u && u.cocho ? `<div class="text-xs text-muted mt-4">Cocho em ${fmtDate(u.date)}: ${COCHO[u.cocho]?.n || ''}</div>` : ''}
      ${n && (p.itens || []).length ? `<div class="est-bts"><button class="btn ${feito ? 'btn-secondary' : 'btn-primary'} btn-sm" onclick="showFeedDone(${jsAttr(p.id)})">${feito ? 'Tratei de novo' : 'Tratei'}</button></div>` : ''}
    </div>`;
}
const COCHO = { lambido: { n: 'lambido, sem nada', s: 'Pode estar faltando comida. Se repetir, aumente um pouco.' }, pouco: { n: 'sobrou pouco', s: 'Está no ponto.' }, muito: { n: 'sobrou muito', s: 'Está sobrando comida. Diminua um pouco amanhã.' } };
function ultimosTratos() {
  const l = (STATE.feedLog || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 40); if (!l.length) return '';
  return `<div class="section-title mb-12 mt-20">${ic('clipboard', 16)} Últimos tratos</div><div class="card" style="padding:0;overflow-x:auto"><table><thead><tr><th>Dia</th><th>Lote</th><th>Cabeças</th><th>O que comeu</th><th>Por cabeça</th><th>Cocho</th><th></th></tr></thead><tbody>${l.map(f => { const c = (f.itens || []).reduce((s, i) => s + num(i.custo), 0);
    return `<tr><td>${fmtDate(f.date)}</td><td style="font-weight:600">${escHtml(f.nome)}</td><td>${nf(f.heads)}</td><td style="font-size:13px">${(f.itens || []).map(i => `${escHtml(i.name)}: ${nf(num(i.kg), 1)} ${escHtml(i.un || 'kg')}`).join('<br>')}</td><td>${c && f.heads ? fmt(c / f.heads) : '—'}</td><td style="font-size:13px">${COCHO[f.cocho]?.n || '—'}</td>
      <td><div class="flex gap-4">${btEditar(`showFeedDone(${jsAttr(f.planId)},${jsAttr(f.id)})`)}<button class="btn-icon" title="Apagar" onclick="delFeedLog(${jsAttr(f.id)})">${ic('trash', 15)}</button></div></td></tr>`; }).join('')}</tbody></table></div>`;
}
window.showFeedPlan = function (editId) {
  const ex = plano(editId);
  if (!comida().length) { toast('Cadastre primeiro a ração ou o sal no estoque.', 'warn'); return showStockItem(null, () => showFeedPlan(editId)); }
  const usados = planos().filter(p => p !== ex).map(p => p.alvo.k + ':' + p.alvo.v), conta = a => { const n = doAlvo(a).length; return n === 1 ? '1 cabeça' : n + ' cabeças'; };
  const alvos = [...(STATE.groups || []).filter(g => !g.closed).map(g => ({ k: 'g', v: g.id, n: `Lote ${g.name}` })), ...STATE.pastures.map(p => ({ k: 'p', v: p.name, n: p.name }))].filter(a => !usados.includes(a.k + ':' + a.v));
  if (!alvos.length) { toast('Todos os lotes e pastos já têm trato.', 'info'); return; }
  const linha = (i = {}) => `<div class="flex gap-8 mb-8 fp-l"><select class="fp-i" style="flex:2;min-width:0" onchange="contaDoTrato()">${comida().map(x => `<option value="${escAttr(x.id)}"${x.id === i.itemId ? ' selected' : ''}>${escHtml(x.name)}</option>`).join('')}</select><input type="number" class="fp-k" style="flex:1;min-width:0" placeholder="por cabeça" value="${i.kg || ''}" oninput="contaDoTrato()"><button type="button" class="btn-icon" title="Tirar" onclick="this.parentElement.remove();contaDoTrato()">${ic('x', 15)}</button></div>`;
  window._linhaDoTrato = linha;
  openModal(`${ic('wheat', 18)} ${ex ? 'Editar' : 'Novo'} trato`, `
    <div class="form-group mb-12"><div class="label">Quem come?</div><select id="fp-a" onchange="contaDoTrato()">${alvos.map(a => `<option value="${escAttr(a.k + ':' + a.v)}">${escHtml(a.n)} (${conta(a)})</option>`).join('')}</select></div>
    <div class="label mb-6">O que cada cabeça come por dia</div><div id="fp-ls">${(ex && ex.itens.length ? ex.itens : [{}]).map(linha).join('')}</div>
    <button type="button" class="btn-ghost btn-sm mb-12" onclick="document.getElementById('fp-ls').insertAdjacentHTML('beforeend',_linhaDoTrato())">${ic('plus', 14)} Outro produto</button>
    <div class="card card-sm" style="background:var(--bg)" id="fp-c"></div>
    <div class="text-xs text-muted mt-10">Não sabe quanto dar? Quem monta a dieta é o zootecnista ou o veterinário.</div>`, async close => {
    const [k, ...r] = vale('fp-a').split(':'), alvo = { k, v: r.join(':') }, l = lerTrato(); if (!l.length) { toast('Diga quanto cada cabeça come.', 'error'); return; }
    guardarEm('feedPlans', ex, { alvo, itens: l }); await saveState(); toast(ex ? 'Trato atualizado!' : 'Trato cadastrado!'); close(); renderFeed();
  });
  if (ex) $('fp-a').value = ex.alvo.k + ':' + ex.alvo.v; contaDoTrato();
};
const lerTrato = () => { const m = new Map(); document.querySelectorAll('.fp-l').forEach(d => { const i = d.querySelector('.fp-i').value, k = num(d.querySelector('.fp-k').value); if (i && k > 0) m.set(i, (m.get(i) || 0) + k); }); return [...m].map(([itemId, kg]) => ({ itemId, kg: arred(kg, 4) })); };
window.contaDoTrato = function () {
  const c = $('fp-c'); if (!c) return; const [k, ...r] = vale('fp-a').split(':'), n = doAlvo({ k, v: r.join(':') }).length, l = lerTrato(), custo = l.reduce((s, i) => s + i.kg * preco(i.itemId), 0);
  c.innerHTML = l.length ? `${l.map(i => { const x = item(i.itemId); return `<div class="flex justify-between" style="font-size:13px;padding:2px 0"><span>${escHtml(x.name)}</span><b>${escHtml(qt(i.kg * n, x.unit))} por dia</b></div>`; }).join('')}<div class="divider"></div><div class="flex justify-between" style="font-size:13px"><span>Custo</span><b>${custo ? `${fmt(custo)} por cabeça · ${fmt(custo * n)} por dia` : 'aparece depois da primeira compra'}</b></div>` : '<div class="text-xs text-muted">Escreva a quantidade para ver a conta.</div>';
};
window.delFeedPlan = function (id) {
  const p = plano(id); if (!p) return;
  confirmDialog(`Excluir o trato de <strong>${escHtml(nomeAlvo(p.alvo))}</strong>?<br><span style="font-size:12px;color:var(--muted)">Os dias já lançados continuam guardados.</span>`, async () => { STATE.feedPlans = planos().filter(x => x.id !== id); await saveState(); toast('Trato excluído.', 'warn'); renderFeed(); });
};
window.showFeedDone = function (planId, editId) {
  const ex = (STATE.feedLog || []).find(f => f.id === editId), p = plano(planId), nome = p ? nomeAlvo(p.alvo) : ex ? ex.nome : ''; if (!p && !ex) return;
  const n = ex ? ex.heads : doAlvo(p.alvo).length, l = ex ? ex.itens : p.itens.map(i => ({ itemId: i.itemId, kg: arred(num(i.kg) * n, 2) }));
  openModal(`${ic('wheat', 18)} ${ex ? 'Corrigir trato' : 'Tratei'}: ${escHtml(nome)}`, `
    <div class="grid-2 gap-12 mb-12"><div class="form-group"><div class="label">Dia</div><input type="date" id="fd-d" value="${escAttr(ex ? ex.date : hojeISO())}"></div><div class="form-group"><div class="label">Cabeças</div><input type="number" id="fd-n" value="${n}"></div></div>
    ${l.map((i, k) => { const x = item(i.itemId), un = x ? x.unit : i.un || 'kg'; return `<div class="form-group mb-10"><div class="label">${escHtml(x ? x.name : i.name)}: quanto foi para o cocho (${escHtml(un)})</div><input type="number" class="fd-k" data-k="${k}" value="${i.kg}"></div>`; }).join('')}
    <div class="label mb-6">Como estava o cocho antes de tratar?</div>
    <div class="flex gap-8 mb-12" style="flex-wrap:wrap" id="fd-c">${Object.entries(COCHO).map(([k, c]) => `<button type="button" class="pill${ex && ex.cocho === k ? ' active' : ''}" data-c="${k}" onclick="cochoAssim(this)">${c.n[0].toUpperCase() + c.n.slice(1)}</button>`).join('')}</div>
    <div class="text-xs text-muted" id="fd-s">${ex && COCHO[ex.cocho] ? COCHO[ex.cocho].s : ''}</div>`, async close => {
    const heads = Math.round(num(vale('fd-n'))), date = vale('fd-d'), it = l.map((i, k) => { const x = item(i.itemId), kg = num(document.querySelector(`.fd-k[data-k="${k}"]`).value); return { itemId: i.itemId, name: x ? x.name : i.name, un: x ? x.unit : i.un, kg, custo: arred(kg * (x ? preco(i.itemId) : 0), 2) }; }).filter(i => i.kg > 0);
    if (!it.length) { toast('Diga quanto foi para o cocho.', 'error'); return; }
    if (!ex && tratos(planId).some(t => t.date === date) && !await perguntar(`Esse dia já tem um trato lançado para <b>${escHtml(nome)}</b>. Lançar mais um?`)) return;
    const f = guardarEm('feedLog', ex, { planId, alvo: p ? { ...p.alvo } : ex.alvo, nome, date, heads, itens: it, cocho: $('fd-c').dataset.v || (ex ? ex.cocho : '') || '' });
    Lida.desfazerBaixa('trato', f.id); it.forEach(i => Lida.baixar('trato', f.id, i.itemId, i.kg, date, nome));
    await saveState(); toast(ex ? 'Trato corrigido!' : 'Trato lançado! O estoque já baixou.'); close(); renderPage();
  }, { rotulo: ex ? 'Salvar' : 'Lançar o trato' });
};
window.cochoAssim = b => { b.parentElement.querySelectorAll('.pill').forEach(x => x.classList.toggle('active', x === b)); b.parentElement.dataset.v = b.dataset.c; $('fd-s').textContent = COCHO[b.dataset.c].s; };
window.delFeedLog = function (id) {
  const f = (STATE.feedLog || []).find(x => x.id === id); if (!f) return;
  confirmDialog(`Apagar o trato de <strong>${escHtml(f.nome)}</strong> do dia ${fmtDate(f.date)}?<br><span style="font-size:12px;color:var(--muted)">O que saiu volta para o estoque.</span>`, async () => { STATE.feedLog = STATE.feedLog.filter(x => x.id !== id); Lida.desfazerBaixa('trato', id); await saveState(); toast('Trato apagado.', 'warn'); renderFeed(); });
};
window.imprimirTrato = function () {
  const l = planos().filter(p => doAlvo(p.alvo).length && (p.itens || []).length); if (!l.length) { toast('Nenhum trato para imprimir.', 'info'); return; }
  const dias = [...Array(7)].map((_, i) => addDias(hojeISO(), i));
  Lida.folha('Folha do trato', `<table><tr><th>Lote</th><th>Cabeças</th><th>O que levar, por dia</th>${dias.map(d => `<th class="c">${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()]}<br>${d.getDate()}</th>`).join('')}</tr>${l.map(p => { const n = doAlvo(p.alvo).length; return `<tr><td><b>${escHtml(nomeAlvo(p.alvo))}</b></td><td>${n}</td><td>${p.itens.map(i => { const x = item(i.itemId); return x ? `${escHtml(x.name)}: <b>${escHtml(qt(num(i.kg) * n, x.unit))}</b>` : ''; }).join('<br>')}</td>${dias.map(() => '<td class="c"><span class="q"></span></td>').join('')}</tr>`; }).join('')}</table><p style="font-size:12px;color:#555;margin-top:14px">Marque o dia quando tratar. Depois passe para o programa, em Trato.</p>`);
};

// ── Avisos para o Painel ──────────────────────────────────────────────────────
Lida.avisosDoEstoque = () => {
  const r = [];
  if (planAllows('stock')) itens().forEach(x => { const z = situacao(x), n = escHtml(x.name), f = "navigate('stock')";
    if (z.vencido) r.push(['danger', 'box', `Vencido: ${n}`, `Venceu em ${fmtDate(z.v)}`, f]);
    else if (z.vencendo) r.push(['warn', 'box', `Vence em ${nDias(z.dv)}: ${n}`, `Tem ${escHtml(qt(z.s, x.unit))}`, f]);
    if (z.acabou || z.negativo) r.push(['danger', 'box', `Acabou: ${n}`, 'Toque para lançar a compra', f]);
    else if (z.pouco) r.push(['warn', 'box', `${z.d !== null && z.d <= 7 ? z.d === 0 ? 'Acaba hoje' : `Acaba em ${nDias(z.d)}` : 'Pouco no estoque'}: ${n}`, `Restam ${escHtml(qt(z.s, x.unit))}`, f]); });
  if (planAllows('feed')) planos().forEach(p => { const d = semTrato(p); if (d) r.push(['danger', 'wheat', `Sem trato lançado há ${nDias(d)}: ${escHtml(nomeAlvo(p.alvo))}`, 'Se o gado comeu, lance para o estoque ficar certo', "navigate('feed')"]); });
  return r;
};
Object.assign(REGRAS, {
  'st-p': { n: 1, min: 0, max: 100000, nome: 'O tamanho da embalagem' }, 'st-m': { n: 1, min: 0, max: 10000000, nome: 'O aviso' }, 'st-q': { n: 1, min: 0, max: 10000000, nome: 'A quantidade' }, 'st-v': { n: 1, min: 0, max: 100000000, nome: 'O valor' },
  'sm-q': { n: 1, obr: 1, min: 0.001, max: 10000000, nome: 'A quantidade' }, 'sm-d': { d: 1, obr: 1, pas: 1, nome: 'A data' }, 'sm-v': { n: 1, min: 0, max: 100000000, nome: 'O valor' }, 'sm-x': { d: 1, nome: 'A validade' },
  'sc-q': { n: 1, min: 0, max: 10000000, nome: 'A contagem' }, 'sc-d': { d: 1, obr: 1, pas: 1, nome: 'A data' }, 'fd-d': { d: 1, obr: 1, pas: 1, nome: 'A data' }, 'fd-n': { n: 1, obr: 1, min: 1, max: 1000000, nome: 'O número de cabeças' },
});
})();

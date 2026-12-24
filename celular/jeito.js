'use strict';
// ══════════════════════════════════════════════════════════════════════════════
// ── TEMPERAMENTO E OCORRÊNCIAS (6.8) ──────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Quem é manso, quem é arisco, quem foge ou quebra cerca: para vender primeiro o animal que dá trabalho.
//   animal.temper   = 'manso' | 'normal' | 'arisco' | 'bravo'   (em branco = ninguém avaliou)
//   STATE.incidents = { id, date, kind, animalIds, quem, place, cost, by, notes }
//   financial       = o conserto lançado por aqui leva incidentId e muda junto com a ocorrência
(() => {
const num = Lida.num, mais = (iso, n) => isoLocal(addDias(iso, n)), vale = v => $(v) ? $(v).value.trim() : '';
const lista = () => STATE.incidents || [], acha = id => STATE.animals.find(a => a.id === id), ativos = () => STATE.animals.filter(a => a.status === 'Ativo');
const comNome = a => `nº ${numAnimal(a)}${a.name ? ' ' + a.name : ''}`, junta = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
const JEITOS = {
  manso:  ['Manso', 'Mansa', 'accent', 'Deixa chegar perto e entra no curral sem trabalho'],
  normal: ['Normal', 'Normal', 'info', 'Anda quando a gente chega, sem correria'],
  arisco: ['Arisco', 'Arisca', 'warn', 'Foge de gente, corre e se bate no curral'],
  bravo:  ['Bravo', 'Brava', 'danger', 'Avança em gente ou em outro animal'],
};
// nome no botão, ícone e o jeito de contar a história
const CASOS = {
  fugiu:  ['Fugiu', 'route', 'fugiu'],
  cerca:  ['Quebrou cerca ou porteira', 'cone', 'quebrou cerca'],
  gente:  ['Avançou em gente', 'warning', 'avançou em gente'],
  feriu:  ['Machucou uma pessoa', 'user', 'machucou uma pessoa'],
  briga:  ['Brigou com outro animal', 'cow', 'brigou'],
  curral: ['Não entrou no curral', 'x', 'não entrou no curral'],
  coice:  ['Deu coice na ordenha', 'milk', 'deu coice na ordenha'],
  mama:   ['Mamou em outra vaca', 'drop', 'mamou em outra vaca'],
  cria:   ['Rejeitou a cria', 'baby', 'rejeitou a cria'],
  outro:  ['Outro problema', 'note', 'deu outro problema'],
};
const caso = i => CASOS[i.kind] || CASOS.outro;
Lida.temper = a => JEITOS[a && a.temper] ? JEITOS[a.temper][a.sex === 'F' ? 1 : 0] : '';
Lida.chipDoJeito = (a, soProblema) => { const j = JEITOS[a && a.temper]; return !j || (soProblema && !['arisco', 'bravo'].includes(a.temper)) ? '' : `<span class="chip" style="background:var(--${j[2]}-dim);color:var(--${j[2]});white-space:nowrap">${Lida.temper(a)}</span>`; };
// Na ficha de papel, um aviso para quem está no curral
Lida.marcaDoJeito = a => ['arisco', 'bravo'].includes(a.temper) ? ` <b style="border:1px solid #000;border-radius:3px;padding:0 4px;font-size:10px;white-space:nowrap">${Lida.temper(a).toUpperCase()}</b>` : '';
Lida.camposDoJeito = a => `<div class="form-group mb-12"><div class="label">Temperamento</div><select id="f-temper"><option value="">Não avaliado</option>${Object.entries(JEITOS).map(([k, j]) => `<option value="${k}"${a.temper === k ? ' selected' : ''}>${j[0]}: ${j[3].toLowerCase()}</option>`).join('')}</select><div class="text-xs text-muted mt-4">Opcional. Serve para saber quem vender primeiro e quem pede cuidado no curral.</div></div>`;
// Planilha: "manso", "Arisca", "BRAVO", "agressivo"...
Lida.lerTemper = t => { const s = semAcento(t); return !s ? '' : /^(mans|docil|calm)/.test(s) ? 'manso' : /^(arisc|assust|nervos|reativ)/.test(s) ? 'arisco' : /^(brav|agressiv|perig)/.test(s) ? 'bravo' : /^(norm|medi)/.test(s) ? 'normal' : ''; };

// ── Quem dá trabalho ──────────────────────────────────────────────────────────
// Conta o último ano. Dá trabalho: bravo, machucou ou avançou em alguém, ou duas ocorrências. De olho: arisco ou uma ocorrência.
// Vaca que pariu há pouco avança para defender a cria: isso passa, então não conta contra ela.
const PARIDA = 45;
const paridaEm = (a, dia) => a.sex === 'F' && ((STATE.reproEvents || []).some(r => r.type === 'Parto' && r.animalId === a.id && r.date <= dia && diasEntre(r.date, dia) <= PARIDA) || STATE.animals.some(c => c.motherId === a.id && c.birthDate && c.birthDate <= dia && diasEntre(c.birthDate, dia) <= PARIDA));
Lida.ocorrenciasPorAnimal = () => { const de = mais(hojeISO(), -365), m = new Map(); lista().forEach(i => { if (i.date <= de) return; const ids = i.animalIds || []; ids.forEach(id => { if (!m.has(id)) m.set(id, { l: [], custo: 0 }); const x = m.get(id); x.l.push(i); x.custo += num(i.cost) / ids.length; }); }); return m; };
const avaliar = (a, x) => { const l = (x ? x.l : []).map(i => ({ i, defesa: i.kind === 'gente' && paridaEm(a, i.date) })), conta = l.filter(y => !y.defesa).map(y => y.i), grave = conta.some(i => i.kind === 'gente' || i.kind === 'feriu');
  return { a, n: (x ? x.l : []).length, custo: x ? x.custo : 0, defesa: l.some(y => y.defesa), l: x ? x.l : [], nivel: a.temper === 'bravo' || grave || conta.length >= 2 ? 2 : a.temper === 'arisco' || conta.length ? 1 : 0 }; };
const motivos = x => { const q = new Map(); x.l.forEach(i => q.set(i.kind, (q.get(i.kind) || 0) + 1)); return [...(['arisco', 'bravo'].includes(x.a.temper) ? [`é ${Lida.temper(x.a).toLowerCase()}`] : []), ...[...q].map(([k, n]) => (CASOS[k] || CASOS.outro)[2] + (n > 1 ? ` ${n} vezes` : ''))]; };
const maiuscula = t => t[0].toUpperCase() + t.slice(1), texto = x => maiuscula(junta(motivos(x))) + '.' + (x.custo >= 1 ? ` Deu ${fmt(x.custo)} de estrago.` : '');
const peso = x => (x.l.some(i => i.kind === 'feriu') ? 1000 : 0) + (x.a.temper === 'bravo' ? 100 : 0) + x.n * 10 + Math.min(9, x.custo / 1000);
Lida.dificeis = nivel => { const m = Lida.ocorrenciasPorAnimal(); return ativos().map(a => a.temper === 'arisco' || a.temper === 'bravo' || m.has(a.id) ? avaliar(a, m.get(a.id)) : null).filter(x => x && (nivel ? x.nivel === nivel : x.nivel)).sort((p, q) => q.nivel - p.nivel || peso(q) - peso(p) || compararNumero(p.a, q.a)); };
Lida.nivelDoJeito = (a, m) => avaliar(a, (m || Lida.ocorrenciasPorAnimal()).get(a.id)).nivel;
// Filtro da lista de Bovinos
const FILTRO = { manso: 'Mansos', normal: 'Normais', arisco: 'Ariscos', bravo: 'Bravos', sem: 'Sem avaliação', oc: 'Com ocorrência' };
Lida.opcoesDoJeito = atual => `<option value="">Todo temperamento</option>${Object.entries(FILTRO).map(([k, n]) => `<option value="${k}"${atual === k ? ' selected' : ''}>${n}</option>`).join('')}`;
Lida.passaNoJeito = (a, f, m) => f === 'sem' ? !JEITOS[a.temper] : f === 'oc' ? m.has(a.id) : a.temper === f;
const irParaJeito = k => { Object.assign(filters, { lote: '', status: 'Ativo', sex: 'Todos', search: '', breed: 'Todas', age: 'Todas', flag: 'Todos', minWeight: '', maxWeight: '', jeito: k }); navigate('animals'); };
window.verJeito = irParaJeito;

// ── Tela ──────────────────────────────────────────────────────────────────────
let filtro = '';
window.filtrarOcorrencias = k => { filtro = k; renderIncidents(); };
const valorHoje = a => arrobasDe(a.weight) * currentArrobaPrice();
const linhaDificil = (x, car) => { const v = valorHoje(x.a), c = (car.get(x.a.id) || {}).carne, g = x.a.sex === 'F' ? situacaoReprodutiva(x.a) : null; return `<div class="card card-sm mb-8"><div class="flex items-center gap-12" style="flex-wrap:wrap">${brinco(numAnimal(x.a), x.a.sex)}
    <div style="flex:1;min-width:220px;cursor:pointer" onclick="showAnimalDetail(${jsAttr(x.a.id)})"><div style="font-weight:600;font-size:14px">${escHtml(x.a.name || 'Sem nome')} ${Lida.chipDoJeito(x.a, true)}</div><div class="text-sm mt-4">${escHtml(texto(x))}</div>
      <div class="text-xs text-muted mt-4">${[x.a.lot ? escHtml(x.a.lot) : '', x.a.weight ? `${nf(x.a.weight)} kg${v ? `, cerca de ${fmt(v)}` : ''}` : 'sem peso', c ? `<span style="color:var(--danger)">carência até ${fmtDate(c)}</span>` : '', g ? (g.confirmada ? `prenhe, pare em ${fmtDate(g.previsao)}` : 'pode estar prenhe') : ''].filter(Boolean).join(' · ')}</div></div>
    <div class="flex gap-6"><button class="btn btn-secondary btn-sm" onclick="showIncidentForm('',{ids:[${jsAttr(x.a.id)}]})">Anotar</button>${noCampo() ? '' : `<button class="btn btn-secondary btn-sm" onclick="showSaleForm(${jsAttr(x.a.id)})">Vender</button>`}</div></div></div>`; };
// Quando a fuga é sempre no mesmo pasto, o defeito pode ser da cerca
const cercaRuim = () => { const de = mais(hojeISO(), -365), q = new Map(); let t = 0; lista().forEach(i => { if (i.date > de && ['fugiu', 'cerca'].includes(i.kind) && i.place) { t++; q.set(i.place, (q.get(i.place) || 0) + 1); } }); const [p, n] = [...q].sort((a, b) => b[1] - a[1])[0] || []; return n >= 3 && n * 2 >= t ? { p, n, t } : null; };
window.renderIncidents = function () {
  const l = lista(), d = Lida.dificeis(), dois = d.filter(x => x.nivel === 2), um = d.filter(x => x.nivel === 1), av = ativos(), n = k => av.filter(a => k ? a.temper === k : !JEITOS[a.temper]).length, h = hojeISO(), ano = l.filter(i => i.date > mais(h, -365)), estrago = ano.reduce((s, i) => s + num(i.cost), 0), car = Lida.carencias();
  $('topbar-actions').innerHTML = `<button class="btn btn-secondary" onclick="showTemperForm()">${ic('cow', 16)} Avaliar o temperamento</button><button class="btn btn-primary" onclick="showIncidentForm()">${ic('plus', 16)} Anotar ocorrência</button>`;
  if (!av.length && !l.length) { $('content').innerHTML = Lida.vazio('cow', 'Nenhum animal no rebanho', 'Cadastre o rebanho primeiro.'); return; }
  if (!l.length && !d.length && n('') === av.length) { $('content').innerHTML = Lida.vazio('warning', 'Quem dá mais trabalho na fazenda?', 'Anote quem fugiu, quebrou cerca ou avançou em alguém, e diga quem é manso e quem é arisco. O programa mostra quem vale a pena vender primeiro.', `<div class="flex gap-8" style="justify-content:center;flex-wrap:wrap"><button class="btn btn-primary" onclick="showIncidentForm()">${ic('plus', 16)} Anotar a primeira</button><button class="btn btn-secondary" onclick="showTemperForm()">Avaliar o temperamento</button></div>`); return; }
  const c = cercaRuim(), v = l.filter(i => !filtro || i.kind === filtro).sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id))), tipos = Object.keys(CASOS).filter(k => l.some(i => i.kind === k));
  $('content').innerHTML = `
    <div class="grid-4 mb-16">${Lida.stat(dois.length, 'Dão trabalho', dois.length ? 'danger' : '')}${Lida.stat(um.length, 'Para ficar de olho', um.length ? 'warn' : '')}${Lida.stat(ano.length, 'Ocorrências em 12 meses')}${Lida.stat(fmt(estrago), 'Estrago em 12 meses', estrago ? 'gold' : '')}</div>
    ${c ? `<div class="alert-bar mb-16" style="background:var(--info-dim);border:1px solid color-mix(in srgb,var(--info) 30%,transparent);align-items:center"><span class="alert-icon">${ic('cone', 16)}</span><div class="text-sm" style="flex:1"><b>${c.n} das ${c.t} fugas e cercas quebradas foram no ${escHtml(c.p)}.</b> Pode ser a cerca, e não o gado.</div>${noCampo() ? '' : `<button class="btn btn-secondary btn-sm" onclick="taskForFence(${jsAttr(c.p)})">Criar tarefa</button>`}</div>` : ''}
    <div class="grid-2 gap-20 mb-20"><div><div class="section-title mb-10">${ic('warning', 16)} Quem dá mais trabalho</div>${dois.length ? dois.slice(0, 40).map(x => linhaDificil(x, car)).join('') + (dois.length > 40 ? `<div class="text-xs text-muted">E mais ${dois.length - 40}. Todos aparecem em Bovinos, em Dão trabalho.</div>` : '') : '<div class="card text-sm text-muted">Ninguém. Entra aqui quem é bravo, quem avançou em alguém ou quem teve duas ocorrências em um ano.</div>'}</div>
      <div><div class="section-title mb-10">${ic('eye', 16)} Para ficar de olho</div>${um.length ? um.slice(0, 40).map(x => linhaDificil(x, car)).join('') + (um.length > 40 ? `<div class="text-xs text-muted">E mais ${um.length - 40}.</div>` : '') : '<div class="card text-sm text-muted">Ninguém por enquanto.</div>'}</div></div>
    <div class="card mb-20"><div class="section-title mb-10">${ic('cow', 16)} Temperamento do rebanho</div><div class="filter-pills">${[...Object.keys(JEITOS), ''].filter(k => n(k)).map(k => `<button class="pill" onclick="verJeito(${jsAttr(k || 'sem')})">${FILTRO[k || 'sem']}: ${nf(n(k))}</button>`).join('')}</div></div>
    ${l.length ? `<div class="flex items-center justify-between gap-12 mb-10" style="flex-wrap:wrap"><div class="section-title">${ic('clipboard', 16)} Todas as ocorrências</div>${tipos.length > 1 ? `<select onchange="filtrarOcorrencias(this.value)" style="width:auto;font-size:13px"><option value="">Todos os tipos</option>${tipos.map(k => `<option value="${k}"${filtro === k ? ' selected' : ''}>${CASOS[k][0]}</option>`).join('')}</select>` : ''}</div>
      <div class="card" style="padding:0;overflow-x:auto"><table><thead><tr><th>Dia</th><th>O que foi</th><th>Quem</th><th>Onde</th><th>Estrago</th><th></th></tr></thead><tbody>${parteDaLista('ocorrencias', v, filtro).map(i => `<tr><td style="white-space:nowrap">${fmtDate(i.date)}</td><td><b>${escHtml(caso(i)[0])}</b>${i.notes ? `<div class="text-xs text-muted">${escHtml(i.notes)}</div>` : ''}</td><td>${nomes(i)}${i.by ? `<div class="text-xs text-muted">Quem viu: ${escHtml(i.by)}</div>` : ''}</td><td>${escHtml(i.place || '—')}</td><td style="white-space:nowrap">${num(i.cost) ? fmt(i.cost) : '—'}</td><td><div class="flex gap-4">${noCampo() ? '' : `${btEditar(`showIncidentForm(${jsAttr(i.id)})`)}<button class="btn-icon" title="Excluir" onclick="delIncident(${jsAttr(i.id)})">${ic('trash', 16)}</button>`}</div></td></tr>`).join('')}${linhaMostrarMais('ocorrencias', v.length)}</tbody></table></div>` : ''}`;
};
const nomes = i => { const l = (i.animalIds || []).map(acha).filter(Boolean); return l.length ? escHtml(l.slice(0, 4).map(comNome).join(', ')) + (l.length > 4 ? ` e mais ${l.length - 4}` : '') : escHtml(i.quem || '—'); };
window.taskForFence = async function (onde) { const title = `Olhar a cerca do ${onde}: o gado está fugindo`; if ((STATE.tasks || []).some(t => t.title === title)) { toast('Essa tarefa já existe.', 'info'); return; } const h = hojeISO(); guardarEm('tasks', null, { title, date: h, rep: null, dia: dataLocal(h).getDate(), workerId: '', where: onde, notes: '' }); await saveState(); toast('Tarefa criada para hoje.'); renderPage(); };

// ── Anotar ────────────────────────────────────────────────────────────────────
window.showIncidentForm = function (editId, pre) {
  const ex = lista().find(i => i.id === editId), b = ex || pre || {}, ids = (ex ? ex.animalIds : (pre && pre.ids)) || [], a1 = acha(ids[0]);
  if (!ativos().length && !ex) { toast('Cadastre um animal primeiro.', 'warn'); return; }
  const lugar = ex ? ex.place || '' : a1 ? a1.lot || '' : '', lugares = [...new Set([...STATE.pastures.map(p => p.name), lugar].filter(Boolean))], pessoas = [...new Set([...(STATE.workers || []).map(w => w.name), ...lista().map(i => i.by)].filter(Boolean))].sort((x, y) => x.localeCompare(y, 'pt-BR')), comConserto = !noCampo() && planAllows('finance');
  openModal(`${ic('warning', 18)} ${ex ? 'Editar' : 'Anotar'} ocorrência`, `
    <div class="label mb-6">O que aconteceu? *</div><input type="hidden" id="oc-k" value="${escAttr(b.kind || '')}">
    <div class="oc-tipos mb-14">${Object.entries(CASOS).map(([k, c]) => `<button type="button" class="pill oc-t${b.kind === k ? ' active' : ''}" data-k="${k}" aria-pressed="${b.kind === k}" onclick="escolherOcorrencia(this)">${ic(c[1], 15)} ${c[0]}</button>`).join('')}</div>
    <div id="oc-dica" class="text-xs mb-12" style="color:var(--info);display:none"></div>
    <div class="label mb-6">Quem foi? *</div><div onchange="dicaDaOcorrencia()" onclick="setTimeout(dicaDaOcorrencia)">${Lida.listaDeAnimais('oa', ids, a => Lida.temper(a))}</div>
    <div class="grid-3 gap-12 mt-12 mb-12"><div class="form-group"><div class="label">Dia</div><input type="date" id="oc-d" value="${hojeISO()}" onchange="dicaDaOcorrencia()"></div>
      <div class="form-group"><div class="label">Onde</div><select id="oc-p" onchange="this.dataset.mao=1"><option value="">Não sei</option>${lugares.map(p => `<option value="${escAttr(p)}"${p === lugar ? ' selected' : ''}>${escHtml(p)}</option>`).join('')}</select></div>
      <div class="form-group"><div class="label">Custo do estrago (R$)</div><input type="number" id="oc-c" placeholder="Se teve" oninput="document.getElementById('oc-fw')&&(document.getElementById('oc-fw').style.display=parseFloat(this.value)>0?'':'none')"></div></div>
    ${comConserto ? `<label class="checkbox-row mb-12" id="oc-fw" style="display:none"><input type="checkbox" id="oc-f"> Lançar o conserto no Financeiro como despesa</label>` : ''}
    <div class="grid-2 gap-12"><div class="form-group"><div class="label">Quem viu</div><input id="oc-b" list="oc-bl" placeholder="Opcional" maxlength="60"><datalist id="oc-bl">${pessoas.map(p => `<option value="${escAttr(p)}">`).join('')}</datalist></div><div class="form-group"><div class="label">Observação</div><input id="oc-n" placeholder="Ex: pulou para o vizinho" maxlength="200"></div></div>
    ${ex ? '' : `<label class="checkbox-row mt-12" id="oc-vw" style="display:none"><input type="checkbox" id="oc-v" checked> Já voltou para o pasto</label>`}`, async close => {
    const kind = vale('oc-k'), l = Lida.marcados('oa').concat(ex ? (ex.animalIds || []).filter(i => !STATE.animals.some(a => a.id === i && a.status === 'Ativo')) : []); if (!CASOS[kind]) { toast('Escolha o que aconteceu.', 'error'); return; } if (!l.length) { toast('Marque quem foi.', 'error'); return; }
    if (kind === 'outro' && !vale('oc-n')) { toast('Escreva na observação o que aconteceu.', 'error'); $('oc-n').focus(); return; }
    const antes = new Set(Lida.dificeis(2).map(x => x.a.id)), cost = num(vale('oc-c')), teve = !!ex && (STATE.financial || []).some(f => f.incidentId === ex.id), lancar = cost > 0 && ($('oc-f') ? $('oc-f').checked : teve), sumiu = $('oc-v') && kind === 'fugiu' && !$('oc-v').checked;
    const r = guardarEm('incidents', ex, { date: vale('oc-d'), kind, animalIds: l, quem: l.map(acha).filter(Boolean).slice(0, 6).map(comNome).join(', '), place: vale('oc-p'), cost, by: vale('oc-b'), notes: vale('oc-n') });
    STATE.financial = (STATE.financial || []).filter(f => f.incidentId !== r.id);
    if (lancar) STATE.financial.push({ id: uid(), kind: 'Despesa', sector: 'Fazenda', category: ['fugiu', 'cerca'].includes(kind) ? 'Manutenção de cercas' : 'Outras despesas', description: `Conserto: ${CASOS[kind][2]} (${r.quem})`.slice(0, 160), value: cost, totalValue: cost, type: 'Compra', date: r.date, notes: 'Lançada pelas Ocorrências', incidentId: r.id });
    await saveState(); close(); const novo = Lida.dificeis(2).filter(x => l.includes(x.a.id) && !antes.has(x.a.id));
    toast(novo.length ? `Anotado. ${maiuscula(comNome(novo[0].a))} entrou na lista de quem dá trabalho.` : ex ? 'Ocorrência corrigida!' : 'Ocorrência anotada!', novo.length ? 'warn' : 'success'); renderPage(); if (sumiu) showMissingForm(l);
  });
  if (ex) { preencher({ 'oc-d': ex.date, 'oc-c': ex.cost || '', 'oc-b': ex.by, 'oc-n': ex.notes }); if ($('oc-f')) { $('oc-f').checked = (STATE.financial || []).some(f => f.incidentId === ex.id); $('oc-fw').style.display = num(ex.cost) > 0 ? '' : 'none'; } }
  dicaDaOcorrencia();
};
window.escolherOcorrencia = function (b) { document.querySelectorAll('.oc-t').forEach(x => { const s = x === b; x.classList.toggle('active', s); x.setAttribute('aria-pressed', s); }); $('oc-k').value = b.dataset.k; $('oc-k').dispatchEvent(new Event('input', { bubbles: true })); if ($('oc-vw')) $('oc-vw').style.display = b.dataset.k === 'fugiu' ? '' : 'none'; dicaDaOcorrencia(); };
// Pasto do primeiro marcado e o aviso da vaca parida
window.dicaDaOcorrencia = function () { const d = $('oc-dica'); if (!d) return; const l = Lida.marcados('oa').map(acha).filter(Boolean), p = $('oc-p'), dia = vale('oc-d') || hojeISO(); if (l.length && p && !p.dataset.mao && !p.value && [...p.options].some(o => o.value === l[0].lot)) p.value = l[0].lot;
  const v = vale('oc-k') === 'gente' ? l.find(a => paridaEm(a, dia)) : null; d.style.display = v ? '' : 'none'; d.textContent = v ? `A ${comNome(v)} pariu há pouco tempo. Vaca parida avança para defender a cria, e isso costuma passar: fica anotado, mas não conta contra ela.` : ''; };
window.delIncident = function (id) { const i = lista().find(x => x.id === id); if (!i) return; const f = (STATE.financial || []).some(x => x.incidentId === id); confirmDialog(`Apagar a ocorrência <strong>${escHtml(caso(i)[0])}</strong> de ${fmtDate(i.date)}?${f ? '<br><span style="font-size:12px;color:var(--muted)">A despesa do conserto sai do Financeiro também.</span>' : ''}`, async () => { STATE.incidents = lista().filter(x => x !== i); STATE.financial = (STATE.financial || []).filter(x => x.incidentId !== id); await saveState(); toast('Ocorrência apagada.', 'warn'); renderPage(); }); };

// ── Avaliar vários de uma vez ─────────────────────────────────────────────────
window.showTemperForm = function (ids) {
  if (!ativos().length) { toast('Cadastre um animal primeiro.', 'warn'); return; }
  openModal(`${ic('cow', 18)} Avaliar o temperamento`, `<div class="text-sm mb-12">O melhor dia para avaliar é o do curral. Escolha o jeito, marque quem é assim e salve. Repita para os outros.</div>
    <div class="oc-jeitos mb-14">${[...Object.entries(JEITOS), ['', ['Sem avaliação', '', 'muted', 'Limpa o que estava marcado']]].map(([k, j], i) => `<label class="card card-sm oc-j"><input type="radio" name="tp-k" value="${k}"${i ? '' : ' checked'}> <span><b style="color:var(--${j[2]})">${j[0]}</b><small>${j[3]}</small></span></label>`).join('')}</div>${Lida.listaDeAnimais('tp', [].concat(ids || []), a => Lida.temper(a) || 'não avaliado')}`, async close => {
    const k = document.querySelector('input[name=tp-k]:checked').value, l = Lida.marcados('tp').map(acha).filter(Boolean); if (!l.length) { toast('Marque os animais.', 'error'); return; }
    l.forEach(a => { if (k) a.temper = k; else delete a.temper; }); await saveState(); close(); toast(`${qtos(l.length, 'animal avaliado', 'animais avaliados')}${k ? ': ' + (l.length === 1 ? Lida.temper(l[0]) : FILTRO[k]).toLowerCase() : ''}.`); renderPage();
  });
};
window.setTemper = async function (id, k) { const a = acha(id); if (!a) return; if (a.temper === k) delete a.temper; else a.temper = k; await saveState(); switchDetailTab(id, 'jeito'); if (currentPage === 'animals') renderAnimals(true); else if (currentPage === 'incidents') renderIncidents(); };
Lida.jeitoNaFicha = id => { const a = acha(id), l = lista().filter(i => (i.animalIds || []).includes(id)).sort((x, y) => y.date.localeCompare(x.date)), x = avaliar(a, Lida.ocorrenciasPorAnimal().get(id)), mae = acha(a.motherId), pai = acha(a.fatherId), f = STATE.animals.filter(c => c.motherId === id || c.fatherId === id), fa = f.filter(c => JEITOS[c.temper]), fr = fa.filter(c => ['arisco', 'bravo'].includes(c.temper)), dif = [mae, pai].filter(p => p && ['arisco', 'bravo'].includes(p.temper)); return `
    <div class="label mb-6">Como ${a.sex === 'F' ? 'ela' : 'ele'} é?</div><div class="filter-pills mb-12">${Object.entries(JEITOS).map(([k, j]) => `<button class="pill${a.temper === k ? ' active' : ''}" title="${escAttr(j[3])}" onclick="setTemper(${jsAttr(id)},${jsAttr(k)})">${j[a.sex === 'F' ? 1 : 0]}</button>`).join('')}</div>
    ${x.nivel ? `<div class="alert-bar mb-12" style="background:var(--${x.nivel === 2 ? 'danger' : 'warn'}-dim);border:1px solid color-mix(in srgb,var(--${x.nivel === 2 ? 'danger' : 'warn'}) 30%,transparent)"><span class="alert-icon">${ic('warning', 16)}</span><div class="text-sm"><b>${x.nivel === 2 ? 'Dá trabalho.' : 'Para ficar de olho.'}</b> ${escHtml(texto(x))}${x.nivel === 2 ? ' Vale pensar em vender primeiro.' : ''}</div></div>` : ''}
    ${dif.length || fr.length ? `<div class="text-xs text-muted mb-12">${[...dif.map(p => `${p === mae ? 'A mãe' : 'O pai'}, ${comNome(p)}, também é ${Lida.temper(p).toLowerCase()}.`), fr.length ? `${fr.length} ${fa.length === 1 ? 'filho avaliado é arisco ou bravo' : `dos ${fa.length} filhos avaliados ${fr.length === 1 ? 'é arisco ou bravo' : 'são ariscos ou bravos'}`}.` : ''].filter(Boolean).map(escHtml).join(' ')} Parte do temperamento passa de pai para filho.</div>` : ''}
    ${a.status === 'Ativo' ? `<button class="btn btn-primary w-full mb-12" onclick="showIncidentForm('',{ids:[${jsAttr(id)}]})">${ic('warning', 16)} Anotar ocorrência</button>` : ''}
    ${l.map(i => `<div class="card card-sm mb-8" style="background:var(--bg)"><div class="flex justify-between gap-8"><div><div style="font-weight:600;font-size:13px">${escHtml(caso(i)[0])}</div><div class="text-xs text-muted">${fmtDate(i.date)}${i.place ? ' · ' + escHtml(i.place) : ''}${num(i.cost) ? ' · ' + fmt(i.cost) + ' de estrago' : ''}${i.notes ? ' · ' + escHtml(i.notes) : ''}</div></div>${noCampo() ? '' : btEditar(`showIncidentForm(${jsAttr(i.id)})`)}</div></div>`).join('') || '<div class="text-muted text-sm">Nenhuma ocorrência deste animal.</div>'}`; };

// ── Onde mais aparece ─────────────────────────────────────────────────────────
// Hora de Vender: quem dá trabalho sai primeiro
Lida.vendaDoJeito = () => { const l = Lida.dificeis(2), um = Lida.dificeis(1).length, v = l.reduce((s, x) => s + valorHoje(x.a), 0), car = Lida.carencias(), livres = l.filter(x => !(car.get(x.a.id) || {}).carne);
  if (!l.length) return Lida.vazio('check', 'Nenhum animal dando trabalho', `Entra aqui quem é bravo, quem avançou em alguém ou quem teve duas ocorrências em um ano.${um ? ` Há ${qtos(um, 'animal', 'animais')} para ficar de olho.` : ''}`, `<button class="btn btn-secondary" onclick="navigate('incidents')">Ir para Ocorrências</button>`);
  return `<div class="text-sm mb-12" style="line-height:1.6">Animal que foge, quebra cerca ou avança em gente custa conserto, tempo e risco. Estes são os primeiros para vender.</div>
    <div class="flex items-center gap-12 mb-16" style="flex-wrap:wrap">${livres.length ? `<button class="btn btn-primary" onclick="sellTroubled()">${ic('money', 16)} Vender ${livres.length === 1 ? 'este' : `os ${livres.length}`}</button>` : ''}${v ? `<span class="text-sm">Valem cerca de <b>${fmt(v)}</b> hoje, pela arroba.</span>` : ''}</div>
    ${l.slice(0, 200).map(x => linhaDificil(x, car)).join('')}<div class="text-xs text-muted mt-10" style="line-height:1.6">Vai para outra fazenda ou para o leilão? Avise o comprador do jeito do animal. É o certo, e evita briga depois.</div>`; };
window.sellTroubled = () => { const car = Lida.carencias(); showSaleForm(Lida.dificeis(2).filter(x => !(car.get(x.a.id) || {}).carne).map(x => x.a.id)); };
Lida.avisosDoJeito = () => { const de = mais(hojeISO(), -30), l = Lida.dificeis(2).filter(x => x.l.some(i => i.date > de)); return l.length ? [['warn', 'warning', l.length === 1 ? `${escHtml(maiuscula(comNome(l[0].a)))} dá trabalho` : `${l.length} animais dão trabalho`, l.length === 1 ? `${escHtml(texto(l[0]))} Veja se vale vender primeiro.` : `${escHtml(l.slice(0, 3).map(x => comNome(x.a)).join(', '))}${l.length > 3 ? ` e mais ${l.length - 3}` : ''}. Veja quem vale vender primeiro.`, "navigate('incidents')"]] : []; };
Lida.historiaDoJeito = (id, p) => lista().filter(i => (i.animalIds || []).includes(id)).forEach(i => p(i.date, 'warning', 'danger', caso(i)[0], [i.place, num(i.cost) ? `${fmt(i.cost)} de estrago` : '', i.notes].filter(Boolean).join(', ')));
Lida.relatorioDoJeito = (tab, td) => { const l = lista().slice().sort((a, b) => b.date.localeCompare(a.date)), d = Lida.dificeis(); return { title: 'Temperamento e Ocorrências', rows: (d.length ? `<h3>Quem dá trabalho ou pede cuidado</h3>${tab([rotuloNum(), 'Nome', 'Categoria', 'Pasto', 'Por quê', 'O que fazer'], d.map(x => td(escHtml(numAnimal(x.a)), escHtml(x.a.name || '—'), classifyAnimal(x.a), escHtml(x.a.lot || '—'), escHtml(texto(x)), x.nivel === 2 ? '<b>Vender primeiro</b>' : 'Ficar de olho')))}` : '') + (l.length ? `<h3>Todas as ocorrências</h3>${tab(['Dia', 'O que foi', 'Quem', 'Onde', 'Estrago', 'Quem viu', 'Observação'], l.map(i => td(fmtDate(i.date), escHtml(caso(i)[0]), nomes(i), escHtml(i.place || '—'), num(i.cost) ? fmt(i.cost) : '—', escHtml(i.by || '—'), escHtml(i.notes || '—'))))}` : '<p>Nenhuma ocorrência anotada.</p>') }; };
Object.assign(REGRAS, { 'oc-d': { d: 1, obr: 1, pas: 1, nome: 'O dia' }, 'oc-c': { n: 1, min: 0, max: 10000000, nome: 'O custo do estrago' } });
})();

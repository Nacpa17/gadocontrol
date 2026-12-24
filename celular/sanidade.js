'use strict';
// ══════════════════════════════════════════════════════════════════════════════
// ── TRATAMENTOS COM CARÊNCIA, BRINCO OFICIAL E MENU SOB MEDIDA (6.7) ──────────
// ══════════════════════════════════════════════════════════════════════════════
//   STATE.treatments = { id, animalIds, quem, date, days, disease, medicine, dose, by, meat, milk, stockId, qty, notes }
//   days = quantos dias de remédio, meat e milk = dias de carência da bula, contados do último dia de remédio
//   animal.eid       = número do brinco eletrônico. O oficial (PNIB) tem 15 números e começa por 076, o código do Brasil.
//   STATE.settings.menuOff = telas que a pessoa escondeu do menu. Nada é apagado.
(() => {
const num = Lida.num, mais = (iso, n) => isoLocal(addDias(iso, n)), vale = v => $(v) ? $(v).value.trim() : '';
const tratos = () => STATE.treatments || [], ativos = () => STATE.animals.filter(a => a.status === 'Ativo');
const fim = t => mais(t.date, Math.max(1, num(t.days) || 1) - 1);
// A partir de que dia pode: 0 dia de carência libera na hora
const livre = (t, k) => num(t[k]) > 0 ? mais(fim(t), num(t[k])) : '';
// Carência que ainda está valendo para um animal: { carne:'aaaa-mm-dd'|'', leite:... }
Lida.carencias = () => { const h = hojeISO(), m = new Map(); tratos().forEach(t => { const c = livre(t, 'meat'), l = livre(t, 'milk'); if (!(c > h) && !(l > h)) return; (t.animalIds || []).forEach(id => { const x = m.get(id) || { carne: '', leite: '', remedio: '' }; if (c > h && c > x.carne) { x.carne = c; x.remedio = t.medicine; } if (l > h && l > x.leite) x.leite = l; m.set(id, x); }); }); return m; };
Lida.carencia = id => Lida.carencias().get(id) || { carne: '', leite: '', remedio: '' };
const nomes = ids => { const l = (ids || []).map(i => STATE.animals.find(a => a.id === i)).filter(Boolean); return l.slice(0, 4).map(a => `${a.name ? escHtml(a.name) + ' ' : ''}nº ${escHtml(numAnimal(a))}`).join(', ') + (l.length > 4 ? ` e mais ${l.length - 4}` : ''); };

// ── Aba na tela Saúde ─────────────────────────────────────────────────────────
let aba = 'vac';
window.abaSaude = a => { aba = a; renderHealth(); };
Lida.abasDaSaude = () => { const n = [...Lida.carencias()].length; return `<div class="filter-pills mb-16">${[['vac', 'Vacinas'], ['trat', 'Tratamentos']].map(([k, t]) => `<button class="pill${aba === k ? ' active' : ''}" onclick="abaSaude('${k}')">${t}${k === 'trat' && n ? ` (${n} em carência)` : ''}</button>`).join('')}<button class="pill" style="margin-left:auto" onclick="showDefesa()">${ic('shield', 13)} Avisar a Defesa</button></div>`; };
Lida.naAbaTratamentos = () => aba === 'trat';
Lida.telaTratamentos = () => {
  const h = hojeISO(), l = tratos().slice().sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
  $('topbar-actions').innerHTML = `<button class="btn btn-primary" onclick="showTreatmentForm()">${ic('drop', 16)} Registrar tratamento</button>`;
  const cartao = t => { const c = livre(t, 'meat'), m = livre(t, 'milk'), usando = fim(t) >= h && num(t.days) > 1, preso = c > h || m > h; return `<div class="card card-sm mb-8" style="background:var(--bg)${preso ? ';border-color:color-mix(in srgb,var(--warn) 45%,transparent)' : ''}">
      <div class="flex justify-between items-start gap-8"><div style="min-width:0"><div style="font-weight:600;font-size:14px">${escHtml(t.medicine)}${t.disease ? ` <span class="text-muted" style="font-weight:400">para ${escHtml(t.disease)}</span>` : ''}</div><div class="text-sm mt-4">${nomes(t.animalIds) || escHtml(t.quem || '')}</div>
        <div class="text-xs text-muted mt-4">${fmtDate(t.date)}${num(t.days) > 1 ? ` a ${fmtDate(fim(t))}` : ''}${t.dose ? ' · ' + escHtml(t.dose) : ''}${t.by ? ' · ' + escHtml(t.by) : ''}</div></div>
        ${usando ? `<span class="chip" style="background:var(--info-dim);color:var(--info);white-space:nowrap">tratando até ${fmtDate(fim(t)).slice(0, 5)}</span>` : ''}</div>
      ${c || m ? `<div class="flex gap-6 mt-8" style="flex-wrap:wrap">${c ? `<span class="chip" style="background:var(--${c > h ? 'danger' : 'accent'}-dim);color:var(--${c > h ? 'danger' : 'accent'})">${c > h ? `Abate só a partir de ${fmtDate(c)}` : 'Carne liberada'}</span>` : ''}${m ? `<span class="chip" style="background:var(--${m > h ? 'danger' : 'accent'}-dim);color:var(--${m > h ? 'danger' : 'accent'})">${m > h ? `Leite só a partir de ${fmtDate(m)}` : 'Leite liberado'}</span>` : ''}</div>` : ''}
      ${t.notes ? `<div class="text-xs text-muted mt-6">${escHtml(t.notes)}</div>` : ''}
      <div class="flex gap-8 mt-8" style="flex-wrap:wrap"><button class="btn-ghost btn-sm" onclick="showTreatmentForm(${jsAttr(t.id)})">${ic('edit', 16)} Editar</button><button class="btn-ghost btn-sm" onclick="repeatTreatment(${jsAttr(t.id)})">${ic('refresh', 16)} Repetir</button><button class="btn-ghost btn-sm" onclick="delTreatment(${jsAttr(t.id)})">${ic('trash', 16)} Remover</button></div></div>`; };
  const presos = l.filter(t => livre(t, 'meat') > h || livre(t, 'milk') > h || (num(t.days) > 1 && fim(t) >= h)), outros = l.filter(t => !presos.includes(t));
  $('content').innerHTML = Lida.abasDaSaude() + (!l.length ? Lida.vazio('drop', 'Nenhum tratamento registrado', 'Bicheira, mastite, verme, tristeza: anote o remédio e a carência que está na bula. O programa avisa se alguém tentar vender o animal ou tirar o leite antes da hora.', `<button class="btn btn-primary" onclick="showTreatmentForm()">${ic('plus', 16)} Registrar o primeiro</button>`)
    : `<div class="grid-2 gap-20"><div class="card"><div class="section-title mb-12">${ic('warning', 16)} Em tratamento ou em carência</div>${presos.map(cartao).join('') || '<div class="text-muted text-sm">Nenhum animal agora.</div>'}</div>
      <div class="card"><div class="section-title mb-12">${ic('check', 16)} Já liberados</div>${outros.slice(0, 60).map(cartao).join('') || '<div class="text-muted text-sm">Nenhum ainda.</div>'}${outros.length > 60 ? `<div class="text-xs text-muted">Mostrando os 60 mais novos de ${outros.length}. Todos saem em Relatórios.</div>` : ''}</div></div>`);
};
const DOENCAS = ['Bicheira', 'Carrapato', 'Verme', 'Mastite', 'Tristeza', 'Pneumonia', 'Diarreia', 'Casco', 'Umbigo', 'Ferida', 'Olho', 'Retenção de placenta', 'Aborto', 'Boca com ferida', 'Anda torto ou não levanta'];
window.showTreatmentForm = function (editId, base) {
  const ex = tratos().find(t => t.id === editId), b = ex || base || {}, un = f => [...new Set(f.filter(Boolean))].sort((x, y) => x.localeCompare(y, 'pt-BR'));
  if (!ativos().length && !ex) { toast('Cadastre um animal primeiro.', 'warn'); return; }
  const remedios = un([...tratos().map(t => t.medicine), ...(STATE.stock || []).filter(x => x.kind === 'Remédio').map(x => x.name)]), temEst = planAllows('stock') && (STATE.stock || []).some(x => x.kind === 'Remédio');
  openModal(`${ic('drop', 18)} ${ex ? 'Editar' : 'Registrar'} tratamento`, `
    <div class="grid-2 gap-12 mb-12"><div class="form-group"><div class="label">Remédio *</div><input id="tr-m" list="tr-ml" placeholder="Nome que está no frasco" maxlength="60" onchange="carenciaDoRemedio()"><datalist id="tr-ml">${remedios.map(n => `<option value="${escAttr(n)}">`).join('')}</datalist></div>
      <div class="form-group"><div class="label">Para quê</div><input id="tr-x" oninput="olharSinal(this,'tr-def')" onchange="olharSinal(this,'tr-def')" list="tr-xl" placeholder="Ex: bicheira" maxlength="60"><datalist id="tr-xl">${un([...DOENCAS, ...tratos().map(t => t.disease)]).map(n => `<option value="${escAttr(n)}">`).join('')}</datalist></div></div>
    ${Lida.faixaDaDefesa('tr-def')}
    <div class="grid-3 gap-12 mb-12"><div class="form-group"><div class="label">Primeiro dia</div><input type="date" id="tr-d" value="${hojeISO()}" onchange="contaDaCarencia()"></div>
      <div class="form-group"><div class="label">Quantos dias de remédio</div><input type="number" id="tr-n" value="1" oninput="contaDaCarencia()"></div><div class="form-group"><div class="label">Dose</div><input id="tr-o" placeholder="Ex: 10 ml" maxlength="40"></div></div>
    <div class="grid-2 gap-12 mb-6"><div class="form-group"><div class="label">Carência da carne (dias)</div><input type="number" id="tr-c" placeholder="Está na bula" oninput="this.dataset.mao=1;contaDaCarencia()"></div><div class="form-group"><div class="label">Carência do leite (dias)</div><input type="number" id="tr-l" placeholder="Está na bula" oninput="this.dataset.mao=1;contaDaCarencia()"></div></div>
    <div id="tr-r" class="text-xs mb-12" style="color:var(--info);min-height:16px"></div>
    <div class="label mb-6">Em quem? *</div>${Lida.listaDeAnimais('ta', b.animalIds || [])}
    <div class="grid-2 gap-12 mt-12"><div class="form-group"><div class="label">Quem aplicou</div><input id="tr-b" list="tr-bl" placeholder="Opcional" maxlength="60"><datalist id="tr-bl">${un([...(STATE.workers || []).map(w => w.name), ...tratos().map(t => t.by)]).map(n => `<option value="${escAttr(n)}">`).join('')}</datalist></div><div class="form-group"><div class="label">Observação</div><input id="tr-t" placeholder="Opcional" maxlength="200"></div></div>
    ${temEst ? `<div class="grid-2 gap-12 mt-12"><div class="form-group"><div class="label">Baixar do estoque</div><select id="tr-s">${Lida.opcoesEstoque(['Remédio'], b.stockId || '')}</select></div><div class="form-group"><div class="label">Quanto gastou ao todo</div><input type="number" id="tr-q" placeholder="Ex: 20"></div></div>` : ''}
    <div class="alert-bar mt-12" style="background:var(--warn-dim);border:1px solid color-mix(in srgb,var(--warn) 30%,transparent)"><span>${ic('warning', 16)}</span><div class="text-xs">Remédio, dose e carência são com o veterinário e com a bula. O programa só faz a conta dos dias.</div></div>`, async close => {
    const medicine = vale('tr-m'), ids = Lida.marcados('ta').concat(ex ? (ex.animalIds || []).filter(i => !STATE.animals.some(a => a.id === i && a.status === 'Ativo')) : []); if (!medicine) { toast('Escreva o nome do remédio.', 'error'); $('tr-m').focus(); return; } if (!ids.length) { toast('Marque pelo menos um animal.', 'error'); return; }
    if (vale('tr-c') === '' && !await perguntar('Sem a carência da carne, o programa não avisa na hora de vender. Salvar assim mesmo?')) return;
    const stockId = vale('tr-s'), qty = num(vale('tr-q')); if (stockId && !(qty > 0)) { toast('Diga quanto gastou do estoque.', 'error'); $('tr-q').focus(); return; }
    const t = guardarEm('treatments', ex, { medicine, disease: vale('tr-x'), date: vale('tr-d'), days: Math.max(1, Math.round(num(vale('tr-n')) || 1)), dose: vale('tr-o'), meat: Math.round(num(vale('tr-c'))), milk: Math.round(num(vale('tr-l'))), animalIds: ids, quem: ids.length === ativos().length && ids.length > 1 ? 'Rebanho completo' : '', by: vale('tr-b'), notes: vale('tr-t'), stockId: $('tr-s') ? stockId : ex ? ex.stockId || '' : '', qty: $('tr-s') ? qty : ex ? ex.qty || 0 : 0 });
    if ($('tr-s')) { Lida.desfazerBaixa('tratamento', t.id); if (stockId) Lida.baixar('tratamento', t.id, stockId, qty, t.date, t.disease || ''); }
    await saveState(); toast(ex ? 'Tratamento corrigido!' : 'Tratamento registrado!'); close(); if (currentPage === 'health') { aba = 'trat'; renderHealth(); }
  });
  if (b.medicine) preencher({ 'tr-m': b.medicine, 'tr-x': b.disease, 'tr-d': b.date || hojeISO(), 'tr-n': b.days || 1, 'tr-o': b.dose, 'tr-c': b.meat === undefined ? '' : b.meat, 'tr-l': b.milk === undefined ? '' : b.milk, 'tr-b': b.by, 'tr-t': b.notes, 'tr-q': b.qty || '' });
  contaDaCarencia();
};
// Mesmo remédio de antes? Traz a carência que a própria pessoa já digitou
window.carenciaDoRemedio = function () { const n = semAcento(vale('tr-m')), u = tratos().filter(t => semAcento(t.medicine) === n).sort((a, b) => b.date.localeCompare(a.date))[0]; if (u) [['tr-c', 'meat'], ['tr-l', 'milk']].forEach(([i, k]) => { const e = $(i); if (e && !e.dataset.mao && e.value === '') e.value = u[k] ?? ''; });
  const s = $('tr-s'), it = s && (STATE.stock || []).find(x => semAcento(x.name) === n); if (it) s.value = it.id; contaDaCarencia(); };
window.contaDaCarencia = function () { const r = $('tr-r'), d = vale('tr-d'); if (!r || !d) return; const t = { date: d, days: num(vale('tr-n')) || 1, meat: num(vale('tr-c')), milk: num(vale('tr-l')) }, c = livre(t, 'meat'), l = livre(t, 'milk'); r.textContent = [c ? `Abate a partir de ${fmtDate(c)}` : '', l ? `${c ? 'l' : 'L'}eite a partir de ${fmtDate(l)}` : ''].filter(Boolean).join(', '); };
window.repeatTreatment = function (id) { const t = tratos().find(x => x.id === id); if (!t) return; const viva = new Set(ativos().map(a => a.id)); showTreatmentForm('', { ...t, id: undefined, date: hojeISO(), animalIds: t.animalIds.filter(i => viva.has(i)) }); };
window.treatAnimal = id => showTreatmentForm('', { animalIds: [id] });
window.delTreatment = function (id) { const t = tratos().find(x => x.id === id); if (!t) return; const p = livre(t, 'meat') > hojeISO() || livre(t, 'milk') > hojeISO();
  confirmDialog(`Apagar o tratamento com <strong>${escHtml(t.medicine)}</strong> de ${fmtDate(t.date)}?${p ? '<br><span style="font-size:12px;color:var(--danger)">Ele ainda está em carência: o programa vai parar de avisar.</span>' : ''}${t.stockId ? '<br><span style="font-size:12px;color:var(--muted)">O remédio volta para o estoque.</span>' : ''}`, async () => { STATE.treatments = tratos().filter(x => x !== t); Lida.desfazerBaixa('tratamento', id); await saveState(); toast('Tratamento apagado.', 'warn'); renderHealth(); }); };
Lida.tratamentosNaFicha = id => { const l = tratos().filter(t => (t.animalIds || []).includes(id)).sort((a, b) => b.date.localeCompare(a.date)), c = Lida.carencia(id); return `
    ${c.carne || c.leite ? `<div class="alert-bar mb-12" style="background:var(--danger-dim);border:1px solid color-mix(in srgb,var(--danger) 30%,transparent)"><span class="alert-icon">${ic('warning', 16)}</span><div class="text-sm">Em carência.${c.carne ? ` Abate só a partir de <b>${fmtDate(c.carne)}</b>.` : ''}${c.leite ? ` Leite só a partir de <b>${fmtDate(c.leite)}</b>.` : ''}</div></div>` : ''}
    <button class="btn btn-primary w-full mb-12" onclick="treatAnimal(${jsAttr(id)})">${ic('drop', 16)} Registrar tratamento</button>
    ${l.map(t => `<div class="card card-sm mb-8" style="background:var(--bg)"><div style="font-weight:600;font-size:13px">${escHtml(t.medicine)}${t.disease ? ` para ${escHtml(t.disease)}` : ''}</div><div class="text-xs text-muted">${fmtDate(t.date)}${num(t.days) > 1 ? ` a ${fmtDate(fim(t))}` : ''}${t.dose ? ' · ' + escHtml(t.dose) : ''}${t.by ? ' · ' + escHtml(t.by) : ''}</div></div>`).join('') || '<div class="text-muted text-sm">Nenhum tratamento deste animal.</div>'}`; };
Lida.avisosDeCarencia = () => { const r = [], h = hojeISO(), m = [...Lida.carencias()].filter(([id]) => STATE.animals.some(a => a.id === id && a.status === 'Ativo')); if (m.length) { const prox = m.map(([, x]) => [x.carne, x.leite].filter(Boolean).sort().pop()).sort()[0]; r.push(['warn', 'drop', m.length === 1 ? '1 animal em carência' : `${m.length} animais em carência`, `Não pode ir para o abate ou para o leite. O primeiro libera em ${fmtDate(prox)}`, "abaSaude('trat');navigate('health')"]); }
  tratos().filter(t => num(t.days) > 1 && t.date <= h && fim(t) >= h).forEach(t => r.push(['info', 'drop', `Remédio hoje: ${escHtml(t.medicine)}`, `${nomes(t.animalIds)}, dia ${diasEntre(t.date, h) + 1} de ${num(t.days)}`, "abaSaude('trat');navigate('health')"])); return r; };
Lida.tratamentosNaAgenda = () => tratos().flatMap(t => { const c = livre(t, 'meat'), l = livre(t, 'milk'), q = (t.animalIds || []).length, n = q === 1 ? (STATE.animals.find(a => a.id === t.animalIds[0])?.name || 'nº ' + numAnimal(STATE.animals.find(a => a.id === t.animalIds[0]) || {})) : `${q} animais`; return [c && { date: c, type: 'carencia', emoji: '' + ic('drop', 14), title: `Carne liberada: ${n}`, desc: t.medicine, color: '#4a9e6e' }, l && { date: l, type: 'carencia', emoji: '' + ic('drop', 14), title: `Leite liberado: ${n}`, desc: t.medicine, color: '#3d8fe0' }].filter(Boolean); });

// ══════════════════════════════════════════════════════════════════════════════
// ── BRINCO OFICIAL ────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const dig = v => String(v == null ? '' : v).replace(/\D/g, '');
Lida.brincoOficial = v => { const d = dig(v); return d.length === 15 && d.startsWith('076') ? d : ''; };
const bonito = v => { const d = dig(v); return d.length === 15 ? `${d.slice(0, 3)} ${d.slice(3, 7)} ${d.slice(7, 11)} ${d.slice(11)}` : d; };
Lida.brincoBonito = bonito;
// Erro no número digitado, ou nada quando está certo. (Brinco eletrônico de outra marca também tem 15 números.)
Lida.erroNoBrinco = (v, meuId) => { const d = dig(v); if (!d) return ''; if (d.length !== 15) return `O brinco eletrônico tem 15 números. Aí tem ${d.length}.`; const o = STATE.animals.find(a => a.id !== meuId && dig(a.eid) === d); return o ? `Esse número já está no nº ${numAnimal(o)}${o.name ? ' (' + o.name + ')' : ''}.` : ''; };
let filtro = 'todos', busca = '';
const FILTROS = { todos: ['Todos', () => true], femeas: ['Bezerras de 3 a 8 meses', a => a.sex === 'F' && (m => m !== null && m >= 3 && m <= 8)(calcAgeMonths(a.birthDate))], tem: ['Já têm', null] };
window.renderOfficialTag = function (soLista) {
  const l = ordenarPorNumero(ativos()), com = l.filter(a => Lida.brincoOficial(a.eid)), sem = l.filter(a => !Lida.brincoOficial(a.eid)), p = l.length ? com.length / l.length * 100 : 0, q = semAcento(busca), casa = a => !q || semAcento(a.name).includes(q) || semAcento(numAnimal(a)).includes(q) || dig(a.eid).includes(dig(busca) || '-');
  if (!soLista) $('topbar-actions').innerHTML = `<div class="search-wrap" style="width:200px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><input id="bo-search" placeholder="Nome ou número..." value="${escAttr(busca)}" oninput="buscarBrinco(this.value)"></div><button class="btn btn-secondary" onclick="generateReport('officialtag')">${ic('print', 16)} Imprimir a lista</button>`;
  if (!l.length) { $('content').innerHTML = Lida.vazio('tag', 'Nenhum bovino cadastrado', 'Cadastre o rebanho para controlar quem já tem o brinco oficial.'); return; }
  const v = (filtro === 'tem' ? com : sem.filter(FILTROS[filtro][1])).filter(casa);
  $('content').innerHTML = `
    <div class="card mb-16"><div class="flex justify-between items-center gap-12" style="flex-wrap:wrap"><div><div class="est-saldo" style="margin:0">${nf(com.length)} de ${nf(l.length)}</div><div class="text-sm text-muted">${com.length === 1 ? 'animal com brinco oficial' : 'animais com brinco oficial'}</div></div><div class="text-sm" style="max-width:520px;line-height:1.55">A partir de <b>01/01/2033</b>, nenhum bovino sai da fazenda sem o brinco oficial. De 2027 a 2029, a regra começa pelas <b>fêmeas vacinadas contra brucelose</b> e por quem segue protocolo de mercado.</div></div><div class="progress-bar mt-12"><div class="progress-fill" style="width:${p}%;background:var(--accent)"></div></div></div>
    <div class="filter-pills mb-12">${Object.entries(FILTROS).map(([k, [n, f]]) => `<button class="pill${filtro === k ? ' active' : ''}" onclick="filtrarBrinco('${k}')">${k === 'todos' ? 'Sem brinco oficial' : n} (${k === 'tem' ? com.length : sem.filter(f).length})</button>`).join('')}</div>
    <div class="card" style="padding:0;overflow-x:auto"><table><thead><tr><th>Animal</th><th>Categoria</th><th style="width:310px">Brinco oficial (15 números, começa em 076)</th></tr></thead><tbody>${v.length ? '' : `<tr><td colspan="3" style="text-align:center;padding:32px;color:var(--muted)">${filtro === 'tem' ? 'Nenhum ainda.' : busca ? 'Nenhum animal encontrado.' : 'Todos já têm!'}</td></tr>`}${parteDaLista('brinco', v, [filtro, q]).map(a => `<tr><td><div class="flex items-center gap-10">${brinco(numAnimal(a), a.sex)}<div style="font-weight:600;font-size:13px">${escHtml(a.name || 'Sem nome')}</div></div></td><td>${catBadge(a)}</td>
      <td><input class="bo-n" data-id="${escAttr(a.id)}" value="${escAttr(bonito(a.eid))}" placeholder="076 0000 0000 0000" inputmode="numeric" maxlength="22" onkeydown="if(event.key==='Enter'){event.preventDefault();saveOfficialTag(this,1)}" onchange="saveOfficialTag(this)" style="font-variant-numeric:tabular-nums"></td></tr>`).join('')}${linhaMostrarMais('brinco', v.length)}</tbody></table></div>
    <div class="text-xs text-muted mt-10" style="line-height:1.6">Digite o número e aperte Enter: o programa salva e pula para o próximo. Regra da Portaria 1.331, de 2025, do Ministério da Agricultura. O prazo de cada estado e de cada caso, confirme na Defesa Agropecuária.</div>`;
};
window.filtrarBrinco = k => { filtro = k; renderOfficialTag(); };
window.buscarBrinco = v => { busca = v; renderOfficialTag(true); };
window.saveOfficialTag = async function (e, pula) {
  const a = STATE.animals.find(x => x.id === e.dataset.id); if (!a || e._salvando) return; const d = dig(e.value), er = Lida.erroNoBrinco(d, a.id) || (d && !d.startsWith('076') ? 'O brinco oficial começa em 076, o código do Brasil.' : '');
  if (er) { marcarCampo(e, er); toast(er, 'error'); return; }
  if (d !== dig(a.eid)) { e._salvando = true; try { a.eid = d; await saveState(); } finally { e._salvando = false; } e.value = bonito(d); toast(d ? `Brinco do nº ${numAnimal(a)} salvo.` : `Brinco do nº ${numAnimal(a)} apagado.`, d ? 'success' : 'warn'); }
  if (pula) { const t = [...document.querySelectorAll('.bo-n')], p = t[t.indexOf(e) + 1]; if (p) { p.focus(); p.select(); } }
};

// ══════════════════════════════════════════════════════════════════════════════
// ── MENU SOB MEDIDA ───────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const FIXAS = ['dashboard', 'field', 'animals', 'settings'];   // estas ficam sempre
Lida.escondidas = () => new Set((((STATE.settings || {}).menuOff) || []).filter(p => !FIXAS.includes(p)));
window.showMenuScreens = function () {
  const off = Lida.escondidas(), t = Lida.telasDoMenu(); let sec = '';
  openModal(`${ic('settings', 18)} Telas do menu`, `<div class="text-sm mb-12">Desmarque o que você não usa. A tela some do menu, mas nada é apagado: é só marcar de novo.</div>
    <div style="max-height:56vh;overflow:auto">${t.map(i => i.sec ? (sec = i.sec, `<div class="label mt-12 mb-6">${escHtml(i.sec)}</div>`) : `<label class="checkbox-row" style="padding:6px 0"><input type="checkbox" class="mn-c" value="${i.page}" ${off.has(i.page) ? '' : 'checked'} ${FIXAS.includes(i.page) ? 'disabled' : ''}> ${ic(i.icon, 16)} ${escHtml(i.label)}${planAllows(i.page) ? '' : ' <span class="text-xs text-muted">(não está no seu plano)</span>'}</label>`).join('')}</div>`, async close => {
    if (!STATE.settings) STATE.settings = {}; STATE.settings.menuOff = [...document.querySelectorAll('.mn-c')].filter(c => !c.checked).map(c => c.value); await saveState(); buildSidebar(); updateNavBadges(); toast('Menu do seu jeito!'); close(); renderPage();
  });
};
Object.assign(REGRAS, { 'tr-d': { d: 1, obr: 1, pas: 1, nome: 'A data' }, 'tr-n': { n: 1, obr: 1, min: 1, max: 365, nome: 'O número de dias', un: ' dias' }, 'tr-c': { n: 1, min: 0, max: 730, nome: 'A carência da carne', un: ' dias' }, 'tr-l': { n: 1, min: 0, max: 730, nome: 'A carência do leite', un: ' dias' }, 'tr-q': { n: 1, min: 0, max: 10000000, nome: 'A quantidade' } });

// ── Tudo o que a lida tem para avisar no Painel ───────────────────────────────
Lida.avisos = () => { const r = []; [Lida.avisosDoResumo, Lida.avisosDasTarefas, Lida.avisosDaRepro, Lida.avisosDoJeito, Lida.avisosDeCarencia, Lida.avisosDoEstoque, Lida.avisosDoLeite, Lida.avisosDeTerceiros, Lida.avisosDeVenda, Lida.avisosDaVenda].forEach(f => { try { r.push(...f()); } catch (e) { console.error('Aviso do Painel:', e); } }); return r; };
Lida.avisosHTML = () => { const l = Lida.avisos(), o = { danger: 0, warn: 1, info: 2 }; return l.sort((a, b) => o[a[0]] - o[b[0]]).map(a => Lida.aviso(...a)).join(''); };
})();

'use strict';
// ══════════════════════════════════════════════════════════════════════════════
// ── TAREFAS E ESCALA DE FOLGAS (6.7) ──────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
//   STATE.tasks   = { id, title, date, rep:null|{n,u:'d'|'m'}, dia, workerId, where, notes }   date = o próximo dia de fazer
//   STATE.taskLog = { id, taskId, title, due, done, workerId, who, volta }                    volta = a tarefa como era, para desfazer
//   STATE.daysOff = { id, workerId, date, t:'F'|'V' }                                         F = folga, V = férias
(() => {
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const vale = v => $(v) ? $(v).value.trim() : '';
const mais = (iso, n) => isoLocal(addDias(iso, n));
const turma = () => STATE.workers || [], quem = id => turma().find(w => w.id === id);
const tarefas = () => STATE.tasks || [];

// ── Repetição ─────────────────────────────────────────────────────────────────
const REPETE = [['', 'Não repete'], ['1d', 'Todo dia'], ['2d', 'Dia sim, dia não'], ['7d', 'Toda semana'], ['15d', 'A cada 15 dias'], ['1m', 'Todo mês'], ['3m', 'A cada 3 meses'], ['6m', 'A cada 6 meses'], ['12m', 'Todo ano'], ['x', 'Outro intervalo']];
const chave = r => !r ? '' : REPETE.some(([k]) => k === r.n + r.u) ? r.n + r.u : 'x';
const textoRep = r => !r ? '' : (REPETE.find(([k]) => k === r.n + r.u) || [0, `A cada ${r.n} dias`])[1];
// Um mês para a frente mantém o dia: 31 de janeiro, 28 de fevereiro, 31 de março.
function pula(iso, r, dia) {
  if (r.u === 'd') return mais(iso, r.n);
  const d = dataLocal(iso), a = d.getFullYear(), m = d.getMonth() + r.n, fim = new Date(a, m + 1, 0).getDate();
  return isoLocal(new Date(a, m, Math.min(dia || d.getDate(), fim), 12));
}
function proxima(t, feitoEm) { let d = pula(t.date, t.rep, t.dia), i = 0; while (d <= feitoEm && i++ < 5000) d = pula(d, t.rep, t.dia); return d; }
const deFolga = (id, iso) => (STATE.daysOff || []).find(f => f.workerId === id && f.date === iso);
Lida.deFolga = deFolga;
Lida.tarefasDeHoje = () => { const h = hojeISO(), l = tarefas(); return { atrasadas: l.filter(t => t.date < h), hoje: l.filter(t => t.date === h) }; };

// ── Tela ──────────────────────────────────────────────────────────────────────
let filtro = 'Todos';
window.renderTasks = function () {
  const campo = noCampo(), h = hojeISO(), l = tarefas().filter(t => filtro === 'Todos' || (t.workerId || '') === filtro).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title, 'pt-BR'));
  if (filtro !== 'Todos' && filtro && !quem(filtro)) { filtro = 'Todos'; return renderTasks(); }
  $('topbar-actions').innerHTML = `${campo ? '' : `<button class="btn btn-secondary" onclick="imprimirTarefas()">${ic('print', 16)} Lista de hoje</button>`}
    <button class="btn btn-primary" onclick="showTaskForm()">${ic('plus', 16)} Nova tarefa</button>`;
  if (!tarefas().length && !(STATE.taskLog || []).length) { $('content').innerHTML = comecar(); return; }
  const atras = l.filter(t => t.date < h), hoje = l.filter(t => t.date === h), sem = l.filter(t => t.date > h && t.date <= mais(h, 7)), depois = l.filter(t => t.date > mais(h, 7));
  const feitas = (STATE.taskLog || []).filter(f => f.done >= mais(h, -6) && (filtro === 'Todos' || (f.workerId || '') === filtro)).sort((a, b) => b.done.localeCompare(a.done) || String(b.id).localeCompare(String(a.id)));
  const donos = [...new Set(tarefas().map(t => t.workerId || ''))];
  $('content').innerHTML = `
    ${donos.length > 1 ? `<div class="filter-pills mb-16">${['Todos', ...donos.filter(quem), ...(donos.includes('') ? [''] : [])].map(d => `<button class="pill${filtro === d ? ' active' : ''}" onclick="filtrarTarefas(${jsAttr(d)})">${d === 'Todos' ? 'Todas' : d ? escHtml(quem(d).name) : 'Sem dono'}</button>`).join('')}</div>` : ''}
    ${bloco('Atrasadas', atras, 'danger')}
    ${bloco('Hoje', hoje, 'accent', !atras.length ? 'Nada para hoje. Dia livre!' : '')}
    ${bloco('Nos próximos 7 dias', sem)}
    ${bloco('Mais para a frente', depois)}
    ${feitas.length ? `<div class="section-title mb-10 mt-20">${ic('check', 16)} Feitas nos últimos 7 dias (${feitas.length})</div>${feitas.slice(0, 60).map(f => `<div class="tf feita"><button class="tf-x marcada" title="Desmarcar" aria-label="Desmarcar" onclick="undoTask(${jsAttr(f.id)})">${ic('check', 18)}</button>
      <div class="tf-t"><div class="tf-n">${escHtml(f.title)}</div><div class="text-xs text-muted">${f.done === h ? 'Hoje' : fmtDate(f.done)}${f.who ? ', ' + escHtml(f.who) : ''}</div></div></div>`).join('')}` : ''}`;
};
const bloco = (titulo, l, cor = 'text', vazio = '') => !l.length && !vazio ? '' : `<div class="section-title mb-10${titulo === 'Atrasadas' ? '' : ' mt-20'}" style="color:var(--${cor})">${titulo}${l.length ? ` (${l.length})` : ''}</div>${l.length ? l.map(linha).join('') : `<div class="card card-sm text-sm text-muted">${vazio}</div>`}`;
function linha(t) {
  const h = hojeISO(), w = quem(t.workerId), d = diasAte(t.date), folga = w && t.date <= h && deFolga(w.id, h);
  const quando = d < 0 ? `Era para ${fmtDate(t.date)} (${emDias(d)})` : d === 0 ? '' : d === 1 ? 'Amanhã' : d <= 7 ? `${SEMANA[dataLocal(t.date).getDay()][0].toUpperCase()}${SEMANA[dataLocal(t.date).getDay()].slice(1)}, ${fmtDate(t.date).slice(0, 5)}` : fmtDate(t.date);
  const p = [quando, t.rep ? textoRep(t.rep) : '', t.where ? escHtml(t.where) : ''].filter(Boolean);
  return `<div class="tf${d < 0 ? ' atrasada' : ''}"><button class="tf-x" title="Marcar como feita" aria-label="Marcar como feita: ${escAttr(t.title)}" onclick="doTask(${jsAttr(t.id)})">${ic('check', 18)}</button>
    <div class="tf-t"><div class="tf-n">${escHtml(t.title)}</div>${p.length ? `<div class="text-xs text-muted">${p.join(' · ')}</div>` : ''}${t.notes ? `<div class="text-xs text-muted mt-4">${escHtml(t.notes)}</div>` : ''}</div>
    ${w ? `<span class="chip" style="background:var(--${folga ? 'warn' : 'accent'}-dim);color:var(--${folga ? 'warn' : 'accent'})">${escHtml(w.name.split(' ')[0])}${folga ? folga.t === 'V' ? ', de férias' : ', de folga hoje' : ''}</span>` : ''}
    ${noCampo() ? '' : `<div class="flex gap-4">${btEditar(`showTaskForm(${jsAttr(t.id)})`)}<button class="btn-icon" title="Excluir" onclick="delTask(${jsAttr(t.id)})">${ic('trash', 16)}</button></div>`}</div>`;
}
window.filtrarTarefas = d => { filtro = d; renderTasks(); };

// Primeira vez: sugestões da lida que a pessoa liga com um toque
const SUGESTOES = [['Ver a água de todos os pastos', '1d'], ['Contar o gado', '1d'], ['Completar o sal nos cochos', '7d'], ['Olhar as cercas', '15d'], ['Lavar os bebedouros', '1m'], ['Fazer o backup no pendrive', '1m']];
const comecar = () => `<div class="card" style="max-width:640px;margin:0 auto"><div class="section-title mb-6">${ic('check', 18)} O que não pode esquecer na fazenda?</div>
  <div class="text-sm text-muted mb-16">Marque o que serve para você. Depois dá para mudar o dia, colocar o nome de quem faz e criar outras.</div>
  ${SUGESTOES.map(([n, r], i) => `<label class="checkbox-row mb-8" style="padding:10px 12px;border:1px solid var(--border);border-radius:9px"><input type="checkbox" class="tf-sug" value="${i}" checked> <span style="flex:1">${n}</span><span class="text-xs text-muted">${REPETE.find(([k]) => k === r)[1]}</span></label>`).join('')}
  <div class="flex gap-8 mt-12" style="flex-wrap:wrap"><button class="btn btn-primary" onclick="addSuggestedTasks()">Criar as marcadas</button><button class="btn btn-secondary" onclick="showTaskForm()">Escrever a minha</button></div></div>`;
window.addSuggestedTasks = async function () {
  const l = [...document.querySelectorAll('.tf-sug:checked')].map(c => SUGESTOES[+c.value]); if (!l.length) { toast('Marque pelo menos uma.', 'warn'); return; }
  l.forEach(([title, r]) => { const rep = { n: parseInt(r, 10), u: r.slice(-1) }; guardarEm('tasks', null, { title, date: hojeISO(), rep, dia: dataLocal(hojeISO()).getDate(), workerId: '', where: '', notes: '' }); });
  await saveState(); toast(l.length === 1 ? 'Tarefa criada!' : `${l.length} tarefas criadas!`); renderPage();
};

window.showTaskForm = function (editId) {
  const ex = tarefas().find(t => t.id === editId), w = turma();
  openModal(`${ic('check', 18)} ${ex ? 'Editar' : 'Nova'} tarefa`, `
    <div class="form-group mb-12"><div class="label">O que fazer? *</div><input id="tk-t" placeholder="Ex: consertar a cerca do Pasto Principal" maxlength="120"></div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Quando</div><input type="date" id="tk-d" value="${hojeISO()}"></div>
      <div class="form-group"><div class="label">Repete?</div><select id="tk-r" onchange="document.getElementById('tk-xw').style.display=this.value==='x'?'':'none'">${REPETE.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></div>
    </div>
    <div class="form-group mb-12" id="tk-xw" style="display:none"><div class="label">Repetir a cada quantos dias?</div><input type="number" id="tk-x" placeholder="Ex: 10"></div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Quem faz</div><select id="tk-w"><option value="">Qualquer um</option>${w.map(x => `<option value="${escAttr(x.id)}">${escHtml(x.name)}</option>`).join('')}</select></div>
      <div class="form-group"><div class="label">Onde</div><input id="tk-o" placeholder="Opcional" list="tk-ol" maxlength="60"><datalist id="tk-ol">${STATE.pastures.map(p => `<option value="${escAttr(p.name)}">`).join('')}</datalist></div>
    </div>
    <div class="form-group"><div class="label">Observação</div><input id="tk-n" placeholder="Opcional" maxlength="200"></div>`, async close => {
    const title = vale('tk-t'), date = vale('tk-d'), k = vale('tk-r'), workerId = vale('tk-w'); if (!title) { toast('Escreva o que é para fazer.', 'error'); $('tk-t').focus(); return; }
    const x = parseInt(vale('tk-x'), 10); if (k === 'x' && !(x > 0)) { toast('Diga de quantos em quantos dias.', 'error'); $('tk-x').focus(); return; }
    const rep = !k ? null : k === 'x' ? { n: x, u: 'd' } : { n: parseInt(k, 10), u: k.slice(-1) }, f = workerId && deFolga(workerId, date);
    if (f && !await perguntar(`<b>${escHtml(quem(workerId).name)}</b> está de ${f.t === 'V' ? 'férias' : 'folga'} em ${fmtDate(date)}. Deixar a tarefa com ele assim mesmo?`)) return;
    guardarEm('tasks', ex, { title, date, rep, dia: dataLocal(date).getDate(), workerId, where: vale('tk-o'), notes: vale('tk-n') });
    await saveState(); toast(ex ? 'Tarefa atualizada!' : 'Tarefa criada!'); close(); renderPage();
  });
  if (ex) { preencher({ 'tk-t': ex.title, 'tk-d': ex.date, 'tk-r': chave(ex.rep), 'tk-x': ex.rep ? ex.rep.n : '', 'tk-w': ex.workerId, 'tk-o': ex.where, 'tk-n': ex.notes }); $('tk-xw').style.display = chave(ex.rep) === 'x' ? '' : 'none'; }
};
window.doTask = async function (id) {
  const t = tarefas().find(x => x.id === id); if (!t) return; const h = hojeISO(), w = quem(t.workerId);
  if (!STATE.taskLog) STATE.taskLog = [];
  STATE.taskLog.push({ id: uid(), taskId: t.id, title: t.title, due: t.date, done: h, workerId: t.workerId || '', who: w ? w.name : '', volta: { ...t } });
  if (STATE.taskLog.length > 3000) STATE.taskLog.splice(0, STATE.taskLog.length - 3000);
  if (t.rep) t.date = proxima(t, h); else STATE.tasks = tarefas().filter(x => x !== t);
  await saveState(); toast(t.rep ? `Feita! A próxima é ${diasAte(t.date) === 1 ? 'amanhã' : 'em ' + fmtDate(t.date)}.` : 'Tarefa feita!'); renderPage();
};
window.undoTask = async function (id) {
  const f = (STATE.taskLog || []).find(x => x.id === id); if (!f) return; STATE.taskLog = STATE.taskLog.filter(x => x !== f);
  const t = tarefas().find(x => x.id === f.taskId); if (t) { if (f.due < t.date) t.date = f.due; } else if (f.volta && !f.volta.rep) { if (!STATE.tasks) STATE.tasks = []; STATE.tasks.push({ ...f.volta }); }
  await saveState(); toast('Desmarcada.', 'warn'); renderPage();
};
window.delTask = function (id) {
  const t = tarefas().find(x => x.id === id); if (!t) return;
  confirmDialog(`Excluir a tarefa <strong>${escHtml(t.title)}</strong>?${t.rep ? '<br><span style="font-size:12px;color:var(--muted)">Ela não vai mais se repetir. O que já foi feito continua na lista.</span>' : ''}`, async () => { STATE.tasks = tarefas().filter(x => x !== t); await saveState(); toast('Tarefa excluída.', 'warn'); renderTasks(); });
};
window.imprimirTarefas = function () {
  const { atrasadas, hoje } = Lida.tarefasDeHoje(), l = [...atrasadas, ...hoje]; if (!l.length) { toast('Nada para hoje.', 'info'); return; }
  const por = new Map(); l.forEach(t => { const w = quem(t.workerId), n = w ? w.name : 'Qualquer um'; por.set(n, [...(por.get(n) || []), t]); });
  Lida.folha(`Tarefas de hoje, ${SEMANA[new Date().getDay()]}`, [...por].map(([n, x]) => `<h3>${escHtml(n)}</h3><table>${x.map(t => `<tr><td style="width:26px"><span class="q"></span></td><td><b>${escHtml(t.title)}</b>${t.where ? ` (${escHtml(t.where)})` : ''}${t.notes ? `<br><span style="color:#555">${escHtml(t.notes)}</span>` : ''}</td><td style="width:130px">${t.date < hojeISO() ? 'atrasada desde ' + fmtDate(t.date).slice(0, 5) : ''}</td></tr>`).join('')}</table>`).join(''));
};
// Agenda: o que se repete todo dia encheria o mês, então só entra o que é de semana em semana para cima
Lida.tarefasNaAgenda = (ano, mes) => {
  const de = isoLocal(new Date(ano, mes, 1, 12)), ate = isoLocal(new Date(ano, mes + 1, 0, 12)), ev = [];
  tarefas().forEach(t => { if (t.rep && t.rep.u === 'd' && t.rep.n < 7) return; let d = t.date, i = 0; const w = quem(t.workerId);
    while (d <= ate && i++ < 600) { if (d >= de) ev.push({ date: d, type: 'tarefa', emoji: '' + ic('check', 14), title: t.title, desc: [w ? w.name : '', t.where].filter(Boolean).join(' · '), color: '#9c88b5' }); if (!t.rep) break; d = pula(d, t.rep, t.dia); } });
  return ev;
};

// ══════════════════════════════════════════════════════════════════════════════
// ── ESCALA DE FOLGAS ──────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Desde 16/12/2026: duas folgas por semana e até 42 horas (40 horas a partir de 16/12/2027). Vale para o empregado rural.
const cfg = () => ({ folgas: 2, min: 1, ...((STATE.settings || {}).escala || {}) });
const naEscala = w => w.escala === undefined ? w.role !== 'Diarista' : !!w.escala;
const segunda = iso => { const d = dataLocal(iso), n = (d.getDay() + 6) % 7; return mais(iso, -n); };
let inicio = '';
const dias14 = () => [...Array(14)].map((_, i) => mais(inicio, i));
const livre = (id, d) => !!deFolga(id, d);
// Quantos dias seguidos a pessoa trabalha, contando os dias de antes da tela
function seguidos(id, dias) { let n = 0, pior = 0, fim = ''; for (let i = 1; i <= 21 && !livre(id, mais(dias[0], -i)); i++) n++; if (n >= 21 || !(STATE.daysOff || []).some(f => f.workerId === id && f.date < dias[0])) n = 0;
  dias.forEach(d => { if (livre(id, d)) n = 0; else { n++; if (n > pior) { pior = n; fim = d; } } }); return { pior, fim }; }
Lida.problemasDaEscala = (dias) => {
  const w = turma().filter(naEscala), c = cfg(), r = []; if (!w.length) return r;
  w.forEach(x => { [0, 7].forEach(k => { const s = dias.slice(k, k + 7); if (!s.length) return; const n = s.filter(d => livre(x.id, d)).length; if (n < c.folgas) r.push({ t: 'folga', w: x, s: s[0], txt: `${x.name}: ${n ? `só ${n} folga` : 'nenhuma folga'} na semana de ${fmtDate(s[0]).slice(0, 5)}` }); }); const q = seguidos(x.id, dias); if (q.pior > 6) r.push({ t: 'seguidos', w: x, txt: `${x.name}: ${q.pior} dias seguidos de trabalho até ${fmtDate(q.fim).slice(0, 5)}` }); });
  dias.forEach(d => { const n = w.filter(x => !livre(x.id, d)).length; if (n < c.min) r.push({ t: 'vazio', d, txt: `${SEMANA[dataLocal(d).getDay()][0].toUpperCase() + SEMANA[dataLocal(d).getDay()].slice(1)}, ${fmtDate(d).slice(0, 5)}: ${n === 0 ? 'ninguém na fazenda' : n === 1 ? 'só 1 pessoa' : `só ${n} pessoas`}` }); });
  return r;
};
window.renderEscala = function () {
  const w = turma().filter(naEscala), h = hojeISO(); if (!inicio) inicio = segunda(h);
  $('topbar-actions').innerHTML = `<button class="btn btn-secondary" onclick="imprimirEscala()">${ic('print', 16)} Imprimir</button>
    <button class="btn btn-secondary" onclick="showVacation()">${ic('sun', 16)} Férias</button>
    <button class="btn btn-primary" onclick="autoSchedule()">${ic('refresh', 16)} Montar sozinho</button>`;
  if (!turma().length) return Lida.vazio('worker', 'Nenhum funcionário cadastrado', 'Cadastre quem trabalha na fazenda para montar a escala de folgas.', `<button class="btn btn-primary" onclick="showWorkerForm()">${ic('plus', 16)} Cadastrar funcionário</button>`);
  const dias = dias14(), c = cfg(), prob = Lida.problemasDaEscala(dias);
  return `
    <div class="flex justify-between items-center mb-12" style="flex-wrap:wrap;gap:10px">
      <div class="flex gap-8 items-center"><button class="btn-ghost btn-sm" onclick="mudarEscala(-7)">Anterior</button><b>${fmtDate(dias[0]).slice(0, 5)} a ${fmtDate(dias[13])}</b><button class="btn-ghost btn-sm" onclick="mudarEscala(7)">Próxima</button>${inicio !== segunda(h) ? `<button class="btn-ghost btn-sm" onclick="mudarEscala(0)">Hoje</button>` : ''}</div>
      <button class="btn-ghost btn-sm" onclick="showScheduleRules()">${ic('settings', 14)} Quem entra e as regras</button>
    </div>
    ${w.length ? `<div class="card esc-caixa"><table class="esc"><thead><tr><th></th>${dias.map(d => { const g = dataLocal(d).getDay(); return `<th class="${g === 0 ? 'dom' : ''}${d === h ? ' hoje' : ''}">${SEM[g]}<b>${dataLocal(d).getDate()}</b></th>`; }).join('')}<th>Folgas</th></tr></thead><tbody>
      ${w.map(x => { const a = dias.slice(0, 7).filter(d => livre(x.id, d)).length, b = dias.slice(7).filter(d => livre(x.id, d)).length; return `<tr><td class="esc-n">${escHtml(x.name)}</td>${dias.map(d => { const f = deFolga(x.id, d); return `<td class="${d === h ? 'hoje' : ''}"><button class="esc-d${f ? f.t === 'V' ? ' ferias' : ' folga' : ''}" title="${escAttr(x.name)}, ${fmtDate(d)}" aria-label="${escAttr(x.name)}, ${fmtDate(d)}: ${f ? f.t === 'V' ? 'férias' : 'folga' : 'trabalha'}" onclick="toggleDayOff(${jsAttr(x.id)},${jsAttr(d)})">${f ? f.t === 'V' ? 'Fér' : 'Folga' : ''}</button></td>`; }).join('')}<td class="esc-s"><span style="color:var(--${a < c.folgas ? 'danger' : 'accent'})">${a}</span> e <span style="color:var(--${b < c.folgas ? 'danger' : 'accent'})">${b}</span></td></tr>`; }).join('')}
      <tr class="esc-tot"><td class="esc-n">Trabalhando</td>${dias.map(d => { const n = w.filter(x => !livre(x.id, d)).length; return `<td style="color:var(--${n < c.min ? 'danger' : 'muted'})">${n}</td>`; }).join('')}<td></td></tr></tbody></table></div>
    <div class="text-xs text-muted mb-16">Toque no quadrinho para dar ou tirar a folga.</div>` : '<div class="card text-sm text-muted mb-16">Ninguém na escala. Toque em Quem entra e as regras.</div>'}
    ${w.length ? prob.length ? `<div class="card mb-16"><div class="section-title mb-10" style="color:var(--danger)">${ic('warning', 17)} Falta acertar (${prob.length})</div>${prob.slice(0, 14).map(p => `<div class="text-sm" style="padding:4px 0">${escHtml(p.txt)}</div>`).join('')}${prob.length > 14 ? `<div class="text-xs text-muted mt-6">E mais ${prob.length - 14}.</div>` : ''}</div>`
      : `<div class="card mb-16" style="border-color:color-mix(in srgb,var(--accent) 40%,transparent)"><b style="color:var(--accent)">${ic('check', 16)} Escala certa.</b> Todo mundo com ${c.folgas === 1 ? 'uma folga' : c.folgas + ' folgas'} por semana e nenhum dia sem gente.</div>` : ''}
    <div class="card"><div class="section-title mb-6">${ic('info', 16)} O que diz a lei</div><div class="text-sm" style="line-height:1.6">Desde 16/12/2026, o empregado tem <b>duas folgas por semana</b> e trabalha até <b>42 horas</b>. Em cinco dias, são 8 horas e 24 minutos por dia. A partir de 16/12/2027, o limite passa a 40 horas. Vale também para o empregado rural. Uma das folgas é, de preferência, no domingo.
      <div class="text-xs text-muted mt-6">Outra escala, só com acordo ou convenção coletiva. Na dúvida, fale com o contador ou com o sindicato rural.</div></div></div>`;
};
window.mudarEscala = n => { inicio = n ? mais(inicio, n) : segunda(hojeISO()); renderWorkers(); };
window.toggleDayOff = async function (id, d) {
  const f = deFolga(id, d); if (!STATE.daysOff) STATE.daysOff = [];
  if (f) STATE.daysOff = STATE.daysOff.filter(x => x !== f); else STATE.daysOff.push({ id: uid(), workerId: id, date: d, t: 'F' });
  await saveState(); const x = $('content').querySelector('.esc-caixa'), rol = x ? x.scrollLeft : 0; renderWorkers(); const y = $('content').querySelector('.esc-caixa'); if (y) y.scrollLeft = rol;
};
window.showVacation = function () {
  if (!turma().length) { toast('Cadastre um funcionário primeiro.', 'warn'); return; }
  const lista = () => { const m = new Map(); (STATE.daysOff || []).filter(f => f.t === 'V').sort((a, b) => a.date.localeCompare(b.date)).forEach(f => { const l = m.get(f.workerId) || []; const u = l[l.length - 1]; if (u && mais(u.ate, 1) === f.date) u.ate = f.date; else l.push({ de: f.date, ate: f.date }); m.set(f.workerId, l); });
    return [...m].flatMap(([id, l]) => l.filter(x => x.ate >= hojeISO()).map(x => `<div class="flex items-center gap-8" style="padding:7px 0;border-bottom:1px solid var(--border)"><span style="flex:1;font-size:13px"><b>${escHtml(quem(id)?.name || 'Funcionário')}</b>, ${fmtDate(x.de)} a ${fmtDate(x.ate)}</span><button type="button" class="btn-icon" title="Tirar as férias" onclick="removeVacation(${jsAttr(id)},${jsAttr(x.de)},${jsAttr(x.ate)})">${ic('trash', 15)}</button></div>`)).join(''); };
  openModal(`${ic('sun', 18)} Férias`, `${lista() ? `<div class="mb-16">${lista()}</div>` : ''}
    <div class="form-group mb-12"><div class="label">Quem</div><select id="fv-w">${turma().map(x => `<option value="${escAttr(x.id)}">${escHtml(x.name)}</option>`).join('')}</select></div>
    <div class="grid-2 gap-12"><div class="form-group"><div class="label">Primeiro dia</div><input type="date" id="fv-a"></div><div class="form-group"><div class="label">Último dia</div><input type="date" id="fv-b"></div></div>`, async close => {
    const id = vale('fv-w'), a = vale('fv-a'), b = vale('fv-b'), n = diasEntre(a, b) + 1; if (n > 60) { toast('Confira as datas: passou de 60 dias.', 'error'); return; }
    STATE.daysOff = (STATE.daysOff || []).filter(f => !(f.workerId === id && f.date >= a && f.date <= b)); for (let i = 0; i < n; i++) STATE.daysOff.push({ id: uid() + i, workerId: id, date: mais(a, i), t: 'V' });
    await saveState(); toast(`Férias de ${nDias(n)} marcadas.`); close(); renderWorkers();
  }, { rotulo: 'Marcar férias' });
};
window.removeVacation = async function (id, a, b) { STATE.daysOff = (STATE.daysOff || []).filter(f => !(f.workerId === id && f.t === 'V' && f.date >= a && f.date <= b)); await saveState(); document.querySelectorAll('.modal-overlay').forEach(o => o.remove()); toast('Férias tiradas da escala.', 'warn'); renderWorkers(); };
window.showScheduleRules = function () {
  const c = cfg();
  openModal(`${ic('settings', 18)} Regras da escala`, `<div class="label mb-6">Quem entra na escala</div>${turma().map(w => `<label class="checkbox-row mb-6"><input type="checkbox" class="er-w" value="${escAttr(w.id)}" ${naEscala(w) ? 'checked' : ''}> ${escHtml(w.name)} <span class="text-xs text-muted">${escHtml(w.role || '')}</span></label>`).join('')}
    <div class="grid-2 gap-12 mt-12"><div class="form-group"><div class="label">Folgas por semana</div><input type="number" id="er-f" value="${c.folgas}"></div><div class="form-group"><div class="label">Mínimo de gente por dia</div><input type="number" id="er-m" value="${c.min}"></div></div>
    <div class="text-xs text-muted mt-10">Diarista costuma ficar fora: ele não tem escala fixa.</div>`, async close => {
    document.querySelectorAll('.er-w').forEach(x => { const w = quem(x.value); if (w) w.escala = x.checked; }); STATE.settings.escala = { folgas: parseInt(vale('er-f'), 10), min: parseInt(vale('er-m'), 10) };
    await saveState(); toast('Regras salvas!'); close(); renderWorkers();
  });
};
// Monta as duas semanas da tela: não mexe no que já passou nem nas férias. Procura, nesta ordem: nunca faltar gente,
// ninguém mais de 6 dias seguidos, folga no domingo para cada um e as duas folgas juntas.
window.autoSchedule = async function () {
  const w = turma().filter(naEscala), c = cfg(), h = hojeISO(), dias = dias14(); if (!w.length) { toast('Escolha primeiro quem entra na escala.', 'warn'); return showScheduleRules(); }
  if (dias[13] < h) { toast('Essas semanas já passaram. Vá para a próxima.', 'warn'); return; }
  if ((STATE.daysOff || []).some(f => f.t === 'F' && f.date >= h && f.date >= dias[0] && f.date <= dias[13]) && !await perguntar('Trocar as folgas destas duas semanas por uma escala nova? O que já passou e as férias ficam como estão.')) return;
  const N = w.length, fixo = w.map(x => dias.map(d => { const f = deFolga(x.id, d); return f && (f.t === 'V' || d < h) ? 1 : 0; })), pode = dias.map(d => d >= h), antes = w.map(x => { let n = 0; for (let i = 1; i <= 14 && !livre(x.id, mais(dias[0], -i)); i++) n++; return n >= 14 ? 0 : n; });
  const g = fixo.map(l => l.slice()), dom = dias.map(d => dataLocal(d).getDay() === 0);
  const custo = () => { let s = 0; for (let d = 0; d < 14; d++) { let n = 0; for (let i = 0; i < N; i++) n += 1 - g[i][d]; if (n < c.min) s += 1000 * (c.min - n); s += 2 * (N - n) ** 2; }
    for (let i = 0; i < N; i++) { let k = antes[i], dm = 0; for (let d = 0; d < 14; d++) { if (g[i][d]) k = 0; else if (++k > 6) s += 120; if (dom[d] && g[i][d]) dm++; if (g[i][d] && !(g[i][d - 1] || g[i][d + 1])) s += 3; } if (!dm) s += 25; if (dm === 2) s += 4; } return s; };
  const opcoes = (i, k) => { const u = []; for (let d = k; d < k + 7; d++) if (pode[d] && !fixo[i][d]) u.push(d); const f = Math.min(u.length, Math.max(0, c.folgas - fixo[i].slice(k, k + 7).reduce((a, b) => a + b, 0))), r = []; (function anda(j, l) { if (l.length === f) { r.push(l); return; } for (let x = j; x < u.length; x++) anda(x + 1, [...l, u[x]]); })(0, []); return r; };
  const op = w.map((_, i) => [opcoes(i, 0), opcoes(i, 7)]), poe = (i, k, l) => { for (let d = k; d < k + 7; d++) g[i][d] = fixo[i][d]; l.forEach(d => { g[i][d] = 1; }); };
  let melhor = null, menor = Infinity;
  for (let t = 0; t < 7; t++) { w.forEach((_, i) => [0, 1].forEach(s => { const o = op[i][s]; poe(i, s * 7, o[(i * 5 + s * 3 + t * 4) % o.length] || []); }));
    let v = custo(), mudou = true, r = 0; while (mudou && r++ < 12) { mudou = false; for (let i = 0; i < N; i++) for (let s = 0; s < 2; s++) { const at = []; for (let d = s * 7; d < s * 7 + 7; d++) if (g[i][d] && !fixo[i][d]) at.push(d); let bom = at; op[i][s].forEach(l => { poe(i, s * 7, l); const x = custo(); if (x < v) { v = x; bom = l; mudou = true; } }); poe(i, s * 7, bom); } }
    if (v < menor) { menor = v; melhor = g.map(l => l.slice()); } }
  STATE.daysOff = (STATE.daysOff || []).filter(f => !(f.t === 'F' && f.date >= h && f.date >= dias[0] && f.date <= dias[13] && w.some(x => x.id === f.workerId)));
  melhor.forEach((l, i) => l.forEach((v, d) => { if (v && !fixo[i][d]) STATE.daysOff.push({ id: uid() + i + '_' + d, workerId: w[i].id, date: dias[d], t: 'F' }); }));
  await saveState(); renderWorkers(); const p = Lida.problemasDaEscala(dias).length; toast(p ? 'Escala montada. Com essa turma não dá para fechar tudo: veja o que falta acertar.' : 'Escala montada!', p ? 'warn' : 'success');
};
window.imprimirEscala = function () {
  const w = turma().filter(naEscala), dias = dias14(); if (!w.length) { toast('Ninguém na escala.', 'info'); return; }
  const tab = k => `<table style="margin-bottom:18px"><tr><th>Nome</th>${dias.slice(k, k + 7).map(d => `<th class="c">${SEM[dataLocal(d).getDay()]}<br>${fmtDate(d).slice(0, 5)}</th>`).join('')}</tr>${w.map(x => `<tr><td><b>${escHtml(x.name)}</b></td>${dias.slice(k, k + 7).map(d => { const f = deFolga(x.id, d); return `<td class="c"${f ? ' style="background:#d9ead3"' : ''}>${f ? f.t === 'V' ? 'FÉRIAS' : 'FOLGA' : ''}</td>`; }).join('')}</tr>`).join('')}</table>`;
  Lida.folha(`Escala de folgas, ${fmtDate(dias[0]).slice(0, 5)} a ${fmtDate(dias[13])}`, tab(0) + tab(7) + `<h3>Estou ciente</h3><table>${w.map(x => `<tr><td style="width:40%">${escHtml(x.name)}</td><td style="height:34px">Assinatura:</td></tr>`).join('')}</table>`);
};
// Quem saiu da fazenda sai da escala e das tarefas
Lida.funcionarioSaiu = id => { STATE.daysOff = (STATE.daysOff || []).filter(f => f.workerId !== id || f.date < hojeISO()); tarefas().forEach(t => { if (t.workerId === id) t.workerId = ''; }); };

// ── Avisos para o Painel ──────────────────────────────────────────────────────
Lida.avisosDasTarefas = () => {
  const { atrasadas: a, hoje: b } = Lida.tarefasDeHoje(), r = [], nomes = l => escHtml(l.slice(0, 3).map(t => t.title).join(', ')) + (l.length > 3 ? ` e mais ${l.length - 3}` : '');
  if (a.length) r.push(['danger', 'check', a.length === 1 ? '1 tarefa atrasada' : `${a.length} tarefas atrasadas`, nomes(a), "navigate('tasks')"]);
  if (b.length) r.push(['info', 'check', b.length === 1 ? '1 tarefa para hoje' : `${b.length} tarefas para hoje`, nomes(b), "navigate('tasks')"]);
  if (planAllows('workers') && (STATE.daysOff || []).length) { const h = hojeISO(), f = turma().filter(w => naEscala(w) && deFolga(w.id, h)), t = turma().filter(naEscala); if (f.length && f.length === t.length) r.push(['danger', 'worker', 'Hoje não tem ninguém na escala', 'Todos estão de folga', 'abrirEscala()']); }
  return r;
};
Object.assign(REGRAS, { 'tk-d': { d: 1, obr: 1, nome: 'A data' }, 'tk-x': { n: 1, min: 1, max: 3650, nome: 'O intervalo', un: ' dias' }, 'fv-a': { d: 1, obr: 1, nome: 'A data' }, 'fv-b': { d: 1, obr: 1, dep: 'fv-a', nome: 'O último dia', antes: 'o primeiro' }, 'er-f': { n: 1, obr: 1, min: 1, max: 6, nome: 'O número de folgas' }, 'er-m': { n: 1, obr: 1, min: 0, max: 200, nome: 'O mínimo de gente' } });
})();

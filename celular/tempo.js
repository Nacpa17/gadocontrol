'use strict';
// ══════════════════════════════════════════════════════════════════════════════
// ── PREVISÃO DO TEMPO E CIDADE DA FAZENDA (6.9) ───────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
//   STATE.settings.tempo = { codigo, nome, uf }    a cidade escolhida (código do IBGE). Sem ela, o Painel só oferece ligar.
//   MUNICIPIOS (municipios.js) = { SP: '3550308São Paulo|…' }: as 5.570 cidades, para ninguém escrever a mesma de três jeitos.
(() => {
const vale = v => $(v) ? $(v).value.trim() : '', MUN = window.MUNICIPIOS || {}, cache = {};
const cidades = uf => cache[uf] || (cache[uf] = (MUN[uf] || '').split('|').filter(Boolean).map(t => ({ codigo: t.slice(0, 7), nome: t.slice(7) })));
Lida.ufs = () => Object.keys(MUN).sort(); Lida.cidades = cidades;
Lida.acharCidade = (nome, uf) => { const n = semAcento(nome).replace(/[^a-z0-9]+/g, ' ').trim(); return n && uf ? cidades(uf).find(c => semAcento(c.nome).replace(/[^a-z0-9]+/g, ' ').trim() === n) || null : null; };
const onde = () => { const t = (STATE.settings || {}).tempo; return t && /^\d{7}$/.test(t.codigo) ? t : null; };

Lida.cidadeDoTempo = () => { const o = onde(); return o ? `${o.nome}, ${o.uf}` : ''; };

// Do texto do INMET para um desenho e uma palavra curta
const TEMPO = [[/trovoad|tempestad|granizo/, 'bolt', 'Tempestade', 3], [/pancada|chuva|chuvisc|garoa/, 'rain', 'Chuva', 2], [/geada/, 'snow', 'Geada', 1], [/nevoeiro|nevoa/, 'cloud', 'Neblina', 0], [/encoberto|nublado|muitas nuvens/, 'cloud', 'Nublado', 0], [/parcialmente|nebulosidade|poucas nuvens/, 'cloudSun', 'Sol e nuvens', 0], [/claro|sol|limpo/, 'sun', 'Sol', 0]];
const lerTempo = t => { const n = semAcento(t), x = TEMPO.find(y => y[0].test(n)); return x ? { ic: x[1], t: x[2], g: x[3] } : { ic: 'cloud', t: String(t || '').slice(0, 24) || 'Sem dado', g: 0 }; };
const doDia = d => { const l = (d.partes ? d.partes : [d.r]).filter(Boolean).map(lerTempo); return l.sort((a, b) => b.g - a.g)[0] || lerTempo(''); };
Lida.lerTempo = lerTempo; Lida.tempoDoDia = doDia;
const chove = d => doDia(d).g >= 2, SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], nomeDoDia = d => { const n = diasEntre(hojeISO(), d); return n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : SEMANA[dataLocal(d).getDay()]; }, PARTE = ['de manhã', 'à tarde', 'à noite'];
let ultima = null, buscando = false, erro = '';
const frase = l => { const h = l[0], a = l[1]; if (!h) return ''; const q = h.partes ? h.partes.map((t, i) => t && lerTempo(t).g >= 2 ? PARTE[i] : '').filter(Boolean) : [], raio = l.slice(0, 2).some(d => doDia(d).g === 3), r = [];
  if (q.length && diasEntre(hojeISO(), h.d) === 0) r.push(`Chuva hoje ${q.length === 3 ? 'o dia todo' : q.join(' e ')}.`); else if (a && chove(a) && diasEntre(hojeISO(), a.d) === 1) r.push('Chuva amanhã.'); else { const p = l.find(chove); if (p) r.push(`Próxima chuva: ${nomeDoDia(p.d).toLowerCase()}.`); else if (l.length >= 4) r.push(`Sem chuva nos próximos ${l.length} dias.`); }
  if (raio) r.push('Com raio, fique longe da cerca e de árvore sozinha.'); else if (l.slice(0, 2).some(chove)) r.push('Deixe o banho e a pulverização para depois.'); if (l.some(d => d.min !== null && d.min <= 3)) r.push('Vai fazer muito frio: proteja os bezerros novos.'); else if (l.slice(0, 2).some(d => d.max !== null && d.max >= 37)) r.push('Calor forte: confira a água e a sombra.'); return r.join(' '); };
Lida.fraseDoTempo = frase;
Lida.cartaoDoTempo = () => {
  if (!window.gadoAPI || !window.gadoAPI.weather || (STATE.settings || {}).semTempo) return ''; const o = onde();
  if (!o) return `<div class="tempo-off mb-20"><span>${ic('cloudSun', 20)}</span><span style="flex:1">Quer ver a previsão do tempo aqui?</span><button class="btn btn-secondary btn-sm" onclick="showWeatherCity()">Escolher a cidade</button><button class="btn-ghost btn-sm" onclick="hideWeather()">Não quero</button></div>`;
  setTimeout(buscar, 0); return `<div class="card tempo mb-20" id="tempo">${miolo()}</div>`;
};
const miolo = () => { const o = onde(), l = ultima && ultima.codigo === o.codigo ? ultima.dias.filter(d => d.d >= hojeISO()) : [], topo = `<div class="flex items-center gap-10 mb-12"><div class="section-title" style="font-size:15px;flex:1">${ic('cloudSun', 16)} Tempo em ${escHtml(o.nome)}, ${escHtml(o.uf)}</div><button class="btn-ghost btn-sm" onclick="showWeatherCity()">Mudar</button></div>`;
  if (!l.length) return `${topo}<div class="text-sm text-muted">${erro ? `${escHtml(erro)} <button class="btn-ghost btn-sm" onclick="refreshWeather()">Tentar de novo</button>` : 'Buscando a previsão…'}</div>`;
  return `${topo}<div class="tempo-dias">${l.slice(0, 5).map(d => { const t = doDia(d); return `<div title="${escAttr(d.partes ? d.partes.map((p, i) => p ? `${['Manhã', 'Tarde', 'Noite'][i]}: ${p}` : '').filter(Boolean).join('\n') : d.r)}"><b>${nomeDoDia(d.d)}</b><span class="tempo-ic t-${t.ic}">${ic(t.ic, 30)}</span><small>${escHtml(t.t)}</small><span class="tempo-g"><b>${d.max === null ? '—' : d.max + '°'}</b> ${d.min === null ? '' : d.min + '°'}</span></div>`; }).join('')}</div>${frase(l) ? `<div class="text-sm mt-12">${escHtml(frase(l))}</div>` : ''}<div class="text-xs text-muted mt-8">Previsão do INMET${ultima.velha ? `, de ${new Date(ultima.em).toLocaleString('pt-BR').slice(0, 17).replace(',', ' às')}. Sem internet agora` : ''}</div>`; };
async function buscar(forcar) { const o = onde(); if (!o || buscando || (!forcar && ultima && ultima.codigo === o.codigo && Date.now() - ultima.visto < 18e5)) return; buscando = true; let r; try { r = await window.gadoAPI.weather({ codigo: o.codigo, forcar: !!forcar }); } catch (e) { r = { ok: false, error: 'Não deu para buscar agora.' }; } buscando = false; if (r && r.ok) { ultima = { codigo: o.codigo, dias: r.dias, em: r.em, velha: !!r.velha, visto: Date.now() }; erro = ''; } else erro = (r && r.error) || 'Não deu para buscar agora.'; if ($('tempo') && onde()) $('tempo').innerHTML = miolo(); }
window.refreshWeather = () => { erro = ''; if ($('tempo')) $('tempo').innerHTML = miolo(); buscar(true); };
window.hideWeather = async () => { STATE.settings = { ...(STATE.settings || {}), semTempo: true }; delete STATE.settings.tempo; await saveState(); toast('Tudo bem. Para ligar depois, vá em Configurações.', 'info'); renderPage(); };

// ── Escolher a cidade ─────────────────────────────────────────────────────────
Lida.campoCidade = (id, nome, uf) => `<div class="grid-2 gap-12"><div class="form-group"><div class="label">Estado</div><select id="${id}-u" onchange="Lida.trocouUf(${jsAttr(id)})"><option value="">Escolha</option>${Lida.ufs().map(u => `<option${u === uf ? ' selected' : ''}>${u}</option>`).join('')}</select></div><div class="form-group"><div class="label">Cidade</div><input id="${id}-c" list="${id}-l" value="${escAttr(nome || '')}" placeholder="Comece a escrever" autocomplete="off" maxlength="60"><datalist id="${id}-l">${uf ? cidades(uf).map(c => `<option value="${escAttr(c.nome)}">`).join('') : ''}</datalist></div></div>`;
Lida.trocouUf = id => { $(id + '-l').innerHTML = cidades(vale(id + '-u')).map(c => `<option value="${escAttr(c.nome)}">`).join(''); $(id + '-c').value = ''; $(id + '-c').focus(); };
window.showWeatherCity = function () { const p = STATE.farmProfile || {}, o = onde(), uf = o ? o.uf : Lida.ufs().includes(p.state) ? p.state : '', nome = o ? o.nome : (Lida.acharCidade(p.city, uf) || { nome: p.city || '' }).nome;
  openModal(`${ic('cloudSun', 18)} Previsão do tempo`, `<div class="text-sm mb-14" style="line-height:1.6">Escolha a cidade da fazenda. A previsão vem do INMET, precisa de internet e aparece no Painel.</div>${Lida.campoCidade('tp', nome, uf)}<div class="text-xs text-muted mt-12">Vai pela internet só o código da cidade. ${o ? '<button type="button" class="btn-ghost btn-sm" onclick="document.querySelectorAll(\'.modal-overlay\').forEach(x=>x.remove());hideWeather()">Desligar a previsão</button>' : ''}</div>`, async close => {
    const u = vale('tp-u'), c = Lida.acharCidade(vale('tp-c'), u); if (!u) { toast('Escolha o estado.', 'error'); return; } if (!c) { toast('Não achei essa cidade. Escolha na lista que aparece enquanto você escreve.', 'error'); $('tp-c').focus(); return; }
    STATE.settings = { ...(STATE.settings || {}), tempo: { codigo: c.codigo, nome: c.nome, uf: u } }; delete STATE.settings.semTempo; if (!STATE.farmProfile) STATE.farmProfile = {}; if (!STATE.farmProfile.city) Object.assign(STATE.farmProfile, { city: c.nome, state: u }); ultima = null; erro = ''; await saveState(); close(); renderPage(); if (currentPage !== 'dashboard') toast('Pronto: a previsão está no Painel.'); }, { rotulo: 'Mostrar a previsão' }); };
})();

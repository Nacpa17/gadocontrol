'use strict';
// ══════════════════════════════════════════════════════════════════════════════
// ── CALCULADORAS (6.9) ────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
//   Não gravam nada: servem para fazer a conta na hora. O que dá para saber pelo programa (preço da arroba, rendimento,
//   custo por dia, peso do lote) já vem preenchido, e a pessoa muda o que quiser.
//   Cada conta é um item de CONTAS: campos (o que perguntar) e conta(v) (o que responder). Quem criar outra põe só ali.
//   De onde vêm os números de partida: consumo de 2,5% do peso e metade do capim perdida no pastejo (Embrapa Cerrados);
//   água de 9% a 10% do peso (Embrapa Gado de Corte); silo trincheira até 650 kg/m³, silo de superfície até 400 kg/m³ e
//   fatia de 30 cm por dia (Embrapa). Tudo pode ser trocado na tela.
(() => {
const num = Lida.num, vale = k => $('cl-' + k) ? $('cl-' + k).value : '', ativos = () => STATE.animals.filter(a => a.status === 'Ativo');
const kg = (v, c = 0) => `${nf(v, c)} kg`, cab = n => qtos(n, 'cabeça', 'cabeças'), pct = (v, c = 1) => `${nf(v, c)}%`, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const mediaDe = l => l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0, pesoMedio = l => Math.round(mediaDe(l.map(a => num(a.weight)).filter(p => p > 0)));
const ganhoDaFazenda = () => { const p = pesagensPorAnimal(), g = ativos().map(a => Lida.ganho(p.get(a.id))).filter(x => x !== null && x > 0); return g.length >= 4 ? r2(mediaDe(g)) : .5; };
// Quem: a fazenda toda, um pasto ou um lote. Enche a quantidade e o peso.
const grupos = () => (STATE.groups || []).filter(g => !g.closed);
const quem = v => v === 't' ? ativos() : v.startsWith('p:') ? ativos().filter(a => a.lot === v.slice(2)) : v.startsWith('g:') ? ativos().filter(a => a.groupId === v.slice(2)) : [];
const opcoesQuem = () => [['', 'Digitar eu mesmo'], ...grupos().map(g => ['g:' + g.id, 'Lote ' + g.name]), ...STATE.pastures.filter(p => ativos().some(a => a.lot === p.name)).map(p => ['p:' + p.name, p.name]), ['t', 'Rebanho todo']];
const QUEM = (n = 'n', p = 'p') => ({ k: 'q', t: 'Para quais animais?', op: opcoesQuem, ini: '', ao: v => { const l = quem(v); if (!l.length) return {}; const r = {}; if (n) r[n] = l.length; if (p && pesoMedio(l)) r[p] = pesoMedio(l); return r; } });

const CONTAS = [
  { k: 'engorda', ic: 'money', t: 'Comprar, engordar e vender', s: 'Quanto sobra e até quanto dá para pagar no boi magro',
    campos: () => { const c = Lida.custoPorDia(), dia = c.fixo || r2(c.resto + c.comida); return [
      { k: 'n', t: 'Cabeças', ini: 20 }, { k: 'pc', t: 'Peso de compra (kg)', ini: 240 }, { k: 'pr', t: 'Preço de compra (R$)', ini: '' }, { k: 'mo', t: 'O preço é', op: [['cabeca', 'por cabeça'], ['arroba', 'por arroba'], ['kg', 'por quilo']], ini: 'cabeca' },
      { k: 'ex', t: 'Frete e comissão por cabeça (R$)', ini: 0 }, { k: 'g', t: 'Ganho por dia (kg)', ini: ganhoDaFazenda() }, { k: 'd', t: 'Dias na fazenda', ini: 300 }, { k: 'cd', t: 'Custo por cabeça por dia (R$)', ini: dia > 0 ? dia : '', nota: dia > 0 ? 'Veio das despesas da fazenda' : 'Pasto, sal, ração, remédio e mão de obra' },
      { k: 'm', t: 'Mortes (%)', ini: 1 }, { k: 'pv', t: 'Preço de venda da arroba (R$)', ini: currentArrobaPrice() || '' }, { k: 'r', t: 'Rendimento de carcaça (%)', ini: r1(Lida.rendimento() * 100) }]; },
    conta: v => {
      if (!v.n || !v.pc || !v.d || !v.pv || !v.r) return falta('Preencha as cabeças, o peso, os dias, o preço de venda e o rendimento.');
      const arrC = v.pc * v.r / 100 / 15, compra = v.mo === 'arroba' ? v.pr * arrC : v.mo === 'kg' ? v.pr * v.pc : v.pr, fim = v.pc + v.g * v.d, arrV = fim * v.r / 100 / 15, imp = aliquotaFunrural(hojeISO()) / 100, vivos = v.n * (1 - Math.min(100, v.m) / 100);
      const venda = vivos * arrV * v.pv * (1 - imp), fazenda = v.n * v.cd * v.d, gasto = v.n * (compra + v.ex) + fazenda, sobra = venda - gasto, mes = gasto > 0 ? (Math.pow(Math.max(0, venda / gasto), 30 / v.d) - 1) * 100 : 0, teto = (venda - fazenda) / v.n - v.ex;
      return { linhas: [
        ['Peso na venda', `${kg(fim)} (${nf(arrV, 1)} @)`], v.pr ? ['Compra, com frete e comissão', fmt(v.n * (compra + v.ex))] : null, ['Custo na fazenda', fmt(fazenda)], ['Venda, já sem o Funrural', fmt(venda)],
        v.pr ? ['Sobra', fmt(sobra), sobra >= 0 ? 'bom' : 'ruim'] : null, v.pr ? ['Sobra por cabeça', fmt(sobra / v.n)] : null, v.pr ? ['Rende por mês', pct(mes, 2), mes >= 0 ? '' : 'ruim'] : null, v.pr ? ['Empata se vender a arroba a', fmt(gasto / (vivos * arrV * (1 - imp)))] : null,
        ['Para não perder, pague no máximo', teto > 0 ? `${fmt(teto)} por cabeça (${fmt(teto / arrC)} por arroba)` : 'nada: com esses números, não compensa', teto > 0 ? 'forte' : 'ruim']],
        nota: 'É uma estimativa. Ela só é boa se o ganho de peso e o custo por dia forem os da sua fazenda.' }; } },

  { k: 'capim', ic: 'grass', t: 'Quanto gado cabe no pasto', s: 'Pelo capim que tem hoje, medido num quadrado de 1 metro',
    campos: () => [{ k: 'ps', t: 'Pasto', op: () => [['', 'Digitar eu mesmo'], ...STATE.pastures.map(p => [p.name, p.name])], ini: '', ao: v => { const p = STATE.pastures.find(x => x.name === v), l = ativos().filter(a => a.lot === v), r = {}; if (p && num(p.area)) r.a = num(p.area); if (pesoMedio(l)) r.p = pesoMedio(l); return r; } },
      { k: 'a', t: 'Área (hectares)', ini: '' }, { k: 'c', t: 'Peso do capim verde em 1 m² (kg)', ini: '', nota: 'Corte em vários pontos e faça a média' }, { k: 's', t: 'Quanto do capim é seco (%)', ini: 25, nota: 'Nas águas, por volta de 25' }, { k: 'e', t: 'Quanto o gado aproveita (%)', ini: 50 }, { k: 'd', t: 'Quantos dias vai ficar', ini: 30 }, { k: 'p', t: 'Peso médio dos animais (kg)', ini: pesoMedio(ativos()) || 450 }],
    conta: v => {
      if (!v.a || !v.c || !v.s || !v.e || !v.d || !v.p) return falta('Escolha o pasto, ou digite a área, e ponha o peso do capim cortado em 1 metro quadrado.');
      const seco = v.c * 1e4 * v.s / 100, come = seco * v.a * v.e / 100, por = v.p * .025 * v.d, n = Math.floor(come / por), ua = come / (450 * .025 * v.d), hoje = v.ps ? ativos().filter(a => a.lot === v.ps).length : 0;
      return { linhas: [['Capim seco por hectare', kg(seco)], ['O gado consegue comer', kg(come)], ['Cabem', `${cab(n)} de ${kg(v.p)}`, 'forte'], ['Lotação', `${nf(ua / v.a, 1)} UA por hectare`], hoje ? ['Tem hoje nesse pasto', cab(hoje), hoje > n ? 'ruim' : 'bom'] : null],
        nota: `Cada animal come por dia 2,5% do peso dele em capim seco. A conta não soma o que o capim cresce nesses dias.${hoje > n ? ` Com ${cab(hoje)}, o capim dá para ${nDias(Math.floor(come / (hoje * v.p * .025)))}.` : ''}` }; } },

  { k: 'sal', ic: 'box', t: 'Sal e suplemento', s: 'Quantos sacos comprar e quanto custa por cabeça',
    campos: () => [QUEM('n', ''), { k: 'n', t: 'Cabeças', ini: '' }, { k: 'g', t: 'Consumo por cabeça por dia (gramas)', ini: 80, nota: 'Está no rótulo do produto' }, { k: 'd', t: 'Para quantos dias', ini: 30 }, { k: 'sc', t: 'Quilos por saco', ini: 30 }, { k: 'pr', t: 'Preço do saco (R$)', ini: '' }],
    conta: v => { if (!v.n || !v.g || !v.d || !v.sc) return falta('Diga quantas cabeças são e quanto cada uma come por dia.'); const t = v.n * v.g / 1000 * v.d, s = Math.ceil(t / v.sc - 1e-9);
      return { linhas: [['Vai gastar', kg(t, 1)], ['Comprar', `${qtos(s, 'saco', 'sacos')} de ${kg(v.sc)}`, 'forte'], v.pr ? ['Custo total', fmt(s * v.pr)] : null, v.pr ? ['Por cabeça, por dia', fmt(v.g / 1000 * v.pr / v.sc)] : null, v.pr ? ['Por cabeça, por mês', fmt(v.g / 1000 * v.pr / v.sc * 30)] : null] }; } },

  { k: 'vale', ic: 'trendUp', t: 'Vale a pena dar ração?', s: 'O que o ganho a mais paga e o que a ração custa',
    campos: () => [{ k: 'c', t: 'Ração por cabeça por dia (kg)', ini: 2 }, { k: 'pr', t: 'Preço do quilo da ração (R$)', ini: '' }, { k: 'g', t: 'Ganho a mais por dia (gramas)', ini: '', nota: 'Só o que ele ganha além do pasto' }, { k: 'pv', t: 'Preço da arroba (R$)', ini: currentArrobaPrice() || '' }, { k: 'r', t: 'Rendimento de carcaça (%)', ini: r1(Lida.rendimento() * 100) }, { k: 'n', t: 'Cabeças', ini: 20 }, { k: 'd', t: 'Dias', ini: 90 }],
    conta: v => { if (!v.c || !v.pr || !v.pv || !v.r) return falta('Preencha a ração por dia, o preço do quilo e o preço da arroba.'); const custo = v.c * v.pr, porKg = v.pv * v.r / 100 / 15, min = custo / porKg * 1000, paga = v.g / 1000 * porKg, s = paga - custo;
      return { linhas: [['A ração custa por dia', fmt(custo)], v.g ? ['O ganho a mais paga por dia', fmt(paga)] : null, v.g ? ['Sobra por cabeça, por dia', fmt(s), s >= 0 ? 'bom' : 'ruim'] : null, v.g && v.n && v.d ? [`Em ${nDias(v.d)}, com ${cab(v.n)}`, fmt(s * v.n * v.d), s >= 0 ? 'bom' : 'ruim'] : null, ['Só vale se ganhar a mais', `${nf(min, 0)} gramas por dia`, 'forte']],
        nota: 'A conta olha só o peso. Ração também adianta a venda e libera pasto.' }; } },

  { k: 'dose', ic: 'syringe', t: 'Dose pelo peso', s: 'Quantos ml para cada animal e quantos frascos levar',
    campos: () => [QUEM('n', 'p'), { k: 'n', t: 'Cabeças', ini: '' }, { k: 'p', t: 'Peso médio (kg)', ini: '' }, { k: 'ml', t: 'Dose da bula (ml)', ini: 1 }, { k: 'por', t: 'Para cada (kg)', ini: 50 }, { k: 'fr', t: 'O frasco tem (ml)', ini: '' }],
    conta: v => { const l = quem(v.q).filter(a => num(a.weight) > 0); if (!v.ml || !v.por || (!l.length && (!v.n || !v.p))) return falta('Copie da bula a dose e o peso, e escolha os animais.'); const dose = p => p / v.por * v.ml, usa = l.length && l.length === v.n, tot = usa ? l.reduce((s, a) => s + dose(num(a.weight)), 0) : v.n * dose(v.p);
      return { linhas: [['Dose de um animal com o peso médio', `${nf(dose(v.p), 1)} ml`, 'forte'], ['No total', `${nf(tot, 0)} ml`], v.fr ? ['Levar', qtos(Math.ceil(tot * 1.05 / v.fr - 1e-9), 'frasco', 'frascos') + ', já com 5% de sobra', 'forte'] : null], nota: 'Confira na bula. Remédio e dose quem decide é o veterinário.',
        tabela: usa ? { t: 'Dose de cada um', cab: [rotuloNum(), 'Nome', 'Peso', 'Dose'], linhas: ordenarPorNumero(l).map(a => [numAnimal(a), a.name || '—', kg(num(a.weight)), `${nf(dose(num(a.weight)), 1)} ml`]) } : null }; } },

  { k: 'racao', ic: 'wheat', t: 'Misturar ração', s: 'Quanto de milho e de farelo para chegar na proteína', tres: 1,
    campos: () => [{ k: 'an', t: 'Grão', txt: 1, ini: 'Milho moído' }, { k: 'ap', t: 'Proteína (%)', ini: 9 }, { k: 'av', t: 'Preço do quilo (R$)', ini: '' }, { k: 'bn', t: 'Farelo', txt: 1, ini: 'Farelo de soja' }, { k: 'bp', t: 'Proteína (%)', ini: 45 }, { k: 'bv', t: 'Preço do quilo (R$)', ini: '' }, { k: 'nn', t: 'Mineral', txt: 1, ini: 'Núcleo mineral' }, { k: 'nu', t: 'Quanto põe (%)', ini: 4 }, { k: 'nv', t: 'Preço do quilo (R$)', ini: '' }, { k: 'al', t: 'Proteína que você quer (%)', ini: 18 }, { k: 't', t: 'Quilos para misturar', ini: 1000 }],
    conta: v => { const a = v.an || 'Grão', b = v.bn || 'Farelo', res = 100 - v.nu; if (!v.t || !v.al || v.ap === v.bp || res <= 0) return falta('Os dois ingredientes precisam ter proteína diferente. Confira no rótulo.'); const y = (100 * v.al - res * v.ap) / (v.bp - v.ap), x = res - y; if (x < -1e-9 || y < -1e-9) { const e = [v.ap, v.bp].map(p => p * res / 100).sort((m, n) => m - n); return falta(`Com esses dois, a mistura vai de ${nf(e[0], 1)}% a ${nf(e[1], 1)}% de proteína. Escolha um número nesse meio ou troque o ingrediente.`); }
      const de = p => v.t * p / 100, custo = de(x) * v.av + de(y) * v.bv + de(v.nu) * v.nv, tem = v.av && v.bv; return { linhas: [[a, `${kg(de(x), 1)} (${pct(x)})`, 'forte'], [b, `${kg(de(y), 1)} (${pct(y)})`, 'forte'], v.nu ? [v.nn || 'Mineral', `${kg(de(v.nu), 1)} (${pct(v.nu)})`, 'forte'] : null, tem ? ['Custo do quilo', fmt(custo / v.t)] : null, tem ? ['Custo da mistura', fmt(custo)] : null],
        nota: 'A conta acerta só a proteína. Para fechar a dieta, fale com o zootecnista ou o veterinário. Ureia não entra aqui: dose errada mata.' }; } },

  { k: 'silo', ic: 'box', t: 'Silagem para a seca', s: 'Quantas toneladas, que tamanho de silo e quanto plantar',
    campos: () => [QUEM('n', ''), { k: 'n', t: 'Cabeças', ini: '' }, { k: 'c', t: 'Silagem por cabeça por dia (kg)', ini: 30, nota: 'O comum é de 25 a 35' }, { k: 'd', t: 'Dias de trato', ini: 120 }, { k: 'pe', t: 'Perdas (%)', ini: 15 }, { k: 'de', t: 'Tipo de silo', op: [['650', 'Trincheira'], ['400', 'De superfície']], ini: '650' }, { k: 'l', t: 'Largura do silo (m)', ini: 4 }, { k: 'h', t: 'Altura (m)', ini: 1.5 }, { k: 'pr', t: 'Colhe quantas toneladas por hectare', ini: 40 }],
    conta: v => { if (!v.n || !v.c || !v.d || v.pe >= 100) return falta('Diga quantas cabeças vão comer e por quantos dias.'); const dia = v.n * v.c, t = dia * v.d / (1 - v.pe / 100), m3 = t / num(v.de), face = v.l * v.h, comp = face ? m3 / face : 0, fatia = face ? dia / (1 - v.pe / 100) / num(v.de) / face * 100 : 0;
      return { linhas: [['Precisa guardar', `${nf(t / 1000, 1)} toneladas`, 'forte'], ['Espaço', `${nf(m3, 0)} m³`], face ? [`Silo de ${nf(v.l)} m por ${nf(v.h)} m`, `${nf(comp, 1)} m de comprimento`] : null, face ? ['Tira por dia uma fatia de', `${nf(fatia, 0)} cm`, fatia < 30 ? 'ruim' : 'bom'] : null, v.pr ? ['Plantar', `${nf(t / 1000 / v.pr, 1)} hectares`, 'forte'] : null],
        nota: face && fatia < 30 ? 'O certo é tirar pelo menos 30 cm por dia, para a silagem não estragar na frente. Faça o silo mais estreito ou mais baixo.' : 'Tire a fatia inteira todo dia e feche bem a lona.' }; } },

  { k: 'agua', ic: 'drop', t: 'Água para o gado', s: 'Quantos litros por dia e que tamanho de caixa',
    campos: () => [QUEM('n', 'p'), { k: 'n', t: 'Cabeças', ini: '' }, { k: 'p', t: 'Peso médio (kg)', ini: 450 }, { k: 'c', t: 'Quanto bebe por dia (% do peso)', ini: 10, nota: 'Com muito calor, bebe mais' }, { k: 'd', t: 'Reserva na caixa (dias)', ini: 2 }],
    conta: v => { if (!v.n || !v.p || !v.c) return falta('Diga quantas cabeças são e o peso médio.'); const um = v.p * v.c / 100, t = um * v.n; return { linhas: [['Um animal bebe', `${nf(um, 0)} litros por dia`], ['Todos juntos', `${nf(t, 0)} litros por dia`, 'forte'], v.d ? [`Caixa para ${nDias(v.d)}`, `${nf(t * v.d, 0)} litros`, 'forte'] : null], nota: 'Vaca dando leite bebe bem mais. Bebedouro longe faz o gado beber menos e ganhar menos peso.' }; } },

  { k: 'semente', ic: 'sprout', t: 'Semente de capim', s: 'Quantos quilos comprar, pelo valor cultural do saco',
    campos: () => [{ k: 'a', t: 'Área (hectares)', ini: '' }, { k: 'sv', t: 'Semente pura viável por hectare (kg)', ini: 4, nota: 'Pergunte ao agrônomo: muda com o capim' }, { k: 'vc', t: 'Valor cultural, VC (%)', ini: '', nota: 'Está escrito no saco' }, { k: 'sc', t: 'Quilos por saco', ini: 10 }, { k: 'pr', t: 'Preço do saco (R$)', ini: '' }],
    conta: v => { if (!v.a || !v.sv || !v.vc || v.vc > 100) return falta('Preencha a área e o valor cultural, que vem escrito no saco.'); const ha = v.sv / (v.vc / 100), t = ha * v.a, s = v.sc ? Math.ceil(t / v.sc - 1e-9) : 0;
      return { linhas: [['Por hectare', kg(ha, 1), 'forte'], ['No total', kg(t, 1)], s ? ['Comprar', `${qtos(s, 'saco', 'sacos')} de ${kg(v.sc)}`, 'forte'] : null, s && v.pr ? ['Custo', `${fmt(s * v.pr)} (${fmt(s * v.pr / v.a)} por hectare)`] : null], nota: 'Para comparar duas marcas, divida o preço do quilo pelo VC. Saco barato com VC baixo sai caro.' }; } },

  { k: 'adubo', ic: 'sprout', t: 'Adubo', s: 'Da recomendação do agrônomo para os sacos',
    campos: () => [{ k: 'a', t: 'Área (hectares)', ini: '' }, { k: 'q', t: 'Recomendação (kg do nutriente por hectare)', ini: 50, nota: 'Vem da análise do solo' }, { k: 'te', t: 'Quanto o adubo tem dele (%)', ini: 45, nota: 'Ureia tem 45% de nitrogênio' }, { k: 'sc', t: 'Quilos por saco', ini: 50 }, { k: 'pr', t: 'Preço do saco (R$)', ini: '' }],
    conta: v => { if (!v.a || !v.q || !v.te || v.te > 100) return falta('Preencha a área, a recomendação e quanto o adubo tem do nutriente.'); const ha = v.q / (v.te / 100), t = ha * v.a, s = v.sc ? Math.ceil(t / v.sc - 1e-9) : 0; return { linhas: [['Adubo por hectare', kg(ha, 1), 'forte'], ['No total', kg(t)], s ? ['Comprar', `${qtos(s, 'saco', 'sacos')} de ${kg(v.sc)}`, 'forte'] : null, s && v.pr ? ['Custo', `${fmt(s * v.pr)} (${fmt(s * v.pr / v.a)} por hectare)`] : null, v.pr && v.sc ? ['Cada quilo do nutriente sai a', fmt(v.pr / v.sc / (v.te / 100))] : null] }; } },

  { k: 'prazo', ic: 'calendar', t: 'À vista ou a prazo', s: 'O juro que está escondido no preço',
    campos: () => [{ k: 'v', t: 'Preço à vista (R$)', ini: '' }, { k: 'p', t: 'Preço a prazo (R$)', ini: '' }, { k: 'd', t: 'Dias para pagar', ini: 30 }],
    conta: v => { if (!v.v || !v.p || !v.d) return falta('Ponha os dois preços e em quantos dias você paga.'); if (v.p <= v.v) return { linhas: [['Diferença', fmt(v.v - v.p)], ['Juro por mês', 'nenhum', 'bom']], nota: 'A prazo custa o mesmo ou menos: compre a prazo.' }; const m = (Math.pow(v.p / v.v, 30 / v.d) - 1) * 100;
      return { linhas: [['Paga a mais', fmt(v.p - v.v)], ['Juro por mês', pct(m, 2), 'forte'], ['Juro por ano', pct((Math.pow(1 + m / 100, 12) - 1) * 100, 1)]], nota: 'Compare com o juro do banco e com o que o seu dinheiro rende guardado. Vale para um pagamento só, não para parcelas.' }; } },

  { k: 'medida', ic: 'refresh', t: 'Trocar medidas', s: 'Alqueire, hectare, arroba, saco e preço do quilo',
    campos: () => [{ k: 'x', t: 'Quanto', ini: 1 }, { k: 'u', t: 'De quê', op: Object.entries(MEDIDAS).map(([k, m]) => [k, m.t]), ini: 'pau' }, ...(1 ? [{ k: 'r', t: 'Rendimento de carcaça (%)', ini: r1(Lida.rendimento() * 100), se: v => MEDIDAS[v.u].g === 'preco' }] : [])],
    conta: v => { const m = MEDIDAS[v.u]; if (!v.x || !m) return falta('Digite um número.'); if (m.g === 'preco') { if (!v.r) return falta('Digite o rendimento.'); const f = v.r / 100 / 15; return { linhas: [v.u === 'rsa' ? ['O quilo do boi vivo sai a', fmt(v.x * f), 'forte'] : ['A arroba sai a', fmt(v.x / f), 'forte']], nota: 'A arroba do frigorífico é de 15 kg de carcaça, não de boi vivo.' }; }
      const base = v.x * m.v; return { linhas: Object.entries(MEDIDAS).filter(([k, o]) => o.g === m.g && k !== v.u).map(([, o]) => { const y = base / o.v; return [o.t, nf(y, y >= 100 ? 0 : y >= 1 ? 2 : 4)]; }), nota: m.g === 'area' ? 'O alqueire muda de tamanho conforme o estado. Na dúvida, olhe a escritura em hectares.' : '' }; } },
];
const MEDIDAS = { ha: { t: 'Hectares', g: 'area', v: 1e4 }, m2: { t: 'Metros quadrados', g: 'area', v: 1 }, pau: { t: 'Alqueires paulistas', g: 'area', v: 24200 }, min: { t: 'Alqueires mineiros ou goianos', g: 'area', v: 48400 }, bai: { t: 'Alqueires baianos', g: 'area', v: 96800 }, nor: { t: 'Alqueires do Norte', g: 'area', v: 27225 }, tar: { t: 'Tarefas baianas', g: 'area', v: 4356 }, acr: { t: 'Acres', g: 'area', v: 4046.86 },
  arr: { t: 'Arrobas (15 kg)', g: 'peso', v: 15 }, kg: { t: 'Quilos', g: 'peso', v: 1 }, sac: { t: 'Sacos de 60 kg', g: 'peso', v: 60 }, ton: { t: 'Toneladas', g: 'peso', v: 1000 }, rsa: { t: 'Reais por arroba', g: 'preco' }, rsk: { t: 'Reais por quilo vivo', g: 'preco' } };
const falta = t => ({ falta: t });

// ── Tela ──────────────────────────────────────────────────────────────────────
const DO_CAMPO = ['dose', 'capim', 'sal', 'agua', 'medida'], minhas = () => noCampo() ? CONTAS.filter(c => DO_CAMPO.includes(c.k)) : CONTAS;
let aberta = '', guardado = {};   // o que foi digitado fica até fechar o programa
const conta = () => minhas().find(c => c.k === aberta);
window.abrirConta = k => { aberta = minhas().some(c => c.k === k) ? k : ''; navigate('calc'); };
const valores = c => { const v = {}; c.lista.forEach(f => { const x = vale(f.k); v[f.k] = f.op || f.txt ? x.trim() : Math.max(0, num(x)); }); return v; };
window.renderCalc = function () {
  const c = conta();
  $('topbar-actions').innerHTML = c ? `<button class="btn btn-secondary" onclick="abrirConta('')">${ic('calculator', 16)} Todas as contas</button><button class="btn btn-secondary" onclick="imprimirConta()">${ic('print', 16)} Imprimir</button>` : '';
  if (!c) { $('content').innerHTML = `<div class="text-sm mb-16" style="line-height:1.6">Faça a conta antes de comprar. O que o programa já sabe da sua fazenda vem preenchido. Nada aqui é gravado.</div><div class="cl-grade">${minhas().map(x => `<button class="card card-hover cl-cartao" onclick="abrirConta('${x.k}')"><span class="cl-ic">${ic(x.ic, 24)}</span><span><b>${x.t}</b><small>${x.s}</small></span></button>`).join('')}</div>`; return; }
  c.lista = c.campos(); const g = guardado[c.k] || {}, ini = f => f.k in g ? g[f.k] : f.ini;
  $('content').innerHTML = `<div class="cl-dois"><div class="card"><div class="section-title mb-14">${ic(c.ic, 18)} ${c.t}</div><div class="cl-campos${c.tres ? ' tres' : ''}">${c.lista.map(f => { const op = f.op ? typeof f.op === 'function' ? f.op() : f.op : null, id = 'cl-' + f.k, v = ini(f);
    return `<div class="form-group" id="${id}-w"><label class="label" for="${id}">${f.t}</label>${op ? `<select id="${id}" onchange="mudouConta('${f.k}')">${op.map(([k, n]) => `<option value="${escAttr(k)}"${String(v) === String(k) ? ' selected' : ''}>${escHtml(n)}</option>`).join('')}</select>` : `<input id="${id}" ${f.txt ? 'maxlength="40"' : 'type="number" step="any" min="0" inputmode="decimal"'} value="${escAttr(v === undefined ? '' : v)}" oninput="mudouConta()">`}${f.nota ? `<div class="text-xs text-muted mt-4">${f.nota}</div>` : ''}</div>`; }).join('')}</div></div><div class="card cl-res" id="cl-res" aria-live="polite"></div></div>`;
  refazConta();
};
window.mudouConta = function (k) { const c = conta(); if (!c) return; const f = k && c.lista.find(x => x.k === k); if (f && f.ao) Object.entries(f.ao(vale(k))).forEach(([x, v]) => { if ($('cl-' + x)) $('cl-' + x).value = v; }); refazConta(); };
const resposta = (c, v) => { const r = c.conta(v); return r.falta || !r.linhas ? { falta: r.falta || 'Preencha os campos.' } : { ...r, linhas: r.linhas.filter(Boolean) }; };
function refazConta() {
  const c = conta(), v = valores(c); guardado[c.k] = Object.fromEntries(c.lista.map(f => [f.k, vale(f.k)])); c.lista.filter(f => f.se).forEach(f => { $(`cl-${f.k}-w`).style.display = f.se(v) ? '' : 'none'; }); const r = resposta(c, v), COR = { bom: 'var(--accent-l)', ruim: 'var(--danger)', forte: 'var(--text)' };
  $('cl-res').innerHTML = r.falta ? `<div class="text-sm text-muted" style="line-height:1.6">${escHtml(r.falta)}</div>` : `<div class="cl-linhas">${r.linhas.map(([t, x, d]) => `<div class="${d ? 'cl-forte' : ''}"><span>${escHtml(t)}</span><b${d ? ` style="color:${COR[d]}"` : ''}>${escHtml(x)}</b></div>`).join('')}</div>${r.nota ? `<div class="text-xs text-muted mt-14" style="line-height:1.6">${escHtml(r.nota)}</div>` : ''}${r.tabela ? `<div class="label mt-16 mb-6">${r.tabela.t}</div><div style="max-height:340px;overflow:auto"><table><thead><tr>${r.tabela.cab.map(x => `<th>${escHtml(x)}</th>`).join('')}</tr></thead><tbody>${r.tabela.linhas.slice(0, 300).map(l => `<tr>${l.map(x => `<td>${escHtml(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`;
}
window.imprimirConta = function () {
  const c = conta(), v = valores(c), r = resposta(c, v); if (r.falta) { toast('Preencha a conta antes de imprimir.', 'error'); return; }
  const linhas = c.lista.filter(f => (!f.se || f.se(v)) && vale(f.k) !== '').map(f => [f.t, f.op ? ($('cl-' + f.k).selectedOptions[0] || {}).textContent || '' : f.txt ? vale(f.k) : nf(num(vale(f.k)))]), tb = l => `<table><tbody>${l.map(([a, b, d]) => `<tr><td>${escHtml(a)}</td><td>${d ? '<b>' : ''}${escHtml(b)}${d ? '</b>' : ''}</td></tr>`).join('')}</tbody></table>`;
  Lida.folha(c.t, `${tb(r.linhas)}<h3>Com estes números</h3>${tb(linhas)}${r.tabela ? `<h3>${r.tabela.t}</h3><table><thead><tr>${r.tabela.cab.map(x => `<th>${escHtml(x)}</th>`).join('')}</tr></thead><tbody>${r.tabela.linhas.map(l => `<tr>${l.map(x => `<td>${escHtml(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}${r.nota ? `<p>${escHtml(r.nota)}</p>` : ''}`);
};
Lida.contas = CONTAS.map(c => c.k);
Lida.conta = (k, v) => { const c = CONTAS.find(x => x.k === k), t = {}; c.campos().forEach(f => { t[f.k] = f.k in v ? v[f.k] : f.op || f.txt ? f.ini : num(f.ini); }); return resposta(c, t); };   // para os testes
})();

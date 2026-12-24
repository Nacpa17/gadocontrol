// ── AJUDA (6.6) ────────────────────────────────────────────────────────────────
// Um painel do lado direito, que fica aberto enquanto a pessoa usa a tela: dá para ler o passo e tocar ao mesmo tempo.
//   · Escreveu: a busca acha na hora as partes do manual (manual.js), sem internet.
//   · Perguntou: a resposta vem de uma inteligência artificial, com base no mesmo manual, pelo servidor do dono.
//   · Não resolveu: o recado vai para o Eduardo, e a resposta dele chega neste mesmo painel.
// Abre pelo botão Ajuda do menu, pela tecla F1 e pelas telas de entrada.
(() => {
  // No celular saem as partes que só valem no computador (marcadas com pc no texto do manual), e o capítulo do celular vem na frente.
  const NO_CELULAR = 9, semPC = b => { let fora = false; return b.filter(x => { if (x[0] === 'h') fora = x[3] === 'pc'; return !fora; }); };
  const M = !CELULAR ? window.MANUAL || [] : (l => [...l.filter(s => s.c === NO_CELULAR), ...l.filter(s => s.c !== NO_CELULAR)])((window.MANUAL || []).filter(s => s.so !== 'pc').map(s => ({ ...s, b: semPC(s.b) })));
  const PONTOS = new Map();   // ponto = um assunto do manual ou um subtítulo dele
  M.forEach(s => { PONTOS.set(s.id, { id: s.id, s, t: s.t, b: [] }); let p = PONTOS.get(s.id); s.b.forEach(b => { if (b[0] === 'h') { p = { id: b[1], s, t: b[2], b: [] }; PONTOS.set(b[1], p); } else p.b.push(b); }); });
  const CAPITULOS = ['', 'Começar', 'Rebanho', 'Modo Campo', 'Dinheiro', 'Fazenda', 'Documentos', 'Celular, webcam, balança e brinco', 'Configurações e segurança dos dados', 'No celular', 'Planos, problemas e palavras'];

  // ── Texto do manual → tela ────────────────────────────────────────────────────
  const linha = t => escHtml(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[\[([a-z0-9-]+)\|([^\]]+)\]\]/g, (m, i, x) => (PONTOS.has(i) ? `<button type="button" class="aj-link" data-a="ler" data-v="${i}">${x}</button>` : x))
    .replace(/:([a-zA-Z]+):/g, (m, n) => typeof ICONS !== 'undefined' && ICONS[n] ? `<span class="aj-ic">${ic(n, 15)}</span>` : m);
  const itens = l => l.map(x => { const [a, ...b] = x.split('\n'); return `<li>${linha(a)}${b.length ? `<ul>${b.map(y => `<li>${linha(y)}</li>`).join('')}</ul>` : ''}</li>`; }).join('');
  function bloco(b) {
    if (b[0] === 'h') return `<h4 id="aj-p-${b[1]}">${linha(b[2])}</h4>`;
    if (b[0] === 'p') return `<p>${linha(b[1])}</p>`;
    if (b[0] === 'a' || b[0] === 'd') return `<p class="aj-aviso${b[0] === 'a' ? ' forte' : ''}">${linha(b[1])}</p>`;
    if (b[0] === 'ol' || b[0] === 'ul') return `<${b[0]}>${itens(b[1])}</${b[0]}>`;
    const duas = b[1].length === 2;   // tabela de duas colunas vira lista de "o quê" e "como": cabe no painel
    return duas ? `<dl>${b[2].map(r => `<dt>${linha(r[0])}</dt><dd>${linha(r[1])}</dd>`).join('')}</dl>`
      : `<div class="aj-tab"><table><thead><tr>${b[1].map(c => `<th>${linha(c)}</th>`).join('')}</tr></thead><tbody>${b[2].map(r => `<tr>${r.map(c => `<td>${linha(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  // Resposta da IA ou do Eduardo: parágrafos, passos numerados e listas. Sem link e sem código.
  function resposta(t) {
    const o = []; let l = null, tipo = '';
    const fecha = () => { if (l) o.push(`<${tipo}>${l.map(x => `<li>${x}</li>`).join('')}</${tipo}>`); l = null; };
    const forte = x => escHtml(x).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*\*/g, '');
    String(t).split('\n').forEach(x => { x = x.trim(); if (!x) return; const n = /^\d{1,2}[.)]\s+(.*)/.exec(x), u = !n && /^[-•*]\s+(.*)/.exec(x), k = n ? 'ol' : u ? 'ul' : ''; if (k !== tipo || !k) fecha(); tipo = k; if (k) (l = l || []).push(forte((n || u)[1])); else o.push(`<p>${forte(x)}</p>`); });
    fecha(); return o.join('');
  }

  // ── Busca no manual, sem internet ─────────────────────────────────────────────
  // Compara o começo das palavras (vacina, vacinar, vacinação), aceita uma letra trocada e conhece outros nomes das coisas.
  const PARADAS = new Set('a o e de da do das dos em no na nos nas um uma uns umas para pra pro por com sem que se ao aos as os eu meu minha meus minhas me ele ela isso este esta esse essa como faco fazer faz fiz posso pode quero queria preciso onde qual quais quando quanto quantos tem ter tenho ser estou foi vai vou nao sim mais muito ja la ai aqui so ou mas eh e programa gadocontrol sistema favor obrigado bom dia tarde noite oi ola gostaria saber consigo conseguir funciona funcionam funcionar funcionando da dar coloco colocar por ponho boto botar usar uso'.split(' '));
  const OUTROS = {
    remedio: 'medicamento tratamento vacina', medicamento: 'remedio tratamento', vermifugo: 'vacina remedio', injecao: 'vacina aplicacao tratamento', dose: 'vacina aplicacao', vencida: 'vencida', antibiotico: 'tratamento remedio', doente: 'tratamento remedio', mastite: 'tratamento remedio', mamite: 'tratamento remedio', bicheira: 'tratamento remedio', diarreia: 'tratamento remedio', tristeza: 'tratamento remedio', bula: 'dose carencia', ml: 'dose', frasco: 'dose', tratar: 'tratamento remedio', tratei: 'trato cocho',
    apagar: 'excluir', deletar: 'excluir', tirar: 'excluir', remover: 'excluir', eliminar: 'excluir', alterar: 'corrigir mudar', editar: 'corrigir', arrumar: 'corrigir', consertar: 'corrigir manutencao', errado: 'corrigir', errada: 'corrigir', errei: 'corrigir desfazer', desfazer: 'corrigir restaurar',
    sumiu: 'sumido aparece problemas', sumiram: 'sumido aparece problemas', roubo: 'sumiu furto', roubaram: 'sumiu furto', roubado: 'sumiu furto', furto: 'sumiu boletim', furtaram: 'sumiu furto', ladrao: 'sumiu furto', policia: 'sumiu boletim', faltando: 'contar faltou', faltou: 'contar', falta: 'contar', contagem: 'contar', conferir: 'contar', perdi: 'restaurar backup', recuperar: 'restaurar backup', voltar: 'restaurar desfazer',
    nasceu: 'parto bezerro', nascimento: 'parto cria', pariu: 'parto', parir: 'parto', parida: 'parto', cria: 'bezerro parto', bezerro: 'parto cria', gemeos: 'parto', morreu: 'obito', morte: 'obito', morrer: 'obito', morto: 'obito', morta: 'obito', baixa: 'obito',
    peso: 'pesagem pesar', engordar: 'gmd ganho pesagens', ganhou: 'gmd ganho', arrobas: 'arroba', balanca: 'equipamento', chip: 'eid eletronico', leitor: 'brinco eletronico balanca', bastao: 'brinco eletronico leitor', numero: 'brinco',
    celular: 'aparelho', telefone: 'contatos', telefones: 'contatos', ligar: 'contatos equipamento', camera: 'webcam foto', imagem: 'foto', iphone: 'celular', android: 'celular', notebook: 'computador', pc: 'computador', maquina: 'computador manutencao',
    trocar: 'mudar', transferir: 'exportar importar', passar: 'transferir mover', levar: 'transferir', migrar: 'transferir importar', pendrive: 'backup exportar', copia: 'backup', nuvem: 'backup internet', formatar: 'transferir backup', formatei: 'restaurar transferir', quebrou: 'restaurar transferir',
    senha: 'escritorio', esqueci: 'senha', bloquear: 'senha', pagar: 'assinar contas pagamento', pago: 'pagamento', paguei: 'pagamento atualizar assinar', pagamento: 'assinar', boleto: 'assinar pagamento', pix: 'assinar pagamento', cartao: 'assinar pagamento', custa: 'preco planos assinar', caro: 'planos', valor: 'preco', preco: 'planos', mensalidade: 'pagamento assinar', assinatura: 'assinar', contratar: 'assinar', comprar: 'assinar', renovar: 'assinar licenca', reembolso: 'cancelar',
    venceu: 'licenca vence', vencer: 'licenca vence', expirou: 'licenca vence', acabou: 'teste vence', bloqueado: 'cadeado vence', cadeado: 'plano', limite: 'plano animais',
    travou: 'lenta problemas', travando: 'lenta animacoes', lento: 'lenta animacoes', devagar: 'lenta animacoes', abre: 'abrir problemas', branca: 'abrir', preta: 'abrir', erro: 'problemas', defeito: 'problemas', virus: 'aviso windows', antivirus: 'aviso windows', smartscreen: 'aviso windows',
    excel: 'planilha importar', lista: 'planilha relatorio', imprimir: 'pdf impressora relatorio', impressora: 'imprimir', pdf: 'imprimir', etiqueta: 'qr',
    lote: 'grupo', piquete: 'pasto pastos area', potreiro: 'pasto pastos', invernada: 'pasto pastos', mangueira: 'campo pesagem', curral: 'campo pesagem rapida', mudar: 'corrigir trocar', lotacao: 'pasto ua', capacidade: 'pasto ua',
    inseminar: 'inseminacao cobertura', inseminei: 'inseminacao cobertura', cobrir: 'cobertura', cobriu: 'cobertura', cruzar: 'cobertura', cio: 'cobertura', prenha: 'prenhez gestacao', prenhe: 'prenhez gestacao', gravida: 'prenhez gestacao', emprenhou: 'prenhez gestacao', toque: 'prenhez', ultrassom: 'prenhez', aborto: 'aborto', touro: 'reprodutor', reprodutor: 'touro', semen: 'inseminacao', desmamar: 'desmame', desmamou: 'desmame', apartar: 'desmame mover', solteira: 'vazia',
    frigorifico: 'vender abate arroba', caminhao: 'embarque gta', motorista: 'embarque gta', embarcar: 'embarque', embarque: 'lista caminhao', abater: 'abate', abateu: 'abate', carcaca: 'abate rendimento', rendimento: 'carcaca abate', china: 'boi meses', segurar: 'hora vender', engorda: 'lotes vender gmd', atrasado: 'atras ganho', venda: 'vender', vendi: 'vender', vendido: 'vender', leilao: 'vender', comprei: 'novo cadastrar despesa estoque', compra: 'despesa cadastrar estoque', gasto: 'despesa', gastei: 'despesa', conta: 'contas', divida: 'contas pagar', fiado: 'contas receber', lucro: 'dre resultado', prejuizo: 'dre resultado', sobrou: 'dre resultado', imposto: 'funrural livro', contador: 'livro dre', receita: 'despesa livro',
    salario: 'funcionario diaria', peao: 'funcionario', vaqueiro: 'funcionario campo', diarista: 'funcionario diaria', folga: 'escala', folgar: 'escala folga', ferias: 'escala', feriado: 'escala folga', '5x2': 'escala folgas', '6x1': 'escala folgas', racao: 'estoque trato', sal: 'estoque trato', diesel: 'estoque', combustivel: 'estoque despesa', validade: 'estoque vence', cocho: 'trato', comida: 'trato racao', dieta: 'trato racao', silagem: 'trato estoque', tratador: 'trato folha', tarefa: 'fazer', lembrete: 'tarefas anotacao', lembrar: 'tarefas anotacao', servico: 'tarefas diaria', combinar: 'tarefas', trator: 'manutencao patrimonio', oleo: 'manutencao', ferramenta: 'patrimonio emprestar', emprestei: 'emprestar',
    defesa: 'declaracao gta', indea: 'declaracao gta', iagro: 'declaracao gta', ima: 'declaracao gta', adapar: 'declaracao gta', adepara: 'declaracao gta', idaron: 'declaracao gta', agrodefesa: 'declaracao gta', gedave: 'declaracao', guia: 'gta', sisbov: 'brinco oficial', pnib: 'brinco oficial', rastreabilidade: 'brinco oficial', rastrear: 'brinco oficial', oficial: 'brinco', nfe: 'nota fiscal', nf: 'nota fiscal', nota: 'fiscal', fiscal: 'nota', ibs: 'nota fiscal imposto', cbs: 'nota fiscal imposto', reforma: 'nota fiscal imposto', menu: 'telas', esconder: 'telas menu', historia: 'ficha', historico: 'ficha historia pesagens', papel: 'fichas curral', planilhinha: 'fichas curral', aftosa: 'vacina', brucelose: 'vacina',
    letra: 'fonte aparencia', letras: 'fonte aparencia', pequena: 'fonte', pequeno: 'fonte', enxergar: 'fonte aparencia', escuro: 'tema', claro: 'tema', cor: 'cores', zerar: 'apagar exemplos', exemplo: 'exemplos apagar', exemplos: 'apagar', comecar: 'primeiro', inicio: 'primeiro', cadastrar: 'novo', cadastro: 'cadastrar', criar: 'cadastrar novo', querer: 'restaurar desfazer', lancar: 'registrar', registrar: 'lancar', marcar: 'registrar', anotar: 'registrar anotacao',
    instalar: 'zip', baixar: 'instalar zip', atualizar: 'versao', versao: 'atualizar', atualizacao: 'versao atualizar', dinheiro: 'financeiro', ordenha: 'leite', leite: 'ordenha', litros: 'leite ordenha', pluviometro: 'chuva', choveu: 'chuva', dois: 'dois outro', duas: 'outras', fazendas: 'propriedades', sitio: 'propriedades', cavalo: 'outros', egua: 'outros', porco: 'outros', ovelha: 'outros', cabra: 'outros', galinha: 'outros', cachorro: 'outros', falar: 'contato', suporte: 'contato', atendimento: 'contato', whatsapp: 'cartaz contato', contato: 'falar',
    // 6.9
    clima: 'previsao tempo', chover: 'previsao chuva', chove: 'previsao chuva', temporal: 'previsao raio', raio: 'previsao', geada: 'previsao frio', meteorologia: 'previsao', calculo: 'calculadoras conta', calcular: 'calculadoras conta', calculadora: 'calculadoras', alqueire: 'medidas hectare', hectare: 'medidas area', silo: 'silagem', proteina: 'racao misturar', misturar: 'racao', adubar: 'adubo', juro: 'prazo vista', juros: 'prazo vista',
    satelite: 'mapa foto', desenhar: 'mapa desenho', google: 'mapa', arrendar: 'aluguel pasto', arrendamento: 'aluguel', alugar: 'aluguel', terceiros: 'aluguel', vizinho: 'aluguel contatos', boitel: 'aluguel pasto', anuncio: 'cartaz', anunciar: 'cartaz vender', divulgar: 'cartaz', propaganda: 'cartaz', panfleto: 'cartaz',
    danfe: 'nota xml', fornecedor: 'contatos contas nota mercado', loja: 'mercado', lojas: 'mercado', agropecuaria: 'mercado contatos', secar: 'secagem leite', lactacao: 'leite dias', tanque: 'leite ordenha', credito: 'banco pasta', emprestimo: 'banco pasta', financiamento: 'banco pasta', financiar: 'banco pasta', pronaf: 'banco', custeio: 'banco', gerente: 'banco', objetivo: 'metas', meta: 'metas', fechamento: 'resumo mes', avo: 'arvore familia', pai: 'arvore familia', pedigree: 'arvore familia', genealogia: 'arvore familia', parente: 'arvore familia', irmao: 'arvore familia'
  };
  const liso = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/@/g, ' arroba ');
  const palavras = t => liso(t).match(/[a-z0-9]+/g) || [];
  const FIM1 = /(?:amentos?|imentos?|acoes|icoes|acao|icao|adores?|agens?|agem|aram|eram|iram|ando|endo|indo|adas?|ados?|idas?|idos?|oes|aes|ais|eis|ar|er|ir|ou|ei|eu|iu)$/, FIM2 = /(?:as|es|os|a|e|o|s)$/;
  const raizDe = p => { if (p.startsWith('animac')) return 'mexe';   // animações não são animais
    p = p.replace(/z/g, 's').replace(/ss/g, 's').replace(/k/g, 'c').replace(/y/g, 'i'); if (p.length < 4 || /\d/.test(p)) return p; let r = p.replace(FIM1, ''); if (r.length < 3) r = p.replace(FIM2, ''); if (r === p) r = p.replace(FIM2, ''); return r.length < 3 ? p : r; };
  function distancia(a, b, max) { if (Math.abs(a.length - b.length) > max) return 9; let v = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); v = n; } return v[b.length]; }
  function parecida(a, b) {   // 1 = a mesma raiz; 0 = nada a ver
    if (a === b) return 1; const m = Math.min(a.length, b.length), g = Math.max(a.length, b.length);
    if (m >= 4 && (a.startsWith(b) || b.startsWith(a)) && m / g >= .6) return .55 + .35 * m / g;
    if (m >= 5 && a[0] === b[0] && distancia(a, b, 1) <= 1) return .7; if (m >= 8 && distancia(a, b, 2) <= 2) return .55; return 0;
  }
  // Palavras que estão em quase todo assunto ajudam pouco a escolher.
  const FRACAS = new Set('vaca boi gado animal bovino rebanho fazenda cadastrar criar registrar marcar tela lista'.split(' ').map(raizDe));
  const OUTROS_R = new Map(); Object.keys(OUTROS).forEach(k => { const r = raizDe(k), a = OUTROS_R.get(r) || new Set(); OUTROS[k].split(' ').forEach(y => a.add(y)); OUTROS_R.set(r, a); });
  function outrosDe(x) { if (OUTROS[x]) return new Set([...OUTROS[x].split(' '), ...OUTROS_R.get(raizDe(x))]); const r = raizDe(x), a = OUTROS_R.get(r); if (a) return a; let m = null, v = .79; OUTROS_R.forEach((b, k) => { const n = k.length >= 5 ? parecida(r, k) : 0; if (n > v) { v = n; m = b; } }); return m || []; }
  const semMarca = t => t.replace(/\*\*/g, '').replace(/\[\[[^|]*\|([^\]]+)\]\]/g, '$1').replace(/:[a-zA-Z]+:/g, '');
  const textoDe = b => (b[0] === 'ol' || b[0] === 'ul' ? b[1] : b[0] === 'tb' ? b[2].map(r => r.join(': ')) : [b[1]]).map(semMarca);
  let indice = null;
  function montarIndice() {
    const df = new Map(), lista = [...PONTOS.values()].map(p => {
      const c = new Map(), soma = (t, peso, campo) => palavras(t).forEach(x => { if (PARADAS.has(x)) return; const r = raizDe(x), o = c.get(r) || { t: 0, m: 0, b: 0 }; o[campo] += peso; c.set(r, o); });
      soma(p.t, 1, 't'); soma(p.s.t + ' ' + (p.s.onde || ''), 1, 'm'); const frases = p.b.flatMap(textoDe); frases.forEach(f => soma(f, 1, 'b')); c.forEach((_, r) => df.set(r, (df.get(r) || 0) + 1)); return { p, c, frases };
    });
    indice = { lista, df, raizes: [...df.keys()], donos: new Map(M.filter(s => !s.id.includes('-')).map(s => [raizDe(s.id), s.id])) };
  }
  function buscar(q, max = 6) {
    if (!indice) montarIndice(); const ps = palavras(q).filter(x => !PARADAS.has(x)).slice(0, 12); if (!ps.length) return [];
    const donos = new Set(); ps.map(raizDe).forEach(r => indice.donos.forEach((id, k) => { if (parecida(r, k) >= .8) donos.add(id); }));   // "funciona no celular?": o assunto que se chama celular vale mais
    const N = indice.lista.length, alvo = new Map();   // raiz do manual -> quanto vale para esta busca
    ps.forEach((x, i) => { const junta = (w, peso) => { const r = raizDe(w); indice.raizes.forEach(k => { const s = parecida(r, k) * peso; if (s > 0) { const o = alvo.get(k) || {}; o[i] = Math.max(o[i] || 0, s); alvo.set(k, o); } }); }; const r0 = raizDe(x), fraca = FRACAS.has(r0) ? .4 : 1; junta(x, fraca); const peso = indice.df.has(r0) ? .62 : .95; outrosDe(x).forEach(y => junta(y, peso)); });   // palavra que o manual não usa: valem os outros nomes dela
    const notas = indice.lista.map(u => {
      const por = {}; alvo.forEach((o, k) => { const c = u.c.get(k); if (!c) return; const idf = Math.log(1 + N / indice.df.get(k)), base = (c.t ? 5 : 0) + (c.m ? 2 : 0) + 2 * c.b / (c.b + 1.5); for (const i in o) por[i] = Math.max(por[i] || 0, o[i] * idf * base); });
      const v = Object.values(por); return { u, n: v.reduce((a, b) => a + b, 0) * (.55 + .45 * v.length / ps.length) * (donos.has(u.p.id) ? 1.4 : 1) };
    }).filter(x => x.n > 1.1).sort((a, b) => b.n - a.n);
    const vistos = {}, r = []; for (const x of notas) { if (r.length >= max || x.n < notas[0].n * .3) break; const k = x.u.p.s.id; if ((vistos[k] = (vistos[k] || 0) + 1) > 2) continue; r.push({ id: x.u.p.id, t: x.u.p.t, de: x.u.p.id === k ? x.u.p.s.onde || CAPITULOS[x.u.p.s.c] : x.u.p.s.t, trecho: trecho(x.u.frases, ps), nota: x.n }); }
    return r;
  }
  function trecho(frases, ps) { const rs = ps.map(raizDe); let m = frases[0] || '', nota = -1; frases.slice(0, 40).forEach((f, i) => { const w = palavras(f).map(raizDe), n = rs.filter(r => w.some(x => parecida(r, x) > .6)).length - i * .01; if (n > nota) { nota = n; m = f; } }); m = m.replace(/\n/g, ' '); return m.length > 116 ? m.slice(0, 113).replace(/\s+\S*$/, '') + '…' : m; }

  // ── O painel ──────────────────────────────────────────────────────────────────
  const TELA_PONTO = {}; M.forEach(s => { if (s.tela && !TELA_PONTO[s.tela]) TELA_PONTO[s.tela] = s.id; });
  Object.assign(TELA_PONTO, { integrations: 'balanca', settings: 'backup' });
  // Cada janela do programa e o assunto dela no manual. O primeiro que combinar com o título vale.
  const JANELAS = [
    // 6.9: contatos, aluguel de pasto, leite, nota fiscal, previsão, mapa, cartaz e fechamento
    [/^ler nota fiscal|^conferir a nota/i, 'ler-nota'], [/^(?:novo|editar) contato/i, 'contatos'], [/^ligar para /i, 'ligar'], [/^aluguel de pasto$|^editar o acerto|^(?:entrou|saiu) gado: /i, 'aluguel-novo'], [/^fechar a conta: /i, 'aluguel-conta'], [/^família de /i, 'arvore'],
    [/^ordenha do dia/i, 'ordenha-dia'], [/^secar a vaca/i, 'vacas-leite'], [/^previsão do tempo/i, 'tempo'], [/^foto da fazenda/i, 'mapa-montar'], [/^mandar para o celular|^texto do anúncio/i, 'cartaz-mandar'], [/^quais animais\?/i, 'cartaz'], [/^resumo do mês/i, 'resumo-mes'], [/^metas da fazenda/i, 'metas'], [/^pasta para o banco/i, 'banco'],
    // 6.8: temperamento, touros, inseminação em lote, toque, compra e Defesa
    [/^(?:anotar|editar) ocorrência/i, 'anotar-ocorrencia'], [/^avaliar o temperamento/i, 'temperamento'], [/^soltar touro|^tirar o touro|^editar a monta/i, 'soltar-touro'], [/^exame andrológico/i, 'exame-touro'],
    [/inseminação em lote$/i, 'iatf-nova'], [/^inseminar: /i, 'iatf-dia'], [/^lançar o toque/i, 'toque'], [/^compra[rs] (?:de )?gado/i, 'comprar'], [/^avisar a defesa/i, 'defesa'],
    // 6.7: a lida
    [/^(?:nova|editar) tarefa/i, 'tarefas--criar-uma-tarefa'], [/^(?:novo|editar) lote$/i, 'lotes--criar-um-lote'], [/^animais do lote|^mudar o lote/i, 'lotes'], [/^faltou |^faltaram /i, 'contar'], [/^sumiu gado/i, 'sumiu'], [/tratamento$/i, 'tratamentos'],
    [/^lista de embarque/i, 'embarque'], [/^ajustar a conta/i, 'ajustar-conta'], [/(?:registrar|editar) abate$/i, 'abates'], [/produto do estoque$/i, 'estoque--cadastrar-um-produto'], [/^(?:corrigir )?(?:comprei|usei)$|^contei: |^histórico: /i, 'estoque--comprei-usei-e-contei'],
    [/^(?:novo|editar) trato$/i, 'trato--cadastrar-o-trato'], [/^tratei: |^corrigir trato: /i, 'trato--todo-dia'], [/^férias$|^regras da escala/i, 'escala'], [/^fichas para o curral/i, 'fichas'], [/^telas do menu/i, 'menu-telas'],
    [/^campo: pesar/i, 'campo-pesar'], [/^campo: confirmar vac/i, 'campo-vacina'], [/^campo: registrar parto/i, 'campo-parto'], [/^campo: novo/i, 'campo-novo'], [/^campo: registrar ób/i, 'campo-obito'], [/^campo: mudar/i, 'campo-outros--mudar-de-pasto'], [/^campo: tirar/i, 'campo-outros--tirar-foto'], [/^campo: ordenha/i, 'campo-outros--ordenha'], [/^campo: registrar chuva/i, 'campo-outros--chuva'], [/^campo: anota/i, 'campo-outros--anotacao'], [/^campo/i, 'campo'],
    [/marcar animais/i, 'saude--marcar-quais-animais-receberam'], [/configurações do rebanho/i, 'config-rebanho'], [/ficha do animal/i, 'ficha'], [/webcam/i, 'webcam'], [/novo bovino|bezerr[oa] d/i, 'novo-bovino'], [/importar rebanho/i, 'importar--importar'], [/aplicação/i, 'saude--registrar-uma-aplicacao'], [/vacina/i, 'saude--cadastrar-uma-vacina-ou-remedio'],
    [/registrar parto/i, 'parto'], [/evento/i, 'cobertura'], [/óbito/i, 'obito'], [/lançamento/i, 'financeiro--lancar-uma-despesa-ou-receita'], [/mover animais/i, 'pastos--mover-o-gado-de-um-pasto-para-outro'], [/novo pasto/i, 'pastos--cadastrar-um-pasto'], [/corrigir pesagem/i, 'pesagens--corrigir-ou-apagar-um-peso'], [/pesagem rápida/i, 'pesagem-rapida'], [/pesagem|histórico de peso/i, 'pesagens--pesar-um-animal'],
    [/marcar touros/i, 'touros'], [/desmame/i, 'desmame'], [/item de patrimônio/i, 'patrimonio--cadastrar-um-item'], [/etiqueta/i, 'patrimonio--etiqueta-com-qr-code'], [/manutenção/i, 'manutencao--cadastrar'], [/chuva/i, 'chuvas'], [/ordenha/i, 'leite'], [/cotação da arroba/i, 'preco--registrar-o-preco'], [/recurso do plano/i, 'planos'], [/anotação/i, 'anotacoes'], [/funcionário/i, 'funcionarios--cadastrar-o-funcionario'], [/diária/i, 'funcionarios--registrar-uma-diaria'],
    [/conta (?:recebida|paga)/i, 'contas--dar-baixa-quando-pagar-ou-receber'], [/conta a /i, 'contas--cadastrar-uma-conta'], [/dados da propriedade/i, 'dados-propriedade'], [/meta orçament/i, 'orcamento'], [/gta/i, 'gta'], [/registrar venda/i, 'vender'], [/conectar equipamento/i, 'balanca--ligar-o-equipamento'], [/foto do celular/i, 'fotos-pro'], [/propriedade/i, 'propriedades'], [/limite do plano/i, 'assinar--quando-chega-ao-limite-de-animais'], [/licença|continuar com|escolher um plano|assin/i, 'assinar'], [/falar com/i, 'contato'], [/filtros do relatório/i, 'relatorios--relatorio-do-rebanho-com-filtros'],
  ];
  const semTag = t => String(t || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  function pontoDe(titulo) {   // janela sem assunto próprio (ex.: "Editar: Mimosa"): vale o da tela que está atrás
    const t = semTag(titulo), j = JANELAS.find(x => x[0].test(t)); if (j) return PONTOS.has(j[1]) ? j[1] : '';
    const p = noPrograma() ? { animals: 'novo-bovino--corrigir-ou-excluir-um-animal', patrimony: 'patrimonio--cadastrar-um-item', pastures: 'pastos--mudar-o-nome-ou-excluir' }[currentPage] || TELA_PONTO[currentPage] : ''; return PONTOS.has(p) ? p : '';
  }
  const janelaAberta = () => { const o = [...document.querySelectorAll('.modal-overlay')].pop(), t = o && o.querySelector('.modal-title > span:first-child'); return t ? t.textContent.trim() : typeof FLOW !== 'undefined' && FLOW ? 'Campo: ' + FLOW.title : ''; };

  let painel = null, volta = [], agora = null, conversa = [], recados = [], novas = 0, ocupada = false, antesDeAbrir = null;
  const noPrograma = () => !!document.getElementById('content');
  const ondeEsta = () => (noPrograma() ? currentPage : '') + '|' + janelaAberta(); let lugar = '';
  const eduardo = 'Eduardo';

  function criar() {
    painel = document.createElement('aside'); painel.id = 'ajuda'; painel.hidden = true; painel.className = 'ajuda'; painel.setAttribute('role', 'complementary'); painel.setAttribute('aria-label', 'Ajuda');
    painel.innerHTML = `
      <div class="aj-topo"><button type="button" class="btn-icon" data-a="voltar" title="Voltar" aria-label="Voltar" hidden><span class="aj-seta">${ic('arrowR', 17)}</span></button>
        <div class="aj-titulo">Ajuda</div>
        <button type="button" class="btn-icon" data-a="fechar" title="Fechar a ajuda" aria-label="Fechar a ajuda">${ic('x', 16)}</button></div>
      <div class="aj-corpo" aria-live="polite" tabindex="-1"></div>
      <form class="aj-pe"><div><textarea rows="1" maxlength="500" placeholder="Escreva a sua dúvida" aria-label="Escreva a sua dúvida" spellcheck="true"></textarea>
        <button class="btn btn-primary" type="submit">Perguntar</button></div><small>Quem responde é uma inteligência artificial. Ela pode errar.</small></form>`;
    painel.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && painel.contains(b)) { e.preventDefault(); acoes[b.dataset.a](b.dataset.v, b); } });
    painel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); } });
    const f = painel.querySelector('form'), q = f.querySelector('textarea');
    f.addEventListener('submit', e => { e.preventDefault(); perguntar(q.value); });
    q.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); perguntar(q.value); } });
    q.addEventListener('input', () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight + 2, 110) + 'px'; const t = q.value.trim(); if (t.length > 2) ver('busca', t, true); else if (agora && agora.v === 'busca') sairDaBusca(); });
    document.body.appendChild(painel);
  }
  const corpo = () => painel.querySelector('.aj-corpo'), caixa = () => painel.querySelector('textarea');

  // Cada vista desenha o corpo do painel; "volta" guarda por onde a pessoa passou.
  const vistas = { inicio, busca, ler, conversa: verConversa, recado, enviado, recados: verRecados, indice: verIndice };
  function ver(v, x, semVoltar) {
    if (agora && !semVoltar && !(agora.v === v && agora.x === x)) volta.push({ ...agora, rolagem: corpo().scrollTop });
    if (v === 'busca' && agora && agora.v !== 'busca') volta.push({ ...agora, rolagem: corpo().scrollTop });
    agora = { v, x }; desenhar();
  }
  function desenhar(rolagem) {
    lugar = ondeEsta();
    const c = corpo(), dentro = painel.contains(document.activeElement); c.innerHTML = vistas[agora.v](agora.x); c.scrollTop = rolagem || 0; painel.querySelector('[data-a="voltar"]').hidden = !volta.length;
    if (agora.v === 'ler' && !rolagem) { const h = c.querySelector('#aj-p-' + agora.x); if (h) { c.scrollTop = h.getBoundingClientRect().top - c.getBoundingClientRect().top - 12; h.classList.add('acende'); } }
    if (agora.v === 'conversa' && !rolagem) { const v = c.querySelector('.aj-vez:last-child'); if (v) c.scrollTop = v.getBoundingClientRect().top - c.getBoundingClientRect().top; }   // a pergunta fica no alto e a resposta se lê do começo
    if (agora.v === 'recado') { const t = c.querySelector('textarea'); if (t) t.focus(); }
    else if (dentro && !painel.contains(document.activeElement)) c.focus({ preventScroll: true });   // o botão tocado sumiu: o teclado continua no painel
    if (c.querySelector('#aj-qr') && typeof desenharQR === 'function') desenharQR(document.getElementById('aj-qr'), CONTATO.link, 104);
  }
  function sairDaBusca() { const u = volta.pop(); if (u) { agora = { v: u.v, x: u.x }; desenhar(u.rolagem); } else { agora = { v: 'inicio' }; desenhar(); } }
  function limparCaixa() { const q = caixa(); q.value = ''; q.style.height = 'auto'; }

  function pontosDaTela() {
    const jan = janelaAberta(), pj = jan && pontoDe(jan);
    if (pj) { const s = PONTOS.get(pj).s, v = [pj, s.id, ...s.b.filter(b => b[0] === 'h').map(b => b[1])]; return { titulo: /^Campo: /.test(jan) ? 'Neste passo a passo' : 'Nesta janela', ids: [...new Set(v)].slice(0, 6) }; }
    if (!noPrograma()) return { titulo: 'Para liberar o programa', ids: ['teste', 'chave', 'sem-internet', 'outro-pc', 'instalar--se-o-programa-nao-abrir'] };
    const id = TELA_PONTO[currentPage], s = id && PONTOS.get(id); if (!s) return { titulo: 'Por onde começar', ids: ['primeiro-dia', 'novo-bovino', 'importar'] };
    if (currentPage === 'dashboard') return { titulo: 'Por onde começar', ids: ['primeiro-dia', 'novo-bovino', 'importar', 'saude--registrar-uma-aplicacao', 'pesagem-rapida', 'painel--o-que-cada-alerta-quer-dizer'] };
    if (currentPage === 'settings') return { titulo: 'Nesta tela', ids: ['backup', 'transferir', 'senha', 'assinar', 'licenca', 'menu-telas', 'aparencia', 'propriedades'] };
    const irmas = M.filter(x => x.tela === currentPage && x.id !== s.id).map(x => x.id), sub = s.s.b.filter(b => b[0] === 'h').map(b => b[1]);
    return { titulo: 'Nesta tela', ids: [s.id, ...sub, ...irmas].slice(0, 7) };
  }
  const botaoPonto = (id, extra) => { const p = PONTOS.get(id); return p ? `<button type="button" class="aj-ponto" data-a="ler" data-v="${id}"><span>${escHtml(p.t)}${extra ? `<small>${extra}</small>` : ''}</span></button>` : ''; };

  function inicio() {
    const n = pontosDaTela();
    return `${novas ? `<button type="button" class="aj-chegou" data-a="recados">${ic('bell', 17)}<span><b>O ${eduardo} respondeu a sua dúvida</b>Toque para ler.</span></button>` : ''}
      <p class="aj-abre">Escreva do seu jeito, ali embaixo. Exemplo: <button type="button" class="aj-link" data-a="exemplo">a vaca pariu, onde eu marco?</button></p>
      <h3>${n.titulo}</h3><div class="aj-lista">${n.ids.map(i => botaoPonto(i)).join('')}</div>
      <div class="aj-mais"><button type="button" class="btn-ghost" data-a="indice">${ic('book', 15)} Todos os assuntos</button>
        <button type="button" class="btn-ghost" data-a="recado">${ic('user', 15)} Falar com o ${eduardo}</button>
        ${recados.length ? `<button type="button" class="btn-ghost" data-a="recados">${ic('clipboard', 15)} Seus recados</button>` : ''}</div>
      <p class="aj-nota">A resposta sai do manual do programa. A sua pergunta vai pela internet. Os dados do rebanho ficam só neste ${APARELHO}.</p>`;
  }
  function busca(q) {
    const r = buscar(q);
    return `<button type="button" class="aj-perguntar" data-a="perguntar">${ic('search', 16)}<span><b>Perguntar</b>${escHtml(q)}</span></button>
      ${r.length ? `<h3>No manual</h3>${lista(r)}` : '<p class="aj-nota">Não achei essas palavras no manual. Aperte Enter para perguntar.</p>'}`;
  }
  const DO_PLANO = { completo: 'Só nos planos Completo e PRO, e no teste grátis.', pro: 'Só no plano PRO.' };
  function ler(id) {
    const p = PONTOS.get(id); if (!p) return inicio(); const s = p.s, abre = s.tela && noPrograma() && !janelaAberta() && planAllows(s.tela) && s.tela !== currentPage && !(APP_MODE === 'field' && !PAGINAS_CAMPO.includes(s.tela));
    return `<div class="aj-texto"><h3>${escHtml(s.t)}</h3>${s.onde ? `<div class="aj-onde">No menu: ${escHtml(s.onde).replace(/ &gt; /g, ' › ')}</div>` : ''}${s.pl ? `<p class="aj-aviso">${DO_PLANO[s.pl]}</p>` : ''}
      ${s.b.map(bloco).join('')}</div>${abre ? `<button type="button" class="btn btn-secondary w-full" data-a="abrir" data-v="${s.tela}">Abrir esta tela</button>` : ''}
      <p class="aj-nota">Não era isso? Escreva a sua dúvida embaixo.</p>`;
  }
  function verIndice() { let c = 0; return `<h3>Todos os assuntos</h3>${M.map(s => `${s.c !== c ? (c = s.c, `<h4 class="aj-cap">${CAPITULOS[c]}</h4>`) : ''}${botaoPonto(s.id)}`).join('')}`; }

  // ── Conversa ──────────────────────────────────────────────────────────────────
  function nomeDaTela() { const t = noPrograma() && document.getElementById('page-title'); return (janelaAberta() || (t && t.textContent.trim()) || '').slice(0, 40); }
  async function perguntar(q) {
    q = String(q || '').replace(/\s+/g, ' ').trim(); if (ocupada) return; if (q.length < 3) { caixa().focus(); return; }
    limparCaixa(); if (agora && agora.v === 'busca') { const u = volta.pop(); if (u) agora = { v: u.v, x: u.x }; }
    const antes = conversa.filter(x => x.r).slice(-2).map(x => ({ p: x.q, r: x.r.resposta })), vez = { q, indo: true, achei: buscar(q, 3) }; conversa.push(vez); if (conversa.length > 12) conversa.shift(); ver('conversa'); trava(true);
    let r = null; try { r = window.gadoAPI && window.gadoAPI.helpAsk ? await window.gadoAPI.helpAsk({ pergunta: q, antes, tela: nomeDaTela() }) : null; } catch (e) { console.error(e); }
    vez.indo = false; trava(false);
    if (r && r.ok) { vez.r = r; r.secoes = (r.secoes || []).filter(x => PONTOS.has(x)); } else { vez.falta = (r && r.codigo) || 'SEM_INTERNET'; vez.diz = r && r.codigo === 'MUITAS' ? r.error : ''; vez.achei = buscar(q, 4); }
    if (agora.v === 'conversa') { desenhar(); caixa().focus(); } else { vez.nova = true; chegou(); }
  }
  const lista = l => l.length ? `<div class="aj-lista">${l.map(y => `<button type="button" class="aj-ponto" data-a="ler" data-v="${y.id}"><span>${escHtml(y.t)}<small>${escHtml(y.trecho)}</small></span></button>`).join('')}</div>` : '';
  function chegou() { const c = corpo(); if (!conversa.some(x => x.nova) || c.querySelector('.aj-chegou')) return; c.insertAdjacentHTML('afterbegin', `<button type="button" class="aj-chegou" data-a="conversa">${ic('check', 17)}<span><b>A resposta chegou</b>Toque para ler.</span></button>`); c.scrollTop = 0; }
  function trava(v) { ocupada = v; painel.querySelector('form button').disabled = v; }
  function verConversa() {
    conversa.forEach(x => { x.nova = false; }); return conversa.map((x, i) => {
      const ultima = i === conversa.length - 1; let h = `<div class="aj-vez"><div class="aj-p">${escHtml(x.q)}</div>`;
      if (x.indo) return h + `<div class="aj-indo"><i></i><i></i><i></i><span>Procurando a resposta</span></div>${x.achei.length ? `<p class="aj-nota">Enquanto isso, no manual:</p>${lista(x.achei)}` : ''}</div>`;
      if (x.r) {
        h += `<div class="aj-texto">${resposta(x.r.resposta)}</div>`;
        if (x.r.secoes.length) h += `<div class="aj-fontes"><span>No manual:</span>${x.r.secoes.map(s => `<button type="button" class="aj-link" data-a="ler" data-v="${s}">${escHtml(PONTOS.get(s).t)}</button>`).join('')}</div>`;
      } else {
        const m = x.falta === 'SEM_INTERNET' ? 'Sem internet agora.' : x.falta === 'MUITAS' ? escHtml(x.diz) : 'Não consegui responder agora.';
        h += `<div class="aj-texto"><p>${m} ${x.achei.length ? 'Achei isto no manual:' : 'E não achei isso no manual.'}</p></div>${lista(x.achei)}`;
      }
      if (x.voto === true) h += '<p class="aj-nota">Que bom que resolveu.</p>';
      else if (ultima) h += x.r && x.r.soube && x.voto === undefined ? `<div class="aj-voto"><span>Resolveu?</span><button type="button" class="btn btn-secondary btn-sm" data-a="voto" data-v="sim">Sim</button><button type="button" class="btn btn-secondary btn-sm" data-a="voto" data-v="nao">Não</button></div>`
        : `<button type="button" class="btn btn-secondary w-full" data-a="recado" data-v="ultima">Falar com o ${eduardo}</button>`;
      return h + '</div>';
    }).join('');
  }

  // ── Recado para o dono ────────────────────────────────────────────────────────
  let rascunho = { mensagem: '', contato: '', caso: '' }, erroRecado = '';
  const cartao = () => `<div class="aj-cartao"><div id="aj-qr"></div><div>Aponte a câmera do celular para o quadrado e mande a sua dúvida no direct do <b>${CONTATO.arroba}</b>.${LICENSE_INFO.farmName ? ` Diga o nome da fazenda, <b>${escHtml(LICENSE_INFO.farmName)}</b>.` : ''}</div></div>`;
  function recado() {
    return `<h3>Falar com o ${eduardo}</h3><p class="aj-abre">Ele fez o programa. A resposta chega aqui mesmo, na Ajuda.</p>
      <div class="form-group mb-12"><div class="label">O que aconteceu?</div><textarea id="aj-msg" rows="5" maxlength="1500" placeholder="Conte o que você queria fazer e o que apareceu na tela">${escHtml(rascunho.mensagem)}</textarea></div>
      <div class="form-group mb-12"><div class="label">Seu @, telefone ou e-mail${LICENSE_INFO.activated ? ' (se quiser)' : ''}</div><input id="aj-contato" maxlength="120" value="${escAttr(rascunho.contato)}" autocomplete="off"></div>
      ${erroRecado ? `<p class="aj-aviso forte">${escHtml(erroRecado)}</p>` : ''}
      <button type="button" class="btn btn-primary w-full" data-a="mandar">Mandar para o ${eduardo}</button>
      <p class="aj-nota">Vai junto o nome da fazenda, o plano e a versão do programa. Os dados do rebanho não vão. Não escreva senha nem número de cartão.</p>${erroRecado ? cartao() : ''}`;
  }
  function guardarRascunho() { const m = painel.querySelector('#aj-msg'), c = painel.querySelector('#aj-contato'); if (m) rascunho.mensagem = m.value; if (c) rascunho.contato = c.value; }
  function enviado() { return `<h3>Recado enviado</h3><p class="aj-abre">O ${eduardo} recebeu a sua dúvida e responde assim que puder. A resposta chega aqui na Ajuda, e o programa avisa. Para receber, é só abrir o programa com internet.</p><div class="aj-mais"><button type="button" class="btn-ghost" data-a="recados">${ic('clipboard', 15)} Seus recados</button></div>`; }
  const dia = ms => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  function verRecados() {
    if (novas) { novas = 0; selo(); recados.forEach(x => { if (x.resposta) x.vista = true; }); try { window.gadoAPI.helpSeen(); } catch (e) {} }
    return `<h3>Seus recados</h3>${recados.length ? recados.map(x => `<div class="aj-vez"><div class="aj-p">${escHtml(x.mensagem).replace(/\n/g, '<br>')}</div>${x.resposta ? `<div class="aj-texto"><p class="aj-quem">${eduardo}${x.respondidoEm ? ', ' + dia(x.respondidoEm) : ''}</p>${resposta(x.resposta)}</div>` : `<p class="aj-nota">Mandado em ${dia(x.em)}. Esperando a resposta.</p>`}</div>`).join('') : '<p class="aj-abre">Você ainda não mandou nenhum recado.</p>'}
      <button type="button" class="btn btn-secondary w-full" data-a="recado">Mandar outro recado</button>`;
  }

  const acoes = {
    conversa: () => ver('conversa'), fechar: () => fechar(), voltar: () => { guardarRascunho(); limparCaixa(); const u = volta.pop(); agora = u ? { v: u.v, x: u.x } : { v: 'inicio' }; desenhar(u && u.rolagem); },
    ler: id => { limparCaixa(); if (agora.v === 'busca') { agora = null; ver('ler', id, true); } else ver('ler', id); }, indice: () => ver('indice'), recados: () => { ver('recados'); checar(); },
    exemplo: () => perguntar('A vaca pariu, onde eu marco?'), perguntar: () => perguntar(caixa().value), abrir: p => { navigate(p); desenhar(corpo().scrollTop); },
    voto: v => { const x = conversa[conversa.length - 1]; if (!x) return; x.voto = v === 'sim'; if (x.r && x.r.caso && window.gadoAPI.helpRate) window.gadoAPI.helpRate({ caso: x.r.caso, bom: x.voto }); if (x.voto) desenhar(); else acoes.recado('ultima'); },
    recado: v => { erroRecado = ''; const x = v === 'ultima' && conversa[conversa.length - 1]; if (x) rascunho = { ...rascunho, mensagem: x.q, caso: (x.r && x.r.caso) || '' }; else if (agora.v !== 'recado') rascunho = { ...rascunho, caso: '' }; ver('recado'); },
    mandar: async (v, b) => {
      guardarRascunho(); if (ocupada) return; if (rascunho.mensagem.trim().length < 5) { erroRecado = 'Conte o que aconteceu.'; desenhar(); return; }
      trava(true); b.disabled = true; b.textContent = 'Mandando…'; let r = null; try { r = window.gadoAPI && window.gadoAPI.helpSend ? await window.gadoAPI.helpSend(rascunho) : null; } catch (e) { console.error(e); } trava(false);
      if (r && r.ok) { recados = r.recados || []; erroRecado = ''; rascunho = { mensagem: '', contato: rascunho.contato, caso: '' }; volta = []; agora = { v: 'enviado' }; desenhar(); }
      else { erroRecado = !r || r.codigo === 'SEM_INTERNET' ? 'Sem internet agora. O que você escreveu está guardado aqui: ligue a internet e mande de novo, ou use o celular.' : r.codigo === 'MUITAS' || r.codigo === 'DADOS' ? r.error : 'Não consegui mandar agora. Tente de novo daqui a pouco ou use o celular.'; if (agora.v === 'recado') desenhar(); }
    },
  };

  // ── Abrir, fechar e avisar ────────────────────────────────────────────────────
  const raiz = document.documentElement;
  function medidas() { const t = document.getElementById('topbar'); raiz.style.setProperty('--aj-topo', t ? Math.round(t.getBoundingClientRect().bottom) + 'px' : '0px'); }
  function largura() { if (typeof ajustarTopo === 'function') ajustarTopo(); medidas(); if (typeof Mov !== 'undefined' && Mov.trilho) Mov.trilho(); }
  function abrir(ponto) {
    if (!painel) criar(); const estava = aberta(); if (!estava) { antesDeAbrir = document.activeElement; painel.hidden = false; painel.classList.add('aberta'); raiz.classList.add('com-ajuda'); largura(); }
    if (ponto && PONTOS.has(ponto)) { if (!agora) agora = { v: 'inicio' }; ver('ler', ponto); }
    else if (!estava && novas) { volta = [{ v: 'inicio' }]; limparCaixa(); agora = { v: 'recados' }; desenhar(); }   // tem resposta esperando: abre nela
    else if (!agora || (!estava && lugar !== ondeEsta() && ['ler', 'indice', 'busca'].includes(agora.v))) { volta = []; limparCaixa(); agora = { v: 'inicio' }; desenhar(); } else if (!estava && agora.v === 'inicio') desenhar();   // reabriu em outra tela: começa pelos assuntos dela
    if (!estava) setTimeout(() => { if (!aberta()) return; if (ponto) corpo().focus({ preventScroll: true }); else if (agora.v !== 'recado') caixa().focus({ preventScroll: true }); }, 60);
    checar(); marca();
  }
  function fechar() {
    if (!aberta()) return; guardarRascunho(); painel.classList.remove('aberta'); painel.hidden = true; raiz.classList.remove('com-ajuda'); largura(); marca();
    if (antesDeAbrir && antesDeAbrir.isConnected && antesDeAbrir.focus) antesDeAbrir.focus({ preventScroll: true });
  }
  const aberta = () => !!painel && !painel.hidden;
  function marca() { const b = document.getElementById('btn-ajuda'); if (b) b.setAttribute('aria-expanded', String(aberta())); selo(); }
  function selo() { const b = document.getElementById('btn-ajuda'); if (b) b.classList.toggle('tem-nova', novas > 0); }
  function tela() { if (aberta()) { largura(); if (agora.v === 'inicio') desenhar(corpo().scrollTop); } marca(); }   // mudou de tela: "Nesta tela" acompanha

  // O Eduardo já respondeu? Pergunta ao abrir o programa, a cada 2 horas e quando a Ajuda é aberta. Sem recado em aberto, não usa a internet.
  let checando = false;
  async function checar() {
    if (checando || !(window.gadoAPI && window.gadoAPI.helpCheck)) return; checando = true;
    try { const r = await window.gadoAPI.helpCheck(); if (r && Array.isArray(r.recados)) { const mais = r.novas > novas; recados = r.recados; novas = r.novas; selo(); if (mais && !aberta() && noPrograma()) toast(`O ${eduardo} respondeu a sua dúvida. Abra a Ajuda para ler.`, 'info'); if (aberta() && ['inicio', 'recados'].includes(agora.v)) desenhar(corpo().scrollTop); } } catch (e) { console.error(e); } finally { checando = false; }
  }
  document.addEventListener('keydown', e => { if (e.key === 'F1') { e.preventDefault(); aberta() ? fechar() : abrir(); } });
  window.addEventListener('resize', () => { if (aberta()) medidas(); });
  // Telas de entrada, de escolha de modo e o assistente não têm a barra do alto: a Ajuda fica no canto.
  document.addEventListener('DOMContentLoaded', () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ajuda-canto'; b.title = 'Ajuda (tecla F1)'; b.innerHTML = `${ic('help', 17)} Ajuda`; b.onclick = () => abrir(); document.body.appendChild(b); });
  if (!window.AJUDA_PARADA) { setTimeout(checar, 20000); setInterval(checar, 2 * 3600000); }

  window.Ajuda = { abrir, fechar, tela, aberta, buscar, perguntar: q => { abrir(); return perguntar(q); }, checar, pontos: PONTOS, pontoDe, alterna: () => (aberta() ? fechar() : abrir()) };
})();

window.GC_VERSAO = "7.0.0";
window.GC_MODULOS = {
  licenca_config: function (require, module, exports, Buffer) {
// Endereço do servidor de licenças (planilha do dono) e chave PÚBLICA que confere as licenças.
// A chave pública não é segredo: com ela o programa confere uma licença, mas não consegue criar nenhuma.
module.exports = {
  url: 'https://script.google.com/macros/s/AKfycbyxLvbR0oG91yka1Bzhovg-qMWMBnBOmrxVbwE9ElfTyukffAj6iU2Lknw1anNfJ9M/exec',
  publica: 'bJpR7SfdmfG/fBa96GSkS5Jfrj3tsiDSjd6M5PgjYZs=',
};

  },
  licenca: function (require, module, exports, Buffer) {
// ══════════════════════════════════════════════════════════════════════════════
// LICENÇA (6.5)
// ══════════════════════════════════════════════════════════════════════════════
// Até a 6.3 o segredo que criava as chaves ficava dentro do programa: quem abrisse
// os arquivos conseguia fabricar uma chave. Agora o programa só CONFERE a licença.
// Quem cria é a planilha do dono, com uma chave-mestra que nunca sai de lá. Aqui
// fica só a chave pública, que confere e não cria nada.
//
// A licença é um texto assinado (Ed25519):  GC1.<dados>.<assinatura>
//   t  tipo: T = teste grátis, C = chave       f  nome da fazenda
//   p  plano     l  limite de animais          i  início     a  vale até este dia
//   c  códigos deste computador                k  resumo da chave digitada
//   e  quando foi assinada (relógio do servidor)
//   r  1 = mensalidade cobrada sozinha: o programa não fica avisando que vai vencer
//   u  até que dia está pago (o "a" tem uns dias de folga a mais)     q  M = por mês, A = por ano
//
// A internet só é usada para começar o teste, ativar uma chave, assinar, renovar e perguntar na Ajuda. No dia
// a dia o programa confere a licença sozinho, sem internet.
'use strict';
const crypto = require('crypto');

const DIA = 86400000;
const FOLGA = 36 * 3600000;        // diferença de relógio aceita sem reclamar
const SALTO_ABSURDO = 400 * DIA;   // relógio pulou mais de um ano: está errado
const SEMANA = 7 * DIA;            // de quanto em quanto tempo pergunta ao servidor se algo mudou
const PEDIDO_VALE = 10 * DIA;      // pagamento pedido e ainda não visto: pergunta por ele por dez dias (o boleto demora)
const PAGINA_DE_PAGAMENTO = /^https:\/\/(?:[a-z0-9-]+\.)*asaas\.com\/[A-Za-z0-9\/_?=&.-]{1,200}$/;

const limpar = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const resumoDaChave = (k) => crypto.createHash('sha256').update('GC-CHAVE|' + limpar(k)).digest('hex').toUpperCase().slice(0, 16);
const fimDoDia = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 23, 59, 59, 999).getTime(); };
const emBR = (iso) => String(iso || '').split('-').reverse().join('/');
const diaLocal = (ms) => { const h = new Date(ms), z = (n) => String(n).padStart(2, '0'); return h.getFullYear() + '-' + z(h.getMonth() + 1) + '-' + z(h.getDate()); };
const diasAte = (iso, ms) => { const [y, m, d] = iso.split('-').map(Number), h = new Date(ms); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(h.getFullYear(), h.getMonth(), h.getDate())) / DIA); };

// amb = o que vem de fora: arquivos, computador, relógio e internet (nos testes, tudo isso é de mentira)
module.exports = function criarLicenca(amb) {
  const { fs, arquivo, reserva, versao, planos } = amb;
  const agora = amb.agora || (() => Date.now()), ap = amb.aparelho || 'computador';   // 7.0: no celular, as frases dizem "celular"

  let publica = null;
  try {
    publica = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(amb.publica, 'base64')]), format: 'der', type: 'spki' });
  } catch (e) { console.error('Chave pública da licença inválida:', e.message); }

  // ── Conferir a assinatura ───────────────────────────────────────────────────
  function abrir(texto) {
    try {
      const t = String(texto || '').replace(/\s+/g, '');
      const m = /^GC1\.([A-Za-z0-9_-]{20,3000})\.([A-Za-z0-9_-]{86})$/.exec(t);
      if (!m || !publica) return null;
      if (!crypto.verify(null, Buffer.from('GC1.' + m[1]), publica, Buffer.from(m[2], 'base64url'))) return null;
      const o = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8'));
      const boa = o && o.v === 1 && (o.t === 'T' || o.t === 'C') && planos[o.p] && Number(o.l) > 0 && Array.isArray(o.c)
        && /^\d{4}-\d{2}-\d{2}$/.test(o.a) && typeof o.f === 'string' && Number(o.e) > 0;
      return boa ? { ...o, texto: t } : null;
    } catch (e) { return null; }
  }
  const desteComputador = (o) => { const meus = amb.ids(); return o.c.some(x => !!x && meus.includes(x)); };

  // ── Guardar no computador ───────────────────────────────────────────────────
  // license.json é o principal. A reserva (arquivo oculto na pasta do usuário) serve
  // para reativar sem internet depois de "Zerar o programa".
  const lerJson = (arq) => {
    try { const d = JSON.parse(fs.readFileSync(arq, 'utf-8')); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; }
    catch (e) { return {}; }
  };
  function gravarJson(arq, d) {
    const txt = JSON.stringify(d, null, 2);
    // Escreve ao lado, manda para o disco de verdade e só então troca: se faltar energia no meio, o arquivo bom continua lá.
    try {
      const fd = fs.openSync(arq + '.tmp', 'w');
      try { fs.writeFileSync(fd, txt, 'utf-8'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      fs.renameSync(arq + '.tmp', arq); return true;
    }
    catch (e) {
      try { fs.writeFileSync(arq, txt, 'utf-8'); return true; } catch (e2) { console.error('Não consegui gravar', arq, e2.message); return false; }
    }
  }
  const atual = () => { const d = lerJson(arquivo); return d.formato === 2 ? abrir(d.licenca) : null; };
  const copia = () => abrir(lerJson(reserva).licenca3);

  function guardar(o) {
    const p = pedidoAberto();   // pagamento em andamento: continua anotado quando a licença é regravada
    const certo = gravarJson(arquivo, { formato: 2, farmName: o.f, licenca: o.texto, confirmadaEm: versao, visto: selar(visto(o)), ...(p ? { pedido: p } : {}) });
    gravarJson(reserva, { ...lerJson(reserva), licenca3: o.texto });
    return certo;
  }

  // ── Pagamento em andamento ──────────────────────────────────────────────────
  // Fica anotado no disco: quem pede, fecha o programa e paga pelo celular tem o plano liberado assim que abrir de novo.
  function pedidoAberto() {
    const p = lerJson(arquivo).pedido;
    return p && /^P-[0-9A-Z]{12}$/.test(p.id) && PAGINA_DE_PAGAMENTO.test(p.url) && planos[p.p] && Math.abs(agora() - Number(p.em)) < PEDIDO_VALE
      ? { id: p.id, url: p.url, p: p.p, c: p.c === 'A' ? 'A' : 'M', em: Number(p.em) } : null;
  }
  function anotarPedido(p) { const { pedido, ...d } = lerJson(arquivo); gravarJson(arquivo, p ? { ...d, pedido: p } : d); }

  // ── Relógio ─────────────────────────────────────────────────────────────────
  // Guarda o último dia em que o programa foi usado. Voltar a data do Windows não
  // devolve dias. Um relógio adiantado por engano se resolve com a internet: o
  // servidor assina a hora certa.
  const selo = (ms) => crypto.createHmac('sha256', 'GC-RELOGIO|' + amb.ids()[0]).update(String(ms)).digest('hex').slice(0, 16);
  const selar = (ms) => Math.floor(ms) + '.' + selo(Math.floor(ms));
  const lerSelo = (s) => { const m = /^(\d{12,14})\.([0-9a-f]{16})$/.exec(String(s || '')); return m && selo(m[1]) === m[2] ? Number(m[1]) : 0; };
  function visto(o) {
    return Math.max(o ? Number(o.e) : 0, lerSelo(lerJson(arquivo).visto), lerSelo(lerJson(reserva).visto3), lerSelo(amb.lerRegistro('Visto3')));
  }
  function marcarVisto(ms) {
    const s = selar(ms), a = lerJson(arquivo);
    if (a.formato === 2) gravarJson(arquivo, { ...a, visto: s });
    gravarJson(reserva, { ...lerJson(reserva), visto3: s });
    amb.gravarRegistro('Visto3', s);
  }
  // Pastas que o Windows mexe o tempo todo: se foram usadas "no futuro", a data do computador voltou.
  function usoMaisRecente() {
    let m = 0;
    for (const p of amb.pastasDeUso || []) { try { m = Math.max(m, fs.statSync(p).mtimeMs); } catch (e) {} }
    return m;
  }
  function relogio(o) {
    const a = agora(), v = visto(o);   // v = último dia de uso conhecido
    if (a > v + SALTO_ABSURDO) return { ms: a, estado: 'adiantado' };
    if (a < v - FOLGA || (o.t === 'T' && a < usoMaisRecente() - FOLGA)) return { ms: Math.max(a, v), estado: 'atrasado' };
    return { ms: Math.max(a, v), estado: '' };
  }

  // ── O que a tela precisa saber ──────────────────────────────────────────────
  function info(o) {
    const r = relogio(o), aberto = pedidoAberto();
    return {
      activated: true, tipo: o.t, farmName: o.f, plan: o.p, planName: planos[o.p].name, limit: Number(o.l) >= 999999 ? 999999 : Number(o.l),
      inicio: o.i || '', fim: o.a, daysLeft: diasAte(o.a, r.ms), relogio: r.estado,
      // teste com a data do computador voltada: para até acertar a data ou conferir pela internet
      expired: r.ms > fimDoDia(o.a) || (o.t === 'T' && r.estado === 'atrasado'), machineCode: amb.codigo(),
      ultimoUso: diaLocal(visto(o)), renova: o.r === 1, conferir: agora() - Number(o.e) > SEMANA,
      pagoAte: /^\d{4}-\d{2}-\d{2}$/.test(o.u) ? o.u : '', ciclo: o.q === 'A' || o.q === 'M' ? o.q : '', pedido: aberto ? { plano: aberto.p, ciclo: aberto.c } : null,
    };
  }

  function verificar() {
    let o = atual(), d = lerJson(arquivo);
    const antiga = d.formato !== 2 && d.key && d.farmName;   // licença da 6.3 ou anterior
    // O arquivo da licença estragou ou sumiu, mas a fazenda continua aqui: usa a reserva, sem perguntar nada.
    // (Depois de "Zerar o programa" não há arquivo nem fazenda, então a tela de entrada aparece como deve.)
    if (!o && !antiga && (fs.existsSync(arquivo) || (amb.temDados && amb.temDados()))) {
      const c = copia();
      if (c && desteComputador(c) && guardar(c)) { o = c; d = lerJson(arquivo); }
    }
    if (!o) {
      // licença da 6.3 ou anterior: os dados continuam, a chave precisa ser digitada de novo
      return { activated: false, machineCode: amb.codigo(), appVersion: versao, ...(antiga ? { versionChanged: true, chaveAntiga: true, farmName: String(d.farmName) } : {}) };
    }
    if (!desteComputador(o)) return { activated: false, machineMismatch: true, farmName: o.f, machineCode: amb.codigo() };
    // Regra do dono: versão nova pede a chave uma vez. O teste grátis não tem chave, então segue direto.
    // A vencida também entra direto, só para ver e exportar: a chave dela não abriria nada mesmo.
    if (d.confirmadaEm !== versao) {
      if (o.t === 'C' && !info(o).expired) return { activated: false, versionChanged: true, farmName: o.f, appVersion: versao, machineCode: amb.codigo() };
      if (o.t === 'T') gravarJson(arquivo, { ...d, confirmadaEm: versao });
    }
    const i = info(o);
    if (!i.relogio && agora() > visto(o)) marcarVisto(agora());
    return i;
  }

  // ── Conversa com o servidor ─────────────────────────────────────────────────
  const SEM_REDE = 'Não consegui falar com o servidor do GadoControl.';
  async function pedir(corpo) {
    let r = null;
    try { r = await amb.buscar({ ...corpo, versao: amb.versaoNoServidor || versao, pc: amb.pc() }); } catch (e) { console.error('Servidor de licenças:', e && e.message); }
    if (!r || typeof r !== 'object' || typeof r.ok !== 'boolean') return { ok: false, codigo: 'SEM_INTERNET', error: SEM_REDE };
    if (!r.ok) return { ok: false, codigo: String(r.codigo || 'ERRO').slice(0, 20), error: String(r.erro || SEM_REDE).slice(0, 300) };
    return r;
  }
  function receber(texto) {
    const o = abrir(texto);
    if (!o) return { ok: false, codigo: 'RESPOSTA', error: 'O servidor respondeu com uma licença que não vale para esta versão do programa. Chame @gadocontrol no Instagram.' };
    if (!desteComputador(o)) return { ok: false, codigo: 'OUTRO_PC', error: `Esta licença é de outro ${ap}.` };
    if (!guardar(o)) return { ok: false, codigo: 'DISCO', error: `Não consegui gravar a licença neste ${ap}. Confira se ele não está cheio.` };
    marcarVisto(Number(o.e));   // a hora do servidor vale mais que a do computador
    const i = info(o), dif = agora() - Number(o.e);
    if (Math.abs(dif) > FOLGA) i.relogio = dif > 0 ? 'adiantado' : 'atrasado';   // acabou de falar com o servidor: sabe se a data daqui está errada
    return { ok: true, ...i };
  }

  async function comecarTeste(f) {
    f = f || {};
    const r = await pedir({ acao: 'teste', fazenda: f.fazenda, cidade: f.cidade, uf: f.uf, contato: f.contato, animais: f.animais, controle: f.controle });
    if (r.ok) return receber(r.licenca);
    // Zerou o programa no meio do teste e está sem internet: continua o mesmo teste.
    const c = r.codigo === 'SEM_INTERNET' ? copia() : null;
    if (c && c.t === 'T' && desteComputador(c)) { const i = info(c); if (!i.expired && guardar(c)) return { ok: true, ...i }; }
    return r;
  }

  async function ativar(chave) {
    const k = limpar(chave), resumo = resumoDaChave(k);
    if (k.length < 12) return { ok: false, codigo: 'CHAVE', error: 'Chave incompleta. Confira letra por letra.' };
    // A mesma chave que já está neste computador (versão nova ou programa zerado): não precisa de internet.
    for (const o of [atual(), copia()]) {
      if (o && o.t === 'C' && o.k === resumo && desteComputador(o)) { const i = info(o); if (!i.expired && guardar(o)) return { ok: true, ...i }; }
    }
    const r = await pedir({ acao: 'ativar', chave: k });
    if (r.ok) return receber(r.licenca);
    if (r.codigo === 'CHAVE' && k.length === 20) {
      return { ...r, error: 'Esta é uma chave antiga e precisa ser trocada pela nova. Chame @gadocontrol no Instagram e informe o nome da fazenda. Seus dados continuam salvos.' };
    }
    return { ...r, machineMismatch: r.codigo === 'OUTRO_PC', machineCode: amb.codigo() };
  }

  // Renovou, mudou de plano ou ganhou mais dias: a licença nova chega sozinha quando há internet.
  async function renovar() {
    const o = atual();
    if (!o || !desteComputador(o)) return { ok: false, codigo: 'SEM_LICENCA', error: `Este ${ap} ainda não tem licença.` };
    const r = await pedir({ acao: 'renovar', id: o.id, k: o.k || '' });
    if (!r.ok) return r;
    const n = abrir(r.licenca), assinou = !!n && o.t === 'T' && n.t === 'C';   // assinou um plano: sai o teste, entra a chave
    if (!n || (n.id !== o.id && !assinou) || !(Number(n.e) >= Number(o.e))) return { ok: false, codigo: 'RESPOSTA', error: SEM_REDE };
    const antes = lerJson(arquivo).confirmadaEm, s = receber(r.licenca);
    if (s.ok && antes !== versao && !assinou) gravarJson(arquivo, { ...lerJson(arquivo), confirmadaEm: antes });
    const chave = assinou && /^[A-Z0-9-]{8,30}$/.test(r.chave) ? r.chave : '';   // vem uma vez só, para a pessoa anotar
    const p = pedidoAberto();
    if (s.ok && p && n.t === 'C' && n.p === p.p && (assinou || n.p !== o.p || n.a > o.a)) { anotarPedido(null); s.pedido = null; }   // era isto que faltava chegar
    return { ...s, mudou: ['t', 'p', 'l', 'a', 'f', 'r'].some(c => n[c] !== o[c]), ...(chave ? { chave } : {}) };
  }

  // ── Assinar pelo programa (6.5) ─────────────────────────────────────────────
  // O pagamento acontece na página do Asaas, fora daqui. O programa manda qual plano, recebe o endereço da página
  // e depois só pergunta "já pagou?". Nenhum dado de cartão passa por aqui.
  const SEM_LICENCA = { ok: false, codigo: 'SEM_LICENCA', error: `Este ${ap} ainda não tem licença.` };
  const minha = () => { const o = atual(); return o && desteComputador(o) ? o : null; };
  const valor = (v) => (Number(v) > 0 ? Math.round(Number(v) * 100) / 100 : 0);

  async function listarPlanos() {
    const r = await pedir({ acao: 'planos' });
    if (!r.ok) return r;
    const l = (Array.isArray(r.planos) ? r.planos : []).filter(x => x && ['E', 'C', 'P'].includes(x.p))
      .map(x => ({ p: x.p, nome: planos[x.p].name, limite: valor(x.limite) >= 999999 ? 999999 : valor(x.limite), mes: valor(x.mes), ano: valor(x.ano) })).filter(x => x.mes || x.ano);
    return { ok: true, ativo: r.ativo === true && l.length > 0, planos: l };
  }
  async function assinar(plano, ciclo) {
    const o = minha(); if (!o) return SEM_LICENCA;
    const r = await pedir({ acao: 'assinar', id: o.id, k: o.k || '', plano, ciclo: ciclo === 'A' ? 'A' : 'M' });
    if (!r.ok) return r;
    if (!/^P-[0-9A-Z]{12}$/.test(r.pedido) || !PAGINA_DE_PAGAMENTO.test(r.url)) return { ok: false, codigo: 'RESPOSTA', error: SEM_REDE };
    anotarPedido({ id: r.pedido, url: r.url, p: plano, c: ciclo === 'A' ? 'A' : 'M', em: agora() });
    const dias = (v) => (Number(v) > 0 ? Math.min(9999, Math.floor(Number(v))) : 0);   // dias já pagos que ainda faltam, e quanto valem no plano novo
    return { ok: true, url: r.url, valor: valor(r.valor), resta: dias(r.resta), dias: dias(r.dias), planoAntes: String(r.planoAntes || '').slice(0, 20) };
  }
  const paginaDoPedido = () => { const p = pedidoAberto(); return p ? p.url : ''; };
  async function situacaoDoPedido() {
    const pedido = pedidoAberto();
    if (!pedido) return { ok: false, codigo: 'PEDIDO', error: 'Nenhum pagamento em andamento.' };
    const r = await pedir({ acao: 'pedido', pedido: pedido.id });
    return r.ok ? { ok: true, pago: r.pago === true } : r;
  }
  async function cancelarAssinatura() {
    const o = minha(); if (!o) return SEM_LICENCA;
    const r = await pedir({ acao: 'cancelar', id: o.id, k: o.k || '' });
    return r.ok ? { ok: true, ate: /^\d{4}-\d{2}-\d{2}$/.test(r.ate) ? r.ate : '' } : r;
  }

  // Computador sem internet nenhuma: a pessoa cola o texto que o dono mandou.
  function colar(texto) {
    const o = abrir(texto);
    if (!o) return { ok: false, codigo: 'TEXTO', error: 'Este texto não é uma licença do GadoControl. Copie tudo, do começo (GC1) até o fim.' };
    if (!desteComputador(o)) return { ok: false, codigo: 'OUTRO_PC', error: `Esta licença foi feita para outro ${ap}. Confira o código deste ${ap}.` };
    if (o.t !== 'C') return { ok: false, codigo: 'TEXTO', error: 'Este texto não é de uma chave. Peça o texto certo para @gadocontrol no Instagram.' };
    // Texto mais novo que a licença daqui: a hora em que o dono assinou acerta um relógio que já esteve adiantado. Texto velho não faz isso.
    const a = atual() || copia();
    if (!a || Number(o.e) > Number(a.e)) marcarVisto(Number(o.e));
    const i = info(o);
    if (i.expired) return { ok: false, codigo: 'VENCIDA', error: 'Esta licença venceu em ' + emBR(o.a) + '.' };
    return guardar(o) ? { ok: true, ...i } : { ok: false, codigo: 'DISCO', error: `Não consegui gravar a licença neste ${ap}.` };
  }

  // Esqueceu a senha do Escritório: quem tem a chave do programa pode criar outra. Confere aqui mesmo, sem internet.
  function mesmaChave(t) { const o = minha(); return !!o && o.t === 'C' && !!o.k && resumoDaChave(limpar(t)) === o.k; }

  // Para a Ajuda (6.6): de quem é a licença, para o servidor saber o plano e a fazenda de quem pergunta.
  const quem = () => { const o = minha(); return o ? { id: o.id, k: o.k || '' } : {}; };

  // "Zerar o programa": volta à tela de entrada, mas a reserva fica (a mesma chave reativa sem internet).
  function zerar() { try { fs.rmSync(arquivo, { force: true }); } catch (e) {} }

  return { verificar, comecarTeste, ativar, renovar, colar, mesmaChave, zerar, abrir, listarPlanos, assinar, paginaDoPedido, situacaoDoPedido, cancelarAssinatura, quem, pedir };
};

  },
  ajuda: function (require, module, exports, Buffer) {
// ══════════════════════════════════════════════════════════════════════════════
// AJUDA (6.6)
// ══════════════════════════════════════════════════════════════════════════════
// O manual inteiro vai dentro do programa e funciona sem internet. Com internet, a
// pergunta vai para o servidor do dono, que pede a resposta a uma inteligência
// artificial. Não resolveu? O recado vai para o dono, e a resposta dele volta aqui.
//
// Só sai daqui o que a pessoa escreveu, o nome da tela aberta, a versão e o que já
// identifica a licença. Nada do rebanho, do financeiro nem das fotos.
'use strict';

const LEMBRA_POR = 60 * 86400000;   // recado sem resposta há mais de 60 dias: o programa para de perguntar por ele
const MAX_RECADOS = 20;

module.exports = function criarAjuda(amb) {   // amb = { fs, arquivo, pedir, quem, agora }
  const { fs, arquivo } = amb, agora = amb.agora || (() => Date.now());
  const texto = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, max) : '');
  const caso = (v) => (typeof v === 'string' && /^A-[0-9A-Z]{10}$/.test(v) ? v : '');
  const quando = (v) => (Number(v) > 0 ? Number(v) : 0);

  // Os recados mandados ficam anotados neste computador, para o programa ir buscar a resposta.
  function ler() {
    try {
      const d = JSON.parse(fs.readFileSync(arquivo, 'utf-8'));
      return (Array.isArray(d.recados) ? d.recados : []).filter(x => x && caso(x.id)).slice(0, MAX_RECADOS)
        .map(x => ({ id: x.id, mensagem: texto(x.mensagem, 1500), em: quando(x.em), resposta: texto(x.resposta, 2000), respondidoEm: quando(x.respondidoEm), vista: x.vista === true }));
    } catch (e) { return []; }
  }
  function gravar(recados) {
    const t = JSON.stringify({ recados: recados.slice(0, MAX_RECADOS) }, null, 2);
    try { fs.writeFileSync(arquivo + '.tmp', t, 'utf-8'); fs.renameSync(arquivo + '.tmp', arquivo); return true; }
    catch (e) { try { fs.writeFileSync(arquivo, t, 'utf-8'); return true; } catch (e2) { console.error('Ajuda: não consegui gravar', e2.message); return false; } }
  }
  const novas = (l) => l.filter(x => x.resposta && !x.vista).length;

  async function perguntar(a) {
    a = a || {};
    const antes = (Array.isArray(a.antes) ? a.antes : []).slice(-2).map(x => ({ p: texto(x && x.p, 500), r: texto(x && x.r, 1500) })).filter(x => x.p && x.r);
    const r = await amb.pedir({ acao: 'perguntar', ...amb.quem(), pergunta: texto(a.pergunta, 500), antes, tela: texto(a.tela, 40) });
    if (!r.ok) return { ok: false, codigo: r.codigo, error: r.error };
    const resposta = texto(r.resposta, 2000).trim();
    if (!resposta) return { ok: false, codigo: 'SEM_IA', error: 'A resposta não chegou inteira.' };
    return { ok: true, resposta, soube: r.soube === true, caso: caso(r.caso),
      secoes: (Array.isArray(r.secoes) ? r.secoes : []).filter(x => typeof x === 'string' && /^[a-z0-9-]{1,90}$/.test(x)).slice(0, 3) };
  }
  async function mandar(a) {
    a = a || {};
    const mensagem = texto(a.mensagem, 1500).trim(), r = await amb.pedir({ acao: 'chamar', ...amb.quem(), mensagem, contato: texto(a.contato, 120).trim(), caso: caso(a.caso) });
    if (!r.ok) return { ok: false, codigo: r.codigo, error: r.error };
    const id = caso(r.caso); if (!id) return { ok: false, codigo: 'RESPOSTA', error: 'O servidor respondeu de um jeito que o programa não entendeu.' };
    gravar([{ id, mensagem, em: agora(), resposta: '', respondidoEm: 0, vista: false }, ...ler().filter(x => x.id !== id)]);
    return { ok: true, recados: ler() };
  }
  function avaliar(a) { const id = caso(a && a.caso); if (id) Promise.resolve(amb.pedir({ acao: 'avaliar', caso: id, bom: !!a.bom })).catch(() => {}); return { ok: true }; }

  // Tela Mercado (6.8): só o que a pessoa escreveu ali, a cidade e o que já identifica a licença.
  const QUER = ['vender', 'comprar', 'arrendar', 'insumo', 'servico'], LOJAS = ['sal', 'remedio', 'adubo', 'vet', 'frete'];
  async function interesse(a) {
    a = a || {}; const lista = (l, pode) => (Array.isArray(l) ? l : []).filter((x, i, t) => pode.includes(x) && t.indexOf(x) === i), linha = (v, max) => texto(v, max).replace(/\s+/g, ' ').trim();
    const r = await amb.pedir({ acao: 'mercado', ...amb.quem(), quer: lista(a.quer, QUER), cidade: linha(a.cidade, 60), uf: linha(a.uf, 2), contato: linha(a.contato, 120), sal: linha(a.sal, 80), remedio: linha(a.remedio, 80), adubo: linha(a.adubo, 80), vet: linha(a.vet, 80), frete: linha(a.frete, 80), indica: lista(a.indica, LOJAS), vende: linha(a.vende, 40), recado: linha(a.recado, 300) });
    return r.ok ? { ok: true } : { ok: false, codigo: r.codigo, error: r.error };
  }

  // Pergunta ao servidor se o dono já respondeu. Sem recado em aberto, nem usa a internet.
  async function buscar() {
    const l = ler(), abertos = l.filter(x => !x.resposta && Math.abs(agora() - x.em) < LEMBRA_POR).map(x => x.id);
    if (!abertos.length) return { ok: true, novas: novas(l), recados: l };
    const r = await amb.pedir({ acao: 'respostas', casos: abertos });
    if (!r.ok) return { ok: false, codigo: r.codigo, novas: novas(l), recados: l };
    let mudou = false; const agoraL = ler();   // relê: a pessoa pode ter mandado outro recado enquanto isto esperava
    for (const c of Array.isArray(r.casos) ? r.casos : []) {
      const x = agoraL.find(y => y.id === caso(c && c.id)), t = texto(c && c.resposta, 2000).trim();
      if (x && t && !x.resposta) { x.resposta = t; x.respondidoEm = agora(); x.vista = false; mudou = true; }
    }
    if (mudou) gravar(agoraL);
    return { ok: true, novas: novas(agoraL), recados: agoraL };
  }
  function recados() { const l = ler(); return { ok: true, novas: novas(l), recados: l }; }
  function vi() { const l = ler(); if (novas(l)) { l.forEach(x => { if (x.resposta) x.vista = true; }); gravar(l); } return { ok: true }; }
  function zerar() { for (const f of [arquivo, arquivo + '.tmp']) try { fs.rmSync(f, { force: true }); } catch (e) {} }

  return { perguntar, mandar, avaliar, buscar, recados, vi, zerar, interesse };
};

  },
  tempo: function (require, module, exports, Buffer) {
// ══════════════════════════════════════════════════════════════════════════════
// PREVISÃO DO TEMPO (6.9)
// ══════════════════════════════════════════════════════════════════════════════
// Vem do INMET, o serviço de meteorologia do governo. Do computador sai só o código
// da cidade no IBGE: nem o nome da fazenda, nem nada do rebanho. Só busca depois que
// a pessoa liga a previsão no Painel, e guarda a última para quando faltar internet.
'use strict';

const ENDERECO = 'https://apiprevmet3.inmet.gov.br/previsao/';
const VALE_POR = 3 * 3600000;       // 3 horas: a previsão não muda antes disso
const MAX = 3 * 1024 * 1024;        // a resposta traz desenhos junto e passa de 200 KB

module.exports = function criarTempo(amb) {   // amb = { fs, arquivo, buscar(url, max) -> texto, agora }
  const { fs, arquivo } = amb, agora = amb.agora || (() => Date.now());
  const linha = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const grau = (v) => (Number.isFinite(Number(v)) && v !== '' && v !== null && Number(v) > -30 && Number(v) < 60 ? Math.round(Number(v)) : null);
  const parte = (p) => (p && typeof p === 'object' && typeof p.resumo === 'string' ? { r: linha(p.resumo, 90), max: grau(p.temp_max), min: grau(p.temp_min), umid: grau2(p.umidade_min), vento: linha(p.int_vento, 30) } : null);
  function grau2(v) { const n = Number(v); return Number.isFinite(n) && v !== '' && v !== null && n >= 0 && n <= 100 ? Math.round(n) : null; }

  // O INMET manda os dois primeiros dias em manhã, tarde e noite, e os outros inteiros. Aqui tudo vira a mesma forma.
  function arrumar(j, codigo) {
    const c = j && typeof j === 'object' ? j[codigo] : null; if (!c || typeof c !== 'object') return null;
    const dias = Object.keys(c).filter(k => /^\d{2}\/\d{2}\/\d{4}$/.test(k)).map(k => {
      const d = c[k], [a, b, e] = k.split('/'), ps = ['manha', 'tarde', 'noite'].map(t => parte(d && d[t])), inteiro = parte(d), l = inteiro ? [inteiro] : ps.filter(Boolean); if (!l.length) return null;
      const n = (f, g) => { const v = l.map(x => x[f]).filter(x => x !== null); return v.length ? g(...v) : null; };
      return { d: `${e}-${b}-${a}`, max: n('max', Math.max), min: n('min', Math.min), umid: n('umid', Math.min), partes: inteiro ? null : ps.map(p => (p ? p.r : '')), r: inteiro ? inteiro.r : '' };
    }).filter(Boolean).sort((x, y) => x.d.localeCompare(y.d)).slice(0, 7);
    return dias.length ? dias : null;
  }
  const ler = () => { try { const d = JSON.parse(fs.readFileSync(arquivo, 'utf-8')); return d && /^\d{7}$/.test(d.codigo) && Array.isArray(d.dias) && Number(d.em) > 0 ? d : null; } catch (e) { return null; } };
  async function previsao(codigo, forcar) {
    codigo = String(codigo || ''); if (!/^\d{7}$/.test(codigo)) return { ok: false, codigo: 'PEDIDO', error: 'Escolha a cidade.' };
    const g = ler(), minha = g && g.codigo === codigo ? g : null; if (minha && !forcar && agora() - minha.em < VALE_POR && agora() >= minha.em) return { ok: true, dias: minha.dias, em: minha.em };
    try {
      const dias = arrumar(JSON.parse(await amb.buscar(ENDERECO + codigo, MAX)), codigo); if (!dias) throw new Error('resposta sem previsão');
      const novo = { codigo, em: agora(), dias }; try { fs.writeFileSync(arquivo, JSON.stringify(novo), 'utf-8'); } catch (e) {}
      return { ok: true, dias, em: novo.em };
    } catch (e) {
      const semRede = /net|ENOTFOUND|ECONN|EAI_AGAIN|INTERNET|tempo esgotado|timeout/i.test(String(e && e.message));
      return minha ? { ok: true, dias: minha.dias, em: minha.em, velha: true } : { ok: false, codigo: semRede ? 'SEM_INTERNET' : 'FORA', error: semRede ? 'Sem internet agora.' : 'O INMET não respondeu. Tente mais tarde.' };
    }
  }
  return { previsao, arrumar };
};

  },
};

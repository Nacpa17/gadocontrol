'use strict';

// ══════════════════════════════════════════════════════════════════════════════
// ── DATAS NO FUSO LOCAL (v6.0) ────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// As datas são guardadas como "AAAA-MM-DD" (o que o campo de data devolve).
// O JavaScript lê esse formato como MEIA-NOITE EM UTC — no Brasil (UTC−3) isso
// é 21h do DIA ANTERIOR. Consequências que existiam antes desta versão:
//   • toda data aparecia um dia antes (nascido 01/01/2024 → "31/12/2023");
//   • quem nasceu no dia 1º ficava com 1 mês a mais de idade;
//   • lançamentos de 01/01 caíam no ano anterior (DRE, LCDPR, relatórios);
//   • depois das 21h, a data padrão "hoje" virava a de amanhã.
// dataLocal() lê "AAAA-MM-DD" como meia-noite LOCAL; qualquer outro valor é
// tratado exatamente como o new Date() de sempre. isoLocal() faz o inverso.
function dataLocal(v) {
  if (v instanceof Date) return new Date(v.getTime());
  if (typeof v === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim());
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  return new Date(v);
}
function isoLocal(d) {
  const x = d instanceof Date ? d : dataLocal(d);
  if (isNaN(x.getTime())) return '';
  const p = n => String(n).padStart(2, '0');
  return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
}
function hojeISO() { return isoLocal(new Date()); }
// ── COMPUTADOR E CELULAR (7.0) ────────────────────────────────────────────────
// A tela é a mesma nos dois. No celular, a ponte.js liga a marca GADO_CELULAR antes de tudo, e o que não existe lá
// (webcam, pendrive, porta serial, botão Sair) dá lugar ao que o aparelho tem.
const CELULAR = !!window.GADO_CELULAR, APARELHO = CELULAR ? 'celular' : 'computador';
// Folha pronta para imprimir ou guardar em PDF. No computador abre em outra janela; no celular, por cima do programa.
function abrirFolha(html, espera = 400, medida) {
  if (CELULAR && window.Cel) return Cel.folha(html);
  const w = medida ? window.open('', '_blank', medida) : window.open('', '_blank'); w.document.write(html); w.document.close(); setTimeout(() => w.print(), espera);
}
// Câmera do próprio celular (camera = true) ou uma foto que já está nele. Devolve a foto já no tamanho das outras.
async function fotoDoCelular(camera, depois) { const f = await window.gadoAPI.pickPhoto(camera); if (!f) return; const d = await lerFotoReduzida(f); if (d) { toast('Foto pronta!', 'success'); depois(d); } }
const jeitosDeFoto = (fn, sim, pula) => [...(CELULAR ? [{label:`${sim}tirar a foto agora`, icon:'camera', color:'#3d8fe0', onclick:`${fn}("webcam")`},{label:`${sim}escolher uma foto pronta`, sub:'Da galeria do celular', icon:'folder', color:'#6ab0de', onclick:`${fn}("celular")`}]
  : [{label:sim?`${sim}pelo celular`:'Pelo celular', sub:'Conecta por WiFi e envia direto', icon:'phone', color:'#3d8fe0', onclick:`${fn}("celular")`},{label:sim?`${sim}pela webcam do PC`:'Pela webcam do PC', sub:'Câmera do computador', icon:'camera', color:'#6ab0de', onclick:`${fn}("webcam")`}]), ...(pula ? [pula] : [])].map(o => ({ ...o, label: o.label.charAt(0).toUpperCase() + o.label.slice(1) }));
// 6.7: o que os arquivos da lida (estoque.js, tarefas.js, lotes.js, sanidade.js e venda.js) oferecem às outras telas.
const Lida = window.Lida = {};

// ── Números na tela (6.3.1) ───────────────────────────────────────────────────
// Antes a tela misturava "1.250 kg" com "0.733 kg/dia". Agora tudo sai no padrão
// brasileiro: vírgula nos decimais e ponto nos milhares.
//   (1234.5).pt(1) → "1.234,5"      nf(450.5) → "450,5"      nf(450) → "450"
if (!Number.prototype.pt) {
  Object.defineProperty(Number.prototype, 'pt', { value: function (casas = 0) {
    const n = Number(this); if (!isFinite(n)) return '0';
    const t = n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
    return /^-0(,0+)?$/.test(t) ? t.slice(1) : t;
  }, writable: true, configurable: true });
}
// Mostra o número com as casas que ele tiver (até "casas"). Texto que não é número sai como está, protegido.
// "1 animal", "2 animais": o número já com a palavra certa.
function qtos(n, um, varios) { return `${nf(n)} ${Number(n) === 1 ? um : varios}`; }
function nf(v, casas = 2) {
  if (v == null || v === '') return '';
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
  if (!isFinite(n)) return escHtml(v);
  return n.toLocaleString('pt-BR', { maximumFractionDigits: casas });
}
// Substitui o antigo .toISOString().slice(0,10), que dava a data em UTC.
if (!Date.prototype.isoLocal) {
  Object.defineProperty(Date.prototype, 'isoLocal', { value: function () { return isoLocal(this); }, writable: true, configurable: true });
}


// ── Segurança: escapar texto antes de jogar na tela ───────────────────────────
// A tela é montada com innerHTML em vários lugares. Se um nome de animal, uma
// anotação ou um brinco tiver "<", ">" ou aspas, isso poderia virar código.
// escHtml() transforma esses caracteres em texto inofensivo. Use sempre que for
// colocar algo digitado pela pessoa (ou vindo do celular) dentro de innerHTML.
function escHtml(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// Para valores que vão dentro de atributos (ex.: value="...").
function escAttr(v) { return escHtml(v); }
// QR Code com a biblioteca que vem no programa (qrcode.js, de Kazuhiko Arase).
// Até a 6.2 a ponte do celular chamava "QRCode", de outra biblioteca que não vem
// no programa, e o QR Code nunca aparecia.
function desenharQR(el, texto, px) {
  if (!el || typeof qrcode !== 'function') return false;
  try {
    const qr = qrcode(0, 'M'); qr.addData(String(texto)); qr.make();
    const n = qr.getModuleCount(), cel = Math.max(2, Math.floor(px / (n + 2)));
    const img = document.createElement('img');
    img.src = qr.createDataURL(cel, cel);   // margem de 1 módulo (+ a borda branca da caixa)
    img.alt = 'QR Code'; img.style.display = 'block';
    el.innerHTML = ''; el.appendChild(img);
    return true;
  } catch (e) { return false; }
}
// 7.0: o mesmo programa no celular. O QR Code leva direto à página do celular.
const PAGINA_DO_CELULAR='https://nacpa17.github.io/gadocontrol/celular/';
window.showUsarNoCelular=function(){
  const o=openModal(`${ic('phone',18)} Usar no celular`,`
    <div class="no-celular">
      <div class="qr"><div id="qr-celular"></div></div>
      <div>
        <p>Aponte a câmera do celular para o quadrado. O GadoControl abre no navegador do celular, com as mesmas telas.</p>
        <ol>
          <li>Ponha na tela do celular, do jeito que ele mostrar. Assim funciona sem internet.</li>
          <li>Comece o teste grátis ou digite a sua chave. A mesma chave vale em 2 celulares: o do dono e o do peão.</li>
          <li>Para levar a fazenda daqui: toque em <b>Exportar Dados</b>, mande o arquivo para o seu WhatsApp e, no celular, toque em <b>Abrir a minha cópia</b>.</li>
        </ol>
      </div>
    </div>
    <div class="alert-bar mt-16" style="background:var(--warn-dim);border:1px solid #e6a81744"><span class="alert-icon">${ic('warning',16)}</span><div class="text-sm" style="color:var(--warn)">Os aparelhos ainda não conversam sozinhos: o que se lança em um não aparece no outro. Escolha um para o dia a dia. Quando quiser passar para o outro, leve a cópia: ela troca tudo o que está lá.</div></div>
    <div class="text-sm text-muted mt-14">Sem câmera? No navegador do celular, digite <b>nacpa17.github.io/gadocontrol</b> e toque em <b>Usar no celular</b>.</div>`,null);
  if(!desenharQR(document.getElementById('qr-celular'),PAGINA_DO_CELULAR,200)) document.querySelector('.no-celular .qr')?.remove();
  return o;
};
// 6.3: valor dentro de um COMANDO de botão (onclick="fn(...)"). escAttr sozinho
// não protege ali: o navegador desfaz o &#39; antes de rodar o comando, então um
// apóstrofo (ou uma barra invertida) num nome ou código quebrava o botão — e um
// arquivo .gado ou planilha preparados podiam rodar código. jsAttr devolve a
// string JavaScript completa, já com aspas: onclick="abrir(${jsAttr(a.id)})".
function jsAttr(v) { return escAttr(JSON.stringify(String(v))); }
// Só deixa passar uma foto que seja mesmo imagem em base64. Qualquer outra
// coisa (inclusive um "src" malandro vindo da rede) é trocada por vazio, então
// nunca vira um atributo perigoso dentro de <img src="...">.
function fotoSegura(v) {
  return (typeof v === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]*$/.test(v)) ? v : '';
}
// Limpa um arquivo de dados que veio DE FORA (importar / restaurar backup).
// Alguém poderia mandar um "backup" com um nome de animal cheio de código
// escondido. Aqui, todo texto perde os caracteres usados para montar código
// (< > ") logo na entrada — então nada perigoso chega a ser exibido depois.
// Mantém intactos os números, as fotos em base64 e o resto dos dados.
// 6.3: o arquivo importado precisa ter a forma dos dados do GadoControl. Antes, um
// arquivo errado (ou adulterado) era aceito e gravado — e o programa podia travar
// em toda abertura. As listas precisam ser listas, os blocos precisam ser blocos.
function dadosImportadosValidos(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return false;
  if (!Array.isArray(d.animals)) return false;
  if (!d.animals.every(a => a && typeof a === 'object' && !Array.isArray(a) && a.id != null && typeof a.id !== 'object')) return false;
  for (const k of ['settings', 'farmProfile']) {
    if (d[k] != null && (typeof d[k] !== 'object' || Array.isArray(d[k]))) return false;
  }
  const modelo = window.SEED_DATA || {};
  for (const k of Object.keys(modelo)) {
    if (d[k] === undefined || d[k] === null) continue;
    if (Array.isArray(modelo[k])) {
      if (!Array.isArray(d[k]) || !d[k].every(x => x && typeof x === 'object' && !Array.isArray(x))) return false;
    } else if (modelo[k] && typeof modelo[k] === 'object') {
      if (typeof d[k] !== 'object' || Array.isArray(d[k])) return false;
    }
  }
  return true;
}
function limparDadosImportados(valor, prof) {
  prof = prof || 0;
  if (prof > 60 || valor == null) return valor;
  if (typeof valor === 'string') return valor.replace(/[<>"]/g, '');
  if (Array.isArray(valor)) return valor.map(v => limparDadosImportados(v, prof + 1));
  if (typeof valor === 'object') {
    const out = {};
    for (const k of Object.keys(valor)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue; // evita poluição
      out[k] = limparDadosImportados(valor[k], prof + 1);
    }
    return out;
  }
  return valor;
}

// ══════════════════════════════════════════════════════════════════════════════
// ── NUMERAÇÃO DOS BOVINOS (v5.9) ──────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Cada bovino tem duas coisas diferentes:
//   id  → chave INTERNA e única. É ela que liga vacinas, pesagens, partos,
//         óbitos etc. ao animal. Nunca muda depois de criada.
//   num → o NÚMERO DO BRINCO que aparece na tela. Pode repetir entre macho e
//         fêmea (boi 1 e vaca 1), mas nunca dentro do mesmo sexo.
// Animais cadastrados antes da v5.9 não têm "num": o número exibido é o
// próprio id — ou seja, para eles NADA muda, e nenhum histórico é tocado.
// Só quando aparece um número repetido entre sexos é que o segundo animal
// ganha um id interno diferente (ex.: "1-F"), mas na tela continua "1".
function numAnimal(a) {
  if (!a) return '';
  return (a.num != null && String(a.num).trim() !== '') ? String(a.num).trim() : String(a.id == null ? '' : a.id);
}
// Compara números ignorando espaços e maiúsculas/minúsculas ("76s" = "76S").
function normNum(v) { return String(v == null ? '' : v).trim().toUpperCase(); }
// Limpa o número digitado: só letras, dígitos, espaço e . _ - / (máx. 20).
// Aspas, < > e afins sairiam na tela e na chave interna — não entram.
function limparNumero(v) {
  return String(v == null ? '' : v).replace(/[^\p{L}\p{N} ._\-\/]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
}
function sexoNome(sex) { return sex === 'M' ? 'macho' : 'fêmea'; }
// Animal do MESMO SEXO que já usa este número (ou null se o número está livre).
function animalComNumero(num, sex, exceptoId) {
  const n = normNum(num); if (!n) return null;
  return STATE.animals.find(x => x.id !== exceptoId && x.sex === sex && normNum(numAnimal(x)) === n) || null;
}
// Gera a chave interna. Usa o próprio número quando está livre (assim o
// animal fica igual aos antigos); só acrescenta o sexo se já houver alguém
// com esse id — o que acontece quando o número repete entre macho e fêmea.
function gerarIdInterno(num, sex) {
  const base = String(num).trim();
  if (!STATE.animals.some(x => x.id === base)) return base;
  let cand = base + '-' + sex, k = 2;
  while (STATE.animals.some(x => x.id === cand)) cand = base + '-' + sex + (k++);
  return cand;
}
// Ordem natural pelo número: 2 vem antes de 10, "76s" fica junto do 76.
// Mesmo número (boi 1 e vaca 1): fêmea primeiro, depois macho.
function compararNumero(a, b) {
  const c = numAnimal(a).localeCompare(numAnimal(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
  if (c) return c;
  if (a.sex !== b.sex) return a.sex === 'F' ? -1 : 1;
  return (a.name || '').localeCompare(b.name || '', 'pt-BR');
}
function ordenarPorNumero(lista) { return (lista || []).slice().sort(compararNumero); }
// Número para textos gravados (ex.: anotação da venda). Só acrescenta ♀/♂
// quando o mesmo número existe nos dois sexos — senão fica só o número.
function numComSexoSeRepetido(a) {
  if (!a) return '';
  const n = numAnimal(a);
  const outro = STATE.animals.some(x => x.id !== a.id && x.sex !== a.sex && normNum(numAnimal(x)) === normNum(n));
  return outro ? n + (a.sex === 'M' ? '♂' : '♀') : n;
}
// Transforma o que a pessoa DIGITOU (ex.: "21" no campo Mãe) no animal certo.
// O sexo resolve a ambiguidade: mãe é sempre fêmea, pai é sempre macho.
function resolverAnimalDigitado(texto, sex) {
  const t = String(texto == null ? '' : texto).trim(); if (!t) return null;
  const doSexo = x => !sex || x.sex === sex;
  return STATE.animals.find(x => normNum(numAnimal(x)) === normNum(t) && doSexo(x))
      || STATE.animals.find(x => x.id === t && doSexo(x))   // id interno (dados antigos)
      || null;
}
// Mostra uma referência (mãe/pai) pelo número atual do animal. Se não houver
// animal com esse id (ex.: touro de fora, "76s"), mostra o texto como foi digitado.
function numDaReferencia(ref) {
  if (ref == null || ref === '') return '';
  const a = STATE.animals.find(x => x.id === ref);
  return a ? numAnimal(a) : String(ref);
}
// Próximo número livre (considera os números exibidos, não as chaves internas).
function proximoNumeroLivre(extrasUsados) {
  const usados = new Set(STATE.animals.map(a => normNum(numAnimal(a))));
  (extrasUsados || []).forEach(n => usados.add(normNum(n)));
  const nums = STATE.animals.map(a => parseInt(numAnimal(a), 10)).filter(n => !isNaN(n));
  (extrasUsados || []).forEach(n => { const v = parseInt(n, 10); if (!isNaN(v)) nums.push(v); });
  let n = (nums.length ? Math.max(...nums) : 0) + 1;
  while (usados.has(String(n))) n++;
  return String(n);
}

// ══════════════════════════════════════════════════════════════════════════════
// ── REPRODUÇÃO (v6.0): previsão de parto, intervalo entre partos, parentesco ──
// ══════════════════════════════════════════════════════════════════════════════
// Duração média da gestação por raça da mãe (dias). Zebuínos gestam mais que
// taurinos: usar 283 para todos fazia a vaca Nelore "atrasar" ~10 dias.
const GESTACAO_RACA = { 'Nelore':293, 'Gir':288, 'Guzerá':292, 'Tabapuã':292, 'Brahman':292,
  'Angus':282, 'Aberdeen Angus':282, 'Senepol':283, 'Simental':287, 'Limousin':287,
  'Charolês':287, 'Brangus':285, 'Canchim':287, 'Girolando':285, 'Mestiço':287 };
const TIPOS_SERVICO = ['Cobertura (Touro)', 'IA (Inseminação)', 'IATF'];
function configRebanho() { return (STATE.farmProfile && STATE.farmProfile.bovineSettings) || {}; }
// Dias de gestação: valor fixo da Config. Rebanho (se informado) ou pela raça.
function diasGestacao(femea) {
  const fixo = parseInt(configRebanho().gestationDays, 10);
  if (fixo >= 260 && fixo <= 310) return fixo;
  const r = femea && femea.breed;
  if (GESTACAO_RACA[r]) return GESTACAO_RACA[r];
  // raça com complemento ("Nelore PO", "1/2 Angus"): usa a raça conhecida contida no nome
  const n = String(r || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const k = Object.keys(GESTACAO_RACA).sort((a, b) => b.length - a.length)
    .find(x => n.includes(x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()));
  return k ? GESTACAO_RACA[k] : 287;
}
// 1 arroba = 15 kg de carcaça. Rendimento médio de 52% do peso vivo, o mesmo do
// Rebanho Valorizado, da venda e do simulador.
// 6.7: com 10 cabeças lançadas em Abates, passa a valer a média da própria fazenda (ou o número que a pessoa puser).
const RENDIMENTO_CARCACA = 0.52;
const rendimentoCarcaca = () => window.Lida&&Lida.rendimento ? Lida.rendimento() : RENDIMENTO_CARCACA;
const pctCarcaca = () => window.Lida&&Lida.pctRend ? Lida.pctRend() : '52%';
function arrobasDe(kgVivo) { return (Number(kgVivo) || 0) * rendimentoCarcaca() / 15; }
function addDias(data, n) { const d = dataLocal(data); d.setDate(d.getDate() + n); return d; }
// Dias de calendário de hoje até a data (negativo = já passou).
function diasAte(data) {
  const h = new Date(); h.setHours(0, 0, 0, 0);
  const d = dataLocal(data); d.setHours(0, 0, 0, 0);
  return Math.round((d - h) / 86400000);
}
// Melhor data da concepção para um evento de serviço/gestação.
function dataServico(ev) {
  if (!ev) return null;
  if (ev.iaDate) return ev.iaDate;
  if (ev.date) return ev.date;
  if (ev.cioStopDate) return isoLocal(addDias(ev.cioStopDate, -30));
  return null;
}
// Situação reprodutiva atual de uma fêmea: gestação confirmada aberta ou, se
// não houver, o último serviço (cobertura/IA/IATF) ainda sem diagnóstico.
// Tudo que vem ANTES do último parto/aborto é passado e não conta — assim um
// parto lançado pelo formulário genérico também encerra a previsão.
function situacaoReprodutiva(femea) {
  if (!femea || femea.sex !== 'F') return null;
  const evs = (STATE.reproEvents || []).filter(r => r.animalId === femea.id && r.date)
    .sort((x, y) => String(x.date).localeCompare(String(y.date)));
  let fim = '';
  evs.forEach(r => { if ((r.type === 'Parto' || r.type === 'Aborto') && r.date > fim) fim = r.date; });
  const depois = evs.filter(r => r.date > fim && !r.closed);
  const gest = depois.filter(r => r.type === 'Gestação' && r.confirmed).pop();
  const servs = depois.filter(r => TIPOS_SERVICO.includes(r.type));
  let ev = null, confirmada = false, concepcao = null;
  if (gest) {
    ev = gest; confirmada = true;
    // a gestação confirmada costuma vir dias depois da cobertura: conta da cobertura
    const serv = servs.filter(s => s.date <= gest.date && diasEntre(s.date, gest.date) <= 150).pop();
    concepcao = serv ? dataServico(serv) : (gest.iaDate || gest.date);
  } else if (servs.length) {
    ev = servs[servs.length - 1];
    concepcao = dataServico(ev);
    if (!concepcao || diasAte(concepcao) < -320) return null;   // serviço antigo demais
  } else return null;
  if (!concepcao) return null;
  const previsao = addDias(concepcao, diasGestacao(femea));
  return { femea, ev, confirmada, concepcao, previsao, dias: diasAte(previsao), duracao: diasGestacao(femea) };
}
function diasEntre(a, b) { return Math.round((dataLocal(b) - dataLocal(a)) / 86400000); }
// Todas as gestações/serviços em andamento do rebanho, de quem pare primeiro.
function gestacoesPrevistas() {
  return STATE.animals.filter(a => a.sex === 'F' && a.status === 'Ativo')
    .map(situacaoReprodutiva).filter(Boolean).sort((x, y) => x.dias - y.dias);
}
// v6.2: evento que traz o pai da gestação em andamento. A gestação confirmada
// nem sempre tem o touro — ele costuma estar na cobertura/IA lançada antes.
function paiDaGestacao(femea) {
  const s = situacaoReprodutiva(femea); if (!s || !s.ev) return null;
  if (s.ev.fatherId || s.ev.fatherBreed) return s.ev;
  const cands = (STATE.reproEvents || []).filter(r => r.animalId === femea.id && !r.closed && r.date &&
    r.date <= s.ev.date && diasEntre(r.date, s.ev.date) <= 150 && (r.fatherId || r.fatherBreed) &&
    (r.type === 'Gestação' || TIPOS_SERVICO.includes(r.type)))
    .sort((x, y) => String(x.date).localeCompare(String(y.date)));
  return cands.pop() || null;
}
// Raça sugerida para a cria: a da mãe; se o pai é de outra raça, "Mestiço".
function racaDaCria(mae, racaPai) {
  const rm = (mae && mae.breed) || 'Mestiço';
  if (!racaPai) return rm;
  const base = r => normCab(r).split(' ')[0];   // "Nelore PO" = Nelore
  return base(rm) === base(racaPai) ? rm : 'Mestiço';
}
// Crias desta mãe já cadastradas perto da data do parto e sem parto ligado
// (ex.: cadastraram o bezerro em Bovinos antes de lançar o parto).
function criasSemParto(mae, data) {
  if (!mae || !data) return [];
  const ligadas = new Set();
  (STATE.reproEvents || []).forEach(r => { if (r.calfId) ligadas.add(r.calfId); (r.calfIds || []).forEach(id => ligadas.add(id)); });
  return ordenarPorNumero(STATE.animals.filter(a => a.motherId === mae.id && a.birthDate && !ligadas.has(a.id) &&
    Math.abs(diasEntre(a.birthDate, data)) <= 10));
}
// Previsão para UM evento (formulário, ficha, listas antigas).
function previsaoDoEvento(ev) {
  if (!ev) return null;
  const f = STATE.animals.find(a => a.id === ev.animalId);
  const s = f && situacaoReprodutiva(f);
  if (s && s.ev && s.ev.id === ev.id) return s.previsao;
  if (ev.type === 'Gestação' || TIPOS_SERVICO.includes(ev.type)) {
    const c = dataServico(ev); return c ? addDias(c, diasGestacao(f)) : null;
  }
  return null;
}

// ── Intervalo entre partos (IEP) ──
function limiteIEPdias() { const m = parseFloat(configRebanho().iepMaxMonths); return Math.round((m >= 10 && m <= 36 ? m : 15) * 30.44); }
function emMeses(dias) { return dias == null ? null : dias / 30.44; }
function fmtMeses(dias) { return dias == null ? '—' : emMeses(dias).toFixed(1).replace('.', ',') + ' meses'; }
// Partos de mesma data contam uma vez (gêmeos). Intervalos menores que uma
// gestação (~9 meses) são erro de data: ficam fora da média e são apontados.
function iepVaca(a) {
  const ds = [...new Set((STATE.reproEvents || []).filter(r => r.animalId === a.id && r.type === 'Parto' && r.date).map(r => r.date))].sort();
  const ints = []; let suspeitos = 0;
  for (let i = 1; i < ds.length; i++) {
    const d = diasEntre(ds[i - 1], ds[i]);
    if (d < 270) { suspeitos++; continue; }
    ints.push(d);
  }
  const media = ints.length ? Math.round(ints.reduce((s, x) => s + x, 0) / ints.length) : null;
  return { partos: ds.length, n: ints.length, media, ultimo: ints.length ? ints[ints.length - 1] : null, suspeitos, ultimoParto: ds[ds.length - 1] || null };
}
function vacasComIEP() {
  return STATE.animals.filter(a => a.sex === 'F' && a.status === 'Ativo')
    .map(a => ({ a, iep: iepVaca(a) })).filter(x => x.iep.n > 0 || x.iep.suspeitos > 0);
}

// ── Parentesco (consanguinidade) ──
// mãe/pai podem ser chave de animal do rebanho ou texto livre (touro de fora,
// "76s"): comparar as referências como texto cobre os dois casos.
function animalPorRef(ref) { return ref ? STATE.animals.find(x => x.id === ref) || null : null; }
function parentesco(femea, touro) {
  if (!femea || !touro || femea.id === touro.id) return null;
  const F = femea, T = touro;
  if (F.fatherId && F.fatherId === T.id) return { grau: 'alto', curto: 'PAI dela', texto: 'é o PAI desta vaca' };
  if (T.motherId && T.motherId === F.id) return { grau: 'alto', curto: 'FILHO dela', texto: 'é FILHO desta vaca' };
  const mesmaMae = F.motherId && F.motherId === T.motherId, mesmoPai = F.fatherId && F.fatherId === T.fatherId;
  if (mesmaMae && mesmoPai) return { grau: 'alto', curto: 'IRMÃO', texto: 'é IRMÃO desta vaca (mesma mãe e mesmo pai)' };
  if (mesmaMae) return { grau: 'medio', curto: 'IRMÃO (mãe)', texto: 'é IRMÃO desta vaca por parte de mãe' };
  if (mesmoPai) return { grau: 'medio', curto: 'MEIO-IRMÃO', texto: 'é MEIO-IRMÃO desta vaca por parte de pai' };
  const maeF = animalPorRef(F.motherId), paiF = animalPorRef(F.fatherId), maeT = animalPorRef(T.motherId), paiT = animalPorRef(T.fatherId);
  if ((maeF && maeF.fatherId === T.id) || (paiF && paiF.fatherId === T.id)) return { grau: 'medio', curto: 'AVÔ', texto: 'é AVÔ desta vaca' };
  if ((maeT && maeT.motherId === F.id) || (paiT && paiT.motherId === F.id)) return { grau: 'medio', curto: 'NETO', texto: 'é NETO desta vaca' };
  const irmaos = (x, y) => x && y && x.id !== y.id && ((x.motherId && x.motherId === y.motherId) || (x.fatherId && x.fatherId === y.fatherId));
  if (irmaos(T, maeF) || irmaos(T, paiF)) return { grau: 'baixo', curto: 'TIO', texto: 'é TIO desta vaca' };
  if (irmaos(F, maeT) || irmaos(F, paiT)) return { grau: 'baixo', curto: 'SOBRINHO', texto: 'é SOBRINHO desta vaca' };
  if ([maeF, paiF].some(x => [maeT, paiT].some(y => irmaos(x, y)))) return { grau: 'baixo', curto: 'PRIMO', texto: 'é PRIMO desta vaca' };
  return null;
}

// ── Touro = reprodutor marcado (v6.1) ──
// Antes, todo macho não castrado com mais de 36 meses virava "Touro" sozinho.
// Agora touro é só o macho que o produtor marca como reprodutor (cadastro do
// animal, tela "Marcar touros" ou ao usá-lo numa cobertura). Os outros machos
// adultos — castrados ou não — são boi (engorda).
function ehTouro(a) { return !!(a && a.sex === 'M' && a.reprodutor && !a.castrated); }
function tourosReprodutores() { return STATE.animals.filter(a => a.status === 'Ativo' && ehTouro(a)); }
// Machos inteiros com 18+ meses (ou sem data de nascimento) ainda não marcados —
// aparecem à parte na lista da cobertura.
function idadeOuNull(a) { return calcAgeMonths(a.birthDate); }
function machosNaoMarcados() {
  return STATE.animals.filter(a => { if (a.sex !== 'M' || a.status !== 'Ativo' || a.castrated || a.reprodutor) return false;
    const m = idadeOuNull(a); return m === null || m >= 18; });
}
// Migração única: quem já aparece como PAI de alguma cria ou numa cobertura (ou
// está anotado como touro) fica marcado como reprodutor; os demais machos passam
// a boi. Roda uma vez só.
function migrarReprodutores() {
  if (STATE.settings && STATE.settings.reprodutorMigrado) return null;
  const pais = new Set();
  (STATE.animals || []).forEach(a => { if (a.fatherId) pais.add(a.fatherId); });
  (STATE.reproEvents || []).forEach(r => { if (r.fatherId && r.fatherId !== '__ia__') pais.add(r.fatherId); });
  // o produtor já indicou que é touro: está num pasto/lote de touros ou a
  // observação começa com "touro" ou "reprodutor" (ex.: "Touro — compra 07/22")
  const adulto = a => { const m = idadeOuNull(a); return m === null || m >= 18; };   // sem data = touro comprado, em geral
  const ehAnotado = a => adulto(a) &&
    (/\b(touros?|reprodut)/i.test(a.lot || '') || /^\s*(touro|reprodutor)\b/i.test(a.notes || ''));
  let marcados = 0, viraramBoi = 0;
  (STATE.animals || []).forEach(a => {
    if (a.sex !== 'M' || a.reprodutor !== undefined) return;
    if (!a.castrated && (pais.has(a.id) || ehAnotado(a))) { a.reprodutor = true; if (a.status === 'Ativo') marcados++; }
    else if (a.status === 'Ativo' && !a.castrated && (calcAgeMonths(a.birthDate) || 0) > 36) viraramBoi++;   // pela regra antiga, era "Touro"
  });
  STATE.settings = STATE.settings || {};
  STATE.settings.reprodutorMigrado = true;
  return { marcados, viraramBoi };
}

// ── Desmame ──
// Um único padrão para todo o sistema (antes: 7 meses na classificação e 8
// na indicação de venda, enquanto a tela dizia "Padrão: 8 meses").
function idadeDesmame() { const m = parseInt(configRebanho().weaningAge, 10); return m >= 3 && m <= 14 ? m : 8; }
// Bezerros chegando (até 15 dias antes) ou já na idade de desmame e ainda não
// desmamados. Depois de 6 meses passados da idade, para de avisar. Em fazendas
// de recria/engorda (que compram animais já desmamados) só entram os nascidos
// na fazenda — com mãe cadastrada.
function bezerrosDesmame() {
  const wDias = Math.round(idadeDesmame() * 30.44);
  const modo = (STATE.farmProfile && STATE.farmProfile.farmingMode) || 'misto';
  const soNascidosAqui = modo === 'recria' || modo === 'engorda';
  return STATE.animals
    .filter(a => a.status === 'Ativo' && a.birthDate && !a.weanedAt && (!soNascidosAqui || a.motherId))
    .map(a => { const idade = -diasAte(a.birthDate); return { a, idade, falta: wDias - idade }; })
    .filter(x => x.idade >= 0 && x.falta <= 15 && x.idade <= wDias + 183)
    .map(x => ({ ...x, pronto: x.falta <= 0 }))
    .sort((x, y) => x.falta - y.falta);
}

// ── Preferências visuais (Config. Rebanho) ──────────────────────────────────
const COR_SEXO_PADRAO = { F: '#c97b84', M: '#3d8fe0' };
// Cor do "bonequinho" de cada sexo. Só aceita cor no formato #rrggbb — a cor vai
// dentro de style="...", então qualquer outra coisa é descartada (segurança).
function corSexo(sex) {
  const s = sex === 'M' ? 'M' : 'F';
  const c = STATE && STATE.settings && STATE.settings.sexColors && STATE.settings.sexColors[s];
  return (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) ? c : COR_SEXO_PADRAO[s];
}
window.corSexo = corSexo;   // usado pelo ic() para pintar ♀/♂ em todo o sistema
// 6.5: o número aparece como um brinco, na cor do sexo. A tinta é clara ou escura, a que der melhor leitura.
function tintaSobre(cor) {
  const [r,g,b]=[1,3,5].map(i=>{ const v=parseInt(cor.slice(i,i+2),16)/255; return v<=.03928?v/12.92:((v+.055)/1.055)**2.4; }), l=.2126*r+.7152*g+.0722*b;
  return (l+.05)/.056 >= 1.05/(l+.05) ? '#1c1503' : '#ffffff';
}
function brinco(num, sex, extra) {
  const c=corSexo(sex);
  return `<span class="brinco${extra?' '+extra:''}" style="--brinco:${c};--brinco-tinta:${tintaSobre(c)}">${escHtml(num)}</span>`;
}
const ROTULOS_NUMERO = ['Nº', 'ID', 'NÚMERO', 'BRINCO'];
function rotuloNum() {
  const r = STATE && STATE.settings && STATE.settings.numLabel;
  return ROTULOS_NUMERO.includes(r) ? r : 'Nº';
}

// ── State ─────────────────────────────────────────────────────────────────────
// 6.7: as listas da lida. Uma lista só, usada para criar, para começar do zero e para apagar os exemplos.
const LISTAS_DA_LIDA = ['stock','stockMoves','feedPlans','feedLog','tasks','taskLog','daysOff','groups','slaughters','treatments','counts','moves','incidents','turnouts','bullExams','iatf','checks','purchases','contacts','boarding','dryoffs','invoices'];
let STATE = { animals:[], otherAnimals:[], deaths:[], reproEvents:[], vaccines:[], applications:[], financial:[], pastures:[], weightRecords:[], assets:[], maintenance:[], rainfall:[], milkRecords:[], notes:[], workers:[], workLogs:[], priceHistory:[], properties:[], payables:[], budget:[], gtas:[], farmProfile:{}, settings:{theme:'dark',activeProperty:''} };
let currentPage = 'dashboard';
let APP_MODE = 'office'; // 'field' | 'office'
let filters = { lote:'', status:'Ativo', sex:'Todos', search:'', breed:'Todas', age:'Todas', flag:'Todos', minWeight:'', maxWeight:'', jeito:'' };

// ── Constants ─────────────────────────────────────────────────────────────────
const BOVINE_BREEDS = ['Nelore','Senepol','Angus','Brangus','Brahman','Girolando','Gir','Guzerá','Tabapuã','Canchim','Simental','Limousin','Charolês','Aberdeen Angus','Mestiço'];
const EQUINE_BREEDS = ['Quarto de Milha','Mangalarga','Appaloosa','Árabe','Lusitano','Crioulo','Campolina','Mestiço'];
const MULE_BREEDS   = ['Muar','Jumento','Jegue','Mestiço'];
const SWINE_BREEDS  = ['Landrace','Large White','Duroc','Pietrain','Caipira','Mestiço'];
const GOAT_BREEDS   = ['Boer','Saanen','Anglo-Nubiano','Toggenburg','Parda Alpina','Mestiço'];
const BIRD_BREEDS   = ['Ganso Comum','Ganso Africano','Galinha Caipira','Pato','Marreco','Peru','Galinha d\'Angola','Mestiço'];
const OTHER_BREEDS  = ['Sem raça definida','Mestiço','Outra'];

const ESPECIE_PLURAL = { 'Equino':'Equinos','Muar':'Muares','Suíno':'Suínos','Ave':'Aves','Caprino':'Caprinos','Ovino':'Ovinos','Outras Espécies':'Outras espécies' };
const SPECIES_CONFIG = {
  'Equino':          { emoji:''+ic('horse',16)+'', iconName:'horse', subtypes:['Cavalo','Égua','Potro','Potra'],                breeds: EQUINE_BREEDS, color:'#8B7355' },
  'Muar':            { emoji:''+ic('horse',16)+'', iconName:'horse', subtypes:['Burro','Mula','Jumento','Jegue'],               breeds: MULE_BREEDS,   color:'#7a6348' },
  'Suíno':           { emoji:''+ic('pig',16)+'', iconName:'pig',   subtypes:['Porco','Porca','Leitão','Leitoa','Cachaço'],    breeds: SWINE_BREEDS,  color:'#FF8C94' },
  'Ave':             { emoji:''+ic('bird',16)+'', iconName:'bird',  subtypes:['Ganso','Pato','Marreco','Galinha','Galo','Frango','Peru','Galinha d\'Angola'], breeds: BIRD_BREEDS, color:'#E8C840' },
  'Caprino':         { emoji:''+ic('goat',16)+'', iconName:'goat',  subtypes:['Bode','Cabra','Cabrito'],                       breeds: GOAT_BREEDS,   color:'#C4A35A' },
  'Ovino':           { emoji:''+ic('sheep',16)+'', iconName:'sheep', subtypes:['Carneiro','Ovelha','Cordeiro'],                 breeds: ['Santa Inês','Dorper','Morada Nova','Mestiço'], color:'#D8C8A8' },
  'Outras Espécies': { emoji:''+ic('paw',16)+'', iconName:'paw',   subtypes:['Cão','Gato','Coelho','Abelha (colmeia)','Peixe (tanque)','Outro'], breeds: OTHER_BREEDS, color:'#9c88b5' },
};

const DEATH_CAUSES = ['Intoxicação — erva ou cobra','Doença — Clostridiose (Perna Dura)','Doença — Febre Aftosa','Pisoteamento','Aborto — má formação fetal','Natimorto','Causa indeterminada','Predador','Acidente / Trauma','Afogamento','Serpente','Velhice','Outra'];

// ── PATRIMÔNIO: categorias e sugestões de utensílios ──────────────────────────
const ASSET_CATEGORIES = {
  'Ferramenta Manual':   { emoji:''+ic('wrench',16)+'', color:'#c4884a', items:['Martelo','Marreta','Marreta de 5kg','Chave de fenda','Chave Philips','Chave inglesa','Chave de grifo','Alicate','Alicate de pressão','Alicate universal','Serrote','Serra','Arco de serra','Enxada','Enxadão','Foice','Facão','Machado','Machadinha','Pá','Pá de bico','Picareta','Cavadeira','Cavadeira articulada','Rastelo','Ancinho','Vanga','Formão','Torquês','Grosa','Lima','Esmeril','Furadeira manual','Talhadeira','Ponteiro','Nível','Prumo','Trena','Metro','Esquadro','Espátula','Colher de pedreiro','Desempenadeira','Peneira','Carrinho de mão','Carriola'] },
  'Ferramenta Elétrica': { emoji:''+ic('bolt',16)+'', color:'#e6a817', items:['Furadeira','Furadeira de impacto','Parafusadeira','Esmerilhadeira','Serra circular','Serra tico-tico','Serra mármore','Lixadeira','Plaina elétrica','Roçadeira','Motosserra','Soprador','Aparador de grama','Compressor de ar','Solda / Máquina de solda','Lavadora de alta pressão','Bomba d\'água','Motobomba'] },
  'Veículo':             { emoji:''+ic('tractor',16)+'', color:'#4a9e6e', items:['Trator','Caminhão','Caminhonete','Carro','Motocicleta','Quadriciclo','Reboque','Carreta','Carroça','Charrete','Bicicleta','Trator cortador'] },
  'Implemento Agrícola': { emoji:''+ic('wheat',16)+'', color:'#7ec8a4', items:['Arado','Grade aradora','Plantadeira','Semeadora','Pulverizador','Roçadeira acoplada','Ensiladeira','Distribuidor de calcário','Sulcador','Subsolador','Colhedeira','Carreta agrícola','Tanque pipa'] },
  'Equipamento Pecuário':{ emoji:''+ic('cow',16)+'', color:'#c97b84', items:['Balança','Balança de gado','Tronco de contenção','Brete','Seringa','Seringa automática','Pistola de vacina','Ferro de marcar','Ferro quente','Boca de lobo','Casqueador','Descornador','Bebedouro','Cocho','Cocho de sal','Saleiro','Comedouro','Ordenhadeira','Botijão de sêmen','Botijão de nitrogênio','Aplicador de brinco','Brinco (caixa)','Mangueira','Cordas','Cabresto','Cangalha','Sela','Arreio','Bruaca'] },
  'Cerca / Estrutura':   { emoji:''+ic('cone',16)+'', color:'#8B7355', items:['Rolo de arame liso','Rolo de arame farpado','Cerca elétrica (aparelho)','Isolador','Mourão','Palanque','Esticador','Grampo (caixa)','Porteira','Tela','Alambrado','Poste'] },
  'Utensílio Geral':     { emoji:''+ic('toolbox',16)+'', color:'#6ab0de', items:['Balde','Baldes (conjunto)','Bombona','Galão','Tambor','Lona','Corda','Barbante','Fita métrica','Caixa d\'água','Regador','Mangueira de jardim','Vassoura','Rodo','Escada','Escada de alumínio','Botas','Luvas','Capacete','EPI (kit)','Lanterna','Gerador','Extensão elétrica','Caixa de ferramentas'] },
  'Insumo / Estoque':    { emoji:''+ic('box',16)+'', color:'#f0a500', items:['Saco de ração','Saco de sal mineral','Saco de milho','Saco de adubo','Saco de calcário','Saco de sementes','Fardos de feno','Silagem (ton)','Vermífugo (frascos)','Vacina (doses)','Medicamentos','Óleo diesel (litros)','Gasolina (litros)','Combustível'] },
};

const ASSET_CONDITIONS = ['Novo','Bom','Regular','Precisa reparo','Sucata'];

const CAT_COLORS = {
  'Bezerra':'#f0a500','Bezerro':'#f0a500',
  'Novilha':'#7ec8a4','Novilha Erá':'#7ec8a4',
  'Garrote':'#6ab0de','Boi Magro / Garrote Velho':'#6ab0de',
  'Vaca Adulta (Matriz)':'#c97b84','Touro':'#8e5c9e',
  'Boi Gordo':'#5c7a3e','Não classificado':'#666',
};

// ── Helpers ────────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
function fmtDate(d) { return d ? dataLocal(d).toLocaleDateString('pt-BR') : '—'; }
function fmt(n)     { return (n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
function uid()      { return 'id_'+Date.now()+'_'+Math.random().toString(36).slice(2,7); }


// ── Máscara de CPF/CNPJ ────────────────────────────────────────────────────────
window.maskCpfCnpj=function(el){
  let v=el.value.replace(/\D/g,'');
  if(v.length<=11){
    v=v.replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d)/,'$1.$2').replace(/(\d{3})(\d{1,2})$/,'$1-$2');
  }else{
    v=v.slice(0,14).replace(/^(\d{2})(\d)/,'$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/,'$1.$2.$3')
       .replace(/\.(\d{3})(\d)/,'.$1/$2').replace(/(\d{4})(\d)/,'$1-$2');
  }
  el.value=v;
};

function calcAgeMonths(bd) {
  if (!bd) return null;
  const b=dataLocal(bd),n=new Date();
  return (n.getFullYear()-b.getFullYear())*12+(n.getMonth()-b.getMonth());
}

function classifyAnimal(a) {
  const age = calcAgeMonths(a.birthDate);
  const wean = idadeDesmame();   // v6.0: um só padrão (8 meses) no sistema todo
  // v6.1: touro = reprodutor marcado (não é mais pela idade). Vale também para o
  // touro comprado sem data de nascimento; bezerro marcado espera desmamar.
  if (ehTouro(a) && (age===null || age>wean)) return 'Touro';
  if (age===null) return 'Não classificado';
  if (age<=wean) return a.sex==='F'?'Bezerra':'Bezerro';       // até desmame = bezerro(a)
  if (age<=18) return a.sex==='F'?'Novilha':'Garrote';         // depois vira garrote/novilha
  if (age<=36) {
    if (a.sex==='F') return a.hadFirstBirth?'Vaca Adulta (Matriz)':'Novilha Erá';
    return 'Boi Magro / Garrote Velho';
  }
  if (a.sex==='F') return 'Vaca Adulta (Matriz)';
  return 'Boi Gordo';   // v6.1: macho adulto que não é reprodutor = boi (engorda), castrado ou não
}


// ══════════════════════════════════════════════════════════════════════════════
// ── ANÁLISE POR IDADE: peso esperado e ponto de venda ──────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Curva de referência (Nelore/mestiço, pasto). kg vivo esperado por idade.
const WEIGHT_CURVE = {
  // kg vivo esperado — pasto (sem suplementação pesada)
  pasto: [
    {m:0,M:32,F:30},{m:8,M:190,F:175},{m:12,M:250,F:230},{m:18,M:330,F:300},
    {m:24,M:400,F:360},{m:30,M:450,F:400},{m:36,M:500,F:430},{m:48,M:540,F:460},
  ],
  // confinamento — ganho bem mais rápido
  confinamento: [
    {m:0,M:32,F:30},{m:8,M:220,F:200},{m:12,M:310,F:280},{m:18,M:430,F:380},
    {m:24,M:520,F:450},{m:30,M:560,F:480},{m:36,M:590,F:500},{m:48,M:610,F:520},
  ],
};

// Fator por raça sobre a curva base
const BREED_FACTOR = {
  'Nelore':1.00,'Senepol':1.06,'Angus':1.08,'Aberdeen Angus':1.08,'Brangus':1.06,
  'Brahman':1.04,'Canchim':1.05,'Simental':1.10,'Limousin':1.10,'Charolês':1.12,
  'Guzerá':0.98,'Gir':0.94,'Girolando':0.96,'Tabapuã':1.00,'Mestiço':0.98,
};

// Peso teto de venda (kg vivo) por raça e tipo de criação
function ceilingWeight(a) {
  const raising = a.raising === 'confinamento' ? 'confinamento' : 'pasto';
  const f = BREED_FACTOR[a.breed] ?? 1.0;
  const base = raising === 'confinamento'
    ? (a.sex === 'F' ? 480 : 560)
    : (a.sex === 'F' ? 440 : 500);
  return Math.round(base * f);
}

function expectedWeight(ageMonths, sex, raising, breed) {
  if (ageMonths == null) return null;
  const curve = WEIGHT_CURVE[raising === 'confinamento' ? 'confinamento' : 'pasto'];
  const k = sex === 'F' ? 'F' : 'M';
  const f = BREED_FACTOR[breed] ?? 1.0;
  let base;
  if (ageMonths >= 48) base = curve[curve.length-1][k];
  else {
    base = curve[0][k];
    for (let i = 0; i < curve.length - 1; i++) {
      const x = curve[i], y = curve[i+1];
      if (ageMonths >= x.m && ageMonths <= y.m) {
        const t = (ageMonths - x.m) / (y.m - x.m);
        base = x[k] + (y[k] - x[k]) * t;
        break;
      }
    }
  }
  return Math.round(base * f);
}

// Situação do animal: peso vs esperado + recomendação de venda
function animalStatus(a) {
  const age = calcAgeMonths(a.birthDate);
  const raising = a.raising === 'confinamento' ? 'confinamento' : 'pasto';
  const conf = raising === 'confinamento';
  const exp = expectedWeight(age, a.sex, raising, a.breed);
  const bs = STATE.farmProfile?.bovineSettings || {};

  // ── Foco de produção (modalidade) da fazenda ──
  // Cada foco tem um "produto" e um alvo de venda diferente:
  //  • Cria    → vende o BEZERRO no desmame (por idade, não por peso de abate)
  //  • Recria  → vende o BOI MAGRO (animal para engordar em outra fase/fazenda)
  //  • Engorda → vende o BOI GORDO (peso de abate)
  //  • Misto / Ciclo completo → também vende no peso de abate (boi gordo)
  const mode = (STATE.farmProfile && STATE.farmProfile.farmingMode) || 'misto';
  const ceilDefault = ceilingWeight(a);
  const gordoKg = (a.sex==='M' && bs.maleSellWeight) ? bs.maleSellWeight
                : (mode==='engorda' ? Math.max(560, ceilDefault) : ceilDefault);
  const magroKg = bs.recriaSellWeight || (a.sex==='F' ? 330 : 380);
  const weanMonths = idadeDesmame();

  // Alvo efetivo conforme o foco (usado no "Pronto para venda" e no Teto de venda)
  let targetKg, targetName;
  if (mode==='recria')       { targetKg = magroKg; targetName = 'boi magro'; }
  else if (mode==='engorda') { targetKg = gordoKg; targetName = 'boi gordo'; }
  else                       { targetKg = gordoKg; targetName = 'venda'; } // misto / cria (cria vende por idade)
  const ceil = targetKg;

  const w = a.weight || 0;
  const hasWeight = w > 0;
  const pct = (hasWeight && exp) ? (w / exp) * 100 : null;

  let weightFlag='sem-peso', weightLabel='Sem pesagem', weightColor='#8899aa';
  if (pct !== null) {
    if (pct < 85)       { weightFlag='abaixo'; weightLabel='Abaixo do peso'; weightColor='#e05252'; }
    else if (pct > 115) { weightFlag='acima';  weightLabel='Acima do peso';  weightColor='#4a9e6e'; }
    else                { weightFlag='normal'; weightLabel='Peso adequado';  weightColor='#7ec8a4'; }
  }

  // Idades de referência (quando não há pesagem) por foco e tipo de criação
  const idadeVenda   = mode==='recria' ? (conf?14:22) : (conf?20:30);
  const idadeEngorda = conf ? 12 : 20;

  const maxFemAge = (bs.femaleMaxAge || 7) * 12; // em meses
  const maxBirths = bs.femaleMaxBirths || 7;
  const birthCount = (STATE.reproEvents||[]).filter(r=>r.type==='Parto'&&r.animalId===a.id).length;
  const tooManyBirths = (!a.sex || a.sex==='F') ? birthCount >= maxBirths : false;

  let sale='nao', saleLabel='', saleColor='#8899aa', saleWhy='';
  const isMale = a.sex === 'M';
  // Na cria e no ciclo completo, as fêmeas são MATRIZES (guardadas p/ reprodução).
  // Na recria e na engorda, as fêmeas também são vendidas por peso (não são matrizes).
  const isBreedingFemale = !isMale && (mode==='cria' || mode==='misto');

  if (a.status !== 'Ativo') {
    sale='nao';
  }
  // v6.1: TOURO (reprodutor marcado) é mantido, como as matrizes — antes ele
  // aparecia como "Pronto para venda" pelo peso e, na cria, até como "Bezerro no ponto".
  else if (ehTouro(a)) {
    sale='nao'; saleLabel=''; saleColor='#8899aa'; saleWhy='';
  }
  // Fêmeas de reprodução (Cria e Ciclo Completo) são MATRIZES: descarte só se
  // velha ou com muitas crias; caso contrário são mantidas (reposição/produção).
  else if (isBreedingFemale) {
    if (tooManyBirths) {
      sale='descarte'; saleLabel='Avaliar descarte'; saleColor='#e6a817';
      saleWhy=`${birthCount} crias — limite: ${maxBirths}`;
    } else if (age >= maxFemAge) {
      sale='descarte'; saleLabel='Avaliar descarte'; saleColor='#e6a817';
      saleWhy=`${Math.floor(age/12)} anos — matriz velha`;
    } else {
      sale='nao'; saleLabel=''; saleColor='#8899aa'; saleWhy=''; // matriz produtiva / reposição → manter
    }
  }
  // CRIA (machos) → vende o bezerro ao desmamar (por idade)
  else if (mode==='cria') {
    if (age >= weanMonths) {
      sale='vender'; saleLabel='Bezerro no ponto'; saleColor='#4a9e6e';
      saleWhy=`${age} meses — desmamado, pronto p/ vender`;
    } else {
      sale='nao'; saleLabel='Em cria'; saleColor='#8899aa';
      saleWhy=`${age} meses — ainda mamando`;
    }
  }
  // RECRIA / ENGORDA / MISTO → vende ao atingir o peso-alvo do foco
  else if (hasWeight) {
    if (w >= targetKg) {
      sale='vender'; saleLabel='Pronto para venda'; saleColor='#4a9e6e';
      saleWhy=`${w} kg — atingiu o alvo de ${targetName} (${targetKg} kg)`;
    } else if (w >= targetKg*0.85) {
      sale='engorda';
      saleLabel = mode==='engorda' ? 'Terminando' : (mode==='recria' ? 'Quase no ponto' : 'Colocar na engorda');
      saleColor='#3d8fe0'; saleWhy=`${w} de ${targetKg} kg — falta pouco`;
    }
  }
  else {
    // Sem pesagem → estima pela idade
    if (age >= idadeVenda) {
      sale='vender'; saleLabel='Idade de venda'; saleColor='#4a9e6e';
      saleWhy=`${age} meses (${raising}) — pesar e vender`;
    } else if (age >= idadeEngorda && mode!=='recria') {
      sale='engorda'; saleLabel='Colocar na engorda'; saleColor='#3d8fe0';
      saleWhy=`${age} meses — terminação`;
    }
  }

  return { age, cat:classifyAnimal(a), exp, ceil, raising, conf, mode, targetKg, targetName,
           weight:w, hasWeight, pct, birthCount, tooManyBirths,
           weightFlag, weightLabel, weightColor, sale, saleLabel, saleColor, saleWhy };
}

// ── Vacinação por animal ──
function animalVaccinated(animalId) {
  return (STATE.applications||[]).some(app =>
    Array.isArray(app.animalIds) && app.animalIds.includes(animalId));
}

function animalLastVaccine(animalId) {
  const list=(STATE.applications||[])
    .filter(app=>Array.isArray(app.animalIds)&&app.animalIds.includes(animalId))
    .sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));
  return list[0]||null;
}

function acertarContagem(app){
  app.animalCount=app.animalIds.length;
  const at=new Set(STATE.animals.filter(a=>a.status==='Ativo').map(a=>a.id)), c=$('vc-count');
  if(c) c.textContent=`${app.animalIds.filter(i=>at.has(i)).length} de ${at.size} marcados`;
}
window.toggleVaccine=async function(appId, animalId, checked){
  const i=(STATE.applications||[]).findIndex(x=>x.id===appId);
  if(i<0) return;
  if(!Array.isArray(STATE.applications[i].animalIds)) STATE.applications[i].animalIds=[];
  const arr=STATE.applications[i].animalIds;
  if(checked && !arr.includes(animalId)) arr.push(animalId);
  if(!checked) STATE.applications[i].animalIds=arr.filter(x=>x!==animalId);
  acertarContagem(STATE.applications[i]);
  await saveState();
};

window.showVaccineCheckList=function(appId){
  const app=(STATE.applications||[]).find(x=>x.id===appId);
  if(!app) return;
  if(!Array.isArray(app.animalIds)) app.animalIds=[];
  const ativos=ordenarPorNumero(STATE.animals.filter(a=>a.status==='Ativo'));
  const body=`
    <div class="alert-bar mb-14" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('syringe',16)}</span>
      <div class="text-xs" style="color:var(--info)">Marque quais animais receberam <strong>${escHtml(app.vaccineName)}</strong>
      aplicada em ${fmtDate(app.date)}.</div>
    </div>
    <div class="flex gap-8 mb-10">
      <input id="vc-search" placeholder="Buscar animal..." oninput="filterVaccineList()" style="flex:1">
      <button class="btn-ghost btn-sm" onclick="toggleAllVaccine(${jsAttr(appId)},true)">Marcar todos</button>
      <button class="btn-ghost btn-sm" onclick="toggleAllVaccine(${jsAttr(appId)},false)">Limpar</button>
    </div>
    <div style="max-height:380px;overflow-y:auto;background:var(--bg);border-radius:8px;padding:8px">
      ${ativos.map(a=>`
        <label class="checkbox-row vc-row" data-name="${escHtml((a.name||'').toLowerCase())} ${escHtml(numAnimal(a).toLowerCase())}" style="padding:7px 4px">
          <input type="checkbox" class="vc-chk" value="${escHtml(a.id)}" ${app.animalIds.includes(a.id)?'checked':''}
                 onchange="toggleVaccine(${jsAttr(appId)},${jsAttr(a.id)},this.checked)">
          <span style="font-size:13px">${animalEmoji(a)} ${escHtml(a.name||numAnimal(a))} <span style="color:var(--muted)">#${escHtml(numAnimal(a))}</span></span>
          <span style="margin-left:auto;font-size:11px;color:var(--muted)">${classifyAnimal(a)}</span>
        </label>`).join('')}
    </div>
    <div class="text-xs text-muted mt-10" id="vc-count">${app.animalIds.filter(i=>ativos.some(a=>a.id===i)).length} de ${ativos.length} marcados</div>`;
  openModal(`${ic('syringe',16)} ${escHtml(app.vaccineName)} — marcar animais`,body,null,{aoFechar:()=>{ if(currentPage==='health') renderHealth(); }});
};

window.filterVaccineList=function(){
  const q=($('vc-search')?.value||'').toLowerCase();
  document.querySelectorAll('.vc-row').forEach(r=>{
    r.style.display = !q || (r.dataset.name||'').includes(q) ? '' : 'none';
  });
};

window.toggleAllVaccine=async function(appId,on){
  const i=(STATE.applications||[]).findIndex(x=>x.id===appId);
  if(i<0) return;
  const visiveis=[...document.querySelectorAll('.vc-row')].filter(r=>r.style.display!=='none');
  visiveis.forEach(r=>{const c=r.querySelector('.vc-chk'); if(c) c.checked=on;});
  const ids=visiveis.map(r=>r.querySelector('.vc-chk').value);
  let arr=Array.isArray(STATE.applications[i].animalIds)?STATE.applications[i].animalIds:[];
  if(on) ids.forEach(id=>{if(!arr.includes(id)) arr.push(id);});
  else arr=arr.filter(x=>!ids.includes(x));
  STATE.applications[i].animalIds=arr;
  acertarContagem(STATE.applications[i]);
  await saveState();
  toast(on?'Todos marcados':'Marcação limpa','success');
};

function catBadge(a) {
  const cat=classifyAnimal(a), color=CAT_COLORS[cat]||'#888';
  return `<span class="tag" style="background:${color}22;color:${color};border:1px solid ${color}44">${cat}</span>`;
}

function animalEmoji(a) {
  // Retorna SVG do ícone de vaca (mantido nome por compatibilidade)
  return ic('cow', 20);
}
function animalIconChip(a, size){
  size = size || 32;
  const bg = corSexo(a.sex);
  return `<span class="ic-chip" style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;background:${bg}22;border-radius:8px;flex-shrink:0">${ic('cow', Math.round(size*0.6), bg)}</span>`;
}

function otherEmoji(o) {
  // Retorna SVG do ícone da espécie
  return ic(speciesIcon(o.subtype), 20);
}

// ── Persist ────────────────────────────────────────────────────────────────────
// Antes, se o disco estivesse cheio ou a pasta sem permissão, o programa
// simplesmente ignorava a falha e a pessoa continuava trabalhando achando que
// estava tudo salvo. Agora aparece um aviso vermelho na tela.
let _lastSaveErrAt = 0;
function warnSaveFailed(detail) {
  const now = Date.now();
  if (now - _lastSaveErrAt < 10000) return;   // no máximo 1 aviso a cada 10 s
  _lastSaveErrAt = now;
  try {
    toast('ATENÇÃO: não foi possível salvar os dados! ' +
      (detail ? '(' + detail + ')' : 'Verifique o espaço em disco e as permissões da pasta.'), 'error');
  } catch (e) { console.error('Falha ao salvar:', detail); }
}
// 6.3: o backup automático foi feito no computador, mas a cópia no pendrive falhou.
function avisarPendrive(motivo) {
  if (motivo === 'fora') return toast('O pendrive (ou a pasta da cópia) não está no computador: o backup ficou guardado só aqui. Conecte e faça de novo.','warn');
  toast(motivo === 'cheio'
    ? 'O pendrive do backup está cheio: a cópia de hoje não foi feita. O backup no computador foi feito normalmente.'
    : 'Não deu para copiar o backup para o pendrive. O backup no computador foi feito normalmente.', 'warn');
}
async function saveState() {
  if(!window.gadoAPI) return false;
  Mov.salvou();
  try { Lida.anotarMudancas(); } catch (e) { console.error('Troca de pasto:', e); }   // 6.7
  try {
    const r = await window.gadoAPI.saveData(STATE);
    if (r && r.ok === false) { warnSaveFailed(r.error); return false; }
    if (r && r.copiaExtraFalhou) avisarPendrive(r.copiaExtraFalhou);
    return true;
  } catch (e) {
    warnSaveFailed(e && e.message);
    return false;
  }
}
async function loadState() {
  if(!window.gadoAPI) return;
  let saved = await window.gadoAPI.loadData();
  // 6.3: o processo principal avisa quando o arquivo de dados estava estragado
  // (ex.: faltou energia enquanto gravava) e foi recuperado sozinho — ou quando
  // não havia de onde recuperar. O aviso aparece no painel.
  let avisoDados = null;
  if (saved && typeof saved === 'object' && saved.__dadosIlegiveis) {
    avisoDados = { ilegivel: true, guardadoComo: saved.__dadosIlegiveis.guardadoComo || null };
    saved = null;
  } else if (saved && typeof saved === 'object' && saved.__recuperado) {
    avisoDados = Object.assign({}, saved.__recuperado);
    delete saved.__recuperado;
  }
  // Se JÁ existe um arquivo de dados salvo (mesmo com 0 animais, como após
  // "Começar do zero"), usamos ele como está. Só carregamos os exemplos quando
  // NÃO há nada salvo — ou seja, no primeiríssimo acesso. Assim, começar do zero
  // realmente deixa o sistema vazio (antes os exemplos voltavam sozinhos).
  const isFirstRun = !avisoDados && (!saved || typeof saved !== 'object' || saved.__seed_first_run__);
  if (avisoDados && avisoDados.ilegivel) {
    // 6.3: arquivo estragado e nada para recuperar. NUNCA os dados de exemplo por
    // cima (o produtor passaria a trabalhar com animais falsos): começa vazio, sem
    // o assistente, e o aviso do painel diz onde ficou o arquivo estragado.
    STATE = garantirEstrutura({ settings: { theme: 'dark', activeProperty: '', setupDone: true } }, true);
    await saveState();
  } else if(!isFirstRun) {
    STATE = garantirEstrutura(saved);
  } else {
    STATE = garantirEstrutura(JSON.parse(JSON.stringify(window.SEED_DATA)));
    await saveState();
  }
  // v6.1: touro passa a ser só o reprodutor marcado (migração única)
  const mig = migrarReprodutores();
  if (mig) {
    if (!isFirstRun && (mig.marcados || mig.viraramBoi)) STATE.settings.avisoReprodutor = mig;
    await saveState();
  }
  if (avisoDados) {
    STATE.settings = STATE.settings || {};
    STATE.settings.avisoDados = avisoDados;
    await saveState();
  }
  Lida.anotarMudancas();   // 6.7: retrato dos pastos, para anotar quem mudar
}

// Completa as listas e blocos que faltam (arquivo de versão antiga ou incompleto).
// 6.3: usada também ao importar e ao restaurar backup — antes só na abertura, e um
// arquivo importado sem, por exemplo, a lista de vacinas derrubava o painel.
// semExemplos: arquivo importado, backup restaurado ou dados ilegíveis — o que
// faltar fica vazio (sem os animais e bens de exemplo).
function garantirEstrutura(saved, semExemplos) {
  const D = semExemplos ? {} : (window.SEED_DATA || {});
  const ensure = (k, def) => { if(!Array.isArray(saved[k])) saved[k] = def; };
  ensure('animals', []); ensure('otherAnimals', D.otherAnimals || []);
  ensure('deaths', []); ensure('reproEvents', []); ensure('vaccines', []);
  ensure('applications', []); ensure('financial', []); ensure('pastures', []);
  ensure('weightRecords', []); ensure('assets', D.assets || []); ensure('maintenance', []);
  ensure('rainfall', []); ensure('milkRecords', []); ensure('notes', []);
  ensure('workers', []); ensure('workLogs', []); ensure('priceHistory', []);
  ensure('properties', []); ensure('payables', []); ensure('budget', []); ensure('gtas', []);
  LISTAS_DA_LIDA.forEach(k => ensure(k, []));
  const bloco = v => v && typeof v === 'object' && !Array.isArray(v);
  if(!bloco(saved.farmProfile)) saved.farmProfile = D.farmProfile || {};
  if(!bloco(saved.settings)) saved.settings = {theme:'dark',activeProperty:''};
  if(saved.farmMap===undefined&&!semExemplos&&D.farmMap&&saved.settings.exemplos) saved.farmMap=JSON.parse(JSON.stringify(D.farmMap));   // 6.9: mapa dos pastos de exemplo
  if(!bloco(saved.farmMap)||!Array.isArray(saved.farmMap.shapes)) saved.farmMap=null;
  return consertarNomesDoCampo(saved);
}

// 6.3.1: até a 6.3.0, o óbito e a ordenha lançados no Modo Campo ficavam sem o nome
// do animal, e o óbito mostrava a chave interna no lugar do número do brinco.
// Completa os registros antigos sem mexer nos que já estão certos.
function consertarNomesDoCampo(saved) {
  const porId = new Map(saved.animals.filter(Boolean).map(a => [String(a.id), a]));
  const nome = a => a.name || numAnimal(a);
  for (const d of saved.deaths) {
    if (!d || d.animalName) continue;
    const a = porId.get(String(d.animalId));
    d.animalName = a ? nome(a) : String(d.name || d.brinco || d.animalId || '');
    if (a && String(d.brinco) === String(d.animalId)) d.brinco = numAnimal(a);
    delete d.name;
  }
  for (const m of saved.milkRecords) {
    if (!m || m.animalName) continue;
    const a = porId.get(String(m.animalId));
    m.animalName = a ? nome(a) : String(m.animalId || '');
  }
  return saved;
}

// Texto do aviso de dados recuperados (6.3), em linguagem de produtor.
function textoAvisoDados(av) {
  const quando = av.quando ? dataLocal(av.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  const guardado = av.guardadoComo
    ? ` O arquivo estragado foi guardado como <b>${escHtml(av.guardadoComo)}</b>, na pasta de dados, caso o suporte precise.` : '';
  if (av.ilegivel) {
    return 'O arquivo de dados estava estragado e não havia cópia para recuperar, então o programa começou do zero.'
      + guardado + ' <b>Fale com o suporte antes de cadastrar tudo de novo.</b>';
  }
  const base = 'O arquivo de dados estava estragado (provavelmente faltou energia enquanto o programa gravava). ';
  if (av.de === 'gravacao') return base + `Recuperamos a última gravação completa${quando ? ` (${escHtml(quando)})` : ''}. Nada deve ter se perdido.` + guardado;
  if (av.de === 'anterior') return base + `Recuperamos a gravação anterior${quando ? ` (${escHtml(quando)})` : ''}. Confira o último lançamento feito antes do problema.` + guardado;
  return base + `Recuperamos o último backup${quando ? `, de <b>${escHtml(quando)}</b>` : ''}. Confira e lance de novo o que foi feito depois disso.` + guardado;
}
window.dispensarAvisoDados = async function() {
  if (STATE.settings) delete STATE.settings.avisoDados;
  await saveState(); renderPage();
};

// 6.3: ações que mexem no programa inteiro só no Modo Escritório.
const noCampo = () => typeof APP_MODE!=='undefined' && APP_MODE==='field';
function exigirEscritorio() {
  if (typeof APP_MODE !== 'undefined' && APP_MODE === 'field') {
    toast('Isso só pode ser feito no Modo Escritório.', 'warn');
    return false;
  }
  return true;
}
// Telas que o Modo Campo pode abrir (as do menu do Campo).
const PAGINAS_CAMPO = ['field','tasks','count','animals','weights','health','repro','deaths','pastures','feed','notes','calc','contacts','map'];
// 6.3: ao importar ou restaurar um arquivo, a senha do Escritório e o modo inicial
// continuam os DESTE computador — um arquivo de fora não pode trancar o dono.
function manterConfigLocal(novo, antigo) {
  novo.settings = novo.settings || {};
  const a = (antigo && antigo.settings) || {};
  if (a.officePasswordHash) novo.settings.officePasswordHash = a.officePasswordHash;
  else delete novo.settings.officePasswordHash;
  if (a.defaultMode) novo.settings.defaultMode = a.defaultMode;
  return novo;
}

// Faz um backup do que está no programa antes de qualquer ação que substitui
// TODOS os dados (importar, restaurar backup, restaurar exemplos). Se o backup
// falhar, nada é alterado.
async function backupAntesDeSubstituir() {
  if (!window.gadoAPI || !window.gadoAPI.backupNow) return true;
  try {
    const b = await window.gadoAPI.backupNow(STATE);
    if (!b || b.ok !== false) return true;
  } catch (e) {}
  toast('Não foi possível fazer a cópia de segurança antes. Nada foi alterado — confira o espaço em disco.', 'error');
  return false;
}

// Fotos escolhidas do computador entravam no tamanho original (3 a 5 MB cada) e
// inchavam o arquivo de dados, que é regravado inteiro a cada mudança. A webcam e
// o celular já reduziam para 1280 px; agora a foto do arquivo segue o mesmo padrão.
function reduzirFoto(dataUrl, max = 1280, qualidade = 0.85) {
  return new Promise(resolve => {
    try {
      if (typeof dataUrl !== 'string' || !/^data:image\//.test(dataUrl)) return resolve(dataUrl);
      const c = document.createElement('canvas');
      const ctx = c.getContext && c.getContext('2d');
      if (!ctx) return resolve(dataUrl);
      const img = new Image();
      const limite = setTimeout(() => resolve(dataUrl), 15000);
      img.onload = () => {
        clearTimeout(limite);
        try {
          const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
          if (!w0 || !h0) return resolve(dataUrl);
          const sc = Math.min(1, max / Math.max(w0, h0));
          c.width = Math.max(1, Math.round(w0 * sc)); c.height = Math.max(1, Math.round(h0 * sc));
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);   // PNG transparente → fundo branco
          ctx.drawImage(img, 0, 0, c.width, c.height);
          const out = c.toDataURL('image/jpeg', qualidade);
          resolve(out && /^data:image\/jpeg;base64,/.test(out) && out.length < dataUrl.length ? out : dataUrl);
        } catch (e) { resolve(dataUrl); }
      };
      img.onerror = () => { clearTimeout(limite); resolve(dataUrl); };
      img.src = dataUrl;
    } catch (e) { resolve(dataUrl); }
  });
}
// Lê o arquivo de foto escolhido e já devolve reduzido (ou null se não for foto).
function lerFotoReduzida(file) {
  return new Promise(resolve => {
    if (!file || !/^image\/(png|jpe?g|webp|gif)$/i.test(file.type || '')) {
      toast('Escolha uma foto (JPG ou PNG).', 'warn'); return resolve(null);
    }
    const r = new FileReader();
    r.onload = async e => resolve(await reduzirFoto(e.target.result));
    r.onerror = () => { toast('Não foi possível ler a foto.', 'error'); resolve(null); };
    r.readAsDataURL(file);
  });
}
// Migração única (6.3): reduz as fotos muito grandes que já estavam gravadas.
async function reduzirFotosGrandes() {
  if (!STATE.settings || STATE.settings.fotosReduzidas63) return;
  const LIMITE = 1000000;   // ≈ 750 KB de foto
  const grandes = [];
  for (const lista of [STATE.animals, STATE.otherAnimals, STATE.assets, STATE.notes]) {
    for (const x of (lista || [])) {
      if (x && typeof x.photo === 'string' && x.photo.length > LIMITE && /^data:image\//.test(x.photo)) grandes.push(x);
    }
  }
  if (grandes.length) {
    // Antes de diminuir, guarda um backup com as fotos originais. Se o backup
    // falhar, não mexe em nada agora e tenta de novo na próxima vez que abrir.
    if (window.gadoAPI && window.gadoAPI.backupNow) {
      try { const b = await window.gadoAPI.backupNow(STATE); if (b && b.ok === false) return; }
      catch (e) { return; }
    }
  }
  let n = 0;
  for (const x of grandes) {
    const nova = await reduzirFoto(x.photo);
    if (nova !== x.photo && nova.length < x.photo.length) { x.photo = nova; n++; }
  }
  STATE.settings.fotosReduzidas63 = true;
  if (n) STATE.settings.avisoFotos = { n, quando: new Date().toISOString() };
  await saveState();
  if (n && typeof currentPage !== 'undefined' && currentPage === 'dashboard' && $('content')) renderPage();
  return n;
}
window.dispensarAvisoFotos = async function() {
  if (STATE.settings) delete STATE.settings.avisoFotos;
  await saveState(); renderPage();
};

// ── Toast ──────────────────────────────────────────────────────────────────────
function toast(msg, type='success') {
  const icons={success:'check',error:'x',warn:'warning',info:'info'};
  const colors={success:'#4a9e6e',error:'#e05252',warn:'#e6a817',info:'#3d8fe0'};
  const t=document.createElement('div');
  t.className=`toast ${type}`;
  // O texto do toast é escapado: mesmo que um brinco vindo do celular contenha
  // algo estranho, aqui ele aparece como texto, nunca como código.
  t.innerHTML=`<span style="display:inline-flex;vertical-align:middle;margin-right:7px">${ic(icons[type]||'info',16,colors[type])}</span>${escHtml(msg)}`;
  const caixa=$('toast-container'); if(!caixa) return;
  caixa.appendChild(t);
  while(caixa.childElementCount>4) caixa.firstElementChild.remove();   // muitos de uma vez tapavam a tela
  setTimeout(()=>Mov.sair(t),3200);
}

// ── Modal ──────────────────────────────────────────────────────────────────────
// 6.6: o "?" que abre o manual já no assunto desta janela. Sem assunto para ela, não aparece.
function botaoAjuda(titulo, classe, px, estilo) {
  const p=window.Ajuda&&Ajuda.pontoDe(titulo); if(!p) return '';
  return `<button type="button" class="${classe}" title="Ajuda" aria-label="Ajuda" onclick="Ajuda.abrir('${p}')"${estilo?` style="${estilo}"`:''}>${ic('help',px)}</button>`;
}
function openModal(title, bodyHTML, onSave, opc) {
  opc=opc||{};
  const overlay=document.createElement('div');
  overlay.className='modal-overlay';
  const box=document.createElement('div');
  box.className='modal-box fade-in'+(opc.largo?' largo':'');
  box.innerHTML=`
    <div class="modal-title">
      <span>${title}</span>
      <span class="janela-botoes">${botaoAjuda(title,'modal-close modal-ajuda',15)}<button class="modal-close" id="modal-close-btn" aria-label="Fechar">${ic('x',15)}</button></span>
    </div>
    <div id="modal-body">${bodyHTML}</div>
    <div class="modal-footer">
      <button class="btn btn-secondary" id="modal-cancel">${onSave?'Cancelar':'Fechar'}</button>
      ${onSave?`<button class="btn btn-primary" id="modal-save">${opc.rotulo?'':ic('save',15)+' '}${opc.rotulo||'Salvar'}</button>`:''}
    </div>`;
  overlay.appendChild(box);
  document.body.appendChild(overlay);
  const close=()=>{ overlay.remove(); if(opc.aoFechar) opc.aoFechar(); };
  box.querySelector('#modal-close-btn').onclick=close;
  box.querySelector('#modal-cancel').onclick=close;
  const salvar=box.querySelector('#modal-save');
  if(salvar) salvar.onclick=async()=>{
    if(salvar.disabled||!conferirCampos(box)) return;
    salvar.disabled=true;                      // dois toques seguidos não gravam duas vezes
    try{ await onSave(close); } finally { salvar.disabled=false; }
  };
  // Tocar fora ou apertar Esc fecha. Se já havia algo digitado, pergunta antes: não se perde um cadastro por um toque torto.
  let sujo=false, desceu=false;
  if(onSave) ['input','change'].forEach(e=>box.addEventListener(e,()=>{ sujo=true; }));
  overlay._esc=true;
  const sair=()=>{ if(!sujo) return close(); confirmDialog('Fechar sem salvar? O que você digitou nesta janela se perde.',close); };
  overlay.onmousedown=e=>{ desceu=e.target===overlay; };
  overlay.onclick=e=>{ if(e.target===overlay&&desceu) sair(); desceu=false; };
  const tecla=e=>{
    if(!overlay.isConnected) return document.removeEventListener('keydown',tecla);
    if(e.key!=='Escape'||e.defaultPrevented||[...document.querySelectorAll('.modal-overlay,.confirm-overlay')].pop()!==overlay) return;
    e.preventDefault(); sair();
  };
  document.addEventListener('keydown',tecla);
  // v5.9: ao abrir qualquer formulário, o cursor já vai para o primeiro campo.
  setTimeout(()=>focarPrimeiroCampo(box.querySelector('#modal-body')),30);
  return {overlay,close};
}

// ── Conferência dos campos (6.5) ──────────────────────────────────────────────
// Uma regra por campo, para todas as janelas. Antes o programa gravava data em branco, peso negativo, nascimento no futuro...
// d = data, n = número, obr = não pode ficar em branco, pas = não pode ser depois de hoje, min e max = faixa aceita, dep = não pode ser antes deste outro campo
const REGRAS = {
  'f-birth':{d:1,pas:1,nome:'A data de nascimento'}, 'f-weight':{n:1,min:0,max:2000,nome:'O peso',un:' kg'},
  'o-birth':{d:1,pas:1,nome:'A data de nascimento'}, 'o-weight':{n:1,min:0,max:2000,nome:'O peso',un:' kg'},
  'rp-d':{d:1,obr:1,pas:1,nome:'A data'}, 'rp-ia-date':{d:1,pas:1,nome:'A data da inseminação'}, 'rp-cio':{d:1,pas:1,nome:'A data do cio'},
  'dt-d':{d:1,obr:1,pas:1,nome:'A data do óbito'}, 'dt-w':{n:1,min:0,max:2000,nome:'O peso',un:' kg'},
  'sv-date':{d:1,obr:1,pas:1,nome:'A data da venda'}, 'sv-kg':{n:1,min:0,max:1000000,nome:'O peso do lote',un:' kg'}, 'sv-value':{n:1,min:0,max:100000000,nome:'O valor'},
  'va-d':{d:1,obr:1,pas:1,nome:'A data da aplicação'}, 'va-next':{d:1,dep:'va-d',nome:'A próxima dose',antes:'a aplicação'}, 'va-count':{n:1,min:0,max:1000000,nome:'O número de animais'},
  'vf-i':{n:1,min:1,max:3650,nome:'O intervalo',un:' dias'}, 'wf-w':{n:1,min:1,max:2000,nome:'O peso',un:' kg'}, 'wf-d':{d:1,obr:1,pas:1,nome:'A data da pesagem'},
  'mk-l':{n:1,min:0.1,max:150,nome:'A quantidade',un:' litros'}, 'mk-d':{d:1,obr:1,pas:1,nome:'A data'}, 'rn-mm':{n:1,min:0.1,max:1000,nome:'A chuva',un:' mm'}, 'rn-d':{d:1,obr:1,pas:1,nome:'A data'},
  'as-qty':{n:1,min:0,max:1000000,nome:'A quantidade'}, 'as-val':{n:1,min:0,max:1000000000,nome:'O valor'}, 'as-min':{n:1,min:0,max:1000000,nome:'O estoque mínimo'}, 'as-date':{d:1,pas:1,nome:'A data de compra'},
  'mn-last':{d:1,obr:1,pas:1,nome:'A data da manutenção'}, 'mn-int':{n:1,min:1,max:3650,nome:'O intervalo',un:' dias'}, 'mn-cost':{n:1,min:0,max:100000000,nome:'O custo'},
  'fi-d':{d:1,obr:1,nome:'A data'}, 'pg-d':{d:1,obr:1,pas:1,nome:'A data'}, 'pd-d':{d:1,obr:1,pas:1,nome:'A data do óbito'}, 'pd-w':{n:1,min:0,max:2000,nome:'O peso',un:' kg'}, 'fi-qty':{n:1,min:0,max:1000000,nome:'A quantidade'}, 'fi-arr':{n:1,min:0,max:5000,nome:'O preço da arroba'}, 'pa-due':{d:1,obr:1,nome:'O vencimento'},
  'pr-v':{n:1,min:1,max:5000,nome:'O preço da arroba'}, 'pr-d':{d:1,obr:1,pas:1,nome:'A data'}, 'bg-year':{n:1,obr:1,min:2000,max:2100,nome:'O ano',ano:1},
  'wk-v':{n:1,min:0,max:100000,nome:'A diária'}, 'wl-v':{n:1,min:0,max:100000,nome:'O valor'}, 'wl-d':{d:1,obr:1,pas:1,nome:'A data'}, 'nt-d':{d:1,obr:1,nome:'A data'},
  'gt-date':{d:1,obr:1,pas:1,nome:'A data de emissão'}, 'gt-valid':{d:1,dep:'gt-date',nome:'A validade',antes:'a emissão'}, 'gt-qty':{n:1,min:0,max:1000000,nome:'A quantidade'},
  'pp-a':{n:1,min:0,max:10000000,nome:'A área'}, 'ps-a':{n:1,min:0.01,max:10000000,nome:'A área',un:' hectares'}, 'ps-cap':{n:1,min:0.1,max:1000000,nome:'A capacidade',un:' UA'},
  'pesar-peso':{n:1,obr:1,min:1,max:2000,nome:'O peso',un:' kg'}, 'na-peso':{n:1,min:0,max:2000,nome:'O peso',un:' kg'}, 'na-birth':{d:1,pas:1,nome:'A data de nascimento'},
  'ord-litros':{n:1,obr:1,min:0.1,max:150,nome:'A quantidade',un:' litros'}, 'ch-mm':{n:1,obr:1,min:0.1,max:1000,nome:'A chuva',un:' mm'},
  'w-area':{n:1,obr:1,min:0.1,max:10000000,nome:'A área total',un:' hectares'}, 'w-actarea':{n:1,min:0,max:10000000,nome:'A área com gado',un:' hectares'},
  'fp-area':{n:1,min:0,max:10000000,nome:'A área'}, 'fp-actarea':{n:1,min:0,max:10000000,nome:'A área'}, 'fp-funrural':{n:1,min:0,max:20,nome:'O Funrural',un:'%'},
  'bs-msell':{n:1,min:100,max:1500,nome:'O peso de venda',un:' kg'}, 'bs-recria':{n:1,min:80,max:1000,nome:'O peso do boi magro',un:' kg'}, 'bs-fcull':{n:1,min:1,max:30,nome:'O número de crias'},
  'bs-fage':{n:1,min:2,max:30,nome:'A idade máxima',un:' anos'}, 'bs-wean':{n:1,min:2,max:18,nome:'A idade de desmame',un:' meses'}, 'bs-gest':{n:1,min:260,max:310,nome:'A gestação',un:' dias'}, 'bs-iep':{n:1,min:10,max:40,nome:'O intervalo entre partos',un:' meses'},
};
function problemaNoCampo(e) {
  const r=REGRAS[e.id]; if(!r||e.disabled) return '';
  for(let x=e;x&&x.style;x=x.parentElement) if(x.style.display==='none') return '';   // campo que não está na tela não trava ninguém
  if(e.validity&&e.validity.badInput) return `${r.nome} não está certa. Confira o que foi digitado.`.replace(/^O (.*) certa/,'O $1 certo');
  const v=String(e.value||'').trim();
  if(!v) return r.obr?`${r.nome} está em branco.`:'';
  if(r.d) {
    const ano=+v.slice(0,4), hoje=hojeISO();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||ano<1980||ano>new Date().getFullYear()+30) return `${r.nome} está estranha: confira o ano.`.replace(/^O (.*) estranha/,'O $1 estranho');
    if(r.pas&&v>hoje) return `${r.nome} não pode ser depois de hoje.`;
    const o=r.dep&&$(r.dep); if(o&&o.value&&v<o.value) return `${r.nome} não pode ser antes d${r.antes}.`;
    return '';
  }
  const n=parseFloat(v.replace(',','.')), un=r.un||'';
  if(isNaN(n)) return `${r.nome}: digite só o número.`;
  if(r.ano) return n<r.min||n>r.max?`${r.nome} parece errado: confira.`:'';
  if(n<r.min) return r.min>0?`${r.nome} precisa ser ${r.min<1?'maior que zero':'de '+nf(r.min)+(r.min===1?un.replace(/s$/,''):un)+' para cima'}.`:`${r.nome} não pode ser negativ${/^A /.test(r.nome)?'a':'o'}.`;
  if(n>r.max) return `${r.nome} parece errad${/^A /.test(r.nome)?'a':'o'}: ${nf(n)}${un}. O máximo é ${nf(r.max)}${un}.`;
  return '';
}
function marcarCampo(e, msg) {
  e.classList.add('campo-ruim');
  let m=e.parentElement.querySelector('.campo-aviso'); if(!m){ m=document.createElement('div'); m.className='campo-aviso'; e.insertAdjacentElement('afterend',m); }
  m.textContent=msg;
  const limpa=()=>{ e.classList.remove('campo-ruim'); m.remove(); }; ['input','change'].forEach(x=>e.addEventListener(x,limpa,{once:true}));
}
function conferirCampos(box) {
  let primeiro=null;
  box.querySelectorAll('input[id],select[id]').forEach(e=>{ const p=problemaNoCampo(e); if(p){ marcarCampo(e,p); primeiro=primeiro||[e,p]; } });
  if(!primeiro) return true;
  toast(primeiro[1],'error'); primeiro[0].focus(); return false;
}
// Um campo sozinho (Modo Campo): avisa e devolve se está certo.
function campoOk(id) { const e=$(id), p=e?problemaNoCampo(e):''; if(!p) return true; marcarCampo(e,p); toast(p,'error'); e.focus(); return false; }
// O mesmo formulário cadastra e edita: preencher() põe na tela o que está gravado; guardarEm() grava no lugar ou entra como novo.
function preencher(v) {
  for(const id in v){ const e=$(id); if(!e) continue; const x=v[id];
    if(e.type==='checkbox') e.checked=!!x;
    else { if(e.tagName==='SELECT'&&x!=null&&x!==''&&![...e.options].some(o=>o.value===String(x))) e.add(new Option(x,x)); e.value=x==null?'':x; } }
}
function guardarEm(lista, ex, dados) { if(!STATE[lista]) STATE[lista]=[]; if(ex) Object.assign(ex,dados); else STATE[lista].push({id:uid(),...dados}); return ex||STATE[lista][STATE[lista].length-1]; }
const btEditar = (fn) => `<button class="btn-icon" title="Editar" onclick="${fn}">${ic('edit',16)}</button>`;

// Coloca o cursor no primeiro campo que dá para digitar: pula campos
// escondidos, só-leitura, desativados, caixas de marcar, seletor de cor e
// upload de arquivo. Se o próprio formulário já pôs o foco em algum campo,
// respeita a escolha dele.
function focarPrimeiroCampo(container){
  if(!container||!container.isConnected) return;
  const ativo=document.activeElement;
  if(ativo&&ativo!==document.body&&container.contains(ativo)) return;
  const escondido=el=>{
    for(let n=el;n&&n!==container.parentNode;n=n.parentElement){
      const cs=window.getComputedStyle?getComputedStyle(n):n.style;
      if(cs&&(cs.display==='none'||cs.visibility==='hidden')) return true;
    }
    return false;
  };
  const PULAR=['hidden','file','checkbox','radio','color','range','button','submit','reset','image'];
  const alvo=[...container.querySelectorAll('input,select,textarea')].find(el=>
    !el.disabled&&!el.readOnly&&!PULAR.includes((el.type||'').toLowerCase())&&!escondido(el));
  if(alvo){ try{ alvo.focus({preventScroll:false}); }catch(e){ try{alvo.focus();}catch(_){} } }
}

// Esc também fecha as janelas que não passam por openModal (planos, senha, cancelar assinatura, zerar).
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.defaultPrevented) return;
  const o=[...document.querySelectorAll('.modal-overlay,.confirm-overlay')].pop(); if(!o||o._esc||o.id==='qw-overlay') return;
  const b=o.querySelector('.modal-close')||[...o.querySelectorAll('button')].find(x=>/^(Cancelar|Fechar|Agora não|Voltar|Não, voltar)$/.test(x.textContent.trim()));
  if(b){ e.preventDefault(); b.click(); }
});
const perguntar = msg => new Promise(r=>confirmDialog(msg,()=>r(true),()=>r(false)));
function confirmDialog(msg, onYes, onNo) {
  const overlay=document.createElement('div');
  overlay.className='confirm-overlay';
  overlay.innerHTML=`<div class="confirm-box fade-in" role="alertdialog">
    <div style="margin-bottom:12px;line-height:0;display:flex;justify-content:center">${ic('warning',38,'#e6a817')}</div>
    <div style="font-family:var(--font-head);font-size:21px;font-weight:700;margin-bottom:8px">Confirmar ação</div>
    <div style="font-size:14px;color:var(--muted);margin-bottom:22px;line-height:1.55">${msg}</div>
    <div style="display:flex;gap:10px;justify-content:center">
      <button class="btn btn-secondary" id="cn">Cancelar</button>
      <button class="btn btn-danger" id="cy">Confirmar</button>
    </div></div>`;
  document.body.appendChild(overlay);
  const nao=()=>{ overlay.remove(); if(onNo) onNo(); };
  overlay.querySelector('#cn').onclick=nao;
  overlay.querySelector('#cy').onclick=()=>{overlay.remove();onYes();};
  overlay.onkeydown=e=>{ if(e.key==='Escape'){ e.preventDefault(); nao(); } };
  overlay.querySelector('#cn').focus();   // o teclado fica na pergunta: Enter sem querer cancela, não apaga
}

// ── Nav ────────────────────────────────────────────────────────────────────────
function navigate(page) {
  const de=currentPage;
  if(page!=='map') Lida.saiuDoMapa();   // 6.9: desenho pela metade não fica preso
  currentPage=page;
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.page===page));
  renderPage();
  document.querySelector('.nav-item.active')?.scrollIntoView?.({block:'nearest'});
  if(window.Ajuda) Ajuda.tela();   // a lista "Nesta tela" da Ajuda acompanha
  Mov.tela(de,currentPage);   // a tela já está pronta: daqui em diante é só movimento
}

function renderPage() {
  const pages={dashboard:renderDashboard,field:renderFieldMode,animals:renderAnimals,others:renderOthers,health:renderHealth,repro:renderRepro,emptycows:renderEmptyCows,milk:renderMilk,deaths:renderDeaths,weights:renderWeights,costs:renderCosts,pastures:renderPastures,rainfall:renderRainfall,finance:renderFinance,prices:renderPrices,patrimony:renderPatrimony,maintenance:renderMaintenance,workers:renderWorkers,notes:renderNotes,calendar:renderCalendar,comparison:renderComparison,dre:renderDRE,cashflow:renderCashFlow,payables:renderPayables,depreciation:renderDepreciation,herdvalue:renderHerdValue,indicators:renderIndicators,budget:renderBudget,activity:renderActivityProfit,gedave:renderGedave,gta:renderGTA,lcdpr:renderLCDPR,scale:renderScale,integrations:renderIntegrations,reports:renderReports,settings:renderSettings,stock:renderStock,feed:renderFeed,tasks:renderTasks,lots:renderLots,count:renderCount,incidents:renderIncidents,selltime:renderSellTime,officialtag:renderOfficialTag,market:renderMarket,calc:renderCalc,contacts:renderContacts,boarding:renderBoarding,map:renderMap,poster:renderPoster};
  const titles={dashboard:'Painel da Fazenda',field:CELULAR&&APP_MODE!=='field'?'Registrar':'Modo Campo',animals:'Bovinos',others:'Outros Animais',health:'Controle Sanitário',repro:'Reprodução',emptycows:'Vacas Vazias',milk:'Produção de Leite',deaths:'Óbitos',weights:'Pesagens & GMD',costs:'Custo por Arroba',pastures:'Pastos & Lotação',rainfall:'Pluviometria',finance:'Financeiro',prices:'Preço da Arroba',patrimony:'Patrimônio',maintenance:'Manutenção',workers:'Funcionários',notes:'Anotações',calendar:'Agenda',comparison:'Comparativo Anual',dre:'DRE — Resultado',cashflow:'Fluxo de Caixa',payables:'Contas a Pagar/Receber',depreciation:'Depreciação',herdvalue:'Rebanho Valorizado',indicators:'Indicadores',budget:'Orçamento',activity:'Rentabilidade por Atividade',gedave:'Declaração de Rebanho',gta:'GTA',lcdpr:'Livro Caixa',scale:'Balança e Brinco',integrations:'Integrações',reports:'Relatórios',settings:'Configurações',stock:'Estoque',feed:'Trato do Gado',tasks:'Tarefas',lots:'Lotes',count:'Contar o Gado',incidents:'Temperamento e Ocorrências',selltime:'Hora de Vender',officialtag:'Brinco Oficial',market:'Mercado',calc:'Calculadoras',contacts:'Contatos',boarding:'Aluguel de Pasto',map:'Mapa dos Pastos',poster:'Cartaz de Venda'};
  $('page-title').textContent=titles[currentPage]||'';
  if($('topbar-actions')) $('topbar-actions').innerHTML='';
  $('content').innerHTML='';
  $('content').className='';
  // 6.3: no Modo Campo só abrem as telas do Campo
  if (typeof APP_MODE !== 'undefined' && APP_MODE === 'field' && !PAGINAS_CAMPO.includes(currentPage)) {
    currentPage = 'field'; $('page-title').textContent = titles.field;
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.page==='field'));
  }
  // ── Bloqueio por plano ──
  if (!planAllows(currentPage)) {
    showPlanBlockedPage(currentPage, titles[currentPage]||'');
    updateNavBadges();
    return;
  }
  (pages[currentPage]||renderDashboard)();
  updateNavBadges();
}

// ── O que está para vencer (6.5) ──────────────────────────────────────────────
// A dose sai dos avisos quando a mesma vacina é aplicada de novo em quem a recebeu; a manutenção, quando é refeita.
// Até a 6.4 o registro antigo continuava "vencido" para sempre, no Painel, na Saúde, na Agenda e no número do menu.
const mesmaVacina = (a,b) => a.vaccineId&&b.vaccineId ? a.vaccineId===b.vaccineId : semAcento(a.vaccineName)===semAcento(b.vaccineName);
const dosesDepois = a => (STATE.applications||[]).filter(b=>b!==a&&b.date>a.date&&mesmaVacina(a,b));
const pegaLote = (b,a) => !(b.animalIds||[]).length&&(b.lot==='Rebanho completo'||b.lot===a.lot);   // aplicação antiga, sem animais marcados
function reaplicada(a, animalId) { return dosesDepois(a).filter(b=>(b.animalIds||[]).includes(animalId)||pegaLote(b,a)).sort((x,y)=>x.date.localeCompare(y.date))[0]||null; }
function dosesAVencer() {
  const ativos=new Set(STATE.animals.filter(a=>a.status==='Ativo').map(a=>a.id));
  return (STATE.applications||[]).filter(a=>a.nextDue&&a.date).map(a=>{
    const depois=dosesDepois(a), ids=(a.animalIds||[]).filter(i=>ativos.has(i));
    if(depois.some(b=>pegaLote(b,a))) return null;
    if(!(a.animalIds||[]).length) return depois.length&&depois.some(b=>(b.animalIds||[]).length>=ativos.size*0.9)?null:{...a,quem:a.lot};
    const feitos=new Set(depois.flatMap(b=>b.animalIds||[])), n=ids.filter(i=>!feitos.has(i)).length;
    return n ? {...a,quem:n===ids.length?a.lot:`falta${n===1?'':'m'} ${n} de ${ids.length} animais`} : null;
  }).filter(Boolean).sort((x,y)=>String(x.nextDue).localeCompare(String(y.nextDue)));
}
function manutencoesAVencer() {
  const l=STATE.maintenance||[], mesma=(a,b)=>a.type===b.type&&(a.assetId||b.assetId?a.assetId===b.assetId:semAcento(a.assetName)===semAcento(b.assetName));
  return l.filter(m=>m.lastDate&&m.intervalDays&&!l.some(b=>b!==m&&b.lastDate>m.lastDate&&mesma(m,b))).map(m=>{ const quando=addDias(m.lastDate,Number(m.intervalDays)); return {...m,nextDate:quando,daysLeft:diasAte(quando)}; });
}
function updateNavBadges() {
  const today=new Date(),in30=new Date();in30.setDate(in30.getDate()+30);
  const n=dosesAVencer().filter(a=>dataLocal(a.nextDue)<=in30).length;
  const b=document.querySelector('[data-page="health"] .badge');
  if(b){b.textContent=n||'';b.style.display=n?'':'none';}
}

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
function renderDashboard() {
  const bovActive = STATE.animals.filter(a=>a.status==='Ativo');
  const totalKg = bovActive.reduce((s,a)=>s+(a.weight||0),0);
  const avgW = bovActive.length?Math.round(totalKg/bovActive.length):0;
  // v6.0: 'Prenhas' conta só gestações em andamento (antes contava também as
  // que já tinham parido). Previsões, desmame e intervalo entre partos.
  const previstasDash = gestacoesPrevistas();
  const pregnant = previstasDash.filter(s=>s.confirmada);
  const partosPerto = previstasDash.filter(s=>s.confirmada&&s.dias<=15&&s.dias>=-30);
  const desmameDash = bezerrosDesmame();
  const desmProntos = desmameDash.filter(x=>x.pronto), desmChegando = desmameDash.filter(x=>!x.pronto);
  const iepAltos = vacasComIEP().filter(x=>x.iep.ultimo!=null&&x.iep.ultimo>limiteIEPdias());
  const today=new Date(),in30=new Date();in30.setDate(in30.getDate()+30);
  const alerts=dosesAVencer().filter(a=>dataLocal(a.nextDue)<=in30);
  const calfNoPhoto=STATE.animals.filter(a=>{const age=calcAgeMonths(a.birthDate);return a.status==='Ativo'&&age!==null&&age<=12&&!a.photo;});

  // ── Novos alertas: estoque baixo, empréstimos, manutenção ──
  const lowStock=(STATE.assets||[]).filter(a=>a.minStock>0&&(a.quantity||0)<=a.minStock);
  const onLoan=(STATE.assets||[]).filter(a=>a.loanedTo&&a.loanedTo.trim());
  const maintDue=manutencoesAVencer().filter(m=>m.daysLeft<=15).sort((a,b)=>a.daysLeft-b.daysLeft);

  const vazias=getEmptyCows().filter(v=>v.diasVazia>=90);
  const notasPend=(STATE.notes||[]).filter(n=>!n.done&&prioNota(n)==='Alta');

  // ── Count by species ──────────────────────────────────────────────────────
  const oth=(STATE.otherAnimals||[]).filter(o=>o.status==='Ativo');
  const speciesCounts = {
    'Bovinos':       bovActive.length,
    'Equinos':       oth.filter(o=>o.species==='Equino').length,
    'Muares (burros)':oth.filter(o=>o.species==='Muar').length,
    'Suínos':        oth.filter(o=>o.species==='Suíno').length,
    'Aves':          oth.filter(o=>o.species==='Ave').length,
    'Caprinos':      oth.filter(o=>o.species==='Caprino').length,
    'Ovinos':        oth.filter(o=>o.species==='Ovino').length,
    'Outras':        oth.filter(o=>o.species==='Outras Espécies').length,
  };
  const totalAll = Object.values(speciesCounts).reduce((s,v)=>s+v,0);

  const speciesEmojis={'Bovinos':'cow','Equinos':'horse','Muares (burros)':'horse','Suínos':'pig','Aves':'bird','Caprinos':'goat','Ovinos':'sheep','Outras':'paw'};
  const speciesColors={'Bovinos':'#4a9e6e','Equinos':'#8B7355','Muares (burros)':'#7a6348','Suínos':'#FF8C94','Aves':'#E8C840','Caprinos':'#C4A35A','Ovinos':'#D8C8A8','Outras':'#9c88b5'};

  // Category breakdown (bovinos only)
  const byCat={};
  bovActive.forEach(a=>{const c=classifyAnimal(a);byCat[c]=(byCat[c]||0)+1;});

  // Próximos partos: gestações confirmadas, pela previsão oficial (raça da mãe).
  // Até a 6.2 esta lista usava uma conta antiga (+253 dias sobre um campo que não
  // existe mais desde a 6.0), a data saía inválida e a lista nunca aparecia.
  const births=pregnant.filter(s=>s.dias>=0).slice(0,5)
    .map(s=>({animalName:s.femea.name||('nº '+(s.femea.num||s.femea.id)),predicted:s.previsao}));

  const lida=Lida.avisosHTML();   // 6.7: tarefas, carência, estoque, trato e venda
  const avRep=STATE.settings&&STATE.settings.avisoReprodutor;
  const avDad=STATE.settings&&STATE.settings.avisoDados;
  const avFot=STATE.settings&&STATE.settings.avisoFotos;
  const agora=new Date(), hoje=agora.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
  const onde=[STATE.farmProfile?.city,STATE.farmProfile?.state].filter(Boolean).join(', ');
  $('content').innerHTML=`
    <!-- A porteira: a fazenda, o dia e o rebanho -->
    <div class="porteira">${paisagem(agora)}
      <div class="porteira-texto">
        <div><div class="ola">${saudacao(agora)}, hoje é ${hoje}.</div>
          <h1>${escHtml(STATE.farmProfile?.farmName||LICENSE_INFO.farmName||'Minha fazenda')}</h1>
          ${onde?`<div class="hoje">${escHtml(onde)}</div>`:''}</div>
        <div class="total"><b>${nf(totalAll)}</b> ${totalAll===1?'animal vivo na fazenda':'animais vivos na fazenda'}</div>
      </div>
    </div>
    ${avDad?`<div class="alert-bar mb-16" id="aviso-dados" style="background:var(--warn-dim);border:1px solid #e6a81766">
      <span class="alert-icon">${ic('shield',18)}</span>
      <div style="flex:1;min-width:0">
        <div style="font-weight:700;color:var(--warn);font-size:14px">${avDad.ilegivel?'Não foi possível abrir os dados gravados':'Seus dados foram recuperados automaticamente'}</div>
        <div class="text-sm mt-4" style="color:var(--text)">${textoAvisoDados(avDad)}</div>
      </div>
      <div class="flex gap-6" style="flex-shrink:0">
        <button class="btn-ghost btn-sm" onclick="dispensarAvisoDados()">Entendi</button>
      </div>
    </div>`:''}
    ${avFot?`<div class="alert-bar mb-16" id="aviso-fotos" style="background:var(--info-dim);border:1px solid #3d8fe066">
      <span class="alert-icon">${ic('camera',18)}</span>
      <div style="flex:1;min-width:0">
        <div style="font-weight:700;color:var(--info);font-size:14px">Fotos grandes ficaram mais leves</div>
        <div class="text-sm mt-4" style="color:var(--text)"><b>${qtos(Number(avFot.n)||0,'foto','fotos')}</b> ${Number(avFot.n)===1?'muito grande foi diminuída':'muito grandes foram diminuídas'} para o mesmo tamanho das fotos da webcam e do celular. Assim o programa grava mais rápido e os backups ocupam menos espaço. As fotos originais ficaram no backup ${avFot.quando?`de <b>${escHtml(dataLocal(avFot.quando).toLocaleDateString('pt-BR'))}</b>`:'feito antes'}.</div>
      </div>
      <div class="flex gap-6" style="flex-shrink:0">
        <button class="btn-ghost btn-sm" onclick="dispensarAvisoFotos()">Entendi</button>
      </div>
    </div>`:''}
    ${avRep?`<div class="alert-bar mb-16" style="background:var(--info-dim);border:1px solid #3d8fe066">
      <span class="alert-icon">${ic('cow',18)}</span>
      <div style="flex:1;min-width:0">
        <div style="font-weight:700;color:var(--info);font-size:14px">Agora touro é só o reprodutor que você marcar</div>
        <div class="text-sm mt-4" style="color:var(--text)">${avRep.marcados?`<b>${qtos(avRep.marcados,'macho','machos')}</b> ${avRep.marcados===1?'ficou':'ficaram'} como <b>touro</b> (${avRep.marcados===1?'já tem crias ou coberturas registradas, ou está anotado':'já têm crias ou coberturas registradas, ou estão anotados'} como touro). `:''}${avRep.viraramBoi?`<b>${qtos(avRep.viraramBoi,'macho adulto','machos adultos')}</b> que antes ${avRep.viraramBoi===1?'aparecia como Touro passou':'apareciam como Touro passaram'} a <b>Boi</b> (engorda).`:''}
          Se algum reprodutor ficou de fora, marque agora.</div>
      </div>
      <div class="flex gap-6" style="flex-shrink:0">
        <button class="btn btn-primary btn-sm" onclick="showTourosForm()">${ic('cow',14)} Marcar touros</button>
        <button class="btn-ghost btn-sm" onclick="dispensarAvisoReprodutor()">Entendi</button>
      </div>
    </div>`:''}
    ${avisoLicenca()}${window.Cel?Cel.lembretes():''}
    ${STATE.settings?.exemplos&&exemplosAqui()?`<div class="alert-bar mb-16" style="background:var(--info-dim);border:1px solid #3d8fe066;align-items:center">
      <span class="alert-icon">${ic('info',18)}</span>
      <div class="text-sm" style="flex:1;min-width:0;color:var(--text)"><b>Estes animais são de exemplo</b>, para você conhecer o programa. Quando quiser usar com os seus, apague os exemplos.</div>
      <button class="btn btn-secondary btn-sm" style="flex-shrink:0" onclick="apagarExemplos()">Apagar os exemplos</button>
    </div>`:''}
    <div class="atalhos">
      ${[
        ['cow','Bovinos','animals','#4a9e6e'],
        ['syringe','Saúde','health','#e6a817'],
        ['baby','Reprodução','repro','#c97b84'],
        ['money','Financeiro','finance','#3d8fe0'],
        ['report','Relatórios','reports','#9c88b5'],
        ['settings','Configurações','settings','#8899aa'],
      ].map(([iconName,lb,pg,col])=>`<button class="atalho" style="--c:${col}" onclick="navigate(${jsAttr(pg)})">${ic(iconName,24,col)}<span>${lb}</span></button>`).join('')}
    </div>

    ${Lida.novidades()}${Lida.cartaoDoTempo()}
    <!-- Quantos de cada espécie -->
    <div class="card especies">
      ${Object.entries(speciesCounts).map(([sp,count])=>`<button class="especie${count?'':' vazia'}" onclick="navigate(${jsAttr(sp.startsWith('Bovino')?'animals':'others')})">
          ${ic(speciesEmojis[sp]||'paw',26,speciesColors[sp])}<b>${nf(count)}</b><small>${sp}</small></button>`).join('')}
    </div>

    ${Lida.cartaoDasMetas(true)}${Lida.conviteDoMercado()}
    <div class="grid-2 gap-20 mb-20">
      <!-- Stats bovinos -->
      <div class="card">
        <div class="section-title mb-16">${ic('cow',18)} Bovinos por categoria</div>
        ${Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([cat,count])=>`
          <div class="mb-10">
            <div class="flex justify-between mb-4">
              <span style="font-size:13px">${cat}</span>
              <span style="font-size:13px;font-weight:700;color:${CAT_COLORS[cat]||'#888'}">${count}</span>
            </div>
            <div class="progress-bar">
              <div class="progress-fill" style="width:${bovActive.length?(count/bovActive.length)*100:0}%;background:${CAT_COLORS[cat]||'#888'}"></div>
            </div>
          </div>`).join('')}
        <div class="divider"></div>
        <div class="grid-2 gap-8">
          <div><div class="label">Peso médio</div><div style="font-weight:700;font-size:16px;color:var(--gold)">${avgW} kg</div></div>
          <div><div class="label">Prenhas</div><div style="font-weight:700;font-size:16px;color:var(--info)">${pregnant.length}</div></div>
        </div>
      </div>

      <!-- Alertas -->
      <div class="card">
        <div class="section-title mb-16">${ic('warning',16)} Alertas</div>
        ${alerts.length===0&&partosPerto.length===0&&desmameDash.length===0&&iepAltos.length===0&&calfNoPhoto.length===0&&lowStock.length===0&&onLoan.length===0&&maintDue.length===0&&vazias.length===0&&notasPend.length===0&&!lida?'<div class="text-muted text-sm">Nenhum alerta pendente '+ic('party',16)+'</div>':''}
        ${lida}
        ${partosPerto.map(s=>`
          <div class="alert-bar mb-8" style="background:${s.dias<0?'var(--danger-dim)':'var(--warn-dim)'};border:1px solid ${s.dias<0?'#e0525244':'#e6a81744'};cursor:pointer" onclick="navigate('repro')">
            <span class="alert-icon">${ic('baby',16)}</span>
            <div><div style="font-weight:600;color:${s.dias<0?'var(--danger)':'var(--warn)'};font-size:13px">${s.dias<0?`Parto atrasado ${nDias(Math.abs(s.dias))}`:s.dias===0?'Parto previsto para HOJE':`Parto em ${nDias(s.dias)}`}: ${escHtml(s.femea.name||'')} #${escHtml(numAnimal(s.femea))}</div>
            <div class="text-muted text-sm">Previsão ${fmtDate(s.previsao)} · separe a vaca e acompanhe</div></div>
          </div>`).join('')}
        ${desmameDash.length?`
          <div class="alert-bar mb-8" style="background:var(--info-dim);border:1px solid #3d8fe044;cursor:pointer" onclick="showWeaningForm()">
            <span class="alert-icon">${ic('cow',16)}</span>
            <div><div style="font-weight:600;color:var(--info);font-size:13px">${desmProntos.length?`${qtos(desmProntos.length,'bezerro','bezerros')} para desmamar`:''}${desmProntos.length&&desmChegando.length?' · ':''}${desmChegando.length?`${desmChegando.length} chegando ao desmame`:''}</div>
            <div class="text-muted text-sm">Idade de desmame: ${idadeDesmame()} meses · toque para registrar o desmame e o peso</div></div>
          </div>`:''}
        ${iepAltos.length?`
          <div class="alert-bar mb-8" style="background:var(--warn-dim);border:1px solid #e6a81744;cursor:pointer" onclick="navigate('emptycows')">
            <span class="alert-icon">${ic('calendar',16)}</span>
            <div><div style="font-weight:600;color:var(--warn);font-size:13px">${qtos(iepAltos.length,'vaca','vacas')} com intervalo entre partos acima de ${fmtMeses(limiteIEPdias()).replace(',0','')}</div>
            <div class="text-muted text-sm">${iepAltos.length===1?'Demora':'Demoram'} para emprenhar de novo. Veja em Vacas Vazias</div></div>
          </div>`:''}
        ${notasPend.map(n=>`
          <div class="alert-bar mb-8" style="background:var(--danger-dim);border:1px solid #e0525244;cursor:pointer" onclick="navigate('notes')">
            <span class="alert-icon">${ic('tag',16)}</span>
            <div><div style="font-weight:600;color:var(--danger);font-size:13px">${escHtml(n.title)}</div>
            <div class="text-muted text-sm">Anotação urgente · ${escHtml(n.category||'Geral')}</div></div>
          </div>`).join('')}
        ${vazias.length?`
          <div class="alert-bar mb-8" style="background:var(--warn-dim);border:1px solid #e6a81744;cursor:pointer" onclick="navigate('emptycows')">
            <span class="alert-icon">${ic('cow',16)}</span>
            <div><div style="font-weight:600;color:var(--warn);font-size:13px">${vazias.length===1?'1 vaca vazia':vazias.length+' vacas vazias'} há mais de 90 dias</div>
            <div class="text-muted text-sm">${escHtml(vazias.slice(0,3).map(v=>v.name||numAnimal(v)).join(', '))}${vazias.length>3?'...':''}</div></div>
          </div>`:''}
        ${alerts.map(a=>`
          <div class="alert-bar mb-8" style="background:var(--warn-dim);border:1px solid #e6a81744;cursor:pointer" onclick="navigate('health')">
            <span class="alert-icon">${ic('syringe',16)}</span>
            <div><div style="font-weight:600;color:var(--warn);font-size:13px">${escHtml(a.vaccineName)}</div>
            <div class="text-muted text-sm">${diasAte(a.nextDue)<0?'Venceu':'Vence'}: ${fmtDate(a.nextDue)} · ${escHtml(a.quem)}</div></div>
          </div>`).join('')}
        ${maintDue.map(m=>`
          <div class="alert-bar mb-8" style="background:${m.daysLeft<0?'var(--danger-dim)':'var(--warn-dim)'};border:1px solid ${m.daysLeft<0?'#e0525244':'#e6a81744'};cursor:pointer" onclick="navigate('maintenance')">
            <span class="alert-icon">${ic('wrench',16)}</span>
            <div><div style="font-weight:600;color:${m.daysLeft<0?'var(--danger)':'var(--warn)'};font-size:13px">${escHtml(m.assetName)} — ${escHtml(m.type)}</div>
            <div class="text-muted text-sm">${m.daysLeft<0?`Vencida há ${nDias(Math.abs(m.daysLeft))}`:m.daysLeft===0?'Vence hoje':`Em ${nDias(m.daysLeft)}`}</div></div>
          </div>`).join('')}
        ${lowStock.map(a=>`
          <div class="alert-bar mb-8" style="background:var(--danger-dim);border:1px solid #e0525244;cursor:pointer" onclick="navigate('patrimony')">
            <span class="alert-icon">${ic('box',16)}</span>
            <div><div style="font-weight:600;color:var(--danger);font-size:13px">Estoque baixo: ${escHtml(a.name)}</div>
            <div class="text-muted text-sm">Restam ${escHtml(a.quantity)} (mínimo ${escHtml(a.minStock)})</div></div>
          </div>`).join('')}
        ${onLoan.map(a=>`
          <div class="alert-bar mb-8" style="background:var(--warn-dim);border:1px solid #e6a81744;cursor:pointer" onclick="navigate('patrimony')">
            <span class="alert-icon">${ic('handshake',16)}</span>
            <div><div style="font-weight:600;color:var(--warn);font-size:13px">Emprestado: ${escHtml(a.name)}</div>
            <div class="text-muted text-sm">Com ${escHtml(a.loanedTo)}${a.loanDate?` desde ${fmtDate(a.loanDate)}`:''}</div></div>
          </div>`).join('')}
        ${calfNoPhoto.map(a=>`
          <div class="alert-bar mb-8" style="background:var(--info-dim);border:1px solid #3d8fe044;cursor:pointer">
            <span class="alert-icon">${ic('camera',16)}</span>
            <div><div style="font-weight:600;color:var(--info);font-size:13px">Foto: ${escHtml(a.name)} #${escHtml(numAnimal(a))}</div>
            <div class="text-muted text-sm">${qtos(calcAgeMonths(a.birthDate),'mês','meses')}, sem foto</div></div>
          </div>`).join('')}

        ${births.length>0?`<div class="divider"></div><div class="label mb-8">${ic('baby',16)} Partos previstos</div>`:''}
        ${births.map(r=>{
          const days=diasAte(r.predicted);
          return `<div class="flex items-center gap-10 mb-8" style="padding:8px;background:var(--bg);border-radius:8px">
            <span style="font-size:20px">${ic('cow',16)}</span>
            <div class="flex-1"><div style="font-weight:600;font-size:12px">${escHtml(r.animalName)}</div>
            <div class="text-xs text-muted">${fmtDate(r.predicted)}</div></div>
            <span class="chip" style="background:${days<30?'var(--warn-dim)':'var(--accent-dim)'};color:${days<30?'var(--warn)':'var(--accent)'};white-space:nowrap">${emDias(days)}</span>
          </div>`;}).join('')}
      </div>
    </div>

    <!-- Pastos -->
    <div class="section-title mb-12">${ic('grass',18)} Lotação dos pastos</div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">
      ${STATE.pastures.map(p=>{
        const {out,ua,cap,pct,over}=lotacaoDoPasto(p), othCount=out.length;
        return `<div class="card card-sm">
          <div class="flex justify-between mb-6">
            <span style="font-size:13px;font-weight:600">${escHtml(p.name)}</span>
            <span style="font-size:12px;color:${over?'var(--danger)':'var(--muted)'}">${ua.pt(1)}${cap?` de ${nf(cap)}`:''} UA</span>
          </div>
          <div class="progress-bar mb-4">
            <div class="progress-fill" style="width:${Math.min(pct,100)}%;background:${over?'var(--danger)':'var(--accent)'}"></div>
          </div>
          <div class="text-xs text-muted">${p.area?nf(p.area)+' ha':'sem área'}${cap?` · ${pct}%`:''}${othCount>0?` · ${ic('paw',16)} ${othCount===1?'1 outro':othCount+' outros'}`:''}</div>
        </div>`;}).join('')}
    </div>`;
}

// ── BOVINOS ────────────────────────────────────────────────────────────────────

window.showBovineSettings=function(){
  if(!exigirEscritorio()) return;
  const bp=STATE.farmProfile?.bovineSettings||{};
  const fm=STATE.farmProfile?.farmingMode||'misto';
  // ── v5.9: aparência da lista (cor de macho/fêmea e nome da coluna do número)
  const PALETA=[['#c97b84','Rosa'],['#3d8fe0','Azul'],['#e6b422','Amarelo'],['#4a9e6e','Verde'],
                ['#8e5c9e','Roxo'],['#e07b39','Laranja'],['#e05252','Vermelho'],['#8899aa','Cinza']];
  const swatches=(sx)=>PALETA.map(([c,n])=>`<button type="button" title="${n}" onclick="bsPickCor(${jsAttr(sx)},${jsAttr(c)})"
      style="width:26px;height:26px;border-radius:50%;background:${c};border:2px solid ${corSexo(sx)===c?'#fff':'transparent'};cursor:pointer;padding:0"></button>`).join('');
  const body=`
    <div class="section-title mb-10">${ic('palette',16)} Aparência da lista de bovinos</div>
    <div class="card card-sm mb-12" style="background:var(--bg)">
      <div class="flex items-center gap-10 mb-8" style="flex-wrap:wrap">
        <div style="width:78px;font-weight:600;font-size:13px">${ic('female',16)} Fêmea</div>
        <div class="flex gap-6" id="bs-sw-F" style="flex-wrap:wrap">${swatches('F')}</div>
        <input type="color" id="bs-cor-F" value="${corSexo('F')}" oninput="bsPreviewCores()" title="Outra cor"
               style="width:38px;height:28px;padding:0;border:none;background:none;cursor:pointer">
      </div>
      <div class="flex items-center gap-10 mb-10" style="flex-wrap:wrap">
        <div style="width:78px;font-weight:600;font-size:13px">${ic('male',16)} Macho</div>
        <div class="flex gap-6" id="bs-sw-M" style="flex-wrap:wrap">${swatches('M')}</div>
        <input type="color" id="bs-cor-M" value="${corSexo('M')}" oninput="bsPreviewCores()" title="Outra cor"
               style="width:38px;height:28px;padding:0;border:none;background:none;cursor:pointer">
      </div>
      <div class="flex items-center gap-12" id="bs-preview" style="padding:8px 10px;border:1px dashed var(--border);border-radius:8px"></div>
      <button type="button" class="btn-ghost mt-8" style="font-size:12px;padding:4px 8px" onclick="bsPickCor('F',${jsAttr(COR_SEXO_PADRAO.F)});bsPickCor('M',${jsAttr(COR_SEXO_PADRAO.M)})">${ic('refresh',13)} Voltar às cores padrão</button>
    </div>
    <div class="form-group mb-14">
      <div class="label">Nome da coluna do número do animal</div>
      <select id="bs-numlabel">${ROTULOS_NUMERO.map(r=>`<option value="${r}" ${rotuloNum()===r?'selected':''}>${r}</option>`).join('')}</select>
      <div class="text-xs text-muted mt-4">Aparece no título da coluna da lista e no cadastro do animal.</div>
    </div>
    <div class="divider"></div>

    <div class="alert-bar mb-14" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('settings',16)}</span>
      <div class="text-xs" style="color:var(--info)">Configure parâmetros de produção da sua fazenda.
      Modalidade atual: <strong>${{cria:'Cria',recria:'Recria',engorda:'Engorda',misto:'Misto/Ciclo Completo'}[fm]||fm}</strong></div>
    </div>

    <div class="section-title mb-10">${ic('target',16)} Critério de indicação de venda/descarte</div>
    <div class="alert-bar mb-12" style="background:var(--accent-dim);border:1px solid #4a9e6e44">
      <span class="alert-icon">${ic('cow',16)}</span>
      <div class="text-xs" style="color:var(--accent)">As indicações de venda seguem o <strong>foco da fazenda</strong>:
      na <strong>Cria</strong> o bezerro é indicado no desmame; na <strong>Recria</strong>, ao virar boi magro;
      na <strong>Engorda</strong> e no <strong>Ciclo Completo</strong>, ao atingir o peso de abate.</div>
    </div>
    <div class="form-group mb-12">
      <div class="label">Machos para abate — peso de venda do boi gordo (kg)</div>
      <input type="number" id="bs-msell" value="${escHtml(bp.maleSellWeight||'')}" placeholder="Padrão: ${fm==='engorda'?560:500} kg">
      <div class="text-xs text-muted mt-4">Usado na Engorda e no Ciclo Completo. Ao atingir este peso, aparece "Pronto para venda".</div>
    </div>
    <div class="form-group mb-12">
      <div class="label">Recria — peso de venda do boi magro (kg)</div>
      <input type="number" id="bs-recria" value="${escHtml(bp.recriaSellWeight||'')}" placeholder="Padrão: 380 kg (machos) / 330 kg (fêmeas)">
      <div class="text-xs text-muted mt-4">Usado quando o foco é Recria. Ao atingir este peso, o animal é indicado para venda como boi magro.</div>
    </div>
    <div class="form-group mb-12">
      <div class="label">Fêmeas — número de crias para avaliar descarte</div>
      <input type="number" id="bs-fcull" value="${escHtml(bp.femaleMaxBirths||'')}" placeholder="Padrão: 7 crias (mercado)">
      <div class="text-xs text-muted mt-4">Após este número de partos, a vaca é indicada para descarte.</div>
    </div>
    <div class="form-group mb-12">
      <div class="label">Fêmeas — idade máxima da matriz (anos)</div>
      <input type="number" id="bs-fage" value="${escHtml(bp.femaleMaxAge||'')}" placeholder="Padrão: 7 anos">
      <div class="text-xs text-muted mt-4">Após esta idade, aparece "Avaliar descarte" se não tiver peso definido.</div>
    </div>

    <div class="divider"></div>
    <div class="section-title mb-10">${ic('cow',16)} Desmame</div>
    <div class="form-group mb-12">
      <div class="label">Idade de desmame (meses)</div>
      <input type="number" id="bs-wean" value="${escHtml(bp.weaningAge||'')}" placeholder="Padrão: 8 meses">
      <div class="text-xs text-muted mt-4">Usada no aviso de desmame do painel e na classificação Bezerro → Garrote/Novilha.</div>
    </div>

    <div class="divider"></div>
    <div class="section-title mb-6">${ic('cow',16)} Touros (reprodutores)</div>
    <div class="flex items-center gap-10 mb-12" style="flex-wrap:wrap">
      <div class="text-xs text-muted" style="flex:1;min-width:220px">Só é touro o macho que você marca como reprodutor. Hoje: <b>${qtos(tourosReprodutores().length,'touro','touros')}</b>.
        Os outros machos adultos ficam como boi (engorda).</div>
      <button type="button" class="btn btn-secondary btn-sm" onclick="showTourosForm()">${ic('cow',14)} Marcar touros</button>
    </div>

    <div class="divider"></div>
    <div class="section-title mb-10">${ic('calendar',16)} Previsão de parto e intervalo entre partos</div>
    <div class="form-group mb-12">
      <div class="label">Duração da gestação (dias)</div>
      <input type="number" id="bs-gest" value="${escHtml(bp.gestationDays||'')}" placeholder="Automática pela raça (Nelore 293, Gir 288, Angus 282, mestiço 287…)">
      <div class="text-xs text-muted mt-4">Deixe em branco para o sistema usar a raça de cada vaca. Use um número só se quiser forçar o mesmo prazo para todas (entre 260 e 310).</div>
    </div>
    <div class="form-group mb-12">
      <div class="label">Intervalo entre partos — avisar acima de (meses)</div>
      <input type="number" step="0.5" id="bs-iep" value="${escHtml(bp.iepMaxMonths||'')}" placeholder="Padrão: 15 meses">
      <div class="text-xs text-muted mt-4">A meta é 12 a 13 meses (um bezerro por vaca por ano). Vacas acima deste limite aparecem nos alertas.</div>
    </div>

    <div class="divider"></div>
    <div class="section-title mb-10">${ic('refresh',16)} Método de reprodução</div>
    <div class="flex gap-8 flex-wrap mb-4">
      ${[['natural','Natural (touro no pasto)'],['ia','Inseminação Artificial'],['iatf','IATF'],['compra','Só compra animais (sem reprodução)'],['misto','Misto']].map(([v,l])=>`
      <label class="checkbox-row" style="width:100%;padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-bottom:4px;${(bp.reproMethod||'natural')===v?'background:var(--accent-dim);border-color:var(--accent)':''}">
        <input type="radio" name="bs-repro" value="${v}" ${(bp.reproMethod||'natural')===v?'checked':''}>
        ${l}
      </label>`).join('')}
    </div>`;

  openModal(`${ic('settings',18)} Configurações do Rebanho`,body,async close=>{
    if(!STATE.farmProfile) STATE.farmProfile={};
    // v6.0: "...anteriores" preserva configurações que esta tela não mostra
    STATE.farmProfile.bovineSettings={
      ...(STATE.farmProfile.bovineSettings||{}),
      maleSellWeight: parseFloat($('bs-msell')?.value)||null,
      recriaSellWeight: parseFloat($('bs-recria')?.value)||null,
      femaleMaxBirths: parseInt($('bs-fcull')?.value)||null,
      femaleMaxAge: parseInt($('bs-fage')?.value)||null,
      weaningAge: parseInt($('bs-wean')?.value)||null,
      reproMethod: document.querySelector('input[name="bs-repro"]:checked')?.value||'natural',
      gestationDays: (()=>{const v=parseInt($('bs-gest')?.value,10);return v>=260&&v<=310?v:null;})(),
      iepMaxMonths: (()=>{const v=parseFloat($('bs-iep')?.value);return v>=10&&v<=36?v:null;})(),
    };
    // v5.9: aparência (fica em settings — não é parâmetro de produção)
    const hex=v=>/^#[0-9a-fA-F]{6}$/.test(v||'')?v:null;
    STATE.settings=STATE.settings||{};
    STATE.settings.sexColors={ F:hex($('bs-cor-F')?.value)||COR_SEXO_PADRAO.F, M:hex($('bs-cor-M')?.value)||COR_SEXO_PADRAO.M };
    const lbl=$('bs-numlabel')?.value;
    STATE.settings.numLabel=ROTULOS_NUMERO.includes(lbl)?lbl:'Nº';
    await saveState();
    toast('Configurações salvas!');
    close();
    renderAnimals();
  });
  bsPreviewCores();
};
// Escolha rápida de cor (bolinhas) — atualiza o seletor e a prévia.
window.bsPickCor=function(sx,c){
  const el=$('bs-cor-'+sx); if(el) el.value=c;
  bsPreviewCores();
};
// Prévia ao vivo: mostra como ficam os ícones e o número na lista.
window.bsPreviewCores=function(){
  const cF=$('bs-cor-F')?.value||COR_SEXO_PADRAO.F, cM=$('bs-cor-M')?.value||COR_SEXO_PADRAO.M;
  const pv=$('bs-preview'); if(!pv) return;
  const amostra=(c,sx,num,nome)=>`<div class="flex items-center gap-8">
      <span class="brinco" style="--brinco:${c};--brinco-tinta:${tintaSobre(c)}">${num}</span>
      <span style="width:28px;height:28px;border-radius:50%;background:${c}22;display:inline-flex;align-items:center;justify-content:center">${ic('cow',16,c)}</span>
      <span style="font-size:12px">${ic(sx==='F'?'female':'male',14,c)} ${nome}</span></div>`;
  pv.innerHTML=`<span class="text-xs text-muted">Prévia:</span>${amostra(cF,'F','1','Vaca')}${amostra(cM,'M','1','Boi')}`;
  ['F','M'].forEach(sx=>{
    const atual=$('bs-cor-'+sx)?.value;
    document.querySelectorAll('#bs-sw-'+sx+' button').forEach(b=>{
      const bc=(b.getAttribute('onclick')||'').match(/#[0-9a-fA-F]{6}/);
      b.style.borderColor=(bc&&atual&&bc[0].toLowerCase()===atual.toLowerCase())?'#fff':'transparent';
    });
  });
};

// Lista grande aparece de 300 em 300: com 3 mil animais, Bovinos levava 3 segundos para abrir e quase 1 por letra na busca.
const LISTA_DE=300, _mostra={};
// O pai de um evento, com o nome do touro do sêmen (antes, toda inseminação aparecia só como "IA / Sêmen")
const paiDoEvento = r => !r?'':r.fatherId==='__ia__'&&r.fatherBreed?r.fatherBreed+' (sêmen)':r.fatherName||r.fatherBreed||'';
function parteDaLista(nome, lista, chave, de=LISTA_DE) { const k=JSON.stringify(chave||''); if(!_mostra[nome]||_mostra[nome].k!==k) _mostra[nome]={k,n:de,de}; return lista.slice(0,_mostra[nome].n); }
// A mesma coisa para lista de cartões (Reprodução): sem isso só apareciam os 20 últimos partos e os 10 últimos eventos.
function botaoMostrarMais(nome, total) { const m=_mostra[nome], falta=total-(m?m.n:0); return falta>0 ? `<div style="text-align:center;padding:4px 0 14px"><button class="btn btn-secondary btn-sm" onclick="mostrarMais(${jsAttr(nome)})">Mostrar mais ${Math.min(m.de,falta)}</button><div class="text-xs text-muted mt-6">${falta===1?'Falta':'Faltam'} ${nf(falta)}.</div></div>` : ''; }
function linhaMostrarMais(nome, total) {
  const falta=total-(_mostra[nome]?_mostra[nome].n:0);
  return falta>0 ? `<tr class="mais"><td colspan="12" style="text-align:center;padding:16px"><button class="btn btn-secondary" onclick="mostrarMais(${jsAttr(nome)})">Mostrar mais ${Math.min(LISTA_DE,falta)}</button>
    <div class="text-xs text-muted mt-6">Faltam ${nf(falta)}. Para achar um só, use a busca ou os filtros.</div></td></tr>` : '';
}
window.mostrarMais=nome=>{ _mostra[nome].n+=_mostra[nome].de; ({gestacoes:()=>renderRepro(),aguardando:()=>renderRepro(),partos:()=>renderRepro(),eventos:()=>renderRepro(),bovinos:()=>renderAnimals(true),pesagens:()=>renderWeights(true),financeiro:renderFinance,ocorrencias:renderIncidents,vender:()=>renderSellTime(),brinco:()=>renderOfficialTag(true)})[nome](); };
// soLista = refaz só a lista, sem mexer na barra de cima: assim a busca não perde o cursor a cada letra.
const semAcento = t => String(t==null?'':t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
window.buscarBovino=v=>{ filters.search=v; renderAnimals(true); };
function renderAnimals(soLista) {
  const AGE_RANGES={'Todas':null,'0-8m':[0,8],'9-18m':[9,18],'19-36m':[19,36],'+36m':[37,9999]};
  const breeds=[...new Set(STATE.animals.map(a=>a.breed).filter(Boolean))].sort(), procura=semAcento(filters.search);
  const jeitos=Lida.ocorrenciasPorAnimal();   // 6.8

  const filtered=STATE.animals
    .filter(a=>filters.status==='Todos'||a.status===filters.status)
    .filter(a=>filters.sex==='Todos'||a.sex===filters.sex)
    .filter(a=>filters.breed==='Todas'||a.breed===filters.breed)
    .filter(a=>!filters.jeito||Lida.passaNoJeito(a,filters.jeito,jeitos))
    .filter(a=>!filters.lote||(filters.lote[0]==='g'?a.groupId:a.lot)===filters.lote.slice(2))
    .filter(a=>{
      const r=AGE_RANGES[filters.age]; if(!r) return true;
      const m=calcAgeMonths(a.birthDate); return m!==null && m>=r[0] && m<=r[1];
    })
    .filter(a=>{
      if(filters.flag==='Todos') return true;
      if(filters.flag==='trabalho') return Lida.nivelDoJeito(a,jeitos)===2;
      const st=animalStatus(a);
      if(filters.flag==='abaixo')   return st.weightFlag==='abaixo';
      if(filters.flag==='acima')    return st.weightFlag==='acima';
      if(filters.flag==='sem-peso') return !st.hasWeight;
      if(filters.flag==='vender')   return st.sale==='vender';
      if(filters.flag==='engorda')  return st.sale==='engorda';
      if(filters.flag==='descarte') return st.sale==='descarte';
      if(filters.flag==='sem-vacina') return !animalVaccinated(a.id);
      return true;
    })
    .filter(a=>!procura||semAcento(a.name).includes(procura)||semAcento(numAnimal(a)).includes(procura)||semAcento(a.breed).includes(procura))
    .filter(a=>!filters.minWeight||(a.weight||0)>=(parseFloat(filters.minWeight)||0))
    .filter(a=>!filters.maxWeight||(a.weight||0)<=(parseFloat(filters.maxWeight)||99999))
    // v5.9: ordem pelo NÚMERO (2 antes de 10), não pela ordem de cadastro.
    // Tocar no título da coluna inverte (crescente ↔ decrescente).
    .sort((x,y)=>filters.numDesc ? compararNumero(y,x) : compararNumero(x,y));

  // contadores para os botões
  const ativos=STATE.animals.filter(a=>a.status==='Ativo');
  const nVender=ativos.filter(a=>animalStatus(a).sale==='vender').length;
  const nEngorda=ativos.filter(a=>animalStatus(a).sale==='engorda').length;
  const nAbaixo=ativos.filter(a=>animalStatus(a).weightFlag==='abaixo').length;
  const nSemVac=ativos.filter(a=>!animalVaccinated(a.id)).length;
  const nTrabalho=Lida.dificeis(2).length;

  if(!soLista) $('topbar-actions').innerHTML=`
    <div class="search-wrap" style="width:220px">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input id="search-input" placeholder="Nome, brinco, raça..." value="${escAttr(filters.search)}" oninput="buscarBovino(this.value)">
    </div>
    ${noCampo()?'':`<button class="btn btn-secondary" onclick="showBovineSettings()" title="Configurações de Rebanho">${ic('settings',15)} Config. Rebanho</button>
    <button class="btn btn-secondary" onclick="showImportForm()" title="Importar animais de uma planilha do Excel ou CSV">${ic('upload',15)} Importar planilha</button>
    <button class="btn btn-secondary" onclick="showPurchases()" title="Cadastrar uma compra de gado de uma vez">${ic('cow',15)} Comprar</button>
    <button class="btn btn-secondary" onclick="showSaleForm()">${ic('money',15)} Vender</button>`}
    <button class="btn btn-primary" onclick="showAnimalForm()">${ic('plus',15)} Novo</button>`;

  $('content').innerHTML=`
    <!-- Alertas rápidos -->
    ${(nVender||nEngorda||nAbaixo||nSemVac||nTrabalho)?`
    <div style="display:grid;grid-template-columns:repeat(${nTrabalho?5:4},1fr);gap:10px;margin-bottom:16px">
      ${[[nVender,'Prontos p/ venda','vender','#4a9e6e',''+ic('money',16)+''],
         [nEngorda,'Colocar na engorda','engorda','#3d8fe0',''+ic('wheat',16)+''],
         [nAbaixo,'Abaixo do peso','abaixo','#e05252',''+ic('trendDown',16)+''],
         [nSemVac,'Sem vacina marcada','sem-vacina','#e6a817',''+ic('syringe',16)+''],
         ...(nTrabalho?[[nTrabalho,'Dão trabalho','trabalho','#c96a2c',''+ic('warning',16)+'']]:[])]
        .map(([n,lbl,f,col,ic])=>`
        <div class="card card-sm" style="cursor:pointer;border-color:${n?col+'44':'var(--border)'};${filters.flag===f?'background:'+col+'18':''}"
             onclick="setFilter('flag',${jsAttr(filters.flag===f?'Todos':f)})">
          <div class="flex items-center gap-8">
            <span style="font-size:22px">${ic}</span>
            <div><div style="font-size:20px;font-weight:700;color:${n?col:'var(--dim)'}">${n}</div>
            <div class="text-xs text-muted">${lbl}</div></div>
          </div>
        </div>`).join('')}
    </div>`:''}

    <!-- Filtros -->
    <div class="flex gap-8 mb-14 items-center" style="flex-wrap:wrap">
      <div class="filter-pills">
        ${['Ativo','Vendido','Morto',...(filters.status==='Sumido'||STATE.animals.some(a=>a.status==='Sumido')?['Sumido']:[]),'Todos'].map(s=>`<button class="pill${filters.status===s?' active':''}" onclick="setFilter('status',${jsAttr(s)})">${s}</button>`).join('')}
      </div>
      <div style="width:1px;height:22px;background:var(--border)"></div>
      <div class="filter-pills">
        ${[['Todos','Todos'],['F',''+ic('female',16)+''],['M',''+ic('male',16)+'']].map(([v,l])=>`<button class="pill${filters.sex===v?' active-info':''}" title="${v==='F'?'Só fêmeas':v==='M'?'Só machos':'Fêmeas e machos'}" onclick="setFilter('sex',${jsAttr(v)})">${l}</button>`).join('')}
      </div>
      <select onchange="setFilter('breed',this.value)" style="width:auto;padding:6px 12px;font-size:12px">
        <option value="Todas">Todas as raças</option>
        ${breeds.map(b=>`<option ${filters.breed===b?'selected':''}>${b}</option>`).join('')}
      </select>
      <select onchange="setFilter('lote',this.value)" style="width:auto;max-width:180px;padding:6px 12px;font-size:12px">
        <option value="">Todos os pastos</option>
        ${STATE.pastures.map(p=>`<option value="${escAttr('p:'+p.name)}" ${filters.lote==='p:'+p.name?'selected':''}>${escHtml(p.name)}</option>`).join('')}
        ${(STATE.groups||[]).filter(g=>!g.closed).map(g=>`<option value="${escAttr('g:'+g.id)}" ${filters.lote==='g:'+g.id?'selected':''}>Lote ${escHtml(g.name)}</option>`).join('')}
      </select>
      <select onchange="setFilter('age',this.value)" style="width:auto;padding:6px 12px;font-size:12px">
        ${Object.keys(AGE_RANGES).map(k=>`<option value="${k}" ${filters.age===k?'selected':''}>${k==='Todas'?'Todas as idades':k}</option>`).join('')}
      </select>
      ${STATE.animals.some(a=>a.temper)||jeitos.size||filters.jeito?`<select onchange="setFilter('jeito',this.value)" style="width:auto;max-width:180px;padding:6px 12px;font-size:12px">${Lida.opcoesDoJeito(filters.jeito)}</select>`:''}
      ${filters.flag!=='Todos'?`<button class="pill active-danger" onclick="setFilter('flag','Todos')">${ic('x',16)} limpar destaque</button>`:''}
    </div>
    <div class="flex gap-8 mb-14 items-center" style="flex-wrap:wrap">
      <span class="text-muted text-xs" style="font-weight:600">Faixa de peso:</span>
      ${[
        ['Todos','',''],
        ['Até 200kg','','200'],
        ['200–350kg','200','350'],
        ['350–450kg','350','450'],
        ['450–550kg','450','550'],
        ['Acima 550kg','550',''],
      ].map(([label,mn,mx])=>{
        const active=(filters.minWeight||'')===mn && (filters.maxWeight||'')===mx;
        return `<button class="pill${active?' active':''}" onclick="setWeightRange(${jsAttr(mn)},${jsAttr(mx)})">${label}</button>`;
      }).join('')}
      <span class="text-muted text-xs" style="margin-left:8px">ou:</span>
      <input type="number" placeholder="Mín" value="${escHtml(filters.minWeight)}" style="width:72px;padding:5px 8px;font-size:12px" onchange="setFilter('minWeight',this.value)">
      <span class="text-muted text-xs">—</span>
      <input type="number" placeholder="Máx" value="${escHtml(filters.maxWeight)}" style="width:72px;padding:5px 8px;font-size:12px" onchange="setFilter('maxWeight',this.value)">
      <span class="text-muted text-sm" style="margin-left:auto">${qtos(filtered.length,'animal','animais')}</span>
    </div>

    <div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap acoes-fixas">
        <table>
          <thead><tr>
            <th style="width:64px;cursor:pointer;user-select:none;white-space:nowrap" onclick="toggleNumSort()"
                title="Toque para inverter a ordem">${rotuloNum()} ${filters.numDesc?'▼':'▲'}</th><th>Animal</th><th>Categoria</th><th>Raça</th>
            <th>Idade</th><th>Peso</th><th>Situação</th><th>Vacina</th><th>Ações</th>
          </tr></thead>
          <tbody>
            ${filtered.length===0?`<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--muted)">Nenhum animal encontrado</td></tr>`:''}
            ${parteDaLista('bovinos',filtered,filters).map(a=>{
              const st=animalStatus(a);
              const vac=animalVaccinated(a.id);
              const lastVac=animalLastVaccine(a.id);
              const noPhoto=st.age!==null&&st.age<=12&&!a.photo;
              return `<tr onclick="showAnimalDetail(${jsAttr(a.id)})">
                <td>${brinco(numAnimal(a),a.sex)}</td>
                <td><div class="flex items-center gap-10">
                  <div class="avatar" style="width:32px;height:32px;background:${corSexo(a.sex)}22;display:flex;align-items:center;justify-content:center">
                    ${a.photo?`<img src="${fotoSegura(a.photo)}" alt="">`:ic('cow',18,corSexo(a.sex))}
                  </div>
                  <div><div style="font-weight:600;font-size:13px">${escHtml(a.name||'Sem nome')} ${Lida.chipDoJeito(a,true)} ${noPhoto?''+ic('camera',16)+'':''}</div>
                  ${a.motherId?`<div class="text-xs text-muted">Mãe: #${escHtml(numDaReferencia(a.motherId))}</div>`:''}</div>
                </div></td>
                <td>${catBadge(a)}</td>
                <td><span class="chip" style="background:${a.breed==='Mestiço'?'#55443322':'#1a2a3a'};color:${a.breed==='Mestiço'?'#c4a35a':'var(--muted)'}">${escHtml(a.breed||'—')}</span></td>
                <td style="font-size:12px">${st.age!==null?st.age+'m':'—'}</td>
                <td style="font-size:12px;white-space:nowrap">
                  ${st.hasWeight?`<strong>${nf(a.weight)} kg</strong>`:'<span style="color:var(--dim)">sem pesagem</span>'}
                  ${st.exp?`<div class="text-xs" style="color:${st.weightColor}">${st.hasWeight?st.weightLabel:'esperado '+st.exp+' kg'}</div>`:''}
                </td>
                <td>${st.saleLabel?`<span class="chip" style="background:${st.saleColor}22;color:${st.saleColor};font-size:11px;white-space:nowrap">${st.saleLabel}</span>
                     <div class="text-xs text-muted mt-2">${st.saleWhy}</div>`:'<span style="color:var(--dim);font-size:12px">—</span>'}</td>
                <td onclick="event.stopPropagation()">
                  ${vac?`<span class="chip" style="background:var(--accent-dim);color:var(--accent);font-size:11px;display:inline-flex;align-items:center;gap:3px">${ic('check',12)} ${lastVac?fmtDate(lastVac.date):'sim'}</span>`
                       :`<span class="chip" style="background:var(--warn-dim);color:var(--warn);font-size:11px;display:inline-flex;align-items:center;gap:3px">${ic('warning',12)} pendente</span>`}
                </td>
                <td onclick="event.stopPropagation()"><div class="flex gap-4">
                  ${noCampo()?'':`<button class="btn-icon" title="Vender" onclick="showSaleForm(${jsAttr(a.id)})">${ic('money',16)}</button>`}
                  <button class="btn-icon" title="Ficha" onclick="printAnimalSheet(${jsAttr(a.id)})">${ic('print',16)}</button>
                  <button class="btn-icon" title="Editar" onclick="showAnimalForm(${jsAttr(a.id)})">${ic('edit',16)}</button>
                  ${noCampo()?'':`<button class="btn-icon" title="Excluir" onclick="deleteAnimal(${jsAttr(a.id)})">${ic('trash',16)}</button>`}
                </div></td>
              </tr>`;}).join('')}${linhaMostrarMais('bovinos',filtered.length)}
          </tbody>
        </table>
      </div>
    </div>`;
}

window.setFilter=(k,v)=>{filters[k]=v;renderAnimals();};
window.toggleNumSort=()=>{filters.numDesc=!filters.numDesc;renderAnimals();};
window.setWeightRange=(mn,mx)=>{filters.minWeight=mn;filters.maxWeight=mx;renderAnimals();};

window.showAnimalDetail=function(id) {
  const a=STATE.animals.find(x=>x.id===id);
  if(!a) return;
  const st=animalStatus(a);
  const mother=STATE.animals.find(x=>x.id===a.motherId);
  const father=STATE.animals.find(x=>x.id===a.fatherId);
  const children=STATE.animals.filter(x=>x.motherId===a.id);
  const repro=STATE.reproEvents.filter(r=>r.animalId===a.id).sort((x,y)=>dataLocal(y.date)-dataLocal(x.date));
  const pesagens=(STATE.weightRecords||[]).filter(w=>w.animalId===a.id).sort((x,y)=>dataLocal(y.date)-dataLocal(x.date));
  const noPhoto=st.age!==null&&st.age<=12&&!a.photo;

  const body=`
    <div class="flex gap-20 mb-16 ficha-topo">
      <div style="width:150px;flex-shrink:0">
        <div class="photo-zone" style="height:150px;display:flex;align-items:center;justify-content:center" onclick="triggerPhotoUpload(${jsAttr(a.id)})">
          ${a.photo?`<img src="${fotoSegura(a.photo)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px">`:
            `<div style="text-align:center"><div style="font-size:44px">${animalEmoji(a)}</div><div class="text-xs text-muted mt-4">Toque para foto</div></div>`}
        </div>
        <input type="file" id="photo-input-${escHtml(a.id)}" accept="image/*" style="display:none" onchange="handlePhotoUpload(${jsAttr(a.id)},this)">
        ${noPhoto?`<div class="alert-bar mt-8" style="background:var(--warn-dim);border:1px solid #e6a81744;padding:7px 9px"><span>${ic('camera',16)}</span><span style="font-size:11px;color:var(--warn)">Bezerro sem foto</span></div>`:''}
      </div>
      <div style="flex:1">
        <div class="flex items-center gap-12 mb-10">${brinco(numAnimal(a),a.sex,'grande')}
          <div style="font-family:var(--font-head);font-size:26px;font-weight:700;line-height:1.1">${escHtml(a.name||'Sem nome')}</div></div>
        <div class="flex gap-6 mb-10" style="flex-wrap:wrap">
          ${catBadge(a)}
          <span class="chip" style="background:${st.conf?'#3d8fe022':'#4a9e6e22'};color:${st.conf?'#3d8fe0':'#4a9e6e'}">${st.conf?''+ic('building',16)+' Confinamento':''+ic('grass',16)+' Pasto'}</span>
          ${st.saleLabel?`<span class="chip" style="background:${st.saleColor}22;color:${st.saleColor}">${st.saleLabel}</span>`:''}
          ${Lida.chipDoJeito(a)}
          ${(c=>c.carne||c.leite?`<span class="chip" style="background:var(--danger-dim);color:var(--danger)">Em carência até ${fmtDate([c.carne,c.leite].sort().pop())}</span>`:'')(Lida.carencia(a.id))}
        </div>
        <div class="grid-2 gap-8">
          ${(()=>{const birthsForThis=(STATE.reproEvents||[]).filter(r=>r.type==='Parto'&&r.animalId===a.id).length;
            const fields=[['Sexo',a.sex==='F'?''+ic('female',16)+' Fêmea':''+ic('male',16)+' Macho'],['Raça',escHtml(a.breed||'—')],
             ['Nascimento',fmtDate(a.birthDate)],['Idade',st.age!==null?st.age+' meses':'—'],
             ['Peso atual',st.hasWeight?nf(a.weight)+' kg':'sem peso'],
             ['Peso esperado',st.exp?st.exp+' kg':'—'],
             ['Teto de venda',st.ceil?st.ceil+' kg':'—'],['Pasto',escHtml(a.lot||'—')]
            ];
            if(Lida.nomeDoLote(a)) fields.push(['Lote',escHtml(Lida.nomeDoLote(a))]);
            if(a.eid) fields.push([Lida.brincoOficial(a.eid)?'Brinco oficial':'Brinco eletrônico',escHtml(Lida.brincoBonito(a.eid)||a.eid)]);
            if(a.sex==='F') fields.push(['Crias registradas',birthsForThis===1?'1 parto':birthsForThis+' partos']);
            // v6.0: intervalo entre partos, previsão e desmame
            if(a.sex==='F'){ const iep=iepVaca(a); if(iep.n) fields.push(['Intervalo entre partos',`${fmtMeses(iep.media)} (último ${fmtMeses(iep.ultimo).replace(' meses','')})`]); }
            if(a.sex==='F'){ const sit=situacaoReprodutiva(a); if(sit) fields.push([sit.confirmada?'Parto previsto':'Parto (se prenhe)',`${fmtDate(sit.previsao)}, ${sit.dias<0?'passou ':''}${emDias(sit.dias)}`]); }
            fields.push(...Lida.camposDaCompra(a));
            if(a.weanedAt) fields.push(['Desmame',`${fmtDate(a.weanedAt)}${a.weaningWeight?' · '+a.weaningWeight+' kg':''}`]);
            if(a.castrated) fields.push(['Castrado','Sim']);
            if(a.sex==='M') fields.push(['Reprodutor',ehTouro(a)?'Sim — touro':'Não — boi (engorda)']);
            return fields.map(([k,v])=>`<div><div class="label">${k}</div><div style="font-size:13px;font-weight:500;margin-top:2px">${v}</div></div>`).join('');
          })()}
        </div>
        ${st.saleWhy?`<div class="mt-10" style="font-size:12px;background:${st.saleColor}18;border-left:3px solid ${st.saleColor};border-radius:6px;padding:8px 10px;color:${st.saleColor}">${st.saleWhy}</div>`:''}
        ${a.notes?`<div class="mt-8" style="font-size:12px;color:var(--muted);background:var(--bg);border-radius:8px;padding:9px">${ic('note',16)} ${escHtml(a.notes)}</div>`:''}
      </div>
    </div>

    <!-- ABAS -->
    <div class="ficha-abas" style="display:flex;border-bottom:1px solid var(--border);margin-bottom:14px">
      ${[['vac',''+ic('syringe',16)+' Vacinas'],['peso',''+ic('balance',16)+' Pesagens'],['fam',''+ic('family',16)+' Família'],['rep',''+ic('baby',16)+' Reprodução'],['trat',''+ic('drop',16)+' Tratamentos'],['jeito',''+ic('warning',16)+' Jeito'],['hist',''+ic('calendar',16)+' História']]
        .map(([k,l],i)=>`<button class="det-tab${i===0?' active':''}" data-tab="${k}" onclick="switchDetailTab(${jsAttr(a.id)},${jsAttr(k)})"
          style="flex:1;padding:10px;background:none;border:none;cursor:pointer;font-size:13px;font-weight:600;color:${i===0?'var(--accent)':'var(--muted)'};border-bottom:2px solid ${i===0?'var(--accent)':'transparent'}">${l}</button>`).join('')}
    </div>
    <div id="det-body">${renderDetailVaccines(a.id)}</div>`;

  openModal('Ficha do animal',body,null);
};

window.switchDetailTab=function(animalId,tab){
  document.querySelectorAll('.det-tab').forEach(b=>{
    const on=b.dataset.tab===tab;
    b.style.color=on?'var(--accent)':'var(--muted)';
    b.style.borderBottomColor=on?'var(--accent)':'transparent';
  });
  const box=$('det-body'); if(!box) return;
  box.innerHTML = tab==='vac' ? renderDetailVaccines(animalId)
    : tab==='peso' ? renderDetailWeights(animalId)
    : tab==='fam'  ? renderDetailFamily(animalId)
    : tab==='trat' ? Lida.tratamentosNaFicha(animalId)
    : tab==='hist' ? Lida.telaHistoria(animalId)
    : tab==='jeito' ? Lida.jeitoNaFicha(animalId)
    : renderDetailRepro(animalId);
};

// ── ABA VACINAS: marcar/desmarcar direto no animal ────────────────────────────
function renderDetailVaccines(animalId){
  const apps=(STATE.applications||[]).slice().sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));
  const hoje=new Date();
  if(!apps.length) return `<div class="empty-state" style="padding:30px">
    <div class="empty-icon">${ic('syringe',16)}</div><div class="empty-title">Nenhuma vacina cadastrada</div>
    <div class="text-muted text-sm">Vá em Saúde e registre uma aplicação primeiro.</div></div>`;

  return `
    <div class="alert-bar mb-12" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('syringe',16)}</span>
      <div class="text-xs" style="color:var(--info)">Marque as vacinas que <strong>este animal</strong> recebeu.
      A marcação é salva na hora.</div>
    </div>
    ${apps.map(app=>{
      const ids=Array.isArray(app.animalIds)?app.animalIds:[];
      const ok=ids.includes(animalId);
      const venc=app.nextDue?diasAte(app.nextDue):null, de_novo=ok&&app.nextDue?reaplicada(app,animalId):null;
      return `<label class="checkbox-row" style="padding:12px;background:var(--bg);border-radius:10px;margin-bottom:8px;
              border:1px solid ${ok?'#4a9e6e44':'var(--border)'}">
        <input type="checkbox" ${ok?'checked':''} style="width:20px;height:20px"
               onchange="toggleVaccineFromDetail(${jsAttr(app.id)},${jsAttr(animalId)},this.checked)">
        <div style="flex:1">
          <div style="font-weight:600;font-size:14px">${escHtml(app.vaccineName)}</div>
          <div class="text-xs text-muted">Aplicada em ${fmtDate(app.date)}${app.dose?' · '+escHtml(app.dose):''}${app.responsible?' · '+escHtml(app.responsible):''}</div>
          ${de_novo?`<div class="text-xs text-muted">Reaplicada em ${fmtDate(de_novo.date)}</div>`:app.nextDue&&ok?`<div class="text-xs" style="color:${venc<0?'var(--danger)':venc<=30?'var(--warn)':'var(--muted)'}">
            ${venc<0?`${ic('warning',16)} Reaplicar: venceu há ${nDias(Math.abs(venc))}`:`Próxima dose: ${fmtDate(app.nextDue)} (${venc===0?'hoje':'em '+nDias(venc)})`}</div>`:''}
        </div>
        <span class="chip" style="background:${ok?'var(--accent-dim)':'var(--warn-dim)'};color:${ok?'var(--accent)':'var(--warn)'}">
          ${ok?''+ic('check',16)+' aplicada':''+ic('warning',16)+' pendente'}</span>
      </label>`;}).join('')}`;
}

window.toggleVaccineFromDetail=async function(appId,animalId,checked){
  await toggleVaccine(appId,animalId,checked);
  const box=$('det-body'); if(box) box.innerHTML=renderDetailVaccines(animalId);
  toast(checked?'Vacina marcada como aplicada':'Marcação removida','success');
  // Atualizar lista imediatamente sem trocar de página
  if(currentPage==='animals') renderAnimals();
};

function renderDetailWeights(animalId){
  const a=STATE.animals.find(x=>x.id===animalId);
  const recs=pesagensDe(animalId);
  const st=animalStatus(a);
  return `
    <div class="card card-sm mb-12" style="background:var(--bg)">
      <div class="grid-3 gap-10">
        <div><div class="label">Peso atual</div><div style="font-weight:700;font-size:16px">${st.hasWeight?nf(a.weight)+' kg':'—'}</div></div>
        <div><div class="label">Esperado p/ idade</div><div style="font-weight:700;font-size:16px;color:var(--info)">${st.exp||'—'} kg</div></div>
        <div><div class="label">Teto de venda</div><div style="font-weight:700;font-size:16px;color:var(--gold)">${st.ceil||'—'} kg</div></div>
      </div>
      ${st.pct?`<div class="mt-10"><div class="progress-bar"><div class="progress-fill" style="width:${Math.min(st.pct,140)/1.4}%;background:${st.weightColor}"></div></div>
        <div class="text-xs mt-4" style="color:${st.weightColor}">${st.weightLabel} — ${st.pct.pt(0)}% do esperado</div></div>`:''}
    </div>
    <button class="btn btn-primary w-full mb-12" onclick="showWeightForm(${jsAttr(animalId)})">${ic('balance',16)} Registrar nova pesagem</button>
    ${recs.map(linhaPesagem).join('')||semPesagem(a)}`;
}

function renderDetailFamily(animalId){
  const a=STATE.animals.find(x=>x.id===animalId);
  const mother=STATE.animals.find(x=>x.id===a.motherId);
  const father=STATE.animals.find(x=>x.id===a.fatherId);
  const children=STATE.animals.filter(x=>x.motherId===a.id||x.fatherId===a.id);
  const card=(t,an)=>an?`<div class="card card-sm mb-8" style="background:var(--bg);cursor:pointer" onclick="showAnimalDetail(${jsAttr(an.id)})">
      <div class="label mb-4">${t}</div>
      <div class="flex items-center gap-10">
        <span style="font-size:24px">${animalEmoji(an)}</span>
        <div><div style="font-weight:600;font-size:13px">${escHtml(an.name||numAnimal(an))} <span style="color:var(--muted)">#${escHtml(numAnimal(an))}</span></div>
        <div class="text-xs text-muted">${escHtml(an.breed)} · ${classifyAnimal(an)}</div></div>
      </div></div>`:`<div class="card card-sm mb-8" style="background:var(--bg)"><div class="label mb-4">${t}</div>
      <div class="text-muted text-sm">não informado</div></div>`;
  return `<div class="flex mb-10"><button class="btn-ghost btn-sm" style="margin-left:auto" onclick="showFamilyTree(${jsAttr(a.id)})">${ic('family',14)} Ver a árvore da família</button></div>${card('Mãe',mother)}${card('Pai',father)}
    <div class="label mb-8 mt-14">Crias (${children.length})</div>
    ${children.length===0?'<div class="text-muted text-sm">Nenhuma cria registrada</div>':''}
    ${children.map(c=>`<div class="flex items-center gap-8 mb-6" style="padding:8px;background:var(--bg);border-radius:8px;cursor:pointer" onclick="showAnimalDetail(${jsAttr(c.id)})">
      <span style="font-size:20px">${animalEmoji(c)}</span>
      <span style="font-size:13px">${escHtml(c.name||numAnimal(c))} <span style="color:var(--muted)">#${escHtml(numAnimal(c))}</span></span>
      <span style="margin-left:auto">${catBadge(c)}</span>
    </div>`).join('')}`;
}

function renderDetailRepro(animalId){
  const evs=STATE.reproEvents.filter(r=>r.animalId===animalId).sort((a,b)=>dataLocal(b.date)-dataLocal(a.date)), leite=Lida.leiteNaFicha(animalId);   // 6.9
  if(!evs.length) return leite||'<div class="text-muted text-sm" style="text-align:center;padding:24px">Nenhum evento reprodutivo</div>';
  // v6.0: previsão só da gestação/serviço EM ANDAMENTO, com a mesma conta do sistema
  const an=STATE.animals.find(x=>x.id===animalId);
  const sit=an?situacaoReprodutiva(an):null;
  const iep=an&&an.sex==='F'?iepVaca(an):null;
  const topo=(sit?`<div class="alert-bar mb-12" style="background:var(--warn-dim);border:1px solid #e6a81744">
      <span class="alert-icon">${ic('baby',16)}</span>
      <div class="text-xs" style="color:var(--warn)"><b>${sit.confirmada?'Parto previsto':'Se estiver prenhe, parto previsto'}: ${fmtDate(sit.previsao)}</b>
        (${sit.dias<0?`passou há ${nDias(Math.abs(sit.dias))}`:sit.dias===0?'é hoje':`em ${nDias(sit.dias)}`}) · gestação de ${escHtml(sit.duracao)} dias${sit.confirmada?'':' · prenhez ainda não confirmada'}</div></div>`:'')
    +(iep&&iep.n?`<div class="text-xs text-muted mb-10">Intervalo entre partos: média <b>${fmtMeses(iep.media)}</b> · último <b>${fmtMeses(iep.ultimo)}</b></div>`:'');
  return topo+(leite?`<div class="mb-16">${leite}</div>`:'')+evs.map(r=>`<div class="timeline-item">
    <div style="font-weight:600;font-size:13px">${escHtml(r.type)}${r.closed?' <span class="text-xs" style="color:var(--muted)">(encerrada)</span>':''}</div>
    <div class="text-xs text-muted">${fmtDate(r.date)}</div>
    ${r.result?`<div style="font-size:13px;margin-top:3px">${escHtml(r.result)}</div>`:''}
    ${paiDoEvento(r)?`<div class="text-xs text-muted">Pai: ${escHtml(paiDoEvento(r))}</div>`:''}
  </div>`).join('');
}

window.triggerPhotoUpload=id=>document.getElementById(`photo-input-${id}`)?.click();
window.handlePhotoUpload=async function(id,input) {
  const file=input.files[0]; if(!file) return;
  const foto=await lerFotoReduzida(file); if(!foto) return;
  const idx=STATE.animals.findIndex(a=>a.id===id);
  if(idx>=0){STATE.animals[idx].photo=foto;await saveState();toast('Foto salva!');document.querySelector('.modal-overlay')?.remove();if(currentPage==='animals')renderAnimals();}
};
// Trocou o nome ou o número: ordenhas, eventos e óbitos passam a mostrar o novo.
function renomearNosRegistros(id,nome,num){
  ['milkRecords','reproEvents','deaths'].forEach(k=>(STATE[k]||[]).forEach(r=>{ if(r.animalId===id){ r.animalName=nome; if(k==='deaths'&&num) r.brinco=num; } }));
}
// Vendido ou morto que volta a ser ativo: saem os dados da venda, ou o registro de óbito.
function voltarStatus(antes,agora){
  if(antes.status==='Vendido'&&agora.status!=='Vendido') ['soldDate','soldValue','soldTo'].forEach(k=>delete agora[k]);
  if(antes.status==='Sumido'&&agora.status!=='Sumido') ['missingDate','missingNote'].forEach(k=>delete agora[k]);
  if(agora.status==='Sumido'&&!agora.missingDate) agora.missingDate=hojeISO();
  if(antes.status==='Morto'&&agora.status!=='Morto'&&STATE.deaths.some(d=>d.animalId===agora.id)){ STATE.deaths=STATE.deaths.filter(d=>d.animalId!==agora.id); toast('O óbito dele saiu da lista.','info'); }
}
window.deleteAnimal=function(id) {
  if(!exigirEscritorio()) return;
  const a=STATE.animals.find(x=>x.id===id);
  confirmDialog(`Excluir <strong>${escHtml(a?(a.name||('nº '+numAnimal(a))):id)}</strong>?${a&&a.status==='Ativo'?'<br><span style="font-size:12px;color:var(--muted)">Excluir apaga a ficha. Se ele foi vendido ou morreu, registre a venda ou o óbito: assim a história fica guardada.</span>':''}`,async()=>{
    STATE.animals=STATE.animals.filter(x=>x.id!==id);await saveState();toast('Removido.','warn');renderAnimals();});
};


// ══════════════════════════════════════════════════════════════════
// CAPTURA POR WEBCAM (câmera do notebook/PC via getUserMedia)
// prefix: 'f' para o form de animal. Preenche o campo de foto.
// ══════════════════════════════════════════════════════════════════
let _webcamStream=null;
// ── Câmera/Webcam: monta as restrições de vídeo conforme a câmera escolhida ──
function getWebcamConstraints(){
  const id = STATE.settings && STATE.settings.webcamId;
  const base = { width:{ideal:1280} };
  if(id){ return { ...base, deviceId:{ exact:id } }; }
  return { ...base, facingMode:'environment' };
}
window.getWebcamConstraints=getWebcamConstraints;

window.openWebcamCapture=function(prefix){
  if (CELULAR) return fotoDoCelular(true,d=>porFotoNoFormulario(prefix,d));
  const body=`
    <div class="alert-bar mb-14" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('camera',18)}</span>
      <div class="text-xs" style="color:var(--info)">Posicione o animal em frente à câmera do computador e toque em Capturar.</div>
    </div>
    <div style="position:relative;background:#000;border-radius:12px;overflow:hidden;margin-bottom:12px">
      <video id="wc-video" autoplay playsinline style="width:100%;display:block;max-height:360px"></video>
      <canvas id="wc-canvas" style="display:none"></canvas>
    </div>
    <div id="wc-error" class="text-sm" style="color:var(--danger);display:none;text-align:center;padding:10px"></div>
    <div class="flex gap-10">
      <button class="btn btn-primary" style="flex:1;padding:13px" id="wc-shot" onclick="captureWebcamShot(${jsAttr(prefix)})">${ic('camera',16)} Capturar Foto</button>
    </div>`;

  const {close}=openModal(`${ic('camera',18)} Foto pela Webcam`,body,null);
  window._wcClose=close;

  // Iniciar câmera
  setTimeout(async()=>{
    const video=$('wc-video'), err=$('wc-error');
    try{
      _webcamStream=await navigator.mediaDevices.getUserMedia({video:getWebcamConstraints(),audio:false});
      if(video) video.srcObject=_webcamStream;
    }catch(e){
      if(err){ err.style.display='block'; err.textContent='Não foi possível acessar a câmera. Verifique se há webcam conectada e se você permitiu o acesso.'; }
    }
  },80);

  // Parar câmera ao fechar o modal
  const overlay=document.querySelector('.modal-overlay');
  if(overlay){
    const obs=new MutationObserver(()=>{
      if(!document.body.contains(overlay)){ stopWebcam(); obs.disconnect(); }
    });
    obs.observe(document.body,{childList:true});
  }
};

function stopWebcam(){
  if(_webcamStream){ _webcamStream.getTracks().forEach(t=>t.stop()); _webcamStream=null; }
}

function porFotoNoFormulario(prefix,dataUrl){
  const pz=$(prefix+'-pz');
  if(pz) pz.innerHTML=`<img src="${fotoSegura(dataUrl)}" style="max-height:110px;border-radius:8px">`;
  window['_'+prefix+'_webcamPhoto']=dataUrl;   // guardada aqui até salvar
}

window.captureWebcamShot=function(prefix){
  const video=$('wc-video'), canvas=$('wc-canvas');
  if(!video||!canvas) return;
  const w=video.videoWidth||1280, h=video.videoHeight||720;
  // Redimensionar para máx 1280
  const max=1280, sc=Math.min(1,max/Math.max(w,h));
  canvas.width=w*sc; canvas.height=h*sc;
  canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
  const dataUrl=canvas.toDataURL('image/jpeg',0.85);

  porFotoNoFormulario(prefix,dataUrl);
  stopWebcam();
  if(window._wcClose) window._wcClose();
  toast('Foto capturada!','success');
};

window.showAnimalForm=function(id,opts) {
  if(!id && !guardNewAnimal()) return;
  if(id && !guardWrite()) return;
  opts=opts||{};
  const ex=id?STATE.animals.find(a=>a.id===id):null;
  // v6.2: ficha aberta logo depois do parto — o bezerro já está no rebanho
  const cria=!!(opts.cria&&ex);
  const maeCria=cria?STATE.animals.find(x=>x.id===ex.motherId):null;
  const a=ex||{id:'',name:'',sex:'F',breed:'Mestiço',birthDate:'',status:'Ativo',lot:STATE.pastures[0]?.name||'',weight:'',castrated:false,hadFirstBirth:false,raising:'pasto',motherId:'',fatherId:'',photo:null,notes:''};
  const rot=rotuloNum();
  const partosJa=ex?(STATE.reproEvents||[]).filter(r=>r.type==='Parto'&&r.animalId===ex.id).length:0;
  CRIAS=[];   // v5.9: crias lançadas neste formulário (começa sempre vazio)
  const body=`${cria?`
    <div class="alert-bar mb-14" style="background:var(--accent-dim);border:1px solid #4a9e6e44">
      <span class="alert-icon">${ic('baby',16)}</span>
      <div class="text-xs" style="color:var(--accent)"><b>${ex.sex==='F'?'Bezerra cadastrada':'Bezerro cadastrado'} no rebanho</b>, já ${ex.sex==='F'?'ligada':'ligado'} à mãe
        <b>${escHtml(maeCria?(maeCria.name||'nº '+numAnimal(maeCria)):'')}${maeCria&&maeCria.name?' nº '+escHtml(numAnimal(maeCria)):''}</b>.
        Agora é só pôr o <b>número do brinco</b> (o ${escHtml(numAnimal(ex))} é provisório) e o que mais quiser.
        Se fechar, fica com o nº ${escHtml(numAnimal(ex))} — dá para mudar depois em Bovinos.</div>
    </div>`:''}
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">${rot==='BRINCO'?'BRINCO':rot+' do brinco'} *</div>
        <input id="f-id" value="${escAttr(ex?numAnimal(a):'')}" placeholder="Ex: 99" autocomplete="off" oninput="checarNumeroForm()" data-ex-id="${ex?escAttr(ex.id):''}">
        <div id="f-id-msg" class="text-xs mt-4" style="min-height:16px"></div></div>
      <div class="form-group"><div class="label">Nome / Apelido</div><input id="f-name" value="${escAttr(a.name||'')}" placeholder="Ex: BORBOLETA"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Sexo *</div><select id="f-sex" onchange="toggleSexFields();checarNumeroForm()"><option value="F" ${a.sex==='F'?'selected':''}>${ic('female',16)} Fêmea</option><option value="M" ${a.sex==='M'?'selected':''}>${ic('male',16)} Macho</option></select></div>
      <div class="form-group"><div class="label">Raça</div>
        <select id="f-breed">${(a.breed&&!BOVINE_BREEDS.includes(a.breed)?[a.breed,...BOVINE_BREEDS]:BOVINE_BREEDS).map(r=>`<option value="${escAttr(r)}" ${a.breed===r?'selected':''}>${escHtml(r)}</option>`).join('')}</select>
      </div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Data de Nascimento</div><input type="date" id="f-birth" value="${escHtml(a.birthDate||'')}"></div>
      <div class="form-group"><div class="label">${cria?'Peso ao nascer (kg)':'Peso atual (kg)'}</div><input type="number" id="f-weight" value="${escHtml(a.weight||'')}" placeholder="${cria?'Ex: 32':'Ex: 420'}"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Status</div><select id="f-status">${['Ativo','Vendido','Morto','Sumido'].map(s=>`<option ${a.status===s?'selected':''}>${s}</option>`).join('')}</select></div>
      <div class="form-group"><div class="label">Pasto</div><select id="f-lot">${opcoesDePasto(a.lot)}</select></div>
    </div>
    ${(STATE.groups||[]).some(g=>!g.closed)?`<div class="form-group mb-12"><div class="label">Lote</div><select id="f-group"><option value="">Sem lote</option>${(STATE.groups||[]).filter(g=>!g.closed||g.id===a.groupId).map(g=>`<option value="${escAttr(g.id)}" ${g.id===a.groupId?'selected':''}>${escHtml(g.name)}</option>`).join('')}</select></div>`:''}
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Mãe (${rot})</div><input id="f-mother" value="${escAttr(numDaReferencia(a.motherId))}" placeholder="Ex: 21" list="mother-opts" autocomplete="off"><datalist id="mother-opts">${ordenarPorNumero(STATE.animals.filter(x=>x.sex==='F'&&(!ex||x.id!==ex.id))).map(x=>`<option value="${escAttr(numAnimal(x))}">${escHtml(x.name||'')}</option>`).join('')}</datalist></div>
      <div class="form-group"><div class="label">Pai (${rot})</div><input id="f-father" value="${escAttr(numDaReferencia(a.fatherId))}" placeholder="Ex: 76s" list="father-opts" autocomplete="off"><datalist id="father-opts">${ordenarPorNumero(STATE.animals.filter(x=>x.sex==='M'&&(!ex||x.id!==ex.id))).map(x=>`<option value="${escAttr(numAnimal(x))}">${escHtml(x.name||'')}</option>`).join('')}</datalist></div>
    </div>
    <div class="form-group mb-12">
      <div class="label">${ic('tag',16)} Brinco oficial ou eletrônico (15 números)</div>
      <input id="f-eid" value="${escAttr(Lida.brincoBonito(a.eid))}" placeholder="076 0000 0000 0000" inputmode="numeric" maxlength="22" style="font-variant-numeric:tabular-nums">
      <div class="text-xs text-muted mt-4">Se ainda não tem, deixe em branco. O oficial começa em 076.${LICENSE_INFO.plan==='P'?' O leitor usa este número para achar o animal sozinho.':''}</div>
    </div>
    <div class="form-group mb-12">
      <div class="label">Tipo de criação</div>
      <select id="f-raising">
        <option value="pasto" ${(a.raising||'pasto')==='pasto'?'selected':''}>${ic('grass',16)} Pasto (orgânico, sem hormônio)</option>
        <option value="confinamento" ${a.raising==='confinamento'?'selected':''}>${ic('building',16)} Confinamento (terminação)</option>
      </select>
      <div class="text-xs text-muted mt-4">Define o peso esperado e quando o animal fica pronto para venda.</div>
    </div>
    <div class="flex gap-16 mb-12">
      <label class="checkbox-row"><input type="checkbox" id="f-cast" ${a.castrated?'checked':''} onchange="toggleCastraField()"> Castrado</label>
      <label class="checkbox-row" id="f-b1-wrap" ${cria?'data-cria="1"':''} style="${a.sex==='M'||cria?'display:none':''}"><input type="checkbox" id="f-b1" ${a.hadFirstBirth?'checked':''}> Já teve 1º parto</label>
      <label class="checkbox-row" id="f-rep-wrap" style="${a.sex==='M'?'':'display:none'}" title="Touro é só quem você usa para reproduzir. Os outros machos adultos são boi (engorda).">
        <input type="checkbox" id="f-rep" ${a.reprodutor&&!a.castrated?'checked':''} ${a.castrated?'disabled':''}> Reprodutor (touro)</label>
    </div>
    <div id="f-rep-dica" class="text-xs text-muted mb-12" style="margin-top:-6px;${a.sex==='M'?'':'display:none'}">Só é <b>touro</b> o macho que você marcar como reprodutor. Os outros machos adultos ficam como <b>boi</b> (engorda).</div>
    <div id="f-crias-wrap" ${cria?'data-cria="1"':''} style="${a.sex==='M'||cria?'display:none':''}">
      <div class="card card-sm mb-12" style="background:var(--bg);border:1px solid ${corSexo('F')}44">
        <div class="section-title mb-4" style="font-size:14px">${ic('baby',16)} Crias desta fêmea</div>
        <div class="text-xs text-muted mb-10">Quantas crias ela já teve? Para cada uma, informe o sexo e a data de nascimento.
          ${partosJa?`<br><strong style="color:var(--warn)">Ela já tem ${qtos(partosJa,'parto registrado','partos registrados')}.</strong> Lance aqui só as crias que ainda não estão no sistema.`:''}</div>
        <div class="flex items-center gap-6 mb-8" style="flex-wrap:wrap">
          <button type="button" class="btn btn-secondary btn-sm" onclick="criasAlterar(-1)" title="Menos uma" style="min-width:34px">−</button>
          <span id="f-crias-n" style="min-width:30px;text-align:center;font-weight:700;font-size:17px">0</span>
          <button type="button" class="btn btn-secondary btn-sm" onclick="criasAlterar(1)" title="Mais uma" style="min-width:34px">+</button>
          <span class="text-xs text-muted" style="margin:0 4px">ou</span>
          ${[0,1,2,3,4,5].map(n=>`<button type="button" class="pill" onclick="criasDefinir(${n})">${n===0?'Nenhuma':n}</button>`).join('')}
        </div>
        <div id="f-crias-lista"></div>
      </div>
    </div>
    <div class="form-group mb-12">
      <div class="label">Foto</div>
      <div class="photo-zone" onclick="document.getElementById('f-photo-input').click()" id="f-pz" style="height:120px;display:flex;align-items:center;justify-content:center">
        ${a.photo?`<img src="${fotoSegura(a.photo)}" style="max-height:110px;border-radius:8px">`:`<div style="text-align:center">${ic('camera',32,'#8899aa')}<div class="text-xs text-muted mt-4">Toque para escolher arquivo</div></div>`}
      </div>
      <input type="file" id="f-photo-input" accept="image/*" style="display:none">
      <div class="flex gap-8 mt-8">
        <button type="button" class="btn btn-secondary btn-sm" style="flex:1" onclick="openWebcamCapture('f')">${ic('camera',14)} ${CELULAR?'Tirar a foto':'Usar webcam do PC'}</button>
        ${CELULAR?`<button type="button" class="btn btn-secondary btn-sm" style="flex:1" onclick="document.getElementById('f-photo-input').click()">${ic('folder',14)} Da galeria</button>`:`<button type="button" class="btn btn-secondary btn-sm" style="flex:1" onclick="navigate('integrations')">${ic('phone',14)} Foto pelo celular</button>`}
      </div>
    </div>
    ${cria?'':Lida.camposDoJeito(a)}
    <div class="form-group"><div class="label">Observações</div><textarea id="f-notes" rows="2">${escHtml(a.notes||'')}</textarea></div>`;

  const titulo=cria?`${ic('baby',18)} ${ex.sex==='F'?'Bezerra':'Bezerro'} da ${escHtml(maeCria?(maeCria.name||'vaca nº '+numAnimal(maeCria)):'vaca')}`
    :ex?`${ic('edit',18)} Editar: ${escHtml(a.name||('nº '+numAnimal(a)))}`:`${ic('plus',15)} Novo Bovino`;
  const {close}=openModal(titulo,body,async close=>{
    const newNum=limparNumero($('f-id').value);
    const sex=$('f-sex').value;
    const rotErro=rot==='BRINCO'?'o brinco':'o '+rot;
    if(!newNum){toast(`Informe ${rotErro} do animal!`,'error');$('f-id').focus();return;}
    // v5.9: número único DENTRO do mesmo sexo (boi 1 e vaca 1 podem; dois bois 1, não)
    const dup=animalComNumero(newNum,sex,ex?ex.id:null);
    if(dup){
      toast(`Já existe ${sex==='M'?'um macho':'uma fêmea'} com o nº ${numAnimal(dup)}${dup.name?' ('+dup.name+')':''}.`,'error');
      $('f-id').focus();return;
    }
    // Cadastro antigo com brinco fora do padrão não trava a correção de outra coisa: só confere quando mudou.
    const eid=soDigitos($('f-eid')?.value), erroEid=eid!==soDigitos(a.eid)?Lida.erroNoBrinco(eid,ex?ex.id:null):'';
    if(erroEid){toast(erroEid,'error');marcarCampo($('f-eid'),erroEid);$('f-eid').focus();return;}
    // Mãe e pai: o que foi digitado vira o animal certo (mãe = fêmea, pai = macho).
    const maeTxt=$('f-mother').value.trim(), paiTxt=$('f-father').value.trim();
    const mae=resolverAnimalDigitado(maeTxt,'F'), pai=resolverAnimalDigitado(paiTxt,'M');
    if(ex&&((mae&&mae.id===ex.id)||(pai&&pai.id===ex.id))){toast('Um animal não pode ser mãe ou pai dele mesmo.','error');return;}
    const nasc=$('f-birth').value, novo=[mae,pai].find(p=>p&&p.birthDate&&nasc&&diasEntre(p.birthDate,nasc)<365);
    // só trava se a pessoa mexeu nas datas ou nos pais: cadastro antigo com esse erro não impede corrigir outra coisa
    if(novo&&(!ex||nasc!==(ex.birthDate||'')||novo.id!==(novo===mae?ex.motherId:ex.fatherId))){toast(`${novo.sex==='F'?'A mãe':'O pai'} nº ${numAnimal(novo)} nasceu em ${fmtDate(novo.birthDate)}: não tinha idade para ter essa cria. Confira as datas.`,'error');$('f-birth').focus();return;}
    // Crias (só fêmea) — valida tudo antes de gravar qualquer coisa
    const temCrias=sex==='F'&&CRIAS.length>0;
    if(temCrias){
      const erroCria=criasValidar($('f-birth').value);
      if(erroCria){toast(erroCria,'error');return;}
    }
    // O peso digitado aqui é o de hoje: entra no histórico de pesagens, como já acontecia no Modo Campo.
    const pesoNovo=parseFloat($('f-weight').value)||0, pesou=!cria&&pesoNovo>0&&$('f-status').value==='Ativo'&&(!ex||pesoNovo!==ex.weight);
    if(pesou&&ex){ const d=duvidaNoPeso(ex.id,pesoNovo,hojeISO()); if(d&&!await perguntar(d)) return; }
    let photo=a.photo;
    const pi=$('f-photo-input');
    if(pi.files[0]) photo=(await lerFotoReduzida(pi.files[0]))||photo;   // 6.3: foto do arquivo no tamanho das outras
    if(window._f_webcamPhoto){ photo=window._f_webcamPhoto; window._f_webcamPhoto=null; }
    const newStatus=$('f-status').value;
    // A chave interna nunca muda na edição — é ela que liga vacinas, pesagens,
    // partos e óbitos ao animal. O que muda é só o número exibido (num).
    const id=ex?ex.id:gerarIdInterno(newNum,sex);
    // "...ex" preserva campos que este formulário não mostra (ex.: dados da venda
    // — valor, comprador e data). Antes, editar um animal vendido apagava isso.
    const updated={...(ex||{}),id,num:newNum,name:$('f-name').value.trim(),sex,breed:$('f-breed').value,
      birthDate:$('f-birth').value,status:newStatus,lot:$('f-lot').value,
      weight:parseFloat($('f-weight').value)||0,castrated:$('f-cast').checked,
      reprodutor:sex==='M'&&!$('f-cast').checked&&!!$('f-rep')?.checked,
      hadFirstBirth:sex==='F'?($('f-b1').checked||temCrias):false,raising:$('f-raising')?$('f-raising').value:'pasto',
      motherId:mae?mae.id:(maeTxt||null),
      fatherId:pai?pai.id:(paiTxt||null),eid:eid||(soDigitos(a.eid)?'':a.eid||''),photo,notes:$('f-notes').value.trim()};
    if($('f-group')){ if($('f-group').value) updated.groupId=$('f-group').value; else delete updated.groupId; }
    if($('f-temper')){ if($('f-temper').value) updated.temper=$('f-temper').value; else delete updated.temper; }

    // ── Detectar mudança para "Morto" e criar registro de óbito automático ──
    const wasAlive = !ex || ex.status !== 'Morto';
    const nowDead  = newStatus === 'Morto';
    // Liga o óbito pela chave interna. O "brinco" só vale para óbitos antigos
    // sem chave — assim a vaca 1 nunca é confundida com o boi 1.
    const alreadyHasDeath = STATE.deaths.some(d=>d.animalId===id||(!d.animalId&&d.brinco===id));

    // v6.2: trocou o número → o texto do parto que cita este bezerro acompanha
    // (antes ficava "Bezerro nº 149" com o link já mostrando #500)
    if(ex&&normNum(numAnimal(ex))!==normNum(newNum)){
      (STATE.reproEvents||[]).forEach(r=>{
        const ids=r.calfIds&&r.calfIds.length?r.calfIds:(r.calfId?[r.calfId]:[]);
        // só o número inteiro: trocar o "14" não pode mexer no "149"
        const velho=String(numAnimal(ex)).replace(/[.*+?^${}()|[\]\\\/-]/g,'\\$&');
        if(ids.includes(ex.id)&&r.result) r.result=r.result.replace(new RegExp('nº '+velho+'(?![\\p{L}\\p{N}])','gu'),'nº '+newNum);
      });
    }
    if(ex){
      const idx=STATE.animals.findIndex(x=>x.id===ex.id);STATE.animals[idx]=updated;
      renomearNosRegistros(id,updated.name||newNum,newNum); voltarStatus(ex,updated);
      if(newStatus==='Vendido'&&ex.status!=='Vendido') toast('Marcado como vendido, sem valor. Para lançar a venda no Financeiro, use o botão Vender.','info');
    }
    else STATE.animals.push(updated);

    // Crias: entram depois da mãe (o id interno de cada uma é gerado já
    // considerando a mãe e as crias anteriores).
    const rc=temCrias?criasSalvar(updated):{partos:0,cadastradas:0};
    CRIAS=[];
    if(maeTxt&&!mae) toast(`Não há fêmea nº ${maeTxt} cadastrada — a mãe ficou só anotada.`,'info');

    if(wasAlive && nowDead && !alreadyHasDeath){
      // Pergunta a causa antes de fechar
      await saveState();
      close();
      promptDeathCause(updated,'Bovino');
      return;
    }

    if(pesou) gravarPeso(id,pesoNovo,hojeISO(),{note:'Peso do cadastro'});
    // v6.2: peso ao nascer entra no histórico de pesagens (base do ganho até o desmame)
    if(cria&&updated.weight>0&&updated.birthDate){
      if(!STATE.weightRecords) STATE.weightRecords=[];
      const pn=STATE.weightRecords.find(w=>w.animalId===id&&w.note==='Peso ao nascer');
      if(pn){ pn.weight=updated.weight; pn.date=updated.birthDate; }
      else if(!STATE.weightRecords.some(w=>w.animalId===id)) STATE.weightRecords.push({id:uid(),animalId:id,weight:updated.weight,date:updated.birthDate,note:'Peso ao nascer'});
    }

    await saveState();
    let msg=ex?'Atualizado!':'Cadastrado!';
    if(cria) msg=`${updated.sex==='F'?'Bezerra':'Bezerro'} nº ${newNum} ${updated.sex==='F'?'salva':'salvo'}!`;
    if(rc.partos) msg+=` ${qtos(rc.partos,'parto lançado','partos lançados')}${rc.cadastradas?`, ${qtos(rc.cadastradas,'cria','crias')} no rebanho`:''}.`;
    // v6.2: atualiza a página em que a pessoa está (a ficha também abre pela Reprodução)
    toast(msg);close();
    if(currentPage==='animals') renderAnimals(); else renderPage();
    if(opts.depois) setTimeout(opts.depois,150);
  });
  if(cria) setTimeout(()=>{ const n=$('f-id'); if(n){ n.focus(); n.select(); } },60);
  checarNumeroForm();
  criasRender();
  $('f-photo-input').addEventListener('change',function(){
    if(!this.files[0]) return;
    const r=new FileReader();r.onload=e=>{$('f-pz').innerHTML=`<img src="${escHtml(e.target.result)}" style="max-height:110px;border-radius:8px">`;};r.readAsDataURL(this.files[0]);
  });
};

// ══════════════════════════════════════════════════════════════════════════════
// ── v6.0: IMPORTAR REBANHO DE PLANILHA (.xlsx / .csv) ─────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Lê .xlsx sem biblioteca externa (o .xlsx é um ZIP com XML; o Chromium do
// Electron descompacta nativamente) e .csv do Excel brasileiro (separador ";"
// e acentos em Windows-1252). Faz backup antes e permite desfazer.
const IMP_MAX_LINHAS = 5000, IMP_MAX_BYTES = 15e6;
const IMP_CAMPOS = [
  { k:'num',    rot:'Número / brinco', obrig:true, sin:['numero','n','no','num','brinco','id','identificacao','codigo','cod','numero do brinco','brinco id','tag','nro'] },
  { k:'sexo',   rot:'Sexo', obrig:true, sin:['sexo','sex','genero','m f','macho femea','sexo m f'] },
  { k:'nome',   rot:'Nome / apelido', sin:['nome','apelido','nome apelido','nome do animal','animal'] },
  { k:'nasc',   rot:'Nascimento', sin:['nascimento','data de nascimento','data nascimento','data nasc','dt nasc','dt nascimento','nasc','nascido em','data'] },
  { k:'raca',   rot:'Raça', sin:['raca','grau de sangue','sangue','raca grau de sangue','breed'] },
  { k:'peso',   rot:'Peso (kg)', sin:['peso','peso atual','peso kg','kg','peso vivo','pv'] },
  { k:'pasto',  rot:'Pasto / lote', sin:['pasto','lote','piquete','pasto lote','local','invernada','manga','retiro'] },
  { k:'mae',    rot:'Mãe (número)', sin:['mae','brinco da mae','numero da mae','n mae','no mae','mae brinco','mae numero','matriz'] },
  { k:'pai',    rot:'Pai (número)', sin:['pai','touro','brinco do pai','numero do pai','n pai','reprodutor','pai brinco','pai numero'] },
  { k:'eid',    rot:'Brinco oficial', sin:['brinco oficial','brinco eletronico','eid','rfid','sisbov','numero oficial','pnib','brinco eletronico eid'] },
  { k:'temper', rot:'Temperamento', sin:['temperamento','comportamento','indole','docilidade','jeito'] },
  { k:'status', rot:'Situação', sin:['situacao','status','estado'] },
  { k:'cat',    rot:'Categoria (touro?)', sin:['categoria','finalidade','categoria do animal','tipo de animal','aptidao'] },
  { k:'obs',    rot:'Observações', sin:['obs','observacao','observacoes','anotacao','anotacoes','notas','nota','comentario','comentarios'] },
];
// Títulos genéricos: só valem se a coluna se chamar exatamente assim
// ("Data" sim; "Data da compra" não vira nascimento).
const IMP_SO_EXATO = ['data', 'animal', 'local', 'nota', 'estado', 'codigo', 'touro', 'matriz'];
function normCab(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function impTexto(v, max) { return String(v == null ? '' : v).replace(/[<>"]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 80); }
function impSexo(v) {
  const w = normCab(v).split(' ')[0];
  if (['f','fem','femea','vaca','novilha','bezerra','matriz','femeas'].includes(w)) return 'F';
  if (['m','mac','macho','boi','touro','garrote','bezerro','novilho','tourinho','reprodutor','machos'].includes(w)) return 'M';
  return null;
}
// v6.1: "Touro" ou "Reprodutor" (no sexo ou na categoria) = macho reprodutor.
// "Boi", "Macho", "Garrote"... entram como boi (engorda).
function impTouro(v) { const w = normCab(v).split(' ')[0]; return w === 'touro' || w === 'reprodutor'; }
// Datas: série do Excel (ex. 45292), dd/mm/aaaa, dd/mm/aa, aaaa-mm-dd, mm/aaaa.
function impData(v) {
  if (v == null || String(v).trim() === '') return null;
  const t = String(v).trim();
  const montar = (y, mo, d) => { if (mo < 1 || mo > 12 || d < 1 || d > 31) return null; const x = new Date(y, mo - 1, d); return x.getMonth() === mo - 1 ? isoLocal(x) : null; };
  if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(t)) {
    const n = Number(t); if (n > 20000 && n < 80000) { const d = new Date(1899, 11, 30); d.setDate(d.getDate() + Math.floor(n)); return isoLocal(d); }
  }
  let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t))) return montar(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/.exec(t))) { let y = +m[3]; if (y < 100) y += y > 50 ? 1900 : 2000; return montar(y, +m[2], +m[1]); }
  if ((m = /^(\d{1,2})[\/.\-](\d{4})$/.exec(t))) return montar(+m[2], +m[1], 1);
  return null;
}
function impPeso(v) {
  if (v == null || String(v).trim() === '') return null;
  if (typeof v === 'number') return v;
  let t = String(v).toLowerCase().replace(/kg/g, '').replace(/\s/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t); return isNaN(n) ? NaN : n;
}
function impRaca(v) {
  const t = impTexto(v, 40); if (!t) return null;
  const n = normCab(t);
  return BOVINE_BREEDS.find(b => normCab(b) === n) || t;
}
function impStatus(v) {
  const w = normCab(v);
  if (!w || ['ativo','a','vivo','sim','em estoque'].includes(w)) return 'Ativo';
  if (/^vend/.test(w)) return 'Vendido';
  if (/^(mort|obito|falec)/.test(w)) return 'Morto';
  if (/^(sum|furt|roub|desap)/.test(w)) return 'Sumido';
  return 'Ativo';
}

// ── leitura dos arquivos ──
function impDecodificar(buf) {
  const u8 = new Uint8Array(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); }
  catch (e) { return new TextDecoder('windows-1252').decode(u8); }   // CSV salvo pelo Excel em português
}
function impLerCsv(texto) {
  texto = texto.replace(/^﻿/, '');
  const prim = texto.split(/\r?\n/).find(l => l.trim()) || '';
  const conta = ch => { let n = 0, q = false; for (const c of prim) { if (c === '"') q = !q; else if (c === ch && !q) n++; } return n; };
  const sep = [';', ',', '\t'].sort((a, b) => conta(b) - conta(a))[0];
  const linhas = []; let campo = '', linha = [], q = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (q) { if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else q = false; } else campo += c; }
    else if (c === '"') q = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; linha.push(campo); linhas.push(linha); linha = []; campo = ''; if (linhas.length > IMP_MAX_LINHAS + 1) break; }
    else campo += c;
  }
  if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter(l => l.some(x => String(x).trim()));
}
async function impInflar(dados, limite) {
  const fonte = new ReadableStream({ start(c) { c.enqueue(dados); c.close(); } });
  const rd = fonte.pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const partes = []; let tot = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    tot += value.length; if (tot > limite) { try { rd.cancel(); } catch (e) {} throw new Error('a planilha é grande demais'); }
    partes.push(value);
  }
  const out = new Uint8Array(tot); let o = 0; for (const p of partes) { out.set(p, o); o += p.length; } return out;
}
async function impLerXlsx(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let fim = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  if (fim < 0) throw new Error('o arquivo .xlsx está danificado');
  const total = dv.getUint16(fim + 10, true), cd = dv.getUint32(fim + 16, true);
  if (cd === 0xFFFFFFFF || cd >= u8.length) throw new Error('formato de planilha não suportado');
  const ent = {}; let p = cd;
  for (let k = 0; k < total; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('o arquivo .xlsx está danificado');
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    ent[new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl))] = { flags: dv.getUint16(p + 8, true), metodo: dv.getUint16(p + 10, true),
      csize: dv.getUint32(p + 20, true), usize: dv.getUint32(p + 24, true), loc: dv.getUint32(p + 42, true) };
    p += 46 + nl + xl + cl;
  }
  const ler = async (nome) => {
    const e = ent[nome] || ent[Object.keys(ent).find(k => k.toLowerCase() === nome.toLowerCase())];
    if (!e) return null;
    if (e.flags & 1) throw new Error('a planilha está protegida por senha — salve uma cópia sem senha');
    if (dv.getUint32(e.loc, true) !== 0x04034b50) throw new Error('o arquivo .xlsx está danificado');
    const ini = e.loc + 30 + dv.getUint16(e.loc + 26, true) + dv.getUint16(e.loc + 28, true);
    const dados = u8.subarray(ini, ini + e.csize);
    const bytes = e.metodo === 0 ? dados : e.metodo === 8 ? await impInflar(dados, 40e6) : null;
    if (!bytes) throw new Error('compressão da planilha não suportada');
    return new DOMParser().parseFromString(new TextDecoder('utf-8').decode(bytes), 'application/xml');
  };
  const todos = (doc, tag) => doc ? [...doc.getElementsByTagNameNS('*', tag)] : [];
  // primeira aba (pela ordem do livro)
  let caminho = 'xl/worksheets/sheet1.xml';
  try {
    const wb = await ler('xl/workbook.xml'), rels = await ler('xl/_rels/workbook.xml.rels');
    const aba = todos(wb, 'sheet')[0];
    const rid = aba && (aba.getAttribute('r:id') || [...aba.attributes].find(a => /(^|:)id$/.test(a.name) && a.name !== 'sheetId')?.value);
    const rel = todos(rels, 'Relationship').find(r => r.getAttribute('Id') === rid);
    if (rel) { const t = rel.getAttribute('Target'); caminho = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); }
  } catch (e) { if (/senha|danificado|grande/.test(e.message)) throw e; }
  const ss = todos(await ler('xl/sharedStrings.xml'), 'si').map(si => todos(si, 't').filter(t => !t.closest || !t.closest('rPh')).map(t => t.textContent).join(''));
  const sh = await ler(caminho);
  if (!sh) throw new Error('não achei a primeira aba da planilha');
  const col = ref => { let n = 0; for (const ch of String(ref).replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  const linhas = [];
  for (const row of todos(sh, 'row')) {
    if (linhas.length > IMP_MAX_LINHAS + 1) break;
    const l = [];
    for (const c of todos(row, 'c')) {
      const i = col(c.getAttribute('r') || ''), t = c.getAttribute('t');
      if (i < 0 || i > 60) continue;
      const v = todos(c, 'v')[0];
      let val = '';
      if (t === 's') val = ss[+(v && v.textContent)] ?? '';
      else if (t === 'inlineStr') val = todos(c, 't').map(x => x.textContent).join('');
      else if (t === 'b') val = v && v.textContent === '1' ? 'VERDADEIRO' : 'FALSO';
      else if (v) { const n = Number(v.textContent); val = (t === 'str' || t === 'e' || isNaN(n)) ? v.textContent : Number(n.toPrecision(12)); }
      l[i] = val;
    }
    for (let i = 0; i < l.length; i++) if (l[i] === undefined) l[i] = '';
    if (l.some(x => String(x).trim())) linhas.push(l);
  }
  return linhas;
}
// Lê qualquer arquivo suportado e devolve as linhas (a primeira é o cabeçalho).
async function impLerArquivo(nome, buf) {
  if (buf.byteLength > IMP_MAX_BYTES) throw new Error('arquivo maior que 15 MB');
  const u8 = new Uint8Array(buf);
  if (u8[0] === 0xD0 && u8[1] === 0xCF && u8[2] === 0x11 && u8[3] === 0xE0)
    throw new Error('planilha no formato antigo (.xls). No Excel: Arquivo → Salvar como → "Pasta de Trabalho do Excel (.xlsx)" ou "CSV"');
  if (u8[0] === 0x50 && u8[1] === 0x4B) return impLerXlsx(buf);
  if (/\.(xlsx|xlsm)$/i.test(nome)) throw new Error('o arquivo .xlsx está danificado');
  return impLerCsv(impDecodificar(buf));
}

// ── mapeamento automático das colunas pelo título ──
function impMapear(cab) {
  const nc = cab.map(normCab), pares = [];
  IMP_CAMPOS.forEach(f => nc.forEach((h, i) => {
    if (!h) return;
    f.sin.forEach(s => {
      if (h === s) pares.push({ k: f.k, i, sc: 100 + s.length });
      else if (s.length >= 4 && !IMP_SO_EXATO.includes(s) && (' ' + h + ' ').includes(' ' + s + ' ')) pares.push({ k: f.k, i, sc: 50 + s.length });
    });
  }));
  pares.sort((a, b) => b.sc - a.sc);
  const mapa = {}, usadas = new Set();
  pares.forEach(p => { if (mapa[p.k] == null && !usadas.has(p.i)) { mapa[p.k] = p.i; usadas.add(p.i); } });
  return mapa;
}
// ── interpreta e valida as linhas com o mapeamento escolhido ──
function impAnalisar(linhas, mapa, temCab) {
  const corpo = temCab ? linhas.slice(1) : linhas, ini = temCab ? 2 : 1;
  const pega = (l, k) => mapa[k] == null ? '' : l[mapa[k]];
  const vistos = {}, res = [];
  const hoje = hojeISO();
  corpo.slice(0, IMP_MAX_LINHAS).forEach((l, j) => {
    const r = { linha: ini + j, avisos: [], erro: null };
    r.num = limparNumero(pega(l, 'num'));
    r.sexo = impSexo(pega(l, 'sexo'));
    r.touro = r.sexo === 'M' && (impTouro(pega(l, 'sexo')) || impTouro(pega(l, 'cat')));
    r.nome = impTexto(pega(l, 'nome'), 60);
    const dn = pega(l, 'nasc'); r.nasc = impData(dn);
    if (String(dn).trim() && !r.nasc) r.avisos.push(`data de nascimento "${impTexto(dn, 20)}" não entendida (ficou sem data)`);
    if (r.nasc && (r.nasc > hoje || r.nasc < '1990-01-01')) { r.avisos.push(`data de nascimento ${fmtDate(r.nasc)} fora do normal (ficou sem data)`); r.nasc = null; }
    const pw = pega(l, 'peso'); r.peso = impPeso(pw);
    if (r.peso != null && !(r.peso > 0 && r.peso < 2000)) { r.avisos.push(`peso "${impTexto(pw, 15)}" inválido (ficou sem peso)`); r.peso = null; }
    r.raca = impRaca(pega(l, 'raca')) || 'Mestiço';
    r.pasto = impTexto(pega(l, 'pasto'), 40);
    r.mae = limparNumero(pega(l, 'mae')); r.pai = limparNumero(pega(l, 'pai'));
    r.eid = soDigitos(pega(l, 'eid')); const eb = r.eid && (Lida.erroNoBrinco(r.eid, null) || (res.some(x => x.eid === r.eid) ? 'O brinco oficial está repetido na planilha.' : ''));
    if (eb) { r.avisos.push(`${eb} (ficou sem brinco oficial)`); r.eid = ''; }
    r.temper = Lida.lerTemper(pega(l, 'temper'));
    r.status = impStatus(pega(l, 'status'));
    r.obs = impTexto(pega(l, 'obs'), 500);
    if (!r.num) r.erro = `sem ${rotuloNum() === 'BRINCO' ? 'brinco' : 'número'}`;
    else if (!r.sexo) r.erro = `sexo "${impTexto(pega(l, 'sexo'), 12)}" não entendido (use M ou F, Macho ou Fêmea)`;
    else {
      const ch = normNum(r.num) + '|' + r.sexo;
      if (vistos[ch]) r.erro = `${r.sexo === 'M' ? 'macho' : 'fêmea'} nº ${r.num} repetido na linha ${vistos[ch]}`;
      else { vistos[ch] = r.linha; const ex = animalComNumero(r.num, r.sexo, null); if (ex) r.existe = ex; }
    }
    res.push(r);
  });
  return res;
}

let IMP = null;   // estado da tela de importação
window.showImportForm = function () {
  if (!exigirEscritorio()) return;
  if (!guardWrite()) return;
  IMP = { passo: 'arquivo', linhas: null, nome: '', mapa: {}, temCab: true, partos: true, resultado: null };
  const { overlay } = openModal(`${ic('upload', 18)} Importar rebanho de planilha`, `<div id="imp-corpo"></div>`, null);
  overlay.id = 'imp-overlay';
  impRender();
};
function impRender() {
  const box = $('imp-corpo'); if (!box || !IMP) return;
  if (IMP.passo === 'arquivo') {
    box.innerHTML = `
      <div class="text-sm mb-12">Traga os animais de uma planilha do <b>Excel (.xlsx)</b> ou de um arquivo <b>CSV</b>.
        Cada linha é um animal. Colunas que o sistema entende: <b>Número</b> e <b>Sexo</b> (obrigatórias), Nome, Nascimento,
        Raça, Peso, Pasto, Mãe, Pai, Situação e Observações — os títulos não precisam ser exatos, você confere no próximo passo.
        Para os <b>reprodutores</b>, escreva <b>Touro</b> no sexo (ou numa coluna Categoria); os outros machos entram como boi.</div>
      <div class="flex gap-10 mb-14" style="flex-wrap:wrap">
        <button class="btn btn-primary" onclick="document.getElementById('imp-arq').click()">${ic('upload', 15)} Escolher planilha</button>
        <button class="btn btn-secondary" onclick="impBaixarModelo()">${ic('download', 15)} Baixar planilha modelo</button>
        <input type="file" id="imp-arq" accept=".xlsx,.xlsm,.csv,.txt" style="display:none" onchange="impArquivoEscolhido(this)">
      </div>
      <div class="alert-bar" style="background:var(--info-dim);border:1px solid #3d8fe044"><span class="alert-icon">${ic('shield', 16)}</span>
        <div class="text-xs" style="color:var(--info)">Antes de importar, o sistema faz um <b>backup automático</b>. E no fim aparece o botão
        <b>Desfazer importação</b>, caso algo não fique como você queria.</div></div>
      <div id="imp-erro" class="mt-12"></div>`;
    return;
  }
  if (IMP.passo === 'mapa') { impRenderMapa(box); return; }
  if (IMP.passo === 'resultado') { impRenderResultado(box); return; }
}
window.impArquivoEscolhido = async function (inp) {
  const f = inp && inp.files && inp.files[0]; if (!f) return;
  try {
    const linhas = await impLerArquivo(f.name, await f.arrayBuffer());
    impCarregado(f.name, linhas);
  } catch (e) {
    const el = $('imp-erro');
    if (el) el.innerHTML = `<div class="alert-bar" style="background:var(--danger-dim);border:1px solid #e0525244"><span class="alert-icon">${ic('x', 16)}</span>
      <div class="text-sm" style="color:var(--danger)">Não consegui ler <b>${escHtml(f.name)}</b>: ${escHtml(e.message || String(e))}</div></div>`;
  } finally { inp.value = ''; }
};
function impCarregado(nome, linhas) {
  if (!linhas.length) { toast('A planilha está vazia.', 'warn'); return; }
  IMP.nome = nome; IMP.linhas = linhas;
  IMP.mapa = impMapear(linhas[0].map(String));
  IMP.temCab = IMP.mapa.num != null || IMP.mapa.sexo != null;   // a 1ª linha parece título?
  if (!IMP.temCab) IMP.mapa = {};
  IMP.passo = 'mapa'; impRender();
}
window.impMudarMapa = function (k, v) { IMP.mapa[k] = v === '' ? null : +v; impRender(); };
window.impMudarCab = function (on) { IMP.temCab = !!on; impRender(); };
window.impMudarPartos = function (on) { IMP.partos = !!on; };
function impColunas() {
  const cab = IMP.linhas[0] || [];
  const n = Math.max(...IMP.linhas.slice(0, 50).map(l => l.length));
  return Array.from({ length: n }, (_, i) => {
    const letra = i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + i % 26);
    return { i, rot: IMP.temCab && String(cab[i] || '').trim() ? `${letra} — ${impTexto(cab[i], 30)}` : `Coluna ${letra}` };
  });
}
function impPlano(analise) {
  const restante = Math.max(0, (LICENSE_INFO.limit || 999999) - animalCount());
  const validos = analise.filter(r => !r.erro && !r.existe);
  let ativos = 0; const entra = [], fora = [];
  validos.forEach(r => { if (r.status === 'Ativo') { if (ativos < restante) { ativos++; entra.push(r); } else fora.push(r); } else entra.push(r); });
  return { restante, entra, fora };
}
function impRenderMapa(box) {
  const cols = impColunas(), an = impAnalisar(IMP.linhas, IMP.mapa, IMP.temCab);
  const { entra, fora, restante } = impPlano(an);
  const erros = an.filter(r => r.erro), existem = an.filter(r => !r.erro && r.existe), avisos = entra.filter(r => r.avisos.length);
  const faltaObrig = IMP_CAMPOS.filter(f => f.obrig && IMP.mapa[f.k] == null);
  const nPartos = IMP.partos ? impPartosPrevistos(entra).length : 0;
  box.innerHTML = `
    <div class="text-xs text-muted mb-10">Arquivo: <b>${escHtml(IMP.nome)}</b> · ${qtos(IMP.linhas.length - (IMP.temCab ? 1 : 0), 'linha', 'linhas')}</div>
    <label class="checkbox-row mb-10" style="font-size:12px"><input type="checkbox" ${IMP.temCab ? 'checked' : ''} onchange="impMudarCab(this.checked)"> A primeira linha tem os títulos das colunas</label>
    <div class="section-title mb-8" style="font-size:14px">${ic('settings', 15)} Qual coluna da planilha é cada informação?</div>
    <div class="grid-2 gap-8 mb-14">
      ${IMP_CAMPOS.map(f => `<div class="flex items-center gap-8"><div style="width:130px;font-size:12px;font-weight:600">${f.rot}${f.obrig ? ' *' : ''}</div>
        <select style="flex:1;padding:6px 8px;font-size:12px;${f.obrig && IMP.mapa[f.k] == null ? 'border-color:var(--danger)' : ''}" onchange="impMudarMapa(${jsAttr(f.k)},this.value)">
          <option value="">— não tem —</option>${cols.map(c => `<option value="${c.i}" ${IMP.mapa[f.k] === c.i ? 'selected' : ''}>${escHtml(c.rot)}</option>`).join('')}
        </select></div>`).join('')}
    </div>
    ${faltaObrig.length ? `<div class="alert-bar mb-12" style="background:var(--danger-dim);border:1px solid #e0525244"><span class="alert-icon">${ic('x', 16)}</span>
      <div class="text-sm" style="color:var(--danger)">Escolha a coluna de: <b>${faltaObrig.map(f => f.rot).join(', ')}</b>.</div></div>` : `
    <div class="grid-4 mb-12">
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-accent">${entra.length}</div><div class="stat-label">Serão importados</div></div>
      <div class="card stat-card"><div class="stat-number text-info">${existem.length}</div><div class="stat-label">Já existem (ignorados)</div></div>
      <div class="card stat-card" style="border-color:#e0525233"><div class="stat-number text-danger">${erros.length}</div><div class="stat-label">Com erro (ignorados)</div></div>
      <div class="card stat-card"><div class="stat-number text-warn">${avisos.length}</div><div class="stat-label">Com aviso</div></div>
    </div>
    ${fora.length ? `<div class="alert-bar mb-10" style="background:var(--warn-dim);border:1px solid #e6a81744"><span class="alert-icon">${ic('warning', 16)}</span>
      <div class="text-xs" style="color:var(--warn)">Seu plano permite mais <b>${qtos(restante, 'animal ativo', 'animais ativos')}</b>. ${fora.length === 1 ? 'A última linha da planilha fica' : `As últimas <b>${nf(fora.length)}</b> linhas da planilha ficam`} de fora.</div></div>` : ''}
    ${IMP.mapa.mae != null ? `<label class="checkbox-row mb-10" style="font-size:12px"><input type="checkbox" ${IMP.partos ? 'checked' : ''} onchange="impMudarPartos(this.checked);impRender()">
      Lançar os partos das mães a partir das crias da planilha (${qtos(nPartos, 'parto', 'partos')}: assim o programa já calcula o intervalo entre eles)</label>` : ''}
    <div class="label mb-6">Prévia (primeiras linhas como serão gravadas)</div>
    <div class="table-wrap mb-10" style="max-height:28vh;overflow:auto"><table><thead><tr><th>Linha</th><th>Nº</th><th>Sexo</th><th>Nome</th><th>Nascimento</th><th>Raça</th><th>Peso</th><th>Pasto</th><th>Mãe</th><th>Situação</th></tr></thead><tbody>
      ${an.slice(0, 8).map(r => `<tr style="${r.erro || r.existe ? 'opacity:.55' : ''}">
        <td>${escHtml(r.linha)}</td><td style="font-weight:700;color:${r.sexo ? corSexo(r.sexo) : 'var(--muted)'}">${escHtml(r.num || '—')}</td>
        <td>${r.sexo ? ic(r.sexo === 'F' ? 'female' : 'male', 14) : '—'}${r.touro ? ' <span class="text-xs" style="color:var(--accent);font-weight:700">touro</span>' : ''}</td><td>${escHtml(r.nome || '—')}</td><td>${r.nasc ? fmtDate(r.nasc) : '—'}</td>
        <td>${escHtml(r.raca)}</td><td>${r.peso != null ? nf(r.peso) + ' kg' : '—'}</td><td>${escHtml(r.pasto || '—')}</td><td>${escHtml(r.mae || '—')}</td>
        <td>${r.erro ? `<span style="color:var(--danger)">erro</span>` : r.existe ? `<span style="color:var(--info)">já existe</span>` : escHtml(r.status)}</td></tr>`).join('')}
    </tbody></table></div>
    ${(erros.length || existem.length || avisos.length) ? `<details class="mb-10"><summary class="text-xs" style="cursor:pointer">Ver detalhes por linha (${erros.length + existem.length + avisos.length})</summary>
      <div class="text-xs mt-6" style="max-height:20vh;overflow:auto;line-height:1.7">
        ${erros.map(r => `<div style="color:var(--danger)">Linha ${escHtml(r.linha)}: ${escHtml(r.erro)}</div>`).join('')}
        ${existem.map(r => `<div style="color:var(--info)">Linha ${escHtml(r.linha)}: ${r.sexo === 'M' ? 'macho' : 'fêmea'} nº ${escHtml(r.num)} já existe (${escHtml(r.existe.name || 'sem nome')}) — ignorado</div>`).join('')}
        ${avisos.map(r => `<div style="color:var(--warn)">Linha ${escHtml(r.linha)}: ${r.avisos.map(escHtml).join('; ')}</div>`).join('')}
      </div></details>` : ''}
    <div class="flex gap-10 mt-12">
      <button class="btn btn-secondary" onclick="IMP.passo='arquivo';impRender()">← Outro arquivo</button>
      <button class="btn btn-primary" style="flex:1" ${entra.length ? '' : 'disabled'} onclick="impExecutar()">${ic('check', 15)} Importar ${qtos(entra.length, 'animal', 'animais')}</button>
    </div>`}`;
}
// Partos das mães a partir das crias (data de nascimento da cria = parto da mãe).
// Crias da mesma mãe na mesma data = gêmeos = um parto. Não duplica parto que já existe.
function impPartosPrevistos(rows) {
  const grupos = {};
  rows.forEach(r => { if (r.mae && r.nasc) (grupos[normNum(r.mae) + '|' + r.nasc] = grupos[normNum(r.mae) + '|' + r.nasc] || []).push(r); });
  return Object.values(grupos).map(g => ({ mae: g[0].mae, date: g[0].nasc, crias: g })).filter(g => {
    const m = resolverAnimalDigitado(g.mae, 'F');
    if (m) return !(STATE.reproEvents || []).some(e => e.animalId === m.id && e.type === 'Parto' && e.date === g.date);
    return rows.some(r => r.sexo === 'F' && normNum(r.num) === normNum(g.mae));   // a mãe vem na própria planilha
  });
}
window.impExecutar = async function () {
  if (!guardWrite()) return;
  const an = impAnalisar(IMP.linhas, IMP.mapa, IMP.temCab);
  const { entra, fora } = impPlano(an);
  if (!entra.length) return;
  // 1) backup antes de mexer em qualquer coisa
  let backupOk = false;
  try { if (window.gadoAPI && window.gadoAPI.backupNow) { const b = await window.gadoAPI.backupNow(STATE); backupOk = !b || b.ok !== false; } } catch (e) {}
  const desf = { animais: [], pastos: [], pesagens: [], partos: [], hadFirst: [] };
  // 2) pastos que ainda não existem
  if (!STATE.pastures) STATE.pastures = [];
  const pastoDe = nome => {
    if (!nome) return STATE.pastures[0] ? STATE.pastures[0].name : '';
    const ex = STATE.pastures.find(p => normCab(p.name) === normCab(nome));
    if (ex) return ex.name;
    const novo = { id: uid(), name: nome, area: 0, capacity: 0 };
    STATE.pastures.push(novo); desf.pastos.push(novo.id); return novo.name;
  };
  // 3) animais (cada um entra antes do próximo: a chave interna nunca repete)
  const hoje = hojeISO(), criados = [];
  entra.forEach(r => {
    const a = { id: gerarIdInterno(r.num, r.sexo), num: r.num, name: r.nome, sex: r.sexo, breed: r.raca, birthDate: r.nasc || '',
      status: r.status, lot: pastoDe(r.pasto), weight: r.peso || 0, castrated: false, hadFirstBirth: false, raising: 'pasto',
      reprodutor: r.sexo === 'M' && !!r.touro, motherId: null, fatherId: null, photo: null, notes: r.obs || '', ...(r.eid ? { eid: r.eid } : {}), ...(r.temper ? { temper: r.temper } : {}) };
    STATE.animals.push(a); desf.animais.push(a.id); criados.push({ a, r });
    if (r.peso) { const w = { id: uid(), animalId: a.id, weight: r.peso, date: hoje, note: 'Peso da planilha (importação)' };
      (STATE.weightRecords = STATE.weightRecords || []).push(w); desf.pesagens.push(w.id); }
  });
  // 4) mãe e pai (depois de todos criados: a mãe pode estar na mesma planilha)
  criados.forEach(({ a, r }) => {
    if (r.mae) { const m = resolverAnimalDigitado(r.mae, 'F'); a.motherId = m && m.id !== a.id ? m.id : r.mae; }
    if (r.pai) { const p = resolverAnimalDigitado(r.pai, 'M'); a.fatherId = p && p.id !== a.id ? p.id : r.pai; }
  });
  // v6.1: macho da planilha que é pai de alguma cria da planilha = touro (reprodutor).
  // Os machos que já estavam no rebanho não são mexidos.
  const idsNovos = new Set(criados.map(c => c.a.id));
  criados.forEach(({ a }) => { if (a.fatherId && idsNovos.has(a.fatherId)) { const p = STATE.animals.find(x => x.id === a.fatherId); if (p && p.sex === 'M') p.reprodutor = true; } });
  const nTouros = criados.filter(c => c.a.sex === 'M' && c.a.reprodutor).length;
  // 5) partos das mães a partir das crias
  let nPartos = 0;
  if (IMP.partos) {
    if (!STATE.reproEvents) STATE.reproEvents = [];
    impPartosPrevistos(entra).forEach(g => {
      const mae = resolverAnimalDigitado(g.mae, 'F'); if (!mae) return;
      if (STATE.reproEvents.some(e => e.animalId === mae.id && e.type === 'Parto' && e.date === g.date)) return;
      const ids = g.crias.map(r => criados.find(c => c.r === r)).filter(Boolean).map(c => c.a.id);
      const ev = { id: uid(), animalId: mae.id, animalName: mae.name || ('nº ' + numAnimal(mae)), type: 'Parto', date: g.date,
        result: (g.crias.length > 1 ? 'Gêmeos: ' : '') + g.crias.map(r => `${r.sexo === 'F' ? 'Bezerra' : 'Bezerro'} nº ${r.num}`).join(' + '),
        calfId: ids[0] || null, calfIds: ids, confirmed: true, notes: 'Lançado pela importação da planilha' };
      STATE.reproEvents.push(ev); desf.partos.push(ev.id); nPartos++;
      if (!mae.hadFirstBirth) { mae.hadFirstBirth = true; desf.hadFirst.push(mae.id); }
    });
  }
  const ok = await saveState();
  IMP.resultado = { n: entra.length, fora: fora.length, ignorados: an.filter(r => r.erro || r.existe).length,
    pastos: desf.pastos.length, partos: nPartos, touros: nTouros, backupOk, salvo: ok !== false, desf };
  IMP.passo = 'resultado'; impRender();
};
function impRenderResultado(box) {
  const r = IMP.resultado;
  box.innerHTML = `
    <div style="text-align:center;margin:6px 0 14px">${ic('check', 40, '#4a9e6e')}
      <div style="font-family:var(--font-head);font-size:20px;font-weight:700;margin-top:6px">${qtos(r.n, 'animal importado', 'animais importados')}</div></div>
    <div class="text-sm mb-12" style="line-height:1.8">
      ${r.pastos ? `• ${qtos(r.pastos, 'pasto novo criado com o nome', 'pastos novos criados com os nomes')} da planilha<br>` : ''}
      ${r.partos ? `• ${qtos(r.partos, 'parto lançado', 'partos lançados')} no histórico das mães<br>` : ''}
      ${r.touros ? `• ${qtos(r.touros, 'touro', 'touros')}. Os outros machos entraram como boi<br>` : ''}
      ${r.ignorados ? `• ${qtos(r.ignorados, 'linha ignorada (com erro ou de animal que já existia)', 'linhas ignoradas (com erro ou de animais que já existiam)')}<br>` : ''}
      ${r.fora ? `• ${qtos(r.fora, 'linha ficou', 'linhas ficaram')} de fora pelo limite do plano<br>` : ''}
      • ${r.backupOk ? 'Backup automático feito antes da importação' : 'Não foi possível confirmar o backup automático'}
    </div>
    ${r.salvo ? '' : `<div class="alert-bar mb-10" style="background:var(--danger-dim);border:1px solid #e0525244"><span class="alert-icon">${ic('x', 16)}</span><div class="text-sm" style="color:var(--danger)">Não foi possível salvar no disco.</div></div>`}
    <div class="flex gap-10">
      <button class="btn btn-secondary" onclick="impDesfazer()">${ic('refresh', 15)} Desfazer importação</button>
      <button class="btn btn-primary" style="flex:1" onclick="document.getElementById('imp-overlay')?.remove();IMP=null;navigate('animals')">${ic('cow', 15)} Ver os animais</button>
    </div>`;
}
window.impDesfazer = async function () {
  const d = IMP && IMP.resultado && IMP.resultado.desf; if (!d) return;
  const sa = new Set(d.animais), sp = new Set(d.pastos), sw = new Set(d.pesagens), sr = new Set(d.partos);
  STATE.animals = STATE.animals.filter(a => !sa.has(a.id));
  STATE.pastures = STATE.pastures.filter(p => !sp.has(p.id));
  STATE.weightRecords = (STATE.weightRecords || []).filter(w => !sw.has(w.id));
  STATE.reproEvents = (STATE.reproEvents || []).filter(e => !sr.has(e.id));
  d.hadFirst.forEach(id => { const a = STATE.animals.find(x => x.id === id); if (a) a.hadFirstBirth = false; });
  await saveState();
  document.getElementById('imp-overlay')?.remove(); IMP = null;
  toast('Importação desfeita — tudo voltou como estava.', 'warn');
  navigate('animals');
};
window.impBaixarModelo = function () {
  const linhas = [
    ['Número', 'Sexo', 'Nome', 'Nascimento', 'Raça', 'Peso', 'Pasto', 'Mãe', 'Pai', 'Situação', 'Observações'],
    ['15', 'F', 'MIMOSA', '10/03/2019', 'Nelore', '430', 'Pasto do Fundo', '', '', 'Ativo', ''],
    ['7', 'Touro', 'BRAVO', '01/02/2020', 'Nelore', '820', 'Pasto do Fundo', '', '', 'Ativo', 'reprodutor'],
    ['42', 'M', '', '05/09/2025', 'Mestiço', '180', 'Pasto do Fundo', '15', '7', 'Ativo', 'bezerro da Mimosa'],
  ];
  const csv = '﻿' + linhas.map(l => l.map(c => /[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(';')).join('\r\n');
  guardarCsv('GadoControl_modelo_rebanho.csv', csv);
};

// ── OUTROS ANIMAIS ─────────────────────────────────────────────────────────────
function renderOthers() {

  $('topbar-actions').innerHTML=`
    <button class="btn btn-primary" onclick="showOtherForm()">${ic('plus',15)} Novo Animal</button>`;

  window._otherFilter = window._otherFilter||'Todos';

  renderOthersList(window._otherFilter);
}

window.filterOthers=function(sp) {
  window._otherFilter=sp;
  renderOthersList(sp);
};

function nAtivosTxt(n) { return n===1?'1 ativo':`${n} ativos`; }
function renderOthersList(sp) {
  const others=(STATE.otherAnimals||[]).filter(o=>sp==='Todos'||o.species===sp);
  const grouped={};
  others.forEach(o=>{if(!grouped[o.species])grouped[o.species]=[];grouped[o.species].push(o);});

  $('content').innerHTML=`
    <div class="filter-pills mb-20" id="species-tabs" style="width:max-content;max-width:100%">
      ${[['Todos','Todos'],...Object.keys(SPECIES_CONFIG).map(k=>[k,`${SPECIES_CONFIG[k].emoji} ${ESPECIE_PLURAL[k]||k}`])].map(([k,l])=>`<button class="pill${sp===k?' active':''}" id="stab-${k}" onclick="filterOthers(${jsAttr(k)})">${l}</button>`).join('')}
    </div>
    ${Object.keys(grouped).length===0?`<div class="empty-state"><div class="empty-icon">${sp==='Todos'?''+ic('paw',16)+'':SPECIES_CONFIG[sp]?.emoji||''+ic('paw',16)+''}</div><div class="empty-title">Nenhum animal cadastrado</div></div>`:''}
    ${Object.entries(grouped).map(([species,list])=>`
      <div class="mb-24">
        <div class="flex items-center gap-10 mb-14">
          <span style="font-size:24px">${SPECIES_CONFIG[species]?.emoji||''+ic('paw',22)+''}</span>
          <div class="section-title">${escHtml(ESPECIE_PLURAL[species]||species)} (${nAtivosTxt(list.filter(o=>o.status==='Ativo').length)})</div>
        </div>
        <div class="card" style="padding:0;overflow:hidden">
          <table>
            <thead><tr><th>Animal</th><th>Tipo</th><th>Raça</th><th>Sexo</th><th>Idade</th><th>Peso</th><th>Local</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>
              ${list.map(o=>`<tr onclick="showOtherDetail(${jsAttr(o.id)})">
                <td><div class="flex items-center gap-10">
                  <div class="avatar" style="width:34px;height:34px;font-size:18px;background:${escHtml(SPECIES_CONFIG[species]?.color||'#888')}22">
                    ${o.photo?`<img src="${escHtml(o.photo)}" alt="">`:otherEmoji(o)}
                  </div>
                  <div style="font-weight:600;font-size:13px">${escHtml(o.name||'Sem nome')}</div>
                </div></td>
                <td><span class="chip" style="background:${escHtml(SPECIES_CONFIG[species]?.color||'#888')}22;color:${escHtml(SPECIES_CONFIG[species]?.color||'#888')}">${escHtml(o.subtype)}</span></td>
                <td style="font-size:12px">${escHtml(o.breed||'—')}</td>
                <td style="font-size:12px">${o.sex==='F'?''+ic('female',16)+'':''+ic('male',16)+''}</td>
                <td style="font-size:12px">${calcAgeMonths(o.birthDate)!==null?calcAgeMonths(o.birthDate)+'m':'—'}</td>
                <td style="font-size:12px">${o.weight?nf(o.weight)+' kg':'—'}</td>
                <td style="font-size:12px">${escHtml(o.lot||'—')}</td>
                <td><span class="chip" style="background:${o.status==='Ativo'?'var(--accent-dim)':'var(--danger-dim)'};color:${o.status==='Ativo'?'var(--accent)':'var(--danger)'}">${escHtml(o.status)}</span></td>
                <td onclick="event.stopPropagation()"><div class="flex gap-4">
                  <button class="btn-icon" title="Editar" onclick="showOtherForm(${jsAttr(o.id)})">${ic('edit',16)}</button>
                  <button class="btn-icon" title="Excluir" onclick="deleteOther(${jsAttr(o.id)})">${ic('trash',16)}</button>
                </div></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`).join('')}`;
}

window.showOtherDetail=function(id) {
  const o=(STATE.otherAnimals||[]).find(x=>x.id===id);
  if(!o) return;
  const cfg=SPECIES_CONFIG[o.species]||{emoji:''+ic('paw',16)+'',color:'#888'};
  const body=`
    <div class="flex gap-20 mb-16 ficha-topo">
      <div style="width:140px;flex-shrink:0">
        <div class="photo-zone" style="height:140px;display:flex;align-items:center;justify-content:center" onclick="triggerOtherPhoto(${jsAttr(o.id)})">
          ${o.photo?`<img src="${escHtml(o.photo)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px">`:
            `<div style="text-align:center"><div style="font-size:48px">${otherEmoji(o)}</div><div class="text-xs text-muted mt-4">Toque para foto</div></div>`}
        </div>
        <input type="file" id="oph-${escHtml(o.id)}" accept="image/*" style="display:none" onchange="handleOtherPhoto(${jsAttr(o.id)},this)">
      </div>
      <div style="flex:1">
        <div style="font-family:var(--font-head);font-size:22px;font-weight:700">${escHtml(o.name||'Sem nome')}</div>
        <div class="flex gap-8 mt-6 mb-12">
          <span class="chip" style="background:${escHtml(cfg.color)}22;color:${escHtml(cfg.color)}">${cfg.emoji} ${escHtml(o.subtype)}</span>
          <span class="chip" style="background:var(--card);color:var(--muted)">${escHtml(o.species)}</span>
        </div>
        <div class="grid-2 gap-8">
          ${[['Sexo',o.sex==='F'?''+ic('female',16)+' Fêmea':''+ic('male',16)+' Macho'],['Raça',escHtml(o.breed||'—')],
             ['Nascimento',fmtDate(o.birthDate)],['Idade',calcAgeMonths(o.birthDate)!==null?calcAgeMonths(o.birthDate)+' meses':'—'],
             ['Peso',o.weight?nf(o.weight)+' kg':'—'],['Local',escHtml(o.lot||'—')],
             ['Status',o.status],['Castrado',o.castrated?'Sim':'Não']
            ].map(([k,v])=>`<div><div class="label">${k}</div><div style="font-size:13px;font-weight:500;margin-top:2px">${v}</div></div>`).join('')}
        </div>
        ${o.notes?`<div class="mt-10" style="font-size:12px;color:var(--muted);background:var(--bg);border-radius:8px;padding:10px">${ic('note',16)} ${escHtml(o.notes)}</div>`:''}
      </div>
    </div>`;
  openModal(`${otherEmoji(o)} ${escHtml(o.name||o.subtype)}`,body,null);
};

window.triggerOtherPhoto=id=>document.getElementById(`oph-${id}`)?.click();
window.handleOtherPhoto=async function(id,input) {
  const file=input.files[0];if(!file)return;
  const foto=await lerFotoReduzida(file); if(!foto) return;
  {
    const idx=(STATE.otherAnimals||[]).findIndex(o=>o.id===id);
    if(idx>=0){STATE.otherAnimals[idx].photo=foto;await saveState();toast('Foto salva!');document.querySelector('.modal-overlay')?.remove();}
  }
};

window.deleteOther=function(id) {
  const o=(STATE.otherAnimals||[]).find(x=>x.id===id);
  confirmDialog(`Excluir <strong>${escHtml(o?.name||id)}</strong>?`,async()=>{
    STATE.otherAnimals=STATE.otherAnimals.filter(x=>x.id!==id);await saveState();toast('Removido.','warn');renderOthers();});
};

// Animal sem pasto continua sem pasto ao editar (antes, salvar qualquer coisa punha ele no primeiro pasto da lista).
function opcoesDePasto(atual) {
  const nomes=STATE.pastures.map(p=>p.name), fora=atual&&!nomes.includes(atual);
  return `<option value="" ${atual?'':'selected'}>Sem pasto</option>`+(fora?[atual]:[]).concat(nomes).map(n=>`<option value="${escAttr(n)}" ${n===atual?'selected':''}>${escHtml(n)}</option>`).join('');
}
const comAtual = (lista,v) => !v||(lista||[]).includes(v) ? lista||[] : [v,...(lista||[])];
window.showOtherForm=function(id) {
  if(!id && !guardNewAnimal()) return;
  if(id && !guardWrite()) return;
  const ex=id?(STATE.otherAnimals||[]).find(o=>o.id===id):null;
  const o=ex||{id:'',species:'Equino',subtype:'Cavalo',name:'',sex:'M',breed:'Mestiço',birthDate:'',status:'Ativo',lot:(STATE.pastures.find(p=>p.name==='Curral')||STATE.pastures[0])?.name||'',weight:'',castrated:false,photo:null,notes:''};

  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Espécie *</div>
        <select id="o-species" onchange="updateOtherSubtypes()">
          ${Object.keys(SPECIES_CONFIG).map(s=>`<option value="${s}" ${o.species===s?'selected':''}>${SPECIES_CONFIG[s].emoji} ${s}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><div class="label">Tipo *</div>
        <select id="o-subtype" onchange="sexoDoTipo()">${comAtual(SPECIES_CONFIG[o.species]?.subtypes,ex&&o.subtype).map(s=>`<option ${o.subtype===s?'selected':''}>${s}</option>`).join('')}</select>
      </div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Nome</div><input id="o-name" value="${escHtml(o.name||'')}" placeholder="Ex: CAVALO"></div>
      <div class="form-group"><div class="label">Raça</div>
        <select id="o-breed">${comAtual(SPECIES_CONFIG[o.species]?.breeds,ex&&o.breed).map(b=>`<option ${o.breed===b?'selected':''}>${b}</option>`).join('')}</select>
      </div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Sexo</div><select id="o-sex"><option value="M" ${o.sex==='M'?'selected':''}>${ic('male',16)} Macho</option><option value="F" ${o.sex==='F'?'selected':''}>${ic('female',16)} Fêmea</option></select></div>
      <div class="form-group"><div class="label">Data de Nascimento</div><input type="date" id="o-birth" value="${escHtml(o.birthDate||'')}"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Peso (kg)</div><input type="number" id="o-weight" value="${escHtml(o.weight||'')}" placeholder="Ex: 450"></div>
      <div class="form-group"><div class="label">Status</div><select id="o-status">${['Ativo','Vendido','Morto'].map(s=>`<option ${o.status===s?'selected':''}>${s}</option>`).join('')}</select></div>
    </div>
    <div class="form-group mb-12"><div class="label">Local / Pasto</div>
      <select id="o-lot">${opcoesDePasto(o.lot)}</select>
    </div>
    <div class="flex gap-16 mb-12"><label class="checkbox-row"><input type="checkbox" id="o-cast" ${o.castrated?'checked':''}> Castrado</label></div>
    <div class="form-group mb-12">
      <div class="label">Foto</div>
      <div class="photo-zone" onclick="document.getElementById('o-photo-input').click()" id="o-pz" style="height:100px;display:flex;align-items:center;justify-content:center">
        ${o.photo?`<img src="${escHtml(o.photo)}" style="max-height:90px;border-radius:8px">`:'<div style="font-size:28px">'+ic('camera',28)+'</div>'}
      </div>
      <input type="file" id="o-photo-input" accept="image/*" style="display:none">
    </div>
    <div class="form-group"><div class="label">Observações</div><textarea id="o-notes" rows="2">${escHtml(o.notes||'')}</textarea></div>`;

  openModal(ex?`${ic('edit',18)} Editar: ${escHtml(o.name||o.subtype)}`:`${ic('plus',15)} Novo Animal`,body,async close=>{
    const name=$('o-name').value.trim(), tipo=$('o-subtype').value, sx=$('o-sex').value;
    if((TIPO_F.includes(tipo)&&sx!=='F')||(TIPO_M.includes(tipo)&&sx!=='M')){toast(`${tipo} é ${sx==='F'?'macho':'fêmea'}: confira o tipo e o sexo.`,'error');$('o-sex').focus();return;}
    let photo=o.photo;
    const pi=$('o-photo-input');
    if(pi.files[0]) photo=(await lerFotoReduzida(pi.files[0]))||photo;   // 6.3: foto do arquivo no tamanho das outras
    const newStatus=$('o-status').value;
    const updated={
      id:ex?ex.id:uid(),species:$('o-species').value,subtype:$('o-subtype').value,
      name,sex:$('o-sex').value,breed:$('o-breed').value,birthDate:$('o-birth').value,
      status:newStatus,lot:$('o-lot').value,weight:parseFloat($('o-weight').value)||0,
      castrated:$('o-cast').checked,photo,notes:$('o-notes').value.trim()
    };
    if(!STATE.otherAnimals) STATE.otherAnimals=[];

    const wasAlive = !ex || ex.status !== 'Morto';
    const nowDead  = newStatus === 'Morto';
    const alreadyHasDeath = STATE.deaths.some(d=>d.animalId===updated.id);

    if(ex){const idx=STATE.otherAnimals.findIndex(x=>x.id===ex.id);STATE.otherAnimals[idx]=updated;renomearNosRegistros(ex.id,name||updated.subtype);voltarStatus(ex,updated);}
    else STATE.otherAnimals.push(updated);

    if(wasAlive && nowDead && !alreadyHasDeath){
      await saveState();
      close();
      promptDeathCause(updated, updated.species);
      return;
    }

    await saveState();toast(ex?'Atualizado!':'Cadastrado!');close();renderOthers();
  });

  setTimeout(()=>{
    const op=$('o-photo-input');
    if(op) op.addEventListener('change',function(){
      if(!this.files[0])return;
      const r=new FileReader();r.onload=e=>{$('o-pz').innerHTML=`<img src="${escHtml(e.target.result)}" style="max-height:90px;border-radius:8px">`;};r.readAsDataURL(this.files[0]);
    });
  },50);
};

const TIPO_F=['Égua','Potra','Mula','Porca','Leitoa','Galinha','Cabra','Ovelha'], TIPO_M=['Cavalo','Potro','Burro','Porco','Cachaço','Galo','Bode','Carneiro'];
window.sexoDoTipo=function(){ const t=$('o-subtype')?.value, s=$('o-sex'); if(!s) return; if(TIPO_F.includes(t)) s.value='F'; else if(TIPO_M.includes(t)) s.value='M'; };
window.updateOtherSubtypes=function() {
  const sp=$('o-species')?.value;
  if(!sp) return;
  const cfg=SPECIES_CONFIG[sp];
  const st=$('o-subtype'),br=$('o-breed');
  if(st) st.innerHTML=cfg.subtypes.map(s=>`<option>${s}</option>`).join('');
  if(br) br.innerHTML=cfg.breeds.map(b=>`<option>${b}</option>`).join('');
  sexoDoTipo();
};

// ── HEALTH ─────────────────────────────────────────────────────────────────────
function renderHealth() {
  if(Lida.naAbaTratamentos()) return Lida.telaTratamentos();
  $('topbar-actions').innerHTML=`<button class="btn btn-primary" onclick="showVaccineAppForm()">${ic('syringe',16)} Registrar Aplicação</button>`;
  const today=new Date();today.setHours(0,0,0,0);const in30=new Date();in30.setDate(in30.getDate()+30);
  const doses=dosesAVencer(), emAberto=new Set(doses.map(d=>d.id)), overdue=doses.filter(a=>dataLocal(a.nextDue)<today), upcoming=doses.filter(a=>dataLocal(a.nextDue)>=today&&dataLocal(a.nextDue)<=in30);

  $('content').innerHTML=Lida.abasDaSaude()+`
    ${overdue.length?`<div class="mb-16"><div class="section-title mb-10" style="color:var(--danger)">${ic('dotRed',17)} Vencidas</div>${overdue.map(a=>`<div class="alert-bar mb-8" style="background:var(--danger-dim);border:1px solid #e0525244"><span class="alert-icon">${ic('bell',18)}</span><div><div style="font-weight:600;color:var(--danger);font-size:13px">${escHtml(a.vaccineName)}</div><div class="text-muted text-sm">Venceu: ${fmtDate(a.nextDue)} · ${escHtml(a.quem)}</div></div></div>`).join('')}</div>`:''}
    ${upcoming.length?`<div class="mb-16"><div class="section-title mb-10" style="color:var(--warn)">${ic('dotYellow',17)} Próximos 30 dias</div>${upcoming.map(a=>`<div class="alert-bar mb-8" style="background:var(--warn-dim);border:1px solid #e6a81744"><span class="alert-icon">${ic('syringe',16)}</span><div><div style="font-weight:600;color:var(--warn);font-size:13px">${escHtml(a.vaccineName)}</div><div class="text-muted text-sm">Vence: ${[fmtDate(a.nextDue),a.quem,a.dose].filter(Boolean).map(escHtml).join(' · ')}</div></div></div>`).join('')}</div>`:''}
    <div class="grid-2 gap-20">
      <div class="card">
        <div class="section-title mb-16">${ic('clipboard',16)} Aplicações Registradas</div>
        ${STATE.applications.length?'':'<div class="text-muted text-sm">Nenhuma aplicação registrada ainda.</div>'}
        ${STATE.applications.slice().sort((x,y)=>dataLocal(y.date)-dataLocal(x.date)).map(a=>`<div class="card card-sm mb-8" style="background:var(--bg)">
          <div class="flex justify-between items-start"><div style="font-weight:600;font-size:13px">${ic('syringe',16)} ${escHtml(a.vaccineName)}</div><span class="chip" style="background:var(--accent-dim);color:var(--accent)">${fmtDate(a.date)}</span></div>
          <div class="text-muted text-sm mt-6">${[a.lot,a.dose,a.responsible].filter(Boolean).map(escHtml).join(' · ')}</div>
          ${a.batchNumber||a.manufacturer?`<div class="text-xs text-muted mt-4">${ic('tag',16)} Lote: <b>${escHtml(a.batchNumber||'—')}</b>${a.manufacturer?` · ${escHtml(a.manufacturer)}`:''}${a.expiryDate?` · Val: ${fmtDate(a.expiryDate)}`:''}${a.animalCount?` · ${qtos(a.animalCount,'animal','animais')}`:''}</div>`:''}
          ${a.nextDue?emAberto.has(a.id)?`<div style="font-size:12px;color:${dataLocal(a.nextDue)<today?'var(--danger)':'var(--warn)'};margin-top:4px">${ic('calendar',12)} Próxima: ${fmtDate(a.nextDue)}</div>`:`<div class="text-xs text-muted mt-4">${ic('check',14)} Já reaplicada</div>`:''}
          <div class="flex gap-8 mt-8" style="flex-wrap:wrap">
            <button class="btn-ghost btn-sm" onclick="showVaccineCheckList(${jsAttr(a.id)})">${ic('check',16)} ${(a.animalIds||[]).length?`${(a.animalIds||[]).length} marcado${(a.animalIds||[]).length===1?'':'s'}`:'Marcar animais'}</button>
            <button class="btn-ghost btn-sm" onclick="showVaccineAppForm(${jsAttr(a.id)})">${ic('edit',16)} Editar</button>
            <button class="btn-ghost btn-sm" onclick="deleteApp(${jsAttr(a.id)})">${ic('trash',16)} Remover</button></div>
          ${(a.animalIds||[]).length?'':'<div class="text-xs mt-6" style="color:var(--warn)">Nenhum animal marcado: na lista de bovinos eles continuam como pendentes.</div>'}
        </div>`).join('')}
      </div>
      <div class="card">
        <div class="flex justify-between items-center mb-16"><div class="section-title">${ic('folder',17)} Vacinas</div><button class="btn btn-secondary btn-sm" onclick="showVaccineForm()">+ Nova</button></div>
        ${STATE.vaccines.map(v=>`<div class="card card-sm mb-8" style="background:var(--bg)">
          <div style="font-weight:600;font-size:13px">${escHtml(v.name)}</div>
          <div class="flex items-center gap-8 mt-6"><span class="chip" style="background:${/Obrig/.test(v.type||'')?'var(--danger-dim)':'var(--info-dim)'};color:${/Obrig/.test(v.type||'')?'var(--danger)':'var(--info)'}">${escHtml(v.type)}</span>
          <span class="text-xs text-muted">${v.intervalDays?`A cada ${escHtml(v.intervalDays)} dias`:'Dose única'}</span>
          <span class="flex gap-4" style="margin-left:auto">${btEditar(`showVaccineForm(${jsAttr(v.id)})`)}${noCampo()?'':`<button class="btn-icon" title="Excluir" onclick="delVaccine(${jsAttr(v.id)})">${ic('trash',16)}</button>`}</span></div>
        </div>`).join('')}
      </div>
    </div>`;
}
window.deleteApp=function(id){
  const a=(STATE.applications||[]).find(x=>x.id===id); if(!a) return;
  const n=Array.isArray(a.animalIds)?a.animalIds.length:0;
  confirmDialog(`Apagar a aplicação de <strong>${escHtml(a.vaccineName||'vacina')}</strong> (${fmtDate(a.date)})?${n?`<br><span style="font-size:12px;color:var(--muted)">${n===1?'1 animal volta':`${n} animais voltam`} a ficar sem essa vacina.</span>`:''}`,async()=>{
    STATE.applications=STATE.applications.filter(x=>x.id!==id);Lida.desfazerBaixa('vacina',id);await saveState();toast('Aplicação apagada.','warn');renderHealth();
  });
};
window.showVaccineAppForm=function(editId){
  const ex=(STATE.applications||[]).find(a=>a.id===editId);
  if(!(STATE.vaccines||[]).length&&!ex){ toast('Cadastre primeiro a vacina.','warn'); return showVaccineForm(); }
  const at=STATE.animals.filter(a=>a.status==='Ativo'), n=x=>`${x} ${x===1?'animal':'animais'}`, pastos=STATE.pastures.map(p=>[p.name,at.filter(a=>a.lot===p.name).length]).filter(p=>p[1]);
  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Vacina/Produto</div><select id="va-v" onchange="sugerirProximaDose();if(window.produtoDaVacina)produtoDaVacina()">${STATE.vaccines.map(v=>`<option value="${escHtml(v.id)}">${escHtml(v.name)}</option>`).join('')}</select></div>
      <div class="form-group"><div class="label">Data</div><input type="date" id="va-d" value="${new Date().isoLocal()}" onchange="sugerirProximaDose()"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Dose</div><input id="va-dose" placeholder="Ex: 2ml"></div>
      <div class="form-group"><div class="label">Responsável</div><input id="va-resp" placeholder="Nome do responsável"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Quem recebeu?</div><select id="va-quem" onchange="contarVacinados()">
        ${ex?`<option value="fica">Não mudar (${(ex.animalIds||[]).length} marcados)</option>`:''}<option value="todos">Rebanho completo (${n(at.length)})</option>
        ${pastos.map(([p,q])=>`<option value="${escAttr('p:'+p)}">${escHtml(p)} (${n(q)})</option>`).join('')}${(STATE.groups||[]).filter(g=>!g.closed).map(g=>[g,at.filter(a=>a.groupId===g.id).length]).filter(x=>x[1]).map(([g,q])=>`<option value="${escAttr('g:'+g.id)}">Lote ${escHtml(g.name)} (${n(q)})</option>`).join('')}<option value="um">Vou marcar um por um</option></select></div>
      <div class="form-group"><div class="label">Próxima dose</div><input type="date" id="va-next" oninput="this.dataset.mao=1"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">${ic('tag',16)} Nº do lote da vacina</div><input id="va-batch" placeholder="Ex: L2025-0847"></div>
      <div class="form-group"><div class="label">${ic('calendar',16)} Validade do frasco</div><input type="date" id="va-exp"></div>
    </div>
    <div class="grid-2 gap-12">
      <div class="form-group"><div class="label">Fabricante</div><input id="va-maker" placeholder="Ex: Zoetis, MSD"></div>
      <div class="form-group"><div class="label">Nº de animais vacinados</div><input type="number" id="va-count" placeholder="Ex: 45" oninput="gastoDaVacina()"></div>
    </div>
    ${temVacinaNoEstoque()?`<div class="grid-2 gap-12 mt-12">
      <div class="form-group"><div class="label">Baixar do estoque</div><select id="va-est" onchange="this.dataset.mao=1;gastoDaVacina()">${Lida.opcoesEstoque(['Vacina','Remédio'],'')}</select></div>
      <div class="form-group"><div class="label" id="va-gl">Quanto gastou</div><input type="number" id="va-gasto" oninput="this.dataset.mao=1"></div>
    </div>`:''}
    <div class="alert-bar mt-12" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span>${ic('bulb',16)}</span><div class="text-xs" style="color:var(--info)">O nº do lote é exigido em auditoria e rastreabilidade sanitária. Anote sempre que possível.</div>
    </div>`;
  openModal(`${ic('syringe',18)} ${ex?'Editar':'Registrar'} Aplicação`,body,async close=>{
    const vId=$('va-v').value, v=(STATE.vaccines||[]).find(x=>x.id===vId), quem=$('va-quem').value;
    const ids=quem==='fica'?ex.animalIds||[]:idsDaAplicacao(quem);
    const est=$('va-est')?$('va-est').value:'', gasto=parseFloat($('va-gasto')?.value)||0;
    if(est&&!gasto&&quem!=='um'){ toast('Diga quanto gastou do estoque.','error'); $('va-gasto').focus(); return; }
    const reg=guardarEm('applications',ex,{vaccineId:vId,vaccineName:v?v.name:ex?ex.vaccineName:'',date:$('va-d').value,
      lot:quem==='fica'?ex.lot:quem==='todos'?'Rebanho completo':quem==='um'?'Animais marcados':quem[0]==='g'?'Lote '+((STATE.groups||[]).find(g=>g.id===quem.slice(2))||{}).name:quem.slice(2),animalIds:ids,
      dose:$('va-dose').value.trim(),responsible:$('va-resp').value.trim(),nextDue:$('va-next').value||null,
      batchNumber:$('va-batch').value.trim(),expiryDate:$('va-exp').value||null,
      manufacturer:$('va-maker').value.trim(),animalCount:parseInt($('va-count').value)||ids.length});
    if($('va-est')){ Lida.desfazerBaixa('vacina',reg.id); if(est&&gasto) Lida.baixar('vacina',reg.id,est,gasto,reg.date,reg.lot); const it=(STATE.stock||[]).find(x=>x.id===est), nv=semAcento(reg.vaccineName);
      if(it&&nv){ (STATE.stock||[]).forEach(x=>{ if(x.liga) x.liga=x.liga.filter(y=>y!==nv); }); it.liga=[...(it.liga||[]),nv]; } }   // da próxima vez, já vem escolhido
    await saveState();close();renderHealth();
    toast(ex?'Aplicação corrigida!':quem==='um'?'Registrada! Agora marque quem recebeu.':`Registrada em ${n(ids.length)}!`);
    if(quem==='um') showVaccineCheckList(reg.id);
    if(reg.expiryDate&&reg.expiryDate<reg.date) toast('Atenção: a validade do frasco é antes da data da aplicação.','warn');
  });
  if(ex) preencher({'va-v':ex.vaccineId,'va-d':ex.date,'va-dose':ex.dose,'va-resp':ex.responsible,'va-next':ex.nextDue,'va-batch':ex.batchNumber,'va-exp':ex.expiryDate,'va-maker':ex.manufacturer,'va-count':ex.animalCount||''});
  else { sugerirProximaDose(); contarVacinados(); }
  const bx=ex&&(STATE.stockMoves||[]).find(m=>m.ref&&m.ref.k==='vacina'&&m.ref.id===ex.id);
  if($('va-est')){ if(bx){ $('va-est').value=bx.itemId; $('va-gasto').value=bx.qty; $('va-gasto').dataset.mao=1; } else if(!ex) produtoDaVacina(); gastoDaVacina(); }
};
const temVacinaNoEstoque = () => planAllows('stock')&&(STATE.stock||[]).some(x=>x.kind==='Vacina'||x.kind==='Remédio');
// O produto que combina com a vacina escolhida. Se a pessoa já escolheu outro, não troca.
window.produtoDaVacina=function(){
  const s=$('va-est'); if(!s||s.dataset.mao) return;
  const v=(STATE.vaccines||[]).find(x=>x.id===$('va-v')?.value), it=v&&Lida.itemDaVacina(v.name); s.value=it?it.id:''; gastoDaVacina();
};
// Em doses, o gasto é o número de animais. Em ml ou outra medida, a pessoa diz.
window.gastoDaVacina=function(){
  const g=$('va-gasto'), s=$('va-est'); if(!g||!s) return;
  const it=(STATE.stock||[]).find(x=>x.id===s.value); $('va-gl').textContent=`Quanto gastou${it?` (${it.unit})`:''}`;
  g.parentElement.style.visibility=it?'':'hidden';
  if(!g.dataset.mao) g.value=it&&it.unit==='doses'?($('va-count')?.value||''):'';
};
function idsDaAplicacao(quem){
  if(quem==='um') return [];
  return STATE.animals.filter(a=>a.status==='Ativo'&&(quem==='todos'||(quem[0]==='g'?a.groupId:a.lot)===quem.slice(2))).map(a=>a.id);
}
window.contarVacinados=function(){
  const q=$('va-quem')?.value, c=$('va-count'); if(!q||!c||q==='fica') return;
  c.value=q==='um'?'':idsDaAplicacao(q).length; gastoDaVacina();
};
// 6.3.1: preenche a próxima dose com o intervalo da vacina, como o Modo Campo já fazia.
// Se a pessoa mexer na data, o programa não troca mais.
window.sugerirProximaDose=function(){
  const n=$('va-next'); if(!n||n.dataset.mao) return;
  const v=(STATE.vaccines||[]).find(x=>x.id===$('va-v')?.value), d=$('va-d')?.value;
  n.value = v&&v.intervalDays&&d ? isoLocal(addDias(d,Number(v.intervalDays))) : '';
};
window.showVaccineForm=function(editId){
  const ex=(STATE.vaccines||[]).find(v=>v.id===editId);
  const body=`
    <div class="form-group mb-12"><div class="label">Nome</div><input id="vf-n" placeholder="Ex: Clostridiose"></div>
    <div class="grid-2 gap-12"><div class="form-group"><div class="label">Tipo</div><select id="vf-t"><option>Obrigatória</option><option>Recomendada</option><option>Manejo</option><option>Obrigatória (fêmeas 3-8 meses)</option></select></div>
    <div class="form-group"><div class="label">Repetir a cada (dias)</div><input type="number" id="vf-i" placeholder="Em branco: dose única"></div></div>`;
  openModal(`${ic('folder',18)} ${ex?'Editar':'Nova'} Vacina`,body,async close=>{
    const n=$('vf-n').value.trim();if(!n){toast('Nome obrigatório!','error');return;}
    if((STATE.vaccines||[]).some(v=>v!==ex&&semAcento(v.name)===semAcento(n))){toast('Essa vacina já está cadastrada.','error');return;}
    const v=guardarEm('vaccines',ex,{name:n,type:$('vf-t').value,intervalDays:parseInt($('vf-i').value)||null});
    (STATE.applications||[]).forEach(a=>{ if(a.vaccineId===v.id) a.vaccineName=n; });
    await saveState();toast(ex?'Vacina atualizada!':'Vacina cadastrada!');close();renderHealth();
  });
  if(ex) preencher({'vf-n':ex.name,'vf-t':ex.type,'vf-i':ex.intervalDays||''});
};
window.delVaccine=function(id){
  if(!exigirEscritorio()) return;
  const v=(STATE.vaccines||[]).find(x=>x.id===id); if(!v) return;
  const n=(STATE.applications||[]).filter(a=>a.vaccineId===id).length;
  confirmDialog(`Excluir a vacina <strong>${escHtml(v.name)}</strong> da lista?${n?`<br><span style="font-size:12px;color:var(--muted)">${n===1?'A aplicação já registrada continua':`As ${n} aplicações já registradas continuam`} guardada${n===1?'':'s'}.</span>`:''}`,async()=>{
    STATE.vaccines=STATE.vaccines.filter(x=>x.id!==id);await saveState();toast('Vacina excluída.','warn');renderHealth();
  });
};

// ── REPRO ──────────────────────────────────────────────────────────────────────
function renderRepro() {
  if(Lida.naAbaRepro()) return Lida.telaRepro();   // 6.8: touros, inseminação em lote e resultado
  const desmRepro=bezerrosDesmame();
  $('topbar-actions').innerHTML=`${desmRepro.length?`<button class="btn btn-secondary" onclick="showWeaningForm()">${ic('cow',15)} Desmame (${desmRepro.length})</button>`:''}
    <button class="btn btn-secondary" onclick="showPregCheck()" title="Lançar o toque ou o ultrassom de várias vacas de uma vez">${ic('check',15)} Lançar o toque</button>
    <button class="btn btn-secondary" onclick="showReproForm(null,{tipo:'Parto'})">${ic('baby',15)} Registrar parto</button>
    <button class="btn btn-primary" onclick="showReproForm()">${ic('plus',15)} Novo Evento</button>`;
  const partos=STATE.reproEvents.filter(r=>r.type==='Parto').sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));
  const outros=STATE.reproEvents.filter(r=>!['Gestação','Parto'].includes(r.type)).sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));

  // v6.0: previsão única para o sistema todo (antes: 253 aqui, 283 no
  // formulário e na Agenda outro cálculo). Conta da cobertura, pela raça.
  const previstas=gestacoesPrevistas();
  const ges=previstas.filter(s=>s.confirmada).map(s=>({...s.ev,pred:s.previsao,days:s.dias,duracao:s.duracao,concepcao:s.concepcao}));
  const aguardando=previstas.filter(s=>!s.confirmada);

  const proximas=ges.filter(r=>r.days<=30);

  $('content').innerHTML=Lida.abasDaRepro()+`
    ${proximas.length?`
    <div class="card mb-20" style="background:var(--warn-dim);border-color:transparent">
      <div class="section-title mb-14">${ic('bell',18,'#e6a817')} Partos próximos</div>
      ${proximas.map(r=>`
        <div class="flex items-center gap-12 mb-10" style="padding:12px;background:var(--bg);border-radius:10px">
          ${brinco(numDaReferencia(r.animalId),'F')}
          <div style="flex:1">
            <div style="font-weight:700;font-size:14px">${escHtml(r.animalName)}</div>
            <div class="text-xs" style="color:${r.days<0?'var(--danger)':'var(--warn)'}">
              ${r.days<0?`Previsão passou há ${nDias(Math.abs(r.days))}`:r.days===0?'Previsão é HOJE':`${r.days===1?'Falta':'Faltam'} ${nDias(r.days)} — ${fmtDate(r.pred)}`}
            </div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="showBirthForm(${jsAttr(r.id)})">${ic('baby',16)} Registrar parto</button>
        </div>`).join('')}
    </div>`:''}

    <div class="grid-2 gap-20">
      <div>
        <div class="section-title mb-16">${ic('pregnant',17)} Gestações Ativas (${ges.length})</div>
        ${ges.length===0?'<div class="card text-muted text-sm">Nenhuma gestação em andamento</div>':''}
        ${parteDaLista('gestacoes',ges,'',40).map(r=>{
          const pct=Math.min(Math.max(((r.duracao-Math.max(r.days,0))/r.duracao)*100,3),100);
          return `<div class="card mb-12" style="border-color:${r.days<30?'#e6a81766':'var(--border)'}">
            <div class="flex justify-between items-start mb-10">
              <div>
                <div style="font-weight:700;font-size:14px">${ic('cow',16)} ${escHtml(r.animalName)}</div>
                <div class="text-muted text-sm">Pai: ${escHtml(paiDoEvento(r)||'—')}</div>
              </div>
              <span class="chip" style="background:${r.days<0?'var(--danger-dim)':r.days<30?'var(--warn-dim)':'var(--info-dim)'};color:${r.days<0?'var(--danger)':r.days<30?'var(--warn)':'var(--info)'}">
                ${r.days<0?'ATRASADO':emDias(r.days)}
              </span>
            </div>
            <div class="progress-bar mb-4"><div class="progress-fill" style="width:${pct}%;background:${r.days<30?'var(--warn)':'var(--accent)'}"></div></div>
            <div class="flex justify-between text-xs text-muted mb-10">
              <span>Cobertura: ${fmtDate(r.concepcao||r.date)}</span><span title="${escHtml(r.duracao)} dias de gestação">Previsão: ${fmtDate(r.pred)}</span>
            </div>
            ${r.notes?`<div class="text-xs text-muted mb-8">${ic('note',16)} ${escHtml(r.notes)}</div>`:''}
            <div class="flex gap-8">
              <button class="btn btn-primary btn-sm" style="flex:1" onclick="showBirthForm(${jsAttr(r.id)})">${ic('baby',16)} Registrar parto</button>
              <button class="btn-icon" title="Editar" onclick="showReproForm(${jsAttr(r.id)})">${ic('edit',16)}</button>
              <button class="btn-icon" title="Excluir" onclick="delRepro(${jsAttr(r.id)})">${ic('trash',16)}</button>
            </div>
          </div>`;}).join('')}${botaoMostrarMais('gestacoes',ges.length)}

        ${aguardando.length?`
        <div class="section-title mb-8 mt-20">${ic('calendar',16)} Aguardando diagnóstico (${aguardando.length})</div>
        <div class="text-xs text-muted mb-10">Cobertura ou IA ainda sem gestação confirmada. Faça o toque ou ultrassom
          a partir de 30 dias e registre — a data abaixo vale se ela estiver prenhe.</div>
        ${parteDaLista('aguardando',aguardando,'',40).map(s=>{const dServ=-diasAte(s.concepcao);return `
          <div class="card card-sm mb-8" style="background:var(--bg)">
            <div class="flex justify-between items-center gap-8">
              <div style="min-width:0">
                <div style="font-weight:600;font-size:13px">${ic('cow',16,corSexo('F'))} ${escHtml(s.femea.name||'Sem nome')} <span style="color:var(--muted)">#${escHtml(numAnimal(s.femea))}</span></div>
                <div class="text-xs text-muted">${escHtml(s.ev.type)} em ${fmtDate(s.concepcao)} · há ${nDias(dServ)}</div>
                <div class="text-xs" style="color:var(--info)">Se prenhe, parto por volta de ${fmtDate(s.previsao)}</div>
              </div>
              <div style="text-align:right;flex-shrink:0">
                ${dServ>=30?`<span class="chip" style="background:var(--warn-dim);color:var(--warn)">fazer diagnóstico</span>`
                  :`<span class="chip" style="background:var(--info-dim);color:var(--info)">aguardar ${nDias(30-dServ)}</span>`}
                <div class="mt-6"><button class="btn btn-secondary btn-sm" onclick="reproRapido(${jsAttr(s.femea.id)},'Gestação')">${ic('check',14)} Confirmar prenhez</button></div>
              </div>
            </div>
          </div>`;}).join('')}${botaoMostrarMais('aguardando',aguardando.length)}`:''}
      </div>

      <div>
        <div class="section-title mb-16">${ic('baby',16)} Partos Registrados (${partos.length})</div>
        ${partos.length===0?'<div class="card text-muted text-sm">Nenhum parto registrado</div>':''}
        ${parteDaLista('partos',partos,'',20).map(r=>`<div class="card card-sm mb-8">
          <div class="flex justify-between items-start">
            <div style="font-weight:600;font-size:13px">${ic('cow',16)} nº ${escHtml(numDaReferencia(r.animalId))}${r.animalName&&normNum(r.animalName)!==normNum(numDaReferencia(r.animalId))?' — '+escHtml(r.animalName):''}</div>
            <div class="flex items-center gap-6">
              <span class="text-xs text-muted">${fmtDate(r.date)}</span>
              <button class="btn-icon" title="Editar (ex.: ligar o bezerro a este parto)" onclick="showReproForm(${jsAttr(r.id)})">${ic('edit',16)}</button>
              <button class="btn-icon" title="Excluir" onclick="delRepro(${jsAttr(r.id)})">${ic('trash',16)}</button>
            </div>
          </div>
          <div style="font-size:13px;color:var(--accent);margin-top:5px">${ic('check',16)} ${escHtml(r.result||'')}</div>
          ${(r.calfIds&&r.calfIds.length?r.calfIds:(r.calfId?[r.calfId]:[])).filter(id=>STATE.animals.some(a=>a.id===id)).map(id=>`<div class="text-xs" style="color:var(--info);cursor:pointer" onclick="showAnimalDetail(${jsAttr(id)})">${ic('arrowR',16)} ver bezerro #${escHtml(numDaReferencia(id))}</div>`).join('')}
          ${paiDoEvento(r)?`<div class="text-xs text-muted">Pai: ${escHtml(paiDoEvento(r))}</div>`:''}
        </div>`).join('')}${botaoMostrarMais('partos',partos.length)}

        ${outros.length?`<div class="section-title mb-12 mt-20" style="font-size:15px">${ic('clipboard',16)} Outros eventos</div>
        ${parteDaLista('eventos',outros,'',10).map(r=>`<div class="card card-sm mb-8">
          <div class="flex justify-between">
            <span style="font-weight:600;font-size:13px">${escHtml(r.type)} — ${escHtml(r.animalName)}</span>
            <div class="flex items-center gap-6">
              <span class="text-xs text-muted">${fmtDate(r.date)}</span>
              <button class="btn-icon" title="Excluir" onclick="delRepro(${jsAttr(r.id)})">${ic('trash',16)}</button>
            </div>
          </div>
          ${r.result?`<div class="text-sm text-muted mt-4">${escHtml(r.result)}</div>`:''}
        </div>`).join('')}${botaoMostrarMais('eventos',outros.length)}`:''}
      </div>
    </div>`;
}

window.delRepro=function(id){
  const r=STATE.reproEvents.find(x=>x.id===id);
  if(!r) return;
  // v6.2: o parto cadastra o bezerro; se foi lançado por engano, dá para tirar os dois
  const crias=r.type==='Parto'?(r.calfIds&&r.calfIds.length?r.calfIds:(r.calfId?[r.calfId]:[])).map(cid=>STATE.animals.find(a=>a.id===cid)).filter(Boolean):[];
  confirmDialog(`Excluir o registro de <strong>${escHtml(r.type)}</strong> de ${escHtml(r.animalName||'')}?${crias.length?`
    <label class="checkbox-row" style="justify-content:center;margin-top:12px;color:var(--text)"><input type="checkbox" id="del-crias">
      Excluir também ${crias.length>1?'os bezerros':'o bezerro'} ${crias.map(c=>'nº '+escHtml(numAnimal(c))).join(' e ')} (lançado por engano)</label>`:''}`,async()=>{
    const tirar=crias.length&&document.getElementById('del-crias')?.checked;
    STATE.reproEvents=STATE.reproEvents.filter(x=>x.id!==id); Lida.apagouRepro(r);
    if(tirar){ const ids=new Set(crias.map(c=>c.id)); STATE.animals=STATE.animals.filter(a=>!ids.has(a.id)); STATE.weightRecords=(STATE.weightRecords||[]).filter(w=>!ids.has(w.animalId)); }
    await saveState();toast(tirar?'Parto e bezerro excluídos.':'Registro excluído.','warn');renderRepro();
  });
};

// ── Registrar PARTO a partir de uma gestação ──────────────────────────────────
// v6.2: é o mesmo formulário do "Registrar parto" da Reprodução, já com a vaca
// e o pai da gestação. Ao salvar, o bezerro entra no rebanho e a ficha abre.
window.showBirthForm=function(gestId){
  const g=STATE.reproEvents.find(x=>x.id===gestId);
  if(!g) return;
  showReproForm(null,{vaca:g.animalId,tipo:'Parto'});
};

window.toggleSexFields=function(){
  const sex=$('f-sex')?.value;
  const b1=$('f-b1-wrap');
  if(b1) b1.style.display = (sex==='M'||b1.dataset.cria) ? 'none' : '';
  // v5.9: crias só fazem sentido para fêmea
  const cw=$('f-crias-wrap');
  if(cw) cw.style.display = (sex==='M'||cw.dataset.cria) ? 'none' : '';
  // v6.1: reprodutor (touro) só para macho
  ['f-rep-wrap','f-rep-dica'].forEach(id=>{ const el=$(id); if(el) el.style.display = sex==='M' ? '' : 'none'; });
};

// ══ v5.9: CRIAS NO CADASTRO DA FÊMEA ════════════════════════════════════════
// Cada cria: sexo, data de nascimento e, se ainda está na fazenda, o número
// para cadastrá-la no rebanho. Ao salvar, cada parto entra no histórico da
// mãe (conta para o descarte por nº de partos) e as crias marcadas viram
// animais ligados à mãe.
let CRIAS=[];
const CRIAS_MAX=20;
// Cria com menos de 12 meses provavelmente ainda está ao pé da mãe → sugere
// cadastrar no rebanho. A pessoa pode marcar/desmarcar à vontade.
function criaJovem(data){
  if(!data) return false;
  const m=calcAgeMonths(data);
  return m!==null&&m>=0&&m<12;
}
window.criasDefinir=function(n){
  n=Math.max(0,Math.min(CRIAS_MAX,parseInt(n,10)||0));
  criasLerTela();
  while(CRIAS.length<n) CRIAS.push({sex:'',date:'',reg:false,regTocado:false,num:''});
  CRIAS.length=n;
  criasRender();
  // teve cria → marca "Já teve 1º parto"
  const b1=$('f-b1'); if(b1&&n>0) b1.checked=true;
};
window.criasAlterar=function(d){ criasDefinir(CRIAS.length+d); };
window.criaSexo=function(i,sx){ criasLerTela(); if(CRIAS[i]){ CRIAS[i].sex=sx; criasRender(); } };
// Data e "cadastrar" mexem só na própria linha (sem redesenhar a lista),
// para o cursor não sumir do campo enquanto a pessoa digita.
window.criaData=function(i,v){
  if(!CRIAS[i]) return;
  CRIAS[i].date=v;
  if(!CRIAS[i].regTocado){ CRIAS[i].reg=criaJovem(v); criaAtualizarLinha(i); }
};
window.criaReg=function(i,on){ if(CRIAS[i]){ CRIAS[i].reg=!!on; CRIAS[i].regTocado=true; criaAtualizarLinha(i); } };
window.criaNum=function(i,v){ if(CRIAS[i]){ CRIAS[i].num=v; criasMsgNum(i); } };
function criaAtualizarLinha(i){
  const row=document.querySelector(`#f-crias-lista .cria-row[data-i="${i}"]`); const c=CRIAS[i];
  if(!row||!c) return;
  const cb=row.querySelector('.cria-reg'); if(cb) cb.checked=c.reg;
  const w=row.querySelector('.cria-num-wrap'); if(w) w.style.display=c.reg?'':'none';
  if(c.reg&&!String(c.num||'').trim()){
    c.num=proximoNumeroLivre(criasNumsReservados(i));
    const n=row.querySelector('.cria-num'); if(n) n.value=c.num;
  }
  criasMsgNum(i);
}
// Guarda o que já foi digitado antes de redesenhar as linhas.
function criasLerTela(){
  document.querySelectorAll('#f-crias-lista .cria-row').forEach(row=>{
    const i=+row.dataset.i; if(!CRIAS[i]) return;
    const d=row.querySelector('.cria-data'); if(d) CRIAS[i].date=d.value;
    const n=row.querySelector('.cria-num'); if(n) CRIAS[i].num=n.value;
  });
}
// Números já "reservados" neste formulário (a própria mãe + as outras crias).
function criasNumsReservados(excetoI){
  const r=[]; const m=$('f-id')?.value.trim(); if(m) r.push(m);
  CRIAS.forEach((c,j)=>{ if(j!==excetoI&&c.reg&&c.num) r.push(c.num); });
  return r;
}
function criasRender(){
  const lista=$('f-crias-lista'), cnt=$('f-crias-n');
  if(cnt) cnt.textContent=CRIAS.length;
  if(!lista) return;
  // sugere número livre para quem vai ser cadastrado e ainda está sem número
  CRIAS.forEach((c,i)=>{ if(c.reg&&!c.num) c.num=proximoNumeroLivre(criasNumsReservados(i)); });
  const hoje=new Date().isoLocal();
  lista.innerHTML=CRIAS.map((c,i)=>`
    <div class="cria-row" data-i="${i}" style="border-top:1px solid var(--border);padding:9px 0">
      <div class="flex items-center gap-8" style="flex-wrap:wrap">
        <strong style="min-width:56px;font-size:13px">Cria ${i+1}</strong>
        <button type="button" class="pill${c.sex==='F'?' active':''}" onclick="criaSexo(${i},'F')"
          style="${c.sex==='F'?'background:'+corSexo('F')+'33;border-color:'+corSexo('F'):''}">${ic('female',14)} Fêmea</button>
        <button type="button" class="pill${c.sex==='M'?' active':''}" onclick="criaSexo(${i},'M')"
          style="${c.sex==='M'?'background:'+corSexo('M')+'33;border-color:'+corSexo('M'):''}">${ic('male',14)} Macho</button>
        <input type="date" class="cria-data" value="${escAttr(c.date)}" max="${hoje}" title="Data de nascimento"
          oninput="criaData(${i},this.value)" onchange="criaData(${i},this.value)" style="width:auto;padding:6px 10px">
      </div>
      <div class="flex items-center gap-8 mt-6" style="flex-wrap:wrap">
        <label class="checkbox-row" style="font-size:12px"><input type="checkbox" class="cria-reg" ${c.reg?'checked':''}
          onchange="criaReg(${i},this.checked)"> Cadastrar no rebanho (está na fazenda)</label>
        <span class="cria-num-wrap" style="${c.reg?'':'display:none'}">
          <span class="text-xs text-muted">${rotuloNum()}:</span>
          <input class="cria-num" value="${escAttr(c.num)}" placeholder="Nº" oninput="criaNum(${i},this.value)" style="width:90px;padding:5px 8px">
          <span class="text-xs cria-num-msg"></span></span>
      </div>
    </div>`).join('') + (CRIAS.length?`<div class="text-xs text-muted mt-6">${ic('info',12)} Não sabe o dia? Use o dia 1º do mês. Gêmeos: lance as duas crias com a mesma data.</div>`:'');
  CRIAS.forEach((c,i)=>{ if(c.reg) criasMsgNum(i); });
}
// Aviso ao vivo do número da cria (mesma regra: único dentro do mesmo sexo).
function criasMsgNum(i){
  const row=document.querySelector(`#f-crias-lista .cria-row[data-i="${i}"]`);
  const el=row&&row.querySelector('.cria-num-msg'); const c=CRIAS[i];
  if(!el||!c) return;
  const prob=criaProblemaNumero(i);
  el.innerHTML=prob?`<span style="color:var(--danger)">${ic('x',12)} ${escHtml(prob)}</span>`
    :(c.num&&c.sex?`<span style="color:var(--accent)">${ic('check',12)} livre</span>`:'');
}
// Devolve o problema com o número da cria i (ou '' se estiver tudo certo).
function criaProblemaNumero(i){
  const c=CRIAS[i]; if(!c||!c.reg) return '';
  const n=limparNumero(c.num);
  if(!n) return 'informe o número';
  if(!c.sex) return '';
  const dup=animalComNumero(n,c.sex,null);
  if(dup) return `já existe ${c.sex==='M'?'macho':'fêmea'} nº ${numAnimal(dup)}`;   // texto puro: quem mostra escapa
  const mNum=limparNumero($('f-id')?.value), mSex=$('f-sex')?.value||'F';
  if(mNum&&c.sex===mSex&&normNum(mNum)===normNum(n)) return 'mesmo número da mãe';
  const outra=CRIAS.findIndex((o,j)=>j!==i&&o.reg&&o.sex===c.sex&&normNum(limparNumero(o.num))===normNum(n));
  if(outra>=0) return `repetido na cria ${outra+1}`;
  return '';
}
// Valida todas as crias antes de salvar. Devolve a mensagem do primeiro erro.
function criasValidar(maeNascimento){
  criasLerTela();
  const hoje=new Date().isoLocal();
  for(let i=0;i<CRIAS.length;i++){
    const c=CRIAS[i];
    if(!c.sex) return `Cria ${i+1}: escolha o sexo (fêmea ou macho).`;
    if(!c.date) return `Cria ${i+1}: informe a data de nascimento.`;
    if(c.date>hoje) return `Cria ${i+1}: a data de nascimento está no futuro.`;
    if(maeNascimento&&c.date<=maeNascimento) return `Cria ${i+1}: nasceu antes da mãe — confira as datas.`;
    const p=criaProblemaNumero(i); if(p) return `Cria ${i+1}: ${p}.`;
  }
  return '';
}
// Grava as crias: partos no histórico da mãe + crias marcadas no rebanho.
// Crias com a mesma data viram UM parto (gêmeos), como nos demais registros.
function criasSalvar(mae){
  if(!CRIAS.length) return {partos:0,cadastradas:0};
  if(!STATE.reproEvents) STATE.reproEvents=[];
  const maeNome=mae.name||('nº '+numAnimal(mae));
  const porData={};
  CRIAS.forEach(c=>{
    let calf=null;
    if(c.reg){
      const num=limparNumero(c.num);
      calf={ id:gerarIdInterno(num,c.sex), num, name:'', sex:c.sex, breed:mae.breed||'Mestiço',
        birthDate:c.date, status:'Ativo', lot:mae.lot||(STATE.pastures[0]?.name||''), weight:0,
        castrated:false, hadFirstBirth:false, motherId:mae.id, fatherId:null, photo:null,
        notes:`Cria de ${maeNome} — lançada no cadastro da mãe`, raising:mae.raising||'pasto' };
      STATE.animals.push(calf);   // entra antes da próxima, para o id interno nunca repetir
    }
    (porData[c.date]=porData[c.date]||[]).push({c,calf});
  });
  Object.keys(porData).sort().forEach(date=>{
    const grupo=porData[date];
    const desc=grupo.map(({c,calf})=>`${c.sex==='F'?'Bezerra':'Bezerro'}${calf?' nº '+calf.num:' (não cadastrado)'}`).join(' + ');
    const ids=grupo.filter(g=>g.calf).map(g=>g.calf.id);
    STATE.reproEvents.push({ id:uid(), animalId:mae.id, animalName:maeNome, type:'Parto', date,
      result:(grupo.length>1?'Gêmeos: ':'')+desc, calfId:ids[0]||null, calfIds:ids, confirmed:true,
      notes:'Lançado no cadastro da matriz' });
  });
  const i=STATE.animals.findIndex(x=>x.id===mae.id);
  if(i>=0) STATE.animals[i].hadFirstBirth=true;
  return {partos:Object.keys(porData).length, cadastradas:CRIAS.filter(c=>c.reg).length};
}

// v5.9: aviso ao vivo enquanto digita o número do animal.
window.checarNumeroForm=function(){
  const inp=$('f-id'), msg=$('f-id-msg'); if(!inp||!msg) return;
  const v=inp.value.trim(), sex=$('f-sex')?.value||'F';
  const exId=inp.dataset.exId||null;
  const ex=exId?STATE.animals.find(x=>x.id===exId):null;
  if(!v||(ex&&normNum(v)===normNum(numAnimal(ex))&&ex.sex===sex)){ msg.innerHTML=''; return; }
  const dup=animalComNumero(v,sex,exId);
  if(dup){
    msg.innerHTML=`<span style="color:var(--danger)">${ic('x',12)} Já existe ${sex==='M'?'um macho':'uma fêmea'} nº ${escHtml(numAnimal(dup))}${dup.name?' — '+escHtml(dup.name):''}</span>`;
    return;
  }
  const outro=animalComNumero(v,sex==='M'?'F':'M',exId);
  msg.innerHTML = outro
    ? `<span style="color:var(--info)">${ic('info',12)} Existe ${outro.sex==='M'?'um macho':'uma fêmea'} nº ${escHtml(v)} — pode usar para ${sexoNome(sex)}.</span>`
    : `<span style="color:var(--accent)">${ic('check',12)} Número livre</span>`;
};

window.toggleCastraField=function(){
  // v6.1: castrado não pode ser reprodutor
  const c=$('f-cast'), r=$('f-rep'); if(!c||!r) return;
  if(c.checked){ r.checked=false; r.disabled=true; } else r.disabled=false;
};

// ── Novo evento / editar ──────────────────────────────────────────────────────
// v6.2: a fêmea é escolhida pelo NÚMERO (o nome aparece embaixo). No parto,
// escolhe-se o sexo do bezerro; ao salvar ele entra no rebanho, ligado à mãe e
// ao pai, e a ficha dele abre para pôr o número do brinco.
// preset: { vaca: id, tipo: 'Parto' } — usado por "Registrar parto" e atalhos.
let RP_CRIAS=[{s:''}], RP_EDITANDO=null, RP_EDIT_VACA=null;
window.showReproForm=function(editId,preset){
  if(!guardWrite()) return;
  preset=preset||{};
  const ex=editId?STATE.reproEvents.find(r=>r.id===editId):null;
  RP_EDITANDO=ex?ex.id:null; RP_EDIT_VACA=ex?ex.animalId:null; RP_CRIAS=[{s:''}];
  const rot=rotuloNum();
  const fems=ordenarPorNumero(STATE.animals.filter(a=>a.sex==='F'&&a.status==='Ativo'));
  const vacaIni=STATE.animals.find(a=>a.id===(ex?ex.animalId:preset.vaca))||null;
  const tipoIni=ex?ex.type:(preset.tipo||'Gestação');
  // touros da propriedade - priorizando os do mesmo pasto da fêmea selecionada
  // v6.1: touro = reprodutor marcado (a lista completa é montada em updateBullsForFemale)
  const tourosTodos=tourosReprodutores();
  // Para exibição, touros do pasto da primeira fêmea ficarão no topo
  const primeiraFem=fems[0];
  const touros=primeiraFem
    ? [...tourosTodos.filter(t=>t.lot===primeiraFem.lot), ...tourosTodos.filter(t=>t.lot!==primeiraFem.lot)]
    : tourosTodos;
  // v6.1: ao editar, o pai já gravado precisa estar na lista (mesmo que não seja
  // touro marcado, tenha sido vendido ou castrado) — senão a edição apagaria o pai
  const paiEx=ex&&ex.fatherId&&ex.fatherId!=='__ia__'&&!touros.some(t=>t.id===ex.fatherId)?STATE.animals.find(a=>a.id===ex.fatherId):null;

  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">${rot==='BRINCO'?'Brinco':rot} da fêmea *</div>
        <input id="rp-num" list="rp-fems" autocomplete="off" placeholder="Digite o número — ex.: 15"
          value="${vacaIni?escAttr(numAnimal(vacaIni)):''}" oninput="rpFemeaDigitada()" onchange="rpFemeaDigitada()">
        <datalist id="rp-fems">${fems.map(a=>`<option value="${escAttr(numAnimal(a))}">${escHtml(a.name||'')}</option>`).join('')}</datalist>
        <input type="hidden" id="rp-a" value="${vacaIni?escAttr(vacaIni.id):''}">
        <div id="rp-fem-info" class="text-xs mt-4" style="min-height:16px"></div></div>
      <div class="form-group"><div class="label">Tipo de evento *</div>
        <select id="rp-t" onchange="updateReproFields()">
          ${['Gestação','Cobertura (Touro)','IA (Inseminação)','IATF','Parto','Aborto']
            .map(t=>`<option ${tipoIni===t?'selected':''}>${t}</option>`).join('')}
        </select></div>
    </div>

    <div id="rp-parto" class="mb-12" style="display:none"></div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label" id="rp-dlabel">Data da cobertura / confirmação *</div>
        <input type="date" id="rp-d" value="${ex?escHtml(ex.date):new Date().isoLocal()}" onchange="updateBirthEstimate();rpPartoRender()"></div>
      <div class="form-group"><div class="label">Reprodutor</div>
        <select id="rp-bull" onchange="toggleBullOther();checarParentescoRepro();checarTouroMarcado()">
          <option value="">— não informado —</option>
          ${touros.map(t=>`<option value="${escAttr(t.id)}" ${ex&&ex.fatherId===t.id?'selected':''}>${escHtml(t.name||numAnimal(t))} #${escHtml(numAnimal(t))} (${escHtml(t.breed||'')})</option>`).join('')}
          ${paiEx?`<option value="${escAttr(paiEx.id)}" selected>${escHtml(paiEx.name||numAnimal(paiEx))} #${escHtml(numAnimal(paiEx))}</option>`:''}
          <option value="__ia__" ${ex&&ex.fatherId==='__ia__'?'selected':''}>Sêmen / IA (informar raça)</option>
        </select></div>
    </div>

    <div id="rp-parentesco" class="mb-12" style="display:none"></div>
    <div id="rp-touro-aviso" class="mb-12" style="display:none"></div>

    <div id="rp-other-wrap" style="display:none" class="form-group mb-12">
      <div class="label">Raça / doador do sêmen (IA) ou touro externo</div>
      <input id="rp-f" value="${escHtml(ex?(ex.fatherBreed||''):'')}" placeholder="Ex: Senepol touro BH123, Angus importado">
      <div class="text-xs text-muted mt-4">Para IA: informe a raça e o código do touro doador se disponível.</div>
    </div>
    <div id="rp-ia-date-wrap" style="display:none" class="form-group mb-12" data-outra="${ex&&ex.iaDate&&ex.iaDate!==ex.date?1:''}">
      <div class="label">Data da inseminação</div>
      <input type="date" id="rp-ia-date" value="${ex?(escHtml(ex.iaDate||'')):''}" onchange="updateBirthEstimate()">
      <div class="text-xs text-muted mt-4">O dia em que o sêmen foi aplicado. A previsão do parto conta a partir dele.</div>
    </div>
    <div id="rp-ia-quem" style="display:none" class="mb-12">
      <div class="grid-2 gap-12"><div class="form-group"><div class="label">Quem inseminou</div><input id="rp-tec" value="${ex?escAttr(ex.tecnico||''):''}" placeholder="Opcional" maxlength="60"></div>
        ${(STATE.stock||[]).some(x=>x.kind==='Sêmen')&&planAllows('stock')?`<div class="form-group"><div class="label">Sêmen do estoque</div><select id="rp-sem" onchange="rpSemen()">${Lida.opcoesEstoque(['Sêmen'],ex?((STATE.stockMoves||[]).find(m=>m.ref&&m.ref.k==='ia'&&m.ref.id===ex.id)||{}).itemId||'':'')}</select></div>`:''}</div>
    </div>

    <div id="rp-estimate" class="card card-sm mb-12" style="background:var(--bg);display:none"></div>

    <div id="rp-gest-natural" class="form-group mb-12" style="display:none">
      <div class="label">Estimativa: quando o CIO parou? <span style="color:var(--muted);font-weight:400">(opcional)</span></div>
      <input type="date" id="rp-cio" value="${ex?(escHtml(ex.cioStopDate||'')):''}" onchange="updateBirthEstimateFromCio()">
      <div class="text-xs text-muted mt-4">Se você não sabe quando ocorreu a cobertura, informe quando notou que o CIO parou.
      O sistema vai estimar que a prenhez ocorreu ~30 dias antes disso para calcular o parto.</div>
    </div>

    <div class="form-group mb-12" id="rp-r-wrap"><div class="label">Resultado / Descrição</div>
      <input id="rp-r" value="${ex?escAttr(ex.result||''):''}" placeholder="Ex: prenhez confirmada por ultrassom"></div>
    <div class="form-group mb-12"><div class="label">Observações</div>
      <textarea id="rp-n" rows="2" placeholder="Ex: parto normal, sem ajuda">${ex?escHtml(ex.notes||''):''}</textarea></div>
    <label class="checkbox-row" id="rp-c-wrap"><input type="checkbox" id="rp-c" ${!ex||ex.confirmed?'checked':''}> Confirmado (toque / ultrassom)</label>`;

  openModal(ex?`${ic('edit',18)} Editar evento`:preset.tipo==='Parto'?`${ic('baby',18)} Registrar parto`:`${ic('baby',18)} Novo Evento Reprodutivo`,body,async close=>{
    const aId=$('rp-a').value, a=STATE.animals.find(x=>x.id===aId);
    if(!a){ toast($('rp-num').value.trim()?'Não achei essa fêmea — confira o número.':'Digite o número da fêmea.','error'); $('rp-num').focus(); return; }
    const tipo=$('rp-t').value;
    const bull=$('rp-bull').value;
    const touro=bull&&bull!=='__ia__'?STATE.animals.find(x=>x.id===bull):null;
    const date=$('rp-d').value;
    // v6.2: parto — data válida e o que nasceu (sexo de cada bezerro ou "nasceu morto")
    const partoJaTemCria=!!(ex&&(ex.calfId||(ex.calfIds||[]).length));
    const crias=(tipo==='Parto'&&!partoJaTemCria)?RP_CRIAS.filter(c=>c.s):[];
    if(tipo==='Parto'){
      if(!date){ toast('Informe a data do parto.','error'); return; }
      if(date>hojeISO()){ toast('A data do parto não pode ser depois de hoje.','error'); $('rp-d').focus(); return; }
      if(!ex&&crias.length<RP_CRIAS.length){
        toast(RP_CRIAS.length>1?'Escolha o sexo dos dois bezerros (ou "Nasceu morto").':'Escolha o sexo do bezerro (ou "Nasceu morto").','error');
        const b=document.querySelector('#rp-parto .pill'); if(b) b.focus(); return;
      }
    }
    // v6.0: previsão pela raça da vaca e pela data do serviço (IA: data da inseminação)
    const eIA=/^IA/.test(tipo), iaDia=rpVeIA()?$('rp-ia-date').value||(eIA?date:''):eIA?date:$('rp-ia-date')?.value||'';   // 6.8: na inseminação, a data do evento já é a dela
    const servData=iaDia||date;
    const pred=servData?isoLocal(addDias(servData,diasGestacao(a))):null;
    // v6.0: parentesco próximo com o touro → pede confirmação uma vez
    const rel=(touro&&a)?parentesco(a,touro):null;
    if(rel&&rel.grau==='alto'&&!window._rpParentescoOk&&tipo!=='Parto'&&tipo!=='Aborto'){
      confirmDialog(`<b>${escHtml(touro.name||('touro nº '+numAnimal(touro)))}</b> ${escHtml(rel.texto)}.<br>Cruzamento entre parentes tão próximos aumenta o risco de bezerros fracos ou com defeito.<br><br>Registrar mesmo assim?`,
        ()=>{ window._rpParentescoOk=true; const b=document.getElementById('modal-save'); if(b) b.click(); });
      return;
    }
    window._rpParentescoOk=false;

    // "...ex" guarda o que o formulário não mostra (ex.: o bezerro ligado ao
    // parto). Antes, editar um parto apagava a ligação com o bezerro.
    const ev={...(ex||{}),
      id: ex?ex.id:uid(),
      animalId:aId, animalName:a?(a.name||numAnimal(a)):aId,
      type:tipo, date,
      result:$('rp-r').value.trim(),
      fatherId: bull||null,
      fatherName: touro?(touro.name||numAnimal(touro)):(bull==='__ia__'?'IA / Sêmen':''),
      fatherBreed: touro?touro.breed:$('rp-f')?.value.trim()||'',
      predictedDate: (tipo==='Gestação'||tipo.includes('Cobertura')||tipo.includes('IA')||tipo==='IATF')?pred:null,
      confirmed:tipo==='Parto'?true:$('rp-c').checked,
      cioStopDate:$('rp-cio')?.value||null,
      iaDate:iaDia||null,
      notes:$('rp-n').value.trim(),
      closed: ex?ex.closed:false,
      tecnico:TIPOS_SERVICO.includes(tipo)&&tipo!=='Cobertura (Touro)'?$('rp-tec')?.value.trim()||'':'',
    };
    if($('rp-sem')){ Lida.desfazerBaixa('ia',ev.id); if($('rp-sem').value&&/^IA/.test(tipo)) Lida.baixar('ia',ev.id,$('rp-sem').value,1,ev.iaDate||date,ev.animalName); }   // 6.8: uma dose

    // v6.2: parto — o bezerro entra no rebanho ligado à mãe e ao pai
    const criados=[];
    if(tipo==='Parto'&&crias.length){
      const maeNome=a.name||('nº '+numAnimal(a));
      const semen=!touro&&(bull==='__ia__'||!bull)?($('rp-f')?.value.trim()||''):'';
      const ligados=[], desc=[];
      let mortos=0;
      crias.forEach(c=>{
        if(c.s==='morto'){ mortos++; desc.push('Natimorto'); return; }
        if(c.s==='existente'){ const x=STATE.animals.find(y=>y.id===c.id); if(x){ ligados.push(x); desc.push(`${x.sex==='F'?'Bezerra':'Bezerro'} nº ${numAnimal(x)}`); } return; }
        const num=proximoNumeroLivre(), id=gerarIdInterno(num,c.s);
        const calf={ id, num, name:'', sex:c.s, breed:racaDaCria(a,touro?touro.breed:semen), birthDate:date, status:'Ativo',
          lot:a.lot||(STATE.pastures[0]?.name||''), weight:0, castrated:false, hadFirstBirth:false, reprodutor:false,
          motherId:a.id, fatherId:touro?touro.id:null, photo:null,
          notes:`Nascid${c.s==='F'?'a':'o'} de ${maeNome}${semen?' — pai: '+semen:''}`, raising:a.raising||'pasto' };
        STATE.animals.push(calf);   // entra antes do próximo: o número e a chave nunca repetem
        criados.push(calf); desc.push(`${c.s==='F'?'Bezerra':'Bezerro'} nº ${num}`);
      });
      const ids=[...ligados,...criados].map(x=>x.id);
      ev.calfId=ids[0]||null; ev.calfIds=ids;
      // parto antigo editado: a descrição que a pessoa tinha escrito vai para as observações
      if(ex&&ex.result&&!(ev.notes||'').includes(ex.result)) ev.notes=(ev.notes?ev.notes+' — ':'')+ex.result;
      ev.result=(crias.length>1?'Gêmeos: ':'')+desc.join(' + ');
    }

    if(ex){ const i=STATE.reproEvents.findIndex(x=>x.id===ex.id); STATE.reproEvents[i]=ev; }
    else STATE.reproEvents.push(ev);
    // v6.1: o macho usado para procriar passa a ser touro (reprodutor)
    if(touro&&touro.sex==='M'&&touro.status==='Ativo'&&!touro.castrated&&!touro.reprodutor&&tipo!=='Aborto'){
      touro.reprodutor=true;
      setTimeout(()=>toast(`${touro.name||('Nº '+numAnimal(touro))} agora está marcado como touro (reprodutor).`,'info'),400);
    }

    if(tipo==='Parto'){const i=STATE.animals.findIndex(x=>x.id===aId);if(i>=0)STATE.animals[i].hadFirstBirth=true;}
    // v6.0: parto/aborto encerra a gestação e os serviços em aberto dessa vaca
    // (antes, lançado por aqui, a gestação ficava pendente para sempre)
    if(tipo==='Parto'||tipo==='Aborto'){
      STATE.reproEvents.forEach(r=>{ if(r.id!==ev.id&&r.animalId===aId&&!r.closed&&(r.type==='Gestação'||TIPOS_SERVICO.includes(r.type))&&r.date<=date) r.closed=true; });
    }
    await saveState();
    if(tipo==='Parto'&&ev.calfIds&&ev.calfIds.length&&!partoJaTemCria){
      toast(criados.length
        ?`Parto registrado! ${criados.map(c=>`${c.sex==='F'?'Bezerra':'Bezerro'} nº ${c.num}`).join(' e ')} ${criados.length>1?'entraram':'entrou'} no rebanho.`
        :'Parto registrado e ligado à cria que já estava cadastrada.');
    } else toast(ex?'Atualizado!':'Registrado!');
    close(); renderRepro();
    // abre a ficha do(s) bezerro(s) para pôr o número do brinco (e o que mais quiser)
    if(criados.length) setTimeout(()=>abrirFichasCrias(criados.map(c=>c.id)),120);
  });

  window._rpParentescoOk=false;
  setTimeout(()=>{rpFemeaDigitada();updateBullsForFemale();updateReproFields();toggleBullOther();updateBirthEstimate();checarParentescoRepro();},60);
};

// v6.2: digitou o número da fêmea → acha a fêmea (ou pelo nome) e mostra quem é
window.rpFemeaDigitada=function(){
  const inp=$('rp-num'), hid=$('rp-a'); if(!inp||!hid) return;
  const txt=inp.value.trim();
  const cand=STATE.animals.filter(a=>a.sex==='F'&&(a.status==='Ativo'||a.id===RP_EDIT_VACA));
  let fem=null;
  if(txt){
    const n=normNum(limparNumero(txt));
    fem=cand.find(a=>normNum(numAnimal(a))===n)||null;
    if(!fem){ const t=normCab(txt); const porNome=cand.filter(a=>a.name&&normCab(a.name)===t); if(porNome.length===1) fem=porNome[0]; }
  }
  const antes=hid.value; hid.value=fem?fem.id:'';
  const info=$('rp-fem-info');
  if(info){
    if(!txt) info.innerHTML='';
    else if(fem){
      const m=calcAgeMonths(fem.birthDate);
      info.innerHTML=`<span style="color:var(--accent);font-weight:700">${ic('check',12)} ${escHtml(fem.name||('Fêmea nº '+numAnimal(fem)))}</span><span class="text-muted"> — ${escHtml(classifyAnimal(fem))}${fem.breed?' · '+escHtml(fem.breed):''}${m!=null?' · '+(m>=24?Math.floor(m/12)+' anos':m+' meses'):''}${fem.lot?' · '+escHtml(fem.lot):''}</span>`;
    } else {
      const outra=STATE.animals.find(a=>a.sex==='F'&&normNum(numAnimal(a))===normNum(limparNumero(txt)));
      info.innerHTML=`<span style="color:var(--danger)">${ic('x',12)} ${outra?`A fêmea nº ${escHtml(numAnimal(outra))} está como ${escHtml(outra.status)}.`:`Nenhuma fêmea nº ${escHtml(txt)} no rebanho.`}</span>`;
    }
  }
  if(hid.value!==antes){ RP_CRIAS=RP_CRIAS.map(c=>c.s==='existente'?{s:''}:c); updateBullsForFemale(); checarParentescoRepro(); updateBirthEstimate(); rpAutoPai(); }
  rpPartoRender();
};

// v6.2: no parto, já traz o pai da gestação em andamento (cobertura/IA lançada antes)
window.rpAutoPai=function(){
  if(RP_EDITANDO||$('rp-t')?.value!=='Parto') return;
  const fem=STATE.animals.find(a=>a.id===$('rp-a')?.value);
  const g=fem?paiDaGestacao(fem):null;
  if(!g){ const t=fem?Lida.paiPeloPasto(fem,$('rp-d')?.value||hojeISO()):null; if(t&&t.length===1&&!$('rp-bull').value){ updateBullsForFemale(t[0].id); toggleBullOther(); checarParentescoRepro(); } return; }   // 6.8: o touro que estava no pasto com ela
  updateBullsForFemale(g.fatherId||'');
  if(g.fatherBreed&&(!g.fatherId||g.fatherId==='__ia__')&&$('rp-f')) $('rp-f').value=g.fatherBreed;
  toggleBullOther(); checarParentescoRepro();
};

// v6.2: bloco "o que nasceu?" do parto
window.rpPartoRender=function(){
  const box=$('rp-parto'); if(!box) return;
  const tipo=$('rp-t')?.value;
  ['rp-r-wrap','rp-c-wrap'].forEach(id=>{ const el=$(id); if(el) el.style.display=tipo==='Parto'?'none':''; });
  if(tipo!=='Parto'){ box.style.display='none'; box.innerHTML=''; return; }
  box.style.display='';
  const ex=RP_EDITANDO?STATE.reproEvents.find(r=>r.id===RP_EDITANDO):null;
  const ids=ex?(ex.calfIds&&ex.calfIds.length?ex.calfIds:(ex.calfId?[ex.calfId]:[])):[];
  const fem=STATE.animals.find(a=>a.id===$('rp-a')?.value);
  const cab=`<div class="section-title mb-8" style="font-size:14px">${ic('baby',16)} O que nasceu?</div>`;
  if(ids.length){
    box.innerHTML=`<div class="card card-sm" style="background:var(--bg)">${cab}
      <div class="text-sm">${ids.map(id=>{const c=STATE.animals.find(x=>x.id===id);return c?`<a href="#" onclick="document.querySelectorAll('.modal-overlay').forEach(o=>o.remove());showAnimalDetail(${jsAttr(id)});return false">${ic(c.sex==='F'?'female':'male',14)} ${c.sex==='F'?'Bezerra':'Bezerro'} nº ${escHtml(numAnimal(c))}${c.name?' — '+escHtml(c.name):''}</a>`:'(cria excluída)';}).join('<br>')}</div>
      <div class="text-xs text-muted mt-6">Para mudar número, nome, raça ou peso, abra a ficha do bezerro.</div></div>`;
    return;
  }
  const g=fem?paiDaGestacao(fem):null, sit=fem?situacaoReprodutiva(fem):null;
  const gestTxt=sit&&!ex?`<div class="text-xs mb-8" style="color:var(--info)">${ic('info',12)} ${sit.confirmada?'Prenhez confirmada':escHtml(sit.ev.type)} em ${fmtDate(sit.ev.date)}${paiDoEvento(g)?' · pai: '+escHtml(paiDoEvento(g)):''} · previsão ${fmtDate(sit.previsao)}</div>`:'';
  const noPasto=fem&&!g&&!ex?Lida.paiPeloPasto(fem,$('rp-d')?.value||hojeISO()):null;   // 6.8
  const pastoTxt=noPasto?`<div class="text-xs mb-8" style="color:var(--info)">${ic('info',12)} ${noPasto.length===1?`Pai provável: <b>${escHtml(noPasto[0].name||'nº '+numAnimal(noPasto[0]))}</b>. Ele estava no pasto com ela na época.`:`Pai: um destes, que estavam no pasto com ela: <b>${noPasto.map(t=>escHtml(t.name||'nº '+numAnimal(t))).join(', ')}</b>. Escolha se souber qual.`}</div>`:'';
  const ja=fem?criasSemParto(fem,$('rp-d')?.value||hojeISO()):[];
  const usando=RP_CRIAS.find(c=>c.s==='existente');
  const jaTxt=ja.length&&!usando?`<div class="alert-bar mb-8" style="background:var(--warn-dim);border:1px solid #e6a81766"><span class="alert-icon">${ic('warning',16)}</span>
      <div class="text-xs" style="color:var(--warn)">Esta vaca já tem cria cadastrada nascida perto dessa data:
      ${ja.map(c=>`<b>nº ${escHtml(numAnimal(c))}</b> (${c.sex==='F'?'fêmea':'macho'}, ${fmtDate(c.birthDate)})
        <button type="button" class="btn btn-secondary btn-sm" style="margin:2px 4px" onclick="rpUsarCria(${jsAttr(c.id)})">É ela — ligar ao parto</button>`).join(' ')}
      </div></div>`:'';
  const pill=(i,v,rot,icone,cor)=>{ const on=RP_CRIAS[i].s===v; return `<button type="button" class="pill${on?' active':''}" onclick="rpCriaSexo(${i},${jsAttr(v)})"
      style="font-size:14px;padding:8px 14px;${on?'background:'+cor+'33;border-color:'+cor+';color:var(--text)':''}">${ic(icone,15)} ${rot}</button>`; };
  const linhas=RP_CRIAS.map((c,i)=>c.s==='existente'
    ? (()=>{ const x=STATE.animals.find(y=>y.id===c.id); return `<div class="flex items-center gap-8 mb-8" style="flex-wrap:wrap">
        ${RP_CRIAS.length>1?`<strong style="min-width:26px">${i+1}º</strong>`:''}
        <span style="color:var(--accent);font-weight:600">${ic('check',14)} Cria já cadastrada: nº ${escHtml(x?numAnimal(x):'?')}</span>
        <button type="button" class="btn-ghost btn-sm" onclick="rpCriaSexo(${i},'')">desfazer</button></div>`; })()
    : `<div class="flex items-center gap-8 mb-8" style="flex-wrap:wrap">
        ${RP_CRIAS.length>1?`<strong style="min-width:26px">${i+1}º</strong>`:''}
        ${pill(i,'F','Fêmea','female',corSexo('F'))}${pill(i,'M','Macho','male',corSexo('M'))}${pill(i,'morto','Nasceu morto','skull','#e05252')}
      </div>`).join('');
  box.innerHTML=`<div class="card card-sm" style="background:var(--bg);border:1px solid ${corSexo('F')}44">${cab}${gestTxt}${pastoTxt}${jaTxt}
    ${ex?`<div class="text-xs text-muted mb-8">Este parto ainda não tem bezerro ligado. Escolha o sexo para cadastrar agora (ou deixe em branco).</div>`:''}
    ${linhas}
    <div class="flex items-center gap-10" style="flex-wrap:wrap">
      <button type="button" class="btn-ghost btn-sm" onclick="rpGemeos(${RP_CRIAS.length>1?'false':'true'})">${RP_CRIAS.length>1?'Foi um só':'+ Gêmeos'}</button>
      <span class="text-xs text-muted">Ao salvar, ${RP_CRIAS.length>1?'os bezerros entram':'o bezerro entra'} no rebanho já ligado${RP_CRIAS.length>1?'s':''} à mãe${g&&g.fatherId&&g.fatherId!=='__ia__'?' e ao pai':''}, e a ficha abre para você pôr o número do brinco.</span>
    </div></div>`;
};
window.rpCriaSexo=function(i,s){ if(RP_CRIAS[i]){ RP_CRIAS[i]={s}; rpPartoRender(); } };
window.rpGemeos=function(on){ RP_CRIAS=on?[RP_CRIAS[0]||{s:''},{s:''}]:[RP_CRIAS[0]||{s:''}]; rpPartoRender(); };
window.rpUsarCria=function(id){ RP_CRIAS=[{s:'existente',id}]; rpPartoRender(); };

// v6.2: abre a ficha de cada bezerro recém-cadastrado, um depois do outro
window.abrirFichasCrias=function(ids){
  const fila=(ids||[]).filter(id=>STATE.animals.some(a=>a.id===id));
  if(!fila.length) return;
  showAnimalForm(fila[0],{cria:true,depois:fila.length>1?()=>abrirFichasCrias(fila.slice(1)):null});
};

window.updateBullsForFemale=function(forcar){
  const femId=$('rp-a')?.value;
  const fem=STATE.animals.find(a=>a.id===femId);
  // v6.1: lista principal = touros marcados como reprodutores
  const tourosTodos=tourosReprodutores();
  const sorted=fem?[...tourosTodos.filter(t=>t.lot===fem.lot),...tourosTodos.filter(t=>t.lot!==fem.lot)]:tourosTodos;
  const outros=ordenarPorNumero(machosNaoMarcados());
  const sel=$('rp-bull');
  if(!sel) return;
  const cur=typeof forcar==='string'?forcar:sel.value;   // v6.2: o parto puxa o pai da gestação
  // v6.0: touros sem parentesco primeiro (mesmo pasto antes); parentes no fim,
  // marcados com ⚠. O touro já escolhido continua na lista mesmo que tenha
  // sido vendido/castrado — senão editar um evento antigo apagaria o pai.
  const rel=t=>fem?parentesco(fem,t):null;
  const ordenados=[...sorted.filter(t=>!rel(t)),...sorted.filter(t=>rel(t))];
  const atual=cur&&cur!=='__ia__'&&!ordenados.some(t=>t.id===cur)&&!outros.some(t=>t.id===cur)?STATE.animals.find(a=>a.id===cur):null;
  const op=(t,extra)=>{const r=rel(t);return `<option value="${escAttr(t.id)}"${t.id===cur?' selected':''}>${r?'⚠ ':''}${t.lot===fem?.lot&&!r?'★ ':''}${escHtml(t.name||numAnimal(t))} #${escHtml(numAnimal(t))} (${escHtml(t.breed||'')}${t.lot?' · '+escHtml(t.lot):''})${r?' — '+r.curto:''}${extra||''}</option>`;};
  sel.innerHTML=`<option value="">${ordenados.length?'— não informado —':'— nenhum touro marcado —'}</option>
    ${ordenados.map(t=>op(t)).join('')}
    ${outros.length?`<optgroup label="Outros machos (não marcados como touro — viram touro se usados aqui)">${[...outros.filter(t=>!rel(t)),...outros.filter(t=>rel(t))].map(t=>op(t)).join('')}</optgroup>`:''}
    ${atual?op(atual,atual.status!=='Ativo'?' — não está mais no rebanho ativo':(atual.castrated?' — castrado':'')):''}
    <option value="__ia__"${cur==='__ia__'?' selected':''}> Sêmen / IA (informar raça)</option>`;
  checarTouroMarcado();
};
// v6.1: avisa quando o macho escolhido ainda não é touro (vai passar a ser ao salvar)
window.checarTouroMarcado=function(){
  const box=$('rp-touro-aviso'); if(!box) return;
  const bull=$('rp-bull')?.value;
  const m=bull&&bull!=='__ia__'?STATE.animals.find(a=>a.id===bull):null;
  if(m&&m.sex==='M'&&m.status==='Ativo'&&!m.reprodutor&&!m.castrated){
    box.style.display='';
    box.innerHTML=`<div class="alert-bar" style="background:var(--info-dim);border:1px solid #3d8fe044"><span class="alert-icon">${ic('info',16)}</span>
      <div class="text-xs" style="color:var(--info)"><b>${escHtml(m.name||('nº '+numAnimal(m)))}</b> ainda não está marcado como touro.
      Ao salvar, ele passa a ser <b>touro (reprodutor)</b>.</div></div>`;
  } else if(!tourosReprodutores().length&&!bull){
    box.style.display='';
    box.innerHTML=`<div class="text-xs text-muted">Nenhum touro marcado ainda. Escolha um macho da lista (ele vira touro), use Sêmen / IA,
      ou <a href="#" onclick="showTourosForm();return false">marque os touros do rebanho</a>.</div>`;
  } else { box.style.display='none'; box.innerHTML=''; }
};

// v6.0: aviso de parentesco entre a vaca e o touro escolhidos.
window.checarParentescoRepro=function(){
  const box=$('rp-parentesco'); if(!box) return;
  const fem=STATE.animals.find(a=>a.id===$('rp-a')?.value);
  const bull=$('rp-bull')?.value;
  const touro=bull&&bull!=='__ia__'?STATE.animals.find(a=>a.id===bull):null;
  const rel=fem&&touro?parentesco(fem,touro):null;
  if(!rel){ box.style.display='none'; box.innerHTML=''; return; }
  const cor={alto:['var(--danger)','var(--danger-dim)','#e0525266'],medio:['var(--warn)','var(--warn-dim)','#e6a81766'],baixo:['var(--info)','var(--info-dim)','#3d8fe044']}[rel.grau];
  const risco={alto:'Risco ALTO de consanguinidade: bezerros com mais chance de nascer fracos, com defeitos e crescer menos.',
               medio:'Risco MÉDIO de consanguinidade: evite repetir este cruzamento.',
               baixo:'Parentesco distante: risco baixo, mas prefira um touro sem parentesco se tiver.'}[rel.grau];
  box.style.display='';
  box.innerHTML=`<div class="alert-bar" style="background:${cor[1]};border:1px solid ${cor[2]}">
    <span class="alert-icon">${ic('warning',16)}</span>
    <div class="text-xs" style="color:${cor[0]}"><b>${escHtml(touro.name||('Touro nº '+numAnimal(touro)))} ${escHtml(rel.texto)}.</b><br>${risco}
    Use outro touro ou sêmen (IA).</div></div>`;
};
// Abre o formulário de reprodução já com a fêmea e o tipo escolhidos.
window.reproRapido=function(animalId,tipo){ showReproForm(null,{vaca:animalId,tipo}); };

window.updateReproFields=function(){
  const t=$('rp-t')?.value, lb=$('rp-dlabel');
  if(lb) lb.textContent = t==='Parto' ? 'Data do parto *' : t==='Aborto' ? 'Data do aborto *' : /^IA/.test(t||'') ? 'Data da inseminação *'
    : t==='Cobertura (Touro)' ? 'Data da cobertura *' : 'Data da cobertura / confirmação *';
  // 6.8: na inseminação o pai é sêmen; antes, os campos dela só apareciam depois de escolher o reprodutor
  const b=$('rp-bull'); if(b&&!RP_EDITANDO){ if(/^IA/.test(t||'')&&!b.value) b.value='__ia__'; else if(t==='Cobertura (Touro)'&&b.value==='__ia__') b.value=''; }
  toggleBullOther();
  // Mostrar campo de CIO apenas para cobertura natural
  const natWrap=$('rp-gest-natural');
  if(natWrap) natWrap.style.display=(t==='Cobertura (Touro)')?'':'none';
  updateBirthEstimate();
  rpAutoPai(); rpPartoRender();   // v6.2
};

window.rpSemen=function(){ const it=(STATE.stock||[]).find(x=>x.id===$('rp-sem').value); if(!it) return; $('rp-bull').value='__ia__'; toggleBullOther(); $('rp-f').value=it.name; checarParentescoRepro(); checarTouroMarcado(); };
window.toggleBullOther=function(){
  const v=$('rp-bull')?.value, w=$('rp-other-wrap');
  const iaw=$('rp-ia-date-wrap'), quem=$('rp-ia-quem');
  const t=$('rp-t')?.value||'', eIA=/^IA/.test(t);
  if(w) w.style.display = (v==='__ia__'||v==='') ? '' : 'none';
  // a segunda data só serve para a gestação de sêmen (e para inseminação antiga que tinha as duas). No parto não aparece.
  if(iaw) iaw.style.display = (t==='Gestação'&&v==='__ia__')||(eIA&&iaw.dataset.outra) ? '' : 'none';
  if(quem) quem.style.display = eIA ? '' : 'none';
};
const rpVeIA=()=>{ const w=$('rp-ia-date-wrap'); return !!w&&w.style.display!=='none'; };

window.updateBirthEstimate=function(){
  const t=$('rp-t')?.value, d=$('rp-d')?.value, box=$('rp-estimate');
  const natBox=$('rp-gest-natural');
  if(!box) return;
  const gestacao = ['Gestação','Cobertura (Touro)','IA (Inseminação)','IATF'].includes(t);
  // Mostrar campo de CIO para cobertura natural
  if(natBox) natBox.style.display = (t==='Cobertura (Touro)'||t==='Gestação') ? '' : 'none';
  if(!gestacao||!d){ box.style.display='none'; return; }
  // v6.0: duração pela raça da vaca (ou fixa na Config. Rebanho); IA conta da inseminação
  const fem=STATE.animals.find(a=>a.id===$('rp-a')?.value);
  const ia=rpVeIA()?$('rp-ia-date').value:'';
  const base=ia||d;
  const dur=diasGestacao(fem);
  const fixo=parseInt(configRebanho().gestationDays,10)>=260;
  const pred=addDias(base,dur);
  const dias=diasAte(pred);
  box.style.display='';
  box.innerHTML=`
    <div class="flex items-center gap-12">
      <span style="font-size:26px">${ic('calendar',16)}</span>
      <div>
        <div class="label" style="margin:0">Previsão do parto (${dur} dias${fixo?'':fem&&fem.breed?' — '+escHtml(fem.breed):''})</div>
        <div style="font-weight:700;font-size:17px;color:var(--accent)">${fmtDate(pred)}</div>
        <div class="text-xs text-muted">${dias>0?`faltam ${dias} dias`:dias===0?'é hoje':`${Math.abs(dias)} dias atrás`}${t==='Gestação'?' · se houver cobertura lançada antes, a previsão conta a partir dela':''}</div>
      </div>
    </div>`;
};

window.updateBirthEstimateFromCio=function(){
  const cio=$('rp-cio')?.value;
  if(!cio) return;
  // Estimate conception = CIO stop - 30 days
  const concepD = dataLocal(cio); concepD.setDate(concepD.getDate()-30);
  const dateField = $('rp-d');
  if(dateField && !dateField.value) dateField.value = concepD.isoLocal();
  updateBirthEstimate();
};

// ── DEATHS ─────────────────────────────────────────────────────────────────────
// Chamado automaticamente quando um animal é marcado como Morto no formulário
window.promptDeathCause=function(animal, species){
  const isBov = species==='Bovino', nome=animal.name||(isBov?numAnimal(animal):animal.subtype||species);
  // O óbito entra já: se a pessoa fechar sem dizer a causa, o animal não fica morto e fora da lista de óbitos.
  const reg=guardarEm('deaths',null,{animalId:animal.id,animalName:nome,brinco:isBov?numAnimal(animal):'',species,date:hojeISO(),cause:'',lot:animal.lot||'',weight:animal.weight||0,notes:'',reportedBy:''});
  saveState();
  const emoji = isBov ? 'cow' : (SPECIES_CONFIG[species]?.emoji||'paw');
  const body=`
    <div class="alert-bar mb-16" style="background:var(--danger-dim);border:1px solid #e0525244">
      <span style="font-size:22px">${ic('skull',16)}</span>
      <div>
        <div style="font-weight:600;color:var(--danger);font-size:14px">${isBov?ic('cow',16):emoji} ${escHtml(animal.name||(isBov?numAnimal(animal):animal.subtype))} saiu da contagem de vivos</div>
        <div class="text-xs text-muted mt-2">Registre a causa abaixo. O óbito já foi lançado.</div>
      </div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Data do óbito</div><input type="date" id="pd-d" value="${new Date().isoLocal()}"></div>
      <div class="form-group"><div class="label">Peso na morte (kg)</div><input type="number" id="pd-w" value="${escHtml(animal.weight||'')}"></div>
    </div>
    <div class="form-group mb-12"><div class="label">Causa do óbito</div>
      <select id="pd-c" onchange="olharSinal(this,'pd-def')"><option value="">Selecionar...</option>${DEATH_CAUSES.map(c=>`<option>${c}</option>`).join('')}</select>
    </div>
    ${Lida.faixaDaDefesa('pd-def')}
    <div class="form-group mb-12"><div class="label">Registrado por</div><input id="pd-who" placeholder="Nome do responsável"></div>
    <div class="form-group"><div class="label">Observações</div><textarea id="pd-obs" rows="2" placeholder="Detalhes do ocorrido..."></textarea></div>`;

  openModal(`${ic('skull',18)} Registrar Causa do Óbito`,body,async close=>{
    Object.assign(reg,{date:$('pd-d').value,cause:$('pd-c').value,weight:parseFloat($('pd-w').value)||animal.weight||0,notes:$('pd-obs').value.trim(),reportedBy:$('pd-who').value.trim()});
    await saveState();
    toast(`Óbito de ${nome} registrado.`,'warn');
    close();
    navigate('deaths');
  });
};

// Cavalo, porco e galinha não têm brinco: até a 6.4 saía no lugar o código interno deles.
const brincoDoObito = d => d.species&&d.species!=='Bovino'&&d.brinco===d.animalId ? '—' : d.brinco||'—';
function renderDeaths() {
  $('topbar-actions').innerHTML=`<button class="btn btn-danger" onclick="showDeathForm()">${ic('skull',16)} Registrar Óbito</button>`;

  // Live counts = only Ativo animals
  const bovVivos  = STATE.animals.filter(a=>a.status==='Ativo').length;
  const outVivos  = (STATE.otherAnimals||[]).filter(o=>o.status==='Ativo').length;
  const totalVivos = bovVivos + outVivos;
  const totalKg   = STATE.deaths.reduce((s,d)=>s+(d.weight||0),0);
  const sorted    = [...STATE.deaths].sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));

  $('content').innerHTML=`
    <!-- Banner de animais vivos vs óbitos -->
    <div class="card mb-16" style="background:linear-gradient(135deg,#2a1515,#19241f);border-color:#e0525244">
      <div class="flex items-center justify-between">
        <div class="flex gap-24 items-center">
          <div>
            <div class="label">Animais VIVOS hoje</div>
            <div style="font-family:var(--font-head);font-size:40px;font-weight:700;color:var(--accent);line-height:1">${totalVivos}</div>
            <div class="text-xs text-muted mt-2">${bovVivos} bovinos · ${outVivos} outros</div>
          </div>
          <div style="width:1px;height:52px;background:var(--border)"></div>
          <div>
            <div class="label">Óbitos registrados</div>
            <div style="font-family:var(--font-head);font-size:40px;font-weight:700;color:var(--danger);line-height:1">${STATE.deaths.length}</div>
            <div class="text-xs text-muted mt-2">${totalKg} kg perdidos</div>
          </div>
        </div>
        <div style="font-size:56px">${ic('skull',16)}</div>
      </div>
    </div>

    <!-- Stats -->
    <div class="grid-4 mb-20">
      <div class="card stat-card" style="border-color:#e0525233">
        <div class="stat-number text-danger">${STATE.deaths.length}</div>
        <div class="stat-label">Total de óbitos</div>
      </div>
      <div class="card stat-card" style="border-color:#e6a81733">
        <div class="stat-number text-warn">${nf(totalKg)} kg</div>
        <div class="stat-label">Peso perdido</div>
      </div>
      <div class="card stat-card">
        <div class="stat-number">${STATE.deaths.filter(d=>d.cause?.includes('Clostridi')||d.cause?.includes('Perna')).length}</div>
        <div class="stat-label">Por Clostridiose</div>
      </div>
      <div class="card stat-card">
        <div class="stat-number">${STATE.deaths.filter(d=>d.cause?.includes('Aborto')||d.cause?.includes('formação')).length}</div>
        <div class="stat-label">Abortos</div>
      </div>
    </div>

    <!-- Tabela de óbitos -->
    <div class="card" style="padding:0;overflow:hidden">
      <table>
        <thead><tr>
          <th>Animal</th><th>Brinco</th><th>Espécie</th><th>Data</th>
          <th>Causa</th><th>Lote</th><th>Peso</th><th>Observações</th><th></th>
        </tr></thead>
        <tbody>
          ${sorted.length===0?`<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--muted)">Nenhum óbito registrado</td></tr>`:''}
          ${sorted.map(d=>`<tr>
            <td><div class="flex items-center gap-8">
              <span style="font-size:20px">${ic('skull',16)}</span>
              <span style="font-weight:600;font-size:13px">${escHtml(d.animalName)}</span>
            </div></td>
            <td><span class="numero" style="color:var(--muted);font-size:15px">${escHtml(brincoDoObito(d))}</span></td>
            <td><span class="chip" style="background:var(--card);color:var(--muted)">${escHtml(d.species||'Bovino')}</span></td>
            <td style="font-size:12px;white-space:nowrap">${fmtDate(d.date)}</td>
            <td><span class="chip" style="background:var(--danger-dim);color:var(--danger);font-size:11px">${escHtml(d.cause||'—')}</span></td>
            <td style="font-size:12px">${escHtml(d.lot||'—')}</td>
            <td style="font-size:12px;font-weight:600">${d.weight?nf(d.weight)+' kg':'—'}</td>
            <td style="font-size:11px;color:var(--muted);max-width:160px">${escHtml(d.notes||'')}</td>
            <td>
              <button class="btn-icon" title="Remover registro" onclick="deleteDeath(${jsAttr(d.id)})">${ic('trash',16)}</button>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

window.deleteDeath=function(id){
  const death=STATE.deaths.find(d=>d.id===id); if(!death) return;
  const semCad=String(death.animalId||'').startsWith('sem-cadastro:');
  confirmDialog(`Remover o óbito de <strong>${escHtml(death.animalName||'animal')}</strong>?${semCad?'':' O animal volta a aparecer como Ativo.'}`,async()=>{
    if(!semCad){
      // Restore animal to Ativo if it was marked Morto by this death.
      // v5.9: procura primeiro pela chave exata do animal. O brinco só serve
      // para óbitos antigos — e só entre os mortos. Antes, com números
      // repetidos, excluir o óbito da vaca 1 podia "ressuscitar" o boi 1.
      let bi=STATE.animals.findIndex(a=>a.id===death.animalId);
      if(bi<0&&death.brinco) bi=STATE.animals.findIndex(a=>a.status==='Morto'&&(a.id===death.brinco||numAnimal(a)===String(death.brinco)));
      if(bi>=0 && STATE.animals[bi].status==='Morto') STATE.animals[bi].status='Ativo';
      let oi=(STATE.otherAnimals||[]).findIndex(o=>o.id===death.animalId);
      if(oi<0&&death.brinco) oi=(STATE.otherAnimals||[]).findIndex(o=>o.status==='Morto'&&o.id===death.brinco);
      if(oi>=0 && STATE.otherAnimals[oi].status==='Morto') STATE.otherAnimals[oi].status='Ativo';
    }
    STATE.deaths=STATE.deaths.filter(d=>d.id!==id);
    await saveState();
    toast(semCad?'Registro removido.':'Registro removido. O animal voltou a ser Ativo.','warn');
    renderDeaths();
  });
};

window.showDeathForm=function(){
  // All ACTIVE animals (bovine + others) for the autocomplete
  const allActive=[...STATE.animals,...(STATE.otherAnimals||[])].filter(a=>a.status==='Ativo');

  const body=`
    <!-- Seletor de animal com busca -->
    <div class="alert-bar mb-16" style="background:var(--danger-dim);border:1px solid #e0525244">
      <span style="font-size:20px">${ic('warning',16)}</span>
      <div style="font-size:12px;color:var(--muted)">
        Ao registrar o óbito, o animal será <strong style="color:var(--danger)">removido da contagem de vivos</strong>
        e aparecerá nesta lista. O número total de animais no painel será atualizado automaticamente.
      </div>
    </div>

    <div class="form-group mb-12">
      <div class="label">Selecionar Animal *</div>
      <select id="dt-sel" onchange="fillDeathFromAnimal(this.value)">
        <option value="">— Escolha o animal —</option>
        <optgroup label="Bovinos">
          ${ordenarPorNumero(STATE.animals.filter(a=>a.status==='Ativo')).map(a=>`<option value="bov:${escHtml(a.id)}">${a.sex==='M'?'♂':'♀'} ${escHtml(a.name||'Sem nome')} — Brinco #${escHtml(numAnimal(a))} (${escHtml(a.breed)})</option>`).join('')}
        </optgroup>
        <optgroup label="Outros">
          ${(STATE.otherAnimals||[]).filter(o=>o.status==='Ativo').map(o=>`<option value="oth:${escHtml(o.id)}">${escHtml(o.name||o.subtype)} (${escHtml(o.species)})</option>`).join('')}
        </optgroup>
        <option value="manual">${ic('edit',16)} Informar manualmente (animal sem cadastro)</option>
      </select>
    </div>

    <div id="dt-manual-fields" style="display:none">
      <div class="grid-2 gap-12 mb-12">
        <div class="form-group"><div class="label">Espécie</div>
          <select id="dt-sp"><option>Bovino</option>${Object.keys(SPECIES_CONFIG).map(e=>`<option>${e}</option>`).join('')}</select>
        </div>
        <div class="form-group"><div class="label">Brinco / ID *</div>
          <input id="dt-b-manual" placeholder="Ex: 22">
        </div>
      </div>
      <div class="form-group mb-12"><div class="label">Nome do animal</div>
        <input id="dt-n-manual" placeholder="Ex: FUMACA (bezerra)">
      </div>
    </div>

    <!-- Campos preenchidos automaticamente ou manualmente -->
    <div id="dt-filled-info" class="card card-sm mb-12" style="background:var(--bg);display:none">
      <div class="label mb-4">Animal selecionado</div>
      <div id="dt-info-text" style="font-size:13px;font-weight:600"></div>
    </div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Data do óbito *</div>
        <input type="date" id="dt-d" value="${new Date().isoLocal()}">
      </div>
      <div class="form-group"><div class="label">Peso (kg)</div>
        <input type="number" id="dt-w" placeholder="0">
      </div>
    </div>
    <div class="form-group mb-12"><div class="label">Causa do óbito</div>
      <select id="dt-c" onchange="olharSinal(this,'dt-def')">
        <option value="">Selecionar...</option>
        ${DEATH_CAUSES.map(c=>`<option>${c}</option>`).join('')}
      </select>
    </div>
    ${Lida.faixaDaDefesa('dt-def')}
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Pasto</div>
        <select id="dt-l"><option value="">—</option>${STATE.pastures.map(p=>`<option>${escHtml(p.name)}</option>`).join('')}</select>
      </div>
      <div class="form-group"><div class="label">Registrado por</div>
        <input id="dt-who" placeholder="Nome do responsável">
      </div>
    </div>
    <div class="form-group"><div class="label">Observações</div>
      <textarea id="dt-obs" rows="2" placeholder="Detalhes do ocorrido..."></textarea>
    </div>`;

  openModal(`${ic('skull',18)} Registrar Óbito`,body,async close=>{
    const sel=$('dt-sel').value;
    if(!sel){toast('Selecione um animal!','error');return;}

    let animalId='', animalName='', brinco='', species='Bovino', lot='', weight=0, bicho=null;

    if(sel==='manual'){
      brinco=$('dt-b-manual').value.trim();
      if(!brinco){toast('Brinco obrigatório!','error');return;}
      animalId='sem-cadastro:'+uid();   // não pode ter a chave de um animal do rebanho
      animalName=$('dt-n-manual').value.trim()||brinco;
      species=$('dt-sp').value;
    } else if(sel.startsWith('bov:')){
      const id=sel.slice(4);
      const a=STATE.animals.find(x=>x.id===id);
      if(!a){toast('Animal não encontrado!','error');return;}
      animalId=a.id; animalName=a.name||numAnimal(a); brinco=numAnimal(a);
      species='Bovino'; lot=a.lot||''; weight=a.weight||0; bicho=a;
    } else if(sel.startsWith('oth:')){
      const id=sel.slice(4);
      const o=(STATE.otherAnimals||[]).find(x=>x.id===id);
      if(!o){toast('Animal não encontrado!','error');return;}
      animalId=o.id; animalName=o.name||o.subtype; brinco='';
      species=o.species; lot=o.lot||''; weight=o.weight||0; bicho=o;
    }

    // Override lot/weight if user typed them
    const lotSel=$('dt-l').value; if(lotSel) lot=lotSel;
    const weightVal=parseFloat($('dt-w').value); if(weightVal) weight=weightVal;
    if(bicho) bicho.status='Morto';

    STATE.deaths.push({
      id:uid(), animalId, animalName, brinco, species,
      date:$('dt-d').value,
      cause:$('dt-c').value,
      lot,
      weight,
      notes:$('dt-obs').value.trim(),
      reportedBy:$('dt-who').value.trim(),
    });

    await saveState();
    toast(`${animalName} registrado como óbito. Removido da contagem de vivos.`,'warn');
    close();
    renderDeaths();
  });

};

window.fillDeathFromAnimal=function(val){
  const manualFields=$('dt-manual-fields');
  const infoBox=$('dt-filled-info');
  const infoText=$('dt-info-text');
  if(!manualFields) return;

  if(val==='manual'){
    manualFields.style.display='';
    infoBox.style.display='none';
    return;
  }
  manualFields.style.display='none';

  if(val.startsWith('bov:')){
    const a=STATE.animals.find(x=>x.id===val.slice(4));
    if(a){
      infoBox.style.display='';
      infoText.innerHTML=`${ic('cow',16)} <strong>${escHtml(a.name||numAnimal(a))}</strong> — Brinco #${escHtml(numAnimal(a))} — ${escHtml(a.breed)} — ${classifyAnimal(a)} — ${a.weight?nf(a.weight):'?'} kg${a.lot?' — '+escHtml(a.lot):''}`;
      const dw=$('dt-w'); if(dw&&a.weight) dw.value=a.weight;
      const dl=$('dt-l'); if(dl&&a.lot){[...dl.options].forEach(o=>{if(o.value===a.lot||o.text===a.lot)o.selected=true;});}
    }
  } else if(val.startsWith('oth:')){
    const o=(STATE.otherAnimals||[]).find(x=>x.id===val.slice(4));
    if(o){
      infoBox.style.display='';
      infoText.innerHTML=`${otherEmoji(o)} <strong>${escHtml(o.name||o.subtype)}</strong> — ${escHtml(o.species)} — ${escHtml(o.breed)} — ${o.weight?nf(o.weight):'?'} kg${o.lot?' — '+escHtml(o.lot):''}`;
      const dw=$('dt-w'); if(dw&&o.weight) dw.value=o.weight;
      const dl=$('dt-l'); if(dl&&o.lot){[...dl.options].forEach(op=>{if(op.value===o.lot||op.text===o.lot)op.selected=true;});}
    }
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// ── FINANCEIRO — Gado + Fazenda Geral ──────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const FIN_SECTORS = {
  'Gado':    { emoji:''+ic('cow',16)+'', color:'#4a9e6e' },
  'Fazenda': { emoji:''+ic('farm',16)+'', color:'#6ab0de' },
};

const FIN_CATEGORIES = {
  'Gado': {
    'Receita': ['Venda de gado','Venda de bezerros','Venda de leite','Venda de esterco','Aluguel de pasto','Venda de sêmen/matriz','Outras receitas do gado'],
    'Despesa': ['Compra de gado','Ração','Sal mineral','Suplemento','Vacinas','Medicamentos','Vermífugo','Veterinário','Inseminação/Sêmen','Frete de animais','Mão de obra (vaqueiro)','Brincos e identificação','Outras despesas do gado'],
  },
  'Fazenda': {
    'Receita': ['Venda de lavoura','Venda de madeira','Arrendamento','Serviços prestados','Venda de patrimônio','Subsídio/Financiamento','Outras receitas'],
    'Despesa': ['Energia elétrica','Água','Combustível','Manutenção de máquinas','Manutenção de cercas','Manutenção de benfeitorias','Adubo/Calcário','Sementes','Defensivos','Ferramentas','Impostos (ITR)','INSS/Funrural','Contador','Mão de obra geral','Aluguel/Arrendamento pago','Financiamento/Parcelas','Seguro','Internet/Telefone','Outras despesas'],
  },
};

let finFilter = { sector:'Todos', kind:'Todos', period:'ano' };

function normalizeFinRecord(f) {
  // Compatibilidade com registros antigos (type: Compra/Venda/Custo)
  if (f.kind) return f;
  const isVenda = f.type === 'Venda';
  return {
    ...f,
    sector: f.sector || 'Gado',
    kind: isVenda ? 'Receita' : 'Despesa',
    category: f.category || (isVenda ? 'Venda de gado' : 'Compra de gado'),
    value: f.value ?? f.totalValue ?? 0,
  };
}

function renderFinance() {
  $('topbar-actions').innerHTML=`
    <button class="btn btn-secondary" onclick="showReadInvoice()">${ic('invoice',16)} Ler nota fiscal</button>
    <button class="btn btn-secondary" onclick="showFinanceForm('Receita')">${ic('chart',16)} Receita</button>
    <button class="btn btn-primary" onclick="showFinanceForm('Despesa')">${ic('trendDown',16)} Despesa</button>`;

  const all = (STATE.financial||[]).map(normalizeFinRecord);

  // Filtro de período
  const now=new Date();
  const inPeriod = f => {
    if(finFilter.period==='tudo') return true;
    const d=dataLocal(f.date);
    if(finFilter.period==='mes') return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();
    if(finFilter.period==='ano') return d.getFullYear()===now.getFullYear();
    return true;
  };

  const filtered = all
    .filter(inPeriod)
    .filter(f=>finFilter.sector==='Todos'||f.sector===finFilter.sector)
    .filter(f=>finFilter.kind==='Todos'||f.kind===finFilter.kind)
    .sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));

  const periodRecords = all.filter(inPeriod);

  // Totais por setor
  const calc = (sector) => {
    const recs = periodRecords.filter(f=>sector==='Todos'||f.sector===sector);
    const rec = recs.filter(f=>f.kind==='Receita').reduce((s,f)=>s+(f.value||0),0);
    const des = recs.filter(f=>f.kind==='Despesa').reduce((s,f)=>s+(f.value||0),0);
    return { rec, des, saldo: rec-des };
  };
  const gado = calc('Gado'), fazenda = calc('Fazenda'), geral = calc(finFilter.sector);

  // Despesas por categoria (para o gráfico)
  const byCat={};
  periodRecords.filter(f=>f.kind==='Despesa'&&(finFilter.sector==='Todos'||f.sector===finFilter.sector))
    .forEach(f=>{byCat[f.category]=(byCat[f.category]||0)+(f.value||0);});
  const topCats=Object.entries(byCat).sort((a,b)=>b[1]-a[1]).slice(0,8);
  const maxCat=topCats.length?topCats[0][1]:1;

  // Evolução mensal (12 meses)
  const monthNames=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const monthly=Array.from({length:12},(_,i)=>{
    const recs=all.filter(f=>{const d=dataLocal(f.date);return d.getMonth()===i&&d.getFullYear()===now.getFullYear()&&(finFilter.sector==='Todos'||f.sector===finFilter.sector);});
    return {
      month:monthNames[i],
      rec:recs.filter(f=>f.kind==='Receita').reduce((s,f)=>s+(f.value||0),0),
      des:recs.filter(f=>f.kind==='Despesa').reduce((s,f)=>s+(f.value||0),0),
    };
  });
  const maxMonth=Math.max(...monthly.map(m=>Math.max(m.rec,m.des)),1);

  const periodLabel={mes:'Este mês',ano:`Ano ${now.getFullYear()}`,tudo:'Tudo'}[finFilter.period];

  $('content').innerHTML=`
    <!-- Filtros -->
    <div class="flex gap-8 mb-16 items-center" style="flex-wrap:wrap">
      <div class="filter-pills">
        ${[['mes','Este mês'],['ano','Este ano'],['tudo','Tudo']].map(([v,l])=>`<button class="pill${finFilter.period===v?' active':''}" onclick="setFinFilter('period',${jsAttr(v)})">${l}</button>`).join('')}
      </div>
      <div style="width:1px;height:22px;background:var(--border)"></div>
      <div class="filter-pills">
        ${[['Todos','Tudo'],['Gado',''+ic('cow',16)+' Gado'],['Fazenda',''+ic('farm',16)+' Fazenda']].map(([v,l])=>`<button class="pill${finFilter.sector===v?' active':''}" onclick="setFinFilter('sector',${jsAttr(v)})">${l}</button>`).join('')}
      </div>
      <div style="width:1px;height:22px;background:var(--border)"></div>
      <div class="filter-pills">
        ${[['Todos','Ambos'],['Receita',''+ic('chart',16)+' Receitas'],['Despesa',''+ic('trendDown',16)+' Despesas']].map(([v,l])=>`<button class="pill${finFilter.kind===v?' active':''}" onclick="setFinFilter('kind',${jsAttr(v)})">${l}</button>`).join('')}
      </div>
    </div>

    <!-- Resultado geral -->
    <div class="card mb-20" style="background:linear-gradient(135deg,${geral.saldo>=0?'#1a3a2b':'#3d1515'},#19241f);border-color:${geral.saldo>=0?'#4a9e6e44':'#e0525244'}">
      <div class="flex items-center justify-between">
        <div>
          <div class="label">Resultado${finFilter.sector==='Todos'?'':finFilter.sector==='Gado'?' do gado':' da fazenda'} — ${periodLabel}</div>
          <div style="font-family:var(--font-head);font-size:42px;font-weight:700;color:${geral.saldo>=0?'var(--accent)':'var(--danger)'};line-height:1.1">${fmt(geral.saldo)}</div>
          <div class="flex gap-16 mt-8">
            <span style="font-size:13px"><span class="text-muted">Receitas:</span> <strong style="color:var(--accent)">${fmt(geral.rec)}</strong></span>
            <span style="font-size:13px"><span class="text-muted">Despesas:</span> <strong style="color:var(--danger)">${fmt(geral.des)}</strong></span>
          </div>
        </div>
        <div style="font-size:52px">${geral.saldo>=0?''+ic('chart',16)+'':''+ic('trendDown',16)+''}</div>
      </div>
    </div>

    <!-- Gado vs Fazenda -->
    <div class="grid-2 gap-16 mb-20">
      ${[['Gado',gado],['Fazenda',fazenda]].map(([sec,d])=>`
        <div class="card" style="border-color:${escHtml(FIN_SECTORS[sec].color)}33">
          <div class="flex items-center gap-10 mb-14">
            <span style="font-size:26px">${FIN_SECTORS[sec].emoji}</span>
            <div class="section-title" style="font-size:15px">${sec}</div>
            <span class="chip" style="margin-left:auto;background:${d.saldo>=0?'var(--accent-dim)':'var(--danger-dim)'};color:${d.saldo>=0?'var(--accent)':'var(--danger)'}">${!d.rec&&!d.des?'Sem lançamentos':d.saldo>=0?'Lucro':'Prejuízo'}</span>
          </div>
          <div style="font-family:var(--font-head);font-size:26px;font-weight:700;color:${d.saldo>=0?'var(--accent)':'var(--danger)'};margin-bottom:10px">${fmt(d.saldo)}</div>
          <div class="grid-2 gap-8">
            <div><div class="label">Receitas</div><div style="font-weight:600;color:var(--accent);font-size:14px">${fmt(d.rec)}</div></div>
            <div><div class="label">Despesas</div><div style="font-weight:600;color:var(--danger);font-size:14px">${fmt(d.des)}</div></div>
          </div>
          ${d.rec>0?`<div class="mt-10"><div class="label mb-4">Margem</div>
            <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(Math.max((d.saldo/d.rec)*100,0),100)}%;background:${escHtml(FIN_SECTORS[sec].color)}"></div></div>
            <div class="text-xs text-muted mt-4">${((d.saldo/d.rec)*100).pt(1)}% de margem sobre receita</div></div>`:''}
        </div>`).join('')}
    </div>

    <!-- Gráfico mensal -->
    <div class="card mb-20">
      <div class="section-title mb-16">${ic('chartBar',16)} Evolução mensal — ${now.getFullYear()}${finFilter.sector!=='Todos'?` (${escHtml(finFilter.sector)})`:''}</div>
      <div style="display:flex;align-items:flex-end;gap:8px;height:170px;padding-top:16px">
        ${monthly.map((m,i)=>`
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end">
            <div style="display:flex;gap:2px;align-items:flex-end;width:100%;height:130px">
              <div class="coluna" title="Receita: ${fmt(m.rec)}" style="--i:${i};flex:1;background:linear-gradient(180deg,#5cbf86,#2d6b4a);border-radius:3px 3px 0 0;height:${(m.rec/maxMonth)*100}%;min-height:${m.rec>0?3:0}px"></div>
              <div class="coluna" title="Despesa: ${fmt(m.des)}" style="--i:${i};flex:1;background:linear-gradient(180deg,#e05252,#8a2a2a);border-radius:3px 3px 0 0;height:${(m.des/maxMonth)*100}%;min-height:${m.des>0?3:0}px"></div>
            </div>
            <div style="font-size:10px;color:var(--muted);margin-top:6px">${m.month}</div>
          </div>`).join('')}
      </div>
      <div class="flex gap-16 mt-12" style="justify-content:center">
        <span style="font-size:12px"><span style="display:inline-block;width:10px;height:10px;background:#5cbf86;border-radius:2px;margin-right:5px"></span>Receitas</span>
        <span style="font-size:12px"><span style="display:inline-block;width:10px;height:10px;background:#e05252;border-radius:2px;margin-right:5px"></span>Despesas</span>
      </div>
    </div>

    <!-- Onde gasta mais -->
    ${topCats.length?`<div class="card mb-20">
      <div class="section-title mb-16">${ic('cash',17)} Maiores despesas por categoria</div>
      ${topCats.map(([cat,val])=>`
        <div class="mb-10">
          <div class="flex justify-between mb-4">
            <span style="font-size:13px">${escHtml(cat)}</span>
            <span style="font-size:13px;font-weight:700;color:var(--danger)">${fmt(val)}</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${(val/maxCat)*100}%;background:linear-gradient(90deg,#e05252,#8a2a2a)"></div></div>
        </div>`).join('')}
    </div>`:''}

    <!-- Lançamentos -->
    <div class="card" style="padding:0;overflow:hidden">
      <div style="padding:16px 20px;border-bottom:1px solid var(--border)" class="flex justify-between items-center">
        <div class="section-title" style="font-size:15px">${ic('clipboard',16)} Lançamentos (${filtered.length})</div>
        <span class="text-xs text-muted">${periodLabel}</span>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Data</th><th>Setor</th><th>Categoria</th><th>Descrição</th><th style="text-align:right">Valor</th><th style="width:40px"></th></tr></thead>
        <tbody>
          ${filtered.length===0?`<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--muted)">Nenhum lançamento neste filtro</td></tr>`:''}
          ${parteDaLista('financeiro',filtered,finFilter).map(f=>`<tr>
            <td style="font-size:12px;white-space:nowrap">${fmtDate(f.date)}</td>
            <td><span class="chip" style="background:${escHtml(FIN_SECTORS[f.sector]?.color||'#888')}22;color:${escHtml(FIN_SECTORS[f.sector]?.color||'#888')}">${FIN_SECTORS[f.sector]?.emoji||''} ${escHtml(f.sector)}</span></td>
            <td style="font-size:12px">${escHtml(f.category||'—')}</td>
            <td style="font-size:13px;font-weight:500">${escHtml(f.description)}${f.nf?`<div class="text-xs text-muted">Nota ${escHtml(f.nf)}</div>`:Lida.semNota(f)?`<div class="text-xs" style="color:var(--warn);font-weight:600">Sem o número da nota</div>`:''}${f.notes?`<div class="text-xs text-muted">${escHtml(f.notes)}</div>`:''}</td>
            <td style="text-align:right;font-weight:700;white-space:nowrap;color:${f.kind==='Receita'?'var(--accent)':'var(--danger)'}">
              ${f.kind==='Receita'?'+':'−'} ${fmt(f.value)}
            </td>
            <td><div class="flex gap-4">${btEditar(`showFinanceForm('',${jsAttr(f.id)})`)}<button class="btn-icon" title="Excluir" onclick="delFin(${jsAttr(f.id)})">${ic('trash',16)}</button></div></td>
          </tr>`).join('')}${linhaMostrarMais('financeiro',filtered.length)}
        </tbody>
      </table></div>
    </div>`;
}

window.setFinFilter=function(k,v){finFilter[k]=v;renderFinance();};
window.delFin=function(id){
  const f=(STATE.financial||[]).find(x=>x.id===id); if(!f) return;
  const juntas=STATE.financial.filter(x=>x.saleId===f.id);
  const obs=f.invoiceId?'O produto continua no estoque. Para tirar tudo o que a nota lançou, use Ler nota fiscal, Desfazer.':f.stockMoveId?'O produto continua no estoque.':f.purchaseId?'Os animais continuam no rebanho. Para desfazer a compra inteira, use Bovinos, Comprar.':f.incidentId?'A ocorrência continua anotada.':juntas.length?'O frete e a comissão desta venda saem junto. Os animais continuam como vendidos: para voltarem, mude o status no cadastro deles.':f.payableId?'A conta volta a ficar pendente em Contas a Pagar e Receber.':f.workLogId?'A diária volta a ficar "a pagar" em Funcionários.':/^Venda (de|do) /.test(f.description||'')&&/Brincos:/.test(f.notes||'')?'Os animais continuam como vendidos. Para voltarem ao rebanho, mude o status no cadastro deles.':'';
  confirmDialog(`Remover <strong>${escHtml(f.description||'o lançamento')}</strong> (${fmt(f.value||f.totalValue||0)})?${obs?`<br><span style="font-size:12px;color:var(--muted)">${obs}</span>`:''}`,async()=>{
    const p=f.payableId&&(STATE.payables||[]).find(x=>x.id===f.payableId); if(p){ p.paid=false; p.paidDate=''; }
    const l=f.workLogId&&(STATE.workLogs||[]).find(x=>x.id===f.workLogId); if(l){ l.paid=false; l.lancada=false; }
    const m=f.stockMoveId&&(STATE.stockMoves||[]).find(x=>x.id===f.stockMoveId); if(m) m.lancada=false;
    STATE.financial=STATE.financial.filter(f=>f.id!==id&&f.saleId!==id);await saveState();toast('Removido.','warn');renderFinance();});};

window.showFinanceForm=function(preKind,editId){
  const cru=(STATE.financial||[]).find(f=>f.id===editId), ex=cru&&normalizeFinRecord(cru);
  if(cru&&cru.workLogId){ toast('Este lançamento veio de uma diária. Corrija em Funcionários: aqui muda junto.','info'); return; }
  if(cru&&cru.stockMoveId&&(STATE.stockMoves||[]).some(m=>m.id===cru.stockMoveId)){ toast('Esta compra veio do Estoque. Corrija lá, no Histórico do produto: aqui muda junto.','info'); return; }
  if(cru&&cru.incidentId&&(STATE.incidents||[]).some(i=>i.id===cru.incidentId)){ toast('Este conserto veio das Ocorrências. Corrija lá: aqui muda junto.','info'); return; }
  if(cru&&cru.payableId){ toast('Este lançamento veio de Contas a Pagar e Receber. Reabra a conta lá para corrigir.','info'); return; }
  const kind=ex?ex.kind:preKind||'Despesa';
  const sector='Gado';
  const cats=FIN_CATEGORIES[sector][kind]||[];
  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Tipo *</div>
        <select id="fi-kind" onchange="updateFinCategories()">
          <option value="Despesa" ${kind==='Despesa'?'selected':''}>${ic('trendDown',16)} Despesa (saída)</option>
          <option value="Receita" ${kind==='Receita'?'selected':''}>${ic('chart',16)} Receita (entrada)</option>
        </select>
      </div>
      <div class="form-group"><div class="label">Setor *</div>
        <select id="fi-sector" onchange="updateFinCategories()">
          <option value="Gado">${ic('cow',16)} Gado</option>
          <option value="Fazenda">${ic('farm',16)} Fazenda (geral)</option>
        </select>
      </div>
    </div>

    <div class="form-group mb-12"><div class="label">Categoria *</div>
      <select id="fi-cat">${cats.map(c=>`<option>${c}</option>`).join('')}</select>
    </div>

    <div class="form-group mb-12"><div class="label">Descrição *</div>
      <input id="fi-desc" placeholder="Ex: Venda de 5 bois para o frigorífico">
    </div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Valor (R$) *</div>
        <input type="number" id="fi-v" placeholder="0,00" step="0.01">
      </div>
      <div class="form-group"><div class="label">Data</div>
        <input type="date" id="fi-d" value="${new Date().isoLocal()}">
      </div>
    </div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Qtd. de animais (opcional)</div>
        <input type="number" id="fi-qty" placeholder="Ex: 5">
      </div>
      <div class="form-group"><div class="label">Preço por @ arroba (opcional)</div>
        <input type="number" id="fi-arr" placeholder="0,00" step="0.01">
      </div>
    </div>

    <div class="form-group mb-12" id="fi-nfw"><div class="label">Nº da nota fiscal</div>
      <input id="fi-nf" placeholder="Opcional" maxlength="60"></div>

    <div class="form-group"><div class="label">Observações</div>
      <textarea id="fi-n" rows="2" placeholder="Ex: brincos 4, 5, 6 — pagamento em 30 dias"></textarea>
    </div>`;

  openModal(`${ic('money',16)} ${ex?'Editar':'Novo'} Lançamento`,body,async close=>{
    const d=$('fi-desc').value.trim();
    const v=parseFloat($('fi-v').value);
    if(!d){toast('Descrição obrigatória!','error');return;}
    if(!v||v<=0){toast('Informe um valor válido!','error');return;}
    guardarEm('financial',cru,{
      kind:$('fi-kind').value,
      sector:$('fi-sector').value,
      category:$('fi-cat').value,
      description:d,
      value:v,
      totalValue:v,                       // compatibilidade
      type:$('fi-kind').value==='Receita'?'Venda':'Compra', // compatibilidade
      date:$('fi-d').value,
      quantity:parseInt($('fi-qty').value)||0,
      pricePerArroba:parseFloat($('fi-arr').value)||0,
      notes:$('fi-n').value.trim(), nf:$('fi-nf').value.trim(),
    });
    if(cru&&cru.purchaseId) Lida.mudouCompra(cru);   // 6.8
    await saveState();toast(ex?'Lançamento corrigido!':'Lançamento registrado!');close();renderFinance();
  });
  if(ex) preencher({'fi-sector':ex.sector});
  updateFinCategories();
  if(ex) preencher({'fi-cat':ex.category,'fi-desc':ex.description,'fi-v':ex.value,'fi-d':ex.date,'fi-qty':ex.quantity||'','fi-arr':ex.pricePerArroba||'','fi-n':ex.notes,'fi-nf':ex.nf});
};

window.updateFinCategories=function(){
  const kind=$('fi-kind')?.value, sector=$('fi-sector')?.value, sel=$('fi-cat');
  if(!kind||!sector||!sel) return;
  const cats=FIN_CATEGORIES[sector]?.[kind]||[];
  sel.innerHTML=cats.map(c=>`<option>${c}</option>`).join('');
};

// ── PASTURES ───────────────────────────────────────────────────────────────────
// Unidade Animal (UA) = 450 kg de peso vivo
function animalToUA(a){
  if (a.weight && a.weight > 0) return a.weight/450;
  // sem pesagem → usa o peso esperado para a idade
  const st = expectedWeight(calcAgeMonths(a.birthDate), a.sex, a.raising, a.breed);
  return st ? st/450 : 0.6;
}

// Lotação em UA, a mesma conta no Painel, em Pastos e em Indicadores (o Painel contava cabeças e escrevia "UA").
// Sem capacidade informada, vale 1 UA por hectare. Até a 6.4 o formulário gravava no lugar dela o que havia no pasto: isso não conta.
const uaDoOutro = o => (o.weight||0)/450;
const uaNosPastos = () => uaDaFazenda()+STATE.pastures.reduce((s,p)=>s+Lida.uaDeTerceiros(p.name),0);   // 6.9: com o gado de terceiros, que também come o capim
const uaDaFazenda = () => STATE.animals.filter(a=>a.status==='Ativo').reduce((s,a)=>s+animalToUA(a),0)+(STATE.otherAnimals||[]).filter(o=>o.status==='Ativo').reduce((s,o)=>s+uaDoOutro(o),0);
const capacidadeInformada = p => p.capacity>0&&p.capacity!==p.uaAtual ? p.capacity : 0;
function lotacaoDoPasto(p) {
  const bov=ordenarPorNumero(STATE.animals.filter(a=>a.status==='Ativo'&&a.lot===p.name)), out=(STATE.otherAnimals||[]).filter(o=>o.status==='Ativo'&&o.lot===p.name);
  const deFora=Lida.cabecasDeTerceiros(p.name);   // 6.9: gado de terceiros
  const ua=bov.reduce((s,a)=>s+animalToUA(a),0)+out.reduce((s,o)=>s+uaDoOutro(o),0)+Lida.uaDeTerceiros(p.name), dita=capacidadeInformada(p), cap=dita||p.area||0, uaHa=p.area>0?ua/p.area:0, pct=cap>0?Math.round(ua/cap*100):0;
  // Quem informou a capacidade conhece o pasto (adubado, irrigado, curral com cocho): vale a conta dele. Sem ela, vale a referência do quadro: até 1, de 1 a 1,5 e acima de 1,5 UA por hectare.
  return { bov, out, deFora, ua, cap, uaHa, pct, over:dita?pct>100:uaHa>1.5, warn:dita?pct>85:uaHa>1, dita };
}
function renderPastures() {
  $('topbar-actions').innerHTML=`<button class="btn btn-secondary" onclick="navigate('map')">${ic('map',15)} Ver o mapa</button><button class="btn btn-primary" onclick="showPastureForm()">${ic('plus',15)} Novo Pasto</button>`;
  const areaTotal=STATE.pastures.reduce((s,p)=>s+(p.area||0),0);
  const uaTotal=uaNosPastos();
  const uaHaGeral=areaTotal>0?uaTotal/areaTotal:0;

  $('content').innerHTML=`
    <div class="grid-4 mb-20">
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${areaTotal.pt(0)} ha</div><div class="stat-label">Área total</div></div>
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-accent" style="font-size:26px">${uaTotal.pt(1)}</div><div class="stat-label">Unidades Animal (UA)</div></div>
      <div class="card stat-card" style="border-color:${uaHaGeral>1.5?'#e0525233':uaHaGeral>1?'#e6a81733':'#4a9e6e33'}">
        <div class="stat-number" style="font-size:26px;color:${uaHaGeral>1.5?'var(--danger)':uaHaGeral>1?'var(--warn)':'var(--accent)'}">${uaHaGeral.pt(2)}</div>
        <div class="stat-label">UA por hectare</div>
      </div>
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${STATE.pastures.length}</div><div class="stat-label">Pastos</div></div>
    </div>

    <div class="alert-bar mb-20" style="background:${uaHaGeral>1.5?'var(--danger-dim)':uaHaGeral>1?'var(--warn-dim)':'var(--info-dim)'};border:1px solid ${uaHaGeral>1.5?'#e0525244':uaHaGeral>1?'#e6a81744':'#3d8fe044'}">
      <span class="alert-icon">${uaHaGeral>1.5?''+ic('dotRed',18)+'':uaHaGeral>1?''+ic('dotYellow',18)+'':''+ic('bulb',18)+''}</span>
      <div class="text-xs" style="color:${uaHaGeral>1.5?'var(--danger)':uaHaGeral>1?'var(--warn)':'var(--info)'}">
        <b>1 UA = 450 kg de peso vivo.</b> Referência para pasto natural: até <b>1 UA/ha</b> é confortável,
        de 1 a 1,5 exige boa gestão, acima de 1,5 há <b>risco de degradação do pasto</b>.
        Sua lotação atual: <b>${uaHaGeral.pt(2)} UA/ha</b>.
      </div>
    </div>

    <div class="grid-3 gap-16">
    ${STATE.pastures.map(p=>{
      const {bov:bovList,out:othList,deFora,ua,cap,uaHa,pct,over,warn,dita}=lotacaoDoPasto(p), othC=othList.length, total=bovList.length+othC;
      return `<div class="card" style="border-color:${over?'#e0525244':warn?'#e6a81744':'var(--border)'}">
        <div class="flex justify-between items-start mb-10">
          <div><div style="font-size:15px;font-weight:700">${escHtml(p.name)}</div><div class="text-muted text-sm">${nf(p.area)} ha</div></div>
          <span class="chip" style="background:${over?'var(--danger-dim)':warn?'var(--warn-dim)':'var(--accent-dim)'};color:${over?'var(--danger)':warn?'var(--warn)':'var(--accent)'}">${total+deFora} cab.</span>
        </div>
        <div class="mb-8">
          <div class="flex justify-between mb-4">
            <span class="text-xs text-muted">Lotação</span>
            <span style="font-size:12px;font-weight:700;color:${over?'var(--danger)':warn?'var(--warn)':'var(--accent)'}">${uaHa.pt(2)} UA/ha</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(pct,100)}%;background:${over?'var(--danger)':warn?'var(--warn)':'var(--accent)'}"></div></div>
          <div class="text-xs text-muted mt-4">${ua.pt(1)} UA${cap?` · ${pct}% da capacidade (${nf(cap)} UA)`:''}${othC>0?` · ${ic('paw',16)} ${othC===1?'1 outro':othC+' outros'}`:''}</div>
        </div>
        ${deFora?`<div class="text-xs mb-8" style="color:var(--info)">${ic('handshake',13)} ${qtos(deFora,'cabeça','cabeças')} de terceiros</div>`:''}
        ${over?`<div class="text-xs" style="color:var(--danger);margin-bottom:8px">${ic('warning',16)} ${dita?'Acima da capacidade que você informou':'Superlotado: risco de degradação'}</div>`:''}
        <div style="font-size:12px;max-height:90px;overflow-y:auto">
          ${bovList.slice(0,5).map(a=>`<div class="mb-3">${animalEmoji(a)} ${escHtml(a.name||numAnimal(a))} <span style="color:var(--muted)">#${escHtml(numAnimal(a))}</span></div>`).join('')}
          ${othList.slice(0,3).map(o=>`<div class="mb-3">${otherEmoji(o)} ${escHtml(o.name||o.subtype)}</div>`).join('')}
          ${total>Math.min(bovList.length,5)+Math.min(othC,3)?`<div class="text-xs text-muted">e mais ${total-Math.min(bovList.length,5)-Math.min(othC,3)}</div>`:''}
        </div>
        <div class="flex gap-8 mt-10">
          <button class="btn-ghost btn-sm flex-1" onclick="showPastureForm(${jsAttr(p.id)})">${ic('edit',16)} Editar</button>
          <button class="btn-ghost btn-sm flex-1" onclick="showMoveAnimals(${jsAttr(p.id)})">${ic('refresh',16)} Mover</button>
          ${noCampo()?'':`<button class="btn-ghost btn-sm" title="Excluir" onclick="delPasture(${jsAttr(p.id)})">${ic('trash',16)}</button>`}
        </div>
      </div>`;}).join('')}
    </div>`;
}
window.showPastureForm=function(editId){
  if(!guardWrite()) return;
  const ex=editId?STATE.pastures.find(p=>p.id===editId):null;
  const todos=[...STATE.animals.filter(a=>a.status==='Ativo'),
               ...(STATE.otherAnimals||[]).filter(o=>o.status==='Ativo')];

  const body=`
    <div class="grid-2 gap-12 mb-14">
      <div class="form-group"><div class="label">Nome do pasto *</div>
        <input id="ps-n" value="${escHtml(ex?ex.name:'')}" placeholder="Ex: Pasto do Fundo"></div>
      <div class="form-group"><div class="label">Área (hectares) *</div>
        <input type="number" step="0.01" id="ps-a" value="${ex?escHtml(ex.area):''}" placeholder="Ex: 20" oninput="updatePastureUA()"></div>
    </div>
    <div class="form-group mb-14"><div class="label">Quantas UA ele aguenta? (opcional)</div>
      <input type="number" step="0.1" id="ps-cap" value="${ex&&capacidadeInformada(ex)?escHtml(ex.capacity):''}" placeholder="Em branco: 1 UA por hectare"></div>

    <div class="alert-bar mb-12" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('chartBar',16)}</span>
      <div class="text-xs" style="color:var(--info)">Marque os animais que ficam neste pasto.
      A lotação é calculada pelo peso deles: <strong>1 UA = 450 kg</strong>.
      Um animal só pode estar em um pasto.</div>
    </div>

    <div class="form-group mb-10">
      <div class="flex justify-between items-center mb-8">
        <div class="label" style="margin:0">Animais neste pasto</div>
        <div class="flex gap-6">
          <button class="btn-ghost btn-sm" onclick="toggleAllPasture(true)">Marcar todos</button>
          <button class="btn-ghost btn-sm" onclick="toggleAllPasture(false)">Limpar</button>
        </div>
      </div>
      <input id="ps-search" placeholder="Buscar animal..." oninput="filterPastureList()" class="mb-8">
      <div style="max-height:240px;overflow-y:auto;background:var(--bg);border-radius:8px;padding:8px">
        ${todos.map(an=>{
          const noPasto = an.lot===(ex?ex.name:'___');
          const emOutro = an.lot && an.lot!==(ex?ex.name:'___');
          const bov = !an.species;
          const ua = bov?animalToUA(an):((an.weight||0)/450);
          return `<label class="checkbox-row ps-row" data-name="${escHtml((an.name||'').toLowerCase())} ${escHtml(numAnimal(an).toLowerCase())}" style="padding:7px 4px">
            <input type="checkbox" class="ps-chk" value="${escHtml(an.id)}" data-ua="${ua.toFixed(3)}" data-bov="${bov?1:0}"
                   ${noPasto?'checked':''} onchange="updatePastureUA()">
            <span style="font-size:13px">${bov?animalEmoji(an):otherEmoji(an)} ${escHtml(an.name||numAnimal(an))} <span style="color:var(--muted)">#${escHtml(numAnimal(an))}</span></span>
            <span style="margin-left:auto;font-size:11px;color:var(--muted)">
              ${an.weight?nf(an.weight)+' kg':'peso estimado'} · ${ua.pt(2)} UA
              ${emOutro?`<span style="color:var(--warn)"> · em ${escHtml(an.lot)}</span>`:''}
            </span>
          </label>`;}).join('')}
      </div>
    </div>

    <div class="card card-sm" style="background:var(--bg)" id="ps-summary"></div>`;

  openModal(ex?`${ic('edit',18)} Editar ${escHtml(ex.name)}`:`${ic('grass',18)} Novo Pasto`,body,async close=>{
    const nome=$('ps-n').value.trim();
    const area=parseFloat($('ps-a').value)||0;
    if(!nome){toast('Informe o nome do pasto!','error');return;}
    if(!area){toast('Informe a área em hectares!','error');return;}
    if(STATE.pastures.some(p=>p!==ex&&semAcento(p.name)===semAcento(nome))){toast(`Já existe um pasto chamado ${nome}. Use outro nome.`,'error');$('ps-n').focus();return;}

    const ids=[...document.querySelectorAll('.ps-chk:checked')].map(c=>c.value);
    const ua=[...document.querySelectorAll('.ps-chk:checked')].reduce((s,c)=>s+parseFloat(c.dataset.ua||0),0);

    const dados={ id: ex?ex.id:uid(), name:nome, area,
                  capacity: parseFloat($('ps-cap').value)||0 };

    if(ex){
      const i=STATE.pastures.findIndex(p=>p.id===ex.id);
      // se mudou o nome, atualiza os animais que estavam nele
      if(ex.name!==nome){
        Lida.pastoMudouDeNome(ex.name,nome);
        STATE.animals.forEach((an,k)=>{ if(an.lot===ex.name) STATE.animals[k].lot=nome; });
        (STATE.otherAnimals||[]).forEach((an,k)=>{ if(an.lot===ex.name) STATE.otherAnimals[k].lot=nome; });
      }
      STATE.pastures[i]=dados;
    } else {
      STATE.pastures.push(dados);
    }

    // move os selecionados para este pasto e tira quem foi desmarcado
    STATE.animals.forEach((an,k)=>{
      if(ids.includes(an.id)) STATE.animals[k].lot=nome;
      else if(an.status==='Ativo'&&an.lot===nome) STATE.animals[k].lot='';
    });
    (STATE.otherAnimals||[]).forEach((an,k)=>{
      if(ids.includes(an.id)) STATE.otherAnimals[k].lot=nome;
      else if(an.status==='Ativo'&&an.lot===nome) STATE.otherAnimals[k].lot='';
    });

    await saveState();
    toast(`${nome}: ${qtos(ids.length,'animal','animais')} · ${ua.pt(1)} UA`,'success');
    close(); renderPastures();
  });

  setTimeout(updatePastureUA,60);
};

window.updatePastureUA=function(){
  const chks=[...document.querySelectorAll('.ps-chk:checked')];
  const ua=chks.reduce((s,c)=>s+parseFloat(c.dataset.ua||0),0);
  const n=chks.length;
  const area=parseFloat($('ps-a')?.value)||0;
  const uaHa=area>0?ua/area:0;
  const box=$('ps-summary'); if(!box) return;
  const cor = uaHa===0?'var(--muted)' : uaHa<=1.0?'var(--accent)' : uaHa<=1.5?'var(--warn)':'var(--danger)';
  const txt = uaHa===0?'informe a área' : uaHa<=1.0?'lotação folgada' : uaHa<=1.5?'lotação no limite':'SUPERLOTADO';
  box.innerHTML=`
    <div class="grid-3 gap-10 mb-10">
      <div><div class="label">Animais</div><div style="font-weight:700;font-size:17px">${n}</div></div>
      <div><div class="label">Peso no pasto</div><div style="font-weight:700;font-size:17px;color:var(--accent)">${ua.pt(1)} UA</div></div>
      <div><div class="label">Lotação</div><div style="font-weight:700;font-size:17px;color:${cor}">${uaHa.pt(2)} UA/ha</div></div>
    </div>
    <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(uaHa/1.5*100,100)}%;background:${cor}"></div></div>
    <div class="text-xs mt-6" style="color:${cor}">${txt} — referência: até 1,5 UA/ha em pasto extensivo</div>`;
};

window.filterPastureList=function(){
  const q=($('ps-search')?.value||'').toLowerCase();
  document.querySelectorAll('.ps-row').forEach(r=>{
    r.style.display=!q||(r.dataset.name||'').includes(q)?'':'none';
  });
};

window.toggleAllPasture=function(on){
  document.querySelectorAll('.ps-row').forEach(r=>{
    if(r.style.display!=='none'){const c=r.querySelector('.ps-chk'); if(c) c.checked=on;}
  });
  updatePastureUA();
};window.delPasture=function(id){
  if(!exigirEscritorio()) return;
  const p=STATE.pastures.find(x=>x.id===id);
  const c=STATE.animals.filter(a=>a.lot===p?.name).length+(STATE.otherAnimals||[]).filter(o=>o.lot===p?.name).length;
  if(c>0){toast(c===1?'Mova o animal que está nele antes.':`Mova os ${c} animais antes.`,'error');return;}
  confirmDialog('Excluir pasto?',async()=>{STATE.pastures=STATE.pastures.filter(x=>x.id!==id);await saveState();toast('Removido.','warn');renderPastures();});
};
window.showMoveAnimals=function(pid){
  const p=STATE.pastures.find(x=>x.id===pid);
  if(STATE.pastures.length<2){toast('Cadastre outro pasto para onde mover.','warn');return;}
  const bovIn=ordenarPorNumero(STATE.animals.filter(a=>a.status==='Ativo'&&a.lot===p?.name));
  const othIn=(STATE.otherAnimals||[]).filter(o=>o.status==='Ativo'&&o.lot===p?.name);
  const body=`<div class="form-group mb-12"><div class="label">Mover para</div><select id="mv-dest">${STATE.pastures.filter(x=>x.id!==pid).map(x=>`<option>${escHtml(x.name)}</option>`).join('')}</select></div>
    <div style="max-height:220px;overflow-y:auto;background:var(--bg);border-radius:8px;padding:10px">
      ${bovIn.map(a=>`<label class="checkbox-row" style="padding:4px 0"><input type="checkbox" class="mv-c" value="${escHtml(a.id)}" data-type="bov" checked> ${animalEmoji(a)} ${escHtml(a.name||numAnimal(a))} #${escHtml(numAnimal(a))}</label>`).join('')}
      ${othIn.map(o=>`<label class="checkbox-row" style="padding:4px 0"><input type="checkbox" class="mv-c" value="${escHtml(o.id)}" data-type="oth" checked> ${otherEmoji(o)} ${escHtml(o.name||o.subtype)}</label>`).join('')}
    </div>`;
  if(!bovIn.length&&!othIn.length){toast('Este pasto está vazio.','info');return;}
  openModal(`${ic('refresh',16)} Mover animais de ${escHtml(p?.name)}`,body,async close=>{
    const dest=$('mv-dest').value, n=document.querySelectorAll('.mv-c:checked').length;
    if(!n){toast('Marque pelo menos um animal.','error');return;}
    document.querySelectorAll('.mv-c:checked').forEach(cb=>{
      if(cb.dataset.type==='bov'){const i=STATE.animals.findIndex(a=>a.id===cb.value);if(i>=0)STATE.animals[i].lot=dest;}
      else{const i=(STATE.otherAnimals||[]).findIndex(o=>o.id===cb.value);if(i>=0)STATE.otherAnimals[i].lot=dest;}
    });
    await saveState();toast(`${n===1?'1 animal movido':n+' animais movidos'} para ${dest}!`);close();renderPastures();
  },{rotulo:'Mover'});
};

// ── WEIGHTS ────────────────────────────────────────────────────────────────────
// Ganho médio por dia (GMD), da primeira à última pesagem: a mesma conta em Pesagens, Custo por @ e Indicadores.
function pesagensPorAnimal() {
  const m=new Map(); (STATE.weightRecords||[]).forEach(w=>{ const l=m.get(w.animalId); if(l) l.push(w); else m.set(w.animalId,[w]); });
  m.forEach(l=>l.sort((a,b)=>String(a.date).localeCompare(String(b.date)))); return m;
}
const gmdDe = l => { if(!l||l.length<2) return null; const u=l[l.length-1], d=diasEntre(l[0].date,u.date); return d>0?(u.weight-l[0].weight)/d:null; };
let pesBusca='';
window.buscarPesagem=v=>{ pesBusca=v; renderWeights(true); };
function renderWeights(soLista) {
  if(!soLista) $('topbar-actions').innerHTML=`<div class="search-wrap" style="width:200px">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input id="pes-search" placeholder="Nome ou número..." value="${escAttr(pesBusca)}" oninput="buscarPesagem(this.value)"></div>
    <button class="btn btn-secondary" onclick="showQuickWeigh()">${ic('balance',16)} Pesagem rápida (curral)</button>
    <button class="btn btn-primary" onclick="showWeightForm()">${ic('balance',16)} Registrar Pesagem</button>`;
  const q=semAcento(pesBusca), pes=pesagensPorAnimal();
  const lista=ordenarPorNumero(STATE.animals.filter(a=>a.status==='Ativo'&&(!q||semAcento(a.name).includes(q)||semAcento(numAnimal(a)).includes(q))));
  const gmdData=parteDaLista('pesagens',lista,q).map(a=>{ const l=pes.get(a.id)||[]; return {...a,recs:l.length,gmd:gmdDe(l),lastW:l.length?l[l.length-1].weight:a.weight}; });
  $('content').innerHTML=`<div class="card" style="padding:0;overflow:hidden"><table>
    <thead><tr><th>Animal</th><th>Categoria</th><th>Peso atual</th><th>GMD (kg/dia)</th><th>Pesagens</th><th>Ações</th></tr></thead>
    <tbody>${lista.length?'':'<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--muted)">Nenhum animal encontrado</td></tr>'}${gmdData.map(a=>`<tr onclick="showWeightHistory(${jsAttr(a.id)})">
      <td><div class="flex items-center gap-10">${brinco(numAnimal(a),a.sex)}<div style="font-weight:600;font-size:14px">${escHtml(a.name||'Sem nome')}</div></div></td>
      <td>${catBadge(a)}</td>
      <td style="font-weight:700;font-size:14px">${a.lastW?nf(a.lastW)+' kg':'—'}</td>
      <td>${a.gmd!==null?`<span style="font-weight:600;color:${parseFloat(a.gmd)>=0.8?'var(--accent)':parseFloat(a.gmd)>=0.4?'var(--warn)':'var(--danger)'}">${a.gmd.pt(3)} kg/d</span>`:'<span style="color:var(--muted)">—</span>'}</td>
      <td>${escHtml(a.recs)}</td>
      <td onclick="event.stopPropagation()"><button class="btn-ghost btn-sm" onclick="showWeightForm(${jsAttr(a.id)})">${ic('plus',16)} Pesar</button></td>
    </tr>`).join('')}${linhaMostrarMais('pesagens',lista.length)}</tbody>
  </table></div>`;
}
window.showWeightForm=function(pre,editId){
  const ex=(STATE.weightRecords||[]).find(w=>w.id===editId);
  const body=`<div class="form-group mb-12"><div class="label">Animal</div><select id="wf-a">${ordenarPorNumero(STATE.animals.filter(a=>a.status==='Ativo')).map(a=>`<option value="${escHtml(a.id)}" ${a.id===pre?'selected':''}>${a.sex==='M'?'♂':'♀'} ${escHtml(a.name||numAnimal(a))} #${escHtml(numAnimal(a))}</option>`).join('')}</select></div>
    <div class="grid-2 gap-12"><div class="form-group"><div class="label">Peso (kg)</div><input type="number" id="wf-w" placeholder="Ex: 380"></div>
    <div class="form-group"><div class="label">Data</div><input type="date" id="wf-d" value="${new Date().isoLocal()}"></div></div>`;
  openModal(`${ic('balance',18)} ${ex?'Corrigir':'Registrar'} Pesagem`,body,async close=>{
    const aId=$('wf-a').value, p=parseFloat($('wf-w').value), data=$('wf-d').value;
    if(!aId){toast('Escolha o animal.','error');return;}
    if(!p){toast('Peso obrigatório!','error');return;}
    const d=duvidaNoPeso(aId,p,data,ex&&ex.id); if(d&&!await perguntar(d)) return;
    if(ex){ STATE.weightRecords=STATE.weightRecords.filter(w=>w!==ex&&!(w.animalId===aId&&w.date===data)); STATE.weightRecords.push({...ex,animalId:aId,weight:p,date:data}); atualizarPesoAtual(aId); if(ex.animalId!==aId) atualizarPesoAtual(ex.animalId); }
    const trocou=ex?false:gravarPeso(aId,p,data);   // v6.0: pesagem com data antiga não troca o peso de hoje
    await saveState();toast(ex?'Pesagem corrigida!':trocou?'Já havia uma pesagem nesse dia: o peso foi trocado.':'Pesagem registrada!');close();redesenharPesagens(aId);
  });
  if(ex) preencher({'wf-a':ex.animalId,'wf-w':ex.weight,'wf-d':ex.date});
};
// ══ v6.1: MARCAR TOUROS (reprodutores) ══════════════════════════════════════
window.showTourosForm=function(){
  if(!guardWrite()) return;
  // machos inteiros com 12+ meses — e os sem data de nascimento (touro comprado costuma vir sem)
  const machos=ordenarPorNumero(STATE.animals.filter(a=>{ if(a.sex!=='M'||a.status!=='Ativo'||a.castrated) return false; const m=idadeOuNull(a); return m===null||m>=12; }));
  if(!machos.length){ toast('Nenhum macho inteiro com 12 meses ou mais no rebanho.','info'); return; }
  const crias=id=>STATE.animals.filter(x=>x.fatherId===id).length;
  const cobs=id=>(STATE.reproEvents||[]).filter(r=>r.fatherId===id).length;
  const body=`
    <div class="text-sm mb-12">Marque os machos que você usa para <b>reproduzir</b> — eles aparecem como <b>Touro</b> e na lista de touros da cobertura.
      Os desmarcados ficam como <b>Boi</b> (engorda) e entram nas indicações de venda.</div>
    <div class="flex gap-8 mb-8" style="flex-wrap:wrap">
      <button type="button" class="btn-ghost btn-sm" onclick="document.querySelectorAll('.tr-sel').forEach(c=>c.checked=true)">Marcar todos</button>
      <button type="button" class="btn-ghost btn-sm" onclick="document.querySelectorAll('.tr-sel').forEach(c=>c.checked=false)">Desmarcar todos</button>
    </div>
    <div style="max-height:50vh;overflow:auto">
      ${machos.map(a=>{const c=crias(a.id),k=cobs(a.id),idade=calcAgeMonths(a.birthDate);return `
      <label class="flex items-center gap-10" style="padding:8px 4px;border-bottom:1px solid var(--border);cursor:pointer">
        <input type="checkbox" class="tr-sel" value="${escAttr(a.id)}" ${a.reprodutor?'checked':''} style="width:18px;height:18px;flex-shrink:0">
        <span style="min-width:44px">${brinco(numAnimal(a),'M')}</span>
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:600">${escHtml(a.name||'Sem nome')} <span class="text-xs text-muted">· ${escHtml(a.breed||'')}${a.lot?' · '+escHtml(a.lot):''}</span></div>
          <div class="text-xs text-muted">${idade!=null?(idade>=24?Math.floor(idade/12)+' anos':idade+' meses'):'idade não informada'}${c?` · <b style="color:var(--accent)">${qtos(c,'cria registrada','crias registradas')}</b>`:''}${k?` · ${qtos(k,'cobertura','coberturas')}`:''}</div>
        </div>
      </label>`;}).join('')}
    </div>`;
  openModal(`${ic('cow',18)} Marcar touros (reprodutores)`,body,async close=>{
    const marcados=new Set([...document.querySelectorAll('.tr-sel')].filter(c=>c.checked).map(c=>c.value));
    let n=0;
    machos.forEach(a=>{ const v=marcados.has(a.id); if(!!a.reprodutor!==v){ a.reprodutor=v; n++; } });
    if(STATE.settings) delete STATE.settings.avisoReprodutor;
    await saveState();
    toast(`${qtos(marcados.size,'touro marcado','touros marcados')}${n?` · ${qtos(n,'alteração','alterações')}`:''}.`);
    close(); renderPage();
  });
};
window.dispensarAvisoReprodutor=async function(){
  if(STATE.settings) delete STATE.settings.avisoReprodutor;
  await saveState(); renderPage();
};

// ══ v6.0: DESMAME ═══════════════════════════════════════════════════════════
window.showWeaningForm=function(){
  if(!guardWrite()) return;
  const lista=bezerrosDesmame();
  const wm=idadeDesmame();
  if(!lista.length){ toast(`Nenhum bezerro na idade de desmame (${wm} meses).`,'info'); return; }
  const hoje=hojeISO();
  const body=`
    <div class="alert-bar mb-12" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('info',16)}</span>
      <div class="text-xs" style="color:var(--info)">Bezerros com ${wm} meses ou mais e os que chegam lá em até 15 dias.
        Marque os desmamados, informe o peso (opcional — entra no histórico de pesagens) e, se quiser, o pasto para onde vão.</div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Data do desmame *</div><input type="date" id="dm-data" value="${hoje}" max="${hoje}"></div>
      <div class="form-group"><div class="label">Mover para o pasto</div>
        <select id="dm-pasto"><option value="">— manter onde está —</option>${(STATE.pastures||[]).map(p=>`<option value="${escAttr(p.name)}">${escHtml(p.name)}</option>`).join('')}</select></div>
    </div>
    <label class="checkbox-row mb-6" style="font-size:12px"><input type="checkbox" id="dm-todos" onchange="document.querySelectorAll('.dm-sel').forEach(c=>c.checked=this.checked)"> Marcar todos</label>
    <div style="max-height:46vh;overflow:auto">
    ${lista.map(({a,idade,pronto,falta})=>{const mae=animalPorRef(a.motherId);return `
      <div class="flex items-center gap-10" style="padding:8px 4px;border-bottom:1px solid var(--border)">
        <input type="checkbox" class="dm-sel" value="${escAttr(a.id)}" ${pronto?'checked':''} style="width:18px;height:18px;flex-shrink:0">
        <span style="min-width:44px">${brinco(numAnimal(a),a.sex)}</span>
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:600">${ic(a.sex==='F'?'female':'male',13)} ${escHtml(a.name||(a.sex==='F'?'Bezerra':'Bezerro'))}</div>
          <div class="text-xs text-muted">${emMeses(idade).toFixed(1).replace('.',',')} meses${mae?' · mãe #'+escHtml(numAnimal(mae)):''}${pronto?'':` · ${falta===1?'falta':'faltam'} ${nDias(falta)}`}</div>
        </div>
        <input type="number" class="dm-peso" data-id="${escAttr(a.id)}" placeholder="kg" step="0.5" min="0" style="width:84px;padding:6px 8px">
      </div>`;}).join('')}
    </div>`;
  openModal(`${ic('cow',18)} Registrar desmame`,body,async close=>{
    const data=$('dm-data').value;
    if(!data){toast('Informe a data do desmame.','error');return;}
    if(data>hojeISO()){toast('A data do desmame está no futuro.','error');return;}
    const sel=[...document.querySelectorAll('.dm-sel')].filter(c=>c.checked).map(c=>c.value);
    if(!sel.length){toast('Marque pelo menos um bezerro.','error');return;}
    const pesos={}; document.querySelectorAll('.dm-peso').forEach(i=>{pesos[i.dataset.id]=parseFloat(String(i.value||'').replace(',','.'));});
    for(const id of sel){
      const p=pesos[id]; if(isNaN(p)) continue;
      if(!(p>0&&p<1000)){toast('Peso de desmame fora do normal: confira os números.','error');[...document.querySelectorAll('.dm-peso')].find(i=>i.dataset.id===id)?.focus();return;}
      const d=duvidaNoPeso(id,p,data); if(d&&!await perguntar(d)) return;
    }
    const destino=$('dm-pasto').value;
    let comPeso=0;
    sel.forEach(id=>{
      const a=STATE.animals.find(x=>x.id===id); if(!a) return;
      a.weanedAt=data;
      const peso=pesos[id];
      if(peso>0&&peso<1000){
        a.weaningWeight=peso;
        gravarPeso(a.id,peso,data,{note:'Peso ao desmame'}); comPeso++;
      }
      if(destino) a.lot=destino;
    });
    await saveState();
    toast(`Desmame registrado: ${qtos(sel.length,'bezerro','bezerros')}${comPeso?`, ${comPeso} com peso`:''}${destino?` → ${destino}`:''}.`);
    close(); renderPage();
  });
};
// ══ v6.0: PESAGEM RÁPIDA (curral) ═══════════════════════════════════════════
// Teclado: número → Enter → peso → Enter → próximo. Cada pesagem é salva na
// hora (se faltar luz, nada se perde). Esc volta / fecha.
let QW=null;
function ultimaPesagemAntes(animalId,data){
  return (STATE.weightRecords||[]).filter(w=>w.animalId===animalId&&w.date&&w.date<data)
    .sort((x,y)=>String(y.date).localeCompare(String(x.date)))[0]||null;
}
window.showQuickWeigh=function(){
  if(!guardWrite()) return;
  document.getElementById('qw-overlay')?.remove();
  const hoje=hojeISO();
  QW={data:hoje,sessao:[],atual:null,opcoes:[],confirmarDif:false};
  const ov=document.createElement('div'); ov.className='modal-overlay'; ov.id='qw-overlay';
  ov.innerHTML=`<div class="modal-box fade-in" style="max-width:780px;width:100%">
    <div class="modal-title"><span>${ic('balance',18)} Pesagem rápida</span><button class="modal-close" title="Fechar" onclick="qwFechar()">${ic('x',15)}</button></div>
    <div class="text-xs text-muted mb-12">Digite o número e tecle <b>Enter</b>; depois o peso e <b>Enter</b> — já vai para o próximo.
      <b>Esc</b> volta ou fecha. Cada pesagem é salva na hora.</div>
    <div class="flex items-center gap-10 mb-12" style="flex-wrap:wrap">
      <span class="text-xs text-muted">Data das pesagens:</span>
      <input type="date" id="qw-data" value="${hoje}" max="${hoje}" style="width:auto;padding:6px 10px" onchange="qwMudarData(this)">
    </div>
    <div class="grid-2 gap-12 mb-8">
      <div class="form-group"><div class="label">${rotuloNum()} do animal</div>
        <input id="qw-num" autocomplete="off" placeholder="Ex: 42" style="font-size:26px;font-weight:700;padding:12px;text-align:center"></div>
      <div class="form-group"><div class="label">Peso (kg)</div>
        <input id="qw-peso" type="number" inputmode="decimal" step="0.5" min="0" placeholder="—" disabled style="font-size:26px;font-weight:700;padding:12px;text-align:center"></div>
    </div>
    <div id="qw-info" style="min-height:60px" class="mb-10"></div>
    <div class="flex items-center gap-10 mb-8" style="flex-wrap:wrap">
      <div id="qw-resumo" class="text-sm" style="flex:1;min-width:200px"></div>
      <button class="btn btn-secondary btn-sm" id="qw-desfazer" onclick="qwDesfazer()" disabled>${ic('refresh',14)} Desfazer última</button>
      <button class="btn btn-primary btn-sm" onclick="qwFechar()">${ic('check',14)} Concluir</button>
    </div>
    <div style="max-height:34vh;overflow:auto" id="qw-lista"></div>
  </div>`;
  document.body.appendChild(ov);
  const num=$('qw-num'), peso=$('qw-peso');
  num.addEventListener('input',()=>{ QW.atual=null; QW.opcoes=[]; QW.confirmarDif=false; peso.value=''; peso.disabled=true; qwInfo(''); });
  num.addEventListener('keydown',e=>{
    if(QW.opcoes.length>1&&/^[fFmM]$/.test(e.key)){
      e.preventDefault(); const sx=e.key.toUpperCase(); const a=QW.opcoes.find(x=>x.sex===sx); if(a) qwEscolher(a.id); return;
    }
    if(e.key==='Enter'){ e.preventDefault(); qwBuscar(); }
    else if(e.key==='Escape'){ e.preventDefault(); if(num.value){ num.value=''; num.dispatchEvent(new Event('input')); } else qwFechar(); }
  });
  peso.addEventListener('input',()=>{ QW.confirmarDif=false; });
  peso.addEventListener('keydown',e=>{
    if(e.key==='Enter'){ e.preventDefault(); qwSalvar(); }
    else if(e.key==='Escape'){ e.preventDefault(); qwVoltarNumero(); }
  });
  qwRender();
  setTimeout(()=>num.focus(),30);
};
// Data das pesagens: aceita hoje ou datas passadas; data no futuro volta.
window.qwMudarData=function(el){
  if(!QW||!el) return;
  if(el.value&&el.value<=hojeISO()) QW.data=el.value; else el.value=QW.data;
  if(QW.atual) qwEscolher(QW.atual);   // atualiza "último peso" para a nova data
};
function qwInfo(html,tipo){
  const el=$('qw-info'); if(!el) return;
  if(!html){ el.innerHTML=''; return; }
  const c={erro:['var(--danger)','var(--danger-dim)'],aviso:['var(--warn)','var(--warn-dim)'],ok:['var(--accent)','var(--accent-dim)']}[tipo]||['var(--text)','var(--bg)'];
  el.innerHTML=`<div style="padding:10px 12px;border-radius:10px;background:${c[1]};color:${c[0]};font-size:13px">${html}</div>`;
}
function qwVoltarNumero(){
  QW.atual=null; QW.opcoes=[]; QW.confirmarDif=false;
  const p=$('qw-peso'); if(p){ p.value=''; p.disabled=true; }
  const n=$('qw-num'); if(n){ n.focus(); n.select(); }
  qwInfo('');
}
window.qwBuscar=function(){
  const t=limparNumero($('qw-num').value); if(!t) return;
  const todos=STATE.animals.filter(a=>normNum(numAnimal(a))===normNum(t));
  const ativos=todos.filter(a=>a.status==='Ativo');
  if(!ativos.length){
    qwInfo(todos.length?`O nº <b>${escHtml(t)}</b> está como <b>${escHtml(todos[0].status)}</b> — não dá para pesar.`:`Nenhum animal ativo com o nº <b>${escHtml(t)}</b>.`,'erro');
    $('qw-num').select(); return;
  }
  if(ativos.length===1){ qwEscolher(ativos[0].id); return; }
  // número repetido entre macho e fêmea: escolhe pelo botão ou pela tecla F / M
  QW.opcoes=ordenarPorNumero(ativos);
  qwInfo(`O nº <b>${escHtml(t)}</b> existe em mais de um animal — tecle <b>F</b> (fêmea) ou <b>M</b> (macho):<div class="flex gap-8 mt-8" style="flex-wrap:wrap">
    ${QW.opcoes.map(a=>`<button type="button" class="btn btn-secondary btn-sm" style="border-color:${corSexo(a.sex)}" onclick="qwEscolher(${jsAttr(a.id)})">${ic(a.sex==='F'?'female':'male',14)} ${a.sex==='F'?'Fêmea':'Macho'} — ${escHtml(a.name||'sem nome')} <b>[${escHtml(a.sex)}]</b></button>`).join('')}</div>`,'aviso');
};
window.qwEscolher=function(id){
  const a=STATE.animals.find(x=>x.id===id); if(!a) return;
  QW.atual=a.id; QW.opcoes=[]; QW.confirmarDif=false;
  const ant=ultimaPesagemAntes(a.id,QW.data);
  const hojeRec=(STATE.weightRecords||[]).find(w=>w.animalId===a.id&&w.date===QW.data);
  const st=animalStatus(a);
  qwInfo(`<div class="flex items-center gap-10" style="flex-wrap:wrap">
      ${brinco(numAnimal(a),a.sex)}
      <span>${ic(a.sex==='F'?'female':'male',15)} <b>${escHtml(a.name||'Sem nome')}</b> · ${escHtml(classifyAnimal(a))}</span>
    </div>
    <div class="text-xs mt-4" style="color:var(--muted)">${ant?`Último peso: <b>${nf(ant.weight)} kg</b> em ${fmtDate(ant.date)} (há ${nDias(diasEntre(ant.date,QW.data))})`:'Sem pesagem anterior'}${st.exp?` · esperado ~${st.exp} kg`:''}
      ${hojeRec?` · <b style="color:var(--warn)">já pesado nesta data (${nf(hojeRec.weight)} kg) — o novo peso substitui</b>`:''}</div>`);
  const p=$('qw-peso'); p.disabled=false; p.value=''; p.focus();
};
window.qwSalvar=async function(){
  const a=STATE.animals.find(x=>x.id===QW.atual); if(!a) return;
  const p=parseFloat(String($('qw-peso').value).replace(',','.'));
  if(!(p>0&&p<2000)){ qwInfo('Peso inválido. Digite o peso em kg (ex.: 385).','erro'); return; }
  const ant=ultimaPesagemAntes(a.id,QW.data);
  // proteção contra erro de digitação (420 virando 42 ou 4200)
  const duvida=duvidaNoPeso(a.id,p,QW.data,(STATE.weightRecords||[]).find(w=>w.animalId===a.id&&w.date===QW.data)?.id);
  if(duvida&&!QW.confirmarDif){
    QW.confirmarDif=true;
    qwInfo(`${duvida} Confira e tecle <b>Enter</b> de novo para confirmar, ou corrija.`,'aviso');
    return;
  }
  QW.confirmarDif=false;
  if(!STATE.weightRecords) STATE.weightRecords=[];
  const mesma=STATE.weightRecords.find(w=>w.animalId===a.id&&w.date===QW.data);
  const pesoAntes=a.weight;
  let desfazer;
  if(mesma){ desfazer={tipo:'atualizou',rec:mesma,antes:mesma.weight}; mesma.weight=p; }
  else { const rec={id:uid(),animalId:a.id,weight:p,date:QW.data,note:'Pesagem rápida'}; STATE.weightRecords.push(rec); desfazer={tipo:'novo',rec}; }
  desfazer.animalId=a.id; desfazer.pesoAntes=pesoAntes;
  atualizarPesoAtual(a.id);
  const okSalvo=await saveState();
  const ganho=ant?p-ant.weight:null, dias=ant?diasEntre(ant.date,QW.data):null;
  QW.sessao.unshift({animalId:a.id,num:numAnimal(a),nome:a.name||'',sex:a.sex,peso:p,ant:ant?ant.weight:null,ganho,
    gmd:(ant&&dias>0)?ganho/dias:null,atualizado:!!mesma,desfazer});
  qwRender();
  if(okSalvo===false) return;   // saveState já mostrou o aviso vermelho
  qwInfo(`${ic('check',14)} Nº <b>${escHtml(numAnimal(a))}</b> — <b>${nf(p)} kg</b> salvo${mesma?' (substituiu a pesagem desta data)':''}.`,'ok');
  const n=$('qw-num'); n.value=''; const pe=$('qw-peso'); pe.value=''; pe.disabled=true; QW.atual=null; n.focus();
};
window.qwDesfazer=async function(){
  const u=QW&&QW.sessao.shift(); if(!u) return;
  const d=u.desfazer;
  if(d.tipo==='novo') STATE.weightRecords=STATE.weightRecords.filter(w=>w.id!==d.rec.id);
  else d.rec.weight=d.antes;
  const a=STATE.animals.find(x=>x.id===d.animalId);
  if(a){ const tem=STATE.weightRecords.some(w=>w.animalId===a.id); if(tem) atualizarPesoAtual(a.id); else a.weight=d.pesoAntes; }
  await saveState();
  qwRender(); qwInfo(`Pesagem do nº <b>${escHtml(u.num)}</b> desfeita.`,'aviso');
  $('qw-num')?.focus();
};
function qwRender(){
  const ses=QW?QW.sessao:[];
  const r=$('qw-resumo'), l=$('qw-lista'), b=$('qw-desfazer');
  if(b) b.disabled=!ses.length;
  if(r){
    const tot=ses.reduce((s,x)=>s+x.peso,0), g=ses.filter(x=>x.gmd!=null);
    r.innerHTML=ses.length?`<b>${ses.length}</b> ${ses.length===1?'pesado':'pesados'} · total <b>${Math.round(tot)} kg</b> · média <b>${Math.round(tot/ses.length)} kg</b>${g.length?` · GMD médio <b>${(g.reduce((s,x)=>s+x.gmd,0)/g.length).toFixed(3).replace('.',',')} kg/dia</b>`:''}`
      :'<span class="text-muted">Nenhuma pesagem nesta sessão ainda.</span>';
  }
  if(l) l.innerHTML=ses.length?`<table style="width:100%"><thead><tr><th>Nº</th><th>Animal</th><th>Peso</th><th>Anterior</th><th>Ganho</th><th>GMD</th></tr></thead><tbody>
    ${ses.map(x=>`<tr>
      <td>${brinco(x.num,x.sex)}</td>
      <td>${escHtml(x.nome||'—')}${x.atualizado?' <span class="chip" style="background:var(--warn-dim);color:var(--warn)">substituiu</span>':''}</td>
      <td style="font-weight:700">${nf(x.peso)} kg</td>
      <td>${x.ant!=null?nf(x.ant)+' kg':'—'}</td>
      <td style="color:${x.ganho==null?'var(--muted)':x.ganho>=0?'var(--accent)':'var(--danger)'}">${x.ganho==null?'—':(x.ganho>=0?'+':'')+nf(Math.round(x.ganho*10)/10)+' kg'}</td>
      <td style="font-weight:600;color:${x.gmd==null?'var(--muted)':x.gmd>=0.8?'var(--accent)':x.gmd>=0.4?'var(--warn)':'var(--danger)'}">${x.gmd==null?'—':x.gmd.toFixed(3).replace('.',',')+' kg/d'}</td>
    </tr>`).join('')}</tbody></table>`:'';
}
window.qwFechar=function(){
  document.getElementById('qw-overlay')?.remove();
  const n=QW?QW.sessao.length:0; QW=null;
  if(n) toast(`${qtos(n,'pesagem registrada','pesagens registradas')}.`);
  renderPage();
};

// Peso atual = o da pesagem MAIS RECENTE (lançar uma pesagem antiga não
// sobrescreve o peso de hoje).
function atualizarPesoAtual(animalId){
  const a=STATE.animals.find(x=>x.id===animalId); if(!a) return;
  const recs=(STATE.weightRecords||[]).filter(w=>w.animalId===animalId&&w.date).sort((x,y)=>String(x.date).localeCompare(String(y.date)));
  if(recs.length) a.weight=recs[recs.length-1].weight;
}
// Peso estranho (420 que virou 42 ou 4200): compara com a última pesagem, ou com o peso do cadastro, e pergunta antes de gravar.
// Devolve '' quando está tudo certo. ignora = a própria pesagem, na hora de corrigir.
function duvidaNoPeso(animalId, p, data, ignora){
  const a=STATE.animals.find(x=>x.id===animalId); if(!a) return '';
  const ant=(STATE.weightRecords||[]).filter(w=>w.animalId===animalId&&w.id!==ignora&&w.date&&w.date<data&&w.weight>0).sort((x,y)=>y.date.localeCompare(x.date))[0];
  const ref=ant?ant.weight:a.weight; if(!(ref>0)) return '';
  const dias=ant?diasEntre(ant.date,data):365;                       // peso do cadastro não tem data: dá um ano de folga
  if(p<=ref+Math.max(ref*0.35,dias*2.5)&&p>=ref*0.65) return '';
  return `<b>${escHtml(a.name||'O nº '+numAnimal(a))}</b> ${ant?`pesava <b>${nf(ref)} kg</b> em ${fmtDate(ant.date)}`:`está no cadastro com <b>${nf(ref)} kg</b>`}. O peso novo é <b>${nf(p)} kg</b> mesmo?`;
}
// Uma pesagem por animal e por dia: pesar de novo no mesmo dia troca o peso.
function gravarPeso(animalId, p, data, extra){
  if(!STATE.weightRecords) STATE.weightRecords=[];
  const mesma=STATE.weightRecords.find(w=>w.animalId===animalId&&w.date===data);
  if(mesma) mesma.weight=p; else STATE.weightRecords.push({id:uid(),animalId,weight:p,date:data,...extra});
  atualizarPesoAtual(animalId);
  return !!mesma;
}
function linhaPesagem(r,i,arr){
  const prev=arr[i+1]; let gmd=null;
  if(prev){ const d=diasEntre(prev.date,r.date); if(d>0) gmd=(r.weight-prev.weight)/d; }
  return `<div class="timeline-item"><div class="flex justify-between items-start"><div>
      <div style="font-weight:600;font-size:14px">${nf(r.weight)} kg</div>
      <div class="text-xs text-muted">${fmtDate(r.date)}${r.note||r.source?' · '+escHtml(r.note||r.source):''}</div>
      ${gmd!==null?`<div class="text-xs" style="color:${gmd>=0.5?'var(--accent)':gmd>=0?'var(--warn)':'var(--danger)'}">GMD: ${gmd.pt(3)} kg/dia</div>`:''}</div>
    <div class="flex gap-4">${btEditar(`showWeightForm(${jsAttr(r.animalId)},${jsAttr(r.id)})`)}<button class="btn-icon" title="Apagar" onclick="delWeight(${jsAttr(r.id)})">${ic('trash',16)}</button></div></div></div>`;
}
const pesagensDe = id => (STATE.weightRecords||[]).filter(w=>w.animalId===id).sort((x,y)=>dataLocal(y.date)-dataLocal(x.date));
// Sem nenhuma pesagem, mas com peso no cadastro: explica, em vez de dizer só "nenhuma".
const semPesagem = a => `<div class="text-muted text-sm" style="text-align:center;padding:20px">Nenhuma pesagem registrada${a&&a.weight?`.<br>Os ${nf(a.weight)} kg vieram do cadastro. Registre a pesagem para ver o ganho por dia.`:''}</div>`;
function redesenharPesagens(id){
  const h=$('hist-peso'), d=$('det-body'), a=STATE.animals.find(x=>x.id===id);
  if(h) h.innerHTML=pesagensDe(id).map(linhaPesagem).join('')||semPesagem(a);
  if(d&&document.querySelector('.det-tab[data-tab="peso"]')) d.innerHTML=renderDetailWeights(id);
  if(currentPage==='animals') renderAnimals(true); else if(currentPage==='weights') renderWeights(true);
}
window.delWeight=function(id){
  const r=(STATE.weightRecords||[]).find(w=>w.id===id); if(!r) return;
  confirmDialog(`Apagar a pesagem de <strong>${nf(r.weight)} kg</strong> de ${fmtDate(r.date)}?`,async()=>{
    STATE.weightRecords=STATE.weightRecords.filter(w=>w!==r); atualizarPesoAtual(r.animalId);
    await saveState();toast('Pesagem apagada.','warn');redesenharPesagens(r.animalId);
  });
};

window.showWeightHistory=function(id){
  const a=STATE.animals.find(x=>x.id===id); if(!a) return;
  openModal(`${ic('balance',18)} Histórico de Peso`,`<div style="font-weight:700;font-size:16px;margin-bottom:16px">${escHtml(a.name||'')} #${escHtml(numAnimal(a))}</div>
    <div id="hist-peso">${pesagensDe(id).map(linhaPesagem).join('')||semPesagem(a)}</div>`,null);
};

// ══════════════════════════════════════════════════════════════════════════════
// ── PATRIMÔNIO (Ferramentas, Veículos, Utensílios) ─────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
let assetFilter = 'Todas';
let assetSearch = '';

function renderPatrimony() {
  const assets = STATE.assets || [];

  $('topbar-actions').innerHTML=`
    <div class="search-wrap" style="width:220px">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input id="asset-search" placeholder="Buscar item..." value="${escAttr(assetSearch)}">
    </div>
    <button class="btn btn-primary" onclick="showAssetForm()">${ic('plus',15)} Novo Item</button>`;

  setTimeout(()=>{
    const s=$('asset-search');
    if(s) s.addEventListener('input',e=>{assetSearch=e.target.value;renderPatrimonyList();});
  },50);

  renderPatrimonyList();
}

function renderPatrimonyList() {
  const assets = (STATE.assets||[])
    .filter(a=>assetFilter==='Todas'||a.category===assetFilter)
    .filter(a=>{
      if(!assetSearch) return true;
      const s=assetSearch.toLowerCase();
      return (a.name||'').toLowerCase().includes(s)||(a.serialNumber||'').toLowerCase().includes(s)||(a.assetNumber||'').toLowerCase().includes(s)||(a.notes||'').toLowerCase().includes(s);
    });

  // Totals
  const totalItems = (STATE.assets||[]).reduce((s,a)=>s+(a.quantity||1),0);
  const totalValue = (STATE.assets||[]).reduce((s,a)=>s+((a.purchaseValue||0)*(a.quantity||1)),0);
  const needRepair = (STATE.assets||[]).filter(a=>a.condition==='Precisa reparo').length;

  // Group by category for summary
  const byCat={};
  (STATE.assets||[]).forEach(a=>{byCat[a.category]=(byCat[a.category]||0)+(a.quantity||1);});

  $('content').innerHTML=`
    <!-- Resumo -->
    <div class="grid-4 mb-20">
      <div class="card stat-card" style="border-color:#4a9e6e33">
        <div class="stat-number text-accent">${totalItems}</div>
        <div class="stat-label">Itens no total</div>
      </div>
      <div class="card stat-card" style="border-color:#6ab0de33">
        <div class="stat-number text-info">${(STATE.assets||[]).length}</div>
        <div class="stat-label">Tipos cadastrados</div>
      </div>
      <div class="card stat-card" style="border-color:#f0c06033">
        <div class="stat-number text-gold" style="font-size:22px">${fmt(totalValue)}</div>
        <div class="stat-label">Valor estimado</div>
      </div>
      <div class="card stat-card" style="border-color:#e0525233">
        <div class="stat-number text-danger">${needRepair}</div>
        <div class="stat-label">Precisam reparo</div>
      </div>
    </div>

    <!-- Filtros por categoria -->
    <div class="filter-pills mb-16" style="flex-wrap:wrap">
      <button class="pill${assetFilter==='Todas'?' active':''}" onclick="setAssetFilter('Todas')">Todas (${(STATE.assets||[]).length})</button>
      ${Object.keys(ASSET_CATEGORIES).map(cat=>{
        const count=(STATE.assets||[]).filter(a=>a.category===cat).length;
        return `<button class="pill${assetFilter===cat?' active':''}" onclick="setAssetFilter(${jsAttr(cat)})">${ASSET_CATEGORIES[cat].emoji} ${cat}${count>0?` (${count})`:''}</button>`;
      }).join('')}
    </div>

    ${assets.length===0?`<div class="empty-state"><div class="empty-icon">${ic('toolbox',16)}</div><div class="empty-title">Nenhum item cadastrado</div><div class="text-muted text-sm">Toque em "Novo Item" para começar o inventário da propriedade.</div></div>`:''}

    ${assets.length>0?`<div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap"><table>
        <thead><tr>
          <th style="width:60px">Nº</th><th>Item</th><th>Categoria</th><th>Qtd</th>
          <th>Estado</th><th>Nº Série</th><th>Compra</th><th>Valor</th><th style="width:90px">Ações</th>
        </tr></thead>
        <tbody>
          ${assets.map(a=>{
            const cfg=ASSET_CATEGORIES[a.category]||{emoji:''+ic('box',16)+'',color:'#888'};
            const condColor={'Novo':'#4a9e6e','Bom':'#7ec8a4','Regular':'#e6a817','Precisa reparo':'#e05252','Sucata':'#666'}[a.condition]||'#888';
            const lowStock=a.minStock>0 && (a.quantity||0)<=a.minStock;
            const onLoan=a.loanedTo&&a.loanedTo.trim();
            return `<tr onclick="showAssetDetail(${jsAttr(a.id)})">
              <td><span style="font-family:monospace;font-size:13px;color:var(--gold);font-weight:600">${escHtml(a.assetNumber||'—')}</span></td>
              <td><div class="flex items-center gap-10">
                <div class="avatar" style="width:34px;height:34px;font-size:17px;background:${escHtml(cfg.color)}22">
                  ${a.photo?`<img src="${fotoSegura(a.photo)}" alt="">`:cfg.emoji}
                </div>
                <div>
                  <div style="font-weight:600;font-size:13px">${escHtml(a.name)} ${lowStock?'<span title="Estoque baixo">'+ic('warning',16)+'</span>':''} ${onLoan?'<span title="Emprestado">'+ic('handshake',16)+'</span>':''}</div>
                  ${onLoan?`<div class="text-xs" style="color:var(--warn)">Emprestado: ${escHtml(a.loanedTo)}</div>`:''}
                </div>
              </div></td>
              <td><span class="chip" style="background:${escHtml(cfg.color)}22;color:${escHtml(cfg.color)};font-size:11px">${cfg.emoji} ${escHtml(a.category)}</span></td>
              <td style="font-weight:700;font-size:14px;color:${lowStock?'var(--danger)':'inherit'}">${escHtml(a.quantity||1)}${a.minStock>0?`<span class="text-xs text-muted"> / mín ${escHtml(a.minStock)}</span>`:''}</td>
              <td><span class="chip" style="background:${condColor}22;color:${condColor}">${escHtml(a.condition||'—')}</span></td>
              <td style="font-size:11px;font-family:monospace;color:var(--muted)">${escHtml(a.serialNumber||'—')}</td>
              <td style="font-size:12px;white-space:nowrap">${a.purchaseDate?fmtDate(a.purchaseDate):'—'}</td>
              <td style="font-size:12px;font-weight:600">${a.purchaseValue?fmt(a.purchaseValue):'—'}</td>
              <td onclick="event.stopPropagation()"><div class="flex gap-4">
                <button class="btn-icon" title="Etiqueta QR" onclick="showAssetQR(${jsAttr(a.id)})">${ic('tag',16)}</button>
                <button class="btn-icon" title="Editar" onclick="showAssetForm(${jsAttr(a.id)})">${ic('edit',16)}</button>
                <button class="btn-icon" title="Excluir" onclick="deleteAsset(${jsAttr(a.id)})">${ic('trash',16)}</button>
              </div></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table></div>
    </div>`:''}`;
}

window.setAssetFilter=function(cat){assetFilter=cat;renderPatrimonyList();};

window.showAssetDetail=function(id){
  const a=(STATE.assets||[]).find(x=>x.id===id);
  if(!a) return;
  const cfg=ASSET_CATEGORIES[a.category]||{emoji:''+ic('box',16)+'',color:'#888'};
  const condColor={'Novo':'#4a9e6e','Bom':'#7ec8a4','Regular':'#e6a817','Precisa reparo':'#e05252','Sucata':'#666'}[a.condition]||'#888';
  const body=`
    <div class="flex gap-20 mb-16 ficha-topo">
      <div style="width:150px;flex-shrink:0">
        <div class="photo-zone" style="height:150px;display:flex;align-items:center;justify-content:center" onclick="triggerAssetPhoto(${jsAttr(a.id)})">
          ${a.photo?`<img src="${fotoSegura(a.photo)}" style="width:100%;height:100%;object-fit:cover;border-radius:8px">`:
            `<div style="text-align:center"><div style="font-size:48px">${cfg.emoji}</div><div class="text-xs text-muted mt-4">Toque para foto</div></div>`}
        </div>
        <input type="file" id="aph-${escHtml(a.id)}" accept="image/*" style="display:none" onchange="handleAssetPhoto(${jsAttr(a.id)},this)">
      </div>
      <div style="flex:1">
        <div style="font-family:var(--font-head);font-size:22px;font-weight:700">${escHtml(a.name)}</div>
        <div class="flex gap-8 mt-6 mb-12" style="flex-wrap:wrap">
          <span class="chip" style="background:${escHtml(cfg.color)}22;color:${escHtml(cfg.color)}">${cfg.emoji} ${escHtml(a.category)}</span>
          ${a.assetNumber?`<span class="chip" style="background:color-mix(in srgb,var(--gold) 14%,transparent);color:var(--gold)">Nº ${escHtml(a.assetNumber)}</span>`:''}
          <span class="chip" style="background:${condColor}22;color:${condColor}">${escHtml(a.condition||'—')}</span>
        </div>
        <div class="grid-2 gap-8">
          ${[
            ['Quantidade', a.quantity||1],
            ['Nº de Série', escHtml(a.serialNumber||'—')],
            ['Data de Compra', a.purchaseDate?fmtDate(a.purchaseDate):'—'],
            ['Valor unitário', a.purchaseValue?fmt(a.purchaseValue):'—'],
            ['Valor total', a.purchaseValue?fmt((a.purchaseValue||0)*(a.quantity||1)):'—'],
            ['Local', escHtml(a.location||'—')],
          ].map(([k,v])=>`<div><div class="label">${k}</div><div style="font-size:13px;font-weight:500;margin-top:2px">${v}</div></div>`).join('')}
        </div>
        ${a.notes?`<div class="mt-10" style="font-size:12px;color:var(--muted);background:var(--bg);border-radius:8px;padding:10px">${ic('note',16)} ${escHtml(a.notes)}</div>`:''}
      </div>
    </div>`;
  openModal(`${cfg.emoji} ${escHtml(a.name)}`,body,null);
};

window.triggerAssetPhoto=id=>document.getElementById(`aph-${id}`)?.click();
window.handleAssetPhoto=async function(id,input){
  const file=input.files[0];if(!file)return;
  const foto=await lerFotoReduzida(file); if(!foto) return;
  {
    const idx=(STATE.assets||[]).findIndex(a=>a.id===id);
    if(idx>=0){STATE.assets[idx].photo=foto;await saveState();toast('Foto salva!');document.querySelector('.modal-overlay')?.remove();renderPatrimonyList();}
  }
};

window.deleteAsset=function(id){
  const a=(STATE.assets||[]).find(x=>x.id===id);
  confirmDialog(`Excluir <strong>${escHtml(a?.name||'item')}</strong> do inventário?`,async()=>{
    STATE.assets=STATE.assets.filter(x=>x.id!==id);await saveState();toast('Item removido.','warn');renderPatrimonyList();
  });
};

window.showAssetForm=function(id){
  const ex=id?(STATE.assets||[]).find(a=>a.id===id):null;
  const a=ex||{id:'',assetNumber:'',name:'',category:'Ferramenta Manual',quantity:1,condition:'Bom',serialNumber:'',purchaseDate:'',purchaseValue:'',location:'',photo:null,notes:''};

  // Build suggestions datalist for current category
  const firstCat=a.category;
  const suggestions=ASSET_CATEGORIES[firstCat]?.items||[];

  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Categoria *</div>
        <select id="as-cat" onchange="updateAssetSuggestions()">
          ${Object.keys(ASSET_CATEGORIES).map(c=>`<option value="${c}" ${a.category===c?'selected':''}>${ASSET_CATEGORIES[c].emoji} ${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><div class="label">Numeração / Marca (ferro quente, etc.)</div>
        <input id="as-num" value="${escHtml(a.assetNumber||'')}" placeholder="Ex: 001, A-15, marca própria">
      </div>
    </div>

    <div class="form-group mb-12">
      <div class="label">Item * — escolha da lista ou digite</div>
      <input id="as-name" value="${escHtml(a.name||'')}" placeholder="Digite ou selecione..." list="asset-suggestions" autocomplete="off">
      <datalist id="asset-suggestions">
        ${suggestions.map(s=>`<option value="${s}">`).join('')}
      </datalist>
      <div class="text-xs text-muted mt-4">${ic('bulb',16)} Comece a digitar para ver sugestões, ou escreva um nome novo.</div>
    </div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Quantidade</div>
        <input type="number" id="as-qty" value="${escHtml(a.quantity||1)}" min="1" placeholder="1">
      </div>
      <div class="form-group"><div class="label">Estado de conservação</div>
        <select id="as-cond">${ASSET_CONDITIONS.map(c=>`<option ${a.condition===c?'selected':''}>${c}</option>`).join('')}</select>
      </div>
    </div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Nº de Série (opcional)</div>
        <input id="as-serial" value="${escHtml(a.serialNumber||'')}" placeholder="Ex: chassi, série do motor">
      </div>
      <div class="form-group"><div class="label">Local onde fica</div>
        <input id="as-loc" value="${escHtml(a.location||'')}" placeholder="Ex: Galpão, Casa de ferramentas">
      </div>
    </div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Data de compra</div>
        <input type="date" id="as-date" value="${escHtml(a.purchaseDate||'')}">
      </div>
      <div class="form-group"><div class="label">Valor unitário (R$)</div>
        <input type="number" id="as-val" value="${escHtml(a.purchaseValue||'')}" placeholder="0,00" step="0.01">
      </div>
    </div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">${ic('warning',16)} Estoque mínimo (alerta)</div>
        <input type="number" id="as-min" value="${escHtml(a.minStock||'')}" placeholder="0 = sem alerta" min="0">
        <div class="text-xs text-muted mt-4">Avisa no painel quando a quantidade ficar abaixo disso.</div>
      </div>
      <div class="form-group"><div class="label">${ic('handshake',16)} Emprestado para (opcional)</div>
        <input id="as-loan" value="${escHtml(a.loanedTo||'')}" placeholder="Nome de quem pegou emprestado">
      </div>
    </div>

    <div class="form-group mb-12">
      <div class="label">Foto do item</div>
      <div class="photo-zone" onclick="document.getElementById('as-photo-input').click()" id="as-pz" style="height:110px;display:flex;align-items:center;justify-content:center">
        ${a.photo?`<img src="${fotoSegura(a.photo)}" style="max-height:100px;border-radius:8px">`:'<div style="text-align:center"><div style="font-size:30px">'+ic('camera',16)+'</div><div class="text-xs text-muted mt-4">Toque para foto</div></div>'}
      </div>
      <input type="file" id="as-photo-input" accept="image/*" style="display:none">
    </div>

    <div class="form-group"><div class="label">Observações</div>
      <textarea id="as-notes" rows="2" placeholder="Ex: comprado usado, precisa afiar, emprestado para vizinho...">${escHtml(a.notes||'')}</textarea>
    </div>`;

  openModal(ex?`${ic('edit',18)} Editar: ${escHtml(a.name)}`:`${ic('plus',15)} Novo Item de Patrimônio`,body,async close=>{
    const name=$('as-name').value.trim();
    if(!name){toast('Informe o item!','error');return;}
    let photo=a.photo;
    const pi=$('as-photo-input');
    if(pi.files[0]) photo=(await lerFotoReduzida(pi.files[0]))||photo;   // 6.3: foto do arquivo no tamanho das outras
    const updated={
      id:ex?ex.id:uid(),
      assetNumber:$('as-num').value.trim(),
      name,
      category:$('as-cat').value,
      quantity:parseInt($('as-qty').value)||1,
      condition:$('as-cond').value,
      serialNumber:$('as-serial').value.trim(),
      location:$('as-loc').value.trim(),
      purchaseDate:$('as-date').value,
      purchaseValue:parseFloat($('as-val').value)||0,
      minStock:parseInt($('as-min').value)||0,
      loanedTo:$('as-loan').value.trim(),
      loanDate:($('as-loan').value.trim() && !a.loanedTo)?new Date().isoLocal():(a.loanDate||''),
      photo,
      notes:$('as-notes').value.trim(),
    };
    if(!STATE.assets) STATE.assets=[];
    if(ex){const idx=STATE.assets.findIndex(x=>x.id===ex.id);STATE.assets[idx]=updated;}
    else STATE.assets.push(updated);
    await saveState();toast(ex?'Item atualizado!':'Item cadastrado!');close();renderPatrimony();
  });

  setTimeout(()=>{
    const pin=$('as-photo-input');
    if(pin) pin.addEventListener('change',function(){
      if(!this.files[0])return;
      const r=new FileReader();r.onload=e=>{$('as-pz').innerHTML=`<img src="${escHtml(e.target.result)}" style="max-height:100px;border-radius:8px">`;};r.readAsDataURL(this.files[0]);
    });
  },50);
};

window.updateAssetSuggestions=function(){
  const cat=$('as-cat')?.value;
  if(!cat) return;
  const dl=$('asset-suggestions');
  const items=ASSET_CATEGORIES[cat]?.items||[];
  if(dl) dl.innerHTML=items.map(s=>`<option value="${s}">`).join('');
};

// ── QR CODE / ETIQUETA para item de patrimônio ────────────────────────────────
window.showAssetQR=function(id){
  const a=(STATE.assets||[]).find(x=>x.id===id);
  if(!a) return;
  const cfg=ASSET_CATEGORIES[a.category]||{emoji:''+ic('box',16)+'',color:'#888'};
  // Payload que vai no QR
  const payload=`GADOCONTROL|${a.assetNumber||a.id}|${a.name}|${a.category}|Qtd:${a.quantity||1}`;   // texto puro: conteúdo do QR (não é HTML)
  let qrImg='';
  try{
    const qr=qrcode(0,'M');
    qr.addData(payload);
    qr.make();
    qrImg=qr.createDataURL(6,8);
  }catch(e){ qrImg=''; }

  const body=`
    <div style="text-align:center">
      <div id="qr-label" style="background:#fff;color:#000;border-radius:12px;padding:20px;display:inline-block;min-width:260px;border:2px solid #000">
        <div style="font-size:22px;font-weight:700;margin-bottom:2px">${cfg.emoji} ${escHtml(a.name)}</div>
        ${a.assetNumber?`<div style="font-size:28px;font-weight:800;letter-spacing:2px;margin-bottom:8px">Nº ${escHtml(a.assetNumber)}</div>`:'<div style="margin-bottom:8px"></div>'}
        ${qrImg?`<img src="${qrImg}" style="width:180px;height:180px" alt="QR">`:'<div style="color:#999;padding:40px">QR indisponível</div>'}
        <div style="font-size:13px;margin-top:8px;font-weight:600">${escHtml(a.category)}</div>
        <div style="font-size:12px;color:#555">Quantidade: ${escHtml(a.quantity||1)}${a.serialNumber?` · Série: ${escHtml(a.serialNumber)}`:''}</div>
        <div style="font-size:11px;color:#888;margin-top:6px">${ic('cow',16)} GadoControl</div>
      </div>
      <div class="mt-16" style="display:flex;gap:10px;justify-content:center">
        <button class="btn btn-primary" onclick="printAssetLabel()">${ic('print',15)} Imprimir Etiqueta</button>
      </div>
      <div class="text-xs text-muted mt-8">Cole a etiqueta impressa no item. O QR guarda o número e nome para conferência rápida.</div>
    </div>`;
  openModal(`${ic('tag',16)} Etiqueta — ${escHtml(a.name)}`,body,null);
};

window.printAssetLabel=function(){
  const label=$('qr-label');
  if(!label) return;
  abrirFolha(`<html><head><title>Etiqueta</title></head><body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif">${label.outerHTML}</body></html>`);
};

// ══════════════════════════════════════════════════════════════════════════════
// ── MANUTENÇÃO de veículos e equipamentos ──────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderMaintenance() {
  $('topbar-actions').innerHTML=`<button class="btn btn-primary" onclick="showMaintForm()">${ic('plus',16)} Nova Manutenção</button>`;
  const today=new Date();
  const vence=new Map(manutencoesAVencer().map(m=>[m.id,m]));   // refeita depois: esta não vence mais
  const list=(STATE.maintenance||[]).map(m=>vence.get(m.id)||{...m,nextDate:null,daysLeft:null}).sort((a,b)=>(a.daysLeft??9999)-(b.daysLeft??9999));

  const overdue=list.filter(m=>m.daysLeft!==null&&m.daysLeft<0);
  const soon=list.filter(m=>m.daysLeft!==null&&m.daysLeft>=0&&m.daysLeft<=15);
  const totalCost=(STATE.maintenance||[]).reduce((s,m)=>s+(m.cost||0),0);

  $('content').innerHTML=`
    <div class="grid-3 mb-20">
      <div class="card stat-card" style="border-color:#e0525233"><div class="stat-number text-danger">${overdue.length}</div><div class="stat-label">Manutenções vencidas</div></div>
      <div class="card stat-card" style="border-color:#e6a81733"><div class="stat-number text-warn">${soon.length}</div><div class="stat-label">Próximas (15 dias)</div></div>
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-gold" style="font-size:22px">${fmt(totalCost)}</div><div class="stat-label">Custo total registrado</div></div>
    </div>

    ${overdue.length?`<div class="mb-16"><div class="section-title mb-10" style="color:var(--danger)">${ic('dotRed',17)} Vencidas</div>
      ${overdue.map(m=>`<div class="alert-bar mb-8" style="background:var(--danger-dim);border:1px solid #e0525244"><span class="alert-icon">${ic('wrench',16)}</span>
        <div><div style="font-weight:600;color:var(--danger);font-size:13px">${escHtml(m.assetName)} — ${escHtml(m.type)}</div>
        <div class="text-muted text-sm">Venceu ${fmtDate(m.nextDate)} (há ${nDias(Math.abs(m.daysLeft))})</div></div></div>`).join('')}</div>`:''}

    <div class="card" style="padding:0;overflow:hidden">
      <table>
        <thead><tr><th>Item</th><th>Tipo</th><th>Última</th><th>Intervalo</th><th>Próxima</th><th>Custo</th><th></th></tr></thead>
        <tbody>
          ${list.length===0?`<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--muted)">Nenhuma manutenção registrada</td></tr>`:''}
          ${list.map(m=>`<tr>
            <td style="font-weight:600;font-size:13px">${ic('wrench',16)} ${escHtml(m.assetName)}</td>
            <td style="font-size:13px">${escHtml(m.type)}</td>
            <td style="font-size:12px">${fmtDate(m.lastDate)}</td>
            <td style="font-size:12px">${m.intervalDays?m.intervalDays+' dias':'—'}</td>
            <td>${m.nextDate?`<span class="chip" style="background:${m.daysLeft<0?'var(--danger-dim)':m.daysLeft<=15?'var(--warn-dim)':'var(--accent-dim)'};color:${m.daysLeft<0?'var(--danger)':m.daysLeft<=15?'var(--warn)':'var(--accent)'}">${fmtDate(m.nextDate)}, ${emDias(m.daysLeft)}</span>`:'—'}</td>
            <td style="font-size:12px">${m.cost?fmt(m.cost):'—'}</td>
            <td><div class="flex gap-4">
              <button class="btn-icon" title="Marcar como feita hoje" onclick="doMaintNow(${jsAttr(m.id)})">${ic('check',16)}</button>
              ${btEditar(`showMaintForm(${jsAttr(m.id)})`)}
              <button class="btn-icon" title="Excluir" onclick="delMaint(${jsAttr(m.id)})">${ic('trash',16)}</button>
            </div></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

window.doMaintNow=async function(id){
  const idx=(STATE.maintenance||[]).findIndex(m=>m.id===id);
  if(idx>=0){STATE.maintenance[idx].lastDate=new Date().isoLocal();STATE.maintenance[idx].done=true;await saveState();toast('Manutenção registrada como feita hoje!');renderMaintenance();}
};
window.delMaint=function(id){confirmDialog('Remover esta manutenção?',async()=>{STATE.maintenance=STATE.maintenance.filter(m=>m.id!==id);await saveState();toast('Removida.','warn');renderMaintenance();});};

window.showMaintForm=function(editId){
  const ex=(STATE.maintenance||[]).find(m=>m.id===editId);
  const assets=STATE.assets||[];
  const maintTypes=['Troca de óleo','Afiar corrente','Afiar lâmina','Revisão geral','Troca de pneu','Troca de filtro','Lubrificação','Troca de correia','Recarga de bateria','Solda / Reparo','Pintura','Limpeza','Calibragem','Outro'];
  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Item / Veículo</div>
        <select id="mn-asset">
          <option value="">— Selecione —</option>
          ${assets.map(a=>`<option value="${escHtml(a.id)}">${ASSET_CATEGORIES[a.category]?.emoji||''+ic('box',16)+''} ${escHtml(a.name)}${a.assetNumber?` (${escHtml(a.assetNumber)})`:''}</option>`).join('')}
          <option value="__manual__">${ic('edit',16)} Outro (digitar)</option>
        </select>
      </div>
      <div class="form-group"><div class="label">Tipo de manutenção</div>
        <select id="mn-type">${maintTypes.map(t=>`<option>${t}</option>`).join('')}</select>
      </div>
    </div>
    <div id="mn-manual-wrap" style="display:none" class="form-group mb-12"><div class="label">Nome do item</div><input id="mn-manual" placeholder="Ex: Bomba d'água"></div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Data da última manutenção</div><input type="date" id="mn-last" value="${new Date().isoLocal()}"></div>
      <div class="form-group"><div class="label">Repetir a cada (dias)</div><input type="number" id="mn-int" placeholder="Ex: 180"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Custo (R$)</div><input type="number" id="mn-cost" placeholder="0,00"></div>
      <div class="form-group"><div class="label">&nbsp;</div><div class="text-xs text-muted" style="padding-top:10px">${ic('bulb',16)} Ex: óleo a cada 180 dias, afiar a cada 30 dias</div></div>
    </div>
    <div class="form-group"><div class="label">Observações</div><textarea id="mn-notes" rows="2"></textarea></div>`;
  openModal(`${ic('wrench',18)} ${ex?'Editar':'Nova'} Manutenção`,body,async close=>{
    const sel=$('mn-asset').value;
    if(!sel){toast('Selecione o item!','error');return;}
    let assetId=sel,assetName='';
    if(sel==='__manual__'){assetName=$('mn-manual').value.trim();if(!assetName){toast('Digite o nome!','error');return;}assetId='';}
    else{const a=STATE.assets.find(x=>x.id===sel);assetName=a?.name||'';}
    guardarEm('maintenance',ex,{assetId,assetName,type:$('mn-type').value,lastDate:$('mn-last').value,intervalDays:parseInt($('mn-int').value)||0,cost:parseFloat($('mn-cost').value)||0,notes:$('mn-notes').value.trim(),done:true});
    await saveState();toast(ex?'Manutenção atualizada!':'Manutenção cadastrada!');close();renderMaintenance();
  });
  $('mn-asset').addEventListener('change',function(){$('mn-manual-wrap').style.display=this.value==='__manual__'?'':'none';});
  if(ex){
    const tem=ex.assetId&&assets.some(a=>a.id===ex.assetId);
    preencher({'mn-asset':tem?ex.assetId:'__manual__','mn-manual':tem?'':ex.assetName,'mn-type':ex.type,'mn-last':ex.lastDate,'mn-int':ex.intervalDays||'','mn-cost':ex.cost||'','mn-notes':ex.notes});
    if(!tem) $('mn-manual-wrap').style.display='';
  }
};

// ══════════════════════════════════════════════════════════════════════════════
// ── PLUVIOMETRIA (registro de chuva) ───────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderRainfall() {
  $('topbar-actions').innerHTML=`<button class="btn btn-primary" onclick="showRainForm()">${ic('plus',16)} Registrar Chuva</button>`;
  const records=(STATE.rainfall||[]).slice().sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));

  // Group by month for current & last year
  const byMonth={};
  records.forEach(r=>{
    const d=dataLocal(r.date);
    const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    byMonth[key]=(byMonth[key]||0)+(r.mm||0);
  });

  const now=new Date();
  const curYear=now.getFullYear();
  const monthNames=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const yearData=Array.from({length:12},(_,i)=>{
    const key=`${curYear}-${String(i+1).padStart(2,'0')}`;
    return {month:monthNames[i],mm:byMonth[key]||0};
  });
  const maxMm=Math.max(...yearData.map(d=>d.mm),50);
  const totalYear=yearData.reduce((s,d)=>s+d.mm,0);
  const totalAll=records.reduce((s,r)=>s+(r.mm||0),0);

  $('content').innerHTML=`
    <div class="grid-3 mb-20">
      <div class="card stat-card" style="border-color:#3d8fe033"><div class="stat-number text-info">${nf(totalYear)} mm</div><div class="stat-label">Total em ${curYear}</div></div>
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${records.length}</div><div class="stat-label">Registros de chuva</div></div>
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${nf(totalAll)} mm</div><div class="stat-label">Total acumulado</div></div>
    </div>

    <!-- Gráfico de barras mensal -->
    <div class="card mb-20">
      <div class="section-title mb-16">${ic('rain',16)} Chuva por mês — ${curYear}</div>
      <div style="display:flex;align-items:flex-end;gap:8px;height:180px;padding-top:20px">
        ${yearData.map((d,i)=>`
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end">
            <div style="font-size:10px;color:var(--muted);margin-bottom:4px">${d.mm>0?nf(d.mm):''}</div>
            <div class="coluna" style="--i:${i};width:100%;background:${d.mm>0?'linear-gradient(180deg,#3d8fe0,#1a5a9a)':'var(--border)'};border-radius:4px 4px 0 0;height:${Math.max((d.mm/maxMm)*130,2)}px"></div>
            <div style="font-size:10px;color:var(--muted);margin-top:6px">${d.month}</div>
          </div>`).join('')}
      </div>
    </div>

    <!-- Lista -->
    <div class="card" style="padding:0;overflow:hidden">
      <table>
        <thead><tr><th>Data</th><th>Chuva (mm)</th><th>Observação</th><th></th></tr></thead>
        <tbody>
          ${records.length===0?`<tr><td colspan="4" style="text-align:center;padding:40px;color:var(--muted)">Nenhum registro</td></tr>`:''}
          ${records.map(r=>`<tr>
            <td style="font-size:13px">${fmtDate(r.date)}</td>
            <td><span style="font-weight:700;color:var(--info)">${ic('drop',16)} ${nf(r.mm)} mm</span></td>
            <td style="font-size:12px;color:var(--muted)">${escHtml(r.notes||'')}</td>
            <td><div class="flex gap-4">${btEditar(`showRainForm(${jsAttr(r.id)})`)}<button class="btn-icon" title="Excluir" onclick="delRain(${jsAttr(r.id)})">${ic('trash',16)}</button></div></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}
window.delRain=function(id){confirmDialog('Remover registro de chuva?',async()=>{STATE.rainfall=STATE.rainfall.filter(r=>r.id!==id);await saveState();toast('Removido.','warn');renderRainfall();});};
window.showRainForm=function(editId){
  const ex=(STATE.rainfall||[]).find(r=>r.id===editId);
  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Data</div><input type="date" id="rn-d" value="${new Date().isoLocal()}"></div>
      <div class="form-group"><div class="label">Quantidade (mm)</div><input type="number" id="rn-mm" placeholder="Ex: 45" step="0.1"></div>
    </div>
    <div class="form-group"><div class="label">Observação</div><input id="rn-n" placeholder="Ex: chuva forte, com granizo..."></div>
    <div class="alert-bar mt-12" style="background:var(--info-dim);border:1px solid #3d8fe044"><span>${ic('bulb',16)}</span><div class="text-xs" style="color:var(--info)">Anote a medição do pluviômetro. Ajuda a planejar plantio, formação de pasto e reservas de água.</div></div>`;
  openModal(`${ic('rain',18)} ${ex?'Editar':'Registrar'} Chuva`,body,async close=>{
    const mm=parseFloat($('rn-mm').value);
    if(isNaN(mm)){toast('Informe os mm!','error');return;}
    guardarEm('rainfall',ex,{date:$('rn-d').value,mm,notes:$('rn-n').value.trim()});
    await saveState();toast(ex?'Chuva corrigida!':'Chuva registrada!');close();renderRainfall();
  });
  if(ex) preencher({'rn-d':ex.date,'rn-mm':ex.mm,'rn-n':ex.notes||ex.note});
};

// ══════════════════════════════════════════════════════════════════════════════
// ── PRODUÇÃO DE LEITE ──────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderMilk() {
  $('topbar-actions').innerHTML=`<button class="btn btn-secondary" onclick="showMilkForm()">${ic('plus',16)} Uma vaca</button><button class="btn btn-primary" onclick="showMilkBulk()">${ic('milk',16)} Ordenha do dia</button>`;
  if(Lida.naAbaVacas()){ $('content').innerHTML=Lida.abasDoLeite()+Lida.telaVacas(); return; }   // 6.9
  const records=(STATE.milkRecords||[]).slice().sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));
  const today=new Date().isoLocal();
  const todayTotal=records.filter(r=>r.date===today).reduce((s,r)=>s+(r.liters||0),0);

  // Last 14 days chart
  const days=[];
  for(let i=13;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push(d.isoLocal());}
  const dayData=days.map(day=>{
    const total=records.filter(r=>r.date===day).reduce((s,r)=>s+(r.liters||0),0);
    const d=dataLocal(day);
    return {label:`${d.getDate()}/${d.getMonth()+1}`,liters:total};
  });
  const maxL=Math.max(...dayData.map(d=>d.liters),10);
  const total30=records.filter(r=>{const d=dataLocal(r.date);return (new Date()-d)/86400000<=30;}).reduce((s,r)=>s+(r.liters||0),0);

  // Per-cow totals (last 30 days)
  const byCow={};
  records.filter(r=>{const d=dataLocal(r.date);return (new Date()-d)/86400000<=30;}).forEach(r=>{
    if(!byCow[r.animalId])byCow[r.animalId]={name:r.animalName,total:0,count:0};
    byCow[r.animalId].total+=r.liters||0;byCow[r.animalId].count++;
  });
  const cowRanking=Object.values(byCow).sort((a,b)=>b.total-a.total);

  $('content').innerHTML=Lida.abasDoLeite()+`
    <div class="grid-3 mb-20">
      <div class="card stat-card" style="border-color:var(--gold)"><div class="stat-number" style="color:var(--gold)">${nf(Math.round(todayTotal*10)/10)} L</div><div class="stat-label">Produção hoje</div></div>
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${nf(Math.round(total30*10)/10)} L</div><div class="stat-label">Últimos 30 dias</div></div>
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${Lida.vacasEmLeite().length}</div><div class="stat-label">Vacas em leite</div></div>
    </div>

    <div class="card mb-20">
      <div class="section-title mb-16">${ic('milk',16)} Produção — últimos 14 dias</div>
      <div style="display:flex;align-items:flex-end;gap:6px;height:160px;padding-top:20px">
        ${dayData.map((d,i)=>`
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end">
            <div style="font-size:9px;color:var(--muted);margin-bottom:3px">${d.liters>0?nf(Math.round(d.liters*10)/10):''}</div>
            <div class="coluna" style="--i:${i};width:100%;background:${d.liters>0?'linear-gradient(180deg,#f0e0a0,#c0a850)':'var(--border)'};border-radius:3px 3px 0 0;height:${Math.max((d.liters/maxL)*110,2)}px"></div>
            <div style="font-size:9px;color:var(--muted);margin-top:5px">${escHtml(d.label)}</div>
          </div>`).join('')}
      </div>
    </div>

    <div class="grid-2 gap-20">
      <div class="card">
        <div class="section-title mb-16">${ic('trophy',16)} Ranking de vacas (30 dias)</div>
        ${cowRanking.length===0?'<div class="text-muted text-sm">Nenhum registro ainda</div>':''}
        ${cowRanking.slice(0,10).map((c,i)=>`
          <div class="flex items-center gap-10 mb-10">
            <span style="font-size:16px;width:24px">${i===0?''+ic('medal1',16)+'':i===1?''+ic('medal2',16)+'':i===2?''+ic('medal3',16)+'':`${i+1}º`}</span>
            <div class="flex-1"><div style="font-weight:600;font-size:13px">${ic('cow',16)} ${escHtml(c.name)}</div>
            <div class="progress-bar mt-4"><div class="progress-fill" style="width:${(c.total/cowRanking[0].total)*100}%;background:#c0a850"></div></div></div>
            <div style="text-align:right"><div style="font-weight:700;font-size:14px;color:var(--gold)">${c.total.pt(1)} L</div>
            <div class="text-xs text-muted">${(c.total/c.count).pt(1)} L por ordenha</div></div>
          </div>`).join('')}
      </div>
      <div class="card">
        <div class="section-title mb-16">${ic('clipboard',16)} Últimos registros</div>
        <div style="max-height:400px;overflow-y:auto">
        ${records.length===0?'<div class="text-muted text-sm">Nenhum registro</div>':''}
        ${records.slice(0,30).map(r=>`
          <div class="flex justify-between items-center mb-8" style="padding:8px;background:var(--bg);border-radius:8px">
            <div><div style="font-weight:600;font-size:13px">${ic('cow',16)} ${escHtml(r.animalName)}</div><div class="text-xs text-muted">${fmtDate(r.date)}${r.shift?` · ${r.shift}`:''}</div></div>
            <div class="flex items-center gap-8"><span style="font-weight:700;color:var(--gold)">${nf(r.liters)} L</span>
            ${btEditar(`showMilkForm(${jsAttr(r.id)})`)}<button class="btn-icon" title="Excluir" onclick="delMilk(${jsAttr(r.id)})">${ic('trash',16)}</button></div>
          </div>`).join('')}
        </div>
      </div>
    </div>`;
}
window.delMilk=function(id){
  const m=(STATE.milkRecords||[]).find(x=>x.id===id); if(!m) return;
  confirmDialog(`Apagar a ordenha de <strong>${escHtml(m.animalName||'vaca')}</strong> (${fmtDate(m.date)}, ${nf(m.liters)} L)?`,async()=>{
    STATE.milkRecords=STATE.milkRecords.filter(r=>r.id!==id);await saveState();toast('Ordenha apagada.','warn');renderMilk();
  });
};
// Quem pode ser ordenhada: a fêmea que já pariu ou já tem ordenha lançada. Se nenhuma está marcada assim, vale a de 18 meses ou mais (ou sem idade).
function vacasDeOrdenha(){
  const f=ordenarPorNumero(STATE.animals.filter(a=>a.sex==='F'&&a.status==='Ativo')), comLeite=new Set((STATE.milkRecords||[]).map(r=>r.animalId));
  const v=f.filter(a=>a.hadFirstBirth||comLeite.has(a.id));
  return v.length?v:f.filter(a=>{ const m=idadeOuNull(a); return m===null||m>=18; });
}
window.showMilkForm=function(editId){
  const ex=(STATE.milkRecords||[]).find(r=>r.id===editId), cows=vacasDeOrdenha();
  const dela=ex&&!cows.some(a=>a.id===ex.animalId)&&STATE.animals.find(a=>a.id===ex.animalId); if(dela) cows.unshift(dela);
  if(!cows.length){ toast('Nenhuma vaca para ordenhar. Marque "Já teve 1º parto" no cadastro dela.','warn'); return; }
  const body=`
    <div class="form-group mb-12"><div class="label">Vaca</div>
      <select id="mk-a">${cows.map(a=>`<option value="${escHtml(a.id)}">${escHtml(a.name||numAnimal(a))} #${escHtml(numAnimal(a))}</option>`).join('')}</select>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Litros</div><input type="number" id="mk-l" placeholder="Ex: 8.5" step="0.1"></div>
      <div class="form-group"><div class="label">Data</div><input type="date" id="mk-d" value="${new Date().isoLocal()}"></div>
    </div>
    <div class="form-group"><div class="label">Turno</div>
      <select id="mk-s"><option value="">—</option><option>Manhã</option><option>Tarde</option><option>Noite</option></select>
    </div>`;
  openModal(`${ic('milk',18)} ${ex?'Editar':'Registrar'} Ordenha`,body,async close=>{
    const aId=$('mk-a').value,liters=parseFloat($('mk-l').value);
    if(!liters){toast('Informe os litros!','error');return;}
    const a=STATE.animals.find(x=>x.id===aId), cl=Lida.carencia(aId).leite;
    if(cl>$('mk-d').value&&!await perguntar(`<b>${escHtml(a?(a.name||'Nº '+numAnimal(a)):'Esta vaca')}</b> está em carência: o leite dela não pode ir para o tanque antes de ${fmtDate(cl)}. Registrar a ordenha assim mesmo?`)) return;
    guardarEm('milkRecords',ex,{animalId:aId,animalName:a?(a.name||numAnimal(a)):aId,liters,date:$('mk-d').value,shift:$('mk-s').value});
    await saveState();toast(ex?'Ordenha corrigida!':'Ordenha registrada!');close();renderMilk();
  });
  if(ex) preencher({'mk-a':ex.animalId,'mk-l':ex.liters,'mk-d':ex.date,'mk-s':ex.shift||''});
};

// ══════════════════════════════════════════════════════════════════════════════
// ── RELATÓRIOS (PDF via impressão do navegador) ────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Relatório de uma tela que o plano não tem abre a janela de planos, igual ao menu.
const TELA_DO_RELATORIO={bank:'finance',boarding:'boarding',stock:'stock',lots:'lots',slaughters:'selltime',assets:'patrimony',finance:'finance',milk:'milk',dre:'dre',lcdpr:'lcdpr',costs:'costs',workers:'workers'};
const relatorioLiberado = t => !TELA_DO_RELATORIO[t] || planAllows(TELA_DO_RELATORIO[t]);
function renderReports() {
  $('topbar-actions').innerHTML=`<button class="btn btn-secondary" onclick="showFieldSheets()">${ic('print',16)} Fichas para o curral</button>`;
  $('content').innerHTML=`
    <div class="text-muted text-sm mb-20">Gere relatórios completos para imprimir ou salvar em PDF (na janela de impressão, escolha "Salvar como PDF").</div>
    <div class="grid-2 gap-16">
      ${[
        [''+ic('calendar',16)+'','Resumo do Mês','Nascimentos, mortes, vendas, gasto e sobra, em uma folha','month'],
        [''+ic('bank',16)+'','Pasta para o Banco','Rebanho, máquinas, resultado e dívidas, para pedir crédito','bank'],
        [''+ic('cow',16)+'','Rebanho Completo','Lista de bovinos com filtros por sexo, categoria, peso e situação','herd'],
        [''+ic('paw',16)+'','Todos os Animais','Bovinos + equinos, suínos, aves e todas as espécies','allanimals'],
        [''+ic('skull',16)+'','Óbitos','Registro de mortes com causas e datas','deaths'],
        [''+ic('toolbox',16)+'','Inventário de Patrimônio','Ferramentas, veículos e utensílios (ideal para seguro)','assets'],
        [''+ic('money',16)+'','Financeiro','Compras, vendas e saldo','finance'],
        [''+ic('baby',16)+'','Reprodução','Gestações e partos registrados','repro'],
        [''+ic('rain',16)+'','Chuvas','Histórico de pluviometria por mês','rain'],
        [''+ic('milk',16)+'','Produção de Leite','Ranking de vacas e produção diária','milk'],
        [''+ic('clipboard',16)+'','Declaração de Rebanho','Tabela por faixa etária p/ a Defesa Agropecuária','gedave'],
        [''+ic('chartBar',16)+'','DRE','Demonstração do Resultado do Exercício','dre'],
        [''+ic('book',16)+'','Livro Caixa','Entradas e saídas do ano para o contador','lcdpr'],
        [''+ic('cash',16)+'','Custo por Arroba','Custo de produção e margem por animal','costs'],
        [''+ic('warning',16)+'','Vacas Vazias','Matrizes sem prenhez — ação reprodutiva','empty'],
        [''+ic('worker',16)+'','Funcionários e Diárias','Pagamentos e serviços realizados','workers'],
        [''+ic('note',16)+'','Anotações Pendentes','Pendências da fazenda a resolver','notes'],
        [''+ic('drop',16)+'','Tratamentos e Carência','Remédios usados, em quem e até quando não pode vender','treatments'],
        [''+ic('warning',16)+'','Temperamento e Ocorrências','Quem dá trabalho, o que fez e quanto custou','incidents'],
        [''+ic('tag',16)+'','Brinco Oficial','Número oficial de cada animal e quem ainda falta','officialtag'],
        [''+ic('box',16)+'','Estoque','O que tem, quanto vale, até quando dá e a validade','stock'],
        [''+ic('folder',16)+'','Lotes','Cabeças, peso, ganho por dia e custo do trato','lots'],
        [''+ic('truck',16)+'','Abates','Rendimento de carcaça por frigorífico','slaughters'],
        [''+ic('handshake',16)+'','Aluguel de Pasto','Gado de terceiros, dias e contas fechadas','boarding'],
      ].map(([emoji,title,desc,type])=>`
        <div class="card card-hover" style="${relatorioLiberado(type)?'':'opacity:.6'}" onclick="${type==='herd'?'showHerdReportFilter()':'generateReport(\'' + type + '\')'}">
          <div class="flex items-center gap-14">
            <div style="font-size:36px">${emoji}</div>
            <div style="flex:1">
              <div style="font-weight:700;font-size:15px">${title}</div>
              <div class="text-muted text-sm mt-2">${desc}</div>
            </div>
            <div style="font-size:20px;color:${relatorioLiberado(type)?'var(--accent)':'var(--muted)'}">${ic(relatorioLiberado(type)?'print':'lock',16)}</div>
          </div>
        </div>`).join('')}
    </div>`;
}

window.generateReport=function(type, opts){
  if(!relatorioLiberado(type)) return abrirPlanos('C');
  if(type==='month'){ showMonthSummary(); return; }   // 6.9
  if(type==='bank'){ showBankFolder(); return; }
  if(type==='gedave'){ printGedave(); return; }
  if(type==='dre'){ printDRE(); return; }
  if(type==='lcdpr'){ printLivroCaixa(); return; }
  const now=new Date().toLocaleString('pt-BR');
  let title='',rows='';
  const th=(...cols)=>`<tr>${cols.map(c=>`<th style="text-align:left;padding:8px;border-bottom:2px solid #333;font-size:12px">${c}</th>`).join('')}</tr>`;
  const td=(...cols)=>`<tr>${cols.map(c=>`<td style="padding:7px 8px;border-bottom:1px solid #ddd;font-size:12px">${c}</td>`).join('')}</tr>`;

  if(type==='herd'){
    title='Relatório de Rebanho Bovino';
    // opts pode ter: sex, category, saleFlag, minWeight, maxWeight, status
    opts = opts || {};
    let list=ordenarPorNumero(STATE.animals.filter(a=>(opts.status||'Ativo')==='Todos'||a.status===(opts.status||'Ativo')));
    if(opts.sex && opts.sex!=='Todos') list=list.filter(a=>a.sex===opts.sex);
    if(opts.category && opts.category!=='Todas') list=list.filter(a=>classifyAnimal(a)===opts.category);
    if(opts.saleFlag && opts.saleFlag!=='Todos') list=list.filter(a=>animalStatus(a).sale===opts.saleFlag);
    if(opts.minWeight) list=list.filter(a=>(a.weight||0)>=(parseFloat(opts.minWeight)||0));
    if(opts.maxWeight) list=list.filter(a=>(a.weight||0)<=(parseFloat(opts.maxWeight)||99999));
    rows=`<table style="width:100%;border-collapse:collapse">${th(rotuloNum(),'Nome','Categoria','Sexo','Raça','Idade','Peso','Situação','Pasto')}
      ${list.map(a=>{const age=calcAgeMonths(a.birthDate);const st=animalStatus(a);return td(escHtml(numAnimal(a)),escHtml(a.name||'—'),classifyAnimal(a),a.sex==='F'?'Fêmea':'Macho',escHtml(a.breed),age!==null?age+'m':'—',a.weight?nf(a.weight)+' kg':'—',escHtml(st.saleLabel||'—'),escHtml(a.lot||'—'));}).join('')}</table>
      <p style="margin-top:16px;font-weight:600">Total: ${qtos(list.length,'animal','animais')}</p>`;
  } else if(type==='allanimals'){
    title='Relatório de Todos os Animais';
    const bov=STATE.animals.filter(a=>a.status==='Ativo');
    const oth=(STATE.otherAnimals||[]).filter(o=>o.status==='Ativo');
    rows=`<h3>${ic('cow',16)} Bovinos (${bov.length})</h3><table style="width:100%;border-collapse:collapse">${th(rotuloNum(),'Nome','Categoria','Raça','Peso')}
      ${ordenarPorNumero(bov).map(a=>td(escHtml(numAnimal(a)),escHtml(a.name||'—'),classifyAnimal(a),escHtml(a.breed),a.weight?nf(a.weight)+' kg':'—')).join('')}</table>
      <h3 style="margin-top:20px">${ic('paw',16)} Outros Animais (${oth.length})</h3><table style="width:100%;border-collapse:collapse">${th('Nome','Espécie','Tipo','Raça','Peso')}
      ${oth.map(o=>td(escHtml(o.name||'—'),escHtml(o.species),escHtml(o.subtype),escHtml(o.breed),o.weight?nf(o.weight)+' kg':'—')).join('')}</table>`;
  } else if(type==='deaths'){
    title='Relatório de Óbitos';
    rows=`<table style="width:100%;border-collapse:collapse">${th('Animal','Brinco','Espécie','Data','Causa','Peso')}
      ${STATE.deaths.map(d=>td(escHtml(d.animalName),escHtml(brincoDoObito(d)),escHtml(d.species||'Bovino'),fmtDate(d.date),escHtml(d.cause||'—'),d.weight?nf(d.weight)+' kg':'—')).join('')}</table>
      <p style="margin-top:16px;font-weight:600">Total: ${qtos(STATE.deaths.length,'óbito','óbitos')} · ${nf(STATE.deaths.reduce((s,d)=>s+(d.weight||0),0))} kg perdidos</p>`;
  } else if(type==='assets'){
    title='Inventário de Patrimônio';
    const totalVal=(STATE.assets||[]).reduce((s,a)=>s+((a.purchaseValue||0)*(a.quantity||1)),0);
    rows=`<table style="width:100%;border-collapse:collapse">${th('Nº','Item','Categoria','Qtd','Estado','Nº Série','Valor Un.','Valor Total')}
      ${(STATE.assets||[]).map(a=>td(escHtml(a.assetNumber||'—'),escHtml(a.name),escHtml(a.category),escHtml(a.quantity||1),escHtml(a.condition||'—'),escHtml(a.serialNumber||'—'),a.purchaseValue?fmt(a.purchaseValue):'—',a.purchaseValue?fmt((a.purchaseValue||0)*(escHtml(a.quantity||1))):'—')).join('')}</table>
      <p style="margin-top:16px;font-weight:600">Valor total estimado do patrimônio: ${fmt(totalVal)}</p>`;
  } else if(type==='finance'){
    title='Relatório Financeiro';
    const all=(STATE.financial||[]).map(normalizeFinRecord);
    const sec=s=>{const r=all.filter(f=>f.sector===s);
      const rec=r.filter(f=>f.kind==='Receita').reduce((x,f)=>x+(f.value||0),0);
      const des=r.filter(f=>f.kind==='Despesa').reduce((x,f)=>x+(f.value||0),0);
      return {rec,des,saldo:rec-des};};
    const g=sec('Gado'),fz=sec('Fazenda');
    const totRec=g.rec+fz.rec, totDes=g.des+fz.des;
    rows=`
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
        ${th('Setor','Receitas','Despesas','Resultado')}
        ${td(''+ic('cow',16)+' Gado',fmt(g.rec),fmt(g.des),`<b>${fmt(g.saldo)}</b>`)}
        ${td(''+ic('farm',16)+' Fazenda',fmt(fz.rec),fmt(fz.des),`<b>${fmt(fz.saldo)}</b>`)}
        ${td('<b>TOTAL</b>',`<b>${fmt(totRec)}</b>`,`<b>${fmt(totDes)}</b>`,`<b>${fmt(totRec-totDes)}</b>`)}
      </table>
      <h3>Lançamentos detalhados</h3>
      <table style="width:100%;border-collapse:collapse">${th('Data','Setor','Tipo','Categoria','Descrição','Valor')}
      ${all.sort((a,b)=>dataLocal(b.date)-dataLocal(a.date)).map(f=>td(fmtDate(f.date),escHtml(f.sector),escHtml(f.kind),escHtml(f.category||'—'),escHtml(f.description),(f.kind==='Receita'?'+ ':'− ')+fmt(f.value))).join('')}</table>`;
  } else if(type==='repro'){
    title='Relatório de Reprodução';
    rows=`<table style="width:100%;border-collapse:collapse">${th(rotuloNum(),'Animal','Tipo','Data','Resultado','Pai')}
      ${STATE.reproEvents.slice().sort((a,b)=>dataLocal(b.date)-dataLocal(a.date)).map(r=>td(escHtml(numDaReferencia(r.animalId)),escHtml(r.animalName),escHtml(r.type),fmtDate(r.date),escHtml(r.result||'—'),escHtml(paiDoEvento(r)||'—'))).join('')}</table>`;
  } else if(type==='rain'){
    title='Relatório de Pluviometria';
    rows=`<table style="width:100%;border-collapse:collapse">${th('Data','Chuva (mm)','Observação')}
      ${(STATE.rainfall||[]).slice().sort((a,b)=>dataLocal(b.date)-dataLocal(a.date)).map(r=>td(fmtDate(r.date),nf(r.mm)+' mm',escHtml(r.notes||'—'))).join('')}</table>
      <p style="margin-top:16px;font-weight:600">Total acumulado: ${nf((STATE.rainfall||[]).reduce((s,r)=>s+(r.mm||0),0))} mm</p>`;
  } else if(type==='milk'){
    title='Relatório de Produção de Leite';
    const byCow={};
    (STATE.milkRecords||[]).forEach(r=>{if(!byCow[r.animalId])byCow[r.animalId]={name:r.animalName,total:0,count:0};byCow[r.animalId].total+=r.liters||0;byCow[r.animalId].count++;});
    rows=`<table style="width:100%;border-collapse:collapse">${th('Vaca','Total (L)','Ordenhas','Média por ordenha')}
      ${Object.values(byCow).sort((a,b)=>b.total-a.total).map(c=>td(escHtml(c.name),c.total.pt(1),escHtml(c.count),(c.total/c.count).pt(1)+' L')).join('')}</table>`;
  } else if(type==='costs'){
    title='Relatório de Custo por Arroba';
    const c=custoDoRebanho(), custo=c.total, ativos=ordenarPorNumero(c.ativos), pesoT=c.peso, arrT=c.arrobas, cAn=c.porCabeca, cAr=c.porArroba, preco=ultimaCotacao();
    rows=`<table style="width:100%;border-collapse:collapse;margin-bottom:16px">
      ${th('Indicador','Valor')}
      ${td('Custo total (gado e fazenda, últimos 12 meses)',fmt(custo))}
      ${td('Animais ativos',ativos.length)}
      ${td('Peso total do rebanho',pesoT.pt(0)+' kg')}
      ${td('Arrobas totais (carcaça '+pctCarcaca()+')',arrT.pt(1)+' @')}
      ${td('<b>Custo por cabeça</b>',`<b>${custo?fmt(cAn):'—'}</b>`)}
      ${td('<b>Custo por arroba</b>',`<b>${custo?fmt(cAr):'—'}</b>`)}
      ${preco?td('Preço de mercado @',fmt(preco.price)):''}
      ${preco&&custo?td('<b>Margem por arroba</b>',`<b>${fmt(preco.price-cAr)}</b>`):''}
      </table>
      <h3>Custo por animal</h3>
      <table style="width:100%;border-collapse:collapse">${th(rotuloNum(),'Nome','Peso','Arrobas','Custo/@')}
      ${ativos.map(a=>{const ar=arrobasDe(a.weight);return td(escHtml(numAnimal(a)),escHtml(a.name||'—'),nf(a.weight||0)+' kg',ar.pt(2)+' @',ar>0?fmt(cAn/ar):'—');}).join('')}</table>`;
  } else if(type==='empty'){
    title='Relatório de Vacas Vazias';
    const v=getEmptyCows();
    rows=`<table style="width:100%;border-collapse:collapse">${th(rotuloNum(),'Nome','Categoria','Último parto','Dias vazia','Situação')}
      ${v.map(c=>td(escHtml(numAnimal(c)),escHtml(c.name||'—'),classifyAnimal(c),c.ultimoParto?fmtDate(c.ultimoParto):'Sem registro',escHtml(c.diasVazia||'—'),
        c.diasVazia>=180?'CRÍTICA':c.diasVazia>=90?'Atenção':'Sem registro')).join('')}</table>
      <p style="margin-top:16px;font-weight:600">Total: ${qtos(v.length,'matriz','matrizes')} sem prenhez confirmada</p>`;
  } else if(type==='workers'){
    title='Relatório de Funcionários e Diárias';
    const logs=STATE.workLogs||[];
    const tot=logs.reduce((s,l)=>s+(l.value||0),0);
    const pend=logs.filter(l=>!l.paid).reduce((s,l)=>s+(l.value||0),0);
    rows=`<h3>Funcionários</h3><table style="width:100%;border-collapse:collapse">${th('Nome','Função','Diária','Telefone')}
      ${(STATE.workers||[]).map(w=>td(escHtml(w.name),escHtml(w.role||'—'),w.dailyRate?fmt(w.dailyRate):'—',escHtml(w.phone||'—'))).join('')}</table>
      <h3 style="margin-top:16px">Diárias registradas</h3>
      <table style="width:100%;border-collapse:collapse">${th('Data','Funcionário','Serviço','Valor','Pago')}
      ${logs.sort((a,b)=>dataLocal(b.date)-dataLocal(a.date)).map(l=>td(fmtDate(l.date),escHtml(l.workerName),escHtml(l.task||'—'),fmt(l.value),l.paid?'Sim':'NÃO')).join('')}</table>
      <p style="margin-top:16px;font-weight:600">Total pago + a pagar: ${fmt(tot)} · Pendente: ${fmt(pend)}</p>`;
  } else if(type==='notes'){
    title='Relatório de Anotações';
    const n=(STATE.notes||[]).slice().sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));
    rows=`<table style="width:100%;border-collapse:collapse">${th('Data','Categoria','Prioridade','Título','Situação')}
      ${n.map(x=>td(fmtDate(x.date),escHtml(x.category||'Geral'),escHtml(prioNota(x)||'—'),escHtml(tituloNota(x)),x.done?'Resolvida':'PENDENTE')).join('')}</table>`;
  } else { const r=Lida.relatorio(type,th,td); title=r.title; rows=r.rows; }

  rows=rows.replace(/(<table[^>]*>\s*<tr>(?:<th[^>]*>[\s\S]*?<\/th>)+<\/tr>)\s*(<\/table>)/g,'$1<tr><td colspan="10" style="padding:14px 8px;font-size:12px;color:#777">Nenhum registro.</td></tr>$2');
  const html=`<html><head><title>${title}</title><style>body{font-family:Arial,sans-serif;padding:30px;color:#000}h1{font-size:22px;margin-bottom:4px}h3{margin:12px 0 6px}.header{border-bottom:3px solid #4a9e6e;padding-bottom:10px;margin-bottom:20px}.sub{color:#666;font-size:13px}</style></head>
    <body><div class="header"><h1>${ic('cow',16)} ${title}</h1><div class="sub">${escHtml(STATE.farmProfile?.farmName||LICENSE_INFO.farmName||'GadoControl')} · Gerado em ${now}</div></div>${rows}
    <p style="margin-top:30px;color:#999;font-size:11px;text-align:center">Relatório gerado pelo GadoControl</p></body></html>`;
  abrirFolha(html);
};

// ══════════════════════════════════════════════════════════════════════════════
// ── 1. CUSTO POR ANIMAL E POR ARROBA ───────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderCosts() {
  $('topbar-actions').innerHTML='';
  const c=custoDoRebanho(), ativos=c.ativos, nAtivos=ativos.length||1, pesoTotal=c.peso, arrobasTotal=c.arrobas;
  const gadoDesp=c.gado, gadoRec=c.receita, fazDesp=c.fazenda, custoTotal=c.total, custoPorCabeca=c.porCabeca, custoPorArroba=c.porArroba;
  const custoSoGado=gadoDesp/nAtivos;

  // GMD médio do rebanho
  const pes=pesagensPorAnimal(), gmds=ativos.map(a=>gmdDe(pes.get(a.id))).filter(v=>v!==null);
  const gmdMedio=gmds.length?gmds.reduce((s,v)=>s+v,0)/gmds.length:0;

  // Custo por animal individual (rateio igual)
  const perAnimal=ativos.map(a=>{
    const arrobas=arrobasDe(a.weight);
    return {...a,arrobas,custoRateio:custoPorCabeca,
            custoArroba:arrobas>0?custoPorCabeca/arrobas:0};
  }).sort((a,b)=>b.custoArroba-a.custoArroba);

  const ultimoPreco=ultimaCotacao();

  $('content').innerHTML=`
    <div class="alert-bar mb-20" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('bulb',16)}</span>
      <div class="text-xs" style="color:var(--info)">
        Conta com as despesas do gado e da fazenda dos <b>últimos 12 meses</b> e com o peso do rebanho de hoje. A arroba é de <b>carcaça</b>: 15 kg, com ${pctCarcaca()} de rendimento sobre o peso vivo, a mesma do preço de mercado.
        Quanto mais completo o financeiro, mais preciso o custo.
      </div>
    </div>

    <div class="grid-4 mb-20">
      <div class="card stat-card" style="border-color:#e0525233">
        <div class="stat-number text-danger" style="font-size:24px">${custoTotal?fmt(custoPorCabeca):'—'}</div>
        <div class="stat-label">Custo por cabeça (total)</div>
      </div>
      <div class="card stat-card" style="border-color:#f0c06033">
        <div class="stat-number text-gold" style="font-size:24px">${custoTotal?fmt(custoPorArroba):'—'}</div>
        <div class="stat-label">Custo por arroba @</div>
      </div>
      <div class="card stat-card" style="border-color:#4a9e6e33">
        <div class="stat-number text-accent" style="font-size:24px">${arrobasTotal.pt(1)} @</div>
        <div class="stat-label">Arrobas no rebanho</div>
      </div>
      <div class="card stat-card" style="border-color:#6ab0de33">
        <div class="stat-number text-info" style="font-size:24px">${gmds.length?gmdMedio.pt(3):'—'}</div>
        <div class="stat-label">GMD médio (kg/dia)</div>
      </div>
    </div>

    ${!custoTotal?`<div class="alert-bar mb-20" style="background:var(--warn-dim);border:1px solid #e6a81744">
      <span class="alert-icon">${ic('chartBar',16)}</span><div class="text-xs" style="color:var(--warn)">Nenhuma despesa lançada nos últimos 12 meses. Lance em <b>Financeiro</b> para ver o seu custo.</div></div>`
    :ultimoPreco?`
    <div class="card mb-20" style="border-color:${ultimoPreco.price>custoPorArroba?'#4a9e6e44':'#e0525244'}">
      <div class="section-title mb-12">${ic('trendUp',17)} Comparação com o mercado</div>
      <div class="grid-3 gap-16">
        <div><div class="label">Seu custo/@</div><div style="font-size:20px;font-weight:700;color:var(--danger)">${fmt(custoPorArroba)}</div></div>
        <div><div class="label">Preço de mercado/@</div><div style="font-size:20px;font-weight:700;color:var(--info)">${fmt(ultimoPreco.price)}</div><div class="text-xs text-muted">${fmtDate(ultimoPreco.date)}</div></div>
        <div><div class="label">Margem por arroba</div><div style="font-size:20px;font-weight:700;color:${ultimoPreco.price>custoPorArroba?'var(--accent)':'var(--danger)'}">${fmt(ultimoPreco.price-custoPorArroba)}</div>
        <div class="text-xs" style="color:${ultimoPreco.price>custoPorArroba?'var(--accent)':'var(--danger)'}">${ultimoPreco.price>custoPorArroba?''+ic('check',16)+' Lucro por arroba':''+ic('warning',16)+' Prejuízo por arroba'}</div></div>
      </div>
    </div>`:`<div class="alert-bar mb-20" style="background:var(--warn-dim);border:1px solid #e6a81744">
      <span class="alert-icon">${ic('chartBar',16)}</span><div class="text-xs" style="color:var(--warn)">Registre o preço da arroba em <b>Preço da @</b> para comparar com o seu custo.</div></div>`}

    <div class="grid-2 gap-20 mb-20">
      <div class="card">
        <div class="section-title mb-14">${ic('chartBar',16)} Composição do custo</div>
        ${[['Despesas do gado',gadoDesp,'#4a9e6e'],['Despesas da fazenda (rateio)',fazDesp,'#6ab0de']].map(([l,v,c])=>`
          <div class="mb-10">
            <div class="flex justify-between mb-4"><span style="font-size:13px">${l}</span><span style="font-weight:700;font-size:13px;color:${c}">${fmt(v)}</span></div>
            <div class="progress-bar"><div class="progress-fill" style="width:${custoTotal?(v/custoTotal)*100:0}%;background:${c}"></div></div>
          </div>`).join('')}
        <div class="divider"></div>
        <div class="flex justify-between"><span style="font-weight:600">Custo total</span><span style="font-weight:700;color:var(--danger)">${fmt(custoTotal)}</span></div>
        <div class="flex justify-between mt-6"><span class="text-muted text-sm">Receitas do gado</span><span style="font-weight:600;color:var(--accent)">${fmt(gadoRec)}</span></div>
        <div class="flex justify-between mt-6"><span style="font-weight:600">Resultado</span><span style="font-weight:700;color:${gadoRec-custoTotal>=0?'var(--accent)':'var(--danger)'}">${fmt(gadoRec-custoTotal)}</span></div>
      </div>
      <div class="card">
        <div class="section-title mb-14">${ic('target',16)} Indicadores</div>
        ${[
          ['Custo só do gado por cabeça',fmt(custoSoGado)],
          ['Peso médio do rebanho',`${(pesoTotal/nAtivos).pt(0)} kg`],
          ['Arrobas por cabeça',`${(arrobasTotal/nAtivos).pt(2)} @`],
          ['Animais ativos',nAtivos],
          ['Ganho mensal estimado',gmds.length?`${(gmdMedio*30).pt(1)} kg/mês`:'—'],
          ['Arrobas ganhas/mês (rebanho)',gmds.length?`${arrobasDe(gmdMedio*30*nAtivos).pt(1)} @`:'—'],
        ].map(([k,v])=>`<div class="flex justify-between mb-10"><span class="text-muted text-sm">${k}</span><span style="font-weight:600;font-size:14px">${v}</span></div>`).join('')}
      </div>
    </div>

    <div class="card" style="padding:0;overflow:hidden">
      <div style="padding:16px 20px;border-bottom:1px solid var(--border)"><div class="section-title" style="font-size:15px">${ic('cow',16)} Custo por animal</div></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Animal</th><th>Categoria</th><th>Peso</th><th>Arrobas</th><th>Custo rateado</th><th>Custo/@</th></tr></thead>
        <tbody>${perAnimal.slice(0,40).map(a=>`<tr>
          <td><div class="flex items-center gap-10">${brinco(numAnimal(a),a.sex)}<div style="font-weight:600;font-size:14px">${escHtml(a.name||'Sem nome')}</div></div></td>
          <td>${catBadge(a)}</td>
          <td style="font-size:13px">${a.weight?nf(a.weight)+' kg':'sem peso'}</td>
          <td style="font-size:13px;font-weight:600">${a.arrobas.pt(2)} @</td>
          <td style="font-size:13px">${fmt(a.custoRateio)}</td>
          <td style="font-weight:700;color:${a.custoArroba>(ultimoPreco?.price||9999)?'var(--danger)':'var(--accent)'}">${a.custoArroba>0?fmt(a.custoArroba):'—'}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </div>`;
}

// ══════════════════════════════════════════════════════════════════════════════
// ── 2. FICHA INDIVIDUAL IMPRIMÍVEL ─────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
window.printAnimalSheet=function(id){
  const a=STATE.animals.find(x=>x.id===id);
  if(!a) return;
  const age=calcAgeMonths(a.birthDate);
  const mother=STATE.animals.find(x=>x.id===a.motherId);
  const father=STATE.animals.find(x=>x.id===a.fatherId);
  const children=STATE.animals.filter(x=>x.motherId===a.id||x.fatherId===a.id);
  const weights=STATE.weightRecords.filter(w=>w.animalId===a.id).sort((x,y)=>dataLocal(y.date)-dataLocal(x.date));
  const repro=STATE.reproEvents.filter(r=>r.animalId===a.id).sort((x,y)=>dataLocal(y.date)-dataLocal(x.date));
  let gmd=null;
  if(weights.length>=2){const f=weights[weights.length-1],l=weights[0];const d=Math.round((dataLocal(l.date)-dataLocal(f.date))/86400000);if(d>0)gmd=((l.weight-f.weight)/d);}

  const html=`<html><head><meta charset="UTF-8"><title>Ficha — ${escHtml(a.name||numAnimal(a))}</title><style>
    @page{size:A4;margin:15mm}
    body{font-family:Arial,sans-serif;color:#000;font-size:12px}
    .hdr{border-bottom:3px solid #4a9e6e;padding-bottom:10px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center}
    .hdr h1{font-size:22px;margin:0}.hdr .sub{color:#666;font-size:12px}
    .top{display:flex;gap:18px;margin-bottom:18px}
    .photo{width:150px;height:150px;border:2px solid #333;border-radius:8px;object-fit:cover;background:#f0f0f0;display:flex;align-items:center;justify-content:center;font-size:60px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;flex:1}
    .fld{border-bottom:1px solid #ddd;padding:4px 0}
    .fld .lb{font-size:9px;color:#888;text-transform:uppercase;letter-spacing:.5px}
    .fld .vl{font-size:13px;font-weight:600}
    h3{font-size:14px;margin:16px 0 8px;padding-bottom:4px;border-bottom:2px solid #4a9e6e}
    table{width:100%;border-collapse:collapse;font-size:11px}
    th{text-align:left;padding:5px;background:#f5f5f5;border-bottom:1px solid #999}
    td{padding:5px;border-bottom:1px solid #eee}
    .ft{margin-top:24px;padding-top:10px;border-top:1px solid #ccc;color:#999;font-size:10px;display:flex;justify-content:space-between}
    .sig{margin-top:30px;display:flex;gap:40px}
    .sigbox{flex:1;border-top:1px solid #333;padding-top:4px;font-size:10px;text-align:center}
  </style></head><body>
    <div class="hdr">
      <div><h1>Ficha do Animal</h1><div class="sub">${escHtml(STATE.farmProfile?.farmName||LICENSE_INFO.farmName||'GadoControl')}</div></div>
      <div style="text-align:right"><div style="font-size:28px;font-weight:800">#${escHtml(numAnimal(a))}</div><div class="sub">${escHtml(a.name||'')}</div></div>
    </div>
    <div class="top">
      ${a.photo?`<img src="${fotoSegura(a.photo)}" class="photo">`:`<div class="photo" style="background:#f5f5f5;font-size:11px;color:#666;text-align:center;padding-top:40px">${a.sex==='F'?'FÊMEA':'MACHO'}<br>${classifyAnimal(a)}</div>`}
      <div class="grid">
        ${[['Nome',escHtml(a.name||'—')],[rotuloNum(),escHtml(numAnimal(a))],['Categoria',classifyAnimal(a)],['Sexo',a.sex==='F'?'Fêmea':'Macho'],
           ['Raça',escHtml(a.breed||'—')],['Nascimento',fmtDate(a.birthDate)],['Idade',age!==null?age+' meses':'—'],
           ['Peso atual',a.weight?nf(a.weight)+' kg':'—'],['Arrobas (carcaça)',a.weight?(arrobasDe(a.weight).pt(2)+' @'):'—'],
           ['GMD',gmd!==null?gmd.pt(3)+' kg/dia':'—'],['Pasto',escHtml(a.lot||'—')],['Status',a.status],...(Lida.nomeDoLote(a)?[['Lote',escHtml(Lida.nomeDoLote(a))]]:[]),...(Lida.temper(a)?[['Temperamento',Lida.temper(a)]]:[]),...(a.eid?[['Brinco oficial ou eletrônico',escHtml(Lida.brincoBonito(a.eid)||a.eid)]]:[])
          ].map(([k,v])=>`<div class="fld"><div class="lb">${k}</div><div class="vl">${v}</div></div>`).join('')}
      </div>
    </div>

    <h3>Genealogia</h3>
    <div class="grid" style="display:grid;grid-template-columns:1fr 1fr;gap:8px 18px">
      <div class="fld"><div class="lb">Mãe</div><div class="vl">${mother?`${escHtml(mother.name||'')} (#${escHtml(numAnimal(mother))}) — ${escHtml(mother.breed)}`:(a.motherId?`#${numDaReferencia(a.motherId)}`:'—')}</div></div>
      <div class="fld"><div class="lb">Pai</div><div class="vl">${father?`${escHtml(father.name||'')} (#${escHtml(numAnimal(father))}) — ${escHtml(father.breed)}`:(a.fatherId?`#${numDaReferencia(a.fatherId)}`:'—')}</div></div>
    </div>
    ${children.length?`<div style="margin-top:8px"><b style="font-size:11px">Crias (${children.length}):</b> <span style="font-size:11px">${children.map(c=>`${escHtml(c.name||'')} #${escHtml(numAnimal(c))}`).join(' · ')}</span></div>`:''}

    ${weights.length?`<h3>Histórico de Pesagens</h3>
    <table><tr><th>Data</th><th>Peso</th><th>Arrobas</th></tr>
    ${weights.slice(0,12).map(w=>`<tr><td>${fmtDate(w.date)}</td><td>${nf(w.weight)} kg</td><td>${arrobasDe(w.weight).pt(2)} @</td></tr>`).join('')}</table>`:''}

    ${repro.length?`<h3>Histórico Reprodutivo</h3>
    <table><tr><th>Data</th><th>Evento</th><th>Resultado</th><th>Pai/Sêmen</th></tr>
    ${repro.map(r=>`<tr><td>${fmtDate(r.date)}</td><td>${escHtml(r.type)}</td><td>${escHtml(r.result||'—')}</td><td>${escHtml(paiDoEvento(r)||'—')}</td></tr>`).join('')}</table>
    <p style="font-size:11px;margin-top:6px">Total de partos: <strong>${repro.filter(r=>r.type==='Parto').length}</strong></p>`:''}

    ${(l=>l.length?`<h3>Vacinas deste animal</h3>
    <table><tr><th>Vacina</th><th>Aplicação</th><th>Próxima</th></tr>
    ${l.slice(0,12).map(v=>`<tr><td>${escHtml(v.vaccineName)}</td><td>${fmtDate(v.date)}</td><td>${v.nextDue?fmtDate(v.nextDue):'—'}</td></tr>`).join('')}</table>`:'')(STATE.applications.filter(v=>(v.animalIds||[]).includes(a.id)||(!(v.animalIds||[]).length&&(v.lot==='Rebanho completo'||v.lot===a.lot))).sort((x,y)=>String(y.date).localeCompare(String(x.date))))}

    ${(l=>l.length?`<h3>Tratamentos</h3><table><tr><th>Data</th><th>Remédio</th><th>Para quê</th><th>Dose</th><th>Carência da carne</th><th>Carência do leite</th></tr>${l.slice(0,12).map(t=>`<tr><td>${fmtDate(t.date)}</td><td>${escHtml(t.medicine)}</td><td>${escHtml(t.disease||'—')}</td><td>${escHtml(t.dose||'—')}</td><td>${t.meat?nDias(t.meat):'—'}</td><td>${t.milk?nDias(t.milk):'—'}</td></tr>`).join('')}</table>`:'')((STATE.treatments||[]).filter(t=>(t.animalIds||[]).includes(a.id)).sort((x,y)=>String(y.date).localeCompare(String(x.date))))}

    ${a.notes?`<h3>Observações</h3><div style="font-size:11px">${escHtml(a.notes)}</div>`:''}

    <div class="sig">
      <div class="sigbox">Assinatura do Proprietário</div>
      <div class="sigbox">Assinatura do Veterinário</div>
    </div>
    <div class="ft"><span>GadoControl — ${escHtml(STATE.farmProfile?.farmName||LICENSE_INFO.farmName||'')}</span><span>Emitido em ${new Date().toLocaleString('pt-BR')}</span></div>
  </body></html>`;
  abrirFolha(html,500);
};

// ══════════════════════════════════════════════════════════════════════════════
// ── 4. VACAS VAZIAS (alerta reprodutivo) ───────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function getEmptyCows(){
  const matrizes=STATE.animals.filter(a=>a.sex==='F'&&a.status==='Ativo'&&a.hadFirstBirth), sit=new Map(gestacoesPrevistas().map(g=>[g.femea.id,g]));   // prenhe aqui é a mesma prenhe de todas as telas
  return matrizes.map(a=>{
    const partos=STATE.reproEvents.filter(r=>r.animalId===a.id&&r.type==='Parto').sort((x,y)=>dataLocal(y.date)-dataLocal(x.date));
    const g=sit.get(a.id); if(g&&g.confirmada) return null;
    const coberta=g?g.concepcao:null;
    const ultimoParto=partos[0];
    if(!ultimoParto) return {...a,coberta,diasVazia:null,ultimoParto:null,semRegistro:true};
    const dias=-diasAte(ultimoParto.date);
    return dias>=90?{...a,coberta,diasVazia:dias,ultimoParto:ultimoParto.date}:null;
  }).filter(Boolean).sort((a,b)=>(b.diasVazia||0)-(a.diasVazia||0));
}

function renderEmptyCows(){
  $('topbar-actions').innerHTML=`<button class="btn btn-secondary" onclick="showPregCheck()">${ic('check',16)} Lançar o toque</button><button class="btn btn-primary" onclick="showReproForm()">${ic('plus',16)} Registrar Gestação</button>`;
  const vazias=getEmptyCows();
  const criticas=vazias.filter(v=>v.diasVazia&&v.diasVazia>=180);
  const atencao=vazias.filter(v=>v.diasVazia&&v.diasVazia>=90&&v.diasVazia<180);
  const semReg=vazias.filter(v=>v.semRegistro);
  // v6.0: só gestações em andamento (antes contava as que já pariram — a taxa
  // de prenhez podia passar de 100%)
  const prenhas=gestacoesPrevistas().filter(s=>s.confirmada).length;
  // novilha prenhe entra na conta, senão a taxa podia passar de 100%
  const aptas=new Set([...STATE.animals.filter(a=>a.status==='Ativo'&&a.sex==='F'&&(a.hadFirstBirth||(idadeOuNull(a)??0)>=24)).map(a=>a.id),...gestacoesPrevistas().filter(g=>g.confirmada).map(g=>g.femea.id)]).size;
  // Intervalo entre partos (IEP)
  const iepLista=vacasComIEP().sort((x,y)=>(y.iep.ultimo||0)-(x.iep.ultimo||0));
  const iepValidos=iepLista.filter(x=>x.iep.n>0);
  const iepLim=limiteIEPdias(), iepBom=Math.round(13*30.44);
  const iepMedio=iepValidos.length?Math.round(iepValidos.reduce((t,x)=>t+x.iep.media,0)/iepValidos.length):null;
  const iepAcima=iepValidos.filter(x=>x.iep.ultimo>iepLim).length, iepOk=iepValidos.filter(x=>x.iep.ultimo<=iepBom).length;
  const iepSusp=iepLista.filter(x=>x.iep.suspeitos>0).length;

  $('content').innerHTML=`
    <div class="alert-bar mb-20" style="background:var(--warn-dim);border:1px solid #e6a81744">
      <span class="alert-icon">${ic('bulb',16)}</span>
      <div class="text-xs" style="color:var(--warn)">
        Vaca que pariu há mais de <b>90 dias</b> e não está prenhe está <b>custando sem produzir</b>.
        O ideal é um bezerro por vaca por ano (intervalo de parto ~365 dias).
      </div>
    </div>

    <div class="grid-4 mb-20">
      <div class="card stat-card" style="border-color:#e0525233"><div class="stat-number text-danger">${criticas.length}</div><div class="stat-label">Críticas (+180 dias)</div></div>
      <div class="card stat-card" style="border-color:#e6a81733"><div class="stat-number text-warn">${atencao.length}</div><div class="stat-label">Atenção (90-180 dias)</div></div>
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-accent">${prenhas}</div><div class="stat-label">Prenhas confirmadas</div></div>
      <div class="card stat-card" style="border-color:#6ab0de33"><div class="stat-number text-info">${aptas?Math.round((prenhas/aptas)*100):0}%</div><div class="stat-label">Taxa de prenhez</div></div>
    </div>

    ${vazias.length===0?`<div class="empty-state"><div class="empty-icon">${ic('check',16)}</div><div class="empty-title">Nenhuma vaca vazia!</div><div class="text-muted text-sm">Todas as matrizes estão prenhes ou pariram recentemente.</div></div>`:''}

    ${vazias.length?`<div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap"><table>
        <thead><tr><th>Vaca</th><th>Categoria</th><th>Último parto</th><th>Dias vazia</th><th>Situação</th><th>Ação</th></tr></thead>
        <tbody>${vazias.map(v=>{
          const crit=v.diasVazia>=180, warn=v.diasVazia>=90;
          return `<tr>
            <td><div class="flex items-center gap-10">${brinco(numAnimal(v),'F')}<div style="font-weight:600;font-size:14px">${escHtml(v.name||'Sem nome')}</div></div></td>
            <td>${catBadge(v)}</td>
            <td style="font-size:12px">${v.ultimoParto?fmtDate(v.ultimoParto):'<span style="color:var(--muted)">Sem registro</span>'}</td>
            <td style="font-weight:700;color:${crit?'var(--danger)':warn?'var(--warn)':'var(--muted)'}">${v.diasVazia?v.diasVazia+' dias':'—'}</td>
            <td><span class="chip" style="background:${crit?'var(--danger-dim)':warn?'var(--warn-dim)':'var(--card)'};color:${crit?'var(--danger)':warn?'var(--warn)':'var(--muted)'}">
              ${crit?''+ic('dotRed',16)+' Crítica':warn?''+ic('dotYellow',16)+' Atenção':''+ic('circleWhite',16)+' Sem registro de parto'}</span>
              ${v.coberta?`<div class="text-xs mt-4" style="color:var(--info)">Coberta em ${fmtDate(v.coberta)}: falta o diagnóstico</div>`:''}</td>
            <td><button class="btn-ghost btn-sm" onclick="reproRapido(${jsAttr(v.id)},${jsAttr(v.coberta?'Gestação':'Cobertura (Touro)')})">${v.coberta?'Confirmar prenhez':'Registrar cobertura'}</button></td>
          </tr>`;}).join('')}</tbody>
      </table></div>
    </div>`:''}

    <!-- v6.0: INTERVALO ENTRE PARTOS -->
    <div class="section-title mb-8" style="margin-top:26px">${ic('calendar',16)} Intervalo entre partos (IEP)</div>
    <div class="text-xs text-muted mb-12">Tempo entre um parto e o próximo da mesma vaca. Meta: <b>12 a 13 meses</b> (um bezerro por ano).
      Acima de <b>${fmtMeses(iepLim).replace(',0','')}</b> a vaca está demorando para emprenhar de novo — o limite muda em Bovinos → Config. Rebanho.</div>
    ${iepValidos.length===0?`<div class="card text-muted text-sm">Ainda não há vacas com dois partos registrados. Lance as crias no cadastro da fêmea
      (ou registre os partos em Reprodução) para ver o intervalo de cada vaca.</div>`:`
    <div class="grid-4 mb-14">
      <div class="card stat-card"><div class="stat-number" style="color:${iepMedio>iepLim?'var(--danger)':iepMedio>iepBom?'var(--warn)':'var(--accent)'}">${fmtMeses(iepMedio).replace(' meses','')}</div><div class="stat-label">IEP médio do rebanho (meses)</div></div>
      <div class="card stat-card" style="border-color:#e0525233"><div class="stat-number text-danger">${iepAcima}</div><div class="stat-label">Acima do limite</div></div>
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-accent">${iepOk}</div><div class="stat-label">Dentro da meta (até 13 meses)</div></div>
      <div class="card stat-card"><div class="stat-number text-info">${iepValidos.length}</div><div class="stat-label">Vacas com 2+ partos</div></div>
    </div>`}
    ${iepSusp?`<div class="alert-bar mb-12" style="background:var(--warn-dim);border:1px solid #e6a81744"><span class="alert-icon">${ic('warning',16)}</span>
      <div class="text-xs" style="color:var(--warn)">${qtos(iepSusp,'vaca tem','vacas têm')} partos com menos de 9 meses de diferença. Isso não é possível: confira as datas.
      Esses intervalos ficam fora da média.</div></div>`:''}
    ${iepLista.length?`<div class="card" style="padding:0;overflow:hidden"><div class="table-wrap"><table>
      <thead><tr><th>Vaca</th><th>Partos</th><th>IEP médio</th><th>Último IEP</th><th>Último parto</th><th>Situação</th></tr></thead>
      <tbody>${iepLista.map(({a,iep})=>{
        const u=iep.ultimo, ruim=u!=null&&u>iepLim, med=u!=null&&u>iepBom;
        return `<tr onclick="showAnimalDetail(${jsAttr(a.id)})" style="cursor:pointer">
          <td><div class="flex items-center gap-10">${brinco(numAnimal(a),a.sex)}<div style="font-weight:600;font-size:14px">${escHtml(a.name||'Sem nome')}</div></div></td>
          <td>${iep.partos}</td>
          <td>${fmtMeses(iep.media)}</td>
          <td style="font-weight:700;color:${ruim?'var(--danger)':med?'var(--warn)':'var(--accent)'}">${fmtMeses(u)}</td>
          <td style="font-size:12px">${fmtDate(iep.ultimoParto)}</td>
          <td>${u==null?`<span class="chip" style="background:var(--warn-dim);color:var(--warn)">confira as datas</span>`
            :`<span class="chip" style="background:${ruim?'var(--danger-dim)':med?'var(--warn-dim)':'var(--accent-dim)'};color:${ruim?'var(--danger)':med?'var(--warn)':'var(--accent)'}">${ruim?'acima do limite':med?'atenção':'bom'}</span>${iep.suspeitos?' '+ic('warning',13):''}`}</td>
        </tr>`;}).join('')}</tbody></table></div></div>`:''}`;
}

// ══════════════════════════════════════════════════════════════════════════════
// ── 5. MODO CAMPO (tela simplificada) ──────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════


// ══════════════════════════════════════════════════════════════════════════════
// ── MODO CAMPO: FLUXO PERGUNTA-A-PERGUNTA ──────────────────────────────────────
// Em vez de um formulário cheio, o app faz uma pergunta por vez, com botões
// grandes. Mais fácil de usar no curral com a mão suja.
// ══════════════════════════════════════════════════════════════════════════════
let FLOW = null; // estado do fluxo atual

function flowStart(steps, title, passos){
  FLOW = { steps, idx:0, data:{}, title:title||'', lado:0, passos:passos||0 };
  flowRender();
}
function flowClose(){
  FLOW = null;
  const ov=document.getElementById('flow-overlay');
  if(ov){ ov.remove(); Mov.fantasma(ov,{ms:170}); }
}
function flowNext(){
  if(!FLOW) return;
  FLOW.idx++;
  if(FLOW.idx >= FLOW.steps.length){ flowClose(); return; }
  FLOW.lado=1; flowRender();
}
function flowBack(){
  if(!FLOW) return;
  if(FLOW.idx===0){ flowClose(); return; }
  FLOW.idx--;
  FLOW.lado=-1; flowRender();
}
// Expor no window para os onclick dos botões do fluxo
window.flowNext=flowNext;
window.flowBack=flowBack;
window.flowClose=flowClose;
function flowRender(){
  const step = FLOW.steps[FLOW.idx];
  let ov=document.getElementById('flow-overlay');
  if(!ov){
    ov=document.createElement('div');
    ov.id='flow-overlay';
    ov.style.cssText='position:fixed;inset:0;background:var(--bg);color:var(--text);z-index:8000;display:flex;flex-direction:column;overflow-y:auto';
    document.body.appendChild(ov);
  }
  const total=Math.max(FLOW.steps.length,FLOW.passos);
  const pct=Math.round(((FLOW.idx+1)/(total+1))*100);   // já anda na primeira pergunta e só completa ao gravar
  const content = step.render(FLOW.data);
  ov.innerHTML=`
    <div style="max-width:560px;width:100%;margin:0 auto;padding:20px;display:flex;flex-direction:column;min-height:100vh;box-sizing:border-box">
      <!-- Cabeçalho -->
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">
        <button title="Voltar" onclick="flowBack()" style="background:var(--card);border:1px solid var(--border);border-radius:10px;width:44px;height:44px;cursor:pointer;color:var(--text);display:flex;align-items:center;justify-content:center">${ic('arrowR',20)==='' ? '&larr;' : '<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M19 12H5M11 18l-6-6 6-6\"/></svg>'}</button>
        <div style="flex:1">
          <div class="text-xs text-muted">${escHtml(FLOW.title)}${total>1?` — passo ${FLOW.idx+1} de ${total}`:''}</div>
          <div class="progress-bar" style="margin-top:6px"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>
        ${botaoAjuda('Campo: '+FLOW.title,'',20,'background:var(--card);border:1px solid var(--border);border-radius:10px;width:44px;height:44px;cursor:pointer;color:var(--muted);display:flex;align-items:center;justify-content:center')}
        <button title="Fechar sem gravar" onclick="flowClose()" style="background:var(--card);border:1px solid var(--border);border-radius:10px;width:44px;height:44px;cursor:pointer;color:var(--muted);display:flex;align-items:center;justify-content:center">${ic('x',20)}</button>
      </div>
      <!-- Pergunta -->
      <div id="flow-pergunta" style="flex:1;display:flex;flex-direction:column;justify-content:center;padding:10px 0">
        <div style="text-align:center;margin-bottom:24px">
          ${step.icon?`<div style="margin-bottom:12px;display:flex;justify-content:center">${ic(step.icon,44,step.color||'#5cbf86')}</div>`:''}
          <div style="font-family:var(--font-head);font-size:28px;font-weight:700;line-height:1.2">${step.question}</div>
          ${step.hint?`<div class="text-muted text-sm mt-8">${step.hint}</div>`:''}
        </div>
        <div>${content}</div>
      </div>
    </div>`;
  if(FLOW.lado!==null){
    Mov.passo(document.getElementById('flow-pergunta'),FLOW.lado,pct);
    ov.style.pointerEvents='none'; clearTimeout(ov._solta); ov._solta=setTimeout(()=>{ ov.style.pointerEvents=''; },280);   // o segundo toque de um toque duplo não responde a pergunta seguinte
  }
  FLOW.lado=null;   // redesenhar a mesma pergunta não é avançar nem voltar
  if(step.afterRender) setTimeout(()=>{ if(FLOW) step.afterRender(FLOW.data); },50);
}

// Helpers para montar botões grandes de escolha
function flowBigButtons(options){
  // options: [{label, icon, color, onclick}]
  return `<div style="display:flex;flex-direction:column;gap:12px">
    ${options.map(o=>`
      <button onclick="${escAttr(o.onclick||'')}" style="display:flex;align-items:center;gap:14px;background:${(escHtml(o.color||'#5cbf86'))}18;border:2px solid ${(escHtml(o.color||'#5cbf86'))}44;border-radius:14px;padding:18px 20px;cursor:pointer;font-family:inherit;text-align:left;transition:.15s;color:var(--text)"
        onmouseover="this.style.background='${(escHtml(o.color||'#5cbf86'))}30'" onmouseout="this.style.background='${(escHtml(o.color||'#5cbf86'))}18'">
        ${o.icon?`<span style="flex-shrink:0">${ic(o.icon,28,o.color||'#5cbf86')}</span>`:''}
        <div style="flex:1">
          <div style="font-size:17px;font-weight:700;color:var(--text)">${escHtml(o.label)}</div>
          ${o.sub?`<div class="text-xs text-muted mt-2">${o.sub}</div>`:''}
        </div>
      </button>`).join('')}
  </div>`;
}

// Lista de animais como botões, com busca. qual: quem aparece (todos, só vacas de ordenha, ou quem pode parir).
const LISTA_CAMPO={
  todos:()=>ordenarPorNumero(STATE.animals.filter(a=>a.status==='Ativo')),
  ordenha:()=>vacasDeOrdenha(),
  parto:()=>{
    const f=ordenarPorNumero(STATE.animals.filter(a=>{ if(a.status!=='Ativo'||a.sex!=='F') return false; const m=idadeOuNull(a); return m===null||m>=15; }));
    const p=new Set(gestacoesPrevistas().filter(g=>g.confirmada).map(g=>g.femea.id)); return [...f.filter(a=>p.has(a.id)),...f.filter(a=>!p.has(a.id))];
  },
};
function flowAnimalPicker(inputId, onPickFn, qual='todos'){
  const list=LISTA_CAMPO[qual]();
  return `
    <input id="${inputId}-search" placeholder="Buscar por nome ou número..." style="font-size:16px;padding:14px;margin-bottom:12px"
           oninput="flowFilterAnimals(${jsAttr(inputId)},${jsAttr(onPickFn)},${jsAttr(qual)})">
    <div id="${inputId}-list" style="display:flex;flex-direction:column;gap:8px;max-height:46vh;overflow-y:auto">
      ${list.slice(0,50).map(a=>flowAnimalBtn(a,onPickFn)).join('')||'<div class="text-muted text-sm" style="text-align:center;padding:20px">Nenhum animal para mostrar aqui.</div>'}
    </div>
    ${list.length>50?`<div class="text-xs text-muted mt-8" style="text-align:center">São ${list.length} animais: digite para achar</div>`:''}`;
}
function flowAnimalBtn(a, onPickFn){
  const st=animalStatus(a);
  return `<button onclick="${onPickFn}(${jsAttr(a.id)})" style="display:flex;align-items:center;gap:12px;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:14px 16px;cursor:pointer;font-family:inherit;text-align:left;color:var(--text)"
    onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border)'">
    <span style="flex-shrink:0;min-width:46px;text-align:center">${brinco(numAnimal(a),a.sex)}</span>
    <div style="flex:1">
      <div style="font-size:16px;font-weight:700">${escHtml(a.name||'Sem nome')}</div>
      <div class="text-xs text-muted">${classifyAnimal(a)} · ${a.weight?nf(a.weight)+' kg':'sem peso'} · ${escHtml(a.lot||'sem pasto')}</div>
    </div>
    <span style="color:var(--accent)">${ic('arrowR',18)}</span>
  </button>`;
}
window.flowFilterAnimals=function(inputId,onPickFn,qual='todos'){
  const q=semAcento(document.getElementById(inputId+'-search')?.value), box=document.getElementById(inputId+'-list');
  if(box) box.innerHTML=LISTA_CAMPO[qual]().filter(a=>!q||semAcento(a.name).includes(q)||semAcento(numAnimal(a)).includes(q)).slice(0,50).map(a=>flowAnimalBtn(a,onPickFn)).join('')||'<div class="text-muted text-sm" style="text-align:center;padding:20px">Nenhum animal encontrado</div>';
};

// ── FLUXO: PESAR ANIMAL (pergunta a pergunta) ──────────────────────────────────
window.flowPesar=function(){
  flowStart([
    // Passo 1: qual animal
    {
      question:'Qual animal você vai pesar?',
      icon:'cow', color:'#f0c060',
      render:(d)=>flowAnimalPicker('pesar-anim','flowPesarPickAnimal'),
    },
    // Passo 2: tirar foto?
    {
      question:'Deseja tirar uma foto do animal?',
      icon:'camera', color:'#6ab0de',
      hint:'A foto ajuda na identificação e na venda.',
      render:(d)=>{
        const a=STATE.animals.find(x=>x.id===d.animalId);
        return `
        <div class="card mb-16" style="text-align:center;padding:14px;background:var(--accent-dim);border-color:#4a9e6e44">
          <div style="font-weight:700">${escHtml(a?.name||numDaReferencia(d.animalId))} <span style="color:var(--muted);font-weight:400">#${numDaReferencia(d.animalId)}</span></div>
        </div>` + flowBigButtons(jeitosDeFoto('flowPesarPhoto','Sim, ',{label:'Não, pular foto', sub:'Ir direto para o peso', icon:'arrowR', color:'#8899aa', onclick:'flowNext()'}));
      },
    },
    // Passo 3: informar peso
    {
      question:'Qual o peso na balança?',
      icon:'balance', color:'#f0c060',
      hint:'Digite o peso em quilos.',
      render:(d)=>{
        const a=STATE.animals.find(x=>x.id===d.animalId);
        return `
        ${d.photo?`<div style="text-align:center;margin-bottom:14px"><img src="${escHtml(d.photo)}" style="max-height:120px;border-radius:12px"></div>`:''}
        <div style="max-width:300px;margin:0 auto">
          <input id="pesar-peso" type="number" inputmode="decimal" placeholder="Ex: 420" 
                 style="font-size:32px;font-weight:700;text-align:center;padding:20px;width:100%"
                 onkeydown="if(event.key==='Enter')flowPesarConfirm()">
          <div style="text-align:center;color:var(--muted);margin-top:6px;font-size:14px">kg</div>
          ${a&&a.weight?`<div class="text-xs text-muted mt-8" style="text-align:center">Peso anterior: ${nf(a.weight)} kg</div>`:''}
        </div>
        <div style="margin-top:24px">
          <button onclick="flowPesarConfirm()" class="btn btn-primary" style="width:100%;padding:16px;font-size:17px">${ic('check',18)} Confirmar peso</button>
        </div>`;
      },
      afterRender:()=>{ const el=document.getElementById('pesar-peso'); if(el) el.focus(); },
    },
  ], 'Pesar Animal');
};
window.flowPesarPickAnimal=function(id){ if(!FLOW)return; FLOW.data.animalId=id; flowNext(); };
window.flowPesarPhoto=function(tipo){
  if(!FLOW) return;
  const id=FLOW.data.animalId;
  if(tipo==='webcam'){
    // Abre webcam; ao capturar, guarda em FLOW.data.photo e avança
    flowWebcamCapture((dataUrl)=>{ FLOW.data.photo=dataUrl; flowNext(); });
  } else {
    // Celular: liga a ponte de foto e mostra QR; usuário tira no celular
    flowPhonePhoto(id, (dataUrl)=>{ FLOW.data.photo=dataUrl; flowNext(); });
  }
};
window.flowPesarConfirm=async function(){
  if(!FLOW) return;
  if(!campoOk('pesar-peso')) return;
  const peso=parseFloat($('pesar-peso').value), id=FLOW.data.animalId, hoje=hojeISO(), a=STATE.animals.find(x=>x.id===id); if(!a) return flowClose();
  const d=duvidaNoPeso(id,peso,hoje); if(d&&!await perguntar(d)) return $('pesar-peso')?.select();
  if(!FLOW) return;
  const trocou=gravarPeso(id,peso,hoje); if(FLOW.data.photo) a.photo=FLOW.data.photo;
  await saveState();
  toast(`${a.name||'Nº '+numAnimal(a)}: ${nf(peso)} kg${trocou?', no lugar da pesagem de hoje':' registrado'}`,'success');
  flowClose();
};

// ── Captura por webcam dentro do fluxo ──
function flowWebcamCapture(onCapture){
  if (CELULAR) return fotoDoCelular(true,onCapture);
  let stream=null;
  const ov=document.createElement('div');
  ov.style.cssText='position:fixed;inset:0;background:#000;z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px';
  ov.innerHTML=`
    <video id="flow-wc-video" autoplay playsinline style="max-width:100%;max-height:70vh;border-radius:12px"></video>
    <canvas id="flow-wc-canvas" style="display:none"></canvas>
    <div id="flow-wc-err" style="color:#e05252;display:none;text-align:center;padding:16px"></div>
    <div style="display:flex;gap:12px;margin-top:20px">
      <button id="flow-wc-cancel" class="btn btn-secondary" style="padding:14px 24px">Cancelar</button>
      <button id="flow-wc-shot" class="btn btn-primary" style="padding:14px 24px">${ic('camera',18)} Capturar</button>
    </div>`;
  document.body.appendChild(ov);
  const cleanup=()=>{ if(stream)stream.getTracks().forEach(t=>t.stop()); ov.remove(); };
  ov.querySelector('#flow-wc-cancel').onclick=cleanup;
  navigator.mediaDevices.getUserMedia({video:getWebcamConstraints(),audio:false})
    .then(s=>{ stream=s; ov.querySelector('#flow-wc-video').srcObject=s; })
    .catch(e=>{ const err=ov.querySelector('#flow-wc-err'); err.style.display='block'; err.textContent='Câmera não disponível. Verifique se há webcam e permissão.'; });
  ov.querySelector('#flow-wc-shot').onclick=()=>{
    const v=ov.querySelector('#flow-wc-video'), c=ov.querySelector('#flow-wc-canvas');
    if(!v.videoWidth){ toast('Aguarde a câmera iniciar','warn'); return; }
    const max=1280, sc=Math.min(1,max/Math.max(v.videoWidth,v.videoHeight));
    c.width=v.videoWidth*sc; c.height=v.videoHeight*sc;
    c.getContext('2d').drawImage(v,0,0,c.width,c.height);
    const data=c.toDataURL('image/jpeg',0.85);
    cleanup();
    toast('Foto capturada!','success');
    onCapture(data);
  };
}

// ── Foto pelo celular dentro do fluxo (liga a ponte e mostra QR) ──
async function flowPhonePhoto(animalId, onReceive){
  if(!window.gadoAPI || !window.gadoAPI.photoBridgeStart){
    toast('Recurso disponível apenas no app instalado.','warn');
    return;
  }
  const r=await window.gadoAPI.photoBridgeStart();
  if(!r.ok){ toast('Erro ao ligar recebimento: '+(r.error||''),'error'); return; }
  const ip=(r.ips&&r.ips[0])||'localhost';
  // 6.3: o endereço leva a senha da sessão (sem ela a página do celular não abre)
  const url=`http://${ip}:${r.port}/?t=${encodeURIComponent(r.token||'')}`;
  const ov=document.createElement('div');
  ov.style.cssText='position:fixed;inset:0;background:var(--bg);z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;overflow-y:auto';
  ov.innerHTML=`
    <div style="max-width:420px;text-align:center">
      <div style="font-family:var(--font-head);font-size:22px;font-weight:700;margin-bottom:8px">Tire a foto pelo celular</div>
      <div class="text-muted text-sm mb-16">Escaneie o QR Code com a câmera do celular. Informe o número <strong>${escHtml(numDaReferencia(animalId))}</strong> no celular.</div>
      <div style="background:#fff;padding:16px;border-radius:14px;display:inline-block" id="flow-qr"></div>
      <div style="font-family:monospace;font-size:15px;font-weight:700;color:var(--info);background:var(--bg);padding:10px;border-radius:8px;margin-top:14px;word-break:break-all">${url}</div>
      <div class="card mt-16" style="padding:14px;background:var(--accent-dim);border-color:#4a9e6e44">
        <div id="flow-photo-status" class="text-sm" style="color:var(--accent)">${ic('wifi',16)} Aguardando foto do celular...</div>
      </div>
      <div style="display:flex;gap:10px;margin-top:16px;justify-content:center">
        <button id="flow-phone-cancel" class="btn btn-secondary">Cancelar</button>
        <button id="flow-phone-skip" class="btn-ghost">Pular foto</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  // Gerar QR
  setTimeout(()=>{ const q=ov.querySelector('#flow-qr'); if(q && !desenharQR(q,url,170)) q.innerHTML='<div style="color:#000;padding:20px;font-size:12px">Use o endereço abaixo</div>'; },60);
  let polling=true;
  const cleanup=()=>{ polling=false; ov.remove(); };
  ov.querySelector('#flow-phone-cancel').onclick=()=>{ cleanup(); };
  ov.querySelector('#flow-phone-skip').onclick=()=>{ cleanup(); flowNext(); };
  // Poll por fotos recebidas
  const poll=async()=>{
    if(!polling) return;
    try{
      const res=await window.gadoAPI.photoBridgeFetch();
      if(res.ok && res.photos && res.photos.length){
        // Pega a foto cujo brinco bate (ou a primeira)
        const match=res.photos.find(p=>String(p.brinco)===String(animalId)||normNum(p.brinco)===normNum(numDaReferencia(animalId))) || res.photos[0];
        cleanup();
        toast('Foto recebida do celular!','success');
        onReceive(match.image);
        return;
      }
    }catch(e){}
    if(polling) setTimeout(poll,1500);
  };
  setTimeout(poll,1500);
}

// ══════════════════════════════════════════════════════════════════════════════
// ── FLUXOS ADICIONAIS DO MODO CAMPO (pergunta a pergunta) ──────────────────────
// ══════════════════════════════════════════════════════════════════════════════

// Helper: gerar o próximo brinco livre
function nextFreeTag(){ return proximoNumeroLivre(); }   // v5.9: considera os números exibidos

// ── FLUXO: NOVO ANIMAL ─────────────────────────────────────────────────────────
window.flowNovoAnimal=function(){
  flowStart([
    // 1. Brinco
    {
      question:'Qual o brinco / número do animal?',
      icon:'tag', color:'#4a9e6e',
      hint:'Pode repetir entre macho e fêmea (boi 1 e vaca 1), mas não no mesmo sexo.',
      render:(d)=>`
        <div style="max-width:320px;margin:0 auto">
          <input id="na-id" placeholder="Ex: ${proximoNumeroLivre()}" value="${escAttr(d.id||'')}" 
                 style="font-size:28px;font-weight:700;text-align:center;padding:18px;width:100%"
                 onkeydown="if(event.key==='Enter')flowNovoPickId()">
        </div>
        <div style="margin-top:20px"><button onclick="flowNovoPickId()" class="btn btn-primary" style="width:100%;padding:16px;font-size:17px">${ic('arrowR',18)} Continuar</button></div>`,
      afterRender:()=>{const el=$('na-id');if(el)el.focus();},
    },
    // 2. Sexo
    {
      question:'É macho ou fêmea?',
      icon:'cow', color:'#4a9e6e',
      render:(d)=>flowBigButtons([
        {label:'Fêmea', icon:'female', color:corSexo('F'), onclick:'flowNovoPickSex("F")'},
        {label:'Macho', icon:'male', color:corSexo('M'), onclick:'flowNovoPickSex("M")'},
      ]),
    },
    // 3. Detalhes (nome, raça, nascimento, pasto) — deixa o cadastro completo
    {
      question:'Detalhes do animal',
      icon:'clipboard', color:'#4a9e6e',
      hint:'Preencha o que souber. O que não souber pode deixar em branco.',
      render:(d)=>`
        <div style="max-width:420px;margin:0 auto;display:flex;flex-direction:column;gap:14px">
          <div><div class="label">Nome / Apelido (opcional)</div>
            <input id="na-name" value="${escHtml(d.name||'')}" placeholder="Ex: MIMOSA" style="font-size:17px;padding:13px;width:100%"></div>
          <div><div class="label">Raça</div>
            <select id="na-breed" style="font-size:17px;padding:13px;width:100%">${BOVINE_BREEDS.map(r=>`<option ${((d.breed||'Mestiço')===r)?'selected':''}>${r}</option>`).join('')}</select></div>
          <div><div class="label">Data de nascimento (opcional)</div>
            <input type="date" id="na-birth" value="${escHtml(d.birthDate||'')}" max="${new Date().isoLocal()}" style="font-size:17px;padding:13px;width:100%">
            <div class="text-xs text-muted mt-4">Deixe em branco se não souber a data exata.</div></div>
          <div><div class="label">Pasto</div>
            <select id="na-lot" style="font-size:17px;padding:13px;width:100%">${STATE.pastures.map(p=>`<option ${((d.lot||STATE.pastures[0]?.name)===p.name)?'selected':''}>${escHtml(p.name)}</option>`).join('')}</select></div>
          ${d.sex==='M'?`<label class="checkbox-row" style="font-size:17px"><input type="checkbox" id="na-rep" ${d.reprodutor?'checked':''} style="width:22px;height:22px"> É touro (reprodutor)</label>
            <div class="text-xs text-muted" style="margin-top:-10px">Deixe desmarcado se for boi (engorda).</div>`:''}
        </div>
        <div style="margin-top:20px"><button onclick="flowNovoDetails()" class="btn btn-primary" style="width:100%;padding:16px;font-size:17px">${ic('arrowR',18)} Continuar</button></div>`,
      afterRender:()=>{const el=$('na-name');if(el)el.focus();},
    },
    // 4. Foto?
    {
      question:'Deseja tirar uma foto do animal?',
      icon:'camera', color:'#6ab0de',
      render:(d)=>flowBigButtons(jeitosDeFoto('flowNovoPhoto','Sim, ',{label:'Não, pular foto', icon:'arrowR', color:'#8899aa', onclick:'flowNext()'})),
    },
    // 5. Peso (opcional)
    {
      question:'Qual o peso atual? (opcional)',
      icon:'balance', color:'#f0c060',
      hint:'Pode deixar em branco se não for pesar agora.',
      render:(d)=>`
        ${d.photo?`<div style="text-align:center;margin-bottom:14px"><img src="${escHtml(d.photo)}" style="max-height:110px;border-radius:12px"></div>`:''}
        <div style="max-width:300px;margin:0 auto">
          <input id="na-peso" type="number" inputmode="decimal" placeholder="Ex: 380" 
                 style="font-size:30px;font-weight:700;text-align:center;padding:18px;width:100%"
                 onkeydown="if(event.key==='Enter')flowNovoConfirm()">
          <div style="text-align:center;color:var(--muted);margin-top:6px">kg</div>
        </div>
        <div style="margin-top:20px"><button onclick="flowNovoConfirm()" class="btn btn-primary" style="width:100%;padding:16px;font-size:17px">${ic('check',18)} Cadastrar animal</button></div>`,
      afterRender:()=>{const el=$('na-peso');if(el)el.focus();},
    },
  ], 'Novo Animal');
};
window.flowNovoPickId=function(){
  const id=limparNumero($('na-id')?.value);
  if(!id){ toast('Digite o brinco','error'); return; }
  // v5.9: o sexo ainda não foi escolhido — aqui só barra se o número já
  // existe nos DOIS sexos. A regra completa vale no próximo passo.
  if(animalComNumero(id,'F',null)&&animalComNumero(id,'M',null)){
    toast('Esse número já existe em um macho e em uma fêmea','error'); return;
  }
  FLOW.data.id=id; flowNext();
};
window.flowNovoPickSex=function(sex){
  const dup=animalComNumero(FLOW.data.id,sex,null);
  if(dup){
    toast(`Já existe ${sex==='M'?'um macho':'uma fêmea'} nº ${numAnimal(dup)}. Escolha outro número.`,'error');
    flowBack(); return;
  }
  FLOW.data.sex=sex; flowNext();
};
window.flowNovoDetails=function(){
  if(!FLOW||!campoOk('na-birth')) return;
  FLOW.data.name=($('na-name')?.value||'').trim();
  FLOW.data.breed=$('na-breed')?.value||'Mestiço';
  FLOW.data.birthDate=$('na-birth')?.value||'';
  FLOW.data.lot=$('na-lot')?.value||(STATE.pastures[0]?.name||'');
  FLOW.data.reprodutor=FLOW.data.sex==='M'&&!!$('na-rep')?.checked;
  flowNext();
};
window.flowNovoPhoto=function(tipo){
  if(tipo==='webcam') flowWebcamCapture((d)=>{ FLOW.data.photo=d; flowNext(); });
  else flowPhonePhoto(FLOW.data.id||'novo', (d)=>{ FLOW.data.photo=d; flowNext(); });
};
window.flowNovoConfirm=async function(){
  if(!FLOW||!campoOk('na-peso')) return;
  const peso=parseFloat($('na-peso')?.value)||0;
  const d=FLOW.data;
  // v5.9: d.id é o NÚMERO digitado; a chave interna é gerada aqui.
  const num=String(d.id||'').trim(), sx=d.sex||'F';
  const dup=animalComNumero(num,sx,null);
  if(dup){ toast(`Já existe ${sx==='M'?'um macho':'uma fêmea'} nº ${numAnimal(dup)}.`,'error'); return; }
  const animal={
    id:gerarIdInterno(num,sx), num, name:d.name||'', sex:sx, breed:d.breed||'Mestiço',
    birthDate:d.birthDate||'', weight:peso||null, status:'Ativo',
    lot:d.lot||(STATE.pastures[0]?.name)||'', photo:d.photo||null,
    raising:'pasto', castrated:false, hadFirstBirth:false, reprodutor:sx==='M'&&!!d.reprodutor,
    motherId:null, fatherId:null, notes:'',
  };
  STATE.animals.push(animal);
  // a pesagem liga pela CHAVE do animal (não pelo número digitado) — com
  // números repetidos, o número sozinho poderia apontar para o animal errado
  if(peso>0){ if(!STATE.weightRecords)STATE.weightRecords=[]; STATE.weightRecords.push({id:uid(),animalId:animal.id,weight:peso,date:new Date().isoLocal()}); }
  await saveState();
  toast(`Animal nº ${num} cadastrado!`,'success');
  flowClose();
};

// ── FLUXO: MOVER DE LOTE ───────────────────────────────────────────────────────
window.flowMover=function(){
  if(STATE.pastures.length<2){ toast('Só há um pasto. Cadastre outro no Modo Escritório para mover animais.','warn'); return; }
  flowStart([
    {
      question:'Qual animal você vai mover?',
      icon:'cow', color:'#5cbf86',
      render:()=>flowAnimalPicker('mov-anim','flowMoverPickAnimal'),
    },
    {
      question:'Mover para qual pasto?',
      icon:'grass', color:'#5cbf86',
      render:(d)=>{
        const a=STATE.animals.find(x=>x.id===d.animalId);
        return `
        <div class="card mb-16" style="text-align:center;padding:14px;background:var(--accent-dim);border-color:#4a9e6e44">
          <div style="font-weight:700">${escHtml(a?.name||numDaReferencia(d.animalId))} <span style="color:var(--muted);font-weight:400">#${numDaReferencia(d.animalId)}</span></div>
          <div class="text-xs text-muted">Está em: ${escHtml(a?.lot||'sem pasto')}</div>
        </div>` + flowBigButtons(STATE.pastures.filter(p=>p.name!==a?.lot).map(p=>({
          label:p.name, sub:p.area?`${nf(p.area)} ha`:'', icon:'grass', color:'#5cbf86',
          onclick:`flowMoverConfirm(${JSON.stringify(String(p.name))})`
        })));
      },
    },
  ], 'Mudar de Pasto');
};
window.flowMoverPickAnimal=function(id){ FLOW.data.animalId=id; flowNext(); };
window.flowMoverConfirm=async function(dest){
  const i=STATE.animals.findIndex(a=>a.id===FLOW.data.animalId);
  if(i>=0){ STATE.animals[i].lot=dest; await saveState(); toast(`Movido para ${dest}!`,'success'); }
  flowClose();
};

// ── FLUXO: TIRAR FOTO ──────────────────────────────────────────────────────────
window.flowFoto=function(){
  flowStart([
    {
      question:'De qual animal é a foto?',
      icon:'cow', color:'#6ab0de',
      render:()=>flowAnimalPicker('foto-anim','flowFotoPickAnimal'),
    },
    {
      question:'Como deseja tirar a foto?',
      icon:'camera', color:'#6ab0de',
      render:(d)=>{
        const a=STATE.animals.find(x=>x.id===d.animalId);
        return `
        <div class="card mb-16" style="text-align:center;padding:14px;background:var(--accent-dim);border-color:#4a9e6e44">
          <div style="font-weight:700">${escHtml(a?.name||numDaReferencia(d.animalId))} <span style="color:var(--muted);font-weight:400">#${numDaReferencia(d.animalId)}</span></div>
        </div>` + flowBigButtons(jeitosDeFoto('flowFotoTake',''));
      },
    },
  ], 'Tirar Foto');
};
window.flowFotoPickAnimal=function(id){ FLOW.data.animalId=id; flowNext(); };
window.flowFotoTake=function(tipo){
  const done=async(dataUrl)=>{
    const i=STATE.animals.findIndex(a=>a.id===FLOW.data.animalId);
    if(i>=0){ STATE.animals[i].photo=dataUrl; await saveState(); toast('Foto salva!','success'); }
    flowClose();
  };
  if(tipo==='webcam') flowWebcamCapture(done);
  else flowPhonePhoto(FLOW.data.animalId, done);
};

// ── FLUXO: CONFIRMAR VACINA ────────────────────────────────────────────────────
window.flowConfirmVacina=function(){
  const vaccines=STATE.vaccines||[];
  if(!vaccines.length){ toast('Cadastre uma vacina primeiro (menu Saúde)','warn'); return; }
  flowStart([
    {
      question:'Qual vacina foi aplicada?',
      icon:'syringe', color:'#7ec8a4',
      render:()=>flowBigButtons(vaccines.map(v=>({
        label:v.name, sub:v.type||'', icon:'syringe', color:'#7ec8a4',
        onclick:`flowVacinaPick(${JSON.stringify(String(v.id))})`
      }))),
    },
    {
      question:'Em quais animais?',
      icon:'cow', color:'#7ec8a4',
      render:()=>flowBigButtons([
        {label:'Rebanho completo', sub:`Todos os ${STATE.animals.filter(a=>a.status==='Ativo').length} bovinos ativos`, icon:'cow', color:'#4a9e6e', onclick:'flowVacinaScope("todos")'},
        {label:'Escolher um animal', sub:'Selecionar da lista', icon:'arrowR', color:'#3d8fe0', onclick:'flowVacinaScope("um")'},
      ]),
    },
  ], 'Confirmar Vacina', 3);
};
window.flowVacinaPick=function(vid){ FLOW.data.vaccineId=vid; flowNext(); };
window.flowVacinaScope=function(scope){
  if(!FLOW) return;
  FLOW.steps.length=FLOW.idx+1; FLOW.passos=scope==='todos'?3:4;
  if(scope==='todos'){
    FLOW.data.scopeLabel='Rebanho completo';
    FLOW.data.animalIds=STATE.animals.filter(a=>a.status==='Ativo').map(a=>a.id);
    flowVacinaPushDetails();
    flowNext();
  } else {
    // Inserir um passo extra de seleção de animal
    FLOW.steps.push({
      question:'Qual animal?',
      icon:'cow', color:'#7ec8a4',
      render:()=>flowAnimalPicker('vac-anim','flowVacinaOneAnimal'),
    });
    flowNext();
  }
};
window.flowVacinaOneAnimal=function(id){
  if(!FLOW) return;
  const a=STATE.animals.find(x=>x.id===id);
  FLOW.data.scopeLabel=a?(a.name?`${a.name} nº ${numAnimal(a)}`:`Nº ${numAnimal(a)}`):String(id);   // texto puro: é gravado no registro
  FLOW.data.animalIds=[id];
  FLOW.steps.length=FLOW.idx+1;
  flowVacinaPushDetails();
  flowNext();
};
// Passo final opcional: dose, responsável e nº do lote da vacina (rastreabilidade)
function flowVacinaPushDetails(){
  if(!FLOW) return;
  FLOW.steps.push({
    question:'Detalhes da aplicação',
    icon:'syringe', color:'#7ec8a4',
    hint:'Tudo opcional — toque em Confirmar para salvar já.',
    render:(d)=>{
      const v=(STATE.vaccines||[]).find(x=>x.id===d.vaccineId);
      return `
      <div class="card mb-16" style="text-align:center;padding:14px;background:var(--accent-dim);border-color:#4a9e6e44">
        <div style="font-weight:700">${escHtml(v?.name||'Vacina')}</div>
        <div class="text-xs text-muted mt-2">${escHtml(d.scopeLabel||'')} · ${qtos((d.animalIds||[]).length,'animal','animais')}</div>
      </div>
      <div style="max-width:420px;margin:0 auto;display:flex;flex-direction:column;gap:14px">
        <div><div class="label">Dose por animal</div>
          <input id="vc-dose" value="${escHtml(d.dose||'')}" placeholder="Ex: 2ml" style="font-size:17px;padding:13px;width:100%"></div>
        <div><div class="label">Responsável pela aplicação</div>
          <input id="vc-resp" value="${escHtml(d.responsible||'')}" placeholder="Nome de quem aplicou" style="font-size:17px;padding:13px;width:100%"></div>
        <div><div class="label">Nº do lote da vacina</div>
          <input id="vc-batch" value="${escHtml(d.batchNumber||'')}" placeholder="Ex: L2025-0847" style="font-size:17px;padding:13px;width:100%">
          <div class="text-xs text-muted mt-4">Exigido em auditoria e rastreabilidade sanitária. Anote sempre que possível.</div></div>
      </div>
      <div style="margin-top:20px"><button onclick="flowVacinaSave()" class="btn btn-primary" style="width:100%;padding:16px;font-size:17px">${ic('check',18)} Confirmar vacinação</button></div>`;
    },
    afterRender:()=>{const el=$('vc-dose');if(el)el.focus();},
  });
}
window.flowVacinaSave=async function(){
  if(!FLOW) return;
  const d=FLOW.data;
  const v=(STATE.vaccines||[]).find(x=>x.id===d.vaccineId);
  if(!v){ flowClose(); return; }
  const hoje=new Date().isoLocal();
  let next=null;
  if(v.intervalDays){ const nx=new Date(); nx.setDate(nx.getDate()+v.intervalDays); next=nx.isoLocal(); }
  const dose=($('vc-dose')?.value||'').trim();
  const resp=($('vc-resp')?.value||'').trim();
  const batch=($('vc-batch')?.value||'').trim();
  const ids=Array.isArray(d.animalIds)?d.animalIds:[];
  if(!STATE.applications) STATE.applications=[];
  STATE.applications.push({
    id:uid(), vaccineId:v.id, vaccineName:v.name, date:hoje,
    lot:d.scopeLabel||'Rebanho completo', scope:d.scopeLabel||'',
    dose:dose, responsible:resp, nextDue:next,
    batchNumber:batch, expiryDate:null, manufacturer:'',
    animalCount:ids.length, animalIds:ids,
  });
  const it=planAllows('stock')&&Lida.itemDaVacina(v.name); if(it&&it.unit==='doses') Lida.baixar('vacina',STATE.applications[STATE.applications.length-1].id,it.id,ids.length,hoje,d.scopeLabel||'');
  await saveState();
  toast(`${v.name} registrada (${d.scopeLabel||''})`,'success');
  flowClose();
  if(currentPage==='health') renderHealth(); else if(currentPage==='animals') renderAnimals();
};

// ── FLUXO: REGISTRAR PARTO ─────────────────────────────────────────────────────
window.flowParto=function(){
  const prenhas=gestacoesPrevistas().filter(g=>g.confirmada);
  flowStart([
    {
      question:'Qual vaca pariu?',
      icon:'baby', color:'#c97b84',
      hint:prenhas.length?'Vacas com prenhez confirmada aparecem primeiro.':'',
      render:()=>flowAnimalPicker('parto','flowPartoPick','parto'),
    },
    {
      question:'O bezerro nasceu vivo?',
      icon:'baby', color:'#c97b84',
      render:(d)=>{
        const a=STATE.animals.find(x=>x.id===d.animalId);
        return `<div class="card mb-16" style="text-align:center;padding:14px;background:var(--accent-dim);border-color:#4a9e6e44">
          <div style="font-weight:700">${escHtml(a?.name||numDaReferencia(d.animalId))} <span style="color:var(--muted);font-weight:400">#${numDaReferencia(d.animalId)}</span></div>
        </div>` + flowBigButtons([
          {label:'Sim, nasceu vivo', icon:'check', color:'#4a9e6e', onclick:'flowPartoResult("vivo")'},
          {label:'Não sobreviveu', icon:'skull', color:'#e05252', onclick:'flowPartoResult("morto")'},
        ]);
      },
    },
    {
      question:'Qual o sexo do bezerro?',
      icon:'cow', color:'#c97b84',
      render:()=>flowBigButtons([
        {label:'Fêmea', icon:'female', color:corSexo('F'), onclick:'flowPartoSex("F")'},
        {label:'Macho', icon:'male', color:corSexo('M'), onclick:'flowPartoSex("M")'},
        {label:'Não cadastrar bezerro agora', sub:'Só registrar o parto', icon:'arrowR', color:'#8899aa', onclick:'flowPartoSex("")'},
      ]),
    },
  ], 'Registrar Parto');
};
window.flowPartoPick=function(id){ FLOW.data.animalId=id; flowNext(); };
window.flowPartoResult=function(r){ FLOW.data.alive=(r==='vivo'); if(r!=='vivo'){ FLOW.data.calfSex=''; flowPartoSave(); } else flowNext(); };
window.flowPartoSex=function(sex){ FLOW.data.calfSex=sex; flowPartoSave(); };
window.flowPartoSave=async function(){
  const d=FLOW.data;
  const hoje=new Date().isoLocal();
  const mae=STATE.animals.find(a=>a.id===d.animalId);
  const maeNome=mae?(mae.name||numAnimal(mae)):d.animalId;
  // v6.2: o pai vem da gestação/cobertura em andamento (antes o bezerro ficava sem pai)
  const doPasto=mae&&!paiDaGestacao(mae)?Lida.paiPeloPasto(mae,hojeISO()):null, g=mae?paiDaGestacao(mae)||(doPasto&&doPasto.length===1?{fatherId:doPasto[0].id,fatherName:doPasto[0].name||numAnimal(doPasto[0]),fatherBreed:doPasto[0].breed}:null):null;
  const pai=g&&g.fatherId&&g.fatherId!=='__ia__'?STATE.animals.find(a=>a.id===g.fatherId):null;
  let calf=null;
  if(d.alive && d.calfSex){
    // v5.9: próximo número livre + chave interna que nunca colide
    const calfNum=proximoNumeroLivre();
    calf={id:gerarIdInterno(calfNum,d.calfSex),num:calfNum,name:'',sex:d.calfSex,breed:racaDaCria(mae,pai?pai.breed:(g?g.fatherBreed:'')),birthDate:hoje,
      weight:0,status:'Ativo',lot:mae?.lot||'',castrated:false,hadFirstBirth:false,reprodutor:false,
      motherId:d.animalId,fatherId:pai?pai.id:null,photo:null,notes:`Nascid${d.calfSex==='F'?'a':'o'} de ${maeNome}`,raising:mae?.raising||'pasto'};
  }
  // Registrar evento de parto
  if(!STATE.reproEvents) STATE.reproEvents=[];
  STATE.reproEvents.push({id:uid(),animalId:d.animalId,animalName:maeNome,type:'Parto',date:hoje,
    result:d.alive?(calf?`${calf.sex==='F'?'Bezerra':'Bezerro'} nº ${calf.num}`:'Bezerro vivo (não cadastrado)'):'Natimorto',confirmed:true,
    fatherId:g?(g.fatherId||null):null,fatherName:g?(g.fatherName||''):'',fatherBreed:g?(g.fatherBreed||''):'',
    calfId:calf?calf.id:null,calfIds:calf?[calf.id]:[]});
  // Fechar gestações ativas dessa vaca
  STATE.reproEvents.forEach(r=>{ if(r.animalId===d.animalId&&(r.type==='Gestação'||r.type.includes('Cobertura')||r.type.includes('IA'))&&!r.closed) r.closed=true; });
  // Marcar mãe como já teve 1º parto
  const mi=STATE.animals.findIndex(a=>a.id===d.animalId);
  if(mi>=0) STATE.animals[mi].hadFirstBirth=true;
  // Cadastrar bezerro se vivo e sexo informado
  if(calf){
    STATE.animals.push(calf);
    await saveState();
    toast(`Parto registrado! ${calf.sex==='F'?'Bezerra':'Bezerro'} nº ${calf.num} cadastrad${calf.sex==='F'?'a':'o'}.`,'success');
  } else {
    await saveState();
    toast('Parto registrado!','success');
  }
  flowClose();
};

// ── FLUXO: REGISTRAR ÓBITO ─────────────────────────────────────────────────────
window.flowObito=function(){
  flowStart([
    {
      question:'Qual animal morreu?',
      icon:'skull', color:'#e05252',
      render:()=>flowAnimalPicker('obito-anim','flowObitoPick'),
    },
    {
      question:'Qual a causa da morte?',
      icon:'skull', color:'#e05252',
      render:(d)=>{
        const a=STATE.animals.find(x=>x.id===d.animalId);
        return `<div class="card mb-16" style="text-align:center;padding:14px;background:#3d151522;border-color:#e0525244">
          <div style="font-weight:700">${escHtml(a?.name||numDaReferencia(d.animalId))} <span style="color:var(--muted);font-weight:400">#${numDaReferencia(d.animalId)}</span></div>
        </div>` + flowBigButtons(DEATH_CAUSES.filter(c=>!/^(Natimorto|Aborto)/.test(c)).map(c=>({label:c,icon:'skull',color:'#e05252',onclick:`flowObitoCausa(${JSON.stringify(c)})`})));
      },
    },
    {
      question:'Confirmar o óbito?',
      icon:'warning', color:'#e05252',
      hint:'O animal sai da contagem de vivos.',
      render:(d)=>{
        const a=STATE.animals.find(x=>x.id===d.animalId);
        return `<div class="card mb-16" style="text-align:center;padding:14px;background:#3d151522;border-color:#e0525244">
          <div style="font-weight:700">${escHtml(a?.name||'Sem nome')} <span style="color:var(--muted);font-weight:400">nº ${escHtml(numDaReferencia(d.animalId))}</span></div>
          <div class="text-sm text-muted mt-4">${escHtml(d.causa||'')}</div></div>`+flowBigButtons([
          {label:'Sim, registrar o óbito',icon:'check',color:'#e05252',onclick:'flowObitoConfirm()'},
          {label:'Não, voltar',icon:'arrowR',color:'#8899aa',onclick:'flowBack()'},
        ]);
      },
    },
  ], 'Registrar Óbito');
};
window.flowObitoPick=function(id){ FLOW.data.animalId=id; flowNext(); };
window.flowObitoCausa=function(c){ if(!FLOW) return; FLOW.data.causa=c; flowNext(); };
window.flowObitoConfirm=async function(){
  if(!FLOW) return;
  const d=FLOW.data, causa=d.causa||'';
  const hoje=new Date().isoLocal();
  const a=STATE.animals.find(x=>x.id===d.animalId);
  if(!STATE.deaths) STATE.deaths=[];
  STATE.deaths.push({id:uid(),animalId:d.animalId,animalName:a?(a.name||numAnimal(a)):String(d.animalId),brinco:a?numAnimal(a):String(d.animalId),
    species:'Bovino',cause:causa,date:hoje,lot:a?.lot||'',weight:a?.weight||0,notes:'',reportedBy:''});
  const i=STATE.animals.findIndex(x=>x.id===d.animalId);
  if(i>=0) STATE.animals[i].status='Morto';
  await saveState();
  toast(`Óbito registrado: ${a?.name||numDaReferencia(d.animalId)} (${causa})`,'warn');
  flowClose();
};

// ── FLUXO: ORDENHA ─────────────────────────────────────────────────────────────
window.flowOrdenha=function(){
  if(!vacasDeOrdenha().length){ toast('Nenhuma vaca para ordenhar. Marque "Já teve 1º parto" no cadastro dela.','warn'); return; }
  flowStart([
    {
      question:'Qual vaca foi ordenhada?',
      icon:'milk', color:'#c0a850',
      render:()=>flowAnimalPicker('ord','flowOrdenhaPick','ordenha'),
    },
    {
      question:'Quantos litros?',
      icon:'milk', color:'#c0a850',
      render:(d)=>{
        const a=STATE.animals.find(x=>x.id===d.animalId);
        return `<div class="card mb-16" style="text-align:center;padding:14px;background:var(--accent-dim);border-color:#4a9e6e44">
          <div style="font-weight:700">${escHtml(a?.name||numDaReferencia(d.animalId))} <span style="color:var(--muted);font-weight:400">#${numDaReferencia(d.animalId)}</span></div>
        </div>
        <div style="max-width:280px;margin:0 auto">
          <input id="ord-litros" type="number" inputmode="decimal" placeholder="Ex: 8.5" 
                 style="font-size:30px;font-weight:700;text-align:center;padding:18px;width:100%"
                 onkeydown="if(event.key==='Enter')flowOrdenhaConfirm()">
          <div style="text-align:center;color:var(--muted);margin-top:6px">litros</div>
        </div>
        <div style="margin-top:20px"><button onclick="flowOrdenhaConfirm()" class="btn btn-primary" style="width:100%;padding:16px;font-size:17px">${ic('check',18)} Confirmar</button></div>`;
      },
      afterRender:()=>{const el=$('ord-litros');if(el)el.focus();},
    },
  ], 'Ordenha');
};
window.flowOrdenhaPick=function(id){ FLOW.data.animalId=id; flowNext(); };
window.flowOrdenhaConfirm=async function(){
  if(!FLOW||!campoOk('ord-litros')) return;
  const litros=parseFloat($('ord-litros').value);
  const hoje=new Date().isoLocal();
  if(!STATE.milkRecords) STATE.milkRecords=[];
  const a=STATE.animals.find(x=>x.id===FLOW.data.animalId), cl=Lida.carencia(FLOW.data.animalId).leite;
  if(cl>hoje&&!await perguntar(`<b>${escHtml(a?(a.name||'Nº '+numAnimal(a)):'Esta vaca')}</b> está em carência: o leite dela não pode ir para o tanque antes de ${fmtDate(cl)}. Registrar assim mesmo?`)) return;
  if(!FLOW) return;
  STATE.milkRecords.push({id:uid(),animalId:FLOW.data.animalId,animalName:a?(a.name||numAnimal(a)):String(FLOW.data.animalId),liters:litros,date:hoje,shift:''});
  await saveState();
  toast(`${a?.name||'Nº '+numDaReferencia(FLOW.data.animalId)}: ${nf(litros)} L registrados`,'success');
  flowClose();
};

// ── FLUXO: CHUVA ───────────────────────────────────────────────────────────────
window.flowChuva=function(){
  flowStart([
    {
      question:'Quanto choveu? (mm)',
      icon:'rain', color:'#3d8fe0',
      hint:'Veja a medição no pluviômetro.',
      render:()=>`
        <div style="max-width:280px;margin:0 auto">
          <input id="ch-mm" type="number" inputmode="decimal" placeholder="Ex: 45" 
                 style="font-size:32px;font-weight:700;text-align:center;padding:18px;width:100%"
                 onkeydown="if(event.key==='Enter')flowChuvaConfirm()">
          <div style="text-align:center;color:var(--muted);margin-top:6px">mm</div>
        </div>
        <div style="margin-top:20px"><button onclick="flowChuvaConfirm()" class="btn btn-primary" style="width:100%;padding:16px;font-size:17px">${ic('check',18)} Registrar chuva</button></div>`,
      afterRender:()=>{const el=$('ch-mm');if(el)el.focus();},
    },
  ], 'Registrar Chuva');
};
window.flowChuvaConfirm=async function(){
  if(!FLOW||!campoOk('ch-mm')) return;
  const mm=parseFloat($('ch-mm').value);
  const hoje=new Date().isoLocal();
  if(!STATE.rainfall) STATE.rainfall=[];
  STATE.rainfall.push({id:uid(),date:hoje,mm,notes:''});
  await saveState();
  toast(`Chuva de ${nf(mm)} mm registrada em ${fmtDate(hoje)}`,'success');
  flowClose();
};

// ── FLUXO: ANOTAÇÃO ────────────────────────────────────────────────────────────
window.flowAnotacao=function(){
  flowStart([
    {
      question:'O que você quer anotar?',
      icon:'note', color:'#9c88b5',
      hint:'Ex: cerca do fundo caiu, vaca 21 mancando.',
      render:(d)=>`
        <div style="max-width:420px;margin:0 auto">
          <textarea id="an-txt" rows="4" placeholder="Digite a ocorrência..." 
                    style="font-size:17px;padding:14px;width:100%">${escHtml(d.text||'')}</textarea>
        </div>
        <div style="margin-top:16px"><button onclick="flowAnotacaoNext()" class="btn btn-primary" style="width:100%;padding:16px;font-size:17px">${ic('arrowR',18)} Continuar</button></div>`,
      afterRender:()=>{const el=$('an-txt');if(el)el.focus();},
    },
    {
      question:'Qual a prioridade?',
      icon:'warning', color:'#9c88b5',
      render:()=>flowBigButtons([
        {label:'Alta — resolver logo', icon:'warning', color:'#e05252', onclick:'flowAnotacaoConfirm("alta")'},
        {label:'Normal', icon:'note', color:'#3d8fe0', onclick:'flowAnotacaoConfirm("normal")'},
        {label:'Baixa — quando der', icon:'arrowR', color:'#8899aa', onclick:'flowAnotacaoConfirm("baixa")'},
      ]),
    },
  ], 'Anotação');
};
window.flowAnotacaoNext=function(){
  const txt=($('an-txt')?.value||'').trim();
  if(!txt){ toast('Digite a anotação','error'); return; }
  FLOW.data.text=txt; flowNext();
};
window.flowAnotacaoConfirm=async function(prio){
  const hoje=new Date().isoLocal();
  if(!STATE.notes) STATE.notes=[];
  // 6.3: mesma prioridade e título do Escritório (antes gravava "alta"/"normal"/
  // "baixa" e sem título — a anotação aparecia sem título e nunca como urgente)
  const prioridade={alta:'Alta',normal:'Média',baixa:'Baixa'}[prio]||'Média';
  const texto=String(FLOW.data.text||''), linha1=texto.split('\n')[0];
  const titulo=linha1.length>60?linha1.slice(0,60)+'…':linha1;
  STATE.notes.push({id:uid(),title:titulo,text:texto,category:'Geral',priority:prioridade,done:false,date:hoje});
  await saveState();
  toast('Anotação salva!','success');
  flowClose();
};

function renderFieldMode(){
  $('topbar-actions').innerHTML = APP_MODE==='field'||CELULAR ? '' : `<button class="btn btn-secondary" onclick="navigate('dashboard')">← Sair do Modo Campo</button>`;
  const agora=new Date();
  $('content').innerHTML=`
    <div class="porteira baixa">${paisagem(agora)}
      <div class="porteira-texto">
        <div><div class="ola">${saudacao(agora)}!</div><h1>O que vamos registrar?</h1></div>
        <div class="hoje">${escHtml(STATE.farmProfile?.farmName||LICENSE_INFO.farmName||'')}</div>
      </div>
    </div>
    <div style="max-width:980px;margin:0 auto">
      ${(t=>t.atrasadas.length+t.hoje.length?`<button class="campo-tarefas" onclick="navigate('tasks')">${ic('check',26)}<span><b>${qtos(t.atrasadas.length+t.hoje.length,'tarefa','tarefas')} para hoje</b><small>${escHtml([...t.atrasadas,...t.hoje].slice(0,2).map(x=>x.title).join(', '))}${t.atrasadas.length+t.hoje.length>2?'...':''}</small></span></button>`:'')(Lida.tarefasDeHoje())}
      <div class="campo-grade">
        ${[
          ['balance','Pesar Animal','#f0c060','flowPesar()'],
          ['balance','Pesagem Rápida (vários)','#e0a030','showQuickWeigh()'],
          ['syringe','Confirmar Vacina','#7ec8a4','flowConfirmVacina()'],
          ['baby','Registrar Parto','#c97b84','flowParto()'],
          ['cow','Novo Animal','#4a9e6e','flowNovoAnimal()'],
          ['refresh','Mudar de Pasto','#5cbf86','flowMover()'],
          ['drop','Tratar Animal','#e07b39','showTreatmentForm()'],
          ['clipboard','Contar o Gado','#5c9ead',"navigate('count')"],
          ['warning','Anotar Ocorrência','#d9804a','showIncidentForm()'],
          ['check','Lançar o Toque','#8e5c9e','showPregCheck()'],
          ...(planAllows('feed')&&(STATE.feedPlans||[]).length?[['wheat','Trato do Gado','#c8a24a',"navigate('feed')"]]:[]),
          ['camera','Tirar Foto','#6ab0de','flowFoto()'],
          ['skull','Registrar Óbito','#e05252','flowObito()'],
          ...(planAllows('milk')?[['milk','Ordenha','#c0a850','flowOrdenha()']]:[]),
          ['rain','Chuva (mm)','#3d8fe0','flowChuva()'],
          ['note','Anotação','#9c88b5','flowAnotacao()'],
          ['calculator','Dose pelo Peso','#5c9ead',"abrirConta('dose')"],
          ...((STATE.contacts||[]).length?[['phone','Contatos','#5cbf86',"navigate('contacts')"]]:[]),
        ].map(([icon,label,color,fn])=>`
          <button class="campo-btn" onclick="${fn}" style="--c:${color}">${ic(icon,42,color)}<span>${label}</span></button>`).join('')}
      </div>
      <div class="card mt-20">
        <div class="section-title mb-12">${ic('chartBar',18)} Resumo do rebanho</div>
        <div class="grid-3 gap-12">
          <div style="text-align:center"><div style="font-size:24px;font-weight:700;color:var(--accent)">${STATE.animals.filter(a=>a.status==='Ativo').length}</div><div class="text-xs text-muted">Bovinos</div></div>
          <div style="text-align:center"><div style="font-size:24px;font-weight:700;color:var(--info)">${gestacoesPrevistas().filter(g=>g.confirmada).length}</div><div class="text-xs text-muted">Prenhas</div></div>
          <div style="text-align:center"><div style="font-size:24px;font-weight:700;color:var(--warn)">${getEmptyCows().filter(v=>v.diasVazia>=90).length}</div><div class="text-xs text-muted">Vazias há 90 dias</div></div>
        </div>
      </div>
    </div>`;
}



// ══════════════════════════════════════════════════════════════════════════════
// ── 6. HISTÓRICO DE PREÇO DA ARROBA ────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderPrices(){
  $('topbar-actions').innerHTML=`
    <button class="btn btn-secondary" onclick="fetchArrobaNow()">${ic('wifi',15)} Buscar cotação</button>
    <button class="btn btn-primary" onclick="showPriceForm()">${ic('plus',16)} Registrar preço</button>`;

  const hist=(STATE.priceHistory||[]).slice().sort((a,b)=>dataLocal(a.date)-dataLocal(b.date));
  const last=hist.length?hist[hist.length-1]:null;
  const prev=hist.length>1?hist[hist.length-2]:null;
  const varPct=(last&&prev&&prev.price)?((last.price-prev.price)/prev.price)*100:null;
  const max=hist.length?Math.max(...hist.map(h=>h.price)):1;
  const min=hist.length?Math.min(...hist.map(h=>h.price)):0;
  const span=(max-min)||1;
  const pontos=hist.slice(-24);
  const v=last?herdValuation(last.price):{total:0};

  $('content').innerHTML=`
    <div class="grid-3 mb-20">
      <div class="card stat-card" style="border-color:#f0c06033">
        <div class="stat-number text-gold" style="font-size:30px">${last?fmt(last.price):'—'}</div>
        <div class="stat-label">Cotação atual da arroba</div>
        ${last?`<div class="text-xs text-muted mt-4">${fmtDate(last.date)}${last.source?' · '+escHtml(last.source):''}</div>`:''}
      </div>
      <div class="card stat-card" style="border-color:${varPct==null?'var(--border)':varPct>=0?'#4a9e6e33':'#e0525233'}">
        <div class="stat-number" style="font-size:30px;color:${varPct==null?'var(--muted)':varPct>=0?'var(--accent)':'var(--danger)'}">
          ${varPct==null?'—':(varPct>=0?'▲ ':'▼ ')+Math.abs(varPct).pt(1)+'%'}</div>
        <div class="stat-label">Variação do último registro</div>
      </div>
      <div class="card stat-card" style="border-color:#4a9e6e33">
        <div class="stat-number text-accent" style="font-size:26px">${fmt(v.total)}</div>
        <div class="stat-label">Valor do rebanho nesta cotação</div>
      </div>
    </div>

    ${(STATE.arrobaStates&&STATE.arrobaStates.length)?`
    <div class="card mb-20">
      <div class="flex justify-between items-center mb-14">
        <div class="section-title" style="font-size:15px">${ic('map',16)} Cotação por estado</div>
        <div class="text-xs text-muted">${STATE.arrobaFetchedAt?'atualizado em '+fmtDate(STATE.arrobaFetchedAt):''}</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px">
        ${STATE.arrobaStates.slice().sort((a,b)=>b.price-a.price).map(s=>{
          const meu=(STATE.farmProfile&&STATE.farmProfile.state)===s.uf;
          return `<div class="card card-sm" style="text-align:center;background:${meu?'var(--accent-dim)':'var(--bg)'};border-color:${meu?'#4a9e6e66':'var(--border)'}">
            <div style="font-size:13px;font-weight:700;color:${meu?'var(--accent)':'var(--muted)'}">${escHtml(s.uf)}${meu?' '+ic('starFill',16)+'':''}</div>
            <div style="font-size:17px;font-weight:700;color:var(--gold);margin-top:2px">${fmt(s.price)}</div>
          </div>`;}).join('')}
      </div>
      <div class="text-xs text-muted mt-10">${ic('starFill',16)} estado da sua fazenda</div>
    </div>`:''}

    ${hist.length<2?`<div class="alert-bar mb-16" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('chart',16)}</span>
      <div class="text-xs" style="color:var(--info)">Registre a cotação com frequência para montar o histórico.
      Use <strong>Buscar cotação</strong> quando tiver internet — o sistema puxa o valor sozinho.</div>
    </div>`:''}

    ${pontos.length>1?`
    <div class="card mb-20">
      <div class="flex justify-between items-center mb-16">
        <div class="section-title" style="font-size:15px">${ic('chart',16)} Histórico da arroba</div>
        <div class="text-xs text-muted">mín ${fmt(min)} · máx ${fmt(max)}</div>
      </div>
      <svg viewBox="0 0 600 200" preserveAspectRatio="none" style="width:100%;height:200px">
        <defs><linearGradient id="gq" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f0c060" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#f0c060" stop-opacity="0"/></linearGradient></defs>
        ${(()=>{const W=600,H=200,pad=20;
          const pts=pontos.map((h,i)=>{
            const x=pontos.length===1?W/2:(i/(pontos.length-1))*(W-pad*2)+pad;
            const y=H-pad-((h.price-min)/span)*(H-pad*2);
            return [x,y];});
          const line=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
          const area=line+` L ${pts[pts.length-1][0].toFixed(1)} ${H} L ${pts[0][0].toFixed(1)} ${H} Z`;
          return `<path d="${area}" fill="url(#gq)"/>
                  <path d="${line}" fill="none" stroke="#f0c060" stroke-width="3" stroke-linejoin="round"/>
                  ${pts.map(p=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="#f0c060"/>`).join('')}`;
        })()}
      </svg>
      <div style="display:flex;justify-content:space-between;margin-top:6px">
        ${pontos.map((h,i)=> (pontos.length<=8 || i%Math.ceil(pontos.length/8)===0)
          ? `<div style="font-size:10px;color:var(--muted);text-align:center;flex:1">${dataLocal(h.date).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}<br><span style="color:var(--gold)">${h.price.pt(0)}</span></div>`
          : `<div style="flex:1"></div>`).join('')}
      </div>
    </div>`:''}

    <div class="card" style="padding:0;overflow:hidden">
      <div style="padding:14px 20px;border-bottom:1px solid var(--border)" class="section-title">${ic('clipboard',16)} Registros</div>
      <table>
        <thead><tr><th>Data</th><th style="text-align:right">Preço da @</th><th style="text-align:right">Variação</th><th>Origem</th><th></th></tr></thead>
        <tbody>
          ${hist.length===0?`<tr><td colspan="5" style="text-align:center;padding:36px;color:var(--muted)">Nenhuma cotação registrada</td></tr>`:''}
          ${hist.slice().reverse().map((h,i,arr)=>{
            const ant=arr[i+1];
            const vp=(ant&&ant.price)?((h.price-ant.price)/ant.price)*100:null;
            return `<tr>
              <td style="font-size:13px">${fmtDate(h.date)}</td>
              <td style="text-align:right;font-weight:700;color:var(--gold)">${fmt(h.price)}</td>
              <td style="text-align:right;font-size:12px;color:${vp==null?'var(--muted)':vp>=0?'var(--accent)':'var(--danger)'}">
                ${vp==null?'—':(vp>=0?'▲ ':'▼ ')+Math.abs(vp).pt(1)+'%'}</td>
              <td style="font-size:12px;color:var(--muted)">${escHtml(h.source||h.type||'manual')}</td>
              <td><div class="flex gap-4">${btEditar(`showPriceForm(${jsAttr(h.id)})`)}<button class="btn-icon" title="Excluir" onclick="delPrice(${jsAttr(h.id)})">${ic('trash',16)}</button></div></td>
            </tr>`;}).join('')}
        </tbody>
      </table>
    </div>`;
}

window.delPrice=function(id){
  confirmDialog('Remover esta cotação?',async()=>{
    STATE.priceHistory=(STATE.priceHistory||[]).filter(r=>r.id!==id);
    await saveState();toast('Removida.','warn');renderPrices();});
};

window.showPriceForm=function(editId){
  const ex=(STATE.priceHistory||[]).find(h=>h.id===editId);
  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Preço da arroba (R$) *</div>
        <input type="number" id="pr-v" placeholder="Ex: 320,00" step="0.01"></div>
      <div class="form-group"><div class="label">Data</div>
        <input type="date" id="pr-d" value="${new Date().isoLocal()}"></div>
    </div>
    <div class="form-group"><div class="label">Origem (opcional)</div>
      <input id="pr-n" placeholder="Ex: frigorífico, CEPEA, cotação local"></div>`;
  openModal(`${ic('chart',18)} ${ex?'Editar':'Registrar'} cotação da arroba`,body,async close=>{
    const v=parseFloat($('pr-v').value);
    if(!v||v<=0){toast('Informe o preço!','error');return;}
    guardarEm('priceHistory',ex,{price:v,date:$('pr-d').value,source:$('pr-n').value.trim()||'manual'});
    await saveState();toast(ex?'Cotação corrigida!':'Cotação registrada!');close();renderPrices();
  });
  if(ex) preencher({'pr-v':ex.price,'pr-d':ex.date,'pr-n':ex.source||ex.type||''});
};

window.fetchArrobaNow=async function(){
  if(LICENSE_INFO.plan!=='P'){
    openModal(`${ic('lock',18)} Recurso do plano PRO`,`
      <div style="text-align:center;padding:10px 0 18px">
        <div style="font-size:52px">${ic('wifi',16)}</div>
        <div style="font-family:var(--font-head);font-size:20px;font-weight:700;margin-top:8px">Cotação automática</div>
        <div class="text-muted text-sm mt-8">A busca da cotação na internet e a comparação<br>entre estados são recursos do plano <strong style="color:#c9a227">PRO</strong>.</div>
      </div>
      <div class="card card-sm mb-14" style="background:var(--bg)">
        <div class="label mb-6">No seu plano você pode</div>
        <div style="font-size:13px;line-height:1.9">
          ${ic('check',16)} Registrar a cotação manualmente<br>
          ${ic('check',16)} Ver o histórico e o gráfico<br>
          ${ic('check',16)} Calcular o valor do rebanho
        </div>
      </div>
      ${cartaoContato('Para mudar de plano')}`,null);
    return;
  }
  if(!window.gadoAPI?.fetchArroba){toast('Disponível apenas no aplicativo instalado.','warn');return;}
  toast('Buscando cotação... (pode levar alguns segundos)','info');
  const uf=(STATE.farmProfile&&STATE.farmProfile.state)||'SP';
  const r=await window.gadoAPI.fetchArroba({uf, deep:true});
  if(r.ok&&r.price){
    if(!STATE.priceHistory) STATE.priceHistory=[];
    const hoje=new Date().isoLocal();
    if(!STATE.priceHistory.some(h=>h.date===hoje&&h.source===r.source)){
      STATE.priceHistory.push({id:uid(),price:r.price,date:hoje,source:r.source||'internet',uf:r.uf||uf});
    }
    STATE.arrobaStates = r.states||[];
    STATE.arrobaNational = r.national||null;
    STATE.arrobaFetchedAt = r.date;
    await saveState();
    toast(`Cotação atualizada: ${fmt(r.price)} (${r.uf||uf})`,'success');
    renderPrices();
  } else {
    toast(r.error||'Não foi possível buscar. Registre manualmente.','warn');
    if(r.cached) renderPrices();
  }
};

async function autoFetchArroba(){
  if(LICENSE_INFO.plan!=='P'||isReadOnly()) return;
  if(!window.gadoAPI?.fetchArroba) return;
  try{
    const hist=STATE.priceHistory||[];
    const last=hist.length?hist[hist.length-1]:null;
    if(last&&(new Date()-dataLocal(last.date))/86400000<1) return;
    const r=await window.gadoAPI.fetchArroba();
    if(r.ok&&r.price){
      const hoje=new Date().isoLocal();
      if(!hist.some(h=>h.date===hoje)){
        STATE.priceHistory=[...hist,{id:uid(),price:r.price,date:hoje,source:r.source||'internet'}];
        await saveState();
      }
    }
  }catch(e){}
}

// ══════════════════════════════════════════════════════════════════════════════
// ── 8. AGENDA / CALENDÁRIO ─────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
let calMonth=new Date().getMonth(), calYear=new Date().getFullYear();

function getCalendarEvents(){
  const ev=[];
  // Vacinas
  dosesAVencer().forEach(a=>ev.push({date:a.nextDue,type:'vacina',emoji:''+ic('syringe',14)+'',title:a.vaccineName,desc:a.quem,color:'#e6a817'}));
  // Partos previstos — v6.0: mesma previsão do resto do sistema (antes: +253
  // dias e incluía gestações já encerradas, ou seja, o parto continuava na
  // Agenda depois de registrado). Aviso 15 dias antes para separar a vaca.
  gestacoesPrevistas().forEach(s=>{
    const nome=s.femea.name||('nº '+numAnimal(s.femea));   // texto puro: a Agenda escapa ao mostrar
    const pai=paiDoEvento(s.ev);   // texto puro
    ev.push({date:s.previsao.isoLocal(),type:'parto',emoji:''+ic('baby',14)+'',
      title:s.confirmada?`Parto previsto: ${nome}`:`Parto possível (sem diagnóstico): ${nome}`,
      desc:s.confirmada?pai:`${pai?pai+' · ':''}confirmar a prenhez`,color:s.confirmada?corSexo('F'):'#8899aa'});
    if(s.confirmada) ev.push({date:isoLocal(addDias(s.previsao,-15)),type:'parto-aviso',emoji:''+ic('bell',14)+'',
      title:`Parto em 15 dias: ${nome}`,desc:'Separar a vaca e vigiar o parto',color:'#e6a817'});
  });
  // Manutenções
  manutencoesAVencer().forEach(m=>{
    ev.push({date:m.nextDate.isoLocal(),type:'manut',emoji:''+ic('wrench',14)+'',title:`${m.assetName}`,desc:m.type,color:'#6ab0de'});
  });
  ev.push(...Lida.tarefasNaAgenda(calYear,calMonth),...Lida.tratamentosNaAgenda(),...Lida.reproNaAgenda(),...Lida.leiteNaAgenda());   // 6.7 a 6.9
  return ev;
}

function renderCalendar(){
  $('topbar-actions').innerHTML=`
    <button class="btn-ghost" onclick="calNav(-1)">← Anterior</button>
    <button class="btn-ghost" onclick="calToday()">Hoje</button>
    <button class="btn-ghost" onclick="calNav(1)">Próximo →</button>`;
  const events=getCalendarEvents();
  const monthNames=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const first=new Date(calYear,calMonth,1);
  const startDay=first.getDay();
  const daysInMonth=new Date(calYear,calMonth+1,0).getDate();
  const todayStr=new Date().isoLocal();

  const monthEvents=events.filter(e=>{const d=dataLocal(e.date);return d.getMonth()===calMonth&&d.getFullYear()===calYear;});

  let cells='';
  for(let i=0;i<startDay;i++) cells+=`<div style="min-height:88px"></div>`;
  for(let d=1;d<=daysInMonth;d++){
    const dateStr=`${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const dayEv=events.filter(e=>e.date===dateStr);
    const isToday=dateStr===todayStr;
    cells+=`<div style="min-height:88px;background:${isToday?'var(--accent-dim)':'var(--card)'};border:1px solid ${isToday?'var(--accent)':'var(--border)'};border-radius:8px;padding:6px;overflow:hidden">
      <div style="font-size:12px;font-weight:${isToday?'700':'500'};color:${isToday?'var(--accent)':'var(--muted)'};margin-bottom:4px">${d}</div>
      ${dayEv.slice(0,3).map(e=>`<div title="${escHtml(e.title)}" style="font-size:10px;background:${escHtml(e.color)}22;color:${escHtml(e.color)};border-radius:4px;padding:2px 4px;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${e.emoji} ${escHtml(e.title)}</div>`).join('')}
      ${dayEv.length>3?`<div style="font-size:9px;color:var(--muted)">+${dayEv.length-3} mais</div>`:''}
    </div>`;
  }

  $('content').innerHTML=`
    <div class="flex justify-between items-center mb-16">
      <div class="section-title" style="font-size:20px">${monthNames[calMonth]} ${calYear}</div>
      <div class="flex gap-12">
        ${[[''+ic('syringe',16)+'','Vacinas','#e6a817'],[''+ic('baby',16)+'','Partos','#c97b84'],[''+ic('wrench',16)+'','Manutenção','#6ab0de'],[''+ic('check',16)+'','Tarefas','#9c88b5']].map(([e,l,c])=>
          `<span style="font-size:12px;color:${c}">${e} ${l}</span>`).join('')}
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-bottom:8px">
      ${['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(d=>`<div style="text-align:center;font-size:11px;font-weight:600;color:var(--muted);padding:6px">${d}</div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px">${cells}</div>

    <div class="card mt-20">
      <div class="section-title mb-12">${ic('clipboard',16)} Compromissos de ${monthNames[calMonth]} (${monthEvents.length})</div>
      ${monthEvents.length===0?'<div class="text-muted text-sm">Nenhum compromisso este mês</div>':''}
      ${monthEvents.sort((a,b)=>dataLocal(a.date)-dataLocal(b.date)).map(e=>`
        <div class="flex items-center gap-12 mb-8" style="padding:10px;background:var(--bg);border-radius:8px;border-left:3px solid ${escHtml(e.color)}">
          <span style="font-size:20px">${e.emoji}</span>
          <div style="flex:1"><div style="font-weight:600;font-size:13px">${escHtml(e.title)}</div><div class="text-xs text-muted">${escHtml(e.desc||'')}</div></div>
          <span class="chip" style="background:${escHtml(e.color)}22;color:${escHtml(e.color)}">${fmtDate(e.date)}</span>
        </div>`).join('')}
    </div>`;
}
window.calNav=function(d){calMonth+=d;if(calMonth<0){calMonth=11;calYear--;}if(calMonth>11){calMonth=0;calYear++;}renderCalendar();};
window.calToday=function(){calMonth=new Date().getMonth();calYear=new Date().getFullYear();renderCalendar();};

// ══════════════════════════════════════════════════════════════════════════════
// ── 9. ANOTAÇÕES / DIÁRIO DA FAZENDA ───────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Prioridade e título da anotação. As do Modo Campo, até a 6.2, eram gravadas
// com "alta"/"normal"/"baixa" e sem título.
function prioNota(n){ const p=String((n&&n.priority)||''); return ({alta:'Alta',normal:'Média',baixa:'Baixa'})[p]||p; }
function tituloNota(n){ if(n&&n.title) return n.title; const l=String((n&&n.text)||'').split('\n')[0]; return l.length>60?l.slice(0,60)+'…':l; }
function renderNotes(){
  $('topbar-actions').innerHTML=`<button class="btn btn-primary" onclick="showNoteForm()">${ic('plus',16)} Nova Anotação</button>`;
  const notes=(STATE.notes||[]).slice().sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));
  const pend=notes.filter(n=>!n.done);
  $('content').innerHTML=`
    <div class="grid-3 mb-20">
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${notes.length}</div><div class="stat-label">Total de anotações</div></div>
      <div class="card stat-card" style="border-color:#e6a81733"><div class="stat-number text-warn">${pend.length}</div><div class="stat-label">Pendentes</div></div>
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-accent">${notes.length-pend.length}</div><div class="stat-label">Resolvidas</div></div>
    </div>
    ${notes.length===0?`<div class="empty-state"><div class="empty-icon">${ic('note',16)}</div><div class="empty-title">Nenhuma anotação</div><div class="text-muted text-sm">Registre o que precisa lembrar: cerca quebrada, vaca mancando, etc.</div></div>`:''}
    <div class="grid-2 gap-16">
      ${notes.map(n=>`
        <div class="card" style="border-color:${n.done?'var(--border)':prioNota(n)==='Alta'?'#e0525244':'#e6a81744'};opacity:${n.done?0.6:1}">
          <div class="flex justify-between items-start mb-8">
            <div class="flex gap-8 items-center">
              <span style="font-size:20px">${n.done?''+ic('check',16)+'':prioNota(n)==='Alta'?ic('dotRed',16,'#e05252'):prioNota(n)==='Média'?ic('dotYellow',16,'#e6a817'):''+ic('note',16)+''}</span>
              <span class="chip" style="background:var(--card);color:var(--muted)">${escHtml(n.category||'Geral')}</span>
            </div>
            <span class="text-xs text-muted">${fmtDate(n.date)}</span>
          </div>
          <div style="font-weight:600;font-size:14px;${n.done?'text-decoration:line-through':''}">${escHtml(tituloNota(n))}</div>
          ${n.text&&n.text!==tituloNota(n)?`<div class="text-sm text-muted mt-6">${escHtml(n.text)}</div>`:''}
          ${n.photo?`<img src="${fotoSegura(n.photo)}" style="width:100%;max-height:180px;object-fit:cover;border-radius:8px;margin-top:10px">`:''}
          <div class="flex gap-8 mt-12">
            <button class="btn-ghost btn-sm flex-1" onclick="toggleNote(${jsAttr(n.id)})">${n.done?''+ic('refresh',15)+' Reabrir':''+ic('check',16)+' Resolver'}</button>
            ${btEditar(`showNoteForm(${jsAttr(n.id)})`)}
            <button class="btn-icon" title="Excluir" onclick="delNote(${jsAttr(n.id)})">${ic('trash',16)}</button>
          </div>
        </div>`).join('')}
    </div>`;
}
window.toggleNote=async function(id){const i=STATE.notes.findIndex(n=>n.id===id);if(i>=0){STATE.notes[i].done=!STATE.notes[i].done;await saveState();renderNotes();}};
window.delNote=function(id){confirmDialog('Remover anotação?',async()=>{STATE.notes=STATE.notes.filter(n=>n.id!==id);await saveState();toast('Removida.','warn');renderNotes();});};
window.showNoteForm=function(editId){
  const ex=(STATE.notes||[]).find(n=>n.id===editId);
  const cats=['Geral','Cerca','Animal','Pasto','Máquina','Benfeitoria','Compra','Lembrete'];
  const body=`
    <div class="form-group mb-12"><div class="label">Título *</div><input id="nt-t" placeholder="Ex: Cerca do fundo caiu"></div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Categoria</div><select id="nt-c">${cats.map(c=>`<option>${c}</option>`).join('')}</select></div>
      <div class="form-group"><div class="label">Prioridade</div><select id="nt-p"><option>Baixa</option><option selected>Média</option><option>Alta</option></select></div>
    </div>
    <div class="form-group mb-12"><div class="label">Descrição</div><textarea id="nt-x" rows="3" placeholder="Detalhes..."></textarea></div>
    <div class="form-group mb-12"><div class="label">Foto (opcional)</div>
      <div class="photo-zone" onclick="document.getElementById('nt-ph').click()" id="nt-pz" style="height:100px;display:flex;align-items:center;justify-content:center">
        <div style="text-align:center"><div style="font-size:28px">${ic('camera',16)}</div><div class="text-xs text-muted mt-4">Toque para foto</div></div>
      </div>
      <input type="file" id="nt-ph" accept="image/*" style="display:none">
    </div>
    <div class="form-group"><div class="label">Data</div><input type="date" id="nt-d" value="${new Date().isoLocal()}"></div>`;
  openModal(`${ic('note',18)} ${ex?'Editar':'Nova'} Anotação`,body,async close=>{
    const t=$('nt-t').value.trim();
    if(!t){toast('Informe o título!','error');return;}
    let photo=ex?ex.photo||null:null;
    const pi=$('nt-ph');
    if(pi.files[0]) photo=(await lerFotoReduzida(pi.files[0]))||photo;   // 6.3: foto do arquivo no tamanho das outras
    guardarEm('notes',ex,{title:t,text:$('nt-x').value.trim(),category:$('nt-c').value,priority:$('nt-p').value,date:$('nt-d').value,photo,done:ex?!!ex.done:false});
    await saveState();toast('Anotação salva!');close();
    if(currentPage==='notes')renderNotes();
  });
  if(ex){
    preencher({'nt-t':tituloNota(ex),'nt-c':ex.category||'Geral','nt-p':prioNota(ex)||'Média','nt-x':ex.text&&ex.text!==tituloNota(ex)?ex.text:'','nt-d':ex.date});
    if(ex.photo) $('nt-pz').innerHTML=`<img src="${fotoSegura(ex.photo)}" style="max-height:90px;border-radius:8px">`;
  }
  setTimeout(()=>{const p=$('nt-ph');if(p)p.addEventListener('change',function(){
    if(!this.files[0])return;const r=new FileReader();
    r.onload=e=>{$('nt-pz').innerHTML=`<img src="${escHtml(e.target.result)}" style="max-height:90px;border-radius:8px">`;};r.readAsDataURL(this.files[0]);});},50);
};

// ══════════════════════════════════════════════════════════════════════════════
// ── 10. FUNCIONÁRIOS E DIÁRIAS ─────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
let abaPessoal='gente';
window.abaFuncionarios=a=>{ abaPessoal=a; renderWorkers(); };
window.abrirEscala=()=>{ abaPessoal='escala'; navigate('workers'); };
function renderWorkers(){
  const abas=`<div class="filter-pills mb-16">${[['gente','Funcionários'],['escala','Escala de folgas']].map(([k,t])=>`<button class="pill${abaPessoal===k?' active':''}" onclick="abaFuncionarios('${k}')">${t}</button>`).join('')}</div>`;
  if(abaPessoal==='escala'){ $('content').innerHTML=abas+renderEscala(); return; }
  $('topbar-actions').innerHTML=`
    <button class="btn btn-secondary" onclick="showWorkerForm()">${ic('user',16)} Novo Funcionário</button>
    <button class="btn btn-primary" onclick="showWorkLogForm()">${ic('plus',16)} Registrar Diária</button>`;
  const workers=STATE.workers||[], logs=STATE.workLogs||[];
  const now=new Date();
  const monthLogs=logs.filter(l=>{const d=dataLocal(l.date);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();});
  const totalMes=monthLogs.reduce((s,l)=>s+(l.value||0),0);
  const pendente=logs.filter(l=>!l.paid).reduce((s,l)=>s+(l.value||0),0);

  $('content').innerHTML=abas+`
    <div class="grid-4 mb-20">
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${workers.length}</div><div class="stat-label">Funcionários</div></div>
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${monthLogs.length}</div><div class="stat-label">Diárias este mês</div></div>
      <div class="card stat-card" style="border-color:#f0c06033"><div class="stat-number text-gold" style="font-size:22px">${fmt(totalMes)}</div><div class="stat-label">Total do mês</div></div>
      <div class="card stat-card" style="border-color:#e0525233"><div class="stat-number text-danger" style="font-size:22px">${fmt(pendente)}</div><div class="stat-label">A pagar</div></div>
    </div>

    <div class="grid-2 gap-20">
      <div>
        <div class="section-title mb-12">${ic('users',16)} Funcionários</div>
        ${workers.length===0?'<div class="card text-muted text-sm">Nenhum funcionário cadastrado</div>':''}
        ${workers.map(w=>{
          const wLogs=logs.filter(l=>l.workerId===w.id);
          const wTotal=wLogs.reduce((s,l)=>s+(l.value||0),0);
          const wPend=wLogs.filter(l=>!l.paid).reduce((s,l)=>s+(l.value||0),0);
          return `<div class="card mb-10">
            <div class="flex justify-between items-start">
              <div class="flex gap-10 items-center">
                <div class="avatar" style="background:#4a9e6e22">${ic('user',16)}</div>
                <div><div style="font-weight:700;font-size:14px">${escHtml(w.name)}</div>
                <div class="text-xs text-muted">${escHtml(w.role||'—')}${w.phone?` · ${escHtml(w.phone)}`:''}</div></div>
              </div>
              <div class="flex gap-4">${btEditar(`showWorkerForm(${jsAttr(w.id)})`)}<button class="btn-icon" title="Excluir" onclick="delWorker(${jsAttr(w.id)})">${ic('trash',16)}</button></div>
            </div>
            <div class="grid-3 gap-8 mt-12">
              <div><div class="label">Diárias</div><div style="font-weight:600;font-size:13px">${wLogs.length}</div></div>
              <div><div class="label">Total</div><div style="font-weight:600;font-size:13px;color:var(--gold)">${fmt(wTotal)}</div></div>
              <div><div class="label">A pagar</div><div style="font-weight:600;font-size:13px;color:${wPend>0?'var(--danger)':'var(--accent)'}">${fmt(wPend)}</div></div>
            </div>
            ${w.dailyRate?`<div class="text-xs text-muted mt-8">Diária padrão: ${fmt(w.dailyRate)}</div>`:''}
          </div>`;}).join('')}
      </div>
      <div>
        <div class="section-title mb-12">${ic('clipboard',16)} Últimas diárias</div>
        <div class="card" style="padding:0;overflow:hidden;max-height:520px;overflow-y:auto">
          <table>
            <thead><tr><th>Data</th><th>Funcionário</th><th>Serviço</th><th>Valor</th><th></th></tr></thead>
            <tbody>
              ${logs.length===0?`<tr><td colspan="5" style="text-align:center;padding:30px;color:var(--muted)">Nenhuma diária</td></tr>`:''}
              ${logs.sort((a,b)=>dataLocal(b.date)-dataLocal(a.date)).slice(0,40).map(l=>`<tr>
                <td style="font-size:12px">${fmtDate(l.date)}</td>
                <td style="font-size:12px;font-weight:600">${escHtml(l.workerName)}</td>
                <td style="font-size:12px">${escHtml(l.task||'—')}</td>
                <td style="font-weight:700;font-size:13px;color:var(--gold)">${fmt(l.value)}</td>
                <td><div class="flex gap-4">
                  <button class="btn-icon" title="${l.paid?'Pago':'Marcar como pago'}" onclick="togglePaid(${jsAttr(l.id)})">${l.paid?''+ic('check',16)+'':'⏳'}</button>
                  ${btEditar(`showWorkLogForm(${jsAttr(l.id)})`)}
                  <button class="btn-icon" title="Excluir" onclick="delWorkLog(${jsAttr(l.id)})">${ic('trash',16)}</button>
                </div></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
}
// 6.3.1: a diária paga entra sozinha no Financeiro (Mão de obra geral) e, com isso, na
// DRE, no Livro Caixa e no Fluxo de Caixa. Desmarcar ou apagar a diária tira o lançamento.
// Antes a DRE procurava um campo que não existe e nunca descontava as diárias.
function lancarDiariaPaga(l){
  STATE.financial=(STATE.financial||[]).filter(f=>f.workLogId!==l.id);
  l.lancada=false;
  if(!l.paid||!(l.value>0)) return;
  STATE.financial.push({
    id:uid(), kind:'Despesa', sector:'Fazenda', category:'Mão de obra geral',
    description:`Diária — ${l.workerName||'funcionário'}${l.task?` (${l.task})`:''}`,
    value:l.value, totalValue:l.value, type:'Custo', date:l.date||hojeISO(),
    notes:'Lançada pela tela Funcionários', workLogId:l.id,
  });
  l.lancada=true;
}
window.togglePaid=async function(id){
  const l=(STATE.workLogs||[]).find(x=>x.id===id); if(!l) return;
  l.paid=!l.paid; lancarDiariaPaga(l);
  await saveState();
  toast(l.paid?'Diária paga e lançada no Financeiro.':'Diária voltou para "a pagar" e saiu do Financeiro.',l.paid?'success':'warn');
  renderWorkers();
};
window.delWorker=function(id){const n=(STATE.workLogs||[]).filter(l=>l.workerId===id).length;confirmDialog(`Remover funcionário?${n?`<br><span style="font-size:12px;color:var(--muted)">${n===1?'A diária dele continua':`As ${n} diárias dele continuam`} na lista.</span>`:''}`,async()=>{STATE.workers=STATE.workers.filter(w=>w.id!==id);Lida.funcionarioSaiu(id);await saveState();toast('Removido.','warn');renderWorkers();});};
window.delWorkLog=function(id){
  const l=(STATE.workLogs||[]).find(x=>x.id===id); if(!l) return;
  confirmDialog(`Apagar a diária de <strong>${escHtml(l.workerName||'funcionário')}</strong> (${fmtDate(l.date)}, ${fmt(l.value)})?${l.lancada?'<br><span style="font-size:12px;color:var(--muted)">O lançamento dela no Financeiro também sai.</span>':''}`,async()=>{
    STATE.workLogs=STATE.workLogs.filter(x=>x.id!==id);
    STATE.financial=(STATE.financial||[]).filter(f=>f.workLogId!==id);
    await saveState();toast('Diária apagada.','warn');renderWorkers();
  });
};
window.showWorkerForm=function(editId){
  const ex=(STATE.workers||[]).find(w=>w.id===editId);
  const body=`
    <div class="form-group mb-12"><div class="label">Nome *</div><input id="wk-n" placeholder="Ex: José da Silva"></div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Função</div>
        <select id="wk-r"><option>Vaqueiro</option><option>Diarista</option><option>Tratorista</option><option>Caseiro</option><option>Ordenhador</option><option>Gerente</option><option>Outro</option></select></div>
      <div class="form-group"><div class="label">Diária padrão (R$)</div><input type="number" id="wk-v" placeholder="Ex: 120"></div>
    </div>
    <div class="form-group"><div class="label">Telefone</div><input id="wk-p" placeholder="(00) 00000-0000"></div>`;
  openModal(`${ic('user',18)} ${ex?'Editar':'Novo'} Funcionário`,body,async close=>{
    const n=$('wk-n').value.trim();
    if(!n){toast('Informe o nome!','error');return;}
    if((STATE.workers||[]).some(w=>w!==ex&&semAcento(w.name)===semAcento(n))){toast('Já existe um funcionário com esse nome.','error');return;}
    const w=guardarEm('workers',ex,{name:n,role:$('wk-r').value,dailyRate:parseFloat($('wk-v').value)||0,phone:$('wk-p').value.trim()});
    (STATE.workLogs||[]).forEach(l=>{ if(l.workerId===w.id&&l.workerName!==n){ l.workerName=n; if(l.lancada) lancarDiariaPaga(l); } });   // as diárias acompanham o nome novo
    await saveState();toast(ex?'Funcionário atualizado!':'Funcionário cadastrado!');close();renderWorkers();
  });
  if(ex) preencher({'wk-n':ex.name,'wk-r':ex.role,'wk-v':ex.dailyRate||'','wk-p':ex.phone});
};
window.showWorkLogForm=function(editId){
  const ex=(STATE.workLogs||[]).find(l=>l.id===editId), workers=(STATE.workers||[]).slice();
  if(ex&&!workers.some(w=>w.id===ex.workerId)) workers.unshift({id:ex.workerId,name:ex.workerName||'funcionário',dailyRate:ex.value});   // diária de quem já saiu
  if(workers.length===0){toast('Cadastre um funcionário primeiro!','warn');return;}
  const tasks=['Trato do gado','Vacinação','Cerca','Roçada','Ordenha','Curral','Manutenção','Plantio','Colheita','Outro'];
  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Funcionário</div>
        <select id="wl-w" onchange="fillDaily()">${workers.map(w=>`<option value="${escHtml(w.id)}" data-rate="${escHtml(w.dailyRate||0)}">${escHtml(w.name)}</option>`).join('')}</select></div>
      <div class="form-group"><div class="label">Data</div><input type="date" id="wl-d" value="${new Date().isoLocal()}"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Serviço</div><select id="wl-t">${tasks.map(t=>`<option>${t}</option>`).join('')}</select></div>
      <div class="form-group"><div class="label">Valor (R$)</div><input type="number" id="wl-v" placeholder="0,00"></div>
    </div>
    <label class="checkbox-row mb-12"><input type="checkbox" id="wl-p"> Já foi pago</label>
    <div class="form-group"><div class="label">Observação</div><input id="wl-n" placeholder="Opcional"></div>`;
  openModal(`${ic(ex?'edit':'plus',18)} ${ex?'Editar':'Registrar'} Diária`,body,async close=>{
    const wId=$('wl-w').value,w=workers.find(x=>x.id===wId);
    const v=parseFloat($('wl-v').value)||0;
    if(!v&&!await perguntar('A diária está sem valor. Registrar assim mesmo?')) return;
    const log=guardarEm('workLogs',ex,{workerId:wId,workerName:w?.name||'',date:$('wl-d').value,task:$('wl-t').value,value:v,paid:$('wl-p').checked,notes:$('wl-n').value.trim()});
    lancarDiariaPaga(log);
    await saveState();toast(ex?'Diária corrigida!':log.lancada?'Diária registrada e lançada no Financeiro.':'Diária registrada!');close();renderWorkers();
  });
  if(ex) preencher({'wl-w':ex.workerId,'wl-d':ex.date,'wl-t':ex.task,'wl-v':ex.value||'','wl-p':ex.paid,'wl-n':ex.notes}); else fillDaily();
};
window.fillDaily=function(){
  const sel=$('wl-w');if(!sel)return;
  const rate=sel.options[sel.selectedIndex]?.dataset.rate;
  const v=$('wl-v'); if(!v||(v.value&&v.value!==v.dataset.auto)) return;   // valor digitado à mão não é trocado
  v.value=rate&&rate!=='0'?rate:''; v.dataset.auto=v.value;
};

// ══════════════════════════════════════════════════════════════════════════════
// ── 12. COMPARATIVO ENTRE ANOS ─────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderComparison(){
  $('topbar-actions').innerHTML='';
  const now=new Date(), curY=now.getFullYear();
  const years=[curY-2,curY-1,curY];

  const stats=years.map(y=>{
    const {nasc,mortes,natalidade,mortalidade}=indicesDoAno(y);
    const fin=(STATE.financial||[]).map(normalizeFinRecord).filter(f=>dataLocal(f.date).getFullYear()===y);
    const rec=fin.filter(f=>f.kind==='Receita').reduce((s,f)=>s+(f.value||0),0);
    const des=fin.filter(f=>f.kind==='Despesa').reduce((s,f)=>s+(f.value||0),0);
    const chuva=(STATE.rainfall||[]).filter(r=>dataLocal(r.date).getFullYear()===y).reduce((s,r)=>s+(r.mm||0),0);
    const leite=(STATE.milkRecords||[]).filter(r=>dataLocal(r.date).getFullYear()===y).reduce((s,r)=>s+(r.liters||0),0);
    return {y,nasc,mortes,natalidade,mortalidade,rec,des,saldo:rec-des,chuva,leite};
  });

  const cmp=(cur,prev)=>{
    if(!prev||prev===0) return null;
    return ((cur-prev)/Math.abs(prev))*100;
  };
  const arrow=(v,goodUp=true)=>{
    if(v===null) return '<span class="text-muted">—</span>';
    const good=goodUp?v>=0:v<=0;
    return `<span style="color:${good?'var(--accent)':'var(--danger)'};font-size:12px;font-weight:600">${v===0?'=':v>0?'▲':'▼'} ${Math.abs(v).pt(1)}%</span>`;
  };

  const rows=[
    [`${ic('baby',16)} Nascimentos`,'nasc',true,v=>v],
    [`${ic('skull',16)} Mortes`,'mortes',false,v=>v],
    [`${ic('chart',16)} Taxa de natalidade`,'natalidade',true,v=>v.pt(1)+'%'],
    [`${ic('trendDown',16)} Taxa de mortalidade`,'mortalidade',false,v=>v.pt(1)+'%'],
    [`${ic('money',16)} Receitas`,'rec',true,v=>fmt(v)],
    [`${ic('cash',16)} Despesas`,'des',false,v=>fmt(v)],
    [`${ic('target',16)} Resultado`,'saldo',true,v=>fmt(v)],
    [`${ic('rain',16)} Chuva total`,'chuva',true,v=>nf(v)+' mm'],
    [`${ic('milk',16)} Leite produzido`,'leite',true,v=>v.pt(0)+' L'],
  ];

  $('content').innerHTML=`
    <div class="alert-bar mb-20" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('chartBar',16)}</span>
      <div class="text-xs" style="color:var(--info)">Comparação dos últimos 3 anos. As setas mostram a variação em relação ao ano anterior. As taxas usam o rebanho de hoje como base.</div>
    </div>
    <div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap"><table>
        <thead><tr>
          <th>Indicador</th>
          ${years.map(y=>`<th style="text-align:right">${y}</th>`).join('')}
          <th style="text-align:right">Variação</th>
        </tr></thead>
        <tbody>
          ${rows.map(([label,key,goodUp,fmtFn])=>{
            const vals=stats.map(s=>s[key]);
            const variation=cmp(vals[2],vals[1]);
            return `<tr>
              <td style="font-weight:600;font-size:13px">${label}</td>
              ${vals.map((v,i)=>`<td style="text-align:right;font-size:13px;${i===2?'font-weight:700':''}">${fmtFn(v)}</td>`).join('')}
              <td style="text-align:right">${arrow(variation,goodUp)}</td>
            </tr>`;}).join('')}
        </tbody>
      </table></div>
    </div>

    <div class="grid-3 gap-16 mt-20">
      ${stats.map(s=>`
        <div class="card" style="border-color:${s.y===curY?'#4a9e6e44':'var(--border)'}">
          <div class="section-title mb-12" style="font-size:16px">${s.y}${s.y===curY?' <span class="chip" style="background:var(--accent-dim);color:var(--accent)">Atual</span>':''}</div>
          <div style="font-family:var(--font-head);font-size:24px;font-weight:700;color:${s.saldo>=0?'var(--accent)':'var(--danger)'};margin-bottom:10px">${fmt(s.saldo)}</div>
          <div class="grid-2 gap-8">
            <div><div class="label">Nascimentos</div><div style="font-weight:600">${escHtml(s.nasc)}</div></div>
            <div><div class="label">Mortes</div><div style="font-weight:600">${escHtml(s.mortes)}</div></div>
            <div><div class="label">Natalidade</div><div style="font-weight:600">${s.natalidade.pt(0)}%</div></div>
            <div><div class="label">Chuva</div><div style="font-weight:600">${nf(s.chuva)} mm</div></div>
          </div>
        </div>`).join('')}
    </div>`;
}

// ══════════════════════════════════════════════════════════════════════════════
// ── DEPRECIAÇÃO DE PATRIMÔNIO ──────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const DEPRECIATION_YEARS = {
  'Veículo':4,'Implemento Agrícola':10,'Ferramenta Elétrica':5,'Ferramenta Manual':5,
  'Equipamento Pecuário':10,'Cerca / Estrutura':10,'Utensílio Geral':5,'Insumo / Estoque':0,
};

function calcDepreciation(asset, year) {
  const years = DEPRECIATION_YEARS[asset.category] ?? 0;
  if (!years || !asset.purchaseDate || !asset.purchaseValue) return { annual:0, accumulated:0, residual:asset.purchaseValue||0 };
  const total = (asset.purchaseValue||0) * (asset.quantity||1);
  const annual = total / years;
  const start = dataLocal(asset.purchaseDate);
  const ref = year ? new Date(year,11,31) : new Date();
  let elapsed = (ref - start) / (365.25*86400000);
  if (elapsed < 0) elapsed = 0;
  if (elapsed > years) elapsed = years;
  const accumulated = annual * elapsed;
  return { annual, accumulated, residual: Math.max(total-accumulated,0), years, total };
}

function depreciationForYear(year) {
  return (STATE.assets||[]).reduce((sum,a)=>{
    const yrs = DEPRECIATION_YEARS[a.category] ?? 0;
    if(!yrs || !a.purchaseDate || !a.purchaseValue) return sum;
    const start=dataLocal(a.purchaseDate), endDep=dataLocal(start); endDep.setFullYear(endDep.getFullYear()+yrs);
    const yStart=new Date(year,0,1), yEnd=new Date(year,11,31);
    if(endDep<yStart || start>yEnd) return sum;
    const from = start>yStart?start:yStart;
    const to   = endDep<yEnd?endDep:yEnd;
    const frac = Math.max((to-from)/(365.25*86400000),0);
    const total=(a.purchaseValue||0)*(a.quantity||1);
    return sum + (total/yrs)*frac;
  },0);
}

function renderDepreciation() {
  $('topbar-actions').innerHTML='';
  const year=new Date().getFullYear();
  const list=(STATE.assets||[]).filter(a=>a.purchaseValue>0&&(DEPRECIATION_YEARS[a.category]??0)>0)
    .map(a=>({...a,dep:calcDepreciation(a)}));
  const totalOriginal=list.reduce((s,a)=>s+a.dep.total,0);
  const totalAcum=list.reduce((s,a)=>s+a.dep.accumulated,0);
  const totalResidual=list.reduce((s,a)=>s+a.dep.residual,0);
  const depYear=depreciationForYear(year);

  $('content').innerHTML=`
    <div class="alert-bar mb-16" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('bulb',16)}</span>
      <div class="text-xs" style="color:var(--info)">A depreciação distribui o custo de máquinas e benfeitorias ao longo da vida útil.
      Sem ela, o lucro aparece maior do que realmente é. Este valor entra automaticamente na DRE.</div>
    </div>

    <div class="grid-4 mb-20">
      <div class="card stat-card"><div class="stat-number text-gold" style="font-size:20px">${fmt(totalOriginal)}</div><div class="stat-label">Valor original</div></div>
      <div class="card stat-card" style="border-color:#e0525233"><div class="stat-number text-danger" style="font-size:20px">${fmt(totalAcum)}</div><div class="stat-label">Depreciação acumulada</div></div>
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-accent" style="font-size:20px">${fmt(totalResidual)}</div><div class="stat-label">Valor residual (atual)</div></div>
      <div class="card stat-card" style="border-color:#e6a81733"><div class="stat-number text-warn" style="font-size:20px">${fmt(depYear)}</div><div class="stat-label">Depreciação ${year}</div></div>
    </div>

    <div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap"><table>
        <thead><tr><th>Item</th><th>Categoria</th><th>Compra</th><th>Vida útil</th><th style="text-align:right">Valor original</th><th style="text-align:right">Depreciação/ano</th><th style="text-align:right">Acumulada</th><th style="text-align:right">Residual</th></tr></thead>
        <tbody>
          ${list.length===0?`<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--muted)">Nenhum bem com valor e data de compra cadastrados.<br><span class="text-xs">Vá em Patrimônio e preencha valor + data de compra.</span></td></tr>`:''}
          ${list.map(a=>{
            const pct=a.dep.total>0?(a.dep.accumulated/a.dep.total)*100:0;
            return `<tr>
              <td style="font-weight:600;font-size:13px">${ASSET_CATEGORIES[a.category]?.emoji||''+ic('box',16)+''} ${escHtml(a.name)}</td>
              <td style="font-size:12px">${escHtml(a.category)}</td>
              <td style="font-size:12px">${fmtDate(a.purchaseDate)}</td>
              <td style="font-size:12px">${escHtml(a.dep.years)} anos</td>
              <td style="text-align:right;font-size:12px">${fmt(a.dep.total)}</td>
              <td style="text-align:right;font-size:12px;color:var(--warn)">${fmt(a.dep.annual)}</td>
              <td style="text-align:right;font-size:12px;color:var(--danger)">${fmt(a.dep.accumulated)}
                <div class="progress-bar" style="margin-top:4px"><div class="progress-fill" style="width:${pct}%;background:var(--danger)"></div></div></td>
              <td style="text-align:right;font-weight:700;font-size:13px;color:var(--accent)">${fmt(a.dep.residual)}</td>
            </tr>`;}).join('')}
        </tbody>
      </table></div>
    </div>

    <div class="card mt-16">
      <div class="section-title mb-12">${ic('ruler',17)} Vida útil adotada (padrão Receita Federal)</div>
      <div class="grid-3 gap-8">
        ${Object.entries(DEPRECIATION_YEARS).filter(([,y])=>y>0).map(([cat,y])=>`
          <div class="flex justify-between" style="padding:6px 0;font-size:12px">
            <span>${ASSET_CATEGORIES[cat]?.emoji||''} ${cat}</span><strong>${y} anos</strong>
          </div>`).join('')}
      </div>
      <div class="text-xs text-muted mt-8">Insumos e estoque não sofrem depreciação (são consumidos).</div>
    </div>`;
}

// ══════════════════════════════════════════════════════════════════════════════
// ── REBANHO VALORIZADO (ativo biológico) ───────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// A cotação que vale é a de data mais nova. Duas no mesmo dia: a que foi lançada por último.
function ultimaCotacao() { let u=null; (STATE.priceHistory||[]).forEach(h=>{ if(h.price>0&&(!u||String(h.date)>=String(u.date))) u=h; }); return u; }
function currentArrobaPrice() { const u=ultimaCotacao(); return u?u.price:0; }
// Custo da arroba, a mesma conta em Custo por @, Indicadores e relatório:
// despesas do gado e da fazenda dos últimos 12 meses, divididas pelas arrobas de carcaça do rebanho de hoje.
function custoDoRebanho() {
  const ate=hojeISO(), de=isoLocal(addDias(ate,-365));
  const f=(STATE.financial||[]).map(normalizeFinRecord).filter(x=>x.date>de&&x.date<=ate);
  const soma=(kind,sector)=>f.filter(x=>x.kind===kind&&x.sector===sector).reduce((s,x)=>s+(x.value||0),0);
  const ativos=STATE.animals.filter(a=>a.status==='Ativo'), peso=ativos.reduce((s,a)=>s+(a.weight||0),0), arrobas=arrobasDe(peso);
  const gado=soma('Despesa','Gado'), fazenda=soma('Despesa','Fazenda'), total=gado+fazenda;
  return { gado, fazenda, total, receita:soma('Receita','Gado'), ativos, peso, arrobas, porCabeca:ativos.length?total/ativos.length:0, porArroba:arrobas>0?total/arrobas:0 };
}
// Índices do rebanho, iguais em Indicadores e no Comparativo. Gêmeos contam dois nascimentos; natimorto não conta.
const vivosDoParto = r => (r.calfIds&&r.calfIds.length)||(r.calfId?1:0)||(/natimorto/i.test(r.result||'')?0:1);
const matrizesHoje = () => STATE.animals.filter(a=>a.status==='Ativo'&&a.sex==='F'&&(a.hadFirstBirth||(idadeOuNull(a)??0)>=24)).length;
function indicesDoAno(ano) {
  const nasc=(STATE.reproEvents||[]).filter(r=>r.type==='Parto'&&dataLocal(r.date).getFullYear()===ano).reduce((s,r)=>s+vivosDoParto(r),0);
  const mortes=STATE.deaths.filter(d=>(d.species||'Bovino')==='Bovino'&&dataLocal(d.date).getFullYear()===ano).length;
  const vivos=STATE.animals.filter(a=>a.status==='Ativo').length, mat=matrizesHoje();
  return { nasc, mortes, matrizes:mat, natalidade:mat?nasc/mat*100:0, mortalidade:vivos+mortes?mortes/(vivos+mortes)*100:0 };
}

function herdValuation(priceOverride) {
  const price = priceOverride ?? currentArrobaPrice();
  const yieldPct = rendimentoCarcaca(); // rendimento de carcaça médio
  const active = STATE.animals.filter(a=>a.status==='Ativo');
  const byCat={};
  active.forEach(a=>{
    const cat=classifyAnimal(a);
    const kg=a.weight||0;
    const arrobas=(kg*yieldPct)/15;
    if(!byCat[cat]) byCat[cat]={count:0,kg:0,arrobas:0,value:0};
    byCat[cat].count++; byCat[cat].kg+=kg; byCat[cat].arrobas+=arrobas; byCat[cat].value+=arrobas*price;
  });
  const total=Object.values(byCat).reduce((s,c)=>s+c.value,0);
  const totalKg=Object.values(byCat).reduce((s,c)=>s+c.kg,0);
  const totalArr=Object.values(byCat).reduce((s,c)=>s+c.arrobas,0);
  return {byCat,total,totalKg,totalArr,price,count:active.length};
}

function renderHerdValue() {
  $('topbar-actions').innerHTML=`<button class="btn btn-secondary" onclick="navigate('prices')">${ic('chart',16)} Atualizar cotação</button>`;
  const v=herdValuation();
  const assetsResidual=(STATE.assets||[]).reduce((s,a)=>s+calcDepreciation(a).residual,0);

  $('content').innerHTML=`
    ${v.price===0?`<div class="alert-bar mb-16" style="background:var(--warn-dim);border:1px solid #e6a81744">
      <span class="alert-icon">${ic('warning',16)}</span>
      <div class="text-xs" style="color:var(--warn)">Nenhuma cotação da arroba cadastrada. Vá em <strong>Preços</strong> e registre o valor atual da arroba para calcular o valor do rebanho.</div>
    </div>`:''}

    <div class="card mb-20" style="background:linear-gradient(135deg,#1a3a2b,#19241f);border-color:#4a9e6e44">
      <div class="flex items-center justify-between">
        <div>
          <div class="label">Valor total do rebanho</div>
          <div style="font-family:var(--font-head);font-size:42px;font-weight:700;color:var(--accent);line-height:1.1">${fmt(v.total)}</div>
          <div class="flex gap-16 mt-8" style="flex-wrap:wrap">
            <span style="font-size:13px" class="text-muted">${qtos(v.count,'animal','animais')}</span>
            <span style="font-size:13px" class="text-muted">${v.totalKg.pt(0)} kg vivo</span>
            <span style="font-size:13px" class="text-muted">${v.totalArr.pt(1)} @ (carcaça ${pctCarcaca()})</span>
            <span style="font-size:13px" class="text-muted">Arroba: ${fmt(v.price)}</span>
          </div>
        </div>
        <div style="font-size:52px">${ic('cow',16)}</div>
      </div>
    </div>

    <div class="grid-2 gap-16 mb-20">
      <div class="card">
        <div class="label">Patrimônio total da fazenda</div>
        <div style="font-family:var(--font-head);font-size:28px;font-weight:700;color:var(--gold)">${fmt(v.total+assetsResidual)}</div>
        <div class="text-xs text-muted mt-6">Rebanho ${fmt(v.total)} + Bens ${fmt(assetsResidual)}</div>
      </div>
      <div class="card">
        <div class="label">Valor médio por cabeça</div>
        <div style="font-family:var(--font-head);font-size:28px;font-weight:700;color:var(--info)">${fmt(v.count?v.total/v.count:0)}</div>
        <div class="text-xs text-muted mt-6">Média de todas as categorias</div>
      </div>
    </div>

    <div class="card" style="padding:0;overflow:hidden">
      <div style="padding:16px 20px;border-bottom:1px solid var(--border)" class="section-title">${ic('chartBar',16)} Valor por categoria</div>
      <table>
        <thead><tr><th>Categoria</th><th>Cabeças</th><th style="text-align:right">Peso total</th><th style="text-align:right">Arrobas</th><th style="text-align:right">Valor</th></tr></thead>
        <tbody>
          ${Object.entries(v.byCat).sort((a,b)=>b[1].value-a[1].value).map(([cat,d])=>`<tr>
            <td><span class="chip" style="background:${CAT_COLORS[cat]||'#888888'}22;border:1px solid ${CAT_COLORS[cat]||'#888888'}55;color:${CAT_COLORS[cat]||'#8899aa'}">${escHtml(cat)}</span></td>
            <td style="font-weight:600">${escHtml(d.count)}</td>
            <td style="text-align:right;font-size:12px">${d.kg.pt(0)} kg</td>
            <td style="text-align:right;font-size:12px">${d.arrobas.pt(1)} @</td>
            <td style="text-align:right;font-weight:700;color:var(--accent)">${fmt(d.value)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>

    <div class="card mt-16">
      <div class="section-title mb-12">${ic('chartBar',17)} Simulador de venda</div>
      <div class="grid-3 gap-12 mb-12">
        <div class="form-group"><div class="label">Nº de animais</div><input type="number" id="sim-qty" value="10" oninput="runSimulator()"></div>
        <div class="form-group"><div class="label">Peso médio (kg)</div><input type="number" id="sim-kg" value="450" oninput="runSimulator()"></div>
        <div class="form-group"><div class="label">Preço da arroba (R$)</div><input type="number" id="sim-price" value="${escHtml(v.price||320)}" oninput="runSimulator()"></div>
      </div>
      <div id="sim-result"></div>
    </div>`;
  setTimeout(runSimulator,50);
}

// ── FUNRURAL E SENAR ──────────────────────────────────────────────────────────
// Produtor pessoa física que recolhe sobre a venda: 1,5% até 31/03/2026 e 1,63% desde
// 01/04/2026 (Lei Complementar 224/2025), já com 0,2% do Senar. Quem paga outra alíquota
// (folha, pessoa jurídica) informa a sua em Dados da propriedade. É uma estimativa.
function aliquotaFunrural(data) {
  const p = (STATE.farmProfile || {}).funruralPct;
  if (p !== undefined && p !== null && p !== '' && Number(p) >= 0 && Number(p) <= 20) return Number(p);
  return String(isoLocal(dataLocal(data || new Date()))) >= '2026-04-01' ? 1.63 : 1.5;
}
function aliquotaPadrao() { return hojeISO() >= '2026-04-01' ? 1.63 : 1.5; }
// Receitas que não são venda da produção ficam fora da conta.
const RECEITAS_SEM_FUNRURAL = ['Aluguel de pasto','Arrendamento','Serviços prestados','Venda de patrimônio','Subsídio/Financiamento','Outras receitas'];
function funruralDe(lancamentos) {
  return lancamentos.filter(f => f.kind === 'Receita' && !RECEITAS_SEM_FUNRURAL.includes(f.category))
    .reduce((s, f) => s + (f.value || 0) * aliquotaFunrural(f.date) / 100, 0);
}

window.runSimulator=function(){
  const qty=parseFloat($('sim-qty')?.value)||0;
  const kg=parseFloat($('sim-kg')?.value)||0;
  const price=parseFloat($('sim-price')?.value)||0;
  const arrobasEach=arrobasDe(kg);
  const perAnimal=arrobasEach*price;
  const gross=perAnimal*qty;
  const aliq=aliquotaFunrural(hojeISO());
  const funrural=gross*aliq/100;
  const net=gross-funrural;
  const box=$('sim-result');
  if(!box) return;
  box.innerHTML=`
    <div style="background:var(--bg);border-radius:10px;padding:16px">
      <div class="grid-2 gap-12 mb-10">
        <div><div class="label">Arrobas por animal</div><div style="font-weight:700;font-size:16px">${arrobasEach.pt(2)} @</div></div>
        <div><div class="label">Valor por animal</div><div style="font-weight:700;font-size:16px;color:var(--accent)">${fmt(perAnimal)}</div></div>
      </div>
      <div class="divider"></div>
      <div class="flex justify-between mb-6"><span class="text-muted text-sm">Receita bruta</span><strong>${fmt(gross)}</strong></div>
      <div class="flex justify-between mb-6"><span class="text-muted text-sm">(−) Funrural e Senar (${aliq.pt(2)}%)</span><strong style="color:var(--danger)">${fmt(funrural)}</strong></div>
      <div class="flex justify-between" style="padding-top:8px;border-top:1px solid var(--border)">
        <span style="font-weight:600">Receita líquida</span>
        <strong style="color:var(--accent);font-size:18px">${fmt(net)}</strong>
      </div>
    </div>`;
};

// ══════════════════════════════════════════════════════════════════════════════
// ── DRE — Demonstração do Resultado do Exercício ───────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const CPV_CATEGORIES = ['Ração','Sal mineral','Suplemento','Vacinas','Medicamentos','Vermífugo','Veterinário','Inseminação/Sêmen','Compra de gado','Brincos e identificação','Mão de obra (vaqueiro)','Frete de animais'];
const FIN_EXPENSE_CATEGORIES = ['Financiamento/Parcelas'];

let dreYear = new Date().getFullYear();
let dreSector = 'Todos';

function buildDRE(year, sector) {
  const all=(STATE.financial||[]).map(normalizeFinRecord)
    .filter(f=>dataLocal(f.date).getFullYear()===year)
    .filter(f=>sector==='Todos'||f.sector===sector);

  const receitaBruta=all.filter(f=>f.kind==='Receita').reduce((s,f)=>s+(f.value||0),0);
  const funrural=funruralDe(all);
  const deducoes=funrural;
  const receitaLiquida=receitaBruta-deducoes;

  const desp=all.filter(f=>f.kind==='Despesa');
  const cpv=desp.filter(f=>CPV_CATEGORIES.includes(f.category)).reduce((s,f)=>s+(f.value||0),0);
  const lucroBruto=receitaLiquida-cpv;

  const despFin=desp.filter(f=>FIN_EXPENSE_CATEGORIES.includes(f.category)).reduce((s,f)=>s+(f.value||0),0);
  const despOper=desp.filter(f=>!CPV_CATEGORIES.includes(f.category)&&!FIN_EXPENSE_CATEGORIES.includes(f.category))
    .reduce((s,f)=>s+(f.value||0),0);

  // Diárias pagas antes da 6.3.1, que não estão no Financeiro. As novas entram pelo
  // Financeiro (lancarDiariaPaga) e já estão nas despesas acima. Como a depreciação,
  // conta na Fazenda e no Consolidado, para não descontar duas vezes.
  const folha=sector==='Gado'?0:(STATE.workLogs||[]).filter(w=>w.paid&&!w.lancada&&dataLocal(w.date).getFullYear()===year)
    .reduce((s,w)=>s+(w.value||w.amount||0),0);

  const depreciacao=sector==='Gado'?0:depreciationForYear(year);
  const ebitda=lucroBruto-despOper-folha;
  const lucroOper=ebitda-depreciacao;
  const lucroLiquido=lucroOper-despFin;

  // Detalhamento por categoria
  const detail=(cats)=>{
    const m={};
    desp.filter(f=>cats?cats.includes(f.category):true).forEach(f=>{m[f.category]=(m[f.category]||0)+(f.value||0);});
    return Object.entries(m).sort((a,b)=>b[1]-a[1]);
  };
  const receitaDetail={};
  all.filter(f=>f.kind==='Receita').forEach(f=>{receitaDetail[f.category]=(receitaDetail[f.category]||0)+(f.value||0);});

  return {receitaBruta,deducoes,funrural,receitaLiquida,cpv,lucroBruto,despOper,folha,ebitda,
    depreciacao,lucroOper,despFin,lucroLiquido,
    cpvDetail:detail(CPV_CATEGORIES),
    operDetail:detail().filter(([c])=>!CPV_CATEGORIES.includes(c)&&!FIN_EXPENSE_CATEGORIES.includes(c)),
    receitaDetail:Object.entries(receitaDetail).sort((a,b)=>b[1]-a[1])};
}

function renderDRE() {
  $('topbar-actions').innerHTML=`<button class="btn btn-primary" onclick="printDRE()">${ic('print',15)} Imprimir / PDF</button>`;
  const d=buildDRE(dreYear,dreSector);
  const prev=buildDRE(dreYear-1,dreSector);
  const years=[...new Set((STATE.financial||[]).map(f=>dataLocal(f.date).getFullYear()))].sort((a,b)=>b-a);
  if(!years.includes(dreYear)) years.unshift(dreYear);

  const varPct=(cur,old)=>{if(!old)return null;return ((cur-old)/Math.abs(old))*100;};
  const row=(label,value,opts={})=>{
    const {bold,big,color,indent,neg,prevVal}=opts;
    const v=varPct(value,prevVal);
    return `<tr style="${bold?'font-weight:700;':''}${big?'background:var(--bg);':''}">
      <td style="padding:${big?'12px':'8px'} 14px;${indent?'padding-left:34px;':''}font-size:${big?'14px':'13px'};${color?`color:${color};`:''}">${label}</td>
      <td style="text-align:right;padding:${big?'12px':'8px'} 14px;font-size:${big?'15px':'13px'};${color?`color:${color};`:''}white-space:nowrap">
        ${neg&&value>0?'(':''}${fmt(value)}${neg&&value>0?')':''}
      </td>
      <td style="text-align:right;padding:8px 14px;font-size:11px;color:var(--muted);white-space:nowrap">
        ${v===null?'—':Math.abs(v)<0.5?'igual':`${v>0?'▲':'▼'} ${Math.abs(v).pt(0)}%`}
      </td>
    </tr>`;
  };

  $('content').innerHTML=`
    <div class="flex gap-8 mb-16 items-center" style="flex-wrap:wrap">
      <div class="filter-pills">
        ${years.slice(0,5).map(y=>`<button class="pill${dreYear===y?' active':''}" onclick="setDRE('year',${y})">${y}</button>`).join('')}
      </div>
      <div style="width:1px;height:22px;background:var(--border)"></div>
      <div class="filter-pills">
        ${[['Todos','Consolidado'],['Gado',''+ic('cow',16)+' Gado'],['Fazenda',''+ic('farm',16)+' Fazenda']].map(([v,l])=>`<button class="pill${dreSector===v?' active':''}" onclick="setDRE('sector',${jsAttr(v)})">${l}</button>`).join('')}
      </div>
      <span class="text-xs text-muted" style="margin-left:auto">Comparativo com ${dreYear-1}</span>
    </div>

    <div class="card mb-20" style="background:linear-gradient(135deg,${d.lucroLiquido>=0?'#1a3a2b':'#3d1515'},#19241f);border-color:${d.lucroLiquido>=0?'#4a9e6e44':'#e0525244'}">
      <div class="flex items-center justify-between">
        <div>
          <div class="label">Resultado do Exercício ${dreYear} — ${dreSector==='Todos'?'Consolidado':dreSector}</div>
          <div style="font-family:var(--font-head);font-size:40px;font-weight:700;color:${d.lucroLiquido>=0?'var(--accent)':'var(--danger)'};line-height:1.1">${fmt(d.lucroLiquido)}</div>
          <div class="text-sm text-muted mt-6">
            Margem líquida: ${d.receitaBruta>0?((d.lucroLiquido/d.receitaBruta)*100).pt(1):'0'}%
            · EBITDA: ${fmt(d.ebitda)}
          </div>
        </div>
        <div style="font-size:48px">${d.lucroLiquido>=0?''+ic('chart',16)+'':''+ic('trendDown',16)+''}</div>
      </div>
    </div>

    <div class="card" style="padding:0;overflow:hidden" id="dre-table">
      <div style="padding:16px 20px;border-bottom:1px solid var(--border)" class="flex justify-between items-center">
        <div class="section-title" style="font-size:15px">${ic('clipboard',16)} Demonstração do Resultado do Exercício</div>
        <span class="text-xs text-muted">Valores em R$</span>
      </div>
      <table style="width:100%">
        <tbody>
          ${row('RECEITA BRUTA',d.receitaBruta,{bold:true,big:true,color:'var(--accent)',prevVal:prev.receitaBruta})}
          ${d.receitaDetail.map(([c,v])=>row(escHtml(c),v,{indent:true,prevVal:null})).join('')}
          ${row('(−) Deduções: Funrural e Senar',d.deducoes,{color:'var(--danger)',neg:true,prevVal:prev.deducoes})}
          ${row('= RECEITA LÍQUIDA',d.receitaLiquida,{bold:true,big:true,prevVal:prev.receitaLiquida})}
          ${row('(−) CPV — Custo dos Produtos Vendidos',d.cpv,{color:'var(--danger)',neg:true,prevVal:prev.cpv})}
          ${d.cpvDetail.map(([c,v])=>row(escHtml(c),v,{indent:true})).join('')}
          ${row('= LUCRO BRUTO',d.lucroBruto,{bold:true,big:true,color:d.lucroBruto>=0?'var(--accent)':'var(--danger)',prevVal:prev.lucroBruto})}
          ${row('(−) Despesas Operacionais',d.despOper,{color:'var(--danger)',neg:true,prevVal:prev.despOper})}
          ${d.operDetail.map(([c,v])=>row(escHtml(c),v,{indent:true})).join('')}
          ${d.folha>0?row('(−) Diárias pagas (Funcionários)',d.folha,{color:'var(--danger)',neg:true,prevVal:prev.folha}):''}
          ${row('= EBITDA',d.ebitda,{bold:true,big:true,color:d.ebitda>=0?'var(--accent)':'var(--danger)',prevVal:prev.ebitda})}
          ${row('(−) Depreciação',d.depreciacao,{color:'var(--warn)',neg:true,prevVal:prev.depreciacao})}
          ${row('= LUCRO OPERACIONAL',d.lucroOper,{bold:true,big:true,prevVal:prev.lucroOper})}
          ${row('(−) Despesas Financeiras',d.despFin,{color:'var(--danger)',neg:true,prevVal:prev.despFin})}
          ${row('= LUCRO LÍQUIDO DO EXERCÍCIO',d.lucroLiquido,{bold:true,big:true,color:d.lucroLiquido>=0?'var(--accent)':'var(--danger)',prevVal:prev.lucroLiquido})}
        </tbody>
      </table>
    </div>

    <div class="grid-3 gap-16 mt-20">
      <div class="card"><div class="label">Margem bruta</div><div style="font-size:24px;font-weight:700;color:var(--accent)">${d.receitaLiquida>0?((d.lucroBruto/d.receitaLiquida)*100).pt(1):'0'}%</div></div>
      <div class="card"><div class="label">Margem EBITDA</div><div style="font-size:24px;font-weight:700;color:var(--info)">${d.receitaBruta>0?((d.ebitda/d.receitaBruta)*100).pt(1):'0'}%</div></div>
      <div class="card"><div class="label">Margem líquida</div><div style="font-size:24px;font-weight:700;color:${d.lucroLiquido>=0?'var(--accent)':'var(--danger)'}">${d.receitaBruta>0?((d.lucroLiquido/d.receitaBruta)*100).pt(1):'0'}%</div></div>
    </div>`;
}

window.setDRE=function(k,v){if(k==='year')dreYear=v;else dreSector=v;renderDRE();};

window.printDRE=function(){
  const d=buildDRE(dreYear,dreSector);
  const p=STATE.farmProfile||{};
  const line=(l,v,b,ind)=>`<tr${b?' style="font-weight:700;background:#f0f0f0"':''}>
    <td style="padding:7px 10px;border-bottom:1px solid #ddd;${ind?'padding-left:30px;':''}">${l}</td>
    <td style="padding:7px 10px;border-bottom:1px solid #ddd;text-align:right">${fmt(v)}</td></tr>`;
  const html=`<html><head><title>DRE ${dreYear}</title><style>
    body{font-family:Arial,sans-serif;padding:30px;color:#000}
    h1{font-size:20px}table{width:100%;border-collapse:collapse;margin-top:16px}
    .hd{border-bottom:3px solid #4a9e6e;padding-bottom:10px;margin-bottom:6px}
    .sub{color:#666;font-size:12px}</style></head><body>
    <div class="hd"><h1>Demonstração do Resultado do Exercício — ${dreYear}</h1>
    <div class="sub">${escHtml(p.farmName||'Fazenda')} · ${dreSector==='Todos'?'Consolidado':dreSector} · Emitido em ${new Date().toLocaleString('pt-BR')}</div></div>
    <table>
      ${line('RECEITA BRUTA',d.receitaBruta,true)}
      ${d.receitaDetail.map(([c,v])=>line(c,v,false,true)).join('')}
      ${line('(−) Deduções (Funrural e Senar)',d.deducoes)}
      ${line('= RECEITA LÍQUIDA',d.receitaLiquida,true)}
      ${line('(−) CPV',d.cpv)}
      ${d.cpvDetail.map(([c,v])=>line(c,v,false,true)).join('')}
      ${line('= LUCRO BRUTO',d.lucroBruto,true)}
      ${line('(−) Despesas Operacionais',d.despOper)}
      ${d.operDetail.map(([c,v])=>line(c,v,false,true)).join('')}
      ${d.folha>0?line('(−) Diárias pagas (Funcionários)',d.folha):''}
      ${line('= EBITDA',d.ebitda,true)}
      ${line('(−) Depreciação',d.depreciacao)}
      ${line('= LUCRO OPERACIONAL',d.lucroOper,true)}
      ${line('(−) Despesas Financeiras',d.despFin)}
      ${line('= LUCRO LÍQUIDO',d.lucroLiquido,true)}
    </table>
    <p style="margin-top:24px;font-size:11px;color:#888">Documento gerencial gerado pelo GadoControl. Não substitui a escrituração contábil oficial.</p>
    </body></html>`;
  abrirFolha(html);
};

// ══════════════════════════════════════════════════════════════════════════════
// ── CONTAS A PAGAR / RECEBER ───────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
let payFilter='Todos';

function renderPayables() {
  $('topbar-actions').innerHTML=`
    <button class="btn btn-secondary" onclick="showReadInvoice()">${ic('invoice',16)} Ler nota fiscal</button>
    <button class="btn btn-secondary" onclick="showPayableForm('Receber')">${ic('download',16)} A Receber</button>
    <button class="btn btn-primary" onclick="showPayableForm('Pagar')">${ic('upload',16)} A Pagar</button>`;
  const today=new Date(); today.setHours(0,0,0,0);
  const list=(STATE.payables||[]).map(p=>{
    const due=dataLocal(p.dueDate);
    const days=Math.round((due-today)/86400000);
    return {...p,days,overdue:!p.paid&&days<0};
  }).filter(p=>payFilter==='Todos'||(payFilter==='Pendente'?!p.paid:payFilter==='Pago'?p.paid:p.kind===payFilter))
    .sort((a,b)=>dataLocal(a.dueDate)-dataLocal(b.dueDate));

  const all=(STATE.payables||[]);
  const aPagar=all.filter(p=>p.kind==='Pagar'&&!p.paid).reduce((s,p)=>s+(p.value||0),0);
  const aReceber=all.filter(p=>p.kind==='Receber'&&!p.paid).reduce((s,p)=>s+(p.value||0),0);
  const vencidas=all.filter(p=>!p.paid&&dataLocal(p.dueDate)<today).length;

  $('content').innerHTML=`
    <div class="grid-4 mb-20">
      <div class="card stat-card" style="border-color:#e0525233"><div class="stat-number text-danger" style="font-size:22px">${fmt(aPagar)}</div><div class="stat-label">Total a pagar</div></div>
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-accent" style="font-size:22px">${fmt(aReceber)}</div><div class="stat-label">Total a receber</div></div>
      <div class="card stat-card" style="border-color:${aReceber-aPagar>=0?'#4a9e6e33':'#e0525233'}"><div class="stat-number" style="font-size:22px;color:${aReceber-aPagar>=0?'var(--accent)':'var(--danger)'}">${fmt(aReceber-aPagar)}</div><div class="stat-label">Saldo previsto</div></div>
      <div class="card stat-card" style="border-color:#e6a81733"><div class="stat-number text-warn">${vencidas}</div><div class="stat-label">Vencidas</div></div>
    </div>

    <div class="filter-pills mb-16">
      ${['Todos','Pendente','Pago','Pagar','Receber'].map(f=>`<button class="pill${payFilter===f?' active':''}" onclick="setPayFilter(${jsAttr(f)})">${f==='Pagar'?''+ic('upload',16)+' A pagar':f==='Receber'?''+ic('download',16)+' A receber':f}</button>`).join('')}
    </div>

    <div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap"><table>
        <thead><tr><th>Tipo</th><th>Descrição</th><th>Pessoa/Empresa</th><th>Vencimento</th><th style="text-align:right">Valor</th><th>Status</th><th></th></tr></thead>
        <tbody>
          ${list.length===0?`<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--muted)">Nenhuma conta cadastrada</td></tr>`:''}
          ${list.map(p=>`<tr style="${p.overdue?'background:#3d151533':''}">
            <td><span class="chip" style="background:${p.kind==='Receber'?'var(--accent-dim)':'var(--danger-dim)'};color:${p.kind==='Receber'?'var(--accent)':'var(--danger)'}">${p.kind==='Receber'?''+ic('download',16)+'':''+ic('upload',16)+''} ${escHtml(p.kind)}</span></td>
            <td style="font-size:13px;font-weight:500">${escHtml(p.description)}${p.notes?`<div class="text-xs text-muted">${escHtml(p.notes)}</div>`:''}</td>
            <td style="font-size:12px">${escHtml(p.person||'—')}</td>
            <td style="font-size:12px;white-space:nowrap">${fmtDate(p.dueDate)}
              ${!p.paid?`<div class="text-xs" style="color:${p.days<0?'var(--danger)':p.days<=7?'var(--warn)':'var(--muted)'}">${p.days<0?`atrasada ${nDias(Math.abs(p.days))}`:p.days===0?'vence hoje':p.days===1?'vence amanhã':`em ${p.days} dias`}</div>`:''}</td>
            <td style="text-align:right;font-weight:700;white-space:nowrap;color:${p.kind==='Receber'?'var(--accent)':'var(--danger)'}">${fmt(p.value)}</td>
            <td>${p.paid?`<span class="chip" style="background:var(--accent-dim);color:var(--accent)">${ic('check',16)} Quitado</span>`
                        :p.overdue?`<span class="chip" style="background:var(--danger-dim);color:var(--danger)">${ic('dotRed',16)} Vencida</span>`
                        :`<span class="chip" style="background:var(--warn-dim);color:var(--warn)">⏳ Pendente</span>`}</td>
            <td><div class="flex gap-4">
              ${!p.paid?`<button class="btn-icon" title="Marcar como quitada" onclick="payNow(${jsAttr(p.id)})">${ic('check',16)}</button>`:''}
              ${p.paid?`<button class="btn-icon" title="Reabrir: volta a ficar pendente" onclick="reabrirConta(${jsAttr(p.id)})">${ic('refresh',16)}</button>`:btEditar(`showPayableForm(${jsAttr(p.kind)},${jsAttr(p.id)})`)}
              <button class="btn-icon" title="Excluir" onclick="delPayable(${jsAttr(p.id)})">${ic('trash',16)}</button>
            </div></td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </div>`;
}
window.setPayFilter=function(f){payFilter=f;renderPayables();};
// A conta quitada entra sozinha no Financeiro e fica ligada a ele: reabrir ou apagar a conta tira o lançamento.
function lancarConta(p){
  const antiga=(STATE.financial||[]).find(f=>!f.payableId&&p.paidDate&&f.date===p.paidDate&&f.value===p.value&&f.description===p.description&&/^Quitação de conta/.test(f.notes||''));   // quitada antes da 6.5
  STATE.financial=(STATE.financial||[]).filter(f=>f.payableId!==p.id&&f!==antiga);
  if(!p.paid) return;
  const rec=p.kind==='Receber';
  STATE.financial.push({id:uid(),payableId:p.id,kind:rec?'Receita':'Despesa',sector:p.sector||'Fazenda',category:p.category||(rec?'Outras receitas':'Outras despesas'),
    description:p.description,value:p.value,totalValue:p.value,type:rec?'Venda':'Compra',date:p.paidDate,notes:`Quitação de conta${p.person?' — '+p.person:''}`});
}
window.delPayable=function(id){
  const p=(STATE.payables||[]).find(x=>x.id===id); if(!p) return;
  confirmDialog(`Remover <strong>${escHtml(p.description)}</strong> (${fmt(p.value)})?${p.paid?'<br><span style="font-size:12px;color:var(--muted)">O lançamento dela no Financeiro também sai.</span>':''}`,async()=>{
    p.paid=false; lancarConta(p); STATE.payables=STATE.payables.filter(x=>x!==p); Lida.apagouConta(p);
    await saveState();toast('Conta removida.','warn');renderPayables();
  });
};
window.reabrirConta=function(id){
  const p=(STATE.payables||[]).find(x=>x.id===id); if(!p) return;
  confirmDialog(`Reabrir <strong>${escHtml(p.description)}</strong>?<br><span style="font-size:12px;color:var(--muted)">Ela volta a ficar pendente e o lançamento sai do Financeiro.</span>`,async()=>{
    p.paid=false; lancarConta(p); p.paidDate='';
    await saveState();toast('Conta reaberta.','warn');renderPayables();
  });
};
window.payNow=function(id){
  const p=(STATE.payables||[]).find(x=>x.id===id); if(!p) return;
  const rec=p.kind==='Receber';
  openModal(`${ic('check',18)} ${rec?'Conta recebida':'Conta paga'}`,`
    <div class="card card-sm mb-12" style="background:var(--bg)"><div style="font-weight:700">${escHtml(p.description)}</div>
      <div class="text-sm text-muted mt-4">${p.person?escHtml(p.person)+' · ':''}vencimento ${fmtDate(p.dueDate)} · <b>${fmt(p.value)}</b></div></div>
    <div class="form-group"><div class="label">${rec?'Quando recebeu?':'Quando pagou?'}</div><input type="date" id="pg-d" value="${hojeISO()}"></div>
    <div class="text-xs text-muted mt-8">Entra sozinha no Financeiro, com essa data.</div>`,async close=>{
    p.paid=true; p.paidDate=$('pg-d').value; lancarConta(p);
    await saveState();toast(`${rec?'Recebida':'Paga'} e lançada no Financeiro!`);close();renderPayables();
  },{rotulo:rec?'Marcar como recebida':'Marcar como paga'});
};

window.showPayableForm=function(kind,editId){
  const ex=(STATE.payables||[]).find(p=>p.id===editId);
  const sector='Gado';
  const k=kind==='Receber'?'Receita':'Despesa';
  const cats=FIN_CATEGORIES[sector][k]||[];
  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Setor</div>
        <select id="pa-sector" onchange="updatePayCats(${jsAttr(kind)})">
          <option value="Gado">${ic('cow',16)} Gado</option><option value="Fazenda">${ic('farm',16)} Fazenda</option>
        </select>
      </div>
      <div class="form-group"><div class="label">Categoria</div>
        <select id="pa-cat">${cats.map(c=>`<option>${c}</option>`).join('')}</select>
      </div>
    </div>
    <div class="form-group mb-12"><div class="label">Descrição *</div>
      <input id="pa-desc" placeholder="${kind==='Receber'?'Ex: Venda de 10 bois — frigorífico':'Ex: Ração — Casa Agropecuária'}">
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Valor (R$) *</div><input type="number" id="pa-val" placeholder="0,00" step="0.01"></div>
      <div class="form-group"><div class="label">Vencimento *</div><input type="date" id="pa-due" value="${new Date().isoLocal()}"></div>
    </div>
    <div class="form-group mb-12"><div class="label">${kind==='Receber'?'Cliente/Comprador':'Fornecedor'}</div>
      <input id="pa-person" placeholder="Nome da pessoa ou empresa">
    </div>
    <div class="form-group"><div class="label">Observações</div><textarea id="pa-notes" rows="2"></textarea></div>`;

  openModal(`${ic(kind==='Receber'?'download':'upload',16)} ${ex?'Editar':'Nova'} Conta a ${kind}`,body,async close=>{
    const desc=$('pa-desc').value.trim(), val=parseFloat($('pa-val').value);
    if(!desc){toast('Descrição obrigatória!','error');return;}
    if(!val||val<=0){toast('Informe um valor válido!','error');return;}
    guardarEm('payables',ex,{kind,sector:$('pa-sector').value,category:$('pa-cat').value,
      description:desc,value:val,dueDate:$('pa-due').value,person:$('pa-person').value.trim(),
      notes:$('pa-notes').value.trim(),paid:false,paidDate:''});
    await saveState();toast(ex?'Conta corrigida!':'Conta cadastrada!');close();renderPayables();
  });
  if(ex) preencher({'pa-sector':ex.sector});
  updatePayCats(kind);
  if(ex) preencher({'pa-cat':ex.category,'pa-desc':ex.description,'pa-val':ex.value,'pa-due':ex.dueDate,'pa-person':ex.person,'pa-notes':ex.notes});
};

window.updatePayCats=function(kind){
  const sector=$('pa-sector')?.value, sel=$('pa-cat');
  if(!sector||!sel) return;
  const k=kind==='Receber'?'Receita':'Despesa';
  sel.innerHTML=(FIN_CATEGORIES[sector]?.[k]||[]).map(c=>`<option>${c}</option>`).join('');
};

// ══════════════════════════════════════════════════════════════════════════════
// ── FLUXO DE CAIXA PROJETADO ───────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderCashFlow() {
  $('topbar-actions').innerHTML='';
  const today=new Date(); today.setHours(0,0,0,0);
  const monthNames=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

  // Saldo atual = tudo que já foi realizado
  const realizado=(STATE.financial||[]).map(normalizeFinRecord);
  const saldoAtual=realizado.reduce((s,f)=>s+(f.kind==='Receita'?(f.value||0):-(f.value||0)),0);

  // Projeção 6 meses à frente com contas em aberto
  const pend=(STATE.payables||[]).filter(p=>!p.paid);
  const months=[];
  let running=saldoAtual;
  for(let i=0;i<6;i++){
    const d=new Date(today.getFullYear(),today.getMonth()+i,1);
    const mEnd=new Date(d.getFullYear(),d.getMonth()+1,0);
    const inMonth=pend.filter(p=>{const dd=dataLocal(p.dueDate);return (i===0||dd>=d)&&dd<=mEnd;});   // conta atrasada ainda vai ser paga: entra no mês de agora
    const entradas=inMonth.filter(p=>p.kind==='Receber').reduce((s,p)=>s+(p.value||0),0);
    const saidas=inMonth.filter(p=>p.kind==='Pagar').reduce((s,p)=>s+(p.value||0),0);
    running+=entradas-saidas;
    months.push({label:`${monthNames[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`,entradas,saidas,saldo:running,items:inMonth});
  }
  const maxVal=Math.max(...months.map(m=>Math.max(m.entradas,m.saidas)),1);
  const atrasadas=pend.filter(p=>dataLocal(p.dueDate)<today);

  $('content').innerHTML=`
    <div class="grid-3 mb-20">
      <div class="card stat-card" style="border-color:${saldoAtual>=0?'#4a9e6e33':'#e0525233'}">
        <div class="stat-number" style="font-size:22px;color:${saldoAtual>=0?'var(--accent)':'var(--danger)'}">${fmt(saldoAtual)}</div>
        <div class="stat-label">Saldo realizado hoje</div>
      </div>
      <div class="card stat-card" style="border-color:#3d8fe033">
        <div class="stat-number text-info" style="font-size:22px">${fmt(months[months.length-1]?.saldo||0)}</div>
        <div class="stat-label">Projeção em 6 meses</div>
      </div>
      <div class="card stat-card" style="border-color:#e0525233">
        <div class="stat-number text-danger" style="font-size:22px">${atrasadas.length}</div>
        <div class="stat-label">Contas atrasadas</div>
      </div>
    </div>

    <div class="card mb-20">
      <div class="section-title mb-16">${ic('chart',16)} Projeção de caixa — próximos 6 meses</div>
      <div style="display:flex;align-items:flex-end;gap:10px;height:190px;padding-top:20px">
        ${months.map((m,i)=>`
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end">
            <div style="font-size:10px;color:${m.saldo>=0?'var(--accent)':'var(--danger)'};font-weight:600;margin-bottom:4px">${(m.saldo/1000).pt(0)}k</div>
            <div style="display:flex;gap:3px;align-items:flex-end;width:100%;height:130px">
              <div class="coluna" title="Entradas ${fmt(m.entradas)}" style="--i:${i};flex:1;background:linear-gradient(180deg,#5cbf86,#2d6b4a);border-radius:3px 3px 0 0;height:${(m.entradas/maxVal)*100}%;min-height:${m.entradas>0?3:0}px"></div>
              <div class="coluna" title="Saídas ${fmt(m.saidas)}" style="--i:${i};flex:1;background:linear-gradient(180deg,#e05252,#8a2a2a);border-radius:3px 3px 0 0;height:${(m.saidas/maxVal)*100}%;min-height:${m.saidas>0?3:0}px"></div>
            </div>
            <div style="font-size:10px;color:var(--muted);margin-top:6px">${escHtml(m.label)}</div>
          </div>`).join('')}
      </div>
      <div class="flex gap-16 mt-12" style="justify-content:center">
        <span style="font-size:12px"><span style="display:inline-block;width:10px;height:10px;background:#5cbf86;border-radius:2px;margin-right:5px"></span>Entradas previstas</span>
        <span style="font-size:12px"><span style="display:inline-block;width:10px;height:10px;background:#e05252;border-radius:2px;margin-right:5px"></span>Saídas previstas</span>
      </div>
    </div>

    <div class="card" style="padding:0;overflow:hidden">
      <div style="padding:16px 20px;border-bottom:1px solid var(--border)" class="section-title" style="font-size:15px">${ic('calendar',16)} Detalhamento mensal</div>
      <table>
        <thead><tr><th>Mês</th><th style="text-align:right">Entradas</th><th style="text-align:right">Saídas</th><th style="text-align:right">Resultado</th><th style="text-align:right">Saldo acumulado</th></tr></thead>
        <tbody>
          ${months.map(m=>`<tr>
            <td style="font-weight:600">${escHtml(m.label)}</td>
            <td style="text-align:right;color:var(--accent)">${m.entradas?fmt(m.entradas):'—'}</td>
            <td style="text-align:right;color:var(--danger)">${m.saidas?fmt(m.saidas):'—'}</td>
            <td style="text-align:right;font-weight:600;color:${m.entradas-m.saidas>=0?'var(--accent)':'var(--danger)'}">${fmt(m.entradas-m.saidas)}</td>
            <td style="text-align:right;font-weight:700;color:${m.saldo>=0?'var(--accent)':'var(--danger)'}">${fmt(m.saldo)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>

    ${months.some(m=>m.saldo<0)?`<div class="alert-bar mt-16" style="background:var(--danger-dim);border:1px solid #e0525244">
      <span class="alert-icon">${ic('warning',16)}</span>
      <div class="text-xs" style="color:var(--danger)">Atenção: a projeção indica saldo negativo em algum mês. Considere antecipar recebimentos ou renegociar prazos.</div>
    </div>`:''}`;
}

// ══════════════════════════════════════════════════════════════════════════════
// ── DECLARAÇÃO DE REBANHO (GEDAVE / Defesa Agropecuária) ───────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Faixas etárias oficiais usadas na declaração estadual
const GEDAVE_BANDS = [
  {label:'0-2 meses',   min:0,  max:2},
  {label:'3-8 meses',   min:3,  max:8},
  {label:'9-12 meses',  min:9,  max:12},
  {label:'13-24 meses', min:13, max:24},
  {label:'25-36 meses', min:25, max:36},
  {label:'Acima de 36 meses', min:37, max:9999},
];

function buildGedaveTable() {
  const active=STATE.animals.filter(a=>a.status==='Ativo');
  const grid=GEDAVE_BANDS.map(b=>({...b,M:0,F:0,animals:[]}));
  let semData=0;
  active.forEach(a=>{
    const age=calcAgeMonths(a.birthDate);
    if(age===null){semData++;return;}
    const band=grid.find(b=>age>=b.min&&age<=b.max);
    if(!band) return;
    if(a.sex==='M') band.M++; else band.F++;
    band.animals.push(a);
  });
  const totM=grid.reduce((s,b)=>s+b.M,0);
  const totF=grid.reduce((s,b)=>s+b.F,0);
  return {grid,totM,totF,total:totM+totF,semData};
}

function renderGedave() {
  $('topbar-actions').innerHTML=`
    <button class="btn btn-secondary" onclick="showFarmProfileForm()">${ic('farm',16)} Dados da propriedade</button>
    <button class="btn btn-primary" onclick="printGedave()">${ic('print',16)} Gerar Declaração</button>`;
  const t=buildGedaveTable();
  const p=STATE.farmProfile||{};
  const other=(STATE.otherAnimals||[]).filter(o=>o.status==='Ativo');
  const bySpecies={};
  other.forEach(o=>{bySpecies[o.species]=(bySpecies[o.species]||0)+1;});

  $('content').innerHTML=`
    <div class="alert-bar mb-16" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('clipboard',16)}</span>
      <div class="text-xs" style="color:var(--info)">
        Os números abaixo são calculados automaticamente pelas <strong>datas de nascimento</strong> cadastradas,
        nas mesmas faixas etárias exigidas pela Defesa Agropecuária (GEDAVE).
        Confira antes de transcrever para o sistema oficial.
      </div>
    </div>

    ${t.semData>0?`<div class="alert-bar mb-16" style="background:var(--warn-dim);border:1px solid #e6a81744">
      <span class="alert-icon">${ic('warning',16)}</span>
      <div class="text-xs" style="color:var(--warn)"><strong>${qtos(t.semData,'animal','animais')} sem data de nascimento</strong> não ${t.semData===1?'entrou':'entraram'} na contagem por faixa etária. Cadastre a data para incluir na declaração.</div>
    </div>`:''}

    <!-- Dados da propriedade -->
    <div class="card mb-20">
      <div class="flex justify-between items-center mb-12">
        <div class="section-title" style="font-size:15px">${ic('farm',16)} Dados da Propriedade</div>
        <button class="btn-ghost btn-sm" onclick="showFarmProfileForm()">${ic('edit',16)} Editar</button>
      </div>
      <div class="grid-3 gap-10">
        ${[['Produtor',escHtml(p.producerName)],['CPF/CNPJ',escHtml(p.cpfCnpj)],['Propriedade',escHtml(p.farmName)],
           ['Código da propriedade',escHtml(p.propertyCode)],['Município',p.city?`${escHtml(p.city)} / ${escHtml(p.state||'')}`:''],['Bairro',escHtml(p.district)],
           ['Área total (ha)',p.totalArea],['Área da atividade (ha)',p.activityArea],['Telefone',escHtml(p.phone)]
          ].map(([k,v])=>`<div><div class="label">${k}</div><div style="font-size:13px;font-weight:500;margin-top:2px">${v||'—'}</div></div>`).join('')}
      </div>
    </div>

    <!-- Tabela do rebanho -->
    <div class="card mb-20" style="padding:0;overflow:hidden">
      <div style="padding:16px 20px;border-bottom:1px solid var(--border)" class="section-title" style="font-size:15px">${ic('cow',16)} Rebanho Bovino por Faixa Etária</div>
      <div class="table-wrap">
        <table style="text-align:center">
          <thead>
            <tr>
              <th rowspan="2" style="text-align:left;vertical-align:bottom">Faixa Etária</th>
              ${GEDAVE_BANDS.map(b=>`<th colspan="2" style="text-align:center;border-left:1px solid var(--border)">${escHtml(b.label)}</th>`).join('')}
              <th colspan="2" style="text-align:center;border-left:2px solid var(--accent)">Subtotal</th>
              <th rowspan="2" style="text-align:center;vertical-align:bottom;border-left:2px solid var(--accent)">Total<br>Geral</th>
            </tr>
            <tr>
              ${GEDAVE_BANDS.map(()=>`<th style="text-align:center;border-left:1px solid var(--border)">M</th><th style="text-align:center">F</th>`).join('')}
              <th style="text-align:center;border-left:2px solid var(--accent)">M</th><th style="text-align:center">F</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:left;font-weight:600">Saldo:</td>
              ${t.grid.map(b=>`
                <td style="border-left:1px solid var(--border);font-weight:600;${b.M?'color:'+corSexo('M'):'color:var(--dim)'}">${escHtml(b.M)}</td>
                <td style="font-weight:600;${b.F?'color:'+corSexo('F'):'color:var(--dim)'}">${escHtml(b.F)}</td>`).join('')}
              <td style="border-left:2px solid var(--accent);font-weight:700;color:${corSexo('M')}">${escHtml(t.totM)}</td>
              <td style="font-weight:700;color:${corSexo('F')}">${escHtml(t.totF)}</td>
              <td style="border-left:2px solid var(--accent);font-weight:800;font-size:16px;color:var(--accent)">${escHtml(t.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Detalhamento por faixa -->
    <div class="grid-3 gap-16 mb-20">
      ${t.grid.map(b=>`
        <div class="card">
          <div class="flex justify-between items-center mb-8">
            <div style="font-weight:700;font-size:13px">${escHtml(b.label)}</div>
            <span class="chip" style="background:var(--accent-dim);color:var(--accent)">${b.M+b.F}</span>
          </div>
          <div class="flex gap-12 mb-8">
            <span style="font-size:12px">${ic('male',16)} Machos: <strong style="color:${corSexo('M')}">${escHtml(b.M)}</strong></span>
            <span style="font-size:12px">${ic('female',16)} Fêmeas: <strong style="color:${corSexo('F')}">${escHtml(b.F)}</strong></span>
          </div>
          ${b.animals.length?`<div style="max-height:90px;overflow-y:auto;font-size:11px;color:var(--muted)">
            ${b.animals.slice(0,12).map(a=>`<div>${a.sex==='M'?''+ic('male',16)+'':''+ic('female',16)+''} ${escHtml(a.name||numAnimal(a))} <span style="opacity:.9">#${escHtml(numAnimal(a))}</span></div>`).join('')}
            ${b.animals.length>12?`<div style="opacity:.9">+${b.animals.length-12} mais…</div>`:''}
          </div>`:'<div class="text-xs text-muted">Nenhum animal nesta faixa</div>'}
        </div>`).join('')}
    </div>

    ${Object.keys(bySpecies).length?`
    <div class="card">
      <div class="section-title mb-12" style="font-size:15px">${ic('paw',16)} Outras espécies (para declarações complementares)</div>
      <div class="grid-4 gap-12">
        ${Object.entries(bySpecies).map(([sp,n])=>`
          <div style="text-align:center;padding:12px;background:var(--bg);border-radius:10px">
            <div style="font-size:26px">${SPECIES_CONFIG[sp]?.emoji||''+ic('paw',16)+''}</div>
            <div style="font-size:20px;font-weight:700;color:${escHtml(SPECIES_CONFIG[sp]?.color||'#888')}">${n}</div>
            <div class="text-xs text-muted">${sp}</div>
          </div>`).join('')}
      </div>
    </div>`:''}`;
}

window.printGedave=function(){
  const t=buildGedaveTable();
  const p=STATE.farmProfile||{};
  const now=new Date();
  const cell=(v,extra='')=>`<td style="border:1px solid #000;text-align:center;padding:5px;font-size:11px;${extra}">${v}</td>`;
  const html=`<html><head><title>Declaração de Rebanho</title><style>
    body{font-family:Arial,sans-serif;padding:24px;color:#000;font-size:12px}
    table{border-collapse:collapse}
    .box{border:1px solid #000;margin-bottom:2px}
    .box .lbl{font-size:7px;text-transform:uppercase;color:#333;padding:1px 4px}
    .box .val{font-size:12px;padding:0 4px 3px;font-weight:500}
    .sec{background:#e8e8e8;font-size:8px;font-weight:700;padding:2px 4px;border:1px solid #000;text-transform:uppercase}
    .hdr{font-size:9px;font-weight:700;margin-bottom:8px}
    .title{font-size:11px;font-weight:700;margin:10px 0 6px}
    .flex{display:flex}.flex>div{flex:1}
    </style></head><body>
    <div class="hdr">
      ${escHtml(p.farmName||'PROPRIEDADE RURAL')}${p.city?` — ${escHtml(p.city)}${p.state?'/'+escHtml(p.state):''}`:''}<br>
      <span style="font-weight:400">Folha de conferência do produtor, para preencher a declaração no sistema do órgão de defesa do seu estado. Não é documento oficial.</span>
    </div>
    <div class="title">DECLARAÇÃO DO REBANHO — Emitida em ${now.toLocaleDateString('pt-BR')}</div>

    <div class="sec">Produtor Principal da Atividade Produtiva</div>
    <div class="flex">
      <div class="box"><div class="lbl">CPF/CNPJ</div><div class="val">${escHtml(p.cpfCnpj||'—')}</div></div>
      <div class="box"><div class="lbl">RG</div><div class="val">${escHtml(p.rg||'—')}</div></div>
      <div class="box" style="flex:2"><div class="lbl">Nome</div><div class="val">${escHtml(p.producerName||'—')}</div></div>
    </div>
    <div class="flex">
      <div class="box"><div class="lbl">Endereço contato</div><div class="val">${escHtml(p.farmName||'—')}</div></div>
      <div class="box"><div class="lbl">Bairro</div><div class="val">${escHtml(p.district||'—')}</div></div>
      <div class="box"><div class="lbl">Município</div><div class="val">${escHtml(p.city||'—')}</div></div>
      <div class="box" style="flex:0 0 60px"><div class="lbl">UF</div><div class="val">${escHtml(p.state||'—')}</div></div>
    </div>
    <div class="flex">
      <div class="box"><div class="lbl">CEP</div><div class="val">${escHtml(p.zip||'—')}</div></div>
      <div class="box"><div class="lbl">Telefone</div><div class="val">${escHtml(p.phone||'—')}</div></div>
      <div class="box"><div class="lbl">E-mail</div><div class="val">${escHtml(p.email||'—')}</div></div>
    </div>

    <div class="sec" style="margin-top:6px">Propriedade</div>
    <div class="flex">
      <div class="box" style="flex:2"><div class="lbl">Proprietário principal (CPF/CNPJ)</div><div class="val">${escHtml(p.producerName||'')} ${p.cpf?`(${escHtml(p.cpf)})`:''}</div></div>
      <div class="box"><div class="lbl">NIRF</div><div class="val">${escHtml(p.nirf||'—')}</div></div>
      <div class="box"><div class="lbl">IPTU</div><div class="val">${escHtml(p.iptu||'—')}</div></div>
    </div>
    <div class="flex">
      <div class="box"><div class="lbl">Nome</div><div class="val">${escHtml(p.farmName||'—')}</div></div>
      <div class="box"><div class="lbl">Código</div><div class="val">${escHtml(p.propertyCode||'—')}</div></div>
      <div class="box"><div class="lbl">Endereço</div><div class="val">${escHtml(p.address||'—')}</div></div>
    </div>
    <div class="flex">
      <div class="box"><div class="lbl">Bairro</div><div class="val">${escHtml(p.district||'—')}</div></div>
      <div class="box"><div class="lbl">Município</div><div class="val">${escHtml(p.city||'—')}</div></div>
      <div class="box"><div class="lbl">Área total (ha)</div><div class="val">${escHtml(p.totalArea||'—')}</div></div>
      <div class="box"><div class="lbl">Telefone</div><div class="val">${escHtml(p.phone||'—')}</div></div>
    </div>

    <div class="sec" style="margin-top:6px">Atividade Produtiva</div>
    <div class="flex">
      <div class="box" style="flex:2"><div class="lbl">Descrição</div><div class="val">${escHtml(p.farmName||'—')}</div></div>
      <div class="box"><div class="lbl">Código</div><div class="val">${escHtml(p.activityCode||'—')}</div></div>
      <div class="box"><div class="lbl">Área (ha)</div><div class="val">${escHtml(p.activityArea||'—')}</div></div>
    </div>

    <div class="title" style="margin-top:16px">Rebanho Bovino:</div>
    <table>
      <tr>
        <td rowspan="2" style="border:1px solid #000;padding:4px;font-size:10px;vertical-align:bottom">Faixa Etária:</td>
        ${GEDAVE_BANDS.map(b=>`<td colspan="2" style="border:1px solid #000;text-align:center;padding:3px;font-size:9px">${escHtml(b.label)}</td>`).join('')}
        <td colspan="2" style="border:1px solid #000;text-align:center;padding:3px;font-size:9px">Subtotal</td>
        <td rowspan="2" style="border:1px solid #000;text-align:center;padding:4px;font-size:9px;vertical-align:bottom">Total<br>Geral</td>
      </tr>
      <tr>
        ${GEDAVE_BANDS.map(()=>`${cell('M')}${cell('F')}`).join('')}
        ${cell('M')}${cell('F')}
      </tr>
      <tr>
        <td style="border:1px solid #000;padding:4px;font-size:10px">Saldo:</td>
        ${t.grid.map(b=>`${cell(b.M)}${cell(b.F)}`).join('')}
        ${cell(t.totM,'font-weight:700')}${cell(t.totF,'font-weight:700')}
        ${cell(t.total,'font-weight:700;font-size:13px')}
      </tr>
    </table>

    <div style="margin-top:24px;display:flex;gap:40px">
      <div><div style="font-size:8px;text-transform:uppercase;color:#333">Data da declaração</div><div>${now.toLocaleDateString('pt-BR')}</div></div>
      <div><div style="font-size:8px;text-transform:uppercase;color:#333">Total de animais</div><div>${qtos(t.total,'cabeça','cabeças')}</div></div>
    </div>

    <div style="margin-top:40px;border-top:1px solid #999;padding-top:8px;font-size:9px;color:#666">
      <strong>Documento gerencial gerado pelo GadoControl.</strong><br>
      Este documento serve como apoio para o preenchimento da declaração oficial no sistema GEDAVE
      (http://gedave.defesaagropecuaria.sp.gov.br). Não substitui a declaração oficial.
    </div>
    </body></html>`;
  abrirFolha(html);
};

window.showFarmProfileForm=function(){
  const p=STATE.farmProfile||{};
  const f=(id,label,val,ph='')=>`<div class="form-group"><div class="label">${label}</div><input id="${id}" value="${val||''}" placeholder="${ph}"></div>`;
  const body=`
    <div class="section-title mb-12" style="font-size:14px">${ic('user',16)} Produtor</div>
    <div class="grid-2 gap-12 mb-12">
      ${f('fp-name','Nome completo',escHtml(p.producerName))}
      <div class="form-group"><div class="label">CPF/CNPJ</div><input id="fp-cpfcnpj" value="${escHtml(p.cpfCnpj||'')}" placeholder="Digite só os números" oninput="maskCpfCnpj(this)" maxlength="18"></div>
    </div>
    <div class="grid-2 gap-12 mb-16">
      ${f('fp-rg','RG',escHtml(p.rg))}
      ${f('fp-cpf','CPF pessoa física',escHtml(p.cpf))}
    </div>

    <div class="section-title mb-12" style="font-size:14px">${ic('farm',16)} Propriedade</div>
    <div class="grid-2 gap-12 mb-12">
      ${f('fp-farm','Nome da propriedade',escHtml(p.farmName))}
      ${f('fp-code','Código da propriedade',escHtml(p.propertyCode),'Somente números')}
    </div>
    <div class="grid-2 gap-12 mb-12">
      ${f('fp-actcode','Código da atividade',escHtml(p.activityCode))}
      ${f('fp-address','Endereço',escHtml(p.address))}
    </div>
    <div class="grid-3 gap-12 mb-12">
      ${f('fp-district','Bairro',escHtml(p.district))}
      ${f('fp-city','Município',escHtml(p.city))}
      ${f('fp-state','UF',escHtml(p.state),'SP')}
    </div>
    <div class="grid-3 gap-12 mb-12">
      ${f('fp-zip','CEP',escHtml(p.zip))}
      ${f('fp-phone','Telefone',escHtml(p.phone))}
      ${f('fp-email','E-mail',escHtml(p.email))}
    </div>
    <div class="grid-3 gap-12">
      <div class="form-group"><div class="label">Área total (ha)</div><input type="number" step="0.01" id="fp-area" value="${escHtml(p.totalArea||'')}"></div>
      <div class="form-group"><div class="label">Área da atividade (ha)</div><input type="number" step="0.01" id="fp-actarea" value="${escHtml(p.activityArea||'')}"></div>
      ${f('fp-nirf','NIRF',escHtml(p.nirf))}
    </div>
    <div class="form-group mt-12"><div class="label">Funrural e Senar sobre a venda (%)</div>
      <input type="number" step="0.01" min="0" max="20" id="fp-funrural" value="${escHtml(p.funruralPct??'')}" placeholder="Em branco: ${aliquotaPadrao().pt(2)} (pessoa física)">
      <div class="text-xs text-muted mt-4">Usado na DRE e no simulador de venda, como estimativa. Se você paga outra alíquota, escreva aqui. Confirme com o contador.</div>
    </div>`;

  openModal(`${ic('farm',18)} Dados da Propriedade`,body,async close=>{
    STATE.farmProfile={ ...p,
      producerName:$('fp-name').value.trim(), cpfCnpj:$('fp-cpfcnpj').value.trim(),
      rg:$('fp-rg').value.trim(), cpf:$('fp-cpf').value.trim(),
      farmName:$('fp-farm').value.trim(), propertyCode:$('fp-code').value.trim(),
      activityCode:$('fp-actcode').value.trim(), address:$('fp-address').value.trim(),
      district:$('fp-district').value.trim(), city:$('fp-city').value.trim(),
      state:$('fp-state').value.trim().toUpperCase(), zip:$('fp-zip').value.trim(),
      phone:$('fp-phone').value.trim(), email:$('fp-email').value.trim(),
      totalArea:parseFloat($('fp-area').value)||0, activityArea:parseFloat($('fp-actarea').value)||0,
      nirf:$('fp-nirf').value.trim(), iptu:p.iptu||'',
      funruralPct:$('fp-funrural').value.trim()===''?'':Math.max(0,Math.min(20,parseFloat($('fp-funrural').value)||0)),
    };
    await saveState();toast('Dados da propriedade salvos!');close();renderGedave();
  });
};

// ══════════════════════════════════════════════════════════════════════════════
// ── INDICADORES ZOOTÉCNICOS E ECONÔMICOS ───────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderIndicators() {
  $('topbar-actions').innerHTML='';
  const year=new Date().getFullYear();
  const active=STATE.animals.filter(a=>a.status==='Ativo');
  const {nasc:nascYear,mortes:mortesYear,matrizes,natalidade,mortalidade}=indicesDoAno(year);
  const vendasYear=(STATE.financial||[]).map(normalizeFinRecord)
    .filter(f=>f.kind==='Receita'&&f.sector==='Gado'&&dataLocal(f.date).getFullYear()===year);
  const vendidosQtd=vendasYear.reduce((s,f)=>s+(f.quantity||0),0);

  const desfrute=active.length?(vendidosQtd/(active.length+vendidosQtd))*100:0;

  // Lotação
  const totalUA=uaNosPastos();   // 6.9: a mesma conta da tela Pastos
  const totalHa=(STATE.pastures||[]).reduce((s,p)=>s+(p.area||0),0);
  const lotacao=totalHa?totalUA/totalHa:0;

  // GMD médio
  const pes=pesagensPorAnimal(), gmds=active.map(a=>gmdDe(pes.get(a.id))).filter(v=>v!==null);
  const gmdMedio=gmds.length?gmds.reduce((s,g)=>s+g,0)/gmds.length:0;

  const v=herdValuation(), custoPorArroba=custoDoRebanho().porArroba;
  const precoArroba=currentArrobaPrice();
  const margemArroba=precoArroba-custoPorArroba;

  // Ponto de equilíbrio
  const receitaAno=(STATE.financial||[]).map(normalizeFinRecord)
    .filter(f=>f.kind==='Receita'&&dataLocal(f.date).getFullYear()===year).reduce((s,f)=>s+(f.value||0),0);
  const despesaAno=(STATE.financial||[]).map(normalizeFinRecord)
    .filter(f=>f.kind==='Despesa'&&dataLocal(f.date).getFullYear()===year).reduce((s,f)=>s+(f.value||0),0);
  const arrobasEquilibrio=precoArroba?despesaAno/precoArroba:0;

  const card=(icon,label,value,sub,color,good,ruim)=>`
    <div class="card" style="border-color:${color}33">
      <div class="flex items-center gap-10 mb-8">
        <span style="font-size:22px">${icon}</span>
        <div class="label" style="margin:0">${label}</div>
      </div>
      <div style="font-family:var(--font-head);font-size:28px;font-weight:700;color:${color}">${value}</div>
      <div class="text-xs text-muted mt-4">${sub}</div>
      ${good!==undefined?`<div class="text-xs mt-6" style="color:${good?'var(--accent)':'var(--warn)'}">${good?''+ic('check',16)+' Dentro do esperado':''+ic('warning',16)+' '+(ruim||'Abaixo do ideal')}</div>`:''}
    </div>`;

  $('content').innerHTML=`
    ${Lida.cartaoDasMetas()}
    <div class="section-title mb-12">${ic('cow',16)} Índices Zootécnicos — ${year}</div>
    <div class="grid-4 gap-16 mb-24">
      ${card(''+ic('baby',16)+'','Taxa de natalidade',`${natalidade.pt(1)}%`,`${nascYear} nascido${nascYear===1?'':'s'} vivo${nascYear===1?'':'s'} / ${matrizes} matriz${matrizes===1?'':'es'}`,'#4a9e6e',matrizes?natalidade>=70:undefined)}
      ${card(''+ic('skull',16)+'','Taxa de mortalidade',`${mortalidade.pt(1)}%`,`${mortesYear} bovino${mortesYear===1?'':'s'} no ano`,'#e05252',active.length?mortalidade<=3:undefined,'Acima do ideal')}
      ${card(''+ic('upload',16)+'','Taxa de desfrute',`${desfrute.pt(1)}%`,qtos(vendidosQtd,'animal vendido','animais vendidos'),'#3d8fe0',desfrute>=15)}
      ${card(''+ic('balance',16)+'','GMD médio',gmds.length?`${gmdMedio.pt(3)} kg/dia`:'—',gmds.length?`${gmds.length} ${gmds.length===1?'animal':'animais'} com 2 pesagens ou mais`:'precisa de 2 pesagens do mesmo animal','#f0c060',gmds.length?gmdMedio>=0.5:undefined)}
    </div>

    <div class="section-title mb-12">${ic('grass',16)} Uso da terra</div>
    <div class="grid-4 gap-16 mb-24">
      ${card(''+ic('cow',16)+'','Lotação',`${lotacao.pt(2)} UA/ha`,`${totalUA.pt(1)} UA em ${nf(totalHa)} ha`,'#7ec8a4',totalHa?lotacao<=1.5:undefined,'Acima do ideal')}
      ${card(''+ic('ruler2',16)+'','Área total',`${nf(totalHa)} ha`,`${(STATE.pastures||[]).length} pasto${(STATE.pastures||[]).length===1?'':'s'}`,'#8B7355')}
      ${card(''+ic('cow',16)+'','Rebanho',`${active.length}`,'cabeças ativas','#4a9e6e')}
      ${card(''+ic('money',16)+'','Valor/ha',totalHa?fmt(v.total/totalHa):'—','em rebanho por hectare','#f0c060')}
    </div>

    <div class="section-title mb-12">${ic('cash',16)} Índices Econômicos — ${year}</div>
    <div class="grid-4 gap-16 mb-24">
      ${card(''+ic('tag',16)+'','Custo por arroba',custoPorArroba?fmt(custoPorArroba):'—',custoPorArroba?'gado e fazenda, últimos 12 meses, pelas arrobas do rebanho':'lance as despesas no Financeiro','#e6a817')}
      ${card(''+ic('chart',16)+'','Preço da arroba',precoArroba?fmt(precoArroba):'—','última cotação registrada','#3d8fe0')}
      ${card(''+ic('scissors',16)+'','Margem por arroba',precoArroba&&custoPorArroba?fmt(margemArroba):'—',!custoPorArroba?'falta o custo':!precoArroba?'registre o preço da arroba':margemArroba>=0?'preço menos o custo: sobra por @':'preço menos o custo: falta por @','#4a9e6e',precoArroba&&custoPorArroba?margemArroba>0:undefined)}
      ${card(''+ic('balance',16)+'','Ponto de equilíbrio',`${arrobasEquilibrio.pt(0)} @`,'arrobas p/ cobrir as despesas','#c97b84')}
    </div>

    <div class="card">
      <div class="section-title mb-14">${ic('chartBar',16)} Resumo do ano</div>
      <div class="grid-2 gap-16">
        <div>
          <div class="flex justify-between mb-8"><span class="text-muted text-sm">Receita total</span><strong style="color:var(--accent)">${fmt(receitaAno)}</strong></div>
          <div class="flex justify-between mb-8"><span class="text-muted text-sm">Despesa total</span><strong style="color:var(--danger)">${fmt(despesaAno)}</strong></div>
          <div class="flex justify-between" style="padding-top:8px;border-top:1px solid var(--border)">
            <span style="font-weight:600">Resultado</span>
            <strong style="color:${receitaAno-despesaAno>=0?'var(--accent)':'var(--danger)'};font-size:16px">${fmt(receitaAno-despesaAno)}</strong>
          </div>
        </div>
        <div>
          <div class="flex justify-between mb-8"><span class="text-muted text-sm">Receita por cabeça</span><strong>${fmt(active.length?receitaAno/active.length:0)}</strong></div>
          <div class="flex justify-between mb-8"><span class="text-muted text-sm">Despesa por cabeça</span><strong>${fmt(active.length?despesaAno/active.length:0)}</strong></div>
          <div class="flex justify-between" style="padding-top:8px;border-top:1px solid var(--border)">
            <span style="font-weight:600">Lucro por cabeça</span>
            <strong style="color:${receitaAno-despesaAno>=0?'var(--accent)':'var(--danger)'};font-size:16px">${fmt(active.length?(receitaAno-despesaAno)/active.length:0)}</strong>
          </div>
        </div>
      </div>
    </div>

    <div class="alert-bar mt-16" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('book',18)}</span>
      <div class="text-xs" style="color:var(--info)">
        <strong>Referências de mercado:</strong> natalidade acima de 70% · mortalidade abaixo de 3% ·
        desfrute acima de 15% · GMD acima de 0,5 kg/dia · lotação até 1,5 UA/ha (pasto extensivo).
      </div>
    </div>`;
}

// ══════════════════════════════════════════════════════════════════════════════
// ── ORÇAMENTO ANUAL vs REALIZADO ───────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
let budgetYear=new Date().getFullYear();

function renderBudget() {
  $('topbar-actions').innerHTML=`<button class="btn btn-primary" onclick="showBudgetForm()">${ic('plus',16)} Definir Meta</button>`;
  const items=(STATE.budget||[]).filter(b=>b.year===budgetYear);
  const realizado=(STATE.financial||[]).map(normalizeFinRecord).filter(f=>dataLocal(f.date).getFullYear()===budgetYear);

  const rows=items.map(b=>{
    const real=realizado.filter(f=>f.category===b.category&&f.kind===b.kind&&(b.sector==='Todos'||f.sector===b.sector))
      .reduce((s,f)=>s+(f.value||0),0);
    const pct=b.planned>0?(real/b.planned)*100:0;
    const diff=b.kind==='Despesa'?b.planned-real:real-b.planned;
    return {...b,real,pct,diff};
  }).sort((a,b)=>b.planned-a.planned);

  const totalPlan=rows.reduce((s,r)=>s+r.planned,0);
  const totalReal=rows.reduce((s,r)=>s+r.real,0);
  const years=[budgetYear-1,budgetYear,budgetYear+1];

  $('content').innerHTML=`
    <div class="filter-pills mb-16">
      ${years.map(y=>`<button class="pill${budgetYear===y?' active':''}" onclick="setBudgetYear(${y})">${y}</button>`).join('')}
    </div>

    <div class="grid-3 mb-20">
      <div class="card stat-card"><div class="stat-number text-info" style="font-size:22px">${fmt(totalPlan)}</div><div class="stat-label">Total orçado</div></div>
      <div class="card stat-card"><div class="stat-number text-gold" style="font-size:22px">${fmt(totalReal)}</div><div class="stat-label">Total realizado</div></div>
      <div class="card stat-card" style="border-color:${totalReal<=totalPlan?'#4a9e6e33':'#e0525233'}">
        <div class="stat-number" style="font-size:22px;color:${totalReal<=totalPlan?'var(--accent)':'var(--danger)'}">${totalPlan?((totalReal/totalPlan)*100).pt(0):0}%</div>
        <div class="stat-label">Do orçamento usado</div>
      </div>
    </div>

    ${rows.length===0?`<div class="empty-state"><div class="empty-icon">${ic('target',16)}</div>
      <div class="empty-title">Nenhuma meta definida para ${budgetYear}</div>
      <div class="text-muted text-sm">Defina quanto pretende gastar ou faturar em cada categoria e acompanhe o desvio.</div></div>`:''}

    ${rows.length?`<div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap"><table>
        <thead><tr><th>Categoria</th><th>Setor</th><th>Tipo</th><th style="text-align:right">Orçado</th><th style="text-align:right">Realizado</th><th style="width:180px">Progresso</th><th style="text-align:right">Desvio</th><th></th></tr></thead>
        <tbody>
          ${rows.map(r=>{
            const over=r.kind==='Despesa'&&r.real>r.planned;
            const barColor=over?'var(--danger)':r.pct>85?'var(--warn)':'var(--accent)';
            return `<tr>
              <td style="font-weight:600;font-size:13px">${escHtml(r.category)}</td>
              <td><span class="chip" style="background:${escHtml(FIN_SECTORS[r.sector]?.color||'#888')}22;color:${escHtml(FIN_SECTORS[r.sector]?.color||'#888')}">${escHtml(r.sector)}</span></td>
              <td><span class="chip" style="background:${r.kind==='Receita'?'var(--accent-dim)':'var(--danger-dim)'};color:${r.kind==='Receita'?'var(--accent)':'var(--danger)'}">${escHtml(r.kind)}</span></td>
              <td style="text-align:right;font-size:13px">${fmt(r.planned)}</td>
              <td style="text-align:right;font-weight:600;font-size:13px">${fmt(r.real)}</td>
              <td>
                <div class="progress-bar"><div class="progress-fill" style="width:${Math.min(r.pct,100)}%;background:${barColor}"></div></div>
                <div class="text-xs text-muted mt-4">${r.pct.pt(0)}%</div>
              </td>
              <td style="text-align:right;font-weight:700;color:${r.diff>=0?'var(--accent)':'var(--danger)'}">${fmt(r.diff)}</td>
              <td><div class="flex gap-4">${btEditar(`showBudgetForm(${jsAttr(r.id)})`)}<button class="btn-icon" title="Excluir" onclick="delBudget(${jsAttr(r.id)})">${ic('trash',16)}</button></div></td>
            </tr>`;}).join('')}
        </tbody>
      </table></div>
    </div>`:''}`;
}
window.setBudgetYear=function(y){budgetYear=y;renderBudget();};
window.delBudget=function(id){confirmDialog('Remover meta?',async()=>{STATE.budget=STATE.budget.filter(b=>b.id!==id);await saveState();toast('Removida.','warn');renderBudget();});};

window.showBudgetForm=function(editId){
  const ex=(STATE.budget||[]).find(b=>b.id===editId);
  const allCats=[...new Set([...FIN_CATEGORIES.Gado.Receita,...FIN_CATEGORIES.Gado.Despesa,
    ...FIN_CATEGORIES.Fazenda.Receita,...FIN_CATEGORIES.Fazenda.Despesa])].sort();
  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Ano</div><input type="number" id="bg-year" value="${budgetYear}"></div>
      <div class="form-group"><div class="label">Tipo</div><select id="bg-kind"><option>Despesa</option><option>Receita</option></select></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Setor</div><select id="bg-sector"><option>Gado</option><option>Fazenda</option><option>Todos</option></select></div>
      <div class="form-group"><div class="label">Valor planejado (R$)</div><input type="number" id="bg-val" placeholder="0,00" step="0.01"></div>
    </div>
    <div class="form-group"><div class="label">Categoria</div>
      <input id="bg-cat" list="bg-cats" placeholder="Digite ou escolha">
      <datalist id="bg-cats">${allCats.map(c=>`<option value="${c}">`).join('')}</datalist>
    </div>`;
  openModal(`${ic('target',18)} ${ex?'Editar':'Definir'} Meta Orçamentária`,body,async close=>{
    const cat=$('bg-cat').value.trim(), val=parseFloat($('bg-val').value);
    if(!cat){toast('Informe a categoria!','error');return;}
    if(!val||val<=0){toast('Informe um valor!','error');return;}
    const m={year:parseInt($('bg-year').value)||budgetYear,kind:$('bg-kind').value,sector:$('bg-sector').value,category:cat,planned:val};
    const igual=(STATE.budget||[]).find(b=>b!==ex&&b.year===m.year&&b.kind===m.kind&&b.sector===m.sector&&semAcento(b.category)===semAcento(cat));
    if(ex&&igual){toast('Já existe uma meta para essa categoria nesse ano.','error');return;}
    guardarEm('budget',ex||igual,m);
    await saveState();toast(igual?'Essa meta já existia: o valor foi trocado.':ex?'Meta corrigida!':'Meta definida!');close();budgetYear=m.year;renderBudget();
  });
  if(ex) preencher({'bg-year':ex.year,'bg-kind':ex.kind,'bg-sector':ex.sector,'bg-val':ex.planned,'bg-cat':ex.category});
};

// ══════════════════════════════════════════════════════════════════════════════
// ── GTA — Guia de Trânsito Animal ──────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderGTA() {
  $('topbar-actions').innerHTML=`<button class="btn btn-secondary" onclick="showLoading()">${ic('truck',16)} Lista de embarque</button><button class="btn btn-primary" onclick="showGTAForm()">${ic('plus',16)} Registrar GTA</button>`;
  const list=(STATE.gtas||[]).slice().sort((a,b)=>dataLocal(b.date)-dataLocal(a.date));
  const entrada=list.filter(g=>g.direction==='Entrada').reduce((s,g)=>s+(g.quantity||0),0);
  const saida=list.filter(g=>g.direction==='Saída').reduce((s,g)=>s+(g.quantity||0),0);

  $('content').innerHTML=`
    <div class="grid-3 mb-20">
      <div class="card stat-card"><div class="stat-number" style="font-size:26px">${list.length}</div><div class="stat-label">GTAs registradas</div></div>
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-accent">${entrada}</div><div class="stat-label">Animais que entraram</div></div>
      <div class="card stat-card" style="border-color:#e6a81733"><div class="stat-number text-warn">${saida}</div><div class="stat-label">Animais que saíram</div></div>
    </div>

    <div class="card" style="padding:0;overflow:hidden">
      <div class="table-wrap"><table>
        <thead><tr><th>Nº GTA</th><th>Tipo</th><th>Data</th><th>Origem / Destino</th><th>Qtd</th><th>Finalidade</th><th>Validade</th><th></th></tr></thead>
        <tbody>
          ${list.length===0?`<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--muted)">Nenhuma GTA registrada</td></tr>`:''}
          ${list.map(g=>{
            const venc=g.validUntil?diasAte(g.validUntil):null;
            return `<tr>
              <td style="font-family:monospace;font-weight:600;font-size:13px">${escHtml(g.number||'—')}</td>
              <td><span class="chip" style="background:${g.direction==='Entrada'?'var(--accent-dim)':'var(--warn-dim)'};color:${g.direction==='Entrada'?'var(--accent)':'var(--warn)'}">${g.direction==='Entrada'?''+ic('download',16)+'':''+ic('upload',16)+''} ${escHtml(g.direction)}</span></td>
              <td style="font-size:12px">${fmtDate(g.date)}</td>
              <td style="font-size:12px">${escHtml(g.counterpart||'—')}${g.city?`<div class="text-xs text-muted">${escHtml(g.city)}</div>`:''}</td>
              <td style="font-weight:700">${escHtml(g.quantity||0)}</td>
              <td style="font-size:12px">${escHtml(g.purpose||'—')}</td>
              <td style="font-size:12px">${g.validUntil?fmtDate(g.validUntil):'—'}
                ${venc!==null&&venc>=0&&venc<=3?`<div class="text-xs" style="color:var(--warn)">${venc===0?'vence hoje':venc===1?'vence amanhã':`vence em ${venc} dias`}</div>`:''}</td>
              <td><div class="flex gap-4">${btEditar(`showGTAForm(${jsAttr(g.id)})`)}<button class="btn-icon" title="Excluir" onclick="delGTA(${jsAttr(g.id)})">${ic('trash',16)}</button></div></td>
            </tr>`;}).join('')}
        </tbody>
      </table></div>
    </div>

    <div class="alert-bar mt-16" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('clipboard',16)}</span>
      <div class="text-xs" style="color:var(--info)">A GTA é obrigatória para qualquer movimentação de animais entre propriedades.
      Guarde as guias por no mínimo 3 anos — são exigidas em fiscalização.</div>
    </div>`;
}
window.delGTA=function(id){confirmDialog('Remover registro de GTA?',async()=>{STATE.gtas=STATE.gtas.filter(g=>g.id!==id);await saveState();toast('Removida.','warn');renderGTA();});};

window.showGTAForm=function(editId){
  const ex=(STATE.gtas||[]).find(g=>g.id===editId);
  const purposes=['Reprodução','Engorda','Abate','Exposição/Feira','Leilão','Retorno','Pasto arrendado','Outros'];
  const body=`
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Número da GTA *</div><input id="gt-num" placeholder="Ex: 12345678"></div>
      <div class="form-group"><div class="label">Tipo</div><select id="gt-dir"><option>Saída</option><option>Entrada</option></select></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Data de emissão</div><input type="date" id="gt-date" value="${new Date().isoLocal()}"></div>
      <div class="form-group"><div class="label">Válida até</div><input type="date" id="gt-valid"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Origem / Destino</div><input id="gt-counter" placeholder="Nome da propriedade ou frigorífico"></div>
      <div class="form-group"><div class="label">Município</div><input id="gt-city" placeholder="Cidade/UF"></div>
    </div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Quantidade de animais</div><input type="number" id="gt-qty" placeholder="Ex: 10"></div>
      <div class="form-group"><div class="label">Finalidade</div><select id="gt-purpose">${purposes.map(p=>`<option>${p}</option>`).join('')}</select></div>
    </div>
    <div class="form-group"><div class="label">Observações / Brincos</div><textarea id="gt-notes" rows="2" placeholder="Ex: brincos 4, 5, 6..."></textarea></div>`;
  openModal(`${ic('clipboard',18)} ${ex?'Editar':'Registrar'} GTA`,body,async close=>{
    const num=$('gt-num').value.trim();
    if(!num){toast('Informe o número da GTA!','error');return;}
    if((STATE.gtas||[]).some(g=>g!==ex&&normNum(g.number)===normNum(num)&&g.direction===$('gt-dir').value)){toast(`A GTA ${num} já está registrada.`,'error');return;}
    guardarEm('gtas',ex,{number:num,direction:$('gt-dir').value,date:$('gt-date').value,
      validUntil:$('gt-valid').value,counterpart:$('gt-counter').value.trim(),city:$('gt-city').value.trim(),
      quantity:parseInt($('gt-qty').value)||0,purpose:$('gt-purpose').value,notes:$('gt-notes').value.trim()});
    await saveState();toast(ex?'GTA corrigida!':'GTA registrada!');close();renderGTA();
  });
  if(ex) preencher({'gt-num':ex.number,'gt-dir':ex.direction,'gt-date':ex.date,'gt-valid':ex.validUntil,'gt-counter':ex.counterpart,'gt-city':ex.city,'gt-qty':ex.quantity||'','gt-purpose':ex.purpose,'gt-notes':ex.notes});
};

// ══════════════════════════════════════════════════════════════════════════════
// ── LIVRO CAIXA DIGITAL (LCDPR) + IR ───────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderLCDPR() {
  $('topbar-actions').innerHTML=`
    <button class="btn btn-secondary" onclick="exportLCDPR()">${ic('report',15)} Exportar CSV</button>
    <button class="btn btn-primary" onclick="printLivroCaixa()">${ic('print',15)} Imprimir Livro</button>`;
  const year=new Date().getFullYear();
  const recs=(STATE.financial||[]).map(normalizeFinRecord)
    .filter(f=>dataLocal(f.date).getFullYear()===year)
    .sort((a,b)=>dataLocal(a.date)-dataLocal(b.date));

  let saldo=0;
  const rows=recs.map(f=>{
    const ent=f.kind==='Receita'?(f.value||0):0;
    const sai=f.kind==='Despesa'?(f.value||0):0;
    saldo+=ent-sai;
    return {...f,ent,sai,saldo};
  });
  const totEnt=rows.reduce((s,r)=>s+r.ent,0);
  const totSai=rows.reduce((s,r)=>s+r.sai,0);
  const p=STATE.farmProfile||{};

  $('content').innerHTML=`
    <div class="alert-bar mb-16" style="background:var(--warn-dim);border:1px solid #e6a81744">
      <span class="alert-icon">${ic('warning',16)}</span>
      <div class="text-xs" style="color:var(--warn)">
        Este é um <strong>livro caixa gerencial</strong> para apoiar seu contador.
        A entrega oficial do LCDPR à Receita Federal deve ser feita pelo programa da Receita —
        use esta exportação como base para o preenchimento.
      </div>
    </div>

    <div class="grid-4 mb-20">
      <div class="card stat-card" style="border-color:#4a9e6e33"><div class="stat-number text-accent" style="font-size:20px">${fmt(totEnt)}</div><div class="stat-label">Entradas ${year}</div></div>
      <div class="card stat-card" style="border-color:#e0525233"><div class="stat-number text-danger" style="font-size:20px">${fmt(totSai)}</div><div class="stat-label">Saídas ${year}</div></div>
      <div class="card stat-card" style="border-color:${saldo>=0?'#4a9e6e33':'#e0525233'}"><div class="stat-number" style="font-size:20px;color:${saldo>=0?'var(--accent)':'var(--danger)'}">${fmt(saldo)}</div><div class="stat-label">Saldo final</div></div>
      <div class="card stat-card"><div class="stat-number" style="font-size:20px">${rows.length}</div><div class="stat-label">Lançamentos</div></div>
    </div>

    ${Lida.medidorDoAno()}

    <div class="card mb-20">
      <div class="section-title mb-12" style="font-size:15px">${ic('farm',16)} Identificação</div>
      <div class="grid-4 gap-10">
        ${[['Produtor',escHtml(p.producerName)],['CPF/CNPJ',escHtml(p.cpfCnpj)],['Propriedade',escHtml(p.farmName)],['Município',escHtml(p.city)]]
          .map(([k,v])=>`<div><div class="label">${k}</div><div style="font-size:13px;font-weight:500">${v||'—'}</div></div>`).join('')}
      </div>
    </div>

    <div class="card" style="padding:0;overflow:hidden">
      <div style="padding:16px 20px;border-bottom:1px solid var(--border)" class="section-title" style="font-size:15px">${ic('book',16)} Livro Caixa — ${year}</div>
      <div class="table-wrap"><table>
        <thead><tr><th>Data</th><th>Histórico</th><th>Categoria</th><th style="text-align:right">Entrada</th><th style="text-align:right">Saída</th><th style="text-align:right">Saldo</th></tr></thead>
        <tbody>
          ${rows.length===0?`<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--muted)">Nenhum lançamento em ${year}</td></tr>`:''}
          ${rows.map(r=>`<tr>
            <td style="font-size:12px;white-space:nowrap">${fmtDate(r.date)}</td>
            <td style="font-size:13px">${escHtml(r.description)}</td>
            <td style="font-size:11px;color:var(--muted)">${escHtml(r.sector)} · ${escHtml(r.category)}</td>
            <td style="text-align:right;color:var(--accent);font-size:12px">${r.ent?fmt(r.ent):'—'}</td>
            <td style="text-align:right;color:var(--danger);font-size:12px">${r.sai?fmt(r.sai):'—'}</td>
            <td style="text-align:right;font-weight:600;font-size:12px;color:${r.saldo>=0?'var(--accent)':'var(--danger)'}">${fmt(r.saldo)}</td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </div>`;
}

// 6.3: célula de texto segura para abrir no Excel. Texto que começa com = + - @
// (ou tab/enter) viraria FÓRMULA no Excel — ganha um apóstrofo na frente.
// Ponto e vírgula, aspas e quebras de linha ficam entre aspas, como manda o CSV.
// (Só para campos de TEXTO: número negativo continua número.)
function celulaCsv(v) {
  let s = (v == null ? '' : String(v)).replace(/[\r\n]+/g, ' ');
  if (/^[=+\-@\t]/.test(s)) s = "'" + s;
  if (/[;"\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}
async function guardarCsv(nome, texto) {
  const g=window.gadoAPI;
  if(!g||!g.saveCsv){ const u=URL.createObjectURL(new Blob([texto],{type:'text/csv;charset=utf-8'})), a=document.createElement('a'); a.href=u; a.download=nome; a.click(); setTimeout(()=>URL.revokeObjectURL(u),2000); return; }
  const r=await g.saveCsv(nome,texto);
  if(r&&r.ok) toast(`Planilha guardada: ${r.nome}. Ela abre no Excel.`); else if(r&&!r.cancelled) toast('Não deu para guardar a planilha: '+r.error,'error');
}
window.exportLCDPR=function(){
  const year=new Date().getFullYear();
  const recs=(STATE.financial||[]).map(normalizeFinRecord)
    .filter(f=>dataLocal(f.date).getFullYear()===year).sort((a,b)=>dataLocal(a.date)-dataLocal(b.date));
  let saldo=0;
  const lines=['Data;Historico;Setor;Categoria;Entrada;Saida;Saldo'];
  recs.forEach(f=>{
    const ent=f.kind==='Receita'?(f.value||0):0, sai=f.kind==='Despesa'?(f.value||0):0;
    saldo+=ent-sai;
    lines.push([fmtDate(f.date),celulaCsv((f.description||'').replace(/;/g,',')),celulaCsv(f.sector),celulaCsv(f.category),
      ent.toFixed(2).replace('.',','),sai.toFixed(2).replace('.',','),saldo.toFixed(2).replace('.',',')].join(';'));
  });
  if(!recs.length){ toast(`Nenhum lançamento em ${year} para exportar.`,'warn'); return; }
  guardarCsv(`LivroCaixa_${year}.csv`,'\ufeff'+lines.join('\r\n'));
};

window.printLivroCaixa=function(){
  const year=new Date().getFullYear();
  const p=STATE.farmProfile||{};
  const recs=(STATE.financial||[]).map(normalizeFinRecord)
    .filter(f=>dataLocal(f.date).getFullYear()===year).sort((a,b)=>dataLocal(a.date)-dataLocal(b.date));
  let saldo=0;
  const rows=recs.map(f=>{
    const ent=f.kind==='Receita'?(f.value||0):0, sai=f.kind==='Despesa'?(f.value||0):0;
    saldo+=ent-sai;
    return `<tr>
      <td style="border:1px solid #ccc;padding:5px;font-size:11px">${fmtDate(f.date)}</td>
      <td style="border:1px solid #ccc;padding:5px;font-size:11px">${escHtml(f.description)}</td>
      <td style="border:1px solid #ccc;padding:5px;font-size:10px">${escHtml(f.category)}</td>
      <td style="border:1px solid #ccc;padding:5px;font-size:11px;text-align:right">${ent?fmt(ent):''}</td>
      <td style="border:1px solid #ccc;padding:5px;font-size:11px;text-align:right">${sai?fmt(sai):''}</td>
      <td style="border:1px solid #ccc;padding:5px;font-size:11px;text-align:right">${fmt(saldo)}</td>
    </tr>`;}).join('');
  const totE=recs.filter(f=>f.kind==='Receita').reduce((s,f)=>s+(f.value||0),0);
  const totS=recs.filter(f=>f.kind==='Despesa').reduce((s,f)=>s+(f.value||0),0);
  const html=`<html><head><title>Livro Caixa ${year}</title><style>
    body{font-family:Arial,sans-serif;padding:26px;color:#000}
    table{width:100%;border-collapse:collapse;margin-top:12px}
    th{border:1px solid #999;padding:6px;background:#eee;font-size:11px}
    .hd{border-bottom:3px solid #4a9e6e;padding-bottom:8px;margin-bottom:8px}</style></head><body>
    <div class="hd"><h2 style="margin:0;font-size:18px">Livro Caixa do Produtor Rural — ${year}</h2>
    <div style="font-size:12px;color:#555;margin-top:4px">
      ${[p.producerName,p.cpfCnpj&&'CPF/CNPJ: '+p.cpfCnpj].filter(Boolean).map(escHtml).join(' · ')||'Produtor: preencha em Declaração, Dados da Propriedade'}<br>
      ${[p.farmName,[p.city,p.state].filter(Boolean).join('/'),p.totalArea&&'Área: '+nf(p.totalArea)+' ha'].filter(Boolean).map(escHtml).join(' · ')}
    </div></div>
    <table>
      <tr><th>Data</th><th>Histórico</th><th>Categoria</th><th>Entrada</th><th>Saída</th><th>Saldo</th></tr>
      ${rows}
      <tr style="font-weight:700;background:#f5f5f5">
        <td colspan="3" style="border:1px solid #999;padding:6px;text-align:right">TOTAIS</td>
        <td style="border:1px solid #999;padding:6px;text-align:right">${fmt(totE)}</td>
        <td style="border:1px solid #999;padding:6px;text-align:right">${fmt(totS)}</td>
        <td style="border:1px solid #999;padding:6px;text-align:right">${fmt(totE-totS)}</td>
      </tr>
    </table>
    <p style="margin-top:20px;font-size:10px;color:#777">
      Documento gerencial gerado pelo GadoControl em ${new Date().toLocaleString('pt-BR')}.
      Não substitui a escrituração oficial exigida pela Receita Federal.
    </p></body></html>`;
  abrirFolha(html);
};

// ══════════════════════════════════════════════════════════════════════════════
// ── RENTABILIDADE POR ATIVIDADE ────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
function renderActivityProfit() {
  $('topbar-actions').innerHTML='';
  const year=new Date().getFullYear();
  const active=STATE.animals.filter(a=>a.status==='Ativo');

  // Classifica animais por atividade
  const cria=active.filter(a=>{const c=classifyAnimal(a);return c.includes('Bezerr')||c.includes('Matriz')||c==='Touro';});
  const recria=active.filter(a=>{const c=classifyAnimal(a);return c==='Novilha'||c==='Garrote'||c==='Novilha Erá';});
  const engorda=active.filter(a=>{const c=classifyAnimal(a);return c.includes('Boi');});
  const leiteRecs=(STATE.milkRecords||[]).filter(r=>dataLocal(r.date).getFullYear()===year);
  const litros=leiteRecs.reduce((s,r)=>s+(r.liters||0),0);
  const vacasLeite=leiteRecs.length?[...new Set(leiteRecs.map(r=>r.animalId))].length:0;

  const fin=(STATE.financial||[]).map(normalizeFinRecord).filter(f=>dataLocal(f.date).getFullYear()===year&&f.sector==='Gado');
  const recLeite=fin.filter(f=>f.kind==='Receita'&&f.category==='Venda de leite').reduce((s,f)=>s+(f.value||0),0);
  const recBezerro=fin.filter(f=>f.kind==='Receita'&&f.category==='Venda de bezerros').reduce((s,f)=>s+(f.value||0),0);
  const recGado=fin.filter(f=>f.kind==='Receita'&&(f.category==='Venda de gado'||f.category==='Venda de boi gordo')).reduce((s,f)=>s+(f.value||0),0);
  const despTotal=fin.filter(f=>f.kind==='Despesa').reduce((s,f)=>s+(f.value||0),0);

  // Rateio das despesas por proporção de animais (cria+recria+engorda)
  const totalAnim=(cria.length+recria.length+engorda.length)||1;
  const rateio=n=>despTotal*(n/totalAnim);

  const acts=[
    {name:'Cria',emoji:'baby',desc:'Matrizes, touros e bezerros',count:cria.length,rec:recBezerro,desp:rateio(cria.length),color:'#c97b84'},
    {name:'Recria',emoji:'cow',desc:'Novilhas e garrotes',count:recria.length,rec:0,desp:rateio(recria.length),color:'#6ab0de'},
    {name:'Engorda',emoji:'cow',desc:'Bois em terminação',count:engorda.length,rec:recGado,desp:rateio(engorda.length),color:'#5c7a3e'},
    {name:'Leite',emoji:'milk',desc:`${litros.pt(0)} litros no ano`,count:vacasLeite,rec:recLeite,desp:0,color:'#c0a850'},
  ];

  const temDados = active.length>0 || fin.length>0;

  $('content').innerHTML=`
    <div class="alert-bar mb-16" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('bulb',18)}</span>
      <div class="text-xs" style="color:var(--info)">As despesas são rateadas proporcionalmente ao número de animais de cada atividade (cria, recria e engorda).
      Para um rateio exato, lance as despesas por lote no Financeiro.</div>
    </div>

    ${!temDados?`<div class="card" style="text-align:center;padding:40px">
      <div style="margin-bottom:12px;display:flex;justify-content:center">${ic('chartBar',40,'#8899aa')}</div>
      <div style="font-weight:700;font-size:16px">Sem dados para analisar ainda</div>
      <div class="text-muted text-sm mt-4">Cadastre animais e lance receitas/despesas no Financeiro para ver a rentabilidade por atividade.</div>
    </div>`:`
    <div class="grid-2 gap-16 mb-20">
      ${acts.map(a=>{
        const result=a.rec-a.desp;
        return `<div class="card" style="border-color:${escHtml(a.color)}33">
          <div class="flex items-center gap-12 mb-12">
            <span>${ic(a.emoji,28,a.color)}</span>
            <div style="flex:1">
              <div style="font-weight:700;font-size:16px">${escHtml(a.name)}</div>
              <div class="text-xs text-muted">${escHtml(a.desc)}</div>
            </div>
            <span class="chip" style="background:${escHtml(a.color)}22;color:${escHtml(a.color)}">${escHtml(a.count)} ${a.name==='Leite'?(a.count===1?'vaca':'vacas'):(a.count===1?'animal':'animais')}</span>
          </div>
          <div class="grid-2 gap-10 mb-10">
            <div><div class="label">Receita</div><div style="font-weight:600;color:var(--accent)">${fmt(a.rec)}</div></div>
            <div><div class="label">Custo rateado</div><div style="font-weight:600;color:var(--danger)">${fmt(a.desp)}</div></div>
          </div>
          <div style="padding-top:10px;border-top:1px solid var(--border)" class="flex justify-between items-center">
            <span style="font-weight:600;font-size:13px">Resultado</span>
            <strong style="font-size:18px;color:${result>=0?'var(--accent)':'var(--danger)'}">${fmt(result)}</strong>
          </div>
          ${a.count>0?`<div class="text-xs text-muted mt-6">${fmt(result/a.count)} por ${a.name==='Leite'?'vaca':'animal'}</div>`:''}
        </div>`;}).join('')}
    </div>

    <div class="card">
      <div class="section-title mb-14">${ic('chartBar',16)} Participação no rebanho</div>
      ${(cria.length+recria.length+engorda.length)===0?`<div class="text-muted text-sm" style="text-align:center;padding:16px">Nenhum bovino ativo para comparar.</div>`:
        acts.filter(a=>a.name!=='Leite').map(a=>{
        const pct=((a.count/totalAnim)*100);
        return `<div class="mb-12">
          <div class="flex justify-between mb-4">
            <span style="font-size:13px;display:inline-flex;align-items:center;gap:6px">${ic(a.emoji,15,a.color)} ${escHtml(a.name)}</span>
            <span style="font-size:13px;font-weight:700;color:${escHtml(a.color)}">${escHtml(a.count)} ${a.count===1?'animal':'animais'} (${pct.pt(0)}%)</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${escHtml(a.color)}"></div></div>
        </div>`;}).join('')}
    </div>`}`;
}




// ══════════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════════
// ── VENDA DE ANIMAIS (individual ou lote) ──────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
window.showSaleForm=function(preId){
  if(!exigirEscritorio()||!guardWrite()) return;
  const ativos=ordenarPorNumero(STATE.animals.filter(a=>a.status==='Ativo')), pre=new Set([].concat(preId||[])), presos=Lida.carencias();
  if(pre.size>1) ativos.sort((x,y)=>pre.has(y.id)-pre.has(x.id));   // lote ou prontos: os escolhidos vêm primeiro
  const arroba=currentArrobaPrice();
  const body=`
    <div class="alert-bar mb-14" style="background:var(--accent-dim);border:1px solid #4a9e6e44">
      <span class="alert-icon">${ic('money',16)}</span>
      <div class="text-xs" style="color:var(--accent)">Marque os animais vendidos. Eles saem da contagem de ativos
      e a receita é lançada no Financeiro automaticamente.</div>
    </div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Data da venda</div>
        <input type="date" id="sv-date" value="${new Date().isoLocal()}"></div>
      <div class="form-group"><div class="label">Comprador</div>
        <input id="sv-buyer" placeholder="Nome ou frigorífico"></div>
    </div>

    <div class="form-group mb-10">
      <div class="label">Como informar o valor?</div>
      <select id="sv-mode" onchange="updateSaleMode()">
        <option value="lote">Valor total do lote</option>
        <option value="arroba">Preço por arroba (@)</option>
        <option value="cabeca">Valor por cabeça</option>
      </select>
    </div>

    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label" id="sv-vlabel">Valor total do lote (R$)</div>
        <input type="number" id="sv-value" placeholder="0,00" step="0.01" oninput="updateSaleTotal()"></div>
      <div class="form-group"><div class="label">Peso total do lote (kg)</div>
        <input type="number" id="sv-kg" placeholder="preenchido automaticamente" oninput="updateSaleTotal()"></div>
    </div>

    <div class="form-group mb-12">
      <div class="label">Animais vendidos <span id="sv-count" style="color:var(--accent)">(0 selecionados)</span></div>
      <div class="flex gap-8 mb-8">
        <input id="sv-search" placeholder="Buscar por nome ou brinco..." oninput="filterSaleList()" style="flex:1">
        <button class="btn-ghost btn-sm" onclick="toggleAllSale(true)">Marcar todos</button>
        <button class="btn-ghost btn-sm" onclick="toggleAllSale(false)">Limpar</button>
      </div>
      <div id="sv-list" style="max-height:250px;overflow-y:auto;background:var(--bg);border-radius:8px;padding:8px">
        ${ativos.map(a=>`
          <label class="checkbox-row sv-row" data-name="${escHtml((a.name||'').toLowerCase())} ${escHtml(numAnimal(a).toLowerCase())}" style="padding:6px 4px">
            <input type="checkbox" class="sv-chk" value="${escHtml(a.id)}" data-kg="${escHtml(a.weight||0)}" ${pre.has(a.id)?'checked':''} onchange="updateSaleTotal()">
            <span style="font-size:13px">${animalEmoji(a)} ${escHtml(a.name||numAnimal(a))} <span style="color:var(--muted)">#${escHtml(numAnimal(a))}</span>${presos.get(a.id)?.carne?` <span class="chip" style="background:var(--danger-dim);color:var(--danger)">em carência até ${fmtDate(presos.get(a.id).carne).slice(0,5)}</span>`:''}</span>
            <span style="margin-left:auto;font-size:12px;color:var(--muted)">${a.weight?nf(a.weight)+' kg':'sem peso'} · ${classifyAnimal(a)}</span>
          </label>`).join('')}
      </div>
    </div>

    ${Lida.camposDaSobra()}
    <div class="card card-sm mt-12" style="background:var(--bg)" id="sv-summary"></div>`;

  openModal(`${ic('money',18)} Registrar Venda`,body,async close=>{
    const ids=[...document.querySelectorAll('.sv-chk:checked')].map(c=>c.value);
    if(!ids.length){toast('Selecione pelo menos um animal!','error');return;}
    const total=computeSaleTotal();
    if(!total.value||total.value<=0){toast('Informe o valor da venda!','error');return;}
    const dia=$('sv-date').value, cr=ids.filter(id=>(presos.get(id)?.carne||'')>dia);
    if(cr.length&&!await perguntar(`<b>${qtos(cr.length,'animal está','animais estão')} em carência</b> de remédio: ${cr.slice(0,5).map(id=>{const x=STATE.animals.find(y=>y.id===id);return `nº ${escHtml(numAnimal(x))} até ${fmtDate(presos.get(id).carne)}`;}).join(', ')}${cr.length>5?'...':''}. Para o abate, não pode. Se for para outra fazenda, avise o comprador. Vender assim mesmo?`)) return;

    const buyer=$('sv-buyer').value.trim();
    const date=$('sv-date').value;
    const nomes=ids.map(id=>{const x=STATE.animals.find(y=>y.id===id);return x?(x.name||numAnimal(x)):id;});

    // marca como vendidos
    ids.forEach(id=>{
      const i=STATE.animals.findIndex(x=>x.id===id);
      if(i>=0){
        STATE.animals[i].status='Vendido';
        STATE.animals[i].soldDate=date;
        STATE.animals[i].soldValue=total.value/ids.length;
        STATE.animals[i].soldTo=buyer;
      }
    });

    // lança no financeiro
    const venda={
      id:uid(), kind:'Receita', sector:'Gado',
      category: ids.length>1 ? 'Venda de gado' : 'Venda de gado',
      description: ids.length>1
        ? `Venda de lote — ${ids.length} animais${buyer?' — '+buyer:''}`
        : `Venda de ${nomes[0]}${buyer?' — '+buyer:''}`,
      value: total.value, totalValue: total.value, type:'Venda',
      date, quantity: ids.length,
      pricePerArroba: total.arrobaPrice||0,
      notes: `Brincos: ${ids.map(id=>{const x=STATE.animals.find(y=>y.id===id);return x?numComSexoSeRepetido(x):id;}).join(', ')}${total.kg?` · ${nf(total.kg)} kg`:''}`,
    };
    STATE.financial.push(venda); Lida.gravarDescontos(venda,total,buyer);

    await saveState();
    toast(`${qtos(ids.length,'animal vendido','animais vendidos')}. ${fmt(total.value)} lançado no Financeiro.`,'success');
    close();
    renderPage();
  });

  setTimeout(()=>{updateSaleMode();updateSaleTotal();},60);
};

window.updateSaleMode=function(){
  const m=$('sv-mode')?.value, lb=$('sv-vlabel');
  if(!lb) return;
  lb.textContent = m==='lote' ? 'Valor total do lote (R$)'
                 : m==='arroba' ? 'Preço por arroba @ (R$)'
                 : 'Valor por cabeça (R$)';
  updateSaleTotal();
};

function computeSaleTotal(){
  const chks=[...document.querySelectorAll('.sv-chk:checked')];
  const n=chks.length;
  const kgSel=chks.reduce((s,c)=>s+(parseFloat(c.dataset.kg)||0),0);
  const kgField=parseFloat($('sv-kg')?.value)||0;
  const kg=kgField||kgSel;
  const v=parseFloat($('sv-value')?.value)||0;
  const mode=$('sv-mode')?.value||'lote';
  let value=0, arrobaPrice=0;
  if(mode==='lote'){ value=v; arrobaPrice = kg ? v/arrobasDe(kg) : 0; }
  else if(mode==='arroba'){ arrobaPrice=v; value = arrobasDe(kg)*v; }
  else { value = v*n; arrobaPrice = kg ? value/arrobasDe(kg) : 0; }
  return {n,kg,value,arrobaPrice,arrobas:arrobasDe(kg)};
}

window.updateSaleTotal=function(){
  const t=computeSaleTotal();
  const c=$('sv-count'); if(c) c.textContent=`(${t.n} selecionado${t.n===1?'':'s'})`;
  const kgf=$('sv-kg'); if(kgf && !kgf.value && t.kg) kgf.placeholder=`${t.kg.pt(0)} (soma dos selecionados)`;
  const box=$('sv-summary'); if(!box) return;
  box.innerHTML=`
    <div class="grid-2 gap-10">
      <div><div class="label">Animais</div><div style="font-weight:700;font-size:15px">${t.n}</div></div>
      <div><div class="label">Peso total</div><div style="font-weight:700;font-size:15px">${t.kg.pt(0)} kg</div></div>
      <div><div class="label">Arrobas (carcaça ${pctCarcaca()})</div><div style="font-weight:700;font-size:15px">${t.arrobas.pt(1)} @</div></div>
      <div><div class="label">Preço por @</div><div style="font-weight:700;font-size:15px;color:var(--gold)">${t.arrobaPrice?fmt(t.arrobaPrice):'—'}</div></div>
    </div>
    <div class="divider"></div>
    <div class="flex justify-between items-center">
      <span style="font-weight:600">Valor total da venda</span>
      <strong style="font-size:20px;color:var(--accent)">${fmt(t.value)}</strong>
    </div>
    ${t.n?`<div class="text-xs text-muted mt-6">${fmt(t.value/t.n)} por cabeça</div>`:''}${Lida.linhasDaSobra(t)}`;
};

window.filterSaleList=function(){
  const q=($('sv-search')?.value||'').toLowerCase();
  document.querySelectorAll('.sv-row').forEach(r=>{
    r.style.display = !q || (r.dataset.name||'').includes(q) ? '' : 'none';
  });
};

window.toggleAllSale=function(on){
  document.querySelectorAll('.sv-row').forEach(r=>{
    if(r.style.display!=='none'){ const c=r.querySelector('.sv-chk'); if(c) c.checked=on; }
  });
  updateSaleTotal();
};

// ══════════════════════════════════════════════════════════════════════════════
// ── PRO: BALANÇA E LEITOR DE BRINCO (porta USB ou serial) ──────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// 6.3.1: até a 6.3.0 a tela dizia "Equipamento conectado!", mas não lia nada: só o
// simulador funcionava, e ele gravava pesos inventados nos animais. Agora a leitura é
// de verdade (Web Serial, do próprio Electron; a porta é escolhida pela pessoa e o
// main.js só libera para a tela do programa). O simulador não grava em animal nenhum.
const BAL_MIN_KG = 20;          // abaixo disso a balança está vazia
let scaleState = {
  conexoes:[], simulador:false,
  lastEid:'', animalId:'', lastWeight:0, stable:false,
  janela:[], ultimoDado:0, esperaSair:false, ultimoEidSalvo:'',
  linhas:[], session:[], autoSave:true, salvando:false,
};
const balLigada = () => scaleState.simulador || scaleState.conexoes.length>0;
const soDigitos = v => String(v==null?'':v).replace(/\D/g,'');

// Entende as linhas de texto que indicadores e leitores mandam. Devolve o que achar:
// { eid, peso, estavel }. Exemplos aceitos:
//   "LA 982 000001088420"          leitor de brinco (15 números)
//   "ST,GS,+  450.5kg"             peso estável;  "US,GS,+  448.0kg" oscilando
//   "[U123.5]" / "[123.5]"         oscilando / estável
//   "  450,5 kg"  "450"            só o peso
//   STX + 3 bytes de estado + 6 dígitos de peso + 6 de tara (padrão contínuo Toledo)
function interpretarLinhaBalanca(linha) {
  const bruta = String(linha==null?'':linha);
  const r = { eid:'', peso:null, estavel:null };
  const tol = bruta.match(/\x02([\s\S])([\s\S])([\s\S])([ \d]{6})([ \d]{6})/);
  if (tol && /\d/.test(tol[4])) {
    const a = tol[1].charCodeAt(0)&0x7f, b = tol[2].charCodeAt(0)&0x7f;
    const n = parseInt(tol[4].trim(),10) * Math.pow(10, 2-(a&7));
    r.peso = Math.round(((b&2)?-n:n)*100)/100; r.estavel = !(b&8);
    if (!(b&16)) r.peso = Math.round(r.peso*0.45359237*10)/10;   // libra → kg
    return r;
  }
  let t = bruta.replace(/[^\x20-\x7e]/g,' ').replace(/\s+/g,' ').trim();
  if (!t) return r;
  // brinco eletrônico: 15 números, com ou sem espaço depois dos 3 primeiros
  let m = t.match(/(?:^|[^\d.,])(\d{3})[ -]?(\d{12})(?![\d])/);
  if (!m) { const z = t.match(/(?:^|\D)0+(\d{15})(?!\d)/); if (z) m = [z[0], z[1].slice(0,3), z[1].slice(3)]; }
  if (m) { r.eid = m[1]+m[2]; t = (t.slice(0,m.index)+' '+t.slice(m.index+m[0].length)).trim(); }
  if (/(^|[^A-Z])(US|UNST\w*|INST\w*|OSC\w*|MOT\w*)([^A-Z]|$)/i.test(t) || /\[\s*U/i.test(t)) r.estavel = false;
  else if (/(^|[^A-Z])(ST|STABLE|EST\w*)([^A-Z]|$)/i.test(t) || /\[\s*-?\d/.test(t)) r.estavel = true;
  t = t.replace(/\[\s*[US]?\s*/gi,' ').replace(/\]/g,' ');
  // data e hora não são peso
  t = t.replace(/\b\d{1,4}[/:-]\d{1,2}([/:-]\d{1,4})?\b/g,' ');
  const num = x => parseFloat(x.replace(/\s/g,'').replace(',','.'));
  let p = null, lb = false;
  const u = t.match(/([-+]?\s*\d{1,5}(?:[.,]\d{1,3})?)\s*(kgf?|lbs?)\b/i);
  if (u) { p = num(u[1]); lb = /^lb/i.test(u[2]); }
  else {
    const ns = (t.match(/(?:^|[^\w.,])[-+]?\s?\d{1,5}(?:[.,]\d{1,3})?(?![\w.,]*\d)/g)||[]).map(x=>num(x.replace(/[^\d.,+-]/g,''))).filter(x=>isFinite(x));
    // sem unidade: só aceita quando a linha é praticamente só o número
    if (ns.length && t.replace(/[\d\s.,+\-[\]()=:;*#@UN]/gi,'').length<=6) p = ns[0];
  }
  if (p!=null && isFinite(p)) { if (lb) p = Math.round(p*0.45359237*10)/10; if (p>-500 && p<5000) r.peso = Math.round(p*100)/100; }
  return r;
}

// Junta os pedaços que chegam da porta em linhas. Guarda o resto em c.buf.
function partirLinhas(c, texto) {
  c.buf = (c.buf||'')+texto; const out = [];
  let i; while ((i=c.buf.search(/[\r\n\x03]/))>=0) { const l=c.buf.slice(0,i); c.buf=c.buf.slice(i+1); if (l.trim()) out.push(l); }
  if (c.buf.length>400) c.buf = c.buf.slice(-200);
  return out;
}

function balancaRecebe(linha) {
  const s = scaleState, agora = Date.now(), r = interpretarLinhaBalanca(linha);
  const txt = String(linha).replace(/[^\x20-\x7e]/g,'·').trim().slice(0,60);
  if (txt) { s.linhas.unshift({ h:new Date().toLocaleTimeString('pt-BR'), t:txt, ok:!!r.eid||r.peso!=null }); s.linhas.length=Math.min(s.linhas.length,6); }
  if (r.eid) balancaBrinco(r.eid);
  if (r.peso!=null) balancaPeso(r.peso, r.estavel, agora);
  pintarLeitura();
}
function balancaBrinco(eid) {
  const s = scaleState;
  if (eid===s.lastEid) return;
  if (s.esperaSair && eid===s.ultimoEidSalvo) return;      // o leitor repete o brinco do que acabou de ser pesado
  if (s.esperaSair) { s.esperaSair=false; s.janela=[]; s.stable=false; }
  s.lastEid = eid; const a = findAnimalByEid(eid); s.animalId = a?a.id:'';
  if (balNaTela() && $('sc-num')) $('sc-num').value = a?numAnimal(a):'';
  tentarSalvarSozinho();
}
function balancaPeso(p, estavel, agora) {
  const s = scaleState;
  if (s.esperaSair && (p<Math.max(BAL_MIN_KG, s.pesoSalvo*0.35) || agora-s.ultimoDado>4000)) { s.esperaSair=false; s.janela=[]; }
  s.ultimoDado = agora; s.lastWeight = p; clearTimeout(s.tUnica);
  s.janela.push({t:agora,p}); s.janela = s.janela.filter(x=>agora-x.t<=2500);
  if (p<BAL_MIN_KG) { s.stable=false; return; }
  if (estavel===true) s.stable = true;
  else if (estavel===false) s.stable = false;
  else {
    const j = s.janela.filter(x=>agora-x.t<=1600), ps = j.map(x=>x.p);
    s.stable = j.length>=4 && agora-j[0].t>=1100 && Math.max(...ps)-Math.min(...ps)<=Math.max(1,p*0.004);
    // indicador que só manda o peso quando apertam a tecla: uma leitura sozinha vale
    if (!s.stable && j.length<=2) s.tUnica = setTimeout(()=>{ if(Date.now()-s.ultimoDado>=1100){ s.stable=true; pintarLeitura(); tentarSalvarSozinho(); } },1150);
  }
  tentarSalvarSozinho();
}
const balNaTela = () => typeof currentPage!=='undefined' && currentPage==='scale';
function tentarSalvarSozinho() {
  const s = scaleState;
  if (s.autoSave && s.stable && !s.esperaSair && !s.salvando && s.animalId && s.lastWeight>=BAL_MIN_KG && balNaTela() && !s.simulador) scaleSaveCurrent();
}

function findAnimalByEid(eid) {
  const d = soDigitos(eid); if (!d) return null;
  const l = (STATE.animals||[]).filter(a=>soDigitos(a.eid)===d);
  return l.find(a=>a.status==='Ativo') || l[0] || null;
}

function renderScale() {
  const s = scaleState, on = balLigada(), sess = s.session;
  $('topbar-actions').innerHTML = on
    ? `${s.simulador?'':`<button class="btn btn-secondary" onclick="showScaleConnect()">${ic('plus',16)} Outro equipamento</button>`}
       <button class="btn btn-danger" onclick="scaleDisconnect()">${ic('x',16)} Desconectar</button>`
    : `<button class="btn btn-primary" onclick="showScaleConnect()">${ic('plug',16)} Conectar</button>`;
  const totalKg = sess.reduce((x,r)=>x+(r.weight||0),0), avgKg = sess.length?totalKg/sess.length:0;

  $('content').innerHTML = `
    ${!on?`<div class="alert-bar mb-16" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('plug',16)}</span>
      <div class="text-xs" style="color:var(--info)">Ligue a balança ou o leitor de brinco na porta USB ou serial do computador e toque em <strong>Conectar</strong>.
      A leitura ainda é nova no programa: <strong>faça um teste com o seu equipamento antes do dia de manejo.</strong></div>
    </div>`:''}
    ${s.simulador?`<div class="alert-bar mb-16" style="background:var(--warn-dim);border:1px solid #e6a81744">
      <span class="alert-icon">${ic('warning',16)}</span>
      <div class="text-xs" style="color:var(--warn)"><strong>Simulador ligado.</strong> Os pesos são inventados e não vão para a ficha de nenhum animal.</div>
    </div>`:''}

    <div class="grid-2 gap-16 mb-20">
      <div class="card">
        <div class="flex justify-between items-center mb-10"><div class="label" style="margin:0">Animal</div><span class="chip" id="sc-con"></span></div>
        <div class="flex gap-10 items-center">
          <input id="sc-num" autocomplete="off" placeholder="Nº" ${on&&!s.simulador?'':'disabled'} style="width:150px;font-size:22px;font-weight:700;padding:10px;text-align:center"
            onkeydown="if(event.key==='Enter'){event.preventDefault();balancaNumero();}">
          <div style="flex:1;min-width:0"><div id="sc-animal" style="font-weight:700;font-size:15px"></div>
          <div id="sc-eid" class="text-xs text-muted mt-4" style="font-family:monospace;word-break:break-all"></div></div>
        </div>
        <div id="sc-opcoes" class="mt-8"></div>
        <div class="text-xs text-muted mt-8">Sem leitor de brinco? Digite o número e tecle Enter.</div>
      </div>
      <div class="card">
        <div class="flex justify-between items-center mb-10"><div class="label" style="margin:0">Peso</div><span class="chip" id="sc-est"></span></div>
        <div style="font-family:var(--font-head);font-size:44px;font-weight:700;line-height:1"><span id="sc-peso"></span> <span style="font-size:20px">kg</span></div>
        <div id="sc-arr" class="text-xs text-muted mt-6"></div>
      </div>
    </div>

    <div class="card mb-20">
      <div class="flex items-center justify-between mb-12" style="flex-wrap:wrap;gap:8px">
        <div class="section-title" style="font-size:15px">${ic('settings',16)} Controles</div>
        ${s.simulador?'':`<label class="checkbox-row" style="font-size:12px"><input type="checkbox" ${s.autoSave?'checked':''} onchange="scaleState.autoSave=this.checked"> Salvar sozinho quando o peso estabilizar</label>`}
      </div>
      <div class="flex gap-10" style="flex-wrap:wrap">
        ${s.simulador?`<button class="btn btn-primary" onclick="scaleSimulateRead()">${ic('cow',16)} Simular animal na balança</button>`
          :`<button class="btn btn-primary" id="sc-salvar" onclick="scaleSaveCurrent(true)">${ic('save',16)} Salvar pesagem</button>`}
        <button class="btn btn-secondary" onclick="scaleClearSession()">${ic('trash',16)} Limpar lista</button>
        <button class="btn btn-secondary" onclick="exportScaleSession()" ${!sess.length?'disabled style="opacity:.4"':''}>${ic('upload',16)} Exportar lista</button>
      </div>
    </div>

    <div class="grid-3 mb-16">
      <div class="card stat-card"><div class="stat-number text-accent">${sess.length}</div><div class="stat-label">${s.simulador?'Simulados':'Pesados'} nesta lista</div></div>
      <div class="card stat-card"><div class="stat-number text-gold" style="font-size:24px">${avgKg.pt(1)} kg</div><div class="stat-label">Peso médio</div></div>
      <div class="card stat-card"><div class="stat-number text-info" style="font-size:24px">${totalKg.pt(0)} kg</div><div class="stat-label">Peso total</div></div>
    </div>

    <div class="card mb-16" style="padding:0;overflow:hidden">
      <div style="padding:14px 20px;border-bottom:1px solid var(--border)" class="section-title">${ic('clipboard',16)} Lista de pesagem</div>
      <table>
        <thead><tr><th>#</th><th>Brinco</th><th>Animal</th><th style="text-align:right">Peso</th><th style="text-align:right">GMD</th><th>Hora</th><th></th></tr></thead>
        <tbody>
          ${sess.length===0?`<tr><td colspan="7" style="text-align:center;padding:36px;color:var(--muted)">Nenhum animal pesado ainda</td></tr>`:''}
          ${sess.map((r,i)=>`<tr>
            <td style="color:var(--muted)">${sess.length-i}</td>
            <td><span class="numero" style="font-size:15px">${escHtml(r.num||r.eid||'—')}</span></td>
            <td style="font-weight:600;font-size:13px">${r.sim?'<span style="color:var(--muted)">simulação</span>':escHtml(r.animalName||'—')}</td>
            <td style="text-align:right;font-weight:700">${r.weight.pt(1)} kg</td>
            <td style="text-align:right;font-size:12px;color:${r.gmd>=0.5?'var(--accent)':r.gmd!=null?'var(--warn)':'var(--muted)'}">${r.gmd!=null?r.gmd.pt(3)+' kg/dia':'—'}</td>
            <td style="font-size:12px;color:var(--muted)">${escHtml(r.time)}</td>
            <td><button class="btn-icon" title="Apagar esta pesagem" onclick="scaleRemoveRow(${i})">${ic('trash',16)}</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>

    ${on&&!s.simulador?`<div class="card">
      <div class="section-title mb-8" style="font-size:14px">${ic('info',15)} O que chegou do equipamento</div>
      <div class="text-xs text-muted mb-8">Se o peso não aparece, confira aqui. Letras embaralhadas: troque a velocidade. Nada: confira o cabo e a porta.</div>
      <div id="sc-linhas" style="font-family:monospace;font-size:12px;line-height:1.7"></div>
    </div>`:''}`;
  pintarLeitura();
}

// Atualiza só os números da tela: a balança manda várias leituras por segundo.
function pintarLeitura() {
  if (!balNaTela()||!$('sc-peso')) return;
  const s = scaleState, on = balLigada(), a = s.animalId?STATE.animals.find(x=>x.id===s.animalId):null;
  const cor = s.esperaSair?'var(--muted)':s.stable?'var(--accent)':on?'var(--text)':'var(--dim)';
  $('sc-peso').textContent = (s.lastWeight||0).pt(1); $('sc-peso').parentNode.style.color = cor;
  $('sc-arr').textContent = s.stable&&s.lastWeight ? arrobasDe(s.lastWeight).pt(1)+' @ de carcaça' : on?'Aguardando o animal parar na balança.':'';
  const chip = (e,txt,c)=>{ e.textContent=txt; e.style.color=`var(--${c})`; e.style.background=c==='muted'?'var(--bg)':`var(--${c}-dim)`; };
  chip($('sc-est'), s.esperaSair?'salvo':s.stable?'estável':on?'oscilando':'—', s.esperaSair||s.stable?'accent':on?'warn':'muted');
  chip($('sc-con'), s.simulador?'simulador':s.conexoes.length?s.conexoes.map(c=>c.nome).join(' + '):'desconectado', on?'accent':'muted');
  $('sc-eid').textContent = s.lastEid?`Brinco eletrônico ${s.lastEid}`:'';
  $('sc-animal').innerHTML = a?`${ic(a.sex==='F'?'female':'male',15)} ${escHtml(a.name||'Sem nome')} · nº ${escHtml(numAnimal(a))}`
    : s.simulador&&s.lastEid?'Animal simulado' : s.lastEid?`<span style="color:var(--warn)">Brinco não cadastrado. Digite o número do animal.</span>`:'<span style="color:var(--muted);font-weight:500">Aguardando o brinco</span>';
  const b=$('sc-salvar'); if(b){ const pode=a&&s.lastWeight>=BAL_MIN_KG&&!s.esperaSair; b.disabled=!pode; b.style.opacity=pode?'':'.4'; }
  const l=$('sc-linhas'); if(l) l.innerHTML = s.linhas.length?s.linhas.map(x=>`<div><span style="color:var(--dim)">${escHtml(x.h)}</span> <span style="color:${x.ok?'var(--accent)':'var(--muted)'}">${escHtml(x.t)}</span></div>`).join(''):'<span style="color:var(--muted)">Nada ainda.</span>';
}

// Número digitado (para quem não tem leitor de brinco)
window.balancaNumero=function(id){
  const s=scaleState, op=$('sc-opcoes'); if(op) op.innerHTML='';
  let a=null;
  if(id) a=STATE.animals.find(x=>x.id===id);
  else {
    const t=limparNumero($('sc-num')?.value||''); if(!t) return;
    const l=STATE.animals.filter(x=>x.status==='Ativo'&&normNum(numAnimal(x))===normNum(t));
    if(!l.length){ toast(`Nenhum animal ativo com o nº ${t}.`,'error'); $('sc-num').select(); return; }
    if(l.length>1){ op.innerHTML=`<div class="flex gap-8" style="flex-wrap:wrap">${ordenarPorNumero(l).map(x=>`<button type="button" class="btn btn-secondary btn-sm" onclick="balancaNumero(${jsAttr(x.id)})">${ic(x.sex==='F'?'female':'male',14)} ${escHtml(x.name||'sem nome')}</button>`).join('')}</div>`; return; }
    a=l[0];
  }
  if(!a) return;
  if(s.esperaSair&&a.id!==s.ultimoAnimalSalvo){ s.esperaSair=false; s.janela=[]; s.stable=false; }
  s.animalId=a.id; if($('sc-num')) $('sc-num').value=numAnimal(a);
  // brinco eletrônico lido e ainda sem dono: oferece guardar na ficha deste animal
  if(s.lastEid&&!a.eid&&!findAnimalByEid(s.lastEid)&&op){
    op.innerHTML=`<button type="button" class="btn btn-secondary btn-sm" onclick="balancaGuardarEid()">${ic('tag',14)} Guardar este brinco eletrônico na ficha</button>`;
  }
  pintarLeitura(); tentarSalvarSozinho();
};
window.balancaGuardarEid=async function(){
  const s=scaleState, a=STATE.animals.find(x=>x.id===s.animalId); if(!a||!s.lastEid||!guardWrite()) return;
  a.eid=s.lastEid; await saveState(); if($('sc-opcoes')) $('sc-opcoes').innerHTML=''; toast(`Brinco eletrônico guardado na ficha do nº ${numAnimal(a)}.`);
};

// ── Conectar ───────────────────────────────────────────────────────────────────
window.showScaleConnect=function(){
  const temSerial = !!(navigator.serial&&window.gadoAPI&&window.gadoAPI.onSerialPortas);
  const body=`
    <div class="form-group mb-12"><div class="label">Velocidade</div>
      <select id="sc-baud">${[9600,4800,2400,19200,38400,57600,115200].map(b=>`<option value="${b}">${b}${b===9600?' (a mais comum)':''}</option>`).join('')}</select>
      <div class="text-xs text-muted mt-4">Está no manual da balança ou do leitor. Na dúvida, comece com 9600.</div>
    </div>
    <button class="btn btn-primary" style="width:100%;padding:13px" onclick="procurarPortas()" ${temSerial?'':'disabled'}>${ic('plug',16)} Procurar equipamentos ligados</button>
    <div id="sc-portas" class="mt-12"></div>
    ${scaleState.conexoes.length?'':`<div class="divider"></div>
    <div class="flex items-center justify-between gap-10" style="flex-wrap:wrap"><div class="text-xs text-muted" style="flex:1;min-width:200px">Ainda não tem o equipamento? Conheça a tela com pesos inventados.</div>
    <button class="btn btn-secondary btn-sm" onclick="ligarSimulador()">Usar o simulador</button></div>`}`;
  openModal(`${ic('plug',18)} Conectar equipamento`,body,null);
};
window.ligarSimulador=function(){
  document.querySelectorAll('.modal-overlay').forEach(o=>o.remove());
  Object.assign(scaleState,{simulador:true,session:[],lastEid:'',animalId:'',lastWeight:0,stable:false,esperaSair:false}); renderScale();
};
let _ouvindoPortas=false, _baudPedido=9600;
window.procurarPortas=async function(){
  const cx=$('sc-portas'); if(!cx) return;
  _baudPedido=parseInt($('sc-baud').value,10)||9600;
  if(!_ouvindoPortas){ _ouvindoPortas=true; window.gadoAPI.onSerialPortas(mostrarPortas);
    navigator.serial.addEventListener('disconnect',e=>{ const c=scaleState.conexoes.find(x=>x.port===e.target); if(c) fecharConexao(c,'O equipamento foi desligado ou o cabo saiu.'); }); }
  cx.innerHTML='<div class="text-muted text-sm">Procurando...</div>';
  let port;
  try { port=await navigator.serial.requestPort(); }
  catch(e){ if($('sc-portas')&&!cx.dataset.lista) cx.innerHTML=semPortas(); return; }
  await abrirPorta(port,cx.dataset.nome||'Equipamento',_baudPedido);
};
const semPortas=()=>`<div class="alert-bar" style="background:var(--warn-dim);border:1px solid #e6a81744"><span class="alert-icon">${ic('warning',16)}</span><div class="text-xs" style="color:var(--warn)"><strong>Nenhuma porta encontrada.</strong> Confira se o cabo está ligado e se o programa (driver) do cabo USB está instalado no Windows. Depois toque em procurar de novo.</div></div>`;
function mostrarPortas(lista){
  const cx=$('sc-portas'); if(!cx){ window.gadoAPI.serialEscolher(''); return; }
  cx.dataset.lista='1';
  if(!lista||!lista.length){ cx.innerHTML=semPortas(); return; }
  const usadas=scaleState.conexoes.map(c=>c.nome);
  cx.innerHTML=`<div class="label mb-6">Escolha a porta</div>${lista.map(p=>{ const n=p.nome||p.descricao||'Porta'; return `
    <button type="button" class="btn btn-secondary mb-6" style="width:100%;justify-content:flex-start;text-align:left" ${usadas.includes(n)?'disabled':''} onclick="escolherPorta(${jsAttr(p.id)},${jsAttr(n)})">
      ${ic('plug',15)} <strong>${escHtml(n)}</strong>${p.descricao&&p.descricao!==n?` <span class="text-muted">· ${escHtml(p.descricao)}</span>`:''}${usadas.includes(n)?' · já ligada':''}</button>`;}).join('')}`;
}
window.escolherPorta=function(id,nome){ const cx=$('sc-portas'); if(cx) cx.dataset.nome=nome; window.gadoAPI.serialEscolher(id); };

async function abrirPorta(port,nome,baud){
  try { await port.open({baudRate:baud,dataBits:8,stopBits:1,parity:'none',bufferSize:4096}); }
  catch(e){ toast(`Não consegui abrir a ${nome}. Veja se outro programa está usando a balança.`,'error'); return; }
  const c={port,nome,baud,buf:'',ativa:true}; Object.assign(scaleState,{simulador:false}); scaleState.conexoes.push(c);
  document.querySelectorAll('.modal-overlay').forEach(o=>o.remove());
  toast(`${nome} aberta. Coloque um peso na balança para conferir.`,'success');
  if(balNaTela()) renderScale();
  lerPorta(c);
}
async function lerPorta(c){
  const texto=new TextDecoder('latin1');
  while(c.ativa&&c.port.readable){
    const leitor=c.leitor=c.port.readable.getReader();
    try {
      for(;;){
        const {value,done}=await leitor.read(); if(done) break;
        partirLinhas(c,texto.decode(value,{stream:true})).forEach(balancaRecebe);
        // equipamento que não termina a linha: lê o que chegou depois de uma pausa
        clearTimeout(c.tResto); c.tResto=setTimeout(()=>{ if(c.buf&&c.buf.trim().length>=2){ const l=c.buf; c.buf=''; balancaRecebe(l); } },350);
      }
    } catch(e){ /* ruído ou quadro perdido: o laço abre outro leitor */ }
    finally { try{ leitor.releaseLock(); }catch(e){} }
    if(c.ativa) await new Promise(r=>setTimeout(r,120));
  }
}
async function fecharConexao(c,motivo){
  if(!c.ativa) return; c.ativa=false; clearTimeout(c.tResto);
  scaleState.conexoes=scaleState.conexoes.filter(x=>x!==c);
  if(!scaleState.conexoes.length) Object.assign(scaleState,{lastEid:'',animalId:'',lastWeight:0,stable:false,esperaSair:false,janela:[],linhas:[]});
  if(motivo) toast(`${c.nome}: ${motivo}`,'warn');
  if(balNaTela()) renderScale();
  try{ if(c.leitor) await c.leitor.cancel(); }catch(e){}
  try{ await c.port.close(); }catch(e){}
}
window.scaleDisconnect=async function(){
  if(scaleState.simulador){ Object.assign(scaleState,{simulador:false,session:[],lastEid:'',lastWeight:0,stable:false}); renderScale(); return; }
  for(const c of scaleState.conexoes.slice()) await fecharConexao(c);
  toast('Equipamento desconectado.','warn'); renderScale();
};

// ── Simulador: só para conhecer a tela. Não grava em animal nenhum. ─────────────
window.scaleSimulateRead=function(){
  const s=scaleState; if(!s.simulador) return;
  s.lastEid='999000'+String(Math.floor(Math.random()*1e9)).padStart(9,'0'); s.animalId=''; s.stable=false; s.lastWeight=300+Math.random()*200; pintarLeitura();
  setTimeout(()=>{ if(!s.simulador) return;
    s.stable=true; s.lastWeight=Math.round(s.lastWeight*2)/2; pintarLeitura();
    setTimeout(()=>{ if(!s.simulador) return;
      s.session.unshift({sim:true,eid:s.lastEid,num:'',animalName:null,weight:s.lastWeight,gmd:null,time:new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})});
      Object.assign(s,{lastEid:'',lastWeight:0,stable:false}); if(balNaTela()) renderScale();
    },900);
  },1200);
};

// ── Salvar ─────────────────────────────────────────────────────────────────────
window.scaleSaveCurrent=async function(naMao){
  const s=scaleState, a=STATE.animals.find(x=>x.id===s.animalId), p=Math.round(s.lastWeight*10)/10;
  if(s.simulador||s.salvando||!a||!(p>=BAL_MIN_KG)) return;
  if(!naMao&&!s.stable) return;
  if(!guardWrite()) { s.autoSave=false; return; }
  const hoje=hojeISO(), ant=ultimaPesagemAntes(a.id,hoje);
  // peso muito diferente do último: não salva sozinho, espera a pessoa confirmar
  if(ant&&!naMao&&Math.abs(p-ant.weight)/ant.weight>0.35){
    if(s.avisou!==a.id+p){ s.avisou=a.id+p; toast(`Peso muito diferente do último (${nf(ant.weight)} kg). Confira e toque em Salvar pesagem.`,'warn'); }
    return;
  }
  s.salvando=true;
  if(!STATE.weightRecords) STATE.weightRecords=[];
  const mesma=STATE.weightRecords.find(w=>w.animalId===a.id&&w.date===hoje), pesoAntes=a.weight; let desfazer;
  if(mesma){ desfazer={tipo:'atualizou',rec:mesma,antes:mesma.weight}; mesma.weight=p; }
  else { const rec={id:uid(),animalId:a.id,weight:p,date:hoje,note:'Balança',source:'balança'}; STATE.weightRecords.push(rec); desfazer={tipo:'novo',rec}; }
  desfazer.animalId=a.id; desfazer.pesoAntes=pesoAntes; atualizarPesoAtual(a.id);
  await saveState();
  const dias=ant?diasEntre(ant.date,hoje):0;
  s.session.unshift({eid:s.lastEid,num:numAnimal(a),animalId:a.id,animalName:a.name||'',weight:p,gmd:ant&&dias>0?(p-ant.weight)/dias:null,
    time:new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),desfazer});
  Object.assign(s,{salvando:false,esperaSair:true,pesoSalvo:p,ultimoEidSalvo:s.lastEid,ultimoAnimalSalvo:a.id,lastEid:'',animalId:'',stable:false,janela:[]});
  toast(`${a.name||'Nº '+numAnimal(a)}: ${p.pt(1)} kg salvo.`,'success');
  if(balNaTela()){ renderScale(); const n=$('sc-num'); if(n&&!n.disabled) n.focus(); }
};
window.scaleRemoveRow=function(i){
  const r=scaleState.session[i]; if(!r) return;
  if(r.sim){ scaleState.session.splice(i,1); renderScale(); return; }
  confirmDialog(`Apagar a pesagem de <strong>${escHtml(r.animalName||'nº '+r.num)}</strong> (${r.weight.pt(1)} kg)?<br><span style="font-size:12px;color:var(--muted)">Ela sai também do histórico do animal.</span>`,async()=>{
    const d=r.desfazer; scaleState.session=scaleState.session.filter(x=>x!==r);
    if(d){ if(d.tipo==='novo') STATE.weightRecords=STATE.weightRecords.filter(w=>w.id!==d.rec.id);
      else { const w=STATE.weightRecords.find(x=>x.id===d.rec.id); if(w) w.weight=d.antes; }
      const a=STATE.animals.find(x=>x.id===d.animalId); if(a){ if(STATE.weightRecords.some(w=>w.animalId===a.id)) atualizarPesoAtual(a.id); else a.weight=d.pesoAntes; } }
    await saveState(); renderScale();
  });
};
window.scaleClearSession=function(){
  if(!scaleState.session.length) return;
  confirmDialog('Limpar a lista da tela?<br><span style="font-size:12px;color:var(--muted)">As pesagens já salvas nos animais continuam salvas.</span>',()=>{
    scaleState.session=[]; renderScale();
  });
};
window.exportScaleSession=function(){
  const lines=['Brinco;Brinco eletrônico;Animal;Peso (kg);GMD (kg/dia);Hora'];
  scaleState.session.forEach(r=>lines.push([celulaCsv(r.num||''),celulaCsv(r.eid||''),celulaCsv(r.sim?'simulação':r.animalName||''),r.weight.toFixed(1).replace('.',','),r.gmd!=null?r.gmd.toFixed(3).replace('.',','):'',r.time].join(';')));
  guardarCsv(`Pesagem_${hojeISO()}.csv`,'\ufeff'+lines.join('\r\n'));
};

// ── PRO: Integrações ──────────────────────────────────────────────────────────
function renderIntegrations() {
  $('topbar-actions').innerHTML='';
  $('content').innerHTML=`
    <div class="alert-bar mb-20" style="background:linear-gradient(135deg,#3a3110,#19241f);border:1px solid #c9a22755">
      <span class="alert-icon">${ic('tractor',20)}</span>
      <div class="text-xs" style="color:#e0c060">Recursos do plano <strong>PRO</strong>. Tirar uma foto de cada vez pelo <strong>Modo Campo</strong> funciona em todos os planos.</div>
    </div>

    <!-- FOTO PELO CELULAR (funcional) -->
    <div class="card mb-16" style="border-color:#3d8fe044">
      <div class="flex items-center gap-12 mb-10">
        ${icChip('phone',22,{bg:'#3d8fe0'})}
        <div style="flex:1">
          <div class="section-title" style="margin:0">Foto pelo Celular</div>
          <div class="text-muted text-sm">Mande várias fotos seguidas do celular para o computador, sem cabo e sem internet.</div>
        </div>
      </div>
      <div class="alert-bar mb-14" style="background:var(--info-dim);border:1px solid #3d8fe044">
        <span class="alert-icon">${ic('wifi',18)}</span>
        <div class="text-xs" style="color:var(--info)">O computador e o celular precisam estar na <strong>mesma rede WiFi</strong> (ou no hotspot do celular).
        As fotos não passam pela internet.</div>
      </div>
      <div id="photo-bridge-panel"><div class="text-muted text-sm">Carregando...</div></div>
    </div>

    <div class="grid-2 gap-16">
      ${[
        ['balance','Balança e leitor de brinco','O peso e o brinco eletrônico entram direto na ficha do animal','scale','ativo'],
        ['tag','Impressora de etiquetas','Zebra, Argox e compatíveis','','em breve'],
        ['chartBar','Cotação da arroba','O programa busca o preço na internet, uma vez por dia','prices','ativo'],
        ['cloud','Backup em nuvem','Google Drive e OneDrive','','em breve'],
      ].map(([icon,title,desc,page,status])=>`
        <div class="card ${page?'card-hover':''}" style="border-color:${status==='ativo'?'#c9a22744':'var(--border)'};${page?'cursor:pointer':'opacity:.65'}"
             ${page?`onclick="navigate(${jsAttr(page)})"`:''}>
          <div class="flex items-start gap-14">
            ${icChip(icon,22,{bg:status==='ativo'?'#c9a227':'#8899aa'})}
            <div style="flex:1">
              <div class="flex items-center gap-8">
                <div style="font-weight:700;font-size:15px">${title}</div>
                <span class="chip" style="background:${status==='ativo'?'#c9a22722':'var(--card)'};color:${status==='ativo'?'#c9a227':'var(--muted)'};font-size:10px">${status.toUpperCase()}</span>
              </div>
              <div class="text-muted text-sm mt-4">${desc}</div>
            </div>
          </div>
        </div>`).join('')}
    </div>`;
  loadPhotoBridgePanel();
}

// ══════════════════════════════════════════════════════════════════
// PONTE DE FOTOS DO CELULAR — front-end
// ══════════════════════════════════════════════════════════════════
async function loadPhotoBridgePanel(){
  const panel=$('photo-bridge-panel');
  if(!panel) return;
  if(!window.gadoAPI || !window.gadoAPI.photoBridgeStatus){
    panel.innerHTML=`<div class="text-muted text-sm">Disponível apenas no aplicativo instalado.</div>`;
    return;
  }
  const st=await window.gadoAPI.photoBridgeStatus();
  if(st.running){
    renderPhotoBridgeActive(st);
  } else {
    panel.innerHTML=`
      <button class="btn btn-primary" style="width:100%;padding:13px" onclick="startPhotoBridge()">
        ${ic('wifi',16)} Ligar recebimento de fotos
      </button>
      <div class="text-xs text-muted mt-8" style="text-align:center">Ao ligar, aparece um QR Code para o celular escanear.</div>`;
  }
}

function renderPhotoBridgeActive(st){
  const panel=$('photo-bridge-panel');
  if(!panel) return;
  const ip=(st.ips&&st.ips[0])||'localhost';
  const url=`http://${ip}:${st.port}/?t=${encodeURIComponent(st.token||'')}`;
  panel.innerHTML=`
    <div class="alert-bar mb-14" style="background:var(--accent-dim);border:1px solid #4a9e6e44">
      <span class="alert-icon">${ic('check',18)}</span>
      <div class="text-xs" style="color:var(--accent)">Recebimento <strong>ligado</strong>. Escaneie o QR Code com a câmera do celular.</div>
    </div>
    <div style="display:flex;gap:20px;flex-wrap:wrap;align-items:center;justify-content:center">
      <div style="background:#fff;padding:14px;border-radius:12px" id="pb-qr"></div>
      <div style="flex:1;min-width:200px">
        <div class="label">Ou digite no navegador do celular:</div>
        <div style="font-family:monospace;font-size:16px;font-weight:700;color:var(--info);background:var(--bg);padding:10px 12px;border-radius:8px;margin-top:6px;word-break:break-all">${url}</div>
        ${st.ips&&st.ips.length>1?`<div class="text-xs text-muted mt-6">Outros endereços: ${st.ips.slice(1).map(i=>escHtml(`http://${i}:${st.port}/?t=${encodeURIComponent(st.token||'')}`)).join(' · ')}</div>`:''}
        <div class="flex items-center gap-8 mt-14" style="padding:10px;background:var(--bg);border-radius:8px">
          <span style="font-size:20px">${ic('camera',20,'#3d8fe0')}</span>
          <div><div style="font-weight:700;font-size:18px;color:var(--accent)" id="pb-count">${st.pending||0}</div>
          <div class="text-xs text-muted">fotos aguardando</div></div>
        </div>
      </div>
    </div>
    <div class="flex gap-10 mt-16">
      <button class="btn btn-secondary" style="flex:1" onclick="refreshPhotoBridge()">${ic('refresh',15)} Atualizar</button>
      <button class="btn btn-danger" onclick="stopPhotoBridge()">${ic('x',15)} Desligar</button>
    </div>
    <div id="pb-photos" class="mt-14"></div>`;
  if(st.pending) refreshPhotoBridge();   // já havia foto esperando: mostra o botão de pôr nos animais

  // Gerar QR code
  setTimeout(()=>{
    const qrBox=$('pb-qr');
    if(qrBox && !desenharQR(qrBox,url,150)) qrBox.innerHTML='<div style="color:#000;font-size:11px;padding:20px">QR indisponível<br>use o endereço →</div>';
  },60);
}

window.startPhotoBridge=async function(){
  const r=await window.gadoAPI.photoBridgeStart();
  if(r.ok){
    toast('Recebimento de fotos ligado!','success');
    // Registrar listener de fotos recebidas
    if(window.gadoAPI.onPhonePhoto && !window._photoBridgeListener){
      window._photoBridgeListener=true;
      window.gadoAPI.onPhonePhoto((d)=>{
        toast(`Foto recebida do celular (brinco ${d.brinco})`,'success');
        const c=$('pb-count'); if(c) c.textContent=d.count;
        refreshPhotoBridge();
      });
    }
    const st=await window.gadoAPI.photoBridgeStatus();
    renderPhotoBridgeActive(st);
  } else {
    toast('Erro ao ligar: '+(r.error||''),'error');
  }
};

window.stopPhotoBridge=async function(){
  await window.gadoAPI.photoBridgeStop();
  toast('Recebimento desligado.','warn');
  loadPhotoBridgePanel();
};

window.refreshPhotoBridge=async function(){
  const st=await window.gadoAPI.photoBridgeStatus();
  const c=$('pb-count'); if(c) c.textContent=st.pending||0;
  // Mostrar prévia das fotos pendentes
  if(st.pending){
    const r=await window.gadoAPI.photoBridgeStatus();
    const box=$('pb-photos');
    // Buscar fotos sem consumir seria ideal, mas fetch consome — então
    // só mostramos o botão de aplicar
    if(box){   // chegou mais uma: o número do botão acompanha
      box.innerHTML=`<button class="btn btn-primary w-full" onclick="applyPhoneePhotos()">${ic('download',15)} ${st.pending===1?'Pôr a foto no animal':`Pôr as ${st.pending} fotos nos animais`}</button>`;
    }
  }
};

window.applyPhoneePhotos=async function(){
  const r=await window.gadoAPI.photoBridgeFetch();
  if(!r.ok || !r.photos.length){ toast('Nenhuma foto nova.','info'); return; }
  let applied=0, duvidas=[];
  for(const ph of r.photos){
    // v5.9: acha pelo NÚMERO exibido. Se o número existe em macho e em
    // fêmea, não adivinha — pergunta de quem é a foto.
    const cands=STATE.animals.filter(a=>a.status!=='Morto'&&normNum(numAnimal(a))===normNum(ph.brinco));
    const alvo=cands.length===1?cands[0]:(cands.length===0?STATE.animals.find(a=>a.id===ph.brinco):null);
    if(alvo){ alvo.photo=ph.image; applied++; }
    else duvidas.push({ph,cands:ordenarPorNumero(cands)});   // número repetido ou que não existe: pergunta, não perde a foto
  }
  await saveState();
  if(applied) toast(applied===1?'1 foto colocada na ficha do animal.':`${applied} fotos colocadas nas fichas dos animais.`,'success');
  const st=await window.gadoAPI.photoBridgeStatus();
  renderPhotoBridgeActive(st);
  if(duvidas.length) fotoPerguntarDono(duvidas,0);
};
// Pergunta, uma foto por vez, de quem ela é: número que existe em macho e em fêmea, ou que não existe. Fechar a janela pula só aquela foto.
function fotoPerguntarDono(duvidas,i){
  if(i>=duvidas.length) return;
  const {ph,cands}=duvidas[i], todos=cands.length?[]:ordenarPorNumero(STATE.animals.filter(a=>a.status==='Ativo'));
  const {overlay,close}=openModal(`${ic('camera',18)} Foto do celular (${i+1} de ${duvidas.length})`,`
    <div class="text-sm mb-12">${cands.length?`O número <strong>${escHtml(ph.brinco)}</strong> existe em mais de um animal.`:`Não há animal com o número <strong>${escHtml(ph.brinco||'em branco')}</strong>.`} De quem é esta foto?</div>
    <div style="text-align:center;margin-bottom:14px"><img src="${fotoSegura(ph.image)}" style="max-height:160px;border-radius:10px"></div>
    ${cands.length?`<div class="flex gap-10" style="flex-wrap:wrap">
      ${cands.map(a=>`<button type="button" class="btn btn-secondary" style="flex:1;min-width:140px;border-color:${corSexo(a.sex)}"
        data-dono="${escAttr(a.id)}">${ic(a.sex==='F'?'female':'male',16)} nº ${escHtml(numAnimal(a))} — ${escHtml(a.name||(a.sex==='F'?'fêmea':'macho'))}</button>`).join('')}
    </div>`:`<div class="flex gap-10"><select id="fd-a" style="flex:1"><option value="">Escolha o animal…</option>${todos.map(a=>`<option value="${escAttr(a.id)}">nº ${escHtml(numAnimal(a))}${a.name?' — '+escHtml(a.name):''} (${a.sex==='F'?'fêmea':'macho'})</option>`).join('')}</select>
      <button type="button" class="btn btn-primary" data-dono="">Usar nele</button></div>`}`,null,{aoFechar:()=>fotoPerguntarDono(duvidas,i+1)});
  overlay.querySelector('#modal-cancel').textContent='Pular esta foto';
  overlay.querySelectorAll('[data-dono]').forEach(b=>b.onclick=async()=>{
    const a=STATE.animals.find(x=>x.id===(b.dataset.dono||$('fd-a')?.value)); if(!a) return toast('Escolha o animal.','error');
    a.photo=ph.image; await saveState(); toast(`Foto colocada no nº ${numAnimal(a)}${a.name?' ('+a.name+')':''}.`,'success'); close();
  });
}



// ── SETTINGS ───────────────────────────────────────────────────────────────────
function renderSettings() {
  $('topbar-actions').innerHTML='';
  const bovTotal=STATE.animals.length;
  const othTotal=(STATE.otherAnimals||[]).length;
  $('content').innerHTML=`<div class="grid-2 gap-20">
    <div>
      <!-- BACKUP AUTOMÁTICO -->
      <div class="card mb-16" style="border-color:#4a9e6e33">
        <div class="section-title mb-4">${ic('shield',16)} Backup Automático</div>
        <div class="text-muted text-sm mb-14">${CELULAR?'Uma cópia por dia, guardada dentro do celular. Serve para voltar atrás depois de um erro. Se o celular se perder, ela se perde junto.':'Cópias de segurança salvas automaticamente no computador.'}</div>
        <div id="backup-panel"><div class="text-muted text-sm">Carregando...</div></div>
      </div>

      <div class="card mb-16">
        <div class="section-title mb-4">${ic(CELULAR?'share':'save',16)} ${CELULAR?'Cópia fora do celular':'Exportar & Importar'}</div>
        <div class="text-muted text-sm mb-16">${CELULAR?'Mande a fazenda inteira para você mesmo no WhatsApp, no Drive ou no e-mail. Com ela, você abre tudo em outro celular ou no computador.':'Leve seus dados para outro PC ou para o celular.'}</div>
        <div class="flex flex-col gap-10">
          <button class="btn btn-primary" onclick="exportData()" style="width:100%">${CELULAR?`${ic('share',16)} Mandar a cópia`:`${ic('upload',16)} Exportar todos os dados (.gado)`}</button>
          <button class="btn btn-secondary" onclick="importData()" style="width:100%">${ic('download',16)} ${CELULAR?'Abrir uma cópia':'Importar dados de outro aparelho'}</button>
          ${CELULAR?'':`<button class="btn btn-secondary" onclick="showUsarNoCelular()" style="width:100%">${ic('phone',16)} Usar no celular</button>`}
        </div>
        ${CELULAR?'<div id="cel-ultima" class="text-xs text-muted mt-10"></div>':''}
      </div>

      <!-- APARÊNCIA -->
      <div class="card mb-16">
        <div class="section-title mb-4">${ic('palette',16)} Aparência</div>
        <div class="text-muted text-sm mb-14">O tema claro é melhor em lugar com muito sol.</div>
        <div class="label mb-6">Tema</div>
        <div class="flex gap-10 mb-16">
          <button class="btn ${(STATE.settings?.theme||'dark')==='dark'?'btn-primary':'btn-secondary'}" style="flex:1" onclick="setTheme('dark')">${ic('moon',16)} Escuro</button>
          <button class="btn ${(STATE.settings?.theme)==='light'?'btn-primary':'btn-secondary'}" style="flex:1" onclick="setTheme('light')">${ic('sun',16)} Claro</button>
        </div>
        <div class="label mb-6">Animações</div>
        <div class="flex gap-10 mb-6">
          ${[[true,'Ligadas'],[false,'Desligadas']].map(([v,l])=>`<button class="btn ${(STATE.settings?.movimento!==false)===v?'btn-primary':'btn-secondary'}" style="flex:1" onclick="setMovimento(${v})">${l}</button>`).join('')}
        </div>
        <div class="text-muted text-xs mb-16">${STATE.settings?.movimento!==false&&!Mov.pode()?`Estão ligadas, mas pararam sozinhas: este ${APARELHO} está lento ou está com os efeitos desligados.`:`Em ${APARELHO} lento elas param sozinhas.`}</div>
        <div class="label mb-6">Tamanho da fonte / interface</div>
        <div class="text-muted text-xs mb-8">Aumenta ou diminui tudo na tela. Útil para telas grandes ou para enxergar melhor.</div>
        <div class="flex gap-6" style="flex-wrap:wrap">
          ${[['pequeno','Pequeno'],['normal','Normal'],['grande','Grande'],['maior','Maior'],['enorme','Enorme']]
            .map(([v,l])=>{
              const sel=(STATE.settings?.fontScale||'normal')===v;
              return `<button class="btn ${sel?'btn-primary':'btn-secondary'} btn-sm" style="flex:1;min-width:70px" onclick="setFontScale(${jsAttr(v)})">${l}</button>`;
            }).join('')}
        </div>
        <div class="flex items-center gap-8 mt-10" style="justify-content:center">
          <button class="btn-ghost" onclick="stepFontScale(-1)" title="Diminuir">A−</button>
          <span class="text-xs text-muted">ajuste rápido</span>
          <button class="btn-ghost" onclick="stepFontScale(1)" title="Aumentar">A+</button>
        </div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="label mb-6">Cores de macho e fêmea · nome da coluna do número</div>
        <div class="flex items-center gap-10">
          <span style="display:inline-flex;align-items:center;gap:4px">${ic('female',18)}<span style="width:14px;height:14px;border-radius:50%;background:${corSexo('F')}"></span></span>
          <span style="display:inline-flex;align-items:center;gap:4px">${ic('male',18)}<span style="width:14px;height:14px;border-radius:50%;background:${corSexo('M')}"></span></span>
          <span class="text-xs text-muted">coluna: <strong>${rotuloNum()}</strong></span>
          <button class="btn btn-secondary btn-sm" style="margin-left:auto" onclick="showBovineSettings()">${ic('palette',14)} Alterar</button>
        </div>
      </div>

      <!-- PREVISÃO DO TEMPO (6.9) -->
      <div class="card mb-16">
        <div class="section-title mb-4">${ic('cloudSun',16)} Previsão do tempo</div>
        <div class="text-muted text-sm mb-14">${Lida.cidadeDoTempo()?`No Painel, para <b>${escHtml(Lida.cidadeDoTempo())}</b>.`:'Mostra no Painel se vai chover nos próximos dias. Precisa de internet.'}</div>
        <button class="btn btn-secondary w-full" onclick="showWeatherCity()">${ic('cloudSun',16)} ${Lida.cidadeDoTempo()?'Mudar a cidade ou desligar':'Escolher a cidade'}</button>
      </div>

      <!-- CÂMERA / WEBCAM -->
      <div class="card mb-16 so-pc">
        <div class="section-title mb-4">${ic('camera',16)} Câmera / Webcam</div>
        <div class="text-muted text-sm mb-14">Escolha qual câmera o programa usa ao tirar foto dos animais pela webcam do PC (modo campo e escritório).</div>
        <div class="label mb-6">Câmera</div>
        <select id="cfg-webcam" onchange="setWebcam(this.value)" style="width:100%;font-size:15px;padding:12px;margin-bottom:10px">
          <option value="">Padrão do sistema</option>
        </select>
        <div class="flex gap-10">
          <button class="btn btn-secondary" style="flex:1" onclick="loadWebcamOptions()">${ic('refresh',15)} Procurar câmeras</button>
          <button class="btn btn-secondary" style="flex:1" onclick="testWebcam()">${ic('camera',15)} Testar</button>
        </div>
        <div id="cfg-webcam-hint" class="text-xs text-muted mt-8">Toque em "Procurar câmeras" e permita o acesso para ver os nomes das câmeras.</div>
      </div>

      <!-- MODALIDADE E CONFIGURAÇÕES DE REBANHO -->
      <div class="card mb-16" style="border-color:#4a9e6e33">
        <div class="section-title mb-4">${ic('cow',16)} Modalidade da Fazenda</div>
        <div class="text-muted text-sm mb-14">Define a atividade principal (cria, recria, engorda) e afeta os indicativos de venda.</div>
        <div class="grid-2 gap-8 mb-12">
          ${[['cria','Cria','Bezerros até desmama'],
             ['recria','Recria','Desmame até engorda'],
             ['engorda','Engorda','Terminação p/ abate'],
             ['misto','Misto / Ciclo Completo','Mais de uma atividade'],
            ].map(([v,l,d])=>{
              const sel=(STATE.farmProfile?.farmingMode||'misto')===v;
              return `<div onclick="setFarmingMode(${jsAttr(v)})" style="border:2px solid ${sel?'var(--accent)':'var(--border)'};border-radius:10px;padding:12px;cursor:pointer;background:${sel?'var(--accent-dim)':'var(--bg)'};transition:.15s">
                <div style="font-weight:700;font-size:13px;color:${sel?'var(--accent)':'var(--text)'}">${l}</div>
                <div class="text-xs text-muted mt-2">${d}</div>
              </div>`;
            }).join('')}
        </div>
        <button class="btn btn-secondary w-full" onclick="showBovineSettings()">${ic('settings',16)} Configurações de Rebanho (peso, idade, descarte, reprodução)</button>
      </div>

      <div class="card mb-16" style="border-color:#4a9e6e33">
        <div class="section-title mb-4">${ic('lock',16)} Senha do Modo Escritório</div>
        <div class="text-muted text-sm mb-10">Protege o Modo Escritório (financeiro, relatórios, configurações). Com uma senha definida, quem estiver no <strong>Modo Campo</strong> precisa dela para entrar no Escritório.</div>
        <div class="alert-bar mb-12" style="background:${hasOfficePassword()?'var(--accent-dim)':'var(--bg)'};border:1px solid ${hasOfficePassword()?'#4a9e6e44':'var(--border)'}">
          <span class="alert-icon">${ic(hasOfficePassword()?'check':'info',16)}</span>
          <div class="text-xs" style="color:${hasOfficePassword()?'var(--accent)':'var(--muted)'}">${hasOfficePassword()?'Senha ativada — o Modo Escritório está protegido.':'Sem senha — qualquer pessoa pode entrar no Modo Escritório.'}</div>
        </div>
        <button class="btn btn-secondary w-full" style="margin-bottom:${hasOfficePassword()?'8px':'0'}" onclick="showOfficePasswordModal()">${ic('lock',16)} ${hasOfficePassword()?'Trocar a senha':'Definir uma senha'}</button>
        ${hasOfficePassword()?`<button class="btn btn-ghost w-full" onclick="removeOfficePassword()" style="color:var(--danger)">${ic('x',16)} Remover a senha</button>`:''}
      </div>

      <div class="card mb-16">
        <div class="section-title mb-4">${ic('rocket',16)} Assistente de configuração</div>
        <div class="text-muted text-sm mb-10">Reabre o assistente de boas-vindas já preenchido com os dados
        atuais, para revisar o cadastro da propriedade e os pastos.
        <b>Não apaga nenhum animal, vacina ou lançamento.</b></div>
        <button class="btn btn-secondary w-full" onclick="rerunSetupWizard()">${ic('refresh',16)} Rodar o assistente de novo</button>
      </div>

      <div class="card mb-16">
        <div class="section-title mb-4">${ic('clipboard',16)} Telas do menu</div>
        <div class="text-muted text-sm mb-10">Não usa leite, lavoura ou contabilidade? Tire do menu. Nada é apagado, e dá para pôr de volta.</div>
        <button class="btn btn-secondary w-full" onclick="showMenuScreens()">${ic('settings',16)} Escolher as telas</button>
      </div>

      <div class="card" style="border-color:color-mix(in srgb,var(--danger) 35%,transparent)">
        <div class="section-title mb-4" style="color:var(--danger)">${ic('warning',16)} Zona de Perigo</div>
        ${exemplosAqui()?`<div class="text-muted text-sm mb-8"><b>Apagar os exemplos:</b> tira os ${nf(exemplosAqui())} animais de exemplo e o que veio com eles. O que você cadastrou fica.</div>
        <button class="btn btn-secondary" onclick="apagarExemplos()" style="width:100%">${ic('trash',16)} Apagar os exemplos</button>
        <div class="divider" style="margin:16px 0"></div>`:''}
        <div class="text-muted text-sm mb-8"><b>Restaurar dados iniciais:</b> apaga seus dados e volta aos animais de exemplo. A licença continua ativada.</div>
        <button class="btn btn-danger" onclick="resetToSeed()" style="width:100%">${ic('refresh',16)} Restaurar dados iniciais</button>
        <div class="divider" style="margin:16px 0"></div>
        <div class="text-muted text-sm mb-8"><b>Zerar o programa:</b> apaga <u>tudo</u> — dados <u>e</u> a licença. Ao abrir de novo, o programa volta à tela de entrada, como no primeiro acesso. A mesma chave (ou o mesmo teste) continua valendo neste ${APARELHO}.</div>
        <button class="btn btn-danger" onclick="zerarPrograma()" style="width:100%;background:#7a1f1f;border-color:#a33;color:#fff">${ic('trash',16)} Zerar o programa (voltar ao início)</button>
      </div>
    </div>

    <div>
      <!-- LICENÇA -->
      <div class="card mb-16" style="border-color:${escHtml((PLAN_META[LICENSE_INFO.plan]||PLAN_META.C).color)}44;background:linear-gradient(135deg,#1a3a2b,#19241f)">
        <div class="flex items-center gap-12 mb-12">
          <span style="font-size:32px">${ic('key',16)}</span>
          <div style="flex:1">
            <div class="label">${ehTeste()?'Teste grátis de':'Licença ativada para'}</div>
            <div style="font-weight:700;font-size:16px;color:var(--accent)">${escHtml(LICENSE_INFO.farmName||'—')}</div>
          </div>
          <div>${planBadgeHTML(true)}</div>
        </div>
        <div class="divider"></div>
        <div class="grid-2 gap-10">
          <div><div class="label">Plano</div><div style="font-weight:600;font-size:14px;color:${escHtml((PLAN_META[LICENSE_INFO.plan]||PLAN_META.C).color)}">${escHtml(LICENSE_INFO.semChave?'Só consulta':LICENSE_INFO.planName||'—')}</div></div>
          <div><div class="label">Validade</div><div style="font-weight:600;font-size:14px;color:${LICENSE_INFO.expired?'#ff9d9d':(LICENSE_INFO.renova?mensalidadeAtrasada():LICENSE_INFO.daysLeft<=30)?'#ffd166':'#e2e8f0'}">${LICENSE_INFO.semChave?'digite a chave':LICENSE_INFO.daysLeft>3000?'sem data para vencer':LICENSE_INFO.renova&&!LICENSE_INFO.expired?mensalidadeAtrasada()?'até '+diaBR(LICENSE_INFO.fim)+'. Falta o pagamento':'até '+diaBR(LICENSE_INFO.pagoAte||LICENSE_INFO.fim)+', renova sozinho':LICENSE_INFO.fim?(LICENSE_INFO.expired?'terminou em ':'até ')+diaBR(LICENSE_INFO.fim)+(LICENSE_INFO.expired?'':LICENSE_INFO.daysLeft===0?' (último dia)':' ('+nDias(LICENSE_INFO.daysLeft)+')'):nDias(LICENSE_INFO.daysLeft)}</div></div>
        </div>
        <div class="mt-12">
          <div class="flex justify-between mb-4">
            <span class="label" style="margin:0">Animais cadastrados</span>
            <span style="font-size:12px;font-weight:600">${animalCount()} / ${LICENSE_INFO.limit>=999999?'ilimitado':LICENSE_INFO.limit}</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${LICENSE_INFO.limit>=999999?4:Math.min((animalCount()/LICENSE_INFO.limit)*100,100)}%;background:${atAnimalLimit()?'var(--danger)':'var(--accent)'}"></div></div>
        </div>
        <div class="divider"></div>
        <div class="flex justify-between items-center">
          <div>
            <div class="label">Código deste ${APARELHO}</div>
            <div style="font-family:monospace;font-size:16px;font-weight:700;color:var(--gold);letter-spacing:2px">${escHtml(LICENSE_INFO.machineCode||'—')}</div>
          </div>
          <button class="btn-ghost" onclick="copyMachineCode(${jsAttr(LICENSE_INFO.machineCode||'')})">${ic('clipboard',16)} Copiar</button>
        </div>
        <div class="text-xs text-muted mt-6">${ehTeste()?`O teste vale para este ${APARELHO}.`:'A mesma chave vale em 1 computador e 2 celulares.'} Para trocar de ${APARELHO}${temAssinatura()?'':', renovar ou mudar de plano'}, chame <strong style="color:#8fd3ae">${CONTATO.arroba}</strong> no Instagram e informe este código.</div>
        ${temAssinatura()?`<div class="flex gap-8 mt-14">
          <button class="btn" style="flex:1;justify-content:center;background:#ffffff;color:#14432c" onclick="${mensalidadeAtrasada()?'pagarMensalidade()':'abrirPlanos()'}">${ehTeste()?'Escolher um plano':mensalidadeAtrasada()?'Pagar agora':LICENSE_INFO.renova?'Trocar de plano':'Ver os planos'}</button>
          ${LICENSE_INFO.renova?`<button class="btn-ghost" style="flex:1;justify-content:center" onclick="pedirCancelamento()">Cancelar a assinatura</button>`:''}
        </div>`:''}
        <div class="flex gap-8 mt-12">
          <button class="btn-ghost" style="flex:1;justify-content:center" onclick="atualizarLicenca()">${ic('refresh',15)} Atualizar licença</button>
          <button class="btn-ghost" style="flex:1;justify-content:center" onclick="showActivationScreen()">${ic('key',15)} Digitar uma chave</button>
        </div>
      </div>

      <!-- PROPRIEDADES -->
      <div class="card mb-16">
        <div class="flex justify-between items-center mb-4">
          <div class="section-title">${ic('farm',16)} Propriedades</div>
          <button class="btn btn-secondary btn-sm" onclick="showPropertyForm()">+ Nova</button>
        </div>
        <div class="text-muted text-sm mb-12">Guarde o nome, a área e a cidade de outras fazendas suas. É só um cadastro: não separa o rebanho nem as contas.</div>
        ${(STATE.properties||[]).length===0?'<div class="text-muted text-sm">Nenhuma propriedade extra cadastrada.</div>':''}
        ${(STATE.properties||[]).map(p=>`
          <div class="flex justify-between items-center mb-8" style="padding:10px;background:var(--bg);border-radius:8px">
            <div><div style="font-weight:600;font-size:13px">${escHtml(p.name)}</div>
            <div class="text-xs text-muted">${p.area?p.area+' ha':''}${p.city?` · ${escHtml(p.city)}`:''}</div></div>
            <div class="flex gap-4">${btEditar(`showPropertyForm(${jsAttr(p.id)})`)}<button class="btn-icon" title="Excluir" onclick="delProperty(${jsAttr(p.id)})">${ic('trash',16)}</button></div>
          </div>`).join('')}
      </div>

      <div class="card">
        <div class="section-title mb-12">${ic('chartBar',16)} Resumo do Banco</div>
        ${[
          ['Bovinos cadastrados', bovTotal],
          ['Bovinos ativos', STATE.animals.filter(a=>a.status==='Ativo').length],
          ['Outros animais', othTotal],
          ['Óbitos', STATE.deaths.length],
          ['Eventos reprodutivos', STATE.reproEvents.length],
          ['Aplicações de vacinas', STATE.applications.length],
          ['Pesagens registradas', STATE.weightRecords.length],
          ['Lançamentos financeiros', STATE.financial.length],
          ['Itens de patrimônio', (STATE.assets||[]).length],
          ['Anotações', (STATE.notes||[]).length],
          ['Funcionários', (STATE.workers||[]).length],
          ['Registros de preço @', (STATE.priceHistory||[]).length],
          ['Pastos', STATE.pastures.length],
        ].map(([k,v])=>`<div class="flex justify-between mb-8"><span class="text-muted text-sm">${k}</span><span style="font-weight:600;font-size:14px">${v}</span></div>`).join('')}
      </div>
    </div>
  </div>`;
  loadBackupPanel();
  setTimeout(()=>{ if($('cfg-webcam')) refreshWebcamList(false); },120);
}

// ── Câmera / Webcam: listar, escolher e testar ──
window.refreshWebcamList=async function(unlock){
  const sel=$('cfg-webcam'), hint=$('cfg-webcam-hint');
  if(!sel) return;
  if(!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices){ if(hint) hint.textContent='Este dispositivo não permite listar câmeras.'; return; }
  let tmp=null;
  if(unlock){
    if(hint) hint.textContent='Procurando câmeras…';
    try{ tmp=await navigator.mediaDevices.getUserMedia({video:true,audio:false}); }catch(e){}
  }
  try{
    const devs=await navigator.mediaDevices.enumerateDevices();
    const cams=devs.filter(d=>d.kind==='videoinput');
    if(tmp) tmp.getTracks().forEach(t=>t.stop());
    const cur=(STATE.settings&&STATE.settings.webcamId)||'';
    sel.innerHTML='<option value="">Padrão do sistema</option>'+
      cams.map((c,i)=>`<option value="${escHtml(c.deviceId)}" ${c.deviceId===cur?'selected':''}>${escHtml(c.label||('Câmera '+(i+1)))}</option>`).join('');
    if(hint){
      if(!cams.length) hint.textContent='Nenhuma câmera encontrada. Conecte uma webcam ao computador.';
      else if(cams.some(c=>!c.label)) hint.textContent='Toque em "Procurar câmeras" e permita o acesso para ver os nomes.';
      else hint.textContent=`${qtos(cams.length,'câmera encontrada','câmeras encontradas')}. A escolhida é usada nas fotos.`;
    }
  }catch(e){ if(tmp) tmp.getTracks().forEach(t=>t.stop()); if(hint) hint.textContent='Não foi possível listar as câmeras.'; }
};
window.loadWebcamOptions=function(){ return refreshWebcamList(true); };
window.setWebcam=async function(id){
  if(!STATE.settings) STATE.settings={};
  STATE.settings.webcamId=id||'';
  await saveState();
  toast(id?'Câmera definida!':'Usando a câmera padrão do sistema.','success');
};
window.testWebcam=function(){
  const ov=document.createElement('div');
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px';
  ov.innerHTML=`
    <div style="color:#fff;font-weight:700;margin-bottom:12px">Pré-visualização da câmera</div>
    <video id="cfgwc-v" autoplay playsinline style="max-width:100%;max-height:70vh;border-radius:12px;background:#000"></video>
    <div id="cfgwc-err" style="color:#e05252;display:none;text-align:center;padding:12px"></div>
    <button class="btn btn-secondary" id="cfgwc-close" style="margin-top:18px;padding:12px 28px">Fechar</button>`;
  document.body.appendChild(ov);
  let stream=null;
  const cleanup=()=>{ if(stream)stream.getTracks().forEach(t=>t.stop()); ov.remove(); };
  ov.querySelector('#cfgwc-close').onclick=cleanup;
  navigator.mediaDevices.getUserMedia({video:getWebcamConstraints(),audio:false})
    .then(s=>{ stream=s; ov.querySelector('#cfgwc-v').srcObject=s; })
    .catch(e=>{ const er=ov.querySelector('#cfgwc-err'); er.style.display='block'; er.textContent='Não foi possível abrir esta câmera. Tente "Padrão do sistema" ou outra opção.'; });
};

// ── Backup UI ──────────────────────────────────────────────────────────────────
async function loadBackupPanel(){
  const el=$('backup-panel'); if(!el) return;
  if(!window.gadoAPI){el.innerHTML='<div class="text-muted text-sm">Disponível apenas no app instalado.</div>';return;}
  const res=await window.gadoAPI.backupConfig();
  const cfg=res.cfg||{};
  el.innerHTML=`
    <label class="checkbox-row mb-12"><input type="checkbox" id="bk-on" ${cfg.enabled?'checked':''} onchange="saveBackupCfg()"> Backup automático ativado</label>
    <div class="form-group mb-12">
      <div class="label">Fazer backup a cada</div>
      <select id="bk-int" onchange="saveBackupCfg()">
        ${[[1,'1 dia'],[3,'3 dias'],[7,'7 dias (semanal)'],[15,'15 dias'],[30,'30 dias (mensal)']]
          .map(([v,l])=>`<option value="${v}" ${cfg.intervalDays===v?'selected':''}>${l}</option>`).join('')}
      </select>
    </div>
    <div class="form-group mb-12 so-pc">
      <div class="label">Cópia extra (pendrive / pasta)</div>
      <div class="flex gap-8">
        <input id="bk-path" value="${escAttr(cfg.extraPath||'')}" placeholder="Nenhuma pasta escolhida" readonly style="flex:1;font-size:12px">
        <button class="btn btn-secondary btn-sm" onclick="chooseBackupFolder()">${ic('folder',15)} Escolher</button>
      </div>
      <div class="text-xs text-muted mt-4">Se escolher um pendrive, o backup é copiado para lá também.</div>
    </div>
    <button class="btn btn-primary" style="width:100%" onclick="backupNow()">${ic('shield',16)} ${CELULAR?'Guardar uma cópia aqui':'Fazer backup agora'}</button>
    <div class="text-xs text-muted mt-8">Último backup: ${cfg.lastBackup?dataLocal(cfg.lastBackup).toLocaleString('pt-BR'):'nunca'}</div>
    ${cfg.extraPath&&cfg.copiaExtra?(cfg.copiaExtra.ok
      ?`<div class="text-xs text-muted mt-4">Última cópia no pendrive: ${escHtml(dataLocal(cfg.copiaExtra.quando).toLocaleString('pt-BR'))}</div>`
      :`<div class="text-xs mt-4" style="color:var(--danger)">A última cópia no pendrive falhou (${escHtml(dataLocal(cfg.copiaExtra.quando).toLocaleString('pt-BR'))})${cfg.copiaExtra.motivo==='cheio'?': o pendrive está cheio':''}. Os backups do computador continuam sendo feitos.</div>`):''}
    ${res.list&&res.list.length?`
      <div class="divider"></div>
      <div class="label mb-8">Backups salvos (${res.list.length})</div>
      <div style="max-height:160px;overflow-y:auto">
        ${res.list.map(b=>`<div class="flex justify-between items-center mb-6" style="padding:8px;background:var(--bg);border-radius:6px">
          <div><div style="font-size:12px">${dataLocal(b.date).toLocaleString('pt-BR')}</div>
          <div class="text-xs text-muted">${(b.size/1024).pt(0)} KB</div></div>
          <button class="btn-ghost btn-sm" onclick="restoreBackup(${jsAttr(b.name)})">${ic('refresh',16)} Restaurar</button>
        </div>`).join('')}
      </div>`:''}`;
}
window.saveBackupCfg=async function(){
  if(!window.gadoAPI)return;
  await window.gadoAPI.backupConfig({enabled:$('bk-on').checked,intervalDays:parseInt($('bk-int').value)});
  toast('Configuração salva!');
};
window.chooseBackupFolder=async function(){
  const r=await window.gadoAPI.chooseBackupFolder();
  if(r.ok){toast('Pasta configurada!');loadBackupPanel();}
};
window.backupNow=async function(){
  const r=await window.gadoAPI.backupNow(STATE);
  if(r.ok){toast('Backup criado com sucesso!');if(r.copiaExtraFalhou)avisarPendrive(r.copiaExtraFalhou);loadBackupPanel();}
  else toast('Erro: '+r.error,'error');
};
window.restoreBackup=function(path){
  if(!exigirEscritorio()) return;
  confirmDialog('Restaurar este backup? Todos os dados atuais serão SUBSTITUÍDOS. Antes, o programa guarda um backup do que está aqui.',async()=>{
    const r=await window.gadoAPI.backupRestore(path);
    if(r.ok&&r.payload?.data&&!dadosImportadosValidos(limparDadosImportados(r.payload.data))){
      toast('Backup inválido ou danificado. Nada foi alterado.','error'); return;
    }
    if(r.ok&&r.payload?.data){
      if(!await backupAntesDeSubstituir())return;
      STATE=manterConfigLocal(garantirEstrutura(limparDadosImportados(r.payload.data),true),STATE);
      ['otherAnimals','assets','maintenance','rainfall','milkRecords','notes','workers','workLogs','priceHistory','properties'].forEach(k=>{if(!STATE[k])STATE[k]=[];});
      if(!STATE.settings)STATE.settings={theme:'dark'};
      await saveState();toast('Backup restaurado!');navigate('dashboard');
    } else toast('Erro ao restaurar','error');
  });
};

// ── Tema ───────────────────────────────────────────────────────────────────────
window.setTheme=async function(t){
  if(!STATE.settings)STATE.settings={};
  STATE.settings.theme=t;
  await Mov.tema(()=>{ applyTheme(t); if(currentPage==='settings') renderSettings(); trocarIconeTema(); });
  await saveState();
};
// 6.5: animações ligadas ou desligadas (o programa também desliga sozinho em computador lento)
window.setMovimento=async function(v){
  if(!STATE.settings)STATE.settings={};
  STATE.settings.movimento=!!v;
  Mov.ligar(!!v); Mov.trilho();
  await saveState();
  renderSettings();
};
function trocarIconeTema(){ const b=$('theme-toggle-btn'); if(b) b.innerHTML=ic(STATE.settings?.theme==='light'?'moon':'sun',18); }
function applyTheme(t){
  document.documentElement.setAttribute('data-theme',t==='light'?'light':'dark');
}

// ── ESCALA DA FONTE / INTERFACE ──────────────────────────────────────────────
const FONT_SCALES = ['pequeno','normal','grande','maior','enorme'];
const FONT_SCALE_FACTORS = { pequeno:0.85, normal:1.0, grande:1.15, maior:1.30, enorme:1.5 };
// A barra do alto não esconde botão: quando não cabe tudo (janela menor ou letra grande), os botões da tela descem
// para uma segunda linha. Antes, os últimos ficavam para fora da janela, sem ter como tocar.
function ajustarTopo(){ const t=$('topbar'); if(!t) return; t.classList.remove('cheia'); if(t.scrollWidth>t.clientWidth+1) t.classList.add('cheia'); }
window.addEventListener('resize',ajustarTopo);
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(ajustarTopo);
function applyFontScale(scale){
  const s = FONT_SCALES.includes(scale) ? scale : 'normal';
  // Preferir o zoom nativo do Electron (escala perfeita, com scroll correto).
  // Se não houver (navegador comum), usa o atributo CSS data-fontscale.
  if(window.gadoAPI && window.gadoAPI.setZoom){
    window.gadoAPI.setZoom(FONT_SCALE_FACTORS[s] || 1.0);
    document.documentElement.setAttribute('data-fontscale','normal'); // evita zoom duplo
  } else {
    document.documentElement.setAttribute('data-fontscale', s);
  }
}
window.setFontScale=async function(scale){
  if(!STATE.settings) STATE.settings={};
  STATE.settings.fontScale = FONT_SCALES.includes(scale)?scale:'normal';
  applyFontScale(STATE.settings.fontScale);
  await saveState();
  if(currentPage==='settings') renderSettings();
};
window.stepFontScale=async function(dir){
  if(!STATE.settings) STATE.settings={};
  const cur = STATE.settings.fontScale || 'normal';
  let idx = FONT_SCALES.indexOf(cur);
  idx = Math.max(0, Math.min(FONT_SCALES.length-1, idx + (dir>0?1:-1)));
  await setFontScale(FONT_SCALES[idx]);
};

// Menu rápido de tamanho de fonte (aberto pelo botão "A" no topbar)
window.showFontMenu=function(ev){
  if(ev) ev.stopPropagation();
  // Remover menu anterior se houver
  const old=document.getElementById('font-menu-pop'); if(old){old.remove();return;}
  const cur=STATE.settings?.fontScale||'normal';
  const labels={pequeno:'Pequeno',normal:'Normal',grande:'Grande',maior:'Maior',enorme:'Enorme'};
  const pop=document.createElement('div');
  pop.id='font-menu-pop';
  pop.style.cssText='position:fixed;top:52px;right:80px;background:var(--card);border:1px solid var(--border);border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.4);padding:8px;z-index:9999;min-width:180px';
  pop.innerHTML=`
    <div class="label" style="padding:4px 8px 8px">Tamanho da interface</div>
    ${FONT_SCALES.map(s=>`
      <button onclick="setFontScale(${jsAttr(s)});document.getElementById('font-menu-pop')?.remove()" 
        style="display:flex;align-items:center;justify-content:space-between;width:100%;padding:9px 10px;border:none;background:${s===cur?'var(--accent-dim)':'transparent'};color:${s===cur?'var(--accent)':'var(--text)'};border-radius:7px;cursor:pointer;font-family:inherit;font-size:${s==='pequeno'?12:s==='normal'?13:s==='grande'?15:s==='maior'?17:19}px;font-weight:${s===cur?700:500};margin-bottom:2px">
        <span>${labels[s]}</span>${s===cur?ic('check',14):''}
      </button>`).join('')}`;
  document.body.appendChild(pop);
  // Fechar ao tocar fora
  setTimeout(()=>{
    const closer=(e)=>{if(!pop.contains(e.target)&&e.target.id!=='font-btn'){pop.remove();document.removeEventListener('click',closer);}};
    document.addEventListener('click',closer);
  },50);
};

// Alternar tema pelo botão do topbar
window.toggleTheme=async function(){
  if(!STATE.settings) STATE.settings={};
  const novo = (STATE.settings.theme==='light') ? 'dark' : 'light';
  STATE.settings.theme = novo;
  // O ícone do botão acompanha (sol no modo escuro, lua no modo claro)
  await Mov.tema(()=>{ applyTheme(novo); trocarIconeTema(); if(currentPage==='settings') renderSettings(); });
  await saveState();
  toast(novo==='light'?'Tema claro ativado':'Tema escuro ativado','info');
};

// Trocar modalidade da fazenda (cria/recria/engorda/misto) nas Configurações
window.setFarmingMode=async function(mode){
  if(!STATE.farmProfile) STATE.farmProfile={};
  STATE.farmProfile.farmingMode = mode;
  await saveState();
  const nomes={cria:'Cria',recria:'Recria',engorda:'Engorda',misto:'Misto / Ciclo Completo'};
  toast('Modalidade alterada para: '+(nomes[mode]||mode),'success');
  renderSettings();
};

// ── Propriedades ───────────────────────────────────────────────────────────────
window.showPropertyForm=function(editId){
  const ex=(STATE.properties||[]).find(p=>p.id===editId);
  const body=`
    <div class="form-group mb-12"><div class="label">Nome da propriedade *</div><input id="pp-n" placeholder="Ex: Fazenda Boa Vista"></div>
    <div class="grid-2 gap-12 mb-12">
      <div class="form-group"><div class="label">Área (hectares)</div><input type="number" id="pp-a" placeholder="Ex: 120"></div>
      <div class="form-group"><div class="label">Cidade/UF</div><input id="pp-c" placeholder="Ex: Uberaba/MG"></div>
    </div>
    <div class="form-group"><div class="label">Observações</div><textarea id="pp-o" rows="2"></textarea></div>`;
  openModal(`${ic('farm',18)} ${ex?'Editar':'Nova'} Propriedade`,body,async close=>{
    const n=$('pp-n').value.trim();
    if(!n){toast('Informe o nome!','error');return;}
    guardarEm('properties',ex,{name:n,area:parseFloat($('pp-a').value)||0,city:$('pp-c').value.trim(),notes:$('pp-o').value.trim()});
    await saveState();toast(ex?'Propriedade atualizada!':'Propriedade cadastrada!');close();renderSettings();
  });
  if(ex) preencher({'pp-n':ex.name,'pp-a':ex.area||'','pp-c':ex.city,'pp-o':ex.notes});
};
window.delProperty=function(id){confirmDialog('Remover propriedade?',async()=>{STATE.properties=STATE.properties.filter(p=>p.id!==id);await saveState();renderSettings();});};
window.exportData=async function(){if(!exigirEscritorio())return;if(!window.gadoAPI){toast('Disponível no app instalado.','warn');return;}const r=await window.gadoAPI.exportData(STATE);if(r.ok){toast(r.como==='mandou'?'Cópia mandada. Confira se ela chegou.':r.como==='baixou'?'Cópia guardada na pasta de downloads do celular.':`Exportado! ${r.filePath.split(/[\\/]/).pop()}`);if(window.Cel)Cel.copiou();}else if(!r.cancelled)toast('Erro: '+r.error,'error');};
// Troca os dados daqui pelos de uma cópia escolhida. Devolve true quando trocou. novo: ainda não há nada para guardar antes.
async function trocarPelaCopia(r,novo){
  const d=r&&r.ok&&r.payload?r.payload.data:null;
  if(!d||!dadosImportadosValidos(limparDadosImportados(d))){ if(!r||!r.cancelled) toast((r&&r.error)||'Arquivo inválido: não é uma cópia do GadoControl. Nada foi alterado.','error'); return false; }
  if(!novo&&!await backupAntesDeSubstituir()) return false;
  STATE=manterConfigLocal(garantirEstrutura(limparDadosImportados(d),true),STATE);
  await saveState(); return true;
}
window.importData=async function(){if(!exigirEscritorio())return;if(!window.gadoAPI){toast('Disponível no app instalado.','warn');return;}confirmDialog(`${CELULAR?'Abrir a cópia':'Importar'} vai SUBSTITUIR todos os dados atuais. Antes, o programa guarda um backup do que está aqui. Continuar?`,async()=>{if(await trocarPelaCopia(await window.gadoAPI.importData())){toast('Importado com sucesso! O que havia antes ficou guardado num backup.');navigate('dashboard');}});};
// 7.0: aparelho novo de quem já usa. Abre a cópia direto do primeiro passo do assistente.
window.wizOpenCopy=async function(){
  if(!window.gadoAPI||!await trocarPelaCopia(await window.gadoAPI.importData(),true)) return;
  STATE.settings={...(STATE.settings||{}),setupDone:true}; await saveState();
  const n=STATE.animals.length; wizData={ profile:{}, pastures:[], keepExamples:true }; await startApp(); setTimeout(()=>toast(`Pronto! ${n} ${n===1?'animal veio':'animais vieram'} na cópia.`,'success'),1300);   // a moldura do programa entra 0,7 s depois
};
// ── Dados de exemplo (6.5) ────────────────────────────────────────────────────
// O assistente dizia "depois é só apagar em Configurações", mas só dava para zerar o programa inteiro.
// Sai o que veio no exemplo (e o que foi lançado nos animais dele); fica tudo o que a pessoa cadastrou.
const doExemplo = k => new Set(((window.SEED_DATA||{})[k]||[]).map(x=>x.id));
function exemplosAqui() {
  const E=window.SEED_DATA||{}, a=doExemplo('animals'), o=doExemplo('otherAnimals');
  const n=STATE.animals.filter(x=>a.has(x.id)).length+(STATE.otherAnimals||[]).filter(x=>o.has(x.id)).length;
  if(!n||STATE.settings?.exemplos) return n;
  // Fazenda de antes da 6.5: só oferece se os animais estiverem iguaizinhos aos do exemplo.
  const base=new Map((E.animals||[]).map(x=>[x.id,x])), meus=STATE.animals.filter(x=>a.has(x.id));
  return meus.length===a.size&&meus.every(x=>{ const e=base.get(x.id); return x.name===e.name&&x.weight===e.weight&&x.status===e.status&&x.lot===e.lot; }) ? n : 0;
}
window.apagarExemplos=function() {
  if(!exigirEscritorio()) return;
  const n=exemplosAqui(); if(!n) return toast('Não há dados de exemplo aqui.','info');
  confirmDialog(`Apagar os <b>${nf(n)} animais de exemplo</b> e o que veio com eles (vacinas aplicadas, lançamentos, patrimônio, chuvas)?<br><br>O que você cadastrou fica. Antes, o programa guarda um backup.`,async()=>{
    if(!await backupAntesDeSubstituir()) return;
    const a=new Set([...doExemplo('animals'),...doExemplo('otherAnimals')]);
    // produto, lote ou funcionário do exemplo que a pessoa já usou em lançamento dela: fica
    const meu=k=>{ const e=doExemplo(k); return (STATE[k]||[]).filter(x=>!e.has(x.id)); };
    const emUso={ stock:new Set([...meu('stockMoves').map(m=>m.itemId),...meu('feedPlans').flatMap(p=>(p.itens||[]).map(i=>i.itemId))]), groups:new Set(meu('animals').map(x=>x.groupId)), workers:new Set([...(STATE.workLogs||[]),...meu('tasks'),...meu('daysOff')].map(x=>x.workerId)) };
    ['animals','otherAnimals','deaths','reproEvents','applications','financial','assets','maintenance','rainfall','weightRecords','milkRecords','workers',...LISTAS_DA_LIDA].forEach(k=>{ const e=doExemplo(k); STATE[k]=(STATE[k]||[]).filter(x=>(!e.has(x.id)||(emUso[k]&&emUso[k].has(x.id)))&&!a.has(x.animalId)); });
    STATE.applications.forEach(v=>{ if(Array.isArray(v.animalIds)){ v.animalIds=v.animalIds.filter(i=>!a.has(i)); v.animalCount=v.animalIds.length; } });
    STATE.treatments=STATE.treatments.filter(v=>{ v.animalIds=(v.animalIds||[]).filter(i=>!a.has(i)); return v.animalIds.length; });
    STATE.incidents=STATE.incidents.filter(v=>{ v.animalIds=(v.animalIds||[]).filter(i=>!a.has(i)); return v.animalIds.length; });
    const semEx=l=>(l||[]).filter(i=>!a.has(i));
    STATE.turnouts=STATE.turnouts.filter(v=>{ v.bullIds=semEx(v.bullIds); v.cowIds=semEx(v.cowIds); return v.bullIds.length; });
    STATE.iatf=STATE.iatf.filter(v=>{ v.cowIds=semEx(v.cowIds); (v.lotes||[]).forEach(x=>{ x.ids=semEx(x.ids); }); return v.cowIds.length; });
    STATE.checks=STATE.checks.filter(v=>{ v.prenhes=semEx(v.prenhes); v.vazias=semEx(v.vazias); return v.prenhes.length+v.vazias.length; });
    STATE.counts=STATE.counts.filter(c=>{ c.ids=(c.ids||[]).filter(i=>!a.has(i)); c.vistos=(c.vistos||[]).filter(i=>!a.has(i)); return c.ids.length; });
    { const g=new Set(STATE.groups.map(x=>x.id)), w=new Set(STATE.workers.map(x=>x.id)); STATE.animals.forEach(x=>{ if(x.groupId&&!g.has(x.groupId)) delete x.groupId; }); STATE.tasks.forEach(x=>{ if(x.workerId&&!w.has(x.workerId)) x.workerId=''; }); STATE.daysOff=STATE.daysOff.filter(x=>w.has(x.workerId)); }
    STATE.animals.forEach(x=>{ if(a.has(x.motherId)) x.motherId=null; if(a.has(x.fatherId)) x.fatherId=null; });
    const e=doExemplo('pastures'), usados=new Set([...STATE.animals,...STATE.otherAnimals].map(x=>x.lot)), ficam=STATE.pastures.filter(p=>!e.has(p.id)||usados.has(p.name));
    STATE.pastures=ficam.length?ficam:[{id:uid(),name:'Pasto Principal',area:0,capacity:0}];
    if(STATE.farmMap){ const m=STATE.farmMap, p=new Set(STATE.pastures.map(x=>x.id)); if(m.ex){ m.img=''; delete m.ex; } m.shapes=m.shapes.filter(s=>p.has(s.id)); if(!m.img&&!m.shapes.length) STATE.farmMap=null; }   // 6.9: o mapa de exemplo sai junto
    if(STATE.settings) delete STATE.settings.exemplos;
    await saveState(); toast('Exemplos apagados. Agora é só com os seus animais.'); navigate('dashboard');
  });
};
window.resetToSeed=function(){if(!exigirEscritorio())return;confirmDialog('Apagará TUDO e voltará aos dados de exemplo. Antes, o programa guarda um backup do que está aqui. Tem certeza?',async()=>{if(!await backupAntesDeSubstituir())return;STATE=manterConfigLocal(garantirEstrutura(JSON.parse(JSON.stringify(window.SEED_DATA))),STATE);Object.assign(STATE.settings,{setupDone:true,exemplos:true,fotosReduzidas63:true});await saveState();toast('Dados de exemplo restaurados. O que havia antes ficou guardado num backup.','warn');navigate('dashboard');});};

// ── Zerar o programa (reset de fábrica → primeiro acesso) ──
window.zerarPrograma=function(){
  if(!exigirEscritorio()) return;
  if(!window.gadoAPI || !window.gadoAPI.factoryReset){ toast('Disponível apenas no aplicativo instalado.','warn'); return; }
  const overlay=document.createElement('div');
  overlay.className='confirm-overlay';
  overlay.innerHTML=`<div class="confirm-box fade-in" style="max-width:440px">
    <div style="margin-bottom:12px;display:flex;justify-content:center">${ic('warning',44,'#e05252')}</div>
    <div style="font-size:16px;font-weight:700;margin-bottom:8px;color:var(--danger)">Zerar o programa?</div>
    <div style="font-size:13px;color:var(--muted);margin-bottom:14px;line-height:1.55">
      Isto apaga <b>todos os dados</b> (animais, vacinas, financeiro, fotos…) <b>e a licença</b>.
      Não dá para desfazer. Ao reabrir, o programa volta à tela de entrada. A mesma <b>chave</b> (ou o mesmo teste) continua valendo neste ${APARELHO}.
    </div>
    <div style="font-size:12px;color:var(--muted);margin-bottom:6px;text-align:left">Digite <b>ZERAR</b> para confirmar:</div>
    <input id="zerar-inp" placeholder="ZERAR" autocomplete="off" style="width:100%;text-align:center;font-size:18px;font-weight:700;letter-spacing:3px;padding:12px;margin-bottom:18px;text-transform:uppercase">
    <div style="display:flex;gap:10px;justify-content:center">
      <button class="btn btn-secondary" id="zerar-cancel">Cancelar</button>
      <button class="btn btn-danger" id="zerar-ok" disabled style="opacity:.5;background:#7a1f1f;border-color:#a33;color:#fff">Zerar tudo</button>
    </div></div>`;
  document.body.appendChild(overlay);
  const inp=overlay.querySelector('#zerar-inp');
  const ok=overlay.querySelector('#zerar-ok');
  const check=()=>{ const v=inp.value.trim().toUpperCase()==='ZERAR'; ok.disabled=!v; ok.style.opacity=v?'1':'.5'; };
  inp.addEventListener('input',check);
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!ok.disabled) ok.click(); });
  setTimeout(()=>inp.focus(),50);
  overlay.querySelector('#zerar-cancel').onclick=()=>overlay.remove();
  ok.onclick=async()=>{
    if(inp.value.trim().toUpperCase()!=='ZERAR') return;
    ok.disabled=true; ok.textContent='Zerando…';
    try{ await window.gadoAPI.factoryReset(); }catch(e){}
    // Recarrega o app → cai na tela de ativação (primeiro acesso)
    location.reload();
  };
};

// ── Sidebar ────────────────────────────────────────────────────────────────────

window.confirmQuit=function(){
  confirmDialog('Sair do GadoControl?',()=>{
    if(window.gadoAPI && window.gadoAPI.quit) window.gadoAPI.quit();
    else window.close();
  });
};

// 6.7: a pessoa escolhe em Configurações as telas que quer ver no menu.
Lida.telasDoMenu = () => [
    {sec:'Principal'},
    {page:'dashboard',label:'Painel',     icon:'dashboard'},
    {page:'field',    label:CELULAR?'Registrar':'Modo Campo', icon:CELULAR?'plus':'wheat'},
    {page:'tasks',    label:'Tarefas',    icon:'check'},
    {page:'calendar', label:'Agenda',     icon:'calendar'},
    {page:'calc',     label:'Calculadoras',icon:'calculator'},
    {page:'contacts', label:'Contatos',   icon:'phone'},
    {sec:'Rebanho'},
    {page:'animals',  label:'Bovinos',    icon:'cow'},
    {page:'lots',     label:'Lotes',      icon:'folder'},
    {page:'count',    label:'Contar o Gado',icon:'clipboard'},
    {page:'incidents',label:'Ocorrências', icon:'warning'},
    {page:'others',   label:'Outros Animais',icon:'horse'},
    {page:'health',   label:'Saúde',      icon:'syringe',badge:true},
    {page:'repro',    label:'Reprodução', icon:'baby'},
    {page:'emptycows',label:'Vacas Vazias',icon:'warning'},
    {page:'milk',     label:'Leite',      icon:'milk'},
    {page:'weights',  label:'Pesagens/GMD',icon:'balance'},
    {page:'feed',     label:'Trato do Gado',icon:'wheat'},
    {page:'deaths',   label:'Óbitos',     icon:'skull'},
    {sec:'Fazenda'},
    {page:'pastures', label:'Pastos',     icon:'grass'},
    {page:'map',      label:'Mapa dos Pastos',icon:'map'},
    {page:'boarding', label:'Aluguel de Pasto',icon:'handshake'},
    {page:'rainfall', label:'Chuvas',     icon:'rain'},
    {page:'stock',    label:'Estoque',    icon:'box'},
    {page:'patrimony',label:'Patrimônio', icon:'toolbox'},
    {page:'maintenance',label:'Manutenção',icon:'wrench'},
    {page:'workers',  label:'Funcionários',icon:'worker'},
    {page:'notes',    label:'Anotações',  icon:'note'},
    {sec:'Financeiro'},
    {page:'selltime', label:'Hora de Vender',icon:'target'},
    {page:'poster',   label:'Cartaz de Venda',icon:'megaphone'},
    {page:'finance',  label:'Financeiro', icon:'money'},
    {page:'costs',    label:'Custo por @',icon:'cash'},
    {page:'prices',   label:'Preço da @', icon:'trendUp'},
    {page:'payables', label:'Contas a Pagar/Receber',icon:'download'},
    {page:'cashflow', label:'Fluxo de Caixa',icon:'trendUp'},
    {page:'budget',   label:'Orçamento',   icon:'target'},
    {sec:'Contabilidade'},
    {page:'dre',      label:'DRE',         icon:'chartBar'},
    {page:'depreciation',label:'Depreciação',icon:'trendDown'},
    {page:'herdvalue',label:'Rebanho Valorizado',icon:'cow'},
    {page:'lcdpr',    label:'Livro Caixa', icon:'book'},
    {sec:'Conformidade'},
    {page:'officialtag',label:'Brinco Oficial',icon:'tag'},
    {page:'gedave',   label:'Declaração Rebanho',icon:'clipboard'},
    {page:'gta',      label:'GTA',         icon:'truck'},
    {sec:'PRO'},
    {page:'scale',    label:'Balança/Brinco',icon:'balance'},
    {page:'integrations',label:'Integrações',icon:'plug'},
    {sec:'Análise'},
    {page:'indicators',label:'Indicadores',icon:'chart'},
    {page:'activity', label:'Rentabilidade',icon:'route'},
    {page:'comparison',label:'Comparativo',icon:'chartBar'},
    {page:'reports',  label:'Relatórios', icon:'report'},
    {page:'settings', label:'Configurações',icon:'settings'},
    {sec:'Em breve'},
    {page:'market',   label:'Mercado',    icon:'handshake'},
].filter(i=>!CELULAR||(i.sec!=='PRO'&&i.page!=='scale'&&i.page!=='integrations'));   // 7.0: balança e leitor de brinco precisam do computador
function buildSidebar() {
  const off=Lida.escondidas(), todas=Lida.telasDoMenu().filter(i=>i.sec||!off.has(i.page)), items=todas.filter((i,k)=>i.page||(todas[k+1]&&todas[k+1].page));   // seção vazia some
  const nav=$('sidebar-nav');
  nav.innerHTML='';

  // MODO CAMPO: menu reduzido, só o essencial da lida
  if (APP_MODE === 'field') {
    [
      {page:'field',    label:'Início',      icon:'wheat'},
      {page:'tasks',    label:'Tarefas',     icon:'check'},
      {page:'animals',  label:'Animais',     icon:'cow'},
      {page:'weights',  label:'Pesagem',     icon:'balance'},
      {page:'count',    label:'Contar',      icon:'clipboard'},
      {page:'health',   label:'Saúde',       icon:'syringe'},
      {page:'repro',    label:'Reprodução',  icon:'baby'},
      {page:'deaths',   label:'Óbitos',      icon:'skull'},
      {page:'pastures', label:'Pastos',      icon:'grass'},
      ...(STATE.farmMap&&(STATE.farmMap.shapes||[]).length?[{page:'map', label:'Mapa',        icon:'map'}]:[]),
      ...(planAllows('feed')?[{page:'feed', label:'Trato',       icon:'wheat'}]:[]),
      {page:'notes',    label:'Anotações',   icon:'note'},
      {page:'calc',     label:'Calculadoras', icon:'calculator'},
      {page:'contacts', label:'Contatos',    icon:'phone'},
    ].forEach(({page,label,icon})=>{
      const btn=document.createElement('button');
      btn.className=`nav-item${page===currentPage?' active':''}`;
      btn.dataset.page=page;
      btn.style.padding='14px 12px';
      btn.style.fontSize='15px';
      btn.title=label;
      btn.innerHTML=`<span style="display:inline-flex;width:26px;justify-content:center">${ic(icon,22)}</span> <span>${label}</span>`;
      btn.onclick=()=>navigate(page);
      nav.appendChild(btn);
    });
    return;
  }

  items.forEach(item=>{
    if(item.sec){
      const d=document.createElement('div');
      d.className='nav-secao';
      d.textContent=item.sec;
      nav.appendChild(d);
      return;
    }
    const {page,label,icon,badge}=item;
    const locked = !planAllows(page);
    const btn=document.createElement('button');
    btn.className=`nav-item${page===currentPage?' active':''}${locked?' locked':''}`;
    btn.dataset.page=page;
    btn.innerHTML=`<span style="display:inline-flex;width:20px;justify-content:center">${ic(icon,17)}</span> <span>${label}</span>` +
      (locked?`<span style="margin-left:auto;display:inline-flex">${ic('lock',13)}</span>`:'') +
      (badge?'<span class="badge" style="display:none">0</span>':'');
    if (locked) btn.style.opacity = '.5';
    btn.onclick=()=>navigate(page);
    nav.appendChild(btn);
  });
  if(off.size){ const b=document.createElement('button'); b.className='nav-item nav-mais'; b.innerHTML=`<span style="display:inline-flex;width:20px;justify-content:center">${ic('plus',15)}</span> <span>Mais telas (${off.size})</span>`; b.onclick=()=>showMenuScreens(); nav.appendChild(b); }
}

// ── Init ───────────────────────────────────────────────────────────────────────
let LICENSE_INFO = { activated:false, tipo:'C', farmName:'', plan:'E', planName:'Essencial', limit:150, daysLeft:0, fim:'', expired:false, relogio:'', machineCode:'' };
// 6.4: tudo que vem da licença entra por aqui. Faltou o plano ou o limite? Vale o menor.
function guardarLicenca(r) {
  const plan = r.plan in PLAN_META ? r.plan : 'E';
  LICENSE_INFO = { activated:true, tipo:r.tipo==='T'?'T':'C', farmName:r.farmName||'', plan, planName:r.planName||PLAN_META[plan].name, limit:r.limit>0?r.limit:150,
    daysLeft:r.daysLeft??9999, fim:r.fim||'', expired:r.expired===true, relogio:r.relogio||'', machineCode:r.machineCode||'',
    ultimoUso:r.ultimoUso||'', renova:r.renova===true, conferir:r.conferir===true, semChave:r.semChave===true,
    pagoAte:r.pagoAte||'', ciclo:r.ciclo||'', pedido:r.pedido||null };
}
// Assinatura que renova sozinha, mas o pagamento deste mês não chegou (dá dois dias para o cartão e a internet).
function mensalidadeAtrasada() {
  const L=LICENSE_INFO; if (!L.renova||L.semChave) return false;
  if (!L.pagoAte) return L.daysLeft<=3;   // licença de antes de o servidor dizer até quando está pago
  const d=dataLocal(L.pagoAte); d.setDate(d.getDate()+1); return isoLocal(new Date())>isoLocal(d);
}
const ehTeste = () => LICENSE_INFO.tipo==='T';
const diaBR = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso||'') ? iso.split('-').reverse().join('/') : '—';
const nDias = (n) => n===1 ? '1 dia' : n+' dias';
// Prazo por extenso: hoje, em 3 dias, há 2 dias
const emDias = (n) => n===0 ? 'hoje' : n<0 ? 'há '+nDias(-n) : 'em '+nDias(n);

// ══════════════════════════════════════════════════════════════════════════════
// ── CONTROLE DE PLANOS ─────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
const PLAN_FEATURES = {
  // Páginas liberadas em cada plano
  T: ['dashboard','field','calendar','animals','others','health','repro','emptycows','milk','deaths','weights','pastures','rainfall','gedave','gta','notes','reports','settings','costs','finance','payables','cashflow','budget','dre','depreciation','herdvalue','lcdpr','indicators','activity','comparison','patrimony','maintenance','workers','prices','tasks','lots','count','incidents','officialtag','stock','feed','selltime','iatf','market','calc','contacts','boarding','map','poster'],
  E: ['dashboard','field','calendar','animals','others','health','repro','emptycows','deaths','weights','pastures','rainfall','gedave','gta','notes','reports','settings','tasks','lots','count','incidents','officialtag','market','calc','contacts','map','poster'],
  C: ['dashboard','field','calendar','animals','others','health','repro','emptycows','milk','deaths','weights','costs','pastures','rainfall','gedave','gta','notes','reports','settings','finance','prices','payables','cashflow','budget','dre','depreciation','herdvalue','lcdpr','indicators','activity','comparison','patrimony','maintenance','workers','tasks','lots','count','incidents','officialtag','stock','feed','selltime','iatf','market','calc','contacts','boarding','map','poster'],
  P: null, // null = tudo liberado (inclui scale e integrations)
};

const PLAN_META = {
  T: { name:'Teste Grátis', color:'#8899aa', badge:'TESTE' },
  E: { name:'Essencial',    color:'#4a9e6e', badge:'ESSENCIAL' },
  C: { name:'Completo',     color:'#3d8fe0', badge:'COMPLETO' },
  P: { name:'PRO',          color:'#c9a227', badge:'PRO' },
};

function planAllows(page) {
  const allowed = LICENSE_INFO.plan in PLAN_FEATURES ? PLAN_FEATURES[LICENSE_INFO.plan] : PLAN_FEATURES.E;   // plano desconhecido: o básico
  return allowed === null || allowed.includes(page);   // null = PRO
}

function isReadOnly() {
  return LICENSE_INFO.expired === true;
}

function animalCount() {
  return (STATE.animals||[]).filter(a=>a.status==='Ativo').length
       + (STATE.otherAnimals||[]).filter(o=>o.status==='Ativo').length;
}

function atAnimalLimit() {
  const lim = LICENSE_INFO.limit || 999999;
  return animalCount() >= lim;
}

// Bloqueia ação de escrita quando a licença venceu (a lista do que passa por aqui está no fim deste arquivo)
function guardWrite() {
  if (isReadOnly()) {
    showExpiredModal();
    return false;
  }
  return true;
}

function guardNewAnimal() {
  if (!guardWrite()) return false;
  if (atAnimalLimit()) {
    showLimitModal();
    return false;
  }
  return true;
}

// ── Falar com o GadoControl (6.4) ─────────────────────────────────────────────
// O QR Code abre a conversa do Instagram no celular: o computador não precisa de internet.
const CONTATO = { arroba:'@gadocontrol', link:'https://ig.me/m/gadocontrol' };
function cartaoContato(titulo) {
  if (CELULAR) return `
    <div class="card card-sm" style="background:var(--bg)">
      <div class="label mb-10">${titulo}</div>
      <div style="font-size:14px;line-height:1.6" class="mb-12">Chame <strong style="color:var(--accent)">${CONTATO.arroba}</strong> no Instagram. Diga o nome da fazenda, <strong>${escHtml(LICENSE_INFO.farmName||'—')}</strong>, e este código: <strong style="font-family:monospace;font-size:16px;letter-spacing:1px;color:var(--gold);white-space:nowrap">${escHtml(LICENSE_INFO.machineCode||'—')}</strong></div>
      <div class="flex gap-8"><a class="btn btn-secondary" style="flex:1;justify-content:center" href="${CONTATO.link}" target="_blank" rel="noopener">Abrir o Instagram</a><button class="btn-ghost" onclick="copyMachineCode(${jsAttr(LICENSE_INFO.machineCode||'')})">Copiar o código</button></div>
    </div>`;
  setTimeout(()=>desenharQR($('qr-contato'),CONTATO.link,116),30);
  return `
    <div class="card card-sm" style="background:var(--bg)">
      <div class="label mb-10">${titulo}</div>
      <div style="display:flex;gap:16px;align-items:center">
        <div id="qr-contato" style="background:#fff;border-radius:8px;padding:5px;flex:none;line-height:0;min-width:60px;min-height:60px"></div>
        <div style="font-size:13px;line-height:1.65">
          Aponte a câmera do celular para o quadrado, ou procure por <strong style="color:var(--accent)">${CONTATO.arroba}</strong> no Instagram.<br>
          Diga o nome da fazenda, <strong>${escHtml(LICENSE_INFO.farmName||'—')}</strong>, e este código:
          <strong style="font-family:monospace;font-size:15px;letter-spacing:1px;color:var(--gold);white-space:nowrap">${escHtml(LICENSE_INFO.machineCode||'—')}</strong>
        </div>
      </div>
    </div>`;
}

// ── Assinar pelo programa (6.5) ───────────────────────────────────────────────
// Os planos e os preços vêm da planilha do dono: mudou lá, muda aqui. O pagamento é na página do Asaas, no navegador
// ou no celular. O programa só pergunta "já pagou?" e, quando paga, troca a licença sozinho.
const PLANO_TEM = {
  E:['Animais, pesagens, vacinas, tratamentos e reprodução','Modo Campo, com foto pelo celular','Tarefas, lotes, ocorrências, pastos e agenda','Brinco oficial, declaração de rebanho, GTA e relatórios'],
  C:['Tudo do Essencial','Financeiro, contas, custo por arroba e livro caixa','Hora de vender e quem ficou para trás','Estoque, trato do gado e inseminação em lote','Leite, patrimônio, funcionários e escala de folgas'],
  P:['Tudo do Completo','Balança e leitor de brinco ligados no computador','Várias fotos do celular de uma vez','Preço da arroba buscado na internet'],
};
const botaoAssinar = () => ehTeste()&&temAssinatura() ? `<button class="btn-assinar${LICENSE_INFO.daysLeft>10&&!LICENSE_INFO.expired?' calmo':''}" onclick="abrirPlanos()">Escolher um plano</button>` : '';
// O selo e o botão do menu, sempre de acordo com a licença de agora.
function seloDoPlano() { const b=$('sidebar-plano'), a=$('sidebar-assinar'); if(b) b.innerHTML=planBadgeHTML(); if(a) a.innerHTML=APP_MODE==='field'?'':botaoAssinar(); }
const temAssinatura = () => !!window.gadoAPI?.plans && LICENSE_INFO.activated && !LICENSE_INFO.semChave;
let _vendas = { ciclo:'M', planos:[], indica:'' };

// Qual plano combina com esta fazenda. Os dados de exemplo que vêm no programa não contam como uso.
function planoIndicado() {
  const n=animalCount(), exemplo=window.SEED_DATA||{};
  const usa=k=>(STATE[k]||[]).some(x=>!(exemplo[k]||[]).some(e=>e.id===x.id));
  if (n>500) return { p:'P', por:`você tem ${nf(n)} animais` };
  if (STATE.animals.some(a=>a.eid&&!String(a.eid).startsWith('076'))) return { p:'P', por:'você usa brinco eletrônico' };
  if (n>150) return { p:'C', por:`você tem ${nf(n)} animais` };
  const uso=[['financial','o Financeiro'],['payables','as Contas a pagar'],['milkRecords','a Produção de leite'],['assets','o Patrimônio'],['workers','os Funcionários'],['stock','o Estoque'],['feedPlans','o Trato do gado'],['iatf','a Inseminação em lote']].filter(([k])=>usa(k)).map(x=>x[1]);
  if (uso.length) return { p:'C', por:'você já usa '+uso.slice(0,2).join(' e ') };
  return { p:'E', por:n?`você tem ${nf(n)} ${n===1?'animal':'animais'}`:'é o começo' };
}

// Mensalidade que não caiu: abre direto a cobrança que está esperando, sem passar pela escolha de plano.
window.pagarMensalidade=()=>abrirPlanos('',true);
window.abrirPlanos=async function(indica,pagarJa) {
  if (!temAssinatura()) { openModal('Falar com o GadoControl', cartaoContato('Para escolher um plano'), null); return; }
  document.querySelectorAll('.modal-overlay').forEach(o=>o.remove());
  const o=document.createElement('div'); o.className='modal-overlay';
  o.innerHTML=`<div class="modal-box janela-planos" role="dialog" aria-label="Planos do GadoControl">
    <div class="modal-title"><span id="planos-titulo">Escolha o seu plano</span><button class="modal-close" aria-label="Fechar" onclick="this.closest('.modal-overlay').remove()">${ic('x',15)}</button></div>
    <div id="planos-corpo"><div class="planos-espera"><div class="spinner"></div>Buscando os planos…</div></div></div>`;
  o.onclick=e=>{ if(e.target===o) o.remove(); };
  document.body.appendChild(o);
  _vendas.indica=['E','C','P'].includes(indica)?indica:'';
  let r=null; try { r=await window.gadoAPI.plans(); } catch(e) {}
  if (!document.body.contains(o)) return;
  if (!r||!r.ok||!r.ativo) {
    // Sem rede, servidor ocupado ou pagamento ainda não ligado: cada caso tem o seu recado.
    const semRede=!r||r.codigo==='SEM_INTERNET', ocupado=!semRede&&!r.ok&&r.codigo!=='PEDIDO';
    const recado=semRede?'Para ver os planos e assinar por aqui, ligue a internet. Pode ser a do celular (roteador do celular), por alguns minutos.':ocupado?'Não é a sua internet: o nosso servidor não respondeu. Espere alguns minutos e tente de novo.':'';
    $('planos-titulo').textContent = semRede?'Sem internet agora':ocupado?'Tente daqui a pouco':'Falar com o GadoControl';
    $('planos-corpo').innerHTML=(recado?`<div class="mb-14" style="font-size:14px;line-height:1.6">${recado}
      <div class="mt-12"><button class="btn btn-primary" onclick="abrirPlanos(${jsAttr(_vendas.indica)})">${ic('refresh',15)} Tentar de novo</button></div></div>`:'')+cartaoContato(recado?'Ou fale com a gente pelo celular':'Para escolher um plano');
    return;
  }
  _vendas.planos=r.planos; if(LICENSE_INFO.tipo==='C'&&LICENSE_INFO.ciclo) _vendas.ciclo=LICENSE_INFO.ciclo;
  desenharPlanos();
  if (pagarJa===true) assinarPlano(LICENSE_INFO.plan);
};
window.mostrarPlanos=function(){ $('planos-titulo').textContent='Escolha o seu plano'; desenharPlanos(); Mov.passo($('planos-corpo'),-1); };

function desenharPlanos() {
  const c=$('planos-corpo'); if(!c) return;
  const anual=_vendas.ciclo==='A', ind=planoIndicado(), n=animalCount(), L=LICENSE_INFO, jaCliente=L.tipo==='C'&&!L.expired, marca=_vendas.indica||(jaCliente?'':ind.p);
  const atrasada=jaCliente&&mensalidadeAtrasada(), meuCiclo=(L.ciclo||'M')===_vendas.ciclo;
  const gratis=Math.min(..._vendas.planos.filter(x=>x.mes&&x.ano).map(x=>Math.floor(12-x.ano/x.mes+.05)));
  const frase=ehTeste()
    ? (L.expired?`Seu teste terminou em ${diaBR(L.fim)}.`:L.daysLeft===0?'Hoje é o último dia do seu teste.':`Seu teste vai até ${diaBR(L.fim)}. Se assinar agora, a cobrança já começa hoje.`)+' Tudo o que você cadastrou continua aqui.'
    : L.expired?`Sua licença venceu em ${diaBR(L.fim)}. Tudo o que você cadastrou continua aqui.`
    : atrasada ? `O pagamento do plano ${escHtml(L.planName)} ainda não chegou. O programa continua normal até ${diaBR(L.fim)}.`
    : `Você está no plano ${escHtml(L.planName)}${L.daysLeft>3000?'':L.renova?', que renova sozinho':', até '+diaBR(L.fim)}.${L.daysLeft>3000?'':L.daysLeft>90?` Para trocar de plano antes disso, chame ${CONTATO.arroba} no Instagram.`:' Se trocar agora, os dias que você já pagou entram no fim.'}`;
  const dica=!_vendas.indica&&marca?` Para a sua fazenda, o <strong style="color:var(--text)">${escHtml((_vendas.planos.find(x=>x.p===marca)||{}).nome||'')}</strong> atende: ${escHtml(ind.por)}.`:'';
  c.innerHTML=`
    <div class="planos-topo">
      <div>${frase}${dica}</div>
      <div class="ciclo ${anual?'no-ano':''}"><i></i>
        <button type="button" class="${anual?'':'on'}" onclick="trocarCiclo('M')">Por mês</button>
        <button type="button" class="${anual?'on':''}" onclick="trocarCiclo('A')">Por ano${gratis>0&&gratis<12?`<small>${gratis} ${gratis===1?'mês grátis':'meses grátis'}</small>`:''}</button>
      </div>
    </div>
    <div class="planos">${_vendas.planos.map(x=>{
      const v=anual?x.ano:x.mes, cabe=n<=x.limite, atual=jaCliente&&L.plan===x.p, m=PLAN_META[x.p];
      const [int,cent]=v.toFixed(2).split('.');
      return `<div class="plano${x.p===marca||(atual&&!marca)?' indicado':''}" style="--c:${m.color}">
        ${x.p===marca?`<div class="plano-selo">${_vendas.indica?'É este que você precisa':'Indicado para você'}</div>`:atual?'<div class="plano-selo">O seu plano hoje</div>':''}
        <div class="plano-nome">${escHtml(x.nome)}</div>
        <div class="plano-limite">${x.limite>=999999?'Animais sem limite':`Até ${nf(x.limite)} animais`}</div>
        ${v?`<div class="plano-preco"><span>R$</span><b class="numero">${nf(+int)}</b><span class="cent">,${cent}</span></div>
        <div class="plano-nota">${anual?`por ano. Sai ${fmt(v/12)} por mês`:'por mês'}</div>`:'<div class="plano-nota" style="min-height:62px">Só na outra forma de pagamento.</div>'}
        ${atual&&L.renova&&meuCiclo&&!atrasada?`<button class="btn btn-secondary w-full" disabled>${ic('check',15)} Assinado</button>`
          : !cabe?`<button class="btn btn-secondary w-full" disabled>Você tem ${nf(n)} animais</button>`
          : v?`<button class="btn ${x.p===marca?'btn-primary':'btn-secondary'} w-full" onclick="assinarPlano(${jsAttr(x.p)})">${!atual?`Assinar o ${escHtml(x.nome)}`:atrasada&&meuCiclo?'Pagar agora':L.renova?(anual?'Mudar para o anual':'Mudar para o mensal'):'Renovar'}</button>`:''}
        <ul>${PLANO_TEM[x.p].map(f=>`<li>${ic('check',15)}<span>${f}</span></li>`).join('')}</ul>
      </div>`; }).join('')}</div>
    <div class="planos-pe">
      <span>${anual?'Cartão, Pix ou boleto, uma vez por ano.':'Cartão de crédito, cobrado sozinho todo mês.'} Cancele quando quiser, em Configurações.<br>Todo plano vale em 1 computador e 2 celulares.</span>
      <span><a href="#" onclick="document.querySelectorAll('.modal-overlay').forEach(o=>o.remove());showActivationScreen({aba:'chave'});return false">Já tenho uma chave</a></span>
    </div>`;
}
window.trocarCiclo=function(k){
  if (_vendas.ciclo===k) return; _vendas.ciclo=k; desenharPlanos();
  const c=document.querySelector('.janela-planos .ciclo'); if(c) Mov.escorrega(c.querySelector('i'), k==='A'?-1:1);
  document.querySelectorAll('.janela-planos .plano-preco').forEach(Mov.rola);
};

window.assinarPlano=async function(p) {
  const x=_vendas.planos.find(y=>y.p===p), ciclo=_vendas.ciclo, c=$('planos-corpo'); if(!x||!c) return;
  const bts=[...c.querySelectorAll('button')]; bts.forEach(b=>b.disabled=true);
  const b=bts.find(y=>(y.getAttribute('onclick')||'').includes(`assinarPlano(`)&&y.closest('.plano').querySelector('.plano-nome').textContent===x.nome); if(b) b.textContent='Preparando o pagamento…';
  let r=null; try { r=await window.gadoAPI.subscribe({ plano:p, ciclo }); } catch(e) {}
  if (!$('planos-corpo')) return;
  if (!r||!r.ok) { desenharPlanos(); toast(r&&r.codigo!=='SEM_INTERNET'?r.error:'Não consegui falar com o servidor. Confira a internet e tente de novo.','warn'); return; }
  $('planos-titulo').textContent='Falta só o pagamento';
  $('planos-corpo').innerHTML=`
    <div class="pagar">
      <div class="pagar-qr so-pc"><div id="qr-pagar"></div><span>Prefere pagar pelo celular? Aponte a câmera.</span></div>
      <div class="pagar-lado">
        <div class="pagar-total"><span>${escHtml(x.nome)}, ${ciclo==='A'?'um ano':'por mês'}</span><b class="numero">${fmt(r.valor||(ciclo==='A'?x.ano:x.mes))}</b></div>
        <ol><li>Abra a página de pagamento.</li><li>${ciclo==='A'?'Pague com cartão, Pix ou boleto.':'Pague com o cartão de crédito.'}</li><li>Volte aqui. ${ciclo==='A'?'No cartão e no Pix, o programa libera em alguns segundos. No boleto, em até 2 dias úteis.':'O programa libera sozinho em alguns segundos.'}</li></ol>
        ${r.resta?`<div class="pagar-resta">${ic('calendar',16)}<span>${r.planoAntes===x.nome||!r.planoAntes?`Você ainda tem ${nDias(r.resta)} já pagos. Eles entram depois deste pagamento.`:r.dias===r.resta?`Você ainda tem ${nDias(r.resta)} já pagos no ${escHtml(r.planoAntes)}. Eles entram no fim, como dias do ${escHtml(x.nome)}.`:`Você ainda tem ${nDias(r.resta)} já pagos no ${escHtml(r.planoAntes)}. Eles viram ${nDias(r.dias)} do ${escHtml(x.nome)}, no fim.`}</span></div>`:''}
        <button class="btn btn-primary" style="padding:13px 20px;font-size:15px" onclick="abrirPagamento()">Abrir a página de pagamento</button>
        <div class="esperando" id="pagar-estado">${ESPERANDO}</div>
      </div>
    </div>
    <div class="planos-pe"><span>Quem recebe o pagamento é o Asaas. O número do cartão fica só com ele, não passa pelo GadoControl.</span><span><a href="#" onclick="mostrarPlanos();return false">Escolher outro plano</a></span></div>`;
  desenharQR($('qr-pagar'),r.url,168);
  Mov.passo($('planos-corpo'),1);
  esperarPagamento({ p, plano:x.nome, ciclo });
};
const ESPERANDO='<i></i><i></i><i></i><span>Esperando o pagamento</span>';
window.abrirPagamento=async function(){
  let r=null; try { r=await window.gadoAPI.openPayment(); } catch(e) {}
  if (!r||!r.ok) toast(CELULAR?'Não consegui abrir a página de pagamento. Tente de novo.':'Não consegui abrir o navegador. Use a câmera do celular no quadrado ao lado.','warn');
  else if (r.abriu===false) location.href=r.url;   // o celular não deixou abrir outra janela: vai nesta, e volta depois
};

// Pergunta "já pagou?" sem pressa: a cada 10 segundos no começo, depois mais espaçado. Voltou para o programa? Pergunta na hora.
let _espera=null;
function esperarPagamento(d) {
  if (_espera) clearTimeout(_espera.rel);
  const eu=_espera={ rel:0, ini:Date.now(), ult:Date.now(), d };
  const olhar=async()=>{
    if (_espera!==eu) return 'outro'; clearTimeout(eu.rel); eu.ult=Date.now();
    let r=null; try { r=await window.gadoAPI.orderStatus(); } catch(e) {}
    if (_espera!==eu) return 'outro';
    if (r&&r.ok&&r.pago) { _espera=null; await pagou(d); return 'pago'; }
    const min=(Date.now()-eu.ini)/60000;
    if (min<45) eu.rel=setTimeout(olhar, min<5?10000:min<20?20000:45000);
    else { const e=$('pagar-estado'); if(e&&!e.querySelector('button')) e.innerHTML=`<span>Ainda não vi o pagamento.</span><button class="btn btn-secondary btn-sm" onclick="jaPaguei(this)">Já paguei: conferir</button>`; }   // para de perguntar sozinho, mas não abandona a pessoa
    return r&&r.ok?'ainda não':'sem internet';
  };
  eu.olhar=olhar; eu.rel=setTimeout(olhar,8000);
}
window.addEventListener('focus',()=>{ if(_espera&&Date.now()-_espera.ult>(Date.now()-_espera.ini>45*60000?60000:5000)) _espera.olhar(); });
window.jaPaguei=async function(b) {
  if (!_espera) return; b.disabled=true; b.textContent='Conferindo…'; const r=await _espera.olhar(); if (r==='pago'||r==='outro') return;
  b.disabled=false; b.textContent='Já paguei: conferir';
  toast(r==='sem internet'?'Não consegui falar com o servidor. Confira a internet e tente de novo.':'O pagamento ainda não caiu. No boleto, o banco leva até 2 dias úteis. Pode fechar esta janela: o programa libera sozinho.','info');
};
// Pediu para assinar, fechou o programa e pagou pelo celular: ao abrir, pergunta pelo pagamento e libera.
async function conferirPedidoAberto() {
  if (_espera) return (await _espera.olhar())==='pago';
  const d=LICENSE_INFO.pedido; if (!d||!window.gadoAPI?.orderStatus) return false;
  let r=null; try { r=await window.gadoAPI.orderStatus(); } catch(e) {}
  if (!(r&&r.ok&&r.pago)||_espera) return false;
  await pagou({ p:d.plano, plano:(PLAN_META[d.plano]||{}).name||'', ciclo:d.ciclo }); return true;
}

async function pagou(d) {
  const e=$('pagar-estado'); if(e) e.innerHTML=`<span>Pagamento recebido. Liberando o seu plano…</span>`;
  const antes=LICENSE_INFO, certo=x=>!!x&&x.ok&&!x.expired&&x.tipo==='C'&&(!d.p||x.plan===d.p); let r=null;   // só festeja o plano que foi pedido
  for (let i=0;i<6;i++) { try { r=await window.gadoAPI.refreshLicense(); } catch(x) { r=null; } if (certo(r)) break; await new Promise(ok=>setTimeout(ok,3000)); }
  if (r&&r.ok&&!certo(r)) { if(e) e.innerHTML='<span>O pagamento chegou. O plano novo aparece aqui em alguns minutos.</span>'; else toast('Pagamento recebido. O plano novo aparece em alguns minutos.','info'); guardarLicenca(r); return; }
  if (!r||!r.ok) { if(e) e.innerHTML='<span>O pagamento chegou, mas a internet falhou na hora de liberar. O programa tenta de novo sozinho.</span>'; else toast('Pagamento recebido. O programa libera assim que a internet voltar.','info'); return; }
  guardarLicenca(r); _acabouDeAtivar=true; licencaMudou(antes);
  const ocupada=!$('planos-corpo')&&(document.querySelector('.modal-overlay')||FLOW), quando=d.ciclo==='A'?'todo ano':'todo mês';
  if (ocupada) { toast(`Pagamento confirmado! Plano ${LICENSE_INFO.planName} liberado.`,'success'); Mov.festa(); return; }
  if (!$('planos-corpo')) { const o=document.createElement('div'); o.className='modal-overlay'; o.innerHTML=`<div class="modal-box janela-planos"><div class="modal-title"><span id="planos-titulo"></span></div><div id="planos-corpo"></div></div>`; document.body.appendChild(o); }
  $('planos-titulo').textContent='Pronto!';
  $('planos-corpo').innerHTML=`
    <div class="pago"><svg viewBox="0 0 64 64" width="84" height="84" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="28" stroke="var(--accent)" stroke-width="4"/><path d="M20 33.5l8.5 8.5L45 25" stroke="var(--accent)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <div class="pago-titulo">Plano ${escHtml(LICENSE_INFO.planName)} liberado</div>
      <div>${LICENSE_INFO.renova?`Renova sozinho ${quando}. Para cancelar, vá em Configurações.`:`Vale até ${diaBR(LICENSE_INFO.fim)}.`}</div>
      ${r.chave?`<div class="pago-chave"><div class="label">Anote a sua chave</div><b id="chave-nova">${escHtml(r.chave)}</b><button class="btn-ghost" onclick="copiarTexto(${jsAttr(r.chave)},'Chave copiada!')">${ic('clipboard',15)} Copiar</button>
        <small>Ela também vai para o e-mail que você usou no pagamento. O programa pede a chave quando sai uma versão nova.</small></div>`:''}
      <button class="btn btn-primary" style="padding:12px 30px" onclick="this.closest('.modal-overlay').remove()">Continuar</button></div>`;
  Mov.passo($('planos-corpo'),1); Mov.festa();
}
// Copia um texto. Devolve se deu certo: quem chama decide o que dizer.
async function copiar(txt){ try{ if(window.gadoAPI&&window.gadoAPI.copyText) return !!(await window.gadoAPI.copyText(txt)).ok; await navigator.clipboard.writeText(txt); return true; }catch(e){ return false; } }
window.copiarTexto=async function(txt,ok){ (await copiar(txt))?toast(ok,'success'):toast('Não foi possível copiar. Anote no papel.','warn'); };

// A licença mudou: menu (cadeados), selo do plano e a tela aberta acompanham.
function licencaMudou(antes) {
  if ($('sidebar-nav') && (antes.plan!==LICENSE_INFO.plan||antes.semChave!==LICENSE_INFO.semChave)) { buildSidebar(); Mov.trilho(); updateNavBadges(); }
  seloDoPlano();
  if ($('content') && !FLOW && (['dashboard','settings'].includes(currentPage) || !(antes.plan in PLAN_FEATURES) || (PLAN_FEATURES[antes.plan]||[currentPage]).includes(currentPage)!==planAllows(currentPage))) renderPage();
}

window.pedirCancelamento=function() {
  const o=document.createElement('div'); o.className='confirm-overlay';
  o.innerHTML=`<div class="confirm-box" style="max-width:440px">
    <div style="font-family:var(--font-head);font-size:22px;font-weight:700;margin-bottom:8px">Cancelar a assinatura?</div>
    <div style="font-size:14px;color:var(--muted);line-height:1.6;margin-bottom:20px">Não haverá novas cobranças. O programa funciona até o fim do que você já pagou. Depois fica só para consulta, e seus dados continuam neste ${APARELHO}.</div>
    <div class="flex gap-10" style="justify-content:center"><button class="btn btn-secondary" id="can-nao">Manter a assinatura</button><button class="btn btn-danger" id="can-sim">Cancelar a assinatura</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector('#can-nao').onclick=()=>o.remove();
  o.querySelector('#can-sim').onclick=async()=>{
    const b=o.querySelector('#can-sim'); b.disabled=true; b.textContent='Cancelando…';
    let r=null; try { r=await window.gadoAPI.cancelSubscription(); } catch(e) {}
    o.remove();
    if (!r||!r.ok) return toast(r&&r.codigo!=='SEM_INTERNET'?r.error:'Não consegui falar com o servidor. A assinatura continua ativa. Tente de novo com internet.','warn');
    toast(`Assinatura cancelada. O programa funciona até ${diaBR(r.ate)}.`,'success');
    const antes=LICENSE_INFO; try { const l=await window.gadoAPI.refreshLicense(); if(l&&l.ok){ guardarLicenca(l); licencaMudou(antes); } } catch(e) {}
  };
};

// Data do computador que não bate: o que dizer, nos dois casos.
const hojeBR = () => new Date().toLocaleDateString('pt-BR');
function textoDataErrada() {
  if (LICENSE_INFO.relogio==='adiantado') return `Este ${APARELHO} está em <strong>${hojeBR()}</strong>, uma data que ainda não chegou.<br>Acerte a data do ${CELULAR?'celular':'Windows'} e toque em <strong>Conferir a data</strong>.`;
  return `Este ${APARELHO} está em <strong>${hojeBR()}</strong>, mas o programa já foi usado em <strong>${diaBR(LICENSE_INFO.ultimoUso)}</strong>.<br>Confira a data do ${CELULAR?'celular':'Windows'}. Depois ligue a internet e toque em <strong>Conferir a data</strong>.`;
}
window.showExpiredModal = function() {
  const sem = LICENSE_INFO.semChave, relogio = !sem && LICENSE_INFO.relogio!=='', vende = temAssinatura();
  const titulo = sem ? `Falta a chave deste ${APARELHO}` : relogio ? `A data do ${APARELHO} está errada` : ehTeste() ? 'Seu teste terminou' : 'Sua licença venceu';
  const texto = sem
    ? `Você está só consultando: dá para <strong>ver e exportar</strong> tudo.<br>Para voltar a cadastrar e alterar, digite a chave.`
    : relogio ? textoDataErrada()
    : `${LICENSE_INFO.fim?`Valeu até <strong>${diaBR(LICENSE_INFO.fim)}</strong>. `:''}Você continua podendo <strong>ver e exportar</strong> tudo.<br>Para voltar a cadastrar e alterar, ${ehTeste()?'escolha um plano':'renove a licença'}.`;
  const body = `
    <div class="flex gap-14 mb-16" style="align-items:flex-start">
      <div style="line-height:0;margin-top:3px">${ic(relogio?'calendar':'lock',34,'#e6a817')}</div>
      <div style="font-size:14.5px;line-height:1.6">${texto}</div>
    </div>
    <div class="alert-bar mb-14" style="background:var(--accent-dim);border:1px solid #4a9e6e44">
      <span class="alert-icon">${ic('save',16)}</span>
      <div class="text-xs" style="color:var(--accent)">Seus dados estão seguros e continuam no ${APARELHO}. Nada foi apagado.</div>
    </div>
    ${relogio || vende ? '' : cartaoContato(sem?'Não achou a chave?':ehTeste()?'Para continuar usando':'Para renovar')}
    <div class="flex gap-10 mt-16">
      ${relogio
        ? `<button class="btn btn-primary" style="flex:1;justify-content:center" onclick="atualizarLicenca()">${ic('refresh',16)} Conferir a data</button>`
        : `<button class="btn btn-secondary" style="flex:1;justify-content:center" onclick="exportData()">${ic('upload',16)} Exportar meus dados</button>
      ${vende ? `<button class="btn btn-primary" style="flex:1;justify-content:center" onclick="abrirPlanos()">Ver os planos</button>`
        : `<button class="btn btn-primary" style="flex:1;justify-content:center" onclick="showActivationScreen()">${ic('key',16)} Digitar a chave</button>`}`}
    </div>
    ${relogio || sem ? '' : `<div class="text-sm text-muted mt-14" style="text-align:center;line-height:1.8">Já pagou? <a href="#" style="color:var(--accent)" onclick="atualizarLicenca();return false">Atualizar a licença</a>.${vende?` Tem uma chave? <a href="#" style="color:var(--accent)" onclick="document.querySelectorAll('.modal-overlay').forEach(o=>o.remove());showActivationScreen();return false">Digitar a chave</a>.`:''}</div>`}`;
  openModal(titulo, body, null);
};

window.showContinuarModal = function() {
  if (temAssinatura()) return abrirPlanos();
  openModal(`${ic('key',18)} Continuar com o GadoControl`, `
    <div class="text-sm mb-14" style="line-height:1.7">Seus animais, pesagens e lançamentos continuam: nada se perde quando você troca o teste por um plano.</div>
    ${cartaoContato('Para escolher um plano')}
    <div class="flex gap-10 mt-16">
      <button class="btn btn-primary" style="flex:1;justify-content:center" onclick="showActivationScreen()">${ic('key',16)} Já recebi minha chave</button>
    </div>`, null);
};

// Renovou, ganhou mais dias ou mudou de plano: a licença nova chega pela internet.
// quieto = conferência automática, que só avisa se algo mudou.
window.atualizarLicenca = async function(quieto) {
  if (!window.gadoAPI?.refreshLicense) return;
  const antes = LICENSE_INFO;
  let r = null;
  try { r = await window.gadoAPI.refreshLicense(); } catch(e) {}
  if (!r || !r.ok) {
    if (quieto !== true) toast(r && r.codigo!=='SEM_INTERNET' ? r.error : 'Não consegui falar com o servidor. Confira a internet e tente de novo.','warn');
    return;
  }
  guardarLicenca(r);
  const errada = LICENSE_INFO.relogio ? `A data do ${CELULAR?'celular':'Windows'} está errada: ${hojeBR()}. Acerte a data e confira de novo.` : '';
  if (r.mudou || antes.expired!==LICENSE_INFO.expired || antes.relogio!==LICENSE_INFO.relogio) {
    document.querySelectorAll('.modal-overlay').forEach(o=>{ if(o.querySelector('#qr-contato')||quieto!==true) o.remove(); });
    toast(errada || (LICENSE_INFO.expired ? (ehTeste()?'O teste terminou em ':'A licença venceu em ')+diaBR(LICENSE_INFO.fim)+'.' : 'Licença atualizada: vale até '+diaBR(LICENSE_INFO.fim)+'.'), errada||LICENSE_INFO.expired?'warn':'success');
    if (!document.querySelector('.modal-overlay')) licencaMudou(antes); else seloDoPlano();
    if (r.chave) toast('Sua chave: '+r.chave+'. Ela também está no seu e-mail.','info');
  } else if (quieto !== true) {
    toast(errada || (LICENSE_INFO.expired ? 'Ainda não há renovação para esta fazenda. '+(ehTeste()?'O teste terminou em ':'Ela venceu em ')+diaBR(LICENSE_INFO.fim)+'.' : (ehTeste()?'Seu teste está em dia: vale até ':'Sua licença está em dia: vale até ')+diaBR(LICENSE_INFO.fim)+'.'), errada||LICENSE_INFO.expired?'warn':'success');
  }
};
// Confere sozinho ao abrir e a cada 6 horas. Pergunta ao servidor quando há motivo: teste, vencendo, vencida, data
// estranha ou uma semana sem perguntar (assim mudança de plano e cancelamento também chegam a quem tem prazo longo).
let _conferiuLicenca = false, _acabouDeAtivar = false;
const precisaConferir = () => !LICENSE_INFO.semChave && (ehTeste() || LICENSE_INFO.daysLeft<=30 || LICENSE_INFO.expired || LICENSE_INFO.relogio!=='' || LICENSE_INFO.conferir);
async function rondaDaLicenca() {
  if (LICENSE_INFO.semChave) return;
  try { const l=await window.gadoAPI.checkLicense(); if(l&&l.activated){ guardarLicenca(l); seloDoPlano(); } } catch(e){}
  if (await conferirPedidoAberto()) return;
  if (precisaConferir()) await atualizarLicenca(true);
}
function conferirLicencaSozinho() {
  if (_conferiuLicenca || !window.gadoAPI?.refreshLicense || !LICENSE_INFO.activated) return;
  _conferiuLicenca = true;
  if (!_acabouDeAtivar && (LICENSE_INFO.pedido || precisaConferir())) setTimeout(async()=>{ if(!(await conferirPedidoAberto())&&precisaConferir()) atualizarLicenca(true); }, 6000);
  setInterval(rondaDaLicenca, 6*3600000);   // programa aberto por vários dias
}

// Aviso no Painel: teste acabando, licença vencendo ou data do computador errada.
function avisoLicenca() {
  const d=LICENSE_INFO.daysLeft, venc=LICENSE_INFO.expired;
  const barra=(cor,icone,txt,botao)=>`
    <div class="alert-bar mb-16" style="background:var(--${cor}-dim);border:1px solid var(--${cor});align-items:center">
      <span class="alert-icon">${ic(icone,18)}</span>
      <div style="flex:1;font-size:13px;color:var(--text);line-height:1.5">${txt}</div>${botao}
    </div>`;
  const bt=(txt,fn)=>`<button class="btn btn-primary btn-sm" style="flex:none" onclick="${fn}">${txt}</button>`;
  if (LICENSE_INFO.semChave) return barra('warn','key',`<strong>Só consulta.</strong> Você vê e exporta tudo. Para cadastrar e alterar, digite a chave deste ${APARELHO}.`,bt('Digitar a chave','showActivationScreen()'));
  if (LICENSE_INFO.relogio==='atrasado') return barra('warn','calendar',`<strong>Confira a data do ${APARELHO}: ${hojeBR()}.</strong> O programa já foi usado em ${diaBR(LICENSE_INFO.ultimoUso)}. Vacinas, partos e pesagens dependem da data certa.`,bt('Conferir a data','atualizarLicenca()'));
  if (LICENSE_INFO.relogio==='adiantado') return barra('warn','calendar',`<strong>A data do ${APARELHO} está errada: ${hojeBR()}.</strong> Acerte a data do ${CELULAR?'celular':'Windows'}. Vacinas, partos e pesagens dependem dela.`,bt('Conferir a data','atualizarLicenca()'));
  if (venc) return barra('danger','lock',`<strong>${ehTeste()?'Seu teste terminou':'Sua licença venceu'} em ${diaBR(LICENSE_INFO.fim)}.</strong> Seus dados estão salvos: você pode ver e exportar tudo.`,bt(ehTeste()?'Continuar usando':'Renovar','showExpiredModal()'));
  if (ehTeste() && d<=7) return barra('warn','calendar',`<strong>${d===0?'Hoje é o último dia do seu teste.':'Seu teste termina em '+nDias(d)+'.'}</strong> Escolha um plano e continue de onde parou.`,bt('Continuar usando','showContinuarModal()'));
  if (LICENSE_INFO.renova) return !mensalidadeAtrasada() ? '' : barra('warn','calendar',`<strong>O pagamento ${LICENSE_INFO.ciclo==='A'?'deste ano':'deste mês'} ainda não chegou aqui.</strong> O programa continua normal até ${diaBR(LICENSE_INFO.fim)}. Depois disso vira só consulta.`,`<div class="flex gap-8" style="flex:none"><button class="btn-ghost" onclick="atualizarLicenca()">Já paguei</button>${bt('Pagar agora','pagarMensalidade()')}</div>`);
  if (!ehTeste() && d<=15) return barra('warn','calendar',`<strong>${d===0?'Sua licença vence hoje.':'Sua licença vence em '+nDias(d)+'.'}</strong>`,bt('Renovar','showContinuarModal()'));
  return '';
}

window.showLimitModal = function() {
  const meta = PLAN_META[LICENSE_INFO.plan] || PLAN_META.C;
  const body = `
    <div style="text-align:center;padding:6px 0 14px">
      <div style="font-size:52px">${ic('cow',16)}</div>
      <div style="font-family:var(--font-head);font-size:21px;font-weight:700;margin-top:8px">Limite de animais atingido</div>
      <div class="text-muted text-sm mt-6">Seu plano <strong style="color:${escHtml(meta.color)}">${escHtml(meta.name)}</strong> permite até
      <strong>${LICENSE_INFO.limit}</strong> animais ativos.</div>
    </div>
    <div class="card card-sm mb-14" style="background:var(--bg)">
      <div class="flex justify-between mb-6">
        <span class="text-muted text-sm">Animais cadastrados</span>
        <strong>${animalCount()} / ${LICENSE_INFO.limit}</strong>
      </div>
      <div class="progress-bar"><div class="progress-fill" style="width:100%;background:var(--danger)"></div></div>
    </div>
    <div class="alert-bar mb-14" style="background:var(--info-dim);border:1px solid #3d8fe044">
      <span class="alert-icon">${ic('bulb',16)}</span>
      <div class="text-xs" style="color:var(--info)">Você pode liberar espaço marcando animais vendidos ou mortos —
      eles saem da contagem de ativos e continuam no histórico.</div>
    </div>
    ${temAssinatura() ? `<button class="btn btn-primary w-full" style="padding:12px;justify-content:center" onclick="abrirPlanos(${jsAttr(LICENSE_INFO.plan==='E'?'C':'P')})">Ver um plano maior</button>` : cartaoContato('Para aumentar o limite')}`;
  openModal(`${ic('cow',18)} Limite do plano`, body, null);
};

window.showPlanBlockedPage = function(page, label) {
  const meta = PLAN_META[LICENSE_INFO.plan] || PLAN_META.C;
  const need = PLAN_FEATURES.C.includes(page) ? 'Completo' : 'PRO';
  const needColor = need==='PRO' ? '#c9a227' : '#3d8fe0';
  $('topbar-actions').innerHTML='';
  $('content').innerHTML = `
    <div style="max-width:620px;margin:40px auto;text-align:center">
      <div style="font-size:64px">${ic('lock',16)}</div>
      <div style="font-family:var(--font-head);font-size:26px;font-weight:700;margin-top:10px">${label}</div>
      <div class="text-muted mt-8" style="font-size:15px">Este recurso não está incluído no plano
        <strong style="color:${escHtml(meta.color)}">${escHtml(meta.name)}</strong>.</div>

      <div class="card mt-24" style="border-color:${needColor}44;text-align:left">
        <div class="flex items-center gap-12 mb-14">
          <span style="font-size:30px">${need==='PRO'?''+ic('tractor',16)+'':''+ic('cow',16)+''}</span>
          <div>
            <div class="label" style="margin:0">Disponível a partir do plano</div>
            <div style="font-family:var(--font-head);font-size:20px;font-weight:700;color:${needColor}">${need}</div>
          </div>
        </div>
        <div class="divider"></div>
        <div class="label mb-8">O que você ganha</div>
        ${(need==='Completo'
          ? ['Controle financeiro completo','DRE e fluxo de caixa','Contas a pagar e receber','Custo por arroba','Patrimônio e manutenção','Produção de leite','Até 500 animais']
          : ['Tudo do plano Completo','Balança e leitor de brinco ligados no computador','Várias fotos do celular de uma vez','Preço da arroba buscado na internet','Animais ilimitados','Suporte prioritário']
        ).map(f=>`<div class="flex items-center gap-8 mb-6"><span style="color:${needColor}">${ic('check',16)}</span><span style="font-size:13px">${f}</span></div>`).join('')}
      </div>

      <div class="mt-16" style="text-align:left">${temAssinatura() ? `<button class="btn btn-primary w-full" style="padding:13px;font-size:15px;justify-content:center" onclick="abrirPlanos(${jsAttr(need==='PRO'?'P':'C')})">Ver o plano ${need}</button>` : cartaoContato('Para mudar de plano')}</div>
    </div>`;
};

function planBadgeHTML(noCartao) {   // noCartao: sobre o cartão verde-escuro das Configurações, letra branca
  const meta = LICENSE_INFO.semChave ? { color:'#8899aa', badge:'SÓ CONSULTA' } : PLAN_META[LICENSE_INFO.plan] || PLAN_META.E;
  const d = LICENSE_INFO.daysLeft;
  let warn = '';
  if (LICENSE_INFO.semChave) warn = '';
  else if (LICENSE_INFO.expired) warn = `<div style="font-size:10px;color:#fff;background:#c0392b;font-weight:700;margin-top:5px;padding:2px 8px;border-radius:9px;width:max-content">${LICENSE_INFO.relogio?'ACERTE A DATA':ehTeste()?'TESTE TERMINOU':'VENCIDA'}</div>`;
  else if (LICENSE_INFO.renova ? mensalidadeAtrasada() : d <= 30) warn = `<div style="font-size:10px;color:var(--warn);margin-top:2px">${LICENSE_INFO.renova?'falta o pagamento':d===0?(ehTeste()?'último dia':'vence hoje'):ehTeste()?(d===1?'falta 1 dia':`faltam ${d} dias`):`vence em ${nDias(d)}`}</div>`;
  return `<div style="display:inline-flex;align-items:center;gap:5px;background:${escHtml(meta.color)}22;border:1px solid ${escHtml(meta.color)}55;color:${noCartao?'#fff':escHtml(meta.color)};padding:2px 9px;border-radius:20px;font-size:10px;font-weight:700;letter-spacing:.06em">${meta.badge}</div>${noCartao?warn.replace('var(--warn)','#ffd166'):warn}`;
}


// ── Tela de entrada (6.4): teste grátis ou chave ──────────────────────────────
// Moldura das telas de entrada. A caixa rola quando a janela é baixa, sem cortar o topo.
function molduraEntrada(html) {
  document.getElementById('root').innerHTML=`
    <div class="entrada">${paisagem(new Date(),'cheia')}
      <div class="entrada-rola"><div class="entrada-quadro">${html}</div></div>
    </div>
    <div id="toast-container"></div>`;
  applyTheme('dark');
}

// 6.5: sem chave válida, a pessoa ainda entra para ver e exportar o que é dela.
let _temDados = false, _entradaInicial = {};
window.verSemChave = function() {
  guardarLicenca({ ...LICENSE_INFO, farmName:LICENSE_INFO.farmName||_entradaInicial.farmName, tipo:'C', plan:'C', planName:'', limit:500, fim:'', daysLeft:0, expired:true, relogio:'', renova:false, conferir:false, semChave:true });
  _entrada = {}; startApp();
};
const linkSemChave = () => _temDados && !LICENSE_INFO.activated
  ? `<div class="text-sm mt-14" style="text-align:center"><a href="#" id="ver-sem-chave" style="color:var(--accent)" onclick="verSemChave();return false">Só quero ver e exportar meus dados</a></div>` : '';

function showMachineMismatchScreen(info) {
  LICENSE_INFO = { ...LICENSE_INFO, farmName:info.farmName||LICENSE_INFO.farmName, machineCode:info.machineCode||LICENSE_INFO.machineCode };
  molduraEntrada(`
    <div class="card">
      <div class="flex items-center gap-14 mb-16">
        <div style="line-height:0">${logoMark(54,"#e6a817")}</div>
        <div style="font-family:var(--font-head);font-size:25px;font-weight:700;line-height:1.15">Esta chave está em outro ${CELULAR?'aparelho':'computador'}</div>
      </div>
      <div style="font-size:14px;line-height:1.7" class="mb-16">
        <strong>Trocou de ${APARELHO}?</strong> Peça para liberar este e depois digite a mesma chave aqui. Os dados antigos não se perdem: traga ${CELULAR?'a última cópia do outro aparelho':'o último backup do outro computador'}.<br>
        <strong>Quer usar em dois?</strong> Peça mais um ${CELULAR?'aparelho':'computador'} na sua licença.
      </div>
      ${cartaoContato(`Para liberar este ${APARELHO}`)}
      <button class="btn btn-primary w-full mt-16" style="padding:12px" onclick="showActivationScreen({aba:'chave'})">${ic('key',16)} Já foi liberado: digitar a chave</button>
      ${LICENSE_INFO.activated ? `<button class="btn-ghost w-full mt-12" style="justify-content:center" onclick="startApp()">Voltar ao programa</button>` : linkSemChave()}
    </div>`);
}

window.copyMachineCode=async function(code){
  if(!code) return;
  (await copiar(code))?toast('Código copiado!','success'):toast('Não foi possível copiar. Anote o código.','warn');
};

let _entrada = {};   // o que já foi digitado não se perde ao trocar de aba
window.showActivationScreen=function(lic) {
  lic = lic || (LICENSE_INFO.semChave ? _entradaInicial : {});   // só consultando: volta à mesma tela que apareceu ao abrir
  const dentro = LICENSE_INFO.activated === true;          // aberta de dentro do programa: dá para voltar
  const soChave = lic.versionChanged === true || (dentro && !LICENSE_INFO.semChave);
  if (lic.machineCode) LICENSE_INFO.machineCode = lic.machineCode;
  const nova = lic.versionChanged === true;
  const aba = lic.aba || (soChave || lic.machineMismatch ? 'chave' : 'teste');
  const abas = soChave ? '' : `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;background:var(--bg);border:1px solid var(--border);border-radius:11px;padding:5px;margin-bottom:16px">
        ${[['teste','calendar','Testar 30 dias grátis'],['chave','key','Já tenho uma chave']].map(([k,i,t])=>`
        <button type="button" id="aba-${k}" onclick="trocarEntrada('${k}')" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:11px 8px;border:0;border-radius:8px;cursor:pointer;font:600 14px var(--font);
          background:${aba===k?'#2f7d55':'transparent'};color:${aba===k?'#fff':'var(--muted)'}">${ic(i,16)} ${t}</button>`).join('')}
      </div>`;
  molduraEntrada(`
    <div class="card">
      <div class="mb-16" style="display:flex;align-items:center;gap:14px">
        <div style="line-height:0">${logoMark(50,"#5cbf86")}</div>
        <div>
          <div style="font-family:var(--font-head);font-size:29px;font-weight:700;line-height:1.05">GadoControl</div>
          <div style="color:var(--muted);font-size:14px;margin-top:2px">Gestão de gado no seu ${APARELHO}</div>
        </div>
      </div>
      ${abas}
      <div id="entrada-corpo">${aba==='teste' ? entradaTeste() : entradaChave(lic, nova)}</div>
      <div id="lic-error" class="alert-bar mt-14" style="display:none;background:var(--danger-dim);border:1px solid #e0525244">
        <span class="alert-icon">${ic('warning',16)}</span>
        <div id="lic-error-text" style="font-size:13px;color:var(--danger);line-height:1.55"></div>
      </div>
      ${dentro ? `<button class="btn-ghost w-full mt-14" style="justify-content:center" onclick="startApp()">Voltar ao programa</button>` : linkSemChave()}
    </div>`);
  ligarEntrada(aba);
};
window.trocarEntrada=function(aba){ guardarDigitado(); showActivationScreen({aba}); Mov.passo(document.getElementById('entrada-corpo'),aba==='chave'?1:-1); };
function guardarDigitado(){ ['tg-fazenda','tg-cidade','tg-uf','tg-contato','tg-animais','tg-controle','lic-key'].forEach(id=>{ const e=$(id); if(e) _entrada[id]=e.value; }); }

const UFS_BR=['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
function entradaTeste() {
  const v=id=>escAttr(_entrada[id]||'');
  return `
      <div style="font-family:var(--font-head);font-size:22px;font-weight:700">Comece agora, sem pagar nada</div>
      <div class="text-muted text-sm mt-4 mb-16">São 30 dias com até 300 animais. Não pede cartão.</div>
      <div class="form-group mb-12">
        <div class="label">Nome da fazenda *</div>
        <input type="text" id="tg-fazenda" value="${v('tg-fazenda')}" maxlength="60" placeholder="Ex: Fazenda Boa Esperança" autocomplete="off">
      </div>
      <div class="mb-12" style="display:grid;grid-template-columns:1fr 110px;gap:12px">
        <div class="form-group"><div class="label">Cidade *</div><input type="text" id="tg-cidade" value="${v('tg-cidade')}" maxlength="60" placeholder="Ex: Rondonópolis" autocomplete="off"></div>
        <div class="form-group"><div class="label">Estado *</div><select id="tg-uf"><option value="">UF</option>${UFS_BR.map(u=>`<option${_entrada['tg-uf']===u?' selected':''}>${u}</option>`).join('')}</select></div>
      </div>
      <div class="form-group mb-12">
        <div class="label">Seu @ do Instagram ou telefone *</div>
        <input type="text" id="tg-contato" value="${v('tg-contato')}" maxlength="80" placeholder="Ex: @fazendaboaesperanca" autocomplete="off">
      </div>
      <div class="mb-16" style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div class="form-group"><div class="label">Quantos animais? *</div><input type="number" id="tg-animais" value="${v('tg-animais')}" min="0" max="500000" placeholder="Ex: 120"></div>
        <div class="form-group"><div class="label">Como controla hoje?</div><select id="tg-controle"><option value="">Escolha</option>${['Caderno','Planilha','Outro programa','De cabeça'].map(u=>`<option${_entrada['tg-controle']===u?' selected':''}>${u}</option>`).join('')}</select></div>
      </div>
      <button class="btn btn-primary w-full" id="lic-ok" style="padding:13px;font-size:15px" onclick="comecarTeste()">${ic('check',16)} Começar meus 30 dias</button>
      <div class="text-xs text-muted mt-12" style="line-height:1.65">
        Precisa de internet só neste momento. Os dados acima e um código deste ${APARELHO} vão para o Eduardo, do GadoControl, liberar o teste e falar com você. O que você cadastrar do rebanho fica só aqui.
      </div>`;
}
function entradaChave(lic, nova) {
  return `
      <div style="font-family:var(--font-head);font-size:22px;font-weight:700">${nova?'Confirme sua chave':'Digite a sua chave'}</div>
      ${nova?`
      <div class="alert-bar mt-10 mb-16" style="background:var(--accent-dim);border:1px solid #4a9e6e66">
        <span class="alert-icon">${ic('check',16)}</span>
        <div class="text-xs" style="color:var(--accent);line-height:1.6">
          <strong>Versão nova instalada${lic.appVersion?' ('+escHtml(lic.appVersion)+')':''}. Seus dados estão salvos.</strong><br>
          ${lic.chaveAntiga?'Nesta versão a licença ficou mais segura. Digite a mesma chave de sempre, uma vez, com internet.':'Digite a mesma chave de sempre. É só uma vez nesta versão.'}${lic.farmName?`<br>Fazenda: <strong>${escHtml(lic.farmName)}</strong>`:''}
        </div>
      </div>`:`<div class="text-muted text-sm mt-4 mb-16">Ela está na mensagem que você recebeu. Os tracinhos entram sozinhos.</div>`}
      <div class="form-group mb-16">
        <div class="label">Chave *</div>
        <input type="text" id="lic-key" value="${escAttr(_entrada['lic-key']||'')}" placeholder="${lic.chaveAntiga?'XXXX-XXXX-XXXX-XXXX-XXXX':'GADO-XXXX-XXXX'}" autocomplete="off" spellcheck="false"
               style="font-family:monospace;font-size:18px;letter-spacing:2px;text-transform:uppercase">
      </div>
      <button class="btn btn-primary w-full" id="lic-ok" style="padding:13px;font-size:15px" onclick="doActivate()">${ic('unlock',16)} Ativar</button>
      <div class="text-xs text-muted mt-14" style="text-align:center;line-height:1.8">
        Não tem uma chave? Chame <strong style="color:var(--accent)">${CONTATO.arroba}</strong> no Instagram.<br>
        <a href="#" class="so-pc" id="abre-semnet" style="color:var(--muted);text-decoration:underline" onclick="document.getElementById('caixa-semnet').style.display='';this.style.display='none';return false">Este computador não tem internet</a>
      </div>
      <div id="caixa-semnet" style="display:none" class="mt-14">
        <div class="divider" style="margin:0 0 14px"></div>
        <div class="text-sm mb-12" style="line-height:1.7"><strong>Mais fácil:</strong> ligue a internet do celular no computador por um minuto (roteador do celular) e toque em Ativar.</div>
        <div class="text-sm mb-10" style="line-height:1.7"><strong>Sem jeito?</strong> Mande este código para ${CONTATO.arroba}:
          <strong style="font-family:monospace;font-size:16px;letter-spacing:1px;color:var(--gold)">${escHtml(LICENSE_INFO.machineCode||'—')}</strong>
          <button class="btn-ghost" style="padding:3px 9px" onclick="copyMachineCode(${jsAttr(LICENSE_INFO.machineCode||'')})">Copiar</button><br>Depois cole aqui o texto que você receber:</div>
        <textarea id="lic-texto" rows="3" placeholder="GC1..." spellcheck="false" style="width:100%;font-family:monospace;font-size:12px;resize:vertical"></textarea>
        <button class="btn btn-secondary w-full mt-10" onclick="colarLicenca()">${ic('clipboard',16)} Liberar com este texto</button>
      </div>`;
}
function ligarEntrada(aba) {
  document.querySelectorAll('#root input,#root select,#root textarea').forEach(e=>e.addEventListener('input',()=>erroEntrada('')));   // corrigiu: o aviso some
  const enter=(id,fn)=>{ const e=$(id); if(e) e.addEventListener('keydown',ev=>{ if(ev.key==='Enter'){ ev.preventDefault(); fn(); } }); };
  if (aba==='teste') {
    const ordem=['tg-fazenda','tg-cidade','tg-uf','tg-contato','tg-animais','tg-controle'];
    ordem.forEach((id,i)=>enter(id,()=>{ const p=$(ordem[i+1]); if(p) p.focus(); else comecarTeste(); }));
    setTimeout(()=>$('tg-fazenda')?.focus(),80);
    return;
  }
  const k=$('lic-key'); if(!k) return;
  k.addEventListener('input',function(){
    const v=this.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,20);
    this.value=(v.match(/.{1,4}/g)||[]).join('-');
  });
  enter('lic-key',()=>doActivate());
  setTimeout(()=>k.focus(),80);
}
function erroEntrada(msg) { const c=$('lic-error'), t=$('lic-error-text'); if(!c||!t) return; c.style.display=msg?'':'none'; t.textContent=msg||''; if(msg) c.scrollIntoView({block:'nearest'}); }
// Trava o botão enquanto conversa com o servidor (a primeira resposta pode levar alguns segundos).
async function ocupado(texto, fn) {
  const b=$('lic-ok'), antes=b?b.innerHTML:'';
  if (b) { if (b.disabled) return null; b.disabled=true; b.style.opacity='.7'; b.textContent=texto; }
  erroEntrada('');
  let r=null;
  try { r=await fn(); } catch(e) { r=null; }
  if (b && document.body.contains(b)) { b.disabled=false; b.style.opacity=''; b.innerHTML=antes; }
  return r || { ok:false, codigo:'SEM_INTERNET' };
}
const SEM_NET=CELULAR?'Sem internet agora. Ligue o Wi-Fi ou os dados do celular e tente de novo.':'Sem internet agora. Se o computador não tem internet, ligue a do celular por um minuto (roteador do celular) e tente de novo.';

// ── Seguir para liberar (pedido do dono, 24/12/2026) ──────────────────────────
// Os 30 dias pedem que a pessoa siga @gadocontrol. O Instagram não conta para nenhum programa quem segue quem: aqui se
// pede e se confia, e o @ que ela escreveu fica na planilha. Quem não usa Instagram passa pela saída de baixo.
const PERFIL_DO_INSTAGRAM='https://www.instagram.com/gadocontrol/';
let _segue='';   // 's' disse que segue · 'n' não usa Instagram
function pedirParaSeguir() {
  guardarDigitado(); const c=document.getElementById('entrada-corpo'); if(!c) return;
  const seguir=CELULAR
    ? `<a class="btn btn-primary w-full" id="sg-abrir" style="padding:14px;font-size:16px;justify-content:center" href="${PERFIL_DO_INSTAGRAM}" target="_blank" rel="noopener">Seguir no Instagram</a>`
    : `<div class="flex items-center gap-16" style="flex-wrap:wrap"><div id="qr-seguir" style="background:#fff;padding:8px;border-radius:10px;line-height:0"></div><div style="flex:1;min-width:190px;font-size:14.5px;line-height:1.6">Aponte a câmera do celular para o quadrado e toque em <b>Seguir</b>.<button type="button" class="btn btn-secondary mt-10" id="sg-abrir">Abrir no navegador daqui</button></div></div>`;
  c.innerHTML=`
      <div style="font-family:var(--font-head);font-size:22px;font-weight:700">Falta só seguir ${CONTATO.arroba}</div>
      <div class="text-muted text-sm mt-4 mb-16" style="line-height:1.6">É o que libera os seus 30 dias. Lá saem as novidades do programa e dicas para a lida.</div>
      ${seguir}
      <button type="button" class="btn ${CELULAR?'btn-secondary':'btn-primary'} w-full mt-16" id="lic-ok" style="padding:13px;font-size:15px" ${CELULAR?'disabled':''}>${ic('check',16)} Já segui. Começar meus 30 dias</button>
      <div class="flex justify-between mt-12"><button type="button" class="btn-ghost" id="sg-volta">Voltar</button><button type="button" class="btn-ghost" id="sg-nao">Não uso Instagram</button></div>`;
  const ok=$('lic-ok'); if(CELULAR) ok.style.opacity='.55'; else desenharQR($('qr-seguir'),PERFIL_DO_INSTAGRAM,130);
  $('sg-abrir').addEventListener('click',()=>{ if(!CELULAR){ if(window.gadoAPI?.openInstagram) window.gadoAPI.openInstagram(); return; } setTimeout(()=>{ ok.disabled=false; ok.style.opacity=''; ok.classList.replace('btn-secondary','btn-primary'); $('sg-abrir').classList.replace('btn-primary','btn-secondary'); },600); });
  ok.onclick=()=>{ _segue='s'; comecarTeste(); }; $('sg-nao').onclick=()=>{ _segue='n'; comecarTeste(); }; $('sg-volta').onclick=()=>showActivationScreen({aba:'teste'});
  if(!CELULAR) setTimeout(()=>ok.focus(),60);   // no teclado, Enter de novo e segue
}
window.comecarTeste=async function(){
  const v=id=>($(id)?$(id).value:_entrada[id]||'').trim();   // na tela de seguir, os campos já ficaram guardados
  const f={ fazenda:v('tg-fazenda'), cidade:v('tg-cidade'), uf:v('tg-uf'), contato:v('tg-contato'), animais:v('tg-animais'), controle:v('tg-controle') };
  const falta=(id,m)=>{ erroEntrada(m); $(id)?.focus(); };
  if(f.fazenda.length<2) return falta('tg-fazenda','Escreva o nome da fazenda.');
  if(f.cidade.length<2) return falta('tg-cidade','Escreva a cidade.');
  if(!f.uf) return falta('tg-uf','Escolha o estado.');
  if(f.contato.length<5) return falta('tg-contato','Escreva o seu @ do Instagram ou telefone.');
  if(f.animais===''||!(+f.animais>=0)) return falta('tg-animais','Diga quantos animais você tem. Pode ser um número aproximado.');
  if(!window.gadoAPI?.startTrial) return erroEntrada('O teste começa só no programa instalado.');
  if(!_segue){ erroEntrada(''); pedirParaSeguir(); Mov.passo(document.getElementById('entrada-corpo'),1); return; }
  const r=await ocupado('Liberando seu teste…',()=>window.gadoAPI.startTrial({...f,segue:_segue}));
  if(!r) return;
  if(!r.ok) return erroEntrada(r.codigo==='SEM_INTERNET'?SEM_NET:r.codigo==='TESTE_USADO'?r.error+' Para continuar, chame @gadocontrol no Instagram e peça a sua chave. Seus dados continuam salvos.':r.error);
  guardarLicenca(r); _entrada={}; _acabouDeAtivar=true;
  wizData.profile={ farmName:f.fazenda, city:f.cidade, state:f.uf, ...wizData.profile };
  await startApp();
  toast('Teste liberado: vale até '+diaBR(r.fim)+'. Bom trabalho!','success');
};

window.doActivate=async function(){
  const key=($('lic-key')?.value||'').trim();
  if(!key) return erroEntrada('Digite a chave.');
  if(!window.gadoAPI) return erroEntrada('A ativação funciona só no programa instalado.');
  const r=await ocupado('Conferindo a chave…',()=>window.gadoAPI.activateLicense({key}));
  if(!r) return;
  if(r.ok){ guardarLicenca(r); _entrada={}; _acabouDeAtivar=true; startApp(); return; }
  if(r.machineMismatch){ showMachineMismatchScreen({machineCode:r.machineCode}); return; }
  erroEntrada(r.codigo==='SEM_INTERNET'?SEM_NET:(r.error||'Chave inválida.'));
};

window.colarLicenca=async function(){
  const t=($('lic-texto')?.value||'').trim();
  if(!t) return erroEntrada('Cole o texto que você recebeu.');
  if(!window.gadoAPI?.pasteLicense) return erroEntrada('A ativação funciona só no programa instalado.');
  const r=await window.gadoAPI.pasteLicense(t);
  if(r&&r.ok){ guardarLicenca(r); _entrada={}; startApp(); } else erroEntrada((r&&r.error)||'Não consegui ler esse texto.');
};

// ══════════════════════════════════════════════════════════════════════════════
// ── ASSISTENTE DE PRIMEIRO ACESSO ──────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
let wizStep = 1;
const WIZ_TOTAL = 4;
let wizData = { profile:{}, pastures:[], keepExamples:true };

function needsSetup() {
  // O assistente aparece UMA ÚNICA VEZ. A decisão depende só desta marca —
  // não do nome da fazenda. Antes, quem fechava o assistente no meio (sem
  // chegar no último passo) via a tela de boas-vindas em toda abertura.
  return !isReadOnly() && !(STATE.settings && STATE.settings.setupDone);   // só consultando: nada para configurar agora
}

// Marca o assistente como "já visto" no instante em que ele aparece na tela.
// Assim, mesmo que a pessoa feche o programa no meio, ele não volta sozinho.
// Para rodar de novo: Configurações → "Rodar o assistente de novo".
async function markSetupSeen() {
  if (STATE.settings && STATE.settings.setupDone) return;
  STATE.settings = { ...(STATE.settings||{}), setupDone:true, novidade:{ v:Lida.versaoNova, ok:true } };   // 6.9: para quem instala agora, tudo é novo
  await saveState();
}

function wizHeader() {
  const pct = (wizStep/WIZ_TOTAL)*100;
  return `
    <div style="text-align:right;margin:-8px -8px 0 0">
      <button class="btn-ghost" style="font-size:12px;padding:5px 11px;color:var(--muted)"
              onclick="wizSkip()">${wizData.rerun ? 'Cancelar' : 'Pular por enquanto →'}</button>
    </div>
    <div style="text-align:center;margin-bottom:26px">
      <div style="line-height:0;display:flex;justify-content:center">${logoMark(62,"#5cbf86")}</div>
      <div style="font-family:var(--font-head);font-size:26px;font-weight:700;margin-top:8px">Bem-vindo ao GadoControl</div>
      <div style="color:var(--muted);font-size:14px;margin-top:2px">Vamos configurar sua fazenda — leva menos de 2 minutos</div>
    </div>
    <div style="margin-bottom:22px">
      <div class="flex justify-between mb-6">
        <span class="text-xs text-muted">Passo ${wizStep} de ${WIZ_TOTAL}</span>
        <span class="text-xs text-muted">${Math.round(pct)}%</span>
      </div>
      <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:var(--accent)"></div></div>
    </div>`;
}


// ══════════════════════════════════════════════════════════════════════════════
// ── SELETOR DE MODO (Campo x Escritório) ───────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// ── Senha do Modo Escritório ─────────────────────────────────────────────────
// Protege as funções administrativas: quem está no Modo Campo (funcionário) não
// consegue entrar no Modo Escritório sem a senha cadastrada no primeiro acesso.
function officeHash(){ return (STATE.settings && STATE.settings.officePasswordHash) || ''; }
function hasOfficePassword(){ return !!officeHash(); }
// 6.3: a senha é guardada com scrypt e sal (antes: SHA-256 sem sal).
function resumoSenhaEscritorio(plain){
  const api = window.gadoAPI;
  if (api && api.resumoSenha) { const r = api.resumoSenha(plain); if (r) return r; }
  return (api && api.hashText) ? api.hashText(plain) : plain;
}
async function setOfficePassword(plain){
  STATE.settings = STATE.settings || {};
  if(!plain){ delete STATE.settings.officePasswordHash; }
  else { STATE.settings.officePasswordHash = resumoSenhaEscritorio(plain); }
  await saveState();
}
function checkOfficePassword(plain){
  const h = officeHash(); if(!h) return true;
  const api = window.gadoAPI;
  if (api && api.conferirSenha) {
    const r = api.conferirSenha(plain, h) || {};
    // senha no formato antigo e correta: regrava no formato novo, sem perguntar nada
    if (r.ok && r.atualizar) { STATE.settings.officePasswordHash = r.atualizar; saveState(); }
    return !!r.ok;
  }
  const test = (api && api.hashText) ? api.hashText(plain) : plain;
  return test === h;
}
// Muitas tentativas erradas seguidas: espera 30 segundos (contra "chutar" a senha).
let _tentativasSenha = 0, _senhaEsperaAte = 0;
// Pede a senha; só chama onOk() se estiver correta (ou se não houver senha).
window.requestOfficeAccess = function(onOk){
  if(!hasOfficePassword()){ onOk(); return; }
  const ov=document.createElement('div');
  ov.className='modal-overlay';
  ov.style.cssText='position:fixed;inset:0;background:rgba(13,17,23,.78);z-index:9500;display:flex;align-items:center;justify-content:center;padding:20px';
  ov.innerHTML=`
    <div class="modal-box" style="max-width:400px;width:100%;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:24px">
      <div style="text-align:center;margin-bottom:6px">${ic('lock',30,'#4a9e6e')}</div>
      <div style="font-family:var(--font-head);font-size:19px;font-weight:700;text-align:center">Modo Escritório protegido</div>
      <div class="text-sm text-muted" style="text-align:center;margin:6px 0 16px">Digite a senha para acessar as funções administrativas.</div>
      <input type="password" id="office-pass-input" placeholder="Senha do escritório" autocomplete="off"
             style="width:100%;padding:12px;font-size:15px;text-align:center;letter-spacing:2px" />
      <div id="office-pass-err" style="color:#e05252;font-size:12px;text-align:center;height:16px;margin-top:6px"></div>
      <div style="display:flex;gap:10px;margin-top:10px">
        <button class="btn btn-secondary" style="flex:1" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
        <button class="btn btn-primary" style="flex:1" id="office-pass-ok">${ic('check',16)} Entrar</button>
      </div>
      <button class="btn-ghost w-full mt-10" style="justify-content:center" id="office-pass-esq">Esqueci a senha</button>
    </div>`;
  document.body.appendChild(ov);
  const input=ov.querySelector('#office-pass-input');
  const err=ov.querySelector('#office-pass-err');
  const tryOk=()=>{
    const agora=Date.now();
    if(agora<_senhaEsperaAte){ err.textContent='Muitas tentativas. Aguarde '+Math.ceil((_senhaEsperaAte-agora)/1000)+' segundos.'; return; }
    if(checkOfficePassword(input.value)){ _tentativasSenha=0; ov.remove(); onOk(); }
    else {
      _tentativasSenha++;
      if(_tentativasSenha>=5){ _tentativasSenha=0; _senhaEsperaAte=agora+30000; err.textContent='Muitas tentativas. Aguarde 30 segundos.'; }
      else err.textContent='Senha incorreta.';
      input.value=''; input.focus();
    }
  };
  ov.querySelector('#office-pass-ok').onclick=tryOk;
  ov.querySelector('#office-pass-esq').onclick=()=>{ ov.remove(); esqueciSenha(onOk); };
  input.onkeydown=(e)=>{ if(e.key==='Enter') tryOk(); if(e.key==='Escape') ov.remove(); };
  setTimeout(()=>input.focus(),50);
};

// Esqueceu a senha: quem tem a chave do programa, que veio na compra, cria outra. No teste grátis não existe chave.
function esqueciSenha(onOk){
  const temChave=LICENSE_INFO.tipo==='C'&&!!(window.gadoAPI&&window.gadoAPI.sameKey);
  const ov=document.createElement('div'); ov.className='modal-overlay';
  ov.style.cssText='position:fixed;inset:0;background:rgba(13,17,23,.78);z-index:9500;display:flex;align-items:center;justify-content:center;padding:20px';
  ov.innerHTML=`<div class="modal-box" style="max-width:420px;width:100%;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:24px">
    <div style="font-family:var(--font-head);font-size:19px;font-weight:700;margin-bottom:6px">Criar outra senha</div>
    ${temChave?`<div class="text-sm text-muted" style="margin-bottom:14px;line-height:1.55">Digite a chave do programa. É a que você recebeu quando comprou ou assinou.</div>
    <input id="esq-chave" autocomplete="off" spellcheck="false" placeholder="Chave do programa" style="width:100%;padding:12px;font-size:15px;text-align:center;letter-spacing:1px">
    <div id="esq-err" style="color:var(--danger);font-size:12px;text-align:center;min-height:16px;margin-top:6px"></div>`
    :`<div class="text-sm text-muted" style="margin-bottom:14px;line-height:1.55">No teste grátis ainda não há chave para confirmar que é você. Fale com a gente.</div>${cartaoContato('Para criar outra senha')}`}
    <div style="display:flex;gap:10px;margin-top:12px">
      <button class="btn btn-secondary" style="flex:1" onclick="this.closest('.modal-overlay').remove()">${temChave?'Cancelar':'Fechar'}</button>
      ${temChave?`<button class="btn btn-primary" style="flex:1" id="esq-ok">${ic('check',16)} Conferir</button>`:''}
    </div></div>`;
  document.body.appendChild(ov);
  if(!temChave) return;
  const campo=ov.querySelector('#esq-chave'), err=ov.querySelector('#esq-err'), bt=ov.querySelector('#esq-ok');
  bt.onclick=async()=>{
    if(bt.disabled) return; bt.disabled=true;
    let r=null; try { r=await window.gadoAPI.sameKey(campo.value); } catch(e) {}
    bt.disabled=false;
    if(!r||!r.ok){ err.textContent='Esta não é a chave deste programa. Confira letra por letra.'; campo.focus(); return; }
    await setOfficePassword(''); _tentativasSenha=0; _senhaEsperaAte=0;
    ov.remove(); onOk(); showOfficePasswordModal(); toast('A senha antiga foi apagada. Crie a nova.','info');
  };
  campo.onkeydown=(e)=>{ if(e.key==='Enter') bt.click(); if(e.key==='Escape') ov.remove(); };
  setTimeout(()=>campo.focus(),50);
}

// Modal para DEFINIR ou TROCAR a senha (usado nas Configurações).
window.showOfficePasswordModal=function(){
  const ov=document.createElement('div'); ov.className='modal-overlay';
  ov.style.cssText='position:fixed;inset:0;background:rgba(13,17,23,.78);z-index:9500;display:flex;align-items:center;justify-content:center;padding:20px';
  ov.innerHTML=`<div class="modal-box" style="max-width:420px;width:100%;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:24px">
    <div style="font-family:var(--font-head);font-size:18px;font-weight:700;margin-bottom:4px">${hasOfficePassword()?'Trocar senha do Escritório':'Definir senha do Escritório'}</div>
    <div class="text-sm text-muted" style="margin-bottom:14px">Use uma senha fácil de lembrar. Ela será pedida para entrar no Modo Escritório.</div>
    <input type="password" id="op-new" placeholder="Nova senha" autocomplete="new-password" style="width:100%;padding:11px;margin-bottom:8px">
    <input type="password" id="op-new2" placeholder="Repita a nova senha" autocomplete="new-password" style="width:100%;padding:11px">
    <div id="op-err" style="color:#e05252;font-size:12px;height:16px;margin-top:6px"></div>
    <div style="display:flex;gap:10px;margin-top:8px">
      <button class="btn btn-secondary" style="flex:1" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
      <button class="btn btn-primary" style="flex:1" id="op-save">${ic('check',16)} Salvar</button>
    </div></div>`;
  document.body.appendChild(ov);
  const n1=ov.querySelector('#op-new'), n2=ov.querySelector('#op-new2'), err=ov.querySelector('#op-err');
  ov.querySelector('#op-save').onclick=async()=>{
    const a=(n1.value||'').trim(), b=(n2.value||'').trim();
    if(a.length<3){ err.textContent='A senha precisa ter pelo menos 3 caracteres.'; return; }
    if(a!==b){ err.textContent='As senhas não conferem.'; return; }
    await setOfficePassword(a); ov.remove(); toast('Senha do Escritório salva.','success');
    if(currentPage==='settings') renderSettings();
  };
  const go=(e)=>{ if(e.key==='Enter') ov.querySelector('#op-save').click(); if(e.key==='Escape') ov.remove(); };
  n1.onkeydown=go; n2.onkeydown=go; setTimeout(()=>n1.focus(),50);
};
window.removeOfficePassword=function(){
  confirmDialog('Remover a senha do Modo Escritório? Qualquer pessoa poderá acessar o Escritório.', async ()=>{
    await setOfficePassword(''); toast('Senha removida.','info');
    if(currentPage==='settings') renderSettings();
  });
};

function showModeSelector() {
  document.getElementById('root').innerHTML=`
    <div class="entrada">${paisagem(new Date(),'cheia')}
      <div class="entrada-rola"><div class="entrada-quadro" style="max-width:760px"><div class="card">
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:22px">
          <div style="line-height:0">${logoMark(52,"#4a9e6e")}</div>
          <div>
            <div style="font-family:var(--font-head);font-size:28px;font-weight:700;line-height:1.1">${escHtml((STATE.farmProfile&&STATE.farmProfile.farmName)||LICENSE_INFO.farmName||'GadoControl')}</div>
            <div style="color:var(--muted);font-size:15px;margin-top:2px">Como você vai usar o programa agora?</div>
          </div>
        </div>
        <div class="modos" id="mode-cards">
          ${[['office','toolbox','Escritório','Todas as funções. Para quem administra a fazenda.','#3d8fe0'],['field','wheat','Campo','Tela simples, com botões grandes. Para o curral e o pasto.','#4a9e6e']].map(([m,i,n,d,c])=>`
          <button class="mode-card" style="--c:${c}" onclick="enterMode('${m}')">
            <span class="modo-icone">${ic(i,40,c)}</span><b>${n}</b><span>${d}</span>
          </button>`).join('')}
        </div>
        ${hasOfficePassword()?'':`<label class="checkbox-row" style="font-size:14px;margin-top:20px"><input type="checkbox" id="mode-remember"> Sempre entrar neste modo, sem perguntar</label>`}
        <div class="text-sm text-muted ${hasOfficePassword()?'mt-20':'mt-6'}">${hasOfficePassword()?'O Escritório pede a senha. O Campo abre direto.':'Dá para trocar de modo a qualquer hora, no alto da tela.'}</div>
      </div></div></div>
    </div>
    <div id="toast-container"></div>`;
  applyTheme(STATE.settings?.theme||'dark');
  applyFontScale(STATE.settings?.fontScale||'normal');
}

window.enterMode=async function(mode){
  const proceed=async ()=>{
    APP_MODE = mode;
    const remember = $('mode-remember')?.checked;
    if(remember){
      STATE.settings = {...(STATE.settings||{}), defaultMode: mode};
      await saveState();
    }
    buildAppShell();
  };
  // Entrar no Escritório exige a senha (se houver). O Campo é livre.
  if(mode==='office'){ requestOfficeAccess(proceed); } else { proceed(); }
};

window.switchMode=function(){
  // Alterna entre Campo e Escritório. Ir para o Escritório pede a senha (se houver).
  const novo = APP_MODE==='field' ? 'office' : 'field';
  const proceed=()=>{
    APP_MODE = novo;
    STATE.settings = {...(STATE.settings||{}), defaultMode: novo};
    saveState();
    buildAppShell();
    toast(novo==='field'?'Modo Campo ativado':'Modo Escritório ativado','info');
  };
  if(novo==='office'){ requestOfficeAccess(proceed); } else { proceed(); }
};

function showSetupWizard() {
  document.getElementById('root').innerHTML=`
    <div class="entrada">${paisagem(new Date(),'cheia')}
      <div class="entrada-rola"><div class="entrada-quadro" style="max-width:640px"><div class="card" id="wiz-card"></div></div></div>
    </div>
    <div id="toast-container"></div>`;
  applyTheme('dark');
  // Grava "já vi o assistente" agora, e não só no último passo. É isto que
  // impede a tela de boas-vindas de voltar em toda abertura do programa.
  markSetupSeen();
  renderWizStep();
}

function renderWizStep() {
  const c = $('wiz-card');
  if (!c) return;

  if (wizStep === 1) {
    c.innerHTML = wizHeader() + `
      ${wizData.rerun?'':`<div class="ja-usa mb-18"><span>Já usa o GadoControl ${CELULAR?'no computador ou em outro celular':'no celular ou em outro computador'}?</span><button type="button" class="btn btn-secondary btn-sm" onclick="wizOpenCopy()">${ic('download',15)} Abrir a minha cópia</button></div>`}
      <div class="section-title mb-4">${ic('farm',16)} Dados da propriedade</div>
      <div class="text-muted text-sm mb-18">Esses dados aparecem nos relatórios e na declaração de rebanho.</div>
      <div class="form-group mb-12">
        <div class="label">Nome da fazenda / sítio *</div>
        <input id="w-farm" value="${escHtml(wizData.profile.farmName||LICENSE_INFO.farmName||'')}" placeholder="Ex: Fazenda Boa Esperança" style="font-size:15px">
        <div class="text-xs text-muted mt-4">${ic('check',16)} Preenchido com o nome da sua licença. Pode ajustar se quiser.</div>
      </div>
      <div class="grid-2 gap-12 mb-12">
        <div class="form-group"><div class="label">Município</div><input id="w-city" value="${escHtml(wizData.profile.city||'')}" placeholder="Nome do município"></div>
        <div class="form-group"><div class="label">Estado (UF)</div><input id="w-state" value="${escHtml(wizData.profile.state||'')}" placeholder="Ex: SP" maxlength="2"></div>
      </div>
      <div class="grid-2 gap-12 mb-12">
        <div class="form-group"><div class="label">Área total (hectares) *</div><input type="number" step="0.01" id="w-area" value="${escHtml(wizData.profile.totalArea||'')}" placeholder="Ex: 50"></div>
        <div class="form-group"><div class="label">Área usada com gado (ha)</div><input type="number" step="0.01" id="w-actarea" value="${escHtml(wizData.profile.activityArea||'')}" placeholder="Ex: 40"></div>
      </div>
      <div class="form-group mb-12"><div class="label">Bairro / localidade</div><input id="w-district" value="${escHtml(wizData.profile.district||'')}" placeholder="Ex: Santa Vitória"></div>
      <div class="form-group mb-12">
        <div class="label">Modalidade principal da fazenda *</div>
        <div class="grid-2 gap-8 mt-6" id="wiz-mode-grid">
          ${[['cria','Cria','Cria bezerros até desmama'],
             ['recria','Recria','Desenvolve do desmame até venda/engorda'],
             ['engorda','Engorda','Compra garrotes e termina para abate'],
             ['misto','Misto / Ciclo Completo','Mais de uma atividade na propriedade'],
            ].map(([v,l,d])=>`
            <div class="wiz-mode-card" data-mode="${v}"
                 style="border:2px solid ${(wizData.profile.farmingMode||'misto')===v?'var(--accent)':'var(--border)'};border-radius:10px;padding:12px;cursor:pointer;background:${(wizData.profile.farmingMode||'misto')===v?'var(--accent-dim)':'var(--bg)'};transition:.15s"
                 onclick="wizPickMode(${jsAttr(v)})">
              <div style="font-weight:700;font-size:13px">${l}</div>
              <div class="text-xs text-muted mt-2">${d}</div>
            </div>`).join('')}
        </div>
        <input type="hidden" id="w-farming-mode" value="${wizData.profile.farmingMode||'misto'}">
      </div>
      <div class="alert-bar mt-8" style="background:var(--info-dim);border:1px solid #3d8fe044">
        <span class="alert-icon">${ic('bulb',16)}</span>
        <div class="text-xs" style="color:var(--info)">A área é usada para calcular a lotação (quantos animais cabem por hectare). Você pode alterar tudo isso depois.</div>
      </div>
      <div class="flex gap-10 mt-20">
        <button class="btn btn-primary" style="flex:1;padding:13px" onclick="wizNext()">Continuar →</button>
      </div>`;
    setTimeout(()=>$('w-farm')?.focus(),80);
  }

  else if (wizStep === 2) {
    c.innerHTML = wizHeader() + `
      <div class="section-title mb-4">${ic('user',16)} Dados do produtor</div>
      <div class="text-muted text-sm mb-18">Necessários para a declaração de rebanho e o livro caixa. Pode pular e preencher depois.</div>
      <div class="form-group mb-12">
        <div class="label">Nome completo do produtor</div>
        <input id="w-prod" value="${escHtml(wizData.profile.producerName||'')}" placeholder="Nome de quem responde pela propriedade">
      </div>
      <div class="grid-2 gap-12 mb-12">
        <div class="form-group"><div class="label">CPF ou CNPJ</div><input id="w-cpfcnpj" value="${escHtml(wizData.profile.cpfCnpj||'')}" placeholder="Digite só os números" oninput="maskCpfCnpj(this)" maxlength="18"></div>
        <div class="form-group"><div class="label">Telefone</div><input id="w-phone" value="${escHtml(wizData.profile.phone||'')}" placeholder="(00) 00000-0000"></div>
      </div>
      <div class="grid-2 gap-12 mb-12">
        <div class="form-group"><div class="label">Código da propriedade (IDAF/GEDAVE)</div><input id="w-code" value="${escHtml(wizData.profile.propertyCode||'')}" placeholder="Opcional"></div>
        <div class="form-group"><div class="label">CEP</div><input id="w-zip" value="${escHtml(wizData.profile.zip||'')}" placeholder="00000-000"></div>
      </div>
      <div class="alert-bar mt-8" style="background:var(--warn-dim);border:1px solid #e6a81744">
        <span class="alert-icon">${ic('clipboard',16)}</span>
        <div class="text-xs" style="color:var(--warn)">O código da propriedade aparece na sua declaração de rebanho da Defesa Agropecuária. Se não tiver em mãos agora, deixe em branco.</div>
      </div>${Lida.lojasNoAssistente(wizData.mercado || (STATE.settings||{}).mercado || {})}
      <div class="flex gap-10 mt-20">
        <button class="btn btn-secondary" onclick="wizBack()">← Voltar</button>
        <button class="btn btn-primary" style="flex:1;padding:13px" onclick="wizNext()">Continuar →</button>
      </div>`;
  }

  else if (wizStep === 3) {
    const list = wizData.pastures.length ? wizData.pastures : [{name:'',area:'',capacity:''}];
    wizData.pastures = list;
    c.innerHTML = wizHeader() + `
      <div class="section-title mb-4">${ic('grass',16)} Pastos da fazenda</div>
      <div class="text-muted text-sm mb-18">Cadastre os pastos onde os animais ficam. Você pode adicionar mais depois.</div>
      <div id="wiz-pastures">
        ${list.map((p,i)=>`
          <div class="card card-sm mb-10" style="background:var(--bg)">
            <div class="flex justify-between items-center mb-8">
              <span style="font-weight:600;font-size:13px">Pasto ${i+1}</span>
              ${list.length>1?`<button class="btn-icon" title="Tirar este pasto" onclick="wizDelPasture(${i})">${ic('trash',16)}</button>`:''}
            </div>
            <div class="form-group mb-8"><div class="label">Nome</div>
              <input class="wp-name" data-i="${i}" value="${escHtml(p.name||'')}" placeholder="Ex: Pasto do Fundo"></div>
            <div class="grid-2 gap-10">
              <div class="form-group"><div class="label">Área (ha)</div>
                <input type="number" step="0.01" class="wp-area" data-i="${i}" value="${escHtml(p.area||'')}" placeholder="Ex: 20"></div>
              <div class="form-group"><div class="label">Capacidade (animais adultos)</div>
                <input type="number" class="wp-cap" data-i="${i}" value="${escHtml(p.capacity||'')}" placeholder="Ex: 30"></div>
            </div>
          </div>`).join('')}
      </div>
      <button class="btn-ghost w-full mb-16" onclick="wizAddPasture()">${ic('plus',16)} Adicionar outro pasto</button>
      <div class="alert-bar" style="background:var(--info-dim);border:1px solid #3d8fe044">
        <span class="alert-icon">${ic('bulb',16)}</span>
        <div class="text-xs" style="color:var(--info)">Não sabe a capacidade? Uma regra prática é 1 animal adulto por hectare em pasto comum.</div>
      </div>
      <div class="flex gap-10 mt-20">
        <button class="btn btn-secondary" onclick="wizBack()">← Voltar</button>
        <button class="btn btn-primary" style="flex:1;padding:13px" onclick="wizNext()">Continuar →</button>
      </div>`;
  }

  else if (wizStep === 4) {
    // Reexecutando o assistente (Configurações) → NUNCA oferecer apagar dados.
    const examplesBlock = wizData.rerun ? `
      <div class="alert-bar mb-16" style="background:var(--accent-dim);border:1px solid #4a9e6e44">
        <span class="alert-icon">${ic('check',16)}</span>
        <div class="text-xs" style="color:var(--accent)">
          <strong>Seus dados estão protegidos.</strong> Este assistente está apenas atualizando o
          cadastro da propriedade e os pastos. Nenhum animal, vacina ou lançamento será apagado.
        </div>
      </div>` : `
      <div class="section-title mb-4">${ic('cow',16)} Dados de exemplo</div>
      <div class="text-muted text-sm mb-18">O programa vem com animais de exemplo para você conhecer o sistema. O que prefere?</div>

      <div class="card card-sm mb-12" style="background:var(--bg);border:2px solid ${wizData.keepExamples?'var(--accent)':'var(--border)'};cursor:pointer" onclick="wizSetExamples(true)">
        <div class="flex items-start gap-12">
          <span style="font-size:26px">${wizData.keepExamples?''+ic('check',16)+'':''+ic('checkboxOff',16)+''}</span>
          <div>
            <div style="font-weight:700;font-size:14px">Manter os exemplos (recomendado)</div>
            <div class="text-xs text-muted mt-4">Vem com animais, vacinas e lançamentos de exemplo para você aprender a usar.
            Depois é só apagar em Configurações quando cadastrar os seus.</div>
          </div>
        </div>
      </div>

      <div class="card card-sm mb-16" style="background:var(--bg);border:2px solid ${!wizData.keepExamples?'var(--accent)':'var(--border)'};cursor:pointer" onclick="wizSetExamples(false);event.stopPropagation()">
        <div class="flex items-start gap-12">
          <span style="font-size:26px">${!wizData.keepExamples?''+ic('check',16)+'':''+ic('checkboxOff',16)+''}</span>
          <div>
            <div style="font-weight:700;font-size:14px">Começar do zero</div>
            <div class="text-xs text-muted mt-4">Apaga tudo e começa com o sistema vazio, pronto para cadastrar
            somente os seus animais.</div>
          </div>
        </div>
      </div>`;

    c.innerHTML = wizHeader() + examplesBlock + `
      <div class="section-title mb-4 mt-8">${ic('lock',16)} Senha do Modo Escritório (opcional)</div>
      <div class="text-muted text-xs mb-8">Se você informar uma senha, o funcionário que usar o <strong>Modo Campo</strong> não conseguirá
      abrir o <strong>Modo Escritório</strong> (financeiro, relatórios, configurações) sem ela. Deixe em branco para não usar senha.</div>
      <div style="display:flex;gap:10px;margin-bottom:8px">
        <input type="password" id="wiz-office-pass" placeholder="Senha (opcional)" value="${escHtml(wizData.officePass||'')}"
               autocomplete="new-password" style="flex:1" oninput="wizData.officePass=this.value">
        <input type="password" id="wiz-office-pass2" placeholder="Repita a senha" value="${escHtml(wizData.officePass2||'')}"
               autocomplete="new-password" style="flex:1" oninput="wizData.officePass2=this.value">
      </div>

      <div class="alert-bar mb-16" style="background:var(--accent-dim);border:1px solid #4a9e6e44">
        <span class="alert-icon">${ic('book',18)}</span>
        <div class="text-xs" style="color:var(--accent)">
          <strong>Próximos passos depois daqui:</strong><br>
          1. Cadastre seus animais em <strong>Bovinos → Novo Bovino</strong><br>
          2. Registre as vacinas já aplicadas em <strong>Saúde</strong><br>
          3. Lance as receitas e despesas em <strong>Financeiro</strong><br>
          4. Configure o backup em <strong>Configurações</strong>
        </div>
      </div>

      <div class="flex gap-10 mt-20">
        <button class="btn btn-secondary" onclick="wizBack()">← Voltar</button>
        <button class="btn btn-primary" style="flex:1;padding:13px" onclick="wizFinish()">${ic('rocket',16)} ${wizData.rerun?'Salvar e voltar':'Começar a usar'}</button>
      </div>`;
  }
}

function wizCollect() {
  if (wizStep === 1) {
    wizData.profile.farmName    = $('w-farm')?.value.trim()||'';
    wizData.profile.city        = $('w-city')?.value.trim()||'';
    wizData.profile.state       = ($('w-state')?.value.trim()||'').toUpperCase();
    wizData.profile.totalArea   = parseFloat($('w-area')?.value)||0;
    wizData.profile.activityArea= parseFloat($('w-actarea')?.value)||0;
    wizData.profile.district    = $('w-district')?.value.trim()||'';
    wizData.profile.farmingMode = $('w-farming-mode')?.value||'misto';
  } else if (wizStep === 2) {
    wizData.profile.producerName = $('w-prod')?.value.trim()||'';
    wizData.profile.cpfCnpj      = $('w-cpfcnpj')?.value.trim()||'';
    wizData.profile.phone        = $('w-phone')?.value.trim()||'';
    wizData.profile.propertyCode = $('w-code')?.value.trim()||'';
    wizData.profile.zip          = $('w-zip')?.value.trim()||'';
    if ($('w-sal')) wizData.mercado = Object.fromEntries(['sal','remedio','vet','frete'].map(k=>[k,$('w-'+k).value.replace(/\s+/g,' ').trim()]));   // 6.9: onde compra hoje
  } else if (wizStep === 3) {
    const names=[...document.querySelectorAll('.wp-name')];
    const areas=[...document.querySelectorAll('.wp-area')];
    const caps =[...document.querySelectorAll('.wp-cap')];
    const ids=(wizData.pastures||[]).map(p=>p.id);
    wizData.pastures = names.map((n,i)=>({
      id:ids[i], name:n.value.trim(), area:parseFloat(areas[i]?.value)||0, capacity:parseInt(caps[i]?.value)||0,
    }));
  }
}

window.wizPickMode=function(v){
  wizData.profile.farmingMode=v;
  document.querySelectorAll('.wiz-mode-card').forEach(el=>{
    const active=el.dataset.mode===v;
    el.style.border=active?'2px solid var(--accent)':'2px solid var(--border)';
    el.style.background=active?'var(--accent-dim)':'var(--bg)';
  });
  const h=$('w-farming-mode'); if(h) h.value=v;
};

window.wizNext=function(){
  wizCollect();
  if (wizStep===1 && !wizData.profile.farmName) { toast('Informe o nome da fazenda.','error'); return; }
  if (wizStep===1 && (!campoOk('w-area') || !campoOk('w-actarea'))) return;
  if (wizStep===1 && wizData.profile.activityArea>wizData.profile.totalArea) { toast('A área com gado não pode ser maior que a área total.','error'); $('w-actarea')?.focus(); return; }
  if (wizStep===3) {
    const n=wizData.pastures.map(p=>semAcento(p.name)).filter(Boolean), i=n.findIndex((x,k)=>n.indexOf(x)!==k);
    if (i>=0) { toast('Há dois pastos com o mesmo nome. Mude um deles.','error'); return; }
    if (wizData.pastures.some(p=>p.area<0||p.capacity<0)) { toast('Área e capacidade não podem ser negativas.','error'); return; }
  }
  if (wizStep < WIZ_TOTAL) { wizStep++; renderWizStep(); }
};
window.wizBack=function(){ wizCollect(); if (wizStep>1){ wizStep--; renderWizStep(); } };
window.wizAddPasture=function(){ wizCollect(); wizData.pastures.push({name:'',area:'',capacity:''}); renderWizStep(); };
window.wizDelPasture=function(i){ wizCollect(); wizData.pastures.splice(i,1); renderWizStep(); };
window.wizSetExamples=function(v){ wizData.keepExamples=v; renderWizStep(); };

// ── Pular o assistente ────────────────────────────────────────────────────────
// Sai do assistente sem preencher nada. Como showSetupWizard() já gravou
// setupDone, a tela de boas-vindas NÃO volta na próxima abertura.
window.wizSkip=async function(){
  await markSetupSeen();
  const rerun = wizData.rerun;
  if(!rerun&&STATE.settings&&exemplosAqui()){ STATE.settings.exemplos=true; await saveState(); }
  wizData = { profile:{}, pastures:[], keepExamples:true };
  wizStep = 1;
  if(!rerun) toast('Tudo bem. Você pode rodar o assistente depois em Configurações.','info');
  startApp();
};

// ── Rodar o assistente de novo (Configurações) ────────────────────────────────
// Reabre o assistente já preenchido com os dados atuais. NÃO apaga nada:
// o passo 4 esconde a opção "Começar do zero" quando rerun = true.
window.rerunSetupWizard=function(){
  wizStep = 1;
  wizData = {
    rerun: true,
    keepExamples: true,
    profile: { ...(STATE.farmProfile||{}) },
    pastures: (STATE.pastures||[]).map(p=>({
      id:p.id, name:p.name||'', area:p.area||'', capacity:p.capacity||''
    })),
  };
  showSetupWizard();
};

window.wizFinish=async function(){
  wizCollect();

  // Perfil
  STATE.farmProfile = { ...(STATE.farmProfile||{}), ...wizData.profile };

  // Pastos informados no assistente
  const valid = wizData.pastures.filter(p=>p.name);
  if (valid.length) {
    const antes = STATE.pastures||[];
    const todos = [...STATE.animals, ...(STATE.otherAnimals||[])];
    const novos = valid.map(p=>{
      const velho = p.id ? antes.find(x=>x.id===p.id) : null;
      // 6.3.1: pasto que mudou de nome no assistente leva os animais junto
      if (velho && velho.name!==p.name) todos.forEach(a=>{ if(a.lot===velho.name) a.lot=p.name; });
      return { ...(velho||{}), id:velho?velho.id:uid(), name:p.name, area:p.area||0, capacity:p.capacity||0 };
    });
    // pasto tirado da lista mas ainda com gado: continua existindo
    const nomes = new Set(novos.map(p=>p.name));
    const comGado = antes.filter(p=>!novos.some(n=>n.id===p.id)&&!nomes.has(p.name)&&todos.some(a=>a.status==='Ativo'&&a.lot===p.name));
    STATE.pastures = [...novos, ...comGado];
    if (wizData.rerun && comGado.length) setTimeout(()=>toast(`${comGado.map(p=>p.name).join(', ')}: ainda tem gado, então o pasto continua. Mova os animais antes de excluir.`,'warn'),1200);
  }

  // Começar do zero — apaga animais e dados, mantém perfil e pastos definidos.
  // Só vale no PRIMEIRO acesso; ao reexecutar o assistente nada é apagado.
  if (!wizData.keepExamples && !wizData.rerun) {
    STATE.animals=[]; STATE.otherAnimals=[]; STATE.deaths=[]; STATE.reproEvents=[];
    STATE.vaccines=[]; STATE.applications=[]; STATE.financial=[]; STATE.weightRecords=[];
    STATE.assets=[]; STATE.maintenance=[]; STATE.rainfall=[]; STATE.milkRecords=[];
    STATE.notes=[]; STATE.workers=[]; STATE.workLogs=[]; STATE.priceHistory=[];
    STATE.payables=[]; STATE.budget=[]; STATE.gtas=[]; LISTAS_DA_LIDA.forEach(k=>{ STATE[k]=[]; }); STATE.farmMap=null;
    if (!valid.length) STATE.pastures=[{id:uid(),name:'Pasto Principal',area:0,capacity:0}];
  }

  // Senha do Modo Escritório (se informada e confirmada no assistente)
  const _p1=(wizData.officePass||'').trim(), _p2=(wizData.officePass2||'').trim();
  let _officeHash=(STATE.settings&&STATE.settings.officePasswordHash)||undefined;
  if(_p1 && _p1===_p2){ _officeHash=resumoSenhaEscritorio(_p1); }

  STATE.settings = { ...(STATE.settings||{}), setupDone:true };
  if (!wizData.rerun) { if (wizData.keepExamples) STATE.settings.exemplos=true; else delete STATE.settings.exemplos; }
  if(_officeHash) STATE.settings.officePasswordHash=_officeHash;
  else if(_p1 && _p1!==_p2) toast('As senhas não conferem — configure a senha depois em Configurações.','warn');
  const wasRerun = wizData.rerun;
  Lida.contouLojas(wizData.mercado);
  await saveState();
  wizData = { profile:{}, pastures:[], keepExamples:true };
  wizStep = 1;
  toast(wasRerun ? 'Dados da fazenda atualizados.' : 'Fazenda configurada! Bom trabalho.','success');
  startApp();
};

function buildAppShell() {
  const isField = APP_MODE === 'field';
  const rootEl = document.getElementById('root');
  rootEl.className = isField ? 'mode-field' : 'mode-office';
  rootEl.innerHTML=`
    <div id="sidebar">
      <div class="sidebar-logo">
        <div class="logo-icon" style="line-height:0">${logoMark(38, isField ? "#5cbf86" : (PLAN_META[LICENSE_INFO.plan]?.color || "#5cbf86"))}</div>
        <div class="logo-title">GadoControl</div>
        <div class="logo-sub" id="sidebar-farm">${escHtml((STATE.farmProfile&&STATE.farmProfile.farmName)||LICENSE_INFO.farmName||'Gestão de Pecuária')}</div>
        <div style="margin-top:6px" id="${isField?'sidebar-modo':'sidebar-plano'}">${isField
          ? '<div style="display:inline-flex;align-items:center;gap:5px;background:#4a9e6e22;border:1px solid #4a9e6e55;color:#5cbf86;padding:2px 9px;border-radius:20px;font-size:10px;font-weight:700;letter-spacing:.06em">'+ic('wheat',16)+' MODO CAMPO</div>'
          : planBadgeHTML()}</div>
        <div id="sidebar-assinar">${isField?'':botaoAssinar()}</div>
      </div>
      <nav class="sidebar-nav" id="sidebar-nav"></nav>
      <div class="sidebar-footer">
        ${isField ? '' : `<button class="btn-ghost w-full" title="${CELULAR?'Mandar a cópia':'Exportar Dados'}" onclick="exportData()">${ic(CELULAR?'share':'upload',15)} <span>${CELULAR?'Mandar a cópia':'Exportar Dados'}</span></button>
        <button class="btn-ghost w-full" title="${CELULAR?'Abrir uma cópia':'Importar Dados'}" onclick="importData()">${ic('download',15)} <span>${CELULAR?'Abrir uma cópia':'Importar Dados'}</span></button>`}
        ${CELULAR ? `<button class="btn-ghost w-full" onclick="switchMode()">${ic(isField?'toolbox':'wheat',15)} <span>${isField?'Escritório':'Modo Campo'}</span></button><button class="btn-ghost w-full" onclick="toggleTheme()">${ic('moon',15)} <span>Claro ou escuro</span></button>`
        : `<button class="btn-ghost w-full" style="color:var(--muted);font-size:12px;margin-top:4px" title="Sair do GadoControl" onclick="confirmQuit()">${ic('x',16)} <span>Sair</span></button>`}
      </div>
    </div>
    <div id="main">
      <div id="topbar">
        <div style="display:flex;align-items:center;gap:10px">
          <button class="btn-icon" id="home-btn" title="Início" onclick="navigate(APP_MODE==='field'?'field':'dashboard')" style="width:34px;height:34px">${ic('home',18)}</button>
          <div id="page-title" class="page-title"></div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <div class="topbar-actions" id="topbar-actions"></div>
          <button class="btn-icon" id="btn-ajuda" title="Ajuda (tecla F1)" aria-expanded="false" onclick="Ajuda.alterna()">${ic('help',18)}<span>Ajuda</span></button>
          <button class="btn-icon" id="mode-switch-btn" title="Trocar entre Modo Campo e Escritório" onclick="switchMode()" style="width:34px;height:34px">${ic(APP_MODE==='field'?'toolbox':'wheat',18)}</button>
          <button class="btn-icon" id="font-btn" title="Tamanho da fonte" onclick="showFontMenu(event)" style="width:34px;height:34px;font-weight:700;font-size:15px">A</button>
          <button class="btn-icon" id="theme-toggle-btn" title="Alternar tema claro/escuro" onclick="toggleTheme()" style="width:34px;height:34px">${ic((STATE.settings?.theme==='light')?'moon':'sun',18)}</button>
          <button class="btn-icon" id="quit-btn" title="Sair do GadoControl" onclick="confirmQuit()" style="width:34px;height:34px;color:var(--muted)">${ic('x',18)}</button>
        </div>
      </div>
      <div id="content"></div>
    </div>
    <div id="toast-container"></div>`;
  applyTheme(STATE.settings?.theme||'dark');
  applyFontScale(STATE.settings?.fontScale||'normal');
  buildSidebar();
  new MutationObserver(ajustarTopo).observe($('topbar-actions'),{childList:true,subtree:true});
  Mov.casa();
  if (window.Cel) Cel.moldura();   // 7.0: menu de baixo no celular
  navigate(isField ? 'field' : 'dashboard');
}

async function startApp() {
  document.getElementById('root').innerHTML=`
    <div id="splash">
      <div class="splash-icon" style="line-height:0">${logoMark(84,"#5cbf86")}</div>
      <div class="splash-title">GadoControl</div>
      <div class="splash-sub">Carregando dados da fazenda...</div>
      <div class="spinner"></div>
    </div>
    <div id="toast-container"></div>`;

  await loadState();
  applyTheme(STATE.settings?.theme||'dark');
  applyFontScale(STATE.settings?.fontScale||'normal');
  Mov.ligar(STATE.settings?.movimento!==false);

  // Primeiro acesso → assistente
  if (needsSetup()) { showSetupWizard(); return; }

  setTimeout(()=>{
    // Modo salvo? entra direto. Senão pergunta. Com senha no Escritório também pergunta: senão, quem ligasse o
    // computador no dia seguinte entraria nele sem digitar nada.
    const saved = STATE.settings?.defaultMode;
    if (saved === 'field' || (saved === 'office' && !hasOfficePassword())) { APP_MODE = saved; buildAppShell(); }
    else showModeSelector();
    autoFetchArroba();
    conferirLicencaSozinho();
    setTimeout(() => { if (!isReadOnly()) reduzirFotosGrandes().catch(() => {}); }, 3000);   // 6.3: migração única das fotos
  },700);
}

// ── Tela de erro: a ponte com o disco não subiu ───────────────────────────────
// Só aparece se o programa abrir sem o preload.js funcionando. Nesse estado
// nada pode ser salvo nem lido, então é melhor parar do que fingir que está tudo
// certo. Os dados do cliente continuam intactos em %APPDATA%\gadocontrol\.
function showBridgeErrorScreen() {
  document.getElementById('root').innerHTML=`
    <div style="position:fixed;inset:0;background:linear-gradient(135deg,#0e1512,#3d1f1f);display:flex;align-items:center;justify-content:center;padding:20px;overflow-y:auto">
      <div style="max-width:560px;width:100%">
        <div class="card" style="padding:30px;border-color:#e0525266">
          <div style="text-align:center;margin-bottom:14px">${ic('warning',46,'#e05252')}</div>
          <div style="font-family:var(--font-head);font-size:23px;font-weight:700;text-align:center;color:#e05252">
            O programa não conseguiu acessar seus dados
          </div>
          <div class="text-sm text-muted" style="text-align:center;margin:12px 0 20px;line-height:1.7">
            O GadoControl abriu, mas não conseguiu ligar com o disco. Neste estado
            <strong>nada seria salvo</strong>, por isso ele parou aqui em vez de continuar.
          </div>
          <div class="alert-bar mb-16" style="background:var(--accent-dim);border:1px solid #4a9e6e44">
            <span class="alert-icon">${ic('check',16)}</span>
            <div class="text-xs" style="color:var(--accent);line-height:1.7">
              <strong>Seus dados NÃO foram perdidos.</strong> Eles continuam guardados na pasta
              <code>%APPDATA%\\gadocontrol\\</code> — animais, vacinas, financeiro e backups,
              todos intactos. Este é um problema de instalação, não dos dados.
            </div>
          </div>
          <div class="text-sm" style="line-height:1.9">
            <strong>O que fazer:</strong><br>
            1. Feche o programa e abra de novo.<br>
            2. Se continuar, confira se o arquivo <code>resources\\app.asar</code> não está com 0 KB.<br>
            3. Se persistir, entre em contato com o suporte e informe o texto abaixo.
          </div>
          <div class="mt-16" style="background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:12px">
            <div class="text-xs text-muted" style="font-family:monospace">
              erro: ponte gadoAPI ausente (preload)<br>
              versão: 7.0.0<br>
              agente: <span id="bridge-ua"></span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div id="toast-container"></div>`;
  applyTheme('dark');
  const ua=$('bridge-ua');
  if(ua) ua.textContent=(navigator.userAgent||'').slice(0,110);
}

async function init() {
  if (window.Cel && await Cel.antesDeAbrir()) return;   // 7.0: navegador que não guarda dados, ou iPhone ainda sem instalar
  // Verifica licença antes de abrir o app
  if(window.gadoAPI){
    let lic=null;
    try { lic=await window.gadoAPI.checkLicense(); } catch(e) { console.error('Licença:',e); }
    if(!lic) lic={ activated:false, temDados:true };       // a conferência falhou: mostra a entrada, nunca uma tela em branco
    _temDados=lic.temDados===true; _entradaInicial=lic;
    if(!lic.activated){
      if(lic.machineMismatch){ showMachineMismatchScreen(lic); return; }
      // versionChanged = versão nova instalada. A licença continua válida,
      // só pedimos que o cliente confirme a chave uma vez nesta versão.
      showActivationScreen(lic); return;
    }
    guardarLicenca(lic);
  } else if (CELULAR || (typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent || ''))) {
    // Estamos DENTRO do programa instalado, mas a ponte com o disco não subiu.
    // Isso é grave: nada seria salvo nem carregado. Antes o programa seguia
    // calado no "Modo Demonstração" e a pessoa trabalhava horas achando que
    // estava salvando. Agora para e avisa.
    showBridgeErrorScreen(); return;
  } else {
    // Aberto num navegador comum (uso de teste/demonstração).
    guardarLicenca({farmName:'Modo Demonstração',plan:'P',planName:'PRO',limit:999999});
  }
  startApp();
}

document.addEventListener('DOMContentLoaded',init);


// ── Filtro de relatório de rebanho (movido) ──
window.showHerdReportFilter=function(){
  const cats=['Todas','Bezerro','Bezerra','Garrote','Novilha','Novilha Erá','Boi Magro / Garrote Velho','Vaca Adulta (Matriz)','Touro','Boi Gordo'];
  const body=`
    <div class="form-group mb-12">
      <div class="label">Sexo</div>
      <div class="filter-pills">
        <button class="pill active" id="rpt-sex-Todos" onclick="setRptFilter('sex','Todos')">Todos</button>
        <button class="pill" id="rpt-sex-F" onclick="setRptFilter('sex','F')">${ic('female',13)} Fêmeas</button>
        <button class="pill" id="rpt-sex-M" onclick="setRptFilter('sex','M')">${ic('male',13)} Machos</button>
      </div>
    </div>
    <div class="form-group mb-12">
      <div class="label">Categoria</div>
      <select id="rpt-cat">
        ${cats.map(c=>`<option>${c}</option>`).join('')}
      </select>
    </div>
    <div class="form-group mb-12">
      <div class="label">Situação de venda</div>
      <select id="rpt-sale">
        <option value="Todos">Todos</option>
        <option value="vender">Pronto para venda</option>
        <option value="engorda">Colocar na engorda</option>
        <option value="descarte">Avaliar descarte</option>
        <option value="nao">Sem indicação</option>
      </select>
    </div>
    <div class="form-group mb-12">
      <div class="label">Faixa de peso</div>
      <div class="flex gap-6" style="flex-wrap:wrap;margin-bottom:8px">
        ${[['Todos','',''],['Até 200','','200'],['200–350','200','350'],['350–450','350','450'],['450–550','450','550'],['Acima 550','550','']]
          .map(([l,mn,mx])=>`<button type="button" class="pill" onclick="setRptWeight(${jsAttr(mn)},${jsAttr(mx)})">${l}</button>`).join('')}
      </div>
      <div class="grid-2 gap-12">
        <input type="number" id="rpt-wmin" placeholder="Peso mín (kg)">
        <input type="number" id="rpt-wmax" placeholder="Peso máx (kg)">
      </div>
    </div>
    <div class="form-group mb-12">
      <div class="label">Status</div>
      <select id="rpt-status">
        <option value="Ativo">Ativos</option>
        <option value="Todos">Todos</option>
        <option value="Vendido">Vendidos</option>
        <option value="Morto">Mortos</option>
        <option value="Sumido">Sumidos</option>
      </select>
    </div>`;
  window._rptSex='Todos';
  const {close}=openModal(`${ic('print',18)} Filtros do Relatório de Rebanho`,body,close=>{
    const opts={
      sex:window._rptSex,
      category:$('rpt-cat')?.value,
      saleFlag:$('rpt-sale')?.value,
      minWeight:$('rpt-wmin')?.value,
      maxWeight:$('rpt-wmax')?.value,
      status:$('rpt-status')?.value,
    };
    close();
    generateReport('herd',opts);
  },{rotulo:'Gerar relatório'});
};

window.setRptFilter=function(k,v){
  if(k==='sex'){
    window._rptSex=v;
    ['Todos','F','M'].forEach(x=>{
      const btn=$(`rpt-sex-${x}`);
      if(btn) btn.className='pill'+(x===v?' active':'');
    });
  }
};

// Preencher os campos de peso do relatório a partir dos botões de faixa
window.setRptWeight=function(mn,mx){
  const wmin=$('rpt-wmin'), wmax=$('rpt-wmax');
  if(wmin) wmin.value=mn;
  if(wmax) wmax.value=mx;
};

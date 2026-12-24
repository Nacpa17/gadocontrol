// ══════════════════════════════════════════════════════════════════════════════
// PONTE DO CELULAR (7.0)
// ══════════════════════════════════════════════════════════════════════════════
// No computador, a tela pede tudo ao Windows por window.gadoAPI (preload.js e main.js). No celular não há Windows:
// esta ponte responde aos mesmos pedidos usando o navegador. A tela é a mesma nos dois.
//
//   Dados e licença   -> IndexedDB, o banco que o navegador guarda dentro do aparelho
//   Exportar, planilha, cartaz -> o botão de compartilhar do celular (WhatsApp, Drive, e-mail)
//   Teste, chave, Ajuda, Mercado -> a mesma planilha do dono, pelo mesmo endereço
//
// Nada do rebanho sai do celular, igual ao programa do computador. O que não existe aqui (balança, leitor de
// brinco, pasta do pendrive, preço da arroba pela internet) fica sem resposta, e a tela esconde o botão.
'use strict';
(function () {
  window.GADO_CELULAR = true;
  const { crypto, Buffer } = window.GC_NODE, VERSAO = window.GC_VERSAO;
  // A regra "versão nova pede a chave uma vez" vale para a troca de número grande (7 para 8). As pequenas o celular
  // baixa sozinho, sem a pessoa saber: pedir a chave a cada uma seria um susto.
  const VERSAO_DA_CHAVE = VERSAO.split('.')[0] + ' celular';

  // ── O banco ─────────────────────────────────────────────────────────────────
  let banco = null;
  const abrirBanco = () => new Promise((ok, mau) => {
    let r; try { r = indexedDB.open('gadocontrol', 1); } catch (e) { mau(e); return; }
    r.onupgradeneeded = () => { for (const n of ['arquivos', 'copias']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
    r.onsuccess = () => { banco = r.result; banco.onversionchange = () => { banco.close(); banco = null; }; banco.onclose = () => { banco = null; }; ok(banco); };
    r.onerror = () => mau(r.error || new Error('banco fechado')); r.onblocked = () => mau(new Error('banco ocupado'));
  });
  // Cada gravação é uma transação: ou entra inteira, ou não entra. O iPhone às vezes derruba a ligação com o banco
  // quando o aplicativo fica em segundo plano; aí abre de novo e repete uma vez.
  async function transacao(loja, modo, fn, repete = true) {
    try {
      if (!banco) await abrirBanco();
      return await new Promise((ok, mau) => {
        const t = banco.transaction(loja, modo, modo === 'readwrite' ? { durability: 'strict' } : undefined); let saida;
        t.oncomplete = () => ok(saida && 'result' in saida ? saida.result : undefined); t.onerror = () => mau(t.error || new Error('não gravou')); t.onabort = () => mau(t.error || new Error('não gravou')); saida = fn(t.objectStore(loja));
      });
    } catch (e) {
      if (!repete || (e && e.name === 'QuotaExceededError')) throw e;
      try { if (banco) banco.close(); } catch (x) {} banco = null; return transacao(loja, modo, fn, false);
    }
  }
  const pegar = (loja, k) => transacao(loja, 'readonly', s => s.get(k)), por = (loja, k, v) => transacao(loja, 'readwrite', s => s.put(v, k)), tirar = (loja, k) => transacao(loja, 'readwrite', s => s.delete(k));

  // ── "fs" para licenca.js, ajuda.js e tempo.js ───────────────────────────────
  // Eles leem e gravam na hora (sem promessa). Os arquivos pequenos ficam na memória e o banco recebe uma cópia.
  const arqs = new Map(), PEQUENOS = ['licenca', 'reserva', 'ajuda', 'tempo', 'registro', 'copias', 'aparelho'];
  let fila = Promise.resolve(), falhou = null;
  const mandaAoBanco = nome => { fila = fila.then(() => (arqs.has(nome) ? por('arquivos', nome, arqs.get(nome).t) : tirar('arquivos', nome))).then(() => { falhou = null; }, e => { falhou = e; console.error('Banco do celular:', nome, e && e.message); }); };
  const naoTem = n => { const e = new Error('ENOENT: ' + n); e.code = 'ENOENT'; return e; };
  const fs = {
    existsSync: n => arqs.has(n), readFileSync: n => { if (!arqs.has(n)) throw naoTem(n); return arqs.get(n).t; },
    statSync: n => { if (!arqs.has(n)) throw naoTem(n); const a = arqs.get(n); return { size: a.t.length, mtimeMs: a.em, mtime: new Date(a.em) }; },
    openSync: n => ({ n }), closeSync() {}, fsyncSync() {},
    writeFileSync: (n, t) => { const nome = n && n.n ? n.n : n; arqs.set(nome, { t: String(t), em: Date.now() }); if (!/\.tmp$/.test(nome)) mandaAoBanco(nome); },
    renameSync: (a, b) => { if (!arqs.has(a)) throw naoTem(a); arqs.set(b, arqs.get(a)); arqs.delete(a); mandaAoBanco(b); }, rmSync: n => { if (arqs.delete(n)) mandaAoBanco(n); },
  };
  const lerJson = (n, padrao) => { try { const d = JSON.parse(fs.readFileSync(n)); return d && typeof d === 'object' ? d : padrao; } catch (e) { return padrao; } };
  const gravarJson = (n, d) => fs.writeFileSync(n, JSON.stringify(d));

  // ── Quem é este celular ─────────────────────────────────────────────────────
  // O navegador não conta o número de série. Na primeira vez é sorteado um código, guardado em três lugares.
  const LETRAS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', valido = v => (/^[0-9A-F]{16}$/.test(String(v || '')) ? String(v) : '');
  const doCookie = () => { try { return valido((/(?:^|;\s*)gc_aparelho=([0-9A-F]{16})/.exec(document.cookie) || [])[1]); } catch (e) { return ''; } }, doLocal = () => { try { return valido(localStorage.getItem('gc_aparelho')); } catch (e) { return ''; } };
  let aparelho = '';
  function conhecer() {
    aparelho = valido(lerJson('aparelho', {}).id) || doLocal() || doCookie() || crypto.randomBytes(8).toString('hex').toUpperCase();
    if (lerJson('aparelho', {}).id !== aparelho) gravarJson('aparelho', { id: aparelho }); try { localStorage.setItem('gc_aparelho', aparelho); } catch (e) {} try { document.cookie = `gc_aparelho=${aparelho};max-age=34560000;path=${location.pathname.replace(/[^/]*$/, '')};SameSite=Strict;Secure`; } catch (e) {}
  }
  function codigo() { let s = ''; for (let i = 0; i < 8; i++) { s += LETRAS[parseInt(aparelho.substr(i * 2, 2), 16) % LETRAS.length]; if (i === 3) s += '-'; } return s; }

  // ── Internet: só a planilha do dono e o INMET ───────────────────────────────
  async function ler(url, opcoes, max, ms) {
    const c = new AbortController(), prazo = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: c.signal, referrerPolicy: 'no-referrer', ...opcoes }); if (!r.ok) throw new Error('respondeu ' + r.status); const t = await r.text(); if (t.length > max) throw new Error('resposta grande demais'); return t; }
    catch (e) { throw e && (e.name === 'AbortError' || e instanceof TypeError) ? new Error('net: ' + e.message) : e; } finally { clearTimeout(prazo); }
  }
  const M = window.GC_MODULOS, carrega = nome => { const m = { exports: {} }; M[nome](n => { if (n === 'crypto') return crypto; throw new Error('módulo ' + n); }, m, m.exports, Buffer); return m.exports; };
  const CFG = carrega('licenca_config'), PLANOS = { E: { name: 'Essencial' }, C: { name: 'Completo' }, P: { name: 'PRO' }, T: { name: 'Teste Grátis' } };
  let licenca, ajuda, tempo, temFazenda = false;
  function ligarModulos() {
    const registro = lerJson('registro', {});
    licenca = carrega('licenca')({
      fs, arquivo: 'licenca', reserva: 'reserva', versao: VERSAO_DA_CHAVE, versaoNoServidor: VERSAO + ' cel', aparelho: 'celular', planos: PLANOS, publica: CFG.publica, ids: () => [aparelho, codigo()], codigo, pc: () => ({ m: aparelho, u: '', b: '', h: false, cod: codigo(), cel: true }),
      buscar: async corpo => JSON.parse(await ler(CFG.url, { method: 'POST', body: JSON.stringify(corpo), headers: { 'Content-Type': 'text/plain;charset=utf-8' } }, 60000, 40000)),
      temDados: () => temFazenda, lerRegistro: n => registro[n], gravarRegistro: (n, v) => { if (registro[n] !== v) { registro[n] = v; gravarJson('registro', registro); } },
    });
    ajuda = carrega('ajuda')({ fs, arquivo: 'ajuda', pedir: licenca.pedir, quem: licenca.quem }); tempo = carrega('tempo')({ fs, arquivo: 'tempo', buscar: (url, max) => ler(url, { headers: { Accept: 'application/json' } }, max, 25000) });
  }

  // ── Os dados da fazenda ─────────────────────────────────────────────────────
  // Guarda o texto de agora e o de antes na mesma transação: se um estragar, o outro abre.
  let guardado = null, gravando = Promise.resolve();
  const abrirTexto = t => { try { const d = JSON.parse(t); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch (e) { return null; } }, temRebanho = d => !!d && Array.isArray(d.animals);
  async function carregar() {
    const t = await pegar('arquivos', 'dados'); if (t === undefined) return null; const d = abrirTexto(t); if (d) { guardado = t; return d; }
    const a = abrirTexto(await pegar('arquivos', 'dados-anterior')); if (temRebanho(a)) return { ...a, __recuperado: { de: 'anterior', quando: null, guardadoComo: null } };
    for (const c of listaDeCopias()) { const p = await abrirCopia(c.nome).catch(() => null); if (p && temRebanho(p.data)) return { ...p.data, __recuperado: { de: 'backup', quando: c.quando, guardadoComo: null } }; }
    return { __dadosIlegiveis: { guardadoComo: null } };
  }
  function gravar(dados) {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return Promise.resolve({ ok: false, error: 'dados inválidos' }); const novo = JSON.stringify(dados);   // o retrato é tirado agora, antes de esperar a vez
    const vez = gravando.then(async () => {
      if (outraJanela) return { ok: false, error: 'o programa está aberto em outra janela' }; const antes = guardado;
      try { await transacao('arquivos', 'readwrite', s => { if (antes) s.put(antes, 'dados-anterior'); s.put(novo, 'dados'); }); guardado = novo; temFazenda = true; await copiaDoDia(novo); return { ok: true }; }
      catch (e) { return { ok: false, error: e && e.name === 'QuotaExceededError' ? 'o celular está sem espaço' : (e && e.message) || 'não gravou' }; }
    }); gravando = vez.catch(() => {}); return vez;
  }

  // ── Cópias de segurança ─────────────────────────────────────────────────────
  // Uma por dia, dentro do celular: salvam de um erro, não de perder o aparelho. Para isso existe "Mandar a cópia".
  const zip = async t => { if (typeof CompressionStream === 'undefined') return t; return new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); };
  const unzip = async v => (typeof v === 'string' ? v : new Response(new Blob([v]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  const cfgCopias = () => ({ enabled: true, intervalDays: 1, lastBackup: null, extraPath: '', mandou: null, lista: [], ...lerJson('copias', {}) }), listaDeCopias = () => cfgCopias().lista;
  const pacote = dados => `{"version":1,"exportedAt":${JSON.stringify(new Date().toISOString())},"data":${typeof dados === 'string' ? dados : JSON.stringify(dados)}}`;
  async function novaCopia(texto) {
    const c = cfgCopias(), quando = new Date().toISOString(), nome = `backup_${quando.slice(0, 19).replace(/[:T]/g, '-')}.gado`; await por('copias', nome, await zip(texto));
    const l = [{ nome, quando, tam: texto.length }, ...c.lista.filter(x => x.nome !== nome)], fica = new Set(l.slice(0, 7).map(x => x.nome)), meses = new Set(); l.slice(7).forEach(x => { const m = x.quando.slice(0, 7); if (!meses.has(m) && meses.size < 6) { meses.add(m); fica.add(x.nome); } });
    for (const x of l) if (!fica.has(x.nome)) await tirar('copias', x.nome).catch(() => {}); gravarJson('copias', { ...c, lastBackup: quando, lista: l.filter(x => fica.has(x.nome)) }); return nome;
  }
  async function copiaDoDia(texto) { const c = cfgCopias(); if (!c.enabled || (c.lastBackup && Date.now() - new Date(c.lastBackup) < c.intervalDays * 864e5 && Date.now() >= new Date(c.lastBackup))) return; try { await novaCopia(pacote(texto)); } catch (e) { console.error('Cópia do dia:', e && e.message); } }
  const abrirCopia = async nome => { if (!listaDeCopias().some(x => x.nome === nome)) throw new Error('Cópia não encontrada'); const v = await pegar('copias', nome); if (v === undefined) throw new Error('Cópia não encontrada'); return JSON.parse(await unzip(v)); };

  // ── Arquivos: mandar e receber ──────────────────────────────────────────────
  const baixar = arq => { const u = URL.createObjectURL(arq), a = document.createElement('a'); a.href = u; a.download = arq.name; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  // Abre "Compartilhar" do celular. Devolve 'mandou', 'desistiu' ou 'baixou' (quando o navegador não sabe compartilhar).
  async function mandar(arq, texto) {
    const o = { files: [arq], ...(texto ? { text: texto } : {}) }; let pode = false; try { pode = !!(navigator.share && navigator.canShare && navigator.canShare(o)); } catch (e) {}
    if (pode) { try { await navigator.share(o); return 'mandou'; } catch (e) { if (e && e.name === 'AbortError') return 'desistiu'; console.error('Compartilhar:', e && e.message); } }
    baixar(arq); return 'baixou';
  }
  function escolher(aceita, camera) {
    return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; if (aceita) i.accept = aceita; if (camera) i.setAttribute('capture', 'environment'); i.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0'; document.body.appendChild(i); let fim = false; const sai = f => { if (fim) return; fim = true; i.remove(); ok(f || null); }; i.onchange = () => sai(i.files[0]); i.oncancel = () => sai(null); i.click(); });
  }
  const limpaNome = (s, padrao) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || padrao, diaLocal = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
  const foto = (b64, nome) => { const [c, d] = String(b64).split(','), t = atob(d), v = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) v[i] = t.charCodeAt(i); return new File([v], nome, { type: (/data:([^;]+)/.exec(c) || [])[1] || 'image/jpeg' }); };

  // ── Senha do Escritório: o mesmo formato do computador ──────────────────────
  const SC = { N: 16384, r: 8, p: 1 }, iguais = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return !d; };
  const resumoSenha = s => { const sal = crypto.randomBytes(16); return ['scrypt', SC.N, SC.r, SC.p, sal.toString('base64'), crypto.scryptSync(String(s), sal, 32, SC).toString('base64')].join('$'); }, hashText = t => crypto.createHash('sha256').update(String(t)).digest('hex');
  function conferirSenha(s, g) {
    g = String(g || ''); const p = g.split('$'); if (p[0] === 'scrypt' && p.length === 6) { if (+p[1] !== SC.N || +p[2] !== SC.r || +p[3] !== SC.p) return { ok: false }; const e = Buffer.from(p[5], 'base64'); if (e.length < 16 || e.length > 64) return { ok: false }; return { ok: iguais(crypto.scryptSync(String(s), Buffer.from(p[4], 'base64'), e.length, SC).toString('base64'), e.toString('base64')) }; }
    const ok = iguais(hashText(s), g); return { ok, atualizar: ok ? resumoSenha(s) : null };
  }

  // ── Uma janela de cada vez ──────────────────────────────────────────────────
  // Duas abas gravariam uma por cima da outra. A última que abre fica com o programa; a outra para e avisa.
  let outraJanela = false;
  function serAUnica() {
    if (!navigator.locks) return; navigator.locks.request('gadocontrol', { steal: true }, () => new Promise(() => {})).catch(() => {
      outraJanela = true; const d = document.createElement('div'); d.className = 'cel-outra'; d.innerHTML = '<div><b>O GadoControl abriu em outra janela.</b><p>Use uma de cada vez, para uma não apagar o que a outra gravou.</p><button type="button" class="btn btn-primary">Usar aqui</button></div>'; d.querySelector('button').onclick = () => location.reload(); document.body.appendChild(d);
    });
  }

  const campo = (v, max) => String(v == null ? '' : v).slice(0, max);
  const pronto = (async () => {
    await abrirBanco(); await transacao('arquivos', 'readwrite', s => { s.put('1', 'teste'); s.delete('teste'); });   // aba anônima de alguns navegadores abre o banco e não grava
    for (const n of PEQUENOS) { const t = await pegar('arquivos', n); if (typeof t === 'string') arqs.set(n, { t, em: Date.now() }); }
    temFazenda = (await transacao('arquivos', 'readonly', s => s.count('dados'))) > 0; conhecer(); ligarModulos(); serAUnica();
  })();
  pronto.catch(e => { console.error('Banco do celular:', e); window.GC_SEM_BANCO = (e && e.message) || 'sem banco'; });
  const com = fn => async (...a) => { await pronto; return fn(...a); }, pedirGuarda = () => { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {} };   // pede ao navegador para não apagar os dados quando faltar espaço

  window.gadoAPI = {
    loadData: com(carregar), saveData: com(gravar),
    checkLicense: com(() => { try { return { ...licenca.verificar(), temDados: temFazenda }; } catch (e) { console.error('Licença:', e); return { activated: false, machineCode: codigo(), temDados: temFazenda }; } }),
    startTrial: com(async f => { const r = await licenca.comecarTeste({ fazenda: campo(f && f.fazenda, 80), cidade: campo(f && f.cidade, 80), uf: campo(f && f.uf, 2), contato: campo(f && f.contato, 100), animais: campo(f && f.animais, 8), controle: campo(f && f.controle, 40) }); if (r.ok) pedirGuarda(); return r; }),
    activateLicense: com(async a => { const r = await licenca.ativar(campo(a && a.key, 60)); if (r.ok) pedirGuarda(); return r; }), refreshLicense: com(() => licenca.renovar()), pasteLicense: com(t => licenca.colar(campo(t, 4000))), sameKey: com(t => ({ ok: licenca.mesmaChave(campo(t, 60)) })),
    plans: com(() => licenca.listarPlanos()), subscribe: com(a => licenca.assinar(campo(a && a.plano, 1), campo(a && a.ciclo, 1))), orderStatus: com(() => licenca.situacaoDoPedido()), cancelSubscription: com(() => licenca.cancelarAssinatura()),
    openPayment: async () => { const url = licenca && licenca.paginaDoPedido(); if (!url) return { ok: false }; const w = window.open(url, '_blank'); if (w) { try { w.opener = null; } catch (e) {} } return { ok: true, abriu: !!w, url }; },
    helpAsk: com(a => ajuda.perguntar(a)), helpSend: com(a => ajuda.mandar(a)), helpRate: com(a => ajuda.avaliar(a)), helpCheck: com(() => ajuda.buscar()), helpMessages: com(() => ajuda.recados()), helpSeen: com(() => ajuda.vi()), marketSend: com(a => ajuda.interesse(a)),
    weather: com(a => tempo.previsao(a && a.codigo, !!(a && a.forcar))), getMachineCode: com(() => ({ code: codigo() })),
    // cópias dentro do celular
    backupConfig: com(n => { const c = cfgCopias(); if (n && typeof n === 'object') { if (typeof n.enabled === 'boolean') c.enabled = n.enabled; const d = parseInt(n.intervalDays, 10); if (d >= 1 && d <= 90) c.intervalDays = d; gravarJson('copias', c); } const { lista, ...cfg } = c; return { cfg, list: lista.map(x => ({ name: x.nome, date: x.quando, size: x.tam, path: x.nome })), dir: '' }; }),
    backupNow: com(async d => { try { return { ok: true, file: await novaCopia(pacote(d)) }; } catch (e) { return { ok: false, error: e && e.name === 'QuotaExceededError' ? 'o celular está sem espaço' : e.message }; } }),
    backupRestore: com(async n => { try { return { ok: true, payload: await abrirCopia(String(n || '')) }; } catch (e) { return { ok: false, error: e.message }; } }),
    // mandar e receber arquivos
    exportData: com(async d => { const nome = `GadoControl_${limpaNome(d && d.farmProfile && d.farmProfile.farmName, 'fazenda')}_${diaLocal()}.txt`, r = await mandar(new File([pacote(d)], nome, { type: 'text/plain' })); if (r === 'desistiu') return { ok: false, cancelled: true }; gravarJson('copias', { ...cfgCopias(), mandou: new Date().toISOString() }); return { ok: true, filePath: nome, como: r }; }),
    importData: com(async () => { const f = await escolher(''); if (!f) return { ok: false, cancelled: true }; if (f.size > 200 * 1048576) return { ok: false, error: 'Arquivo grande demais' }; try { return { ok: true, payload: JSON.parse(await f.text()) }; } catch (e) { return { ok: false, error: 'Este arquivo não é uma cópia do GadoControl. Nada foi alterado.' }; } }),
    saveCsv: async (nome, texto) => { const n = limpaNome(String(nome || '').replace(/\.csv$/i, ''), 'planilha') + '.csv', r = await mandar(new File([String(texto || '')], n, { type: 'text/csv' })); return r === 'desistiu' ? { ok: false, cancelled: true } : { ok: true, nome: n }; },
    saveImage: async a => { const n = limpaNome(a && a.nome, 'Cartaz') + '.jpg'; try { baixar(foto(a.base64, n)); return { ok: true, nome: n }; } catch (e) { return { ok: false, error: e.message }; } },
    shareImage: async a => { try { const r = await mandar(foto(a.base64, limpaNome(a.nome, 'Cartaz') + '.jpg'), a.texto || ''); return { ok: r !== 'desistiu', como: r }; } catch (e) { return { ok: false, error: e.message }; } },
    shareHtml: async (nome, html) => { const r = await mandar(new File([html], limpaNome(nome, 'Relatorio') + '.html', { type: 'text/html' })); return { ok: r !== 'desistiu', como: r }; },
    pickPhoto: async camera => { const f = await escolher('image/*', camera); return f || null; }, pickFile: escolher,
    copyText: async t => { t = String(t || ''); if (!t.trim()) return { ok: false }; try { await navigator.clipboard.writeText(t); return { ok: true }; } catch (e) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:-99px;top:0'; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove(); return { ok }; } },
    factoryReset: com(async () => { const ultimo = await pegar('arquivos', 'dados'); if (ultimo) await novaCopia(pacote(ultimo)).catch(() => {}); for (const n of ['dados', 'dados-anterior']) await tirar('arquivos', n); guardado = null; temFazenda = false; licenca.zerar(); fs.rmSync('ajuda'); fs.rmSync('tempo'); await fila; return { ok: true }; }),
    // letra maior: o celular passa a desenhar numa tela "mais estreita" e aumenta tudo por igual
    setZoom: f => { const m = document.querySelector('meta[name=viewport]'), z = Math.min(1.6, Math.max(.8, Number(f) || 1)); if (m) m.content = (z === 1 ? 'width=device-width, initial-scale=1' : `width=${Math.round(Math.min(screen.width, screen.height) / z)}`) + ', viewport-fit=cover, interactive-widget=resizes-content'; }, getZoom: () => 1,
    hashText: t => { try { return hashText(t); } catch (e) { return null; } }, resumoSenha: t => { try { return resumoSenha(t); } catch (e) { return null; } }, conferirSenha: (t, g) => { try { return conferirSenha(t, g); } catch (e) { return { ok: false }; } },
    pronto, ultimaCopiaFora: com(() => cfgCopias().mandou), espera: () => fila.then(() => gravando).then(() => ({ ok: !falhou })),
  };
})();

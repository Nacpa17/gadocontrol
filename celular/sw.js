// Faz o GadoControl abrir sem internet: guarda o programa inteiro no celular e responde com o que está guardado.
// Nada da fazenda passa por aqui, só os arquivos do programa. 7.0.0-b1aaba9f9f e a lista são postas pelo montar_celular.py.
'use strict';
const MARCA = 'gadocontrol-7.0.0-b1aaba9f9f', LISTA = ["./", "ajuda.css", "ajuda.js", "app.js", "cartaz.js", "celular.css", "celular.js", "compra.js", "contas.js", "cripto.js", "estoque.js", "fecha.js", "fontes/LICENCA_Barlow.txt", "fontes/barlow-600.woff2", "fontes/barlow-700.woff2", "gente.js", "icone-180.png", "icone-192.png", "icone-512-cheio.png", "icone-512.png", "icone.svg", "icons.js", "jeito.js", "leite.js", "lida.css", "logo.js", "lotes.js", "manifesto.webmanifest", "manual.js", "mapa.js", "modulos.js", "movimento.js", "municipios.js", "nota.js", "paisagem.js", "ponte.js", "prazo.js", "qrcode.js", "sanidade.js", "seed.js", "style.css", "tarefas.js", "tempo.js", "touros.js", "venda.js", "visual.css"];
self.addEventListener('install', e => { e.waitUntil(caches.open(MARCA).then(c => c.addAll(LISTA.map(u => new Request(u, { cache: 'reload' }))))); });   // ou guarda tudo, ou não troca de versão
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('gadocontrol-') && k !== MARCA).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'trocar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(MARCA).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});

/*
 * Service worker: cache-first da casca, versionado. Nova versão só ativa com aviso do painel
 * (nunca recarrega sozinho no meio de uma edição). v2 = memória de IA (schema 2).
 * v3 = ícone em SVG (sem PNG na casca: o cache.addAll é tudo-ou-nada).
 * v4 = shell público sem nome pessoal (projeto de exemplo neutro).
 * v5 = SEO/OG/404 e nota de privacidade (hospedeiro) em Configurações.
 * v6 = v3 inteligente: 6 agentes locais, LIVE FLOW, registro com motivo, revisão espaçada.
 * v7 = v4 atividades ao vivo: feed sanitizado atividades.json com polling, fora do cache.
 * v8 = v4.1 abertura: entrada única full-bleed, último uso local, privacidade/termos.
 */
const CACHE = "sb-v8";
const CASCA = [
  "./",
  "index.html",
  "css/app.css?v=8",
  "js/seed.js?v=8",
  "js/util.js?v=8",
  "js/store.js?v=8",
  "js/markdown.js?v=8",
  "js/busca.js?v=8",
  "js/memoria.js?v=8",
  "js/captura.js?v=8",
  "js/agentes.js?v=8",
  "js/io.js?v=8",
  "js/ui.js?v=8",
  "js/abertura.js?v=8",
  "js/views-inicio.js?v=8",
  "js/views-notas.js?v=8",
  "js/views-memoria.js?v=8",
  "js/grafo.js?v=8",
  "js/atividades.js?v=8",
  "js/app.js?v=8",
  "manifest.webmanifest",
  "icons/icon.svg"
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CASCA)));
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((c) => c.startsWith("sb-") && c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

// O painel pede a troca quando o usuário aceita "Atualizar".
self.addEventListener("message", (evento) => {
  if (evento.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (evento) => {
  const req = evento.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Feed ao vivo: sempre rede, nunca cache (senão congela na 1ª leitura).
  if (url.pathname.endsWith("/atividades.json")) {
    evento.respondWith(fetch(req));
    return;
  }

  if (req.mode === "navigate") {
    evento.respondWith(
      fetch(req)
        .then((res) => {
          const copia = res.clone();
          caches.open(CACHE).then((cache) => cache.put("index.html", copia));
          return res;
        })
        .catch(() => caches.match("index.html", { ignoreSearch: true }))
    );
    return;
  }

  evento.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok) {
          const copia = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copia));
        }
        return res;
      });
    })
  );
});

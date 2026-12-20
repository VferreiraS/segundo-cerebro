/*
 * Service worker: cache-first da casca, versionado. Nova versão só ativa com aviso do painel
 * (nunca recarrega sozinho no meio de uma edição). v2 = memória de IA (schema 2).
 * v3 = ícone em SVG (sem PNG na casca: o cache.addAll é tudo-ou-nada).
 */
const CACHE = "sb-v3";
const CASCA = [
  "./",
  "index.html",
  "css/app.css?v=3",
  "js/seed.js?v=3",
  "js/util.js?v=3",
  "js/store.js?v=3",
  "js/markdown.js?v=3",
  "js/busca.js?v=3",
  "js/memoria.js?v=3",
  "js/captura.js?v=3",
  "js/io.js?v=3",
  "js/ui.js?v=3",
  "js/views-inicio.js?v=3",
  "js/views-notas.js?v=3",
  "js/views-memoria.js?v=3",
  "js/grafo.js?v=3",
  "js/app.js?v=3",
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

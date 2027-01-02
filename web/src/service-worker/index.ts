import { version } from "$app/env";
import { assets, immutable } from "$app/manifest";
import { self } from "$app/service-worker";

// Each build gets its own cache. A new version takes over once every window of the old one closes.
const CACHE = `app-${version}`;
// Where the app is, which is a folder on servers with several websites.
const { scope } = self.registration;
const SHELL = new URL(scope).pathname;
const files = new Set(
  [...immutable, ...assets].map(({ path }) => new URL(path.replace(/^\//u, ""), scope).pathname),
);
/** Runs speech models. Only kept once someone uses it, because it is larger than everything else. */
const isLarge = (path: string) => path.includes("ort-wasm");

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([SHELL, ...[...files].filter((path) => !isLarge(path))])),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Speech models have a cache of their own.
      const outdated = (await caches.keys()).filter(
        (key) => key.startsWith("app-") && key !== CACHE,
      );
      await Promise.all(outdated.map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }
  // Every page is the same shell, so all of them open offline.
  if (request.mode === "navigate") {
    event.respondWith(fromCache(SHELL, request));
  } else if (files.has(url.pathname)) {
    event.respondWith(fromCache(url.pathname, request));
  }
});

async function fromCache(path: string, request: Request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(path);
  if (kept !== undefined) {
    return kept;
  }
  const response = await fetch(request);
  if (response.ok && isLarge(path)) {
    await cache.put(path, response.clone());
  }
  return response;
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const [window] = await self.clients.matchAll({ type: "window" });
      await (window ? window.focus() : self.clients.openWindow(SHELL));
    })(),
  );
});

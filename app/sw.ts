/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/turbopack/worker";
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from "serwist";
import { CacheFirst, ExpirationPlugin, NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/** Supabase API paths, on whatever host the project uses (no env needed inside the worker). */
const SUPABASE_API = /^\/(?:auth|rest|storage|realtime|functions|graphql)\/v1\//;

function isSupabaseApi({ url, sameOrigin }: { url: URL; sameOrigin: boolean }) {
  return !sameOrigin && SUPABASE_API.test(url.pathname);
}

const METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"] as const;

/**
 * Supabase calls go straight to the network and are never cached: they carry one user's data and
 * tokens, and Serwist's default "cross-origin" rule (NetworkFirst) would keep GET responses
 * (profile, subjects, signed URLs) in a cache that the next person on a shared tablet could get
 * offline. Offline data is the app's job (on-device cache now, Dexie later), per user.
 * Exception: profile photos at signed URLs. Each upload has a new file name, so a cached copy is
 * never stale, and it lets the avatar show offline.
 */
const supabaseRules: RuntimeCaching[] = [
  {
    matcher: ({ url, sameOrigin }) =>
      isSupabaseApi({ url, sameOrigin }) && url.pathname.startsWith("/storage/v1/object/sign/avatars/"),
    method: "GET",
    handler: new CacheFirst({
      cacheName: "avatars",
      plugins: [new ExpirationPlugin({ maxEntries: 16, maxAgeSeconds: 7 * 24 * 60 * 60 })],
    }),
  },
  ...METHODS.map((method) => ({ matcher: isSupabaseApi, method, handler: new NetworkOnly() })),
];

/** Focus sounds: downloaded when they first play, then offline. */
const soundRules: RuntimeCaching[] = [
  {
    matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/sounds/"),
    method: "GET",
    handler: new CacheFirst({
      cacheName: "focus-sounds",
      plugins: [new ExpirationPlugin({ maxEntries: 8 })],
    }),
  },
];

/**
 * Text readers (pdf.js data, OCR engine and Portuguese data, ~6 MB): downloaded with the first file
 * that needs them, then offline. Versioned folders, so an update is a new URL.
 */
const vendorRules: RuntimeCaching[] = [
  {
    matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/vendor/"),
    method: "GET",
    handler: new CacheFirst({
      cacheName: "text-readers",
      plugins: [new ExpirationPlugin({ maxEntries: 400 })],
    }),
  },
];

/**
 * The Atlas 3D models (Ossos and Músculos, ~0.6 MB each): kept from the first time they are seen,
 * then offline. Their URL carries a version (features/atlas/model-nodes.ts), so a new model is a new
 * entry; the old ones leave by the limit.
 */
const atlasRules: RuntimeCaching[] = [
  {
    matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/atlas/") && url.pathname.endsWith(".glb"),
    method: "GET",
    handler: new CacheFirst({
      cacheName: "atlas-models",
      plugins: [new ExpirationPlugin({ maxEntries: 4 })],
    }),
  },
];

/*
 * App shell (precached build assets + /inicio), self-hosted fonts and pages via Serwist's default
 * runtime caching, with an offline fallback page.
 */
const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // /estudo/fazer?teste=…, /estudo/resultado?tentativa=…, /caderno/editar?pagina=… and
  // /extensao?projeto=…&aba=… are the same precached page.
  precacheOptions: {
    ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^teste$/, /^tentativa$/, /^pagina$/, /^projeto$/, /^aba$/],
  },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [...supabaseRules, ...soundRules, ...vendorRules, ...atlasRules, ...defaultCache],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();

/**
 * Notifications (Perfil › Notificações): the server sends { title, body, url, tag } at 8h and 20h
 * (lib/push/server.ts). A tag per kind: a new one replaces the old one of the same kind.
 */
self.addEventListener("push", (event) => {
  let data: { title?: string; body?: string; url?: string; tag?: string } = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { body: event.data?.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Lanima", {
      body: data.body,
      tag: data.tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      lang: "pt-BR",
      data: { url: data.url || "/inicio" },
    }),
  );
});

/** Touching it opens the screen it talks about, in the app's window when one is open. */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = (event.notification.data as { url?: string } | null)?.url || "/inicio";
  // Only the app's own screens.
  const target = new URL(path.startsWith("/") ? path : "/inicio", self.location.origin);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).origin === target.origin);
      if (open) {
        await open.focus();
        await open.navigate(target.href);
        return;
      }
      await self.clients.openWindow(target.href);
    })(),
  );
});

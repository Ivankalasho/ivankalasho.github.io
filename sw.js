// Keeps the whole game on the phone so it opens instantly. VERSION and FILES are written by `npm run stamp`.
const VERSION = 'e801a7b15a';
const FILES = ["./","./cards.css","./fonts/barlow-condensed-600.woff2","./fonts/barlow-condensed-800.woff2","./fonts/shrikhand.woff2","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./js/art.js","./js/audio.js","./js/bg.js","./js/bot.js","./js/cards/cart.js","./js/cards/cbot.js","./js/cards/ctable.js","./js/cards/cworld.js","./js/cards/rules.js","./js/const.js","./js/friends.js","./js/game.js","./js/hero.js","./js/host.js","./js/input.js","./js/kart/arenas.js","./js/kart/items.js","./js/kart/kart.js","./js/kart/kbot.js","./js/kart/kgame.js","./js/kart/kmodels.js","./js/kart/krender.js","./js/kart/kworld.js","./js/level.js","./js/levels.js","./js/main.js","./js/map.js","./js/net.js","./js/ocean/diver.js","./js/ocean/oart.js","./js/ocean/obot.js","./js/ocean/ogame.js","./js/ocean/omap.js","./js/ocean/orender.js","./js/ocean/oworld.js","./js/player.js","./js/relay.js","./js/render.js","./js/tiles.js","./js/version.js","./js/wire.js","./js/world.js","./manifest.webmanifest","./style.css","./vendor/peerjs.min.js","./vendor/qrcode.js","./vendor/three.bundle.min.js"];
const CACHE = 'stogie-squad-' + VERSION;

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('stogie-squad-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request.mode === 'navigate' ? './index.html' : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});

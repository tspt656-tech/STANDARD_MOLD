// ══ STANDARD MOLD — Service Worker ══════════════════════
// Caches the app shell for offline use.
// Firebase real-time data always fetches live (not cached).

const CACHE_NAME = 'std-mold-v1';

// Files to cache for offline use (app shell)
const SHELL_FILES = [
  './STANDARD_MOLD_mobile.html',
  './manifest.json',
  'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js'
];

// ── Install: cache app shell ─────────────────────────────
self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      console.log('SW: Caching app shell');
      // Cache individually so one failure doesn't block others
      return Promise.allSettled(
        SHELL_FILES.map(url => cache.add(url).catch(e => console.warn('SW cache skip:', url, e)))
      );
    })
  );
  self.skipWaiting();
});

// ── Activate: clean up old caches ───────────────────────
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      );
    })
  );
  self.clients.claim();
});

// ── Fetch: network-first for Firebase/Sheets, cache-first for app shell ──
self.addEventListener('fetch', function(event) {
  const url = event.request.url;

  // Always go live for Firebase, Google APIs, and external services
  if (
    url.includes('firebaseio.com') ||
    url.includes('firebase') ||
    url.includes('googleapis.com') ||
    url.includes('google.com') ||
    url.includes('script.google.com') ||
    url.includes('gstatic.com')
  ) {
    // Network only — never cache dynamic data
    event.respondWith(fetch(event.request));
    return;
  }

  // Cache-first for app shell (HTML, CSS, JS)
  event.respondWith(
    caches.match(event.request).then(function(cached) {
      if (cached) return cached;
      return fetch(event.request).then(function(response) {
        // Cache valid GET responses for app shell files
        if (event.request.method === 'GET' && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
        }
        return response;
      }).catch(function() {
        // Offline fallback: return cached HTML if available
        if (event.request.destination === 'document') {
          return caches.match('./STANDARD_MOLD_mobile.html');
        }
      });
    })
  );
});

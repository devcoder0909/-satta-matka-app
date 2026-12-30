/**
 * MatkaBooking - Progressive Web App Service Worker
 * Version: 1.0.0
 * Lightweight caching with strict security:
 * NEVER caches authenticated user state, wallet balances, or API responses.
 */

const CACHE_NAME = 'matkabooking-v34';

const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/css/style.css',
    '/css/home.css',
    '/css/interface.css',
    '/css/mobile.css',
    '/css/workflows.css',
    '/css/refinements.css',
    '/css/finance.css',
    '/css/app-screens.css',
    '/css/pages.css',
    '/js/pages.js',
    '/js/notifications.js',
    '/css/notifications.css',
    '/css/premium.css',
    '/js/withdrawals.js',
    '/js/app.js',
    '/js/public-settings.js',
    '/css/service-status.css',
    '/assets/owner-logo.svg',
    '/assets/vendor/fontawesome/css/all.min.css',
    '/assets/vendor/fontawesome/webfonts/fa-solid-900.woff2',
    '/assets/vendor/fontawesome/webfonts/fa-regular-400.woff2',
    '/assets/vendor/fontawesome/webfonts/fa-brands-400.woff2'
];

// Install: Cache critical static shell
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(STATIC_ASSETS).catch((err) => {
                console.warn('[SW] Some static assets failed to pre-cache:', err);
            });
        }).then(() => self.skipWaiting())
    );
});

// Activate: Clean up older cache versions
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.map((key) => {
                    if (key.startsWith('matkabooking-') && key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// Fetch: Strategy depending on request type
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // 1. Non-GET requests (POST, PUT, DELETE) -> Network only
    if (request.method !== 'GET') {
        return;
    }

    // Let the browser stream APK attachments directly to its download manager.
    if (url.origin === self.location.origin && url.pathname.toLowerCase().endsWith('.apk')) return;

    // 2. API Endpoints -> Strictly Network Only (NEVER cache live balances or bids)
    if (url.origin === self.location.origin && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/setup') || url.pathname.includes('.php') || (url.pathname.startsWith('/admin') && request.mode === 'navigate'))) {
        event.respondWith(
            fetch(request, {cache:'no-store'}).catch(() => {
                return new Response(
                    JSON.stringify({
                        success: false,
                        status: 'error',
                        message: 'Network unavailable. Please reconnect to access live data.'
                    }),
                    {
                        status: 503,
                        headers: { 'Content-Type': 'application/json' }
                    }
                );
            })
        );
        return;
    }

    // 3. External origins (e.g. MSG91, WhatsApp, external charts) -> Network only
    if (url.origin !== self.location.origin) {
        return;
    }

    // 4. Navigation requests (HTML documents) -> Network-first with offline fallback
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request, {cache:'no-cache'})
                .then((response) => {
                    if (response.status === 200) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                    }
                    return response;
                })
                .catch(async () => {
                    const cached = await caches.match(request);
                    if (cached) return cached;
                    const indexFallback = await caches.match('/index.html');
                    if (indexFallback) return indexFallback;
                    return caches.match('/');
                })
        );
        return;
    }

    // 5. Scripts & Styles (JS, CSS) -> Network-First (ensures instant UI & logic updates)
    if (request.destination === 'script' || request.destination === 'style' || url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
        event.respondWith(
            fetch(request, {cache:'no-cache'})
                .then((networkResponse) => {
                    if (networkResponse && networkResponse.status === 200) {
                        const copy = networkResponse.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                    }
                    return networkResponse;
                })
                .catch(() => caches.match(request))
        );
        return;
    }

    // Payment QR images never use an offline or stale cached copy.
    if (url.searchParams.has('_qr') || /\/assets\/payment_qr[^/]*\.(png|jpe?g|webp)$/i.test(url.pathname)) {
        event.respondWith(fetch(request, {cache:'no-store'}));
        return;
    }

    // Packaged fonts are stable and can be reused without another network round trip.
    if (request.destination === 'font' || /\.(woff2?|ttf)$/i.test(url.pathname)) {
        event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
            if (response.ok) { const copy=response.clone(); event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.put(request,copy))); }
            return response;
        })));
        return;
    }

    // Other images revalidate online before falling back to the offline shell cache.
    event.respondWith(
        caches.match(request).then((cachedResponse) => {
            const fetchPromise = fetch(request, {cache:'no-cache'})
                .then((networkResponse) => {
                    if (networkResponse && networkResponse.status === 200) {
                        const responseToCache = networkResponse.clone();
                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put(request, responseToCache);
                        });
                    }
                    return networkResponse;
                })
                .catch(() => cachedResponse);

            return fetchPromise;
        })
    );
});

// Message listener for skipWaiting or manual sync
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

function notificationDestination(value) {
    try {
        const url=new URL(typeof value==='string'?value:'/dashboard',self.location.origin);
        if(url.origin===self.location.origin && url.pathname==='/' && url.searchParams.get('page')==='wallet') return '/?page=wallet';
    } catch {}
    return '/dashboard';
}

self.addEventListener('push', event => {
    let data={};try{data=event.data?.json() || {};}catch{}
    const title=typeof data.title==='string'?data.title:'New market result';
    event.waitUntil(Promise.all([
        self.registration.showNotification(title,{body:typeof data.body==='string'?data.body:'Open the app to view the latest result.',icon:'/assets/owner-logo.svg',badge:'/assets/owner-logo.svg',tag:'result-'+String(data.id||'latest'),data:{url:notificationDestination(data.url)}}),
        self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients=>clients.forEach(client=>client.postMessage({type:'RESULT_NOTIFICATION'})))
    ]));
});
self.addEventListener('notificationclick',event=>{
    event.notification.close();
    const url=new URL(notificationDestination(event.notification.data?.url),self.location.origin).href;
    event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{
        for(const client of clients){if(new URL(client.url).origin===self.location.origin){await client.navigate(url);return client.focus();}}
        return self.clients.openWindow(url);
    }));
});


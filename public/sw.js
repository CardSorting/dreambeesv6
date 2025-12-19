const CACHE_NAME = 'dreambees-media-cache-v1';
const PROXY_ENDPOINT = '/api/v1/media/image-proxy';

self.addEventListener('install', (event) => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(clients.claim());
});

self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    // Only intercept requests to our image proxy
    if (url.pathname.includes(PROXY_ENDPOINT)) {
        event.respondWith(handleImageRequest(event.request));
    }
});

async function handleImageRequest(request) {
    const cache = await caches.open(CACHE_NAME);

    // 1. Check cache first
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
        // Return cached version
        return cachedResponse;
    }

    // 2. Fallback to network
    try {
        const networkResponse = await fetch(request);

        // Only cache successful requests
        if (networkResponse.ok) {
            // We must clone the response to cache it and return it
            cache.put(request, networkResponse.clone());
        }

        return networkResponse;
    } catch (error) {
        console.error('[SW] Fetch failed:', error);
        throw error;
    }
}

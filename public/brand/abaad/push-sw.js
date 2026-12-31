/*
 * إشعاراتُ أبعاد، ولا شيءَ سواها: لا يعترض طلبًا ولا يخزّن صفحةً ولا رقمًا.
 * ونطاقُه مجلّدُه (/brand/abaad/)، ولا صفحةَ فيه، فكلُّ نشرٍ يصل كما كان يصل بلا عاملِ خدمة.
 */
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('push', (event) => {
    let note = {};
    try {
        note = event.data.json();
    } catch {
        /* وصلَ بلا محتوى: يُعرض مع ذلك، فـiOS يُلغي إذنَ من يستقبل ولا يعرض */
    }
    event.waitUntil(
        self.registration.showNotification(note.title || 'أبعاد', {
            body: note.body || 'رسالة جديدة',
            tag: note.tag,
            renotify: Boolean(note.tag),
            icon: '/brand/abaad/favicon-192x192.png',
            dir: 'auto',
            data: { url: note.url },
        }),
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const home = '/super-admin/crm/conversations';
    const to = new URL((event.notification.data && event.notification.data.url) || home, self.location.origin);
    event.waitUntil(self.clients.openWindow(to.origin === self.location.origin ? to.href : home));
});

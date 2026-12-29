// ページ本体だけを端末に保存し、電波が弱いときや圏外でも開けるようにする。
// GAS・地図・写真の通信には関わらない（位置情報や写真をここに保存しない）。
const CACHE = 'device-locator-v1';
const PAGE = new URL('./', self.location).href;

async function updatePage() {
  // no-cache：変更がなければ 304 で済み、通信量はごくわずか
  const res = await fetch(PAGE, { cache: 'no-cache' });
  if (res.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(PAGE, res.clone());
  }
  return res;
}

self.addEventListener('install', (ev) => {
  self.skipWaiting();
  ev.waitUntil(updatePage().then((res) => {
    if (!res.ok) throw new Error('ページを保存できませんでした: ' + res.status);
  }));
});

self.addEventListener('activate', (ev) => {
  // github.io は他のページとキャッシュ置き場を共有するので、自分の古い分だけ消す
  ev.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => k.startsWith('device-locator-') && k !== CACHE).map((k) => caches.delete(k))
  )));
});

self.addEventListener('fetch', (ev) => {
  if (ev.request.mode !== 'navigate') return;
  const url = new URL(ev.request.url);
  const page = url.origin + url.pathname.replace(/index\.html$/, '');
  if (page !== PAGE) return;

  // 保存分をすぐ返し、裏で新しい版を取り込む（反映は次に開いたとき）
  const update = updatePage();
  ev.waitUntil(update.catch(() => {}));
  ev.respondWith(
    caches.open(CACHE).then((cache) => cache.match(PAGE)).then((cached) => cached || update)
  );
});

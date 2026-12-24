// Video linkinin başlığını ve açıklama metnini döndürür; repoları tarayıcı metinden çıkarır.
// Yalnızca bilinen sitelere istek atar; kullanıcıdan gelen adres hiçbir zaman doğrudan çağrılmaz.
const ua = { 'user-agent': 'Mozilla/5.0 (compatible; SkillKasasi/1.0; link onizleme)', 'accept-language': 'tr,en;q=0.8' };
const al = u => fetch(u, { headers: ua, signal: AbortSignal.timeout(6000) }).then(r => { if (!r.ok) throw new Error(r.status); return r; });
const kod = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const coz = s => s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(\w+));/gi, (t, x, d, a) => {
  if (a) return kod[a] ?? t;
  const n = x ? parseInt(x, 16) : Number(d);
  return n <= 0x10ffff ? String.fromCodePoint(n) : t;
});

export function youtubeId(u) {
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  const id = h === 'youtu.be' ? u.pathname.slice(1)
    : h === 'youtube.com' ? u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1] : null;
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}
export function instagramYolu(u) {
  if (u.hostname.replace(/^www\./, '') !== 'instagram.com') return null;
  const m = u.pathname.match(/^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]{5,40})/);
  return m && `/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/`;
}
export function aciklama(html) {
  const m = html.match(/"shortDescription":("(?:[^"\\]|\\.)*")/);
  return m ? JSON.parse(m[1]) : '';
}
export function ogEtiketi(html, ad) {
  const m = html.match(new RegExp(`<meta[^>]+property="og:${ad}"[^>]+content="([^"]*)"`, 'i')) || html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+property="og:${ad}"`, 'i'));
  return m ? coz(m[1]) : '';
}

async function youtube(id) {
  // YOUTUBE_API_KEY tanımlıysa resmî API; değilse başlık oEmbed'den, açıklama sayfadan (YouTube izin verirse).
  if (process.env.YOUTUBE_API_KEY) {
    try {
      const j = await (await al(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${process.env.YOUTUBE_API_KEY}`)).json();
      const s = j.items?.[0]?.snippet;
      if (s) return { baslik: s.title, metin: s.description };
    } catch (e) { console.warn('YouTube API', e.message); }
  }
  const v = 'https://www.youtube.com/watch?v=' + id;
  const [baslik, metin] = await Promise.all([
    al('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(v)).then(r => r.json()).then(j => j.title).catch(() => ''),
    al(v).then(r => r.text()).then(aciklama).catch(() => '')
  ]);
  return { baslik, metin };
}
async function instagram(yol) {
  const html = await (await al('https://www.instagram.com' + yol)).text();
  // og:title biçimi: Ad on Instagram: "açıklama"
  const m = ogEtiketi(html, 'title').match(/^([\s\S]*?) (?:on Instagram|Instagram'da):\s*"?([\s\S]*?)"?$/);
  return m ? { baslik: (m[2].split('\n')[0] || m[1]), metin: m[2] } : {};
}
async function tiktok(u) {
  const j = await (await al('https://www.tiktok.com/oembed?url=' + encodeURIComponent(u.href))).json();
  return { baslik: j.title, metin: j.title };
}
async function x(u) {
  const j = await (await al('https://publish.twitter.com/oembed?omit_script=1&url=' + encodeURIComponent(u.href))).json();
  // Linkler gönderi metninde kısaltılmış durur, bu yüzden metin repo aramasına verilmez.
  const yazi = coz((j.html?.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  return { baslik: [j.author_name, yazi].filter(Boolean).join(': ') };
}

export default async function handler(req, res) {
  let u;
  try { u = new URL(String(req.query.url)); } catch { return res.status(400).json({ hata: 'gecersiz link' }); }
  const h = u.hostname.replace(/^www\./, ''), id = youtubeId(u), ig = instagramYolu(u);
  let b = {};
  try {
    b = id ? await youtube(id) : ig ? await instagram(ig)
      : /^(vm\.|vt\.|m\.)?tiktok\.com$/.test(h) ? await tiktok(u)
      : /^(x|twitter)\.com$/.test(h) ? await x(u) : {};
  } catch (e) { console.warn('onizle', h, e.message); }
  if (b.baslik) res.setHeader('Cache-Control', 's-maxage=86400');
  res.status(200).json({ baslik: String(b.baslik || '').slice(0, 200), metin: String(b.metin || '').slice(0, 10000) });
}

// Saf fonksiyonlar: link ayrıştırma ve kasa birleştirme. Testleri test/mantik.test.js içinde.
const DEGIL = new Set(['topics', 'search', 'orgs', 'features', 'marketplace', 'sponsors', 'settings', 'explore', 'trending', 'login', 'collections', 'about', 'apps', 'users', 'stars', 'notifications', 'pricing', 'enterprise', 'site', 'security', 'customer-stories']);

export function linkCoz(ham) {
  let u;
  try { u = new URL(ham); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const h = u.hostname.replace(/^(www|m)\./, '');
  const p = u.pathname.split('/').filter(Boolean);
  if ((h === 'github.com' || h === 'skills.sh') && p.length >= 2 && !DEGIL.has(p[0].toLowerCase())) {
    const repo = p[0] + '/' + p[1].replace(/\.git$/, '');
    if (repoMu(repo)) return { tur: 'repo', repo };
  }
  if (h === 'raw.githubusercontent.com' && p.length >= 2 && repoMu(p[0] + '/' + p[1])) return { tur: 'repo', repo: p[0] + '/' + p[1] };
  if (/^(youtube\.com|youtu\.be|music\.youtube\.com|instagram\.com|(vm\.|vt\.)?tiktok\.com|x\.com|twitter\.com|threads\.(net|com)|linkedin\.com|facebook\.com|fb\.watch|reddit\.com)$/.test(h)) {
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|igsh|igshid|si$|feature$|fbclid|pp$)/.test(k)) u.searchParams.delete(k);
    u.protocol = 'https:';
    return { tur: 'video', url: u.href };
  }
  return { tur: 'web', url: u.href };
}

export const repoMu = r => typeof r === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[\w.-]{1,100}$/.test(r) && !/\/\.{1,2}$/.test(r);

export function metniCoz(metin) {
  metin = metin.replace(/(?:ssh:\/\/)?git@github\.com[:/]/gi, 'https://github.com/');
  const ham = metin.match(/(?:https?:\/\/|\b(?:www\.)?(?:github\.com|youtu\.be|youtube\.com|instagram\.com|tiktok\.com|skills\.sh)\/)[^\s<>"'`]+/gi) || [];
  const sonuc = { repolar: [], videolar: [], webler: [], metin: '' };
  const ekle = (d, x) => d.some(y => y.toLowerCase() === x.toLowerCase()) || d.push(x);
  for (let l of ham) {
    l = l.replace(/[).,;:!?\]}…]+$/, '');
    const c = linkCoz(/^https?:/i.test(l) ? l : 'https://' + l);
    if (c?.tur === 'repo') ekle(sonuc.repolar, c.repo);
    if (c?.tur === 'video') ekle(sonuc.videolar, c.url);
    if (c?.tur === 'web') ekle(sonuc.webler, c.url);
  }
  if (!ham.length) {
    const t = metin.trim();
    // "npx skills add owner/repo", "/plugin marketplace add owner/repo" ya da yalnızca "owner/repo"
    const m = t.match(/^(?:.*\badd\s+)?([\w-]+\/[\w.-]+)(?:\s+-.*)?$/);
    if (m && repoMu(m[1])) sonuc.repolar.push(m[1]); else sonuc.metin = t.slice(0, 200);
  }
  return sonuc;
}

export const site = url => {
  try {
    const h = new URL(url).hostname.replace(/^(www|m|vm|vt)\./, '');
    return { 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'instagram.com': 'Instagram', 'tiktok.com': 'TikTok', 'x.com': 'X', 'twitter.com': 'X' }[h] || h;
  } catch { return ''; }
};

// Repo ağacındaki SKILL.md dosyalarından skill adları
export function skilleriBul(yollar, repo) {
  const ad = y => y === 'SKILL.md' ? repo.split('/')[1] : y.split('/').at(-2);
  return [...new Set(yollar.filter(y => /(^|\/)SKILL\.md$/.test(y)).map(ad).filter(a => /^[\w.-]{1,80}$/.test(a)))].sort().slice(0, 100);
}

// Kayıt başına son yazan kazanır; silinenler iz bırakır ki başka cihazdan geri gelmesin.
export function birlestir(a, b) {
  const s = { ...a };
  for (const [id, x] of Object.entries(b || {})) if (!s[id] || x.g > s[id].g) s[id] = x;
  return s;
}

const metin = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
const guvenliUrl = x => /^https?:\/\//.test(metin(x, 2000)) ? x : '';
export const DURUMLAR = { denenecek: 'Denenecek', kullaniyorum: 'Kullanıyorum', arsiv: 'Arşiv' };

// Dışarıdan gelen (paylaşılan liste, yedek dosyası) kaydı bilinen biçime indirger.
export function temizle(x) {
  if (!x || typeof x !== 'object') return null;
  const repo = repoMu(x.repo) ? x.repo : '';
  const url = guvenliUrl(x.url);
  const baslik = metin(x.baslik, 200) || repo;
  if (!baslik) return null;
  const dizi = (d, n) => (Array.isArray(d) ? d : []).slice(0, n);
  return {
    id: repo ? 'gh:' + repo.toLowerCase() : url || metin(x.id, 2000) || 'ad:' + baslik.toLowerCase(),
    repo, url, baslik, aciklama: metin(x.aciklama, 500), yildiz: Number(x.yildiz) || 0, eklenti: x.eklenti === true,
    skiller: dizi(x.skiller, 100).filter(s => /^[\w.-]{1,80}$/.test(s)),
    etiketler: dizi(x.etiketler, 12).map(e => metin(e, 30)).filter(Boolean),
    kaynaklar: dizi(x.kaynaklar, 20).map(k => ({ url: guvenliUrl(k?.url), ad: metin(k?.ad, 200) })).filter(k => k.url),
    durum: Object.hasOwn(DURUMLAR, x.durum) ? x.durum : 'denenecek', not: metin(x.not, 4000),
    eklendi: Number(x.eklendi) || Date.now(), g: Number(x.g) || Date.now()
  };
}

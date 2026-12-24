import { metniCoz, repoMu, site, skilleriBul, birlestir, temizle, DURUMLAR } from './mantik.js';
import { adDuzelt, adUygun, turet, sar, cozAnahtar } from './uyelik.js';

const SB = 'https://qafmashmsercuxsmuzkr.supabase.co/rest/v1/rpc/';
const SB_KEY = 'sb_publishable_lxxiTh1teELiRn3TQVnItw_iA-3T9Pp'; // herkese açık anahtar; veriye yalnızca kasa anahtarıyla ulaşılır
const $ = id => document.getElementById(id);
const h = (ad, ozellik = {}, ...cocuk) => {
  const e = document.createElement(ad);
  for (const [k, v] of Object.entries(ozellik)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...cocuk.flat().filter(c => c != null && c !== false));
  return e;
};
const dis = (url, ...ic) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, ...ic);

// ---------- Kasa ----------
const oku = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
let ogeler = oku('ogeler', {});
let anahtar = oku('anahtar', null);
let surum = oku('surum', 0);
let kirli = oku('kirli', false);
let uye = oku('uye', null);
const anahtarUret = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replaceAll('+', '-').replaceAll('/', '_');
const sakla = () => {
  try { for (const [k, v] of Object.entries({ ogeler, anahtar, surum, kirli, uye })) localStorage.setItem(k, JSON.stringify(v)); }
  catch { bildir('Tarayıcının deposu dolu. Kasam bölümünden yedek al.'); }
};
const canli = () => Object.values(ogeler).filter(x => !x.silindi).sort((a, b) => b.eklendi - a.eklendi);

function yaz(...degisen) {
  for (const x of degisen) ogeler[x.id] = { ...x, g: Date.now() };
  anahtar ||= anahtarUret();
  kirli = true;
  sakla(); ciz(); esitleSonra();
}
const sil = id => yaz({ id, silindi: true });

async function rpc(ad, govde) {
  const r = await fetch(SB + ad, { method: 'POST', headers: { apikey: SB_KEY, 'content-type': 'application/json' }, body: JSON.stringify(govde) });
  const j = r.status === 204 ? null : await r.json();
  if (!r.ok) throw new Error(j?.message || 'sunucu hatası');
  return j;
}

let zaman, calisan = null;
const esitleSonra = () => { clearTimeout(zaman); $('esitleme').textContent = 'Kaydediliyor'; zaman = setTimeout(esitle, 800); };
function esitle() {
  // Aynı anda tek eşitleme; sıradaki öncekinin bitmesini bekler.
  const once = calisan;
  const bu = (async () => { await once; return esitleBir(); })();
  calisan = bu;
  bu.then(() => { if (calisan === bu) calisan = null; });
  return bu;
}
async function esitleBir() {
  if (!anahtar) return true;
  const k = anahtar;
  try {
    const uzak = await rpc('skil_oku', { anahtar: k });
    if (k !== anahtar) return false;
    if (uzak) ogeler = birlestir(ogeler, uzak.veri.ogeler);
    surum = uzak?.surum || 0;
    for (let i = 0; (kirli || !surum) && i < 5; i++) {
      const giden = JSON.stringify(ogeler);
      const c = await rpc('skil_yaz', { anahtar: k, yeni: { ogeler: JSON.parse(giden) }, beklenen: surum });
      if (k !== anahtar) return false;
      surum = c.surum;
      if (c.tamam) kirli = JSON.stringify(ogeler) !== giden;
      else if (c.veri) ogeler = birlestir(ogeler, c.veri.ogeler);
    }
    sakla(); ciz();
    $('esitleme').textContent = kirli ? 'Kaydediliyor' : 'Yedeklendi';
    if (kirli) esitleSonra();
    return !kirli;
  } catch (e) {
    $('esitleme').textContent = /buyuk|dolu/.test(e.message) ? 'Bulut yedeği dolu, bu cihazda kayıtlı' : 'Yalnızca bu cihazda kayıtlı';
    return false;
  }
}

// ---------- Bilgi toplama ----------
async function github(yol) {
  const r = await fetch('https://api.github.com/' + yol, { headers: { accept: 'application/vnd.github+json' } });
  if (r.status === 403 || r.status === 429) throw new Error('sinir');
  if (!r.ok) throw new Error(r.status === 404 ? 'yok' : 'github');
  return r.json();
}
async function repoBilgisi(repo) {
  let b, tree;
  try {
    let agac;
    [b, agac] = await Promise.all([github('repos/' + repo), github(`repos/${repo}/git/trees/HEAD?recursive=1`).catch(() => ({ tree: [] }))]);
    tree = agac.tree;
  } catch (e) {
    if (e.message !== 'sinir') throw e;
    const r = await fetch('/api/repo?ad=' + encodeURIComponent(repo));
    if (!r.ok) throw new Error(r.status === 404 ? 'yok' : 'sinir');
    ({ b, tree } = await r.json());
  }
  const yollar = tree.map(t => t.path);
  return temizle({
    repo: b.full_name, url: b.html_url, baslik: b.full_name, aciklama: b.description || '', yildiz: b.stargazers_count,
    skiller: skilleriBul(yollar, b.full_name), eklenti: yollar.includes('.claude-plugin/marketplace.json'), etiketler: (b.topics || []).slice(0, 4)
  });
}
async function videoBilgisi(url) {
  try { const r = await fetch('/api/onizle?url=' + encodeURIComponent(url)); if (r.ok) return await r.json(); } catch { /* çevrimdışı */ }
  return { baslik: '', metin: '' };
}

// Aynı repo ikinci kez gelirse yeni kayıt açmaz, kaynağı ve eksik bilgileri ekler.
function koy(yeni) {
  const eski = ogeler[yeni.id];
  if (!eski || eski.silindi) { sonEklenen = yeni.id; yaz(yeni); sonEklenen = ''; return true; }
  const kaynaklar = [...eski.kaynaklar, ...yeni.kaynaklar.filter(k => !eski.kaynaklar.some(e => e.url === k.url))].slice(0, 20);
  const not = !yeni.not || eski.not.includes(yeni.not) ? eski.not : [eski.not, yeni.not].filter(Boolean).join('\n').slice(0, 4000);
  yaz({ ...eski, kaynaklar, not, ...(yeni.yildiz ? { yildiz: yeni.yildiz, aciklama: yeni.aciklama, skiller: yeni.skiller, eklenti: yeni.eklenti } : {}) });
  return false;
}
async function repoEkle(repo, ek = {}) {
  let bilgi, hata;
  try { bilgi = await repoBilgisi(repo); } catch (e) {
    hata = e.message;
    if (hata === 'yok') return { hata };
    bilgi = { repo, url: 'https://github.com/' + repo, baslik: repo };
  }
  const oge = temizle({ ...bilgi, ...ek, etiketler: ek.etiketler?.length ? ek.etiketler : bilgi.etiketler });
  return { yeni: koy(oge), id: oge.id, hata };
}

async function ekle(metin) {
  const c = metniCoz(metin);
  const videolar = await Promise.all(c.videolar.slice(0, 5).map(async url => ({ url, ...await videoBilgisi(url) })));
  const kaynaklar = videolar.map(v => ({ url: v.url, ad: v.baslik }));
  let repolar = c.repolar;
  if (!repolar.length) {
    const bulunan = metniCoz(videolar.map(v => /github\.com|skills\.sh/i.test(v.metin) ? v.metin : '').join('\n')).repolar;
    repolar = bulunan.length > 1 ? await sec('Video açıklamasında ' + bulunan.length + ' repo var', bulunan) : bulunan;
  } else if (repolar.length > 1) repolar = await sec(repolar.length + ' repo bulundu', repolar);

  if (repolar.length) {
    const s = [];
    for (const r of repolar.slice(0, 30)) s.push(await repoEkle(r, { kaynaklar }));
    const yeni = s.filter(x => x.yeni).length, vardi = s.filter(x => x.id && !x.yeni).length, yok = s.filter(x => x.hata === 'yok').length;
    if (s.length === 1 && yok) { bildir('Bu repo GitHub\'da bulunamadı. Linki kontrol et.'); return false; }
    bildir([yeni && yeni + ' kayıt eklendi', vardi && vardi + ' tanesi zaten kasandaydı' + (kaynaklar.length ? ', videosu eklendi' : ''), yok && yok + ' repo bulunamadı',
      s.some(x => x.hata === 'sinir') && 'GitHub sınırı doldu, ayrıntıları bir saat sonra yenileyebilirsin'].filter(Boolean).join('. ') + '.');
    return true;
  }
  if (videolar.length) {
    const v = videolar[0];
    // Instagram gibi yerlerde başlık alınamaz; yapıştırılan metnin geri kalanını not olarak tut.
    const kalan = metin.replace(/https?:\/\/\S+/g, '').trim().slice(0, 4000);
    const oge = temizle({ url: v.url, baslik: v.baslik || kalan.split('\n')[0].slice(0, 80) || site(v.url) + ' videosu', not: kalan, kaynaklar });
    const yeni = koy(oge);
    bildir(yeni ? 'Video kaydedildi. Reposu bulunamadı, buradan bağlayabilirsin.' : 'Bu video zaten kasanda.');
    ayrinti(oge.id);
    return true;
  }
  if (c.webler.length) {
    for (const url of c.webler.slice(0, 30)) koy(temizle({ url, baslik: url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') }));
    bildir(c.webler.length + ' link kaydedildi.');
    return true;
  }
  if (c.metin) {
    const oge = temizle({ baslik: c.metin });
    koy(oge); ayrinti(oge.id);
    return true;
  }
  return false;
}

// ---------- Arayüz ----------
let bildirimZaman;
function bildir(m) { $('bildirim').textContent = m; clearTimeout(bildirimZaman); bildirimZaman = setTimeout(() => $('bildirim').textContent = '', 5000); }
async function kopyala(m, ne = 'Komut') {
  try { await navigator.clipboard.writeText(m); bildir(ne + ' kopyalandı.'); } catch { prompt('Kopyala:', m); }
}

let suz = { durum: '', etiket: '', ara: '' };
const kucult = s => s.toLocaleLowerCase('tr');
function suzulmus() {
  const kelimeler = kucult(suz.ara).split(/\s+/).filter(Boolean);
  return canli().filter(x => (suz.durum ? x.durum === suz.durum : x.durum !== 'arsiv') && (!suz.etiket || x.etiketler.includes(suz.etiket)) && (() => {
    const m = kucult([x.baslik, x.aciklama, x.not, ...x.etiketler, ...x.skiller, ...x.kaynaklar.map(k => k.ad)].join(' '));
    return kelimeler.every(k => m.includes(k));
  })());
}
const hap = (ad, secili, tikla) => h('button', { type: 'button', className: 'hap', 'aria-pressed': String(secili), onclick: tikla }, ad);
const kurulum = x => `npx skills add ${x.repo}`;
const sayiYaz = n => n >= 1000 ? (n / 1000).toLocaleString('tr', { maximumFractionDigits: n < 1e4 ? 1 : 0 }) + ' bin' : String(n);
const bilgiSatiri = x => [x.yildiz && sayiYaz(x.yildiz) + ' yıldız', x.skiller.length && x.skiller.length + ' skill', !x.repo && x.url && !x.kaynaklar.length && site(x.url)].filter(Boolean).join(', ');
const nerede = x => x.kaynaklar.length ? site(x.kaynaklar[0].url) : x.repo ? 'GitHub' : x.url ? 'Web' : 'Not';
const SERIT = { YouTube: 'k-yt', Instagram: 'k-ig', GitHub: 'k-gh', TikTok: 'k-tt' };
let sonEklenen = '';

function kart(x, ac) {
  const bilgi = bilgiSatiri(x);
  return h('article', { className: ['kaset', SERIT[nerede(x)], ac && x.id === sonEklenen && 'yeni'].filter(Boolean).join(' ') },
    h('div', { className: 'serit' }, nerede(x)),
    h('div', { className: 'etiket' },
      h('h3', {}, ac ? h('button', { type: 'button', onclick: () => ac(x.id) }, x.baslik) : x.baslik),
      x.not && h('p', { className: 'notu kirp' }, x.not),
      x.aciklama && h('p', { className: 'kirp' }, x.aciklama),
      bilgi && h('p', { className: 'ikinci' }, bilgi),
      ac && !x.repo && (x.kaynaklar.length > 0 || !x.url) && h('button', { type: 'button', className: 'eksik', onclick: () => ac(x.id) }, 'Reposunu bağla')),
    h('div', { className: 'islem' },
      x.skiller.length > 0 && x.repo && h('button', { type: 'button', className: 'metin', onclick: () => kopyala(kurulum(x)) }, 'Komutu kopyala'),
      x.url && dis(x.url, x.repo ? 'Repoyu aç' : x.kaynaklar.length ? 'Videoyu aç' : 'Linki aç'),
      ac && x.durum !== 'denenecek' && h('span', {}, DURUMLAR[x.durum])));
}

function ciz() {
  const hepsi = canli();
  $('giris').classList.toggle('gizli', hepsi.length > 0);
  $('girisAc').hidden = !!uye;
  $('kasaAc').textContent = uye ? '@' + uye : 'Kasam';
  $('bos').hidden = hepsi.length > 0;
  $('dolu').hidden = !hepsi.length;
  if (!hepsi.length) return;
  const say = d => hepsi.filter(x => x.durum === d).length;
  $('durumlar').replaceChildren(hap('Tümü', !suz.durum, () => { suz.durum = ''; ciz(); }),
    ...Object.entries(DURUMLAR).map(([k, v]) => hap(`${v} ${say(k)}`, suz.durum === k, () => { suz.durum = k; ciz(); })));
  const et = {};
  for (const x of hepsi) for (const e of x.etiketler) et[e] = (et[e] || 0) + 1;
  if (!et[suz.etiket]) suz.etiket = '';
  const ilk = Object.keys(et).sort((a, b) => et[b] - et[a] || a.localeCompare(b, 'tr')).slice(0, 10);
  if (suz.etiket && !ilk.includes(suz.etiket)) ilk.push(suz.etiket);
  $('etiketler').replaceChildren(...ilk.map(e => hap('#' + e, suz.etiket === e, () => { suz.etiket = suz.etiket === e ? '' : e; ciz(); })));
  const gorunen = suzulmus();
  $('sayi').textContent = gorunen.length + ' kayıt';
  $('paylas').hidden = !gorunen.length;
  $('liste').replaceChildren(...(gorunen.length ? gorunen.map(x => kart(x, ayrinti)) : [h('p', {}, 'Bu süzgece uyan kayıt yok. Aramayı ya da etiketi kaldır.')]));
}

const pencere = $('pencere');
let kapaninca = null;
function ac(baslik, ...icerik) {
  kapaninca?.(); kapaninca = null;
  pencere.replaceChildren(h('div', { className: 'dizi' },
    h('div', { className: 'bas' }, h('h2', {}, baslik), h('button', { type: 'button', className: 'metin', onclick: () => pencere.close() }, 'Kapat')), ...icerik));
  pencere.setAttribute('aria-label', baslik);
  if (!pencere.open) pencere.showModal();
  pencere.scrollTop = 0;
}
pencere.addEventListener('close', () => { kapaninca?.(); kapaninca = null; });
pencere.addEventListener('click', e => { if (e.target === pencere) pencere.close(); });

function sec(baslik, repolar) {
  return new Promise(tamam => {
    const kutular = repolar.map(r => h('input', { type: 'checkbox', checked: true, value: r }));
    ac(baslik, h('div', {}, kutular.map(k => h('label', { className: 'secenek' }, k, k.value))),
      h('div', { className: 'dugmeler' }, h('button', { type: 'button', className: 'birincil', onclick: () => {
        kapaninca = null; tamam(kutular.filter(k => k.checked).map(k => k.value)); pencere.close();
      } }, 'Seçilenleri ekle')));
    kapaninca = () => tamam([]);
  });
}

const komutKutusu = m => h('div', { className: 'komut' }, h('span', {}, m), h('button', { type: 'button', className: 'metin', onclick: () => kopyala(m) }, 'Kopyala'));

function ayrinti(id) {
  const x = ogeler[id];
  if (!x || x.silindi) return;
  let durum = x.durum;
  const durumlar = h('div', { className: 'haplar' });
  const durumCiz = () => durumlar.replaceChildren(...Object.entries(DURUMLAR).map(([k, v]) => hap(v, durum === k, () => { durum = k; durumCiz(); })));
  durumCiz();
  const baslik = h('input', { id: 'dBaslik', value: x.baslik, maxLength: 200 });
  const not = h('textarea', { id: 'dNot', rows: 3, maxLength: 4000, value: x.not, placeholder: 'Ne işe yarıyordu, nerede kullanacaktın?' });
  const etiket = h('input', { id: 'dEtiket', value: x.etiketler.join(', '), placeholder: 'tasarım, pdf, otomasyon' });
  const alanlar = () => ({
    baslik: x.repo ? x.baslik : baslik.value.trim() || x.baslik, not: not.value.trim(), durum,
    etiketler: [...new Set(etiket.value.split(',').map(e => kucult(e.trim().replace(/^#/, '')).slice(0, 30)).filter(Boolean))].slice(0, 12)
  });
  const kaydet = () => { yaz({ ...ogeler[id], ...alanlar() }); pencere.close(); bildir('Kaydedildi.'); };

  const repoBagla = async repo => {
    const a = alanlar();
    const s = await repoEkle(repo, { ...a, baslik: undefined, kaynaklar: x.kaynaklar, eklendi: x.eklendi });
    if (!s.id) return bildir('Bu repo GitHub\'da bulunamadı.');
    if (s.id !== id) sil(id);
    bildir('Repo bağlandı.');
    ayrinti(s.id);
  };
  const sonuc = h('ul', { className: 'satirlar' });
  const aranan = h('input', { id: 'dRepo', placeholder: 'GitHub linki, videonun açıklaması ya da skill adı', value: x.kaynaklar.length ? '' : x.baslik });
  const repoAra = async e => {
    e.preventDefault();
    const c = metniCoz(aranan.value);
    if (c.repolar.length) return repoBagla(c.repolar[0]);
    if (!c.metin) return;
    sonuc.replaceChildren(h('li', {}, 'Aranıyor'));
    try {
      const r = await github('search/repositories?per_page=6&q=' + encodeURIComponent(c.metin));
      sonuc.replaceChildren(...(r.items.length ? r.items.filter(i => repoMu(i.full_name)).map(i => h('li', {},
        h('div', {}, dis('https://github.com/' + i.full_name, i.full_name), h('div', { className: 'ikinci' }, sayiYaz(i.stargazers_count) + ' yıldız. ' + (i.description || '').slice(0, 120))),
        h('button', { type: 'button', className: 'metin', onclick: () => repoBagla(i.full_name) }, 'Bağla'))) : [h('li', {}, 'Sonuç yok. Daha kısa bir ad dene.')]));
    } catch { sonuc.replaceChildren(h('li', {}, 'GitHub şu an yanıt vermiyor. Bir dakika sonra tekrar dene.')); }
  };

  ac(x.baslik,
    h('div', { className: 'yigin' }, x.aciklama && h('p', {}, x.aciklama), bilgiSatiri(x) && h('p', { className: 'ikinci' }, bilgiSatiri(x)), x.url && h('p', {}, dis(x.url, x.repo ? 'GitHub\'da aç' : 'Linki aç'))),
    !x.repo && h('form', { className: 'yigin', onsubmit: repoAra }, h('label', { htmlFor: 'dRepo' }, 'Reposunu bul ve bağla'), aranan, h('button', { className: 'ikincil' }, 'GitHub\'da ara'), sonuc),
    x.repo && (x.skiller.length > 0 || x.eklenti) && h('div', { className: 'yigin' }, h('h3', {}, 'Kurulum'),
      x.skiller.length > 0 && komutKutusu(kurulum(x)), x.eklenti && komutKutusu('/plugin marketplace add ' + x.repo),
      h('p', { className: 'ikinci' }, 'Kurmadan önce repoya göz at: skill\'ler bilgisayarında komut çalıştırabilir.'),
      x.skiller.length > 1 && h('details', {}, h('summary', {}, `İçindeki ${x.skiller.length} skill`), h('ul', { className: 'satirlar' },
        x.skiller.map(s => h('li', {}, h('span', {}, s), h('button', { type: 'button', className: 'metin', onclick: () => kopyala(`${kurulum(x)} --skill ${s}`) }, 'Komutu kopyala')))))),
    !x.repo && h('div', {}, h('label', { htmlFor: 'dBaslik' }, 'Ad'), baslik),
    h('div', {}, h('label', { htmlFor: 'dNot' }, 'Notun'), not),
    h('div', {}, h('label', { htmlFor: 'dEtiket' }, 'Etiketler, virgülle ayır'), etiket),
    h('div', {}, h('label', {}, 'Durum'), durumlar),
    x.kaynaklar.length > 0 && h('div', { className: 'yigin' }, h('h3', {}, 'Nerede gördüm'), h('ul', { className: 'satirlar' }, x.kaynaklar.map(k => h('li', {}, dis(k.url, k.ad || site(k.url) + ' videosu'))))),
    h('div', { className: 'dugmeler' }, h('button', { type: 'button', className: 'birincil', onclick: kaydet }, 'Kaydet'),
      x.repo && h('button', { type: 'button', className: 'metin', onclick: async e => {
        e.target.disabled = true;
        const s = await repoEkle(x.repo);
        bildir(s.hata ? (s.hata === 'yok' ? 'Repo silinmiş ya da gizlenmiş.' : 'GitHub sınırı doldu, sonra tekrar dene.') : 'GitHub bilgisi yenilendi.');
        e.target.disabled = false;
      } }, 'Bilgiyi yenile'),
      h('button', { type: 'button', className: 'metin tehlike', onclick: () => {
        const eski = ogeler[id];
        sil(id); pencere.close(); bildir('Silindi. ');
        $('bildirim').append(h('button', { type: 'button', className: 'metin', onclick: () => { yaz(eski); bildir('Geri alındı.'); } }, 'Geri al'));
      } }, 'Sil')));
}

// ---------- Üyelik ----------
function girisPenceresi(mod = 'giris') {
  const yeniMi = mod !== 'giris';
  const ad = h('input', { id: 'uAd', name: 'username', required: true, maxLength: 21, autocomplete: 'username', autocapitalize: 'none', spellcheck: false, value: uye || '', readOnly: mod === 'yenile' });
  const sifre = h('input', { id: 'uSifre', name: 'password', type: 'password', required: true, minLength: yeniMi ? 8 : 1, autocomplete: yeniMi ? 'new-password' : 'current-password' });
  const hata = h('p', { className: 'hata', role: 'alert' });
  const adi = { giris: 'Giriş yap', uye: 'Üye ol', yenile: 'Şifreyi değiştir' }[mod];
  const dugme = h('button', { className: 'birincil' }, adi);
  const gonder = async e => {
    e.preventDefault();
    const kullanici = adDuzelt(ad.value);
    if (!adUygun(kullanici)) return hata.textContent = 'Kullanıcı adı 3-20 karakter olmalı: küçük harf (Türkçe harf olmadan), rakam ve alt çizgi.';
    hata.textContent = ''; dugme.disabled = true; dugme.textContent = 'Bekle';
    try {
      const { kanit, kilit } = await turet(kullanici, sifre.value);
      if (yeniMi) {
        if (!anahtar) { anahtar = anahtarUret(); sakla(); }
        if (!await esitle()) throw new Error('baglanti');
        const s = await rpc('skil_uye_ol', { anahtar, kullanici, kanit, sarili_anahtar: await sar(anahtar, kilit) });
        if (s === 'ad dolu') hata.textContent = 'Bu kullanıcı adı alınmış. Başka bir ad dene.';
        else { uye = kullanici; sakla(); ciz(); pencere.close(); bildir(mod === 'yenile' ? 'Şifren değişti.' : 'Üye oldun. Diğer cihazında aynı adla giriş yap.'); }
      } else {
        const s = await rpc('skil_giris', { kullanici, kanit });
        if (s.durum === 'kilitli') hata.textContent = 'Çok fazla yanlış deneme oldu. 15 dakika sonra tekrar dene.';
        else if (s.durum !== 'tamam') hata.textContent = 'Kullanıcı adı ya da şifre yanlış.';
        else if (await kasayaGir(await cozAnahtar(s.sarili, kilit), kullanici)) bildir('Giriş yaptın.');
      }
    } catch { hata.textContent = 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.'; }
    dugme.disabled = false; dugme.textContent = adi;
  };
  ac(adi, h('form', { className: 'dizi', onsubmit: gonder },
    mod === 'uye' && h('p', {}, 'Bu cihazdaki kayıtların hesabına bağlanır. E-posta istemiyoruz: şifreni unutursan, kasanın açık olduğu bir cihazdan yenisini belirlersin.'),
    mod === 'giris' && canli().length > 0 && h('p', {}, 'Bu cihazdaki kayıtlar hesabındaki kasaya eklenir.'),
    h('div', {}, h('label', { htmlFor: 'uAd' }, 'Kullanıcı adı'), ad),
    h('div', {}, h('label', { htmlFor: 'uSifre' }, yeniMi ? 'Yeni şifre, en az 8 karakter' : 'Şifre'), sifre),
    hata,
    h('div', { className: 'dugmeler' }, dugme,
      mod === 'giris' && h('button', { type: 'button', className: 'metin', onclick: () => girisPenceresi('uye') }, 'Hesabın yoksa üye ol'),
      mod === 'uye' && h('button', { type: 'button', className: 'metin', onclick: () => girisPenceresi() }, 'Hesabın varsa giriş yap'))));
  (mod === 'yenile' ? sifre : ad).focus();
}
function cihaziBosalt() {
  clearTimeout(zaman);
  ogeler = {}; anahtar = null; surum = 0; kirli = false; uye = null;
  sakla(); ciz(); $('esitleme').textContent = '';
  if (pencere.open) pencere.close();
}
async function cik() {
  if (!await esitle()) return bildir('Son kayıtların henüz yedeklenmedi. Bağlantın gelince çıkış yap.');
  cihaziBosalt(); bildir('Çıkış yaptın. Kasan hesabında duruyor.');
}

const kasaLinki = () => location.origin + '/#kasa=' + anahtar;
function kasaPenceresi() {
  const dosya = h('input', { type: 'file', accept: '.json', hidden: true, onchange: async () => {
    try {
      const gelen = JSON.parse(await dosya.files[0].text()).map(temizle).filter(Boolean);
      const yeni = gelen.filter(x => !ogeler[x.id] || ogeler[x.id].silindi);
      if (yeni.length) yaz(...yeni);
      bildir(yeni.length + ' kayıt geri yüklendi.'); pencere.close();
    } catch { bildir('Bu dosya bir Skill Kasası yedeği değil.'); }
  } });
  const indir = () => {
    const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(canli(), null, 1)], { type: 'application/json' })), download: 'skill-kasasi.json' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const listeler = h('ul', { className: 'satirlar' });
  const listeBolumu = h('div', { className: 'yigin', hidden: true }, h('h3', {}, 'Paylaştığın listeler'), listeler);
  if (anahtar) rpc('skil_listelerim', { anahtar }).then(l => {
    listeBolumu.hidden = !l.length;
    listeler.replaceChildren(...l.map(p => {
      const li = h('li', {}, dis('/#liste=' + p.id, `${p.baslik} (${p.adet})`), h('button', { type: 'button', className: 'metin tehlike', onclick: async () => {
        try { await rpc('skil_paylasim_sil', { anahtar, liste: p.id }); li.remove(); bildir('Paylaşım kaldırıldı.'); } catch { bildir('Kaldırılamadı. Bağlantını kontrol et.'); }
      } }, 'Paylaşımı kaldır'));
      return li;
    }));
  }).catch(() => {});
  ac(uye ? '@' + uye : 'Kasam',
    uye ? h('div', { className: 'dugmeler' }, h('button', { type: 'button', className: 'ikincil', onclick: () => girisPenceresi('yenile') }, 'Şifreyi değiştir'), h('button', { type: 'button', className: 'ikincil', onclick: cik }, 'Bu cihazdan çık'))
      : h('div', { className: 'yigin' }, h('p', {}, 'Üye olursan kasana her cihazdan kullanıcı adı ve şifrenle girersin.'), h('div', { className: 'dugmeler' }, h('button', { type: 'button', className: 'birincil', onclick: () => girisPenceresi('uye') }, 'Üye ol'), h('button', { type: 'button', className: 'metin', onclick: () => girisPenceresi() }, 'Giriş yap'))),
    anahtar && h('div', { className: 'yigin' }, h('h3', {}, 'Kasa linkin'),
      h('p', {}, uye ? 'Şifreni unutursan kasanı bu linkle açarsın. Bir yere kaydet.' : 'Üye olmadan başka cihazda açmak için bu linki kullan. Kendine gönderip sakla: tarayıcı verilerin silinirse kasana bununla dönersin.'),
      h('p', { className: 'ikinci' }, 'Kimseyle paylaşma, linki bilen kasanı değiştirebilir.'),
      h('button', { type: 'button', className: 'ikincil', onclick: () => kopyala(kasaLinki(), 'Kasa linkin') }, 'Kasa linkini kopyala')),
    listeBolumu,
    h('div', { className: 'yigin' }, h('h3', {}, 'Yedek dosyası'), h('div', { className: 'dugmeler' },
      canli().length > 0 && h('button', { type: 'button', className: 'ikincil', onclick: indir }, 'Yedeği indir'),
      h('button', { type: 'button', className: 'ikincil', onclick: () => dosya.click() }, 'Yedekten yükle'), dosya)),
    anahtar && h('details', {}, h('summary', { className: 'tehlike' }, 'Kasayı sil'), h('div', { className: 'yigin' },
      h('p', {}, (uye ? 'Hesabın, tüm' : 'Tüm') + ' kayıtların ve paylaştığın listeler buluttan ve bu cihazdan kalıcı olarak silinir.'),
      h('button', { type: 'button', className: 'ikincil tehlike', onclick: async () => {
        clearTimeout(zaman); await calisan;
        try { await rpc('skil_kasa_sil', { anahtar }); } catch { return bildir('Silinemedi. Bağlantını kontrol et.'); }
        cihaziBosalt(); bildir('Kasa silindi.');
      } }, 'Kalıcı olarak sil'))));
}

function paylasPenceresi() {
  const secilen = suzulmus();
  const ad = h('input', { id: 'pAd', maxLength: 80, required: true, value: suz.etiket ? suz.etiket + ' skill\'leri' : '', placeholder: 'Tasarım için kullandığım skill\'ler' });
  const dugme = h('button', { className: 'birincil' }, 'Link oluştur');
  ac(`${secilen.length} kaydı paylaş`, h('form', { className: 'dizi', onsubmit: async e => {
    e.preventDefault(); dugme.disabled = true;
    try {
      if (!await esitle()) throw new Error();
      const id = await rpc('skil_paylas', { anahtar, ad: ad.value, icerik: secilen.map(({ not, durum, g, eklendi, ...x }) => x) });
      const link = location.origin + '/#liste=' + id;
      ac('Liste hazır', komutKutusu(link), h('p', { className: 'ikinci' }, 'Liste şu anki hâliyle paylaşıldı. İstediğin zaman Kasam bölümünden kaldırabilirsin.'));
    } catch (hata) { bildir(/20 liste/.test(hata.message) ? 'En fazla 20 liste paylaşabilirsin. Kasam bölümünden birini kaldır.' : 'Liste oluşturulamadı. Bağlantını kontrol edip tekrar dene.'); dugme.disabled = false; }
  } }, h('p', {}, 'Linki olan herkes listeyi görebilir ve kendi kasasına ekleyebilir. Notların paylaşılmaz, videolarının linkleri paylaşılır.'),
    h('div', {}, h('label', { htmlFor: 'pAd' }, 'Listenin adı'), ad), h('div', { className: 'dugmeler' }, dugme)));
}

async function listeGoster(id) {
  const g = $('listeGorunumu');
  $('kasaGorunumu').hidden = $('kasaOnu').hidden = true; g.hidden = false;
  g.replaceChildren(h('p', {}, 'Liste açılıyor'));
  const geri = h('a', { href: '/#' }, 'Kendi kasana git');
  try {
    const l = await rpc('skil_liste', { liste: id });
    if (!l) return g.replaceChildren(h('div', { className: 'liste-bas' }, h('h1', {}, 'Bu liste artık yok.'), h('p', {}, 'Paylaşan kişi kaldırmış olabilir. ', geri)));
    const kayitlar = l.ogeler.map(temizle).filter(Boolean);
    g.replaceChildren(h('div', { className: 'liste-bas' }, h('h1', {}, l.baslik), h('p', {}, `${kayitlar.length} kayıtlık paylaşılan liste. `, geri), h('button', { type: 'button', className: 'birincil', onclick: () => {
        const n = kayitlar.filter(x => koy({ ...x, not: '', durum: 'denenecek', eklendi: Date.now() })).length;
        location.hash = ''; bildir(n ? n + ' kayıt kasana eklendi.' : 'Hepsi zaten kasandaydı.');
      } }, 'Hepsini kasama ekle')), h('div', { className: 'raf' }, kayitlar.map(x => kart(x))));
  } catch { g.replaceChildren(h('div', { className: 'liste-bas' }, h('h1', {}, 'Liste açılamadı.'), h('p', {}, 'Bağlantını kontrol edip sayfayı yenile. ', geri))); }
}

// Bu cihazı verilen kasaya bağlar. Hedef kasanın notu ve durumu korunur, buradakiler üstüne eklenir.
async function kasayaGir(yeni, ad = null) {
  let uzak;
  try {
    [uzak, ad] = await Promise.all([rpc('skil_oku', { anahtar: yeni }), ad || rpc('skil_uyeligim', { anahtar: yeni })]);
  } catch { bildir('Kasa açılamadı. Bağlantını kontrol edip tekrar dene.'); return false; }
  if (!uzak) { bildir('Bu linke ait bir kasa yok. Link eksik kopyalanmış ya da kasa silinmiş olabilir.'); return false; }
  const buradakiler = yeni === anahtar ? [] : canli();
  clearTimeout(zaman);
  ogeler = yeni === anahtar ? birlestir(ogeler, uzak.veri.ogeler) : uzak.veri.ogeler;
  kirli = yeni === anahtar && kirli;
  anahtar = yeni; surum = uzak.surum; uye = ad;
  buradakiler.forEach(koy);
  sakla(); ciz(); if (pencere.open) pencere.close();
  esitle();
  return true;
}
function kasayaGec(yeni) {
  history.replaceState(null, '', '/');
  if (yeni === anahtar) return;
  const gec = async () => { if (await kasayaGir(yeni)) bildir('Kasan açıldı.'); };
  const n = canli().length;
  if (!n) return gec();
  ac('Başka bir kasa linki açtın', h('p', {}, `Bu cihazda ${n} kayıtlık başka bir kasa var. Link sana ait değilse vazgeç: birleştirirsen kayıtların o kasanın sahibine de görünür.`),
    h('div', { className: 'dugmeler' }, h('button', { type: 'button', className: 'birincil', onclick: gec }, 'Benim, birleştir'),
      h('button', { type: 'button', className: 'ikincil', onclick: () => pencere.close() }, 'Vazgeç')));
}

function yonlendir() {
  const m = location.hash.match(/^#(kasa|liste)=([\w-]+)$/);
  if (m?.[1] === 'liste') return listeGoster(m[2]);
  $('listeGorunumu').hidden = true; $('kasaGorunumu').hidden = $('kasaOnu').hidden = false;
  if (m && m[2].length === 32) kasayaGec(m[2]);
}

// ---------- Başlat ----------
const girdi = $('girdi');
const boyutla = () => { girdi.style.height = 'auto'; girdi.style.height = girdi.scrollHeight + 2 + 'px'; };
girdi.addEventListener('input', boyutla);
girdi.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('ekle').requestSubmit(); } });
let mesgul = false;
$('ekle').addEventListener('submit', async e => {
  e.preventDefault();
  if (mesgul) return;
  if (!girdi.value.trim()) return girdi.focus();
  mesgul = true; $('kaydet').disabled = true; $('kaydet').textContent = 'Ekleniyor';
  try { if (await ekle(girdi.value)) { girdi.value = ''; boyutla(); } }
  finally { mesgul = false; $('kaydet').disabled = false; $('kaydet').textContent = 'Kasaya ekle'; }
});
$('ara').addEventListener('input', e => { suz.ara = e.target.value; ciz(); });
$('kasaAc').onclick = kasaPenceresi;
$('paylas').onclick = paylasPenceresi;
$('girisAc').onclick = () => girisPenceresi();
$('oneriler').replaceChildren(...[
  ['anthropics/skills', 'Anthropic\'in resmî skill koleksiyonu.'],
  ['obra/superpowers', 'Yazılım geliştirme yöntemi ve skill seti.'],
  ['vercel-labs/agent-skills', 'Vercel\'in resmî skill koleksiyonu.'],
  ['supabase/agent-skills', 'Supabase ile çalışan ajanlar için skill\'ler.']
].map(([r, ne]) => h('article', { className: 'kaset k-gh' }, h('div', { className: 'serit' }, 'GitHub'),
  h('div', { className: 'etiket' }, h('h3', {}, r), h('p', { className: 'kirp' }, ne)),
  h('div', { className: 'islem' }, h('button', { type: 'button', className: 'metin', 'aria-label': r + ' ekle', onclick: () => { girdi.value = r; $('ekle').requestSubmit(); } }, 'Rafa koy')))));

ciz(); yonlendir(); esitle();
addEventListener('hashchange', yonlendir);
document.addEventListener('visibilitychange', () => { if (!document.hidden) esitle(); });
addEventListener('online', esitle);

// Telefonun paylaş menüsünden gelen içerik
const q = new URLSearchParams(location.search);
const gelen = [q.get('text'), q.get('url')].filter(Boolean).join('\n') || q.get('title') || '';
if (anahtar && !uye) rpc('skil_uyeligim', { anahtar }).then(ad => { if (ad) { uye = ad; sakla(); ciz(); } }).catch(() => {});
if (gelen) { history.replaceState(null, '', '/'); girdi.value = gelen; boyutla(); $('ekle').requestSubmit(); }
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('/sw.js');

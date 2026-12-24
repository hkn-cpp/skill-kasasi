// Şifre bu dosyadan dışarı çıkmaz. PBKDF2 ile iki anahtar türetilir:
// kanit sunucuya gider, kilit yalnızca burada kasa anahtarını şifreler ve açar.
const bayt = s => new TextEncoder().encode(s);
export const adDuzelt = s => s.trim().toLowerCase().replace(/^@/, '');
export const adUygun = s => /^[a-z0-9_]{3,20}$/.test(s);

export async function turet(ad, sifre) {
  const ham = await crypto.subtle.importKey('raw', bayt(sifre.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bayt('skill-kasasi:' + ad), iterations: 600000 }, ham, 512));
  return {
    kanit: [...b.slice(0, 32)].map(x => x.toString(16).padStart(2, '0')).join(''),
    kilit: await crypto.subtle.importKey('raw', b.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt'])
  };
}
export async function sar(anahtar, kilit) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kilit, bayt(anahtar)));
  return btoa(String.fromCharCode(...iv, ...c));
}
export async function cozAnahtar(sarili, kilit) {
  const b = Uint8Array.from(atob(sarili), c => c.charCodeAt(0));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, kilit, b.slice(12)));
}

# Skill Kasası

YouTube, Instagram ve GitHub'da gördüğün AI skill'lerini tek rafta toplar: https://skill-kasasi.vercel.app

## Çalıştırma

```
npm run dev    # http://localhost:4173
npm test
```

Bağımlılık yok. `public/` site, `api/` Vercel fonksiyonları, `supabase/migrations/` veritabanı şeması.

## İsteğe bağlı ortam değişkenleri (Vercel)

| Ad | Ne işe yarar |
|---|---|
| `YOUTUBE_API_KEY` | YouTube Data API v3. Videonun açıklamasındaki repoları bulur. Yoksa yalnızca başlık gelir. |
| `GITHUB_TOKEN` | Yalnızca herkese açık repoları okuyan token. Ortak ağlarda GitHub sınırı dolunca kullanılan yedeğin sınırını yükseltir. |

## Veri ve üyelik

- Kasa tarayıcıda durur ve Supabase'e yedeklenir. Tablolara doğrudan erişim yoktur; `skil_*` fonksiyonları 192 bitlik kasa anahtarı ister, sunucuda yalnızca anahtarın özeti durur.
- Şifre sunucuya gitmez. Tarayıcı şifreden iki anahtar türetir: biri giriş kanıtı, diğeri kasa anahtarını şifreler (`public/uyelik.js`).

## Yayın

`main` dalına yapılan her push Vercel'de kendiliğinden yayınlanır. Ortam değişkeni ekledikten sonra yeniden yayınlamak gerekir.

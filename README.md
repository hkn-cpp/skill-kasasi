<h1 align="center">Skill Kasası</h1>
<p align="center">YouTube, Instagram ve GitHub'da gördüğün AI skill'lerini tek rafta toplar.</p>
<p align="center"><a href="https://skill-kasasi.vercel.app"><b>skill-kasasi.vercel.app</b></a></p>

<p align="center"><a href="docs/demo.mp4"><img src="docs/demo.gif" width="720" alt="Tanıtım: YouTube linki yapıştırılıyor, açıklamadaki üç repo rafa ekleniyor, ardından GitHub ve Instagram kayıtları geliyor"></a></p>
<p align="center"><a href="docs/demo.mp4">Videoyu izle (MP4)</a></p>

## Ne yapar

- **YouTube:** Linki yapıştırırsın, videonun açıklamasındaki GitHub repolarını bulur.
- **GitHub:** Açıklamayı, yıldız sayısını, içindeki skill'leri ve kurulum komutunu getirir.
- **Instagram:** Linki saklar. Gönderinin açıklamasını da yapıştırırsan içindeki repoları bulur.
- **Raf:** Her kayıt bir kaset. Şeridin rengi onu nerede gördüğünü gösterir. Not, etiket, durum ve arama var.
- **Üyelik:** İsteğe bağlı. Kullanıcı adı ve şifreyle aynı raf her cihazda açılır, e-posta istenmez.
- **Paylaşım:** Rafını linkle paylaşabilirsin.

## Ekranlar

| Raf | Kayıt detayı |
|---|---|
| ![Raf ekranı](docs/raf.png) | ![Kayıt detayı ve kurulum komutları](docs/detay.png) |

| Giriş | Telefon |
|---|---|
| ![Boş kasa](docs/giris.png) | <img src="docs/mobil.png" width="260" alt="Telefonda raf"> |

Görseller ve video canlı sitede çekildi. Instagram linki örnektir.

## Çalıştırma

```
npm run dev    # http://localhost:4173
npm test
```

Bağımlılık yok.

| Yol | İçerik |
|---|---|
| `public/` | Site |
| `api/` | Vercel fonksiyonları (link önizleme, GitHub yedeği) |
| `supabase/migrations/` | Veritabanı şeması |
| `test/` | Birim testleri |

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

## Lisans

Kod [MIT](LICENSE) lisanslıdır. Lagari adı ve logosu lisansın dışındadır.

---

<p align="center">
  Tasarım ve yapım<br>
  <a href="https://lagari.tr">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/lagari-light.png">
      <img src="docs/lagari-dark.png" width="220" alt="Lagari Design Studio">
    </picture>
  </a>
</p>

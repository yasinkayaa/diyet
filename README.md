# FitPlan 15 — Beslenme, Market & Adım Takip

15 günlük sağlıklı beslenme ve 3 günlük evde direnç antrenmanı programını; **BİM, A101, ŞOK ve Migros** güncel fiyat karşılaştırmalı market listesi, telefon sensörlü adım takipçisi, kalori hesaplama aracı ve **Supabase** bulut senkronizasyonu ile bir araya getiren web uygulaması.

## Özellikler

- **15 Günlük Beslenme Planı:** Hem **Güncel Menü (1950–2100 kcal)** hem de **Standart Menü (1380–1450 kcal)** için gün gün 4 öğün, gramajlı malzeme listesi, yapılış adımları, su takibi ve öğün tamamlama.
- **Market Listesi ve En Ucuz Fiyat Karşılaştırması:** Seçili gün, haftalık, özel aralık veya tüm 15 gün için otomatik malzeme toplamı; BİM, A101, ŞOK ve Migros raf fiyatı karşılaştırması, en ekonomik karma sepet tasarruf hesabı ve satır içi raf fiyatı düzenleme.
- **Yürüyüş Hedefi ve Telefon Adım Entegrasyonu:**
  - Canlı telefon ivmeölçer adımsayarı (`DeviceMotionEvent`)
  - iPhone Kestirmeler (Apple Sağlık) & Android Health Connect URL senkronizasyonu (`?steps=8450&source=ios_health`)
  - Apple Health (`export.xml`), Google Fit (`.csv`) ve `.json` dışa aktarım dosyası içe aktarma
- **Kalori ve Makro Hesaplayıcı:** Mifflin-St Jeor BMR/TDEE hesabı, hedef kalori açığı, haftalık tahmini kilo kaybı ve günlük net kalori dengesi.
- **Evde Direnç Antrenmanı (A/B/C):** Isınma, soğuma, hareket kontrol listesi ve 12 haftalık ilerleme planı.
- **Supabase Bulut Senkronizasyonu + Yerel Mod:** Supabase yapılandırılmadan önce tarayıcı `localStorage` üzerinde anında çalışır; Supabase bağlandığında tüm cihazlar arasında Row Level Security (RLS) ile güvenle eşitlenir.

## Teknoloji Yığını

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons
- **Veritabanı & Kimlik Doğrulama:** Supabase (PostgreSQL + Row Level Security + Supabase Auth)

## Yerel Kurulum

```bash
git clone <repo-url>
cd fitplan-15
npm install
cp .env.example .env
npm run dev
```

Uygulama varsayılan olarak `http://localhost:3000` adresinde açılır.

## Supabase Kurulumu

1. [Supabase](https://supabase.com) üzerinden ücretsiz bir proje oluşturun.
2. **SQL Editor** ekranını açın ve bu repodaki [`supabase/schema.sql`](./supabase/schema.sql) dosyasının tamamını yapıştırıp çalıştırın.
   - Bu betik `user_profiles`, `daily_logs` ve `pantry_checks` tablolarını, doğrulama kısıtlarını (`CHECK`), otomatik `updated_at` tetikleyicilerini ve kullanıcı bazlı **Row Level Security (RLS)** kurallarını oluşturur.
3. **Project Settings → API** bölümünden **Project URL** ve **anon public key** bilgilerini `.env` dosyanıza ekleyin:

```env
VITE_SUPABASE_URL="https://PROJE-ID.supabase.co"
VITE_SUPABASE_ANON_KEY="eyJhbGciOi..."
```

4. *(İsteğe bağlı)* Google ile giriş kullanmak için Supabase Dashboard → **Authentication → Providers → Google** ayarını etkinleştirip sitenizin URL’sini **Redirect URLs** listesine ekleyin.

## GitHub ve Yayınlama (Vercel / Netlify)

- Repo GitHub’a gönderildiğinde `.github/workflows/ci.yml` her push/PR’da otomatik olarak `npm run lint` ve `npm run build` doğrulamasını çalıştırır.
- Vercel veya Netlify üzerinde dağıtırken ortam değişkenleri (`Environment Variables`) bölümüne `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` eklemeniz yeterlidir:
  - **Build Command:** `npm run build`
  - **Output Directory:** `dist`

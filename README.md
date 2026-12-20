# İngilizce Özel Ders Çalışma Defteri

5. ve 6. sınıf öğrencileri için sade, telefon ve iPad uyumlu etkileşimli İngilizce çalışma uygulaması + gizli öğretmen yönetim paneli.

## Özellikler

- **Öğrenci Ekranı (`/`):**
  - Hiçbir yönetim veya admin bağlantısı içermez.
  - Kelime kartları (İngilizce sesli dinleme ve "Kendini Test Et" modu).
  - Sade ve net konu özeti tabloları.
  - Dokunarak veya yazarak doldurulabilen boşluk doldurma alıştırmaları.
  - Çoktan seçmeli testler.
  - Sesli dinlenebilir okuma parçası, True/False ve anlama soruları.
  - Otomatik puanlama ve sonuçların öğretmene iletilmesi.

- **Öğretmen Paneli (`/ogretmen` veya `/admin`):**
  - Sunucu taraflı şifre korumalı (`httpOnly` oturum).
  - **Akıllı Ödev Oluşturucu (Gemini AI):** Kelime listesi veya dilbilgisi konusu yazıp tek tıkla 5–6. sınıf seviyesinde tüm alıştırmaları taslak olarak üretme.
  - **Görsel Editör ve JSON Modu:** Her kelimeyi, soruyu veya paragrafı düzenleme, taslak olarak saklama veya tek tıkla yayına alma.
  - **Öğrenci Sonuçları:** Öğrencinin puanlarını ve yanlış yaptığı soruları tek tek görme.

## Vercel Kurulumu (3 Dakika)

1. Vercel'de **Add New Project** → `CoskunerBerke/OzelDers` reposunu seç ve **Deploy** et.
2. **Veritabanı (Upstash Redis — Ücretsiz):**
   - Vercel projesinde **Storage → Browse Marketplace → Upstash Redis** seçip ücretsiz katmanla projene bağla.
   - `UPSTASH_REDIS_REST_URL` ve `UPSTASH_REDIS_REST_TOKEN` ortam değişkenleri otomatik eklenir.
3. **Ortam Değişkenleri (Project → Settings → Environment Variables):**
   - `ADMIN_PASSWORD`: Öğretmen paneline giriş için kendi belirlediğin şifre (tanımlamazsan varsayılan şifre `berke2026`).
   - `GEMINI_API_KEY`: [Google AI Studio](https://aistudio.google.com/apikey) üzerinden ücretsiz alacağın Gemini API anahtarı (panelden tek tıkla AI ödev üretimi için).
4. Değişkenleri ekledikten sonra **Deployments → Redeploy** yap.

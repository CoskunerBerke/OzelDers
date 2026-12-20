# İngilizce Özel Ders Çalışma Defteri

5. ve 6. sınıf öğrencileri için sade, telefon ve iPad uyumlu etkileşimli İngilizce çalışma uygulaması ve gizli öğretmen yönetim paneli.

## Özellikler

- **Öğrenci Ekranı (`/`):**
  - Hiçbir yönetim veya admin bağlantısı içermez.
  - Kelime kartları (İngilizce sesli dinleme ve "Kendini Test Et" modu).
  - Sade ve net konu özeti tabloları.
  - Dokunarak veya yazarak doldurulabilen boşluk doldurma alıştırmaları.
  - Çoktan seçmeli testler ve sesli okuma parçaları.
  - Otomatik puanlama ve sonuçların öğretmene iletilmesi.

- **Öğretmen Paneli (`/ogretmen` veya `/admin`):**
  - Sunucu taraflı şifre korumalı (`httpOnly` oturum).
  - Ödev ekleme, düzenleme, JSON içe/dışa aktarma, taslak/yayın kontrolü ve önizleme.
  - Öğrencinin puanlarını ve yanlış yaptığı soruları tek tek görme.
  - `src/lib/catalog.ts` dosyasına yeni üniteler eklenip GitHub'a gönderildiğinde otomatik olarak siteye ve veritabanına aktarılır.

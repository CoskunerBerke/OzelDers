import { HomeworkUnit } from "./types";

export const MATH_PERIMETER_UNIT: HomeworkUnit = {
  id: "mat-5-kare-dikdortgen-cevresi",
  title: "Karenin ve Dikdörtgenin Çevresi",
  subtitle: "Çevre formülleri, verilmeyen kenarı bulma, tel ve bahçe problemleri",
  topicTag: "Matematik · Geometri",
  language: "tr",
  published: true,
  createdAt: "2026-12-26T17:00:00.000Z",
  updatedAt: "2026-12-26T17:00:00.000Z",
  teacherNote:
    "Önce temel kavramları ve çevre formüllerini incele. İşlem yaparken tüm kenarları eklemeyi, birimleri (cm / m) kontrol etmeyi ve dikdörtgende çevreyi ikiye bölme kuralını unutma!",
  vocabulary: [
    {
      id: "vm-1",
      word: "Çevre (Ç)",
      meaning: "Bir şeklin etrafını saran tüm kenar uzunluklarının toplamıdır.",
      example: "Kenarları 5 cm olan karenin çevresi: 5 + 5 + 5 + 5 = 20 cm",
    },
    {
      id: "vm-2",
      word: "Kare",
      meaning: "4 kenarı birbirine eşit ve 4 açısı dik (90°) olan dörtgendir.",
      example: "Bir kenarı a ise çevresi: Ç = 4 × a",
      note: "Çevresi verilen karenin bir kenarı: a = Ç ÷ 4",
    },
    {
      id: "vm-3",
      word: "Dikdörtgen",
      meaning: "Karşılıklı kenarları birbirine eşit ve 4 açısı dik olan dörtgendir.",
      example: "Uzun kenar u, kısa kenar k ise: Ç = 2 × (u + k)",
      note: "2 uzun + 2 kısa kenarın toplamına eşittir.",
    },
    {
      id: "vm-4",
      word: "Yarı Çevre (u + k)",
      meaning: "Dikdörtgenin 1 uzun kenarı ile 1 kısa kenarının toplamıdır.",
      example: "Çevresi 30 cm olan dikdörtgende u + k = 30 ÷ 2 = 15 cm",
      note: "Verilmeyen kenarı bulmanın en hızlı yolu!",
    },
    {
      id: "vm-5",
      word: "Tel / Çit / Tur Problemi",
      meaning: "Bir bahçenin etrafına 1 sıra tel çekmek, 1 çevre uzunluğu demektir.",
      example: "3 sıra tel çekilirse: 3 × Çevre hesaplanır.",
    },
    {
      id: "vm-6",
      word: "Ortak Kenar Kuralı",
      meaning: "İki şekil yan yana birleştirilince içte kalan ortak kenar çevreye sayılmaz.",
      example: "Kenarı 5 cm olan 2 kare birleşirse çevre 40 cm değil, 30 cm olur.",
      note: "Sadece en dışta kalan kenarları toplarız.",
    },
  ],
  wordBankForBlanks: ["36", "12", "40", "9", "64", "2"],
  grammar: [
    {
      id: "gm-1",
      title: "Karenin Çevresi ve Bir Kenarını Bulma",
      summary:
        "Karenin 4 kenarı da birbirine eşittir. Çevresini bulmak için bir kenar uzunluğunu 4 ile çarparız. Çevresi verilip bir kenarı sorulursa çevreyi 4'e böleriz.",
      formula: "Çevre = 4 × a   •   Bir kenar (a) = Çevre ÷ 4",
      table: {
        headers: ["Ne Verildi?", "Hangi İşlem Yapılır?", "Sonuç"],
        rows: [
          ["Bir kenar a = 7 cm", "4 ile çarp: 4 × 7", "Çevre = 28 cm"],
          ["Bir kenar a = 15 m", "4 ile çarp: 4 × 15", "Çevre = 60 m"],
          ["Çevre Ç = 36 cm", "4'e böl: 36 ÷ 4", "Bir kenar = 9 cm"],
          ["Çevre Ç = 100 m", "4'e böl: 100 ÷ 4", "Bir kenar = 25 m"],
        ],
      },
      examples: [
        {
          en: "Bir kenarı 13 cm olan karenin çevresi kaç cm'dir?",
          tr: "Ç = 4 × 13 = 52 cm.",
        },
        {
          en: "Çevresi 72 m olan kare arsanın bir kenarı kaç metredir?",
          tr: "a = 72 ÷ 4 = 18 m.",
        },
        {
          en: "Bir kenarı 8 m olan kare bahçenin etrafına 3 sıra tel çekilirse kaç m tel gerekir?",
          tr: "1 çevre = 4 × 8 = 32 m → 3 sıra tel = 3 × 32 = 96 m.",
        },
      ],
      tip: "Dikkat: Çevresi verilen karenin bir kenarını bulurken 2'ye değil, mutlaka 4'e böl!",
    },
    {
      id: "gm-2",
      title: "Dikdörtgenin Çevresi ve Verilmeyen Kenarı Bulma",
      summary:
        "Dikdörtgenin 2 uzun, 2 kısa kenarı vardır. Çevresini bulmak için uzun kenar ile kısa kenarı toplayıp 2 ile çarparız. Çevre verilip kenarlardan biri sorulursa önce çevreyi 2'ye bölüp yarı çevreyi (u + k) buluruz.",
      formula: "Çevre = 2 × (Uzun + Kısa)   •   Uzun + Kısa = Çevre ÷ 2",
      table: {
        headers: ["Verilen Bilgiler", "Adım Adım İşlem", "Sonuç"],
        rows: [
          ["Uzun = 12 cm, Kısa = 5 cm", "12 + 5 = 17, sonra 17 × 2", "Çevre = 34 cm"],
          ["Uzun = 20 m, Kısa = 8 m", "20 + 8 = 28, sonra 28 × 2", "Çevre = 56 m"],
          ["Çevre = 40 cm, Uzun = 13 cm", "40 ÷ 2 = 20, sonra 20 − 13", "Kısa kenar = 7 cm"],
          ["Çevre = 50 m, Kısa = 9 m", "50 ÷ 2 = 25, sonra 25 − 9", "Uzun kenar = 16 m"],
        ],
      },
      examples: [
        {
          en: "Uzun kenarı 18 cm, kısa kenarı 7 cm olan dikdörtgenin çevresi:",
          tr: "18 + 7 = 25 → 2 × 25 = 50 cm.",
        },
        {
          en: "Çevresi 46 cm, kısa kenarı 9 cm olan dikdörtgenin uzun kenarı:",
          tr: "Yarı çevre = 46 ÷ 2 = 23 cm → Uzun kenar = 23 − 9 = 14 cm.",
        },
      ],
      tip: "Altın Kural: Dikdörtgende çevre verilip bir kenar sorulduğunda, çevreden direkt kenarı çıkarma! Önce Çevre ÷ 2 yap, sonra verilen kenarı çıkar.",
    },
    {
      id: "gm-3",
      title: "Birleştirilmiş Şekiller ve Tel / Tur Problemleri",
      summary:
        "İki kare yan yana yapıştırıldığında ortadaki ortak kenar şeklin içinde kalır ve çevreye dahil edilmez. Aynı uzunluktaki bir tel bozulup başka bir şekle çevrildiğinde iki şeklin çevresi birbirine eşit olur.",
      formula: "Çok sıralı tel = Sıra sayısı × Çevre   •   Aynı tel = Eşit çevre",
      examples: [
        {
          en: "Kenarı 5 cm olan 2 eş kare yan yana birleştirilince oluşan dikdörtgenin çevresi:",
          tr: "Yeni uzun kenar = 5 + 5 = 10 cm, kısa kenar = 5 cm → 2 × (10 + 5) = 30 cm.",
        },
        {
          en: "Uzunluğu 40 cm olan telden önce kare, sonra uzun kenarı 12 cm olan dikdörtgen yapılırsa:",
          tr: "Karenin kenarı 40 ÷ 4 = 10 cm; dikdörtgenin kısa kenarı (40 ÷ 2) − 12 = 8 cm olur.",
        },
      ],
      tip: "İpucu: Soru kökünde 'kaç sıra tel', 'kaç tur koştu' gibi ifadelere mutlaka dikkat et; sonucu tur veya sıra sayısıyla çarpmayı unutma.",
    },
  ],
  fillBlanks: [
    {
      id: "fb-m1",
      sentence: "Bir kenarı 9 cm olan karenin çevresi ___ cm'dir.",
      hint: "Ç = 4 × a",
      answers: ["36|36 cm|36cm"],
      explanation: "Karenin 4 eşit kenarı vardır: 4 × 9 = 36 cm.",
    },
    {
      id: "fb-m2",
      sentence: "Çevresi 48 cm olan karenin bir kenarı ___ cm'dir.",
      hint: "a = Ç ÷ 4",
      answers: ["12|12 cm|12cm"],
      explanation: "Çevreyi 4'e böleriz: 48 ÷ 4 = 12 cm.",
    },
    {
      id: "fb-m3",
      sentence: "Uzun kenarı 14 cm, kısa kenarı 6 cm olan dikdörtgenin çevresi ___ cm'dir.",
      hint: "Ç = 2 × (u + k)",
      answers: ["40|40 cm|40cm"],
      explanation: "Önce topla: 14 + 6 = 20. Sonra 2 ile çarp: 2 × 20 = 40 cm.",
    },
    {
      id: "fb-m4",
      sentence: "Çevresi 50 cm olan dikdörtgenin uzun kenarı 16 cm ise kısa kenarı ___ cm'dir.",
      hint: "Önce 50 ÷ 2 yap",
      answers: ["9|9 cm|9cm"],
      explanation: "Yarı çevre = 50 ÷ 2 = 25 cm. Kısa kenar = 25 − 16 = 9 cm.",
    },
    {
      id: "fb-m5",
      sentence: "Bir kenarı 8 m olan kare bahçenin etrafına 2 sıra tel çekmek için ___ m tel gerekir.",
      hint: "1 çevreyi bul, sonra 2 ile çarp",
      answers: ["64|64 m|64m"],
      explanation: "1 çevre = 4 × 8 = 32 m. 2 sıra tel için 2 × 32 = 64 m gerekir.",
    },
    {
      id: "fb-m6",
      sentence: "Dikdörtgenin çevresini bulmak için uzun kenar ile kısa kenar toplanır ve ___ ile çarpılır.",
      hint: "formül kuralı",
      answers: ["2|iki"],
      explanation: "Dikdörtgende 2 uzun ve 2 kısa kenar olduğu için (u + k) toplamı 2 ile çarpılır.",
    },
  ],
  multipleChoice: [
    {
      id: "mc-m1",
      question: "Bir kenar uzunluğu 17 cm olan karenin çevresi kaç santimetredir?",
      options: ["34 cm", "51 cm", "68 cm", "72 cm"],
      correctIndex: 2,
      explanation: "Karenin çevresi = 4 × 17 = 68 cm'dir.",
    },
    {
      id: "mc-m2",
      question: "Çevresi 84 m olan kare şeklindeki bir oyun parkının bir kenarı kaç metredir?",
      options: ["19 m", "21 m", "24 m", "42 m"],
      correctIndex: 1,
      explanation: "Karenin bir kenarı = 84 ÷ 4 = 21 metredir.",
    },
    {
      id: "mc-m3",
      question:
        "Kısa kenarı 11 cm, uzun kenarı kısa kenarından 7 cm fazla olan dikdörtgenin çevresi kaç cm'dir?",
      options: ["29 cm", "44 cm", "58 cm", "62 cm"],
      correctIndex: 2,
      explanation: "Uzun kenar = 11 + 7 = 18 cm. Çevre = 2 × (18 + 11) = 2 × 29 = 58 cm.",
    },
    {
      id: "mc-m4",
      question: "Çevresi 64 cm olan bir dikdörtgenin kısa kenarı 12 cm ise uzun kenarı kaç cm'dir?",
      options: ["18 cm", "20 cm", "22 cm", "52 cm"],
      correctIndex: 1,
      explanation: "Yarı çevre = 64 ÷ 2 = 32 cm. Uzun kenar = 32 − 12 = 20 cm.",
    },
    {
      id: "mc-m5",
      question:
        "Uzun kenarı 25 m, kısa kenarı 15 m olan dikdörtgen bahçenin etrafında 3 tam tur koşan Bulut toplam kaç metre koşmuştur?",
      options: ["80 m", "120 m", "200 m", "240 m"],
      correctIndex: 3,
      explanation: "1 tur (çevre) = 2 × (25 + 15) = 80 m. 3 tur = 3 × 80 = 240 m.",
    },
    {
      id: "mc-m6",
      question:
        "Kenar uzunluğu 6 cm olan iki eş kare yan yana birleştiriliyor. Oluşan yeni dikdörtgenin çevresi kaç cm olur?",
      options: ["24 cm", "30 cm", "36 cm", "48 cm"],
      correctIndex: 2,
      explanation:
        "İki kare birleşince uzun kenar 6 + 6 = 12 cm, kısa kenar 6 cm olur. Çevre = 2 × (12 + 6) = 36 cm.",
    },
    {
      id: "mc-m7",
      question:
        "Çevresi 36 cm olan karenin bir kenarı ile, çevresi 28 cm ve kısa kenarı 5 cm olan dikdörtgenin uzun kenarının toplamı kaç cm'dir?",
      options: ["14 cm", "16 cm", "18 cm", "20 cm"],
      correctIndex: 2,
      explanation:
        "Karenin kenarı = 36 ÷ 4 = 9 cm. Dikdörtgenin uzun kenarı = (28 ÷ 2) − 5 = 9 cm. Toplam = 9 + 9 = 18 cm.",
    },
    {
      id: "mc-m8",
      question:
        "Uzunluğu 60 cm olan bir telin tamamıyla kare yapılıyor. Aynı tel bozulup uzun kenarı 18 cm olan dikdörtgen yapılırsa, dikdörtgenin kısa kenarı karenin bir kenarından kaç cm kısadır?",
      options: ["2 cm", "3 cm", "4 cm", "6 cm"],
      correctIndex: 1,
      explanation:
        "Karenin kenarı = 60 ÷ 4 = 15 cm. Dikdörtgenin kısa kenarı = (60 ÷ 2) − 18 = 12 cm. Fark = 15 − 12 = 3 cm.",
    },
  ],
  reading: {
    id: "read-mat-1",
    title: "Okul Bahçesine Çit Çekiyoruz!",
    text: "Okulumuzda iki küçük hobi bahçesi var. Birinci bahçe kare şeklindedir ve bir kenarı 10 metredir. İkinci bahçe ise dikdörtgen şeklindedir; uzun kenarı 14 metre, kısa kenarı 6 metredir. Okul müdürü, iki bahçenin de etrafına birer sıra koruyucu çit çektirmek istiyor. Ayrıca kare bahçenin etrafını süslemek için her köşesine 1 adet çiçek saksısı koyacaktır.",
    vocabularyHelp: [
      { word: "1 sıra çit", meaning: "şeklin 1 çevre uzunluğu" },
      { word: "köşe", meaning: "iki kenarın birleştiği nokta (karede 4 köşe vardır)" },
    ],
    trueFalse: [
      {
        id: "tf-m1",
        statement: "Kare bahçenin çevresi 40 metredir.",
        answer: true,
        explanation: "Bir kenarı 10 m olan karenin çevresi 4 × 10 = 40 metredir.",
      },
      {
        id: "tf-m2",
        statement: "Dikdörtgen bahçenin çevresi, kare bahçenin çevresinden daha uzundur.",
        answer: false,
        explanation:
          "Dikdörtgen bahçenin çevresi 2 × (14 + 6) = 40 metredir; iki bahçenin çevresi birbirine eşittir!",
      },
      {
        id: "tf-m3",
        statement: "Kare bahçenin köşelerine toplam 4 adet çiçek saksısı konacaktır.",
        answer: true,
        explanation: "Karenin 4 köşesi olduğu için her köşeye 1 saksı → toplam 4 saksı konur.",
      },
    ],
    questions: [
      {
        id: "rq-m1",
        question:
          "İki bahçenin de etrafına birer sıra çit çekmek için toplam kaç metre çit gerekir?",
        options: ["40 metre", "60 metre", "80 metre", "100 metre"],
        correctIndex: 2,
      },
      {
        id: "rq-m2",
        question:
          "Dikdörtgen bahçenin etrafına 2 sıra çit çekilseydi kaç metre çit gerekirdi? (Sadece sayı yazabilirsin)",
        sampleAnswer: "80 metre",
        acceptedKeywords: ["80", "80 m", "80m", "80 metre"],
      },
    ],
  },
};

export const BIO_LIVING_THINGS_UNIT: HomeworkUnit = {
  id: "fen-5-canlilar-dunyasi",
  title: "5. Sınıf Biyoloji: Canlılar Dünyası",
  subtitle: "Mikroskobik canlılar, mantarlar, bitkiler ve hayvanların sınıflandırılması",
  topicTag: "Fen Bilimleri · Biyoloji",
  language: "tr",
  published: true,
  createdAt: "2026-12-26T17:05:00.000Z",
  updatedAt: "2026-12-26T17:05:00.000Z",
  teacherNote:
    "5. sınıf Fen Bilimleri'nin en temel biyoloji konusu olan Canlılar Dünyası'nı 4 ana grupta öğreneceğiz. Önce temel kavramlara ve tablolara göz at, özellikle sınav tuzaklarına dikkat ederek soruları çöz!",
  vocabulary: [
    {
      id: "vb-1",
      word: "Mikroskobik Canlılar",
      meaning: "Çıplak gözle görülemeyen, sadece mikroskopla incelenebilen canlılardır.",
      example: "Bakteri, amip, öglena ve terliksi hayvan (paramesyum).",
      note: "Hem yararlı (yoğurt mayalayan) hem zararlı (hastalık yapan) türleri vardır.",
    },
    {
      id: "vb-2",
      word: "Mantarlar",
      meaning: "Kendi besinini üretemeyen, nemli ve ılık ortamlarda yaşayan canlı grubudur.",
      example: "Şapkalı mantar, maya mantarı, küf mantarı ve parazit mantar.",
      note: "Çok önemli: Mantarlar BİTKİ DEĞİLDİR!",
    },
    {
      id: "vb-3",
      word: "Fotosentez",
      meaning: "Bitkilerin güneş ışığı, su ve karbondioksit kullanarak kendi besinini üretmesidir.",
      example: "Yeşil yapraklar gündüz güneş ışığı varken fotosentez yapar ve oksijen üretir.",
    },
    {
      id: "vb-4",
      word: "Çiçekli Bitkiler",
      meaning: "Kök, gövde, yaprak ve çiçekten oluşan gelişmiş bitkilerdir.",
      example: "Papatya, gül, elma ağacı, fasulye, domates, buğday.",
    },
    {
      id: "vb-5",
      word: "Çiçeksiz Bitkiler",
      meaning: "Çiçeği ve tohumu olmayan, genellikle nemli yerlerde yaşayan bitkilerdir.",
      example: "Kara yosunu, eğrelti otu, ciğer otu, at kuyruğu.",
      note: "Çiçeksiz olsalar da yeşil kısımlarıyla kendi besinlerini üretirler!",
    },
    {
      id: "vb-6",
      word: "Omurgalı Hayvanlar",
      meaning: "Vücutlarının içinde kemik veya kıkırdaktan oluşan omurga bulunan hayvanlardır.",
      example: "Balıklar, kurbağalar, sürüngenler, kuşlar ve memeliler.",
    },
    {
      id: "vb-7",
      word: "Omurgasız Hayvanlar",
      meaning: "Vücutlarında kemik veya kıkırdaktan oluşan bir omurga bulunmayan hayvanlardır.",
      example: "Kelebek, arı, solucan, salyangoz, ahtapot, örümcek, deniz yıldızı.",
    },
    {
      id: "vb-8",
      word: "Memeliler",
      meaning: "Doğurarak çoğalan ve yavrularını sütle besleyen omurgalı hayvan grubudur.",
      example: "İnsan, kedi, inek, yarasa, yunus ve balina.",
      note: "Yarasa uçan, yunus ve balina suda yaşayan memelilerdir!",
    },
  ],
  wordBankForBlanks: [
    "fotosentez",
    "maya",
    "kök",
    "memeliler",
    "mikroskobik",
    "omurgasız",
  ],
  grammar: [
    {
      id: "gb-1",
      title: "Mikroskobik Canlılar ve Mantarlar",
      summary:
        "Bilim insanları doğadaki tüm canlıları benzerliklerine göre 4 ana grupta inceler: Mikroskobik Canlılar, Mantarlar, Bitkiler ve Hayvanlar.",
      formula: "Canlılar = Mikroskobik Canlılar  +  Mantarlar  +  Bitkiler  +  Hayvanlar",
      table: {
        headers: ["Mantar Çeşidi", "Temel Özelliği", "Günlük Hayattan Örnek"],
        rows: [
          ["Maya Mantarı", "Gözle görülmez, mayalanmayı sağlar", "Ekmek ve poğaça hamurunun kabarması"],
          ["Küf Mantarı", "Açıkta kalan besinleri çürütür", "Ekmek ve limon küfü (bazıları ilaç yapımında kullanılır)"],
          ["Şapkalı Mantar", "Kültür mantarı yenir; doğadakiler zehirli olabilir", "Kültür mantarı (vitamin ve protein kaynağı)"],
          ["Parazit Mantar", "Canlıların üzerinde yaşayıp hastalık yapar", "Ayak mantarı, saçkıran, bebeklerde pamukçuk"],
        ],
      },
      examples: [
        {
          en: "Sütten yoğurt ve peynir yapılması",
          tr: "Yararlı bakteriler (mikroskobik canlılar) sayesinde gerçekleşir.",
        },
        {
          en: "Hamurun kabarması",
          tr: "Maya mantarları sayesinde gerçekleşir.",
        },
        {
          en: "Diş çürümesi ve verem hastalığı",
          tr: "Zararlı bakterilerin yol açtığı durumlara örnektir.",
        },
      ],
      tip: "Sınav Tuzağı: Mantarlar toprağa bağlı yaşasalar bile fotosentez yapamaz, yani kendi besinini üretemez. Bu yüzden mantarlar kesinlikle BİTKİ DEĞİLDİR!",
    },
    {
      id: "gb-2",
      title: "Bitkiler (Çiçekli ve Çiçeksiz Bitkiler)",
      summary:
        "Bitkiler güneş ışığı kullanarak fotosentez yapar, kendi besinini üretir ve havaya oksijen verir. Çiçekli ve çiçeksiz olmak üzere iki gruba ayrılır.",
      formula: "Çiçekli Bitkinin 4 Temel Kısmı: Kök  →  Gövde  →  Yaprak  →  Çiçek",
      table: {
        headers: ["Bitkinin Kısmı", "Temel Görevi"],
        rows: [
          ["Kök", "Bitkiyi toprağa bağlar; topraktan su ve mineralleri emer."],
          ["Gövde", "Bitkiyi dik tutar; su ve besinleri kök ile yapraklar arasında taşır."],
          ["Yaprak", "Fotosentez (besin üretimi), solunum ve terleme yapar."],
          ["Çiçek", "Bitkinin üreme organıdır; tohum ve meyve oluşumunu sağlar."],
        ],
      },
      examples: [
        {
          en: "Çiçekli bitkiler:",
          tr: "Gül, papatya, elma ağacı, fasulye, domates, mısır.",
        },
        {
          en: "Çiçeksiz bitkiler:",
          tr: "Kara yosunu, eğrelti otu, ciğer otu, at kuyruğu.",
        },
      ],
      tip: "Dikkat: Çiçeksiz bitkilerin de yeşil kısımları vardır ve kendi besinlerini fotosentez ile üretebilirler.",
    },
    {
      id: "gb-3",
      title: "Hayvanlar (Omurgalı ve Omurgasız Hayvanlar)",
      summary:
        "Hayvanlar kendi besinini üretemez, dışarıdan hazır alır ve aktif hareket edebilir. Vücudunda omurga bulunanlar omurgalı (5 grup), bulunmayanlar omurgasız hayvanlardır.",
      formula: "Omurgalılar (5 Grup): Balıklar · Kurbağalar · Sürüngenler · Kuşlar · Memeliler",
      table: {
        headers: ["Omurgalı Grubu", "Özellikleri ve Yavru Bakımı", "Örnekler"],
        rows: [
          ["Balıklar", "Yumurtayla çoğalır, solungaç solunumu yapar (yavru bakımı yok)", "Hamsi, alabalık, köpek balığı"],
          ["Kurbağalar", "Yumurtayla çoğalır, başkalaşım geçirir, derisi nemlidir", "Su kurbağası, semender"],
          ["Sürüngenler", "Yumurtayla çoğalır, vücudu pullu veya sert kabukludur", "Yılan, kaplumbağa, timsah, kertenkele"],
          ["Kuşlar", "Yumurtayla çoğalır, tüylüdür, kuluçkaya yatar, YAVRU BAKIMI VAR", "Kartal, serçe, penguen, deve kuşu"],
          ["Memeliler", "Doğurarak çoğalır, yavrusunu sütle besler, YAVRU BAKIMI VAR", "Kedi, inek, yarasa, yunus, balina"],
        ],
      },
      examples: [
        {
          en: "Yunus ve balina balık değildir!",
          tr: "Akciğer solunumu yapar, doğurarak çoğalır ve yavrusunu sütle besler → Memelidir.",
        },
        {
          en: "Yarasa kuş değildir!",
          tr: "Uçabilmesine rağmen doğurarak çoğalır ve yavrusunu sütle besler → Memelidir.",
        },
        {
          en: "Penguen ve deve kuşu uçamasa da kuştur!",
          tr: "Vücutları tüylüdür, kanatları vardır ve yumurtayla çoğalırlar.",
        },
      ],
      tip: "Unutma: Sadece KUŞLAR ve MEMELİLER yavrularına bakar! Yılan omurgasız sanılır ama yılanın omurgası vardır (sürüngen = omurgalı).",
    },
  ],
  fillBlanks: [
    {
      id: "fb-b1",
      sentence: "Bitkilerin güneş ışığı kullanarak kendi besinini üretmesine ___ denir.",
      hint: "yeşil yapraklarda gerçekleşir",
      answers: ["fotosentez"],
      explanation: "Bitkiler güneş ışığı, su ve karbondioksit ile fotosentez yaparak besin üretir.",
    },
    {
      id: "fb-b2",
      sentence: "Hamurun kabarmasını sağlayan mantar türü ___ mantarıdır.",
      hint: "ekmek ve poğaça yapımında kullanılır",
      answers: ["maya|maya mantarı|maya mantari"],
      explanation: "Maya mantarları hamurun mayalanıp kabarmasını sağlar.",
    },
    {
      id: "fb-b3",
      sentence: "Bitkiyi toprağa bağlayan ve topraktan su ile mineralleri emen kısım ___ kısmıdır.",
      hint: "toprağın altında bulunur",
      answers: ["kök|kok"],
      explanation: "Kök, bitkiyi toprağa bağlar ve su ile mineralleri emer.",
    },
    {
      id: "fb-b4",
      sentence: "Doğurarak çoğalan ve yavrularını sütle besleyen omurgalı hayvanlara ___ denir.",
      hint: "kedi, yunus, yarasa bu gruptadır",
      answers: ["memeliler|memeli"],
      explanation: "Memeliler doğurarak çoğalır ve yavrularını sütle besler.",
    },
    {
      id: "fb-b5",
      sentence: "Çıplak gözle görülemeyen bakteri ve amip gibi canlılar ___ canlılar grubundadır.",
      hint: "sadece mikroskopla görülür",
      answers: ["mikroskobik"],
      explanation: "Bakteri, amip ve öglena mikroskobik canlılardır.",
    },
    {
      id: "fb-b6",
      sentence: "Kelebek, solucan ve salyangoz gibi omurgası bulunmayan hayvanlar ___ hayvanlardır.",
      hint: "omurgası yoktur",
      answers: ["omurgasız|omurgasiz"],
      explanation: "Omurgası bulunmayan hayvanlara omurgasız hayvanlar denir.",
    },
  ],
  multipleChoice: [
    {
      id: "mc-b1",
      question: "Aşağıdaki canlılardan hangisi kendi besinini (fotosentez ile) ÜRETEMEZ?",
      options: ["Papatya", "Kara yosunu", "Şapkalı mantar", "Eğrelti otu"],
      correctIndex: 2,
      explanation: "Mantarlar bitki değildir ve fotosentez yaparak kendi besinini üretemez.",
    },
    {
      id: "mc-b2",
      question: "Sütten yoğurt ve peynir elde edilmesini sağlayan canlılar hangi gruptadır?",
      options: [
        "Mikroskobik canlılar",
        "Çiçeksiz bitkiler",
        "Omurgasız hayvanlar",
        "Şapkalı mantarlar",
      ],
      correctIndex: 0,
      explanation:
        "Yoğurt ve peynir yapımı yararlı bakteriler (mikroskobik canlılar) sayesinde gerçekleşir.",
    },
    {
      id: "mc-b3",
      question:
        "Aşağıdaki hayvanlardan hangisi suda yaşamasına rağmen MEMELİLER grubundadır?",
      options: ["Hamsi", "Yunus", "Ahtapot", "Alabalık"],
      correctIndex: 1,
      explanation:
        "Yunus (ve balina) akciğer solunumu yapar, doğurarak çoğalır ve yavrusunu sütle besler; yani memelidir.",
    },
    {
      id: "mc-b4",
      question: "Çiçekli bir bitkide üremeyi, tohum ve meyve oluşumunu sağlayan kısım hangisidir?",
      options: ["Kök", "Gövde", "Yaprak", "Çiçek"],
      correctIndex: 3,
      explanation: "Çiçek, bitkinin üreme organıdır ve tohum/meyve oluşumunu sağlar.",
    },
    {
      id: "mc-b5",
      question: "Aşağıdaki hayvanlardan hangisi OMURGASIZ bir hayvandır?",
      options: ["Yılan", "Kurbağa", "Salyangoz", "Yarasa"],
      correctIndex: 2,
      explanation:
        "Salyangoz omurgasızdır. Yılan (sürüngen), kurbağa ve yarasa (memeli) omurgalı hayvanlardır.",
    },
    {
      id: "mc-b6",
      question: "Aşağıdaki canlılardan hangisi uçabildiği hâlde kuş değil, MEMELİ bir hayvandır?",
      options: ["Kartal", "Yarasa", "Penguen", "Kelebek"],
      correctIndex: 1,
      explanation: "Yarasa doğurarak çoğalır ve yavrularını sütle besler; bu yüzden memelidir.",
    },
    {
      id: "mc-b7",
      question: "Eğrelti otu ve kara yosunu aşağıdaki hangi canlı grubuna örnektir?",
      options: [
        "Çiçekli bitkiler",
        "Çiçeksiz bitkiler",
        "Küf mantarları",
        "Mikroskobik canlılar",
      ],
      correctIndex: 1,
      explanation: "Eğrelti otu ve kara yosununun çiçeği ve tohumu yoktur; çiçeksiz bitkilerdir.",
    },
    {
      id: "mc-b8",
      question: "Omurgalı hayvan gruplarından hangilerinde yavru bakımı görülür?",
      options: [
        "Balıklar ve sürüngenler",
        "Kurbağalar ve balıklar",
        "Kuşlar ve memeliler",
        "Sürüngenler ve kuşlar",
      ],
      correctIndex: 2,
      explanation: "Omurgalılardan sadece kuşlar ve memeliler yavrularına bakar.",
    },
  ],
  reading: {
    id: "read-bio-1",
    title: "Ormanda Küçük Bir Keşif",
    text: "Cumartesi günü Bulut ve sınıf arkadaşları doğa yürüyüşüne çıktı. Dere kenarındaki nemli taşların üzerinde yeşil kara yosunları ve eğrelti otları gördüler. Öğretmenleri bu bitkilerin çiçeği olmadığını ama yine de güneş ışığıyla kendi besinlerini üretebildiklerini söyledi. Bir ağacın gölgesinde beyaz şapkalı mantarlar dikkatlerini çekti. Öğretmen, \"Doğadaki mantarların bazıları çok zehirlidir, onlara dokunmamalı ve kesinlikle yememeliyiz. Ayrıca mantarlar bitki değildir, kendi besinlerini üretemezler,\" diye uyardı. Yürüyüşün sonunda yaprakların arasında bir salyangoz, gökyüzünde ise kanat çırpan bir kartal gördüler.",
    vocabularyHelp: [
      { word: "nemli ortam", meaning: "ıslak ve serin yer" },
      { word: "zehirli mantar", meaning: "yendiğinde sağlığa zarar veren yabani mantar" },
      { word: "yavru bakımı", meaning: "anne veya babanın yavruyu koruyup beslemesi" },
    ],
    trueFalse: [
      {
        id: "tf-b1",
        statement: "Kara yosunu ve eğrelti otu çiçeksiz bitkilerdir.",
        answer: true,
        explanation: "Metinde dere kenarındaki bu bitkilerin çiçeği olmadığı belirtiliyor.",
      },
      {
        id: "tf-b2",
        statement: "Doğada bulunan bütün şapkalı mantarlar güvenle yenebilir.",
        answer: false,
        explanation: "Doğadaki bazı şapkalı mantarlar çok zehirlidir, kesinlikle yenmemelidir.",
      },
      {
        id: "tf-b3",
        statement: "Mantarlar kendi besinlerini güneş ışığıyla üretebilir.",
        answer: false,
        explanation:
          "Mantarlar bitki değildir ve fotosentez yapamaz, kendi besinlerini üretemezler.",
      },
      {
        id: "tf-b4",
        statement: "Yürüyüşte gördükleri salyangoz omurgasız, kartal ise omurgalı bir hayvandır.",
        answer: true,
        explanation:
          "Salyangoz omurgasızdır; kartal bir kuştur ve omurgalı hayvanlar grubundadır.",
      },
    ],
    questions: [
      {
        id: "rq-b1",
        question:
          "Metinde geçen canlılardan hangisi hem omurgalı hem de yavru bakımı yapan bir hayvandır?",
        options: ["Salyangoz", "Kartal", "Şapkalı mantar", "Kara yosunu"],
        correctIndex: 1,
      },
      {
        id: "rq-b2",
        question:
          "Çiçeksiz bitkiler (kara yosunu, eğrelti otu) kendi besinlerini hangi olayla üretir?",
        sampleAnswer: "Fotosentez",
        acceptedKeywords: ["fotosentez"],
      },
    ],
  },
};

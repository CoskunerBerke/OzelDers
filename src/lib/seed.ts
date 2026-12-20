import { HomeworkUnit, SiteSettings } from "./types";

export const DEFAULT_SETTINGS: SiteSettings = {
  studentName: "Bulut",
  teacherName: "Berke Hoca",
  gradeLabel: "5. Sınıf İngilizce",
  welcomeNote:
    "Her çalışmada önce kelimeleri dinle, konu özetine göz at, sonra alıştırmaları kendi hızında çöz.",
};

export const DEMO_UNIT: HomeworkUnit = {
  id: "ornek-have-got-kisilik",
  title: "Have got / Has got ve Kişilik Kelimeleri",
  subtitle: "Sahiplik cümleleri, 6 temel kelime ve kısa okuma parçası",
  topicTag: "Örnek Çalışma 01",
  published: true,
  createdAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-20T10:00:00.000Z",
  teacherNote:
    "Önce kelimelere dokunup sesli okunuşlarını dinle. Sonra Have got / Has got tablosunu inceleyip aşağıdaki alıştırmaları tamamla.",
  vocabulary: [
    {
      id: "v-1",
      word: "brave",
      meaning: "cesur",
      example: "The firefighter is brave.",
      exampleTr: "İtfaiyeci cesurdur.",
    },
    {
      id: "v-2",
      word: "tidy",
      meaning: "düzenli, tertipli",
      example: "My desk is always tidy.",
      exampleTr: "Benim masam her zaman düzenlidir.",
      note: "Zıt anlamlısı: messy (dağınık)",
    },
    {
      id: "v-3",
      word: "polite",
      meaning: "kibar, görgülü",
      example: "She is polite to everyone.",
      exampleTr: "O herkese karşı kibardır.",
    },
    {
      id: "v-4",
      word: "kind",
      meaning: "iyi kalpli, nazik",
      example: "Leo is kind to his friends.",
      exampleTr: "Leo arkadaşlarına karşı iyi kalplidir.",
    },
    {
      id: "v-5",
      word: "calm",
      meaning: "sakin",
      example: "Stay calm before the test.",
      exampleTr: "Sınavdan önce sakin kal.",
      note: "Zıt anlamlısı: nervous (gergin)",
    },
    {
      id: "v-6",
      word: "nervous",
      meaning: "gergin, endişeli",
      example: "I am nervous before an exam.",
      exampleTr: "Sınavdan önce gerginim.",
    },
  ],
  wordBankForBlanks: ["have got", "has got", "haven't got", "hasn't got", "tidy", "brave"],
  grammar: [
    {
      id: "g-1",
      title: "Have got / Has got (Sahip olmak)",
      summary:
        "Bir şeye sahip olduğumuzu, aile bireylerimizi veya fiziksel özelliklerimizi anlatırken kullanılır.",
      formula: "I / You / We / They → have got  •  He / She / It → has got",
      table: {
        headers: ["Cümle Tipi", "I / You / We / They", "He / She / It"],
        rows: [
          ["Olumlu (+)", "I have got a bike.", "He has got a bike."],
          ["Olumsuz (-)", "I haven't got a bike.", "He hasn't got a bike."],
          ["Soru (?)", "Have you got a bike?", "Has he got a bike?"],
        ],
      },
      examples: [
        { en: "Have you got a pet? — Yes, I have. / No, I haven't.", tr: "Evcil hayvanın var mı? — Evet, var. / Hayır, yok." },
        { en: "She has got a little sister.", tr: "Onun küçük bir kız kardeşi var." },
        { en: "My dog has got a long tail.", tr: "Köpeğimin uzun bir kuyruğu var." },
      ],
      tip: "Dikkat: He, She, It öznelerinde (veya tekil isimlerde: Tom, my sister, the cat) mutlaka 'has got' veya 'hasn't got' kullanılır.",
    },
  ],
  fillBlanks: [
    {
      id: "fb-1",
      sentence: "I ___ a blue school bag.",
      hint: "(+) olumlu",
      answers: ["have got|'ve got"],
      explanation: "'I' öznesi ile olumlu cümlede 'have got' kullanılır.",
    },
    {
      id: "fb-2",
      sentence: "She ___ a cute cat called Luna.",
      hint: "(+) olumlu",
      answers: ["has got|'s got"],
      explanation: "'She' öznesi ile olumlu cümlede 'has got' kullanılır.",
    },
    {
      id: "fb-3",
      sentence: "They ___ a big garden.",
      hint: "(-) olumsuz",
      answers: ["haven't got|have not got"],
      explanation: "'They' öznesi ile olumsuz cümlede 'haven't got' kullanılır.",
    },
    {
      id: "fb-4",
      sentence: "He ___ a ruler in his pencil case.",
      hint: "(-) olumsuz",
      answers: ["hasn't got|has not got"],
      explanation: "'He' öznesi ile olumsuz cümlede 'hasn't got' kullanılır.",
    },
    {
      id: "fb-5",
      sentence: "My room is clean and organised. It is ___.",
      hint: "kelime: düzenli",
      answers: ["tidy"],
      explanation: "Temiz ve düzenli oda için 'tidy' sıfatı kullanılır.",
    },
  ],
  multipleChoice: [
    {
      id: "mc-1",
      question: "Tom ___ got two brothers.",
      options: ["have", "has", "is"],
      correctIndex: 1,
      explanation: "Tom (He) tekil bir özne olduğu için 'has got' kullanılır.",
    },
    {
      id: "mc-2",
      question: "___ you got a pencil?",
      options: ["Has", "Are", "Have"],
      correctIndex: 2,
      explanation: "'You' ile soru cümlesi 'Have you got...?' şeklinde başlar.",
    },
    {
      id: "mc-3",
      question: "A person who always says 'please' and 'thank you' is ___.",
      options: ["polite", "nervous", "messy"],
      correctIndex: 0,
      explanation: "'Lütfen' ve 'teşekkür ederim' diyen kişi kibar yani 'polite' olur.",
    },
    {
      id: "mc-4",
      question: "Has Mia got a bike? — No, she ___.",
      options: ["haven't", "hasn't", "isn't"],
      correctIndex: 1,
      explanation: "'Has she got...?' sorusunun olumsuz kısa cevabı 'No, she hasn't.' olur.",
    },
    {
      id: "mc-5",
      question: "The firefighter is not afraid of danger. She is very ___.",
      options: ["lazy", "nervous", "brave"],
      correctIndex: 2,
      explanation: "Tehlikeden korkmayan kişi cesur yani 'brave' olur.",
    },
  ],
  reading: {
    id: "read-1",
    title: "Meet Leo!",
    text: "Leo is eleven years old and he is in the 5th grade. He is very kind and polite, so his teachers like him a lot. Leo has got a tidy bedroom and a big blue desk. He hasn't got a brother, but he has got a little sister called Maya. Leo has also got a brave dog named Rocky. Before tests, Leo is sometimes nervous, but Rocky always helps him stay calm.",
    vocabularyHelp: [
      { word: "called / named", meaning: "adında, isimli" },
      { word: "stay calm", meaning: "sakin kalmak" },
      { word: "before tests", meaning: "sınavlardan önce" },
    ],
    trueFalse: [
      {
        id: "tf-1",
        statement: "Leo is in the 5th grade.",
        answer: true,
        explanation: "Metinde 'he is in the 5th grade' yazıyor.",
      },
      {
        id: "tf-2",
        statement: "Leo has got a brother.",
        answer: false,
        explanation: "Metinde 'He hasn't got a brother' (Erkek kardeşi yok) yazıyor.",
      },
      {
        id: "tf-3",
        statement: "Rocky is Leo's dog.",
        answer: true,
        explanation: "Metinde 'a brave dog named Rocky' yazıyor.",
      },
    ],
    questions: [
      {
        id: "rq-1",
        question: "What is Leo's sister's name?",
        options: ["Luna", "Maya", "Emma"],
        correctIndex: 1,
      },
      {
        id: "rq-2",
        question: "Has Leo got a tidy bedroom? (Kısa cevap yaz: Yes, ... / No, ...)",
        sampleAnswer: "Yes, he has.",
        acceptedKeywords: ["yes", "he has", "yes, he has", "yes he has"],
      },
    ],
  },
};

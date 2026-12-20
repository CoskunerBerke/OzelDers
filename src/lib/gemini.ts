import { HomeworkUnit } from "./types";

export interface GenerateHomeworkInput {
  mode: "vocabulary" | "grammar" | "mixed";
  gradeLevel: string;
  topic: string;
  wordsRaw: string;
  customInstructions?: string;
  includeGrammar: boolean;
  includeFillBlanks: boolean;
  includeMultipleChoice: boolean;
  includeReading: boolean;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function makeId(prefix: string, idx: number): string {
  return `${prefix}-${Date.now().toString(36)}-${idx}`;
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ı/g, "i")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "odev"
  );
}

function buildPrompt(input: GenerateHomeworkInput): string {
  const sectionsRequested: string[] = [
    "- Kelime listesi (vocabulary): Verilen kelimelerin tamamı (kelime verilmediyse konuya en uygun 6-8 kelime), Türkçe anlamları ve 5-6. sınıf seviyesinde kısa, doğal İngilizce örnek cümleler + Türkçe çevirileri.",
  ];

  if (input.includeGrammar) {
    sectionsRequested.push(
      "- Konu özeti (grammar): Öğrencinin kolayca anlayacağı sade Türkçe konu anlatımı, net formül, Olumlu/Olumsuz/Soru veya karşılaştırma tablosu, 3 örnek cümle (İngilizce + Türkçe) ve kısa 'Dikkat / İpucu' notu."
    );
  }
  if (input.includeFillBlanks) {
    sectionsRequested.push(
      "- Boşluk doldurma (fillBlanks): 6-8 adet alıştırma. Her cümlede boşluk tam olarak ___ şeklinde gösterilmeli. 'answers' dizisi boşluk sayısı kadar eleman içermeli (ör. tek boşluk için [\"has got\"], alternatif cevaplar varsa | ile ayrılabilir: [\"hasn't got|has not got\"]). Ayrıca wordBankForBlanks dizisine öğrenciye ipucu olacak kelimeleri ekle."
    );
  }
  if (input.includeMultipleChoice) {
    sectionsRequested.push(
      "- Çoktan seçmeli test (multipleChoice): 6-8 adet 3 seçenekli (A, B, C) net soru. correctIndex 0, 1 veya 2 olmalı. Her sorunun kısa Türkçe açıklaması (explanation) olsun."
    );
  }
  if (input.includeReading) {
    sectionsRequested.push(
      "- Okuma parçası (reading): Verilen kelimeleri ve dilbilgisi konusunu doğal bir hikayede birleştiren 5-7 cümlelik sevimli, anlaşılır bir İngilizce paragraf. Zor olabilecek 2-3 ifade için vocabularyHelp, 4 adet True/False sorusu (trueFalse) ve 2 adet anlama sorusu (questions: 1 tanesi 3 şıklı çoktan seçmeli, 1 tanesi kısa yazılı cevap ve acceptedKeywords ile)."
    );
  }

  return `Sen Türkiye'de 5. ve 6. sınıf öğrencilerine özel ders veren deneyimli bir İngilizce öğretmenisin.
Öğrenci için sade, anlaşılır, hatasız ve pedagojik olarak çok kaliteli bir çalışma ünitesi oluştur.

İSTENEN ÖDEV BİLGİLERİ:
- Seviye: ${input.gradeLevel || "5. Sınıf İngilizce"}
- Üretim modu: ${input.mode === "vocabulary" ? "Kelime Odaklı" : input.mode === "grammar" ? "Dilbilgisi Konusu Odaklı" : "Kelime + Konu Karma"}
- Konu başlığı / Dilbilgisi: ${input.topic || "(Verilen kelimelere uygun başlık seç)"}
- Öğretmenin verdiği kelimeler: ${input.wordsRaw || "(Konuya uygun temel kelimeler seç)"}
- Öğretmenin ek notu: ${input.customInstructions || "Yok"}

OLUŞTURULACAK BÖLÜMLER:
${sectionsRequested.join("\n")}

KESİN KURALLAR:
1. Sadece geçerli bir JSON nesnesi döndür. Markdown kod bloğu veya açıklama metni ekleme.
2. İngilizce cümleler kesinlikle dilbilgisi açısından %100 doğru ve ${input.gradeLevel} (CEFR A1-A2) düzeyinde kısa ve net olsun.
3. Türkçe açıklamalar doğal, sıcak, sade ve bir öğretmenin öğrenciye konuşması gibi olsun.
4. Öğretmen kelime listesi verdiyse, o kelimelerin TAMAMINI vocabulary bölümüne, alıştırmalara ve okuma parçasına mutlaka yedir.
5. İstenmeyen bölümleri boş dizi [] (veya reading için null) bırak.

BEKLENEN JSON ŞEMASI:
{
  "title": "Kısa ve net ünite başlığı (Türkçe veya İngilizce-Türkçe)",
  "subtitle": "Tek satırlık özet alt başlık",
  "topicTag": "Örn: Haftalık Çalışma",
  "teacherNote": "Öğrenciye 1-2 cümlelik kısa yönlendirme notu",
  "vocabulary": [
    {
      "word": "brave",
      "meaning": "cesur",
      "example": "The firefighter is brave.",
      "exampleTr": "İtfaiyeci cesurdur.",
      "note": "Opsiyonel kısa ipucu"
    }
  ],
  "wordBankForBlanks": ["kelime1", "kelime2"],
  "grammar": [
    {
      "title": "Konu Başlığı",
      "summary": "Kısa Türkçe açıklama",
      "formula": "Örn: Özne + am/is/are + fiil-ing",
      "table": {
        "headers": ["Sütun 1", "Sütun 2", "Sütun 3"],
        "rows": [["Satır 1", "...", "..."]]
      },
      "examples": [{ "en": "English sentence.", "tr": "Türkçe çevirisi." }],
      "tip": "Kısa dikkat notu"
    }
  ],
  "fillBlanks": [
    {
      "sentence": "She ___ a bike.",
      "hint": "(+) olumlu",
      "answers": ["has got|'s got"],
      "explanation": "Kısa Türkçe açıklama"
    }
  ],
  "multipleChoice": [
    {
      "question": "Tom ___ got two cats.",
      "options": ["have", "has", "is"],
      "correctIndex": 1,
      "explanation": "Kısa Türkçe açıklama"
    }
  ],
  "reading": {
    "title": "Meet Alex!",
    "text": "5-7 cümlelik İngilizce paragraf...",
    "vocabularyHelp": [{ "word": "expression", "meaning": "anlamı" }],
    "trueFalse": [
      { "statement": "Alex is eleven years old.", "answer": true, "explanation": "Kısa açıklama" }
    ],
    "questions": [
      {
        "question": "Soru 1?",
        "options": ["Seçenek A", "Seçenek B", "Seçenek C"],
        "correctIndex": 0
      },
      {
        "question": "Soru 2?",
        "sampleAnswer": "Yes, he has.",
        "acceptedKeywords": ["yes", "he has"]
      }
    ]
  }
}`;
}

async function callGeminiModel(
  apiKey: string,
  model: string,
  prompt: string
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.5,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini API (${model}) hatası: ${res.status} ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text || typeof text !== "string") {
    throw new Error("Gemini boş yanıt döndürdü.");
  }
  return text;
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const stripped = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(stripped);
  } catch {
    const start = stripped.indexOf("{");
    const end = stripped.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(stripped.slice(start, end + 1));
    }
    throw new Error("Üretilen içerik geçerli JSON formatında değil.");
  }
}

export async function generateHomeworkWithGemini(
  input: GenerateHomeworkInput
): Promise<HomeworkUnit> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY tanımlı değil. Vercel Environment Variables veya .env.local dosyasına ücretsiz Google AI Studio anahtarını ekle."
    );
  }

  const prompt = buildPrompt(input);
  let rawText: string;

  try {
    rawText = await callGeminiModel(apiKey, "gemini-2.5-flash", prompt);
  } catch {
    rawText = await callGeminiModel(apiKey, "gemini-2.0-flash", prompt);
  }

  const parsed = extractJsonObject(rawText);
  const now = new Date().toISOString();
  const title =
    typeof parsed.title === "string" && parsed.title.trim()
      ? parsed.title.trim()
      : input.topic.trim() || "Yeni İngilizce Çalışması";

  const vocabulary = Array.isArray(parsed.vocabulary)
    ? parsed.vocabulary
        .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === "object"))
        .map((v, idx) => ({
          id: makeId("v", idx),
          word: String(v.word || "").trim(),
          meaning: String(v.meaning || "").trim(),
          example: String(v.example || "").trim(),
          exampleTr: v.exampleTr ? String(v.exampleTr).trim() : undefined,
          note: v.note ? String(v.note).trim() : undefined,
        }))
        .filter((v) => v.word && v.meaning)
    : [];

  const grammar =
    input.includeGrammar && Array.isArray(parsed.grammar)
      ? parsed.grammar
          .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === "object"))
          .map((g, idx) => {
            const rawTable = g.table as Record<string, unknown> | undefined;
            const table =
              rawTable &&
              Array.isArray(rawTable.headers) &&
              Array.isArray(rawTable.rows)
                ? {
                    headers: rawTable.headers.map((h) => String(h)),
                    rows: rawTable.rows.map((r) =>
                      Array.isArray(r) ? r.map((c) => String(c)) : []
                    ),
                  }
                : undefined;

            const examples = Array.isArray(g.examples)
              ? g.examples
                  .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === "object"))
                  .map((e) => ({
                    en: String(e.en || "").trim(),
                    tr: String(e.tr || "").trim(),
                  }))
                  .filter((e) => e.en)
              : [];

            return {
              id: makeId("g", idx),
              title: String(g.title || "Konu Özeti").trim(),
              summary: String(g.summary || "").trim(),
              formula: g.formula ? String(g.formula).trim() : undefined,
              table,
              examples,
              tip: g.tip ? String(g.tip).trim() : undefined,
            };
          })
      : [];

  const fillBlanks =
    input.includeFillBlanks && Array.isArray(parsed.fillBlanks)
      ? parsed.fillBlanks
          .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === "object"))
          .map((f, idx) => {
            const sentence = String(f.sentence || "").trim();
            const answers = Array.isArray(f.answers)
              ? f.answers.map((a) => String(a).trim()).filter(Boolean)
              : typeof f.answer === "string"
                ? [f.answer.trim()]
                : [];
            return {
              id: makeId("fb", idx),
              sentence: sentence.includes("___") ? sentence : `${sentence} ___`,
              hint: f.hint ? String(f.hint).trim() : undefined,
              answers: answers.length > 0 ? answers : [""],
              explanation: f.explanation ? String(f.explanation).trim() : undefined,
            };
          })
          .filter((f) => f.sentence && f.answers[0])
      : [];

  const multipleChoice =
    input.includeMultipleChoice && Array.isArray(parsed.multipleChoice)
      ? parsed.multipleChoice
          .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
          .map((m, idx) => {
            const options = Array.isArray(m.options)
              ? m.options.map((o) => String(o).trim()).filter(Boolean)
              : [];
            const rawIdx = Number(m.correctIndex);
            const correctIndex =
              Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < options.length
                ? rawIdx
                : 0;
            return {
              id: makeId("mc", idx),
              question: String(m.question || "").trim(),
              options,
              correctIndex,
              explanation: m.explanation ? String(m.explanation).trim() : undefined,
            };
          })
          .filter((m) => m.question && m.options.length >= 2)
      : [];

  let reading: HomeworkUnit["reading"] = undefined;
  if (input.includeReading && parsed.reading && typeof parsed.reading === "object") {
    const r = parsed.reading as Record<string, unknown>;
    const text = String(r.text || "").trim();
    if (text) {
      reading = {
        id: makeId("read", 0),
        title: String(r.title || "Okuma Parçası").trim(),
        text,
        vocabularyHelp: Array.isArray(r.vocabularyHelp)
          ? r.vocabularyHelp
              .filter((vh): vh is Record<string, unknown> => Boolean(vh && typeof vh === "object"))
              .map((vh) => ({
                word: String(vh.word || "").trim(),
                meaning: String(vh.meaning || "").trim(),
              }))
              .filter((vh) => vh.word && vh.meaning)
          : [],
        trueFalse: Array.isArray(r.trueFalse)
          ? r.trueFalse
              .filter((tf): tf is Record<string, unknown> => Boolean(tf && typeof tf === "object"))
              .map((tf, idx) => ({
                id: makeId("tf", idx),
                statement: String(tf.statement || "").trim(),
                answer: Boolean(tf.answer),
                explanation: tf.explanation ? String(tf.explanation).trim() : undefined,
              }))
              .filter((tf) => tf.statement)
          : [],
        questions: Array.isArray(r.questions)
          ? r.questions
              .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === "object"))
              .map((q, idx) => {
                const options = Array.isArray(q.options)
                  ? q.options.map((o) => String(o).trim()).filter(Boolean)
                  : undefined;
                return {
                  id: makeId("rq", idx),
                  question: String(q.question || "").trim(),
                  options: options && options.length >= 2 ? options : undefined,
                  correctIndex:
                    options && options.length >= 2
                      ? Math.min(Math.max(0, Number(q.correctIndex) || 0), options.length - 1)
                      : undefined,
                  sampleAnswer: q.sampleAnswer ? String(q.sampleAnswer).trim() : undefined,
                  acceptedKeywords: Array.isArray(q.acceptedKeywords)
                    ? q.acceptedKeywords.map((k) => String(k).trim()).filter(Boolean)
                    : undefined,
                };
              })
              .filter((q) => q.question)
          : [],
      };
    }
  }

  const wordBankForBlanks = Array.isArray(parsed.wordBankForBlanks)
    ? parsed.wordBankForBlanks.map((w) => String(w).trim()).filter(Boolean)
    : undefined;

  return {
    id: `${slugify(title)}-${Date.now().toString(36)}`,
    title,
    subtitle:
      typeof parsed.subtitle === "string" && parsed.subtitle.trim()
        ? parsed.subtitle.trim()
        : `${vocabulary.length} kelime ve etkileşimli alıştırmalar`,
    topicTag:
      typeof parsed.topicTag === "string" && parsed.topicTag.trim()
        ? parsed.topicTag.trim()
        : "Yeni Çalışma",
    published: false,
    createdAt: now,
    updatedAt: now,
    teacherNote:
      typeof parsed.teacherNote === "string" && parsed.teacherNote.trim()
        ? parsed.teacherNote.trim()
        : undefined,
    vocabulary,
    wordBankForBlanks,
    grammar,
    fillBlanks,
    multipleChoice,
    reading,
  };
}

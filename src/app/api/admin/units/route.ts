import crypto from "crypto";
import { NextRequest } from "next/server";
import {
  isSafeId,
  isTeacherAuthenticated,
  noStoreJson,
  readJsonBody,
  verifySameOrigin,
} from "@/lib/auth";
import { upsertUnit } from "@/lib/storage";
import {
  FillBlankItem,
  GrammarSection,
  HomeworkUnit,
  MultipleChoiceItem,
  ReadingPassage,
  ReadingQuestionItem,
  ReadingTrueFalseItem,
  VocabItem,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_UNIT_BODY_BYTES = 512_000;

type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function readString(
  raw: unknown,
  label: string,
  maxLen: number,
  required = false
): ValidationResult<string> {
  if (raw === undefined || raw === null) {
    if (required) return { ok: false, error: `${label} boş olamaz.` };
    return { ok: true, value: "" };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: `${label} metin olmalıdır.` };
  }
  const trimmed = raw.trim();
  if (required && !trimmed) {
    return { ok: false, error: `${label} boş olamaz.` };
  }
  if (trimmed.length > maxLen) {
    return {
      ok: false,
      error: `${label} en fazla ${maxLen} karakter olabilir.`,
    };
  }
  return { ok: true, value: trimmed };
}

function ensureUniqueItemId(
  rawId: unknown,
  prefix: string,
  index: number,
  usedIds: Set<string>
): string {
  const candidate =
    typeof rawId === "string" && isSafeId(rawId.trim()) ? rawId.trim() : "";
  if (candidate && !usedIds.has(candidate)) {
    usedIds.add(candidate);
    return candidate;
  }
  let fallback = `${prefix}-${index + 1}`;
  let suffix = 1;
  while (usedIds.has(fallback)) {
    fallback = `${prefix}-${index + 1}-${suffix++}`;
  }
  usedIds.add(fallback);
  return fallback;
}

function validateVocabulary(raw: unknown): ValidationResult<VocabItem[]> {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Kelimeler alanı liste olmalıdır." };
  }
  if (raw.length > 100) {
    return { ok: false, error: "En fazla 100 kelime eklenebilir." };
  }

  const usedIds = new Set<string>();
  const items: VocabItem[] = [];

  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!isPlainObject(entry)) {
      return { ok: false, error: `Kelime #${i + 1} geçersiz formatta.` };
    }
    const word = readString(entry.word, `Kelime #${i + 1} (İngilizce)`, 150, true);
    if (!word.ok) return word;
    const meaning = readString(entry.meaning, `Kelime #${i + 1} (Anlam)`, 300, true);
    if (!meaning.ok) return meaning;
    const example = readString(entry.example, `Kelime #${i + 1} (Örnek)`, 500, false);
    if (!example.ok) return example;
    const exampleTr = readString(
      entry.exampleTr,
      `Kelime #${i + 1} (Örnek çeviri)`,
      500,
      false
    );
    if (!exampleTr.ok) return exampleTr;
    const note = readString(entry.note, `Kelime #${i + 1} (Not)`, 500, false);
    if (!note.ok) return note;

    items.push({
      id: ensureUniqueItemId(entry.id, "v", i, usedIds),
      word: word.value,
      meaning: meaning.value,
      example: example.value,
      exampleTr: exampleTr.value || undefined,
      note: note.value || undefined,
    });
  }

  return { ok: true, value: items };
}

function validateWordBank(raw: unknown): ValidationResult<string[] | undefined> {
  if (raw === undefined || raw === null) return { ok: true, value: undefined };
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Kelime bankası liste olmalıdır." };
  }
  if (raw.length > 60) {
    return { ok: false, error: "Kelime bankasında en fazla 60 öğe olabilir." };
  }
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (typeof raw[i] !== "string") {
      return { ok: false, error: "Kelime bankası öğeleri metin olmalıdır." };
    }
    const trimmed = raw[i].trim();
    if (!trimmed) continue;
    if (trimmed.length > 120) {
      return {
        ok: false,
        error: "Kelime bankası öğeleri en fazla 120 karakter olabilir.",
      };
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }
  return { ok: true, value: cleaned.length > 0 ? cleaned : undefined };
}

function validateGrammar(raw: unknown): ValidationResult<GrammarSection[]> {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Konu özeti alanı liste olmalıdır." };
  }
  if (raw.length > 30) {
    return { ok: false, error: "En fazla 30 konu özeti bölümü eklenebilir." };
  }

  const usedIds = new Set<string>();
  const items: GrammarSection[] = [];

  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!isPlainObject(entry)) {
      return { ok: false, error: `Konu özeti #${i + 1} geçersiz formatta.` };
    }
    const title = readString(entry.title, `Konu özeti #${i + 1} başlığı`, 200, true);
    if (!title.ok) return title;
    const summary = readString(entry.summary, `Konu özeti #${i + 1} açıklaması`, 3000, false);
    if (!summary.ok) return summary;
    const formula = readString(entry.formula, `Konu özeti #${i + 1} formülü`, 500, false);
    if (!formula.ok) return formula;
    const tip = readString(entry.tip, `Konu özeti #${i + 1} ipucu`, 1000, false);
    if (!tip.ok) return tip;

    let table: GrammarSection["table"] | undefined;
    if (entry.table !== undefined && entry.table !== null) {
      if (!isPlainObject(entry.table)) {
        return { ok: false, error: `Konu özeti #${i + 1} tablosu geçersiz.` };
      }
      if (!Array.isArray(entry.table.headers) || entry.table.headers.length > 12) {
        return {
          ok: false,
          error: `Konu özeti #${i + 1} tablo başlıkları geçersiz (en fazla 12 sütun).`,
        };
      }
      const headers: string[] = [];
      for (const h of entry.table.headers) {
        const res = readString(h, `Konu özeti #${i + 1} tablo başlığı`, 120, false);
        if (!res.ok) return res;
        headers.push(res.value);
      }

      const rowsRaw = entry.table.rows ?? [];
      if (!Array.isArray(rowsRaw) || rowsRaw.length > 40) {
        return {
          ok: false,
          error: `Konu özeti #${i + 1} tablo satırları geçersiz (en fazla 40 satır).`,
        };
      }
      const rows: string[][] = [];
      for (const r of rowsRaw) {
        if (!Array.isArray(r) || r.length > 12) {
          return { ok: false, error: `Konu özeti #${i + 1} tablo satırı geçersiz.` };
        }
        const cells: string[] = [];
        for (const c of r) {
          const res = readString(c, `Konu özeti #${i + 1} tablo hücresi`, 300, false);
          if (!res.ok) return res;
          cells.push(res.value);
        }
        rows.push(cells);
      }
      if (headers.length > 0) {
        table = { headers, rows };
      }
    }

    const examplesRaw = entry.examples ?? [];
    if (!Array.isArray(examplesRaw) || examplesRaw.length > 30) {
      return {
        ok: false,
        error: `Konu özeti #${i + 1} örnekleri geçersiz (en fazla 30 örnek).`,
      };
    }
    const examples: { en: string; tr: string }[] = [];
    for (const ex of examplesRaw) {
      if (!isPlainObject(ex)) {
        return { ok: false, error: `Konu özeti #${i + 1} örnek formatı geçersiz.` };
      }
      const en = readString(ex.en, `Konu özeti #${i + 1} İngilizce örnek`, 500, false);
      if (!en.ok) return en;
      const tr = readString(ex.tr, `Konu özeti #${i + 1} Türkçe örnek`, 500, false);
      if (!tr.ok) return tr;
      if (en.value || tr.value) {
        examples.push({ en: en.value, tr: tr.value });
      }
    }

    items.push({
      id: ensureUniqueItemId(entry.id, "g", i, usedIds),
      title: title.value,
      summary: summary.value,
      formula: formula.value || undefined,
      table,
      examples,
      tip: tip.value || undefined,
    });
  }

  return { ok: true, value: items };
}

function sanitizePipeAlternatives(raw: string): string {
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const part of raw.split("|")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      parts.push(trimmed);
    }
  }
  return parts.join("|");
}

function validateFillBlanks(raw: unknown): ValidationResult<FillBlankItem[]> {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Boşluk doldurma alanı liste olmalıdır." };
  }
  if (raw.length > 60) {
    return { ok: false, error: "En fazla 60 boşluk doldurma sorusu eklenebilir." };
  }

  const usedIds = new Set<string>();
  const items: FillBlankItem[] = [];

  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!isPlainObject(entry)) {
      return { ok: false, error: `Boşluk doldurma #${i + 1} geçersiz formatta.` };
    }
    const sentence = readString(
      entry.sentence,
      `Boşluk doldurma #${i + 1} cümlesi`,
      600,
      true
    );
    if (!sentence.ok) return sentence;
    const hint = readString(entry.hint, `Boşluk doldurma #${i + 1} ipucu`, 200, false);
    if (!hint.ok) return hint;
    const explanation = readString(
      entry.explanation,
      `Boşluk doldurma #${i + 1} açıklaması`,
      600,
      false
    );
    if (!explanation.ok) return explanation;

    if (!Array.isArray(entry.answers) || entry.answers.length === 0 || entry.answers.length > 10) {
      return {
        ok: false,
        error: `Boşluk doldurma #${i + 1} için en az 1 (en fazla 10) cevap gereklidir.`,
      };
    }

    const answers: string[] = [];
    for (let aIdx = 0; aIdx < entry.answers.length; aIdx++) {
      const ans = readString(
        entry.answers[aIdx],
        `Boşluk doldurma #${i + 1} cevabı`,
        200,
        true
      );
      if (!ans.ok) return ans;
      const deduped = sanitizePipeAlternatives(ans.value);
      if (!deduped) {
        return {
          ok: false,
          error: `Boşluk doldurma #${i + 1} cevabı boş olamaz.`,
        };
      }
      answers.push(deduped);
    }

    items.push({
      id: ensureUniqueItemId(entry.id, "fb", i, usedIds),
      sentence: sentence.value,
      hint: hint.value || undefined,
      answers,
      explanation: explanation.value || undefined,
    });
  }

  return { ok: true, value: items };
}

function validateMultipleChoice(raw: unknown): ValidationResult<MultipleChoiceItem[]> {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Test soruları alanı liste olmalıdır." };
  }
  if (raw.length > 60) {
    return { ok: false, error: "En fazla 60 test sorusu eklenebilir." };
  }

  const usedIds = new Set<string>();
  const items: MultipleChoiceItem[] = [];

  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!isPlainObject(entry)) {
      return { ok: false, error: `Test sorusu #${i + 1} geçersiz formatta.` };
    }
    const question = readString(
      entry.question,
      `Test sorusu #${i + 1}`,
      600,
      true
    );
    if (!question.ok) return question;
    const explanation = readString(
      entry.explanation,
      `Test sorusu #${i + 1} açıklaması`,
      600,
      false
    );
    if (!explanation.ok) return explanation;

    if (!Array.isArray(entry.options) || entry.options.length < 2 || entry.options.length > 6) {
      return {
        ok: false,
        error: `Test sorusu #${i + 1} için 2 ile 6 arasında şık olmalıdır.`,
      };
    }

    const options: string[] = [];
    for (let oIdx = 0; oIdx < entry.options.length; oIdx++) {
      const opt = readString(
        entry.options[oIdx],
        `Test sorusu #${i + 1} şık ${oIdx + 1}`,
        300,
        true
      );
      if (!opt.ok) return opt;
      options.push(opt.value);
    }

    const correctIndex = entry.correctIndex;
    if (
      typeof correctIndex !== "number" ||
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex >= options.length
    ) {
      return {
        ok: false,
        error: `Test sorusu #${i + 1} için doğru şık indeksi geçersiz.`,
      };
    }

    items.push({
      id: ensureUniqueItemId(entry.id, "mc", i, usedIds),
      question: question.value,
      options,
      correctIndex,
      explanation: explanation.value || undefined,
    });
  }

  return { ok: true, value: items };
}

function validateReading(raw: unknown): ValidationResult<ReadingPassage | undefined> {
  if (raw === undefined || raw === null) return { ok: true, value: undefined };
  if (!isPlainObject(raw)) {
    return { ok: false, error: "Okuma bölümü geçersiz formatta." };
  }

  const textRes = readString(raw.text, "Okuma metni", 15_000, false);
  if (!textRes.ok) return textRes;
  if (!textRes.value) {
    return { ok: true, value: undefined };
  }

  const titleRes = readString(raw.title, "Okuma başlığı", 200, false);
  if (!titleRes.ok) return titleRes;

  let vocabularyHelp: { word: string; meaning: string }[] | undefined;
  if (raw.vocabularyHelp !== undefined && raw.vocabularyHelp !== null) {
    if (!Array.isArray(raw.vocabularyHelp) || raw.vocabularyHelp.length > 50) {
      return {
        ok: false,
        error: "Okuma yardımcı ifadeleri geçersiz (en fazla 50 öğe).",
      };
    }
    const list: { word: string; meaning: string }[] = [];
    for (let i = 0; i < raw.vocabularyHelp.length; i++) {
      const v = raw.vocabularyHelp[i];
      if (!isPlainObject(v)) {
        return { ok: false, error: `Yardımcı ifade #${i + 1} geçersiz.` };
      }
      const w = readString(v.word, `Yardımcı ifade #${i + 1}`, 150, false);
      if (!w.ok) return w;
      const m = readString(v.meaning, `Yardımcı ifade #${i + 1} anlamı`, 300, false);
      if (!m.ok) return m;
      if (w.value || m.value) {
        list.push({ word: w.value, meaning: m.value });
      }
    }
    if (list.length > 0) vocabularyHelp = list;
  }

  const tfRaw = raw.trueFalse ?? [];
  if (!Array.isArray(tfRaw) || tfRaw.length > 40) {
    return {
      ok: false,
      error: "Doğru/Yanlış soruları geçersiz (en fazla 40 soru).",
    };
  }
  const usedTfIds = new Set<string>();
  const trueFalse: ReadingTrueFalseItem[] = [];
  for (let i = 0; i < tfRaw.length; i++) {
    const tf = tfRaw[i];
    if (!isPlainObject(tf)) {
      return { ok: false, error: `Doğru/Yanlış #${i + 1} geçersiz formatta.` };
    }
    const statement = readString(
      tf.statement,
      `Doğru/Yanlış #${i + 1} ifadesi`,
      500,
      true
    );
    if (!statement.ok) return statement;
    if (typeof tf.answer !== "boolean") {
      return {
        ok: false,
        error: `Doğru/Yanlış #${i + 1} cevabı Doğru veya Yanlış olmalıdır.`,
      };
    }
    const explanation = readString(
      tf.explanation,
      `Doğru/Yanlış #${i + 1} açıklaması`,
      600,
      false
    );
    if (!explanation.ok) return explanation;

    trueFalse.push({
      id: ensureUniqueItemId(tf.id, "tf", i, usedTfIds),
      statement: statement.value,
      answer: tf.answer,
      explanation: explanation.value || undefined,
    });
  }

  const qRaw = raw.questions ?? [];
  if (!Array.isArray(qRaw) || qRaw.length > 40) {
    return {
      ok: false,
      error: "Okuma soruları geçersiz (en fazla 40 soru).",
    };
  }
  const usedQIds = new Set<string>();
  const questions: ReadingQuestionItem[] = [];
  for (let i = 0; i < qRaw.length; i++) {
    const q = qRaw[i];
    if (!isPlainObject(q)) {
      return { ok: false, error: `Okuma sorusu #${i + 1} geçersiz formatta.` };
    }
    const question = readString(
      q.question,
      `Okuma sorusu #${i + 1}`,
      600,
      true
    );
    if (!question.ok) return question;

    const hasOptions = Array.isArray(q.options) && q.options.length > 0;
    if (hasOptions) {
      const rawOpts = q.options as unknown[];
      if (rawOpts.length < 2 || rawOpts.length > 6) {
        return {
          ok: false,
          error: `Okuma sorusu #${i + 1} için 2 ile 6 arasında şık olmalıdır.`,
        };
      }
      const options: string[] = [];
      for (let oIdx = 0; oIdx < rawOpts.length; oIdx++) {
        const opt = readString(
          rawOpts[oIdx],
          `Okuma sorusu #${i + 1} şık ${oIdx + 1}`,
          300,
          true
        );
        if (!opt.ok) return opt;
        options.push(opt.value);
      }
      if (
        typeof q.correctIndex !== "number" ||
        !Number.isInteger(q.correctIndex) ||
        q.correctIndex < 0 ||
        q.correctIndex >= options.length
      ) {
        return {
          ok: false,
          error: `Okuma sorusu #${i + 1} için doğru şık indeksi geçersiz.`,
        };
      }
      questions.push({
        id: ensureUniqueItemId(q.id, "rq", i, usedQIds),
        question: question.value,
        options,
        correctIndex: q.correctIndex,
      });
    } else {
      const sampleAnswer = readString(
        q.sampleAnswer,
        `Okuma sorusu #${i + 1} örnek cevabı`,
        500,
        false
      );
      if (!sampleAnswer.ok) return sampleAnswer;

      let acceptedKeywords: string[] | undefined;
      if (q.acceptedKeywords !== undefined && q.acceptedKeywords !== null) {
        if (!Array.isArray(q.acceptedKeywords) || q.acceptedKeywords.length > 30) {
          return {
            ok: false,
            error: `Okuma sorusu #${i + 1} anahtar kelimeleri geçersiz (en fazla 30).`,
          };
        }
        const kwList: string[] = [];
        for (const kw of q.acceptedKeywords) {
          const kwRes = readString(
            kw,
            `Okuma sorusu #${i + 1} anahtar kelimesi`,
            150,
            false
          );
          if (!kwRes.ok) return kwRes;
          if (kwRes.value) kwList.push(kwRes.value);
        }
        if (kwList.length > 0) acceptedKeywords = kwList;
      }

      questions.push({
        id: ensureUniqueItemId(q.id, "rq", i, usedQIds),
        question: question.value,
        sampleAnswer: sampleAnswer.value || undefined,
        acceptedKeywords,
      });
    }
  }

  const id =
    typeof raw.id === "string" && isSafeId(raw.id.trim()) ? raw.id.trim() : "read-1";

  return {
    ok: true,
    value: {
      id,
      title: titleRes.value || "Okuma Parçası",
      text: textRes.value,
      vocabularyHelp,
      trueFalse,
      questions,
    },
  };
}

export async function POST(req: NextRequest) {
  const ok = await isTeacherAuthenticated();
  if (!ok) {
    return noStoreJson({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!verifySameOrigin(req)) {
    return noStoreJson({ error: "Geçersiz istek kaynağı." }, { status: 403 });
  }

  const parsed = await readJsonBody(req, MAX_UNIT_BODY_BYTES);
  if (!parsed.ok) {
    return noStoreJson({ error: parsed.error }, { status: parsed.status });
  }

  const body = parsed.data;

  const title = readString(body.title, "Ünite başlığı", 200, true);
  if (!title.ok) return noStoreJson({ error: title.error }, { status: 400 });

  const subtitle = readString(body.subtitle, "Alt başlık", 400, false);
  if (!subtitle.ok) return noStoreJson({ error: subtitle.error }, { status: 400 });

  const topicTag = readString(body.topicTag, "Konu etiketi", 100, false);
  if (!topicTag.ok) return noStoreJson({ error: topicTag.error }, { status: 400 });

  const dueDate = readString(body.dueDate, "Teslim tarihi", 50, false);
  if (!dueDate.ok) return noStoreJson({ error: dueDate.error }, { status: 400 });

  const teacherNote = readString(body.teacherNote, "Öğretmen notu", 2000, false);
  if (!teacherNote.ok) {
    return noStoreJson({ error: teacherNote.error }, { status: 400 });
  }

  let unitId: string;
  if (body.id === undefined || body.id === null || body.id === "") {
    unitId = `unit-${Date.now().toString(36)}-${crypto.randomBytes(4).toString("hex")}`;
  } else if (typeof body.id === "string" && isSafeId(body.id.trim())) {
    unitId = body.id.trim();
  } else {
    return noStoreJson(
      {
        error:
          "Ünite kimliği (id) sadece harf, rakam, tire (-), alt çizgi (_) ve nokta (.) içerebilir.",
      },
      { status: 400 }
    );
  }

  const vocabulary = validateVocabulary(body.vocabulary);
  if (!vocabulary.ok) return noStoreJson({ error: vocabulary.error }, { status: 400 });

  const wordBankForBlanks = validateWordBank(body.wordBankForBlanks);
  if (!wordBankForBlanks.ok) {
    return noStoreJson({ error: wordBankForBlanks.error }, { status: 400 });
  }

  const grammar = validateGrammar(body.grammar);
  if (!grammar.ok) return noStoreJson({ error: grammar.error }, { status: 400 });

  const fillBlanks = validateFillBlanks(body.fillBlanks);
  if (!fillBlanks.ok) return noStoreJson({ error: fillBlanks.error }, { status: 400 });

  const multipleChoice = validateMultipleChoice(body.multipleChoice);
  if (!multipleChoice.ok) {
    return noStoreJson({ error: multipleChoice.error }, { status: 400 });
  }

  const reading = validateReading(body.reading);
  if (!reading.ok) return noStoreJson({ error: reading.error }, { status: 400 });

  const now = new Date().toISOString();
  const createdAt =
    typeof body.createdAt === "string" && !Number.isNaN(Date.parse(body.createdAt))
      ? body.createdAt
      : now;

  const unit: HomeworkUnit = {
    id: unitId,
    title: title.value,
    subtitle: subtitle.value,
    topicTag: topicTag.value || "Çalışma",
    language:
      body.language === "tr" ? "tr" : body.language === "en" ? "en" : undefined,
    published: Boolean(body.published),
    createdAt,
    updatedAt: now,
    dueDate: dueDate.value || undefined,
    teacherNote: teacherNote.value || undefined,
    vocabulary: vocabulary.value,
    wordBankForBlanks: wordBankForBlanks.value,
    grammar: grammar.value,
    fillBlanks: fillBlanks.value,
    multipleChoice: multipleChoice.value,
    reading: reading.value,
  };

  try {
    const saved = await upsertUnit(unit);
    return noStoreJson({ ok: true, unit: saved });
  } catch (err) {
    console.error("POST /api/admin/units error:", err);
    return noStoreJson(
      { error: "Ödev kaydedilirken hata oluştu." },
      { status: 500 }
    );
  }
}

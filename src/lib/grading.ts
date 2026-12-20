export function normalizeAnswer(input: string): string {
  if (typeof input !== "string") return "";

  return input
    .normalize("NFKC")
    // Remove invisible zero-width / BOM characters from mobile copy-paste
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    // Normalize Turkish dotted capital İ before toLowerCase() to avoid "i\u0307"
    .replace(/\u0130/g, "i")
    .toLowerCase()
    .replace(/\u0307/g, "")
    // Map Turkish dotless ı -> i so Turkish Q keyboard typos in English answers grade fairly
    .replace(/\u0131/g, "i")
    // Normalize smart quotes, backticks, primes, and fullwidth apostrophes
    .replace(/[\u2018\u2019\u201A\u201B\u02B9\u02BC\u2032\uFF07`´]/g, "'")
    // Preserve decimal points between digits while turning other dots into spaces
    .replace(/(\d)\.(\d)/g, "$1\u0000$2")
    .replace(/[.,!?;:"\u201C\u201D\u201E\u00AB\u00BB()[\]{}\u2026\u2013\u2014]/g, " ")
    .replace(/\u0000/g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Expands unambiguous English contractions on an already-normalized string
 * so equivalent forms (e.g. "hasn't got" vs "has not got", "'ve got" vs "have got") match.
 */
function expandContractions(normalized: string): string {
  if (!normalized) return "";

  return normalized
    .replace(/(^|\s)'ve(?=\s|$)/g, "$1have")
    .replace(/(^|\s)'s got(?=\s|$)/g, "$1has got")
    .replace(/\b(he|she|it)'s got\b/g, "$1 has got")
    .replace(/\bcan't\b/g, "cannot")
    .replace(/\bcan not\b/g, "cannot")
    .replace(/\bwon't\b/g, "will not")
    .replace(/\bshan't\b/g, "shall not")
    .replace(
      /\b(are|could|did|does|do|had|has|have|is|must|need|should|was|were|would)n't\b/g,
      "$1 not"
    )
    .replace(/\bi'm\b/g, "i am")
    .replace(/\b(you|we|they)'re\b/g, "$1 are")
    .replace(/\b(i|you|we|they)'ve\b/g, "$1 have")
    .replace(/\b(i|you|he|she|it|we|they)'ll\b/g, "$1 will")
    .replace(/\s+/g, " ")
    .trim();
}

function isNegativeText(text: string): boolean {
  const tokens = text.split(" ");
  return tokens.some(
    (t) => t === "no" || t === "not" || t === "never" || t === "cannot" || t.endsWith("n't")
  );
}

/**
 * Matches a phrase on whole-token boundaries (preventing substring false positives
 * like "eyes" matching "yes", "piano" matching "no", or "he hasn't" matching "he has").
 */
function containsWholePhrase(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  if (haystack === needle) return true;

  const hTokens = haystack.split(" ");
  const nTokens = needle.split(" ");
  if (nTokens.length > hTokens.length) return false;

  const needleIsNegative = isNegativeText(needle);
  const haystackStartsWithNo = hTokens[0] === "no";
  const needleStartsWithNo = nTokens[0] === "no";

  // Do not let a positive keyword match a negative response starting with "no"
  if (!needleIsNegative && haystackStartsWithNo && !needleStartsWithNo) {
    return false;
  }

  for (let i = 0; i <= hTokens.length - nTokens.length; i++) {
    let matched = true;
    for (let j = 0; j < nTokens.length; j++) {
      if (hTokens[i + j] !== nTokens[j]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      // Reject if a positive phrase is immediately negated (e.g. "he has not" for "he has")
      const nextToken = hTokens[i + nTokens.length];
      if (!needleIsNegative && (nextToken === "not" || nextToken === "never")) {
        continue;
      }
      return true;
    }
  }

  return false;
}

export function checkBlankAnswer(
  studentInput: string,
  acceptedPattern: string
): boolean {
  if (typeof studentInput !== "string" || typeof acceptedPattern !== "string") {
    return false;
  }

  const normalizedStudent = normalizeAnswer(studentInput);
  if (!normalizedStudent) return false;
  const expandedStudent = expandContractions(normalizedStudent);

  const acceptedOptions = acceptedPattern
    .split("|")
    .map((opt) => normalizeAnswer(opt))
    .filter(Boolean);

  if (acceptedOptions.length === 0) return false;

  return acceptedOptions.some(
    (opt) => opt === normalizedStudent || expandContractions(opt) === expandedStudent
  );
}

export function formatPrimaryAnswer(acceptedPattern: string): string {
  if (typeof acceptedPattern !== "string") return "";
  return (
    acceptedPattern
      .split("|")
      .map((part) => part.trim())
      .find((part) => part.length > 0) || ""
  );
}

export function checkShortTextAnswer(
  studentInput: string,
  sampleAnswer?: string,
  acceptedKeywords?: string[]
): boolean {
  if (typeof studentInput !== "string") return false;

  const normalized = normalizeAnswer(studentInput);
  if (!normalized) return false;
  const expanded = expandContractions(normalized);

  if (typeof sampleAnswer === "string" && sampleAnswer.trim()) {
    const sampleVariants = sampleAnswer
      .split("|")
      .map((v) => normalizeAnswer(v))
      .filter(Boolean);
    for (const variant of sampleVariants) {
      if (normalized === variant || expanded === expandContractions(variant)) {
        return true;
      }
    }
  }

  if (Array.isArray(acceptedKeywords) && acceptedKeywords.length > 0) {
    return acceptedKeywords.some((kw) => {
      if (typeof kw !== "string") return false;
      const nkw = normalizeAnswer(kw);
      if (!nkw) return false;
      const expandedKw = expandContractions(nkw);
      return (
        containsWholePhrase(normalized, nkw) ||
        containsWholePhrase(expanded, expandedKw)
      );
    });
  }

  return false;
}

export function countBlanks(sentence: string): number {
  if (typeof sentence !== "string") return 1;
  const matches = sentence.match(/___+/g);
  return matches ? matches.length : 1;
}

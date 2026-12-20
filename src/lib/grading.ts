export function normalizeAnswer(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[.,!?;:"()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function checkBlankAnswer(
  studentInput: string,
  acceptedPattern: string
): boolean {
  const normalizedStudent = normalizeAnswer(studentInput);
  if (!normalizedStudent) return false;

  const acceptedOptions = acceptedPattern
    .split("|")
    .map((opt) => normalizeAnswer(opt))
    .filter(Boolean);

  return acceptedOptions.includes(normalizedStudent);
}

export function formatPrimaryAnswer(acceptedPattern: string): string {
  return acceptedPattern.split("|")[0]?.trim() || acceptedPattern;
}

export function checkShortTextAnswer(
  studentInput: string,
  sampleAnswer?: string,
  acceptedKeywords?: string[]
): boolean {
  const normalized = normalizeAnswer(studentInput);
  if (!normalized) return false;

  if (sampleAnswer && normalized === normalizeAnswer(sampleAnswer)) {
    return true;
  }

  if (acceptedKeywords && acceptedKeywords.length > 0) {
    return acceptedKeywords.some((kw) => {
      const nkw = normalizeAnswer(kw);
      return nkw && (normalized === nkw || normalized.includes(nkw));
    });
  }

  return false;
}

export function countBlanks(sentence: string): number {
  const matches = sentence.match(/___+/g);
  return matches ? matches.length : 1;
}

import { NextRequest, NextResponse } from "next/server";

// Curated valid 2-letter and ultra-common short English words for instant validation
const VALID_SHORT_WORDS = new Set([
  "am", "an", "as", "at", "ax", "be", "by", "do", "ex", "go", "ha", "he", "hi",
  "id", "if", "in", "is", "it", "ma", "me", "my", "no", "of", "oh", "ok", "on",
  "or", "ox", "pa", "pi", "re", "so", "to", "up", "us", "we", "yo",
]);

async function checkDictionaryApi(word: string): Promise<{ valid: boolean; meaning?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeout);

    if (!res.ok) return { valid: false };
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0 && Array.isArray(data[0]?.meanings) && data[0].meanings.length > 0) {
      const firstDef = data[0]?.meanings?.[0]?.definitions?.[0]?.definition;
      return { valid: true, meaning: typeof firstDef === "string" ? firstDef : undefined };
    }
    return { valid: false };
  } catch {
    return { valid: false };
  }
}

async function checkGoogleWordsBankFallback(word: string): Promise<{ valid: boolean; meaning?: string }> {
  // 1. Google Search definition lookup fallback
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const googleUrl = `https://www.google.com/search?q=define+${encodeURIComponent(word)}&hl=en`;
    const res = await fetch(googleUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const html = await res.text();
      const hasDictionaryCard =
        html.includes('data-dobid="hdw"') ||
        html.includes("Definitions from Oxford Languages") ||
        (html.includes("Dictionary") && /<span[^>]*>(noun|verb|adjective|adverb|pronoun|preposition|conjunction|interjection)<\/span>/i.test(html));
      if (hasDictionaryCard) {
        return { valid: true, meaning: "Verified via Google Dictionary" };
      }
    }
  } catch {
    // Fall through to Datamuse lexical word bank check
  }

  // 2. Datamuse lexical check (requires exact spelling match AND at least one dictionary definition)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const dmRes = await fetch(
      `https://api.datamuse.com/words?sp=${encodeURIComponent(word)}&md=d&max=1`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (dmRes.ok) {
      const items = await dmRes.json();
      if (
        Array.isArray(items) &&
        items.length > 0 &&
        typeof items[0]?.word === "string" &&
        items[0].word.toLowerCase() === word &&
        Array.isArray(items[0]?.defs) &&
        items[0].defs.length > 0
      ) {
        return { valid: true, meaning: String(items[0].defs[0]).replace(/^[a-z]+\t/, "") };
      }
    }
  } catch {
    // Ignore
  }

  return { valid: false };
}

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("word") || "").trim().toLowerCase();

  if (!/^[a-z]{2,}$/.test(raw)) {
    return NextResponse.json({
      valid: false,
      word: raw,
      reason: "Word must contain only English letters (A-Z) and be at least 2 letters long.",
    });
  }

  if (VALID_SHORT_WORDS.has(raw)) {
    return NextResponse.json({ valid: true, word: raw, source: "short-bank" });
  }

  const dictResult = await checkDictionaryApi(raw);
  if (dictResult.valid) {
    return NextResponse.json({
      valid: true,
      word: raw,
      source: "dictionaryapi",
      meaning: dictResult.meaning,
    });
  }

  const googleFallback = await checkGoogleWordsBankFallback(raw);
  if (googleFallback.valid) {
    return NextResponse.json({
      valid: true,
      word: raw,
      source: "google-fallback",
      meaning: googleFallback.meaning,
    });
  }

  return NextResponse.json({
    valid: false,
    word: raw,
    reason: `"${raw.toUpperCase()}" does not exist in the English vocabulary or has no recognized meaning.`,
  });
}

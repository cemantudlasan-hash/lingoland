'use server';

/**
 * @fileOverview A flow that generates flashcard definitions, translations, and context clues.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const GenerateFlashcardInputSchema = z.object({
  word: z.string().describe('The unknown word or phrase highlighted by the student.'),
  context: z.string().optional().describe('The surrounding sentence or paragraph where the word was found, to provide context.'),
});
export type GenerateFlashcardInput = z.infer<typeof GenerateFlashcardInputSchema>;

const FlashcardContentSchema = z.object({
  definition: z.string().describe('A simple, clear English definition of the word or phrase.'),
  translation: z.string().describe('A brief translation or simple explanation of the word in Thai, or a simple English synonym if it cannot be translated.'),
  exampleSentence: z.string().describe('An example sentence showing the word used in a natural context (different from the highlighted context, but matching its grammatical usage).'),
  hint: z.string().describe('A short mnemonic or memory aid to help the student learn and recall this word.'),
  emoji: z.string().describe('A single representative emoji that visually captures the meaning of this word or phrase. E.g. "happy" -> "😊", "tree" -> "🌳", "science" -> "🔬".'),
  pronunciation: z.string().optional().describe('Accurate phonetic pronunciation or IPA transcription of the word, e.g. "/ɪɡˈzɔːstɪd/" or "ig-ZAW-stid".'),
});

const GenerateFlashcardOutputSchema = z.object({
  card: FlashcardContentSchema,
});
export type GenerateFlashcardOutput = z.infer<typeof GenerateFlashcardOutputSchema>;

const prompt = ai.definePrompt({
  name: 'generateFlashcardPrompt',
  input: { schema: GenerateFlashcardInputSchema },
  output: { schema: GenerateFlashcardOutputSchema },
  prompt: `You are an expert ESL tutor and language coach.
Generate flashcard learning content for the word or phrase: "{{word}}"

{{#if context}}
The word was found in this context:
"{{context}}"
Please use this context to determine the correct meaning and grammatical part of speech of "{{word}}".
{{/if}}

Provide:
1. A simple, clear definition in English.
2. A brief translation or simple explanation of the word in Thai.
3. A brand new example sentence demonstrating its usage.
4. A memorable, creative mnemonic hint or memory aid.
5. A single representative emoji that visually represents the word or phrase.
6. An accurate phonetic pronunciation guide (IPA or phonetic respelling, e.g. /ɪɡˈzɔːstɪd/ or "ig-ZAW-stid").
`,
});

const generateFlashcardFlow = ai.defineFlow(
  {
    name: 'generateFlashcardFlow',
    inputSchema: GenerateFlashcardInputSchema,
    outputSchema: GenerateFlashcardOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);

async function getFlashcardFallback(input: GenerateFlashcardInput): Promise<GenerateFlashcardOutput> {
  const cleanWord = input.word.trim() || 'vocabulary';
  const capitalized = cleanWord.charAt(0).toUpperCase() + cleanWord.slice(1);

  let definition = `A key English word or expression ("${cleanWord}") used to convey meaning clearly in context.`;
  let pronunciation = cleanWord;
  let exampleSentence = input.context
    ? `Learning how "${cleanWord}" fits in a sentence helps you remember it naturally.`
    : `${capitalized} is a useful word to practice in everyday English conversation.`;
  let translation = `คำศัพท์ภาษาอังกฤษ: ${cleanWord}`;

  await Promise.all([
    (async () => {
      try {
        const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord.toLowerCase())}`);
        if (res.ok) {
          const data = await res.json();
          const entry = Array.isArray(data) ? data[0] : null;
          if (entry?.phonetic) pronunciation = entry.phonetic;
          else if (Array.isArray(entry?.phonetics)) {
            const p = entry.phonetics.find((item: { text?: string }) => item?.text);
            if (p?.text) pronunciation = p.text;
          }
          const meanings = Array.isArray(entry?.meanings) ? entry.meanings : [];
          for (const m of meanings) {
            const defs = Array.isArray(m?.definitions) ? m.definitions : [];
            if (defs[0]?.definition) {
              definition = defs[0].definition;
            }
            const withExample = defs.find((d: { example?: string }) => d?.example);
            if (withExample?.example) {
              exampleSentence = withExample.example;
            }
            if (defs[0]?.definition) break;
          }
        }
      } catch {
        // Keep default definition
      }
    })(),
    (async () => {
      try {
        const trRes = await fetch(
          `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=th&dt=t&q=${encodeURIComponent(cleanWord)}`
        );
        if (trRes.ok) {
          const trData = await trRes.json();
          const translatedText = trData?.[0]?.map((seg: any[]) => seg?.[0] || '').join('').trim();
          if (translatedText && translatedText.toLowerCase() !== cleanWord.toLowerCase()) {
            translation = translatedText;
          }
        }
      } catch {
        // Keep default translation
      }
    })(),
  ]);

  return {
    card: {
      definition,
      translation,
      exampleSentence,
      hint: `Picture "${cleanWord}" in a vivid real-life scene to lock its meaning into memory.`,
      emoji: '📘',
      pronunciation,
    },
  };
}

export async function generateFlashcardContent(
  input: GenerateFlashcardInput
): Promise<GenerateFlashcardOutput> {
  try {
    const res = await generateFlashcardFlow(input);
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateFlashcardContent fallback:', err);
    return await getFlashcardFallback(input);
  }
}

'use server';

import { ai } from '@/ai/genkit';
import { GenerateSpellingBeeWordInputSchema, GenerateSpellingBeeWordOutputSchema, type GenerateSpellingBeeWordInput, type GenerateSpellingBeeWordOutput } from '@/ai/flows/schemas/spelling-bee-schema';

const prompt = ai.definePrompt({
  name: 'generateSpellingBeeWordPrompt',
  input: {schema: GenerateSpellingBeeWordInputSchema},
  output: {schema: GenerateSpellingBeeWordOutputSchema},
  prompt: `You are an expert ESL teacher creating a word for a Spelling Bee.

  Your task is to generate a single, common English word appropriate for a {{difficulty}} level student.

  Difficulty Guidelines:
  - 'beginner': A simple, short word (4-6 letters) that is easy to spell.
  - 'intermediate': A slightly more complex word (6-9 letters) with common spelling patterns.
  - 'advanced': A more challenging word (9+ letters) that may have tricky spelling.

  For the word, you must provide:
  1.  The word itself (no spaces or hyphens).
  2.  A simple definition of the word.
  3.  An example sentence that uses the word in context.

  {{#if usedWords}}
  IMPORTANT: Do not generate any of the following words as they have already been used:
  {{#each usedWords}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateSpellingBeeWordFlow = ai.defineFlow(
  {
    name: 'generateSpellingBeeWordFlow',
    inputSchema: GenerateSpellingBeeWordInputSchema,
    outputSchema: GenerateSpellingBeeWordOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return {
        word: output!.word.trim().split(' ')[0], // Ensure single word
        definition: output!.definition,
        exampleSentence: output!.exampleSentence,
    };
  }
);

const SPELLING_BEE_FALLBACKS: Record<
  GenerateSpellingBeeWordInput['difficulty'],
  GenerateSpellingBeeWordOutput[]
> = {
  beginner: [
    {
      word: 'garden',
      definition: 'A piece of ground used for growing flowers, fruit, or vegetables.',
      exampleSentence: 'We planted tomatoes and sunflowers in the garden.',
    },
    {
      word: 'planet',
      definition: 'A large round object in space that moves around a star.',
      exampleSentence: 'Earth is the third planet from the Sun.',
    },
    {
      word: 'bridge',
      definition: 'A structure built over a river or road so people can cross.',
      exampleSentence: 'The stone bridge connects the two sides of the town.',
    },
    {
      word: 'candle',
      definition: 'A stick of wax with a string inside that burns to give light.',
      exampleSentence: 'She lit a scented candle on the dining table.',
    },
  ],
  intermediate: [
    {
      word: 'umbrella',
      definition: 'A folding device held in the hand to protect against rain or sun.',
      exampleSentence: 'Remember to bring an umbrella because the sky looks cloudy.',
    },
    {
      word: 'calendar',
      definition: 'A chart or series of pages showing the days, weeks, and months of a year.',
      exampleSentence: 'I marked the exam date on my wall calendar.',
    },
    {
      word: 'treasure',
      definition: 'A collection of valuable objects such as gold, silver, or jewels.',
      exampleSentence: 'The explorers searched the island for hidden treasure.',
    },
    {
      word: 'journey',
      definition: 'An act of traveling from one place to another.',
      exampleSentence: 'Their train journey across the mountains took six hours.',
    },
  ],
  advanced: [
    {
      word: 'phenomenon',
      definition: 'A remarkable fact or event that can be observed and studied.',
      exampleSentence: 'The northern lights are a breathtaking natural phenomenon.',
    },
    {
      word: 'entrepreneur',
      definition: 'A person who starts and runs a business, taking on financial risks.',
      exampleSentence: 'The young entrepreneur launched an eco-friendly delivery service.',
    },
    {
      word: 'conscientious',
      definition: 'Wishing to do one’s work or duty well and thoroughly.',
      exampleSentence: 'She is a conscientious student who always double-checks her essays.',
    },
    {
      word: 'architecture',
      definition: 'The art and science of designing and constructing buildings.',
      exampleSentence: 'The city is famous for its blend of modern and classical architecture.',
    },
  ],
};

function getSpellingBeeFallback(
  input: GenerateSpellingBeeWordInput
): GenerateSpellingBeeWordOutput {
  const pool = SPELLING_BEE_FALLBACKS[input.difficulty] ?? SPELLING_BEE_FALLBACKS.beginner;
  const used = new Set((input.usedWords ?? []).map((w) => w.trim().toLowerCase()));
  const available = pool.filter((item) => !used.has(item.word.toLowerCase()));
  return available[0] ?? pool[0];
}

export async function generateSpellingBeeWord(
  input: GenerateSpellingBeeWordInput
): Promise<GenerateSpellingBeeWordOutput> {
  try {
    const res = await generateSpellingBeeWordFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateSpellingBeeWordFlow');
  } catch (err) {
    console.warn('generateSpellingBeeWord fallback triggered:', err);
    return getSpellingBeeFallback(input);
  }
}

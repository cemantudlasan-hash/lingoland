
'use server';

/**
 * @fileOverview A flow that generates a sentence for a running dictation game.
 * - generateDictationSentence - A function that generates a sentence.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateDictationSentenceInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  usedSentences: z.array(z.string()).optional().describe('A list of sentences that have already been used to avoid repetition.'),
});
export type GenerateDictationSentenceInput = z.infer<typeof GenerateDictationSentenceInputSchema>;

const GenerateDictationSentenceOutputSchema = z.object({
  sentence: z.string().describe('A single, grammatically correct sentence appropriate for the difficulty level.'),
});
export type GenerateDictationSentenceOutput = z.infer<typeof GenerateDictationSentenceOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateDictationSentencePrompt',
  input: {schema: GenerateDictationSentenceInputSchema},
  output: {schema: GenerateDictationSentenceOutputSchema},
  prompt: `You are an expert ESL teacher. Create a single sentence for a running dictation game for a {{difficulty}}-level student.
  
  The sentence should be grammatically correct and easy to remember after seeing it for a few seconds.
  - For 'beginner', use 5-7 words.
  - For 'intermediate', use 8-12 words.
  - For 'advanced', use 12-16 words with more complex structure.
  
  Do not include any special characters like quotes.

  {{#if usedSentences}}
  IMPORTANT: Do not generate any of the following sentences as they have already been used:
  {{#each usedSentences}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateDictationSentenceFlow = ai.defineFlow(
  {
    name: 'generateDictationSentenceFlow',
    inputSchema: GenerateDictationSentenceInputSchema,
    outputSchema: GenerateDictationSentenceOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

const DICTATION_FALLBACKS: Record<
  GenerateDictationSentenceInput['difficulty'],
  string[]
> = {
  beginner: [
    'The brown dog sleeps near the window.',
    'She drinks warm tea every morning.',
    'Two birds are singing in the garden.',
    'We walk to the park after lunch.',
  ],
  intermediate: [
    'The students finished their science project before the afternoon bell rang.',
    'Whenever it rains on Saturday, my family plays board games together.',
    'He carefully packed his camera and notebook for the weekend trip.',
    'A friendly baker gave us fresh bread from the early morning oven.',
  ],
  advanced: [
    'Although the mountain trail was steep and rocky, the breathtaking view rewarded every step.',
    'Scientists recently discovered an ancient riverbed buried beneath layers of desert sand.',
    'By collaborating across different time zones, the engineering team completed the prototype ahead of schedule.',
    'Clear communication during unexpected delays helps travelers stay calm and adapt their plans.',
  ],
};

function getDictationFallback(
  input: GenerateDictationSentenceInput
): GenerateDictationSentenceOutput {
  const pool = DICTATION_FALLBACKS[input.difficulty] ?? DICTATION_FALLBACKS.beginner;
  const used = new Set((input.usedSentences ?? []).map((s) => s.trim().toLowerCase()));
  const unused = pool.filter((s) => !used.has(s.toLowerCase()));
  const candidates = unused.length > 0 ? unused : pool;
  return { sentence: candidates[Math.floor(Math.random() * candidates.length)] };
}

export async function generateDictationSentence(
  input: GenerateDictationSentenceInput
): Promise<GenerateDictationSentenceOutput> {
  try {
    const res = await generateDictationSentenceFlow(input);
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateDictationSentence fallback:', err);
    return getDictationFallback(input);
  }
}

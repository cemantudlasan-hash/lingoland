
'use server';

/**
 * @fileOverview A flow that generates a sentence scramble exercise.
 * - generateSentenceScramble - A function that generates a sentence scramble exercise.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateSentenceScrambleInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  usedSentences: z.array(z.string()).optional().describe('A list of correct sentences that have already been used to avoid repetition.'),
});
export type GenerateSentenceScrambleInput = z.infer<typeof GenerateSentenceScrambleInputSchema>;

const GenerateSentenceScrambleOutputSchema = z.object({
  scrambledSentence: z.array(z.string()).describe('An array of words representing the scrambled sentence.'),
  correctSentence: z.string().describe('The correct, unscrambled sentence.'),
});
export type GenerateSentenceScrambleOutput = z.infer<typeof GenerateSentenceScrambleOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateSentenceScramblePrompt',
  input: {schema: GenerateSentenceScrambleInputSchema},
  output: {schema: GenerateSentenceScrambleOutputSchema},
  prompt: `You are an expert ESL teacher. Create a sentence scramble exercise for a {{difficulty}}-level student.
  
  Generate a single, grammatically correct sentence appropriate for the difficulty level.
  Then, scramble the words of that sentence.
  
  - For 'beginner', use 5-7 words.
  - For 'intermediate', use 8-12 words.
  - For 'advanced', use 12-16 words and a more complex sentence structure.

  Provide the scrambled words as an array of strings and the original correct sentence as a string.

  {{#if usedSentences}}
  IMPORTANT: Do not generate a sentence that has already been used. Avoid these correct sentences:
  {{#each usedSentences}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateSentenceScrambleFlow = ai.defineFlow(
  {
    name: 'generateSentenceScrambleFlow',
    inputSchema: GenerateSentenceScrambleInputSchema,
    outputSchema: GenerateSentenceScrambleOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

const SENTENCE_SCRAMBLE_FALLBACKS: Record<
  GenerateSentenceScrambleInput['difficulty'],
  string[]
> = {
  beginner: [
    'The cat sleeps on the warm sofa.',
    'She likes to read books every morning.',
    'We walk to school together every day.',
    'My friend has a bright blue bicycle.',
  ],
  intermediate: [
    'Although it was raining, we decided to visit the museum.',
    'She has been practicing the piano since she was seven.',
    'The students finished their science project before the deadline.',
    'If you study regularly, your English will improve quickly.',
  ],
  advanced: [
    'Having completed the demanding research paper, she finally took a well-deserved break.',
    'Not only did the orchestra perform brilliantly, but the acoustics also enhanced every note.',
    'Regardless of the unexpected delays, the expedition reached the mountain summit safely.',
    'Had we known about the traffic congestion earlier, we would have taken the train.',
  ],
};

function getSentenceScrambleFallback(
  input: GenerateSentenceScrambleInput
): GenerateSentenceScrambleOutput {
  const pool = SENTENCE_SCRAMBLE_FALLBACKS[input.difficulty] ?? SENTENCE_SCRAMBLE_FALLBACKS.beginner;
  const used = new Set((input.usedSentences ?? []).map((s) => s.trim().toLowerCase()));
  const available = pool.filter((s) => !used.has(s.trim().toLowerCase()));
  const correctSentence = available[0] ?? pool[0];
  const words = correctSentence.split(/\s+/);
  // Rotate/interleave deterministically so the scrambled order differs from the original
  const scrambledSentence =
    words.length > 1
      ? [...words.slice(Math.ceil(words.length / 2)), ...words.slice(0, Math.ceil(words.length / 2))].reverse()
      : words;
  return { scrambledSentence, correctSentence };
}

export async function generateSentenceScramble(
  input: GenerateSentenceScrambleInput
): Promise<GenerateSentenceScrambleOutput> {
  try {
    const res = await generateSentenceScrambleFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateSentenceScrambleFlow');
  } catch (err) {
    console.warn('generateSentenceScramble fallback triggered:', err);
    return getSentenceScrambleFallback(input);
  }
}

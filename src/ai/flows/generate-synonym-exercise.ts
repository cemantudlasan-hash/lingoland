
'use server';

/**
 * @fileOverview A flow that generates a synonym-matching exercise.
 * - generateSynonymExercise - A function that creates a word, its synonym, and distractors.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateSynonymExerciseInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  usedWords: z.array(z.string()).optional().describe('A list of words already used in this session to ensure variety.'),
});
export type GenerateSynonymExerciseInput = z.infer<typeof GenerateSynonymExerciseInputSchema>;

const GenerateSynonymExerciseOutputSchema = z.object({
  word: z.string().describe('The target word for which a synonym is needed.'),
  correctSynonym: z.string().describe('The correct synonym for the target word.'),
  options: z.array(z.string()).length(4).describe('An array of 4 words, including the correct synonym and three incorrect but plausible distractors.'),
});
export type GenerateSynonymExerciseOutput = z.infer<typeof GenerateSynonymExerciseOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateSynonymExercisePrompt',
  input: {schema: GenerateSynonymExerciseInputSchema},
  output: {schema: GenerateSynonymExerciseOutputSchema},
  prompt: `You are an expert ESL teacher creating a vocabulary quiz.
  
  Please generate a synonym-matching question for a {{difficulty}}-level student.

  Provide:
  1. A target word.
  2. The correct synonym for that word.
  3. A list of 4 multiple-choice options, which includes the correct synonym and three other plausible but incorrect words (distractors). Ensure the options are shuffled.

  The complexity of the word and the subtlety of the distractors should be appropriate for the {{difficulty}} level.
  
  {{#if usedWords}}
  The target word should not be any of the following:
  {{#each usedWords}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateSynonymExerciseFlow = ai.defineFlow(
  {
    name: 'generateSynonymExerciseFlow',
    inputSchema: GenerateSynonymExerciseInputSchema,
    outputSchema: GenerateSynonymExerciseOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);


const SYNONYM_FALLBACKS: Record<
  GenerateSynonymExerciseInput['difficulty'],
  GenerateSynonymExerciseOutput[]
> = {
  beginner: [
    {
      word: 'happy',
      correctSynonym: 'joyful',
      options: ['joyful', 'angry', 'sleepy', 'cold'],
    },
    {
      word: 'fast',
      correctSynonym: 'quick',
      options: ['heavy', 'quick', 'quiet', 'tall'],
    },
    {
      word: 'big',
      correctSynonym: 'large',
      options: ['tiny', 'dark', 'large', 'soft'],
    },
    {
      word: 'start',
      correctSynonym: 'begin',
      options: ['finish', 'sleep', 'break', 'begin'],
    },
  ],
  intermediate: [
    {
      word: 'brave',
      correctSynonym: 'courageous',
      options: ['courageous', 'timid', 'careless', 'nervous'],
    },
    {
      word: 'ancient',
      correctSynonym: 'old',
      options: ['modern', 'old', 'fragile', 'bright'],
    },
    {
      word: 'assist',
      correctSynonym: 'help',
      options: ['ignore', 'delay', 'help', 'refuse'],
    },
    {
      word: 'wealthy',
      correctSynonym: 'rich',
      options: ['poor', 'generous', 'hungry', 'rich'],
    },
  ],
  advanced: [
    {
      word: 'ubiquitous',
      correctSynonym: 'omnipresent',
      options: ['omnipresent', 'scarce', 'temporary', 'obscure'],
    },
    {
      word: 'ephemeral',
      correctSynonym: 'fleeting',
      options: ['permanent', 'fleeting', 'rigid', 'abundant'],
    },
    {
      word: 'meticulous',
      correctSynonym: 'thorough',
      options: ['hasty', 'indifferent', 'thorough', 'reckless'],
    },
    {
      word: 'resilient',
      correctSynonym: 'adaptable',
      options: ['fragile', 'stubborn', 'apathetic', 'adaptable'],
    },
  ],
};

function getSynonymFallback(
  input: GenerateSynonymExerciseInput
): GenerateSynonymExerciseOutput {
  const pool = SYNONYM_FALLBACKS[input.difficulty] ?? SYNONYM_FALLBACKS.beginner;
  const used = new Set((input.usedWords ?? []).map((w) => w.trim().toLowerCase()));
  const available = pool.filter((item) => !used.has(item.word.toLowerCase()));
  return available[0] ?? pool[0];
}

export async function generateSynonymExercise(
  input: GenerateSynonymExerciseInput
): Promise<GenerateSynonymExerciseOutput> {
  try {
    const res = await generateSynonymExerciseFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateSynonymExerciseFlow');
  } catch (err) {
    console.warn('generateSynonymExercise fallback triggered:', err);
    return getSynonymFallback(input);
  }
}

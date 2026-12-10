
'use server';

/**
 * @fileOverview A flow that generates a vocabulary exercise with word-definition pairs.
 * - generateVocabExercise - A function that generates a vocabulary exercise.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateVocabExerciseInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  count: z.number().int().positive().describe('The number of word-definition pairs to generate.'),
  usedWords: z.array(z.string()).optional().describe('A list of words that have already been used in this session to avoid repetition.'),
  category: z.string().optional().describe('An optional category or theme to focus the vocabulary on.'),
  salt: z.number().optional().describe('A random value to prevent cached or repetitive responses.'),
});
export type GenerateVocabExerciseInput = z.infer<typeof GenerateVocabExerciseInputSchema>;

const WordDefinitionPairSchema = z.object({
    word: z.string().describe('A single vocabulary word.'),
    definition: z.string().describe('The definition of the word.'),
});

const GenerateVocabExerciseOutputSchema = z.object({
  pairs: z.array(WordDefinitionPairSchema).describe('An array of word-definition pairs.'),
});
export type GenerateVocabExerciseOutput = z.infer<typeof GenerateVocabExerciseOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateVocabExercisePrompt',
  input: {schema: GenerateVocabExerciseInputSchema},
  output: {schema: GenerateVocabExerciseOutputSchema},
  prompt: `You are an expert ESL teacher. Generate {{count}} vocabulary words with their corresponding definitions, appropriate for a {{difficulty}} level student.
  
  {{#if category}}
  The words should be strictly related to the theme or category: **{{category}}**.
  {{/if}}

  Ensure the words are distinct and the definitions are clear and concise. 
  
  {{#if usedWords}}
  IMPORTANT: Do not generate any of the following words as they have already been used:
  {{#each usedWords}}
  - {{this}}
  {{/each}}
  {{/if}}

  Be creative! Avoid using the same basic words repeatedly. Try to find interesting but level-appropriate synonyms and concepts.
  `,
});

const generateVocabExerciseFlow = ai.defineFlow(
  {
    name: 'generateVocabExerciseFlow',
    inputSchema: GenerateVocabExerciseInputSchema,
    outputSchema: GenerateVocabExerciseOutputSchema,
  },
  async input => {
    const {output} = await prompt(input, { config: { temperature: 1.2 } });
    return output!;
  }
);

const VOCAB_FALLBACKS: Record<
  GenerateVocabExerciseInput['difficulty'],
  Array<{ word: string; definition: string }>
> = {
  beginner: [
    { word: 'cheerful', definition: 'Noticeably happy and optimistic.' },
    { word: 'ancient', definition: 'Belonging to the very distant past.' },
    { word: 'discover', definition: 'To find something for the first time.' },
    { word: 'polite', definition: 'Showing good manners and respect for others.' },
    { word: 'journey', definition: 'An act of traveling from one place to another.' },
    { word: 'bright', definition: 'Giving out or reflecting a lot of light.' },
  ],
  intermediate: [
    { word: 'adapt', definition: 'To adjust or change to suit new conditions.' },
    { word: 'collaborate', definition: 'To work jointly with others on an activity.' },
    { word: 'generous', definition: 'Willing to give or share more than is expected.' },
    { word: 'obstacle', definition: 'A thing that blocks one’s way or prevents progress.' },
    { word: 'reliable', definition: 'Consistently good in quality or performance; able to be trusted.' },
    { word: 'vivid', definition: 'Producing powerful feelings or strong, clear images in the mind.' },
  ],
  advanced: [
    { word: 'ephemeral', definition: 'Lasting for a very short time.' },
    { word: 'pragmatic', definition: 'Dealing with things sensibly and realistically.' },
    { word: 'eloquent', definition: 'Fluent or persuasive in speaking or writing.' },
    { word: 'ambiguous', definition: 'Open to more than one interpretation; not having one obvious meaning.' },
    { word: 'ubiquitous', definition: 'Present, appearing, or found everywhere.' },
    { word: 'resilient', definition: 'Able to withstand or recover quickly from difficult conditions.' },
  ],
};

function getVocabExerciseFallback(
  input: GenerateVocabExerciseInput
): GenerateVocabExerciseOutput {
  const pool = VOCAB_FALLBACKS[input.difficulty] ?? VOCAB_FALLBACKS.beginner;
  const used = new Set((input.usedWords ?? []).map((w) => w.trim().toLowerCase()));
  const available = pool.filter((item) => !used.has(item.word.toLowerCase()));
  const source = available.length > 0 ? available : pool;
  const pairs = Array.from({ length: input.count }, (_, idx) => source[idx % source.length]);
  return { pairs };
}

export async function generateVocabExercise(
  input: GenerateVocabExerciseInput
): Promise<GenerateVocabExerciseOutput> {
  try {
    const res = await generateVocabExerciseFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateVocabExerciseFlow');
  } catch (err) {
    console.warn('generateVocabExercise fallback triggered:', err);
    return getVocabExerciseFallback(input);
  }
}

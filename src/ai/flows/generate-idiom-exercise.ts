
'use server';

/**
 * @fileOverview A flow that generates an idiom exercise.
 * - generateIdiomExercise - A function that generates an idiom exercise.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateIdiomExerciseInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  usedIdioms: z.array(z.string()).optional().describe('A list of idioms that have already been used to avoid repetition.'),
});
export type GenerateIdiomExerciseInput = z.infer<typeof GenerateIdiomExerciseInputSchema>;

const GenerateIdiomExerciseOutputSchema = z.object({
    idiom: z.string().describe('A common English idiom.'),
    meaning: z.string().describe('The meaning of the idiom.'),
    exampleSentence: z.string().describe('An example sentence using the idiom.'),
    options: z.array(z.string()).length(4).describe('Four multiple choice options for the meaning of the idiom, one of which is correct.'),
});
export type GenerateIdiomExerciseOutput = z.infer<typeof GenerateIdiomExerciseOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateIdiomExercisePrompt',
  input: {schema: GenerateIdiomExerciseInputSchema},
  output: {schema: GenerateIdiomExerciseOutputSchema},
  prompt: `You are an expert ESL teacher. Generate an idiom exercise for an {{difficulty}}-level student. 
  
  Provide:
  1. A common English idiom.
  2. The correct meaning of the idiom.
  3. An example sentence using the idiom.
  4. A multiple-choice question with 4 options for the meaning of the idiom. One option must be the correct meaning, and the other three should be plausible but incorrect distractors.
  
  {{#if usedIdioms}}
  IMPORTANT: Do not generate any of the following idioms as they have already been used:
  {{#each usedIdioms}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateIdiomExerciseFlow = ai.defineFlow(
  {
    name: 'generateIdiomExerciseFlow',
    inputSchema: GenerateIdiomExerciseInputSchema,
    outputSchema: GenerateIdiomExerciseOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

const IDIOM_FALLBACKS: Record<GenerateIdiomExerciseInput['difficulty'], GenerateIdiomExerciseOutput[]> = {
  beginner: [
    {
      idiom: 'Piece of cake',
      meaning: 'Something that is very easy to do.',
      exampleSentence: 'The English quiz was a piece of cake because I studied all week.',
      options: [
        'Something that is very easy to do.',
        'A dessert served after dinner.',
        'A task that takes many hours.',
        'A secret shared between friends.',
      ],
    },
    {
      idiom: 'Break a leg',
      meaning: 'Good luck, especially before a performance.',
      exampleSentence: 'Before she walked onto the stage, her friends shouted, "Break a leg!"',
      options: [
        'Good luck, especially before a performance.',
        'To get hurt while playing sports.',
        'To stop working for the day.',
        'To run as fast as you can.',
      ],
    },
    {
      idiom: 'Under the weather',
      meaning: 'Feeling slightly sick or unwell.',
      exampleSentence: 'Sam stayed home today because he was feeling a bit under the weather.',
      options: [
        'Feeling slightly sick or unwell.',
        'Walking outside without an umbrella.',
        'Being very excited about a trip.',
        'Forgetting to check the forecast.',
      ],
    },
  ],
  intermediate: [
    {
      idiom: 'Bite the bullet',
      meaning: 'To face a difficult or unpleasant situation with courage.',
      exampleSentence: 'I decided to bite the bullet and apologize for my mistake.',
      options: [
        'To face a difficult or unpleasant situation with courage.',
        'To eat dinner very quickly.',
        'To avoid talking about a problem.',
        'To argue loudly with someone.',
      ],
    },
    {
      idiom: 'Hit the nail on the head',
      meaning: 'To describe or identify something with complete accuracy.',
      exampleSentence: 'Maria hit the nail on the head when she pointed out why the project was delayed.',
      options: [
        'To describe or identify something with complete accuracy.',
        'To build something using a hammer.',
        'To make a careless mistake.',
        'To change your mind at the last minute.',
      ],
    },
    {
      idiom: 'Spill the beans',
      meaning: 'To reveal a secret, often by accident.',
      exampleSentence: 'Please do not spill the beans about the surprise party on Friday.',
      options: [
        'To reveal a secret, often by accident.',
        'To drop groceries on the kitchen floor.',
        'To cook a large meal for guests.',
        'To refuse to answer a question.',
      ],
    },
  ],
  advanced: [
    {
      idiom: 'Burn the midnight oil',
      meaning: 'To work or study late into the night.',
      exampleSentence: 'She had to burn the midnight oil to finish her thesis before the deadline.',
      options: [
        'To work or study late into the night.',
        'To waste money on unnecessary things.',
        'To start a project without planning.',
        'To give up on a long-term goal.',
      ],
    },
    {
      idiom: 'A blessing in disguise',
      meaning: 'An apparent misfortune that eventually leads to a good outcome.',
      exampleSentence: 'Missing the early train was a blessing in disguise because I met my future mentor at the station.',
      options: [
        'An apparent misfortune that eventually leads to a good outcome.',
        'A gift wrapped in plain paper.',
        'A rule that everyone chooses to ignore.',
        'An unexpected expense during a vacation.',
      ],
    },
    {
      idiom: 'Cut corners',
      meaning: 'To do something in the easiest or cheapest way by skipping important steps.',
      exampleSentence: 'If we cut corners during construction, the bridge will not be safe.',
      options: [
        'To do something in the easiest or cheapest way by skipping important steps.',
        'To take a shorter route while driving.',
        'To trim paper into neat squares.',
        'To divide responsibilities fairly among a team.',
      ],
    },
  ],
};

function getIdiomFallback(input: GenerateIdiomExerciseInput): GenerateIdiomExerciseOutput {
  const used = new Set((input.usedIdioms ?? []).map(i => i.toLowerCase()));
  const pool = IDIOM_FALLBACKS[input.difficulty] ?? IDIOM_FALLBACKS.beginner;
  const available = pool.filter(item => !used.has(item.idiom.toLowerCase()));
  const candidates = available.length > 0 ? available : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function generateIdiomExercise(
  input: GenerateIdiomExerciseInput
): Promise<GenerateIdiomExerciseOutput> {
  try {
    const res = await generateIdiomExerciseFlow(input);
    if (res && res.idiom) return res;
    throw new Error('Empty response from generateIdiomExerciseFlow');
  } catch (err) {
    console.warn('generateIdiomExercise failed, using fallback:', err);
    return getIdiomFallback(input);
  }
}

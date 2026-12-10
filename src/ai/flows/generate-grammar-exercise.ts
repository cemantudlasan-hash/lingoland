'use server';

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateGrammarExerciseInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  usedSentences: z.array(z.string()).optional().describe('A list of correct sentences that have already been used in this session to avoid repetition.'),
});
export type GenerateGrammarExerciseInput = z.infer<typeof GenerateGrammarExerciseInputSchema>;

const GenerateGrammarExerciseOutputSchema = z.object({
  incorrectSentence: z.string().describe('A sentence with a grammatical error.'),
  correctSentence: z.string().describe('The grammatically correct version of the sentence.'),
  explanation: z.string().describe('A brief explanation of the grammatical error.'),
});
export type GenerateGrammarExerciseOutput = z.infer<typeof GenerateGrammarExerciseOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateGrammarExercisePrompt',
  input: {schema: GenerateGrammarExerciseInputSchema},
  output: {schema: GenerateGrammarExerciseOutputSchema},
  prompt: `You are an expert ESL teacher. Create a single sentence with one grammatical error appropriate for a {{difficulty}} level student. 
  Provide the incorrect sentence, the correct version, and a simple, one-sentence explanation of the error.
  
  {{#if usedSentences}}
  IMPORTANT: Do not generate a sentence whose correct version is any of the following, as they have already been used:
  {{#each usedSentences}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateGrammarExerciseFlow = ai.defineFlow(
  {
    name: 'generateGrammarExerciseFlow',
    inputSchema: GenerateGrammarExerciseInputSchema,
    outputSchema: GenerateGrammarExerciseOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);


const GRAMMAR_EXERCISE_FALLBACKS: Record<
  GenerateGrammarExerciseInput['difficulty'],
  GenerateGrammarExerciseOutput[]
> = {
  beginner: [
    {
      incorrectSentence: 'She go to school by bus every morning.',
      correctSentence: 'She goes to school by bus every morning.',
      explanation: "With the third-person singular subject 'She', add '-es' to 'go' in the present simple.",
    },
    {
      incorrectSentence: 'There is many books on the wooden desk.',
      correctSentence: 'There are many books on the wooden desk.',
      explanation: "Use 'There are' instead of 'There is' before plural nouns like 'books'.",
    },
    {
      incorrectSentence: 'Yesterday we walk to the museum together.',
      correctSentence: 'Yesterday we walked to the museum together.',
      explanation: "The time marker 'Yesterday' requires the past simple form 'walked'.",
    },
  ],
  intermediate: [
    {
      incorrectSentence: 'He has lived in Bangkok since five years.',
      correctSentence: 'He has lived in Bangkok for five years.',
      explanation: "Use 'for' with a duration of time ('five years') and 'since' with a specific starting point.",
    },
    {
      incorrectSentence: 'She suggested me to take the earlier train.',
      correctSentence: 'She suggested that I take the earlier train.',
      explanation: "The verb 'suggest' is followed by a 'that'-clause or a gerund, not an object plus infinitive.",
    },
    {
      incorrectSentence: 'Despite of the heavy traffic, we arrived on time.',
      correctSentence: 'Despite the heavy traffic, we arrived on time.',
      explanation: "'Despite' is not followed by 'of' (use 'Despite' alone or 'In spite of').",
    },
  ],
  advanced: [
    {
      incorrectSentence: 'Not only he finished the report, but he also prepared the slides.',
      correctSentence: 'Not only did he finish the report, but he also prepared the slides.',
      explanation: "When 'Not only' starts a sentence, use subject-auxiliary inversion ('did he finish').",
    },
    {
      incorrectSentence: 'The number of participants have increased significantly this year.',
      correctSentence: 'The number of participants has increased significantly this year.',
      explanation: "The subject 'The number' is singular and takes the singular verb 'has', not 'have'.",
    },
    {
      incorrectSentence: 'Had I knew about the schedule change, I would have arrived earlier.',
      correctSentence: 'Had I known about the schedule change, I would have arrived earlier.',
      explanation: "Inverted third-conditional clauses require the past participle ('known'), not the past simple ('knew').",
    },
  ],
};

function getGrammarExerciseFallback(
  input: GenerateGrammarExerciseInput
): GenerateGrammarExerciseOutput {
  const pool =
    GRAMMAR_EXERCISE_FALLBACKS[input.difficulty] ?? GRAMMAR_EXERCISE_FALLBACKS.beginner;
  const used = new Set((input.usedSentences ?? []).map((s) => s.trim().toLowerCase()));
  const unused = pool.filter((item) => !used.has(item.correctSentence.toLowerCase()));
  const candidates = unused.length > 0 ? unused : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function generateGrammarExercise(
  input: GenerateGrammarExerciseInput
): Promise<GenerateGrammarExerciseOutput> {
  try {
    const res = await generateGrammarExerciseFlow(input);
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateGrammarExercise fallback:', err);
    return getGrammarExerciseFallback(input);
  }
}

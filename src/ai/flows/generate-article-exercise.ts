
'use server';

import {ai} from '@/ai/genkit';
import { GenerateArticleExerciseInputSchema, GenerateArticleExerciseOutputSchema, type GenerateArticleExerciseInput, type GenerateArticleExerciseOutput } from '@/ai/flows/schemas/article-exercise-schema';

const prompt = ai.definePrompt({
  name: 'generateArticleExercisePrompt',
  input: {schema: GenerateArticleExerciseInputSchema},
  output: {schema: GenerateArticleExerciseOutputSchema},
  prompt: `You are an expert ESL teacher creating an exercise about English articles (a, an, the, no article).

  Your task is to:
  1.  Create a single, grammatically correct sentence appropriate for an {{difficulty}} level student.
  2.  Remove one article from the sentence and replace it with '___'. The article could be 'a', 'an', 'the', or even the absence of an article (zero article).
  3.  Provide the correct article that was removed.
  4.  Provide a set of 4 multiple-choice options. These must include the correct answer and plausible distractors from 'a', 'an', 'the', and 'no article'.
  5.  Provide a clear, one-sentence explanation for why the correct article should be used.

  Example:
  - Sentence: "I saw ___ eagle flying high in the sky."
  - Correct Answer: "an"
  - Options: ["a", "an", "the", "no article"]
  - Explanation: "Use 'an' before a word that starts with a vowel sound, like 'eagle'."

  {{#if usedSentences}}
  IMPORTANT: Do not generate an exercise based on any of the following original sentences:
  {{#each usedSentences}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateArticleExerciseFlow = ai.defineFlow(
  {
    name: 'generateArticleExerciseFlow',
    inputSchema: GenerateArticleExerciseInputSchema,
    outputSchema: GenerateArticleExerciseOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

const ARTICLE_EXERCISE_FALLBACKS: Record<
  GenerateArticleExerciseInput['difficulty'],
  GenerateArticleExerciseOutput[]
> = {
  beginner: [
    {
      sentenceWithBlank: 'She bought ___ umbrella before the rain started.',
      correctAnswer: 'an',
      options: ['a', 'an', 'the', 'no article'],
      explanation: "Use 'an' before singular countable nouns that begin with a vowel sound, like 'umbrella'.",
    },
    {
      sentenceWithBlank: 'Please close ___ door when you leave the room.',
      correctAnswer: 'the',
      options: ['a', 'an', 'the', 'no article'],
      explanation: "Use 'the' when both the speaker and listener know which specific door is meant.",
    },
    {
      sentenceWithBlank: 'My brother wants to adopt ___ puppy from the shelter.',
      correctAnswer: 'a',
      options: ['a', 'an', 'the', 'no article'],
      explanation: "Use 'a' before a singular countable noun starting with a consonant sound when mentioned for the first time.",
    },
  ],
  intermediate: [
    {
      sentenceWithBlank: 'He plays ___ piano every evening after finishing his homework.',
      correctAnswer: 'the',
      options: ['a', 'an', 'the', 'no article'],
      explanation: "In English, 'the' is typically used before musical instruments when talking about playing them.",
    },
    {
      sentenceWithBlank: 'We usually eat ___ dinner together at seven o’clock.',
      correctAnswer: 'no article',
      options: ['a', 'an', 'the', 'no article'],
      explanation: 'No article is used before names of regular daily meals unless they are modified by an adjective.',
    },
    {
      sentenceWithBlank: 'It was ___ honest mistake, so nobody was upset with her.',
      correctAnswer: 'an',
      options: ['a', 'an', 'the', 'no article'],
      explanation: "Use 'an' before 'honest' because the 'h' is silent and the word starts with a vowel sound.",
    },
  ],
  advanced: [
    {
      sentenceWithBlank: '___ patience is essential when learning a complex new skill.',
      correctAnswer: 'no article',
      options: ['a', 'an', 'the', 'no article'],
      explanation: 'Abstract uncountable nouns used in a general sense take no article.',
    },
    {
      sentenceWithBlank: 'She was offered ___ unique opportunity to study marine biology abroad.',
      correctAnswer: 'a',
      options: ['a', 'an', 'the', 'no article'],
      explanation: "Use 'a' before 'unique' because it begins with a consonant 'y' sound (/juː/).",
    },
    {
      sentenceWithBlank: '___ richer the soil is, the healthier the crops will grow.',
      correctAnswer: 'the',
      options: ['a', 'an', 'the', 'no article'],
      explanation: "Correlative comparative structures ('the + comparative ... the + comparative') require 'the'.",
    },
  ],
};

function getArticleExerciseFallback(
  input: GenerateArticleExerciseInput
): GenerateArticleExerciseOutput {
  const pool = ARTICLE_EXERCISE_FALLBACKS[input.difficulty] ?? ARTICLE_EXERCISE_FALLBACKS.beginner;
  const used = new Set((input.usedSentences ?? []).map((s) => s.trim().toLowerCase()));
  const unused = pool.filter((item) => {
    const filled =
      item.correctAnswer === 'no article'
        ? item.sentenceWithBlank.replace('___ ', '')
        : item.sentenceWithBlank.replace('___', item.correctAnswer);
    return !used.has(item.sentenceWithBlank.toLowerCase()) && !used.has(filled.toLowerCase());
  });
  const candidates = unused.length > 0 ? unused : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function generateArticleExercise(
  input: GenerateArticleExerciseInput
): Promise<GenerateArticleExerciseOutput> {
  try {
    const res = await generateArticleExerciseFlow(input);
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateArticleExercise fallback:', err);
    return getArticleExerciseFallback(input);
  }
}

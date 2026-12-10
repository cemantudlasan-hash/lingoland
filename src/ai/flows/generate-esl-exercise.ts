'use server';

/**
 * @fileOverview A flow that generates ESL exercises based on a topic and difficulty level,
 * with strict grammar accuracy rules and a Google & Pinterest fallback if AI is unavailable.
 *
 * - generateEslExercise - A function that generates ESL exercises.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { buildFallbackEslExercise } from '@/lib/web-fallback';

const GenerateEslExerciseInputSchema = z.object({
  topic: z.string().describe('The topic of the ESL exercise.'),
  difficultyLevel: z
    .enum(['beginner', 'intermediate', 'advanced'])
    .describe('The difficulty level of the ESL exercise.'),
  exerciseLength: z
    .enum(['short', 'medium', 'long'])
    .describe('The desired length of the exercise.'),
});
export type GenerateEslExerciseInput = z.infer<typeof GenerateEslExerciseInputSchema>;

const GenerateEslExerciseOutputSchema = z.object({
  exercise: z.string().describe('The generated ESL exercise.'),
  source: z.string().optional().describe('Generation source (e.g., AI or Google & Pinterest Fallback).'),
  sourceUrls: z.array(z.string()).optional().describe('Reference URLs when fallback sources are used.'),
});
export type GenerateEslExerciseOutput = z.infer<typeof GenerateEslExerciseOutputSchema>;

export async function generateEslExercise(
  input: GenerateEslExerciseInput
): Promise<GenerateEslExerciseOutput> {
  try {
    const result = await generateEslExerciseFlow(input);
    if (result?.exercise && result.exercise.trim().length > 20) {
      return { ...result, source: result.source || 'AI' };
    }
    throw new Error('Empty exercise returned by AI');
  } catch (err: any) {
    console.warn('⚠️ AI Exercise Generator failed, activating Google & Pinterest fallback:', err?.message || err);
    return await buildFallbackEslExercise(input);
  }
}

const generateEslExercisePrompt = ai.definePrompt({
  name: 'generateEslExercisePrompt',
  input: { schema: GenerateEslExerciseInputSchema },
  output: { schema: GenerateEslExerciseOutputSchema },
  prompt: `You are an expert ESL curriculum designer and grammarian. Generate a {{exerciseLength}}-length ESL exercise on the topic of "{{topic}}" for {{difficultyLevel}} level students.

GRAMMAR ACCURACY REQUIREMENTS (STRICT):
- Every sentence in the reading passage, questions, options, and answer key MUST be 100% grammatically accurate, natural, and idiomatic English.
- Double-check subject-verb agreement, verb tense consistency, articles (a/an/the), prepositions, pronouns, and punctuation.
- Calibrate grammar complexity strictly to {{difficultyLevel}}:
  * beginner (CEFR A1-A2): simple present, simple past, present continuous, basic prepositions, singular/plural nouns.
  * intermediate (CEFR B1-B2): present perfect, past continuous, conditionals (1st/2nd), passive voice, relative clauses, modals.
  * advanced (CEFR C1-C2): inverted conditionals, subjunctive, mixed conditionals, participle clauses, nuanced collocations.
- Include a dedicated Grammar Practice / Error Correction or Fill-in-the-Blank section where each item has ONLY ONE unambiguously correct answer.
- Include an Answer Key at the end with a brief, clear grammar explanation for every grammar question (e.g., why a tense or agreement form is required).

CRITICAL HTML OUTPUT FORMAT:
- You must output the exercise in standard, semantic HTML format within the JSON "exercise" string.
- Do NOT use markdown.
- Use <h2> for the main exercise title (e.g., "My Daily Routine - Beginner ESL Exercise").
- Use <h3> for the parts/sections (e.g., "Part 1: Reading Passage", "Part 2: Grammar Focus & Practice", "Part 3: Vocabulary Practice", "Part 4: Answer Key & Grammar Explanations").
- Use <p> for paragraphs, reading text, or instructions.
- Use <ol> or <ul> and <li> for list items, questions, or exercise choices.
- Use <b> or <strong> for key words, bolded terms, or blank guides.
- For fill-in-the-blank items, use "_______" (multiple underscores) to represent the blanks.
- For any word unscramble exercises/questions: do NOT provide multiple-choice choices! Provide only the scrambled word and a helpful tip or clue for the word. Ensure the scrambled letters match the target word's exact letter counts. The correct unscrambled answer must be shown in the Answer Key at the end.
- Ensure all HTML tags are correctly opened and closed. Do not include markdown code block wrappers (like \`\`\`html) inside the string.`,
});

const generateEslExerciseFlow = ai.defineFlow(
  {
    name: 'generateEslExerciseFlow',
    inputSchema: GenerateEslExerciseInputSchema,
    outputSchema: GenerateEslExerciseOutputSchema,
  },
  async (input) => {
    const { output } = await generateEslExercisePrompt(input);
    return output!;
  }
);

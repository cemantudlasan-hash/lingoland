'use server';

/**
 * @fileOverview A flow that generates a question for the Spin the Wheel game.
 * - generateSpinQuestion - A function that creates a fill-in-the-blank question.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateSpinQuestionInputSchema = z.object({
  count: z.number().int().positive().describe('The number of questions to generate.'),
  usedQuestions: z.array(z.string()).optional().describe('A list of questions that have already been used to avoid repetition.'),
});
export type GenerateSpinQuestionInput = z.infer<typeof GenerateSpinQuestionInputSchema>;

const QuestionAnswerPairSchema = z.object({
    question: z.string().describe("A fill-in-the-blank question using 'going to' for the future tense. The blank should indicate where the verb goes."),
    answer: z.string().describe("The correct verb to complete the sentence."),
});

const GenerateSpinQuestionOutputSchema = z.object({
    questions: z.array(QuestionAnswerPairSchema)
});
export type GenerateSpinQuestionOutput = z.infer<typeof GenerateSpinQuestionOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateSpinQuestionPrompt',
  input: {schema: GenerateSpinQuestionInputSchema},
  output: {schema: GenerateSpinQuestionOutputSchema},
  prompt: `You are an expert ESL teacher creating simple questions for a game.
  
  Your task is to create {{count}} unique fill-in-the-blank questions to practice the "going to" future tense.
  Each sentence should be simple and clear for beginner to intermediate students.
  For each, provide the question with a blank (e.g., "She is going to ___ a book tomorrow.") and the correct verb that fills the blank (e.g., "read").

  {{#if usedQuestions}}
  IMPORTANT: Do not generate any of the following questions:
  {{#each usedQuestions}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateSpinQuestionFlow = ai.defineFlow(
  {
    name: 'generateSpinQuestionFlow',
    inputSchema: GenerateSpinQuestionInputSchema,
    outputSchema: GenerateSpinQuestionOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);


const SPIN_QUESTION_FALLBACKS = [
  { question: 'She is going to ___ a book tomorrow.', answer: 'read' },
  { question: 'They are going to ___ soccer in the park.', answer: 'play' },
  { question: 'I am going to ___ dinner for my family tonight.', answer: 'cook' },
  { question: 'He is going to ___ his grandparents this weekend.', answer: 'visit' },
  { question: 'We are going to ___ a movie after school.', answer: 'watch' },
  { question: 'You are going to ___ a letter to your friend.', answer: 'write' },
  { question: 'The students are going to ___ for the English test.', answer: 'study' },
  { question: 'My sister is going to ___ a new bicycle next month.', answer: 'buy' },
  { question: 'We are going to ___ early for the airport.', answer: 'leave' },
  { question: 'He is going to ___ a song at the school concert.', answer: 'sing' },
];

function getSpinQuestionFallback(
  input: GenerateSpinQuestionInput
): GenerateSpinQuestionOutput {
  const used = new Set((input.usedQuestions ?? []).map((q) => q.trim().toLowerCase()));
  const available = SPIN_QUESTION_FALLBACKS.filter(
    (item) => !used.has(item.question.trim().toLowerCase())
  );
  const source = available.length > 0 ? available : SPIN_QUESTION_FALLBACKS;
  const questions = Array.from({ length: input.count }, (_, idx) => source[idx % source.length]);
  return { questions };
}

export async function generateSpinQuestion(
  input: GenerateSpinQuestionInput
): Promise<GenerateSpinQuestionOutput> {
  try {
    const res = await generateSpinQuestionFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateSpinQuestionFlow');
  } catch (err) {
    console.warn('generateSpinQuestion fallback triggered:', err);
    return getSpinQuestionFallback(input);
  }
}

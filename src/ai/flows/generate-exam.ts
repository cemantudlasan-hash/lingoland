'use server';

/**
 * @fileOverview A flow that generates a complete ESL exam with strict grammar accuracy
 * and a Google & Pinterest fallback if AI is unavailable.
 * - generateExam - A function that creates a multi-item exam.
 */

import { ai } from '@/ai/genkit';
import {
  GenerateExamInputSchema,
  GenerateExamOutputSchema,
  type GenerateExamInput,
  type GenerateExamOutput,
  type ExamQuestion,
} from '@/ai/flows/schemas/exam-schema';
import {
  buildFallbackExam,
  scrambleWordDeterministically,
} from '@/lib/web-fallback';

const prompt = ai.definePrompt({
  name: 'generateExamPrompt',
  input: { schema: GenerateExamInputSchema },
  output: { schema: GenerateExamOutputSchema },
  prompt: `You are an expert ESL examiner and grammarian. Create a professional, high-quality exam about the topic: **{{topic}}** for a **{{difficulty}}** level student.
  
  The exam must contain exactly {{itemCount}} items.
  
  CRITICAL GRAMMAR & SYSTEM INSTRUCTIONS:
  1. **Strict Grammar Accuracy**:
     - Every question stem, option, and explanation MUST use 100% grammatically accurate, natural English.
     - For 'multiple_choice' and 'fill_in_the_blank' questions, ensure there is ONLY ONE unambiguously correct answer. All 3 distractors must be plausible yet clearly grammatically or semantically incorrect in context.
     - Verify subject-verb agreement, tense consistency, articles, prepositions, and punctuation in every item.
     - Ensure 'correctAnswer' matches one of the 4 items in 'options' verbatim.
  2. **Option Consistency**: 
     - For 'multiple_choice' and 'fill_in_the_blank' questions: MUST include exactly 4 multiple-choice options in the 'options' array.
     - For 'unscramble' questions: Do NOT provide options! Omit the 'options' field or leave it empty. Unscramble questions must NEVER have multiple-choice choices.
  3. **Answer Distribution**: Randomize the position of the correct answer within the 'options' list for multiple_choice and fill_in_the_blank questions. Ensure there is a roughly even distribution of correct answers across letters A, B, C, and D throughout the entire exam.
  4. **Difficulty Scaling**: Adjust the complexity of vocabulary, sentence structure, and distractor subtlety strictly to the {{difficulty}} level.
  
  Please vary the question types between:
  
  1. **Multiple Choice**: Standard grammar, usage, or topic comprehension questions.
  
  2. **Fill in the Blanks**: A sentence with '___' for the missing part. Provide the correct word/phrase and 3 plausible distractors in the 'options' field.
  
  3. **Word Unscramble**: 
     - Choose a specific vocabulary word directly related to the topic: **{{topic}}**.
     - Provide the scrambled version of that word as the 'question' text (e.g., for 'PENGUIN', use 'NUEPGIN').
     - **CRITICAL ACCURACY**: The scrambled string MUST contain the EXACT same letters with the EXACT same frequency as the correct word. Do NOT include spaces, dashes, or extra letters.
     - **NO CHOICES**: Do NOT provide choices or distractors in 'options'. Leave 'options' omitted or empty.
     - **TIP OF THE WORD**: Provide a 'tip' field containing a clear, educational clue, tip, or definition describing the secret word that the student needs to unscramble (e.g. tip: "A flightless bird living in cold polar regions that loves to swim").
     - **CORRECT ANSWER**: Set 'correctAnswer' to the unscrambled correct word (e.g. "PENGUIN"). It will be shown in the answer key.
  
  {{#if usedQuestions}}
  IMPORTANT: To ensure variety, do not use any of the following specific questions or unscramble words which have been used in previous sessions for this topic:
  {{#each usedQuestions}}
  - {{this}}
  {{/each}}
  {{/if}}

  Ensure the exam is engaging and educational. Provide a concise, grammatically accurate explanation for each answer.
  `,
});

function hasSameLetters(a: string, b: string): boolean {
  const norm = (s: string) => s.replace(/[^A-Za-z]/g, '').toUpperCase().split('').sort().join('');
  return norm(a) === norm(b) && norm(a).length > 0;
}

function sanitizeExamQuestions(questions: ExamQuestion[]): ExamQuestion[] {
  return questions.map((q) => {
    if (q.type === 'unscramble') {
      const cleanAnswer = q.correctAnswer.replace(/[^A-Za-z]/g, '').toUpperCase() || q.correctAnswer.trim();
      const validScrambled =
        hasSameLetters(q.question, cleanAnswer) &&
        q.question.toUpperCase() !== cleanAnswer
          ? q.question.toUpperCase()
          : scrambleWordDeterministically(cleanAnswer);
      return {
        ...q,
        question: validScrambled,
        options: undefined,
        correctAnswer: cleanAnswer,
      };
    }

    const opts = Array.isArray(q.options) ? q.options.filter(Boolean) : [];
    if (opts.length > 0 && !opts.includes(q.correctAnswer)) {
      const normalizedCorrect = q.correctAnswer.trim().toLowerCase();
      const matched = opts.find((o) => o.trim().toLowerCase() === normalizedCorrect);
      if (matched) {
        return { ...q, options: opts, correctAnswer: matched };
      }
      const nextOpts = [...opts.slice(0, 3), q.correctAnswer];
      return { ...q, options: nextOpts };
    }
    return q;
  });
}

const generateExamFlow = ai.defineFlow(
  {
    name: 'generateExamFlow',
    inputSchema: GenerateExamInputSchema,
    outputSchema: GenerateExamOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return {
      ...output!,
      questions: sanitizeExamQuestions(output!.questions),
      source: 'AI',
    };
  }
);

export async function generateExam(
  input: GenerateExamInput
): Promise<GenerateExamOutput> {
  try {
    const result = await generateExamFlow(input);
    if (result?.questions && result.questions.length > 0) {
      return result;
    }
    throw new Error('Empty exam returned by AI');
  } catch (err: any) {
    console.warn('⚠️ AI Exam Generator failed, activating Google & Pinterest fallback:', err?.message || err);
    return await buildFallbackExam(input);
  }
}

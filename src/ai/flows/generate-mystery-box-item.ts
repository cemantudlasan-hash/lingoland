
'use server';

/**
 * @fileOverview A flow that generates a single question and answer for the Mystery Box game.
 * - generateMysteryBoxItem - A function that creates a single challenge.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateMysteryBoxItemInputSchema = z.object({
  topic: z.string().describe("A general topic for the question (e.g., 'Science', 'History', 'English Grammar')."),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  // This is passed to the flow, but we will not pass it to the AI prompt for performance.
  usedQuestions: z.array(z.string()).optional().describe("A list of questions that have already been used to avoid duplicates."),
});
export type GenerateMysteryBoxItemInput = z.infer<typeof GenerateMysteryBoxItemInputSchema>;


const GenerateMysteryBoxItemOutputSchema = z.object({
  question: z.string().describe("A clear, concise review question based on the topic and difficulty."),
  answer: z.string().describe("The correct answer to the question."),
  explanation: z.string().describe("A brief, one-sentence explanation of why the answer is correct."),
});
export type GenerateMysteryBoxItemOutput = z.infer<typeof GenerateMysteryBoxItemOutputSchema>;


const prompt = `You are an expert ESL teacher creating a single grammar question for a classroom game.
  
  Generate one unique and clear question for a 6th-grade ESL student on the specific grammar topic of: **{{topic}}**.
  
  CRITICAL: The question must require the user to type a single word or short phrase as the answer.
  - Do NOT ask "Which of the following is correct?" or create any other multiple-choice style question.
  - Instead, prefer fill-in-the-blank questions (e.g., "She ___ to the store yesterday. (go)") or direct questions (e.g., "What is the past tense of 'eat'?").
  - The question MUST have only ONE SINGLE, UNDISPUTED, CORRECT answer. Avoid any ambiguity.

  For the question, you must provide the single, correct answer and a simple, one-sentence explanation for why that answer is correct.
  `;

const generateMysteryBoxItemFlow = ai.defineFlow(
  {
    name: 'generateMysteryBoxItemFlow',
    inputSchema: GenerateMysteryBoxItemInputSchema,
    outputSchema: GenerateMysteryBoxItemOutputSchema,
  },
  async ({ usedQuestions = [], ...input }) => {
    let attempts = 0;
    while (attempts < 5) {
        const { output } = await ai.generate({
            model: 'googleai/gemini-2.5-flash',
            prompt: prompt,

            context: [input], // Note: We do not pass `usedQuestions` here for performance
            output: {
                schema: GenerateMysteryBoxItemOutputSchema,
            },
        });

        if (output && !usedQuestions.includes(output.question)) {
            return output; // Return if the question is unique
        }
        attempts++;
    }
    // If we still have a duplicate after 5 attempts, just return the last generated one.
    // The chance of this happening is extremely low.
    const { output } = await ai.generate({
        model: 'googleai/gemini-2.5-flash',
        prompt: prompt,


        context: [input],
        output: { schema: GenerateMysteryBoxItemOutputSchema },
    });
    return output!;
  }
);

const MYSTERY_BOX_FALLBACKS: Record<GenerateMysteryBoxItemInput['difficulty'], GenerateMysteryBoxItemOutput[]> = {
  easy: [
    {
      question: 'She ___ to the library every Saturday. (go)',
      answer: 'goes',
      explanation: 'Third-person singular subjects like "she" take "-es" with "go" in the simple present tense.',
    },
    {
      question: 'What is the past tense of "eat"?',
      answer: 'ate',
      explanation: '"Eat" is an irregular verb whose simple past tense is "ate".',
    },
    {
      question: 'There are three ___ on the table. (book)',
      answer: 'books',
      explanation: 'The plural of "book" is formed by adding "-s".',
    },
  ],
  medium: [
    {
      question: 'They ___ already finished their homework before dinner. (have)',
      answer: 'had',
      explanation: 'The past perfect tense uses "had" plus the past participle for an action completed before another past event.',
    },
    {
      question: 'If it rains tomorrow, we ___ stay indoors.',
      answer: 'will',
      explanation: 'First conditional sentences use "will" in the main clause for a likely future result.',
    },
    {
      question: 'What is the comparative form of "careful"?',
      answer: 'more careful',
      explanation: 'Most two-syllable adjectives ending in "-ful" form the comparative with "more".',
    },
  ],
  hard: [
    {
      question: 'Had I known about the traffic, I ___ left earlier. (would)',
      answer: 'would have',
      explanation: 'Third conditional sentences use "would have" plus the past participle for unreal past situations.',
    },
    {
      question: 'Neither the teacher nor the students ___ aware of the schedule change. (be - past)',
      answer: 'were',
      explanation: 'With "neither...nor", the verb agrees with the closer subject, which is the plural "students".',
    },
    {
      question: 'Scarcely ___ she arrived when the meeting began.',
      answer: 'had',
      explanation: 'Negative adverbs like "scarcely" at the start of a sentence trigger subject-auxiliary inversion.',
    },
  ],
};

function getMysteryBoxFallback(input: GenerateMysteryBoxItemInput): GenerateMysteryBoxItemOutput {
  const used = new Set((input.usedQuestions ?? []).map(q => q.toLowerCase()));
  const pool = MYSTERY_BOX_FALLBACKS[input.difficulty] ?? MYSTERY_BOX_FALLBACKS.easy;
  const available = pool.filter(item => !used.has(item.question.toLowerCase()));
  const candidates = available.length > 0 ? available : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function generateMysteryBoxItem(
  input: GenerateMysteryBoxItemInput
): Promise<GenerateMysteryBoxItemOutput> {
  try {
    const res = await generateMysteryBoxItemFlow(input);
    if (res && res.question) return res;
    throw new Error('Empty response from generateMysteryBoxItemFlow');
  } catch (err) {
    console.warn('generateMysteryBoxItem failed, using fallback:', err);
    return getMysteryBoxFallback(input);
  }
}

'use server';

/**
 * @fileOverview Generates questions and answers for the Mystery Box game,
 * supporting both single-item and 26-box batch generation with unique fallbacks.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const GenerateMysteryBoxItemInputSchema = z.object({
  topic: z.string().describe("A general topic for the question (e.g., 'Science', 'History', 'English Grammar')."),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  usedQuestions: z.array(z.string()).optional().describe("A list of questions that have already been used to avoid duplicates."),
});
export type GenerateMysteryBoxItemInput = z.infer<typeof GenerateMysteryBoxItemInputSchema>;

const GenerateMysteryBoxItemOutputSchema = z.object({
  question: z.string().describe("A clear, concise review question based on the topic and difficulty."),
  answer: z.string().describe("The correct answer to the question."),
  explanation: z.string().describe("A brief, one-sentence explanation of why the answer is correct."),
});
export type GenerateMysteryBoxItemOutput = z.infer<typeof GenerateMysteryBoxItemOutputSchema>;

const GenerateMysteryBoxBoardInputSchema = z.object({
  topics: z.array(z.string()),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  count: z.number().int().min(1).max(30).default(26),
});
export type GenerateMysteryBoxBoardInput = z.infer<typeof GenerateMysteryBoxBoardInputSchema>;

const GenerateMysteryBoxBoardOutputSchema = z.object({
  items: z.array(GenerateMysteryBoxItemOutputSchema),
});

const singlePrompt = `You are an expert ESL teacher creating a single grammar question for a classroom game.

Generate one unique and clear question for a 6th-grade ESL student on the specific grammar topic of: **{{topic}}**.

CRITICAL: The question must require the user to type a single word or short phrase as the answer.
- Do NOT ask "Which of the following is correct?" or create any other multiple-choice style question.
- Instead, prefer fill-in-the-blank questions (e.g., "She ___ to the store yesterday. (go)") or direct questions (e.g., "What is the past tense of 'eat'?").
- The question MUST have only ONE SINGLE, UNDISPUTED, CORRECT answer. Avoid any ambiguity.

For the question, you must provide the single, correct answer and a simple, one-sentence explanation for why that answer is correct.`;

const batchPrompt = ai.definePrompt({
  name: 'generateMysteryBoxBoardPrompt',
  input: { schema: GenerateMysteryBoxBoardInputSchema },
  output: { schema: GenerateMysteryBoxBoardOutputSchema },
  prompt: `You are an expert ESL teacher creating {{count}} unique grammar questions for a classroom Mystery Box game.

Cover these topics evenly:
{{#each topics}}
- {{this}}
{{/each}}

Difficulty: {{difficulty}}

CRITICAL RULES:
- Return exactly {{count}} unique items. No duplicate questions!
- Each question must require typing a single word or very short phrase (2 words max) as the answer.
- Prefer fill-in-the-blank questions (e.g., "She ___ to the store yesterday. (go)") or direct questions (e.g., "What is the past tense of 'eat'?").
- Each question MUST have only ONE undisputed correct answer and a concise one-sentence explanation.`,
});

const generateMysteryBoxItemFlow = ai.defineFlow(
  {
    name: 'generateMysteryBoxItemFlow',
    inputSchema: GenerateMysteryBoxItemInputSchema,
    outputSchema: GenerateMysteryBoxItemOutputSchema,
  },
  async ({ usedQuestions = [], ...input }) => {
    let attempts = 0;
    while (attempts < 3) {
      const { output } = await ai.generate({
        model: 'googleai/gemini-2.5-flash',
        prompt: singlePrompt,
        context: [input],
        output: { schema: GenerateMysteryBoxItemOutputSchema },
      });

      if (output && !usedQuestions.includes(output.question)) {
        return output;
      }
      attempts++;
    }
    const { output } = await ai.generate({
      model: 'googleai/gemini-2.5-flash',
      prompt: singlePrompt,
      context: [input],
      output: { schema: GenerateMysteryBoxItemOutputSchema },
    });
    return output!;
  }
);

const generateMysteryBoxBoardFlow = ai.defineFlow(
  {
    name: 'generateMysteryBoxBoardFlow',
    inputSchema: GenerateMysteryBoxBoardInputSchema,
    outputSchema: GenerateMysteryBoxBoardOutputSchema,
  },
  async (input) => {
    const { output } = await batchPrompt(input);
    return output!;
  }
);

const UNIQUE_26_FALLBACK_POOL: GenerateMysteryBoxItemOutput[] = [
  { question: 'She ___ to the library every Saturday. (go)', answer: 'goes', explanation: 'Third-person singular subjects like "she" take "-es" with "go" in the simple present.' },
  { question: 'What is the past tense of "eat"?', answer: 'ate', explanation: '"Eat" is an irregular verb whose simple past tense is "ate".' },
  { question: 'They ___ soccer in the park yesterday. (play)', answer: 'played', explanation: 'Regular verbs add "-ed" for the simple past tense.' },
  { question: 'He ___ watching a movie right now. (be)', answer: 'is', explanation: '"He" takes the singular present continuous auxiliary "is".' },
  { question: 'Tomorrow, we ___ visit the science museum. (will)', answer: 'will', explanation: 'Use "will" before the base verb to express a future plan or prediction.' },
  { question: 'The cat is sleeping ___ the sofa. (on / in / at)', answer: 'on', explanation: 'Use "on" when something rests on top of a surface.' },
  { question: 'Our English class starts ___ 9:00 AM. (in / on / at)', answer: 'at', explanation: 'Use the preposition "at" for exact clock times.' },
  { question: 'My birthday is ___ July. (in / on / at)', answer: 'in', explanation: 'Use "in" for months, seasons, and years.' },
  { question: 'We have a test ___ Monday morning. (in / on / at)', answer: 'on', explanation: 'Use "on" for specific days of the week.' },
  { question: 'If it rains tomorrow, we ___ stay indoors.', answer: 'will', explanation: 'First conditional sentences use "will" in the main clause.' },
  { question: 'If she studies hard, she ___ pass the exam.', answer: 'will', explanation: 'First conditional results use "will" + base verb.' },
  { question: 'If I had a million dollars, I ___ travel the world.', answer: 'would', explanation: 'Second conditional sentences use "would" in the result clause.' },
  { question: 'Please turn ___ the lights before you leave. (off / on)', answer: 'off', explanation: '"Turn off" is the phrasal verb meaning to switch a device off.' },
  { question: 'Do not give ___! Keep trying. (up / in)', answer: 'up', explanation: '"Give up" means to stop trying.' },
  { question: 'I need to look ___ this word in the dictionary. (up / on)', answer: 'up', explanation: '"Look up" means to search for information in a reference source.' },
  { question: 'Please put ___ your jacket; it is cold outside. (on / off)', answer: 'on', explanation: '"Put on" means to dress yourself in clothing.' },
  { question: 'She said, "I am tired." -> She said that she ___ tired.', answer: 'was', explanation: 'In reported speech, present "am" shifts back to past "was".' },
  { question: 'He said, "I like pizza." -> He said that he ___ pizza.', answer: 'liked', explanation: 'In reported speech after a past verb, simple present shifts to simple past.' },
  { question: 'This letter ___ written by my friend yesterday. (be)', answer: 'was', explanation: 'Past simple passive uses "was" + past participle for singular subjects.' },
  { question: 'English ___ spoken in many countries around the world. (be)', answer: 'is', explanation: 'Present simple passive uses "is" + past participle for singular subjects.' },
  { question: 'The cake was ___ by my grandmother. (bake)', answer: 'baked', explanation: 'Passive voice requires the past participle ("baked").' },
  { question: 'I saw ___ elephant at the zoo. (a / an / the)', answer: 'an', explanation: 'Use "an" before singular countable nouns starting with a vowel sound.' },
  { question: 'She bought ___ new umbrella yesterday. (a / an / the)', answer: 'a', explanation: '"New" starts with a consonant sound, so use "a".' },
  { question: '___ sun rises in the east. (A / An / The)', answer: 'The', explanation: 'Use "The" for unique things in nature like the sun.' },
  { question: 'You ___ wear a seatbelt in a car for safety. (should / could)', answer: 'should', explanation: '"Should" expresses strong advice or duty.' },
  { question: 'She ___ swim very fast when she was young. (can / could)', answer: 'could', explanation: '"Could" expresses past ability.' },
];

export async function generateMysteryBoxItem(
  input: GenerateMysteryBoxItemInput
): Promise<GenerateMysteryBoxItemOutput> {
  try {
    const result = await generateMysteryBoxItemFlow(input);
    if (result?.question && result?.answer) return result;
    throw new Error('Empty mystery box item');
  } catch (err: any) {
    console.warn('⚠️ AI Mystery Box item failed, using fallback:', err?.message || err);
    const used = new Set(input.usedQuestions || []);
    const candidate =
      UNIQUE_26_FALLBACK_POOL.find((item) => !used.has(item.question)) ||
      UNIQUE_26_FALLBACK_POOL[used.size % UNIQUE_26_FALLBACK_POOL.length];
    return candidate;
  }
}

export async function generateMysteryBoxBoard(
  input: GenerateMysteryBoxBoardInput
): Promise<GenerateMysteryBoxItemOutput[]> {
  try {
    const result = await generateMysteryBoxBoardFlow(input);
    if (result?.items && result.items.length >= input.count) {
      return result.items.slice(0, input.count);
    }
    throw new Error('Incomplete mystery box board returned by AI');
  } catch (err: any) {
    console.warn('⚠️ AI Mystery Box board failed, using 26-item fallback board:', err?.message || err);
    const shuffled = [...UNIQUE_26_FALLBACK_POOL].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, input.count);
  }
}

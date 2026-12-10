
'use server';

/**
 * @fileOverview A flow that generates an item for the auction game.
 * - generateAuctionItem - A function that generates a sentence and its correctness.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateAuctionItemInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  forcedIsCorrect: z.boolean().describe("Whether the generated sentence must be grammatically correct (true) or must contain an error (false)."),
});
export type GenerateAuctionItemInput = z.infer<typeof GenerateAuctionItemInputSchema>;

const GenerateAuctionItemOutputSchema = z.object({
  sentence: z.string().describe("A sentence that is either grammatically correct or incorrect."),
  isCorrect: z.boolean().describe("Whether the provided sentence is grammatically correct."),
  explanation: z.string().describe("A brief explanation of the grammatical error if the sentence is incorrect, or an empty string if it is correct."),
});
export type GenerateAuctionItemOutput = z.infer<typeof GenerateAuctionItemOutputSchema>;

const prompt = ai.definePrompt({
  name: 'generateAuctionItemPrompt',
  input: {schema: GenerateAuctionItemInputSchema},
  output: {schema: GenerateAuctionItemOutputSchema},
  prompt: `You are an expert ESL teacher creating content for a game.
  
  Your task is to generate a single English sentence for a {{difficulty}}-level student.
  
  You MUST follow this instruction exactly:
  {{#if forcedIsCorrect}}
  - Generate a sentence that is GRAMMATICALLY CORRECT. Set 'isCorrect' to true and 'explanation' to an empty string.
  {{else}}
  - Generate a sentence that contains a single, subtle GRAMMATICAL ERROR appropriate for the difficulty level. Set 'isCorrect' to false and provide a brief, clear explanation of the error. Do not make the error too obvious.
  {{/if}}
  `,
});

const generateAuctionItemFlow = ai.defineFlow(
  {
    name: 'generateAuctionItemFlow',
    inputSchema: GenerateAuctionItemInputSchema,
    outputSchema: GenerateAuctionItemOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

const AUCTION_ITEM_FALLBACKS: Record<
  GenerateAuctionItemInput['difficulty'],
  { correct: GenerateAuctionItemOutput[]; incorrect: GenerateAuctionItemOutput[] }
> = {
  beginner: {
    correct: [
      {
        sentence: 'My sister goes to the library every Saturday morning.',
        isCorrect: true,
        explanation: '',
      },
      {
        sentence: 'There are three fresh apples on the kitchen table.',
        isCorrect: true,
        explanation: '',
      },
    ],
    incorrect: [
      {
        sentence: 'He do not like eating spicy food for dinner.',
        isCorrect: false,
        explanation: "With the third-person singular subject 'He', use 'does not' instead of 'do not'.",
      },
      {
        sentence: 'She has two childs who attend the local school.',
        isCorrect: false,
        explanation: "The irregular plural of 'child' is 'children', not 'childs'.",
      },
    ],
  },
  intermediate: {
    correct: [
      {
        sentence: 'Although it was raining heavily, they decided to walk home.',
        isCorrect: true,
        explanation: '',
      },
      {
        sentence: 'She has been working at this design studio since 2021.',
        isCorrect: true,
        explanation: '',
      },
    ],
    incorrect: [
      {
        sentence: 'If I would have more free time, I would learn to play the cello.',
        isCorrect: false,
        explanation: "In a second conditional 'if' clause, use the past simple ('had') rather than 'would have'.",
      },
      {
        sentence: 'The manager asked us to discuss about the new schedule tomorrow.',
        isCorrect: false,
        explanation: "The verb 'discuss' is transitive and does not take the preposition 'about'.",
      },
    ],
  },
  advanced: {
    correct: [
      {
        sentence: 'Hardly had the concert begun when the power went out across the hall.',
        isCorrect: true,
        explanation: '',
      },
      {
        sentence: 'Neither the director nor the producers were satisfied with the final cut.',
        isCorrect: true,
        explanation: '',
      },
    ],
    incorrect: [
      {
        sentence: 'The committee reached a consensus despite of several members objecting.',
        isCorrect: false,
        explanation: "Use 'despite' without 'of' (or use 'in spite of' instead).",
      },
      {
        sentence: 'Scarcely she had finished speaking when the applause erupted.',
        isCorrect: false,
        explanation: "When 'scarcely' begins a sentence, subject-auxiliary inversion is required: 'Scarcely had she finished...'.",
      },
    ],
  },
};

function getAuctionItemFallback(
  difficulty: GenerateAuctionItemInput['difficulty'],
  forcedIsCorrect: boolean
): GenerateAuctionItemOutput {
  const bucket = AUCTION_ITEM_FALLBACKS[difficulty] ?? AUCTION_ITEM_FALLBACKS.beginner;
  const pool = forcedIsCorrect ? bucket.correct : bucket.incorrect;
  return pool[Math.floor(Math.random() * pool.length)];
}

export async function generateAuctionItem(
  input: Omit<GenerateAuctionItemInput, 'forcedIsCorrect'>
): Promise<GenerateAuctionItemOutput> {
  // Decide correctness randomly in code — not in the AI prompt —
  // so the result is truly 50/50 and not subject to LLM bias.
  const forcedIsCorrect = Math.random() < 0.5;
  try {
    const res = await generateAuctionItemFlow({ ...input, forcedIsCorrect });
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateAuctionItem fallback:', err);
    return getAuctionItemFallback(input.difficulty, forcedIsCorrect);
  }
}

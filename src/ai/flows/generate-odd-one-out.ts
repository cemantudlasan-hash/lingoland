'use server';

/**
 * @fileOverview A flow that generates an "Odd One Out" challenge.
 * - generateOddOneOut - A function that creates 4 items where one doesn't belong.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const OddOneOutInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  usedSets: z.array(z.string()).optional().describe('A list of explanations or themes already used to avoid repetition.'),
});
export type OddOneOutInput = z.infer<typeof OddOneOutInputSchema>;

const OddOneOutOutputSchema = z.object({
  items: z.array(z.string()).length(4).describe('Four words or phrases. Three belong to a theme, one does not.'),
  correctIndex: z.number().int().min(0).max(3).describe('The index of the odd item in the items array.'),
  theme: z.string().describe('The theme that the other three items share.'),
  explanation: z.string().describe('A brief explanation of why the odd item does not belong.'),
});
export type OddOneOutOutput = z.infer<typeof OddOneOutOutputSchema>;

const prompt = ai.definePrompt({
  name: 'generateOddOneOutPrompt',
  input: { schema: OddOneOutInputSchema },
  output: { schema: OddOneOutOutputSchema },
  prompt: `You are an expert ESL teacher creating a logic and vocabulary game called "Odd One Out".

  Your task is to generate a set of 4 items (words or short phrases) appropriate for a {{difficulty}} level student.
  - 3 items MUST share a clear, logical theme.
  - 1 item MUST be the "Odd One Out" that does not fit that theme.
  
  Difficulty Guidelines:
  - 'beginner': Simple concrete nouns, basic colors, animals, or common verbs (e.g., Apple, Banana, Orange, Chair).
  - 'intermediate': More abstract nouns, specific verb tenses, parts of speech, or categories (e.g., Quickly, Happily, Loudly, Green).
  - 'advanced': Idioms, nuanced grammar rules, subtle semantic differences, or cultural references.

  {{#if usedSets}}
  IMPORTANT: Do not generate a challenge with a similar theme or explanation to these:
  {{#each usedSets}}
  - {{this}}
  {{/each}}
  {{/if}}

  Provide the 4 items, the index of the odd one, the theme name, and a one-sentence explanation.
  `,
});

const generateOddOneOutFlow = ai.defineFlow(
  {
    name: 'generateOddOneOutFlow',
    inputSchema: OddOneOutInputSchema,
    outputSchema: OddOneOutOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);

const ODD_ONE_OUT_FALLBACKS: Record<OddOneOutInput['difficulty'], OddOneOutOutput[]> = {
  beginner: [
    {
      items: ['Apple', 'Banana', 'Orange', 'Chair'],
      correctIndex: 3,
      theme: 'Fruits',
      explanation: 'Apple, Banana, and Orange are fruits, while Chair is a piece of furniture.',
    },
    {
      items: ['Dog', 'Cat', 'Table', 'Rabbit'],
      correctIndex: 2,
      theme: 'Pets / Animals',
      explanation: 'Dog, Cat, and Rabbit are animals, while Table is an object.',
    },
    {
      items: ['Red', 'Blue', 'Green', 'Run'],
      correctIndex: 3,
      theme: 'Colors',
      explanation: 'Red, Blue, and Green are colors, while Run is an action verb.',
    },
  ],
  intermediate: [
    {
      items: ['Quickly', 'Happily', 'Loudly', 'Green'],
      correctIndex: 3,
      theme: 'Adverbs of Manner',
      explanation: 'Quickly, Happily, and Loudly are adverbs, whereas Green is an adjective.',
    },
    {
      items: ['Violin', 'Piano', 'Flute', 'Canvas'],
      correctIndex: 3,
      theme: 'Musical Instruments',
      explanation: 'Violin, Piano, and Flute are musical instruments, whereas Canvas is used for painting.',
    },
    {
      items: ['Run', 'Jump', 'Swim', 'Book'],
      correctIndex: 3,
      theme: 'Action Verbs',
      explanation: 'Run, Jump, and Swim are action verbs, whereas Book is a noun.',
    },
  ],
  advanced: [
    {
      items: ['Ephemeral', 'Fleeting', 'Transient', 'Perpetual'],
      correctIndex: 3,
      theme: 'Short-lived / Temporary',
      explanation: 'Ephemeral, Fleeting, and Transient mean lasting a short time, while Perpetual means never-ending.',
    },
    {
      items: ['Metaphor', 'Simile', 'Alliteration', 'Paragraph'],
      correctIndex: 3,
      theme: 'Figurative Language Devices',
      explanation: 'Metaphor, Simile, and Alliteration are literary devices, while Paragraph is a structural unit of writing.',
    },
    {
      items: ['Meticulous', 'Thorough', 'Diligent', 'Negligent'],
      correctIndex: 3,
      theme: 'Careful & Attentive',
      explanation: 'Meticulous, Thorough, and Diligent describe careful work, while Negligent means careless.',
    },
  ],
};

function getOddOneOutFallback(input: OddOneOutInput): OddOneOutOutput {
  const used = new Set((input.usedSets ?? []).map(s => s.toLowerCase()));
  const pool = ODD_ONE_OUT_FALLBACKS[input.difficulty] ?? ODD_ONE_OUT_FALLBACKS.beginner;
  const available = pool.filter(
    item => !used.has(item.theme.toLowerCase()) && !used.has(item.explanation.toLowerCase())
  );
  const candidates = available.length > 0 ? available : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function generateOddOneOut(
  input: OddOneOutInput
): Promise<OddOneOutOutput> {
  try {
    const res = await generateOddOneOutFlow(input);
    if (res && res.items?.length === 4) return res;
    throw new Error('Empty response from generateOddOneOutFlow');
  } catch (err) {
    console.warn('generateOddOneOut failed, using fallback:', err);
    return getOddOneOutFallback(input);
  }
}

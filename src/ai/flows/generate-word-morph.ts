'use server';

/**
 * @fileOverview A flow that generates a word morphology challenge.
 * - generateWordMorph - A function that creates a root word and a target morphed word.
 */

import { ai } from '@/ai/genkit';
import { 
  GenerateWordMorphInputSchema, 
  GenerateWordMorphOutputSchema, 
  type GenerateWordMorphInput, 
  type GenerateWordMorphOutput 
} from '@/ai/flows/schemas/word-morph-schema';

const prompt = ai.definePrompt({
  name: 'generateWordMorphPrompt',
  input: { schema: GenerateWordMorphInputSchema },
  output: { schema: GenerateWordMorphOutputSchema },
  prompt: `You are an expert ESL educator specializing in morphology (prefixes and suffixes).
  
  Your task is to generate a "Word Morph" challenge. 
  The student is given a "Root Word" and a "Definition" and must add a prefix or suffix to the root word to create the "Target Word".
  
  Difficulty Guidelines:
  - 'beginner': Simple suffixes like -s, -es, -ed, -ing, -er, -est (e.g., PLAY -> PLAYER, BIG -> BIGGEST).
  - 'intermediate': Common prefixes/suffixes like un-, re-, dis-, mis-, -ness, -ly, -ful, -less, -tion (e.g., HAPPY -> HAPPINESS, KIND -> UNKIND).
  - 'advanced': More complex transformations like inter-, intra-, sub-, -ism, -ify, -ize, -ate, -ity (e.g., NATION -> INTERNATIONAL, PURE -> PURIFY).

  {{#if usedWords}}
  IMPORTANT: Do not use any of the following as the Target Word:
  {{#each usedWords}}
  - {{this}}
  {{/each}}
  {{/if}}

  Provide the root word, the target word, a clear definition of the target, the type of morphology used, and a one-sentence explanation.
  `,
});

const generateWordMorphFlow = ai.defineFlow(
  {
    name: 'generateWordMorphFlow',
    inputSchema: GenerateWordMorphInputSchema,
    outputSchema: GenerateWordMorphOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return {
        ...output!,
        targetWord: output!.targetWord.trim().toLowerCase()
    };
  }
);

const WORD_MORPH_FALLBACKS: Record<
  GenerateWordMorphInput['difficulty'],
  GenerateWordMorphOutput[]
> = {
  beginner: [
    {
      rootWord: 'PLAY',
      targetWord: 'player',
      definition: 'A person who takes part in a game or sport.',
      morphType: 'added suffix -er',
      explanation: 'Adding the suffix "-er" turns the verb "play" into a noun meaning someone who plays.',
    },
    {
      rootWord: 'HELP',
      targetWord: 'helpful',
      definition: 'Giving or ready to give help.',
      morphType: 'added suffix -ful',
      explanation: 'Adding the suffix "-ful" forms an adjective meaning full of help.',
    },
    {
      rootWord: 'FAST',
      targetWord: 'fastest',
      definition: 'Moving or capable of moving at the highest speed.',
      morphType: 'added suffix -est',
      explanation: 'Adding "-est" creates the superlative form of the adjective "fast".',
    },
  ],
  intermediate: [
    {
      rootWord: 'HAPPY',
      targetWord: 'happiness',
      definition: 'The state of feeling or showing pleasure or contentment.',
      morphType: 'added suffix -ness',
      explanation: 'Changing "y" to "i" and adding "-ness" turns the adjective "happy" into an abstract noun.',
    },
    {
      rootWord: 'KIND',
      targetWord: 'unkind',
      definition: 'Inconsiderate and harsh to others.',
      morphType: 'added prefix un-',
      explanation: 'Adding the prefix "un-" gives the adjective "kind" its opposite meaning.',
    },
    {
      rootWord: 'WRITE',
      targetWord: 'rewrite',
      definition: 'To write something again so as to alter or improve it.',
      morphType: 'added prefix re-',
      explanation: 'The prefix "re-" means "again", changing "write" to mean writing once more.',
    },
  ],
  advanced: [
    {
      rootWord: 'NATION',
      targetWord: 'international',
      definition: 'Existing, occurring, or carried on between two or more nations.',
      morphType: 'added prefix inter- and suffix -al',
      explanation: 'Combining "inter-" (between) and "-al" (relating to) turns "nation" into an adjective.',
    },
    {
      rootWord: 'PURE',
      targetWord: 'purify',
      definition: 'To remove contaminants from something and make it pure.',
      morphType: 'added suffix -ify',
      explanation: 'Adding "-ify" transforms the adjective "pure" into a verb meaning to make pure.',
    },
    {
      rootWord: 'MODERN',
      targetWord: 'modernize',
      definition: 'To adapt something to modern needs or habits.',
      morphType: 'added suffix -ize',
      explanation: 'Adding "-ize" converts the adjective "modern" into a verb meaning to make modern.',
    },
  ],
};

function getWordMorphFallback(
  input: GenerateWordMorphInput
): GenerateWordMorphOutput {
  const pool = WORD_MORPH_FALLBACKS[input.difficulty] ?? WORD_MORPH_FALLBACKS.beginner;
  const used = new Set((input.usedWords ?? []).map((w) => w.trim().toLowerCase()));
  const available = pool.filter((item) => !used.has(item.targetWord.toLowerCase()));
  return available[0] ?? pool[0];
}

export async function generateWordMorph(
  input: GenerateWordMorphInput
): Promise<GenerateWordMorphOutput> {
  try {
    const res = await generateWordMorphFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateWordMorphFlow');
  } catch (err) {
    console.warn('generateWordMorph fallback triggered:', err);
    return getWordMorphFallback(input);
  }
}

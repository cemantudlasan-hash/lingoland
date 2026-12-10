'use server';

/**
 * @fileOverview A flow that generates a pair of sentences for the Choose Your Gift game.
 * - generateGrammarPair - A function that generates a correct and incorrect grammar sentence.
 */

import {ai} from '@/ai/genkit';
import { GenerateGrammarPairInputSchema, GenerateGrammarPairOutputSchema, type GenerateGrammarPairInput, type GenerateGrammarPairOutput } from '@/ai/flows/schemas/verb-pair-schema';

const prompt = ai.definePrompt({
  name: 'generateGrammarPairPrompt',
  input: {schema: GenerateGrammarPairInputSchema},
  output: {schema: GenerateGrammarPairOutputSchema},
  prompt: `You are an expert ESL teacher creating content for a classroom game.

  The grammar topic is: **{{grammarTopic}}**.

  Your task is to choose a single English word or concept related to this topic and create two sentences for it, appropriate for a {{difficulty}} level student.
  1.  One sentence must be grammatically correct.
  2.  The other sentence must have a single, subtle grammatical error related to the use of the item from the grammar topic.
  3.  Provide a simple, one-sentence explanation of the error.
  4.  Provide the base word/item that was used.

  For example, if the topic is 'Adjectives', you might choose the adjective 'beautiful' and create one correct sentence and one with an error like 'She has a beauty dog.'

  {{#if usedItems}}
  IMPORTANT: Do not use any of the following items:
  {{#each usedItems}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateGrammarPairFlow = ai.defineFlow(
  {
    name: 'generateGrammarPairFlow',
    inputSchema: GenerateGrammarPairInputSchema,
    outputSchema: GenerateGrammarPairOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

const GRAMMAR_PAIR_FALLBACKS: GenerateGrammarPairOutput[] = [
  {
    item: 'go',
    goodSentence: 'She goes to the library every Saturday morning.',
    badSentence: 'She go to the library every Saturday morning.',
    explanation: 'Third-person singular subjects ("she") require the "-es" verb form "goes" in the simple present tense.',
  },
  {
    item: 'beautiful',
    goodSentence: 'They walked through a beautiful garden in spring.',
    badSentence: 'They walked through a beauty garden in spring.',
    explanation: '"Beautiful" is an adjective needed to describe the noun "garden", whereas "beauty" is a noun.',
  },
  {
    item: 'interested',
    goodSentence: 'He is very interested in learning new languages.',
    badSentence: 'He is very interested on learning new languages.',
    explanation: 'The adjective "interested" is followed by the preposition "in", not "on".',
  },
  {
    item: 'much',
    goodSentence: 'We do not have much time before the train leaves.',
    badSentence: 'We do not have many time before the train leaves.',
    explanation: '"Time" is an uncountable noun here, so we use "much" instead of "many".',
  },
];

function getGrammarPairFallback(
  input: GenerateGrammarPairInput
): GenerateGrammarPairOutput {
  const used = new Set((input.usedItems ?? []).map((item) => item.trim().toLowerCase()));
  const available = GRAMMAR_PAIR_FALLBACKS.filter(
    (pair) => !used.has(pair.item.toLowerCase())
  );
  return available[0] ?? GRAMMAR_PAIR_FALLBACKS[0];
}

export async function generateGrammarPair(
  input: GenerateGrammarPairInput
): Promise<GenerateGrammarPairOutput> {
  try {
    const res = await generateGrammarPairFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateGrammarPairFlow');
  } catch (err) {
    console.warn('generateGrammarPair fallback triggered:', err);
    return getGrammarPairFallback(input);
  }
}

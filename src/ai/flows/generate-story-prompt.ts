
'use server';

/**
 * @fileOverview A flow that generates a starting prompt for a story chain game.
 * - generateStoryPrompt - A function that generates a story prompt.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateStoryPromptInputSchema = z.object({
  genre: z.string().describe('The genre of the story (e.g., Fantasy, Sci-Fi, Mystery, Comedy).'),
});
export type GenerateStoryPromptInput = z.infer<typeof GenerateStoryPromptInputSchema>;

const GenerateStoryPromptOutputSchema = z.object({
  prompt: z.string().describe('A single, engaging opening sentence for a story.'),
});
export type GenerateStoryPromptOutput = z.infer<typeof GenerateStoryPromptOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateStoryPrompt',
  input: {schema: GenerateStoryPromptInputSchema},
  output: {schema: GenerateStoryPromptOutputSchema},
  prompt: `You are a creative author. Generate a single, interesting opening sentence for a story in the {{genre}} genre.
  This sentence will be the start of a collaborative story chain game. Make it intriguing!`,
});

const generateStoryPromptFlow = ai.defineFlow(
  {
    name: 'generateStoryPromptFlow',
    inputSchema: GenerateStoryPromptInputSchema,
    outputSchema: GenerateStoryPromptOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

const STORY_PROMPT_FALLBACKS: Record<string, string> = {
  fantasy:
    'When the ancient brass compass began spinning backward, Maya knew the hidden gate to the Silver Forest was finally opening.',
  'sci-fi':
    'Just as the colony ship entered orbit, every screen on the bridge displayed a single message from a planet that was supposed to be uninhabited.',
  mystery:
    'The library clock struck thirteen, and a locked envelope bearing my name slid quietly beneath the oak door.',
  comedy:
    'I only meant to borrow my neighbor’s lawnmower, not accidentally enter it into the town’s annual parade.',
  adventure:
    'With half a map in his pocket and a storm gathering on the horizon, Leo stepped onto the swaying rope bridge.',
  horror:
    'Every mirror in the old manor reflected the same empty hallway—except for the one in the attic, which showed someone standing behind me.',
};

function getStoryPromptFallback(input: GenerateStoryPromptInput): GenerateStoryPromptOutput {
  const key = input.genre.trim().toLowerCase();
  const promptText =
    STORY_PROMPT_FALLBACKS[key] ??
    `The moment the ${input.genre.toLowerCase()} journey began, an unexpected clue changed everyone's plans.`;
  return { prompt: promptText };
}

export async function generateStoryPrompt(
  input: GenerateStoryPromptInput
): Promise<GenerateStoryPromptOutput> {
  try {
    const res = await generateStoryPromptFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateStoryPromptFlow');
  } catch (err) {
    console.warn('generateStoryPrompt fallback triggered:', err);
    return getStoryPromptFallback(input);
  }
}

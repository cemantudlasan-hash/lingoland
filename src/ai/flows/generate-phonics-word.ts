
'use server';

/**
 * @fileOverview A flow that generates words for a phonics game.
 * - generatePhonicsWords - A function that generates words based on a phonics sound.
 */

import {ai} from '@/ai/genkit';
import { GeneratePhonicsWordInputSchema, GeneratePhonicsWordOutputSchema, type GeneratePhonicsWordInput, type GeneratePhonicsWordOutput } from '@/ai/flows/schemas/phonics-schema';


const prompt = ai.definePrompt({
  name: 'generatePhonicsWordPrompt',
  input: {schema: GeneratePhonicsWordInputSchema},
  output: {schema: GeneratePhonicsWordOutputSchema},
  prompt: `You are a creative game master for an ESL phonics game.

  Your task is to generate {{count}} unique, common English words appropriate for a {{difficulty}} level student that contains the phonics sound: **"{{phonicsSound}}"**.
  
  For each word, provide a short, clear hint that describes the word without using the word itself or the phonics sound.

  Difficulty Guidelines:
  - 'beginner': Short, concrete nouns (e.g., for 'ch', "cheese", "chair").
  - 'intermediate': Slightly more complex words, could be verbs or adjectives (e.g., for 'sh', "share", "shiny").
  - 'advanced': Longer or more abstract words (e.g., for 'th', "thoughtful", "thunder").

  {{#if usedWords}}
  IMPORTANT: Do not generate any of the following words as they have already been used:
  {{#each usedWords}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generatePhonicsWordsFlow = ai.defineFlow(
  {
    name: 'generatePhonicsWordsFlow',
    inputSchema: GeneratePhonicsWordInputSchema,
    outputSchema: GeneratePhonicsWordOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    // Ensure the words are single words and lowercase
    const cleanedWords = output!.words.map(pair => ({
        word: pair.word.split(' ')[0].toLowerCase(),
        hint: pair.hint
    }));
    return {
        words: cleanedWords
    };
  }
);

const PHONICS_FALLBACKS: Record<string, Array<{ word: string; hint: string }>> = {
  ch: [
    { word: 'cheese', hint: 'A yellow or white dairy food often put on pizza.' },
    { word: 'chair', hint: 'A piece of furniture with four legs that you sit on.' },
    { word: 'cherry', hint: 'A small, round, sweet red fruit with a pit.' },
    { word: 'chalk', hint: 'A white stick used for writing on a blackboard.' },
    { word: 'chance', hint: 'An opportunity or possibility for something to happen.' },
  ],
  sh: [
    { word: 'shark', hint: 'A large ocean fish with sharp teeth.' },
    { word: 'shell', hint: 'A hard outer covering found on beaches or turtles.' },
    { word: 'shine', hint: 'To give off bright light.' },
    { word: 'share', hint: 'To let someone else use or have part of what you have.' },
    { word: 'shadow', hint: 'A dark shape made when something blocks light.' },
  ],
  th: [
    { word: 'thumb', hint: 'The short, thick finger on the side of your hand.' },
    { word: 'think', hint: 'To use your mind to form ideas or solve problems.' },
    { word: 'thunder', hint: 'The loud rumbling sound heard during a storm.' },
    { word: 'thread', hint: 'A thin strand of cotton used for sewing.' },
    { word: 'thoughtful', hint: 'Showing kindness and care for other people.' },
  ],
  ph: [
    { word: 'phone', hint: 'A device used to call or message someone.' },
    { word: 'photo', hint: 'A picture taken with a camera.' },
    { word: 'dolphin', hint: 'An intelligent marine mammal that leaps out of water.' },
    { word: 'elephant', hint: 'A huge gray land animal with a long trunk.' },
    { word: 'alphabet', hint: 'All the letters of a language in order.' },
  ],
  wh: [
    { word: 'whale', hint: 'The largest mammal living in the ocean.' },
    { word: 'wheel', hint: 'A round object that turns to help vehicles move.' },
    { word: 'whisper', hint: 'To speak very softly using your breath.' },
    { word: 'wheat', hint: 'A tall grain plant used to make flour and bread.' },
    { word: 'whistle', hint: 'A small instrument that makes a high sound when blown.' },
  ],
};

const GENERAL_PHONICS_FALLBACKS: Array<{ word: string; hint: string }> = [
  { word: 'apple', hint: 'A crisp red or green fruit.' },
  { word: 'music', hint: 'Sounds arranged in a pleasant rhythm and melody.' },
  { word: 'river', hint: 'A natural stream of flowing fresh water.' },
  { word: 'cloud', hint: 'A white mass floating in the sky.' },
  { word: 'garden', hint: 'An outdoor space where flowers and plants grow.' },
];

function getPhonicsFallback(input: GeneratePhonicsWordInput): GeneratePhonicsWordOutput {
  const soundKey = input.phonicsSound.trim().toLowerCase();
  const used = new Set((input.usedWords ?? []).map(w => w.toLowerCase()));
  const pool = PHONICS_FALLBACKS[soundKey] ?? GENERAL_PHONICS_FALLBACKS;
  const available = pool.filter(item => !used.has(item.word.toLowerCase()));
  const source = available.length > 0 ? available : pool;
  const result: Array<{ word: string; hint: string }> = [];
  for (let i = 0; i < input.count; i++) {
    result.push(source[i % source.length]);
  }
  return { words: result };
}

export async function generatePhonicsWords(
  input: GeneratePhonicsWordInput
): Promise<GeneratePhonicsWordOutput> {
  try {
    const res = await generatePhonicsWordsFlow(input);
    if (res && res.words?.length > 0) return res;
    throw new Error('Empty response from generatePhonicsWordsFlow');
  } catch (err) {
    console.warn('generatePhonicsWords failed, using fallback:', err);
    return getPhonicsFallback(input);
  }
}

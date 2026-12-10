
'use server';

import { ai } from '@/ai/genkit';
import { 
  GenerateRiddleInputSchema, 
  GenerateRiddleOutputSchema, 
  type GenerateRiddleInput, 
  type GenerateRiddleOutput 
} from '@/ai/flows/schemas/riddle-schema';

const prompt = ai.definePrompt({
  name: 'generateRiddlePrompt',
  input: { schema: GenerateRiddleInputSchema },
  output: { schema: GenerateRiddleOutputSchema },
  prompt: `You are the AI Oracle, a mystical riddler.
  
  Your task is to generate a clever English riddle appropriate for a {{difficulty}} level student.
  
  1. Write a riddle that describes an object, animal, or concept without naming it.
  2. Provide 4 multiple-choice options. Shuffled.
  3. Provide a clear explanation of the wordplay or logic used.

  Difficulty Guidelines:
  - 'beginner': Simple concrete nouns like "shadow", "clock", "river", "envelope". Use simple language.
  - 'intermediate': Slightly more abstract or metaphorical riddles (e.g., "keyboard", "map", "towel").
  - 'advanced': Nuanced wordplay or abstract concepts (e.g., "echo", "breath", "silence").

  {{#if usedAnswers}}
  IMPORTANT: Do not use any of the following as the correct answer:
  {{#each usedAnswers}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateRiddleFlow = ai.defineFlow(
  {
    name: 'generateRiddleFlow',
    inputSchema: GenerateRiddleInputSchema,
    outputSchema: GenerateRiddleOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);

const RIDDLE_FALLBACKS: Record<GenerateRiddleInput['difficulty'], GenerateRiddleOutput[]> = {
  beginner: [
    {
      riddle: 'I have hands, but I cannot clap. I have a face, but I cannot smile. What am I?',
      answer: 'Clock',
      options: ['Clock', 'Mirror', 'Book', 'Tree'],
      explanation: 'A clock has a round face and hour/minute hands, even though it is not alive.',
    },
    {
      riddle: 'I follow you everywhere during the sunny day, but I disappear in the dark. What am I?',
      answer: 'Shadow',
      options: ['Shadow', 'Cloud', 'Wind', 'Footprint'],
      explanation: 'Your body blocks sunlight to create a shadow, which vanishes without light.',
    },
    {
      riddle: 'I start with an "e", end with an "e", and usually contain only one letter. What am I?',
      answer: 'Envelope',
      options: ['Envelope', 'Elephant', 'Eagle', 'Engine'],
      explanation: 'This is a play on the word "letter"—an envelope holds a written letter inside.',
    },
  ],
  intermediate: [
    {
      riddle: 'I have keys that open no locks, space without a room, and you can enter, but you cannot go outside. What am I?',
      answer: 'Keyboard',
      options: ['Keyboard', 'Piano', 'Map', 'Suitcase'],
      explanation: 'A computer keyboard has keys, a Space bar, and an Enter key.',
    },
    {
      riddle: 'I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?',
      answer: 'Map',
      options: ['Map', 'Painting', 'Desert', 'Telescope'],
      explanation: 'A map displays symbols for cities, mountains, and oceans without containing real ones.',
    },
    {
      riddle: 'The more I dry, the wetter I become. What am I?',
      answer: 'Towel',
      options: ['Towel', 'Sponge', 'Umbrella', 'Raincoat'],
      explanation: 'A towel absorbs water as it dries other things, making itself wetter.',
    },
  ],
  advanced: [
    {
      riddle: 'I speak without a mouth and hear without ears. I have no body, yet I come alive with wind and sound. What am I?',
      answer: 'Echo',
      options: ['Echo', 'Shadow', 'Dream', 'Whisper'],
      explanation: 'An echo is a reflected sound wave that repeats what is spoken without having a physical body.',
    },
    {
      riddle: 'I am so fragile that saying my name breaks me. What am I?',
      answer: 'Silence',
      options: ['Silence', 'Glass', 'Promise', 'Secret'],
      explanation: 'Speaking aloud immediately ends silence.',
    },
    {
      riddle: 'You can hold me without using your hands, and you can catch me without throwing me. What am I?',
      answer: 'Breath',
      options: ['Breath', 'Cold', 'Thought', 'Rhythm'],
      explanation: 'You can "hold your breath" or "catch your breath" without using your hands.',
    },
  ],
};

function getRiddleFallback(input: GenerateRiddleInput): GenerateRiddleOutput {
  const used = new Set((input.usedAnswers ?? []).map(a => a.toLowerCase()));
  const pool = RIDDLE_FALLBACKS[input.difficulty] ?? RIDDLE_FALLBACKS.beginner;
  const available = pool.filter(item => !used.has(item.answer.toLowerCase()));
  const candidates = available.length > 0 ? available : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function generateRiddle(
  input: GenerateRiddleInput
): Promise<GenerateRiddleOutput> {
  try {
    const res = await generateRiddleFlow(input);
    if (res && res.riddle && res.options?.length === 4) return res;
    throw new Error('Empty response from generateRiddleFlow');
  } catch (err) {
    console.warn('generateRiddle failed, using fallback:', err);
    return getRiddleFallback(input);
  }
}

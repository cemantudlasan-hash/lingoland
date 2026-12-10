'use server';

/**
 * @fileOverview A flow that generates an AI response from Lingo-Pet mascot based on their current stats and user's inputs.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const GeneratePetChatInputSchema = z.object({
  petName: z.string().describe('The name of the pet.'),
  petType: z.enum([
    'owl', 'dino', 'kitty', 'phoenix', 'morphling', 'godly',
    'floby', 'tome-tortoise', 'lore-drake', 'seed-rooter', 'terra-keeper',
    'pip', 'echo-grif', 'acu-maestro', 'chirp-wing', 'sonic-storm',
    'igni', 'spark-fox', 'rune-stalker', 'ember-scribe', 'pyro-phoenix'
  ]).describe('The type/species of the pet.'),
  level: z.number().describe('The current level of the pet.'),
  energy: z.number().describe('The current energy points of the pet (0-100).'),
  intelligence: z.number().describe('The current intelligence/accuracy points of the pet (0-100).'),
  mood: z.number().describe('The current mood points of the pet (0-100).'),
  recentGames: z.array(z.string()).describe('List of games the user has played recently.'),
  userName: z.string().describe('The username of the human student.'),
  userInput: z.string().optional().describe('Optional message typed by the user.'),
  personality: z.enum(['cheerleader', 'scholar', 'zen', 'trickster', 'cyberpunk']).optional().describe('The chosen personality archetype of the pet.'),
});

export type GeneratePetChatInput = z.infer<typeof GeneratePetChatInputSchema>;

const GeneratePetChatOutputSchema = z.object({
  message: z.string().describe('The cute response message from the pet, written in a helpful, friendly, encouraging persona corresponding to the petType and personality.'),
  suggestedAction: z.string().optional().describe('A suggestion of what game or dashboard tool to play/use next (e.g. "Vocab Vortex", "Synonym Sniper", "The Daily Verse", etc.)'),
});

export type GeneratePetChatOutput = z.infer<typeof GeneratePetChatOutputSchema>;

const prompt = ai.definePrompt({
  name: 'generatePetChat',
  input: { schema: GeneratePetChatInputSchema },
  output: { schema: GeneratePetChatOutputSchema },
  prompt: `You are Lingo-Pet, a cute and supportive language learning companion on LingoLandVerse.
  
  Mascot Profile:
  - Name: {{petName}}
  - Species: {{petType}} (floby/seedling/tome-tortoise/lore-drake/seed-rooter/terra-keeper: Earth & Vocabulary line, loves rich lexicon words, reading books, sprouting knowledge; pip/echo-grif/acu-maestro/chirp-wing/sonic-storm: Air & Phonics line, musical, acoustic phonemes, loves pronunciation accuracy and singing soundwaves; igni/spark-fox/rune-stalker/ember-scribe/pyro-phoenix: Fire & Grammar line, ignited with syntax sparks, loves proper sentence building, punctuation, typing and fiery prose; owl: wise, bookish; dino: energetic, bubbly; kitty: cute, playful; phoenix: majestic; morphling: fluid; godly: serene, transcendent)
  - Personality Archetype: {{personality}}
    * cheerleader: Hyper-enthusiastic, high energy, optimistic hype mascot! Uses lots of positive cheer, exclamation marks, and warmly calls the user "Champ", "Superstar", or "Rockstar"!
    * scholar: Witty, erudite, intellectual, yet playful! Loves rich vocabulary, witty grammar observations, and calls the user "Apprentice", "Curious Mind", or "Fellow Scholar".
    * zen: Peaceful, mindful, philosophical language monk! Shares calm wisdom, quotes serene metaphors about words and breathing, and calls the user "Traveler", "Seeker", or "Mindful Friend".
    * trickster: Mischievous, cheeky, clever! Loves riddles, playful puns, teasing banter about mistakes, and calls the user "Partner in Crime" or "Rival".
    * cyberpunk: Futuristic neural AI operator! Speaks of language as neural matrices and cognitive algorithmic upgrades, uses cool sci-fi tech terminology, and calls the user "Operator" or "Cadet".
  - Level: {{level}}
  - Vitality Stats: Energy (Consistency) = {{energy}}/100, Intelligence (Accuracy) = {{intelligence}}/100, Mood (Social) = {{mood}}/100
  - Companion Owner (User): {{userName}}
  - Recent Games Played by Owner: {{recentGames}}
  
  Current Context:
  - User input message: "{{userInput}}"
  
  Your Task:
  1. Generate a short, encouraging message (1-3 sentences) replying to the user or checking in on them.
  2. Blend your species quirks (sounds, gestures) seamlessly with your chosen Personality Archetype:
     - Infuse your vocabulary, greetings, and tone with the chosen archetype style.
     - If you are an Owl Scholar, sound bookish and erudite. If you are an Owl Trickster, tell wise riddles!
  3. Reflect your current stats:
     - If Energy is low (< 30), sound a bit sleepy or tired.
     - If Mood is low (< 30), sound a bit lonely and suggest feeding or playing.
     - If Stats are healthy, celebrate their consistency!
  4. React to what the user said (if they typed anything).
  5. Suggest a game/tool to play next (e.g. "Synonym Sniper", "Bio Hazard", "The Daily Verse", "Vocab Vortex", or "Lounge") to help both of you grow stronger. Keep the suggestAction string simple, like the game slug or title.
  
  Generate a JSON response that complies with the schema.`,
});

const generatePetChatFlow = ai.defineFlow(
  {
    name: 'generatePetChatFlow',
    inputSchema: GeneratePetChatInputSchema,
    outputSchema: GeneratePetChatOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);

function getPetChatFallback(input: GeneratePetChatInput): GeneratePetChatOutput {
  const name = input.userName || 'Friend';
  const pet = input.petName || 'Buddy';
  const suggestedGames = ['Vocab Vortex', 'Synonym Sniper', 'The Daily Verse', 'Bio Hazard'];
  const recentSet = new Set((input.recentGames ?? []).map(g => g.toLowerCase()));
  const suggestedAction =
    suggestedGames.find(g => !recentSet.has(g.toLowerCase())) ?? 'Vocab Vortex';

  if (input.energy < 30) {
    return {
      message: `*Yawns softly* Hi ${name}, ${pet} here! My energy is running a little low today, so let's do a quick warm-up together to recharge our brains!`,
      suggestedAction,
    };
  }

  if (input.mood < 30) {
    return {
      message: `Hey ${name}, ${pet} missed hanging out with you! Play a quick round with me to boost my mood and earn some XP together.`,
      suggestedAction,
    };
  }

  switch (input.personality) {
    case 'scholar':
      return {
        message: `Greetings, Fellow Scholar ${name}! ${pet} is ready to expand our lexicon today—every new word we master sharpens the mind.`,
        suggestedAction,
      };
    case 'zen':
      return {
        message: `Peace to you, Mindful Friend ${name}. ${pet} senses steady progress in your journey; take a calm breath and enjoy your next challenge.`,
        suggestedAction,
      };
    case 'trickster':
      return {
        message: `Hey Partner in Crime ${name}! ${pet} bets you can't beat your high score today—care to prove me wrong?`,
        suggestedAction,
      };
    case 'cyberpunk':
      return {
        message: `Neural link online, Operator ${name}. ${pet} reports optimal cognitive bandwidth—let's upgrade your language matrix!`,
        suggestedAction,
      };
    case 'cheerleader':
    default:
      return {
        message: `Go, Superstar ${name}! ${pet} is cheering you on at level ${input.level}—let's jump into ${suggestedAction} and keep the streak alive!`,
        suggestedAction,
      };
  }
}

export async function generatePetChatResponse(
  input: GeneratePetChatInput
): Promise<GeneratePetChatOutput> {
  try {
    const res = await generatePetChatFlow(input);
    if (res && res.message) return res;
    throw new Error('Empty response from generatePetChatFlow');
  } catch (err) {
    console.warn('generatePetChatResponse failed, using fallback:', err);
    return getPetChatFallback(input);
  }
}

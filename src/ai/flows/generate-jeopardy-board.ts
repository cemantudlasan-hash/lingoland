
'use server';

import { ai } from '@/ai/genkit';
import { GenerateJeopardyBoardInputSchema, GenerateJeopardyBoardOutputSchema, type GenerateJeopardyBoardInput, type GenerateJeopardyBoardOutput } from '@/ai/flows/schemas/jeopardy-schema';

const prompt = ai.definePrompt({
  name: 'generateJeopardyBoardPrompt',
  input: {schema: GenerateJeopardyBoardInputSchema},
  output: {schema: GenerateJeopardyBoardOutputSchema},
  prompt: `You are an expert game show creator. Generate a complete Jeopardy-style game board for ESL students with a {{difficulty}} level of English proficiency.

  The board must have exactly 5 categories.
  Each category must have exactly 5 questions.
  The questions in each category must be for 100, 200, 300, 400, and 500 points, increasing in difficulty.

  {{#if customCategories}}
  Use the following category names:
  {{#each customCategories}}
  - {{this}}
  {{/each}}
  {{else}}
  Generate 5 interesting and varied school-appropriate category names (e.g., "World Capitals", "Simple Science", "Animals", "Famous People", "English Grammar").
  {{/if}}

  The questions and answers should be concise and clear. The answers should be a single word or a short phrase.
  `,
});

const generateJeopardyBoardFlow = ai.defineFlow(
  {
    name: 'generateJeopardyBoardFlow',
    inputSchema: GenerateJeopardyBoardInputSchema,
    outputSchema: GenerateJeopardyBoardOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);


const JEOPARDY_FALLBACKS: Record<GenerateJeopardyBoardInput['difficulty'], GenerateJeopardyBoardOutput> = {
  beginner: {
    categories: [
      {
        categoryName: 'Animals',
        questions: [
          { question: 'This large gray animal has a long trunk.', answer: 'Elephant', points: 100 },
          { question: 'This farm animal gives us milk and says "moo".', answer: 'Cow', points: 200 },
          { question: 'This black-and-white bear eats bamboo.', answer: 'Panda', points: 300 },
          { question: 'This bird cannot fly and lives in icy Antarctica.', answer: 'Penguin', points: 400 },
          { question: 'This ocean mammal is the largest animal on Earth.', answer: 'Blue whale', points: 500 },
        ],
      },
      {
        categoryName: 'Everyday English',
        questions: [
          { question: 'The opposite of "hot".', answer: 'Cold', points: 100 },
          { question: 'The past tense of the verb "go".', answer: 'Went', points: 200 },
          { question: 'The plural form of the noun "child".', answer: 'Children', points: 300 },
          { question: 'A word that means the same as "happy".', answer: 'Joyful', points: 400 },
          { question: 'The punctuation mark used at the end of a question.', answer: 'Question mark', points: 500 },
        ],
      },
      {
        categoryName: 'World Capitals',
        questions: [
          { question: 'The capital city of France.', answer: 'Paris', points: 100 },
          { question: 'The capital city of Japan.', answer: 'Tokyo', points: 200 },
          { question: 'The capital city of the United Kingdom.', answer: 'London', points: 300 },
          { question: 'The capital city of Italy.', answer: 'Rome', points: 400 },
          { question: 'The capital city of Canada.', answer: 'Ottawa', points: 500 },
        ],
      },
      {
        categoryName: 'Simple Science',
        questions: [
          { question: 'The star at the center of our solar system.', answer: 'The Sun', points: 100 },
          { question: 'The gas that humans breathe in to survive.', answer: 'Oxygen', points: 200 },
          { question: 'Water turns into this when it freezes.', answer: 'Ice', points: 300 },
          { question: 'The planet known as the Red Planet.', answer: 'Mars', points: 400 },
          { question: 'The force that pulls objects toward the Earth.', answer: 'Gravity', points: 500 },
        ],
      },
      {
        categoryName: 'Food & Drink',
        questions: [
          { question: 'A yellow curved fruit monkeys love.', answer: 'Banana', points: 100 },
          { question: 'A round Italian dish topped with cheese and tomato sauce.', answer: 'Pizza', points: 200 },
          { question: 'A hot drink made from roasted beans.', answer: 'Coffee', points: 300 },
          { question: 'Bees make this sweet golden food.', answer: 'Honey', points: 400 },
          { question: 'The main ingredient in guacamole.', answer: 'Avocado', points: 500 },
        ],
      },
    ],
  },
  intermediate: {
    categories: [
      {
        categoryName: 'English Grammar',
        questions: [
          { question: 'The past participle of "write".', answer: 'Written', points: 100 },
          { question: 'The part of speech that describes a noun.', answer: 'Adjective', points: 200 },
          { question: 'The comparative form of "good".', answer: 'Better', points: 300 },
          { question: 'A word that joins two clauses, like "although" or "because".', answer: 'Conjunction', points: 400 },
          { question: 'The tense used in "She has been studying for hours."', answer: 'Present perfect continuous', points: 500 },
        ],
      },
      {
        categoryName: 'Geography',
        questions: [
          { question: 'The largest ocean on Earth.', answer: 'Pacific Ocean', points: 100 },
          { question: 'The longest river in South America.', answer: 'Amazon River', points: 200 },
          { question: 'The continent where Egypt is located.', answer: 'Africa', points: 300 },
          { question: 'The mountain range between France and Spain.', answer: 'Pyrenees', points: 400 },
          { question: 'The smallest country in the world by area.', answer: 'Vatican City', points: 500 },
        ],
      },
      {
        categoryName: 'Famous People',
        questions: [
          { question: 'The playwright who wrote "Romeo and Juliet".', answer: 'William Shakespeare', points: 100 },
          { question: 'The physicist who developed the theory of relativity.', answer: 'Albert Einstein', points: 200 },
          { question: 'The first astronaut to walk on the Moon.', answer: 'Neil Armstrong', points: 300 },
          { question: 'The artist who painted "The Starry Night".', answer: 'Vincent van Gogh', points: 400 },
          { question: 'The scientist who discovered penicillin.', answer: 'Alexander Fleming', points: 500 },
        ],
      },
      {
        categoryName: 'Vocabulary',
        questions: [
          { question: 'A synonym for "brave".', answer: 'Courageous', points: 100 },
          { question: 'An antonym for "scarce".', answer: 'Abundant', points: 200 },
          { question: 'A person who travels to space.', answer: 'Astronaut', points: 300 },
          { question: 'A word meaning "unable to be seen".', answer: 'Invisible', points: 400 },
          { question: 'A book of maps.', answer: 'Atlas', points: 500 },
        ],
      },
      {
        categoryName: 'Nature & Space',
        questions: [
          { question: 'The process plants use to make food from sunlight.', answer: 'Photosynthesis', points: 100 },
          { question: 'The closest planet to the Sun.', answer: 'Mercury', points: 200 },
          { question: 'The layer of gases surrounding Earth.', answer: 'Atmosphere', points: 300 },
          { question: 'The hardest natural mineral on Earth.', answer: 'Diamond', points: 400 },
          { question: 'The galaxy that contains our solar system.', answer: 'Milky Way', points: 500 },
        ],
      },
    ],
  },
  advanced: {
    categories: [
      {
        categoryName: 'Rhetoric & Literature',
        questions: [
          { question: 'A comparison using "like" or "as".', answer: 'Simile', points: 100 },
          { question: 'Giving human qualities to non-human things.', answer: 'Personification', points: 200 },
          { question: 'An extreme exaggeration used for emphasis.', answer: 'Hyperbole', points: 300 },
          { question: 'A seemingly contradictory statement that reveals a truth.', answer: 'Paradox', points: 400 },
          { question: 'A reference to a well-known historical or literary work.', answer: 'Allusion', points: 500 },
        ],
      },
      {
        categoryName: 'Advanced Lexicon',
        questions: [
          { question: 'A word meaning "present everywhere at the same time".', answer: 'Ubiquitous', points: 100 },
          { question: 'A word meaning "short-lived or lasting a brief time".', answer: 'Ephemeral', points: 200 },
          { question: 'A word meaning "able to be understood in more than one way".', answer: 'Ambiguous', points: 300 },
          { question: 'A word meaning "showing great attention to detail".', answer: 'Meticulous', points: 400 },
          { question: 'A word meaning "speaking or using very few words".', answer: 'Laconic', points: 500 },
        ],
      },
      {
        categoryName: 'World History',
        questions: [
          { question: 'The ancient civilization that built Machu Picchu.', answer: 'Inca', points: 100 },
          { question: 'The 15th-century invention by Johannes Gutenberg.', answer: 'Printing press', points: 200 },
          { question: 'The treaty that ended World War I.', answer: 'Treaty of Versailles', points: 300 },
          { question: 'The ancient trade route linking China and the Mediterranean.', answer: 'Silk Road', points: 400 },
          { question: 'The year the Berlin Wall fell.', answer: '1989', points: 500 },
        ],
      },
      {
        categoryName: 'Science & Tech',
        questions: [
          { question: 'The chemical symbol for gold.', answer: 'Au', points: 100 },
          { question: 'The powerhouse organelle of a eukaryotic cell.', answer: 'Mitochondria', points: 200 },
          { question: 'The speed of light in a vacuum (approx. in km/s).', answer: '300,000 km/s', points: 300 },
          { question: 'The subatomic particle with a negative electrical charge.', answer: 'Electron', points: 400 },
          { question: 'The law stating that energy cannot be created or destroyed.', answer: 'Conservation of energy', points: 500 },
        ],
      },
      {
        categoryName: 'Idioms & Nuance',
        questions: [
          { question: 'Idiom meaning "to reveal a secret".', answer: 'Spill the beans', points: 100 },
          { question: 'Idiom meaning "to work late into the night".', answer: 'Burn the midnight oil', points: 200 },
          { question: 'Idiom meaning "to take a risk by speaking honestly".', answer: 'Go out on a limb', points: 300 },
          { question: 'Idiom meaning "to do something too early".', answer: 'Jump the gun', points: 400 },
          { question: 'Idiom meaning "an issue everyone avoids discussing".', answer: 'Elephant in the room', points: 500 },
        ],
      },
    ],
  },
};

function getJeopardyFallback(input: GenerateJeopardyBoardInput): GenerateJeopardyBoardOutput {
  const base = JEOPARDY_FALLBACKS[input.difficulty] ?? JEOPARDY_FALLBACKS.beginner;
  if (!input.customCategories || input.customCategories.length === 0) {
    return base;
  }
  return {
    categories: base.categories.map((cat, idx) => ({
      ...cat,
      categoryName: input.customCategories?.[idx]?.trim() || cat.categoryName,
    })),
  };
}

export async function generateJeopardyBoard(
  input: GenerateJeopardyBoardInput
): Promise<GenerateJeopardyBoardOutput> {
  try {
    const res = await generateJeopardyBoardFlow(input);
    if (res && res.categories?.length === 5) return res;
    throw new Error('Empty response from generateJeopardyBoardFlow');
  } catch (err) {
    console.warn('generateJeopardyBoard failed, using fallback:', err);
    return getJeopardyFallback(input);
  }
}

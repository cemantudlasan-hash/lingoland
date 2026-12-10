'use server';

/**
 * @fileOverview A flow that generates procedural story chapters with language learning challenges.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const StoryChoiceSchema = z.object({
  label: z.string().describe('A brief, exciting action button label (e.g., "Sneak past the guard", "Decipher the runes").'),
  description: z.string().describe('A short, one-sentence description of the action.'),
  challengeSentence: z.string().describe('A grammatically incorrect sentence that the user must correct to unlock this choice.'),
  correctAnswer: z.string().describe('The grammatically correct version of the sentence.'),
});

const GenerateStoryChapterInputSchema = z.object({
  genre: z.string().describe('The genre of the story (e.g. Fantasy, Sci-Fi, Cyberpunk, Mystery, Mythical, Adventure).'),
  theme: z.string().describe('The theme or overarching goal of the narrative.'),
  chapterNumber: z.number().int().describe('The current chapter number (1, 2, 3, etc.).'),
  previousStory: z.string().optional().describe('The cumulative narrative of previous chapters.'),
  userChoice: z.string().optional().describe('The action the user chose in the previous chapter.'),
  difficulty: z.enum(['easy', 'medium', 'hard']).describe('The difficulty level for the grammar correction riddles.'),
});
export type GenerateStoryChapterInput = z.infer<typeof GenerateStoryChapterInputSchema>;

const GenerateStoryChapterOutputSchema = z.object({
  chapterTitle: z.string().describe('An evocative and rich title for this chapter (e.g. "Chapter 1: The Whispering Ruins").'),
  storyText: z.string().describe('A highly engaging, immersive narrative (150-250 words) appropriate for ESL learners. It must continue logically and resolve/reflect the userChoice if provided.'),
  choices: z.array(StoryChoiceSchema).length(3).describe('Exactly 3 paths the user can take, each with its own language challenge.'),
});
export type GenerateStoryChapterOutput = z.infer<typeof GenerateStoryChapterOutputSchema>;

const storytellerPrompt = `You are a legendary master storyteller and expert ESL educator running a Choose-Your-Own-Adventure language game.
The genre is: {{genre}}
The overarching theme/goal is: "{{theme}}"
Currently generating Chapter: {{chapterNumber}}
Language challenge difficulty level: {{difficulty}}

{{#if previousStory}}
The story so far:
"{{previousStory}}"
{{/if}}

{{#if userChoice}}
The user recently chose this action to proceed:
"{{userChoice}}"
{{/if}}

Please write the next chapter of this continuous narrative. 

CRITICAL REQUIREMENTS:
1. Provide a beautiful and evocative chapterTitle.
2. Provide 150-250 words of highly engaging narrative in storyText. The narrative should adapt to and reflect the user's previous choice if they made one, and advance the story towards the overarching goal.
3. Provide EXACTLY 3 unique choices for how the user can proceed.
4. For each choice, generate a unique grammar/spelling challengeSentence and its correctAnswer based on the selected difficulty:
   - "easy": Basic tense issues, pluralization, or common word spellings (e.g. "She like banana" -> "She likes bananas", "He runned fast" -> "He ran fast").
   - "medium": Subject-verb agreement, common prepositions, correct verb patterns (e.g. "I am looking forward to meet you" -> "I am looking forward to meeting you", "She is good in math" -> "She is good at math").
   - "hard": Perfect conditionals, passive voice errors, inversion, or advanced word choice (e.g. "Had I realized, I would have stay" -> "Had I realized, I would have stayed", "She was accusated of lying" -> "She was accused of lying").

Return the output matching the schema.`;

const generateStoryChapterFlow = ai.defineFlow(
  {
    name: 'generateStoryChapterFlow',
    inputSchema: GenerateStoryChapterInputSchema,
    outputSchema: GenerateStoryChapterOutputSchema,
  },
  async (input) => {
    const { output } = await ai.generate({
      model: 'googleai/gemini-2.5-flash',
      prompt: storytellerPrompt,
      context: [input],
      output: {
        schema: GenerateStoryChapterOutputSchema,
      },
    });

    return output!;
  }
);

function getStoryChapterFallback(
  input: GenerateStoryChapterInput
): GenerateStoryChapterOutput {
  const challengeSets: Record<
    GenerateStoryChapterInput['difficulty'],
    GenerateStoryChapterOutput['choices']
  > = {
    easy: [
      {
        label: 'Follow the glowing path',
        description: 'Step onto the lantern-lit trail leading deeper into the unknown.',
        challengeSentence: 'She like to explore the old forest.',
        correctAnswer: 'She likes to explore the old forest.',
      },
      {
        label: 'Inspect the ancient door',
        description: 'Examine the carved symbols along the heavy stone archway.',
        challengeSentence: 'He runned toward the castle gate.',
        correctAnswer: 'He ran toward the castle gate.',
      },
      {
        label: 'Call out to the guide',
        description: 'Ask the mysterious traveler for advice before moving forward.',
        challengeSentence: 'They has three map in their bag.',
        correctAnswer: 'They have three maps in their bag.',
      },
    ],
    medium: [
      {
        label: 'Follow the glowing path',
        description: 'Step onto the lantern-lit trail leading deeper into the unknown.',
        challengeSentence: 'I am looking forward to meet the guardian.',
        correctAnswer: 'I am looking forward to meeting the guardian.',
      },
      {
        label: 'Inspect the ancient door',
        description: 'Examine the carved symbols along the heavy stone archway.',
        challengeSentence: 'She is very good in solving riddles.',
        correctAnswer: 'She is very good at solving riddles.',
      },
      {
        label: 'Call out to the guide',
        description: 'Ask the mysterious traveler for advice before moving forward.',
        challengeSentence: 'Neither of the keys were inside the chest.',
        correctAnswer: 'Neither of the keys was inside the chest.',
      },
    ],
    hard: [
      {
        label: 'Follow the glowing path',
        description: 'Step onto the lantern-lit trail leading deeper into the unknown.',
        challengeSentence: 'Had I realized the danger, I would have stay behind.',
        correctAnswer: 'Had I realized the danger, I would have stayed behind.',
      },
      {
        label: 'Inspect the ancient door',
        description: 'Examine the carved symbols along the heavy stone archway.',
        challengeSentence: 'The traveler was accusated of taking the artifact.',
        correctAnswer: 'The traveler was accused of taking the artifact.',
      },
      {
        label: 'Call out to the guide',
        description: 'Ask the mysterious traveler for advice before moving forward.',
        challengeSentence: 'Seldom we have seen such a remarkable discovery.',
        correctAnswer: 'Seldom have we seen such a remarkable discovery.',
      },
    ],
  };

  return {
    chapterTitle: `Chapter ${input.chapterNumber}: The Crossroads of ${input.genre}`,
    storyText: `In this ${input.genre.toLowerCase()} tale centered on "${input.theme}", the air grows quiet as you reach a turning point.${input.userChoice ? ` Having chosen to "${input.userChoice}", you notice a subtle shift in your surroundings.` : ''} Ahead of you, three distinct paths shimmer in the dim light, each promising a different clue to move closer to your goal. Choose your next move carefully and solve the language challenge to unlock the way forward.`,
    choices: challengeSets[input.difficulty] ?? challengeSets.medium,
  };
}

export async function generateStoryChapter(
  input: GenerateStoryChapterInput
): Promise<GenerateStoryChapterOutput> {
  try {
    const res = await generateStoryChapterFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateStoryChapterFlow');
  } catch (err) {
    console.warn('generateStoryChapter fallback triggered:', err);
    return getStoryChapterFallback(input);
  }
}


// --- Visual Click-by-Click Story Reader Flow ---

const ReaderVocabularySchema = z.object({
  word: z.string().describe('A key vocabulary word from the story.'),
  definition: z.string().describe('Clear English definition.'),
  translation: z.string().describe('Thai translation/meaning.'),
});

const GenerateReaderStoryInputSchema = z.object({
  genre: z.string().describe('The genre of the story (e.g., Comedy, Horror, Adventure, Fantasy, Romance, Sci-Fi).'),
  length: z.enum(['short', 'long']).describe('The length of the story.'),
  theme: z.string().describe('A specific theme, topic, or custom prompt for the story.'),
  episodeNumber: z.number().int().optional().describe('The episode or part number (1, 2, 3) if multi-part.'),
});
export type GenerateReaderStoryInput = z.infer<typeof GenerateReaderStoryInputSchema>;

const GenerateReaderStoryOutputSchema = z.object({
  title: z.string().describe('An engaging and creative title for this story or episode.'),
  narrativeBlocks: z.array(z.string()).describe('An array of 8 to 15 narrative blocks (each 1-2 sentences long). These will be read click-by-click by the user. Ensure they build an engaging, cohesive story.'),
  vocabulary: z.array(ReaderVocabularySchema).describe('A list of 3-5 useful vocabulary words featured in the story for learners.'),
});
export type GenerateReaderStoryOutput = z.infer<typeof GenerateReaderStoryOutputSchema>;

const readerStoryPrompt = `You are a master creative writer and ESL language instructor.
Generate a captivating story in the {{genre}} genre.
Overarching Theme/Idea: "{{theme}}"
Story Length: {{length}} (Short story should be a self-contained single part. Long story represents Part/Episode {{episodeNumber}} of a larger serial story.)
Language Level: Premium ESL intermediate/advanced, using interesting vocabulary.

CRITICAL REQUIREMENTS:
1. Generate an awesome title (e.g., "The Comedy of Errors at School" or "Part 1: The Dark Forest").
2. Segment the narrative into an array of EXACTLY 8 to 14 narrativeBlocks. Each block must be 1 to 3 sentences long. This allows the user to read the story click-by-click in a visual novel layout. The sequence of blocks must form a fully completed, engaging story (or episode).
3. Select 3 to 5 key vocabulary words from the story. For each word, provide a clear definition and a Thai translation.

Return the output matching the schema.`;

const generateReaderStoryFlow = ai.defineFlow(
  {
    name: 'generateReaderStoryFlow',
    inputSchema: GenerateReaderStoryInputSchema,
    outputSchema: GenerateReaderStoryOutputSchema,
  },
  async (input) => {
    const { output } = await ai.generate({
      model: 'googleai/gemini-2.5-flash',
      prompt: readerStoryPrompt,
      context: [input],
      output: {
        schema: GenerateReaderStoryOutputSchema,
      },
    });

    return output!;
  }
);

function getReaderStoryFallback(
  input: GenerateReaderStoryInput
): GenerateReaderStoryOutput {
  const partPrefix = input.episodeNumber ? `Part ${input.episodeNumber}: ` : '';
  return {
    title: `${partPrefix}The ${input.genre} Chronicles`,
    narrativeBlocks: [
      `The afternoon light faded slowly as Maya stepped into the quiet courtyard, clutching a folded note about "${input.theme}".`,
      'She had heard rumors about this place for months, yet seeing it in person felt entirely different.',
      'A gentle breeze rustled the leaves overhead, carrying the faint sound of footsteps from somewhere nearby.',
      'Curious and determined, Maya followed the cobblestone path toward an arched wooden door.',
      'Beside the entrance stood a small lantern, its warm glow revealing carved initials on the stone wall.',
      'She paused to catch her breath and noticed a brass key resting neatly on the windowsill.',
      'With a steady hand, Maya turned the key in the lock and pushed the heavy door open.',
      'Inside, a sunlit room filled with old books and maps waited patiently, marking the true beginning of her journey.',
    ],
    vocabulary: [
      {
        word: 'courtyard',
        definition: 'An unroofed area that is completely or partially enclosed by walls or buildings.',
        translation: 'ลานบ้าน / ลานกลางแจ้ง',
      },
      {
        word: 'determined',
        definition: 'Having made a firm decision and being resolved not to change it.',
        translation: 'มุ่งมั่น / ตั้งใจจริง',
      },
      {
        word: 'reveal',
        definition: 'To make previously unknown or secret information known to others.',
        translation: 'เปิดเผย / แสดงให้เห็น',
      },
    ],
  };
}

export async function generateReaderStory(
  input: GenerateReaderStoryInput
): Promise<GenerateReaderStoryOutput> {
  try {
    const res = await generateReaderStoryFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateReaderStoryFlow');
  } catch (err) {
    console.warn('generateReaderStory fallback triggered:', err);
    return getReaderStoryFallback(input);
  }
}


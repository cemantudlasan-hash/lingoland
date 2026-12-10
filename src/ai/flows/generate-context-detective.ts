'use server';

/**
 * @fileOverview A flow that generates a context clue challenge.
 * - generateContextDetective - A function that creates a paragraph with a missing word.
 */

import { ai } from '@/ai/genkit';
import { 
  GenerateContextDetectiveInputSchema, 
  GenerateContextDetectiveOutputSchema, 
  type GenerateContextDetectiveInput, 
  type GenerateContextDetectiveOutput 
} from '@/ai/flows/schemas/context-detective-schema';

const prompt = ai.definePrompt({
  name: 'generateContextDetectivePrompt',
  input: { schema: GenerateContextDetectiveInputSchema },
  output: { schema: GenerateContextDetectiveOutputSchema },
  prompt: `You are an expert ESL educator creating a reading comprehension game called "Context Detective".
  
  Your task is to generate a challenge where a student must guess a missing word based on context clues.
  
  1. Write a short, engaging paragraph (2-4 sentences) appropriate for a {{difficulty}} level student.
  2. Choose ONE significant vocabulary word (noun, verb, or adjective) and replace it with '____'.
  3. The word should be clearly guessable from the other words in the sentences.
  
  Difficulty Guidelines:
  - 'beginner': Simple sentences about daily life, family, or basic activities (e.g., "The sun was very ____, so I wore my sunglasses.").
  - 'intermediate': More descriptive paragraphs about travel, work, or hobbies (e.g., "The weather was unpredictable, so the pilot decided to ____ the flight until it was safe to fly.").
  - 'advanced': Nuanced paragraphs about science, history, or abstract concepts.

  {{#if usedAnswers}}
  IMPORTANT: Do not use any of the following as the answer:
  {{#each usedAnswers}}
  - {{this}}
  {{/each}}
  {{/if}}

  Provide the paragraph with the blank, the correct answer, a helpful hint, and an explanation of the context clues.
  `,
});

const generateContextDetectiveFlow = ai.defineFlow(
  {
    name: 'generateContextDetectiveFlow',
    inputSchema: GenerateContextDetectiveInputSchema,
    outputSchema: GenerateContextDetectiveOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return {
        ...output!,
        answer: output!.answer.trim().toLowerCase()
    };
  }
);

const CONTEXT_DETECTIVE_FALLBACKS: Record<
  GenerateContextDetectiveInput['difficulty'],
  GenerateContextDetectiveOutput[]
> = {
  beginner: [
    {
      paragraphWithBlank:
        'Maya looked out the window and saw dark gray clouds covering the sky. She grabbed her yellow ____ before stepping outside so she would stay dry on her walk to school.',
      answer: 'umbrella',
      hint: 'It is something you hold over your head when it rains.',
      explanation: "Clues like 'dark gray clouds' and 'stay dry' point to an umbrella.",
    },
    {
      paragraphWithBlank:
        'After playing soccer in the park for two hours, Leo felt very ____. He ran straight to the kitchen and drank two big glasses of cold water.',
      answer: 'thirsty',
      hint: 'This adjective describes needing something to drink.',
      explanation: "Drinking 'two big glasses of cold water' after exercise shows that he was thirsty.",
    },
    {
      paragraphWithBlank:
        'The library is always very ____ in the morning. Everyone whispers softly so nobody is disturbed while reading or studying.',
      answer: 'quiet',
      hint: 'This word means making very little or no noise.',
      explanation: "The clue 'whispers softly so nobody is disturbed' indicates a quiet environment.",
    },
  ],
  intermediate: [
    {
      paragraphWithBlank:
        'Because the mountain road was covered in thick fog, the driver had to ____ down and turn on the headlights. Moving slowly helped everyone reach the cabin safely.',
      answer: 'slow',
      hint: 'This verb means to reduce your speed.',
      explanation: "The phrase 'Moving slowly helped everyone reach the cabin safely' points directly to 'slow'.",
    },
    {
      paragraphWithBlank:
        'Even though the museum was crowded, the ancient painting was so ____ that visitors stood silently admiring its tiny brushstrokes for minutes.',
      answer: 'captivating',
      hint: 'This adjective means holding your attention completely.',
      explanation: "Visitors standing 'silently admiring its tiny brushstrokes' shows the painting was captivating.",
    },
    {
      paragraphWithBlank:
        'Before signing the rental agreement, Elena read every page carefully to ____ that there were no hidden fees or unexpected rules.',
      answer: 'ensure',
      hint: 'This verb means to make certain that something is true or will happen.',
      explanation: "Reading 'every page carefully' to check for hidden fees is done to ensure accuracy.",
    },
  ],
  advanced: [
    {
      paragraphWithBlank:
        'Although the initial experiment failed to produce the expected results, the researchers remained ____ and redesigned the apparatus for a second trial.',
      answer: 'resilient',
      hint: 'This adjective describes recovering quickly from setbacks.',
      explanation: "Continuing to redesign the apparatus after a failed experiment demonstrates being resilient.",
    },
    {
      paragraphWithBlank:
        'The diplomat’s speech was deliberately ____, allowing both sides of the debate to interpret her remarks as supportive without committing to a single policy.',
      answer: 'ambiguous',
      hint: 'This adjective means open to more than one interpretation.',
      explanation: "Allowing 'both sides of the debate to interpret her remarks' differently defines something ambiguous.",
    },
    {
      paragraphWithBlank:
        'Over decades of wind and rain, the sharp limestone cliffs gradually ____ into smooth, rounded hills along the coastline.',
      answer: 'eroded',
      hint: 'This past-tense verb means gradually worn away by natural forces.',
      explanation: "Wind and rain wearing sharp cliffs into smooth hills over decades describes erosion ('eroded').",
    },
  ],
};

function getContextDetectiveFallback(
  input: GenerateContextDetectiveInput
): GenerateContextDetectiveOutput {
  const pool =
    CONTEXT_DETECTIVE_FALLBACKS[input.difficulty] ?? CONTEXT_DETECTIVE_FALLBACKS.beginner;
  const used = new Set((input.usedAnswers ?? []).map((a) => a.trim().toLowerCase()));
  const unused = pool.filter((item) => !used.has(item.answer.toLowerCase()));
  const candidates = unused.length > 0 ? unused : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function generateContextDetective(
  input: GenerateContextDetectiveInput
): Promise<GenerateContextDetectiveOutput> {
  try {
    const res = await generateContextDetectiveFlow(input);
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateContextDetective fallback:', err);
    return getContextDetectiveFallback(input);
  }
}

export type { GenerateContextDetectiveOutput, GenerateContextDetectiveInput };


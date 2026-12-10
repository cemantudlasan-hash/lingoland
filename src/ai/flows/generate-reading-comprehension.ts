
'use server';

/**
 * @fileOverview A flow that generates a reading comprehension exercise.
 * - generateReadingComprehension - A function that generates a passage and a question.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateReadingComprehensionInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  usedTopics: z.array(z.string()).optional().describe('A list of topics already used to ensure variety.'),
});
export type GenerateReadingComprehensionInput = z.infer<typeof GenerateReadingComprehensionInputSchema>;

const GenerateReadingComprehensionOutputSchema = z.object({
  passage: z.string().describe('A short reading passage appropriate for the difficulty level.'),
  topic: z.string().describe('The topic of the passage.'),
  question: z.string().describe('A multiple-choice question about the passage.'),
  options: z.array(z.string()).length(4).describe('An array of 4 possible answers for the question.'),
  correctAnswer: z.string().describe('The correct answer from the options array.'),
});
export type GenerateReadingComprehensionOutput = z.infer<typeof GenerateReadingComprehensionOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateReadingComprehensionPrompt',
  input: {schema: GenerateReadingComprehensionInputSchema},
  output: {schema: GenerateReadingComprehensionOutputSchema},
  prompt: `You are an expert ESL teacher. Generate a short reading comprehension exercise for a {{difficulty}}-level student.
  
  Please provide:
  1. A short, engaging reading passage.
  2. A short, one or two word topic for the passage.
  3. A multiple-choice question that tests understanding of the main idea or a key detail in the passage.
  4. Four answer options. One must be correct, and the other three should be plausible but incorrect distractors.
  5. The correct answer.

  The length and complexity should be appropriate for the {{difficulty}} level.
  
  {{#if usedTopics}}
  The passage should be on a different topic than the following:
  {{#each usedTopics}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateReadingComprehensionFlow = ai.defineFlow(
  {
    name: 'generateReadingComprehensionFlow',
    inputSchema: GenerateReadingComprehensionInputSchema,
    outputSchema: GenerateReadingComprehensionOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);


const READING_FALLBACKS: Record<GenerateReadingComprehensionInput['difficulty'], GenerateReadingComprehensionOutput[]> = {
  beginner: [
    {
      passage:
        'Every Saturday morning, Maya walks to the local market with her grandmother. They buy fresh apples, sweet oranges, and warm bread. On the way home, Maya likes to count the colorful flowers growing along the sidewalk.',
      topic: 'Weekend Market',
      question: 'When do Maya and her grandmother visit the local market?',
      options: [
        'Every Saturday morning',
        'Every Sunday evening',
        'On Friday afternoons',
        'Once a month',
      ],
      correctAnswer: 'Every Saturday morning',
    },
    {
      passage:
        'Leo has a small gray cat named Milo. Milo loves sleeping on the sunny windowsill during the afternoon. Whenever Leo opens a can of fish, Milo runs into the kitchen right away.',
      topic: 'Pet Cat',
      question: 'Where does Milo like to sleep in the afternoon?',
      options: [
        'On the sunny windowsill',
        'Under the kitchen table',
        'Inside a cardboard box',
        'On the front porch',
      ],
      correctAnswer: 'On the sunny windowsill',
    },
  ],
  intermediate: [
    {
      passage:
        'Honeybees play an essential role in helping plants grow. As they fly from flower to flower collecting nectar, pollen sticks to their fuzzy bodies and is carried to other plants. Without this pollination, many fruits and vegetables would not be able to produce seeds.',
      topic: 'Honeybee Pollination',
      question: 'Why are honeybees important for fruits and vegetables?',
      options: [
        'They transfer pollen between flowers so plants can produce seeds.',
        'They water the roots of plants during dry weather.',
        'They protect gardens from cold winter winds.',
        'They turn fallen leaves into rich soil.',
      ],
      correctAnswer: 'They transfer pollen between flowers so plants can produce seeds.',
    },
    {
      passage:
        'Before clocks became common in homes, people used sundials to tell the time of day. A sundial has a flat plate and a raised pointer that casts a shadow as the sun moves across the sky. However, sundials only work when the sun is shining, so they are not useful on cloudy days or at night.',
      topic: 'Ancient Sundials',
      question: 'What is a major limitation of a sundial?',
      options: [
        'It cannot tell time at night or on cloudy days.',
        'It must be wound up every morning.',
        'It only works indoors near a window.',
        'It loses accuracy during the summer.',
      ],
      correctAnswer: 'It cannot tell time at night or on cloudy days.',
    },
  ],
  advanced: [
    {
      passage:
        'Urban heat islands occur when cities replace natural vegetation with dense concentrations of pavement, buildings, and other surfaces that absorb and retain heat. Consequently, metropolitan areas often record noticeably higher temperatures than surrounding rural regions, particularly after sunset. Planting street trees and installing reflective roofs are two practical strategies cities use to mitigate this effect.',
      topic: 'Urban Heat',
      question: 'What is one way cities can reduce the urban heat island effect?',
      options: [
        'Planting street trees and using reflective roofs',
        'Building taller glass skyscrapers',
        'Increasing highway traffic at night',
        'Replacing parks with paved parking lots',
      ],
      correctAnswer: 'Planting street trees and using reflective roofs',
    },
    {
      passage:
        'Deep-sea hydrothermal vents, discovered in the late 1970s, support thriving ecosystems without any sunlight. Instead of relying on photosynthesis, specialized bacteria convert minerals such as hydrogen sulfide into energy through a process called chemosynthesis. These bacteria form the base of a unique food web that sustains giant tube worms, blind shrimp, and other unusual marine species.',
      topic: 'Hydrothermal Vents',
      question: 'How do bacteria near hydrothermal vents produce energy?',
      options: [
        'Through chemosynthesis using minerals like hydrogen sulfide',
        'By absorbing faint sunlight from the ocean surface',
        'By feeding on drifting kelp from coastal waters',
        'Through rapid photosynthesis in warm water',
      ],
      correctAnswer: 'Through chemosynthesis using minerals like hydrogen sulfide',
    },
  ],
};

function getReadingFallback(input: GenerateReadingComprehensionInput): GenerateReadingComprehensionOutput {
  const used = new Set((input.usedTopics ?? []).map(t => t.toLowerCase()));
  const pool = READING_FALLBACKS[input.difficulty] ?? READING_FALLBACKS.beginner;
  const available = pool.filter(item => !used.has(item.topic.toLowerCase()));
  const candidates = available.length > 0 ? available : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function generateReadingComprehension(
  input: GenerateReadingComprehensionInput
): Promise<GenerateReadingComprehensionOutput> {
  try {
    const res = await generateReadingComprehensionFlow(input);
    if (res && res.passage && res.options?.length === 4) return res;
    throw new Error('Empty response from generateReadingComprehensionFlow');
  } catch (err) {
    console.warn('generateReadingComprehension failed, using fallback:', err);
    return getReadingFallback(input);
  }
}

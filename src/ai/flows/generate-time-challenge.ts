
'use server';

/**
 * @fileOverview A flow that generates a time-calculation math challenge.
 */

import { ai } from '@/ai/genkit';
import { 
  GenerateTimeChallengeInputSchema, 
  GenerateTimeChallengeOutputSchema, 
  type GenerateTimeChallengeInput, 
  type GenerateTimeChallengeOutput 
} from '@/ai/flows/schemas/time-traveler-schema';

const prompt = ai.definePrompt({
  name: 'generateTimeChallengePrompt',
  input: { schema: GenerateTimeChallengeInputSchema },
  output: { schema: GenerateTimeChallengeOutputSchema },
  prompt: `You are an expert math educator creating a game called "Time Traveler".
  
  Your task is to generate a word problem involving clocks and durations.
  
  1. Create an engaging scenario (e.g., catching a flight, starting a movie, a school schedule).
  2. The student must calculate either the Start Time, End Time, or the Duration (Elapsed Time).
  3. Provide 4 multiple-choice options. Shuffled.
  4. Provide a clear, step-by-step mathematical explanation.

  Difficulty Guidelines:
  - 'beginner': Simple whole hours or half-hours (e.g., 2:00 to 4:30).
  - 'intermediate': Scenarios involving minutes like 15, 45, or spanning across midday (AM to PM).
  - 'advanced': Multiple legs of a journey, complex crossing of midnight, or using 24-hour clock formats.

  Ensure the correct answer is accurately calculated.
  `,
});

const generateTimeChallengeFlow = ai.defineFlow(
  {
    name: 'generateTimeChallengeFlow',
    inputSchema: GenerateTimeChallengeInputSchema,
    outputSchema: GenerateTimeChallengeOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);

const TIME_CHALLENGE_FALLBACKS: Record<
  GenerateTimeChallengeInput['difficulty'],
  GenerateTimeChallengeOutput
> = {
  beginner: {
    scenario: 'A movie starts at 2:00 PM and lasts for 2 hours and 30 minutes. What time does the movie end?',
    answer: '4:30 PM',
    options: ['4:00 PM', '4:30 PM', '5:00 PM', '3:30 PM'],
    explanation: 'Start at 2:00 PM. Add 2 hours to get 4:00 PM, then add 30 minutes to reach 4:30 PM.',
  },
  intermediate: {
    scenario: 'A train departs at 10:45 AM and arrives at its destination at 1:15 PM. How long was the journey?',
    answer: '2 hours 30 minutes',
    options: ['2 hours 15 minutes', '2 hours 30 minutes', '2 hours 45 minutes', '3 hours 15 minutes'],
    explanation: 'From 10:45 AM to 12:45 PM is 2 hours. Adding 30 minutes from 12:45 PM reaches 1:15 PM, for a total of 2 hours and 30 minutes.',
  },
  advanced: {
    scenario: 'An overnight flight departs at 22:35 and lands at 06:20 the next morning. What is the total flight duration?',
    answer: '7 hours 45 minutes',
    options: ['7 hours 15 minutes', '7 hours 45 minutes', '8 hours 15 minutes', '8 hours 45 minutes'],
    explanation: 'From 22:35 to 00:00 (midnight) is 1 hour 25 minutes. From 00:00 to 06:20 is 6 hours 20 minutes. Adding them together gives 7 hours 45 minutes.',
  },
};

export async function generateTimeChallenge(
  input: GenerateTimeChallengeInput
): Promise<GenerateTimeChallengeOutput> {
  try {
    const res = await generateTimeChallengeFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateTimeChallengeFlow');
  } catch (err) {
    console.warn('generateTimeChallenge fallback triggered:', err);
    return TIME_CHALLENGE_FALLBACKS[input.difficulty] ?? TIME_CHALLENGE_FALLBACKS.beginner;
  }
}

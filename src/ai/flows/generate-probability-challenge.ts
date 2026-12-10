
'use server';

import { ai } from '@/ai/genkit';
import { 
  GenerateProbabilityChallengeInputSchema, 
  GenerateProbabilityChallengeOutputSchema, 
  type GenerateProbabilityChallengeInput, 
  type GenerateProbabilityChallengeOutput 
} from '@/ai/flows/schemas/probability-schema';

const prompt = ai.definePrompt({
  name: 'generateProbabilityChallengePrompt',
  input: { schema: GenerateProbabilityChallengeInputSchema },
  output: { schema: GenerateProbabilityChallengeOutputSchema },
  prompt: `You are a statistics professor creating a mission for the "Probability Pilot" game.
  
  Your task is to generate a situational probability word problem.
  
  1. Create a scenario involving chance (picking items from a bag, rolling dice, cards, or weather probability).
  2. Ask a specific question about the likelihood of an event.
  3. Provide 4 multiple-choice options. Shuffled. Options can be in fractions, percentages, or decimals.
  4. Provide a clear, step-by-step mathematical explanation.

  Difficulty Guidelines:
  - 'beginner': Simple "1 out of X" scenarios, coins, or basic 6-sided dice.
  - 'intermediate': Scenarios with multiple items (e.g., 3 red and 5 blue balls) or independent events.
  - 'advanced': Dependent events (without replacement), conditional probability, or complex combinations.
  `,
});

const generateProbabilityChallengeFlow = ai.defineFlow(
  {
    name: 'generateProbabilityChallengeFlow',
    inputSchema: GenerateProbabilityChallengeInputSchema,
    outputSchema: GenerateProbabilityChallengeOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);

const PROBABILITY_FALLBACKS: Record<GenerateProbabilityChallengeInput['difficulty'], GenerateProbabilityChallengeOutput[]> = {
  beginner: [
    {
      scenario: 'A fair six-sided die is rolled once.',
      question: 'What is the probability of rolling a 4?',
      answer: '1/6',
      options: ['1/6', '1/3', '1/2', '2/6'],
      explanation: 'A standard die has 6 equally likely outcomes (1, 2, 3, 4, 5, 6), and only 1 of them is a 4, so the probability is 1/6.',
    },
    {
      scenario: 'A fair coin is flipped once.',
      question: 'What is the probability of getting heads?',
      answer: '50%',
      options: ['50%', '25%', '75%', '10%'],
      explanation: 'There are 2 equally likely outcomes (heads or tails). Getting heads is 1 out of 2, which equals 50%.',
    },
  ],
  intermediate: [
    {
      scenario: 'A bag contains 3 red marbles, 5 blue marbles, and 2 green marbles.',
      question: 'What is the probability of randomly picking a blue marble?',
      answer: '1/2',
      options: ['1/2', '3/10', '1/5', '2/5'],
      explanation: 'There are 3 + 5 + 2 = 10 marbles in total. Since 5 are blue, the probability is 5/10, which simplifies to 1/2.',
    },
    {
      scenario: 'Two fair coins are flipped at the same time.',
      question: 'What is the probability that both coins land on heads?',
      answer: '1/4',
      options: ['1/4', '1/2', '1/3', '3/4'],
      explanation: 'Each coin has a 1/2 chance of landing on heads. Because the flips are independent, multiply them: (1/2) × (1/2) = 1/4.',
    },
  ],
  advanced: [
    {
      scenario: 'A deck has 4 aces and 8 kings (12 cards total). You draw two cards one after another without replacement.',
      question: 'What is the probability that both cards drawn are aces?',
      answer: '1/11',
      options: ['1/11', '1/9', '4/12', '2/11'],
      explanation: 'The first ace has a 4/12 (1/3) chance. Without replacement, 3 aces remain out of 11 cards (3/11). Multiplying gives (1/3) × (3/11) = 1/11.',
    },
    {
      scenario: 'A box holds 5 defective bulbs and 15 working bulbs. Two bulbs are selected at random without replacement.',
      question: 'What is the probability that both selected bulbs are working?',
      answer: '21/38',
      options: ['21/38', '9/16', '3/4', '15/38'],
      explanation: 'The probability the first is working is 15/20 (3/4). The second is 14/19. Multiplying gives (3/4) × (14/19) = 42/76 = 21/38.',
    },
  ],
};

function getProbabilityFallback(input: GenerateProbabilityChallengeInput): GenerateProbabilityChallengeOutput {
  const pool = PROBABILITY_FALLBACKS[input.difficulty] ?? PROBABILITY_FALLBACKS.beginner;
  return pool[Math.floor(Math.random() * pool.length)];
}

export async function generateProbabilityChallenge(
  input: GenerateProbabilityChallengeInput
): Promise<GenerateProbabilityChallengeOutput> {
  try {
    const res = await generateProbabilityChallengeFlow(input);
    if (res && res.question && res.options?.length === 4) return res;
    throw new Error('Empty response from generateProbabilityChallengeFlow');
  } catch (err) {
    console.warn('generateProbabilityChallenge failed, using fallback:', err);
    return getProbabilityFallback(input);
  }
}

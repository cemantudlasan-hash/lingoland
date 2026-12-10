
'use server';

import { ai } from '@/ai/genkit';
import { 
  GenerateAtmosphereChallengeInputSchema, 
  GenerateAtmosphereChallengeOutputSchema, 
  type GenerateAtmosphereChallengeInput, 
  type GenerateAtmosphereChallengeOutput 
} from '@/ai/flows/schemas/atmosphere-schema';

const prompt = ai.definePrompt({
  name: 'generateAtmosphereChallengePrompt',
  input: { schema: GenerateAtmosphereChallengeInputSchema },
  output: { schema: GenerateAtmosphereChallengeOutputSchema },
  prompt: `You are a NASA flight controller creating a game for the "Atmospheric Ace" mission.
  
  Your task is to generate a sensor data challenge about Earth's atmosphere or weather phenomena.
  
  1. Describe an atmospheric layer (Exosphere, Thermosphere, Mesosphere, Stratosphere, Troposphere) or a weather event (Tornado, Hurricane, condensation, aurora).
  2. Provide 4 multiple-choice options. Shuffled.
  3. Provide a clear scientific explanation.

  Difficulty Guidelines:
  - 'beginner': Common layers like Troposphere or basic weather like Rain/Clouds.
  - 'intermediate': Stratosphere (ozone layer), Mesosphere (meteors), or specific wind patterns.
  - 'advanced': Ionosphere, Thermosphere properties, or complex meteorological concepts like the Coriolis effect.
  `,
});

const generateAtmosphereChallengeFlow = ai.defineFlow(
  {
    name: 'generateAtmosphereChallengeFlow',
    inputSchema: GenerateAtmosphereChallengeInputSchema,
    outputSchema: GenerateAtmosphereChallengeOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);

const ATMOSPHERE_FALLBACKS: Record<
  GenerateAtmosphereChallengeInput['difficulty'],
  GenerateAtmosphereChallengeOutput[]
> = {
  beginner: [
    {
      description:
        'This is the lowest layer of Earth’s atmosphere, extending from the ground up to about 12 kilometers. Almost all clouds, rain, snow, and everyday weather happen right here.',
      targetName: 'Troposphere',
      options: ['Troposphere', 'Exosphere', 'Thermosphere', 'Mesosphere'],
      explanation:
        'The troposphere contains about 75% of the atmosphere’s mass and nearly all water vapor, making it the zone of weather.',
    },
    {
      description:
        'When warm, moist air rises and cools high in the sky, water vapor turns into tiny liquid droplets or ice crystals. Millions of these droplets gather together to form this visible floating mass.',
      targetName: 'Cloud',
      options: ['Cloud', 'Aurora', 'Jet Stream', 'Ozone'],
      explanation:
        'Clouds form through condensation when rising air cools to its dew point.',
    },
  ],
  intermediate: [
    {
      description:
        'Sitting just above the troposphere, this calm layer contains the ozone layer that shields Earth from harmful ultraviolet radiation. Commercial passenger jets often cruise near its lower boundary.',
      targetName: 'Stratosphere',
      options: ['Stratosphere', 'Troposphere', 'Mesosphere', 'Exosphere'],
      explanation:
        'The stratosphere warms with altitude because ozone molecules absorb ultraviolet sunlight.',
    },
    {
      description:
        'This middle atmospheric layer is the coldest region of Earth’s atmosphere, with temperatures dropping below minus 90 degrees Celsius. Most incoming meteors burn up here before reaching the ground.',
      targetName: 'Mesosphere',
      options: ['Mesosphere', 'Stratosphere', 'Thermosphere', 'Troposphere'],
      explanation:
        'Friction with air molecules in the mesosphere vaporizes most meteoroids, creating shooting stars.',
    },
  ],
  advanced: [
    {
      description:
        'Because Earth rotates on its axis, large-scale winds and ocean currents appear to curve to the right in the Northern Hemisphere and to the left in the Southern Hemisphere.',
      targetName: 'Coriolis Effect',
      options: ['Coriolis Effect', 'Greenhouse Effect', 'Albedo Shift', 'Thermal Inversion'],
      explanation:
        'The Coriolis effect is an apparent deflection caused by Earth’s rotation beneath moving air masses.',
    },
    {
      description:
        'Within the thermosphere, solar radiation strips electrons from gas atoms to create an electrically charged region. This layer reflects certain radio waves back toward Earth and hosts vibrant auroras.',
      targetName: 'Ionosphere',
      options: ['Ionosphere', 'Troposphere', 'Stratopause', 'Hydrosphere'],
      explanation:
        'The ionosphere consists of ionized gases formed by solar extreme ultraviolet and X-ray radiation.',
    },
  ],
};

function getAtmosphereFallback(
  input: GenerateAtmosphereChallengeInput
): GenerateAtmosphereChallengeOutput {
  const pool = ATMOSPHERE_FALLBACKS[input.difficulty] ?? ATMOSPHERE_FALLBACKS.beginner;
  return pool[Math.floor(Math.random() * pool.length)];
}

export async function generateAtmosphereChallenge(
  input: GenerateAtmosphereChallengeInput
): Promise<GenerateAtmosphereChallengeOutput> {
  try {
    const res = await generateAtmosphereChallengeFlow(input);
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateAtmosphereChallenge fallback:', err);
    return getAtmosphereFallback(input);
  }
}

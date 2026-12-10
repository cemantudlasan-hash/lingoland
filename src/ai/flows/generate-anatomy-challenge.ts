
'use server';

/**
 * @fileOverview A flow that generates an anatomy identification challenge.
 */

import { ai } from '@/ai/genkit';
import { 
  GenerateAnatomyChallengeInputSchema, 
  GenerateAnatomyChallengeOutputSchema, 
  type GenerateAnatomyChallengeInput, 
  type GenerateAnatomyChallengeOutput 
} from '@/ai/flows/schemas/anatomy-schema';

const prompt = ai.definePrompt({
  name: 'generateAnatomyChallengePrompt',
  input: { schema: GenerateAnatomyChallengeInputSchema },
  output: { schema: GenerateAnatomyChallengeOutputSchema },
  prompt: `You are an expert biology teacher creating a game for the "Anatomy Academy".
  
  Your task is to generate a identification challenge about the human body.
  
  1. Choose a human organ (e.g., heart, lungs, liver) or a body system (e.g., circulatory system, nervous system).
  2. Provide a detailed, level-appropriate description of its vital role or physical characteristics.
  3. Provide 4 multiple-choice options. Shuffled.
  4. Provide a clear explanation of its function.

  Difficulty Guidelines:
  - 'beginner': Very common organs like heart, brain, stomach. Use simple language.
  - 'intermediate': Includes systems like respiratory or skeletal, and organs like kidneys or pancreas.
  - 'advanced': Nuanced structures like pituitary gland, endocrine system, or specific layers of tissue.

  {{#if usedAnswers}}
  IMPORTANT: Do not use any of the following as the correct answer:
  {{#each usedAnswers}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateAnatomyChallengeFlow = ai.defineFlow(
  {
    name: 'generateAnatomyChallengeFlow',
    inputSchema: GenerateAnatomyChallengeInputSchema,
    outputSchema: GenerateAnatomyChallengeOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);

const ANATOMY_FALLBACKS: Record<
  GenerateAnatomyChallengeInput['difficulty'],
  GenerateAnatomyChallengeOutput[]
> = {
  beginner: [
    {
      description:
        'This muscular organ sits slightly to the left of your chest and beats about 100,000 times a day. It pumps oxygen-rich blood to every part of the body through a network of vessels.',
      answer: 'Heart',
      options: ['Heart', 'Stomach', 'Liver', 'Kidney'],
      explanation:
        'The heart is the central pump of the circulatory system, pushing blood throughout the entire body.',
    },
    {
      description:
        'This pair of spongy organs fills your chest cavity and expands every time you take a breath. They bring fresh oxygen into your bloodstream and remove carbon dioxide when you exhale.',
      answer: 'Lungs',
      options: ['Lungs', 'Brain', 'Pancreas', 'Spleen'],
      explanation:
        'The lungs perform gas exchange, absorbing oxygen from inhaled air and releasing carbon dioxide.',
    },
    {
      description:
        'Protected inside the skull, this organ is the control center of the human body. It processes thoughts, memories, emotions, and signals from all five senses.',
      answer: 'Brain',
      options: ['Brain', 'Heart', 'Stomach', 'Skin'],
      explanation:
        'The brain directs nervous system activity, coordinating both conscious thoughts and automatic body functions.',
    },
  ],
  intermediate: [
    {
      description:
        'This bean-shaped pair of organs sits near the middle of your back, just below the rib cage. Each day they filter gallons of blood to remove waste products and extra water as urine.',
      answer: 'Kidneys',
      options: ['Kidneys', 'Gallbladder', 'Thyroid', 'Esophagus'],
      explanation:
        'The kidneys filter metabolic waste and regulate fluid and electrolyte balance in the blood.',
    },
    {
      description:
        'This body system is made up of bones, cartilage, and ligaments that give the body its shape. It also shields delicate internal organs and produces new blood cells inside bone marrow.',
      answer: 'Skeletal System',
      options: ['Skeletal System', 'Digestive System', 'Endocrine System', 'Lymphatic System'],
      explanation:
        'The skeletal system provides structural support, organ protection, movement leverage, and blood cell production.',
    },
    {
      description:
        'Located behind the stomach, this organ plays a dual role in digestion and blood sugar control. It releases digestive enzymes into the small intestine and produces insulin.',
      answer: 'Pancreas',
      options: ['Pancreas', 'Appendix', 'Larynx', 'Diaphragm'],
      explanation:
        'The pancreas secretes both digestive enzymes and hormones like insulin and glucagon to regulate blood glucose.',
    },
  ],
  advanced: [
    {
      description:
        'Often called the master gland, this pea-sized structure sits at the base of the brain. It secretes hormones that regulate growth, blood pressure, and the activity of other endocrine glands.',
      answer: 'Pituitary Gland',
      options: ['Pituitary Gland', 'Adrenal Cortex', 'Pineal Gland', 'Parathyroid'],
      explanation:
        'The pituitary gland coordinates the endocrine system by releasing trophic hormones that control other glands.',
    },
    {
      description:
        'These microscopic air sacs sit at the ends of the bronchioles inside the lungs. Their thin, moist walls allow oxygen and carbon dioxide to diffuse rapidly between air and capillaries.',
      answer: 'Alveoli',
      options: ['Alveoli', 'Nephrons', 'Villi', 'Synapses'],
      explanation:
        'Alveoli provide a massive surface area for gas exchange between inhaled air and the pulmonary capillaries.',
    },
    {
      description:
        'This dome-shaped sheet of skeletal muscle separates the thoracic cavity from the abdominal cavity. When it contracts and flattens, air is drawn into the lungs.',
      answer: 'Diaphragm',
      options: ['Diaphragm', 'Pericardium', 'Mesentery', 'Sternum'],
      explanation:
        'The diaphragm is the primary muscle of respiration, changing thoracic pressure to drive inhalation and exhalation.',
    },
  ],
};

function getAnatomyFallback(input: GenerateAnatomyChallengeInput): GenerateAnatomyChallengeOutput {
  const pool = ANATOMY_FALLBACKS[input.difficulty] ?? ANATOMY_FALLBACKS.beginner;
  const used = new Set((input.usedAnswers ?? []).map((a) => a.trim().toLowerCase()));
  const unused = pool.filter((item) => !used.has(item.answer.toLowerCase()));
  const candidates = unused.length > 0 ? unused : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function generateAnatomyChallenge(
  input: GenerateAnatomyChallengeInput
): Promise<GenerateAnatomyChallengeOutput> {
  try {
    const res = await generateAnatomyChallengeFlow(input);
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateAnatomyChallenge fallback:', err);
    return getAnatomyFallback(input);
  }
}

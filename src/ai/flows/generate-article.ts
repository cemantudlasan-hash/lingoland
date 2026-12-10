
'use server';

/**
 * @fileOverview A flow that generates an ESL article.
 * - generateArticle - A function that creates an article.
 * - GenerateArticleInput - The input type for the function.
 * - GenerateArticleOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const ArticleSchema = z.object({
  title: z.string().describe('The title of the article.'),
  description: z.string().describe('A short, one-sentence description of the article.'),
  content: z.string().describe('The full content of the article, consisting of several paragraphs.'),
  imageHint: z.string().max(20).describe('One or two keywords for a stock photo that represents the article (e.g., "park nature").'),
});

const GenerateArticleInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  existingTitles: z.array(z.string()).optional().describe('A list of existing article titles to avoid generating duplicates.'),
});
export type GenerateArticleInput = z.infer<typeof GenerateArticleInputSchema>;

const GenerateArticleOutputSchema = z.object({
    article: ArticleSchema
});
export type GenerateArticleOutput = z.infer<typeof GenerateArticleOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateArticlePrompt',
  input: {schema: GenerateArticleInputSchema},
  output: {schema: GenerateArticleOutputSchema},
  prompt: `You are an expert ESL content creator. Generate a short, engaging, and original article suitable for an English learner at the {{difficulty}} level.

The article must have:
1.  A short, catchy title.
2.  A one-sentence description summarizing the article.
3.  The full article content, with 3-5 paragraphs. The content should be grammatically correct and appropriate for the difficulty level.
4.  A one or two-word hint for a relevant stock photo.

{{#if existingTitles}}
Do not generate an article with any of the following titles:
{{#each existingTitles}}
- {{this}}
{{/each}}
{{/if}}

Choose a topic that is interesting and informative for a general audience. Example topics could include: science, history, travel, technology, daily life, or culture.
`,
});

const generateArticleFlow = ai.defineFlow(
  {
    name: 'generateArticleFlow',
    inputSchema: GenerateArticleInputSchema,
    outputSchema: GenerateArticleOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);


const ARTICLE_FALLBACKS: Record<
  GenerateArticleInput['difficulty'],
  GenerateArticleOutput['article'][]
> = {
  beginner: [
    {
      title: 'A Morning at the Local Market',
      description: 'Discover how fresh food and friendly neighbors make weekend markets special.',
      content:
        'Every Saturday morning, the town square fills with colorful tents and the smell of fresh bread. Farmers from nearby villages bring baskets of bright tomatoes, sweet apples, and green herbs.\n\nPeople walk slowly from stall to stall, greeting their neighbors and asking about the week. Many shoppers bring cloth bags so they can carry their groceries without using plastic.\n\nBefore going home, families often stop at a small bakery stand for warm pastries and tea. Visiting the market is a simple way to enjoy good food and feel connected to the community.',
      imageHint: 'farmers market',
    },
    {
      title: 'Why Bees Matter to Our Gardens',
      description: 'Learn how tiny bees help flowers, fruits, and vegetables grow around the world.',
      content:
        'When you see a bee resting on a flower, it is doing very important work. Bees fly from plant to plant to drink sweet nectar, and tiny grains of pollen stick to their legs.\n\nAs the bee visits the next flower, that pollen helps the plant make seeds and fruit. Without bees, many of our favorite foods—such as strawberries, almonds, and cucumbers—would be much harder to grow.\n\nYou can help bees by planting colorful flowers in a sunny spot or on a balcony. Even a small pot of lavender or marigolds gives bees a safe place to visit.',
      imageHint: 'bee flower',
    },
  ],
  intermediate: [
    {
      title: 'The Rise of Urban Pocket Forests',
      description: 'Cities around the world are planting dense mini-forests to cool streets and boost wildlife.',
      content:
        'In crowded cities, finding space for a large park can be nearly impossible. To solve this problem, urban planners have started creating pocket forests—tiny, densely packed woodlands no larger than a tennis court.\n\nUsing a planting method developed by Japanese botanist Akira Miyawaki, volunteers plant dozens of native tree and shrub species close together. Because the plants compete for sunlight, they grow much faster than trees planted far apart.\n\nWithin just a few years, these miniature ecosystems lower nearby street temperatures, absorb heavy rainwater, and welcome birds and butterflies back into the neighborhood.',
      imageHint: 'urban forest',
    },
    {
      title: 'How Night Trains Are Returning to Europe',
      description: 'Travelers are rediscovering overnight rail journeys as a calm alternative to short flights.',
      content:
        'For decades, budget airlines pushed overnight trains off the map across much of Europe. Recently, however, travelers looking for lower carbon emissions and less airport stress have sparked a revival of sleeper routes.\n\nModern night trains offer private cabins, quiet reading lights, and breakfast delivered to your door before arrival. You can board in one capital city at dusk and wake up in the heart of another country.\n\nWhile rail tickets can still be pricey during peak seasons, governments and rail operators are investing in new carriages to make cross-border night travel more accessible.',
      imageHint: 'night train',
    },
  ],
  advanced: [
    {
      title: 'The Quiet Architecture of Deep-Sea Cables',
      description: 'Nearly all international internet traffic travels along slender fiber-optic lines on the ocean floor.',
      content:
        'When you send a message across continents, it rarely travels through satellites overhead. Instead, over ninety-five percent of intercontinental data pulses through hair-thin glass fibers bundled inside armored undersea cables.\n\nLaid by specialized ships across abyssal plains and underwater mountain ranges, these cables are engineered to withstand crushing pressure and shifting currents. Near coastlines, where fishing anchors pose a constant hazard, steel sheathing protects the delicate core.\n\nAs cloud computing and global collaboration expand, engineers continue designing higher-capacity repeaters to keep the world’s digital infrastructure resilient beneath the waves.',
      imageHint: 'ocean cable',
    },
    {
      title: 'Memory Palaces and the Art of Spatial Recall',
      description: 'An ancient mnemonic technique uses familiar places to help the brain store complex information.',
      content:
        'Long before smartphones and pocket notebooks, ancient Greek and Roman orators memorized lengthy speeches by walking through imaginary buildings in their minds. Known as the method of loci, or a memory palace, this technique pairs abstract facts with vivid visual landmarks.\n\nNeuroscience suggests the strategy works because human brains evolved strong spatial navigation systems. By placing each concept on a familiar kitchen table or hallway staircase, learners tap into regions of the hippocampus already specialized for mapping environments.\n\nToday, memory champions and language learners alike still use spatial visualization to recall vocabulary lists, historical timelines, and intricate presentations.',
      imageHint: 'historic library',
    },
  ],
};

function getArticleFallback(input: GenerateArticleInput): GenerateArticleOutput {
  const pool = ARTICLE_FALLBACKS[input.difficulty] ?? ARTICLE_FALLBACKS.beginner;
  const existing = new Set((input.existingTitles ?? []).map((t) => t.trim().toLowerCase()));
  const unused = pool.filter((item) => !existing.has(item.title.toLowerCase()));
  const candidates = unused.length > 0 ? unused : pool;
  return { article: candidates[Math.floor(Math.random() * candidates.length)] };
}

export async function generateArticle(
  input: GenerateArticleInput
): Promise<GenerateArticleOutput> {
  try {
    const res = await generateArticleFlow(input);
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateArticle fallback:', err);
    return getArticleFallback(input);
  }
}

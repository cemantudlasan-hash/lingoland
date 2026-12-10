
'use server';

/**
 * @fileOverview A flow that generates a vocabulary exercise with word-definition pairs.
 * - generateVocabExercise - A function that generates a vocabulary exercise.
 */

import {ai} from '@/ai/genkit';
import { z } from 'zod';

const GenerateVocabExerciseInputSchema = z.object({
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  count: z.number().int().positive().describe('The number of word-definition pairs to generate.'),
  usedWords: z.array(z.string()).optional().describe('A list of words that have already been used in this session to avoid repetition.'),
  category: z.string().optional().describe('An optional category or theme to focus the vocabulary on.'),
  salt: z.number().optional().describe('A random value to prevent cached or repetitive responses.'),
});
export type GenerateVocabExerciseInput = z.infer<typeof GenerateVocabExerciseInputSchema>;

const WordDefinitionPairSchema = z.object({
    word: z.string().describe('A single vocabulary word.'),
    definition: z.string().describe('The definition of the word.'),
});

const GenerateVocabExerciseOutputSchema = z.object({
  pairs: z.array(WordDefinitionPairSchema).describe('An array of word-definition pairs.'),
});
export type GenerateVocabExerciseOutput = z.infer<typeof GenerateVocabExerciseOutputSchema>;


const prompt = ai.definePrompt({
  name: 'generateVocabExercisePrompt',
  input: {schema: GenerateVocabExerciseInputSchema},
  output: {schema: GenerateVocabExerciseOutputSchema},
  prompt: `You are an expert ESL teacher. Generate {{count}} vocabulary words with their corresponding definitions, appropriate for a {{difficulty}} level student.
  
  {{#if category}}
  The words should be strictly related to the theme or category: **{{category}}**.
  {{/if}}

  Ensure the words are distinct and the definitions are clear and concise. 
  
  {{#if usedWords}}
  IMPORTANT: Do not generate any of the following words as they have already been used:
  {{#each usedWords}}
  - {{this}}
  {{/each}}
  {{/if}}

  Be creative! Avoid using the same basic words repeatedly. Try to find interesting but level-appropriate synonyms and concepts.
  `,
});

const generateVocabExerciseFlow = ai.defineFlow(
  {
    name: 'generateVocabExerciseFlow',
    inputSchema: GenerateVocabExerciseInputSchema,
    outputSchema: GenerateVocabExerciseOutputSchema,
  },
  async input => {
    const {output} = await prompt(input, { config: { temperature: 1.2 } });
    return output!;
  }
);

const VOCAB_FALLBACKS: Record<
  GenerateVocabExerciseInput['difficulty'],
  Array<{ word: string; definition: string }>
> = {
  beginner: [
    { word: 'cheerful', definition: 'Noticeably happy and optimistic.' },
    { word: 'ancient', definition: 'Belonging to the very distant past.' },
    { word: 'discover', definition: 'To find something for the first time.' },
    { word: 'polite', definition: 'Showing good manners and respect for others.' },
    { word: 'journey', definition: 'An act of traveling from one place to another.' },
    { word: 'bright', definition: 'Giving out or reflecting a lot of light.' },
    { word: 'brave', definition: 'Ready to face danger or pain without showing fear.' },
    { word: 'calm', definition: 'Not showing or feeling nervousness, anger, or other strong emotions.' },
    { word: 'clever', definition: 'Quick to understand, learn, and devise ideas.' },
    { word: 'cozy', definition: 'Giving a feeling of comfort, warmth, and relaxation.' },
    { word: 'eager', definition: 'Wanting to do or have something very much.' },
    { word: 'famous', definition: 'Known about by many people.' },
    { word: 'gentle', definition: 'Mild in temperament or behavior; kind and tender.' },
    { word: 'honest', definition: 'Free of deceit; truthful and sincere.' },
    { word: 'hungry', definition: 'Feeling or displaying the need for food.' },
    { word: 'kind', definition: 'Having a friendly, generous, and considerate nature.' },
    { word: 'lazy', definition: 'Unwilling to work or use energy.' },
    { word: 'lucky', definition: 'Having, bringing, or resulting from good luck.' },
    { word: 'noisy', definition: 'Making or given to making a lot of noise.' },
    { word: 'patient', definition: 'Able to accept or tolerate delays or problems without becoming annoyed.' },
    { word: 'proud', definition: 'Feeling deep pleasure or satisfaction as a result of achievements.' },
    { word: 'quiet', definition: 'Making little or no noise.' },
    { word: 'safe', definition: 'Protected from or not exposed to danger or risk.' },
    { word: 'shy', definition: 'Being reserved or having difficulty talking to other people.' },
    { word: 'simple', definition: 'Easily understood or done; presenting no difficulty.' },
    { word: 'smart', definition: 'Having or showing a quick-witted intelligence.' },
    { word: 'strong', definition: 'Having the power to move heavy weights or perform demanding tasks.' },
    { word: 'tiny', definition: 'Very small in size.' },
    { word: 'warm', definition: 'Of or at a fairly or comfortably high temperature.' },
    { word: 'wise', definition: 'Having or showing experience, knowledge, and good judgment.' },
    { word: 'arrive', definition: 'To reach a place at the end of a journey.' },
    { word: 'borrow', definition: 'To take and use something belonging to someone else with the intention of returning it.' },
    { word: 'build', definition: 'To construct something by putting parts or material together.' },
    { word: 'carry', definition: 'To support and move someone or something from one place to another.' },
    { word: 'choose', definition: 'To pick out or select someone or something as being the best.' },
    { word: 'clean', definition: 'Free from dirt, marks, or stains.' },
    { word: 'climb', definition: 'To go or come up a slope, incline, or staircase.' },
    { word: 'collect', definition: 'To bring or gather together things, typically when scattered or widespread.' },
    { word: 'create', definition: 'To bring something into existence.' },
    { word: 'decide', definition: 'To come to a resolution in the mind as a result of consideration.' },
    { word: 'enjoy', definition: 'To take delight or pleasure in an activity or occasion.' },
    { word: 'explain', definition: 'To make an idea or situation clear to someone by describing it in detail.' },
    { word: 'finish', definition: 'To bring a task or activity to an end; complete.' },
    { word: 'follow', definition: 'To go or come after a person or thing proceeding ahead.' },
    { word: 'forget', definition: 'To fail to remember.' },
    { word: 'gather', definition: 'To come together; assemble or accumulate.' },
    { word: 'guess', definition: 'To estimate or suppose something without sufficient information.' },
    { word: 'help', definition: 'To make it easier for someone to do something by offering aid.' },
    { word: 'invite', definition: 'To make a polite, formal, or friendly request to someone to go somewhere.' },
    { word: 'laugh', definition: 'To make the spontaneous sounds and movements of the face expressing amusement.' },
    { word: 'listen', definition: 'To give one’s attention to a sound.' },
    { word: 'repair', definition: 'To fix or mend a thing suffering from damage or a fault.' },
    { word: 'share', definition: 'To have a portion of something with another or others.' },
    { word: 'smile', definition: 'To form one’s features into a pleased, kind, or amused expression.' },
    { word: 'travel', definition: 'To make a journey, typically of some length.' },
  ],
  intermediate: [
    { word: 'adapt', definition: 'To adjust or change to suit new conditions.' },
    { word: 'collaborate', definition: 'To work jointly with others on an activity.' },
    { word: 'generous', definition: 'Willing to give or share more than is expected.' },
    { word: 'obstacle', definition: 'A thing that blocks one’s way or prevents progress.' },
    { word: 'reliable', definition: 'Consistently good in quality or performance; able to be trusted.' },
    { word: 'vivid', definition: 'Producing powerful feelings or strong, clear images in the mind.' },
    { word: 'accurate', definition: 'Correct in all details; exact.' },
    { word: 'achieve', definition: 'To successfully bring about or reach a desired objective.' },
    { word: 'analyze', definition: 'To examine methodically and in detail.' },
    { word: 'approach', definition: 'A way of dealing with a situation or problem.' },
    { word: 'benefit', definition: 'An advantage or profit gained from something.' },
    { word: 'challenge', definition: 'A task or situation that tests someone’s abilities.' },
    { word: 'compare', definition: 'To estimate, measure, or note the similarity or dissimilarity between things.' },
    { word: 'concentrate', definition: 'To focus all one’s attention on a particular object or activity.' },
    { word: 'confident', definition: 'Feeling or showing certainty about something.' },
    { word: 'consider', definition: 'To think carefully about something, typically before making a decision.' },
    { word: 'contrast', definition: 'The state of being strikingly different from something else.' },
    { word: 'convince', definition: 'To cause someone to believe firmly in the truth of something.' },
    { word: 'curious', definition: 'Eager to know or learn something.' },
    { word: 'debate', definition: 'A formal discussion on a particular matter in which opposing arguments are put forward.' },
    { word: 'decline', definition: 'To politely refuse or gradually become smaller or weaker.' },
    { word: 'demonstrate', definition: 'To clearly show the existence or truth of something by giving proof.' },
    { word: 'describe', definition: 'To give an account in words of someone or something.' },
    { word: 'determine', definition: 'To ascertain or establish exactly by research or calculation.' },
    { word: 'develop', definition: 'To grow or cause to grow and become more mature or advanced.' },
    { word: 'diverse', definition: 'Showing a great deal of variety; very different.' },
    { word: 'efficient', definition: 'Achieving maximum productivity with minimum wasted effort.' },
    { word: 'emphasize', definition: 'To give special importance or prominence to something.' },
    { word: 'encourage', definition: 'To give support, confidence, or hope to someone.' },
    { word: 'environment', definition: 'The surroundings or conditions in which a person, animal, or plant lives.' },
    { word: 'essential', definition: 'Absolutely necessary; extremely important.' },
    { word: 'evaluate', definition: 'To form an idea of the amount, number, or value of; assess.' },
    { word: 'evidence', definition: 'The available body of facts or information indicating whether a belief is true.' },
    { word: 'flexible', definition: 'Capable of bending easily without breaking, or able to change.' },
    { word: 'focus', definition: 'The center of interest or activity.' },
    { word: 'frequent', definition: 'Occurring or done on many occasions, in many cases, or in quick succession.' },
    { word: 'gradual', definition: 'Taking place or progressing slowly or by degrees.' },
    { word: 'identify', definition: 'To establish or indicate who or what someone or something is.' },
    { word: 'impact', definition: 'A marked effect or influence.' },
    { word: 'improve', definition: 'To make or become better.' },
    { word: 'include', definition: 'To comprise or contain as part of a whole.' },
    { word: 'indicate', definition: 'To point out or show.' },
    { word: 'inspire', definition: 'To fill someone with the urge or ability to do or feel something creative.' },
    { word: 'interpret', definition: 'To explain the meaning of information, words, or actions.' },
    { word: 'maintain', definition: 'To cause or enable a condition or state of affairs to continue.' },
    { word: 'observe', definition: 'To notice or perceive something and register it as significant.' },
    { word: 'organize', definition: 'To arrange into a structured whole; order.' },
    { word: 'persuade', definition: 'To cause someone to do something through reasoning or argument.' },
    { word: 'predict', definition: 'To say or estimate that a specified thing will happen in the future.' },
    { word: 'priority', definition: 'A thing that is regarded as more important than another.' },
    { word: 'require', definition: 'To need for a particular purpose.' },
    { word: 'resolve', definition: 'To settle or find a solution to a problem or contentious matter.' },
    { word: 'significant', definition: 'Sufficiently great or important to be worthy of attention.' },
    { word: 'strategy', definition: 'A plan of action designed to achieve a long-term or overall aim.' },
    { word: 'summarize', definition: 'To give a brief statement of the main points of something.' },
  ],
  advanced: [
    { word: 'ephemeral', definition: 'Lasting for a very short time.' },
    { word: 'pragmatic', definition: 'Dealing with things sensibly and realistically.' },
    { word: 'eloquent', definition: 'Fluent or persuasive in speaking or writing.' },
    { word: 'ambiguous', definition: 'Open to more than one interpretation; not having one obvious meaning.' },
    { word: 'ubiquitous', definition: 'Present, appearing, or found everywhere.' },
    { word: 'resilient', definition: 'Able to withstand or recover quickly from difficult conditions.' },
    { word: 'alleviate', definition: 'To make suffering, deficiency, or a problem less severe.' },
    { word: 'anomaly', definition: 'Something that deviates from what is standard, normal, or expected.' },
    { word: 'articulate', definition: 'Having or showing the ability to speak fluently and coherently.' },
    { word: 'benevolent', definition: 'Well meaning and kindly.' },
    { word: 'candid', definition: 'Truthful and straightforward; frank.' },
    { word: 'catalyst', definition: 'A person or thing that precipitates an event or change.' },
    { word: 'coherent', definition: 'Logical and consistent.' },
    { word: 'comprehensive', definition: 'Complete; including all or nearly all elements or aspects.' },
    { word: 'conspicuous', definition: 'Standing out so as to be clearly visible.' },
    { word: 'corroborate', definition: 'To confirm or give support to a statement, theory, or finding.' },
    { word: 'credible', definition: 'Able to be believed; convincing.' },
    { word: 'dichotomy', definition: 'A division or contrast between two things that are represented as opposed.' },
    { word: 'diligent', definition: 'Having or showing care and conscientiousness in one’s work or duties.' },
    { word: 'discrepancy', definition: 'A lack of compatibility or similarity between two or more facts.' },
    { word: 'disseminate', definition: 'To spread or disperse information widely.' },
    { word: 'eclectic', definition: 'Deriving ideas, style, or taste from a broad and diverse range of sources.' },
    { word: 'emulate', definition: 'To match or surpass a person or achievement, typically by imitation.' },
    { word: 'enigmatic', definition: 'Difficult to interpret or understand; mysterious.' },
    { word: 'equitable', definition: 'Fair and impartial.' },
    { word: 'erratic', definition: 'Not even or regular in pattern or movement; unpredictable.' },
    { word: 'exacerbate', definition: 'To make a problem, bad situation, or negative feeling worse.' },
    { word: 'exemplary', definition: 'Serving as a desirable model; representing the best of its kind.' },
    { word: 'expedite', definition: 'To make an action or process happen sooner or be accomplished more quickly.' },
    { word: 'fallacy', definition: 'A mistaken belief, especially one based on unsound argument.' },
    { word: 'feasible', definition: 'Possible to do easily or conveniently.' },
    { word: 'fluctuate', definition: 'To rise and fall irregularly in number or amount.' },
    { word: 'fortuitous', definition: 'Happening by a lucky chance; fortunate.' },
    { word: 'gregarious', definition: 'Fond of company; sociable.' },
    { word: 'hypothetical', definition: 'Based on or serving as a hypothesis.' },
    { word: 'imminent', definition: 'About to happen.' },
    { word: 'impartial', definition: 'Treating all rivals or disputants equally; fair and just.' },
    { word: 'implausible', definition: 'Not seeming reasonable or probable; failing to convince.' },
    { word: 'incongruous', definition: 'Not in harmony or keeping with the surroundings or other aspects.' },
    { word: 'indifferent', definition: 'Having no particular interest or sympathy; unconcerned.' },
    { word: 'inevitable', definition: 'Certain to happen; unavoidable.' },
    { word: 'innovative', definition: 'Featuring new methods; advanced and original.' },
    { word: 'intricate', definition: 'Very complicated or detailed.' },
    { word: 'juxtapose', definition: 'To place or deal with close together for contrasting effect.' },
    { word: 'lucid', definition: 'Expressed clearly; easy to understand.' },
    { word: 'meticulous', definition: 'Showing great attention to detail; very careful and precise.' },
    { word: 'mitigate', definition: 'To make less severe, serious, or painful.' },
    { word: 'nuance', definition: 'A subtle difference in or shade of meaning, expression, or sound.' },
    { word: 'paradigm', definition: 'A typical example or pattern of something; a model.' },
    { word: 'pervasive', definition: 'Spreading widely throughout an area or a group of people.' },
    { word: 'plausible', definition: 'Seeming reasonable or probable.' },
    { word: 'profound', definition: 'Very great or intense; having or showing great knowledge or insight.' },
    { word: 'proliferate', definition: 'To increase rapidly in numbers; multiply.' },
    { word: 'scrutinize', definition: 'To examine or inspect closely and thoroughly.' },
    { word: 'tenacious', definition: 'Tending to keep a firm hold of something; persistent.' },
  ],
};

function getVocabExerciseFallback(
  input: GenerateVocabExerciseInput
): GenerateVocabExerciseOutput {
  const pool = VOCAB_FALLBACKS[input.difficulty] ?? VOCAB_FALLBACKS.beginner;
  const used = new Set((input.usedWords ?? []).map((w) => w.trim().toLowerCase()));
  const available = pool.filter((item) => !used.has(item.word.toLowerCase()));
  const source = [...available, ...pool.filter((item) => used.has(item.word.toLowerCase()))];
  // Shuffle available portion first so each Bingo Boost game gets fresh unique words
  const shuffledAvailable = [...available].sort(() => Math.random() - 0.5);
  const shuffledRemainder = pool
    .filter((item) => used.has(item.word.toLowerCase()))
    .sort(() => Math.random() - 0.5);
  const combined = [...shuffledAvailable, ...shuffledRemainder];
  const pairs = combined.slice(0, Math.min(input.count, combined.length));
  return { pairs: pairs.length > 0 ? pairs : source.slice(0, input.count) };
}

export async function generateVocabExercise(
  input: GenerateVocabExerciseInput
): Promise<GenerateVocabExerciseOutput> {
  try {
    const res = await generateVocabExerciseFlow(input);
    if (res) return res;
    throw new Error('Empty response from generateVocabExerciseFlow');
  } catch (err) {
    console.warn('generateVocabExercise fallback triggered:', err);
    return getVocabExerciseFallback(input);
  }
}

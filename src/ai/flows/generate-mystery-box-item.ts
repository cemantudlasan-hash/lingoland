'use server';

/**
 * @fileOverview Generates questions and answers for the Mystery Box game,
 * supporting both single-item and 26-box batch generation with 104+ unique fallbacks
 * to avoid question repetition across sessions.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const GenerateMysteryBoxItemInputSchema = z.object({
  topic: z.string().describe("A general topic for the question (e.g., 'Science', 'History', 'English Grammar')."),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  usedQuestions: z.array(z.string()).optional().describe("A list of questions that have already been used to avoid duplicates."),
});
export type GenerateMysteryBoxItemInput = z.infer<typeof GenerateMysteryBoxItemInputSchema>;

const GenerateMysteryBoxItemOutputSchema = z.object({
  question: z.string().describe("A clear, concise review question based on the topic and difficulty."),
  answer: z.string().describe("The correct answer to the question."),
  explanation: z.string().describe("A brief, one-sentence explanation of why the answer is correct."),
});
export type GenerateMysteryBoxItemOutput = z.infer<typeof GenerateMysteryBoxItemOutputSchema>;

const GenerateMysteryBoxBoardInputSchema = z.object({
  topics: z.array(z.string()),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  count: z.number().int().min(1).max(30).default(26),
  usedQuestions: z.array(z.string()).optional().describe("Questions used in previous sessions to avoid repetition."),
});
export type GenerateMysteryBoxBoardInput = z.infer<typeof GenerateMysteryBoxBoardInputSchema>;

const GenerateMysteryBoxBoardOutputSchema = z.object({
  items: z.array(GenerateMysteryBoxItemOutputSchema),
});

const singlePrompt = `You are an expert ESL teacher creating a single grammar question for a classroom game.

Generate one unique and clear question for a 6th-grade ESL student on the specific grammar topic of: **{{topic}}**.

CRITICAL: The question must require the user to type a single word or short phrase as the answer.
- Do NOT ask "Which of the following is correct?" or create any other multiple-choice style question.
- Instead, prefer fill-in-the-blank questions (e.g., "She ___ to the store yesterday. (go)") or direct questions (e.g., "What is the past tense of 'eat'?").
- The question MUST have only ONE SINGLE, UNDISPUTED, CORRECT answer. Avoid any ambiguity.

For the question, you must provide the single, correct answer and a simple, one-sentence explanation for why that answer is correct.`;

const batchPrompt = ai.definePrompt({
  name: 'generateMysteryBoxBoardPrompt',
  input: { schema: GenerateMysteryBoxBoardInputSchema },
  output: { schema: GenerateMysteryBoxBoardOutputSchema },
  prompt: `You are an expert ESL teacher creating {{count}} unique grammar questions for a classroom Mystery Box game.

Cover these topics evenly:
{{#each topics}}
- {{this}}
{{/each}}

Difficulty: {{difficulty}}

{{#if usedQuestions}}
IMPORTANT: Do NOT repeat any of these previously used questions:
{{#each usedQuestions}}
- {{this}}
{{/each}}
{{/if}}

CRITICAL RULES:
- Return exactly {{count}} unique items. No duplicate questions!
- Each question must require typing a single word or very short phrase (2 words max) as the answer.
- Prefer fill-in-the-blank questions (e.g., "She ___ to the store yesterday. (go)") or direct questions (e.g., "What is the past tense of 'eat'?").
- Each question MUST have only ONE undisputed correct answer and a concise one-sentence explanation.`,
});

const generateMysteryBoxItemFlow = ai.defineFlow(
  {
    name: 'generateMysteryBoxItemFlow',
    inputSchema: GenerateMysteryBoxItemInputSchema,
    outputSchema: GenerateMysteryBoxItemOutputSchema,
  },
  async ({ usedQuestions = [], ...input }) => {
    let attempts = 0;
    while (attempts < 3) {
      const { output } = await ai.generate({
        model: 'googleai/gemini-2.5-flash',
        prompt: singlePrompt,
        context: [input],
        output: { schema: GenerateMysteryBoxItemOutputSchema },
      });

      if (output && !usedQuestions.includes(output.question)) {
        return output;
      }
      attempts++;
    }
    const { output } = await ai.generate({
      model: 'googleai/gemini-2.5-flash',
      prompt: singlePrompt,
      context: [input],
      output: { schema: GenerateMysteryBoxItemOutputSchema },
    });
    return output!;
  }
);

const generateMysteryBoxBoardFlow = ai.defineFlow(
  {
    name: 'generateMysteryBoxBoardFlow',
    inputSchema: GenerateMysteryBoxBoardInputSchema,
    outputSchema: GenerateMysteryBoxBoardOutputSchema,
  },
  async (input) => {
    const { output } = await batchPrompt(input);
    return output!;
  }
);

function fisherYatesShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const MYSTERY_BOX_FALLBACK_POOL: GenerateMysteryBoxItemOutput[] = [
  // Set 1: Verb Tenses
  { question: 'She ___ to the library every Saturday. (go)', answer: 'goes', explanation: 'Third-person singular subjects like "she" take "-es" with "go" in the simple present.' },
  { question: 'What is the past tense of "eat"?', answer: 'ate', explanation: '"Eat" is an irregular verb whose simple past tense is "ate".' },
  { question: 'They ___ soccer in the park yesterday. (play)', answer: 'played', explanation: 'Regular verbs add "-ed" for the simple past tense.' },
  { question: 'He ___ watching a movie right now. (be)', answer: 'is', explanation: '"He" takes the singular present continuous auxiliary "is".' },
  { question: 'Tomorrow, we ___ visit the science museum. (will)', answer: 'will', explanation: 'Use "will" before the base verb to express a future plan or prediction.' },
  { question: 'What is the past tense of "write"?', answer: 'wrote', explanation: '"Write" is an irregular verb whose past simple form is "wrote".' },
  { question: 'My brother ___ his bike to school every day. (ride)', answer: 'rides', explanation: 'Singular third-person subjects add "-s" in the simple present tense.' },
  { question: 'We ___ very tired after the long hike last night. (be)', answer: 'were', explanation: 'Plural subject "We" in the past tense takes "were".' },
  { question: 'What is the past tense of "buy"?', answer: 'bought', explanation: '"Buy" is an irregular verb whose past simple form is "bought".' },
  { question: 'Listen! Someone ___ playing the piano. (be)', answer: 'is', explanation: 'Singular indefinite pronouns like "someone" take "is".' },
  { question: 'What is the past participle of "speak"?', answer: 'spoken', explanation: 'The three forms are speak / spoke / spoken.' },
  { question: 'I have ___ in this city for five years. (live)', answer: 'lived', explanation: 'Present perfect uses "have/has" + past participle ("lived").' },
  { question: 'What is the past tense of "drink"?', answer: 'drank', explanation: '"Drink" changes to "drank" in the simple past tense.' },

  // Set 2: Prepositions
  { question: 'The cat is sleeping ___ the sofa. (on / in / at)', answer: 'on', explanation: 'Use "on" when something rests on top of a surface.' },
  { question: 'Our English class starts ___ 9:00 AM. (in / on / at)', answer: 'at', explanation: 'Use the preposition "at" for exact clock times.' },
  { question: 'My birthday is ___ July. (in / on / at)', answer: 'in', explanation: 'Use "in" for months, seasons, and years.' },
  { question: 'We have a test ___ Monday morning. (in / on / at)', answer: 'on', explanation: 'Use "on" for specific days of the week.' },
  { question: 'The keys are ___ my backpack. (in / on / at)', answer: 'in', explanation: 'Use "in" when something is inside an enclosed space.' },
  { question: 'We usually eat dinner ___ night. (in / on / at)', answer: 'at', explanation: 'Use the fixed expression "at night".' },
  { question: 'The picture hangs ___ the wall. (on / in / at)', answer: 'on', explanation: 'Use "on" for surfaces such as walls or tables.' },
  { question: 'She arrived ___ the airport early. (at / on / in)', answer: 'at', explanation: 'Use "at" for a specific point or building location like the airport.' },
  { question: 'Flowers bloom ___ spring. (in / on / at)', answer: 'in', explanation: 'Use "in" before seasons of the year.' },
  { question: 'He sat ___ his two best friends. (between / among)', answer: 'between', explanation: 'Use "between" when referring to two distinct people or things.' },
  { question: 'The dog jumped ___ the fence. (over / under)', answer: 'over', explanation: '"Over" describes movement above and across an obstacle.' },
  { question: 'I have been waiting ___ two hours. (for / since)', answer: 'for', explanation: 'Use "for" with a duration of time ("two hours").' },
  { question: 'She has lived here ___ 2020. (for / since)', answer: 'since', explanation: 'Use "since" with a specific starting point in time.' },

  // Set 3: Conditionals & Modals
  { question: 'If it rains tomorrow, we ___ stay indoors.', answer: 'will', explanation: 'First conditional sentences use "will" in the main clause.' },
  { question: 'If she studies hard, she ___ pass the exam.', answer: 'will', explanation: 'First conditional results use "will" + base verb.' },
  { question: 'If I had a million dollars, I ___ travel the world.', answer: 'would', explanation: 'Second conditional sentences use "would" in the result clause.' },
  { question: 'You ___ wear a seatbelt in a car for safety. (should / could)', answer: 'should', explanation: '"Should" expresses strong advice or duty.' },
  { question: 'She ___ swim very fast when she was young. (can / could)', answer: 'could', explanation: '"Could" expresses past ability.' },
  { question: 'Students ___ not run in the hallway. (must / can)', answer: 'must', explanation: '"Must not" expresses a strict rule or prohibition.' },
  { question: 'If you heat ice, it ___. (melt)', answer: 'melts', explanation: 'Zero conditional facts use simple present in both clauses ("it melts").' },
  { question: 'If I ___ you, I would apologize right away. (be)', answer: 'were', explanation: 'Second conditional uses "were" for all subjects in formal English.' },
  { question: '___ I borrow your pen for a moment? (May / Must)', answer: 'May', explanation: '"May I..." is a polite modal used to ask permission.' },
  { question: 'He ___ speak three languages fluently. (can / must)', answer: 'can', explanation: '"Can" expresses present ability.' },
  { question: 'We ___ finish our project before Friday. (have to / had)', answer: 'have to', explanation: '"Have to" expresses necessity or obligation.' },
  { question: 'If they leave now, they ___ catch the bus.', answer: 'will', explanation: 'First conditional uses "will" + base verb for likely results.' },
  { question: 'You look tired; you ___ get some rest. (should / would)', answer: 'should', explanation: '"Should" is used to give friendly advice.' },

  // Set 4: Phrasal Verbs & Reported Speech
  { question: 'Please turn ___ the lights before you leave. (off / on)', answer: 'off', explanation: '"Turn off" means to switch a device off.' },
  { question: 'Do not give ___! Keep trying. (up / in)', answer: 'up', explanation: '"Give up" means to stop trying.' },
  { question: 'I need to look ___ this word in the dictionary. (up / on)', answer: 'up', explanation: '"Look up" means to search for information in a reference source.' },
  { question: 'Please put ___ your jacket; it is cold outside. (on / off)', answer: 'on', explanation: '"Put on" means to dress yourself in clothing.' },
  { question: 'She said, "I am tired." -> She said that she ___ tired.', answer: 'was', explanation: 'In reported speech, present "am" shifts back to past "was".' },
  { question: 'He said, "I like pizza." -> He said that he ___ pizza.', answer: 'liked', explanation: 'In reported speech after a past verb, simple present shifts to simple past.' },
  { question: 'We need to wake ___ early tomorrow. (up / down)', answer: 'up', explanation: '"Wake up" means to stop sleeping.' },
  { question: 'Please pick ___ the trash from the floor. (up / out)', answer: 'up', explanation: '"Pick up" means to lift something from a surface.' },
  { question: 'The plane will take ___ in ten minutes. (off / up)', answer: 'off', explanation: '"Take off" means to leave the ground and begin flying.' },
  { question: 'She told me, "I can help." -> She told me she ___ help.', answer: 'could', explanation: 'In reported speech, "can" shifts back to "could".' },
  { question: 'They said, "We will call." -> They said they ___ call.', answer: 'would', explanation: 'In reported speech, "will" shifts back to "would".' },
  { question: 'Can you turn ___ the volume? I cannot hear. (up / off)', answer: 'up', explanation: '"Turn up" means to increase volume or intensity.' },
  { question: 'I ran ___ my old friend at the mall yesterday. (into / over)', answer: 'into', explanation: '"Run into" means to meet someone unexpectedly.' },

  // Set 5: Passive Voice & Articles
  { question: 'This letter ___ written by my friend yesterday. (be)', answer: 'was', explanation: 'Past simple passive uses "was" + past participle for singular subjects.' },
  { question: 'English ___ spoken in many countries around the world. (be)', answer: 'is', explanation: 'Present simple passive uses "is" + past participle for singular subjects.' },
  { question: 'The cake was ___ by my grandmother. (bake)', answer: 'baked', explanation: 'Passive voice requires the past participle ("baked").' },
  { question: 'I saw ___ elephant at the zoo. (a / an / the)', answer: 'an', explanation: 'Use "an" before singular countable nouns starting with a vowel sound.' },
  { question: 'She bought ___ new umbrella yesterday. (a / an / the)', answer: 'a', explanation: '"New" starts with a consonant sound, so use "a".' },
  { question: '___ sun rises in the east. (A / An / The)', answer: 'The', explanation: 'Use "The" for unique things in nature like the sun.' },
  { question: 'These houses ___ built in 1995. (be)', answer: 'were', explanation: 'Plural subjects in the past simple passive take "were".' },
  { question: 'He is ___ honest student. (a / an / the)', answer: 'an', explanation: '"Honest" begins with a silent "h" (vowel sound), so use "an".' },
  { question: 'The window was ___ by the strong wind. (break)', answer: 'broken', explanation: 'The past participle of "break" is "broken".' },
  { question: 'She wants to become ___ astronaut. (a / an)', answer: 'an', explanation: '"Astronaut" starts with a vowel sound, so use "an".' },
  { question: 'The homework must be ___ before noon. (finish)', answer: 'finished', explanation: 'Modal passive uses "be" + past participle ("finished").' },
  { question: 'Have you ever visited ___ Eiffel Tower? (a / an / the)', answer: 'the', explanation: 'Use "the" before famous landmarks like the Eiffel Tower.' },
  { question: 'Dinner is ___ at 7:00 PM every evening. (serve)', answer: 'served', explanation: 'Present simple passive uses "is" + past participle ("served").' },

  // Set 6: Comparatives, Superlatives, Nouns & Pronouns
  { question: 'What is the comparative form of "good"?', answer: 'better', explanation: '"Good" has the irregular comparative form "better".' },
  { question: 'What is the superlative form of "bad"?', answer: 'worst', explanation: '"Bad" has the irregular superlative form "worst".' },
  { question: 'Mount Everest is the ___ mountain in the world. (high)', answer: 'highest', explanation: 'One-syllable adjectives form the superlative with "-est".' },
  { question: 'This book is ___ interesting than that one. (more / most)', answer: 'more', explanation: 'Long adjectives use "more ... than" for comparisons.' },
  { question: 'What is the plural of "child"?', answer: 'children', explanation: '"Child" has the irregular plural form "children".' },
  { question: 'What is the plural of "tooth"?', answer: 'teeth', explanation: '"Tooth" has the irregular plural form "teeth".' },
  { question: 'What is the plural of "mouse"?', answer: 'mice', explanation: '"Mouse" has the irregular plural form "mice".' },
  { question: 'There is not ___ milk left in the fridge. (much / many)', answer: 'much', explanation: '"Milk" is uncountable, so use "much" in negative sentences.' },
  { question: 'How ___ apples are in the basket? (much / many)', answer: 'many', explanation: '"Apples" is a plural countable noun, so use "many".' },
  { question: 'This blue jacket is ___, not yours. (my / mine)', answer: 'mine', explanation: 'Use the possessive pronoun "mine" when no noun follows.' },
  { question: 'She hurt ___ while playing basketball. (herself / her)', answer: 'herself', explanation: 'Use the reflexive pronoun "herself" when subject and object are the same person.' },
  { question: 'Everyone ___ ready for the field trip. (is / are)', answer: 'is', explanation: 'Indefinite pronouns like "Everyone" take a singular verb ("is").' },
  { question: 'Neither Tom nor his sister ___ coming today. (is / are)', answer: 'is', explanation: 'With "neither ... nor", the verb agrees with the nearer singular subject ("sister").' },

  // Set 7: Gerunds, Infinitives, Conjunctions & Question Tags
  { question: 'I enjoy ___ comic books in my free time. (read)', answer: 'reading', explanation: 'The verb "enjoy" is always followed by a gerund ("-ing").' },
  { question: 'She decided ___ to university in Bangkok. (go)', answer: 'to go', explanation: 'The verb "decide" is followed by a "to"-infinitive.' },
  { question: 'We stayed home ___ it was raining heavily. (because / although)', answer: 'because', explanation: '"Because" introduces the reason for an action.' },
  { question: '___ it was cold, he went swimming. (Although / Because)', answer: 'Although', explanation: '"Although" introduces a contrast between two ideas.' },
  { question: 'You like ice cream, ___ you? (question tag)', answer: "don't", explanation: 'A positive simple present statement with "you" takes the negative tag "don\'t you?".' },
  { question: 'She is a doctor, ___ she? (question tag)', answer: "isn't", explanation: 'Positive "She is" takes the negative tag "isn\'t she?".' },
  { question: 'Thank you for ___ me with my luggage. (help)', answer: 'helping', explanation: 'After prepositions like "for", use the "-ing" gerund form.' },
  { question: 'He promised ___ on time for the meeting. (be)', answer: 'to be', explanation: '"Promise" is followed by the "to"-infinitive ("to be").' },
  { question: 'Would you mind ___ the window? (open)', answer: 'opening', explanation: '"Would you mind" is followed by a gerund ("opening").' },
  { question: 'I want to buy both the red shirt ___ the blue one. (and / or)', answer: 'and', explanation: '"Both ... and" is a correlative conjunction pair.' },
  { question: 'Either you apologize ___ you lose a point. (or / nor)', answer: 'or', explanation: '"Either ... or" is a correlative conjunction pair.' },
  { question: 'She has never been to Japan, ___ she? (has / hasn\'t)', answer: 'has', explanation: 'Statements with "never" are negative in meaning and take a positive tag ("has she?").' },
  { question: 'Learning English takes ___ and patience. (practice / practiced)', answer: 'practice', explanation: 'A noun ("practice") is needed as the direct object of "takes".' },

  // Set 8: Extra Vocabulary & Irregular Verbs
  { question: 'What is the opposite of "generous"?', answer: 'selfish', explanation: '"Selfish" is an antonym of "generous".' },
  { question: 'What is the opposite of "ancient"?', answer: 'modern', explanation: '"Modern" is the opposite of "ancient".' },
  { question: 'What is the past tense of "teach"?', answer: 'taught', explanation: '"Teach" is an irregular verb whose past simple is "taught".' },
  { question: 'What is the past tense of "catch"?', answer: 'caught', explanation: '"Catch" is an irregular verb whose past simple is "caught".' },
  { question: 'What is the past tense of "bring"?', answer: 'brought', explanation: '"Bring" is an irregular verb whose past simple is "brought".' },
  { question: 'What is the past tense of "think"?', answer: 'thought', explanation: '"Think" is an irregular verb whose past simple is "thought".' },
  { question: 'What is the past tense of "sleep"?', answer: 'slept', explanation: '"Sleep" is an irregular verb whose past simple is "slept".' },
  { question: 'What is the past tense of "feel"?', answer: 'felt', explanation: '"Feel" is an irregular verb whose past simple is "felt".' },
  { question: 'What is the past tense of "leave"?', answer: 'left', explanation: '"Leave" is an irregular verb whose past simple is "left".' },
  { question: 'What is the past tense of "find"?', answer: 'found', explanation: '"Find" is an irregular verb whose past simple is "found".' },
  { question: 'What is the past tense of "swim"?', answer: 'swam', explanation: '"Swim" changes to "swam" in the simple past tense.' },
  { question: 'What is the past tense of "fly"?', answer: 'flew', explanation: '"Fly" changes to "flew" in the simple past tense.' },
  { question: 'What is the past tense of "sing"?', answer: 'sang', explanation: '"Sing" changes to "sang" in the simple past tense.' },
  { question: 'What is the past tense of "win"?', answer: 'won', explanation: '"Win" changes to "won" in the simple past tense.' },
];

export async function generateMysteryBoxItem(
  input: GenerateMysteryBoxItemInput
): Promise<GenerateMysteryBoxItemOutput> {
  try {
    const result = await generateMysteryBoxItemFlow(input);
    if (result?.question && result?.answer) return result;
    throw new Error('Empty mystery box item');
  } catch (err: any) {
    console.warn('⚠️ AI Mystery Box item failed, using fallback:', err?.message || err);
    const used = new Set(input.usedQuestions || []);
    const unused = MYSTERY_BOX_FALLBACK_POOL.filter((item) => !used.has(item.question));
    const pool = unused.length > 0 ? unused : MYSTERY_BOX_FALLBACK_POOL;
    return pool[Math.floor(Math.random() * pool.length)];
  }
}

export async function generateMysteryBoxBoard(
  input: GenerateMysteryBoxBoardInput
): Promise<GenerateMysteryBoxItemOutput[]> {
  try {
    const result = await generateMysteryBoxBoardFlow(input);
    if (result?.items && result.items.length >= input.count) {
      return result.items.slice(0, input.count);
    }
    throw new Error('Incomplete mystery box board returned by AI');
  } catch (err: any) {
    console.warn('⚠️ AI Mystery Box board failed, using randomized non-repeating pool:', err?.message || err);
    const used = new Set(input.usedQuestions || []);
    const unused = fisherYatesShuffle(
      MYSTERY_BOX_FALLBACK_POOL.filter((item) => !used.has(item.question))
    );

    if (unused.length >= input.count) {
      return unused.slice(0, input.count);
    }

    // Top up from the rest of the shuffled pool if 4+ sessions have exhausted all 104+ items
    const selectedQuestions = new Set(unused.map((q) => q.question));
    const remainder = fisherYatesShuffle(
      MYSTERY_BOX_FALLBACK_POOL.filter((item) => !selectedQuestions.has(item.question))
    );
    return [...unused, ...remainder].slice(0, input.count);
  }
}

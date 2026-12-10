'use server';

/**
 * @fileOverview A flow that generates a conversational English challenge.
 * - generateConversationChallenge - A function that creates a dialogue scenario and response options.
 */

import { ai } from '@/ai/genkit';
import { 
  GenerateConversationChallengeInputSchema, 
  GenerateConversationChallengeOutputSchema, 
  type GenerateConversationChallengeInput, 
  type GenerateConversationChallengeOutput 
} from '@/ai/flows/schemas/conversation-schema';

const prompt = ai.definePrompt({
  name: 'generateConversationChallengePrompt',
  input: { schema: GenerateConversationChallengeInputSchema },
  output: { schema: GenerateConversationChallengeOutputSchema },
  prompt: `You are an expert ESL teacher creating a "Dialogue Dojo" game.
  
  Your task is to generate a unique, creative, and realistic conversational challenge for a student at the {{difficulty}} level in the category of: {{category}}.
  
  CRITICAL: You must vary the scenarios significantly. Even within the same category, explore different sub-topics.
  - Restaurant: Don't just order coffee. Try: complaining about a cold soup, asking for a table for 10, ordering for someone with an allergy, or splitting the bill.
  - Travel: Try: asking for a seat change on a plane, reporting a lost suitcase at the hotel, asking a local for a recommendation for a hidden gem, or navigating a train station delay.
  - Work: Try: asking for clarification on a task, introducing yourself to a new colleague, politely declining a meeting, or discussing a weekend project.
  - School: Try: asking a librarian for help finding a source, discussing a group project workload, introducing yourself to a new teacher, or inquiring about club activities.
  - Social: Try: joining a conversation at a party, inviting someone to a movie, discussing a new book, or offering help to a neighbor.
  - Emergency: Try: describing symptoms at a pharmacy, reporting a lost wallet, asking for help with a flat tire, or explaining an accidental spill.
  - Shopping: Try: returning a defective item without a receipt, asking for a different size or color, negotiating at a flea market, or finding a specific grocery item.
  - Family: Try: discussing weekend chores, asking for permission for an outing, planning a surprise party for a relative, or resolving a small disagreement about what's for dinner.
  - Hobbies: Try: joining a local sports team, explaining the rules of your favorite game, discussing a creative project like painting or music, or planning a hiking trip.
  - Technology: Try: reporting a bug to tech support, asking for advice on a new gadget, discussing the pros and cons of social media, or explaining how to use a specific app.

  1. Create a "scenario" (1-2 sentences) describing the setting and the character's motivation.
  2. Provide a "characterName" and their "characterLine" (the prompt the student must respond to).
  3. Provide 4 "options" for the student's response.
     - ONE option must be the "correct" (most natural, polite, and grammatically accurate) response.
     - The other THREE options must be "incorrect" for different reasons:
       - One should be grammatically incorrect but relevant.
       - One should be socially inappropriate (too rude or too formal for the context).
       - One should be irrelevant or nonsensical.
  4. For EACH option, provide a clear "explanation" of why it was or wasn't the best choice.

  Difficulty Guidelines:
  - 'beginner': Simple everyday language, common greetings, basic needs.
  - 'intermediate': Nuanced social cues, phrasal verbs, expressing opinions, making requests.
  - 'advanced': Idioms, subtle professional etiquette, handling conflict, complex grammar.

  {{#if usedScenarios}}
  IMPORTANT: To ensure variety, do not generate a scenario similar to any of these previous ones:
  {{#each usedScenarios}}
  - {{this}}
  {{/each}}
  {{/if}}
  `,
});

const generateConversationChallengeFlow = ai.defineFlow(
  {
    name: 'generateConversationChallengeFlow',
    inputSchema: GenerateConversationChallengeInputSchema,
    outputSchema: GenerateConversationChallengeOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);

const CONVERSATION_FALLBACKS: Record<
  GenerateConversationChallengeInput['category'],
  GenerateConversationChallengeOutput
> = {
  Restaurant: {
    scenario: 'You are at a busy bistro and notice that the soup you ordered arrived cold.',
    characterName: 'Server',
    characterLine: 'How is everything tasting over here so far?',
    options: [
      {
        text: 'Excuse me, everything else is lovely, but my soup seems a bit cold. Could you warm it up for me?',
        isCorrect: true,
        explanation: 'Polite, clear, and respectful while directly explaining the issue.',
      },
      {
        text: 'This soup is cold and I want you bring me a new one right now.',
        isCorrect: false,
        explanation: 'Too blunt and contains a grammar error ("want you bring" instead of "want you to bring").',
      },
      {
        text: 'Take this away immediately! How dare you serve cold food to a paying guest?',
        isCorrect: false,
        explanation: 'Overly aggressive and rude for a minor kitchen mistake.',
      },
      {
        text: 'I really enjoy the color of the ceiling in this dining room.',
        isCorrect: false,
        explanation: 'Irrelevant to the server’s question about your meal.',
      },
    ],
  },
  Travel: {
    scenario: 'You arrive at your hotel and realize your suitcase was left on the airport shuttle.',
    characterName: 'Receptionist',
    characterLine: 'Welcome to the Grand Hotel! Do you have a reservation under your name?',
    options: [
      {
        text: 'Yes, I do, thank you. Also, I accidentally left my suitcase on the shuttle—could you help me contact the driver?',
        isCorrect: true,
        explanation: 'Answers the receptionist’s question politely and clearly asks for help.',
      },
      {
        text: 'Yes, I have reservation, and my bag are still in the bus.',
        isCorrect: false,
        explanation: 'Contains grammar errors ("have reservation" and "bag are").',
      },
      {
        text: 'Forget the reservation and go get my suitcase this instant.',
        isCorrect: false,
        explanation: 'Rude and demanding toward someone trying to help you.',
      },
      {
        text: 'My favorite season to visit the mountains is autumn.',
        isCorrect: false,
        explanation: 'Completely unrelated to checking in or finding your luggage.',
      },
    ],
  },
  Work: {
    scenario: 'Your team lead assigns you a report, but the deadline is unclear.',
    characterName: 'David',
    characterLine: 'Could you take the lead on summarizing the client feedback this week?',
    options: [
      {
        text: 'Sure, I’d be happy to. Just to clarify, would you like the summary by Wednesday or Friday?',
        isCorrect: true,
        explanation: 'Enthusiastic, professional, and politely clarifies the deadline.',
      },
      {
        text: 'Yes, I am agree to do it when I having time.',
        isCorrect: false,
        explanation: 'Grammatically incorrect ("I am agree" and "when I having").',
      },
      {
        text: 'Why are you always giving me the boring tasks?',
        isCorrect: false,
        explanation: 'Unprofessional and confrontational in a workplace setting.',
      },
      {
        text: 'I left my umbrella on the subway this morning.',
        isCorrect: false,
        explanation: 'Off-topic and does not respond to the request.',
      },
    ],
  },
  School: {
    scenario: 'You need help finding reliable sources for a history essay in the school library.',
    characterName: 'Ms. Rivera',
    characterLine: 'Good afternoon! Are you finding everything you need for your research?',
    options: [
      {
        text: 'Not quite yet—could you point me toward the books on early twentieth-century inventors?',
        isCorrect: true,
        explanation: 'Polite, specific, and appropriate when asking a librarian for help.',
      },
      {
        text: 'I am looking for book who talks about old invention.',
        isCorrect: false,
        explanation: 'Uses incorrect relative pronoun ("who" for a book) and missing articles.',
      },
      {
        text: 'This library is disorganized, so just find my sources for me.',
        isCorrect: false,
        explanation: 'Disrespectful and overly demanding.',
      },
      {
        text: 'Basketball practice starts at four o’clock on Thursdays.',
        isCorrect: false,
        explanation: 'Unrelated to your library research.',
      },
    ],
  },
  Social: {
    scenario: 'You meet a neighbor carrying two heavy bags of groceries toward the elevator.',
    characterName: 'Sam',
    characterLine: 'Whew, I think I bought half the supermarket today!',
    options: [
      {
        text: 'Those look heavy! Would you like a hand carrying one of the bags upstairs?',
        isCorrect: true,
        explanation: 'Warm, friendly, and offers helpful assistance.',
      },
      {
        text: 'You should to buy less food next time you going shopping.',
        isCorrect: false,
        explanation: 'Contains grammar errors ("should to buy", "you going") and sounds preachy.',
      },
      {
        text: 'Step aside, you’re blocking the hallway with all those bags.',
        isCorrect: false,
        explanation: 'Insensitive and rude to a neighbor.',
      },
      {
        text: 'Did you know that penguins live in the Southern Hemisphere?',
        isCorrect: false,
        explanation: 'Random and disconnected from the situation.',
      },
    ],
  },
  Emergency: {
    scenario: 'You have a mild allergic reaction and visit a local pharmacy for advice.',
    characterName: 'Pharmacist',
    characterLine: 'Hello, how can I help you today?',
    options: [
      {
        text: 'Hi, I have an itchy rash on my arm after trying a new soap. Could you recommend something to soothe it?',
        isCorrect: true,
        explanation: 'Clearly describes the symptoms and asks for appropriate guidance.',
      },
      {
        text: 'My arm are itch very much because soap new.',
        isCorrect: false,
        explanation: 'Grammatically broken and hard to follow.',
      },
      {
        text: 'Give me your strongest medicine immediately without asking questions.',
        isCorrect: false,
        explanation: 'Unsafe and rude to a healthcare professional.',
      },
      {
        text: 'I’m looking for a good recipe for chocolate chip cookies.',
        isCorrect: false,
        explanation: 'Irrelevant at a pharmacy counter.',
      },
    ],
  },
  Shopping: {
    scenario: 'You want to exchange a sweater you bought yesterday for a larger size.',
    characterName: 'Clerk',
    characterLine: 'Hi there! Did you need help with a return or an exchange today?',
    options: [
      {
        text: 'Yes, please. I bought this sweater yesterday, and I’d like to exchange it for a medium if you have one.',
        isCorrect: true,
        explanation: 'Polite, concise, and gives all the information the clerk needs.',
      },
      {
        text: 'I want changing this sweater because it too small for me.',
        isCorrect: false,
        explanation: 'Contains grammar errors ("want changing" and missing "is").',
      },
      {
        text: 'Your sizes are ridiculous. Give me a bigger one now.',
        isCorrect: false,
        explanation: 'Unnecessarily hostile toward the store clerk.',
      },
      {
        text: 'The train station is three blocks down the street.',
        isCorrect: false,
        explanation: 'Does not answer the clerk’s question.',
      },
    ],
  },
  Family: {
    scenario: 'You and your cousin are deciding what to cook for a family dinner tonight.',
    characterName: 'Maya',
    characterLine: 'Everyone is arriving at six—do you have any ideas for dinner?',
    options: [
      {
        text: 'How about we make pasta with roasted vegetables? It’s quick and everyone likes it.',
        isCorrect: true,
        explanation: 'Friendly, collaborative, and practical.',
      },
      {
        text: 'We can cooking pasta if you are wanting to help me.',
        isCorrect: false,
        explanation: 'Contains verb form errors ("can cooking", "are wanting").',
      },
      {
        text: 'I don’t care what anyone eats, figure it out yourself.',
        isCorrect: false,
        explanation: 'Dismissive and unhelpful in a family discussion.',
      },
      {
        text: 'My math textbook is on the top shelf in my room.',
        isCorrect: false,
        explanation: 'Completely unrelated to planning dinner.',
      },
    ],
  },
  Hobbies: {
    scenario: 'You are joining a local weekend hiking group for the first time.',
    characterName: 'Alex',
    characterLine: 'Welcome to the trailhead! Have you hiked this ridge before?',
    options: [
      {
        text: 'No, it’s my first time here! I’m really excited to see the view from the top.',
        isCorrect: true,
        explanation: 'Natural, friendly, and fits the casual outdoor setting.',
      },
      {
        text: 'No, I never was hike here before today.',
        isCorrect: false,
        explanation: 'Incorrect verb tense ("never was hike" instead of "have never hiked").',
      },
      {
        text: 'Why are you asking me that? Let’s just walk already.',
        isCorrect: false,
        explanation: 'Unfriendly toward someone welcoming you to the group.',
      },
      {
        text: 'I need to renew my library card next Monday.',
        isCorrect: false,
        explanation: 'Unrelated to the hiking conversation.',
      },
    ],
  },
  Technology: {
    scenario: 'Your laptop keeps disconnecting from the office Wi-Fi, so you message IT support.',
    characterName: 'Tech Support',
    characterLine: 'Hi! What seems to be happening with your connection today?',
    options: [
      {
        text: 'My laptop drops the Wi-Fi every ten minutes, even though other devices stay connected. Any ideas?',
        isCorrect: true,
        explanation: 'Clear, informative, and helpful for troubleshooting.',
      },
      {
        text: 'The internet keep breaking on me computer every ten minute.',
        isCorrect: false,
        explanation: 'Multiple grammar errors ("keep", "me computer", "ten minute").',
      },
      {
        text: 'Your network is terrible. Fix it before I lose my temper.',
        isCorrect: false,
        explanation: 'Rude and unhelpful for resolving a technical issue.',
      },
      {
        text: 'I really enjoyed the concert we saw last weekend.',
        isCorrect: false,
        explanation: 'Completely off-topic for a tech support chat.',
      },
    ],
  },
};

function getConversationFallback(
  input: GenerateConversationChallengeInput
): GenerateConversationChallengeOutput {
  return CONVERSATION_FALLBACKS[input.category] ?? CONVERSATION_FALLBACKS.Social;
}

export async function generateConversationChallenge(
  input: GenerateConversationChallengeInput
): Promise<GenerateConversationChallengeOutput> {
  try {
    const res = await generateConversationChallengeFlow(input);
    if (res) return res;
    throw new Error('Empty');
  } catch (err) {
    console.warn('generateConversationChallenge fallback:', err);
    return getConversationFallback(input);
  }
}

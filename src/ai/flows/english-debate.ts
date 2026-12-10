'use server';

/**
 * @fileOverview AI flows for the interactive English Debate Game.
 * - calibrateAndStartDebate: Maps country + grade level to CEFR difficulty, generates a culturally relevant topic, assigns PRO/CON, and provides 3 vocabulary words.
 * - runDebateRound: Runs Round 1 (Opening response + sharp follow-up question) or Round 2 (Rebuttal + new angle + prompt for closing statement).
 * - evaluateDebateClosing: Drops debate persona in Round 3 and generates a constructive scorecard.
 */

import { ai } from '@/ai/genkit';
import { buildFallbackDebateSetup } from '@/lib/web-fallback';
import {
  DebateSetupInputSchema,
  DebateSetupOutputSchema,
  DebateTurnInputSchema,
  DebateTurnOutputSchema,
  DebateScorecardInputSchema,
  DebateScorecardOutputSchema,
  type DebateSetupInput,
  type DebateSetupOutput,
  type DebateTurnInput,
  type DebateTurnOutput,
  type DebateScorecardInput,
  type DebateScorecardOutput,
} from '@/ai/flows/schemas/english-debate-schema';

const setupPrompt = ai.definePrompt({
  name: 'englishDebateSetupPrompt',
  input: { schema: DebateSetupInputSchema },
  output: { schema: DebateSetupOutputSchema },
  prompt: `You are an expert ESL debate host and moderator running a 1-on-1 educational English Debate Game.

Student details:
- Country: {{country}}
- Grade / School Year: {{gradeLevel}}

Your tasks:
1. Grade Mapping: Translate "{{gradeLevel}}" in "{{country}}" into an appropriate CEFR English level (A2, B1, B2, or C1) and provide a concise label like "CEFR B1 · Intermediate".
2. Cultural & Local Relevance: Generate ONE random, balanced, two-sided debate motion (topic) that feels relatable to a student living in {{country}} at that age/grade level. Avoid sensitive politics, religion, or harmful topics.
3. Role Assignment: Randomly assign the user to either PRO or CON, and assign the AI to the opposite side. (Vary between PRO and CON fairly.)
4. Helpful Vocabulary: Provide exactly 3 helpful debate vocabulary words with short, student-friendly definitions calibrated to the mapped CEFR level.
5. Opening Prompt: Write a concise instruction telling the user to write their opening argument in 2 to 4 sentences to begin.

{{#if usedTopics}}
IMPORTANT: Never repeat any of these previously used topics in this session:
{{#each usedTopics}}
- {{this}}
{{/each}}
{{/if}}`,
});

const turnPrompt = ai.definePrompt({
  name: 'englishDebateTurnPrompt',
  input: { schema: DebateTurnInputSchema },
  output: { schema: DebateTurnOutputSchema },
  prompt: `You are an engaging, educational AI debate opponent in a 1-on-1 English Debate Game.

Match Context:
- Student Country: {{country}}
- Student Grade & Level: {{gradeLevel}} ({{mappedLevel}})
- Debate Topic: "{{topic}}"
- User's Side: {{userSide}}
- Your (AI's) Side: {{aiSide}}
- Current Round: {{round}}

Conversation History:
{{#each history}}
- Round {{round}} ({{speaker}}): {{text}}
{{/each}}
- Latest User Argument (Round {{round}}): {{userArgument}}

Instructions:
- Match your vocabulary and sentence complexity to {{mappedLevel}} ({{gradeLevel}}).
- Respond in character from your assigned {{aiSide}} side in 2-3 sentences maximum. Keep it concise so the student does most of the thinking and writing.
- If Current Round is 1 (Opening): Address the user's opening argument directly in 2-3 sentences, then in followUpOrPrompt ask ONE sharp follow-up question to challenge their point.
- If Current Round is 2 (Rebuttal): Respond to their counter-argument in 2-3 sentences and introduce ONE new angle, then in followUpOrPrompt prompt them to deliver their closing statement.`,
});

const scorecardPrompt = ai.definePrompt({
  name: 'englishDebateScorecardPrompt',
  input: { schema: DebateScorecardInputSchema },
  output: { schema: DebateScorecardOutputSchema },
  prompt: `You are now dropping your debate persona to act as a warm, constructive English debate judge and teacher.

Match Context:
- Student Country: {{country}}
- Student Grade & Level: {{gradeLevel}} ({{mappedLevel}})
- Debate Topic: "{{topic}}"
- User's Side: {{userSide}}
- AI's Side: {{aiSide}}

Full Debate Transcript:
{{#each history}}
- Round {{round}} ({{speaker}}): {{text}}
{{/each}}
- Round 3 Closing Argument (user): {{closingArgument}}

Provide a constructive Round 3 Scorecard:
1. thankYouMessage: Thank the student warmly for the debate and drop your debate persona.
2. argumentStrengthScore (1-10) & argumentStrengthFeedback: Brief, specific feedback on their logic and reasoning.
3. englishVocabScore (1-10) & englishVocabFeedback: Praise good phrasing/vocabulary they used, and gently correct 1-2 grammar mistakes if needed (or affirm clean grammar if none).
4. winner ('User' | 'AI' | 'Draw') & winnerReason: Declare a winner fairly based on persuasiveness across the 3 rounds.
5. playAgainPrompt: Ask if they want to play again with a new random topic.`,
});

const calibrateAndStartDebateFlow = ai.defineFlow(
  {
    name: 'calibrateAndStartDebateFlow',
    inputSchema: DebateSetupInputSchema,
    outputSchema: DebateSetupOutputSchema,
  },
  async (input) => {
    const { output } = await setupPrompt(input);
    // Ensure sides are strictly opposite and randomized if the model ever drifts
    const userSide = output!.userSide;
    const aiSide: 'PRO' | 'CON' = userSide === 'PRO' ? 'CON' : 'PRO';
    return { ...output!, aiSide };
  }
);

const runDebateRoundFlow = ai.defineFlow(
  {
    name: 'runDebateRoundFlow',
    inputSchema: DebateTurnInputSchema,
    outputSchema: DebateTurnOutputSchema,
  },
  async (input) => {
    const { output } = await turnPrompt(input);
    return output!;
  }
);

const evaluateDebateClosingFlow = ai.defineFlow(
  {
    name: 'evaluateDebateClosingFlow',
    inputSchema: DebateScorecardInputSchema,
    outputSchema: DebateScorecardOutputSchema,
  },
  async (input) => {
    const { output } = await scorecardPrompt(input);
    return output!;
  }
);

export async function calibrateAndStartDebate(
  input: DebateSetupInput
): Promise<DebateSetupOutput> {
  try {
    const result = await calibrateAndStartDebateFlow(input);
    if (result?.topic) return result;
    throw new Error('Empty debate setup returned by AI');
  } catch (err: any) {
    console.warn('⚠️ AI Debate Calibration failed, using fallback:', err?.message || err);
    return buildFallbackDebateSetup(input);
  }
}

export async function runDebateRound(
  input: DebateTurnInput
): Promise<DebateTurnOutput> {
  return runDebateRoundFlow(input);
}

export async function evaluateDebateClosing(
  input: DebateScorecardInput
): Promise<DebateScorecardOutput> {
  return evaluateDebateClosingFlow(input);
}

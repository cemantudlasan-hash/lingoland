import { z } from 'zod';

export const DebateSetupInputSchema = z.object({
  country: z.string().min(1).describe("The student's country or region."),
  gradeLevel: z.string().min(1).describe("The student's local grade or school year (e.g., Grade 6, Prathom 6, Year 7, Form 2, Senior High, University)."),
  usedTopics: z.array(z.string()).optional().describe("List of debate motions already used in this session so they are never repeated."),
});
export type DebateSetupInput = z.infer<typeof DebateSetupInputSchema>;

export const VocabItemSchema = z.object({
  word: z.string().describe("A useful debate vocabulary word appropriate for the mapped CEFR level."),
  definition: z.string().describe("A short, clear definition of the word."),
});

export const DebateSetupOutputSchema = z.object({
  mappedLevel: z.string().describe("Mapped CEFR & difficulty label, e.g., 'CEFR B1 · Intermediate'."),
  cefrCode: z.enum(['A2', 'B1', 'B2', 'C1']).describe("The calibrated CEFR level code."),
  topic: z.string().describe("One balanced, two-sided, culturally relatable debate motion for the student's country and age group."),
  userSide: z.enum(['PRO', 'CON']).describe("Randomly assigned side for the student/user."),
  aiSide: z.enum(['PRO', 'CON']).describe("Opposite side assigned to the AI."),
  vocabulary: z.array(VocabItemSchema).length(3).describe("Exactly 3 helpful vocabulary words with short definitions."),
  openingPrompt: z.string().describe("A brief encouraging instruction telling the user to write their opening argument in 2 to 4 sentences."),
});
export type DebateSetupOutput = z.infer<typeof DebateSetupOutputSchema>;

export const DebateTurnInputSchema = z.object({
  country: z.string(),
  gradeLevel: z.string(),
  mappedLevel: z.string(),
  topic: z.string(),
  userSide: z.enum(['PRO', 'CON']),
  aiSide: z.enum(['PRO', 'CON']),
  round: z.union([z.literal(1), z.literal(2)]).describe("1 = Opening rebuttal + follow-up question, 2 = Rebuttal + new angle + prompt for closing statement."),
  history: z.array(
    z.object({
      speaker: z.enum(['user', 'ai']),
      round: z.number(),
      text: z.string(),
    })
  ),
  userArgument: z.string().min(1),
});
export type DebateTurnInput = z.infer<typeof DebateTurnInputSchema>;

export const DebateTurnOutputSchema = z.object({
  aiResponse: z.string().describe("The AI's in-character debate response (2-3 sentences max, matching the user's grade level)."),
  followUpOrPrompt: z.string().describe("In Round 1: a sharp follow-up question to challenge the user's point. In Round 2: a prompt asking for the user's closing statement."),
});
export type DebateTurnOutput = z.infer<typeof DebateTurnOutputSchema>;

export const DebateScorecardInputSchema = z.object({
  country: z.string(),
  gradeLevel: z.string(),
  mappedLevel: z.string(),
  topic: z.string(),
  userSide: z.enum(['PRO', 'CON']),
  aiSide: z.enum(['PRO', 'CON']),
  history: z.array(
    z.object({
      speaker: z.enum(['user', 'ai']),
      round: z.number(),
      text: z.string(),
    })
  ),
  closingArgument: z.string().min(1),
});
export type DebateScorecardInput = z.infer<typeof DebateScorecardInputSchema>;

export const DebateScorecardOutputSchema = z.object({
  thankYouMessage: z.string().describe("Warm thank-you message dropping the debate persona."),
  argumentStrengthScore: z.number().min(1).max(10).describe("Score from 1 to 10 for argument logic and persuasiveness."),
  argumentStrengthFeedback: z.string().describe("Brief, constructive feedback on their logic."),
  englishVocabScore: z.number().min(1).max(10).describe("Score from 1 to 10 for English phrasing and vocabulary."),
  englishVocabFeedback: z.string().describe("Praise good phrasing and gently correct 1-2 grammar mistakes if needed."),
  winner: z.enum(['User', 'AI', 'Draw']).describe("Fair winner based on persuasiveness."),
  winnerReason: z.string().describe("Brief explanation of why the winner was chosen."),
  playAgainPrompt: z.string().describe("Friendly prompt asking if they want to play again with a new random topic."),
});
export type DebateScorecardOutput = z.infer<typeof DebateScorecardOutputSchema>;

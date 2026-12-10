"use client";

import * as React from "react";
import { getGameBySlug } from "@/lib/games";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "../ui/card";
import { Button } from "../ui/button";
import {
  generateVocabExercise,
  type GenerateVocabExerciseOutput,
} from "@/ai/flows/generate-vocab-exercise";
import { Loader2, Sparkles, Check, Repeat, Trophy, Maximize, Minimize, HelpCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/lib/types";
import Link from "next/link";

type GameState = "idle" | "loading" | "playing" | "finished" | "selecting_difficulty" | "instructions";
type WordDefinitionPair = GenerateVocabExerciseOutput["pairs"][0];

const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

const FALLBACK_VOCAB: Record<SkillLevel, WordDefinitionPair[]> = {
  beginner: [
    { word: "Ancient", definition: "Belonging to the very distant past; very old." },
    { word: "Brave", definition: "Ready to face danger or pain without fear." },
    { word: "Curious", definition: "Eager to know or learn something new." },
    { word: "Delight", definition: "A feeling of great pleasure or happiness." },
    { word: "Generous", definition: "Willing to give or share things freely." },
    { word: "Gigantic", definition: "Of extraordinary size; huge or immense." },
    { word: "Harmonious", definition: "Forming a pleasing or consistent whole." },
    { word: "Luminous", definition: "Giving off light; bright or glowing." },
    { word: "Ponder", definition: "To think about something carefully and deeply." },
    { word: "Swift", definition: "Happening quickly or moving at high speed." },
    { word: "Vanish", definition: "To disappear suddenly and completely." },
    { word: "Wisdom", definition: "The ability to make good judgments based on knowledge." }
  ],
  intermediate: [
    { word: "Ambiguous", definition: "Open to more than one interpretation; not clear." },
    { word: "Benevolent", definition: "Well-meaning, kind, and helpful towards others." },
    { word: "Candid", definition: "Truthful, direct, and completely honest." },
    { word: "Diligent", definition: "Showing steady and earnest care and effort." },
    { word: "Eloquent", definition: "Fluent and persuasive in speaking or writing." },
    { word: "Empathy", definition: "The ability to understand and share feelings of others." },
    { word: "Meticulous", definition: "Showing great attention to detail; very precise." },
    { word: "Nostalgia", definition: "A sentimental longing for the past or happy memories." },
    { word: "Pragmatic", definition: "Dealing with problems in a sensible and practical way." },
    { word: "Resilient", definition: "Able to recover quickly from difficulties or setbacks." },
    { word: "Serene", definition: "Calm, peaceful, and untroubled by stress." },
    { word: "Versatile", definition: "Able to adapt or be used for many different purposes." }
  ],
  advanced: [
    { word: "Alacrity", definition: "Brisk, eager, and cheerful readiness." },
    { word: "Cacophony", definition: "A harsh, discordant, and unpleasant mixture of sounds." },
    { word: "Ephemeral", definition: "Lasting for a very brief period of time; fleeting." },
    { word: "Equanimity", definition: "Mental calmness and composure, especially in a crisis." },
    { word: "Fastidious", definition: "Very attentive to accuracy, cleanliness, and detail." },
    { word: "Inscrutable", definition: "Impossible to understand, interpret, or unravel." },
    { word: "Magnanimous", definition: "Very generous, noble, or forgiving toward others." },
    { word: "Pernicious", definition: "Having a harmful, gradual effect in a subtle way." },
    { word: "Surreptitious", definition: "Kept secret, covert, or stealthy." },
    { word: "Tenacious", definition: "Holding firmly to a purpose; persistent and stubborn." },
    { word: "Ubiquitous", definition: "Present, appearing, or found everywhere simultaneously." },
    { word: "Voracious", definition: "Having an eager, insatiable appetite for food or learning." }
  ]
};

export function VocabVoyage({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [words, setWords] = React.useState<WordDefinitionPair[]>([]);
  const [definitions, setDefinitions] = React.useState<WordDefinitionPair[]>([]);
  const [selectedWord, setSelectedWord] = React.useState<WordDefinitionPair | null>(null);
  const [selectedDefinition, setSelectedDefinition] = React.useState<WordDefinitionPair | null>(null);
  const [correctMatches, setCorrectMatches] = React.useState<string[]>([]);
  const [incorrectMatches, setIncorrectMatches] = React.useState<string[]>([]);
  const [difficulty, setDifficulty] = React.useState<SkillLevel | null>(null);
  const [usedWords, setUsedWords] = React.useState<string[]>([]);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const { toast } = useToast();
  const game = getGameBySlug(slug);

  React.useEffect(() => {
    const handler = () => {
      const isFs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      setIsFullscreen(isFs);
    };

    document.addEventListener('fullscreenchange', handler);
    document.addEventListener('webkitfullscreenchange', handler);
    document.addEventListener('mozfullscreenchange', handler);
    
    const handleCustomFs = (e: any) => {
      if (typeof e.detail?.isFullscreen === 'boolean') {
        setIsFullscreen(e.detail.isFullscreen);
      }
    };
    window.addEventListener('lingoland_fullscreen_change', handleCustomFs);

    return () => {
      document.removeEventListener('fullscreenchange', handler);
      document.removeEventListener('webkitfullscreenchange', handler);
      document.removeEventListener('mozfullscreenchange', handler);
      window.removeEventListener('lingoland_fullscreen_change', handleCustomFs);
    };
  }, []);

  const handleStartGame = async (level: SkillLevel) => {
    setDifficulty(level);
    setGameState("loading");
    setCorrectMatches([]);
    setIncorrectMatches([]);
    setSelectedWord(null);
    setSelectedDefinition(null);
    try {
      if (!game) return;
      const count = isFullscreen ? 10 : 8;
      let newPairs: WordDefinitionPair[] = [];

      try {
        const newExercise = await generateVocabExercise({
          difficulty: level,
          count: count,
          usedWords: usedWords,
        });
        if (newExercise && Array.isArray(newExercise.pairs) && newExercise.pairs.length > 0) {
          newPairs = newExercise.pairs;
        }
      } catch (genErr) {
        console.warn("AI generation unavailable, applying curated fallback pairs:", genErr);
      }

      if (!newPairs || newPairs.length === 0) {
        const pool = FALLBACK_VOCAB[level] || FALLBACK_VOCAB.beginner;
        const available = pool.filter(p => !usedWords.includes(p.word));
        const chosen = shuffleArray(available.length >= count ? available : pool).slice(0, count);
        newPairs = chosen;
      }

      const newWords = newPairs.map(p => p.word);
      setUsedWords(prev => [...prev, ...newWords]);
      setWords(shuffleArray(newPairs));
      setDefinitions(shuffleArray(newPairs));
      setGameState("playing");

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent('lingoland_game_started_hijack'));
      }
    } catch (error) {
      console.error("Failed to generate exercise:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not start game. Please try again.",
      });
      setGameState("idle");
    }
  };
  
  React.useEffect(() => {
    if (selectedWord && selectedDefinition) {
      if (selectedWord.word === selectedDefinition.word) {
        setCorrectMatches((prev) => [...prev, selectedWord.word]);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent('lingoland_game_answered_hijack'));
        }
      } else {
        setIncorrectMatches((prev) => [...prev, selectedWord.word, selectedDefinition.word]);
        setTimeout(() => {
            setIncorrectMatches((prev) => prev.filter(w => w !== selectedWord.word && w !== selectedDefinition.word));
        }, 500);
      }
      setSelectedWord(null);
      setSelectedDefinition(null);
    }
  }, [selectedWord, selectedDefinition]);

  React.useEffect(() => {
    if (words.length > 0 && correctMatches.length === words.length) {
      setGameState("finished");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent('lingoland_game_completed_hijack'));
      }
    }
  }, [correctMatches, words]);

  const getButtonState = (item: WordDefinitionPair, type: 'word' | 'definition') => {
    if (correctMatches.includes(item.word)) return "correct";
    if (incorrectMatches.includes(item.word)) return "incorrect";
    if (type === 'word' && selectedWord?.word === item.word) return "selected";
    if (type === 'definition' && selectedDefinition?.word === item.word) return "selected";
    return "default";
  };

  if (!game) return null;
  const Icon = game.icon;

  const handlePlayAgain = () => {
    if (difficulty) {
        handleStartGame(difficulty);
    } else {
        setGameState("selecting_difficulty");
    }
  };

  return (
    <Card className={cn(
        "w-full flex-1 max-w-full flex flex-col justify-between overflow-hidden rounded-2xl md:rounded-3xl border border-border/20 shadow-2xl bg-gradient-to-br from-card/90 via-card/80 to-indigo-950/20 backdrop-blur-xl transition-all duration-300",
        isFullscreen 
          ? "fixed inset-0 z-50 h-[100dvh] max-h-[100dvh] min-h-0 rounded-none border-none max-w-none bg-background" 
          : "h-full min-h-[calc(100dvh-4.5rem)]"
      )}>
      <CardHeader className={cn(
        "text-center relative shrink-0 transition-all duration-200 border-b border-border/15 px-4 sm:px-8 lg:px-12",
        gameState === "playing" ? "pt-11 sm:pt-4 pb-2.5" : "pt-12 sm:pt-6 pb-4"
      )}>
        <div className="absolute top-2.5 right-3 sm:top-4 sm:right-6 flex items-center gap-1 sm:gap-2 z-[100]">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 sm:h-9 px-2 gap-1 text-muted-foreground hover:text-foreground text-xs"
            onClick={() => setGameState(gameState === 'instructions' ? 'idle' : 'instructions')}
          >
            <HelpCircle className="h-4 w-4" />
            <span className="hidden sm:inline">How to Play</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 sm:h-9 p-1.5 sm:p-2 gap-1 text-muted-foreground hover:text-foreground"
            onClick={onToggleFullscreen}
          >
            {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            <span className="text-[10px] font-bold uppercase hidden sm:inline">{isFullscreen ? 'Exit' : 'Full'}</span>
          </Button>
        </div>

        {gameState !== "playing" && !isFullscreen && (
          <div className="flex justify-center mb-2 sm:mb-3">
            <Icon className="w-10 h-10 sm:w-14 sm:h-14 text-primary" />
          </div>
        )}

        <div className="flex items-center justify-center gap-2 flex-wrap">
          {gameState === "playing" && <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-primary shrink-0" />}
          <CardTitle className={cn(
            "font-black tracking-tight uppercase",
            gameState === "playing" ? "text-lg sm:text-2xl md:text-3xl" : "text-xl sm:text-3xl md:text-4xl"
          )}>
            {game.title}
          </CardTitle>
          {gameState === "playing" && (
            <Badge variant="outline" className="text-[10px] sm:text-xs px-2.5 py-0.5 uppercase">
              {difficulty || game.level}
            </Badge>
          )}
        </div>

        {gameState !== "playing" && (
          <>
            <CardDescription className="text-xs sm:text-sm md:text-base max-w-2xl mx-auto mt-1">
              {game.description}
            </CardDescription>
            <div className="flex justify-center pt-2">
              <Badge variant="outline" className="text-xs sm:text-sm px-3 py-0.5">
                {difficulty || game.level.toUpperCase()}
              </Badge>
            </div>
          </>
        )}
      </CardHeader>

      <CardContent 
        className={cn(
          "flex-1 min-h-0 w-full flex flex-col overflow-y-auto overflow-x-hidden px-4 sm:px-8 lg:px-12 py-4 sm:py-6 overscroll-contain touch-pan-y",
          gameState === "playing" ? "justify-start items-stretch" : "items-center justify-center"
        )}
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {gameState === "idle" && (
          <div className="w-full flex flex-col items-center justify-center gap-6 text-center my-auto p-6 sm:p-10 lg:p-14 rounded-3xl bg-gradient-to-br from-purple-500/10 via-card/60 to-indigo-500/10 border border-primary/20 shadow-xl backdrop-blur-md">
            <p className={cn("text-muted-foreground font-medium", isFullscreen ? "text-xl sm:text-3xl" : "text-base sm:text-xl lg:text-2xl")}>Match the words to their definitions!</p>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Button onClick={() => setGameState("instructions")} size="lg" className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:opacity-90 transition-all duration-300 font-black h-12 sm:h-14 px-8 text-base sm:text-lg rounded-2xl shadow-xl">
                <Sparkles className="mr-2 h-5 w-5" />
                How to Play &amp; Start
              </Button>
              <Button onClick={() => setGameState('selecting_difficulty')} variant="outline" size="lg" className="h-12 sm:h-14 px-8 text-base sm:text-lg rounded-2xl font-bold">
                Direct Select
              </Button>
            </div>
          </div>
        )}

        {gameState === "instructions" && (
          <div className="flex flex-col items-center justify-center gap-6 text-center bg-muted/30 backdrop-blur-md rounded-3xl border border-primary/20 shadow-xl p-6 sm:p-10 w-full my-auto">
            <h3 className={cn("font-black uppercase tracking-wider text-center text-primary", isFullscreen ? "text-2xl sm:text-4xl" : "text-lg sm:text-2xl")}>Voyage Directives / How to Play</h3>
            <div className={cn("grid grid-cols-1 md:grid-cols-3 gap-4 w-full text-left text-foreground font-medium", isFullscreen ? "text-lg sm:text-xl" : "text-xs sm:text-base")}>
              <div className="p-4 sm:p-5 rounded-2xl bg-card/60 border border-border/30">1. Select a vocabulary word from the left column.</div>
              <div className="p-4 sm:p-5 rounded-2xl bg-card/60 border border-border/30">2. Match it with its correct semantic definition on the right.</div>
              <div className="p-4 sm:p-5 rounded-2xl bg-card/60 border border-border/30">3. Clear all pairs to successfully navigate and complete the voyage!</div>
            </div>
            <Button onClick={() => setGameState('selecting_difficulty')} size="lg" className="mt-2 w-full sm:w-auto px-10 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black h-12 sm:h-14 text-base sm:text-lg rounded-2xl shadow-lg">
              Launch Voyage
            </Button>
          </div>
        )}

        {gameState === "selecting_difficulty" && (
          <div className="flex flex-col items-center gap-6 my-auto text-center w-full">
            <p className={cn("text-muted-foreground font-black uppercase tracking-widest", isFullscreen ? "text-xl sm:text-2xl" : "text-xs sm:text-sm")}>Choose Mission Level</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5 w-full">
              {["beginner", "intermediate", "advanced"].map((level) => (
                <Button key={level} onClick={() => handleStartGame(level as SkillLevel)} variant="outline" className={cn("font-black uppercase rounded-2xl border-2 bg-card/60 backdrop-blur-md hover:border-primary shadow-md transition-all hover:scale-[1.02]", isFullscreen ? "h-20 sm:h-28 text-xl sm:text-2xl" : "h-16 sm:h-24 text-base sm:text-xl")}>
                  {level}
                </Button>
              ))}
            </div>
          </div>
        )}

        {gameState === "loading" && (
          <div className="flex flex-col items-center justify-center gap-4 my-auto">
            <Loader2 className="animate-spin text-primary h-12 w-12 sm:h-16 sm:w-16" />
            <p className="text-muted-foreground font-medium animate-pulse text-sm sm:text-lg">Synchronizing vocabulary data...</p>
          </div>
        )}

        {gameState === "playing" && (
          <div className="w-full flex-1 flex flex-col gap-3 sm:gap-5 pt-1 pb-2">
            {/* Telemetry / Mission banner */}
            <div className="bg-gradient-to-r from-primary/10 via-muted/40 to-indigo-500/10 backdrop-blur-md border border-primary/25 rounded-2xl px-4 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm shrink-0 shadow-sm">
              <div className="flex items-center gap-2 font-medium text-muted-foreground min-w-0">
                <span className="font-black text-foreground uppercase tracking-wider shrink-0">Mission:</span>
                <span className="truncate">
                  {selectedWord && !selectedDefinition
                    ? `Tap the definition for "${selectedWord.word}"`
                    : !selectedWord && selectedDefinition
                    ? `Tap the word matching the selected definition`
                    : "Tap a Word, then tap its Matching Definition"}
                </span>
              </div>
              <Badge variant="secondary" className={cn("font-black text-primary shrink-0", isFullscreen ? "text-sm sm:text-base px-3 py-1" : "text-xs sm:text-sm px-2.5 py-0.5")}>
                {correctMatches.length} / {words.length} Solved
              </Badge>
            </div>

            {/* Side-by-side 2-column layout for both mobile and desktop */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:gap-8 items-start w-full flex-1">
              {/* Words Column */}
              <div className="space-y-2 sm:space-y-3 min-w-0">
                <div className="flex items-center justify-between pb-1.5 border-b border-border/40">
                  <h3 className={cn("font-black uppercase tracking-wider text-primary", isFullscreen ? "text-sm sm:text-lg" : "text-xs sm:text-base")}>
                    Words
                  </h3>
                  <span className="text-[10px] sm:text-xs text-muted-foreground font-semibold">
                    {words.length - correctMatches.length} left
                  </span>
                </div>
                <div className="space-y-2 sm:space-y-2.5">
                  {words.map((pair) => (
                    <Button
                      key={pair.word}
                      variant={
                        getButtonState(pair, 'word') === 'correct' ? "secondary" : 
                        getButtonState(pair, 'word') === 'incorrect' ? "destructive" :
                        getButtonState(pair, 'word') === 'selected' ? "default" : "outline"
                      }
                      className={cn(
                        "w-full min-w-0 justify-start text-left h-auto whitespace-normal transition-all duration-200 shadow-sm rounded-xl font-bold border-2 break-words",
                        isFullscreen ? "py-3 sm:py-4 px-3 sm:px-5 text-sm sm:text-lg" : "py-2.5 px-2.5 sm:py-3.5 sm:px-4 text-xs sm:text-sm md:text-base",
                        {"opacity-35 cursor-not-allowed scale-95": correctMatches.includes(pair.word)},
                        {"bg-green-500 hover:bg-green-600 text-white border-green-600 shadow-green-500/20": getButtonState(pair, 'word') === 'correct'},
                        {"animate-shake ring-2 ring-red-500 border-red-500": getButtonState(pair, 'word') === 'incorrect'},
                        {"ring-2 ring-primary border-primary bg-primary text-primary-foreground scale-[1.01] shadow-md": getButtonState(pair, 'word') === 'selected'}
                      )}
                      onClick={() => !correctMatches.includes(pair.word) && setSelectedWord(pair)}
                      disabled={correctMatches.includes(pair.word)}
                    >
                      {correctMatches.includes(pair.word) && <Check className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-white" />}
                      <span className="break-words min-w-0">{pair.word}</span>
                    </Button>
                  ))}
                </div>
              </div>

              {/* Definitions Column */}
              <div className="space-y-2 sm:space-y-3 min-w-0">
                <div className="flex items-center justify-between pb-1.5 border-b border-border/40">
                  <h3 className={cn("font-black uppercase tracking-wider text-primary", isFullscreen ? "text-sm sm:text-lg" : "text-xs sm:text-base")}>
                    Definitions
                  </h3>
                  <span className="text-[10px] sm:text-xs text-muted-foreground font-semibold">
                    {definitions.length - correctMatches.length} left
                  </span>
                </div>
                <div className="space-y-2 sm:space-y-2.5">
                  {definitions.map((pair) => (
                    <Button
                      key={pair.word}
                      variant={
                        getButtonState(pair, 'definition') === 'correct' ? "secondary" : 
                        getButtonState(pair, 'definition') === 'incorrect' ? "destructive" :
                        getButtonState(pair, 'definition') === 'selected' ? "default" : "outline"
                      }
                      className={cn(
                        "w-full min-w-0 justify-start text-left h-auto whitespace-normal transition-all duration-200 shadow-sm rounded-xl font-medium leading-snug border-2 break-words",
                        isFullscreen ? "py-3 sm:py-4 px-3 sm:px-5 text-xs sm:text-base" : "py-2 px-2.5 sm:py-3 sm:px-4 text-[11px] sm:text-xs md:text-sm",
                        {"opacity-35 cursor-not-allowed scale-95": correctMatches.includes(pair.word)},
                        {"bg-green-500 hover:bg-green-600 text-white border-green-600 shadow-green-500/20": getButtonState(pair, 'definition') === 'correct'},
                        {"animate-shake ring-2 ring-red-500 border-red-500": getButtonState(pair, 'definition') === 'incorrect'},
                        {"ring-2 ring-primary border-primary bg-primary text-primary-foreground scale-[1.01] shadow-md": getButtonState(pair, 'definition') === 'selected'}
                      )}
                      onClick={() => !correctMatches.includes(pair.word) && setSelectedDefinition(pair)}
                      disabled={correctMatches.includes(pair.word)}
                    >
                      {correctMatches.includes(pair.word) && <Check className="mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-white" />}
                      <span className="break-words min-w-0">{pair.definition}</span>
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {gameState === "finished" && (
          <div className="w-full flex flex-col items-center gap-6 animate-in zoom-in duration-300 my-auto text-center p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-emerald-500/10 via-card/70 to-indigo-500/10 border border-primary/25 shadow-xl backdrop-blur-md">
            <Trophy className="text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.5)] h-20 w-20 sm:h-28 sm:w-28"/>
            <div className="space-y-1.5">
              <p className="font-black uppercase tracking-tight text-green-500 text-2xl sm:text-4xl lg:text-5xl">VOYAGE COMPLETE!</p>
              <p className="text-muted-foreground text-sm sm:text-lg">You have successfully matched every signal.</p>
            </div>
            <Button onClick={handlePlayAgain} size="lg" className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black h-12 sm:h-14 px-8 sm:px-10 text-base sm:text-lg rounded-2xl shadow-xl">
              <Repeat className="mr-2 h-4 w-4" />
              Launch New Mission
            </Button>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-3 sm:py-5 border-t border-border/15 w-full shrink-0 bg-card/40 backdrop-blur-md">
        <Button variant="outline" asChild size="sm" className="h-9 sm:h-11 px-4 sm:px-6 rounded-xl font-bold text-xs sm:text-sm">
          <Link href="/games">Abort Voyage</Link>
        </Button>
        {gameState === "playing" && (
          <div className="flex items-center gap-2">
            <span className="font-bold text-muted-foreground text-xs sm:text-sm">Progress:</span>
            <Badge variant="secondary" className="font-black text-primary text-xs sm:text-sm px-2.5 py-0.5">
              {correctMatches.length} / {words.length}
            </Badge>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}

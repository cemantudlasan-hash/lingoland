
"use client";

import { shuffleArray } from "@/lib/shuffle";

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
import { generateRiddle } from "@/ai/flows/generate-riddle";
import type { GenerateRiddleOutput } from "@/ai/flows/schemas/riddle-schema";
import { Loader2, Sparkles, Check, X, Repeat, Maximize, Minimize, Ghost, Moon, Wand2, Trophy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import Link from "next/link";
import { useAuth } from "@/context/auth-context";
import { useFirestore } from "@/firebase";
import { logAnalyticsEvent } from "@/lib/analytics";
import { RIDDLE_DATA } from "@/lib/game-data";

type GameState = "idle" | "loading" | "playing" | "answered" | "instructions" | "selecting_difficulty" | "selecting_rounds" | "finished";

export function RiddleRealm({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [challenge, setChallenge] = React.useState<GenerateRiddleOutput | null>(null);
  const [selectedOption, setSelectedOption] = React.useState<string | null>(null);
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [usedAnswers, setUsedAnswers] = React.useState<string[]>([]);
  const [difficulty, setDifficulty] = React.useState<SkillLevel>("intermediate");
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [roundsChoice, setRoundsChoice] = React.useState<number>(10);
  const [currentRound, setCurrentRound] = React.useState<number>(0);
  const [score, setScore] = React.useState<number>(0);
  
  const { user } = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  const game = getGameBySlug(slug);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  if (!game) return <div>Game not found</div>;

  const handleStartGame = (level: SkillLevel) => {
    setDifficulty(level);
    setGameState("selecting_rounds");
  };

  const handleSelectRounds = (rounds: number) => {
    setRoundsChoice(rounds);
    setCurrentRound(0);
    setScore(0);
    const emptyAnswers: string[] = [];
    setUsedAnswers(emptyAnswers);
    handleLoadNextQuestion(difficulty, rounds, 0, emptyAnswers);
  };

  const handleLoadNextQuestion = async (level: SkillLevel, rounds: number, roundNum: number, currentUsedAnswers: string[]) => {
    setGameState("loading");
    setChallenge(null);
    setSelectedOption(null);
    setIsCorrect(null);
    try {
      const questions = RIDDLE_DATA[level] || [];
      const available = questions.filter(q => !currentUsedAnswers.includes(q.answer));

      if (available.length > 0) {
        const randomIndex = Math.floor(Math.random() * available.length);
        const selectedQuestion = available[randomIndex];

        setChallenge({
          riddle: selectedQuestion.riddle,
          answer: selectedQuestion.answer,
          options: shuffleArray([...selectedQuestion.options]),
          explanation: selectedQuestion.explanation
        });
        setUsedAnswers(prev => [...prev, selectedQuestion.answer]);
        setGameState("playing");
      } else {
        const result = await generateRiddle({
          difficulty: level,
          usedAnswers: currentUsedAnswers,
        });
        setChallenge({
          ...result,
          options: shuffleArray([...result.options])
        });
        setUsedAnswers(prev => [...prev, result.answer]);
        setGameState("playing");
      }
    } catch (error) {
      console.error("Failed to load question:", error);
      toast({
        variant: "destructive",
        title: "The Oracle is silent...",
        description: "Could not load the next riddle. Please try again.",
      });
      setGameState("selecting_difficulty");
    }
  };

  const handleCheckAnswer = () => {
    if (!challenge || !selectedOption) return;
    const correct = selectedOption === challenge.answer;
    setIsCorrect(correct);
    if (correct) {
      setScore(prev => prev + 1);
    }
    setGameState("answered");

    if (firestore && game) {
        logAnalyticsEvent(firestore, user?.uid || 'guest', {
            type: 'game_played',
            details: { slug: game.slug, title: game.title, correct }
        });
    }
  };

  const handleNextStep = () => {
    const nextRound = currentRound + 1;
    if (nextRound >= roundsChoice) {
      setGameState("finished");
    } else {
      setCurrentRound(nextRound);
      handleLoadNextQuestion(difficulty, roundsChoice, nextRound, usedAnswers);
    }
  };

  const getButtonVariant = (option: string) => {
    if (gameState !== "answered") {
      return selectedOption === option ? "default" : "outline";
    }
    if (option === challenge?.answer) {
      return "secondary";
    }
    if (option === selectedOption) {
      return "destructive";
    }
    return "outline";
  };
  
  const Icon = game.icon;

  const renderContent = () => {
      switch(gameState) {
          case 'idle':
              return (
                <div className="w-full flex-1 flex flex-col justify-center gap-6 sm:gap-8 py-4">
                    <div className={cn(
                        "w-full rounded-3xl bg-gradient-to-br from-purple-950/35 via-card/70 to-amber-950/30 backdrop-blur-md border border-amber-500/30 shadow-2xl p-6 sm:p-10 lg:p-14 text-center flex flex-col items-center gap-5 sm:gap-7",
                        isFullscreen && "p-10 sm:p-16 gap-8"
                    )}>
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs sm:text-sm font-black uppercase tracking-widest">
                            <Sparkles className="h-4 w-4" /> Mystical Wordcraft
                        </div>
                        <div className="space-y-3 max-w-3xl">
                            <h2 className={cn("font-black tracking-tight text-2xl sm:text-4xl lg:text-5xl text-foreground", isFullscreen && "text-4xl sm:text-5xl lg:text-6xl")}>
                                Unravel the Oracle&apos;s Enigmas
                            </h2>
                            <p className={cn("text-muted-foreground text-sm sm:text-lg lg:text-xl leading-relaxed", isFullscreen && "text-xl sm:text-2xl")}>
                                Consult the AI Oracle to solve mystical linguistic puzzles, decode metaphors, and sharpen your vocabulary.
                            </p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 w-full sm:w-auto justify-center pt-2">
                          <Button onClick={() => setGameState('selecting_difficulty')} size="lg" className={cn("bg-gradient-to-r from-amber-500 to-purple-600 hover:opacity-95 text-white font-black h-12 sm:h-14 px-8 text-sm sm:text-base rounded-2xl shadow-lg transition-transform hover:scale-[1.02]", isFullscreen && "h-16 px-12 text-xl")}>
                            <Sparkles className="mr-2 h-5 w-5" />
                            Summon Oracle
                          </Button>
                          <Button variant="outline" onClick={() => setGameState('instructions')} size="lg" className={cn("h-12 sm:h-14 px-8 text-sm sm:text-base rounded-2xl font-bold border-2 border-amber-500/30 hover:bg-amber-500/10", isFullscreen && "h-16 px-12 text-xl")}>
                            Oracle&apos;s Protocol
                          </Button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-amber-500/20 flex flex-col gap-1.5">
                            <span className="text-xs font-black uppercase tracking-wider text-amber-400">01 · Metaphors</span>
                            <p className="text-sm text-muted-foreground">Decode poetic clues and layered imagery crafted for your skill tier.</p>
                        </div>
                        <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-purple-500/20 flex flex-col gap-1.5">
                            <span className="text-xs font-black uppercase tracking-wider text-purple-400">02 · Deduction</span>
                            <p className="text-sm text-muted-foreground">Weigh four candidate vessels and select the one true hidden word.</p>
                        </div>
                        <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-amber-500/20 flex flex-col gap-1.5">
                            <span className="text-xs font-black uppercase tracking-wider text-amber-400">03 · Mastery</span>
                            <p className="text-sm text-muted-foreground">Track your accuracy across 10, 20, or 30 riddles to claim Archmage rank.</p>
                        </div>
                    </div>
                </div>
              );
          case 'instructions':
              return (
                <div className={cn(
                    "w-full flex-1 flex flex-col justify-center gap-6 sm:gap-8 bg-gradient-to-br from-purple-950/35 via-card/70 to-amber-950/20 backdrop-blur-md rounded-3xl border border-amber-500/30 shadow-2xl p-6 sm:p-10 lg:p-12 animate-in zoom-in-95 duration-300",
                    isFullscreen && "p-10 sm:p-14"
                )}>
                    <div className="text-center space-y-2">
                        <h3 className={cn("font-black uppercase tracking-wider text-amber-400", isFullscreen ? "text-3xl sm:text-4xl" : "text-xl sm:text-3xl")}>Oracle&apos;s Protocol</h3>
                        <p className={cn("text-muted-foreground text-sm sm:text-base", isFullscreen && "text-lg sm:text-xl")}>Follow these three sacred steps to commune with the realm.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 w-full">
                        <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-amber-500/25 flex flex-col gap-3">
                            <div className="h-9 w-9 rounded-xl bg-amber-500/20 text-amber-400 font-black flex items-center justify-center">1</div>
                            <h4 className="font-black uppercase tracking-wide text-sm sm:text-base text-foreground">Listen to the Metaphor</h4>
                            <p className={cn("text-muted-foreground leading-relaxed", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                                The Oracle will speak in metaphors and riddles tailored to your chosen tier.
                            </p>
                        </div>
                        <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-purple-500/25 flex flex-col gap-3">
                            <div className="h-9 w-9 rounded-xl bg-purple-500/20 text-purple-400 font-black flex items-center justify-center">2</div>
                            <h4 className="font-black uppercase tracking-wide text-sm sm:text-base text-foreground">Analyze Descriptors</h4>
                            <p className={cn("text-muted-foreground leading-relaxed", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                                Examine every clue and sensory detail to unveil the secret word.
                            </p>
                        </div>
                        <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-amber-500/25 flex flex-col gap-3">
                            <div className="h-9 w-9 rounded-xl bg-amber-500/20 text-amber-400 font-black flex items-center justify-center">3</div>
                            <h4 className="font-black uppercase tracking-wide text-sm sm:text-base text-foreground">Choose the Vessel</h4>
                            <p className={cn("text-muted-foreground leading-relaxed", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                                Select the correct option and unveil the Oracle&apos;s explanation.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 w-full sm:justify-center pt-2">
                      <Button onClick={() => setGameState('selecting_difficulty')} size="lg" className="sm:min-w-[220px] bg-gradient-to-r from-amber-500 to-purple-600 text-white font-black h-12 sm:h-14 rounded-2xl shadow-lg">Step Forward</Button>
                      <Button variant="outline" onClick={() => setGameState('idle')} size="lg" className="sm:min-w-[140px] h-12 sm:h-14 rounded-2xl border-2">Back</Button>
                    </div>
                </div>
              );
          case 'selecting_difficulty':
              return (
                <div className="w-full flex-1 flex flex-col justify-center gap-6 sm:gap-8 py-4">
                    <div className="text-center space-y-2">
                        <p className={cn("text-amber-400 font-black uppercase tracking-widest text-xs sm:text-sm", isFullscreen && "text-base")}>Step 1 of 2</p>
                        <h3 className={cn("font-black uppercase tracking-tight text-2xl sm:text-3xl", isFullscreen && "text-3xl sm:text-4xl")}>Choose Your Path</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 w-full">
                        {[
                            { level: "beginner", desc: "Clear imagery & foundational vocabulary" },
                            { level: "intermediate", desc: "Layered metaphors & nuanced wordplay" },
                            { level: "advanced", desc: "Cryptic poetry & mastery-level lexicon" },
                        ].map((item) => (
                            <Button
                                key={item.level}
                                onClick={() => handleStartGame(item.level as SkillLevel)}
                                size="lg"
                                variant="outline"
                                className={cn(
                                    "h-auto min-h-[120px] sm:min-h-[160px] flex flex-col items-center justify-center gap-2 p-6 text-center border-2 border-amber-500/25 bg-card/60 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-amber-500/10 hover:border-amber-500/60 rounded-3xl shadow-lg whitespace-normal",
                                    isFullscreen && "min-h-[200px] p-8"
                                )}
                            >
                                <span className={cn("text-xl sm:text-2xl font-black uppercase tracking-wider text-foreground", isFullscreen && "text-3xl")}>{item.level}</span>
                                <span className="text-xs sm:text-sm text-muted-foreground font-medium">{item.desc}</span>
                            </Button>
                        ))}
                    </div>
                </div>
              );
          case 'selecting_rounds':
              return (
                <div className="w-full flex-1 flex flex-col justify-center gap-6 sm:gap-8 animate-in zoom-in-95 duration-300 py-4">
                    <div className="text-center space-y-2">
                        <p className={cn("text-amber-400 font-black uppercase tracking-widest text-xs sm:text-sm", isFullscreen && "text-base")}>Step 2 of 2</p>
                        <h3 className={cn("font-black uppercase tracking-tight text-2xl sm:text-3xl", isFullscreen && "text-3xl sm:text-4xl")}>Select Game Duration</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 w-full">
                        {[
                            { rounds: 10, label: "Quick Vision" },
                            { rounds: 20, label: "Standard Trial" },
                            { rounds: 30, label: "Grand Odyssey" },
                        ].map((item) => (
                            <Button
                                key={item.rounds}
                                onClick={() => handleSelectRounds(item.rounds)}
                                size="lg"
                                variant="outline"
                                className={cn(
                                    "h-auto min-h-[120px] sm:min-h-[160px] flex flex-col items-center justify-center gap-2 p-6 border-2 border-amber-500/25 bg-card/60 backdrop-blur-sm transition-all hover:scale-[1.02] hover:bg-amber-500/10 hover:border-amber-500/60 rounded-3xl shadow-lg",
                                    isFullscreen && "min-h-[200px] p-8"
                                )}
                            >
                                <span className={cn("text-2xl sm:text-3xl font-black uppercase text-amber-400", isFullscreen && "text-4xl")}>{item.rounds} Riddles</span>
                                <span className="text-xs sm:text-sm text-muted-foreground font-bold uppercase tracking-wider">{item.label}</span>
                            </Button>
                        ))}
                    </div>
                </div>
              );
          case 'loading':
              return (
                <div className="flex flex-col items-center justify-center gap-4 sm:gap-6 py-16 flex-1">
                    <Loader2 className={cn("animate-spin text-amber-500", isFullscreen ? "h-16 w-16" : "h-12 w-12 sm:h-14 sm:w-14")} />
                    <p className={cn("text-muted-foreground animate-pulse font-black uppercase tracking-wider text-sm sm:text-lg", isFullscreen && "text-2xl")}>Whispering to the winds...</p>
                </div>
              );
          case 'playing':
          case 'answered':
              if (!challenge) return null;
              return (
                <div className="flex-1 flex flex-col justify-between gap-4 sm:gap-6 w-full animate-in fade-in duration-500">
                    {/* Telemetry Strip */}
                    <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full">
                        <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-amber-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Riddle</span>
                            <span className={cn("font-mono font-black text-sm sm:text-lg text-foreground", isFullscreen && "sm:text-xl")}>{currentRound + 1} / {roundsChoice}</span>
                        </div>
                        <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-amber-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Score</span>
                            <span className={cn("font-mono font-black text-sm sm:text-lg text-amber-400", isFullscreen && "sm:text-xl")}>{score}</span>
                        </div>
                        <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-purple-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                            <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Tier</span>
                            <span className={cn("font-black uppercase text-xs sm:text-base text-purple-400 truncate", isFullscreen && "sm:text-lg")}>{difficulty}</span>
                        </div>
                    </div>

                    {/* Riddle Display */}
                    <div className={cn(
                        "flex-1 flex flex-col justify-center p-6 sm:p-10 lg:p-14 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-purple-900/25 via-card/60 to-amber-900/20 backdrop-blur-md border-2 border-amber-500/30 text-center shadow-xl",
                        isFullscreen && "p-10 sm:p-14 lg:p-16"
                    )}>
                        <p className="font-black uppercase tracking-widest text-amber-400 mb-3 sm:mb-5 text-xs sm:text-sm">THE RIDDLE</p>
                        <p className={cn("font-bold italic text-foreground leading-snug text-lg sm:text-2xl md:text-3xl lg:text-4xl", isFullscreen && "text-3xl sm:text-4xl lg:text-5xl")}>&ldquo;{challenge.riddle}&rdquo;</p>
                    </div>

                    {/* Answer Options */}
                    <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 w-full", isFullscreen && "gap-5")}>
                    {challenge.options.map((option, index) => (
                        <Button
                        key={index}
                        variant={getButtonVariant(option)}
                        className={cn(
                            "h-auto min-h-[56px] sm:min-h-[72px] whitespace-normal justify-start text-left transition-all duration-300 shadow-sm border-2 py-3.5 px-5 sm:px-6 rounded-2xl text-sm sm:text-base md:text-lg font-bold",
                            isFullscreen && "min-h-[84px] text-lg sm:text-xl px-7",
                            { "bg-green-600 hover:bg-green-700 text-white border-green-400 scale-[1.01] shadow-green-500/20": gameState === 'answered' && option === challenge.answer }
                        )}
                        onClick={() => gameState === 'playing' && setSelectedOption(option)}
                        disabled={gameState === 'answered'}
                        >
                        {gameState === 'answered' && option === challenge.answer && <Wand2 className="mr-2 sm:mr-3 h-5 w-5 shrink-0" />}
                        {gameState === 'answered' && option !== challenge.answer && selectedOption === option && <Ghost className="mr-2 sm:mr-3 h-5 w-5 shrink-0" />}
                        <span>{option}</span>
                        </Button>
                    ))}
                    </div>

                    {gameState === 'answered' && (
                        <Alert variant={isCorrect ? "default" : "destructive"} className="border-2 rounded-2xl shadow-lg text-left p-4 sm:p-6 bg-card/80 backdrop-blur-md">
                            <Moon className="text-amber-400 h-5 w-5" />
                            <AlertTitle className="font-black tracking-tight uppercase text-sm sm:text-lg mb-1">
                                {isCorrect ? "TRUE VISION!" : "CLOUDED MIND!"}
                            </AlertTitle>
                            <AlertDescription className={cn("text-xs sm:text-base leading-relaxed", isFullscreen && "text-lg")}>
                            {challenge.explanation}
                            </AlertDescription>
                        </Alert>
                    )}
                </div>
              );
          case 'finished':
              const accuracy = Math.round((score / roundsChoice) * 100);
              let title = "REALM OF THE FORGOTTEN";
              let evaluation = "The Oracle has cast you out. Meditate on the riddles and return.";
              if (accuracy === 100) {
                title = "LEGENDARY MYSTIC";
                evaluation = "Flawless riddle solving! You have achieved absolute enlightenment.";
              } else if (accuracy >= 80) {
                title = "HIGH ARCHMAGE";
                evaluation = "Superb intellect! The mysteries of the realm are clear to you.";
              } else if (accuracy >= 50) {
                title = "APPRENTICE SCRIBE";
                evaluation = "A reasonable attempt, but some secrets remain hidden from you.";
              }

              return (
                <div className="w-full flex-1 flex flex-col justify-center animate-in zoom-in-95 duration-500 py-4">
                    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center rounded-3xl bg-gradient-to-br from-purple-950/35 via-card/75 to-amber-950/25 backdrop-blur-md border border-amber-500/30 p-6 sm:p-10 lg:p-12 shadow-2xl">
                        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left gap-4">
                            <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-full bg-amber-500/15 border-2 border-amber-500/40 flex items-center justify-center text-amber-400 shadow-inner">
                                <Trophy className="h-10 w-10 sm:h-12 sm:w-12" />
                            </div>
                            <div className="space-y-2">
                                <h3 className={cn("font-black tracking-wider text-amber-400 uppercase text-2xl sm:text-3xl lg:text-4xl", isFullscreen && "text-4xl lg:text-5xl")}>{title}</h3>
                                <p className={cn("text-muted-foreground text-sm sm:text-base font-medium max-w-xl", isFullscreen && "text-lg")}>{evaluation}</p>
                            </div>
                        </div>

                        <div className="lg:col-span-6 w-full flex flex-col gap-5">
                            <div className="w-full bg-purple-950/25 rounded-2xl p-5 sm:p-8 border border-amber-500/25 shadow-inner text-center space-y-4">
                                <div>
                                    <p className="text-muted-foreground text-xs font-black uppercase tracking-wider">Accuracy</p>
                                    <p className="font-black text-amber-400 text-4xl sm:text-5xl">{accuracy}%</p>
                                </div>
                                <div className="w-full bg-zinc-800 h-3 rounded-full overflow-hidden">
                                    <div className="bg-gradient-to-r from-amber-500 to-purple-500 h-full rounded-full transition-all duration-1000" style={{ width: `${accuracy}%` }} />
                                </div>
                                <div className="flex justify-between text-xs sm:text-sm font-bold text-muted-foreground uppercase pt-1">
                                    <span>Riddles: {roundsChoice}</span>
                                    <span>Correct: {score}</span>
                                </div>
                            </div>

                            <Button 
                                onClick={() => setGameState('selecting_difficulty')} 
                                size="lg" 
                                className="w-full bg-gradient-to-r from-amber-500 to-purple-600 text-white font-black shadow-lg h-12 sm:h-14 rounded-2xl text-sm sm:text-base"
                            >
                                Restart Oracle Protocol
                            </Button>
                        </div>
                    </div>
                </div>
              );
          default:
              return null;
      }
  }

  return (
    <Card className={cn(
        "w-full flex-1 min-h-[calc(100dvh-4.5rem)] max-w-full flex flex-col justify-between overflow-y-auto overflow-x-hidden rounded-2xl md:rounded-3xl border border-amber-500/25 shadow-2xl bg-card/85 backdrop-blur-md transition-all duration-300",
        isFullscreen && "fixed inset-0 z-50 min-h-screen rounded-none border-none max-w-none p-2 sm:p-6 bg-background"
      )}>
      <CardHeader className="text-center relative shrink-0 px-4 sm:px-8 lg:px-12 pt-5 pb-3 border-b border-amber-500/10 bg-gradient-to-b from-amber-500/5 to-transparent">
        <Button
          variant="ghost"
          size="sm"
          className="absolute top-3 right-3 sm:top-4 sm:right-6 h-auto p-2 gap-1 text-muted-foreground hover:text-amber-500 z-[100]"
          onClick={onToggleFullscreen}
        >
          {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          <span className="text-[10px] font-bold uppercase">{isFullscreen ? 'Exit' : 'Full'}</span>
        </Button>
        {!isFullscreen && (
            <div className="flex justify-center mb-2">
                <Icon className="w-10 h-10 sm:w-12 sm:h-12 text-amber-500 drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]" />
            </div>
        )}
        <CardTitle className={cn("font-black tracking-tight uppercase italic text-xl sm:text-3xl md:text-4xl px-12", isFullscreen && "text-3xl sm:text-5xl")}>{game.title}</CardTitle>
        <CardDescription className={cn("text-xs sm:text-sm md:text-base max-w-2xl mx-auto text-amber-500/80 font-bold", isFullscreen && "text-base sm:text-xl mt-1")}>{game.description}</CardDescription>
        <div className="flex justify-center pt-2">
            <Badge variant="outline" className={cn("text-xs sm:text-sm px-3 py-0.5 border-amber-500 text-amber-500", isFullscreen && "text-base px-4 py-1")}>{(difficulty || game.level).toUpperCase()}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col items-stretch justify-center px-4 sm:px-8 lg:px-12 py-5 sm:py-8 w-full overflow-y-auto overflow-x-hidden relative">
        {renderContent()}
      </CardContent>
      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 w-full shrink-0">
        <Button variant="ghost" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold text-amber-500/70 hover:text-amber-500">
          <Link href="/games">Leave Realm</Link>
        </Button>
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-4 w-full sm:w-auto">
            {gameState === 'playing' && <Button onClick={handleCheckAnswer} disabled={!selectedOption} className="w-full sm:w-auto bg-amber-500 hover:bg-amber-600 text-black font-black shadow-md h-11 sm:h-12 px-8 rounded-xl">Unveil Answer</Button>}
            {gameState === 'answered' && (
              <Button 
                onClick={handleNextStep} 
                className="w-full sm:w-auto bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-md h-11 sm:h-12 px-8 rounded-xl"
              >
                {currentRound + 1 >= roundsChoice ? "Leave Oracle" : "Next Vision"}
              </Button>
            )}
            {gameState !== 'idle' && gameState !== 'instructions' && gameState !== 'selecting_difficulty' && gameState !== 'selecting_rounds' && (
                <Button variant="ghost" onClick={() => setGameState('selecting_difficulty')} className="w-full sm:w-auto text-purple-400 hover:text-purple-300 h-11 sm:h-12 px-6 rounded-xl font-bold">Change Tier</Button>
            )}
        </div>
      </CardFooter>
    </Card>
  );
}

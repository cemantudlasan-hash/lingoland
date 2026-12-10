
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
import { generateTimeChallenge } from "@/ai/flows/generate-time-challenge";
import type { GenerateTimeChallengeOutput } from "@/ai/flows/schemas/time-traveler-schema";
import { Loader2, Sparkles, Check, X, Repeat, Maximize, Minimize, Clock, History, Trophy, HelpCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import Link from "next/link";
import { useAuth } from "@/context/auth-context";
import { useFirestore } from "@/firebase";
import { logAnalyticsEvent } from "@/lib/analytics";
import { TIME_DATA } from "@/lib/game-data";

type GameState = "idle" | "loading" | "playing" | "answered" | "instructions" | "selecting_difficulty" | "selecting_rounds" | "finished";

export function TimeTraveler({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [challenge, setChallenge] = React.useState<GenerateTimeChallengeOutput | null>(null);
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
      const questions = TIME_DATA[level] || [];
      const available = questions.filter(q => !currentUsedAnswers.includes(q.answer));

      if (available.length > 0) {
        const randomIndex = Math.floor(Math.random() * available.length);
        const selectedQuestion = available[randomIndex];

        setChallenge({
          scenario: selectedQuestion.scenario,
          answer: selectedQuestion.answer,
          options: shuffleArray([...selectedQuestion.options]),
          explanation: selectedQuestion.explanation
        });
        setUsedAnswers(prev => [...prev, selectedQuestion.answer]);
        setGameState("playing");
      } else {
        const result = await generateTimeChallenge({
          difficulty: level,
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
        title: "Error",
        description: "Could not load the next time vortex segment. Please try again.",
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
                <div className="w-full flex-1 flex flex-col items-center justify-center">
                    <div className="w-full flex flex-col items-center justify-center gap-6 text-center p-6 sm:p-10 lg:p-14 rounded-3xl bg-gradient-to-br from-purple-500/10 via-card/60 to-indigo-500/10 border border-primary/20 shadow-xl backdrop-blur-md">
                        <p className={cn("text-muted-foreground font-medium max-w-2xl", isFullscreen ? "text-2xl sm:text-3xl lg:text-4xl" : "text-base sm:text-xl lg:text-2xl")}>
                            Solve temporal word problems to navigate the timeline.
                        </p>
                        <Button onClick={() => setGameState('instructions')} size={isFullscreen ? "lg" : "default"} className={cn("bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white font-black shadow-xl rounded-2xl transition-all hover:scale-[1.02]", isFullscreen ? "h-16 sm:h-20 px-10 sm:px-16 text-xl sm:text-3xl rounded-3xl" : "h-12 sm:h-14 px-8 sm:px-12 text-base sm:text-lg")}>
                            <Sparkles className={cn("mr-3", isFullscreen ? "h-8 w-8 sm:h-10 sm:w-10" : "h-5 w-5")} />
                            Enter Time Vortex
                        </Button>
                    </div>
                </div>
              );
          case 'instructions':
              return (
                <div className={cn(
                    "w-full flex flex-col items-center justify-center gap-6 text-center bg-muted/30 backdrop-blur-md rounded-3xl border border-primary/20 shadow-xl",
                    isFullscreen ? "p-8 sm:p-12 lg:p-16" : "p-6 sm:p-10"
                )}>
                    <h3 className={cn("font-black uppercase tracking-widest text-center text-primary", isFullscreen ? "text-3xl sm:text-4xl lg:text-5xl" : "text-xl sm:text-2xl lg:text-3xl")}>Vortex Protocol</h3>
                    <div className={cn("grid grid-cols-1 md:grid-cols-3 gap-4 w-full text-left font-semibold text-foreground", isFullscreen ? "text-xl sm:text-2xl" : "text-sm sm:text-base lg:text-lg")}>
                        <div className="p-4 sm:p-6 rounded-2xl bg-card/60 border border-border/30 shadow-sm">
                            <span className="text-xs font-black uppercase tracking-widest text-primary block mb-1">Step 01</span>
                            Analyze the temporal scenario provided (travel, events, schedules).
                        </div>
                        <div className="p-4 sm:p-6 rounded-2xl bg-card/60 border border-border/30 shadow-sm">
                            <span className="text-xs font-black uppercase tracking-widest text-primary block mb-1">Step 02</span>
                            Calculate the missing time value (Start, End, or Duration).
                        </div>
                        <div className="p-4 sm:p-6 rounded-2xl bg-card/60 border border-border/30 shadow-sm">
                            <span className="text-xs font-black uppercase tracking-widest text-primary block mb-1">Step 03</span>
                            Submit the correct timestamp to stabilize the timeline.
                        </div>
                    </div>
                    <Button onClick={() => setGameState('selecting_difficulty')} size="lg" className={cn("mt-2 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white font-black rounded-2xl shadow-xl transition-all hover:scale-[1.02]", isFullscreen ? "h-16 sm:h-20 px-12 sm:px-16 text-xl sm:text-3xl rounded-3xl" : "h-12 sm:h-14 px-10 text-base sm:text-lg")}>Choose Timeline</Button>
                </div>
              );
          case 'selecting_difficulty':
              return (
                <div className="flex flex-col items-center justify-center gap-6 sm:gap-8 w-full flex-1">
                    <p className={cn("text-muted-foreground font-black uppercase tracking-widest", isFullscreen ? "text-2xl sm:text-3xl" : "text-sm sm:text-base")}>Select Chrono-Tier</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full">
                        {["beginner", "intermediate", "advanced"].map((level) => (
                            <Button key={level} onClick={() => handleStartGame(level as SkillLevel)} size={isFullscreen ? "lg" : "default"} variant="outline" className={cn("h-20 sm:h-28 text-xl sm:text-2xl lg:text-3xl font-black uppercase tracking-widest border-2 rounded-2xl bg-card/60 backdrop-blur-md hover:border-primary/60 hover:bg-primary/10 transition-all hover:scale-[1.02] shadow-lg", isFullscreen && "h-28 sm:h-36 rounded-3xl text-2xl sm:text-4xl")}>
                                {level}
                            </Button>
                        ))}
                    </div>
                </div>
              );
          case 'selecting_rounds':
              return (
                <div className="flex flex-col items-center justify-center gap-6 sm:gap-8 w-full flex-1">
                    <p className={cn("text-muted-foreground font-black uppercase tracking-widest", isFullscreen ? "text-2xl sm:text-3xl" : "text-sm sm:text-base")}>Select Chrono Duration</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full">
                        {[10, 20, 30].map((rounds) => (
                            <Button key={rounds} onClick={() => handleSelectRounds(rounds)} size={isFullscreen ? "lg" : "default"} variant="outline" className={cn("h-20 sm:h-28 text-xl sm:text-2xl lg:text-3xl font-black uppercase tracking-widest border-2 rounded-2xl bg-card/60 backdrop-blur-md hover:border-primary/60 hover:bg-primary/10 transition-all hover:scale-[1.02] shadow-lg", isFullscreen && "h-28 sm:h-36 rounded-3xl text-2xl sm:text-4xl")}>
                                {rounds} Epochs
                            </Button>
                        ))}
                    </div>
                </div>
              );
          case 'loading':
              return (
                <div className="flex flex-col items-center justify-center gap-6 flex-1">
                    <Loader2 className={cn("animate-spin text-primary", isFullscreen ? "h-20 w-20 sm:h-24 sm:w-24" : "h-12 w-12 sm:h-16 sm:w-16")} />
                    <p className={cn("text-muted-foreground animate-pulse font-medium", isFullscreen ? "text-2xl sm:text-3xl" : "text-base sm:text-xl")}>Syncing clocks across centuries...</p>
                </div>
              );
          case 'playing':
          case 'answered':
              if (!challenge) return null;
              return (
                <div className="flex flex-col justify-between gap-5 sm:gap-6 w-full flex-1 animate-in fade-in duration-500">
                    {/* Telemetry Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-3 w-full px-4 sm:px-6 py-3 rounded-2xl bg-muted/40 backdrop-blur-md border border-border/30 shadow-sm">
                        <div className="flex items-center gap-3">
                            <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-primary shrink-0" />
                            <span className={cn("font-black uppercase tracking-wider text-foreground", isFullscreen ? "text-base sm:text-xl" : "text-xs sm:text-sm")}>
                                Epoch {currentRound + 1} / {roundsChoice}
                            </span>
                        </div>
                        <div className="flex-1 min-w-[120px] max-w-md hidden sm:block">
                            <div className="w-full bg-muted h-2 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 transition-all duration-300 rounded-full"
                                    style={{ width: `${((currentRound + 1) / roundsChoice) * 100}%` }}
                                />
                            </div>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3">
                            <Badge variant="outline" className="uppercase font-bold text-xs">{difficulty}</Badge>
                            <Badge variant="secondary" className={cn("font-black", isFullscreen ? "text-base px-3 py-1" : "text-xs sm:text-sm px-2.5 py-0.5")}>
                                Score: {score}
                            </Badge>
                        </div>
                    </div>

                    {/* Temporal Challenge Card */}
                    <div className={cn(
                        "w-full flex-1 flex flex-col justify-center rounded-3xl bg-gradient-to-br from-indigo-500/10 via-card/70 to-purple-500/10 backdrop-blur-md border-2 border-primary/25 text-center shadow-xl",
                        isFullscreen ? "p-8 sm:p-12 lg:p-16 min-h-[240px]" : "p-6 sm:p-10"
                    )}>
                        <p className={cn("font-black uppercase tracking-[0.25em] text-primary mb-3 sm:mb-4", isFullscreen ? "text-lg sm:text-2xl" : "text-xs sm:text-sm")}>TEMPORAL CHALLENGE:</p>
                        <p className={cn("font-bold italic text-foreground leading-relaxed break-words", isFullscreen ? "text-2xl sm:text-4xl lg:text-5xl" : "text-lg sm:text-2xl lg:text-3xl")}>&quot;{challenge.scenario}&quot;</p>
                    </div>

                    <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 w-full", isFullscreen && "gap-5 sm:gap-6")}>
                    {challenge.options.map((option, index) => (
                        <Button
                        key={index}
                        variant={getButtonVariant(option)}
                        className={cn(
                            "h-auto min-h-[60px] whitespace-normal justify-start text-left transition-all duration-300 shadow-md rounded-2xl break-words",
                            isFullscreen ? "py-6 sm:py-8 px-6 sm:px-10 text-xl sm:text-3xl font-bold border-2" : "py-4 sm:py-5 px-5 sm:px-6 text-sm sm:text-lg font-bold border-2",
                            { "bg-green-500 hover:bg-green-600 text-white border-green-400": gameState === 'answered' && option === challenge.answer }
                        )}
                        onClick={() => gameState === 'playing' && setSelectedOption(option)}
                        disabled={gameState === 'answered'}
                        >
                        {gameState === 'answered' && option === challenge.answer && <Check className={cn("mr-3 shrink-0", isFullscreen ? "h-8 w-8 sm:h-10 sm:w-10" : "h-5 w-5 sm:h-6 sm:w-6")} />}
                        {gameState === 'answered' && option !== challenge.answer && selectedOption === option && <X className={cn("mr-3 shrink-0", isFullscreen ? "h-8 w-8 sm:h-10 sm:w-10" : "h-5 w-5 sm:h-6 sm:w-6")} />}
                        <span>{option}</span>
                        </Button>
                    ))}
                    </div>

                    {gameState === 'answered' && (
                        <Alert variant={isCorrect ? "default" : "destructive"} className={cn(
                            "border-2 rounded-2xl shadow-xl text-left backdrop-blur-md",
                            isFullscreen ? "p-6 sm:p-10" : "p-4 sm:p-6",
                            isCorrect ? "bg-green-500/15 border-green-500/50 text-foreground" : "bg-red-500/15 border-red-500/50 text-foreground"
                        )}>
                            <History className={cn("text-primary", isFullscreen ? "h-8 w-8 sm:h-10 sm:w-10" : "h-5 w-5 sm:h-6 sm:w-6")} />
                            <AlertTitle className={cn("font-black tracking-tight uppercase", isFullscreen ? "text-2xl sm:text-3xl mb-2" : "text-lg sm:text-xl mb-1")}>
                                {isCorrect ? "TIMELINE STABILIZED!" : "CHRONO-DISRUPTION!"}
                            </AlertTitle>
                            <AlertDescription className={cn(isFullscreen ? "text-lg sm:text-2xl leading-relaxed" : "text-sm sm:text-base")}>
                            {challenge.explanation}
                            </AlertDescription>
                        </Alert>
                    )}
                </div>
              );
          case 'finished':
              const accuracy = Math.round((score / roundsChoice) * 100);
              let title = "TEMPORAL DISINTEGRATION";
              let evaluation = "Timeline lost in the void. Review temporal formulas and try again.";
              if (accuracy === 100) {
                title = "MASTER CHRONOMANCER";
                evaluation = "Flawless temporal calculations! The space-time continuum is completely secure.";
              } else if (accuracy >= 80) {
                title = "TIME LORD";
                evaluation = "Excellent navigation skills! You bypassed major chronal disruptions easily.";
              } else if (accuracy >= 50) {
                title = "TIME AGENT";
                evaluation = "Decent stability achieved, but watch out for time dilation effects.";
              }

              return (
                <div className="flex flex-col items-center justify-center gap-6 w-full flex-1 animate-in zoom-in-95 duration-500">
                    <div className="w-full p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-indigo-500/10 via-card/70 to-purple-500/10 border border-primary/25 shadow-xl backdrop-blur-md flex flex-col items-center gap-6 text-center">
                        <div className={cn("rounded-full bg-indigo-500/15 border-2 border-indigo-500/40 flex items-center justify-center text-indigo-400 shadow-inner", isFullscreen ? "h-28 w-28" : "h-20 w-20 sm:h-24 sm:w-24")}>
                            <Trophy className={cn(isFullscreen ? "h-14 w-14" : "h-10 w-10 sm:h-12 sm:w-12")} />
                        </div>
                        <div className="space-y-2 max-w-2xl">
                            <h3 className={cn("font-black tracking-widest text-primary uppercase", isFullscreen ? "text-3xl sm:text-5xl" : "text-2xl sm:text-3xl")}>{title}</h3>
                            <p className={cn("text-muted-foreground font-medium", isFullscreen ? "text-xl sm:text-2xl" : "text-sm sm:text-lg")}>{evaluation}</p>
                        </div>

                        <div className="w-full bg-muted/40 rounded-2xl p-5 sm:p-8 border border-border/20 shadow-inner text-center space-y-4">
                            <div>
                                <p className="text-muted-foreground text-xs font-black uppercase tracking-widest">Accuracy</p>
                                <p className={cn("font-black text-foreground", isFullscreen ? "text-5xl sm:text-6xl" : "text-4xl sm:text-5xl")}>{accuracy}%</p>
                            </div>
                            <div className="w-full bg-zinc-800 h-3 rounded-full overflow-hidden">
                                <div className="bg-gradient-to-r from-purple-500 to-indigo-500 h-full rounded-full transition-all duration-1000" style={{ width: `${accuracy}%` }} />
                            </div>
                            <div className="grid grid-cols-2 gap-4 pt-2 text-xs sm:text-sm font-bold text-muted-foreground uppercase">
                                <div className="p-3 rounded-xl bg-card/50 border border-border/20">Epochs: {roundsChoice}</div>
                                <div className="p-3 rounded-xl bg-card/50 border border-border/20">Correct: {score}</div>
                            </div>
                        </div>

                        <Button 
                            onClick={() => setGameState('selecting_difficulty')} 
                            size={isFullscreen ? "lg" : "default"} 
                            className={cn("w-full sm:w-auto bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white font-black shadow-xl rounded-2xl px-10", isFullscreen ? "h-16 sm:h-20 text-xl sm:text-2xl" : "h-12 sm:h-14 text-base sm:text-lg")}
                        >
                            Re-initialize Vortex
                        </Button>
                    </div>
                </div>
              );
          default:
              return null;
      }
  }

  return (
    <Card className={cn(
        "w-full flex-1 min-h-[calc(100dvh-4.5rem)] max-w-full flex flex-col justify-between overflow-y-auto overflow-x-hidden rounded-2xl md:rounded-3xl border border-border/20 shadow-2xl bg-gradient-to-br from-card/90 via-card/80 to-indigo-950/20 backdrop-blur-xl transition-all duration-300",
        isFullscreen && "fixed inset-0 z-50 h-[100dvh] min-h-screen rounded-none border-none max-w-none bg-background"
      )}>
      <CardHeader className="text-center relative px-4 sm:px-8 lg:px-12 pt-12 sm:pt-6 pb-3 border-b border-border/15 shrink-0">
        <div className="absolute top-3 right-3 sm:top-4 sm:right-6 flex items-center gap-1 sm:gap-2 z-[100]">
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
        {!isFullscreen && (
            <div className="flex justify-center mb-2 sm:mb-3">
                <Icon className="w-10 h-10 sm:w-14 sm:h-14 text-primary" />
            </div>
        )}
        <CardTitle className="font-black tracking-tight uppercase text-xl sm:text-3xl md:text-4xl">{game.title}</CardTitle>
        <CardDescription className="text-xs sm:text-sm md:text-base max-w-2xl mx-auto">{game.description}</CardDescription>
        <div className="flex justify-center pt-2">
            <Badge variant="outline" className="text-xs sm:text-sm px-3 py-0.5">{(difficulty || game.level).toUpperCase()}</Badge>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 lg:px-12 py-4 sm:py-6 w-full overflow-y-auto overflow-x-hidden">
        {renderContent()}
      </CardContent>

      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 w-full shrink-0 bg-card/40 backdrop-blur-md">
        <Button variant="outline" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
          <Link href="/games">Back to Library</Link>
        </Button>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto justify-end">
            {gameState === 'playing' && (
              <Button onClick={handleCheckAnswer} disabled={!selectedOption} className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-xl h-11 sm:h-12 px-6 rounded-xl flex-1 sm:flex-initial">
                Verify Timestamp
              </Button>
            )}
            {gameState === 'answered' && (
              <Button 
                onClick={handleNextStep} 
                className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-xl h-11 sm:h-12 px-6 rounded-xl flex-1 sm:flex-initial"
              >
                {currentRound + 1 >= roundsChoice ? "Finish Mission" : "Next Epoch"}
              </Button>
            )}
            {gameState !== 'idle' && gameState !== 'instructions' && gameState !== 'selecting_difficulty' && gameState !== 'selecting_rounds' && (
                <Button variant="secondary" onClick={() => setGameState('selecting_difficulty')} className="h-11 sm:h-12 px-6 rounded-xl font-bold flex-1 sm:flex-initial">
                  Shift Timelines
                </Button>
            )}
        </div>
      </CardFooter>
    </Card>
  );
}

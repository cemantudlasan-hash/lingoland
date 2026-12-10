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
import {
  generateReadingComprehension,
  type GenerateReadingComprehensionOutput,
} from "@/ai/flows/generate-reading-comprehension";
import { Loader2, Sparkles,
  ArrowLeft,
  XOctagon, Check, X, ThumbsUp, Repeat, Maximize, Minimize, BookOpen, Trophy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { ScrollArea } from "../ui/scroll-area";
import Link from "next/link";

type GameState = "idle" | "loading" | "playing" | "answered" | "instructions";

export function ReadingComprehension({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [exercise, setExercise] = React.useState<GenerateReadingComprehensionOutput | null>(null);
  const [selectedOption, setSelectedOption] = React.useState<string | null>(null);
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [difficulty, setDifficulty] = React.useState<SkillLevel | null>(null);
  const [usedTopics, setUsedTopics] = React.useState<string[]>([]);
  const [score, setScore] = React.useState(0);
  const [passagesRead, setPassagesRead] = React.useState(0);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const { toast } = useToast();
  const game = getGameBySlug(slug);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  if (!game) return <div>Game not found</div>;

  const handleStartGame = async (level: SkillLevel) => {
    setDifficulty(level);
    setGameState("loading");
    setExercise(null);
    setSelectedOption(null);
    setIsCorrect(null);
    try {
      const newExercise = await generateReadingComprehension({ difficulty: level, usedTopics });
      setExercise({
        ...newExercise,
        options: shuffleArray([...newExercise.options])
      });
      setUsedTopics(prev => [...prev, newExercise.topic]);
      setGameState("playing");
    } catch (error) {
      console.error("Failed to generate exercise:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not start a new game. Please try again.",
      });
      setGameState("idle");
    }
  };

  const handleCheckAnswer = () => {
    if (!exercise || !selectedOption) return;
    const correct = selectedOption === exercise.correctAnswer;
    setIsCorrect(correct);
    setPassagesRead((prev) => prev + 1);
    if (correct) {
      setScore((prev) => prev + 1);
    }
    setGameState("answered");
  };

  const handleNextQuestion = () => {
    if (difficulty) {
        handleStartGame(difficulty);
    }
  };

  const getButtonVariant = (option: string) => {
    if (gameState !== "answered") {
      return selectedOption === option ? "default" : "outline";
    }
    if (option === exercise?.correctAnswer) {
      return "secondary"; // Correct answer
    }
    if (option === selectedOption) {
      return "destructive"; // Incorrect selected answer
    }
    return "outline";
  };
  
  const Icon = game.icon;

  const isActivePlay = gameState === "playing" || gameState === "answered";

  return (
    <Card className={cn(
        "w-full grow shrink-0 max-w-full flex flex-col justify-between rounded-2xl md:rounded-3xl border border-border/20 shadow-xl bg-card/80 backdrop-blur-sm transition-all duration-300",
        isFullscreen && "fixed inset-0 z-50 min-h-screen h-[100dvh] overflow-y-auto overflow-x-hidden rounded-none border-none max-w-none p-2 sm:p-6 bg-background"
      )}>
      <CardHeader className={cn(
        "text-center relative shrink-0",
        isActivePlay ? "p-3 sm:p-5 pb-2 sm:pb-3" : "p-4 sm:p-6"
      )}>
        <Button
          variant="ghost"
          size="sm"
          className="absolute top-3 right-3 sm:top-4 sm:right-4 h-auto p-2 gap-1 text-muted-foreground hover:text-foreground z-[100]"
          onClick={onToggleFullscreen}
        >
          {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          <span className="text-[10px] font-bold uppercase">{isFullscreen ? 'Exit' : 'Full'}</span>
        </Button>
        {!isFullscreen && (
            <div className={cn("flex justify-center", isActivePlay ? "mb-1 sm:mb-2" : "mb-2 sm:mb-4")}>
                <Icon className={cn("text-primary", isActivePlay ? "w-7 h-7 sm:w-10 sm:h-10" : "w-10 h-10 sm:w-14 sm:h-14")} />
            </div>
        )}
        <CardTitle className={cn(
          "font-black tracking-tight uppercase",
          isActivePlay ? "text-lg sm:text-2xl md:text-3xl" : "text-xl sm:text-3xl md:text-4xl",
          isFullscreen && "text-2xl sm:text-4xl"
        )}>{game.title}</CardTitle>
        <CardDescription className={cn(
          "text-xs sm:text-sm max-w-xl mx-auto",
          isActivePlay && "hidden sm:block",
          isFullscreen && "text-sm sm:text-lg mt-1"
        )}>{game.description}</CardDescription>
        <div className="flex justify-center pt-1.5 sm:pt-2">
            <Badge variant="outline" className={cn("text-xs sm:text-sm px-3 py-0.5", isFullscreen && "text-sm sm:text-base px-4 py-1")}>{difficulty || game.level.toUpperCase()}</Badge>
        </div>
      </CardHeader>
      <CardContent className={cn(
        "grow shrink-0 flex flex-col items-stretch px-4 sm:px-8 lg:px-12 py-3 sm:py-6 w-full",
        isActivePlay ? "justify-center" : "justify-center"
      )}>
        {gameState === "idle" && (
          <div className="my-auto flex flex-col items-center gap-6 w-full text-center py-6">
            <div className="w-full rounded-2xl border border-border/20 bg-muted/20 p-6 sm:p-10 flex flex-col items-center gap-5">
              <p className={cn("text-muted-foreground max-w-2xl", isFullscreen ? "text-xl sm:text-2xl" : "text-sm sm:text-lg")}>
                Ready to sharpen your comprehension? Read engaging passages, analyze key details, and test your understanding across multiple difficulty tiers.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto justify-center">
                <Button onClick={() => setGameState('instructions')} size={isFullscreen ? "lg" : "default"} className={cn("bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black h-12 sm:h-14 px-8 text-sm sm:text-base rounded-2xl shadow-lg", isFullscreen && "h-16 px-12 text-xl")}>
                  <Sparkles className="mr-2 h-5 w-5" />
                  Start Reading
                </Button>
              </div>
            </div>
          </div>
        )}
        {gameState === "instructions" && (
             <div className={cn(
                 "my-auto flex flex-col items-stretch justify-center gap-5 text-center bg-muted/40 rounded-2xl border border-border/20 shadow-inner w-full p-5 sm:p-8",
                 isFullscreen && "p-8 sm:p-10"
             )}>
                <h3 className={cn("font-black uppercase tracking-tight text-center", isFullscreen ? "text-2xl sm:text-3xl" : "text-lg sm:text-2xl")}>How to Play</h3>
                <div className={cn("grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-5 text-left text-muted-foreground", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                    <div className="bg-background/60 p-4 sm:p-5 rounded-xl border border-border/20 space-y-1.5">
                      <span className="text-[11px] font-mono uppercase tracking-widest text-purple-400 font-bold">Step 01</span>
                      <p className="font-semibold text-foreground">Carefully read the text passage provided in the reading panel.</p>
                    </div>
                    <div className="bg-background/60 p-4 sm:p-5 rounded-xl border border-border/20 space-y-1.5">
                      <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 font-bold">Step 02</span>
                      <p className="font-semibold text-foreground">Analyze the context to answer the comprehension question.</p>
                    </div>
                    <div className="bg-background/60 p-4 sm:p-5 rounded-xl border border-border/20 space-y-1.5">
                      <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-400 font-bold">Step 03</span>
                      <p className="font-semibold text-foreground">Confirm your understanding to advance through the levels.</p>
                    </div>
                </div>
                <div className="self-center mt-2 w-full">
                    <p className="text-muted-foreground font-black uppercase tracking-wider text-center mb-3 text-xs sm:text-sm">Choose Mission Level</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 w-full">
                        {["beginner", "intermediate", "advanced"].map(level => (
                            <Button key={level} onClick={() => handleStartGame(level as SkillLevel)} size="lg" variant="outline" className="font-black uppercase h-12 sm:h-14 rounded-xl border-2 hover:bg-primary/10 text-xs sm:text-base">{level}</Button>
                        ))}
                    </div>
                </div>
                <Button variant="ghost" onClick={() => setGameState('idle')} className="mt-1 text-xs self-center">Back</Button>
            </div>
        )}
        {gameState === "loading" && (
          <div className="my-auto flex flex-col items-center justify-center gap-4 sm:gap-6 py-12">
            <Loader2 className={cn("animate-spin text-primary", isFullscreen ? "h-16 w-16" : "h-10 w-10 sm:h-12 sm:w-12")} />
            <p className={cn("text-muted-foreground animate-pulse text-sm sm:text-base", isFullscreen && "text-xl")}>Analyzing textual database...</p>
          </div>
        )}
        {(gameState === "playing" || gameState === "answered") && exercise && (
          <div className="flex-1 flex flex-col justify-center gap-4 sm:gap-6 w-full">
            {/* Telemetry Strip */}
            <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full shrink-0">
              <div className="rounded-xl bg-muted/25 border border-border/20 px-3 py-2 sm:px-5 sm:py-2.5 flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Topic</span>
                <span className="text-xs sm:text-sm font-black text-foreground truncate ml-2">{exercise.topic}</span>
              </div>
              <div className="rounded-xl bg-muted/25 border border-border/20 px-3 py-2 sm:px-5 sm:py-2.5 flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Passages</span>
                <span className="text-xs sm:text-base font-black text-foreground">{passagesRead + (gameState === "playing" ? 1 : 0)}</span>
              </div>
              <div className="rounded-xl bg-muted/25 border border-emerald-500/20 px-3 py-2 sm:px-5 sm:py-2.5 flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                  <Trophy className="h-3.5 w-3.5" /> Score
                </span>
                <span className="text-xs sm:text-base font-black text-emerald-300">{score}</span>
              </div>
            </div>

            {/* Full-Width 2-Column Split Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 flex-1 items-stretch">
              {/* Left Column: Reading Passage */}
              <div className={cn(
                  "lg:col-span-6 w-full rounded-2xl border-2 p-5 sm:p-7 bg-muted/20 backdrop-blur-sm shadow-inner flex flex-col justify-center",
                  isFullscreen && "p-6 sm:p-9"
              )}>
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-purple-400 font-bold mb-3">
                    <BookOpen className="h-4 w-4" /> Reading Passage
                  </div>
                  <p className={cn(
                      "whitespace-pre-line break-words leading-relaxed text-foreground font-medium",
                      isFullscreen ? "text-lg sm:text-2xl lg:text-[1.65rem]" : "text-sm sm:text-lg lg:text-xl"
                  )}>{exercise.passage}</p>
              </div>

              {/* Right Column: Question, Options & Feedback */}
              <div className="lg:col-span-6 flex flex-col justify-center gap-4 text-left">
                <p className={cn("font-black text-primary uppercase tracking-wider break-words text-base sm:text-xl lg:text-2xl", isFullscreen && "text-xl sm:text-2xl lg:text-3xl")}>
                    {exercise.question}
                </p>

                <div className="grid grid-cols-1 gap-2.5 sm:gap-3">
                  {exercise.options.map((option) => (
                    <Button
                      key={option}
                      variant={getButtonVariant(option)}
                      className={cn(
                        "w-full h-auto min-h-[3.25rem] whitespace-normal break-words justify-start text-left py-3.5 px-4 sm:py-4 sm:px-6 border-2 transition-all duration-300 shadow-sm rounded-xl leading-snug",
                        isFullscreen ? "text-base sm:text-lg" : "text-sm sm:text-base",
                        {
                        "bg-green-500 hover:bg-green-600 text-white border-green-400 font-bold": gameState === 'answered' && option === exercise.correctAnswer,
                        "ring-2 ring-primary": gameState === 'playing' && selectedOption === option
                      })}
                      onClick={() => gameState === 'playing' && setSelectedOption(option)}
                      disabled={gameState === 'answered'}
                    >
                      {gameState === 'answered' && option === exercise.correctAnswer && <Check className="mr-2 sm:mr-3 h-5 w-5 shrink-0" />}
                      {gameState === 'answered' && option !== exercise.correctAnswer && selectedOption === option && <X className="mr-2 sm:mr-3 h-5 w-5 shrink-0" />}
                      <span className="flex-1 break-words">{option}</span>
                    </Button>
                  ))}
                </div>

                {gameState === 'answered' && (
                    <Alert variant={isCorrect ? "default" : "destructive"} className="border-2 rounded-2xl shadow-lg p-4 sm:p-6">
                        <ThumbsUp className="text-primary h-5 w-5" />
                        <AlertTitle className="font-black tracking-tight uppercase text-sm sm:text-base mb-1">
                            {isCorrect ? "INSIGHTFUL!" : "RE-READ REQUIRED!"}
                        </AlertTitle>
                        <AlertDescription className="text-xs sm:text-sm leading-relaxed break-words">
                           {isCorrect ? "You've correctly interpreted the passage." : `The correct answer was: ${exercise.correctAnswer}`}
                        </AlertDescription>
                    </Alert>
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
      <CardFooter className="relative z-20 flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-3 sm:py-5 border-t border-border/10 w-full shrink-0 pointer-events-auto">
        <Button variant="outline" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold cursor-pointer">
          <Link href="/games">Exit Game</Link>
        </Button>
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-4 w-full sm:w-auto">
            {gameState === 'playing' && 
                <div className="flex gap-2 w-full sm:w-auto">
                    <Button type="button" onClick={handleNextQuestion} variant="secondary" className="flex-1 sm:flex-initial h-11 sm:h-12 px-6 rounded-xl font-bold cursor-pointer"><Repeat className="mr-2 h-4 w-4"/>Skip</Button>
                    <Button type="button" onClick={handleCheckAnswer} disabled={!selectedOption} className="flex-1 sm:flex-initial bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-md h-11 sm:h-12 px-8 rounded-xl cursor-pointer">Verify Intel</Button>
                </div>
            }
            {gameState === 'answered' && <Button type="button" onClick={handleNextQuestion} className="w-full sm:w-auto bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-md h-11 sm:h-12 px-8 rounded-xl cursor-pointer"><Repeat className="mr-2 h-4 w-4"/>Next Passage</Button>}
        </div>
      </CardFooter>
    </Card>
  );
}

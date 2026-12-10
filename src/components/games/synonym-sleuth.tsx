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
  generateSynonymExercise,
  type GenerateSynonymExerciseOutput,
} from "@/ai/flows/generate-synonym-exercise";
import { Loader2, Sparkles,
  ArrowLeft,
  XOctagon, Check, X, Repeat, Maximize, Minimize } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import Link from "next/link";

type GameState = "idle" | "loading" | "playing" | "answered" | "instructions" | "selecting_difficulty";

export function SynonymSleuth({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [exercise, setExercise] = React.useState<GenerateSynonymExerciseOutput | null>(null);
  const [selectedOption, setSelectedOption] = React.useState<string | null>(null);
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [difficulty, setDifficulty] = React.useState<SkillLevel | null>(null);
  const [usedWords, setUsedWords] = React.useState<string[]>([]);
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
      const newExercise = await generateSynonymExercise({ difficulty: level, usedWords });
      setExercise({
        ...newExercise,
        options: shuffleArray([...newExercise.options])
      });
      setUsedWords(prev => [...prev, newExercise.word]);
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
    const correct = selectedOption === exercise.correctSynonym;
    setIsCorrect(correct);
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
    if (option === exercise?.correctSynonym) {
      return "secondary";
    }
    if (option === selectedOption) {
      return "destructive";
    }
    return "outline";
  };
  
  const Icon = game.icon;

  return (
    <Card className={cn(
        "w-full flex-1 min-h-[calc(100dvh-4.5rem)] max-w-full flex flex-col justify-between overflow-y-auto overflow-x-hidden rounded-2xl md:rounded-3xl border border-border/30 shadow-2xl bg-gradient-to-br from-card/95 via-card/85 to-background/90 backdrop-blur-md transition-all duration-300",
        isFullscreen && "fixed inset-0 z-50 min-h-[100dvh] w-full rounded-none border-none max-w-none bg-background"
      )}>
      <CardHeader className="text-center relative px-4 sm:px-8 lg:px-12 pt-4 sm:pt-6 pb-2 shrink-0">
        <div className="flex items-center justify-between gap-2 w-full mb-2">
          <Badge variant="outline" className="text-[10px] sm:text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 bg-background/50">
            {difficulty || game.level.toUpperCase()}
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2.5 sm:px-3 gap-1.5 text-muted-foreground hover:text-foreground rounded-xl"
            onClick={onToggleFullscreen}
          >
            {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            <span className="text-[10px] font-bold uppercase">{isFullscreen ? 'Exit' : 'Full'}</span>
          </Button>
        </div>

        <div className={cn("flex justify-center mb-1.5", (gameState === "playing" || gameState === "answered") && "hidden sm:flex")}>
          <div className="p-2.5 rounded-2xl bg-primary/10 border border-primary/20 shadow-inner">
            <Icon className="w-8 h-8 sm:w-11 sm:h-11 text-primary" />
          </div>
        </div>
        <CardTitle className={cn(
          "font-black tracking-tight uppercase",
          isFullscreen ? "text-2xl sm:text-4xl md:text-5xl" : "text-xl sm:text-3xl md:text-4xl"
        )}>
          {game.title}
        </CardTitle>
        <CardDescription className={cn(
          "text-xs sm:text-sm md:text-base max-w-2xl mx-auto",
          (gameState === "playing" || gameState === "answered") && "hidden sm:block"
        )}>
          {game.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-center px-4 sm:px-8 lg:px-12 py-4 sm:py-6 w-full overflow-y-auto overflow-x-hidden custom-scrollbar min-h-0">
        {gameState === "idle" && (
          <div className="bg-card/60 backdrop-blur-md rounded-3xl border border-primary/20 p-6 sm:p-10 w-full flex flex-col items-center justify-center gap-6 text-center shadow-lg">
            <Badge className="bg-primary/15 text-primary border-primary/20 uppercase text-xs font-black tracking-wider">
              Lexical Deduction
            </Badge>
            <h3 className="text-2xl sm:text-4xl font-black tracking-tight">Ready to Deduce Linguistic Parallels?</h3>
            <p className="text-sm sm:text-lg text-muted-foreground max-w-2xl">
              Analyze the target vocabulary word and pinpoint its exact synonym from the four candidates.
            </p>
            <Button onClick={() => setGameState('instructions')} className="w-full sm:w-auto h-14 px-10 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black text-base sm:text-lg shadow-xl rounded-2xl">
              <Sparkles className="mr-2 h-5 w-5" />
              Start Mission
            </Button>
          </div>
        )}

        {gameState === "instructions" && (
          <div className="flex flex-col items-center justify-center gap-6 text-center bg-card/60 backdrop-blur-md rounded-3xl border border-primary/20 shadow-xl p-6 sm:p-10 w-full">
            <h3 className="font-black text-xl sm:text-3xl text-center tracking-tight">How to Play</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full text-left">
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 sm:p-5 space-y-1.5">
                <span className="font-black text-primary text-lg">01</span>
                <p className="text-xs sm:text-sm text-muted-foreground">A target word will be highlighted in the center console.</p>
              </div>
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 sm:p-5 space-y-1.5">
                <span className="font-black text-primary text-lg">02</span>
                <p className="text-xs sm:text-sm text-muted-foreground">Choose the word that shares the same meaning from the options.</p>
              </div>
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 sm:p-5 space-y-1.5">
                <span className="font-black text-primary text-lg">03</span>
                <p className="text-xs sm:text-sm text-muted-foreground">Correct matches build your vocabulary expertise!</p>
              </div>
            </div>
            <Button onClick={() => setGameState('selecting_difficulty')} className="w-full sm:w-auto bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black h-14 px-10 rounded-2xl shadow-xl text-base sm:text-lg">
              Choose Difficulty
            </Button>
          </div>
        )}

        {gameState === "selecting_difficulty" && (
          <div className="flex flex-col items-center gap-6 text-center w-full bg-card/60 backdrop-blur-md rounded-3xl border border-border/40 p-6 sm:p-10 shadow-lg">
            <p className="text-muted-foreground font-black uppercase tracking-widest text-xs sm:text-sm">Choose Mission Level</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full">
              {(["beginner", "intermediate", "advanced"] as SkillLevel[]).map((level) => (
                <Button key={level} onClick={() => handleStartGame(level)} variant="outline" className="h-16 sm:h-20 font-black shadow-md rounded-2xl hover:border-primary hover:bg-primary/5 border-2 text-base sm:text-xl capitalize transition-all">
                  {level}
                </Button>
              ))}
            </div>
          </div>
        )}

        {gameState === "loading" && (
          <div className="flex flex-col items-center justify-center gap-4 text-center flex-1">
            <Loader2 className="animate-spin text-primary h-12 w-12 sm:h-16 sm:w-16" />
            <p className="text-muted-foreground animate-pulse font-black uppercase tracking-wider text-xs sm:text-base">Searching for linguistic parallels...</p>
          </div>
        )}

        {(gameState === "playing" || gameState === "answered") && exercise && (
          <div className="flex-1 flex flex-col justify-between gap-5 sm:gap-6 text-left w-full min-w-0">
            {/* Crisp Telemetry Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/30 bg-card/60 backdrop-blur-md px-4 py-3 shadow-sm shrink-0">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse" />
                <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-muted-foreground">
                  Identify the Synonym
                </span>
              </div>
              <Badge variant="outline" className="font-mono text-xs px-2.5 py-0.5 bg-background/60">
                Word #{usedWords.length}
              </Badge>
            </div>

            {/* Hero Target Word Stage */}
            <div className={cn(
              "text-center font-black italic text-primary bg-gradient-to-br from-primary/10 via-card/70 to-indigo-500/10 backdrop-blur-md rounded-3xl border-2 border-primary/25 shadow-xl flex items-center justify-center p-6 sm:p-10",
              isFullscreen ? "text-4xl sm:text-6xl lg:text-7xl" : "text-3xl sm:text-5xl md:text-6xl"
            )}>
              {exercise.word}
            </div>

            {/* 2x2 Option Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 w-full flex-1">
              {exercise.options.map((option) => (
                <Button
                  key={option}
                  variant={getButtonVariant(option)}
                  className={cn(
                    "h-full min-h-[64px] sm:min-h-[80px] py-4 px-5 whitespace-normal break-words justify-center text-center transition-all duration-200 shadow-md font-bold text-sm sm:text-lg md:text-xl rounded-2xl border-2",
                    gameState === 'answered' && option === exercise.correctSynonym && "bg-green-500 hover:bg-green-600 text-white border-green-400"
                  )}
                  onClick={() => gameState === 'playing' && setSelectedOption(option)}
                  disabled={gameState === 'answered'}
                >
                  {gameState === 'answered' && option === exercise.correctSynonym && <Check className="mr-2 h-5 w-5 shrink-0" />}
                  {gameState === 'answered' && option !== exercise.correctSynonym && selectedOption === option && <X className="mr-2 h-5 w-5 shrink-0" />}
                  <span>{option}</span>
                </Button>
              ))}
            </div>

            {gameState === 'answered' && (
              <Alert variant={isCorrect ? "default" : "destructive"} className={cn(
                "border-2 rounded-2xl shadow-xl animate-in fade-in slide-in-from-bottom-2 p-4 sm:p-6 shrink-0",
                isCorrect ? "bg-green-500/15 border-green-500/40 text-foreground" : "bg-red-500/15 border-red-500/40 text-foreground"
              )}>
                {isCorrect ? <Check className="text-green-500 h-5 w-5 sm:h-6 sm:w-6" /> : <X className="text-red-500 h-5 w-5 sm:h-6 sm:w-6" />}
                <AlertTitle className="font-black tracking-tight uppercase text-base sm:text-xl mb-1">
                  {isCorrect ? "MISSION SUCCESS!" : "NOT QUITE!"}
                </AlertTitle>
                <AlertDescription className="text-sm sm:text-base leading-relaxed">
                  The best synonym for <strong>{exercise.word}</strong> is <strong>{exercise.correctSynonym}</strong>.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}
      </CardContent>
      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 bg-card/60 backdrop-blur-md w-full shrink-0">
        <Button variant="outline" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
          <Link href="/games">Back to Library</Link>
        </Button>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
          {gameState === 'playing' && (
            <Button onClick={handleCheckAnswer} disabled={!selectedOption} className="w-full sm:w-auto h-11 sm:h-12 px-8 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-lg rounded-xl">
              Verify Intel
            </Button>
          )}
          {gameState === 'answered' && (
            <Button onClick={handleNextQuestion} className="w-full sm:w-auto h-11 sm:h-12 px-8 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-lg rounded-xl">
              <Repeat className="mr-2 h-4 w-4" />Next Mission
            </Button>
          )}
        </div>
      </CardFooter>
    </Card>
  );
}
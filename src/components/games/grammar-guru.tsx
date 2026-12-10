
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
import { Textarea } from "../ui/textarea";
import {
  generateGrammarExercise,
} from "@/ai/flows/generate-grammar-exercise";
import type { GenerateGrammarExerciseOutput } from "@/ai/flows/generate-grammar-exercise";
import { Loader2, CheckCircle, XCircle, Sparkles, Repeat, Maximize, Minimize, ArrowLeft, XOctagon, Trophy, Flame, RotateCcw, BookOpen } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/auth-context";
import { useFirestore } from "@/firebase";
import { logAnalyticsEvent } from "@/lib/analytics";

type GameState = "idle" | "loading" | "playing" | "answered" | "instructions";

export function GrammarGuru({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [exercise, setExercise] = React.useState<GenerateGrammarExerciseOutput | null>(null);
  const [userAnswer, setUserAnswer] = React.useState("");
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [usedSentences, setUsedSentences] = React.useState<string[]>([]);
  const [missionsCompleted, setMissionsCompleted] = React.useState(0);
  const [score, setScore] = React.useState(0);
  const [streak, setStreak] = React.useState(0);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  
  const { toast } = useToast();
  const { user } = useAuth();
  const firestore = useFirestore();

  const game = getGameBySlug(slug);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  if (!game) return <div>Game not found</div>;

  const handleAbortGame = () => {
    setGameState("idle");
    setExercise(null);
    setUserAnswer("");
    setIsCorrect(null);
    setMissionsCompleted(0);
    setScore(0);
    setStreak(0);
    toast({
      title: "Syntax Run Aborted",
      description: "Returned to the grammar command desk.",
    });
  };

  const handleStartGame = async () => {
    setGameState("loading");
    setExercise(null);
    setUserAnswer("");
    setIsCorrect(null);
    try {
      const newExercise = await generateGrammarExercise({
        difficulty: game.level,
        usedSentences: usedSentences,
      });
      setExercise(newExercise);
      setUsedSentences(prev => [...prev, newExercise.correctSentence]);
      setUserAnswer(newExercise.incorrectSentence);
      setGameState("playing");
      if (firestore) {
        logAnalyticsEvent(firestore, user?.uid || 'guest', {
          type: 'game_played',
          details: { slug: game.slug, title: game.title }
        });
      }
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
    if (!exercise) return;
    const isAnswerCorrect = userAnswer.trim().toLowerCase() === exercise.correctSentence.toLowerCase();
    setIsCorrect(isAnswerCorrect);
    setMissionsCompleted((prev) => prev + 1);
    if (isAnswerCorrect) {
      setScore((prev) => prev + 1);
      setStreak((prev) => prev + 1);
    } else {
      setStreak(0);
    }
    setGameState("answered");
  };

  const renderFeedback = () => {
    if (gameState !== "answered" || isCorrect === null) return null;

    return (
      <Alert variant={isCorrect ? "default" : "destructive"} className={cn(
          "border-2 sm:border-4 rounded-2xl sm:rounded-3xl shadow-2xl animate-in fade-in slide-in-from-bottom-4 w-full",
          isFullscreen ? "p-6 sm:p-8" : "p-4 sm:p-6",
          isCorrect ? "bg-green-500/20 border-green-500/50 text-foreground" : "bg-red-500/20 border-red-500/50 text-foreground"
      )}>
        {isCorrect ? <CheckCircle className={cn("text-green-500", isFullscreen ? "h-8 w-8 sm:h-10 sm:w-10" : "h-6 w-6")} /> : <XCircle className={cn("text-red-500", isFullscreen ? "h-8 w-8 sm:h-10 sm:w-10" : "h-6 w-6")} />}
        <AlertTitle className={cn("font-black tracking-tight", isFullscreen ? "text-2xl sm:text-3xl mb-2" : "text-lg sm:text-xl mb-1")}>
            {isCorrect ? "EXCELLENT!" : "NOT QUITE!"}
        </AlertTitle>
        <AlertDescription className={cn(isFullscreen ? "text-base sm:text-xl leading-relaxed" : "text-sm sm:text-base")}>
            <p className="mb-2">{exercise?.explanation}</p>
            {!isCorrect && <p className="font-bold text-emerald-300">Correct: {exercise?.correctSentence}</p>}
        </AlertDescription>
      </Alert>
    );
  };
  
  const Icon = game.icon;

  return (
    <Card className={cn(
        "w-full transition-all duration-500 flex flex-col overflow-y-auto overflow-x-hidden justify-between",
        isFullscreen 
            ? "fixed inset-0 z-50 min-h-screen rounded-none border-none max-w-none bg-background p-2 sm:p-6" 
            : "flex-1 min-h-[calc(100dvh-4.5rem)] max-w-full bg-card/80 backdrop-blur-sm border-border/20 shadow-lg rounded-2xl md:rounded-3xl"
      )}>
      <div className="flex items-center justify-between gap-2 p-3 sm:p-4 border-b border-border/20 bg-muted/20 shrink-0">
        <Button variant="ghost" size="sm" asChild className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <Link href="/games">
            <ArrowLeft className="h-4 w-4" /> Games
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          {(gameState === "playing" || gameState === "loading" || gameState === "answered") && (
            <Button variant="outline" size="sm" onClick={handleAbortGame} className="text-xs text-rose-400 border-rose-500/30 hover:bg-rose-500/10 gap-1.5 h-8 font-bold">
              <XOctagon className="h-3.5 w-3.5" /> Abort Game
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 gap-1 text-muted-foreground hover:text-foreground"
            onClick={onToggleFullscreen}
          >
            {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            <span className="text-[10px] font-bold uppercase">{isFullscreen ? "Exit" : "Full"}</span>
          </Button>
        </div>
      </div>

      <CardHeader className="text-center relative px-4 sm:px-8 pt-3 pb-2 sm:pt-5 sm:pb-3 shrink-0">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <Icon className="w-7 h-7 sm:w-9 sm:h-9 text-primary" />
          <CardTitle className="font-black tracking-tight uppercase text-lg sm:text-2xl md:text-3xl">{game.title}</CardTitle>
          <Badge variant="outline" className="text-xs uppercase">{game.level}</Badge>
        </div>
        <CardDescription className="text-xs sm:text-sm mt-1 max-w-2xl mx-auto">{game.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col items-stretch justify-center px-4 sm:px-8 lg:px-12 py-3 sm:py-5 w-full overflow-y-auto overflow-x-hidden custom-scrollbar">
        {gameState === "idle" && (
          <div className="flex flex-col items-center justify-center gap-6 sm:gap-8 text-center my-auto w-full">
            {/* Grammar Telemetry Pods */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 w-full text-left">
              <div className="p-4 sm:p-6 rounded-2xl bg-card/60 border border-primary/20 backdrop-blur flex flex-col items-center justify-center text-center shadow-sm">
                <Sparkles className="h-5 w-5 sm:h-6 sm:w-6 text-primary mb-2" />
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Grammar Engine</span>
                <span className="text-sm sm:text-base font-black text-foreground">AI Generator</span>
              </div>
              <div className="p-4 sm:p-6 rounded-2xl bg-card/60 border border-cyan-500/20 backdrop-blur flex flex-col items-center justify-center text-center shadow-sm">
                <CheckCircle className="h-5 w-5 sm:h-6 sm:w-6 text-cyan-400 mb-2" />
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Verification</span>
                <span className="text-sm sm:text-base font-black text-cyan-300">Rule Explanations</span>
              </div>
              <div className="p-4 sm:p-6 rounded-2xl bg-card/60 border border-purple-500/20 backdrop-blur flex flex-col items-center justify-center text-center shadow-sm">
                <Repeat className="h-5 w-5 sm:h-6 sm:w-6 text-purple-400 mb-2" />
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Repetition Filter</span>
                <span className="text-sm sm:text-base font-black text-purple-300">Active History</span>
              </div>
              <div className="p-4 sm:p-6 rounded-2xl bg-card/60 border border-amber-500/20 backdrop-blur flex flex-col items-center justify-center text-center shadow-sm">
                <Badge variant="outline" className="border-amber-500/40 text-amber-400 text-xs uppercase mb-2">
                  {game.level}
                </Badge>
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Proficiency Tier</span>
                <span className="text-sm sm:text-base font-black text-amber-300 capitalize">{game.level}</span>
              </div>
            </div>

            <div className="w-full rounded-2xl border border-border/20 bg-muted/20 p-5 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-5">
              <p className="text-muted-foreground text-sm sm:text-lg text-center md:text-left max-w-2xl">
                Identify syntactic errors and reconstruct flawless sentences with real-time semantic validation and detailed grammar rule breakdowns.
              </p>
              <Button onClick={() => setGameState('instructions')} className="w-full md:w-auto h-12 sm:h-14 px-8 sm:px-12 text-base sm:text-lg bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:opacity-90 transition-all duration-300 hover:scale-105 hover:shadow-lg font-black rounded-xl shrink-0">
                <Sparkles className="mr-2 sm:mr-3 h-5 w-5" />
                Start Game
              </Button>
            </div>
          </div>
        )}
        {gameState === "instructions" && (
          <div className="flex flex-col items-stretch justify-center gap-5 sm:gap-6 text-center bg-muted/40 rounded-2xl border border-border/20 shadow-inner p-5 sm:p-8 w-full my-auto">
            <h3 className="font-black text-center text-xl sm:text-3xl uppercase tracking-tight">How to Play</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-5 text-left">
              <div className="bg-background/60 p-4 sm:p-6 rounded-xl border border-border/20 flex flex-col gap-2">
                <span className="text-xs font-mono uppercase tracking-widest text-purple-400 font-bold">Step 01</span>
                <p className="text-sm sm:text-base font-semibold text-foreground">Find the grammatical error in the generated sentence.</p>
              </div>
              <div className="bg-background/60 p-4 sm:p-6 rounded-xl border border-border/20 flex flex-col gap-2">
                <span className="text-xs font-mono uppercase tracking-widest text-cyan-400 font-bold">Step 02</span>
                <p className="text-sm sm:text-base font-semibold text-foreground">Edit and type the corrected sentence into the main editor.</p>
              </div>
              <div className="bg-background/60 p-4 sm:p-6 rounded-xl border border-border/20 flex flex-col gap-2">
                <span className="text-xs font-mono uppercase tracking-widest text-emerald-400 font-bold">Step 03</span>
                <p className="text-sm sm:text-base font-semibold text-foreground">Submit to verify against the grammar rule and view explanations.</p>
              </div>
            </div>
            <Button onClick={handleStartGame} className="w-full sm:w-auto sm:min-w-[280px] mx-auto h-12 sm:h-14 text-base sm:text-lg bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:opacity-90 transition-all duration-300 font-black rounded-xl">
              Initialize Mission
            </Button>
          </div>
        )}
        {gameState === "loading" && (
          <div className="flex flex-col items-center justify-center gap-4 sm:gap-6 my-auto w-full py-12">
            <Loader2 className="animate-spin text-primary h-12 w-12 sm:h-16 sm:w-16" />
            <p className="text-muted-foreground font-black animate-pulse uppercase tracking-wider text-sm sm:text-xl">Analyzing syntax...</p>
          </div>
        )}
        {(gameState === "playing" || gameState === "answered") && exercise && (
          <div className="flex-1 flex flex-col justify-between gap-4 sm:gap-6 w-full h-full">
            {/* Top Telemetry Bar */}
            <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full shrink-0">
              <div className="rounded-xl bg-muted/30 border border-border/20 px-3 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Mission</span>
                <span className="text-sm sm:text-lg font-black text-foreground">#{missionsCompleted + (gameState === "playing" ? 1 : 0)}</span>
              </div>
              <div className="rounded-xl bg-muted/30 border border-emerald-500/20 px-3 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5" /> Score
                </span>
                <span className="text-sm sm:text-lg font-black text-emerald-300">{score}</span>
              </div>
              <div className="rounded-xl bg-muted/30 border border-amber-500/20 px-3 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between">
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5" /> Streak
                </span>
                <span className="text-sm sm:text-lg font-black text-amber-300">{streak}</span>
              </div>
            </div>

            {/* Main Full-Space Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 flex-1 items-stretch">
              {/* Primary Sentence Editor */}
              <div className="lg:col-span-8 flex flex-col gap-2.5 sm:gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-black text-muted-foreground uppercase tracking-wider text-xs sm:text-sm">
                    Fix the sentence:
                  </p>
                  {gameState === "playing" && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setUserAnswer(exercise.incorrectSentence)}
                      className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset Sentence
                    </Button>
                  )}
                </div>
                <Textarea
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  className={cn(
                    "flex-1 w-full font-bold bg-muted/20 backdrop-blur-sm rounded-2xl border-2 sm:border-4 focus-visible:ring-primary shadow-inner transition-all leading-relaxed break-words resize-none",
                    isFullscreen
                      ? "text-xl sm:text-3xl lg:text-4xl p-5 sm:p-8 min-h-[220px] sm:min-h-[300px]"
                      : "text-lg sm:text-2xl lg:text-3xl p-4 sm:p-7 min-h-[180px] sm:min-h-[240px]"
                  )}
                  disabled={gameState === "answered"}
                  spellCheck="false"
                />
              </div>

              {/* Side Reference & Status Panel */}
              <div className="lg:col-span-4 flex flex-col gap-3 sm:gap-4 justify-between">
                <div className="rounded-2xl bg-muted/25 border border-border/20 p-4 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-purple-400 font-bold">
                      <BookOpen className="h-4 w-4" /> Original Prompt
                    </div>
                    <p className={cn(
                      "font-semibold text-foreground/90 leading-relaxed",
                      isFullscreen ? "text-base sm:text-xl" : "text-sm sm:text-base"
                    )}>
                      &ldquo;{exercise.incorrectSentence}&rdquo;
                    </p>
                  </div>

                  <div className="pt-3 border-t border-border/20 text-xs sm:text-sm text-muted-foreground space-y-1.5">
                    <p className="font-bold text-foreground/80 uppercase tracking-wider text-[11px]">Checklist</p>
                    <p>• Check verb tense &amp; subject-verb agreement</p>
                    <p>• Verify prepositions, articles &amp; punctuation</p>
                  </div>
                </div>
              </div>
            </div>

            {renderFeedback()}
          </div>
        )}
      </CardContent>
      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-3 sm:py-5 w-full shrink-0 border-t border-border/20">
        <Button variant="outline" asChild className="w-full sm:w-auto h-10 sm:h-11 text-xs sm:text-sm font-bold rounded-xl">
          <Link href="/games" className="flex items-center gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Games</span>
          </Link>
        </Button>
        <div className="flex gap-2 sm:gap-3 w-full sm:w-auto justify-end">
          {(gameState === "playing" || gameState === "loading" || gameState === "answered") && (
            <Button variant="outline" onClick={handleAbortGame} className="text-xs text-rose-400 border-rose-500/30 hover:bg-rose-500/10 gap-1.5 h-10 sm:h-11 font-bold rounded-xl">
              <XOctagon className="h-3.5 w-3.5" /> Abort Game
            </Button>
          )}
          {gameState === 'playing' && <Button onClick={handleCheckAnswer} disabled={!userAnswer.trim()} className="w-full sm:w-auto h-10 sm:h-11 px-6 sm:px-8 text-xs sm:text-sm bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:opacity-90 transition-all duration-300 font-black rounded-xl">Check Answer</Button>}
          {gameState === 'answered' && <Button onClick={handleStartGame} className="w-full sm:w-auto h-10 sm:h-11 px-6 sm:px-8 text-xs sm:text-sm bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:opacity-90 transition-all duration-300 font-black rounded-xl"><Repeat className="mr-2 h-4 w-4"/>Next Mission</Button>}
        </div>
      </CardFooter>
    </Card>
  );
}

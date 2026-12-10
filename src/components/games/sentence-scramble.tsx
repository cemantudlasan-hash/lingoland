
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
  generateSentenceScramble,
} from "@/ai/flows/generate-sentence-scramble";
import type { GenerateSentenceScrambleOutput } from "@/ai/flows/generate-sentence-scramble";
import { Loader2, Sparkles,
  ArrowLeft,
  XOctagon, CheckCircle, XCircle, Shuffle, RotateCcw, Repeat, Maximize, Minimize } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import Link from "next/link";
import type { SkillLevel } from "@/lib/types";

type GameState = "idle" | "loading" | "playing" | "answered" | "instructions" | "selecting_difficulty";

export function SentenceScramble({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [exercise, setExercise] = React.useState<GenerateSentenceScrambleOutput | null>(null);
  const [scrambled, setScrambled] = React.useState<string[]>([]);
  const [answer, setAnswer] = React.useState<string[]>([]);
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [usedSentences, setUsedSentences] = React.useState<string[]>([]);
  const [difficulty, setDifficulty] = React.useState<SkillLevel>('beginner');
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
    setScrambled([]);
    setAnswer([]);
    setIsCorrect(null);
    try {
      const newExercise = await generateSentenceScramble({
        difficulty: level,
        usedSentences: usedSentences,
      });
      setExercise(newExercise);
      setUsedSentences(prev => [...prev, newExercise.correctSentence]);
      setScrambled(newExercise.scrambledSentence);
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

  const handleWordClick = (word: string, from: 'scrambled' | 'answer', index: number) => {
    if (gameState !== 'playing') return;

    if (from === 'scrambled') {
        setAnswer([...answer, word]);
        const newScrambled = [...scrambled];
        newScrambled.splice(index, 1);
        setScrambled(newScrambled);
    } else {
        setScrambled([...scrambled, word]);
        const newAnswer = [...answer];
        newAnswer.splice(index, 1);
        setAnswer(newAnswer);
    }
  };

  const handleCheckAnswer = () => {
    if (!exercise) return;
    const userAnswer = answer.join(" ").replace(/[.,!?]/g, '').toLowerCase();
    const isAnswerCorrect = userAnswer === exercise.correctSentence.replace(/[.,!?]/g, '').toLowerCase();
    setIsCorrect(isAnswerCorrect);
    setGameState("answered");
  };

  const handleReset = () => {
      if (!exercise) return;
      setAnswer([]);
      setScrambled(exercise.scrambledSentence);
  }
  
  const Icon = game.icon;

  return (
    <Card className={cn(
        "w-full flex-1 min-h-[calc(100dvh-4.5rem)] max-w-full flex flex-col justify-between overflow-y-auto overflow-x-hidden rounded-2xl md:rounded-3xl border border-border/25 shadow-2xl bg-card/85 backdrop-blur-md transition-all duration-300",
        isFullscreen && "fixed inset-0 z-50 min-h-screen rounded-none border-none max-w-none p-2 sm:p-6 bg-background"
      )}>
      <CardHeader className="text-center relative shrink-0 px-4 sm:px-8 lg:px-12 pt-5 pb-3 border-b border-border/10 bg-gradient-to-b from-primary/5 to-transparent">
        <Button
          variant="ghost"
          size="sm"
          className="absolute top-3 right-3 sm:top-4 sm:right-6 h-auto p-1.5 sm:p-2 gap-1 text-muted-foreground hover:text-foreground z-[100]"
          onClick={onToggleFullscreen}
        >
          {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          <span className="text-[10px] font-bold uppercase">{isFullscreen ? 'Exit' : 'Full'}</span>
        </Button>
        {!isFullscreen && (
            <div className="flex justify-center mb-2">
                <Icon className="w-10 h-10 sm:w-12 sm:h-12 text-primary" />
            </div>
        )}
        <CardTitle className={cn("font-black tracking-tight uppercase px-12", isFullscreen ? "text-3xl sm:text-4xl md:text-5xl" : "text-xl sm:text-3xl md:text-4xl")}>{game.title}</CardTitle>
        <CardDescription className={cn("text-xs sm:text-sm md:text-base max-w-2xl mx-auto", isFullscreen && "sm:text-xl mt-1")}>{game.description}</CardDescription>
        <div className="flex justify-center pt-2">
            <Badge variant="outline" className={cn("text-xs sm:text-sm px-3 py-0.5 border-primary/30 text-primary font-bold", isFullscreen && "text-base px-4 py-1")}>{difficulty.toUpperCase()}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col items-stretch justify-center px-4 sm:px-8 lg:px-12 py-5 sm:py-8 w-full overflow-y-auto overflow-x-hidden custom-scrollbar">
        {gameState === "idle" && (
          <div className="w-full flex-1 flex flex-col justify-center gap-6 sm:gap-8 py-4">
            <div className={cn(
                "w-full rounded-3xl bg-gradient-to-br from-purple-950/30 via-card/70 to-indigo-950/30 backdrop-blur-md border border-primary/25 shadow-2xl p-6 sm:p-10 lg:p-14 text-center flex flex-col items-center gap-5 sm:gap-7",
                isFullscreen && "p-10 sm:p-16 gap-8"
            )}>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/15 border border-primary/30 text-primary text-xs sm:text-sm font-black uppercase tracking-widest">
                <Shuffle className="h-4 w-4" /> Syntax &amp; Word Order
              </div>
              <div className="space-y-3 max-w-3xl">
                <h2 className={cn("font-black tracking-tight text-2xl sm:text-4xl lg:text-5xl text-foreground", isFullscreen && "text-4xl sm:text-5xl lg:text-6xl")}>
                  Rebuild the Scrambled Message
                </h2>
                <p className={cn("text-muted-foreground text-sm sm:text-lg lg:text-xl leading-relaxed", isFullscreen && "text-xl sm:text-2xl")}>
                  Ready to unscramble some sentences? Test your grammar, syntax intuition, and word order skills!
                </p>
              </div>
              <Button onClick={() => setGameState('instructions')} size="lg" className={cn("w-full sm:w-auto h-12 sm:h-14 px-8 bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:opacity-90 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg font-black rounded-2xl text-sm sm:text-base", isFullscreen && "h-16 px-12 text-xl")}>
                <Sparkles className="mr-2 h-5 w-5" />
                Start Game
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col gap-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-primary">01 · Tap Tokens</span>
                <p className="text-sm text-muted-foreground">Select scrambled words in the right grammatical sequence.</p>
              </div>
              <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col gap-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-400">02 · Refine Order</span>
                <p className="text-sm text-muted-foreground">Tap any placed word to return it to the pool or reset anytime.</p>
              </div>
              <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col gap-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-purple-400">03 · Verify Syntax</span>
                <p className="text-sm text-muted-foreground">Analyze your completed sentence and advance to the next challenge.</p>
              </div>
            </div>
          </div>
        )}
        {gameState === "instructions" && (
             <div className={cn(
                 "w-full flex-1 flex flex-col justify-center gap-6 sm:gap-8 bg-gradient-to-br from-muted/50 via-card/70 to-muted/30 backdrop-blur-md rounded-3xl border border-border/30 shadow-2xl p-6 sm:p-10 lg:p-12",
                 isFullscreen && "p-10 sm:p-14"
             )}>
                <div className="text-center space-y-2">
                  <h3 className={cn("font-black uppercase tracking-tight", isFullscreen ? "text-3xl sm:text-4xl" : "text-xl sm:text-3xl")}>How to Play</h3>
                  <p className={cn("text-muted-foreground text-sm sm:text-base", isFullscreen && "text-lg sm:text-xl")}>Three simple steps to master sentence construction.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 w-full">
                    <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-border/40 flex flex-col gap-3">
                      <div className="h-9 w-9 rounded-xl bg-primary/15 text-primary font-black flex items-center justify-center">1</div>
                      <h4 className="font-black uppercase tracking-wide text-sm sm:text-base">Assemble</h4>
                      <p className={cn("text-muted-foreground leading-relaxed", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                        Tap the words in the correct order to form a proper sentence.
                      </p>
                    </div>
                    <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-border/40 flex flex-col gap-3">
                      <div className="h-9 w-9 rounded-xl bg-indigo-500/15 text-indigo-400 font-black flex items-center justify-center">2</div>
                      <h4 className="font-black uppercase tracking-wide text-sm sm:text-base">Adjust</h4>
                      <p className={cn("text-muted-foreground leading-relaxed", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                        Tap a word in the answer box to send it back to the pile.
                      </p>
                    </div>
                    <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-border/40 flex flex-col gap-3">
                      <div className="h-9 w-9 rounded-xl bg-purple-500/15 text-purple-400 font-black flex items-center justify-center">3</div>
                      <h4 className="font-black uppercase tracking-wide text-sm sm:text-base">Analyze</h4>
                      <p className={cn("text-muted-foreground leading-relaxed", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                        Unscramble the whole message and tap Analyze Order to verify!
                      </p>
                    </div>
                </div>
                <div className="flex justify-center pt-2">
                  <Button onClick={() => setGameState('selecting_difficulty')} size="lg" className="w-full sm:w-auto sm:min-w-[240px] h-12 sm:h-14 bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:opacity-90 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg font-black rounded-2xl">Choose Difficulty</Button>
                </div>
            </div>
        )}
        {gameState === "selecting_difficulty" && (
             <div className="w-full flex-1 flex flex-col justify-center gap-6 sm:gap-8 text-center py-4">
                <div className="space-y-2">
                  <p className="text-primary font-black uppercase tracking-widest text-xs sm:text-sm">Select Tier</p>
                  <h3 className={cn("font-black uppercase tracking-tight text-2xl sm:text-3xl", isFullscreen && "text-3xl sm:text-4xl")}>Choose Challenge Difficulty</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 w-full">
                    {([
                      { level: "beginner", desc: "Short, everyday clauses" },
                      { level: "intermediate", desc: "Compound & descriptive sentences" },
                      { level: "advanced", desc: "Complex structures & idioms" },
                    ] as { level: SkillLevel; desc: string }[]).map((item) => (
                        <Button key={item.level} onClick={() => handleStartGame(item.level)} variant="outline" className={cn("h-auto min-h-[120px] sm:min-h-[160px] flex flex-col items-center justify-center gap-2 p-6 font-black shadow-md rounded-3xl hover:border-primary hover:bg-primary/10 border-2 text-base sm:text-xl capitalize whitespace-normal", isFullscreen && "min-h-[200px] text-2xl")}>
                            <span>{item.level}</span>
                            <span className="text-xs sm:text-sm font-medium text-muted-foreground normal-case">{item.desc}</span>
                        </Button>
                    ))}
                </div>
            </div>
        )}
        {gameState === "loading" && (
          <div className="flex flex-col items-center justify-center gap-4 text-center py-16 flex-1">
            <Loader2 className={cn("animate-spin text-primary", isFullscreen ? "h-16 w-16" : "h-12 w-12 sm:h-14 sm:w-14")} />
            <p className={cn("text-muted-foreground font-medium animate-pulse text-sm sm:text-lg", isFullscreen && "text-2xl")}>Shuffling linguistic tokens...</p>
          </div>
        )}
        {(gameState === "playing" || gameState === "answered") && exercise && (
            <div className="flex-1 flex flex-col justify-between gap-5 sm:gap-7 w-full">
                {/* Telemetry Strip */}
                <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full">
                    <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Difficulty</span>
                        <span className="font-black uppercase text-xs sm:text-base text-primary truncate">{difficulty}</span>
                    </div>
                    <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Placed</span>
                        <span className="font-mono font-black text-sm sm:text-lg text-foreground">{answer.length} / {answer.length + scrambled.length}</span>
                    </div>
                    <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Sentences</span>
                        <span className="font-mono font-black text-sm sm:text-lg text-foreground">{usedSentences.length}</span>
                    </div>
                </div>

                {/* Constructed Sentence Dropzone */}
                <div className="space-y-2.5 flex-1 flex flex-col">
                    <div className="flex justify-between items-center">
                        <p className="font-bold text-muted-foreground uppercase tracking-widest text-xs sm:text-sm">Constructed Sentence:</p>
                        <span className="text-xs text-muted-foreground">Tap words to remove</span>
                    </div>
                    
                    <div className={cn(
                        "flex-1 flex items-center justify-center flex-wrap gap-2.5 sm:gap-3.5 p-5 sm:p-8 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-primary/5 via-card/60 to-indigo-500/5 backdrop-blur-md border-2 border-dashed border-primary/35 min-h-[8rem] sm:min-h-[11rem] transition-all shadow-inner",
                        isFullscreen && "min-h-[14rem] p-8 sm:p-10 gap-4"
                    )}>
                        {answer.length === 0 ? (
                            <p className={cn("text-xs sm:text-base text-muted-foreground/60 italic", isFullscreen && "text-lg sm:text-xl")}>Tap words below to place them here</p>
                        ) : (
                            answer.map((word, index) => (
                                <Button key={`${word}-${index}`} variant="secondary" onClick={() => handleWordClick(word, 'answer', index)} className={cn("shadow-sm animate-in zoom-in-95 h-10 sm:h-12 px-4 sm:px-5 font-bold rounded-xl text-sm sm:text-base lg:text-lg", isFullscreen && "h-14 px-6 text-xl")}>
                                    {word}
                                </Button>
                            ))
                        )}
                    </div>
                </div>

                {/* Available Words Bank */}
                <div className="space-y-2.5">
                    <p className="font-bold text-muted-foreground uppercase tracking-widest text-xs sm:text-sm">Available Words:</p>
                    <div className={cn(
                        "flex items-center justify-center flex-wrap gap-2.5 sm:gap-3.5 p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-card/50 backdrop-blur-sm border border-border/30 min-h-[5.5rem]",
                        isFullscreen && "p-6 sm:p-8 gap-4"
                    )}>
                        {scrambled.length === 0 ? (
                            <p className="text-xs sm:text-sm text-muted-foreground italic">All words placed! Tap Analyze Order below.</p>
                        ) : (
                            scrambled.map((word, index) => (
                                <Button key={`${word}-${index}`} variant="outline" onClick={() => handleWordClick(word, 'scrambled', index)} className={cn("shadow-sm transition-all duration-200 hover:scale-105 h-10 sm:h-12 px-4 sm:px-5 font-bold border-2 rounded-xl text-sm sm:text-base lg:text-lg", isFullscreen && "h-14 px-6 text-xl")}>
                                    {word}
                                </Button>
                            ))
                        )}
                    </div>
                </div>

                {gameState === 'answered' && (
                    <Alert variant={isCorrect ? 'default' : 'destructive'} className={cn(
                        "border-2 rounded-2xl shadow-xl animate-in fade-in slide-in-from-bottom-2 p-4 sm:p-6 backdrop-blur-md",
                        isCorrect ? "bg-green-500/15 border-green-500/40 text-foreground" : "bg-red-500/15 border-red-500/40 text-foreground"
                    )}>
                        {isCorrect ? <CheckCircle className="text-green-500 h-5 w-5 sm:h-6 sm:w-6" /> : <XCircle className="text-red-500 h-5 w-5 sm:h-6 sm:w-6" />}
                        <AlertTitle className="font-black tracking-tight text-base sm:text-xl mb-1">
                            {isCorrect ? "PERFECTLY UNSCRAMBLED!" : "DECODING ERROR!"}
                        </AlertTitle>
                        <AlertDescription className={cn("text-xs sm:text-base leading-relaxed", isFullscreen && "text-lg")}>
                           {isCorrect ? "You formed the sentence exactly right." : `The correct order was: "${exercise.correctSentence}"`}
                        </AlertDescription>
                    </Alert>
                )}
            </div>
        )}
      </CardContent>
      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 w-full shrink-0">
        <Button variant="outline" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
            <Link href="/games">Back to Library</Link>
        </Button>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
            {gameState === 'playing' && (
                <>
                    <Button variant="ghost" onClick={handleReset} className="w-full sm:w-auto h-11 sm:h-12 px-4 rounded-xl font-bold">
                        <RotateCcw className="mr-2 h-4 w-4" /> Reset
                    </Button>
                    <Button onClick={handleCheckAnswer} disabled={scrambled.length > 0} className="w-full sm:w-auto h-11 sm:h-12 px-6 bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:opacity-90 transition-all font-black shadow-lg rounded-xl">
                        Analyze Order
                    </Button>
                </>
            )}
            {gameState === 'answered' && <Button onClick={() => handleStartGame(difficulty)} className="w-full sm:w-auto h-11 sm:h-12 px-6 bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:opacity-90 transition-all font-black shadow-lg rounded-xl">
                <Shuffle className="mr-2 h-4 w-4" /> Next Sentence
            </Button>}
        </div>
      </CardFooter>
    </Card>
  );
}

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
  generateDictationSentence,
} from "@/ai/flows/generate-dictation-sentence";
import { Loader2, Sparkles,
  ArrowLeft,
  XOctagon, Timer, CheckCircle, XCircle, Eye, RotateCcw, Repeat, Maximize, Minimize } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import type { SkillLevel } from "@/lib/types";
import Link from "next/link";
import { cn } from "@/lib/utils";

type GameState = "idle" | "loading" | "memorizing" | "writing" | "finished" | "instructions";

const getMemorizeTime = (difficulty: SkillLevel) => {
  switch (difficulty) {
    case 'advanced':
      return 10;
    case 'intermediate':
      return 15;
    case 'beginner':
    default:
      return 20;
  }
};

export function RunningDictation({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [sentence, setSentence] = React.useState<string | null>(null);
  const [userAnswer, setUserAnswer] = React.useState("");
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [difficulty, setDifficulty] = React.useState<SkillLevel>('intermediate');
  const [timeLeft, setTimeLeft] = React.useState(0);
  const [usedSentences, setUsedSentences] = React.useState<string[]>([]);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  
  const timerRef = React.useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();
  const game = getGameBySlug(slug);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  if (!game) return <div>Game not found</div>;

  const handleStartMemorizing = async (level: SkillLevel) => {
    setDifficulty(level);
    setGameState("loading");
    setSentence(null);
    setUserAnswer("");
    setIsCorrect(null);
    try {
      const { sentence: newSentence } = await generateDictationSentence({
        difficulty: level,
        usedSentences: usedSentences,
      });
      setSentence(newSentence);
      setUsedSentences(prev => [...prev, newSentence]);
      setTimeLeft(getMemorizeTime(level));
      setGameState("memorizing");
    } catch (error) {
      console.error("Failed to generate sentence:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not start the game. Please try again.",
      });
      setGameState("idle");
    }
  };

  React.useEffect(() => {
    if (gameState === "memorizing" && timeLeft > 0) {
      timerRef.current = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
    } else if (gameState === "memorizing" && timeLeft === 0) {
      setGameState("writing");
    }
    return () => clearTimeout(timerRef.current!);
  }, [gameState, timeLeft]);


  const handleCheckAnswer = () => {
    if (!sentence) return;
    const normalizedUserAnswer = userAnswer.trim().replace(/[.,!?]/g, '').toLowerCase();
    const normalizedCorrectAnswer = sentence.trim().replace(/[.,!?]/g, '').toLowerCase();
    
    setIsCorrect(normalizedUserAnswer === normalizedCorrectAnswer);
    setGameState("finished");
  };

  const handleNext = () => {
    handleStartMemorizing(difficulty);
  }

  const renderFeedback = () => {
    if (gameState !== "finished" || isCorrect === null) return null;

    return (
      <Alert variant={isCorrect ? "default" : "destructive"} className={cn(
          "border-2 rounded-2xl sm:rounded-3xl shadow-2xl animate-in fade-in slide-in-from-bottom-4 p-5 sm:p-8 backdrop-blur-md",
          isFullscreen ? "p-8 sm:p-10 mt-6" : "mt-4",
          isCorrect ? "bg-green-500/15 border-green-500/50 text-foreground" : "bg-red-500/15 border-red-500/50 text-foreground"
      )}>
        {isCorrect ? <CheckCircle className={cn("text-green-500", isFullscreen ? "h-10 w-10" : "h-6 w-6")} /> : <XCircle className={cn("text-red-500", isFullscreen ? "h-10 w-10" : "h-6 w-6")} />}
        <AlertTitle className={cn("font-black tracking-tight uppercase", isFullscreen ? "text-3xl mb-3" : "text-lg sm:text-2xl mb-2")}>
            {isCorrect ? "MEMORY MASTER!" : "DECODING ERROR!"}
        </AlertTitle>
        <AlertDescription className={cn(isFullscreen ? "text-xl sm:text-2xl leading-relaxed" : "text-sm sm:text-base")}>
            {isCorrect ? "You remembered the sentence perfectly." : (
                <div className="space-y-3">
                    <p>The correct sentence was:</p>
                    <p className={cn("font-bold italic text-foreground", isFullscreen ? "text-2xl sm:text-3xl" : "text-base sm:text-xl")}>&ldquo;{sentence}&rdquo;</p>
                </div>
            )}
        </AlertDescription>
      </Alert>
    );
  };
  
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
          className="absolute top-3 right-3 sm:top-4 sm:right-6 h-auto p-2 gap-1 text-muted-foreground hover:text-foreground z-[100]"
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
        <CardTitle className={cn("font-black tracking-tight uppercase text-xl sm:text-3xl md:text-4xl px-12", isFullscreen && "text-3xl sm:text-5xl")}>{game.title}</CardTitle>
        <CardDescription className={cn("text-xs sm:text-sm md:text-base max-w-2xl mx-auto", isFullscreen && "text-base sm:text-xl mt-1")}>{game.description}</CardDescription>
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
                        <Timer className="h-4 w-4" /> Memory &amp; Transcription
                    </div>
                    <div className="space-y-3 max-w-3xl">
                        <h2 className={cn("font-black tracking-tight text-2xl sm:text-4xl lg:text-5xl text-foreground", isFullscreen && "text-4xl sm:text-5xl lg:text-6xl")}>
                            Memorize Fast, Transcribe Precisely
                        </h2>
                        <p className={cn("text-muted-foreground text-sm sm:text-lg lg:text-xl leading-relaxed", isFullscreen && "text-xl sm:text-2xl")}>
                            Ready to test your collective memory? Capture every word, comma, and capital before the window closes.
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto justify-center pt-2">
                      <Button onClick={() => setGameState('instructions')} size="lg" className={cn("bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black h-12 sm:h-14 px-8 text-sm sm:text-base rounded-2xl shadow-lg transition-transform hover:scale-[1.02]", isFullscreen && "h-16 px-12 text-xl")}>
                        <Sparkles className="mr-2 h-5 w-5" /> Start Mission
                      </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col gap-1.5">
                        <span className="text-xs font-black uppercase tracking-wider text-primary">01 · Flash Window</span>
                        <p className="text-sm text-muted-foreground">Lock the sentence into memory during a timed countdown.</p>
                    </div>
                    <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col gap-1.5">
                        <span className="text-xs font-black uppercase tracking-wider text-indigo-400">02 · Recall Phase</span>
                        <p className="text-sm text-muted-foreground">Type out the exact wording once the sentence disappears.</p>
                    </div>
                    <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col gap-1.5">
                        <span className="text-xs font-black uppercase tracking-wider text-purple-400">03 · Precision Check</span>
                        <p className="text-sm text-muted-foreground">Verify your transcript against the original mission text.</p>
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
                    <p className={cn("text-muted-foreground text-sm sm:text-base", isFullscreen && "text-lg sm:text-xl")}>Coordinate your eyes, memory, and keyboard.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 w-full">
                    <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-border/40 flex flex-col gap-3">
                        <div className="h-9 w-9 rounded-xl bg-primary/15 text-primary font-black flex items-center justify-center">1</div>
                        <h4 className="font-black uppercase tracking-wide text-sm sm:text-base">Runners</h4>
                        <p className={cn("text-muted-foreground leading-relaxed", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                            Memorize the sentence that will flash on screen before the timer expires.
                        </p>
                    </div>
                    <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-border/40 flex flex-col gap-3">
                        <div className="h-9 w-9 rounded-xl bg-indigo-500/15 text-indigo-400 font-black flex items-center justify-center">2</div>
                        <h4 className="font-black uppercase tracking-wide text-sm sm:text-base">Writers</h4>
                        <p className={cn("text-muted-foreground leading-relaxed", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                            Type exactly what the runners tell you into the transcript box.
                        </p>
                    </div>
                    <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-border/40 flex flex-col gap-3">
                        <div className="h-9 w-9 rounded-xl bg-purple-500/15 text-purple-400 font-black flex items-center justify-center">3</div>
                        <h4 className="font-black uppercase tracking-wide text-sm sm:text-base">Accuracy</h4>
                        <p className={cn("text-muted-foreground leading-relaxed", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm")}>
                            Accuracy is everything. Every comma and capital counts!
                        </p>
                    </div>
                </div>

                <div className="w-full space-y-3 pt-2">
                    <p className="text-muted-foreground font-black uppercase tracking-wider text-center text-xs sm:text-sm">Choose Mission Level</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 w-full">
                        {["beginner", "intermediate", "advanced"].map(level => (
                            <Button key={level} onClick={() => handleStartMemorizing(level as SkillLevel)} size="lg" variant="outline" className={cn("font-black uppercase h-14 sm:h-16 rounded-2xl border-2 hover:bg-primary/10 hover:border-primary/50 text-sm sm:text-base transition-all", isFullscreen && "h-20 text-xl")}>{level}</Button>
                        ))}
                    </div>
                </div>
                <div className="flex justify-center">
                    <Button variant="ghost" onClick={() => setGameState('idle')} className="text-xs sm:text-sm font-bold">Back</Button>
                </div>
            </div>
        )}
        {gameState === "loading" && (
            <div className="flex flex-col items-center justify-center gap-4 sm:gap-6 py-16 flex-1">
                <Loader2 className={cn("animate-spin text-primary", isFullscreen ? "h-16 w-16" : "h-12 w-12 sm:h-14 sm:w-14")} />
                <p className={cn("text-muted-foreground animate-pulse font-bold text-sm sm:text-lg", isFullscreen && "text-2xl")}>Encrypting mission data...</p>
            </div>
        )}
        {gameState === "memorizing" && sentence && (
            <div className="flex-1 flex flex-col justify-between gap-6 w-full">
                {/* Telemetry Strip */}
                <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full">
                    <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-primary/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Phase</span>
                        <span className="font-black uppercase text-xs sm:text-base text-primary">Memorize</span>
                    </div>
                    <div className={cn("px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-primary/10 backdrop-blur-sm border border-primary/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5", timeLeft <= 3 && "bg-destructive/15 border-destructive/40 animate-pulse")}>
                        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1"><Timer className="h-3.5 w-3.5" /> Timer</span>
                        <span className={cn("font-mono font-black text-sm sm:text-lg", timeLeft <= 3 ? "text-destructive" : "text-primary")}>{timeLeft}s</span>
                    </div>
                    <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Missions</span>
                        <span className="font-mono font-black text-sm sm:text-lg text-foreground">{usedSentences.length}</span>
                    </div>
                </div>

                <div className={cn(
                    "flex-1 flex flex-col items-center justify-center font-bold p-6 sm:p-10 lg:p-14 bg-gradient-to-br from-primary/10 via-card/70 to-indigo-500/10 backdrop-blur-md rounded-2xl sm:rounded-3xl border-2 border-primary/40 shadow-2xl w-full text-center text-xl sm:text-3xl md:text-4xl leading-snug",
                    isFullscreen && "text-3xl sm:text-4xl lg:text-5xl p-10 sm:p-16"
                )}>
                    &ldquo;{sentence}&rdquo;
                </div>
            </div>
        )}
        {(gameState === "writing" || gameState === "finished") && (
            <div className="w-full flex-1 flex flex-col justify-center gap-4 sm:gap-6 text-left">
                {/* Telemetry Strip */}
                <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full">
                    <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Phase</span>
                        <span className="font-black uppercase text-xs sm:text-base text-primary">{gameState === 'writing' ? 'Transcribe' : 'Debrief'}</span>
                    </div>
                    <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Difficulty</span>
                        <span className="font-black uppercase text-xs sm:text-base text-foreground truncate">{difficulty}</span>
                    </div>
                    <div className="px-3 py-2.5 sm:px-5 sm:py-3 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5">
                        <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider text-muted-foreground">Missions</span>
                        <span className="font-mono font-black text-sm sm:text-lg text-foreground">{usedSentences.length}</span>
                    </div>
                </div>

                <p className={cn("font-black text-muted-foreground uppercase tracking-wider text-xs sm:text-sm", isFullscreen && "text-base")}>
                    {gameState === 'writing' ? 'The window has closed! Transcribe the sentence:' : 'Mission debrief:'}
                </p>
                <Textarea 
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    className={cn(
                        "font-bold bg-card/60 backdrop-blur-md rounded-2xl border-2 border-border/40 focus-visible:ring-primary shadow-inner text-base sm:text-xl lg:text-2xl p-5 sm:p-8 min-h-[160px] sm:min-h-[220px] w-full",
                        isFullscreen && "text-2xl sm:text-3xl min-h-[260px]"
                    )}
                    disabled={gameState === "finished"}
                    placeholder="Type the memorized sentence here..."
                    spellCheck="false"
                />
                {renderFeedback()}
            </div>
        )}
      </CardContent>
      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 w-full shrink-0">
        <Button variant="outline" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
            <Link href="/games">Exit Game</Link>
        </Button>
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-4 w-full sm:w-auto">
            {gameState === 'writing' && <Button onClick={handleCheckAnswer} className="w-full sm:w-auto bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-md h-11 sm:h-12 px-8 rounded-xl">Check Transcript</Button>}
            {gameState === 'finished' && <Button onClick={handleNext} className="w-full sm:w-auto bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-md h-11 sm:h-12 px-8 rounded-xl"><Repeat className="mr-2 h-4 w-4" />Next Sentence</Button>}
            {(gameState === 'memorizing' || gameState === 'writing') && <Button onClick={handleNext} variant="secondary" className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold"><Repeat className="mr-2 h-4 w-4" />Skip</Button>}
        </div>
      </CardFooter>
    </Card>
  );
}

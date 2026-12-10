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
  generateTabooCard,
} from "@/ai/flows/generate-taboo-card";
import type { GenerateTabooCardOutput } from "@/ai/flows/generate-taboo-card";
import { Loader2, Sparkles, Timer, Play, Repeat, Check, Maximize, Minimize, HelpCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import type { SkillLevel } from "@/lib/types";
import Link from "next/link";
import { cn } from "@/lib/utils";

type GameState = "idle" | "loading" | "ready" | "playing" | "finished" | "selecting_difficulty" | "instructions";
const TIMER_SECONDS = 90;

export function TabooTussle({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [card, setCard] = React.useState<GenerateTabooCardOutput | null>(null);
  const [usedWords, setUsedWords] = React.useState<string[]>([]);
  const [timeLeft, setTimeLeft] = React.useState(TIMER_SECONDS);
  const [difficulty, setDifficulty] = React.useState<SkillLevel | null>(null);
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

  const handleGetNewCard = async (level: SkillLevel) => {
    setDifficulty(level);
    setGameState("loading");
    setCard(null);
    if (timerRef.current) clearInterval(timerRef.current);
    setTimeLeft(TIMER_SECONDS);
    try {
      const newCard = await generateTabooCard({ difficulty: level, usedWords });
      setCard(newCard);
      setUsedWords(prev => [...prev, newCard.guessWord]);
      setGameState("ready");
    } catch (error) {
      console.error("Failed to generate card:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not get a new card. Please try again.",
      });
      setGameState("idle");
    }
  };
  
  const startTimer = () => {
    setGameState("playing");
    timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
            if (prev <= 1) {
                if (timerRef.current) clearInterval(timerRef.current);
                setGameState("finished");
                return 0;
            }
            return prev - 1;
        });
    }, 1000);
  };
  
  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);
  
  const resetGame = () => {
      if (timerRef.current) clearInterval(timerRef.current);
      setGameState("idle");
      setDifficulty(null);
      setUsedWords([]);
  }

  const handlePlayAgain = () => {
    if (difficulty) {
        handleGetNewCard(difficulty);
    } else {
        setGameState("selecting_difficulty");
    }
  }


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
          <div className="flex items-center gap-1 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 gap-1.5 text-muted-foreground hover:text-foreground text-xs rounded-xl"
              onClick={() => setGameState(gameState === 'instructions' ? 'idle' : 'instructions')}
            >
              <HelpCircle className="h-4 w-4" />
              <span className="hidden sm:inline">How to Play</span>
            </Button>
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
        </div>

        <div className={cn("flex justify-center mb-1.5", (gameState === "ready" || gameState === "playing" || gameState === "finished") && "hidden sm:flex")}>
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
          (gameState === "ready" || gameState === "playing" || gameState === "finished") && "hidden sm:block"
        )}>
          {game.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-center px-4 sm:px-8 lg:px-12 py-4 sm:py-6 w-full overflow-y-auto overflow-x-hidden min-h-0">
        {gameState === "idle" && (
          <div className="bg-card/60 backdrop-blur-md rounded-3xl border border-primary/20 p-6 sm:p-10 w-full flex flex-col items-center justify-center gap-6 text-center shadow-lg">
            <Badge className="bg-primary/15 text-primary border-primary/20 uppercase text-xs font-black tracking-wider">
              High-Speed Wordplay
            </Badge>
            <h3 className="text-2xl sm:text-4xl font-black tracking-tight">Describe Without Forbidden Clues</h3>
            <p className="text-muted-foreground text-sm sm:text-lg max-w-2xl">
              Get your team to guess the secret target word while dodging every forbidden taboo word on the card!
            </p>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Button onClick={() => setGameState('instructions')} size="lg" className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-xl h-12 sm:h-14 px-8 text-base sm:text-lg rounded-2xl">
                <Sparkles className="mr-2 h-5 w-5" />
                How to Play & Start
              </Button>
              <Button onClick={() => setGameState('selecting_difficulty')} variant="outline" size="lg" className="h-12 sm:h-14 px-8 text-base sm:text-lg rounded-2xl font-bold">
                Direct Select
              </Button>
            </div>
          </div>
        )}

        {(gameState === "instructions" || gameState === "selecting_difficulty") && (
          <div className="flex flex-col items-center justify-center gap-6 text-center bg-card/60 backdrop-blur-md rounded-3xl border border-primary/20 shadow-xl p-6 sm:p-10 w-full">
            <h3 className="font-black text-center text-xl sm:text-3xl tracking-tight">Mission Briefing / How to Play</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full text-left">
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 sm:p-5 space-y-1.5">
                <span className="font-black text-primary text-lg">01</span>
                <p className="text-xs sm:text-sm text-muted-foreground">The clue-giver receives a target word and several forbidden &quot;taboo&quot; words.</p>
              </div>
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 sm:p-5 space-y-1.5">
                <span className="font-black text-primary text-lg">02</span>
                <p className="text-xs sm:text-sm text-muted-foreground">Describe the target WITHOUT saying any of the taboo words.</p>
              </div>
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 sm:p-5 space-y-1.5">
                <span className="font-black text-primary text-lg">03</span>
                <p className="text-xs sm:text-sm text-muted-foreground">Teams score as many points as possible before time runs out!</p>
              </div>
            </div>
            <div className="w-full pt-2 border-t border-border/20">
              <p className="text-muted-foreground font-black uppercase tracking-widest text-center mb-4 text-xs sm:text-sm">Choose Mission Level</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
                {["beginner", "intermediate", "advanced"].map(level => (
                  <Button key={level} onClick={() => handleGetNewCard(level as SkillLevel)} variant="outline" className="font-black uppercase h-14 sm:h-16 text-sm sm:text-lg rounded-2xl border-2 hover:border-primary hover:bg-primary/5 transition-all">
                    {level}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        )}

        {gameState === "loading" && (
          <div className="flex flex-col items-center justify-center gap-4 flex-1">
            <Loader2 className="animate-spin text-primary h-12 w-12 sm:h-16 sm:w-16" />
            <p className="text-muted-foreground animate-pulse font-black uppercase tracking-wider text-sm sm:text-lg">Encrypting sensitive vocabulary...</p>
          </div>
        )}

        {(gameState === "ready" || gameState === "playing" || gameState === "finished") && card && (
          <div className="flex-1 flex flex-col justify-between gap-5 sm:gap-6 w-full min-w-0">
            {/* Crisp Telemetry Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/30 bg-card/60 backdrop-blur-md px-4 py-3 shadow-sm shrink-0">
              <div className="flex items-center gap-2.5">
                <Badge variant="secondary" className="font-mono text-xs px-2.5 py-0.5">
                  Card #{usedWords.length}
                </Badge>
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-muted-foreground">
                  {gameState === "ready" ? "Standby" : gameState === "playing" ? "Live Round" : "Round Complete"}
                </span>
              </div>
              <div className="flex items-center gap-3 flex-1 min-w-[200px] max-w-md ml-auto">
                <Timer className="text-primary h-5 w-5 shrink-0" />
                <Progress value={(timeLeft / TIMER_SECONDS) * 100} className="flex-1 h-3 rounded-full" />
                <p className="font-mono font-black text-lg sm:text-2xl shrink-0">{timeLeft}s</p>
              </div>
            </div>

            {/* Main Target & Taboo Card */}
            <Card className="w-full flex-1 flex flex-col justify-between bg-card/70 backdrop-blur-md shadow-2xl border-2 border-primary/25 rounded-3xl overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-primary via-indigo-600 to-purple-600 text-primary-foreground p-6 sm:p-8 shrink-0">
                <p className="text-center text-[11px] sm:text-xs font-black uppercase tracking-[0.25em] opacity-80 mb-1">
                  Target Word
                </p>
                <CardTitle className={cn(
                  "text-center font-black uppercase tracking-tight break-words",
                  isFullscreen ? "text-4xl sm:text-6xl lg:text-7xl" : "text-3xl sm:text-5xl md:text-6xl"
                )}>
                  {card.guessWord}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-center p-5 sm:p-8 bg-muted/15">
                <p className="font-black uppercase tracking-widest text-muted-foreground text-center mb-4 sm:mb-6 text-xs sm:text-sm">
                  Forbidden Taboo Words
                </p>
                <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 text-center w-full">
                  {card.tabooWords.map(word => (
                    <div key={word} className="bg-background/80 backdrop-blur-sm p-4 sm:p-5 rounded-2xl font-black uppercase border border-destructive/25 shadow-sm text-sm sm:text-lg md:text-xl text-foreground flex items-center justify-center break-words">
                      {word}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Action Controls */}
            <div className="w-full shrink-0">
              {gameState === 'ready' && (
                <Button onClick={startTimer} size="lg" className="w-full bg-primary text-white font-black uppercase shadow-xl h-14 text-base sm:text-lg rounded-2xl">
                  <Play className="mr-2 h-5 w-5" /> Initialize Timer
                </Button>
              )}

              {gameState === 'playing' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                  <Button onClick={() => handlePlayAgain()} variant="outline" className="font-black uppercase h-14 text-sm sm:text-base rounded-2xl border-2">
                    <Repeat className="mr-2 h-5 w-5" /> Pass / Skip
                  </Button>
                  <Button onClick={() => handlePlayAgain()} className="bg-green-600 hover:bg-green-700 text-white font-black uppercase shadow-lg h-14 text-sm sm:text-base rounded-2xl">
                    <Check className="mr-2 h-5 w-5" /> Solved (+1)
                  </Button>
                </div>
              )}

              {gameState === 'finished' && (
                <div className="text-center flex flex-col sm:flex-row items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 animate-in zoom-in duration-300">
                  <p className="font-black uppercase tracking-tight text-amber-500 text-xl sm:text-2xl">
                    {timeLeft === 0 ? "MISSION TIMEOUT!" : "TARGET IDENTIFIED!"}
                  </p>
                  <Button onClick={handlePlayAgain} size="lg" className="w-full sm:w-auto bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-xl h-12 sm:h-14 px-8 text-base rounded-2xl">
                    <Repeat className="mr-2 h-4 w-4" />
                    Next Card
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 bg-card/60 backdrop-blur-md w-full shrink-0">
        <Button variant="outline" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
          <Link href="/games">Back to Library</Link>
        </Button>
        {gameState !== "idle" && gameState !== "instructions" && (
          <Button variant="secondary" onClick={resetGame} className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
            Abort Session
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
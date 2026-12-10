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
import { generateStoryPrompt } from "@/ai/flows/generate-story-prompt";
import { continueStoryChain } from "@/ai/flows/continue-story-chain";
import { scoreStoryGrammar } from "@/ai/flows/score-story-grammar";
import type { ScoreStoryGrammarOutput } from "@/ai/flows/score-story-grammar";
import { Loader2, Sparkles,
  ArrowLeft,
  XOctagon, Send, Bot, Timer, Repeat, CheckCircle, Maximize, Minimize } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { cn } from "@/lib/utils";
import { Progress } from "../ui/progress";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import Link from "next/link";

type GameState = "idle" | "loading" | "playing" | "scoring" | "finished" | "instructions";
type Player = "Human" | "AI";
type StoryTurn = {
  player: Player;
  sentence: string;
};

const GAME_TIME_SECONDS = 120;
const GENRES = ["Fantasy", "Sci-Fi", "Mystery", "Comedy", "Adventure"];

export function StoryChain({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [genre, setGenre] = React.useState<string>(GENRES[0]);
  const [storyChain, setStoryChain] = React.useState<StoryTurn[]>([]);
  const [userSentence, setUserSentence] = React.useState("");
  const [isAiTurn, setIsAiTurn] = React.useState(false);
  const [timeLeft, setTimeLeft] = React.useState(GAME_TIME_SECONDS);
  const [score, setScore] = React.useState<ScoreStoryGrammarOutput | null>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const timerRef = React.useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();
  const game = getGameBySlug(slug);
  const storyContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const cleanUpTimer = () => {
    if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
    }
  }

  React.useEffect(() => {
    return () => cleanUpTimer();
  }, []);

  React.useEffect(() => {
    if (storyContainerRef.current) {
        storyContainerRef.current.scrollTop = storyContainerRef.current.scrollHeight;
    }
  }, [storyChain]);
  
  React.useEffect(() => {
    if (gameState === "playing" && timeLeft > 0) {
      timerRef.current = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
    } else if (gameState === "playing" && timeLeft === 0) {
      handleTimeUp();
    }
  }, [gameState, timeLeft]);


  if (!game) return <div>Game not found</div>;

  const handleStartGame = async () => {
    setGameState("loading");
    setStoryChain([]);
    setUserSentence("");
    setScore(null);
    try {
      const { prompt } = await generateStoryPrompt({ genre });
      setStoryChain([{ player: "AI", sentence: prompt }]);
      setTimeLeft(GAME_TIME_SECONDS);
      setGameState("playing");
    } catch (error) {
      console.error("Failed to start game:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not start a new story. Please try again.",
      });
      setGameState("idle");
    }
  };
  
  const handleAiTurn = async (currentStory: string) => {
    setIsAiTurn(true);
    try {
        const { nextSentence } = await continueStoryChain({ story: currentStory, genre });
        if (gameState === "playing") {
            setStoryChain(prev => [...prev, { player: "AI", sentence: nextSentence }]);
        }
    } catch (error) {
         toast({ variant: "destructive", title: "AI Error", description: "The AI is taking a nap." });
    } finally {
        setIsAiTurn(false);
    }
  };

  const handleAddSentence = async () => {
    if (!userSentence.trim() || isAiTurn || gameState !== 'playing') return;
    
    const newStoryChain: StoryTurn[] = [...storyChain, { player: "Human", sentence: userSentence }];
    setStoryChain(newStoryChain);
    setUserSentence("");

    const fullStory = newStoryChain.map(s => s.sentence).join(" ");
    await handleAiTurn(fullStory);
  };
  
  const handleTimeUp = async () => {
    cleanUpTimer();
    setGameState("scoring");
    const fullStory = storyChain.map(s => s.sentence).join(" ");
    
    try {
        const result = await scoreStoryGrammar({ story: fullStory });
        setScore(result);
    } catch (e) {
        setScore({ score: 0, feedback: "Failed to score story."});
    } finally {
        setGameState("finished");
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
            {game.level.toUpperCase()}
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

        <div className={cn("flex justify-center mb-1.5", gameState === "playing" && "hidden sm:flex")}>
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
          gameState === "playing" && "hidden sm:block"
        )}>
          {game.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-center px-4 sm:px-8 lg:px-12 py-4 sm:py-6 w-full overflow-y-auto overflow-x-hidden custom-scrollbar min-h-0">
        {gameState === "idle" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 w-full items-stretch">
            <div className="lg:col-span-7 bg-card/60 backdrop-blur-md rounded-3xl border border-primary/20 p-6 sm:p-8 flex flex-col justify-between gap-4 shadow-lg text-left">
              <div className="space-y-3">
                <Badge className="bg-primary/15 text-primary border-primary/20 hover:bg-primary/20 uppercase text-xs font-black tracking-wider">
                  Collaborative Storytelling
                </Badge>
                <h3 className="text-2xl sm:text-3xl font-black tracking-tight">Craft an Epic Narrative</h3>
                <p className="text-sm sm:text-base md:text-lg text-muted-foreground leading-relaxed">
                  Collaborate with AI to weave an original story, sentence by sentence, before the clock runs out.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-border/20 text-center">
                <div className="rounded-2xl bg-background/50 p-3 border border-border/30">
                  <p className="text-xs text-muted-foreground font-bold uppercase">Timer</p>
                  <p className="text-base sm:text-lg font-black text-primary font-mono">2:00</p>
                </div>
                <div className="rounded-2xl bg-background/50 p-3 border border-border/30">
                  <p className="text-xs text-muted-foreground font-bold uppercase">Format</p>
                  <p className="text-base sm:text-lg font-black">Turn-Based</p>
                </div>
                <div className="rounded-2xl bg-background/50 p-3 border border-border/30">
                  <p className="text-xs text-muted-foreground font-bold uppercase">Audit</p>
                  <p className="text-base sm:text-lg font-black text-primary">AI Grammar</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-card/60 backdrop-blur-md rounded-3xl border border-border/40 p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-lg">
              <div className="w-full space-y-2.5 text-left">
                <label className="text-xs font-black uppercase tracking-wider text-muted-foreground">Select Genre</label>
                <Select value={genre} onValueChange={setGenre}>
                  <SelectTrigger className="h-12 sm:h-14 rounded-2xl text-sm sm:text-base font-bold bg-background/70">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GENRES.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={() => setGameState('instructions')} className="w-full h-14 px-8 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black text-base sm:text-lg shadow-xl rounded-2xl">
                <Sparkles className="mr-2 h-5 w-5" /> Start Story
              </Button>
            </div>
          </div>
        )}

        {gameState === "instructions" && (
          <div className="flex flex-col items-center justify-center gap-6 text-center bg-card/60 backdrop-blur-md rounded-3xl border border-primary/20 shadow-xl p-6 sm:p-10 w-full">
            <h3 className="font-black text-xl sm:text-3xl text-center tracking-tight">How to Play</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full text-left">
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 space-y-1.5">
                <span className="font-black text-primary text-lg">01</span>
                <p className="text-xs sm:text-sm text-muted-foreground">The AI provides the opening sentence for your chosen genre.</p>
              </div>
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 space-y-1.5">
                <span className="font-black text-primary text-lg">02</span>
                <p className="text-xs sm:text-sm text-muted-foreground">Take turns adding one sentence each to continue the story.</p>
              </div>
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 space-y-1.5">
                <span className="font-black text-primary text-lg">03</span>
                <p className="text-xs sm:text-sm text-muted-foreground">Keep the narrative flowing until the 2-minute timer expires.</p>
              </div>
              <div className="rounded-2xl bg-background/60 border border-border/30 p-4 space-y-1.5">
                <span className="font-black text-primary text-lg">04</span>
                <p className="text-xs sm:text-sm text-muted-foreground">Receive a grammar and narrative score when finished!</p>
              </div>
            </div>
            <Button onClick={handleStartGame} className="w-full sm:w-auto bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black h-14 px-10 rounded-2xl shadow-xl text-base sm:text-lg">
              Begin Narrative
            </Button>
          </div>
        )}

        {gameState === "loading" && (
          <div className="flex flex-col items-center justify-center gap-4 text-center flex-1">
            <Loader2 className="animate-spin text-primary h-12 w-12 sm:h-16 sm:w-16" />
            <p className="text-muted-foreground animate-pulse font-black uppercase tracking-wider text-xs sm:text-base">Forging original beginning...</p>
          </div>
        )}

        {(gameState === "playing" || gameState === "scoring" || gameState === "finished") && (
          <div className="w-full flex-1 text-left flex flex-col gap-4 sm:gap-5 min-h-0">
            {/* Crisp Telemetry Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/30 bg-card/60 backdrop-blur-md px-4 py-3 shadow-sm shrink-0">
              <div className="flex items-center gap-2.5">
                <Badge variant="secondary" className="font-black uppercase text-xs px-2.5 py-0.5">{genre}</Badge>
                <span className="text-xs sm:text-sm font-bold text-muted-foreground">
                  {storyChain.length} {storyChain.length === 1 ? "turn" : "turns"}
                </span>
              </div>
              {gameState === 'playing' && (
                <div className="flex items-center gap-3 flex-1 min-w-[180px] max-w-md ml-auto">
                  <Timer className="text-primary h-5 w-5 shrink-0" />
                  <Progress value={(timeLeft / GAME_TIME_SECONDS) * 100} className="flex-grow h-2.5 rounded-full" />
                  <span className="font-mono font-black text-sm sm:text-base shrink-0">{Math.floor(timeLeft / 60)}:{('0' + (timeLeft % 60)).slice(-2)}</span>
                </div>
              )}
            </div>

            <div ref={storyContainerRef} className="flex-1 min-h-[220px] overflow-y-auto p-4 sm:p-6 bg-muted/20 backdrop-blur-sm rounded-3xl border border-primary/15 space-y-3.5 shadow-inner custom-scrollbar">
              {storyChain.map((turn, index) => (
                <div key={index} className={cn("flex items-start gap-2.5", {"justify-end": turn.player === 'Human'})}>
                  {turn.player === 'AI' && (
                    <div className="flex-shrink-0 rounded-full bg-primary/20 text-primary flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 mt-1">
                      <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  )}
                  <div className={cn(
                    "max-w-[85%] sm:max-w-[75%] p-3.5 sm:p-4 rounded-2xl shadow-sm text-sm sm:text-base md:text-lg leading-relaxed break-words",
                    turn.player === 'AI' ? "bg-card text-foreground border border-border/40" : "bg-primary text-primary-foreground font-medium"
                  )}>
                    {turn.sentence}
                  </div>
                </div>
              ))}
              {isAiTurn && (
                <div className="flex items-start gap-2.5">
                  <div className="flex-shrink-0 rounded-full bg-primary/20 text-primary flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9">
                    <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <div className="p-3.5 rounded-2xl bg-card border border-border/40 flex items-center">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  </div>
                </div>
              )}
            </div>

            {(gameState === 'scoring' || gameState === 'finished') && (
              <div className="space-y-4 animate-in fade-in shrink-0">
                {gameState === 'scoring' && (
                  <div className="flex flex-col items-center gap-3 text-muted-foreground text-center py-4">
                    <Loader2 className="animate-spin text-primary h-8 w-8" />
                    <p className="font-black uppercase tracking-wider text-xs sm:text-sm">Running linguistic audit...</p>
                  </div>
                )}
                {gameState === 'finished' && score && (
                  <Alert className="border-2 rounded-3xl shadow-xl bg-primary/10 border-primary/30 p-5 sm:p-6">
                    <CheckCircle className="text-primary h-5 w-5 sm:h-6 sm:w-6" />
                    <AlertTitle className="font-black uppercase tracking-tight text-base sm:text-xl mb-2">Narrative Debriefing</AlertTitle>
                    <AlertDescription className="space-y-2 text-sm sm:text-base">
                      <div className="flex items-center gap-3">
                        <p className="font-bold text-muted-foreground">Grammar Integrity:</p>
                        <p className="font-black text-2xl sm:text-3xl text-primary">{score.score}%</p>
                      </div>
                      <p className="italic text-foreground/85">&quot;{score.feedback}&quot;</p>
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}

            {gameState === 'playing' && (
              <div className="flex gap-2 sm:gap-3 items-end shrink-0">
                <Textarea
                  value={userSentence}
                  onChange={(e) => setUserSentence(e.target.value)}
                  placeholder="Write the next sentence..."
                  className="flex-grow bg-card/80 border-2 focus-visible:ring-primary rounded-2xl p-3.5 min-h-[54px] sm:min-h-[64px] text-sm sm:text-base"
                  disabled={isAiTurn}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleAddSentence();
                    }
                  }}
                />
                <Button
                  onClick={handleAddSentence}
                  disabled={isAiTurn || !userSentence.trim()}
                  className="h-12 sm:h-14 w-12 sm:w-14 rounded-2xl shrink-0 shadow-lg"
                >
                  <Send className="h-5 w-5" />
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 bg-card/60 backdrop-blur-md w-full shrink-0">
        <Button variant="outline" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
          <Link href="/games">Back to Library</Link>
        </Button>
        {gameState !== 'idle' && gameState !== 'instructions' && (
          <Button variant="secondary" onClick={() => setGameState('idle')} className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
            <Repeat className="mr-2 h-4 w-4" />Reset Story
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
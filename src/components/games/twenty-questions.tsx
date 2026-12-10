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
import { Input } from "../ui/input";
import { startTwentyQuestions } from "@/ai/flows/start-twenty-questions";
import { guessTwentyQuestions } from "@/ai/flows/guess-twenty-questions";
import { Loader2, Sparkles, Send, HelpCircle, Repeat, Lightbulb, Key, Shuffle, Maximize, Minimize } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/lib/types";
import Link from "next/link";

type GameState = "idle" | "loading" | "playing" | "finished" | "instructions";
type Question = {
  question: string;
  answer: "Yes" | "No" | "Maybe" | "I don't know";
  comment?: string | null;
};

const MAX_QUESTIONS = 20;

export function TwentyQuestions({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [difficulty, setDifficulty] = React.useState<"easy" | "medium" | "hard">("easy");
  const [secretObject, setSecretObject] = React.useState<string | null>(null);
  const [usedObjects, setUsedObjects] = React.useState<string[]>([]);
  const [initialClue, setInitialClue] = React.useState<string | null>(null);
  const [questionHistory, setQuestionHistory] = React.useState<Question[]>([]);
  const [userQuestion, setUserQuestion] = React.useState("");
  const [isAiThinking, setIsAiThinking] = React.useState(false);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const { toast } = useToast();
  const game = getGameBySlug(slug);
  const chatContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  React.useEffect(() => {
    if (chatContainerRef.current) {
        chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [questionHistory, isAiThinking]);


  if (!game) return <div>Game not found</div>;

  const handleStartGame = async () => {
    setGameState("loading");
    setSecretObject(null);
    setInitialClue(null);
    setQuestionHistory([]);
    setUserQuestion("");
    try {
      const result = await startTwentyQuestions({ difficulty, usedObjects });
      setSecretObject(result.secretObject);
      setInitialClue(result.initialClue);
      setUsedObjects(prev => [...prev, result.secretObject]);
      setGameState("playing");
    } catch (error) {
      console.error("Failed to start game:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not start a new game. Please try again.",
      });
      setGameState("idle");
    }
  };

  const handleAskQuestion = async () => {
    if (!userQuestion.trim() || isAiThinking || !secretObject) return;
    if (questionHistory.length >= MAX_QUESTIONS) {
        toast({ title: "Game Over", description: "You've used all 20 questions!" });
        setGameState("finished");
        return;
    }
    
    const currentQuestion = userQuestion;
    setIsAiThinking(true);
    setUserQuestion("");

    try {
        const result = await guessTwentyQuestions({
            secretObject,
            questionHistory: questionHistory.map(h => ({question: h.question, answer: h.answer})),
            userQuestion: currentQuestion,
        });
        setQuestionHistory(prev => [...prev, { question: currentQuestion, ...result }]);
    } catch(e) {
        toast({ variant: "destructive", title: "Error", description: "The AI seems to be stumped. Try asking again." });
    } finally {
        setIsAiThinking(false);
    }
  };
  
  const handleFinalGuess = () => {
      const guess = userQuestion.trim().toLowerCase();
      const secret = secretObject?.toLowerCase();
      if (!guess) {
          toast({ variant: "destructive", title: "Empty Guess", description: `Please type your guess in the box.`});
          return;
      };

      if (guess === secret) {
          toast({ title: "You got it!", description: `The secret object was "${secretObject}". Starting next round...`, className: "bg-green-200 dark:bg-green-800" });
          setTimeout(() => {
            handleStartGame();
          }, 1500);
      } else {
          toast({ variant: "destructive", title: "Not quite!", description: `Your guess of "${userQuestion}" was incorrect.`});
          setGameState("finished");
      }
  }


  const Icon = game.icon;

  const renderContent = () => {
    switch (gameState) {
      case "idle":
        return (
            <div className="w-full flex-1 flex flex-col items-center justify-center">
                <div className="w-full flex flex-col items-center justify-center gap-6 text-center p-6 sm:p-10 lg:p-14 rounded-3xl bg-gradient-to-br from-purple-500/10 via-card/60 to-indigo-500/10 border border-primary/20 shadow-xl backdrop-blur-md">
                    <p className={cn("text-muted-foreground font-medium max-w-2xl", isFullscreen ? "text-2xl sm:text-3xl lg:text-4xl" : "text-base sm:text-xl lg:text-2xl")}>
                        I&apos;m thinking of an object. Can you guess it?
                    </p>
                    <Button onClick={() => setGameState('instructions')} size={isFullscreen ? "lg" : "default"} className={cn("bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white font-black rounded-2xl shadow-xl transition-all hover:scale-[1.02]", isFullscreen ? "h-16 sm:h-20 px-10 sm:px-16 text-xl sm:text-3xl rounded-3xl" : "h-12 sm:h-14 px-8 sm:px-12 text-base sm:text-lg")}>
                        <Sparkles className={cn("mr-2", isFullscreen ? "h-8 w-8 sm:h-10 sm:w-10" : "h-5 w-5")} />
                        Start Game
                    </Button>
                </div>
            </div>
        );
      case "instructions":
        return (
             <div className={cn(
                 "w-full flex flex-col items-center justify-center gap-6 text-center bg-muted/30 backdrop-blur-md rounded-3xl border border-primary/20 shadow-xl",
                 isFullscreen ? "p-8 sm:p-12 lg:p-16" : "p-6 sm:p-10"
             )}>
                <h3 className={cn("font-black uppercase tracking-wider text-center text-primary", isFullscreen ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl")}>How to Play</h3>
                <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-4 w-full text-left font-medium", isFullscreen ? "text-xl sm:text-2xl" : "text-sm sm:text-base")}>
                    <div className="p-4 rounded-2xl bg-card/60 border border-border/30">1. The AI will think of a secret object and give you a clue about its category.</div>
                    <div className="p-4 rounded-2xl bg-card/60 border border-border/30">2. You can ask up to {MAX_QUESTIONS} &quot;yes&quot; or &quot;no&quot; questions to try and figure it out.</div>
                    <div className="p-4 rounded-2xl bg-card/60 border border-border/30">3. Type your question in the box and click Ask Question (<HelpCircle className="inline h-4 w-4"/>).</div>
                    <div className="p-4 rounded-2xl bg-card/60 border border-border/30">4. When you think you know the answer, type your guess and click Guess Object (<Key className="inline h-4 w-4"/>)!</div>
                </div>
                <div className={cn("w-full max-w-sm space-y-2 self-center mt-2", isFullscreen && "max-w-md")}>
                    <label className={cn("font-bold uppercase tracking-wider text-xs sm:text-sm text-muted-foreground block", isFullscreen && "text-base sm:text-lg")}>Select Difficulty</label>
                     <Select value={difficulty} onValueChange={(v) => setDifficulty(v as any)}>
                        <SelectTrigger className={cn("rounded-xl bg-card/70", isFullscreen && "h-14 sm:h-16 text-lg sm:text-xl")}><SelectValue/></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="easy">Easy</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="hard">Hard</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <Button onClick={handleStartGame} size="lg" className={cn("mt-2 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white font-black rounded-2xl shadow-xl transition-all hover:scale-[1.02]", isFullscreen ? "h-16 sm:h-20 px-12 sm:px-16 text-xl sm:text-3xl rounded-3xl" : "h-12 sm:h-14 px-10 text-base sm:text-lg")}>Initialize</Button>
            </div>
        );
      case "loading":
        return (
            <div className="flex flex-col items-center justify-center gap-6 flex-1">
                <Loader2 className={cn("animate-spin text-primary", isFullscreen ? "h-20 w-20 sm:h-24 sm:w-24" : "h-12 w-12 sm:h-16 sm:w-16")} />
                <p className={cn("text-muted-foreground animate-pulse font-medium", isFullscreen ? "text-2xl sm:text-3xl" : "text-base sm:text-xl")}>Thinking of a secret object...</p>
            </div>
        );
      case "playing":
        const remainingQuestions = MAX_QUESTIONS - questionHistory.length;
        const progressPercent = (questionHistory.length / MAX_QUESTIONS) * 100;

        return (
          <div className="w-full flex-1 min-h-0 text-left flex flex-col lg:grid lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
            {/* Desktop Left Sidebar / Mobile Top Status Banner */}
            <div className="lg:col-span-4 flex flex-col gap-3 sm:gap-4">
              {/* Clue Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-card/70 to-primary/10 backdrop-blur-md border border-primary/25 shadow-lg">
                <div className="flex items-center gap-2.5 mb-1.5">
                  <Lightbulb className="text-amber-400 h-5 w-5 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground">Category Clue</span>
                </div>
                <p className={cn("font-black uppercase tracking-wide text-primary leading-snug break-words", isFullscreen ? "text-xl sm:text-2xl" : "text-base sm:text-xl")}>
                  {initialClue || "Mystery Object"}
                </p>
              </div>

              {/* Question Meter Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-card/70 backdrop-blur-md border border-border/40 shadow-sm flex flex-col gap-2.5">
                <div className="flex justify-between items-center text-xs font-bold">
                  <span className="text-muted-foreground uppercase tracking-wider text-[11px] sm:text-xs">Questions Used</span>
                  <Badge variant={remainingQuestions <= 5 ? "destructive" : "secondary"} className="font-mono font-bold text-xs sm:text-sm">
                    {questionHistory.length} / {MAX_QUESTIONS}
                  </Badge>
                </div>
                <div className="w-full bg-muted h-2.5 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full transition-all duration-300 rounded-full",
                      remainingQuestions <= 5 ? "bg-rose-500" : "bg-primary"
                    )}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground font-medium">
                  {remainingQuestions > 0
                    ? `${remainingQuestions} question${remainingQuestions > 1 ? "s" : ""} remaining`
                    : "No questions left! Make your final guess now."}
                </p>
              </div>

              {/* Helpful Tips (Desktop only) */}
              <div className="hidden lg:flex flex-col gap-2.5 p-5 rounded-2xl bg-muted/30 backdrop-blur-md border border-border/30 text-xs sm:text-sm text-muted-foreground flex-1">
                <p className="font-bold text-foreground uppercase tracking-wider text-xs">Deduction Strategies:</p>
                <ul className="space-y-1.5 text-xs sm:text-sm list-disc list-inside">
                  <li>Is it alive or man-made?</li>
                  <li>Is it bigger than a microwave?</li>
                  <li>Can it be found in a home?</li>
                  <li>Is it used every day?</li>
                </ul>
              </div>
            </div>

            {/* Right Chat & Interaction Console */}
            <div className="lg:col-span-8 flex flex-col gap-3 min-h-0 flex-1">
              {/* Chat Conversation Thread */}
              <div
                ref={chatContainerRef}
                className={cn(
                  "flex-1 min-h-[260px] overflow-y-auto p-4 sm:p-6 rounded-2xl bg-muted/20 backdrop-blur-md border border-border/30 space-y-4 scroll-smooth",
                  isFullscreen ? "h-full" : "h-[42vh] sm:h-[50vh] lg:h-full"
                )}
              >
                {questionHistory.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
                    <Sparkles className="w-10 h-10 text-primary/50 mb-3" />
                    <p className={cn("font-semibold", isFullscreen ? "text-lg sm:text-xl" : "text-sm sm:text-base")}>
                      Ask your first Yes/No question below to narrow down the secret object!
                    </p>
                  </div>
                )}

                {questionHistory.map((q, i) => (
                  <div key={i} className="space-y-2.5">
                    {/* User Question Bubble */}
                    <div className="flex justify-end">
                      <div className={cn("bg-primary text-primary-foreground px-4 py-3 rounded-2xl rounded-tr-sm max-w-[85%] lg:max-w-[75%] shadow-md font-medium break-words", isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm md:text-base")}>
                        {q.question}
                      </div>
                    </div>

                    {/* AI Answer Bubble */}
                    <div className="flex justify-start">
                      <div
                        className={cn(
                          "px-4 py-3 rounded-2xl rounded-tl-sm max-w-[85%] lg:max-w-[75%] shadow-md text-white break-words",
                          isFullscreen ? "text-base sm:text-lg" : "text-xs sm:text-sm md:text-base",
                          q.answer === "Yes"
                            ? "bg-emerald-600"
                            : q.answer === "No"
                            ? "bg-rose-600"
                            : "bg-slate-600"
                        )}
                      >
                        <strong className={cn("font-black block uppercase tracking-wider", isFullscreen ? "text-lg sm:text-xl" : "text-sm sm:text-base")}>
                          {q.answer}
                        </strong>
                        {q.comment && (
                          <span className="block italic mt-1 text-xs sm:text-sm opacity-90">
                            {q.comment}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {isAiThinking && (
                  <div className="flex justify-start p-2">
                    <div className="flex items-center gap-2 bg-muted px-4 py-2.5 rounded-2xl text-xs sm:text-sm text-muted-foreground animate-pulse">
                      <Loader2 className="animate-spin text-primary h-4 w-4" />
                      <span>AI is pondering your question...</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Interactive Question / Guess Toolbar */}
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-border/20 shrink-0">
                <div className="flex-1 relative min-w-0">
                  <Input 
                    value={userQuestion}
                    onChange={(e) => setUserQuestion(e.target.value)}
                    placeholder="Type a yes/no question or your object guess..."
                    className={cn("rounded-xl pr-3", isFullscreen ? "h-12 sm:h-14 text-base sm:text-lg" : "h-11 sm:h-12 text-xs sm:text-sm")}
                    disabled={isAiThinking}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleAskQuestion();
                      }
                    }}
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    onClick={handleAskQuestion}
                    disabled={isAiThinking || !userQuestion.trim()}
                    className={cn("flex-1 sm:flex-none px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold bg-primary text-primary-foreground shadow-sm flex items-center justify-center gap-1.5", isFullscreen ? "h-12 sm:h-14" : "h-11 sm:h-12")}
                    title="Ask a Yes/No question"
                  >
                    <Send className="h-4 w-4" />
                    <span>Ask Question</span>
                  </Button>

                  <Button
                    onClick={handleFinalGuess}
                    disabled={isAiThinking || !userQuestion.trim()}
                    variant="secondary"
                    className={cn("flex-1 sm:flex-none px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-black bg-amber-500 hover:bg-amber-600 text-white shadow-md flex items-center justify-center gap-1.5", isFullscreen ? "h-12 sm:h-14" : "h-11 sm:h-12")}
                    title="Guess the secret object"
                  >
                    <Key className="h-4 w-4" />
                    <span>Guess Object</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      case "finished":
        return (
             <div className="flex flex-col items-center justify-center gap-8 w-full flex-1 animate-in zoom-in duration-500">
                 <div className="w-full p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-rose-500/10 via-card/70 to-indigo-500/10 border border-primary/25 shadow-xl backdrop-blur-md flex flex-col items-center gap-6 text-center">
                     <h3 className={cn("font-black uppercase tracking-tighter text-destructive", isFullscreen ? "text-4xl sm:text-6xl" : "text-3xl sm:text-4xl")}>Game Over!</h3>
                     <div className={cn("w-full rounded-3xl bg-muted/30 border-2 border-primary/20 shadow-inner text-center", isFullscreen ? "p-10 sm:p-14" : "p-6 sm:p-8")}>
                        <p className={cn("text-muted-foreground uppercase tracking-widest font-black mb-3", isFullscreen ? "text-xl sm:text-2xl" : "text-xs sm:text-sm")}>The secret object was:</p>
                        <strong className={cn("text-primary font-black uppercase italic break-words", isFullscreen ? "text-4xl sm:text-6xl lg:text-7xl" : "text-3xl sm:text-5xl")}>{secretObject}</strong>
                     </div>
                     <Button onClick={handleStartGame} size="lg" className={cn("bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white font-black shadow-xl rounded-2xl px-10", isFullscreen ? "h-16 sm:h-20 px-12 text-xl sm:text-3xl rounded-3xl" : "h-12 sm:h-14 text-base sm:text-lg")}>
                        <Repeat className={cn("mr-3", isFullscreen ? "h-8 w-8" : "h-5 w-5")} />
                        Try Again
                    </Button>
                 </div>
             </div>
        );
      default:
        return null;
    }
  };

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
            <Badge variant="outline" className="text-xs sm:text-sm px-3 py-0.5">{difficulty.toUpperCase()}</Badge>
        </div>
      </CardHeader>

      <CardContent className={cn(
        "flex-1 min-h-0 flex flex-col px-4 sm:px-8 lg:px-12 py-4 sm:py-6 w-full overflow-y-auto overflow-x-hidden",
        gameState === "playing" ? "items-stretch justify-start" : "items-center justify-center"
      )}>
        {renderContent()}
      </CardContent>

      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 w-full shrink-0 bg-card/40 backdrop-blur-md">
        <Button variant="outline" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
            <Link href="/games">Abort Game</Link>
        </Button>
        {gameState === 'playing' && (
          <Button variant="secondary" onClick={handleStartGame} disabled={isAiThinking} className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
            <Shuffle className="mr-2 h-4 w-4" />
            Skip Object
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

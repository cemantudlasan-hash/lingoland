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
import { Eye, EyeOff, Pencil, Save, Sparkles, Maximize, Minimize, HelpCircle } from "lucide-react";
import Link from "next/link";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";

type GameState = "idle" | "instructions" | "playing" | "editing";

type QuizItem = {
  question: string;
  answers: { text: string; points: number }[];
};

const initialQuiz: QuizItem = {
  question: "Name an anime movie",
  answers: [
    { text: "My Hero Academia", points: 10 },
    { text: "Jujutsu Kaisen", points: 7 },
    { text: "Demon Slayer", points: 5 },
    { text: "Bleach", points: 3 },
    { text: "Reincarnated as a Slime", points: 2 },
  ],
};

const answerColors = [
    { bg: 'bg-green-500', text: 'text-white', pointsText: 'text-green-500' },
    { bg: 'bg-yellow-400', text: 'text-black', pointsText: 'text-yellow-400' },
    { bg: 'bg-red-500', text: 'text-white', pointsText: 'text-red-500' },
    { bg: 'bg-pink-400', text: 'text-white', pointsText: 'text-pink-500' },
    { bg: 'bg-purple-500', text: 'text-white', pointsText: 'text-purple-500' },
]


export function Top5Quiz({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [quizData, setQuizData] = React.useState<QuizItem>(initialQuiz);
  const [answersVisible, setAnswersVisible] = React.useState<boolean[]>(Array(5).fill(false));
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  
  const game = getGameBySlug(slug);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  if (!game) return <div>Game not found</div>;

  const handleToggleAnswer = (index: number) => {
    const newAnswersVisible = [...answersVisible];
    newAnswersVisible[index] = !newAnswersVisible[index];
    setAnswersVisible(newAnswersVisible);
  };
  
  const handleQuizItemChange = (index: number, value: string) => {
    const newAnswers = [...quizData.answers];
    newAnswers[index].text = value;
    setQuizData({...quizData, answers: newAnswers});
  }

  const handleQuestionChange = (value: string) => {
    setQuizData({...quizData, question: value});
  }
  
  const handleSaveChanges = () => {
      setGameState("playing");
      setAnswersVisible(Array(5).fill(false));
  }

  const Icon = game.icon;

  const renderContent = () => {
    switch (gameState) {
      case "idle":
      case "instructions":
        const isInstructions = gameState === 'instructions';
        return (
          <div className="w-full flex-1 flex flex-col items-center justify-center">
            {isInstructions ? (
              <div className="w-full flex-1 flex flex-col items-center justify-center gap-6 text-center bg-muted/30 backdrop-blur-md rounded-3xl border border-primary/20 shadow-inner p-6 sm:p-10 lg:p-14">
                <h3 className={cn("font-black uppercase tracking-widest", isFullscreen ? "text-3xl sm:text-5xl" : "text-2xl sm:text-4xl")}>HOW TO PLAY:</h3>
                <div className={cn("grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 w-full text-left font-bold", isFullscreen ? "text-lg sm:text-2xl" : "text-base sm:text-xl")}>
                  <div className="p-5 sm:p-6 rounded-2xl bg-card/70 border border-border/30 shadow-sm space-y-2">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary/15 text-primary font-black text-base">1</span>
                    <p>Each question has multiple secret answers.</p>
                  </div>
                  <div className="p-5 sm:p-6 rounded-2xl bg-card/70 border border-border/30 shadow-sm space-y-2">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary/15 text-primary font-black text-base">2</span>
                    <p>Brainstorm and submit <span className="text-primary underline">ONE</span> guess.</p>
                  </div>
                  <div className="p-5 sm:p-6 rounded-2xl bg-card/70 border border-border/30 shadow-sm space-y-2">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary/15 text-primary font-black text-base">3</span>
                    <p>If your guess is in the &quot;Top 5&quot;, you earn massive points!</p>
                  </div>
                </div>
                <Button onClick={() => setGameState('playing')} size="lg" className={cn("mt-4 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-xl rounded-2xl h-12 sm:h-14 px-10 text-base sm:text-xl", isFullscreen && "h-16 sm:h-20 px-14 text-xl sm:text-2xl")}>Initialize</Button>
              </div>
            ) : (
              <div className="w-full flex-1 flex flex-col items-center justify-center gap-6 text-center p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-muted/40 via-card/60 to-primary/5 border border-primary/20 shadow-inner">
                <div className="space-y-2">
                  <p className="text-xs font-black uppercase tracking-widest text-primary">Survey Showdown</p>
                  <p className={cn("text-muted-foreground font-medium", isFullscreen ? "text-xl sm:text-3xl" : "text-base sm:text-xl")}>Ready to climb the rankings?</p>
                </div>
                <Button onClick={() => setGameState('instructions')} size="lg" className={cn("bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-xl rounded-2xl h-12 sm:h-14 px-10 text-base sm:text-lg hover:scale-[1.02] transition-transform", isFullscreen && "h-16 sm:h-20 px-14 text-xl sm:text-2xl")}>
                  <Sparkles className={cn("mr-2 h-5 w-5", isFullscreen && "h-7 w-7")} /> Initialize
                </Button>
              </div>
            )}
          </div>
        );
      case "playing":
      case "editing":
        const totalPointsRevealed = quizData.answers.reduce(
          (sum, item, idx) => (answersVisible[idx] ? sum + item.points : sum),
          0
        );
        const allRevealed = answersVisible.every(Boolean);

        return (
          <div className="w-full flex-1 flex flex-col justify-between gap-4 sm:gap-6">
            {/* Top Action & Session Score Telemetry Strip */}
            <div className="flex flex-wrap justify-between items-center gap-3 p-3 sm:p-4 rounded-2xl bg-muted/40 backdrop-blur-sm border border-primary/20 w-full">
                <div className="flex items-center gap-2 sm:gap-3">
                  <Badge variant="outline" className="px-3 py-1.5 font-bold text-xs sm:text-sm bg-primary/10 border-primary/30 text-primary">
                    Revealed Points: <span className="font-mono font-black ml-1.5 text-sm sm:text-lg">{totalPointsRevealed} pts</span>
                  </Badge>
                  {gameState === 'playing' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-9 px-3 text-xs sm:text-sm text-muted-foreground hover:text-foreground rounded-xl"
                      onClick={() => setAnswersVisible(Array(5).fill(!allRevealed))}
                    >
                      {allRevealed ? <EyeOff className="w-4 h-4 mr-1.5" /> : <Eye className="w-4 h-4 mr-1.5" />}
                      <span className="hidden sm:inline font-semibold">{allRevealed ? "Hide All" : "Reveal All"}</span>
                    </Button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                    {gameState === 'editing' ? (
                        <Button onClick={handleSaveChanges} className="bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow-lg rounded-xl h-9 sm:h-11 px-4 sm:px-6 text-xs sm:text-sm">
                            <Save className="mr-1.5 h-4 w-4" /> Commit Data
                        </Button>
                    ) : (
                        <Button variant="secondary" onClick={() => setGameState('editing')} className="font-bold rounded-xl h-9 sm:h-11 px-4 sm:px-5 text-xs sm:text-sm">
                            <Pencil className="mr-1.5 h-4 w-4" /> Edit Quiz
                        </Button>
                    )}
                </div>
            </div>
            
            {/* Question Display Billboard */}
            <div className={cn(
                "w-full bg-gradient-to-r from-primary/10 via-card/80 to-indigo-500/10 backdrop-blur-md border-2 border-primary/35 rounded-2xl sm:rounded-3xl flex items-center justify-center p-5 sm:p-8 shadow-xl",
                isFullscreen ? "min-h-[140px] sm:min-h-[170px] p-8 sm:p-12" : "min-h-[96px] sm:min-h-[130px]"
            )}>
                {gameState === 'editing' ? (
                    <Input 
                        value={quizData.question}
                        onChange={(e) => handleQuestionChange(e.target.value)}
                        className="font-black text-center bg-transparent border-none focus-visible:ring-0 text-xl sm:text-3xl md:text-4xl lg:text-5xl text-foreground uppercase italic tracking-wide w-full"
                    />
                ) : (
                    <h2 className="font-black text-center leading-snug uppercase italic tracking-wide text-xl sm:text-3xl md:text-4xl lg:text-5xl text-foreground break-words">
                      {quizData.question}
                    </h2>
                )}
            </div>

            {/* Answers List (No Horizontal Overflows on Mobile, Full-height stretch on Desktop) */}
            <div className="w-full flex-1 flex flex-col justify-center gap-3 sm:gap-4">
                {quizData.answers.map((item, index) => (
                    <div key={index} className="flex items-center justify-between gap-2.5 sm:gap-4 group w-full flex-1 min-h-[3.25rem] sm:min-h-[4rem]">
                        <div className="flex items-center gap-2.5 sm:gap-4 flex-1 min-w-0 h-full">
                            {/* Rank Circle */}
                            <div className={cn(
                                "flex-shrink-0 rounded-full flex items-center justify-center font-black border-2 sm:border-4 shadow-md", 
                                answerColors[index].bg, answerColors[index].text,
                                "h-10 w-10 sm:h-14 sm:w-14 md:h-16 md:w-16 text-base sm:text-2xl md:text-3xl"
                            )}>
                                {index + 1}
                            </div>

                            {/* Answer Box */}
                            <div className={cn(
                                "flex-1 min-w-0 bg-card/80 backdrop-blur-sm border-2 border-foreground/20 rounded-xl sm:rounded-2xl flex items-center justify-center relative px-3 sm:px-6 shadow-md transition-all h-full min-h-[3.25rem] sm:min-h-[4rem]",
                                answersVisible[index] && "border-primary bg-primary/10 shadow-primary/15"
                            )}>
                                {gameState === 'editing' ? (
                                    <Input 
                                        value={item.text}
                                        onChange={(e) => handleQuizItemChange(index, e.target.value)}
                                        className="font-black text-center border-none focus-visible:ring-0 bg-transparent text-sm sm:text-xl md:text-2xl w-full"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                        <span className={cn(
                                            "font-black uppercase tracking-wide transition-all duration-300 truncate px-2", 
                                            "text-sm sm:text-xl md:text-2xl lg:text-3xl",
                                            answersVisible[index] ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
                                        )}>
                                            {item.text}
                                        </span>
                                        {!answersVisible[index] && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="absolute inset-0 w-full h-full flex items-center justify-center hover:bg-primary/5 rounded-xl sm:rounded-2xl transition-colors cursor-pointer group"
                                                onClick={() => handleToggleAnswer(index)}
                                                title="Click to reveal answer"
                                            >
                                                <Eye className="h-5 w-5 sm:h-7 sm:w-7 text-primary/40 group-hover:text-primary transition-colors"/>
                                                <span className="text-[11px] sm:text-sm font-bold uppercase text-muted-foreground ml-2 opacity-60 group-hover:opacity-100">Reveal</span>
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Points Indicator */}
                        <div className={cn(
                            "font-black tabular-nums transition-all duration-300 shrink-0 w-12 sm:w-16 md:w-24 text-right", 
                            "text-lg sm:text-2xl md:text-3xl lg:text-4xl",
                            answersVisible[index] ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2', 
                            answerColors[index].pointsText
                        )}>
                            +{item.points}
                        </div>
                    </div>
                ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <Card className={cn(
        "w-full flex-1 min-h-[calc(100dvh-4.5rem)] max-w-full flex flex-col justify-between overflow-y-auto overflow-x-hidden rounded-2xl md:rounded-3xl border border-primary/20 shadow-2xl bg-card/75 backdrop-blur-xl transition-all duration-300",
        isFullscreen && "fixed inset-0 z-50 min-h-screen h-screen rounded-none border-none max-w-none bg-background/95 backdrop-blur-2xl"
      )}>
        <CardHeader className="text-center px-4 sm:px-8 lg:px-12 pt-4 sm:pt-6 pb-3 shrink-0 border-b border-border/10 bg-gradient-to-b from-primary/5 to-transparent">
            {/* Top Utility Bar - Prevents mobile overlap */}
            <div className="flex items-center justify-between gap-2 w-full mb-2">
                <Badge variant="outline" className="text-[11px] sm:text-xs font-black uppercase tracking-wider px-3 py-1 bg-primary/10 border-primary/30 text-primary">
                    {game.level.toUpperCase()}
                </Badge>
                <div className="flex items-center gap-1 sm:gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 sm:h-9 px-2.5 gap-1.5 text-muted-foreground hover:text-foreground text-xs rounded-xl"
                        onClick={() => setGameState(gameState === 'instructions' ? 'idle' : 'instructions')}
                    >
                        <HelpCircle className="h-4 w-4" />
                        <span className="hidden sm:inline font-semibold">How to Play</span>
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 sm:h-9 px-2.5 gap-1.5 text-muted-foreground hover:text-foreground rounded-xl"
                        onClick={onToggleFullscreen}
                    >
                        {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                        <span className="text-[10px] font-bold uppercase hidden sm:inline">{isFullscreen ? 'Exit' : 'Full'}</span>
                    </Button>
                </div>
            </div>

            {!isFullscreen && gameState !== 'playing' && gameState !== 'editing' && (
                <div className="flex justify-center mb-2">
                    <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20 shadow-inner">
                        <Icon className="w-8 h-8 sm:w-12 sm:h-12 text-primary" />
                    </div>
                </div>
            )}
            <CardTitle className={cn("font-black tracking-tight uppercase", isFullscreen ? "text-2xl sm:text-4xl lg:text-5xl" : "text-xl sm:text-3xl lg:text-4xl")}>{game.title}</CardTitle>
            <CardDescription className={cn(
                "text-xs sm:text-sm md:text-base mx-auto mt-1",
                (gameState === 'playing' || gameState === 'editing') && "hidden sm:block"
            )}>{game.description}</CardDescription>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 lg:px-12 py-4 sm:py-6 w-full overflow-y-auto">
          {renderContent()}
        </CardContent>

        <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 bg-background/30 backdrop-blur-md w-full shrink-0">
             <Button variant="outline" asChild className="w-full sm:w-auto h-10 sm:h-11 px-6 rounded-xl font-bold">
                <Link href="/games">Back to Library</Link>
            </Button>
            {(gameState === 'playing' || gameState === 'editing') && (
                <Button variant="secondary" onClick={() => { setGameState('idle'); setAnswersVisible(Array(5).fill(false)); }} className="w-full sm:w-auto h-10 sm:h-11 px-6 rounded-xl font-bold">
                    Reset Session
                </Button>
            )}
        </CardFooter>
    </Card>
  );
}

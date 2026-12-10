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
  generateVocabExercise,
} from "@/ai/flows/generate-vocab-exercise";
import { Loader2, Sparkles, Repeat, Trophy, Maximize, Minimize, HelpCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/lib/types";
import Link from "next/link";

type GameState = "idle" | "loading" | "playing" | "finished" | "instructions" | "selecting_difficulty";

type CardData = {
  id: number;
  type: 'word' | 'definition';
  content: string;
  pairId: string;
};

const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

export function VocabularyMatchUp({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [cards, setCards] = React.useState<CardData[]>([]);
  const [flippedCards, setFlippedCards] = React.useState<number[]>([]);
  const [matchedPairs, setMatchedPairs] = React.useState<string[]>([]);
  const [difficulty, setDifficulty] = React.useState<SkillLevel | null>(null);
  const [usedWords, setUsedWords] = React.useState<string[]>([]);
  const [moves, setMoves] = React.useState(0);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const { toast } = useToast();
  const game = getGameBySlug(slug);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const handleStartGame = async (level: SkillLevel, size: number) => {
    setDifficulty(level);
    setGameState("loading");
    setMatchedPairs([]);
    setFlippedCards([]);
    setCards([]);
    setMoves(0);
    try {
      if (!game) return;
      const result = await generateVocabExercise({
        difficulty: level,
        count: size,
        usedWords: usedWords,
      });

      const newUsed = result.pairs.map(p => p.word);
      setUsedWords(prev => [...prev, ...newUsed]);

      const newCards: CardData[] = [];
      result.pairs.forEach((pair, index) => {
        newCards.push({ id: index * 2, type: 'word', content: pair.word, pairId: pair.word });
        newCards.push({ id: index * 2 + 1, type: 'definition', content: pair.definition, pairId: pair.word });
      });

      setCards(shuffleArray(newCards));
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

  React.useEffect(() => {
    if (flippedCards.length === 2) {
      setMoves(prev => prev + 1);
      const firstCard = cards.find(c => c.id === flippedCards[0]);
      const secondCard = cards.find(c => c.id === flippedCards[1]);

      if (firstCard && secondCard && firstCard.pairId === secondCard.pairId) {
        setMatchedPairs(prev => [...prev, firstCard.pairId]);
        setFlippedCards([]);
      } else {
        setTimeout(() => {
          setFlippedCards([]);
        }, 1000);
      }
    }
  }, [flippedCards, cards]);

  React.useEffect(() => {
    if (cards.length > 0 && matchedPairs.length === cards.length / 2) {
        setTimeout(() => {
             setGameState("finished");
        }, 500);
    }
  }, [matchedPairs, cards]);

  const handleCardClick = (cardId: number) => {
    const clickedCard = cards.find(c => c.id === cardId);
    if (!clickedCard) return;
    if (flippedCards.length < 2 && !flippedCards.includes(cardId) && !matchedPairs.includes(clickedCard.pairId)) {
      setFlippedCards(prev => [...prev, cardId]);
    }
  };
  
  const handlePlayAgain = () => {
      if(difficulty) {
          handleStartGame(difficulty, cards.length / 2);
      } else {
          setGameState("selecting_difficulty");
      }
  }

  if (!game) return <div>Game not found</div>;
  const Icon = game.icon;
  const totalPairs = cards.length / 2;
  const progressPercent = totalPairs > 0 ? Math.round((matchedPairs.length / totalPairs) * 100) : 0;

  return (
    <Card className={cn(
        "w-full flex-1 min-h-[calc(100dvh-4.5rem)] max-w-full flex flex-col justify-between overflow-y-auto overflow-x-hidden rounded-2xl md:rounded-3xl border border-primary/20 shadow-2xl bg-card/75 backdrop-blur-xl transition-all duration-300",
        isFullscreen && "fixed inset-0 z-50 min-h-screen h-screen rounded-none border-none max-w-none bg-background/95 backdrop-blur-2xl"
      )}>
      <CardHeader className="text-center px-4 sm:px-8 lg:px-12 pt-4 sm:pt-6 pb-3 shrink-0 border-b border-border/10 bg-gradient-to-b from-primary/5 to-transparent">
        {/* Top Utility Bar - Prevents mobile overlap */}
        <div className="flex items-center justify-between gap-2 w-full mb-2">
          <Badge variant="outline" className="text-[11px] sm:text-xs font-black uppercase tracking-wider px-3 py-1 bg-primary/10 border-primary/30 text-primary">
            {difficulty || game.level.toUpperCase()}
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

        {!isFullscreen && gameState !== "playing" && (
            <div className="flex justify-center mb-2">
                <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20 shadow-inner">
                  <Icon className="w-8 h-8 sm:w-12 sm:h-12 text-primary" />
                </div>
            </div>
        )}
        <CardTitle className={cn(
          "font-black tracking-tight uppercase bg-gradient-to-r from-foreground via-foreground to-primary bg-clip-text",
          isFullscreen ? "text-2xl sm:text-4xl lg:text-5xl" : "text-xl sm:text-3xl lg:text-4xl"
        )}>
          {game.title}
        </CardTitle>
        <CardDescription className={cn(
          "text-xs sm:text-sm md:text-base mx-auto mt-1",
          gameState === "playing" && "hidden sm:block"
        )}>
          {game.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 lg:px-12 py-4 sm:py-6 w-full overflow-y-auto">
        {gameState === "idle" && (
            <div className="w-full flex-1 flex flex-col items-center justify-center gap-6 text-center p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-muted/40 via-card/60 to-primary/5 border border-primary/20 shadow-inner">
                <div className="space-y-2">
                  <p className="text-xs font-black uppercase tracking-widest text-primary">Memory &amp; Vocabulary</p>
                  <p className="text-muted-foreground text-base sm:text-xl lg:text-2xl font-medium">Ready to test your memory and match every word with its definition?</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 w-full sm:w-auto">
                  <Button onClick={() => setGameState("instructions")} size="lg" className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-xl h-12 sm:h-14 px-8 text-base sm:text-lg rounded-2xl hover:scale-[1.02] transition-transform">
                      <Sparkles className="mr-2 h-5 w-5" /> How to Play &amp; Start
                  </Button>
                  <Button onClick={() => setGameState('selecting_difficulty')} variant="outline" size="lg" className="h-12 sm:h-14 px-8 text-base sm:text-lg rounded-2xl font-bold border-2 hover:border-primary/50">
                      Direct Select
                  </Button>
                </div>
            </div>
        )}

        {gameState === "instructions" && (
             <div className="w-full flex-1 flex flex-col items-center justify-center gap-6 text-center bg-muted/30 backdrop-blur-md rounded-3xl border border-primary/20 shadow-inner p-5 sm:p-8 lg:p-10">
                <h3 className="font-black uppercase tracking-tight text-xl sm:text-3xl">Mission Briefing / How to Play</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full text-left">
                    <div className="p-4 sm:p-5 rounded-2xl bg-card/70 border border-border/30 shadow-sm space-y-1.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary/15 text-primary font-black text-sm">1</span>
                      <p className="text-sm sm:text-base text-muted-foreground font-medium">Flip two cards to find matching pairs of words and definitions.</p>
                    </div>
                    <div className="p-4 sm:p-5 rounded-2xl bg-card/70 border border-border/30 shadow-sm space-y-1.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary/15 text-primary font-black text-sm">2</span>
                      <p className="text-sm sm:text-base text-muted-foreground font-medium">Successfully matched pairs remain revealed on the grid.</p>
                    </div>
                    <div className="p-4 sm:p-5 rounded-2xl bg-card/70 border border-border/30 shadow-sm space-y-1.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary/15 text-primary font-black text-sm">3</span>
                      <p className="text-sm sm:text-base text-muted-foreground font-medium">Clear the entire grid to complete the reconnaissance mission!</p>
                    </div>
                </div>
                <Button onClick={() => setGameState('selecting_difficulty')} size="lg" className="w-full sm:w-auto px-10 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black h-12 sm:h-14 text-base sm:text-lg rounded-2xl shadow-lg">
                  Choose Level
                </Button>
            </div>
        )}

        {gameState === "selecting_difficulty" && (
             <div className="w-full flex-1 flex flex-col items-center justify-center gap-6 text-center py-4">
                <div className="space-y-1">
                  <p className="text-primary font-black uppercase tracking-widest text-xs sm:text-sm">Select Grid Size</p>
                  <h3 className="text-xl sm:text-3xl font-black tracking-tight">Choose Mission Level</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full">
                    <Button onClick={() => handleStartGame('beginner', 6)} variant="outline" className="flex flex-col items-center justify-center gap-2 h-28 sm:h-40 rounded-2xl border-2 border-border/50 bg-card/60 backdrop-blur-sm hover:border-primary hover:bg-primary/5 shadow-lg transition-all">
                      <span className="font-black uppercase text-lg sm:text-2xl text-foreground">Beginner</span>
                      <Badge variant="secondary" className="font-mono text-xs sm:text-sm">12 Cards (6 Pairs)</Badge>
                    </Button>
                    <Button onClick={() => handleStartGame('intermediate', 8)} variant="outline" className="flex flex-col items-center justify-center gap-2 h-28 sm:h-40 rounded-2xl border-2 border-border/50 bg-card/60 backdrop-blur-sm hover:border-primary hover:bg-primary/5 shadow-lg transition-all">
                      <span className="font-black uppercase text-lg sm:text-2xl text-foreground">Normal</span>
                      <Badge variant="secondary" className="font-mono text-xs sm:text-sm">16 Cards (8 Pairs)</Badge>
                    </Button>
                    <Button onClick={() => handleStartGame('advanced', 10)} variant="outline" className="flex flex-col items-center justify-center gap-2 h-28 sm:h-40 rounded-2xl border-2 border-border/50 bg-card/60 backdrop-blur-sm hover:border-primary hover:bg-primary/5 shadow-lg transition-all">
                      <span className="font-black uppercase text-lg sm:text-2xl text-foreground">Expert</span>
                      <Badge variant="secondary" className="font-mono text-xs sm:text-sm">20 Cards (10 Pairs)</Badge>
                    </Button>
                </div>
            </div>
        )}

        {gameState === "loading" && (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 py-12">
                <Loader2 className="animate-spin text-primary h-12 w-12 sm:h-16 sm:w-16" />
                <p className="text-muted-foreground animate-pulse font-black uppercase tracking-widest text-xs sm:text-base">Synchronizing neural tiles...</p>
            </div>
        )}

        {gameState === "playing" && (
            <div className="w-full flex-1 flex flex-col justify-between gap-4 sm:gap-6">
                {/* Crisp Telemetry Strip */}
                <div className="grid grid-cols-3 gap-2 sm:gap-4 w-full">
                    <div className="p-2.5 sm:p-4 rounded-2xl bg-muted/40 border border-primary/20 backdrop-blur-sm flex flex-col items-center justify-center shadow-sm">
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-muted-foreground">Intel Moves</span>
                      <span className="font-mono font-black text-lg sm:text-2xl text-primary">{moves}</span>
                    </div>
                    <div className="p-2.5 sm:p-4 rounded-2xl bg-muted/40 border border-primary/20 backdrop-blur-sm flex flex-col items-center justify-center shadow-sm">
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-muted-foreground">Signals Found</span>
                      <span className="font-mono font-black text-lg sm:text-2xl text-primary">{matchedPairs.length} / {totalPairs}</span>
                    </div>
                    <div className="p-2.5 sm:p-4 rounded-2xl bg-muted/40 border border-primary/20 backdrop-blur-sm flex flex-col items-center justify-center shadow-sm">
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-muted-foreground">Sync Rate</span>
                      <span className="font-mono font-black text-lg sm:text-2xl text-emerald-500">{progressPercent}%</span>
                    </div>
                </div>

                {/* Full-bleed Responsive Card Grid */}
                <div className={cn(
                  "grid gap-2.5 sm:gap-4 w-full flex-1 auto-rows-fr",
                  cards.length <= 12
                    ? "grid-cols-3 sm:grid-cols-4 lg:grid-cols-6"
                    : cards.length <= 16
                    ? "grid-cols-4 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8"
                    : "grid-cols-4 sm:grid-cols-5 lg:grid-cols-5 xl:grid-cols-5"
                )}>
                    {cards.map((card) => {
                        const isFlipped = flippedCards.includes(card.id) || matchedPairs.includes(card.pairId);
                        const isMatched = matchedPairs.includes(card.pairId);
                        return (
                            <div
                              key={card.id}
                              className="perspective-[1000px] w-full min-h-[96px] sm:min-h-[130px] lg:min-h-[150px] h-full"
                              onClick={() => handleCardClick(card.id)}
                            >
                                <div className={cn(
                                    "relative w-full h-full transform-style-preserve-3d transition-transform duration-500 rounded-xl sm:rounded-2xl cursor-pointer shadow-lg",
                                    isFlipped ? "rotate-y-180" : "hover:scale-[1.02]"
                                )}>
                                    <div className="absolute w-full h-full backface-hidden bg-gradient-to-br from-primary via-primary to-indigo-600 border-2 border-white/25 rounded-xl sm:rounded-2xl flex items-center justify-center text-primary-foreground text-3xl sm:text-4xl lg:text-5xl font-black shadow-inner">
                                      ?
                                    </div>
                                    <div className={cn(
                                      "absolute w-full h-full rotate-y-180 backface-hidden rounded-xl sm:rounded-2xl flex items-center justify-center p-2 sm:p-3.5 text-center overflow-hidden font-bold leading-snug break-words",
                                      "text-[11px] sm:text-sm md:text-base lg:text-lg",
                                      isMatched
                                        ? "bg-emerald-500/15 border-2 border-emerald-500/50 text-foreground"
                                        : "bg-card/95 border-2 border-primary/35 text-foreground"
                                    )}>
                                        <span className="line-clamp-4">{card.content}</span>
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        )}

        {gameState === "finished" && (
             <div className="w-full flex-1 flex flex-col items-center justify-center gap-5 sm:gap-6 animate-in zoom-in duration-300 text-center p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-amber-500/10 via-card/70 to-primary/10 border border-amber-400/30 shadow-2xl">
                <Trophy className="text-amber-400 drop-shadow-[0_0_25px_rgba(251,191,36,0.6)] h-20 w-20 sm:h-28 sm:w-28"/>
                <div className="space-y-2">
                    <h3 className="font-black uppercase tracking-tight text-2xl sm:text-4xl lg:text-5xl">Mission Success!</h3>
                    <p className="font-black text-primary uppercase text-base sm:text-2xl">Signal Unlocked in {moves} Moves</p>
                </div>
                <Button onClick={handlePlayAgain} size="lg" className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black h-12 sm:h-14 px-10 text-base sm:text-lg rounded-2xl shadow-xl hover:scale-[1.02] transition-transform">
                    <Repeat className="mr-2 h-5 w-5" />
                    Re-Engage
                </Button>
            </div>
        )}
      </CardContent>

      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 bg-background/30 backdrop-blur-md w-full shrink-0">
         <Button variant="outline" asChild className="w-full sm:w-auto h-10 sm:h-11 px-6 rounded-xl font-bold">
            <Link href="/games">Back to Library</Link>
        </Button>
        {gameState !== 'idle' && gameState !== 'instructions' && (
            <Button variant="secondary" onClick={() => setGameState('selecting_difficulty')} className="w-full sm:w-auto h-10 sm:h-11 px-6 rounded-xl font-bold">Abort Sequence</Button>
        )}
      </CardFooter>
      <style jsx>{`
        .transform-style-preserve-3d { transform-style: preserve-3d; }
        .perspective-1000 { perspective: 1000px; }
        .rotate-y-180 { transform: rotateY(180deg); }
        .backface-hidden { backface-visibility: hidden; }
      `}</style>
    </Card>
  );
}

'use client';

import * as React from 'react';
import { getGameBySlug } from '@/lib/games';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { generateWordMorph } from '@/ai/flows/generate-word-morph';
import type { GenerateWordMorphOutput } from '@/ai/flows/schemas/word-morph-schema';
import {
  Loader2,
  Sparkles,
  UserPlus,
  Trash2,
  Repeat,
  Check,
  X,
  Trophy,
  RotateCcw,
  Send,
  SkipForward,
  Maximize,
  Minimize,
  HelpCircle,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { Badge } from '../ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Progress } from '../ui/progress';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';

type GameState = 'setup' | 'loading' | 'playing' | 'answered' | 'finished' | 'instructions' | 'idle';
type Team = { name: string; score: number };

const TURN_TIME_SECONDS = 60;
const LOCAL_STORAGE_KEY = 'lingoland_word_morph_used_words';

export function WordMorph({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>('idle');
  const [teams, setTeams] = React.useState<Team[]>([
    { name: 'Team 1', score: 0 },
    { name: 'Team 2', score: 0 },
  ]);
  const [totalRounds, setTotalRounds] = React.useState(10);
  const [currentRound, setCurrentRound] = React.useState(0);
  const [currentTurn, setCurrentTurn] = React.useState(0);
  const [challenge, setChallenge] = React.useState<GenerateWordMorphOutput | null>(null);
  const [userGuess, setUserGuess] = React.useState('');
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [difficulty, setDifficulty] = React.useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [usedWords, setUsedWords] = React.useState<string[]>([]);
  const [timeLeft, setTimeLeft] = React.useState(TURN_TIME_SECONDS);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const timerRef = React.useRef<NodeJS.Timeout | null>(null);

  const { toast } = useToast();
  const game = getGameBySlug(slug);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (stored) setUsedWords(JSON.parse(stored));
    } catch (e) {
      console.error('Failed to load used words', e);
    }
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(usedWords));
    } catch (e) {
      console.error('Failed to save used words', e);
    }
  }, [usedWords]);

  const fetchNextChallenge = React.useCallback(async () => {
    setGameState('loading');
    setChallenge(null);
    setUserGuess('');
    setIsCorrect(null);
    setTimeLeft(TURN_TIME_SECONDS);

    try {
      const result = await generateWordMorph({
        difficulty,
        usedWords,
      });
      setChallenge(result);
      setUsedWords((prev) => [...prev, result.targetWord]);
      setGameState('playing');
    } catch (e) {
      console.error('Error generating challenge:', e);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not generate a new word morph.' });
      setGameState('setup');
    }
  }, [difficulty, usedWords, toast]);

  const handleStartGame = () => {
    if (teams.length < 1) {
      toast({ variant: 'destructive', title: 'Add at least one team' });
      return;
    }
    setTeams(teams.map((t) => ({ ...t, score: 0 })));
    setCurrentRound(1);
    setCurrentTurn(0);
    fetchNextChallenge();
  };

  const handleTimeUp = React.useCallback(() => {
    if (gameState !== 'playing') return;
    setIsCorrect(false);
    setGameState('answered');
  }, [gameState]);

  React.useEffect(() => {
    if (gameState === 'playing') {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            handleTimeUp();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, handleTimeUp]);

  const handleCheckAnswer = () => {
    if (!challenge || gameState !== 'playing' || !userGuess.trim()) return;
    
    const normalizedGuess = userGuess.trim().toLowerCase();
    const normalizedAnswer = challenge.targetWord.trim().toLowerCase();
    
    const correct = normalizedGuess === normalizedAnswer;
    setIsCorrect(correct);
    if (correct) {
      const newTeams = [...teams];
      newTeams[currentTurn].score += 1;
      setTeams(newTeams);
    }
    setGameState('answered');
  };

  const handleNextTurn = () => {
    if (currentRound >= totalRounds && currentTurn === teams.length - 1) {
      setGameState('finished');
      return;
    }

    const nextTurn = (currentTurn + 1) % teams.length;
    setCurrentTurn(nextTurn);
    if (nextTurn === 0) {
      setCurrentRound((prev) => prev + 1);
    }
    fetchNextChallenge();
  };

  const handleTeamNameChange = (index: number, newName: string) => {
    const newTeams = [...teams];
    newTeams[index].name = newName;
    setTeams(newTeams);
  };

  const addTeam = () => {
    if (teams.length < 4) {
      setTeams([...teams, { name: `Team ${teams.length + 1}`, score: 0 }]);
    }
  };

  const removeTeam = (index: number) => {
    if (teams.length > 1) {
      setTeams(teams.filter((_, i) => i !== index));
    }
  };

  const resetGame = () => {
    setGameState('setup');
    setUsedWords([]);
  };

  if (!game) return <div>Game not found</div>;
  const Icon = game.icon;

  const renderContent = () => {
    switch (gameState) {
      case 'setup':
        return (
          <div className="w-full flex-1 flex flex-col justify-between gap-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 w-full flex-1">
              {/* Settings Panel */}
              <div className="lg:col-span-6 flex flex-col justify-center gap-5 p-5 sm:p-7 rounded-3xl bg-muted/30 backdrop-blur-md border border-primary/20 shadow-lg">
                <h3 className="text-lg sm:text-2xl font-black uppercase tracking-tight">Match Configuration</h3>
                <div className="w-full space-y-2 text-left">
                  <label className="text-xs sm:text-sm font-black uppercase tracking-wider text-muted-foreground">Difficulty</label>
                  <Select value={difficulty} onValueChange={(v) => setDifficulty(v as 'beginner' | 'intermediate' | 'advanced')}>
                    <SelectTrigger className="h-11 sm:h-12 rounded-xl bg-card/80"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="w-full space-y-2 text-left">
                  <label className="text-xs sm:text-sm font-black uppercase tracking-wider text-muted-foreground">Rounds</label>
                  <Select value={String(totalRounds)} onValueChange={(v) => setTotalRounds(Number(v))}>
                    <SelectTrigger className="h-11 sm:h-12 rounded-xl bg-card/80"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10 Rounds</SelectItem>
                      <SelectItem value="15">15 Rounds</SelectItem>
                      <SelectItem value="20">20 Rounds</SelectItem>
                      <SelectItem value="30">30 Rounds</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Teams Roster Panel */}
              <div className="lg:col-span-6 flex flex-col justify-between gap-4 p-5 sm:p-7 rounded-3xl bg-muted/30 backdrop-blur-md border border-primary/20 shadow-lg">
                <div className="space-y-3 text-left">
                  <div className="flex items-center justify-between">
                    <h4 className="text-lg sm:text-2xl font-black uppercase tracking-tight">Teams</h4>
                    <Badge variant="outline" className="font-mono text-xs">{teams.length} / 4</Badge>
                  </div>
                  <div className="space-y-2.5">
                    {teams.map((team, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <Input
                          value={team.name}
                          onChange={(e) => handleTeamNameChange(index, e.target.value)}
                          className="h-11 rounded-xl bg-card/80 font-semibold"
                        />
                        <Button variant="ghost" size="icon" onClick={() => removeTeam(index)} disabled={teams.length <= 1} className="h-11 w-11 rounded-xl shrink-0">
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
                <Button variant="outline" onClick={addTeam} className="w-full h-11 rounded-xl font-bold border-dashed border-2" disabled={teams.length >= 4}>
                  <UserPlus className="mr-2 h-4 w-4" /> Add Team
                </Button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full">
              <Button onClick={() => setGameState('instructions')} variant="outline" className="flex-1 h-12 sm:h-14 rounded-2xl font-bold text-base">
                <HelpCircle className="mr-2 h-5 w-5" /> Rules
              </Button>
              <Button onClick={handleStartGame} className="flex-[2] h-12 sm:h-14 font-black uppercase text-base sm:text-lg rounded-2xl shadow-xl bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:scale-[1.01] transition-transform">
                Start Game
              </Button>
            </div>
          </div>
        );
      case 'instructions':
        return (
          <div className="w-full flex-1 flex flex-col items-center justify-center gap-6 text-center bg-muted/30 backdrop-blur-md rounded-3xl border border-primary/20 shadow-inner p-5 sm:p-8 lg:p-10">
            <h3 className={cn("font-black uppercase tracking-tight text-center", isFullscreen ? "text-2xl sm:text-4xl" : "text-xl sm:text-3xl")}>How to Play</h3>
            <div className={cn("grid grid-cols-1 md:grid-cols-3 gap-4 w-full text-left text-muted-foreground", isFullscreen ? "text-base sm:text-lg" : "text-sm sm:text-base")}>
              <div className="p-4 sm:p-5 rounded-2xl bg-card/70 border border-border/30 shadow-sm space-y-1.5">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary/15 text-primary font-black text-sm">1</span>
                <p>You will be given a <strong>Root Word</strong> and a <strong>Definition</strong>.</p>
              </div>
              <div className="p-4 sm:p-5 rounded-2xl bg-card/70 border border-border/30 shadow-sm space-y-1.5">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary/15 text-primary font-black text-sm">2</span>
                <p>Add an appropriate prefix or suffix to the root word to create the target word.</p>
              </div>
              <div className="p-4 sm:p-5 rounded-2xl bg-card/70 border border-border/30 shadow-sm space-y-1.5">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary/15 text-primary font-black text-sm">3</span>
                <p>Type your answer and submit before the timer expires to score points!</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto mt-2">
              <Button onClick={() => setGameState(challenge ? 'playing' : 'setup')} variant="outline" className="h-11 sm:h-12 px-6 rounded-xl font-bold">
                Back
              </Button>
              <Button onClick={handleStartGame} className="h-11 sm:h-12 px-10 rounded-xl font-black bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-lg">
                Begin Morphing
              </Button>
            </div>
          </div>
        );
      case 'loading':
        return (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 py-12">
            <Loader2 className="animate-spin text-primary h-12 w-12 sm:h-16 sm:w-16" />
            <p className="text-muted-foreground animate-pulse font-black uppercase tracking-widest text-xs sm:text-base">Synthesizing morphology challenges...</p>
          </div>
        );
      case 'playing':
      case 'answered':
        if (!challenge) return null;
        return (
          <div className="w-full flex-1 flex flex-col lg:grid lg:grid-cols-12 gap-5 lg:gap-8 items-stretch">
            {/* Main Stage (Desktop Left / Center) */}
            <div className="w-full lg:col-span-8 flex flex-col justify-between gap-4 sm:gap-5">
              {/* HUD Bar (Round, Turn, Time) */}
              <div className="space-y-2.5 w-full">
                <div className="w-full grid grid-cols-3 gap-2 sm:gap-4 text-center font-black uppercase tracking-wider text-xs sm:text-sm">
                  <div className="p-2.5 sm:p-4 bg-muted/40 backdrop-blur-sm rounded-2xl border border-primary/20 shadow-sm">
                    <p className="text-[10px] sm:text-xs text-muted-foreground">Round</p>
                    <p className="text-base sm:text-2xl font-black">{currentRound}/{totalRounds}</p>
                  </div>
                  <div className={cn("p-2.5 sm:p-4 rounded-2xl border-2 transition-all shadow-sm", gameState === 'playing' ? "border-primary bg-primary/10 shadow-primary/10" : "bg-muted/40 border-border/30")}>
                    <p className="text-[10px] sm:text-xs text-muted-foreground">Active Turn</p>
                    <p className="truncate text-base sm:text-2xl font-black text-primary">{teams[currentTurn].name}</p>
                  </div>
                  <div className="p-2.5 sm:p-4 bg-muted/40 backdrop-blur-sm rounded-2xl border border-primary/20 shadow-sm">
                    <p className="text-[10px] sm:text-xs text-muted-foreground">Time Left</p>
                    <p className={cn("font-mono text-base sm:text-2xl font-black", timeLeft <= 10 ? "text-rose-500 animate-pulse" : "text-amber-500")}>{timeLeft}s</p>
                  </div>
                </div>
                <Progress value={(timeLeft / TURN_TIME_SECONDS) * 100} className="w-full h-2.5 rounded-full" />
              </div>

              {/* Mobile Quick Team Score Strip */}
              <div className="flex lg:hidden items-center justify-center gap-2 flex-wrap w-full">
                {teams.map((t, idx) => (
                  <Badge
                    key={t.name}
                    variant={idx === currentTurn ? "default" : "outline"}
                    className={cn(
                      "text-xs px-3 py-1 font-bold transition-all",
                      idx === currentTurn ? "shadow-sm" : "opacity-75"
                    )}
                  >
                    <span>{t.name}:</span>
                    <span className="font-mono ml-1 font-black">{t.score} pts</span>
                  </Badge>
                ))}
              </div>

              {/* Morphology Target Root Word Pod */}
              <div className="flex-1 flex flex-col items-center justify-center gap-4 w-full p-5 sm:p-8 lg:p-10 rounded-3xl bg-gradient-to-br from-card/90 via-card/70 to-primary/5 border border-primary/25 shadow-2xl">
                <span className="font-bold text-muted-foreground uppercase tracking-widest text-xs sm:text-sm">
                  Morph This Root Word:
                </span>
                <div className={cn(
                  "font-black px-6 py-5 sm:px-12 sm:py-8 bg-background/70 backdrop-blur-sm rounded-2xl sm:rounded-3xl shadow-inner border-2 border-primary/30 uppercase italic text-primary text-center tracking-wide w-full break-words",
                  isFullscreen ? "text-4xl sm:text-6xl lg:text-7xl" : "text-3xl sm:text-5xl lg:text-6xl"
                )}>
                  {challenge.rootWord}
                </div>
                <div className="p-4 sm:p-5 rounded-2xl bg-muted/40 border border-primary/15 w-full text-center italic font-semibold text-sm sm:text-base lg:text-lg text-foreground/90">
                  &quot;{challenge.definition}&quot;
                </div>
              </div>

              {/* Input Action Zone or Answer Alert */}
              {gameState === 'playing' ? (
                <div className="flex flex-col items-center gap-2.5 w-full">
                  <div className="flex gap-2 sm:gap-3 w-full">
                    <Input 
                      value={userGuess}
                      onChange={(e) => setUserGuess(e.target.value)}
                      placeholder="Type morphed word..."
                      className="text-center font-black uppercase tracking-wider bg-card/90 border-2 h-12 sm:h-14 text-base sm:text-xl rounded-2xl flex-1 min-w-0"
                      onKeyDown={(e) => e.key === 'Enter' && handleCheckAnswer()}
                      autoFocus
                      spellCheck="false"
                    />
                    <Button onClick={handleCheckAnswer} className="shadow-lg h-12 sm:h-14 px-5 sm:px-8 rounded-2xl font-bold bg-primary text-primary-foreground transition-all hover:scale-105 active:scale-95 shrink-0">
                      <Send className="h-5 w-5" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Press Enter or tap Send to submit answer</p>
                </div>
              ) : (
                <div className="w-full flex flex-col items-center gap-3">
                  <Alert className={cn(
                    "text-center border-2 rounded-2xl shadow-lg animate-in fade-in zoom-in-95 duration-200 w-full",
                    isCorrect ? "bg-emerald-500/15 border-emerald-500/40 text-foreground" : "bg-rose-500/15 border-rose-500/40 text-foreground"
                  )}>
                    {isCorrect ? <Check className="h-5 w-5 text-emerald-500 mx-auto mb-1" /> : <X className="h-5 w-5 text-rose-500 mx-auto mb-1" />}
                    <AlertTitle className="font-black uppercase tracking-tight text-base sm:text-xl mb-1">
                      {isCorrect ? "MISSION SUCCESS! (+10 PTS)" : "DECODING ERROR!"}
                    </AlertTitle>
                    <AlertDescription className="text-xs sm:text-base">
                      <p className="mb-2">Target morphed word: <strong className="uppercase italic text-primary font-black ml-1">{challenge.targetWord}</strong></p>
                      <p className="opacity-80 border-t border-border/20 pt-2 text-xs sm:text-sm">
                        <strong>Rule:</strong> {challenge.morphType}. {challenge.explanation}
                      </p>
                    </AlertDescription>
                  </Alert>

                  <Button
                    onClick={handleNextTurn}
                    className="w-full h-12 sm:h-14 rounded-2xl font-black text-base sm:text-lg bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-lg transition-all hover:scale-[1.01] active:scale-95"
                  >
                    Continue to Next Turn ➔
                  </Button>
                </div>
              )}
            </div>

            {/* Desktop Teams Scoreboard Sidebar */}
            <div className="hidden lg:flex lg:col-span-4 flex-col justify-between gap-4 w-full p-5 sm:p-6 rounded-3xl bg-card/60 backdrop-blur-md border border-border/30 shadow-xl">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-border/20 pb-3">
                  <span className="font-black text-xs sm:text-sm uppercase tracking-wider text-muted-foreground">Live Team Standings</span>
                  <Trophy className="w-5 h-5 text-amber-500" />
                </div>

                <div className="flex flex-col gap-3">
                  {teams.map((t, idx) => (
                    <div
                      key={t.name}
                      className={cn(
                        "flex items-center justify-between p-3.5 sm:p-4 rounded-2xl border transition-all",
                        idx === currentTurn
                          ? "bg-primary/15 border-primary text-foreground font-black shadow-md"
                          : "bg-muted/30 border-border/20 text-muted-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xs font-mono font-bold w-5 shrink-0">{idx + 1}.</span>
                        <span className="text-sm sm:text-base font-bold truncate">{t.name}</span>
                        {idx === currentTurn && (
                          <Badge variant="outline" className="text-[10px] px-2 py-0.5 border-primary text-primary shrink-0">Active</Badge>
                        )}
                      </div>
                      <span className="font-mono text-base sm:text-lg font-black text-primary shrink-0 ml-2">{t.score} pts</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-border/20 text-xs text-muted-foreground">
                <p>Turn rotation occurs after every guess or timeout.</p>
              </div>
            </div>
          </div>
        );
      case 'finished':
        const sorted = [...teams].sort((a, b) => b.score - a.score);
        return (
          <div className="w-full flex-1 text-center flex flex-col items-center justify-center gap-5 sm:gap-6 animate-in zoom-in-95 duration-300 p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-amber-500/10 via-card/70 to-primary/10 border border-amber-400/30 shadow-2xl">
            <Trophy className="text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.5)] h-16 w-16 sm:h-24 sm:w-24" />
            <div className="space-y-1.5">
              <h2 className="font-black uppercase tracking-tight text-2xl sm:text-4xl lg:text-5xl">Game Complete!</h2>
              <p className="font-bold text-primary uppercase text-base sm:text-2xl">🎉 {sorted[0].name} is the Morph Master! 🎉</p>
            </div>
            <Card className="w-full p-5 sm:p-6 bg-card/70 backdrop-blur-sm rounded-2xl border border-border/30">
              <h3 className="font-bold uppercase tracking-wider text-muted-foreground mb-4 text-xs sm:text-sm">Final Score</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {sorted.map((team, idx) => (
                  <div key={team.name} className="flex justify-between items-center p-3 rounded-xl bg-muted/40 border border-border/20 font-bold text-sm sm:text-base">
                    <span>{idx + 1}. {team.name}</span>
                    <span className="text-primary font-mono font-black">{team.score} pts</span>
                  </div>
                ))}
              </div>
            </Card>
            <Button onClick={resetGame} className="h-12 sm:h-14 px-10 rounded-2xl bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black text-base sm:text-lg shadow-xl">
              <Repeat className="mr-2 h-5 w-5" />
              New Game
            </Button>
          </div>
        );
      default:
        return (
          <div className="w-full flex-1 flex flex-col items-center justify-center gap-6 text-center p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-muted/40 via-card/60 to-primary/5 border border-primary/20 shadow-inner">
            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-widest text-primary">Morphology Arena</p>
              <p className="text-muted-foreground text-base sm:text-xl lg:text-2xl font-medium">
                Transform words using prefixes and suffixes. Master English morphology!
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 w-full sm:w-auto">
              <Button onClick={() => setGameState('instructions')} variant="outline" className="h-12 sm:h-14 px-8 rounded-2xl font-bold text-base">
                <HelpCircle className="mr-2 h-5 w-5" /> How to Play
              </Button>
              <Button onClick={() => setGameState('setup')} className="h-12 sm:h-14 px-10 rounded-2xl font-black text-base sm:text-lg bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-xl hover:scale-[1.02] transition-transform">
                <Sparkles className="mr-2 h-5 w-5" /> Setup Game
              </Button>
            </div>
          </div>
        );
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
            {difficulty.toUpperCase()}
          </Badge>
          <div className="flex items-center gap-1 sm:gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 sm:h-9 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground rounded-xl"
              onClick={() => setGameState(gameState === 'instructions' ? 'idle' : 'instructions')}
            >
              <HelpCircle className="h-4 w-4" />
              <span className="hidden sm:inline font-semibold">Guide</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 sm:h-9 px-2.5 text-xs gap-1.5 text-muted-foreground hover:text-foreground rounded-xl"
              onClick={onToggleFullscreen}
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
              <span className="text-[10px] font-bold uppercase hidden sm:inline">{isFullscreen ? 'Exit' : 'Full'}</span>
            </Button>
          </div>
        </div>

        {!isFullscreen && gameState !== 'playing' && gameState !== 'answered' && (
          <div className="flex justify-center mb-2">
            <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20 shadow-inner">
              <Icon className="w-8 h-8 sm:w-12 sm:h-12 text-primary" />
            </div>
          </div>
        )}
        <CardTitle className={cn("font-black tracking-tight uppercase", isFullscreen ? "text-2xl sm:text-4xl lg:text-5xl" : "text-xl sm:text-3xl lg:text-4xl")}>
          {game.title}
        </CardTitle>
        <CardDescription className={cn(
          "text-xs sm:text-sm md:text-base mx-auto mt-1",
          (gameState === 'playing' || gameState === 'answered') && "hidden sm:block"
        )}>
          {game.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 lg:px-12 py-4 sm:py-6 w-full overflow-y-auto">
        {renderContent()}
      </CardContent>

      <CardFooter className="flex flex-wrap justify-between items-center gap-2 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 bg-background/30 backdrop-blur-md shrink-0">
        <Button variant="outline" asChild size="sm" className="h-10 px-4 text-xs sm:text-sm font-semibold rounded-xl">
          <Link href="/games">Back to Library</Link>
        </Button>

        {gameState === 'answered' && (
          <Button onClick={handleNextTurn} size="sm" className="h-10 px-5 font-bold rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-md">
            Next Morph <Repeat className="ml-1.5 h-4 w-4" />
          </Button>
        )}

        {gameState !== 'idle' && gameState !== 'instructions' && gameState !== 'setup' && (
          <div className="flex gap-1.5">
            <Button variant="ghost" onClick={handleNextTurn} title="Skip this word" size="sm" className="h-10 px-3 text-xs sm:text-sm font-semibold rounded-xl">
              <SkipForward className="mr-1 h-4 w-4" /> Skip
            </Button>
            <Button variant="ghost" onClick={() => {
              try {
                localStorage.removeItem(LOCAL_STORAGE_KEY);
                setUsedWords([]);
                toast({ title: "History Cleared", description: "You can now see previous words again." });
              } catch (e) {}
            }} title="Reset challenge history" size="sm" className="h-10 px-3 text-xs sm:text-sm font-semibold rounded-xl">
              <RotateCcw className="mr-1 h-4 w-4" /> Reset
            </Button>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}

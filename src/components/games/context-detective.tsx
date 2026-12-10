"use client";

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
import { generateContextDetective, type GenerateContextDetectiveOutput } from '@/ai/flows/generate-context-detective';
import {
  Loader2,
  Sparkles,
  UserPlus,
  Trash2,
  Repeat,
  Check,
  X,
  Timer,
  Trophy,
  RotateCcw,
  Lightbulb,
  Send,
  Fingerprint,
  Maximize,
  Minimize,
  BookOpen,
  ArrowLeft,
  XOctagon,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { Badge } from '../ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Progress } from '../ui/progress';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';

type GameState = 'setup' | 'loading' | 'playing' | 'answered' | 'finished' | 'instructions';
type Team = { name: string; score: number };

const TURN_TIME_SECONDS = 60;
const LOCAL_STORAGE_KEY = 'lingoland_context_detective_used_answers';

export function ContextDetective({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>('setup');
  const [teams, setTeams] = React.useState<Team[]>([
    { name: 'Team 1', score: 0 },
    { name: 'Team 2', score: 0 },
  ]);
  const [totalRounds, setTotalRounds] = React.useState(10);
  const [currentRound, setCurrentRound] = React.useState(0);
  const [currentTurn, setCurrentTurn] = React.useState(0);
  const [challenge, setChallenge] = React.useState<GenerateContextDetectiveOutput | null>(null);
  const [userGuess, setUserGuess] = React.useState('');
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [difficulty, setDifficulty] = React.useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [usedAnswers, setUsedAnswers] = React.useState<string[]>([]);
  const [timeLeft, setTimeLeft] = React.useState(TURN_TIME_SECONDS);
  const [showHint, setShowHint] = React.useState(false);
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
      if (stored) setUsedAnswers(JSON.parse(stored));
    } catch (e) {
      console.error('Failed to load used answers', e);
    }
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(usedAnswers));
    } catch (e) {
      console.error('Failed to save used answers', e);
    }
  }, [usedAnswers]);

  const fetchNextChallenge = React.useCallback(async () => {
    setGameState('loading');
    setChallenge(null);
    setUserGuess('');
    setIsCorrect(null);
    setShowHint(false);
    setTimeLeft(TURN_TIME_SECONDS);

    try {
      const result = await generateContextDetective({
        difficulty,
        usedAnswers,
      });
      setChallenge(result);
      setUsedAnswers((prev) => [...prev, result.answer]);
      setGameState('playing');
    } catch (e) {
      console.error('Error generating challenge:', e);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not generate a new case.' });
      setGameState('setup');
    }
  }, [difficulty, usedAnswers, toast]);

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
    const normalizedAnswer = challenge.answer.trim().toLowerCase();
    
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
    setUsedAnswers([]);
  };

  if (!game) return <div>Game not found</div>;
  const Icon = game.icon;

  const renderContent = () => {
    switch (gameState) {
      case 'setup':
        return (
          <div className="flex flex-col items-center gap-6 w-full max-w-4xl mx-auto">
            {/* Detective Telemetry Pods */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 w-full">
              <div className="p-3 sm:p-4 rounded-xl bg-card/60 border border-primary/20 backdrop-blur flex flex-col items-center justify-center text-center shadow-sm">
                <Fingerprint className="h-4 w-4 sm:h-5 sm:w-5 text-primary mb-1" />
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Case Tier</span>
                <span className="text-xs sm:text-sm font-black text-foreground capitalize">{difficulty}</span>
              </div>
              <div className="p-3 sm:p-4 rounded-xl bg-card/60 border border-cyan-500/20 backdrop-blur flex flex-col items-center justify-center text-center shadow-sm">
                <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-cyan-400 mb-1" />
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Target Cases</span>
                <span className="text-sm sm:text-base font-black text-cyan-300">{totalRounds} Cases</span>
              </div>
              <div className="p-3 sm:p-4 rounded-xl bg-card/60 border border-purple-500/20 backdrop-blur flex flex-col items-center justify-center text-center shadow-sm">
                <UserPlus className="h-4 w-4 sm:h-5 sm:w-5 text-purple-400 mb-1" />
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Active Units</span>
                <span className="text-sm sm:text-base font-black text-purple-300">{teams.length} Squads</span>
              </div>
              <div className="p-3 sm:p-4 rounded-xl bg-card/60 border border-amber-500/20 backdrop-blur flex flex-col items-center justify-center text-center shadow-sm">
                <Timer className="h-4 w-4 sm:h-5 sm:w-5 text-amber-400 mb-1" />
                <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-muted-foreground">Turn Window</span>
                <span className="text-sm sm:text-base font-black text-amber-300">60s Clock</span>
              </div>
            </div>

            {/* Split Config Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 w-full text-left">
              <div className="p-4 sm:p-6 rounded-2xl bg-muted/30 border border-border/40 flex flex-col gap-4">
                <h4 className="text-sm sm:text-base font-black uppercase tracking-wider text-primary flex items-center gap-2">
                  <Fingerprint className="h-4 w-4 text-primary" /> Case Parameters
                </h4>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Investigation Tier</label>
                  <Select value={difficulty} onValueChange={(v) => setDifficulty(v as any)}>
                    <SelectTrigger className="bg-background/80"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner (Foundational Clues)</SelectItem>
                      <SelectItem value="intermediate">Intermediate (Standard Forensics)</SelectItem>
                      <SelectItem value="advanced">Advanced (Deep Context Cryptics)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Total Case Files</label>
                  <Select value={String(totalRounds)} onValueChange={(v) => setTotalRounds(Number(v))}>
                    <SelectTrigger className="bg-background/80"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10 Cases (Quick Sprint)</SelectItem>
                      <SelectItem value="15">15 Cases (Standard)</SelectItem>
                      <SelectItem value="20">20 Cases (Full Casefile)</SelectItem>
                      <SelectItem value="30">30 Cases (Marathon)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Investigative Units</label>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {teams.map((team, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <Input 
                          value={team.name} 
                          onChange={(e) => handleTeamNameChange(index, e.target.value)} 
                          className="bg-background/80 text-sm"
                          placeholder={`Team ${index + 1}`}
                        />
                        <Button variant="ghost" size="icon" onClick={() => removeTeam(index)} disabled={teams.length <= 1} className="shrink-0">
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button variant="outline" onClick={addTeam} className="w-full text-xs font-bold" disabled={teams.length >= 4}>
                    <UserPlus className="mr-2 h-3.5 w-3.5" /> Add Squad (Max 4)
                  </Button>
                </div>
              </div>

              <div className="p-4 sm:p-6 rounded-2xl bg-muted/30 border border-border/40 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <h4 className="text-sm sm:text-base font-black uppercase tracking-wider text-primary flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" /> Casefile Protocol
                  </h4>
                  <div className="space-y-2 text-xs sm:text-sm text-muted-foreground">
                    <p className="flex items-start gap-2">
                      <span className="text-emerald-400 font-bold">1.</span>
                      <span>An encrypted story paragraph is decrypted with one missing blank (<span className="text-primary font-mono font-bold">____</span>).</span>
                    </p>
                    <p className="flex items-start gap-2">
                      <span className="text-amber-400 font-bold">2.</span>
                      <span>Analyze syntax, tone, and surrounding collocations to deduce the missing target word.</span>
                    </p>
                    <p className="flex items-start gap-2">
                      <span className="text-cyan-400 font-bold">3.</span>
                      <span>Type your solution within 60s. Need intelligence? Reveal an in-case forensic hint.</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-2">
                  <Button onClick={() => setGameState('instructions')} size="lg" className="w-full sm:w-1/2 h-11 sm:h-12 font-black uppercase text-xs sm:text-sm rounded-xl shadow-lg bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700">
                    Next Stage
                  </Button>
                  <Button onClick={() => setGameState('instructions')} variant="outline" size="lg" className="w-full sm:w-1/2 h-11 sm:h-12 font-bold uppercase rounded-xl text-xs sm:text-sm">
                    <BookOpen className="mr-2 h-4 w-4" /> Case Briefing
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      case 'instructions':
        return (
          <div className={cn(
              "flex flex-col items-center justify-center gap-4 text-center bg-muted/50 rounded-2xl mx-auto border border-border/20 shadow-inner w-full max-w-lg p-4 sm:p-8",
              isFullscreen && "p-8 sm:p-16 max-w-5xl"
          )}>
            <h3 className={cn("font-black uppercase tracking-widest text-center mb-2 sm:mb-4 text-base sm:text-xl", isFullscreen && "text-xl sm:text-4xl")}>How to Play</h3>
            <div className={cn("text-left space-y-3 sm:space-y-4 text-xs sm:text-base", isFullscreen && "sm:text-2xl")}>
              <p>1. The AI will show a short paragraph with a missing word (represented by ____).</p>
              <p>2. Read the paragraph carefully and use the surrounding words as "clues".</p>
              <p>3. Guess the English word that correctly completes the story!</p>
              <p>4. You have 60 seconds. Type your guess and press Enter or Send.</p>
            </div>
            <Button onClick={handleStartGame} size="lg" className={cn("mt-4 sm:mt-8 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black h-11 sm:h-12 text-sm sm:text-base w-full rounded-xl sm:rounded-2xl", isFullscreen && "h-14 sm:h-20 sm:text-3xl rounded-3xl shadow-xl")}>Start Investigation</Button>
          </div>
        );
      case 'loading':
        return (
          <div className="flex flex-col items-center justify-center gap-6">
            <Loader2 className={cn("animate-spin text-primary", isFullscreen ? "h-24 w-24" : "h-12 w-12")} />
            <p className={cn("text-muted-foreground animate-pulse", isFullscreen ? "text-3xl" : "text-lg")}>Scanning database for a new case...</p>
          </div>
        );
      case 'playing':
      case 'answered':
        if (!challenge) return null;
        return (
          <div className="w-full flex flex-col items-center gap-6 sm:gap-8 max-w-5xl mx-auto">
            <div className={cn("w-full grid grid-cols-1 sm:grid-cols-3 gap-4 text-center font-black uppercase tracking-widest", isFullscreen && "max-w-4xl")}>
              <div className="p-4 bg-muted/20 rounded-2xl shadow-inner border-2 border-primary/10">
                <p className="text-xs opacity-60">Round</p>
                <p className={cn(isFullscreen ? "text-4xl" : "text-lg")}>{currentRound}/{totalRounds}</p>
              </div>
              <div className={cn("p-4 rounded-2xl border-4 transition-all", gameState === 'playing' ? "border-primary bg-primary/10 scale-105 shadow-xl" : "bg-muted border-transparent opacity-70")}>
                <p className="text-xs opacity-80">Active Detective</p>
                <p className={cn("truncate", isFullscreen ? "text-4xl" : "text-lg")}>{teams[currentTurn].name}</p>
              </div>
              <div className="p-4 bg-muted/20 rounded-2xl shadow-inner border-2 border-primary/10">
                <p className="text-xs opacity-60">Time Left</p>
                <p className={cn("font-mono font-black", isFullscreen ? "text-4xl" : "text-lg")}>{timeLeft}s</p>
              </div>
            </div>
            <Progress value={(timeLeft / TURN_TIME_SECONDS) * 100} className={cn("w-full h-4 rounded-full", isFullscreen && "max-w-4xl")} />

            <div className={cn(
                "w-full bg-card p-12 rounded-[3rem] shadow-2xl border-4 border-primary/20 animate-in fade-in zoom-in duration-500 flex items-center justify-center",
                isFullscreen ? "min-h-[40vh] p-16" : "min-h-[15rem]"
            )}>
                <p className={cn("text-center font-bold leading-relaxed", isFullscreen ? "text-[4vw]" : "text-2xl md:text-3xl")}>
                    {challenge.paragraphWithBlank}
                </p>
            </div>

            {gameState === 'playing' ? (
                <div className="flex flex-col items-center gap-6 w-full max-w-2xl">
                    <div className="flex gap-2 sm:gap-4 w-full">
                        <Input 
                            value={userGuess}
                            onChange={(e) => setUserGuess(e.target.value)}
                            placeholder="Type the missing word..."
                            className={cn("text-center font-black uppercase bg-card border-2 sm:border-4 shadow-inner", isFullscreen ? "h-11 sm:h-24 text-sm sm:text-3xl rounded-xl sm:rounded-3xl" : "h-11 sm:h-16 text-base sm:text-2xl")}
                            onKeyDown={(e) => e.key === 'Enter' && handleCheckAnswer()}
                            autoFocus
                            spellCheck="false"
                        />
                        <Button onClick={handleCheckAnswer} size="lg" className={cn("shadow-xl shrink-0", isFullscreen ? "h-11 w-11 sm:h-24 sm:w-24 rounded-xl sm:rounded-3xl" : "h-11 w-11 sm:h-16 sm:w-16 p-0")}>
                            <Send className={cn(isFullscreen ? "h-5 w-5 sm:h-10 sm:w-10" : "h-5 w-5 sm:h-6 sm:w-6")} />
                        </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full">
                        <Button variant="outline" onClick={() => setShowHint(true)} className={cn("font-black uppercase shadow-md h-10 sm:h-12 text-xs sm:text-sm", isFullscreen && "sm:h-16 sm:text-xl sm:rounded-2xl")}>
                            <Lightbulb className={cn("mr-1.5 h-4 w-4 sm:h-5 sm:w-5 text-amber-400", isFullscreen && "sm:h-8 sm:w-8")} /> Hint
                        </Button>
                        <Button variant="outline" onClick={handleNextTurn} className={cn("font-black uppercase h-10 sm:h-12 text-xs sm:text-sm", isFullscreen && "sm:h-16 sm:text-xl")}>
                            Skip Case
                        </Button>
                        <Button variant="outline" onClick={resetGame} className={cn("font-black uppercase h-10 sm:h-12 text-xs sm:text-sm text-rose-400 border-rose-500/30 hover:bg-rose-500/10", isFullscreen && "sm:h-16 sm:text-xl")}>
                            <XOctagon className="mr-1.5 h-4 w-4" /> Abort
                        </Button>
                    </div>
                    {showHint && (
                        <Alert className="bg-amber-100/50 border-amber-500 text-black rounded-2xl border-4 shadow-xl animate-in slide-in-from-top-4">
                            <Lightbulb className="h-6 w-6 text-amber-600" />
                            <AlertTitle className="font-black">INTEL RECEIVED</AlertTitle>
                            <AlertDescription className={cn("font-bold italic", isFullscreen ? "text-3xl" : "text-lg")}>{challenge.hint}</AlertDescription>
                        </Alert>
                    )}
                </div>
            ) : (
                <Alert className={cn(
                    "text-center border-4 rounded-[2rem] shadow-2xl animate-in fade-in zoom-in duration-300",
                    isFullscreen ? "p-12 mt-12" : "mt-6",
                    isCorrect ? "bg-green-500/20 border-green-500/50 text-foreground" : "bg-red-500/20 border-red-500/50 text-foreground"
                )}>
                    {isCorrect ? <Check className={cn(isFullscreen ? "h-12 w-12" : "h-6 w-6")} /> : <X className={cn(isFullscreen ? "h-12 w-12" : "h-6 w-6")} />}
                    <AlertTitle className={cn("font-black tracking-tight uppercase", isFullscreen ? "text-5xl mb-4" : "text-xl mb-2")}>{isCorrect ? "CASE SOLVED!" : "CASE COLD!"}</AlertTitle>
                    <AlertDescription className={cn(isFullscreen ? "text-3xl leading-relaxed" : "text-lg")}>
                        <p className="mb-4">The correct word was: <strong className="uppercase italic text-primary">{challenge.answer}</strong></p>
                        <p className={cn("opacity-80 border-t-2 border-current/10 pt-4", isFullscreen ? "text-xl" : "text-sm")}><strong>Forensics:</strong> {challenge.explanation}</p>
                    </AlertDescription>
                </Alert>
            )}
          </div>
        );
      case 'finished':
        const sorted = [...teams].sort((a, b) => b.score - a.score);
        return (
          <div className="text-center flex flex-col items-center gap-8 animate-in zoom-in duration-500">
            <Trophy className={cn("text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.5)]", isFullscreen ? "h-48 w-48" : "h-24 w-24")} />
            <div className="space-y-2">
                <h2 className={cn("font-black uppercase tracking-tighter text-white", isFullscreen ? "text-7xl" : "text-4xl")}>Investigation Over!</h2>
                <p className={cn("font-black text-primary uppercase", isFullscreen ? "text-4xl" : "text-2xl")}>🎉 {sorted[0].name} is the Top Detective! 🎉</p>
            </div>
            <Card className={cn("w-full max-w-sm p-6 bg-card/50", isFullscreen && "max-w-xl p-12")}>
              <h3 className={cn("font-black uppercase tracking-widest text-muted-foreground mb-4", isFullscreen ? "text-2xl" : "text-sm")}>Final Ledger</h3>
              <div className="flex flex-col gap-4">
                {sorted.map((team) => (
                  <div key={team.name} className={cn("flex justify-between font-bold", isFullscreen ? "text-3xl" : "text-xl")}>
                    <span>{team.name}:</span>
                    <span className="text-primary">{team.score} cases</span>
                  </div>
                ))}
              </div>
            </Card>
            <Button onClick={resetGame} size="lg" className={cn("w-full sm:w-auto bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-xl", isFullscreen && "h-12 sm:h-20 px-6 sm:px-16 text-base sm:text-3xl rounded-xl sm:rounded-3xl")}>
                <Repeat className={cn("mr-2 sm:mr-3", isFullscreen ? "h-5 w-5 sm:h-10 sm:w-10" : "h-5 w-5")} />
                New Investigation
            </Button>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <Card className={cn(
        "w-full transition-all duration-500 flex flex-col justify-between overflow-y-auto overflow-x-hidden max-w-full",
        isFullscreen 
            ? "min-h-screen rounded-none border-none max-w-none bg-background justify-between p-3 sm:p-6" 
            : "w-full flex-1 min-h-[calc(100dvh-4.5rem)] rounded-2xl md:rounded-3xl bg-card/80 backdrop-blur-sm border-border/20 shadow-lg"
      )}>
      {/* Universal Game Nav Header */}
      <div className="flex items-center justify-between gap-2 p-3 sm:p-4 border-b border-border/20 bg-muted/20">
        <Button variant="ghost" size="sm" asChild className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <Link href="/games">
            <ArrowLeft className="h-4 w-4" /> Games
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          {gameState !== 'setup' && (
            <Button variant="outline" size="sm" onClick={resetGame} className="text-xs text-rose-400 border-rose-500/30 hover:bg-rose-500/10 gap-1.5 h-8">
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
            <span className="text-[10px] font-bold uppercase">{isFullscreen ? 'Exit' : 'Full'}</span>
          </Button>
        </div>
      </div>

      <CardHeader className="text-center relative p-3 sm:p-6">
        {!isFullscreen && (
            <div className="flex justify-center mb-1 sm:mb-4">
                <Icon className="w-10 h-10 sm:w-16 sm:h-16 text-primary" />
            </div>
        )}
        <CardTitle className={cn("font-black tracking-tight uppercase text-xl sm:text-2xl md:text-3xl", isFullscreen && "text-2xl sm:text-5xl md:text-6xl")}>{game.title}</CardTitle>
        <CardDescription className={cn("text-xs sm:text-sm", isFullscreen && "text-sm sm:text-2xl mt-2")}>{game.description}</CardDescription>
        <div className="flex justify-center pt-2">
          <Badge variant="outline" className={cn("text-xs", isFullscreen && "text-base sm:text-xl px-4 sm:px-6 py-1")}>{difficulty.toUpperCase()}</Badge>
        </div>
      </CardHeader>
      <CardContent className={cn(
          "space-y-4 sm:space-y-6 text-center flex flex-col items-center justify-center w-full max-w-full overflow-y-auto overflow-x-hidden pb-16",
          isFullscreen ? "min-h-0 flex-1 max-w-6xl mx-auto w-full px-3 sm:px-12" : "w-full flex-1 min-h-[calc(100dvh-16rem)] p-3 sm:p-6 lg:p-8"
      )}>
        {renderContent()}
      </CardContent>
      <CardFooter className={cn("flex flex-col sm:flex-row justify-between items-center gap-2.5 sm:gap-3 p-3 sm:p-6 pt-3 sm:pt-4 border-t border-border/20", isFullscreen && "max-w-6xl mx-auto w-full pb-4 sm:pb-6")}>
        <Button variant="outline" asChild size={isFullscreen ? "lg" : "default"} className={cn("w-full sm:w-auto h-10 sm:h-11", isFullscreen && "sm:h-16 sm:px-10 sm:text-xl font-bold rounded-xl sm:rounded-2xl")}>
          <Link href="/games">Back to Games</Link>
        </Button>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {gameState === 'answered' && (
            <Button onClick={handleNextTurn} size={isFullscreen ? "lg" : "default"} className={cn("flex-1 sm:flex-none h-10 sm:h-11 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black shadow-xl", isFullscreen && "sm:h-16 sm:px-12 sm:text-2xl rounded-xl sm:rounded-2xl")}>
              Next Case <Repeat className={cn("ml-2", isFullscreen ? "h-5 w-5 sm:h-8 sm:w-8" : "h-4 w-4")} />
            </Button>
          )}
          {gameState !== 'setup' && (
            <Button variant="destructive" onClick={resetGame} size={isFullscreen ? "lg" : "default"} className={cn("flex-1 sm:flex-none h-10 sm:h-11 gap-1.5 font-bold", isFullscreen && "sm:h-16 sm:px-10 sm:text-xl")}>
              <XOctagon className="h-4 w-4" /> Abort Game
            </Button>
          )}
        </div>
        {gameState !== 'setup' && (
          <Button variant="ghost" onClick={() => {
            try {
              localStorage.removeItem(LOCAL_STORAGE_KEY);
              setUsedAnswers([]);
              toast({ title: "History Cleared", description: "You can now solve previous cases again." });
            } catch (e) {}
          }} title="Reset case history" size={isFullscreen ? "lg" : "default"} className={cn("w-full sm:w-auto text-xs sm:text-sm", isFullscreen && "text-base sm:text-xl")}>
            <RotateCcw className={cn("mr-2", isFullscreen ? "h-5 w-5 sm:h-6 sm:w-6" : "h-3.5 w-3.5 sm:h-4 sm:w-4")} /> Clear History
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

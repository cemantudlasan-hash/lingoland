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
import { generateSpellingBeeWord } from "@/ai/flows/generate-spelling-bee-word";
import type { GenerateSpellingBeeWordOutput } from "@/ai/flows/schemas/spelling-bee-schema";
import { textToSpeech } from "@/ai/flows/text-to-speech";
import { 
  Loader2, Sparkles, ArrowLeft, XOctagon, Volume2, Volume1, Check, X, Repeat, 
  Lightbulb, Send, RotateCcw, UserPlus, Trash2, Timer, Trophy, 
  SkipForward, Maximize, Minimize, Users, Crown, Medal, Award 
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import type { SkillLevel } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import Link from "next/link";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Progress } from "../ui/progress";
import confetti from 'canvas-confetti';

type GameState = "idle" | "setup" | "loading" | "playing" | "answered" | "finished" | "instructions";
type Team = { name: string; score: number; timeLeft: number; isEliminated?: boolean };

const DEFAULT_TIME_BANK_SECONDS = 0; // 0 = Infinite Time by default
const LOCAL_STORAGE_KEY = 'lingoland_spelling_bee_used_words';

const formatTime = (seconds: number) => {
  if (!seconds || seconds <= 0 || seconds === Infinity) {
    return '∞ Infinite';
  }
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins > 0) {
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  }
  return `${secs}s`;
};

const TEAM_THEMES = [
  { badge: "bg-amber-500 text-white", border: "border-amber-500/40", glow: "from-amber-500/20 to-amber-600/5", activeText: "text-amber-500", name: "Amber" },
  { badge: "bg-indigo-600 text-white", border: "border-indigo-500/40", glow: "from-indigo-500/20 to-indigo-600/5", activeText: "text-indigo-400", name: "Indigo" },
  { badge: "bg-emerald-600 text-white", border: "border-emerald-500/40", glow: "from-emerald-500/20 to-emerald-600/5", activeText: "text-emerald-400", name: "Emerald" },
  { badge: "bg-rose-600 text-white", border: "border-rose-500/40", glow: "from-rose-500/20 to-rose-600/5", activeText: "text-rose-400", name: "Rose" },
];

export function SpellingBee({ slug, onToggleFullscreen }: { slug: string; onToggleFullscreen?: () => void }) {
  const [gameState, setGameState] = React.useState<GameState>("idle");
  const [timeBankPreset, setTimeBankPreset] = React.useState<string>("infinite");
  const [timeBankSeconds, setTimeBankSeconds] = React.useState<number>(DEFAULT_TIME_BANK_SECONDS);
  const [customTimeInput, setCustomTimeInput] = React.useState<number>(2);
  const [customTimeUnit, setCustomTimeUnit] = React.useState<"seconds" | "minutes">("minutes");
  const [allTimedOut, setAllTimedOut] = React.useState<boolean>(false);

  const isInfiniteTime = timeBankPreset === "infinite" || timeBankSeconds <= 0;

  const [teams, setTeams] = React.useState<Team[]>([
    { name: "Team 1", score: 0, timeLeft: 0, isEliminated: false },
    { name: "Team 2", score: 0, timeLeft: 0, isEliminated: false }
  ]);
  const [totalRounds, setTotalRounds] = React.useState(10);
  const [currentRound, setCurrentRound] = React.useState(0);
  const [currentTurn, setCurrentTurn] = React.useState(0);
  const [wordData, setWordData] = React.useState<GenerateSpellingBeeWordOutput | null>(null);
  const [userAnswer, setUserAnswer] = React.useState("");
  const [isCorrect, setIsCorrect] = React.useState<boolean | null>(null);
  const [timedOut, setTimedOut] = React.useState(false);
  const [difficulty, setDifficulty] = React.useState<SkillLevel>("intermediate");
  const [usedWords, setUsedWords] = React.useState<string[]>([]);
  const [isSpeaking, setIsSpeaking] = React.useState(false);
  const [showHint, setShowHint] = React.useState(false);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const timerRef = React.useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();
  const game = getGameBySlug(slug);

  const activeTeam = teams[currentTurn] || { name: "Team", score: 0, timeLeft: 0, isEliminated: false };
  const activeTimeLeft = activeTeam.timeLeft;
  const isTimeCritical = !isInfiniteTime && activeTimeLeft <= 15;

  const getNextEligibleTurn = React.useCallback((currentIdx: number, teamList: Team[]) => {
    const n = teamList.length;
    if (n === 0) return null;
    for (let step = 1; step <= n; step++) {
      const candidateIdx = (currentIdx + step) % n;
      const t = teamList[candidateIdx];
      if (t && (isInfiniteTime || (t.timeLeft > 0 && !t.isEliminated))) {
        const completedFullCycle = candidateIdx <= currentIdx;
        return { nextTurn: candidateIdx, completedFullCycle };
      }
    }
    return null;
  }, [isInfiniteTime]);

  React.useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  React.useEffect(() => {
    try {
      const storedWords = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (storedWords) {
        setUsedWords(JSON.parse(storedWords));
      }
    } catch (error) {
      console.error("Failed to load used words", error);
    }
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(usedWords));
    } catch (error) {
      console.error("Failed to save used words", error);
    }
  }, [usedWords]);

  if (!game) return <div>Game not found</div>;

  const fetchNextWord = React.useCallback(async (level: SkillLevel) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setGameState("loading");
    setWordData(null);
    setUserAnswer("");
    setIsCorrect(null);
    setShowHint(false);
    setTimedOut(false);
    try {
      const newWord = await generateSpellingBeeWord({
        difficulty: level,
        usedWords: usedWords,
      });
      setWordData(newWord);
      setUsedWords(prev => [...prev, newWord.word]);
      setGameState("playing");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent('lingoland_game_started_hijack'));
      }
    } catch (error) {
      console.error("Failed to generate word:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not start a new game. Please try again.",
      });
      setGameState("setup");
    }
  }, [usedWords, toast]);
  
  const handleStartGame = React.useCallback(() => {
    if (teams.length < 1) {
      toast({ variant: "destructive", title: "Add at least one team" });
      return;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const initialTime = isInfiniteTime ? 0 : Math.max(10, timeBankSeconds);
    setTeams(teams.map(t => ({
      ...t,
      score: 0,
      timeLeft: initialTime,
      isEliminated: false
    })));
    setCurrentRound(1);
    setCurrentTurn(0);
    setTimedOut(false);
    setAllTimedOut(false);
    fetchNextWord(difficulty);
  }, [teams, difficulty, timeBankSeconds, isInfiniteTime, fetchNextWord, toast]);

  const handleTimeUp = React.useCallback(() => {
    if (gameState !== 'playing' || isInfiniteTime) return;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setTeams(prev =>
      prev.map((t, idx) =>
        idx === currentTurn ? { ...t, timeLeft: 0, isEliminated: true } : t
      )
    );
    setTimedOut(true);
    setIsCorrect(false);
    setGameState("answered");
  }, [gameState, currentTurn, isInfiniteTime]);

  // Chess-clock interval: decrements active team's timeLeft every second while gameState === 'playing' (only if not infinite)
  React.useEffect(() => {
    if (gameState !== 'playing' || isInfiniteTime) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(() => {
      setTeams(prev => {
        const cur = prev[currentTurn];
        if (!cur) return prev;
        const newTime = cur.timeLeft - 1;
        return prev.map((t, idx) =>
          idx === currentTurn
            ? { ...t, timeLeft: Math.max(0, newTime), isEliminated: newTime <= 0 }
            : t
        );
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [gameState, currentTurn, isInfiniteTime]);

  // Safely trigger turn timeout when active team runs out of time (only if timed mode)
  React.useEffect(() => {
    if (!isInfiniteTime && gameState === 'playing' && activeTimeLeft <= 0) {
      handleTimeUp();
    }
  }, [activeTimeLeft, gameState, handleTimeUp, isInfiniteTime]);

  // Pre-load speech synthesis voices on mount for instant zero-latency speech
  React.useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const tryFallbackTTS = React.useCallback(async (text: string) => {
    try {
      const { audio } = await textToSpeech(text);
      const audioEl = new Audio(audio);
      audioEl.play();
      audioEl.onended = () => setIsSpeaking(false);
      audioEl.onerror = () => {
        setIsSpeaking(false);
        toast({ variant: "destructive", title: "Audio Error", description: "Could not play audio pronunciation." });
      };
    } catch (e) {
      setIsSpeaking(false);
      toast({ variant: "destructive", title: "Audio Error", description: "Could not play audio pronunciation." });
    }
  }, [toast]);

  const handleSpeak = React.useCallback(async (text: string, isSlow: boolean = false) => {
    if (!text) return;

    // Cancel any active speech to allow immediate re-triggers
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(true);

    // 1. High-Fidelity Native Browser Speech (0ms latency, native English pronunciation)
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "en-US";
        // 0.82 deliberate pronunciation for spelling bees; 0.65 for slow enunciation
        utterance.rate = isSlow ? 0.65 : 0.82;
        utterance.pitch = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const preferredVoice = voices.find(v => 
          (v.lang === 'en-US' || v.lang === 'en-GB' || v.lang.startsWith('en')) &&
          (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('Daniel') || v.name.includes('Alex') || v.name.includes('Siri'))
        ) || voices.find(v => v.lang.startsWith('en'));

        if (preferredVoice) {
          utterance.voice = preferredVoice;
        }

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => {
          // Fallback to server TTS if native engine errors
          tryFallbackTTS(text);
        };

        window.speechSynthesis.speak(utterance);
        return;
      } catch (err) {
        console.warn("Native speech synthesis error, trying server fallback", err);
      }
    }

    // 2. Fallback to server-side Genkit TTS
    await tryFallbackTTS(text);
  }, [tryFallbackTTS]);

  const handleCheckAnswer = () => {
    if (!wordData || gameState !== 'playing') return;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const correct = userAnswer.trim().toLowerCase() === wordData.word.toLowerCase();
    setIsCorrect(correct);
    if (correct) {
      setTeams(prev =>
        prev.map((t, idx) =>
          idx === currentTurn ? { ...t, score: t.score + 1 } : t
        )
      );
    }
    setGameState("answered");
  };

  const handleNextTurn = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const nextCandidate = getNextEligibleTurn(currentTurn, teams);

    // If no eligible teams have time remaining (all players timed out)
    if (!nextCandidate) {
      setAllTimedOut(true);
      setGameState("finished");
      try {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent('lingoland_game_completed_hijack', {
            detail: { state: 'finished' }
          }));
        }
      } catch (e) {}
      return;
    }

    let nextRound = currentRound;
    if (nextCandidate.completedFullCycle) {
      nextRound = currentRound + 1;
    }

    // If all match rounds have been completed
    if (nextRound > totalRounds) {
      setGameState("finished");
      try {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent('lingoland_game_completed_hijack', {
            detail: { state: 'finished' }
          }));
        }
      } catch (e) {}
      return;
    }

    setCurrentRound(nextRound);
    setCurrentTurn(nextCandidate.nextTurn);
    setTimedOut(false);
    fetchNextWord(difficulty);
  };
  
  const handleClearHistory = () => {
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      setUsedWords([]);
      toast({
        title: "Word History Cleared",
        description: "The list of used words has been reset.",
      });
    } catch (error) {
       toast({ variant: "destructive", title: "Error", description: "Could not clear history." });
    }
  };

  const handleTeamNameChange = (index: number, newName: string) => {
    setTeams(prev => prev.map((t, idx) => idx === index ? { ...t, name: newName } : t));
  };
  
  const addTeam = () => {
    if (teams.length < 4) {
      setTeams(prev => [
        ...prev,
        {
          name: `Team ${String.fromCharCode(65 + prev.length)}`,
          score: 0,
          timeLeft: isInfiniteTime ? 0 : timeBankSeconds,
          isEliminated: false
        }
      ]);
    }
  };

  const removeTeam = (index: number) => {
    if (teams.length > 2) {
      setTeams(prev => prev.filter((_, i) => i !== index));
    }
  };

  const resetGame = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setGameState('setup');
    setUsedWords([]);
    setTimedOut(false);
    setAllTimedOut(false);
  };

  const Icon = game.icon;

  const maskedExample = React.useMemo(() => {
    if (!wordData?.exampleSentence || !wordData?.word) return "";
    try {
      const escaped = wordData.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
      return wordData.exampleSentence.replace(regex, "_______");
    } catch {
      return wordData.exampleSentence;
    }
  }, [wordData]);

  const renderContent = () => {
    switch (gameState) {
      case "setup":
        return (
          <div className="w-full flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 p-5 sm:p-8 lg:p-10 bg-gradient-to-br from-amber-950/15 via-card/70 to-orange-950/15 backdrop-blur-md border border-amber-500/25 rounded-3xl shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {/* Tournament Settings */}
            <div className="flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-amber-500/10 text-amber-500 rounded-xl">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg sm:text-xl font-black uppercase tracking-wide">Tournament Setup</h3>
                    <p className="text-xs text-muted-foreground">Adjust game rules and round length.</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-wider text-muted-foreground">Difficulty Level</label>
                  <Select value={difficulty} onValueChange={(v) => setDifficulty(v as SkillLevel)}>
                    <SelectTrigger className="h-11 rounded-xl bg-card border-2 font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner (Elementary Vocabulary)</SelectItem>
                      <SelectItem value="intermediate">Intermediate (Standard Academic)</SelectItem>
                      <SelectItem value="advanced">Advanced (Championship Lexicon)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black uppercase tracking-wider text-muted-foreground">Total Rounds</label>
                  <Select value={String(totalRounds)} onValueChange={(v) => setTotalRounds(Number(v))}>
                    <SelectTrigger className="h-11 rounded-xl bg-card border-2 font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 Rounds (Quick Sprint)</SelectItem>
                      <SelectItem value="10">10 Rounds (Standard Match)</SelectItem>
                      <SelectItem value="15">15 Rounds (Tournament)</SelectItem>
                      <SelectItem value="20">20 Rounds (Grand Championship)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Timer className="w-3.5 h-3.5 text-amber-500" /> Team Match Time Bank
                    </label>
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400 font-mono">
                      {formatTime(timeBankSeconds)}
                    </span>
                  </div>

                  <Select 
                    value={timeBankPreset} 
                    onValueChange={(val) => {
                      setTimeBankPreset(val);
                      if (val === 'infinite') {
                        setTimeBankSeconds(0);
                        setTeams(prev => prev.map(t => ({ ...t, timeLeft: 0, isEliminated: false })));
                      } else if (val !== 'custom') {
                        const secs = Number(val);
                        setTimeBankSeconds(secs);
                        setTeams(prev => prev.map(t => ({ ...t, timeLeft: secs, isEliminated: false })));
                      }
                    }}
                  >
                    <SelectTrigger className="h-11 rounded-xl bg-card border-2 font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="infinite">♾️ Infinite Time (No Time Limit - Default)</SelectItem>
                      <SelectItem value="30">30 Seconds (Blitz Match)</SelectItem>
                      <SelectItem value="60">1 Minute (Quick Match)</SelectItem>
                      <SelectItem value="120">2 Minutes (Standard Match)</SelectItem>
                      <SelectItem value="180">3 Minutes (Extended Tournament)</SelectItem>
                      <SelectItem value="300">5 Minutes (Championship)</SelectItem>
                      <SelectItem value="custom">⚙️ Custom Minutes / Seconds...</SelectItem>
                    </SelectContent>
                  </Select>

                  {timeBankPreset === 'custom' && (
                    <div className="flex items-center gap-2 pt-1 animate-in fade-in duration-200">
                      <Input
                        type="number"
                        min={5}
                        max={3600}
                        value={customTimeInput}
                        onChange={(e) => {
                          const val = Math.max(1, parseInt(e.target.value, 10) || 0);
                          setCustomTimeInput(val);
                          const totalSecs = customTimeUnit === 'minutes' ? val * 60 : val;
                          setTimeBankSeconds(totalSecs);
                          setTeams(prev => prev.map(t => ({ ...t, timeLeft: totalSecs })));
                        }}
                        className="h-10 rounded-xl bg-card border-2 font-mono font-bold"
                        placeholder="Time value"
                      />
                      <Select
                        value={customTimeUnit}
                        onValueChange={(unit: 'seconds' | 'minutes') => {
                          setCustomTimeUnit(unit);
                          const totalSecs = unit === 'minutes' ? customTimeInput * 60 : customTimeInput;
                          setTimeBankSeconds(totalSecs);
                          setTeams(prev => prev.map(t => ({ ...t, timeLeft: totalSecs })));
                        }}
                      >
                        <SelectTrigger className="h-10 w-32 rounded-xl bg-card border-2 font-bold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="seconds">Seconds</SelectItem>
                          <SelectItem value="minutes">Minutes</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
                <div className="flex items-center gap-2 font-black uppercase tracking-wider">
                  <Timer className="w-4 h-4 text-amber-500" /> 
                  {isInfiniteTime ? "Infinite Match Clock (No Time Limit)" : `Team Match Time Bank (${formatTime(timeBankSeconds)})`}
                </div>
                <p className="opacity-90 leading-relaxed">
                  {isInfiniteTime ? (
                    <>Teams compete at their own pace without any clock pressure or elimination. Complete all <strong>{totalRounds} rounds</strong> and the team with the highest spelling score wins the championship!</>
                  ) : (
                    <>Each team starts with <strong>{formatTime(timeBankSeconds)}</strong> total clock. The timer counts down when your team is answering and pauses as soon as you submit an answer. If a team runs out of time, they are eliminated while surviving teams finish the rounds. Highest points wins!</>
                  )}
                </p>
              </div>
            </div>

            {/* Teams Roster */}
            <div className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    <h4 className="font-black text-xs uppercase tracking-wider">Competing Teams ({teams.length}/4)</h4>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={addTeam} 
                    disabled={teams.length >= 4} 
                    className="h-8 px-3 rounded-lg text-xs font-bold"
                  >
                    <UserPlus className="h-3.5 w-3.5 mr-1" /> Add Team
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {teams.map((team, index) => {
                    const theme = TEAM_THEMES[index % TEAM_THEMES.length];
                    return (
                      <div key={index} className="flex items-center gap-2 p-2 bg-card rounded-xl border border-border/40 shadow-sm">
                        <span className={cn("h-8 w-8 rounded-lg font-black text-xs flex items-center justify-center shrink-0", theme.badge)}>
                          {String.fromCharCode(65 + index)}
                        </span>
                        <Input 
                          value={team.name} 
                          onChange={(e) => handleTeamNameChange(index, e.target.value)}
                          className="h-9 font-bold text-sm bg-transparent border-none focus-visible:ring-0 focus-visible:ring-offset-0 px-2"
                          placeholder={`Team ${String.fromCharCode(65 + index)}`}
                          maxLength={25}
                        />
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => removeTeam(index)} 
                          disabled={teams.length <= 2}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <Button 
                onClick={handleStartGame} 
                size="lg" 
                className="w-full h-13 font-black uppercase text-base rounded-2xl shadow-lg bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600 text-white mt-4"
              >
                <Sparkles className="mr-2 h-5 w-5" /> Begin Competition
              </Button>
            </div>
          </div>
        );

      case "instructions":
        return (
          <div className={cn(
            "w-full flex-1 flex flex-col justify-center bg-gradient-to-br from-amber-950/20 via-card/75 to-orange-950/15 backdrop-blur-md border border-amber-500/25 rounded-3xl p-6 sm:p-10 lg:p-12 shadow-2xl space-y-6 sm:space-y-8 animate-in fade-in zoom-in-95 duration-200",
            isFullscreen && "p-10 sm:p-14"
          )}>
            <div className="text-center space-y-2">
              <div className="inline-flex p-3 rounded-2xl bg-amber-500/15 text-amber-500 mb-1 border border-amber-500/25">
                <Icon className="w-8 h-8 sm:w-10 sm:h-10" />
              </div>
              <h3 className={cn("font-black uppercase tracking-wider text-xl sm:text-3xl", isFullscreen && "text-3xl sm:text-4xl")}>Spelling Bee Rules</h3>
              <p className={cn("text-xs sm:text-base text-muted-foreground max-w-2xl mx-auto", isFullscreen && "text-lg sm:text-xl")}>Test your listening comprehension and vocabulary spelling skills in a head-to-head arena.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-border/40 text-center space-y-2.5">
                <div className="w-9 h-9 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-black text-sm flex items-center justify-center mx-auto">1</div>
                <h4 className="font-black text-xs sm:text-sm uppercase tracking-wider">Listen Carefully</h4>
                <p className={cn("text-xs sm:text-sm text-muted-foreground leading-relaxed", isFullscreen && "text-base")}>Click the listen button to hear the target word pronounced aloud with high-fidelity speech synthesis.</p>
              </div>
              <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-border/40 text-center space-y-2.5">
                <div className="w-9 h-9 rounded-full bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 font-black text-sm flex items-center justify-center mx-auto">2</div>
                <h4 className="font-black text-xs sm:text-sm uppercase tracking-wider">Get Clues</h4>
                <p className={cn("text-xs sm:text-sm text-muted-foreground leading-relaxed", isFullscreen && "text-base")}>Stuck on the word? Click &ldquo;Get Clue / Intel&rdquo; to reveal its dictionary definition and an example sentence.</p>
              </div>
              <div className="p-5 sm:p-6 rounded-2xl bg-background/40 border border-border/40 text-center space-y-2.5">
                <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-black text-sm flex items-center justify-center mx-auto">3</div>
                <h4 className="font-black text-xs sm:text-sm uppercase tracking-wider">Score &amp; Manage Clock</h4>
                <p className={cn("text-xs sm:text-sm text-muted-foreground leading-relaxed", isFullscreen && "text-base")}>Manage your team&apos;s match time bank. Clock counts down while you answer and pauses between turns. Highest points wins!</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
              <Button onClick={() => setGameState('setup')} className="w-full sm:w-auto sm:min-w-[280px] h-12 sm:h-14 px-8 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black uppercase tracking-wider rounded-2xl shadow-lg text-sm sm:text-base">
                Configure Teams &amp; Play
              </Button>
            </div>
          </div>
        );

      case "loading":
        return (
          <div className="flex flex-col items-center justify-center gap-4 text-center py-12">
            <div className="p-4 rounded-3xl bg-amber-500/10 text-amber-500 animate-pulse">
              <Loader2 className="animate-spin h-12 w-12" />
            </div>
            <div className="space-y-1">
              <p className="font-black uppercase tracking-wider text-base">Retrieving Next Word...</p>
              <p className="text-xs text-muted-foreground">Consulting phonetic database and context sentences</p>
            </div>
          </div>
        );

      case "playing":
      case "answered":
        if (!wordData) return null;
        const activeTheme = TEAM_THEMES[currentTurn % TEAM_THEMES.length];

        return (
          <div className="w-full flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            {/* Mobile Top Score Bar (Visible on mobile/tablet, hidden on desktop lg) */}
            <div className="col-span-12 lg:hidden flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar w-full min-w-0">
              {teams.map((t, idx) => {
                const tTheme = TEAM_THEMES[idx % TEAM_THEMES.length];
                const isCurrent = idx === currentTurn;
                return (
                  <div 
                    key={idx}
                    className={cn(
                      "flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-all",
                      isCurrent 
                        ? cn(tTheme.badge, "shadow-md scale-105")
                        : t.isEliminated
                          ? "bg-destructive/10 border-destructive/30 text-destructive line-through opacity-70"
                          : "bg-muted/40 border-border/40 text-muted-foreground"
                    )}
                  >
                    <span>{t.name}</span>
                    <span className={cn("px-1.5 py-0.5 rounded-md text-[10px] font-black", isCurrent ? "bg-white/25 text-white" : "bg-muted text-foreground")}>
                      {t.score} pts
                    </span>
                    <span className={cn(
                      "px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black flex items-center gap-0.5",
                      t.isEliminated 
                        ? "bg-destructive/20 text-destructive"
                        : isCurrent 
                          ? "bg-black/20 text-white" 
                          : "bg-muted/60 text-muted-foreground"
                    )}>
                      <Timer className="w-2.5 h-2.5" />
                      {t.isEliminated ? "0s" : formatTime(t.timeLeft)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Main Tournament Arena (8 columns on lg) */}
            <div className="col-span-12 lg:col-span-8 flex flex-col gap-5 w-full min-w-0">
              {/* Arena Header HUD */}
              <div className="grid grid-cols-3 gap-2 sm:gap-4 text-center font-black uppercase tracking-wider">
                <div className="p-3 sm:p-4 bg-muted/30 rounded-2xl border border-border/40 flex flex-col items-center justify-center">
                  <span className="text-[10px] sm:text-xs text-muted-foreground font-semibold">Match Round</span>
                  <span className="text-base sm:text-2xl mt-0.5">{currentRound} / {totalRounds}</span>
                </div>

                <div className={cn(
                  "p-3 sm:p-4 rounded-2xl border flex flex-col items-center justify-center transition-all shadow-md",
                  activeTheme.badge
                )}>
                  <span className="text-[10px] sm:text-xs opacity-90 font-semibold flex items-center gap-1">
                    <Crown className="w-3 h-3" /> Turn
                  </span>
                  <span className="text-base sm:text-2xl truncate max-w-[120px] sm:max-w-[200px] mt-0.5 font-black">
                    {activeTeam.name}
                  </span>
                </div>

                <div className={cn(
                  "p-3 sm:p-4 rounded-2xl border flex flex-col items-center justify-center transition-colors",
                  !isInfiniteTime && isTimeCritical 
                    ? "bg-destructive/15 border-destructive/40 text-destructive animate-pulse"
                    : "bg-muted/30 border-border/40 text-foreground"
                )}>
                  <span className="text-[10px] sm:text-xs text-muted-foreground font-semibold flex items-center gap-1">
                    <Timer className="w-3 h-3" /> Team Clock
                  </span>
                  <span className="text-base sm:text-2xl font-mono font-black mt-0.5">
                    {isInfiniteTime ? "∞ No Limit" : formatTime(activeTimeLeft)}
                  </span>
                </div>
              </div>

              {/* Timer progress bar: Tracks round completion if infinite time, or active team clock if timed */}
              <Progress 
                value={isInfiniteTime ? Math.min(100, (currentRound / totalRounds) * 100) : Math.min(100, (activeTimeLeft / timeBankSeconds) * 100)} 
                className={cn(
                  "w-full h-2 rounded-full transition-all",
                  !isInfiniteTime && isTimeCritical ? "[&>div]:bg-destructive" : "[&>div]:bg-amber-500"
                )} 
              />

              {/* Phonetic Listening Station */}
              <div className="p-5 sm:p-8 rounded-3xl bg-card border-2 border-border/50 shadow-lg text-center flex flex-col items-center gap-5">
                <div className="space-y-1.5">
                  <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">Phonetic Station</span>
                  <h2 className="text-lg sm:text-2xl font-black uppercase tracking-tight">Listen to the Pronunciation</h2>
                </div>

                {/* Big Interactive Audio Speaker Button */}
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSpeak(wordData.word, false)}
                    disabled={isSpeaking}
                    className={cn(
                      "group relative h-20 w-20 sm:h-24 sm:w-24 rounded-full flex flex-col items-center justify-center shadow-xl transition-all duration-200 active:scale-95 cursor-pointer",
                      "bg-gradient-to-tr from-amber-500 via-amber-400 to-yellow-400 text-white hover:shadow-amber-500/30 hover:scale-105",
                      isSpeaking && "ring-4 ring-amber-400/50 ring-offset-2 ring-offset-background"
                    )}
                    title="Click to hear instant pronunciation"
                  >
                    {isSpeaking ? (
                      <div className="flex items-center gap-1 h-6">
                        <span className="w-1.5 h-3 bg-white rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                        <span className="w-1.5 h-6 bg-white rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                        <span className="w-1.5 h-4 bg-white rounded-full animate-bounce"></span>
                        <span className="w-1.5 h-5 bg-white rounded-full animate-bounce [animation-delay:-0.2s]"></span>
                      </div>
                    ) : (
                      <Volume2 className="h-8 w-8 sm:h-10 sm:w-10 group-hover:scale-110 transition-transform" />
                    )}
                  </button>
                  <span className="text-xs font-bold text-muted-foreground">
                    {isSpeaking ? "Pronouncing word..." : "Click to Speak"}
                  </span>
                </div>

                {/* Action buttons (Listen, Slow Enunciation, & Hint) */}
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 w-full">
                  <Button 
                    type="button"
                    onClick={() => handleSpeak(wordData.word, false)} 
                    disabled={isSpeaking} 
                    variant="outline"
                    className="h-11 px-4 sm:px-5 font-bold uppercase rounded-xl border-2 hover:bg-amber-500/10 hover:border-amber-500/50"
                  >
                    <Volume2 className="h-4 w-4 mr-2 text-amber-500" />
                    Replay Audio
                  </Button>
                  <Button 
                    type="button"
                    onClick={() => handleSpeak(wordData.word, true)} 
                    disabled={isSpeaking} 
                    variant="outline"
                    className="h-11 px-3 sm:px-4 font-bold uppercase rounded-xl border-2 hover:bg-amber-500/10 hover:border-amber-500/50 text-xs sm:text-sm"
                    title="Pronounce slowly with distinct phonemes"
                  >
                    <Volume1 className="h-4 w-4 mr-1.5 text-amber-500" />
                    Slow 🐢
                  </Button>
                  <Button 
                    type="button"
                    onClick={() => setShowHint(prev => !prev)} 
                    variant="secondary" 
                    className={cn(
                      "h-11 px-4 sm:px-5 font-bold uppercase rounded-xl transition-all",
                      showHint && "bg-amber-500/15 border border-amber-500/40 text-amber-600 dark:text-amber-400"
                    )}
                  >
                    <Lightbulb className="mr-2 h-4 w-4 text-amber-500"/>
                    {showHint ? "Hide Clue" : "Get Clue / Intel"}
                  </Button>
                </div>

                {/* Clue Panel */}
                {showHint && (
                  <div className="w-full p-4 sm:p-5 bg-amber-500/5 border-2 border-dashed border-amber-500/30 rounded-2xl text-left space-y-2 animate-in fade-in duration-200">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase text-amber-600 dark:text-amber-400">
                      <Lightbulb className="w-3.5 h-3.5" /> Clue & Context
                    </div>
                    <p className="text-xs sm:text-sm font-medium">
                      <span className="font-bold text-foreground">Definition:</span> {wordData.definition}
                    </p>
                    <p className="text-xs sm:text-sm font-medium italic text-muted-foreground">
                      <span className="font-bold text-foreground not-italic">Example:</span> "{maskedExample}"
                    </p>
                  </div>
                )}

                {/* Input Station */}
                <div className="w-full space-y-2 pt-2">
                  <div className="flex gap-2 sm:gap-3 w-full">
                    <Input 
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      className="h-13 sm:h-16 text-lg sm:text-2xl font-mono font-black tracking-widest uppercase text-center bg-card border-2 focus-visible:ring-amber-500 focus-visible:border-amber-500 rounded-2xl shadow-inner"
                      disabled={gameState === "answered"}
                      placeholder="TYPE SPELLING HERE..."
                      onKeyDown={(e) => e.key === 'Enter' && handleCheckAnswer()}
                      spellCheck="false"
                      autoComplete="off"
                      autoCorrect="off"
                      autoFocus
                    />
                    <Button 
                      type="button"
                      onClick={handleCheckAnswer} 
                      disabled={gameState === 'answered' || !userAnswer.trim()} 
                      className="h-13 w-13 sm:h-16 sm:w-16 rounded-2xl shrink-0 bg-gradient-to-br from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md"
                    >
                      <Send className="h-5 w-5 sm:h-6 sm:w-6" />
                    </Button>
                  </div>
                  <p className="text-[11px] text-muted-foreground font-semibold">Press Enter ↵ to submit your spelling</p>
                </div>

                {/* Result Alert with embedded Next Turn action */}
                {gameState === 'answered' && (
                  <div className="w-full space-y-3 animate-in fade-in zoom-in-95 duration-200">
                    <Alert variant={isCorrect ? "default" : "destructive"} className={cn(
                      'text-center border-2 rounded-2xl shadow-xl p-4 sm:p-6',
                      isCorrect ? 'bg-green-500/15 border-green-500/40 text-foreground' : 'bg-red-500/15 border-red-500/40 text-foreground'
                    )}>
                      {isCorrect ? <Check className="h-6 w-6 text-green-500 mx-auto" /> : <X className="h-6 w-6 text-red-500 mx-auto" />}
                      <AlertTitle className="font-black uppercase tracking-wider text-base sm:text-xl mt-1 mb-1">
                        {timedOut ? "TIME LIMIT EXPIRED! ⏰" : (isCorrect ? 'PERFECT SPELLING! 🎯' : 'INCORRECT SPELLING')}
                      </AlertTitle>
                      <AlertDescription className="font-bold text-xs sm:text-base">
                        {timedOut ? (
                          <span className="text-destructive font-black">
                            {activeTeam.name} has run out of time bank and cannot take any more turns! The correct spelling was: <span className="underline tracking-wider">{wordData.word.toUpperCase()}</span>
                          </span>
                        ) : isCorrect ? (
                          <span className="text-green-600 dark:text-green-400">
                            +1 point awarded to {activeTeam.name}! Correct spelling: <span className="underline font-black">{wordData.word.toUpperCase()}</span>
                          </span>
                        ) : (
                          <span>
                            The correct spelling was: <span className="font-black underline tracking-wider">{wordData.word.toUpperCase()}</span>
                          </span>
                        )}
                      </AlertDescription>
                    </Alert>

                    {/* Direct Next Turn button right here inside the feedback block */}
                    <Button 
                      type="button"
                      onClick={handleNextTurn} 
                      size="lg" 
                      className="w-full h-13 font-black uppercase text-base rounded-2xl shadow-lg bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600 text-white"
                    >
                      <Repeat className="mr-2 h-5 w-5"/>
                      {(() => {
                        const nextCandidate = getNextEligibleTurn(currentTurn, teams);
                        if (!nextCandidate) return "Match Complete (All Timed Out) - View Results";
                        let nextRound = currentRound;
                        if (nextCandidate.completedFullCycle) nextRound = currentRound + 1;
                        if (nextRound > totalRounds) return "Final Round Complete - View Winner";
                        return `Next: ${teams[nextCandidate.nextTurn].name}'s Turn (Round ${nextRound})`;
                      })()}
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Tournament Leaderboard Sidebar (4 columns on lg, hidden on mobile) */}
            <div className="col-span-12 lg:col-span-4 flex flex-col gap-4 w-full min-w-0">
              <div className="p-5 rounded-3xl bg-card border border-border/40 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-500" /> Live Standings
                  </h4>
                  <Badge variant="outline" className="text-[10px] font-black uppercase">{difficulty}</Badge>
                </div>

                {/* Sorted Standings */}
                <div className="space-y-2">
                  {[...teams]
                    .map((team, originalIndex) => ({ ...team, originalIndex }))
                    .sort((a, b) => {
                      if (b.score !== a.score) return b.score - a.score;
                      if (!isInfiniteTime) return b.timeLeft - a.timeLeft;
                      return 0;
                    })
                    .map((team, rank) => {
                      const theme = TEAM_THEMES[team.originalIndex % TEAM_THEMES.length];
                      const isCurrent = team.originalIndex === currentTurn;
                      return (
                        <div 
                          key={team.name}
                          className={cn(
                            "flex items-center justify-between p-3 rounded-2xl border transition-all",
                            isCurrent 
                              ? "bg-amber-500/10 border-amber-500/40 ring-2 ring-amber-500/30" 
                              : "bg-muted/20 border-border/30",
                            team.isEliminated && "opacity-60"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={cn(
                              "h-7 w-7 rounded-lg font-black text-xs flex items-center justify-center shrink-0",
                              rank === 0 ? "bg-amber-500 text-white shadow-sm" :
                              rank === 1 ? "bg-slate-400 text-white shadow-sm" :
                              rank === 2 ? "bg-amber-700 text-white shadow-sm" : "bg-muted text-muted-foreground"
                            )}>
                              {rank === 0 ? "🥇" : rank === 1 ? "🥈" : rank === 2 ? "🥉" : `${rank + 1}`}
                            </span>
                            <div className="min-w-0">
                              <p className={cn("font-black text-xs sm:text-sm truncate", team.isEliminated && "line-through text-muted-foreground")}>{team.name}</p>
                              {isCurrent && !team.isEliminated && (
                                <span className="text-[10px] font-black uppercase text-amber-500 flex items-center gap-1">
                                  ● Active Turn
                                </span>
                              )}
                              {team.isEliminated && (
                                <span className="text-[10px] font-bold uppercase text-destructive flex items-center gap-1">
                                  Out of Time
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0 ml-2">
                            <span className="font-mono font-black text-sm sm:text-base text-primary block">
                              {team.score} pts
                            </span>
                            {!isInfiniteTime && (
                              <span className={cn(
                                "text-[10px] font-mono font-bold block",
                                team.isEliminated ? "text-destructive" : "text-muted-foreground"
                              )}>
                                {team.isEliminated ? "0s" : formatTime(team.timeLeft)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Match Statistics & Control */}
              <div className="p-4 rounded-2xl bg-muted/20 border border-border/30 text-xs space-y-3">
                <div className="flex justify-between items-center text-muted-foreground font-semibold">
                  <span>Match Round:</span>
                  <span className="font-mono font-bold text-foreground">{currentRound} / {totalRounds}</span>
                </div>
                <div className="flex justify-between items-center text-muted-foreground font-semibold">
                  <span>Team Match Clock:</span>
                  <span className="font-mono font-bold text-foreground">
                    {isInfiniteTime ? "∞ No Limit" : formatTime(timeBankSeconds)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-muted-foreground font-semibold">
                  <span>Words in Bank:</span>
                  <span className="font-mono font-bold text-foreground">{usedWords.length} used</span>
                </div>
                {gameState === 'playing' && (
                  <Button 
                    type="button"
                    onClick={handleNextTurn} 
                    variant="outline" 
                    size="sm" 
                    className="w-full h-9 rounded-xl font-bold text-xs"
                  >
                    <SkipForward className="mr-1.5 h-3.5 w-3.5" /> Skip Word
                  </Button>
                )}
              </div>
            </div>
          </div>
        );

      case "finished":
        const sortedTeams = [...teams].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (!isInfiniteTime) return b.timeLeft - a.timeLeft;
          return 0;
        });
        const winner = sortedTeams[0];
        const isTie = sortedTeams.length > 1 && sortedTeams[0].score === sortedTeams[1].score && sortedTeams[0].score > 0;

        return (
          <div className="w-full flex-1 flex flex-col items-center justify-center gap-6 p-6 sm:p-10 lg:p-12 bg-gradient-to-br from-amber-950/20 via-card/75 to-orange-950/15 backdrop-blur-md border border-amber-500/30 rounded-3xl shadow-2xl text-center animate-in zoom-in-95 duration-300">
            <div className="relative">
              <Trophy className="text-amber-400 drop-shadow-[0_0_25px_rgba(251,191,36,0.6)] h-20 w-20 sm:h-24 sm:w-24 animate-pulse mx-auto"/>
              <Crown className="w-8 h-8 text-amber-500 absolute -top-3 -right-2 animate-bounce" />
            </div>

            <div className="space-y-2">
              <Badge variant="outline" className={cn(
                "font-black uppercase tracking-wider px-3 py-1",
                allTimedOut ? "bg-destructive/10 text-destructive border-destructive/30" : "bg-amber-500/10 text-amber-500 border-amber-500/30"
              )}>
                {allTimedOut ? "⏱️ Match Ended: All Teams Out of Time" : `🏆 Final Round Complete (${totalRounds}/${totalRounds})`}
              </Badge>
              <h2 className="font-black uppercase tracking-tight text-2xl sm:text-4xl">Competition Over!</h2>
              <p className="font-black text-amber-500 uppercase text-base sm:text-xl">
                {isTie ? `🤝 Tied Championship: ${sortedTeams.filter(t => t.score === winner.score).map(t => t.name).join(' & ')} (${winner.score} pts)!` : `🎉 ${winner.name} Champion (${winner.score} pts)! 🎉`}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {isInfiniteTime 
                  ? "Rankings determined by total correct spellings across all rounds." 
                  : "Rankings determined by total correct spellings and remaining match time bank."}
              </p>
            </div>

            {/* Podium Cards */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sortedTeams.map((team, idx) => (
                <div 
                  key={team.name} 
                  className={cn(
                    "flex items-center justify-between p-4 rounded-2xl border transition-all",
                    idx === 0 
                      ? "bg-amber-500/15 border-amber-500/40 shadow-md ring-2 ring-amber-500/20" 
                      : "bg-muted/30 border-border/30"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl">
                      {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : "🎖️"}
                    </span>
                    <div className="text-left">
                      <p className="font-black text-sm sm:text-base flex items-center gap-1.5">
                        {team.name}
                        {team.isEliminated && (
                          <span className="text-[10px] font-bold text-destructive uppercase">(Timed Out)</span>
                        )}
                      </p>
                      <p className="text-[11px] text-muted-foreground uppercase">{idx === 0 ? "1st Place Winner" : `${idx + 1}th Place`}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-black text-lg text-primary block">{team.score} pts</span>
                    {!isInfiniteTime && (
                      <span className="text-[10px] font-mono text-muted-foreground font-semibold block">
                        {team.isEliminated ? "0s left" : `${formatTime(team.timeLeft)} left`}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full pt-2">
              <Button 
                type="button"
                onClick={handleStartGame} 
                className="flex-1 h-13 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600 text-white font-black uppercase tracking-wider rounded-xl shadow-lg"
              >
                <Repeat className="mr-2 h-4 w-4" /> Rematch with Same Teams
              </Button>
              <Button 
                type="button"
                onClick={() => setGameState('setup')} 
                variant="outline" 
                className="h-13 px-6 font-black uppercase tracking-wider rounded-xl"
              >
                New Tournament Setup
              </Button>
            </div>
          </div>
        );

      default:
        return (
          <div className="w-full flex-1 flex flex-col justify-center gap-6 sm:gap-8 py-4">
            <div className={cn(
              "w-full rounded-3xl bg-gradient-to-br from-amber-950/30 via-card/70 to-orange-950/25 backdrop-blur-md border border-amber-500/30 shadow-2xl p-6 sm:p-10 lg:p-14 text-center flex flex-col items-center gap-5 sm:gap-7",
              isFullscreen && "p-10 sm:p-16 gap-8"
            )}>
              <div className="p-4 rounded-3xl bg-amber-500/15 text-amber-500 border border-amber-500/25">
                <Icon className="w-12 h-12 sm:w-14 sm:h-14" />
              </div>
              <div className="space-y-3 max-w-3xl">
                <h3 className={cn("text-2xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight", isFullscreen && "text-4xl sm:text-5xl lg:text-6xl")}>Arena Awaits</h3>
                <p className={cn("text-sm sm:text-lg lg:text-xl text-muted-foreground leading-relaxed", isFullscreen && "text-xl sm:text-2xl")}>Ready to prove your spelling dominance? Form teams, hear native pronunciation, and compete for the crown!</p>
              </div>
              <Button 
                type="button"
                onClick={() => setGameState('instructions')} 
                size="lg"
                className={cn("w-full sm:w-auto h-12 sm:h-14 px-8 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600 text-white font-black shadow-lg rounded-2xl uppercase tracking-wider text-sm sm:text-base", isFullscreen && "h-16 px-12 text-xl")}
              >
                <Sparkles className="mr-2 h-5 w-5" /> Initialize Bee
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-amber-500/20 flex flex-col gap-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-amber-500">01 · Crystal Audio</span>
                <p className="text-sm text-muted-foreground">Instant natural speech synthesis with normal and slow enunciation modes.</p>
              </div>
              <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-indigo-500/20 flex flex-col gap-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-400">02 · Team Chess Clock</span>
                <p className="text-sm text-muted-foreground">Play untimed or enable per-team time banks for high-stakes blitz rounds.</p>
              </div>
              <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-emerald-500/20 flex flex-col gap-1.5">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-400">03 · Live Standings</span>
                <p className="text-sm text-muted-foreground">Track up to 4 competing teams with real-time leaderboard rankings.</p>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <Card className={cn(
        "w-full flex-1 min-h-[calc(100dvh-4.5rem)] max-w-full flex flex-col justify-between overflow-y-auto overflow-x-hidden rounded-2xl md:rounded-3xl border border-amber-500/20 shadow-2xl bg-card/85 backdrop-blur-md transition-all duration-300",
        isFullscreen && "fixed inset-0 z-50 min-h-screen rounded-none border-none max-w-none p-2 sm:p-6 bg-background"
      )}>
      <CardHeader className="text-center relative shrink-0 px-4 sm:px-8 lg:px-12 pt-5 pb-3 border-b border-amber-500/10 bg-gradient-to-b from-amber-500/5 to-transparent">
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
            <Icon className="w-10 h-10 sm:w-12 sm:h-12 text-amber-500" />
          </div>
        )}
        <CardTitle className={cn("font-black tracking-tight uppercase px-12", isFullscreen ? "text-3xl sm:text-4xl md:text-5xl" : "text-xl sm:text-3xl md:text-4xl")}>{game.title}</CardTitle>
        <CardDescription className={cn("text-xs sm:text-sm md:text-base max-w-2xl mx-auto", isFullscreen && "sm:text-xl mt-1")}>{game.description}</CardDescription>
        {gameState !== 'setup' && gameState !== 'idle' && (
          <div className="flex justify-center pt-2">
            <Badge variant="outline" className="text-xs sm:text-sm px-3 py-0.5 border-amber-500/30 text-amber-600 dark:text-amber-400 font-bold">{difficulty.toUpperCase()}</Badge>
          </div>
        )}
      </CardHeader>
      <CardContent className="flex-1 flex flex-col items-stretch justify-center px-4 sm:px-8 lg:px-12 py-5 sm:py-8 w-full overflow-y-auto overflow-x-hidden custom-scrollbar">
        {renderContent()}
      </CardContent>
      <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-3 px-4 sm:px-8 lg:px-12 py-4 sm:py-5 border-t border-border/15 w-full shrink-0">
        <Button variant="outline" asChild className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
          <Link href="/games">Back to Library</Link>
        </Button>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
          {gameState === 'playing' && (
            <Button type="button" onClick={handleNextTurn} variant="secondary" className="w-full sm:w-auto h-11 sm:h-12 px-6 rounded-xl font-bold">
              <SkipForward className="mr-2 h-4 w-4"/> Skip Word
            </Button>
          )}
          {gameState === 'answered' && (
            <Button type="button" onClick={handleNextTurn} className="w-full sm:w-auto h-11 sm:h-12 px-6 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-600 hover:to-orange-600 text-white font-black shadow-lg rounded-xl">
              <Repeat className="mr-2 h-4 w-4"/>Next Turn
            </Button>
          )}
          {gameState !== 'idle' && gameState !== 'instructions' && gameState !== 'setup' && (
            <Button type="button" variant="ghost" onClick={handleClearHistory} title="Clear used word history" className="w-full sm:w-auto h-11 sm:h-12 px-4 rounded-xl text-xs sm:text-sm">
              <RotateCcw className="mr-2 h-4 w-4"/>Clear History
            </Button>
          )}
        </div>
      </CardFooter>
    </Card>
  );
}

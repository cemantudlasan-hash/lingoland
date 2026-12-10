"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import {
  ArrowLeft,
  Bot,
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Gavel,
  Globe2,
  GraduationCap,
  Loader2,
  Maximize,
  Minimize,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trophy,
  User,
  Volume2,
  VolumeX,
  XOctagon,
} from "lucide-react";

import { getGameBySlug } from "@/lib/games";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  calibrateAndStartDebate,
  runDebateRound,
  evaluateDebateClosing,
} from "@/ai/flows/english-debate";
import type {
  DebateSetupOutput,
  DebateScorecardOutput,
} from "@/ai/flows/schemas/english-debate-schema";

type Phase =
  | "onboarding"
  | "calibrating"
  | "setup_briefing"
  | "debating"
  | "judging"
  | "scorecard";

type ChatMessage = {
  id: string;
  speaker: "user" | "ai" | "moderator";
  round: number;
  label: string;
  text: string;
  followUp?: string;
};

const QUICK_COUNTRIES = [
  "Thailand",
  "Japan",
  "Vietnam",
  "South Korea",
  "Philippines",
  "Indonesia",
  "Brazil",
  "Mexico",
];

const QUICK_GRADES = [
  "Prathom 6",
  "Grade 6",
  "Year 7",
  "Form 2",
  "Mattayom 3",
  "Senior High",
  "University",
];

const SHORT_TIMER_PRESETS = [3, 5, 10]; // 3-10 minutes
const LONG_TIMER_PRESETS = [15, 20, 30]; // 10-30 minutes

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function EnglishDebateGame({
  slug,
  onToggleFullscreen,
}: {
  slug: string;
  onToggleFullscreen?: () => void;
}) {
  const game = getGameBySlug(slug);
  const { toast } = useToast();

  const [phase, setPhase] = React.useState<Phase>("onboarding");
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  // Step 1: Onboarding
  const [country, setCountry] = React.useState("");
  const [gradeLevel, setGradeLevel] = React.useState("");

  // Step 2: Calibration & Match Setup
  const [setupData, setSetupData] = React.useState<DebateSetupOutput | null>(null);
  const [usedTopics, setUsedTopics] = React.useState<string[]>([]);

  // Timer State (3-10 min & 10-30 min + manual extend)
  const [selectedMinutes, setSelectedMinutes] = React.useState<number>(5);
  const [customMinutesInput, setCustomMinutesInput] = React.useState<string>("");
  const [secondsLeft, setSecondsLeft] = React.useState<number>(5 * 60);
  const [timerRunning, setTimerRunning] = React.useState<boolean>(false);
  const [extendMinutesInput, setExtendMinutesInput] = React.useState<string>("2");

  // Step 3: Gameplay Loop (Rounds 1 -> 2 -> 3)
  const [currentRound, setCurrentRound] = React.useState<1 | 2 | 3>(1);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [draft, setDraft] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [scorecard, setScorecard] = React.useState<DebateScorecardOutput | null>(null);

  // Teacher Host & Accessibility Controls
  const [ttsEnabled, setTtsEnabled] = React.useState(false);
  const [isListening, setIsListening] = React.useState(false);
  const [teacherHintOpen, setTeacherHintOpen] = React.useState(true);

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const chatEndRef = React.useRef<HTMLDivElement | null>(null);
  const recognitionRef = React.useRef<any>(null);

  React.useEffect(() => {
    const syncFullscreen = () => {
      const fsContainer = rootRef.current?.closest("[data-fullscreen-container]");
      const cssFs = fsContainer?.getAttribute("data-fullscreen-container") === "true";
      setIsFullscreen(!!document.fullscreenElement || cssFs);
    };

    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);

    const fsContainer = rootRef.current?.closest("[data-fullscreen-container]");
    let observer: MutationObserver | null = null;
    if (fsContainer) {
      observer = new MutationObserver(syncFullscreen);
      observer.observe(fsContainer, {
        attributes: true,
        attributeFilter: ["data-fullscreen-container"],
      });
    }

    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      observer?.disconnect();
    };
  }, []);

  React.useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, phase]);

  // Live Debate Countdown Timer
  React.useEffect(() => {
    if (phase !== "debating" || !timerRunning) return;
    if (secondsLeft <= 0) {
      setTimerRunning(false);
      toast({
        title: "Debate Timer Finished",
        description: "Time is up! You can extend the timer manually or End Debate.",
      });
      return;
    }
    const id = setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(id);
  }, [phase, timerRunning, secondsLeft, toast]);

  React.useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  if (!game) return <div>Game not found</div>;
  const Icon = game.icon;

  const speakText = (text: string) => {
    if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast({
        variant: "destructive",
        title: "Voice input unavailable",
        description: "Your browser does not support Web Speech Recognition. Please type your argument.",
      });
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setDraft((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const sentenceCount = React.useMemo(() => {
    const trimmed = draft.trim();
    if (!trimmed) return 0;
    return trimmed
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean).length;
  }, [draft]);

  const startCalibration = async (
    targetCountry = country,
    targetGrade = gradeLevel,
    topicsToAvoid = usedTopics
  ) => {
    const cleanCountry = targetCountry.trim();
    const cleanGrade = targetGrade.trim();

    if (!cleanCountry || !cleanGrade) {
      toast({
        variant: "destructive",
        title: "Missing details",
        description: "Please enter both your country and your grade or school year.",
      });
      return;
    }

    setTimerRunning(false);
    setPhase("calibrating");
    setScorecard(null);
    setMessages([]);
    setDraft("");
    setCurrentRound(1);

    try {
      const result = await calibrateAndStartDebate({
        country: cleanCountry,
        gradeLevel: cleanGrade,
        usedTopics: topicsToAvoid,
      });

      setSetupData(result);
      setUsedTopics((prev) =>
        prev.includes(result.topic) ? prev : [...prev, result.topic]
      );
      setPhase("setup_briefing");
      speakText(
        `Debate topic: ${result.topic}. You are on the ${result.userSide} side. Please write your opening argument in 2 to 4 sentences.`
      );
    } catch (err) {
      console.error("Failed to calibrate debate:", err);
      toast({
        variant: "destructive",
        title: "Calibration failed",
        description: "Could not generate a debate match. Please try again.",
      });
      setPhase("onboarding");
    }
  };

  const handleSelectPresetMinutes = (mins: number) => {
    setSelectedMinutes(mins);
    setCustomMinutesInput("");
  };

  const handleApplyCustomStartMinutes = () => {
    const parsed = Number(customMinutesInput);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 60) {
      toast({
        variant: "destructive",
        title: "Invalid duration",
        description: "Enter a timer between 1 and 60 minutes.",
      });
      return;
    }
    setSelectedMinutes(Math.round(parsed));
  };

  const handleBeginDebate = () => {
    const customParsed = Number(customMinutesInput);
    const activeMinutes =
      customMinutesInput.trim() && Number.isFinite(customParsed) && customParsed >= 1 && customParsed <= 60
        ? Math.round(customParsed)
        : selectedMinutes;
    setSelectedMinutes(activeMinutes);
    setSecondsLeft(activeMinutes * 60);
    setTimerRunning(true);
    setPhase("debating");
  };

  const handleExtendTimer = (extraMinutes: number) => {
    if (!Number.isFinite(extraMinutes) || extraMinutes <= 0) return;
    setSecondsLeft((prev) => prev + Math.round(extraMinutes * 60));
    setTimerRunning(true);
    toast({
      title: `Timer extended +${extraMinutes} min`,
      description: "Extra debate time added by teacher.",
    });
  };

  const handleEndDebateToCalibrate = () => {
    setTimerRunning(false);
    startCalibration(country, gradeLevel, usedTopics);
  };

  const handleSubmitArgument = async () => {
    if (!setupData || isSubmitting) return;
    const argumentText = draft.trim();
    if (!argumentText) {
      toast({
        variant: "destructive",
        title: "Empty argument",
        description: "Write your argument before submitting.",
      });
      return;
    }

    const roundLabel =
      currentRound === 1
        ? "Round 1 · Opening"
        : currentRound === 2
        ? "Round 2 · Rebuttal"
        : "Round 3 · Closing";

    const userMsg: ChatMessage = {
      id: `user-${currentRound}-${Date.now()}`,
      speaker: "user",
      round: currentRound,
      label: `${roundLabel} (${setupData.userSide})`,
      text: argumentText,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setDraft("");
    setIsSubmitting(true);

    try {
      const apiHistory = messages
        .filter((m) => m.speaker === "user" || m.speaker === "ai")
        .map((m) => ({
          speaker: m.speaker as "user" | "ai",
          round: m.round,
          text: m.followUp ? `${m.text} ${m.followUp}` : m.text,
        }));

      if (currentRound === 1 || currentRound === 2) {
        const turnResult = await runDebateRound({
          country: country.trim(),
          gradeLevel: gradeLevel.trim(),
          mappedLevel: setupData.mappedLevel,
          topic: setupData.topic,
          userSide: setupData.userSide,
          aiSide: setupData.aiSide,
          round: currentRound,
          history: apiHistory,
          userArgument: argumentText,
        });

        const aiMsg: ChatMessage = {
          id: `ai-${currentRound}-${Date.now()}`,
          speaker: "ai",
          round: currentRound,
          label: `AI (${setupData.aiSide}) · ${
            currentRound === 1 ? "Counter & Challenge" : "Rebuttal & New Angle"
          }`,
          text: turnResult.aiResponse,
          followUp: turnResult.followUpOrPrompt,
        };

        setMessages((prev) => [...prev, aiMsg]);
        speakText(`${turnResult.aiResponse} ${turnResult.followUpOrPrompt}`);
        setCurrentRound(currentRound === 1 ? 2 : 3);
      } else {
        setTimerRunning(false);
        setPhase("judging");
        const result = await evaluateDebateClosing({
          country: country.trim(),
          gradeLevel: gradeLevel.trim(),
          mappedLevel: setupData.mappedLevel,
          topic: setupData.topic,
          userSide: setupData.userSide,
          aiSide: setupData.aiSide,
          history: apiHistory,
          closingArgument: argumentText,
        });

        setScorecard(result);
        setPhase("scorecard");
        speakText(
          `${result.thankYouMessage} Argument strength: ${result.argumentStrengthScore} out of 10. English and vocabulary: ${result.englishVocabScore} out of 10. Winner: ${result.winner}.`
        );

        if (result.winner === "User") {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
          });
        }
      }
    } catch (err) {
      console.error("Debate round error:", err);
      toast({
        variant: "destructive",
        title: "Connection issue",
        description: "Could not process this debate turn. Please try again.",
      });
      if (currentRound === 3) {
        setPhase("debating");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePlayAgainSameStudent = () => {
    startCalibration(country, gradeLevel, usedTopics);
  };

  const handleResetAll = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setTimerRunning(false);
    setPhase("onboarding");
    setSetupData(null);
    setMessages([]);
    setDraft("");
    setScorecard(null);
    setCurrentRound(1);
    setUsedTopics([]);
  };

  const roundProgress =
    phase === "scorecard"
      ? 100
      : phase === "debating"
      ? currentRound === 1
        ? 25
        : currentRound === 2
        ? 60
        : 90
      : 0;

  return (
    <div
      ref={rootRef}
      className={cn(
        "w-full flex flex-col flex-1 min-w-0 rounded-none",
        isFullscreen ? "h-[100dvh] max-h-[100dvh] overflow-hidden" : "min-h-[calc(100dvh-4.5rem)]"
      )}
    >
      <Card
        className={cn(
          "w-full flex-1 flex flex-col justify-between min-w-0 overflow-hidden rounded-none border-border/30 shadow-2xl transition-all duration-300",
          isFullscreen ? "h-full border-none bg-background" : "bg-card/85 backdrop-blur-md"
        )}
      >
        {/* Top Moderator & Navigation Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3 border-b border-border/20 bg-muted/25">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="rounded-none gap-1.5 text-xs text-muted-foreground hover:text-foreground px-2 h-8 shrink-0"
            >
              <Link href="/games">
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden xs:inline">Games</span>
              </Link>
            </Button>

            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 rounded-none bg-cyan-500/15 border border-cyan-500/30 shrink-0">
                <Icon className="w-4 h-4 text-cyan-400" />
              </div>
              <span className="font-black uppercase tracking-tight text-xs sm:text-sm md:text-base bg-gradient-to-r from-emerald-300 via-cyan-300 to-purple-400 bg-clip-text text-transparent truncate">
                {game.title}
              </span>
            </div>

            <Badge
              variant="outline"
              className="hidden lg:inline-flex rounded-none items-center gap-1 text-[10px] font-bold uppercase tracking-wider border-cyan-500/40 text-cyan-400 bg-cyan-500/10 shrink-0"
            >
              <ShieldCheck className="h-3 w-3" /> Teacher Host &amp; Moderator
            </Badge>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTtsEnabled((v) => !v)}
              className={cn(
                "rounded-none h-8 px-2 sm:px-2.5 gap-1 text-xs",
                ttsEnabled ? "text-emerald-400 bg-emerald-500/10" : "text-muted-foreground"
              )}
              title="Toggle AI Voice Read-Aloud"
            >
              {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="hidden sm:inline text-[11px] font-bold">
                {ttsEnabled ? "Voice On" : "Voice Off"}
              </span>
            </Button>

            {phase !== "onboarding" && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetAll}
                className="rounded-none text-[11px] sm:text-xs text-rose-400 border-rose-500/30 hover:bg-rose-500/10 gap-1 h-8 px-2 sm:px-2.5"
              >
                <XOctagon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Change Student</span>
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              className="rounded-none h-8 px-2 gap-1 text-muted-foreground hover:text-foreground"
              onClick={onToggleFullscreen}
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
              <span className="text-[10px] font-bold uppercase">
                {isFullscreen ? "Exit" : "Full"}
              </span>
            </Button>
          </div>
        </div>

        {/* Full-Bleed Main Content Area */}
        <CardContent className="flex-1 min-h-0 min-w-0 w-full flex flex-col overflow-y-auto overflow-x-hidden p-3 sm:p-5 lg:p-6">
          <AnimatePresence mode="wait">
            {/* STEP 1: ONBOARDING */}
            {phase === "onboarding" && (
              <motion.div
                key="onboarding"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="w-full flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch"
              >
                {/* Left: Nano Banana 3 Visual Showcase */}
                <div className="lg:col-span-5 xl:col-span-6 relative rounded-none overflow-hidden border border-cyan-500/25 bg-[#0a0a1f] flex flex-col justify-end min-h-[190px] sm:min-h-[260px] lg:min-h-full shadow-xl">
                  <img
                    src="/images/english-debate-arena.jpg"
                    alt="English Debate Game Arena"
                    className="absolute inset-0 w-full h-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060614] via-[#060614]/50 to-transparent" />
                  <div className="relative z-10 p-4 sm:p-6 lg:p-8 space-y-2 text-left">
                    <Badge className="rounded-none bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 text-[10px] sm:text-xs uppercase tracking-widest">
                      1-on-1 Interactive Arena
                    </Badge>
                    <h2 className="text-lg sm:text-2xl lg:text-3xl font-black text-white leading-tight break-words">
                      Host, Moderate &amp; Debate Live
                    </h2>
                    <p className="text-xs sm:text-sm lg:text-base text-slate-200 leading-relaxed max-w-xl">
                      {game.description}
                    </p>
                  </div>
                </div>

                {/* Right: Step 1 Two Quick Questions */}
                <div className="lg:col-span-7 xl:col-span-6 p-4 sm:p-6 lg:p-8 rounded-none bg-muted/30 border border-border/40 flex flex-col justify-between gap-4 sm:gap-6 text-left min-w-0">
                  <div className="space-y-4 sm:space-y-5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm sm:text-base lg:text-lg font-black uppercase tracking-wider text-primary flex items-center gap-2">
                        <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-cyan-400 shrink-0" />
                        <span>Step 1: Quick Onboarding</span>
                      </h3>
                      <Badge variant="secondary" className="rounded-none text-[10px] sm:text-xs font-mono shrink-0">
                        2 Questions
                      </Badge>
                    </div>

                    {/* Question 1 */}
                    <div className="space-y-2 min-w-0">
                      <label className="text-xs sm:text-sm lg:text-base font-bold flex items-center gap-2 text-foreground">
                        <Globe2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>1. What country are you from?</span>
                      </label>
                      <Input
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        placeholder="e.g., Thailand, Japan, Philippines, Brazil..."
                        className="rounded-none bg-background/80 h-10 sm:h-12 text-sm sm:text-base w-full"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_COUNTRIES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setCountry(c)}
                            className={cn(
                              "rounded-none px-2.5 py-1 text-[11px] sm:text-xs font-semibold border transition-all",
                              country === c
                                ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                                : "bg-background/50 border-border/50 text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Question 2 */}
                    <div className="space-y-2 min-w-0">
                      <label className="text-xs sm:text-sm lg:text-base font-bold flex items-center gap-2 text-foreground">
                        <GraduationCap className="h-4 w-4 text-purple-400 shrink-0" />
                        <span>2. What grade or school year are you currently in?</span>
                      </label>
                      <Input
                        value={gradeLevel}
                        onChange={(e) => setGradeLevel(e.target.value)}
                        placeholder="e.g., Grade 6, Prathom 6, Year 7, Form 2, Senior High, University..."
                        className="rounded-none bg-background/80 h-10 sm:h-12 text-sm sm:text-base w-full"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_GRADES.map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setGradeLevel(g)}
                            className={cn(
                              "rounded-none px-2.5 py-1 text-[11px] sm:text-xs font-semibold border transition-all",
                              gradeLevel === g
                                ? "bg-purple-500/20 border-purple-400 text-purple-300"
                                : "bg-background/50 border-border/50 text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <Button
                    onClick={() => startCalibration()}
                    size="lg"
                    disabled={!country.trim() || !gradeLevel.trim()}
                    className="rounded-none w-full h-11 sm:h-13 font-black uppercase tracking-wider text-xs sm:text-sm bg-gradient-to-r from-emerald-500 via-cyan-500 to-indigo-600 text-white shadow-lg hover:opacity-95 shrink-0"
                  >
                    <Gavel className="mr-2 h-4 w-4 shrink-0" />
                    <span className="truncate">Calibrate &amp; Generate Debate Match</span>
                  </Button>
                </div>
              </motion.div>
            )}

            {/* CALIBRATING / LOADING */}
            {phase === "calibrating" && (
              <motion.div
                key="calibrating"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-full flex-1 flex flex-col items-center justify-center py-12 gap-4 text-center"
              >
                <Loader2 className="h-12 w-12 animate-spin text-cyan-400" />
                <div className="space-y-1 px-4">
                  <p className="text-base sm:text-xl font-black uppercase tracking-wider break-words">
                    Calibrating Match for {country} · {gradeLevel}
                  </p>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Mapping CEFR level, crafting a balanced local motion, and assigning sides...
                  </p>
                </div>
              </motion.div>
            )}

            {/* STEP 2: MATCH BRIEFING (CENTERED LARGE TOPIC + TIMER SELECTION) */}
            {phase === "setup_briefing" && setupData && (
              <motion.div
                key="setup_briefing"
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="w-full flex-1 flex flex-col min-w-0"
              >
                <div className="w-full flex-1 rounded-none border border-cyan-500/30 bg-gradient-to-br from-slate-900/95 via-slate-900/80 to-indigo-950/75 p-4 sm:p-6 lg:p-8 shadow-2xl flex flex-col justify-between gap-5 text-left min-w-0">
                  {/* Top Setup Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Scale className="h-5 w-5 text-cyan-400 shrink-0" />
                      <h3 className="text-sm sm:text-lg lg:text-xl font-black uppercase tracking-wider text-white truncate">
                        Match Setup &amp; Calibration
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className="rounded-none bg-white/10 text-slate-200 border border-white/20 text-xs">
                        {gradeLevel} ({setupData.mappedLevel})
                      </Badge>
                      <Badge
                        className={cn(
                          "rounded-none font-black uppercase px-2.5 py-0.5",
                          setupData.userSide === "PRO"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                            : "bg-rose-500/20 text-rose-300 border border-rose-400/40"
                        )}
                      >
                        Your Side: {setupData.userSide}
                      </Badge>
                      <Badge
                        className={cn(
                          "rounded-none font-black uppercase px-2.5 py-0.5",
                          setupData.aiSide === "PRO"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
                            : "bg-rose-500/20 text-rose-300 border border-rose-400/40"
                        )}
                      >
                        AI&apos;s Side: {setupData.aiSide}
                      </Badge>
                    </div>
                  </div>

                  {/* CENTERPIECE: BIG DEBATE TOPIC IN THE UNUSED CENTER SPACE */}
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-3 py-6 sm:py-10 bg-white/[0.03] border border-cyan-400/25 min-w-0">
                    <span className="text-[11px] sm:text-xs font-black uppercase tracking-[0.25em] text-amber-300 mb-3">
                      Debate Topic
                    </span>
                    <h2 className="text-xl sm:text-3xl lg:text-4xl xl:text-5xl font-black text-white leading-tight max-w-5xl break-words">
                      &ldquo;{setupData.topic}&rdquo;
                    </h2>
                    <p className="mt-4 text-xs sm:text-sm lg:text-base text-cyan-200 max-w-3xl break-words">
                      {setupData.openingPrompt}
                    </p>
                  </div>

                  {/* Bottom Grid: Vocabulary + Debate Timer Picker */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-w-0">
                    {/* Helpful Vocabulary (3 Words) */}
                    <div className="lg:col-span-7 p-4 bg-white/5 border border-white/10 space-y-2 min-w-0">
                      <div className="text-xs font-black uppercase tracking-wider text-sky-300 flex items-center gap-2">
                        <BookOpen className="h-4 w-4 shrink-0" />
                        <span>Helpful Vocabulary (3 Words)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {setupData.vocabulary.map((v) => (
                          <div
                            key={v.word}
                            className="p-2.5 bg-background/50 border border-white/10 min-w-0 break-words"
                          >
                            <div className="font-black text-sm text-cyan-300">{v.word}</div>
                            <div className="text-xs text-slate-300 leading-snug mt-0.5">
                              {v.definition}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Teacher Timer Selector (3-10 min & 10-30 min) */}
                    <div className="lg:col-span-5 p-4 bg-white/5 border border-white/10 space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                          <Clock className="h-4 w-4 shrink-0" /> Debate Timer
                        </span>
                        <span className="text-xs font-mono font-bold text-white">
                          Selected: {selectedMinutes} min
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] uppercase font-bold text-slate-400 w-16 shrink-0">
                            3–10m:
                          </span>
                          {SHORT_TIMER_PRESETS.map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => handleSelectPresetMinutes(m)}
                              className={cn(
                                "rounded-none px-2.5 py-1 text-xs font-bold border transition-colors",
                                selectedMinutes === m && !customMinutesInput
                                  ? "bg-emerald-500/25 border-emerald-400 text-emerald-200"
                                  : "bg-background/50 border-white/15 text-slate-300 hover:text-white"
                              )}
                            >
                              {m}m
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] uppercase font-bold text-slate-400 w-16 shrink-0">
                            10–30m:
                          </span>
                          {LONG_TIMER_PRESETS.map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => handleSelectPresetMinutes(m)}
                              className={cn(
                                "rounded-none px-2.5 py-1 text-xs font-bold border transition-colors",
                                selectedMinutes === m && !customMinutesInput
                                  ? "bg-cyan-500/25 border-cyan-400 text-cyan-200"
                                  : "bg-background/50 border-white/15 text-slate-300 hover:text-white"
                              )}
                            >
                              {m}m
                            </button>
                          ))}
                          <div className="flex items-center gap-1 ml-auto">
                            <Input
                              type="number"
                              min={1}
                              max={60}
                              value={customMinutesInput}
                              onChange={(e) => setCustomMinutesInput(e.target.value)}
                              placeholder="Custom"
                              className="rounded-none h-7 w-20 text-xs bg-background/70 px-2"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={handleApplyCustomStartMinutes}
                              className="rounded-none h-7 px-2 text-[11px] font-bold"
                            >
                              Set
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3 pt-1 shrink-0">
                    <Button
                      onClick={handleBeginDebate}
                      size="lg"
                      className="rounded-none flex-1 h-11 sm:h-12 font-black uppercase bg-gradient-to-r from-emerald-500 to-cyan-600 text-white shadow-lg text-xs sm:text-sm"
                    >
                      <Play className="mr-2 h-4 w-4" /> Enter Game &amp; Start {selectedMinutes}m Timer
                    </Button>
                    <Button
                      onClick={handlePlayAgainSameStudent}
                      variant="outline"
                      size="lg"
                      className="rounded-none h-11 sm:h-12 font-bold uppercase text-xs sm:text-sm"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" /> Reroll Topic
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 3: DEBATING (BIG CENTERED TOPIC + LIVE EXTENDABLE TIMER + END DEBATE BUTTON) */}
            {(phase === "debating" || phase === "judging") && setupData && (
              <motion.div
                key="debating"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full flex-1 min-h-0 flex flex-col gap-3 sm:gap-4 min-w-0"
              >
                {/* Match HUD + Teacher Timer & End Debate Controls */}
                <div className="shrink-0 rounded-none border border-border/40 bg-muted/30 p-3 sm:p-4 space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <Badge className="rounded-none bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold text-[11px] sm:text-xs">
                        You: {setupData.userSide}
                      </Badge>
                      <Badge className="rounded-none bg-purple-500/15 text-purple-400 border border-purple-500/30 font-bold text-[11px] sm:text-xs">
                        AI: {setupData.aiSide}
                      </Badge>
                      <Badge variant="outline" className="rounded-none text-[10px] sm:text-[11px] font-mono">
                        {setupData.mappedLevel}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-black uppercase tracking-wider text-cyan-400 ml-1">
                        <Flame className="h-3.5 w-3.5 shrink-0" />
                        Round {currentRound}/3
                      </span>
                    </div>

                    {/* Teacher Timer + Manual Extend + End Debate */}
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <div
                        className={cn(
                          "flex items-center gap-1.5 px-2.5 py-1 border font-mono text-xs sm:text-sm font-black",
                          secondsLeft <= 30
                            ? "bg-rose-500/20 border-rose-500 text-rose-300 animate-pulse"
                            : "bg-background/70 border-cyan-500/40 text-cyan-300"
                        )}
                      >
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>{formatClock(secondsLeft)}</span>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setTimerRunning((r) => !r)}
                        className="rounded-none h-8 px-2 text-xs font-bold"
                        title={timerRunning ? "Pause Timer" : "Resume Timer"}
                      >
                        {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleExtendTimer(1)}
                        className="rounded-none h-8 px-2 text-[11px] font-bold"
                      >
                        +1m
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleExtendTimer(3)}
                        className="rounded-none h-8 px-2 text-[11px] font-bold"
                      >
                        +3m
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleExtendTimer(5)}
                        className="rounded-none h-8 px-2 text-[11px] font-bold"
                      >
                        +5m
                      </Button>

                      <div className="hidden sm:flex items-center gap-1">
                        <Input
                          type="number"
                          min={1}
                          max={30}
                          value={extendMinutesInput}
                          onChange={(e) => setExtendMinutesInput(e.target.value)}
                          className="rounded-none h-8 w-14 text-xs bg-background/70 px-1.5"
                          aria-label="Custom extend minutes"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleExtendTimer(Number(extendMinutesInput))}
                          className="rounded-none h-8 px-2 text-[11px] font-bold gap-1"
                        >
                          <Plus className="h-3 w-3" /> Add
                        </Button>
                      </div>

                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={handleEndDebateToCalibrate}
                        className="rounded-none h-8 px-3 text-xs font-black uppercase gap-1.5"
                      >
                        <Square className="h-3 w-3 fill-current" /> End Debate
                      </Button>
                    </div>
                  </div>

                  {/* Prominent Centered Topic Banner */}
                  <div className="py-2.5 sm:py-3 px-3 bg-white/[0.03] border border-cyan-500/20 text-center">
                    <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300 mb-0.5">
                      Debate Topic
                    </div>
                    <p className="text-sm sm:text-lg md:text-xl lg:text-2xl font-black text-white break-words">
                      &ldquo;{setupData.topic}&rdquo;
                    </p>
                  </div>

                  <Progress value={roundProgress} className="rounded-none h-1.5 sm:h-2" />

                  {/* Vocabulary Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5">
                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Vocab:
                    </span>
                    {setupData.vocabulary.map((v) => (
                      <button
                        key={v.word}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => (prev ? `${prev} ${v.word}` : v.word))
                        }
                        title={v.definition}
                        className="rounded-none px-2 py-0.5 sm:px-2.5 sm:py-1 bg-background/70 border border-border/50 text-[11px] sm:text-xs hover:border-cyan-400/60 transition-colors text-left max-w-full break-words"
                      >
                        <span className="font-bold text-cyan-300">{v.word}</span>
                        <span className="text-muted-foreground hidden md:inline">
                          {" "}
                          — {v.definition}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Teacher Moderator Cue */}
                {teacherHintOpen && (
                  <div className="shrink-0 rounded-none flex items-start sm:items-center justify-between gap-2 px-3 py-2 bg-amber-500/10 border border-amber-500/25 text-[11px] sm:text-xs text-amber-200 text-left">
                    <span className="break-words min-w-0">
                      <strong>Moderator Cue:</strong>{" "}
                      {currentRound === 1
                        ? "Ask the student to write or speak their opening argument in 2–4 sentences."
                        : currentRound === 2
                        ? "Have the student directly counter the AI's follow-up question."
                        : "Final round! Prompt the student for a strong 2–4 sentence closing statement."}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTeacherHintOpen(false)}
                      className="text-[10px] uppercase font-bold opacity-70 hover:opacity-100 shrink-0"
                    >
                      Hide
                    </button>
                  </div>
                )}

                {/* Debate Transcript */}
                <div className="flex-1 min-h-[150px] rounded-none border border-border/40 bg-background/60 p-3 sm:p-5 space-y-3 sm:space-y-4 overflow-y-auto text-left">
                  {messages.length === 0 && (
                    <div className="h-full min-h-[110px] flex flex-col items-center justify-center py-6 text-center text-muted-foreground space-y-2">
                      <Gavel className="h-7 w-7 sm:h-9 sm:w-9 text-cyan-400/60" />
                      <p className="text-xs sm:text-sm font-semibold px-4">
                        The floor is yours! Present your Round 1 opening argument below.
                      </p>
                    </div>
                  )}

                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex gap-2.5 sm:gap-3 items-start min-w-0",
                        msg.speaker === "user" ? "flex-row-reverse" : "flex-row"
                      )}
                    >
                      <div
                        className={cn(
                          "rounded-none p-1.5 sm:p-2 shrink-0 border",
                          msg.speaker === "user"
                            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                            : "bg-purple-500/15 border-purple-500/30 text-purple-300"
                        )}
                      >
                        {msg.speaker === "user" ? (
                          <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        ) : (
                          <Bot className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        )}
                      </div>

                      <div
                        className={cn(
                          "rounded-none max-w-[85%] sm:max-w-[78%] p-3 sm:p-4 space-y-1.5 text-xs sm:text-sm md:text-base min-w-0 break-words",
                          msg.speaker === "user"
                            ? "bg-emerald-500/10 border border-emerald-500/25 text-foreground"
                            : "bg-muted/60 border border-border/50 text-foreground"
                        )}
                      >
                        <div className="text-[10px] font-black uppercase tracking-wider opacity-75">
                          {msg.label}
                        </div>
                        <p className="leading-relaxed">{msg.text}</p>
                        {msg.followUp && (
                          <div className="pt-2 border-t border-border/30 text-xs sm:text-sm font-semibold text-cyan-300">
                            {msg.followUp}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {(isSubmitting || phase === "judging") && (
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-cyan-300 font-semibold animate-pulse">
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      <span>
                        {phase === "judging"
                          ? "Judge is reviewing all 3 rounds and preparing your scorecard..."
                          : "AI opponent is crafting a response..."}
                      </span>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Argument Composer */}
                {phase === "debating" && (
                  <div className="shrink-0 rounded-none border border-border/40 bg-muted/30 p-3 sm:p-4 space-y-2.5 min-w-0">
                    <Textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={
                        currentRound === 1
                          ? "Write your Round 1 opening argument (2–4 sentences)..."
                          : currentRound === 2
                          ? "Write your Round 2 rebuttal to the AI's question (2–4 sentences)..."
                          : "Write your Round 3 closing statement (2–4 sentences)..."
                      }
                      rows={isFullscreen ? 3 : 2}
                      disabled={isSubmitting}
                      className="rounded-none bg-background/80 resize-none text-xs sm:text-sm md:text-base w-full"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                          e.preventDefault();
                          handleSubmitArgument();
                        }
                      }}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={toggleVoiceInput}
                          disabled={isSubmitting}
                          className={cn(
                            "rounded-none gap-1.5 text-xs h-8 sm:h-9",
                            isListening && "border-rose-500 text-rose-400 bg-rose-500/10"
                          )}
                        >
                          {isListening ? (
                            <>
                              <MicOff className="h-3.5 w-3.5" /> Stop Mic
                            </>
                          ) : (
                            <>
                              <Mic className="h-3.5 w-3.5" /> Speak
                            </>
                          )}
                        </Button>
                        <span className="text-[11px] font-mono text-muted-foreground">
                          {sentenceCount} {sentenceCount === 1 ? "sentence" : "sentences"} (target: 2–4)
                        </span>
                      </div>

                      <Button
                        onClick={handleSubmitArgument}
                        disabled={isSubmitting || !draft.trim()}
                        className="rounded-none h-8 sm:h-9 px-4 sm:px-5 font-black uppercase text-[11px] sm:text-xs bg-gradient-to-r from-emerald-500 to-cyan-600 text-white"
                      >
                        <Send className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          {currentRound === 3 ? "Submit Closing & Score" : `Submit Round ${currentRound}`}
                        </span>
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* ROUND 3: SCORECARD */}
            {phase === "scorecard" && scorecard && setupData && (
              <motion.div
                key="scorecard"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full flex-1 flex flex-col justify-center text-left min-w-0"
              >
                <div className="w-full flex-1 rounded-none border border-amber-400/30 bg-gradient-to-br from-slate-900/95 via-indigo-950/75 to-slate-900/95 p-4 sm:p-6 lg:p-8 shadow-2xl flex flex-col justify-between gap-5 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="rounded-none p-2.5 sm:p-3 bg-amber-400/15 border border-amber-400/30 shrink-0">
                        <Trophy className="h-6 w-6 sm:h-7 sm:w-7 text-amber-400" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-2xl font-black uppercase text-white break-words">
                          Round 3 · Official Scorecard
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-300 break-words">
                          {scorecard.thankYouMessage}
                        </p>
                      </div>
                    </div>
                    <Badge className="rounded-none self-start sm:self-center text-xs sm:text-sm font-black uppercase px-3 sm:px-4 py-1 sm:py-1.5 bg-amber-400/20 text-amber-300 border border-amber-400/40 shrink-0">
                      <Crown className="mr-1.5 h-4 w-4" /> Winner: {scorecard.winner}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-none p-4 sm:p-5 bg-white/5 border border-white/10 space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase tracking-wider text-cyan-300">
                          1. Argument Strength
                        </span>
                        <span className="text-lg sm:text-2xl font-black text-white shrink-0">
                          {scorecard.argumentStrengthScore}/10
                        </span>
                      </div>
                      <Progress value={scorecard.argumentStrengthScore * 10} className="rounded-none h-2" />
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                        {scorecard.argumentStrengthFeedback}
                      </p>
                    </div>

                    <div className="rounded-none p-4 sm:p-5 bg-white/5 border border-white/10 space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase tracking-wider text-emerald-300">
                          2. English &amp; Vocabulary
                        </span>
                        <span className="text-lg sm:text-2xl font-black text-white shrink-0">
                          {scorecard.englishVocabScore}/10
                        </span>
                      </div>
                      <Progress value={scorecard.englishVocabScore * 10} className="rounded-none h-2" />
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed break-words">
                        {scorecard.englishVocabFeedback}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-none p-4 bg-emerald-500/10 border border-emerald-500/25 space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" /> 3. Judge&apos;s Verdict
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 break-words">
                      {scorecard.winnerReason}
                    </p>
                  </div>

                  <div className="rounded-none p-4 bg-white/5 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                    <p className="text-xs sm:text-sm font-semibold text-cyan-100 break-words">
                      {scorecard.playAgainPrompt}
                    </p>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <Button
                        onClick={handlePlayAgainSameStudent}
                        className="rounded-none font-black uppercase text-xs bg-gradient-to-r from-emerald-500 to-cyan-600 text-white"
                      >
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Play Again (New Topic)
                      </Button>
                      <Button
                        onClick={handleResetAll}
                        variant="outline"
                        className="rounded-none font-bold uppercase text-xs"
                      >
                        New Student
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>

        <CardFooter className="shrink-0 flex flex-wrap justify-between items-center gap-2 px-3 py-2.5 sm:px-5 sm:py-3 border-t border-border/20 text-[11px] sm:text-xs text-muted-foreground">
          <span>
            Topic history in session: <strong>{usedTopics.length}</strong> (no repeats)
          </span>
          <Button variant="outline" asChild size="sm" className="rounded-none font-bold h-8 text-xs">
            <Link href="/games">Back to Games</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

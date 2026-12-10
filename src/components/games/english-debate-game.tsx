"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Gavel,
  Globe2,
  GraduationCap,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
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
import { calibrateAndStartDebate } from "@/ai/flows/english-debate";
import type { DebateSetupOutput } from "@/ai/flows/schemas/english-debate-schema";

type Phase = "onboarding" | "calibrating" | "stage";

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

class DebateErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full min-h-[60vh] flex flex-col items-center justify-center gap-4 p-6 text-center bg-card border border-border/30">
          <h2 className="text-xl font-black uppercase text-rose-400">Debate Stage Reset</h2>
          <p className="text-sm text-muted-foreground max-w-md">
            Something interrupted the debate display. Click below to reload the stage cleanly.
          </p>
          <Button onClick={() => this.setState({ hasError: false })} className="rounded-none font-bold uppercase">
            Reload Debate Game
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function EnglishDebateGame({
  slug,
  onToggleFullscreen,
}: {
  slug: string;
  onToggleFullscreen?: () => void;
}) {
  return (
    <DebateErrorBoundary>
      <EnglishDebateGameInner slug={slug} onToggleFullscreen={onToggleFullscreen} />
    </DebateErrorBoundary>
  );
}

function EnglishDebateGameInner({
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

  // Step 1: Onboarding / Game Settings
  const [country, setCountry] = React.useState("");
  const [gradeLevel, setGradeLevel] = React.useState("");

  // Step 2: Calibrated Debate Stage
  const [setupData, setSetupData] = React.useState<DebateSetupOutput | null>(null);
  const [usedTopics, setUsedTopics] = React.useState<string[]>([]);

  // Timer State (3-10 min & 10-30 min + manual extend)
  const [selectedMinutes, setSelectedMinutes] = React.useState<number>(5);
  const [customMinutesInput, setCustomMinutesInput] = React.useState<string>("");
  const [secondsLeft, setSecondsLeft] = React.useState<number>(5 * 60);
  const [gameStarted, setGameStarted] = React.useState<boolean>(false);
  const [timerRunning, setTimerRunning] = React.useState<boolean>(false);
  const [extendMinutesInput, setExtendMinutesInput] = React.useState<string>("2");

  // Teacher Host Voice Toggle
  const [ttsEnabled, setTtsEnabled] = React.useState(false);

  const rootRef = React.useRef<HTMLDivElement | null>(null);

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
    if (fsContainer && typeof MutationObserver !== "undefined") {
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

  // Live Debate Countdown Timer (runs on the stage screen after clicking Start Game)
  React.useEffect(() => {
    if (phase !== "stage" || !gameStarted || !timerRunning) return;
    if (secondsLeft <= 0) {
      setTimerRunning(false);
      toast({
        title: "Debate Time's Up!",
        description: "You can extend the timer manually or End Debate for a new topic.",
      });
      return;
    }
    const id = setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(id);
  }, [phase, gameStarted, timerRunning, secondsLeft, toast]);

  React.useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!game) return <div>Game not found</div>;
  const Icon = game.icon;

  const speakText = (text: string) => {
    if (
      !ttsEnabled ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-US";
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore browser speech synthesis restrictions
    }
  };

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

    setGameStarted(false);
    setTimerRunning(false);
    setPhase("calibrating");

    try {
      const result = await calibrateAndStartDebate({
        country: cleanCountry,
        gradeLevel: cleanGrade,
        usedTopics: topicsToAvoid,
      });

      const safeResult: DebateSetupOutput = {
        mappedLevel: result?.mappedLevel || "CEFR B1 · Intermediate",
        cefrCode: result?.cefrCode || "B1",
        topic: result?.topic || `Students in ${cleanCountry} should have more project-based learning.`,
        userSide: result?.userSide === "CON" ? "CON" : "PRO",
        aiSide: result?.userSide === "CON" ? "PRO" : "CON",
        vocabulary: Array.isArray(result?.vocabulary) ? result.vocabulary : [],
        openingPrompt: result?.openingPrompt || "Present your opening argument.",
      };

      setSetupData(safeResult);
      setUsedTopics((prev) =>
        prev.includes(safeResult.topic) ? prev : [...prev, safeResult.topic]
      );
      setSecondsLeft(selectedMinutes * 60);
      setPhase("stage");
      speakText(
        `Debate topic: ${safeResult.topic}. Student side: ${safeResult.userSide}.`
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
    if (!gameStarted) {
      setSecondsLeft(mins * 60);
    }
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
    const rounded = Math.round(parsed);
    setSelectedMinutes(rounded);
    if (!gameStarted) {
      setSecondsLeft(rounded * 60);
    }
  };

  const handleStartGame = () => {
    const customParsed = Number(customMinutesInput);
    const activeMinutes =
      customMinutesInput.trim() &&
      Number.isFinite(customParsed) &&
      customParsed >= 1 &&
      customParsed <= 60
        ? Math.round(customParsed)
        : selectedMinutes;

    setSelectedMinutes(activeMinutes);
    setSecondsLeft(activeMinutes * 60);
    setGameStarted(true);
    setTimerRunning(true);
  };

  const handleExtendTimer = (extraMinutes: number) => {
    if (!Number.isFinite(extraMinutes) || extraMinutes <= 0) return;
    setSecondsLeft((prev) => prev + Math.round(extraMinutes * 60));
    setTimerRunning(true);
    toast({
      title: `Timer extended +${extraMinutes} min`,
      description: "Extra debate time added.",
    });
  };

  const handleEditSettings = () => {
    setGameStarted(false);
    setTimerRunning(false);
    setPhase("onboarding");
  };

  const handleEndDebateToCalibrate = () => {
    setGameStarted(false);
    setTimerRunning(false);
    startCalibration(country, gradeLevel, usedTopics);
  };

  const handleResetAll = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setGameStarted(false);
    setTimerRunning(false);
    setPhase("onboarding");
    setSetupData(null);
    setUsedTopics([]);
  };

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
              title="Toggle Topic Voice Read-Aloud"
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
                onClick={handleEditSettings}
                className="rounded-none text-[11px] sm:text-xs text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/10 gap-1 h-8 px-2 sm:px-2.5"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Edit Settings</span>
              </Button>
            )}

            {phase !== "onboarding" && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetAll}
                className="rounded-none text-[11px] sm:text-xs text-rose-400 border-rose-500/30 hover:bg-rose-500/10 gap-1 h-8 px-2 sm:px-2.5"
              >
                <XOctagon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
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
            {/* STEP 1: ONBOARDING / GAME SETTINGS */}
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
                      Teacher-Hosted Classroom Arena
                    </Badge>
                    <h2 className="text-lg sm:text-2xl lg:text-3xl font-black text-white leading-tight break-words">
                      Host, Moderate &amp; Debate Live
                    </h2>
                    <p className="text-xs sm:text-sm lg:text-base text-slate-200 leading-relaxed max-w-xl">
                      {game.description}
                    </p>
                  </div>
                </div>

                {/* Right: Two Quick Questions */}
                <div className="lg:col-span-7 xl:col-span-6 p-4 sm:p-6 lg:p-8 rounded-none bg-muted/30 border border-border/40 flex flex-col justify-between gap-4 sm:gap-6 text-left min-w-0">
                  <div className="space-y-4 sm:space-y-5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm sm:text-base lg:text-lg font-black uppercase tracking-wider text-primary flex items-center gap-2">
                        <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-cyan-400 shrink-0" />
                        <span>Game Settings &amp; Onboarding</span>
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

            {/* STEP 2: DEBATE TOPIC STAGE (STAYS ON THIS SCREEN BEFORE & AFTER START GAME) */}
            {phase === "stage" && setupData && (
              <motion.div
                key="stage"
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="w-full flex-1 flex flex-col min-w-0"
              >
                <div className="w-full flex-1 rounded-none border border-cyan-500/30 bg-gradient-to-br from-slate-900/95 via-slate-900/80 to-indigo-950/75 p-4 sm:p-6 lg:p-8 shadow-2xl flex flex-col justify-between gap-4 sm:gap-5 text-left min-w-0">
                  {/* Top Match Info & Live Timer Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <Scale className="h-5 w-5 text-cyan-400 shrink-0" />
                      <h3 className="text-sm sm:text-base lg:text-lg font-black uppercase tracking-wider text-white">
                        {gameStarted ? "Debate Live" : "Match Setup & Calibration"}
                      </h3>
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

                    {/* Live Timer Display & Extend Controls (shown once Start Game is clicked) */}
                    {gameStarted && (
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <div
                          className={cn(
                            "flex items-center gap-2 px-3 py-1.5 border font-mono text-base sm:text-xl font-black",
                            secondsLeft <= 30
                              ? "bg-rose-500/20 border-rose-500 text-rose-300 animate-pulse"
                              : "bg-background/70 border-cyan-500/40 text-cyan-300"
                          )}
                        >
                          <Clock className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                          <span>{formatClock(secondsLeft)}</span>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setTimerRunning((r) => !r)}
                          className="rounded-none h-9 px-2.5 text-xs font-bold"
                          title={timerRunning ? "Pause Timer" : "Resume Timer"}
                        >
                          {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleExtendTimer(1)}
                          className="rounded-none h-9 px-2.5 text-xs font-bold"
                        >
                          +1m
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleExtendTimer(3)}
                          className="rounded-none h-9 px-2.5 text-xs font-bold"
                        >
                          +3m
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleExtendTimer(5)}
                          className="rounded-none h-9 px-2.5 text-xs font-bold"
                        >
                          +5m
                        </Button>

                        <div className="flex items-center gap-1">
                          <Input
                            type="number"
                            min={1}
                            max={30}
                            value={extendMinutesInput}
                            onChange={(e) => setExtendMinutesInput(e.target.value)}
                            className="rounded-none h-9 w-14 text-xs bg-background/70 px-1.5"
                            aria-label="Custom extend minutes"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleExtendTimer(Number(extendMinutesInput))}
                            className="rounded-none h-9 px-2.5 text-xs font-bold gap-1"
                          >
                            <Plus className="h-3.5 w-3.5" /> Extend
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* CENTERPIECE: BIG DEBATE TOPIC IN THE CENTER */}
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-3 py-6 sm:py-10 bg-white/[0.03] border border-cyan-400/25 min-w-0">
                    <span className="text-[11px] sm:text-xs font-black uppercase tracking-[0.25em] text-amber-300 mb-3">
                      Debate Topic
                    </span>
                    <h2 className="text-xl sm:text-3xl lg:text-4xl xl:text-5xl font-black text-white leading-tight max-w-5xl break-words">
                      &ldquo;{setupData.topic}&rdquo;
                    </h2>
                    {gameStarted && (
                      <div className="mt-5 flex items-center gap-2 px-4 py-1.5 bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs sm:text-sm font-black uppercase tracking-wider">
                        <Clock className="h-4 w-4 shrink-0" />
                        <span>
                          {timerRunning ? "Debate in Progress" : secondsLeft === 0 ? "Time's Up" : "Timer Paused"} · {formatClock(secondsLeft)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Bottom Grid: Helpful Vocabulary + Timer Settings */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-w-0">
                    {/* Helpful Vocabulary (3 Words) */}
                    <div
                      className={cn(
                        "p-4 bg-white/5 border border-white/10 space-y-2 min-w-0",
                        gameStarted ? "lg:col-span-12" : "lg:col-span-7"
                      )}
                    >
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

                    {/* Teacher Timer Selector (before clicking Start Game) */}
                    {!gameStarted && (
                      <div className="lg:col-span-5 p-4 bg-white/5 border border-white/10 space-y-2.5 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                            <Clock className="h-4 w-4 shrink-0" /> Debate Timer
                          </span>
                          <span className="text-xs font-mono font-bold text-white">
                            {formatClock(secondsLeft)}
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
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3 pt-1 shrink-0">
                    {!gameStarted ? (
                      <>
                        <Button
                          onClick={handleStartGame}
                          size="lg"
                          className="rounded-none flex-1 h-11 sm:h-12 font-black uppercase bg-gradient-to-r from-emerald-500 to-cyan-600 text-white shadow-lg text-xs sm:text-sm"
                        >
                          <Play className="mr-2 h-4 w-4" /> Start Game
                        </Button>
                        <Button
                          onClick={handleEndDebateToCalibrate}
                          variant="outline"
                          size="lg"
                          className="rounded-none h-11 sm:h-12 font-bold uppercase text-xs sm:text-sm"
                        >
                          <RefreshCw className="mr-2 h-4 w-4" /> Reroll Topic
                        </Button>
                        <Button
                          onClick={handleEditSettings}
                          variant="outline"
                          size="lg"
                          className="rounded-none h-11 sm:h-12 font-bold uppercase text-xs sm:text-sm"
                        >
                          <Settings className="mr-2 h-4 w-4" /> Edit Settings
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          onClick={handleEndDebateToCalibrate}
                          variant="destructive"
                          size="lg"
                          className="rounded-none flex-1 h-11 sm:h-12 font-black uppercase text-xs sm:text-sm gap-2"
                        >
                          <Square className="h-4 w-4 fill-current" /> End Debate &amp; Generate New Topic
                        </Button>
                        <Button
                          onClick={handleEditSettings}
                          variant="outline"
                          size="lg"
                          className="rounded-none h-11 sm:h-12 font-bold uppercase text-xs sm:text-sm gap-2"
                        >
                          <Settings className="h-4 w-4" /> Edit Game Settings
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>

        <CardFooter className="shrink-0 flex flex-wrap justify-between items-center gap-2 px-3 py-2.5 sm:px-5 sm:py-3 border-t border-border/20 text-[11px] sm:text-xs text-muted-foreground">
          <span>
            Topics generated in session: <strong>{usedTopics.length}</strong> (no repeats)
          </span>
          <Button variant="outline" asChild size="sm" className="rounded-none font-bold h-8 text-xs">
            <Link href="/games">Back to Games</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

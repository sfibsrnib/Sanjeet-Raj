/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Mic, MicOff, Power, PowerOff, Sparkles, Volume2, Wifi, WifiOff, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { AudioRecorder } from "@/lib/audio/AudioRecorder";
import { AudioPlayer } from "@/lib/audio/AudioPlayer";
import { LiveSession, type SessionState } from "@/lib/gemini/LiveSession";

export default function App() {
  const [state, setState] = useState<SessionState>("disconnected");
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const recorderRef = useRef<AudioRecorder | null>(null);
  const playerRef = useRef<AudioPlayer | null>(null);
  const sessionRef = useRef<LiveSession | null>(null);

  const handleAudioData = useCallback((base64Data: string) => {
    sessionRef.current?.sendAudio(base64Data);
  }, []);

  const handleModelAudio = useCallback((base64Audio: string) => {
    playerRef.current?.play(base64Audio);
  }, []);

  const handleInterrupted = useCallback(() => {
    playerRef.current?.stop();
  }, []);

  const handleError = useCallback((err: any) => {
    console.error("Session Error:", err);
    setError(err.message || "An unexpected error occurred");
    stopSession();
  }, []);

  const startSession = async () => {
    setError(null);
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error("GEMINI_API_KEY is missing");

      if (!playerRef.current) playerRef.current = new AudioPlayer();
      if (!recorderRef.current) recorderRef.current = new AudioRecorder(handleAudioData);
      
      sessionRef.current = new LiveSession(apiKey, {
        onStateChange: setState,
        onAudioData: handleModelAudio,
        onInterrupted: handleInterrupted,
        onError: handleError,
        onTranscription: () => {},
      });

      await sessionRef.current.connect();
      await recorderRef.current.start();
      setIsInitialized(true);
    } catch (err: any) {
      setError(err.message || "Failed to start session");
    }
  };

  const stopSession = () => {
    recorderRef.current?.stop();
    playerRef.current?.stop();
    sessionRef.current?.disconnect();
    setState("disconnected");
  };

  const togglePower = () => {
    if (state === "disconnected") {
      startSession();
    } else {
      stopSession();
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopSession();
    };
  }, []);

  return (
    <div className="fixed inset-0 bg-[#050505] text-white overflow-hidden font-sans selection:bg-purple-500/30">
      {/* Background Atmosphere */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] rounded-full bg-purple-900/20 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] rounded-full bg-blue-900/20 blur-[120px] animate-pulse [animation-delay:2s]" />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay" />
      </div>

      {/* Main Content */}
      <main className="relative z-10 h-full flex flex-col items-center justify-between p-8 pb-16">
        {/* Header */}
        <header className="w-full flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className={cn(
              "w-2 h-2 rounded-full",
              state === "connected" || state === "listening" || state === "speaking" ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" : "bg-red-500"
            )} />
            <span className="text-xs font-mono uppercase tracking-widest opacity-60">
              {state.replace("_", " ")}
            </span>
          </div>
          <div className="flex items-center gap-4">
            {state !== "disconnected" && (
              <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }}
                className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-tighter opacity-40"
              >
                <Wifi size={12} />
                <span>Live Link Active</span>
              </motion.div>
            )}
            <Sparkles size={18} className="text-purple-400 opacity-80" />
          </div>
        </header>

        {/* Center Interaction Area */}
        <div className="flex-1 flex flex-col items-center justify-center w-full max-w-md gap-12">
          <div className="relative flex items-center justify-center">
            {/* Visual Feedback Rings */}
            <AnimatePresence>
              {state === "speaking" && (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1.5, opacity: 0.3 }}
                  exit={{ scale: 2, opacity: 0 }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
                  className="absolute w-64 h-64 rounded-full border border-purple-500/50"
                />
              )}
              {state === "listening" && (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1.2, opacity: 0.5 }}
                  exit={{ scale: 1.5, opacity: 0 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute w-64 h-64 rounded-full border border-blue-400/30"
                />
              )}
            </AnimatePresence>

            {/* Main Button */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={togglePower}
              className={cn(
                "relative z-20 w-48 h-48 rounded-full flex items-center justify-center transition-all duration-500 shadow-2xl",
                state === "disconnected" 
                  ? "bg-zinc-900 border border-zinc-800 text-zinc-500" 
                  : "bg-gradient-to-br from-purple-600 to-blue-600 text-white shadow-purple-500/20"
              )}
            >
              <div className={cn(
                "absolute inset-0 rounded-full transition-opacity duration-500",
                state !== "disconnected" ? "opacity-100 blur-xl bg-purple-500/30" : "opacity-0"
              )} />
              
              {state === "disconnected" ? (
                <Power size={48} strokeWidth={1.5} />
              ) : (
                <div className="relative">
                  {state === "speaking" ? (
                    <Volume2 size={48} strokeWidth={1.5} className="animate-pulse" />
                  ) : (
                    <Mic size={48} strokeWidth={1.5} className={cn(state === "listening" && "animate-bounce")} />
                  )}
                </div>
              )}
            </motion.button>

            {/* Status Text Overlay */}
            <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 text-center whitespace-nowrap">
              <h1 className="text-2xl font-light tracking-tight mb-1">
                {state === "disconnected" ? "Zoya is sleeping" : "Zoya is here"}
              </h1>
              <p className="text-[10px] font-mono uppercase tracking-[0.3em] opacity-40">
                {state === "disconnected" ? "Tap to wake her up" : "She's listening to you"}
              </p>
            </div>
          </div>

          {/* Waveform Visualization */}
          <div className="h-12 flex items-center gap-1.5">
            {[...Array(9)].map((_, i) => (
              <motion.div
                key={i}
                animate={{
                  height: state === "speaking" 
                    ? [12, 48, 24, 40, 16][i % 5] 
                    : state === "listening" 
                      ? [12, 24, 16][i % 3] 
                      : 4
                }}
                transition={{
                  duration: 0.4,
                  repeat: Infinity,
                  repeatType: "reverse",
                  delay: i * 0.05
                }}
                className={cn(
                  "w-1 rounded-full transition-colors duration-500",
                  state === "speaking" ? "bg-purple-400" : state === "listening" ? "bg-blue-400" : "bg-zinc-800"
                )}
              />
            ))}
          </div>
        </div>

        {/* Footer Info */}
        <footer className="w-full flex flex-col items-center gap-4">
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs"
            >
              <AlertCircle size={14} />
              <span>{error}</span>
            </motion.div>
          )}
          
          <div className="flex flex-col items-center gap-1 opacity-20">
            <span className="text-[9px] font-mono uppercase tracking-widest">Voice-to-Voice Interface</span>
            <span className="text-[9px] font-mono uppercase tracking-widest">Powered by Gemini 3.1 Live</span>
          </div>
        </footer>
      </main>

      {/* Decorative Elements */}
      <div className="fixed top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-purple-500/20 to-transparent" />
      <div className="fixed bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500/20 to-transparent" />
    </div>
  );
}

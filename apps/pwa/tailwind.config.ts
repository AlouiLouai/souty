import type { Config } from "tailwindcss";
import brandPreset from "@souty/brand/tailwind-preset";

const config: Config = {
  presets: [brandPreset],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      keyframes: {
        pulseGlow: {
          "0%, 100%": { opacity: "0.6", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.06)" },
        },
        fadeInUp: {
          "0%": { transform: "translateY(10px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        /** A hand waving hello: "show your hands". */
        wave: {
          "0%, 60%, 100%": { transform: "rotate(0deg)" },
          "10%, 30%": { transform: "rotate(14deg)" },
          "20%, 40%": { transform: "rotate(-8deg)" },
        },
        /** A hand rising into the camera frame. */
        rise: {
          "0%": { transform: "translateY(55%)", opacity: "0" },
          "35%, 75%": { transform: "translateY(0)", opacity: "1" },
          "100%": { transform: "translateY(0)", opacity: "0" },
        },
        /** Points at what to tap (start side, in reading order). */
        nudge: {
          "0%, 100%": { transform: "translateX(0)" },
          "50%": { transform: "translateX(-5px)" },
        },
        nudgeUp: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        /** Sound bars while the sentence is spoken. */
        soundBar: {
          "0%, 100%": { transform: "scaleY(0.35)" },
          "50%": { transform: "scaleY(1)" },
        },
        popIn: {
          "0%": { transform: "scale(0.6)", opacity: "0" },
          "70%": { transform: "scale(1.08)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        /** The children's coin, turning between its two faces. */
        coinTurn: {
          "0%, 38%": { transform: "rotateY(0deg)" },
          "50%, 88%": { transform: "rotateY(180deg)" },
          "100%": { transform: "rotateY(360deg)" },
        },
        /** A gentle bob, one after another: "tap me" (lesson pictures, answer buttons). */
        ringBob: {
          "0%, 30%, 100%": { transform: "translateY(0)" },
          "12%": { transform: "translateY(-8px)" },
        },
        /** A finger tapping: "touch here". */
        tap: {
          "0%, 100%": { transform: "translateY(10px) scale(1.08)" },
          "50%": { transform: "translateY(0) scale(0.9)" },
        },
        /** "Press me next." */
        beckon: {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.12)" },
        },
        /** "Not this one, try again." */
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "25%, 75%": { transform: "translateX(-7px)" },
          "50%": { transform: "translateX(7px)" },
        },
        /** A star flying out from the middle of a success (Celebrate.tsx); each one sets --bx/--by/--br. */
        burst: {
          "0%": { transform: "translate(0, 0) scale(0.2) rotate(0deg)", opacity: "1" },
          "70%": { opacity: "1" },
          "100%": { transform: "translate(var(--bx), var(--by)) scale(1) rotate(var(--br))", opacity: "0" },
        },
        /** A ring spreading out, like sound or a drop in water: "something is coming". */
        ripple: {
          "0%": { transform: "scale(0.6)", opacity: "0.7" },
          "100%": { transform: "scale(1.9)", opacity: "0" },
        },
        /** A big star landing: a sign was learned. */
        starLand: {
          "0%": { transform: "scale(0) rotate(-120deg)", opacity: "0" },
          "60%": { transform: "scale(1.25) rotate(12deg)", opacity: "1" },
          "100%": { transform: "scale(1) rotate(0deg)", opacity: "1" },
        },
        /** A held sign, pushed gently towards the viewer, so the hand reads as signing rather than a still picture. */
        signBeat: {
          "0%, 100%": { transform: "scale(1) rotate(0deg)" },
          "40%": { transform: "scale(1.07) rotate(-3deg)" },
        },
        /** Slowly turning rays behind a trophy. */
        spinSlow: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
      },
      animation: {
        burst: "burst 0.9s cubic-bezier(0.2, 0.7, 0.3, 1) both",
        ripple: "ripple 1.6s ease-out infinite",
        "star-land": "starLand 0.6s cubic-bezier(0.3, 1.4, 0.5, 1) both",
        "spin-slow": "spinSlow 14s linear infinite",
        "coin-turn": "coinTurn 2.4s ease-in-out infinite",
        "ring-bob": "ringBob 2.6s ease-in-out infinite",
        tap: "tap 0.8s ease-in-out infinite",
        beckon: "beckon 0.9s ease-in-out infinite",
        shake: "shake 0.5s ease-in-out",
        "pulse-glow": "pulseGlow 2.2s ease-in-out infinite",
        "fade-in-up": "fadeInUp 0.5s ease-out both",
        wave: "wave 2.4s ease-in-out infinite",
        rise: "rise 2.4s ease-out infinite",
        nudge: "nudge 1.1s ease-in-out infinite",
        "nudge-up": "nudgeUp 1.1s ease-in-out infinite",
        "sound-bar": "soundBar 0.7s ease-in-out infinite",
        "pop-in": "popIn 0.35s ease-out both",
        "sign-beat": "signBeat 0.9s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;

"use client";

import { Check, MessageSquareText, ShieldCheck, Volume2, WifiOff } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import ModeRings, { type Mode } from "@/components/ModeRings";
import { Flow, IconTile, TwoHands } from "@/components/Pictograms";

interface LandingScreenProps {
  onChoose: (mode: Mode) => void;
}

/**
 * Home: what Souty does, as a picture (hands, then words, then a voice),
 * that it stays on the phone and works offline, and the three ways in as
 * linked rings (the sign check, the conversation, the children's lessons).
 */
export default function LandingScreen({ onChoose }: LandingScreenProps) {
  return (
    <div className="safe-top safe-x safe-bottom relative mx-auto flex h-[100dvh] w-full max-w-md flex-col items-center justify-center gap-10 overflow-hidden px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[14%] h-72 w-72 -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(var(--harissa-rgb)/0.18),transparent)]"
      />

      <div className="relative animate-fade-in-up">
        <LogoMark className="h-20" ariaLabel="Souty" />
      </div>

      <div
        role="img"
        aria-label="اعمل إشارة بيديك، تولّي كلمات، والتطبيق ينطقها"
        style={{ animationDelay: "100ms" }}
        className="relative flex w-full animate-fade-in-up flex-col items-center gap-4"
      >
        <Flow
          steps={[
            <IconTile key="hands" className="h-16 w-auto bg-foreground px-3 text-background">
              <TwoHands iconClassName="h-7 w-7" animated />
            </IconTile>,
            <IconTile key="words" icon={MessageSquareText} className="h-16 w-16" iconClassName="h-7 w-7" />,
            <IconTile key="voice" icon={Volume2} className="h-16 w-16" iconClassName="h-7 w-7" />,
          ]}
        />
        {/* Benefits, not errors: each wears a green check (private; works offline). */}
        <div aria-hidden="true" className="flex items-center gap-4 text-foreground/80">
          {[ShieldCheck, WifiOff].map((Icon, i) => (
            <span key={i} className="relative">
              <Icon className="h-7 w-7" strokeWidth={2.2} />
              <Check
                className="absolute -bottom-1 -right-1.5 h-4 w-4 rounded-full bg-mint p-0.5 text-white"
                strokeWidth={4}
              />
            </span>
          ))}
        </div>
      </div>

      <div style={{ animationDelay: "250ms" }} className="relative animate-fade-in-up">
        <ModeRings onChoose={onChoose} />
      </div>
    </div>
  );
}

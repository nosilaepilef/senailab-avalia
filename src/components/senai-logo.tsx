import { cn } from "@/lib/utils";

/** Logo textual estilizado inspirado na identidade SENAI LAB. */
export function SenaiLogo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-baseline gap-1 font-display", className)}>
      <span className="text-primary font-extrabold tracking-tight italic">SENAI</span>
      <span className="font-semibold text-accent lowercase">lab</span>
      <span className="ml-2 text-xs font-medium uppercase tracking-widest text-muted-foreground">
        Avalia
      </span>
    </div>
  );
}

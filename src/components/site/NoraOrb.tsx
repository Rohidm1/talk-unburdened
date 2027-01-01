import { useEffect, useRef, type RefObject } from "react";
import type { OrbState } from "@/lib/nora-voice";

/**
 * Nora's presence: a soft orb of layered light. It breathes when idle, ripples
 * while it listens, and flows and brightens with her voice. Neither a face nor
 * a robot, so nobody mistakes her for a person.
 */
export function NoraOrb({
  state = "idle",
  levelRef,
  className = "size-10",
}: {
  state?: OrbState;
  /** Live loudness between 0 and 1, from the microphone or Nora's voice. */
  levelRef?: RefObject<number>;
  className?: string;
}) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || !levelRef || state === "idle" || state === "thinking") {
      el?.style.setProperty("--orb-level", "0");
      return;
    }
    let frame = 0;
    let shown = 0;
    const tick = () => {
      shown += ((levelRef.current ?? 0) - shown) * 0.25;
      el.style.setProperty("--orb-level", shown.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state, levelRef]);

  return (
    <span ref={root} aria-hidden="true" data-state={state} className={`nora-orb ${className}`}>
      <span className="nora-orb-halo" />
      <span className="nora-orb-ripple" />
      <span className="nora-orb-ripple nora-orb-ripple-late" />
      <span className="nora-orb-core">
        <span className="nora-orb-flow" />
        <span className="nora-orb-flow nora-orb-flow-b" />
        <span className="nora-orb-shine" />
      </span>
      <span className="nora-orb-sparks">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

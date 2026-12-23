"use client";

import Image from "next/image";
import styles from "./AjaySirAvatar.module.css";

export type AvatarState =
  | "idle"
  | "greeting"
  | "speaking"
  | "listening"
  | "thinking"
  | "encouraging"
  | "paused"
  | "completed";

const labels: Record<AvatarState, string> = {
  idle: "Ready to talk",
  greeting: "Ajay Sir is greeting you...",
  speaking: "Ajay Sir is speaking...",
  listening: "Listening to you...",
  thinking: "Thinking...",
  encouraging: "Take your time",
  paused: "Conversation paused",
  completed: "Your report is ready!",
};

type Props = {
  state: AvatarState;
  compact?: boolean;
  className?: string;
  priority?: boolean;
};

/** Portrait fallback for the supplied artwork. Facial animation requires a rigged model. */
export default function AjaySirAvatar({
  state,
  compact = false,
  className = "",
  priority = false,
}: Props) {
  return (
    <div
      className={`${styles.card} ${compact ? styles.compact : ""} ${className}`}
      data-avatar-state={state}
      aria-label={`Ajay Sir, ${labels[state]}`}
    >
      <div className={styles.portraitWrap}>
        <Image
          src="/avatar/ajay-sir.webp"
          alt="Ajay Sir smiling"
          fill
          priority={priority}
          sizes={compact ? "144px" : "(max-width: 640px) 224px, 320px"}
          className={styles.portrait}
        />
      </div>
      <div className={styles.identity}>
        <strong>Ajay Sir</strong>
        <span>Your AI English Teacher</span>
      </div>
      <div className={styles.status} role="status">
        <span className={styles.statusDot} aria-hidden="true" />
        {labels[state]}
      </div>
      <div className={styles.wave} aria-hidden="true">
        {Array.from({ length: 17 }, (_, i) => (
          <span key={i} style={{ animationDelay: `${(i % 7) * -0.13}s` }} />
        ))}
      </div>
    </div>
  );
}

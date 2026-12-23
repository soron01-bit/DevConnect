import type { ExperienceState } from "@/types";

const VALID_TRANSITIONS: Record<ExperienceState, ReadonlyArray<ExperienceState>> = {
  INITIAL_DARK: ["LAMP_INTERACTION", "LAMP_ACTIVATING", "AUTHENTICATION_READY"],
  LAMP_INTERACTION: ["INITIAL_DARK", "LAMP_ACTIVATING", "AUTHENTICATION_READY"],
  LAMP_ACTIVATING: ["LAMP_ILLUMINATED", "INITIAL_DARK"],
  LAMP_ILLUMINATED: ["AUTH_REVEAL", "INITIAL_DARK"],
  AUTH_REVEAL: ["AUTHENTICATION_READY", "INITIAL_DARK"],
  AUTHENTICATION_READY: ["INITIAL_DARK"],
};

export function canTransitionExperience(
  from: ExperienceState,
  to: ExperienceState
): boolean {
  if (from === to) return false;
  return VALID_TRANSITIONS[from].includes(to);
}

export function transitionExperience(
  current: ExperienceState,
  next: ExperienceState
): ExperienceState {
  if (!canTransitionExperience(current, next)) {
    return current;
  }
  return next;
}

export function isLampLitState(state: ExperienceState): boolean {
  return (
    state === "LAMP_ACTIVATING" ||
    state === "LAMP_ILLUMINATED" ||
    state === "AUTH_REVEAL" ||
    state === "AUTHENTICATION_READY"
  );
}

export function isAuthVisibleState(state: ExperienceState): boolean {
  return state === "AUTH_REVEAL" || state === "AUTHENTICATION_READY";
}


export type ExperienceState =
  | "INITIAL_DARK"
  | "LAMP_INTERACTION"
  | "LAMP_ACTIVATING"
  | "LAMP_ILLUMINATED"
  | "AUTH_REVEAL"
  | "AUTHENTICATION_READY";

export type AuthMode = "login" | "signup" | "forgot";

export interface LampPullMetrics {
  /** Current physical pull extension in normalized 0..1+ units */
  pullProgress: number;
  /** Raw vertical pixel offset of the pull handle */
  pullOffsetPx: number;
  /** Horizontal sway offset in pixels from pointer drag or elastic rebound */
  swayOffsetPx: number;
  /** Inertial horizontal midpoint lag in pixels for realistic rope bow */
  midLagX: number;
  /** Whether the pointer is hovering the interactive cord */
  isHovered: boolean;
  /** Whether the user is actively dragging the cord */
  isDragging: boolean;
  /** Whether the pull crossed the activation threshold during this drag */
  thresholdReached: boolean;
}

export interface LampInteractionFlags {
  isHovered: boolean;
  isDragging: boolean;
  thresholdReached: boolean;
}

export interface LampLightingState {
  /** 0 = completely off, 1 = full warm ambient illumination */
  intensity: number;
  /** Brief initial switch spark flash 0..1 */
  flashIntensity: number;
  /** Warm filament glow 0..1 */
  bulbGlow: number;
  /** Ambient room bounce fill 0..1 */
  ambientFill: number;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  username?: string;
  provider: "email" | "google";
  rememberMe?: boolean;
}

export interface AuthResult {
  success: boolean;
  user?: AuthUser;
  error?: string;
  message?: string;
  confirmationRequired?: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface SignupPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
}


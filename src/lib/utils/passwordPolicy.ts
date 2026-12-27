export interface PasswordRuleStatus {
  minLength: boolean;
  hasLower: boolean;
  hasUpper: boolean;
  hasDigit: boolean;
  hasSymbol: boolean;
}

export interface PasswordStrengthResult {
  score: number;
  label: string;
  barColor: string;
  rules: PasswordRuleStatus;
}

export function evaluatePasswordPolicy(pw: string): PasswordStrengthResult {
  const rules: PasswordRuleStatus = {
    minLength: pw.length >= 8,
    hasLower: /[a-z]/.test(pw),
    hasUpper: /[A-Z]/.test(pw),
    hasDigit: /\d/.test(pw),
    hasSymbol: /[^A-Za-z0-9]/.test(pw),
  };

  if (!pw) {
    return { score: 0, label: "", barColor: "bg-zinc-700", rules };
  }

  let score = 0;
  if (rules.minLength) score += 1;
  if (rules.hasLower && rules.hasUpper) score += 1;
  if (rules.hasDigit) score += 1;
  if (rules.hasSymbol || pw.length >= 12) score += 1;

  if (score <= 1) return { score: 1, label: "Weak", barColor: "bg-red-400", rules };
  if (score === 2) return { score: 2, label: "Fair", barColor: "bg-amber-400", rules };
  if (score === 3) return { score: 3, label: "Good", barColor: "bg-[#F5A623]", rules };
  return { score: 4, label: "Strong", barColor: "bg-emerald-400", rules };
}

export function validatePasswordPolicy(pw: string): string | null {
  if (!pw) return "Password is required.";
  const { rules } = evaluatePasswordPolicy(pw);
  if (!rules.minLength) {
    return "Password must be at least 8 characters long.";
  }
  if (!rules.hasUpper || !rules.hasLower) {
    return "Password must include both uppercase and lowercase letters.";
  }
  if (!rules.hasDigit) {
    return "Password must include at least one number.";
  }
  return null;
}


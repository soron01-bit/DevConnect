"use client";

import React from "react";
import { Check } from "lucide-react";
import { evaluatePasswordPolicy } from "@/lib/utils/passwordPolicy";

interface PasswordPolicyChecklistProps {
  password: string;
}

export function PasswordPolicyChecklist({
  password,
}: PasswordPolicyChecklistProps) {
  const { score, label, barColor, rules } = evaluatePasswordPolicy(password);

  const items = [
    { ok: rules.minLength, text: "At least 8 characters" },
    { ok: rules.hasUpper && rules.hasLower, text: "Uppercase & lowercase letters" },
    { ok: rules.hasDigit, text: "At least one number" },
    { ok: rules.hasSymbol, text: "Special character (recommended)", optional: true },
  ];

  return (
    <div className="space-y-2 rounded-xl border border-white/8 bg-[#0A0A0E]/80 p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-zinc-400">Password Policy Strength</span>
        {label && (
          <span className="font-semibold text-[#FFF3DC]">{label}</span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1 rounded-full transition-colors ${
              step <= score ? barColor : "bg-white/10"
            }`}
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 gap-1 pt-0.5 sm:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.text}
            className={`flex items-center gap-1.5 text-[11px] ${
              item.ok
                ? "text-emerald-300"
                : item.optional
                ? "text-zinc-500"
                : "text-zinc-400"
            }`}
          >
            <span
              className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                item.ok
                  ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300"
                  : "border-white/15 bg-white/[0.03]"
              }`}
            >
              {item.ok && <Check className="h-2.5 w-2.5" />}
            </span>
            <span>{item.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}


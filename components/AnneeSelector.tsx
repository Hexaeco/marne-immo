"use client";

import type { Annee } from "@/lib/types";

interface AnneeSelectorProps {
  value: Annee;
  options: { id: Annee; label: string }[];
  onChange: (annee: Annee) => void;
}

export default function AnneeSelector({ value, options, onChange }: AnneeSelectorProps) {
  return (
    <div className="flex gap-1.5">
      {options.map((a) => (
        <button
          key={a.id}
          type="button"
          onClick={() => onChange(a.id)}
          className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
            value === a.id
              ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
              : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          }`}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

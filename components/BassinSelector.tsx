"use client";

import { BASSINS, type BassinId } from "@/lib/types";

interface BassinSelectorProps {
  value: BassinId;
  onChange: (bassin: BassinId) => void;
}

export default function BassinSelector({ value, onChange }: BassinSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {BASSINS.map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => onChange(b.id)}
          className={`rounded-md px-2 py-2 text-sm font-medium transition-colors ${
            value === b.id
              ? "bg-blue-600 text-white"
              : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          }`}
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}

"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { addStock } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="px-4 py-2 bg-zinc-900 text-white text-sm font-medium rounded-lg hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
    >
      {pending ? "Buscando..." : "Adicionar"}
    </button>
  );
}

export function AddStockForm({ watchlistId }: { watchlistId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const action = addStock.bind(null, watchlistId);

  return (
    <form
      ref={ref}
      action={async (formData) => {
        await action(formData);
        ref.current?.reset();
      }}
      className="flex gap-2"
    >
      <input
        name="ticker"
        placeholder="Ex: PETR4"
        required
        className="flex-1 border border-zinc-300 rounded-lg px-3 py-2 text-sm uppercase placeholder:normal-case placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
      />
      <SubmitButton />
    </form>
  );
}

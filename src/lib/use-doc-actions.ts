"use client";

import { useCallback, useState, useTransition } from "react";

import { type ActionResult, createDoc, deleteDoc, updateDoc, upsertDoc } from "./actions";
import type { CollectionName, DocInput } from "./collections";

type OnDone = (id: string) => void;

export function useDocActions() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = useCallback((task: () => Promise<ActionResult>, onDone?: OnDone) => {
    startTransition(async () => {
      try {
        const result = await task();
        if (result.ok) {
          setError(null);
          onDone?.(result.id);
        } else {
          setError(result.error);
        }
      } catch {
        setError("Não foi possível salvar. Confira a internet e tente de novo.");
      }
    });
  }, []);

  return {
    pending,
    error,
    clearError: () => setError(null),
    create: <C extends CollectionName>(collection: C, data: DocInput<C>, onDone?: OnDone) =>
      run(() => createDoc(collection, data), onDone),
    update: <C extends CollectionName>(
      collection: C,
      id: string,
      patch: Partial<DocInput<C>>,
      onDone?: OnDone,
    ) => run(() => updateDoc(collection, id, patch), onDone),
    upsert: <C extends CollectionName>(
      collection: C,
      id: string,
      data: Partial<DocInput<C>>,
      onDone?: OnDone,
    ) => run(() => upsertDoc(collection, id, data), onDone),
    remove: (collection: CollectionName, id: string, onDone?: OnDone) =>
      run(() => deleteDoc(collection, id), onDone),
  };
}

"use server";

import { refresh } from "next/cache";

import { isAuthenticated } from "./auth";
import { collections, isCollectionName } from "./collections";
import { getStore } from "./store";

export type ActionResult = { ok: true; id: string } | { ok: false; error: string };

const fail = (error: string): ActionResult => ({ ok: false, error });

async function guard(collection: string): Promise<ActionResult | null> {
  if (!(await isAuthenticated())) return fail("Sua sessão expirou. Entre de novo.");
  if (!isCollectionName(collection)) return fail("Coleção desconhecida.");
  return null;
}

type Validation = { data: Record<string, unknown> } | { error: string };

function validate(collection: string, data: unknown): Validation {
  const schema = collections[collection as keyof typeof collections];
  const parsed = schema.safeParse(data);
  if (parsed.success) return { data: parsed.data as Record<string, unknown> };
  const issue = parsed.error.issues[0];
  return { error: issue?.message ?? "Dados inválidos." };
}

export async function createDoc(collection: string, data: unknown): Promise<ActionResult> {
  const denied = await guard(collection);
  if (denied) return denied;
  const valid = validate(collection, data);
  if ("error" in valid) return fail(valid.error);
  const doc = await getStore().insert(collection, valid.data);
  refresh();
  return { ok: true, id: doc.id };
}

export async function updateDoc(collection: string, id: string, patch: unknown): Promise<ActionResult> {
  const denied = await guard(collection);
  if (denied) return denied;
  if (typeof patch !== "object" || patch === null) return fail("Dados inválidos.");
  const store = getStore();
  const existing = await store.get(collection, id);
  if (!existing) return fail("Esse registro não existe mais.");
  const valid = validate(collection, { ...existing.data, ...patch });
  if ("error" in valid) return fail(valid.error);
  await store.replace(collection, id, valid.data);
  refresh();
  return { ok: true, id };
}

export async function upsertDoc(collection: string, id: string, data: unknown): Promise<ActionResult> {
  const denied = await guard(collection);
  if (denied) return denied;
  if (typeof data !== "object" || data === null) return fail("Dados inválidos.");
  const store = getStore();
  const existing = await store.get(collection, id);
  const valid = validate(collection, { ...existing?.data, ...data });
  if ("error" in valid) return fail(valid.error);
  if (existing) await store.replace(collection, id, valid.data);
  else await store.insert(collection, valid.data, id);
  refresh();
  return { ok: true, id };
}

export async function deleteDoc(collection: string, id: string): Promise<ActionResult> {
  const denied = await guard(collection);
  if (denied) return denied;
  await getStore().remove(collection, id);
  refresh();
  return { ok: true, id };
}

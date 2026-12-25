import { getDoc } from "@/lib/data";

import { SETTINGS_ID, type Settings, settingsSchema } from "./schema";

export async function getSettings(): Promise<Settings> {
  return (await getDoc("settings", SETTINGS_ID)) ?? settingsSchema.parse({});
}

export function coupleName(settings: Settings): string {
  const names = [settings.partner1, settings.partner2].filter(Boolean);
  return names.length > 0 ? names.join(" & ") : "Nosso casamento";
}

export function sideOptions(settings: Settings, usedSides: string[] = []): string[] {
  return [...new Set([settings.partner1, settings.partner2, ...usedSides].filter(Boolean))];
}

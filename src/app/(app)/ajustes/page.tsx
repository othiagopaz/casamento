import { Download, LogOut } from "lucide-react";
import type { Metadata } from "next";

import { logout } from "@/app/login/actions";
import { Card, PageHeader } from "@/components/ui";
import { getSettings } from "@/modules/ajustes/settings";
import { SettingsForm } from "@/modules/ajustes/settings-form";

export const metadata: Metadata = { title: "Ajustes" };

export default async function SettingsPage() {
  const settings = await getSettings();
  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="grid max-w-xl grid-cols-1 gap-4">
        <Card className="p-5">
          <SettingsForm settings={settings} />
        </Card>
        <Card className="flex flex-col gap-1 p-2">
          <a href="/api/backup" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] hover:bg-paper">
            <Download className="size-[18px] text-muted" />
            <span>
              Baixar cópia de segurança
              <span className="block text-sm text-muted">Um arquivo com tudo que está cadastrado aqui.</span>
            </span>
          </a>
          <form action={logout}>
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] hover:bg-paper">
              <LogOut className="size-[18px] text-muted" />
              Sair deste aparelho
            </button>
          </form>
        </Card>
      </div>
    </>
  );
}

import { Gift, House, type LucideIcon, Music, PiggyBank, Sparkles, Users, Wallet } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  shortLabel?: string;
  description: string;
  icon: LucideIcon;
};

export const navItems: NavItem[] = [
  { href: "/", label: "Início", description: "Visão geral do casamento", icon: House },
  {
    href: "/convidados",
    label: "Convidados",
    description: "Lista, padrinhos e tamanhos de chinelo",
    icon: Users,
  },
  {
    href: "/orcamentos",
    label: "Orçamentos",
    description: "Compare fornecedores e marque o escolhido",
    icon: Wallet,
  },
  {
    href: "/financeiro",
    label: "Financeiro",
    description: "Caixinhas, aportes e o caixa de cada mês",
    icon: PiggyBank,
  },
  { href: "/musicas", label: "Músicas", description: "A trilha de cada momento", icon: Music },
  {
    href: "/maquiagem",
    label: "Maquiagem",
    description: "Diário de makes e a nécessaire",
    icon: Sparkles,
  },
  {
    href: "/caixa-padrinhos",
    label: "Caixa dos padrinhos",
    shortLabel: "Caixa",
    description: "O que vai na caixa e quanto custa",
    icon: Gift,
  },
];

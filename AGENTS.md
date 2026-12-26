# Casamento — guia para agentes

App privado de planejamento de um casamento. Substitui uma planilha: cada aba da planilha virou uma tela com a dinâmica de uso própria (lista de convidados, comparação de orçamentos, músicas por momento, diário de maquiagem, caixa dos padrinhos).

## Quem pede mudanças aqui

Quase sempre quem pede é a noiva, pelo Codex. **Ela não é programadora.**

- Responda em português simples, sem jargão. Nunca peça para ela rodar comandos, editar arquivos ou configurar algo.
- Pedido típico: "quero uma aba nova para X" ou "quero anotar Y nos convidados". Se algo estiver ambíguo, escolha o caminho mais simples que resolve e diga na descrição do PR o que assumiu.
- A descrição do PR é em português e tem duas partes: **O que mudou** (2 ou 3 frases) e **Como conferir** (onde clicar no link de preview da Vercel para ver funcionando).
- Um pedido = um PR pequeno. Não aproveite para refatorar outras telas.

## Comandos

```bash
pnpm install
cp .env.example .env.local   # senha e segredo de desenvolvimento
pnpm dev                     # http://localhost:3000 — senha em .env.local
pnpm check                   # lint + tipos + testes — precisa passar antes do PR
pnpm build                   # precisa passar antes do PR
```

Sem `DATABASE_URL` o app grava em `.data/db.json` e começa com dados fictícios de `src/lib/store/demo-data.ts`. Apague a pasta `.data/` para recomeçar. Ao criar uma coleção nova, acrescente exemplos fictícios dela em `demo-data.ts`.

O build não pode depender de rede: nada de `next/font/google` nem de buscar dados externos em tempo de build.

## Mapa do código

```
src/
  proxy.ts                 barra quem não está logado (todas as rotas, menos /login)
  app/
    login/                 tela e ação de login
    (app)/layout.tsx       casca com o menu; exige sessão
    (app)/<aba>/page.tsx   uma pasta por aba: busca os dados no servidor e entrega para a view
    api/backup/            download de tudo em JSON
  modules/<aba>/           tudo de uma aba: schema.ts (zod), a view (client component), lógica e testes
  lib/
    nav.ts                 lista das abas do menu
    collections.ts         registro das coleções (nome → schema)
    data.ts                listDocs / getDoc (leitura, no servidor)
    actions.ts             createDoc / updateDoc / upsertDoc / deleteDoc (server actions genéricas)
    use-doc-actions.ts     hook de cliente para chamar as ações (pending, error)
    store/                 Postgres em produção, arquivo JSON em desenvolvimento
    session.ts, auth.ts    cookie de sessão assinado
    format.ts              dinheiro, datas, plural, cn()
  components/              ui.tsx (Button, Input, Select, Field, Card, Badge, PageHeader, Stat, EmptyState, ErrorNote), dialog.tsx, app-shell.tsx
scripts/importar-planilha.ts  carga inicial a partir do .xlsx
```

## Dados: coleções de documentos, sem migrations

Tudo fica numa única tabela `docs (id, collection, data jsonb, created_at, updated_at)`. Uma "coleção" é só um nome mais um schema zod registrado em `src/lib/collections.ts`. **Criar uma coleção nova não exige migration nem mexer no banco.**

Regras que mantêm os dados existentes funcionando:

- Campo novo num schema existente **sempre** com `.default(...)`. Os registros antigos são relidos pelo schema e ganham o valor padrão; sem default eles somem da tela.
- Não renomeie nem remova um campo que já tem dados, e não mude o significado dele. Se precisar mesmo, crie um campo novo e deixe o antigo.
- A lista vem ordenada por data de criação. Para ordem manual use um campo `order: z.number().default(0)` e `byOrder()` de `lib/data.ts`.
- Listas pequenas que pertencem a um registro (as músicas de um momento, os itens de um orçamento) ficam dentro do próprio documento, como array com `id`.
- Dados reais nunca entram no repositório: nada de nomes de convidados, planilhas `.xlsx` ou `.env` em commits, testes ou exemplos. Use dados fictícios.

## Receita: criar uma aba nova

Use `src/modules/caixa-padrinhos/` + `src/app/(app)/caixa-padrinhos/` como modelo (é a aba mais simples e completa). Para uma aba "treinos de dança", por exemplo:

1. **Schema** — `src/modules/treinos-danca/schema.ts`:
   ```ts
   import { z } from "zod";

   export const danceSessionSchema = z.object({
     date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data"),
     notes: z.string().trim().max(500).default(""),
   });
   ```
2. **Registro** — em `src/lib/collections.ts`, acrescente `danceSessions: danceSessionSchema` ao objeto `collections`.
3. **Exemplos** — acrescente `danceSessions: [...]` (fictícios) em `src/lib/store/demo-data.ts`. O tipo `DemoData` obriga a ter a chave.
4. **View** — `src/modules/treinos-danca/dance-view.tsx` com `"use client"`, recebendo os documentos por props e gravando com `useDocActions()`:
   ```tsx
   const actions = useDocActions();
   actions.create("danceSessions", { date, notes }, onClose);
   actions.update("danceSessions", id, { notes });
   actions.remove("danceSessions", id);
   // actions.pending desabilita botões; <ErrorNote error={actions.error} /> mostra falhas
   ```
   As ações já validam com o schema, conferem a sessão e atualizam a tela. Não crie server actions novas para CRUD simples.
5. **Página** — `src/app/(app)/treinos-danca/page.tsx` (server component):
   ```tsx
   export const metadata: Metadata = { title: "Treinos de dança" };

   export default async function DancePage() {
     return <DanceView sessions={await listDocs("danceSessions")} />;
   }
   ```
6. **Menu** — acrescente a aba em `src/lib/nav.ts` (`href`, `label`, `shortLabel` se o nome for longo, `description`, ícone do `lucide-react`). A tela inicial e o menu do celular usam essa mesma lista.
7. Lógica com conta (totais, datas) vai num arquivo puro ao lado, com teste `*.test.ts`.

## Interface

- Textos em português do Brasil. Rotas e pastas de abas também em português; código (variáveis, tipos, nomes de coleção) em inglês.
- Pense primeiro no celular: ela usa o app em pé, com uma mão. Alvos de toque de pelo menos 36px, formulários em `Dialog`, nada que dependa de hover.
- Use os componentes de `src/components/` e as cores do tema (`paper`, `surface`, `ink`, `muted`, `line`, `accent`, `accent-soft`, `gold`, `danger`) definidas em `src/app/globals.css`. Títulos usam `font-display`. Não introduza cores soltas nem outra biblioteca de UI.
- Todo `grid` começa com `grid-cols-1` (ou outro `grid-cols-*` base). Sem isso, um nome comprido estoura a largura no celular.
- Valores em dinheiro: `formatMoney` para mostrar, `parseDecimal` para ler o que foi digitado (aceita "1.234,56").
- Exclusões pedem confirmação (`window.confirm`).

## Segurança — não enfraquecer

- O site inteiro fica atrás de uma senha única (`APP_PASSWORD`) e de um cookie assinado (`SESSION_SECRET`). `src/proxy.ts`, `src/lib/session.ts`, `src/lib/auth.ts` e `src/app/login/` só mudam se o pedido for explicitamente sobre login.
- Páginas novas ficam dentro de `src/app/(app)/` — o layout dali já exige sessão e força renderização por requisição.
- Toda server action nova e toda rota em `src/app/api/` começa conferindo `isAuthenticated()`. Server actions são endpoints públicos.
- Nunca exponha dados em rotas públicas, nunca registre dados pessoais em logs, nunca coloque segredos no código.

## Planejado

- **Financeiro ligado aos fornecedores**: a aba Financeiro (`src/modules/financeiro/`) já tem caixinhas (`funds`), aportes e juros (`fundEntries`), transferências entre caixinhas (`transfers`) e saídas previstas (`payments`), com o caixa mês a mês calculado em `cashflow.ts`. O próximo passo é ligar cada saída a um orçamento com situação "fechado": acrescente em `payments` um `quoteId` (com `.default("")`), sem alterar `quotes`. Uma saída com `paid: true` já saiu do caixa; sem isso ela é previsão e, se a data passou, pesa no mês atual. O aporte e a transferência seguem a mesma ideia com `done`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

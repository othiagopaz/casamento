# Casamento

App privado de planejamento do casamento. Substitui a planilha: convidados, orçamentos de fornecedores, músicas, diário de maquiagem e caixa dos padrinhos, cada um com a sua dinâmica.

- **Quem usa pede mudanças pelo Codex** — veja [docs/COMO-PEDIR-MUDANCAS.md](docs/COMO-PEDIR-MUDANCAS.md).
- **Agentes (Codex, Claude)** — leiam [AGENTS.md](AGENTS.md) antes de mexer.

## Rodando local

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Sem `DATABASE_URL`, os dados ficam em `.data/db.json` e começam com exemplos fictícios. A senha de desenvolvimento está em `.env.local`.

```bash
pnpm check   # lint + tipos + testes
pnpm build
```

## Como funciona

- **Next.js (App Router) + Tailwind**, publicado na Vercel.
- **Postgres** (Neon) com uma única tabela de documentos (`docs`). Cada aba grava numa "coleção" validada por um schema zod. Não há migrations: criar uma aba nova não mexe no banco.
- **Acesso**: senha única do casal (`APP_PASSWORD`) → cookie assinado e `httpOnly` válido por 60 dias (`SESSION_SECRET`). Todas as rotas passam pelo `src/proxy.ts`; as server actions conferem a sessão de novo. O site pede para não ser indexado.
- **Código no Git, dados no banco.** Nenhum dado real entra no repositório.

## Publicando (uma vez)

1. **GitHub**: crie o repositório e suba este código.
2. **Vercel**: importe o repositório (framework Next.js, sem configuração extra).
3. **Banco**: em *Storage*, crie um Postgres (Neon) e conecte **só ao ambiente Production**.
   Previews ficam sem banco de propósito: mostram dados de exemplo, então testar um PR nunca altera os dados reais.
4. **Variáveis de ambiente** (Production e Preview):
   - `APP_PASSWORD` — a senha do casal, com 10 caracteres ou mais.
   - `SESSION_SECRET` — `openssl rand -base64 48`. Trocar esse valor desloga todo mundo.
5. **Carga inicial** a partir da planilha (exportada como `.xlsx`), apontando para o banco de produção:
   ```bash
   vercel env pull .env.local --environment=production
   pnpm importar-planilha ~/Downloads/Wedding.xlsx
   ```
   Depois da carga, apague o `DATABASE_URL` do `.env.local` para voltar a desenvolver com dados de exemplo.
   Rodar de novo com `--substituir` **apaga** o que está no banco e reimporta.
6. **Links de preview**: por padrão a Vercel exige login da Vercel para abrir previews. Para quem não tem conta na Vercel conseguir abrir, desligue *Vercel Authentication* em *Settings → Deployment Protection* — o app continua protegido pela própria senha.

### Plano Hobby da Vercel e repositório privado

No plano Hobby, a Vercel só publica commits de um repositório **privado** quando o autor do commit é o dono da conta Vercel. Com duas pessoas (ou o Codex em nome de outra pessoa) fazendo commits, os deploys dela são bloqueados. Saídas: plano Pro, repositório público (aqui não há dados nem segredos no código), ou a conta da Vercel e o Codex usarem a mesma conta do GitHub.

## Dia a dia

Pedido no Codex → PR → link de preview → Merge → produção. A Vercel só troca a versão no ar se o build passar, e qualquer versão anterior pode ser restaurada em *Deployments → Promote/Rollback*.

Cópia de segurança dos dados: **Ajustes → Baixar cópia de segurança** (JSON com tudo).

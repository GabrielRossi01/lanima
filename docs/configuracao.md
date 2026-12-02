# Configuração

Como rodar o Lanima no computador e publicar de graça (Vercel Hobby + Supabase Free + IA gratuita).

## Rodar no computador

Requisitos: Node.js 22 ou mais recente, npm e o [Docker Desktop](https://www.docker.com/products/docker-desktop/) aberto (para o Supabase local).

```bash
npm install
cp .env.example .env.local   # e preencha com os valores do Supabase local (abaixo)
npm run db:start             # sobe o Supabase local: banco, login, arquivos e caixa de e-mail
npm run dev                  # http://localhost:3000 (sem service worker em desenvolvimento)
```

O `npm run db:start` mostra a **API URL** e a **Publishable key** locais: copie para `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` no `.env.local` (`npx supabase status` mostra de novo). Esses valores locais são padrão do CLI e só funcionam no seu computador.

- **E-mails de login no computador:** nenhum e-mail sai de verdade. Eles aparecem no Mailpit, em http://127.0.0.1:54324.
- **Usuária de exemplo:** `maria@lanima.test`, com as matérias dos mockups (`supabase/seed.sql`). Peça o código em /entrar e abra o Mailpit.
- **Painel do banco:** Supabase Studio em http://127.0.0.1:54323.
- `npm run db:reset` apaga o banco local e roda de novo as migrações e o seed. `npm run db:stop` desliga tudo.

Para testar o PWA de verdade (service worker, modo offline), use o build de produção:

```bash
npm run build
npm run start        # http://localhost:3000
```

### Scripts

| Script                            | O que faz                                                                                                                                                |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Servidor de desenvolvimento (antes, copia os leitores de texto para `public/vendor`)                                                                     |
| `npm run build` / `npm run start` | Build e servidor de produção                                                                                                                             |
| `npm run lint`                    | ESLint                                                                                                                                                   |
| `npm run typecheck`               | Gera os tipos de rota do Next e roda o `tsc`                                                                                                             |
| `npm run test`                    | Testes unitários (Vitest + Testing Library)                                                                                                              |
| `npm run test:e2e`                | Faz o build de produção, sobe o `next start` (service worker ativo) e roda o E2E: iPad Pro 11 e iPhone 16 no WebKit; Galaxy Tab S9 e Pixel 7 no Chromium |
| `npm run test:e2e:chromium`       | O mesmo, com os perfis do iPad e do iPhone no Chromium (veja a nota sobre Windows abaixo)                                                                |
| `npm run format`                  | Prettier                                                                                                                                                 |
| `npm run icons`                   | Gera os ícones do PWA em `public/icons` a partir do logo                                                                                                 |
| `npm run db:start` / `db:stop`    | Liga e desliga o Supabase local (Docker)                                                                                                                 |
| `npm run db:reset`                | Recria o banco local: migrações + `supabase/seed.sql`                                                                                                    |
| `npm run db:types`                | Gera `lib/supabase/database.types.ts` a partir do banco local                                                                                            |
| `npm run test:db`                 | Testes de RLS (pgTAP) no banco local: uma usuária não lê nem altera os dados de outra                                                                    |
| `npm run check`                   | Lint + typecheck + testes unitários                                                                                                                      |

Na primeira vez, instale os navegadores do Playwright: `npx playwright install chromium webkit`.

O E2E usa sempre o **Supabase local** (precisa do `npm run db:start` antes) e nunca um projeto hospedado: ele cria contas de teste, lê os e-mails no Mailpit e confere o banco direto.

> **Windows + Docker Desktop:** na máquina de desenvolvimento, uma parte pequena dos pedidos ao Supabase local (cerca de 4% sob a carga da suíte) fica parada entre o Windows e a porta do Docker: o Kong registra `499` (o cliente desistiu) e o serviço de login nunca recebe o pedido, enquanto centenas de pedidos isolados, do navegador e do Node, respondem em ~15 ms. No E2E local isso aparece como timeouts aleatórios em testes que falam com o Supabase. O CI (Linux) é a referência; localmente, rode de novo só o teste que falhou para confirmar.

> **Windows:** alguns antivírus bloqueiam o executável do WebKit do Playwright (`Playwright.exe`, erro `EPERM`). Nesse caso, rode `npm run test:e2e:chromium` localmente: ele usa a tela, o toque e o user agent do iPad e do iPhone no Chromium. O WebKit de verdade roda no GitHub Actions a cada push. O E2E nunca reaproveita um servidor já aberto: se a porta 3100 estiver ocupada, ele falha em vez de testar o servidor errado.

> **Por que `127.0.0.1` e não `localhost` no E2E:** no Windows, `localhost` resolve primeiro para `::1`. Na máquina de desenvolvimento, as conexões locais por esse caminho eram interceptadas (provavelmente pela proteção web do antivírus): os pedidos chegavam ao `next start` 10 a 30 s atrasados, ou nunca chegavam, enquanto o servidor respondia em milissegundos. Com `127.0.0.1`, a mesma suíte passou em 6 de 6 rodadas. Para testar um servidor já aberto (por exemplo, ligado há muito tempo), use `E2E_BASE_URL=http://127.0.0.1:<porta> npx playwright test`.

## Página de componentes

`/design` mostra todos os componentes-base lado a lado nos temas claro e escuro. Os mockups aprovados ficam em `design-reference/` (só leitura).

## Publicar na Vercel Hobby (grátis)

1. Crie um repositório no GitHub e envie o projeto (`git push`).
2. Entre em [vercel.com](https://vercel.com) com a conta do GitHub, no plano **Hobby** (gratuito, uso pessoal e não comercial).
3. **Add New → Project**, escolha o repositório e clique em **Deploy**. A Vercel detecta o Next.js sozinha; não precisa mudar nenhuma configuração.
4. Ao terminar, a Vercel mostra o endereço `https://<nome>.vercel.app`. Cada `git push` na branch `main` publica de novo.

Antes do primeiro deploy da Fase 2, crie o projeto no Supabase (próxima seção) e cadastre em **Project → Settings → Environment Variables**:

| Variável                               | Valor                                                                         |
| -------------------------------------- | ----------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase → Project Settings → Data API → Project URL                          |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys → Publishable key (`sb_publishable_…`) |
| `NEXT_PUBLIC_AUTH_PROVIDERS`           | Botões sociais ativos (`google,notion`; seção abaixo); vazio, só e-mail       |
| `GOOGLE_GENERATIVE_AI_API_KEY`         | Fase 6: chave gratuita do Google AI Studio (seção “IA grátis”)                |
| `GROQ_API_KEY`                         | Fase 6: chave gratuita da Groq (reserva)                                      |
| `AI_PRIMARY_*` / `AI_FALLBACK_*` / …   | Fase 6: os mesmos valores do `.env.example` (provedores, modelos, limites)    |
| `SUPABASE_SECRET_KEY`                  | Fase 11: Supabase → Project Settings → API Keys → Secret key (`sb_secret_…`)  |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`         | Fase 11, notificações: `npx web-push generate-vapid-keys` (a pública)         |
| `VAPID_PRIVATE_KEY`                    | Fase 11, notificações: a privada do mesmo par                                 |
| `CRON_SECRET`                          | Fase 11, notificações: um valor longo e aleatório                             |

As chaves de IA, a `SUPABASE_SECRET_KEY`, a `VAPID_PRIVATE_KEY` e o `CRON_SECRET` **não** levam `NEXT_PUBLIC_`: ficam só no servidor. Depois de mudar variáveis, faça **Deployments → ⋯ → Redeploy**: as `NEXT_PUBLIC_*` entram no código no momento do build.

As notificações usam a **Vercel Cron** (`vercel.json`): `/api/cron/manha` às 11h UTC (8h em São Paulo) e `/api/cron/noite` às 23h UTC (20h). No plano Hobby, cada tarefa roda uma vez por dia, em algum minuto dentro da hora marcada. Elas aparecem em **Settings → Cron Jobs** depois do deploy.

## Supabase grátis (projeto de verdade)

### 1. Criar o projeto

1. Entre em [supabase.com](https://supabase.com) com a conta do GitHub e crie uma organização no plano **Free**.
2. **New project**: nome `lanima`, uma senha forte para o banco (guarde num gerenciador de senhas) e a região **South America (São Paulo)**.
3. Em **Project Settings → API Keys**, copie a **Publishable key**; em **Data API**, a **Project URL**. Elas vão para a Vercel (seção anterior) e, se quiser testar o app local contra o projeto real, para o `.env.local`.

### 2. Rodar as migrações

No computador, na pasta do projeto:

```bash
npx supabase login                          # abre o navegador para autorizar o CLI
npx supabase link --project-ref <ref>       # <ref> é o código em https://supabase.com/dashboard/project/<ref>
npx supabase db push --remote               # cria tabelas, RLS e o bucket "avatars" NO PROJETO HOSPEDADO
npx supabase migration list --remote        # confira: as migrações aparecem na coluna Remote
```

> **Atenção ao `--remote`:** no CLI 3.x, `db push`, `migration list` e outros comandos de banco falam com o Supabase **local** por padrão (a primeira linha da saída mostra o alvo: `Target: local stack…`). Sem `--remote`, as tabelas são criadas só no seu computador e o app publicado recebe `404` ao buscar o perfil.

O `seed.sql` (dados de exemplo) **não** vai para o projeto real. A cada fase nova, rode `npx supabase db push --remote` de novo.

Contas criadas **antes** das migrações chegarem ao projeto ficam sem perfil (o app mostra "Não foi possível carregar seu perfil" com o código `406 · PGRST116`). A migração `…_backfill_profiles.sql` cria esses perfis no próximo `db push --remote`. Se precisar resolver na hora, pelo **SQL Editor**:

```sql
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;
```

### 3. Configurar o login

Em **Authentication → URL Configuration**:

- **Site URL:** `https://<seu-app>.vercel.app`
- **Redirect URLs:** `https://<seu-app>.vercel.app/callback` (e `http://localhost:3000/callback`, se for testar local contra o projeto real)

Em **Authentication → Emails → Templates**, nos modelos **Magic Link** e **Confirm signup**:

- **Assunto:** `Seu acesso ao Lanima`
- **Corpo:** cole o conteúdo de `supabase/templates/magic-link.html`. Ele traz o link **e** o código numérico. O código é o que funciona no iPhone e no iPad com o app instalado, porque o app instalado não compartilha o login com o Safari.

Em **Authentication → Providers → Email**, use **6** dígitos em Email OTP Length (o app aceita de 6 a 10, mas 6 é o mais fácil de digitar).

### 4. E-mail de verdade (SMTP gratuito)

O envio de e-mail que vem com o Supabase é só para testes: manda pouquíssimos e-mails por hora e só para os endereços da equipe do projeto. Para outras pessoas conseguirem entrar, configure um SMTP gratuito em **Project Settings → Authentication → SMTP Settings** (confira os limites atuais na documentação de cada serviço):

- **Gmail** (mais simples): numa conta Google com verificação em duas etapas, crie uma [senha de app](https://myaccount.google.com/apppasswords). Host `smtp.gmail.com`, porta `465`, usuário = o e-mail, senha = a senha de app, remetente = o mesmo e-mail.
- **Brevo** (plano grátis): crie a conta, verifique o e-mail remetente e use as credenciais SMTP do painel (host `smtp-relay.brevo.com`, porta `587`).

Em **Authentication → Rate Limits**, ajuste o limite de e-mails por hora ao que o SMTP escolhido permite.

### 5. Entrar com Google e Notion (opcional, grátis)

Nos dois, o endereço de retorno é `https://<ref>.supabase.co/auth/v1/callback`. As chaves secretas ficam só no painel do Supabase.

**Google**, no [Google Auth Platform](https://console.cloud.google.com/auth/overview):

1. Crie o projeto, preencha **Branding** e, em **Audience**, escolha **External** e publique (**In production**).
2. Em **Data Access**, deixe só `openid`, `userinfo.email` e `userinfo.profile`.
3. **Clients → Create client → Web application**: em **Authorized JavaScript origins**, o endereço da Vercel; em **Authorized redirect URIs**, o endereço de retorno.
4. Copie o Client ID e o Client Secret para **Supabase → Authentication → Sign In / Providers → Google** e ative.

**Notion**, no [portal de conexões](https://app.notion.com/developers/connections):

1. **New connection**: método **OAuth**, o endereço de retorno em **Redirect URI** e **Installable in: Any workspace** (não dá para mudar depois).
2. Em **Capabilities**, **User information with email addresses** (sem o e-mail, a entrada falha).
3. Copie o OAuth client ID e o OAuth client secret para **Supabase → Authentication → Sign In / Providers → Notion** e ative.

Na **Vercel**, crie a variável `NEXT_PUBLIC_AUTH_PROVIDERS` com `google,notion` e faça o redeploy. Só liste os que já estão ativos: um provedor desligado responde com uma página de erro crua. Para conferir sem entrar, abra `https://<ref>.supabase.co/auth/v1/authorize?provider=notion`: ativo, leva à tela do provedor.

A Apple ficou de fora: exige o Apple Developer Program (pago) e uma chave nova a cada 6 meses. No iPhone e no iPad com o app instalado, o provedor pode abrir no Safari e não voltar logado para o app: nesse caso, use o e-mail com código. Isso só dá para confirmar no aparelho.

### 6. Se o Supabase pausar

No plano Free, o projeto **pausa depois de 7 dias sem uso**: o app abre, mas não entra nem salva nada. Para reativar:

1. Entre em [supabase.com/dashboard](https://supabase.com/dashboard) e abra o projeto `lanima`.
2. Clique em **Restore project** e espere alguns minutos. Os dados continuam lá.
3. Não deixe pausado por muito tempo: depois de um período longo, a restauração pelo painel deixa de estar disponível. Confira o prazo atual na documentação do Supabase.

Usar o app pelo menos uma vez por semana evita a pausa.

## Instalar o Lanima

O PWA só instala por HTTPS, então use o endereço da Vercel.

- **Galaxy Tab (Chrome):** abra o endereço, toque em **Instalar o Lanima** no menu lateral (ou em ⋮ → **Instalar app**). O ícone aparece na tela inicial e o app abre em tela cheia.
- **iPad e iPhone (Safari):** abra o endereço no **Safari**, toque em **Compartilhar → Adicionar à Tela de Início → Adicionar**. O botão **Instalar o Lanima** do app mostra esse passo a passo. Em outros navegadores do iOS a instalação não funciona.

## IA grátis (Fase 6)

Resumos e questões usam só planos gratuitos, sem cartão:

1. **Gemini (principal):** entre em [aistudio.google.com](https://aistudio.google.com) com uma conta Google, **Get API key → Create API key**. Copie para `GOOGLE_GENERATIVE_AI_API_KEY`. Modelo: `gemini-3.5-flash-lite`, o que tem mais pedidos por dia no plano gratuito (confira os números atuais em **Rate limits** no AI Studio).
2. **Groq (reserva):** em [console.groq.com](https://console.groq.com), **API Keys → Create API Key**, para `GROQ_API_KEY`. Ela só atende pedidos pequenos (`AI_FALLBACK_MAX_TOKENS`), quando o Gemini falha ou chega ao limite.
3. Cadastre as duas chaves e as variáveis `AI_*` do `.env.example` na Vercel e faça **Redeploy**.

No plano gratuito, o Google pode usar o texto enviado para melhorar os modelos: por isso o app mostra, na primeira geração, o aviso de não enviar dados pessoais ou de pacientes.

**Limites por dia** (tabela `ai_limits`, uma linha só): 10 resumos e 15 gerações de questões por pessoa, e 400 pedidos para o app todo. Esse teto deve ficar abaixo dos pedidos por dia que o AI Studio mostra para o modelo; se o número de lá for menor, ajuste. Para mudar, no **SQL Editor**: `update public.ai_limits set app_daily_requests = 300;`.

## Versões

Versões estáveis instaladas em 22/11/2026, conferidas no npm. Onde a versão difere da “mais nova” do npm, o motivo está anotado.

| Pacote                                  | Versão          | Nota                                                                                                                            |
| --------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| next                                    | 16.4.6          | App Router, Turbopack. `cacheComponents` e `partialPrefetching` **desligados** (ver “Por que o cacheComponents está desligado”) |
| react / react-dom                       | 19.3.0          | Fixado pelo `create-next-app` 16.4.6                                                                                            |
| tailwindcss / @tailwindcss/turbopack    | 4.3.3           | Fixado pelo template do Next                                                                                                    |
| typescript                              | 5.9.3           | O npm já tem a 7.x, mas o template do Next 16.4 fixa a 5.x                                                                      |
| eslint / eslint-config-next             | 9.39.5 / 16.4.6 | O npm já tem o ESLint 10, mas o template do Next fixa o 9                                                                       |
| @serwist/turbopack / serwist            | 9.5.15          | Service worker com Turbopack                                                                                                    |
| esbuild                                 | 0.28.2          | Usado pelo Serwist para empacotar o service worker                                                                              |
| lucide-react                            | 1.77.0          | Ícones, traço 1.75                                                                                                              |
| prettier                                | 3.10.1          |                                                                                                                                 |
| vitest                                  | 5.1.1           | Exige `@types/node` 22+                                                                                                         |
| @testing-library/react                  | 16.3.3          |                                                                                                                                 |
| @playwright/test                        | 1.65.1          |                                                                                                                                 |
| sharp                                   | 0.35.5          | Só para gerar os ícones                                                                                                         |
| @types/node                             | 22.20.5         | Alinhado com o Node 22                                                                                                          |
| @supabase/supabase-js                   | 2.119.2         | Banco, login e arquivos                                                                                                         |
| @supabase/ssr                           | 0.12.7          | Sessão em cookies (proxy, `/callback`)                                                                                          |
| supabase (CLI)                          | 3.2.0           | Supabase local, migrações, tipos e testes de RLS                                                                                |
| @tanstack/react-query                   | 5.108.3         | Dados remotos com cache                                                                                                         |
| zod                                     | 4.6.7           | Validação de formulários                                                                                                        |
| browser-image-compression               | 2.0.2           | Reduz a foto antes do corte (sem o modo worker, que baixa código de um CDN)                                                     |
| react-easy-crop                         | 6.2.5           | Corte quadrado da foto com toque e pinça                                                                                        |
| server-only                             | 0.0.1           | Garante que `lib/supabase/server.ts` nunca vá para o navegador                                                                  |
| @dnd-kit/core / @dnd-kit/sortable       | 6.3.1 / 10.0.0  | Reordenar o conteúdo da matéria com dedo, caneta ou teclado (e o kanban da fase 8)                                              |
| @tanstack/react-query-persist-client    | 5.108.4         | Guarda matérias, conteúdo, avaliações e metas no aparelho (abre offline)                                                        |
| @tanstack/query-async-storage-persister | 5.108.4         | Persistência no `localStorage` (o persister síncrono está descontinuado)                                                        |
| pdfjs-dist                              | 6.5.438         | Texto dos PDFs, página por página (build "legacy", que também roda em iPads mais antigos)                                       |
| jszip                                   | 3.10.2          | Abre `.docx` e `.pptx` (licença MIT, das duas que ele oferece)                                                                  |
| tesseract.js / @tesseract.js-data/por   | 7.0.0 / 1.0.0   | OCR em português num Web Worker, modelo LSTM "best_int" (1,4 MB)                                                                |
| pdf-lib / @pdf-lib/fontkit              | 1.17.1 / 1.1.1  | "Exportar em PDF" no aparelho (e os arquivos de exemplo dos testes); carregados só ao exportar                                  |
| @fontsource/fraunces / dm-sans          | 5.3.0 / 5.3.0   | Fraunces e DM Sans (OFL) embutidas nos PDFs, convertidas para TrueType pelo `copy-vendor`                                       |
| perfect-freehand                        | 1.2.3           | Contorno dos traços do caderno a partir da pressão da caneta (MIT)                                                              |
| three / @types/three                    | 0.187.0         | Atlas 3D; carregado só quando o modelo 3D abre                                                                                  |
| @react-three/fiber / @react-three/drei  | 9.8.2 / 10.7.9  | Cena do Atlas em React (câmera, toque, carregar o `.glb` com Meshopt)                                                           |
| @gltf-transform/\* / meshoptimizer      | 4.5.1 / 1.3.0   | Só no computador, para comprimir os modelos do Atlas (`scripts/atlas`); não vão para o app                                      |

# Lanima

Planner de estudos de Biomedicina, instalável como app (PWA) no Galaxy Tab, no iPad, em celulares e no computador. Custo zero: Vercel Hobby + Supabase Free + planos gratuitos de IA.

> **Estado atual: equipe da extensão concluída (projetos compartilhados com código ou link, até 10 pessoas; quem coordena e o que cada um pode; responsáveis nos cartões; quadro ao vivo; suas horas e as da equipe; documentos da equipe; relatório com as suas horas ou as da equipe toda).** Fase 9 concluída (Grupo e ranking: criar ou entrar num grupo com código ou link, administrar e sair; pódio e ranking por semana, mês e semestre; atividade do grupo ao vivo; ranking da semana no Início; "Aparecer no ranking" no Perfil; o grupo vê só o progresso, nunca notas ou arquivos).** Fase 8: Projeto de extensão (vários projetos, quadro com arrastar e soltar por toque, caneta, mouse e teclado; horas de extensão; galeria com visualizador; cronograma; documentos ligados a Arquivos; horas e fotos registradas sem internet, que sobem depois; relatório em PDF; busca e próximo encontro no Início). Fase 7: Caderno (escrita com S Pen, Apple Pencil ou dedo, com pressão e rejeição da palma; selecionar, caneta e lápis com 6 cores, marca-texto com 5, borracha, caixas de texto e imagens; páginas, zoom e miniaturas; tudo offline e sincronizado; "Usar no resumo", PDF vetorial, compartilhar e "Salvar no caderno"). Fase 6: Resumos e testes (resumo em tópicos editável com as fontes, banco de questões, teste em 3 passos, modos treino e prova, resultado por tópico e nível, testes offline e PDFs). Fase 5: Arquivos com envio, fotos comprimidas, 250 MB por conta, leitura do texto no aparelho de PDF, Word, slides e fotos com OCR, prévia por página. Fase 4: modo foco com cronômetro, temas, sons, tela acesa, aviso do fim e registro das sessões. Fase 3: Matérias com cor, ícone e aulas da semana, conteúdo do plano de ensino (importar, marcar, reordenar), avaliações com contagem regressiva, metas do dia com as atrasadas no topo, Início com métricas, busca e próxima prova. Fase 2: login por e-mail (link e código) ou Google, onboarding e perfil. Fase 1: sistema visual, AppShell, temas e PWA. As próximas fases estão em `PROMPT_CLAUDE_CODE.md`, seção 10.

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

## Decisões técnicas da Fase 1

- **Tokens:** todas as cores são CSS variables em `app/globals.css`, nos dois temas. As cores padrão do Tailwind foram removidas, então só a paleta do Lanima existe (e nunca preto puro). Um teste (`tests/unit/contrast.test.ts`) lê o CSS e garante 4,5:1 em todo par de texto usado.
- **Cores de estado como texto:** `--success` (#4F9A78) e `--danger` (#C8605A) ficam abaixo de 4,5:1 sobre o branco. Elas continuam valendo para bordas, barras e ícones (onde o mínimo é 3:1), e textos de estado usam variantes mais fechadas: `--success-text`, `--danger-text`, `--warning-text`.
- **Tema sem piscar:** um script inline no `<head>` aplica `data-theme` antes da primeira pintura, a partir da escolha salva (Claro, Escuro) ou do sistema (Automático). A escolha fica no aparelho por enquanto e passa para o perfil (`profiles.tema`) na Fase 2.
- **Service worker:** gerado pelo Serwist em `/serwist/sw.js`, pelo route handler documentado (`force-static`, `revalidate = false`): é empacotado uma vez no `next build` e servido como arquivo estático, nunca em tempo de execução. O precache inclui o app shell, as fontes (`.woff2`), os ícones, `/inicio` e a página `/~offline`.
- **Folhas e diálogos:** usam o `<dialog>` nativo com `showModal()`: foco preso, Esc fecha, o resto da página fica inerte e o foco volta para quem abriu.

## Decisões técnicas da Fase 2

- **Colunas do banco em inglês** (`name`, `daily_focus_goal_min`, `show_in_ranking`…), interface em português. As cores das matérias continuam com as chaves da spec (`amarelo`, `rosa`…).
- **Quem decide "login, onboarding ou app" é o aparelho**, não o servidor (`features/auth/auth-gate.tsx`, regra pura em `lib/auth/gate.ts`). As páginas são cascas estáticas e os dados vêm do Supabase no navegador, protegidos pelo RLS. Um redirecionamento no servidor quebraria o uso offline e poderia fazer o service worker guardar a tela de login no lugar do `/inicio`. O `proxy.ts` só renova o cookie da sessão.
- **Offline:** a última conta e o último perfil ficam no aparelho; sem internet, o app abre com eles em vez de mandar para o login.
- **Entrar e Criar conta são telas separadas.** `/entrar` tem e-mail, Google e Notion. `/criar-conta` é o **passo 1 de 3** (só e-mail) e, depois do código, segue para o passo 2 em `/boas-vindas`. Uma conta nova por Entrar (ou pelo link do e-mail) começa em `/boas-vindas` no passo 1. Em Criar conta, um e-mail que já tinha conta entra nela e avisa. Em Entrar, a resposta nunca revela se um e-mail tinha conta. O Supabase junta os logins do mesmo e-mail.
- **E-mail com link e código:** o link entra direto em qualquer navegador (`/callback?token_hash=…`, sem depender do navegador que pediu); o código resolve o iPhone e o iPad com o app instalado.
- **`/callback` redireciona com endereço relativo** (`Location: /inicio`). O `next start` informa `localhost` como origem mesmo atendendo `127.0.0.1`; um redirecionamento absoluto levava a pessoa para outro host, sem o cookie da sessão.
- **O service worker nunca guarda respostas da API do Supabase** (`app/sw.ts`). A regra padrão do Serwist para outras origens guardaria perfil e matérias num cache que a próxima pessoa num tablet compartilhado poderia ver offline. Exceção: as fotos de perfil (cada envio tem um nome novo).
- **Foto de perfil:** recorte quadrado no aparelho, 512 px, WebP (ou JPEG quando o navegador não codifica WebP), em `avatars/<id da usuária>/avatar-<data>.webp`, bucket privado com URL assinada.
- **Tema na conta:** a escolha vale em todos os aparelhos (`profiles.theme`). O `localStorage` continua aplicando o tema antes da primeira pintura. Uma troca fica pendente, ligada à conta, até o servidor confirmar: se o app fechar antes (ou estiver offline), ela é enviada na próxima vez que o perfil carregar.

## Decisões técnicas da Fase 3

- **Horário estruturado, não texto livre.** A spec pede "horário (texto livre)", mas os mockups ordenam por próxima aula, marcam laboratório ("· lab") e mostram a agenda da semana no desktop. Cada matéria guarda suas aulas em `subjects.schedule_slots` (dia da semana, hora, sala, laboratório); o app escreve "Seg e Qua · 08h00" a partir disso. Decidido na aprovação do plano da fase 3.
- **Dono garantido pelo banco:** `subject_topics`, `assessments` e `goals` têm `user_id` e uma chave estrangeira composta `(subject_id, user_id)` para `subjects (id, user_id)`. Uma linha nunca aponta para a matéria de outra pessoa, mesmo que o RLS falhe. Excluir uma matéria apaga o conteúdo e as avaliações; as metas ficam, sem matéria.
- **Permissões explícitas em toda tabela nova** (`grant`), testadas no pgTAP: o projeto hospedado não dá permissões automáticas às tabelas novas.
- **Datas no fuso de São Paulo**, sempre como dia de calendário (`YYYY-MM-DD`), com a semana de segunda a domingo (`lib/dates/calendar.ts`).
- **Datas sempre em dd/mm/aaaa**, com campo próprio (`components/ui/date-field.tsx`): o `<input type="date">` segue o idioma do navegador ou do sistema e o site não consegue mudar. Exceções em texto: a saudação por extenso (spec) e os dias da agenda da semana. Pelo mesmo motivo, as **horas** são digitadas em 24 horas (`components/ui/time-field.tsx`).
- **10 cores de matéria:** as 5 da spec mais pêssego, lima, turquesa, índigo e orquídea, na mesma faixa de claridade. O marca-texto do caderno continua com as 5 da spec.
- **Exame** (recuperação) é um tipo de avaliação, sempre em vermelho (`--exam`). **Concluída** é marcada por quem estuda (`assessments.completed_at`), nunca deduzida da data; concluída deixa de contar como próxima.
- **Próximas provas** (Início) mostra provas, práticas e exames das matérias ativas, cada uma de uma cor: a da matéria se estiver livre, senão outra da paleta; exame é sempre vermelho. Seminários e entregas ficam na página da matéria. O card escuro "Próxima prova" da spec continua.
- **Metas atrasadas** (até 14 dias) aparecem no topo de "Metas de hoje" com "Mover para hoje". Os pontos de meta (fase 9) saem de `completed_at`: desmarcar desfaz.
- **Reordenar** escreve só a posição do tópico movido (ponto médio entre os vizinhos).
- **Offline:** matérias e metas são "online-first" (seção 6). A última cópia fica no aparelho (TanStack Query persistido), então as telas abrem sem internet com o aviso "Offline · mostrando dados salvos no aparelho". Alterações offline são recusadas com aviso; só as sessões de foco entram numa fila (fase 4).
- **Sair vale só para este aparelho** (`scope: "local"`): os outros continuam logados, e funciona sem internet (a sessão é removida antes do pedido ao servidor). Nada roda depois da resposta, que pode atrasar: quem leva para `/entrar` é só o AuthGate, uma vez. A cópia das listas é apagada na hora; também quando a sessão termina sozinha ou outra conta entra no aparelho (`lib/query/device-cache.ts`). As fotos de perfil já abertas continuam no cache do service worker por até 7 dias.

## Decisões técnicas da Fase 4 (modo foco: cronômetro e temas)

- **Cronômetro por horários** (`lib/focus/timer.ts`): o tempo sai de `startedAt` e `pausedDuration`, nunca de contar segundos. Fica no Dexie (`lib/db/local.ts`) por conta, vale entre abas e é apagado ao sair. Só `timer-dial.tsx` se redesenha a cada segundo.
- **O tema é só a pele:** `features/focus/themes/registry.ts` liga cada som às cores e à camada decorativa. As cores dos temas existem só ali, como variáveis CSS. Um teste confere 4,5:1 dos textos em todos os fundos, inclusive com cabeçalho e rodapé em repouso (Deep Focus) e com uma janela acesa por trás (Lo-fi).
- **Partículas com seed** (`lib/focus/particles.ts`): a metade, em aparelho fraco, é um recorte da lista inteira. Aparelho fraco: 4 núcleos ou menos, ou menos de 50 fps nos 3 primeiros segundos visíveis. Nos aparelhos Apple, só o FPS decide, porque o Safari limita os núcleos informados. `/foco?fps=1` mostra o FPS.
- **"Reduzir movimento" é do aparelho:** a animação começa desligada e não muda a escolha da conta; ligada à mão, a camada aparece parada.
- **Áudio:** Web Audio faz o loop sem intervalo entre `loopStart` e `loopEnd`; cada arquivo traz meio segundo de si mesmo antes e depois, para o atraso do codificador não aparecer. O som toca enquanto a sessão corre. A tela de bloqueio precisa de um elemento de mídia tocando, então um `<audio>` toca silêncio gerado na hora (`silent-track.ts`). Os arquivos só entram no cache depois de tocar (`app/sw.ts`); créditos em `public/sounds/CREDITS.md`.
- **Só `.m4a`:** todos os navegadores-alvo tocam AAC. Falta o `.ogg` alternativo, por não haver codificador Vorbis na máquina. Os testes usam um tom em WAV, porque o Chromium do Playwright não decodifica AAC.
- **Tailwind só no `globals.css`:** a regra do Turbopack que valia para todo `*.css` transformava CSS Modules em CSS comum.
- **Sessões (`focus_sessions`):** só a concluída é registrada; pular, reiniciar e o tempo em pausa não contam. O dia é o do **fim** da sessão, em São Paulo, e com o app fechado vale a hora em que o tempo acabou. A tabela aceita só leitura e inclusão; uma sessão por início (`unique (user_id, started_at)`), então reenviar não duplica. As pausas (`kind = 'pausa'`) existem na tabela, mas ainda não são gravadas.
- **Fim em qualquer tela:** `FocusWatcher` fica nos dois layouts, grava sessão e cronômetro na mesma transação do Dexie e avisa. Quem decide é o cronômetro salvo: uma aba que dormiu não conclui o que outra já pausou.
- **Minimizar e Encerrar:** com sessão em andamento, "Minimizar" volta para a última tela com menu e tudo continua; "Encerrar" pergunta antes, porque só a sessão concluída conta. Fora do Modo foco, `FocusIndicator` mostra o tempo, pausa e silencia (menu lateral, trilho ou acima da barra do celular); uma pausa não iniciada some dele em 30 min. O som vive na raiz (`FocusAudio` em `app/providers.tsx`), porque trocar de tela troca o layout; é solto quando não há sessão ou ao sair da conta. Os controles de mídia só existem com sessão em andamento.
- **Fila no aparelho** (`features/focus/session-store.ts`): a sessão conta na hora e sobe quando houver rede (ao concluir, abrir, voltar ao app ou reconectar; sem repetir em laço). A cópia enviada fica 2 dias, porque outra aba pode ainda não ter a lista nova; a soma junta as duas pelo início. Sair com sessão não enviada pede confirmação.
- **Números do dia** (`lib/focus/sessions.ts`): minutos, sessões, pontos (10 por hora, sem arredondar para cima) e sequência (dias com 25 min; hoje só soma). Os 30 dias recentes vêm sessão a sessão; os anteriores, somados por dia pela view `focus_days`.
- **Sons com nome novo quando mudam:** o arquivo antigo continua no cache de quem já tocou. A chuva atual foi escolhida pela medição (4% da energia abaixo de 150 Hz; a anterior tinha 80%).
- **Tela acesa** (`features/focus/use-wake-lock.ts`): Wake Lock enquanto a sessão corre, também minimizada; solto na pausa e pedido de novo ao voltar do segundo plano (o navegador o solta lá).
- **Aviso do fim** (`features/focus/end-alert.ts`): dois tons suaves feitos na hora com Web Audio (sem arquivo) e vibração no Android (o Safari não vibra). Só se o fim for percebido em até 10 s: voltar ao app bem depois mostra só o aviso. No iOS o som só sai depois de um toque, então os toques com sessão destravam o áudio; sem sessão ele é suspenso. Com o som silenciado, só vibra.

## Decisões técnicas da Fase 5 (arquivos e leitura do texto)

- **Banco** (`supabase/migrations/20261126000001_files_documents.sql`): `files` (arquivo no bucket privado `files`, em `<usuária>/<id do arquivo>`), `documents` (a leitura: estado, hash do texto, páginas, páginas excluídas) e `document_chunks` (trechos de até ~1.500 tokens, cada um de uma página só). A leitura é salva de uma vez pela função `save_extraction` (os trechos antigos saem e os novos entram juntos).
- **250 MB por conta:** o Supabase grátis tem 1 GB para todo o app. Um gatilho no banco soma os tamanhos e recusa o que passar (`LQ001`, com trava para dois envios ao mesmo tempo). O arquivo só sobe para o Storage se a linha dele já existir, então nada escapa da conta. Até 25 MB por arquivo (bucket e tabela).
- **Mesmo arquivo, uma vez:** o SHA-256 do arquivo escolhido (antes da compressão) é único por conta; enviar de novo só avisa onde ele já está.
- **Fotos:** o OCR lê a foto original (mais detalhe); o que vai para o Storage é a cópia comprimida (lado maior de 1.600 px, WebP ou JPEG, até ~400 KB). Câmeras dão nomes como `image.jpg`: esses viram "Foto 26-11 08h34".
- **Leitura no aparelho** (`lib/extract`, `features/files/reader.ts`): PDF com pdf.js; página com menos de 20 letras vai para o OCR (PDF escaneado). Word lido direto do XML com JSZip, **sem o mammoth** do prompt: o mammoth descarta as marcas de página que o Word salva (`w:lastRenderedPageBreak`), e são elas que dão a página certa. Word sem marcas (exportado do Google Docs) vira blocos do mesmo tamanho, tantos quanto as páginas declaradas no arquivo, mostrados como "pág. ≈2". Slides na ordem da apresentação, com as notas do apresentador.
- **Os leitores vêm do próprio app:** `scripts/copy-vendor.mjs` copia o worker do pdf.js, os dados dele, o motor do OCR e o português para `public/vendor/<pacote>-<versão>` antes do `dev` e do `build` (a pasta não vai para o git). Não entram no precache: o service worker guarda na primeira vez que um arquivo precisa (~6 MB) e depois funcionam offline.
- **Fila na aba:** envio e leitura continuam se ela trocar de tela; uma leitura por vez (o OCR pesa no tablet), com a tela acesa enquanto isso. Se o app fechar no meio, depois de 10 minutos sem notícia o arquivo mostra "Leitura interrompida" e "Ler de novo" (baixa o arquivo e lê).
- **Online primeiro:** a lista fica guardada no aparelho e abre offline; enviar, renomear, mover e excluir pedem internet, com aviso.
- **"Resumir em tópicos" e "Criar teste"** (no aviso depois do envio, no menu de cada arquivo e na barra de seleção) chegaram na Fase 6. O caderno em PDF chegou na Fase 7 (pelo menu de cada caderno); o backup chega na 11.
- **Arquivos de exemplo dos testes** (`tests/fixtures/files`): escritos para o projeto, gerados por `node scripts/make-fixtures.mjs`.

## IA grátis (Fase 6)

Resumos e questões usam só planos gratuitos, sem cartão:

1. **Gemini (principal):** entre em [aistudio.google.com](https://aistudio.google.com) com uma conta Google, **Get API key → Create API key**. Copie para `GOOGLE_GENERATIVE_AI_API_KEY`. Modelo: `gemini-3.5-flash-lite`, o que tem mais pedidos por dia no plano gratuito (confira os números atuais em **Rate limits** no AI Studio).
2. **Groq (reserva):** em [console.groq.com](https://console.groq.com), **API Keys → Create API Key**, para `GROQ_API_KEY`. Ela só atende pedidos pequenos (`AI_FALLBACK_MAX_TOKENS`), quando o Gemini falha ou chega ao limite.
3. Cadastre as duas chaves e as variáveis `AI_*` do `.env.example` na Vercel e faça **Redeploy**.

No plano gratuito, o Google pode usar o texto enviado para melhorar os modelos: por isso o app mostra, na primeira geração, o aviso de não enviar dados pessoais ou de pacientes.

**Limites por dia** (tabela `ai_limits`, uma linha só): 10 resumos e 15 gerações de questões por pessoa, e 400 pedidos para o app todo. Esse teto deve ficar abaixo dos pedidos por dia que o AI Studio mostra para o modelo; se o número de lá for menor, ajuste. Para mudar, no **SQL Editor**: `update public.ai_limits set app_daily_requests = 300;`.

## Decisões técnicas da Fase 6 (resumos e testes)

- **Banco** (`supabase/migrations/20261127000001_summaries_tests.sql`): `summaries` (o resumo em JSON com as chaves da seção 7.5, `version` para salvar sem perder edições), `questions` (o banco de questões: aprovada, descartada ou sinalizada), `tests`, `test_attempts` e `attempt_answers`, `ai_limits` e `ai_usage`. Testes de RLS e das regras em `supabase/tests/phase6.test.sql`.
- **A nota é do banco:** gatilhos corrigem cada resposta e calculam a nota quando a tentativa termina (certa 1, "parcial" 0,5, errada ou em branco 0); uma tentativa concluída não muda mais (`LQ010`). O aparelho usa as mesmas regras (`lib/study/grading.ts`) para mostrar o resultado na hora, também offline.
- **IA só no servidor** (`lib/ai`, rotas `/api/ai/resumo` e `/api/ai/questoes`): respostas em JSON com schema (Gemini `responseJsonSchema`, Groq `json_schema` estrito), validadas com Zod; cada ponto e cada questão precisam citar um arquivo e uma página enviados, senão saem. Acima de `AI_MAX_INPUT_TOKENS`, o resumo é feito por partes e juntado. A cota é reservada antes (`ai_reserve`) e acertada depois (`ai_settle`), com o limite da pessoa (`LQ002`) e o do app (`LQ003`). Questões já geradas para os mesmos trechos vêm do cache.
- **Provedor simulado:** `AI_PRIMARY_PROVIDER=mock` gera resumos e questões a partir do próprio texto, sem rede. O CI e o E2E usam só ele; os PDFs de exemplo estão em `tests/ai-fixtures`.
- **Edição do resumo sem perder nada:** cada mudança vai para uma fila no aparelho (Dexie) e é aplicada sobre a versão mais recente, em série. O servidor só aceita se a versão for a esperada; se outro aparelho salvou antes, o app busca a nova e avisa, sem sobrescrever.
- **Testes offline:** a tentativa fica no aparelho (Dexie), corrigida ali, com uma cópia das questões; sobe quando a rede volta (e ao sair da conta, com aviso se não der). `/estudo/fazer` e `/estudo/resultado` entram no precache e abrem sem internet com o teste guardado.
- **Listas no aparelho:** as chaves de cache de estudo começam com `["study", <id da pessoa>]`. O app apaga ao abrir as listas guardadas de outra pessoa, olhando esse segundo item.
- **Sequência e Início:** um dia conta na sequência com 25 minutos de foco **ou** um teste concluído. "Acerto médio" é a média dos testes de hoje e dos 6 dias antes, no fuso de São Paulo.
- **PDFs no aparelho** (`lib/study/pdf.ts`): pdf-lib com Fraunces e DM Sans, uma coluna, as fontes citadas no rodapé de cada página e o gabarito à parte quando ela pede. As fontes do `@fontsource` vêm em WOFF; o `copy-vendor` converte para TrueType (`scripts/woff-to-ttf.mjs`), porque o PDF precisa da fonte crua e o recorte de glifos do fontkit quebra com WOFF. Sem as fontes (offline antes da primeira exportação), o PDF sai com as fontes padrão. As ligaduras ficam desligadas para o texto copiado do PDF sair igual.
- **Fica para depois:** "Gerar questões sobre isto" no Atlas (fase 10) e os pontos dos testes no ranking (fase 9; a regra já está em `pointsFor`). "Salvar no caderno" chegou na Fase 7.

### Por que o cacheComponents está desligado

O template do Next 16.4 vem com `cacheComponents` e `partialPrefetching` ligados. No Lanima eles estão desligados por causa do service worker:

- O Serwist gera o `sw.js` num route handler que depende de `dynamic = "force-static"` e `revalidate = false` para ser empacotado só no build. O `cacheComponents` proíbe essas configurações.
- A alternativa (envolver o empacotamento em `use cache`) herda um tempo de vida de cache: depois de 15 minutos, o servidor reempacotava o service worker em tempo de execução (glob, hash e esbuild) e **travava por 7 a 10 s**, derrubando a navegação. Nenhum perfil do `cacheLife` desliga a revalidação, e na Vercel o reempacotamento rodaria numa função sem os arquivos de `.next/static`, gerando um service worker com precache vazio.
- Hoje nenhuma tela depende do PPR nem da preservação de estado entre rotas: os dados vêm do Supabase no cliente.

**Alternativa futura para religar a flag:** o “configurator mode” do Serwist (`@serwist/next/config` + rodar `serwist build` depois do `next build`), que gera o service worker como arquivo estático, fora de qualquer route handler. Um teste E2E de regressão (“service worker é estático…”) garante que o `sw.js` continue com `s-maxage` de 1 ano.

## Decisões técnicas da Fase 7 (caderno)

- **Banco** (`supabase/migrations/20261127000002_notebooks.sql`): `notebooks`, `notebook_pages` (traços e elementos em JSON, `version` subida por gatilho, até 1,5 MB de JSON por página) e `notebook_images` (fotos coladas, no bucket privado `notebook`, que contam nos 250 MB da conta junto com os arquivos). `documents` agora lê um arquivo **ou** uma página do caderno. Testes de RLS e das regras em `supabase/tests/phase7.test.sql`.
- **Offline e sincronização** (`lib/notebook/sync.ts`): tudo é gravado primeiro no aparelho (Dexie) e sobe depois, quando há rede, com nova tentativa de 2 s a 60 s se falhar. Cada mudança leva a hora em que foi feita: por página, **a mais nova vale** (`save_notebook_page`), e uma gravação mais velha que chega atrasada não muda nada. Um relógio adiantado conta como "agora". A página aberta e a lista abrem sem internet (estão no precache).
- **O editor** (`features/notebook/editor/ink-engine.ts`): o papel é um fundo CSS que o navegador escala; os traços prontos ficam em dois canvas (marca-texto atrás, tinta na frente), redesenhados só quando a vista ou os traços mudam, e só o que aparece na tela; o traço em andamento tem um canvas só dele. Pointer Events com pontos agrupados (`getCoalescedEvents`) e previstos (`getPredictedEvents`), contorno do perfect-freehand com a pressão. Com 2.000 traços, cada quadro do traço em andamento leva poucos milissegundos (medido no E2E).
- **Caneta, palma e dedos** (`lib/ink/input.ts`): a caneta desenha; enquanto ela está na tela (e 0,6 s depois), um toque é a palma e é ignorado. Um dedo rola e dois dão zoom (50% a 400%); com "Desenhar com o dedo" (ligado por padrão no celular), um dedo escreve. O botão lateral da S Pen (ou a ponta de borracha) apaga enquanto está apertado. Toque de dois dedos desfaz.
- **Formato dos traços:** `{ id, tool, color, size, points: [[x, y, pressão]] }` numa folha A4 de 1000 de largura, 1 casa decimal (pressão com 2) e pontos simplificados (Ramer–Douglas–Peucker) antes de salvar. As cores são nomes, não códigos: o grafite vira branco no tema escuro e o marca-texto usa as cores fechadas.
- **Marca-texto:** cor cheia com "multiplicar" no tema claro, em vez da opacidade 0,4 do prompt: com as cores pastel, 0,4 ficava quase invisível e diferente do mockup. Continua transparente (os pontos e a tinta aparecem) e passar duas vezes não escurece.
- **Tamanho da página:** 1,5 MB de JSON comportam cerca de 2.000 a 3.000 traços de letra à mão. Aos 90%, o app avisa "Página quase cheia" com o botão "Nova página".
- **Imagens:** comprimidas como as fotos de Arquivos (WebP de cerca de 400 KB), guardadas no aparelho e enviadas depois. Uma imagem que saiu da página libera o espaço na sincronização seguinte, nunca enquanto a página está aberta (o desfazer ainda pode trazê-la de volta), e só as que este aparelho conhece.
- **"Usar no resumo":** o texto das caixas de texto e o OCR das fotos coladas (o mesmo leitor de Arquivos) viram a leitura da página, uma fonte de resumos e testes como um arquivo ("Aula 07 · pág. 2").
- **Melhoria futura: ler a letra à mão.** Nesta versão a escrita à mão não passa por OCR, porque em português o resultado ainda é fraco. Quando houver um reconhecimento de escrita bom e grátis (no aparelho, para não enviar a página a terceiros), ele entra aqui: os traços já guardam a ordem e a pressão de cada ponto, que é o que esses modelos usam.
- **PDF e compartilhar** (`lib/notebook/pdf.ts`): a página ou o caderno inteiro, feitos no aparelho com pdf-lib. Os traços saem em vetor (o mesmo contorno da tela), as caixas de texto como texto de verdade e as fotos embutidas (o WebP vira JPEG, porque o pdf-lib só aceita PNG e JPEG). "Compartilhar" usa a folha do sistema (Web Share API com arquivo); onde ela não existe, o PDF é baixado.
- **"Salvar no caderno"** (no Resumo): os tópicos viram caixas de texto em páginas novas, num caderno escolhido ou num novo com o nome do resumo.
- **Testes:** a caneta com pressão e os toques são simulados pelo protocolo do Chromium (`Input.dispatchMouseEvent` com `pointerType: "pen"`, `Input.dispatchTouchEvent`); por isso esses testes rodam só no Chromium. **O aceite da fase é no aparelho:** S Pen no Chrome do Galaxy Tab e Apple Pencil no Safari do iPad (pressão, palma, botão lateral e fluidez).

## Decisões técnicas da Fase 8 (projeto de extensão)

- **Banco** (`supabase/migrations/20261128000001_extension.sql`): `extension_projects` (nome, orientação, entrega final, horas exigidas, arquivado), `extension_tasks` (coluna, posição fracionária, etiqueta com cor, data; `done_at` marcado pelo servidor quando a tarefa chega em "Feito"), `extension_hours`, `extension_events` e `extension_photos` (bucket privado `extension`; a foto só sobe depois de registrada, e conta nos 250 MB junto com os arquivos e as imagens do caderno). Um arquivo de Arquivos pode pertencer a um projeto (`files.extension_project_id`); excluir o projeto não apaga o arquivo. Testes em `supabase/tests/phase8.test.sql`.
- **Equipe:** nesta fase o projeto era de uma conta só. A equipe compartilhada veio depois da Fase 9 (veja "Equipe da extensão", abaixo).
- **Quadro** (`features/extension/board.tsx`, @dnd-kit): mouse e caneta arrastam na hora; o dedo segura um instante (um deslize rápido continua rolando a tela); no teclado, Espaço pega o cartão, as setas mudam o lugar e a coluna e Enter abre. Só o cartão movido é gravado (a coluna e o meio entre os vizinhos). No celular e no Galaxy Tab em pé as colunas passam de lado, e a tela rola sozinha ao levar um cartão até a borda. O quadro precisa de internet para mudar; sem ela, fica só para leitura.
- **Sem internet, no campo** (`features/extension/outbox.ts`): horas e fotos vão primeiro para uma fila no aparelho (Dexie) e aparecem na hora, marcadas "na fila"; sobem sozinhas quando a rede volta, mesmo depois de fechar o app. Cada uma tem o id criado no aparelho, então reenviar a mesma não duplica. Se o espaço de 250 MB acabou, as fotos esperam no aparelho e o app avisa. A tela abre offline (lista no cache persistido e `/extensao` no precache), e as fotos já vistas ficam guardadas no aparelho.
- **Horários** do cronograma são digitados e mostrados no fuso de São Paulo, qualquer que seja o fuso do aparelho.
- **Relatório em PDF** (`lib/extension/report.ts`): feito no aparelho com o mesmo escritor dos PDFs de resumo (Fraunces + DM Sans): horas em tabela com o total, tarefas concluídas com a data e as fotos com legenda, duas por linha. Funciona offline; uma foto que nunca foi aberta neste aparelho fica de fora sem internet, e o relatório diz quantas. Baixar ou compartilhar pela folha do sistema.
- **Layout:** no Galaxy Tab deitado (1024 px) o resumo (horas, galeria e próximo encontro) fica embaixo do quadro; ao lado só a partir de 1280 px, onde as três colunas ainda têm espaço.
- **Busca e Início:** a busca encontra projetos, tarefas (inclusive as anotações) e encontros, e abre o projeto na aba certa (`/extensao?projeto=…&aba=…`). O Início mostra o próximo encontro dos projetos em uso.

## Decisões técnicas da Fase 9 (grupo e ranking)

- **Banco** (`supabase/migrations/20261129000001_groups_ranking.sql`): `groups` (nome, código `BIO-4K2`, quem administra), `group_members` (uma pessoa, um grupo; até 30), `group_join_failures` e `activity_events`. Testes em `supabase/tests/phase9.test.sql`.
- **Privacidade:**
  - o grupo nunca lê as tabelas de ninguém: tudo o que ele vê passa por funções `security definer` com colunas fixas (`group_leaderboard`, `group_activity`, `my_group_members`, `group_preview`);
  - o grupo vê pontos, horas de foco, metas e testes concluídos e a sequência; nunca o título de uma meta, a nota de um teste, anotações ou arquivos;
  - "Aparecer no ranking" desligado tira a pessoa do ranking e da atividade, para todo mundo do grupo.
- **Pontos** (Semana a partir de segunda, Mês, Semestre fev–jul e ago–jan, no fuso de São Paulo):
  - 1 h de foco +10 (até 12 h por dia);
  - meta concluída +5 (até 10 por dia);
  - teste concluído +5, mais 3 com 70% ou mais;
  - dia de sequência +3.
- **Administração:**
  - quem cria administra: muda o nome, gera um código novo (o antigo deixa de valer) e remove pessoas;
  - se sair, quem está há mais tempo assume;
  - o último a sair apaga o grupo.
- **Códigos:** digitados de qualquer jeito (`bio 4k2` vira `BIO-4K2`); dez códigos errados em uma hora bloqueiam novas tentativas por um tempo.
- **Convite por link** (`/entrar/BIO-4K2`):
  - mostra o grupo mesmo sem conta;
  - quem já tem conta entra e volta ao convite;
  - quem cria a conta encontra o código já preenchido no último passo do onboarding (guardado no aparelho);
  - quem já está em outro grupo é avisado antes de trocar;
  - a prévia do convite é lida fora do cache de consultas, porque sem sessão o app limpa esse cache.
- **Ao vivo:**
  - o servidor escreve `activity_events` para cada foco, meta, teste, sequência e entrada;
  - o app escuta só essa tabela e `group_members` pelo Supabase Realtime, filtrados pelo grupo, e relê ranking e atividade 1,5 s depois de uma leva de mudanças;
  - relê também quando a inscrição fica pronta, para cobrir o que aconteceu antes dela.
- **Sem internet:** o ranking, as pessoas e a atividade ficam no cache persistido e a tela avisa que mostra os pontos de quando você esteve online. Criar, entrar e sair precisam de internet.
- **Publicar:** rode `npx supabase db push --remote`. O Realtime já vem ligado no projeto hospedado; a migração põe as duas tabelas na publicação `supabase_realtime`.

## Decisões técnicas da equipe da extensão

- **Banco** (`supabase/migrations/20261130000001_extension_team.sql`):
  - `extension_members` (até 10 pessoas) e um código por projeto (`HIP-7Q3`), que nunca repete o de um grupo;
  - `extension_task_assignees` (os responsáveis dos cartões, sempre da equipe);
  - cada linha diz quem a fez (`user_id`) e pertence ao projeto por uma chave simples; as chaves que prendiam tudo ao dono do projeto saíram;
  - os projetos que já existiam viraram equipes de uma pessoa, com o dono coordenando; nada mais muda;
  - testes em `supabase/tests/extension_team.test.sql`.
- **Quem pode o quê:**
  - quem cria coordena: muda o projeto, arquiva, exclui, gera código novo e remove pessoas;
  - todos da equipe veem tudo e editam o quadro e o cronograma;
  - horas e fotos, só quem registrou;
  - um arquivo ligado ao projeto a equipe abre e baixa; continua em Arquivos (e no espaço) de quem enviou, e só essa pessoa tira do projeto.
- **Saídas:**
  - se quem coordena sai, assume quem entrou primeiro;
  - o último a sair leva o projeto;
  - quem sai deixa as horas e fotos no projeto, com o nome dela, e deixa de ser responsável pelos cartões;
  - uma conta excluída passa o projeto adiante; os cartões e encontros dela ficam.
- **Convite:** `/entrar/projeto/HIP-7Q3`, com e sem conta, como o do grupo. O código também entra pelo campo "Código de convite" do onboarding e por "Entrar com código" na Extensão.
- **Horas:**
  - cada estudante cumpre as suas: "Suas horas de extensão", com o total da equipe embaixo;
  - a aba Equipe mostra as horas de cada pessoa;
  - o relatório em PDF pergunta "Só as minhas horas" (o padrão) ou "Equipe toda", com o total de cada pessoa e o nome em cada registro.
- **Ao vivo:** o quadro escuta os cartões, os responsáveis e a equipe do projeto pelo Supabase Realtime. Horas, fotos e cronograma são relidos quando a tela volta para a frente.
- **Fila do aparelho:**
  - horas presas a um cartão que alguém apagou sobem sem o cartão;
  - quem saiu da equipe com horas ou fotos na fila recebe um aviso, e elas saem da fila.
- **Excluir o projeto:** apaga antes os arquivos das fotos da equipe (a regra que deixa quem coordena apagá-los depende das linhas, que vão embora com o projeto).
- **Arquivos e busca:** mostram só os seus arquivos, mesmo que a equipe possa abrir um documento ligado ao projeto. Tarefas, encontros e projetos da equipe aparecem na busca.
- **Publicar:** rode `npx supabase db push --remote` (a migração altera as tabelas da Extensão preservando os dados).

## Decisões técnicas da Fase 10 (Atlas 3D)

- **Camadas:** Ossos, Músculos, Células e Tecidos em `/atlas`.
  - Ossos e músculos são os modelos do [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) convertidos (CC BY-SA 4.0, derivado do BodyParts3D, CC BY-SA 2.1 Japan).
  - O neurônio e os 6 cortes de tecido foram modelados no código do Lanima (`features/atlas/stage-3d.tsx`).
- **Conteúdo:** as 36 estruturas, cada uma com 3 fatos e as disciplinas onde aparece, ficam em `content/atlas/*.json`, revisáveis sem mexer no código. O app valida tudo com Zod ao carregar, e um teste confere o formato.
- **Modelos** (`public/atlas`, gerados por `scripts/atlas`, ver o `README.md` de lá):
  - uma peça por estrutura e lado, mais o resto do esqueleto (mãos, pés, dentes), que aparece mas não é tocável;
  - ossos com ~99 mil triângulos (660 KB) e músculos com ~91 mil (580 KB), comprimidos com Meshopt; um teste limita a 8 MB por camada;
  - só ossos e músculos: os modelos não comerciais do template (orelha interna, rim) nunca entram;
  - os créditos ficam ao lado do Atlas, em "Sobre e créditos" e em `public/atlas/LICENSE.txt`.
- **Desempenho:**
  - o three.js (~270 KB comprimido) e a cena só carregam quando o 3D abre (`next/dynamic`);
  - o modelo baixa junto com esse código, não depois;
  - a cena só redesenha quando algo muda (`frameloop="demand"`), poupando a bateria;
  - o service worker guarda os modelos depois da primeira vez (cache `atlas-models`, por versão).
- **Sem o modelo:** enquanto ele baixa, ou offline antes do primeiro download, aparecem formas simples no lugar de cada estrutura, com os mesmos pontos.
- **Modo 2D:**
  - entra sozinho sem WebGL, com menos de 2 GB de memória ou com 2 núcleos ou menos;
  - entra também por escolha (guardada no aparelho) e se o 3D falhar;
  - usa ilustrações próprias com os mesmos pontos tocáveis.
- **Rótulos:** botões numa camada por cima do canvas, posicionados onde a estrutura está na tela a cada quadro. No corpo, o nome sai para a esquerda, longe dos botões laterais.
- **Integrações:**
  - "Gerar questões sobre isto" abre o criador de teste com os fatos como fonte (`?atlas=femur`) e cada questão cita "Atlas 3D · Fêmur";
  - "Salvar no caderno" cria uma página no caderno "Atlas 3D";
  - a aba Atlas 3D da matéria liga as estruturas pelo nome da matéria (Anatomia, Fisiologia, Histologia, Biologia Celular, Neurociências);
  - a busca do Início acha estruturas pelo nome e pelos fatos.
- **Sem migração:** a fonte da questão (`{ "atlas": "femur", "excerpt": … }`) cabe na coluna `questions.source`, que já é JSON.

## Desempenho (Fase 11)

Medido em 1º/12/2026, no build de produção, com a sessão aberta e o cache do navegador vazio.

| Tela             | Tablet no Wi-Fi | Celular intermediário em 4G lento |
| ---------------- | --------------- | --------------------------------- |
| Início           | 100             | 70 (LCP 5,0 s)                    |
| Matérias         | 100             | 73                                |
| Resumos e testes | 100             | 66                                |
| Caderno          | 100             | 68                                |
| Atlas 3D         | 100             | 52                                |
| Foco             | 100             | 72                                |

- **"Tablet"** (a meta do spec, Performance ≥ 85): o perfil de rede e CPU "desktop" do Lighthouse com a tela de um tablet, que corresponde a um Galaxy Tab ou iPad recente no Wi-Fi. É o padrão do teste.
- **"Celular"** (`LH_PRESET=mobile`): o perfil "mobile" do Lighthouse, um celular intermediário em 4G lento com CPU 4× mais lenta. Fica só como registro.
  - Nesse perfil, o conteúdo do Início espera o JS rodar e os dados chegarem do Supabase pelo navegador (o app abre offline e lê a sessão no aparelho).
  - Passar de 85 aqui exigiria buscar os dados no servidor e reestruturar o que carrega na abertura.
- **JS inicial do Início:** 360 KB comprimidos, e um teste (`tests/e2e/performance.spec.ts`) trava em 370 KB. Os 200 KB do spec não cabem nesta arquitetura:
  - React e Next somam ~110 KB, e o Supabase ~70 KB;
  - o banco do aparelho (Dexie) e a validação (Zod) são usados pelos próprios cartões do Início;
  - o three.js, o pdf.js, o pdf-lib e o OCR ficam fora da abertura, e o mesmo teste confere isso.
- **Medir de novo:** `LIGHTHOUSE=1 npx playwright test lighthouse --project=galaxy-tab-landscape` (acrescente `LH_PRESET=mobile` para o perfil de celular). O resultado sai no terminal e em um JSON por tela.

## Acessibilidade (Fase 11)

- **axe (WCAG 2.2 AA)** nas 17 telas principais, com conteúdo, nos dois temas e em três tamanhos de tela, e nas telas sem sessão (entrar, criar conta, convite, onboarding e offline) (`tests/e2e/a11y.spec.ts`). Nenhum problema sério ou crítico passa.
- **Alvos de toque de 44×44 px** (seção 2):
  - medidos como o dedo encontra o alvo: todo ponto de um quadrado de 44 px precisa cair no controle, e não no vizinho;
  - onde o desenho aprovado tem menos de 44 px (botões pequenos, controles segmentados, chips, etiquetas), a utilidade `hit-44` estende a área de toque com um `::after` invisível, sem mudar o visual;
  - os seletores compactos passaram a ter 44 px de altura.
- **Exceções, marcadas no código com `data-target-exempt`:**
  - no resumo, o texto de cada ponto é a própria frase (o mesmo caso de um link dentro de uma frase);
  - as etiquetas de fonte ao lado dos pontos ficam com 24 px, o mínimo da WCAG 2.2 AA, porque uma área maior cobriria o ponto seguinte na lista.
- **Teclado:**
  - "Pular para o conteúdo" é o primeiro Tab e leva o foco ao conteúdo;
  - o menu segue a ordem das telas;
  - todo foco tem anel visível, no próprio controle ou na moldura do campo.
- **Contraste:**
  - o texto secundário do tema claro ficou um tom mais escuro (`#5E6569` em vez do `#60676B` dos mockups), para ter 4,5:1 também sobre o fundo de destaque (a sua linha numa lista, o cartão do perfil);
  - `tests/unit/contrast.test.ts` confere cada par de cores nos dois temas.

## Modo escuro (Fase 11)

- Os 17 mockups `*-Escuro` foram comparados com o app tela a tela. Os 12 tokens do tema escuro já eram os dos mockups.
- Ajustados para ficar como neles:
  - chips selecionados e o 1º lugar do pódio em `--deep` com texto branco;
  - a opção escolhida de um controle segmentado (Semana | Mês, Claro | Escuro) com um token próprio, `--segment-on`;
  - as linhas do ranking do Início, a sua em destaque;
  - a mesa em volta da página do caderno (`--subtle`) e a dica do Atlas como uma pílula sobre o modelo;
  - cantos `rounded-2xl` e `rounded-3xl`, que não existem no tema do Lanima e apareciam retos.

## Exportar e excluir os dados (Fase 11)

- **Exportar meus dados** (Perfil → Privacidade e dados): um `.zip` feito no próprio aparelho.
  - **Tudo:** os dados em JSON (`dados/`, um arquivo por tipo), cada caderno em PDF, os arquivos enviados por matéria, os documentos e as fotos da extensão e a foto de perfil.
  - **Só os dados:** só o JSON.
  - Acima de 150 MB, sai em partes numeradas, e cada parte abre sozinha. Um zip de 250 MB pode derrubar o Safari do iPad.
  - Vai só o que é da pessoa: do grupo e das equipes da extensão, só as linhas dela. O uso da IA e o texto lido dos arquivos ficam de fora.
  - Um arquivo que não puder ser lido fica de fora, e a tela e o `LEIA-ME.txt` dizem qual.
  - No iPhone e no iPad, "Baixar" abre o menu de compartilhar ("Salvar em Arquivos").
- **Excluir conta**: digitar EXCLUIR e depois o código que chega por e-mail (o mesmo do login).
  - A função `delete_my_account()` só apaga com um login por código nos últimos 10 minutos (o `amr` do token). Um aparelho esquecido conectado não consegue apagar a conta.
  - Antes, o app apaga os arquivos guardados pela Storage API, porque o banco não deixa apagar arquivos por SQL. A função recusa se sobrar algum.
  - Grupo e projeto de extensão passam para o membro mais antigo; sem mais ninguém, vão junto com a conta. Os cartões que a pessoa criou no quadro de uma equipe ficam, sem autor.

## Notificações (Fase 11)

- **Opcionais**: o app funciona igual sem elas. São ativadas por aparelho, em Perfil → Notificações. No iPhone e no iPad, só com o app instalado na tela de início (iOS 16.4 ou mais recente).
- **8h:**
  - **Provas e entregas**, 3 dias e 1 dia antes, com quantos tópicos da matéria faltam.
  - **Lembrete de estudo**, com os tópicos "Para revisar" dos últimos 30 dias. Os testes pela metade ficam só no aparelho até terminarem, então o servidor não os conta.
- **20h: Atividade do grupo**, quando alguém passa você no ranking da semana.
  - `push_rank_overtakes()` lê o ranking de cada pessoa como ela o vê e compara com o da última rodada.
- **No máximo um aviso de cada tipo por dia** (`push_sent`), mesmo que a tarefa rode duas vezes.
- **Aparelhos que saíram:** inscrições que o serviço de push recusa (404 ou 410) são apagadas.
- **Tablet compartilhado:** sair da conta desinscreve o aparelho. Num tablet compartilhado, o navegador passa para quem ativou por último (`save_push_subscription`).
- **Configuração:** as chaves VAPID e o `CRON_SECRET` ficam no `.env.local` e na Vercel (tabela acima). O E2E gera um par só para cada execução.

## Ajustes depois da Fase 11

- **Caderno:** caneta e lápis com 10 cores. Entraram preto, azul-marinho, rosa-pink e marrom. Na página escura, o preto vira branco, como o grafite.
- **Avaliações:** novo tipo **Substitutiva**. Conta como prova e aparece em âmbar escuro (`--sub`) no quadro de próximas provas e no cartão da matéria, e com fundo âmbar claro na lista.
- **Resumos e testes:** os avisos não dizem mais que o serviço de IA é gratuito.

## Estrutura

```
app/                  rotas (App Router); (app) com menu, (full) em tela cheia
  globals.css         tokens, escala tipográfica, utilitários
  sw.ts               fonte do service worker
  serwist/[path]/     gera /serwist/sw.js
  api/cron/[turno]/   rodadas de notificações (Vercel Cron)
  design/             página de componentes
components/ui/        componentes-base
components/layout/    AppShell, navegação, instalação, tema
features/             telas e lógica por módulo (auth, onboarding, perfil, matérias, foco, arquivos, estudo, caderno, extensão,
                      grupos, atlas)
content/atlas/        estruturas do Atlas 3D e os fatos de cada uma (revisáveis)
public/atlas/         modelos 3D convertidos (CC BY-SA 4.0) e a licença
scripts/atlas/        conversão dos modelos do Z-Anatomy (Blender + Meshopt)
lib/                  tema, PWA, datas, cores, Supabase, regras de login e perfil; extract/ (leitura de PDF, Word, slides e OCR);
                      ai/ (provedores, prompts, schemas, cota); study/ (correção, resumo, PDFs);
                      ink/ (traços, desenho, câmera, caneta e palma, borracha e seleção); notebook/ (modelo, sincronização, PDF);
                      extension/ (modelo, horários de São Paulo, relatório em PDF); atlas/ (estruturas, busca, fonte das questões);
                      export/ (o que vai no zip e as partes); account/ (excluir conta); push/ (textos, envio e inscrição)
proxy.ts              renova o cookie da sessão (Next 16: antigo middleware)
supabase/             config local, migrações, seed, testes de RLS e modelo de e-mail
tests/unit/           Vitest
tests/e2e/            Playwright
design-reference/     mockups aprovados (somente leitura)
```

## Depois da Fase 11

1. Plano de capacidade: quantas pessoas cabem nos planos gratuitos (Supabase, Vercel e IA).
2. Página de apresentação para outros estudantes.

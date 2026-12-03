# Lanima: vídeo comercial com Remotion

Você vai produzir o **vídeo comercial do Lanima**: um filme curto e moderno que apresenta a marca, as cores e as funcionalidades, mostrando o app de verdade em uso, com música e efeitos visuais. **Duração máxima de 60 s, ideal 55 s.**

O vídeo sai em **duas versões completas: português do Brasil (PT-BR) e inglês (EN)**. A versão em inglês vai para o meu portfólio, então precisa ter o mesmo acabamento da brasileira; não é uma tradução de última hora.

Leia tudo antes de começar. Trabalhe em etapas, me mostre o plano e espere minha aprovação nos pontos marcados com ✋.

---

## 0. Setup

1. Crie o projeto de vídeo numa pasta separada, **`video/`**, na raiz do repositório do Lanima, com o template oficial do Remotion (TypeScript). O app continua intocado: o vídeo só *consome* o app.
2. Instale as skills oficiais do Remotion e carregue a `remotion-best-practices` antes de escrever qualquer composição:
   ```bash
   cd video && npx skills add remotion-dev/skills
   ```
3. **Licença:** o Remotion é gratuito para pessoa física, inclusive em uso comercial. Registre isso no `video/README.md`.
4. Fontes com `@remotion/google-fonts`: **Fraunces** (300, 600) para títulos e números e **DM Sans** (400, 500, 600, 700) para a interface e as legendas.
5. Transições com `@remotion/transitions`. Áudio com o componente de áudio recomendado pelas skills.
6. Adicione `video/out/` e os clipes brutos ao `.gitignore`. **Vídeos não vão para o Git.**

Os arquivos em `design-reference/` (anexados) são a referência visual da marca. Leia como referência, sem copiar o código:
- `Marca-Logo.html`: a **logo oficial** (hélice de DNA num quadrado azul cimento escuro + "Lanima" em Fraunces).
- `Marca-Animacao.html` e `Marca-Splash.html`: a animação de abertura que o app usa.
- `GitHub-Lanima.html`: o card da marca, com a composição do encerramento.
- `FocoChuva.html`, `FocoLofi.html` e `FocoDeep.html`: os temas do modo foco.

---

## 1. Formatos e entregas

| Composição | Tamanho | Uso |
|---|---|---|
| `Comercial16x9` | 1920×1080, 30 fps, ≤ 60 s | YouTube, LinkedIn, apresentações |
| `Comercial9x16` | 1080×1920, 30 fps, ≤ 60 s | Reels, Stories, TikTok, Shorts |
| `Teaser` | 1920×1080, 30 fps, 10 s | README do GitHub e post curto |
| `Poster` (still) | 1920×1080 e 1280×640 | Thumbnail e preview do GitHub |

- **Uma única fonte de cenas** para as duas proporções: as cenas recebem `width` e `height` (ou um prop `layout: "landscape" | "portrait"`) e se reorganizam. No vertical, aparelhos maiores, legendas mais altas e área segura para a interface das redes (15% em cima, 20% embaixo).
- Cada composição existe nos dois idiomas, com o prop **`lang: "pt" | "en"`** (padrão `"pt"`). Registre as variações no `Root.tsx`, por exemplo `Comercial16x9-PT` e `Comercial16x9-EN`.
- Render final em H.264 (`.mp4`), com áudio AAC.

**Matriz de entregas** (8 vídeos + posters):

| | PT-BR | EN |
|---|---|---|
| Comercial 16:9 | `lanima-comercial-16x9-pt.mp4` | `lanima-commercial-16x9-en.mp4` |
| Comercial 9:16 | `lanima-comercial-9x16-pt.mp4` | `lanima-commercial-9x16-en.mp4` |
| Teaser 10 s | `lanima-teaser-pt.mp4` | `lanima-teaser-en.mp4` |
| Poster 1920×1080 e 1280×640 | `lanima-poster-pt.png` | `lanima-poster-en.png` |
| Legendas (texto na tela) | `lanima-comercial-pt.vtt` | `lanima-commercial-en.vtt` |

Para o portfólio, gere também a **versão web** do comercial 16:9 e do teaser em EN (seção 7.1).

---

## 2. Identidade visual (use exatamente)

**Cores:**

| Token | Hex | Uso no vídeo |
|---|---|---|
| Azul cimento 50 → 950 | `#EEF2F5 #DCE4EA #C2CFD8 #9FB3C0 #7E97A7 #5D7A8C #4B6577 #3E5566 #2E404D #1F2A33 #141B21` | Base de tudo: fundos, transições, barras de cor |
| Cimento (neutros) | `#F5F6F5 #ECEEED #DDE0E0 #C6CACB #60676B` | Fundos claros, texto secundário |
| Marca-texto | amarelo `#F7E38A`, rosa `#F6BACB`, verde `#BFE5CB`, celeste `#B3D8F2`, lilás `#D6C8F0` | Destaques, cores das matérias, efeito de marca-texto nas palavras-chave |

- **Logo oficial:** a hélice de DNA em `#DCE4EA`, com traço 2, num quadrado **liso `#2E404D`** com cantos de 22,37%, e o nome "Lanima" em Fraunces 600 (letter-spacing ≈ −3,5% do tamanho), em branco sobre fundo escuro e `#1F2A33` sobre fundo claro. Crie o componente `<LanimaLogo />`, que aceita `size` e `onDark`.
  ```html
  <!-- símbolo oficial, viewBox 0 0 24 24 -->
  <svg viewBox="0 0 24 24" fill="none" stroke="#DCE4EA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 3c0 6 14 12 14 18"/>       <!-- fita 1 -->
    <path d="M19 3c0 6-14 12-14 18"/>      <!-- fita 2 -->
    <path d="M8 6h8"/><path d="M10 12h4"/><path d="M8 18h8"/>  <!-- pontes -->
  </svg>
  ```
  Separe as fitas e as pontes em `<path>` próprios, como acima, para animar cada parte (use `pathLength="1"` e `stroke-dashoffset`). O amarelo `#F7E38A` não faz parte da logo: no vídeo, ele aparece só como destaque de marca-texto.
- **Nunca** use preto puro: o "escuro" é `#141B21`. Contraste mínimo de 4,5:1 em todo texto.

---

## 3. "Manuseio do site": capturar o app de verdade

As cenas de produto mostram o **Lanima real** rodando, não telas inventadas.

1. Crie `video/capture/` com scripts **Playwright** que:
   - sobem o app no **build de produção**, com um `seed` de demonstração (usuária fictícia "Maria", matérias, um resumo pronto, um teste, um grupo com 5 amigas fictícias). **Nenhum dado real.**
   - executam cada interação roteirizada: tocar em menus, enviar um PDF de exemplo sem direitos autorais, abrir o resumo, configurar um teste, responder uma questão, escrever no caderno com eventos de caneta (`pointerType: "pen"` com `pressure` variando), trocar os temas do foco, girar o Atlas e abrir o ranking;
   - gravam com `recordVideo` nos tamanhos de **iPad (1194×834)**, **Galaxy Tab (1280×800)**, **iPhone (390×844)** e desktop, com `deviceScaleFactor: 2` para nitidez. Grave também screenshots dos momentos-chave para zooms nítidos.
2. **Respostas de IA simuladas** (mock): nenhuma chamada real à API durante a captura. Os resultados são fixos e bonitos.
3. Converta os clipes para `.mp4` em `video/public/clips/` e nomeie por cena (`03-resumo-ipad.mp4`).
4. **O cursor e os toques são adicionados no Remotion**, não na gravação: um círculo suave com "ripple" no toque e um traço de caneta quando for o caso. Assim dá para ajustar o tempo sem regravar.
5. Mostre o app dentro de **mockups de aparelho desenhados em código**: moldura arredondada nas cores do sistema, sem marcas de fabricantes e sem barra de status falsa.

✋ Antes de gravar, me mostre a lista de capturas (cena, aparelho, passos, duração).

---

## 4. Roteiro (alvo: 55 s = 1.650 frames a 30 fps)

Os tempos são aproximados e devem ser ajustados às batidas da música (seção 6). As legendas têm no máximo 6 palavras, ficam na tela pelo menos 1,5 s e usam a fonte mínima de 48 px no 16:9 e 64 px no 9:16.

| # | Tempo | Cena | O que acontece | Legenda PT-BR | Legenda EN |
|---|---|---|---|---|---|
| 1 | 0–3 s | **Abertura** | Fundo `#141B21`. O quadrado `#2E404D` surge com mola, as duas fitas da hélice se desenham uma após a outra (stroke-dashoffset), as três pontes aparecem na batida, uma a uma, e as letras de "Lanima" sobem uma a uma, como no `Marca-Animacao.html`. | Lanima | Lanima |
| 2 | 3–7 s | **Cores** | As 11 faixas do azul cimento varrem a tela em sequência (de `#EEF2F5` a `#141B21`), viram as 5 cores de marca-texto e se recolhem numa frase em Fraunces. | Seus estudos de Biomedicina, num lugar só. | All your Biomedicine studies, in one place. |
| 3 | 7–13 s | **Início e matérias** | iPad inclinado em perspectiva 3D leve. Clipe do Início, o toque em "Matérias" e a grade de matérias coloridas. Zoom suave num card. | Tudo organizado por matéria. | Every subject, neatly organized. |
| 4 | 13–22 s | **Resumos e testes** | Um PDF "cai" no iPad, aparece a barra "Lendo página 3 de 12…" e o resumo em tópicos se abre (acelere com speed ramp). Corte para a configuração do teste: os níveis Fácil, Médio e Difícil sobem um a um. | Envie o PDF. Receba resumo e teste. | Drop a PDF. Get a summary and a quiz. |
| 5 | 22–28 s | **Caderno** | Close na folha: a caneta escreve "Sistema esquelético", o marca-texto amarelo passa por trás e um destaque rosa aparece. | Escreva à mão, como no papel. | Handwrite, just like on paper. |
| 6 | 28–35 s | **Modo foco** | O timer em Fraunces Light enche a tela. Cortes no ritmo da música entre Chuva, Lo-fi e Deep Focus (um tema por batida forte), e a contagem anda alguns segundos. | Foco com chuva, lo-fi ou silêncio. | Focus with rain, lo-fi or silence. |
| 7 | 35–40 s | **Atlas 3D** | O modelo gira, um ponto se acende ("Fêmur" / "Femur") e o painel de informações desliza. | O corpo humano em camadas. | The human body, layer by layer. |
| 8 | 40–46 s | **Grupo e ranking** | O pódio sobe degrau por degrau, os pontos contam de 0 até o valor final e a linha "Você" / "You" pulsa. | Estude junto com as amigas. | Study together with friends. |
| 9 | 46–50 s | **Em todo lugar** | Galaxy Tab, iPad, iPhone e notebook entram em leque com o mesmo app aberto e a mesma cor de fundo. | No tablet, no celular e no computador. | On tablet, phone and desktop. |
| 10 | 50–55 s | **Encerramento** | A logo completa no centro, em fundo escuro com textura de pontos sutil, como no card do GitHub, com a linha "Planner de estudos · Biomedicina" / "Biomedicine Study Planner" e o CTA. Fade da música no final. | Grátis. Instale pelo navegador. | Free. Install it from your browser. |

As legendas EN acima são o ponto de partida: revise para soar natural em inglês e com o mesmo ritmo, sem tradução literal. Mantenha o mesmo número de palavras-chave com o efeito de marca-texto (por exemplo, "organized", "summary", "quiz", "paper", "focus", "together").

✋ Antes de animar tudo, renderize **um still de cada cena** (`npx remotion still`, em escala 0.5) e me mostre o storyboard.

---

## 4.1 Idiomas: o que muda entre PT-BR e EN

- **Textos:** todos os textos na tela (legendas, CTA, rótulos desenhados no vídeo) ficam em `copy.ts`, num objeto `{ pt: {...}, en: {...} }` tipado, para que nenhuma chave fique faltando em um dos idiomas. O TypeScript precisa acusar erro se faltar uma chave.
- **Telas do app:** as capturas EN mostram o app **em inglês**.
  - Se o Lanima ainda não tiver i18n, não traduza o app inteiro por causa do vídeo. Crie só um `seed` e uma camada mínima de tradução **restrita às telas e textos que aparecem nas capturas**, ativada por uma flag de demonstração (por exemplo, `?demo-lang=en`), e me avise antes de mexer no app.
  - ✋ Se essa camada mínima ficar grande, pare e me pergunte. A alternativa é capturar em PT-BR e cobrir os textos visíveis com legendas.
  - Os dados de demonstração também mudam de idioma: matérias ("Human Anatomy", "Biochemistry", "Immunology"…), resumo, questões e nomes de temas ("Rain", "Lo-fi", "Deep Focus").
  - A usuária fictícia pode continuar "Maria" nas duas versões.
- **Layout:** textos em inglês costumam ser mais curtos e os em português mais longos. Cada legenda usa um contêiner com largura máxima e quebra controlada (`text-wrap: balance`), e o tamanho da fonte se ajusta para caber, sem descer do mínimo. Confira as duas versões em todas as cenas, nos formatos 16:9 e 9:16.
- **Tempo:** o roteiro, a trilha e os cortes são **iguais** nos dois idiomas. Só o texto muda, para que as versões fiquem comparáveis e a sincronia com a batida não se perca.
- **Números e formatos:** "1h 45m", "1.240 pts" em PT-BR e "1,240 pts" em EN (use `Intl.NumberFormat` com o locale).
- **Legendas acessíveis:** gere um `.vtt` por idioma, com o texto que aparece na tela e os tempos tirados das próprias cenas (não escreva os tempos à mão), para o player do portfólio.

## 5. Linguagem de movimento (o "jeito moderno")

- **Molas** (`spring`) para entradas de aparelhos e cards, com amortecimento alto e sem quicar demais. `Easing.bezier(0.2, 0.8, 0.2, 1)` para textos.
- **Marca-texto como assinatura da marca:** em cada legenda, a palavra-chave ganha uma faixa de marca-texto que passa por trás da esquerda para a direita, em 8 a 10 frames, na cor da matéria ou em amarelo.
- **Transições:** wipe diagonal com uma faixa azul cimento; slide de aparelho para aparelho; "match cut" de cor, em que o fundo de uma cena vira o da próxima.
- **Profundidade:** perspectiva 3D leve nos aparelhos (`rotateX`/`rotateY` de até 12°), parallax entre o fundo, o aparelho e a legenda, e sombras suaves.
- **Speed ramp** nos clipes longos (upload, geração do resumo): acelera no meio e desacelera no momento importante.
- **Textura:** granulado sutil (opacidade ≤ 4%) e a grade de pontos do card do GitHub nos fundos escuros.
- **Evite:** glitch, partículas genéricas, brilho em excesso, emoji, mais de duas fontes e textos piscando.
- Na espera longa (se alguma cena mostrar a IA gerando algo), use a variação do `Marca-Animacao.html`: as pontes da hélice acendem em sequência.
- Tudo determinístico: nada de `Math.random()` sem seed, para que cada render seja idêntico.

---

## 6. Música e efeitos sonoros

- **Trilha:**
  - Instrumental, eletrônica ou lo-fi animada, de 95 a 115 BPM, com uma "virada" por volta dos 28 s, para entrar no modo foco.
  - **Só com licença que permita uso comercial e em redes sociais**: por exemplo, CC0 ou a licença própria do Pixabay Music. Confira a licença de cada faixa.
  - Registre título, autor, link e licença em `video/public/audio/CREDITS.md`.
  - **Não gere música sintética.** Se não achar uma faixa adequada, me mande 3 opções com link antes de seguir.
- **Sincronia com a batida:**
  - Informe o BPM em `audio.ts` e calcule os frames de cada batida (`30 * 60 / BPM`).
  - Os cortes de cena, as pontes da logo e as trocas de tema do foco caem exatamente nas batidas.
  - Crie um utilitário `beatFrame(n)`.
- **Efeitos sonoros:**
  - Discretos: um "whoosh" curto nas transições, um "tap" suave nos toques, um "pop" leve quando as pontes da logo aparecem e um "tick" na contagem dos pontos do ranking.
  - Use o pacote de efeitos do Remotion, se ele atender, ou arquivos CC0.
  - Volume: os efeitos ficam bem abaixo da trilha.
- **Mixagem:** fade-in de 0,5 s, fade-out de 1,5 s no encerramento e nada estourando.
- **Sem narração** nesta versão: a história é contada pelas legendas.

---

## 7. Estrutura sugerida

```
video/
  src/
    Root.tsx                 # registra Comercial16x9, Comercial9x16, Teaser e Poster
    copy.ts                  # todos os textos { pt, en }, tipados
    i18n.ts                  # formatadores por locale (números, durações)
    theme.ts                 # tokens de cor, fontes, sombras
    audio.ts                 # trilha, BPM, beatFrame()
    components/              # LanimaLogo, DeviceFrame, TapCursor, PenStroke, MarkerHighlight, Caption, ColorSweep
    scenes/                  # 01-Abertura.tsx … 10-Encerramento.tsx (cada uma recebe o layout)
  capture/                   # scripts Playwright + seeds de demonstração (pt e en)
  public/clips/pt/, public/clips/en/   # clipes gravados por idioma (fora do Git)
  public/audio/              # trilha + efeitos + CREDITS.md
  out/                       # renders (fora do Git)
```

---

### 7.1 Versão web para o portfólio

O portfólio é um site Next.js na Vercel. Entregue, para o **comercial 16:9 EN** e o **teaser EN**:
- `.mp4` H.264 otimizado para web: `-movflags +faststart`, cerca de 6 a 8 Mbps no 1080p e **720p** como alternativa leve;
- `.webm` (VP9) como alternativa;
- o poster EN como imagem de capa (`poster` do `<video>`);
- o `.vtt` EN;
- um trecho de **6 a 8 s em loop, sem áudio**, para usar como prévia com autoplay e mudo no card do projeto.

Escreva no `video/README.md` um exemplo de `<video>` com `poster`, `<track kind="captions">`, `playsInline`, `muted` e `loop` para a prévia, e os tamanhos finais de cada arquivo.

## 8. Ordem de trabalho

1. Setup, skills, `theme.ts`, `copy.ts` com PT-BR e EN, e o componente `LanimaLogo` com a animação de abertura. ✋ Mostre a cena 1 renderizada (mp4 curto).
2. Lista de capturas (seção 3) e o plano para as telas em inglês (seção 4.1). ✋ Depois, rode as capturas nos dois idiomas.
3. Stills de todas as cenas, montando o storyboard **nos dois idiomas, lado a lado**. ✋
4. Escolha da trilha. ✋ (3 opções com link e licença)
5. Animação completa do 16:9 PT-BR, com a música sincronizada, e em seguida o 16:9 EN.
6. Versões 9:16, Teasers de 10 s, Posters e `.vtt`, nos dois idiomas.
7. Versão web do portfólio (seção 7.1).
8. Render final e um `video/README.md` explicando:
   - como rodar o Studio (`npx remotion studio`);
   - como renderizar cada composição em cada idioma (um script `npm run render:all` que gera a matriz inteira);
   - de onde vêm a música e os efeitos.

## 9. Critérios de aceite

- [ ] Duração ≤ 60 s no comercial; Teaser de exatamente 10 s, nos dois idiomas.
- [ ] As versões PT-BR e EN têm o mesmo roteiro, os mesmos cortes e a mesma trilha; só o texto e as telas mudam.
- [ ] Nenhum texto em português aparece na versão EN, nem dentro das capturas, e vice-versa.
- [ ] As legendas cabem sem cortar nos dois idiomas, nos formatos 16:9 e 9:16.
- [ ] A versão web do portfólio carrega rápido (faststart, 720p disponível) e tem poster e `.vtt`.
- [ ] As telas mostradas são do app real (capturadas) e não têm dados reais de ninguém.
- [ ] Cores, fontes e logo exatamente como na seção 2.
- [ ] Os cortes caem nas batidas da música e o áudio não estoura.
- [ ] As legendas são legíveis no celular (teste o 9:16 numa tela de verdade).
- [ ] A trilha e os efeitos têm licença registrada em `CREDITS.md`.
- [ ] Os renders são reprodutíveis (`npx remotion render <id>` gera sempre o mesmo vídeo).

# Lanima: vídeo comercial

O comercial do Lanima, feito com [Remotion](https://www.remotion.dev): 16:9, 9:16, teaser de 10 s e posters, em português e inglês. O app (pasta acima) não muda por causa do vídeo: o vídeo só mostra o app, em telas gravadas de verdade.

## Antes de começar

```bash
cd video
npm install
```

A música não vai para o Git: a licença do Pixabay não permite redistribuir o arquivo sozinho. Baixe **Technology Corporate**, de Pumpupthemind, no [Pixabay](https://pixabay.com/music/upbeat-technology-corporate-357364/) e salve como `public/audio/technology-corporate.mp3`. Os efeitos sonoros (CC0) já estão em `public/audio/sfx/`.

As telas do app (`public/clips/`) também ficam fora do Git. Para gravá-las, veja [Capturas](#capturas).

## Prévia no Studio

```bash
npx remotion studio
```

Abre o Remotion Studio no navegador, com cada composição nas pastas Comercial, Teaser e Poster. Dá para assistir, pular para qualquer quadro e ver cada cena e cada efeito sonoro na linha do tempo.

## Renderizar

```bash
npm run render:all
```

Gera a matriz inteira em `out/`, com os nomes do roteiro, e depois as legendas e a versão web:

| | PT-BR | EN |
|---|---|---|
| Comercial 16:9 (1920×1080, 55 s) | `lanima-comercial-16x9-pt.mp4` | `lanima-commercial-16x9-en.mp4` |
| Comercial 9:16 (1080×1920, 55 s) | `lanima-comercial-9x16-pt.mp4` | `lanima-commercial-9x16-en.mp4` |
| Teaser (1920×1080, 10 s) | `lanima-teaser-pt.mp4` | `lanima-teaser-en.mp4` |
| Poster 1920×1080 | `lanima-poster-pt.png` | `lanima-poster-en.png` |
| Poster 1280×640 (prévia do GitHub) | `lanima-poster-pt-1280x640.png` | `lanima-poster-en-1280x640.png` |
| Legendas | `lanima-comercial-pt.vtt` | `lanima-commercial-en.vtt` |
| Legendas do teaser | `lanima-teaser-pt.vtt` | `lanima-teaser-en.vtt` |

Os vídeos são renderizados um de cada vez, com 2 threads, para caber na memória de um notebook. Leva uns 20 minutos no total (cerca de 4 min por comercial e 45 s por teaser).

Para gerar só uma parte, passe palavras do nome do arquivo:

```bash
npm run render:all -- teaser          # os dois teasers
npm run render:all -- 16x9-en         # só o comercial 16:9 em inglês
npm run render:all -- poster vtt      # os posters e as legendas
npm run vtt                           # só as legendas
npm run web                           # só a versão web (precisa dos renders EN)
```

Uma composição avulsa, pelo nome que aparece no Studio:

```bash
npx remotion render Comercial9x16-PT out/teste.mp4
npx remotion still Poster-EN-1280x640 out/teste.png
```

Os renders são reprodutíveis: o mesmo comando gera o mesmo vídeo. O áudio sai idêntico bit a bit. Na imagem, renders repetidos às vezes diferem em poucos pixels por no máximo 4 de 255 níveis (o Chrome decodificando as telas gravadas), uma diferença invisível.

## Legendas (.vtt)

`npm run vtt` escreve um `.vtt` por idioma com o texto que aparece na tela. Os tempos não são escritos à mão: saem de `src/timeline.ts`, o mesmo arquivo de onde as cenas tiram a hora de mostrar cada texto. Mudou um tempo, as legendas acompanham.

## Versão web (portfólio)

`npm run web` gera em `out/web/`, a partir dos renders em inglês, os arquivos do portfólio:

| Arquivo | Uso | Tamanho |
|---|---|---|
| `lanima-commercial-en-1080p.mp4` | Comercial, H.264 1080p, `+faststart`, até 8 Mbps (média 1,6) | 11,6 MB |
| `lanima-commercial-en-720p.mp4` | Comercial, alternativa leve | 5,4 MB |
| `lanima-commercial-en-1080p.webm` | Comercial, VP9 + Opus | 7,2 MB |
| `lanima-teaser-en-1080p.mp4` | Teaser de 10 s | 2,1 MB |
| `lanima-teaser-en-720p.mp4` | Teaser, alternativa leve | 1,0 MB |
| `lanima-teaser-en-1080p.webm` | Teaser, VP9 + Opus | 1,4 MB |
| `lanima-preview-loop-720p.mp4` / `.webm` | Prévia do card: 6 s em loop, sem áudio | 667 KB / 417 KB |
| `lanima-poster-en.jpg` | Capa (`poster`) dos vídeos, 1920×1080 | 164 KB |
| `lanima-commercial-en.vtt` / `lanima-teaser-en.vtt` | Legendas (o texto na tela) | 1 KB |

As telas do app pedem pouca banda: os vídeos usam a qualidade do render (CRF 18) com teto de 8 Mbps, em vez de encher até 6–8 Mbps sem ganho visível. O `+faststart` põe o índice no começo do arquivo, e o vídeo começa a tocar antes de baixar inteiro.

O player do comercial, no site em Next.js (os arquivos em `public/video/`):

```tsx
<video
  controls
  playsInline
  preload="metadata"
  poster="/video/lanima-poster-en.jpg"
  width={1920}
  height={1080}
  style={{ width: "100%", height: "auto" }}
>
  {/* Telas pequenas: o 720p. Os outros: o WebM (menor), ou o MP4 onde não há VP9. */}
  <source src="/video/lanima-commercial-en-720p.mp4" type="video/mp4" media="(max-width: 900px)" />
  <source src="/video/lanima-commercial-en-1080p.webm" type='video/webm; codecs="vp9, opus"' />
  <source src="/video/lanima-commercial-en-1080p.mp4" type="video/mp4" />
  <track kind="captions" src="/video/lanima-commercial-en.vtt" srcLang="en" label="English" default />
</video>
```

A prévia no card do projeto (autoplay só funciona sem som):

```tsx
<video autoPlay muted loop playsInline preload="auto" poster="/video/lanima-poster-en.jpg" aria-hidden>
  <source src="/video/lanima-preview-loop-720p.webm" type='video/webm; codecs="vp9"' />
  <source src="/video/lanima-preview-loop-720p.mp4" type="video/mp4" />
</video>
```

Para quem prefere menos movimento, mostre só o `poster` no lugar da prévia (`@media (prefers-reduced-motion: reduce)`).

## Onde mudar o quê

| O quê | Onde |
|---|---|
| Os textos, nos dois idiomas | `src/copy.ts` (falta de tradução é erro de tipo) |
| Quando cada texto entra; as partes do teaser | `src/timeline.ts` |
| A batida, o BPM e a cena em que cada corte cai | `src/beats.ts` (`SCENE_BEATS`) |
| A trilha, onde ela começa e os efeitos | `src/audio.ts` |
| Cores, fontes e sombras da marca | `src/theme.ts` |
| Cada cena | `src/scenes/01-Abertura.tsx` … `10-Encerramento.tsx` |
| Os posters | `src/Poster.tsx` |

Os cortes caem nas batidas: as cenas duram um número inteiro de batidas (115 BPM), contado em `SCENE_BEATS`. Para trocar a música, troque o arquivo e ajuste `BPM` e `TRACK_START` (o quadro da trilha em que o vídeo começa, numa batida).

## Capturas

As telas são do app de verdade: build de produção, Supabase **local** e IA simulada (nenhuma chamada real), com uma conta de demonstração sem dados de ninguém. Com o Docker aberto e o Supabase local rodando (`npx supabase start`), na raiz do repositório:

```bash
npx playwright test -c video/capture/playwright.config.ts                 # as duas línguas
npx playwright test -c video/capture/playwright.config.ts --project=en -g "04c"   # uma captura
cd video && node scripts/clip-meta.mjs                                    # depois de gravar
```

O `clip-meta.mjs` mede cada clipe gravado: as cenas aceleram ou desaceleram cada um para caber no mesmo corte em PT e EN.

O app só existe em português. Na versão em inglês, um script troca os textos da tela por inglês enquanto grava (`capture/translations.ts`), e cada captura falha se sobrar português na tela (`capture/translate.ts`). Ao mudar uma tela do app, rode a captura em inglês: o erro lista o que falta traduzir. Com `CAPTURE_SURVEY=1` ela só lista, sem falhar.

As telas com saudação ("Bom dia") e o ranking dependem da hora e do dia. Grave as quatro telas da cena 9 juntas, e o PT e o EN no mesmo período do dia.

## Música e efeitos

Os detalhes e as licenças estão em [`public/audio/CREDITS.md`](public/audio/CREDITS.md).

- **Música:** "Technology Corporate", de Pumpupthemind, pela [Pixabay Content License](https://pixabay.com/service/license-summary/): uso comercial e edição permitidos, sem atribuição obrigatória. A página da trilha não a marca como registrada no Content ID nem como gerada por IA (conferido em 03/12/2026). Mesmo assim, o autor pede crédito; na descrição do vídeo, use: **"Music by Pumpupthemind (Pixabay)"**.
- **Efeitos:** whoosh nas transições, tap no toque, pop na logo e tick na contagem do ranking, todos CC0 (domínio público). Vêm do [pacote de efeitos do Remotion](https://www.remotion.dev/docs/sfx) (originais do Freesound) e do [Interface Sounds](https://kenney.nl/assets/interface-sounds), da Kenney.

## Licença do Remotion

O Remotion é gratuito para pessoa física, inclusive em uso comercial. Pela [FAQ da licença](https://www.remotion.dev/docs/license/faq), a licença gratuita vale para "an individual, whether for personal or commercial use". O único limite comercial é não vender o próprio Remotion como produto. Acima de 3 pessoas numa empresa, é preciso a licença de empresa.

## Versões

Remotion fixado em **4.0.544** (de 16/11/2026), com `@remotion/google-fonts`, `@remotion/transitions` e `@remotion/media` na mesma versão. Os scripts em `scripts/` rodam no Node 22.18 ou mais novo, que lê os arquivos `.ts` de `src/` direto.

O `npm audit` aponta falhas no `ws` e no `minimatch`, usados só pelo servidor local do Studio e pelo ESLint. Elas não entram nos vídeos renderizados. A correção automática exigiria trocar versões principais, então elas ficaram como estão.

## Skills

As skills oficiais do Remotion ficam em `.claude/skills/` (`npx skills add remotion-dev/skills`).

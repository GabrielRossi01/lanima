# Modelos do Atlas 3D

`public/atlas/ossos.glb` e `public/atlas/musculos.glb` vêm do template do
[Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) (CC BY-SA 4.0, derivado do
BodyParts3D, CC BY-SA 2.1 Japan). Só ossos e músculos: os modelos CC BY-NC do template (orelha
interna, rim) nunca são exportados. Créditos no app em `/sobre` e em `public/atlas/LICENSE.txt`.

## Gerar de novo

Nada disso roda no build nem no CI: os `.glb` ficam no repositório. Precisa de ~2 GB livres, fora
do repositório.

1. Baixe o Blender 4.2 LTS portátil (`blender-4.2.x-windows-x64.zip` em
   download.blender.org/release/Blender4.2, confira o `.sha256` ao lado) e o `Z-Anatomy.zip` do
   repositório acima (o hash do arquivo aparece na API do GitHub). Extraia cada um numa pasta própria.
2. Exporte (o `.blend` abre sem rodar os scripts que vêm dentro dele):

   ```sh
   blender -b --disable-autoexec --factory-startup <pasta>/Z-Anatomy/Startup.blend \
     --python scripts/atlas/export_blend.py -- scripts/atlas/structures.json <pasta de saída>
   ```

3. Comprima para `public/atlas`:

   ```sh
   node scripts/atlas/optimize.mjs <pasta de saída>
   ```

4. Suba `MODEL_VERSION` em `features/atlas/model-nodes.ts` (o service worker guarda cada versão à
   parte) e rode `npx vitest run tests/unit/atlas-models.test.ts`.

## Como funciona

- `structures.json`: que malhas do template formam cada estrutura (`content/atlas`). Nomes sem o
  sufixo de lado (`.l` / `.r`); rótulos, títulos e inserções do template ficam de fora. `contexto` é o
  resto do esqueleto (mãos, pés, dentes…), que aparece mas não é tocável. `triangles` /
  `maxTriangles` são o limite de cada estrutura depois de simplificar.
- `export_blend.py` junta as malhas de cada estrutura por lado (`femur@l` é a esquerda do corpo;
  `whole` mantém uma peça só, como o crânio), simplifica (Decimate) e exporta um `.glb` por camada,
  em metros, +Y para cima, sem materiais.
- `optimize.mjs` solda, quantiza e comprime com Meshopt (`EXT_meshopt_compression`), lido no app pelo
  decodificador do three.js (sem baixar nada de fora).

Hoje: ossos ~99 mil triângulos (~660 KB), músculos ~91 mil (~580 KB). O teste limita a 8 MB por camada.

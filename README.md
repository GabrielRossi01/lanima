<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-escuro.svg">
    <img src="docs/logo.svg" alt="Lanima" width="260">
  </picture>
</h1>

Planner de estudos de Biomedicina, instalável como app (PWA) no Galaxy Tab, no iPad, no celular e no computador. Funciona offline e custa zero: Vercel Hobby, Supabase Free e planos gratuitos de IA.

## Funcionalidades

- **Início:** metas do dia, próximas provas, continuar estudando, ranking da semana e busca.
- **Matérias:** cor, ícone e horários; plano de ensino com tópicos; avaliações com contagem regressiva (recuperação em vermelho, substitutiva em âmbar).
- **Caderno:** escrita com S Pen, Apple Pencil ou dedo, com pressão e rejeição da palma; 10 cores de caneta, marca-texto, texto e imagens; PDF vetorial.
- **Resumos e testes com IA:** resumo em tópicos com as fontes; testes de 5 tipos em modo treino ou prova; resultado por tópico e "Para revisar".
- **Atlas 3D:** ossos e músculos para girar e tocar, com fatos de cada estrutura que viram questões ou páginas do caderno.
- **Modo foco:** cronômetro com temas, sons e tela acesa; as sessões contam no ranking.
- **Arquivos:** PDF, Word, slides e fotos, com o texto lido no próprio aparelho (OCR).
- **Projeto de extensão:** quadro de tarefas, horas, galeria, cronograma e documentos, sozinho ou em equipe, com relatório em PDF.
- **Grupo e ranking:** pódio por semana, mês ou semestre e atividade ao vivo, sem mostrar notas nem arquivos.
- **Perfil:** tema claro, escuro ou automático; notificações opcionais às 8h e às 20h; exportar os dados em .zip e excluir a conta.

## Rodar no computador

Precisa do Node.js 22 e do Docker Desktop aberto.

```bash
npm install
cp .env.example .env.local   # preencha com o que o db:start mostrar
npm run db:start             # Supabase local
npm run dev                  # http://localhost:3000
```

`npm run check` roda lint, typecheck e testes unitários; `npm run test:e2e`, os testes de ponta a ponta.

## Documentação

- [Configuração](docs/configuracao.md): rodar localmente, scripts, publicar na Vercel, Supabase, login, e-mail, IA e variáveis de ambiente.
- [Decisões técnicas](docs/decisoes.md): o porquê de cada escolha, fase a fase; desempenho, acessibilidade, notificações e a estrutura do código.
- `PROMPT_CLAUDE_CODE.md`: a especificação do app.

## Créditos

Os modelos do Atlas 3D vêm do [Z-Anatomy](https://www.z-anatomy.com/) (CC BY-SA 4.0). Todos os créditos estão na tela "Sobre e créditos" do app.

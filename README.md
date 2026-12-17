# Gerador de Guia de Aprendizagem e Plano de Ensino

Página única (HTML) que monta o **Plano de Ensino** e o **Guia de Aprendizagem** de cada bimestre no formato usado pelas escolas da rede estadual de SP, com as aulas do Escopo-Sequência do **Currículo Priorizado 2026** (SEDUC-SP).

> Tudo roda no navegador. Nenhum dado é enviado para a internet e nada fica salvo: ao fechar a aba, as informações somem. Use **Salvar dados** para guardar as escolhas num arquivo e **Abrir dados** para continuar depois.

## Como usar

1. Abra o `index.html` (dois cliques, funciona sem internet) ou o endereço do GitHub Pages.
2. Preencha o **cabeçalho da escola** (secretaria, diretoria, nome, endereço) e, se quiser, envie o logo.
3. Escolha **Segmento**, **Ano/Série**, **Componente** e as **turmas**. As listas dependem umas das outras.
4. Marque os bimestres e informe **início** e **fim** de cada um. As semanas do cronograma (ex.: `05/10 a 09/10`) se preenchem sozinhas e as aulas do guia são distribuídas entre elas.
5. Marque competências socioemocionais, temas transversais, atividades complementares e critérios de avaliação.
6. Clique em qualquer texto do documento para ajustar. Passe o mouse numa semana para **inserir** uma linha (feriado, replanejamento, avaliação) ou **apagar**.
7. Baixe:
   - **Excel (.xlsx)**: uma aba por documento (`PLANO DE ENSINO 1º BIM`, `GUIA APREND 1ºB`, …), com cabeçalho, cores e bordas do modelo, pronta para imprimir em A4 paisagem;
   - **Imprimir / PDF**: na janela de impressão, escolha *Salvar como PDF* e *Paisagem*.

## Base de aulas

Cerca de 6.360 aulas de 436 combinações (segmento × ano/série × componente × bimestre), extraídas dos Guias do Currículo Priorizado 2026 e das planilhas de Escopo-Sequência de Anos Finais e Ensino Médio. As justificativas dos componentes são textos-base editáveis.

## Publicar no GitHub Pages

1. Crie um repositório e envie estes arquivos (basta o `index.html` para o site funcionar).
2. Em **Settings → Pages**, escolha a branch `main` e a pasta `/ (root)`.
3. O endereço fica `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

## Para quem for alterar o código

O `index.html` é gerado a partir de `src/` com `node build.js`:

- `src/template.html`: layout e estilos
- `src/app.js`: formulário, distribuição das aulas, documento e exportação
- `src/xlsx.js`: gerador de .xlsx sem bibliotecas externas
- `src/data.js`: base de aulas, habilidades, objetivos e justificativas


# Recursos gráficos e procedência

**Perfil atual 2.1:** o jogo usa a malha derivada reduzida `athlete-gameplay.json`, preparada por `tools/prepare-playable-athlete.mjs`. Os mapas Grass004 e a arena da versão 2 não são carregados. As descrições abaixo registram também os recursos preservados como fontes do projeto.

Todos os recursos necessários à execução são entregues localmente. As fotografias fornecidas pelo usuário orientam a direção de arte; não são texturas de rosto sobrepostas ao jogo.

## Malha anatômica e formas corporais

- Origem: [MakeHuman Community — HM08](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/3dobjs).
- Fonte da malha: `assets/source/makehuman-base.obj`.
- Fontes das formas: `male-average.target`, `male-athletic.target`, `face-european.target`, `face-african.target`, obtidas de `makehuman/data/targets/macrodetails` no repositório oficial.
- Licença dos recursos: **CC0 1.0 Universal**, confirmada no [licenciamento oficial, seção C](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md). Texto integral em `assets/source/MAKEHUMAN-CC0.md`.
- Titulares identificados no cabeçalho original: Data Collection AB, Joel Palmius e Jonas Hauquier. As formas gráficas foram explicitamente liberadas sob CC0 em setembro de 2020.
- Conversão: `node tools/prepare-athlete.mjs`. A conversão preserva o corpo, remove geometria auxiliar, triangula as faces e incorpora formas masculinas/atléticas. `assets/athlete-base.json` é o recurso derivado usado na aplicação.
- Os arquivos de código do programa MakeHuman não são incorporados ao jogo. O projeto usa os recursos gráficos CC0, cuja licença é separada da licença do programa.

## Gramado

- Recurso: **Grass 004**, de Lennart Demes / ambientCG.
- Fonte: [ambientCG — Grass004](https://ambientcg.com/view?id=Grass004).
- Licença: **CC0 1.0 Universal**, conforme a página do recurso e a [licença ambientCG](https://docs.ambientcg.com/license/).
- Conjunto obtido: `Grass004_1K-JPG.zip`.
- Mapas usados: cor, normal OpenGL, rugosidade e oclusão ambiente.
- Arquivos de execução em `public/assets/turf/`. Os originais e arquivos auxiliares são mantidos em `assets/source/`.
- Preparação: `node tools/prepare-turf.mjs`; utiliza Sharp apenas durante o desenvolvimento. Não há dependência de Sharp no navegador.

## Criação própria

Arena, cadeiras, cobertura, traves, redes, entorno, gramíneas geométricas, céu/iluminação, roupas, cabelos, animações procedurais, tratamento da imagem, HUD e áudio são construídos pelo código do projeto. A torcida é derivada da malha anatômica CC0, com simplificação, poses e cores próprias.

Uniformes e emblemas são interpretações desenhadas no projeto, sem patrocinadores. Não se afirma licença oficial dos clubes ou fidelidade facial de escaneamento.

Three.js e os módulos oficiais de céu e pós-processamento seguem a licença MIT distribuída em `node_modules/three/LICENSE`.

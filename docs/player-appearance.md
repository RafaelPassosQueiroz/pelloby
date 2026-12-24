# Aparência dos jogadores

Referências: as 11 imagens PNG da pasta Futebol; gravações não utilizadas.

A implementação conserva a malha humana MakeHuman HM08 CC0 e o esqueleto independente de cada atleta. Corrige o vínculo dos dedos às pernas e restringe o morph facial à cabeça: o morph anterior deslocava também o corpo sem deslocar as articulações.

O preparo da malha preserva mais topologia facial no LOD próximo e corta as bordas dos uniformes na topologia. O corpo continua com três LODs por altura projetada e histerese. Olhos, íris e fechamento da boca usam um único objeto por atleta, oculto abaixo de 40 pixels de altura projetada.

Camisa, pele, shorts, meiões e chuteiras compartilham um atlas de 2600 × 1040, gerado no carregamento, com um material por corpo. O custo da imagem é aproximadamente 13,8 MiB incluindo mipmaps, contra aproximadamente 7 MiB do atlas anterior de camisas. Não existem downloads durante a execução. A nova topologia inclui detalhes adicionais apenas na cabeça; o LOD normal continua simplificado.

Parâmetros visuais: `src/render/visual-config.ts`. Atlas e detalhes de roupa: `src/render/player-surfaces.ts`. Anatomia, UV e pesos: `src/render/human-geometry.ts`. Regerar a malha: `npm run assets:gameplay`.

## Inspeção

`node scripts/player-visual-review.mjs final`, com o Vite em 4178, captura gameplay, os dois times, rosto e corrida usando os modelos reais do jogo. Capturas e contadores ficam em `artifacts/players-*.png` e `.json`.

A captura inicial registrou 74 chamadas e 52.562 triângulos. Após o atlas e os ajustes de LOD, a captura registrou 42 chamadas e 57.471 triângulos. São contadores de uma cena, não uma medição comparativa de FPS. A redução de chamadas não comprova 60 FPS estáveis. Os contadores podem variar com LOD/enquadramento.

As referências guiam proporções e acabamento. Os rostos permanecem estilizados e não reproduzem a fidelidade facial das imagens; não foram criados scans ou modelos faciais personalizados. O cenário, os controles e a simulação não fazem parte desta alteração.

## Acabamento de cabelos e uniformes

`hair-geometry.ts` recorta a cobertura na superfície do crânio, com variações de volume para cachos, franja, risca, corte baixo e tranças. Usa um material compartilhado e três geometrias por atleta, selecionadas junto ao LOD corporal. As versões próximas têm aproximadamente 970–1.338 triângulos; as distantes, 276–368. Não há fios individuais, transparência ou animação adicional de cabelo.

Barba e degradê usam o atlas e cores da malha. A ilha facial ganhou margem para impedir que as chuteiras claras contaminassem o pescoço nos mipmaps. Camisa e shorts têm folga maior nas barras e dobras mais amplas. As mangas usam uma ilha própria no espaço antes vazio do atlas, com grupos separados para impedir interpolação de UV entre manga e torso. A gola é um aro estreito integrado à mesma malha e material, com influência de peito e cabeça.

As capturas `players-finish-*` registram os dois uniformes e a aproximação do rosto. O navegador não apresentou erros de execução/shader. A cena registrada ficou com 40 chamadas, 57.413 triângulos e 22 texturas; a captura anterior da etapa de luz tinha 40 chamadas, 56.971 triângulos e 22 texturas. Esses contadores dependem do enquadramento e LOD, e não comprovam uma meta de FPS. Não houve nova medição completa de desempenho nesta etapa.

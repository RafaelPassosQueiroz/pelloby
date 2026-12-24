# Modelos GLB e gramado

## Arquivos entregues

- `assets/authored/pelloby-athletes.blend`: fonte editável dos dez atletas, com esqueleto, atlas incorporado e três LODs por componente.
- `assets/authored/athlete-source.json.gz`: entrada reproduzível da preparação no Blender.
- `public/models/athlete-0-0.glb` a `athlete-1-4.glb`: modelos usados pelo jogo; primeiro índice é time, segundo é posição na escalação.
- `public/models/player-atlas.png`: atlas local compartilhado.
- `public/models/manifest.json`: contagem de triângulos por atleta e componente.
- `assets/authored/skin-albedo.png`: textura facial original gerada com a ferramenta integrada imagegen; prompt abaixo.
- `artifacts/before-authored-models.zip`: cópia anterior do código e das malhas, preservada antes da integração.

O Blender 4.5.3 portátil foi obtido do servidor oficial `download.blender.org`. O jogo usa apenas os GLBs e o PNG; não precisa de Blender, serviços de geração ou internet durante a partida.

## Produção e limites

A fonte humana é MakeHuman HM08 CC0, já presente no projeto (`assets/source/MAKEHUMAN-CC0.md`). A preparação usa a topologia completa, com relaxamento seletivo do rosto e do tecido, preservação das bordas, redução de polígonos e transferência dos pesos. As roupas têm volumes ajustados e UVs próprios no atlas; não há simulação física de tecido. Os modelos foram processados por script no Blender, sem escultura manual nem escaneamento dos jogadores reais.

Cada corpo tem cerca de 11.200 / 4.500 / 1.800 triângulos. Cabelo: 1.000 / 550 / 260. Olhos e boca: 399 / 220 / 120. O LOD de gameplay usa aproximadamente 5.270 triângulos incluindo cabelo e olhos; a câmera próxima usa aproximadamente 12.600. São três geometrias pré-calculadas; a partida não gera ou simplifica essas malhas.

`src/render/athlete-assets.ts` carrega os arquivos locais antes do menu, converte coordenadas UV e remapeia os índices ósseos. `PlayerModel` cria ossos independentes para cada atleta e reaproveita as animações e sombras existentes. Os rostos usam uma textura genérica original com tons e formas adaptados; não são reproduções faciais exatas dos atletas.

Os dez GLBs somam cerca de 9,3 MB antes de compressão de transporte. A geometria e o atlas saíram do JavaScript principal: o arquivo do jogo passou de aproximadamente 1,12 MB para 0,77 MB sem gzip. Isso muda o carregamento inicial, não representa redução equivalente do download total.

## Gramado

`field-surface.ts` prepara uma textura com variações amplas, faixas de corte suaves, desgaste sutil nos gols e a máscara das marcações. Ela reutiliza a resolução de 1024 × 640 das linhas antigas: R armazena variação, G desgaste e B pintura. O material do campo usa essa informação junto às texturas locais de grama, normais e rugosidade. O campo continua com dois triângulos; não há lâminas de grama em 3D. As linhas passaram a integrar a superfície, retirando uma chamada de desenho e respondendo à mesma luz/sombra do gramado.

## Reconstruir

Para gerar os GLBs novamente, use `npm run assets:models` com o Blender portátil disponível em `tools/.cache/blender-4.5.3-windows-x64/blender.exe`, ou configure `BLENDER_BIN` com um Blender instalado. Depois rode `npm run build`.

Para alterar o atlas ou refazer a entrada das malhas: execute o Vite na porta 4178, rode `node tools/stage-athletes.mjs`, depois `npm run assets:models`. O preparador usa `tools/face-source.ts` e os parâmetros existentes em `visual-config.ts`. O arquivo `.blend` também pode ser aberto diretamente para edição artística; exportações manuais devem preservar nomes dos ossos, propriedades `part`/`lod` e os metadados da raiz.

Para jogar, continue usando o comando habitual `npm run controller:usb -- --open`. O servidor precisa servir a versão compilada atual.

## Verificação realizada

Captura anterior: partida em andamento no Vite, viewport 1440 × 900, aproximadamente 119,7 FPS, média de 8,35 ms, P95 de 8,5 ms, 41 chamadas e 54.334 triângulos no quadro amostrado.

Versão compilada: mesma viewport e sequência de início, aproximadamente 120,0 FPS, média de 8,33 ms, P95 de 8,5 ms, 40 chamadas e 48.965 triângulos no quadro amostrado. Carregamento até a seleção: cerca de 2,7 s. Movimento de teclado percorreu 2,30 m e a pausa funcionou. Não houve erros de execução/shader, requisições externas ou matrizes inválidas. O erro máximo na soma dos pesos ósseos foi inferior a 0,000001.

A inspeção de animações cobriu caminhada, corrida, pique, lateral, frenagem, curvas, recuo, domínio, passe, cruzamento e chute. Registros: `artifacts/animation-review.json` e `artifacts/authored-production.json`. Capturas: `players-authored-*` e `authored-production.png`.

Os números vêm de uma execução curta em Edge headless neste computador. A linha de base usa Vite e a medição final usa produção, e a câmera/LOD dependem da partida; portanto não constituem um benchmark controlado nem garantem 60 FPS durante cinco minutos em outros equipamentos. Não foram alterados controles, física, IA ou regras.

## Prompt da textura facial

Ferramenta: imagegen integrada. Arquivo final: `assets/authored/skin-albedo.png`.

> Create a production game texture, NOT a portrait presentation. A single rectangular cylindrical UV-unwrapped adult male human head diffuse albedo texture, full image is the texture itself, no labels no borders no lighting no background no hair no ears sticking out, no eyes looking at viewer. Head skin surface in equirectangular cylindrical UV: left and right edges back of skull, frontal face exactly at u=0.50, temples at u=.25 and .75. Top edge is top of forehead/scalp, bottom edge base of neck. Warm neutral medium tan skin, photoreal pores extremely subtle, natural cheek pigmentation, no baked directional light no highlights no shadows no beard no eyebrows stylistic. Facial landmarks precisely: eye centers at (u=.453,v from top=.455) and (.547,.455); nose tip (u=.5,v=.60); closed neutral mouth (u=.5,v=.695); chin (.5,.83). Mouth closed, no teeth; relaxed adult athletic masculine facial anatomy, tasteful shallow brow and eyelid detail. Eyes very narrow dark neutral sockets aligned with those coordinates because actual eyeballs are separate meshes. Preserve neutral color outside facial center, completely flat albedo illumination for a realistic PBR game skin. This is an original anonymous character surface map for football players, not the likeness of any specific person. Use the entire frame for the texture, no model renders, no checkerboard.

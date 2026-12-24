# Iluminação e contato com o campo

A cena mantém uma luz direcional e uma hemisférica. A posição do sol favorece a leitura de rosto e torso; a luz do céu e o rebatimento do piso clareiam as áreas de sombra. Exposição, cores e intensidades ficam em `VISUAL.lighting`.

Gols e postes continuam usando o mapa de sombras de 1024 pixels. O mapa é atualizado no primeiro desenho e reutilizado: apenas objetos estáticos projetam nele. Foi substituída a opção PCFSoft removida do Three.js pela PCF suportada.

Jogadores usam sombras projetadas aproximadas, adequadas ao piso plano do pátio. Nove segmentos acompanham tronco e membros, um acompanha a cabeça e dois reforçam o contato dos pés. As 120 instâncias dos dez atletas são desenhadas em uma chamada. A opacidade dos pés diminui com a altura; a sombra da bola também se desloca conforme altura e direção solar. Esses volumes não reproduzem cada detalhe da silhueta nem oclusão entre atletas.

Pele, tecido e chuteiras usam diferentes rugosidades, identificadas pelas ilhas UV do atlas existente, sem novas texturas para os jogadores. O gramado recebe normal map menos intenso; as linhas passaram a responder à iluminação. Não foram adicionados pós-processamento ou novas luzes.

## Captura e custo

`node scripts/lighting-review.mjs checked`, com o Vite na porta 4178, compara a cena e registra capturas em `artifacts/lighting-*`. O conector de celular é substituído apenas no navegador de inspeção para não disputar a sessão USB do usuário.

Na cena de saída de bola, em Edge headless, viewport 1440 × 900:

| Medida | Antes | Depois |
| --- | ---: | ---: |
| Chamadas por quadro após aquecimento | 42 | 40 |
| Triângulos, incluindo sombras estáticas quando atualizadas | 57.471 | 56.971 |
| Texturas | 21 | 22 |
| Geometrias | 45 | 45 |
| Tempo médio entre quadros | 8,33 ms | 8,33 ms |

Esses números descrevem uma cena curta com câmera e jogadores posicionados, sob o limite de apresentação do navegador. Não constituem uma medição completa de partida, nem isolam tempo de CPU/GPU ou garantem 60 FPS em outros computadores. A inspeção de shaders não apresentou erros. Desligar e ligar as sombras alterou 19.980 pixels na captura próxima, confirmando sua contribuição visual.

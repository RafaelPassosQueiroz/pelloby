# Pelloby — apresentação e desempenho

Esta etapa mantém intactas as regras, controles, física e IA. Ela reconstrói a apresentação ativa do pátio usando a referência de campo compacto, gramado natural, jogadores proporcionais e câmera esportiva panorâmica.

## O que está ativo

- Campo de 40 × 25 m sobre uma superfície plana, sem lâminas de grama em 3D.
- Texturas locais CC0 de cor, normais e rugosidade em [assets/source/turf-optimized](assets/source/turf-optimized). As marcações ficam em uma camada transparente leve, com faixas de corte no material.
- Luz ambiente e uma luz direcional. Sombras dinâmicas PCF de 1024 px cobrem uma área limitada ao campo e ao concreto próximo; sombras de contato continuam instanciadas.
- Atletas baseados na malha MakeHuman CC0 do projeto, com proporções individuais já configuradas, cabelo de superfície, uniformes sem patrocinadores e materiais PBR. Não são escaneamentos faciais nem prometem semelhança de captura.
- Três níveis de detalhe escolhidos pela altura projetada do atleta na tela, com histerese para evitar troca repetida perto dos limites. Os limites e simplificações estão em `VISUAL.lod`.
- Textura do uniforme reduzida de 1024 × 512 para 512 × 256. O material ainda contém número, nome, cor do clube e escudo.
- Câmera elevada com acompanhamento suavizado. A distância foi reduzida em cerca de 26% para dar mais presença aos jogadores; nos extremos, o gol oposto pode sair do quadro.
- O cenário permanece limitado ao concreto, postes, gols e jogadores. Não há torcida, arquibancada, vegetação nem prédios.
- `RenderBudget` continua reduzindo apenas a resolução interna quando a média de quadros cai. Não muda a simulação nem os comandos.

## Parâmetros

- `src/render/visual-config.ts`: altura e recuo da câmera, luz, área de sombras, limites de LOD e silhuetas individuais.
- `src/config.ts`, bloco `render`: teto de pixels, escala mínima e resolução do mapa de sombras.
- `src/render/courtyard.ts`: textura do gramado, marcações, concreto, postes e gols.
- `src/render/player-model.ts`: materiais e alternância entre LODs.
- `src/render/athlete-animator.ts`: animações esqueléticas existentes.

## Executar e medir

No Windows, abra `Iniciar Jogo.cmd`. Depois de qualquer mudança, rode `npm run build` antes de abrir a versão compilada.

Para medir a build de produção, execute `npm run preview -- --port 4173` em um terminal e, em outro, `npm run perf:audit`. O script abre Edge em 1440 × 900, inicia uma partida e registra FPS, tempos de quadro, chamadas de desenho, triângulos, geometrias, texturas e heap. Também aceita duração e captura opcionais: `npm run perf:audit -- http://127.0.0.1:4173/?perf=1 15 artifacts\perf.png`. O acesso de diagnóstico só aparece na URL com `?perf=1`.

## Limites da medição

Em 15 s a 1440 × 900, a build anterior sem sombras teve 120 FPS médios, p95 de 8,5 ms, 67 draws e 67.790 triângulos. Após aproximar a câmera, uma amostra da build de produção mediu 98,4 FPS, 10,16 ms médios, p95 de 16,7 ms, p99 de 16,9 ms, 131 draws, 94.814 triângulos e 21 texturas. A variação entre execuções headless é relevante; compare no computador-alvo antes de fixar expectativas de FPS. O smoke test de WASD moveu o jogador selecionado em 2,291 m durante 700 ms; não houve erros no console.

Os números medidos descrevem Edge headless neste ambiente, com a janela limitada a 120 Hz. Não comprovam desempenho no computador específico do usuário nem o custo de GPU de cada navegador. Faça a comparação final no PC de referência e em condições de resolução iguais. Os modelos continuam sendo aproximações artísticas; sem fotos frontais/laterais de cada atleta ou um escaneamento licenciado, não há base para afirmar fidelidade facial individual.

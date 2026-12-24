# Animação dos jogadores

O animador continua procedural sobre o esqueleto existente. As alterações são exclusivamente visuais; velocidades, controles, física da bola e regras continuam na simulação.

`VISUAL.animation`, em `src/render/visual-config.ts`, centraliza comprimento do ciclo, duração do apoio, altura do pé, suavização do corpo, inclinação e duração visual de passe/chute. A duração do apoio diminui na corrida para permitir uma passada maior sem esticar excessivamente a perna.

Cada pé mantém um alvo em coordenadas do campo durante o apoio. O alvo é convertido para o corpo para resolver o joelho e a coxa. A suavização e os limites de alcance continuam permitindo algum deslizamento; o sistema não usa colisão com a malha do gramado.

A postura responde à aceleração, frenagem, direção real da velocidade e mudança de orientação. Os braços acompanham o ciclo das pernas; tronco e quadril giram em sentidos opostos. Passe e chute começam na pose de contato, seguindo o lançamento imediato já existente da bola, e seguem para extensão e retorno. Domínio usa o pé dominante, com amortecimento visual curto.

Não são criados modelos, texturas ou objetos Three.js por quadro para essas alterações. O custo adicional é de cálculos e dois estados de apoio por atleta. Não foi feita uma nova medição de FPS nesta etapa.

Para reproduzir a inspeção: Vite na porta 4178 e `node scripts/animation-review.mjs`. O script usa os modelos reais no Edge, exercita caminhada, corrida, pique, movimento lateral, frenagem, curvas, recuo, domínio, passe, cruzamento e chute. Registra matrizes finitas e deslocamento entre quadros do osso do pé durante o apoio. Capturas e números ficam em `artifacts/animation-*`.

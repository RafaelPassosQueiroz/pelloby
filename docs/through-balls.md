# Enfiadas para contra-ataques

Y/I procura exclusivamente um jogador de linha à frente do portador, usando o sentido de ataque do time. A direção do corpo ajuda a escolher o corredor entre as opções válidas; apontar para trás não produz uma enfiada para trás. Sem opção à frente, a posse é mantida.

O destino usa uma pequena vantagem inicial e a previsão de deslocamento do recebedor. Ao controlar o time, a previsão considera também a direção e o botão de corrida pressionados no instante do passe. A velocidade inicial e o tempo de encontro são resolvidos com o arrasto e o atrito da bola, limitando o destino ao campo.

A frenagem considera a posição real do recebedor e só reduz o excesso de velocidade na aproximação. Ela conserva velocidade suficiente para alcançar quem está em pique; não direciona a bola durante o voo, não a acelera nem a mantém parada esperando pelo jogador. Adversários continuam podendo interceptar, e bolas não recebidas podem sair do campo.

Na aproximação automática, a IA corre para a recepção. O jogador humano mantém prioridade sobre a direção e só usa o pique com o botão de corrida pressionado. O tempo de acompanhamento do recebedor foi ampliado para não abandonar uma bola ainda alcançável. A transferência de controle após o passe respeita os dois controles no modo de dois jogadores.

Parâmetros: `CONFIG.passing` em `src/config.ts`, incluindo `throughLead`, `throughLaunchMin/Max`, `throughBrakeRadius`, `throughBrakeAcceleration`, `throughArrivalSpeed`, `throughClosingTime` e `throughReceiveGrace`.

Verificações: `npm run test:through`, `npm run test:receiving`, `npm run test:attack-deliveries`. Os casos de recepção usam corredores livres para isolar a entrega e cobrem ambos os times, 4–25 m, aproximação sem direção, movimento normal, pique e diagonais. Há casos específicos para interceptação e para a ausência de opção à frente. `scripts/through-review.mjs` confere a versão compilada na porta 4179 acionando I durante o pique, nos dois times; resultados em `artifacts/through-review.json`.

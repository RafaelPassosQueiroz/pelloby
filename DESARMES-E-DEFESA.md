# Posse, desarmes e cobertura — versão 2.6.0

A bola dominada não muda de dono por um adversário encostar nela ou correr contra o portador. Para roubá-la, é necessário executar um desarme válido. Isso vale para o usuário e para os jogadores controlados pela IA.

## Comandos e contato

- **L / B:** desarme convencional. Exige alcance e os dois jogadores voltados um para o outro. Uma tentativa por trás não muda a posse nem empurra ou derruba o portador.
- **J / X:** carrinho. Tem alcance maior, preparação, deslocamento e recuperação. Só pode roubar de frente; contato por trás é falta, com pênalti quando aplicável.
- **A / Espaço:** não desarmam. Espaço continua disponível para pular o replay.

Um desarme bem-sucedido transfere a posse para o desarmador. A bola mantém posição e velocidade físicas, sendo amortecida para seu novo dono; ela não é chutada automaticamente de volta ao adversário. Uma proteção curta e o intervalo de reação do perdedor evitam uma devolução imediata por contato.

Tentativas de desarme quando o próprio jogador ou um companheiro já tem a bola não a liberam. Soltar L/B depois de ganhar a posse não se transforma em chute: a ação é definida quando o botão é pressionado.

## Ordem das ações

Domínio, início do gesto de passe/chute e saída da bola do pé têm proteção contra roubo de posse. Um desarme só é efetivo antes desse contato. Uma tentativa depois da liberação não altera a trajetória nem desfaz o passe/chute já executado.

O comando manual de desarme entra antes de uma decisão nova da IA no mesmo passo, desde que o contato do portador ainda não tenha começado. Assim, a IA não executa um passe retroativo para invalidar um desarme frontal já dado. Uma finalização ou passe iniciado pelo usuário também não é cancelado por uma tentativa posterior da IA.

Bloqueios físicos de uma bola já solta e defesas do goleiro continuam existindo. A interceptação de um passe por um jogador de linha exige proximidade real da trajetória, sem o alcance amplo de recepção destinado aos companheiros.

## Carrinho

O carrinho leva aproximadamente **0,16 s** para entrar na janela de contato. O alcance é **2,05 m**, contra **1,2 m** do desarme convencional. Depois, o atleta passa pela recuperação até aproximadamente **1,1 s**, com intervalo total de **1,3 s** antes de repetir a ação. Não há giro instantâneo durante o deslocamento.

Se o portador passar ou chutar antes do contato, o carrinho não toma uma bola já liberada. Se o contato for frontal e válido, o vencedor mantém a posse durante a recuperação. Se for por trás, a falta é marcada e as animações de queda/recuperação continuam durante a interrupção.

## Defesa coletiva

Apenas o jogador de linha mais próximo recebe a tarefa de pressionar. Os outros três ocupam regiões entre os atacantes e o próprio gol, com referências de marcação distintas, mantendo as funções de fixo, alas e pivô. Eles podem recuar olhando para a jogada, sem precisar correr de frente para o próprio gol.

Durante um passe adversário, o pressionador acompanha o recebedor pelo lado do gol. Os demais fazem cobertura, em vez de perseguir o meio da trajetória. Ao recuperar a posse, a equipe volta ao apoio ofensivo, à largura dos alas e à profundidade do pivô. A movimentação nas bolas paradas permanece ativa.

## Comandos antecipados

A/X/Y e K/J/I só são aceitos se o jogador controlado já tiver a posse. Um segundo toque de um duplo clique durante o voo da bola é descartado, sem virar um “1–2” automático depois. Manter um botão apertado antes de receber também não prepara uma ação futura.

Se o jogador já tem a posse e ainda está dominando, um comando válido pode esperar apenas o contato necessário para sair, conforme as regras de domínio. Perder a posse cancela essa intenção. B/L também não fica carregado antes da posse ou depois de perdê-la.

## Parâmetros e código

Em `src/config.ts`:

- `defending.frontAngle`: cone frontal de 60° para cada jogador envolvido.
- `defending.winProtection`, `contactProtection`: proteção após um desarme e durante o gesto de contato.
- `defending.slideWindup`, `slideWindow`, `slideRecovery`, `slideCooldown`, `slideSpeed`, `slideDrag`: preparação, contato, deslocamento e recuperação do carrinho.
- `player.tackleReach`, `slideReach`: alcances.
- `defending.interceptReach`, `interceptHeight`: contato necessário para interceptar um passe adversário.
- `ai.positioning.goalSideGap`, `defensiveBallGap`: profundidade das coberturas.
- `defending.pressStandOff`: distância do pressionador pelo lado do gol.

Arquivos principais: `src/game/defending.ts`, `match.ts`, `ball-control.ts`, `ai.ts`, `tactics.ts`, `src/input.ts` e `src/controller/remote-input.ts`.

Os testes direcionados cobrem posse por contato, desarme frontal/por trás, transferência de posse, proteção de passe/chute, preparação e recuperação do carrinho, falta, cobertura, interceptações e descarte de comandos antecipados. Não foi feita uma bateria final de gráficos ou desempenho no aparelho.

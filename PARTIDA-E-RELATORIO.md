# Goleiros, reinícios e relatório — versão 2.10.0

## Goleiros

O ajuste acompanha o clube escolhido. O goleiro adversário defende obrigatoriamente os chutes do seu time desde o próprio campo, incluindo a linha do meio. A trajetória desses chutes é preparada para uma defesa alcançável antes da linha do gol.

Nos demais chutes fora da área, a ajuda aumenta com a distância: o goleiro antecipa o ponto de chegada, desloca-se mais rápido e tem maior alcance de defesa. Dentro da área, essa ajuda adicional não é aplicada. Ela também não é aplicada aos chutes do adversário contra seu gol.

Os parâmetros estão em `src/config.ts`, grupo `goalkeeping`: `longShotDistance` e `fullAssistDistance` definem a progressão; `extraSpeed`, `extraReach` e `extraHeight` regulam a ajuda. `halfShotSpeed`, `catchHeight` e `catchDepth` regulam as defesas obrigatórias.

### Posse nos pés e nas mãos

Ao receber um passe, o goleiro do seu time passa a ser controlado com a bola nos pés: pode conduzir, correr e usar os mesmos passes e chutes dos jogadores de linha. Para recuar, oriente o corpo na direção do goleiro; o passe neutro continua favorecendo o companheiro de linha mais próximo. `passing.keeperAimAngle` regula a tolerância para apontar ao goleiro.

Ao defender um chute, o goleiro segura a bola nas mãos. A posse fica protegida contra desarmes, carrinhos e novos domínios de qualquer jogador. A gravidade não solta uma bola já segura. A pose mantém as luvas ao redor da bola, e o controle permanece no goleiro do usuário.

Enquanto ele segura nas mãos, os quatro adversários de linha cobrem os quatro jogadores de linha do seu time, sem pressionar ou marcar o goleiro. Ao colocar a bola nos pés, o mais próximo retoma a pressão e os demais mantêm cobertura. A mudança é aplicada assim que o estado da posse muda.

Um contador circular no PC e uma indicação no celular mostram os cinco segundos disponíveis para repor:

- **Y/I:** coloca a bola no chão, mantém a posse e permite sair conduzindo.
- **A/K:** passe rasteiro a um companheiro.
- **X/J:** lançamento alto a um companheiro.
- **B/L:** chute com toque curto ou carga opcional.

Enquanto segura nas mãos, a direção orienta a reposição. A condução começa após Y/I; nesse momento, as regras comuns de desarme voltam a valer. Ao terminar o prazo sem comando, o goleiro faz um passe automático. A IA também repõe antes do limite. A pausa congela o contador, e o relógio principal continua andando enquanto a bola está nas mãos durante a partida.

Parâmetros em `goalkeeping`: `handSeconds` define o prazo de cinco segundos; `aiHandRelease` define quando a IA procura repor; `handOffset` e `handHeightFactor` alinham a bola e a pose das mãos. A posse é implementada em `src/game/keeper-possession.ts`; a transição e o contador ficam em `src/game/match.ts`. O teste específico é `npm run test:keeper-possession`.

## Controle e saída de bola

- **A no celular / K ou Q no teclado, sem bola:** seleção imediata por proximidade da bola. O primeiro toque escolhe o mais próximo; se já estiver selecionado, avança ao segundo. Novos toques percorrem os demais jogadores de linha, sem esperar animações, soltura ou intervalo mínimo. A ordem é atualizada no próximo ciclo ou após um novo toque na bola. O botão antigo de troca no topo do celular foi removido.
- **Ataque:** controle acompanha o dono da bola; A/K executam o passe. Durante um passe, acompanha o receptor até uma troca manual, que permanece enquanto a bola viaja.
- **Cobranças do seu time:** controle fica com o cobrador.
- **Saída do meio:** a bola fica parada até um passe rasteiro para o fixo ou um dos alas. Chute, enfiada, cruzamento e condução não liberam a partida. A regra vale no início, após gols e após pular o replay. A reposição automática por demora também usa esse passe.
- **Escanteio do usuário:** cobrador e bola ficam parados; é obrigatório um comando A/B/X/Y ou K/L/J/I. Não existe cobrança automática por espera. Um comando durante a preparação é executado após a liberação, e pausar cancela uma intenção de cobrança ainda guardada.

O cronômetro segue suspenso durante a preparação e a cobrança; começa a andar quando a bola entra em jogo.

## Cruzamentos e enfiadas

Cruzamentos ficam livres de cabeceios automáticos e de contatos de jogadores de linha acima de 0,65 m. Interceptações próximas do chão continuam possíveis, e goleiros podem defender bolas altas. X/J prioriza o companheiro alinhado com o corpo, com alcance para toda a extensão do campo e preferência pelo mais distante em alinhamentos equivalentes. A trajetória continua calculada pela distância; sem direção, preserva a opção próxima.

A enfiada mantém a antecipação da corrida e a direção inicial. A assistência desacelera mais antes do alvo para permitir a chegada do recebedor e deixa de atuar assim que a bola o ultrapassa. A bola pode seguir para fora se ninguém receber; não para nem retorna ao recebedor por assistência. O ponto previsto usa margem de 0,8 m das linhas, igual aos demais passes. `throughBrakeRadius`, `throughBrakeAcceleration` e `throughArrivalSpeed` regulam a aproximação no grupo `passing` de `src/config.ts`.

## Ataque dos bots

A IA compara o ângulo disponível do gol, os defensores na linha do chute e a posição do goleiro. Finaliza mais cedo em chances limpas e pode servir um companheiro com chance mais próxima ou com ângulo melhor. Na finalização, escolhe um canto livre em vez de variar a mira por um movimento periódico. As curvas de força dos passes e chutes continuam as existentes.

Alas e pivô aceleram para acompanhar o ataque quando há espaço e energia. Em ataques pelo lado no último terço, o ala oposto entra para receber próximo ao segundo poste e o pivô oferece uma alternativa pelo primeiro, enquanto o fixo mantém apoio atrás da jogada. Os ajustes de decisão e corrida ficam em `ai.attack`; as regiões continuam em `ai.positioning`.

## Apito final

O relatório no computador reúne placar, posse de bola, finalizações, finalizações no alvo, defesas, passes, passes completos, precisão de passe, desarmes ganhos, interceptações, faltas e pênaltis recebidos. A precisão usa passes completos divididos pelas tentativas; a posse considera o tempo em que cada time deteve a bola.

A coluna da direita mostra o **ranking de artilheiros da partida**, reunindo os dois times e ordenando pela quantidade de gols. Jogadores com o mesmo número de gols compartilham a posição. O painel mostra também placar por clube e soma de todos os gols da partida. Gols contra entram no placar, sem creditar artilharia ao defensor. A timeline foi retirada da interface.

As estatísticas contam todas as defesas de chutes; reposições de goleiro não são defesas. Os registros ficam em memória durante a partida e são reiniciados ao jogar novamente.

## Pausa e defesa

Ao pausar por Esc, pelo botão do jogo ou pelo celular, o mesmo painel aparece na tela do jogo com o placar acumulado, total de gols, estatísticas e artilheiros até aquele momento. Os botões são **Continuar** e **Sair da partida**. O relógio e os jogadores permanecem parados, e continuar preserva os números e retoma a partida.

A marcação mantém um único pressionador, antecipando a velocidade e a direção do portador. Os demais cobrem seus marcadores e usam corrida para recompor quando ficaram atrás ou precisam acompanhar um atacante veloz. Alas podem acompanhar cortes para o centro; o planejamento não os afasta do próprio marcador por uma distância artificial. As condições de desarme frontal, proteção nas mãos e proteção de passe/chute continuam em vigor. Ajustes em `ai.defence` e `ai.positioning`.

## Abrir

A versão compilada está atualizada. Use os mesmos arquivos **Iniciar Jogo.cmd**, **Jogar com celular.cmd** ou **Jogar com celular USB.cmd**. Feche as abas antigas e reabra; se houver cache no PC, use **Ctrl+F5**. Atualize também a página do controle no celular.

Após editar o código, execute `npm run build`. Os testes específicos desta etapa podem ser executados com `npm run test:keeper-possession`; os demais seguem disponíveis em `test:match-flow` e `test:controller-input`. Não foi feita uma rodada final de testes gráficos ou de desempenho.

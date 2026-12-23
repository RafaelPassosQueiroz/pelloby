# Controle pelo celular — ABXY e gestos

O celular funciona como um controle sem fio: joystick analógico, cruz ABXY maior e dois botões nos cantos da direita. Proteger/marcar fica acima de B; correr fica abaixo de B. Não há botão separado de técnica. A troca continua em A quando não há posse. O jogo e seus gráficos continuam no navegador do computador. O teclado continua disponível. A seleção no celular também mostra overall e qualidades dos dez atletas; detalhes em [X1-E-ATRIBUTOS.md](X1-E-ATRIBUTOS.md).

**Alternativa por cabo para Android:** use **Jogar com celular USB.cmd**. Ela não depende do Wi-Fi; veja [CONTROLE-USB.md](CONTROLE-USB.md).

## Como iniciar

1. Conecte o PC e o celular à mesma rede. O computador também pode estar por cabo no mesmo roteador do Wi-Fi do celular.
2. Dê dois cliques em **Jogar com celular.cmd** nesta pasta. Mantenha o terminal aberto.
3. O navegador do computador abrirá **http://127.0.0.1:4174/?controle=1**. Escaneie o QR Code exibido no canto da tela usando a câmera do celular e abra o link no navegador.
4. Coloque o celular na horizontal. Use **Começar**, escolha o clube e jogue pelo próprio celular.

Alternativa pelo terminal, na pasta do projeto:

```sh
npm run controller -- --open
```

Após modificar o código, execute `npm run build` antes de iniciar. As dependências e a compilação estão incluídas na entrega atual; em outra instalação, execute `npm install` e `npm run build` primeiro.

Para ouvir os efeitos, clique uma vez em **Ativar áudio do jogo** no computador. O comando enviado pelo celular não conta como clique local para liberar o áudio no navegador do PC. Se preferir, clique em **Começar** no computador e continue pelo celular.

## Comandos

| Controle | Ataque | Defesa |
| --- | --- | --- |
| Joystick esquerdo | Movimentar e orientar o corpo | Movimentar |
| A, embaixo | Passe rasteiro; saída para fixo/alas | Trocar imediatamente por proximidade |
| B, à direita | Chute | Desarme frontal |
| X, à esquerda | Passe alto/cruzamento | Carrinho |
| Y, em cima | Passe em profundidade | Sem ação |
| Proteger / Marcar, acima de B e à direita de Y | Segurar: proteger a bola | Segurar: marcar |
| Corrida, abaixo de B e à direita de A | Segurar para correr | Segurar para correr |
| Pausa, no topo | Pausar/continuar | Igual |

**DRIBLE PELOS ABXY:** com a bola, toque em um botão e arraste até outro ABXY. O jogo cancela o passe/chute inicial e executa só o corte na direção do gesto. Tocar sem arrastar conserva a ação normal. O joystick esquerdo controla apenas a movimentação; não há dash. **PROTEGER/MARCAR:** segure para proteger a bola no ataque ou acompanhar o portador de frente na defesa. O contato corporal ocorre pelo movimento normal ao disputar espaço, sem botão dedicado, e nunca gera falta, inclusive por trás. Nas cobranças e com a bola nas mãos, estes controles ficam desativados.

Durante a técnica e por um instante na saída, jogadores com alto DRI mantêm a bola mais difícil de desarmar. O defensor precisa acertar um contato mais próximo e o momento do bote; DEF ajuda nessa disputa. Se a bola ficar esticada à frente, ela volta a ficar mais exposta. O drible não impede um desarme preciso.

**X na defesa também intercepta passes.** Durante a janela ativa do carrinho, a perna bloqueia a trajetória de bolas próximas ao chão. Se houver condições de dominar, o defensor mantém a posse enquanto se recupera; uma bola muito forte pode desviar. Bolas altas passam acima da perna. A preparação, recuperação, proteção das mãos do goleiro e faltas por trás continuam presentes.

O jogador selecionado também pode dominar um passe adversário só ao se posicionar na trajetória; não precisa apertar bote ou carrinho. A área de interceptação dele é maior que a margem automática usada pelos bots.

**Y em campo:** a enfiada perde um pouco de velocidade perto da recepção e continua após passar pelo alvo; pode sair se ninguém dominar. **X:** com o corpo apontado ao destinatário, alcança também companheiros distantes. Sem direção, mantém o apoio próximo como padrão.

**Escanteio:** joystick e corrida apenas orientam o cobrador; é obrigatório tocar A, X, Y ou usar B para chutar. A bola não entra em jogo por condução ou por esgotar uma espera. Um toque durante a preparação é guardado até liberar a cobrança.

**Pausa:** a tela do jogo no PC mostra placar acumulado, total de gols, estatísticas e artilheiros, com Continuar/Sair. Ao final, o mesmo relatório traz o ranking de gols à direita, sem timeline.

**Goleiro com bola nos pés:** os controles são os mesmos do ataque. Ele passa a ser controlado automaticamente ao receber um recuo. Para recuar, oriente o corpo de quem tem a bola na direção do goleiro e toque A.

**Goleiro com a bola nas mãos, após defender um chute:**

| Botão | Ação |
| --- | --- |
| Y | Colocar no chão e sair conduzindo com o joystick |
| A | Passe rasteiro a um companheiro |
| X | Lançamento alto a um companheiro |
| B | Chute; toque curto ou carga opcional |

O contador de **cinco segundos** aparece na tela do PC e no topo do controle. A direção orienta o corpo para repor; a condução começa após Y. Enquanto segura nas mãos, a bola fica protegida contra desarmes e carrinhos. Depois de colocá-la nos pés, o goleiro pode ser desarmado normalmente. Ao esgotar o prazo, sai um passe automático. Pausar congela a contagem. O goleiro adversário segue a mesma proteção e repõe por IA antes do limite.

Os botões ABXY cresceram e foram movidos para a direita. Proteger/marcar e **CORRER** ocupam os cantos superior e inferior à direita da cruz, sem uma coluna de três controles. A corrida exige manter o dedo pressionado em **CORRER**. Ao soltar, termina com a desaceleração normal. Joystick, corrida e ações aceitam dedos independentes: tocar ou soltar o passe não cancela o movimento ou o botão de corrida que continuam pressionados. A resistência continua limitando o esforço do jogador. O joystick mantém intensidade analógica, inclusive em diagonais.

**Sem a bola, A troca imediatamente por proximidade.** O primeiro toque seleciona o jogador de linha mais próximo; se já for ele, avança ao segundo. Novos toques percorrem segundo, terceiro e quarto, reiniciando o ciclo. A ordem independe da direção do joystick e não exige um intervalo entre cliques. O comando é enviado no pressionamento e aplicado assim que chega ao PC. O botão antigo no topo foi retirado; K/Q fazem a mesma troca no teclado.

A escolha manual permanece mesmo durante a bola em viagem, inclusive em um passe do seu time. Ao recuperar a posse, o controle acompanha quem tem a bola, e A volta a dar passe. Nas cobranças do seu time, fica com o cobrador. Na saída de bola, A toca obrigatoriamente para o fixo ou um dos alas; B/X/Y ficam bloqueados até a bola entrar em jogo. A movimentação sozinha não libera a saída.

**A, X e Y aceitam toque curto, clique e pressão longa com o mesmo resultado.** Cada passe sai ao pressionar, com a potência pronta do seu tipo. Não é necessário soltar o botão para executar. Manter pressionado não muda a força nem repete o passe. Isso funciona com o joystick e a corrida pressionados. As teclas K, J e I seguem a mesma regra no PC.

O jogador controlado precisa ter a posse no momento do comando. Toques antes de a bola chegar, inclusive um duplo clique após o primeiro passe, são descartados. Manter o botão pressionado antes da recepção não provoca um passe automático depois; dê um novo toque quando o jogador tiver a bola.

**Na defesa, só B desarma e X dá carrinho.** É preciso que os dois jogadores estejam de frente para roubar a posse. Tentar B por trás não muda a posse; carrinho por trás causa falta. O carrinho tem alcance maior, atraso de contato e recuperação. Quem vence o desarme fica com a bola, e soltar B depois não dispara um chute. Encostar não toma a bola. Veja [DESARMES-E-DEFESA.md](DESARMES-E-DEFESA.md).

Sem direção no joystick, o jogo procura o companheiro de linha mais próximo; com direção, a assistência combina a orientação do corpo e a proximidade, com tolerância maior. Se não houver um apoio na direção, procura outro companheiro próximo. Interceptações continuam possíveis.

Um toque curto ou clique em **B** já finaliza, inclusive em movimento ou correndo. Segurar B continua aumentando a velocidade e a altura do chute. A mira é corrigida para o gol adversário mesmo quando o corpo ou o joystick apontam para o lado ou para trás; dentro da área, a correção é mais firme. Potência excessiva ainda pode mandar a bola acima do travessão. Os parâmetros e a devolução rápida durante uma recepção rasteira estão descritos em [DOMINIO-E-PASSES.md](DOMINIO-E-PASSES.md).

Os botões mudam de legenda entre ataque e defesa. As mesmas ações servem para cobranças de laterais, escanteios, faltas, pênaltis e tiros de meta. Durante replays, comemorações e preparação da saída, a tela indica a interrupção. No replay, toque em **Pular replay** para ir à preparação da próxima saída. No PC, há o mesmo botão e os atalhos **Enter/Espaço**.

É possível mover o joystick enquanto segura ou toca nos botões. Cancelar um dedo limpa apenas o controle daquele dedo; um chute ainda carregando é cancelado, e um passe já comandado ao pressionar não é repetido na soltura/cancelamento. A perda da conexão, a pausa e a saída da página limpam os comandos pendentes.

## Conexão e pausas

- O pareamento aceita um celular de cada vez e um navegador de jogo no PC. Reiniciar o conector gera um novo link; escaneie o QR Code novamente.
- O jogo pausa automaticamente quando perde os comandos do celular, quando a tela do celular é bloqueada ou quando você sai do navegador. Após voltar, use **Continuar**. A reconexão não reinicia a partida.
- Virar o celular para a vertical durante a partida cancela os comandos e pausa. Use-o na horizontal.
- A tela do PC mostra o QR Code antes da conexão e oculta o painel durante a partida. Se houver vários adaptadores de rede, selecione no painel aquele conectado ao celular.
- Fechar o terminal encerra o conector. O modo de teclado normal continua sendo aberto por **Iniciar Jogo.cmd**, na porta 4173.

Se o QR Code não abrir, feche e reabra o conector e escaneie o **novo QR**. A versão 2.4.1 consulta os endereços de rede a cada atualização do painel, corrigindo o problema de guardar o IP antigo após mudar de rede. Links salvos antes da mudança continuam apontando para o endereço antigo e precisam ser substituídos pelo QR atual.

Confirme que o celular está no Wi-Fi, e não apenas nos dados móveis. Use a mesma rede, evitando redes de convidados com isolamento entre dispositivos. No modo Wi-Fi, não use `127.0.0.1` no celular: esse endereço se refere ao próprio aparelho. Ele funciona no modo USB porque o encaminhamento por cabo é configurado explicitamente.

Se o Windows solicitar acesso de rede para o Node.js, permita na rede privada utilizada pelo PC e pelo celular. O projeto não modifica o firewall automaticamente. Redes corporativas podem bloquear conexões entre dispositivos; uma rede doméstica ou um ponto de acesso compartilhado pode resolver essa limitação.

Se a porta estiver ocupada, feche o conector anterior ou use:

```sh
npm run controller -- --open --port 4175
```

## Arquitetura

- `controle.html` e `src/controller/controller.ts`: página móvel, multitouch, joystick, menus, botões, conexão e reconexão. Essa página não carrega o Three.js nem renderiza a partida.
- `src/controller/controller.css` e `layout.css`: disposição horizontal, botão de corrida junto de ABXY e adaptação ao tamanho da tela.
- `src/controller/touch-buttons.ts`: estados e duração de cada dedo, sem cancelar os demais.
- `src/controller/skill-gesture.ts`: toque, deslizamento, cancelamento e identificação do atleta com posse.
- `src/controller/protocol.ts`: mensagens e mapeamento dos botões.
- `src/controller/remote-input.ts`: conversão dos comandos em ações do jogo, intensidade analógica e carga.
- `src/controller/host.ts` e `host.css`: conexão do navegador do PC, QR Code, envio do contexto e pausa por desconexão.
- `src/input.ts`: combinação do teclado com o controle remoto.
- `scripts/controller-server.mjs`: entrega os arquivos compilados, gera o QR Code localmente e encaminha as mensagens WebSocket entre o PC e o celular.

A ponte roda somente no computador, não contém simulação ou renderização e não usa banco, contas, nuvem ou serviços externos. Ela atende a rede local na porta 4174; o canal do navegador do PC exige acesso local e o celular usa o código temporário do QR. Não há configuração de roteador nem publicação na internet. O modo de teclado continua funcionando como site estático independente.

A página do controle agora informa link expirado, controle ocupado e falha de conexão, com opção de tentar novamente. Se o navegador sequer carregar a página, a conexão HTTP ainda não chegou ao PC; use o QR atualizado ou a alternativa USB.

As mudanças de botões são enviadas imediatamente; atualizações do joystick são limitadas a 30 por segundo, com sinal periódico de presença. A carga usa o tempo medido no celular e a configuração `action.maxCharge` do jogo. A latência percebida depende do Wi-Fi e do tempo de quadro do PC; este controle não aumenta o FPS.

## Validação desta entrega

Na versão 2.8, os testes específicos cobrem os dois clubes, passe recebido nos pés, transferência de controle, corrida, proteção nas mãos, contador/pausa, saída com Y e reposições com A/X/B. O contexto e o tempo restante são enviados ao celular. Reinicie o conector e atualize as páginas do PC e do celular para carregar o protocolo e os comandos novos.

Na versão 2.7.1, os testes específicos exercitaram a mudança no pressionamento de K e na chegada de cada pacote A, sem esperar a física ou a soltura. Também cobrem o ciclo pelos quatro jogadores, toques sucessivos antes de um frame, movimento/corrida preservados, bola em viagem e ausência de reversão da escolha manual. A latência de transporte continua dependendo da conexão e o indicador aparece no próximo quadro desenhado pelo PC.

Na versão 2.7, os testes de entrada cobrem A como troca defensiva, bloqueio da troca no ataque e em bolas paradas, descarte do botão antigo e manutenção dos comandos simultâneos. O contexto da saída de bola e a permissão de troca são enviados ao celular. No PC, o relatório final reúne estatísticas e somente gols, defesas importantes, faltas e pênaltis na timeline. Veja [PARTIDA-E-RELATORIO.md](PARTIDA-E-RELATORIO.md).

Na versão 2.6, os testes de entrada confirmaram B como desarme, X como carrinho, A sem ação defensiva, rejeição de comandos antecipados e ausência de chute ao soltar B depois de recuperar a posse. Os testes de simulação cobrem os dois times e a organização defensiva.

Na versão 2.5.1, os testes cobriram toque curto, clique e pressão longa em A/X/Y, sem esperar soltar, sem repetição e com potência igual; B com toque e clique; uso simultâneo com joystick/corrida; e assistência de chute dentro da área para os dois times. O teste de navegador usa toques emulados no Chrome.

Na versão 2.5, os testes de entrada cobriram corrida por pressão e cancelamento de um dedo preservando os demais. Um teste da página compilada no Chrome, com toques emulados, exercitou joystick + corrida + passe simultâneos, a soltura independente dos três dedos, a posição do botão de corrida e o comando de pular replay. Isso não substitui a avaliação do toque no seu aparelho físico.

Foram adicionados testes específicos da entrada remota e do transporte local: ações em ataque/defesa, toques simultâneos, força, cancelamento, sincronização de contexto, reconexão e neutralização em caso de perda do canal. A compilação gera entradas separadas para jogo e controle.

O uso em um celular físico e a qualidade da conexão no seu Wi-Fi ficam para sua avaliação. Não foi feita uma rodada final de testes gráficos ou de desempenho.

# CLÁSICO / FIVE

Jogo de futebol tridimensional, cinco contra cinco, exclusivamente frontend. Real Madrid e Barcelona, campo de 40 × 25 m e gols de 4,5 × 2,2 m. São dois tempos de 2 minutos de bola em jogo, com intervalo automático de 3 segundos e troca de lado. O último lance de cada tempo continua até a bola sair; os pênaltis de desempate acontecem somente após o segundo tempo.

Vini Jr. e Pedri jogam na ala esquerda; Bellingham e Lamine Yamal, na direita. As posições são relativas ao sentido de ataque e acompanham a troca de lado. `match.halfDuration` e `match.halftime`, em `src/config.ts`, ajustam o tempo de cada etapa e do intervalo. Validação específica: `npm run test:halves`.

**Versão atual 3.1.2 — controles mobile:** ABXY está 10% maior e mais à direita. A coluna de técnica foi removida; proteger/marcar fica acima de B, correr abaixo de B. Arrastar de um ABXY para outro cancela o passe/chute e faz um corte; toque sem arrastar mantém a ação normal. O joystick maior controla apenas a movimentação. O contato corporal acontece durante o movimento, sem comando próprio e sem falta, mesmo por trás.

Permanecem os ajustes da 2.10: Y/I desacelera antes da recepção e continua rolando após o alvo; há recomposição, antecipação e marcação central. O escanteio permanece parado até A/B/X/Y ou K/L/J/I. O final e a pausa mostram estatísticas e ranking de artilheiros à direita, sem timeline.

Continuam presentes os cruzamentos longos e o ataque da 2.9: X/J prioriza a direção do corpo para alcançar companheiros distantes. Com o goleiro nas mãos, os quatro adversários marcam jogadores de linha; a pressão volta quando a bola vai aos pés. Os bots escolhem linhas de chute mais limpas, cantos afastados do goleiro e passes para chances melhores, com corridas de apoio e ocupação do segundo poste.

Continuam presentes os goleiros da 2.8: ao receber um passe, ficam controláveis com a bola nos pés. Ao defender um chute, seguram nas mãos, protegidos de desarmes e carrinhos, com contador de cinco segundos no PC e no celular. **Y/I** coloca a bola no chão para conduzir; **A/K** repõe em passe, **X/J** lança e **B/L** chuta. Ao esgotar o tempo, fazem um passe automático. A pausa congela o contador.

A troca imediata da 2.7.1 continua presente: sem a bola, A no celular ou K/Q no teclado muda a seleção no pressionamento. O primeiro toque escolhe o jogador de linha mais próximo; se ele já estiver selecionado, avança ao segundo. Os próximos toques percorrem os demais, sem depender da direção do movimento, de animação ou de intervalo mínimo. A escolha manual permanece durante a bola em viagem. Com posse, A/K continuam dando passe.

Continuam presentes os ajustes da 2.7: defesas obrigatórias dos seus chutes do próprio campo, ajuda progressiva nas demais finalizações distantes, saída em passe para fixo/alas e cruzamentos sem cabeceio automático. O relatório atual usa artilharia e estatísticas. Detalhes em [PARTIDA-E-RELATORIO.md](PARTIDA-E-RELATORIO.md).

A/X/Y continuam aceitando toque curto ou pressão longa com o mesmo passe. B aceita toque para chutar e carga opcional, com assistência para o gol. Corrida por pressão e replay pulável continuam disponíveis. Veja [DOMINIO-E-PASSES.md](DOMINIO-E-PASSES.md) e [CONTROLE-CELULAR.md](CONTROLE-CELULAR.md).

No Android, abra **Jogar com celular USB.cmd** para usar um cabo, com depuração USB autorizada; veja [CONTROLE-USB.md](CONTROLE-USB.md). Para usar Wi-Fi, abra **Jogar com celular.cmd** e escaneie o QR Code atualizado. O jogo continua frontend; esses modos acrescentam uma ponte local para transportar os comandos.

Os passes firmes ao toque, o domínio progressivo e a mira pelo corpo continuam presentes; veja [DOMINIO-E-PASSES.md](DOMINIO-E-PASSES.md). O pátio leve, o posicionamento por função e a movimentação em todas as bolas paradas continuam presentes; veja [POSICIONAMENTO.md](POSICIONAMENTO.md) e [MODO-PATIO.md](MODO-PATIO.md). [MELHORIAS-VISUAIS.md](MELHORIAS-VISUAIS.md) registra a etapa gráfica anterior.

## Abrir o jogo

Requer Node.js 22.18 ou posterior e navegador com WebGL 2 e aceleração gráfica.

No Windows, dê dois cliques em **Iniciar Jogo.cmd**. Ele agora abre a versão compilada em **http://127.0.0.1:4173/**. Mantenha a janela do servidor aberta enquanto joga.

Para jogar usando os arquivos já compilados, dê dois cliques em **Jogar versao compilada.cmd**. Essa opção serve a pasta `dist/` em **http://127.0.0.1:4173/**, sem monitoramento de alterações e recarga automática do servidor de desenvolvimento. Ela não transfere o processamento gráfico para outro computador nem garante aumento de FPS. Após alterações no código, execute `npm run build` para atualizar essa versão.

Alternativamente, abra um terminal nesta pasta e use a versão já compilada:

```sh
npm run preview -- --open
```

As dependências já estão instaladas nesta entrega. Em outro computador, execute `npm install` antes. Para editar o código com recarga automática, use `npm run dev` e abra **http://127.0.0.1:5173/**. A execução do jogo não faz chamadas a serviços externos.

Clique em **Começar**, selecione um clube e jogue. O Real Madrid ataca para a direita e o Barcelona para a esquerda. Não há troca de lado.

Para jogar com o celular, use **Jogar com celular.cmd** ou `npm run controller -- --open` em vez do comando de preview. O conector abre o jogo em **http://127.0.0.1:4174/?controle=1** e exibe o QR Code. Os botões do celular mudam automaticamente entre ataque e defesa; mantenha **CORRER** pressionado para correr. A conexão perdida pausa a partida. Veja a tabela completa e as instruções de rede em [CONTROLE-CELULAR.md](CONTROLE-CELULAR.md).

## Comandos

| Tecla | Ataque | Defesa |
| --- | --- | --- |
| W A S D | Movimentar e mirar | Movimentar |
| Shift | Correr | Correr |
| K | Passe rasteiro | Trocar por proximidade |
| J | Passe alto | Carrinho |
| I | Passe em profundidade | — |
| L | Chute | Desarme frontal |
| Q | Controle acompanha quem tem a bola | Trocar jogador |
| E | Toque curto; E + direção: corte forte | Segurar: contenção |
| R | Pedalada; emende E + direção para cortar | — |
| Espaço | Segurar: proteger a bola | — |
| Esc | Pausar/continuar | Pausar/continuar |

**Com posse, toque ou segure K/J/I: o passe sai ao pressionar e tem a mesma potência**, mesmo correndo. Sem direção, ele procura o companheiro de linha mais próximo; em movimento, combina direção do corpo, proximidade e maior tolerância angular. Manter o botão pressionado não repete a ação. L/B continua aceitando um toque curto para chutar ou uma carga maior ao segurar. A finalização é corrigida para o gol adversário, sobretudo dentro da área; força excessiva pode mandar a bola acima do gol. O passe transfere o controle ao receptor; sem WASD, ele também recebe assistência para chegar à bola. Sem posse do seu time, **A/K/Q trocam imediatamente por distância da bola**, percorrendo os quatro jogadores de linha. A ordem é recalculada ao completar o ciclo ou quando a bola recebe um novo toque. Trocas também funcionam durante passes em viagem, inclusive do próprio time. A seleção automática não desfaz a escolha manual. Ao recuperar a posse, o controle acompanha o dono; nas cobranças do seu time, permanece com o cobrador.

O primeiro toque é automático: bolas leves são dominadas rapidamente e bolas mais fortes levam mais tempo para amortecer. Uma recepção rasteira de um passe destinado ao usuário permite devolução rápida, sem esperar todo o domínio e sem exigir uma parada. Bolas inesperadas ou aéreas preservam o amortecimento progressivo. Interceptações, disputas e desvios continuam possíveis.

O comando de passe só é aceito quando o jogador controlado já tem a posse. Toques antecipados, inclusive duplo clique enquanto a bola viaja, são descartados e não ficam guardados para depois da recepção. É preciso um novo toque com a bola.

Na defesa, use **L/B** para desarmar de frente ou **J/X** para o carrinho com preparação e recuperação. Por trás, o desarme comum não altera a posse, e o carrinho causa falta. Encostar não rouba a bola. Quem vence um contato válido mantém a posse; soltar o botão de desarme não provoca um chute após a recuperação. A/Espaço não desarmam. Os bots seguem as mesmas condições e mantêm três jogadores em cobertura enquanto um pressiona.

No x1, **segure E para conter** e manter o corpo voltado para o portador enquanto anda de lado. Com posse, E sem direção dá um toque curto para frente, E + direção relativa ao corpo faz corte forte e R faz pedalada. No celular, a técnica usa toque, direção e círculos, com o joystick acompanhando o dedo. A sequência pedalada → corte → chute funciona sem esperar a recuperação de outra técnica. O contato corporal é involuntário quando um jogador disputa espaço pelo movimento normal; proteger a bola é separado. Técnica e contato não funcionam nas cobranças ou com a bola nas mãos. O carrinho também bloqueia passes em movimento, com contato da perna; bolas altas passam acima e bolas muito fortes desviam.

O goleiro se posiciona e defende automaticamente; quando recebe um passe, você controla condução, corrida, passe e chute nos pés. Para recuar, aponte o corpo ao goleiro e toque A/K. Nas defesas de chute, ele segura nas mãos e tem cinco segundos para repor com A/K, X/J ou B/L, ou colocar no chão com Y/I para sair conduzindo. Enquanto segura, a direção orienta a reposição e ninguém toma a bola. Após colocá-la nos pés, as regras normais de desarme voltam a valer. O contador pausa junto com o jogo e gera um passe automático ao esgotar.

Nas bolas paradas, aguarde o aviso e use os mesmos comandos de passe/chute. Na saída do meio, apenas A/K libera a partida com um passe rasteiro ao fixo ou aos alas; condução, chute, cruzamento e enfiada ficam bloqueados até esse passe. No escanteio do usuário, direção e corrida não deslocam cobrador ou bola: A/B/X/Y ou K/L/J/I são obrigatórios, sem cobrança automática. Um toque durante a preparação é guardado até a liberação. As demais cobranças mantêm a reposição automática após nove segundos sem comando. A resistência cai durante corridas e se recupera ao reduzir o ritmo.

Os companheiros agora se movimentam durante laterais, escanteios, faltas, tiros de meta, pênaltis e saídas de bola. Fixo, alas e pivô mantêm funções diferentes de apoio, largura, cobertura e profundidade. Os ajustes estão no grupo `ai.positioning` de `src/config.ts`.

O relógio para durante pausa, bolas paradas, comemorações e replays. Ao alternar a janela ou aba, a partida pausa automaticamente. O áudio começa após clicar em Começar e acompanha chutes, contatos e apitos. A torcida e os sons contínuos de estádio foram removidos no perfil de pátio.

No replay, clique/toque em **Pular replay** ou pressione **Enter/Espaço** para ir à próxima saída, preservando placar e relógio. Para carregar uma atualização em um jogo já aberto, feche as páginas e o terminal antigos, reabra o conector e atualize o controle no celular.

## Arquitetura e ajustes

Tecnologia: TypeScript, Three.js/WebGL 2, Vite e Web Audio. A simulação é independente da renderização e usa passo fixo de 1/120 s. A física é própria, com aceleração dos atletas, separação de corpos, gravidade, atrito, quique, efeito e colisões da bola com atletas e balizas.

Os principais parâmetros estão em **src/config.ts**:

- `pitch`: dimensões, gols e áreas.
- `match`: duração e tempos de reposição, comemoração e replay.
- `player`: velocidade, aceleração, desarme e resistência.
- `ball`: gravidade, arrasto, atrito e restituição.
- `control`: alcance e tempo de domínio conforme a força recebida.
- `passing`: seleção do alvo pelo corpo, antecipação e assistência de recepção.
- `action`: forças e duração máxima da carga.
- `shooting`: velocidade e elevação dos chutes do time do usuário.
- `goalkeeping`: ajuda progressiva nos chutes longos, defesa obrigatória desde o próprio campo, limite de cinco segundos e posição da bola nas mãos.
- `defending`: contato frontal, proteção da posse, alcance de interceptação do usuário e da IA, além dos tempos do carrinho.
- `duels`: janela do bote, força/intervalo do corpo, custos de energia, toque curto, pedalada e arrancada do corte.
- `dribbleControl`: influência de DRI/DEF sobre a precisão exigida no bote, exposição da bola e controle na saída do drible.
- `slide`: dimensão da perna, altura de interceptação e amortecimento/desvio do carrinho.
- `ai`: posicionamento do goleiro, distância de chute e tempo entre passes. `ai.attack` regula decisões ofensivas e corridas de apoio; `ai.defence` regula antecipação, acompanhamento de marcadores e corridas de recomposição.
- `render`: orçamento de pixels, escala mínima, simplificação dos atletas e mapa de sombras de 1024 px. A câmera, luz e LOD ficam em `src/render/visual-config.ts`.
- `TEAMS`: escalações, números e características físicas/visuais.

Em **src/ratings.ts** ficam as notas, pé dominante/fraco, subatributos, cálculo do overall e multiplicadores individuais sobre as bases de `config.ts`. A apresentação das notas fica em `ratings-view.ts` e `ratings.css`.

Organização:

```text
src/
  config.ts               Parâmetros e equipes
  ratings.ts              Atributos, subatributos e perfis físicos
  ratings-view.ts, .css    Notas dos atletas na seleção do PC e celular
  game/
    match.ts              Partida, posse, ações, regras e reinícios
    physics.ts            Física da bola e colisões entre atletas
    duels.ts              Dribles, contenção, proteção e disputa de corpo
    slide-interception.ts Contato da trajetória do passe com a perna no carrinho
    goalkeeping.ts        Leitura da trajetória e assistência nas defesas distantes
    keeper-possession.ts  Bola nas mãos do goleiro, separada do domínio com os pés
    report.ts             Estatísticas e eventos persistentes da partida
    ai.ts                 Posicionamento e decisões coletivas
    attacking.ts          Ângulo do gol, linhas de chute e escolha de canto
    math.ts, types.ts     Contratos e funções compartilhadas
  render/
    renderer.ts           Cena, iluminação e apresentação
    courtyard.ts          Campo ativo, concreto, postes, gols e grama PBR
    player-model.ts       Atletas com malha anatômica CC0
    human-geometry.ts     Formas corporais e pesos de articulação
    athlete-animator.ts   Passada, apoio dos pés e poses
    visual-config.ts     Direção de arte e câmera
    pitch.ts             Caminho antigo de arena, não usado pela cena ativa
    crowd.ts             Caminho antigo de torcida, não usado pela cena ativa
    goals.ts             Balizas e redes flexíveis
    surroundings.ts      Arquitetura externa e vegetação
    postprocessing.ts    Antisserrilhamento e tratamento da imagem
    textures.ts           Texturas e emblemas originais
    camera.ts             Câmera panorâmica e replay
  controller/             Controle móvel, protocolo e conexão com o PC
  input.ts                Teclado, entrada remota e carga de força
  audio.ts                Ambiente e efeitos sintetizados
  ui.ts, style.css        Telas e interface de transmissão
  match-report.ts, .css   Placar, estatísticas e artilheiros no final e na pausa
  keeper-possession.css   Contador de reposição do goleiro
  main.ts                 Integração e laço principal
```

## Gerar versão para distribuição

```sh
npm run build
npm run preview
```

`dist/` contém o site estático, que pode ser hospedado em qualquer servidor de arquivos. É preciso servi-lo por HTTP; abrir `index.html` diretamente por `file://` não carrega os módulos corretamente. No modo de teclado, o servidor local apenas entrega arquivos. O modo de celular usa `scripts/controller-server.mjs` para entregar os mesmos arquivos e encaminhar comandos WebSocket na rede local. Nenhum modo usa backend de simulação, banco ou serviço externo.

## Validação realizada

Na atualização visual de 2026-12-24, a build de produção passou. Após a câmera ser aproximada, uma amostra em Edge headless a 1440 × 900 por 15 s registrou 98,4 FPS médios, 10,16 ms médios, p95 de 16,7 ms, p99 de 16,9 ms, 131 draws, 94.814 triângulos e 21 texturas. WASD deslocou o jogador selecionado em 2,291 m durante 700 ms, sem erros no console. As medições variam entre execuções e não comprovam desempenho no computador do usuário; `npm run perf:audit` repete a amostra.

Na versão 3.1.1, `npm run test:screen-dribbling` cobre cortes conforme a imagem com câmeras/posições diferentes, ambos os times e diferentes orientações do corpo, incluindo saída da pedalada e corte contrário à corrida. Também cobre impulso mais forte, diferença de domínio por habilidade, contato preciso, bola exposta e fim da proteção. Foram exercitadas as partes afetadas de entrada, x1 e desarme, sem rodada final gráfica ou de FPS.

Na versão 3.1, os casos direcionados incluem interceptação de carrinho nos dois times, bola rápida atravessando a perna entre passos, contato alto/baixo, preparação, recuperação e desvio de bolas fortes. Também incluem gestos circulares nos dois sentidos, corte com o mesmo dedo após pedalar, toque curto e a sequência pedalada → corte → chute, além das diferenças ampliadas de atributos. Use `npm run test:dribbling-sliding` e `npm run test:duel-input`. Não é necessária uma rodada final gráfica ou de FPS.

Na versão 3.0, os testes direcionados cobrem os perfis, efeitos físicos, técnicas sem teleporte, bola livre na adiantada, proteção, contenção, faltas e janela do bote. A entrada cobre gestos únicos, descarte antes da posse, contexto, cancelamentos e teclado/celular. A ponte e o controle compilado no Chrome foram exercitados com múltiplos dedos, corrida, gestos e telas pequenas. Também passaram os casos existentes de passes, desarmes, goleiros, reposições, IA, troca e relatório afetados pela mudança. Use `npm run test:duels` e `npm run test:duel-input`. Não foi feita rodada final gráfica ou medição de FPS.

Na versão 2.10, os casos direcionados cobrem recepção de enfiada em corrida nos dois clubes, escanteio sem condução nem cobrança automática, os quatro botões de cobrança e comando durante a preparação. Também cobrem recomposição em corrida, antecipação e marcação central, ranking de ambos os times com empates e estatísticas durante a pausa com relógio congelado. Execute `npm run test:defence-report`. Foram usados os testes existentes das partes alteradas, sem uma rodada final gráfica ou de desempenho.

Na versão 2.9, os casos direcionados cobrem enfiadas sem parada após o alvo e com saída pela lateral, cruzamentos acima de 35 m nos dois sentidos, marcação de quatro jogadores de linha durante a posse nas mãos e retomada imediata da pressão nos pés. Também cobrem escolha do canto, passe para chance melhor, bloqueios na linha do chute e corridas de apoio. Execute `npm run test:attack-deliveries`. Foram usados os testes existentes das partes alteradas, sem uma rodada final gráfica ou de desempenho.

Na versão 2.8, os testes específicos cobrem recuo nos pés com transferência de controle, condução/corrida, chute defendido nas mãos, proteção frente/trás, contador de cinco segundos e pausa, reposição automática, Y/I para conduzir, A/X/B para repor e funcionamento da IA. A pose dos braços é calculada para a altura dos dois goleiros. Execute `npm run test:keeper-possession`. Foram usados também os testes existentes das partes alteradas. Não foi feita uma rodada final gráfica ou de desempenho.

Na versão 2.7.1, os testes específicos de troca cobrem os dois clubes, ciclo completo, K no pressionamento, A na chegada do pacote, múltiplos toques antes do próximo frame, manutenção do movimento/corrida, seleção manual durante passes e preservação do passe com posse. Execute `npm run test:player-switching`. Não foi feita uma rodada final gráfica ou de desempenho.

Na versão 2.7, os testes direcionados cobrem defesas desde o próprio campo nos dois clubes, ajuda progressiva sem alterar chutes da área/adversário, troca apenas na defesa, saída obrigatória em passe, cruzamentos sem cabeceio, frenagem da enfiada e relatório com eventos sem duplicação. Os testes existentes de domínio, passe, entrada e posicionamento também foram usados nas partes alteradas. A compilação gera o jogo e o controle atualizados. Não foi feita uma bateria final de gráficos ou desempenho.

Na versão 2.6, os testes direcionados exercitaram desarmes dos dois times, proteção da posse, passe/chute já iniciado, preparação/recuperação do carrinho, falta por trás, pressão e cobertura. Também foram exercitados o descarte de comandos antes de receber, a devolução durante domínio já iniciado e a ausência de chute ao soltar o desarme após ganhar a posse. Não foi feita uma bateria final de gráficos ou desempenho.

Na versão 2.5.1, passaram os 55 casos de domínio/passe/finalização/replay, os 21 de entrada e o teste específico do controle compilado no Chrome. Foram exercitados toque curto, clique e pressão longa em A/X/Y, sem duplicação nem alteração da força, toque/clique em B e comandos simultâneos. A assistência de chute dentro da área foi exercitada para Real e Barcelona, inclusive com direção lateral ou oposta ao gol.

Na versão 2.5, passaram os 50 casos de domínio/passe/finalização/replay, os 18 de entrada, os cenários da ponte WebSocket e um teste específico do controle compilado no Chrome com três dedos emulados. Esse teste confirmou a soltura independente de passe, corrida e joystick, além do botão de pular replay. Não foi feita uma bateria final de gráficos, desempenho ou aparelho físico.

Na versão 2.4, foram acrescentados testes específicos da entrada do controle e da ponte WebSocket local, além da compilação de produção com página móvel separada. A validação em um celular físico e no Wi-Fi do usuário permanece pendente; não foi executada uma rodada final de testes gráficos ou de desempenho.

Os parágrafos históricos abaixo registram validações de versões anteriores; a validação desta reconstrução visual está resumida acima.

Os itens abaixo se referem à primeira versão. Na reconstrução visual 2, a compilação é usada para gerar a entrega; os testes finais de navegador, jogabilidade e desempenho não são executados, conforme solicitado. As capturas em `artifacts/` são da versão anterior e não representam os novos gráficos.

- Compilação TypeScript e geração da versão de produção concluídas.
- Abertura no Edge, navegação da tela inicial à escolha do Real Madrid e entrada na partida, sem erros de JavaScript registrados nesse percurso.
- Capturas reais das três telas em `artifacts/`.
- Execução direta de 36.000 passos da simulação, observando passes, finalizações e gols da IA.
- Os testes foram encerrados a pedido do usuário. Não foi concluída uma bateria completa de jogabilidade, todos os comandos, todas as regras e desempenho em diferentes máquinas. Não existe uma taxa de quadros garantida.

## Fidelidade e limites desta versão

Esta é uma implementação jogável em evolução; **não reproduz o acabamento gráfico, as animações capturadas ou a complexidade de IA de EA Sports FC/eFootball**. Os atletas usam a malha anatômica contínua HM08 do MakeHuman, sob licença CC0, com formas masculinas/atléticas, altura, porte, tom de pele e cabelo diferenciados. Rostos e penteados são aproximações artísticas baseadas nas referências locais, sem escaneamentos ou garantia de semelhança facial. O cenário ativo não renderiza torcida.

Os uniformes e emblemas são desenhos originais inspirados nos clubes, sem patrocinadores; **os escudos não são arquivos oficiais licenciados**. Nomes de clubes e atletas permanecem de seus respectivos titulares. A entrega não inclui autorização comercial de marcas, imagens ou direitos de personalidade. Os recursos gráficos de terceiros usados na versão 2 são o corpo e formas anatômicas CC0 do MakeHuman e os mapas PBR CC0 Grass004 do ambientCG. Veja [assets/ATTRIBUTION.md](assets/ATTRIBUTION.md). Não foram extraídos recursos dos jogos ou dos vídeos de referência. O Three.js é disponibilizado sob licença MIT, incluída em suas dependências.

As animações são procedurais. Defesas, disputas aéreas e contato físico usam aproximações; não há ragdoll nem sistema completo de motion matching. A marcação de faltas considera contato e direção da disputa, sem um motor de arbitragem profissional. Há laterais, escanteios, tiros de meta, faltas, pênaltis e reinícios, sem impedimentos, cartões ou substituições. O replay reproduz posições gravadas da jogada; não recalcula a física.

O áudio é sintetizado localmente: impactos, apitos, traves e sinal de gol. O perfil atual não usa ambiente contínuo de torcida. Não há narração.

A gravação local enviada foi inspecionada visualmente em seus primeiros segundos, orientando câmera, faixas do gramado e disposição da interface. O conteúdo audiovisual completo do YouTube não foi acessado; não se afirma ter reproduzido detalhes não observados.

Para a próxima etapa, os maiores ganhos virão de refinamento facial, animações capturadas devidamente licenciadas, calibração contínua de passes/recepções e testes humanos completos das regras e da IA.

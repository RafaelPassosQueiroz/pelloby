# Passes rápidos, domínio e finalizações — versão 2.10.0

Um toque curto, clique ou pressão longa em A/X/Y executa o passe imediatamente, sem exigir que o jogador pare de correr. Os três tipos de passe têm potência pronta e igual independentemente do tempo do botão. Manter pressionado não repete a ação e soltar não dá um segundo passe. No teclado, K/J/I seguem a mesma regra. O ajuste acompanha a escolha de clube e vale também para seus companheiros automáticos. O adversário mantém sua curva de força de passe e chute.

## Mira do passe

J, K e I continuam sendo as teclas para executar o passe. Não há clique ou comando extra para escolher o destinatário.

**O passe do usuário tem assistência maior:**

- Sem direção pressionada, um toque procura o companheiro de linha mais próximo. O goleiro é uma alternativa quando não há opção de linha ao alcance.
- Com o corpo apontado ao goleiro, ele pode ser escolhido para o recuo dentro de um cone de 30°. Ao receber o passe, fica controlável com a bola nos pés. Nas defesas de chute, segura nas mãos por até cinco segundos; Y/I põe no chão, A/K repõe rasteiro, X/J lança e B/L chuta. Detalhes em [PARTIDA-E-RELATORIO.md](PARTIDA-E-RELATORIO.md).
- Em movimento, a seleção combina a orientação do corpo e a proximidade. A tolerância angular do usuário é maior, de 65° para cada lado, para facilitar passes com mira aproximada.
- No cruzamento X/J, o alinhamento com o corpo tem prioridade sobre a proximidade. Companheiros distantes podem ser escolhidos, inclusive atrás de outro no mesmo alinhamento. Sem direção pressionada, o apoio próximo continua sendo a opção padrão. O alcance cobre todo o campo reduzido.
- Se não houver companheiro no cone, procura um apoio próximo antes de usar um passe livre. Não há sorteio de erro na direção.
- Passes não precisam de barra de carga: a seleção do destinatário e a força pronta são resolvidas ao pressionar. O receptor não é trocado apenas por estar marcado; a bola ainda pode ser interceptada.

Passes rasteiros têm velocidade calculada a partir da distância e do atrito. Cruzamentos têm altura e tempo de voo calculados para chegar à região de recepção. O passe em profundidade antecipa a corrida. Os parâmetros de potência pronta regulam o ritmo e a altura dos passes do usuário; o tempo pressionado não altera a entrega. Não há erro aleatório de mira.

Enfiadas Y/I desaceleram mais cedo e com maior intensidade perto do recebedor ou do ponto previsto, dando tempo para chegar correndo. Depois do alvo, só o arrasto e o atrito normais continuam agindo: a bola segue o trajeto e pode sair pela lateral ou pela linha de fundo se ninguém a dominar. A assistência não para a bola no ponto marcado, não muda sua direção e não a traz de volta ao recebedor. Cruzamentos não acionam cabeceios automáticos nem contatos de jogadores de linha acima de 0,65 m; os goleiros ainda podem usar as mãos.

O recebedor se oferece para o ponto de chegada. Quando ele está sob controle do usuário, a assistência de recepção movimenta-o apenas enquanto WASD não estiver sendo usado. Comandos manuais continuam tendo prioridade. Interceptações, disputas, desvios e mudanças de corrida continuam fazendo parte do jogo; a trajetória não persegue o jogador depois do chute.

## Primeiro toque

O domínio deixou de depender de uma velocidade muito baixa da bola. Ao entrar no alcance de um atleta em condições de receber, a bola é amortecida sem sorteio de erro.

- **Bola leve:** domínio rápido.
- **Bola forte controlável:** amortecimento mais demorado, com redução temporária da corrida e animação de primeiro toque.
- **Bola acima do limite controlável:** ainda pode rebater.

O cálculo usa velocidade relativa, incluindo a queda da bola, além de altura e alcance do contato. Não depende de o atleta estar olhando para a bola. O intervalo após um passe protege apenas quem chutou de retomá-la imediatamente; ele não impede o recebedor de dominar.

Em uma recepção rasteira de um passe destinado ao usuário, um novo passe ou chute pode sair após aproximadamente 0,06 s de contato, sem esperar toda a animação de domínio. É possível devolver a bola com um toque e continuar correndo. O alcance de recepção do destinatário também ganhou uma margem moderada. Bolas inesperadas, muito fortes ou aéreas continuam exigindo o domínio progressivo normal.

Um comando de passe dado antes de receber a bola é descartado, inclusive o segundo toque de um duplo clique durante a trajetória. A posse é conferida no momento do comando e novamente na execução: manter o botão pressionado antes de receber não arma uma devolução futura. É necessário um novo toque com a bola já em posse do jogador. Um passe pedido durante um domínio já iniciado segue a janela de contato descrita acima e é cancelado se o jogador perder a posse. O intervalo entre ações com bola do time do usuário é de 0,12 s. A bola mantém posição, gravidade, velocidade e colisões próprias; os passes não atravessam marcadores por assistência.

A mesma verificação evita armar um chute antes da posse ou manter uma carga depois de perder a bola. Durante um domínio já iniciado, a intenção válida continua esperando o contato necessário. A proteção durante domínio/passe/chute e os novos desarmes estão em [DESARMES-E-DEFESA.md](DESARMES-E-DEFESA.md).

## Chutes e replay

Um toque curto ou clique em B já finaliza. Segurar B continua dosando o chute: a curva de velocidade do time do usuário vai de uma base de 19 até 37 m/s, antes da aplicação do arrasto. A carga acrescenta elevação de maneira progressiva: uma finalização dosada pode entrar alta; uma carga excessiva pode ultrapassar o travessão, especialmente de mais longe.

A finalização humana busca o gol adversário mesmo com corpo ou comando de movimento apontando para outra direção. O joystick mantém uma pequena influência na escolha do canto; dentro da área, essa influência é menor para não transformar um movimento lateral em um chute para fora. Goleiros, marcação, bloqueios e a física continuam participando do resultado; a assistência não garante o gol.

O goleiro adversário defende obrigatoriamente os chutes do time do usuário desde o próprio campo, incluindo a linha do meio. Os demais chutes distantes recebem defesa progressivamente mais forte. Os de dentro da área e os chutes do adversário mantêm sua configuração. O grupo `goalkeeping` centraliza o ajuste.

Durante o replay, **Pular replay**, no celular ou no PC, ou **Enter/Espaço** no teclado, avança para a saída de bola do time que sofreu o gol. O placar é preservado e o relógio não perde tempo. Fora do replay, o atalho não altera a partida; Espaço não desarma. A saída só entra em jogo após um passe rasteiro para o fixo ou um dos alas.

## Parâmetros

Em `src/config.ts`:

- `control.reach`, `height` e `maxRelativeSpeed`: alcance, altura e limite de velocidade do domínio.
- `control.softSpeed`, `strongSpeed`, `minTime`, `mediumTime`, `maxTime`: curva de duração do primeiro toque. Os valores atuais vão de aproximadamente 0,075 a 0,82 s, com tempo adicional para acomodar bolas aéreas.
- `passing.aimAngle`: cone de seleção padrão da IA, de 30° para cada lado.
- `passing.userAimAngle`: cone assistido do usuário, de 65° para cada lado.
- `passing.userGroundPower`, `userCrossPower`: potência pronta dos passes rasteiros/em profundidade e dos passes altos.
- `passing.userArrivalMin`, `userArrivalMax`: faixa de velocidade de chegada dos passes do time do usuário.
- `passing.userReceiveReach`: alcance de recepção do destinatário do usuário.
- `control.quickPlayDelay`, `quickPlayHeight`: contato mínimo para devolução de um toque em uma recepção rasteira assistida.
- `action.userCooldown`: intervalo entre ações com bola do time do usuário.
- `shooting`: curva de velocidade/elevação e tolerância da assistência de mira dentro e fora da área.
- `passing.targetMargin`: margem do ponto de recepção dentro das linhas.
- `passing.throughLead`: avanço do passe em profundidade.
- `passing.throughTargetMargin`, `throughBrakeRadius`, `throughBrakeAcceleration`, `throughArrivalSpeed`: margem do ponto previsto, região e intensidade da desaceleração leve antes do alvo. O limite de velocidade se aplica apenas à assistência; o atrito normal continua independente.
- `passing.crossAngleWeight`, `crossDistanceWeight`, `maxDistance`: prioridade da direção e alcance dos cruzamentos.
- `passing.crossControlHeight`: altura máxima de contato dos jogadores de linha nos cruzamentos.
- `passing.receiveAssistSpeed`: velocidade máxima da assistência de recepção.

Arquivos principais: `src/game/ball-control.ts`, `src/game/passing.ts`, `src/game/shooting.ts`, `src/game/match.ts`. A indicação e a animação reutilizam a interface e os modelos existentes, com um único marcador gráfico simples.

Os testes direcionados de domínio, passe, finalização, replay e entrada remota/teclado incluem o descarte de comandos antecipados e a exigência de novo toque com posse. O teste específico de toque/clique/pressão longa no navegador foi realizado na etapa anterior. A compilação de produção foi gerada. A avaliação da sensação de jogo no seu aparelho continua sendo feita pelo usuário; não foi executada uma bateria final gráfica ou de desempenho.

Para abrir a versão compilada:

```powershell
npm run preview -- --open
```

Se o jogo já estiver aberto, use **Ctrl+F5**. Nos modos de celular, feche as páginas e o terminal antigos, reabra o conector e atualize o controle no celular para que o novo protocolo também seja carregado.

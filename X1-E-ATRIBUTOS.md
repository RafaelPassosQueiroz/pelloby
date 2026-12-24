# X1 e atributos — versão 3.1.1

Os dez jogadores têm perfis próprios. As notas vão de 0 a 99 e são a calibração deste jogo. A escolha do time mostra GER e seis qualidades de cada atleta, tanto no PC quanto no celular. GER é uma média ponderada pela função: defesa/físico para o fixo, qualidades ofensivas para os alas e finalização para o pivô. O goleiro usa exclusivamente notas de goleiro.

## Dois controles contextuais

ABXY fica compacto e alinhado embaixo. À direita há uma coluna com o minijoystick de drible no topo, proteger no meio e CORRER embaixo. Os controles têm áreas de toque grandes e pouco espaço entre eles.

| Controle | Com posse nos pés | Defendendo |
| --- | --- | --- |
| TÉCNICA / MARCAR | Toque: toque curto para frente. Direção: corte forte. Círculos: pedalada | Segure: contenção, voltado para o portador enquanto se desloca |
| PROTEGER / CORPO | Segure: coloque o corpo entre o adversário e a bola, conduzindo mais devagar | Segure: disputa de espaço e equilíbrio pelo corpo; não rouba automaticamente |
| B / L | Chute com toque ou carga | Bote frontal com janela de contato e recuperação se errar |
| X / J | Passe alto/cruzamento | Carrinho com preparação, alcance maior, interceptação de passes e recuperação |

O joystick de TÉCNICA acompanha o dedo imediatamente e volta ao centro ao soltar ou cancelar. Um movimento reto faz um **corte forte na mesma direção da imagem do jogo**: esquerda, direita, cima ou baixo. O corpo, o time escolhido e a saída da pedalada não invertem essa direção. O corte usa uma breve arrancada com aceleração maior e freada reforçada ao mudar para o lado contrário da corrida. Um flick executa ao soltar; sustentar a direção por cerca de 90 ms também executa. Há uma breve leitura da curva para diferenciar um corte do começo de um círculo.

Fazer círculos produz **pedaladas**, para os dois sentidos e com repetições se o movimento continuar. Para sair cortando, estenda o joystick para um lado ou sustente a direção depois do círculo; não precisa levantar o dedo. A pedalada permite o corte mesmo durante a animação e mantém uma breve janela de transição depois dela. **Pedalada → corte → chute** funciona sem esperar o intervalo normal de outra técnica. Apenas tocar produz um impulso mais forte à frente do corpo, mantendo o controle físico da bola.

No teclado, **E** sem direção dá o toque curto; **E + WASD** faz o corte forte relativo ao corpo e **R** faz pedalada. Na defesa, mantenha **E** para conter. Mantenha **Espaço** para proteger/disputar o corpo. **Shift** continua necessário para correr normalmente; a arrancada do corte é breve. **K/A** e **Q** continuam trocando o defensor imediatamente; K/A continuam passando com posse. No replay, Espaço/Enter ainda pulam a reprodução.

Os dribles têm duração e recuperação próprias, gastam energia e usam velocidade, aceleração e a posição independente da bola. Não há deslocamento instantâneo do jogador ou imunidade durante o drible. Passe e chute interrompem a técnica quando há posse e contato disponível.

Na 3.1.1, a precisão exigida no desarme varia com DRI de quem dribla, DEF de quem tenta o bote, o momento da técnica e a distância entre bola e portador. Os habilidosos exigem um contato bem mais próximo durante o drible e por um instante na saída. Um contato realmente preciso continua válido e uma bola esticada fica mais exposta. A vantagem termina ao perder a bola, passar, chutar ou terminar a breve recuperação.

## Carrinho e passes em movimento

O carrinho agora verifica a trajetória da bola contra o corpo e a perna estendida, incluindo o deslocamento do defensor entre passos de física. Assim, um passe rápido não atravessa a perna por estar de um lado em um passo e do outro no seguinte. Há contato somente na janela ativa, depois da preparação. Cruzamentos baixos podem ser bloqueados; bolas altas passam acima.

Se a velocidade for controlável, o defensor fica com a posse e termina a recuperação do carrinho. Bolas muito fortes desviam e perdem velocidade. A defesa influencia alcance físico e controle do contato. A proteção do instante de passe/chute, as faltas por trás e a proteção das mãos do goleiro continuam válidas.

O corpo altera força e deslocamento, sem trocar o dono da bola por um simples encostão. Proteção ajuda a resistir, custa energia e limita a velocidade. Um contato deliberado forte por trás ou uma carga excessiva causa falta/pênalti conforme o local. Os desarmes continuam exigindo frente a frente; um bote por trás não rouba e um carrinho por trás é falta. O vencedor mantém a posse. Um passe/chute já liberado não é cancelado por um bote posterior.

Comandos iniciados sem posse não ficam guardados para depois da recepção. Os gestos do celular identificam o jogador que tinha a bola: trocar de atleta ou perder a posse invalida o gesto. Pausa, desconexão e cancelamento limpam as entradas. Técnica e corpo ficam desativados nas bolas paradas e com a bola nas mãos do goleiro.

## Jogadores de linha

| Atleta | GER | VEL | FIN | PAS | DRI | DEF | FIS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Rüdiger | 85 | 82 | 48 | 76 | 61 | 92 | 93 |
| Vini Jr. | 87 | 95 | 86 | 83 | 96 | 49 | 76 |
| Bellingham | 87 | 83 | 88 | 88 | 88 | 81 | 90 |
| Mbappé | 90 | 97 | 95 | 83 | 94 | 44 | 82 |
| Cubarsí | 82 | 75 | 43 | 86 | 71 | 90 | 79 |
| Pedri | 84 | 78 | 79 | 95 | 93 | 74 | 70 |
| Yamal | 87 | 90 | 87 | 91 | 97 | 53 | 68 |
| Raphinha | 88 | 91 | 90 | 88 | 89 | 73 | 83 |

- **VEL:** aceleração, velocidade máxima e ritmo de condução. Vini acelera muito; Mbappé tem a maior velocidade final.
- **FIN:** força de chute, procura dos cantos e elevação em batidas exigentes. Chutes mais carregados continuam podendo sair por cima. Pé dominante e pé fraco afetam batidas difíceis.
- **PAS:** qualidade separada de passe curto, longo, cruzamento e enfiada, além da antecipação do movimento do recebedor. Melhora a firmeza e o tempo da entrega sem sortear erros básicos ou trocar o destinatário escolhido.
- **DRI:** controle, amortecimento, agilidade, velocidade de mudança de direção, alcance do toque e tempo/recuperação das técnicas.
- **DEF:** alcance e recuperação do bote, contenção, antecipação e preparação/recuperação do carrinho. Continua exigindo contato e orientação legal.
- **FIS:** força, equilíbrio, resistência e recuperação de energia. Rüdiger resiste mais aos contatos; Bellingham combina força e equilíbrio; Raphinha sustenta melhor as corridas repetidas.

Todos podem executar as técnicas. Os atributos mudam a execução, não a resposta inicial dos botões. A/X/Y continuam dando um bom passe com um toque, inclusive correndo, e manter pressionado não altera a força nem repete a ação.

Na 3.1, o efeito das notas é maior: Mbappé tem cerca de 22% mais velocidade com bola que Pedri nos parâmetros de esforço cheio; Rüdiger tem contenção cerca de 46% mais rápida que Mbappé e recuperação do bote cerca de 41% menor. A força de chute de Mbappé é cerca de 23% maior que a de Rüdiger antes dos ajustes de pé, postura e limite físico. A intensidade do corte, o domínio, a firmeza do passe, a resistência aos contatos e o consumo/recuperação de energia também têm curvas mais amplas. Esses percentuais comparam a calibração base; velocidade real ainda depende de aceleração, posse e energia.

## Goleiros

| Atleta | GER | REF | POS | CAP | SAI | ALC | REP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Courtois | 93 | 95 | 95 | 94 | 86 | 97 | 76 |
| Joan García | 89 | 91 | 88 | 89 | 91 | 86 | 84 |

REF regula a resposta ao chute; POS, a posição de cobertura; CAP, a segurança do contato com bolas fortes; SAI, a mobilidade do goleiro; ALC, o alcance e a altura de defesa; REP, a qualidade das distribuições e passes. Courtois favorece defesa de linha e alcance; Joan favorece mobilidade e reposição. As características com os pés derivam do perfil de goleiro, sem exibir atributos de linha na seleção.

Recuos continuam recebidos nos pés e transferem o controle. Chutes defendidos ficam nas mãos com proteção e cinco segundos para repor. Y/I põe no chão; A/K, X/J e B/L distribuem. A defesa obrigatória dos chutes do seu próprio campo e a ajuda progressiva nos chutes distantes continuam presentes.

## IA e animação

A IA considera visão para escolher apoios, agilidade para escolher uma tentativa de corte e antecipação para acompanhar corpo e bola observados. Técnicas têm intervalo; uma chance melhor de chute/passe é priorizada. Um defensor pressiona e os demais cobrem. O goleiro nas mãos continua fora da pressão.

Há poses e transições para cortes fortes, pedaladas com passagem alternada dos pés ao redor da bola, toque curto, contenção, proteção, bote e contato. Os pés acompanham também deslocamentos laterais, e a batida usa o pé dominante. O replay registra o estado do drible. A renderização mantém o pátio leve.

## Ajustar e iniciar

- `src/ratings.ts`: notas, pé dominante/fraco, subatributos, pesos de GER e conversão para parâmetros físicos.
- `src/config.ts`: bases de velocidade, física e grupos `duels`, `dribbleControl`, `slide`, `defending`, `passing`, `goalkeeping` e `ai`.
- `src/game/duels.ts`: técnicas, contenção, proteção e contato físico.
- `src/game/slide-interception.ts`: contato varrido entre bola e perna do carrinho.
- `src/controller/skill-gesture.ts`: limite e interpretação dos gestos; `layout.css`: botões.
- `src/ratings-view.ts` e `src/ratings.css`: apresentação das notas.

Use os mesmos atalhos `.cmd` da pasta `pelloby`. A compilação atual está em `dist/`. Para editar, execute `npm run dev`; depois de alterar parâmetros, `npm run build` atualiza a versão compilada. Para carregar esta atualização no celular, feche o conector antigo, reabra o atalho Wi-Fi/USB e abra o QR/link atual, atualizando também a página do PC.

Os testes específicos ficam em `tests/duels-and-ratings.test.ts`, `tests/duel-input.test.ts` e `tests/dribbling-and-sliding.test.ts` (`npm run test:duels`, `npm run test:duel-input` e `npm run test:dribbling-sliding`). Cobrem gestos retos e circulares, encadeamento, descartes, contato da perna com passes, bolas fortes/altas e diferenças de nível. A calibração durante partidas no aparelho físico fica com o usuário; não é necessária uma rodada final de gráficos ou FPS.

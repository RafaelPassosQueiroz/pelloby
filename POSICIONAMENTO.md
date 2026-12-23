# Posicionamento e bolas paradas

O planejamento tático agora é compartilhado pelos quatro jogadores de linha de cada equipe. Ele define regiões distintas de ocupação, escolhe espaços menos marcados nessas regiões e mantém separação entre companheiros. A formação é espelhada conforme o sentido de ataque de cada time.

| Função | Com a posse | Sem a posse |
| --- | --- | --- |
| Fixo | Apoio atrás da jogada e opção para recomeçar | Proteção central e cobertura |
| Ala direita | Largura no corredor direito e aproximação diagonal | Cobertura do corredor e marcação por setor |
| Ala esquerda | Largura no corredor esquerdo e opção de inversão | Cobertura do corredor e marcação por setor |
| Pivô | Profundidade e opção adiantada | Cobertura central entre os atacantes e o próprio gol |

Apenas o jogador de linha mais próximo recebe a tarefa de pressionar ou disputar a bola livre, com uma pequena estabilidade para evitar alternância excessiva. Os demais recebem referências distintas e ficam pelo lado do próprio gol, atrás da jogada atacante. Durante um passe adversário, o pressionador acompanha o recebedor pelo lado do gol; a equipe não persegue o meio da trajetória. A recuperação da bola exige contato real e o desarme obedece às condições de [DESARMES-E-DEFESA.md](DESARMES-E-DEFESA.md).

Ao buscar espaço, a IA considera companheiros, marcadores, a função do atleta e a linha de passe. Ao decidir um passe, também pode usar o apoio atrás da bola, em vez de insistir sempre em avançar.

Com a bola nas mãos do goleiro adversário, não há pressionador: os quatro jogadores de linha recebem quatro referências de marcação, sem marcar o goleiro. Ao ir para os pés, a pressão do mais próximo volta imediatamente.

No ataque, alas e pivô usam corridas de apoio quando há distância e energia, com ajustes em `ai.attack`. No último terço, o ala oposto ao lado da bola aproxima-se do segundo poste; o pivô oferece uma opção pelo primeiro e o fixo preserva a cobertura. As escolhas de chute e de passe para chances melhores estão em `src/game/attacking.ts` e `src/game/ai.ts`.

Na defesa, o pressionador antecipa o deslocamento observado do portador. Os demais continuam em cobertura, mas correm para recompor quando ficaram atrás da jogada ou precisam acompanhar um marcador veloz. Alas acompanham cortes para dentro; os alvos de marcação usam uma previsão curta da corrida. Não há aumento do alcance de desarme nem roubo por trás. Os parâmetros ficam em `ai.defence`.

## Todas as bolas paradas

O cobrador mantém a bola posicionada. Os demais atletas continuam usando aceleração, desaceleração, animações e colisões para se movimentar. O cronômetro continua suspenso até a reposição.

- **Lateral:** opção curta na diagonal, apoio atrás, profundidade com o pivô e inversão para o ala oposto.
- **Escanteio:** apoio curto/diagonal, ocupação de regiões distintas da área e proteção defensiva.
- **Falta:** opções por função; perto da área, a defesa organiza barreira e cobertura.
- **Tiro de meta:** fixo oferece a primeira saída, alas abrem os lados e pivô ocupa uma linha mais avançada.
- **Pênalti:** goleiro na linha do gol e movimentação dos demais atrás da marca de cobrança e fora da área.
- **Saída de bola:** movimentação no próprio campo durante a preparação, antes do apito.

Companheiros alternam pequenas corridas de apoio em suas regiões enquanto aguardam. Defensores respeitam a distância da cobrança. Quando a reposição é adversária, o atleta de linha controlado pelo usuário também pode se mover, respeitando essas restrições. Na reposição do usuário, o controle permanece no cobrador.

A IA aguarda a organização de uma linha de passe antes de cobrar, dentro de um limite de espera. Nas cobranças do usuário, o prazo automático é de nove segundos após a preparação, com exceção do escanteio: nele, é obrigatório apertar A/B/X/Y ou K/L/J/I. Movimento sozinho não desloca cobrador ou bola.

## Ajustes e execução

Os parâmetros ficam em `src/config.ts`, em `ai.positioning`: largura dos alas, separação, distância de apoio do fixo, avanço do pivô, `goalSideGap`/`defensiveBallGap` para cobertura pelo lado do próprio gol, estabilidade da pressão e tempos de organização das cobranças.

O planejamento usa poucos candidatos por região e é atualizado a cada `ai.reaction` segundos, atualmente 0,14 s. A movimentação e a física continuam a 120 Hz. O pátio leve e os controles existentes foram mantidos.

Arquivos principais: `src/game/tactics.ts`, `src/game/ai.ts` e `src/game/match.ts`.

Foram executadas 30 verificações lógicas específicas de formação, pressão e cobranças dos dois times. Elas cobrem movimentação com bola e relógio parados, liberação da cobrança, cobrança automática pela IA e restrições de saída de bola/pênalti. A compilação de produção é atualizada em `dist/`. Não foi feita uma rodada de testes de navegador nesta etapa.

```powershell
npm run preview -- --open
```

Se o jogo já estiver aberto, use **Ctrl+F5** para carregar a nova compilação.

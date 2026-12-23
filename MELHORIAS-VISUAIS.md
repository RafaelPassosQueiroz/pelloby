# Reconstrução visual — versão 2

**Documento histórico.** A versão atual 2.1 prioriza a jogabilidade e substitui esta ambientação pelo pátio leve descrito em [MODO-PATIO.md](MODO-PATIO.md).

Esta etapa altera a apresentação do jogo existente. Campo de 40 × 25 m, gols de 4,5 × 2,2 m, equipes 5v5, duração, controles, IA e física independente da bola permanecem como base da partida.

## Atletas

Os volumes geométricos separados foram substituídos por uma malha humana contínua do MakeHuman HM08, com aproximadamente 26 mil triângulos por corpo. Os pesos interpolados entre ossos permitem flexão na mesma superfície, incluindo ombros, cotovelos, quadris, joelhos e tornozelos.

Foram acrescentados porte atlético, variações de mandíbula e nariz, proporções independentes de cabeça e tronco, cabelos com geometria de superfície/mechas, barba e acabamento das chuteiras. As fotografias locais dos dez jogadores foram consultadas para orientar essas aproximações, incluindo a foto AVIF de Yamal. A semelhança continua artística, sem escaneamento facial.

Pele, camisa, shorts, meiões e chuteiras usam materiais diferentes. O tecido tem microtrama e brilho de fibras; a pele recebe relevo fino e variações de cor. Há números, nomes, gola, detalhes do uniforme e emblemas desenhados, sem patrocinadores. As cores dos goleiros foram ajustadas às fotos fornecidas.

## Câmera e escala

A configuração principal passa de 27 m de altura e 29 m de recuo para **13,6 m e 20,6 m**. O enquadramento acompanha a região da jogada e antecipa suavemente a direção da bola. Ele deixa de depender de mostrar todo o campo de uma vez. O replay usa uma câmera mais baixa, com posições interpoladas e movimento em ritmo reduzido.

A dimensão física dos atletas e do campo foi preservada. Não há desfoque de miniatura nem efeito tilt-shift.

## Gramado

Mapas PBR locais de cor, relevo normal, rugosidade e oclusão ambiente compõem o piso. O material acrescenta faixas de corte discretas, variação em diferentes escalas, desgaste leve próximo dos gols e pintura integrada à superfície. Uma camada instanciada de 105 mil lâminas acrescenta relevo e variação sob luz oblíqua, com movimento discreto.

## Arena e entorno

A arquibancada agora inclui assentos com encosto, degraus, corredores, corrimãos, acessos, túnel, divisões de setores e cobertura com estrutura treliçada. Há bancos técnicos, placas modulares, drenagem e um placar físico no cenário.

A torcida usa versões simplificadas da malha humana em poses sentadas e em pé, com diferentes roupas, tons de pele, porte, orientação e pequenos movimentos. Árvores com copas irregulares, construções, caminhos e relevo distante preenchem o entorno.

As balizas têm ferragens, suportes e redes em superfícies flexíveis. A rede possui reação visual após o gol.

## Luz, imagem e animações

O céu atmosférico também fornece a iluminação ambiente dos materiais. A luz solar, os reflexos, as sombras e a exposição foram reorganizados para dar mais volume. As sombras têm resolução de 4096 e o tratamento da imagem usa AgX, antisserrilhamento por múltiplas amostras e acabamento leve de cor/nitidez.

A passada depende da distância percorrida. Uma solução de duas articulações posiciona joelhos e tornozelos; tronco e braços fazem contramovimento. As ações têm transições interpoladas, com diferenças visuais entre passe, passe alto, chute, contato, carrinho, salto, defesa e comemoração. O goleiro tem postura de prontidão. Pausar a partida também congela a animação da cena.

## Ajustes

- `src/render/visual-config.ts`: aparência individual, câmera, luz, grama e densidade da torcida.
- `src/config.ts`: escalações, cores, dimensões e limite de resolução/sombras.
- `src/render/athlete-animator.ts`: passada, apoio dos pés e poses de ação.
- `src/render/human-geometry.ts`: formas anatômicas, pesos e regiões do uniforme.
- `src/render/pitch.ts`: pintura, textura, faixas e grama geométrica.
- `src/render/stadium.ts`, `crowd.ts`, `surroundings.ts`: arena, público e entorno.
- `assets/ATTRIBUTION.md`: origem e licenças dos recursos.

Não foi executada uma rodada de testes finais de navegador, jogabilidade ou desempenho nesta etapa, conforme solicitado. A conferência visual fica com o usuário. O projeto é compilado para gerar os arquivos de execução; isso não substitui a avaliação gráfica no navegador. O custo gráfico aumentou, e não há taxa de quadros garantida nem equivalência ao acabamento de um simulador comercial.

Para abrir: **Iniciar Jogo.cmd**. Se o jogo já estiver aberto, atualize a página; use **Ctrl+F5** caso o navegador mantenha arquivos antigos em cache.

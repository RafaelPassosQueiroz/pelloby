# Pátio leve — versão 2.1

O jogo agora ocorre em um campinho com piso de concreto ao redor e seis postes. O campo continua com 40 × 25 metros, e os gols com 4,5 × 2,2 metros. O entorno não carrega outros objetos.

## Custos removidos

- Torcida, arquibancadas, cadeiras, coberturas, túneis e bancos técnicos.
- Prédios, árvores, relevo distante, muros, cercas e painéis de estádio.
- 105 mil lâminas de grama em geometria e seus shaders de vento.
- Mapas de normal, rugosidade e oclusão do gramado.
- Céu atmosférico renderizado, reflexos de ambiente e geração de mapas de iluminação.
- Sombras dinâmicas de 4096, buffers HDR, antisserrilhamento MSAA e pós-processamento.
- Movimento das redes, mechas de cabelo separadas, olhos acessórios, cadarços e cravos em objetos individuais.
- Desfoque da interface e som contínuo de torcida.

O campo usa uma textura local gerada uma vez, com marcações desenhadas. Gols e redes têm geometria estática. Os postes são instanciados. A renderização da cena é direta, com luz simples e sombras de contato leves para ajudar a perceber o apoio dos atletas e a altura da bola.

## Atletas e apresentação

A malha de execução foi preparada a partir da fonte anatômica existente: **14.517 → 3.877 vértices**, **26.756 → 8.012 triângulos** por base. Há uma simplificação adicional na montagem de cada atleta, preservando regiões de uniforme e pesos ósseos. Porte, cores, nomes, cabelos, articulações e ações continuam presentes. Materiais de iluminação simples substituem os materiais físicos de tecido e pele.

O limite inicial de renderização é de 1280 × 720 pixels internos, mantendo o HUD na resolução da tela. A escala gráfica pode cair até 65% desse orçamento quando os intervalos entre quadros indicam carga alta, e recuperar gradualmente quando há folga. Isso reduz o custo gráfico; não muda a velocidade da partida ou a frequência da física.

As animações reutilizam poses e rotações em memória. A interface atualiza a 30 Hz e só troca textos e escudos quando necessário. O minimapa e a renderização deixam de criar cópias completas do estado da partida a cada quadro. A cena pausada não é redesenhada continuamente.

## Jogabilidade preservada

Mantidos os dez jogadores, goleiros, equipes, comandos, troca de atleta, potência de passe/chute, resistência, física a 120 Hz, IA, cronômetro, regras, pausa, comemoração, replay e resultado final. As decisões da IA e os parâmetros de movimentação não foram reduzidos para economizar gráficos.

## Abrir e ajustar

```powershell
npm run preview -- --open
```

Ou use **Iniciar Jogo.cmd**. Endereço padrão: **http://127.0.0.1:4173/**. Se a versão antiga já estiver aberta, atualize com **Ctrl+F5**.

- `src/render/courtyard.ts`: os elementos do pátio e a textura do campo.
- `src/render/renderer.ts`: renderização direta e iluminação simples.
- `src/config.ts`, grupo `render`: `maxPixels`, `minRenderScale`, `meshCell`, `headMeshCell`.
- `src/render/render-budget.ts`: ajuste da resolução interna.
- `tools/prepare-playable-athlete.mjs`: geração de `assets/athlete-gameplay.json` a partir da fonte completa.

Após alterar o código, execute `npm run build` para atualizar `dist/`. A preparação das malhas é feita com `npm run assets:gameplay`; não exige internet.

Os mapas PBR antigos foram movidos de `public/` para `assets/source/turf-optimized/`, e não entram na versão distribuída. As fontes dos recursos e o histórico gráfico continuam no projeto, sem serem instanciados pelo jogo atual.

Foi gerada a compilação. Não foi realizada uma rodada final de testes no navegador ou uma medição de desempenho; não há promessa de FPS sem essa medição.

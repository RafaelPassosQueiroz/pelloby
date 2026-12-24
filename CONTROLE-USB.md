# Controle Android por USB — versão 2.4.1

O mesmo joystick e os mesmos botões podem ser usados pelo cabo USB. A página do controle continua no navegador do celular e o jogo continua no PC. Nesse modo, a conexão não depende de Wi-Fi ou dados móveis.

## Preparar o celular uma vez

1. No Android, abra **Configurações > Sobre o telefone** e encontre **Número da versão/compilação**. Em alguns aparelhos, fica dentro de **Informações do software**. Toque sete vezes para liberar as **Opções do desenvolvedor**.
2. Abra **Opções do desenvolvedor** e habilite **Depuração USB**.
3. Conecte o aparelho ao PC com um **cabo que transfira dados**. Mantenha o celular desbloqueado. Se necessário, escolha **Transferência de arquivos** nas opções USB.
4. Quando aparecer **Permitir depuração USB?**, aceite a autorização desse computador na tela do celular. Essa confirmação pertence ao Android e precisa ser feita no próprio aparelho.

O computador atual já tem o ADB em `AppData/Local/Android/Sdk/platform-tools/adb.exe`. O inicializador procura automaticamente esse caminho, `ANDROID_HOME`, `ANDROID_SDK_ROOT`, `FUTEBOL_ADB` e o PATH. Não é necessário instalar um aplicativo de controle no celular ou baixar outra cópia do SDK neste PC.

Referência oficial para [Opções do desenvolvedor](https://developer.android.com/studio/debug/dev-options) e [conexão de um aparelho Android por USB](https://developer.android.com/studio/run/device).

## Abrir o jogo

Dê dois cliques em **Jogar com celular USB.cmd** na pasta do projeto. Ou use:

```sh
npm run controller:usb -- --open
```

O jogo abre no computador em **http://127.0.0.1:4176/?controle=1**. O inicializador aguarda um Android autorizado, configura o encaminhamento por USB e abre automaticamente o controle no Chrome do celular. Se o Chrome não estiver disponível, tenta o navegador padrão. Coloque o celular na horizontal. Use os mesmos comandos descritos em [CONTROLE-CELULAR.md](CONTROLE-CELULAR.md).

Mantenha o cabo conectado e o terminal aberto. Na primeira tela, escolha **1 jogador** para enfrentar a IA ou **2 jogadores** para conectar dois celulares, cada um com seu controle. O terminal informa se está aguardando um aparelho, uma autorização, ou se a conexão está pronta. Para ouvir o jogo, clique uma vez em **Ativar áudio do jogo** no computador.

O `127.0.0.1` no celular funciona **nesse modo específico** porque a porta é encaminhada pelo ADB. No modo Wi-Fi, use o endereço de rede que aparece no QR Code.

Se fechar ou desconectar o controle, a partida pausa. Ao reconectar o cabo, o inicializador recupera o encaminhamento e reabre o controle quando necessário; use **Continuar** para retomar a partida.

Se a porta USB estiver ocupada, feche a janela anterior ou execute:

```sh
npm run controller:usb -- --open --port 4177
```

## Se o Android não aparecer

- **Aguardando aparelho:** confira o cabo de dados, a porta USB, a depuração USB e a opção de transferência de arquivos. Um cabo que apenas carrega não é suficiente.
- **Aguardando autorização:** desbloqueie o aparelho e aceite a mensagem de depuração USB. O programa não consegue aceitar essa confirmação por você.
- **Offline:** desconecte e reconecte o cabo.
- **Dois jogadores:** conecte e autorize os dois celulares. Cada aparelho abre o link do seu próprio jogador.
- **Sem reconhecimento no Windows:** alguns fabricantes exigem um driver USB. Use o [driver oficial do fabricante](https://developer.android.com/studio/run/oem-usb); a instalação pode exigir permissão do administrador do PC.
- **ADB não encontrado em outro computador:** instale o [Android SDK Platform-Tools oficial](https://developer.android.com/tools/releases/platform-tools) ou informe o caminho de `adb.exe` na variável `FUTEBOL_ADB`.

## Implementação

`scripts/controller-usb.mjs` usa o ADB instalado. Ele seleciona o transporte USB (`-d`), aplica `adb reverse tcp:4176 tcp:4176` e solicita ao Android a abertura do link local do controle. O encaminhamento `reverse` é descrito no [manual oficial do ADB](https://android.googlesource.com/platform/packages/modules/adb/+/refs/heads/main/docs/user/adb.1.md).

O servidor desse modo atende somente `127.0.0.1`. Ao encerrar normalmente com Ctrl+C, o programa remove apenas o encaminhamento da sua porta. Ele não instala APKs, altera o firewall, habilita depuração pela rede, reinicia o ADB global ou modifica a simulação e os gráficos do jogo.

Os testes de integração verificam a seleção USB, os comandos de encaminhamento, a abertura do link, as mensagens de erro e o servidor restrito a localhost. O funcionamento físico ainda depende do cabo, do driver e da autorização no seu Android.

# Arcane Session

## Avisos de atualização

A extensão consulta a última release estável do repositório público [Arcane Session](https://github.com/gabrielmazz/Arcane-Session/releases) ao iniciar e aproximadamente a cada seis horas. O painel mostra a versão instalada, tem o botão **Buscar atualização** e oferece **Ver release** se houver uma versão mais recente. O ícone da extensão sinaliza a novidade com **UP**. A consulta não usa conta nem token.

Para publicar uma atualização, aumente a versão em `extension/manifest.json`, empacote a pasta `extension` em ZIP e publique uma **GitHub Release estável**, com a tag exatamente igual à versão com prefixo `v` (por exemplo, `v0.12.4`). Anexe o ZIP à release para facilitar a instalação. Um push sem release não gera aviso.

Instalações feitas com **Carregar sem compactação** não se atualizam sozinhas. Quem receber o aviso deve extrair os arquivos no diretório da extensão, preservando o caminho, e clicar em **Recarregar** na página de extensões do navegador. A extensão não baixa nem executa código remoto.

## Barra compacta e janela proporcional (0.12.2)

No miniplayer próprio, a barra cresce com a largura da janela. Em reprodução, ela recolhe ao ficar fora dos controles por um instante e some ao sair da janela. Para chamar os controles de volta, passe o mouse na parte inferior, clique no vídeo ou use Tab.

O ícone do retângulo com seta diagonal deixa o tamanho proporcional ligado por padrão e guarda a escolha. Arraste a alça no canto inferior direito **de dentro do vídeo**; o ajuste é aplicado ao soltar. Um clique na alça aumenta e Shift + clique diminui. Ao religar a opção, a janela volta à proporção atual do vídeo. Arrastar a borda nativa do Chrome continua livre; não há recorte nem esticamento para disfarçar barras pretas.

Extensão Manifest V3 para testar uma janela de vídeo sempre visível, com as legendas do player. Roda localmente, sem dependências de compilação, sem servidor e sem enviar o texto das legendas. Os três adaptadores são heurísticos; a presença do adaptador não garante compatibilidade com qualquer título ou versão do site.

## Compatibilidade de navegadores

| Navegador | Como instalar | Miniplayer |
| --- | --- | --- |
| Chrome, Edge e outros Chromium com Document PiP | Carregue a pasta `extension` no gerenciador de extensões | Janela flutuante com os controles e as legendas do Arcane Session, quando o site permite |
| Opera / Opera GX e outros Chromium sem Document PiP | Abra `opera://extensions`, ative o modo de desenvolvedor e carregue a pasta `extension` | **Miniplayer** abre o modo dentro da aba, com play/pausa e legendas. **Janela nativa** no menu rápido pede o PiP do navegador, quando disponível |
| Firefox desktop | Rode `node scripts/build-firefox.cjs firefox-build` (o diretório precisa ser novo). Em `about:debugging#/runtime/this-firefox`, use **Carregar extensão temporária** e selecione `firefox-build/manifest.json`. Reinstale depois de reiniciar o Firefox | Modo dentro da aba; para flutuar sobre outras abas ou aplicativos, use o botão PiP do próprio Firefox |
| Safari e navegadores móveis | Sem pacote ou validação nesta versão | Não suportados nesta entrega |

No Firefox, confira em **Extensões → Arcane Session → Permissões** se o acesso aos sites desejados está habilitado. No vídeo, ative as legendas do site e use **Arcane Session → Miniplayer** ou passe o mouse sobre o botão da extensão para abrir o menu rápido. O modo dentro da aba não aparece sobre outras abas ou aplicativos. A janela nativa é do navegador: não recebe o chat, os controles nem as legendas personalizadas do Arcane Session. Quando o navegador não expõe um comando para abri-la, procure o botão de vídeo flutuante sobre o player. A extensão não força PiP quando o site o desativa e não contorna DRM.

### Testes

Rode `node --test tests/*.test.cjs`. Ao validar em um navegador novo, teste primeiro com um vídeo sem DRM e legendas habilitadas: abra o miniplayer, troque a legenda e feche para confirmar que o vídeo volta ao lugar original sem perder a posição. Teste os serviços de streaming individualmente.

### Créditos

Desenvolvido por Gabriel Mazzuco, com contribuições do OpenAI Codex.


## Como funciona

- `extension/captions.js`: adaptadores para texto visível de cada site + fallback para faixas nativas WebVTT selecionadas.
- `extension/player.js`: abre uma janela Document Picture-in-Picture após um clique, move o elemento original de vídeo, sincroniza as legendas e devolve o elemento ao fechar.
- Controles: reprodução/pausa, ±5 s, CC local e tamanho da legenda. CC local não liga legendas na origem.
- A extensão não captura o vídeo, não extrai faixas protegidas e não contorna DRM. Se um serviço bloquear, pintar as legendas em canvas sem expor texto, ou embutir o player em um frame separado, esse título pode não funcionar. Experimente numa aba normal, recarregue a página se o player parar e diga qual site e qual sintoma apareceu.
- Suporte limita-se por enquanto a YouTube, Prime Video (incluindo páginas /gp/video da Amazon BR/EUA) e Crunchyroll. Não há tradução ou geração de legendas nesta versão.

## Testar o código

`node --test tests/captions.test.cjs` (Node.js 18+). Os testes simulam a leitura de legendas dos três tipos de player; não substituem o teste nos serviços reais, com vídeos e contas reais.


## Controles atualizados · 0.2

Em reprodução, os controles somem após cerca de dois segundos sem interação. Mova o mouse ou clique na janela para trazê-los de volta. Na pausa, eles ficam visíveis; quem navega pelo teclado pode usar Tab e os atalhos habituais. Use o ícone de quatro cantos ou F para alternar o modo cinema, que esconde os controles da extensão imediatamente. A barra superior com o domínio pertence ao Chrome e não pode ser removida por este modo. Em chrome://extensions, recarregue a extensão e atualize a aba do vídeo após atualizar o código.


## Captura PNG · 0.3

Clique na câmera ou pressione P com foco no miniplayer. O quadro é desenhado já no clique, mesmo durante reprodução, e a legenda visível acompanha a imagem. Captura apenas o vídeo e a legenda, não outros aplicativos, barras ou telas. O arquivo vai para Downloads (ou para o local escolhido pelo Chrome), com a posição do vídeo no nome. Conteúdo protegido ou bloqueado pelo navegador não é exportado.


## Assistir junto · 0.4

A extensão sincroniza play, pausa, posição e velocidade. O anfitrião controla a sala, que aceita até oito pessoas e encerra quando ele sai. Cada pessoa abre o mesmo vídeo com sua própria conta. O relay recebe apelidos, identificador derivado do vídeo e estado de reprodução; não recebe vídeo, áudio, legendas nem credenciais. Salas ficam na memória, sem gravação em disco.

### Teste local

1. Na pasta `server` do projeto, com Node.js 20+, rode `npm install` e `npm start`. No padrão só escuta no próprio computador e não altera o firewall.
2. Recarregue a extensão em `chrome://extensions` e atualize as abas. Em duas abas ou perfis do mesmo computador, abra o mesmo vídeo e dê play (comece com YouTube sem anúncios). Clique em **Sala** na página ou no ícone de pessoas no miniplayer. Mantenha `ws://127.0.0.1:8787/salas`.
3. Crie uma sala numa aba e entre com o código na outra. Pause e pule trechos pelo anfitrião. Se o Chrome impedir a reprodução automática, o convidado clica em **Sincronizar**. Fechar o miniplayer não encerra a sala; sair ou fechar a aba do anfitrião encerra.
4. Ao trocar de vídeo, crie outra sala. Ao perder conexão, entre novamente. Anúncios e buffering podem causar diferenças; não é sincronização quadro a quadro.

### Para outro computador

Os dois precisam apontar para o mesmo **wss://seu-servidor/salas** e usar a mesma versão. Hospede este relay Node atrás de HTTPS/WSS com suporte a WebSocket, repasse /salas e use /health para a saúde. Não exponha ws:// sem TLS à internet. PORT e PIP_HOST configuram a escuta; prefira loopback atrás de proxy local. PIP_ORIGINS aceita origens de extensão dos dois usuários, separadas por vírgulas, se quiser limitar. O código é o convite; não o publique. Nenhum servidor público foi implantado nesta atualização.

Testes de rede local: `npm test` em server. Ainda valide no Chrome, especialmente em Prime Video e Crunchyroll, que podem limitar operações do player ou exibir anúncios diferentes.


## Hospedar no PC e controle de volume · 0.4.1

O anfitrião pode dar dois cliques em `Iniciar-Salas.cmd` e deixar o terminal aberto: o servidor roda apenas em 127.0.0.1:8787, sem alteração de firewall. Para convidados de fora, é preciso configurar um endereço WSS acessível aos convidados (por exemplo um proxy HTTPS privado como Tailscale Serve na rede dos participantes). Fechar o terminal encerra o servidor. O botão Criar sala ainda não inicia processos no Windows sozinho.

Clique no ícone de som para abrir o controle deslizante e o botão de silenciar. No miniplayer, ↑/↓ alteram em passos de 5%, e M alterna o mudo. Cada pessoa ajusta seu próprio volume, inclusive em sala.


## Barra de tempo · 0.4.2

Clique em um ponto ou arraste a barra da janela flutuante: o horário é pré-visualizado e a posição é aplicada ao soltar. Ela exibe o tempo atual e o total, acompanha a reprodução e some com os demais controles. Na sala, somente o anfitrião pode navegar; convidados acompanham a posição dele.


## Painel Legenda PiP - 0.5

O botao Legenda PiP e o icone de pessoas abrem o drawer Player / Sala / Chat / Perfil. Escolha um avatar e salve um apelido no Chrome; ambos aparecem na sala. Mensagens ficam em memoria na sala ate seu encerramento. Reinicie Iniciar-Salas.cmd e recarregue a extensao em ambos os navegadores. Nenhum servidor publico foi aberto.


## Arcane Session

## Avisos de atualização

A extensão consulta a última release estável do repositório público [Arcane Session](https://github.com/gabrielmazz/Arcane-Session/releases) ao iniciar e aproximadamente a cada seis horas. O painel mostra a versão instalada, tem o botão **Buscar atualização** e oferece **Ver release** se houver uma versão mais recente. O ícone da extensão sinaliza a novidade com **UP**. A consulta não usa conta nem token.

Para publicar uma atualização, aumente a versão em `extension/manifest.json`, empacote a pasta `extension` em ZIP e publique uma **GitHub Release estável**, com a tag exatamente igual à versão com prefixo `v` (por exemplo, `v0.12.4`). Anexe o ZIP à release para facilitar a instalação. Um push sem release não gera aviso.

Instalações feitas com **Carregar sem compactação** não se atualizam sozinhas. Quem receber o aviso deve extrair os arquivos no diretório da extensão, preservando o caminho, e clicar em **Recarregar** na página de extensões do navegador. A extensão não baixa nem executa código remoto.

## Barra compacta e janela proporcional (0.12.2)

No miniplayer próprio, a barra cresce com a largura da janela. Em reprodução, ela recolhe ao ficar fora dos controles por um instante e some ao sair da janela. Para chamar os controles de volta, passe o mouse na parte inferior, clique no vídeo ou use Tab.

O ícone do retângulo com seta diagonal deixa o tamanho proporcional ligado por padrão e guarda a escolha. Arraste a alça no canto inferior direito **de dentro do vídeo**; o ajuste é aplicado ao soltar. Um clique na alça aumenta e Shift + clique diminui. Ao religar a opção, a janela volta à proporção atual do vídeo. Arrastar a borda nativa do Chrome continua livre; não há recorte nem esticamento para disfarçar barras pretas. 0.6

O projeto passa a usar o nome Arcane Session. O drawer tem somente o nome da extensao no topo e a LogoProjects no rodape. Grimoire Crew acrescenta oito avatares detalhados; a galeria tem 37. A pasta existente LegendaPiP e os perfis foram mantidos.

## Arcane Session

## Avisos de atualização

A extensão consulta a última release estável do repositório público [Arcane Session](https://github.com/gabrielmazz/Arcane-Session/releases) ao iniciar e aproximadamente a cada seis horas. O painel mostra a versão instalada, tem o botão **Buscar atualização** e oferece **Ver release** se houver uma versão mais recente. O ícone da extensão sinaliza a novidade com **UP**. A consulta não usa conta nem token.

Para publicar uma atualização, aumente a versão em `extension/manifest.json`, empacote a pasta `extension` em ZIP e publique uma **GitHub Release estável**, com a tag exatamente igual à versão com prefixo `v` (por exemplo, `v0.12.4`). Anexe o ZIP à release para facilitar a instalação. Um push sem release não gera aviso.

Instalações feitas com **Carregar sem compactação** não se atualizam sozinhas. Quem receber o aviso deve extrair os arquivos no diretório da extensão, preservando o caminho, e clicar em **Recarregar** na página de extensões do navegador. A extensão não baixa nem executa código remoto.

## Barra compacta e janela proporcional (0.12.2)

No miniplayer próprio, a barra cresce com a largura da janela. Em reprodução, ela recolhe ao ficar fora dos controles por um instante e some ao sair da janela. Para chamar os controles de volta, passe o mouse na parte inferior, clique no vídeo ou use Tab.

O ícone do retângulo com seta diagonal deixa o tamanho proporcional ligado por padrão e guarda a escolha. Arraste a alça no canto inferior direito **de dentro do vídeo**; o ajuste é aplicado ao soltar. Um clique na alça aumenta e Shift + clique diminui. Ao religar a opção, a janela volta à proporção atual do vídeo. Arrastar a borda nativa do Chrome continua livre; não há recorte nem esticamento para disfarçar barras pretas. 0.8
- Passe o mouse no botao Arcane Session para abrir o miniplayer sem abrir o painel. LogoProjects maior e centralizada no rodape.
- Galeria com 17 personagens detalhados. Se um avatar retirado estava salvo, o Fantasma Cinefilo aparece e o apelido continua salvo.
- Copiar convite abre o titulo, preenche a sala e pede que o convidado confira o endereco e clique Entrar. Fora do mesmo PC, e necessario WSS comum e acessivel; nada foi publicado.
- Queda de rede: a mesma aba tenta voltar a vaga por 30 segundos. Recarregar a pagina nao preserva a vaga. O anfitriao pode pausar enquanto alguem carrega; a retomada fica manual.
- Player > Estudo e marcadores: repetir ultima fala, guardar trecho com horario, marcar e compartilhar cena. Segunda legenda exige faixa nativa exposta pelo player. O tempo da fala e aproximado. O projeto guarda volume, tamanho da legenda e da janela por servico; a posicao da janela e do Chrome.
- Reinicie Iniciar-Salas.cmd e recarregue a extensao nos dois lados. Para teste em um PC, use anfitriao no miniplayer e convidado com drawer na pagina normal; para duas janelas flutuantes simultaneas, teste em dois PCs.
## Arcane Session

## Avisos de atualização

A extensão consulta a última release estável do repositório público [Arcane Session](https://github.com/gabrielmazz/Arcane-Session/releases) ao iniciar e aproximadamente a cada seis horas. O painel mostra a versão instalada, tem o botão **Buscar atualização** e oferece **Ver release** se houver uma versão mais recente. O ícone da extensão sinaliza a novidade com **UP**. A consulta não usa conta nem token.

Para publicar uma atualização, aumente a versão em `extension/manifest.json`, empacote a pasta `extension` em ZIP e publique uma **GitHub Release estável**, com a tag exatamente igual à versão com prefixo `v` (por exemplo, `v0.12.4`). Anexe o ZIP à release para facilitar a instalação. Um push sem release não gera aviso.

Instalações feitas com **Carregar sem compactação** não se atualizam sozinhas. Quem receber o aviso deve extrair os arquivos no diretório da extensão, preservando o caminho, e clicar em **Recarregar** na página de extensões do navegador. A extensão não baixa nem executa código remoto.

## Barra compacta e janela proporcional (0.12.2)

No miniplayer próprio, a barra cresce com a largura da janela. Em reprodução, ela recolhe ao ficar fora dos controles por um instante e some ao sair da janela. Para chamar os controles de volta, passe o mouse na parte inferior, clique no vídeo ou use Tab.

O ícone do retângulo com seta diagonal deixa o tamanho proporcional ligado por padrão e guarda a escolha. Arraste a alça no canto inferior direito **de dentro do vídeo**; o ajuste é aplicado ao soltar. Um clique na alça aumenta e Shift + clique diminui. Ao religar a opção, a janela volta à proporção atual do vídeo. Arrastar a borda nativa do Chrome continua livre; não há recorte nem esticamento para disfarçar barras pretas. 0.9
- Clique sobre o video no miniplayer para reproduzir/pausar. Em sala, somente o anfitriao controla a reproducao.
- Sala local: conecte dois dispositivos a mesma rede, abra o mesmo titulo nos dois, e de play. O anfitriao gera um convite no painel Sala. O convidado cola esse convite em Tenho um convite local, copia a resposta e devolve ao anfitriao. O anfitriao cola a resposta e clica Conectar convidado. Cada pessoa usa o proprio video, sem retransmissao.
- O modo direto usa WebRTC sem servidor de salas, STUN ou TURN. Compartilhe os codigos somente com o convidado: podem incluir dados tecnicos da rede local. Nao funciona garantidamente em redes separadas, Wi-Fi com isolamento ou redes que bloqueiam a conexao. Primeira versao para duas pessoas. Sala remota pelo servidor continua opcional.
## Arcane Session

## Avisos de atualização

A extensão consulta a última release estável do repositório público [Arcane Session](https://github.com/gabrielmazz/Arcane-Session/releases) ao iniciar e aproximadamente a cada seis horas. O painel mostra a versão instalada, tem o botão **Buscar atualização** e oferece **Ver release** se houver uma versão mais recente. O ícone da extensão sinaliza a novidade com **UP**. A consulta não usa conta nem token.

Para publicar uma atualização, aumente a versão em `extension/manifest.json`, empacote a pasta `extension` em ZIP e publique uma **GitHub Release estável**, com a tag exatamente igual à versão com prefixo `v` (por exemplo, `v0.12.4`). Anexe o ZIP à release para facilitar a instalação. Um push sem release não gera aviso.

Instalações feitas com **Carregar sem compactação** não se atualizam sozinhas. Quem receber o aviso deve extrair os arquivos no diretório da extensão, preservando o caminho, e clicar em **Recarregar** na página de extensões do navegador. A extensão não baixa nem executa código remoto.

## Barra compacta e janela proporcional (0.12.2)

No miniplayer próprio, a barra cresce com a largura da janela. Em reprodução, ela recolhe ao ficar fora dos controles por um instante e some ao sair da janela. Para chamar os controles de volta, passe o mouse na parte inferior, clique no vídeo ou use Tab.

O ícone do retângulo com seta diagonal deixa o tamanho proporcional ligado por padrão e guarda a escolha. Arraste a alça no canto inferior direito **de dentro do vídeo**; o ajuste é aplicado ao soltar. Um clique na alça aumenta e Shift + clique diminui. Ao religar a opção, a janela volta à proporção atual do vídeo. Arrastar a borda nativa do Chrome continua livre; não há recorte nem esticamento para disfarçar barras pretas. 0.10
- Sala remota e o fluxo principal. Cada pessoa usa a propria conta e o mesmo titulo. Para outras redes, ainda precisa de um servidor WSS acessivel a todos.
- Na sala remota, Todos controlam (padrao) permite play, pausa e buscar pelo Arcane Session. O anfitriao pode selecionar So o anfitriao ou Votacao para pausar. Na votacao, a maioria dos presentes online precisa aprovar em 20 segundos; o anfitriao ainda pode pausar e retomar diretamente. Sala local continua separada.
- A legenda fica acima dos controles com espaco e volta para baixo quando eles somem. Player > Aparencia da legenda personaliza fonte, tamanho, cores, opacidade e sombra por site. O fundo das linhas e um unico bloco.
- Volume > Reforco pode chegar a 200% em video compativel, desligado ao abrir e individual. O recurso nao tenta capturar midia protegida. Aumente aos poucos.
- Reinicie Iniciar-Salas.cmd e recarregue a extensao em todos os navegadores da sala.
## Salas e perfil · 0.11

- Em **Sala**, use **Criar sala** ou **Entrar com convite ou código**. Um link de convite preenche o código e usa o servidor da sala sem substituir a preferência salva.
- Abra **Configurar servidor** para salvar o WSS compartilhado ou usar o servidor deste PC com `Iniciar-Salas.cmd`. **Na mesma rede** é o modo direto para duas pessoas no mesmo Wi-Fi. Nenhum servidor público vem configurado.
- O apelido é salvo ao confirmar a edição (Enter, sair do campo ou **Salvar perfil**); o avatar, ao selecionar. São preferências locais deste navegador.
- Reações aparecem brevemente no canto inferior esquerdo do vídeo, com uma por vez e suporte à preferência de movimento reduzido.

## Compatibilidade e chat rápido · 0.12

| Serviço | Integração disponível | Validação desta versão |
| --- | --- | --- |
| YouTube, Prime Video, Crunchyroll | Miniplayer, adaptadores de legenda e salas existentes | Testes automatizados; sem reteste de reprodução autenticada nesta versão |
| Netflix, HBO Max (incluindo Max) e Disney+ | Ativação automática, legendas visíveis ou WebVTT quando expostas, convite e identificação de episódio | Testes com dados simulados; ainda falta testar títulos reais por serviço e por navegador |
| Outros sites | Clique no ícone Arcane Session na barra do navegador para ativar apenas a aba atual. Requer vídeo HTML5 acessível no documento principal | Experimental; sem salas e sem adaptador específico |

Se o navegador não disponibilizar a janela com controles personalizados, o miniplayer nativo pode ser usado quando permitido pelo player. Ele não carrega a legenda personalizada ou o chat. O Arcane Session não contorna bloqueios do serviço, do navegador ou DRM.

Em uma sala, use **Chat** na aba ou o balão no miniplayer. **T** abre o chat rápido no miniplayer e na tela cheia quando a página mantém o vídeo e os controles dentro de um contêiner acessível. **Enter** envia; **Esc** fecha. O vídeo não é pausado; a janela leve exibe as três mensagens mais recentes. Para o histórico maior, abra o painel da sala.

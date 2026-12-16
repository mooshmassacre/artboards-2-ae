# Artboards 2 AE — plugin 0.1.0 beta

Painel CEP para Photoshop 2026 (27.x), com ícone próprio, opções de conversão e acesso em um clique. Motor de conversão: **1.0.3**. Titular: **@mooshmassacre**.

Esta versão é um painel de desenvolvimento, ainda não assinado e ainda não validado dentro do Photoshop. O motor deriva do JSX 1.0.3 cuja correção foi confirmada pelo autor; a integração CEP exige seu próprio teste. Não é um pacote CCX/UXP nem uma publicação no Adobe Marketplace.

## Instalar no macOS

1. Extraia o ZIP inteiro para uma pasta local. Não mova apenas o JSX.
2. Feche o Photoshop.
3. Abra `Instalar-no-macOS.command` e confirme a instalação no Terminal.
4. Abra o Photoshop e acesse **Janela → Extensões (Legado) → Artboards 2 AE** / **Window → Extensions (Legacy) → Artboards 2 AE**.
5. Encaixe o painel na coluna lateral e use as setas de recolher painéis. O ícone do Artboards 2 AE ficará disponível nessa coluna.

O instalador usa a pasta de extensões do usuário, sem exigir administrador. Habilita `PlayerDebugMode` para CEP 12, permitindo carregar extensões de desenvolvimento sem assinatura. Isso afeta a verificação de assinatura de outras extensões CEP 12 para esse usuário. Um eventual painel anterior é movido para `~/Library/Application Support/Artboards 2 AE/Backups`, fora da pasta ativa de extensões.

Se o macOS impedir a abertura do `.command`, abra o Terminal, digite `bash `, arraste o arquivo para a janela e pressione Enter. Use somente o pacote que você conhece; não é necessário desativar o Gatekeeper ou a segurança do sistema inteiro.

Se não aparecer, confirme que usa Photoshop 27.x, que a pasta instalada contém `CSXS/manifest.xml`, e que a preferência de desenvolvimento foi aplicada. Reinicie o Photoshop; a atualização de preferências do macOS pode exigir encerrar a sessão e entrar novamente. O build é limitado a 27.x intencionalmente: outras versões precisam ser verificadas antes de ampliar compatibilidade.

## Sobre o ícone

O ícone representa artboards virando layers e possui variantes claras, escuras e de alta resolução. Ele pertence ao **painel encaixável**, não à barra de ferramentas de pincel, seleção e recorte à esquerda. A configuração do espaço de trabalho determina em qual coluna o painel fica.

## Converter

Abra o PSD original com artboards. Use o botão de atualizar se trocar de documento e o painel não atualizar automaticamente. Defina as opções e clique em **Converter artboards**.

A conversão trabalha numa cópia, preserva texto editável e cria grupos alinhados à origem da primeira artboard na ordem do painel Layers. Os grupos ficam sobrepostos. Artboards maiores não são reduzidas para caber no quadro.

O Photoshop mostra o progresso e, se solicitado, a escolha de destino do PSD. Cancelar apenas a escolha de destino mantém a cópia convertida aberta, ainda não salva. Falhas aparecem no painel com diagnóstico copiável. Não feche o painel durante uma conversão.

No After Effects, importe como **Composition – Retain Layer Sizes**.

## Remover

Feche o Photoshop e remova somente a pasta `studio.mooshmassacre.artboards2ae` em `~/Library/Application Support/Adobe/CEP/extensions`. Se não utiliza outras extensões de desenvolvimento CEP 12, restaure a preferência anterior registrada no arquivo `.previous-debug-mode` da pasta instalada: para `unset`, use `defaults delete com.adobe.CSXS.12 PlayerDebugMode`; para um valor anterior, restaure esse valor. Guarde essa informação antes de remover a pasta. Não altere a preferência se outras extensões dependem dela sem verificar o impacto.

## Desenvolvimento e distribuição

O código-fonte do painel está em `plugin/` no repositório. `python3 tools/build-plugin.py` gera o motor adaptado, os ícones e o pacote em `outputs/`. O arquivo ENGINE-PROVENANCE.json registra o hash do JSX de origem. A adaptação troca somente entrada/opções e mensagens de saída; as funções de geometria e conversão permanecem iguais.

Para distribuição normal sem habilitar modo de desenvolvimento, falta preparar e testar um ZXP assinado. Este ZIP não é um instalador assinado. O plugin não habilita servidor remoto, não usa Node.js no painel e não envia documentos nem dados financeiros para serviços externos.

Licença proprietária em LICENSE.md: créditos a @mooshmassacre, uso/adaptação interna e royalties comerciais conforme o texto completo. Atendimento: gustavo@mooshmassacre.studio.

Referências: [Adobe CEP](https://github.com/Adobe-CEP/CEP-Resources) e [CEP 12 Cookbook](https://github.com/Adobe-CEP/CEP-Resources/blob/master/CEP_12.x/Documentation/CEP%2012%20HTML%20Extension%20Cookbook.md).

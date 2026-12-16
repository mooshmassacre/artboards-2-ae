#!/bin/bash
set -euo pipefail
A2AE_SOURCE="$(cd -- "$(dirname -- "$0")" && pwd)"
A2AE_PARENT="$HOME/Library/Application Support/Adobe/CEP/extensions"
A2AE_TARGET="$A2AE_PARENT/studio.mooshmassacre.artboards2ae"
A2AE_BACKUPS="$HOME/Library/Application Support/Artboards 2 AE/Backups"
printf '%s\n' 'Artboards 2 AE — instalação beta para Photoshop 2026' ''
printf '%s\n' 'Feche o Photoshop antes de continuar.' 'Este instalador copia o painel para sua pasta de extensões Adobe.' 'Também habilita extensões CEP 12 sem assinatura (PlayerDebugMode).' 'Essa preferência vale para outras extensões CEP 12 deste usuário.' ''
read -r -p 'Instalar e habilitar esse modo de desenvolvimento? [s/N] ' A2AE_ANSWER
case "$A2AE_ANSWER" in s|S|sim|SIM) ;; *) printf '%s\n' 'Instalação cancelada.'; exit 0;; esac
if [ ! -f "$A2AE_SOURCE/CSXS/manifest.xml" ] || [ ! -f "$A2AE_SOURCE/host/engine.jsx" ]; then
  printf '%s\n' 'Pacote incompleto. Extraia o ZIP inteiro antes de instalar.'; exit 1
fi
if [ -L "$A2AE_TARGET" ]; then printf '%s\n' 'O destino é um link simbólico. Instalação interrompida.'; exit 1; fi
mkdir -p "$A2AE_PARENT"
if [ -e "$A2AE_TARGET" ]; then
  mkdir -p "$A2AE_BACKUPS"
  mv "$A2AE_TARGET" "$A2AE_BACKUPS/panel-$(date +%Y%m%d-%H%M%S)-$$"
fi
A2AE_PREVIOUS="$(defaults read com.adobe.CSXS.12 PlayerDebugMode 2>/dev/null || true)"
/usr/bin/ditto "$A2AE_SOURCE" "$A2AE_TARGET"
printf '%s\n' "${A2AE_PREVIOUS:-unset}" > "$A2AE_TARGET/.previous-debug-mode"
defaults write com.adobe.CSXS.12 PlayerDebugMode -string 1
printf '\n%s\n' 'Instalado. Abra o Photoshop.' 'Vá a Janela → Extensões (Legado) → Artboards 2 AE.' 'Encaixe o painel na lateral e recolha a coluna para exibir o ícone.' 'Se a extensão não aparecer, consulte LEIA-ME-PLUGIN.md.'
read -r -p 'Pressione Enter para fechar. ' A2AE_DONE

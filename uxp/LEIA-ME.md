# Artboards 2 AE — plugin UXP 2.0.0 (beta)

Converte as artboards de um PSD em grupos alinhados, prontos para importar no After Effects.

## Instalar (Mac)

1. Feche o Photoshop e abra **Instalar Artboards 2 AE**.
2. O instalador detecta as versões do Photoshop e deixa todas marcadas. Desmarque as que não quiser.
3. Clique em **Instalar**, abra o Photoshop e vá em **Plugins → Artboards 2 AE**.

Abrir o instalador de novo permite reinstalar, trocar de versões ou remover: desmarque e confirme.
Requer o Creative Cloud, macOS 12 ou mais novo e Photoshop 27 ou mais novo.

O app ainda não é assinado com Apple Developer ID. Em outro Mac, o macOS pode bloqueá-lo na primeira
abertura; libere em **Ajustes do Sistema → Privacidade e Segurança**.

### Gerar os pacotes

- `python3 tools/build-installer.py`: instalador (requer Xcode), em `outputs/`.
- `python3 tools/build-uxp.py`: `.ccx` único, que vale para todas as versões compatíveis.

A Adobe registra plugins UXP para o Photoshop em geral, não por versão. O instalador gera uma cópia por
versão marcada, limitada por `minVersion` e `maxVersion`, e usa o agente oficial da Adobe.

## Usar

1. Abra o PSD. O painel mostra as artboards encontradas.
2. Se elas tiverem tamanhos diferentes, escolha o quadro: **Primeira** (a do topo do painel Layers) ou **Maior**.
3. Clique em **Converter cópia** e depois em **Salvar PSD…**.
4. No After Effects, importe como **Composition – Retain Layer Sizes**.

O original não é alterado. Com **Primeira**, o que passa do quadro continua nas layers.

Com **Máscara nos grupos** desligada, o recorte usa só as máscaras das layers e o limite do quadro.

## Como funciona

Cada artboard recebe um marcador de 1 px, usado para alinhar e conferir o grupo, e removido no fim.
Os limites das layers não decidem mais se a conversão deu certo: o Photoshop informa o canvas inteiro
como limite de preenchimentos e ajustes. Diferenças em outras layers viram avisos.

Degradês sem máscara são esticados pelo canvas. O motor adiciona uma máscara do tamanho original para
manter a aparência.

O After Effects ignora máscaras de grupo. Por isso, quando a artboard é menor que o quadro, as layers que
passam dela recebem uma máscara vetorial, que chega ao AE como máscara editável. Degradês nessa situação
viram smart objects, para a máscara não mudar sua escala.

## Limites conhecidos

- Só RGB.
- Máscara aplicada na própria artboard não é mantida; o painel avisa.
- Não testado: efeitos na própria artboard, preenchimento de padrão (Pattern), Photoshop 27.x e Windows.

## Testes

Em `tests/photoshop/`, executados no Photoshop real: `make-fixture.jsx` e `make-extra.jsx` criam os PSDs,
`run-engine.sh first|largest` converte o documento ativo, `export-compare.jsx` exporta antes/depois e
`compare.py` (requer Pillow) compara os pixels.

Licença proprietária: consulte `LICENSE`. Titular: @mooshmassacre.

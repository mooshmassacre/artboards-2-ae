<p align="center">
  <img src="docs/banner.png" alt="Artboards 2 AE — as artboards do Photoshop, prontas para animar no After Effects" width="100%">
</p>

<h1 align="center">Artboards 2 AE</h1>

<p align="center">As artboards do Photoshop, prontas para animar no After Effects.</p>

<p align="center">
  <a href="https://github.com/mooshmassacre/artboards-2-ae/releases"><b>Baixar</b></a>
  ·
  <a href="#usar">Usar</a>
  ·
  <a href="#montar-do-código">Montar</a>
  ·
  <a href="#licença">Licença</a>
</p>

---

Um plugin do Photoshop que transforma cada artboard em um grupo, todos alinhados no mesmo quadro. No After Effects, cada um chega como uma composição, **com as layers separadas**.

- **Tamanhos diferentes** — escolha o quadro da primeira artboard ou da maior
- **Máscaras** preservadas nas layers, nos grupos e nos smart objects
- **Preenchimentos e ajustes** — cor sólida, degradê, curvas, níveis e matiz
- **Recorte limpo** — nada vaza para fora das artboards menores
- **Cor de fundo** de cada artboard mantida
- **Original intacto** — a conversão é feita numa cópia

<p align="center">
  <img src="docs/como-funciona.png" alt="Três artboards de tamanhos diferentes no Photoshop viram três composições alinhadas no After Effects" width="100%">
</p>

## Instalar

### Windows

1. Baixe o `Artboards-2-AE-Windows-<versão>.zip` em [Releases](https://github.com/mooshmassacre/artboards-2-ae/releases) e extraia a pasta inteira.
2. Feche o Photoshop e abra **Instalar Artboards 2 AE**.
3. Clique em **Instalar**.
4. Abra o Photoshop e vá em **Plugins › Artboards 2 AE**.

Se o Windows mostrar o aviso do SmartScreen, clique em **Mais informações › Executar assim mesmo** (o instalador não tem assinatura paga). Para remover, abra o instalador de novo e clique em **Remover**.

Photoshop 27+ · Windows 10 e 11 · requer o Creative Cloud.

### Mac

1. Baixe o `Artboards-2-AE-Instalador-<versão>.zip` em [Releases](https://github.com/mooshmassacre/artboards-2-ae/releases).
2. Feche o Photoshop e abra **Instalar Artboards 2 AE**.
3. Deixe marcadas as versões do Photoshop que quiser e clique em **Instalar**.

Na primeira vez, libere em **Ajustes do Sistema › Privacidade e Segurança › Abrir Mesmo Assim** (o app não tem a assinatura paga da Apple). Para remover, abra o instalador de novo e desmarque a versão.

Photoshop 27+ · macOS 12+ · Apple Silicon e Intel · requer o Creative Cloud.

## Usar

1. No Photoshop, abra o PSD e vá em **Plugins › Artboards 2 AE**.
2. Escolha o tamanho do quadro: **Primeira** ou **Maior**.
3. Clique em **Converter cópia** e depois em **Salvar PSD…**.
4. No After Effects, importe como **Composition – Retain Layer Sizes**.

| Opção | O que faz |
|---|---|
| Recortar nas artboards | Esconde o que passa da borda de cada artboard |
| Máscara nos grupos | Cria também uma máscara em cada grupo. Desligada, os grupos ficam livres e o recorte fica só nas layers |
| Manter cor de fundo | Cria uma layer com a cor de fundo da artboard |
| Desbloquear layers | Solta as travas na cópia |

## Limites

A versão 2.0 é **beta**, testada no Photoshop 2027 (28.0) e no After Effects 2027 no Mac, e no Photoshop 2026 (27.9) e no After Effects 2026 no Windows 11.

- Só documentos RGB.
- Uma máscara aplicada na própria artboard não é mantida; o painel avisa.
- Ainda sem teste: preenchimento de padrão. Efeitos na própria artboard não puderam ser testados: o Photoshop 27.9 não deixa aplicá-los.

Encontrou um erro? Copie o diagnóstico pelo painel e abra uma [issue](https://github.com/mooshmassacre/artboards-2-ae/issues). Revise o texto antes: ele pode citar nomes de layers.

## Montar do código

```bash
git clone https://github.com/mooshmassacre/artboards-2-ae.git
cd artboards-2-ae
python3 tools/build-installer.py
```

O instalador sai em `outputs/` e requer o Xcode. Para Windows, `python tools/build-windows.py` gera o ZIP em `outputs/`; rode no próprio Windows, sem instalar mais nada além do Python. Detalhes técnicos e testes: [uxp/LEIA-ME.md](uxp/LEIA-ME.md).

## Versões anteriores

- [Script JSX 1.0.3](outputs/LEIA-ME.md) — a versão estável anterior, sem painel. Teste com `node tests/validate.cjs`.
- [Painel CEP 0.1.0-beta.1](plugin/LEIA-ME-PLUGIN.md) — descontinuado.

[Histórico completo](CHANGELOG.md)

## Licença

Titular: **@mooshmassacre**. [Licença proprietária restrita](LICENSE); não é open source. O texto completo prevalece sobre este resumo.

- Uso não comercial e adaptações internas permitidos com créditos.
- Uso comercial sujeito a cadastro escrito e pagamento de **10% do lucro de cada trabalho** que utilizar a ferramenta, conforme a licença.
- Lucro definido como receita recebida menos custos diretos elegíveis e comprovados; despesas gerais não são dedutíveis.
- Redistribuição, revenda, sublicenciamento e disponibilização como serviço dependem de autorização escrita.

Crédito obrigatório: **Ferramenta utilizada: Artboards 2 AE — @mooshmassacre. https://github.com/mooshmassacre/artboards-2-ae**

### Uso comercial

Peça o cadastro em **gustavo@mooshmassacre.studio** antes de começar. Sem mensalidade nem taxa de cadastro. Pagamento por **Pix** no Brasil ou **PayPal** no exterior.

- [Processo comercial completo](outputs/comercial/PROCESSO-COMERCIAL.md)
- [Modelos de cadastro, aceite e apuração](outputs/comercial/MODELOS-DE-MENSAGENS.md)
- [Modelo vazio de controle interno](outputs/comercial/REGISTRO-INTERNO-MODELO.md)

---

**English** — Artboards 2 AE is a Photoshop plugin that turns each artboard into a group, aligned to a single frame, so After Effects imports every artboard as its own composition with separate layers. It handles artboards of different sizes, masks, fill and adjustment layers, and always works on a copy. Beta. Download the Mac installer from [Releases](https://github.com/mooshmassacre/artboards-2-ae/releases). Photoshop 27+, macOS 12+. Proprietary license: free for non-commercial use with credit; commercial use requires registration and royalties.

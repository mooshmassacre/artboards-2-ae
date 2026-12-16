# Histórico de versões

## 2.0.1 (beta) — 2026-12-16

- Instalador para Windows (`tools/build-windows.py`): `.exe` com ícone e janela próprios, que instala e remove pelo agente oficial da Adobe, abre o Creative Cloud quando preciso e tenta de novo se ele não responder.
- O painel agora se atualiza quando um documento é fechado ou trocado sem aviso do Photoshop (por exemplo, por script), em vez de continuar mostrando um documento que já foi fechado.
- Testado no Windows 11 com Photoshop 27.9 e After Effects 26.3: painel, conversão, salvar PSD, comparação de pixels e importação no AE.

## 2.0.0 (beta) — 2026-12-16

- Novo plugin UXP para Photoshop, com painel próprio e motor reescrito.
- Converte artboards de tamanhos diferentes, layers com máscara, preenchimentos de cor e degradê e camadas de ajuste.
- Recorta por máscara vetorial o que passa de artboards menores que o quadro, para não vazar no After Effects.
- Opção de criar ou não máscara nos grupos, mantendo o recorte nas layers.
- Instalador para Mac que detecta as versões do Photoshop e instala ou remove em cada uma.
- Nova identidade: ícone, painel e documentação.
- Testado no Photoshop 28.0 e no After Effects 2027 com PSDs de teste.

## 1.0.3 — 2026-09-24

- Corrige aninhamento automático de grupos durante a dissolução das artboards, que causava deslocamento duplicado de conteúdo.
- Desativa autoNestEnabled, autoPositionEnabled e autoExpandEnabled na cópia antes da conversão.
- Verifica hierarquia após cada conversão e posições após cada movimento.
- Move grupos pelo ID com a ação nativa Move e inclui diagnóstico copiável em caso de falha.
- 24 testes automatizados aprovados. Correção da candidata rc.3 confirmada pelo autor no PSD problemático, diagnosticado no Photoshop 27.10.0.

## 1.0.2 — 2026-09-24

- Corrige grupos fora do quadro: todas as artboards agora são alinhadas pela origem ao canvas da primeira, mantendo as coordenadas internas das layers.
- Fundos e máscaras de recorte acompanham o novo posicionamento.
- Grupos ficam sobrepostos, sem escala; grupos opacos superiores podem cobrir os inferiores.
- Testes de regressão para múltiplas artboards e origens negativas.
- Validação manual bem-sucedida no Photoshop e After Effects confirmada por @mooshmassacre em 24/09/2026, para o fluxo testado; versões dos aplicativos e detalhes do PSD não informados.

## 1.0.1 — 2026-09-23

- Primeira distribuição empacotada com a licença proprietária e o guia.
- Inclui processo comercial e modelos de cadastro e apuração.
- Sem mudanças na lógica de conversão; validação no Photoshop e After Effects ainda pendente.

## Processo comercial — 2026-09-23

- Canal oficial gustavo@mooshmassacre.studio; Pix em BRL e PayPal internacional.
- Fluxo de cadastro, aceite, ativação, apuração e confirmação de pagamento.
- Modelos vazios de mensagens e registro interno; dados preenchidos fora do Git.

## Licenciamento — 2026-09-23

- Licença proprietária restrita em nome de @mooshmassacre.
- Créditos obrigatórios, adaptações internas e royalties de 10% do lucro por trabalho comercial.
- Código funcional permanece na versão 1.0.0; a tag histórica não foi alterada.

## 1.0.0 — 2026-09-23

Primeira versão oficial do Artboards 2 AE.

- Conversão de artboards em grupos numa cópia do documento.
- Canvas final definido pela primeira artboard no painel Layers.
- Preservação da hierarquia e verificação de coordenadas.
- Opções de máscaras de recorte, fundos editáveis e desbloqueio.
- Interface ScriptUI em português e salvamento em novo PSD.
- Tratamento de erros e verificações automatizadas de lógica.

Validação no aplicativo Photoshop e na importação pelo After Effects pendente.

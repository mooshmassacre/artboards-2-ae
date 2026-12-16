# Artboards 2 AE — 1.0.4-rc.8

Autor: @mooshmassacre. Consulte LICENSE.md.

Candidata para o erro reportado na camada de texto “TEXTO DE EXEMPLO”: esperado [280, 293, 998, 475], obtido [279, 293, 998, 474], após o recorte final.

A diferença de até 1 px por borda após o recorte só pode ser aceita se o texto estiver sem máscaras, sua âncora acompanhar a translação esperada (tolerância existente de 0,05 px), a parte linear da transformação permanecer igual e o descritor de conteúdo/estilos/forma do texto permanecer igual. A posição percentual é convertida para pixels usando as dimensões antes e depois do recorte. Texto de parágrafo, estilos, caminhos e warp são conservados na comparação; os limites calculados de glifos são conferidos separadamente. Dados indisponíveis mantêm a checagem rigorosa.

Somente o recorte final usa esta confirmação adicional. A movimentação dos grupos mantém as verificações originais. Inclui também as correções anteriores para preenchimentos, Hue/Saturation e a comparação de warp da rc.7.

Execute pelo Photoshop: Arquivo > Scripts > Procurar. O script trabalha numa cópia. Confira visualmente a cópia e a importação no After Effects antes de usar o resultado. O texto permanece editável.

Validação: sintaxe, 24 testes de regressão e testes específicos de texto com APIs simuladas passaram. Testes verificam o caso reportado, mudança de dimensão do canvas, deslocamento real, escala, conteúdo, estilos, caixa de parágrafo, máscaras e metadados indisponíveis. Ainda não validado dentro do Photoshop com este PSD. Se interromper, envie o diagnóstico completo; a seção “Diagnóstico de texto” informa as verificações que não puderam ser confirmadas.

A versão estável e o plugin não foram publicados ou atualizados por esta entrega.

Referência para campos de texto e unidades percentuais: https://github.com/adobe-photoshop/generator-core/wiki/JSON-event-format/13065b4550a3685366f26600302d3d877477fcd9

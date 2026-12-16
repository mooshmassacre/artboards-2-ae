#target photoshop
/* Artboards 2 AE — v1.0.4-rc.9
   Copyright (c) 2026 @mooshmassacre. Direitos reservados conforme lei aplicavel.
   Licenca proprietaria restrita: consulte LICENSE.md antes de usar ou adaptar.
   Creditos obrigatorios: Artboards 2 AE — @mooshmassacre.
   Uso comercial: cadastro escrito e royalties de 10% do lucro por trabalho,
   conforme definicoes, deducoes e condicoes da licenca completa.
   Redistribuicao e sublicenciamento proibidos sem autorizacao escrita.
   ExtendScript / ScriptUI. Original document is never edited or saved.
   Native artboard dissolution + regrouping, with measured coordinate repair.
   No flatten(), merge(), rasterize(), resizeImage(), or color conversion.
   See LEIA-ME.md for limits and validation status.
*/
(function () {
    var TITLE = 'Artboards 2 AE';
    var S = stringIDToTypeID, C = charIDToTypeID;
    var copy = null, source = null, progress = null, stage = 'Inicialização';
    var oldUnits = app.preferences.rulerUnits, oldDialogs = app.displayDialogs;
    var records = [], boards = [], replacements = {}, markers = [], options;
    var TOL = 0.05;
    var lastMove = 'Nenhum';
    var uniformFills = {};

    function fail(message) { throw new Error(message); }
    function near(a, b) { return Math.abs(a - b) <= TOL; }
    function desc(id) {
        var r = new ActionReference(); r.putIdentifier(S('layer'), id);
        return executeActionGet(r);
    }
    function num(d, key) {
        var k = S(key), t = d.getType(k);
        if (t === DescValueType.UNITDOUBLE) return d.getUnitDoubleValue(k);
        if (t === DescValueType.INTEGERTYPE) return d.getInteger(k);
        return d.getDouble(k);
    }
    function rect(d) { return [num(d, 'left'), num(d, 'top'), num(d, 'right'), num(d, 'bottom')]; }
    function bounds(id) {
        var d = desc(id), k = d.hasKey(S('boundsNoEffects')) ? S('boundsNoEffects') : S('bounds');
        return rect(d.getObjectValue(k));
    }
    // Solid fills and Hue/Saturation adjustments with uniform coverage have
    // no spatial feature to translate. Their reported bounds can follow the canvas.
    // Photoshop 27 may omit userMaskEmpty. Require an existing raster mask
    // and a white-only histogram. Vector masks and nonwhite samples stay strict.
    function whiteUnboundedFill(id) {
        var l = find(copy,id), d = desc(id);
        if (!l || (l.kind !== LayerKind.SOLIDFILL && l.kind !== LayerKind.HUESATURATION)) return false;
        function flag(key) { return d.hasKey(S(key)) && d.getBoolean(S(key)); }
        if (flag('hasVectorMask') || flag('hasFilterMask')) return false;
        if (!d.hasKey(S('hasUserMask'))) return false;
        if (!flag('hasUserMask')) return l.kind === LayerKind.HUESATURATION;
        return whiteRasterMask(id);
    }
    var maskReadReason = '';
    function whiteRasterMask(id, channelName) {
        channelName = channelName || 'mask';
        maskReadReason = '';
        var l = find(copy,id);
        // Crop can leave no readable active layer/channel. Select by ID instead
        // of querying that transient state. All inspection is on the working copy.
        try {
            select(id);
            var r = new ActionReference(), action = new ActionDescriptor();
            r.putEnumerated(S('channel'),S('channel'),S(channelName));
            action.putReference(S('null'),r); executeAction(S('select'),action,DialogModes.NO);
            r = new ActionReference(); r.putProperty(S('property'),S('histogram'));
            r.putEnumerated(S('channel'),S('ordinal'),S('targetEnum'));
            var h = executeActionGet(r).getList(S('histogram'));
            if (h.count !== 256 || h.getInteger(255) <= 0) {maskReadReason='Histograma vazio ou não branco';return false;}
            for (var i = 0; i < 255; i++) if (h.getInteger(i) !== 0) {maskReadReason='Máscara com conteúdo: faixa '+i+', amostras '+h.getInteger(i);return false;}
            return true;
        } catch (maskError) {maskReadReason='Erro de leitura: '+maskError.message;return false;}
        finally {
            try { copy.activeChannels = copy.componentChannels; }
            catch (channelError) { fail('Não foi possível restaurar os canais de cor após conferir a máscara: ' + l.name + ' (ID ' + id + '). ' + channelError.message); }
        }
    }
    function classifyUniformFills() {
        for (var i = 0; i < records.length; i++) {
            var rec = records[i];
            if ((rec.kind === LayerKind.SOLIDFILL || rec.kind === LayerKind.HUESATURATION) && whiteUnboundedFill(rec.id)) {
                uniformFills['i'+rec.id] = {mask:desc(rec.id).getBoolean(S('hasUserMask'))};
            }
        }
    }
    function nonempty(b) { return b[2] > b[0] && b[3] > b[1]; }
    function isBoard(d) { return d.hasKey(S('artboardEnabled')) && d.getBoolean(S('artboardEnabled')); }
    function select(id, add) {
        var d = new ActionDescriptor(), r = new ActionReference();
        r.putIdentifier(S('layer'), id); d.putReference(S('null'), r);
        if (add) d.putEnumerated(S('selectionModifier'), S('selectionModifierType'), S('addToSelection'));
        d.putBoolean(S('makeVisible'), false); executeAction(S('select'), d, DialogModes.NO);
    }
    function find(container, id) {
        for (var i = 0; i < container.layers.length; i++) {
            var l = container.layers[i];
            if (l.id === id) return l;
            if (l.typename === 'LayerSet') { var result = find(l, id); if (result) return result; }
        }
        return null;
    }
    function resolved(id) { return replacements['i' + id] || id; }
    function ids(container) {
        var a = []; for (var i = 0; i < container.layers.length; i++) a.push(container.layers[i].id);
        return a;
    }
    function lockState(l) {
        var a = {}, keys = ['allLocked', 'pixelsLocked', 'positionLocked', 'transparentPixelsLocked'];
        for (var i = 0; i < keys.length; i++) { try { a[keys[i]] = l[keys[i]]; } catch (_) {} }
        return a;
    }
    function unlock(l) {
        l.allLocked = false;
        if (l.typename === 'ArtLayer') {
            try { l.pixelsLocked = false; } catch (_) {}
            try { l.positionLocked = false; } catch (_) {}
            try { l.transparentPixelsLocked = false; } catch (_) {}
        }
    }
    function restoreLocks(l, state) {
        var keys = ['pixelsLocked', 'positionLocked', 'transparentPixelsLocked', 'allLocked'];
        for (var i = 0; i < keys.length; i++) {
            if (typeof state[keys[i]] === 'boolean') l[keys[i]] = state[keys[i]];
        }
    }
    function scan(container, parent, depth) {
        for (var i = 0; i < container.layers.length; i++) {
            var l = container.layers[i], d = desc(l.id), ab = isBoard(d);
            var rec = {id:l.id, parent:parent, index:i, name:l.name, type:l.typename,
                visible:l.visible, opacity:l.opacity, blend:l.blendMode, locks:lockState(l), board:ab};
            if (l.typename === 'ArtLayer') { rec.kind = l.kind; rec.box = bounds(l.id); }
            if (l.typename === 'LayerSet') rec.children = ids(l);
            records.push(rec);
            if (ab) {
                // Photoshop artboards are top-level containers. Reject unusual structures explicitly.
                if (depth !== 0) fail('Artboard aninhada não suportada: ' + l.name);
                var ad = d.getObjectValue(S('artboard'));
                rec.rect = rect(ad.getObjectValue(S('artboardRect')));
                rec.bg = ad.getInteger(S('artboardBackgroundType'));
                rec.rgb = [255,255,255];
                if (rec.bg === 2) rec.rgb = [0,0,0];
                if (rec.bg === 4) {
                    var color = ad.getObjectValue(C('Clr '));
                    rec.rgb = [color.getDouble(C('Rd  ')), color.getDouble(C('Grn ')), color.getDouble(C('Bl  '))];
                }
                if (rec.bg < 1 || rec.bg > 4) fail('Tipo de fundo desconhecido em ' + l.name);
                // Never silently drop container masks, effects, or exceptional blending settings.
                var boolKeys = ['hasUserMask','hasVectorMask','hasFilterMask'];
                for (var j = 0; j < boolKeys.length; j++) {
                    if (d.hasKey(S(boolKeys[j])) && d.getBoolean(S(boolKeys[j])))
                        fail('A artboard "' + l.name + '" tem uma máscara própria. Mova essa máscara para um subgrupo antes de converter.');
                }
                if (d.hasKey(S('layerEffects')))
                    fail('A artboard "' + l.name + '" tem efeitos no contêiner. Mova-os para um subgrupo antes de converter.');
                if (d.hasKey(S('fillOpacity')) && d.getInteger(S('fillOpacity')) !== 255)
                    fail('A artboard "' + l.name + '" usa opacidade de preenchimento especial. Coloque esse tratamento em um subgrupo.');
                boards.push(rec);
            }
            if (l.typename === 'LayerSet') scan(l, l.id, depth + 1);
        }
    }
    function boxSelection(b) {
        copy.selection.select([[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]], SelectionType.REPLACE, 0, false);
    }
    function maskFromSelection() {
        var d = new ActionDescriptor(), r = new ActionReference();
        d.putClass(S('new'), S('channel'));
        r.putEnumerated(S('channel'), S('channel'), S('mask')); d.putReference(S('at'), r);
        d.putEnumerated(S('using'), S('userMaskEnabled'), S('revealSelection'));
        executeAction(S('make'), d, DialogModes.NO); copy.selection.deselect();
    }
    function solidBackground(group, b, rgb) {
        select(group.id); boxSelection(b);
        var d = new ActionDescriptor(), r = new ActionReference();
        var using = new ActionDescriptor(), fill = new ActionDescriptor(), color = new ActionDescriptor();
        r.putClass(S('contentLayer')); d.putReference(S('null'), r);
        color.putDouble(C('Rd  '), rgb[0]); color.putDouble(C('Grn '), rgb[1]); color.putDouble(C('Bl  '), rgb[2]);
        fill.putObject(S('color'), S('RGBColor'), color);
        using.putObject(S('type'), S('solidColorLayer'), fill);
        d.putObject(S('using'), S('contentLayer'), using);
        executeAction(S('make'), d, DialogModes.NO);
        var l = copy.activeLayer; l.name = '[AE] Fundo da artboard';
        l.move(group, ElementPlacement.PLACEATEND); copy.selection.deselect();
    }
    function makeMarker(board) {
        var group = find(copy, board.id), l = group.artLayers.add();
        l.name = '__AE_coordinate_marker__'; copy.activeLayer = l;
        copy.activeChannels = copy.componentChannels;
        var x = Math.ceil(board.rect[0]), y = Math.ceil(board.rect[1]);
        if (x + 1 > board.rect[2] || y + 1 > board.rect[3]) fail('Artboard pequena demais: ' + board.name);
        boxSelection([x,y,x+1,y+1]);
        var color = new SolidColor(); color.rgb.red = 255; color.rgb.green = 0; color.rgb.blue = 255;
        copy.selection.fill(color, ColorBlendMode.NORMAL, 100, false); copy.selection.deselect();
        var m = {id:l.id, box:bounds(l.id), board:board.id}; markers.push(m); board.marker = m;
    }
    function disableArtboardAutomation() {
        if (!copy || (source && copy.id === source.id) || app.activeDocument.id !== copy.id)
            fail('Proteção: as opções de artboard só podem ser alteradas na cópia ativa.');
        // Same document-scoped editArtboardEvent flags used by Adobe ArtboardExport.inc.
        // Disable BEFORE adding markers, dissolving, regrouping or moving any content.
        select(boards[0].id);
        var features = ['autoNestEnabled','autoPositionEnabled','autoExpandEnabled'];
        for (var i = 0; i < features.length; i++) {
            var d = new ActionDescriptor(), r = new ActionReference();
            r.putEnumerated(S('layer'),S('ordinal'),S('targetEnum'));
            d.putReference(S('null'),r); d.putBoolean(S(features[i]),false);
            executeAction(S('editArtboardEvent'),d,DialogModes.NO);
        }
    }
    function checkParents(originalRoots) {
        // Top-level artboards must become sibling groups, never groups inside other artboards.
        for (var i = 0; i < records.length; i++) {
            var rec = records[i], layer = find(copy,resolved(rec.id));
            if (!layer) fail('Layer ausente após conversão: ' + rec.name + ' (ID ' + rec.id + ').');
            var parent = layer.parent.typename === 'Document' ? 0 : layer.parent.id;
            if (parent !== resolved(rec.parent))
                fail('Hierarquia alterada durante a conversão: "' + rec.name + '" (ID ' + layer.id + ').' +
                    '\nPai esperado (ID): ' + resolved(rec.parent) + '\nPai obtido (ID): ' + parent +
                    '\nO alinhamento foi interrompido para impedir deslocamento duplicado.');
        }
        var current = ids(copy);
        if (current.length !== originalRoots.length) fail('Quantidade de grupos principais alterada durante a conversão.');
        for (i = 0; i < current.length; i++)
            if (current[i] !== resolved(originalRoots[i])) fail('Ordem principal alterada durante a conversão.');
    }
    function convert(board) {
        var old = find(copy, board.id);
        // Only original direct children plus our marker belong in the replacement group.
        var children = board.children.slice(0), actualChildren = ids(old);
        children.push(board.marker.id);
        if (actualChildren.length !== children.length) fail('Conteúdo inesperado na artboard antes de converter: ' + board.name);
        for (var childIndex = 0; childIndex < actualChildren.length; childIndex++) {
            var known = false;
            for (var expectedIndex = 0; expectedIndex < children.length; expectedIndex++)
                if (actualChildren[childIndex] === children[expectedIndex]) known = true;
            if (!known) fail('Outra layer entrou automaticamente na artboard: ' + board.name);
        }
        select(board.id);
        var d = new ActionDescriptor(), r = new ActionReference();
        r.putEnumerated(S('layer'), S('ordinal'), S('targetEnum')); d.putReference(S('null'), r);
        executeAction(S('ungroupLayersEvent'), d, DialogModes.NO);
        // Explicit IDs prevent accidental grouping of unrelated selected layers.
        for (var i = 0; i < children.length; i++) select(children[i], i > 0);
        d = new ActionDescriptor(); r = new ActionReference(); r.putClass(S('layerSection'));
        d.putReference(S('null'), r); r = new ActionReference();
        r.putEnumerated(S('layer'), S('ordinal'), S('targetEnum')); d.putReference(S('from'), r);
        var using = new ActionDescriptor(); using.putString(S('name'), board.name);
        d.putObject(S('using'), S('layerSection'), using);
        executeAction(S('make'), d, DialogModes.NO);
        var g = copy.activeLayer;
        if (g.typename !== 'LayerSet' || isBoard(desc(g.id))) fail('O Photoshop não criou um grupo normal.');
        replacements['i' + board.id] = g.id;
        g.name = board.name; g.opacity = board.opacity; g.blendMode = board.blend; g.visible = board.visible;
    }
    function descendant(id, root) {
        var l = find(copy, id);
        while (l && l.typename !== 'Document') { if (l.id === root) return true; l = l.parent; }
        return false;
    }
    function moveGroupByID(root, dx, dy) {
        // Use Photoshop's native Move action with a single explicit layer ID.
        // Avoid the legacy LayerSet.translate dispatch for nested text layers.
        select(root.id);
        copy.activeChannels = copy.componentChannels;
        copy.selection.deselect();
        var d = new ActionDescriptor(), r = new ActionReference(), offset = new ActionDescriptor();
        r.putIdentifier(S('layer'),root.id); d.putReference(S('null'),r);
        offset.putUnitDouble(S('horizontal'),S('pixelsUnit'),dx);
        offset.putUnitDouble(S('vertical'),S('pixelsUnit'),dy);
        d.putObject(S('to'),S('offset'),offset);
        executeAction(S('move'),d,DialogModes.NO);
    }
    function translateRoot(root, anchor) {
        var b = bounds(anchor.id), dx = anchor.box[0] - b[0], dy = anchor.box[1] - b[1];
        if (!near(b[2]-b[0], anchor.box[2]-anchor.box[0]) || !near(b[3]-b[1], anchor.box[3]-anchor.box[1]))
            fail('Os limites de uma layer mudaram; não é seguro compensar apenas a posição.');
        if (!near(dx,0) || !near(dy,0)) {
            // Fractional translations can resample bitmap content. Refuse rather than degrade it.
            if (!near(dx,Math.round(dx)) || !near(dy,Math.round(dy))) fail('Deslocamento fracionário inesperado; conversão interrompida.');
            // Do not inherit a previous group selection or an active mask channel.
            select(root.id);
            copy.activeChannels = copy.componentChannels;
            lastMove = root.name + ' (ID ' + root.id + '), dx=' + Math.round(dx) + ', dy=' + Math.round(dy);
            moveGroupByID(root,Math.round(dx),Math.round(dy));
            var actual = bounds(anchor.id);
            for (var edge = 0; edge < 4; edge++) {
                if (!near(actual[edge],anchor.box[edge]))
                    fail('O marcador do grupo não acompanhou o movimento.\nGrupo: ' + lastMove +
                        '\nEsperado: [' + anchor.box.join(', ') + ']\nObtido: [' + actual.join(', ') + ']');
            }
        }
    }
    function repairCoordinates() {
        for (var i = 0; i < copy.layers.length; i++) {
            var root = copy.layers[i], anchor = null, j;
            for (j = 0; j < markers.length; j++) if (descendant(markers[j].id,root.id)) { anchor = markers[j]; break; }
            if (!anchor) {
                for (j = 0; j < records.length; j++) {
                    var rec = records[j];
                    if (rec.box && !uniformFills['i'+rec.id] && nonempty(rec.box) && descendant(rec.id,root.id)) { anchor = rec; break; }
                }
            }
            if (anchor) translateRoot(root,anchor);
        }
    }
    function boardOffset(board, canvas) {
        return [canvas[0] - board.rect[0], canvas[1] - board.rect[1]];
    }
    function alignedGeometry(canvas) {
        var result = [];
        for (var i = 0; i < records.length; i++) {
            var rec = records[i]; if (!rec.box) continue;
            var offset = [0,0];
            for (var j = 0; j < boards.length; j++) {
                if (descendant(rec.id,resolved(boards[j].id))) { offset = boardOffset(boards[j],canvas); break; }
            }
            result.push({id:rec.id,name:rec.name,box:[rec.box[0]+offset[0],rec.box[1]+offset[1],rec.box[2]+offset[0],rec.box[3]+offset[1]]});
        }
        return result;
    }
    function alignBoards(canvas) {
        var expected = alignedGeometry(canvas), owners = {}, currentExpected = [];
        // Freeze membership before moving anything. Order and names do not identify layers.
        for (var j = 0; j < records.length; j++) {
            var rec = records[j]; if (!rec.box) continue;
            currentExpected.push({id:rec.id,name:rec.name,box:rec.box.slice(0)});
            for (var k = 0; k < boards.length; k++) {
                if (descendant(rec.id,resolved(boards[k].id))) { owners['i'+rec.id] = boards[k].id; break; }
            }
        }
        for (var i = 0; i < boards.length; i++) {
            var board = boards[i], offset = boardOffset(board,canvas), b = board.marker.box;
            update('Alinhando ' + (i+1) + '/' + boards.length + ': ' + board.name,75);
            translateRoot(find(copy,resolved(board.id)),{id:board.marker.id,
                box:[b[0]+offset[0],b[1]+offset[1],b[2]+offset[0],b[3]+offset[1]]});
            for (j = 0; j < currentExpected.length; j++) {
                rec = currentExpected[j];
                if (owners['i'+rec.id] === board.id) {
                    rec.box = [rec.box[0]+offset[0],rec.box[1]+offset[1],rec.box[2]+offset[0],rec.box[3]+offset[1]];
                }
            }
            // Verify ALL original leaves after EVERY group move. Catch cross-group side effects
            // at the responsible operation, not after a later unrelated group has moved.
            checkPositions(0,0,currentExpected);
        }
        checkPositions(0,0,expected);
    }
    function positionFailure(rec, actual, expected) {
        var owner = 'Fora de artboard', layer = find(copy,rec.id), linked = [], ancestors = [];
        for (var i = 0; i < boards.length; i++) {
            if (descendant(rec.id,resolved(boards[i].id))) {
                owner = boards[i].name + ' (origem ' + boards[i].rect[0] + ', ' + boards[i].rect[1] + ')'; break;
            }
        }
        if (layer) { try { for (i = 0; i < layer.linkedLayers.length; i++) linked.push(layer.linkedLayers[i].id); } catch (_) {} }
        var parent = layer ? layer.parent : null;
        while (parent && parent.typename !== 'Document') {
            var groupLinks = [];
            try { for (i = 0; i < parent.linkedLayers.length; i++) groupLinks.push(parent.linkedLayers[i].id); } catch (_) {}
            ancestors.push(parent.name + ' (ID ' + parent.id + '; vínculos: ' + (groupLinks.length ? groupLinks.join(', ') : 'nenhum detectado') + ')');
            parent = parent.parent;
        }
        var delta = []; for (i = 0; i < 4; i++) delta.push(actual[i]-expected[i]);
        return 'Verificação de posição falhou em "' + rec.name + '" (ID ' + rec.id + ').' +
            '\nArtboard: ' + owner + '\nQuantidade de artboards: ' + boards.length +
            '\nOrigem do quadro: [' + (boards.length ? boards[0].rect[0] + ', ' + boards[0].rect[1] : '?') + ']' +
            '\nGrupos ancestrais: ' + (ancestors.length ? ancestors.join(' > ') : 'nenhum') +
            '\nTipo: ' + (layer && layer.typename === 'ArtLayer' ? layer.kind : 'não disponível') +
            '\nLayers vinculadas (IDs): ' + (linked.length ? linked.join(', ') : 'nenhuma detectada') +
            '\nLimites: [esquerda, topo, direita, base], em pixels.' +
            '\nEsperado: [' + expected.join(', ') + ']\nObtido: [' + actual.join(', ') + ']' +
            '\nDiferenças: [' + delta.join(', ') + ']\nÚltimo grupo movido: ' + lastMove +
            '\nNenhum PSD foi salvo.';
    }
    function showFailure(message) {
        var w = new Window('dialog',TITLE);
        w.orientation = 'column'; w.alignChildren = 'fill';
        w.add('statictext',undefined,'Diagnóstico copiável — selecione o texto abaixo para copiar.');
        var field = w.add('edittext',undefined,message,{multiline:true,scrolling:true,readonly:true});
        field.preferredSize = [680,380];
        w.add('button',undefined,'Fechar',{name:'ok'}); w.show();
    }
    var smartReadReason = "";
    function smartGeometry(id) {
        smartReadReason = "";
        try {
            var d = desc(id), keys = ['hasVectorMask'];
            for (var k = 0; k < keys.length; k++)
                if (!d.hasKey(S(keys[k])) || d.getBoolean(S(keys[k]))) {
                    smartReadReason = keys[k] + ': ' + (d.hasKey(S(keys[k])) ? 'presente' : 'propriedade ausente'); return null;
                }
            if (!d.hasKey(S('hasUserMask'))) {smartReadReason='hasUserMask ausente';return null;}
            var hasMask=d.getBoolean(S('hasUserMask'));
            if(hasMask && !whiteRasterMask(id)) {smartReadReason=maskReadReason;return null;}
            if (!d.hasKey(S('hasFilterMask'))) {smartReadReason='hasFilterMask ausente';return null;}
            var hasFilter=d.getBoolean(S('hasFilterMask'));
            if(hasFilter && !whiteRasterMask(id,'filterMask')) {smartReadReason='Filtro: '+maskReadReason;return null;}
            var more = d.getObjectValue(S('smartObjectMore')), result = {whiteMask:hasMask,whiteFilterMask:hasFilter};
            result.filters=new ActionDescriptor();
            if(hasFilter) {
                if(!more.hasKey(S('filterFX'))) {smartReadReason='Parâmetros filterFX indisponíveis';return null;}
                result.filters.putList(S('filterFX'),more.getList(S('filterFX')));
            }
            var names = ['transform','nonAffineTransform'];
            for (k = 0; k < names.length; k++) {
                var list = more.getList(S(names[k])), values = [];
                if (list.count !== 8) {smartReadReason = names[k] + ': quantidade ' + list.count; return null;}
                for (var j = 0; j < 8; j++) {
                    var n = list.getDouble(j); if (!isFinite(n)) {smartReadReason = names[k] + ': coordenada inválida'; return null;} values.push(n);
                }
                result[names[k]] = values;
            }
            result.warp = more.hasKey(S('warp')) ? more.getObjectValue(S('warp')) : null;
            result.quilt = more.hasKey(S('quiltWarp')) ? more.getObjectValue(S('quiltWarp')) : null;
            return result;
        } catch (readError) {smartReadReason = 'Erro de leitura: ' + readError.message; return null;}
    }
    function sameWarp(before, after, dx, dy) {
        if (!before || !after) return before === after;
        try {
            // Descriptor equality compares values, rather than serialized bytes.
            if (before.isEqual(after)) return true;
            var boundsKey = S('bounds');
            if (!before.hasKey(boundsKey) || !after.hasKey(boundsKey)) return false;
            if (before.getObjectType(boundsKey) !== after.getObjectType(boundsKey)) return false;
            var a = before.getObjectValue(boundsKey), b = after.getObjectValue(boundsKey);
            var sides = ['left','top','right','bottom'];
            if (a.count !== 4 || b.count !== 4) return false;
            for (var i = 0; i < 4; i++) {
                var key = S(sides[i]);
                if (!a.hasKey(key) || !b.hasKey(key) || a.getType(key) !== b.getType(key)) return false;
                if (a.getType(key) === DescValueType.UNITDOUBLE && a.getUnitDoubleType(key) !== b.getUnitDoubleType(key)) return false;
                if (!near(num(b,sides[i]),num(a,sides[i])+(i%2 ? dy : dx))) return false;
            }
            // Only the warp's coordinate rectangle may follow the crop origin.
            // Every other property, including mesh data and warp parameters,
            // must remain identical. Work on clones, never modify host metadata.
            var ac = new ActionDescriptor(), bc = new ActionDescriptor();
            ac.fromStream(before.toStream()); bc.fromStream(after.toStream());
            ac.erase(boundsKey); bc.erase(boundsKey);
            return ac.isEqual(bc);
        } catch (_) { return false; }
    }
    function sameSmartGeometry(before, after, dx, dy) {
        if (!before || !after || before.whiteMask !== after.whiteMask || before.whiteFilterMask !== after.whiteFilterMask || !before.filters.isEqual(after.filters) || !sameWarp(before.warp,after.warp,dx,dy) || !sameWarp(before.quilt,after.quilt,dx,dy)) return false;
        var names = ['transform','nonAffineTransform'];
        for (var k = 0; k < names.length; k++) for (var j = 0; j < 8; j++)
            if (!near(after[names[k]][j],before[names[k]][j]+(j%2 ? dy : dx))) return false;
        return true;
    }
    function smartCropRounding(rec, actual, expected, dx, dy) {
        if (!rec.smartCrop) return false;
        for (var j = 0; j < 4; j++) if (Math.abs(actual[j]-expected[j]) > 1) return false;
        return sameSmartGeometry(rec.smartCrop,smartGeometry(rec.id),dx,dy);
    }
    function warpSummary(d) {
        if (!d) return 'ausente';
        try {
            var result=[];
            if (d.hasKey(S('warpStyle'))) result.push('estilo='+typeIDToStringID(d.getEnumerationValue(S('warpStyle'))));
            if (d.hasKey(S('bounds'))) result.push('bounds=['+rect(d.getObjectValue(S('bounds'))).join(', ')+']');
            result.push('propriedades='+d.count);
            return result.join('; ');
        } catch(e) {return 'leitura indisponível: '+e.message;}
    }
    function smartDiagnostic(rec, dx, dy) {
        if (rec.smartBeforeReason === undefined) return '';
        var after = smartGeometry(rec.id), reason = smartReadReason;
        var lines = ['\nDiagnóstico do objeto inteligente:',
            'Antes do recorte: ' + (rec.smartCrop ? 'transformação disponível' : rec.smartBeforeReason),
            'Depois do recorte: ' + (after ? 'transformação disponível' : reason),
            'Translação esperada: [' + dx + ', ' + dy + ']'];
        if (rec.smartCrop && after) {
            var names = ['transform','nonAffineTransform'];
            for (var k=0;k<names.length;k++) {
                var deltas=[];
                for(var j=0;j<8;j++) deltas.push(after[names[k]][j]-rec.smartCrop[names[k]][j]-(j%2?dy:dx));
                lines.push(names[k] + ' antes: ['+rec.smartCrop[names[k]].join(', ')+']');
                lines.push(names[k] + ' depois: ['+after[names[k]].join(', ')+']');
                lines.push(names[k] + ' diferenças: ['+deltas.join(', ')+']');
            }
            lines.push('Warp antes: '+warpSummary(rec.smartCrop.warp));
            lines.push('Warp depois: '+warpSummary(after.warp));
            lines.push('Warp equivalente após translação: '+sameWarp(rec.smartCrop.warp,after.warp,dx,dy));
            lines.push('Quilt warp equivalente após translação: '+sameWarp(rec.smartCrop.quilt,after.quilt,dx,dy));
        }
        return lines.join('\n');
    }
    var textReadReason = '';
    function textGeometry(id) {
        textReadReason = '';
        try {
            var d = desc(id), maskKeys = ['hasUserMask','hasVectorMask','hasFilterMask'];
            for (var i=0;i<maskKeys.length;i++) {
                if (!d.hasKey(S(maskKeys[i])) || d.getBoolean(S(maskKeys[i]))) {
                    textReadReason = 'Máscara presente ou informação indisponível: '+maskKeys[i]; return null;
                }
            }
            var text = d.getObjectValue(S('textKey'));
            var point = text.getObjectValue(S('textClickPoint'));
            var sizes = [copy.width.as('px'),copy.height.as('px')], anchor=[];
            var axes=['horizontal','vertical'];
            for (i=0;i<2;i++) {
                var key=S(axes[i]), unit=point.getUnitDoubleType(key), value=point.getUnitDoubleValue(key);
                if (unit===S('percentUnit')) value=value*sizes[i]/100;
                else if (unit!==S('pixelsUnit') && unit!==C('#Pxl')) {textReadReason='Unidade de posição de texto não suportada';return null;}
                if (!isFinite(value)) return null;
                anchor.push(value);
            }
            var matrix=[1,0,0,1,0,0], transformNames=['xx','xy','yx','yy','tx','ty'];
            if (text.hasKey(S('transform'))) {
                var t=text.getObjectValue(S('transform'));
                for(i=0;i<6;i++) {
                    matrix[i]=t.getDouble(S(transformNames[i]));
                    if(!isFinite(matrix[i])) return null;
                }
                // Preserve any additional transform fields, rather than discard them.
                var transformExtra=new ActionDescriptor(); transformExtra.fromStream(t.toStream());
                for(i=0;i<6;i++) transformExtra.erase(S(transformNames[i]));
            } else { var transformExtra=new ActionDescriptor(); }
            anchor[0]+=matrix[4]; anchor[1]+=matrix[5];
            // Keep text content, styles, paragraph shape, paths and warp settings.
            // Only calculated glyph boxes and separately checked positioning are removed.
            var stable=new ActionDescriptor(); stable.fromStream(text.toStream());
            var calculated=['textClickPoint','transform','bounds','boundingBox'], boxes={};
            for(i=0;i<calculated.length;i++) {
                if(i>=2 && text.hasKey(S(calculated[i]))) {
                    var box=text.getObjectValue(S(calculated[i])), edges=['left','top','right','bottom'], values=[];
                    for(var j=0;j<4;j++) {
                        var edge=S(edges[j]), v=num(box,edges[j]);
                        if(box.getType(edge)===DescValueType.UNITDOUBLE) {
                            var u=box.getUnitDoubleType(edge);
                            if(u===S('pointsUnit') || u===C('#Pnt')) v=v*copy.resolution/72;
                            else if(u!==S('pixelsUnit') && u!==C('#Pxl')) {textReadReason='Unidade de limites de texto não suportada';return null;}
                        }
                        if(!isFinite(v)) return null;
                        values.push(v);
                    }
                    boxes[calculated[i]]=values;
                }
                stable.erase(S(calculated[i]));
            }
            return {anchor:anchor,matrix:matrix,extra:transformExtra,stable:stable,boxes:boxes};
        } catch(e) {textReadReason='Erro de leitura de texto: '+e.message;return null;}
    }
    function sameTextGeometry(before,after,dx,dy) {
        if(!before || !after) return false;
        if(!before.stable.isEqual(after.stable) || !before.extra.isEqual(after.extra)) return false;
        for(var i=0;i<4;i++) if(Math.abs(before.matrix[i]-after.matrix[i])>0.00000001) return false;
        if(!near(after.anchor[0],before.anchor[0]+dx) || !near(after.anchor[1],before.anchor[1]+dy)) return false;
        var names=['bounds','boundingBox'];
        for(i=0;i<names.length;i++) {
            var a=before.boxes[names[i]], b=after.boxes[names[i]];
            if(!a || !b) {if(a!==b) return false;continue;}
            for(var j=0;j<4;j++) if(Math.abs(a[j]-b[j])>1) return false;
        }
        return true;
    }
    function textCropRounding(rec,actual,expected,dx,dy) {
        if(!rec.textCrop) return false;
        for(var i=0;i<4;i++) if(Math.abs(actual[i]-expected[i])>1) return false;
        return sameTextGeometry(rec.textCrop,textGeometry(rec.id),dx,dy);
    }
    function textDiagnostic(rec,dx,dy) {
        if(rec.textBeforeReason===undefined) return '';
        var after=textGeometry(rec.id), before=rec.textCrop;
        var lines=['\nDiagnóstico de texto:',
            'Antes do recorte: '+(before?'geometria disponível':rec.textBeforeReason),
            'Depois do recorte: '+(after?'geometria disponível':textReadReason),
            'Translação esperada: ['+dx+', '+dy+']'];
        if(before && after) {
            lines.push('Âncora antes: ['+before.anchor.join(', ')+']');
            lines.push('Âncora depois: ['+after.anchor.join(', ')+']');
            lines.push('Matriz antes: ['+before.matrix.join(', ')+']');
            lines.push('Matriz depois: ['+after.matrix.join(', ')+']');
            lines.push('Conteúdo, estilos e caixa de texto idênticos: '+before.stable.isEqual(after.stable));
            lines.push('Campos adicionais de transformação idênticos: '+before.extra.isEqual(after.extra));
            var names=['bounds','boundingBox'];
            for(var i=0;i<names.length;i++) {
                lines.push(names[i]+' local antes: '+(before.boxes[names[i]]||[]).join(', '));
                lines.push(names[i]+' local depois: '+(after.boxes[names[i]]||[]).join(', '));
            }
        }
        return lines.join('\n');
    }
    function checkPositions(dx, dy, baseline) {
        var geometry = baseline || records;
        for (var i = 0; i < geometry.length; i++) {
            var rec = geometry[i]; if (!rec.box || !nonempty(rec.box)) continue;
            if (uniformFills['i'+rec.id]) {
                if (!whiteUnboundedFill(rec.id) || desc(rec.id).getBoolean(S('hasUserMask')) !== uniformFills['i'+rec.id].mask)
                    fail('A máscara da camada de cobertura uniforme mudou: ' + rec.name);
                continue;
            }
            var b = bounds(rec.id), expected = [rec.box[0]+dx,rec.box[1]+dy,rec.box[2]+dx,rec.box[3]+dy];
            for (var j = 0; j < 4; j++) if (!near(b[j],expected[j])) {
                if (smartCropRounding(rec,b,expected,dx,dy) || textCropRounding(rec,b,expected,dx,dy)) break;
                fail(positionFailure(rec,b,expected) + smartDiagnostic(rec,dx,dy) + textDiagnostic(rec,dx,dy));
            }
        }
    }
    function cropWithoutDeleting(b) {
        copy.selection.deselect();
        var d = new ActionDescriptor(), r = new ActionDescriptor();
        r.putUnitDouble(C('Left'),C('#Pxl'),b[0]); r.putUnitDouble(C('Top '),C('#Pxl'),b[1]);
        r.putUnitDouble(C('Rght'),C('#Pxl'),b[2]); r.putUnitDouble(C('Btom'),C('#Pxl'),b[3]);
        d.putObject(C('T   '),C('Rctn'),r); d.putUnitDouble(C('Angl'),C('#Ang'),0);
        d.putBoolean(C('Dlt '),false); executeAction(C('Crop'),d,DialogModes.NO);
    }
    function checkTree(originalRoots) {
        var now = ids(copy), i, j;
        if (now.length !== originalRoots.length) fail('A quantidade de contêineres principais mudou.');
        for (i = 0; i < now.length; i++) if (now[i] !== resolved(originalRoots[i])) fail('A ordem principal mudou.');
        for (i = 0; i < records.length; i++) {
            var rec = records[i], l = find(copy,resolved(rec.id));
            if (!l || l.name !== rec.name || l.typename !== rec.type) fail('Falha de integridade: ' + rec.name);
            if (isBoard(desc(l.id))) fail('Ainda existe uma artboard: ' + rec.name);
            if (l.visible !== rec.visible) fail('Visibilidade alterada: ' + rec.name);
            if (!near(l.opacity,rec.opacity) || l.blendMode !== rec.blend) fail('Composição alterada: ' + rec.name);
            if (rec.kind !== undefined && l.kind !== rec.kind) fail('Tipo de layer alterado: ' + rec.name);
            var parent = l.parent.typename === 'Document' ? 0 : l.parent.id;
            if (parent !== resolved(rec.parent)) fail('Hierarquia alterada: ' + rec.name);
            if (rec.children) {
                var current = ids(l), known = [];
                for (j = 0; j < current.length; j++) {
                    for (var k = 0; k < rec.children.length; k++) if (current[j] === resolved(rec.children[k])) known.push(current[j]);
                }
                if (known.length !== rec.children.length) fail('Layers ausentes em ' + rec.name);
                for (j = 0; j < known.length; j++) if (known[j] !== resolved(rec.children[j])) fail('Ordem alterada em ' + rec.name);
            }
        }
    }
    function ui() {
        var w = new Window('dialog', TITLE); w.orientation = 'column'; w.alignChildren = 'fill';
        w.add('statictext',undefined,'O documento ativo será duplicado. O original permanece intacto.');
        var p = w.add('panel',undefined,'Opções'); p.orientation = 'column'; p.alignChildren = 'left';
        var clip = p.add('checkbox',undefined,'Preservar recorte das artboards com máscaras de grupo'); clip.value = true;
        var bg = p.add('checkbox',undefined,'Preservar fundos como layers de cor sólida editáveis'); bg.value = true;
        var unlockBox = p.add('checkbox',undefined,'Deixar as layers da cópia desbloqueadas para animação'); unlockBox.value = true;
        var save = p.add('checkbox',undefined,'Escolher onde salvar o PSD ao terminar'); save.value = true;
        var note = w.add('statictext',undefined,'Todos os grupos serão alinhados ao canto superior esquerdo da primeira artboard.\nO PSD terá o tamanho dela. Os grupos ficarão sobrepostos, sem redimensionamento.',{multiline:true});
        note.preferredSize = [550,45];
        var buttons = w.add('group'); buttons.alignment = 'right';
        buttons.add('button',undefined,'Cancelar',{name:'cancel'}); buttons.add('button',undefined,'Converter cópia',{name:'ok'});
        if (w.show() !== 1) return null;
        return {clip:clip.value,bg:bg.value,unlock:unlockBox.value,save:save.value};
    }
    function update(message, value) {
        stage = message; if (progress) { progress.label.text = message; progress.bar.value = value; progress.update(); }
    }
    function savePSD() {
        app.displayDialogs = oldDialogs;
        var base = source.name.replace(/\.[^.]+$/,'') + '_AE.psd';
        var file = new File(Folder.myDocuments.fsName + '/' + base).saveDlg('Salvar a cópia para After Effects', 'Photoshop:*.psd');
        if (!file) return 'A cópia ficou aberta, ainda não salva.';
        if (!/\.psd$/i.test(file.name)) file = new File(file.fsName + '.psd');
        // Never overwrite any existing file, including the source or a previous export.
        if (file.exists) return 'Não foi salvo: o destino já existe. Use Salvar como e escolha um nome novo.';
        var settings = new PhotoshopSaveOptions(); settings.layers = true;
        settings.embedColorProfile = true; settings.alphaChannels = true;
        copy.saveAs(file,settings,false,Extension.LOWERCASE);
        return 'PSD salvo em:\n' + file.fsName;
    }
    try {
        if (!app.documents.length) { alert('Abra um PSD com artboards antes de executar.',TITLE); return; }
        source = app.activeDocument;
        options = ui(); if (!options) return;
        app.preferences.rulerUnits = Units.PIXELS; app.displayDialogs = DialogModes.NO;
        stage = 'Duplicação'; copy = source.duplicate(source.name.replace(/\.[^.]+$/,'') + '_AE',false);
        app.activeDocument = copy;
        if (copy.mode !== DocumentMode.RGB && copy.mode !== DocumentMode.GRAYSCALE)
            fail('Para importar layers no After Effects, use RGB ou tons de cinza. Prepare uma cópia nesse modo e execute novamente.');
        var roots = ids(copy); scan(copy,0,0);
        if (!boards.length) fail('Nenhuma artboard foi encontrada no documento.');
        stage = 'Desativando aninhamento e reposicionamento automáticos na cópia';
        disableArtboardAutomation();
        checkParents(roots);
        // First means the topmost artboard in the Layers panel, including hidden boards.
        var canvas = boards[0].rect.slice(0);
        for (var edge = 0; edge < 4; edge++) {
            if (!near(canvas[edge],Math.round(canvas[edge])))
                fail('A primeira artboard tem limites fracionários. Ajuste-os para pixels inteiros antes de converter.');
            canvas[edge] = Math.round(canvas[edge]);
        }
        var i;
        if (canvas[2]-canvas[0] > 30000 || canvas[3]-canvas[1] > 30000)
            fail('O canvas resultante ultrapassa 30.000 px. Divida o documento em arquivos menores para PSD/After Effects.');
        progress = new Window('palette',TITLE); progress.orientation = 'column'; progress.alignChildren = 'fill';
        progress.label = progress.add('statictext',undefined,'Preparando cópia...'); progress.label.preferredSize.width = 500;
        progress.bar = progress.add('progressbar',undefined,0,100); progress.show();
        for (i = 0; i < records.length; i++) unlock(find(copy,records[i].id));
        copy.selection.deselect();
        classifyUniformFills();
        // Add markers to ALL boards before any dissolution can change the document origin.
        for (i = 0; i < boards.length; i++) makeMarker(boards[i]);
        for (i = 0; i < boards.length; i++) { update('Convertendo ' + (i+1) + '/' + boards.length + ': ' + boards[i].name,10+50*i/boards.length); convert(boards[i]); checkParents(roots); }
        checkParents(roots);
        update('Conferindo offsets e coordenadas...',65);
        repairCoordinates(); checkPositions(0,0);
        update('Alinhando todos os grupos ao quadro da primeira artboard...',75);
        alignBoards(canvas);
        update('Preservando recortes e fundos...',80);
        for (i = 0; i < boards.length; i++) {
            var board = boards[i], group = find(copy,resolved(board.id));
            var offset = boardOffset(board,canvas);
            var area = [board.rect[0]+offset[0],board.rect[1]+offset[1],board.rect[2]+offset[0],board.rect[3]+offset[1]];
            if (options.bg && board.bg !== 3) solidBackground(group,area,board.rgb);
            if (options.clip) { select(group.id); boxSelection(area); maskFromSelection(); }
        }
        for (i = 0; i < markers.length; i++) find(copy,markers[i].id).remove();
        update('Validando hierarquia e tipos de layers...',95); checkTree(roots);
        // Build masks before shrinking the canvas, so off-canvas artboards remain selectable.
        // Snapshot again because the new masks intentionally alter visible layer bounds.
        var cropGeometry = [];
        for (i = 0; i < records.length; i++) {
            if (records[i].box) {
                var cropRecord = {id:records[i].id,name:records[i].name,box:bounds(records[i].id)};
                if (records[i].kind === LayerKind.SMARTOBJECT) {
                    cropRecord.smartCrop = smartGeometry(records[i].id);
                    cropRecord.smartBeforeReason = smartReadReason;
                }
                if (records[i].kind === LayerKind.TEXT) {
                    cropRecord.textCrop = textGeometry(records[i].id);
                    cropRecord.textBeforeReason = textReadReason;
                }
                cropGeometry.push(cropRecord);
            }
        }
        update('Ajustando o PSD à primeira artboard: ' + boards[0].name,98);
        cropWithoutDeleting(canvas); checkPositions(-canvas[0],-canvas[1],cropGeometry);
        if (!near(copy.width.as('px'),canvas[2]-canvas[0]) || !near(copy.height.as('px'),canvas[3]-canvas[1])) fail('Dimensões finais inesperadas.');
        checkTree(roots);
        if (!options.unlock) for (i = records.length-1; i >= 0; i--) restoreLocks(find(copy,resolved(records[i].id)),records[i].locks);
        copy.selection.deselect();
        progress.close(); progress = null;
        var result = 'A cópia ficou aberta, ainda não salva.';
        if (options.save) {
            stage = 'Salvamento';
            try { result = savePSD(); } catch (saveError) { result = 'Conversão concluída, mas o PSD não pôde ser salvo:\n' + saveError.message + '\nA cópia continua aberta para salvamento manual.'; }
        }
        alert(boards.length + ' artboard(s) convertida(s).\nHierarquia, tipos e coordenadas verificados.\n\n' + result +
            '\n\nNo After Effects:\nFile > Import > File > Composition - Retain Layer Sizes.\nRevise a aparência no Photoshop e no AE antes de animar.',TITLE);
    } catch (error) {
        if (progress) { try { progress.close(); } catch (_) {} progress = null; }
        var cleanup = '';
        if (copy) { try { copy.close(SaveOptions.DONOTSAVECHANGES); } catch (_) { cleanup = '\nA cópia incompleta permaneceu aberta; descarte-a sem salvar.'; } }
        if (source) { try { app.activeDocument = source; } catch (_) {} }
        showFailure('Versão: 1.0.4-rc.9\nPhotoshop: ' + app.version + '\nConversão interrompida em: ' + stage + '\n\n' + error.message +
            (error.line ? '\nLinha: ' + error.line : '') + '\n\nO documento original não foi alterado.' + cleanup,TITLE);
    } finally {
        app.preferences.rulerUnits = oldUnits; app.displayDialogs = oldDialogs;
    }
}());

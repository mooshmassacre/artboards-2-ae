/* Copyright (c) 2026 @mooshmassacre. See LICENSE.md. */
var A2AE = (function () {
    var enginePath = File($.fileName).parent.fsName + '/engine.jsx';
    var running = false;
    function quote(value) {
        return '"' + String(value).replace(/[\\"\x00-\x1f\u2028\u2029]/g,function (c) {
            var hex = c.charCodeAt(0).toString(16);
            while (hex.length < 4) hex = '0' + hex;
            return '\\u' + hex;
        }) + '"';
    }
    function encode(object) {
        var pairs = [];
        for (var key in object) if (object.hasOwnProperty(key)) {
            var v = object[key];
            pairs.push(quote(key) + ':' + (typeof v === 'number' || typeof v === 'boolean' ? String(v) : quote(v)));
        }
        return '{' + pairs.join(',') + '}';
    }
    function info() {
        try {
            if (!app.documents.length) return encode({status:'empty',name:'Nenhum documento aberto',message:'Abra um PSD com artboards para começar.'});
            var doc = app.activeDocument, count = 0, first = null;
            function walk(container) {
                for (var i = 0; i < container.layers.length; i++) {
                    var l = container.layers[i];
                    if (l.typename !== 'LayerSet') continue;
                    var r = new ActionReference(); r.putIdentifier(stringIDToTypeID('layer'),l.id);
                    var d = executeActionGet(r), s = stringIDToTypeID;
                    if (d.hasKey(s('artboardEnabled')) && d.getBoolean(s('artboardEnabled'))) {
                        count++;
                        if (!first) {
                            var a = d.getObjectValue(s('artboard')).getObjectValue(s('artboardRect'));
                            function number(key) {
                                var k=s(key), t=a.getType(k);
                                if(t===DescValueType.UNITDOUBLE) return a.getUnitDoubleValue(k);
                                if(t===DescValueType.INTEGERTYPE) return a.getInteger(k);
                                return a.getDouble(k);
                            }
                            first = {width:number('right')-number('left'),height:number('bottom')-number('top')};
                        }
                    }
                    walk(l);
                }
            }
            walk(doc);
            return encode({status:count?'ready':'empty',name:doc.name,message:count ? count+' artboard(s) · '+first.width+' × '+first.height+' px' : 'Este documento não tem artboards.'});
        } catch (e) { return encode({status:'error',name:'Não foi possível ler o documento',message:e.message}); }
    }
    function run(clip,bg,unlock,save) {
        if (running) return encode({status:'error',message:'Uma conversão já está em andamento.'});
        if (typeof clip !== 'boolean' || typeof bg !== 'boolean' || typeof unlock !== 'boolean' || typeof save !== 'boolean')
            return encode({status:'error',message:'Opções inválidas. Reabra o painel.'});
        running = true;
        try {
            var file = File(enginePath);
            if (!file.exists) throw new Error('Motor de conversão ausente. Reinstale o pacote completo.');
            $.evalFile(file);
            return encode(A2AEEngine.run({clip:clip,bg:bg,unlock:unlock,save:save}));
        } catch (e) {
            return encode({status:'error',message:'Não foi possível iniciar a conversão.',diagnostic:String(e)});
        } finally { running = false; }
    }
    return {info:info,run:run};
}());

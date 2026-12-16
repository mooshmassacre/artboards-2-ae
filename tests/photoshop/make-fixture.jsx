// Builds a PSD covering the reported failures. Creates a new document only.
#target photoshop
(function () {
  var S = stringIDToTypeID, C = charIDToTypeID, NO = DialogModes.NO;
  var units = app.preferences.rulerUnits; app.preferences.rulerUnits = Units.PIXELS;
  var log = [];
  try {
    var doc = app.documents.add(4520, 1920, 72, 'A2AE-fixture', NewDocumentMode.RGB, DocumentFill.TRANSPARENT);
    function rectDesc(b) {
      var d = new ActionDescriptor(), k = ['top','left','bottom','right'], v = [b[1],b[0],b[3],b[2]];
      for (var i = 0; i < 4; i++) d.putDouble(S(k[i]), v[i]);
      return d;
    }
    function board(name, b) {
      var d = new ActionDescriptor(), r = new ActionReference(), u = new ActionDescriptor();
      r.putClass(S('artboardSection')); d.putReference(S('null'), r);
      u.putString(S('name'), name); d.putObject(S('using'), S('artboardSection'), u);
      d.putObject(S('artboardRect'), S('classFloatRect'), rectDesc(b));
      executeAction(S('make'), d, NO);
      var g = doc.activeLayer; g.name = name; return g;
    }
    function pick(l) { doc.activeLayer = l; }
    function sel(b) { doc.selection.select([[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]]); }
    function mask(b) {
      sel(b); var d = new ActionDescriptor(), r = new ActionReference();
      d.putClass(S('new'), S('channel')); r.putEnumerated(S('channel'), S('channel'), S('mask'));
      d.putReference(S('at'), r); d.putEnumerated(S('using'), S('userMaskEnabled'), S('revealSelection'));
      executeAction(S('make'), d, NO); doc.selection.deselect();
    }
    function rgb(r,g,b) { var c = new SolidColor(); c.rgb.red=r; c.rgb.green=g; c.rgb.blue=b; return c; }
    function place(l, g) { l.move(g, ElementPlacement.PLACEATBEGINNING); pick(l); }
    function pixels(g, name, b, c) {
      var l = doc.artLayers.add(); l.name = name; place(l, g); sel(b); doc.selection.fill(c); doc.selection.deselect(); return l;
    }
    function text(g, name, x, y, str) {
      var l = doc.artLayers.add(); l.kind = LayerKind.TEXT; l.name = name; l.textItem.contents = str;
      l.textItem.size = new UnitValue(61.3,'px'); l.textItem.position = [x, y]; l.textItem.color = rgb(20,20,20); place(l, g); return l;
    }
    function fill(g, name, type, inner) {
      pick(g); doc.selection.deselect();
      var d = new ActionDescriptor(), r = new ActionReference(), u = new ActionDescriptor();
      r.putClass(S('contentLayer')); d.putReference(S('null'), r);
      u.putObject(S('type'), S(type), inner); d.putObject(S('using'), S('contentLayer'), u);
      executeAction(S('make'), d, NO); var l = doc.activeLayer; l.name = name; place(l, g); return l;
    }
    function solidDesc(r,g,b) {
      var c = new ActionDescriptor(), d = new ActionDescriptor();
      c.putDouble(C('Rd  '), r); c.putDouble(C('Grn '), g); c.putDouble(C('Bl  '), b);
      d.putObject(S('color'), S('RGBColor'), c); return d;
    }
    function gradDesc() {
      var d = new ActionDescriptor(), g = new ActionDescriptor(), cs = new ActionList(), ts = new ActionList();
      d.putUnitDouble(S('angle'), S('angleUnit'), 30); d.putEnumerated(S('type'), S('gradientType'), S('linear'));
      g.putString(S('name'), 'g'); g.putEnumerated(S('gradientForm'), S('gradientForm'), S('customStops')); g.putDouble(S('interfaceIconFrameDimmed'), 4096);
      for (var i = 0; i < 2; i++) {
        var s = new ActionDescriptor(); s.putObject(S('color'), S('RGBColor'), solidDesc(i?250:20, 120, i?30:220).getObjectValue(S('color')));
        s.putEnumerated(S('type'), S('colorStopType'), S('userStop')); s.putInteger(S('location'), i*4096); s.putInteger(S('midpoint'), 50); cs.putObject(S('colorStop'), s);
        var t = new ActionDescriptor(); t.putUnitDouble(S('opacity'), S('percentUnit'), 100); t.putInteger(S('location'), i*4096); t.putInteger(S('midpoint'), 50); ts.putObject(S('transferSpec'), t);
      }
      g.putList(S('colors'), cs); g.putList(S('transparency'), ts); d.putObject(S('gradient'), S('gradientClassEvent'), g); return d;
    }
    function adjust(g, name, type) {
      pick(g); doc.selection.deselect();
      var d = new ActionDescriptor(), r = new ActionReference(), u = new ActionDescriptor(), t = new ActionDescriptor();
      r.putClass(S('adjustmentLayer')); d.putReference(S('null'), r);
      if (type !== 'invert') t.putEnumerated(S('presetKind'), S('presetKindType'), S('presetKindDefault'));
      u.putObject(S('type'), S(type), t); d.putObject(S('using'), S('adjustmentLayer'), u);
      executeAction(S('make'), d, NO); var l = doc.activeLayer; l.name = name; place(l, g); return l;
    }
    function dropMask() {
      var d = new ActionDescriptor(), r = new ActionReference();
      r.putEnumerated(S('channel'), S('channel'), S('mask')); d.putReference(S('null'), r); executeAction(S('delete'), d, NO);
    }
    // The document origin moves as artboards change: always use the live rectangle.
    function live(g) {
      var r = new ActionReference(); r.putIdentifier(S('layer'), g.id);
      var q = executeActionGet(r).getObjectValue(S('artboard')).getObjectValue(S('artboardRect'));
      return [q.getDouble(S('left')), q.getDouble(S('top')), q.getDouble(S('right')), q.getDouble(S('bottom'))];
    }
    function populate(g, tag) {
      var x, y, w, h;
      function step(name, f) {
        var b = live(g); x = b[0]; y = b[1]; w = b[2]-b[0]; h = b[3]-b[1];
        try { pick(g); doc.activeChannels = doc.componentChannels; f(); } catch (e) { log.push(name + ': ' + e.message); }
      }
      step(tag+' pixels', function () { pixels(g, tag+' pixels', [x+40,y+40,x+240,y+200], rgb(200,40,40)); });
      step(tag+' overflow', function () { pixels(g, tag+' vaza da artboard', [x+w-100,y+h-100,x+w+80,y+h+60], rgb(40,40,200)); });
      step(tag+' solid', function () { var l = fill(g, tag+' solido sem mascara', 'solidColorLayer', solidDesc(230,240,200)); pick(l); try { dropMask(); } catch (_) {} l.opacity = 40; });
      step(tag+' solidmask', function () { var l = fill(g, tag+' solido com mascara', 'solidColorLayer', solidDesc(20,180,90)); try { dropMask(); } catch (_) {} mask([x+300,y+60,x+500,y+260]); });
      step(tag+' grad', function () { var l = fill(g, tag+' degrade', 'gradientLayer', gradDesc()); l.opacity = 50; });
      step(tag+' gradmask', function () { fill(g, tag+' degrade com mascara', 'gradientLayer', gradDesc()); try { dropMask(); } catch (_) {} mask([x+520,y+60,x+720,y+260]); });
      step(tag+' curves', function () { adjust(g, tag+' curves', 'curves'); });
      step(tag+' levels', function () { adjust(g, tag+' levels com mascara', 'levels'); try { dropMask(); } catch (_) {} mask([x+100,y+100,x+400,y+300]); });
      step(tag+' hue', function () { adjust(g, tag+' hue', 'hueSaturation'); });
      step(tag+' text', function () { text(g, tag+' texto', x+60.4, y+400.3, 'Texto '+tag); });
      step(tag+' textmask', function () { var l = text(g, tag+' texto com mascara', x+60, y+500, 'Mascara '+tag); pick(l); mask([x+60,y+420,x+260,y+520]); });
      step(tag+' smart', function () { var l = pixels(g, tag+' smart', [x+400,y+300,x+600,y+450], rgb(240,160,20)); executeAction(S('newPlacedLayer'), new ActionDescriptor(), NO);
        l = doc.activeLayer; l.name = tag+' smart com mascara'; l.rotate(11.5); mask([x+420,y+320,x+560,y+460]); });
      step(tag+' group', function () { pick(g); var s = g.layerSets.add(); s.name = tag+' grupo com mascara'; pixels(s, tag+' dentro', [x+620,y+300,x+820,y+500], rgb(120,40,160)); pick(s); mask([x+640,y+320,x+800,y+480]); });
    }
    var defs = [['A 1280x720',[0,0,1280,720]],['B 1080x1920',[1400,0,2480,1920]],['C 1920x1080',[2600,0,4520,1080]]];
    // Turn off automatic nesting/placement so the fixture keeps the intended layout.
    function manual() {
      var f = ['autoNestEnabled','autoPositionEnabled','autoExpandEnabled'];
      for (var n = 0; n < 3; n++) { var d = new ActionDescriptor(), r = new ActionReference(); r.putEnumerated(S('layer'),S('ordinal'),S('targetEnum')); d.putReference(S('null'),r); d.putBoolean(S(f[n]),false); executeAction(S('editArtboardEvent'),d,NO); }
    }
    // Photoshop shifts boards on creation: lay them out side by side, relative to the first.
    function place3() {
      for (var pass = 0; pass < 3; pass++) for (var n = 1; n < 3; n++) {
        var o = live(groups[0]), b = live(groups[n]);
        var dx = o[0] + defs[n][1][0] - b[0], dy = o[1] + defs[n][1][1] - b[1];
        if (!dx && !dy) continue;
        var d = new ActionDescriptor(), r = new ActionReference(), q = new ActionDescriptor();
        pick(groups[n]); r.putEnumerated(S('layer'),S('ordinal'),S('targetEnum')); d.putReference(S('null'),r);
        q.putUnitDouble(S('horizontal'),S('pixelsUnit'),dx); q.putUnitDouble(S('vertical'),S('pixelsUnit'),dy);
        d.putObject(S('to'),S('offset'),q); executeAction(S('move'),d,NO);
      }
    }
    var groups = [];
    for (var i = defs.length-1; i >= 0; i--) groups[i] = board(defs[i][0], defs[i][1]);
    place3();
    manual();
    for (i = 0; i < 3; i++) { populate(groups[i], defs[i][0].charAt(0)); log.push(defs[i][0] + ' rect ' + live(groups[i]).join(',')); }
    var loose = null; for (i = doc.layers.length-1; i >= 0; i--) if (doc.layers[i].typename === 'ArtLayer') { try { doc.layers[i].remove(); } catch (e) { log.push('loose '+e.message); } }
    var f = new File($.getenv('A2AE_OUT') || (File($.fileName).parent.parent.parent.fsName + '/work/fixture.psd'));
    var o = new PhotoshopSaveOptions(); o.layers = true; doc.saveAs(f, o, false, Extension.LOWERCASE);
    var names = []; (function walk(c, p) { for (var i = 0; i < c.layers.length; i++) { names.push(p + c.layers[i].name + ' [' + (c.layers[i].typename==='ArtLayer'?c.layers[i].kind:'grupo') + '] ' + c.layers[i].bounds.join(',')); if (c.layers[i].typename === 'LayerSet') walk(c.layers[i], p+'  '); } }(doc, ''));
    return log.join('\n') + '\n--\n' + names.join('\n') + '\n' + f.fsName;
  } catch (e) { return 'ERRO ' + e.message + ' linha ' + e.line + '\n' + log.join('\n'); }
  finally { app.preferences.rulerUnits = units; }
}());

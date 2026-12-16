// Exports each original artboard and each converted group as PNG, for compare.py.
// Expects two open documents: X.psd and X_AE. Neither is modified.
#target photoshop
(function () {
  var S = stringIDToTypeID, u = app.preferences.rulerUnits; app.preferences.rulerUnits = Units.PIXELS;
  var out = File($.fileName).parent.parent.parent.fsName + '/work/cmp'; new Folder(out).create();
  var ae = null, src = null, log = [];
  for (var i = 0; i < app.documents.length; i++) if (/_AE$/.test(app.documents[i].name)) ae = app.documents[i];
  for (i = 0; i < app.documents.length; i++) if (app.documents[i].name.replace(/\.psd$/,'') + '_AE' === ae.name) src = app.documents[i];
  function png(doc, name) { doc.saveAs(new File(out + '/' + name + '.png'), new PNGSaveOptions(), true, Extension.LOWERCASE); }
  try {
    app.activeDocument = src; var n = 0, sizes = [];
    for (i = 0; i < src.layers.length; i++) {
      app.activeDocument = src;
      var r = new ActionReference(); r.putIdentifier(S('layer'), src.layers[i].id);
      var d = executeActionGet(r); if (!d.hasKey(S('artboardEnabled')) || !d.getBoolean(S('artboardEnabled'))) continue;
      var q = d.getObjectValue(S('artboard')).getObjectValue(S('artboardRect')), b = [];
      var k = ['left','top','right','bottom']; for (var j = 0; j < 4; j++) b.push(q.getDouble(S(k[j])));
      var t = src.duplicate('tmp', true); t.crop(b); png(t, n + '-antes'); t.close(SaveOptions.DONOTSAVECHANGES); n++;
    }
    for (var g = 0; g < n; g++) {
      app.activeDocument = ae; var c = ae.duplicate('tmp');
      for (j = 0; j < c.layers.length; j++) c.layers[j].visible = j === g;
      log.push(c.layers[g].name + ' ' + c.layers[g].blendMode); png(c, g + '-depois'); c.close(SaveOptions.DONOTSAVECHANGES);
    }
    return log.join('\n');
  } catch (e) { return 'ERRO ' + e.message + ' ' + e.line; } finally { app.preferences.rulerUnits = u; }
}());

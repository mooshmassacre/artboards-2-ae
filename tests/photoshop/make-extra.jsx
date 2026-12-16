// Derives a second case from fixture.psd: locks, hidden board, colored background,
// board opacity, board effect, hidden child and an empty board-level group.
#target photoshop
(function () {
  var S = stringIDToTypeID, NO = DialogModes.NO, log = [], root = File($.fileName).parent.parent.parent.fsName + '/work/';
  function step(n, f) { try { f(); } catch (e) { log.push(n + ': ' + e.message); } }
  function solid(r, g, b) { var c = new ActionDescriptor(); c.putDouble(S('red'), r); c.putDouble(S('grain'), g); c.putDouble(S('blue'), b); return c; }
  var d = app.open(new File(root + 'fixture.psd')), a = d.layers[0], b = d.layers[1], c = d.layers[2];
  step('background', function () {
    d.activeLayer = a; var q = new ActionDescriptor(), r = new ActionReference(), o = new ActionDescriptor();
    r.putEnumerated(S('layer'), S('ordinal'), S('targetEnum')); q.putReference(S('null'), r);
    o.putInteger(S('artboardBackgroundType'), 4); o.putObject(S('color'), S('RGBColor'), solid(250, 30, 120));
    q.putObject(S('artboard'), S('artboard'), o); q.putInteger(S('changeBackground'), 1); executeAction(S('editArtboardEvent'), q, NO);
  });
  for (var i = a.layers.length - 1; i >= 0; i--) if (/solido sem|degrade$/.test(a.layers[i].name)) a.layers[i].visible = false;
  step('locks', function () { a.layers[0].allLocked = true; b.artLayers[2].positionLocked = true; });
  step('opacity', function () { b.opacity = 60; });
  step('hidden', function () { c.visible = false; });
  step('effect', function () {
    d.activeLayer = b; var q = new ActionDescriptor(), r = new ActionReference(), fx = new ActionDescriptor(), o = new ActionDescriptor();
    r.putProperty(S('property'), S('layerEffects')); r.putEnumerated(S('layer'), S('ordinal'), S('targetEnum')); q.putReference(S('null'), r);
    o.putBoolean(S('enabled'), true); o.putEnumerated(S('mode'), S('blendMode'), S('normal')); o.putUnitDouble(S('opacity'), S('percentUnit'), 50); o.putObject(S('color'), S('RGBColor'), solid(0, 200, 0));
    fx.putObject(S('solidFill'), S('solidFill'), o); q.putObject(S('to'), S('layerEffects'), fx); executeAction(S('set'), q, NO);
  });
  var s = new PhotoshopSaveOptions(); s.layers = true; d.saveAs(new File(root + 'extra.psd'), s, false, Extension.LOWERCASE);
  return log.join('\n') + '\nOK ' + a.layers[0].allLocked + ' ' + b.opacity + ' ' + c.visible;
}());

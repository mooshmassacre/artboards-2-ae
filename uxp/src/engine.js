/* Artboards 2 AE — UXP engine. Copyright (c) 2026 @mooshmassacre. See LICENSE.md.
   The original document is only read. All edits happen on a duplicate.

   Positioning relies on one 1px marker per artboard. Layer bounds are NOT used to
   decide success: fills and adjustments report the whole canvas as their bounds, and
   text/smart objects may round by 1px. Differences there become warnings. */
const { core, action, constants, imaging } = require('photoshop');

const MARKER = '__AE_marker__';
const BG_NAME = '[AE] Fundo da artboard';
const KIND = { ADJUSTMENT: 2, TEXT: 3, GRADIENT: 9, PATTERN: 10, SOLID: 11 };
const UNBOUNDED = [KIND.ADJUSTMENT, KIND.GRADIENT, KIND.PATTERN, KIND.SOLID];
const MAX_PSD = 30000;

class ConversionError extends Error {}
const fail = (message) => { throw new ConversionError(message); };

const val = (v) => (v && typeof v === 'object' && '_value' in v ? v._value : v);
const toRect = (r) => [val(r.left), val(r.top), val(r.right), val(r.bottom)];
const byId = (id) => [{ _ref: 'layer', _id: id }];
const target = [{ _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }];
const px = (v) => ({ _unit: 'pixelsUnit', _value: v });

async function play(commands) {
  const list = Array.isArray(commands) ? commands : [commands];
  if (!list.length) return [];
  const results = await action.batchPlay(list, {});
  results.forEach((r, i) => {
    if (r && r._obj === 'error') throw new Error(`${list[i]._obj}: ${r.message || r.result}`);
  });
  return results;
}
const getLayers = (docId, ids) => play(ids.map((id) => ({
  _obj: 'get', _target: [{ _ref: 'layer', _id: id }, { _ref: 'document', _id: docId }]
})));
const boundsOf = (d) => toRect(d.boundsNoEffects || d.bounds);
const selectLayers = (ids) => ids.map((id, i) => ({
  _obj: 'select', _target: byId(id), makeVisible: false,
  ...(i ? { selectionModifier: { _enum: 'selectionModifierType', _value: 'addToSelection' } } : {})
}));
const selectRect = (r) => ({
  _obj: 'set', _target: [{ _ref: 'channel', _property: 'selection' }],
  to: { _obj: 'rectangle', top: px(r[1]), left: px(r[0]), bottom: px(r[3]), right: px(r[2]) }
});
const deselect = { _obj: 'set', _target: [{ _ref: 'channel', _property: 'selection' }], to: { _enum: 'ordinal', _value: 'none' } };
const maskFromSelection = {
  _obj: 'make', new: { _class: 'channel' }, at: { _ref: 'channel', _enum: 'channel', _value: 'mask' },
  using: { _enum: 'userMaskEnabled', _value: 'revealSelection' }
};
const vectorMask = { _ref: 'path', _enum: 'path', _value: 'vectorMask' };
const rgbChannels = { _obj: 'select', _target: [{ _ref: 'channel', _enum: 'channel', _value: 'RGB' }], makeVisible: false };

function tree(container, parent = 0, out = []) {
  for (const layer of container.layers) {
    out.push({ id: layer.id, parent, name: layer.name, group: !!layer.layers });
    if (layer.layers) tree(layer, layer.id, out);
  }
  return out;
}

const BACKGROUND = { 1: [255, 255, 255], 2: [0, 0, 0] };
function readBoard(d, rec) {
  const raw = toRect(d.artboard.artboardRect);
  const type = d.artboard.artboardBackgroundType;
  const c = d.artboard.color;
  return {
    id: rec.id, name: rec.name, rect: raw.map(Math.round), fractional: raw.some((v) => Math.abs(v - Math.round(v)) > 0.01),
    rgb: type === 4 && c ? [c.red, c.grain !== undefined ? c.grain : c.green, c.blue] : BACKGROUND[type] || null,
    visible: d.visible !== false, opacity: d.opacity, effects: d.layerEffects || null,
    mask: !!(d.hasUserMask || d.hasVectorMask), fillOpacity: d.fillOpacity
  };
}

/** Read-only summary used by the panel. */
async function inspect(doc) {
  const roots = doc.layers.filter((l) => l.layers);
  const ds = await getLayers(doc.id, roots.map((l) => l.id));
  const boards = ds.map((d, i) => (d.artboardEnabled ? readBoard(d, { id: roots[i].id, name: roots[i].name }) : null)).filter(Boolean);
  const size = (b) => [b.rect[2] - b.rect[0], b.rect[3] - b.rect[1]];
  return boards.map((b) => ({ id: b.id, name: b.name, width: size(b)[0], height: size(b)[1] }));
}

function canvasSize(boards, mode) {
  const w = boards.map((b) => b.rect[2] - b.rect[0]), h = boards.map((b) => b.rect[3] - b.rect[1]);
  return mode === 'largest' ? [Math.max(...w), Math.max(...h)] : [w[0], h[0]];
}

const isFullCanvas = (r, doc) => r[0] <= 0 && r[1] <= 0 && r[2] >= doc.width && r[3] >= doc.height;

/** A gradient fill without a real mask is stretched over the canvas, so cropping would
    change how it looks. A bounded mask with the size of the current canvas pins it.
    One pixel outside the artboard is left out: a fully white mask counts as unbounded. */
async function pinGradient(doc, rec, d, board, warnings) {
  if (d.hasVectorMask || !isFullCanvas(boundsOf(d), doc)) return;
  if (d.hasUserMask) {
    const { imageData } = await imaging.getLayerMask({ documentID: doc.id, layerID: rec.id, kind: 'user' });
    const white = (await imageData.getData()).every((v) => v === 255);
    imageData.dispose();
    if (!white) {
      warnings.push(`"${rec.name}" (${board.name}): degradê com máscara do tamanho do documento. Confira o resultado.`);
      return;
    }
  }
  const [l, t, r, b] = board.rect, w = doc.width, h = doc.height;
  const spot = [[w - 1, h - 1], [0, h - 1], [w - 1, 0], [0, 0]].find(([x, y]) => x < l || x >= r || y < t || y >= b);
  if (!spot) return; // the artboard already is the whole canvas
  const hole = { ...selectRect([spot[0], spot[1], spot[0] + 1, spot[1] + 1]), _obj: 'subtractFrom', _target: [{ _ref: 'channel', _property: 'selection' }] };
  await play([...selectLayers([rec.id]),
    ...(d.hasUserMask ? [{ _obj: 'delete', _target: [{ _ref: 'channel', _enum: 'channel', _value: 'mask' }] }] : []),
    selectRect([0, 0, w, h]), hole, maskFromSelection, deselect]);
}

/** Runs inside executeAsModal. Returns {doc, boards, warnings}. */
async function convertCopy(copy, options, progress) {
  const warnings = [];
  if (copy.mode !== constants.DocumentMode.RGB)
    fail('O After Effects só importa layers de PSD em RGB. Converta uma cópia para RGB (Imagem → Modo) e tente de novo.');

  progress('Lendo layers', 0.05);
  const records = tree(copy);
  const info = {};
  (await getLayers(copy.id, records.map((r) => r.id))).forEach((d, i) => { info[records[i].id] = d; });
  const boards = records.filter((r) => info[r.id].artboardEnabled).map((r) => {
    if (r.parent) fail(`A artboard "${r.name}" está dentro de outro grupo. Mova-a para fora e tente de novo.`);
    return readBoard(info[r.id], r);
  });
  if (!boards.length) fail('Este documento não tem artboards.');
  const size = canvasSize(boards, options.canvas);
  if (Math.max(...size) > MAX_PSD) fail('O quadro final passa de 30.000 px, o limite do formato PSD.');
  for (const b of boards) {
    if (b.fractional) warnings.push(`"${b.name}": a artboard tinha medidas fracionárias e foi arredondada para pixels inteiros.`);
    if (b.mask) warnings.push(`"${b.name}": a máscara aplicada na própria artboard não pode ser mantida. Confira o resultado.`);
  }
  const boardIds = new Set(boards.map((b) => b.id));
  const loose = records.filter((r) => !r.parent && !boardIds.has(r.id));
  if (loose.length) warnings.push(`Fora das artboards: ${loose.map((r) => `"${r.name}"`).join(', ')}. Mantidas sem alinhar.`);

  // Must be off before anything moves, otherwise Photoshop re-nests and shifts layers.
  await play([...selectLayers([boards[0].id]), ...['autoNestEnabled', 'autoPositionEnabled', 'autoExpandEnabled']
    .map((key) => ({ _obj: 'editArtboardEvent', _target: target, [key]: false }))]);

  const locked = records.filter((r) => {
    const l = info[r.id].layerLocking || {};
    return l.protectAll || l.protectComposite || l.protectPosition || l.protectTransparency;
  });
  const setLock = (id, value) => ({ _obj: 'applyLocking', _target: byId(id), layerLocking: { _obj: 'layerLocking', ...value } });
  await play(locked.map((r) => setLock(r.id, { protectNone: true })));

  progress('Marcando posições', 0.1);
  for (const b of boards) {
    const [x, y] = b.rect;
    const marker = await copy.createLayer({ name: MARKER });
    b.marker = marker.id;
    marker.move(copy.layers.find((l) => l.id === b.id), constants.ElementPlacement.PLACEINSIDE);
    await play([...selectLayers([marker.id]), rgbChannels, selectRect([x, y, x + 1, y + 1]),
      { _obj: 'fill', using: { _enum: 'fillContents', _value: 'black' }, opacity: { _unit: 'percentUnit', _value: 100 }, mode: { _enum: 'blendMode', _value: 'normal' } }, deselect]);
  }

  const clipped = new Set(), remap = new Map();
  for (let i = 0; i < boards.length; i++) {
    const b = boards[i];
    progress(`Convertendo ${b.name}`, 0.15 + 0.45 * i / boards.length);
    const board = copy.layers.find((l) => l.id === b.id);
    const children = board.layers.map((l) => l.id);
    for (const r of records.filter((x) => inside(records, x.id, b.id)))
      if (info[r.id].layerKind === KIND.GRADIENT) await pinGradient(copy, r, info[r.id], b, warnings);
    await play([...selectLayers([b.id]), { _obj: 'ungroupLayersEvent', _target: target }, ...selectLayers(children),
      { _obj: 'make', _target: [{ _ref: 'layerSection' }], from: { _ref: 'layer', _enum: 'ordinal', _value: 'targetEnum' }, using: { _obj: 'layerSection', name: b.name } }]);
    const group = copy.activeLayers[0];
    if (!group || !group.layers || group.layers.length !== children.length) fail(`O Photoshop não recriou o grupo "${b.name}".`);
    b.group = group.id;
    // After Effects ignores masks on groups. When the board is smaller than the frame, layers
    // that reach past it need a mask of their own; vector masks arrive there as editable masks.
    const [l0, t0, r0, b0] = b.rect;
    if (options.clip && (r0 - l0 < size[0] || b0 - t0 < size[1])) {
      const leaves = records.filter((r) => !r.group && inside(records, r.id, b.id));
      const now = await getLayers(copy.id, leaves.map((r) => r.id));
      for (let k = 0; k < leaves.length; k++) {
        const [l, t, r, bt] = boundsOf(now[k]);
        if (r <= l || bt <= t || (l >= l0 && t >= t0 && r <= r0 && bt <= b0)) continue;
        if (now[k].hasVectorMask) {
          warnings.push(`"${leaves[k].name}" (${b.name}): já tem máscara vetorial e pode aparecer fora da artboard${options.groupMasks ? ' no After Effects' : ''}.`);
          continue;
        }
        let id = leaves[k].id;
        if (now[k].layerKind === KIND.GRADIENT) {
          // A vector mask would rescale the gradient. Inside a smart object it stays as drawn.
          await play([...selectLayers([id]), { _obj: 'newPlacedLayer' }]);
          id = copy.activeLayers[0].id;
          remap.set(leaves[k].id, id);
        }
        await play([...selectLayers([id]),
          { _obj: 'set', _target: [{ _ref: 'path', _property: 'workPath' }], to: { _obj: 'rectangle', top: px(t0), left: px(l0), bottom: px(b0), right: px(r0) } },
          { _obj: 'make', _target: [{ _ref: 'path' }], at: vectorMask, using: { _ref: 'path', _enum: 'ordinal', _value: 'targetEnum' } },
          { _obj: 'delete', _target: [{ _ref: 'path', _property: 'workPath' }] }]);
        clipped.add(leaves[k].id);
      }
    }
    if (options.backgrounds && b.rgb) {
      const [red, grain, blue] = b.rgb;
      await play([...selectLayers([b.group]), selectRect(b.rect),
        { _obj: 'make', _target: [{ _ref: 'contentLayer' }], using: { _obj: 'contentLayer', name: BG_NAME, type: { _obj: 'solidColorLayer', color: { _obj: 'RGBColor', red, grain, blue } } } }, deselect]);
      const bg = copy.activeLayers[0];
      const fresh = copy.layers.find((l) => l.id === b.group);
      bg.move(fresh.layers[fresh.layers.length - 1], constants.ElementPlacement.PLACEAFTER);
    }
    // Artboards render in isolation. "Normal" keeps adjustments from leaking to the groups
    // below now that every group overlaps.
    const done = copy.layers.find((l) => l.id === b.group);
    done.blendMode = constants.BlendMode.NORMAL;
    done.opacity = b.opacity / 255 * 100;
    await play([...(b.effects ? [{ _obj: 'set', _target: [{ _ref: 'property', _property: 'layerEffects' }, { _ref: 'layer', _id: b.group }], to: b.effects }] : []),
      ...(options.clip && options.groupMasks ? [...selectLayers([b.group]), selectRect(b.rect), maskFromSelection, deselect] : [])]);
  }

  progress('Alinhando grupos', 0.65);
  // Markers are the source of truth: dissolving artboards may move the document origin.
  const markerRects = async () => (await getLayers(copy.id, boards.map((b) => b.marker))).map(boundsOf);
  let marks = await markerRects();
  const origin = marks[0];
  for (let i = 1; i < boards.length; i++) {
    const dx = origin[0] - marks[i][0], dy = origin[1] - marks[i][1];
    if (dx || dy) await play([...selectLayers([boards[i].group]), { _obj: 'move', _target: target, to: { _obj: 'offset', horizontal: px(dx), vertical: px(dy) } }]);
  }

  progress('Ajustando o quadro', 0.8);
  marks = await markerRects();
  const [x, y] = marks[0];
  await play([deselect, { _obj: 'crop', to: { _obj: 'rectangle', top: px(y), left: px(x), bottom: px(y + size[1]), right: px(x + size[0]) }, angle: { _unit: 'angleUnit', _value: 0 }, delete: false }]);

  progress('Conferindo', 0.9);
  marks = await markerRects();
  marks.forEach((m, i) => {
    if (m[0] || m[1] || m[2] !== 1 || m[3] !== 1) fail(`O grupo "${boards[i].name}" não ficou alinhado (marcador em ${m.join(', ')}).`);
  });
  if (copy.width !== size[0] || copy.height !== size[1]) fail(`Quadro final inesperado: ${copy.width} × ${copy.height}.`);
  await play(boards.map((b) => ({ _obj: 'delete', _target: byId(b.marker) })));

  const alive = new Map(tree(copy).map((r) => [r.id, r]));
  const groupOf = new Map(boards.map((b) => [b.id, b.group]));
  for (const r of records) {
    if (boardIds.has(r.id)) continue;
    const now = alive.get(remap.get(r.id) || r.id);
    if (!now) fail(`A layer "${r.name}" se perdeu na conversão.`);
    if (now.parent !== (groupOf.get(r.parent) || r.parent)) fail(`A layer "${r.name}" mudou de grupo na conversão.`);
  }
  const leaves = records.filter((r) => !r.group && !clipped.has(r.id) && !UNBOUNDED.includes(info[r.id].layerKind));
  (await getLayers(copy.id, leaves.map((r) => r.id))).forEach((d, i) => {
    const board = boards.find((b) => inside(records, leaves[i].id, b.id));
    if (!board) return;
    const before = boundsOf(info[leaves[i].id]), now = boundsOf(d);
    if (before[2] <= before[0] || before[3] <= before[1]) return;
    const off = Math.max(...now.map((v, k) => Math.abs(v - (before[k] - board.rect[k % 2]))));
    if (off > 1.01) warnings.push(`"${leaves[i].name}" (${board.name}): limites diferem em ${Math.round(off)} px. Confira visualmente.`);
  });

  await play(boards.filter((b) => !b.visible).map((b) => ({ _obj: 'hide', null: byId(b.group) })));
  if (!options.unlock) {
    const restore = locked.map((r) => {
      const l = info[r.id].layerLocking, value = {};
      ['protectAll', 'protectComposite', 'protectPosition', 'protectTransparency'].forEach((k) => { if (l[k]) value[k] = true; });
      return setLock(groupOf.get(r.id) || remap.get(r.id) || r.id, value);
    });
    await play(restore.reverse());
  }
  progress('Pronto', 1);
  return { doc: copy, boards: boards.length, size, warnings };
}

function inside(records, id, ancestor) {
  const parents = inside.cache && inside.cache.records === records ? inside.cache.map : new Map(records.map((r) => [r.id, r.parent]));
  inside.cache = { records, map: parents };
  for (let p = parents.get(id); p; p = parents.get(p)) if (p === ancestor) return true;
  return false;
}

/** Duplicates the active document and converts the copy. */
async function convert(source, options) {
  return core.executeAsModal(async (context) => {
    let copy = null, stage = 'Duplicando';
    const progress = (name, value) => {
      if (context.isCancelled) fail('Conversão cancelada.');
      stage = name; context.reportProgress({ value, commandName: name });
    };
    try {
      copy = await source.duplicate(`${source.name.replace(/\.[^.]+$/, '')}_AE`);
      return await convertCopy(copy, options, progress);
    } catch (error) {
      if (copy) { try { await copy.closeWithoutSaving(); } catch (_) { /* left open for the user */ } }
      if (!(error instanceof ConversionError)) error.message = `${stage}: ${error.message || error}`;
      throw error;
    }
  }, { commandName: 'Artboards 2 AE' });
}

module.exports = { convert, inspect, canvasSize };

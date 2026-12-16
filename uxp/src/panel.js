/* Artboards 2 AE — panel. Copyright (c) 2026 @mooshmassacre. See LICENSE.md. */
const { app, core, action } = require('photoshop');
const { localFileSystem } = require('uxp').storage;
const engine = require('./src/engine.js');

const $ = (id) => document.getElementById(id);
const options = { canvas: 'first', clip: true, groupMasks: true, backgrounds: true, unlock: true };
const size = (w, h) => `${w} × ${h}`;
const PLACEHOLDER = [{ width: 12, height: 7 }, { width: 8, height: 12 }, { width: 17, height: 10 }];

// state.mode: empty | ready | busy | done | error
let state = { mode: 'empty', boards: [], docId: null };
let primary = null, secondary = null;

const sizeOf = (boards, mode) => {
  const w = boards.map((b) => b.width), h = boards.map((b) => b.height);
  return mode === 'largest' ? [Math.max(...w), Math.max(...h)] : [w[0], h[0]];
};
const mixed = (boards) => boards.some((b) => b.width !== boards[0].width || b.height !== boards[0].height);

function drawStage(boards) {
  const stage = $('stage'), shown = boards.length ? boards : PLACEHOLDER;
  const canvas = boards.length ? sizeOf(boards, options.canvas) : [0, 0];
  const all = [...shown.map((b) => [b.width, b.height]), canvas];
  const scale = Math.min(72 / Math.max(...all.map((a) => a[0])), 64 / Math.max(...all.map((a) => a[1])));
  stage.innerHTML = '';
  const add = ([w, h], cls) => {
    const el = document.createElement('div');
    el.className = cls;
    Object.assign(el.style, { left: '0px', top: '0px', width: `${Math.max(4, Math.round(w * scale))}px`, height: `${Math.max(4, Math.round(h * scale))}px` });
    stage.appendChild(el);
  };
  shown.forEach((b) => add([b.width, b.height], 'frame'));
  if (boards.length) add(canvas, 'frame canvas');
}

function setButton(id, label, handler) {
  const el = $(id);
  el.textContent = label || '';
  el.classList.toggle('hidden', !label);
  el.classList.toggle('off', !!label && !handler);
  el.setAttribute('aria-disabled', String(!handler));
  if (id === 'primary') primary = handler; else secondary = handler;
}

function render() {
  const { mode, boards } = state, ready = mode === 'ready';
  $('app').className = mode;
  drawStage(boards);
  $('frame').classList.toggle('hidden', !(ready && mixed(boards)));
  $('options').classList.toggle('hidden', !ready);
  $('footnote').classList.toggle('hidden', !ready);
  for (const id of ['first', 'largest']) {
    const on = options.canvas === id;
    $(id).classList.toggle('on', on);
    $(id).setAttribute('aria-checked', String(on));
    if (boards.length) $(id).querySelector('.segment-size').textContent = size(...sizeOf(boards, id));
  }
  $('groupMasks').classList.toggle('hidden', !options.clip);
  for (const id of ['clip', 'groupMasks', 'backgrounds', 'unlock']) {
    $(id).classList.toggle('on', options[id]);
    $(id).setAttribute('aria-checked', String(options[id]));
  }
  $('notes').innerHTML = '';
  const note = (text) => { const el = document.createElement('div'); el.className = 'note'; el.textContent = text; $('notes').appendChild(el); };
  const text = (title, subtitle) => { $('title').textContent = title; $('subtitle').textContent = subtitle; };

  if (mode === 'empty') {
    text('Nenhuma artboard', state.name ? `${state.name} não tem artboards.` : 'Abra um PSD com artboards para começar.');
    setButton('primary', 'Converter cópia', null); setButton('secondary', '');
  } else if (ready) {
    text(boards.length === 1 ? '1 artboard' : `${boards.length} artboards`, state.name);
    if (options.canvas === 'first' && mixed(boards)) {
      const [w, h] = sizeOf(boards, 'first'), out = boards.filter((b) => b.width > w || b.height > h).length;
      if (out) note(`${out === 1 ? '1 artboard passa' : `${out} artboards passam`} do quadro. O conteúdo de fora fica nas layers.`);
    }
    setButton('primary', 'Converter cópia', convert); setButton('secondary', '');
  } else if (mode === 'busy') {
    text('Convertendo…', state.name);
    setButton('primary', 'Convertendo…', null); setButton('secondary', '');
  } else if (mode === 'done') {
    text('Pronto para o After Effects', `${state.count} ${state.count === 1 ? 'grupo' : 'grupos'} em ${size(...state.size)}.`);
    note(state.saved ? `Salvo como ${state.saved}.` : 'A cópia está aberta e ainda não foi salva.');
    note('No After Effects, importe como Composition – Retain Layer Sizes.');
    if (state.warnings.length) note(state.warnings.length === 1 ? 'Confira 1 item:' : `Confira ${state.warnings.length} itens:`);
    state.warnings.forEach(note);
    if (state.problem) note(state.problem);
    if (state.saved) { setButton('primary', 'Concluir', refresh); setButton('secondary', ''); }
    else { setButton('primary', 'Salvar PSD…', save); setButton('secondary', 'Agora não', refresh); }
  } else {
    text('Não deu para converter', 'Seu original não foi alterado.');
    note(state.problem);
    setButton('primary', 'Tentar de novo', refresh); setButton('secondary', 'Copiar diagnóstico', copyDiagnostic);
  }
}

async function refresh() {
  const doc = app.documents.length ? app.activeDocument : null;
  let next = { mode: 'empty', boards: [], docId: null };
  if (doc) {
    next = { mode: 'empty', boards: [], docId: doc.id, name: doc.name };
    try {
      next.boards = await engine.inspect(doc);
      if (next.boards.length) next.mode = 'ready';
    } catch (_) { /* Photoshop is mid-operation; the next event refreshes again. */ return; }
  }
  state = next; render();
}

async function convert() {
  const doc = app.activeDocument;
  state = { ...state, mode: 'busy' }; render();
  try {
    const r = await engine.convert(doc, { ...options });
    state = { mode: 'done', boards: state.boards, docId: r.doc.id, doc: r.doc, count: r.boards, size: r.size, warnings: r.warnings };
  } catch (error) {
    const problem = (error && error.message) || String(error);
    const host = require('uxp').host.version;
    state = { ...state, mode: 'error', problem, diagnostic: `Artboards 2 AE 2.0.1\nPhotoshop ${host}\n${problem}\n${(error && error.stack) || ''}` };
  }
  render();
}

async function save() {
  try {
    const name = `${state.doc.name.replace(/\.[^.]+$/, '')}.psd`;
    const file = await localFileSystem.getFileForSaving(name, { types: ['psd'] });
    if (!file) return;
    await core.executeAsModal(() => state.doc.saveAs.psd(file, { layers: true, alphaChannels: true, embedColorProfile: true }), { commandName: 'Salvar PSD' });
    state = { ...state, saved: file.name, problem: '' };
  } catch (error) {
    state = { ...state, problem: `Não foi possível salvar: ${(error && error.message) || error}. A cópia continua aberta.` };
  }
  render();
}

async function copyDiagnostic() {
  await navigator.clipboard.setContent({ 'text/plain': state.diagnostic });
  $('secondary').textContent = 'Diagnóstico copiado';
}

function press(id, handler) {
  $(id).addEventListener('click', handler);
  $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); } });
}

document.addEventListener('DOMContentLoaded', () => {
  press('first', () => { options.canvas = 'first'; render(); });
  press('largest', () => { options.canvas = 'largest'; render(); });
  for (const id of ['clip', 'groupMasks', 'backgrounds', 'unlock']) press(id, () => { options[id] = !options[id]; render(); });
  press('primary', () => primary && primary());
  press('secondary', () => secondary && secondary());
  let timer = null;
  // Results stay on screen until dismissed or until another document is activated.
  action.addNotificationListener(['open', 'close', 'select', 'make', 'delete', 'newDocument', 'editArtboardEvent', 'undoEvent', 'move'], () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (state.mode === 'busy') return;
      const id = app.documents.length ? app.activeDocument.id : null;
      if (['done', 'error'].includes(state.mode) && id === state.docId) return;
      refresh();
    }, 250);
  });
  // Scripts and some host actions close or switch documents without a notification.
  // A cheap poll catches those so the panel never shows a document that is gone.
  setInterval(() => {
    if (state.mode === 'busy') return;
    const id = app.documents.length ? app.activeDocument.id : null;
    if (['done', 'error'].includes(state.mode)) {
      // Keep the result on screen while its document is still open.
      if (app.documents.some((d) => d.id === state.docId)) return;
    }
    if (id !== state.docId || ['done', 'error'].includes(state.mode)) refresh();
  }, 1000);
  render(); refresh();
});

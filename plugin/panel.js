/* Copyright (c) 2026 @mooshmassacre. See LICENSE.md. */
(function () {
  'use strict';
  var cep = window.__adobe_cep__;
  var busy = false;
  var ready = false;
  var refreshing = false;
  var $ = function (id) { return document.getElementById(id); };
  var controls = ['clip', 'bg', 'unlock', 'save'];
  function lock(value) {
    busy = value;
    controls.forEach(function (id) { $(id).disabled = value; });
    $('refresh').disabled = value;
    $('convert').disabled = value || !ready;
    $('convert').textContent = value ? 'Convertendo…' : 'Converter artboards ↗';
  }
  function show(kind, title, message, diagnostic) {
    $('result').hidden = false;
    $('result').setAttribute('data-kind', kind);
    $('result-title').textContent = title;
    $('status').textContent = message;
    $('details').hidden = !diagnostic;
    $('diagnostic').value = diagnostic || '';
  }
  function host(code, callback) {
    if (!cep) return callback(new Error('Abra o painel no Photoshop para converter.'));
    try {
      cep.evalScript(code, function (raw) {
        try {
          if (!raw || raw === 'EvalScript error.') throw new Error('Não foi possível comunicar com o Photoshop. Reabra o painel.');
          var result = JSON.parse(raw);
        } catch (error) { callback(error); return; }
        callback(null, result);
      });
    } catch (error) { callback(error); }
  }
  function refresh() {
    if (busy || refreshing) return;
    if (!cep) {
      $('doc-name').textContent = 'Prévia do painel';
      $('doc-info').textContent = 'Instale a extensão para conectar ao Photoshop.';
      ready = false; lock(false); return;
    }
    refreshing = true;
    $('convert').disabled = true;
    host('A2AE.info()', function (error, info) {
      refreshing = false;
      ready = !error && info && info.status === 'ready';
      $('doc-name').textContent = error ? 'Photoshop indisponível' : info.name || 'Nenhum documento aberto';
      $('doc-info').textContent = error ? error.message : info.message;
      lock(false);
    });
  }
  $('convert').addEventListener('click', function () {
    if (busy || !ready) return;
    var args = controls.map(function (id) { return $(id).checked ? 'true' : 'false'; }).join(',');
    lock(true);
    show('working', 'Preparando a cópia', 'Aguarde a conversão. Os diálogos de salvamento aparecem no Photoshop.');
    // Only literal booleans cross the evalScript boundary; names and paths never become code.
    host('A2AE.run(' + args + ')', function (error, result) {
      if (error) show('error', 'Falha de comunicação', error.message);
      else if (result.status === 'success') show('success', 'Cópia convertida', result.message);
      else if (result.status === 'cancelled') show('notice', 'Operação cancelada', result.message);
      else show('error', 'Conversão interrompida', result.message, result.diagnostic);
      ready = false; lock(false); refresh();
    });
  });
  $('refresh').addEventListener('click', refresh);
  window.addEventListener('focus', refresh);
  $('license').addEventListener('click', function () {
    var url = 'https://github.com/mooshmassacre/artboards-2-ae/blob/main/LICENSE';
    if (window.cep && window.cep.util) window.cep.util.openURLInDefaultBrowser(url);
    else show('notice', 'Licença proprietária', 'Titular: @mooshmassacre. Consulte LICENSE.md no pacote. Uso comercial: gustavo@mooshmassacre.studio.');
  });
  refresh();
}());

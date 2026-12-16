#!/bin/bash
# Runs the UXP engine in Photoshop on the active document. Usage: run-engine.sh first|largest [true|false: group masks]
# The report travels in the converted document's caption metadata.
cd "$(dirname "$0")/../.." || exit 1
mkdir -p work
{ echo "const engine = (function (module) {"; cat uxp/src/engine.js; echo "return module.exports; }({ exports: {} }));"; cat <<JS
async function main(){
  const {app,core,action}=require('photoshop');
  let report; const source=app.activeDocument;
  try { const r=await engine.convert(source,{canvas:'$1',clip:true,groupMasks:${2:-true},backgrounds:true,unlock:true});
    report='OK '+r.size.join('x')+' avisos='+JSON.stringify(r.warnings);
  } catch(e){ report='FALHA '+(e.stack||e.message||e)+' :: '+e.message; }
  await core.executeAsModal(()=>action.batchPlay([{_obj:'set',_target:[{_ref:'property',_property:'fileInfo'},{_ref:'document',_enum:'ordinal',_value:'targetEnum'}],to:{_obj:'fileInfo',caption:report}}],{}),{commandName:'report'});
}
await main();
JS
} > work/run.psjs
open -g -a "Adobe Photoshop 2027" "$PWD/work/run.psjs"

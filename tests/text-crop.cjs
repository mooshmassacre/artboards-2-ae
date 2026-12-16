const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),util=require('node:util');
const source=fs.readFileSync('outputs/Artboards 2 AE 1.0.4-rc.9.jsx','utf8');
class Descriptor {
 constructor(data={}) {this.data=data;}
 hasKey(k){return k in this.data;} getBoolean(k){return this.data[k];}
 getObjectValue(k){if(!this.hasKey(k))throw Error('missing '+k);return new Descriptor(this.data[k]);}
 getUnitDoubleType(k){return this.data[k].unit;}getUnitDoubleValue(k){return this.data[k].value;}
 getType(k){return typeof this.data[k]==='object'?'unit':'double';}getDouble(k){return this.data[k];}
 toStream(){return JSON.stringify(this.data);}fromStream(s){this.data=JSON.parse(s);}
 erase(k){delete this.data[k];}isEqual(d){return util.isDeepStrictEqual(this.data,d.data);}
}
const unit=(value,u='pixelsUnit')=>({value,unit:u});
const box={left:unit(0),top:unit(0),right:unit(718),bottom:unit(182)};
const data={hasUserMask:false,hasVectorMask:false,hasFilterMask:false,textKey:{textKey:'TEXTO DE EXEMPLO',textClickPoint:{horizontal:unit(50,'percentUnit'),vertical:unit(30,'percentUnit')},transform:{xx:1,xy:0,yx:0,yy:1,tx:0,ty:0},bounds:box,boundingBox:box,textStyleRange:[{font:'Font-Regular',size:60}],textShape:[{type:'box',bounds:[0,0,718,182]}]}};
let width=4288,height=1080;
const c={S:x=>x,C:x=>x,desc:()=>new Descriptor(data),copy:{width:{as:()=>width},height:{as:()=>height},resolution:72},ActionDescriptor:Descriptor,DescValueType:{UNITDOUBLE:'unit'},near:(a,b)=>Math.abs(a-b)<=.05,num:(d,k)=>d.getType(k)==='unit'?d.getUnitDoubleValue(k):d.getDouble(k)};
vm.createContext(c);vm.runInContext(source.slice(source.indexOf("    var textReadReason = ''"),source.indexOf('    function checkPositions(')),c);
const before=c.textGeometry(18);assert(before);
// The crop changes both origin and canvas width: normalize percentages to pixels.
width=1280;data.textKey.textClickPoint.horizontal.value=(2144-1864)/1280*100;
const after=c.textGeometry(18);assert(c.sameTextGeometry(before,after,-1864,0));
c.textGeometry=()=>after;
const actual=[279,293,998,474],expected=[280,293,998,475],rec={id:18,textCrop:before};
assert(c.textCropRounding(rec,actual,expected,-1864,0));
assert(!c.textCropRounding({},actual,expected,-1864,0));
assert(!c.textCropRounding(rec,[278,293,998,474],expected,-1864,0));
after.anchor[0]+=1;assert(!c.textCropRounding(rec,actual,expected,-1864,0));after.anchor[0]-=1;
after.matrix[0]=1.001;assert(!c.sameTextGeometry(before,after,-1864,0));after.matrix[0]=1;
after.stable.data.textKey+='!';assert(!c.sameTextGeometry(before,after,-1864,0));after.stable.data.textKey=before.stable.data.textKey;
after.stable.data.textStyleRange[0].size=61;assert(!c.sameTextGeometry(before,after,-1864,0));after.stable.data.textStyleRange[0].size=60;
after.stable.data.textShape[0].bounds[2]=719;assert(!c.sameTextGeometry(before,after,-1864,0));after.stable.data.textShape[0].bounds[2]=718;
after.boxes.bounds[2]+=2;assert(!c.sameTextGeometry(before,after,-1864,0));after.boxes.bounds[2]-=2;
// Recreate the real reader to verify masks and unavailable metadata are rejected.
vm.runInContext(source.slice(source.indexOf("    var textReadReason = ''"),source.indexOf('    function sameTextGeometry(')),c);
data.hasUserMask=true;assert.equal(c.textGeometry(18),null);data.hasUserMask=false;
delete data.textKey.textClickPoint;assert.equal(c.textGeometry(18),null);
console.log('PASS text crop: reported 1px bounds, canvas percentage normalization, strict non-crop bounds, >1px change, real shift, scale, content, styles, paragraph shape, local glyph extent, masks and missing metadata');

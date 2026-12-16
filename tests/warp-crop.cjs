const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),util=require('node:util');
const source=fs.readFileSync('outputs/Artboards 2 AE 1.0.4-rc.9.jsx','utf8');
class Descriptor {
 constructor(data={}){this.data=data;}
 get count(){return Object.keys(this.data).length;}
 hasKey(k){return k in this.data;}
 getObjectType(){return 'rectangle';}
 getObjectValue(k){return new Descriptor(this.data[k]);}
 getType(){return 'double';}
 getDouble(k){return this.data[k];}
 toStream(){return JSON.stringify(this.data);}
 fromStream(s){this.data=JSON.parse(s);}
 erase(k){delete this.data[k];}
 isEqual(other){return util.isDeepStrictEqual(this.data,other.data);}
}
const c={S:x=>x,DescValueType:{UNITDOUBLE:'unit'},ActionDescriptor:Descriptor,near:(a,b)=>Math.abs(a-b)<=.05,num:(d,k)=>d.getDouble(k)};
vm.createContext(c);
vm.runInContext(source.slice(source.indexOf('    function sameWarp('),source.indexOf('    function smartCropRounding(')),c);
const a=new Descriptor({warpStyle:'warpNone',bounds:{left:1657,top:101,right:3192,bottom:964},warpValue:0,mesh:{points:[1,2]}});
const b=new Descriptor({mesh:{points:[1,2]},warpValue:0,bounds:{bottom:964,right:1172,top:101,left:-363},warpStyle:'warpNone'});
assert(c.sameWarp(a,b,-2020,0));
assert.equal(a.data.bounds.left,1657);assert.equal(b.data.bounds.left,-363);
b.data.warpValue=1;assert(!c.sameWarp(a,b,-2020,0));b.data.warpValue=0;
b.data.mesh.points[0]=2;assert(!c.sameWarp(a,b,-2020,0));b.data.mesh.points[0]=1;
b.data.bounds.right+=1;assert(!c.sameWarp(a,b,-2020,0));b.data.bounds.right-=1;
assert(!c.sameWarp(a,null,-2020,0));assert(c.sameWarp(null,null,-2020,0));
assert(c.sameWarp(a,new Descriptor(JSON.parse(a.toStream())),-2020,0));
const before={transform:[1657,101,3192,101,3192,964,1657,964],nonAffineTransform:[1657,101,3192,101,3192,964,1657,964],warp:a,quilt:null,filters:new Descriptor()};
const after={transform:[-363,101,1172,101,1172,964,-363,964],nonAffineTransform:[-363,101,1172,101,1172,964,-363,964],warp:b,quilt:null,filters:new Descriptor()};
assert(c.sameSmartGeometry(before,after,-2020,0));
after.transform[2]+=1;assert(!c.sameSmartGeometry(before,after,-2020,0));after.transform[2]-=1;
b.data.mesh.points[0]=3;assert(!c.sameSmartGeometry(before,after,-2020,0));
console.log('PASS crop-origin warp rectangle, descriptor property ordering, parameters, mesh, bounds, missing warp, unchanged metadata and reported smart-object corners');

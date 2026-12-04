const any = new Proxy(function(){}, { get:(t,k)=> k===Symbol.toPrimitive ? ()=>0 : k==='then' ? undefined : any, set:()=>true, apply:()=>any, construct:()=>any });
export class GLTFLoader { loadAsync(){ return Promise.resolve({ scene: any }); } }

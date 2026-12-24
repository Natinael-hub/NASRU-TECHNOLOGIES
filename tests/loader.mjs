import {registerHooks} from 'node:module'
registerHooks({resolve(specifier,context,next){
 if(specifier==='server-only')return {url:'data:text/javascript,export {}',shortCircuit:true}
 if(specifier==='@/lib/assistant-server')return {url:new URL('../src/lib/assistant-server.ts',import.meta.url).href,shortCircuit:true}
 return next(specifier,context)
}})

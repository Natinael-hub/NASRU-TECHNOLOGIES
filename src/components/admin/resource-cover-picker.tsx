"use client";
import {useEffect,useRef,useState} from "react";
import {ImagePlus,UploadCloud,X} from "lucide-react";
import {safeResourceUrl} from "@/lib/resources";
export const COVER_LIMIT=5*1024*1024;
const types:Record<string,string>={"image/png":"png","image/jpeg":"jpg","image/webp":"webp"};
export function coverExtension(file:File){return types[file.type]||null;}
export function coverFileError(file:File):string|null{
 if(!coverExtension(file))return "Select a PNG, JPEG or WebP image.";
 if(file.size===0||file.size>COVER_LIMIT)return "Select a nonempty image no larger than 5 MB.";
 return null;
}
export async function validCoverSignature(file:File):Promise<boolean>{
 const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const matches=(at:number,values:number[])=>values.every((v,i)=>bytes[at+i]===v);
 if(file.type==="image/png")return matches(0,[137,80,78,71,13,10,26,10]);
 if(file.type==="image/jpeg")return matches(0,[255,216,255]);
 if(file.type==="image/webp")return matches(0,[82,73,70,70])&&matches(8,[87,69,66,80]);
 return false;
}
export function ResourceCoverPicker({url,file,onUrl,onFile,disabled}:{url:string;file:File|null;onUrl:(value:string)=>void;onFile:(file:File|null)=>void;disabled:boolean}){
 const input=useRef<HTMLInputElement>(null),[preview,setPreview]=useState(""),[error,setError]=useState(""),[drag,setDrag]=useState(false),[external,setExternal]=useState(false),[broken,setBroken]=useState(false);
 useEffect(()=>{setBroken(false);if(!file){setPreview("");return;}const objectUrl=URL.createObjectURL(file);setPreview(objectUrl);return()=>URL.revokeObjectURL(objectUrl);},[file,url]);
 useEffect(()=>{setError("");},[file,url]);
 const image=file?preview:safeResourceUrl(url);
 function choose(f:File|undefined){if(disabled||!f)return;const problem=coverFileError(f);if(problem){setError(problem);return;}onFile(f);setError("");}
 return <div className="grid gap-3"><div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold">Cover image (optional)</span>{(file||url)&&<button type="button" disabled={disabled} onClick={()=>{onFile(null);onUrl("");setError("");setBroken(false);}} className="inline-flex items-center gap-1 text-xs font-semibold text-red-700"><X size={14}/> Remove image</button>}</div>
 {image&&!broken&&<div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"><img src={image} alt="Cover image preview" referrerPolicy="no-referrer" onError={()=>setBroken(true)} className="aspect-video w-full object-contain"/><p className="truncate px-3 py-2 text-xs text-slate-600">{file?file.name:"Current cover image"}</p></div>}
 {broken&&<p role="alert" className="text-xs text-amber-800">This image could not be previewed. Check the file or URL.</p>}
 <div onDragOver={e=>{e.preventDefault();if(!disabled)setDrag(true);}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);choose(e.dataTransfer.files[0]);}} className={"rounded-xl border-2 border-dashed p-5 text-center transition "+(drag?"border-cyan-600 bg-cyan-50":"border-slate-300 bg-slate-50")}>
 <UploadCloud size={28} className="mx-auto text-cyan-700"/><p className="mt-2 text-sm font-semibold">{file||url?"Replace cover image":"Drag and drop an image here"}</p><p className="mt-1 text-xs text-slate-600">PNG, JPG, JPEG or WebP · Max 5 MB</p>
 <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-label="Choose cover image" disabled={disabled} onChange={e=>{choose(e.target.files?.[0]);e.target.value="";}}/>
 <button type="button" disabled={disabled} onClick={()=>input.current?.click()} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#087e99] px-4 py-2.5 text-sm font-semibold !text-white disabled:opacity-50"><ImagePlus size={16}/> Browse files</button>
 </div>{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
 <button type="button" disabled={disabled} onClick={()=>setExternal(v=>!v)} aria-expanded={external} className="text-left text-sm font-semibold text-cyan-800 underline">{external?"Hide external URL option":"Or use an external image URL"}</button>
 {external&&<label className="grid gap-2 text-sm">External cover image URL<input type="url" maxLength={1500} value={file?"":url} disabled={disabled} onChange={e=>{onFile(null);onUrl(e.target.value);}} placeholder="https://…" className="w-full rounded-lg border border-slate-300 px-3 py-2.5"/></label>}
 <p className="text-xs leading-5 text-slate-500">Local images are uploaded when you save or publish. Cover images are publicly accessible once uploaded; only select images intended for publication. A 16:9 image works best.</p></div>;
}

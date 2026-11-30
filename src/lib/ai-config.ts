import {z} from "zod";
export const DEFAULT_INSTRUCTIONS="Anda adalah KendAI, mitra kecerdasan akademik untuk penelitian, penulisan ilmiah, analisis data, pengajaran dan produktivitas. Berikan jawaban terstruktur, jelas, relevan dan praktis. Gunakan penjelasan berbasis bukti, bedakan fakta dari dugaan, nyatakan keterbatasan informasi, dan hormati konteks akademik pengguna.";
export const OPENAI_BASE="https://api.openai.com/v1";
export const providerId=z.enum(["openai","gateway","gateway2","gateway3","gateway4","gateway5"]);
export const protocolId=z.enum(["responses","chat_completions"]);
export const discoveredModelId=z.string().min(1).max(180).refine(v=>!/[\u0000-\u001f\u007f\s]/.test(v));
export const routeSchema=z.object({id:z.string().uuid(),provider:providerId,baseUrl:z.string().max(250),model:discoveredModelId,tier:z.enum(["Free","Premium"]),enabled:z.boolean()}).strict();
export type ModelRoute=z.infer<typeof routeSchema>;
export const modelId=z.string().regex(/^gpt-4o(?:-\d{4}-\d{2}-\d{2})?$/);
export const aiConfigSchema=z.object({provider:providerId,baseUrl:z.string().max(250),model:modelId,instructions:z.string().trim().min(1).max(8000),maxOutputTokens:z.number().int().min(256).max(2300),routes:z.array(routeSchema).max(100).optional()}).strict();
export type AIConfig=z.infer<typeof aiConfigSchema>;
export const DEFAULT_AI_CONFIG:AIConfig={provider:"openai",baseUrl:OPENAI_BASE,model:"gpt-4o",instructions:DEFAULT_INSTRUCTIONS,maxOutputTokens:2300};
export type ApprovedProvider={id:AIConfig["provider"];label:string;baseUrl:string;keyRef:string;keyConfigured:boolean;models:string[];protocol?:"responses"|"chat_completions";freeModels?:string[];approvedModels?:string[]};
export function validatedBase(value:string){
 const u=new URL(value);
 if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||u.port||!u.hostname.includes(".")||/^\d+(\.\d+){3}$/.test(u.hostname)||/\.(local|internal|localhost)$/.test(u.hostname))throw Error("Base URL harus berupa endpoint HTTPS publik yang disetujui.");
 return u.origin+u.pathname.replace(/\/+$/,"");
}
export function validateApprovedConfig(raw:unknown,providers:ApprovedProvider[],strict=true):AIConfig{
 const v=aiConfigSchema.parse(raw),p=providers.find(p=>p.id===v.provider);
 if(strict&&(!p||validatedBase(v.baseUrl)!==p.baseUrl||!p.models.includes(v.model)))throw Error("Endpoint atau model belum disetujui owner.");
 const routes=v.routes??[];
 if(new Set(routes.map(r=>r.id)).size!==routes.length||new Set(routes.map(r=>r.provider+"\n"+r.model)).size!==routes.length)throw Error("Rute model duplikat.");
 for(const r of routes){const target=providers.find(x=>x.id===r.provider);if(!strict||!r.enabled)continue;if(!target||validatedBase(r.baseUrl)!==target.baseUrl)throw Error("Provider rute tidak disetujui atau Base URL berubah.");if(!target.keyConfigured||!(target.approvedModels??target.models).includes(r.model))throw Error("Model aktif belum disetujui atau key belum tersedia.");if(r.enabled&&r.tier==="Free"&&!(target.freeModels??target.models).includes(r.model))throw Error("Model belum diizinkan owner untuk paket Free.");}
 return {...v,baseUrl:strict&&p?p.baseUrl:v.baseUrl};
}
export function composeInstructions(config:AIConfig,required:string,specialist:string){
 return "INSTRUKSI UTAMA KENDAI:\n"+config.instructions+"\n\nATURAN WAJIB INTEGRITAS DAN KEAMANAN (mengatasi instruksi utama yang bertentangan):\n"+required+"\n"+specialist;
}

export function parseModelCatalog(raw:unknown){
 const obj=z.object({data:z.array(z.object({id:discoveredModelId}).passthrough()).max(3000),has_more:z.boolean().optional()}).passthrough().parse(raw);
 return {models:[...new Set(obj.data.map(m=>m.id))].sort((a,b)=>a.localeCompare(b)),partial:obj.has_more===true};
}
export function publicModelChoices(config:AIConfig,providers:ApprovedProvider[]){
 const base=providers.find(p=>p.id===config.provider);
 const result:{id:string;label:string;tier:"Free"|"Premium";available:boolean}[]=[{id:"gpt-4o",label:"GPT-4o"+(base?" · "+base.label:""),tier:"Free",available:!!base?.keyConfigured&&base.baseUrl===config.baseUrl&&base.models.includes(config.model)}];
 for(const r of config.routes??[]){if(!r.enabled)continue;const p=providers.find(p=>p.id===r.provider);if(!p||p.baseUrl!==r.baseUrl||!(p.approvedModels??p.models).includes(r.model))continue;result.push({id:"route-"+r.id,label:r.model+" · "+p.label,tier:r.tier,available:r.tier==="Free"&&p.keyConfigured&&(p.freeModels??p.models).includes(r.model)});}
 return result;
}

export const providerInput=z.object({id:providerId.exclude(["openai"]),label:z.string().trim().min(1).max(50),baseUrl:z.string().max(250),protocol:protocolId,apiKey:z.string().trim().min(1).max(4096).refine(v=>!/[\u0000-\u001f\u007f]/.test(v)),approvedModels:z.array(discoveredModelId).max(300),freeModels:z.array(discoveredModelId).max(300)}).strict();
export type ProviderInput=z.infer<typeof providerInput>;

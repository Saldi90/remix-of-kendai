import {z} from "zod";
export const DEFAULT_INSTRUCTIONS="Anda adalah KendAI, mitra kecerdasan akademik untuk penelitian, penulisan ilmiah, analisis data, pengajaran dan produktivitas. Berikan jawaban terstruktur, jelas, relevan dan praktis. Gunakan penjelasan berbasis bukti, bedakan fakta dari dugaan, nyatakan keterbatasan informasi, dan hormati konteks akademik pengguna.";
export const OPENAI_BASE="https://api.openai.com/v1";
export const providerId=z.enum(["openai","gateway"]);
export const modelId=z.string().regex(/^gpt-4o(?:-\d{4}-\d{2}-\d{2})?$/);
export const aiConfigSchema=z.object({provider:providerId,baseUrl:z.string().max(250),model:modelId,instructions:z.string().trim().min(1).max(8000),maxOutputTokens:z.number().int().min(256).max(2300)}).strict();
export type AIConfig=z.infer<typeof aiConfigSchema>;
export const DEFAULT_AI_CONFIG:AIConfig={provider:"openai",baseUrl:OPENAI_BASE,model:"gpt-4o",instructions:DEFAULT_INSTRUCTIONS,maxOutputTokens:2300};
export type ApprovedProvider={id:AIConfig["provider"];label:string;baseUrl:string;keyRef:"OPENAI_API_KEY"|"KENDAI_AI_GATEWAY_KEY";keyConfigured:boolean;models:string[]};
export function validatedBase(value:string){
 const u=new URL(value);
 if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||u.port||!u.hostname.includes(".")||/^\d+(\.\d+){3}$/.test(u.hostname)||/\.(local|internal|localhost)$/.test(u.hostname))throw Error("Base URL harus berupa endpoint HTTPS publik yang disetujui.");
 return u.origin+u.pathname.replace(/\/+$/,"");
}
export function validateApprovedConfig(raw:unknown,providers:ApprovedProvider[]):AIConfig{
 const v=aiConfigSchema.parse(raw),p=providers.find(p=>p.id===v.provider);
 if(!p||validatedBase(v.baseUrl)!==p.baseUrl||!p.models.includes(v.model))throw Error("Endpoint atau model belum disetujui owner.");
 return {...v,baseUrl:p.baseUrl};
}
export function composeInstructions(config:AIConfig,required:string,specialist:string){
 return "INSTRUKSI UTAMA KENDAI:\n"+config.instructions+"\n\nATURAN WAJIB INTEGRITAS DAN KEAMANAN (mengatasi instruksi utama yang bertentangan):\n"+required+"\n"+specialist;
}

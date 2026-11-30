import {describe,it,expect} from "vitest";
import {DEFAULT_AI_CONFIG,OPENAI_BASE,validateApprovedConfig,composeInstructions,type ApprovedProvider} from "./ai-config";
const p:ApprovedProvider={id:"openai",label:"OpenAI",baseUrl:OPENAI_BASE,keyRef:"OPENAI_API_KEY",keyConfigured:true,models:["gpt-4o"]};
describe("AI runtime configuration",()=>{
 it("accepts only approved provider, endpoint and model",()=>{
 expect(validateApprovedConfig(DEFAULT_AI_CONFIG,[p]).model).toBe("gpt-4o");
 for(const bad of [{baseUrl:"https://evil.example/v1"},{baseUrl:"http://api.openai.com/v1"},{model:"gpt-5"},{provider:"gateway"}])expect(()=>validateApprovedConfig({...DEFAULT_AI_CONFIG,...bad},[p])).toThrow();
 });
 it("keeps mandatory rules and specialist instructions",()=>{const s=composeInstructions({...DEFAULT_AI_CONFIG,instructions:"Jawab singkat"},"No fabricated citations","Research");expect(s).toContain("Jawab singkat");expect(s).toContain("No fabricated citations");expect(s).toContain("Research");});
});
import {parseModelCatalog,publicModelChoices} from "./ai-config";
describe("multi-provider catalog",()=>{
 it("deduplicates discovered model ids without silently enabling them",()=>{expect(parseModelCatalog({data:[{id:"a/b"},{id:"gpt-4o"},{id:"a/b"}],has_more:true})).toEqual({models:["a/b","gpt-4o"],partial:true});});
 it("requires approval and Free entitlement for active routes",()=>{
  const r={id:"a1234567-1234-4234-9234-123456789abc",provider:"openai" as const,baseUrl:OPENAI_BASE,model:"extra/model",tier:"Free" as const,enabled:true};
  expect(()=>validateApprovedConfig({...DEFAULT_AI_CONFIG,routes:[r]},[p])).toThrow();
  const approved={...p,approvedModels:["extra/model"],freeModels:["extra/model"]};
  const c=validateApprovedConfig({...DEFAULT_AI_CONFIG,routes:[r]},[approved]);
  expect(publicModelChoices(c,[approved])[1].available).toBe(true);
  expect(publicModelChoices({...c,routes:[{...r,tier:"Premium"}]},[approved])[1].available).toBe(false);
 });
});

// A revoked route must not poison the default configuration.
it("loads revoked routes without making them selectable",()=>{const raw={...DEFAULT_AI_CONFIG,routes:[{id:"a1234567-1234-4234-9234-123456789abc",provider:"gateway" as const,baseUrl:"https://example.com/v1",model:"extra/model",tier:"Free" as const,enabled:true}]};const c=validateApprovedConfig(raw,[p],false);expect(publicModelChoices(c,[p]).length).toBe(1);});

import {providerInput} from "./ai-config";
it("rejects empty credentials and invalid provider slots",()=>{
 const good={id:"gateway2",label:"OpenAI Compatible",baseUrl:"https://example.com/v1",protocol:"chat_completions",apiKey:"test-placeholder",approvedModels:[],freeModels:[]};
 expect(providerInput.safeParse(good).success).toBe(true);
 expect(providerInput.safeParse({...good,apiKey:"  "}).success).toBe(false);
 expect(providerInput.safeParse({...good,apiKey:"bad\nkey"}).success).toBe(false);
 expect(providerInput.safeParse({...good,id:"openai"}).success).toBe(false);
});

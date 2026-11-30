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
import {describe,it,expect} from "vitest";
import {KENDAI_SUPABASE_URL,requireProjectUrl,requirePublishableKey,supabaseFetch} from "./project";
describe("KendAI project boundary",()=>{
 it("pins the configured owner project",()=>{expect(requireProjectUrl(undefined)).toBe(KENDAI_SUPABASE_URL);expect(requireProjectUrl(KENDAI_SUPABASE_URL+"/")).toBe(KENDAI_SUPABASE_URL);expect(()=>requireProjectUrl("https://another.supabase.co")).toThrow();});
 it("rejects secrets in public settings",()=>{expect(()=>requirePublishableKey("sb_secret_example")).toThrow();expect(requirePublishableKey(undefined)).toMatch(/^sb_publishable_/);});
 it("prevents credential forwarding to another origin",()=>{expect(()=>supabaseFetch(KENDAI_SUPABASE_URL,"sb_publishable_test")("https://example.com")).toThrow();});
});

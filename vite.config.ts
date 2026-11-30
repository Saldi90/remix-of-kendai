import {defineConfig,loadEnv} from "vite";
import {tanstackStart} from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import {nitro} from "nitro/vite";

export default defineConfig(({mode})=>{
 // Load local .env for server development, never inject these into client define.
 for(const [name,value] of Object.entries(loadEnv(mode,process.cwd(),""))){
  if(/^(SUPABASE_|KENDAI_|OPENAI_|OPENALEX_|CROSSREF_|SLIDE_IMAGE_)/.test(name)&&process.env[name]===undefined)process.env[name]=value;
 }
 return {
  plugins:[tsconfigPaths(),tailwindcss(),tanstackStart({server:{entry:"server"}}),nitro(),react()],
  resolve:{dedupe:["react","react-dom","@tanstack/react-router","@tanstack/react-query"]},
 };
});

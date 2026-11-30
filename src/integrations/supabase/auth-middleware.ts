import {createMiddleware} from "@tanstack/react-start";
import {getRequest} from "@tanstack/react-start/server";
export const requireSupabaseAuth=createMiddleware({type:"function"}).server(async({next})=>{
 const token=/^Bearer ([^\s,]+)$/.exec(getRequest()?.headers.get("authorization")??"")?.[1];
 if(!token||token.split(".").length!==3)throw Error("Unauthorized: Invalid bearer token");
 const {userSupabase}=await import("./client.server");
 const supabase=userSupabase(token);
 const {data,error}=await supabase.auth.getClaims(token);
 if(error||!data?.claims?.sub||data.claims["is_anonymous"]===true)throw Error("Unauthorized: Invalid session");
 return next({context:{supabase,userId:data.claims.sub,claims:data.claims,token}});
});

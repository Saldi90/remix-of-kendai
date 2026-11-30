import {createFileRoute} from "@tanstack/react-router";
import {metadata} from "@/lib/kendai";
import {RoleDashboard} from "@/components/kendai/role-dashboard";
export const Route=createFileRoute("/admin")({
 head:()=>metadata("KendAI Management","Dashboard berdasarkan role yang terverifikasi."),
 component:RoleDashboard,
});

export const DEVELOPER_ROLES=["owner","admin","developer"] as const;
export type DeveloperRole=typeof DEVELOPER_ROLES[number];
// UI convenience only. The server independently rechecks the authenticated role.
export function canViewDeveloper(roles:readonly string[]){return DEVELOPER_ROLES.some(role=>roles.includes(role));}
export function summarizeRequestCounts(total:number,completed:number,failed:number,cancelled:number){
 if([total,completed,failed,cancelled].some(v=>!Number.isSafeInteger(v)||v<0))throw Error("Jumlah permintaan tidak valid.");
 // Counts are independent queries and may be inconsistent during concurrent writes.
 const other=total-completed-failed-cancelled;
 return {total,completed,failed,cancelled,other:other>=0?other:null};
}

export type ProjectTask={id:string;title:string;due:string;done:boolean};
export type Project={title:string;tasks:ProjectTask[]};
export function validDue(s:string){if(!s)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const date=new Date(s+"T00:00:00Z");return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===s;}
export function parseProjectPlan(markdown:string):Project|null{
 const lines=markdown.split(/\r?\n/),start=lines.findIndex(s=>/^##\s+Rencana tugas\s*$/i.test(s.trim()));if(start<0)return null;
 const tasks:ProjectTask[]=[];
 for(const raw of lines.slice(start+1)){const s=raw.trim();if(/^##\s/.test(s))break;const m=/^[-*]\s+(.+?)\s*\|\s*(\d{4}-\d{2}-\d{2}|tanpa tenggat)\s*$/i.exec(s);if(!m)continue;const due=m[2].toLowerCase()==="tanpa tenggat"?"":m[2];if(!validDue(due))continue;tasks.push({id:"task-"+tasks.length,title:m[1].replace(/\*\*/g,"").slice(0,160),due,done:false});if(tasks.length>=12)break;}
 return tasks.length?{title:"Proyek akademik",tasks}:null;
}
export function validateProject(raw:unknown):Project{
 if(!raw||typeof raw!=="object")throw Error("Format proyek tidak valid.");
 const p=raw as Partial<Project>;if(typeof p.title!=="string"||!p.title.trim()||p.title.length>100||!Array.isArray(p.tasks)||p.tasks.length>100)throw Error("Proyek tidak valid.");
 const ids=new Set<string>();const tasks=p.tasks.map(t=>{if(!t||typeof t.id!=="string"||!t.id||t.id.length>80||ids.has(t.id)||typeof t.title!=="string"||!t.title.trim()||t.title.length>160||typeof t.due!=="string"||!validDue(t.due)||typeof t.done!=="boolean")throw Error("Tugas tidak valid.");ids.add(t.id);return {id:t.id,title:t.title,due:t.due,done:t.done};});
 return {title:p.title,tasks};
}

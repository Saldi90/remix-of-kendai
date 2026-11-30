export const DASHBOARD_ROLES=["owner","admin","developer","finance","support","content_manager","marketing","institution_admin","user"] as const;
export type DashboardRole=typeof DASHBOARD_ROLES[number];
export const PANELS=["overview","ai","ai_config","config","users","credits","finance","analytics","audit","support","content","marketing","institution","personal"] as const;
export type Panel=typeof PANELS[number];
type Definition={title:string;description:string;panels:readonly Panel[]};
export const DASHBOARDS:Record<DashboardRole,Definition>={
 owner:{title:"Owner Command Center",description:"Pengawasan bisnis, teknis, operasional dan keuangan KendAI.",panels:["overview","ai","ai_config","config","users","credits","finance","analytics","audit","content","marketing","support"]},
 admin:{title:"Admin Control Center",description:"Operasional, pengguna, layanan dan audit sistem.",panels:["overview","users","credits","analytics","audit","support","content"]},
 developer:{title:"Developer Console",description:"Model AI, penggunaan API, konfigurasi dan deployment.",panels:["ai","ai_config","config","analytics"]},
 finance:{title:"Finance Center",description:"Ledger kredit, anggaran dan pemantauan transaksi.",panels:["finance","credits"]},
 support:{title:"Support Desk",description:"Pemeriksaan akun berdasarkan UUID dan panduan penanganan masalah.",panels:["support"]},
 content_manager:{title:"Content Studio",description:"Katalog agent dan pengelolaan konten akademik.",panels:["content"]},
 marketing:{title:"Growth & Marketing",description:"Pertumbuhan profil dan aktivitas platform secara agregat.",panels:["marketing","analytics"]},
 institution_admin:{title:"Institution Workspace",description:"Ruang kerja institusi dengan isolasi data.",panels:["institution"]},
 user:{title:"My KendAI",description:"Penggunaan kredit, aktivitas pribadi dan akses agent.",panels:["personal"]},
};
export function validDashboardRoles(roles:readonly string[]):DashboardRole[]{return DASHBOARD_ROLES.filter(r=>roles.includes(r));}
export function canAccessPanel(roles:readonly string[],role:DashboardRole,panel:Panel){return roles.includes(role)&&DASHBOARDS[role].panels.includes(panel);}
export const PANEL_NAMES:Record<Panel,string>={overview:"Ringkasan",ai:"Manajemen AI",ai_config:"AI Configuration",config:"Konfigurasi",users:"Pengguna",credits:"Kredit",finance:"Keuangan",analytics:"Analitik",audit:"Audit log",support:"Bantuan akun",content:"Konten & Agent",marketing:"Pertumbuhan",institution:"Institusi",personal:"Akun saya"};

export function managementRoles(roles:readonly string[]):DashboardRole[]{return validDashboardRoles(roles).filter(role=>role!=="user");}
// Staff accounts use a distinct interface even when they also have the base user role.
export function workspaceRoles(roles:readonly string[]):DashboardRole[]{const staff=managementRoles(roles);return staff.length?staff:validDashboardRoles(roles);}
export function isDashboardPath(pathname:string){const p=pathname.replace(/\/+$/,"");return p==="/modules/dashboard"||p==="/modules/developer"||p==="/admin";}
export function shouldRedirectToManagement(roles:readonly string[],pathname:string){return managementRoles(roles).length>0&&!isDashboardPath(pathname)&&pathname.replace(/\/+$/,"")!=="/reset-password";}

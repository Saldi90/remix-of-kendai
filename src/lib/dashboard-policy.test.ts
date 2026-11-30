import {describe,it,expect} from "vitest";
import {canAccessPanel,DASHBOARD_ROLES,DASHBOARDS,validDashboardRoles} from "./dashboard-policy";
describe("role dashboard authorization",()=>{
 it("defines different menus for all roles",()=>{expect(DASHBOARD_ROLES.length).toBe(9);for(const role of DASHBOARD_ROLES)expect(DASHBOARDS[role].panels.length).toBeGreaterThan(0);});
 it("blocks cross-role requests and sensitive panels",()=>{expect(canAccessPanel(["developer"],"owner","finance")).toBe(false);expect(canAccessPanel(["developer"],"developer","users")).toBe(false);expect(canAccessPanel(["finance"],"finance","finance")).toBe(true);expect(canAccessPanel(["institution_admin"],"institution_admin","users")).toBe(false);expect(canAccessPanel(["user"],"user","personal")).toBe(true);expect(validDashboardRoles(["unknown","developer","user"])).toEqual(["developer","user"]);});
});
import {managementRoles,workspaceRoles,isDashboardPath,shouldRedirectToManagement} from "./dashboard-policy";
describe("separate management workspace",()=>{
 it("prioritizes staff roles and removes consumer navigation",()=>{expect(workspaceRoles(["developer","user"])).toEqual(["developer"]);expect(workspaceRoles(["user"])).toEqual(["user"]);expect(managementRoles(["finance","admin"])).toEqual(["admin","finance"]);expect(DASHBOARDS.institution_admin.panels).not.toContain("personal");});
 it("redirects staff without interfering with recovery or dashboard routes",()=>{expect(shouldRedirectToManagement(["developer"],"/")).toBe(true);expect(shouldRedirectToManagement(["developer"],"/history")).toBe(true);expect(shouldRedirectToManagement(["developer"],"/reset-password")).toBe(false);expect(shouldRedirectToManagement(["user"],"/")).toBe(false);expect(isDashboardPath("/modules/dashboard/")).toBe(true);expect(isDashboardPath("/admin")).toBe(true);});
});

describe("streamlined navigation",()=>{
 it("keeps AI controls in one panel and avoids duplicate analytics",()=>{expect(DASHBOARDS.developer.panels).toEqual(["ai_config","analytics"]);expect(DASHBOARDS.marketing.panels).toEqual(["analytics"]);expect(DASHBOARDS.owner.panels).toContain("ai_config");expect(canAccessPanel(["developer"],"developer","ai_config")).toBe(true);expect(canAccessPanel(["finance"],"finance","ai_config")).toBe(false);});
});

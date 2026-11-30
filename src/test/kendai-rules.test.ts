import { describe,it,expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { chatSchema,profileSchema,TRIAL_CREDITS,DEFAULT_SIDEBAR_OPEN } from '@/lib/kendai';
const migration=readFileSync('drizzle/migrations/0000_kendai_foundation.sql','utf8');
describe('KendAI rules',()=>{
 it('starts the workspace drawer closed',()=>expect(DEFAULT_SIDEBAR_OPEN).toBe(false));
 it('grants the documented 100 trial units',()=>{expect(TRIAL_CREDITS).toBe(100);expect(migration).toMatch(/VALUES\(NEW.id,100,'trial'/);});
 it('keeps initial credit balances nonnegative',()=>expect(migration).toMatch(/CHECK\(trial_credits>=0\)/));
 it('does not grant wallet writes to authenticated users',()=>{const grants=migration.match(/GRANT[^;]*ON public.credit_wallets TO authenticated/g)??[];expect(grants).toEqual(['GRANT SELECT ON public.credit_wallets TO authenticated']);});
 it('keeps roles outside user-editable profile attributes',()=>{expect(Object.keys(profileSchema.shape)).not.toContain('role');expect(migration).toContain('GRANT SELECT ON public.user_roles TO authenticated');});
 it('requires own conversations when inserting messages',()=>expect(migration).toContain('EXISTS(SELECT 1 FROM public.conversations WHERE id=conversation_id AND user_id=(select auth.uid()))'));
 it('caps the chat input at 12000 characters',()=>{expect(chatSchema.safeParse({prompt:'a'.repeat(12000)}).success).toBe(true);expect(chatSchema.safeParse({prompt:'a'.repeat(12001)}).success).toBe(false);});
 it('rejects whitespace-only prompts',()=>expect(chatSchema.safeParse({prompt:'   '}).success).toBe(false));
 it('limits hourly inference through the database transaction',()=>expect(migration).toContain(")>=20 THEN RAISE EXCEPTION 'Hourly request limit reached'"));
 it('creates owner profile automatically on signup',()=>expect(migration).toContain('CREATE TRIGGER on_kendai_signup AFTER INSERT ON auth.users'));
});

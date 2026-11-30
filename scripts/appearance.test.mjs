import test from "node:test";
import assert from "node:assert/strict";
import {
  GUEST_THEME_KEY, normalizeTheme, resolveTheme, nextTheme, readGuestTheme, writeGuestTheme,
} from "../src/lib/appearance.ts";

test("validates theme preference", () => {
  for (const theme of ["light", "dark", "system"]) assert.equal(normalizeTheme(theme), theme);
  for (const invalid of [null, undefined, "invalid", 1, {}]) assert.equal(normalizeTheme(invalid), "dark");
});
test("system tracks OS theme while explicit themes override it", () => {
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("light", true), "light");
});
test("toggle follows the actual displayed theme", () => {
  assert.equal(nextTheme("dark"), "light");
  assert.equal(nextTheme("light"), "dark");
});
test("guest preference survives reload", () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  writeGuestTheme(storage, "light");
  assert.equal(data.get(GUEST_THEME_KEY), "light");
  assert.equal(readGuestTheme(storage), "light");
  data.set(GUEST_THEME_KEY, "invalid");
  assert.equal(readGuestTheme(storage), "dark");
});
test("blocked browser storage fails safely", () => {
  const fail = () => { throw new Error("storage denied"); };
  assert.equal(readGuestTheme({ getItem: fail }), "dark");
  assert.doesNotThrow(() => writeGuestTheme({ setItem: fail }, "light"));
});

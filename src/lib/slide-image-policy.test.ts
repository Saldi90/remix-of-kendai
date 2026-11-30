import { describe,it,expect } from "vitest";
import { chooseImageSlides,slideImagePrompt } from "./slide-image-policy";
describe("image generation policy",()=>{
 it("selects at most two conceptual illustrations, preserving user data and uploads",()=>{
  const slides=Array.from({length:5},(_,i)=>({title:String(i),bullets:["Topic"]}));
  expect(chooseImageSlides(slides,{0:{kind:"diagram",items:["A","B"]},1:{kind:"illustration",subject:"education"},2:{kind:"illustration",subject:"research"},3:{kind:"illustration",subject:"law"}})).toEqual([1,2]);
 });
 it("marks model input as subject matter and excludes fabricated statistics",()=>{expect(slideImagePrompt("Topic",["Text"],"Theme")).toContain("No text, lettering, numbers, charts");});
});

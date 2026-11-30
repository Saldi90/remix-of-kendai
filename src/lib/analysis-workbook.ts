import { zip,xml,declaration as d } from "./office-package";
import type { Cell } from "./data-analysis";
const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pkg="http://schemas.openxmlformats.org/package/2006/relationships";
function col(i:number){let name="";for(i++;i>0;i=Math.floor((i-1)/26))name=String.fromCharCode(65+(i-1)%26)+name;return name;}
function sheet(rows:Cell[][]){
 return d+'<worksheet xmlns="'+ns+'"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{
  const ref=col(j)+(i+1);if(v===null)return "";
  return typeof v==="number"&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xml(String(v))+'</t></is></c>';
 }).join("")+'</row>').join("")+'</sheetData></worksheet>';
}
export function buildAnalysisWorkbook(summary:Cell[][],distribution:Cell[][]):Uint8Array<ArrayBuffer>{
 const type="application/vnd.openxmlformats-officedocument.spreadsheetml.";
 return zip([
 {name:"[Content_Types].xml",text:d+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+type+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+type+'worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="'+type+'worksheet+xml"/></Types>'},
 {name:"_rels/.rels",text:d+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
 {name:"xl/workbook.xml",text:d+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Ringkasan" sheetId="1" r:id="rId1"/><sheet name="Distribusi" sheetId="2" r:id="rId2"/></sheets></workbook>'},
 {name:"xl/_rels/workbook.xml.rels",text:d+'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/worksheet" Target="worksheets/sheet2.xml"/></Relationships>'},
 {name:"xl/worksheets/sheet1.xml",text:sheet(summary)},{name:"xl/worksheets/sheet2.xml",text:sheet(distribution)}
 ]);
}
export function saveAnalysisFile(bytes:BlobPart,name:string,type:string){const url=URL.createObjectURL(new Blob([bytes],{type}));const a=document.createElement("a");a.href=url;a.download=name;try{a.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}}

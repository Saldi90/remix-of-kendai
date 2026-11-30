export type Dataset={headers:string[];rows:string[][]};
export type Delimiter=","|";"|"\t";
export function parseDataset(raw:string,delimiter:Delimiter=","):Dataset{
 if(raw.length>2_000_000)throw Error("CSV maksimal 2 MB.");
 const text=raw.replace(/^\uFEFF/,"");const records:string[][]=[];
 let row:string[]=[],cell="",quoted=false,closed=false;
 function pushCell(){if(cell.length>10000)throw Error("Sel terlalu panjang.");row.push(cell);cell="";closed=false;if(row.length>50)throw Error("Maksimal 50 kolom.");}
 function pushRow(){pushCell();if(row.some(v=>v.trim()))records.push(row);row=[];if(records.length>10001)throw Error("Maksimal 10.000 baris data.");}
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c===delimiter){pushCell();continue;}
  if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;pushRow();continue;}
  if(closed)throw Error("Format CSV tidak valid setelah tanda kutip.");
  if(c==='"'){if(cell)throw Error("Tanda kutip CSV tidak valid.");quoted=true;continue;}
  cell+=c;
 }
 if(quoted)throw Error("Tanda kutip CSV belum ditutup.");
 if(cell||row.length||closed)pushRow();
 const headers=records.shift()?.map(v=>v.trim())??[];
 if(!headers.length||headers.some(v=>!v)||new Set(headers).size!==headers.length)throw Error("Header wajib unik dan tidak kosong.");
 if(!records.length)throw Error("CSV tidak memiliki baris data.");
 if(records.some(r=>r.length!==headers.length))throw Error("Jumlah kolom tidak konsisten. Periksa pemisah CSV.");
 return {headers,rows:records};
}
export function numericValue(raw:string,decimal:"dot"|"comma"="dot"):number|undefined{
 const value=raw.trim();const pattern=decimal==="comma"?/^[+-]?(?:\d+(?:,\d+)?|,\d+)(?:e[+-]?\d+)?$/i:/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i;
 if(!pattern.test(value))return undefined;
 const n=Number(decimal==="comma"?value.replace(",","."):value);
 return Number.isFinite(n)&&Math.abs(n)<=1e12?n:undefined;
}
export function describeColumn(data:Dataset,col:number,decimal:"dot"|"comma"="dot"){
 const values:number[]=[];let missing=0,invalid=0;
 for(const row of data.rows){const raw=row[col]??"";if(!raw.trim()){missing++;continue;}const v=numericValue(raw,decimal);if(v===undefined)invalid++;else values.push(v);}
 const sorted=[...values].sort((a,b)=>a-b);const n=sorted.length;
 // Welford algorithm reduces cancellation in sample variance.
 let mean=0,m2=0,count=0;for(const x of values){count++;const delta=x-mean;mean+=delta/count;m2+=delta*(x-mean);}
 const median=n?((sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2):null;
 return {n,missing,invalid,mean:n?mean:null,median,min:n?sorted[0]:null,max:n?sorted[n-1]:null,sd:n>1?Math.sqrt(Math.max(0,m2/(n-1))):null,values};
}
export type Frequency={label:string;value:number};
export function frequencies(data:Dataset,col:number){
 const counts=new Map<string,number>();let missing=0;
 for(const row of data.rows){const value=(row[col]??"").trim();if(!value){missing++;continue;}counts.set(value,(counts.get(value)??0)+1);}
 const all=[...counts].map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label));
 const rows=all.length>6?[...all.slice(0,5),{label:"Kategori lainnya (gabungan)",value:all.slice(5).reduce((sum,r)=>sum+r.value,0)}]:all;
 return {all,rows,missing,distinct:all.length};
}
export function histogram(values:number[]):Frequency[]{
 if(!values.length)return [];
 const min=Math.min(...values),max=Math.max(...values);if(min===max)return [{label:String(min),value:values.length}];
 const width=(max-min)/6;const counts=Array(6).fill(0) as number[];
 for(const v of values)counts[Math.min(5,Math.max(0,Math.floor((v-min)/width)))]++;
 const f=(n:number)=>Number(n.toPrecision(6)).toString();
 return counts.map((value,i)=>({label:f(min+width*i)+" – "+f(i===5?max:min+width*(i+1)),value}));
}
export type Cell=string|number|null;
export function summaryRows(data:Dataset,col:number,decimal:"dot"|"comma",mode:"numeric"|"category"):Cell[][]{
 const s=describeColumn(data,col,decimal),f=frequencies(data,col);
 if(mode==="category")return [["Kategori","Frekuensi"],...f.all.map(r=>[r.label,r.value]),["Data kosong",f.missing]];
 return [["Statistik","Nilai"],["Kolom",data.headers[col]],["Baris",data.rows.length],["Numerik valid",s.n],["Kosong",s.missing],["Tidak valid",s.invalid],["Mean",s.mean],["Median",s.median],["Minimum",s.min],["Maksimum",s.max],["SD sampel",s.sd]];
}
export function safeCsv(rows:Cell[][]):string{
 return "\uFEFF"+rows.map(row=>row.map(value=>{
  if(value===null)return '""';let s=String(value);
  // Formula injection protection for untrusted text, not numeric statistics.
  if(typeof value==="string"&&/^[\s\u0000-\u001f]*[=+\-@]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
 }).join(",")).join("\r\n")+"\r\n";
}

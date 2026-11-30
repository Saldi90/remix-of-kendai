import { numericValue, type Dataset, type Cell } from "./data-analysis";

export type DecimalMode="dot"|"comma";
export type AnalysisMethod="linear"|"paired"|"welch"|"anova"|"multiple";
export type AnalysisResult={method:AnalysisMethod; rows:Cell[][]; points?:{x:number;y:number}[]; line?:{slope:number;intercept:number}; p:number|null; excluded:number; note:string};
const lanczos=[676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-0.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];
function logGamma(z:number):number{
 if(z<0.5)return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-logGamma(1-z);
 z-=1;let x=0.9999999999998099;for(let i=0;i<lanczos.length;i++)x+=lanczos[i]/(z+i+1);
 const t=z+7.5;return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(x);
}
function betaFraction(a:number,b:number,x:number){
 const tiny=1e-300;const floor=(v:number)=>Math.abs(v)<tiny?(v<0?-tiny:tiny):v;
 let c=1,d=1/floor(1-(a+b)*x/(a+1)),h=d;
 for(let m=1;m<=300;m++){
  const m2=2*m;let q=m*(b-m)*x/((a+m2-1)*(a+m2));
  d=1/floor(1+q*d);c=floor(1+q/c);h*=d*c;
  q=-(a+m)*(a+b+m)*x/((a+m2)*(a+m2+1));
  d=1/floor(1+q*d);c=floor(1+q/c);const delta=d*c;h*=delta;
  if(Math.abs(delta-1)<3e-14)return h;
 }
 throw Error("Distribusi statistik tidak konvergen.");
}
function regularizedBeta(x:number,a:number,b:number):number{
 if(x<=0)return 0;if(x>=1)return 1;
 const f=Math.exp(logGamma(a+b)-logGamma(a)-logGamma(b)+a*Math.log(x)+b*Math.log1p(-x));
 const value=x<(a+1)/(a+b+2)?f*betaFraction(a,b,x)/a:1-f*betaFraction(b,a,1-x)/b;
 if(!Number.isFinite(value))throw Error("Nilai probabilitas tidak valid.");
 return Math.max(0,Math.min(1,value));
}
export function tTwoSided(t:number,df:number):number{
 if(!Number.isFinite(df)||df<=0||!Number.isFinite(t))throw Error("Statistik t atau derajat bebas tidak valid.");
 return regularizedBeta(df/(df+t*t),df/2,0.5);
}
function critical95(df:number){
 let lo=0,hi=1;while(tTwoSided(hi,df)>0.05){hi*=2;if(hi>1e9)throw Error("Interval tidak stabil.");}
 for(let i=0;i<70;i++){const mid=(lo+hi)/2;if(tTwoSided(mid,df)>0.05)lo=mid;else hi=mid;}return (lo+hi)/2;
}
function moments(values:number[]){
 let n=0,mean=0,m2=0;for(const value of values){n++;const delta=value-mean;mean+=delta/n;m2+=delta*(value-mean);}
 return {n,mean,variance:n>1?Math.max(0,m2/(n-1)):0};
}
function checkColumns(data:Dataset,a:number,b:number){
 if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=data.headers.length||b>=data.headers.length||a===b)throw Error("Pilih dua kolom berbeda.");
}
function pairs(data:Dataset,a:number,b:number,decimal:DecimalMode){
 checkColumns(data,a,b);
 return data.rows.flatMap(row=>{const x=numericValue(row[a]??"",decimal),y=numericValue(row[b]??"",decimal);return x===undefined||y===undefined?[]:[{x,y}];});
}
function infer(estimate:number,se:number,df:number){
 if(!Number.isFinite(estimate)||!Number.isFinite(se)||se<=0||!Number.isFinite(df)||df<=0)return null;
 const t=estimate/se;if(!Number.isFinite(t))return null;
 const p=tTwoSided(t,df),margin=critical95(df)*se;
 if(!Number.isFinite(margin))return null;
 return {t,df,p,lower:estimate-margin,upper:estimate+margin};
}
function inferRows(result:ReturnType<typeof infer>):Cell[][]{
 return [["Statistik t",result?.t??null],["Derajat bebas",result?.df??null],["p dua sisi",result?.p??null],["IK 95% bawah",result?.lower??null],["IK 95% atas",result?.upper??null]];
}
export function linearAnalysis(data:Dataset,xcol:number,ycol:number,decimal:DecimalMode):AnalysisResult{
 const points=pairs(data,xcol,ycol,decimal),n=points.length;
 if(n<3)throw Error("Regresi dan korelasi memerlukan minimal 3 pasangan numerik valid.");
 const mx=moments(points.map(p=>p.x)).mean,my=moments(points.map(p=>p.y)).mean;
 let xx=0,yy=0,xy=0;for(const p of points){const dx=p.x-mx,dy=p.y-my;xx+=dx*dx;yy+=dy*dy;xy+=dx*dy;}
 if(!(xx>0&&yy>0))throw Error("Variabel konstan atau variasi terlalu kecil; korelasi tidak terdefinisi.");
 const r=Math.max(-1,Math.min(1,(xy/Math.sqrt(xx))/Math.sqrt(yy))),slope=xy/xx,intercept=my-slope*mx;
 if(!Number.isFinite(slope)||!Number.isFinite(intercept)||!Number.isFinite(r))throw Error("Skala data terlalu ekstrem.");
 // Residuals use centered data to avoid subtracting large intercepts.
 let sse=0;for(const p of points){const residual=(p.y-my)-slope*(p.x-mx);sse+=residual*residual;}
 const perfect=sse<=Number.EPSILON*yy*16;
 const inference=perfect?null:infer(slope,Math.sqrt(sse/(n-2)/xx),n-2);
 return {method:"linear",points,line:{slope,intercept},p:inference?.p??null,excluded:data.rows.length-n,
 rows:[["Metode","Pearson & OLS sederhana"],["X",data.headers[xcol]],["Y",data.headers[ycol]],["N pasangan",n],["Dikeluarkan",data.rows.length-n],["Pearson r",r],["R²",r*r],["Slope",slope],["Intercept",intercept],...inferRows(inference),["Catatan",perfect?"Kecocokan sempurna/hampir sempurna; inferensi residual tidak stabil.":"IK 95% untuk slope; p untuk slope = 0 / korelasi Pearson = 0."]],
 note:"Asumsi inferensi: observasi independen, hubungan linear, residual mendekati normal dan varians residual konstan. Periksa pencilan; korelasi tidak membuktikan sebab-akibat."};
}
export function pairedAnalysis(data:Dataset,before:number,after:number,decimal:DecimalMode):AnalysisResult{
 const points=pairs(data,before,after,decimal),n=points.length;if(n<2)throw Error("Uji berpasangan memerlukan minimal 2 pasangan valid.");
 const m=moments(points.map(p=>p.y-p.x)),result=infer(m.mean,Math.sqrt(m.variance/n),n-1);
 return {method:"paired",p:result?.p??null,excluded:data.rows.length-n,rows:[["Metode","Uji t berpasangan (dua sisi)"],["Sebelum",data.headers[before]],["Sesudah",data.headers[after]],["N pasangan",n],["Dikeluarkan",data.rows.length-n],["Mean selisih (sesudah − sebelum)",m.mean],["SD selisih",Math.sqrt(m.variance)],...inferRows(result),["Catatan",result?"IK 95% untuk mean selisih.":"SE nol atau terlalu kecil; inferensi t tidak terdefinisi."]],note:"Gunakan hanya pasangan yang benar-benar terkait, misalnya responden yang sama. Selisih antarpasangan harus independen dan mendekati normal; cek pencilan. Tidak membuktikan efek kausal."};
}
export function welchAnalysis(data:Dataset,groupCol:number,valueCol:number,a:string,b:string,decimal:DecimalMode):AnalysisResult{
 checkColumns(data,groupCol,valueCol);
 if(!a||!b||a===b)throw Error("Pilih dua kategori kelompok berbeda.");
 const groups:[number[],number[]]=[[],[]];
 for(const row of data.rows){const group=(row[groupCol]??"").trim(),v=numericValue(row[valueCol]??"",decimal);if(v===undefined)continue;if(group===a)groups[0].push(v);else if(group===b)groups[1].push(v);}
 const m1=moments(groups[0]),m2=moments(groups[1]);if(m1.n<2||m2.n<2)throw Error("Setiap kelompok memerlukan minimal 2 nilai numerik valid.");
 const u=m1.variance/m1.n,v=m2.variance/m2.n;
 const total=u+v,df=total>0?1/((u/total)**2/(m1.n-1)+(v/total)**2/(m2.n-1)):0;
 const estimate=m1.mean-m2.mean,result=infer(estimate,Math.sqrt(total),df),excluded=data.rows.length-m1.n-m2.n;
 return {method:"welch",p:result?.p??null,excluded,rows:[["Metode","Uji t Welch (dua sisi)"],["Kolom kelompok",data.headers[groupCol]],["Variabel",data.headers[valueCol]],["Kelompok A",a],["Kelompok B",b],["N A",m1.n],["N B",m2.n],["Mean A",m1.mean],["Mean B",m2.mean],["SD A",Math.sqrt(m1.variance)],["SD B",Math.sqrt(m2.variance)],["Selisih A − B",estimate],["Dikeluarkan (termasuk kategori lain)",excluded],...inferRows(result),["Catatan",result?"IK 95% untuk selisih mean.":"SE nol atau terlalu kecil; inferensi t tidak terdefinisi."]],note:"Kelompok harus independen; periksa pencilan dan bentuk distribusi. Welch tidak mensyaratkan varians sama. Kategori lain serta data kosong/tidak valid tidak ikut dihitung."};
}

export function fUpperTail(f:number,d1:number,d2:number){
 if(!Number.isFinite(f)||f<0||!Number.isFinite(d1)||!Number.isFinite(d2)||d1<=0||d2<=0)throw Error("Statistik F tidak valid.");
 return regularizedBeta(d2/(d2+d1*f),d2/2,d1/2);
}
export function anovaAnalysis(data:Dataset,groupCol:number,valueCol:number,decimal:DecimalMode):AnalysisResult{
 checkColumns(data,groupCol,valueCol);
 const groups=new Map<string,number[]>();let excluded=0;
 for(const row of data.rows){const label=(row[groupCol]??"").trim(),value=numericValue(row[valueCol]??"",decimal);if(!label||value===undefined){excluded++;continue;}const list=groups.get(label)??[];list.push(value);groups.set(label,list);}
 if(groups.size<2||groups.size>20)throw Error("ANOVA memerlukan 2–20 kelompok dengan data numerik valid.");
 const stats=[...groups].map(([label,values])=>({label,...moments(values)}));
 if(stats.some(g=>g.n<2))throw Error("Setiap kelompok valid memerlukan minimal dua observasi.");
 const n=stats.reduce((sum,g)=>sum+g.n,0),k=stats.length,mean=stats.reduce((s,g)=>s+g.n*g.mean/n,0);
 const between=stats.reduce((s,g)=>s+g.n*(g.mean-mean)**2,0),within=stats.reduce((s,g)=>s+(g.n-1)*g.variance,0);
 const d1=k-1,d2=n-k,msb=between/d1,msw=within/d2,total=between+within;
 const f=msw>0&&Number.isFinite(msb/msw)?msb/msw:null,p=f===null?null:fUpperTail(f,d1,d2);
 return {method:"anova",p,excluded,rows:[["Metode","ANOVA satu arah klasik"],["Kelompok",data.headers[groupCol]],["Variabel",data.headers[valueCol]],["N valid",n],["Dikeluarkan",excluded],["Jumlah kelompok",k],["SS antar",between],["SS dalam",within],["df antar",d1],["df dalam",d2],["MS antar",msb],["MS dalam",msw],["F",f],["p omnibus",p],["Eta kuadrat",total>0?between/total:null],...stats.flatMap(g=>[["N · "+g.label,g.n],["Mean · "+g.label,g.mean],["SD · "+g.label,Math.sqrt(g.variance)]] as Cell[][]),["Catatan",f===null?"Varians dalam kelompok nol; inferensi F tidak terdefinisi.":"Uji omnibus tidak menunjukkan kelompok mana yang berbeda."]],
 note:"Asumsi ANOVA klasik: observasi independen, residual dalam kelompok mendekati normal dan varians antar kelompok serupa. Belum ada post-hoc; periksa desain, distribusi dan pencilan."};
}
// QR via twice-reorthogonalized modified Gram–Schmidt on centered, scaled predictors.
// Reject near-dependent columns rather than using unstable normal-equation inversion.
export function multipleAnalysis(data:Dataset,predictors:number[],ycol:number,decimal:DecimalMode):AnalysisResult{
 const p=predictors.length;if(p<2||p>5||new Set(predictors).size!==p)throw Error("Pilih 2–5 prediktor berbeda.");
 for(const x of predictors)checkColumns(data,x,ycol);
 const complete=data.rows.flatMap(row=>{const values=[...predictors,ycol].map(i=>numericValue(row[i]??"",decimal));return values.some(v=>v===undefined)?[]:[values as number[]];});
 const n=complete.length,df=n-p-1;if(df<1)throw Error("Observasi lengkap harus lebih banyak dari jumlah parameter (termasuk intercept).");
 const means=Array.from({length:p+1},(_,j)=>moments(complete.map(row=>row[j])).mean);
 const columns=predictors.map((_,j)=>complete.map(row=>row[j]-means[j]));
 const scales=columns.map(col=>Math.hypot(...col));
 if(scales.some(v=>!Number.isFinite(v)||v<=0))throw Error("Prediktor konstan atau skala data tidak valid.");
 const y=complete.map(row=>row[p]-means[p]),sst=y.reduce((s,v)=>s+v*v,0);
 if(!(sst>0))throw Error("Variabel hasil konstan.");
 const q:number[][]=[],r=Array.from({length:p},()=>Array<number>(p).fill(0));
 const dot=(a:number[],b:number[])=>a.reduce((s,v,i)=>s+v*b[i],0);
 for(let j=0;j<p;j++){
  const v=columns[j].map(x=>x/scales[j]);
  for(let pass=0;pass<2;pass++)for(let i=0;i<j;i++){const d=dot(q[i],v);r[i][j]+=d;for(let k=0;k<n;k++)v[k]-=d*q[i][k];}
  r[j][j]=Math.hypot(...v);
  if(r[j][j]<1e-8)throw Error("Prediktor kolinear atau hampir kolinear; pilih kombinasi lain.");
  q.push(v.map(x=>x/r[j][j]));
 }
 function solve(b:number[]){const x=Array<number>(p).fill(0);for(let i=p-1;i>=0;i--){let z=b[i];for(let j=i+1;j<p;j++)z-=r[i][j]*x[j];x[i]=z/r[i][i];}return x;}
 const scaled=solve(q.map(col=>dot(col,y))),beta=scaled.map((v,i)=>v/scales[i]),intercept=means[p]-beta.reduce((s,v,i)=>s+v*means[i],0);
 if(!Number.isFinite(intercept)||beta.some(v=>!Number.isFinite(v)))throw Error("Koefisien numerik tidak stabil.");
 let sse=0;for(let i=0;i<n;i++){const residual=y[i]-beta.reduce((s,b,j)=>s+b*columns[j][i],0);sse+=residual*residual;}
 const r2=Math.max(0,Math.min(1,1-sse/sst)),mse=sse/df,perfect=sse<=Number.EPSILON*sst*16;
 const f=!perfect&&mse>0?(Math.max(0,sst-sse)/p)/mse:null,prob=f===null?null:fUpperTail(f,p,df);
 const invCols=Array.from({length:p},(_,j)=>solve(Array.from({length:p},(_,i)=>i===j?1:0)));
 const rows:Cell[][]=[["Metode","Regresi linear berganda OLS"],["Y",data.headers[ycol]],["N lengkap",n],["Dikeluarkan",data.rows.length-n],["Prediktor",p],["R²",r2],["Adjusted R²",1-(1-r2)*(n-1)/df],["df model",p],["df residual",df],["F model",f],["p model",prob],["Intercept",intercept]];
 for(let j=0;j<p;j++){
  const se=perfect?0:Math.sqrt(mse*invCols.reduce((s,col)=>s+col[j]**2,0))/scales[j];
  const inf=infer(beta[j],se,df),name=data.headers[predictors[j]];
  rows.push(["B · "+name,beta[j]],["SE · "+name,inf?se:null],["t · "+name,inf?.t??null],["p · "+name,inf?.p??null],["IK 95% bawah · "+name,inf?.lower??null],["IK 95% atas · "+name,inf?.upper??null]);
 }
 rows.push(["Catatan",perfect?"Kecocokan hampir sempurna; inferensi residual tidak stabil.":"p model menguji semua slope = 0; p tiap prediktor bersifat kondisional."]);
 return {method:"multiple",p:prob,excluded:data.rows.length-n,rows,note:"OLS dengan intercept, 2–5 prediktor numerik, complete-case. Periksa linearitas, independensi, homoskedastisitas, normalitas residual, multikolinearitas dan pencilan. Koefisien tidak membuktikan kausalitas."};
}

import http from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { chromium } from "playwright";

const ROOT=process.cwd(), PORT=4177, ORIGIN=\`http://127.0.0.1:\${PORT}\`, failures=[];
async function startServer(){
  const server=http.createServer(async(req,res)=>{
    try{
      const u=new URL(req.url||"/",ORIGIN);
      let p=decodeURIComponent(u.pathname).replace(/^\/+/,"");
      if(!p||p.endsWith("/"))p+="index.html";
      const file=resolve(ROOT,p);
      if(file!==ROOT&&!file.startsWith(ROOT+sep))return res.writeHead(403).end();
      const body=await readFile(file), ext=extname(file).toLowerCase();
      const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"};
      res.writeHead(200,{"content-type":types[ext]||"application/octet-stream"}).end(body);
    }catch{res.writeHead(404).end("Not found");}
  });
  await new Promise((ok,bad)=>{server.once("error",bad);server.listen(PORT,"127.0.0.1",ok);});
  return server;
}
const server=await startServer();let browser;
try{
  browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
  for(const test of [
    {route:"/25000-loan-calculator/",canvas:"#loanChart",fallback:".chart-fallback",input:"#rate",value:"7"},
    {route:"/boat-loan-calculator/",canvas:"#boatChart",fallback:"#chartFallback",input:"#interestRate",value:"7.5"}
  ]){
    const page=await browser.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("requestfailed",r=>{if(r.url().includes("chart.js"))errors.push("Chart.js request failed: "+r.url());});
    try{
      await page.goto(ORIGIN+test.route,{waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>!!window.Chart,{timeout:20000});
      await page.locator(test.input).fill(test.value);
      await page.waitForTimeout(500);
      const state=await page.evaluate(({canvas,fallback})=>({
        chartLoaded:typeof window.Chart==="function",
        canvasVisible:!!document.querySelector(canvas)&&!document.querySelector(canvas).hidden,
        fallbackVisible:!!document.querySelector(fallback)&&!document.querySelector(fallback).hidden,
        canvasHasDrawing:!!document.querySelector(canvas)&&document.querySelector(canvas).width>0
      }),test);
      if(!state.chartLoaded)failures.push(test.route+": Chart.js did not load");
      if(!state.canvasVisible)failures.push(test.route+": chart canvas is hidden");
      if(state.fallbackVisible)failures.push(test.route+": fallback shown although CDN loaded");
      if(!state.canvasHasDrawing)failures.push(test.route+": chart canvas has no drawing dimensions");
      for(const e of errors)failures.push(test.route+": "+e);
      console.log("CDN check "+test.route+": "+JSON.stringify(state));
    }catch(e){failures.push(test.route+": "+e.message);}
    finally{await page.close();}
  }
}finally{if(browser)await browser.close();await new Promise(ok=>server.close(ok));}
if(failures.length){console.error("CDN normal-load test failures:");for(const f of failures)console.error("- "+f);process.exitCode=1;}
else console.log("Chart.js loaded and both calculator charts rendered with CDN available.");

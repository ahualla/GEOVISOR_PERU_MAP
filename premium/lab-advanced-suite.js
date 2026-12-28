(() => {
"use strict";
if (window.GPLabAdvancedSuite) return;
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const root=()=>$("premiumResults");
const moduleName=()=>document.querySelector("[data-module].active")?.dataset.module||"temporal";
const val=id=>$(id)?.value??null;
const config=()=>({modulo:moduleName(),sensor:val("pSensor"),indice:val("pIndex"),anio_inicio:val("pStart"),anio_final:val("pEnd"),nubosidad_maxima:val("pSensor")==="Sentinel 1"?null:val("pCloud"),metodo:val("pMethod"),objetivo_amc:val("amcObjective"),anio_mapbiomas:val("amcYear"),escala_amc_m:val("amcScale"),criterios_amc:[...document.querySelectorAll("[data-amc-layer]")].map(e=>({criterio:e.value,activo:e.checked,peso:Number($("amc-w-"+e.value)?.value??0)}))});
function download(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function tablesData(el){return [...el.querySelectorAll("table")].map((t,i)=>({tabla:i+1,filas:[...t.querySelectorAll("tr")].map(r=>[...r.querySelectorAll("th,td")].map(c=>c.innerText.trim()))}));}
function exportCSV(el){const ts=tablesData(el);if(!ts.length)throw Error("El resultado no contiene tablas exportables.");const lines=[];ts.forEach(t=>{lines.push('"TABLA","'+t.tabla+'"');t.filas.forEach(r=>lines.push(r.map(x=>'"'+String(x).replace(/"/g,'""').replace(/\s+/g," ")+'"').join(",")));lines.push("");});download("GEOVISOR_PERU_RESULTADOS_"+moduleName()+".csv","\uFEFF"+lines.join("\r\n"),"text/csv;charset=utf-8");}
function exportJSON(el){const payload={producto:"GEOVISOR PERÚ · Laboratorio Premium",version:"1.1",generado_en:new Date().toISOString(),parametros:config(),resultados_visibles:{texto:el.innerText.slice(0,50000),tablas:tablesData(el)},advertencias:["El paquete conserva resultados visibles y tablas; no contiene los ráster originales.","La geometría no se incluye en esta ficha.","La resolución de salida no implica mayor resolución que los datos de entrada."]};download("GEOVISOR_PERU_PAQUETE_REPRODUCIBLE_"+moduleName()+".json",JSON.stringify(payload,null,2),"application/json;charset=utf-8");}
function printReport(el){
 const w=window.open("","_blank");if(!w)throw Error("El navegador bloqueó la ventana. Permite ventanas emergentes para imprimir el informe.");
 const css="body{font:14px Arial,sans-serif;color:#182235;max-width:1100px;margin:32px auto;padding:0 24px;line-height:1.5}h1,h2,h3{color:#172b4d}table{width:100%;border-collapse:collapse;margin:12px 0 24px;font-size:12px}th,td{border:1px solid #ccd5e1;padding:7px;text-align:left}th{background:#edf2f8}.meta{background:#f2f5fa;padding:12px;border-radius:8px}.note{color:#58677c;font-size:11px}@media print{body{margin:10mm;max-width:none}}";
 const body="<h1>GEOVISOR PERÚ · Informe de resultados Premium</h1><p class='note'>Generado localmente desde los resultados visibles. No sustituye el PDF cartográfico del servidor.</p><div class='meta'><strong>Parámetros</strong><pre>"+esc(JSON.stringify(config(),null,2))+"</pre></div><h2>Resultados del análisis</h2>"+el.innerHTML;
 w.document.open();w.document.write("<!doctype html><html lang='es'><head><meta charset='utf-8'><title>Informe Premium</title><style>"+css+"</style></head><body>"+body+"<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),400));<\/script></body></html>");w.document.close();
}
function diagnostics(el){
 for(const t of el.querySelectorAll("table")){
  const rs=[...t.querySelectorAll("tr")];if(!rs.length)continue;
  const h=[...rs[0].querySelectorAll("th,td")].map(c=>c.innerText.trim().toLowerCase());
  const ci=h.findIndex(x=>x.includes("criterio")),mi=h.findIndex(x=>x.includes("media")),wi=h.findIndex(x=>x.includes("peso"));if(ci<0||mi<0||wi<0)continue;
  const n=s=>Number(String(s??"").replace("%","").replace(",",".").replace(/[^\d.eE+-]/g,""));
  const data=rs.slice(1).map(r=>{const c=[...r.querySelectorAll("td")].map(x=>x.innerText.trim());return{name:c[ci],mean:n(c[mi]),weight:n(c[wi])};}).filter(x=>x.name&&Number.isFinite(x.mean)&&Number.isFinite(x.weight)&&x.weight>0);
  if(data.length>=2)return data;
 }
 return [];
}
function sensitivity(el,panel){
 if(moduleName()!=="amc")return;
 const data=diagnostics(el);
 if(data.length<2){panel.innerHTML="<p class='las-note'>El diagnóstico de sensibilidad se habilitará cuando el AMC devuelva la tabla de medias y pesos de criterios.</p>";return;}
 const score=a=>{const sum=a.reduce((s,x)=>s+x.weight,0);return a.reduce((s,x)=>s+x.mean*x.weight/sum,0);};
 const base=score(data),out=data.map((x,i)=>{const up=data.map((v,j)=>({...v,weight:v.weight*(j===i?1.2:1)})),down=data.map((v,j)=>({...v,weight:v.weight*(j===i?0.8:1)}));return{name:x.name,up:score(up),down:score(down)};});
 panel.innerHTML="<h4>Diagnóstico de sensibilidad de ponderaciones (±20 %)</h4><p class='las-note'>Se perturba un peso cada vez y se renormalizan los pesos sobre las medias tabulares devueltas por el AMC. Es un diagnóstico descriptivo agregado: no vuelve a procesar el ráster ni representa sensibilidad espacial del mapa.</p><div class='result-grid'><article class='result-card'><small>Índice medio base (estadístico)</small><strong>"+base.toFixed(5)+"</strong></article><article class='result-card'><small>Criterios evaluados</small><strong>"+data.length+"</strong></article></div><div class='result-table-wrap'><table class='result-table'><thead><tr><th>Criterio perturbado</th><th>Escenario −20 %</th><th>Escenario +20 %</th><th>Rango</th></tr></thead><tbody>"+out.map(x=>"<tr><td>"+esc(x.name)+"</td><td>"+x.down.toFixed(5)+"</td><td>"+x.up.toFixed(5)+"</td><td>"+Math.abs(x.up-x.down).toFixed(5)+"</td></tr>").join("")+"</tbody></table></div>";
}
function render(){
 const el=root();if(!el||!el.textContent.trim()||el.querySelector(".lab-advanced-suite"))return;
 const panel=document.createElement("section");panel.className="panel lab-advanced-suite";
 panel.innerHTML="<div class='lcs-head'><div><span class='lcs-kicker'>HERRAMIENTAS AVANZADAS</span><h3>Informe, datos y sensibilidad</h3><p>Complementos locales sobre la salida real del motor Premium. No reemplazan ni alteran los resultados originales.</p></div></div><div class='lcs-actions'><button class='btn primary' type='button' data-las='print'>Imprimir informe completo</button><button class='btn' type='button' data-las='csv'>Exportar tablas CSV</button><button class='btn' type='button' data-las='json'>Paquete reproducible JSON</button></div><div class='las-sensitivity'></div><small class='las-note'>La exportación incluye los resultados visibles de esta sesión. Descarga también los GeoTIFF y PDF cartográficos desde los controles originales.</small>";
 el.appendChild(panel);
 panel.querySelector("[data-las=print]").addEventListener("click",()=>{try{printReport(el);}catch(e){setStatus(e.message,true);}});
 panel.querySelector("[data-las=csv]").addEventListener("click",()=>{try{exportCSV(el);}catch(e){setStatus(e.message,true);}});
 panel.querySelector("[data-las=json]").addEventListener("click",()=>{try{exportJSON(el);}catch(e){setStatus(e.message,true);}});
 sensitivity(el,panel.querySelector(".las-sensitivity"));
}
function setStatus(msg,error=false){const s=$("status");if(s){s.textContent=msg;s.style.color=error?"#fca5a5":"#9ce7c5";}}
function init(){const el=root();if(!el)return;let queued=false;const obs=new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;el.querySelector(".lab-advanced-suite")?.remove();render();});});obs.observe(el,{childList:true,subtree:true});if(el.textContent.trim())render();}
window.GPLabAdvancedSuite={render,config};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
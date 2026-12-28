(() => {
"use strict";
if (window.GPLabCartographicPDF) return;
const API="https://geovisor-uwu.onrender.com";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const config=()=>{
 const frame=$("geovisor"),w=frame?.contentWindow,bridge=w?.GP_LAB_BRIDGE;
 const geometry=bridge?.getGeometry?.()||w?.ultimaConsultaGeoespacial?.geometria||null;
 const value=id=>$(id)?.value||"";
 return {sensor:value("pSensor"),index:value("pIndex"),start:Number(value("pStart")),end:Number(value("pEnd")),cloud:value("pSensor")==="Sentinel 1"?"No aplica":value("pCloud")+" %",method:value("pMethod"),module:document.querySelector("[data-module].active")?.dataset.module||"temporal",geometry};
};
const indexInfo={
 NDVI:["Índice de vegetación de diferencia normalizada","Expresa el contraste entre el infrarrojo cercano y el rojo; permite examinar vigor y cobertura vegetal."],
 EVI:["Índice de vegetación mejorado","Reduce parte de la influencia atmosférica y del fondo del dosel; es útil en coberturas densas."],
 SAVI:["Índice de vegetación ajustado al suelo","Incorpora un factor de ajuste del suelo para reducir su influencia en coberturas vegetales abiertas."],
 NDMI:["Índice de humedad de diferencia normalizada","Responde al contenido de agua de la vegetación y puede apoyar la evaluación de estrés hídrico."],
 NDWI:["Índice de diferencia normalizada del agua","Realza superficies de agua y variaciones asociadas; su interpretación depende de la banda y formulación empleadas."],
 NDSI:["Índice de nieve de diferencia normalizada","Permite identificar superficies con respuesta espectral compatible con nieve; requiere revisar sombras y otras superficies claras."],
 BSI:["Índice de suelo desnudo","Resalta superficies expuestas y suelo desnudo; no distingue por sí solo minería, roca o suelo agrícola."],
 NBR:["Índice de área quemada normalizado","Facilita la comparación de cambios espectrales asociados a perturbaciones y áreas quemadas."],
 NDBI:["Índice de diferencia normalizada edificada","Realza patrones espectrales asociados a superficies construidas; requiere validación con otras coberturas."],
 LST:["Temperatura de superficie terrestre","Representa temperatura radiométrica superficial estimada; no equivale a temperatura del aire."],
 VV:["Retrodispersión radar VV","Describe la respuesta radar co-polarizada; depende de humedad, rugosidad, geometría y estructura superficial."],
 VH:["Retrodispersión radar VH","Describe la respuesta radar cross-polarizada; puede aportar información sobre estructura y dispersión volumétrica."]
};
function geometryStats(g){
 if(!g)return {area:null,widthKm:null};
 const R=6371.0088,rings=[],points=[];
 const visit=x=>{if(!Array.isArray(x))return;if(x.length&&Array.isArray(x[0])&&typeof x[0][0]==="number"){rings.push(x);x.forEach(p=>{if(Array.isArray(p)&&typeof p[0]==="number")points.push(p);});return;}if(x.length>=2&&typeof x[0]==="number"&&typeof x[1]==="number"){points.push(x);return;}x.forEach(visit);};
 visit(g.coordinates||g.geometry?.coordinates||[]);
 if(!points.length)return {area:null,widthKm:null};
 let total=0;
 for(const ring of rings){let a=0;for(let i=0;i<ring.length-1;i++){const p1=ring[i],p2=ring[i+1];a+=(p2[0]-p1[0])*Math.PI/180*(2+Math.sin(p1[1]*Math.PI/180)+Math.sin(p2[1]*Math.PI/180));}total+=Math.abs(a*R*R/2);}
 const lons=points.map(p=>p[0]),lats=points.map(p=>p[1]),mid=(Math.min(...lats)+Math.max(...lats))/2;
 const widthKm=R*Math.cos(mid*Math.PI/180)*(Math.max(...lons)-Math.min(...lons))*Math.PI/180;
 return {area:total>0?total:null,widthKm:widthKm>0?widthKm:null};
}
function scaleDistance(widthKm){
 if(!widthKm)return null;const target=widthKm*.22,power=Math.pow(10,Math.floor(Math.log10(target))),n=target/power;
 return (n>=5?5:n>=2?2:1)*power;
}
function collectResults(host){
 const cards=[...host.querySelectorAll(".result-card,.index-card")].map(x=>({label:x.querySelector("small")?.innerText?.trim()||"Indicador",value:x.querySelector("strong")?.innerText?.trim()||""})).filter(x=>x.value);
 const tables=[...host.querySelectorAll("table")].map(t=>t.outerHTML);
 const paragraphs=[...host.querySelectorAll(":scope > p,.result-note,.result-context")].map(x=>x.innerText.trim()).filter(Boolean);
 return {cards,tables,paragraphs};
}
async function mapPNG(c){
 if(!c.geometry)throw Error("No se encontró el polígono del área de estudio en el geovisor.");
 const response=await fetch(API+"/descargar-png",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({indice:c.index,"año":c.end,satelite:c.sensor,nubosidad_max:c.cloud==="No aplica"?null:Number.parseFloat(c.cloud),geometria:c.geometry}),cache:"no-store"});
 if(!response.ok){const d=await response.json().catch(()=>({}));throw Error(d.detail||"El servicio no pudo producir el mapa PNG para el informe.");}
 const blob=await response.blob();if(!blob.type.includes("image"))throw Error("El servicio no devolvió una imagen cartográfica válida.");
 return await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob);});
}
function reportHTML(c,data,mapURL){
 const info=indexInfo[c.index]||[c.method||"Análisis geoespacial","La interpretación debe realizarse considerando la metodología, la resolución espacial, la temporalidad y las limitaciones de los datos de entrada."];
 const geoStats=geometryStats(c.geometry),area=geoStats.area,scaleKm=scaleDistance(geoStats.widthKm),scalePct=scaleKm&&geoStats.widthKm?Math.min(32,scaleKm/geoStats.widthKm*100):null,now=new Date(),date=now.toLocaleDateString("es-PE",{year:"numeric",month:"long",day:"numeric"});
 const metricRows=data.cards.length?data.cards.map(x=>"<tr><th>"+esc(x.label)+"</th><td>"+esc(x.value)+"</td></tr>").join(""):"<tr><td colspan='2'>El análisis no generó tarjetas estadísticas visibles.</td></tr>";
 const tables=data.tables.map((t,i)=>"<h3>Tabla de resultados "+(i+1)+"</h3>"+t).join("");
 const notes=data.paragraphs.map(x=>"<p>"+esc(x)+"</p>").join("");
 const mapBlock=mapURL?"<figure class='mapframe'><div class='mapstage'><img src='"+mapURL+"' alt='Mapa temático del área de estudio'><span class='north'>N<br>↑</span>"+(scalePct?"<span class='scalebar' style='width:"+scalePct+"%'><b></b><small>"+scaleKm.toLocaleString('es-PE',{maximumFractionDigits:2})+" km aprox.</small></span>":"")+"</div><figcaption>Figura 1. Mapa temático del Laboratorio Premium. Barra de escala estimada a partir de la extensión geográfica del área delimitada; es referencial y debe contrastarse con la proyección y el encuadre del mapa.</figcaption></figure>":"<div class='map-missing'>No se pudo recuperar una imagen cartográfica desde el servicio. El informe conserva los resultados y metadatos disponibles.</div>";
 return "<!doctype html><html lang='es'><head><meta charset='utf-8'><title>Informe técnico cartográfico · GEOVISOR PERÚ</title><style>"+
 "@page{size:A4;margin:16mm 15mm 18mm}*{box-sizing:border-box}body{font:10pt/1.48 'Segoe UI',Arial,sans-serif;color:#1c2c3c;margin:0}header{border-bottom:4px solid #174d68;padding:0 0 12px;margin-bottom:18px}.brand{display:flex;justify-content:space-between;align-items:center;gap:18px}.brand strong{font-size:18pt;letter-spacing:.04em;color:#123c58}.brand span{font-size:8pt;color:#577184;text-align:right}.kicker{font-size:8pt;letter-spacing:.16em;color:#287d8e;font-weight:800;text-transform:uppercase;margin-top:14px}h1{font-size:21pt;line-height:1.15;color:#123c58;margin:5px 0 8px}h2{font-size:14pt;color:#174d68;border-bottom:1px solid #c7d5df;padding-bottom:5px;margin:20px 0 9px}h3{font-size:10.5pt;color:#174d68;margin:14px 0 6px}.subtitle{font-size:10pt;color:#536b7c}.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:15px 0}.meta div{border:1px solid #cbd8e1;border-radius:5px;padding:8px}.meta small{display:block;color:#60798b;font-size:7.5pt;text-transform:uppercase}.meta b{display:block;color:#173e59;font-size:9pt;margin-top:3px}.mapframe{margin:14px 0 10px;border:1px solid #9fb2c0;padding:8px;break-inside:avoid}.mapstage{position:relative}.mapframe img{display:block;width:100%;max-height:155mm;object-fit:contain}.north{position:absolute;right:12px;top:10px;background:#fff;border:1px solid #9fb2c0;padding:4px 7px;font-weight:bold;text-align:center}.scalebar{position:absolute;left:18px;bottom:16px;display:block;min-width:32px;border-bottom:3px solid #172b3b;color:#172b3b;text-align:center}.scalebar b{display:block;border-left:2px solid #172b3b;border-right:2px solid #172b3b;height:7px}.scalebar small{display:block;background:#fff;padding:2px 4px;font-size:7pt;white-space:nowrap}.mapframe figcaption{font-size:8pt;color:#607383;margin-top:6px}.map-missing{padding:28px;border:1px dashed #9fb2c0;color:#667d8d;text-align:center}.legend-note{font-size:8pt;color:#607383;background:#f1f5f8;padding:9px;border-left:3px solid #2c8490}.metrics{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:8.5pt}.metrics th,.metrics td,.result-table th,.result-table td{border:1px solid #cbd6df;padding:6px;text-align:left}.metrics th{width:48%;background:#eef3f6;color:#244c65}.result-table{width:100%;border-collapse:collapse;font-size:8pt;break-inside:auto}.result-table tr{break-inside:avoid}.result-table th{background:#eaf0f4;color:#244c65}p{margin:6px 0}.method{background:#f1f5f8;border:1px solid #d4e0e7;padding:10px;border-radius:4px}.footer{border-top:1px solid #bdcbd5;margin-top:22px;padding-top:8px;color:#637888;font-size:7.5pt;display:flex;justify-content:space-between}.small{font-size:8pt;color:#607383}.pagebreak{break-before:page}@media print{body{print-color-adjust:exact;-webkit-print-color-adjust:exact}a{color:inherit}button{display:none}}"+
 "</style></head><body><header><div class='brand'><strong>GEOVISOR PERÚ</strong><span>LABORATORIO PREMIUM<br>INFORME TÉCNICO CARTOGRÁFICO</span></div><div class='kicker'>Documento técnico · "+esc(date)+"</div><h1>"+esc(info[0])+"</h1><div class='subtitle'>Análisis espacial de "+esc(c.index)+" · Periodo "+esc(c.start)+"–"+esc(c.end)+"</div></header>"+
 "<section class='meta'><div><small>Sensor / misión</small><b>"+esc(c.sensor)+"</b></div><div><small>Periodo analizado</small><b>"+esc(c.start)+" – "+esc(c.end)+"</b></div><div><small>Variable principal</small><b>"+esc(c.index)+"</b></div><div><small>Área delimitada</small><b>"+(area?area.toLocaleString("es-PE",{maximumFractionDigits:2})+" km²":"Geometría del usuario")+"</b></div><div><small>Filtro de nubosidad</small><b>"+esc(c.cloud)+"</b></div><div><small>Fecha de generación</small><b>"+esc(date)+"</b></div></section>"+
 "<h2>1. Mapa temático y referencia espacial</h2>"+mapBlock+"<div class='legend-note'><b>Nota cartográfica:</b> la imagen corresponde a la salida PNG del motor de análisis. La escala métrica y la leyenda temática deben interpretarse según la simbología que acompaña al producto original; no se asignan valores de escala ni clases que el servicio no haya proporcionado.</div>"+
 "<h2>2. Descripción técnica del análisis</h2><div class='method'><b>Variable:</b> "+esc(c.index)+". <b>Fundamento:</b> "+esc(info[1])+"<br><b>Procedimiento seleccionado:</b> "+esc(c.method)+"<br><b>Sensor:</b> "+esc(c.sensor)+". <b>Periodo:</b> "+esc(c.start)+"–"+esc(c.end)+".</div>"+
 "<h2>3. Indicadores y datos reportados</h2><table class='metrics'>"+metricRows+"</table>"+tables+
 "<h2>4. Observaciones e interpretación</h2>"+(notes||"<p>La interpretación debe considerar la variabilidad estacional, la calidad de las escenas, la resolución espacial y las limitaciones inherentes al índice seleccionado. No se infiere causalidad a partir de asociaciones espaciales o temporales.</p>")+
 "<h2>5. Fuentes, alcance y limitaciones</h2><p>Fuente de procesamiento: motor de análisis de GEOVISOR PERÚ / Laboratorio Premium. Los valores y tablas se reproducen desde los resultados visibles de la ejecución. La disponibilidad de observaciones está condicionada por el sensor, la cobertura de nubes, el periodo y el área seleccionada.</p><p>Este documento es un producto técnico de apoyo. Para uso regulatorio, pericial o de investigación, se recomienda contrastar la clasificación y las métricas con datos de referencia independientes y conservar los archivos ráster originales y su metadato.</p>"+
 "<div class='footer'><span>GEOVISOR PERÚ · Laboratorio Premium</span><span>Generado: "+esc(now.toISOString())+"</span></div><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),700));<\\/script></body></html>";
}
async function generate(button){
 const host=$("premiumResults"),c=config();if(!host||!host.textContent.trim()||host.querySelector(".result-empty"))throw Error("Primero ejecuta un análisis y espera sus resultados.");
 if(!c.geometry)throw Error("Delimita y consulta el área de estudio antes de generar el informe.");
 button.disabled=true;button.textContent="Preparando PDF cartográfico…";
 try{
  const w=window.open("","_blank");if(!w)throw Error("El navegador bloqueó la ventana del informe. Permite ventanas emergentes para este sitio.");
  w.document.write("<!doctype html><title>Preparando informe…</title><p style='font:16px Arial;padding:30px'>Generando mapa y componiendo el informe técnico…</p>");w.document.close();
  let mapURL=null;try{mapURL=await mapPNG(c);}catch(e){console.warn("Mapa PNG no disponible:",e);}
  w.document.open();w.document.write(reportHTML(c,collectResults(host),mapURL));w.document.close();
 }finally{button.disabled=false;button.textContent="PDF cartográfico profesional";}
}
function render(){
 const host=$("premiumResults");if(!host||!host.textContent.trim()||host.querySelector(".lab-cartographic-pdf"))return;
 const panel=document.createElement("section");panel.className="panel lab-cartographic-pdf";
 panel.innerHTML="<div class='lcs-head'><div><span class='lcs-kicker'>NUEVO FORMATO EDITORIAL</span><h3>Informe PDF cartográfico profesional</h3><p>Compone un documento A4 con membrete, mapa temático, periodo, sensor, descripción técnica, indicadores, tablas, observaciones y limitaciones. Mantiene intactas las descargas originales.</p></div></div><div class='lcs-actions'><button type='button' class='btn primary' data-cartopdf>PDF cartográfico profesional</button></div><small class='lcs-foot'>El navegador abrirá la vista de impresión: selecciona «Guardar como PDF». La escala no se inventa; se informa únicamente si el servicio proporciona una referencia cartográfica verificable.</small>";
 host.appendChild(panel);panel.querySelector("[data-cartopdf]").addEventListener("click",e=>generate(e.currentTarget).catch(err=>{const s=$("status");if(s){s.textContent=err.message;s.style.color="#fca5a5";}else alert(err.message);}));
}
function init(){const host=$("premiumResults");if(!host)return;let queued=false;const obs=new MutationObserver(records=>{const relevant=records.some(record=>![...record.addedNodes,...record.removedNodes].every(node=>node.nodeType===1&&(node.matches?.(".lab-cartographic-pdf")||node.closest?.(".lab-cartographic-pdf"))));if(!relevant||queued)return;queued=true;requestAnimationFrame(()=>{queued=false;host.querySelector(".lab-cartographic-pdf")?.remove();render();});});obs.observe(host,{childList:true,subtree:true});if(host.textContent.trim()&&!host.querySelector(".result-empty"))render();}
window.GPLabCartographicPDF={render,generate};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
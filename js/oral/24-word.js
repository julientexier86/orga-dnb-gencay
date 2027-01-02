// Une seule source de mise en page. Les générateurs jsPDF travaillent en mm.
// Conserver les lignes réelles de chaque page, y compris les en-têtes répétés.
window.OralWordLayout=(()=>{
 'use strict';
 const pt=72/25.4,tw=x=>Math.round(x*pt*20),points=x=>(x*pt).toFixed(3)+'pt';
 const xml=t=>String(t).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const bytes=s=>Uint8Array.from(atob(s.split(',').pop()),c=>c.charCodeAt(0));
 function capture(d){
  const pages=[];
  let cell=null,dashed=false;
  const page=()=>{
   const i=d.internal.getCurrentPageInfo().pageNumber-1;
   return pages[i]??={w:d.internal.pageSize.getWidth(),h:d.internal.pageSize.getHeight(),objects:[],tables:[]};
  };
  function wrap(name,fn){
   const original=d[name];
   d[name]=function(...args){const result=original.apply(this,args);fn(...args);return result;};
  }
  wrap('text',(value,x,y,opt={})=>{
   const lines=(Array.isArray(value)?value:[value]).flatMap(v=>PDF_CHARTE.assainir(String(v)).split(/\r?\n/));
   const size=d.getFontSize(),align=opt?.align||'left';
   const item={kind:'text',x,y,lines,align,size,bold:d.getFont().fontStyle.includes('bold'),
    color:d.getTextColor().slice(1),height:size*(opt?.lineHeightFactor||d.getLineHeightFactor()),
    width:Math.max(...lines.map(v=>d.getTextWidth(v)),1)};
   if(cell)cell.text=item;
   else if(lines.some(Boolean)){
    // Word peut ignorer le centrage des paragraphes VML. Ancrer le texte
    // à son abscisse PDF, sans inclure la réserve de largeur dans le calcul.
    if(align==='center'||align==='right'){
     const factor=align==='center' ? 0.5 : 1;
     lines.forEach((line,i)=>{
      if(!line)return;
      const width=d.getTextWidth(line);
      page().objects.push({...item,align:'left',lines:[line],width,x:x-factor*width,y:y+i*item.height/pt});
     });
    }else page().objects.push(item);
   }
  });
  wrap('addImage',(src,type,x,y,w,h)=>{
   if(!w||!h){const p=d.getImageProperties(src);if(!h)h=w*p.height/p.width;if(!w)w=h*p.width/p.height;}
   page().objects.push({kind:'image',src,type,x,y,w,h});
  });
  wrap('setLineDash',values=>{dashed=!!values?.length;});
  wrap('line',(x,y,x2,y2)=>{
   if(!cell)page().objects.push({kind:'line',x,y,w:x2-x,h:y2-y,stroke:d.getDrawColor(),line:d.getLineWidth(),dashed});
  });
  wrap('rect',(x,y,w,h,style)=>{
   const fill=style?.includes('F')?d.getFillColor():null;
   if(cell){cell.fill=fill;cell.stroke=d.getDrawColor();return;}
   page().objects.push({kind:'box',x,y,w,h,stroke:d.getDrawColor(),line:style==='F'?0:d.getLineWidth(),fill});
  });
  const auto=d.autoTable;
  d.autoTable=function(options){
   let table,row,owner;
   return auto.call(this,{...options,
    willDrawCell(data){
     if(options.willDrawCell?.(data)===false)return false;
     const c=data.cell,p=page();
     if(owner!==p){
      owner=p;row=null;table={x:c.x,y:c.y,columns:data.table.columns.map(k=>k.width),rows:[]};p.tables.push(table);
     }
     if(!row||Math.abs(row.y-c.y)>0.01){
      row={y:c.y,h:data.row.height,cells:[],head:data.section==='head'};table.rows.push(row);
     }
     cell={col:data.column.index,span:c.colSpan,rows:c.rowSpan,x:c.x,y:c.y,w:c.width,h:c.height,
      value:c.text.slice(),style:{...c.styles},pad:c.padding('left'),right:c.padding('right')};
     row.cells[cell.col]=cell;
    },
    didDrawCell(data){cell=null;options.didDrawCell?.(data);}
   });
  };
  return pages;
 }
 function runs(t,raise=0){
  const r='<w:rPr><w:rFonts w:ascii="Marianne" w:hAnsi="Marianne"/>'+(t.bold?'<w:b/>':'')+
   '<w:color w:val="'+t.color+'"/><w:position w:val="'+raise+'"/><w:sz w:val="'+Math.round(t.size*2)+'"/><w:lang w:val="fr-FR"/></w:rPr>';
  return '<w:r>'+r+t.lines.map(line=>'<w:t xml:space="preserve">'+xml(line)+'</w:t>').join('<w:br/>')+'</w:r>';
 }
 function paragraph(t,align,top=0,raise=0){
  return '<w:p><w:pPr><w:spacing w:before="'+Math.max(0,top)+'" w:after="0" w:line="'+Math.round(t.height*20)+'" w:lineRule="exact"/><w:jc w:val="'+align+'"/></w:pPr>'+runs(t,raise)+'</w:p>';
 }
 function shape(o,page,id,media){
  let {x,y,w,h}=o;
  const style=(z=1)=>'position:absolute;margin-left:'+points(x)+';margin-top:'+points(y)+';width:'+points(w)+';height:'+points(h)+';z-index:'+z+';mso-position-horizontal-relative:page;mso-position-vertical-relative:page;mso-wrap-style:none';
  const attr=' id="_x0000_s'+id+'"';
  let v;
  if(o.kind==='text'){
   // La réserve évite un retour à la ligne lié aux arrondis typographiques.
   w=Math.min(o.width+Math.max(4,o.width*.044),Math.max(o.width,page.w-x));
   y-=(o.height-o.size*.23)/pt;
   h=(o.lines.length*o.height+1)/pt;
   v='<v:rect'+attr+' style="'+style(5)+'" stroked="f" filled="f"><v:textbox inset="0,0,0,0" style="mso-fit-shape-to-text:t"><w:txbxContent>'+
    paragraph(o,o.align)+'</w:txbxContent></v:textbox><w10:wrap type="none"/></v:rect>';
  }else if(o.kind==='image'){
   v='<v:rect'+attr+' style="'+style(3)+'" stroked="f" filled="f"><v:imagedata r:id="'+media(o)+'"/><w10:wrap type="none"/></v:rect>';
  }else{
   const edge=!o.line?' stroked="f"':' strokecolor="'+o.stroke+'" strokeweight="'+points(o.line)+'"';
   if(o.kind==='box')v='<v:rect'+attr+' style="'+style()+'"'+edge+(o.fill?' fillcolor="'+o.fill+'"':' filled="f"')+'><w10:wrap type="none"/></v:rect>';
   else{
    v='<v:line'+attr+' style="position:absolute;z-index:2;mso-position-horizontal-relative:page;mso-position-vertical-relative:page" from="'+points(x)+','+points(y)+'" to="'+points(x+w)+','+points(y+h)+'"'+edge+'>'+(o.dashed?'<v:stroke dashstyle="dash"/>':'')+'<w10:wrap type="none"/></v:line>';
   }
  }
  return '<w:r><w:pict>'+v+'</w:pict></w:r>';
 }
 // Les deux listes de remise sur la pochette A3 sont côte à côte.
 function pairs(tables){
  const out=[];
  for(const t of tables){
   const prev=out.at(-1);
   if(!prev||Math.abs(t.y-prev.y)>.01||t.x<=prev.x){out.push(t);continue;}
   const gap=t.x-prev.x-prev.columns.reduce((a,b)=>a+b,0);
   if(gap<=0){out.push(t);continue;}
   const left=prev.columns.length;
   prev.columns.push(gap,...t.columns);
   const empty=w=>({span:1,rows:1,w,pad:0,right:0,value:[''],style:{fontSize:1,valign:'middle'}});
   prev.rows.forEach((row,i)=>{
    row.cells[left]=empty(gap);
    t.columns.forEach((width,j)=>{row.cells[left+1+j]=t.rows[i]?.cells[j]||empty(width);});
   });
  }
  return out;
 }
 function nativeTable(t){
  const total=t.columns.reduce((a,b)=>a+b,0);
  const grid=t.columns.map(w=>'<w:gridCol w:w="'+tw(w)+'"/>').join('');
  const edges=['top','left','bottom','right'];
  const margins=(a,b)=>'<w:tcMar>'+edges.map((k,i)=>'<w:'+k+' w:w="'+tw([0,a,0,b][i])+'" w:type="dxa"/>').join('')+'</w:tcMar>';
  const merged=[];
  const body=t.rows.map((r,i)=>{
   let cells='';
   for(let j=0;j<t.columns.length;j++){
    const c=r.cells[j]||merged[j];
    if(!c)throw Error('Cellule de tableau incomplète.');
    const continuation=!r.cells[j];
    if(c.rows>1)merged[j]=c;
    const s=c.style;
    const value=c.text||{lines:c.value,size:s.fontSize,height:s.fontSize*1.15,bold:s.fontStyle==='bold',color:'333333'};
    const text={...value,lines:continuation?['']:c.value};
    const border=edges.map(k=>{
     const weight=typeof s.lineWidth==='number'?s.lineWidth:s.lineWidth?.[k];
     return '<w:'+k+(weight?' w:val="single" w:sz="'+Math.max(2,Math.round(weight*pt*8))+'" w:color="'+(c.stroke||'#dddddd').slice(1)+'"':' w:val="nil"')+'/>';
    }).join('');
    cells+='<w:tc><w:tcPr><w:tcW w:w="'+tw(c.w)+'" w:type="dxa"/>'+
     (c.span>1?'<w:gridSpan w:val="'+c.span+'"/>':'')+(c.rows>1?'<w:vMerge w:val="'+(continuation?'continue':'restart')+'"/>':'')+
     '<w:tcBorders>'+border+'</w:tcBorders>'+(c.fill?'<w:shd w:val="clear" w:fill="'+c.fill.slice(1)+'"/>':'')+
     margins(c.pad,c.right)+'<w:vAlign w:val="'+(s.valign==='middle'?'center':s.valign)+'"/></w:tcPr>'+
     paragraph(text,s.halign==='right'?'right':s.halign==='center'?'center':'left',s.valign==='top'?tw(c.pad):0,Math.round(text.size*.15))+'</w:tc>';
    j+=c.span-1;
   }
   const next=t.rows[i+1];
   const height=tw(next?next.y:r.y+r.h)-tw(r.y);
   return '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="'+height+'" w:hRule="exact"/>'+(r.head?'<w:tblHeader/>':'')+'</w:trPr>'+cells+'</w:tr>';
  }).join('');
  return '<w:tbl><w:tblPr><w:tblW w:w="'+tw(total)+'" w:type="dxa"/><w:tblInd w:w="'+tw(t.x)+'" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+grid+'</w:tblGrid>'+body+'</w:tbl>';
 }
 async function download(pages,title,recipe){
  if(!pages?.length)throw Error('Aucune page à éditer.');
  const {Document,Packer}=window.docx,R=window.CHARTE_ETAT_RESSOURCES;
  const doc=new Document({title,creator:'Orga Exam',fonts:[{name:'Marianne',data:bytes(R.marianneRegular)},{name:'MarianneBold',data:bytes(R.marianneBold)}],sections:[{children:[]}]});
  const images=new Map(),rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  function media(o){
   if(!images.has(o.src)){
    const id=100+images.size,ext=/png/i.test(o.type)?'png':'jpg',fileName='image'+id+'.'+ext;
    doc.Media.addImage(fileName,{fileName,type:ext,data:bytes(o.src)});
    doc.Document.Relationships.addRelationship(id,rel+'/image','media/'+fileName);
    images.set(o.src,'rId'+id);
   }
   return images.get(o.src);
  }
  let id=1024;
  const content=pages.map((page,index)=>{
   const shapes=page.objects.map(o=>shape(o,page,++id,media)).join('');
   let end=0;
   const spacer=(gap,first)=>'<w:p><w:pPr>'+(first&&index?'<w:pageBreakBefore/>':'')+
    '<w:spacing w:before="0" w:after="0" w:line="'+Math.max(1,tw(gap))+'" w:lineRule="exact"/></w:pPr>'+(first?shapes:'')+'</w:p>';
   if(!page.tables.length)return spacer(1,true);
   return pairs(page.tables).map((t,i)=>{
    const start=spacer(t.y-end,!i),last=t.rows.at(-1);
    end=last.y+last.h;
    return start+nativeTable(t);
   }).join('');
  }).join('');
  const {w,h}=pages[0];
  const sect='<w:sectPr><w:pgSz w:w="'+tw(w)+'" w:h="'+tw(h)+'" w:orient="'+(w>h?'landscape':'portrait')+'"/><w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>';
  const data='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="'+rel+'" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w10="urn:schemas-microsoft-com:office:word"><w:body>'+content+sect+'</w:body></w:document>';
  const keys=doc.FontTable.fontOptionsWithKey.map(f=>f.fontKey.toUpperCase());
  const fonts='<w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="'+rel+'"><w:font w:name="Marianne"><w:family w:val="swiss"/><w:pitch w:val="variable"/><w:embedRegular r:id="rId1" w:fontKey="{'+keys[0]+'}"/><w:embedBold r:id="rId2" w:fontKey="{'+keys[1]+'}"/></w:font></w:fonts>';
  const a=document.createElement('a');
  const blob=await Packer.toBlob(doc,false,[{path:'word/document.xml',data},{path:'word/fontTable.xml',data:fonts}]);a.href=URL.createObjectURL(blob);
  a.download=window.Controle?.file(title+'.docx',blob,recipe)||title+'.docx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
 }
 return {capture,download};
})();

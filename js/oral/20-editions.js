// Documents Word modifiables. Les en-têtes et pieds Word suivent la pagination réelle.
window.OralWord=async function(zone,title,meta){
 const {Document,Packer,Paragraph,TextRun,Table,TableCell,TableRow,WidthType,
  Header,Footer,ImageRun,PageNumber,TableLayoutType,HeightRule,BorderStyle}=window.docx;
 const R=window.CHARTE_ETAT_RESSOURCES, bleu='000091', texte='3A3A3A', gris='666666';
 const font='Marianne', width=10316, index=String(meta.index);
 const bytes=s=>Uint8Array.from(atob(s.split(',').pop()),c=>c.charCodeAt(0));
 const line={style:BorderStyle.SINGLE,size:4,color:'DDDDDD'};
 const borders=border=>Object.fromEntries(['top','left','bottom','right','insideHorizontal','insideVertical'].map(k=>[k,border]));
 const none=borders({style:BorderStyle.NONE,size:0,color:'FFFFFF'});
 const para=(text,size=21,bold=false,color=texte,extra={})=>new Paragraph({
  spacing:{after:0},children:[new TextRun({text,font,color,size,bold})],...extra
 });
 const image=(data,w,h,type='png')=>new Paragraph({spacing:{after:0},children:[
  new ImageRun({data:bytes(data),type,transformation:{width:Math.round(w),height:Math.round(h)}})
 ]});
 function table(widths,rows,edges=none){
  return new Table({rows,columnWidths:widths,layout:TableLayoutType.FIXED,
   width:{size:width,type:WidthType.DXA},borders:edges,margins:{left:0,right:0,top:0,bottom:0}});
 }
 function cell(size,children,extra={}){
  return new TableCell({children,width:{size,type:WidthType.DXA},verticalAlign:'center',...extra});
 }
 const right={alignment:'right'}, center={alignment:'center'};
 const info=[meta.academie,meta.rne?'RNE '+meta.rne:''].filter(Boolean).join(' · ');
 const identity=[para(meta.nom,20,true,texte,right)];
 if(info)identity.push(para(info,17,false,gris,right));
 const convocations=index==='1'&&Array.isArray(meta.letters);
 if(convocations&&meta.session)identity.push(para(meta.session,17,false,gris,right));
 let logo;
 if(/^data:image\/(png|jpe?g);base64,/i.test(meta.logo)){
  const img=new Image();
  img.src=meta.logo;
  try{
   await img.decode();
   const ratio=Math.min(83/img.naturalWidth,60/img.naturalHeight);
   logo=image(meta.logo,img.naturalWidth*ratio,img.naturalHeight*ratio,/image\/png/i.test(meta.logo)?'png':'jpg');
  }catch{ /* Un logo illisible ne bloque pas la remise des convocations. */ }
 }
 const widths=[1500,width-1500-(logo?1500:0)];
 const cells=[cell(widths[0],[image(R.blocMarque,84*R.blocMarqueRatio,84)]),cell(widths[1],identity)];
 if(logo){widths.push(1500);cells.push(cell(1500,[logo],{margins:{left:160}}));}
 const header=new Header({children:[...(window.Controle?.draft()?[para('BROUILLON',18,true,'8D3220',center)]:[]),table(widths,[new TableRow({children:cells})])]});
 const date=['4','5'].includes(index)?'':'Document généré le '+window.PDF_CHARTE.dateFR();
 const page=new Paragraph({...right,spacing:{after:0},children:[new TextRun({
  font,size:14,color:gris,children:['Page ',PageNumber.CURRENT,' / ',PageNumber.TOTAL_PAGES]
 })]});
 const footer=new Footer({children:[table([3900,2516,3900],[new TableRow({children:[
  cell(3900,[para([convocations?meta.footerName:meta.nom,meta.session].filter(Boolean).join(' · '),14,false,gris)]),
  cell(2516,[para(date,14,false,gris,center)]),cell(3900,[page])
 ]})],{...none,top:line})]});
 const proportions=[
  [14,9,13,9,9,23,23],[22,17,23,19,19],[15,10,14,9,10,15,27],
  [14,14,40,32],[17,17,66],[10,10,26,28,26],[40,60]
 ];
 function editableTable(item){
  const cols=proportions[index].map(p=>Math.floor(width*p/100));
  cols[0]+=width-cols.reduce((a,b)=>a+b,0);
  const rows=[...item.rows].map((tr,n)=>new TableRow({
   tableHeader:n===0,cantSplit:true,
   height:{rule:HeightRule.ATLEAST,value:n&&index==='6'?1190:n&&index==='3'?800:420},
   children:[...tr.cells].map((td,c)=>cell(cols[c],[
    para(td.textContent.trim().replace(/^_{3,}$/,''),index==='4'?24:18,!n,n?texte:'FFFFFF')
   ],{shading:{fill:!n?bleu:n%2?'FFFFFF':'F5F5FE'},margins:{top:65,bottom:65,left:70,right:70}}))
  }));
  return table(cols,rows,borders(line));
 }
 const content=[];
 if(convocations){
  const frame=children=>table([width],[new TableRow({cantSplit:true,children:[
   cell(width,children,{margins:{top:300,bottom:330,left:330,right:330}})
  ]})],borders({...line,color:bleu,size:8}));
  const signatures=new Map();
  async function signature(data){
   if(!/^data:image\/(png|jpe?g);base64,/i.test(data))return;
   if(!signatures.has(data)){
    const img=new Image();
    img.src=data;
    try{
     await img.decode();
     const ratio=Math.min(195/img.naturalWidth,78/img.naturalHeight);
     signatures.set(data,{data:bytes(data),type:/image\/png/i.test(data)?'png':'jpg',
      transformation:{width:Math.round(img.naturalWidth*ratio),height:Math.round(img.naturalHeight*ratio)}});
    }catch{signatures.set(data,null);}
   }
   return signatures.get(data);
  }
  const gap=after=>({spacing:{after}});
  const signed={...center,indent:{left:5100}};
  for(const [i,l] of meta.letters.entries()){
   const instructions=String(l.text||'').split(/\r?\n/);
   const lines=instructions.reduce((sum,s)=>sum+Math.max(1,Math.ceil(s.length/84)),0);
   const extraLines=Math.max(0,lines-2)+Math.floor((l.sujet||'').length/70);
   content.push(
    para(l.title,32,true,bleu,{...center,pageBreakBefore:i>0,...gap(35)}),
    para('Épreuve orale · Date de l’épreuve : '+l.date,21,false,bleu,{...center,...gap(590)}),
    frame([
     para(l.identity,24,true,bleu,gap(350)),
     para('Classe : '+l.classe,22,false,bleu,gap(145)),
     para('Parcours : '+l.parcours,22,true,bleu,gap(50)),
     new Paragraph({...gap(180),children:[
      new TextRun({text:'Sujet :   ',font,size:22,color:bleu,bold:true}),
      new TextRun({text:l.sujet,font,size:22,color:bleu})
     ]})
    ]),
    new Paragraph({spacing:{after:0,line:260,lineRule:'exact'}}),
    frame([
     para(l.jury,22,true,bleu,gap(245)),
     ...(l.arrival?[para('HEURE DE CONVOCATION : '+l.arrival,22,true,'FF0000',gap(290))]:[]),
     para('Heure de passage : '+l.start,28,true,'000000')
    ]),
    ...(l.text?[para('CONSIGNES IMPORTANTES :',21,true,'000000',{spacing:{before:570,after:80}}),
    ...instructions.map(s=>para(s,21,false,'000000'))]:[]),
    para(l.place,22,false,'000000',{...signed,spacing:{before:Math.max(180,3250-extraLines*320),after:65}}),
    para(l.director,22,true,'000000',{...signed,...gap(85)}),
    para(l.sign,22,true,'000000',signed)
   );
   const picture=await signature(l.signature);
   if(picture)content.push(new Paragraph({...signed,...gap(0),children:[new ImageRun(picture)]}));
  }
 }else for(const sheet of zone.querySelectorAll('.osheet')){
  const items=[...sheet.querySelectorAll('h2,h3,p,table')].filter(el=>!el.closest('header,footer')&&el.textContent.trim());
  for(const [k,item] of items.entries()){
   if(item.tagName==='TABLE'){content.push(editableTable(item));continue;}
   const head=item.tagName==='H2', sub=item.tagName==='H3', session=sub&&k===1;
   const text=item.textContent.trim(), blank=/^_{3,}$/.test(text);
   const sign=item.tagName==='P'&&k===items.length-1&&!blank;
   content.push(para(blank?'':text,head?32:session?20:sub?23:21,head||sub&&!session,
    session?gris:head||sub?bleu:texte,{
     alignment:head||session?'center':sign?'right':'left',
     pageBreakBefore:k===0&&content.length>0,keepNext:(head||sub)&&k<items.length-1,
     spacing:{before:sign?460:sub&&!session?180:0,after:session||!sub?170:65,...(blank?{line:540,lineRule:'atLeast'}:{})},
     ...(blank?{border:{bottom:line}}:{})
    }));
  }
 }
 if(!content.length)throw Error('Aucun passage à éditer.');
 const doc=new Document({title,creator:'Orga Exam',fonts:[{name:font,data:bytes(R.marianneRegular)}],
  sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:convocations?1680:2140,bottom:1050,left:795,right:795,header:convocations?220:480,footer:350}}},
   headers:{default:header},footers:date?{default:footer}:{},children:content}]});
 const blob=await Packer.toBlob(doc),url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download=window.Controle?.file(title+'.docx',blob)||title+'.docx';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
};

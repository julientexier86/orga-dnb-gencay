/* Éditions de l’atelier oral. Les ressources et la charte restent celles d’Orga Exam. */
window.OralCharte=(()=>{
 const R=window.CHARTE_ETAT_RESSOURCES,C=window.PDF_CHARTE;
 for(const [weight,data] of [['400',R.marianneRegular],['700',R.marianneBold]]){
  document.fonts.add(new FontFace('MarianneOral','url(data:font/ttf;base64,'+data+')',{weight}));
 }
 function pdf(zone,title,meta){
  const index=meta.index;
  const d=new window.jspdf.jsPDF({orientation:index==='0'?'landscape':'portrait',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
  d.__oralMeta=meta;
  d.__sansPied=['4','5'].includes(index);
  if(index==='1'){
   if(!meta.letters.length)throw Error('Aucun candidat planifié.');
   meta.letters.forEach((c,i)=>{if(i)d.addPage();drawOralConvocation(d,c);});
   d.__recipe35={model:52};d.save('Convocations_Oral.pdf');return;
  }
  const W=d.internal.pageSize.getWidth(),bottom=d.internal.pageSize.getHeight()-19;
  zone.querySelectorAll('.osheet').forEach((sheet,i)=>{
   if(i)d.addPage();
   const header=()=>C.enTete(d,{titre:sheet.querySelector('h2').textContent,sousTitre:meta.session,session:false,marge:14});
   const top=header();
   let y=top;
   for(const el of sheet.querySelectorAll(':scope > h3:not(.osession),:scope > p,table')){
    if(el.tagName==='TABLE'){
     const rows=Array.from(el.rows,row=>Array.from(row.cells,c=>c.textContent));
     const head=rows.shift();
     const writing=index==='6'||index==='3';
     if(writing)for(const row of rows)row[row.length-1]='';
     if(y+27>bottom){d.addPage();y=header();}
     d.autoTable({...C.tableau,head:[head],body:rows,startY:y,
      styles:{...C.tableau.styles,valign:'middle',fontSize:index==='4'?12:9,minCellHeight:index==='6'?21:writing?14:8},
      headStyles:{...C.tableau.headStyles,minCellHeight:9},
      columnStyles:writing?{[head.length-1]:{cellWidth:index==='6'?103:52}}:{},
      margin:{left:14,right:14,top,bottom:19},rowPageBreak:'avoid',showHead:'everyPage',
      willDrawPage:data=>{if(data.pageNumber>1)header();}
     });
     y=d.lastAutoTable.finalY+5;
    }else if(el.textContent.trim()){
     if(index==='6'&&/^_{3,}$/.test(el.textContent)){
      if(y+12>bottom){d.addPage();y=header();}
      d.setDrawColor(...C.couleurs.filet);d.setLineWidth(0.2);d.line(14,y+9,W-14,y+9);y+=12;
      continue;
     }
     const bold=el.tagName==='H3';
     const style=()=>{d.setFont(C.POLICE,bold?'bold':'normal');d.setFontSize(bold?11:10);d.setTextColor(...(bold?C.couleurs.bleu:C.couleurs.texte));};
     style();
     for(const line of d.splitTextToSize(el.textContent,W-28)){
      if(y+(bold?21:5)>bottom){d.addPage();y=header();style();}
      d.text(line,14,y+4);y+=5;
     }
     y+=3;
    }
   }
  });
  d.save(title+'.pdf');
 }
 async function excel(tables,meta){
  if(!('regeneratorRuntime' in window))window.regeneratorRuntime=undefined;
  if(typeof ExcelJS==='undefined')await chargerBibliotheque('js/vendor/exceljs.min.js');
  const wb=new ExcelJS.Workbook();
  const mark=wb.addImage({base64:R.blocMarque,extension:'png'});
  for(const {name,rows} of tables){
   const ws=wb.addWorksheet(name,{views:[{state:'frozen',ySplit:4,showGridLines:false}],
    pageSetup:{orientation:'landscape',paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:4'}});
   const n=rows[0].length;
   ws.addImage(mark,{tl:{col:0,row:0},ext:{width:78*R.blocMarqueRatio,height:78}});
   [meta.nom,name,meta.session].forEach((v,i)=>{
    ws.mergeCells(i+1,2,i+1,n);
    const row=ws.getRow(i+1),c=row.getCell(2);
    row.height=23;c.value=v;c.alignment={horizontal:'right',vertical:'middle'};
    c.font={name:'Marianne',size:i===1?15:10,bold:i!==2,color:{argb:i===1?'FF000091':'FF3A3A3A'}};
   });
   rows[0].forEach((_,i)=>{ws.getColumn(i+1).width=Math.min(48,Math.max(i?13:21,...rows.map(r=>String(r[i]??'').length+4)));});
   rows.forEach((values,i)=>{
    const row=ws.getRow(i+4);row.values=values;
    row.height=19*Math.max(1,...values.map((v,k)=>Math.ceil(String(v??'').length/(ws.getColumn(k+1).width-3))));
    row.eachCell(c=>{
     c.font={name:'Marianne',bold:!i,size:10,color:{argb:i?'FF3A3A3A':'FFFFFFFF'}};
     c.fill={type:'pattern',pattern:'solid',fgColor:{argb:!i?'FF000091':i%2?'FFFFFFFF':'FFF5F5FE'}};
     c.alignment={vertical:'middle',wrapText:true};
     c.border={bottom:{style:'thin',color:{argb:'FFDDDDDD'}}};
    });
   });
   ws.autoFilter={from:{row:4,column:1},to:{row:3+rows.length,column:n}};
   if(window.Controle?.draft())ws.headerFooter.oddHeader='&CBROUILLON';
   ws.headerFooter.oddFooter='&LOrga Exam&RPage &P / &N';
  }
  const link=document.createElement('a');
  const blob=new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});link.href=URL.createObjectURL(blob);
  link.download=window.Controle?.file('Organisation-orale.xlsx',blob)||'Organisation-orale.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 }
 return {pdf,excel};
})();

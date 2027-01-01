// Même source PDF pour l’aperçu, l’impression et le fac-similé Word.
// PDF.js et son worker sont regroupés en script classique pour file://.
window.OralRendu = (() => {
  const source = new URL('../vendor/pdfjs-4.10.38.min.js', document.currentScript.src);
  let loading;
  function load() {
    if (!loading) loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = source;
      script.onload = () => window.OralPdfGetDocument ? resolve(window.OralPdfGetDocument) : reject();
      script.onerror = reject;
      document.head.append(script);
    }).catch(() => {
      loading = null;
      throw new Error('Lecteur PDF local indisponible.');
    });
    return loading;
  }

  async function render(pdf, number, scale) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    return { canvas, width: viewport.width / scale, height: viewport.height / scale };
  }

  async function* pages(pdf, progress) {
    for (let i = 1; i <= pdf.numPages; i++) {
      progress(i);
      const {canvas, width, height} = await render(pdf, i, 2.5);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      canvas.width = canvas.height = 0;
      if (!blob) throw new Error('Image de page indisponible.');
      yield {blob, width, height};
    }
  }

  async function printPages(pdf, title, progress) {
    const frame = document.createElement('iframe');
    frame.title = title;
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;border:0';
    document.body.append(frame);
    const win = frame.contentWindow, doc = frame.contentDocument;
    const urls = [];
    function close() {
      urls.forEach(url => URL.revokeObjectURL(url));
      frame.remove();
    }
    try {
      doc.title = title;
      const style = doc.createElement('style');
      style.textContent = 'body{margin:0}img{display:block;break-inside:avoid}img+img{break-before:page}';
      doc.head.append(style);
      const sizes = new Map();
      for await (const {blob,width,height} of pages(pdf, progress)) {
        const w = Math.round(width * 25.4 / 72), h = Math.round(height * 25.4 / 72);
        const size = w+'mm '+h+'mm';
        if (!sizes.has(size)) {
          const name = 'papier'+sizes.size;
          sizes.set(size, name);
          if (sizes.size === 1) style.textContent += '@page{size:'+size+';margin:0}';
          style.textContent += '@page '+name+'{size:'+size+';margin:0}';
        }
        const img = doc.createElement('img');
        img.style.cssText = 'page:'+sizes.get(size)+';width:'+w+'mm;height:'+h+'mm';
        img.src = URL.createObjectURL(blob);
        urls.push(img.src);
        doc.body.append(img);
        await img.decode();
      }
      win.addEventListener('afterprint', () => setTimeout(close, 500), {once:true});
      win.print();
      if (frame.isConnected) setTimeout(close, 600000);
    } catch (error) {
      close();
      throw error;
    }
  }

  async function word(pdf, title, progress) {
    const {Document, Packer, Paragraph, ImageRun} = window.docx;
    const sections = [];
    for await (const {blob,width,height} of pages(pdf, progress)) {
      // docx échange les deux dimensions quand l’orientation est paysage.
      const size = {
        width: Math.round(Math.min(width,height)*20),
        height: Math.round(Math.max(width,height)*20),
        orientation: width > height ? 'landscape' : 'portrait'
      };
      const margin = {top:0,right:0,bottom:0,left:0,header:0,footer:0,gutter:0};
      const image = new ImageRun({
        type:'png', data:new Uint8Array(await blob.arrayBuffer()),
        transformation:{width:width*96/72,height:height*96/72},
        floating:{
          horizontalPosition:{relative:'page',offset:0},
          verticalPosition:{relative:'page',offset:0},
          behindDocument:true
        }
      });
      sections.push({
        properties:{page:{size,margin}},
        children:[new Paragraph({spacing:{before:0,after:0}, children:[image]})]
      });
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await Packer.toBlob(new Document({title,sections})));
    link.download = title.replace(/[\\/:*?"<>|]/g,'-')+' - fac-similé.docx';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }

  async function mount(zone, bytes, title = 'Document') {
    const tools = document.createElement('div'), view = document.createElement('div');
    tools.className = 'orow';
    tools.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px';
    const status = document.createElement('span');
    status.setAttribute('role','status');
    status.textContent = 'Préparation de l’aperçu…';
    zone.replaceChildren(tools,view);
    let task, pdf, current = 0, busy = true;
    const active = () => zone.isConnected && zone.contains(view);
    const observer = new MutationObserver(() => {
      if (!active()) {
        observer.disconnect();
        task?.destroy().catch(() => {});
      }
    });
    observer.observe(document.body,{childList:true,subtree:true});

    function button(label, action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.disabled = true;
      b.onclick = async () => {
        if (busy) return;
        busy = true;
        update();
        try {
          await action();
          status.textContent = position();
        } catch (error) {
          if (active()) status.textContent = 'Opération impossible. Utilisez le PDF.';
        } finally {
          busy = false;
          update();
        }
      };
      tools.append(b);
      return b;
    }
    const prev = button('Précédente', () => show(current-1));
    tools.append(status);
    const next = button('Suivante', () => show(current+1));
    const print = button('Imprimer', () => printPages(pdf,title,progress));
    const doc = button('Word (fac-similé)', () => word(pdf,title,progress));
    doc.title = 'Chaque page est une image. Le texte ne sera pas modifiable.';
    function update() {
      prev.disabled = busy || current <= 1;
      next.disabled = busy || current >= pdf.numPages;
      print.disabled = doc.disabled = busy;
    }
    function position() { return 'Page '+current+' sur '+pdf.numPages; }
    function progress(i) {
      if (!active()) throw new Error('Aperçu fermé.');
      status.textContent = 'Préparation de la page '+i+' sur '+pdf.numPages+'…';
    }
    async function show(i) {
      const {canvas} = await render(pdf,i,2);
      current = i;
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label', title+' — '+position());
      canvas.style.cssText = 'display:block;width:100%;height:auto;max-width:'+canvas.width+'px;margin:auto';
      view.replaceChildren(canvas);
      view.scrollTop = 0;
    }
    try {
      const getDocument = await load();
      if (!active()) return;
      task = getDocument({data:bytes.slice(), isEvalSupported:false, useSystemFonts:true});
      pdf = await task.promise;
      await show(1);
      busy = false;
      status.textContent = position();
      update();
    } catch (error) {
      if (active()) status.textContent = 'Aperçu indisponible. Utilisez le PDF.';
    }
  }
  return {mount};
})();

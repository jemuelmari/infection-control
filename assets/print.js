/* Exam result printouts: PDF (jsPDF) and Word (docx). Long bond paper 8.5 x 13 in. Layout follows the TSU Evaluation Exam template. */
(function () {
  const VMGO = {
    vision: 'A premier university of global distinction in inclusive education, sustainable innovation, and community transformation.',
    mission: 'TSU develops future-ready professionals, innovative researchers, servant-leaders, and empowered communities through inclusive instruction, impactful research, transformative extension, and sustainable production across all programs responsive to the development needs of Tarlac, Central Luzon, and beyond.',
    goal: 'The goal of the Nursing Department is on the holistic development of the person to be a professionally competent and caring nurse imbued with the following core values of love of God, love of country and service to man.',
    obj: ['To prepare graduates for the practice of nursing in various settings by providing the broadest basic education, skills and competencies for future leadership positions in nursing.', 'To develop among the students, the spirit of compassionate caring, quality of service, social insight, and commitment in health care of the nation.', 'To continue to strengthen and facilitate health research initiatives and maintain active outreach programs with the community through coordination and collaboration of undertakings.']
  };
  const LINES = ['Republic of the Philippines', 'TARLAC STATE UNIVERSITY', 'COLLEGE OF SCIENCE', 'Department of Nursing', 'Lucinda Campus, Brgy. Ungot, Tarlac City Philippines 2300', 'Tel.no.: (045) 493-1865 Fax: (045) 982-0110 website: www.tsu.edu.ph', 'Awarded Level IV Reaccredited Status by the Accrediting Agency of Chartered Colleges and Universities in the Philippines Inc (AACCUP)'];
  const TITLE1 = 'NCM 103: Fundamentals of Nursing Practice (Skills Laboratory)';
  const TITLE2 = 'Infection Control: Hand Hygiene, PPE, Sterile Field and Sterile Gloving – Evaluation Exam (30 items)';
  const L = 'ABCD';

  function loadImg(url) {
    return fetch(url).then((r) => r.arrayBuffer()).then((buf) => {
      const bytes = new Uint8Array(buf); let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return { bytes, dataUrl: 'data:image/png;base64,' + btoa(bin) };
    });
  }
  let logos = null;
  async function getLogos() { if (!logos) logos = { tsu: await loadImg('assets/logo-tsu.png'), cs: await loadImg('assets/logo-cs.png') }; return logos; }

  const studentName = (p) => U.listName(p);
  const timeSpent = (d) => { const m = Math.max(0, Math.round((d.submittedAt - d.startedAt) / 60000)); return m + ' min'; };
  const statusText = (d) => (d.pass ? 'Passed (3.0 or better)' : 'Below passing (3.0)');
  const yesNo = (it) => (it.answer == null ? 'No answer' : it.answer === it.correct ? 'Correct' : 'Incorrect');

  /* ============================== PDF ============================== */
  async function buildPdf(list, opts) {
    const lg = await getLogos();
    const { jsPDF } = window.jspdf;
    const W = 215.9, H = 330.2, ML = 19, MR = 19, MT = 12, MB = 16, CW = W - ML - MR;
    const doc = new jsPDF({ unit: 'mm', format: [W, H], orientation: 'portrait' });
    let y = MT, first = true;
    const lh = (pt) => pt * 0.3528 * 1.28;
    function font(style, size) { doc.setFont('helvetica', style); doc.setFontSize(size); }
    function para(text, x, w, pt, style, o) {
      o = o || {}; font(style || 'normal', pt);
      const lines = doc.splitTextToSize(text, w); const h = lines.length * lh(pt);
      if (!o.measure) { doc.text(lines, x, y + lh(pt) * 0.8, { align: o.align || 'left', maxWidth: w, lineHeightFactor: 1.28 }); }
      return h;
    }
    function ensure(h) { if (y + h > H - MB) { doc.addPage(); y = MT + 4; return true; } return false; }

    function header(d) {
      doc.addImage(lg.tsu.dataUrl, 'PNG', ML + 4, y, 23, 23);
      doc.addImage(lg.cs.dataUrl, 'PNG', W - MR - 27, y, 23, 23);
      let ty = y + 1;
      const rows = [[LINES[0], 8.5, 'normal'], [LINES[1], 8.5, 'normal'], [LINES[2], 10.5, 'bold'], [LINES[3], 10.5, 'bold'], [LINES[4], 6.8, 'normal'], [LINES[5], 6.8, 'normal']];
      rows.forEach((r) => { font(r[2], r[1]); doc.text(r[0], W / 2, ty + 3, { align: 'center' }); ty += lh(r[1]) + 0.4; });
      y += 27.5;
      font('normal', 6.2); doc.text(LINES[6], W / 2, y + 2, { align: 'center', maxWidth: CW });
      y += 4; doc.setDrawColor(0); doc.setLineWidth(0.3); doc.line(ML, y, W - MR, y); y += 3;
      // VMGO table
      const cols = [0.17, 0.3, 0.2, 0.33].map((f) => f * CW); const heads = ['VISION', 'MISSION', 'GOAL', 'OBJECTIVES'];
      const bodies = [VMGO.vision, VMGO.mission, VMGO.goal, VMGO.obj.join('\n\n')];
      font('normal', 5.8); const lineSets = bodies.map((b, i) => doc.splitTextToSize(b, cols[i] - 3)); const rows2 = Math.max.apply(null, lineSets.map((s) => s.length));
      const th = 4.5, bh = rows2 * lh(5.8) + 3;
      doc.setLineWidth(0.2); doc.rect(ML, y, CW, th + bh);
      let cx = ML;
      cols.forEach((w, i) => {
        if (i) doc.line(cx, y, cx, y + th + bh);
        font('bold', 6.2); doc.text(heads[i], cx + w / 2, y + 3.2, { align: 'center' });
        font('normal', 5.8); doc.text(lineSets[i], cx + w / 2, y + th + 3 + 0.2, { align: 'center', lineHeightFactor: 1.28 });
        cx += w;
      });
      doc.line(ML, y + th, W - MR, y + th);
      y += th + bh + 5;
      // fields
      const lx = ML, mid = ML + CW * 0.68;
      font('normal', 10);
      const fields = [['Name:', studentName(d.profile), 'Score:', d.score + ' / ' + d.total + '   (Grade ' + U.gradeText(d.grade) + ')'], ['Year and Section / Group:', d.profile.section + ' / ' + d.profile.group, 'Date:', U.fmtDate(d.submittedAt)]];
      fields.forEach((f) => {
        font('normal', 10); doc.text(f[0], lx, y + 4);
        const lw = doc.getTextWidth(f[0]) + 2;
        doc.setLineWidth(0.2); doc.line(lx + lw, y + 4.6, mid - 6, y + 4.6);
        font('bold', 10); doc.text(f[1], lx + lw + 1, y + 3.9, { maxWidth: mid - 8 - lx - lw });
        font('normal', 10); doc.text(f[2], mid, y + 4);
        const rw = doc.getTextWidth(f[2]) + 2; doc.line(mid + rw, y + 4.6, W - MR, y + 4.6);
        font('bold', 9); doc.text(f[3], mid + rw + 1, y + 3.9, { maxWidth: W - MR - mid - rw - 1 });
        y += 7;
      });
      y += 3;
      font('bold', 10.5); doc.text(TITLE1, W / 2, y + 3, { align: 'center' }); y += 5.5;
      font('normal', 9.5); const t2 = doc.splitTextToSize(TITLE2, CW); doc.text(t2, W / 2, y + 3, { align: 'center' }); y += t2.length * 4.6 + 1;
      font('italic', 9); doc.text('Examination results: student responses and answer key', W / 2, y + 3, { align: 'center' }); y += 6;
    }

    function summary(d) {
      const items = [['Raw score', d.score + ' / ' + d.total], ['Transmuted grade', U.gradeText(d.grade)], ['Result', d.pass ? 'Passed' : 'Below passing'], ['Exam set', 'Set ' + d.set], ['Date and time taken', U.fmtDT(d.submittedAt)], ['Time used', timeSpent(d)]];
      const colW = CW / 3, rowH = 11;
      doc.setFillColor(240, 244, 244); doc.setDrawColor(150); doc.setLineWidth(0.2); doc.rect(ML, y, CW, rowH * 2, 'FD');
      items.forEach((it, i) => {
        const cx = ML + (i % 3) * colW + 3, cy = y + Math.floor(i / 3) * rowH;
        font('normal', 7.2); doc.setTextColor(90); doc.text(it[0], cx, cy + 4); doc.setTextColor(0);
        font('bold', 10); doc.text(it[1], cx, cy + 8.6, { maxWidth: colW - 4 });
      });
      y += rowH * 2 + 2;
      if (d.late) { font('bold', 8); doc.setTextColor(180, 60, 30); doc.text('Flag: this exam was submitted after the time limit.', ML, y + 3); doc.setTextColor(0); y += 5; }
      // legend
      font('normal', 8); doc.setDrawColor(0); doc.setLineWidth(0.25);
      doc.rect(ML, y + 0.6, 3, 3, 'F'); doc.text("Student's answer", ML + 4.5, y + 3.2);
      check(ML + 36, y + 2.2); doc.text('Correct answer (bold)', ML + 41, y + 3.2);
      y += 7;
    }
    function check(cx, cy) { doc.setDrawColor(0, 120, 60); doc.setLineWidth(0.55); doc.line(cx - 1.4, cy, cx - 0.4, cy + 1.2); doc.line(cx - 0.4, cy + 1.2, cx + 1.6, cy - 1.4); doc.setDrawColor(0); doc.setLineWidth(0.2); }

    function body(d) {
      d.blocks.forEach((b, bi) => {
        font('bold', 10);
        const sitText = 'Situation ' + (bi + 1) + '. ' + b.text;
        const sl = doc.splitTextToSize(sitText, CW); const sh = sl.length * lh(10) + 2;
        ensure(sh + 30);
        font('bold', 10); doc.text(sl, ML, y + 3.4, { lineHeightFactor: 1.28 }); y += sh + 1;
        b.items.forEach((it) => {
          font('normal', 10);
          const stem = doc.splitTextToSize(it.no + '.  ' + it.q, CW - 26);
          const opts = it.o.map((t) => doc.splitTextToSize(t, CW - 26));
          const rat = opts && 0;
          let need = stem.length * lh(10) + 1 + opts.reduce((a, l) => a + l.length * lh(10) + 0.8, 0) + 2;
          let ratLines = [];
          if (d._rationale) { font('italic', 8.2); ratLines = doc.splitTextToSize('Rationale: ' + it.rationale, CW - 14); need += ratLines.length * lh(8.2) + 1.5; }
          ensure(need);
          font('normal', 10); doc.text(stem, ML + 8, y + 3.4, { lineHeightFactor: 1.28 });
          // result tag
          const tag = yesNo(it); font('bold', 7.5);
          if (tag === 'Correct') doc.setTextColor(0, 120, 60); else if (tag === 'Incorrect') doc.setTextColor(185, 55, 35); else doc.setTextColor(120);
          doc.text(tag, W - MR, y + 3.4 - (stem.length - 1) * 0 , { align: 'right' }); doc.setTextColor(0);
          y += stem.length * lh(10) + 1;
          opts.forEach((lines, oi) => {
            const h = lines.length * lh(10);
            const isAns = it.answer === oi, isOk = it.correct === oi;
            if (isOk) check(ML + 12, y + 2.5);
            doc.setDrawColor(0); doc.setLineWidth(0.25); doc.rect(ML + 14.3, y + 1.1, 3, 3, isAns ? 'F' : 'S');
            font(isOk ? 'bold' : 'normal', 10);
            doc.text(L[oi] + '.', ML + 19, y + 3.4); doc.text(lines, ML + 25, y + 3.4, { lineHeightFactor: 1.28 });
            y += h + 0.8;
          });
          if (ratLines.length) { font('italic', 8.2); doc.setTextColor(70); doc.text(ratLines, ML + 14, y + 3, { lineHeightFactor: 1.28 }); doc.setTextColor(0); y += ratLines.length * lh(8.2) + 1.5; }
          y += 2;
        });
      });
      ensure(26);
      y += 6; font('normal', 9); doc.text('Checked by:', ML, y + 3);
      doc.setLineWidth(0.25); doc.line(ML + 22, y + 3.6, ML + 90, y + 3.6);
      font('bold', 9); doc.text(opts.ciName || '', ML + 56, y + 2.8, { align: 'center' });
      font('normal', 8); doc.text('Clinical Instructor', ML + 56, y + 8, { align: 'center' });
      doc.text(opts.semester + ', Academic Year ' + opts.ay, W - MR, y + 3, { align: 'right' });
    }

    list.forEach((d, idx) => {
      d._rationale = !!opts.rationale;
      if (!first) { doc.addPage(); } first = false; y = MT;
      d._startPage = doc.getNumberOfPages();
      header(d); summary(d); body(d);
      d._endPage = doc.getNumberOfPages();
    });
    // page footers
    list.forEach((d) => {
      for (let p = d._startPage; p <= d._endPage; p++) {
        doc.setPage(p); font('normal', 7.5); doc.setTextColor(110);
        doc.text(studentName(d.profile) + '   ID ' + d.profile.id + '   Set ' + d.set, ML, H - 8);
        doc.text('Page ' + (p - d._startPage + 1) + ' of ' + (d._endPage - d._startPage + 1), W - MR, H - 8, { align: 'right' });
        doc.setTextColor(0);
      }
    });
    return doc.output('blob');
  }

  /* ============================== DOCX ============================== */
  async function buildDocx(list, opts) {
    const lg = await getLogos();
    const D = window.docx;
    const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ImageRun, VerticalAlign, ShadingType, PageBreak } = D;
    const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const noBorders = { top: none, bottom: none, left: none, right: none };
    const run = (t, o) => new TextRun(Object.assign({ text: t, font: 'Arial', size: 20 }, o || {}));
    const P = (children, o) => new Paragraph(Object.assign({ children: Array.isArray(children) ? children : [children] }, o || {}));
    const IMG = (img) => new ImageRun({ type: 'png', data: img.bytes, transformation: { width: 66, height: 66 } });
    const cell = (kids, o) => new TableCell(Object.assign({ children: kids, borders: noBorders }, o || {}));
    const CWTW = 10080; // content width in twips (8.5in - 2 x 0.75in)

    function head() {
      const mid = [P(run(LINES[0], { size: 17 }), { alignment: AlignmentType.CENTER }), P(run(LINES[1], { size: 17 }), { alignment: AlignmentType.CENTER }), P(run(LINES[2], { size: 21, bold: true }), { alignment: AlignmentType.CENTER }), P(run(LINES[3], { size: 21, bold: true }), { alignment: AlignmentType.CENTER }), P(run(LINES[4], { size: 14 }), { alignment: AlignmentType.CENTER }), P(run(LINES[5], { size: 14 }), { alignment: AlignmentType.CENTER })];
      const t = new Table({ width: { size: CWTW, type: WidthType.DXA }, columnWidths: [1500, 7080, 1500], borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none }, rows: [new TableRow({ children: [cell([P(IMG(lg.tsu), { alignment: AlignmentType.CENTER })], { width: { size: 1500, type: WidthType.DXA } }), cell(mid, { width: { size: 7080, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER }), cell([P(IMG(lg.cs), { alignment: AlignmentType.CENTER })], { width: { size: 1500, type: WidthType.DXA } })] })] });
      const line = P(run(LINES[6], { size: 13 }), { alignment: AlignmentType.CENTER, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 2 } } });
      const bd = { style: BorderStyle.SINGLE, size: 4, color: '000000' }; const borders = { top: bd, bottom: bd, left: bd, right: bd };
      const w = [1700, 3000, 2000, 3380];
      const hc = (txt, i) => new TableCell({ borders, width: { size: w[i], type: WidthType.DXA }, children: [P(run(txt, { size: 12, bold: true }), { alignment: AlignmentType.CENTER })] });
      const bc = (paras, i) => new TableCell({ borders, width: { size: w[i], type: WidthType.DXA }, children: paras.map((x) => P(run(x, { size: 11 }), { alignment: AlignmentType.CENTER, spacing: { after: 60 } })) });
      const vm = new Table({ width: { size: CWTW, type: WidthType.DXA }, columnWidths: w, rows: [new TableRow({ children: ['VISION', 'MISSION', 'GOAL', 'OBJECTIVES'].map(hc) }), new TableRow({ children: [bc([VMGO.vision], 0), bc([VMGO.mission], 1), bc([VMGO.goal], 2), bc(VMGO.obj, 3)] })] });
      return [t, line, P(run(''), { spacing: { after: 40 } }), vm];
    }
    function fieldsTbl(d) {
      const ul = { top: none, left: none, right: none, bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000' } };
      const lab = (t, w) => cell([P(run(t))], { width: { size: w, type: WidthType.DXA } });
      const val = (t, w) => new TableCell({ borders: ul, width: { size: w, type: WidthType.DXA }, children: [P(run(t, { bold: true }))] });
      const r = (a, b, c, e) => new TableRow({ children: [lab(a, 2700), val(b, 3700), lab(c, 900), val(e, 2780)] });
      return new Table({ width: { size: CWTW, type: WidthType.DXA }, columnWidths: [2700, 3700, 900, 2780], borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none }, rows: [r('Name:', studentName(d.profile), 'Score:', d.score + ' / ' + d.total + ' (Grade ' + U.gradeText(d.grade) + ')'), r('Year and Section / Group:', d.profile.section + ' / ' + d.profile.group, 'Date:', U.fmtDate(d.submittedAt))] });
    }
    function summaryTbl(d) {
      const bd = { style: BorderStyle.SINGLE, size: 4, color: '999999' }; const borders = { top: bd, bottom: bd, left: bd, right: bd };
      const items = [['Raw score', d.score + ' / ' + d.total], ['Transmuted grade', U.gradeText(d.grade)], ['Result', d.pass ? 'Passed' : 'Below passing'], ['Exam set', 'Set ' + d.set], ['Date and time taken', U.fmtDT(d.submittedAt)], ['Time used', timeSpent(d)]];
      const c = (it) => new TableCell({ borders, shading: { type: ShadingType.CLEAR, fill: 'F0F4F4', color: 'auto' }, width: { size: 3360, type: WidthType.DXA }, children: [P(run(it[0], { size: 14, color: '555555' })), P(run(it[1], { bold: true, size: 20 }))] });
      return new Table({ width: { size: CWTW, type: WidthType.DXA }, columnWidths: [3360, 3360, 3360], rows: [new TableRow({ children: items.slice(0, 3).map(c) }), new TableRow({ children: items.slice(3).map(c) })] });
    }
    function bodyParas(d) {
      const out = [];
      d.blocks.forEach((b, bi) => {
        out.push(P(run('Situation ' + (bi + 1) + '. ' + b.text, { bold: true }), { spacing: { before: 200, after: 60 }, keepNext: true, alignment: AlignmentType.JUSTIFIED }));
        b.items.forEach((it) => {
          const tag = yesNo(it); const col = tag === 'Correct' ? '00783C' : tag === 'Incorrect' ? 'B93723' : '777777';
          out.push(P([run(it.no + '.  ' + it.q), run('   [' + tag + ']', { bold: true, size: 15, color: col })], { spacing: { before: 80, after: 20 }, keepNext: true, indent: { left: 360, hanging: 360 } }));
          it.o.forEach((t, oi) => {
            const isAns = it.answer === oi, isOk = it.correct === oi;
            out.push(P([run(isAns ? '■ ' : '□ ', { font: 'Segoe UI Symbol' }), run(L[oi] + '.  ' + t, { bold: isOk }), isOk ? run('  ✓', { bold: true, color: '00783C', font: 'Segoe UI Symbol' }) : run('')], { indent: { left: 720, hanging: 360 }, spacing: { after: 10 }, keepNext: oi < 3 || !!opts.rationale }));
          });
          if (opts.rationale) out.push(P(run('Rationale: ' + it.rationale, { italics: true, size: 16, color: '444444' }), { indent: { left: 720 }, spacing: { after: 60 } }));
        });
      });
      out.push(P(run(''), { spacing: { before: 300 } }));
      out.push(P([run('Checked by: '), run(opts.ciName || '____________________', { bold: true })]));
      out.push(P(run('Clinical Instructor, ' + opts.semester + ', Academic Year ' + opts.ay, { size: 16 })));
      return out;
    }
    const sections = list.map((d) => ({
      properties: { page: { size: { width: 12240, height: 18720 }, margin: { top: 720, bottom: 900, left: 1080, right: 1080 } } },
      children: [].concat(head(), [P(run(''), { spacing: { after: 80 } }), fieldsTbl(d), P(run(''), { spacing: { after: 60 } }), P(run(TITLE1, { bold: true, size: 21 }), { alignment: AlignmentType.CENTER }), P(run(TITLE2, { size: 19 }), { alignment: AlignmentType.CENTER }), P(run('Examination results: student responses and answer key', { italics: true, size: 18 }), { alignment: AlignmentType.CENTER, spacing: { after: 100 } }), summaryTbl(d), P(run('■ Student’s answer     ✓ Correct answer (bold)', { size: 16 }), { spacing: { before: 80 } })], bodyParas(d))
    }));
    const doc = new Document({ creator: 'NCM 103 Infection Control', title: 'Evaluation exam results', styles: { default: { document: { run: { font: 'Arial', size: 20 } } } }, sections });
    return Packer.toBlob(doc);
  }

  window.Printer = { buildPdf, buildDocx };
})();

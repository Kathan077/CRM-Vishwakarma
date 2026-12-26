import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const quotationsDir = path.resolve(__dirname, '../../storage/quotations');
const logosDir = path.resolve(__dirname, '../../storage/logos');
const defaultLogoPath = path.resolve(__dirname, '../assets/vishwakarma-logo.png');

fs.mkdirSync(quotationsDir, { recursive: true });

const formatIndianNumber = (val) =>
  new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(val || 0));

const formatDotDate = (value) => {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
};

const formatCompanyAddress = (addr = {}, includeState = true) => {
  if (typeof addr === 'string') return addr;
  const cityPin = [addr.city, addr.pincode].filter(Boolean).join(' - ');
  return includeState
    ? [addr.street, cityPin, addr.state].filter(Boolean).join(', ')
    : [addr.street, cityPin].filter(Boolean).join(', ');
};

const resolveStorageImage = (rawPath = '') => {
  if (!rawPath) return '';
  const candidate = path.isAbsolute(rawPath)
    ? rawPath
    : path.join(logosDir, path.basename(rawPath));
  return fs.existsSync(candidate) ? candidate : '';
};

const drawPageChrome = (doc, company) => {
  const pageWidth = 595.28;
  const pageHeight = 841.89;

  const customHeaderImg = resolveStorageImage(company.headerImagePath);
  if (customHeaderImg) {
    try {
      doc.image(customHeaderImg, 22, 10, { fit: [pageWidth - 44, 58], align: 'center' });
    } catch {
      // Fall back safely if header image fails to decode
    }
  } else {
    // Top decorative bar (deep cobalt + grey accent)
    doc.rect(22, 20, 290, 9).fill('#2B4380');
    doc.rect(312, 20, 32, 9).fill('#94A3B8');
    doc.rect(344, 20, 40, 9).fill('#2B4380');

    // Top right company logo + optional company name
    const logoDisplay = company.logoDisplay || 'logo';
    const resolvedLogo =
      resolveStorageImage(company.logoPath) ||
      (fs.existsSync(defaultLogoPath) ? defaultLogoPath : '');

    if (logoDisplay !== 'text' && resolvedLogo) {
      try {
        const logoFit = logoDisplay === 'both' ? [86, 40] : [105, 58];
        doc.image(resolvedLogo, pageWidth - 135, 11, { fit: logoFit, align: 'right' });
      } catch {
        // Ignore broken image safely
      }
      if (logoDisplay === 'both') {
        doc
          .font('Helvetica-Bold')
          .fontSize(8.2)
          .fillColor('#2B4380')
          .text(String(company.name || '').toUpperCase(), pageWidth - 220, 53, {
            width: 198,
            align: 'right',
            lineBreak: false,
            ellipsis: true
          });
      }
    } else {
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#2B4380')
        .text(String(company.name || '').toUpperCase(), pageWidth - 220, 22, {
          width: 198,
          align: 'right',
          lineBreak: false,
          ellipsis: true
        });
    }
  }

  // Bottom footer letterhead image OR crisp black address + website chrome
  const customFooterImg = resolveStorageImage(company.footerImagePath);
  if (customFooterImg) {
    try {
      doc.image(customFooterImg, 22, pageHeight - 54, { fit: [pageWidth - 44, 42], align: 'center' });
    } catch {
      // Ignore broken footer image safely
    }
  } else {
    const footerY = pageHeight - 46;
    doc.rect(0, footerY, 54, 8).fill('#2B4380');
    doc.rect(54, footerY, 16, 8).fill('#94A3B8');
    doc.rect(pageWidth - 70, footerY, 16, 8).fill('#94A3B8');
    doc.rect(pageWidth - 54, footerY, 54, 8).fill('#2B4380');

    const addrLine = formatCompanyAddress(company.address, false);
    doc
      .font('Helvetica')
      .fontSize(8.2)
      .fillColor('#000000')
      .text(addrLine || '-', 76, footerY - 1, {
        width: pageWidth - 152,
        align: 'center',
        lineBreak: false,
        ellipsis: true
      });

    const websiteText = String(company.website || '').trim();
    if (websiteText) {
      const webY = footerY + 14;
      doc.font('Helvetica').fontSize(8.5);
      const textW = doc.widthOfString(websiteText);
      const centerX = pageWidth / 2;
      const lineGap = textW / 2 + 16;

      doc
        .moveTo(22, webY + 4)
        .lineTo(centerX - lineGap, webY + 4)
        .strokeColor('#2B4380')
        .lineWidth(0.9)
        .stroke();
      doc.circle(centerX - lineGap, webY + 4, 2.2).fill('#2B4380');

      doc.fillColor('#000000').text(websiteText, centerX - textW / 2 - 4, webY, {
        width: textW + 8,
        align: 'center',
        lineBreak: false
      });

      doc.circle(centerX + lineGap, webY + 4, 2.2).fill('#2B4380');
      doc
        .moveTo(centerX + lineGap, webY + 4)
        .lineTo(pageWidth - 22, webY + 4)
        .strokeColor('#2B4380')
        .lineWidth(0.9)
        .stroke();
    }
  }
};

/**
 * Generates an official 2-page Quotation Cum Proforma Invoice PDF matching the Vishwakarma Plast template.
 */
export const generateQuotationPdf = async (quotationDoc) => {
  const fileName = `${quotationDoc.quotationNumber.replace(/[^a-zA-Z0-9-_]/g, '_')}.pdf`;
  const fullPath = path.join(quotationsDir, fileName);

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 18, bottom: 12, left: 22, right: 22 },
      autoFirstPage: true
    });
    const stream = fs.createWriteStream(fullPath);

    stream.on('finish', resolve);
    stream.on('error', reject);
    doc.on('error', reject);
    doc.pipe(stream);

    const company = quotationDoc.companySnapshot || {};
    const customer = quotationDoc.customerSnapshot || {};
    const bank = company.bankDetails || {};
    const leftX = 22;
    const tableW = 551.28;

    const drawBox = (x, y, w, h, fillColor = null) => {
      if (fillColor) {
        doc.rect(x, y, w, h).fillAndStroke(fillColor, '#000000');
      } else {
        doc.rect(x, y, w, h).strokeColor('#000000').lineWidth(0.6).stroke();
      }
    };

    // ==================== PAGE 1 ====================
    drawPageChrome(doc, company);

    let y = 76;

    // Title Banner
    const isBalancePi = quotationDoc.revisionType === 'BALANCE_PI';
    const bannerTitle = isBalancePi
      ? 'PROFORMA INVOICE (BALANCE PAYMENT)'
      : 'QUOTATION CUM PROFORMA INVOICE';
    drawBox(leftX, y, tableW, 20, '#9BBCE0');
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor('#000000')
      .text(bannerTitle, leftX, y + 4.5, {
        width: tableW,
        align: 'center'
      });
    y += 20;

    // Ref No & Date Bar
    const refNo = quotationDoc.customRefNo || quotationDoc.quotationNumber;
    const refDate = formatDotDate(quotationDoc.quotationDate || quotationDoc.createdAt);
    drawBox(leftX, y, 125, 18);
    drawBox(leftX + 125, y, 250, 18);
    drawBox(leftX + 375, y, 50, 18);
    drawBox(leftX + 425, y, tableW - 425, 18);

    doc.font('Helvetica').fontSize(8.5).fillColor('#000000');
    doc.text('Quotation/Proforma Ref No:', leftX + 5, y + 4.5, { width: 118 });
    doc.font('Helvetica-Bold').text(refNo, leftX + 130, y + 4.5, { width: 240 });
    doc.font('Helvetica').text('Date:', leftX + 380, y + 4.5, { width: 42 });
    doc.font('Helvetica-Bold').text(refDate, leftX + 430, y + 4.5, { width: 115 });
    y += 18;

    // Consignor & Consignee 2-Column Block
    const halfW = tableW / 2;
    const companyAddrLines = formatCompanyAddress(company.address);
    const customerAddrLines = [customer.address, customer.city, customer.state]
      .filter(Boolean)
      .join(', ');

    const partyH = 82;
    drawBox(leftX, y, halfW, partyH);
    drawBox(leftX + halfW, y, halfW, partyH);

    // Consignor Left
    doc.font('Helvetica').fontSize(8.5).fillColor('#000000');
    doc.text('Consignor / From:', leftX + 5, y + 4);
    doc.font('Helvetica-Bold').text(String(company.name || '').toUpperCase(), leftX + 5, y + 16, {
      width: halfW - 10
    });
    doc
      .font('Helvetica')
      .text(companyAddrLines || '-', leftX + 5, y + 28, { width: halfW - 10 })
      .text(`Mo.: ${company.phone || '-'}`, leftX + 5, y + 54, { width: halfW - 10 })
      .text(`Email: ${company.email || '-'}`, leftX + 5, y + 66, { width: halfW - 10 });

    // Consignee Right
    const rightColX = leftX + halfW;
    doc.font('Helvetica').text('Consignee / To:', rightColX + 5, y + 4);
    doc
      .font('Helvetica-Bold')
      .text(`M/S. ${String(customer.customerName || '').toUpperCase()}`, rightColX + 5, y + 16, {
        width: halfW - 10
      });
    doc
      .font('Helvetica')
      .text(customerAddrLines || '-', rightColX + 5, y + 28, { width: halfW - 10 })
      .text(`Mo.: ${customer.mobileNumber || '-'}`, rightColX + 5, y + 48, { width: halfW - 10 })
      .text(`Email: ${customer.email || '-'}`, rightColX + 5, y + 59, { width: halfW - 10 })
      .text(`Kind Attn: ${customer.contactPerson || '-'}`, rightColX + 5, y + 70, {
        width: halfW - 10
      });

    y += partyH;

    // GST Row
    drawBox(leftX, y, 54, 16);
    drawBox(leftX + 54, y, halfW - 54, 16);
    drawBox(rightColX, y, 54, 16);
    drawBox(rightColX + 54, y, halfW - 54, 16);

    doc.font('Helvetica-Bold').fontSize(8.5).text('GST No.:', leftX + 5, y + 4);
    doc.font('Helvetica').text(company.gstNumber || '-', leftX + 58, y + 4);
    doc.font('Helvetica-Bold').text('GST No.:', rightColX + 5, y + 4);
    doc.font('Helvetica').text(customer.gstNumber || '-', rightColX + 58, y + 4);
    y += 16;

    // Gap Band
    drawBox(leftX, y, tableW, 8, '#FFFFFF');
    y += 8;

    // Particulars Header
    const showDiscount = Boolean(quotationDoc.showDiscount);
    const colSrW = 30;
    const colDescW = showDiscount ? 261.28 : 301.28;
    const colQtyW = showDiscount ? 52 : 55;
    const colRateW = showDiscount ? 78 : 82;
    const colDiscW = showDiscount ? 48 : 0;
    const colTotalW = showDiscount ? 82 : 83;
    const colX = showDiscount
      ? [
          leftX,
          leftX + colSrW,
          leftX + colSrW + colDescW,
          leftX + colSrW + colDescW + colQtyW,
          leftX + colSrW + colDescW + colQtyW + colRateW,
          leftX + colSrW + colDescW + colQtyW + colRateW + colDiscW
        ]
      : [
          leftX,
          leftX + colSrW,
          leftX + colSrW + colDescW,
          leftX + colSrW + colDescW + colQtyW,
          leftX + colSrW + colDescW + colQtyW + colRateW
        ];
    const totalColIdx = showDiscount ? 5 : 4;

    const headerH = 26;
    const drawItemsTableHeader = () => {
      drawBox(colX[0], y, colSrW, headerH, '#FFFFFF');
      drawBox(colX[1], y, colDescW, headerH, '#FFFFFF');
      drawBox(colX[2], y, colQtyW, headerH, '#FFFFFF');
      drawBox(colX[3], y, colRateW, headerH, '#FFFFFF');
      if (showDiscount) {
        drawBox(colX[4], y, colDiscW, headerH, '#FFFFFF');
      }
      drawBox(colX[totalColIdx], y, colTotalW, headerH, '#FFFFFF');

      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#000000');
      doc.text('Sr.\nNo.', colX[0] + 2, y + 3, { width: colSrW - 4, align: 'center' });
      doc.text('Description of Item', colX[1] + 4, y + 8, { width: colDescW - 8, align: 'center' });
      doc.text('Qty', colX[2] + 2, y + 8, { width: colQtyW - 4, align: 'center' });
      doc.text('Unit Amount\nin INR', colX[3] + 2, y + 3, { width: colRateW - 4, align: 'center' });
      if (showDiscount) {
        doc.text('Disc %', colX[4] + 2, y + 8, { width: colDiscW - 4, align: 'center' });
      }
      doc.text('Total Amount\nin INR', colX[totalColIdx] + 2, y + 3, { width: colTotalW - 4, align: 'center' });
      y += headerH;
    };

    const drawItemRowSegmentBoxes = (segStartY, segEndY) => {
      const segH = segEndY - segStartY;
      drawBox(colX[0], segStartY, colSrW, segH);
      drawBox(colX[1], segStartY, colDescW, segH);
      drawBox(colX[2], segStartY, colQtyW, segH);
      drawBox(colX[3], segStartY, colRateW, segH);
      if (showDiscount) {
        drawBox(colX[4], segStartY, colDiscW, segH);
      }
      drawBox(colX[totalColIdx], segStartY, colTotalW, segH);
    };

    drawItemsTableHeader();

    // Items Rows (supports automatic mid-item page breaks with repeating table header)
    const items = quotationDoc.items || [];
    const maxItemY = 754;
    items.forEach((item, idx) => {
      const titleLine = item.hsnCode
        ? `${item.productName} (HSN: ${item.hsnCode})`
        : item.productName;
      const subSections = Array.isArray(item.subSections) ? item.subSections : [];
      const descText = item.description ? item.description : '';
      const textWidth = colDescW - 12;

      const entries = [];
      doc.font('Helvetica-Bold').fontSize(8.8);
      const titleH = doc.heightOfString(titleLine, { width: textWidth });
      entries.push({ type: 'title', text: titleLine, height: titleH + 4 });

      subSections.forEach((sec, sIdx) => {
        if (sIdx > 0) {
          entries.push({ type: 'spacer', height: 4 });
        }
        const specs = Array.isArray(sec.specs) ? sec.specs : [];
        let firstSpecH = 0;
        if (specs.length > 0) {
          doc.font('Helvetica').fontSize(8.2);
          const firstSp = specs[0];
          const firstFull = `${firstSp.label ? `${firstSp.label}: ` : ''}${firstSp.value || ''}`;
          firstSpecH = doc.heightOfString(firstFull, { width: textWidth }) + 1;
        }
        if (sec.heading) {
          const headingText = sec.heading.endsWith(':') ? sec.heading : `${sec.heading}:`;
          doc.font('Helvetica-Bold').fontSize(8.3);
          const headingH = doc.heightOfString(headingText, { width: textWidth });
          entries.push({
            type: 'heading',
            text: headingText,
            height: headingH + 1,
            minNextH: firstSpecH
          });
        }
        specs.forEach((sp) => {
          doc.font('Helvetica').fontSize(8.2);
          const fullLine = `${sp.label ? `${sp.label}: ` : ''}${sp.value || ''}`;
          const lineH = doc.heightOfString(fullLine, { width: textWidth });
          entries.push({
            type: 'spec',
            label: sp.label || '',
            value: sp.value || '',
            height: lineH + 1
          });
        });
      });

      if (descText) {
        if (subSections.length > 0) {
          entries.push({ type: 'spacer', height: 3 });
        }
        doc.font('Helvetica').fontSize(8.2);
        String(descText)
          .split(/\r?\n/)
          .forEach((rawLine) => {
            const lineH = rawLine
              ? doc.heightOfString(rawLine, { width: textWidth })
              : 10;
            entries.push({
              type: 'extra',
              text: rawLine,
              height: lineH + 1
            });
          });
      }

      // Ensure at least the title + initial padding fits before starting the item
      if (y + Math.max(40, titleH + 20) > maxItemY) {
        doc.addPage();
        drawPageChrome(doc, company);
        y = 76;
        drawItemsTableHeader();
      }

      let segmentStartY = y;
      let cursorY = y + 6;

      // Draw Sr. No., Qty, Unit Amount, Disc %, Total Amount on the first segment of this item
      doc.font('Helvetica').fontSize(8.5).fillColor('#000000');
      doc.text(String(idx + 1).padStart(2, '0'), colX[0] + 2, segmentStartY + 6, {
        width: colSrW - 4,
        align: 'center'
      });
      const qtyStr = `${String(item.quantity).padStart(2, '0')} ${String(
        item.unit || 'SET'
      ).toUpperCase()}`;
      doc.text(qtyStr, colX[2] + 2, segmentStartY + 6, { width: colQtyW - 4, align: 'center' });
      doc.text(formatIndianNumber(item.unitPrice), colX[3] + 4, segmentStartY + 6, {
        width: colRateW - 8,
        align: 'right'
      });
      if (showDiscount) {
        doc.text(`${Number(item.discountPercent || 0)}%`, colX[4] + 2, segmentStartY + 6, {
          width: colDiscW - 4,
          align: 'center'
        });
      }
      doc.text(formatIndianNumber(item.taxableAmount), colX[totalColIdx] + 4, segmentStartY + 6, {
        width: colTotalW - 8,
        align: 'right'
      });

      entries.forEach((entry) => {
        if (
          entry.type !== 'spacer' &&
          cursorY > segmentStartY + 14 &&
          cursorY + entry.height + (entry.minNextH || 0) > maxItemY
        ) {
          const segBottom = Math.max(segmentStartY + 28, cursorY + 4);
          drawItemRowSegmentBoxes(segmentStartY, segBottom);
          doc.addPage();
          drawPageChrome(doc, company);
          y = 76;
          drawItemsTableHeader();
          segmentStartY = y;
          cursorY = y + 6;
        }

        if (entry.type === 'spacer') {
          if (cursorY > segmentStartY + 6) {
            cursorY += entry.height;
          }
          return;
        }

        if (entry.type === 'title') {
          doc.font('Helvetica-Bold').fontSize(8.8).fillColor('#000000').text(entry.text, colX[1] + 6, cursorY, {
            width: textWidth
          });
        } else if (entry.type === 'heading') {
          doc.font('Helvetica-Bold').fontSize(8.3).fillColor('#DC2626').text(entry.text, colX[1] + 6, cursorY, {
            width: textWidth
          });
        } else if (entry.type === 'spec') {
          doc.font('Helvetica').fontSize(8.2);
          if (entry.label && entry.value) {
            const labelPart = `${entry.label}: `;
            const labelW = doc.widthOfString(labelPart);
            if (labelW < textWidth - 30) {
              doc.fillColor('#000000').text(labelPart, colX[1] + 6, cursorY, { continued: true, width: textWidth });
              doc.fillColor('#2563EB').text(entry.value, { width: textWidth });
            } else {
              doc.fillColor('#000000').text(`${labelPart}${entry.value}`, colX[1] + 6, cursorY, { width: textWidth });
            }
          } else {
            const lineTxt = entry.label ? `${entry.label}:` : entry.value || '';
            doc.fillColor(entry.label ? '#000000' : '#2563EB').text(lineTxt, colX[1] + 6, cursorY, { width: textWidth });
          }
        } else if (entry.type === 'extra' && entry.text) {
          doc.font('Helvetica').fontSize(8.2).fillColor('#000000').text(entry.text, colX[1] + 6, cursorY, {
            width: textWidth
          });
        }

        cursorY += entry.height;
      });

      const finalSegBottom = Math.max(segmentStartY + 28, cursorY + 6);
      drawItemRowSegmentBoxes(segmentStartY, finalSegBottom);
      y = finalSegBottom;
    });

    // Summary Rows matching QUOTATION.docx exact bands
    if (y + 175 > 756) {
      doc.addPage();
      drawPageChrome(doc, company);
      y = 76;
    }

    const labelSpanW = showDiscount
      ? colSrW + colDescW + colQtyW + colRateW
      : colSrW + colDescW + colQtyW;
    const valLeftW = showDiscount ? colDiscW : colRateW;
    const valRightW = colTotalW;
    const midColX = leftX + labelSpanW;

    const drawSummaryRow = (labelText, midText, rightText, bgColor, textColor = '#000000', bold = false) => {
      const rowH = 17;
      drawBox(leftX, y, labelSpanW + valLeftW, rowH, bgColor);
      drawBox(leftX + labelSpanW + valLeftW, y, valRightW, rowH, bgColor);

      if (midText !== null) {
        // Draw internal divider for mid percentage column
        doc
          .moveTo(midColX, y)
          .lineTo(midColX, y + rowH)
          .strokeColor('#000000')
          .lineWidth(0.6)
          .stroke();
      }

      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8.5)
        .fillColor(textColor);

      if (midText !== null) {
        doc.text(labelText, leftX + 6, y + 4.5, { width: labelSpanW - 12, align: 'right' });
        doc.text(midText, midColX + 4, y + 4.5, { width: valLeftW - 8, align: 'center' });
      } else {
        doc.text(labelText, leftX + 6, y + 4.5, {
          width: labelSpanW + valLeftW - 12,
          align: 'right'
        });
      }

      doc.text(rightText, colX[totalColIdx] + 4, y + 4.5, { width: valRightW - 8, align: 'right' });
      y += rowH;
    };

    const packingAmt = Number(quotationDoc.packingAmount || 0);
    const packingPct = Number(quotationDoc.packingPercent || 0);
    const subTotalWithPkg = Number(
      quotationDoc.subTotalWithPacking ?? quotationDoc.totalTaxableAmount + packingAmt
    );
    const dominantGst = items[0]?.gstRate ?? 18;
    const grossSubtotal = Number(quotationDoc.subtotal ?? quotationDoc.totalTaxableAmount ?? 0);
    const totalDiscountAmt = Math.max(
      0,
      Number((grossSubtotal - Number(quotationDoc.totalTaxableAmount || 0)).toFixed(2))
    );

    if (showDiscount) {
      drawSummaryRow('Sub Total (Before Discount)', null, formatIndianNumber(grossSubtotal), '#FFFFFF');
      drawSummaryRow(
        'Discount',
        '-',
        totalDiscountAmt > 0 ? `- ${formatIndianNumber(totalDiscountAmt)}` : formatIndianNumber(0),
        '#FFFFFF'
      );
    }

    drawSummaryRow('TOTAL', null, formatIndianNumber(quotationDoc.totalTaxableAmount), '#9BBCE0', '#000000', true);
    drawSummaryRow(
      'Packing & Forwarding (if required)',
      packingPct > 0 ? `${packingPct}%` : '-',
      formatIndianNumber(packingAmt),
      '#FFFFFF'
    );
    drawSummaryRow(
      'Sub Total Including Packing & Forwarding',
      null,
      formatIndianNumber(subTotalWithPkg),
      '#FFFFFF'
    );
    drawSummaryRow(
      quotationDoc.isInterState ? 'IGST' : 'GST (CGST + SGST)',
      `${dominantGst}%`,
      formatIndianNumber(quotationDoc.totalGst),
      '#FFFFFF'
    );
    drawSummaryRow(
      'Total Billing Amount:',
      null,
      formatIndianNumber(quotationDoc.grandTotal),
      '#EF4444',
      '#FFFFFF',
      true
    );
    drawSummaryRow(
      'Received Amount',
      null,
      formatIndianNumber(quotationDoc.receivedAmount || 0),
      '#84CC16',
      '#000000',
      true
    );
    drawSummaryRow(
      isBalancePi ? 'Balance Payable Amount' : 'Balance Amount',
      null,
      formatIndianNumber(quotationDoc.balanceAmount ?? quotationDoc.grandTotal),
      '#FACC15',
      '#000000',
      true
    );

    // Payment Terms & Delivery Time
    const drawTermStrip = (lbl, txt) => {
      doc.font('Helvetica').fontSize(8.2);
      const h = Math.max(17, doc.heightOfString(txt || '-', { width: tableW - 115 }) + 8);
      drawBox(leftX, y, 105, h);
      drawBox(leftX + 105, y, tableW - 105, h);
      doc.font('Helvetica-Bold').fillColor('#000000').text(lbl, leftX + 5, y + 4.5, { width: 96 });
      doc.font('Helvetica').fillColor('#000000').text(txt || '-', leftX + 110, y + 4.5, { width: tableW - 116 });
      y += h;
    };

    drawTermStrip('Payment Terms:', quotationDoc.paymentTerms);
    drawTermStrip('Delivery Time:', quotationDoc.deliveryTime);

    const validUntilStr = quotationDoc.validUntil ? formatDotDate(quotationDoc.validUntil) : '';
    const termsTextRaw =
      quotationDoc.termsAndConditions ||
      company.termsAndConditions ||
      'Validity: 30 days from submission.\nJurisdiction: Subject to company city jurisdiction.';
    const termsText = validUntilStr && !termsTextRaw.includes(validUntilStr)
      ? `Quotation Validity: ${quotationDoc.validForLabel || '30 Days'} (Valid until ${validUntilStr})\n${termsTextRaw}`
      : termsTextRaw;

    const paragraphs = String(termsText).split('\n').filter((line) => line.trim() !== '');

    // ==================== NEW PAGE: COMMERCIAL TERMS & CONDITIONS + SIGNATORY ====================
    doc.addPage();
    drawPageChrome(doc, company);
    y = 76;

    drawBox(leftX, y, tableW, 18, '#9BBCE0');
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#000000')
      .text('COMMERCIAL TERMS & CONDITIONS', leftX, y + 4, {
        width: tableW,
        align: 'center'
      });
    y += 18;

    let termsFrameStartY = y;
    y += 8;

    const ensureTermsPageSpace = (neededH = 24) => {
      if (y + neededH > 772) {
        drawBox(leftX, termsFrameStartY, tableW, Math.max(36, 776 - termsFrameStartY));
        doc.addPage();
        drawPageChrome(doc, company);
        y = 76;
        termsFrameStartY = y;
        y += 8;
      }
    };

    paragraphs.forEach((line) => {
      doc.font('Helvetica').fontSize(8.4);
      const lineH = doc.heightOfString(line, { width: tableW - 16 });
      ensureTermsPageSpace(lineH + 8);

      const colonIdx = line.indexOf(':');
      doc.font('Helvetica').fontSize(8.4).fillColor('#000000');
      if (colonIdx > 0 && colonIdx < 36) {
        doc.font('Helvetica-Bold').text(line.slice(0, colonIdx + 1), leftX + 8, y, {
          continued: true,
          width: tableW - 16
        });
        doc.font('Helvetica').text(line.slice(colonIdx + 1), { width: tableW - 16 });
      } else {
        doc.text(line, leftX + 8, y, { width: tableW - 16 });
      }
      y = doc.y + 6;
    });

    y += 6;
    const defaultClosing =
      'We hope and trust that our offer is in line with your requirement and we now look forward to the pleasure of receiving your valuable order.\nThanking you and assuring you of our best product quality and services at all times.';
    const closingLines = String(
      quotationDoc.closingNote && String(quotationDoc.closingNote).trim()
        ? quotationDoc.closingNote
        : defaultClosing
    )
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    ensureTermsPageSpace(95);
    doc.font('Helvetica').fontSize(8.5).fillColor('#000000');
    closingLines.forEach((line, idx) => {
      doc.text(line, leftX + 8, y, { width: tableW - 16 });
      y = doc.y + (idx === closingLines.length - 1 ? 10 : 6);
    });

    doc
      .font('Helvetica-Bold')
      .fontSize(8.8)
      .fillColor('#000000')
      .text(`For, ${company.name || 'Company'}`, leftX + 8, y);
    y += 12;
    doc.font('Helvetica').fontSize(8.5);
    if (quotationDoc.signatoryName) {
      doc.text(quotationDoc.signatoryName, leftX + 8, y);
      y += 11;
    }
    const resolvedSignPhone = quotationDoc.signatoryPhone || company.phone || '';
    if (resolvedSignPhone) {
      doc.text(`Mob.: ${resolvedSignPhone}`, leftX + 8, y);
      y += 11;
    }
    const resolvedSignEmail = quotationDoc.signatoryEmail || company.email || '';
    if (resolvedSignEmail) {
      doc.text(`Email: ${resolvedSignEmail}`, leftX + 8, y);
      y += 14;
    }

    drawBox(leftX, termsFrameStartY, tableW, Math.max(40, y - termsFrameStartY));

    // ==================== NEW PAGE: BANK DETAILS ====================
    doc.addPage();
    drawPageChrome(doc, company);
    y = 76;

    drawBox(leftX, y, tableW, 18, '#CEF6E3');
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#000000')
      .text('BANK DETAILS', leftX, y + 4.5, { width: tableW, align: 'center' });
    y += 18;

    const bankRows = [
      ['Name of Beneficiary:', bank.accountName || company.name || '-'],
      ['Types of Account:', bank.accountType || 'Current Account'],
      ['Name of Bank:', bank.bankName || '-'],
      ['Branch:', bank.branch || '-'],
      ['Account No.:', bank.accountNumber || '-'],
      ['IFSC Code:', bank.ifscCode || '-'],
      ...(bank.swiftCode ? [['SWIFT Code:', bank.swiftCode]] : []),
      ['Branch Address:', bank.branchAddress || '-']
    ];

    bankRows.forEach(([k, v]) => {
      doc.font('Helvetica').fontSize(8.3);
      const valH = doc.heightOfString(v, { width: tableW - 144 });
      const h = Math.max(16, valH + 7);
      drawBox(leftX, y, 130, h);
      drawBox(leftX + 130, y, tableW - 130, h);
      doc.font('Helvetica').fontSize(8.3).fillColor('#000000').text(k, leftX + 6, y + 4, {
        width: 118,
        align: 'right'
      });
      doc.font('Helvetica').text(v, leftX + 138, y + 4, { width: tableW - 144 });
      y += h;
    });

    doc.end();
  });

  return { fileName, fullPath };
};

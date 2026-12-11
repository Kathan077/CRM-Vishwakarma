import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { formatDateIndia } from '../utils/dateHelper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const logosDir = path.resolve(__dirname, '../../storage/logos');
const defaultLogoPath = path.resolve(__dirname, '../assets/vishwakarma-logo.png');

const formatINR = (val) =>
  `INR ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(val || 0))}`;

const formatRangeLabel = (fromDate, toDate) => {
  if (!fromDate && !toDate) return 'All Time';
  if (fromDate && toDate) return `${formatDateIndia(fromDate)} to ${formatDateIndia(toDate)}`;
  if (fromDate) return `From ${formatDateIndia(fromDate)}`;
  return `Up to ${formatDateIndia(toDate)}`;
};

const drawHeaderBanner = (doc, { title, subtitle, company, dateRange }) => {
  const pageWidth = doc.page.width;
  const leftX = 34;
  const usableW = pageWidth - 68;

  // Accent bar
  doc.rect(leftX, 24, usableW * 0.65, 6).fill('#0F3554');
  doc.rect(leftX + usableW * 0.65 + 4, 24, usableW * 0.35 - 4, 6).fill('#2563EB');

  // Optional logo on right
  let resolvedLogo = '';
  if (company?.logoPath) {
    const candidate = path.isAbsolute(company.logoPath)
      ? company.logoPath
      : path.join(logosDir, path.basename(company.logoPath));
    if (fs.existsSync(candidate)) resolvedLogo = candidate;
  }
  if (!resolvedLogo && fs.existsSync(defaultLogoPath)) {
    resolvedLogo = defaultLogoPath;
  }

  if (resolvedLogo) {
    try {
      doc.image(resolvedLogo, pageWidth - 115, 36, { fit: [80, 40], align: 'right' });
    } catch {
      // Ignore logo decode error cleanly
    }
  }

  doc
    .font('Helvetica-Bold')
    .fontSize(15)
    .fillColor('#0F172A')
    .text(title, leftX, 38, { width: usableW - 100 });

  doc
    .font('Helvetica')
    .fontSize(9.2)
    .fillColor('#475569')
    .text(subtitle, leftX, doc.y + 2, { width: usableW - 100 });

  const metaLine = [
    company?.name ? `Company: ${company.name}` : 'All Group Companies',
    company?.gstNumber ? `GSTIN: ${company.gstNumber}` : null,
    `Period: ${formatRangeLabel(dateRange?.fromDate, dateRange?.toDate)}`,
    `Generated: ${formatDateIndia(new Date())}`
  ]
    .filter(Boolean)
    .join('   |   ');

  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor('#1D4ED8')
    .text(metaLine, leftX, doc.y + 6, { width: usableW });

  const dividerY = Math.max(88, doc.y + 8);
  doc
    .moveTo(leftX, dividerY)
    .lineTo(leftX + usableW, dividerY)
    .strokeColor('#CBD5E1')
    .lineWidth(0.8)
    .stroke();

  return dividerY + 12;
};

const drawKpiStrip = (doc, startY, cards = []) => {
  if (!cards.length) return startY;
  const leftX = 34;
  const usableW = doc.page.width - 68;
  const gap = 8;
  const colW = (usableW - gap * (cards.length - 1)) / cards.length;
  const boxH = 48;

  cards.forEach((c, idx) => {
    const x = leftX + idx * (colW + gap);
    doc.roundedRect(x, startY, colW, boxH, 6).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor('#64748B')
      .text(String(c.label || '').toUpperCase(), x + 8, startY + 7, {
        width: colW - 16,
        lineBreak: false,
        ellipsis: true
      });
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor('#0F3554')
      .text(String(c.value ?? '0'), x + 8, startY + 19, {
        width: colW - 16,
        lineBreak: false,
        ellipsis: true
      });
    if (c.sub) {
      doc
        .font('Helvetica')
        .fontSize(7)
        .fillColor('#475569')
        .text(String(c.sub), x + 8, startY + 34, {
          width: colW - 16,
          lineBreak: false,
          ellipsis: true
        });
    }
  });

  return startY + boxH + 14;
};

const drawSectionTitle = (doc, y, title) => {
  if (y > doc.page.height - 90) {
    doc.addPage();
    y = 40;
  }
  doc
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .fillColor('#0F3554')
    .text(title, 34, y);
  return y + 16;
};

const drawTable = (doc, startY, columns, rows) => {
  const leftX = 34;
  const usableW = doc.page.width - 68;
  const headerH = 20;
  const rowH = 19;

  const totalUnits = columns.reduce((acc, c) => acc + (c.width || 1), 0);
  const colWidths = columns.map((c) => (usableW * (c.width || 1)) / totalUnits);

  const renderHeader = (yPos) => {
    doc.rect(leftX, yPos, usableW, headerH).fill('#0F3554');
    let cx = leftX;
    columns.forEach((col, i) => {
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor('#FFFFFF')
        .text(col.label, cx + 6, yPos + 5.5, {
          width: colWidths[i] - 12,
          align: col.align || 'left',
          lineBreak: false,
          ellipsis: true
        });
      cx += colWidths[i];
    });
    return yPos + headerH;
  };

  let y = startY;
  if (y + headerH + rowH > doc.page.height - 46) {
    doc.addPage();
    y = 40;
  }
  y = renderHeader(y);

  if (!rows.length) {
    doc.rect(leftX, y, usableW, 24).strokeColor('#E2E8F0').stroke();
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#64748B')
      .text('No records found for selected period.', leftX + 8, y + 7, { width: usableW - 16 });
    return y + 32;
  }

  rows.forEach((row, rIdx) => {
    if (y + rowH > doc.page.height - 42) {
      doc.addPage();
      y = renderHeader(40);
    }

    if (rIdx % 2 === 1) {
      doc.rect(leftX, y, usableW, rowH).fill('#F8FAFC');
    }
    doc
      .moveTo(leftX, y + rowH)
      .lineTo(leftX + usableW, y + rowH)
      .strokeColor('#E2E8F0')
      .lineWidth(0.5)
      .stroke();

    let cx = leftX;
    columns.forEach((col, i) => {
      const val = col.value(row);
      doc
        .font(col.bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8)
        .fillColor('#0F172A')
        .text(String(val ?? '-'), cx + 6, y + 5.5, {
          width: colWidths[i] - 12,
          align: col.align || 'left',
          lineBreak: false,
          ellipsis: true
        });
      cx += colWidths[i];
    });
    y += rowH;
  });

  return y + 14;
};

/**
 * Generates a branded Executive Report PDF buffer (never stored on disk permanently).
 */
export const generateExecutiveReportPdfBuffer = ({
  reportType = 'company',
  company = null,
  dateRange = {},
  data = {}
}) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 34 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (reportType === 'customer-statement' && data.statement) {
      const { customer, quotations = [], orders = [], totals = {} } = data.statement;
      let y = drawHeaderBanner(doc, {
        title: `Customer Account Statement — ${customer.customerName}`,
        subtitle: `Attn: ${customer.contactPerson || '-'} | Mob: ${customer.mobileNumber || '-'}${
          customer.gstNumber ? ` | GSTIN: ${customer.gstNumber}` : ''
        }`,
        company,
        dateRange
      });

      y = drawKpiStrip(doc, y, [
        {
          label: 'Total Quoted',
          value: formatINR(totals.quotedValue),
          sub: `${totals.quotationsCount || 0} quotations`
        },
        {
          label: 'Confirmed Orders',
          value: formatINR(totals.ordersValue),
          sub: `${totals.ordersCount || 0} orders`
        },
        {
          label: 'Received Amount',
          value: formatINR(totals.receivedAmount)
        },
        {
          label: 'Pending Balance',
          value: formatINR(totals.balanceAmount)
        }
      ]);

      y = drawSectionTitle(doc, y, 'Quotations History');
      y = drawTable(
        doc,
        y,
        [
          { label: 'Quote / Ref No.', width: 2.2, bold: true, value: (q) => q.customRefNo || q.quotationNumber },
          { label: 'Date', width: 1.4, value: (q) => formatDateIndia(q.quotationDate) },
          { label: 'Status', width: 1.5, value: (q) => q.status },
          { label: 'GST', width: 1.5, align: 'right', value: (q) => formatINR(q.totalGst) },
          { label: 'Grand Total', width: 1.8, align: 'right', bold: true, value: (q) => formatINR(q.grandTotal) }
        ],
        quotations.slice(0, 40)
      );

      y = drawSectionTitle(doc, y, 'Confirmed Orders History');
      drawTable(
        doc,
        y,
        [
          { label: 'Order No.', width: 2.0, bold: true, value: (o) => o.orderNumber },
          { label: 'Date', width: 1.4, value: (o) => formatDateIndia(o.createdAt) },
          { label: 'Status', width: 1.7, value: (o) => o.orderStatus },
          { label: 'Taxable', width: 1.6, align: 'right', value: (o) => formatINR(o.subtotal) },
          { label: 'Grand Total', width: 1.8, align: 'right', bold: true, value: (o) => formatINR(o.grandTotal) }
        ],
        orders.slice(0, 40)
      );

      doc.end();
      return;
    }

    if (reportType === 'employees') {
      const rows = data.rows || [];
      let y = drawHeaderBanner(doc, {
        title: 'Team Performance & Follow-up Discipline Report',
        subtitle: 'Executive-wise conversion rate, quotations, orders & follow-up execution',
        company,
        dateRange
      });

      const totalRev = rows.reduce((acc, r) => acc + Number(r.revenue || 0), 0);
      const totalOrders = rows.reduce((acc, r) => acc + Number(r.ordersCount || 0), 0);
      const totalQuotes = rows.reduce((acc, r) => acc + Number(r.quotationsCount || 0), 0);
      y = drawKpiStrip(doc, y, [
        { label: 'Active Executives', value: rows.length },
        { label: 'Quotations Created', value: totalQuotes },
        { label: 'Orders Won', value: totalOrders },
        { label: 'Team Revenue', value: formatINR(totalRev) }
      ]);

      y = drawSectionTitle(doc, y, 'Executive Performance Breakdown');
      drawTable(
        doc,
        y,
        [
          { label: 'Executive', width: 2.1, bold: true, value: (r) => r.name },
          { label: 'Leads (Won)', width: 1.3, align: 'right', value: (r) => `${r.leadsAssigned} (${r.leadsConverted})` },
          { label: 'Conv %', width: 1.0, align: 'right', value: (r) => `${r.conversionRate}%` },
          { label: 'Quotes', width: 1.0, align: 'right', value: (r) => r.quotationsCount },
          { label: 'Follow-ups', width: 1.3, align: 'right', value: (r) => `${r.followUpsCompleted} done` },
          { label: 'Orders', width: 0.9, align: 'right', value: (r) => r.ordersCount },
          { label: 'Revenue', width: 1.9, align: 'right', bold: true, value: (r) => formatINR(r.revenue) }
        ],
        rows.slice().sort((a, b) => Number(b.revenue || 0) - Number(a.revenue || 0))
      );

      doc.end();
      return;
    }

    if (reportType === 'pipeline') {
      const { totalLeads = 0, sources = [], regions = [] } = data;
      let y = drawHeaderBanner(doc, {
        title: 'Lead Pipeline, Source ROI & Regional Demand Report',
        subtitle: 'Marketing channel effectiveness & state/city enquiry breakdown',
        company,
        dateRange
      });

      const totalWon = sources.reduce((acc, s) => acc + Number(s.convertedCount || 0), 0);
      const totalRev = sources.reduce((acc, s) => acc + Number(s.revenue || 0), 0);
      y = drawKpiStrip(doc, y, [
        { label: 'Total Leads', value: totalLeads },
        { label: 'Converted Orders', value: totalWon },
        { label: 'Sources Tracked', value: sources.length },
        { label: 'Attributed Revenue', value: formatINR(totalRev) }
      ]);

      y = drawSectionTitle(doc, y, 'Lead Source Performance');
      y = drawTable(
        doc,
        y,
        [
          { label: 'Source', width: 1.8, bold: true, value: (s) => s.source },
          { label: 'Leads', width: 1.0, align: 'right', value: (s) => s.leadsCount },
          { label: 'Won', width: 1.0, align: 'right', value: (s) => s.convertedCount },
          { label: 'Lost', width: 1.0, align: 'right', value: (s) => s.lostCount },
          { label: 'Conv %', width: 1.1, align: 'right', value: (s) => `${s.conversionRate}%` },
          { label: 'Revenue', width: 2.0, align: 'right', bold: true, value: (s) => formatINR(s.revenue) }
        ],
        sources
      );

      y = drawSectionTitle(doc, y, 'Top States & Cities');
      drawTable(
        doc,
        y,
        [
          { label: 'State', width: 2.2, bold: true, value: (r) => r.state },
          { label: 'City', width: 2.2, value: (r) => r.city },
          { label: 'Leads', width: 1.2, align: 'right', value: (r) => r.leadsCount },
          { label: 'Won', width: 1.2, align: 'right', value: (r) => r.convertedCount },
          { label: 'Conv %', width: 1.2, align: 'right', value: (r) => `${r.conversionRate}%` }
        ],
        regions.slice(0, 20)
      );

      doc.end();
      return;
    }

    if (reportType === 'products') {
      const { summary = {}, products = [] } = data;
      let y = drawHeaderBanner(doc, {
        title: 'Product & Machinery Demand Report',
        subtitle: 'Product-wise quoted demand, confirmed quantities & GST billing',
        company,
        dateRange
      });

      y = drawKpiStrip(doc, y, [
        { label: 'Catalog Products', value: summary.activeCatalogCount || 0 },
        { label: 'Products Quoted', value: summary.productsQuotedCount || 0 },
        { label: 'Quoted Value', value: formatINR(summary.totalQuotedValue) },
        { label: 'Sold Revenue', value: formatINR(summary.totalSoldValue) }
      ]);

      y = drawSectionTitle(doc, y, 'Product Demand & Sales Matrix');
      drawTable(
        doc,
        y,
        [
          { label: 'Product / Machinery', width: 2.8, bold: true, value: (p) => p.productName },
          { label: 'HSN', width: 1.0, value: (p) => p.hsnCode },
          { label: 'Quoted Qty', width: 1.2, align: 'right', value: (p) => `${p.quotedQty} ${p.unit}` },
          { label: 'Quoted Val', width: 1.7, align: 'right', value: (p) => formatINR(p.quotedValue) },
          { label: 'Sold Qty', width: 1.2, align: 'right', value: (p) => `${p.soldQty} ${p.unit}` },
          { label: 'Sold Revenue', width: 1.8, align: 'right', bold: true, value: (p) => formatINR(p.soldValue) }
        ],
        products.slice(0, 45)
      );

      doc.end();
      return;
    }

    if (reportType === 'customers') {
      const { summary = {}, customers = [] } = data;
      let y = drawHeaderBanner(doc, {
        title: 'Customer Business & Ledger Summary',
        subtitle: 'Customer-wise quotations, confirmed orders, advances & pending balances',
        company,
        dateRange
      });

      y = drawKpiStrip(doc, y, [
        { label: 'Total Customers', value: summary.totalCustomers || 0 },
        { label: 'Active Buyers', value: summary.activeBuyingCustomers || 0 },
        { label: 'Total Quoted', value: formatINR(summary.totalQuoted) },
        { label: 'Order Revenue', value: formatINR(summary.totalRevenue) }
      ]);

      y = drawSectionTitle(doc, y, 'Customer Accounts Ranking');
      drawTable(
        doc,
        y,
        [
          { label: 'Customer', width: 2.4, bold: true, value: (c) => c.customerName },
          { label: 'City', width: 1.4, value: (c) => c.city || '-' },
          { label: 'Quotes', width: 0.9, align: 'right', value: (c) => c.quotationsCount },
          { label: 'Orders', width: 0.9, align: 'right', value: (c) => c.ordersCount },
          { label: 'Order Value', width: 1.8, align: 'right', bold: true, value: (c) => formatINR(c.ordersValue) },
          { label: 'Balance', width: 1.6, align: 'right', value: (c) => formatINR(c.balanceAmount) }
        ],
        customers.slice(0, 45)
      );

      doc.end();
      return;
    }

    if (reportType === 'contacts') {
      const { summary = {}, sourceBreakdown = [], contacts = [], appliedFilters = {} } = data;
      const filterSubtitle =
        Array.isArray(appliedFilters.selectedSources) && appliedFilters.selectedSources.length > 0
          ? `Filtered Sources (${appliedFilters.matchMode === 'all' ? 'ALL' : 'ANY'}): ${appliedFilters.selectedSources.join(', ')}`
          : 'All contact sources, exhibitions, industries & regional coverage';

      let y = drawHeaderBanner(doc, {
        title: 'Contacts & Exhibition Multi-Source Report',
        subtitle: filterSubtitle,
        company,
        dateRange
      });

      y = drawKpiStrip(doc, y, [
        { label: 'Total Contacts', value: summary.totalContacts || 0 },
        { label: 'New Prospects', value: summary.newContactsCount || 0 },
        { label: 'Converted Leads', value: summary.convertedContactsCount || 0 },
        { label: 'Conversion %', value: `${summary.conversionRate || 0}%` }
      ]);

      y = drawSectionTitle(doc, y, 'Source / Exhibition Breakdown');
      y = drawTable(
        doc,
        y,
        [
          { label: 'Source / Exhibition Tag', width: 3.0, bold: true, value: (s) => s.source },
          { label: 'Contacts', width: 1.3, align: 'right', value: (s) => s.totalContacts },
          { label: 'New', width: 1.1, align: 'right', value: (s) => s.newContacts },
          { label: 'Converted', width: 1.3, align: 'right', value: (s) => s.convertedContacts },
          { label: 'Conv %', width: 1.2, align: 'right', value: (s) => `${s.conversionRate}%` }
        ],
        sourceBreakdown.slice(0, 20)
      );

      y = drawSectionTitle(doc, y, 'Filtered Contacts Directory');
      drawTable(
        doc,
        y,
        [
          { label: 'No.', width: 0.9, value: (c) => c.contactNumber },
          { label: 'Company & Contact', width: 2.3, bold: true, value: (c) => `${c.companyName} (${c.contactPerson})` },
          { label: 'Mobile', width: 1.5, value: (c) => c.mobileNumber },
          { label: 'Source Tags', width: 2.0, value: (c) => c.sourceTagsText },
          { label: 'City / State', width: 1.5, value: (c) => [c.city, c.state].filter(Boolean).join(', ') || '-' },
          { label: 'Status', width: 1.1, value: (c) => (c.status === 'CONVERTED_TO_LEAD' ? 'Lead' : 'New') }
        ],
        contacts.slice(0, 60)
      );

      doc.end();
      return;
    }

    if (reportType === 'consolidated') {
      const companies = data.companies || [];
      let y = drawHeaderBanner(doc, {
        title: 'Group Consolidated Business Report',
        subtitle: 'Multi-company comparison of leads, quotations, confirmed orders & GST revenue',
        company: null,
        dateRange
      });

      const totalLeads = companies.reduce((a, c) => a + Number(c.leadsCount || 0), 0);
      const totalQuotes = companies.reduce((a, c) => a + Number(c.quotationsValue || 0), 0);
      const totalOrders = companies.reduce((a, c) => a + Number(c.ordersCount || 0), 0);
      const totalRev = companies.reduce((a, c) => a + Number(c.ordersValue || 0), 0);

      y = drawKpiStrip(doc, y, [
        { label: 'Group Leads', value: totalLeads },
        { label: 'Quoted Pipeline', value: formatINR(totalQuotes) },
        { label: 'Confirmed Orders', value: totalOrders },
        { label: 'Group Revenue', value: formatINR(totalRev) }
      ]);

      y = drawSectionTitle(doc, y, 'Company-Wise Performance');
      drawTable(
        doc,
        y,
        [
          { label: 'Company', width: 2.4, bold: true, value: (c) => c.companyName },
          { label: 'Leads (Won)', width: 1.4, align: 'right', value: (c) => `${c.leadsCount} (${c.convertedLeadsCount})` },
          { label: 'Conv %', width: 1.0, align: 'right', value: (c) => `${c.conversionRate}%` },
          { label: 'Quotes Val', width: 1.8, align: 'right', value: (c) => formatINR(c.quotationsValue) },
          { label: 'Orders', width: 0.9, align: 'right', value: (c) => c.ordersCount },
          { label: 'Revenue', width: 1.9, align: 'right', bold: true, value: (c) => formatINR(c.ordersValue) }
        ],
        companies
      );

      doc.end();
      return;
    }

    // Default: Executive Company Sales & GST Report
    const { summary = {}, orders = [] } = data;
    let y = drawHeaderBanner(doc, {
      title: 'Executive Sales, GST & Collection Report',
      subtitle: 'Leads conversion, GST breakup, confirmed orders & revenue ledger',
      company,
      dateRange
    });

    y = drawKpiStrip(doc, y, [
      {
        label: 'Leads & Conversion',
        value: `${summary.leadsCount || 0} (${summary.conversionRate || 0}%)`,
        sub: `${summary.convertedLeadsCount || 0} converted`
      },
      {
        label: 'Quotations Value',
        value: formatINR(summary.quotationsValue),
        sub: `${summary.quotationsCount || 0} quotes (${summary.quoteWinRate || 0}% win)`
      },
      {
        label: 'Order Revenue',
        value: formatINR(summary.ordersValue),
        sub: `${summary.ordersCount || 0} orders`
      },
      {
        label: 'GST Summary',
        value: formatINR(summary.totalGst),
        sub: `Taxable: ${formatINR(summary.totalTaxable)}`
      }
    ]);

    y = drawSectionTitle(doc, y, 'Confirmed Orders Ledger');
    drawTable(
      doc,
      y,
      [
        { label: 'Order No.', width: 1.8, bold: true, value: (o) => o.orderNumber },
        { label: 'Customer', width: 2.3, value: (o) => o.customerId?.customerName || '-' },
        { label: 'Status', width: 1.4, value: (o) => o.orderStatus },
        { label: 'Taxable', width: 1.4, align: 'right', value: (o) => formatINR(o.subtotal) },
        { label: 'GST', width: 1.2, align: 'right', value: (o) => formatINR(o.totalGst) },
        { label: 'Grand Total', width: 1.7, align: 'right', bold: true, value: (o) => formatINR(o.grandTotal) }
      ],
      orders.slice(0, 45)
    );

    doc.end();
  });


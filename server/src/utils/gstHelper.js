const sanitizeSubSections = (subSections = []) =>
  Array.isArray(subSections)
    ? subSections
        .map((sec) => ({
          heading: String(sec?.heading || '').trim(),
          specs: Array.isArray(sec?.specs)
            ? sec.specs
                .filter((sp) => sp?.included !== false)
                .map((sp) => ({
                  label: String(sp?.label || '').trim(),
                  value: String(sp?.value || '').trim()
                }))
                .filter((sp) => sp.label || sp.value)
            : []
        }))
        .filter((sec) => sec.heading || sec.specs.length > 0)
    : [];

const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

/**
 * Calculates line-item and summary GST totals with optional Packing & Forwarding and Received Amount.
 * Uses CGST+SGST when company state matches customer state, otherwise IGST.
 */
export const calculateQuotationTotals = ({
  items,
  companyState = '',
  customerState = '',
  packingPercent = 0,
  packingAmount: explicitPackingAmount,
  receivedAmount = 0
}) => {
  const normalizedCompanyState = String(companyState).trim().toLowerCase();
  const normalizedCustomerState = String(customerState).trim().toLowerCase();
  const isInterState =
    Boolean(normalizedCompanyState && normalizedCustomerState) &&
    normalizedCompanyState !== normalizedCustomerState;

  let subtotal = 0;
  let totalTaxableAmount = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  const computedItems = items.map((item) => {
    const qty = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);
    const discountPercent = Number(item.discountPercent || 0);
    const gstRate = Number(item.gstRate ?? 18);

    const grossAmount = round2(qty * unitPrice);
    const discountAmount = round2((grossAmount * discountPercent) / 100);
    const taxableAmount = round2(grossAmount - discountAmount);

    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (isInterState) {
      igstAmount = round2((taxableAmount * gstRate) / 100);
    } else {
      const halfRate = gstRate / 2;
      cgstAmount = round2((taxableAmount * halfRate) / 100);
      sgstAmount = round2((taxableAmount * halfRate) / 100);
    }

    const lineTotal = round2(taxableAmount + cgstAmount + sgstAmount + igstAmount);

    subtotal += grossAmount;
    totalTaxableAmount += taxableAmount;
    totalCgst += cgstAmount;
    totalSgst += sgstAmount;
    totalIgst += igstAmount;

    return {
      productId: item.productId || null,
      productName: item.productName,
      hsnCode: item.hsnCode || '',
      description: item.description || '',
      subSections: sanitizeSubSections(item.subSections),
      quantity: qty,
      unit: item.unit || 'Pcs',
      unitPrice,
      discountPercent,
      taxableAmount,
      gstRate,
      cgstAmount,
      sgstAmount,
      igstAmount,
      lineTotal
    };
  });

  const cleanTotalTaxable = round2(totalTaxableAmount);
  const pct = Math.max(0, Number(packingPercent || 0));
  const resolvedPackingAmount =
    explicitPackingAmount !== undefined && explicitPackingAmount !== null
      ? round2(Math.max(0, Number(explicitPackingAmount || 0)))
      : round2((cleanTotalTaxable * pct) / 100);

  if (resolvedPackingAmount > 0) {
    const dominantGstRate = computedItems.length > 0 ? Number(computedItems[0].gstRate ?? 18) : 18;
    if (isInterState) {
      totalIgst += round2((resolvedPackingAmount * dominantGstRate) / 100);
    } else {
      const halfPackingGst = round2((resolvedPackingAmount * (dominantGstRate / 2)) / 100);
      totalCgst += halfPackingGst;
      totalSgst += halfPackingGst;
    }
  }

  const subTotalWithPacking = round2(cleanTotalTaxable + resolvedPackingAmount);
  const totalGst = round2(totalCgst + totalSgst + totalIgst);
  const exactTotal = round2(subTotalWithPacking + totalGst);
  const grandTotal = Math.round(exactTotal);
  const roundOff = round2(grandTotal - exactTotal);
  const cleanReceived = round2(Math.max(0, Number(receivedAmount || 0)));
  const balanceAmount = round2(Math.max(0, grandTotal - cleanReceived));

  return {
    items: computedItems,
    isInterState,
    subtotal: round2(subtotal),
    totalTaxableAmount: cleanTotalTaxable,
    packingPercent: round2(pct),
    packingAmount: resolvedPackingAmount,
    subTotalWithPacking,
    totalCgst: round2(totalCgst),
    totalSgst: round2(totalSgst),
    totalIgst: round2(totalIgst),
    totalGst,
    roundOff,
    grandTotal,
    receivedAmount: cleanReceived,
    balanceAmount
  };
};

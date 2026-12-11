const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

export function calculateQuotationPreviewTotals({
  items = [],
  companyState = '',
  customerState = '',
  packingPercent = 0,
  receivedAmount = 0
}) {
  const normCompany = String(companyState).trim().toLowerCase();
  const normCustomer = String(customerState).trim().toLowerCase();
  const isInterState =
    Boolean(normCompany && normCustomer) && normCompany !== normCustomer;

  let subtotal = 0;
  let totalTaxableAmount = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  const computedItems = items.map((item) => {
    const qty = Math.max(0, Number(item.quantity || 0));
    const unitPrice = Math.max(0, Number(item.unitPrice || 0));
    const discountPercent = Math.min(100, Math.max(0, Number(item.discountPercent || 0)));
    const gstRate = Math.max(0, Number(item.gstRate ?? 18));

    const gross = round2(qty * unitPrice);
    const discountAmt = round2((gross * discountPercent) / 100);
    const taxableAmount = round2(gross - discountAmt);

    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (isInterState) {
      igstAmount = round2((taxableAmount * gstRate) / 100);
    } else {
      const half = gstRate / 2;
      cgstAmount = round2((taxableAmount * half) / 100);
      sgstAmount = round2((taxableAmount * half) / 100);
    }

    const lineTotal = round2(taxableAmount + cgstAmount + sgstAmount + igstAmount);

    subtotal += gross;
    totalTaxableAmount += taxableAmount;
    totalCgst += cgstAmount;
    totalSgst += sgstAmount;
    totalIgst += igstAmount;

    return {
      ...item,
      quantity: qty,
      unitPrice,
      discountPercent,
      gstRate,
      taxableAmount,
      cgstAmount,
      sgstAmount,
      igstAmount,
      lineTotal
    };
  });

  const cleanTaxable = round2(totalTaxableAmount);
  const pct = Math.max(0, Number(packingPercent || 0));
  const packingAmount = round2((cleanTaxable * pct) / 100);

  if (packingAmount > 0) {
    const dominantGst = computedItems.length > 0 ? Number(computedItems[0].gstRate ?? 18) : 18;
    if (isInterState) {
      totalIgst += round2((packingAmount * dominantGst) / 100);
    } else {
      const half = round2((packingAmount * (dominantGst / 2)) / 100);
      totalCgst += half;
      totalSgst += half;
    }
  }

  const subTotalWithPacking = round2(cleanTaxable + packingAmount);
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
    totalTaxableAmount: cleanTaxable,
    packingPercent: round2(pct),
    packingAmount,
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
}


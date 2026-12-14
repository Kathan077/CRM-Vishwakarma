import vishwakarmaLogo from '../../assets/images/vishwakarma-logo.png';
import { resolveAssetUrl } from '../../utils/formatters.js';
import './QuotationDocumentPreview.css';

const formatInrNum = (val) =>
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

const formatAddressText = (addr, includeState = true) => {
  if (!addr) return '';
  if (typeof addr === 'string') return addr;
  const cityPin = [addr.city, addr.pincode].filter(Boolean).join(' - ');
  return includeState
    ? [addr.street, cityPin, addr.state].filter(Boolean).join(', ')
    : [addr.street, cityPin].filter(Boolean).join(', ');
};

function renderFormattedTermParagraph(line, key) {
  const colonIdx = line.indexOf(':');
  if (colonIdx > 0 && colonIdx < 36) {
    const prefix = line.slice(0, colonIdx + 1);
    const rest = line.slice(colonIdx + 1);
    return (
      <p key={key}>
        <strong>{prefix}</strong>
        {rest}
      </p>
    );
  }
  return <p key={key}>{line}</p>;
}

function SheetHeader({ company }) {
  if (company?.headerImagePath) {
    return (
      <div className="qdoc-chrome-top is-custom-banner">
        <img
          src={resolveAssetUrl(company.headerImagePath)}
          alt={`${company?.name || 'Company'} Letterhead Header`}
          className="qdoc-letterhead-banner-img"
        />
      </div>
    );
  }

  const logoDisplay = company?.logoDisplay || 'logo';
  const logoSrc = company?.logoPath ? resolveAssetUrl(company.logoPath) : vishwakarmaLogo;

  return (
    <div className="qdoc-chrome-top">
      <div className="qdoc-accent-bar">
        <span className="qdoc-bar-blue" />
        <span className="qdoc-bar-grey" />
        <span className="qdoc-bar-blue-sm" />
      </div>
      <div className="qdoc-brand-right">
        {logoDisplay === 'text' ? (
          <div className="qdoc-logo-fallback">
            <strong>{String(company?.name || 'COMPANY').toUpperCase()}</strong>
          </div>
        ) : logoDisplay === 'both' ? (
          <div className="qdoc-brand-stack">
            <img
              src={logoSrc}
              alt={company?.name || 'Company Logo'}
              className="qdoc-logo-img qdoc-logo-img-sm"
            />
            <span className="qdoc-logo-caption">
              {String(company?.name || 'COMPANY').toUpperCase()}
            </span>
          </div>
        ) : (
          <img src={logoSrc} alt={company?.name || 'Company Logo'} className="qdoc-logo-img" />
        )}
      </div>
    </div>
  );
}

function SheetFooter({ company }) {
  if (company?.footerImagePath) {
    return (
      <div className="qdoc-chrome-footer is-custom-banner">
        <img
          src={resolveAssetUrl(company.footerImagePath)}
          alt={`${company?.name || 'Company'} Letterhead Footer`}
          className="qdoc-letterhead-banner-img"
        />
      </div>
    );
  }

  const fullAddr = formatAddressText(company?.address, false);
  return (
    <div className="qdoc-chrome-footer">
      <div className="qdoc-footer-addr-row">
        <span className="qdoc-foot-blue" />
        <span className="qdoc-foot-grey" />
        <span className="qdoc-foot-addr">
          <svg
            className="qdoc-foot-pin"
            viewBox="0 0 24 24"
            width="12"
            height="12"
            fill="none"
            stroke="#2B4380"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <span>{fullAddr || '-'}</span>
        </span>
        <span className="qdoc-foot-grey" />
        <span className="qdoc-foot-blue" />
      </div>
      {company?.website ? (
        <div className="qdoc-footer-web-row">
          <span className="qdoc-web-line" />
          <span className="qdoc-web-dot" />
          <span className="qdoc-web-text">{company.website}</span>
          <span className="qdoc-web-dot" />
          <span className="qdoc-web-line" />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Exact live A4 2-page HTML/CSS replica of QUOTATION.docx ("QUOTATION CUM PROFORMA INVOICE").
 */
export default function QuotationDocumentPreview({
  quotation,
  zoom = 1,
  showPageBreak = true
}) {
  const company = quotation?.companySnapshot || {};
  const customer = quotation?.customerSnapshot || {};
  const bank = company?.bankDetails || {};
  const items = quotation?.items || [];

  const refNo =
    quotation?.customRefNo ||
    quotation?.quotationNumber ||
    'DRAFT';
  const refDate = formatDotDate(quotation?.quotationDate || quotation?.createdAt);

  const companyAddr = formatAddressText(company.address);
  const customerAddr = [customer.address, customer.city, customer.state]
    .filter(Boolean)
    .join(', ');

  const packingAmt = Number(quotation?.packingAmount || 0);
  const packingPct = Number(quotation?.packingPercent || 0);
  const subTotalWithPkg = Number(
    quotation?.subTotalWithPacking ?? Number(quotation?.totalTaxableAmount || 0) + packingAmt
  );
  const dominantGst = items.length > 0 ? Number(items[0]?.gstRate ?? 18) : 18;
  const receivedAmt = Number(quotation?.receivedAmount || 0);
  const balanceAmt = Number(
    quotation?.balanceAmount ?? Math.max(0, Number(quotation?.grandTotal || 0) - receivedAmt)
  );
  const isBalancePi = quotation?.revisionType === 'BALANCE_PI';
  const showDiscount = Boolean(quotation?.showDiscount);
  const grossSubtotal = Number(
    quotation?.subtotal ??
      items.reduce(
        (sum, it) => sum + Number(it.quantity || 0) * Number(it.unitPrice || 0),
        0
      )
  );
  const totalDiscountAmt = Math.max(
    0,
    Number((grossSubtotal - Number(quotation?.totalTaxableAmount || 0)).toFixed(2))
  );
  const leftFullColSpan = showDiscount ? 5 : 4;
  const leftSplitColSpan = showDiscount ? 4 : 3;

  const validUntilStr = quotation?.validUntil ? formatDotDate(quotation.validUntil) : '';
  const rawTerms =
    quotation?.termsAndConditions ||
    company?.termsAndConditions ||
    '';
  const combinedTerms =
    validUntilStr && !String(rawTerms).includes(validUntilStr)
      ? `Quotation Validity: ${quotation?.validForLabel || '30 Days'} (Valid until ${validUntilStr})\n${rawTerms}`
      : rawTerms;

  const termLines = String(combinedTerms)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  // Match QUOTATION.docx flow: first block of terms renders directly below Delivery Time on Page 1
  const splitIndex = items.length <= 2 ? Math.min(6, termLines.length) : Math.min(3, termLines.length);
  const page1Terms = termLines.slice(0, splitIndex);
  const page2Terms = termLines.slice(splitIndex);

  return (
    <div className="qdoc-preview-stack" style={{ zoom }}>
      {/* ==================== PAGE 1 ==================== */}
      <div className="qdoc-sheet" id="qdoc-page-1">
        <SheetHeader company={company} />

        <div className="qdoc-body">
          <div className="qdoc-title-band">
            {isBalancePi ? 'PROFORMA INVOICE (BALANCE PAYMENT)' : 'QUOTATION CUM PROFORMA INVOICE'}
          </div>

          <table className="qdoc-table qdoc-meta-table">
            <tbody>
              <tr>
                <td className="qdoc-meta-lbl">Quotation/Proforma Ref No:</td>
                <td className="qdoc-meta-val">{refNo}</td>
                <td className="qdoc-meta-date-lbl">Date:</td>
                <td className="qdoc-meta-date-val">{refDate}</td>
              </tr>
            </tbody>
          </table>

          <table className="qdoc-table qdoc-party-table">
            <tbody>
              <tr>
                <td className="qdoc-party-cell">
                  <div className="qdoc-party-kicker">Consignor / From:</div>
                  <div className="qdoc-party-name">
                    {String(company.name || 'COMPANY NAME').toUpperCase()}
                  </div>
                  <div className="qdoc-party-lines">{companyAddr || 'Company Address'}</div>
                  <div className="qdoc-party-lines">Mo.: {company.phone || '-'}</div>
                  <div className="qdoc-party-lines">Email: {company.email || '-'}</div>
                </td>
                <td className="qdoc-party-cell">
                  <div className="qdoc-party-kicker">Consignee / To:</div>
                  <div className="qdoc-party-name">
                    M/S. {String(customer.customerName || 'CUSTOMER NAME').toUpperCase()}
                  </div>
                  <div className="qdoc-party-lines">{customerAddr || 'Customer Address'}</div>
                  <div className="qdoc-party-lines">Mo.: {customer.mobileNumber || '-'}</div>
                  <div className="qdoc-party-lines">Email: {customer.email || '-'}</div>
                  <div className="qdoc-party-lines">
                    Kind Attn: {customer.contactPerson || '-'}
                  </div>
                </td>
              </tr>
              <tr>
                <td className="qdoc-gst-cell">
                  <strong>GST No.:</strong> {company.gstNumber || '-'}
                </td>
                <td className="qdoc-gst-cell">
                  <strong>GST No.:</strong> {customer.gstNumber || '-'}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="qdoc-spacer-band" />

          {/* Particulars Table */}
          <table className="qdoc-table qdoc-items-table">
            <thead>
              <tr>
                <th className="col-sr">Sr.<br />No.</th>
                <th className="col-desc">Description of Item</th>
                <th className="col-qty">Qty</th>
                <th className="col-rate">Unit Amount<br />in INR</th>
                {showDiscount && (
                  <th className="col-disc">Disc %</th>
                )}
                <th className="col-total">Total Amount<br />in INR</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={showDiscount ? 6 : 5} className="qdoc-empty-items">
                    Add products or custom particulars on the left to preview line items here.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={`${item.productName}-${idx}`}>
                    <td className="col-sr qdoc-td-center">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="col-desc">
                      <div className="qdoc-item-title">
                        {item.productName || 'Item Name'}
                        {item.hsnCode ? ` (HSN: ${item.hsnCode})` : ''}
                      </div>
                      {Array.isArray(item.subSections) && item.subSections.length > 0 && (
                        <div className="qdoc-item-subsections">
                          {item.subSections.map((sec, sIdx) => (
                            <div key={sIdx} className="qdoc-subsec-block">
                              {sec.heading && (
                                <div className="qdoc-subsec-heading">
                                  {sec.heading.endsWith(':') ? sec.heading : `${sec.heading}:`}
                                </div>
                              )}
                              {Array.isArray(sec.specs) &&
                                sec.specs.map((sp, spIdx) => (
                                  <div key={spIdx} className="qdoc-subsec-spec">
                                    {sp.label && (
                                      <span className="qdoc-subsec-lbl">{sp.label}: </span>
                                    )}
                                    {sp.value && (
                                      <span className="qdoc-subsec-val">{sp.value}</span>
                                    )}
                                  </div>
                                ))}
                            </div>
                          ))}
                        </div>
                      )}
                      {item.description && (
                        <div className="qdoc-item-spec">{item.description}</div>
                      )}
                    </td>
                    <td className="col-qty qdoc-td-center">
                      {String(item.quantity || 0).padStart(2, '0')}{' '}
                      {String(item.unit || 'SET').toUpperCase()}
                    </td>
                    <td className="col-rate qdoc-td-right">
                      {formatInrNum(item.unitPrice)}
                    </td>
                    {showDiscount && (
                      <td className="col-disc qdoc-td-center">
                        {Number(item.discountPercent || 0)}%
                      </td>
                    )}
                    <td className="col-total qdoc-td-right">
                      {formatInrNum(item.taxableAmount)}
                    </td>
                  </tr>
                ))
              )}

              {showDiscount && (
                <>
                  <tr>
                    <td colSpan={leftFullColSpan} className="qdoc-td-right">
                      Sub Total (Before Discount)
                    </td>
                    <td className="qdoc-td-right">{formatInrNum(grossSubtotal)}</td>
                  </tr>
                  <tr>
                    <td colSpan={leftSplitColSpan} className="qdoc-td-right">
                      Discount
                    </td>
                    <td colSpan={showDiscount ? 1 : 1} className="qdoc-td-center">
                      -
                    </td>
                    <td className="qdoc-td-right">
                      {totalDiscountAmt > 0 ? `- ${formatInrNum(totalDiscountAmt)}` : formatInrNum(0)}
                    </td>
                  </tr>
                </>
              )}

              {/* Exact Blue TOTAL Band */}
              <tr className="qdoc-band-blue">
                <td colSpan={leftFullColSpan} className="qdoc-td-right">
                  <strong>TOTAL</strong>
                </td>
                <td className="qdoc-td-right">
                  <strong>{formatInrNum(quotation?.totalTaxableAmount || 0)}</strong>
                </td>
              </tr>

              {/* Packing & Forwarding */}
              <tr>
                <td colSpan={leftSplitColSpan} className="qdoc-td-right">
                  Packing &amp; Forwarding (if required)
                </td>
                <td colSpan={showDiscount ? 1 : 1} className="qdoc-td-center">
                  {packingPct > 0 ? `${packingPct}%` : '-'}
                </td>
                <td className="qdoc-td-right">{formatInrNum(packingAmt)}</td>
              </tr>

              {/* Sub Total Including Packing */}
              <tr>
                <td colSpan={leftFullColSpan} className="qdoc-td-right">
                  Sub Total Including Packing &amp; Forwarding
                </td>
                <td className="qdoc-td-right">{formatInrNum(subTotalWithPkg)}</td>
              </tr>

              {/* GST */}
              <tr>
                <td colSpan={leftSplitColSpan} className="qdoc-td-right">
                  {quotation?.isInterState ? 'IGST' : 'GST'}
                </td>
                <td colSpan={showDiscount ? 1 : 1} className="qdoc-td-center">
                  {dominantGst}%
                </td>
                <td className="qdoc-td-right">{formatInrNum(quotation?.totalGst || 0)}</td>
              </tr>

              {/* Red Total Billing Amount */}
              <tr className="qdoc-band-red">
                <td colSpan={leftFullColSpan} className="qdoc-td-right">
                  <strong>Total Billing Amount:</strong>
                </td>
                <td className="qdoc-td-right">
                  <strong>{formatInrNum(quotation?.grandTotal || 0)}</strong>
                </td>
              </tr>

              {/* Green Received Amount */}
              <tr className="qdoc-band-green">
                <td colSpan={leftFullColSpan} className="qdoc-td-right">
                  <strong>Received Amount</strong>
                </td>
                <td className="qdoc-td-right">
                  <strong>{formatInrNum(receivedAmt)}</strong>
                </td>
              </tr>

              {/* Yellow Balance Amount */}
              <tr className="qdoc-band-yellow">
                <td colSpan={leftFullColSpan} className="qdoc-td-right">
                  <strong>{isBalancePi ? 'Balance Payable Amount' : 'Balance Amount'}</strong>
                </td>
                <td className="qdoc-td-right">
                  <strong>{formatInrNum(balanceAmt)}</strong>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Payment Terms & Delivery Time */}
          <table className="qdoc-table qdoc-terms-strip-table">
            <tbody>
              <tr>
                <td className="qdoc-strip-lbl">Payment Terms:</td>
                <td className="qdoc-strip-val">{quotation?.paymentTerms || '-'}</td>
              </tr>
              <tr>
                <td className="qdoc-strip-lbl">Delivery Time:</td>
                <td className="qdoc-strip-val">{quotation?.deliveryTime || '-'}</td>
              </tr>
            </tbody>
          </table>

          {/* Commercial Terms Start Right Inside Page 1 (matching QUOTATION.docx) */}
          <div className="qdoc-title-band qdoc-band-attached">COMMERCIAL TERMS &amp; CONDITIONS</div>
          <div className="qdoc-terms-box qdoc-terms-box-p1">
            {page1Terms.length === 0 ? (
              <p>No commercial terms specified.</p>
            ) : (
              page1Terms.map((line, i) => renderFormattedTermParagraph(line, `p1-${i}`))
            )}
          </div>
        </div>

        <SheetFooter company={company} />
      </div>

      {/* ==================== PAGE 2: CONTINUED TERMS, SIGNATORY & BANK DETAILS ==================== */}
      {showPageBreak && (
        <div className="qdoc-sheet" id="qdoc-page-2">
          <SheetHeader company={company} />

          <div className="qdoc-body">
            <div className="qdoc-page2-frame">
              <div className="qdoc-terms-box-p2-inner">
                {page2Terms.map((line, i) => renderFormattedTermParagraph(line, `p2-${i}`))}

                <div className="qdoc-closing-copy">
                  {String(
                    quotation?.closingNote && String(quotation.closingNote).trim()
                      ? quotation.closingNote
                      : 'We hope and trust that our offer is in line with your requirement and we now look forward to the pleasure of receiving your valuable order.\nThanking you and assuring you of our best product quality and services at all times.'
                  )
                    .split('\n')
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .map((line, i) => (
                      <p key={`close-${i}`}>{line}</p>
                    ))}
                </div>

                <div className="qdoc-signatory-block">
                  <div className="qdoc-sign-company">For, {company.name || 'Company'}</div>
                  {quotation?.signatoryName && <div>{quotation.signatoryName}</div>}
                  {(quotation?.signatoryPhone || company.phone) && (
                    <div>Mob.: {quotation?.signatoryPhone || company.phone}</div>
                  )}
                  {(quotation?.signatoryEmail || company.email) && (
                    <div>Email: {quotation?.signatoryEmail || company.email}</div>
                  )}
                </div>
              </div>

              <div className="qdoc-bank-box">
                <div className="qdoc-bank-title-band">BANK DETAILS</div>
                <table className="qdoc-table qdoc-bank-table">
                  <tbody>
                    <tr>
                      <td className="qdoc-bank-lbl">Name of Beneficiary:</td>
                      <td>{bank.accountName || company.name || '-'}</td>
                    </tr>
                    <tr>
                      <td className="qdoc-bank-lbl">Types of Account:</td>
                      <td>{bank.accountType || 'Current Account'}</td>
                    </tr>
                    <tr>
                      <td className="qdoc-bank-lbl">Name of Bank:</td>
                      <td>{bank.bankName || '-'}</td>
                    </tr>
                    <tr>
                      <td className="qdoc-bank-lbl">Branch:</td>
                      <td>{bank.branch || '-'}</td>
                    </tr>
                    <tr>
                      <td className="qdoc-bank-lbl">Account No.:</td>
                      <td>{bank.accountNumber || '-'}</td>
                    </tr>
                    <tr>
                      <td className="qdoc-bank-lbl">IFSC Code:</td>
                      <td>{bank.ifscCode || '-'}</td>
                    </tr>
                    {bank.swiftCode && (
                      <tr>
                        <td className="qdoc-bank-lbl">SWIFT Code:</td>
                        <td>{bank.swiftCode}</td>
                      </tr>
                    )}
                    <tr>
                      <td className="qdoc-bank-lbl">Branch Address:</td>
                      <td>{bank.branchAddress || '-'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <SheetFooter company={company} />
        </div>
      )}
    </div>
  );
}

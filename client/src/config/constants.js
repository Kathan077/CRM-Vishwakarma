export const ROLES = Object.freeze({
  SUPER_ADMIN: 'SUPER_ADMIN',
  COMPANY_ADMIN: 'COMPANY_ADMIN',
  MANAGER: 'MANAGER',
  SALES_EMPLOYEE: 'SALES_EMPLOYEE'
});

export const ROLE_LABELS = Object.freeze({
  SUPER_ADMIN: 'Super Admin',
  COMPANY_ADMIN: 'Company Admin',
  MANAGER: 'Manager',
  SALES_EMPLOYEE: 'Sales Employee'
});

export const INDIAN_STATES = Object.freeze([
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal'
]);

export const LEAD_STATUSES = Object.freeze([
  'New Enquiry',
  'Assigned',
  'Contacted',
  'Interested',
  'Follow-up Required',
  'Quotation Sent',
  'Negotiation',
  'Order Confirmed',
  'Lost'
]);

export const LEAD_STATUS_COLORS = Object.freeze({
  'New Enquiry': '#2563EB',
  Assigned: '#0284C7',
  Contacted: '#0891B2',
  Interested: '#7C3AED',
  'Follow-up Required': '#D97706',
  'Quotation Sent': '#4F46E5',
  Negotiation: '#EA580C',
  'Order Confirmed': '#059669',
  Lost: '#E11D48'
});

export const LEAD_SOURCES = Object.freeze([
  'Direct',
  'Website',
  'IndiaMART',
  'TradeIndia',
  'Referral',
  'WhatsApp',
  'Exhibition',
  'Cold Call',
  'Other'
]);

export const FOLLOWUP_STATUSES = Object.freeze([
  'PENDING',
  'COMPLETED',
  'MISSED',
  'CANCELLED'
]);

export const PRODUCT_UNITS = Object.freeze([
  'Pcs',
  'Kg',
  'Box',
  'Roll',
  'Set',
  'Meter',
  'Litre',
  'Nos'
]);

export const GST_RATES = Object.freeze([
  { value: '0', label: '0% (Exempt)' },
  { value: '5', label: '5% GST' },
  { value: '12', label: '12% GST' },
  { value: '18', label: '18% GST (Standard)' },
  { value: '28', label: '28% GST' }
]);

export const QUOTATION_STATUSES = Object.freeze([
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'SENT',
  'ACCEPTED',
  'REJECTED'
]);

export const QUOTATION_STATUS_META = Object.freeze({
  DRAFT: { label: 'Draft', dotColor: '#64748b', cls: 'is-draft' },
  PENDING_APPROVAL: { label: 'Pending Approval', dotColor: '#d97706', cls: 'is-pending' },
  APPROVED: { label: 'Approved', dotColor: '#2563eb', cls: 'is-approved' },
  SENT: { label: 'Sent', dotColor: '#7c3aed', cls: 'is-sent' },
  ACCEPTED: { label: 'Accepted', dotColor: '#10b981', cls: 'is-accepted' },
  REJECTED: { label: 'Rejected', dotColor: '#e11d48', cls: 'is-rejected' }
});

export const ORDER_STATUSES = Object.freeze([
  'CONFIRMED',
  'IN_PRODUCTION',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED'
]);

export const ORDER_STATUS_META = Object.freeze({
  CONFIRMED: { label: 'Confirmed', dotColor: '#2563eb', cls: 'is-confirmed' },
  IN_PRODUCTION: { label: 'In Production', dotColor: '#7c3aed', cls: 'is-production' },
  READY_FOR_DISPATCH: { label: 'Ready for Dispatch', dotColor: '#d97706', cls: 'is-ready' },
  DISPATCHED: { label: 'Dispatched', dotColor: '#0891b2', cls: 'is-dispatched' },
  DELIVERED: { label: 'Delivered', dotColor: '#10b981', cls: 'is-delivered' },
  CANCELLED: { label: 'Cancelled', dotColor: '#e11d48', cls: 'is-cancelled' }
});

export const CONTACT_STATUSES = Object.freeze([
  'NEW',
  'QUALIFIED',
  'CONVERTED_TO_LEAD',
  'ARCHIVED'
]);

export const CONTACT_STATUS_META = Object.freeze({
  NEW: { label: 'New Contact', dotColor: '#2563eb', cls: 'is-new' },
  QUALIFIED: { label: 'Qualified', dotColor: '#0e7490', cls: 'is-qualified' },
  CONVERTED_TO_LEAD: { label: 'Converted to Lead', dotColor: '#10b981', cls: 'is-converted' },
  ARCHIVED: { label: 'Archived', dotColor: '#64748b', cls: 'is-archived' }
});

export const DEFAULT_PAYMENT_TERMS =
  '50% advance along with Order & Balance 50% against Performa Invoice before dispatch.';

export const DEFAULT_DELIVERY_TIME =
  '30-35 Days from the date of Advance Payment with Purchase Order or Written Confirmation.';

export const DEFAULT_COMMERCIAL_TERMS = `Price: Prices quoted are basic, Unpacked, Ex – Works Ahmedabad.
Packing Charge: 3% for wooden box or otherwise at actual.
Tax: GST 18% taxes are extra as applicable
Freight: Extra at actual (On To pay basis) Vishwakarma Plast cannot be held responsible for any kind of delay in transit by transporters.
Transit Insurance: To be arranged and borne by you.
Installation & Commissioning: Installation of machines at your cost. We will charge Rs. 3500 per day
(10:00 A.M. to 6:00 P.M.) starting from our Place, plus to and from charge, local conveyance, food and accommodation and other miscellaneous expenses. You will ensure provision of Labor and Other Services such as water, power, lifting equipment, tools, utility, etc.
Warranty: Free Replacement of components having manufacturing defect, if any for the period of 12 months from the date of dispatch. Against faulty material or bad workmanship and undertake to repair and/or replace the defective part with in this period if in our opinion, the defective brought to our notice is found to be genuine.
However, we stand no guarantee against normal wear & tear to the equipment or components, electrical / electronic parts and electric motor and hydraulic-pneumatic components shall be warranted for such duration as may be the period of warranty extended to us by the manufacturer/supplier.
Defect what so ever, to the equipment or component due to fluctuation in incoming power supply, attempted repairs by persons other than our technical representative, improper handling and/or negligence at user’s end, poor maintenance, improper functioning of equipment not in our scope of supply etc. are exempted from the purview of our warranty.
During the warranty period we shall provide supervisory service of our technical representative as and when required, with our any service charges. However, expense Starting from our Place, plus to and from charge, local conveyance, food and accommodation and other miscellaneous expenses of our technical representative will have to be borne by you.
Validity: The Enclosed offer is valid for 30 days only from the date of Submission. Thereafter, if possible, by you, a fresh offer shall be sent with revised price.
Cancellation of Order: Once the order for the machines placed will not be canceled for any reasons what so ever, In case of cancellation the entire amount of the advance will be forfeited.
Jurisdiction: Subject to Ahmedabad Jurisdiction Only.`;

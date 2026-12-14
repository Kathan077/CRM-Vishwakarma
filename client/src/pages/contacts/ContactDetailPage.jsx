import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  Calendar,
  Factory,
  FileBadge2,
  Globe,
  Hash,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Smartphone,
  Target,
  User,
  UserCheck
} from 'lucide-react';
import PhoneSyncModal from '../../components/contacts/PhoneSyncModal.jsx';
import Button from '../../components/common/Button.jsx';
import CompanyScopePrompt from '../../components/common/CompanyScopePrompt.jsx';
import LabelTag from '../../components/common/LabelTag.jsx';
import Loader from '../../components/common/Loader.jsx';
import PageHeader from '../../components/layout/PageHeader.jsx';
import PermissionGate from '../../components/layout/PermissionGate.jsx';
import { CONTACT_STATUS_META } from '../../config/constants.js';
import { MODULES } from '../../config/permissions.js';
import { ROUTES } from '../../config/routes.js';
import { usePageScope } from '../../hooks/usePageScope.js';
import { usePermission } from '../../hooks/usePermission.js';
import { useToast } from '../../hooks/useToast.js';
import { contactService } from '../../services/contactService.js';
import { formatAssigneesSummary, formatDate, formatDateTime, getInitials } from '../../utils/formatters.js';
import './ContactDetailPage.css';

export default function ContactDetailPage() {
  const { params, navigate, activeCompany, isAllCompaniesMode } = usePageScope();
  const { id } = params;
  const { can } = usePermission();
  const toast = useToast();

  const canAddLead = can(MODULES.LEADS, 'add');

  const [contact, setContact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [phoneSyncOpen, setPhoneSyncOpen] = useState(false);

  const fetchContact = useCallback(async () => {
    if (isAllCompaniesMode || !activeCompany?._id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const data = await contactService.getContact(id);
      setContact(data);
    } catch (err) {
      toast.error(err.message || 'Unable to load contact details.');
      navigate(ROUTES.CONTACTS, { replace: true });
    } finally {
      setLoading(false);
    }
  }, [isAllCompaniesMode, activeCompany?._id, id, navigate, toast]);

  useEffect(() => {
    fetchContact();
  }, [fetchContact]);

  if (isAllCompaniesMode) {
    return (
      <div className="contact-detail-page">
        <PageHeader title="Contact Details" subtitle="Select a company first" />
        <CompanyScopePrompt moduleName="Contacts Directory" />
      </div>
    );
  }

  if (loading || !contact) {
    return <Loader label="Loading contact details..." />;
  }

  const statusMeta = CONTACT_STATUS_META[contact.status] || CONTACT_STATUS_META.NEW;
  const linkedLead =
    contact.convertedLeadId && typeof contact.convertedLeadId === 'object'
      ? contact.convertedLeadId
      : null;
  const isConverted = Boolean(linkedLead || contact.status === 'CONVERTED_TO_LEAD');
  const fullLocation = [
    contact.address,
    contact.city,
    contact.state,
    contact.country || 'India'
  ]
    .filter(Boolean)
    .join(', ');
  const factoryLoc = contact.sameAsCompanyAddress
    ? contact.address || 'Same as Company Address'
    : contact.factoryAddress || '';
  const allPrimaryPhones =
    Array.isArray(contact.mobileNumbers) && contact.mobileNumbers.length > 0
      ? contact.mobileNumbers.map((m) => `${m.countryCode || '+91'} ${m.number}`).join(', ')
      : contact.mobileNumber;
  const sourceList =
    Array.isArray(contact.sourceDetails) && contact.sourceDetails.length > 0
      ? contact.sourceDetails
      : [contact.source || 'Direct'];

  return (
    <div className="contact-detail-page">
      <PageHeader
        title={contact.companyName}
        subtitle={`Initial contact & company profile inside ${activeCompany?.name || 'your company'}`}
        actions={
          <div className="contact-detail-header-actions">
            <Button
              variant="secondary"
              icon={Smartphone}
              onClick={() => setPhoneSyncOpen(true)}
            >
              Save to Phone
            </Button>
            {linkedLead ? (
              <Button
                icon={Target}
                onClick={() => navigate(`/leads/${linkedLead._id}`)}
              >
                Open Lead ({linkedLead.leadNumber})
              </Button>
            ) : (
              canAddLead &&
              contact.status !== 'ARCHIVED' && (
                <Button
                  icon={ArrowUpRight}
                  onClick={() => navigate(`/leads/new?contactId=${contact._id}`)}
                >
                  Open in Lead Form
                </Button>
              )
            )}
            <PermissionGate module={MODULES.CONTACTS} action="edit">
              <Button
                variant="secondary"
                icon={Pencil}
                onClick={() => navigate(`/contacts/${id}/edit`)}
              >
                Edit Contact
              </Button>
            </PermissionGate>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(ROUTES.CONTACTS)}>
              Back to Contacts
            </Button>
          </div>
        }
      />

      <section className="contact-hero-card">
        <div className="contact-hero-main">
          <span className="contact-hero-avatar">{getInitials(contact.companyName)}</span>

          <div className="contact-hero-info">
            <div className="contact-hero-title-row">
              {contact.contactNumber && (
                <span className="contact-hero-gst">
                  <Hash size={12} />
                  <span>{contact.contactNumber}</span>
                </span>
              )}
              <h2>{contact.companyName}</h2>
              <span className={`contact-hero-status ${statusMeta.cls}`}>{statusMeta.label}</span>
              {contact.gstNumber && (
                <span className="contact-hero-gst">
                  <FileBadge2 size={12} />
                  <span>{contact.gstNumber}</span>
                </span>
              )}
              {sourceList.map((src) => (
                <span key={src} className="contact-hero-source">
                  Source: {src}
                </span>
              ))}
            </div>

            <div className="contact-hero-meta-grid">
              <span>
                <User size={14} />
                <strong>{contact.contactPerson}</strong>
                {contact.designation && <span>({contact.designation})</span>}
              </span>
              <span>
                <Phone size={14} />
                <span>{allPrimaryPhones}</span>
              </span>
              {contact.email && (
                <span>
                  <Mail size={14} />
                  <span>{contact.email}</span>
                </span>
              )}
              {contact.website && (
                <span>
                  <Globe size={14} />
                  <span>{contact.website}</span>
                </span>
              )}
              {contact.industryType && (
                <span>
                  <Factory size={14} />
                  <span>{contact.industryType}</span>
                </span>
              )}
              {fullLocation && (
                <span>
                  <MapPin size={14} />
                  <span>{fullLocation}</span>
                </span>
              )}
              {factoryLoc && (
                <span>
                  <Briefcase size={14} />
                  <span>
                    Factory: <strong>{factoryLoc}</strong>
                  </span>
                </span>
              )}
              <span>
                <Calendar size={14} />
                <span>
                  Created: <strong>{formatDate(contact.creationDate || contact.createdAt)}</strong>
                </span>
              </span>
              <span>
                <UserCheck size={14} />
                <span>
                  Entered By: <strong>{contact.enteredByUser?.name || 'System'}</strong> · Owner:{' '}
                  <strong>{formatAssigneesSummary(contact, { full: true })}</strong>
                </span>
              </span>
            </div>

            {Array.isArray(contact.additionalContacts) && contact.additionalContacts.length > 0 && (
              <div className="contact-hero-notes">
                <strong>Additional Contact Persons:</strong>{' '}
                {contact.additionalContacts
                  .map(
                    (p) =>
                      `${p.name}${p.designation ? ` (${p.designation})` : ''}: ${(
                        p.mobileNumbers || []
                      )
                        .map((m) => `${m.countryCode || '+91'} ${m.number}`)
                        .join(', ')}${p.email ? ` · ${p.email}` : ''}`
                  )
                  .join(' | ')}
              </div>
            )}

            {Array.isArray(contact.labelIds) && contact.labelIds.length > 0 && (
              <div className="contact-hero-labels">
                {contact.labelIds.map((lbl) => (
                  <LabelTag key={lbl._id} name={lbl.name} color={lbl.color} />
                ))}
              </div>
            )}

            {contact.notes && (
              <div className="contact-hero-notes">
                <strong>Note:</strong> {contact.notes}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="contact-conversion-card">
        {isConverted && linkedLead ? (
          <div className="contact-conversion-banner is-converted">
            <div>
              <h3>Converted to Lead ({linkedLead.leadNumber})</h3>
              <p>
                Converted on {formatDateTime(contact.convertedAt)} · Current Stage:{' '}
                <strong>{linkedLead.status}</strong>
              </p>
            </div>
            <Button icon={Target} onClick={() => navigate(`/leads/${linkedLead._id}`)}>
              View Lead Timeline
            </Button>
          </div>
        ) : (
          <div className="contact-conversion-banner">
            <div>
              <h3>Ready to Promote into a Lead?</h3>
              <p>
                This contact is safely stored in Contacts and has not been converted into a Lead yet.
                Click to pre-fill all company details inside the Lead Form.
              </p>
            </div>
            {canAddLead && contact.status !== 'ARCHIVED' && (
              <Button
                icon={ArrowUpRight}
                onClick={() => navigate(`/leads/new?contactId=${contact._id}`)}
              >
                Create Lead from Contact
              </Button>
            )}
          </div>
        )}
      </section>

      <PhoneSyncModal
        open={phoneSyncOpen}
        initialMode="selected"
        contactIds={[contact._id]}
        singleContactName={`${contact.contactPerson} (${contact.companyName})`}
        onClose={() => setPhoneSyncOpen(false)}
        onSynced={fetchContact}
      />
    </div>
  );
}


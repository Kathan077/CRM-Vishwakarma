import {
  AlarmClock,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  GitBranch,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Target,
  Trash2,
  UserCheck,
  Users
} from 'lucide-react';
import Button from '../common/Button.jsx';
import LeadStatusBadge from '../leads/LeadStatusBadge.jsx';
import { formatDateTime } from '../../utils/formatters.js';
import './FollowUpCard.css';

const STATUS_BADGE_MAP = {
  PENDING: { label: 'Pending', cls: 'is-pending', dotColor: '#d97706' },
  COMPLETED: { label: 'Completed', cls: 'is-completed', dotColor: '#10b981' },
  MISSED: { label: 'Missed', cls: 'is-missed', dotColor: '#e11d48' },
  CANCELLED: { label: 'Cancelled', cls: 'is-cancelled', dotColor: '#64748b' }
};

export { STATUS_BADGE_MAP };

export default function FollowUpCard({
  item,
  isEditing = false,
  canEdit = false,
  canDelete = false,
  onNavigateLead,
  onNavigateCustomer,
  onComplete,
  onEdit,
  onDelete,
  onWhatsApp
}) {
  const isOverdue =
    item.status === 'PENDING' && new Date(item.scheduledAt) < new Date();
  const statusMeta = STATUS_BADGE_MAP[item.status] || STATUS_BADGE_MAP.PENDING;
  const leadObj = item.leadId && typeof item.leadId === 'object' ? item.leadId : null;
  const custObj =
    item.customerId && typeof item.customerId === 'object' ? item.customerId : null;
  const phoneNumber = leadObj?.mobileNumber || custObj?.mobileNumber || '';

  return (
    <article
      className={`followup-item-card ${isOverdue ? 'is-overdue-item' : ''} ${
        isEditing ? 'is-editing' : ''
      }`}
    >
      <div className="followup-item-head">
        <div className="followup-item-badges">
          <span className={`followup-status-pill ${statusMeta.cls}`}>
            {statusMeta.label}
          </span>
          {isOverdue && (
            <span className="followup-overdue-chip">
              <AlarmClock size={12} />
              Overdue
            </span>
          )}
          <span className="followup-time-chip">
            <Clock size={12} />
            {formatDateTime(item.scheduledAt)}
          </span>
        </div>

        <span className="followup-exec-chip">
          <UserCheck size={12} />
          {item.assignedToUser?.name || 'Assignee'}
        </span>
      </div>

      <p className="followup-item-note">{item.reminderNote}</p>

      <div className="followup-linked-row">
        {leadObj && (
          <button
            type="button"
            className="followup-entity-pill"
            onClick={() => onNavigateLead?.(leadObj._id)}
          >
            <Target size={13} />
            <span>
              {leadObj.leadNumber} · {leadObj.customerOrCompanyName}
            </span>
            {leadObj.contactPerson && (
              <span className="followup-entity-sub">({leadObj.contactPerson})</span>
            )}
            <span className="followup-entity-phone">
              <Phone size={11} />
              {leadObj.mobileNumber}
            </span>
            {(leadObj.city || leadObj.state) && (
              <span className="followup-entity-phone">
                <MapPin size={11} />
                {[leadObj.city, leadObj.state].filter(Boolean).join(', ')}
              </span>
            )}
          </button>
        )}

        {custObj && (
          <button
            type="button"
            className="followup-entity-pill is-customer"
            onClick={() => onNavigateCustomer?.(custObj._id)}
          >
            <Users size={13} />
            <span>{custObj.customerName}</span>
            <span className="followup-entity-phone">
              <Phone size={11} />
              {custObj.mobileNumber}
            </span>
            {(custObj.city || custObj.state) && (
              <span className="followup-entity-phone">
                <MapPin size={11} />
                {[custObj.city, custObj.state].filter(Boolean).join(', ')}
              </span>
            )}
          </button>
        )}
      </div>

      {leadObj && (
        <div className="followup-pipeline-bar">
          <div className="followup-pipeline-current">
            <GitBranch size={13} />
            <span>Lead Pipeline:</span>
            <LeadStatusBadge status={leadObj.status} />
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {canEdit && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={GitBranch}
                onClick={() => onEdit?.(item)}
              >
                Update Stage
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={ArrowUpRight}
              onClick={() => onNavigateLead?.(leadObj._id)}
            >
              View Lead
            </Button>
          </div>
        </div>
      )}

      {item.outcomeRemarks && (
        <div className="followup-outcome-box">
          <strong>Outcome:</strong> {item.outcomeRemarks}
        </div>
      )}

      <div className="followup-item-actions">
        {phoneNumber && (
          <Button
            variant="secondary"
            size="sm"
            icon={MessageCircle}
            onClick={() => onWhatsApp?.(item, phoneNumber)}
          >
            WhatsApp
          </Button>
        )}
        {canEdit && item.status === 'PENDING' && (
          <Button
            size="sm"
            icon={CheckCircle2}
            onClick={() => onComplete?.(item)}
          >
            Mark Complete
          </Button>
        )}
        {canEdit && (
          <Button
            variant="secondary"
            size="sm"
            icon={Pencil}
            onClick={() => onEdit?.(item)}
          >
            Edit
          </Button>
        )}
        {canDelete && (
          <Button
            variant="ghost"
            size="sm"
            icon={Trash2}
            className="followup-delete-btn"
            onClick={() => onDelete?.(item)}
            aria-label="Delete follow-up"
          />
        )}
      </div>
    </article>
  );
}


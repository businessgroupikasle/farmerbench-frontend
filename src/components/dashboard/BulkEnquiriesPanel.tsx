import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  X,
  PackageCheck,
  ArrowRight,
} from 'lucide-react';
import {
  bulkEnquiryService,
  BulkEnquiryRecord,
  BulkEnquiryStatus,
} from '../../services/bulkEnquiry.service';
import './ServiceRequestsPanel.css';

interface BulkEnquiriesPanelProps {
  enquiries: BulkEnquiryRecord[];
  isLoading: boolean;
  initialReference?: string;
}

const BULK_STATUS_META: Record<
  BulkEnquiryStatus,
  { label: string; stepIndex: number; badgeClass: string }
> = {
  NEW: {
    label: 'Request Submitted',
    stepIndex: 0,
    badgeClass: 'srp-status-pill--new',
  },
  CONTACTED: {
    label: 'Contacted',
    stepIndex: 1,
    badgeClass: 'srp-status-pill--contacted',
  },
  QUOTED: {
    label: 'Quote Sent',
    stepIndex: 2,
    badgeClass: 'srp-status-pill--in_progress',
  },
  CLOSED: {
    label: 'Closed',
    stepIndex: 3,
    badgeClass: 'srp-status-pill--completed',
  },
  CANCELLED: {
    label: 'Cancelled',
    stepIndex: -1,
    badgeClass: 'srp-status-pill--cancelled',
  },
};

const formatDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDateOnly = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const BulkEnquiriesPanel: React.FC<BulkEnquiriesPanelProps> = ({
  enquiries,
  isLoading,
  initialReference = '',
}) => {
  const [searchRef, setSearchRef] = useState(initialReference);
  const [trackedEnquiry, setTrackedEnquiry] = useState<BulkEnquiryRecord | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  const performTrack = useCallback(async (refToTrack: string) => {
    const clean = refToTrack.trim().toUpperCase();
    if (!clean) {
      setTrackError('Please enter a bulk enquiry reference number to track.');
      setTrackedEnquiry(null);
      return;
    }

    setIsTracking(true);
    setTrackError(null);
    try {
      const res = await bulkEnquiryService.trackByReference(clean);
      if (res.data) {
        setTrackedEnquiry(res.data);
      } else {
        setTrackedEnquiry(null);
        setTrackError(`No bulk enquiry found for reference "${clean}".`);
      }
    } catch (err: any) {
      setTrackedEnquiry(null);
      setTrackError(err?.message || `Unable to find bulk enquiry "${clean}".`);
    } finally {
      setIsTracking(false);
    }
  }, []);

  useEffect(() => {
    if (initialReference && initialReference.trim()) {
      const clean = initialReference.trim().toUpperCase();
      setSearchRef(clean);
      performTrack(clean);
    }
  }, [initialReference, performTrack]);

  useEffect(() => {
    if (!trackedEnquiry) return;
    const updated = enquiries.find((e) => e.id === trackedEnquiry.id);
    if (updated && updated.updatedAt !== trackedEnquiry.updatedAt) {
      setTrackedEnquiry(updated);
    }
  }, [enquiries, trackedEnquiry]);

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performTrack(searchRef);
  };

  const handleCopyRef = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref);
      setCopiedRef(ref);
      setTimeout(() => setCopiedRef(null), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const activeEnquiry = trackedEnquiry || (enquiries.length > 0 && !trackError ? enquiries[0] : null);
  const activeMeta = activeEnquiry ? BULK_STATUS_META[activeEnquiry.status] || BULK_STATUS_META.NEW : null;

  const timelineSteps = activeEnquiry
    ? [
        { key: 'NEW', label: 'Request Submitted', meta: formatDateTime(activeEnquiry.createdAt) },
        {
          key: 'CONTACTED',
          label: 'Contacted',
          meta: activeMeta && activeMeta.stepIndex >= 1 ? 'Sales team reached out' : 'Pending outreach',
        },
        {
          key: 'QUOTED',
          label: 'Quote Sent',
          meta: activeMeta && activeMeta.stepIndex >= 2 ? 'Custom bulk quote shared' : 'Awaiting quotation',
        },
        {
          key: 'CLOSED',
          label: 'Closed',
          meta: activeEnquiry.status === 'CLOSED' ? formatDateTime(activeEnquiry.updatedAt) : 'Final confirmation',
        },
      ]
    : [];

  return (
    <div className="srp-container">
      <div className="srp-card">
        <div className="srp-header">
          <div>
            <h2 className="srp-title">Track Bulk Enquiry</h2>
            <p className="srp-subtitle">
              Enter your AgriEra bulk enquiry reference (e.g. FB-BQ-123456) to view live quotation status.
            </p>
          </div>
        </div>

        <form onSubmit={handleTrackSubmit} className="srp-search-form" noValidate>
          <div className="srp-search-input-wrap">
            <Search size={18} className="srp-search-icon" aria-hidden="true" />
            <input
              type="text"
              value={searchRef}
              onChange={(e) => {
                setSearchRef(e.target.value.toUpperCase());
                if (trackError) setTrackError(null);
              }}
              placeholder="Enter reference number (e.g. FB-BQ-123456)"
              aria-label="Bulk Enquiry Reference Number"
              className="srp-search-input"
            />
            {searchRef && (
              <button
                type="button"
                className="srp-clear-btn"
                aria-label="Clear reference number"
                onClick={() => {
                  setSearchRef('');
                  setTrackedEnquiry(null);
                  setTrackError(null);
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>
          <button type="submit" disabled={isTracking} className="srp-track-btn">
            {isTracking ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            <span>{isTracking ? 'Tracking...' : 'Track Bulk Enquiry'}</span>
          </button>
        </form>

        {trackError && (
          <div className="srp-error" role="alert">
            <AlertCircle size={18} />
            <span>{trackError}</span>
          </div>
        )}
      </div>

      {activeEnquiry && activeMeta && (
        <div className="srp-card" aria-live="polite">
          <div className="srp-detail-header">
            <div>
              <div className="srp-ref-row">
                <span className="srp-ref-badge">{activeEnquiry.reference}</span>
                <button
                  type="button"
                  className="srp-copy-mini"
                  onClick={() => handleCopyRef(activeEnquiry.reference)}
                >
                  {copiedRef === activeEnquiry.reference ? (
                    <>
                      <Check size={13} /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={13} /> Copy
                    </>
                  )}
                </button>
              </div>
              <h3 className="srp-service-heading">{activeEnquiry.productTitle}</h3>
            </div>
            <span className={`srp-status-pill ${activeMeta.badgeClass}`}>
              {activeEnquiry.status === 'CLOSED' ? <CheckCircle2 size={15} /> : <Clock size={15} />}
              {activeMeta.label}
            </span>
          </div>

          {activeEnquiry.status === 'CANCELLED' ? (
            <div className="srp-step srp-step--cancelled" style={{ marginBottom: '1.25rem' }}>
              <div className="srp-step-head">
                <span className="srp-step-dot">!</span>
                <span className="srp-step-label">Enquiry Cancelled</span>
              </div>
              <div className="srp-step-meta">Last updated on {formatDateTime(activeEnquiry.updatedAt)}</div>
            </div>
          ) : (
            <div className="srp-timeline">
              {timelineSteps.map((step, idx) => {
                const isDone = activeMeta.stepIndex > idx || activeEnquiry.status === 'CLOSED';
                const isActive = activeMeta.stepIndex === idx && activeEnquiry.status !== 'CLOSED';
                const stepClass = isDone
                  ? 'srp-step srp-step--done'
                  : isActive
                  ? 'srp-step srp-step--active'
                  : 'srp-step';
                return (
                  <div key={step.key} className={stepClass}>
                    <div className="srp-step-head">
                      <span className="srp-step-dot">{isDone ? '✓' : idx + 1}</span>
                      <span className="srp-step-label">{step.label}</span>
                    </div>
                    <div className="srp-step-meta">{step.meta}</div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="srp-meta-grid">
            <div className="srp-meta-item">
              <div className="srp-meta-label">Customer Name</div>
              <div className="srp-meta-value">{activeEnquiry.name}</div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">Quantity &amp; Pack</div>
              <div className="srp-meta-value">
                {activeEnquiry.quantity} units{activeEnquiry.packSize ? ` (${activeEnquiry.packSize})` : ''}
              </div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">SKU</div>
              <div className="srp-meta-value">{activeEnquiry.sku || '—'}</div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">Delivery Location</div>
              <div className="srp-meta-value">{activeEnquiry.location}</div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">Submitted Date</div>
              <div className="srp-meta-value">{formatDateTime(activeEnquiry.createdAt)}</div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">Latest Status Update</div>
              <div className="srp-meta-value">{formatDateTime(activeEnquiry.updatedAt)}</div>
            </div>
          </div>

          {activeEnquiry.adminNotes && (
            <div className="srp-remarks">
              <div className="srp-remarks-title">Sales &amp; Admin Remarks</div>
              <p className="srp-remarks-body">{activeEnquiry.adminNotes}</p>
            </div>
          )}
        </div>
      )}

      <div className="srp-card">
        <div className="srp-header" style={{ marginBottom: '1rem' }}>
          <div>
            <h3 className="srp-title" style={{ fontSize: '1.15rem' }}>
              My Bulk Enquiries ({enquiries.length})
            </h3>
            <p className="srp-subtitle">Select any enquiry below to inspect its current quotation status.</p>
          </div>
        </div>

        {isLoading ? (
          <div className="srp-empty">
            <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
            <p style={{ margin: 0 }}>Loading your bulk enquiries...</p>
          </div>
        ) : enquiries.length === 0 ? (
          <div className="srp-empty">
            <PackageCheck size={36} style={{ margin: '0 auto 0.65rem', opacity: 0.5 }} />
            <p style={{ margin: 0, fontWeight: 600, color: '#334155' }}>
              You haven&apos;t submitted any bulk enquiries yet.
            </p>
          </div>
        ) : (
          <div className="srp-list">
            {enquiries.map((item) => {
              const meta = BULK_STATUS_META[item.status] || BULK_STATUS_META.NEW;
              const isSelected = activeEnquiry?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`srp-list-item${isSelected ? ' srp-list-item--selected' : ''}`}
                  onClick={() => {
                    setSearchRef(item.reference);
                    setTrackedEnquiry(item);
                    setTrackError(null);
                  }}
                >
                  <div>
                    <div className="srp-ref-row">
                      <span className="srp-ref-badge">{item.reference}</span>
                      <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.96rem' }}>
                        {item.productTitle}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.35rem' }}>
                      {item.quantity} units • {item.location} • Submitted {formatDateOnly(item.createdAt)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span className={`srp-status-pill ${meta.badgeClass}`}>{meta.label}</span>
                    <ArrowRight size={16} style={{ color: '#64748b' }} />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

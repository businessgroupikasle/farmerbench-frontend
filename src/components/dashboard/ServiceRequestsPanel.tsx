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
  ClipboardList,
  ArrowRight,
} from 'lucide-react';
import {
  serviceBookingService,
  ServiceBookingRecord,
  ServiceBookingStatus,
} from '../../services/serviceBooking.service';
import './ServiceRequestsPanel.css';

interface ServiceRequestsPanelProps {
  bookings: ServiceBookingRecord[];
  isLoading: boolean;
  initialReference?: string;
}

const STATUS_META: Record<
  ServiceBookingStatus,
  { label: string; stepIndex: number; badgeClass: string }
> = {
  NEW: {
    label: 'Request Submitted',
    stepIndex: 0,
    badgeClass: 'srp-status-pill--new',
  },
  CONTACTED: {
    label: 'Under Review',
    stepIndex: 1,
    badgeClass: 'srp-status-pill--contacted',
  },
  IN_PROGRESS: {
    label: 'Service In Progress',
    stepIndex: 2,
    badgeClass: 'srp-status-pill--in_progress',
  },
  COMPLETED: {
    label: 'Completed',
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
  if (!iso) return 'To be scheduled';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'To be scheduled';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const parseAdminRemarks = (notes?: string | null) => {
  if (!notes) return { assignedExpert: null as string | null, customerRemarks: null as string | null };
  const expertMatch = notes.match(/\[Assigned Agronomist:\s*([^\]]+)\]/i);
  const assignedExpert = expertMatch ? expertMatch[1].trim() : null;

  const customerLines = notes
    .split('\n')
    .map((line) => line.replace(/\[Assigned Agronomist:[^\]]+\]/gi, '').trim())
    .filter((line) => line && !/^\[INTERNAL:/i.test(line));

  return {
    assignedExpert,
    customerRemarks: customerLines.length > 0 ? customerLines.join('\n') : null,
  };
};

export const ServiceRequestsPanel: React.FC<ServiceRequestsPanelProps> = ({
  bookings,
  isLoading,
  initialReference = '',
}) => {
  const [searchRef, setSearchRef] = useState(initialReference);
  const [trackedBooking, setTrackedBooking] = useState<ServiceBookingRecord | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  const performTrack = useCallback(async (refToTrack: string) => {
    const clean = refToTrack.trim().toUpperCase();
    if (!clean) {
      setTrackError('Please enter a service reference number to track.');
      setTrackedBooking(null);
      return;
    }

    setIsTracking(true);
    setTrackError(null);
    try {
      const res = await serviceBookingService.trackByReference(clean);
      if (res.data) {
        setTrackedBooking(res.data);
      } else {
        setTrackedBooking(null);
        setTrackError(`No service request found for reference "${clean}".`);
      }
    } catch (err: any) {
      setTrackedBooking(null);
      setTrackError(
        err?.message || `Unable to find a service request with reference "${clean}".`
      );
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

  // Keep trackedBooking synchronized when admin updates reflect in bookings list
  useEffect(() => {
    if (!trackedBooking) return;
    const updated = bookings.find((b) => b.id === trackedBooking.id);
    if (updated && updated.updatedAt !== trackedBooking.updatedAt) {
      setTrackedBooking(updated);
    }
  }, [bookings, trackedBooking]);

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

  const activeRequest = trackedBooking || (bookings.length > 0 && !trackError ? bookings[0] : null);
  const activeMeta = activeRequest ? STATUS_META[activeRequest.status] || STATUS_META.NEW : null;
  const parsedNotes = parseAdminRemarks(activeRequest?.adminNotes);

  const timelineSteps = activeRequest
    ? [
        {
          key: 'NEW',
          label: 'Request Submitted',
          meta: formatDateTime(activeRequest.createdAt),
        },
        {
          key: 'CONTACTED',
          label: parsedNotes.assignedExpert ? 'Under Review • Expert Assigned' : 'Under Review',
          meta: parsedNotes.assignedExpert
            ? `Expert: ${parsedNotes.assignedExpert}`
            : activeRequest.preferredDate
            ? `Inspection: ${formatDateOnly(activeRequest.preferredDate)}`
            : 'Team review in progress',
        },
        {
          key: 'IN_PROGRESS',
          label: 'Service In Progress',
          meta:
            activeRequest.status === 'IN_PROGRESS' || activeRequest.status === 'COMPLETED'
              ? 'Field work / consultation active'
              : 'Awaiting execution',
        },
        {
          key: 'COMPLETED',
          label: 'Completed',
          meta:
            activeRequest.status === 'COMPLETED'
              ? `Closed ${formatDateTime(activeRequest.updatedAt)}`
              : 'Final completion',
        },
      ]
    : [];

  return (
    <div className="srp-container">
      {/* 1. Track Service Request Search Card */}
      <div className="srp-card">
        <div className="srp-header">
          <div>
            <h2 className="srp-title">Track Service Request</h2>
            <p className="srp-subtitle">
              Enter your AgriEra reference number (e.g. FB-SB-123456) to check live status and updates.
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
              placeholder="Enter reference number (e.g. FB-SB-123456)"
              aria-label="Service Reference Number"
              className="srp-search-input"
            />
            {searchRef && (
              <button
                type="button"
                className="srp-clear-btn"
                aria-label="Clear reference number"
                onClick={() => {
                  setSearchRef('');
                  setTrackedBooking(null);
                  setTrackError(null);
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>
          <button type="submit" disabled={isTracking} className="srp-track-btn">
            {isTracking ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            <span>{isTracking ? 'Tracking...' : 'Track Service Request'}</span>
          </button>
        </form>

        {trackError && (
          <div className="srp-error" role="alert">
            <AlertCircle size={18} />
            <span>{trackError}</span>
          </div>
        )}
      </div>

      {/* 2. Active / Tracked Service Request Details & Timeline */}
      {activeRequest && activeMeta && (
        <div className="srp-card" aria-live="polite">
          <div className="srp-detail-header">
            <div>
              <div className="srp-ref-row">
                <span className="srp-ref-badge">{activeRequest.bookingReference}</span>
                <button
                  type="button"
                  className="srp-copy-mini"
                  onClick={() => handleCopyRef(activeRequest.bookingReference)}
                >
                  {copiedRef === activeRequest.bookingReference ? (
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
              <h3 className="srp-service-heading">{activeRequest.serviceName}</h3>
            </div>
            <span className={`srp-status-pill ${activeMeta.badgeClass}`}>
              {activeRequest.status === 'COMPLETED' ? <CheckCircle2 size={15} /> : <Clock size={15} />}
              {activeMeta.label}
            </span>
          </div>

          {activeRequest.status === 'CANCELLED' ? (
            <div className="srp-step srp-step--cancelled" style={{ marginBottom: '1.25rem' }}>
              <div className="srp-step-head">
                <span className="srp-step-dot">!</span>
                <span className="srp-step-label">Request Cancelled</span>
              </div>
              <div className="srp-step-meta">
                Last updated on {formatDateTime(activeRequest.updatedAt)}
              </div>
            </div>
          ) : (
            <div className="srp-timeline">
              {timelineSteps.map((step, idx) => {
                const isDone = activeMeta.stepIndex > idx || activeRequest.status === 'COMPLETED';
                const isActive = activeMeta.stepIndex === idx && activeRequest.status !== 'COMPLETED';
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
              <div className="srp-meta-value">{activeRequest.name}</div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">Submitted Date</div>
              <div className="srp-meta-value">{formatDateTime(activeRequest.createdAt)}</div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">Farm Location</div>
              <div className="srp-meta-value">{activeRequest.location}</div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">Preferred Inspection Date</div>
              <div className="srp-meta-value">{formatDateOnly(activeRequest.preferredDate)}</div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">Assigned Expert</div>
              <div className="srp-meta-value">
                {parsedNotes.assignedExpert || 'Pending assignment'}
              </div>
            </div>
            <div className="srp-meta-item">
              <div className="srp-meta-label">Latest Status Update</div>
              <div className="srp-meta-value">{formatDateTime(activeRequest.updatedAt)}</div>
            </div>
          </div>

          {parsedNotes.customerRemarks && (
            <div className="srp-remarks">
              <div className="srp-remarks-title">Admin Remarks</div>
              <p className="srp-remarks-body">{parsedNotes.customerRemarks}</p>
            </div>
          )}
        </div>
      )}

      {/* 3. My Service Requests List */}
      <div className="srp-card">
        <div className="srp-header" style={{ marginBottom: '1rem' }}>
          <div>
            <h3 className="srp-title" style={{ fontSize: '1.15rem' }}>
              My Service Requests ({bookings.length})
            </h3>
            <p className="srp-subtitle">
              Select any submitted request below to view its full status timeline.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="srp-empty">
            <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
            <p style={{ margin: 0 }}>Loading your service requests...</p>
          </div>
        ) : bookings.length === 0 ? (
          <div className="srp-empty">
            <ClipboardList size={36} style={{ margin: '0 auto 0.65rem', opacity: 0.5 }} />
            <p style={{ margin: 0, fontWeight: 600, color: '#334155' }}>
              You haven&apos;t submitted any service requests yet.
            </p>
          </div>
        ) : (
          <div className="srp-list">
            {bookings.map((booking) => {
              const meta = STATUS_META[booking.status] || STATUS_META.NEW;
              const isSelected = activeRequest?.id === booking.id;
              return (
                <button
                  key={booking.id}
                  type="button"
                  className={`srp-list-item${isSelected ? ' srp-list-item--selected' : ''}`}
                  onClick={() => {
                    setSearchRef(booking.bookingReference);
                    setTrackedBooking(booking);
                    setTrackError(null);
                  }}
                >
                  <div>
                    <div className="srp-ref-row">
                      <span className="srp-ref-badge">{booking.bookingReference}</span>
                      <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.96rem' }}>
                        {booking.serviceName}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.35rem' }}>
                      {booking.location} • Submitted {formatDateOnly(booking.createdAt)}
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

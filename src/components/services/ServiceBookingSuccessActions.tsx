import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Check, Search, ClipboardList } from 'lucide-react';
import '../dashboard/ServiceRequestsPanel.css';

interface ServiceBookingSuccessActionsProps {
  reference?: string;
  onNavigate?: () => void;
  tab?: string;
  trackLabel?: string;
  listLabel?: string;
}

/**
 * Reusable post-submission actions: Copy Reference Number, Track Request,
 * and View My Requests (redirecting to authenticated Dashboard tracking).
 */
export const ServiceBookingSuccessActions: React.FC<ServiceBookingSuccessActionsProps> = ({
  reference,
  onNavigate,
  tab = 'service-requests',
  trackLabel = 'Track Service Request',
  listLabel = 'View My Service Requests',
}) => {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!reference) return;
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const goTo = (url: string) => {
    if (onNavigate) onNavigate();
    navigate(url);
  };

  return (
    <div className="srp-success-actions">
      {reference && (
        <button type="button" className="srp-success-btn" onClick={handleCopy}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          <span>{copied ? 'Copied!' : 'Copy Reference Number'}</span>
        </button>
      )}
      {reference && (
        <button
          type="button"
          className="srp-success-btn srp-success-btn--primary"
          onClick={() =>
            goTo(`/dashboard?tab=${encodeURIComponent(tab)}&ref=${encodeURIComponent(reference)}`)
          }
        >
          <Search size={15} />
          <span>{trackLabel}</span>
        </button>
      )}
      <button
        type="button"
        className="srp-success-btn"
        onClick={() => goTo(`/dashboard?tab=${encodeURIComponent(tab)}`)}
      >
        <ClipboardList size={15} />
        <span>{listLabel}</span>
      </button>
    </div>
  );
};

import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Lock, LogIn, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import './ServiceBookingAuthGate.css';

interface ServiceBookingAuthGateProps {
  /** Optional display name of the service being booked */
  serviceName?: string;
  /** Custom heading shown to unauthenticated users */
  title?: string;
  /** Custom description shown to unauthenticated users */
  description?: string;
  /** Section anchor hash (with or without leading '#') to scroll back to after login */
  sectionHash?: string;
  /** Optional selected service identifier to restore modal state on ServicesPage */
  pendingService?: string;
  /** Use slightly tighter padding when rendered inside a modal */
  compact?: boolean;
  children: React.ReactNode;
}

export const PENDING_SERVICE_BOOKING_KEY = 'pending_service_booking';

/**
 * Gates service booking forms behind authentication while allowing guests
 * to browse service information pages freely.
 */
export const ServiceBookingAuthGate: React.FC<ServiceBookingAuthGateProps> = ({
  serviceName,
  title,
  description,
  sectionHash,
  pendingService,
  compact = false,
  children,
}) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const normalizedHash = sectionHash
    ? sectionHash.startsWith('#')
      ? sectionHash
      : `#${sectionHash}`
    : '';

  useEffect(() => {
    if (!isAuthenticated || !normalizedHash || location.hash !== normalizedHash) {
      return;
    }
    const el = document.getElementById(normalizedHash.slice(1));
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [isAuthenticated, location.hash, normalizedHash]);

  if (isLoading) {
    return (
      <div
        className={`service-auth-gate${compact ? ' service-auth-gate--compact' : ''}`}
        role="status"
        aria-live="polite"
      >
        <div className="service-auth-gate__icon">
          <Loader2 size={24} className="animate-spin" />
        </div>
        <p className="service-auth-gate__loading">Verifying your login session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    const handleLoginRedirect = () => {
      const target = `${location.pathname}${location.search}${normalizedHash}`;
      sessionStorage.setItem('post_auth_redirect', target);
      if (pendingService) {
        sessionStorage.setItem(
          PENDING_SERVICE_BOOKING_KEY,
          JSON.stringify({ path: location.pathname, service: pendingService })
        );
      }
      navigate(`/login?redirect=${encodeURIComponent(target)}`);
    };

    return (
      <div
        className={`service-auth-gate${compact ? ' service-auth-gate--compact' : ''}`}
        role="region"
        aria-label="Login required to book service"
      >
        <div className="service-auth-gate__icon" aria-hidden="true">
          <Lock size={24} />
        </div>
        <h3 className="service-auth-gate__title">{title || 'Please log in to book this service.'}</h3>
        <p className="service-auth-gate__desc">
          {description ||
            (serviceName
              ? `Sign in to your AgriEra account to access the ${serviceName} booking form and track your request.`
              : 'Sign in to your AgriEra account to access this service booking form and track your request.')}
        </p>
        <button
          type="button"
          className="service-auth-gate__btn"
          onClick={handleLoginRedirect}
        >
          <LogIn size={18} />
          Login
        </button>
      </div>
    );
  }

  return <>{children}</>;
};

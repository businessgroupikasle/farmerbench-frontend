import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import './Breadcrumb.css';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
  emitJsonLd?: boolean;
}

const SITE_ORIGIN = 'https://agriera.in';

export const Breadcrumb: React.FC<BreadcrumbProps> = ({
  items,
  className = '',
  emitJsonLd = false,
}) => {
  const validItems = items.filter((item) => Boolean(item.label && item.label.trim()));

  useEffect(() => {
    if (!emitJsonLd || validItems.length === 0) return;

    const itemListElement = validItems.map((item, idx) => {
      const position = idx + 1;
      const url = item.to
        ? `${SITE_ORIGIN}${item.to.startsWith('/') ? item.to : `/${item.to}`}`
        : `${SITE_ORIGIN}${window.location.pathname}`;

      return {
        '@type': 'ListItem',
        position,
        name: item.label,
        item: url,
      };
    });

    let script = document.getElementById('agriera-breadcrumb-jsonld') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'agriera-breadcrumb-jsonld';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }

    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement,
    });

    return () => {
      document.getElementById('agriera-breadcrumb-jsonld')?.remove();
    };
  }, [emitJsonLd, validItems]);

  if (validItems.length === 0) return null;

  return (
    <nav className={`agriera-breadcrumb ${className}`.trim()} aria-label="Breadcrumb">
      <ol className="agriera-breadcrumb-list">
        {validItems.map((item, idx) => {
          const isLast = idx === validItems.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="agriera-breadcrumb-item">
              {idx > 0 && (
                <ChevronRight size={14} className="agriera-breadcrumb-sep" aria-hidden="true" />
              )}
              {!isLast && item.to ? (
                <Link to={item.to} className="agriera-breadcrumb-link">
                  {item.label}
                </Link>
              ) : (
                <span
                  className={isLast ? 'agriera-breadcrumb-current' : 'agriera-breadcrumb-link'}
                  aria-current={isLast ? 'page' : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumb;

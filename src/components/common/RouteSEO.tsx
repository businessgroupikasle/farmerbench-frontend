import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

interface RouteSeoMeta {
  title: string;
  description: string;
  canonicalPath?: string;
}

const SITE_ORIGIN = 'https://agriera.in';

const ROUTE_META: Record<string, RouteSeoMeta> = {
  '/': {
    title: 'AgriEra | Modern Agricultural Commerce & Agronomy Services',
    description:
      'AgriEra offers certified organic bio-fertilizers, crop protection, soil health conditioners, farm development, drip irrigation, and expert agronomy services.',
  },
  '/products': {
    title: 'Agricultural Products & Bio-Inputs | AgriEra',
    description:
      'Shop organic fertilizers, humic acid, seaweed extract, neem oil, bio-pesticides, and agricultural equipment at AgriEra.',
  },
  '/services': {
    title: 'Agricultural & Farm Development Services | AgriEra',
    description:
      'Explore turnkey farm development, well development, drip irrigation, farm consultancy, and Crop Doctor diagnostics from AgriEra.',
  },
  '/services/farm-development': {
    title: 'Turnkey Farm Development Services | AgriEra',
    description:
      'End-to-end farm layout, land preparation, soil improvement, and infrastructure development services by AgriEra.',
  },
  '/services/well-development': {
    title: 'Well & Borewell Development Services | AgriEra',
    description:
      'Scientific hydrogeological survey, borewell planning, and water-source development for sustainable irrigation.',
  },
  '/services/drip-irrigation': {
    title: 'Drip Irrigation Design & Installation | AgriEra',
    description:
      'Precision drip and micro-irrigation system design, supply, and installation tailored to your crop spacing and water source.',
  },
  '/services/farm-consultancy': {
    title: 'Expert Farm Consultancy & Agronomy Advisory | AgriEra',
    description:
      'Stage-wise crop advisory, soil nutrition planning, and yield optimization from certified AgriEra agronomists.',
  },
  '/services/crop-doctor': {
    title: 'Crop Doctor — Plant Disease & Pest Diagnosis | AgriEra',
    description:
      'Submit crop symptoms and photos to AgriEra Crop Doctor for rapid pest, disease, and nutrient-deficiency diagnosis.',
    canonicalPath: '/services/crop-doctor',
  },
  '/crop-doctor': {
    title: 'Crop Doctor — Plant Disease & Pest Diagnosis | AgriEra',
    description:
      'Submit crop symptoms and photos to AgriEra Crop Doctor for rapid pest, disease, and nutrient-deficiency diagnosis.',
    canonicalPath: '/services/crop-doctor',
  },
  '/crop-calendar': {
    title: 'Smart Crop Calendar & Cultivation Schedule | AgriEra',
    description:
      'Generate location-aware crop cultivation schedules, irrigation milestones, and nutrient timelines for Indian farms.',
  },
  '/weather': {
    title: 'Farm Weather Forecast & Market Prices | AgriEra',
    description:
      'Check 7-day agricultural weather forecasts and live Tamil Nadu mandi commodity prices on AgriEra.',
  },
  '/blog': {
    title: 'AgriEra Insights — Farming Guides & Agronomy Blog',
    description:
      'Read practical guides on organic farming, soil health, pest management, and modern irrigation practices.',
  },
  '/about': {
    title: 'About AgriEra | Empowering Modern Indian Farmers',
    description:
      'Learn about AgriEra’s mission to deliver genuine agricultural inputs, scientific farm services, and agronomy support.',
  },
  '/contact': {
    title: 'Contact AgriEra | Support & Agronomy Enquiries',
    description:
      'Reach AgriEra in Coimbatore for product support, bulk orders, and farm service consultations.',
  },
  '/faq': {
    title: 'Frequently Asked Questions | AgriEra',
    description:
      'Find answers on ordering, delivery, returns, bulk enquiries, and agricultural services at AgriEra.',
  },
  '/shipping': {
    title: 'Shipping Policy | AgriEra',
    description: 'Read AgriEra shipping timelines, coverage, and farm-gate delivery details.',
  },
  '/returns': {
    title: 'Return & Refund Policy | AgriEra',
    description: 'Understand AgriEra eligibility, return authorization, replacements, and refund timelines.',
  },
  '/terms': {
    title: 'Terms & Conditions | AgriEra',
    description: 'Review the terms and conditions governing the use of AgriEra products and services.',
  },
  '/privacy': {
    title: 'Privacy Policy | AgriEra',
    description: 'Learn how AgriEra collects, protects, and uses customer and farm enquiry information.',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export const RouteSEO: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
    // Product & Blog detail pages manage their own dynamic title/OG/Product JSON-LD
    const isDetailRoute =
      normalizedPath.startsWith('/product/') || normalizedPath.startsWith('/blog/');

    if (!isDetailRoute) {
      const meta = ROUTE_META[normalizedPath] ?? {
        title: 'AgriEra | Modern Agricultural Commerce & Agronomy Services',
        description:
          'AgriEra: Premium organic bio-fertilizers, crop protection, soil health conditioners, and expert agricultural diagnostics.',
      };
      const canonicalUrl = `${SITE_ORIGIN}${meta.canonicalPath ?? normalizedPath}`;

      document.title = meta.title;
      upsertMeta('name', 'description', meta.description);
      upsertCanonical(canonicalUrl);
      upsertMeta('property', 'og:site_name', 'AgriEra');
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:title', meta.title);
      upsertMeta('property', 'og:description', meta.description);
      upsertMeta('property', 'og:url', canonicalUrl);
    }

    // Ensure Organization JSON-LD is present once
    if (!document.getElementById('agriera-org-jsonld')) {
      const script = document.createElement('script');
      script.id = 'agriera-org-jsonld';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'AgriEra',
        url: SITE_ORIGIN,
        logo: `${SITE_ORIGIN}/favicon.png`,
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: '+91-93607-63060',
          contactType: 'customer service',
          areaServed: 'IN',
        },
      });
      document.head.appendChild(script);
    }
  }, [pathname]);

  return null;
};

import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useProduct, useProductMutations, useProducts } from '../hooks/useProducts';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import { useUIStore } from '../store/uiStore';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ErrorState } from '../components/common/ErrorState';
import {
  Star,
  ShoppingBag,
  Heart,
  ShieldCheck,
  CreditCard,
  Headphones,
  RotateCcw,
  Truck,
  CheckCircle2,
  X,
  Send,
  Edit2,
  Trash2,
  Share2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { getUploadUrl } from '../utils/image';
import { calculatePackUnitPrice } from '../utils/packUnitPrice';
import { postalCodeService } from '../services/postalCode.service';
import { ProductShareModal } from '../components/product/ProductShareModal';
import { ProductImageLightbox } from '../components/product/ProductImageLightbox';
import { BulkOrderForm } from '../components/product/BulkOrderForm';
import { Breadcrumb, type BreadcrumbItem } from '../components/common/Breadcrumb';
import { Footer } from '../components/common/Footer';
import './ProductDetailPage.css';

export const ProductDetailPage: React.FC = () => {
  const { idOrSlug } = useParams<{ idOrSlug: string }>();
  const navigate = useNavigate();
  const { data: product, isLoading, isError } = useProduct(idOrSlug);
  const categoryId = product?.category?.id;
  const { data: recommendedResponse, isLoading: recommendationsLoading } = useProducts({
    limit: 12,
    categoryId,
    sortBy: 'popular',
  }, Boolean(categoryId));
  const { addToCart } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { addToast } = useUIStore();
  const {
    addReview,
    isSubmittingReview,
    updateReview,
    isUpdatingReview,
    deleteReview,
  } = useProductMutations();

  // Dynamic attributes from PostgreSQL
  const attrs = (product?.attributes as Record<string, any>) || {};
  const dbVariants: any[] = Array.isArray(attrs.variants) && attrs.variants.length > 0 ? attrs.variants : [];
  const availablePackSizes: string[] = dbVariants.length > 0
    ? dbVariants.map((v: any) => v.label || `${v.quantity || ''} ${v.unit || ''}`.trim())
    : Array.isArray(attrs.packSizes) && attrs.packSizes.length > 0
    ? attrs.packSizes
    : ['500 g', '1 kg', '5 kg'];

  // Component state
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedPackSize, setSelectedPackSize] = useState<string>(availablePackSizes[0] || '500 g');
  const [showAllPackSizes, setShowAllPackSizes] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'description' | 'details' | 'benefits' | 'how-to-use' | 'dosage' | 'ingredients' | 'faqs' | 'reviews'
  >('description');
  const activeTabLabel = {
    description: 'Description',
    details: 'Product Details',
    benefits: 'Benefits',
    'how-to-use': 'How to Use',
    dosage: 'Dosage',
    ingredients: 'Ingredients',
    faqs: 'FAQs',
    reviews: `Reviews (${product?.numReviews ?? 0})`,
  }[activeTab];
  const [isWishlisted, setIsWishlisted] = useState(false);

  // Delivery pincode state
  const [pincodeInput, setPincodeInput] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState<{
    checked: boolean;
    available: boolean;
    message: string;
  } | null>(null);

  // Zoom state for main image
  const [isZooming, setIsZooming] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const imageRef = useRef<HTMLDivElement>(null);
  const mainGridRef = useRef<HTMLDivElement>(null);
  const recommendationsRef = useRef<HTMLDivElement>(null);
  const [isGalleryCompact, setIsGalleryCompact] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Lock body scroll on mobile for full-screen fixed product layout when product view is active
  const hasProductView = !isLoading && !isError && Boolean(product);
  useEffect(() => {
    if (!hasProductView) return;
    document.body.classList.add('pdp-mobile-active');
    document.documentElement.classList.add('pdp-mobile-active');
    return () => {
      document.body.classList.remove('pdp-mobile-active');
      document.documentElement.classList.remove('pdp-mobile-active');
    };
  }, [hasProductView]);

  // Reset scroll position of the middle container when product changes
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [idOrSlug]);

  useEffect(() => {
    const desktopGallery = window.matchMedia('(min-width: 993px)');
    let frameId: number | null = null;

    const updateGalleryMode = () => {
      const grid = mainGridRef.current;
      if (!grid || !desktopGallery.matches) {
        setIsGalleryCompact(false);
        return;
      }

      const bounds = grid.getBoundingClientRect();
      setIsGalleryCompact(bounds.top <= 96 && bounds.bottom > 440);
    };

    const scheduleGalleryUpdate = () => {
      if (!desktopGallery.matches || frameId !== null) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        updateGalleryMode();
      });
    };

    updateGalleryMode();
    window.addEventListener('scroll', scheduleGalleryUpdate, { passive: true });
    window.addEventListener('resize', scheduleGalleryUpdate);
    desktopGallery.addEventListener('change', updateGalleryMode);
    return () => {
      window.removeEventListener('scroll', scheduleGalleryUpdate);
      window.removeEventListener('resize', scheduleGalleryUpdate);
      desktopGallery.removeEventListener('change', updateGalleryMode);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, []);

  // Dynamic Product SEO & JSON-LD structured data
  useEffect(() => {
    if (!product) return;
    const canonicalUrl = `https://agriera.in/product/${product.slug || product.id}`;
    const cleanDescription = (product.description || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 155);
    const pageTitle = `${product.title} | AgriEra`;

    document.title = pageTitle;

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('name', 'description', cleanDescription || `${product.title} at AgriEra.`);
    setMeta('property', 'og:type', 'product');
    setMeta('property', 'og:title', pageTitle);
    setMeta('property', 'og:description', cleanDescription || `${product.title} at AgriEra.`);
    setMeta('property', 'og:url', canonicalUrl);

    let canonicalLink = document.querySelector('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    const effectivePrice =
      product.discountPrice && product.discountPrice > 0
        ? Math.min(product.price, product.discountPrice)
        : product.price;

    const productJsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description: cleanDescription,
      url: canonicalUrl,
      brand: { '@type': 'Brand', name: 'AgriEra' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: effectivePrice,
        availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: canonicalUrl,
      },
    };

    if (product.numReviews > 0 && product.rating > 0) {
      productJsonLd.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.numReviews,
      };
    }

    let ldScript = document.getElementById('agriera-product-jsonld') as HTMLScriptElement | null;
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'agriera-product-jsonld';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }
    ldScript.textContent = JSON.stringify(productJsonLd);

    return () => {
      document.getElementById('agriera-product-jsonld')?.remove();
    };
  }, [product]);

  // Review Form state
  const [newRating, setNewRating] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [hoverRating, setHoverRating] = useState(0);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);

  // Crop Doctor Modal
  const [isExpertModalOpen, setIsExpertModalOpen] = useState(false);
  const [expertSubmitted, setExpertSubmitted] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  if (isLoading) {
    return <LoadingSpinner fullPage message="Loading AgriEra catalog product..." />;
  }

  if (isError || !product) {
    return (
      <ErrorState
        title="Product Not Found"
        message="The agricultural input or product you requested could not be located in our catalog."
        actionText="Back to Products"
        onRetry={() => navigate('/products')}
      />
    );
  }

  // Function to resolve price, MRP, stock, and SKU for any selected pack size
  const getPackSizeVariant = (size: string) => {
    // 1. Check exact match in dbVariants
    const found = dbVariants.find(
      (v: any) => (v.label || `${v.quantity || ''} ${v.unit || ''}`).trim().toLowerCase() === size.trim().toLowerCase()
    );
    if (found) {
      const rawMrp = Number(found.mrp) || Number(product.price);
      const rawSellingPrice = Number(found.sellingPrice) || Number(found.price) || Number(product.discountPrice) || rawMrp;
      const hasDiscount = rawMrp > 0 && rawSellingPrice > 0 && rawMrp !== rawSellingPrice;
      const mrp = hasDiscount ? Math.max(rawMrp, rawSellingPrice) : rawMrp;
      const sellingPrice = hasDiscount ? Math.min(rawMrp, rawSellingPrice) : rawSellingPrice;
      const stock = Number(found.stock) ?? product.stock;
      const sku = typeof found.sku === 'string' && found.sku.trim()
        ? found.sku.trim()
        : (typeof attrs.sku === 'string' && attrs.sku.trim() ? attrs.sku.trim() : '');
      return { label: size, mrp, sellingPrice, stock, sku, variantId: found.id || found.variantId || (sku || size) };
    }

    // 2. Intelligent proportional fallback pricing based on size string
    const rawBaseMrp = Number(product.price) || 520;
    const rawBaseSelling = Number(product.discountPrice) || (rawBaseMrp > 50 ? rawBaseMrp - 45 : rawBaseMrp);
    const baseMrp = Math.max(rawBaseMrp, rawBaseSelling);
    const baseSelling = Math.min(rawBaseMrp, rawBaseSelling);
    const clean = size.toLowerCase().replace(/\s+/g, '');
    let multiplier = 1;
    let stockCount = product.stock || 27;

    if (clean === '500g' || clean === '500ml' || clean === '0.5kg') {
      multiplier = 1;
      stockCount = product.stock || 27;
    } else if (clean === '1kg' || clean === '1l' || clean === '1litre' || clean === '1000g') {
      multiplier = 1.8;
      stockCount = Math.max(5, Math.floor((product.stock || 27) * 0.6));
    } else if (clean === '5kg' || clean === '5l' || clean === '5litre') {
      multiplier = 8.0;
      stockCount = Math.max(2, Math.floor((product.stock || 27) * 0.3));
    } else if (clean === '250g' || clean === '250ml') {
      multiplier = 0.55;
      stockCount = product.stock || 27;
    } else if (clean === '10kg' || clean === '10l') {
      multiplier = 15.0;
      stockCount = Math.max(1, Math.floor((product.stock || 27) * 0.2));
    }

    const mrp = clean === '1kg' && baseMrp === 520 ? 950 : clean === '5kg' && baseMrp === 520 ? 4200 : Math.round(baseMrp * multiplier);
    const sellingPrice = clean === '1kg' && baseSelling === 475 ? 850 : clean === '5kg' && baseSelling === 475 ? 3800 : Math.round(baseSelling * multiplier);
    const sku = typeof attrs.sku === 'string' && attrs.sku.trim() ? attrs.sku.trim() : '';

    // This is a legacy pack-size option, not a persisted database variant.
    return { label: size, mrp, sellingPrice, stock: stockCount, sku, variantId: undefined };
  };

  const effectivePackSizeRaw = availablePackSizes.includes(selectedPackSize)
    ? selectedPackSize
    : (availablePackSizes[0] || '500 g');
  const formatPackSizeLabel = (raw: string) => {
    const trimmed = String(raw || '').trim();
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      return `${trimmed} g`;
    }
    return trimmed;
  };
  const effectivePackSize = effectivePackSizeRaw;
  const effectivePackSizeDisplay = formatPackSizeLabel(effectivePackSizeRaw);
  const formatVariantTitleSuffix = (sizeLabel: string) => {
    const clean = sizeLabel.trim();
    const litreMatch = clean.match(/^(\d+(?:\.\d+)?)\s*(?:l|ltr)$/i);
    if (litreMatch) {
      const val = Number(litreMatch[1]);
      return `${litreMatch[1]} ${val === 1 ? 'Liter' : 'Liters'}`;
    }
    return clean;
  };
  const displayProductTitle = (() => {
    const base = String(product.title || '').trim();
    if (!effectivePackSizeDisplay || availablePackSizes.length === 0) return base;
    const suffix = formatVariantTitleSuffix(effectivePackSizeDisplay);
    if (/\((?:[^)]*(?:ml|l|ltr|litres?|liters?|g|gm|grams?|kg|kgs?|\d+)[^)]*)\)\s*$/i.test(base)) {
      return base.replace(/\((?:[^)]*(?:ml|l|ltr|litres?|liters?|g|gm|grams?|kg|kgs?|\d+)[^)]*)\)\s*$/i, `(${suffix})`);
    }
    return `${base} (${suffix})`;
  })();
  const selectedVariant = getPackSizeVariant(effectivePackSize);
  const currentPrice = selectedVariant.sellingPrice;
  const currentMrp = selectedVariant.mrp;
  const currentStock = selectedVariant.stock;
  const isDiscounted = currentMrp > currentPrice;
  const discountPercent = isDiscounted
    ? Math.round(((currentMrp - currentPrice) / currentMrp) * 100)
    : 0;
  const savingsAmount = isDiscounted ? Math.max(0, currentMrp - currentPrice) : 0;
  const selectedUnitInfo = calculatePackUnitPrice(effectivePackSize, currentPrice);
  const isOutOfStock = currentStock === 0;
  const skuCode = selectedVariant.sku;

  // Image handling from database
  const galleryImages =
    product.images && product.images.length > 0
      ? product.images
      : ['https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800'];

  const currentImage = galleryImages[selectedImageIndex] || galleryImages[0];

  /**
   * P2-135: which gallery image shows a pack size. Uses the image chosen for the
   * variant in the admin product form; if none was chosen and the product has exactly
   * one image per pack size, the images are taken in pack-size order.
   */
  const getPackSizeImageIndex = (size: string): number | null => {
    const variantIndex = dbVariants.findIndex(
      (v: any) => (v.label || `${v.quantity || ''} ${v.unit || ''}`).trim().toLowerCase() === size.trim().toLowerCase()
    );
    const variant = variantIndex >= 0 ? dbVariants[variantIndex] : null;
    if (!variant) return null;
    const mapped = Number(variant.imageIndex);
    if (variant.imageIndex !== undefined && variant.imageIndex !== null && variant.imageIndex !== '' && Number.isInteger(mapped) && mapped >= 0 && mapped < galleryImages.length) {
      return mapped;
    }
    if (typeof variant.image === 'string' && variant.image) {
      const byUrl = galleryImages.indexOf(variant.image);
      if (byUrl >= 0) return byUrl;
    }
    if (dbVariants.length > 1 && galleryImages.length === dbVariants.length) return variantIndex;
    return null;
  };

  const handleSelectImageIndex = (idx: number) => {
    setSelectedImageIndex(idx);
    const matchedSize = availablePackSizes.find((size) => getPackSizeImageIndex(size) === idx);
    if (matchedSize && matchedSize !== effectivePackSize) {
      setSelectedPackSize(matchedSize);
      setQuantity(1);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!imageRef.current) return;
    const { left, top, width, height } = imageRef.current.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;
    setZoomPos({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(
      {
        ...product,
        price: currentMrp,
        discountPrice: currentPrice,
      },
      quantity,
      {
        packSize: effectivePackSize,
        variantId: selectedVariant.variantId,
        price: currentPrice,
        mrp: currentMrp,
        sku: skuCode,
      }
    );
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    const canCheckout = addToCart(
      {
        ...product,
        price: currentMrp,
        discountPrice: currentPrice,
      },
      quantity,
      {
        packSize: effectivePackSize,
        variantId: selectedVariant.variantId,
        price: currentPrice,
        mrp: currentMrp,
        sku: skuCode,
      }
    );
    if (canCheckout) navigate('/checkout');
  };

  const handleToggleWishlist = () => {
    setIsWishlisted(!isWishlisted);
    addToast({
      type: !isWishlisted ? 'success' : 'info',
      message: !isWishlisted
        ? `Added "${product.title}" to your Saved Items!`
        : `Removed "${product.title}" from Saved Items.`,
    });
  };

  const handleCheckPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    const pin = pincodeInput.trim();
    if (!pin || pin.length < 6) {
      setDeliveryStatus({
        checked: true,
        available: false,
        message: 'Please enter a valid 6-digit Indian PIN code.',
      });
      return;
    }

    try {
      const place = await postalCodeService.lookup(pin);
      const parts = Array.from(new Set([place.postOffice || place.city, place.district, place.state, 'India'])).filter(Boolean);
      setDeliveryStatus({ checked: true, available: true, message: `Delivery available to ${parts.join(', ')}.` });
    } catch (error: any) {
      setDeliveryStatus({ checked: true, available: false, message: error.message || 'Unable to verify this Indian pincode.' });
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      addToast({ type: 'warning', message: 'Please sign in to submit a verified product review.' });
      navigate('/login');
      return;
    }

    if (newRating === 0) {
      addToast({ type: 'warning', message: 'Please select a star rating before submitting.' });
      return;
    }

    if (!newComment.trim()) return;

    try {
      if (editingReviewId) {
        await updateReview({
          reviewId: editingReviewId,
          productId: product.id,
          data: {
            rating: newRating,
            comment: newComment.trim(),
          },
        });
        setEditingReviewId(null);
        setNewRating(0);
        setNewComment('');
        addToast({ type: 'success', message: 'Your review has been updated successfully!' });
      } else {
        await addReview({
          productId: product.id,
          rating: newRating,
          comment: newComment.trim(),
        });
        setNewRating(0);
        setNewComment('');
        addToast({ type: 'success', message: 'Thank you! Your review has been published.' });
      }
    } catch (err: any) {
      addToast({ type: 'error', message: err.message || 'Failed to submit review' });
    }
  };

  const handleStartEdit = (rev: any) => {
    setEditingReviewId(rev.id);
    setNewRating(rev.rating);
    setNewComment(rev.comment);
    const formEl = document.querySelector('.pdp-add-review-card');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCancelEdit = () => {
    setEditingReviewId(null);
    setNewRating(0);
    setNewComment('');
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!window.confirm('Are you sure you want to delete your review?')) return;
    try {
      await deleteReview({ reviewId, productId: product.id });
      if (editingReviewId === reviewId) {
        setEditingReviewId(null);
        setNewComment('');
      }
    } catch (err: any) {
      addToast({ type: 'error', message: err.message || 'Failed to delete review' });
    }
  };

  // Structured content parsed from PostgreSQL
  const descriptionPoints: string[] = product?.description
    ? product.description
        .split(/\r?\n|(?<=[.!?])\s+/)
        .map((s: string) => s.trim().replace(/^[-•*]\s*/, ''))
        .filter((s: string) => s.length > 2)
    : [];
  const displayDescriptionPoints: string[] = descriptionPoints.length > 0
    ? descriptionPoints
    : product?.description ? [product.description] : [];

  const targetCrops: string = typeof attrs.targetCrops === 'string' ? attrs.targetCrops : '';
  const benefits: string[] = Array.isArray(attrs.benefits) ? attrs.benefits : [];
  const usageSteps: Array<{ stepNumber: number; title: string; description: string }> = Array.isArray(attrs.usageSteps) ? attrs.usageSteps : [];
  const dosageTable: Array<{ crop: string; target?: string; dosage?: string; waterVolume?: string; waitingPeriod?: string; foliarSpray?: string; dripIrrigation?: string }> = Array.isArray(attrs.dosageTable) ? attrs.dosageTable : [];
  const ingredients: string = typeof attrs.ingredients === 'string' ? attrs.ingredients : '';
  const ingredientItems = ingredients
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const specifications: Array<{ label: string; value: string }> = Array.isArray(attrs.specifications) ? attrs.specifications : [];
  const faqs: Array<{ question: string; answer: string }> = Array.isArray(attrs.faqs) ? attrs.faqs : [];
  const recommendedProducts = (recommendedResponse?.data || [])
    .filter((item) => item.id !== product.id)
    .slice(0, 10);
  const scrollRecommendations = (direction: -1 | 1) => {
    recommendationsRef.current?.scrollBy({
      left: direction * Math.min(recommendationsRef.current.clientWidth * 0.85, 720),
      behavior: 'smooth',
    });
  };

  return (
    <div className="pdp-screen-container">
      {/* Scrollable middle container - flex: 1; min-height: 0; overflow-y: auto */}
      <div className="pdp-scrollable-content" ref={scrollContainerRef}>
        <div className="pdp-wrapper animate-fade-in">
      {/* 1. Breadcrumbs */}
      <Breadcrumb
        emitJsonLd
        items={(() => {
          const items: BreadcrumbItem[] = [
            { label: 'Home', to: '/' },
            { label: 'Products', to: '/products' },
          ];
          const categoryKey = product.category?.slug || product.category?.id;
          if (product.category?.name && categoryKey) {
            items.push({
              label: product.category.name,
              to: `/products?category=${encodeURIComponent(categoryKey)}`,
            });
          }
          const subcategoryKey = product.subcategory?.slug || product.subcategory?.id;
          if (product.subcategory?.name && subcategoryKey) {
            const subParams = new URLSearchParams();
            if (categoryKey) subParams.set('category', categoryKey);
            subParams.set('subcategory', subcategoryKey);
            items.push({
              label: product.subcategory.name,
              to: `/products?${subParams.toString()}`,
            });
          }
          items.push({ label: displayProductTitle });
          return items;
        })()}
      />

      {/* 2. Top Main 2-Column Grid */}
      <div className="pdp-main-grid" ref={mainGridRef}>
        {/* LEFT COLUMN: Gallery */}
        <div className={`pdp-gallery-container ${isGalleryCompact ? 'is-compact' : ''}`}>
          {/* Thumbnails Stack */}
          {galleryImages.length > 1 && (
            <div className="pdp-thumbnails-stack">
              {galleryImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectImageIndex(idx)}
                  className={`pdp-thumbnail-item ${selectedImageIndex === idx ? 'active' : ''}`}
                  aria-label={`Select product image ${idx + 1}`}
                >
                  <img
                    src={getUploadUrl(img, 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800')}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Main Stage Display Box */}
          <div className="pdp-main-stage">
            <div
              className="pdp-stage-img-wrap"
              ref={imageRef}
              role="button"
              tabIndex={0}
              aria-label={`Open ${product.title} image gallery`}
              style={{ cursor: 'zoom-in' }}
              onClick={() => setIsLightboxOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsLightboxOpen(true);
                }
              }}
              onMouseEnter={() => setIsZooming(true)}
              onMouseLeave={() => setIsZooming(false)}
              onMouseMove={handleMouseMove}
            >
              <img
                src={getUploadUrl(currentImage, 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800')}
                alt={displayProductTitle}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                style={{
                  transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                  transform: isZooming ? 'scale(1.45)' : 'scale(1)',
                }}
              />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Product Details Panel */}
        <div className="pdp-info-panel">
          {/* Category Tag */}
          {product.category && (
            <Link to={`/products?category=${product.category.slug}`} className="pdp-category-link">
              {product.category.name}
            </Link>
          )}

          {/* Title */}
          <h1 className="pdp-title">{displayProductTitle}</h1>

          {/* Rating & Review Header */}
          <div className="pdp-rating-row">
            {product.numReviews > 0 && product.rating > 0 ? (
              <>
                <span className="pdp-rating-num">{product.rating.toFixed(1)}</span>
                <div className="pdp-stars">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={16}
                      fill={s <= Math.round(product.rating) ? '#F59E0B' : 'none'}
                      stroke={s <= Math.round(product.rating) ? '#F59E0B' : '#CBD5E1'}
                    />
                  ))}
                </div>
                <span className="pdp-reviews-count">
                  ({product.numReviews} verified review{product.numReviews === 1 ? '' : 's'})
                </span>
              </>
            ) : (
              <span className="pdp-reviews-count">No Reviews Yet</span>
            )}
            <button
              type="button"
              className="pdp-write-review-btn"
              onClick={() => {
                setActiveTab('reviews');
                window.requestAnimationFrame(() => {
                  const el = document.getElementById('pdp-tabs-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
              }}
            >
              Write a Review
            </button>
          </div>

          {/* SKU & Stock Row */}
          <div className="pdp-meta-row">
            <span>
              <strong>SKU:</strong> {skuCode || 'SKU not assigned'}
            </span>
            <span>•</span>
            <span
              className={`pdp-stock-status ${
                isOutOfStock ? 'out-of-stock' : currentStock <= 10 ? 'low-stock' : 'in-stock'
              }`}
            >
              <span className="pdp-stock-dot" />
              {isOutOfStock
                ? 'Out of Stock'
                : currentStock <= 10
                ? `Only ${currentStock} units left in stock`
                : 'In Stock'}
            </span>
          </div>

          {/* Price Block */}
          <div className="pdp-price-block">
            <div className="pdp-price-main">
              <span className="pdp-current-price">
                ₹{currentPrice.toFixed(2)}
              </span>
              {selectedUnitInfo?.formatted && (
                <span className="pdp-unit-price-pill">({selectedUnitInfo.formatted})</span>
              )}
              {isDiscounted && (
                <>
                  <span className="pdp-mrp-price">₹{currentMrp.toFixed(2)}</span>
                  <span className="pdp-discount-tag">{discountPercent}% OFF</span>
                  <span className="pdp-savings-tag">
                    You save ₹{savingsAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </span>
                </>
              )}
            </div>
            <span className="pdp-tax-notice">Inclusive of all taxes & agricultural GST exemptions</span>
          </div>

          {/* Pack Size Selector */}
          {availablePackSizes.length > 0 && (() => {
            const hasMoreSizes = availablePackSizes.length > 7;
            const visibleSizes = hasMoreSizes && !showAllPackSizes
              ? availablePackSizes.slice(0, 7)
              : availablePackSizes;
            const unitInfos = availablePackSizes.map((size) => {
              const variant = getPackSizeVariant(size);
              return calculatePackUnitPrice(size, variant.sellingPrice);
            });
            const validPrices = unitInfos
              .filter((u): u is NonNullable<typeof u> => Boolean(u && u.unitPrice > 0))
              .map((u) => u.unitPrice);
            const lowestUnitPrice = validPrices.length > 1 ? Math.min(...validPrices) : null;

            return (
              <div className="pdp-pack-size-section">
                <div className="pdp-pack-size-header">
                  <span className="pdp-section-label">Pack size</span>
                  {hasMoreSizes && (
                    <span className="pdp-pack-size-count">
                      {visibleSizes.length} of {availablePackSizes.length} sizes
                    </span>
                  )}
                </div>
                <div className="pdp-pack-options">
                  {visibleSizes.map((size, idx) => {
                    const variant = getPackSizeVariant(size);
                    const isSelected = effectivePackSize === size;
                    const variantSavings = Math.max(0, variant.mrp - variant.sellingPrice);
                    const unitInfo = unitInfos[idx];
                    const isBestValue = Boolean(
                      unitInfo &&
                        unitInfo.unitPrice > 0 &&
                        lowestUnitPrice !== null &&
                        Math.abs(unitInfo.unitPrice - lowestUnitPrice) < 0.001
                    );
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          setSelectedPackSize(size);
                          setQuantity(1);
                          const packImageIndex = getPackSizeImageIndex(size);
                          if (packImageIndex !== null) setSelectedImageIndex(packImageIndex);
                        }}
                        className={'pdp-pack-btn ' + (isSelected ? 'active' : '')}
                        aria-pressed={isSelected}
                      >
                        {isBestValue && (
                          <span className="pdp-pack-best-badge" title="Best unit price" aria-label="Best value">
                            ↓
                          </span>
                        )}
                        <strong className="pdp-pack-card-label">
                          {unitInfo ? unitInfo.displayTitle : formatPackSizeLabel(size)}
                        </strong>
                        {unitInfo && (
                          <span className="pdp-pack-card-breakdown">{unitInfo.breakdown}</span>
                        )}
                        {unitInfo?.formatted && (
                          <span className={'pdp-pack-card-unit' + (isBestValue ? ' is-best' : '')}>
                            {unitInfo.formatted}
                          </span>
                        )}
                        <small className="pdp-pack-card-meta">{variant.stock > 0 ? `${variant.stock} available` : 'Out of stock'}</small>
                        <span className="pdp-pack-card-price">Rs. {variant.sellingPrice.toLocaleString('en-IN')}</span>
                        {variantSavings > 0 && (
                          <span className="pdp-pack-card-saving">
                            Save Rs. {variantSavings.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {hasMoreSizes && (
                    <button
                      type="button"
                      className="pdp-pack-btn pdp-pack-more-btn"
                      onClick={() => setShowAllPackSizes((prev) => !prev)}
                    >
                      <span className="pdp-pack-more-plus">{showAllPackSizes ? '−' : '+'}</span>
                      <strong className="pdp-pack-more-label">{showAllPackSizes ? 'Less' : 'More'}</strong>
                      {!showAllPackSizes && (
                        <span className="pdp-pack-card-breakdown">+{availablePackSizes.length - 7} sizes</span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="pdp-inline-actions">
          {/* Quantity & CTA Row */}
          <div className="pdp-actions-row">
            <div className="pdp-qty-wrap">
              <span className="pdp-section-label">Quantity</span>
              <div className="pdp-qty-stepper">
                <button
                  type="button"
                  className="pdp-qty-btn"
                  disabled={quantity <= 1 || isOutOfStock}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="pdp-qty-value">{quantity}</span>
                <button
                  type="button"
                  className="pdp-qty-btn"
                  disabled={quantity >= currentStock || isOutOfStock}
                  onClick={() => setQuantity((q) => Math.min(currentStock, q + 1))}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAddToCart}
              className="pdp-btn-add-cart pdp-desktop-cta"
            >
              <ShoppingBag size={18} /> Add to Cart
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleBuyNow}
              className="pdp-btn-buy-now pdp-desktop-cta"
            >
              Buy Now
            </button>
          </div>

          {/* Wishlist & Share Secondary Actions Row */}
          <div className="pdp-actions-secondary-row">
            <button
              type="button"
              onClick={handleToggleWishlist}
              className={`pdp-wishlist-btn ${isWishlisted ? 'wishlisted' : ''}`}
            >
              <Heart size={16} fill={isWishlisted ? '#EF4444' : 'none'} color={isWishlisted ? '#EF4444' : 'currentColor'} />
              {isWishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}
            </button>

            <span className="pdp-secondary-divider" />

            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              className="pdp-share-trigger-btn"
              title="Share this product"
            >
              <Share2 size={16} />
              Share Product
            </button>
          </div>
          </div>

          <BulkOrderForm product={product} packSize={effectivePackSize} sku={skuCode} user={user} />

          {/* Check Delivery Box */}
          <div className="pdp-delivery-card">
            <div className="pdp-delivery-header">
              <span className="pdp-section-label" style={{ color: '#166534' }}>
                Check Delivery
              </span>
            </div>
            <form onSubmit={handleCheckPincode} className="pdp-delivery-form">
              <input
                type="text"
                placeholder="Enter your 6-digit PIN code"
                value={pincodeInput}
                onChange={(e) => setPincodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="pdp-pincode-input"
              />
              <button type="submit" className="pdp-pincode-btn">
                Check
              </button>
            </form>
            {deliveryStatus && (
              <div
                className={`pdp-delivery-result ${
                  deliveryStatus.available ? 'available' : 'unavailable'
                }`}
              >
                {deliveryStatus.message}
              </div>
            )}
            {(!deliveryStatus || deliveryStatus.available) && (
              <div className="pdp-delivery-estimate">
                <Truck size={14} style={{ color: '#16a34a' }} />
                <span>Dispatched in 24–48 hours • Usually delivered in 3–5 business days</span>
              </div>
            )}
          </div>

          {/* Trust Indicators Row */}
          <div className="pdp-trust-row">
            <div className="pdp-trust-item">
              <ShieldCheck size={20} className="pdp-trust-icon" />
              <span>Genuine Product</span>
            </div>
            <div className="pdp-trust-item">
              <CreditCard size={20} className="pdp-trust-icon" />
              <span>Secure Payment</span>
            </div>
            <div className="pdp-trust-item">
              <Headphones size={20} className="pdp-trust-icon" />
              <span>Expert Support</span>
            </div>
            <div className="pdp-trust-item">
              <RotateCcw size={20} className="pdp-trust-icon" />
              <span>Easy Returns</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Crop Expert Assistance Banner */}
      <div className="pdp-expert-banner">
        <div className="pdp-expert-left">
          <div className="pdp-expert-icon-wrap">🌱</div>
          <div>
            <h3 className="pdp-expert-title">Need help using this product?</h3>
            <p className="pdp-expert-sub">
              Ask our certified crop doctors for customized dosage, soil compatibility, and stage-wise application schedules.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsExpertModalOpen(true)}
          className="pdp-expert-btn"
        >
          Talk to Crop Expert
        </button>
      </div>

      <div className="pdp-mobile-info-accordion">
        <details open>
          <summary>Description</summary>
          <div className="pdp-mobile-accordion-content">
            <ul className="pdp-mobile-bullet-list">
              {displayDescriptionPoints.map((point: string, idx: number) => (
                <li key={idx}>
                  <span className="pdp-bullet-dot" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </details>

        {(targetCrops || specifications.length > 0) && (
          <details>
            <summary>Product Details</summary>
            <div className="pdp-mobile-accordion-content">
              <ul className="pdp-mobile-bullet-list pdp-detail-points">
                {targetCrops && (
                  <li>
                    <span className="pdp-bullet-dot" />
                    <span><strong>Target Crops:</strong> {targetCrops}</span>
                  </li>
                )}
                {specifications.map((spec, idx) => (
                  <li key={idx}>
                    <span className="pdp-bullet-dot" />
                    <span><strong>{spec.label}:</strong> {spec.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        )}

        {benefits.length > 0 && (
          <details>
            <summary>Benefits</summary>
            <div className="pdp-mobile-accordion-content">
              <ul className="pdp-mobile-bullet-list">
                {benefits.map((benefit, idx) => (
                  <li key={idx}>
                    <span className="pdp-bullet-dot" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        )}

        {usageSteps.length > 0 && (
          <details>
            <summary>How to Use</summary>
            <div className="pdp-mobile-accordion-content">
              <ul className="pdp-mobile-bullet-list pdp-steps-points">
                {usageSteps.map((step, idx) => (
                  <li key={idx}>
                    <span className="pdp-step-badge">{step.stepNumber || idx + 1}</span>
                    <div className="pdp-step-content">
                      <strong>{step.title}</strong>
                      {step.description && <p>{step.description}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        )}

        {dosageTable.length > 0 && (
          <details>
            <summary>Dosage</summary>
            <div className="pdp-mobile-accordion-content">
              <div className="pdp-mobile-dosage-list">
                {dosageTable.map((row, idx) => (
                  <div className="pdp-dosage-point-card" key={idx}>
                    <div className="pdp-dosage-point-title">
                      <span className="pdp-bullet-dot" />
                      <strong>{row.crop || `Dosage Application #${idx + 1}`}</strong>
                    </div>
                    <ul className="pdp-dosage-subpoints">
                      {row.target && <li><span>Target:</span> <strong>{row.target}</strong></li>}
                      {(row.dosage || row.foliarSpray) && <li><span>Dosage:</span> <strong>{row.dosage || row.foliarSpray}</strong></li>}
                      {(row.waterVolume || row.dripIrrigation) && <li><span>Water Volume:</span> <strong>{row.waterVolume || row.dripIrrigation}</strong></li>}
                      {row.waitingPeriod && <li><span>Waiting Period:</span> <strong>{row.waitingPeriod}</strong></li>}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </details>
        )}

        {ingredients && (
          <details>
            <summary>Ingredients</summary>
            <div className="pdp-mobile-accordion-content">
              <ul className="pdp-mobile-bullet-list">
                {ingredientItems.map((ingredient, idx) => (
                  <li key={`${ingredient}-${idx}`}>
                    <span className="pdp-bullet-dot" />
                    <span>{ingredient}</span>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        )}

        {faqs.length > 0 && (
          <details>
            <summary>FAQs</summary>
            <div className="pdp-mobile-accordion-content">
              <div className="pdp-mobile-faq-list">
                {faqs.map((faq, idx) => (
                  <div className="pdp-faq-point-card" key={idx}>
                    <div className="pdp-faq-q">
                      <span className="pdp-bullet-dot" />
                      <strong>{faq.question}</strong>
                    </div>
                    <p className="pdp-faq-a">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          </details>
        )}
      </div>

      {/* 4. Product Information Tabs */}
      <div id="pdp-tabs-section" className={activeTab === 'reviews' ? 'is-reviews-active' : ''}>
        <div className="pdp-tabs-container">
          <button
            type="button"
            className={`pdp-tab-btn ${activeTab === 'description' ? 'active' : ''}`}
            onClick={() => setActiveTab('description')}
          >
            Description
          </button>
          {(targetCrops || specifications.length > 0) && (
            <button
              type="button"
              className={`pdp-tab-btn ${activeTab === 'details' ? 'active' : ''}`}
              onClick={() => setActiveTab('details')}
            >
              Product Details
            </button>
          )}
          {benefits.length > 0 && (
            <button
              type="button"
              className={`pdp-tab-btn ${activeTab === 'benefits' ? 'active' : ''}`}
              onClick={() => setActiveTab('benefits')}
            >
              Benefits
            </button>
          )}
          {usageSteps.length > 0 && (
            <button
              type="button"
              className={`pdp-tab-btn ${activeTab === 'how-to-use' ? 'active' : ''}`}
              onClick={() => setActiveTab('how-to-use')}
            >
              How to Use
            </button>
          )}
          {dosageTable.length > 0 && (
            <button
              type="button"
              className={`pdp-tab-btn ${activeTab === 'dosage' ? 'active' : ''}`}
              onClick={() => setActiveTab('dosage')}
            >
              Dosage
            </button>
          )}
          {ingredients && (
            <button
              type="button"
              className={`pdp-tab-btn ${activeTab === 'ingredients' ? 'active' : ''}`}
              onClick={() => setActiveTab('ingredients')}
            >
              Ingredients
            </button>
          )}
          {faqs.length > 0 && (
            <button
              type="button"
              className={`pdp-tab-btn ${activeTab === 'faqs' ? 'active' : ''}`}
              onClick={() => setActiveTab('faqs')}
            >
              FAQs
            </button>
          )}
          <button
            type="button"
            className={`pdp-tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
            onClick={() => setActiveTab('reviews')}
          >
            Reviews ({product.numReviews})
          </button>
        </div>

        <div className="pdp-mobile-active-section-heading">
          <span>{activeTabLabel}</span>
          <span aria-hidden="true">−</span>
        </div>

        {/* Tab Content Panes */}
        {activeTab === 'description' && (
          <div className="pdp-overview-block" style={{ maxWidth: '900px' }}>
            <div>
              <h3 className="pdp-block-heading">Product Overview</h3>
              <p className="pdp-block-text">
                {product.description}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'details' && (targetCrops || specifications.length > 0) && (
          <div className="pdp-specs-card pdp-specs-card-full" style={{ maxWidth: '850px' }}>
            <h3 className="pdp-specs-title">Product Details</h3>
            <table className="pdp-specs-table">
              <tbody>
                {targetCrops && (
                  <tr>
                    <td className="pdp-specs-label">Target Crops</td>
                    <td className="pdp-specs-value">{targetCrops}</td>
                  </tr>
                )}
                {specifications.map((spec, idx) => (
                  <tr key={idx}>
                    <td className="pdp-specs-label">{spec.label}</td>
                    <td className="pdp-specs-value">{spec.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'benefits' && (
          <div className="pdp-overview-block" style={{ maxWidth: '900px' }}>
            <h3 className="pdp-block-heading">Key Agricultural Benefits</h3>
            {benefits.length > 0 ? (
              <ul style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', color: '#475569', lineHeight: 1.6 }}>
                {benefits.map((b, idx) => (
                  <li key={idx}>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ color: '#64748b' }}>No benefits listed for this product.</p>
            )}
          </div>
        )}

        {activeTab === 'how-to-use' && (
          <div className="pdp-how-to-panel">
            <h3 className="pdp-block-heading">How to Use</h3>
            {usageSteps.length > 0 ? (
              <ol className="pdp-how-to-steps">
                {usageSteps.map((step, idx) => (
                  <li key={idx} className="pdp-how-to-step">
                    <span className="pdp-how-to-step-number" aria-hidden="true">
                      {step.stepNumber || idx + 1}
                    </span>
                    <div className="pdp-how-to-step-content">
                      <h4>{step.title}</h4>
                      <p>{step.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="pdp-how-to-empty">Please refer to the product label for application directions.</p>
            )}
          </div>
        )}

        {activeTab === 'dosage' && (
          <div className="pdp-specs-card pdp-dosage-card">
            <h3 className="pdp-specs-title">Dosage: {product.title}</h3>
            {dosageTable.length > 0 ? (
              <table className="pdp-specs-table">
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0' }}>
                    <th>Crop</th>
                    <th>Target</th>
                    <th>Dosage (ml/acre)</th>
                    <th>Water Volume (L/acre)</th>
                    <th>Waiting Period (days)</th>
                  </tr>
                </thead>
                <tbody>
                  {dosageTable.map((row, idx) => (
                    <tr key={idx}>
                      <td data-label="Crop">{row.crop || '—'}</td>
                      <td data-label="Target">{row.target || '—'}</td>
                      <td data-label="Dosage (ml/acre)">{row.dosage || row.foliarSpray || '—'}</td>
                      <td data-label="Water Volume (L/acre)">{row.waterVolume || row.dripIrrigation || '—'}</td>
                      <td data-label="Waiting Period (days)">{row.waitingPeriod || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p style={{ color: '#64748b' }}>Consult agronomist for customized crop dosage.</p>
            )}
          </div>
        )}

        {activeTab === 'ingredients' && (
          <div className="pdp-ingredients-panel">
            <h3 className="pdp-block-heading">Active Bio-Active Ingredients</h3>
            {ingredientItems.length > 0 ? (
              <div className="pdp-ingredient-rows">
                {ingredientItems.map((ingredient, idx) => (
                  <div className="pdp-ingredient-row" key={`${ingredient}-${idx}`}>
                    <span className="pdp-ingredient-number">{idx + 1}</span>
                    <span className="pdp-ingredient-name">{ingredient}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="pdp-ingredient-empty">Formulated with organic bio-stimulants and active agricultural nutrients.</p>
            )}
          </div>
        )}

        {activeTab === 'faqs' && (
          <div className="pdp-faq-panel">
            <h3 className="pdp-block-heading">Frequently Asked Questions</h3>
            {faqs.length > 0 ? (
              <div className="pdp-faq-rows">
                {faqs.map((faq, idx) => (
                  <div className="pdp-faq-row" key={idx}>
                    <span className="pdp-faq-number">{idx + 1}</span>
                    <div className="pdp-faq-content">
                      <h4>{faq.question}</h4>
                      <p>{faq.answer}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="pdp-faq-empty">No FAQs available for this product yet.</p>
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="pdp-reviews-wrap">
            <div className="pdp-reviews-header">
              <div>
                <h3 className="pdp-block-heading">Customer Reviews</h3>
                {product.numReviews > 0 && product.rating > 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1.5rem', fontWeight: 800 }}>{product.rating.toFixed(1)}</span>
                  <div className="pdp-stars">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={18}
                        fill={s <= Math.round(product.rating) ? '#F59E0B' : 'none'}
                        stroke={s <= Math.round(product.rating) ? '#F59E0B' : '#CBD5E1'}
                      />
                    ))}
                  </div>
                  <span style={{ color: '#64748b', fontSize: '0.9rem' }}>
                    Based on {product.numReviews} review{product.numReviews === 1 ? '' : 's'}
                  </span>
                </div>
                ) : (
                  <p style={{ color: '#64748b', fontSize: '0.95rem', margin: 0 }}>No Reviews Yet. Be the first to review this product.</p>
                )}
              </div>
            </div>

            {/* Submit Review Form */}
            <form onSubmit={handleReviewSubmit} className="pdp-add-review-card">
              <h4 className="pdp-review-form-title">
                {editingReviewId ? 'Edit Your Customer Review' : 'Write a Customer Review'}
              </h4>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.4rem' }}>
                  Your Rating
                </label>
                <div className="pdp-rating-input-row">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`Rate ${star} out of 5 stars`}
                      aria-pressed={star <= newRating}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setNewRating(star)}
                      className={`pdp-star-btn ${star <= (hoverRating || newRating) ? 'filled' : ''}`}
                    >
                      <Star size={24} fill={star <= (hoverRating || newRating) ? '#F59E0B' : 'none'} stroke={star <= (hoverRating || newRating) ? '#F59E0B' : '#CBD5E1'} />
                    </button>
                  ))}
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f59e0b', marginLeft: '0.5rem' }}>
                    {newRating} / 5 Stars
                  </span>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.4rem' }}>
                  Review Feedback & Crop Results
                </label>
                <textarea
                  rows={3}
                  required
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Share your experience on yield increase, application dosage, and crop health..."
                  className="pdp-review-textarea"
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <button
                  type="submit"
                  disabled={isSubmittingReview || isUpdatingReview}
                  className="pdp-review-submit-btn"
                >
                  {isSubmittingReview || isUpdatingReview
                    ? 'Saving...'
                    : editingReviewId
                    ? 'Update Review'
                    : 'Post Review'}
                </button>
                {editingReviewId && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="pdp-review-submit-btn"
                    style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            {/* Reviews List */}
            <div className="pdp-reviews-list">
              {product.reviews && product.reviews.length > 0 ? (
                product.reviews.map((rev) => {
                  const isOwnerOrAdmin =
                    isAuthenticated &&
                    (rev.userId === user?.id || (rev.user as any)?.id === user?.id || user?.role === 'ADMIN');

                  return (
                    <div key={rev.id} className="pdp-review-item">
                      <div className="pdp-review-top">
                        <div className="pdp-reviewer-info">
                          <div className="pdp-reviewer-avatar">
                            {rev.user?.name ? rev.user.name[0] : 'F'}
                          </div>
                          <div>
                            <div className="pdp-reviewer-name">{rev.user?.name || 'Customer'}</div>
                            {rev.verifiedPurchase && (
                              <span className="pdp-review-verified">
                                <CheckCircle2 size={13} /> Verified Buyer
                              </span>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          <span className="pdp-review-date">
                            {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>

                          {isOwnerOrAdmin && (
                            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(rev)}
                                title="Edit your review"
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#15803D',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.2rem',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                }}
                              >
                                <Edit2 size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteReview(rev.id)}
                                title="Delete your review"
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: '#DC2626',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.2rem',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                }}
                              >
                                <Trash2 size={12} /> Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="pdp-stars">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={14}
                            fill={s <= rev.rating ? '#F59E0B' : 'none'}
                            stroke={s <= rev.rating ? '#F59E0B' : '#CBD5E1'}
                          />
                        ))}
                      </div>
                      <p className="pdp-review-comment">{rev.comment}</p>
                    </div>
                  );
                })
              ) : (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>
                  No customer reviews yet. Be the first farmer to share your yield experience!
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {(recommendationsLoading || recommendedProducts.length > 0) && (
        <section className="pdp-recommendations" aria-labelledby="pdp-recommendations-title">
          <div className="pdp-recommendations-header">
            <div>
              <span className="pdp-recommendations-kicker">You may also need</span>
              <h2 id="pdp-recommendations-title">Recommended Products</h2>
            </div>
            <div className="pdp-carousel-controls">
              <button type="button" onClick={() => scrollRecommendations(-1)} aria-label="Previous recommended products">
                <ChevronLeft size={20} />
              </button>
              <button type="button" onClick={() => scrollRecommendations(1)} aria-label="Next recommended products">
                <ChevronRight size={20} />
              </button>
            </div>
          </div>

          <div className="pdp-recommendations-track" ref={recommendationsRef}>
            {recommendationsLoading
              ? Array.from({ length: 4 }).map((_, index) => <div className="pdp-recommendation-card is-loading" key={index} />)
              : recommendedProducts.map((recommended) => {
                  const salePrice = recommended.discountPrice || recommended.price;
                  const discounted = Boolean(recommended.discountPrice && recommended.discountPrice < recommended.price);
                  const discount = discounted
                    ? Math.round(((recommended.price - salePrice) / recommended.price) * 100)
                    : 0;
                  return (
                    <Link
                      className="pdp-recommendation-card"
                      to={`/product/${recommended.slug || recommended.id}`}
                      key={recommended.id}
                    >
                      <div className="pdp-recommendation-media">
                        {discounted && <span className="pdp-recommendation-discount">{discount}% off</span>}
                        <img
                          src={getUploadUrl(recommended.images?.[0], 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=600')}
                          alt={recommended.title}
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                      <div className="pdp-recommendation-body">
                        <span className="pdp-recommendation-category">{recommended.category?.name || 'Agricultural product'}</span>
                        <h3>{recommended.title}</h3>
                        <div className="pdp-recommendation-rating">
                          {recommended.numReviews > 0 && recommended.rating > 0 ? (
                            <>
                              <Star size={14} fill="#f59e0b" stroke="#f59e0b" />
                              <span>{recommended.rating.toFixed(1)}</span>
                              <small>({recommended.numReviews})</small>
                            </>
                          ) : (
                            <small>No Reviews Yet</small>
                          )}
                        </div>
                        <div className="pdp-recommendation-price">
                          <strong>₹{salePrice.toFixed(2)}</strong>
                          {discounted && <del>₹{recommended.price.toFixed(2)}</del>}
                        </div>
                      </div>
                    </Link>
                  );
                })}
          </div>
        </section>
      )}
        </div>
        <div className="pdp-mobile-footer">
          <Footer />
        </div>
      </div>

      {/* Mobile Fixed Bottom Action Bar: Always at the absolute bottom edge of the mobile screen */}
      <div className="pdp-bottom-action-bar" aria-label="Purchase Actions">
        <div className="pdp-bottom-action-bar-inner">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAddToCart}
            className="pdp-btn-add-cart pdp-mobile-action-btn"
          >
            <ShoppingBag size={18} />
            <span>{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
          </button>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleBuyNow}
            className="pdp-btn-buy-now pdp-mobile-action-btn"
          >
            <span>{isOutOfStock ? 'Sold Out' : 'Buy Now'}</span>
          </button>
        </div>
      </div>

      {/* Crop Expert Advisory Modal */}
      {isExpertModalOpen && (
        <div className="agriflow-modal-overlay" onClick={() => setIsExpertModalOpen(false)}>
          <div className="agriflow-modal-card animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setIsExpertModalOpen(false)} className="agriflow-modal-close">
              <X size={22} />
            </button>

            {expertSubmitted ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                <div
                  style={{
                    width: '60px',
                    height: '60px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(136, 207, 58, 0.2)',
                    color: '#88CF3A',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1.5rem',
                  }}
                >
                  <CheckCircle2 size={32} />
                </div>
                <h3 style={{ fontSize: '1.5rem', color: '#ffffff', marginBottom: '0.75rem' }}>
                  Agronomist Consultation Booked!
                </h3>
                <p style={{ color: '#94A3B8', fontSize: '0.95rem', marginBottom: '1.5rem' }}>
                  Our crop specialist will call you shortly regarding customized dosage for {product.title}.
                </p>
                <button
                  onClick={() => {
                    setExpertSubmitted(false);
                    setIsExpertModalOpen(false);
                  }}
                  className="agriflow-btn-contact"
                >
                  Close
                </button>
              </div>
            ) : (
              <div>
                <h2 style={{ fontSize: '1.65rem', fontWeight: 700, color: '#ffffff', marginBottom: '0.5rem' }}>
                  Talk to Crop Doctor
                </h2>
                <p style={{ color: '#94A3B8', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                  Get real-time agronomic guidance on applying <strong>{product.title}</strong> for your field.
                </p>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setExpertSubmitted(true);
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
                >
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#CBD5E1', marginBottom: '0.35rem' }}>
                      Farmer Name
                    </label>
                    <input required type="text" placeholder="e.g. Ramanathan K." className="agriflow-input" />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#CBD5E1', marginBottom: '0.35rem' }}>
                      Phone Number (for call/WhatsApp)
                    </label>
                    <input required type="tel" placeholder="+91 98400 12345" className="agriflow-input" />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#CBD5E1', marginBottom: '0.35rem' }}>
                      Crop & Acreage
                    </label>
                    <input required type="text" placeholder="e.g. Paddy / 5 Acres / 25 Days Old" className="agriflow-input" />
                  </div>

                  <button
                    type="submit"
                    className="agriflow-btn-contact"
                    style={{ width: '100%', marginTop: '0.5rem', gap: '0.5rem' }}
                  >
                    <Send size={16} /> Request Call Back
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Product Share Modal */}
      {product && (
        <ProductShareModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          product={product}
        />
      )}

      {/* Product Image Lightbox Gallery */}
      <ProductImageLightbox
        isOpen={isLightboxOpen}
        images={galleryImages}
        initialIndex={selectedImageIndex}
        productTitle={product.title}
        selectedPackSize={effectivePackSize}
        onClose={() => setIsLightboxOpen(false)}
        onIndexChange={handleSelectImageIndex}
      />
    </div>
  );
};

export default ProductDetailPage;



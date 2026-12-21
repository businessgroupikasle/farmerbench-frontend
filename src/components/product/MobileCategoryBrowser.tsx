import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Package, PackageOpen, Search, X } from 'lucide-react';
import { useCategories } from '../../hooks/useCategories';
import { useShopCategories } from '../../hooks/useShopCategories';
import { useProducts } from '../../hooks/useProducts';
import { getUploadUrl } from '../../utils/image';
import fallbackImg from '../../assets/categories/agri-era-natural-pest-repellent-bottle-clean.png';
import './MobileCategoryBrowser.css';

const SELECTED_CAT_STORAGE_KEY = 'agriera_mobile_selected_category';

interface MobileCategoryBrowserProps {
  onClose?: () => void;
  initialCategorySlug?: string;
}

export const MobileCategoryBrowser: React.FC<MobileCategoryBrowserProps> = ({
  onClose,
  initialCategorySlug,
}) => {
  const navigate = useNavigate();
  const rightPanelRef = useRef<HTMLDivElement | null>(null);

  const {
    data: categories = [],
    isLoading: categoriesLoading,
    isError: categoriesError,
    refetch: refetchCategories,
  } = useCategories();

  const { data: shopCategories = [] } = useShopCategories();

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c: any) => c.isActive !== false)
        .sort((a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [categories]
  );

  const [selectedSlug, setSelectedSlug] = useState<string>(() => {
    if (initialCategorySlug) return initialCategorySlug;
    if (typeof window !== 'undefined') {
      return window.sessionStorage.getItem(SELECTED_CAT_STORAGE_KEY) || '';
    }
    return '';
  });

  const [failedProductIds, setFailedProductIds] = useState<Record<string, number>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');

  // Ensure selectedSlug always points to a valid active category
  useEffect(() => {
    if (!activeCategories.length) return;
    const exists = activeCategories.some(
      (c: any) => (c.slug || c.id) === selectedSlug
    );
    if (!exists) {
      const firstSlug = activeCategories[0].slug || activeCategories[0].id;
      setSelectedSlug(firstSlug);
      window.sessionStorage.setItem(SELECTED_CAT_STORAGE_KEY, firstSlug);
    }
  }, [activeCategories, selectedSlug]);

  const selectedCategory = useMemo(
    () =>
      activeCategories.find((c: any) => (c.slug || c.id) === selectedSlug) ||
      activeCategories[0] ||
      null,
    [activeCategories, selectedSlug]
  );

  const activeSubcategories = useMemo(() => {
    if (!selectedCategory?.subcategories) return [];
    return selectedCategory.subcategories.filter((s: any) => s.isActive !== false);
  }, [selectedCategory]);

  // Map category slug/name -> Shop by Categories imageUrl so left panel uses Shop by Categories artwork
  const shopCategoryImageMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const sc of shopCategories) {
      if (!sc.isActive || !sc.imageUrl) continue;
      const nameKey = sc.name.trim().toLowerCase();
      map.set(nameKey, sc.imageUrl);
      const urlMatch = sc.redirectUrl?.match(/[?&]category=([^&]+)/i);
      if (urlMatch?.[1]) {
        map.set(decodeURIComponent(urlMatch[1]).trim().toLowerCase(), sc.imageUrl);
      }
    }
    return map;
  }, [shopCategories]);

  const getCategoryImage = (cat: any): string => {
    const slugKey = String(cat.slug || '').trim().toLowerCase();
    const nameKey = String(cat.name || '').trim().toLowerCase();
    const shopImg = shopCategoryImageMap.get(slugKey) || shopCategoryImageMap.get(nameKey);
    if (shopImg) return getUploadUrl(shopImg, fallbackImg);
    if (cat.imageUrl) return getUploadUrl(cat.imageUrl, fallbackImg);
    return fallbackImg;
  };

  // Always fetch products for the selected category so products (and subcategory thumbnails) are real
  const {
    data: productsResponse,
    isLoading: productsLoading,
    isError: productsError,
    refetch: refetchProducts,
  } = useProducts(
    {
      category: selectedCategory?.slug || selectedCategory?.id || undefined,
      limit: 50,
    },
    Boolean(selectedCategory)
  );

  const categoryProducts = useMemo(() => {
    const raw = ((productsResponse as any)?.data || []).filter(
      (p: any) => p && p.id && p.isActive !== false
    );
    return [...raw].sort((a: any, b: any) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [productsResponse]);

  const getSubcategoryImage = (sub: any, cat: any): string => {
    const matchedProduct =
      categoryProducts.find((p: any) => p.subcategoryId === sub.id && p.images?.[0]) ||
      categoryProducts.find(
        (p: any) => p.subcategory?.name?.toLowerCase() === sub.name?.toLowerCase() && p.images?.[0]
      );
    if (matchedProduct?.images?.[0]) {
      return getUploadUrl(matchedProduct.images[0], fallbackImg);
    }
    if (sub.imageUrl) return getUploadUrl(sub.imageUrl, fallbackImg);
    return getCategoryImage(cat);
  };

  const handleSelectCategory = (slug: string) => {
    setSelectedSlug(slug);
    window.sessionStorage.setItem(SELECTED_CAT_STORAGE_KEY, slug);
    rightPanelRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleBack = () => {
    if (onClose) {
      onClose();
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) return;
    navigate(`/products?search=${encodeURIComponent(q)}`);
  };

  const activeSlug = selectedCategory ? selectedCategory.slug || selectedCategory.id : '';

  return (
    <div className="mcb-shell" role="dialog" aria-label="Browse Categories">
      {/* Top Header */}
      <header className="mcb-header">
        <div className="mcb-header-bar">
          <button
            type="button"
            className="mcb-icon-btn"
            onClick={handleBack}
            aria-label="Back"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="mcb-title">Categories</h1>
          <button
            type="button"
            className="mcb-icon-btn"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={searchOpen ? 'Close search' : 'Search products'}
            aria-expanded={searchOpen}
          >
            {searchOpen ? <X size={19} /> : <Search size={19} />}
          </button>
        </div>

        {searchOpen && (
          <form className="mcb-search-form" onSubmit={handleSearchSubmit}>
            <input
              type="search"
              className="mcb-search-input"
              placeholder="Search seeds, fertilizers, bio inputs..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              autoFocus
            />
            <button type="submit" className="mcb-search-submit">
              Go
            </button>
          </form>
        )}
      </header>

      {/* Split Panel Body */}
      <div className="mcb-split-body">
        {/* Left Panel (27%): Categories */}
        <aside className="mcb-left-panel" aria-label="Product Categories">
          {categoriesLoading ? (
            <div className="mcb-left-skeleton">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="mcb-skel-cat" />
              ))}
            </div>
          ) : categoriesError ? (
            <div className="mcb-left-error">
              <button type="button" onClick={() => refetchCategories()}>
                Retry
              </button>
            </div>
          ) : (
            activeCategories.map((cat: any) => {
              const slug = cat.slug || cat.id;
              const isSelected = slug === activeSlug;
              const imgSrc = getCategoryImage(cat);
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`mcb-cat-tab ${isSelected ? 'is-active' : ''}`}
                  onClick={() => handleSelectCategory(slug)}
                  aria-current={isSelected ? 'true' : undefined}
                >
                  <span className="mcb-cat-circle">
                    <img
                      src={imgSrc}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = fallbackImg;
                      }}
                    />
                  </span>
                  <span className="mcb-cat-label">{cat.name}</span>
                </button>
              );
            })
          )}
        </aside>

        {/* Right Panel (73%): Subcategories or Products */}
        <section
          ref={rightPanelRef}
          className="mcb-right-panel"
          aria-label={selectedCategory ? `${selectedCategory.name} items` : 'Category items'}
        >
          {categoriesLoading ? (
            <div className="mcb-right-grid">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="mcb-skel-item" />
              ))}
            </div>
          ) : !selectedCategory ? (
            <div className="mcb-empty-state">
              <PackageOpen size={32} />
              <p>No categories available right now.</p>
            </div>
          ) : (
            <>
              <div className="mcb-right-head">
                <h2 className="mcb-right-heading">{selectedCategory.name}</h2>
                <Link
                  to={`/products?category=${encodeURIComponent(activeSlug)}`}
                  className="mcb-view-all"
                >
                  <span>View All Products</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              {productsLoading ? (
                <div className="mcb-right-grid">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="mcb-skel-item" />
                  ))}
                </div>
              ) : productsError ? (
                <div className="mcb-empty-state">
                  <p>Failed to load products for this category.</p>
                  <button type="button" className="mcb-retry-btn" onClick={() => refetchProducts()}>
                    Retry
                  </button>
                </div>
              ) : categoryProducts.length === 0 ? (
                activeSubcategories.length === 0 ? (
                  <div className="mcb-empty-state">
                    <PackageOpen size={34} />
                    <p>No products available in this category</p>
                  </div>
                ) : null
              ) : (
                <div className="mcb-section-block">
                  <div className="mcb-right-grid">
                    {categoryProducts.map((product: any) => {
                      const imgIdx = failedProductIds[product.id] ?? 0;
                      const imgList = Array.isArray(product.images) ? product.images.filter(Boolean) : [];
                      const currentRawImg = imgList[imgIdx];
                      const prodImg = currentRawImg ? getUploadUrl(currentRawImg) : '';
                      return (
                        <Link
                          key={product.id}
                          to={`/product/${product.slug || product.id}`}
                          className="mcb-grid-item"
                          onClick={() => {
                            window.sessionStorage.setItem(SELECTED_CAT_STORAGE_KEY, activeSlug);
                          }}
                        >
                          <span className="mcb-item-circle">
                            {prodImg ? (
                              <img
                                src={prodImg}
                                alt={product.title}
                                loading="lazy"
                                onError={() => {
                                  setFailedProductIds((prev) => ({
                                    ...prev,
                                    [product.id]: imgIdx + 1,
                                  }));
                                }}
                              />
                            ) : (
                              <Package size={24} style={{ color: '#64748B' }} />
                            )}
                          </span>
                          <span className="mcb-item-name">{product.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeSubcategories.length > 0 && (
                <div className="mcb-section-block" style={{ marginTop: categoryProducts.length > 0 ? '1.1rem' : 0 }}>
                  {categoryProducts.length > 0 && (
                    <h3 className="mcb-section-subhead">Subcategories</h3>
                  )}
                  <div className="mcb-right-grid">
                    {activeSubcategories.map((sub: any) => {
                      const subImg = getSubcategoryImage(sub, selectedCategory);
                      return (
                        <Link
                          key={sub.id}
                          to={`/products?category=${encodeURIComponent(activeSlug)}&subcategory=${encodeURIComponent(sub.id)}`}
                          className="mcb-grid-item"
                        >
                          <span className="mcb-item-circle">
                            <img
                              src={subImg}
                              alt={sub.name}
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.src = fallbackImg;
                              }}
                            />
                          </span>
                          <span className="mcb-item-name">{sub.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

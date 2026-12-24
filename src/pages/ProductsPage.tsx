import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useProducts } from '../hooks/useProducts';
import { useCategories } from '../hooks/useCategories';
import { useFilterStore } from '../store/filterStore';
import { sortProductsByPriority } from '../utils/productOrder';
import { ProductGrid } from '../components/product/ProductGrid';
import { ProductFilters } from '../components/product/ProductFilters';
import { ProductHero } from '../components/product/ProductHero';
import { MobileCategoryBrowser } from '../components/product/MobileCategoryBrowser';
import { CompareDrawer } from '../components/product/CompareDrawer';
import { Pagination } from '../components/common/Pagination';
import { Breadcrumb, type BreadcrumbItem } from '../components/common/Breadcrumb';
import { X, SlidersHorizontal, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import './ProductsPage.css';

export const ProductsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    filters,
    inStockOnly,
    setCategory,
    setSubcategory,
    setSearch,
    setPriceRange,
    setMinRating,
    setSortBy,
    setLimit,
    setPage,
    setInStockOnly,
    resetFilters,
  } = useFilterStore();

  const { data: apiCategories = [] } = useCategories();
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const categoryPillsRef = useRef<HTMLDivElement>(null);
  const [searchTerm, setSearchTerm] = useState(filters.search || '');

  useEffect(() => {
    setSearchTerm(filters.search || '');
  }, [filters.search]);

  const handleCatalogSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleHeroSearch(searchTerm.trim());
  };

  const handleClearCatalogSearch = () => {
    setSearchTerm('');
    handleHeroSearch('');
  };

  const scrollCategoryPills = (direction: -1 | 1) => {
    categoryPillsRef.current?.scrollBy({
      left: direction * Math.max(180, categoryPillsRef.current.clientWidth * 0.7),
      behavior: 'smooth',
    });
  };

  // Sync URL query parameters with filterStore on initial load and param change
  useEffect(() => {
    const urlCategory = searchParams.get('category');
    const urlSubcategory = searchParams.get('subcategory');
    const urlSearch = searchParams.get('search');
    const urlFeatured = searchParams.get('featured') === 'true';
    const urlSort = searchParams.get('sort');
    const urlPage = searchParams.get('page');

    // The URL is the source of truth: a bare /products must not keep a stale category/search
    const normalizedCategory = urlCategory ? urlCategory.trim().toLowerCase() : undefined;
    const normalizedSubcategory = urlSubcategory ? urlSubcategory.trim().toLowerCase() : undefined;
    setCategory(normalizedCategory);
    setSubcategory(normalizedSubcategory);
    setSearch(urlSearch || undefined);
    if (urlFeatured) {
      useFilterStore.setState((state) => ({
        filters: { ...state.filters, featured: true, page: 1 },
      }));
    }
    if (urlSort && ['newest', 'price_asc', 'price_desc', 'rating', 'popular'].includes(urlSort)) {
      setSortBy(urlSort as any);
    }
    if (urlPage && !isNaN(Number(urlPage))) {
      setPage(Number(urlPage));
    }
  }, [searchParams]);

  // Handle Hero search submit
  const handleHeroSearch = (term: string) => {
    setSearch(term || undefined);
    const nextParams = new URLSearchParams(searchParams);
    if (term) {
      nextParams.set('search', term);
    } else {
      nextParams.delete('search');
    }
    nextParams.set('page', '1');
    setSearchParams(nextParams);
  };

  // Category navigation pill click
  const handleCategoryClick = (catSlug: string) => {
    const nextCat = catSlug || undefined;
    setCategory(nextCat);
    const nextParams = new URLSearchParams(searchParams);
    if (nextCat) {
      nextParams.set('category', nextCat);
    } else {
      nextParams.delete('category');
    }
    nextParams.delete('subcategory');
    nextParams.set('page', '1');
    setSearchParams(nextParams);
  };

  // Query database-backed products using existing productService & React Query
  const { data: response, isLoading, isError, refetch } = useProducts(filters);
  const rawProducts = response?.data || [];
  const pagination = response?.pagination;

  // Safe client-side in-stock filter when enabled
  const filteredProducts = inStockOnly
    ? rawProducts.filter((p) => p.stock > 0)
    : rawProducts;

  const products =
    !filters.sortBy || filters.sortBy === 'newest'
      ? sortProductsByPriority(filteredProducts)
      : filteredProducts;

  // Category quick pills
  const categoryPills = [
    { id: '', name: 'All Products', slug: '' },
    ...apiCategories,
  ];

  // Active filters list for chips
  const activeChips: { id: string; label: string; onRemove: () => void }[] = [];

  if (filters.search) {
    activeChips.push({
      id: 'search',
      label: `Search: "${filters.search}"`,
      onRemove: () => handleHeroSearch(''),
    });
  }

  if (filters.category) {
    const activeCategory = apiCategories.find(
      (c) =>
        c.slug.toLowerCase() === filters.category?.toLowerCase() ||
        c.id === filters.category
    );
    activeChips.push({
      id: 'category',
      label: `Category: ${activeCategory?.name || filters.category}`,
      onRemove: () => handleCategoryClick(''),
    });

    if (filters.subcategoryId) {
      const activeSub = activeCategory?.subcategories?.find(
        (s) =>
          s.id === filters.subcategoryId ||
          s.slug.toLowerCase() === filters.subcategoryId?.toLowerCase()
      );
      activeChips.push({
        id: 'subcategory',
        label: `Subcategory: ${activeSub?.name || filters.subcategoryId}`,
        onRemove: () => {
          setSubcategory(undefined);
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('subcategory');
          nextParams.set('page', '1');
          setSearchParams(nextParams);
        },
      });
    }
  } else if (filters.subcategoryId) {
    activeChips.push({
      id: 'subcategory',
      label: `Subcategory: ${filters.subcategoryId}`,
      onRemove: () => {
        setSubcategory(undefined);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('subcategory');
        nextParams.set('page', '1');
        setSearchParams(nextParams);
      },
    });
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const priceText =
      filters.minPrice !== undefined && filters.maxPrice !== undefined
        ? `₹${filters.minPrice} - ₹${filters.maxPrice}`
        : filters.minPrice !== undefined
        ? `Min ₹${filters.minPrice}`
        : `Max ₹${filters.maxPrice}`;
    activeChips.push({
      id: 'price',
      label: `Price: ${priceText}`,
      onRemove: () => setPriceRange(undefined, undefined),
    });
  }

  if (filters.minRating !== undefined) {
    activeChips.push({
      id: 'rating',
      label: `Rating: ${filters.minRating}★ & Up`,
      onRemove: () => setMinRating(undefined),
    });
  }

  if (inStockOnly) {
    activeChips.push({
      id: 'instock',
      label: 'In Stock Only',
      onRemove: () => setInStockOnly(false),
    });
  }

  const handleClearFeatured = () => {
    useFilterStore.setState((s) => ({ filters: { ...s.filters, featured: undefined, page: 1 } }));
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('featured');
    nextParams.set('page', '1');
    setSearchParams(nextParams);
  };

  const handleResetAllFilters = () => {
    resetFilters();
    setSearchParams(new URLSearchParams());
  };

  if (filters.featured) {
    activeChips.push({
      id: 'featured',
      label: 'Featured Items',
      onRemove: handleClearFeatured,
    });
  }

  return (
    <div className={'fb-products-page ' + (!filters.category ? 'is-mobile-category-index' : 'is-mobile-product-results')}>
      {/* 1. Promotional Hero Banner matching reference design */}
      <ProductHero
        initialSearch={filters.search || ''}
        onSearch={handleHeroSearch}
        storeName="AgriEra"
      />

      {/* 2. Catalog Navigation Bar & Quick Filters */}
      <section className="fb-catalog-header" id="products-catalog-section" aria-label="Catalog Navigation">
        <div style={{ marginBottom: '0.5rem' }}>
          <Breadcrumb
            emitJsonLd
            items={(() => {
              const items: BreadcrumbItem[] = [
                { label: 'Home', to: '/' },
                { label: 'Products', to: filters.category ? '/products' : undefined },
              ];
              if (filters.category) {
                const matchedCat = apiCategories.find(
                  (c) => c.slug === filters.category || c.id === filters.category
                );
                const catLabel = matchedCat?.name || filters.category;
                const catKey = matchedCat?.slug || matchedCat?.id || filters.category;
                items.push({
                  label: catLabel,
                  to: filters.subcategoryId ? `/products?category=${encodeURIComponent(catKey)}` : undefined,
                });

                if (filters.subcategoryId && matchedCat?.subcategories) {
                  const matchedSub = matchedCat.subcategories.find(
                    (s) => s.id === filters.subcategoryId || s.slug === filters.subcategoryId
                  );
                  if (matchedSub?.name) {
                    items.push({ label: matchedSub.name });
                  }
                }
              }
              return items;
            })()}
          />
        </div>
        {/* Category Pills Bar */}
        <div className="fb-catalog-pills-bar">
          <button type="button" className="fb-category-scroll-btn fb-category-scroll-prev" onClick={() => scrollCategoryPills(-1)} aria-label="Previous product categories">
            <ChevronLeft size={17} />
          </button>
          <div className="fb-category-pills-scroll" ref={categoryPillsRef}>
            {categoryPills.map((cat: any) => {
              const catSlug = cat.slug || cat.id || '';
              const isActive = (!filters.category && !catSlug) || filters.category === catSlug;
              return (
                <button
                  key={catSlug || 'all'}
                  type="button"
                  onClick={() => handleCategoryClick(catSlug)}
                  className={`fb-category-pill ${isActive ? 'active' : ''}`}
                >
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="fb-category-scroll-btn fb-category-scroll-next" onClick={() => scrollCategoryPills(1)} aria-label="Next product categories">
            <ChevronRight size={17} />
          </button>
        </div>

        {/* Catalog Control Bar (Title, Active Chips, Quick Sort, Mobile Toggle) */}
        <div className="fb-catalog-controls-bar">
          <div className="fb-catalog-summary">
            <h2 className="fb-catalog-title">
              {filters.search
                ? `Results for "${filters.search}"`
                : filters.category
                ? `${apiCategories.find((c) => c.slug.toLowerCase() === filters.category?.toLowerCase() || c.id === filters.category)?.name || filters.category} Catalog`
                : 'All Agricultural Catalogue'}
            </h2>
            <span className="fb-catalog-count-text">
              {isError
                ? 'Unable to load products'
                : pagination
                ? `Showing ${products.length} of ${pagination.total} genuine products`
                : isLoading
                ? 'Loading products...'
                : '0 products found'}
            </span>
          </div>

          <div className="fb-catalog-toolbar-actions">
            {/* Desktop Catalog Search Bar - hidden on mobile view */}
            <form onSubmit={handleCatalogSearchSubmit} className="fb-catalog-search-form hide-mobile" role="search">
              <div className="fb-catalog-search-input-wrap">
                <Search size={16} className="fb-catalog-search-icon" aria-hidden="true" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search catalogue..."
                  className="fb-catalog-search-input"
                  aria-label="Search catalog products"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={handleClearCatalogSearch}
                    className="fb-catalog-search-clear-btn"
                    aria-label="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <button type="submit" className="fb-catalog-search-btn">
                Search
              </button>
            </form>

            {/* Quick Sort dropdown */}
            <div className="fb-catalog-quick-sort">
              <ArrowUpDown size={15} className="fb-sort-icon" />
              <select
                value={filters.sortBy || 'newest'}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="fb-quick-sort-select"
                aria-label="Sort products by"
              >
                <option value="newest">Newest Arrivals</option>
                <option value="popular">Most Popular</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>

            {/* Mobile Filter Toggle */}
            <button
              type="button"
              onClick={() => setShowMobileFilters(!showMobileFilters)}
              className="fb-mobile-filter-btn hide-desktop"
              aria-label="Toggle filter sidebar"
            >
              <SlidersHorizontal size={16} />
              <span>{showMobileFilters ? 'Hide Filters' : 'Filters'}</span>
              {activeChips.length > 0 && (
                <span className="fb-mobile-filter-badge">{activeChips.length}</span>
              )}
            </button>
          </div>
        </div>

        {/* Active Filter Chips Row */}
        {activeChips.length > 0 && (
          <div className="fb-active-chips-row">
            <span className="fb-chips-label">Active filters:</span>
            {activeChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={chip.onRemove}
                className="fb-filter-chip"
                title={`Remove ${chip.label}`}
              >
                <span>{chip.label}</span>
                <X size={13} />
              </button>
            ))}
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="fb-clear-all-chips-btn"
            >
              Clear All
            </button>
          </div>
        )}
      </section>


      {!filters.category && !filters.subcategoryId && !filters.search && (
        <MobileCategoryBrowser />
      )}
      {filters.category && (
        <button type="button" className="fb-mobile-back-to-categories hide-desktop" onClick={() => handleCategoryClick('')}>
          <ChevronLeft size={18} /> Back to Categories
        </button>
      )}
      {/* 3. Main Catalog Grid (Sticky Sidebar + Product Grid) */}
      <div className="fb-catalog-main-layout">
        {/* Left Sidebar Filters */}
        <aside
          className={`fb-catalog-sidebar ${showMobileFilters ? 'mobile-open' : ''}`}
          aria-label="Product Filters"
        >
          <div className="fb-sidebar-inner">
            <ProductFilters />
          </div>
        </aside>

        {/* Right Product Grid & Pagination */}
        <div className="fb-catalog-grid-section">
          {isError ? (
            <div className="fb-error-container">
              <p>Unable to load products. Please check your internet connection.</p>
              <button onClick={() => refetch()} className="btn btn-primary btn-sm">
                Retry
              </button>
            </div>
          ) : (
            <ProductGrid
              products={products}
              isLoading={isLoading}
              onResetFilters={resetFilters}
            />
          )}

          {/* Server-Side Pagination with Page Size Options */}
          {pagination && pagination.totalPages > 1 && (
            <div className="fb-pagination-wrapper">
              <Pagination
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                limit={filters.limit || 12}
                onLimitChange={(newLimit) => setLimit(newLimit)}
                totalItems={pagination.total}
                onPageChange={(page) => {
                  setPage(page);
                  const nextParams = new URLSearchParams(searchParams);
                  nextParams.set('page', String(page));
                  setSearchParams(nextParams);
                  const catalogEl = document.getElementById('products-catalog-section');
                  if (catalogEl) {
                    catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* 4. Compare Drawer (Floating bottom bar & modal) */}
      <CompareDrawer />
    </div>
  );
};

export default ProductsPage;

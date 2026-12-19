import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Eye,
  GripVertical,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Monitor,
  MoreVertical,
  Plus,
  Power,
  Search,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { HeroBanner, HeroPage } from '@formerbench/shared';
import { useAdminHeroBanners, useHeroBannerMutations } from '../../hooks/useHeroBanners';
import { uploadService } from '../../services/upload.service';
import { getUploadUrl } from '../../utils/image';
import { useUIStore } from '../../store/uiStore';

const PAGES: HeroPage[] = ['HOME', 'ABOUT', 'SERVICES', 'PRODUCTS'];

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';
type ViewMode = 'grid' | 'list';
type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

const emptyForm = (page: HeroPage, sortOrder = 0) => ({
  page,
  title: '',
  highlightedText: '',
  eyebrow: '',
  description: '',
  desktopImage: '',
  mobileImage: '',
  imageAlt: '',
  primaryButtonText: '',
  primaryButtonLink: '',
  secondaryButtonText: '',
  secondaryButtonLink: '',
  textAlignment: 'left',
  overlayColor: '#000000',
  overlayOpacity: 0,
  isActive: true,
  sortOrder,
  autoplayDuration: 5000,
  startsAt: null as string | null,
  endsAt: null as string | null,
});

export const HeroBannerManager: React.FC = () => {
  const { addToast } = useUIStore();

  const [page, setPage] = useState<HeroPage>('HOME');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Drag-and-drop reorder state
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Drawer / Modal state
  const [editing, setEditing] = useState<HeroBanner | null>(null);
  const [form, setForm] = useState<any>(emptyForm('HOME', 0));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [uploadingField, setUploadingField] = useState<'desktopImage' | 'mobileImage' | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Preview, Reorder & Delete modals
  const [previewBanner, setPreviewBanner] = useState<HeroBanner | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewViewport>('desktop');
  const [orderTarget, setOrderTarget] = useState<HeroBanner | null>(null);
  const [orderInput, setOrderInput] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<HeroBanner | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Fetch all banners for dynamic summary + per-page tab counts
  const { data: allBanners = [], isLoading } = useAdminHeroBanners();
  const { createBanner, updateBanner, deleteBanner, reorderBanners } = useHeroBannerMutations();

  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenuId]);

  const summary = useMemo(() => {
    const total = allBanners.length;
    const active = allBanners.filter((b) => b.isActive).length;
    return { total, active, inactive: total - active };
  }, [allBanners]);

  const pageCounts = useMemo(() => {
    const counts: Record<HeroPage, number> = { HOME: 0, ABOUT: 0, SERVICES: 0, PRODUCTS: 0 };
    allBanners.forEach((b) => {
      if (counts[b.page] !== undefined) counts[b.page] += 1;
    });
    return counts;
  }, [allBanners]);

  const pageBanners = useMemo(
    () =>
      allBanners
        .filter((b) => b.page === page)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [allBanners, page]
  );

  const filteredBanners = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return pageBanners.filter((b) => {
      if (statusFilter === 'ACTIVE' && !b.isActive) return false;
      if (statusFilter === 'INACTIVE' && b.isActive) return false;
      if (
        q &&
        !b.title.toLowerCase().includes(q) &&
        !(b.highlightedText || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [pageBanners, searchTerm, statusFilter]);

  const canDragReorder = !searchTerm.trim() && statusFilter === 'ALL';

  const begin = (banner?: HeroBanner) => {
    setOpenMenuId(null);
    setFormError('');
    setEditing(banner || null);
    setForm(
      banner
        ? {
            ...banner,
            startsAt: banner.startsAt ? String(banner.startsAt).slice(0, 16) : null,
            endsAt: banner.endsAt ? String(banner.endsAt).slice(0, 16) : null,
          }
        : emptyForm(page, pageBanners.length)
    );
    setDrawerOpen(true);
  };

  const upload = async (file: File, field: 'desktopImage' | 'mobileImage') => {
    setFormError('');
    setUploadingField(field);
    try {
      const result = await uploadService.uploadImage(file, 'banners');
      if (result.data?.url) {
        setForm((value: any) => ({ ...value, [field]: result.data!.url }));
        addToast({ type: 'success', message: `${field === 'desktopImage' ? 'Desktop' : 'Mobile'} image uploaded.` });
      }
    } catch (err: any) {
      const msg = err?.message || 'Image upload failed.';
      setFormError(msg);
      addToast({ type: 'error', message: msg });
    } finally {
      setUploadingField(null);
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');

    if (!String(form.title || '').trim()) {
      setFormError('Banner title is required.');
      return;
    }
    if (!String(form.desktopImage || '').trim()) {
      setFormError('Desktop image is required.');
      return;
    }

    const payload = {
      ...form,
      title: String(form.title).trim(),
      highlightedText: form.highlightedText || null,
      eyebrow: form.eyebrow || null,
      description: form.description || null,
      mobileImage: form.mobileImage || null,
      imageAlt: form.imageAlt || null,
      primaryButtonText: form.primaryButtonText || null,
      primaryButtonLink: form.primaryButtonLink || null,
      secondaryButtonText: form.secondaryButtonText || null,
      secondaryButtonLink: form.secondaryButtonLink || null,
      overlayOpacity: Number(form.overlayOpacity) || 0,
      autoplayDuration: Number(form.autoplayDuration) || 5000,
      sortOrder: Math.max(0, Math.floor(Number(form.sortOrder) || 0)),
      startsAt: form.startsAt || null,
      endsAt: form.endsAt || null,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateBanner({ id: editing.id, data: payload });
        addToast({ type: 'success', message: `Banner "${payload.title}" updated.` });
      } else {
        await createBanner(payload);
        addToast({ type: 'success', message: `Banner "${payload.title}" created.` });
      }
      setDrawerOpen(false);
    } catch (err: any) {
      const msg = err?.message || 'Failed to save banner.';
      setFormError(msg);
      addToast({ type: 'error', message: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner: HeroBanner) => {
    try {
      await updateBanner({ id: banner.id, data: { isActive: !banner.isActive } });
      addToast({
        type: 'success',
        message: `"${banner.title}" ${banner.isActive ? 'disabled' : 'enabled'}.`,
      });
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to update banner status.' });
    }
  };

  const handleDropReorder = async (targetId: string) => {
    if (!draggedId || draggedId === targetId || !canDragReorder) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = pageBanners.findIndex((b) => b.id === draggedId);
    const toIdx = pageBanners.findIndex((b) => b.id === targetId);
    if (fromIdx < 0 || toIdx < 0) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const next = [...pageBanners];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setDraggedId(null);
    setDragOverId(null);
    try {
      await reorderBanners(next.map((b) => b.id));
      addToast({ type: 'success', message: 'Banner display order updated.' });
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to reorder banners.' });
    }
  };

  const handleSaveOrderPosition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderTarget) return;
    const targetList = allBanners
      .filter((b) => b.page === orderTarget.page)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const currentIdx = targetList.findIndex((b) => b.id === orderTarget.id);
    if (currentIdx < 0) return;

    const desiredIdx = Math.max(0, Math.min(targetList.length - 1, Math.floor(orderInput) - 1));
    const next = [...targetList];
    const [moved] = next.splice(currentIdx, 1);
    next.splice(desiredIdx, 0, moved);

    try {
      await reorderBanners(next.map((b) => b.id));
      addToast({ type: 'success', message: `Moved "${orderTarget.title}" to position ${desiredIdx + 1}.` });
      setOrderTarget(null);
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to change display order.' });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBanner(deleteTarget.id);
      addToast({ type: 'success', message: `Banner "${deleteTarget.title}" deleted.` });
      setDeleteTarget(null);
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to delete banner.' });
    } finally {
      setDeleting(false);
    }
  };

  const renderGuidelinesGrid = () => (
    <div className="hero-banner-guide-grid">
      <div className="hero-guide-card"><strong>Desktop image</strong><span>Recommended: 1920 × 720 px</span><span>Minimum: 1440 × 540 px</span><small>Wide landscape ratio, approximately 8:3.</small></div>
      <div className="hero-guide-card"><strong>Mobile image</strong><span>Recommended: 768 × 900 px</span><span>Minimum: 640 × 750 px</span><small>Portrait image. If omitted, the desktop image is used.</small></div>
      <div className="hero-guide-card"><strong>File requirements</strong><span>WebP, JPG or PNG</span><span>Maximum upload: 10 MB</span><small>WebP under 1 MB gives the best page speed.</small></div>
      <div className="hero-guide-card"><strong>Image safe area</strong><span>Keep the subject away from edges</span><span>Leave 40% space for text</span><small>Do not place important text inside the uploaded image.</small></div>
      <div className="hero-guide-card"><strong>Content length</strong><span>Title: up to 45 characters</span><span>Description: up to 140 characters</span><small>Use the highlighted title for the second coloured line.</small></div>
      <div className="hero-guide-card"><strong>Buttons and links</strong><span>Example: /products</span><span>Example: /services</span><small>Leave button text empty when that button is not required.</small></div>
      <div className="hero-guide-card"><strong>Carousel timing</strong><span>Recommended: 5000 ms</span><span>Allowed: 2000–30000 ms</span><small>Four to six seconds works best for normal banners.</small></div>
      <div className="hero-guide-card"><strong>Accessibility</strong><span>Describe the image clearly</span><span>Do not repeat the banner title</span><small>Example: Farmer inspecting healthy paddy crops.</small></div>
    </div>
  );

  const renderThreeDotMenu = (banner: HeroBanner, index: number) => (
    <div className="sc-menu-wrap" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="sc-icon-btn"
        title="More actions"
        aria-label={`More actions for ${banner.title}`}
        onClick={() => setOpenMenuId((prev) => (prev === banner.id ? null : banner.id))}
      >
        <MoreVertical size={15} />
      </button>
      {openMenuId === banner.id && (
        <div className="sc-dropdown-menu" role="menu">
          <button
            type="button"
            className="sc-dropdown-item"
            role="menuitem"
            onClick={() => {
              setOpenMenuId(null);
              setOrderTarget(banner);
              setOrderInput(index + 1);
            }}
          >
            <ArrowUpDown size={14} /> Change Display Order
          </button>
          <button
            type="button"
            className="sc-dropdown-item danger"
            role="menuitem"
            onClick={() => {
              setOpenMenuId(null);
              setDeleteTarget(banner);
            }}
          >
            <Trash2 size={14} /> Delete Banner
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="sc-shell bm-shell">
      {/* 1. Page Header */}
      <div className="sc-header">
        <div>
          <h2 className="sc-title">Banner Management</h2>
          <p className="sc-subtitle">
            Manage hero banner images, content, CTA buttons, and carousel order across main pages.
          </p>
        </div>
        <button type="button" className="sc-add-btn" onClick={() => begin()}>
          <Plus size={16} /> Add Banner
        </button>
      </div>

      {/* 2. Dashboard Summary */}
      <div className="sc-summary-grid">
        <div className="sc-summary-card">
          <div className="sc-summary-icon neutral"><Layers size={18} /></div>
          <div>
            <span className="sc-summary-label">Total Banners</span>
            <strong className="sc-summary-value">{summary.total}</strong>
          </div>
        </div>
        <div className="sc-summary-card">
          <div className="sc-summary-icon active"><CheckCircle2 size={18} /></div>
          <div>
            <span className="sc-summary-label">Active Banners</span>
            <strong className="sc-summary-value">{summary.active}</strong>
          </div>
        </div>
        <div className="sc-summary-card">
          <div className="sc-summary-icon inactive"><XCircle size={18} /></div>
          <div>
            <span className="sc-summary-label">Inactive Banners</span>
            <strong className="sc-summary-value">{summary.inactive}</strong>
          </div>
        </div>
      </div>

      {/* 3. Banner Upload Guidelines (Collapsed by default) */}
      <details className="bm-guide-accordion">
        <summary>
          <span className="bm-guide-summary-left">
            <ImageIcon size={16} />
            <span>Banner Upload Guidelines &amp; Image Safe Area</span>
          </span>
          <ChevronDown size={16} className="bm-guide-chevron" />
        </summary>
        <div className="bm-guide-content">
          {renderGuidelinesGrid()}
          <div className="hero-guide-note">
            <strong>Important:</strong> Upload separate desktop and mobile images for the best crop. Preview the title position, activate only completed banners, and drag cards/rows to set carousel order.
          </div>
        </div>
      </details>

      {/* 4. Page Selection Tabs with Counts */}
      <div className="bm-page-tabs" role="tablist" aria-label="Select page">
        {PAGES.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={page === item}
            className={`bm-page-tab ${page === item ? 'active' : ''}`}
            onClick={() => setPage(item)}
          >
            <span>{item.charAt(0) + item.slice(1).toLowerCase()}</span>
            <span className="bm-tab-count">{pageCounts[item]}</span>
          </button>
        ))}
      </div>

      {/* 5. Search & Filters Toolbar */}
      <div className="sc-toolbar">
        <div className="sc-search-wrap">
          <Search size={15} className="sc-search-icon" />
          <input
            type="text"
            className="sc-search-input"
            placeholder="Search by banner title..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search banners"
          />
          {searchTerm && (
            <button
              type="button"
              className="sc-search-clear"
              title="Clear search"
              onClick={() => setSearchTerm('')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="sc-toolbar-right">
          <div className="sc-filter-tabs" role="tablist" aria-label="Filter banners by status">
            {(['ALL', 'ACTIVE', 'INACTIVE'] as StatusFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab}
                className={`sc-filter-tab ${statusFilter === tab ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab)}
              >
                {tab === 'ALL' ? 'All' : tab === 'ACTIVE' ? 'Active' : 'Inactive'}
              </button>
            ))}
          </div>

          <div className="sc-view-toggle" role="group" aria-label="Switch layout">
            <button
              type="button"
              className={`sc-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
              title="Grid View"
              aria-label="Grid View"
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              className={`sc-view-btn ${viewMode === 'list' ? 'active' : ''}`}
              title="List View"
              aria-label="List View"
              onClick={() => setViewMode('list')}
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Banners Content */}
      {isLoading ? (
        <div className="sc-skeleton-list">
          <div className="sc-skeleton-row" style={{ height: '180px' }} />
        </div>
      ) : filteredBanners.length === 0 ? (
        <div className="sc-empty-card">
          <ImageIcon size={28} />
          <p>
            {pageBanners.length === 0
              ? `No ${page.toLowerCase()} banners yet. The page continues using its original hero.`
              : 'No banners match your current search or filter.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        /* 6. Professional Banner Cards (Grid View Default) */
        <div className="bm-cards-grid">
          {filteredBanners.map((banner, index) => (
            <article
              key={banner.id}
              draggable={canDragReorder}
              onDragStart={() => setDraggedId(banner.id)}
              onDragOver={(e) => {
                if (!canDragReorder) return;
                e.preventDefault();
                if (dragOverId !== banner.id) setDragOverId(banner.id);
              }}
              onDragLeave={() => {
                if (dragOverId === banner.id) setDragOverId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                void handleDropReorder(banner.id);
              }}
              onDragEnd={() => {
                setDraggedId(null);
                setDragOverId(null);
              }}
              className={`bm-card ${draggedId === banner.id ? 'is-dragging' : ''} ${dragOverId === banner.id ? 'is-drag-over' : ''}`}
            >
              {/* Full-width image preview with object-fit: contain */}
              <div className="bm-card-media">
                <img
                  src={getUploadUrl(banner.desktopImage)}
                  alt={banner.imageAlt || banner.title}
                />
                <span className={`sc-status-badge bm-card-badge ${banner.isActive ? 'active' : 'inactive'}`}>
                  {banner.isActive ? 'Active' : 'Inactive'}
                </span>
                {canDragReorder && (
                  <span className="bm-drag-pill" title="Drag to reorder">
                    <GripVertical size={14} /> Order {index + 1}
                  </span>
                )}
              </div>

              <div className="bm-card-body">
                <div className="bm-card-meta-top">
                  <span className="bm-page-pill">{banner.page}</span>
                  {banner.eyebrow && <span className="bm-eyebrow-text">{banner.eyebrow}</span>}
                </div>

                <h3 className="bm-card-title">
                  {banner.title} {banner.highlightedText && <span>{banner.highlightedText}</span>}
                </h3>

                {banner.description && <p className="bm-card-desc">{banner.description}</p>}

                <div className="bm-card-footer">
                  <div className="bm-card-stats">
                    <span>Order {index + 1}</span>
                    <span>·</span>
                    <span>{(banner.autoplayDuration / 1000).toFixed(0)}s</span>
                  </div>

                  <div className="bm-card-actions">
                    <button
                      type="button"
                      className="sc-secondary-btn"
                      onClick={() => {
                        setPreviewBanner(banner);
                        setPreviewMode('desktop');
                      }}
                    >
                      <Eye size={14} /> Preview
                    </button>
                    <button
                      type="button"
                      className="sc-secondary-btn"
                      onClick={() => begin(banner)}
                    >
                      <Edit3 size={14} /> Edit Banner
                    </button>
                    <button
                      type="button"
                      className="sc-secondary-btn"
                      onClick={() => void handleToggleActive(banner)}
                    >
                      <Power size={14} /> {banner.isActive ? 'Disable' : 'Enable'}
                    </button>
                    {renderThreeDotMenu(banner, index)}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        /* List View */
        <div className="sc-table-card">
          <div className="sc-table-scroll">
            <table className="sc-table">
              <thead>
                <tr>
                  <th style={{ width: '90px' }}>Order</th>
                  <th style={{ width: '140px' }}>Preview</th>
                  <th>Banner Title</th>
                  <th style={{ width: '90px' }}>Timing</th>
                  <th style={{ width: '100px' }}>Status</th>
                  <th style={{ width: '210px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBanners.map((banner, index) => (
                  <tr
                    key={banner.id}
                    draggable={canDragReorder}
                    onDragStart={() => setDraggedId(banner.id)}
                    onDragOver={(e) => {
                      if (!canDragReorder) return;
                      e.preventDefault();
                      if (dragOverId !== banner.id) setDragOverId(banner.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === banner.id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      void handleDropReorder(banner.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={`${draggedId === banner.id ? 'is-dragging' : ''} ${dragOverId === banner.id ? 'is-drag-over' : ''}`}
                  >
                    <td>
                      <div className="sc-order-cell">
                        <span className={`sc-drag-handle ${!canDragReorder ? 'disabled' : ''}`} title="Drag to reorder">
                          <GripVertical size={15} />
                        </span>
                        <span className="sc-order-num">{index + 1}</span>
                      </div>
                    </td>
                    <td>
                      <div className="bm-list-thumb">
                        <img src={getUploadUrl(banner.desktopImage)} alt={banner.imageAlt || banner.title} />
                      </div>
                    </td>
                    <td>
                      <div className="sc-cat-name">
                        {banner.title} {banner.highlightedText && <span style={{ color: '#14532D' }}>{banner.highlightedText}</span>}
                      </div>
                      {banner.description && <div className="sc-cat-url" title={banner.description}>{banner.description}</div>}
                    </td>
                    <td style={{ color: '#52645A', fontSize: '.8rem', fontWeight: 600 }}>
                      {(banner.autoplayDuration / 1000).toFixed(0)}s
                    </td>
                    <td>
                      <span className={`sc-status-badge ${banner.isActive ? 'active' : 'inactive'}`}>
                        {banner.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="sc-row-actions">
                        <button
                          type="button"
                          className="sc-icon-btn"
                          title="Preview"
                          onClick={() => {
                            setPreviewBanner(banner);
                            setPreviewMode('desktop');
                          }}
                        >
                          <Eye size={15} />
                        </button>
                        <button type="button" className="sc-icon-btn" title="Edit Banner" onClick={() => begin(banner)}>
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          className="sc-icon-btn"
                          title={banner.isActive ? 'Disable' : 'Enable'}
                          onClick={() => void handleToggleActive(banner)}
                        >
                          <Power size={15} />
                        </button>
                        {renderThreeDotMenu(banner, index)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. Banner Preview Modal (Desktop / Tablet / Mobile) */}
      {previewBanner && (
        <div className="admin-modal-overlay hero-modal-overlay" onClick={() => setPreviewBanner(null)}>
          <div className="admin-modal-card hero-preview-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header hero-modal-header">
              <h3 className="admin-modal-title hero-modal-title">{previewBanner.page} Banner Preview</h3>
              <div className="hero-preview-toolbar">
                <button
                  type="button"
                  className={`admin-mini-btn ${previewMode === 'desktop' ? 'active' : ''}`}
                  onClick={() => setPreviewMode('desktop')}
                >
                  <Monitor size={13} /> Desktop
                </button>
                <button
                  type="button"
                  className={`admin-mini-btn ${previewMode === 'tablet' ? 'active' : ''}`}
                  onClick={() => setPreviewMode('tablet')}
                >
                  <Tablet size={13} /> Tablet
                </button>
                <button
                  type="button"
                  className={`admin-mini-btn ${previewMode === 'mobile' ? 'active' : ''}`}
                  onClick={() => setPreviewMode('mobile')}
                >
                  <Smartphone size={13} /> Mobile
                </button>
                <button type="button" className="sc-icon-btn" onClick={() => setPreviewBanner(null)}>
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="admin-modal-body">
              <div className={`hero-preview-stage ${previewMode}`}>
                <img
                  src={getUploadUrl(
                    previewMode === 'mobile'
                      ? previewBanner.mobileImage || previewBanner.desktopImage
                      : previewBanner.desktopImage
                  )}
                  alt={previewBanner.imageAlt || previewBanner.title}
                  className="hero-preview-img"
                />
                <div
                  className="hero-preview-overlay"
                  style={{
                    backgroundColor: previewBanner.overlayColor || '#000000',
                    opacity: previewBanner.overlayOpacity ?? 0,
                  }}
                />
                <div
                  className="hero-preview-content"
                  style={{ textAlign: (previewBanner.textAlignment as 'left' | 'center' | 'right') || 'left' }}
                >
                  {previewBanner.eyebrow && <span className="hero-preview-eyebrow">{previewBanner.eyebrow}</span>}
                  <h4 className="hero-preview-title">
                    {previewBanner.title} {previewBanner.highlightedText && <span>{previewBanner.highlightedText}</span>}
                  </h4>
                  {previewBanner.description && <p className="hero-preview-desc">{previewBanner.description}</p>}
                  <div
                    className="hero-preview-buttons"
                    style={{
                      justifyContent:
                        previewBanner.textAlignment === 'center'
                          ? 'center'
                          : previewBanner.textAlignment === 'right'
                            ? 'flex-end'
                            : 'flex-start',
                    }}
                  >
                    {previewBanner.primaryButtonText && (
                      <span className="hero-preview-btn primary">{previewBanner.primaryButtonText}</span>
                    )}
                    {previewBanner.secondaryButtonText && (
                      <span className="hero-preview-btn secondary">{previewBanner.secondaryButtonText}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. Add / Edit Wide Right-Side Drawer */}
      {drawerOpen && (
        <div className="sc-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <aside
            className="sc-drawer bm-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit Hero Banner' : 'Add Hero Banner'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sc-drawer-header">
              <div>
                <h3>{editing ? 'Edit Hero Banner' : 'Add Hero Banner'}</h3>
                <p>Configure banner details, images, CTA buttons, and carousel settings.</p>
              </div>
              <button type="button" className="sc-icon-btn" onClick={() => setDrawerOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={save} className="sc-drawer-form">
              <div className="sc-drawer-body">
                {formError && <div className="sc-form-error" role="alert">{formError}</div>}

                {/* Live Preview */}
                {form.desktopImage && (
                  <div className="bm-drawer-live-preview">
                    <span className="sc-label">Live Preview</span>
                    <div className="hero-preview-stage" style={{ minHeight: '160px' }}>
                      <img src={getUploadUrl(form.desktopImage)} alt={form.imageAlt || form.title} className="hero-preview-img" />
                      <div className="hero-preview-overlay" style={{ backgroundColor: form.overlayColor || '#000000', opacity: Number(form.overlayOpacity) || 0 }} />
                      <div className="hero-preview-content" style={{ padding: '1rem', textAlign: form.textAlignment || 'left' }}>
                        {form.eyebrow && <span className="hero-preview-eyebrow">{form.eyebrow}</span>}
                        <h4 className="hero-preview-title" style={{ fontSize: '1.1rem' }}>
                          {form.title || 'Banner Title'} {form.highlightedText && <span>{form.highlightedText}</span>}
                        </h4>
                        {form.description && <p className="hero-preview-desc" style={{ fontSize: '.75rem', marginBottom: '.5rem' }}>{form.description}</p>}
                      </div>
                    </div>
                  </div>
                )}

                {/* Section 1: Banner Details */}
                <div className="bm-form-section">
                  <h4 className="bm-form-section-title">Banner Details</h4>
                  <div className="sc-drawer-row-2">
                    <div className="sc-field">
                      <label className="sc-label">Page Selection</label>
                      <select
                        className="sc-input"
                        value={form.page}
                        onChange={(e) => setForm({ ...form, page: e.target.value as HeroPage })}
                      >
                        {PAGES.map((p) => (
                          <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase()}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sc-field">
                      <label className="sc-label">Eyebrow</label>
                      <input
                        className="sc-input"
                        placeholder="e.g. Seasonal Offer"
                        value={form.eyebrow || ''}
                        onChange={(e) => setForm({ ...form, eyebrow: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="sc-drawer-row-2">
                    <div className="sc-field">
                      <label className="sc-label">Title *</label>
                      <input
                        required
                        className="sc-input"
                        placeholder="e.g. Better Farming"
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                      />
                    </div>
                    <div className="sc-field">
                      <label className="sc-label">Highlighted Title</label>
                      <input
                        className="sc-input"
                        placeholder="e.g. Starts Here"
                        value={form.highlightedText || ''}
                        onChange={(e) => setForm({ ...form, highlightedText: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="sc-field">
                    <label className="sc-label">Description</label>
                    <textarea
                      className="sc-input"
                      rows={2}
                      placeholder="Short banner summary (up to 140 characters)"
                      value={form.description || ''}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </div>
                </div>

                {/* Section 2: Banner Images */}
                <div className="bm-form-section">
                  <h4 className="bm-form-section-title">Banner Images</h4>
                  <div className="sc-field">
                    <span className="sc-label">Desktop Image * (Recommended 1920 × 720 px)</span>
                    {form.desktopImage && (
                      <div className="bm-drawer-img-preview">
                        <img src={getUploadUrl(form.desktopImage)} alt="Desktop preview" />
                      </div>
                    )}
                    <div className="hero-input-upload-group">
                      <input
                        required
                        className="sc-input"
                        placeholder="Image URL or click Upload"
                        value={form.desktopImage}
                        onChange={(e) => setForm({ ...form, desktopImage: e.target.value })}
                      />
                      <label className="sc-secondary-btn" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                        {uploadingField === 'desktopImage' ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                        <span>{form.desktopImage ? 'Replace' : 'Upload'}</span>
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0], 'desktopImage')} />
                      </label>
                    </div>
                  </div>

                  <div className="sc-field">
                    <span className="sc-label">Mobile Image (Optional · 768 × 900 px)</span>
                    {form.mobileImage && (
                      <div className="bm-drawer-img-preview">
                        <img src={getUploadUrl(form.mobileImage)} alt="Mobile preview" />
                      </div>
                    )}
                    <div className="hero-input-upload-group">
                      <input
                        className="sc-input"
                        placeholder="Portrait crop URL or click Upload"
                        value={form.mobileImage || ''}
                        onChange={(e) => setForm({ ...form, mobileImage: e.target.value })}
                      />
                      <label className="sc-secondary-btn" style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                        {uploadingField === 'mobileImage' ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                        <span>{form.mobileImage ? 'Replace' : 'Upload'}</span>
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0], 'mobileImage')} />
                      </label>
                    </div>
                  </div>

                  <div className="sc-field">
                    <label className="sc-label">Image Alt Text</label>
                    <input
                      className="sc-input"
                      placeholder="Describe the image clearly"
                      value={form.imageAlt || ''}
                      onChange={(e) => setForm({ ...form, imageAlt: e.target.value })}
                    />
                  </div>
                </div>

                {/* Section 3: Button Configuration */}
                <div className="bm-form-section">
                  <h4 className="bm-form-section-title">Button Configuration</h4>
                  <div className="sc-drawer-row-2">
                    <div className="sc-field">
                      <label className="sc-label">Primary Button Text</label>
                      <input className="sc-input" placeholder="e.g. Shop Products" value={form.primaryButtonText || ''} onChange={(e) => setForm({ ...form, primaryButtonText: e.target.value })} />
                    </div>
                    <div className="sc-field">
                      <label className="sc-label">Primary Button URL</label>
                      <input className="sc-input" placeholder="e.g. /products" value={form.primaryButtonLink || ''} onChange={(e) => setForm({ ...form, primaryButtonLink: e.target.value })} />
                    </div>
                  </div>
                  <div className="sc-drawer-row-2">
                    <div className="sc-field">
                      <label className="sc-label">Secondary Button Text</label>
                      <input className="sc-input" placeholder="e.g. Explore Services" value={form.secondaryButtonText || ''} onChange={(e) => setForm({ ...form, secondaryButtonText: e.target.value })} />
                    </div>
                    <div className="sc-field">
                      <label className="sc-label">Secondary Button URL</label>
                      <input className="sc-input" placeholder="e.g. /services" value={form.secondaryButtonLink || ''} onChange={(e) => setForm({ ...form, secondaryButtonLink: e.target.value })} />
                    </div>
                  </div>
                </div>

                {/* Section 4: Display Configuration */}
                <div className="bm-form-section">
                  <h4 className="bm-form-section-title">Display Configuration</h4>
                  <div className="sc-drawer-row-2">
                    <div className="sc-field">
                      <label className="sc-label">Text Positioning</label>
                      <select className="sc-input" value={form.textAlignment} onChange={(e) => setForm({ ...form, textAlignment: e.target.value })}>
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </div>
                    <div className="sc-field">
                      <label className="sc-label">Display Order</label>
                      <input type="number" min={0} className="sc-input" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
                    </div>
                  </div>
                  <div className="sc-drawer-row-2">
                    <div className="sc-field">
                      <label className="sc-label">Carousel Duration (ms)</label>
                      <input type="number" min={2000} max={30000} step={500} className="sc-input" value={form.autoplayDuration} onChange={(e) => setForm({ ...form, autoplayDuration: e.target.value })} />
                    </div>
                    <div className="sc-field">
                      <label className="sc-label">Overlay Opacity</label>
                      <input type="number" min={0} max={1} step={0.05} className="sc-input" value={form.overlayOpacity} onChange={(e) => setForm({ ...form, overlayOpacity: e.target.value })} />
                    </div>
                  </div>
                  <div className="sc-drawer-row-2">
                    <div className="sc-field">
                      <label className="sc-label">Starts At</label>
                      <input type="datetime-local" className="sc-input" value={form.startsAt || ''} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
                    </div>
                    <div className="sc-field">
                      <label className="sc-label">Ends At</label>
                      <input type="datetime-local" className="sc-input" value={form.endsAt || ''} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
                    </div>
                  </div>
                  <label className="sc-toggle-row">
                    <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                    <span>{form.isActive ? 'Active (Display in carousel)' : 'Inactive (Hidden)'}</span>
                  </label>
                </div>

                {/* Guidelines inside drawer */}
                <details className="bm-guide-accordion">
                  <summary>
                    <span className="bm-guide-summary-left"><ImageIcon size={15} /><span>Upload &amp; Content Guidelines</span></span>
                    <ChevronDown size={15} className="bm-guide-chevron" />
                  </summary>
                  <div className="bm-guide-content">{renderGuidelinesGrid()}</div>
                </details>
              </div>

              <div className="sc-drawer-footer">
                <button type="button" className="sc-secondary-btn" onClick={() => setDrawerOpen(false)}>Cancel</button>
                <button type="submit" className="sc-add-btn" disabled={Boolean(uploadingField) || saving}>
                  {saving ? 'Saving…' : editing ? 'Update Banner' : 'Save Banner'}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Change Display Order Modal */}
      {orderTarget && (
        <div className="admin-modal-overlay hero-modal-overlay" onClick={() => setOrderTarget(null)}>
          <div className="admin-modal-card shop-cat-delete-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header hero-modal-header">
              <h3 className="admin-modal-title hero-modal-title">Change Display Order</h3>
              <button type="button" className="sc-icon-btn" onClick={() => setOrderTarget(null)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveOrderPosition}>
              <div className="admin-modal-body">
                <div className="sc-field">
                  <label className="sc-label">Position for &ldquo;{orderTarget.title}&rdquo; (1 – {pageCounts[orderTarget.page]})</label>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, pageCounts[orderTarget.page])}
                    className="sc-input"
                    value={orderInput}
                    onChange={(e) => setOrderInput(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="admin-modal-footer hero-modal-footer">
                <button type="button" className="sc-secondary-btn" onClick={() => setOrderTarget(null)}>Cancel</button>
                <button type="submit" className="sc-add-btn">Save Order</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="admin-modal-overlay hero-modal-overlay" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="admin-modal-card shop-cat-delete-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header hero-modal-header">
              <h3 className="admin-modal-title hero-modal-title">Delete Banner?</h3>
              <button type="button" className="sc-icon-btn" onClick={() => !deleting && setDeleteTarget(null)}><X size={18} /></button>
            </div>
            <div className="admin-modal-body">
              <p style={{ margin: 0, color: '#334155', fontSize: '.88rem', lineHeight: 1.5 }}>
                Are you sure you want to permanently delete <strong>{deleteTarget.title}</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="admin-modal-footer hero-modal-footer">
              <button type="button" className="sc-secondary-btn" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button
                type="button"
                className="sc-add-btn"
                style={{ backgroundColor: '#DC2626', borderColor: '#DC2626' }}
                disabled={deleting}
                onClick={confirmDelete}
              >
                {deleting ? 'Deleting…' : 'Delete Banner'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Eye,
  GripVertical,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  List,
  Plus,
  Power,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  useAdminPromotionalShowcase,
  usePromotionalShowcaseMutations,
} from '../../hooks/usePromotionalShowcase';
import {
  PromotionalBanner,
  PromotionalShowcaseSettings,
} from '../../services/promotionalShowcase.service';
import { uploadService } from '../../services/upload.service';
import { useUIStore } from '../../store/uiStore';
import { getUploadUrl } from '../../utils/image';
import fallbackBannerImg from '../../assets/categories/agri-era-natural-pest-repellent-bottle-clean.png';

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';
type ViewMode = 'grid' | 'list';

interface BannerFormState {
  bannerName: string;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
}

const formatDisplayDate = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const emptyForm = (nextOrder = 1): BannerFormState => ({
  bannerName: '',
  imageUrl: '',
  displayOrder: nextOrder,
  isActive: true,
});

const getBannerScheduleState = (banner: PromotionalBanner): { label: string; cls: string } => {
  if (!banner.isActive) return { label: 'Inactive', cls: 'inactive' };
  const now = Date.now();
  if (banner.startAt && new Date(banner.startAt).getTime() > now) {
    return { label: 'Scheduled', cls: 'scheduled' };
  }
  if (banner.endAt && new Date(banner.endAt).getTime() < now) {
    return { label: 'Expired', cls: 'inactive' };
  }
  return { label: 'Active', cls: 'active' };
};

export const PromotionalShowcaseManager: React.FC = () => {
  const { data, isLoading, isError, refetch } = useAdminPromotionalShowcase();
  const { createBanner, updateBanner, deleteBanner, reorderBanners, updateSettings } =
    usePromotionalShowcaseMutations();
  const { addToast } = useUIStore();

  const desktopInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Drawer state (Add / Edit Banner)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BannerFormState>(emptyForm(1));
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingDesktop, setUploadingDesktop] = useState(false);

  // Preview, Delete & Settings Modals
  const [previewBanner, setPreviewBanner] = useState<PromotionalBanner | null>(null);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [deleteTarget, setDeleteTarget] = useState<PromotionalBanner | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState<PromotionalShowcaseSettings>({
    id: 'default',
    isVisible: true,
    heading: 'Discover AgriEra',
    subtitle: 'Find your farm essentials',
    exploreAllText: 'Explore All',
    exploreAllUrl: '/products',
    autoSlideEnabled: true,
    autoSlideInterval: 5000,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Drag reorder
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const banners = useMemo(
    () => (data?.banners || []).slice().sort((a, b) => (a.displayOrder ?? 1) - (b.displayOrder ?? 1)),
    [data?.banners]
  );

  const counts = useMemo(
    () => ({
      total: banners.length,
      active: banners.filter((b) => b.isActive).length,
      inactive: banners.filter((b) => !b.isActive).length,
    }),
    [banners]
  );

  const filteredBanners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return banners.filter((b) => {
      if (statusFilter === 'ACTIVE' && !b.isActive) return false;
      if (statusFilter === 'INACTIVE' && b.isActive) return false;
      if (!q) return true;
      return (
        b.bannerName.toLowerCase().includes(q) ||
        (b.altText || '').toLowerCase().includes(q) ||
        (b.resolvedRedirectUrl || '').toLowerCase().includes(q)
      );
    });
  }, [banners, search, statusFilter]);

  const canReorder = !search.trim() && statusFilter === 'ALL';

  const openAddDrawer = () => {
    const maxOrder = banners.reduce((m, b) => Math.max(m, b.displayOrder ?? 0), 0);
    setEditingId(null);
    setForm(emptyForm(maxOrder + 1));
    setFormError('');
    setDrawerOpen(true);
  };

  const openEditDrawer = (banner: PromotionalBanner) => {
    setEditingId(banner.id);
    setForm({
      bannerName: banner.bannerName,
      imageUrl: banner.imageUrl,
      displayOrder: Math.max(1, banner.displayOrder || 1),
      isActive: banner.isActive,
    });
    setFormError('');
    setDrawerOpen(true);
  };

  const openSettingsModal = () => {
    if (data?.settings) {
      setSettingsForm(data.settings);
    }
    setSettingsOpen(true);
  };

  const handleUploadFile = async (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setFormError('Invalid image format. Allowed: JPG, JPEG, PNG, WebP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setFormError('Image exceeds 5 MB limit.');
      return;
    }
    setFormError('');
    setUploadingDesktop(true);

    try {
      const res = await uploadService.uploadImage(file, 'promotional_showcase');
      if (!res.data?.url) throw new Error('Upload failed without image URL.');
      setForm((prev) => ({ ...prev, imageUrl: res.data!.url }));
      addToast({ type: 'success', message: 'Promotional image uploaded.' });
    } catch (err: any) {
      const msg = err?.message || 'Image upload failed.';
      setFormError(msg);
      addToast({ type: 'error', message: msg });
    } finally {
      setUploadingDesktop(false);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.bannerName.trim()) {
      setFormError('Banner Title is required.');
      return;
    }
    if (!form.imageUrl.trim()) {
      setFormError('Banner Image is required.');
      return;
    }

    const title = form.bannerName.trim();
    const payload = {
      bannerName: title,
      imageUrl: form.imageUrl.trim(),
      mobileImageUrl: null,
      redirectType: 'NONE' as const,
      redirectUrl: null,
      productId: null,
      categoryId: null,
      altText: title,
      displayOrder: Math.max(1, Number(form.displayOrder) || 1),
      isActive: form.isActive,
      startAt: null,
      endAt: null,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateBanner({ id: editingId, data: payload });
        addToast({ type: 'success', message: `"${payload.bannerName}" updated.` });
      } else {
        await createBanner(payload);
        addToast({ type: 'success', message: `"${payload.bannerName}" created.` });
      }
      setDrawerOpen(false);
    } catch (err: any) {
      const msg = err?.message || 'Failed to save promotional banner.';
      setFormError(msg);
      addToast({ type: 'error', message: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner: PromotionalBanner) => {
    try {
      await updateBanner({ id: banner.id, data: { isActive: !banner.isActive } });
      addToast({
        type: 'success',
        message: `"${banner.bannerName}" ${banner.isActive ? 'disabled' : 'enabled'}.`,
      });
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to update banner status.' });
    }
  };

  const handleMoveOrder = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= banners.length) return;
    const next = [...banners];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    try {
      await reorderBanners(next.map((b) => b.id));
      addToast({ type: 'success', message: 'Banner order updated.' });
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to reorder banners.' });
    }
  };

  const handleDropReorder = async (targetId: string) => {
    if (!draggedId || draggedId === targetId || !canReorder) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = banners.findIndex((b) => b.id === draggedId);
    const toIdx = banners.findIndex((b) => b.id === targetId);
    setDraggedId(null);
    setDragOverId(null);
    if (fromIdx < 0 || toIdx < 0) return;

    const next = [...banners];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    try {
      await reorderBanners(next.map((b) => b.id));
      addToast({ type: 'success', message: 'Banner order updated.' });
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to reorder banners.' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBanner(deleteTarget.id);
      addToast({ type: 'success', message: `"${deleteTarget.bannerName}" deleted.` });
      setDeleteTarget(null);
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to delete banner.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateSettings({
        isVisible: settingsForm.isVisible,
        heading: settingsForm.heading.trim() || 'Discover AgriEra',
        subtitle: settingsForm.subtitle.trim(),
        exploreAllText: settingsForm.exploreAllText.trim() || 'Explore All',
        exploreAllUrl: settingsForm.exploreAllUrl.trim() || '/products',
        autoSlideEnabled: settingsForm.autoSlideEnabled,
        autoSlideInterval: Math.max(2000, Math.min(30000, Number(settingsForm.autoSlideInterval) || 5000)),
      });
      addToast({ type: 'success', message: 'Promotional Showcase settings saved.' });
      setSettingsOpen(false);
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to save settings.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const getDestinationLabel = (b: PromotionalBanner) => {
    if (b.redirectType === 'PRODUCT') return b.product?.title ? `Product: ${b.product.title}` : 'Product';
    if (b.redirectType === 'CATEGORY') return b.category?.name ? `Category: ${b.category.name}` : 'Category';
    if (b.redirectType === 'CUSTOM_URL') return b.redirectUrl || 'Custom URL';
    return 'No Redirect';
  };

  return (
    <div className="sc-shell bm-shell">
      {/* 1. Page Header */}
      <div className="sc-header">
        <div>
          <h2 className="sc-title">Promotional Showcase</h2>
          <p className="sc-subtitle">
            Manage the homepage &ldquo;Discover AgriEra&rdquo; creative 1:1 promotional cards, schedule, and carousel settings.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="sc-secondary-btn" onClick={openSettingsModal}>
            <Settings size={15} /> Section Settings
          </button>
          <button type="button" className="sc-add-btn" onClick={openAddDrawer}>
            <Plus size={16} /> Add New Banner
          </button>
        </div>
      </div>

      {/* 2. Summary Cards */}
      <div className="sc-summary-grid">
        <div className="sc-summary-card">
          <div className="sc-summary-icon neutral"><Layers size={18} /></div>
          <div>
            <span className="sc-summary-label">Total Banners</span>
            <strong className="sc-summary-value">{counts.total}</strong>
          </div>
        </div>
        <div className="sc-summary-card">
          <div className="sc-summary-icon active"><CheckCircle2 size={18} /></div>
          <div>
            <span className="sc-summary-label">Active Banners</span>
            <strong className="sc-summary-value">{counts.active}</strong>
          </div>
        </div>
        <div className="sc-summary-card">
          <div className="sc-summary-icon inactive"><XCircle size={18} /></div>
          <div>
            <span className="sc-summary-label">Inactive Banners</span>
            <strong className="sc-summary-value">{counts.inactive}</strong>
          </div>
        </div>
      </div>

      {/* 3. Upload Guidelines Accordion (Collapsed by default) */}
      <details className="bm-guide-accordion">
        <summary>
          <span className="bm-guide-summary-left">
            <ImageIcon size={16} />
            <span>Promotional Card Image Guidelines (800 × 800 px • 1:1)</span>
          </span>
          <ChevronDown size={16} className="bm-guide-chevron" />
        </summary>
        <div className="bm-guide-content">
          <div className="bm-guide-grid">
            <div className="bm-guide-item">
              <strong>Recommended Dimensions</strong>
              <span>800 × 800 px (Square 1:1 ratio)</span>
            </div>
            <div className="bm-guide-item">
              <strong>Supported Formats</strong>
              <span>JPG, JPEG, PNG, or WebP (max 5 MB)</span>
            </div>
            <div className="bm-guide-item">
              <strong>Creative Content</strong>
              <span>Include product, heading, and CTA inside the uploaded image</span>
            </div>
            <div className="bm-guide-item">
              <strong>Carousel Behaviour</strong>
              <span>4 cards on desktop, 2–3 on tablet, swipe + auto-slide on mobile</span>
            </div>
          </div>
        </div>
      </details>

      {/* 4. Search & Filters Toolbar */}
      <div className="sc-toolbar">
        <div className="sc-search-wrap">
          <Search size={15} className="sc-search-icon" />
          <input
            type="text"
            className="sc-search-input"
            placeholder="Search by banner name, alt text, or destination..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search promotional banners"
          />
          {search && (
            <button
              type="button"
              className="sc-search-clear"
              title="Clear search"
              onClick={() => setSearch('')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="sc-toolbar-right">
          <div className="sc-filter-tabs" role="tablist" aria-label="Filter promotional banners">
            {(['ALL', 'ACTIVE', 'INACTIVE'] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={statusFilter === st}
                className={`sc-filter-tab ${statusFilter === st ? 'active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'ALL' ? 'All' : st === 'ACTIVE' ? 'Active' : 'Inactive'}
              </button>
            ))}
          </div>

          <div className="sc-view-toggle" role="group" aria-label="Switch layout">
            <button
              type="button"
              className={`sc-view-btn ${viewMode === 'list' ? 'active' : ''}`}
              title="List View"
              aria-label="List View"
              onClick={() => setViewMode('list')}
            >
              <List size={15} />
            </button>
            <button
              type="button"
              className={`sc-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
              title="Grid View"
              aria-label="Grid View"
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* 5. Content */}
      {isLoading ? (
        <div className="sc-skeleton-list">
          <div className="sc-skeleton-row" style={{ height: '160px' }} />
        </div>
      ) : isError ? (
        <div className="sc-empty-card">
          <ImageIcon size={28} />
          <p>Failed to load promotional banners.</p>
          <button type="button" className="sc-secondary-btn" onClick={() => refetch()}>
            Retry
          </button>
        </div>
      ) : filteredBanners.length === 0 ? (
        <div className="sc-empty-card">
          <ImageIcon size={28} />
          <p>No promotional banners yet. Click &ldquo;Add New Banner&rdquo; to upload your first 800 × 800 px card.</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="bm-cards-grid">
          {filteredBanners.map((banner) => {
            const statusMeta = getBannerScheduleState(banner);
            return (
              <article
                key={banner.id}
                className={`bm-card ${dragOverId === banner.id ? 'is-drag-over' : ''}`}
                draggable={canReorder}
                onDragStart={() => setDraggedId(banner.id)}
                onDragOver={(e) => {
                  if (!canReorder) return;
                  e.preventDefault();
                  setDragOverId(banner.id);
                }}
                onDragLeave={() => setDragOverId(null)}
                onDrop={() => void handleDropReorder(banner.id)}
              >
                <div className="bm-card-preview">
                  <div className="bm-card-top-bar">
                    <span className="bm-order-chip">
                      {canReorder && <GripVertical size={13} />}
                      Order {banner.displayOrder}
                    </span>
                    <span className={`sc-status-badge ${statusMeta.cls}`}>
                      {statusMeta.label}
                    </span>
                  </div>
                  <div className="bm-card-img-frame" style={{ aspectRatio: '1 / 1', maxHeight: '240px' }}>
                    <img
                      src={getUploadUrl(banner.imageUrl, fallbackBannerImg)}
                      alt={banner.altText}
                      onError={(e) => {
                        e.currentTarget.src = fallbackBannerImg;
                      }}
                    />
                  </div>
                </div>

                <div className="bm-card-body">
                  <div className="bm-card-meta">
                    <span className="bm-page-pill">{banner.redirectType}</span>
                    <span className="bm-eyebrow-text">{getDestinationLabel(banner)}</span>
                  </div>
                  <h3 className="bm-card-title">{banner.bannerName}</h3>
                  <p className="bm-card-desc">{banner.altText}</p>

                  <div className="bm-card-footer">
                    <div className="bm-card-stats">
                      <span>Order {banner.displayOrder}</span>
                      <span>·</span>
                      <span>{formatDisplayDate(banner.createdAt)}</span>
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
                        onClick={() => openEditDrawer(banner)}
                      >
                        <Edit3 size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        className="sc-secondary-btn"
                        onClick={() => void handleToggleActive(banner)}
                      >
                        <Power size={14} /> {banner.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        className="sc-icon-btn danger"
                        title="Delete"
                        onClick={() => setDeleteTarget(banner)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="sc-table-card">
          <div className="sc-table-scroll">
            <table className="sc-table">
              <thead>
                <tr>
                  <th style={{ width: '58px' }}>S.No</th>
                  <th style={{ width: '76px' }}>Image</th>
                  <th>Banner Title</th>
                  <th style={{ width: '130px' }}>Order</th>
                  <th style={{ width: '110px' }}>Status</th>
                  <th style={{ width: '120px' }}>Created</th>
                  <th style={{ width: '160px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBanners.map((banner, index) => {
                  const statusMeta = getBannerScheduleState(banner);
                  return (
                    <tr
                      key={banner.id}
                      draggable={canReorder}
                      onDragStart={() => setDraggedId(banner.id)}
                      onDragOver={(e) => {
                        if (!canReorder) return;
                        e.preventDefault();
                        setDragOverId(banner.id);
                      }}
                      onDragLeave={() => setDragOverId(null)}
                      onDrop={() => void handleDropReorder(banner.id)}
                      className={dragOverId === banner.id ? 'sc-row-drag-over' : ''}
                    >
                      <td>{index + 1}</td>
                      <td>
                        <div className="sc-thumb-box">
                          <img
                            src={getUploadUrl(banner.imageUrl, fallbackBannerImg)}
                            alt={banner.altText}
                            onError={(e) => {
                              e.currentTarget.src = fallbackBannerImg;
                            }}
                          />
                        </div>
                      </td>
                      <td>
                        <div className="sc-name-cell">{banner.bannerName}</div>
                      </td>
                      <td>
                        <div className="sc-order-cell">
                          {canReorder && <GripVertical size={14} className="sc-drag-handle" />}
                          <span className="sc-order-num">{banner.displayOrder}</span>
                          {canReorder && (
                            <span className="ps-order-arrows">
                              <button
                                type="button"
                                className="sc-icon-btn"
                                disabled={index === 0}
                                onClick={() => void handleMoveOrder(index, -1)}
                                title="Move Up"
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                type="button"
                                className="sc-icon-btn"
                                disabled={index === filteredBanners.length - 1}
                                onClick={() => void handleMoveOrder(index, 1)}
                                title="Move Down"
                              >
                                <ArrowDown size={12} />
                              </button>
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`sc-status-badge ${statusMeta.cls}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td>{formatDisplayDate(banner.createdAt)}</td>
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
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="sc-icon-btn"
                            title="Edit"
                            onClick={() => openEditDrawer(banner)}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className="sc-icon-btn"
                            title={banner.isActive ? 'Disable' : 'Enable'}
                            onClick={() => void handleToggleActive(banner)}
                          >
                            <Power size={14} />
                          </button>
                          <button
                            type="button"
                            className="sc-icon-btn danger"
                            title="Delete"
                            onClick={() => setDeleteTarget(banner)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Drawer */}
      {drawerOpen && (
        <div className="sc-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <aside className="sc-drawer bm-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="sc-drawer-header">
              <div>
                <h3>{editingId ? 'Edit Promotional Banner' : 'Add Promotional Banner'}</h3>
                <p>Recommended 800 × 800 px (1:1 square) • JPG, JPEG, PNG, WebP • Max 5 MB</p>
              </div>
              <button type="button" className="sc-icon-btn" onClick={() => setDrawerOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form className="sc-drawer-form" onSubmit={handleSaveBanner}>
              <div className="sc-drawer-body">
                {formError && <div className="sc-form-error">{formError}</div>}

                <div className="bm-form-section">
                  <h4 className="bm-form-section-title">Banner Details</h4>
                  <div className="sc-field">
                    <label className="sc-label">Banner Title *</label>
                    <input
                      type="text"
                      className="sc-input"
                      value={form.bannerName}
                      onChange={(e) => setForm({ ...form, bannerName: e.target.value })}
                      placeholder="e.g., Plant Nutrition – Fish Amino Acid"
                      required
                    />
                  </div>
                </div>

                <div className="bm-form-section">
                  <h4 className="bm-form-section-title">Banner Image (800 × 800 px • 1:1 Ratio)</h4>
                  <div className="sc-field">
                    <input
                      ref={desktopInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadFile(f);
                        e.target.value = '';
                      }}
                    />
                    {form.imageUrl ? (
                      <div className="ps-upload-preview">
                        <img src={getUploadUrl(form.imageUrl, fallbackBannerImg)} alt="Banner preview" />
                        <div className="ps-upload-actions">
                          <button
                            type="button"
                            className="sc-secondary-btn"
                            onClick={() => desktopInputRef.current?.click()}
                            disabled={uploadingDesktop}
                          >
                            <Upload size={14} /> {uploadingDesktop ? 'Uploading…' : 'Replace Image'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="shop-cat-dropzone" onClick={() => desktopInputRef.current?.click()}>
                        <Upload size={22} />
                        <span>{uploadingDesktop ? 'Uploading…' : 'Click to upload 1:1 promotional banner'}</span>
                        <small>JPG, JPEG, PNG, WebP • Max 5 MB</small>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bm-form-section">
                  <label className="sc-toggle-row">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    />
                    <span>{form.isActive ? 'Active (Visible on Homepage)' : 'Inactive (Hidden)'}</span>
                  </label>
                </div>
              </div>

              <div className="sc-drawer-footer">
                <button type="button" className="sc-secondary-btn" onClick={() => setDrawerOpen(false)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sc-add-btn"
                  disabled={saving || uploadingDesktop}
                >
                  {saving ? 'Saving…' : editingId ? 'Update Banner' : 'Save Banner'}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Preview Modal */}
      {previewBanner && (
        <div className="admin-modal-overlay hero-modal-overlay" onClick={() => setPreviewBanner(null)}>
          <div className="admin-modal-card shop-cat-delete-modal" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header hero-modal-header">
              <h3 className="admin-modal-title hero-modal-title">{previewBanner.bannerName}</h3>
              <button type="button" className="sc-icon-btn" onClick={() => setPreviewBanner(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div className="sc-filter-tabs" style={{ marginBottom: '0.85rem' }}>
                <button
                  type="button"
                  className={`sc-filter-tab ${previewMode === 'desktop' ? 'active' : ''}`}
                  onClick={() => setPreviewMode('desktop')}
                >
                  Desktop Image
                </button>
                <button
                  type="button"
                  className={`sc-filter-tab ${previewMode === 'mobile' ? 'active' : ''}`}
                  onClick={() => setPreviewMode('mobile')}
                >
                  Mobile Image
                </button>
              </div>
              <div className="ps-preview-square">
                <img
                  src={getUploadUrl(
                    previewMode === 'mobile' && previewBanner.mobileImageUrl
                      ? previewBanner.mobileImageUrl
                      : previewBanner.imageUrl,
                    fallbackBannerImg
                  )}
                  alt={previewBanner.altText}
                />
              </div>
              <div style={{ marginTop: '0.75rem', fontSize: '0.82rem', color: '#4A5B52' }}>
                <strong>Destination:</strong> {previewBanner.resolvedRedirectUrl || getDestinationLabel(previewBanner)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="admin-modal-overlay hero-modal-overlay" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="admin-modal-card shop-cat-delete-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header hero-modal-header">
              <h3 className="admin-modal-title hero-modal-title">Delete Promotional Banner?</h3>
              <button type="button" className="sc-icon-btn" onClick={() => !deleting && setDeleteTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p style={{ margin: 0, color: '#334155', fontSize: '.88rem', lineHeight: 1.5 }}>
                Are you sure you want to delete <strong>{deleteTarget.bannerName}</strong>? It will be removed from the
                Discover AgriEra homepage section immediately.
              </p>
            </div>
            <div className="admin-modal-footer hero-modal-footer">
              <button type="button" className="sc-secondary-btn" disabled={deleting} onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="sc-add-btn"
                style={{ backgroundColor: '#DC2626', borderColor: '#DC2626' }}
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
              >
                {deleting ? 'Deleting…' : 'Delete Banner'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section Settings Modal */}
      {settingsOpen && (
        <div className="admin-modal-overlay hero-modal-overlay" onClick={() => setSettingsOpen(false)}>
          <div className="admin-modal-card shop-cat-delete-modal" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header hero-modal-header">
              <h3 className="admin-modal-title hero-modal-title">Discover AgriEra Section Settings</h3>
              <button type="button" className="sc-icon-btn" onClick={() => setSettingsOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveSettings}>
              <div className="admin-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <label className="sc-toggle-row">
                  <input
                    type="checkbox"
                    checked={settingsForm.isVisible}
                    onChange={(e) => setSettingsForm({ ...settingsForm, isVisible: e.target.checked })}
                  />
                  <span>Show &ldquo;Discover AgriEra&rdquo; section on Homepage</span>
                </label>

                <div className="sc-field">
                  <label className="sc-label">Section Heading</label>
                  <input
                    type="text"
                    className="sc-input"
                    value={settingsForm.heading}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heading: e.target.value })}
                    required
                  />
                </div>

                <div className="sc-field">
                  <label className="sc-label">Section Subtitle</label>
                  <input
                    type="text"
                    className="sc-input"
                    value={settingsForm.subtitle}
                    onChange={(e) => setSettingsForm({ ...settingsForm, subtitle: e.target.value })}
                  />
                </div>

                <div className="sc-drawer-row-2">
                  <div className="sc-field">
                    <label className="sc-label">Explore All Button Text</label>
                    <input
                      type="text"
                      className="sc-input"
                      value={settingsForm.exploreAllText}
                      onChange={(e) => setSettingsForm({ ...settingsForm, exploreAllText: e.target.value })}
                      required
                    />
                  </div>
                  <div className="sc-field">
                    <label className="sc-label">Explore All Redirect URL</label>
                    <input
                      type="text"
                      className="sc-input"
                      value={settingsForm.exploreAllUrl}
                      onChange={(e) => setSettingsForm({ ...settingsForm, exploreAllUrl: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="sc-drawer-row-2">
                  <div className="sc-field">
                    <label className="sc-label">Auto-Slide</label>
                    <label className="sc-toggle-row">
                      <input
                        type="checkbox"
                        checked={settingsForm.autoSlideEnabled}
                        onChange={(e) => setSettingsForm({ ...settingsForm, autoSlideEnabled: e.target.checked })}
                      />
                      <span>Enable Auto-Slide</span>
                    </label>
                  </div>
                  <div className="sc-field">
                    <label className="sc-label">Auto-Slide Interval (seconds)</label>
                    <input
                      type="number"
                      min={2}
                      max={30}
                      className="sc-input"
                      value={Math.round((settingsForm.autoSlideInterval || 5000) / 1000)}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          autoSlideInterval: Math.max(2, Math.min(30, Number(e.target.value) || 5)) * 1000,
                        })
                      }
                    />
                  </div>
                </div>
              </div>
              <div className="admin-modal-footer hero-modal-footer">
                <button type="button" className="sc-secondary-btn" onClick={() => setSettingsOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="sc-add-btn" disabled={savingSettings}>
                  {savingSettings ? 'Saving…' : 'Save Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

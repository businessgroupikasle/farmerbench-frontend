import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FolderKanban,
  GripVertical,
  LayoutGrid,
  List,
  Loader2,
  MoreVertical,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { ShopCategory } from '@formerbench/shared';
import { useAdminShopCategories, useShopCategoryMutations } from '../../hooks/useShopCategories';
import { uploadService } from '../../services/upload.service';
import { getUploadUrl } from '../../utils/image';
import { useUIStore } from '../../store/uiStore';
import fallbackCategoryImg from '../../assets/categories/agri-era-natural-pest-repellent-bottle-clean.png';

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const isValidRedirectUrl = (value: string): boolean => {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';
type ViewMode = 'list' | 'grid';

interface CategoryFormState {
  name: string;
  imageUrl: string;
  redirectUrl: string;
  displayOrder: number;
  isActive: boolean;
}

const emptyForm = (displayOrder = 0): CategoryFormState => ({
  name: '',
  imageUrl: '',
  redirectUrl: '/products?category=',
  displayOrder,
  isActive: true,
});

export const ShopCategoryManager: React.FC = () => {
  const { addToast } = useUIStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    data: categories = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminShopCategories();

  const { createCategory, updateCategory, deleteCategory, reorderCategories } =
    useShopCategoryMutations();

  // Toolbar & View State
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Drag-and-Drop Reorder State
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Drawer Form State
  const [editing, setEditing] = useState<ShopCategory | null>(null);
  const [form, setForm] = useState<CategoryFormState>(emptyForm(1));
  const [formError, setFormError] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDropzoneOver, setIsDropzoneOver] = useState(false);

  // Preview & Delete Modal State
  const [previewItem, setPreviewItem] = useState<ShopCategory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ShopCategory | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Close action dropdown on outside click or Escape
  useEffect(() => {
    if (!openMenuId) return;
    const handleDocClick = () => setOpenMenuId(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('click', handleDocClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleDocClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    [categories]
  );

  const summary = useMemo(() => {
    const total = categories.length;
    const active = categories.filter((c) => c.isActive).length;
    return { total, active, inactive: total - active };
  }, [categories]);

  const filteredCategories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sortedCategories.filter((cat) => {
      if (statusFilter === 'ACTIVE' && !cat.isActive) return false;
      if (statusFilter === 'INACTIVE' && cat.isActive) return false;
      if (q && !cat.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sortedCategories, searchTerm, statusFilter]);

  const canDragReorder = !searchTerm.trim() && statusFilter === 'ALL';

  const openAddDrawer = () => {
    setEditing(null);
    setForm(emptyForm(categories.length + 1));
    setFormError('');
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (category: ShopCategory) => {
    setOpenMenuId(null);
    setEditing(category);
    setForm({
      name: category.name,
      imageUrl: category.imageUrl,
      redirectUrl: category.redirectUrl,
      displayOrder: category.displayOrder,
      isActive: category.isActive,
    });
    setFormError('');
    setIsDrawerOpen(true);
  };

  const handleImageUpload = async (file: File) => {
    setFormError('');
    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      const msg = 'Unsupported format. Please upload PNG, JPG, JPEG, or WebP.';
      setFormError(msg);
      addToast({ type: 'error', message: msg });
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const msg = 'Image size exceeds the 5 MB limit.';
      setFormError(msg);
      addToast({ type: 'error', message: msg });
      return;
    }

    setIsUploading(true);
    setUploadProgress(25);
    const progressTimer = window.setInterval(() => {
      setUploadProgress((prev) => (prev < 85 ? prev + 15 : prev));
    }, 180);

    try {
      const res = await uploadService.uploadImage(file, 'shop_by_categories');
      if (!res.data?.url || res.data.url.startsWith('blob:')) {
        throw new Error('Upload failed to return a permanent storage URL.');
      }
      setUploadProgress(100);
      setForm((prev) => ({ ...prev, imageUrl: res.data!.url }));
      addToast({ type: 'success', message: 'Category image uploaded.' });
    } catch (err: any) {
      const msg = err?.message || 'Failed to upload category image.';
      setFormError(msg);
      addToast({ type: 'error', message: msg });
    } finally {
      window.clearInterval(progressTimer);
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');

    const trimmedName = form.name.trim();
    const trimmedUrl = form.redirectUrl.trim();
    const trimmedImage = form.imageUrl.trim();

    if (!trimmedName) {
      setFormError('Category name is required.');
      return;
    }
    if (!trimmedImage || trimmedImage.startsWith('blob:')) {
      setFormError('Please upload a valid category image.');
      return;
    }
    if (!isValidRedirectUrl(trimmedUrl)) {
      setFormError('Redirect URL must be an internal path (e.g. /products?category=seeds) or a valid https:// URL.');
      return;
    }

    const payload = {
      name: trimmedName,
      imageUrl: trimmedImage,
      redirectUrl: trimmedUrl,
      displayOrder: Math.max(1, Math.floor(Number(form.displayOrder) || 1)),
      isActive: Boolean(form.isActive),
    };

    setIsSaving(true);
    try {
      if (editing) {
        await updateCategory({ id: editing.id, data: payload });
        addToast({ type: 'success', message: `"${trimmedName}" updated.` });
      } else {
        await createCategory(payload);
        addToast({ type: 'success', message: `"${trimmedName}" created.` });
      }
      setIsDrawerOpen(false);
    } catch (err: any) {
      const msg = err?.message || 'Failed to save shop category.';
      setFormError(msg);
      addToast({ type: 'error', message: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (category: ShopCategory) => {
    setOpenMenuId(null);
    try {
      await updateCategory({ id: category.id, data: { isActive: !category.isActive } });
      addToast({
        type: 'success',
        message: `"${category.name}" ${category.isActive ? 'disabled' : 'enabled'}.`,
      });
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to update status.' });
    }
  };

  const handleCopyUrl = async (category: ShopCategory) => {
    setOpenMenuId(null);
    try {
      await navigator.clipboard.writeText(category.redirectUrl);
      addToast({ type: 'success', message: `Copied "${category.redirectUrl}"` });
    } catch {
      addToast({ type: 'error', message: 'Unable to copy URL to clipboard.' });
    }
  };

  const handleDropReorder = async (targetId: string) => {
    if (!draggedId || draggedId === targetId || !canDragReorder) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }

    const fromIndex = sortedCategories.findIndex((c) => c.id === draggedId);
    const toIndex = sortedCategories.findIndex((c) => c.id === targetId);
    if (fromIndex < 0 || toIndex < 0) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }

    const next = [...sortedCategories];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);

    setDraggedId(null);
    setDragOverId(null);

    try {
      await reorderCategories(next.map((c) => c.id));
      addToast({ type: 'success', message: 'Category order updated.' });
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to reorder categories.' });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteCategory(deleteTarget.id);
      addToast({ type: 'success', message: `"${deleteTarget.name}" deleted.` });
      setDeleteTarget(null);
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to delete category.' });
    } finally {
      setIsDeleting(false);
    }
  };

  const renderActionDropdown = (cat: ShopCategory) => (
    <div className="sc-menu-wrap" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="sc-icon-btn"
        title="More actions"
        aria-label={`More actions for ${cat.name}`}
        aria-expanded={openMenuId === cat.id}
        onClick={() => setOpenMenuId((prev) => (prev === cat.id ? null : cat.id))}
      >
        <MoreVertical size={15} />
      </button>
      {openMenuId === cat.id && (
        <div className="sc-dropdown-menu" role="menu">
          {viewMode === 'grid' && (
            <>
              <button
                type="button"
                className="sc-dropdown-item"
                role="menuitem"
                onClick={() => {
                  setOpenMenuId(null);
                  setPreviewItem(cat);
                }}
              >
                <Eye size={14} /> Preview
              </button>
              <button
                type="button"
                className="sc-dropdown-item"
                role="menuitem"
                onClick={() => openEditDrawer(cat)}
              >
                <Edit3 size={14} /> Edit
              </button>
            </>
          )}
          <button
            type="button"
            className="sc-dropdown-item"
            role="menuitem"
            onClick={() => handleToggleActive(cat)}
          >
            <Power size={14} /> {cat.isActive ? 'Disable' : 'Enable'}
          </button>
          <button
            type="button"
            className="sc-dropdown-item"
            role="menuitem"
            onClick={() => handleCopyUrl(cat)}
          >
            <Copy size={14} /> Copy URL
          </button>
          <button
            type="button"
            className="sc-dropdown-item danger"
            role="menuitem"
            onClick={() => {
              setOpenMenuId(null);
              setDeleteTarget(cat);
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="sc-shell">
      {/* 1. Page Header */}
      <div className="sc-header">
        <div>
          <h2 className="sc-title">Shop Categories</h2>
          <p className="sc-subtitle">
            Manage homepage &ldquo;Shop by Categories&rdquo; cards, images, redirect URLs, and display order.
          </p>
        </div>
        <button type="button" className="sc-add-btn" onClick={openAddDrawer}>
          <Plus size={16} /> Add Category
        </button>
      </div>

      {/* 2. Summary Cards */}
      <div className="sc-summary-grid">
        <div className="sc-summary-card">
          <div className="sc-summary-icon neutral">
            <FolderKanban size={18} />
          </div>
          <div>
            <span className="sc-summary-label">Total Categories</span>
            <strong className="sc-summary-value">{summary.total}</strong>
          </div>
        </div>
        <div className="sc-summary-card">
          <div className="sc-summary-icon active">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <span className="sc-summary-label">Active Categories</span>
            <strong className="sc-summary-value">{summary.active}</strong>
          </div>
        </div>
        <div className="sc-summary-card">
          <div className="sc-summary-icon inactive">
            <XCircle size={18} />
          </div>
          <div>
            <span className="sc-summary-label">Inactive Categories</span>
            <strong className="sc-summary-value">{summary.inactive}</strong>
          </div>
        </div>
      </div>

      {/* 3. Search and Filter Toolbar */}
      <div className="sc-toolbar">
        <div className="sc-search-wrap">
          <Search size={15} className="sc-search-icon" />
          <input
            type="text"
            className="sc-search-input"
            placeholder="Search by category name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search shop categories"
          />
          {searchTerm && (
            <button
              type="button"
              className="sc-search-clear"
              title="Clear search"
              aria-label="Clear search"
              onClick={() => setSearchTerm('')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="sc-toolbar-right">
          <div className="sc-filter-tabs" role="tablist" aria-label="Filter categories by status">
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

          <div className="sc-view-toggle" role="group" aria-label="Switch view layout">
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

      {/* Content Area */}
      {isLoading ? (
        <div className="sc-skeleton-list" aria-label="Loading shop categories">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="sc-skeleton-row" />
          ))}
        </div>
      ) : isError ? (
        <div className="sc-empty-card">
          <FolderKanban size={28} />
          <p>{(error as Error)?.message || 'Unable to load shop categories.'}</p>
          <button type="button" className="sc-secondary-btn" onClick={() => refetch()}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : filteredCategories.length === 0 ? (
        <div className="sc-empty-card">
          <FolderKanban size={28} />
          <p>
            {categories.length === 0
              ? 'No shop categories yet. Click "Add Category" to create your first homepage category.'
              : 'No categories match your current search or filter.'}
          </p>
        </div>
      ) : viewMode === 'list' ? (
        /* 4. Professional Table View */
        <div className="sc-table-card">
          <div className="sc-table-scroll">
            <table className="sc-table">
              <thead>
                <tr>
                  <th style={{ width: '92px' }}>Order</th>
                  <th style={{ width: '80px' }}>Image</th>
                  <th>Category Name</th>
                  <th>Redirect URL</th>
                  <th style={{ width: '110px' }}>Status</th>
                  <th style={{ width: '132px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCategories.map((cat) => (
                  <tr
                    key={cat.id}
                    draggable={canDragReorder}
                    onDragStart={() => setDraggedId(cat.id)}
                    onDragOver={(e) => {
                      if (!canDragReorder) return;
                      e.preventDefault();
                      if (dragOverId !== cat.id) setDragOverId(cat.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === cat.id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      void handleDropReorder(cat.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={`${draggedId === cat.id ? 'is-dragging' : ''} ${dragOverId === cat.id ? 'is-drag-over' : ''}`}
                  >
                    <td>
                      <div className="sc-order-cell">
                        <span
                          className={`sc-drag-handle ${!canDragReorder ? 'disabled' : ''}`}
                          title={canDragReorder ? 'Drag to reorder' : 'Clear search/filter to drag reorder'}
                        >
                          <GripVertical size={15} />
                        </span>
                        <span className="sc-order-num">{cat.displayOrder}</span>
                      </div>
                    </td>
                    <td>
                      <div className="sc-thumb-56">
                        <img
                          src={getUploadUrl(cat.imageUrl, fallbackCategoryImg)}
                          alt={cat.name}
                          onError={(e) => {
                            e.currentTarget.src = fallbackCategoryImg;
                          }}
                        />
                      </div>
                    </td>
                    <td>
                      <span className="sc-cat-name">{cat.name}</span>
                    </td>
                    <td>
                      <span className="sc-cat-url" title={cat.redirectUrl}>
                        {cat.redirectUrl}
                      </span>
                    </td>
                    <td>
                      <span className={`sc-status-badge ${cat.isActive ? 'active' : 'inactive'}`}>
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="sc-row-actions">
                        <button
                          type="button"
                          className="sc-icon-btn"
                          title="Preview"
                          aria-label={`Preview ${cat.name}`}
                          onClick={() => setPreviewItem(cat)}
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          type="button"
                          className="sc-icon-btn"
                          title="Edit"
                          aria-label={`Edit ${cat.name}`}
                          onClick={() => openEditDrawer(cat)}
                        >
                          <Edit3 size={15} />
                        </button>
                        {renderActionDropdown(cat)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* 6. Grid View */
        <div className="sc-grid">
          {filteredCategories.map((cat) => (
            <article key={cat.id} className="sc-grid-card">
              <div className="sc-grid-card-top">
                <span className="sc-order-num">{cat.displayOrder}</span>
                <div className="sc-grid-top-right">
                  <span className={`sc-status-badge ${cat.isActive ? 'active' : 'inactive'}`}>
                    {cat.isActive ? 'Active' : 'Inactive'}
                  </span>
                  {renderActionDropdown(cat)}
                </div>
              </div>
              <div className="sc-grid-img-box">
                <img
                  src={getUploadUrl(cat.imageUrl, fallbackCategoryImg)}
                  alt={cat.name}
                  onError={(e) => {
                    e.currentTarget.src = fallbackCategoryImg;
                  }}
                />
              </div>
              <div className="sc-grid-card-body">
                <h3 className="sc-grid-card-title">{cat.name}</h3>
                <p className="sc-cat-url" title={cat.redirectUrl}>{cat.redirectUrl}</p>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* 7. Add / Edit Right-Side Drawer */}
      {isDrawerOpen && (
        <div className="sc-drawer-backdrop" onClick={() => setIsDrawerOpen(false)}>
          <aside
            className="sc-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit Shop Category' : 'Add Shop Category'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sc-drawer-header">
              <div>
                <h3>{editing ? 'Edit Shop Category' : 'Add Shop Category'}</h3>
                <p>Configure homepage category card details.</p>
              </div>
              <button
                type="button"
                className="sc-icon-btn"
                title="Close"
                aria-label="Close drawer"
                onClick={() => setIsDrawerOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="sc-drawer-form">
              <div className="sc-drawer-body">
                {formError && (
                  <div className="sc-form-error" role="alert">
                    {formError}
                  </div>
                )}

                <div className="sc-field">
                  <label className="sc-label" htmlFor="sc-name-input">Category Name *</label>
                  <input
                    id="sc-name-input"
                    required
                    maxLength={80}
                    className="sc-input"
                    placeholder="e.g. Organic Farming"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>

                <div className="sc-field">
                  <span className="sc-label">Category Image * (PNG, JPG, JPEG, WebP · Max 5 MB)</span>
                  <div
                    className={`sc-upload-zone ${isDropzoneOver ? 'is-over' : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDropzoneOver(true);
                    }}
                    onDragLeave={() => setIsDropzoneOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDropzoneOver(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) void handleImageUpload(file);
                    }}
                  >
                    {form.imageUrl ? (
                      <div className="sc-upload-preview-row">
                        <div className="sc-thumb-56" style={{ width: '72px', height: '72px' }}>
                          <img
                            src={getUploadUrl(form.imageUrl, fallbackCategoryImg)}
                            alt={form.name || 'Category preview'}
                            onError={(e) => {
                              e.currentTarget.src = fallbackCategoryImg;
                            }}
                          />
                        </div>
                        <div className="sc-upload-preview-actions">
                          <label className="sc-secondary-btn" style={{ cursor: 'pointer' }}>
                            <Upload size={14} /> Replace Image
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/png,image/jpeg,image/jpg,image/webp"
                              style={{ display: 'none' }}
                              onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])}
                            />
                          </label>
                          <button
                            type="button"
                            className="sc-secondary-btn danger"
                            onClick={() => setForm({ ...form, imageUrl: '' })}
                          >
                            <Trash2 size={14} /> Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="sc-dropzone-label">
                        <Upload size={22} />
                        <span>Drag &amp; drop image here, or click to browse</span>
                        <small>Recommended: 500 × 500 px square</small>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp"
                          style={{ display: 'none' }}
                          onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])}
                        />
                      </label>
                    )}

                    {isUploading && (
                      <div className="sc-upload-progress" aria-live="polite">
                        <div className="sc-progress-track">
                          <div className="sc-progress-fill" style={{ width: `${uploadProgress}%` }} />
                        </div>
                        <span><Loader2 size={13} className="spin" /> Uploading… {uploadProgress}%</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="sc-field">
                  <label className="sc-label" htmlFor="sc-url-input">Redirect URL *</label>
                  <input
                    id="sc-url-input"
                    required
                    className="sc-input"
                    placeholder="/products?category=organic-farming or https://..."
                    value={form.redirectUrl}
                    onChange={(e) => setForm({ ...form, redirectUrl: e.target.value })}
                  />
                </div>

                <div className="sc-drawer-row-2">
                  <div className="sc-field">
                    <label className="sc-label" htmlFor="sc-order-input">Display Order</label>
                    <input
                      id="sc-order-input"
                      type="number"
                      min={1}
                      max={9999}
                      className="sc-input"
                      value={form.displayOrder}
                      onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                    />
                  </div>
                  <div className="sc-field">
                    <span className="sc-label">Visibility</span>
                    <label className="sc-toggle-row">
                      <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                      />
                      <span>{form.isActive ? 'Active on Homepage' : 'Inactive (Hidden)'}</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="sc-drawer-footer">
                <button type="button" className="sc-secondary-btn" onClick={() => setIsDrawerOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="sc-add-btn" disabled={isUploading || isSaving}>
                  {isSaving ? (
                    <>
                      <Loader2 size={14} className="spin" /> Saving…
                    </>
                  ) : editing ? (
                    'Save Changes'
                  ) : (
                    'Save Category'
                  )}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div className="admin-modal-overlay hero-modal-overlay" onClick={() => setPreviewItem(null)}>
          <div className="admin-modal-card shop-cat-preview-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header hero-modal-header">
              <h3 className="admin-modal-title hero-modal-title">Homepage Card Preview</h3>
              <button
                type="button"
                className="sc-icon-btn"
                aria-label="Close preview"
                onClick={() => setPreviewItem(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="admin-modal-body shop-cat-preview-body">
              <div className="shop-cat-preview-card">
                <div className="shop-cat-preview-img">
                  <img
                    src={getUploadUrl(previewItem.imageUrl, fallbackCategoryImg)}
                    alt={previewItem.name}
                    onError={(e) => {
                      e.currentTarget.src = fallbackCategoryImg;
                    }}
                  />
                </div>
                <h4>{previewItem.name}</h4>
                <small>{previewItem.redirectUrl}</small>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="admin-modal-overlay hero-modal-overlay" onClick={() => !isDeleting && setDeleteTarget(null)}>
          <div className="admin-modal-card shop-cat-delete-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header hero-modal-header">
              <h3 className="admin-modal-title hero-modal-title">Delete Shop Category?</h3>
              <button
                type="button"
                className="sc-icon-btn"
                aria-label="Close delete dialog"
                onClick={() => !isDeleting && setDeleteTarget(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p style={{ margin: 0, color: '#334155', fontSize: '0.88rem', lineHeight: 1.5 }}>
                Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong> from Homepage Shop by Categories?
              </p>
            </div>
            <div className="admin-modal-footer hero-modal-footer">
              <button
                type="button"
                className="sc-secondary-btn"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="sc-add-btn"
                style={{ backgroundColor: '#DC2626', borderColor: '#DC2626' }}
                disabled={isDeleting}
                onClick={confirmDelete}
              >
                {isDeleting ? 'Deleting…' : 'Delete Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

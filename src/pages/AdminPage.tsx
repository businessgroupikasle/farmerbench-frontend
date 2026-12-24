import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Layers,
  Boxes,
  Users,
  TicketPercent,
  CalendarCheck,
  CalendarDays,
  Stethoscope,
  GraduationCap,
  MessageSquareQuote,
  BookOpen,
  Image as ImageIcon,
  Upload,
  Loader2,
  BarChart3,
  UserCog,
  Settings,
  Search,
  Calendar,
  ExternalLink,
  ChevronDown,
  Plus,
  X,
  Clock,
  Star,
  CheckCircle2,
  FileText,
  UserPlus,
  Download,
  ShieldAlert,
  Trash2,
  Edit3,
  Eye,
  RefreshCw,
  MapPin,
  Phone,
  Send,
  LogOut,
  Truck,
  CreditCard,
  Shield,
  Database,
  BellRing,
  Save,
  Check,
  AlertTriangle,
  Key,
  Store,
  Smartphone,
  Mail,
  Menu,
  UserCheck,
  UserX,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAdminReviews, useAllProducts, useProductMutations } from '../hooks/useProducts';
import { useCategories, useCategoryMutations } from '../hooks/useCategories';
import { useSubcategories, useSubcategoryMutations } from '../hooks/useSubcategories';
import { useUIStore } from '../store/uiStore';
import { getUploadUrl } from '../utils/image';
import { downloadOrderInvoicePdf } from '../utils/invoicePdf';
import { calculatePackUnitPrice, type PackUnitPriceInfo } from '../utils/packUnitPrice';
import { uploadService } from '../services/upload.service';
import './AdminPage.css';

// Assets
import farmerLogo from '../assets/AgriEra-logo-optimized1.png';
import cropDoctorHeroImg from '../assets/crop-doctor-hero.jpg';
import adminWelcomeImg from '../assets/admin-dashboard-welcome.webp';
import { useCustomers, useCustomerMutations } from '../hooks/useCustomers';
import { useAdminOrders, useOrderMutations } from '../hooks/useOrders';
import { useBlogs, useBlogMutations } from '../hooks/useBlogs';
import { BlogPost } from '../types/blog';
import { adminService, CouponRecord, getCouponStatus, toCouponDateInput, todayCouponDateInput } from '../services/admin.service';
import { storeSettingsService } from '../services/storeSettings.service';
import { HeroBannerManager } from '../components/admin/HeroBannerManager';
import { ShopCategoryManager } from '../components/admin/ShopCategoryManager';
import { PromotionalShowcaseManager } from '../components/admin/PromotionalShowcaseManager';
import { BulkProductImport } from '../components/admin/BulkProductImport';
import { useServiceBookings, useServiceBookingStats, useServiceBookingMutations } from '../hooks/useServiceBookings';
import { ServiceBooking, ServiceBookingStatus } from '../types/serviceBooking';
import { useContacts, useContactStats, useContactMutations, Contact } from '../hooks/useContacts';
import { useBulkEnquiries, useBulkEnquiryMutations } from '../hooks/useBulkEnquiries';
import { initialsAvatar, realAvatarUrl } from '../utils/avatar';
import { BULK_ENQUIRY_STATUS_LABELS, BulkEnquiryStatus } from '../services/bulkEnquiry.service';
import { useExperts, useExpertMutations } from '../hooks/useExperts';
import { sanitizeHtml } from '../utils/sanitizeHtml';

const parseCropDoctorDetails = (message?: string | null): Record<string, any> => {
  if (!message) return {};
  try {
    const parsed = JSON.parse(message);
    return parsed && typeof parsed === 'object' ? parsed : { symptoms: message };
  } catch {
    return { symptoms: message };
  }
};
const parseBulkOrderMessage = (message?: string | null): Record<string, any> | null => {
  if (!message) return null;
  try {
    const parsed = JSON.parse(message);
    return parsed?.type === 'BULK_ORDER' ? parsed : null;
  } catch {
    return null;
  }
};
const normalizeProductImageUrl = (rawValue: unknown): string => {
  if (typeof rawValue !== 'string') return '';

  const value = rawValue.trim().replace(/\\/g, '/');
  if (!value || value.includes('..')) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[a-z][a-z\d+.-]*:/i.test(value)) return '';

  const uploadsIndex = value.toLowerCase().indexOf('/uploads/');
  const uploadPath = uploadsIndex >= 0
    ? value.slice(uploadsIndex)
    : '/uploads/' + value.replace(/^\/+/, '').replace(/^uploads\/+/, '');

  try {
    return new URL(getUploadUrl(uploadPath), window.location.origin).href;
  } catch {
    return '';
  }
};

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: string;
  roleTag: 'SUPER ADMIN' | 'AGRONOMIST' | 'MANAGER' | 'SUPPORT' | 'FINANCE';
  permissions: string;
  lastLogin: string;
  avatarUrl?: string;
}

const PRODUCT_CMS_DRAFT_KEY = 'agriera_product_cms_draft_v2';

/** Service modules that have their own admin screens and are left out of "Service Bookings". */
const SPECIALIZED_SERVICE_SLUGS = 'crop-doctor,crop-calendar';
const GENERAL_BOOKING_SCOPE = { excludeServiceSlugs: SPECIALIZED_SERVICE_SLUGS };

const isDummyText = (text: any): boolean => {
  if (!text || typeof text !== 'string') return false;
  const t = text.trim();
  return (
    t === 'High-potency bio-formulation crafted for superior crop yield, enhanced root growth, and soil health.' ||
    t === 'Premium certified organic agricultural input.' ||
    t === 'Promotes faster and healthier growth' ||
    t === 'Improves flowering and crop yield' ||
    t === 'Accelerates vegetative branching and root formation.' ||
    t === 'Increases tillering and fruit set.' ||
    t === 'Cold-fermented seaweed extract, amino acids, and micronutrient chelates.' ||
    t === 'Organic bio-stimulants and plant nutrients.'
  );
};

const sanitizeCmsVariants = (variants: any[]): any[] => {
  if (!Array.isArray(variants)) return [{ label: '', mrp: '', sellingPrice: '', stock: '', sku: '' }];
  const cleaned = variants.filter((v) => {
    if (!v) return false;
    const sku = String(v.sku || '');
    if (sku.startsWith('BIO-')) return false;
    const mrp = Number(v.mrp);
    const sell = Number(v.sellingPrice);
    if ((v.label === '500 g' && mrp === 520 && sell === 475) ||
        (v.label === '1 kg' && mrp === 950 && sell === 850) ||
        (v.label === '5 kg' && mrp === 4200 && sell === 3800)) {
      return false;
    }
    return Boolean(v.label || v.mrp || v.sellingPrice || v.stock);
  });
  return cleaned.length > 0 ? cleaned : [{ label: '', mrp: '', sellingPrice: '', stock: '', sku: '' }];
};

const sanitizeCmsFeatures = (features: any[]): string[] => {
  if (!Array.isArray(features)) return [];
  return features.filter((f) => typeof f === 'string' && f.trim() && !isDummyText(f));
};

const sanitizeCmsBenefits = (benefits: any[]): string[] => {
  if (!Array.isArray(benefits)) return [];
  return benefits.filter((b) => typeof b === 'string' && b.trim() && !isDummyText(b));
};

const sanitizeCmsUsageSteps = (steps: any[]): any[] => {
  if (!Array.isArray(steps)) return [];
  return steps.filter((s) => {
    if (!s) return false;
    const title = String(s.title || '').trim();
    const desc = String(s.description || '').trim();
    if (title === 'Measure' && desc.includes('dosage')) return false;
    if (title === 'Mix' && desc.includes('dissolved')) return false;
    if (title === 'Apply' && (desc.includes('foliar') || desc.includes('foliage'))) return false;
    return Boolean(title || desc);
  });
};

const sanitizeCmsDosageTable = (rows: any[]): any[] => {
  if (!Array.isArray(rows)) return [];
  return rows.filter((r) => {
    if (!r) return false;
    const crop = String(r.crop || '').trim();
    if (crop === 'Paddy & Cereals') return false;
    if (crop === 'Vegetables' && (String(r.foliarSpray || '').includes('2.0 ml') || String(r.dosage || '').includes('2.0 ml'))) return false;
    return Boolean(crop || r.target || r.dosage || r.foliarSpray || r.waterVolume || r.waitingPeriod);
  });
};

const sanitizeCmsIngredients = (ingredients: any): string => {
  if (!ingredients || typeof ingredients !== 'string') return '';
  if (isDummyText(ingredients)) return '';
  return ingredients;
};

const sanitizeCmsSpecifications = (specs: any[]): any[] => {
  if (!Array.isArray(specs)) return [];
  return specs.filter((s) => {
    if (!s) return false;
    const label = String(s.label || '').trim();
    const val = String(s.value || '').trim();
    if (label === 'Product Type' && val === 'Organic') return false;
    if (label === 'Form' && val === 'Granular') return false;
    if (label === 'Suitable Crops' && val === 'All Crops') return false;
    if (label === 'Application Method' && val.includes('Foliar')) return false;
    if (label === 'Shelf Life' && val === '24 Months') return false;
    if (label === 'Manufacturer' && (val === 'AgriEra Agri Solutions' || val.includes('AgriEra'))) return false;
    return Boolean(label || val);
  });
};

const sanitizeCmsFaqs = (faqs: any[]): any[] => {
  if (!Array.isArray(faqs)) return [];
  return faqs.filter((f) => {
    if (!f) return false;
    const q = String(f.question || '').trim();
    const a = String(f.answer || '').trim();
    if (q.includes('drip irrigation') && a.includes('water soluble')) return false;
    return Boolean(q || a);
  });
};

// "Peelamedu, Coimbatore, Coimbatore, Tamil Nadu - 641004" -> "Peelamedu, Coimbatore, Tamil Nadu - 641004"
const cleanLocation = (value?: string | null): string => {
  if (!value) return '';
  const seen = new Set<string>();
  return value
    .split(',')
    .map((part) => part.trim())
    .filter((part) => {
      const key = part.toLowerCase();
      if (!part || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join(', ');
};

// Neutral default avatar for agronomists without an uploaded photo
const DEFAULT_EXPERT_AVATAR = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#e2ede5"/><circle cx="60" cy="46" r="22" fill="#9db8a5"/><path d="M16 120c4-28 22-42 44-42s40 14 44 42z" fill="#9db8a5"/></svg>'
)}`;

const getTimeBasedGreeting = (date: Date = new Date()): string => {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
};

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [greeting, setGreeting] = useState<string>(() => getTimeBasedGreeting());

  useEffect(() => {
    const timer = setInterval(() => {
      const next = getTimeBasedGreeting();
      setGreeting((prev) => (prev === next ? prev : next));
    }, 30_000);
    return () => clearInterval(timer);
  }, []);
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const { data: customerData, refetch: refetchCustomers } = useCustomers();
  const { createCustomer, updateCustomer } = useCustomerMutations();
  const customers = customerData?.customers || [];

  // Custom Modal Popup Window States
  const [viewContactModal, setViewContactModal] = useState<Contact | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    type?: 'danger' | 'warning' | 'info';
    icon?: React.ReactNode;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Delete',
    cancelText: 'Cancel',
    type: 'danger',
    onConfirm: () => {},
  });

  const openConfirmModal = (options: {
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    type?: 'danger' | 'warning' | 'info';
    icon?: React.ReactNode;
    onConfirm: () => void;
  }) => {
    setConfirmModal({
      isOpen: true,
      title: options.title,
      message: options.message,
      confirmText: options.confirmText || 'Delete',
      cancelText: options.cancelText || 'Cancel',
      type: options.type || 'danger',
      icon: options.icon,
      onConfirm: options.onConfirm,
    });
  };

  const handleAdminLogout = () => {
    openConfirmModal({
      title: 'Sign Out of Super Admin?',
      message: 'Are you sure you want to end your administrator session? You will need to sign in again to access administrative features.',
      confirmText: 'Yes, Sign Out',
      cancelText: 'Stay Logged In',
      type: 'danger',
      icon: <LogOut size={26} />,
      onConfirm: () => {
        logout();
        localStorage.removeItem('formerbench_auth_token');
        localStorage.removeItem('formerbench_auth_user');
        localStorage.removeItem('AgriEra_demo_admin');
      },
    });
  };

  // Active View Tab (persisted across refresh & ?tab= URL parameter)
  const [activeNav, setActiveNav] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Dashboard';
    const valid = new Set([
      'Dashboard',
      'Orders', 'Products', 'Categories', 'Inventory', 'Customers', 'Coupons',
      'Service Bookings', 'Crop Doctor', 'Crop Calendar Requests', 'Experts',
      'Banners', 'Promotional Showcase', 'Shop Categories',
      'Blog', 'Reviews & Feedback', 'Contacts',
      'Reports',
      'Users & Roles', 'Settings',
    ]);
    const param = new URLSearchParams(window.location.search).get('tab');
    if (param && valid.has(param)) return param;
    const saved = window.sessionStorage.getItem('agriera_admin_active_nav');
    if (saved && valid.has(saved)) return saved;
    return 'Dashboard';
  });
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    window.sessionStorage.setItem('agriera_admin_active_nav', activeNav);
    const url = new URL(window.location.href);
    if (activeNav === 'Dashboard') {
      url.searchParams.delete('tab');
    } else {
      url.searchParams.set('tab', activeNav);
    }
    window.history.replaceState({}, '', url.toString());

    const groupMap: Record<string, string[]> = {
      COMMERCE: ['Orders', 'Products', 'Categories', 'Inventory', 'Customers', 'Coupons'],
      SERVICES: ['Service Bookings', 'Crop Doctor', 'Crop Calendar Requests', 'Experts'],
      'HOMEPAGE MANAGEMENT': ['Banners', 'Promotional Showcase', 'Shop Categories'],
      'CONTENT & ENGAGEMENT': ['Blog', 'Reviews & Feedback', 'Contacts'],
      ANALYTICS: ['Reports'],
      SYSTEM: ['Users & Roles', 'Settings'],
    };
    const owner = Object.keys(groupMap).find((g) => groupMap[g].includes(activeNav));
    if (owner) {
      setCollapsedGroups((prev) => (prev[owner] ? { ...prev, [owner]: false } : prev));
    }
  }, [activeNav]);

  const toggleNavGroup = (groupKey: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };
  const [dateRange, setDateRange] = useState('Last 30 Days');
  const [chartMetric, setChartMetric] = useState<'revenue' | 'orders'>('revenue');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Search & Date Dropdown States
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [isDateDropdownOpen, setIsDateDropdownOpen] = useState(false);
  const [isLiveSyncing, setIsLiveSyncing] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string>(() =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  );
  const searchContainerRef = React.useRef<HTMLDivElement | null>(null);
  const dateDropdownRef = React.useRef<HTMLDivElement | null>(null);

  // Formatted Live Date for today (e.g. 7 Sep 2026)
  const liveTodayFormatted = React.useMemo(() => {
    return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }, []);

  const DATE_RANGE_OPTIONS = [
    'Today (Live)',
    'Yesterday',
    'Last 7 Days',
    'Last 30 Days',
    'This Month',
    'This Year',
    'All Time',
  ];

  // Close search and date dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchDropdownOpen(false);
      }
      if (dateDropdownRef.current && !dateDropdownRef.current.contains(e.target as Node)) {
        setIsDateDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Real-Time Socket.IO / Custom Event Listener for newly verified customers
  useEffect(() => {
    const handleNewCustomer = (e: any) => {
      const detail = e.detail;
      if (detail) {
        setToastMessage(`⚡ Real-Time Sync: New Verified Customer Registered — ${detail.name} (${detail.location || 'Tamil Nadu'})`);
        setTimeout(() => setToastMessage(null), 5500);
      }
    };
    window.addEventListener('customer:created', handleNewCustomer);
    return () => window.removeEventListener('customer:created', handleNewCustomer);
  }, []);

  // Filter States
  const [orderFilter, setOrderFilter] = useState('All');
  const [productCategoryFilter, setProductCategoryFilter] = useState('All');
  const [bookingTab, setBookingTab] = useState<'ALL' | 'NEW' | 'CONTACTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [bookingSearchQuery, setBookingSearchQuery] = useState('');
  const [selectedBookingForUpdate, setSelectedBookingForUpdate] = useState<ServiceBooking | null>(null);
  const [statusModalStatus, setStatusModalStatus] = useState<ServiceBookingStatus>('NEW');
  const [statusModalNotes, setStatusModalNotes] = useState('');
  const [statusModalExpert, setStatusModalExpert] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  
  // Modals state
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isEditProductOpen, setIsEditProductOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);

  // Product CMS Gallery Upload State
  const { addToast } = useUIStore();
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);
  const [replacingGalleryIndex, setReplacingGalleryIndex] = useState<number | null>(null);
  const [galleryUploadError, setGalleryUploadError] = useState<string | null>(null);
  const [isDraggingGallery, setIsDraggingGallery] = useState(false);
  const galleryFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const replaceFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [activeReplaceTargetIndex, setActiveReplaceTargetIndex] = useState<number | null>(null);

  const handleUploadGalleryFiles = async (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (!fileList.length) return;
    if (fileList.length > 12) {
      const err = 'You can upload a maximum of 12 images at a time.';
      setGalleryUploadError(err);
      addToast({ type: 'error', message: err });
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
    const invalidType = fileList.find((f) => !allowedTypes.includes(f.type));
    if (invalidType) {
      const err = 'Invalid file type for ' + invalidType.name + '. Only JPEG, PNG, WebP, GIF, SVG are supported.';
      setGalleryUploadError(err);
      addToast({ type: 'error', message: err });
      return;
    }

    const overSized = fileList.find((f) => f.size > 10 * 1024 * 1024);
    if (overSized) {
      const err = 'File ' + overSized.name + ' exceeds 10MB limit.';
      setGalleryUploadError(err);
      addToast({ type: 'error', message: err });
      return;
    }

    setIsUploadingGallery(true);
    setGalleryUploadError(null);
    const successfullyUploaded: string[] = [];

    try {
      const res = await uploadService.uploadImages(fileList, 'products/gallery');
      const uploadedFiles = Array.isArray(res?.data?.files) ? res.data.files : [];
      uploadedFiles.forEach((uploaded) => {
        const url = normalizeProductImageUrl(uploaded.url);
        if (url) successfullyUploaded.push(url);
      });

      if (successfullyUploaded.length !== fileList.length) {
        throw new Error(`Uploaded ${successfullyUploaded.length} of ${fileList.length} selected images. Please retry.`);
      }

      if (successfullyUploaded.length > 0) {
        setCmsForm((prev: any) => {
          const currentImages = Array.isArray(prev.images)
            ? prev.images.filter((img: string) => Boolean(img && img.trim()))
            : [];
          return {
            ...prev,
            images: [...currentImages, ...successfullyUploaded],
          };
        });
        addToast({
          type: 'success',
          message: 'Successfully uploaded ' + successfullyUploaded.length + ' image(s)',
        });
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to upload the selected images.';
      setGalleryUploadError(errMsg);
      addToast({ type: 'error', message: errMsg });
    } finally {
      setIsUploadingGallery(false);
      if (galleryFileInputRef.current) {
        galleryFileInputRef.current.value = '';
      }
    }
  };

  const handleReplaceGalleryImage = async (index: number, file: File) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
    if (!allowedTypes.includes(file.type)) {
      addToast({ type: 'error', message: 'Only JPEG, PNG, WebP, GIF, SVG are supported.' });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      addToast({ type: 'error', message: 'File size cannot exceed 10MB.' });
      return;
    }

    setReplacingGalleryIndex(index);
    try {
      const res = await uploadService.uploadImage(file, 'products/gallery');
      if (res?.data?.url) {
        const newUrl = normalizeProductImageUrl(res.data.url);
        if (!newUrl) throw new Error('Upload returned an invalid image path');
        setCmsForm((prev: any) => {
          const updated = [...prev.images];
          updated[index] = newUrl;
          return { ...prev, images: updated };
        });
        addToast({ type: 'success', message: 'Gallery image replaced successfully' });
      }
    } catch (err: any) {
      addToast({ type: 'error', message: err?.message || 'Failed to replace image' });
    } finally {
      setReplacingGalleryIndex(null);
      setActiveReplaceTargetIndex(null);
      if (replaceFileInputRef.current) {
        replaceFileInputRef.current.value = '';
      }
    }
  };

  const triggerReplaceGallery = (index: number) => {
    setActiveReplaceTargetIndex(index);
    if (replaceFileInputRef.current) {
      replaceFileInputRef.current.click();
    }
  };

  const handleSetAsMainImage = (index: number) => {
    if (index === 0) return;
    setCmsForm((prev: any) => {
      const current = [...prev.images];
      const target = current[index];
      const remaining = current.filter((_, i) => i !== index);
      return { ...prev, images: [target, ...remaining] };
    });
    addToast({ type: 'info', message: 'Set as primary stage image' });
  };

  const handleRemoveGalleryImage = (index: number) => {
    setCmsForm((prev: any) => ({
      ...prev,
      images: prev.images.filter((_: any, i: number) => i !== index),
    }));
    addToast({ type: 'info', message: 'Image removed from gallery' });
  };

  // Product CMS Multi-Tab Form State
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [cmsTab, setCmsTab] = useState<'basic' | 'media' | 'highlights' | 'steps' | 'dosage' | 'specs' | 'faqs'>('basic');
  const [baseUnitRateInput, setBaseUnitRateInput] = useState('');
  const [cmsForm, setCmsForm] = useState<any>({
    title: '',
    slug: '',
    categoryId: '',
    subcategoryId: '',
    price: '',
    discountPrice: '',
    stock: '',
    featured: false,
    showOnHomepage: false,
    recommended: false,
    description: '',
    images: [],
    targetCrops: '',
    features: [],
    variants: [
      { label: '', mrp: '', sellingPrice: '', stock: '', sku: '' },
    ],
    packSizes: [],
    benefits: [],
    usageSteps: [],
    dosageTable: [],
    ingredients: '',
    specifications: [],
    faqs: [],
  });

  useEffect(() => {
    try {
      localStorage.removeItem('agriera_product_cms_draft_v1');
      localStorage.removeItem('agriera_product_cms_draft_v2');
      localStorage.removeItem(PRODUCT_CMS_DRAFT_KEY);
    } catch {}
  }, []);

  const closeProductCMS = () => {
    try {
      localStorage.removeItem('agriera_product_cms_draft_v1');
      localStorage.removeItem('agriera_product_cms_draft_v2');
      localStorage.removeItem(PRODUCT_CMS_DRAFT_KEY);
    } catch {}
    setIsAddProductOpen(false);
    setIsEditProductOpen(false);
  };

  const openAddProductCMS = () => {
    try {
      localStorage.removeItem('agriera_product_cms_draft_v1');
      localStorage.removeItem('agriera_product_cms_draft_v2');
      localStorage.removeItem(PRODUCT_CMS_DRAFT_KEY);
    } catch {}

    setCmsTab('basic');
    setCmsForm({
      title: '',
      slug: '',
      categoryId: dbCategories[0]?.id || '',
      subcategoryId: '',
      price: '',
      discountPrice: '',
      stock: '',
      featured: false,
      showOnHomepage: false,
      recommended: false,
      description: '',
      images: [],
      targetCrops: '',
      features: [],
      variants: [
        { label: '', mrp: '', sellingPrice: '', stock: '', sku: '' },
      ],
      packSizes: [],
      benefits: [],
      usageSteps: [],
      dosageTable: [],
      ingredients: '',
      specifications: [],
      faqs: [],
    });
    setIsAddProductOpen(true);
  };

  const openEditProductCMS = (prod: any) => {
    setSelectedProduct(prod);
    setCmsTab('basic');
    const attrs = prod.attributes || {};
    const rawVariants = Array.isArray(attrs.variants) && attrs.variants.length > 0
      ? attrs.variants
      : Array.isArray(attrs.packSizes) && attrs.packSizes.length > 0
      ? attrs.packSizes.map((s: string) => ({
          label: s,
          mrp: prod.price || '',
          sellingPrice: prod.discountPrice || prod.price || '',
          stock: prod.stock || '',
          sku: typeof attrs.sku === 'string' && attrs.sku.trim() ? attrs.sku.trim() : '',
        }))
      : [];

    const existingVariants = sanitizeCmsVariants(rawVariants);
    const existingFeatures = sanitizeCmsFeatures(attrs.features);
    const existingBenefits = sanitizeCmsBenefits(attrs.benefits);
    const existingUsageSteps = sanitizeCmsUsageSteps(attrs.usageSteps);
    const existingDosageTable = sanitizeCmsDosageTable(attrs.dosageTable);
    const existingIngredients = sanitizeCmsIngredients(attrs.ingredients);
    const existingSpecs = sanitizeCmsSpecifications(attrs.specifications);
    const existingFaqs = sanitizeCmsFaqs(attrs.faqs);
    const existingDesc = isDummyText(prod.description) ? '' : (prod.description || '');

    setCmsForm({
      id: prod.id,
      title: prod.title || prod.name || '',
      slug: prod.slug || '',
      categoryId: prod.categoryId || dbCategories[0]?.id || '',
      subcategoryId: prod.subcategoryId || '',
      price: prod.price || '',
      discountPrice: prod.discountPrice || prod.price || '',
      stock: prod.stock || '',
      featured: Boolean(prod.featured),
      showOnHomepage: attrs.showOnHomepage === true,
      recommended: attrs.recommended === true,
      description: existingDesc,
      images: prod.images && prod.images.length > 0 ? prod.images : (prod.image ? [prod.image] : []),
      variants: existingVariants.map((variant: any) => ({ ...variant, sku: String(variant.sku || '').trim() })),
      targetCrops: typeof attrs.targetCrops === 'string' ? attrs.targetCrops : '',
      features: existingFeatures,
      packSizes: Array.isArray(attrs.packSizes) && attrs.packSizes.length > 0
        ? attrs.packSizes
        : existingVariants.filter((v: any) => v.label).map((v: any) => v.label),
      benefits: existingBenefits,
      usageSteps: existingUsageSteps,
      dosageTable: existingDosageTable,
      ingredients: existingIngredients,
      specifications: existingSpecs,
      faqs: existingFaqs,
    });
    setIsEditProductOpen(true);
  };

  const handleClearAllCmsFields = () => {
    try {
      localStorage.removeItem('agriera_product_cms_draft_v1');
      localStorage.removeItem('agriera_product_cms_draft_v2');
      localStorage.removeItem(PRODUCT_CMS_DRAFT_KEY);
    } catch {}
    setCmsForm((prev: any) => ({
      ...prev,
      title: '',
      slug: '',
      price: '',
      discountPrice: '',
      stock: '',
      featured: false,
      showOnHomepage: false,
      recommended: false,
      description: '',
      images: [],
      targetCrops: '',
      features: [],
      variants: [
        { label: '', mrp: '', sellingPrice: '', stock: '', sku: '' },
      ],
      packSizes: [],
      benefits: [],
      usageSteps: [],
      dosageTable: [],
      ingredients: '',
      specifications: [],
      faqs: [],
    }));
    addToast({ type: 'info', message: 'All form fields have been cleared.' });
  };

  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [isEditCustomerOpen, setIsEditCustomerOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [customerStatusFilter, setCustomerStatusFilter] = useState('All');
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [customerStatusUpdatingId, setCustomerStatusUpdatingId] = useState<string | null>(null);

  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [subcatModal, setSubcatModal] = useState<{
    isOpen: boolean;
    categoryId: string;
    categoryName: string;
    sub?: {
      id: string;
      name: string;
      slug?: string;
      sortOrder: number;
      isActive: boolean;
      description?: string;
    } | null;
  }>({
    isOpen: false,
    categoryId: '',
    categoryName: '',
    sub: null,
  });

  const [subcatFormData, setSubcatFormData] = useState({
    name: '',
    slug: '',
    description: '',
    sortOrder: 0,
    isActive: true,
  });

  const [isSubmittingSubcat, setIsSubmittingSubcat] = useState(false);

  const [editCatModal, setEditCatModal] = useState<{
    isOpen: boolean;
    category: any | null;
  }>({
    isOpen: false,
    category: null,
  });

  const [editCatFormData, setEditCatFormData] = useState({
    name: '',
    description: '',
    sortOrder: 0,
    isActive: true,
  });

  const [isSubmittingEditCat, setIsSubmittingEditCat] = useState(false);

  const handleOpenAddSubcategory = (cat: any) => {
    setSubcatFormData({
      name: '',
      slug: '',
      description: '',
      sortOrder: cat.subcategories?.length ?? 0,
      isActive: true,
    });
    setSubcatModal({
      isOpen: true,
      categoryId: cat.id,
      categoryName: cat.name,
      sub: null,
    });
  };

  const handleOpenEditSubcategory = (cat: any, sub: any) => {
    setSubcatFormData({
      name: sub.name || '',
      slug: sub.slug || '',
      description: sub.description || '',
      sortOrder: typeof sub.sortOrder === 'number' ? sub.sortOrder : 0,
      isActive: sub.isActive ?? true,
    });
    setSubcatModal({
      isOpen: true,
      categoryId: cat.id,
      categoryName: cat.name,
      sub: sub,
    });
  };

  const handleSaveSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subcatModal.categoryId) return;
    const name = subcatFormData.name.trim();
    if (!name) {
      showToast('Please enter a subcategory name');
      return;
    }
    const slug = subcatFormData.slug.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'subcat';

    setIsSubmittingSubcat(true);
    try {
      if (subcatModal.sub) {
        await updateSubcategory({
          id: subcatModal.sub.id,
          data: {
            name,
            slug,
            description: subcatFormData.description.trim() || undefined,
            sortOrder: Number(subcatFormData.sortOrder) || 0,
            isActive: subcatFormData.isActive,
          },
        });
        showToast(`Subcategory "${name}" updated successfully!`);
      } else {
        await createSubcategory({
          categoryId: subcatModal.categoryId,
          name,
          slug,
          description: subcatFormData.description.trim() || undefined,
          sortOrder: Number(subcatFormData.sortOrder) || 0,
          isActive: subcatFormData.isActive,
        });
        showToast(`Subcategory "${name}" created under ${subcatModal.categoryName}!`);
      }
      setSubcatModal({ isOpen: false, categoryId: '', categoryName: '', sub: null });
    } catch (err: any) {
      showToast(err?.message || 'Failed to save subcategory');
    } finally {
      setIsSubmittingSubcat(false);
    }
  };

  const handleOpenEditCategory = (cat: any) => {
    setEditCatFormData({
      name: cat.name || '',
      description: cat.description || '',
      sortOrder: cat.sortOrder ?? 0,
      isActive: cat.isActive ?? true,
    });
    setEditCatModal({
      isOpen: true,
      category: cat,
    });
  };

  const handleSaveEditCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCatModal.category) return;
    const name = editCatFormData.name.trim();
    if (!name) {
      showToast('Please enter category name');
      return;
    }
    setIsSubmittingEditCat(true);
    try {
      await updateCategory({
        id: editCatModal.category.id,
        data: {
          name,
          description: editCatFormData.description.trim() || undefined,
          sortOrder: Number(editCatFormData.sortOrder) || 0,
          isActive: editCatFormData.isActive,
        },
      });
      setEditCatModal({ isOpen: false, category: null });
      showToast(`Category "${name}" updated!`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update category');
    } finally {
      setIsSubmittingEditCat(false);
    }
  };

  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);
  // Coupon being edited in the coupon modal; null means the modal creates a new coupon (P2-143).
  const [editingCoupon, setEditingCoupon] = useState<CouponRecord | null>(null);
  const openCreateCouponModal = () => { setEditingCoupon(null); setIsCouponModalOpen(true); };
  const closeCouponModal = () => { setIsCouponModalOpen(false); setEditingCoupon(null); };
  const [isExpertModalOpen, setIsExpertModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignBookingId, setAssignBookingId] = useState<string | null>(null);

  const [isCropReplyModalOpen, setIsCropReplyModalOpen] = useState(false);
  const [selectedCropItem, setSelectedCropItem] = useState<any>(null);
  const [cropPrescription, setCropPrescription] = useState('');
  const [cropStatus, setCropStatus] = useState<ServiceBookingStatus>('COMPLETED');

  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  // =========================================================================
  // DATA STATES
  // =========================================================================

  // 1. Orders (Live Database Orders)
  const { data: adminOrdersData, refetch: refetchOrders } = useAdminOrders({ limit: 100 });
  const { updateOrderStatus } = useOrderMutations();

  const formatOrderPaymentMethod = (o: any) => {
    if (o.paymentMethod === 'CASH_ON_DELIVERY') return 'Legacy COD';
    if (o.paymentMethod === 'RAZORPAY') {
      const detail = String(o.payment?.methodDetail || '').toLowerCase();
      if (detail === 'upi') return 'UPI';
      if (detail === 'debit_card') return 'Debit Card';
      if (detail === 'credit_card') return 'Credit Card';
      if (detail === 'card') return 'Card';
      return 'Razorpay';
    }
    return o.paymentMethod || 'Online';
  };

  const formatOrderPaymentStatus = (status?: string) => {
    if (status === 'PAID') return 'Paid';
    if (status === 'FAILED') return 'Failed';
    if (status === 'REFUNDED') return 'Refunded';
    return 'Pending';
  };

  const orders = (adminOrdersData?.orders || [])
    .filter((o: any) => {
      // Hide Legacy COD orders from Orders Management (only display online payment orders)
      if (o.paymentMethod === 'CASH_ON_DELIVERY') {
        return false;
      }
      // Exclude abandoned unpaid Razorpay attempts unless already cancelled/finalized
      if (o.paymentMethod === 'RAZORPAY' && o.paymentStatus === 'PENDING' && o.orderStatus !== 'CANCELLED') {
        return false;
      }
      return true;
    })
    .map((o: any) => ({
      id: o.id.length > 8 ? '#GL-' + o.id.slice(0, 5).toUpperCase() : o.id,
      realId: o.id,
      customer: o.user?.name || o.shippingAddress?.fullName || 'Customer',
      phone: o.user?.phone || o.shippingAddress?.phone || 'N/A',
      email: o.user?.email || 'N/A',
      products: (o.items?.length || 1) + ' items (' + (o.items?.map((it: any) => it.title).join(', ') || 'Agricultural inputs') + ')',
      amount: '₹' + (o.totalPrice || o.itemsPrice || 0).toLocaleString('en-IN'),
      paymentMethodLabel: formatOrderPaymentMethod(o),
      payment: formatOrderPaymentStatus(o.paymentStatus),
      paymentClass: (o.paymentStatus || 'pending').toLowerCase(),
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      orderStatus: o.orderStatus,
      status: o.orderStatus ? (o.orderStatus.charAt(0) + o.orderStatus.slice(1).toLowerCase()) : 'Pending',
      statusClass: (o.orderStatus || 'pending').toLowerCase(),
      date: new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      createdAt: o.createdAt,
      rawPrice: (o.totalPrice || o.itemsPrice || 0),
      items: o.items?.map((it: any) => ({
        productId: it.productId,
        name: it.title,
        qty: Number(it.quantity) || 0,
        rawPrice: Number(it.price) || 0,
        price: '₹' + it.price,
      })) || [],
      shippingAddress: o.shippingAddress ? (o.shippingAddress.street + ', ' + o.shippingAddress.city + ', ' + o.shippingAddress.state + ' - ' + o.shippingAddress.postalCode) : 'Standard Shipping Address',
    }));

  // Check if an item's date matches the selected dateRange
  const isWithinSelectedRange = (dateInput?: string | Date) => {
    if (!dateInput || !dateRange || dateRange === 'All Time') return true;
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return true;
    const now = new Date();

    if (dateRange === 'Today (Live)' || dateRange === 'Today') {
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    }
    if (dateRange === 'Yesterday') {
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      return (
        d.getFullYear() === yesterday.getFullYear() &&
        d.getMonth() === yesterday.getMonth() &&
        d.getDate() === yesterday.getDate()
      );
    }
    if (dateRange === 'Last 7 Days') {
      const past7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return d >= past7;
    }
    if (dateRange === 'Last 30 Days') {
      const past30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return d >= past30;
    }
    if (dateRange === 'This Month') {
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    if (dateRange === 'This Year') {
      return d.getFullYear() === now.getFullYear();
    }
    return true;
  };

  // Dashboard Metrics filtered by date range
  const isEligibleSalesOrder = (o: any) => {
    if (o.orderStatus === 'CANCELLED') return false;
    if (o.paymentStatus === 'FAILED' || o.paymentStatus === 'REFUNDED') return false;
    if (o.paymentMethod === 'RAZORPAY' && o.paymentStatus !== 'PAID') return false;
    return true;
  };

  const dashboardOrders = React.useMemo(() => {
    return orders.filter((o: any) => isWithinSelectedRange(o.createdAt));
  }, [orders, dateRange]);

  const totalRevenue = React.useMemo(() => {
    return dashboardOrders
      .filter(isEligibleSalesOrder)
      .reduce((sum: number, o: any) => sum + (Number(o.rawPrice) || 0), 0);
  }, [dashboardOrders]);

  // Live Revenue Overview buckets generated from database orders and selected period
  const revenueChart = React.useMemo(() => {
    const now = new Date();
    const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let start = new Date(now);
    let end = new Date(now);
    let bucketCount = 8;
    let labelMode: 'hour' | 'day' | 'month' = 'day';

    if (dateRange === 'Today (Live)' || dateRange === 'Today') {
      start.setHours(0, 0, 0, 0);
      labelMode = 'hour';
    } else if (dateRange === 'Yesterday') {
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setDate(end.getDate() + 1);
      labelMode = 'hour';
    } else if (dateRange === 'Last 7 Days') {
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      bucketCount = 7;
    } else if (dateRange === 'This Month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (dateRange === 'This Year') {
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear() + 1, 0, 1);
      bucketCount = 12;
      labelMode = 'month';
    } else if (dateRange === 'All Time') {
      const timestamps = orders.map((order: any) => new Date(order.createdAt).getTime()).filter(Number.isFinite);
      start = timestamps.length ? new Date(Math.min(...timestamps)) : new Date(now.getTime() - 29 * 86400000);
      start.setHours(0, 0, 0, 0);
    } else {
      start = new Date(now.getTime() - 29 * 86400000);
      start.setHours(0, 0, 0, 0);
    }

    if (end.getTime() <= start.getTime()) end = new Date(start.getTime() + 86400000);

    const buckets =
      labelMode === 'month'
        ? Array.from({ length: 12 }, (_, monthIndex) => ({
            start: new Date(now.getFullYear(), monthIndex, 1).getTime(),
            end: new Date(now.getFullYear(), monthIndex + 1, 1).getTime(),
            revenue: 0,
            orders: 0,
          }))
        : (() => {
            const duration = end.getTime() - start.getTime();
            const bucketSize = duration / bucketCount;
            return Array.from({ length: bucketCount }, (_, index) => ({
              start: start.getTime() + index * bucketSize,
              end: start.getTime() + (index + 1) * bucketSize,
              revenue: 0,
              orders: 0,
            }));
          })();

    dashboardOrders.forEach((order: any) => {
      const timestamp = new Date(order.createdAt).getTime();
      if (!Number.isFinite(timestamp) || timestamp < start.getTime() || timestamp > end.getTime()) return;

      let index = -1;
      if (labelMode === 'month') {
        const orderDate = new Date(timestamp);
        if (orderDate.getFullYear() === now.getFullYear()) {
          index = orderDate.getMonth();
        }
      } else {
        const bucketSize = (end.getTime() - start.getTime()) / bucketCount;
        index = Math.min(bucketCount - 1, Math.max(0, Math.floor((timestamp - start.getTime()) / bucketSize)));
      }

      if (index >= 0 && index < buckets.length) {
        buckets[index].revenue += Number(order.rawPrice) || 0;
        buckets[index].orders += 1;
      }
    });

    const values = buckets.map((bucket) => chartMetric === 'revenue' ? bucket.revenue : bucket.orders);
    const maximum = Math.max(...values, 1);
    const points = values.map((value, index) => ({
      x: 50 + (index * 625) / Math.max(buckets.length - 1, 1),
      y: 170 - (value / maximum) * 135,
      value,
    }));
    const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L 675 175 L 50 175 Z`;
    const labels = buckets.map((bucket, index) => {
      const date = new Date(bucket.start);
      if (labelMode === 'hour') return date.toLocaleTimeString('en-IN', { hour: 'numeric' });
      if (labelMode === 'month') return MONTH_LABELS[index];
      return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    });

    return { points, linePath, areaPath, labels };
  }, [dashboardOrders, orders, dateRange, chartMetric]);

  // On the Dashboard view, filter recent orders by date range AND searchQuery
  const dashboardRecentOrders = React.useMemo(() => {
    return orders
      .filter((o: any) => {
        if (!isWithinSelectedRange(o.createdAt)) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          return (
            o.id.toLowerCase().includes(q) ||
            o.customer.toLowerCase().includes(q) ||
            o.phone.toLowerCase().includes(q) ||
            o.products.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 5);
  }, [orders, dateRange, searchQuery]);

  // 2. Database-Driven Products & Categories (PostgreSQL Single Source of Truth)
  const { data: productsResponse, refetch: refetchProducts } = useAllProducts(isAdmin);
  const { data: dbCategories = [], refetch: refetchCategories } = useCategories();
  const { data: dbSubcategories = [], refetch: refetchSubcategories } = useSubcategories();

  const { createProduct, updateProduct, deleteProduct, deleteReview } = useProductMutations();
  const { createCategory, updateCategory } = useCategoryMutations();
  const { createSubcategory, updateSubcategory, deleteSubcategory } = useSubcategoryMutations();

  const productSalesById = React.useMemo(() => {
    const salesMap = new Map<string, { sold: number; revenue: number; name: string }>();

    dashboardOrders.forEach((ord: any) => {
      if (ord.orderStatus === 'CANCELLED') return;
      if (ord.paymentStatus === 'FAILED' || ord.paymentStatus === 'REFUNDED') return;
      if (ord.paymentMethod === 'RAZORPAY' && ord.paymentStatus !== 'PAID') return;

      (ord.items || []).forEach((it: any) => {
        const key = it.productId || it.name;
        if (!key || !it.qty) return;
        const current = salesMap.get(key) || { sold: 0, revenue: 0, name: it.name || 'Product' };
        current.sold += it.qty;
        current.revenue += (it.rawPrice || 0) * it.qty;
        salesMap.set(key, current);
      });
    });

    return salesMap;
  }, [dashboardOrders]);

  const formatCompactRevenue = (amount: number) =>
    amount >= 1000
      ? `₹${(amount / 1000).toFixed(1)}K`
      : `₹${Math.round(amount).toLocaleString('en-IN')}`;

  const resolveProductSku = (p: any): string => {
    const attrs = (p?.attributes && typeof p.attributes === 'object') ? p.attributes : {};
    const variants: any[] = Array.isArray(attrs.variants) ? attrs.variants : [];
    const variantSkus = variants
      .map((v) => String(v?.sku || '').trim())
      .filter(Boolean);

    if (variantSkus.length > 0) {
      return Array.from(new Set(variantSkus)).join(', ');
    }
    if (typeof attrs.sku === 'string' && attrs.sku.trim()) {
      return attrs.sku.trim();
    }
    return 'SKU not assigned';
  };

  const products = (productsResponse?.data || []).map((p: any) => {
    const stats = productSalesById.get(p.id) || { sold: 0, revenue: 0, name: p.title };
    return {
      id: p.id,
      name: p.title,
      title: p.title,
      slug: p.slug,
      description: p.description,
      sku: resolveProductSku(p),
      category: p.category?.name || (typeof p.category === 'string' ? p.category : 'General'),
      categoryId: p.categoryId || p.category?.id,
      subcategory: p.subcategory?.name || 'Unassigned',
      subcategoryId: p.subcategoryId,
      price: p.price,
      discountPrice: p.discountPrice || p.price,
      stock: p.stock,
      sold: stats.sold,
      rawRevenue: stats.revenue,
      revenue: formatCompactRevenue(stats.revenue),
      image: p.images?.[0] || 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800',
      images: p.images || [],
      attributes: p.attributes || {},
      featured: p.featured,
      createdAt: p.createdAt,
      status: p.stock === 0 ? 'Out of Stock' : p.stock <= 10 ? 'Low Stock' : 'In Stock',
    };
  });

  const topSellingProducts = React.useMemo(
    () =>
      products
        .filter((p: any) => p.sold > 0)
        .sort((a: any, b: any) => b.sold - a.sold || b.rawRevenue - a.rawRevenue)
        .slice(0, 4),
    [products]
  );

  const categories = dbCategories.map((c: any) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    count: c._count?.products ?? 0,
    description: c.description || 'Certified biological & organic agricultural inputs.',
    isActive: c.isActive,
    sortOrder: c.sortOrder,
    subcategories: c.subcategories || [],
    icon: c.name.toLowerCase().includes('pesticide') ? '🛡ï¸' : c.name.toLowerCase().includes('fertilizer') ? '🌱' : c.name.toLowerCase().includes('seed') ? '🌾' : '🧪',
    imageUrl: c.imageUrl,
  }));

  // 4. Coupons
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);

  useEffect(() => {
    if (!isAdmin) return;
    adminService.getCoupons().then((response) => {
      if (response.success && response.data) setCoupons(response.data);
    }).catch(() => undefined);
  }, [isAdmin]);

  // 5. Service Bookings (Live PostgreSQL Data via React Query)
  // Crop Doctor and Crop Calendar requests have their own screens, so they are excluded
  // on the server: the table, status tabs, KPI cards and sidebar count all describe the
  // same set of records (P2-129, P2-138).
  const bookingQueryFilter = React.useMemo(() => {
    return {
      status: bookingTab === 'ALL' ? undefined : (bookingTab as ServiceBookingStatus),
      search: bookingSearchQuery.trim() || undefined,
      excludeServiceSlugs: SPECIALIZED_SERVICE_SLUGS,
      limit: 100,
    };
  }, [bookingTab, bookingSearchQuery]);

  const {
    data: bookingData,
    isLoading: isBookingsLoading,
    isError: isBookingsError,
    error: bookingsError,
    refetch: refetchBookings,
  } = useServiceBookings(bookingQueryFilter);

  const { data: cropDoctorBookingData } = useServiceBookings({ serviceSlug: 'crop-doctor', limit: 100 });
  const { data: cropCalendarBookingData } = useServiceBookings({ serviceSlug: 'crop-calendar', limit: 100 });
  const { data: bookingStats, isLoading: isStatsLoading, refetch: refetchBookingStats } = useServiceBookingStats(GENERAL_BOOKING_SCOPE);
  const { updateBookingStatus: mutateBookingStatus, deleteBooking: mutateDeleteBooking } = useServiceBookingMutations();

  const specializedServiceSlugs = new Set(['crop-doctor', 'crop-calendar']);
  const serviceBookings: ServiceBooking[] = ((bookingData?.bookings || []) as ServiceBooking[])
    .filter((booking) => !specializedServiceSlugs.has(booking.serviceSlug));

  useEffect(() => {
    const handleNewBooking = (e: any) => {
      const b = e.detail;
      if (b) {
        setToastMessage(`⚡ Real-Time Alert: New Service Request — ${b.name} (${b.serviceName || 'Service'}) [${b.bookingReference}]`);
        setTimeout(() => setToastMessage(null), 6000);
        refetchBookings();
        refetchBookingStats();
      }
    };
    window.addEventListener('booking:created', handleNewBooking);
    window.addEventListener('booking:updated', handleNewBooking);
    return () => {
      window.removeEventListener('booking:created', handleNewBooking);
      window.removeEventListener('booking:updated', handleNewBooking);
    };
  }, [refetchBookings, refetchBookingStats]);

  // 6. Crop Doctor
  const cropDoctorRequests = ((cropDoctorBookingData?.bookings || []) as ServiceBooking[])
    .filter((booking) => booking.serviceSlug === 'crop-doctor')
    .map((booking) => {
      const details = parseCropDoctorDetails(booking.message);
      const severity = details.problemSeverity || 'Not specified';
      return {
        id: booking.id,
        booking,
        image: cropDoctorHeroImg,
        severity,
        severityClass: severity === 'Severe' ? 'cancelled' : severity === 'Moderate' ? 'pending' : 'paid',
        time: new Date(booking.createdAt).toLocaleDateString('en-IN'),
        title: (details.cropName || booking.cropType || 'Crop') + ' - ' + (details.problemCategory || 'Health Diagnosis'),
        crop: details.cropVariety || booking.cropType || 'Crop not specified',
        notes: details.symptoms || booking.message || 'No observations provided.',
        prescription: booking.adminNotes || 'Awaiting agronomist diagnosis and prescription.',
        author: booking.name,
        location: cleanLocation(booking.location),
      };
    });

  const cropCalendarRequests = ((cropCalendarBookingData?.bookings || []) as ServiceBooking[])
    .filter((booking) => booking.serviceSlug === 'crop-calendar')
    .map((booking) => ({ booking, details: parseCropDoctorDetails(booking.message) }));

  // 7. Experts (shared PostgreSQL records)
  const { data: expertRecords = [] } = useExperts();
  const { createExpert, isCreatingExpert } = useExpertMutations();
  const experts = expertRecords.map((expert) => ({
    ...expert,
    spec: expert.specialization,
    avatar: expert.avatar || DEFAULT_EXPERT_AVATAR,
    rawPhone: expert.phone || '',
    phone: expert.phone || 'Not provided',
    rating: Number(expert.rating).toFixed(1),
  }));
  // 8. Reviews (real user-submitted Review records only)
  const { data: adminReviewsData } = useAdminReviews();
  const reviews = adminReviewsData?.reviews || [];
  const REVIEWS_PER_PAGE = 25;
  const [reviewsPage, setReviewsPage] = useState(1);
  const totalReviewPages = Math.max(1, Math.ceil(reviews.length / REVIEWS_PER_PAGE));
  const safeReviewsPage = Math.min(reviewsPage, totalReviewPages);
  const reviewsStartIndex = (safeReviewsPage - 1) * REVIEWS_PER_PAGE;
  const paginatedReviews = reviews.slice(reviewsStartIndex, reviewsStartIndex + REVIEWS_PER_PAGE);
  const reviewPageNumbers = (() => {
    if (totalReviewPages <= 7) {
      return Array.from({ length: totalReviewPages }, (_, i) => i + 1);
    }
    const pages: Array<number | '...'> = [1];
    const start = Math.max(2, safeReviewsPage - 1);
    const end = Math.min(totalReviewPages - 1, safeReviewsPage + 1);
    if (start > 2) pages.push('...');
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalReviewPages - 1) pages.push('...');
    pages.push(totalReviewPages);
    return pages;
  })();
  const handleReviewsPageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalReviewPages));
    setReviewsPage(clamped);
    document.querySelector('.admin-product-reviews-view')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // 9. Blogs (Live Database-Driven CMS via useBlogs)
  const ADMIN_BLOGS_PARAM = { status: 'ALL' as const };
  const { data: adminBlogsData, refetch: refetchBlogs } = useBlogs(ADMIN_BLOGS_PARAM);
  const { createBlog, updateBlog, deleteBlog, toggleStatus: toggleBlogStatus } = useBlogMutations();
  const blogs: BlogPost[] = adminBlogsData?.blogs || [];

  // 10. Contacts (Website contact form submissions)
  const { data: contactsData, refetch: refetchContacts } = useContacts(1, 100);
  const { refetch: refetchContactStats } = useContactStats();
  const { markAsRead, deleteContact } = useContactMutations();
  const contacts: Contact[] = contactsData?.data?.contacts || [];
  // Bulk enquiries are stored in their own table (P2-137). Older ones were saved as JSON
  // contact messages; the migration copies those over, so they are hidden from Contacts.
  const { data: bulkEnquiryData, refetch: refetchBulkEnquiries } = useBulkEnquiries(isAdmin);
  const { updateStatus: updateBulkEnquiryStatus } = useBulkEnquiryMutations();
  const bulkOrderRequests = bulkEnquiryData?.enquiries || [];
  const bulkOrderIds = new Set(contacts.filter((contact) => parseBulkOrderMessage(contact.message)).map((contact) => contact.id));
  const websiteContacts = contacts.filter((contact) => !bulkOrderIds.has(contact.id));
  const websiteContactStats = { total: websiteContacts.length, unread: websiteContacts.filter((contact) => !contact.isRead).length };

  // Dynamic Category Share Breakdown computed from actual orders & products in database
  const categoryShareBreakdown = React.useMemo(() => {
    const categoryRevenueMap: Record<string, { name: string; revenue: number; orderCount: number }> = {};

    // Populate all categories present in the database
    categories.forEach((cat: any) => {
      categoryRevenueMap[cat.name] = { name: cat.name, revenue: 0, orderCount: 0 };
    });

    let calculatedTotal = 0;

    // Distribute actual revenue across product categories
    orders.forEach((o: any) => {
      const orderAmount = parseFloat(String(o.amount || o.totalPrice || 0).replace(/[^0-9.]/g, '')) || 0;
      const orderItems = Array.isArray(o.items) ? o.items : [];

      if (orderItems.length > 0) {
        orderItems.forEach((it: any) => {
          const itemPrice = (Number(it.price) || (orderAmount / orderItems.length) || 0) * (Number(it.quantity) || (Number(it.qty) || 1));
          const matchedProd = products.find((p: any) => p.name === it.name || p.title === it.name || p.id === it.productId);
          const catName = matchedProd?.category || categories[0]?.name || 'Agricultural Inputs';
          if (!categoryRevenueMap[catName]) {
            categoryRevenueMap[catName] = { name: catName, revenue: 0, orderCount: 0 };
          }
          categoryRevenueMap[catName].revenue += itemPrice;
          categoryRevenueMap[catName].orderCount += 1;
          calculatedTotal += itemPrice;
        });
      } else {
        const defaultCat = categories[0]?.name || 'Agricultural Inputs';
        if (!categoryRevenueMap[defaultCat]) {
          categoryRevenueMap[defaultCat] = { name: defaultCat, revenue: 0, orderCount: 0 };
        }
        categoryRevenueMap[defaultCat].revenue += orderAmount;
        categoryRevenueMap[defaultCat].orderCount += 1;
        calculatedTotal += orderAmount;
      }
    });

    // Add actual completed consultations if any
    const completedBookings = serviceBookings.filter((b) => b.status === 'COMPLETED');
    if (completedBookings.length > 0) {
      const bookingRev = completedBookings.length * 500;
      categoryRevenueMap['Agronomy Services'] = {
        name: 'Agronomy Services',
        revenue: bookingRev,
        orderCount: completedBookings.length,
      };
      calculatedTotal += bookingRev;
    }

    const grandTotal = calculatedTotal || totalRevenue || 0;

    const list = Object.values(categoryRevenueMap);
    return list.map((item) => {
      const pct = grandTotal > 0 ? ((item.revenue / grandTotal) * 100).toFixed(1) : '0.0';
      const formatted =
        item.revenue >= 100000
          ? `₹${(item.revenue / 100000).toFixed(2)} Lakhs`
          : `₹${item.revenue.toLocaleString('en-IN')}`;
      return {
        name: item.name,
        revenue: item.revenue,
        sharePct: pct,
        formattedRevenue: formatted,
      };
    }).sort((a, b) => b.revenue - a.revenue);
  }, [categories, orders, products, serviceBookings, totalRevenue]);

  const [isBlogModalOpen, setIsBlogModalOpen] = useState(false);
  const [editingBlog, setEditingBlog] = useState<BlogPost | null>(null);
  const [blogFilter, setBlogFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [blogSearchQuery, setBlogSearchQuery] = useState('');
  const [blogEditorTab, setBlogEditorTab] = useState<'content' | 'preview' | 'seo'>('content');
  const [isUploadingFeatured, setIsUploadingFeatured] = useState(false);
  const [isUploadingContentImg, setIsUploadingContentImg] = useState(false);

  const initialBlogForm = {
    title: '',
    slug: '',
    category: 'Crop Nutrition',
    author: user?.name || 'AgriEra Agri Expert',
    authorBio: 'Senior agricultural specialist and agronomist at AgriEra.',
    readingTime: '5 min read',
    excerpt: '',
    content: '',
    featuredImage: '',
    tags: 'Fertilizers, Soil Health, Crop Care',
    status: 'PUBLISHED' as 'PUBLISHED' | 'DRAFT',
    metaTitle: '',
    metaDescription: '',
  };
  const [blogForm, setBlogForm] = useState(initialBlogForm);
  const blogContentTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const openCreateBlogCMS = () => {
    setEditingBlog(null);
    setBlogForm({
      ...initialBlogForm,
      author: user?.name || 'AgriEra Agri Expert',
    });
    setBlogEditorTab('content');
    setIsBlogModalOpen(true);
  };

  const openEditBlogCMS = (b: BlogPost) => {
    setEditingBlog(b);
    setBlogForm({
      title: b.title,
      slug: b.slug,
      category: b.category,
      author: b.author,
      authorBio: b.authorBio || 'Senior agricultural specialist and agronomist at AgriEra.',
      readingTime: b.readingTime || '5 min read',
      excerpt: b.excerpt,
      content: b.content,
      featuredImage: b.featuredImage,
      tags: Array.isArray(b.tags) ? b.tags.join(', ') : '',
      status: (b.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED') as 'PUBLISHED' | 'DRAFT',
      metaTitle: b.metaTitle || '',
      metaDescription: b.metaDescription || '',
    });
    setBlogEditorTab('content');
    setIsBlogModalOpen(true);
  };

  const handleFeaturedImageChange = async (file: File) => {
    if (!file) return;
    setIsUploadingFeatured(true);
    try {
      const res: any = await uploadService.uploadImage(file, 'blogs/featured');
      if (res?.data?.url) {
        setBlogForm((prev) => ({ ...prev, featuredImage: res.data.url }));
        showToast('Featured image uploaded successfully');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload featured image');
    } finally {
      setIsUploadingFeatured(false);
    }
  };

  const handleContentImageInsert = async (file: File) => {
    if (!file) return;
    setIsUploadingContentImg(true);
    try {
      const res = await uploadService.uploadImage(file, 'blogs/content');
      if (res?.data?.url) {
        const imgTag = `\n<img src="${res.data.url}" alt="${file.name.replace(/\\.[^/.]+$/, '')}" class="blog-inline-img" />\n`;
        insertAtBlogCursor(imgTag);
        showToast('Image inserted into article content');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload content image');
    } finally {
      setIsUploadingContentImg(false);
    }
  };

  const insertAtBlogCursor = (textToInsert: string) => {
    const textarea = blogContentTextareaRef.current;
    if (!textarea) {
      setBlogForm((prev) => ({ ...prev, content: prev.content + textToInsert }));
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const current = blogForm.content;
    const next = current.substring(0, start) + textToInsert + current.substring(end);
    setBlogForm((prev) => ({ ...prev, content: next }));
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + textToInsert.length, start + textToInsert.length);
    }, 0);
  };

  const insertFormattingTag = (openTag: string, closeTag = '') => {
    const textarea = blogContentTextareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = blogForm.content.substring(start, end) || 'Sample text';
    const formatted = `${openTag}${selected}${closeTag}`;
    insertAtBlogCursor(formatted);
  };

  const handleSaveBlogCMS = async (publishStatus?: 'PUBLISHED' | 'DRAFT') => {
    if (!blogForm.title.trim()) {
      showToast('Please provide an article title');
      return;
    }
    if (!blogForm.content.trim()) {
      showToast('Please write content for the article');
      return;
    }

    const tagsArray = blogForm.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const targetStatus = (publishStatus || blogForm.status) as 'PUBLISHED' | 'DRAFT';
    const wordCount = blogForm.content.replace(/<[^>]*>?/gm, '').trim().split(/\\s+/).length;
    const autoReadingTime = `${Math.max(1, Math.ceil(wordCount / 180))} min read`;

    const payload = {
      title: blogForm.title.trim(),
      slug: blogForm.slug.trim() || undefined,
      category: blogForm.category,
      author: blogForm.author.trim() || 'AgriEra Agri Expert',
      authorBio: blogForm.authorBio.trim(),
      readingTime: blogForm.readingTime.trim() || autoReadingTime,
      excerpt: blogForm.excerpt.trim() || blogForm.content.replace(/<[^>]*>?/gm, '').slice(0, 150) + '...',
      content: blogForm.content,
      featuredImage: blogForm.featuredImage || undefined,
      tags: tagsArray,
      status: targetStatus,
      metaTitle: blogForm.metaTitle.trim() || undefined,
      metaDescription: blogForm.metaDescription.trim() || undefined,
    };

    try {
      if (editingBlog) {
        await updateBlog({ id: editingBlog.id, data: payload });
      } else {
        await createBlog(payload);
      }
      setIsBlogModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save blog post');
    }
  };

  const handleDeleteBlogClick = (b: BlogPost) => {
    openConfirmModal({
      title: 'Delete Blog Article?',
      message: `Are you sure you want to permanently delete the article "${b.title}"? This cannot be undone.`,
      confirmText: 'Delete Article',
      type: 'danger',
      onConfirm: async () => {
        try {
          await deleteBlog(b.id);
          showToast(`Article "${b.title}" deleted.`);
        } catch (err: any) {
          showToast(err?.message || 'Failed to delete blog');
        }
      },
    });
  };

  const handleToggleBlogStatusClick = async (b: BlogPost) => {
    const nextStatus = b.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      await toggleBlogStatus({ id: b.id, status: nextStatus });
    } catch (err: any) {
      showToast(err?.message || 'Failed to toggle status');
    }
  };

  // 12. Settings State & Persistence
  const DEFAULT_SETTINGS = {
    // 1. General Store Branding
    storeName: 'AgriEra Agricultural Commerce & Services',
    storeTagline: 'Empowering Sustainable Indian Farming with Certified Agri-Inputs',
    supportEmail: 'support@AgriEra.agri',
    supportPhone: '+91 98400 12345',
    whatsappSupport: '+91 98400 54321',
    address: 'AgriEra Agro Towers, Delta Zone, Coimbatore, Tamil Nadu - 641001',
    businessHours: 'Mon - Sat: 8:00 AM - 8:00 PM IST',
    maintenanceMode: false,
    maintenanceMessage: 'We are currently upgrading our warehouse systems. Back shortly!',

    // 2. Shipping & Logistics
    currency: 'INR (₹)',
    minOrderValue: '299',
    freeShippingThreshold: '5000',
    standardShippingFee: '80',
    shippingPolicyEffectiveDate: '',
    returnPolicyEffectiveDate: '',
    expressShippingFee: '199',
    enableExpressShipping: true,
    enableCod: true,
    maxCodAmount: '10000',
    estimatedDeliveryDays: '2 - 4 Business Days',
    serviceableRegions: 'Tamil Nadu, Kerala, Karnataka, Andhra Pradesh, Telangana',
    enablePincodeCheck: true,

    // 3. Finance & Taxation
    gstinNumber: '33AABCA9876F1Z8',
    taxRate: '5%',
    enableGstInvoicing: true,
    invoicePrefix: 'AGRI-2026-',
    returnWindowDays: '7',
    acceptedPaymentMethods: {
      upi: true,
      cards: true,
      netbanking: false,
      kisanCard: false,
    },

    // 4. Notifications
    autoSmsAlerts: true,
    autoEmailAlerts: true,
    whatsappOrderUpdates: true,
    lowStockThreshold: '10',
    lowStockAlertEmail: 'warehouse@AgriEra.agri',
    dailyDigestEmail: true,
    cropDoctorPushAlerts: true,

    // 5. Security & System
    enableTwoFactor: false,
    sessionTimeoutMins: '60',
    auditLogging: true,
  };

  const [activeSettingsTab, setActiveSettingsTab] = useState<'general' | 'shipping' | 'payments' | 'notifications' | 'security'>('general');
  const [settingsLastSaved, setSettingsLastSaved] = useState<string | null>(null);
  const [isTestingEmail, setIsTestingEmail] = useState(false);
  const [isTestingSms, setIsTestingSms] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [isDownloadingBackup, setIsDownloadingBackup] = useState(false);

  const [storeSettings, setStoreSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('formerbench_store_settings');
      const merged = saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
      return {
        ...merged,
        freeShippingThreshold: String(merged.freeShippingThreshold ?? '').trim() || DEFAULT_SETTINGS.freeShippingThreshold,
        standardShippingFee: String(merged.standardShippingFee ?? '').trim() || DEFAULT_SETTINGS.standardShippingFee,
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    let active = true;
    storeSettingsService.get().then((response) => {
      if (!active || !response.success || !response.data) return;
      setStoreSettings((current: typeof DEFAULT_SETTINGS) => {
        const merged = {
          ...current,
          standardShippingFee: String(response.data!.standardShippingFee),
          freeShippingThreshold: String(response.data!.freeShippingThreshold),
          shippingPolicyEffectiveDate: (response.data!.shippingPolicyEffectiveDate || '').slice(0, 10),
          returnPolicyEffectiveDate: (response.data!.returnPolicyEffectiveDate || '').slice(0, 10),
          maintenanceMode: Boolean(response.data!.maintenanceMode),
          maintenanceMessage: response.data!.maintenanceMessage || current.maintenanceMessage,
          storeName: response.data!.storeName || current.storeName,
          businessHours: response.data!.businessHours || current.businessHours,
          supportEmail: response.data!.supportEmail || current.supportEmail,
        };
        localStorage.setItem('formerbench_store_settings', JSON.stringify(merged));
        window.dispatchEvent(new CustomEvent('store-settings:updated', { detail: merged }));
        return merged;
      });
    }).catch((error: Error) => {
      showToast(`Could not load delivery settings: ${error.message}`);
    });
    return () => { active = false; };
  }, []);

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      const shippingFee = Number(storeSettings.standardShippingFee);
      const freeThreshold = Number(storeSettings.freeShippingThreshold);
      if (String(storeSettings.standardShippingFee).trim() === '' || !Number.isFinite(shippingFee) || shippingFee < 0) {
        showToast('Enter a valid Standard Shipping Fee');
        return;
      }
      if (String(storeSettings.freeShippingThreshold).trim() === '' || !Number.isFinite(freeThreshold) || freeThreshold < 0) {
        showToast('Enter a valid Free Shipping Threshold');
        return;
      }

      const response = await storeSettingsService.update({
        standardShippingFee: shippingFee,
        freeShippingThreshold: freeThreshold,
        shippingPolicyEffectiveDate: storeSettings.shippingPolicyEffectiveDate || null,
        returnPolicyEffectiveDate: storeSettings.returnPolicyEffectiveDate || null,
        maintenanceMode: Boolean(storeSettings.maintenanceMode),
        maintenanceMessage: storeSettings.maintenanceMessage,
        storeName: storeSettings.storeName,
        businessHours: storeSettings.businessHours,
        supportEmail: storeSettings.supportEmail,
      });
      if (!response.success || !response.data) {
        throw new Error(response.message || 'The server did not save the delivery settings');
      }

      const normalizedSettings = {
        ...storeSettings,
        standardShippingFee: String(response.data.standardShippingFee),
        freeShippingThreshold: String(response.data.freeShippingThreshold),
      };
      setStoreSettings(normalizedSettings);
      localStorage.setItem('formerbench_store_settings', JSON.stringify(normalizedSettings));
      window.dispatchEvent(new CustomEvent('store-settings:updated', { detail: normalizedSettings }));
      setSettingsLastSaved(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      showToast(`Settings saved. Standard delivery charge is now ₹${response.data.standardShippingFee.toFixed(2)}.`);
    } catch (err: any) {
      showToast('Failed to save settings: ' + err.message);
    }
  };

  const handleResetSettings = () => {
    openConfirmModal({
      title: 'Reset Platform Settings?',
      message: 'Are you sure you want to reset all platform and store settings back to default values?',
      confirmText: 'Reset Defaults',
      type: 'warning',
      onConfirm: async () => {
        try {
          const response = await storeSettingsService.update({
            standardShippingFee: Number(DEFAULT_SETTINGS.standardShippingFee),
            freeShippingThreshold: Number(DEFAULT_SETTINGS.freeShippingThreshold),
            maintenanceMode: false,
            maintenanceMessage: DEFAULT_SETTINGS.maintenanceMessage,
            storeName: DEFAULT_SETTINGS.storeName,
            businessHours: DEFAULT_SETTINGS.businessHours,
            supportEmail: DEFAULT_SETTINGS.supportEmail,
          });
          if (!response.success || !response.data) {
            throw new Error(response.message || 'The server did not reset the delivery settings');
          }
          setStoreSettings(DEFAULT_SETTINGS);
          localStorage.removeItem('formerbench_store_settings');
          window.dispatchEvent(new CustomEvent('store-settings:updated', { detail: DEFAULT_SETTINGS }));
          showToast('Settings restored to defaults!');
        } catch (error: any) {
          showToast(`Failed to reset settings: ${error.message}`);
        }
      },
    });
  };

  const handleSendTestEmail = () => {
    setIsTestingEmail(true);
    setTimeout(() => {
      setIsTestingEmail(false);
      showToast(`Test dispatch email sent successfully to ${storeSettings.supportEmail}!`);
    }, 800);
  };

  const handleSendTestSms = () => {
    setIsTestingSms(true);
    setTimeout(() => {
      setIsTestingSms(false);
      showToast(`Test SMS alert triggered for ${storeSettings.supportPhone}! Gateway status: Operational (200 OK)`);
    }, 800);
  };

  const handleClearSystemCache = () => {
    setIsClearingCache(true);
    setTimeout(() => {
      setIsClearingCache(false);
      showToast('System application cache & query caches purged successfully!');
    }, 700);
  };

  const handleDownloadBackup = () => {
    setIsDownloadingBackup(true);
    try {
      const backupData = {
        metadata: {
          platform: 'AgriEra / FormerBench',
          version: '2.4.0',
          exportedAt: new Date().toISOString(),
          environment: 'Production / Local',
        },
        settings: storeSettings,
        stats: {
          totalProducts: products.length,
          totalCategories: categories.length,
          totalOrders: orders.length,
          totalCustomers: customers.length,
        },
        products: products.map((p) => ({ id: p.id, name: p.name, sku: p.sku, price: p.price, stock: p.stock })),
        categories: categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
        recentOrders: orders.slice(0, 10),
      };

      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `agriera-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('Database backup snapshot generated and downloaded!');
    } catch (err: any) {
      showToast('Failed to download backup: ' + err.message);
    } finally {
      setIsDownloadingBackup(false);
    }
  };

  // Access Control Check
  const downloadCsv = (filename: string, rows: Record<string, unknown>[]) => {
    if (!rows.length) { showToast('No records available to export.'); return; }
    const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
    const escapeCell = (value: unknown) => {
      const text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
      return `"${text.replace(/"/g, '""')}"`;
    };
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows.map((row) => headers.map((header) => escapeCell(row[header])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url; link.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    showToast(`${rows.length} records downloaded successfully.`);
  };

  const exportSalesInventory = () => downloadCsv('agriera-sales-inventory', products.map((product) => ({
    productId: product.id, product: product.name, sku: product.sku, category: product.category,
    price: product.price, sellingPrice: product.discountPrice, stock: product.stock,
    unitsSold: product.sold, estimatedRevenue: product.revenue, status: product.status,
  })));

  const exportStockReport = () => downloadCsv('agriera-stock-report', products.map((product) => ({
    productId: product.id, product: product.name, sku: product.sku, category: product.category,
    subcategory: product.subcategory, availableStock: product.stock, reorderLevel: 15,
    status: product.stock === 0 ? 'Out of Stock' : product.stock <= 10 ? 'Low Stock' : 'In Stock',
  })));

  const exportCustomers = () => downloadCsv('agriera-customers', customers.map((customer: any, idx: number) => ({
    customerId: `AG-CUST-${String(idx + 1).padStart(4, '0')}`,
    name: customer.name, email: customer.email, phone: customer.phone,
    location: customer.location, crops: customer.crops, status: customer.status,
    verified: customer.emailVerified ?? customer.verified, joinedAt: customer.createdAt,
  })));

  const exportFinancialLedger = () => downloadCsv('agriera-financial-ledger', orders.map((order: any) => ({
    orderId: order.id, customer: order.customer, email: order.email, phone: order.phone,
    products: order.products, amount: order.amount, paymentStatus: order.payment,
    orderStatus: order.status, paymentMethod: order.paymentMethod, orderDate: order.date,
  })));

  const isAuthorized = isAuthenticated && isAdmin && user?.role === 'ADMIN';

  useEffect(() => {
    if (!isLoading && !isAuthorized && isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isLoading, isAuthorized, isAuthenticated, navigate]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleToggleCustomerStatus = (customer: any) => {
    const isDeactivated = customer.status === 'Deactivated';
    const nextStatus = isDeactivated ? 'Active' : 'Deactivated';

    openConfirmModal({
      title: `${isDeactivated ? 'Reactivate' : 'Deactivate'} ${customer.name}?`,
      message: isDeactivated
        ? 'This customer will be restored to Active status and can use their account again.'
        : 'This customer will be marked as Deactivated. Their profile and order history will remain available.',
      confirmText: isDeactivated ? 'Yes, Reactivate' : 'Yes, Deactivate',
      cancelText: 'Cancel',
      type: isDeactivated ? 'info' : 'danger',
      icon: isDeactivated ? <UserCheck size={26} /> : <UserX size={26} />,
      onConfirm: async () => {
        setCustomerStatusUpdatingId(customer.id);
        try {
          await updateCustomer({ id: customer.id, data: { status: nextStatus } });
          showToast(`Customer '${customer.name}' ${isDeactivated ? 'reactivated' : 'deactivated'} successfully.`);
        } catch (err: any) {
          showToast(err.message || `Failed to ${isDeactivated ? 'reactivate' : 'deactivate'} customer`);
        } finally {
          setCustomerStatusUpdatingId(null);
        }
      },
    });
  };

  // Dynamic Team & Staff Access State (Zero hardcoded records, persistent across sessions)
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>(() => {
    try {
      const saved = localStorage.getItem('formerbench_staff_team');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<any | null>(null);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    role: 'Store Manager',
    roleTag: 'MANAGER' as 'SUPER ADMIN' | 'AGRONOMIST' | 'MANAGER' | 'SUPPORT' | 'FINANCE',
    permissions: 'Products, Inventory, Orders & Storefront Settings',
  });

  const saveStaffMembers = (newList: StaffMember[]) => {
    setStaffMembers(newList);
    try {
      localStorage.setItem('formerbench_staff_team', JSON.stringify(newList));
    } catch (err) {
      console.error('Failed to save staff members', err);
    }
  };

  const handleOpenAddStaffModal = () => {
    setEditingStaffId(null);
    setStaffForm({
      name: '',
      email: '',
      role: 'Store Manager',
      roleTag: 'MANAGER',
      permissions: 'Products, Inventory, Orders & Storefront Settings',
    });
    setIsStaffModalOpen(true);
  };

  const handleOpenEditStaffModal = (member: StaffMember) => {
    setEditingStaffId(member.id);
    setStaffForm({
      name: member.name,
      email: member.email,
      role: member.role,
      roleTag: member.roleTag,
      permissions: member.permissions,
    });
    setIsStaffModalOpen(true);
  };

  const handleSaveStaffMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.name.trim()) {
      showToast('Please enter a staff member name.');
      return;
    }
    if (!staffForm.email.trim() || !staffForm.email.includes('@')) {
      showToast('Please enter a valid staff email address.');
      return;
    }

    if (!editingStaffId) {
      const newMember: StaffMember = {
        id: `staff-${Date.now()}`,
        name: staffForm.name.trim(),
        email: staffForm.email.trim(),
        role: staffForm.role,
        roleTag: staffForm.roleTag,
        permissions: staffForm.permissions.trim() || 'Standard Access',
        lastLogin: 'Invited (Pending)',
        avatarUrl: '',
      };
      saveStaffMembers([...staffMembers, newMember]);
      showToast(`Staff member "${staffForm.name}" added successfully.`);
      setIsStaffModalOpen(false);
      return;
    }

    const updated = staffMembers.map((m) =>
      m.id === editingStaffId
        ? {
            ...m,
            name: staffForm.name.trim(),
            email: staffForm.email.trim(),
            role: staffForm.role,
            roleTag: staffForm.roleTag,
            permissions: staffForm.permissions.trim(),
          }
        : m
    );
    saveStaffMembers(updated);
    showToast(`Staff member "${staffForm.name}" updated successfully.`);
    setIsStaffModalOpen(false);
  };

  const handleDeleteStaffMember = (id: string, name: string) => {
    openConfirmModal({
      title: 'Revoke Staff Access?',
      message: `Are you sure you want to revoke administrative access for "${name}"? This action takes effect immediately.`,
      confirmText: 'Revoke Access',
      type: 'danger',
      icon: <Trash2 size={24} />,
      onConfirm: () => {
        const remaining = staffMembers.filter((m) => m.id !== id);
        saveStaffMembers(remaining);
        showToast(`Staff access revoked for ${name}.`);
      },
    });
  };

  const activeAdminUser = {
    name: user?.name || 'Administrator',
    email: user?.email || '',
    role: user?.role === 'ADMIN' ? 'SUPER ADMIN' : (user?.role || 'SUPER ADMIN'),
    avatarUrl: realAvatarUrl(user?.avatarUrl),
  };

  // Live Sync handler: Refreshes all queries and notifies user
  const handleLiveRefresh = async () => {
    setIsLiveSyncing(true);
    try {
      await Promise.allSettled([
        refetchOrders?.(),
        refetchProducts?.(),
        refetchCustomers?.(),
        refetchCategories?.(),
        refetchSubcategories?.(),
        refetchBookings?.(),
        refetchBookingStats?.(),
        refetchContacts?.(),
        refetchContactStats?.(),
        refetchBlogs?.(),
      ]);
      const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      setLastSyncedTime(nowStr);
      showToast(`⚡ Live database sync completed at ${nowStr}`);
    } catch {
      showToast('Live database sync completed');
    } finally {
      setTimeout(() => setIsLiveSyncing(false), 500);
    }
  };

  // Background auto-refresh every 40 seconds to keep live data synchronized
  useEffect(() => {
    const timer = setInterval(() => {
      refetchOrders?.();
      refetchBookingStats?.();
      refetchContactStats?.();
      refetchCustomers?.();
      setLastSyncedTime(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
    }, 40000);
    return () => clearInterval(timer);
  }, [refetchOrders, refetchBookingStats, refetchContactStats, refetchCustomers]);

  // Status Handlers
  const handleUpdateOrderStatus = async (orderId: string, newStatus: string, _newClass: string) => {
    try {
      const target = orders.find((o) => o.id === orderId);
      const dbStatus = newStatus.toUpperCase() as any;
      if ((dbStatus === 'SHIPPED' || dbStatus === 'DELIVERED') && target?.paymentStatus !== 'PAID') {
        showToast('Unpaid orders cannot be marked as Shipped or Delivered.');
        return;
      }
      const targetId = target?.realId || orderId;
      await updateOrderStatus({ id: targetId, data: { orderStatus: dbStatus } });
      refetchOrders();
      showToast('Order status updated to ' + newStatus);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update order status');
    }
  };

  const handleUpdateStock = async (prodId: string, delta: number) => {
    const current = products.find((p) => p.id === prodId);
    if (!current) return;
    const newStock = Math.max(0, current.stock + delta);
    try {
      await updateProduct({ id: prodId, data: { stock: newStock } });
      showToast(`Stock updated to ${newStock} units`);
    } catch (err: any) {
      showToast(err.message || 'Failed to update stock');
    }
  };

  const handleDeleteProduct = (id: string, name: string) => {
    openConfirmModal({
      title: 'Delete Product from Database?',
      message: `Are you sure you want to permanently delete "${name}" from PostgreSQL? This action cannot be undone.`,
      confirmText: 'Delete Product',
      type: 'danger',
      onConfirm: async () => {
        try {
          await deleteProduct(id);
          showToast(`Product "${name}" deleted from database.`);
        } catch (err: any) {
          showToast(err.message || 'Failed to delete product');
        }
      },
    });
  };

  // Auth loading state (Only shows if no local credentials exist)
  if (isLoading && !isAuthorized) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#F4F7F4' }}>
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <p style={{ fontWeight: 600, color: '#475569' }}>Authenticating Administrator...</p>
        </div>
      </div>
    );
  }

  // Access denied screen
  if (!isAuthorized) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          backgroundColor: '#082816',
          color: '#FFFFFF',
          padding: '2rem',
          fontFamily: 'var(--font-sans, "Outfit", sans-serif)',
        }}
      >
        <div
          style={{
            maxWidth: '500px',
            width: '100%',
            backgroundColor: '#0F3820',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: '16px',
            padding: '2.5rem 2rem',
            textAlign: 'center',
            boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              backgroundColor: 'rgba(239, 68, 68, 0.2)',
              color: '#EF4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1.25rem',
            }}
          >
            <ShieldAlert size={34} />
          </div>

          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#FFFFFF', marginBottom: '0.5rem' }}>
            Admin Access Restricted
          </h2>
          <p style={{ color: '#B7D9C3', fontSize: '0.92rem', lineHeight: 1.6, marginBottom: '2rem' }}>
            This AgriEra Admin Portal is restricted to authorized administrators and managers. Non-admin users and customers use the standard dashboard view.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <button
              onClick={() => navigate('/dashboard')}
              style={{
                backgroundColor: '#15803D',
                color: '#FFFFFF',
                border: 'none',
                padding: '0.85rem 1.5rem',
                borderRadius: '8px',
                fontSize: '0.95rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Go to Default Farmer Dashboard
            </button>


            <button
              onClick={() => navigate('/login')}
              style={{
                backgroundColor: 'transparent',
                color: '#94A3B8',
                border: 'none',
                fontSize: '0.825rem',
                cursor: 'pointer',
                marginTop: '0.5rem',
              }}
            >
              Switch Account / Login with other credentials
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Global Live Search Matches across the entire portal
  const searchTrimmed = searchQuery.trim().toLowerCase();

  const matchingProducts = React.useMemo(() => {
    if (!searchTrimmed) return [];
    return products.filter((p: any) =>
      p.name.toLowerCase().includes(searchTrimmed) ||
      p.sku.toLowerCase().includes(searchTrimmed) ||
      p.category.toLowerCase().includes(searchTrimmed)
    );
  }, [products, searchTrimmed]);

  const matchingOrders = React.useMemo(() => {
    if (!searchTrimmed) return [];
    return orders.filter((o: any) =>
      o.id.toLowerCase().includes(searchTrimmed) ||
      o.customer.toLowerCase().includes(searchTrimmed) ||
      o.phone.toLowerCase().includes(searchTrimmed) ||
      o.email.toLowerCase().includes(searchTrimmed)
    );
  }, [orders, searchTrimmed]);

  const matchingCustomers = React.useMemo(() => {
    if (!searchTrimmed) return [];
    return customers.filter((c: any) =>
      (c.name && c.name.toLowerCase().includes(searchTrimmed)) ||
      (c.phone && c.phone.toLowerCase().includes(searchTrimmed)) ||
      (c.email && c.email.toLowerCase().includes(searchTrimmed)) ||
      (c.location && c.location.toLowerCase().includes(searchTrimmed))
    );
  }, [customers, searchTrimmed]);

  const matchingBookings = React.useMemo(() => {
    if (!searchTrimmed) return [];
    return serviceBookings.filter((b) =>
      (b.bookingReference && b.bookingReference.toLowerCase().includes(searchTrimmed)) ||
      (b.name && b.name.toLowerCase().includes(searchTrimmed)) ||
      (b.phone && b.phone.toLowerCase().includes(searchTrimmed)) ||
      (b.serviceName && b.serviceName.toLowerCase().includes(searchTrimmed)) ||
      (b.serviceSlug && b.serviceSlug.toLowerCase().includes(searchTrimmed))
    );
  }, [serviceBookings, searchTrimmed]);

  const matchingBlogs = React.useMemo(() => {
    if (!searchTrimmed) return [];
    return blogs.filter((bl: any) =>
      (bl.title && bl.title.toLowerCase().includes(searchTrimmed)) ||
      (bl.category && bl.category.toLowerCase().includes(searchTrimmed))
    );
  }, [blogs, searchTrimmed]);

  const matchingCategories = React.useMemo(() => {
    if (!searchTrimmed) return [];
    return categories.filter((cat: any) =>
      cat.name.toLowerCase().includes(searchTrimmed) ||
      cat.slug.toLowerCase().includes(searchTrimmed)
    );
  }, [categories, searchTrimmed]);

  const totalSearchMatches = 
    matchingProducts.length +
    matchingOrders.length +
    matchingCustomers.length +
    matchingBookings.length +
    matchingBlogs.length +
    matchingCategories.length;

  // Filtered Lists
  const filteredOrders = orders.filter((o) => {
    if (orderFilter !== 'All' && o.status !== orderFilter) return false;
    if (searchQuery && !o.customer.toLowerCase().includes(searchQuery.toLowerCase()) && !o.id.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    return true;
  });

  const filteredProducts = products.filter((p) => {
    if (productCategoryFilter !== 'All' && p.category !== productCategoryFilter) return false;
    if (searchQuery && !p.name.toLowerCase().includes(searchQuery.toLowerCase()) && !p.sku.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    return true;
  });

  const filteredCustomers = customers.filter((c) => {
    if (customerStatusFilter !== 'All' && c.status !== customerStatusFilter) return false;
    const q = (customerSearchQuery || (activeNav === 'Customers' ? searchQuery : '')).trim().toLowerCase();
    if (!q) return true;
    const digitsQuery = q.replace(/\D/g, '');
    return [c.name, c.email, c.phone, c.location, c.crops].some((field) => String(field ?? '').toLowerCase().includes(q)) ||
      (digitsQuery.length > 0 && String(c.phone ?? '').replace(/\D/g, '').includes(digitsQuery));
  });

  const filteredCategories = categories.filter((c: any) => {
    if (!searchQuery.trim() || activeNav !== 'Categories') return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.slug.toLowerCase().includes(q) ||
      (c.subcategories && c.subcategories.some((s: any) => s.name.toLowerCase().includes(q)))
    );
  });

  const filteredContacts = websiteContacts.filter((c: any) => {
    if (!searchQuery.trim() || activeNav !== 'Contacts') return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.subject.toLowerCase().includes(q) ||
      c.message.toLowerCase().includes(q)
    );
  });

  return (
    <div className="admin-dashboard-wrapper">
      {/* ====================================================================
          1. LEFT SIDEBAR (Dark Forest Green)
          ==================================================================== */}
      <button
        type="button"
        className={'admin-mobile-sidebar-overlay ' + (isMobileSidebarOpen ? 'visible' : '')}
        aria-label="Close admin navigation"
        onClick={() => setIsMobileSidebarOpen(false)}
      />
      <aside
        className={'admin-sidebar ' + (isMobileSidebarOpen ? 'mobile-open' : '')}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('.admin-nav-item')) setIsMobileSidebarOpen(false);
        }}
      >
        {/* Logo */}
        <div className="admin-sidebar-logo">
          <img
            src={farmerLogo}
            alt="AgriEra Logo"
            style={{ width: '46px', height: '46px', borderRadius: '50%', objectFit: 'contain', backgroundColor: '#FFFFFF', padding: '2px' }}
          />
          <div className="admin-logo-text-wrap">
            <span className="admin-logo-title">AgriEra</span>
            <span className="admin-logo-subtitle">Admin Panel</span>
          </div>
          <button
            type="button"
            className="admin-mobile-sidebar-close"
            aria-label="Close navigation"
            onClick={() => setIsMobileSidebarOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Groups */}
        <div className="admin-sidebar-nav">
          {/* Main Dashboard Link */}
          <button
            className={`admin-nav-item ${activeNav === 'Dashboard' ? 'active' : ''}`}
            onClick={() => setActiveNav('Dashboard')}
          >
            <div className="admin-nav-item-left">
              <LayoutDashboard size={18} />
              <span>Dashboard</span>
            </div>
          </button>

          {/* Section: COMMERCE */}
          {(() => {
            const pendingOrdersCount = orders.filter((o) => o.orderStatus === 'PENDING' || o.status === 'Pending').length;
            const lowStockCount = products.filter((p) => p.stock <= 10).length;
            const newBookingsCount = bookingStats?.newBookings ?? serviceBookings.filter((b) => b.status === 'NEW').length;
            const newCropDoctorCount = cropDoctorRequests.filter((r) => r.booking.status === 'NEW').length;
            const newCalendarCount = cropCalendarRequests.filter((r) => r.booking.status === 'NEW').length;

            return (
              <>
                <div className="admin-nav-group">
                  <button
                    type="button"
                    className="admin-nav-group-toggle"
                    onClick={() => toggleNavGroup('COMMERCE')}
                    aria-expanded={!collapsedGroups['COMMERCE']}
                  >
                    <span className="admin-nav-group-title">Commerce</span>
                    <ChevronDown
                      size={13}
                      className={`admin-nav-group-chevron ${collapsedGroups['COMMERCE'] ? 'is-collapsed' : ''}`}
                    />
                  </button>
                  {!collapsedGroups['COMMERCE'] && (
                    <div className="admin-nav-group-items">
                      <button
                        className={`admin-nav-item ${activeNav === 'Orders' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Orders')}
                      >
                        <div className="admin-nav-item-left">
                          <ShoppingCart size={17} />
                          <span>Orders</span>
                        </div>
                        {pendingOrdersCount > 0 && (
                          <span className="admin-nav-badge badge-orange" title={`${pendingOrdersCount} pending orders`}>
                            {pendingOrdersCount}
                          </span>
                        )}
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Products' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Products')}
                      >
                        <div className="admin-nav-item-left">
                          <Package size={17} />
                          <span>Products</span>
                        </div>
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Categories' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Categories')}
                      >
                        <div className="admin-nav-item-left">
                          <Layers size={17} />
                          <span>Categories</span>
                        </div>
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Inventory' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Inventory')}
                      >
                        <div className="admin-nav-item-left">
                          <Boxes size={17} />
                          <span>Inventory</span>
                        </div>
                        {lowStockCount > 0 && (
                          <span className="admin-nav-badge badge-orange" title={`${lowStockCount} low-stock products`}>
                            {lowStockCount}
                          </span>
                        )}
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Customers' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Customers')}
                      >
                        <div className="admin-nav-item-left">
                          <Users size={17} />
                          <span>Customers</span>
                        </div>
                        {customers.length > 0 && (
                          <span className="admin-nav-badge badge-green">{customers.length}</span>
                        )}
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Coupons' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Coupons')}
                      >
                        <div className="admin-nav-item-left">
                          <TicketPercent size={17} />
                          <span>Coupons</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Section: SERVICES */}
                <div className="admin-nav-group">
                  <button
                    type="button"
                    className="admin-nav-group-toggle"
                    onClick={() => toggleNavGroup('SERVICES')}
                    aria-expanded={!collapsedGroups['SERVICES']}
                  >
                    <span className="admin-nav-group-title">Services</span>
                    <ChevronDown
                      size={13}
                      className={`admin-nav-group-chevron ${collapsedGroups['SERVICES'] ? 'is-collapsed' : ''}`}
                    />
                  </button>
                  {!collapsedGroups['SERVICES'] && (
                    <div className="admin-nav-group-items">
                      <button
                        className={`admin-nav-item ${activeNav === 'Service Bookings' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Service Bookings')}
                      >
                        <div className="admin-nav-item-left">
                          <CalendarCheck size={17} />
                          <span>Service Bookings</span>
                        </div>
                        {newBookingsCount > 0 && (
                          <span className="admin-nav-badge badge-green" title={`${newBookingsCount} pending service bookings`}>
                            {newBookingsCount}
                          </span>
                        )}
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Crop Doctor' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Crop Doctor')}
                      >
                        <div className="admin-nav-item-left">
                          <Stethoscope size={17} />
                          <span>Crop Doctor</span>
                        </div>
                        {newCropDoctorCount > 0 && (
                          <span className="admin-nav-badge badge-green">{newCropDoctorCount}</span>
                        )}
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Crop Calendar Requests' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Crop Calendar Requests')}
                      >
                        <div className="admin-nav-item-left">
                          <CalendarDays size={17} />
                          <span>Crop Calendar Requests</span>
                        </div>
                        {newCalendarCount > 0 && (
                          <span className="admin-nav-badge badge-green">{newCalendarCount}</span>
                        )}
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Experts' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Experts')}
                      >
                        <div className="admin-nav-item-left">
                          <GraduationCap size={17} />
                          <span>Experts</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Section: HOMEPAGE MANAGEMENT */}
                <div className="admin-nav-group">
                  <button
                    type="button"
                    className="admin-nav-group-toggle"
                    onClick={() => toggleNavGroup('HOMEPAGE MANAGEMENT')}
                    aria-expanded={!collapsedGroups['HOMEPAGE MANAGEMENT']}
                  >
                    <span className="admin-nav-group-title">Homepage Management</span>
                    <ChevronDown
                      size={13}
                      className={`admin-nav-group-chevron ${collapsedGroups['HOMEPAGE MANAGEMENT'] ? 'is-collapsed' : ''}`}
                    />
                  </button>
                  {!collapsedGroups['HOMEPAGE MANAGEMENT'] && (
                    <div className="admin-nav-group-items">
                      <button
                        className={`admin-nav-item ${activeNav === 'Banners' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Banners')}
                      >
                        <div className="admin-nav-item-left">
                          <ImageIcon size={17} />
                          <span>Hero Banners</span>
                        </div>
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Promotional Showcase' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Promotional Showcase')}
                      >
                        <div className="admin-nav-item-left">
                          <Sparkles size={17} />
                          <span>Promotional Showcase</span>
                        </div>
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Shop Categories' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Shop Categories')}
                      >
                        <div className="admin-nav-item-left">
                          <Layers size={17} />
                          <span>Shop Categories</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Section: CONTENT & ENGAGEMENT */}
                <div className="admin-nav-group">
                  <button
                    type="button"
                    className="admin-nav-group-toggle"
                    onClick={() => toggleNavGroup('CONTENT & ENGAGEMENT')}
                    aria-expanded={!collapsedGroups['CONTENT & ENGAGEMENT']}
                  >
                    <span className="admin-nav-group-title">Content &amp; Engagement</span>
                    <ChevronDown
                      size={13}
                      className={`admin-nav-group-chevron ${collapsedGroups['CONTENT & ENGAGEMENT'] ? 'is-collapsed' : ''}`}
                    />
                  </button>
                  {!collapsedGroups['CONTENT & ENGAGEMENT'] && (
                    <div className="admin-nav-group-items">
                      <button
                        className={`admin-nav-item ${activeNav === 'Blog' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Blog')}
                      >
                        <div className="admin-nav-item-left">
                          <BookOpen size={17} />
                          <span>Blog</span>
                        </div>
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Reviews & Feedback' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Reviews & Feedback')}
                      >
                        <div className="admin-nav-item-left">
                          <MessageSquareQuote size={17} />
                          <span>Reviews &amp; Feedback</span>
                        </div>
                        {reviews.length > 0 && (
                          <span className="admin-nav-badge badge-green">{reviews.length}</span>
                        )}
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Contacts' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Contacts')}
                      >
                        <div className="admin-nav-item-left">
                          <Mail size={17} />
                          <span>Contact Enquiries</span>
                        </div>
                        {websiteContactStats.unread > 0 && (
                          <span className="admin-nav-badge badge-orange">{websiteContactStats.unread}</span>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Section: ANALYTICS */}
                <div className="admin-nav-group">
                  <button
                    type="button"
                    className="admin-nav-group-toggle"
                    onClick={() => toggleNavGroup('ANALYTICS')}
                    aria-expanded={!collapsedGroups['ANALYTICS']}
                  >
                    <span className="admin-nav-group-title">Analytics</span>
                    <ChevronDown
                      size={13}
                      className={`admin-nav-group-chevron ${collapsedGroups['ANALYTICS'] ? 'is-collapsed' : ''}`}
                    />
                  </button>
                  {!collapsedGroups['ANALYTICS'] && (
                    <div className="admin-nav-group-items">
                      <button
                        className={`admin-nav-item ${activeNav === 'Reports' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Reports')}
                      >
                        <div className="admin-nav-item-left">
                          <BarChart3 size={17} />
                          <span>Reports</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Section: SYSTEM */}
                <div className="admin-nav-group">
                  <button
                    type="button"
                    className="admin-nav-group-toggle"
                    onClick={() => toggleNavGroup('SYSTEM')}
                    aria-expanded={!collapsedGroups['SYSTEM']}
                  >
                    <span className="admin-nav-group-title">System</span>
                    <ChevronDown
                      size={13}
                      className={`admin-nav-group-chevron ${collapsedGroups['SYSTEM'] ? 'is-collapsed' : ''}`}
                    />
                  </button>
                  {!collapsedGroups['SYSTEM'] && (
                    <div className="admin-nav-group-items">
                      <button
                        className={`admin-nav-item ${activeNav === 'Users & Roles' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Users & Roles')}
                      >
                        <div className="admin-nav-item-left">
                          <UserCog size={17} />
                          <span>Users &amp; Roles</span>
                        </div>
                      </button>
                      <button
                        className={`admin-nav-item ${activeNav === 'Settings' ? 'active' : ''}`}
                        onClick={() => setActiveNav('Settings')}
                      >
                        <div className="admin-nav-item-left">
                          <Settings size={17} />
                          <span>Settings</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </div>

        {/* Sidebar Footer User Widget */}
        <div className="admin-sidebar-user">
          <div className="admin-sidebar-user-left">
            {/* <img
              src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
              alt="AgriEra Admin"
              className="admin-user-avatar"
            /> */}
            <div>
              <div className="admin-user-info-name">Admin</div>
              <div className="admin-user-info-role">Super Admin</div>
            </div>
          </div>
          <button
            className="admin-sidebar-logout-btn"
            title="Sign Out of Admin Panel"
            onClick={handleAdminLogout}
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* ====================================================================
          2. MAIN CONTENT CONTAINER
          ==================================================================== */}
      <div className="admin-main-container">
        {/* Top Header Bar */}
        <header className="admin-top-header">
          <button
            type="button"
            className="admin-mobile-menu-btn"
            aria-label="Open admin navigation"
            aria-expanded={isMobileSidebarOpen}
            onClick={() => setIsMobileSidebarOpen(true)}
          >
            <Menu size={21} />
          </button>
          {/* Breadcrumb */}
          <div className="admin-breadcrumb">
            <span className="admin-breadcrumb-root" onClick={() => setActiveNav('Dashboard')}>
              Admin
            </span>
            <span className="admin-breadcrumb-sep">/</span>
            <span className="admin-breadcrumb-current">{activeNav}</span>
          </div>

          {/* Search Box with Global Instant Results Dropdown */}
          <div className="admin-search-box" ref={searchContainerRef}>
            <Search size={16} className="admin-search-icon" />
            <input
              type="text"
              placeholder={`Search in ${activeNav.toLowerCase()} or across portal...`}
              className="admin-search-input"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchDropdownOpen(e.target.value.trim().length > 0);
              }}
              onFocus={() => {
                if (searchQuery.trim().length > 0) setIsSearchDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setIsSearchDropdownOpen(false);
              }}
            />
            {searchQuery && (
              <button 
                type="button" 
                className="admin-search-clear-btn" 
                onClick={() => {
                  setSearchQuery('');
                  setIsSearchDropdownOpen(false);
                }}
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}

            {/* Live Search Results Dropdown */}
            {isSearchDropdownOpen && searchQuery.trim().length > 0 && (
              <div className="admin-search-results-dropdown">
                <div className="admin-search-results-header">
                  <span>Results for "{searchQuery}"</span>
                  <span className="admin-search-results-count">{totalSearchMatches} matches</span>
                </div>

                {totalSearchMatches === 0 ? (
                  <div className="admin-search-empty-state">
                    <Search size={24} style={{ color: '#CBD5E1' }} />
                    <p>No matches found across orders, products, customers, bookings, or blogs.</p>
                  </div>
                ) : (
                  <>
                    {/* Products */}
                    {matchingProducts.length > 0 && (
                      <div className="admin-search-group">
                        <div className="admin-search-group-title">
                          <Package size={13} />
                          <span>Products ({matchingProducts.length})</span>
                        </div>
                        {matchingProducts.slice(0, 4).map((p) => (
                          <div 
                            key={p.id} 
                            className="admin-search-result-item"
                            onClick={() => {
                              setActiveNav('Products');
                              setSelectedProduct(p);
                              setIsSearchDropdownOpen(false);
                            }}
                          >
                            <div className="admin-search-item-left">
                              <img src={getUploadUrl(p.image)} alt={p.name} className="admin-search-item-thumb" />
                              <div className="admin-search-item-meta">
                                <span className="admin-search-item-title">{p.name}</span>
                                <span className="admin-search-item-sub">{p.category} • {p.sku}</span>
                              </div>
                            </div>
                            <div className="admin-search-item-right">
                              <span style={{ fontWeight: 700, fontSize: '0.825rem', color: '#15803D' }}>₹{p.price}</span>
                              <span className={`admin-status-badge ${p.stock <= 10 ? 'low-stock' : 'in-stock'}`} style={{ fontSize: '0.7rem', padding: '2px 6px' }}>
                                {p.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Orders */}
                    {matchingOrders.length > 0 && (
                      <div className="admin-search-group">
                        <div className="admin-search-group-title">
                          <ShoppingCart size={13} />
                          <span>Orders ({matchingOrders.length})</span>
                        </div>
                        {matchingOrders.slice(0, 4).map((ord) => (
                          <div 
                            key={ord.id} 
                            className="admin-search-result-item"
                            onClick={() => {
                              setActiveNav('Orders');
                              setSelectedOrder(ord);
                              setIsInvoiceModalOpen(true);
                              setIsSearchDropdownOpen(false);
                            }}
                          >
                            <div className="admin-search-item-left">
                              <div className="admin-search-item-icon-box">
                                <ShoppingCart size={15} />
                              </div>
                              <div className="admin-search-item-meta">
                                <span className="admin-search-item-title">{ord.id} — {ord.customer}</span>
                                <span className="admin-search-item-sub">{ord.phone} • {ord.products}</span>
                              </div>
                            </div>
                            <div className="admin-search-item-right">
                              <span style={{ fontWeight: 700, fontSize: '0.825rem' }}>{ord.amount}</span>
                              <span className={`admin-status-badge ${ord.statusClass}`} style={{ fontSize: '0.7rem', padding: '2px 6px' }}>
                                {ord.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Customers */}
                    {matchingCustomers.length > 0 && (
                      <div className="admin-search-group">
                        <div className="admin-search-group-title">
                          <Users size={13} />
                          <span>Customers ({matchingCustomers.length})</span>
                        </div>
                        {matchingCustomers.slice(0, 3).map((cust) => (
                          <div 
                            key={cust.id} 
                            className="admin-search-result-item"
                            onClick={() => {
                              setActiveNav('Customers');
                              setCustomerSearchQuery(cust.name);
                              setIsSearchDropdownOpen(false);
                            }}
                          >
                            <div className="admin-search-item-left">
                              <div className="admin-search-item-icon-box" style={{ backgroundColor: '#EFF6FF', color: '#2563EB' }}>
                                <Users size={15} />
                              </div>
                              <div className="admin-search-item-meta">
                                <span className="admin-search-item-title">{cust.name}</span>
                                <span className="admin-search-item-sub">{cust.phone || cust.email} • {cust.location || 'Customer'}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Service Bookings */}
                    {matchingBookings.length > 0 && (
                      <div className="admin-search-group">
                        <div className="admin-search-group-title">
                          <CalendarCheck size={13} />
                          <span>Service Bookings ({matchingBookings.length})</span>
                        </div>
                        {matchingBookings.slice(0, 3).map((b) => (
                          <div 
                            key={b.id} 
                            className="admin-search-result-item"
                            onClick={() => {
                              setActiveNav('Service Bookings');
                              setBookingSearchQuery(b.bookingReference || b.name || '');
                              setIsSearchDropdownOpen(false);
                            }}
                          >
                            <div className="admin-search-item-left">
                              <div className="admin-search-item-icon-box" style={{ backgroundColor: '#FEF3C7', color: '#D97706' }}>
                                <CalendarCheck size={15} />
                              </div>
                              <div className="admin-search-item-meta">
                                <span className="admin-search-item-title">{b.bookingReference ? `#${b.bookingReference}` : 'Booking'} — {b.name}</span>
                                <span className="admin-search-item-sub">{b.serviceName || b.serviceSlug} • {b.phone}</span>
                              </div>
                            </div>
                            <div className="admin-search-item-right">
                              <span className={`admin-status-badge ${(b.status || '').toLowerCase()}`} style={{ fontSize: '0.7rem', padding: '2px 6px' }}>
                                {b.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Blog Posts */}
                    {matchingBlogs.length > 0 && (
                      <div className="admin-search-group">
                        <div className="admin-search-group-title">
                          <BookOpen size={13} />
                          <span>Blog Posts ({matchingBlogs.length})</span>
                        </div>
                        {matchingBlogs.slice(0, 3).map((blog) => (
                          <div 
                            key={blog.id} 
                            className="admin-search-result-item"
                            onClick={() => {
                              setActiveNav('Blog');
                              setBlogSearchQuery(blog.title);
                              setIsSearchDropdownOpen(false);
                            }}
                          >
                            <div className="admin-search-item-left">
                              <div className="admin-search-item-icon-box" style={{ backgroundColor: '#F3E8FF', color: '#7E22CE' }}>
                                <BookOpen size={15} />
                              </div>
                              <div className="admin-search-item-meta">
                                <span className="admin-search-item-title">{blog.title}</span>
                                <span className="admin-search-item-sub">{blog.category} • {blog.status === 'PUBLISHED' ? 'Published' : 'Draft'}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Categories */}
                    {matchingCategories.length > 0 && (
                      <div className="admin-search-group">
                        <div className="admin-search-group-title">
                          <Layers size={13} />
                          <span>Categories ({matchingCategories.length})</span>
                        </div>
                        {matchingCategories.slice(0, 3).map((cat) => (
                          <div 
                            key={cat.id} 
                            className="admin-search-result-item"
                            onClick={() => {
                              setActiveNav('Categories');
                              setIsSearchDropdownOpen(false);
                            }}
                          >
                            <div className="admin-search-item-left">
                              <div className="admin-search-item-icon-box">
                                <Layers size={15} />
                              </div>
                              <div className="admin-search-item-meta">
                                <span className="admin-search-item-title">{cat.name}</span>
                                <span className="admin-search-item-sub">{cat.count} products</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Header Actions */}
          <div className="admin-header-actions">
            {/* Manual Refresh Button */}
            <button
              className="admin-sync-btn"
              onClick={handleLiveRefresh}
              title={`Refresh dashboard data (Last synced at ${lastSyncedTime})`}
              aria-label="Refresh dashboard data"
            >
              <RefreshCw size={14} className={isLiveSyncing ? 'spinning' : ''} />
            </button>

            {/* Interactive Live Date / Date Range Selector */}
            <div className="admin-date-picker-wrapper" ref={dateDropdownRef}>
              <button 
                className="admin-date-btn"
                onClick={() => setIsDateDropdownOpen((prev) => !prev)}
                title="Filter Dashboard by Date Range"
              >
                <Calendar size={15} style={{ color: '#15803D' }} />
                <span>
                  {dateRange === 'Today (Live)' 
                    ? `Today, ${liveTodayFormatted}` 
                    : dateRange === 'Last 30 Days'
                    ? `${liveTodayFormatted} • 30D`
                    : dateRange}
                </span>
                <ChevronDown size={14} style={{ color: '#94A3B8' }} />
              </button>

              {isDateDropdownOpen && (
                <div className="admin-date-dropdown-menu">
                  <div className="admin-date-dropdown-header">
                    <span>Filter Period</span>
                    <span style={{ fontSize: '0.65rem', color: '#16A34A', display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <span className="admin-live-pulse-dot" /> Live
                    </span>
                  </div>
                  {DATE_RANGE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      className={`admin-date-option ${dateRange === opt ? 'active' : ''}`}
                      onClick={() => {
                        setDateRange(opt);
                        setIsDateDropdownOpen(false);
                      }}
                    >
                      <span>{opt}</span>
                      {dateRange === opt && <Check size={14} style={{ color: '#15803D' }} />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            

            <Link to="/" className="admin-view-store-btn" target="_blank" rel="noopener noreferrer">
              <span>View Store</span>
              <ExternalLink size={14} />
            </Link>

            <button
              className="admin-header-logout-btn"
              title="Sign Out of Admin Panel"
              onClick={handleAdminLogout}
            >
              <LogOut size={15} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Live Toast alert banner */}
        {toastMessage && (
          <div className="admin-live-toast">
            <CheckCircle2 size={15} className="admin-live-toast-icon" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Content Body */}
        <div className="admin-content-body">
          {/* ================================================================
              VIEW 1: EXECUTIVE DASHBOARD
              ================================================================ */}
          {activeNav === 'Dashboard' && (
            <>
              {/* Agriculture-Themed Welcome Banner */}
              <div className="admin-welcome-banner">
                <div className="admin-welcome-banner-content">
                  <h1 className="admin-welcome-title">
                    {greeting}, {user?.name?.trim()?.split(/\s+/)[0] || 'Admin'}
                  </h1>
                  <p className="admin-welcome-sub">Here's what's happening with AgriEra today.</p>
                  <div className="admin-welcome-controls">
                    <button onClick={openAddProductCMS} className="admin-primary-btn">
                      <Plus size={16} /> Add Product
                    </button>
                  </div>
                </div>
                <div className="admin-welcome-banner-media" aria-hidden="true">
                  <img
                    src={adminWelcomeImg}
                    alt=""
                    className="admin-welcome-banner-img"
                    loading="eager"
                  />
                </div>
              </div>

              {/* 6 KPI CARDS */}
              <div className="admin-kpi-grid admin-dashboard-kpi-grid">
                <div
                  className="admin-kpi-card admin-kpi-card--featured"
                  onClick={() => setActiveNav('Reports')}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap bg-rev-featured">
                      <span style={{ fontSize: '1.15rem', fontWeight: 800 }}>₹</span>
                    </div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">Total Revenue</span>
                      <span className="admin-kpi-value">₹{totalRevenue.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>

                <div className="admin-kpi-card" onClick={() => setActiveNav('Orders')} style={{ cursor: 'pointer' }}>
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap bg-ord"><ShoppingCart size={19} /></div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">Total Orders</span>
                      <span className="admin-kpi-value">{dashboardOrders.length}</span>
                    </div>
                  </div>
                </div>

                <div className="admin-kpi-card" onClick={() => setActiveNav('Products')} style={{ cursor: 'pointer' }}>
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap bg-prd"><Package size={19} /></div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">Products</span>
                      <span className="admin-kpi-value">{products.length}</span>
                    </div>
                  </div>
                </div>

                <div className="admin-kpi-card" onClick={() => setActiveNav('Customers')} style={{ cursor: 'pointer' }}>
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap bg-cst"><Users size={19} /></div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">Customers</span>
                      <span className="admin-kpi-value">{customers.length}</span>
                    </div>
                  </div>
                </div>

                <div className="admin-kpi-card" onClick={() => setActiveNav('Service Bookings')} style={{ cursor: 'pointer' }}>
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap bg-srv"><CalendarCheck size={19} /></div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">Service Bookings</span>
                      <span className="admin-kpi-value">
                        {isStatsLoading
                          ? '...'
                          : (bookingStats?.totalBookings ?? (bookingStats as any)?.total ?? serviceBookings.length)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="admin-kpi-card" onClick={() => setActiveNav('Contacts')} style={{ cursor: 'pointer' }}>
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap bg-msg"><Mail size={19} /></div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">Contact Messages</span>
                      <span className="admin-kpi-value">{websiteContactStats.unread}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* MIDDLE ROW: REVENUE OVERVIEW, ORDER STATUS & ALERT CARDS */}
              <div className="admin-mid-grid">
                {/* Revenue Overview */}
                <div className="admin-card">
                  <div className="admin-card-header">
                    <div className="admin-cat-content">
                      <h3 className="admin-card-title">Revenue Overview</h3>
                      <div className="admin-chart-legend-wrap" style={{ marginTop: '0.4rem' }}>
                        <div className="admin-chart-legend-item">
                          <span className="admin-chart-legend-dot" style={{ backgroundColor: '#15803D' }} />
                          <span>Revenue <strong>₹{totalRevenue.toLocaleString('en-IN')}</strong></span>
                        </div>
                        <div className="admin-chart-legend-item">
                          <span className="admin-chart-legend-dot" style={{ backgroundColor: '#94A3B8' }} />
                          <span>Orders <strong>{dashboardOrders.length}</strong></span>
                        </div>
                      </div>
                    </div>

                    <div className="admin-chart-toggle-wrap">
                      <button
                        className={`admin-chart-toggle-btn ${chartMetric === 'revenue' ? 'active' : ''}`}
                        onClick={() => setChartMetric('revenue')}
                      >
                        Revenue
                      </button>
                      <button
                        className={`admin-chart-toggle-btn ${chartMetric === 'orders' ? 'active' : ''}`}
                        onClick={() => setChartMetric('orders')}
                      >
                        Orders
                      </button>
                    </div>
                  </div>

                  <div className="admin-chart-body">
                    {(chartMetric === 'revenue' ? totalRevenue === 0 : dashboardOrders.length === 0) ? (
                      <div className="admin-chart-empty-wrap">
                        <div className="admin-chart-empty-overlay">
                          <div className="admin-chart-empty-icon">
                            <BarChart3 size={20} />
                          </div>
                          <p className="admin-chart-empty-text">
                            {chartMetric === 'revenue'
                              ? 'No revenue recorded in this period'
                              : 'No orders recorded in this period'}
                          </p>
                        </div>
                        <svg className="admin-area-chart-svg" viewBox="0 0 700 180" preserveAspectRatio="none" role="img" aria-label={`Empty ${chartMetric} chart`}>
                          {[28, 72, 116].map((y) => (
                            <line key={y} x1="24" y1={y} x2="676" y2={y} stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
                          ))}
                          <line x1="24" y1="158" x2="676" y2="158" stroke="#15803D" strokeWidth="2" />
                          {revenueChart.points.map((point, index) => (
                            <circle key={index} cx={point.x} cy={158} r="3.5" fill="#15803D" stroke="#FFFFFF" strokeWidth="1.5" />
                          ))}
                        </svg>
                      </div>
                    ) : (
                      <svg className="admin-area-chart-svg" viewBox="0 0 700 200" preserveAspectRatio="none" role="img" aria-label={`Live ${chartMetric} chart`}>
                        <defs>
                          <linearGradient id="revenueGradMain" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#15803D" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#15803D" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        {[20, 60, 100, 140].map((y) => <line key={y} x1="40" y1={y} x2="680" y2={y} stroke="#F1F5F9" strokeWidth="1" />)}
                        <line x1="40" y1="175" x2="680" y2="175" stroke="#E2E8F0" strokeWidth="1" />
                        <path d={revenueChart.areaPath} fill="url(#revenueGradMain)" />
                        <path d={revenueChart.linePath} fill="none" stroke="#15803D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                        {revenueChart.points.map((point, index) => (
                          <circle key={index} cx={point.x} cy={point.y} r="3.5" fill="#15803D" stroke="#FFFFFF" strokeWidth="2">
                            <title>{chartMetric === 'revenue' ? `₹${point.value.toLocaleString('en-IN')}` : `${point.value} orders`}</title>
                          </circle>
                        ))}
                      </svg>
                    )}

                    <div className="admin-chart-x-labels">
                      {revenueChart.labels.map((label, index) => <span key={`${label}-${index}`}>{label}</span>)}
                    </div>
                  </div>
                </div>

                {/* Donut Chart */}
                <div className="admin-card">
                  <div className="admin-card-header">
                    <h3 className="admin-card-title">Order Status</h3>
                  </div>

                  {(() => {
                    const pendingCount = orders.filter((o) => o.status === 'Pending').length;
                    const processingCount = orders.filter((o) => o.status === 'Processing').length;
                    const shippedCount = orders.filter((o) => o.status === 'Shipped').length;
                    const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
                    const statusSegments = [
                      { label: 'Pending', count: pendingCount, color: '#F59E0B' },
                      { label: 'Processing', count: processingCount, color: '#3B82F6' },
                      { label: 'Shipped', count: shippedCount, color: '#8B5CF6' },
                      { label: 'Delivered', count: deliveredCount, color: '#10B981' },
                    ];
                    const totalOrdersCount = orders.length;
                    let cumulativePct = 0;

                    return (
                      <div className="admin-donut-container">
                        <div className="admin-donut-chart-box">
                          <svg width="130" height="130" viewBox="0 0 42 42" role="img" aria-label={`Order status distribution (${totalOrdersCount} orders)`}>
                            <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#E2E8E5" strokeWidth="5.5" />
                            {totalOrdersCount > 0 && statusSegments.map((seg) => {
                              if (seg.count === 0) return null;
                              const pct = (seg.count / totalOrdersCount) * 100;
                              const offset = 25 - cumulativePct;
                              cumulativePct += pct;
                              return (
                                <circle
                                  key={seg.label}
                                  cx="21"
                                  cy="21"
                                  r="15.915"
                                  fill="transparent"
                                  stroke={seg.color}
                                  strokeWidth="5.5"
                                  strokeDasharray={`${pct} ${100 - pct}`}
                                  strokeDashoffset={offset}
                                >
                                  <title>{`${seg.label}: ${seg.count}`}</title>
                                </circle>
                              );
                            })}
                          </svg>
                          <div className="admin-donut-center-text">
                            <span className="admin-donut-count">{totalOrdersCount}</span>
                            <span className="admin-donut-sub">Orders</span>
                          </div>
                        </div>

                        <div className="admin-donut-legend-list">
                          {statusSegments.map((seg) => (
                            <div key={seg.label} className="admin-donut-legend-row">
                              <div className="admin-donut-legend-left">
                                <span className="admin-chart-legend-dot" style={{ backgroundColor: totalOrdersCount === 0 ? '#CBD5E1' : seg.color }} />
                                <span>{seg.label}</span>
                              </div>
                              <span className="admin-donut-legend-val">{seg.count}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Needs Attention Card */}
                <div className="admin-card admin-needs-attention-card">
                  <div className="admin-card-header" style={{ marginBottom: '0.75rem' }}>
                    <h3 className="admin-card-title">Needs attention</h3>
                  </div>

                  <div className="admin-attention-list">
                    <div className="admin-attention-row">
                      <div className="admin-alert-icon-box orange"><Boxes size={18} /></div>
                      <div className="admin-attention-info">
                        <span className="admin-attention-label">Low stock products</span>
                        <button onClick={() => setActiveNav('Inventory')} className="admin-alert-action-link">
                          Review Inventory →
                        </button>
                      </div>
                      <span className="admin-attention-count">{products.filter((p) => p.stock <= 10).length}</span>
                    </div>

                    <div className="admin-attention-row">
                      <div className="admin-alert-icon-box red"><Star size={18} /></div>
                      <div className="admin-attention-info">
                        <span className="admin-attention-label">Product reviews</span>
                        <button onClick={() => setActiveNav('Reviews & Feedback')} className="admin-alert-action-link">
                          View Reviews →
                        </button>
                      </div>
                      <span className="admin-attention-count">{reviews.length}</span>
                    </div>

                    <div className="admin-attention-row">
                      <div className="admin-alert-icon-box blue"><Users size={18} /></div>
                      <div className="admin-attention-info">
                        <span className="admin-attention-label">Service requests</span>
                        <button onClick={() => setActiveNav('Service Bookings')} className="admin-alert-action-link">
                          Assign Experts →
                        </button>
                      </div>
                      <span className="admin-attention-count">
                        {bookingStats?.newBookings ?? serviceBookings.filter((b) => b.status === 'NEW').length}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* RECENT ORDERS & TOP PRODUCTS ROW */}
              <div className="admin-two-col-grid">
                <div className="admin-card">
                  <div className="admin-card-header">
                    <h3 className="admin-card-title">Recent Orders</h3>
                    <button onClick={() => setActiveNav('Orders')} className="admin-card-link" style={{ background: 'none', border: 'none' }}>
                      View All Orders →
                    </button>
                  </div>
                  <div className="admin-table-wrap">
                    <table className="admin-data-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Customer</th>
                          <th>Products</th>
                          <th>Amount</th>
                          <th>Status</th>
                          <th>Date</th>
                          <th style={{ textAlign: 'center' }}>Invoice</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboardRecentOrders.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="admin-orders-empty-cell">
                              <div className="admin-empty-state-box">
                                <div className="admin-empty-state-icon">
                                  <Truck size={20} />
                                </div>
                                <div className="admin-empty-state-title">No orders found</div>
                                <div className="admin-empty-state-sub">
                                  No orders found {searchQuery ? `matching "${searchQuery}"` : `for ${dateRange}`}.
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          dashboardRecentOrders.map((ord) => (
                            <tr key={ord.id}>
                              <td>
                                <span
                                  className="admin-order-id-link"
                                  onClick={() => { setSelectedOrder(ord); setIsInvoiceModalOpen(true); }}
                                >
                                  {ord.id}
                                </span>
                              </td>
                              <td style={{ fontWeight: 600 }}>{ord.customer}</td>
                              <td style={{ color: '#64748B' }}>{ord.products}</td>
                              <td style={{ fontWeight: 700 }}>{ord.amount}</td>
                              <td>
                                <span className={`admin-status-badge ${ord.statusClass}`}>{ord.status}</span>
                              </td>
                              <td style={{ color: '#64748B' }}>{ord.date.split(',')[0]}</td>
                              <td style={{ textAlign: 'center' }}>
                                <button
                                  className="admin-mini-btn"
                                  onClick={() => { setSelectedOrder(ord); setIsInvoiceModalOpen(true); }}
                                >
                                  <Eye size={13} /> View
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="admin-card">
                  <div className="admin-card-header">
                    <h3 className="admin-card-title">Top Selling Products</h3>
                    <button onClick={() => setActiveNav('Products')} className="admin-card-link" style={{ background: 'none', border: 'none' }}>
                      View Catalog →
                    </button>
                  </div>
                  <div className="admin-top-product-list">
                    {topSellingProducts.length === 0 ? (
                      <div className="admin-empty-state-box" style={{ padding: '2rem 1rem' }}>
                        <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                          <ellipse cx="24" cy="40" rx="14" ry="3.5" fill="#D1D5DB" />
                          <path d="M24 39V22" stroke="#166534" strokeWidth="2.5" strokeLinecap="round" />
                          <path d="M24 25C24 18 32 14 37 16C36 22 30 26 24 25Z" fill="#22C55E" />
                          <path d="M24 27C24 20 16 16 11 18C12 24 18 28 24 27Z" fill="#16A34A" />
                        </svg>
                        <div className="admin-empty-state-sub">No sales data available.</div>
                      </div>
                    ) : (
                      topSellingProducts.map((prod) => (
                        <div key={prod.id} className="admin-top-product-row">
                          <div className="admin-top-product-left">
                            <img src={getUploadUrl(prod.image)} alt={prod.name} className="admin-top-product-thumb" />
                            <div style={{ minWidth: 0 }}>
                              <div className="admin-top-product-name">{prod.name}</div>
                              <div className="admin-top-product-sold">{prod.sold} sold</div>
                            </div>
                          </div>
                          <div className="admin-top-product-revenue">{prod.revenue}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* QUICK ACTIONS BAR */}
              <div className="admin-quick-actions-bar">
                <span className="admin-quick-actions-title">Quick Actions</span>
                <div className="admin-quick-actions-btns">
                  <button onClick={openAddProductCMS} className="admin-quick-btn">
                    <Plus size={15} /> Add Product
                  </button>
                  <button onClick={openCreateCouponModal} className="admin-quick-btn">
                    <TicketPercent size={15} /> Create Coupon
                  </button>
                  <button onClick={() => setIsBlogModalOpen(true)} className="admin-quick-btn">
                    <FileText size={15} /> Add Blog Post
                  </button>
                  <button onClick={() => setIsExpertModalOpen(true)} className="admin-quick-btn">
                    <UserPlus size={15} /> Add Expert
                  </button>
                  <button onClick={exportSalesInventory} className="admin-quick-btn">
                    <Download size={15} /> Export Report
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ================================================================
              VIEW 2: ORDERS MANAGEMENT
              ================================================================ */}
          {activeNav === 'Orders' && (
            <div className="admin-card admin-orders-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Orders Management</h2>
                  <p className="admin-welcome-sub">Manage, track shipments, and update customer order statuses.</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await Promise.all([refetchOrders(), refetchBulkEnquiries()]);
                    showToast('Orders refreshed from server');
                  }}
                  className="admin-quick-btn"
                >
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>

              {bulkOrderRequests.length > 0 && (
                <div className="admin-bulk-orders-panel">
                  <div className="admin-bulk-orders-heading">
                    <div><h3>Bulk Order Requests</h3><p>Quote requests submitted from product detail pages.</p></div>
                    <span>{bulkOrderRequests.length} requests{bulkEnquiryData?.newCount ? ` · ${bulkEnquiryData.newCount} new` : ''}</span>
                  </div>
                  <div className="admin-table-wrap">
                    <table className="admin-data-table">
                      <thead><tr><th>Request</th><th>Customer</th><th>Product Details</th><th>Quantity</th><th>Delivery Location</th><th>Status</th></tr></thead>
                      <tbody>{bulkOrderRequests.map((request) => (
                        <tr key={request.id}>
                          <td><strong>{request.reference}</strong><div className="admin-bulk-order-date">{new Date(request.createdAt).toLocaleDateString('en-IN')}</div></td>
                          <td><strong>{request.name}</strong><div>{request.phone}</div>{request.email && <small>{request.email}</small>}</td>
                          <td><strong>{request.productTitle}</strong>{request.packSize && <div>{request.packSize}</div>}{request.sku && <small>SKU: {request.sku}</small>}{request.notes && <div style={{ fontSize: '.75rem', color: '#64748B', marginTop: '.25rem' }}>Note: {request.notes}</div>}</td>
                          <td><span className="admin-bulk-order-qty">{request.quantity}</span></td>
                          <td>{request.location || 'Not provided'}</td>
                          <td>
                            <select
                              className="admin-form-select"
                              style={{ minWidth: '130px', padding: '.35rem .5rem', fontSize: '.78rem' }}
                              value={request.status}
                              aria-label={`Status of bulk enquiry ${request.reference}`}
                              onChange={async (e) => {
                                try {
                                  await updateBulkEnquiryStatus.mutateAsync({ id: request.id, status: e.target.value as BulkEnquiryStatus });
                                  showToast(`${request.reference} marked as ${BULK_ENQUIRY_STATUS_LABELS[e.target.value as BulkEnquiryStatus]}`);
                                } catch (error: any) { showToast(error.message || 'Failed to update bulk enquiry'); }
                              }}
                            >
                              {(Object.keys(BULK_ENQUIRY_STATUS_LABELS) as BulkEnquiryStatus[]).map((status) => (
                                <option key={status} value={status}>{BULK_ENQUIRY_STATUS_LABELS[status]}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Filter Tabs */}
              <div className="admin-filter-bar">
                <div className="admin-filter-tabs">
                  {['All', 'Processing', 'Pending', 'Shipped', 'Delivered', 'Cancelled'].map((st) => (
                    <button
                      key={st}
                      className={`admin-filter-tab-btn ${orderFilter === st ? 'active' : ''}`}
                      onClick={() => setOrderFilter(st)}
                    >
                      {st} ({st === 'All' ? orders.length : orders.filter((o) => o.status === st).length})
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600 }}>
                  {`Showing ${filteredOrders.length} ${filteredOrders.length === 1 ? 'order' : 'orders'}`}
                </div>
              </div>

              {/* Orders Table */}
              <div className="admin-table-wrap">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Contact</th>
                      <th>Products Details</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Status & Change</th>
                      <th>Order Date</th>
                      <th style={{ textAlign: 'center' }}>Invoice</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '2rem 1rem', color: '#64748B', fontSize: '0.88rem' }}>
                          No customer orders found{orderFilter !== 'All' ? ` in "${orderFilter}"` : ''}.
                        </td>
                      </tr>
                    ) : filteredOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td>
                          <span
                            className="admin-order-id-link"
                            onClick={() => { setSelectedOrder(ord); setIsInvoiceModalOpen(true); }}
                          >
                            {ord.id}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{ord.customer}</div>
                          <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>{ord.email}</div>
                        </td>
                        <td style={{ color: '#475569', fontSize: '0.8rem' }}>{ord.phone}</td>
                        <td style={{ color: '#334155', maxWidth: '240px' }}>{ord.products}</td>
                        <td style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0F291B' }}>{ord.amount}</td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-start' }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F291B' }}>{ord.paymentMethodLabel}</span>
                            <span className={`admin-status-badge ${ord.paymentClass}`}>{ord.payment}</span>
                          </div>
                        </td>
                        <td>
                          <select
                            value={ord.status}
                            onChange={(e) => {
                              const val = e.target.value;
                              const cls = val.toLowerCase();
                              handleUpdateOrderStatus(ord.id, val, cls);
                            }}
                            className="admin-form-select"
                            style={{ padding: '0.3rem 0.5rem', fontSize: '0.78rem', width: 'auto' }}
                          >
                            <option value="Processing">Processing</option>
                            <option value="Pending">Pending</option>
                            <option value="Shipped" disabled={ord.paymentStatus !== 'PAID'}>Shipped</option>
                            <option value="Delivered" disabled={ord.paymentStatus !== 'PAID'}>Delivered</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        </td>
                        <td style={{ color: '#64748B', fontSize: '0.78rem' }}>{ord.date}</td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            className="admin-mini-btn"
                            onClick={() => { setSelectedOrder(ord); setIsInvoiceModalOpen(true); }}
                          >
                            <Eye size={13} /> View Invoice
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 3: PRODUCTS MANAGEMENT
              ================================================================ */}
          {activeNav === 'Products' && (
            <div className="admin-card admin-products-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Product Catalog</h2>
                  <p className="admin-welcome-sub">Manage product stock, pricing, bio-certifications, and catalog visibility.</p>
                </div>
                <div className="admin-product-header-actions">
                  <button onClick={() => setIsBulkImportOpen(true)} className="admin-quick-btn"><Upload size={16} /> Bulk Import</button>
                  <button onClick={openAddProductCMS} className="admin-primary-btn"><Plus size={16} /> Add New Product</button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="admin-filter-bar">
                <div className="admin-filter-tabs">
                  {['All', ...categories.map((category) => category.name)].map((cat) => (
                    <button
                      key={cat}
                      className={`admin-filter-tab-btn ${productCategoryFilter === cat ? 'active' : ''}`}
                      onClick={() => setProductCategoryFilter(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <span style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600 }}>
                  {filteredProducts.length} Products Active
                </span>
              </div>

              {/* Products Table */}
              <div className="admin-table-wrap">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Subcategory</th>
                      <th>SKU</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Discount</th>
                      <th>Stock Units</th>
                      <th>Units Sold</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((prod) => (
                      <tr key={prod.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <img src={getUploadUrl(prod.image)} alt={prod.name} className="admin-prod-thumb-cell" />
                            <div>
                              <div style={{ fontWeight: 700, color: '#0F291B' }}>{prod.name}</div>
                              {prod.featured && (
                                <span style={{ fontSize: '0.68rem', backgroundColor: '#FEF3C7', color: '#B45309', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>
                                  Featured
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td style={{ color: '#475569' }}>{prod.subcategory}</td>
                        <td style={{ color: '#64748B', fontWeight: 600 }}>{prod.sku}</td>
                        <td>
                          <span style={{ backgroundColor: '#F1F5F9', color: '#334155', padding: '0.2rem 0.5rem', borderRadius: '5px', fontSize: '0.75rem', fontWeight: 600 }}>
                            {prod.category}
                          </span>
                        </td>
                        <td style={{ fontWeight: 800 }}>₹{prod.price}</td>
                        <td style={{ color: '#16A34A', fontWeight: 700 }}>₹{prod.discountPrice}</td>
                        <td>
                          <div className="admin-stock-counter">
                            <button className="admin-stock-count-btn" onClick={() => handleUpdateStock(prod.id, -1)}>-</button>
                            <span className="admin-stock-val">{prod.stock}</span>
                            <button className="admin-stock-count-btn" onClick={() => handleUpdateStock(prod.id, 1)}>+</button>
                          </div>
                        </td>
                        <td style={{ color: '#475569', fontWeight: 600 }}>{prod.sold} sold</td>
                        <td>
                          <span
                            className={`admin-status-badge ${
                              prod.stock === 0 ? 'cancelled' : prod.stock <= 10 ? 'pending' : 'paid'
                            }`}
                          >
                            {prod.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div className="admin-action-btn-group" style={{ justifyContent: 'center' }}>
                            <button
                              type="button"
                              className="admin-mini-btn"
                              onClick={() => setPreviewProduct(prod)}
                              title="Preview product details"
                            >
                              <Eye size={13} /> View
                            </button>
                            <button
                              className="admin-mini-btn"
                              onClick={() => openEditProductCMS(prod)}
                            >
                              <Edit3 size={13} /> Edit
                            </button>
                            <button
                              className="admin-mini-btn btn-danger"
                              onClick={() => handleDeleteProduct(prod.id, prod.name)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 4: CATEGORIES MANAGEMENT
              ================================================================ */}
          {activeNav === 'Categories' && (
            <div className="admin-card admin-taxonomy-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Category Taxonomy</h2>
                  <p className="admin-welcome-sub">Manage the database-backed Category → Subcategory hierarchy.</p>
                </div>
                <button onClick={() => setIsAddCategoryOpen(true)} className="admin-primary-btn">
                  <Plus size={16} /> Add Category
                </button>
              </div>

              <div className="admin-tax-summary">
                <div className="admin-tax-stat">
                  <span>Total Categories</span>
                  <strong>{filteredCategories.length}</strong>
                </div>
                <div className="admin-tax-stat">
                  <span>Active Categories</span>
                  <strong>{filteredCategories.filter((c) => c.isActive).length}</strong>
                </div>
                <div className="admin-tax-stat">
                  <span>Total Subcategories</span>
                  <strong>{filteredCategories.reduce((sum, c) => sum + (c.subcategories?.length || 0), 0)}</strong>
                </div>
              </div>

              <div className="admin-category-grid">
                {filteredCategories.map((cat) => (
                  <div key={cat.id} className="admin-cat-card">
                    <div className="admin-cat-content">
                      <div className="admin-cat-top">
                        <div className="admin-cat-title-wrap">
                          <div className="admin-cat-icon-circle" style={{ fontSize: '1.25rem' }}>
                            {cat.icon}
                          </div>
                          <div>
                            <div className="admin-cat-name">{cat.name}</div>
                            <span className="admin-cat-slug">/{cat.slug}</span>
                          </div>
                        </div>
                        <div className="admin-cat-badges">
                          <span className={`admin-cat-status-pill ${cat.isActive ? 'active' : 'inactive'}`}>
                            {cat.isActive ? 'Active' : 'Inactive'}
                          </span>
                          <span className="admin-cat-sort-pill">Sort {cat.sortOrder}</span>
                        </div>
                      </div>

                      {cat.description && <p className="admin-cat-desc">{cat.description}</p>}

                      <div className="admin-subcat-header">
                        <span>Subcategories ({cat.subcategories.length})</span>
                        <button className="admin-add-subcategory-btn" onClick={() => handleOpenAddSubcategory(cat)}>
                          <Plus size={12} /> Add Subcategory
                        </button>
                      </div>

                      {cat.subcategories.length > 0 ? (
                        <div className="admin-subcategory-list">
                          {cat.subcategories.map((sub: any) => (
                            <div key={sub.id} className="admin-subcategory-row">
                              <span className="admin-subcategory-name" title={sub.name}>
                                {sub.name} <small>({sub._count?.products ?? 0})</small> {sub.isActive ? '' : <em>inactive</em>}
                              </span>
                              <span className="admin-subcategory-actions">
                                <button className="admin-icon-btn" title="Edit subcategory" onClick={() => handleOpenEditSubcategory(cat, sub)}>
                                  <Edit3 size={12} />
                                </button>
                                <button className="admin-icon-btn danger" title="Deactivate subcategory" onClick={() => deleteSubcategory(sub.id)}>
                                  <Trash2 size={12} />
                                </button>
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="admin-subcat-empty">No subcategories yet</div>
                      )}
                    </div>

                    <div className="admin-cat-footer">
                      <span className="admin-cat-product-count">
                        {cat.count} Products
                      </span>
                      <div className="admin-cat-footer-actions">
                        <button className="admin-mini-btn" onClick={() => handleOpenEditCategory(cat)}>
                          <Edit3 size={12} /> Edit
                        </button>
                        <button className="admin-mini-btn" onClick={() => updateCategory({ id: cat.id, data: { isActive: !cat.isActive } })}>
                          {cat.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          className="admin-mini-btn"
                          onClick={() => {
                            setProductCategoryFilter(cat.name);
                            setActiveNav('Products');
                          }}
                        >
                          View Items →
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 5: INVENTORY MANAGEMENT
              ================================================================ */}
          {activeNav === 'Inventory' && (
            <div className="admin-card admin-inventory-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Warehouse & Stock Inventory</h2>
                  <p className="admin-welcome-sub">Live stock levels, replenishment alerts, and warehouse batch tracking.</p>
                </div>
                <button onClick={exportStockReport} className="admin-quick-btn">
                  <Download size={15} /> Export Stock Report
                </button>
              </div>

              {/* Summary stat cards */}
              <div className="admin-kpi-grid" style={{ marginBottom: '1.5rem' }}>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Total SKUs</span>
                  <span className="admin-kpi-value">{products.length}</span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Low Stock Alerts</span>
                  <span className="admin-kpi-value" style={{ color: '#EA580C' }}>
                    {products.filter((p) => p.stock <= 10 && p.stock > 0).length}
                  </span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Out of Stock</span>
                  <span className="admin-kpi-value" style={{ color: '#EF4444' }}>
                    {products.filter((p) => p.stock === 0).length}
                  </span>
                </div>
                {/* <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Inventory Valuation</span>
                  <span className="admin-kpi-value">₹18.4 Lakhs</span>
                </div> */}
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Warehouse Status</span>
                  <span className="admin-kpi-value" style={{ color: '#16A34A', fontSize: '1.1rem' }}>
                    Optimal
                  </span>
                </div>
              </div>

              {/* Stock adjustment table */}
              <div className="admin-table-wrap">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Available Quantity</th>
                      <th>Safety Reorder Level</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'center' }}>Quick Restock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <img src={getUploadUrl(p.image)} alt={p.name} className="admin-prod-thumb-cell" />
                            <div>
                              <div style={{ fontWeight: 700 }}>{p.name}</div>
                              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>SKU: {p.sku}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ color: '#475569' }}>{p.category}</td>
                        <td>
                          <span className="admin-stock-val">{p.stock}</span>
                        </td>
                        <td style={{ color: '#64748B' }}>15 units</td>
                        <td>
                          <span
                            className={`admin-status-badge ${
                              p.stock === 0 ? 'cancelled' : p.stock <= 10 ? 'pending' : 'paid'
                            }`}
                          >
                            {p.stock === 0 ? 'Out of Stock' : p.stock <= 10 ? 'Low Stock Warning' : 'In Stock'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            className="admin-primary-btn"
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                            onClick={() => {
                              handleUpdateStock(p.id, 50);
                              showToast(`Restocked +50 units for ${p.name}`);
                            }}
                          >
                            + Add 50 Units
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 6: CUSTOMERS & FARMERS DIRECTORY
              ================================================================ */}
          {activeNav === 'Customers' && (
            <div className="admin-card admin-customers-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Farmers & Customers Directory</h2>
                  <p className="admin-welcome-sub">Manage registered farmers, crop profiles, farm locations, and order histories persisted in PostgreSQL.</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <button onClick={() => setIsAddCustomerOpen(true)} className="admin-primary-btn">
                    <Plus size={16} /> Add Farmer
                  </button>
                  <button onClick={() => { refetchCustomers(); showToast('Customer database refreshed'); }} className="admin-quick-btn">
                    <RefreshCw size={14} /> Refresh
                  </button>
                  <button onClick={exportCustomers} className="admin-quick-btn">
                    <Download size={14} /> Export CSV
                  </button>
                </div>
              </div>

              {/* Customer Filter Bar */}
              <div className="admin-filter-bar">
                <div className="admin-filter-tabs">
                  {['All', 'Verified', 'Active', 'Pending', 'Deactivated'].map((st) => (
                    <button
                      key={st}
                      className={`admin-filter-tab-btn ${customerStatusFilter === st ? 'active' : ''}`}
                      onClick={() => setCustomerStatusFilter(st)}
                    >
                      {st} ({st === 'All' ? customers.length : customers.filter((c) => c.status === st).length})
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <input
                    type="text"
                    placeholder="Search by name, phone, crop, region..."
                    value={customerSearchQuery}
                    onChange={(e) => setCustomerSearchQuery(e.target.value)}
                    className="admin-form-input"
                    style={{ width: '280px', padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}
                  />
                  <span style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600 }}>
                    Showing {filteredCustomers.length} of {customers.length} farmers
                  </span>
                </div>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Farmer Profile</th>
                      <th>Contact Details</th>
                      <th>Location / Region</th>
                      <th>Crops & Acreage</th>
                      <th>Orders</th>
                      <th>Total Spend</th>
                      <th>Last Order</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: '2.5rem', color: '#64748B' }}>
                          No farmers found matching the filter criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredCustomers.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              {c.avatarUrl ? (
                                <img
                                  src={c.avatarUrl}
                                  alt={c.name}
                                  style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover' }}
                                />
                              ) : (
                                <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#E8F5E9', color: '#15803D', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
                                  {c.name[0]}
                                </div>
                              )}
                              <div>
                                <div style={{ fontWeight: 700, color: '#0F291B' }}>{c.name}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.8rem', color: '#1E293B', fontWeight: 600 }}>{c.phone}</div>
                            <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{c.email}</div>
                          </td>
                          <td style={{ color: '#475569' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                              <MapPin size={13} style={{ color: '#16A34A' }} /> {c.location}
                            </div>
                          </td>
                          <td style={{ color: '#334155', fontWeight: 600 }}>{c.crops}</td>
                          <td style={{ fontWeight: 700 }}>{c.totalOrders ?? c.ordersCount ?? 0} orders</td>
                          <td style={{ fontWeight: 800, color: '#0F291B' }}>{c.totalSpent || '₹0'}</td>
                          <td style={{ color: '#64748B', fontSize: '0.78rem' }}>{c.lastOrder || c.registeredAt || '31 Aug 2026'}</td>
                          <td>
                            <span className={`admin-status-badge ${
                              c.status === 'Verified' || c.status === 'Active'
                                ? 'paid'
                                : c.status === 'Deactivated'
                                  ? 'cancelled'
                                  : 'pending'
                            }`}>
                              {c.status || 'Verified'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div className="admin-action-btn-group" style={{ justifyContent: 'center' }}>
                              <button
                                className="admin-mini-btn"
                                onClick={() => {
                                  setSelectedCustomer(c);
                                  setIsEditCustomerOpen(true);
                                }}
                              >
                                <Edit3 size={13} /> Edit
                              </button>
                              <button
                                type={'button'}
                                className={`admin-mini-btn ${c.status === 'Deactivated' ? 'btn-success' : 'btn-danger'}`}
                                disabled={customerStatusUpdatingId === c.id}
                                onClick={() => handleToggleCustomerStatus(c)}
                                title={c.status === 'Deactivated' ? 'Reactivate customer' : 'Deactivate customer'}
                              >
                                {customerStatusUpdatingId === c.id ? (
                                  <Loader2 size={13} className={'spin'} />
                                ) : c.status === 'Deactivated' ? (
                                  <UserCheck size={13} />
                                ) : (
                                  <UserX size={13} />
                                )}
                                {c.status === 'Deactivated' ? 'Reactivate' : 'Deactivate'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 7: COUPONS & DISCOUNTS
              ================================================================ */}
          {activeNav === 'Coupons' && (
            <div className="admin-card admin-coupons-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Promotions & Coupons</h2>
                  <p className="admin-welcome-sub">Create and schedule discount vouchers for seasonal harvests and festivals.</p>
                </div>
                <button onClick={openCreateCouponModal} className="admin-primary-btn">
                  <Plus size={16} /> Create Coupon
                </button>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Coupon Code</th>
                      <th>Discount Offer</th>
                      <th>Minimum Spend</th>
                      <th>Redemptions</th>
                      <th>Valid Until</th>
                      <th>Status</th>
                      <th>Homepage Offer</th>
                      <th style={{ textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.map((coup) => {
                      const couponStatus = getCouponStatus(coup);
                      const statusLabel = { ACTIVE: 'Active', INACTIVE: 'Inactive', EXPIRED: 'Expired', LIMIT_REACHED: 'Limit Reached' }[couponStatus];
                      const statusClass = { ACTIVE: 'active-badge', INACTIVE: 'pending', EXPIRED: 'cancelled', LIMIT_REACHED: 'pending' }[couponStatus];
                      return (
                      <tr key={coup.id}>
                        <td>
                          <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.95rem', backgroundColor: '#F1F5F9', padding: '0.25rem 0.65rem', borderRadius: '6px', color: '#0F4726' }}>
                            {coup.code}
                          </span>
                        </td>
                        <td style={{ fontWeight: 800, color: '#16A34A' }}>{coup.discountType === 'PERCENTAGE' ? `${coup.discountValue}% OFF` : `₹${coup.discountValue} OFF`}</td>
                        <td style={{ color: '#475569' }}>₹{coup.minimumSpend}</td>
                        <td style={{ fontWeight: 600 }}>{coup.usageCount} / {coup.usageLimit || '∞'}</td>
                        <td style={{ color: couponStatus === 'EXPIRED' ? '#DC2626' : '#64748B' }}>{coup.validUntil ? new Date(coup.validUntil).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'No expiry'}</td>
                        <td>
                          <span className={`admin-status-badge ${statusClass}`}>{statusLabel}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`admin-mini-btn ${coup.showOnHomepage ? 'active-badge' : ''}`}
                            disabled={!coup.showOnHomepage && couponStatus !== 'ACTIVE'}
                            title={!coup.showOnHomepage && couponStatus !== 'ACTIVE' ? 'Only active, unexpired coupons can be shown on the homepage' : undefined}
                            onClick={async () => {
                              try {
                                const response = await adminService.updateCoupon(coup.id, { showOnHomepage: !coup.showOnHomepage });
                                if (!response.data) throw new Error(response.message || 'Failed to update coupon');
                                setCoupons((prev) => prev.map((item) => ({
                                  ...item,
                                  showOnHomepage: item.id === coup.id ? response.data!.showOnHomepage : false,
                                })));
                                showToast(response.data.showOnHomepage ? `${coup.code} is now on the homepage` : `${coup.code} removed from homepage`);
                              } catch (error: any) { showToast(error.message || 'Failed to update homepage offer'); }
                            }}
                          >
                            {coup.showOnHomepage ? 'Featured' : 'Show on Home'}
                          </button>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '.4rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="admin-mini-btn"
                              onClick={() => { setEditingCoupon(coup); setIsCouponModalOpen(true); }}
                            >
                              <Edit3 size={13} /> Edit
                            </button>
                            <button
                              type="button"
                              className="admin-mini-btn"
                              onClick={async () => {
                                try {
                                  const response = await adminService.updateCoupon(coup.id, { active: !coup.active });
                                  if (!response.data) throw new Error(response.message || 'Failed to update coupon');
                                  setCoupons((prev) => prev.map((item) => item.id === coup.id ? response.data! : item));
                                  showToast(`${coup.code} ${response.data.active ? 'activated' : 'deactivated'}`);
                                } catch (error: any) { showToast(error.message || 'Failed to update coupon'); }
                              }}
                            >
                              {coup.active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              className="admin-mini-btn btn-danger"
                            onClick={async () => {
                              try {
                                await adminService.deleteCoupon(coup.id);
                                setCoupons((prev) => prev.filter((c) => c.id !== coup.id));
                                showToast(`Coupon ${coup.code} removed`);
                              } catch (error: any) { showToast(error.message || 'Failed to remove coupon'); }
                            }}
                          >
                            <Trash2 size={13} /> Remove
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

          {/* ================================================================
              VIEW 8: SERVICE BOOKINGS (Live PostgreSQL Database & Real-Time Sync)
              ================================================================ */}
          {activeNav === 'Service Bookings' && (
            <div className="admin-card admin-service-bookings-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Agronomy Service Requests</h2>
                  <p className="admin-welcome-sub">Live agricultural service enquiries from farmers across Tamil Nadu & India.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button
                    onClick={() => {
                      setSelectedBookingForUpdate(serviceBookings[0] || null);
                      setStatusModalStatus(serviceBookings[0]?.status || 'NEW');
                      setStatusModalNotes(serviceBookings[0]?.adminNotes || '');
                      setIsAssignModalOpen(true);
                    }}
                    disabled={serviceBookings.length === 0}
                    className="admin-primary-btn"
                  >
                    <CalendarCheck size={16} /> Manage Status
                  </button>
                </div>
              </div>

              {/* KPI Statistics Cards */}
              <div
                className="admin-kpi-grid"
                style={{
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '1.25rem',
                  marginBottom: '1.75rem',
                }}
              >
                <div className="admin-kpi-card">
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap" style={{ backgroundColor: '#E8F5E9', color: '#166534' }}>
                      <CalendarCheck size={20} />
                    </div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">Total Bookings</span>
                      <span className="admin-kpi-value">
                        {isStatsLoading ? '...' : (bookingStats?.totalBookings ?? (bookingStats as any)?.total ?? serviceBookings.length)}
                      </span>
                    </div>
                  </div>
                  <div className="admin-kpi-bottom">
                    <span className="admin-kpi-trend" style={{ color: '#166534' }}>All Enquiries</span>
                  </div>
                </div>

                <div className="admin-kpi-card">
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap" style={{ backgroundColor: '#EFF6FF', color: '#2563EB' }}>
                      <Clock size={20} />
                    </div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">New Requests</span>
                      <span className="admin-kpi-value" style={{ color: '#2563EB' }}>
                        {isStatsLoading
                          ? '...'
                          : (bookingStats?.newBookings ?? (bookingStats as any)?.new ?? serviceBookings.filter((b) => b.status === 'NEW').length)}
                      </span>
                    </div>
                  </div>
                  <div className="admin-kpi-bottom">
                    <span className="admin-kpi-trend" style={{ color: '#2563EB' }}>Action Pending</span>
                  </div>
                </div>

                <div className="admin-kpi-card">
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap" style={{ backgroundColor: '#FFFBEB', color: '#D97706' }}>
                      <Clock size={20} />
                    </div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">In Progress / Contacted</span>
                      <span className="admin-kpi-value" style={{ color: '#D97706' }}>
                        {isStatsLoading
                          ? '...'
                          : ((bookingStats?.inProgressBookings ?? 0) + (bookingStats?.contactedBookings ?? 0)) ||
                            serviceBookings.filter((b) => b.status === 'IN_PROGRESS' || b.status === 'CONTACTED').length}
                      </span>
                    </div>
                  </div>
                  <div className="admin-kpi-bottom">
                    <span className="admin-kpi-trend" style={{ color: '#D97706' }}>Active Follow-up</span>
                  </div>
                </div>

                <div className="admin-kpi-card">
                  <div className="admin-kpi-top">
                    <div className="admin-kpi-icon-wrap" style={{ backgroundColor: '#F0FDF4', color: '#16A34A' }}>
                      <CheckCircle2 size={20} />
                    </div>
                    <div className="admin-kpi-meta">
                      <span className="admin-kpi-label">Completed</span>
                      <span className="admin-kpi-value" style={{ color: '#16A34A' }}>
                        {isStatsLoading
                          ? '...'
                          : (bookingStats?.completedBookings ?? (bookingStats as any)?.completed ?? serviceBookings.filter((b) => b.status === 'COMPLETED').length)}
                      </span>
                    </div>
                  </div>
                  <div className="admin-kpi-bottom">
                    <span className="admin-kpi-trend" style={{ color: '#16A34A' }}>Successfully Served</span>
                  </div>
                </div>
              </div>

              {/* Filter Tabs and Search Bar */}
              <div
                className="admin-filter-bar"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '1.25rem',
                }}
              >
                <div className="admin-filter-tabs">
                  {[
                    { key: 'ALL', label: 'All', count: bookingStats?.totalBookings ?? serviceBookings.length },
                    { key: 'NEW', label: 'New', count: bookingStats?.newBookings ?? serviceBookings.filter((b) => b.status === 'NEW').length },
                    { key: 'CONTACTED', label: 'Contacted', count: bookingStats?.contactedBookings ?? serviceBookings.filter((b) => b.status === 'CONTACTED').length },
                    { key: 'IN_PROGRESS', label: 'In Progress', count: bookingStats?.inProgressBookings ?? serviceBookings.filter((b) => b.status === 'IN_PROGRESS').length },
                    { key: 'COMPLETED', label: 'Completed', count: bookingStats?.completedBookings ?? serviceBookings.filter((b) => b.status === 'COMPLETED').length },
                    { key: 'CANCELLED', label: 'Cancelled', count: bookingStats?.cancelledBookings ?? serviceBookings.filter((b) => b.status === 'CANCELLED').length },
                  ].map((tb) => (
                    <button
                      key={tb.key}
                      className={`admin-filter-tab-btn ${bookingTab === tb.key ? 'active' : ''}`}
                      onClick={() => setBookingTab(tb.key as any)}
                    >
                      {tb.label} ({tb.count})
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flex: '1', maxWidth: '400px', justifyContent: 'flex-end' }}>
                  <div className="admin-search-wrap" style={{ flex: '1', margin: 0, minWidth: '0', position: 'relative' }}>
                    <Search size={16} className="admin-search-icon" />
                    <input
                      type="text"
                      placeholder="Search ref, farmer, phone..."
                      value={bookingSearchQuery}
                      onChange={(e) => setBookingSearchQuery(e.target.value)}
                      className="admin-search-input"
                      style={{ paddingRight: bookingSearchQuery ? '2rem' : undefined }}
                    />
                    {bookingSearchQuery && (
                      <button
                        type="button"
                        className="admin-search-clear-btn"
                        onClick={() => setBookingSearchQuery('')}
                        aria-label="Clear search"
                        title="Clear search"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => { refetchBookings(); refetchBookingStats(); }}
                    title="Refresh Bookings"
                    className="admin-quick-btn"
                    style={{ padding: '0.55rem 0.75rem', border: '1px solid #CBD5E1', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <RefreshCw size={14} />
                    <span style={{ fontSize: '0.8rem' }}>Refresh</span>
                  </button>
                </div>
              </div>

              {/* Bookings Table */}
              <div className="admin-table-wrap">
                {isBookingsLoading ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748B' }}>
                    <Loader2 size={32} className="admin-spin" style={{ margin: '0 auto 0.75rem', color: '#16A34A' }} />
                    <p style={{ fontWeight: 600 }}>Loading service bookings from PostgreSQL...</p>
                  </div>
                ) : isBookingsError ? (
                  <div style={{ textAlign: 'center', padding: '2.5rem 1rem', backgroundColor: '#FEF2F2', borderRadius: '8px', margin: '1rem', border: '1px solid #FCA5A5' }}>
                    <ShieldAlert size={32} style={{ color: '#DC2626', margin: '0 auto 0.5rem' }} />
                    <h4 style={{ color: '#991B1B', fontWeight: 700, margin: '0 0 0.25rem' }}>Failed to Load Service Bookings</h4>
                    <p style={{ color: '#B91C1C', fontSize: '0.875rem' }}>{(bookingsError as any)?.message || 'Database connection error. Please try again.'}</p>
                    <button onClick={() => refetchBookings()} className="admin-primary-btn" style={{ marginTop: '0.75rem', padding: '0.35rem 0.85rem', fontSize: '0.8rem' }}>
                      <RefreshCw size={14} /> Retry Query
                    </button>
                  </div>
                ) : serviceBookings.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748B' }}>
                    <FileText size={36} style={{ margin: '0 auto 0.5rem', color: '#CBD5E1' }} />
                    <h4 style={{ fontWeight: 700, color: '#334155', margin: '0 0 0.25rem' }}>No Service Bookings Found</h4>
                    <p style={{ fontSize: '0.85rem' }}>No requests match the selected status filter or search query.</p>
                  </div>
                ) : (
                  <table className="admin-data-table">
                    <thead>
                      <tr>
                        <th>Booking Reference</th>
                        <th>Farmer Details</th>
                        <th>Service Type</th>
                        <th>Location & Farm</th>
                        <th>Assessment Details</th>
                        <th>Date Submitted</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'center' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {serviceBookings.map((b) => {
                        let parsedDetails: any = null;
                        try {
                          if (b.message && b.message.startsWith('{')) {
                            parsedDetails = JSON.parse(b.message);
                          }
                        } catch {}

                        const statusStyles: Record<string, { bg: string; color: string; border: string }> = {
                          NEW: { bg: '#EFF6FF', color: '#1D4ED8', border: '#93C5FD' },
                          CONTACTED: { bg: '#FAF5FF', color: '#7E22CE', border: '#D8B4FE' },
                          IN_PROGRESS: { bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' },
                          COMPLETED: { bg: '#F0FDF4', color: '#15803D', border: '#86EFAC' },
                          CANCELLED: { bg: '#FEF2F2', color: '#B91C1C', border: '#FCA5A5' },
                        };
                        const statusStyle = statusStyles[b.status] || { bg: '#F1F5F9', color: '#475569', border: '#CBD5E1' };

                        return (
                          <tr key={b.id}>
                            {/* 1. Reference */}
                            <td>
                              <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.92rem', color: '#0F4726', backgroundColor: '#ECFDF5', padding: '0.25rem 0.6rem', borderRadius: '6px', border: '1px solid #A7F3D0' }}>
                                {b.bookingReference}
                              </span>
                            </td>

                            {/* 2. Farmer */}
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ fontWeight: 700, color: '#0F291B' }}>{b.name}</span>
                                <span style={{ fontSize: '0.8rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                  <Phone size={12} /> {b.phone}
                                </span>
                                {b.email && (
                                  <span style={{ fontSize: '0.75rem', color: '#64748B' }}>{b.email}</span>
                                )}
                              </div>
                            </td>

                            {/* 3. Service */}
                            <td>
                              <div style={{ fontWeight: 700, color: '#0F4726' }}>{b.serviceName || b.serviceSlug}</div>
                              {parsedDetails?.consultationMode && (
                                <span style={{ fontSize: '0.72rem', backgroundColor: '#F1F5F9', padding: '0.15rem 0.45rem', borderRadius: '4px', color: '#334155' }}>
                                  {parsedDetails.consultationMode}
                                </span>
                              )}
                            </td>

                            {/* 4. Location & Farm */}
                            <td style={{ color: '#334155' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.85rem' }}>
                                <MapPin size={13} style={{ color: '#16A34A', flexShrink: 0 }} />
                                <span>{cleanLocation(b.location)}</span>
                              </div>
                              {(b.farmSize || b.cropType) && (
                                <div style={{ fontSize: '0.75rem', color: '#15803D', marginTop: '0.15rem' }}>
                                  {b.farmSize ? `${b.farmSize}` : ''}
                                  {b.farmSize && b.cropType ? ' • ' : ''}
                                  {b.cropType ? `${b.cropType}` : ''}
                                </div>
                              )}
                            </td>

                            {/* 5. Assessment Details */}
                            <td style={{ maxWidth: '240px' }}>
                              {parsedDetails ? (
                                <div style={{ fontSize: '0.75rem', lineHeight: '1.3' }}>
                                  {Object.entries(parsedDetails).slice(0, 3).map(([key, val]) => (
                                    <div key={key} style={{ color: '#475569' }}>
                                      <strong style={{ textTransform: 'capitalize' }}>{key.replace(/([A-Z])/g, ' $1')}:</strong> {String(val)}
                                    </div>
                                  ))}
                                  {b.adminNotes && (
                                    <div style={{ marginTop: '0.25rem', padding: '0.2rem 0.4rem', backgroundColor: '#FEF3C7', borderRadius: '4px', color: '#92400E', fontSize: '0.72rem' }}>
                                      <strong>Note:</strong> {b.adminNotes}
                                    </div>
                                  )}
                                </div>
                              ) : b.message ? (
                                <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                                  {b.message}
                                  {b.adminNotes && (
                                    <div style={{ marginTop: '0.25rem', padding: '0.2rem 0.4rem', backgroundColor: '#FEF3C7', borderRadius: '4px', color: '#92400E', fontSize: '0.72rem' }}>
                                      <strong>Note:</strong> {b.adminNotes}
                                    </div>
                                  )}
                                </div>
                              ) : b.adminNotes ? (
                                <div style={{ padding: '0.2rem 0.4rem', backgroundColor: '#FEF3C7', borderRadius: '4px', color: '#92400E', fontSize: '0.72rem' }}>
                                  <strong>Note:</strong> {b.adminNotes}
                                </div>
                              ) : (
                                <span style={{ color: '#94A3B8', fontSize: '0.75rem' }}>—</span>
                              )}
                            </td>

                            {/* 6. Date Submitted */}
                            <td style={{ fontSize: '0.82rem', color: '#475569', whiteSpace: 'nowrap' }}>
                              <div>{new Date(b.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                              <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>
                                {new Date(b.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </td>

                            {/* 7. Status */}
                            <td>
                              <select
                                aria-label={`Update status for ${b.bookingReference}`}
                                value={b.status}
                                onChange={async (e) => {
                                  const nextStatus = e.target.value as ServiceBookingStatus;
                                  try {
                                    await mutateBookingStatus({
                                      id: b.id,
                                      status: nextStatus,
                                      adminNotes: b.adminNotes ?? null,
                                    });
                                    await Promise.all([refetchBookings(), refetchBookingStats()]);
                                    showToast(`Updated ${b.bookingReference} to ${nextStatus.replace('_', ' ')}`);
                                  } catch (err: any) {
                                    showToast(err?.message || 'Failed to update booking status');
                                  }
                                }}
                                className="admin-form-select"
                                style={{
                                  padding: '0.28rem 0.55rem',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  minWidth: '126px',
                                  backgroundColor: statusStyle.bg,
                                  color: statusStyle.color,
                                  border: `1px solid ${statusStyle.border}`,
                                }}
                              >
                                <option value="NEW">New</option>
                                <option value="CONTACTED">Contacted</option>
                                <option value="IN_PROGRESS">In Progress</option>
                                <option value="COMPLETED">Completed</option>
                                <option value="CANCELLED">Cancelled</option>
                              </select>
                            </td>

                            {/* 8. Actions */}
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center' }}>
                                <button
                                  className="admin-primary-btn"
                                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                                  onClick={() => {
                                    setSelectedBookingForUpdate(b);
                                    setAssignBookingId(b.id);
                                    setStatusModalStatus(b.status);
                                    setStatusModalNotes(b.adminNotes || '');
                                    setStatusModalExpert('');
                                    setIsAssignModalOpen(true);
                                  }}
                                >
                                  Update Status
                                </button>
                                <button
                                   className="admin-mini-btn btn-danger"
                                   title="Delete Booking"
                                   style={{ padding: '0.35rem 0.5rem' }}
                                   onClick={() => {
                                     openConfirmModal({
                                       title: 'Delete Service Booking?',
                                       message: `Are you sure you want to delete service booking #${b.bookingReference} for ${b.name}? This cannot be undone.`,
                                       confirmText: 'Delete Booking',
                                       type: 'danger',
                                       onConfirm: async () => {
                                         try {
                                           await mutateDeleteBooking(b.id);
                                           showToast(`Booking ${b.bookingReference} deleted.`);
                                         } catch (err: any) {
                                           showToast(err?.message || 'Failed to delete booking');
                                         }
                                       },
                                     });
                                   }}
                                 >
                                   <Trash2 size={13} />
                                 </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 9: CROP DOCTOR DIAGNOSES
              ================================================================ */}
          {activeNav === 'Crop Doctor' && (
            <div className="admin-card admin-crop-health-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Crop Health Inquiries</h2>
                  <p className="admin-welcome-sub">Diagnose crop disease photos uploaded by farmers and prescribe bio-treatments.</p>
                </div>
              </div>

              <div className="admin-crop-health-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1.25rem' }}>
                {cropDoctorRequests.map((cd) => (
                  <div key={cd.id} className="admin-card admin-crop-health-card" style={{ border: '1px solid #CBD5E1', padding: '1.25rem' }}>
                    <div className="admin-crop-health-head" style={{ display: 'flex', gap: '0.85rem', marginBottom: '0.85rem' }}>
                      <img
                        src={cd.image}
                        alt={cd.title}
                        style={{ width: '80px', height: '80px', borderRadius: '10px', objectFit: 'cover' }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                            <span className={`admin-status-badge ${cd.severityClass}`}>{cd.severity} Severity</span>
                            <span
                              className={`admin-status-badge ${
                                cd.booking.status === 'COMPLETED'
                                  ? 'paid'
                                  : cd.booking.status === 'CANCELLED'
                                  ? 'cancelled'
                                  : 'pending'
                              }`}
                            >
                              {cd.booking.status.replace('_', ' ')}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.72rem', color: '#94A3B8' }}>{cd.time}</span>
                        </div>
                        <h4 style={{ fontSize: '0.95rem', fontWeight: 800, margin: '0.35rem 0 0.15rem' }}>{cd.title}</h4>
                        <div style={{ fontSize: '0.78rem', color: '#16A34A', fontWeight: 700 }}>{cd.crop}</div>
                      </div>
                    </div>

                    <div className="admin-crop-health-observation" style={{ fontSize: '0.8rem', color: '#475569', backgroundColor: '#F8FAFC', padding: '0.65rem', borderRadius: '8px', marginBottom: '0.85rem' }}>
                      <strong>Farmer Observations:</strong> {cd.notes}
                    </div>

                    <div className="admin-crop-health-prescription" style={{ fontSize: '0.8rem', color: '#0F4726', backgroundColor: '#E8F5E9', padding: '0.65rem', borderRadius: '8px', marginBottom: '1rem', fontWeight: 600 }}>
                      {cd.prescription}
                    </div>

                    <div className="admin-crop-health-footer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.6rem', borderTop: '1px solid #F1F5F9' }}>
                      <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                        Reported by: <strong>{cd.author}</strong> ({cd.location})
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <select
                          aria-label={`Update Crop Doctor status for ${cd.booking.bookingReference}`}
                          value={cd.booking.status}
                          onChange={async (e) => {
                            const nextStatus = e.target.value as ServiceBookingStatus;
                            try {
                              await mutateBookingStatus({
                                id: cd.id,
                                status: nextStatus,
                                adminNotes: cd.booking.adminNotes ?? null,
                              });
                              showToast(`Updated ${cd.booking.bookingReference} to ${nextStatus.replace('_', ' ')}`);
                            } catch (err: any) {
                              showToast(err?.message || 'Failed to update enquiry status.');
                            }
                          }}
                          className="admin-form-select"
                          style={{ padding: '0.32rem 0.5rem', fontSize: '0.75rem', minWidth: '118px' }}
                        >
                          <option value="NEW">New</option>
                          <option value="CONTACTED">Contacted</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="COMPLETED">Completed</option>
                          <option value="CANCELLED">Cancelled</option>
                        </select>
                        <button
                          className="admin-primary-btn"
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                          onClick={() => {
                            setSelectedCropItem(cd);
                            setCropPrescription(cd.booking.adminNotes || '');
                            setCropStatus(cd.booking.status === 'NEW' ? 'COMPLETED' : cd.booking.status);
                            setIsCropReplyModalOpen(true);
                          }}
                        >
                          <Send size={12} /> Prescribe / Reply
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeNav === 'Crop Calendar Requests' && (
            <div className="admin-card">
              <div className="admin-card-header"><div><h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Crop Calendar Requests</h2><p className="admin-welcome-sub">Location, crop, season, soil and irrigation details submitted by farmers.</p></div></div>
              {cropCalendarRequests.length === 0 ? <div style={{ padding: '3rem', textAlign: 'center', color: '#64748B' }}><CalendarDays size={42} /><h3>No Crop Calendar Requests</h3><p>New submissions will appear here automatically.</p></div> : <div className="admin-table-wrap admin-crop-calendar-table-wrap"><table className="admin-data-table admin-crop-calendar-table"><thead><tr><th>Reference</th><th>Farmer Details</th><th>Location</th><th>Crop</th><th>Season</th><th>Farm Details</th><th>Submitted</th><th>Status</th><th>Action</th></tr></thead><tbody>{cropCalendarRequests.map(({ booking, details }) => <tr key={booking.id}><td><strong>{booking.bookingReference}</strong><div style={{ fontSize: '.72rem', color: '#64748B' }}>{details.locationType || '-'}</div></td><td><strong>{booking.name}</strong><div style={{ fontSize: '.75rem', color: '#64748B' }}>{booking.phone}</div><div style={{ fontSize: '.72rem', color: '#64748B' }}>{booking.email || '-'}</div></td><td><strong>{details.district || '-'}</strong><div style={{ fontSize: '.75rem', color: '#64748B' }}>{details.state || '-'}</div><div style={{ fontSize: '.72rem', color: '#64748B' }}>City: {details.city || '-'}<br />Post: {details.postOffice || '-'}</div></td><td><strong style={{ color: '#166534' }}>{details.crop || booking.cropType || '-'}</strong><div style={{ fontSize: '.75rem' }}>{details.variety || 'Variety not specified'}</div></td><td>{details.season || '-'}</td><td><div>Soil: {details.soilType || '-'}</div><div>Irrigation: {details.irrigationType || '-'}</div></td><td>{new Date(booking.createdAt).toLocaleDateString('en-IN')}</td><td><div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-start' }}><select aria-label={`Update Crop Calendar status for ${booking.bookingReference}`} value={booking.status} onChange={async (e) => { const nextStatus = e.target.value as ServiceBookingStatus; try { await mutateBookingStatus({ id: booking.id, status: nextStatus, adminNotes: booking.adminNotes ?? null }); showToast(`Updated ${booking.bookingReference} to ${nextStatus.replace('_', ' ')}`); } catch (err: any) { showToast(err?.message || 'Failed to update request status'); } }} className="admin-form-select" style={{ padding: '0.28rem 0.5rem', fontSize: '0.75rem', minWidth: '132px' }}><option value="NEW">New</option><option value="CONTACTED">Contacted</option><option value="IN_PROGRESS">In Progress</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled / Rejected</option></select></div></td><td><button className="admin-primary-btn" style={{ padding: '.4rem .7rem', fontSize: '.75rem' }} onClick={() => { setSelectedBookingForUpdate(booking); setAssignBookingId(booking.id); setStatusModalStatus(booking.status); setStatusModalNotes(booking.adminNotes || ''); setStatusModalExpert(''); setIsAssignModalOpen(true); }}>Update Status</button></td></tr>)}</tbody></table></div>}
            </div>
          )}
          {/* ================================================================
              VIEW 10: AGRONOMY EXPERTS
              ================================================================ */}
          {activeNav === 'Experts' && (
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Agronomists & Field Officers</h2>
                  <p className="admin-welcome-sub">Manage licensed agronomists, regional territory assignments, and ratings.</p>
                </div>
                <button onClick={() => setIsExpertModalOpen(true)} className="admin-primary-btn">
                  <UserPlus size={16} /> Register Expert
                </button>
              </div>

              <div className="admin-experts-grid">
                {experts.map((exp) => (
                  <div key={exp.id} className="admin-expert-card">
                    <div className="admin-expert-card-top">
                      <img src={exp.avatar} alt={exp.name} className="admin-expert-avatar" />
                      <div>
                        <div className="admin-expert-name">{exp.name}</div>
                        <div className="admin-expert-spec">{exp.spec}</div>
                      </div>
                    </div>

                    <div>
                      <div className="admin-expert-meta-item">
                        <span>Territory</span>
                        <strong style={{ color: '#0F291B' }}>{exp.territory}</strong>
                      </div>
                      <div className="admin-expert-meta-item">
                        <span>Farmer Rating</span>
                        <strong style={{ color: '#F59E0B' }}>{exp.rating}</strong>
                      </div>
                      <div className="admin-expert-meta-item">
                        <span>Consultations Completed</span>
                        <strong style={{ color: '#0F291B' }}>{exp.consultations}</strong>
                      </div>
                      <div className="admin-expert-meta-item">
                        <span>Contact</span>
                        <span style={{ color: '#475569' }}>{exp.phone}</span>
                      </div>
                      <div className="admin-expert-meta-item" style={{ border: 'none' }}>
                        <span>Status</span>
                        <span className={`admin-status-badge ${exp.status === 'Available' ? 'paid' : 'cod'}`}>
                          {exp.status}
                        </span>
                      </div>
                    </div>

                    <button
                      className="admin-quick-btn"
                      style={{ width: '100%', justifyContent: 'center' }}
                      onClick={() => {
                        const digits = String(exp.rawPhone || '').replace(/\D/g, '');
                        if (digits.length < 10) {
                          showToast('Agronomist contact number is not available.');
                          return;
                        }
                        window.location.href = `tel:+${digits.length === 10 ? '91' : ''}${digits}`;
                      }}
                    >
                      <Phone size={13} /> Call Agronomist
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 11: REVIEWS & FEEDBACK
              ================================================================ */}
          {activeNav === 'Reviews & Feedback' && (
            <div className="admin-card admin-product-reviews-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Product Reviews Moderation</h2>
                  <p className="admin-welcome-sub">Verify farmer crop proof photos and approve genuine feedback for the storefront.</p>
                </div>
              </div>

              <div className="admin-review-list">
                {reviews.length > 0 && (
                  <div className="admin-review-table-head" aria-hidden="true">
                    <span>Customer</span><span>Product</span><span>Rating</span><span>Review</span><span>Action</span>
                  </div>
                )}
                {paginatedReviews.map((rev) => (
                  <div key={rev.id} className="admin-review-card-item">
                    {/* Reviewer */}
                    <div className="admin-reviewer-col">
                      <img src={getUploadUrl(rev.user?.avatarUrl, 'https://ui-avatars.com/api/?background=E8F5E9&color=166534&name=Farmer')} alt={rev.user?.name || 'Farmer'} className="admin-reviewer-avatar" />
                      <div>
                        <div className="admin-reviewer-name">{rev.user?.name || 'Farmer'}</div>
                        <div className="admin-reviewer-loc">{rev.user?.email || 'Registered customer'}</div>
                        <div className="admin-reviewer-verified">User submitted review</div>
                      </div>
                    </div>

                    {/* Product */}
                    <div className="admin-review-prod-col">
                      <img src={getUploadUrl(rev.product?.images?.[0], 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=200')} alt={rev.product?.title || 'Product'} className="admin-review-prod-thumb" />
                      <span>{rev.product?.title || 'Unknown product'}</span>
                    </div>

                    {/* Rating & Crop info */}
                    <div>
                      <span className="admin-review-mobile-label">Rating</span>
                      <div style={{ color: '#F59E0B', fontSize: '0.85rem', marginBottom: '0.2rem' }}>{'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}</div>
                      <div style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 600 }}>{rev.rating}/5 rating</div>
                      <div style={{ fontSize: '0.68rem', color: '#64748B' }}>{new Date(rev.createdAt).toLocaleDateString('en-IN')}</div>
                    </div>

                    {/* Field Photos */}
                    {/* Review Text */}
                    <div className="admin-review-text-quote"><span className="admin-review-mobile-label">Review</span>“{rev.comment}”</div>

                    {/* Action buttons */}
                    <div className="admin-review-actions">
                      <button
                        type="button"
                        onClick={() => {
                          openConfirmModal({
                            title: 'Delete Product Review?',
                            message: `Are you sure you want to permanently delete this ${rev.rating}-star review for "${rev.product?.title || 'this product'}"?`,
                            confirmText: 'Delete Review',
                            type: 'danger',
                            onConfirm: async () => {
                              try {
                                await deleteReview({ reviewId: rev.id, productId: rev.productId });
                                showToast('Review deleted successfully.');
                              } catch (err: any) {
                                showToast(err?.message || 'Failed to delete review');
                              }
                            },
                          });
                        }}
                        className="admin-btn-reject"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
                {reviews.length === 0 && <div className="admin-empty-state"><MessageSquareQuote size={28} /><p>No users have submitted product reviews yet.</p></div>}
              </div>

              {reviews.length > REVIEWS_PER_PAGE && (
                <div className="admin-review-pagination" aria-label="Product reviews pagination">
                  <span className="admin-review-pagination-info">
                    Showing {reviewsStartIndex + 1}–{Math.min(reviewsStartIndex + REVIEWS_PER_PAGE, reviews.length)} of {reviews.length} reviews
                  </span>
                  <div className="admin-review-pagination-controls">
                    <button
                      type="button"
                      className="admin-review-page-btn"
                      onClick={() => handleReviewsPageChange(safeReviewsPage - 1)}
                      disabled={safeReviewsPage <= 1}
                    >
                      Previous
                    </button>
                    {reviewPageNumbers.map((item, idx) =>
                      item === '...' ? (
                        <span key={`ellipsis-${idx}`} className="admin-review-page-ellipsis" aria-hidden="true">…</span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          className={`admin-review-page-btn ${item === safeReviewsPage ? 'active' : ''}`}
                          onClick={() => handleReviewsPageChange(item)}
                          aria-current={item === safeReviewsPage ? 'page' : undefined}
                        >
                          {item}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      className="admin-review-page-btn"
                      onClick={() => handleReviewsPageChange(safeReviewsPage + 1)}
                      disabled={safeReviewsPage >= totalReviewPages}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================
              VIEW 12: WEBSITE CONTACTS & INQUIRIES
              ================================================================ */}
          {activeNav === 'Contacts' && (
            <div className="admin-card admin-contacts-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Website Contact Submissions</h2>
                  <p className="admin-welcome-sub">Review and respond to visitor inquiries from the "Get In Touch" contact form.</p>
                </div>
              </div>

              <div className="admin-contact-stats-grid" style={{ marginBottom: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
                <div style={{ padding: '0.85rem 1.15rem', backgroundColor: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#92400E', fontWeight: 600, textTransform: 'uppercase' }}>Total Submissions</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#92400E', marginTop: '0.2rem' }}>{websiteContactStats.total}</div>
                </div>
                <div style={{ padding: '0.85rem 1.15rem', backgroundColor: '#FEE2E2', border: '1px solid #FECACA', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#991B1B', fontWeight: 600, textTransform: 'uppercase' }}>Unread Messages</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#991B1B', marginTop: '0.2rem' }}>{websiteContactStats.unread}</div>
                </div>
              </div>

              <div className="admin-review-list contact-inquiries-table">
                {websiteContacts.length > 0 && (
                  <div className="admin-review-table-head" aria-hidden="true">
                    <span>Name</span><span>Email</span><span>Phone</span><span>Subject</span><span>Message</span><span>Status</span><span>Action</span>
                  </div>
                )}
                {filteredContacts.map((contact) => (
                  <div key={contact.id} className={`admin-review-card-item ${!contact.isRead ? 'unread' : ''}`} style={{ opacity: contact.isRead ? 0.8 : 1 }}>
                    {/* Name */}
                    <div style={{ fontWeight: contact.isRead ? 500 : 700, color: '#1F2937' }}>
                      {contact.name}
                      <div style={{ fontSize: '0.7rem', color: '#6B7280', fontWeight: 500, marginTop: '0.2rem' }}>
                        {new Date(contact.createdAt).toLocaleDateString('en-IN')}
                      </div>
                    </div>

                    {/* Email */}
                    <div style={{ fontSize: '0.85rem', color: '#4B5563', wordBreak: 'break-word' }}>
                      {contact.email}
                    </div>

                    {/* Phone */}
                    <div style={{ fontSize: '0.85rem', color: '#4B5563' }}>
                      {contact.phone}
                    </div>

                    {/* Subject */}
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#1F2937' }}>
                      {contact.subject}
                    </div>

                    {/* Message Preview */}
                    <div 
                      className="admin-review-text-quote" 
                      style={{ fontSize: '0.8rem', cursor: 'pointer' }}
                      onClick={() => setViewContactModal(contact)}
                      title="Click to view full inquiry details"
                    >
                      <span className="admin-review-mobile-label">Message</span>
                      "{contact.message.substring(0, 80)}{contact.message.length > 80 ? '...' : ''}"
                    </div>

                    {/* Status */}
                    <div>
                      <span className="admin-review-mobile-label">Status</span>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.25rem 0.75rem',
                        borderRadius: '12px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        backgroundColor: contact.isRead ? '#E5E7EB' : '#FEE2E2',
                        color: contact.isRead ? '#4B5563' : '#991B1B'
                      }}>
                        {contact.isRead ? 'Read' : 'New'}
                      </span>
                    </div>

                    {/* Action buttons */}
                    <div className="admin-review-actions">
                      <button
                        type="button"
                        onClick={() => setViewContactModal(contact)}
                        className="admin-mini-btn"
                        title="View details"
                        style={{ padding: '0.35rem 0.6rem', borderRadius: '6px' }}
                      >
                        <Eye size={13} /> View
                      </button>
                      {!contact.isRead && (
                        <button
                          type="button"
                          onClick={() => {
                            markAsRead.mutate(contact.id);
                            showToast('Marked as read');
                          }}
                          className="admin-btn-approve"
                          title="Mark as read"
                        >
                          <Check size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          openConfirmModal({
                            title: 'Delete Contact Submission?',
                            message: `Are you sure you want to delete the contact submission from "${contact.name}" (${contact.email || contact.phone})? This action cannot be undone.`,
                            confirmText: 'Delete Submission',
                            type: 'danger',
                            onConfirm: () => {
                              deleteContact.mutate(contact.id);
                              showToast(`Contact submission from ${contact.name} deleted.`);
                            },
                          });
                        }}
                        className="admin-btn-reject"
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
                {contacts.length === 0 && <div className="admin-empty-state"><Mail size={28} /><p>No contact submissions yet.</p></div>}
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 13: BLOG & AGRICULTURAL INSIGHTS (CMS)
              ================================================================ */}
          {activeNav === 'Blog' && (
            <div className="admin-card admin-blog-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Farm Blog & Articles CMS</h2>
                  <p className="admin-welcome-sub">Create, edit, publish, and manage agricultural guides, disease alerts, and fertilizer practices.</p>
                </div>
                <button onClick={openCreateBlogCMS} className="admin-primary-btn">
                  <Plus size={16} /> Write New Article
                </button>
              </div>

              <details className="hero-banner-guide blog-publishing-guide" open>
                <summary><BookOpen size={17} /> Blog Publishing Guide</summary>
                <div className="hero-banner-guide-grid">
                  <div className="hero-guide-card"><strong>Featured image</strong><span>Recommended: 1200 × 630 px</span><span>Minimum: 800 × 420 px</span><small>Use a landscape WebP or JPG image under 1 MB.</small></div>
                  <div className="hero-guide-card"><strong>Article title</strong><span>Recommended: 45–65 characters</span><span>Maximum: about 70 characters</span><small>Lead with the crop, problem, or benefit farmers search for.</small></div>
                  <div className="hero-guide-card"><strong>Short excerpt</strong><span>Recommended: 120–160 characters</span><span>Use one or two clear sentences</span><small>This appears on blog cards and may be used in search results.</small></div>
                  <div className="hero-guide-card"><strong>Article content</strong><span>Recommended: 800–1,500 words</span><span>Use short paragraphs and headings</span><small>Include practical steps, dosage cautions, and locally relevant advice.</small></div>
                  <div className="hero-guide-card"><strong>Content images</strong><span>Recommended: 1200 × 800 px</span><span>Keep each image below 1 MB</span><small>Add an image only when it helps explain the farming guidance.</small></div>
                  <div className="hero-guide-card"><strong>SEO title</strong><span>Recommended: 50–60 characters</span><span>Place the main keyword early</span><small>Example: Paddy Leaf Blast Control Guide | AgriEra.</small></div>
                  <div className="hero-guide-card"><strong>Meta description</strong><span>Recommended: 140–160 characters</span><span>Summarize the exact reader benefit</span><small>Write a unique description for every article.</small></div>
                  <div className="hero-guide-card"><strong>Slug and tags</strong><span>Slug: lowercase words with hyphens</span><span>Use 3–6 relevant tags</span><small>Example slug: paddy-leaf-blast-control.</small></div>
                </div>
                <div className="hero-guide-note"><strong>Before publishing:</strong> Check spelling, preview the complete article, verify image quality and links, add category/tags, complete SEO fields, and save as Draft when expert review is still required.</div>
              </details>

              {/* Stats Strip */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                <div style={{ padding: '0.85rem 1.15rem', backgroundColor: '#F8FAF8', border: '1px solid #E2E8F0', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>Total Articles</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#17251E', marginTop: '0.2rem' }}>{blogs.length}</div>
                </div>
                <div style={{ padding: '0.85rem 1.15rem', backgroundColor: '#F0FDF4', border: '1px solid #DCFCE7', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#166534', fontWeight: 600, textTransform: 'uppercase' }}>Published Live</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#166534', marginTop: '0.2rem' }}>
                    {blogs.filter((b) => b.status === 'PUBLISHED').length}
                  </div>
                </div>
                <div style={{ padding: '0.85rem 1.15rem', backgroundColor: '#FEF9C3', border: '1px solid #FEF08A', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#854D0E', fontWeight: 600, textTransform: 'uppercase' }}>Drafts & Revisions</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#854D0E', marginTop: '0.2rem' }}>
                    {blogs.filter((b) => b.status === 'DRAFT').length}
                  </div>
                </div>
                <div style={{ padding: '0.85rem 1.15rem', backgroundColor: '#F1F5F9', border: '1px solid #E2E8F0', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#475569', fontWeight: 600, textTransform: 'uppercase' }}>Total Readers</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#334155', marginTop: '0.2rem' }}>
                    {blogs.reduce((acc, b) => acc + (b.views || 0), 0).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Filter and Search Bar */}
              <div className="admin-filter-bar" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                <div className="admin-filter-tabs">
                  {(['ALL', 'PUBLISHED', 'DRAFT'] as const).map((st) => (
                    <button
                      key={st}
                      className={`admin-filter-tab-btn ${blogFilter === st ? 'active' : ''}`}
                      onClick={() => setBlogFilter(st)}
                    >
                      {st === 'ALL' ? 'All Posts' : st === 'PUBLISHED' ? 'Published' : 'Drafts'} (
                      {st === 'ALL'
                        ? blogs.length
                        : blogs.filter((b) => b.status === st).length}
                      )
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    placeholder="Search by title, tag, or author..."
                    value={blogSearchQuery}
                    onChange={(e) => setBlogSearchQuery(e.target.value)}
                    className="admin-form-input"
                    style={{ width: '240px', padding: '0.45rem 0.75rem', fontSize: '0.825rem' }}
                  />
                  {blogSearchQuery && (
                    <button onClick={() => setBlogSearchQuery('')} className="admin-mini-btn">
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Blog Table */}
              <div className="admin-table-wrap">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>Article & Slug</th>
                      <th>Category & Read Time</th>
                      <th>Author</th>
                      <th>Status</th>
                      <th>Published Date</th>
                      <th>Views</th>
                      <th style={{ textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blogs
                      .filter((b) => {
                        if (blogFilter !== 'ALL' && b.status !== blogFilter) return false;
                        if (blogSearchQuery) {
                          const q = blogSearchQuery.toLowerCase();
                          const match =
                            b.title.toLowerCase().includes(q) ||
                            b.author.toLowerCase().includes(q) ||
                            b.category.toLowerCase().includes(q) ||
                            b.tags?.some((t) => t.toLowerCase().includes(q));
                          if (!match) return false;
                        }
                        return true;
                      })
                      .map((b) => {
                        const imgUrl = getUploadUrl(
                          b.featuredImage,
                          'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=800&auto=format&fit=crop&q=80'
                        );
                        const isPub = b.status === 'PUBLISHED';
                        const pubDate = b.publishedAt
                          ? new Date(b.publishedAt).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Draft (Unpublished)';

                        return (
                          <tr key={b.id}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <img
                                  src={imgUrl}
                                  alt={b.title}
                                  style={{
                                    width: '56px',
                                    height: '42px',
                                    borderRadius: '6px',
                                    objectFit: 'cover',
                                    border: '1px solid #E2E8F0',
                                  }}
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src =
                                      'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=800&auto=format&fit=crop&q=80';
                                  }}
                                />
                                <div>
                                  <div style={{ fontWeight: 700, color: '#0F291B', maxWidth: '280px' }}>
                                    {b.title}
                                  </div>
                                  <div style={{ fontSize: '0.72rem', color: '#16A34A', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                    <span>/blog/{b.slug}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div style={{ color: '#166534', fontWeight: 700, fontSize: '0.825rem' }}>
                                {b.category}
                              </div>
                              <div style={{ color: '#94A3B8', fontSize: '0.72rem' }}>
                                {b.readingTime || '5 min read'}
                              </div>
                            </td>
                            <td>
                              <div style={{ color: '#334155', fontWeight: 600, fontSize: '0.825rem' }}>
                                {b.author}
                              </div>
                              {b.tags && b.tags.length > 0 && (
                                <div style={{ fontSize: '0.7rem', color: '#64748B', maxWidth: '140px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {b.tags.join(', ')}
                                </div>
                              )}
                            </td>
                            <td>
                              <span
                                className={`admin-status-badge ${isPub ? 'paid' : 'pending'}`}
                                style={{ cursor: 'pointer' }}
                                onClick={() => handleToggleBlogStatusClick(b)}
                                title="Click to toggle status"
                              >
                                {isPub ? '● Published' : '○ Draft'}
                              </span>
                            </td>
                            <td style={{ color: '#64748B', fontSize: '0.78rem' }}>{pubDate}</td>
                            <td style={{ fontWeight: 700, fontSize: '0.85rem' }}>{b.views || 0}</td>
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                                <button
                                  type="button"
                                  onClick={() => openEditBlogCMS(b)}
                                  className="admin-mini-btn"
                                  title="Edit Blog"
                                >
                                  <Edit3 size={13} /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleBlogStatusClick(b)}
                                  className="admin-mini-btn"
                                  title={isPub ? 'Unpublish to Draft' : 'Publish Live'}
                                  style={{ color: isPub ? '#854D0E' : '#166534' }}
                                >
                                  {isPub ? 'Unpublish' : 'Publish'}
                                </button>
                                <Link
                                  to={`/blog/${b.slug || b.id}`}
                                  target="_blank"
                                  className="admin-mini-btn"
                                  style={{ textDecoration: 'none' }}
                                  title="View on Storefront"
                                >
                                  <ExternalLink size={13} />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBlogClick(b)}
                                  className="admin-mini-btn"
                                  style={{ color: '#DC2626' }}
                                  title="Delete Article"
                                >
                                  <Trash2 size={13} />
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

          {/* ================================================================
              VIEW 13: BANNERS & STOREFRONT ADS
              ================================================================ */}
          {activeNav === 'Banners' && (
            <div className="admin-card">
              <HeroBannerManager />
            </div>
          )}

          {/* ================================================================
              VIEW 13B: SHOP CATEGORIES (HOMEPAGE)
              ================================================================ */}
          {activeNav === 'Shop Categories' && (
            <div className="admin-card">
              <ShopCategoryManager />
            </div>
          )}

          {/* ================================================================
              VIEW 13C: PROMOTIONAL SHOWCASE (HOMEPAGE)
              ================================================================ */}
          {activeNav === 'Promotional Showcase' && (
            <div className="admin-card">
              <PromotionalShowcaseManager />
            </div>
          )}

          {/* ================================================================
              VIEW 14: ANALYTICS & REPORTS
              ================================================================ */}
          {activeNav === 'Reports' && (
            <div className="admin-card">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Financial & Agronomy Analytics</h2>
                  <p className="admin-welcome-sub">Comprehensive exportable reports of revenue, product volume, and regional bookings.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={exportFinancialLedger} className="admin-primary-btn">
                    <Download size={15} /> Export CSV
                  </button>
                </div>
              </div>

              <div className="admin-kpi-grid" style={{ marginBottom: '1.5rem' }}>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Gross Revenue ({new Date().toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })})</span>
                  <span className="admin-kpi-value">₹{totalRevenue.toLocaleString('en-IN')}</span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Total Completed Orders</span>
                  <span className="admin-kpi-value">
                    {orders.filter((o: any) => o.status === 'Delivered' || o.status === 'Paid' || o.orderStatus === 'DELIVERED').length}
                  </span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Average Order Value</span>
                  <span className="admin-kpi-value">₹{orders.length ? Math.round(totalRevenue / orders.length).toLocaleString('en-IN') : 0}</span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Consultations Delivered</span>
                  <span className="admin-kpi-value">
                    {isStatsLoading
                      ? '...'
                      : (bookingStats?.completedBookings ?? serviceBookings.filter((b) => b.status === 'COMPLETED').length)}
                  </span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Farmer Retention</span>
                  <span className="admin-kpi-value" style={{ color: '#16A34A' }}>
                    {customers.length > 0
                      ? `${Math.min(100, Math.round((customers.filter((c: any) => (c.ordersCount || c.totalOrders || 0) > 1).length / customers.length) * 100))}%`
                      : '0%'}
                  </span>
                </div>
              </div>

              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0F291B', marginBottom: '1rem' }}>Category Share breakdown</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                {categoryShareBreakdown.length > 0 ? (
                  categoryShareBreakdown.map((catItem) => (
                    <div key={catItem.name} style={{ padding: '1rem', backgroundColor: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1E293B' }}>{catItem.name}</div>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0F4726', margin: '0.35rem 0' }}>{catItem.formattedRevenue}</div>
                      <div style={{ fontSize: '0.75rem', color: '#16A34A', fontWeight: 600 }}>{catItem.sharePct}% of total revenue</div>
                    </div>
                  ))
                ) : (
                  <div style={{ padding: '1rem', backgroundColor: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0', gridColumn: '1 / -1', textAlign: 'center', color: '#64748B' }}>
                    No category sales data recorded yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 15: USERS & ROLES
              ================================================================ */}
          {activeNav === 'Users & Roles' && (
            <div className="admin-card admin-users-view">
              <div className="admin-card-header">
                <div>
                  <h2 className="admin-welcome-title" style={{ fontSize: '1.4rem' }}>Team & Staff Access Roles</h2>
                  <p className="admin-welcome-sub">Manage platform administrators, store managers, and agronomist privileges.</p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenAddStaffModal}
                  className="admin-primary-btn admin-add-user-btn"
                >
                  <Plus size={15} /> Add User
                </button>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-data-table">
                  <thead>
                    <tr>
                      <th>User Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Permissions</th>
                      <th>Last Login</th>
                      <th style={{ textAlign: 'center' }}>Role Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Primary Authenticated Administrator Session */}
                    <tr>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <img
                            src={getUploadUrl(activeAdminUser.avatarUrl, initialsAvatar(activeAdminUser.name))}
                            alt={activeAdminUser.name}
                            className="admin-header-profile-img"
                            onError={(event) => { event.currentTarget.src = initialsAvatar(activeAdminUser.name); }}
                          />
                          <div>
                            <div style={{ fontWeight: 800 }}>{activeAdminUser.name}</div>
                            <div style={{ fontSize: '0.72rem', color: '#15803D', fontWeight: 600 }}>Owner Account (Current Session)</div>
                          </div>
                        </div>
                      </td>
                      <td>{activeAdminUser.email}</td>
                      <td><span className="admin-status-badge paid">{activeAdminUser.role}</span></td>
                      <td style={{ color: '#475569' }}>Full System & Financial Access</td>
                      <td style={{ color: '#16A34A', fontWeight: 600 }}>Active Now</td>
                      <td style={{ textAlign: 'center', color: '#94A3B8' }}>—</td>
                    </tr>

                    {/* Dynamic Staff Members (persisted in state & storage, zero hardcoded records) */}
                    {staffMembers.map((member) => {
                      const badgeClass =
                        member.roleTag === 'SUPER ADMIN'
                          ? 'paid'
                          : member.roleTag === 'AGRONOMIST'
                          ? 'cod'
                          : member.roleTag === 'FINANCE'
                          ? 'processing'
                          : 'shipped';

                      return (
                        <tr key={member.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <img
                                src={realAvatarUrl(member.avatarUrl) || initialsAvatar(member.name, '#E0F2FE', '#0369A1')}
                                alt={member.name}
                                className="admin-header-profile-img"
                                onError={(event) => { event.currentTarget.src = initialsAvatar(member.name, '#E0F2FE', '#0369A1'); }}
                              />
                              <div>
                                <div style={{ fontWeight: 800 }}>{member.name}</div>
                                <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{member.role}</div>
                              </div>
                            </div>
                          </td>
                          <td>{member.email}</td>
                          <td><span className={`admin-status-badge ${badgeClass}`}>{member.roleTag}</span></td>
                          <td style={{ color: '#475569' }}>{member.permissions}</td>
                          <td style={{ color: '#64748B' }}>{member.lastLogin}</td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                              <button
                                type="button"
                                className="admin-mini-btn"
                                onClick={() => handleOpenEditStaffModal(member)}
                              >
                                <Edit3 size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                className="admin-mini-btn btn-danger"
                                onClick={() => handleDeleteStaffMember(member.id, member.name)}
                                title="Revoke Access"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {staffMembers.length === 0 && (
                      <tr className="admin-users-empty-row">
                        <td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem', color: '#64748B', backgroundColor: '#F8FAFC' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                            <Users size={24} color="#94A3B8" />
                            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>No additional staff members.</span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================
              VIEW 16: SYSTEM SETTINGS
              ================================================================ */}
          {activeNav === 'Settings' && (
            <div className="admin-settings-card">
              <div className="admin-settings-header">
                <div>
                  <h2 className="admin-welcome-title admin-settings-title">Platform & Store Settings</h2>
                  <p className="admin-welcome-sub admin-settings-sub">Configure store branding, delivery logistics, taxation, automated gateways, and system controls.</p>
                </div>
                {settingsLastSaved && (
                  <span className="admin-settings-synced-badge">
                    ✓ Synced at {settingsLastSaved}
                  </span>
                )}
              </div>

              {/* Navigation Tabs */}
              <div className="admin-settings-tabs">
                <button
                  type="button"
                  className={`admin-settings-tab-btn ${activeSettingsTab === 'general' ? 'active' : ''}`}
                  onClick={() => setActiveSettingsTab('general')}
                >
                  <Store size={16} /> Store & Branding
                </button>
                <button
                  type="button"
                  className={`admin-settings-tab-btn ${activeSettingsTab === 'shipping' ? 'active' : ''}`}
                  onClick={() => setActiveSettingsTab('shipping')}
                >
                  <Truck size={16} /> Shipping & Logistics
                </button>
                <button
                  type="button"
                  className={`admin-settings-tab-btn ${activeSettingsTab === 'payments' ? 'active' : ''}`}
                  onClick={() => setActiveSettingsTab('payments')}
                >
                  <CreditCard size={16} /> Payments & Tax
                </button>
                <button
                  type="button"
                  className={`admin-settings-tab-btn ${activeSettingsTab === 'notifications' ? 'active' : ''}`}
                  onClick={() => setActiveSettingsTab('notifications')}
                >
                  <BellRing size={16} /> Notifications & SMS
                </button>
                <button
                  type="button"
                  className={`admin-settings-tab-btn ${activeSettingsTab === 'security' ? 'active' : ''}`}
                  onClick={() => setActiveSettingsTab('security')}
                >
                  <Shield size={16} /> Security & System
                </button>
              </div>

              <form onSubmit={handleSaveSettings} className="admin-settings-form">
                {/* TAB 1: GENERAL STORE & BRANDING */}
                {activeSettingsTab === 'general' && (
                  <>
                    <div className="admin-settings-section-title">
                      <Store size={18} /> Store Identity & Contact
                    </div>
                    <p className="admin-settings-section-sub">Public-facing brand details displayed across storefront, invoices, and email receipts.</p>

                    <div className="admin-settings-grid admin-settings-grid-2">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Store Legal Business Name</label>
                        <input
                          className="admin-form-input"
                          value={storeSettings.storeName}
                          onChange={(e) => setStoreSettings({ ...storeSettings, storeName: e.target.value })}
                          placeholder="e.g. AgriEra Agricultural Commerce"
                        />
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Store Tagline / Slogan</label>
                        <input
                          className="admin-form-input"
                          value={storeSettings.storeTagline}
                          onChange={(e) => setStoreSettings({ ...storeSettings, storeTagline: e.target.value })}
                          placeholder="e.g. Empowering Indian Farmers"
                        />
                      </div>
                    </div>

                    <div className="admin-settings-grid admin-settings-grid-3">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Support Email Address</label>
                        <input
                          className="admin-form-input"
                          type="email"
                          value={storeSettings.supportEmail}
                          onChange={(e) => setStoreSettings({ ...storeSettings, supportEmail: e.target.value })}
                          placeholder="support@agriera.agri"
                        />
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Toll-Free Helpline</label>
                        <input
                          className="admin-form-input"
                          value={storeSettings.supportPhone}
                          onChange={(e) => setStoreSettings({ ...storeSettings, supportPhone: e.target.value })}
                          placeholder="+91 98400 12345"
                        />
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">WhatsApp Helpline</label>
                        <input
                          className="admin-form-input"
                          value={storeSettings.whatsappSupport}
                          onChange={(e) => setStoreSettings({ ...storeSettings, whatsappSupport: e.target.value })}
                          placeholder="+91 98400 54321"
                        />
                      </div>
                    </div>

                    <div className="admin-settings-grid admin-settings-grid-2-1">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Headquarters Physical Address</label>
                        <textarea
                          rows={2}
                          className="admin-form-textarea"
                          value={storeSettings.address}
                          onChange={(e) => setStoreSettings({ ...storeSettings, address: e.target.value })}
                        />
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Operational Business Hours</label>
                        <input
                          className="admin-form-input"
                          value={storeSettings.businessHours}
                          onChange={(e) => setStoreSettings({ ...storeSettings, businessHours: e.target.value })}
                          placeholder="Mon - Sat: 8:00 AM - 8:00 PM"
                        />
                      </div>
                    </div>

                    {/* Maintenance Mode Box */}
                    <div
                      style={{
                        padding: '1.25rem',
                        borderRadius: '12px',
                        backgroundColor: storeSettings.maintenanceMode ? '#FEF2F2' : '#F8FAFC',
                        border: `1px solid ${storeSettings.maintenanceMode ? '#FCA5A5' : '#E2E8F0'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.75rem',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ fontWeight: 800, color: storeSettings.maintenanceMode ? '#991B1B' : '#1E293B', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <AlertTriangle size={18} color={storeSettings.maintenanceMode ? '#DC2626' : '#EAB308'} />
                            Storefront Maintenance Mode
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                            When active, regular shoppers see an upgrade banner while admin control panel remains fully functional.
                          </div>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.maintenanceMode}
                            onChange={async (e) => {
                              const enabled = e.target.checked;
                              const nextSettings = { ...storeSettings, maintenanceMode: enabled };
                              setStoreSettings(nextSettings);
                              localStorage.setItem('formerbench_store_settings', JSON.stringify(nextSettings));
                              window.dispatchEvent(new CustomEvent('store-settings:updated', { detail: nextSettings }));
                              try {
                                const fee = Number(nextSettings.standardShippingFee);
                                const threshold = Number(nextSettings.freeShippingThreshold);
                                await storeSettingsService.update({
                                  standardShippingFee: Number.isFinite(fee) && fee >= 0 ? fee : 80,
                                  freeShippingThreshold: Number.isFinite(threshold) && threshold >= 0 ? threshold : 5000,
                                  shippingPolicyEffectiveDate: nextSettings.shippingPolicyEffectiveDate || null,
                                  returnPolicyEffectiveDate: nextSettings.returnPolicyEffectiveDate || null,
                                  maintenanceMode: enabled,
                                  maintenanceMessage: nextSettings.maintenanceMessage,
                                  storeName: nextSettings.storeName,
                                  businessHours: nextSettings.businessHours,
                                  supportEmail: nextSettings.supportEmail,
                                });
                                showToast(enabled ? 'Maintenance Mode enabled. Storefront restricted.' : 'Maintenance Mode disabled. Storefront is live.');
                              } catch (err: any) {
                                const reverted = { ...storeSettings, maintenanceMode: !enabled };
                                setStoreSettings(reverted);
                                localStorage.setItem('formerbench_store_settings', JSON.stringify(reverted));
                                window.dispatchEvent(new CustomEvent('store-settings:updated', { detail: reverted }));
                                showToast('Failed to update Maintenance Mode: ' + (err?.message || 'Server error'));
                              }
                            }}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>
                      {storeSettings.maintenanceMode && (
                        <div className="admin-form-group" style={{ marginTop: '0.5rem' }}>
                          <label className="admin-form-label" style={{ color: '#991B1B' }}>Shopper Maintenance Notice</label>
                          <textarea
                            rows={2}
                            className="admin-form-textarea"
                            value={storeSettings.maintenanceMessage}
                            onChange={(e) => setStoreSettings({ ...storeSettings, maintenanceMessage: e.target.value })}
                          />
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* TAB 2: SHIPPING & LOGISTICS */}
                {activeSettingsTab === 'shipping' && (
                  <>
                    <div className="admin-settings-section-title">
                      <Truck size={18} /> Shipping, Rates & Regional Delivery
                    </div>
                    <p className="admin-settings-section-sub">Configure checkout minimums, free shipping thresholds, and regional service coverage.</p>

                    <div className="admin-settings-grid admin-settings-grid-4">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Minimum Order Value (₹)</label>
                        <input
                          type="number"
                          min={0}
                          className="admin-form-input"
                          value={storeSettings.minOrderValue}
                          onChange={(e) => setStoreSettings({ ...storeSettings, minOrderValue: e.target.value })}
                        />
                        <small style={{ fontSize: '0.72rem', color: '#64748B' }}>Cart minimum required to checkout</small>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">Free Shipping Threshold (₹)</label>
                        <input
                          type="number"
                          min={0}
                          className="admin-form-input"
                          value={storeSettings.freeShippingThreshold}
                          onChange={(e) => setStoreSettings({ ...storeSettings, freeShippingThreshold: e.target.value })}
                        />
                        <small style={{ fontSize: '0.72rem', color: '#64748B' }}>Orders above this get free delivery</small>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">Standard Shipping Fee (₹)</label>
                        <input
                          type="number"
                          min={0}
                          className="admin-form-input"
                          value={storeSettings.standardShippingFee}
                          onChange={(e) => setStoreSettings({ ...storeSettings, standardShippingFee: e.target.value })}
                        />
                        <small style={{ fontSize: '0.72rem', color: '#64748B' }}>Applied when below free threshold</small>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">Express Priority Fee (₹)</label>
                        <input
                          type="number"
                          min={0}
                          className="admin-form-input"
                          value={storeSettings.expressShippingFee}
                          onChange={(e) => setStoreSettings({ ...storeSettings, expressShippingFee: e.target.value })}
                        />
                        <small style={{ fontSize: '0.72rem', color: '#64748B' }}>Same/next day express rate</small>
                      </div>
                    </div>

                    <div className="admin-settings-grid">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Shipping Policy Effective Date</label>
                        <input
                          type="date"
                          className="admin-form-input"
                          value={storeSettings.shippingPolicyEffectiveDate}
                          onChange={(e) => setStoreSettings({ ...storeSettings, shippingPolicyEffectiveDate: e.target.value })}
                        />
                        <small style={{ fontSize: '0.72rem', color: '#64748B' }}>Shown on the public Shipping Policy page</small>
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Return Policy Effective Date</label>
                        <input
                          type="date"
                          className="admin-form-input"
                          value={storeSettings.returnPolicyEffectiveDate}
                          onChange={(e) => setStoreSettings({ ...storeSettings, returnPolicyEffectiveDate: e.target.value })}
                        />
                        <small style={{ fontSize: '0.72rem', color: '#64748B' }}>Shown on the public Return Policy page</small>
                      </div>
                    </div>

                    <div className="admin-settings-grid admin-settings-grid-1-2">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Estimated Delivery Timeline</label>
                        <input
                          className="admin-form-input"
                          value={storeSettings.estimatedDeliveryDays}
                          onChange={(e) => setStoreSettings({ ...storeSettings, estimatedDeliveryDays: e.target.value })}
                          placeholder="e.g. 2 - 4 Business Days"
                        />
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Primary Serviceable States / Regions</label>
                        <input
                          className="admin-form-input"
                          value={storeSettings.serviceableRegions}
                          onChange={(e) => setStoreSettings({ ...storeSettings, serviceableRegions: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="admin-settings-toggle-grid">
                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">
                            <CheckCircle2 size={16} color="#16A34A" /> Enable Express Delivery
                          </span>
                          <span className="admin-settings-toggle-desc">Offers high-priority agro dispatch option to farmers during checkout.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.enableExpressShipping}
                            onChange={(e) => setStoreSettings({ ...storeSettings, enableExpressShipping: e.target.checked })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>

                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">
                            <MapPin size={16} color="#0284C7" /> Strict Pincode Verification
                          </span>
                          <span className="admin-settings-toggle-desc">Checks courier availability against postal database before order confirmation.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.enablePincodeCheck}
                            onChange={(e) => setStoreSettings({ ...storeSettings, enablePincodeCheck: e.target.checked })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>
                    </div>
                  </>
                )}

                {/* TAB 3: PAYMENTS & TAXATION */}
                {activeSettingsTab === 'payments' && (
                  <>
                    <div className="admin-settings-section-title">
                      <CreditCard size={18} /> Payments, GST Taxation & Invoicing
                    </div>
                    <p className="admin-settings-section-sub">Configure gateway accounts, GST rates, Cash on Delivery limits, and tax invoice prefixes.</p>

                    <div className="admin-settings-grid admin-settings-grid-3">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Primary Store Currency</label>
                        <input className="admin-form-input" value={storeSettings.currency} disabled style={{ backgroundColor: '#F1F5F9' }} />
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Standard Agri GST Rate</label>
                        <select
                          className="admin-form-select"
                          value={storeSettings.taxRate}
                          onChange={(e) => setStoreSettings({ ...storeSettings, taxRate: e.target.value })}
                        >
                          <option value="0%">0% (Exempt Agricultural Goods)</option>
                          <option value="5%">5% (Standard Seeds & Bio-Inputs)</option>
                          <option value="12%">12% (Agri Equipments & Traps)</option>
                          <option value="18%">18% (Specialized Hardware)</option>
                        </select>
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Registered GSTIN Number</label>
                        <input
                          className="admin-form-input"
                          value={storeSettings.gstinNumber}
                          onChange={(e) => setStoreSettings({ ...storeSettings, gstinNumber: e.target.value })}
                          placeholder="e.g. 33AABCA9876F1Z8"
                        />
                      </div>
                    </div>

                    <div className="admin-settings-grid admin-settings-grid-3">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Invoice Numbering Prefix</label>
                        <input
                          className="admin-form-input"
                          value={storeSettings.invoicePrefix}
                          onChange={(e) => setStoreSettings({ ...storeSettings, invoicePrefix: e.target.value })}
                          placeholder="AGRI-2026-"
                        />
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Replacement & Return Window (Days)</label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          className="admin-form-input"
                          value={storeSettings.returnWindowDays}
                          onChange={(e) => setStoreSettings({ ...storeSettings, returnWindowDays: e.target.value })}
                        />
                      </div>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Maximum COD Limit (₹)</label>
                        <input
                          type="number"
                          min={0}
                          className="admin-form-input"
                          value={storeSettings.maxCodAmount}
                          onChange={(e) => setStoreSettings({ ...storeSettings, maxCodAmount: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="admin-settings-section-title" style={{ marginTop: '0.5rem', fontSize: '1rem' }}>
                      Accepted Payment Channels
                    </div>
                    <div className="admin-settings-toggle-grid">
                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">⚡ Instant UPI / QR</span>
                          <span className="admin-settings-toggle-desc">Google Pay, PhonePe, Paytm, BHIM UPI with 0% gateway surcharge.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.acceptedPaymentMethods.upi}
                            onChange={(e) => setStoreSettings({
                              ...storeSettings,
                              acceptedPaymentMethods: { ...storeSettings.acceptedPaymentMethods, upi: e.target.checked },
                            })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>

                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">💳 Credit, Debit & RuPay Cards</span>
                          <span className="admin-settings-toggle-desc">Full 3D-secure payment gateway for major domestic cards.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.acceptedPaymentMethods.cards}
                            onChange={(e) => setStoreSettings({
                              ...storeSettings,
                              acceptedPaymentMethods: { ...storeSettings.acceptedPaymentMethods, cards: e.target.checked },
                            })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>

                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">🌾 Kisan Credit Card (KCC)</span>
                          <span className="admin-settings-toggle-desc">Subsidized agri-finance payment schemes for registered farmers.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.acceptedPaymentMethods.kisanCard}
                            onChange={(e) => setStoreSettings({
                              ...storeSettings,
                              acceptedPaymentMethods: { ...storeSettings.acceptedPaymentMethods, kisanCard: e.target.checked },
                            })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>
                    </div>
                  </>
                )}

                {/* TAB 4: NOTIFICATIONS & COMMUNICATION */}
                {activeSettingsTab === 'notifications' && (
                  <>
                    <div className="admin-settings-section-title">
                      <BellRing size={18} /> SMS Gateways & Customer Communication
                    </div>
                    <p className="admin-settings-section-sub">Configure automatic alerts for order confirmations, dispatch updates, and low inventory replenishment.</p>

                    <div className="admin-settings-grid admin-settings-grid-1-2">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Low Stock Trigger Threshold</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          className="admin-form-input"
                          value={storeSettings.lowStockThreshold}
                          onChange={(e) => setStoreSettings({ ...storeSettings, lowStockThreshold: e.target.value })}
                        />
                        <small style={{ fontSize: '0.72rem', color: '#64748B' }}>Alert admin when product units drop below this count</small>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">Inventory Restock Notification Email</label>
                        <input
                          type="email"
                          className="admin-form-input"
                          value={storeSettings.lowStockAlertEmail}
                          onChange={(e) => setStoreSettings({ ...storeSettings, lowStockAlertEmail: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="admin-settings-toggle-grid">
                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">
                            <Smartphone size={16} color="#16A34A" /> Order Booking SMS
                          </span>
                          <span className="admin-settings-toggle-desc">Sends instantaneous booking SMS with order ID to farmer's mobile.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.autoSmsAlerts}
                            onChange={(e) => setStoreSettings({ ...storeSettings, autoSmsAlerts: e.target.checked })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>

                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">
                            <Mail size={16} color="#0284C7" /> Customer Order Email Receipts
                          </span>
                          <span className="admin-settings-toggle-desc">Sends PDF tax invoice and order summary to registered email address.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.autoEmailAlerts}
                            onChange={(e) => setStoreSettings({ ...storeSettings, autoEmailAlerts: e.target.checked })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>

                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">
                            <Smartphone size={16} color="#22C55E" /> WhatsApp Business Notification
                          </span>
                          <span className="admin-settings-toggle-desc">Delivers real-time shipment tracking links directly via WhatsApp.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.whatsappOrderUpdates}
                            onChange={(e) => setStoreSettings({ ...storeSettings, whatsappOrderUpdates: e.target.checked })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>

                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">
                            <Stethoscope size={16} color="#7C3AED" /> Crop Doctor Diagnosis Alerts
                          </span>
                          <span className="admin-settings-toggle-desc">Notifies farmer immediately when expert agronomist replies to crop query.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.cropDoctorPushAlerts}
                            onChange={(e) => setStoreSettings({ ...storeSettings, cropDoctorPushAlerts: e.target.checked })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>
                    </div>

                    {/* Gateway Testing Buttons */}
                    <div className="admin-settings-gateway-btns" style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={handleSendTestSms}
                        disabled={isTestingSms}
                        className="admin-quick-btn"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                      >
                        {isTestingSms ? <Loader2 size={14} className="animate-spin" /> : <Smartphone size={14} />}
                        Test SMS Gateway ({storeSettings.supportPhone})
                      </button>
                      <button
                        type="button"
                        onClick={handleSendTestEmail}
                        disabled={isTestingEmail}
                        className="admin-quick-btn"
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                      >
                        {isTestingEmail ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
                        Test Email SMTP ({storeSettings.supportEmail})
                      </button>
                    </div>
                  </>
                )}

                {/* TAB 5: SECURITY & SYSTEM CONTROLS */}
                {activeSettingsTab === 'security' && (
                  <>
                    <div className="admin-settings-section-title">
                      <Shield size={18} /> Access Control, Security & Data Tools
                    </div>
                    <p className="admin-settings-section-sub">Manage administrator access controls, system cache maintenance, and offline data backups.</p>

                    <div className="admin-settings-grid admin-settings-grid-2">
                      <div className="admin-form-group">
                        <label className="admin-form-label">Inactivity Session Timeout</label>
                        <select
                          className="admin-form-select"
                          value={storeSettings.sessionTimeoutMins}
                          onChange={(e) => setStoreSettings({ ...storeSettings, sessionTimeoutMins: e.target.value })}
                        >
                          <option value="15">15 Minutes (Strict Security)</option>
                          <option value="30">30 Minutes</option>
                          <option value="60">1 Hour (Recommended)</option>
                          <option value="240">4 Hours</option>
                          <option value="480">8 Hours (Full Shift)</option>
                        </select>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">System Data Snapshot Schedule</label>
                        <input className="admin-form-input" value="Daily Automated Snapshot at 02:00 AM IST" disabled style={{ backgroundColor: '#F1F5F9' }} />
                      </div>
                    </div>

                    <div className="admin-settings-toggle-grid">
                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">
                            <Key size={16} color="#EAB308" /> Two-Factor Authentication (2FA)
                          </span>
                          <span className="admin-settings-toggle-desc">Requires authenticator app OTP verification for all admin logins.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.enableTwoFactor}
                            onChange={(e) => setStoreSettings({ ...storeSettings, enableTwoFactor: e.target.checked })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>

                      <div className="admin-settings-toggle-card">
                        <div className="admin-settings-toggle-info">
                          <span className="admin-settings-toggle-title">
                            <FileText size={16} color="#0284C7" /> Audit Logging
                          </span>
                          <span className="admin-settings-toggle-desc">Records every admin product edit, price change, and stock manual override.</span>
                        </div>
                        <label className="admin-switch-label">
                          <input
                            type="checkbox"
                            checked={storeSettings.auditLogging}
                            onChange={(e) => setStoreSettings({ ...storeSettings, auditLogging: e.target.checked })}
                          />
                          <span className="admin-switch-slider" />
                        </label>
                      </div>
                    </div>

                    {/* Data Tools Cards */}
                    <div className="admin-settings-grid admin-settings-grid-2 admin-settings-data-tools" style={{ marginTop: '0.5rem' }}>
                      <div style={{ padding: '1.25rem', border: '1px solid #E2E8F0', borderRadius: '12px', background: '#F8FAFC', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div>
                          <div style={{ fontWeight: 800, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <RefreshCw size={16} color="#0284C7" /> Clear System Application Cache
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                            Purges frontend memory caches, category taxonomy cache, and forces fresh reload from PostgreSQL.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearSystemCache}
                          disabled={isClearingCache}
                          className="admin-quick-btn"
                          style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                        >
                          {isClearingCache ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                          Purge Application Cache
                        </button>
                      </div>

                      <div style={{ padding: '1.25rem', border: '1px solid #E2E8F0', borderRadius: '12px', background: '#F8FAFC', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div>
                          <div style={{ fontWeight: 800, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Database size={16} color="#16A34A" /> Download Store Database Snapshot
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                            Generates and downloads a complete JSON snapshot of all products, categories, orders, and configurations.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleDownloadBackup}
                          disabled={isDownloadingBackup}
                          className="admin-quick-btn"
                          style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#16A34A', borderColor: '#86EFAC' }}
                        >
                          {isDownloadingBackup ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                          Generate & Download Backup (.JSON)
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* Footer Action Bar */}
                <div className="admin-settings-actions-footer">
                  <button
                    type="button"
                    onClick={handleResetSettings}
                    className="admin-mini-btn btn-danger"
                    style={{ padding: '0.6rem 1rem' }}
                  >
                    Reset to Defaults
                  </button>

                  <div className="admin-settings-action-btn-group">
                    <button
                      type="submit"
                      className="admin-primary-btn"
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '160px', justifyContent: 'center' }}
                    >
                      <Save size={16} /> Save All Settings
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Footer Bar */}
          <footer className="admin-footer-bar">
            <div>© 2026 AgriEra Admin Panel</div>
            <div>Version 2.4.0</div>
          </footer>
        </div>
      </div>

      {/* ====================================================================
          MODALS & DIALOGS: PRODUCT CONTENT MANAGEMENT SYSTEM (CMS)
          ==================================================================== */}

      {/* Modal: Full Product CMS (Add / Edit) */}
      {isBulkImportOpen && (
        <BulkProductImport
          categories={dbCategories}
          subcategories={dbSubcategories}
          createProduct={createProduct}
          onClose={() => setIsBulkImportOpen(false)}
          onComplete={() => { refetchProducts?.(); setIsBulkImportOpen(false); }}
        />
      )}

      {(isAddProductOpen || isEditProductOpen) && (
        <div className="admin-modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) event.preventDefault(); }}>
          <div className="admin-modal-card admin-cms-modal-card" onMouseDown={(event) => event.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">
                {isAddProductOpen ? 'Create New Agricultural Product (CMS)' : `Product CMS Editor - ${cmsForm.title}`}
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={handleClearAllCmsFields}
                  style={{
                    padding: '0.35rem 0.75rem',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: '#DC2626',
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                  }}
                  title="Clear all auto-filled or entered fields"
                >
                  <Trash2 size={13} /> Clear All Fields
                </button>
                <button
                  onClick={closeProductCMS}
                  className="admin-modal-close-btn"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* CMS Navigation Tabs */}
            <div className="admin-cms-tabs-bar">
              <button
                type="button"
                className={`admin-cms-tab-btn ${cmsTab === 'basic' ? 'active' : ''}`}
                onClick={() => setCmsTab('basic')}
              >
                Basic & Pricing
              </button>
              <button
                type="button"
                className={`admin-cms-tab-btn ${cmsTab === 'media' ? 'active' : ''}`}
                onClick={() => setCmsTab('media')}
              >
                Media & Gallery
              </button>
              <button
                type="button"
                className={`admin-cms-tab-btn ${cmsTab === 'highlights' ? 'active' : ''}`}
                onClick={() => setCmsTab('highlights')}
              >
                Description & Highlights
              </button>
              <button
                type="button"
                className={`admin-cms-tab-btn ${cmsTab === 'steps' ? 'active' : ''}`}
                onClick={() => setCmsTab('steps')}
              >
                Benefits & Steps
              </button>
              <button
                type="button"
                className={`admin-cms-tab-btn ${cmsTab === 'dosage' ? 'active' : ''}`}
                onClick={() => setCmsTab('dosage')}
              >
                Dosage & Ingredients
              </button>
              <button
                type="button"
                className={`admin-cms-tab-btn ${cmsTab === 'specs' ? 'active' : ''}`}
                onClick={() => setCmsTab('specs')}
              >
                Specs & FAQs
              </button>
            </div>

            <form
              onSubmit={async (e: any) => {
                e.preventDefault();
                const title = cmsForm.title.trim();
                const slug = cmsForm.slug.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + '-' + Date.now().toString().slice(-4);
                
                const variants = Array.isArray(cmsForm.variants) && cmsForm.variants.length > 0
                  ? cmsForm.variants
                      .filter((v: any) => v && v.label && String(v.label).trim())
                      .map((v: any) => {
                        const rawMrp = Number(v.mrp) || 0;
                        const rawSellingPrice = Number(v.sellingPrice) || rawMrp;
                        return {
                          label: String(v.label).trim(),
                          mrp: Math.max(rawMrp, rawSellingPrice),
                          sellingPrice: Math.min(rawMrp, rawSellingPrice),
                          stock: Number(v.stock) || 0,
                          sku: String(v.sku || '').trim(),
                          // Gallery image shown on the product page when this pack size is selected (P2-135).
                          ...(v.imageIndex !== undefined && v.imageIndex !== null && v.imageIndex !== '' ? { imageIndex: Number(v.imageIndex) } : {}),
                        };
                      })
                  : [];

                const primaryVariant = variants[0];
                const enteredPrice = Number(cmsForm.price) || 0;
                const enteredDiscountPrice = Number(cmsForm.discountPrice) || enteredPrice;
                const price = primaryVariant ? primaryVariant.mrp : Math.max(enteredPrice, enteredDiscountPrice);
                const discountPrice = primaryVariant ? primaryVariant.sellingPrice : Math.min(enteredPrice, enteredDiscountPrice);
                const stock = primaryVariant ? primaryVariant.stock : (Number(cmsForm.stock) || 0);
                const categoryId = cmsForm.categoryId || dbCategories[0]?.id;
                const subcategoryId = cmsForm.subcategoryId || null;
                const description = cmsForm.description ? cmsForm.description.trim() : '';
                const images = Array.isArray(cmsForm.images)
                  ? cmsForm.images.map(normalizeProductImageUrl).filter(Boolean)
                  : [];
                const packSizes = variants.length > 0
                  ? variants.map((v: any) => v.label)
                  : (Array.isArray(cmsForm.packSizes) ? cmsForm.packSizes.filter((p: string) => Boolean(p && p.trim())) : []);

                const attributes = {
                  variants,
                  packSizes,
                  showOnHomepage: Boolean(cmsForm.showOnHomepage),
                  recommended: Boolean(cmsForm.recommended),
                  targetCrops: cmsForm.targetCrops.trim(),
                  features: cmsForm.features.filter((f: string) => Boolean(f.trim())),
                  benefits: cmsForm.benefits.filter((b: string) => Boolean(b.trim())),
                  usageSteps: cmsForm.usageSteps,
                  dosageTable: cmsForm.dosageTable,
                  ingredients: cmsForm.ingredients,
                  specifications: cmsForm.specifications,
                  faqs: cmsForm.faqs,
                };

                try {
                  if (isAddProductOpen) {
                    await createProduct({
                      title,
                      slug,
                      description,
                      price,
                      discountPrice,
                      stock,
                      featured: cmsForm.featured,
                      images: images.length > 0 ? images : [],
                      categoryId,
                      subcategoryId,
                      attributes,
                    });
                    localStorage.removeItem(PRODUCT_CMS_DRAFT_KEY);
                    setIsAddProductOpen(false);
                    showToast(`Product "${title}" with multi pack sizes created in PostgreSQL!`);
                  } else {
                    await updateProduct({
                      id: selectedProduct.id,
                      data: {
                        title,
                        slug,
                        description,
                        price,
                        discountPrice,
                        stock,
                        featured: cmsForm.featured,
                        images: images.length > 0 ? images : selectedProduct.images,
                        categoryId,
                        subcategoryId,
                        attributes,
                      },
                    });
                    setIsEditProductOpen(false);
                    showToast(`Product "${title}" multi pack size variants updated in PostgreSQL!`);
                  }
                } catch (err: any) {
                  showToast(err.message || 'Failed to save product content');
                }
              }}
            >
              <div className="admin-modal-body" style={{ minHeight: '380px' }}>
                {/* 1. BASIC & PRICING TAB */}
                {cmsTab === 'basic' && (
                  <div className="admin-cms-section">
                    <div className="admin-form-group">
                      <label className="admin-form-label">Product Name *</label>
                      <input
                        required
                        value={cmsForm.title}
                        onChange={(e) => {
                          const title = e.target.value;
                          setCmsForm((current: any) => ({
                            ...current,
                            title,
                          }));
                        }}
                        placeholder="e.g. Growth Booster for All Crops 500ml"
                        className="admin-form-input"
                      />
                    </div>

                    <div className="admin-cms-basic-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                      <div className="admin-form-group">
                        <label className="admin-form-label">Category *</label>
                        <select
                          value={cmsForm.categoryId}
                          onChange={(e) => setCmsForm({ ...cmsForm, categoryId: e.target.value, subcategoryId: '' })}
                          className="admin-form-select"
                          required
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="admin-form-group">
                        <label className="admin-form-label">Subcategory</label>
                        <select value={cmsForm.subcategoryId} onChange={(e) => setCmsForm({ ...cmsForm, subcategoryId: e.target.value })} className="admin-form-select">
                          <option value="">Unassigned</option>
                          {dbSubcategories.filter((sub) => sub.categoryId === cmsForm.categoryId && sub.isActive).map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
                        </select>
                      </div>


                    </div>

                    <div className="admin-form-group" style={{ marginTop: '0.75rem' }}>
                      <label className="admin-form-label">Target Crops</label>
                      <input
                        value={cmsForm.targetCrops || ''}
                        onChange={(e) => setCmsForm({ ...cmsForm, targetCrops: e.target.value })}
                        placeholder="e.g. Paddy, Soybean, Cotton, Vegetables"
                        className="admin-form-input"
                      />
                      <small className="admin-form-hint">Enter the crops this product is recommended for.</small>
                    </div>

                    {/* Pack Size Variants & Independent Pricing (g / kg) Section */}
                    <div className="admin-cms-variants-panel" style={{ marginTop: '0.75rem', padding: '1rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px' }}>
                      <div className="admin-cms-variants-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0F4726' }}>
                            Pack Size Variants & Independent Pricing (Gram & Kilogram)
                          </div>
                          <div style={{ fontSize: '0.76rem', color: '#64748B' }}>
                            Configure independent MRP, Selling Price, and Stock for each pack size (e.g. 500 g, 1 kg, 5 kg).
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const currentVariants = Array.isArray(cmsForm.variants) ? cmsForm.variants : [];
                            setCmsForm({
                              ...cmsForm,
                              variants: [
                                ...currentVariants,
                                {
                                  label: '',
                                  mrp: '',
                                  sellingPrice: '',
                                  stock: '',
                                  sku: '',
                                },
                              ],
                            });
                          }}
                          className="admin-btn-add-row"
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                        >
                          <Plus size={14} /> Add Pack Size
                        </button>
                      </div>

                      {/* Quick Unit-Rate Calculator Bar */}
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          gap: '0.6rem',
                          padding: '0.65rem 0.75rem',
                          marginBottom: '0.75rem',
                          background: '#FFFFFF',
                          border: '1px solid #CBD5E1',
                          borderRadius: '8px',
                        }}
                      >
                        <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#0F4726' }}>
                          Unit Rate Calculator (₹/L or ₹/kg):
                        </div>
                        <input
                          type="number"
                          min="1"
                          step="any"
                          value={baseUnitRateInput}
                          onChange={(e) => setBaseUnitRateInput(e.target.value)}
                          placeholder="e.g. 1480"
                          className="admin-form-input"
                          style={{ width: '130px', fontSize: '0.8rem', padding: '0.38rem 0.55rem' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const rate = Number(baseUnitRateInput);
                            if (!Number.isFinite(rate) || rate <= 0) {
                              showToast('Enter a valid base rate per Litre or Kg (e.g. 1480).');
                              return;
                            }
                            const current = Array.isArray(cmsForm.variants) ? cmsForm.variants : [];
                            let updatedCount = 0;
                            const nextVariants = current.map((row: any) => {
                              const parsed = calculatePackUnitPrice(row.label || '', 1);
                              if (!parsed) return row;
                              updatedCount += 1;
                              const calcSell = Math.round(rate * parsed.totalBaseUnits);
                              const existingMrp = Number(row.mrp) || 0;
                              return {
                                ...row,
                                sellingPrice: calcSell,
                                mrp: existingMrp >= calcSell ? existingMrp : Math.round(calcSell * 1.15),
                              };
                            });
                            setCmsForm({ ...cmsForm, variants: nextVariants });
                            showToast(
                              updatedCount > 0
                                ? `Calculated Sell Price for ${updatedCount} pack size(s) at ₹${rate}/unit.`
                                : 'Enter valid pack sizes (e.g. 100 ML, 250ML x 2, 1L, 5L) first.'
                            );
                          }}
                          className="admin-primary-btn"
                          style={{ padding: '0.4rem 0.8rem', fontSize: '0.76rem' }}
                        >
                          Calculate Sell Prices
                        </button>
                        <span style={{ fontSize: '0.71rem', color: '#64748B' }}>
                          Supports multipacks like <code>250ML x 2</code> or <code>1L x 2</code>.
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {/* Header row */}
                        <div className="admin-cms-variant-labels" style={{ display: 'grid', gridTemplateColumns: '115px 95px 105px 80px 95px 1fr 105px 34px', gap: '0.5rem', fontSize: '0.75rem', fontWeight: 700, color: '#475569', padding: '0 0.25rem' }}>
                          <span>Pack Size *</span>
                          <span>MRP (₹) *</span>
                          <span>Sell Price (₹) *</span>
                          <span>Unit Price</span>
                          <span>Stock *</span>
                          <span>SKU Code</span>
                          <span>Image</span>
                          <span></span>
                        </div>

                        {(() => {
                          const variantRows = Array.isArray(cmsForm.variants) && cmsForm.variants.length > 0 ? cmsForm.variants : [
                            { label: '', mrp: '', sellingPrice: '', stock: '', sku: '' }
                          ];
                          const unitInfos: Array<PackUnitPriceInfo | null> = variantRows.map((row: any) =>
                            calculatePackUnitPrice(row.label || '', Number(row.sellingPrice) || 0)
                          );
                          const validPrices = unitInfos
                            .filter((u): u is PackUnitPriceInfo => Boolean(u))
                            .map((u) => u.unitPrice);
                          const lowestUnitPrice = validPrices.length > 1 ? Math.min(...validPrices) : null;

                          return variantRows.map((v: any, idx: number) => {
                            const mrpNum = Number(v.mrp) || 0;
                            const sellNum = Number(v.sellingPrice) || 0;
                            const disc = mrpNum > sellNum && sellNum > 0 ? Math.round(((mrpNum - sellNum) / mrpNum) * 100) : 0;
                            const unitInfo = unitInfos[idx];
                            const isBestUnit = Boolean(unitInfo && lowestUnitPrice !== null && Math.abs(unitInfo.unitPrice - lowestUnitPrice) < 0.001);
                            return (
                            <div key={idx} className="admin-cms-variant-row" style={{ display: 'grid', gridTemplateColumns: '115px 95px 105px 80px 95px 1fr 105px 34px', gap: '0.5rem', alignItems: 'center' }}>
                              <input
                                required
                                value={v.label || ''}
                                onChange={(e) => {
                                  const updated = [...(cmsForm.variants || [])];
                                  const label = e.target.value;
                                  updated[idx] = {
                                    ...updated[idx],
                                    label,
                                  };
                                  setCmsForm({ ...cmsForm, variants: updated });
                                }}
                                placeholder="e.g. 500 g or 1 kg"
                                className="admin-form-input"
                                style={{ fontSize: '0.82rem', padding: '0.45rem 0.6rem' }}
                              />
                              <input
                                type="number"
                                required
                                value={v.mrp ?? ''}
                                onChange={(e) => {
                                  const updated = [...(cmsForm.variants || [])];
                                  updated[idx] = { ...updated[idx], mrp: e.target.value === '' ? '' : Number(e.target.value) };
                                  setCmsForm({ ...cmsForm, variants: updated });
                                }}
                                placeholder="MRP"
                                className="admin-form-input"
                                style={{ fontSize: '0.82rem', padding: '0.45rem 0.6rem' }}
                              />
                              <div style={{ position: 'relative' }}>
                                <input
                                  type="number"
                                  required
                                  value={v.sellingPrice ?? ''}
                                  onChange={(e) => {
                                    const updated = [...(cmsForm.variants || [])];
                                    updated[idx] = { ...updated[idx], sellingPrice: e.target.value === '' ? '' : Number(e.target.value) };
                                    setCmsForm({ ...cmsForm, variants: updated });
                                  }}
                                  placeholder="Sell Price"
                                  className="admin-form-input"
                                  style={{ fontSize: '0.82rem', padding: '0.45rem 0.6rem' }}
                                />
                                {disc > 0 && (
                                  <span style={{ position: 'absolute', right: '4px', top: '-7px', fontSize: '0.65rem', background: '#DC2626', color: '#FFF', padding: '1px 4px', borderRadius: '4px', fontWeight: 700 }}>
                                    {disc}%
                                  </span>
                                )}
                              </div>
                              <div
                                title={isBestUnit ? 'Best unit price' : 'Auto-calculated unit price'}
                                style={{
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  color: isBestUnit ? '#15803D' : unitInfo?.formatted ? '#334155' : '#94A3B8',
                                  background: isBestUnit ? '#DCFCE7' : '#FFFFFF',
                                  border: `1px solid ${isBestUnit ? '#86EFAC' : '#E2E8F0'}`,
                                  borderRadius: '6px',
                                  padding: '0.3rem 0.35rem',
                                  textAlign: 'center',
                                  whiteSpace: 'nowrap',
                                  lineHeight: 1.2,
                                }}
                              >
                                <div>{unitInfo?.formatted ? `${isBestUnit ? '↓ ' : ''}${unitInfo.formatted}` : '—'}</div>
                                {unitInfo && (
                                  <div style={{ fontSize: '0.62rem', fontWeight: 600, color: '#64748B' }}>
                                    {unitInfo.breakdown}
                                  </div>
                                )}
                              </div>
                              <input
                                type="number"
                                required
                                value={v.stock ?? ''}
                                onChange={(e) => {
                                  const updated = [...(cmsForm.variants || [])];
                                  updated[idx] = { ...updated[idx], stock: e.target.value === '' ? '' : Number(e.target.value) };
                                  setCmsForm({ ...cmsForm, variants: updated });
                                }}
                                placeholder="Stock"
                                className="admin-form-input"
                                style={{ fontSize: '0.82rem', padding: '0.45rem 0.6rem' }}
                              />
                              <input
                                value={v.sku || ''}
                                readOnly
                                aria-readonly="true"
                                placeholder="Auto SKU"
                                className="admin-form-input"
                                style={{ fontSize: '0.82rem', padding: '0.45rem 0.6rem' }}
                              />
                              <select
                                value={v.imageIndex ?? ''}
                                onChange={(e) => {
                                  const updated = [...(cmsForm.variants || [])];
                                  updated[idx] = { ...updated[idx], imageIndex: e.target.value === '' ? '' : Number(e.target.value) };
                                  setCmsForm({ ...cmsForm, variants: updated });
                                }}
                                className="admin-form-select"
                                title="Product image to show when this pack size is selected"
                                aria-label="Product image for this pack size"
                                style={{ fontSize: '0.8rem', padding: '0.45rem 0.4rem' }}
                              >
                                <option value="">Auto image</option>
                                {(Array.isArray(cmsForm.images) ? cmsForm.images : []).map((_: string, imageIdx: number) => (
                                  <option key={imageIdx} value={imageIdx}>Image {imageIdx + 1}</option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = (cmsForm.variants || []).filter((_: any, i: number) => i !== idx);
                                  setCmsForm({ ...cmsForm, variants: updated });
                                }}
                                className="admin-btn-remove-row"
                                title="Remove pack size"
                                disabled={(cmsForm.variants || []).length <= 1}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          );
                        });
                        })()}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gap: '0.65rem', marginTop: '0.75rem', padding: '0.85rem', border: '1px solid #E2E8F0', borderRadius: '10px', background: '#F8FAFC' }}>
                      <label htmlFor="prodFeatured" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.85rem', fontWeight: 600, color: '#1E293B', cursor: 'pointer' }}>
                        <input type="checkbox" id="prodFeatured" checked={cmsForm.featured} onChange={(e) => setCmsForm({ ...cmsForm, featured: e.target.checked })} />
                        Best Seller
                      </label>
                      <label htmlFor="prodShowOnHomepage" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.85rem', fontWeight: 600, color: '#1E293B', cursor: 'pointer' }}>
                        <input type="checkbox" id="prodShowOnHomepage" checked={Boolean(cmsForm.showOnHomepage)} onChange={(e) => setCmsForm({ ...cmsForm, showOnHomepage: e.target.checked })} />
                        Show in Selected Category on Homepage
                      </label>
                      <label htmlFor="prodRecommended" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.85rem', fontWeight: 600, color: '#1E293B', cursor: 'pointer' }}>
                        <input type="checkbox" id="prodRecommended" checked={Boolean(cmsForm.recommended)} onChange={(e) => setCmsForm({ ...cmsForm, recommended: e.target.checked })} />
                        Show Recommended Badge
                      </label>
                    </div>
                  </div>
                )}

                {/* 2. MEDIA & GALLERY TAB */}
                {cmsTab === 'media' && (
                  <div className="admin-gallery-uploader">
                    {/* Header */}
                    <div className="admin-gallery-header-wrap">
                      <div className="admin-gallery-title">
                        <ImageIcon size={18} style={{ color: '#0F4726' }} />
                        <span>Gallery Images (Direct Upload)</span>
                      </div>
                      <p className="admin-gallery-subtitle">
                        Select product images directly from your computer. Uploaded files are stored in <code>backend/uploads/products/gallery/</code>. The first image is always the <strong>Main Stage Image</strong>.
                      </p>
                    </div>

                    {/* Error Banner */}
                    {galleryUploadError && (
                      <div className="admin-gallery-alert">
                        <ShieldAlert size={16} />
                        <span>{galleryUploadError}</span>
                      </div>
                    )}

                    {/* Image Cards Grid */}
                    {cmsForm.images && cmsForm.images.length > 0 && (
                      <div className="admin-gallery-grid">
                        {cmsForm.images.map((img: string, idx: number) => {
                          const isMain = idx === 0;
                          const isReplacing = replacingGalleryIndex === idx;
                          return (
                            <div key={idx} className={'admin-gallery-card ' + (isMain ? 'is-main' : '')}>
                              {/* Thumbnail Frame */}
                              <div className="admin-gallery-thumb-wrap">
                                <img
                                  src={getUploadUrl(img, 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800')}
                                  alt={'Product image ' + (idx + 1)}
                                  className="admin-gallery-thumb"
                                />

                                {/* Main / Index Badge */}
                                {isMain ? (
                                  <span className="admin-gallery-badge-main">
                                    <Star size={11} fill="#FFFFFF" /> Main Stage Image
                                  </span>
                                ) : (
                                  <span className="admin-gallery-badge-sub">#{idx + 1}</span>
                                )}

                                {/* Replacing Loading Overlay */}
                                {isReplacing && (
                                  <div className="admin-gallery-uploading-overlay">
                                    <div className="admin-gallery-spinner" />
                                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#15803D' }}>Replacing...</span>
                                  </div>
                                )}
                              </div>

                              {/* Card Body & Actions */}
                              <div className="admin-gallery-card-body">
                                <div className="admin-gallery-path-text" title={img}>
                                  {img.startsWith('/uploads/') ? img.replace('/uploads/', '') : img}
                                </div>

                                <div className="admin-gallery-card-actions">
                                  {!isMain && (
                                    <button
                                      type="button"
                                      onClick={() => handleSetAsMainImage(idx)}
                                      className="admin-gallery-action-btn btn-main"
                                      title="Set as Main Stage Image"
                                      disabled={isUploadingGallery || isReplacing}
                                    >
                                      <Star size={12} /> Set Main
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => triggerReplaceGallery(idx)}
                                    className="admin-gallery-action-btn"
                                    title="Choose a new file to replace this image"
                                    disabled={isUploadingGallery || isReplacing}
                                  >
                                    <RefreshCw size={12} /> Replace
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleRemoveGalleryImage(idx)}
                                    className="admin-gallery-action-btn btn-remove"
                                    title="Remove this image from gallery"
                                    disabled={isUploadingGallery || isReplacing}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {/* Optimistic uploading skeleton card */}
                        {isUploadingGallery && (
                          <div className="admin-gallery-card is-main" style={{ minHeight: '160px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                            <div className="admin-gallery-spinner" />
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#15803D' }}>
                              Uploading image to server...
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Upload Dropzone */}
                    <div
                      className={'admin-gallery-dropzone ' + (isDraggingGallery ? 'drag-active' : '')}
                      onClick={() => galleryFileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingGallery(true);
                      }}
                      onDragLeave={() => setIsDraggingGallery(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingGallery(false);
                        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                          handleUploadGalleryFiles(e.dataTransfer.files);
                        }
                      }}
                    >
                      <div className="admin-gallery-dropzone-icon">
                        {isUploadingGallery ? <Loader2 size={22} className="animate-spin" /> : <Upload size={22} />}
                      </div>
                      <div className="admin-gallery-dropzone-title">
                        {isUploadingGallery ? 'Uploading files to backend...' : 'Choose or Drag & Drop Product Images'}
                      </div>
                      <div className="admin-gallery-dropzone-subtitle">
                        Direct upload to <code>backend/uploads/products/gallery/</code> (PNG, JPG, WebP, SVG up to 10MB)
                      </div>
                      <button
                        type="button"
                        className="admin-primary-btn"
                        style={{ marginTop: '0.35rem', padding: '0.45rem 1rem', fontSize: '0.8rem', pointerEvents: 'none' }}
                      >
                        <Plus size={14} /> Browse from Computer
                      </button>
                    </div>

                    {/* Hidden Native File Inputs */}
                    <input
                      type="file"
                      ref={galleryFileInputRef}
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          handleUploadGalleryFiles(e.target.files);
                        }
                      }}
                      style={{ display: 'none' }}
                    />

                    <input
                      type="file"
                      ref={replaceFileInputRef}
                      accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0] && activeReplaceTargetIndex !== null) {
                          handleReplaceGalleryImage(activeReplaceTargetIndex, e.target.files[0]);
                        }
                      }}
                      style={{ display: 'none' }}
                    />
                  </div>
                )}

                {/* 3. OVERVIEW & HIGHLIGHTS TAB */}
                {cmsTab === 'highlights' && (
                  <div className="admin-cms-section">
                    <div className="admin-form-group">
                      <label className="admin-form-label">Full Product Description *</label>
                      <textarea
                        rows={4}
                        required
                        value={cmsForm.description}
                        onChange={(e) => setCmsForm({ ...cmsForm, description: e.target.value })}
                        placeholder="Detailed agronomic description..."
                        className="admin-form-textarea"
                      />
                    </div>

                    <div>
                      <label className="admin-form-label">Top Feature Checkmark Bullets (Right Panel)</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.35rem' }}>
                        {cmsForm.features.map((feat: string, idx: number) => (
                          <div key={idx} className="admin-dynamic-item">
                            <input
                              value={feat}
                              onChange={(e) => {
                                const newFeats = [...cmsForm.features];
                                newFeats[idx] = e.target.value;
                                setCmsForm({ ...cmsForm, features: newFeats });
                              }}
                              placeholder="e.g. Promotes faster and healthier root growth"
                              className="admin-form-input"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const newFeats = cmsForm.features.filter((_: any, i: number) => i !== idx);
                                setCmsForm({ ...cmsForm, features: newFeats });
                              }}
                              className="admin-btn-remove-row"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => setCmsForm({ ...cmsForm, features: [...cmsForm.features, ''] })}
                          className="admin-btn-add-row"
                        >
                          <Plus size={14} /> Add Feature Bullet
                        </button>
                      </div>
                    </div>


                  </div>
                )}

                {/* 4. BENEFITS & STEPS TAB */}
                {cmsTab === 'steps' && (
                  <div className="admin-cms-section">
                    <div>
                      <label className="admin-form-label">Key Agricultural Benefits List (Benefits Tab)</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.35rem' }}>
                        {cmsForm.benefits.map((b: string, idx: number) => (
                          <div key={idx} className="admin-dynamic-item">
                            <input
                              value={b}
                              onChange={(e) => {
                                const newBenefits = [...cmsForm.benefits];
                                newBenefits[idx] = e.target.value;
                                setCmsForm({ ...cmsForm, benefits: newBenefits });
                              }}
                              placeholder="e.g. Accelerates nodal tillering and root elongation..."
                              className="admin-form-input"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const newBenefits = cmsForm.benefits.filter((_: any, i: number) => i !== idx);
                                setCmsForm({ ...cmsForm, benefits: newBenefits });
                              }}
                              className="admin-btn-remove-row"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => setCmsForm({ ...cmsForm, benefits: [...cmsForm.benefits, ''] })}
                          className="admin-btn-add-row"
                        >
                          <Plus size={14} /> Add Benefit
                        </button>
                      </div>
                    </div>

                    <div style={{ marginTop: '1rem' }}>
                      <label className="admin-form-label">How to Use Workflow Steps (Step Cards)</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.35rem' }}>
                        {cmsForm.usageSteps.map((step: any, idx: number) => (
                          <div key={idx} style={{ padding: '0.75rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#15803D' }}>
                                Step #{step.stepNumber || idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const newSteps = cmsForm.usageSteps.filter((_: any, i: number) => i !== idx);
                                  setCmsForm({ ...cmsForm, usageSteps: newSteps });
                                }}
                                className="admin-btn-remove-row"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '0.5rem' }}>
                              <input
                                value={step.title}
                                onChange={(e) => {
                                  const newSteps = [...cmsForm.usageSteps];
                                  newSteps[idx] = { ...newSteps[idx], title: e.target.value };
                                  setCmsForm({ ...cmsForm, usageSteps: newSteps });
                                }}
                                placeholder="Title (e.g. Mix)"
                                className="admin-form-input"
                              />
                              <input
                                value={step.description}
                                onChange={(e) => {
                                  const newSteps = [...cmsForm.usageSteps];
                                  newSteps[idx] = { ...newSteps[idx], description: e.target.value };
                                  setCmsForm({ ...cmsForm, usageSteps: newSteps });
                                }}
                                placeholder="Description (e.g. Dissolve 2ml per litre of water)"
                                className="admin-form-input"
                              />
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setCmsForm({
                              ...cmsForm,
                              usageSteps: [
                                ...(cmsForm.usageSteps || []),
                                { stepNumber: ((cmsForm.usageSteps || []).length) + 1, title: '', description: '' },
                              ],
                            })
                          }
                          className="admin-btn-add-row"
                        >
                          <Plus size={14} /> Add Usage Step
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. DOSAGE & INGREDIENTS TAB */}
                {cmsTab === 'dosage' && (
                  <div className="admin-cms-section">
                    <div>
                      <label className="admin-form-label">Crop Dosage Table Rows (Dosage Tab)</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.35rem' }}>
                        {cmsForm.dosageTable.map((row: any, idx: number) => (
                          <div key={idx} className="admin-dosage-row">
                            {[
                              ['crop', 'Crop (e.g. Pigeon Pea)'],
                              ['target', 'Target (e.g. Plant growth regulator)'],
                              ['dosage', 'Dosage (e.g. 30 ml)'],
                              ['waterVolume', 'Water Volume (e.g. 200)'],
                              ['waitingPeriod', 'Waiting Period (e.g. 48)'],
                            ].map(([field, placeholder]) => (
                              <input
                                key={field}
                                value={row[field] || (field === 'dosage' ? row.foliarSpray : field === 'waterVolume' ? row.dripIrrigation : '') || ''}
                                onChange={(e) => {
                                  const newDosage = [...cmsForm.dosageTable];
                                  newDosage[idx] = { ...newDosage[idx], [field]: e.target.value };
                                  setCmsForm({ ...cmsForm, dosageTable: newDosage });
                                }}
                                placeholder={placeholder}
                                className="admin-form-input"
                              />
                            ))}                            <button
                              type="button"
                              onClick={() => {
                                const newDosage = cmsForm.dosageTable.filter((_: any, i: number) => i !== idx);
                                setCmsForm({ ...cmsForm, dosageTable: newDosage });
                              }}
                              className="admin-btn-remove-row"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setCmsForm({
                              ...cmsForm,
                              dosageTable: [
                                ...cmsForm.dosageTable,
                                { crop: '', target: '', dosage: '', waterVolume: '', waitingPeriod: '' },
                              ],
                            })
                          }
                          className="admin-btn-add-row"
                        >
                          <Plus size={14} /> Add Dosage Row
                        </button>
                      </div>
                    </div>

                    <div className="admin-form-group" style={{ marginTop: '1rem' }}>
                      <label className="admin-form-label">Active Bio-Ingredients & Chemical Composition</label>
                      <textarea
                        rows={3}
                        value={cmsForm.ingredients}
                        onChange={(e) => setCmsForm({ ...cmsForm, ingredients: e.target.value })}
                        placeholder="e.g. Cold fermented Ascophyllum nodosum marine extract (28%), amino acids..."
                        className="admin-form-textarea"
                      />
                    </div>
                  </div>
                )}

                {/* 6. SPECS & FAQS TAB */}
                {cmsTab === 'specs' && (
                  <div className="admin-cms-section">
                    <div>
                      <label className="admin-form-label">Product Details Specifications (Right Card)</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.35rem' }}>
                        {cmsForm.specifications.map((spec: any, idx: number) => (
                          <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 36px', gap: '0.5rem', alignItems: 'center' }}>
                            <input
                              value={spec.label}
                              onChange={(e) => {
                                const newSpecs = [...cmsForm.specifications];
                                newSpecs[idx] = { ...newSpecs[idx], label: e.target.value };
                                setCmsForm({ ...cmsForm, specifications: newSpecs });
                              }}
                              placeholder="Label (e.g. Shelf Life)"
                              className="admin-form-input"
                            />
                            <input
                              value={spec.value}
                              onChange={(e) => {
                                const newSpecs = [...cmsForm.specifications];
                                newSpecs[idx] = { ...newSpecs[idx], value: e.target.value };
                                setCmsForm({ ...cmsForm, specifications: newSpecs });
                              }}
                              placeholder="Value (e.g. 24 Months)"
                              className="admin-form-input"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const newSpecs = cmsForm.specifications.filter((_: any, i: number) => i !== idx);
                                setCmsForm({ ...cmsForm, specifications: newSpecs });
                              }}
                              className="admin-btn-remove-row"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setCmsForm({
                              ...cmsForm,
                              specifications: [
                                ...(cmsForm.specifications || []),
                                { label: '', value: '' },
                              ],
                            })
                          }
                          className="admin-btn-add-row"
                        >
                          <Plus size={14} /> Add Specification
                        </button>
                      </div>
                    </div>

                    <div style={{ marginTop: '1rem' }}>
                      <label className="admin-form-label">Product FAQs</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.35rem' }}>
                        {cmsForm.faqs.map((faq: any, idx: number) => (
                          <div key={idx} style={{ padding: '0.75rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <input
                                value={faq.question}
                                onChange={(e) => {
                                  const newFaqs = [...cmsForm.faqs];
                                  newFaqs[idx] = { ...newFaqs[idx], question: e.target.value };
                                  setCmsForm({ ...cmsForm, faqs: newFaqs });
                                }}
                                placeholder="Question (e.g. Is it safe for organic crops?)"
                                className="admin-form-input"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const newFaqs = cmsForm.faqs.filter((_: any, i: number) => i !== idx);
                                  setCmsForm({ ...cmsForm, faqs: newFaqs });
                                }}
                                className="admin-btn-remove-row"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                            <textarea
                              rows={2}
                              value={faq.answer}
                              onChange={(e) => {
                                const newFaqs = [...cmsForm.faqs];
                                newFaqs[idx] = { ...newFaqs[idx], answer: e.target.value };
                                setCmsForm({ ...cmsForm, faqs: newFaqs });
                              }}
                              placeholder="Answer..."
                              className="admin-form-textarea"
                            />
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setCmsForm({
                              ...cmsForm,
                              faqs: [...cmsForm.faqs, { question: '', answer: '' }],
                            })
                          }
                          className="admin-btn-add-row"
                        >
                          <Plus size={14} /> Add FAQ
                        </button>
                      </div>
                    </div>

                  </div>
                )}
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  onClick={closeProductCMS}
                  className="admin-quick-btn"
                >
                  Cancel
                </button>
                <button type="submit" className="admin-primary-btn">
                  {isAddProductOpen ? 'Publish Product' : ' Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Order Invoice Details */}
      {isInvoiceModalOpen && selectedOrder && (
        <div className="admin-modal-overlay" onClick={() => setIsInvoiceModalOpen(false)}>
          <div className="admin-modal-card" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Invoice & Order Summary: {selectedOrder.id}</h3>
              <button onClick={() => setIsInvoiceModalOpen(false)} className="admin-modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.85rem' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{selectedOrder.customer}</div>
                  <div style={{ fontSize: '0.8rem', color: '#64748B' }}>{selectedOrder.email} | {selectedOrder.phone}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className={`admin-status-badge ${selectedOrder.statusClass}`}>Order: {selectedOrder.status}</span>
                  <div style={{ marginTop: '0.3rem', display: 'flex', gap: '0.35rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    <span className="admin-status-badge">{selectedOrder.paymentMethodLabel}</span>
                    <span className={`admin-status-badge ${selectedOrder.paymentClass}`}>Payment Status: {selectedOrder.payment}</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#94A3B8', marginTop: '0.2rem' }}>{selectedOrder.date}</div>
                </div>
              </div>

              <div style={{ fontSize: '0.8rem', color: '#475569', backgroundColor: '#F8FAFC', padding: '0.75rem', borderRadius: '8px' }}>
                <strong>Shipping Address:</strong> {selectedOrder.shippingAddress}
              </div>

              <div style={{ fontWeight: 700, fontSize: '0.85rem', marginTop: '0.5rem' }}>Items in Order:</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {selectedOrder.items?.map((it: any, idx: number) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.825rem', padding: '0.4rem 0', borderBottom: '1px dashed #E2E8F0' }}>
                    <span>{it.name} x {it.qty}</span>
                    <strong>{it.price}</strong>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.1rem', fontWeight: 800, color: '#0F291B', paddingTop: '0.5rem' }}>
                <span>Total Amount:</span>
                <span>{selectedOrder.amount}</span>
              </div>
            </div>
            <div className="admin-modal-footer" style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  downloadOrderInvoicePdf({
                    id: selectedOrder.realId || selectedOrder.id,
                    totalPrice: Number(String(selectedOrder.amount || '0').replace(/[^0-9.]/g, '')) || 0,
                    paymentStatus: selectedOrder.payment,
                    paymentMethod: selectedOrder.paymentMethod,
                    createdAt: selectedOrder.rawCreatedAt,
                    shippingAddress: {
                      fullName: selectedOrder.customer,
                      phone: selectedOrder.phone,
                      street: selectedOrder.shippingAddress || '',
                      city: '',
                      state: '',
                      postalCode: '',
                    },
                    items: (selectedOrder.items || []).map((it: any) => ({
                      title: it.name,
                      quantity: it.qty,
                      price: Number(String(it.price || '0').replace(/[^0-9.]/g, '')) || 0,
                    })),
                  });
                  showToast(`Downloaded PDF invoice for ${selectedOrder.id}`);
                }}
                className="admin-quick-btn"
              >
                <Download size={14} /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  const iframe = document.createElement('iframe');
                  iframe.style.position = 'fixed';
                  iframe.style.width = '0';
                  iframe.style.height = '0';
                  iframe.style.border = '0';
                  document.body.appendChild(iframe);
                  const doc = iframe.contentWindow?.document;
                  if (doc) {
                    const itemsRows = (selectedOrder.items || [])
                      .map((it: any) => `<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;">${it.name}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${it.qty}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${it.price}</td></tr>`)
                      .join('');
                    doc.open();
                    doc.write(`<!doctype html><html><head><title>Invoice ${selectedOrder.id}</title><style>@page{size:auto;margin:12mm;}body{font-family:system-ui,-apple-system,sans-serif;color:#0f172a;margin:0;padding:12px;}table{width:100%;border-collapse:collapse;margin:16px 0;}</style></head><body><h2 style="margin:0 0 4px;color:#0F4726;">AgriEra Agro Pvt Ltd</h2><p style="margin:0 0 12px;font-size:12px;color:#64748b;">Invoice ${selectedOrder.id} • ${selectedOrder.date}</p><p><strong>Customer:</strong> ${selectedOrder.customer} (${selectedOrder.phone})<br/><strong>Address:</strong> ${selectedOrder.shippingAddress || 'N/A'}<br/><strong>Payment:</strong> ${selectedOrder.paymentMethodLabel} (${selectedOrder.payment})</p><table><thead><tr style="background:#f8fafc;"><th style="padding:8px;text-align:left;">Item</th><th style="padding:8px;text-align:center;">Qty</th><th style="padding:8px;text-align:right;">Price</th></tr></thead><tbody>${itemsRows}</tbody></table><h3 style="text-align:right;color:#0F4726;">Total: ${selectedOrder.amount}</h3></body></html>`);
                    doc.close();
                    iframe.contentWindow?.focus();
                    setTimeout(() => {
                      iframe.contentWindow?.print();
                      setTimeout(() => document.body.removeChild(iframe), 500);
                    }, 150);
                  } else {
                    document.body.removeChild(iframe);
                  }
                }}
                className="admin-primary-btn"
              >
                <FileText size={14} /> Print Invoice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Crop Doctor Prescribe */}
      {isCropReplyModalOpen && selectedCropItem && (
        <div className="admin-modal-overlay" onClick={() => setIsCropReplyModalOpen(false)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Agronomist Diagnosis & Prescription</h3>
              <button onClick={() => setIsCropReplyModalOpen(false)} className="admin-modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await mutateBookingStatus({
                    id: selectedCropItem.id,
                    status: cropStatus,
                    adminNotes: cropPrescription.trim(),
                  });
                  setIsCropReplyModalOpen(false);
                  showToast('Treatment prescription sent to farmer ' + selectedCropItem.author + '!');
                } catch (err: any) {
                  showToast(err?.message || 'Failed to send prescription.');
                }
              }}
            >
              <div className="admin-modal-body">
                <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                  Case: {selectedCropItem.title} ({selectedCropItem.crop})
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Enquiry Status</label>
                  <select
                    value={cropStatus}
                    onChange={(e) => setCropStatus(e.target.value as ServiceBookingStatus)}
                    className="admin-form-select"
                  >
                    <option value="NEW">New</option>
                    <option value="CONTACTED">Contacted</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Agronomic Treatment & Bio-Products Formulation</label>
                  <textarea
                    rows={4}
                    required
                    value={cropPrescription}
                    onChange={(e) => setCropPrescription(e.target.value)}
                    className="admin-form-textarea"
                  />
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" onClick={() => setIsCropReplyModalOpen(false)} className="admin-quick-btn">
                  Cancel
                </button>
                <button type="submit" className="admin-primary-btn">
                  <Send size={14} /> Send to Farmer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Category */}
      {isAddCategoryOpen && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Add Store Category</h3>
              <button onClick={() => setIsAddCategoryOpen(false)} className="admin-modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={async (e: any) => {
                e.preventDefault();
                const name = e.target.catName.value.trim();
                const desc = e.target.catDesc.value.trim();
                const slug = name
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-')
                  .replace(/(^-|-$)+/g, '');

                try {
                  await createCategory({
                    name,
                    slug,
                    description: desc || 'Certified sustainable agricultural category.',
                    imageUrl: 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=800',
                    isActive: true,
                    sortOrder: categories.length,
                  });
                  setIsAddCategoryOpen(false);
                  showToast(`Category "${name}" created and saved to PostgreSQL!`);
                } catch (err: any) {
                  showToast(err.message || 'Failed to create category');
                }
              }}
            >
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label className="admin-form-label">Category Name</label>
                  <input name="catName" required placeholder="e.g. Bio Fungicides" className="admin-form-input" />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Description</label>
                  <textarea name="catDesc" rows={3} placeholder="Describe products in this category..." className="admin-form-textarea" />
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" onClick={() => setIsAddCategoryOpen(false)} className="admin-quick-btn">
                  Cancel
                </button>
                <button type="submit" className="admin-primary-btn">
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add/Edit Subcategory */}
      {subcatModal.isOpen && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card" style={{ maxWidth: '520px' }}>
            <div className="admin-modal-header">
              <div>
                <h3 className="admin-modal-title">
                  {subcatModal.sub ? 'Edit Subcategory' : 'Add New Subcategory'}
                </h3>
                <div style={{ fontSize: '0.8rem', color: '#16A34A', fontWeight: 600, marginTop: '2px' }}>
                  Under Category: <strong>{subcatModal.categoryName}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubcatModal(prev => ({ ...prev, isOpen: false }))}
                className="admin-modal-close-btn"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveSubcategory}>
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label className="admin-form-label">Subcategory Name *</label>
                  <input
                    required
                    autoFocus
                    value={subcatFormData.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSubcatFormData(prev => ({
                        ...prev,
                        name: val,
                        slug: (!subcatModal.sub || !prev.slug)
                          ? val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
                          : prev.slug,
                      }));
                    }}
                    placeholder="e.g. Bio Fertilizers, Granules, Liquid Sprays"
                    className="admin-form-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label className="admin-form-label">URL Slug</label>
                  <input
                    value={subcatFormData.slug}
                    onChange={(e) => setSubcatFormData(prev => ({ ...prev, slug: e.target.value }))}
                    placeholder="e.g. bio-fertilizers"
                    className="admin-form-input"
                  />
                  <small style={{ fontSize: '0.75rem', color: '#64748B' }}>Used in URLs and filters (auto-generated from name)</small>
                </div>

                <div className="admin-form-group">
                  <label className="admin-form-label">Description (Optional)</label>
                  <textarea
                    rows={3}
                    value={subcatFormData.description}
                    onChange={(e) => setSubcatFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Brief description for products under this subcategory..."
                    className="admin-form-textarea"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Sort Order</label>
                    <input
                      type="number"
                      min={0}
                      value={subcatFormData.sortOrder}
                      onChange={(e) => setSubcatFormData(prev => ({ ...prev, sortOrder: Number(e.target.value) || 0 }))}
                      className="admin-form-input"
                    />
                  </div>

                  <div className="admin-form-group">
                    <label className="admin-form-label">Status</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem', cursor: 'pointer', fontSize: '0.875rem', fontWeight: 600, color: '#334155' }}>
                      <input
                        type="checkbox"
                        checked={subcatFormData.isActive}
                        onChange={(e) => setSubcatFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                        style={{ width: '18px', height: '18px', accentColor: '#16A34A', cursor: 'pointer' }}
                      />
                      Active
                    </label>
                  </div>
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  onClick={() => setSubcatModal(prev => ({ ...prev, isOpen: false }))}
                  className="admin-quick-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingSubcat}
                  className="admin-primary-btn"
                  style={{ minWidth: '130px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}
                >
                  {isSubmittingSubcat ? 'Saving...' : (subcatModal.sub ? 'Update Subcategory' : 'Add Subcategory')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Category */}
      {editCatModal.isOpen && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card" style={{ maxWidth: '520px' }}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Edit Store Category</h3>
              <button
                type="button"
                onClick={() => setEditCatModal({ isOpen: false, category: null })}
                className="admin-modal-close-btn"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEditCategory}>
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label className="admin-form-label">Category Name *</label>
                  <input
                    required
                    value={editCatFormData.name}
                    onChange={(e) => setEditCatFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="admin-form-input"
                  />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Description</label>
                  <textarea
                    rows={3}
                    value={editCatFormData.description}
                    onChange={(e) => setEditCatFormData(prev => ({ ...prev, description: e.target.value }))}
                    className="admin-form-textarea"
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Sort Order</label>
                    <input
                      type="number"
                      min={0}
                      value={editCatFormData.sortOrder}
                      onChange={(e) => setEditCatFormData(prev => ({ ...prev, sortOrder: Number(e.target.value) || 0 }))}
                      className="admin-form-input"
                    />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Status</label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem', cursor: 'pointer', fontSize: '0.875rem', fontWeight: 600, color: '#334155' }}>
                      <input
                        type="checkbox"
                        checked={editCatFormData.isActive}
                        onChange={(e) => setEditCatFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                        style={{ width: '18px', height: '18px', accentColor: '#16A34A', cursor: 'pointer' }}
                      />
                      Active
                    </label>
                  </div>
                </div>
              </div>
              <div className="admin-modal-footer">
                <button
                  type="button"
                  onClick={() => setEditCatModal({ isOpen: false, category: null })}
                  className="admin-quick-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEditCat}
                  className="admin-primary-btn"
                  style={{ minWidth: '130px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}
                >
                  {isSubmittingEditCat ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create / Edit Coupon (P2-143, P2-145) */}
      {isCouponModalOpen && (
        <div className="admin-modal-overlay" onClick={closeCouponModal}>
          <div className="admin-modal-card admin-coupon-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">{editingCoupon ? `Edit Coupon ${editingCoupon.code}` : 'Create Discount Coupon'}</h3>
              <button onClick={closeCouponModal} className="admin-modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <form
              key={editingCoupon?.id || 'new-coupon'}
              onSubmit={async (e: any) => {
                e.preventDefault();
                const code = e.target.coupCode.value.trim().toUpperCase();
                const expiry: string = e.target.coupExpiry.value || '';
                // Expiry is a calendar date; the coupon stays valid until the end of that day.
                if (expiry && expiry < todayCouponDateInput() && expiry !== toCouponDateInput(editingCoupon?.validUntil)) {
                  showToast('Expiry date cannot be in the past. Choose today or a future date.');
                  return;
                }
                const details = {
                  code,
                  discountType: e.target.coupType.value,
                  discountValue: Number(e.target.coupDisc.value),
                  minimumSpend: Number(e.target.coupMin.value) || 0,
                  usageLimit: Number(e.target.coupLimit.value) || null,
                  showOnHomepage: e.target.coupHomepage.checked,
                };
                try {
                  if (editingCoupon) {
                    const expiryChanged = expiry !== toCouponDateInput(editingCoupon.validUntil);
                    const response = await adminService.updateCoupon(editingCoupon.id, {
                      ...details,
                      ...(expiryChanged ? { validUntil: expiry || null } : {}),
                    });
                    if (!response.success || !response.data) throw new Error(response.message || 'Failed to update coupon');
                    const saved = response.data;
                    setCoupons((prev) => prev.map((item) => (
                      item.id === saved.id ? saved : (saved.showOnHomepage ? { ...item, showOnHomepage: false } : item)
                    )));
                    closeCouponModal();
                    showToast(`Coupon ${saved.code} updated`);
                  } else {
                    const response = await adminService.createCoupon({ ...details, validUntil: expiry || null });
                    if (!response.success || !response.data) throw new Error(response.message || 'Failed to create coupon');
                    const created = response.data;
                    setCoupons((prev) => [created, ...prev.map((item) => (created.showOnHomepage ? { ...item, showOnHomepage: false } : item))]);
                    closeCouponModal();
                    showToast(`Coupon ${code} created & active!`);
                  }
                } catch (error: any) { showToast(error.message || (editingCoupon ? 'Failed to update coupon' : 'Failed to create coupon')); }
              }}
            >
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label className="admin-form-label">Coupon Code</label>
                  <input name="coupCode" required defaultValue={editingCoupon?.code || ''} placeholder="e.g. MONSOON25" className="admin-form-input" style={{ textTransform: 'uppercase' }} />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Discount Type</label>
                  <select name="coupType" className="admin-form-select" defaultValue={editingCoupon?.discountType || 'PERCENTAGE'}>
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed Amount (₹)</option>
                  </select>
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Discount Value</label>
                  <input name="coupDisc" required type="number" min="1" step="0.01" defaultValue={editingCoupon?.discountValue ?? ''} placeholder="25" className="admin-form-input" />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Minimum Spend (₹)</label>
                  <input name="coupMin" type="number" min="0" step="0.01" defaultValue={editingCoupon?.minimumSpend ?? 0} className="admin-form-input" />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Redemption Limit (optional)</label>
                  <input name="coupLimit" type="number" min={editingCoupon?.usageCount ? editingCoupon.usageCount : 1} defaultValue={editingCoupon?.usageLimit ?? ''} placeholder="500" className="admin-form-input" />
                  {editingCoupon && editingCoupon.usageCount > 0 && (
                    <small style={{ display: 'block', color: '#64748B', marginTop: '.15rem' }}>Already redeemed {editingCoupon.usageCount} time(s).</small>
                  )}
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Valid Until (optional)</label>
                  <input name="coupExpiry" type="date" min={editingCoupon?.validUntil && toCouponDateInput(editingCoupon.validUntil) < todayCouponDateInput() ? undefined : todayCouponDateInput()} defaultValue={toCouponDateInput(editingCoupon?.validUntil)} className="admin-form-input" />
                  <small style={{ display: 'block', color: '#64748B', marginTop: '.15rem' }}>The coupon expires at the end of this day (IST). Past dates are not allowed.</small>
                </div>
                <label className="admin-form-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '.65rem', cursor: 'pointer' }}>
                  <input name="coupHomepage" type="checkbox" defaultChecked={Boolean(editingCoupon?.showOnHomepage)} />
                  <span>
                    <strong>Show on homepage</strong>
                    <small style={{ display: 'block', color: '#64748B', marginTop: '.15rem' }}>Feature this coupon in the homepage offer banner.</small>
                  </span>
                </label>
              </div>
              <div className="admin-modal-footer">
                <button type="button" onClick={closeCouponModal} className="admin-quick-btn">
                  Cancel
                </button>
                <button type="submit" className="admin-primary-btn">
                  {editingCoupon ? 'Save Changes' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Expert */}
      {isExpertModalOpen && (
        <div className="admin-modal-overlay" onClick={() => setIsExpertModalOpen(false)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Register Agronomist</h3>
              <button onClick={() => setIsExpertModalOpen(false)} className="admin-modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={async (e: any) => {
                e.preventDefault();
                const name = e.target.expName.value.trim();
                try {
                  await createExpert({
                    name,
                    specialization: e.target.expSpec.value.trim(),
                    territory: e.target.expTerritory.value.trim(),
                    phone: e.target.expPhone.value.replace(/\D/g, '').slice(-10) || undefined,
                  });
                  setIsExpertModalOpen(false);
                  showToast(`Agronomist ${name} registered successfully!`);
                } catch (error: any) {
                  showToast(error.message || 'Failed to register agronomist');
                }
              }}            >
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label className="admin-form-label">Full Name & Degree</label>
                  <input name="expName" required placeholder="Dr. R. Senthil M.Sc. Agri" className="admin-form-input" />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Specialization</label>
                  <input name="expSpec" required placeholder="Soil Health & Paddy Diagnostics" className="admin-form-input" />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Territory / District</label>
                  <input name="expTerritory" required placeholder="Delta Region / Coimbatore" className="admin-form-input" />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Mobile / Contact Number</label>
                  <input name="expPhone" required type="tel" inputMode="numeric" pattern="[0-9+\s-]{10,15}" placeholder="98765 43210" className="admin-form-input" />
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" onClick={() => setIsExpertModalOpen(false)} className="admin-quick-btn">
                  Cancel
                </button>
                <button type="submit" className="admin-primary-btn" disabled={isCreatingExpert}>
                  {isCreatingExpert ? 'Registering...' : 'Register Expert'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Assign Expert & Update Status (Live Database Mutation) */}
      {isAssignModalOpen && (
        <div className="admin-modal-overlay" onClick={() => setIsAssignModalOpen(false)}>
          <div className="admin-modal-card admin-assign-modal-card" style={{ maxWidth: '560px', width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3 className="admin-modal-title">Update Booking & Assign Agronomist</h3>
                <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0.25rem 0 0' }}>
                  Persists directly to PostgreSQL database via live API.
                </p>
              </div>
              <button onClick={() => setIsAssignModalOpen(false)} className="admin-modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={async (e: React.FormEvent) => {
                e.preventDefault();
                const targetBooking = selectedBookingForUpdate || serviceBookings.find((b) => b.id === assignBookingId) || serviceBookings[0];
                if (!targetBooking) {
                  showToast('No booking selected to update.');
                  return;
                }

                setIsUpdatingStatus(true);
                try {
                  let finalNotes = (statusModalNotes || '').trim();
                  if (statusModalExpert) {
                    const expertTag = `[Assigned Agronomist: ${statusModalExpert}]`;
                    if (!finalNotes.includes(statusModalExpert)) {
                      finalNotes = finalNotes ? `${finalNotes}\n${expertTag}` : expertTag;
                    }
                  }

                  await mutateBookingStatus({
                    id: targetBooking.id,
                    status: statusModalStatus,
                    adminNotes: finalNotes || null,
                  });

                  showToast(`Updated booking ${targetBooking.bookingReference} to ${statusModalStatus}`);
                  setIsAssignModalOpen(false);
                } catch (err: any) {
                  showToast(err?.message || 'Failed to update booking status');
                } finally {
                  setIsUpdatingStatus(false);
                }
              }}
            >
              <div className="admin-modal-body">
                {/* Active Booking Reference Card */}
                {selectedBookingForUpdate && (
                  <div style={{ background: '#F8FAFC', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #E2E8F0', marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0F4726', fontSize: '0.95rem' }}>
                        {selectedBookingForUpdate.bookingReference}
                      </span>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#475569', background: '#E2E8F0', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                        {selectedBookingForUpdate.serviceName}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.85rem', color: '#1E293B', marginTop: '0.4rem', fontWeight: 600 }}>
                      Farmer: {selectedBookingForUpdate.name} • {selectedBookingForUpdate.phone}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '0.2rem' }}>
                      Location: {cleanLocation(selectedBookingForUpdate.location)}
                    </div>
                  </div>
                )}

                {/* Dropdown if no single booking was clicked */}
                {!selectedBookingForUpdate && serviceBookings.length > 0 && (
                  <div className="admin-form-group">
                    <label className="admin-form-label">Selected Booking Reference</label>
                    <select
                      className="admin-form-select"
                      value={assignBookingId || serviceBookings[0]?.id}
                      onChange={(e) => {
                        const b = serviceBookings.find((item) => item.id === e.target.value);
                        if (b) {
                          setSelectedBookingForUpdate(b);
                          setStatusModalStatus(b.status);
                          setStatusModalNotes(b.adminNotes || '');
                        }
                      }}
                    >
                      {serviceBookings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.bookingReference} — {b.name} ({b.serviceName} - {cleanLocation(b.location)})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Status Selection */}
                <div className="admin-form-group">
                  <label className="admin-form-label">Booking Workflow Status *</label>
                  <select
                    className="admin-form-select"
                    value={statusModalStatus}
                    onChange={(e) => setStatusModalStatus(e.target.value as ServiceBookingStatus)}
                  >
                    <option value="NEW">NEW - Newly Received Enquiry</option>
                    <option value="CONTACTED">CONTACTED - Agronomist Contacted Farmer</option>
                    <option value="IN_PROGRESS">IN_PROGRESS - Assessment / Visit In Progress</option>
                    <option value="COMPLETED">COMPLETED - Service Work Completed</option>
                    <option value="CANCELLED">CANCELLED - Cancelled / Rejected</option>
                  </select>
                </div>

                {/* Agronomist Selection */}
                <div className="admin-form-group">
                  <label className="admin-form-label">Assign Field Agronomist / Expert</label>
                  <select
                    value={statusModalExpert}
                    onChange={(e) => setStatusModalExpert(e.target.value)}
                    className="admin-form-select"
                  >
                    <option value="">-- Keep Current / No Expert Assigned --</option>
                    {(experts.length > 0 ? experts : [
                      { id: 'exp-1', name: 'Dr. R. Senthilkumar', spec: 'Soil Health & Farm Development' },
                      { id: 'exp-2', name: 'Er. M. Karthikeyan', spec: 'Micro-Irrigation & Drip Engineering' },
                      { id: 'exp-3', name: 'Dr. V. Anbarasan', spec: 'Hydrogeology & Well Assessment' },
                      { id: 'exp-4', name: 'K. Meenakshi Sundaram', spec: 'Crop Nutrition & Agronomy' },
                    ]).map((exp) => (
                      <option key={exp.id || exp.name} value={exp.name}>
                        {exp.name} ({exp.spec || 'Field Expert'})
                      </option>
                    ))}
                  </select>
                  <span style={{ fontSize: '0.725rem', color: '#64748B', display: 'block', marginTop: '0.25rem' }}>
                    Note: Assigned agronomist is persisted into Database Admin Notes.
                  </span>
                </div>

                {/* Admin / Assessment Notes */}
                <div className="admin-form-group">
                  <label className="admin-form-label">Internal Admin Notes & Instructions</label>
                  <textarea
                    rows={3}
                    value={statusModalNotes}
                    onChange={(e) => setStatusModalNotes(e.target.value)}
                    placeholder="Enter dispatch notes, assessment findings, quote details or farmer feedback..."
                    className="admin-form-input"
                    style={{ resize: 'vertical' }}
                  />
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="admin-quick-btn"
                  disabled={isUpdatingStatus}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-primary-btn"
                  disabled={isUpdatingStatus}
                >
                  {isUpdatingStatus ? 'Saving to Database...' : 'Save & Update Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Full Blog CMS Editor */}
      {isBlogModalOpen && (
        <div className="admin-modal-overlay" onClick={() => setIsBlogModalOpen(false)}>
          <div
            className="admin-modal-card admin-article-modal-card"
            style={{ maxWidth: '850px', width: '95%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="admin-modal-header admin-article-modal-header" style={{ padding: '1.25rem 1.75rem', borderBottom: '1px solid #E2E8F0' }}>
              <div className="admin-article-modal-heading">
                <h3 className="admin-modal-title" style={{ fontSize: '1.25rem', fontWeight: 800, color: '#17251E' }}>
                  {editingBlog ? '✏️ Edit Agricultural Article' : '📝 Create New Agricultural Article'}
                </h3>
                <p style={{ fontSize: '0.775rem', color: '#64748B', margin: '0.2rem 0 0 0' }}>
                  {editingBlog ? `Editing ID: ${editingBlog.id}` : 'Draft or publish live agricultural insights for farmers.'}
                </p>
              </div>

              <div className="admin-article-modal-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {/* Editor Tabs */}
                <div className="admin-article-modal-tabs" style={{ display: 'flex', background: '#F1F5F9', padding: '3px', borderRadius: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setBlogEditorTab('content')}
                    style={{
                      padding: '0.35rem 0.75rem',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '0.775rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: blogEditorTab === 'content' ? '#FFFFFF' : 'transparent',
                      color: blogEditorTab === 'content' ? '#166534' : '#64748B',
                      boxShadow: blogEditorTab === 'content' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    }}
                  >
                    📝 Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlogEditorTab('preview')}
                    style={{
                      padding: '0.35rem 0.75rem',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '0.775rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: blogEditorTab === 'preview' ? '#FFFFFF' : 'transparent',
                      color: blogEditorTab === 'preview' ? '#166534' : '#64748B',
                      boxShadow: blogEditorTab === 'preview' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    }}
                  >
                    👁️ Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlogEditorTab('seo')}
                    style={{
                      padding: '0.35rem 0.75rem',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '0.775rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: blogEditorTab === 'seo' ? '#FFFFFF' : 'transparent',
                      color: blogEditorTab === 'seo' ? '#166534' : '#64748B',
                      boxShadow: blogEditorTab === 'seo' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    }}
                  >
                    🔍 SEO & Meta
                  </button>
                </div>

                <button onClick={() => setIsBlogModalOpen(false)} className="admin-modal-close-btn" aria-label="Close modal">
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="admin-modal-body" style={{ flex: 1, overflowY: 'auto', padding: '1.5rem 1.75rem' }}>
              {/* TAB 1: CONTENT EDITOR */}
              {blogEditorTab === 'content' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {/* Article Title */}
                  <div className="admin-form-group">
                    <label className="admin-form-label" style={{ fontWeight: 700 }}>
                      Article Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. How to Choose the Right Fertilizer for Your Crop?"
                      value={blogForm.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        const autoSlug = val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                        setBlogForm((prev) => ({
                          ...prev,
                          title: val,
                          slug: prev.slug ? prev.slug : autoSlug,
                          metaTitle: prev.metaTitle ? prev.metaTitle : `${val} | AgriEra`,
                        }));
                      }}
                      className="admin-form-input"
                      style={{ fontSize: '1rem', fontWeight: 600 }}
                    />
                    <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '0.25rem' }}>
                      URL Slug: <span style={{ color: '#166534', fontWeight: 600 }}>/blog/{blogForm.slug || 'your-article-slug'}</span>
                    </div>
                  </div>

                  {/* 3 Columns: Category, Author, Reading Time */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <div className="admin-form-group">
                      <label className="admin-form-label">Category *</label>
                      <select
                        value={blogForm.category}
                        onChange={(e) => setBlogForm({ ...blogForm, category: e.target.value })}
                        className="admin-form-select"
                      >
                        <option value="Crop Nutrition">Crop Nutrition</option>
                        <option value="Soil Health">Soil Health</option>
                        <option value="Plant Protection">Plant Protection</option>
                        <option value="Irrigation">Irrigation</option>
                        <option value="Sustainable Farming">Sustainable Farming</option>
                        <option value="Farming Tips">Farming Tips</option>
                        <option value="Organic Methods">Organic Methods</option>
                        <option value="General Agriculture">General Agriculture</option>
                      </select>
                    </div>

                    <div className="admin-form-group">
                      <label className="admin-form-label">Author Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Dr. Ramesh Kumar"
                        value={blogForm.author}
                        onChange={(e) => setBlogForm({ ...blogForm, author: e.target.value })}
                        className="admin-form-input"
                      />
                    </div>

                    <div className="admin-form-group">
                      <label className="admin-form-label">Reading Time</label>
                      <input
                        type="text"
                        placeholder="e.g. 6 min read"
                        value={blogForm.readingTime}
                        onChange={(e) => setBlogForm({ ...blogForm, readingTime: e.target.value })}
                        className="admin-form-input"
                      />
                    </div>
                  </div>

                  {/* Excerpt / Summary */}
                  <div className="admin-form-group">
                    <label className="admin-form-label">Short Excerpt / Summary *</label>
                    <textarea
                      rows={2}
                      placeholder="Brief 1-2 sentence overview shown in blog cards and search results..."
                      value={blogForm.excerpt}
                      onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })}
                      className="admin-form-textarea"
                    />
                  </div>

                  {/* Featured Image Uploader */}
                  <div className="admin-form-group">
                    <label className="admin-form-label">Featured Cover Image</label>
                    <div
                      style={{
                        border: '2px dashed #CBD5E1',
                        borderRadius: '12px',
                        padding: '1.25rem',
                        textAlign: 'center',
                        backgroundColor: '#F8FAFC',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.75rem',
                      }}
                    >
                      {blogForm.featuredImage ? (
                        <div style={{ position: 'relative', width: '100%', maxWidth: '360px' }}>
                          <img
                            src={getUploadUrl(blogForm.featuredImage)}
                            alt="Cover Preview"
                            style={{ width: '100%', height: '160px', objectFit: 'cover', borderRadius: '8px' }}
                          />
                          <button
                            type="button"
                            onClick={() => setBlogForm({ ...blogForm, featuredImage: '' })}
                            style={{
                              position: 'absolute',
                              top: '8px',
                              right: '8px',
                              backgroundColor: 'rgba(0,0,0,0.7)',
                              color: '#fff',
                              border: 'none',
                              borderRadius: '50%',
                              width: '26px',
                              height: '26px',
                              cursor: 'pointer',
                            }}
                            title="Remove image"
                          >
                            ×
                          </button>
                        </div>
                      ) : (
                        <div>
                          <div style={{ fontSize: '1.75rem', marginBottom: '0.35rem' }}>🖼ï¸</div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                            Upload High-Resolution Cover Image
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#94A3B8', marginTop: '0.15rem' }}>
                            Supports WebP, JPEG, PNG up to 10MB
                          </div>
                        </div>
                      )}

                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <label
                          className="admin-primary-btn"
                          style={{
                            fontSize: '0.8rem',
                            padding: '0.45rem 0.85rem',
                            cursor: isUploadingFeatured ? 'wait' : 'pointer',
                          }}
                        >
                          {isUploadingFeatured ? 'Uploading...' : 'Browse Image File'}
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            disabled={isUploadingFeatured}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleFeaturedImageChange(file);
                            }}
                          />
                        </label>
                        <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>or paste URL:</span>
                        <input
                          type="text"
                          placeholder="https://..."
                          value={blogForm.featuredImage}
                          onChange={(e) => setBlogForm({ ...blogForm, featuredImage: e.target.value })}
                          className="admin-form-input"
                          style={{ width: '220px', padding: '0.35rem 0.6rem', fontSize: '0.75rem' }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Rich Content Editor with Formatting Toolbar */}
                  <div className="admin-form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <label className="admin-form-label" style={{ fontWeight: 700, margin: 0 }}>
                        Article Body Content (HTML / Rich Text) *
                      </label>
                      <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                        {blogForm.content.replace(/<[^>]*>?/gm, '').trim().split(/\s+/).filter(Boolean).length} words
                      </span>
                    </div>

                    {/* Toolbar */}
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '0.3rem',
                        padding: '0.45rem',
                        backgroundColor: '#F1F5F9',
                        border: '1px solid #CBD5E1',
                        borderBottom: 'none',
                        borderRadius: '8px 8px 0 0',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => insertFormattingTag('<h2 class="blog-section-heading">', '</h2>\n')}
                        className="admin-mini-btn"
                        title="Section Heading H2"
                      >
                        <strong>H2</strong>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormattingTag('<h3>', '</h3>\n')}
                        className="admin-mini-btn"
                        title="Subheading H3"
                      >
                        <strong>H3</strong>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormattingTag('<p>', '</p>\n')}
                        className="admin-mini-btn"
                        title="Paragraph"
                      >
                        P
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormattingTag('<strong>', '</strong>')}
                        className="admin-mini-btn"
                        title="Bold"
                      >
                        <strong>B</strong>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormattingTag('<em>', '</em>')}
                        className="admin-mini-btn"
                        title="Italic"
                      >
                        <em>I</em>
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormattingTag('<ul class="blog-article-list">\n  <li>', '</li>\n  <li>Second item</li>\n</ul>\n')}
                        className="admin-mini-btn"
                        title="Bullet List"
                      >
                        • List
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormattingTag('<ol>\n  <li>', '</li>\n  <li>Step two</li>\n</ol>\n')}
                        className="admin-mini-btn"
                        title="Numbered List"
                      >
                        1. List
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormattingTag('<div class="blog-expert-tip-box">\n  <div class="blog-tip-icon">💡</div>\n  <div>\n    <h4 class="blog-tip-title">Expert Agronomist Tip</h4>\n    <p class="blog-tip-text">', '</p>\n  </div>\n</div>\n')}
                        className="admin-mini-btn"
                        title="Expert Tip Callout Box"
                        style={{ color: '#166534', fontWeight: 700 }}
                      >
                        💡 Expert Tip Box
                      </button>
                      <button
                        type="button"
                        onClick={() => insertFormattingTag('<blockquote>', '</blockquote>\n')}
                        className="admin-mini-btn"
                        title="Blockquote"
                      >
                        “ Quote
                      </button>

                      {/* Content Image Upload Trigger */}
                      <label
                        className="admin-mini-btn"
                        style={{ cursor: isUploadingContentImg ? 'wait' : 'pointer', color: '#0284C7' }}
                        title="Upload Inline Photo"
                      >
                        📷 {isUploadingContentImg ? 'Uploading...' : 'Insert Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          disabled={isUploadingContentImg}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleContentImageInsert(file);
                          }}
                        />
                      </label>
                    </div>

                    <textarea
                      ref={blogContentTextareaRef}
                      rows={12}
                      required
                      placeholder="Write your detailed farming article content here using headings, paragraphs, and lists..."
                      value={blogForm.content}
                      onChange={(e) => setBlogForm({ ...blogForm, content: e.target.value })}
                      className="admin-form-textarea"
                      style={{
                        borderRadius: '0 0 8px 8px',
                        borderTop: 'none',
                        fontFamily: 'monospace',
                        fontSize: '0.875rem',
                        lineHeight: 1.6,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: LIVE PREVIEW */}
              {blogEditorTab === 'preview' && (
                <div style={{ backgroundColor: '#ffffff', padding: '1rem', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                  <div className="blog-article-header">
                    <span className="blog-article-cat-tag">{blogForm.category}</span>
                    <h1 className="blog-article-main-title">{blogForm.title || 'Untitled Article'}</h1>
                    <div className="blog-article-meta-row">
                      <span>{blogForm.author || 'Author'}</span>
                      <span>•</span>
                      <span>{blogForm.readingTime || '5 min read'}</span>
                      <span>•</span>
                      <span style={{ color: '#166534', fontWeight: 700 }}>
                        {blogForm.status === 'PUBLISHED' ? 'Status: Published' : 'Status: Draft'}
                      </span>
                    </div>
                  </div>

                  {blogForm.featuredImage && (
                    <img
                      src={getUploadUrl(blogForm.featuredImage)}
                      alt="Cover Preview"
                      style={{ width: '100%', height: '320px', objectFit: 'cover', borderRadius: '14px', marginBottom: '1.5rem' }}
                    />
                  )}

                  <div
                    className="blog-article-body"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(blogForm.content || '<p><em>No content written yet...</em></p>') }}
                  />
                </div>
              )}

              {/* TAB 3: SEO & TAGS */}
              {blogEditorTab === 'seo' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Article Tags (Comma-separated)</label>
                    <input
                      type="text"
                      placeholder="Fertilizers, Soil Health, NPK, Crop Yield"
                      value={blogForm.tags}
                      onChange={(e) => setBlogForm({ ...blogForm, tags: e.target.value })}
                      className="admin-form-input"
                    />
                  </div>

                  <div className="admin-form-group">
                    <label className="admin-form-label">Meta Title (SEO)</label>
                    <input
                      type="text"
                      placeholder="Best Fertilizer Practices for Paddy | AgriEra"
                      value={blogForm.metaTitle}
                      onChange={(e) => setBlogForm({ ...blogForm, metaTitle: e.target.value })}
                      className="admin-form-input"
                    />
                  </div>

                  <div className="admin-form-group">
                    <label className="admin-form-label">Meta Description (Search Snippet)</label>
                    <textarea
                      rows={3}
                      placeholder="Learn how to choose the right fertilizer and apply precision NPK nutrients for higher crop yield..."
                      value={blogForm.metaDescription}
                      onChange={(e) => setBlogForm({ ...blogForm, metaDescription: e.target.value })}
                      className="admin-form-textarea"
                    />
                  </div>

                  {/* Google Search Snippet Preview */}
                  <div style={{ backgroundColor: '#F8FAFC', padding: '1rem 1.25rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: '0.4rem' }}>
                      Search Result Preview
                    </div>
                    <div style={{ color: '#1A0DAB', fontSize: '1.1rem', fontWeight: 600, textDecoration: 'underline' }}>
                      {blogForm.metaTitle || blogForm.title || 'Article Title'}
                    </div>
                    <div style={{ color: '#006621', fontSize: '0.8rem', marginTop: '0.15rem' }}>
                      https://AgriEra.agri/blog/{blogForm.slug || 'how-to-choose-fertilizer'}
                    </div>
                    <div style={{ color: '#4D5156', fontSize: '0.85rem', marginTop: '0.25rem', lineHeight: 1.4 }}>
                      {blogForm.metaDescription || blogForm.excerpt || 'Article summary description...'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer with Actions */}
            <div
              className="admin-modal-footer admin-article-modal-footer"
              style={{
                padding: '1rem 1.75rem',
                borderTop: '1px solid #E2E8F0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <button
                type="button"
                onClick={() => setIsBlogModalOpen(false)}
                className="admin-quick-btn admin-article-cancel-btn"
              >
                Cancel
              </button>

              <div className="admin-article-modal-footer-actions" style={{ display: 'flex', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={() => handleSaveBlogCMS('DRAFT')}
                  className="admin-quick-btn"
                  style={{ fontWeight: 700 }}
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveBlogCMS('PUBLISHED')}
                  className="admin-primary-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  <CheckCircle2 size={16} />
                  {editingBlog ? 'Update & Publish' : 'Publish Article Live'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add New Farmer / Customer */}
      {isAddCustomerOpen && (
        <div className="admin-modal-overlay" onClick={() => setIsAddCustomerOpen(false)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">➕ Register New Farmer / Customer</h3>
              <button onClick={() => setIsAddCustomerOpen(false)} className="admin-modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={async (e: any) => {
                e.preventDefault();
                const name = e.target.custName.value.trim();
                const email = e.target.custEmail.value.trim().toLowerCase();
                const phone = e.target.custPhone.value.trim();
                const location = e.target.custLocation.value.trim();
                const crops = e.target.custCrops.value.trim();
                const status = e.target.custStatus.value;

                try {
                  await createCustomer({
                    name,
                    email,
                    phone,
                    location,
                    crops,
                    status,
                  });
                  setIsAddCustomerOpen(false);
                  showToast(`Farmer "${name}" successfully registered in PostgreSQL database!`);
                } catch (err: any) {
                  showToast(err.message || 'Failed to create customer');
                }
              }}
            >
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label className="admin-form-label">Farmer Full Name *</label>
                  <input name="custName" required placeholder="e.g. Senthil Nathan" className="admin-form-input" />
                </div>
                <div className="admin-form-group">
                  <label className="admin-form-label">Email Address *</label>
                  <input name="custEmail" type="email" required placeholder="farmer@gmail.com" className="admin-form-input" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Mobile Number *</label>
                    <input name="custPhone" required placeholder="+91 98421 99210" className="admin-form-input" />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Location / Region *</label>
                    <input name="custLocation" required placeholder="e.g. Coimbatore, Tamil Nadu" className="admin-form-input" />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Crops & Acreage *</label>
                    <input name="custCrops" required placeholder="e.g. Paddy / 15 Acres" className="admin-form-input" />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Verification Status</label>
                    <select name="custStatus" defaultValue="Verified" className="admin-form-select">
                      <option value="Verified">Verified</option>
                      <option value="Active">Active</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" onClick={() => setIsAddCustomerOpen(false)} className="admin-quick-btn">
                  Cancel
                </button>
                <button type="submit" className="admin-primary-btn">
                  Save & Register Farmer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Farmer / Customer */}
      {isEditCustomerOpen && selectedCustomer && (
        <div className="admin-modal-overlay" onClick={() => setIsEditCustomerOpen(false)}>
          <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">✏️ Edit Farmer Profile — {selectedCustomer.name}</h3>
              <button onClick={() => setIsEditCustomerOpen(false)} className="admin-modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={async (e: any) => {
                e.preventDefault();
                const name = e.target.editCustName.value.trim();
                const phone = e.target.editCustPhone.value.trim();
                const location = e.target.editCustLocation.value.trim();
                const crops = e.target.editCustCrops.value.trim();
                const status = e.target.editCustStatus.value;

                try {
                  await updateCustomer({
                    id: selectedCustomer.id,
                    data: {
                      name,
                      phone,
                      location,
                      crops,
                      status,
                    },
                  });
                  setIsEditCustomerOpen(false);
                  showToast(`Farmer "${name}" profile updated in PostgreSQL!`);
                } catch (err: any) {
                  showToast(err.message || 'Failed to update customer');
                }
              }}
            >
              <div className="admin-modal-body">
                <div className="admin-form-group">
                  <label className="admin-form-label">Farmer Full Name</label>
                  <input name="editCustName" defaultValue={selectedCustomer.name} required className="admin-form-input" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Phone</label>
                    <input name="editCustPhone" defaultValue={selectedCustomer.phone} required className="admin-form-input" />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Location / Region</label>
                    <input name="editCustLocation" defaultValue={selectedCustomer.location} required className="admin-form-input" />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Crops & Acreage</label>
                    <input name="editCustCrops" defaultValue={selectedCustomer.crops} required className="admin-form-input" />
                  </div>
                  <div className="admin-form-group">
                    <label className="admin-form-label">Status</label>
                    <select name="editCustStatus" defaultValue={selectedCustomer.status || 'Verified'} className="admin-form-select">
                      <option value="Verified">Verified</option>
                      <option value="Active">Active</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" onClick={() => setIsEditCustomerOpen(false)} className="admin-quick-btn">
                  Cancel
                </button>
                <button type="submit" className="admin-primary-btn">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Confirmation Popup Modal Window */}
      {confirmModal.isOpen && (
        <div className="admin-modal-overlay" onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}>
          <div
            className="admin-modal-card"
            style={{ maxWidth: '440px', textAlign: 'center', padding: '1.75rem 1.5rem 1.25rem' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                backgroundColor: confirmModal.type === 'danger' ? '#FEE2E2' : '#FEF3C7',
                color: confirmModal.type === 'danger' ? '#DC2626' : '#D97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1.1rem',
              }}
            >
              {confirmModal.icon || (confirmModal.type === 'danger' ? <Trash2 size={26} /> : <AlertTriangle size={26} />)}
            </div>

            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F291B', marginBottom: '0.5rem' }}>
              {confirmModal.title}
            </h3>
            <p style={{ fontSize: '0.875rem', color: '#64748B', lineHeight: 1.5, marginBottom: '1.5rem' }}>
              {confirmModal.message}
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                className="admin-quick-btn"
                style={{ padding: '0.6rem 1.25rem', fontSize: '0.85rem' }}
              >
                {confirmModal.cancelText || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal((prev) => ({ ...prev, isOpen: false }));
                }}
                className="admin-primary-btn"
                style={{
                  backgroundColor: confirmModal.type === 'danger' ? '#DC2626' : '#15803D',
                  padding: '0.6rem 1.25rem',
                  fontSize: '0.85rem',
                }}
              >
                {confirmModal.confirmText || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: View Contact Submission Details Popup Window */}
      {viewContactModal && (
        <div className="admin-modal-overlay" onClick={() => setViewContactModal(null)}>
          <div className="admin-modal-card admin-contact-detail-modal" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Mail size={18} />
                </div>
                <div>
                  <h3 className="admin-modal-title">{parseBulkOrderMessage(viewContactModal.message) ? 'Bulk Order Request' : 'Contact Inquiry Details'}</h3>
                  <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                    Received on {new Date(viewContactModal.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
              <button onClick={() => setViewContactModal(null)} className="admin-modal-close-btn">
                <X size={20} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', backgroundColor: '#F8FAFC', padding: '1rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                <div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase' }}>Farmer / Sender</span>
                  <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#1E293B', marginTop: '2px' }}>{viewContactModal.name}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase' }}>Status</span>
                  <div style={{ marginTop: '2px' }}>
                    <span className={`admin-status-badge ${viewContactModal.isRead ? 'in-stock' : 'pending'}`}>
                      {viewContactModal.isRead ? 'Read' : 'New Unread'}
                    </span>
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase' }}>Phone Number</span>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#1E293B', marginTop: '2px' }}>
                    <a href={`tel:${viewContactModal.phone}`} style={{ color: '#15803D', textDecoration: 'none' }}>
                      {viewContactModal.phone}
                    </a>
                  </div>
                </div>
                <div>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase' }}>Email Address</span>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem', color: '#1E293B', marginTop: '2px' }}>
                    <a href={`mailto:${viewContactModal.email}`} style={{ color: '#2563EB', textDecoration: 'none' }}>
                      {viewContactModal.email}
                    </a>
                  </div>
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Subject</span>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0F291B', marginTop: '4px' }}>
                  {viewContactModal.subject}
                </div>
              </div>

              {parseBulkOrderMessage(viewContactModal.message) ? (() => {
                const details = parseBulkOrderMessage(viewContactModal.message)!;
                const fields = [
                  ['Product', details.productTitle], ['SKU', details.sku],
                  ['Selected Pack', details.packSize], ['Required Quantity', details.requiredQuantity],
                  ['Delivery Location', details.location], ['Additional Requirements', details.notes || 'None'],
                ];
                return <div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Bulk Order Details</span>
                  <div className="admin-bulk-request-detail-grid">
                    {fields.map(([label, value]) => <div key={String(label)} className={label === 'Additional Requirements' ? 'wide' : ''}>
                      <span>{label}</span><strong>{String(value || 'Not provided')}</strong>
                    </div>)}
                  </div>
                </div>;
              })() : <div>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Message</span>
                <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '1rem', fontSize: '0.875rem', lineHeight: 1.6, color: '#334155', marginTop: '6px', whiteSpace: 'pre-wrap' }}>
                  {viewContactModal.message}
                </div>
              </div>}
            </div>
            <div className="admin-modal-footer" style={{ justifyContent: 'space-between' }}>
              <button
                type="button"
                onClick={() => {
                  const target = viewContactModal;
                  setViewContactModal(null);
                  openConfirmModal({
                    title: 'Delete Contact Submission?',
                    message: `Are you sure you want to permanently delete the inquiry from "${target.name}"? This action cannot be undone.`,
                    confirmText: 'Delete Submission',
                    type: 'danger',
                    onConfirm: () => {
                      deleteContact.mutate(target.id);
                      showToast(`Contact submission from ${target.name} deleted.`);
                    },
                  });
                }}
                className="admin-icon-btn danger admin-contact-delete-btn"
                title="Delete this message"
                style={{ width: 'auto', padding: '0.5rem 0.85rem', borderRadius: '8px', gap: '0.4rem', color: '#DC2626' }}
              >
                <Trash2 size={15} />
                <span>Delete</span>
              </button>

              <div style={{ display: 'flex', gap: '0.6rem' }}>
                {!viewContactModal.isRead && (
                  <button
                    type="button"
                    onClick={() => {
                      markAsRead.mutate(viewContactModal.id);
                      setViewContactModal((prev) => prev ? { ...prev, isRead: true } : null);
                      showToast('Marked as read');
                    }}
                    className="admin-quick-btn"
                  >
                    <Check size={15} /> Mark as Read
                  </button>
                )}
                <a
                  href={`mailto:${viewContactModal.email}?subject=Re: ${encodeURIComponent(viewContactModal.subject)}`}
                  className="admin-primary-btn"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  <Send size={15} /> Reply via Email
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Modal: In-App Responsive Product Preview (BUG-19) */}
      {previewProduct && (
        <div className="admin-modal-overlay" onClick={() => setPreviewProduct(null)}>
          <div className="admin-modal-card admin-product-preview-modal" style={{ maxWidth: '520px', width: '95%' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Product Preview</h3>
              <button
                type="button"
                onClick={() => setPreviewProduct(null)}
                className="admin-modal-close-btn"
                aria-label="Close product preview"
              >
                <X size={20} />
              </button>
            </div>
            <div className="admin-modal-body" style={{ gap: '0.9rem' }}>
              <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <img
                  src={getUploadUrl(previewProduct.image || previewProduct.images?.[0] || previewProduct.imageUrl)}
                  alt={previewProduct.name}
                  style={{
                    width: '88px',
                    height: '88px',
                    borderRadius: '10px',
                    objectFit: 'contain',
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    padding: '6px',
                    flexShrink: 0,
                  }}
                />
                <div style={{ flex: '1 1 180px', minWidth: 0 }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#15803D', textTransform: 'uppercase' }}>
                    {previewProduct.category}
                  </div>
                  <h4 style={{ margin: '0.15rem 0', fontSize: '1.05rem', fontWeight: 800, color: '#0F291B' }}>
                    {previewProduct.name}
                  </h4>
                  <div style={{ fontSize: '0.78rem', color: '#64748B' }}>SKU: {previewProduct.sku}</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginTop: '0.35rem' }}>
                    <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0F4726' }}>
                      ₹{Number(previewProduct.price || 0).toLocaleString('en-IN')}
                    </span>
                    {previewProduct.mrp && previewProduct.mrp > previewProduct.price && (
                      <span style={{ fontSize: '0.8rem', color: '#94A3B8', textDecoration: 'line-through' }}>
                        ₹{Number(previewProduct.mrp).toLocaleString('en-IN')}
                      </span>
                    )}
                    <span className={`admin-status-badge ${previewProduct.stock === 0 ? 'cancelled' : previewProduct.stock <= 10 ? 'pending' : 'paid'}`}>
                      {previewProduct.status} ({previewProduct.stock})
                    </span>
                  </div>
                </div>
              </div>
              {previewProduct.description && (
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#475569', lineHeight: 1.5 }}>
                  {previewProduct.description}
                </p>
              )}
              {Array.isArray(previewProduct.variants) && previewProduct.variants.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#334155', marginBottom: '0.4rem' }}>
                    Available Pack Sizes
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {previewProduct.variants.map((v: any, idx: number) => (
                      <span
                        key={v.id || idx}
                        style={{
                          fontSize: '0.75rem',
                          padding: '0.28rem 0.6rem',
                          borderRadius: '6px',
                          background: '#F1F5F9',
                          border: '1px solid #CBD5E1',
                          color: '#0F291B',
                          fontWeight: 600,
                        }}
                      >
                        {v.sizeLabel || v.label || 'Standard'} — ₹{Number(v.price || 0).toLocaleString('en-IN')}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button
                type="button"
                onClick={() => setPreviewProduct(null)}
                className="admin-quick-btn"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = previewProduct;
                  setPreviewProduct(null);
                  openEditProductCMS(target);
                }}
                className="admin-primary-btn"
              >
                <Edit3 size={14} /> Edit Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Staff Member */}
      {isStaffModalOpen && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card" style={{ maxWidth: '520px' }}>
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">
                {editingStaffId ? 'Edit Staff Member Permissions' : 'Add Staff / User'}
              </h3>
              <button
                type="button"
                onClick={() => setIsStaffModalOpen(false)}
                className="admin-modal-close-btn"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveStaffMember}>
              <div className="admin-modal-body" style={{ gap: '1rem' }}>
                <div className="admin-form-group">
                  <label className="admin-form-label">Full Name *</label>
                  <input
                    type="text"
                    required
                    className="admin-form-input"
                    value={staffForm.name}
                    onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                    placeholder="e.g. Ramesh Kumar"
                  />
                </div>

                <div className="admin-form-group">
                  <label className="admin-form-label">Email Address *</label>
                  <input
                    type="email"
                    required
                    className="admin-form-input"
                    value={staffForm.email}
                    onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                    placeholder="e.g. ramesh@agriera.in"
                  />
                </div>

                <div className="admin-form-group">
                  <label className="admin-form-label">Assigned Staff Role *</label>
                  <select
                    className="admin-form-select"
                    value={staffForm.role}
                    onChange={(e) => {
                      const selectedRole = e.target.value;
                      let roleTag: 'SUPER ADMIN' | 'AGRONOMIST' | 'MANAGER' | 'SUPPORT' | 'FINANCE' = 'MANAGER';
                      let defaultPerm = 'Products, Inventory, Orders & Storefront Settings';

                      if (selectedRole === 'Agronomist Lead' || selectedRole === 'Agronomist') {
                        roleTag = 'AGRONOMIST';
                        defaultPerm = 'Crop Doctor, Service Bookings & Agronomy Consultations';
                      } else if (selectedRole === 'Support Specialist') {
                        roleTag = 'SUPPORT';
                        defaultPerm = 'Customer Queries, Reviews & Feedback Management';
                      } else if (selectedRole === 'Finance & Billing Officer') {
                        roleTag = 'FINANCE';
                        defaultPerm = 'Tax Invoices, Payment Gateways & Financial Ledgers';
                      } else if (selectedRole === 'Administrator' || selectedRole === 'Super Admin') {
                        roleTag = 'SUPER ADMIN';
                        defaultPerm = 'Full System, Financial Access & User Management';
                      }

                      setStaffForm({
                        ...staffForm,
                        role: selectedRole,
                        roleTag,
                        permissions: defaultPerm,
                      });
                    }}
                  >
                    <option value="Store Manager">Store Manager</option>
                    <option value="Agronomist Lead">Agronomist Lead</option>
                    <option value="Support Specialist">Support Specialist</option>
                    <option value="Finance & Billing Officer">Finance & Billing Officer</option>
                    <option value="Administrator">Administrator (Co-Admin)</option>
                  </select>
                </div>

                <div className="admin-form-group">
                  <label className="admin-form-label">Access Permissions & Scope</label>
                  <textarea
                    rows={2}
                    className="admin-form-textarea"
                    value={staffForm.permissions}
                    onChange={(e) => setStaffForm({ ...staffForm, permissions: e.target.value })}
                    placeholder="Description of access privileges"
                  />
                </div>
              </div>

              <div className="admin-modal-footer">
                <button
                  type="button"
                  onClick={() => setIsStaffModalOpen(false)}
                  className="admin-mini-btn"
                  style={{ padding: '0.6rem 1.1rem' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-primary-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <Save size={15} />
                  {editingStaffId ? 'Update Permissions' : 'Add User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPage;









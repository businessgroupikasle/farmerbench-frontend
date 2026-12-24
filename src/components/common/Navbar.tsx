import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';
import {
  ShoppingCart,
  ChevronDown,
  User as UserIcon,
  LogOut,
  LayoutDashboard,
  ShieldCheck,
  PackageCheck,
  Heart,
  Menu,
  X,
  Send,
  Tractor,
  Droplets,
  CloudRain,
  Briefcase,
  Stethoscope,
  CalendarDays,
  House,
  LayoutGrid,
} from 'lucide-react';
import farmerLogo from '../../assets/AgriEra-logo-mark.png';
import { LogoutModal } from './LogoutModal';
import { LanguageSelector } from './LanguageSelector';
import './Navbar.css';
import { getUploadUrl } from '../../utils/image';

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { totalItems } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isHome = location.pathname === '/' || location.pathname === '/home';
  const isAbout = location.pathname === '/about';
  const isServices = location.pathname === '/services';
  const isCropServices = location.pathname.includes('crop') || location.hash.includes('crop');
  const isProducts = location.pathname === '/products' || location.pathname === '/categories' || location.pathname === '/catalog' || location.pathname.startsWith('/product');
  const isContact = location.pathname === '/contact';

  return (
    <>
      <header className="agriflow-header">
        <div className="container agriflow-nav-container">
          {/* Brand Logo - AgriEra */}
          <Link to="/" className="agriflow-brand" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', textDecoration: 'none', flexShrink: 0, whiteSpace: 'nowrap' }}>
            <img
              src={farmerLogo}
              alt="AgriEra Logo"
              className="agriflow-brand-logo"
            />
            <span
              className="agriflow-brand-text notranslate"
              translate="no"
              style={{ fontSize: '1.45rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#165B33', whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              AgriEra
            </span>
          </Link>

          {/* Desktop Navigation & Actions */}
          <div className="agriflow-nav-wrapper hide-mobile">
            <nav className="agriflow-nav-links">
              <Link to="/" className={`agriflow-nav-link ${isHome ? 'active-pill' : ''}`}>
                Home
              </Link>
              <Link to="/about" className={`agriflow-nav-link ${isAbout ? 'active-text' : ''}`}>
                About
              </Link>

              {/* 1. Services Dropdown on Hover */}
              <div className="agriflow-dropdown-wrapper">
                <Link
                  to="/services"
                  className={`agriflow-nav-link agriflow-dropdown-trigger ${isServices ? 'active-text' : ''}`}
                >
                  <span>Services</span>
                  <ChevronDown size={14} className="agriflow-dropdown-chevron" />
                </Link>
                <div className="agriflow-nav-dropdown-menu">
                  <Link to="/services/farm-development" className="agriflow-dropdown-subitem">
                    <div className="agriflow-dropdown-icon-box">
                      <Tractor size={17} />
                    </div>
                    <div className="agriflow-dropdown-info">
                      <span className="agriflow-dropdown-title">Farm Development</span>
                      <span className="agriflow-dropdown-sub">Land planning, leveling & setup</span>
                    </div>
                  </Link>
                  <Link to="/services/well-development" className="agriflow-dropdown-subitem">
                    <div className="agriflow-dropdown-icon-box">
                      <Droplets size={17} />
                    </div>
                    <div className="agriflow-dropdown-info">
                      <span className="agriflow-dropdown-title">Well Development</span>
                      <span className="agriflow-dropdown-sub">Borewell & groundwater recharge</span>
                    </div>
                  </Link>
                  <Link to="/services/drip-irrigation" className="agriflow-dropdown-subitem">
                    <div className="agriflow-dropdown-icon-box">
                      <CloudRain size={17} />
                    </div>
                    <div className="agriflow-dropdown-info">
                      <span className="agriflow-dropdown-title">Drip Irrigation</span>
                      <span className="agriflow-dropdown-sub">Micro-drip & fertigation network</span>
                    </div>
                  </Link>
                  <Link to="/services/farm-consultancy" className="agriflow-dropdown-subitem">
                    <div className="agriflow-dropdown-icon-box">
                      <Briefcase size={17} />
                    </div>
                    <div className="agriflow-dropdown-info">
                      <span className="agriflow-dropdown-title">Farm Consultancy</span>
                      <span className="agriflow-dropdown-sub">Expert agronomy & yield guidance</span>
                    </div>
                  </Link>
                </div>
              </div>

              <Link to="/products" className={`agriflow-nav-link ${isProducts ? 'active-text' : ''}`}>
                Products
              </Link>

              {/* 2. Crop Services Dropdown on Hover */}
              <div className="agriflow-dropdown-wrapper">
                <button
                  type="button"
                  className={`agriflow-nav-link agriflow-dropdown-trigger ${isCropServices ? 'active-text' : ''}`}
                  aria-haspopup="menu"
                >
                  <span>Crop Services</span>
                  <ChevronDown size={14} className="agriflow-dropdown-chevron" />
                </button>
                <div className="agriflow-nav-dropdown-menu">
                  <Link to="/crop-doctor" className="agriflow-dropdown-subitem">
                    <div className="agriflow-dropdown-icon-box">
                      <Stethoscope size={17} />
                    </div>
                    <div className="agriflow-dropdown-info">
                      <span className="agriflow-dropdown-title">Crop Doctor</span>
                      <span className="agriflow-dropdown-sub">AI & expert disease, pest diagnostics</span>
                    </div>
                  </Link>
                  <Link to="/crop-calendar" className="agriflow-dropdown-subitem">
                    <div className="agriflow-dropdown-icon-box">
                      <CalendarDays size={17} />
                    </div>
                    <div className="agriflow-dropdown-info">
                      <span className="agriflow-dropdown-title">Crop Calendar</span>
                      <span className="agriflow-dropdown-sub">Sowing, irrigation & harvest tracker</span>
                    </div>
                  </Link>
                </div>
              </div>
            </nav>

            {/* CTA Button: Contact Us */}
            <Link to="/contact" className={`agriflow-btn-contact ${isContact ? 'active' : ''}`} style={{ textDecoration: 'none' }}>
              Contact Us
            </Link>

            {/* Right Action Group: Cart, My Account, Language Selector */}
            <div className="agriflow-header-actions">
              {/* Cart Widget */}
              <Link to="/cart" className="agriflow-cart-widget-btn" aria-label="View shopping cart" style={{ textDecoration: 'none' }}>
                <div className="agriflow-cart-icon-box">
                  <ShoppingCart size={18} strokeWidth={2.2} />
                  <span className="agriflow-cart-green-badge">{totalItems}</span>
                </div>
                <span className="agriflow-cart-widget-title">Cart</span>
              </Link>

              {/* Vertical Divider */}
              <div className="agriflow-actions-divider" />

              {/* Account Widget (Login / Register) */}
              <div ref={userMenuRef} className="agriflow-account-widget" style={{ position: 'relative' }}>
                <button
                  onClick={() => {
                    if (isAuthenticated && user) {
                      setIsUserMenuOpen(!isUserMenuOpen);
                    } else {
                      navigate('/login');
                    }
                  }}
                  className="agriflow-account-btn"
                  title="My Account"
                >
                  {!(isAuthenticated && isAdmin) && (
                    <div className="agriflow-icon-box">
                      {isAuthenticated && user?.avatarUrl && !avatarFailed ? (
                        <img
                          src={getUploadUrl(user.avatarUrl)}
                          alt={user.name}
                          onError={() => setAvatarFailed(true)}
                          style={{ width: '28px', height: '28px', borderRadius: '6px', objectFit: 'cover' }}
                        />
                      ) : (
                        <UserIcon size={18} strokeWidth={2.2} />
                      )}
                    </div>
                  )}
                  <div className="agriflow-account-text">
                    <span className="agriflow-account-title">
                      {isAuthenticated && user ? (isAdmin ? ' Admin' : `Hi, ${(user.name || user.email?.split('@')[0] || 'Farmer').split(' ')[0]}`) : 'Login / Register'}
                      <ChevronDown size={13} strokeWidth={2.6} />
                    </span>
                  </div>
                </button>

                {/* Dropdown menu when logged in */}
                {isAuthenticated && user && isUserMenuOpen && (
                  <div className="agriflow-user-menu animate-fade-in">
                    <div style={{ padding: '0.6rem 0.75rem', borderBottom: '1px solid #E2E8F0', marginBottom: '0.25rem' }}>
                      <p style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0F4726', margin: 0, lineHeight: 1.3 }}>
                        {isAdmin ? 'Admin' : (user.name || user.email?.split('@')[0] || 'Farmer')}
                      </p>
                      <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '0.2rem 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {user.email}
                      </p>
                    </div>

                    <Link to="/dashboard" onClick={() => setIsUserMenuOpen(false)} className="agriflow-user-menu-item">
                      <LayoutDashboard size={15} /> Dashboard
                    </Link>
                    <Link to="/dashboard?tab=profile" onClick={() => setIsUserMenuOpen(false)} className="agriflow-user-menu-item">
                      <UserIcon size={15} /> My Profile
                    </Link>
                    <Link to="/dashboard?tab=orders" onClick={() => setIsUserMenuOpen(false)} className="agriflow-user-menu-item">
                      <PackageCheck size={15} /> My Orders
                    </Link>
                    <Link to="/dashboard?tab=wishlist" onClick={() => setIsUserMenuOpen(false)} className="agriflow-user-menu-item">
                      <Heart size={15} /> Wishlist
                    </Link>
                    {isAdmin && (
                      <Link to="/admin" onClick={() => setIsUserMenuOpen(false)} className="agriflow-user-menu-item" style={{ color: '#D97706', fontWeight: 600 }}>
                        <ShieldCheck size={15} /> Admin Portal
                      </Link>
                    )}
                    <button
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        setIsLogoutModalOpen(true);
                      }}
                      className="agriflow-user-menu-item"
                      style={{ background: 'transparent', border: 'none', color: '#DC2626', borderTop: '1px solid #E2E8F0', marginTop: '0.25rem', paddingTop: '0.6rem', width: '100%', cursor: 'pointer' }}
                    >
                      <LogOut size={15} /> Logout
                    </button>
                  </div>
                )}
              </div>

              {/* Language Selector (Directly next to Login / Account button) */}
              <LanguageSelector />
            </div>
          </div>

          {/* Mobile Menu & Cart */}
          <div style={{ display: 'none', alignItems: 'center', gap: '0.6rem' }} className="show-mobile-flex">
            <LanguageSelector />
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              style={{ background: 'transparent', border: 'none', color: '#294337', cursor: 'pointer' }}
              aria-label="Open mobile menu"
            >
              {isMobileMenuOpen ? <X size={26} /> : <Menu size={26} />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {isMobileMenuOpen && (
          <div className="agriflow-mobile-menu animate-fade-in">
            {/* The language selector lives in the mobile header only, so it is not shown twice (P2-142). */}
            <Link to="/" onClick={() => setIsMobileMenuOpen(false)} className={`agriflow-nav-link ${isHome ? 'active-text' : ''}`}>
              Home
            </Link>
            <Link to="/about" onClick={() => setIsMobileMenuOpen(false)} className={`agriflow-nav-link ${isAbout ? 'active-text' : ''}`}>
              About
            </Link>
            <details className="agriflow-mobile-nav-group">
              <summary className={`agriflow-nav-link agriflow-mobile-nav-summary ${isServices ? 'active-text' : ''}`}>
                <Link
                  to="/services"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMobileMenuOpen(false);
                  }}
                  className="agriflow-mobile-summary-link"
                >
                  Services
                </Link>
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <div className="agriflow-mobile-submenu">
                <Link to="/services/farm-development" onClick={() => setIsMobileMenuOpen(false)}><Tractor size={14} /> Farm Development</Link>
                <Link to="/services/well-development" onClick={() => setIsMobileMenuOpen(false)}><Droplets size={14} /> Well Development</Link>
                <Link to="/services/drip-irrigation" onClick={() => setIsMobileMenuOpen(false)}><CloudRain size={14} /> Drip Irrigation</Link>
                <Link to="/services/farm-consultancy" onClick={() => setIsMobileMenuOpen(false)}><Briefcase size={14} /> Farm Consultancy</Link>
              </div>
            </details>

            <details className="agriflow-mobile-nav-group">
              <summary className={`agriflow-nav-link agriflow-mobile-nav-summary ${isCropServices ? 'active-text' : ''}`}>
                <span>Crop Services</span>
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <div className="agriflow-mobile-submenu">
                <Link to="/crop-doctor" onClick={() => setIsMobileMenuOpen(false)}><Stethoscope size={14} /> Crop Doctor</Link>
                <Link to="/crop-calendar" onClick={() => setIsMobileMenuOpen(false)}><CalendarDays size={14} /> Crop Calendar</Link>
              </div>
            </details>
            <Link to="/products" onClick={() => setIsMobileMenuOpen(false)} className={`agriflow-nav-link ${isProducts ? 'active-text' : ''}`}>
              Products
            </Link>
            <Link
              to="/contact"
              onClick={() => setIsMobileMenuOpen(false)}
              className="agriflow-btn-contact"
              style={{ marginTop: '0.5rem', textDecoration: 'none', textAlign: 'center' }}
            >
              Contact Us
            </Link>
            {!isAuthenticated ? (
              <button onClick={() => { setIsMobileMenuOpen(false); navigate('/login'); }} className="agriflow-auth-btn" style={{ padding: '0.75rem', marginTop: '0.5rem' }}>
                Sign In / Register
              </button>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem' }}>
                <Link to="/dashboard?tab=profile" onClick={() => setIsMobileMenuOpen(false)} className="btn btn-secondary" style={{ flex: '1 1 40%', textAlign: 'center', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}>
                  <UserIcon size={15} /> My Profile
                </Link>
                <Link to="/dashboard" onClick={() => setIsMobileMenuOpen(false)} className="btn btn-secondary" style={{ flex: '1 1 40%', textAlign: 'center' }}>
                  Dashboard
                </Link>
                <Link to="/dashboard?tab=wishlist" onClick={() => setIsMobileMenuOpen(false)} className="btn btn-secondary" style={{ flex: '1 1 40%', textAlign: 'center' }}>
                  Wishlist
                </Link>
                <button onClick={() => { setIsMobileMenuOpen(false); setIsLogoutModalOpen(true); }} className="btn btn-danger" style={{ flex: '1 1 40%', padding: '0.65rem 1rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}>
                  <LogOut size={15} /> Logout
                </button>
              </div>
            )}
          </div>
        )}
      </header>

{!location.pathname.startsWith('/product/') && (
      <nav className="agriflow-mobile-bottom-nav" aria-label="Mobile primary navigation">
        <Link to="/" className={`agriflow-mobile-bottom-link ${isHome ? 'is-active' : ''}`} aria-current={isHome ? 'page' : undefined}>
          <House size={21} strokeWidth={isHome ? 2.6 : 2} />
          <span>Home</span>
        </Link>
        <Link to="/categories" className={`agriflow-mobile-bottom-link ${isProducts ? 'is-active' : ''}`} aria-current={isProducts ? 'page' : undefined}>
          <LayoutGrid size={20} strokeWidth={isProducts ? 2.6 : 2} />
          <span>Categories</span>
        </Link>
        <Link
          to={isAuthenticated ? '/dashboard?tab=orders' : '/login'}
          className={`agriflow-mobile-bottom-link ${location.pathname === '/dashboard' && location.search.includes('tab=orders') ? 'is-active' : ''}`}
          aria-current={location.pathname === '/dashboard' && location.search.includes('tab=orders') ? 'page' : undefined}
        >
          <PackageCheck size={21} strokeWidth={location.pathname === '/dashboard' && location.search.includes('tab=orders') ? 2.6 : 2} />
          <span>My Orders</span>
        </Link>
        <Link to="/cart" className={`agriflow-mobile-bottom-link ${location.pathname === '/cart' ? 'is-active' : ''}`} aria-current={location.pathname === '/cart' ? 'page' : undefined}>
          <span className="agriflow-mobile-bottom-icon">
            <ShoppingCart size={21} strokeWidth={location.pathname === '/cart' ? 2.6 : 2} />
            {totalItems > 0 && <span className="agriflow-mobile-bottom-badge">{totalItems > 99 ? '99+' : totalItems}</span>}
          </span>
          <span>Cart</span>
        </Link>
        <Link
          to={isAuthenticated ? '/dashboard' : '/login'}
          className={`agriflow-mobile-bottom-link ${(location.pathname === '/dashboard' && !location.search.includes('tab=orders')) || location.pathname === '/login' ? 'is-active' : ''}`}
          aria-current={(location.pathname === '/dashboard' && !location.search.includes('tab=orders')) || location.pathname === '/login' ? 'page' : undefined}
        >
          <UserIcon size={21} strokeWidth={(location.pathname === '/dashboard' && !location.search.includes('tab=orders')) || location.pathname === '/login' ? 2.6 : 2} />
          <span>Account</span>
        </Link>
      </nav>
      )}

      {/* Logout Confirmation Modal */}
      <LogoutModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={() => {
          logout();
          setIsLogoutModalOpen(false);
        }}
        userName={user?.name}
      />

      {/* Interactive Contact Modal */}
      {isContactModalOpen && (
        <div className="agriflow-modal-overlay" onClick={() => setIsContactModalOpen(false)}>
          <div className="agriflow-modal-card animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setIsContactModalOpen(false)} className="agriflow-modal-close">
              <X size={22} />
            </button>

            {contactSubmitted ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                <div style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: 'rgba(136, 207, 58, 0.2)', color: '#88CF3A', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                  <PackageCheck size={32} />
                </div>
                <h3 style={{ fontSize: '1.5rem', color: '#ffffff', marginBottom: '0.75rem' }}>Thank You for Reaching Out!</h3>
                <p style={{ color: '#94A3B8', fontSize: '0.95rem', marginBottom: '1.5rem' }}>Your message has been sent to the AgriFlow team. We will get back to you within 24 hours.</p>
                <button onClick={() => { setContactSubmitted(false); setIsContactModalOpen(false); }} className="agriflow-btn-contact">Close</button>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#88CF3A' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#88CF3A', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Get in Touch</span>
                </div>
                <h2 style={{ fontSize: '1.65rem', fontWeight: 700, color: '#ffffff', marginBottom: '0.5rem' }}>Contact AgriFlow</h2>
                <p style={{ color: '#94A3B8', fontSize: '0.9rem', marginBottom: '1.5rem' }}>Have questions about agricultural solutions, wholesale orders, or equipment? Send us a message.</p>
                <form onSubmit={(e) => { e.preventDefault(); setContactSubmitted(true); }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#CBD5E1', marginBottom: '0.35rem' }}>Full Name</label>
                    <input required type="text" placeholder="e.g. John Doe" className="agriflow-input" />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#CBD5E1', marginBottom: '0.35rem' }}>Email Address</label>
                    <input required type="email" placeholder="john@example.com" className="agriflow-input" />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#CBD5E1', marginBottom: '0.35rem' }}>Message</label>
                    <textarea required rows={3} placeholder="How can AgriFlow assist your farming & business operations?" className="agriflow-input" style={{ resize: 'none' }} />
                  </div>
                  <button type="submit" className="agriflow-btn-contact" style={{ marginTop: '0.5rem', width: '100%', gap: '0.5rem' }}>
                    <Send size={16} /> Send Message
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;

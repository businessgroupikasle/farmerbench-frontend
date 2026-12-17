import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FlaskConical,
  Droplets,
  TrendingUp,
  PhoneCall,
  Calendar,
  CheckCircle2,
  X,
  Send,
  ArrowRight,
  Sparkles,
  MapPin,
  Clock,
  Award,
  Tractor,
  Briefcase,
  Stethoscope,
  CloudRain,
} from 'lucide-react';
import { ServicesHero } from '../components/services/ServicesHero';
import { ServicesFarmVisit } from '../components/services/ServicesFarmVisit';
import { ServicesCTA } from '../components/services/ServicesCTA';
import { serviceBookingService } from '../services/serviceBooking.service';
import { useAuth } from '../hooks/useAuth';
import {
  ServiceBookingAuthGate,
  PENDING_SERVICE_BOOKING_KEY,
} from '../components/services/ServiceBookingAuthGate';
import { ServiceBookingSuccessActions } from '../components/services/ServiceBookingSuccessActions';
import './ServicesPage.css';

// Fallback images
import irrigationImg from '../assets/smart-irrigation.jpg';
import monitoringImg from '../assets/crop-monitoring.jpg';
import sustainableImg from '../assets/sustainable-farm.jpg';
import organicImg from '../assets/organic-farming.jpg';
import practicesImg from '../assets/farming-practices.jpg';
import heroBgImg from '../assets/hero-bg.jpg';

interface ServiceItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  image: string;
  benefits: string[];
}

const serviceFormLinks: Record<string, string> = {
  'well-development': '/services/well-development#water-assessment-form-section',
  'drip-irrigation': '/services/drip-irrigation#drip-plan-form-section',
  'farm-consultancy': '/services/farm-consultancy#consultancy-form-section',
  'farm-development': '/services/farm-development#assessment-form-section',
};

export const ServicesPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [isConsultationModalOpen, setIsConsultationModalOpen] = useState(false);
  const [isExpertModalOpen, setIsExpertModalOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<string>('Farm Development');
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [callbackSuccess, setCallbackSuccess] = useState(false);
  const [isBookingSubmitting, setIsBookingSubmitting] = useState(false);
  const [bookingReference, setBookingReference] = useState('');
  const [serviceForm, setServiceForm] = useState({ name: '', phone: '', location: '', farmSize: '', cropType: '', preferredDate: '', requestType: '', workerCount: '', duration: '', details: '' });

  useEffect(() => {
    if (!user) return;
    const cleanPhone = (user.phone || '').replace(/\D/g, '').slice(-10);
    setServiceForm((prev) => ({
      ...prev,
      name: prev.name || user.name || '',
      phone: prev.phone || cleanPhone,
    }));
  }, [user]);

  useEffect(() => {
    if (!isAuthenticated) return;
    try {
      const raw = sessionStorage.getItem(PENDING_SERVICE_BOOKING_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { path?: string; service?: string };
      if (parsed?.path === '/services' && parsed.service) {
        sessionStorage.removeItem(PENDING_SERVICE_BOOKING_KEY);
        if (parsed.service === '__EXPERT_CALLBACK__') {
          setCallbackSuccess(false);
          setIsExpertModalOpen(true);
        } else {
          setSelectedService(parsed.service);
          setBookingSuccess(false);
          setIsConsultationModalOpen(true);
        }
      }
    } catch {
      sessionStorage.removeItem(PENDING_SERVICE_BOOKING_KEY);
    }
  }, [isAuthenticated]);

  const services: ServiceItem[] = [
    {
      id: 'smart-advisory', tag: 'Advisory', title: 'Smart Advisory',
      description: 'Practical agronomy guidance tailored to crops, soil, season, and local farm conditions.',
      icon: <Stethoscope size={22} />, image: monitoringImg, benefits: ['Smart Advisory'],
    },
    {
      id: 'well-development',
      tag: 'Water Resources',
      title: 'Well Services',
      description:
        'Hydro-geological survey, borewell drilling, open well deepening, groundwater recharge structures, and motor pump sizing.',
      icon: <Droplets size={22} />,
      image: heroBgImg,
      benefits: ['Well Digging', 'Well Alteration Work'],
    },
    {
      id: 'drip-irrigation',
      tag: 'Water Management',
      title: 'Irrigation',
      description:
        'Precision micro-irrigation, inline/online dripper networks, automated fertigation tanks, and sand/screen filtration systems.',
      icon: <CloudRain size={22} />,
      image: irrigationImg,
      benefits: ['Drip Irrigation Setup', 'Irrigation Automation'],
    },
    {
      id: 'farm-consultancy',
      tag: 'Agronomy Advisory',
      title: 'Farm Consultancy',
      description:
        'Dedicated agronomist farm visits, soil-crop suitability analysis, organic crop nutrition planning, and high-yield profit roadmaps.',
      icon: <Briefcase size={22} />,
      image: sustainableImg,
      benefits: ['Organic Farming Consultancy'],
    },
    {
      id: 'farm-development', tag: 'Farm Engineering', title: 'Farm Development',
      description: 'End-to-end planning and execution for productive, resilient farms.',
      icon: <Tractor size={22} />, image: practicesImg, benefits: ['Plantation & Farm Development'],
    },
    {
      id: 'labour', tag: 'Farm Workforce', title: 'Labour',
      description: 'Connect with suitable agricultural workers for seasonal and field operations.',
      icon: <Briefcase size={22} />, image: organicImg, benefits: ['Farm Labour Connect'],
    },
  ];

  const handleOpenConsultation = (serviceName?: string) => {
    if (serviceName) setSelectedService(serviceName);
    setBookingSuccess(false);
    setIsConsultationModalOpen(true);
  };

  const handleServiceBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = serviceForm.phone.replace(/\D/g, '');
    if (phone.length !== 10) { alert('Please enter a valid 10-digit Indian mobile number.'); return; }
    const isLabour = selectedService.toLowerCase().includes('labour');
    setIsBookingSubmitting(true);
    try {
      const response = await serviceBookingService.createBooking({
        serviceSlug: isLabour ? 'labour' : 'smart-advisory',
        serviceName: isLabour ? 'Farm Labour Connect' : 'Smart Advisory',
        name: serviceForm.name.trim(), phone, location: serviceForm.location.trim(),
        farmSize: serviceForm.farmSize.trim() || null, cropType: serviceForm.cropType.trim() || null,
        preferredDate: serviceForm.preferredDate || null,
        message: JSON.stringify({ requestType: serviceForm.requestType, workerCount: isLabour ? serviceForm.workerCount : undefined, duration: isLabour ? serviceForm.duration : undefined, details: serviceForm.details }),
      });
      setBookingReference(response.data?.bookingReference || '');
      setBookingSuccess(true);
    } catch (error: any) { alert(error.message || 'Unable to submit request. Please try again.'); }
    finally { setIsBookingSubmitting(false); }
  };
  const handleOpenExpertModal = () => {
    setCallbackSuccess(false);
    setIsExpertModalOpen(true);
  };

  return (
    <div className="services-page-layout">
      {/* 1. Hero Section matching user's design reference */}
      <ServicesHero
        onBookConsultation={() => handleOpenConsultation()}
        onTalkToExpert={handleOpenExpertModal}
      />

      {/* Services Offerings Grid */}
      <section className="services-catalog-section">
        <div className="container">
          <div className="services-section-header">
            <span className="services-badge">
              <Sparkles size={15} /> Comprehensive Farm Solutions
            </span>
            <h2 className="services-section-title">Specialized Agricultural Services</h2>
            <p className="services-section-subtitle">
              Tailored agronomic guidance and modern farming techniques designed to maximize yield, protect crop health, and cut cultivation costs.
            </p>
          </div>

          <div className="services-grid-container">
            {services.map((item) => (
              <div key={item.id} className="services-card">
                <div className="services-card-img-wrapper">
                  <img src={item.image} alt={item.title} />
                  <span className="services-card-tag">{item.tag}</span>
                </div>

                <div className="services-card-body">
                  <div className="services-card-icon-title">
                    <div className="services-card-icon-box">{item.icon}</div>
                    <h3 className="services-card-title">{item.title}</h3>
                  </div>

                  <p className="services-card-desc">{item.description}</p>

                  <ul className="services-card-points">
                    {item.benefits.map((benefit, idx) => (
                      <li key={idx} className="services-card-point">
                        <CheckCircle2 size={16} className="services-card-point-icon" />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>

                  <div style={{ display: 'flex', gap: '0.6rem', marginTop: 'auto', paddingTop: '1rem', flexWrap: 'wrap' }}>
                    {item.id === 'farm-development' || item.id === 'well-development' || item.id === 'drip-irrigation' || item.id === 'farm-consultancy' ? (
                      <>
                        <Link
                          to={`/services/${item.id}`}
                          className="services-card-cta-btn"
                          style={{ textDecoration: 'none', textAlign: 'center', flex: '1 1 140px', justifyContent: 'center' }}
                        >
                          <span>View Details</span>
                          <ArrowRight size={16} />
                        </Link>
                        <Link
                          to={serviceFormLinks[item.id]}
                          className="services-card-cta-btn"
                          style={{
                            flex: '1 1 120px',
                            backgroundColor: '#EBF5ED',
                            color: '#164627',
                            border: '1px solid rgba(120, 184, 51, 0.4)',
                            justifyContent: 'center',
                          }}
                        >
                          <span>Consult</span>
                        </Link>
                      </>
                    ) : (
                      <button
                        onClick={() => handleOpenConsultation(item.benefits[0])}
                        className="services-card-cta-btn"
                        style={{ width: '100%', justifyContent: 'center' }}
                      >
                        <span>Request This Service</span>
                        <ArrowRight size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Most Requested Service Spotlight: Expert Guidance, Right at Your Farm (On-Field Farm Visit) */}
      <ServicesFarmVisit />

      {/* 5. How We Work - 4 Step Process Roadmap */}
      <section className="services-workflow-section">
        <div className="services-workflow-container">
          <div className="services-section-header">
            <span className="services-badge">
              <Award size={15} /> Clear & Simple Process
            </span>
            <h2 className="services-section-title">How Our Agronomists Support Your Farm</h2>
            <p className="services-section-subtitle">
              From the initial booking to regular field audits, we ensure every farmer receives scientific, actionable, and profitable advice.
            </p>
          </div>

          <div className="services-workflow-grid">
            {/* Step 1 */}
            <div className="services-workflow-step">
              <div className="services-step-number">1</div>
              <div className="services-step-icon">
                <Calendar size={22} />
              </div>
              <h3 className="services-step-title">Book a Visit or Call</h3>
              <p className="services-step-desc">
                Submit your farm details, location, and crop issues online or connect directly with our regional agronomist.
              </p>
            </div>

            {/* Step 2 */}
            <div className="services-workflow-step">
              <div className="services-step-number">2</div>
              <div className="services-step-icon">
                <MapPin size={22} />
              </div>
              <h3 className="services-step-title">On-Field Inspection</h3>
              <p className="services-step-desc">
                Our certified expert visits your field, collects soil/leaf samples, and analyzes crop development conditions.
              </p>
            </div>

            {/* Step 3 */}
            <div className="services-workflow-step">
              <div className="services-step-number">3</div>
              <div className="services-step-icon">
                <FlaskConical size={22} />
              </div>
              <h3 className="services-step-title">Custom Action Plan</h3>
              <p className="services-step-desc">
                Receive a customized nutrition, irrigation, and protection chart with precise product dosages and schedule.
              </p>
            </div>

            {/* Step 4 */}
            <div className="services-workflow-step">
              <div className="services-step-number">4</div>
              <div className="services-step-icon">
                <TrendingUp size={22} />
              </div>
              <h3 className="services-step-title">Continuous Monitoring</h3>
              <p className="services-step-desc">
                Regular follow-up checkups throughout the crop lifecycle to ensure healthy vegetative growth and bumper harvest.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Services Banner (CTA) Section */}
      <ServicesCTA
        onBookConsultation={() => handleOpenConsultation()}
        onTalkToExpert={handleOpenExpertModal}
      />

      {/* 6. Interactive Consultation Booking Modal */}
      {isConsultationModalOpen && (
        <div className="services-modal-overlay" onClick={() => setIsConsultationModalOpen(false)}>
          <div className="services-modal-card animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setIsConsultationModalOpen(false)}
              className="services-modal-close"
              aria-label="Close modal"
            >
              <X size={22} />
            </button>

            {bookingSuccess ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    backgroundColor: '#ecfdf5',
                    color: '#165B2E',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1.5rem',
                  }}
                >
                  <CheckCircle2 size={36} />
                </div>
                <h3 style={{ fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: '0.75rem', fontWeight: 800 }}>
                  Consultation Booked!
                </h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.98rem', marginBottom: '1.75rem', lineHeight: 1.6 }}>
                  Your request has been stored successfully. Our team will contact you shortly.{bookingReference && <> Booking reference: <strong>{bookingReference}</strong>.</>}
                </p>
                <ServiceBookingSuccessActions
                  reference={bookingReference}
                  onNavigate={() => setIsConsultationModalOpen(false)}
                />
                <button
                  onClick={() => setIsConsultationModalOpen(false)}
                  className="services-btn-primary"
                  style={{ width: '100%', marginTop: '0.75rem' }}
                >
                  Done
                </button>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#165B2E' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#165B2E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Farm Advisory
                  </span>
                </div>
                <h2 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                  Book an Agricultural Consultation
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '1.5rem' }}>
                  Fill in your farming requirements and our agronomists will provide personalized guidance.
                </p>

                <ServiceBookingAuthGate
                  serviceName={selectedService}
                  pendingService={selectedService}
                  compact
                >
                <form onSubmit={handleServiceBookingSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div><label className="services-modal-label">Farmer / Business Name *</label><input required value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })} className="services-modal-input" placeholder="Full name" /></div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div><label className="services-modal-label">Phone Number *</label><input required type="tel" maxLength={10} value={serviceForm.phone} onChange={(e) => setServiceForm({ ...serviceForm, phone: e.target.value.replace(/\D/g, '') })} className="services-modal-input" placeholder="93607 63060" /></div>
                    <div><label className="services-modal-label">Farm Size</label><input value={serviceForm.farmSize} onChange={(e) => setServiceForm({ ...serviceForm, farmSize: e.target.value })} className="services-modal-input" placeholder="e.g. 5 acres" /></div>
                  </div>
                  <div><label className="services-modal-label">Service Needed *</label><input readOnly value={selectedService} className="services-modal-input" /></div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div><label className="services-modal-label">Crop Type *</label><input required value={serviceForm.cropType} onChange={(e) => setServiceForm({ ...serviceForm, cropType: e.target.value })} className="services-modal-input" placeholder="Cotton, Paddy..." /></div>
                    <div><label className="services-modal-label">Preferred Date</label><input type="date" min={new Date().toISOString().split('T')[0]} value={serviceForm.preferredDate} onChange={(e) => setServiceForm({ ...serviceForm, preferredDate: e.target.value })} className="services-modal-input" /></div>
                  </div>
                  <div><label className="services-modal-label">Farm / Work Location *</label><input required value={serviceForm.location} onChange={(e) => setServiceForm({ ...serviceForm, location: e.target.value })} className="services-modal-input" placeholder="Village, District" /></div>
                  <div><label className="services-modal-label">{selectedService.toLowerCase().includes('labour') ? 'Labour Work Type *' : 'Advisory Topic *'}</label><select required value={serviceForm.requestType} onChange={(e) => setServiceForm({ ...serviceForm, requestType: e.target.value })} className="services-modal-input"><option value="">Select</option>{selectedService.toLowerCase().includes('labour') ? <><option>Planting</option><option>Weeding</option><option>Harvesting</option><option>Farm Maintenance</option></> : <><option>Crop Planning</option><option>Pest & Disease</option><option>Soil & Nutrition</option><option>Yield Improvement</option></>}</select></div>
                  {selectedService.toLowerCase().includes('labour') && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}><div><label className="services-modal-label">Workers Required *</label><input required type="number" min="1" value={serviceForm.workerCount} onChange={(e) => setServiceForm({ ...serviceForm, workerCount: e.target.value })} className="services-modal-input" /></div><div><label className="services-modal-label">Duration *</label><input required value={serviceForm.duration} onChange={(e) => setServiceForm({ ...serviceForm, duration: e.target.value })} className="services-modal-input" placeholder="e.g. 3 days" /></div></div>}
                  <div><label className="services-modal-label">Additional Requirements</label><textarea rows={3} value={serviceForm.details} onChange={(e) => setServiceForm({ ...serviceForm, details: e.target.value })} className="services-modal-input" /></div>
                  <button type="submit" disabled={isBookingSubmitting} className="services-btn-primary" style={{ width: '100%' }}><Send size={16} /> {isBookingSubmitting ? 'Submitting...' : 'Submit Service Request'}</button>
                </form>
                </ServiceBookingAuthGate>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Talk to Expert Quick Callback Modal */}
      {isExpertModalOpen && (
        <div className="services-modal-overlay" onClick={() => setIsExpertModalOpen(false)}>
          <div className="services-modal-card animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setIsExpertModalOpen(false)}
              className="services-modal-close"
              aria-label="Close modal"
            >
              <X size={22} />
            </button>

            {callbackSuccess ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    backgroundColor: '#ecfdf5',
                    color: '#165B2E',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 1.5rem',
                  }}
                >
                  <PhoneCall size={32} />
                </div>
                <h3 style={{ fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: '0.75rem', fontWeight: 800 }}>
                  Call Request Received!
                </h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.98rem', marginBottom: '1.75rem', lineHeight: 1.6 }}>
                  Our agronomist will call you back within 15 minutes during working hours (8:00 AM – 7:00 PM).
                </p>
                <button
                  onClick={() => setIsExpertModalOpen(false)}
                  className="services-btn-primary"
                  style={{ width: '100%' }}
                >
                  Close
                </button>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#165B2E' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#165B2E', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Instant Support
                  </span>
                </div>
                <h2 style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
                  Talk to an Agriculture Expert
                </h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '1.5rem' }}>
                  Get immediate advice on crop symptoms, pest emergencies, or dosage guidance.
                </p>

                <div
                  style={{
                    backgroundColor: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    borderRadius: '10px',
                    padding: '1rem',
                    marginBottom: '1.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                  }}
                >
                  <Clock size={20} style={{ color: '#165B2E', flexShrink: 0 }} />
                  <div style={{ fontSize: '0.88rem', color: '#165B2E', fontWeight: 600 }}>
                    Helpline Active: Call us directly at <a href="tel:+919360763060" style={{ color: '#165B2E', textDecoration: 'underline' }}>+91 93607 63060</a> or request a callback below.
                  </div>
                </div>

                <ServiceBookingAuthGate
                  serviceName="Agriculture Expert Callback"
                  pendingService="__EXPERT_CALLBACK__"
                  compact
                >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setCallbackSuccess(true);
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
                >
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                      Your Name *
                    </label>
                    <input required type="text" placeholder="e.g. Suresh Patel" className="services-modal-input" />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                      Mobile Number *
                    </label>
                    <input required type="tel" placeholder="+91 93607 63060" className="services-modal-input" />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                      Brief Crop Issue / Question
                    </label>
                    <textarea
                      rows={3}
                      placeholder="e.g. Yellowing leaves in paddy crop, need urgent spray recommendation"
                      className="services-modal-input"
                      style={{ resize: 'none' }}
                    />
                  </div>

                  <button
                    type="submit"
                    className="services-btn-primary"
                    style={{ marginTop: '0.5rem', width: '100%', gap: '0.5rem' }}
                  >
                    <PhoneCall size={16} /> Request Free Callback
                  </button>
                </form>
                </ServiceBookingAuthGate>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ServicesPage;
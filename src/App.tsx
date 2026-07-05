import React, { useState, useEffect, useRef } from 'react';
import {
  Leaf,
  PlusCircle,
  Activity,
  Map as MapIcon,
  Bell,
  User as UserIcon,
  MapPin,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  RefreshCw,
  Flame,
  Trash2,
  Building,
  Wrench,
  ThumbsUp,
  ChevronRight,
  X,
  Globe,
  Truck,
  Filter,
  Navigation,
  Check,
  Award,
  BookMarked,
  Share2
} from 'lucide-react';
import { Hotspot, Alert, Language, UserProfile, Severity } from './types';
import { INITIAL_HOTSPOTS, INITIAL_ALERTS, INITIAL_PROFILE, DICTIONARY } from './data';
import {
  fetchIncidents,
  fetchHotspots,
  fetchAlerts,
  createIncident,
  resolveAlert as resolveAlertApi,
  upvoteIncidentInDb,
  resetDatabaseInDb,
  setSimulatedDelay,
  setSimulateError,
  getSimulatedConfig
} from './api';

// Preset mock images for easy civic reporting simulations
const PRESET_MOCK_IMAGES = [
  {
    id: 'p-1',
    label: 'Industrial Smoke (Gajuwaka)',
    category: 'Smoke' as const,
    severity: 'high' as const,
    url: 'https://images.unsplash.com/photo-1569163139599-0f4cd17fe131?auto=format&fit=crop&q=80&w=400',
    description: 'Continuous thick heavy black smoke blowing from the factory vents during regular hours.'
  },
  {
    id: 'p-2',
    label: 'Road Garbage (MVP Colony)',
    category: 'Garbage dumping' as const,
    severity: 'high' as const,
    url: 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&q=80&w=400',
    description: 'Massive accumulation of plastic trash bags, municipal food waste, and plastic bottles near the intersection corner.'
  },
  {
    id: 'p-3',
    label: 'Open Trash Fire (Madhapur)',
    category: 'Garbage Fire' as const,
    severity: 'medium' as const,
    url: 'https://images.unsplash.com/photo-1599839575945-a9e5af0c3fa5?auto=format&fit=crop&q=80&w=400',
    description: 'Piles of dry sweepings and plastic containers being burned openly, causing immense smoke in the local park area.'
  },
  {
    id: 'p-4',
    label: 'Construction Dust (Beach Road)',
    category: 'Dust' as const,
    severity: 'medium' as const,
    url: 'https://images.unsplash.com/photo-1531834685032-c74682ae249d?auto=format&fit=crop&q=80&w=400',
    description: 'Heavy construction and cement mixing happening right next to the sidewalk without protective dust screens.'
  }
];

export default function App() {
  // Navigation & Language States
  const [currentScreen, setCurrentScreen] = useState<'home' | 'report' | 'map' | 'alerts' | 'profile'>('home');
  const [lang, setLang] = useState<Language>('en');
  
  // API loading & error states
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<string | null>(null);

  // Simulated API settings
  const [apiDelayValue, setApiDelayValue] = useState<number>(600);
  const [apiFailValue, setApiFailValue] = useState<boolean>(false);

  // App-wide state (loaded via fake API layer)
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  
  const [profile, setProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('cleanair_profile');
    if (saved) {
      const parsed = JSON.parse(saved);
      // Ensure sync with language preference
      return parsed;
    }
    return INITIAL_PROFILE;
  });

  // Asynchronous database loader
  const loadDatabaseRecords = async () => {
    setIsLoading(true);
    setApiError(null);
    try {
      const fetchedHotspots = await fetchHotspots();
      const fetchedAlerts = await fetchAlerts();
      setHotspots(fetchedHotspots);
      setAlerts(fetchedAlerts);
    } catch (err: any) {
      setApiError(err?.message || 'Failed to fetch clean air database records.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDatabaseRecords();
  }, []);

  // Sync simulated delay with API config
  useEffect(() => {
    setSimulatedDelay(apiDelayValue);
  }, [apiDelayValue]);

  // Sync simulated failure mode with API config
  useEffect(() => {
    setSimulateError(apiFailValue);
  }, [apiFailValue]);

  // Selected language state syncs with profile language preference
  useEffect(() => {
    setLang(profile.languagePreference);
  }, [profile.languagePreference]);

  useEffect(() => {
    localStorage.setItem('cleanair_profile', JSON.stringify(profile));
  }, [profile]);

  // Map state
  const [selectedHotspot, setSelectedHotspot] = useState<Hotspot | null>(INITIAL_HOTSPOTS[0]);
  const [mapFilter, setMapFilter] = useState<string>('all');

  // Custom Dashboard Mode: 'citizen' or 'municipal' (extremely powerful presentation feature!)
  const [dashboardMode, setDashboardMode] = useState<'citizen' | 'municipal'>('citizen');

  // New Hotspot Form State
  const [formCategory, setFormCategory] = useState<Hotspot['category']>('Smoke');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formLocation, setFormLocation] = useState<string>('');
  const [formSeverity, setFormSeverity] = useState<Severity>('medium');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string>('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      triggerToast(lang === 'hi' ? 'फ़ाइल का आकार 5MB से कम होना चाहिए।' : lang === 'te' ? 'ఫైల్ పరిమాణం 5MB లోపు ఉండాలి.' : 'File size must be under 5MB.');
      return;
    }

    if (!file.type.startsWith('image/')) {
      triggerToast(lang === 'hi' ? 'केवल छवि फ़ाइलें ही समर्थित हैं।' : lang === 'te' ? 'చిత్రాలు మాత్రమే అప్‌లోడ్ చేయగలరు.' : 'Only image files are supported.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setUploadedImageUrl(reader.result as string);
      setSelectedPresetId('');
      triggerToast(lang === 'hi' ? 'छवि सफलतापूर्वक अपलोड की गई!' : lang === 'te' ? 'చిత్రం విజయవంతంగా అప్‌లోడ్ చేయబడింది!' : 'Image reference uploaded successfully!');
    };
    reader.onerror = () => {
      triggerToast(lang === 'hi' ? 'छवि लोड करने में विफल।' : lang === 'te' ? 'చిత్రం లోడ్ కాలేదు.' : 'Failed to read image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      triggerToast(lang === 'hi' ? 'फ़ाइल का आकार 5MB से कम होना चाहिए।' : lang === 'te' ? 'ఫైల్ పరిమాణం 5MB లోపు ఉండాలి.' : 'File size must be under 5MB.');
      return;
    }

    if (!file.type.startsWith('image/')) {
      triggerToast(lang === 'hi' ? 'केवल छवि फ़ाइलें ही समर्थित हैं।' : lang === 'te' ? 'చిత్రాలు మాత్రమే అప్‌లోడ్ చేయగలరు.' : 'Only image files are supported.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setUploadedImageUrl(reader.result as string);
      setSelectedPresetId('');
      triggerToast(lang === 'hi' ? 'ड्रैग की गई छवि सफलतापूर्वक अपलोड की गई!' : lang === 'te' ? 'చిత్రం విజయవంతంగా అప్‌లోడ్ చేయబడింది!' : 'Dragged image reference uploaded successfully!');
    };
    reader.onerror = () => {
      triggerToast(lang === 'hi' ? 'छवि लोड करने में विफल।' : lang === 'te' ? 'చిత్రం లోడ్ కాలेదు.' : 'Failed to read image file.');
    };
    reader.readAsDataURL(file);
  };
  
  // Toast notifications state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Helper translations getter
  const t = DICTIONARY[lang] || DICTIONARY['en'];

  // Handle preset selector in Report Screen
  const handleSelectPreset = (presetId: string) => {
    const preset = PRESET_MOCK_IMAGES.find(p => p.id === presetId);
    if (preset) {
      setSelectedPresetId(presetId);
      setFormCategory(preset.category);
      setFormSeverity(preset.severity);
      setFormDescription(preset.description);
      setUploadedImageUrl(preset.url);
      
      // Auto-populate location based on preset selection to make it fast
      if (presetId === 'p-1') setFormLocation('Gajuwaka Industrial Zone, Visakhapatnam');
      if (presetId === 'p-2') setFormLocation('MVP Colony Sector 4, Visakhapatnam');
      if (presetId === 'p-3') setFormLocation('Madhapur IT Corridor, Hyderabad');
      if (presetId === 'p-4') setFormLocation('Beach Road Extension, Visakhapatnam');
      
      triggerToast(t.mockImageSelected);
    }
  };

  // Fake-submit new report via async simulated API
  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formLocation.trim() || !formDescription.trim()) {
      triggerToast(lang === 'hi' ? 'कृपया सभी फ़ील्ड भरें।' : lang === 'te' ? 'దయచేసి అన్ని వివరాలు నింపండి.' : 'Please fill out all required fields.');
      return;
    }

    setIsLoading(true);
    setApiError(null);
    try {
      const newInc = await createIncident({
        title: `${formCategory} Incident`,
        titleHindi: `${formCategory === 'Smoke' ? 'धुआं' : formCategory === 'Dust' ? 'धूल' : formCategory === 'Garbage Fire' ? 'कचरे में आग' : formCategory === 'Traffic Smog' ? 'ट्रैफिक स्मॉग' : formCategory === 'Sewage cleaning' ? 'सीवेज' : 'कचरा फेंकना'} घटना`,
        description: formDescription,
        category: formCategory,
        severity: formSeverity,
        location: formLocation,
        coordinates: { 
          x: Math.floor(Math.random() * 60) + 20, // Random coordinates in the active center region
          y: Math.floor(Math.random() * 60) + 20 
        },
        imageUrl: uploadedImageUrl || 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&q=80&w=400',
        reportedBy: profile.name,
      });

      // Reload both hotspots and alerts to keep everything fully synced with database
      const fetchedHotspots = await fetchHotspots();
      const fetchedAlerts = await fetchAlerts();
      setHotspots(fetchedHotspots);
      setAlerts(fetchedAlerts);

      // Update profile report count stat
      setProfile(prev => ({
        ...prev,
        reportsSubmitted: prev.reportsSubmitted + 1,
        impactScore: prev.impactScore + 50 // 50 civic points per submission
      }));

      // Reset Form
      setFormDescription('');
      setFormLocation('');
      setSelectedPresetId('');
      setUploadedImageUrl('');

      triggerToast(t.successMsg);
      
      // Auto navigate to Map to see their reported point!
      setSelectedHotspot(newInc);
      setCurrentScreen('map');
    } catch (err: any) {
      setApiError(err?.message || 'Failed to submit the report.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle resolving alerts via async simulated API
  const handleResolveAlert = async (alertId: string) => {
    setIsLoading(true);
    setApiError(null);
    try {
      const updatedAlerts = await resolveAlertApi(alertId);
      setAlerts(updatedAlerts);

      // Update profile stats
      setProfile(prev => ({
        ...prev,
        hotspotsDetected: prev.hotspotsDetected + 1,
        impactScore: prev.impactScore + 100 // 100 civic points for resolving/helping resolve an issue
      }));

      triggerToast(lang === 'hi' ? 'अलर्ट को समाधान के रूप में चिह्नित किया गया है! (+100 प्रभाव स्कोर)' : lang === 'te' ? 'అలర్ట్ పరిష్కరించబడింది! (+100 ఇంపాక్ట్ స్కోర్)' : 'Alert marked as resolved! (+100 Impact Score)');
    } catch (err: any) {
      setApiError(err?.message || 'Failed to resolve the alert.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Upvoting via async simulated API
  const handleUpvote = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setIsLoading(true);
    setApiError(null);
    try {
      const updatedHotspots = await upvoteIncidentInDb(id);
      setHotspots(updatedHotspots);

      // Sync active selection upvote state
      const match = updatedHotspots.find(h => h.id === id);
      if (match) {
        setSelectedHotspot(match);
      }
    } catch (err: any) {
      setApiError(err?.message || 'Failed to upvote incident.');
    } finally {
      setIsLoading(false);
    }
  };

  // Reset demo data helper via simulated API
  const handleResetDemoData = async () => {
    setIsLoading(true);
    setApiError(null);
    try {
      const resetResult = await resetDatabaseInDb();
      setHotspots(resetResult.hotspots);
      setAlerts(resetResult.alerts);
      setProfile(INITIAL_PROFILE);
      setSelectedHotspot(resetResult.hotspots[0]);
      triggerToast(lang === 'hi' ? 'डेमो डेटा रीसेट कर दिया गया है।' : lang === 'te' ? 'డెమో డేటా రీసెట్ చేయబడింది.' : 'Demo prototype data reset successfully!');
    } catch (err: any) {
      setApiError(err?.message || 'Failed to reset prototype data.');
    } finally {
      setIsLoading(false);
    }
  };

  // Get active alerts count
  const activeAlertsCount = alerts.filter(a => a.status === 'active').length;
  // Get critical alerts count
  const criticalAlertsCount = alerts.filter(a => a.status === 'active' && a.severity === 'high').length;
  // Get resolved alerts count
  const resolvedAlertsCount = alerts.filter(a => a.status === 'resolved').length;

  return (
    <div className="bg-brand-bg text-on-surface min-h-screen font-sans flex flex-col selection:bg-primary-container selection:text-on-primary-container">
      
      {/* Top Application Bar */}
      <header className="fixed top-0 left-0 w-full h-16 bg-brand-bg/90 backdrop-blur-md border-b border-white/10 z-50 flex items-center justify-between px-6 md:px-12">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setCurrentScreen('home')}>
          <div className="bg-primary-container/30 p-2 rounded-lg border border-primary/20 text-primary">
            <Leaf className="w-6 h-6 animate-pulse" fill="currentColor" />
          </div>
          <div>
            <h1 className="font-display font-bold text-lg md:text-xl text-primary leading-tight tracking-tight">
              {t.appName}
            </h1>
            <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider hidden sm:inline">
              Visakhapatnam • Hyderabad • Delhi
            </span>
          </div>
        </div>

        {/* Desktop Main Navigation */}
        <nav className="hidden md:flex items-center gap-1">
          <button
            onClick={() => setCurrentScreen('home')}
            className={`font-mono text-xs font-bold px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
              currentScreen === 'home'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-white hover:bg-brand-surface'
            }`}
          >
            <Activity className="w-4 h-4" />
            {t.home}
          </button>
          <button
            onClick={() => setCurrentScreen('report')}
            className={`font-mono text-xs font-bold px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
              currentScreen === 'report'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-white hover:bg-brand-surface'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            {t.report}
          </button>
          <button
            onClick={() => setCurrentScreen('map')}
            className={`font-mono text-xs font-bold px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
              currentScreen === 'map'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-white hover:bg-brand-surface'
            }`}
          >
            <MapIcon className="w-4 h-4" />
            {t.map}
          </button>
          <button
            onClick={() => setCurrentScreen('alerts')}
            className={`font-mono text-xs font-bold px-4 py-2 rounded-lg transition-all flex items-center gap-2 relative ${
              currentScreen === 'alerts'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-white hover:bg-brand-surface'
            }`}
          >
            <Bell className="w-4 h-4" />
            {t.alerts}
            {activeAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-error text-background font-mono text-[10px] font-bold rounded-full flex items-center justify-center">
                {activeAlertsCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setCurrentScreen('profile')}
            className={`font-mono text-xs font-bold px-4 py-2 rounded-lg transition-all flex items-center gap-2 ${
              currentScreen === 'profile'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-white hover:bg-brand-surface'
            }`}
          >
            <UserIcon className="w-4 h-4" />
            {t.profile}
          </button>
        </nav>

        {/* Global Action Tools: Language Select & Stats Indicator */}
        <div className="flex items-center gap-3">
          {/* Dashboard Mode Switcher (Hackathon Showstopper feature) */}
          <div className="hidden lg:flex items-center bg-brand-surface-light border border-white/10 rounded-lg p-1">
            <button
              onClick={() => {
                setDashboardMode('citizen');
                triggerToast('Switched to Citizen Dashboard / नागरिक डैशबोर्ड');
              }}
              className={`text-[10px] font-mono font-bold uppercase tracking-wider px-3 py-1.5 rounded transition-all ${
                dashboardMode === 'citizen' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-white'
              }`}
            >
              Citizen
            </button>
            <button
              onClick={() => {
                setDashboardMode('municipal');
                triggerToast('Switched to Municipal Operations View / नगर निगम संचालन');
              }}
              className={`text-[10px] font-mono font-bold uppercase tracking-wider px-3 py-1.5 rounded transition-all ${
                dashboardMode === 'municipal' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-white'
              }`}
            >
              Municipal
            </button>
          </div>

          {/* Inline Lang Quick Toggle */}
          <div className="flex items-center bg-brand-surface border border-white/10 rounded-lg overflow-hidden">
            <button 
              onClick={() => setProfile(p => ({ ...p, languagePreference: 'en' }))}
              className={`px-2 py-1 text-xs font-mono font-bold ${lang === 'en' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-white'}`}
            >
              EN
            </button>
            <button 
              onClick={() => setProfile(p => ({ ...p, languagePreference: 'hi' }))}
              className={`px-2 py-1 text-xs font-mono font-bold ${lang === 'hi' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-white'}`}
            >
              हिं
            </button>
            <button 
              onClick={() => setProfile(p => ({ ...p, languagePreference: 'te' }))}
              className={`px-2 py-1 text-xs font-mono font-bold ${lang === 'te' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-white'}`}
            >
              తె
            </button>
          </div>

          {/* Quick Profile Icon Link */}
          <div 
            onClick={() => setCurrentScreen('profile')} 
            className="w-9 h-9 rounded-full overflow-hidden border border-white/20 hover:border-primary transition-all cursor-pointer flex-shrink-0"
          >
            <img 
              alt="Profile" 
              className="w-full h-full object-cover"
              src="https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?auto=format&fit=crop&q=80&w=150" 
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </header>

      {/* Global Simulated Loading Progress Bar */}
      {isLoading && (
        <div className="fixed top-16 left-0 w-full h-1 bg-brand-bg/50 z-50 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-primary via-amber-400 to-primary w-1/3 animate-loading-bar" />
        </div>
      )}

      {/* Global API Error Banner */}
      {apiError && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 w-full max-w-xl z-50 px-4">
          <div className="bg-error border border-error/50 text-white p-4 rounded-xl shadow-2xl flex items-start gap-3 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-0.5 bg-white/20" />
            <AlertTriangle className="w-5 h-5 text-white shrink-0 mt-0.5" />
            <div className="flex-grow">
              <h5 className="font-bold text-sm">Simulated API Gateway Error</h5>
              <p className="text-xs text-white/90 mt-1 font-mono leading-relaxed">{apiError}</p>
              <div className="flex gap-2.5 mt-3">
                <button
                  onClick={loadDatabaseRecords}
                  className="bg-white text-error font-mono text-[10px] font-extrabold px-3 py-1.5 rounded uppercase hover:bg-white/90 transition-all flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3 animate-spin" /> Retry Connection
                </button>
                <button
                  onClick={() => setApiError(null)}
                  className="bg-transparent hover:bg-white/10 text-white border border-white/20 font-mono text-[10px] font-extrabold px-3 py-1.5 rounded uppercase transition-all cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
            <button 
              onClick={() => setApiError(null)}
              className="p-1 rounded hover:bg-white/10 transition-all text-white/80 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-grow pt-24 pb-28 md:pb-12 px-4 md:px-12 max-w-7xl mx-auto w-full flex flex-col gap-6">
        
        {/* Dynamic Banner to quick-switch views on small screen */}
        <div className="lg:hidden flex items-center justify-between bg-brand-surface border border-white/10 rounded-xl p-3 gap-2">
          <span className="text-xs font-mono text-on-surface-variant uppercase tracking-wider">
            Dashboard Mode: <span className="text-primary font-bold">{dashboardMode === 'citizen' ? 'Citizen' : 'Municipal Control'}</span>
          </span>
          <button
            onClick={() => setDashboardMode(prev => prev === 'citizen' ? 'municipal' : 'citizen')}
            className="bg-primary/15 text-primary border border-primary/20 rounded-lg px-3 py-1.5 text-xs font-mono font-bold hover:bg-primary hover:text-on-primary transition-all"
          >
            Toggle Mode
          </button>
        </div>

        {/* ----------------- SCREEN: HOME DASHBOARD ----------------- */}
        {currentScreen === 'home' && (
          <div className="flex flex-col gap-6 animate-fadeIn">
            
            {/* Citizen View Dashboard */}
            {dashboardMode === 'citizen' ? (
              <>
                {/* Hero / Information Banner */}
                <section className="bg-brand-surface rounded-2xl p-6 md:p-8 border border-white/15 relative overflow-hidden group">
                  <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent pointer-events-none" />
                  <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="max-w-2xl flex flex-col gap-3">
                      <span className="bg-primary-container text-primary font-mono text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full w-fit">
                        {lang === 'hi' ? 'नागरिक प्रदूषण मंच' : lang === 'te' ? 'పౌర కాలుష్య వేదిక' : 'CIVIC POLLUTION MONITOR'}
                      </span>
                      <h2 className="font-display font-extrabold text-3xl md:text-4xl text-white tracking-tight leading-tight">
                        {t.tagline}
                      </h2>
                      {lang !== 'en' && (
                        <p className="font-mono text-xs text-primary/80 font-semibold -mt-1">
                          {lang === 'hi' ? 'प्रदूषण की रिपोर्ट करें। अपने पड़ोस की रक्षा करें।' : 'కాలుష్యాన్ని నివేదించండి. మీ పరిసరాలను రక్షించండి.'}
                        </p>
                      )}
                      <p className="text-on-surface-variant text-sm md:text-base leading-relaxed">
                        {t.subTagline}
                      </p>
                    </div>
                    
                    {/* Visual Callout Badge */}
                    <div className="bg-brand-surface-light border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center text-center gap-1 shrink-0 w-full md:w-48">
                      <span className="font-mono text-3xl font-extrabold text-primary">
                        {profile.reportsSubmitted}
                      </span>
                      <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">
                        {t.reportsSubmitted}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Main Bento Dashboard Grid */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  
                  {/* Bento Block 1: See Something? Quick Report Action */}
                  <div className="md:col-span-4 bg-brand-surface rounded-2xl p-6 border border-white/15 flex flex-col justify-between items-center text-center gap-4">
                    <div className="bg-primary/10 p-4 rounded-full border border-primary/20 text-primary">
                      <PlusCircle className="w-12 h-12" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-lg text-white mb-2">
                        {t.reportTitle}
                      </h3>
                      <p className="text-xs text-on-surface-variant leading-relaxed">
                        {t.reportSubtitle}
                      </p>
                    </div>
                    <button
                      onClick={() => setCurrentScreen('report')}
                      className="w-full bg-primary text-on-primary font-mono font-bold py-3.5 px-6 rounded-xl hover:bg-primary/90 transition-all active:scale-95 flex flex-col items-center gap-0.5 justify-center shadow-md"
                    >
                      <span className="text-sm font-extrabold flex items-center gap-2">
                        <PlusCircle className="w-4 h-4" /> {t.reportLabel}
                      </span>
                      {lang !== 'en' && (
                        <span className="text-[10px] font-normal opacity-90 leading-none">
                          {lang === 'hi' ? 'हॉटस्पॉट की रिपोर्ट करें' : 'హాట్‌స్పాట్‌ను నివేదించండి'}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Bento Block 2: Live Status (AQI) Dial */}
                  <div className="md:col-span-4 bg-brand-surface rounded-2xl p-6 border border-white/15 border-l-4 border-l-primary flex flex-col justify-between gap-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-display font-bold text-lg text-white">
                          {lang === 'hi' ? 'लाइव स्थिति' : lang === 'te' ? 'ప్రత్యక్ష స్థితి' : 'Live AQI Status'}
                        </h3>
                        <p className="text-xs text-on-surface-variant">
                          {lang === 'hi' ? 'लाइव एक्यूआई सूचकांक' : lang === 'te' ? 'లైవ్ ఎయిర్ క్వాలిటీ' : 'Live tracking in Vizag'}
                        </p>
                      </div>
                      <span className="bg-primary/15 text-primary font-mono text-[10px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 border border-primary/15">
                        <span className="w-1.5 h-1.5 bg-primary rounded-full animate-ping" />
                        LIVE
                      </span>
                    </div>

                    <div className="flex items-center justify-around gap-4 py-2">
                      {/* Interactive round ring diagram */}
                      <div className="relative w-24 h-24 flex items-center justify-center flex-shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                          <circle cx="50" cy="50" r="40" fill="none" stroke="#222" strokeWidth="8" />
                          <circle cx="50" cy="50" r="40" fill="none" stroke="#95d3ba" strokeWidth="8" strokeDasharray="251.2" strokeDashoffset="200" className="transition-all duration-1000 ease-out" />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="font-display font-black text-2xl text-white">42</span>
                          <span className="text-[10px] font-mono text-primary font-bold">AQI</span>
                        </div>
                      </div>

                      <div className="flex flex-col">
                        <span className="text-xs text-on-surface-variant font-mono uppercase tracking-wider">
                          Condition
                        </span>
                        <span className="font-display font-extrabold text-2xl text-primary">
                          {lang === 'hi' ? 'अच्छा' : lang === 'te' ? 'బాగుంది' : 'Good'}
                        </span>
                        <span className="text-[11px] text-on-surface-variant mt-1 leading-tight">
                          {lang === 'hi' ? 'सभी आयु समूहों के लिए सुरक्षित' : lang === 'te' ? 'సురక్షితమైన గాలి' : 'Safe for everyone'}
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-white/10 pt-3 mt-1 flex justify-between text-center">
                      <div>
                        <span className="text-[9px] font-mono text-on-surface-variant block uppercase tracking-wider">{t.riskLevel}</span>
                        <span className="text-xs text-white font-bold">{t.low}</span>
                      </div>
                      <div className="border-r border-white/10 h-6 self-center" />
                      <div>
                        <span className="text-[9px] font-mono text-on-surface-variant block uppercase tracking-wider">{t.alertStatusStatus}</span>
                        <span className="text-xs text-primary font-bold flex items-center justify-center gap-1">
                          <CheckCircle className="w-3.5 h-3.5" /> {t.allClear}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bento Block 3: Municipal Action Overview */}
                  <div className="md:col-span-4 bg-brand-surface rounded-2xl p-6 border border-white/15 flex flex-col justify-between gap-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-display font-bold text-lg text-white">
                          {lang === 'hi' ? 'नगरपालिका कार्रवाई' : lang === 'te' ? 'మునిసిపల్ చర్య' : 'Municipal Action'}
                        </h3>
                        <p className="text-xs text-on-surface-variant">
                          {lang === 'hi' ? 'नगर पालिका टीम ट्रैकिंग' : lang === 'te' ? 'నగర మున్సిపల్ పనులు' : 'Active field operations'}
                        </p>
                      </div>
                      <Wrench className="w-5 h-5 text-on-surface-variant" />
                    </div>

                    <div className="flex flex-col gap-3">
                      <div className="bg-brand-surface-light border border-white/10 rounded-xl p-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="bg-primary/15 text-primary p-1.5 rounded-lg border border-primary/25">
                            <Truck className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-bold text-white">{t.activeCrews}</span>
                        </div>
                        <span className="font-mono text-lg font-bold text-primary">2</span>
                      </div>

                      <div className="bg-brand-surface-light border border-white/10 rounded-xl p-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="bg-error/15 text-error p-1.5 rounded-lg border border-error/25">
                            <AlertTriangle className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-bold text-white">{t.pendingHotspots}</span>
                        </div>
                        <span className="font-mono text-lg font-bold text-error">{hotspots.length}</span>
                      </div>
                    </div>

                    <div className="border-t border-white/10 pt-3 flex justify-between items-center text-xs">
                      <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider">{t.systemStatus}</span>
                      <span className="text-primary font-bold font-mono flex items-center gap-1">
                        <span className="w-1.5 h-1.5 bg-primary rounded-full animate-ping" />
                        {t.monitoringActive}
                      </span>
                    </div>
                  </div>

                </div>

                {/* Second Bento Row: Recent Hotspots & Mini Map Route */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  
                  {/* Recent Active Hotspots Feed */}
                  <div className="lg:col-span-7 bg-brand-surface rounded-2xl p-6 border border-white/15 flex flex-col gap-4">
                    <div className="flex justify-between items-center">
                      <div>
                        <h3 className="font-display font-bold text-xl text-white">
                          {t.recentReports}
                        </h3>
                        <p className="text-xs text-on-surface-variant">
                          {lang === 'hi' ? 'नागरिकों द्वारा हाल ही में दर्ज किए गए हॉटस्पॉट' : lang === 'te' ? 'పౌరులు నివేదించిన తాజా సమస్యలు' : 'Citizen logged pollution zones'}
                        </p>
                      </div>
                      <button
                        onClick={() => setCurrentScreen('map')}
                        className="text-primary hover:text-primary/85 font-mono text-xs font-extrabold flex items-center gap-1"
                      >
                        {t.viewAll} <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-col gap-3 max-h-[280px] overflow-y-auto hide-scrollbar">
                      {hotspots.slice(0, 3).map(hs => (
                        <div
                          key={hs.id}
                          onClick={() => {
                            setSelectedHotspot(hs);
                            setCurrentScreen('map');
                          }}
                          className="group flex gap-4 p-3 rounded-xl bg-brand-surface-light hover:bg-brand-surface-high border border-white/10 hover:border-white/20 transition-all cursor-pointer relative overflow-hidden"
                        >
                          <div className={`absolute top-0 left-0 bottom-0 w-1 ${hs.severity === 'high' ? 'bg-error' : hs.severity === 'medium' ? 'bg-amber-400' : 'bg-primary'}`} />
                          
                          {hs.imageUrl ? (
                            <img
                              alt={hs.title}
                              className="w-14 h-14 rounded-lg object-cover border border-white/10 shrink-0"
                              src={hs.imageUrl}
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-lg bg-brand-bg flex items-center justify-center border border-white/10 text-primary shrink-0">
                              <AlertTriangle className="w-6 h-6" />
                            </div>
                          )}

                          <div className="flex-grow min-w-0">
                            <div className="flex justify-between items-start mb-0.5">
                              <span className={`text-[10px] font-mono font-extrabold uppercase px-2 py-0.5 rounded ${
                                hs.severity === 'high' ? 'bg-error/10 text-error border border-error/20' : 
                                hs.severity === 'medium' ? 'bg-amber-400/10 text-amber-400 border border-amber-400/20' : 
                                'bg-primary/10 text-primary border border-primary/20'
                              }`}>
                                {lang === 'hi' ? (hs.severity === 'high' ? 'उच्च' : hs.severity === 'medium' ? 'मध्यम' : 'निम्न') : 
                                 lang === 'te' ? (hs.severity === 'high' ? 'ఎక్కువ' : hs.severity === 'medium' ? 'మధ్యస్థం' : 'తక్కువ') : hs.severity.toUpperCase()}
                              </span>
                              <span className="text-[10px] font-mono text-on-surface-variant">
                                {hs.timestamp}
                              </span>
                            </div>

                            <h4 className="font-bold text-sm text-white truncate group-hover:text-primary transition-all">
                              {lang === 'hi' && hs.titleHindi ? hs.titleHindi : lang === 'te' && hs.titleTelugu ? hs.titleTelugu : hs.title}
                            </h4>
                            <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-1 truncate">
                              <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                              {lang === 'hi' && hs.locationHindi ? hs.locationHindi : lang === 'te' && hs.locationTelugu ? hs.locationTelugu : hs.location}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Visual Map Overview - Previews the interactive map */}
                  <div 
                    onClick={() => setCurrentScreen('map')}
                    className="lg:col-span-5 bg-brand-surface rounded-2xl p-6 border border-white/15 flex flex-col justify-between gap-4 cursor-pointer group hover:border-primary/40 transition-all relative overflow-hidden"
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <h3 className="font-display font-bold text-lg text-white">
                          {t.mapTitle}
                        </h3>
                        <p className="text-xs text-on-surface-variant">
                          {lang === 'hi' ? 'लाइव विज़ुअलाइज़ेशन' : lang === 'te' ? 'ప్రత్యక్ష హాట్‌స్పాట్ మ్యాప్' : 'Interactive localized grids'}
                        </p>
                      </div>
                      <span className="bg-primary-container text-primary font-mono text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-primary/15">
                        {lang === 'hi' ? 'नक्शा' : 'మ్యాప్'}
                      </span>
                    </div>

                    {/* Simulated Map Visual Representation */}
                    <div className="relative h-44 rounded-xl overflow-hidden bg-brand-bg border border-white/10">
                      {/* Grid background lines */}
                      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f1f1f_1px,transparent_1px),linear-gradient(to_bottom,#1f1f1f_1px,transparent_1px)] bg-[size:24px_24px] opacity-40" />
                      
                      {/* Glowing Route Trace */}
                      <svg className="absolute inset-0 w-full h-full opacity-30" viewBox="0 0 100 100" preserveAspectRatio="none">
                        <path d="M 20 80 Q 40 20 60 70 T 90 30" fill="none" stroke="#95d3ba" strokeWidth="2" strokeDasharray="4 2" />
                      </svg>

                      {/* Map Hotspots glowing icons */}
                      <div className="absolute top-[25%] left-[30%]">
                        <span className="absolute -inset-2 bg-error/30 rounded-full animate-ping" />
                        <div className="w-3.5 h-3.5 rounded-full bg-error border border-white" />
                      </div>
                      <div className="absolute top-[60%] left-[55%]">
                        <span className="absolute -inset-3 bg-primary/20 rounded-full animate-ping" />
                        <div className="w-4 h-4 rounded-full bg-primary border-2 border-brand-bg flex items-center justify-center text-[8px] font-bold text-on-primary">AQI</div>
                      </div>
                      <div className="absolute top-[40%] left-[75%]">
                        <div className="w-3 h-3 rounded-full bg-amber-400 border border-white" />
                      </div>

                      {/* Map bottom overlay fade */}
                      <div className="absolute bottom-0 left-0 w-full p-2 bg-gradient-to-t from-black to-transparent flex justify-between items-center text-[10px] font-mono text-on-surface-variant">
                        <span>Vizag City Grid</span>
                        <span className="text-primary font-bold">CLICK TO LAUNCH MAP</span>
                      </div>
                    </div>

                    <div className="text-xs text-on-surface-variant leading-relaxed text-center italic">
                      {lang === 'hi' ? 'नक्शा स्क्रीन खोलने के लिए इस कार्ड पर कहीं भी क्लिक करें' : 'మ్యాప్ తెరవడానికి ఇక్కడ క్లిక్ చేయండి'}
                    </div>
                  </div>

                </div>
              </>
            ) : (
              /* MUNICIPAL OPERATIONS CONTROL ROOM VIEW (STITCH LAYOUT) */
              <>
                {/* Header Information band */}
                <section className="bg-brand-surface rounded-2xl p-6 md:p-8 border border-white/15 relative overflow-hidden group">
                  <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent pointer-events-none" />
                  <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div>
                      <span className="bg-amber-400/10 text-amber-400 font-mono text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full w-fit border border-amber-400/20">
                        OFFICIAL MUNICIPAL ACCESS ONLY / केवल आधिकारिक पहुंच
                      </span>
                      <h2 className="font-display font-extrabold text-2xl md:text-3xl text-white tracking-tight leading-tight mt-3">
                        Municipal Operations / नगर निगम संचालन
                      </h2>
                      <p className="text-on-surface-variant text-sm mt-1">
                        Real-time status for municipal response teams, sanitation dispatchers, and air enforcement officers.
                      </p>
                    </div>
                    
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1.5 bg-primary/10 border border-primary/25 px-3 py-1 rounded-full font-mono text-xs text-primary">
                        <MapPin className="w-3.5 h-3.5" /> Visakhapatnam Ward 12
                      </span>
                      <span className="inline-flex items-center gap-1.5 bg-brand-surface-high border border-white/10 px-3 py-1 rounded-full font-mono text-xs text-white">
                        <span className="w-2 h-2 rounded-full bg-primary animate-pulse" /> System Active
                      </span>
                    </div>
                  </div>
                </section>

                {/* Dashboard Metrics */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  {/* Total Crews Deployed */}
                  <div className="bg-brand-surface rounded-2xl p-6 border border-white/15 relative overflow-hidden">
                    <div className="absolute right-2 bottom-2 opacity-5 text-white">
                      <Truck className="w-24 h-24" />
                    </div>
                    <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider block mb-2">
                      Sanitation Actions / स्वच्छता कार्रवाई
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-5xl font-extrabold text-white">24</span>
                      <span className="text-xs text-primary font-bold">Crews Active</span>
                    </div>
                    <span className="text-[11px] text-on-surface-variant block mt-3">
                      14 Air Quality • 10 Waste Cleaners
                    </span>
                  </div>

                  {/* Pending Incidents */}
                  <div className="bg-brand-surface rounded-2xl p-6 border border-white/15 border-l-4 border-l-error">
                    <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider block mb-2 text-error">
                      Active Ward Hotspots / सक्रिय वार्ड हॉटस्पॉट
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-5xl font-extrabold text-error">
                        {hotspots.length}
                      </span>
                      <span className="text-xs text-error font-bold">Pending Tasks</span>
                    </div>
                    <span className="inline-flex items-center gap-1 bg-error/15 text-error text-[10px] font-mono px-2 py-0.5 rounded border border-error/25 mt-3">
                      +2 vs last 24h
                    </span>
                  </div>

                  {/* Resolution Rate */}
                  <div className="bg-brand-surface rounded-2xl p-6 border border-white/15">
                    <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider block mb-2">
                      Resolution Rate / समाधान दर
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="font-display text-5xl font-extrabold text-primary">92%</span>
                    </div>
                    <div className="w-full bg-brand-surface-light h-2 rounded-full overflow-hidden mt-4">
                      <div className="bg-primary h-full" style={{ width: '92%' }} />
                    </div>
                  </div>

                  {/* Prediction Predictor */}
                  <div className="bg-brand-surface rounded-2xl p-6 border border-white/15">
                    <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider block mb-2">
                      Avg Response Time / औसत प्रतिक्रिया
                    </span>
                    <div className="flex items-baseline gap-1">
                      <span className="font-display text-4xl font-extrabold text-white">18</span>
                      <span className="text-xs font-mono text-on-surface-variant">minutes</span>
                    </div>
                    <span className="text-[11px] text-primary font-mono block mt-4 flex items-center gap-1">
                      ↓ 2 mins improvement
                    </span>
                  </div>
                </div>

                {/* Operations Incident List & Predictive Risk Chart */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  
                  {/* Tasks List */}
                  <div className="lg:col-span-8 bg-brand-surface rounded-2xl p-6 border border-white/15 flex flex-col gap-4">
                    <div className="flex justify-between items-center border-b border-white/10 pb-2">
                      <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                        <Wrench className="w-5 h-5 text-primary" />
                        Municipal Tasks Feed / नगर निगम कार्य सूची
                      </h3>
                      <button 
                        onClick={() => setCurrentScreen('alerts')}
                        className="text-primary hover:text-primary/85 font-mono text-xs font-bold"
                      >
                        All Alerts ({alerts.length})
                      </button>
                    </div>

                    <div className="flex flex-col gap-3">
                      {/* Interactive Simulated Tasks */}
                      {hotspots.map((hs, index) => (
                        <div 
                          key={hs.id}
                          className={`bg-brand-surface-light hover:bg-brand-surface-high border border-white/10 p-4 rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4 transition-all relative overflow-hidden ${
                            hs.severity === 'high' ? 'border-l-4 border-l-error' : 'border-l-4 border-l-amber-400'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-lg shrink-0 ${
                              hs.severity === 'high' ? 'bg-error/10 text-error' : 'bg-amber-400/10 text-amber-400'
                            }`}>
                              {hs.category === 'Garbage Fire' ? <Flame className="w-5 h-5" /> : <Building className="w-5 h-5" />}
                            </div>
                            
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-bold text-sm text-white">{hs.title}</h4>
                                <span className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded font-bold ${
                                  hs.severity === 'high' ? 'bg-error text-background' : 'bg-amber-400 text-background'
                                }`}>
                                  {hs.severity}
                                </span>
                              </div>
                              <p className="text-xs text-on-surface-variant mt-1 font-mono">
                                Location: {hs.location}
                              </p>
                              <span className="text-[10px] font-mono text-primary/70 block mt-1">
                                Reported: {hs.timestamp} • By: {hs.reportedBy || 'Citizen'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 border-white/10 pt-2 sm:pt-0">
                            <div className="text-left sm:text-right font-mono">
                              <span className="text-[9px] text-on-surface-variant block uppercase">Status</span>
                              <span className="text-xs text-amber-400 font-bold">
                                {index === 0 ? 'UNASSIGNED / अनिरधारित' : 'ASSIGNED (Crew #12)'}
                              </span>
                            </div>

                            <button
                              onClick={() => {
                                // Simulate crew assignment
                                triggerToast(`Sanitation Crew dispatched to: ${hs.location}`);
                              }}
                              className="bg-primary text-on-primary font-mono text-xs font-bold py-2 px-4 rounded-lg hover:bg-primary/95 transition-all"
                            >
                              {index === 0 ? 'Assign Crew / दल नियुक्त करें' : 'Update Crew'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Visual Chart Sidebar */}
                  <div className="lg:col-span-4 bg-brand-surface rounded-2xl p-6 border border-white/15 flex flex-col gap-6">
                    {/* Simulated Timeline Chart Component */}
                    <div>
                      <h3 className="text-xs font-mono font-bold text-on-surface-variant uppercase tracking-wider mb-3 flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-primary" />
                        24-Hour Risk Prediction
                      </h3>

                      <div className="relative h-40 bg-brand-bg rounded-xl border border-white/10 overflow-hidden p-2 flex flex-col justify-end">
                        {/* Gradient curves via absolute divs */}
                        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-primary/10 to-transparent pointer-events-none" />
                        
                        {/* Fake graphical wave peaks */}
                        <div className="flex items-end justify-between gap-1 w-full h-24">
                          <div className="bg-primary/30 w-full h-[30%] rounded-t-sm" />
                          <div className="bg-primary/40 w-full h-[45%] rounded-t-sm" />
                          <div className="bg-primary/40 w-full h-[60%] rounded-t-sm" />
                          <div className="bg-primary/70 w-full h-[55%] rounded-t-sm" />
                          <div className="bg-amber-400/50 w-full h-[75%] rounded-t-sm" />
                          <div className="bg-error/50 w-full h-[90%] rounded-t-sm" />
                          <div className="bg-primary/40 w-full h-[50%] rounded-t-sm" />
                          <div className="bg-primary/20 w-full h-[35%] rounded-t-sm" />
                        </div>

                        {/* Peak Alert Indicator Overlay */}
                        <div className="absolute top-2 right-2 bg-error/15 border border-error/30 text-error px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider font-bold">
                          Risk Elevating (18:00)
                        </div>

                        <div className="flex justify-between font-mono text-[9px] text-on-surface-variant border-t border-white/10 pt-1 mt-1">
                          <span>09:00</span>
                          <span>18:00 (Peak)</span>
                          <span>06:00</span>
                        </div>
                      </div>
                    </div>

                    {/* Ward Level Status list */}
                    <div className="flex flex-col gap-3">
                      <h4 className="text-xs font-mono text-on-surface-variant uppercase tracking-wider">
                        Zone Status Indicators
                      </h4>

                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-white">Zone 1 (Gajuwaka)</span>
                        <span className="text-error font-bold">SEVERE</span>
                      </div>
                      <div className="w-full bg-brand-surface-light h-1 rounded-full overflow-hidden">
                        <div className="bg-error h-full" style={{ width: '85%' }} />
                      </div>

                      <div className="flex items-center justify-between text-xs font-mono mt-1">
                        <span className="text-white">Zone 2 (MVP Colony)</span>
                        <span className="text-amber-400 font-bold">MODERATE</span>
                      </div>
                      <div className="w-full bg-brand-surface-light h-1 rounded-full overflow-hidden">
                        <div className="bg-amber-400 h-full" style={{ width: '55%' }} />
                      </div>

                      <div className="flex items-center justify-between text-xs font-mono mt-1">
                        <span className="text-white">Zone 3 (Beach Road)</span>
                        <span className="text-primary font-bold">EXCELLENT</span>
                      </div>
                      <div className="w-full bg-brand-surface-light h-1 rounded-full overflow-hidden">
                        <div className="bg-primary h-full" style={{ width: '25%' }} />
                      </div>
                    </div>

                  </div>
                </div>
              </>
            )}

          </div>
        )}

        {/* ----------------- SCREEN: REPORT HOTSPOT ----------------- */}
        {currentScreen === 'report' && (
          <div className="max-w-3xl mx-auto w-full bg-brand-surface rounded-2xl p-6 md:p-8 border border-white/15 flex flex-col gap-6 animate-fadeIn">
            
            <div className="border-b border-white/10 pb-4">
              <span className="bg-primary-container text-primary font-mono text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full w-fit">
                {lang === 'hi' ? 'नागरिक रिपोर्टिंग' : lang === 'te' ? 'పౌర రిపోర్టింగ్' : 'NEW POLLUTION ENTRY'}
              </span>
              <h2 className="font-display font-extrabold text-2xl text-white mt-2">
                {t.reportTitle}
              </h2>
              <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                {t.reportSubtitle}
              </p>
            </div>

            {/* Quick Presets Selection Grid (Essential for high-fidelity interactive simulation!) */}
            <div className="bg-brand-surface-light border border-white/10 rounded-xl p-4 flex flex-col gap-3">
              <span className="text-xs font-mono text-primary font-bold block uppercase tracking-wider">
                💡 Hackathon Preset Fast-Fills / त्वरित चयन:
              </span>
              <p className="text-[11px] text-on-surface-variant -mt-1 leading-normal">
                Select a scenario below to auto-upload a pre-configured environmental photo reference, description, severity level, and coordinate placement instantly:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                {PRESET_MOCK_IMAGES.map(preset => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all ${
                      selectedPresetId === preset.id
                        ? 'bg-primary/10 border-primary text-primary'
                        : 'bg-brand-bg border-white/10 text-white hover:border-white/20'
                    }`}
                  >
                    <div className="w-10 h-10 rounded overflow-hidden shrink-0 border border-white/10">
                      <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold block truncate">{preset.label}</span>
                      <span className="text-[9px] font-mono uppercase text-on-surface-variant block">
                        Category: {preset.category}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmitReport} className="flex flex-col gap-5">
              
              {/* Category selector */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">
                  {t.category} <span className="text-error">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(['Smoke', 'Dust', 'Garbage Fire', 'Traffic Smog', 'Sewage cleaning', 'Garbage dumping'] as const).map(cat => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFormCategory(cat)}
                      className={`py-3 px-2 rounded-xl border text-xs font-bold transition-all capitalize text-center ${
                        formCategory === cat
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-brand-surface-light border-white/10 text-white hover:border-white/20'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Location Input */}
                <div className="flex flex-col gap-2">
                  <label htmlFor="location" className="text-xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">
                    {t.location} <span className="text-error">*</span>
                  </label>
                  <input
                    id="location"
                    type="text"
                    required
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder={t.enterLoc}
                    className="bg-brand-bg border border-white/15 hover:border-white/25 focus:border-primary rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-primary transition-all"
                  />
                </div>

                {/* Severity level */}
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">
                    {t.severity} <span className="text-error">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['high', 'medium', 'low'] as const).map(sev => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setFormSeverity(sev)}
                        className={`py-3 px-1 rounded-xl border text-xs font-mono uppercase tracking-wider font-bold text-center ${
                          formSeverity === sev
                            ? sev === 'high' ? 'bg-error text-background border-error' : sev === 'medium' ? 'bg-amber-400 text-background border-amber-400' : 'bg-primary text-on-primary border-primary'
                            : 'bg-brand-bg border-white/10 text-white hover:border-white/20'
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Description Input */}
              <div className="flex flex-col gap-2">
                <label htmlFor="description" className="text-xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">
                  {t.description} <span className="text-error">*</span>
                </label>
                <textarea
                  id="description"
                  required
                  rows={4}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder={t.enterDesc}
                  className="bg-brand-bg border border-white/15 hover:border-white/25 focus:border-primary rounded-xl p-4 text-sm text-white focus:outline-none focus:ring-1 focus:ring-primary transition-all resize-none"
                />
              </div>

              {/* Mock Drag & Drop Upload field */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">
                  {t.photoUpload}
                </label>
                
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  className="border-2 border-dashed border-white/15 rounded-xl p-6 flex flex-col items-center justify-center text-center bg-brand-bg hover:border-primary/50 transition-all cursor-pointer relative"
                >
                  <input 
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  {uploadedImageUrl ? (
                    <div className="flex flex-col items-center gap-3">
                      <img 
                        src={uploadedImageUrl} 
                        alt="Uploaded preview" 
                        className="w-32 h-32 object-cover rounded-xl border border-white/10" 
                      />
                      <span className="text-xs text-primary font-mono font-bold">
                        ✓ Reference image uploaded successfully
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setUploadedImageUrl('');
                          setSelectedPresetId('');
                          if (fileInputRef.current) {
                            fileInputRef.current.value = '';
                          }
                        }}
                        className="text-[10px] font-mono text-error hover:underline z-10 cursor-pointer"
                      >
                        Clear reference image
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <PlusCircle className="w-8 h-8 text-on-surface-variant" />
                      <span className="text-xs text-white font-bold">{t.dragDrop}</span>
                      <span className="text-[10px] text-on-surface-variant">
                        Supports standard PNG, JPEG references up to 5MB.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center gap-4 mt-2">
                <button
                  type="submit"
                  className="flex-grow bg-primary text-on-primary font-mono text-sm font-extrabold py-4 px-6 rounded-xl hover:bg-primary/90 transition-all active:scale-95 text-center flex items-center justify-center gap-2 shadow-md"
                >
                  <PlusCircle className="w-4 h-4" /> {t.submitReport}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Reset fields and go home
                    setFormDescription('');
                    setFormLocation('');
                    setSelectedPresetId('');
                    setUploadedImageUrl('');
                    setCurrentScreen('home');
                  }}
                  className="bg-brand-surface-high hover:bg-brand-surface-light border border-white/10 text-white font-mono text-xs font-bold py-4 px-6 rounded-xl transition-all"
                >
                  Cancel
                </button>
              </div>

            </form>
          </div>
        )}

        {/* ----------------- SCREEN: MAP (INTERACTIVE VISUALIZATION) ----------------- */}
        {currentScreen === 'map' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fadeIn">
            
            {/* Left Panel: Category Filter and Hotspots list */}
            <div className="lg:col-span-4 bg-brand-surface rounded-2xl p-5 border border-white/15 flex flex-col gap-4 max-h-[580px]">
              <div>
                <span className="bg-primary-container text-primary font-mono text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full w-fit">
                  {lang === 'hi' ? 'इंटरैक्टिव मानचित्र' : lang === 'te' ? 'మ్యాప్ వ్యూ' : 'HOTSPOT INDEX'}
                </span>
                <h3 className="font-display font-bold text-lg text-white mt-2">
                  {lang === 'hi' ? 'प्रदूषण हॉटस्पॉट फ़िल्टर' : lang === 'te' ? 'కాలుష్య హాట్‌స్పాట్ ఫిల్టర్' : 'Pollution Hotspot List'}
                </h3>
              </div>

              {/* Horizontal scroll category filters for map points */}
              <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-2">
                <button
                  onClick={() => setMapFilter('all')}
                  className={`px-3 py-1.5 rounded-full font-mono text-[10px] font-bold whitespace-nowrap border transition-all ${
                    mapFilter === 'all'
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-brand-bg text-on-surface-variant border-white/15 hover:border-white/25'
                  }`}
                >
                  All ({hotspots.length})
                </button>
                {(['Smoke', 'Dust', 'Garbage Fire', 'Sewage cleaning', 'Garbage dumping'] as const).map(cat => {
                  const count = hotspots.filter(h => h.category === cat).length;
                  return (
                    <button
                      key={cat}
                      onClick={() => setMapFilter(cat)}
                      className={`px-3 py-1.5 rounded-full font-mono text-[10px] font-bold whitespace-nowrap border transition-all ${
                        mapFilter === cat
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-brand-bg text-on-surface-variant border-white/15 hover:border-white/25'
                      }`}
                    >
                      {cat} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Scrollable list of hotspots representing matching map filters */}
              <div className="flex-grow overflow-y-auto hide-scrollbar flex flex-col gap-2">
                {hotspots
                  .filter(h => mapFilter === 'all' || h.category === mapFilter)
                  .map(hs => (
                    <div
                      key={hs.id}
                      onClick={() => setSelectedHotspot(hs)}
                      className={`p-3 rounded-xl cursor-pointer border transition-all ${
                        selectedHotspot && selectedHotspot.id === hs.id
                          ? 'bg-primary/10 border-primary'
                          : 'bg-brand-bg border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className={`text-[8px] font-mono font-bold uppercase px-2 py-0.5 rounded ${
                          hs.severity === 'high' ? 'bg-error/15 text-error border border-error/25' : 
                          hs.severity === 'medium' ? 'bg-amber-400/15 text-amber-400 border border-amber-400/25' : 
                          'bg-primary/15 text-primary border border-primary/25'
                        }`}>
                          {hs.severity}
                        </span>
                        <span className="text-[9px] font-mono text-on-surface-variant">{hs.timestamp}</span>
                      </div>
                      <h4 className="font-bold text-xs text-white truncate">{lang === 'hi' && hs.titleHindi ? hs.titleHindi : lang === 'te' && hs.titleTelugu ? hs.titleTelugu : hs.title}</h4>
                      <p className="text-[11px] text-on-surface-variant mt-0.5 truncate">{lang === 'hi' && hs.locationHindi ? hs.locationHindi : lang === 'te' && hs.locationTelugu ? hs.locationTelugu : hs.location}</p>
                    </div>
                  ))}
              </div>
            </div>

            {/* Right Panel: Map Canvas & Highlight Details Overlay */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              
              {/* Interactive Grid Map Canvas */}
              <div className="relative h-[420px] bg-[#0c0c0c] rounded-2xl border border-white/15 overflow-hidden">
                {/* Tech monitoring coordinate backdrop elements */}
                <div className="absolute top-4 left-4 z-20 bg-brand-bg/80 backdrop-blur-sm border border-white/10 rounded-lg px-3 py-1.5 flex items-center gap-2 pointer-events-none">
                  <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
                  <span className="text-[10px] font-mono text-white uppercase tracking-wider">
                    🛰️ Visakhapatnam Radar System Active
                  </span>
                </div>

                {/* Simulated geographic map grid pattern */}
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f1f1f_1px,transparent_1px),linear-gradient(to_bottom,#1f1f1f_1px,transparent_1px)] bg-[size:30px_30px] opacity-30" />
                
                {/* Simulated bay/land vector lines */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20" preserveAspectRatio="none">
                  <path d="M 0,250 C 150,220 300,310 450,280 C 600,250 750,330 1000,290 L 1000,420 L 0,420 Z" fill="#064e3b" />
                  <path d="M 0,250 C 150,220 300,310 450,280 C 600,250 750,330 1000,290" fill="none" stroke="#95d3ba" strokeWidth="2" />
                </svg>

                {/* Major landmarks written as static map indicators */}
                <div className="absolute top-[20%] left-[15%] text-[10px] font-mono font-bold text-on-surface-variant/40 select-none uppercase tracking-widest pointer-events-none">
                  Simhachalam Hills
                </div>
                <div className="absolute bottom-[20%] right-[15%] text-[10px] font-mono font-bold text-on-surface-variant/40 select-none uppercase tracking-widest pointer-events-none">
                  Bay of Bengal
                </div>
                <div className="absolute top-[50%] left-[45%] text-[10px] font-mono font-bold text-on-surface-variant/40 select-none uppercase tracking-widest pointer-events-none">
                  MVP Colony Sector 1-4
                </div>

                {/* Dynamically mapped coordinate markers */}
                {hotspots
                  .filter(h => mapFilter === 'all' || h.category === mapFilter)
                  .map(hs => {
                    const isSelected = selectedHotspot && selectedHotspot.id === hs.id;
                    return (
                      <div
                        key={hs.id}
                        onClick={() => setSelectedHotspot(hs)}
                        style={{ left: `${hs.coordinates.x}%`, top: `${hs.coordinates.y}%` }}
                        className="absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer z-30 group"
                      >
                        <div className="relative flex flex-col items-center">
                          {/* Pulse wave ring behind active/selected item */}
                          {isSelected && (
                            <span className={`absolute -inset-4 rounded-full pulse-marker ${
                              hs.severity === 'high' ? 'bg-error/30' : hs.severity === 'medium' ? 'bg-amber-400/30' : 'bg-primary/30'
                            }`} />
                          )}

                          {/* Hover tag with tooltip */}
                          <div className={`absolute bottom-6 bg-brand-bg/95 border text-[10px] font-mono font-bold px-2 py-1 rounded shadow-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all pointer-events-none ${
                            isSelected ? 'opacity-100 border-primary' : 'border-white/10'
                          }`}>
                            {lang === 'hi' && hs.titleHindi ? hs.titleHindi : lang === 'te' && hs.titleTelugu ? hs.titleTelugu : hs.title}
                          </div>

                          {/* Pin indicator */}
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center border-2 shadow-md transition-all ${
                            isSelected 
                              ? 'bg-primary text-on-primary scale-125 border-white z-40' 
                              : hs.severity === 'high' 
                                ? 'bg-error/20 border-error text-error group-hover:bg-error group-hover:text-background' 
                                : hs.severity === 'medium'
                                  ? 'bg-amber-400/20 border-amber-400 text-amber-400 group-hover:bg-amber-400 group-hover:text-background'
                                  : 'bg-primary/20 border-primary text-primary group-hover:bg-primary group-hover:text-background'
                          }`}>
                            <MapPin className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* Bottom detail card slide-up panel for selected hotspot (STITCH MAP ACCURACY) */}
              {selectedHotspot ? (
                <div className="bg-brand-surface border border-white/20 rounded-2xl p-5 flex flex-col gap-4 animate-fadeIn relative overflow-hidden">
                  <div className={`absolute top-0 left-0 bottom-0 w-1.5 ${
                    selectedHotspot.severity === 'high' ? 'bg-error' : selectedHotspot.severity === 'medium' ? 'bg-amber-400' : 'bg-primary'
                  }`} />

                  {/* Top section: Header & Close */}
                  <div className="flex justify-between items-start pl-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <span className={`text-[10px] font-mono font-extrabold uppercase px-2.5 py-0.5 rounded ${
                          selectedHotspot.severity === 'high' ? 'bg-error/15 text-error border border-error/20' : 
                          selectedHotspot.severity === 'medium' ? 'bg-amber-400/15 text-amber-400 border border-amber-400/20' : 
                          'bg-primary/15 text-primary border border-primary/20'
                        }`}>
                          {lang === 'hi' ? 'गंभीर' : lang === 'te' ? 'తీవ్రమైనది' : 'SEVERE'}
                        </span>
                        <span className="text-[10px] font-mono text-on-surface-variant">
                          Reported {selectedHotspot.timestamp}
                        </span>
                      </div>

                      <h2 className="font-display font-black text-xl text-white">
                        {lang === 'hi' && selectedHotspot.titleHindi ? selectedHotspot.titleHindi : lang === 'te' && selectedHotspot.titleTelugu ? selectedHotspot.titleTelugu : selectedHotspot.title}
                      </h2>
                      <p className="text-xs text-on-surface-variant flex items-center gap-1.5 mt-1">
                        <MapPin className="w-4 h-4 text-primary" />
                        {lang === 'hi' && selectedHotspot.locationHindi ? selectedHotspot.locationHindi : lang === 'te' && selectedHotspot.locationTelugu ? selectedHotspot.locationTelugu : selectedHotspot.location}
                      </p>
                    </div>

                    <button
                      onClick={() => setSelectedHotspot(null)}
                      className="p-1.5 rounded-full hover:bg-brand-surface-high text-on-surface-variant hover:text-white transition-all border border-white/5"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Details section: Description & Reference image preview */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pl-2">
                    
                    {/* Media thumbnail */}
                    <div className="md:col-span-3 shrink-0">
                      <div className="h-32 rounded-xl bg-brand-bg overflow-hidden border border-white/10 relative">
                        <img 
                          alt="Incident Reference" 
                          className="w-full h-full object-cover"
                          src={selectedHotspot.imageUrl || "https://images.unsplash.com/photo-1569163139599-0f4cd17fe131?auto=format&fit=crop&q=80&w=400"} 
                        />
                      </div>
                    </div>

                    {/* Description Text */}
                    <div className="md:col-span-9 flex flex-col justify-center gap-3">
                      <p className="text-sm text-on-surface-variant leading-relaxed">
                        {lang === 'hi' && selectedHotspot.descriptionHindi ? selectedHotspot.descriptionHindi : lang === 'te' && selectedHotspot.descriptionTelugu ? selectedHotspot.descriptionTelugu : selectedHotspot.description}
                      </p>
                      
                      {selectedHotspot.reportedBy && (
                        <span className="text-xs font-mono text-primary/80">
                          Submitted by verified citizen: <span className="text-white font-bold">{selectedHotspot.reportedBy}</span>
                        </span>
                      )}
                    </div>

                  </div>

                  {/* Actions Row */}
                  <div className="border-t border-white/10 pt-4 mt-2 flex justify-between items-center pl-2">
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => handleUpvote(selectedHotspot.id, e)}
                        className={`font-mono text-xs font-bold px-4 py-2 rounded-xl transition-all border flex items-center gap-2 ${
                          selectedHotspot.isUpvoted
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-brand-bg text-white border-white/15 hover:border-white/25'
                        }`}
                      >
                        <ThumbsUp className="w-4 h-4" />
                        {selectedHotspot.isUpvoted ? t.upvoted : t.upvote} ({selectedHotspot.upvotes})
                      </button>

                      <button
                        onClick={() => triggerToast(lang === 'hi' ? 'घटना का स्थान बुकमार्क कर लिया गया है!' : 'Hotspot bookmarked for offline monitoring!')}
                        className="bg-brand-bg hover:bg-brand-surface-light border border-white/15 text-white font-mono text-xs font-bold p-2.5 rounded-xl transition-all"
                      >
                        <BookMarked className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => triggerToast('Direct coordinates link copied to clipboard!')}
                        className="bg-brand-bg hover:bg-brand-surface-light border border-white/15 text-white font-mono text-xs font-bold p-2.5 rounded-xl transition-all"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="text-xs font-mono text-on-surface-variant">
                      Category: <span className="text-primary font-bold capitalize">{selectedHotspot.category}</span>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="bg-brand-surface border border-white/10 rounded-2xl p-8 text-center text-on-surface-variant">
                  <MapPin className="w-8 h-8 text-on-surface-variant mx-auto mb-2" />
                  <p className="text-sm font-bold">No Hotspot Selected</p>
                  <p className="text-xs">Click any coordinate pin on the map radar to inspect civic details.</p>
                </div>
              )}

            </div>
          </div>
        )}

        {/* ----------------- SCREEN: ALERTS (SCROLLABLE LIST FEED) ----------------- */}
        {currentScreen === 'alerts' && (
          <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full animate-fadeIn">
            
            <div className="flex justify-between items-center border-b border-white/10 pb-4">
              <div>
                <span className="bg-primary-container text-primary font-mono text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full w-fit">
                  {lang === 'hi' ? 'नागरिक अलर्ट' : lang === 'te' ? 'పౌర హెచ్చరికలు' : 'REAL-TIME BROADCASTS'}
                </span>
                <h2 className="font-display font-extrabold text-2xl text-white mt-2">
                  {t.alertsTitle}
                </h2>
                <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                  {t.alertsSubtitle}
                </p>
              </div>

              <span className="bg-error/15 text-error font-mono text-xs font-bold px-3 py-1 rounded-lg border border-error/25">
                {activeAlertsCount} ACTIVE
              </span>
            </div>

            {/* Severity Stats strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-brand-surface border border-white/15 rounded-xl p-4 flex flex-col justify-center items-center text-center">
                <span className="text-3xl font-black text-error">{activeAlertsCount}</span>
                <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider mt-1.5">
                  {lang === 'hi' ? 'सक्रिय' : lang === 'te' ? 'క్రియాశీల' : 'Active'}
                </span>
              </div>
              <div className="bg-brand-surface border border-white/15 rounded-xl p-4 flex flex-col justify-center items-center text-center">
                <span className="text-3xl font-black text-amber-400">{criticalAlertsCount}</span>
                <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider mt-1.5">
                  {lang === 'hi' ? 'गंभीर' : lang === 'te' ? 'తీవ్రమైన' : 'Critical'}
                </span>
              </div>
              <div className="bg-brand-surface border border-white/15 rounded-xl p-4 flex flex-col justify-center items-center text-center">
                <span className="text-3xl font-black text-primary">{resolvedAlertsCount}</span>
                <span className="text-[10px] font-mono text-on-surface-variant uppercase tracking-wider mt-1.5">
                  {lang === 'hi' ? 'समाधान हुआ' : lang === 'te' ? 'పరిష్కరించబడింది' : 'Resolved'}
                </span>
              </div>
            </div>

            {/* Scrollable list of alerts */}
            <div className="flex flex-col gap-4">
              {alerts.map(alert => {
                const isActive = alert.status === 'active';
                return (
                  <div
                    key={alert.id}
                    className={`bg-brand-surface border rounded-xl p-5 md:p-6 relative overflow-hidden transition-all ${
                      isActive 
                        ? alert.severity === 'high' 
                          ? 'border-l-4 border-l-error border-white/20' 
                          : 'border-l-4 border-l-amber-400 border-white/20'
                        : 'border-l-4 border-l-primary border-white/10 opacity-70'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row gap-4 justify-between md:items-center">
                      <div className="flex gap-4 items-start">
                        {/* Status Icon */}
                        <div className={`p-3 rounded-full shrink-0 border ${
                          isActive
                            ? alert.severity === 'high' 
                              ? 'bg-error/15 text-error border-error/20' 
                              : 'bg-amber-400/15 text-amber-400 border-amber-400/20'
                            : 'bg-primary/15 text-primary border-primary/20'
                        }`}>
                          {alert.category === 'Garbage Fire' ? (
                            <Flame className="w-5 h-5" />
                          ) : alert.category === 'Smoke' ? (
                            <Activity className="w-5 h-5" />
                          ) : alert.category === 'Dust' ? (
                            <Wrench className="w-5 h-5" />
                          ) : (
                            <AlertTriangle className="w-5 h-5" />
                          )}
                        </div>

                        {/* Title & Metadata */}
                        <div>
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className={`text-[10px] font-mono font-extrabold uppercase px-2 py-0.5 rounded ${
                              isActive
                                ? alert.severity === 'high' ? 'bg-error text-background' : 'bg-amber-400 text-background'
                                : 'bg-primary text-on-primary'
                            }`}>
                              {lang === 'hi' ? (alert.severity === 'high' ? 'गंभीर' : 'मध्यम') : alert.severity.toUpperCase()}
                            </span>
                            <span className="text-[10px] font-mono text-on-surface-variant">
                              {alert.timestamp}
                            </span>
                          </div>

                          <h3 className="font-display font-bold text-lg text-white">
                            {lang === 'hi' && alert.titleHindi ? alert.titleHindi : lang === 'te' && alert.titleTelugu ? alert.titleTelugu : alert.title}
                          </h3>

                          <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-1 font-mono">
                            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                            {lang === 'hi' && alert.locationHindi ? alert.locationHindi : lang === 'te' && alert.locationTelugu ? alert.locationTelugu : alert.location}
                          </p>

                          <div className="flex items-center gap-3 mt-3 flex-wrap text-xs">
                            <span className="bg-brand-surface-light border border-white/10 px-3 py-1 rounded font-mono">
                              AQI Check: <strong className={alert.aqi > 250 ? 'text-error' : 'text-primary'}>{alert.aqi}</strong>
                            </span>
                            <span className="bg-brand-surface-light border border-white/10 px-3 py-1 rounded font-mono">
                              Category: <strong className="capitalize">{alert.category}</strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action trigger button */}
                      <div className="flex items-center justify-end border-t md:border-t-0 border-white/10 pt-3 md:pt-0">
                        {isActive ? (
                          <button
                            onClick={() => handleResolveAlert(alert.id)}
                            className="bg-primary hover:bg-primary/90 text-on-primary font-mono text-xs font-bold py-2.5 px-4 rounded-lg transition-all active:scale-95 flex items-center gap-1.5 shadow-md"
                          >
                            <Check className="w-4 h-4" /> {t.markResolved}
                          </button>
                        ) : (
                          <span className="text-primary font-mono text-xs font-bold flex items-center gap-1">
                            <CheckCircle className="w-4 h-4" /> {lang === 'hi' ? t.resolvedHindi : lang === 'te' ? t.resolvedTelugu : t.resolved}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        )}

        {/* ----------------- SCREEN: PROFILE (IDENTITY & TRANS_PREF) ----------------- */}
        {currentScreen === 'profile' && (
          <div className="max-w-2xl mx-auto w-full bg-brand-surface rounded-2xl p-6 md:p-8 border border-white/15 flex flex-col gap-6 animate-fadeIn">
            
            {/* Citizen Title Card */}
            <div className="flex items-center gap-5 pb-5 border-b border-white/10 flex-col sm:flex-row text-center sm:text-left">
              <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-primary shrink-0 bg-brand-bg flex items-center justify-center">
                <img 
                  alt="Amaresh Vaddadi" 
                  className="w-full h-full object-cover"
                  src="https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?auto=format&fit=crop&q=80&w=300"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div>
                <span className="bg-primary-container text-primary font-mono text-[9px] font-bold uppercase tracking-widest px-3 py-1 rounded-full w-fit mx-auto sm:mx-0">
                  {t.indianCitizen}
                </span>
                
                <h2 className="font-display font-extrabold text-2xl text-white mt-2">
                  {profile.name}
                </h2>
                
                <p className="text-xs text-on-surface-variant">
                  {profile.role} • <span className="text-primary font-bold">{profile.city}, India</span>
                </p>

                <div className="mt-2.5 flex items-center gap-1.5 justify-center sm:justify-start text-[11px] font-mono text-primary bg-primary/10 border border-primary/25 rounded-md py-1 px-2.5 w-fit">
                  <Award className="w-3.5 h-3.5" />
                  <span>{t.silverTier}</span>
                </div>
              </div>
            </div>

            {/* Statistics Counters */}
            <div className="flex flex-col gap-3">
              <h3 className="text-xs font-mono text-on-surface-variant uppercase tracking-wider block font-bold mb-1">
                Your Civic Contributions:
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-brand-surface-light border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-display font-black text-white">{profile.reportsSubmitted}</span>
                  <span className="text-[10px] font-mono text-on-surface-variant uppercase mt-1">
                    {t.reportsSubmitted}
                  </span>
                </div>

                <div className="bg-brand-surface-light border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-display font-black text-primary">{profile.hotspotsDetected}</span>
                  <span className="text-[10px] font-mono text-on-surface-variant uppercase mt-1">
                    {t.hotspotsDetected}
                  </span>
                </div>

                <div className="bg-brand-surface-light border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-display font-black text-amber-400">{profile.impactScore}</span>
                  <span className="text-[10px] font-mono text-on-surface-variant uppercase mt-1">
                    {t.impactScore}
                  </span>
                </div>
              </div>
            </div>

            {/* Language Selection and Custom Controls */}
            <div className="flex flex-col gap-4 border-t border-white/10 pt-5">
              <div className="flex flex-col gap-2">
                <label className="text-xs font-mono text-on-surface-variant uppercase tracking-wider font-bold">
                  {t.preferredLanguage}
                </label>
                
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setProfile(p => ({ ...p, languagePreference: 'en' }))}
                    className={`py-3 px-4 rounded-xl border text-xs font-bold font-mono transition-all ${
                      lang === 'en'
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-brand-bg border-white/10 text-white hover:border-white/20'
                    }`}
                  >
                    English (EN)
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfile(p => ({ ...p, languagePreference: 'hi' }))}
                    className={`py-3 px-4 rounded-xl border text-xs font-bold font-mono transition-all ${
                      lang === 'hi'
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-brand-bg border-white/10 text-white hover:border-white/20'
                    }`}
                  >
                    हिन्दी (HI)
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfile(p => ({ ...p, languagePreference: 'te' }))}
                    className={`py-3 px-4 rounded-xl border text-xs font-bold font-mono transition-all ${
                      lang === 'te'
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-brand-bg border-white/10 text-white hover:border-white/20'
                    }`}
                  >
                    తెలుగు (TE)
                  </button>
                </div>
              </div>

              {/* Simulated API Demo Controls */}
              <div className="bg-brand-surface-light border border-white/10 rounded-xl p-5 mt-4 flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-primary" />
                  <h4 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
                    Simulated API Demo Controls
                  </h4>
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Test realistic load states and error boundaries by adjusting the fake network latency and forcing API call failures.
                </p>

                <div className="flex flex-col gap-3">
                  {/* Latency Slider */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-on-surface-variant">Fake Network Latency:</span>
                      <span className="text-primary font-bold">{apiDelayValue}ms</span>
                    </div>
                    <input 
                      type="range"
                      min="100"
                      max="3000"
                      step="100"
                      value={apiDelayValue}
                      onChange={(e) => setApiDelayValue(Number(e.target.value))}
                      className="w-full h-1 bg-brand-bg rounded-lg appearance-none cursor-pointer accent-primary"
                    />
                    <div className="flex justify-between text-[9px] font-mono text-on-surface-variant">
                      <span>100ms (Fast)</span>
                      <span>1500ms (Average)</span>
                      <span>3000ms (Slow 3G)</span>
                    </div>
                  </div>

                  {/* Failure toggle */}
                  <div className="flex items-center justify-between bg-brand-bg rounded-lg p-3 border border-white/5 mt-1">
                    <div className="flex flex-col text-left">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-error" /> Force API Errors
                      </span>
                      <span className="text-[10px] text-on-surface-variant leading-tight">
                        Simulate connection failures to test error modals & handlers.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setApiFailValue(v => !v)}
                      className={`font-mono text-xs font-bold px-3 py-1.5 rounded-lg border transition-all cursor-pointer shrink-0 ${
                        apiFailValue 
                          ? 'bg-error/25 text-error border-error hover:bg-error/30'
                          : 'bg-brand-bg border-white/10 text-on-surface-variant hover:border-white/20'
                      }`}
                    >
                      {apiFailValue ? 'ENABLED (Outage)' : 'DISABLED'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Reset Prototype state */}
              <div className="bg-brand-bg rounded-xl border border-white/10 p-4 mt-2 flex flex-col sm:flex-row justify-between items-center gap-3">
                <div className="text-center sm:text-left">
                  <span className="text-xs font-bold text-white block">Reset Prototype State</span>
                  <span className="text-[10px] text-on-surface-variant">
                    Wipe local storage and restore default Visakhapatnam hotspots.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleResetDemoData}
                  className="bg-error/10 hover:bg-error/20 border border-error/25 text-error font-mono text-xs font-bold py-2.5 px-4 rounded-lg transition-all"
                >
                  Reset Prototype Data
                </button>
              </div>

            </div>

          </div>
        )}

      </main>

      {/* Persistent Bottom Mobile Nav Navigation Tab Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full h-20 bg-brand-bg/95 backdrop-blur-md border-t border-white/15 z-50 flex items-center justify-around px-4">
        
        <button
          onClick={() => setCurrentScreen('home')}
          className={`flex flex-col items-center justify-center gap-1 py-1 w-14 transition-all ${
            currentScreen === 'home' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <Activity className="w-5 h-5" />
          <span className="font-mono text-[9px] uppercase tracking-wider leading-none">
            {t.home}
          </span>
        </button>

        <button
          onClick={() => setCurrentScreen('report')}
          className={`flex flex-col items-center justify-center gap-1 py-1 w-14 transition-all ${
            currentScreen === 'report' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          <span className="font-mono text-[9px] uppercase tracking-wider leading-none">
            {t.report}
          </span>
        </button>

        <button
          onClick={() => setCurrentScreen('map')}
          className={`flex flex-col items-center justify-center gap-1 py-1 w-14 transition-all ${
            currentScreen === 'map' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <MapIcon className="w-5 h-5" />
          <span className="font-mono text-[9px] uppercase tracking-wider leading-none">
            {t.map}
          </span>
        </button>

        <button
          onClick={() => setCurrentScreen('alerts')}
          className={`flex flex-col items-center justify-center gap-1 py-1 w-14 transition-all relative ${
            currentScreen === 'alerts' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <Bell className="w-5 h-5" />
          {activeAlertsCount > 0 && (
            <span className="absolute top-0 right-2 w-3.5 h-3.5 bg-error text-background font-mono text-[8px] font-bold rounded-full flex items-center justify-center">
              {activeAlertsCount}
            </span>
          )}
          <span className="font-mono text-[9px] uppercase tracking-wider leading-none">
            {t.alerts}
          </span>
        </button>

        <button
          onClick={() => setCurrentScreen('profile')}
          className={`flex flex-col items-center justify-center gap-1 py-1 w-14 transition-all ${
            currentScreen === 'profile' ? 'text-primary' : 'text-on-surface-variant'
          }`}
        >
          <UserIcon className="w-5 h-5" />
          <span className="font-mono text-[9px] uppercase tracking-wider leading-none">
            {t.profile}
          </span>
        </button>

      </nav>

      {/* Global Interactive Notification Toast Indicator */}
      {toastMessage && (
        <div className="fixed bottom-24 md:bottom-8 right-4 md:right-8 bg-brand-surface border-2 border-primary text-white text-xs font-mono font-bold py-3 px-5 rounded-xl shadow-2xl z-50 max-w-sm animate-slideUp flex items-center gap-2">
          <div className="bg-primary/20 text-primary rounded p-1">
            <Check className="w-4 h-4" />
          </div>
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );
}

export type Severity = 'high' | 'medium' | 'low';

export interface Hotspot {
  id: string;
  title: string;
  titleHindi?: string;
  titleTelugu?: string;
  description: string;
  descriptionHindi?: string;
  descriptionTelugu?: string;
  category: 'Smoke' | 'Dust' | 'Garbage Fire' | 'Traffic Smog' | 'Sewage cleaning' | 'Garbage dumping';
  severity: Severity;
  location: string;
  locationHindi?: string;
  locationTelugu?: string;
  coordinates: { x: number; y: number }; // Percentages on interactive map (0-100)
  timestamp: string;
  imageUrl?: string;
  reportedBy?: string;
  upvotes: number;
  isUpvoted?: boolean;
}

export interface Alert {
  id: string;
  title: string;
  titleHindi?: string;
  titleTelugu?: string;
  category: string;
  severity: Severity;
  location: string;
  locationHindi?: string;
  locationTelugu?: string;
  status: 'resolved' | 'active';
  aqi: number;
  timestamp: string;
}

export type Language = 'en' | 'hi' | 'te';

export interface UserProfile {
  name: string;
  role: string;
  reportsSubmitted: number;
  hotspotsDetected: number;
  impactScore: number;
  city: string;
  languagePreference: Language;
}

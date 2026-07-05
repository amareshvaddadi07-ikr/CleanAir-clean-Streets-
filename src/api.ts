import { Hotspot, Alert } from './types';
import { INITIAL_HOTSPOTS, INITIAL_ALERTS } from './data';

export interface Incident extends Hotspot {}

// Simulated network variables
let simulatedDelayMs = 600;
let shouldSimulateError = false;

export const setSimulatedDelay = (delay: number) => {
  simulatedDelayMs = delay;
};

export const setSimulateError = (shouldFail: boolean) => {
  shouldSimulateError = shouldFail;
};

export const getSimulatedConfig = () => {
  return { delay: simulatedDelayMs, fail: shouldSimulateError };
};

// In-memory helper fetching from localStorage with default fallback
const getStoredData = <T>(key: string, defaultValue: T[]): T[] => {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : defaultValue;
};

const setStoredData = <T>(key: string, data: T[]) => {
  localStorage.setItem(key, JSON.stringify(data));
};

// Simulated network call with latency and error possibility
const simulateNetwork = <T>(getData: () => T): Promise<T> => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (shouldSimulateError) {
        reject(new Error('Network Error: Failed to connect to the CleanAir API server. Please try again.'));
      } else {
        try {
          resolve(getData());
        } catch (e: any) {
          reject(new Error(e?.message || 'Database error occurred.'));
        }
      }
    }, simulatedDelayMs);
  });
};

export const fetchIncidents = (): Promise<Incident[]> => {
  return simulateNetwork(() => getStoredData<Incident>('cleanair_hotspots', INITIAL_HOTSPOTS));
};

export const fetchHotspots = (): Promise<Hotspot[]> => {
  return simulateNetwork(() => getStoredData<Hotspot>('cleanair_hotspots', INITIAL_HOTSPOTS));
};

export const fetchAlerts = (): Promise<Alert[]> => {
  return simulateNetwork(() => getStoredData<Alert>('cleanair_alerts', INITIAL_ALERTS));
};

export const createIncident = (newIncidentData: Omit<Incident, 'id' | 'timestamp' | 'upvotes' | 'isUpvoted'>): Promise<Incident> => {
  return simulateNetwork(() => {
    const list = getStoredData<Incident>('cleanair_hotspots', INITIAL_HOTSPOTS);
    
    const newIncident: Incident = {
      ...newIncidentData,
      id: `hs-custom-${Date.now()}`,
      timestamp: 'Just now',
      upvotes: 1,
      isUpvoted: false
    };

    const updatedList = [newIncident, ...list];
    setStoredData('cleanair_hotspots', updatedList);

    // Automatically trigger corresponding alert
    const alertsList = getStoredData<Alert>('cleanair_alerts', INITIAL_ALERTS);
    const newAlert: Alert = {
      id: `alert-custom-${Date.now()}`,
      title: `${newIncident.category} Pollution Report`,
      titleHindi: `नवीन ${newIncident.category} प्रदूषण रिपोर्ट`,
      category: newIncident.category,
      severity: newIncident.severity,
      location: newIncident.location,
      status: 'active',
      aqi: newIncident.severity === 'high' ? 320 : newIncident.severity === 'medium' ? 175 : 85,
      timestamp: 'Just now'
    };
    setStoredData('cleanair_alerts', [newAlert, ...alertsList]);

    return newIncident;
  });
};

export const resolveAlert = (alertId: string): Promise<Alert[]> => {
  return simulateNetwork(() => {
    const alertsList = getStoredData<Alert>('cleanair_alerts', INITIAL_ALERTS);
    const updated = alertsList.map(a => {
      if (a.id === alertId) {
        return { ...a, status: 'resolved' as const };
      }
      return a;
    });
    setStoredData('cleanair_alerts', updated);
    return updated;
  });
};

export const upvoteIncidentInDb = (id: string): Promise<Hotspot[]> => {
  return simulateNetwork(() => {
    const list = getStoredData<Hotspot>('cleanair_hotspots', INITIAL_HOTSPOTS);
    const updated = list.map(hs => {
      if (hs.id === id) {
        const isUp = !hs.isUpvoted;
        return {
          ...hs,
          isUpvoted: isUp,
          upvotes: isUp ? hs.upvotes + 1 : hs.upvotes - 1
        };
      }
      return hs;
    });
    setStoredData('cleanair_hotspots', updated);
    return updated;
  });
};

export const resetDatabaseInDb = (): Promise<{ hotspots: Hotspot[], alerts: Alert[] }> => {
  return simulateNetwork(() => {
    localStorage.removeItem('cleanair_hotspots');
    localStorage.removeItem('cleanair_alerts');
    return {
      hotspots: INITIAL_HOTSPOTS,
      alerts: INITIAL_ALERTS
    };
  });
};

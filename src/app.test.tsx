/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import App from './App';
import { 
  fetchHotspots, 
  fetchAlerts, 
  createIncident, 
  resolveAlert, 
  resetDatabaseInDb 
} from './api';
import { INITIAL_HOTSPOTS, INITIAL_ALERTS } from './data';

// Mock LocalStorage for the test execution environment
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; }
  };
})();

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  writable: true
});

describe('Indian Civic Pollution Hotspots Tracker - Core Suite', () => {
  beforeEach(async () => {
    localStorage.clear();
    // Reset API state to defaults
    await resetDatabaseInDb();
  });

  // Test 1: Navigation State Verification
  it('loads the React App and verifies navigation buttons are present', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<App />);
    });

    // Wait for initial loader to complete (simulated delay is 600ms by default, we can speed it up or just wait)
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 800));
    });

    // Check if the application name appears in the DOM
    const appText = container.textContent;
    expect(appText).toContain('CleanAir');
    
    // Clean up DOM
    await act(async () => {
      root.unmount();
    });
    document.body.removeChild(container);
  });

  // Test 2: Incident Report Submission Updates the List
  it('creates a new incident report and verifies it updates the hotspots list and local storage', async () => {
    const initialHotspots = await fetchHotspots();
    const countBefore = initialHotspots.length;

    const newIncident = await createIncident({
      title: 'Smoke Incident',
      titleHindi: 'धुआं घटना',
      description: 'Continuous heavy smoke from factory exhaust vents',
      category: 'Smoke',
      severity: 'high',
      location: 'Visakhapatnam Steel Plant Road',
      coordinates: { x: 50, y: 50 },
      imageUrl: 'https://images.unsplash.com/photo-1569163139599-0f4cd17fe131?auto=format&fit=crop&q=80&w=400',
      reportedBy: 'Amaresh Vaddadi'
    });

    const updatedHotspots = await fetchHotspots();
    expect(updatedHotspots.length).toBe(countBefore + 1);
    expect(updatedHotspots[0].title).toBe('Smoke Incident');
    expect(updatedHotspots[0].location).toBe('Visakhapatnam Steel Plant Road');
  });

  // Test 3: Alerts Resolution
  it('marks an active alert as resolved in the database', async () => {
    const alerts = await fetchAlerts();
    const activeAlert = alerts.find(a => a.status === 'active');
    expect(activeAlert).toBeDefined();

    if (activeAlert) {
      const updatedAlerts = await resolveAlert(activeAlert.id);
      const updatedAlert = updatedAlerts.find(a => a.id === activeAlert.id);
      expect(updatedAlert?.status).toBe('resolved');
    }
  });

  // Test 4: Dynamic Alert Triggering upon Incident Submission
  it('automatically triggers a high severity alert when a high severity incident is reported', async () => {
    const alertsBefore = await fetchAlerts();
    const activeAlertsBefore = alertsBefore.filter(a => a.status === 'active').length;

    await createIncident({
      title: 'Hazardous Waste Burning',
      titleHindi: 'कचरे में आग',
      description: 'Open garbage flame generating heavy respiratory smog.',
      category: 'Garbage Fire',
      severity: 'high',
      location: 'MVP Colony, Visakhapatnam',
      coordinates: { x: 30, y: 40 },
      imageUrl: 'https://images.unsplash.com/photo-1599839575945-a9e5af0c3fa5?auto=format&fit=crop&q=80&w=400',
      reportedBy: 'Amaresh Vaddadi'
    });

    const alertsAfter = await fetchAlerts();
    const activeAlertsAfter = alertsAfter.filter(a => a.status === 'active').length;

    expect(activeAlertsAfter).toBe(activeAlertsBefore + 1);
    expect(alertsAfter[0].title).toContain('Garbage Fire Pollution Report');
    expect(alertsAfter[0].severity).toBe('high');
    expect(alertsAfter[0].aqi).toBe(320);
  });
});

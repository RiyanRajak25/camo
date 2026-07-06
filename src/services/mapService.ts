
import { getApiUrl, nativeFetch } from './api';
import { auth } from '../firebase';

/**
 * Returns the current user's Firebase ID token as an Authorization header.
 * Returns empty object if no user is signed in (pre-login state).
 */
async function getAuthHeader(): Promise<Record<string, string>> {
  try {
    const user = auth.currentUser;
    if (!user) return {};
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  } catch {
    return {};
  }
}

export const mapService = {
  /**
   * Search for places using Proxy API
   */
  async autosuggest(query: string): Promise<any[]> {
    if (!query || query.length < 3) return [];

    try {
      const headers = await getAuthHeader();
      const fetchPromise = nativeFetch(getApiUrl(`/api/map/autosuggest?query=${encodeURIComponent(query)}`), { headers });
      const timeoutPromise = new Promise<Response>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), 10000)
      );
      const response = await Promise.race([fetchPromise, timeoutPromise]);
      const data = await response.json() as any;

      if (!response.ok) throw new Error('Autosuggest failed');

      return data.suggestedLocations || [];
    } catch (error) {
      console.error(`Map Autosuggest Error:`, error);
      return [];
    }
  },

  /**
   * Get Route using Proxy API
   */
  async getRoute(start: { lat: number, lng: number }, end: { lat: number, lng: number }) {
    const startCoord = `${start.lng},${start.lat}`;
    const endCoord = `${end.lng},${end.lat}`;

    try {
      const headers = await getAuthHeader();
      const fetchPromise = nativeFetch(getApiUrl(`/api/map/route?start=${startCoord}&end=${endCoord}`), { headers });
      const timeoutPromise = new Promise<Response>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), 15000)
      );
      const response = await Promise.race([fetchPromise, timeoutPromise]);

      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await response.text();
        console.warn(`Non-JSON response from routing API: ${text}`);
        throw new Error(text || 'Invalid JSON response');
      }

      const data = await response.json() as any;

      if (response.ok && data.routes && data.routes[0]) {
        const route = data.routes[0];
        return {
          coordinates: route.geometry.coordinates.map((coord: [number, number]) => ({
            lat: coord[1],
            lng: coord[0]
          })),
          distance: route.distance,
          duration: route.duration,
          steps: (route.legs?.[0]?.steps || []).map((step: any) => ({
            instruction: `${step.maneuver?.type || ''} ${step.maneuver?.modifier || ''} on ${step.name || 'unnamed road'}`.trim(),
            distance: step.distance,
            duration: step.duration
          }))
        };
      } else {
        console.warn('Proxy Routing returned no routes or error:', data.error || response.statusText);
      }
    } catch (error) {
      console.warn(`Proxy Routing failed:`, error);
    }

    // Fallback to public OSRM API directly in the client if proxy fails
    try {
      console.warn('Proxy Routing failed, trying public OSRM API fallback...');
      const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${startCoord};${endCoord}?overview=full&geometries=geojson`);
      if (response.ok) {
        const data = await response.json() as any;
        if (data.routes && data.routes[0]) {
          const route = data.routes[0];
          return {
            coordinates: route.geometry.coordinates.map((coord: [number, number]) => ({
              lat: coord[1],
              lng: coord[0]
            })),
            distance: route.distance,
            duration: route.duration,
            steps: (route.legs?.[0]?.steps || []).map((step: any) => ({
              instruction: step.maneuver?.instruction || 'Continue',
              distance: step.distance,
              duration: step.duration
            }))
          };
        }
      }
    } catch (osrmError) {
      console.warn('Public OSRM routing fallback also failed:', osrmError);
    }

    console.warn('Proxy Routing and OSRM failed, using mock route as fallback');
    return this.getMockRoute(start, end);
  },

  /**
   * Get Nearest point on road — returned as-is (no separate proxy endpoint needed)
   */
  async getNearest(point: { lat: number, lng: number }) {
    return point;
  },

  /**
   * Get Distance and Duration using Proxy API
   */
  async getDistanceMatrix(origin: { lat: number, lng: number }, destination: { lat: number, lng: number }) {
    const startCoord = `${origin.lng},${origin.lat}`;
    const endCoord = `${destination.lng},${destination.lat}`;

    try {
      const headers = await getAuthHeader();
      const fetchPromise = nativeFetch(getApiUrl(`/api/map/distance_matrix?start=${startCoord}&end=${endCoord}`), { headers });
      const timeoutPromise = new Promise<Response>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), 2500)
      );
      const response = await Promise.race([fetchPromise, timeoutPromise]);
      const data = await response.json() as any;

      if (response.ok && data.distances && data.distances[0] && data.distances[0][1] !== null) {
        return {
          distance: data.distances[0][1],
          duration: data.durations[0][1]
        };
      }
    } catch (error) {
      console.warn(`Proxy Table failed:`, error);
    }

    return this.getMockDistance(origin, destination);
  },

  /**
   * Map Matching service
   */
  async matchRoute(points: Array<{ lat: number, lng: number }>) {
    return {
      coordinates: points,
      distance: 0,
      duration: 0
    };
  },

  /**
   * Get ETA in minutes
   */
  async getETA(driverLoc: { lat: number, lng: number }, pickupLoc: { lat: number, lng: number }): Promise<number> {
    const matrix = await this.getDistanceMatrix(driverLoc, pickupLoc);
    return Math.round(matrix.duration / 60) || 5;
  },

  // ── Mock Helpers ────────────────────────────────────────────────────────────
  getMockDistance(origin: { lat: number, lng: number }, destination: { lat: number, lng: number }) {
    const dist = Math.sqrt(Math.pow(origin.lat - destination.lat, 2) + Math.pow(origin.lng - destination.lng, 2)) * 111000;
    return {
      distance: dist,
      duration: dist / 10
    };
  },

  getMockRoute(start: { lat: number, lng: number }, end: { lat: number, lng: number }) {
    const steps = 10;
    const coordinates = [];
    for (let i = 0; i <= steps; i++) {
      coordinates.push({
        lat: start.lat + (end.lat - start.lat) * (i / steps),
        lng: start.lng + (end.lng - start.lng) * (i / steps)
      });
    }
    const dist = this.getMockDistance(start, end).distance;
    return {
      coordinates,
      distance: dist,
      duration: dist / 10,
      steps: [
        { instruction: 'Head towards destination', distance: dist / 2, duration: dist / 20 },
        { instruction: 'Continue straight', distance: dist / 2, duration: dist / 20 }
      ]
    };
  }
};

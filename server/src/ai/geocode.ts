import axios from "axios";
import type { IntentLocation, RawIntent } from "./intentSchema";

export const RADIUS_KM = { walking: 1, near: 3, anywhere: 15 } as const;

// Downtown Los Angeles, the app's default city.
const PROXIMITY = "-118.2437,34.0522";

type MapboxResponse = {
  features?: { center: [number, number]; text: string }[];
};

export const geocodePlace = async (
  place: string,
  nearness: RawIntent["nearness"],
  get: typeof axios.get = axios.get
): Promise<IntentLocation | null> => {
  try {
    const { data } = await get<MapboxResponse>(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
        place
      )}.json`,
      {
        params: {
          access_token: process.env.MAPBOX_ACCESS_TOKEN,
          proximity: PROXIMITY,
          limit: 1,
        },
        timeout: 2000,
      }
    );
    const feature = data.features?.[0];
    if (!feature) return null;
    return {
      label: feature.text,
      coordinates: [feature.center[0], feature.center[1]],
      radiusKm: RADIUS_KM[nearness ?? "anywhere"],
    };
  } catch {
    return null;
  }
};

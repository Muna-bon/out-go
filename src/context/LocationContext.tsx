import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { toast } from "sonner";

interface Coordinates {
  latitude: number;
  longitude: number;
}

interface LocationContextType {
  location: string;
  coordinates: Coordinates | null;
  isLocating: boolean;
  detectLocation: (silent?: boolean) => Promise<string | null>;
  setLocation: (loc: string) => void;
  lastCity: string | null;
}

const STORAGE_KEY = "outgo_user_location";
const LAST_CITY_KEY = "outgo_last_detected_city";
const DEFAULT_LOCATION = "Detecting location...";

const LocationContext = createContext<LocationContextType | undefined>(undefined);

// Reverse geocode coordinates OR fall back to client IP geolocation if coordinates omitted
async function reverseGeocode(lat?: number, lng?: number): Promise<string | null> {
  try {
    const query = lat !== undefined && lng !== undefined ? `latitude=${lat}&longitude=${lng}&` : "";
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?${query}localityLanguage=en`;
    const res = await fetch(bdcUrl);
    if (res.ok) {
      const data = await res.json();
      const city = data.city || data.locality || data.principalSubdivision;
      const state = data.principalSubdivisionCode || data.principalSubdivision || data.countryName;
      if (city) {
        return state && state !== city ? `${city}, ${state}` : city;
      }
    }
  } catch (e) {
    console.warn("BigDataCloud geocode warning:", e);
  }

  if (lat !== undefined && lng !== undefined) {
    try {
      const osmUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`;
      const res = await fetch(osmUrl, {
        headers: { "Accept-Language": "en" },
      });
      if (res.ok) {
        const data = await res.json();
        const addr = data.address || {};
        const city = addr.city || addr.town || addr.village || addr.municipality || addr.county;
        const state = addr.state || addr.country;
        if (city) {
          return state ? `${city}, ${state}` : city;
        }
      }
    } catch (e) {
      console.warn("OSM reverse geocode warning:", e);
    }
  }

  return null;
}

export const LocationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [location, setLocationState] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_LOCATION;
  });
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [lastCity, setLastCity] = useState<string | null>(() => {
    return localStorage.getItem(LAST_CITY_KEY);
  });

  const applyDetectedCity = useCallback((detectedLoc: string, silent: boolean) => {
    const prevCity = localStorage.getItem(LAST_CITY_KEY);

    if (prevCity && prevCity.toLowerCase() !== detectedLoc.toLowerCase()) {
      toast.info("Location updated", {
        description: `Switched to ${detectedLoc}. Nearby activities and partners updated.`,
        duration: 5000,
      });
    } else if (!silent) {
      toast.success("Location detected", {
        description: `Showing activities near ${detectedLoc}.`,
      });
    }

    setLocationState(detectedLoc);
    setLastCity(detectedLoc);
    localStorage.setItem(STORAGE_KEY, detectedLoc);
    localStorage.setItem(LAST_CITY_KEY, detectedLoc);
  }, []);

  const setLocation = useCallback((newLoc: string) => {
    const trimmed = newLoc.trim();
    if (!trimmed) return;
    setLocationState(trimmed);
    setLastCity(trimmed);
    localStorage.setItem(STORAGE_KEY, trimmed);
    localStorage.setItem(LAST_CITY_KEY, trimmed);
    toast.success(`Location set to ${trimmed}`, {
      description: "Nearby activities and partners updated.",
    });
  }, []);

  const detectLocation = useCallback(
    async (silent: boolean = false): Promise<string | null> => {
      setIsLocating(true);

      // Try browser GPS first, then cleanly fall back to IP reverse-geocoding BEFORE showing any error
      const gpsCoords = await new Promise<Coordinates | null>((resolve) => {
        if (!("geolocation" in navigator)) {
          resolve(null);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
        );
      });

      if (gpsCoords) {
        setCoordinates(gpsCoords);
      }

      // Try reverse geocoding with GPS coords if available, otherwise IP fallback
      let resolvedCity = gpsCoords
        ? await reverseGeocode(gpsCoords.latitude, gpsCoords.longitude)
        : null;

      if (!resolvedCity) {
        resolvedCity = await reverseGeocode();
      }

      if (resolvedCity) {
        applyDetectedCity(resolvedCity, silent);
        setIsLocating(false);
        return resolvedCity;
      }

      if (!silent) {
        toast.error("Unable to auto-detect location", {
          description: "Please enter your city manually in the location field.",
        });
      }
      setIsLocating(false);
      return null;
    },
    [applyDetectedCity]
  );

  // Silent startup check (IP-first so it never causes browser permission prompts or false errors)
  useEffect(() => {
    let isMounted = true;

    const initTrueLocation = async () => {
      try {
        const savedLocation = localStorage.getItem(STORAGE_KEY);
        const prevCity = localStorage.getItem(LAST_CITY_KEY);

        const trueCity = await reverseGeocode();
        if (!isMounted || !trueCity) return;

        if (prevCity && prevCity.toLowerCase() !== trueCity.toLowerCase()) {
          applyDetectedCity(trueCity, true);
        } else if (
          !savedLocation ||
          savedLocation === DEFAULT_LOCATION ||
          savedLocation === "New York, NY"
        ) {
          setLocationState(trueCity);
          setLastCity(trueCity);
          localStorage.setItem(STORAGE_KEY, trueCity);
          localStorage.setItem(LAST_CITY_KEY, trueCity);
        }
      } catch (err) {
        console.warn("Startup location check warning:", err);
      }
    };

    initTrueLocation();

    return () => {
      isMounted = false;
    };
  }, [applyDetectedCity]);

  return (
    <LocationContext.Provider
      value={{
        location,
        coordinates,
        isLocating,
        detectLocation,
        setLocation,
        lastCity,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export const useUserLocation = () => {
  const context = useContext(LocationContext);
  if (!context) {
    throw new Error("useUserLocation must be used within a LocationProvider");
  }
  return context;
};

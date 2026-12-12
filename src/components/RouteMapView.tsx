import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Fuel,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
  ShieldCheck,
  Snowflake,
  X,
} from 'lucide-react';
import {
  DEPARTURE_WINDOWS,
  MONTREAL_TRAFFIC_WINDOWS,
  PARKING_CHECKLIST,
  TRIP_ADDRESSES,
  TRIP_OVERVIEW,
  WEATHER_OUTLOOK,
} from '../data/tripData';

interface LiveRouteMetrics {
  distanceKm: number;
  durationMinutes: number;
  legsCount: number;
}

interface DiscoveredPlace {
  id: string;
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  googleMapsURI?: string | null;
  category: 'fuel' | 'montreal';
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err ?? '');
  return (
    text.includes('429') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceededError') ||
    text.includes('OverQuotaMapError')
  );
}

function formatDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hrs}h ${mins}m`;
}

interface RouteOverlayProps {
  origin: string;
  destination: string;
  includeCornwall: boolean;
  avoidTolls: boolean;
  onMetrics: (metrics: LiveRouteMetrics | null) => void;
  onStatusChange: (status: { loading: boolean; error: string | null }) => void;
}

function RouteOverlay({
  origin,
  destination,
  includeCornwall,
  avoidTolls,
  onMetrics,
  onStatusChange,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const waypointMarkersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);

  const onMetricsRef = useRef(onMetrics);
  const onStatusRef = useRef(onStatusChange);

  useEffect(() => {
    onMetricsRef.current = onMetrics;
    onStatusRef.current = onStatusChange;
  });

  const intermediatesKey = includeCornwall ? TRIP_ADDRESSES.cornwallStop : '';
  const requestKey = `${origin}|${intermediatesKey}|${destination}|avoidTolls:${avoidTolls}`;

  useEffect(() => {
    if (!routesLib || !map) return;

    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      waypointMarkersRef.current.forEach((m) => {
        if (m.map !== map) m.map = map;
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      waypointMarkersRef.current.forEach((m) => {
        m.map = null;
      });
      waypointMarkersRef.current = [];
      lastFetchedKeyRef.current = null;

      // Routes API JS SDK: https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_mcp_codeassist_v1_aistudio
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin,
        destination,
        ...(includeCornwall
          ? { intermediates: [{ location: TRIP_ADDRESSES.cornwallStop }] }
          : {}),
        travelMode: 'DRIVING',
        routeModifiers: {
          avoidTolls,
        },
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onStatusRef.current({ loading: true, error: null });

    activePromise
      .then(async ({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          onMetricsRef.current(null);
          onStatusRef.current({ loading: false, error: 'No driving route found for this selection.' });
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: avoidTolls ? '#1d4ed8' : '#b45309',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        try {
          const markers = await primaryRoute.createWaypointAdvancedMarkers();
          if (!cancelled && markers) {
            markers.forEach((marker) => {
              marker.map = map;
            });
            waypointMarkersRef.current = markers;
          }
        } catch (markerErr) {
          console.warn('Could not attach waypoint advanced markers:', markerErr);
        }

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, { top: 44, right: 44, bottom: 44, left: 44 });
        }

        const distanceKm = (primaryRoute.distanceMeters ?? 0) / 1000;
        const durationMinutes = (primaryRoute.durationMillis ?? 0) / 60000;
        onMetricsRef.current({
          distanceKm,
          durationMinutes,
          legsCount: primaryRoute.legs?.length ?? 1,
        });
        onStatusRef.current({ loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Error computing routes:', err);
        onMetricsRef.current(null);
        onStatusRef.current({
          loading: false,
          error: 'Unable to load live route right now. Reference corridor metrics remain available below.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, origin, destination, includeCornwall, avoidTolls, requestKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      waypointMarkersRef.current.forEach((m) => {
        m.map = null;
      });
      waypointMarkersRef.current = [];
    };
  }, []);

  return null;
}

interface PlaceMarkerItemProps {
  place: DiscoveredPlace;
  isSelected: boolean;
  onSelect: (place: DiscoveredPlace | null) => void;
}

function PlaceMarkerItem({ place, isSelected, onSelect }: PlaceMarkerItemProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.name}
        onClick={() => onSelect(place)}
      >
        <Pin
          background={place.category === 'fuel' ? '#b45309' : '#0f766e'}
          borderColor={place.category === 'fuel' ? '#78350f' : '#115e59'}
          glyphColor="#ffffff"
          scale={isSelected ? 1.2 : 1.0}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => onSelect(null)}
        >
          <div className="p-1 text-slate-900">
            <p className="font-semibold text-sm leading-snug">{place.name}</p>
            <p className="text-xs text-slate-600 mt-1">{place.address}</p>
            {place.googleMapsURI && (
              <a
                href={place.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-blue-700 hover:underline"
              >
                Open in Google Maps
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface PlacesSearchBridgeProps {
  searchRequest: { id: number; query: string; category: 'fuel' | 'montreal' } | null;
  onResults: (places: DiscoveredPlace[]) => void;
  onLoading: (loading: boolean) => void;
  onError: (error: string | null) => void;
}

function PlacesSearchBridge({
  searchRequest,
  onResults,
  onLoading,
  onError,
}: PlacesSearchBridgeProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const lastSearchIdRef = useRef<number>(0);

  const onResultsRef = useRef(onResults);
  const onLoadingRef = useRef(onLoading);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onResultsRef.current = onResults;
    onLoadingRef.current = onLoading;
    onErrorRef.current = onError;
  });

  const reqId = searchRequest?.id ?? 0;
  const reqQuery = searchRequest?.query ?? '';
  const reqCategory = searchRequest?.category ?? 'fuel';

  useEffect(() => {
    if (!reqId || !reqQuery || !placesLib || !map) return;
    if (lastSearchIdRef.current === reqId) return;
    lastSearchIdRef.current = reqId;

    let cancelled = false;
    onLoadingRef.current(true);
    onErrorRef.current(null);

    // Places API (New) Text Search: https://developers.google.com/maps/documentation/javascript/place-search?utm_campaign=gmp_mcp_codeassist_v1_aistudio
    placesLib.Place.searchByText({
      textQuery: reqQuery,
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
      maxResultCount: 6,
      language: 'en',
      region: 'ca',
    })
      .then(({ places }) => {
        if (cancelled) return;
        onLoadingRef.current(false);

        const mapped: DiscoveredPlace[] = (places ?? [])
          .filter((p) => p.location != null)
          .map((p, idx) => ({
            id: p.id || `${reqCategory}-${idx}`,
            name: p.displayName || 'Unnamed location',
            address: p.formattedAddress || 'Address unavailable',
            location: {
              lat: p.location!.lat(),
              lng: p.location!.lng(),
            },
            googleMapsURI: p.googleMapsURI ?? null,
            category: reqCategory,
          }));

        onResultsRef.current(mapped);

        if (mapped.length > 0 && typeof google !== 'undefined' && google.maps?.LatLngBounds) {
          const bounds = new google.maps.LatLngBounds();
          mapped.forEach((p) => bounds.extend(p.location));
          map.fitBounds(bounds, { top: 60, right: 60, bottom: 60, left: 60 });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        onLoadingRef.current(false);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Places search error:', err);
        onErrorRef.current('Could not fetch places right now. Please try again later.');
      });

    return () => {
      cancelled = true;
    };
  }, [reqId, reqQuery, reqCategory, placesLib, map]);

  return null;
}

interface FocusPlaceCameraProps {
  place: DiscoveredPlace | null;
}

function FocusPlaceCamera({ place }: FocusPlaceCameraProps) {
  const map = useMap();
  const placeLat = place?.location.lat ?? null;
  const placeLng = place?.location.lng ?? null;

  useEffect(() => {
    if (!map || placeLat == null || placeLng == null) return;
    map.panTo({ lat: placeLat, lng: placeLng });
    if ((map.getZoom() ?? 0) < 13) {
      map.setZoom(14);
    }
  }, [map, placeLat, placeLng]);

  return null;
}

interface RouteMapViewProps {
  checkedItems: Record<string, boolean>;
  onToggleCheck: (id: string) => void;
  selectedWindowId: 'outbound' | 'return-morning' | 'return-evening';
  onSelectWindow: (id: 'outbound' | 'return-morning' | 'return-evening') => void;
}

export function RouteMapView({
  checkedItems,
  onToggleCheck,
  selectedWindowId,
  onSelectWindow,
}: RouteMapViewProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [direction, setDirection] = useState<'outbound' | 'return'>('outbound');
  const [avoidTolls, setAvoidTolls] = useState(true);
  const [includeCornwall, setIncludeCornwall] = useState(true);
  const [liveMetrics, setLiveMetrics] = useState<LiveRouteMetrics | null>(null);
  const [routeStatus, setRouteStatus] = useState<{ loading: boolean; error: string | null }>({
    loading: false,
    error: null,
  });

  const [places, setPlaces] = useState<DiscoveredPlace[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<DiscoveredPlace | null>(null);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [searchRequest, setSearchRequest] = useState<{
    id: number;
    query: string;
    category: 'fuel' | 'montreal';
  } | null>(null);

  const origin = direction === 'outbound' ? TRIP_ADDRESSES.origin : TRIP_ADDRESSES.destination;
  const destination = direction === 'outbound' ? TRIP_ADDRESSES.destination : TRIP_ADDRESSES.origin;

  const triggerPlaceSearch = (category: 'fuel' | 'montreal') => {
    setSelectedPlace(null);
    const query =
      category === 'fuel'
        ? 'gas station near Brookdale Ave and Highway 401 Cornwall ON'
        : 'coffee shop or grocery store near 3600 Avenue du Parc Montreal QC';
    setSearchRequest({ id: Date.now(), query, category });
  };

  const handleSelectWindow = (id: 'outbound' | 'return-morning' | 'return-evening') => {
    onSelectWindow(id);
    setDirection(id === 'outbound' ? 'outbound' : 'return');
  };

  const activeWindow =
    DEPARTURE_WINDOWS.find((w) => w.id === selectedWindowId) ?? DEPARTURE_WINDOWS[0];

  const completedParkingCount = PARKING_CHECKLIST.filter((item) => checkedItems[item.id]).length;

  return (
    <div className="space-y-8">
      {/* Editorial Hero Header Strip */}
      <div className="border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
          <span>{TRIP_OVERVIEW.datesLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{TRIP_OVERVIEW.nightsDays}</span>
          <span aria-hidden="true">·</span>
          <span>{TRIP_OVERVIEW.corridor}</span>
          <span aria-hidden="true">·</span>
          <span>4 Passengers (2004 Accord i4)</span>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Breslau to Montréal Corridor &amp; Traffic Plan
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
          {TRIP_OVERVIEW.fullDaysInMontreal}. {TRIP_OVERVIEW.schoolSchedule}.
        </p>
      </div>

      {/* Key Metrics Strip — Flat, single-elevation, tabular figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">One-Way / Round Trip</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900">
            {liveMetrics
              ? `${Math.round(liveMetrics.distanceKm)} km`
              : `${TRIP_OVERVIEW.distanceOneWayKm} km`}
            <span className="text-xs font-normal text-slate-500 ml-1.5">
              / {liveMetrics ? `${Math.round(liveMetrics.distanceKm * 2).toLocaleString()} km` : '1,274 km'}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {avoidTolls ? 'Toll-free ON-401 / A-20' : 'Tolls allowed (407 comparison)'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Estimated Drive Time</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900">
            6h – 6h 30m
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {liveMetrics
              ? `Live Google estimate: ${formatDuration(liveMetrics.durationMinutes)}`
              : '4 people incl. stops (vs. ~5.5h 2-person)'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Primary Fuel Stop</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900">
            Cornwall, ON
          </div>
          <div className="mt-1 text-xs text-slate-500">Exit 789 Brookdale Ave (~530 km mark)</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Gas Split (120 km/h)</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-blue-700">
            $42.00 – $44.50
          </div>
          <div className="mt-1 text-xs text-slate-500">Per person · 4 ways @ $1.50/L CAD</div>
        </div>
      </div>

      {/* Main Split: Interactive Google Map + Departure & Parking Strategy */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Live Google Maps Corridor */}
        <div className="xl:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {/* Map Controls Toolbar */}
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => setDirection('outbound')}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      direction === 'outbound'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Outbound (Breslau → MTL)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirection('return')}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      direction === 'return'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Return (MTL → Breslau)
                  </button>
                </div>

                <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => setAvoidTolls(true)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      avoidTolls
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Toll-Free (401 / A-20)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvoidTolls(false)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !avoidTolls
                        ? 'bg-white text-amber-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Compare 407 Tolls
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeCornwall}
                  onChange={(e) => setIncludeCornwall(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                Via Cornwall Exit 789
              </label>
            </div>

            {/* Map Viewport (Explicit height per CF2) */}
            <div className="relative w-full h-[460px] lg:h-[520px] bg-slate-100">
              {apiKey ? (
                <APIProvider
                  apiKey={apiKey}
                  language="en"
                  region="CA"
                  libraries={['marker', 'routes', 'places']}
                >
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    defaultCenter={{ lat: 44.5, lng: -77.0 }}
                    defaultZoom={6}
                    gestureHandling="greedy"
                    mapTypeControl={true}
                    streetViewControl={false}
                    fullscreenControl={true}
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    className="w-full h-full"
                  >
                    <RouteOverlay
                      origin={origin}
                      destination={destination}
                      includeCornwall={includeCornwall}
                      avoidTolls={avoidTolls}
                      onMetrics={setLiveMetrics}
                      onStatusChange={setRouteStatus}
                    />
                    <PlacesSearchBridge
                      searchRequest={searchRequest}
                      onResults={setPlaces}
                      onLoading={setPlacesLoading}
                      onError={setPlacesError}
                    />
                    <FocusPlaceCamera place={selectedPlace} />
                    {places.map((place) => (
                      <PlaceMarkerItem
                        key={place.id}
                        place={place}
                        isSelected={selectedPlace?.id === place.id}
                        onSelect={setSelectedPlace}
                      />
                    ))}
                  </GoogleMap>
                </APIProvider>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-slate-600">
                  <MapPin className="w-8 h-8 text-slate-400 mb-2" />
                  <p className="text-sm font-medium text-slate-800">
                    Google Maps API key not detected
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    Enable Google Maps in AI Studio settings to render the live ON-401 / A-20 route and pit-stop search.
                  </p>
                </div>
              )}

              {/* Subtle loading state overlay */}
              {routeStatus.loading && (
                <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-md px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs">
                  Computing live Google route...
                </div>
              )}
            </div>

            {/* Route Error / Hwy 407 Note + On-Demand Places Buttons */}
            <div className="p-4 border-t border-slate-200 space-y-3">
              {routeStatus.error && (
                <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md p-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>{routeStatus.error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-start gap-2">
                  <Navigation className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-slate-900">Origin</div>
                    <div className="text-slate-600">{TRIP_ADDRESSES.originShort}</div>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-slate-900">Destination</div>
                    <div className="text-slate-600">{TRIP_ADDRESSES.destinationShort}</div>
                    <div className="text-slate-500">{TRIP_ADDRESSES.destinationNeighborhood}</div>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600 max-w-md">
                  <span className="font-medium text-slate-800">Why avoid Hwy 407:</span>{' '}
                  {TRIP_OVERVIEW.hwy407Penalty}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => triggerPlaceSearch('fuel')}
                    disabled={placesLoading || !apiKey}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Fuel className="w-3.5 h-3.5 text-amber-700" />
                    Find Cornwall Exit 789 Gas
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerPlaceSearch('montreal')}
                    disabled={placesLoading || !apiKey}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5 text-teal-700" />
                    Explore Ave du Parc Area
                  </button>
                </div>
              </div>

              {/* Live Places API (New) Results List */}
              {(placesLoading || placesError || places.length > 0) && (
                <div className="pt-3 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-800">
                      {placesLoading
                        ? 'Searching live Google Maps places...'
                        : searchRequest?.category === 'fuel'
                          ? 'Live Fuel Stops near Cornwall Exit 789 (Brookdale Ave)'
                          : 'Live Spots near 3600 Avenue du Parc, Montréal'}
                    </span>
                    {places.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlaces([]);
                          setSelectedPlace(null);
                        }}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Clear pins
                      </button>
                    )}
                  </div>

                  {placesError && (
                    <p className="text-xs text-red-700">{placesError}</p>
                  )}

                  {places.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {places.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedPlace(p)}
                          className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                            selectedPlace?.id === p.id
                              ? 'border-blue-600 bg-blue-50/50'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {p.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate mt-0.5">
                            {p.address}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* January 2027 Weather & Road Conditions */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  January 2027 Weather &amp; Road Outlook
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{WEATHER_OUTLOOK.trendTitle}</p>
              </div>
              <Snowflake className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
            <p className="mt-3 text-sm text-slate-700 leading-relaxed">
              {WEATHER_OUTLOOK.trendSummary}
            </p>
            <div className="mt-4 divide-y divide-slate-100">
              {WEATHER_OUTLOOK.hazards.map((hazard) => (
                <div key={hazard.title} className="py-3 first:pt-0 last:pb-0">
                  <div className="text-xs font-semibold text-slate-900">{hazard.title}</div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{hazard.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Departure Windows, Montréal Traffic & Parking Action Items */}
        <div className="xl:col-span-5 space-y-6">
          {/* Interactive Departure Window Selector */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Departure Windows</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a window to sync the map direction and group-chat brief
                </p>
              </div>
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            </div>

            <div className="mt-4 space-y-2.5">
              {DEPARTURE_WINDOWS.map((win) => {
                const isSelected = win.id === selectedWindowId;
                return (
                  <button
                    key={win.id}
                    type="button"
                    onClick={() => handleSelectWindow(win.id)}
                    className={`w-full text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-blue-700 bg-blue-50/40'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        {win.direction} · {win.tagText}
                      </span>
                      {isSelected && (
                        <span className="text-xs font-semibold text-blue-700">Selected</span>
                      )}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900">{win.title}</div>
                    <div className="mt-1 font-mono tabular-nums text-xs text-slate-700">
                      {win.dayAndTime}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">{win.arrivalWindow}</div>
                  </button>
                );
              })}
            </div>

            {/* Active Window Strategy Notes */}
            <div className="mt-4 pt-4 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-900 mb-2">
                Why {activeWindow.title} Works
              </div>
              <ul className="space-y-1.5">
                {activeWindow.highlights.map((note) => (
                  <li key={note} className="text-xs text-slate-600 leading-relaxed flex gap-2">
                    <span className="text-blue-700 font-semibold" aria-hidden="true">
                      –
                    </span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Montréal General Rush Hours Table */}
            <div className="mt-4 pt-4 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-900 mb-2">
                Montréal Traffic Reference
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {MONTREAL_TRAFFIC_WINDOWS.map((row) => (
                  <div key={row.label} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-slate-700">{row.label}</span>
                    <span className="font-mono tabular-nums text-slate-600 text-right">
                      {row.time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Montréal Parking Action Items */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Montréal Parking (3600 Ave du Parc)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Private apartment spot · saves $25–$35/day &amp; avoids snow-removal tow bans
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs font-medium text-slate-600 shrink-0">
                {completedParkingCount}/{PARKING_CHECKLIST.length}
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {PARKING_CHECKLIST.map((item) => {
                const checked = !!checkedItems[item.id];
                return (
                  <label
                    key={item.id}
                    className="py-3 flex items-start gap-3 cursor-pointer select-none"
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => onToggleCheck(item.id)}
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        checked
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'border-slate-300 bg-white hover:border-slate-400'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </button>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium ${
                          checked ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {item.label}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.detail}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-600">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Watch for tight turns and one-way side streets around Avenue du Parc in Milton-Parc.
              </span>
            </div>
          </div>

          {/* Calendar Summary Strip */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h2 className="text-base font-semibold text-slate-900">Trip Calendar Alignment</h2>
              <Calendar className="w-4 h-4 text-slate-400" />
            </div>
            <div className="mt-3 divide-y divide-slate-100 text-xs">
              <div className="py-2 flex justify-between gap-3">
                <span className="font-mono tabular-nums text-slate-500">Mon, Jan 4</span>
                <span className="text-slate-800 text-right">Drive Breslau → Montréal (6:00–6:30 AM departure)</span>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <span className="font-mono tabular-nums text-slate-500">Tue, Jan 5</span>
                <span className="text-slate-800 text-right">Full Day 1 in Montréal · McGill classes start</span>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <span className="font-mono tabular-nums text-slate-500">Wed–Thu, Jan 6–7</span>
                <span className="text-slate-800 text-right">Full Days 2 &amp; 3 in Montréal</span>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <span className="font-mono tabular-nums text-slate-500">Fri, Jan 8</span>
                <span className="text-slate-800 text-right">Return drive (10:00–10:30 AM or 6:30–7:30 PM)</span>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <span className="font-mono tabular-nums text-slate-500">Sat–Sun, Jan 9–10</span>
                <span className="text-slate-800 text-right">Rest weekend at home before Ontario classes (Mon, Jan 11)</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Route Reference Footer */}
      <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
        <RouteIcon className="w-3.5 h-3.5 shrink-0" />
        <span>
          Live corridor routing and pit-stop lookups powered by Google Maps Platform Routes API &amp; Places API (New).
        </span>
      </div>
    </div>
  );
}

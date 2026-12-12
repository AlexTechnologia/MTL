import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Fuel,
  Maximize2,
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
  FALLBACK_CORRIDOR_POINTS,
  MONTREAL_TRAFFIC_WINDOWS,
  PARKING_CHECKLIST,
  TRIP_ADDRESSES,
  TRIP_COORDS,
  TRIP_OVERVIEW,
  WEATHER_OUTLOOK,
} from '../data/tripData';

interface LiveRouteMetrics {
  distanceKm: number;
  durationMinutes: number;
  isLiveOsrm: boolean;
}

interface DiscoveredPlace {
  id: string;
  name: string;
  subtitle: string;
  lat: number;
  lng: number;
  category: 'fuel' | 'montreal';
}

interface CachedRoute {
  latLngs: Array<[number, number]>;
  distanceKm: number;
  durationMinutes: number;
}

const TILE_LAYERS = {
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
  },
  street: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, TomTom, Garmin, FAO, NOAA, USGS',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
  },
};

function formatDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hrs}h ${mins}m`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createPinIcon(label: string, bg: string, border: string): L.DivIcon {
  return L.divIcon({
    className: 'custom-leaflet-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${bg};border:2px solid ${border};color:#ffffff;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;box-shadow:0 2px 6px rgba(15,23,42,0.28);">${escapeHtml(label)}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function createPoiIcon(bg: string, selected: boolean): L.DivIcon {
  const size = selected ? 20 : 14;
  return L.divIcon({
    className: 'custom-leaflet-poi',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2px solid #ffffff;box-shadow:0 1px 5px rgba(15,23,42,0.35);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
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
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const routeLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const poiLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const poiMarkersByIdRef = useRef<Record<string, L.Marker>>({});
  const routeCacheRef = useRef<Record<string, CachedRoute>>({});
  const lastBoundsRef = useRef<L.LatLngBounds | null>(null);

  const [direction, setDirection] = useState<'outbound' | 'return'>('outbound');
  const [includeCornwall, setIncludeCornwall] = useState(true);
  const [tileStyle, setTileStyle] = useState<'osm' | 'street' | 'satellite'>('osm');
  const [liveMetrics, setLiveMetrics] = useState<LiveRouteMetrics | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeNotice, setRouteNotice] = useState<string | null>(null);

  const [places, setPlaces] = useState<DiscoveredPlace[]>([]);
  const [placesCategory, setPlacesCategory] = useState<'fuel' | 'montreal' | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [44.5, -77.0],
      zoom: 6,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    const initialTiles = L.tileLayer(TILE_LAYERS.osm.url, {
      attribution: TILE_LAYERS.osm.attribution,
      maxZoom: 19,
    }).addTo(map);

    tileLayerRef.current = initialTiles;
    routeLayerGroupRef.current = L.layerGroup().addTo(map);
    poiLayerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      routeLayerGroupRef.current = null;
      poiLayerGroupRef.current = null;
    };
  }, []);

  // Swap tile layer style on toggle
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const config = TILE_LAYERS[tileStyle];
    tileLayerRef.current = L.tileLayer(config.url, {
      attribution: config.attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [tileStyle]);

  // Fetch OSRM driving route and render markers + polyline
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = routeLayerGroupRef.current;
    if (!map || !group) return;

    const routeKey = `${direction}|cornwall:${includeCornwall}`;
    const controller = new AbortController();

    const startPoint = direction === 'outbound' ? TRIP_COORDS.origin : TRIP_COORDS.destination;
    const endPoint = direction === 'outbound' ? TRIP_COORDS.destination : TRIP_COORDS.origin;

    const renderRouteOnMap = (
      latLngs: Array<[number, number]>,
      metrics: LiveRouteMetrics,
      notice: string | null
    ) => {
      group.clearLayers();

      // Draw crisp highway polyline
      const polyline = L.polyline(latLngs, {
        color: '#1d4ed8',
        weight: 4.5,
        opacity: 0.9,
        lineJoin: 'round',
      }).addTo(group);

      // Origin marker
      const originLabel = direction === 'outbound' ? 'A' : 'B';
      const originMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        TRIP_ADDRESSES.origin
      )}`;
      L.marker([TRIP_COORDS.origin.lat, TRIP_COORDS.origin.lng], {
        icon: createPinIcon(originLabel, '#1d4ed8', '#ffffff'),
      })
        .bindPopup(
          `<div style="font-family:'DM Sans',sans-serif;font-size:12px;line-height:1.45;min-width:190px;">
            <div style="font-weight:700;color:#0f172a;">Origin · Breslau, ON</div>
            <div style="color:#475569;margin-top:2px;">${escapeHtml(TRIP_ADDRESSES.originShort)}</div>
            <a href="${originMapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;color:#1d4ed8;font-weight:600;text-decoration:underline;">Open in Google Maps</a>
          </div>`
        )
        .addTo(group);

      // Destination marker
      const destLabel = direction === 'outbound' ? 'B' : 'A';
      const destMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        TRIP_ADDRESSES.destination
      )}`;
      L.marker([TRIP_COORDS.destination.lat, TRIP_COORDS.destination.lng], {
        icon: createPinIcon(destLabel, '#0f172a', '#ffffff'),
      })
        .bindPopup(
          `<div style="font-family:'DM Sans',sans-serif;font-size:12px;line-height:1.45;min-width:200px;">
            <div style="font-weight:700;color:#0f172a;">Destination · Montréal, QC</div>
            <div style="color:#475569;margin-top:2px;">${escapeHtml(TRIP_ADDRESSES.destinationShort)}</div>
            <div style="color:#64748b;margin-top:2px;">Private apartment parking spot</div>
            <a href="${destMapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;color:#1d4ed8;font-weight:600;text-decoration:underline;">Open in Google Maps</a>
          </div>`
        )
        .addTo(group);

      // Optional Cornwall Exit 789 fuel stop marker
      if (includeCornwall) {
        const cornwallMapsUrl = `https://www.google.com/maps/search/?api=1&query=${TRIP_COORDS.cornwall.lat},${TRIP_COORDS.cornwall.lng}`;
        L.marker([TRIP_COORDS.cornwall.lat, TRIP_COORDS.cornwall.lng], {
          icon: createPinIcon('F', '#b45309', '#ffffff'),
        })
          .bindPopup(
            `<div style="font-family:'DM Sans',sans-serif;font-size:12px;line-height:1.45;min-width:210px;">
              <div style="font-weight:700;color:#0f172a;">Fuel Stop · Cornwall Exit 789</div>
              <div style="color:#475569;margin-top:2px;">Brookdale Ave (~530 km from Breslau)</div>
              <div style="color:#64748b;margin-top:2px;">24-hr Petro-Canada right off 401; cheaper local stations (e.g., Centex) south on Brookdale.</div>
              <a href="${cornwallMapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;color:#1d4ed8;font-weight:600;text-decoration:underline;">Open in Google Maps</a>
            </div>`
          )
          .addTo(group);
      }

      const bounds = polyline.getBounds();
      lastBoundsRef.current = bounds;
      map.fitBounds(bounds, { padding: [36, 36] });

      setLiveMetrics(metrics);
      setRouteNotice(notice);
    };

    const cached = routeCacheRef.current[routeKey];
    if (cached) {
      renderRouteOnMap(
        cached.latLngs,
        {
          distanceKm: cached.distanceKm,
          durationMinutes: cached.durationMinutes,
          isLiveOsrm: true,
        },
        null
      );
      return;
    }

    const waypoints = includeCornwall
      ? [startPoint, TRIP_COORDS.cornwall, endPoint]
      : [startPoint, endPoint];
    const coordsParam = waypoints.map((pt) => `${pt.lng},${pt.lat}`).join(';');
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`;

    setRouteLoading(true);
    setRouteNotice(null);

    fetch(osrmUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const primary = data?.routes?.[0];
        const rawCoords: Array<[number, number]> | undefined = primary?.geometry?.coordinates;
        if (!primary || !rawCoords || rawCoords.length < 2) {
          throw new Error('No route geometry returned');
        }
        // GeoJSON returns [lng, lat]; Leaflet expects [lat, lng]
        const latLngs: Array<[number, number]> = rawCoords.map(([lng, lat]) => [lat, lng]);
        const distanceKm = (primary.distance ?? 637000) / 1000;
        const durationMinutes = (primary.duration ?? 22800) / 60;

        routeCacheRef.current[routeKey] = { latLngs, distanceKm, durationMinutes };
        setRouteLoading(false);
        renderRouteOnMap(
          latLngs,
          { distanceKm, durationMinutes, isLiveOsrm: true },
          null
        );
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.warn('OSRM fallback activated:', err);
        setRouteLoading(false);
        const fallbackPoints =
          direction === 'outbound'
            ? FALLBACK_CORRIDOR_POINTS
            : [...FALLBACK_CORRIDOR_POINTS].reverse();
        renderRouteOnMap(
          fallbackPoints,
          {
            distanceKm: TRIP_OVERVIEW.distanceOneWayKm,
            durationMinutes: 375,
            isLiveOsrm: false,
          },
          'Showing offline ON-401 / A-20 corridor geometry (public OSRM routing server temporarily busy).'
        );
      });

    return () => {
      controller.abort();
    };
  }, [direction, includeCornwall]);

  // Render discovered OpenStreetMap POIs
  useEffect(() => {
    const group = poiLayerGroupRef.current;
    if (!group) return;

    group.clearLayers();
    poiMarkersByIdRef.current = {};

    places.forEach((place) => {
      const isSelected = place.id === selectedPlaceId;
      const color = place.category === 'fuel' ? '#b45309' : '#0f766e';
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${place.name} ${place.subtitle}`
      )}`;

      const marker = L.marker([place.lat, place.lng], {
        icon: createPoiIcon(color, isSelected),
        zIndexOffset: isSelected ? 500 : 100,
      })
        .bindPopup(
          `<div style="font-family:'DM Sans',sans-serif;font-size:12px;line-height:1.45;min-width:180px;">
            <div style="font-weight:700;color:#0f172a;">${escapeHtml(place.name)}</div>
            <div style="color:#475569;margin-top:2px;">${escapeHtml(place.subtitle)}</div>
            <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;color:#1d4ed8;font-weight:600;text-decoration:underline;">Open in Google Maps</a>
          </div>`
        )
        .on('click', () => {
          setSelectedPlaceId(place.id);
        })
        .addTo(group);

      poiMarkersByIdRef.current[place.id] = marker;
    });
  }, [places, selectedPlaceId]);

  const handleFocusPlace = (place: DiscoveredPlace) => {
    setSelectedPlaceId(place.id);
    const map = mapInstanceRef.current;
    if (map) {
      map.setView([place.lat, place.lng], Math.max(map.getZoom(), 14), { animate: true });
      const marker = poiMarkersByIdRef.current[place.id];
      if (marker) {
        marker.openPopup();
      }
    }
  };

  const handleResetView = () => {
    const map = mapInstanceRef.current;
    if (map && lastBoundsRef.current) {
      map.fitBounds(lastBoundsRef.current, { padding: [36, 36] });
    }
  };

  const searchOpenStreetMapPlaces = async (category: 'fuel' | 'montreal') => {
    setPlacesLoading(true);
    setPlacesError(null);
    setPlacesCategory(category);
    setSelectedPlaceId(null);

    const overpassQuery =
      category === 'fuel'
        ? `[out:json][timeout:12];(node["amenity"="fuel"](around:3800,${TRIP_COORDS.cornwall.lat},${TRIP_COORDS.cornwall.lng});way["amenity"="fuel"](around:3800,${TRIP_COORDS.cornwall.lat},${TRIP_COORDS.cornwall.lng}););out center 10;`
        : `[out:json][timeout:12];(node["amenity"~"cafe|pharmacy"](around:550,${TRIP_COORDS.destination.lat},${TRIP_COORDS.destination.lng});node["shop"~"supermarket|convenience"](around:550,${TRIP_COORDS.destination.lat},${TRIP_COORDS.destination.lng}););out 10;`;

    try {
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(overpassQuery)}`,
      });
      if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
      const data = await res.json();

      const elements: Array<{
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }> = data?.elements ?? [];

      const seenNames = new Set<string>();
      const parsed: DiscoveredPlace[] = [];

      for (const el of elements) {
        const lat = el.lat ?? el.center?.lat;
        const lng = el.lon ?? el.center?.lon;
        if (lat == null || lng == null) continue;

        const name = el.tags?.name || el.tags?.brand || (category === 'fuel' ? 'Gas Station' : 'Local Spot');
        const street = [el.tags?.['addr:housenumber'], el.tags?.['addr:street']]
          .filter(Boolean)
          .join(' ');
        const typeLabel =
          el.tags?.amenity || el.tags?.shop || (category === 'fuel' ? 'fuel' : 'place');
        const subtitle =
          street ||
          (category === 'fuel'
            ? `Cornwall, ON · ${typeLabel}`
            : `Milton-Parc, Montréal · ${typeLabel.replace('_', ' ')}`);

        const dedupeKey = `${name.toLowerCase()}|${street.toLowerCase()}`;
        if (seenNames.has(dedupeKey)) continue;
        seenNames.add(dedupeKey);

        parsed.push({
          id: `${category}-${el.id}`,
          name,
          subtitle,
          lat,
          lng,
          category,
        });

        if (parsed.length >= 6) break;
      }

      setPlaces(parsed);
      setPlacesLoading(false);

      if (parsed.length === 0) {
        setPlacesError('No nearby OpenStreetMap listings returned. Try opening directly in Google Maps.');
      } else if (mapInstanceRef.current) {
        const bounds = L.latLngBounds(parsed.map((p) => [p.lat, p.lng] as [number, number]));
        mapInstanceRef.current.fitBounds(bounds, { padding: [52, 52], maxZoom: 15 });
      }
    } catch (err) {
      console.warn('Overpass lookup error:', err);
      setPlacesLoading(false);
      setPlaces([]);
      setPlacesError('OpenStreetMap lookup is temporarily busy. You can still use the direct Google Maps route link above.');
    }
  };

  const handleSelectWindow = (id: 'outbound' | 'return-morning' | 'return-evening') => {
    onSelectWindow(id);
    setDirection(id === 'outbound' ? 'outbound' : 'return');
  };

  const activeWindow =
    DEPARTURE_WINDOWS.find((w) => w.id === selectedWindowId) ?? DEPARTURE_WINDOWS[0];

  const completedParkingCount = PARKING_CHECKLIST.filter((item) => checkedItems[item.id]).length;

  // Free, keyless deep link to open turn-by-turn directions on any phone
  const originAddr = direction === 'outbound' ? TRIP_ADDRESSES.origin : TRIP_ADDRESSES.destination;
  const destAddr = direction === 'outbound' ? TRIP_ADDRESSES.destination : TRIP_ADDRESSES.origin;
  const googleMapsDirUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    originAddr
  )}&destination=${encodeURIComponent(destAddr)}${
    includeCornwall ? `&waypoints=${encodeURIComponent(TRIP_ADDRESSES.cornwallStop)}` : ''
  }&travelmode=driving`;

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
          <div className="mt-1 text-xs text-slate-500">Toll-free ON-401 / Autoroute 20</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Estimated Drive Time</div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-slate-900">
            6h – 6h 30m
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {liveMetrics?.isLiveOsrm
              ? `OSRM nonstop estimate: ${formatDuration(liveMetrics.durationMinutes)}`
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

      {/* Main Split: Keyless Leaflet + OSM + OSRM Corridor Map + Strategy */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Interactive Leaflet Map */}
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
                    onClick={() => setTileStyle('osm')}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tileStyle === 'osm'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    OpenStreetMap
                  </button>
                  <button
                    type="button"
                    onClick={() => setTileStyle('street')}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tileStyle === 'street'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Road Atlas
                  </button>
                  <button
                    type="button"
                    onClick={() => setTileStyle('satellite')}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tileStyle === 'satellite'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Satellite
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={includeCornwall}
                    onChange={(e) => setIncludeCornwall(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  Via Cornwall Exit 789
                </label>

                <button
                  type="button"
                  onClick={handleResetView}
                  title="Fit full route"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  Fit Route
                </button>
              </div>
            </div>

            {/* Leaflet Map Container (z-0 keeps Leaflet panes underneath sticky top bar) */}
            <div className="relative w-full h-[460px] lg:h-[520px] bg-slate-100 z-0">
              <div ref={mapContainerRef} className="w-full h-full" />

              {routeLoading && (
                <div className="absolute top-3 right-3 z-[400] bg-white/95 backdrop-blur-xs border border-slate-200 rounded-md px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs">
                  Loading driving corridor...
                </div>
              )}
            </div>

            {/* Addresses, Hwy 407 Note, Turn-by-Turn Deep Link & Keyless Overpass Explorer */}
            <div className="p-4 border-t border-slate-200 space-y-3">
              {routeNotice && (
                <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md p-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>{routeNotice}</span>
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
                    onClick={() => searchOpenStreetMapPlaces('fuel')}
                    disabled={placesLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Fuel className="w-3.5 h-3.5 text-amber-700" />
                    Find Cornwall Exit 789 Gas
                  </button>
                  <button
                    type="button"
                    onClick={() => searchOpenStreetMapPlaces('montreal')}
                    disabled={placesLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5 text-teal-700" />
                    Explore Ave du Parc Area
                  </button>
                  <a
                    href={googleMapsDirUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Open Turn-by-Turn
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* OpenStreetMap Overpass Results List */}
              {(placesLoading || placesError || places.length > 0) && (
                <div className="pt-3 border-t border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-800">
                      {placesLoading
                        ? 'Searching OpenStreetMap listings...'
                        : placesCategory === 'fuel'
                          ? 'Fuel Stops near Cornwall Exit 789 (Brookdale Ave)'
                          : 'Cafes, Groceries & Essentials near 3600 Avenue du Parc'}
                    </span>
                    {places.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlaces([]);
                          setSelectedPlaceId(null);
                          setPlacesCategory(null);
                          handleResetView();
                        }}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Clear pins
                      </button>
                    )}
                  </div>

                  {placesError && <p className="text-xs text-amber-800">{placesError}</p>}

                  {places.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {places.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleFocusPlace(p)}
                          className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                            selectedPlaceId === p.id
                              ? 'border-blue-600 bg-blue-50/50'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {p.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate mt-0.5">
                            {p.subtitle}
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

      {/* Subtle Open-Data Attribution Footer */}
      <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
        <RouteIcon className="w-3.5 h-3.5 shrink-0" />
        <span>
          Keyless interactive map powered by Leaflet, OpenStreetMap &amp; Esri public tiles, OSRM routing, and Overpass POI search — ready to share anywhere with no API keys required.
        </span>
      </div>
    </div>
  );
}

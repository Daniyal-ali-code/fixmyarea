"use client";

import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import Link from "next/link";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { STATUS_COLORS, STATUS_LABELS } from "@/lib/status";

// One divIcon per status color, built once — markers share them.
const iconCache = new Map();
function makeIcon(color) {
  if (!iconCache.has(color)) {
    iconCache.set(
      color,
      L.divIcon({
        className: "fixmyarea-marker",
        html: `<div style="
          background:${color};
          width:24px;height:24px;border-radius:50% 50% 50% 0;
          transform: rotate(-45deg);
          border: 2.5px solid white;
          box-shadow: 0 3px 8px rgba(15,23,42,0.35);
          display:flex;align-items:center;justify-content:center;
        "><span style="width:7px;height:7px;border-radius:50%;background:white;display:block;"></span></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 24],
        popupAnchor: [0, -24],
      })
    );
  }
  return iconCache.get(color);
}

function FitToMarkers({ reports }) {
  const map = useMap();
  useEffect(() => {
    if (!reports || reports.length === 0) return;
    const bounds = L.latLngBounds(
      reports.map((r) => [Number(r.latitude), Number(r.longitude)])
    );
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }, [reports, map]);
  return null;
}

export default function ReportsMap({ reports = [], heightClass = "map-reports" }) {
  const valid = useMemo(
    () =>
      reports.filter(
        (r) =>
          r.latitude != null &&
          r.longitude != null &&
          Number.isFinite(Number(r.latitude)) &&
          Number.isFinite(Number(r.longitude))
      ),
    [reports]
  );

  return (
    <div className="glass-card overflow-hidden p-1.5">
      <div className={`${heightClass} isolate overflow-hidden rounded-xl`}>
        <MapContainer
          center={[24.8607, 67.0011]}
          zoom={12}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {valid.length > 0 && <FitToMarkers reports={valid} />}
          {valid.map((r) => {
            const color = STATUS_COLORS[r.status] || STATUS_COLORS.reported;
            return (
              <Marker
                key={r.id}
                position={[Number(r.latitude), Number(r.longitude)]}
                icon={makeIcon(color)}
              >
                <Popup>
                  <div className="min-w-[200px] max-w-[250px]">
                    {r.image_url && (
                      <img
                        src={r.image_url}
                        alt={`Photo for ${r.title}`}
                        loading="lazy"
                        className="mb-2 h-28 w-full rounded-lg object-cover"
                      />
                    )}
                    <p className="m-0 mb-1.5 text-sm font-medium leading-snug text-slate-900 dark:text-white">
                      {r.title}
                    </p>
                    <p className="m-0 mb-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                        style={{ color, borderColor: `${color}55`, backgroundColor: `${color}1a` }}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                        {STATUS_LABELS[r.status] || r.status}
                      </span>
                      <span>{r.category_name}</span>
                    </p>
                    {r.address && (
                      <p className="m-0 mb-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {r.address}
                      </p>
                    )}
                    {r.reporter_name && (
                      <p className="m-0 mb-2 text-[11px] text-slate-500 dark:text-slate-400">
                        Reported by {r.reporter_name}
                      </p>
                    )}
                    <Link
                      href={`/reports/${r.id}`}
                      className="inline-flex min-h-9 items-center text-[13px] font-medium text-orange-600 dark:text-orange-400 no-underline"
                    >
                      View report →
                    </Link>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}

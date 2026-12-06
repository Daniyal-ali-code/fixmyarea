"use client";

import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { STATUS_COLORS, STATUS_LABELS } from "@/lib/status";
import { PinIcon } from "./ui";

function makeIcon(color) {
  return L.divIcon({
    className: "fixmyarea-detail-marker",
    html: `<div style="
      background:${color};
      width:30px;height:30px;border-radius:50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 3px solid white;
      box-shadow: 0 6px 16px rgba(15,23,42,0.45);
      display:flex;align-items:center;justify-content:center;
    "><span style="width:9px;height:9px;border-radius:50%;background:white;display:block;"></span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -30],
  });
}

export default function ReportDetailMap({ report }) {
  const lat = Number(report.latitude);
  const lng = Number(report.longitude);
  const color = STATUS_COLORS[report.status] || STATUS_COLORS.reported;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return (
      <div className="glass-card flex flex-col items-center gap-2 p-8 text-center">
        <span className="glass flex h-12 w-12 items-center justify-center rounded-full text-slate-400">
          <PinIcon className="w-5 h-5" />
        </span>
        <p className="font-medium text-slate-500 dark:text-slate-400">
          Location unavailable for this report.
        </p>
      </div>
    );
  }

  return (
    <div className="glass rounded-[1.75rem] p-2">
      <div className="isolate overflow-hidden rounded-[1.3rem]">
        <MapContainer
          center={[lat, lng]}
          zoom={16}
          style={{ height: "260px", width: "100%" }}
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={[lat, lng]} icon={makeIcon(color)}>
            <Popup>
              <div className="min-w-[190px] max-w-[260px]">
                <p className="m-0 mb-1.5 text-[15px] font-medium leading-snug text-slate-900 dark:text-white">
                  {report.title}
                </p>
                <p className="m-0 mb-1.5">
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                    style={{ color, borderColor: `${color}55`, backgroundColor: `${color}1a` }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                    {STATUS_LABELS[report.status] || report.status}
                  </span>
                </p>
                {report.address && (
                  <p className="m-0 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {report.address}
                  </p>
                )}
              </div>
            </Popup>
          </Marker>
        </MapContainer>
      </div>
    </div>
  );
}

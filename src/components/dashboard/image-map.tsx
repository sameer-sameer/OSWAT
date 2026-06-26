"use client";

import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Inline marker icon (default Leaflet icons break with Next bundling).
const icon = L.divIcon({
  className: "",
  html: `<div style="
    width: 18px; height: 18px; border-radius: 50%;
    background: rgba(0, 212, 255, 0.85);
    border: 2px solid #00d4ff;
    box-shadow: 0 0 14px rgba(0, 212, 255, 0.7);
  "></div>`,
});

export default function ImageMap({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  return (
    <MapContainer
      center={[lat, lng]}
      zoom={13}
      style={{ height: 320, width: "100%", background: "#0b1220" }}
      scrollWheelZoom={false}
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; OpenStreetMap, &copy; CARTO'
      />
      <Marker position={[lat, lng]} icon={icon}>
        <Popup>
          <div className="font-mono text-xs">
            <strong>{label}</strong>
            <br />
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </div>
        </Popup>
      </Marker>
    </MapContainer>
  );
}

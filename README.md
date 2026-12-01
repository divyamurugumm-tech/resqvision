# 🛰️ ResQVision — Agentic AI-Powered Disaster Assessment & Response System

> **Detect. Assess. Respond.** ResQVision turns satellite and drone imagery into **georeferenced, explainable rescue decisions** — in one click, running on-device.

Built for **PromptWars × TechSpark** — Problem Statement: *Agentic AI-Powered Disaster Assessment & Response System*.

🔗 **Live demo:** `<add deployed link>`
🎥 **Demo video:** `<add Google Drive link>`

---

## 💡 The Idea: the "Auto Rescue Loop"

Most systems stop at *"5 people detected"*. ResQVision goes all the way to a decision:

> *"5 people at 12.9815° N, 80.2180° E are possibly stranded inside the flood zone. Send Boat 1 to Zone A — nearest dry access road is 180 m north. Location accuracy 5.8 m. Verify before dispatch."*

One button — **▶ Run Auto Rescue Loop** — runs the full pipeline:

```
🛰️ Satellite flood map → 🎯 Hotspots → 🚁 Drone mission → 👁️ Detection
   → 📍 Georeferencing → 🌊 Stranded check → ✅ Accuracy self-check
   → 🤖 4-agent rescue plan → 📄 Report → 👤 Human approval
```

### What makes it different

| Feature | Why it matters |
|---|---|
| **Satellite × Drone fusion ("Stranded Check")** | Each detected person/vehicle's GPS point is cross-checked against the satellite flood polygon → 🔴 possibly stranded / 🟠 at risk (≤50 m) / 🟢 safe, with the nearest dry access point. |
| **Real georeferencing + self-check accuracy** | Pinhole camera model converts pixels to lat/lon; the system measures its own error against the ≤ 10 m target. |
| **Resource-aware, explainable agents** | Given real resources (boats, medical teams, ambulances), 4 agents assign them to zones and explain *why*, with a visible trace. |
| **Edge-first** | Detection, georeferencing, fusion and agents all run **in the browser, on-device** — usable with poor connectivity. |
| **Honest by design** | Every value is labelled `live`, `uploaded`, `sample` or `simulated`. Dispatch always needs human approval. |

---

## ✅ Expected Deliverables → Implementation

| Problem statement deliverable | How ResQVision delivers it |
|---|---|
| Working prototype optimised for edge/embedded devices | Browser-only app; TensorFlow.js COCO-SSD (lite) runs on-device via WebGL (~70–100 ms/frame) |
| Onboard video analytics & annotated video | Video frames sampled, detected and tracked (IoU); annotated canvas exported as WebM |
| Georeferenced detection records (class, bbox, location, timestamp) — GeoJSON / CSV | One-click **GeoJSON** and **CSV** export with `id, class, confidence, bbox, lat, lon, timestamp, status, data_source` |
| Post-mission map visualisation with annotated video | Leaflet map: flood polygons, colour-coded detection pins, drone mission path, access routes |
| Explainable recommendations (priority, accessibility, resources) | 4-agent trace + zone cards with reasons + resource assignments |
| Georeferencing accuracy (target mean error ≤ 10 m) | Self-test (round-trip < 0.5 m), simulated evaluation with realistic noise (mean ≈ 1.5–1.8 m, PASS), multi-frame consistency for video |

### "Your Task" coverage

| Task | Implementation |
|---|---|
| Multi-time & multi-source data (satellite & UAV) | NASA GIBS satellite layer (date picker) + Sentinel-1-style flood polygons + drone imagery |
| Detect people, vehicles, buildings | COCO-SSD (people, vehicles, boats) on-device; Gemini Vision fallback adds buildings + damage level |
| Georeferencing using GNSS, camera metadata, orientation, intrinsics | `georef` module: drone lat/lon/altitude, heading, gimbal pitch, FOV or fx/fy/cx/cy |
| Analyse damage & affected areas | Flood-water estimate (HSV heuristic), flooded area (km²) via Turf.js, zone risk High/Medium/Low |
| Combine with geospatial info using agentic AI | Road network, hospitals, shelters, resources → Detection, Damage, Geo and Rescue Planner agents |

---

## 🏗️ Architecture (edge-first, full-stack)

- **Frontend (on-device):** React app runs detection (TensorFlow.js COCO-SSD), georeferencing, Turf.js fusion and the 4 agents in the browser.
- **Backend (`server.ts`, Node.js + Express):** keeps the Gemini API key server-side and exposes
  - `POST /api/detect-objects` — Gemini Vision fallback detector (people, vehicles, boats, buildings + damage level, normalised `box_2d`)
  - `POST /api/rescue-report` — grounded emergency report written only from the agents' structured outputs
- If the backend or Gemini is unavailable, the app keeps working with on-device detection and a template report.

```mermaid
flowchart LR
    A[Satellite layer<br/>NASA GIBS · live] --> C
    B[Flood polygons<br/>Sentinel-1 style · sample] --> C[Hotspots + Drone Mission]
    D[Drone image / video<br/>upload or sample] --> E[Detection<br/>COCO-SSD on-device<br/>+ Gemini Vision fallback]
    C --> E
    E --> F[Georeferencing<br/>pinhole camera model]
    F --> G[Stranded Check<br/>Turf.js fusion]
    B --> G
    G --> H[Accuracy Self-Check]
    H --> I[4 Agents<br/>Detection · Damage · Geo · Rescue Planner]
    I --> J[server.ts API<br/>Gemini report + template fallback]
    J --> K[Human approval<br/>+ GeoJSON / CSV / video export]
```

### The four agents

| Agent | Role |
|---|---|
| 🔍 **Detection Agent** | Summarises detections, confidence and flood coverage |
| 🏚️ **Damage Agent** | Scores zones High / Medium / Low from flood coverage, stranded people, vehicles in water, building damage |
| 🗺️ **Geo Agent** | Distances to hospitals, shelters and dry access points |
| 🚑 **Rescue Planner Agent** | Allocates available resources to zones by priority with a reason for each |

Gemini writes the final report **only from the agents' structured outputs** and is instructed never to invent victims, road conditions or resources.

---

## 📐 Georeferencing Method

1. Build a camera ray from pixel `(u, v)` using intrinsics (`fx, fy, cx, cy`, or `fx` derived from horizontal FOV).
2. Rotate camera frame → North-East-Down using gimbal **pitch** then drone **heading**.
3. Intersect the ray with the flat ground plane at the drone's **altitude above ground**.
4. Convert north/east metre offsets to latitude/longitude around the drone's GNSS position.
5. Use the bbox centre for nadir views (pitch < −80°), bbox bottom-centre for oblique views.

**Accuracy validation**
- Round-trip self-test (lat/lon → pixel → lat/lon): < 0.5 m.
- Simulated evaluation with GPS ±2 m, altitude ±1 m, heading ±1°, pixel ±3 px noise → mean error ≈ 1.5–1.8 m (**PASS**, target ≤ 10 m). *Simulated, not field-measured.*
- Multi-frame consistency: spread of an object's position across video frames.

---

## 🏷️ Data Transparency

| Component | Source | Label |
|---|---|---|
| Satellite imagery layer | NASA GIBS (MODIS/VIIRS) | **LIVE** |
| Flood polygons | Bundled Sentinel-1-style sample (Velachery, Chennai) | **SAMPLE** |
| Road network, hospitals, shelters | Bundled sample layers | **SAMPLE · unverified** |
| Drone telemetry for sample image | Demo values | **DEMO** |
| Accuracy evaluation | Synthetic ground truth with noise | **SIMULATED** |
| Uploaded images / video | User | **UPLOADED** |

No confirmed victims, live road conditions or emergency resources are invented.

---

## 🚀 Run Locally

**Prerequisites:** Node.js 18+

```bash
git clone https://github.com/divyamurugumm-tech/resqvision.git
cd resqvision
npm install
```

Create `.env.local` in the project root:
```
GEMINI_API_KEY=your_key_here
```
(Get a key at https://aistudio.google.com. The key is used only by `server.ts`, never sent to the browser. The app still works without it using on-device detection and a template report.)

```bash
npm run dev      # starts server.ts (Express + Vite) on port 3000
```
Open http://localhost:3000 → **Get Started** → **▶ Run Auto Rescue Loop**.

## ☁️ Deployment
- Deployed from Google AI Studio (Cloud Run), or
- Any Node host (e.g. Render): `npm install && npm run build`, start command `npm start`, set `GEMINI_API_KEY`. `server.ts` serves `dist/` in production.

Repository size is kept under **10 MB**: no model weights (COCO-SSD downloads at runtime), no `node_modules`, no videos, no secrets.

---

## 🧰 Tech Stack
React · TypeScript · Tailwind CSS · Motion · React Router · Node.js + Express (`server.ts`) · Leaflet + OpenStreetMap/CARTO · TensorFlow.js COCO-SSD · Turf.js · Gemini API · NASA GIBS · Built with Google AI Studio

---

## 🇮🇳 Linkage to ISRO & Space Programme
Aligned with ISRO's **Disaster Management Support Programme**. The flood layer is designed to accept SAR flood maps, so production versions can plug in **Sentinel-1** and **ISRO EOS-04 (RISAT-1A) SAR** data, which see through clouds and at night — exactly when floods happen.

---

## ⚠️ Limitations & Future Work
- **Live Sentinel-1 / EOS-04 flood mapping** via a Google Earth Engine backend (before/after SAR change detection) — currently sample polygons.
- **Drone-specific detector:** fine-tune YOLO on VisDrone for small objects at altitude (COCO-SSD struggles with top-down views).
- **Live road status** from traffic / crowd-sourced data — currently unverified sample roads.
- **Terrain-aware georeferencing** using a DEM instead of a flat-ground assumption.
- **Field validation** of positional error with surveyed ground-control points.
- Live drone stream ingestion (RTSP / MAVLink telemetry).

---

*All rescue recommendations are decision support only — verify before dispatch.*

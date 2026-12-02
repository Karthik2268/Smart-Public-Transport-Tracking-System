# NavioBus Tracker - Application Documentation

## 1. Overview
NavioBus is a real-time public transit tracking application designed for commuters and bus drivers. It provides a seamless interface for finding routes, tracking live bus locations, and managing driver trip sharing.

## 2. Tech Stack
- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **UI Components:** ShadCN UI (Radix UI)
- **Backend/Database:** Firebase (Firestore & Authentication)
- **Icons:** Lucide React
- **Localization:** Custom i18n context (English, Hindi, Kannada, Telugu)

## 3. Design System (Brand Identity)

### Typography
- **Headlines:** `Poppins` (Sans-serif) - Used for titles and headers to provide a modern, friendly feel.
- **Body Text:** `PT Sans` (Sans-serif) - Optimized for readability on mobile devices.
- **Monospace:** System default for route numbers and coordinates.

### Color Palette (HSL)
- **Primary:** `221 83% 53%` (Brighter Blue) - Used for primary actions, branding, and navigation.
- **Accent:** `45 93% 47%` (Gold/Yellow) - Used for highlights, active trip status, and warning elements.
- **Background:** `206 30% 97%` (Soft Gray-Blue) - Provides a clean, professional canvas.
- **Destructive:** `0 84.2% 60.2%` (Red) - Used for SOS and critical alerts.

## 4. Key Functions & Features

### User Features
- **Journey Planner:** Search buses by "From" and "To" stops with real-time suggestions from Firestore.
- **Live Tracker:** View real-time bus locations on an integrated Google Map with custom callout-style info cards.
- **Nearby Stops:** GPS-enabled map view that highlights bus stops within a 2.5km radius.
- **Multi-Search:** Find information by Bus Number, Route Number, or natural language query.
- **SOS Alert:** Quick-access emergency trigger for immediate assistance.

### Driver Features
- **Driver Dashboard:** Interface for drivers to start/pause/end trips and share their live GPS location.
- **Auto-Formatting:** Mandatory uppercase for IDs/Licenses and Title-Case for route names.
- **Trip History:** Localized history of recently completed trips for quick re-entry.
- **Age Verification:** Strict 18+ validation for driver registrations.

## 5. Data Architecture (Firestore)
- `/users`: Public profiles for all users.
- `/drivers`: Specialized profiles containing license data and trip history.
- `/buses`: Static bus data (numbers, basic coordinates, features).
- `/routes`: Detailed route information (timings, daily trips, speed, geometry).
- `/bus_stops`: Master list of stop names and coordinates for mapping.
- `/live_buses`: Real-time location shards updated by the Driver app every 10 seconds.

## 6. Globalization
The app is fully translated into four languages:
1. English (`en`)
2. Hindi (`hi`)
3. Kannada (`kn`)
4. Telugu (`te`)
Language switching is persistent across the session.

NavioBus Nearby Stops patch

1. Back up your existing file:
   src/app/nearby-stops/page.tsx

2. Install Leaflet:
   npm install leaflet
   npm install -D @types/leaflet

3. Copy the included src/app/nearby-stops/page.tsx over the same path in your project.

4. Restart Next.js:
   Ctrl+C
   npm run dev

The page reads real stop coordinates from Firestore collection `bus_stops`.
Supported fields: name/stopName/stop_name/title; lat/latitude or coordinates [longitude, latitude] or coordinates {lat,lng}.
The map tiles are OpenStreetMap. Browser location generally requires localhost or HTTPS.

Provider filtering uses provider/operator/agency/transport/service/type fields. If your Firestore records don't identify provider, they are labeled "Bus stop" and included under both provider filters. Add a trustworthy provider field to records for strict filtering.

This patch reads up to 5000 documents as a practical cap. For large production collections, use pagination or a geospatial index and ensure stop records contain accurate coordinates.

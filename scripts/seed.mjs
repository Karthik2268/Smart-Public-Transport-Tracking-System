
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Initialize Firebase Admin
if (!getApps().length) {
  initializeApp({
    credential: cert(join(__dirname, '../service-account.json')), // Ensure this file exists at the root
  });
}

const db = getFirestore();

async function seedRoutes() {
  console.log('🚍 Seeding bus routes...');
  try {
    const data = await readFile(join(__dirname, 'bus-routes-data.json'), 'utf8');
    const routes = JSON.parse(data);

    const batch = db.batch();
    routes.forEach((route) => {
      const routeRef = db.collection('routes').doc();
      batch.set(routeRef, {
        ...route,
        name: route.route_no.toUpperCase(),
        searchableStops: route.stops.map(s => s.toLowerCase()),
        timings: route.departure_from_origin.split(',').map(t => t.trim())
      });
    });

    await batch.commit();
    console.log(`✅ Successfully seeded ${routes.length} routes.`);
  } catch (error) {
    console.error('❌ Error seeding routes:', error);
  }
}

async function seedBusStops() {
  console.log('🚌 Seeding bus stops...');
  try {
    const dataPath = join(__dirname, 'bus-stops-data.json');
    const data = await readFile(dataPath, 'utf8');
    const stops = JSON.parse(data);

    // Filter duplicates and prepare batch
    const uniqueStops = Array.from(new Set(stops));
    
    // Firestore batch limit is 500 operations
    const BATCH_SIZE = 400;
    for (let i = 0; i < uniqueStops.length; i += BATCH_SIZE) {
      const batch = db.batch();
      const currentBatch = uniqueStops.slice(i, i + BATCH_SIZE);
      
      currentBatch.forEach((stopName) => {
        const stopId = stopName.toLowerCase().replace(/\s+/g, '_');
        const stopRef = db.collection('bus_stops').doc(stopId);
        batch.set(stopRef, {
          name: stopName.toLowerCase(),
          displayName: stopName
        });
      });
      
      await batch.commit();
      console.log(`⏳ Progress: ${Math.min(i + BATCH_SIZE, uniqueStops.length)}/${uniqueStops.length} stops seeded.`);
    }

    console.log(`✅ Successfully seeded ${uniqueStops.length} bus stops.`);
  } catch (error) {
    console.error('❌ Error seeding bus stops:', error);
  }
}

async function main() {
  console.log('🚀 Starting Firebase seeding...');
  await seedRoutes();
  await seedBusStops();
  console.log('✨ Seeding process complete!');
  process.exit(0);
}

main();

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000' } });
const PORT = process.env.PORT || 5000;
const BMTC_API_URL = process.env.BMTC_API_URL || 'http://bmtcmob.hostg.in/api/itsroutewise/details';
const BMTC_API_METHOD = (process.env.BMTC_API_METHOD || 'POST').toUpperCase();
const BMTC_API_KEY = process.env.BMTC_API_KEY || '';

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000' }));
app.use(express.json());

// Demo in-memory data. Replace with Firestore/PostgreSQL in production.
const buses = new Map();

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'NavioBus backend' }));
app.get('/api/buses', (req, res) => res.json([...buses.values()]));

// BMTC upstream proxy. Configure BMTC_API_URL only after confirming you have
// permission to use a supported BMTC endpoint. The public endpoints found
// online are unofficial and may change or restrict access.
app.get('/api/bmtc/live', async (req, res) => {
  if (!BMTC_API_URL) {
    return res.status(503).json({
      message: 'BMTC connector is not configured or may be unavailable. Verify the upstream endpoint and usage permission.',
      source: 'unverified-upstream'
    });
  }
  try {
    const url = new URL(BMTC_API_URL);
    for (const key of ['route', 'bus', 'stop']) {
      if (req.query[key]) url.searchParams.set(key, String(req.query[key]));
    }
    const headers = { Accept: 'application/json' };
    if (BMTC_API_KEY) headers.Authorization = `Bearer ${BMTC_API_KEY}`;
    const routeId = req.query.route_id || req.query.routeId;
    const direction = req.query.direction;
    if (routeId) url.searchParams.set('route_id', String(routeId));
    if (direction) url.searchParams.set('direction', String(direction));
    const options = { method: BMTC_API_METHOD, headers, signal: AbortSignal.timeout(10000) };
    if (BMTC_API_METHOD !== 'GET') {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify({ route_id: routeId || '', direction: direction || '' });
    }
    const upstream = await fetch(url, options);
    const text = await upstream.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    if (!upstream.ok) return res.status(upstream.status).json({ message: 'BMTC upstream request failed', data });
    res.json({ source: 'bmtc-upstream', fetchedAt: new Date().toISOString(), data });
  } catch (error) {
    res.status(502).json({ message: 'Unable to reach BMTC upstream service', error: error.message });
  }
});

app.get('/api/buses/:busId', (req, res) => {
  const bus = buses.get(req.params.busId);
  if (!bus) return res.status(404).json({ message: 'Bus not found' });
  res.json(bus);
});

// Driver/device endpoint for posting current GPS position.
app.post('/api/buses/:busId/location', (req, res) => {
  const { latitude, longitude, routeNumber, busNumber, speed = 0, heading = 0 } = req.body;
  if (!Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude))) {
    return res.status(400).json({ message: 'Valid latitude and longitude are required' });
  }
  const bus = {
    busId: req.params.busId,
    busNumber: busNumber || req.params.busId,
    routeNumber: routeNumber || null,
    latitude: Number(latitude), longitude: Number(longitude),
    speed: Number(speed), heading: Number(heading),
    updatedAt: new Date().toISOString()
  };
  buses.set(req.params.busId, bus);
  io.emit('bus:locationUpdated', bus);
  res.status(202).json(bus);
});

io.on('connection', socket => {
  socket.emit('buses:initial', [...buses.values()]);
  socket.on('subscribe:route', routeNumber => socket.join(`route:${routeNumber}`));
  socket.on('unsubscribe:route', routeNumber => socket.leave(`route:${routeNumber}`));
});

server.listen(PORT, () => console.log(`NavioBus backend running at http://localhost:${PORT}`));

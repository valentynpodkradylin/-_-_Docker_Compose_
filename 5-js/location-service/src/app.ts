import express, { type ErrorRequestHandler } from 'express';
import {
  fetchLocation, nearByLocations, persistLocation,
  type Location, type RedisClient,
} from './location-service.js';

function validCoordinates(longitude: unknown, latitude: unknown): boolean {
  return typeof longitude === 'number' && Number.isFinite(longitude) && Math.abs(longitude) <= 180 &&
    typeof latitude === 'number' && Number.isFinite(latitude) && Math.abs(latitude) <= 85.05112878;
}

function isLocation(value: unknown): value is Location {
  if (typeof value !== 'object' || value === null) return false;
  const location = value as Record<string, unknown>;
  return typeof location.id === 'string' && location.id.trim() !== '' &&
    typeof location.name === 'string' && typeof location.description === 'string' &&
    validCoordinates(location.longitude, location.latitude);
}

export function createApp(client: RedisClient) {
  const app = express();
  app.use(express.json());
  app.get('/ping', (_req, res) => { res.type('text').send('pong'); });

  app.post('/location', async (req, res) => {
    const location: unknown = req.body;
    if (!isLocation(location)) {
      res.status(400).json({ created: false, message: 'Invalid location' });
      return;
    }
    await persistLocation(client, location);
    res.status(201).json({ location, created: true, message: 'Location Created Successfully' });
  });

  app.get('/location/nearby', async (req, res) => {
    for (const field of ['longitude', 'latitude', 'distance']) {
      const value = req.query[field];
      if (typeof value !== 'string' || value.trim() === '' || !Number.isFinite(Number(value))) {
        res.status(400).json({ field, message: 'Expected a finite number' });
        return;
      }
    }
    const longitude = Number(req.query.longitude);
    const latitude = Number(req.query.latitude);
    const distance = Number(req.query.distance);
    const unit = req.query.unit ?? 'km';
    if (!validCoordinates(longitude, latitude) || distance <= 0 ||
        (unit !== 'm' && unit !== 'km' && unit !== 'mi' && unit !== 'ft')) {
      res.status(400).json({ message: 'Invalid coordinates, distance or unit' });
      return;
    }
    const locations = await nearByLocations(client, longitude, latitude, unit, distance);
    res.json({ locations });
  });

  app.get('/location/:id', async (req, res) => {
    const id = req.params.id;
    const location = await fetchLocation(client, id);
    if (location === null) {
      res.status(404).json({ id, message: 'not found' });
      return;
    }
    res.json({ location });
  });

  const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
    const status = typeof err.status === 'number' && err.status >= 400 && err.status < 500
      ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ message: status === 500 ? 'Internal server error' : 'Invalid request' });
  };
  app.use(handleError);
  return app;
}

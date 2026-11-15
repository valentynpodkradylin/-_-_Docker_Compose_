import type { RedisClientType } from 'redis';

export type RedisClient = RedisClientType;
export type DistanceUnit = 'm' | 'km' | 'mi' | 'ft';

export interface Location {
  id: string;
  name: string;
  description: string;
  longitude: number;
  latitude: number;
}

export interface LocationNearMe {
  location: Location;
  distance: number;
}

export async function persistLocation(client: RedisClient, location: Location): Promise<void> {
  // shortcut: Hash and GEO writes are separate, use an atomic operation if partial writes must be prevented.
  await client.hSet(`location:${location.id}`, {
    Id: location.id,
    Name: location.name,
    Description: location.description,
    Longitude: String(location.longitude),
    Latitude: String(location.latitude),
  });
  await client.geoAdd('locations', {
    longitude: location.longitude,
    latitude: location.latitude,
    member: location.id,
  });
}

export async function fetchLocation(client: RedisClient, id: string): Promise<Location | null> {
  const data = await client.hGetAll(`location:${id}`);
  if (Object.keys(data).length === 0) return null;
  const longitude = Number(data.Longitude);
  const latitude = Number(data.Latitude);
  if (data.Id === undefined || data.Name === undefined || data.Description === undefined ||
      data.Longitude === undefined || data.Latitude === undefined ||
      !Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    throw new Error(`Invalid stored location: ${id}`);
  }
  return { id: data.Id, name: data.Name, description: data.Description, longitude, latitude };
}

export async function nearByLocations(
  client: RedisClient, longitude: number, latitude: number, unit: DistanceUnit, distance: number,
): Promise<LocationNearMe[]> {
  const matches = await client.geoSearchWith(
    'locations', { longitude, latitude }, { radius: distance, unit }, ['WITHDIST'], { SORT: 'ASC' },
  );
  const locations: LocationNearMe[] = [];
  for (const match of matches) {
    const location = await fetchLocation(client, match.member);
    if (location === null) throw new Error(`Missing location Hash: ${match.member}`);
    locations.push({ location, distance: Number(match.distance) });
  }
  return locations;
}

import { computeSafetyScore } from '../safetyScore';
import { Route, WeatherState } from '../mockData';

describe('computeSafetyScore', () => {
  const mockRoute: Route = {
    routeId: 'r1',
    polyline: [[-74.006, 40.7128], [-74.005, 40.713]],
    base_time_min: 40,
    distance_km: 18,
    segments: ['s1', 's2'],
  };

  const clearWeather: WeatherState = {
    condition: 'clear',
    intensity: 0,
    startsAt: Date.now() / 1000,
    endsAt: Date.now() / 1000 + 3600,
  };

  test('calculates base score correctly', () => {
    const result = computeSafetyScore(
      mockRoute,
      clearWeather,
      { vehicleType: 'car', timeOfDay: 'day' }
    );

    expect(result.base_score).toBeGreaterThan(0);
    expect(result.base_score).toBeLessThanOrEqual(100);
  });

  test('storm layer applies a weather penalty when no live weather is given', () => {
    const rainWeather: WeatherState = {
      condition: 'rain',
      intensity: 0.7,
      startsAt: Date.now() / 1000,
      endsAt: Date.now() / 1000 + 3600,
    };

    const result = computeSafetyScore(
      mockRoute,
      rainWeather,
      { vehicleType: 'car', timeOfDay: 'day' },
      { storm: true }
    );

    expect(result.weather_penalty).toBeGreaterThan(0);
    expect(result.final_safety_score).toBeLessThan(result.base_score);
  });

  test('darkness layer applies a penalty at night', () => {
    const dayResult = computeSafetyScore(
      mockRoute,
      clearWeather,
      { vehicleType: 'car', timeOfDay: 'day' },
      { darkness: true }
    );

    const nightResult = computeSafetyScore(
      mockRoute,
      clearWeather,
      { vehicleType: 'car', timeOfDay: 'night' },
      { darkness: true }
    );

    expect(nightResult.darkness_penalty).toBeGreaterThan(0);
    expect(nightResult.final_safety_score).toBeLessThan(dayResult.final_safety_score);
  });

  test('darkness layer has no effect during the day', () => {
    const result = computeSafetyScore(
      mockRoute,
      clearWeather,
      { vehicleType: 'pedestrian', timeOfDay: 'day' },
      { darkness: true }
    );

    expect(result.darkness_penalty).toBe(0);
  });

  test('simulated crowd value stays in its -5..+10 range without a crowd spike', () => {
    const result = computeSafetyScore(
      mockRoute,
      clearWeather,
      { vehicleType: 'car', timeOfDay: 'day' }
    );

    expect(result.crowd_penalty).toBeGreaterThanOrEqual(-5);
    expect(result.crowd_penalty).toBeLessThanOrEqual(10);
  });

  test('crowd spike applies a distance-based penalty', () => {
    const long = computeSafetyScore(
      mockRoute, // 18 km
      clearWeather,
      { vehicleType: 'car', timeOfDay: 'day' },
      { crowdSpike: true }
    );
    const short = computeSafetyScore(
      { ...mockRoute, distance_km: 5 },
      clearWeather,
      { vehicleType: 'car', timeOfDay: 'day' },
      { crowdSpike: true }
    );

    expect(long.crowd_penalty).toBe(20);
    expect(short.crowd_penalty).toBe(10);
  });

  test('final score is clamped between 0 and 100', () => {
    const stormWeather: WeatherState = {
      condition: 'storm',
      intensity: 1.0,
      startsAt: Date.now() / 1000,
      endsAt: Date.now() / 1000 + 3600,
    };

    const result = computeSafetyScore(
      mockRoute,
      stormWeather,
      { vehicleType: 'pedestrian', timeOfDay: 'night' }
    );

    expect(result.final_safety_score).toBeGreaterThanOrEqual(0);
    expect(result.final_safety_score).toBeLessThanOrEqual(100);
  });
});




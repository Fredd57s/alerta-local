import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { AlertFeed, Forecast, Place } from '@alerta/contracts';
import { getAlerts, getForecast, getPlaces } from './api';
import { readLocal, saveLocal } from './storage';
import { cuenca, placeKey, simulatedForecast } from './weather';

interface WeatherState {
  forecast: Forecast | null;
  status: 'loading' | 'live' | 'saved' | 'failed';
}

const loading: WeatherState = { forecast: null, status: 'loading' };

function useLocalData() {
  const [places, setPlaces] = useState<Place[]>([cuenca]);
  const [selected, setSelected] = useState(cuenca);
  const [favorites, setFavorites] = useState<Place[]>([]);
  const [simulation, setSimulation] = useState(false);
  const [revision, setRevision] = useState(0);
  const [weather, setWeather] = useState<WeatherState>(loading);
  const [feed, setFeed] = useState<AlertFeed | null>(null);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(Date.now());
  const place = simulation ? cuenca : selected;

  useEffect(() => {
    let active = true;
    Promise.all([readLocal<Place>('place'), readLocal<Place[]>('favorites'), readLocal<Place[]>('catalog')])
      .then(([last, saved, catalog]) => {
        if (!active) return;
        if (last) setSelected(last);
        if (saved) setFavorites(saved);
        if (catalog) setPlaces(catalog);
        setReady(true);
      });
    const timer = setInterval(() => setNow(Date.now()), 30000);
    const refresh = () => { setNow(Date.now()); setRevision(value => value + 1); };
    const polling = setInterval(refresh, 600000);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => {
      active = false;
      clearInterval(timer);
      clearInterval(polling);
      listener.remove();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    getPlaces().then(list => {
      if (active && list.length) { setPlaces(list); void saveLocal('catalog', list); }
    }).catch(() => {});
    return () => { active = false; };
  }, [ready, revision]);

  useEffect(() => {
    if (!ready || simulation) return;
    let active = true;
    const key = 'forecast:' + placeKey(place);
    getForecast(place).then(forecast => {
      if (!active) return;
      setWeather({ forecast, status: 'live' });
      if (place.canton) void saveLocal(key, forecast);
    }).catch(async () => {
      const forecast = place.canton ? await readLocal<Forecast>(key) : null;
      if (active) setWeather({ forecast, status: forecast ? 'saved' : 'failed' });
    });
    if (place.canton) {
      getAlerts(place.canton).then(data => { if (active) setFeed(data); })
        .catch(() => { if (active) setFeed({ status: 'unavailable', bulletins: [] }); });
    }
    return () => { active = false; };
  }, [place, ready, revision, simulation]);

  function refresh() {
    setNow(Date.now());
    setWeather(loading);
    setFeed(null);
    setRevision(value => value + 1);
  }

  function choosePlace(next: Place) {
    setSimulation(false);
    setSelected(next);
    // GPS is used once. Persist only explicit catalog selections.
    if (next.canton) void saveLocal('place', next);
    refresh();
  }

  function toggleFavorite(next: Place) {
    if (!next.canton) return;
    const list = favorites.some(item => item.canton === next.canton)
      ? favorites.filter(item => item.canton !== next.canton) : [...favorites, next];
    setFavorites(list);
    void saveLocal('favorites', list);
  }

  function toggleSimulation() {
    refresh();
    setSimulation(value => !value);
  }

  const bulletins = (feed?.bulletins || []).filter(item =>
    Date.parse(item.startsAt) <= now && Date.parse(item.endsAt) > now);
  const current = weather.forecast;
  const expired = current && now - current.fetchedAt >= 3600000;
  return {
    ready, place, places, favorites, choosePlace, toggleFavorite, refresh,
    simulation, toggleSimulation, feed, bulletins, now,
    forecast: simulation ? simulatedForecast() : current,
    status: expired ? 'saved' as const : weather.status,
  };
}

const DataContext = createContext<ReturnType<typeof useLocalData> | null>(null);

export function DataProvider({ children }: React.PropsWithChildren) {
  return <DataContext.Provider value={useLocalData()}>{children}</DataContext.Provider>;
}

export function useData() {
  const data = useContext(DataContext);
  if (!data) throw new Error('Missing DataProvider');
  return data;
}

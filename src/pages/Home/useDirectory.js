import { useEffect, useState } from 'react';
import usePlaces from '../../hooks/usePlaces';
import { getPublicMakers } from '../../utilities/makerApi';

// The home shelf and autocomplete share one snapshot of published makers.
export function useDirectory() {
  const { places, loading: placesLoading, error: placesError, retry: reloadPlaces } = usePlaces();
  const [makers, setMakers] = useState([]);
  const [makersLoading, setLoading] = useState(true);
  const [makersError, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getPublicMakers().then(list => {
      if (active) setMakers(list);
    }).catch(() => {
      if (active) setError('We couldn’t load makers. Please try again.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return {
    places, makers, makersLoading, placesError, makersError,
    loading: placesLoading || makersLoading,
    error: [placesError, makersError].filter(Boolean).join(' '),
    retry() { reloadPlaces(); setAttempt(n => n + 1); },
  };
}

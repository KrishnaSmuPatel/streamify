import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';

const STORAGE_KEY = 'jollify_acquisition_source';

export type AcquisitionSource = 'organic' | 'paid';

/**
 * Detects whether this install came from an ad campaign or organic Play Store.
 *
 * Detection order:
 *  1. AsyncStorage — already determined on a previous launch (persists forever)
 *  2. Initial deep-link URL — ad networks append utm_source / gclid / fbclid
 *  3. Default → 'organic'
 *
 * Production upgrade path:
 *  Install `react-native-play-install-referrer` and read
 *  InstallReferrer.getInstallReferrerInfo() before the Linking check.
 *  The stored value will take over from the second launch onward, so swapping
 *  the detection method is a one-line change.
 */
export function useAcquisitionSource() {
  const [source, setSource] = useState<AcquisitionSource>('organic');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      // ── 1. Already stored ───────────────────────────────────
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored === 'paid' || stored === 'organic') {
        setSource(stored as AcquisitionSource);
        setLoaded(true);
        return;
      }

      // ── 2. Deep-link URL params ─────────────────────────────
      try {
        const url = await Linking.getInitialURL();
        if (url) {
          const { queryParams } = Linking.parse(url);
          const hasCampaignParam = !!(
            queryParams?.utm_source   ||
            queryParams?.utm_campaign ||
            queryParams?.utm_medium   ||
            queryParams?.gclid        ||  // Google Ads click ID
            queryParams?.fbclid       ||  // Meta Ads click ID
            queryParams?.ttclid           // TikTok click ID
          );
          const detected: AcquisitionSource = hasCampaignParam ? 'paid' : 'organic';
          await AsyncStorage.setItem(STORAGE_KEY, detected);
          setSource(detected);
          setLoaded(true);
          return;
        }
      } catch {
        // Linking unavailable — fall through to default
      }

      // ── 3. Default ──────────────────────────────────────────
      await AsyncStorage.setItem(STORAGE_KEY, 'organic');
      setSource('organic');
      setLoaded(true);
    })();
  }, []);

  /** Force a specific source — useful during dev/QA testing */
  const overrideSource = async (newSource: AcquisitionSource) => {
    await AsyncStorage.setItem(STORAGE_KEY, newSource);
    setSource(newSource);
  };

  return {
    source,
    loaded,
    isAdDriven: source === 'paid',
    isOrganic: source === 'organic',
    overrideSource, // call from a dev-only settings screen to test both flows
  };
}

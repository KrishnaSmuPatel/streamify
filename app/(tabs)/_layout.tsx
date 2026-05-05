import { Alert } from 'react-native';
import { Tabs } from 'expo-router';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Colors, Radius } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { useAcquisitionSource } from '../../hooks/useAcquisitionSource';
import { useUsageTimer } from '../../hooks/useUsageTimer';
import PaywallModal from '../../components/PaywallModal';

type TabIconProps = {
  icon: string;
  label: string;
  focused: boolean;
};

function TabIcon({ icon, label, focused }: TabIconProps) {
  return (
    <View style={styles.tabItem}>
      <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
        <Text style={styles.icon}>{icon}</Text>
      </View>
      <Text style={[styles.label, focused && styles.labelActive]}>{label}</Text>
    </View>
  );
}

export default function TabsLayout() {
  const { profile, refreshProfile } = useAuth();

  const isPaidUser = profile?.plan !== 'free' && profile?.plan != null;

  // Acquisition source: determines if Channels tab is visible to free users
  const { isAdDriven, loaded: sourceLoaded } = useAcquisitionSource();

  // Usage timer: triggers paywall after 30 min of free usage
  const { showPaywall, minutesUsed, dismissPaywall } = useUsageTimer(isPaidUser);

  // Channels tab visible if: user came from an ad OR they are on a paid plan
  const showChannelsTab = isAdDriven || isPaidUser;

  // ── Paywall handlers ───────────────────────────────────────
  const handleUpgrade = (planId: 'standard' | 'premium') => {
    /**
     * TODO: Replace this Alert with Google Play Billing.
     *
     * Integration steps (when ready):
     *  1. npm install react-native-iap
     *  2. Configure product IDs in Google Play Console
     *  3. Call RNIap.requestPurchase(productId) here
     *  4. On successful purchase → call supabase RPC to update profile.plan
     *  5. Call refreshProfile() to re-read the plan and dismiss the paywall
     *
     * Product IDs to set up in Play Console:
     *   standard → 'jollify_standard_monthly'
     *   premium  → 'jollify_premium_monthly'
     */
    Alert.alert(
      'Upgrade coming soon 🚀',
      `${planId === 'standard' ? 'Standard ($4.99/mo)' : 'Premium ($12.99/mo)'} billing via Google Play is being set up. Check back soon!`,
      [{ text: 'OK', onPress: dismissPaywall }]
    );
  };

  const handleContinueFree = () => {
    // User chose Basic — dismiss paywall, allow limited use
    // Timer will show the paywall again next session
    dismissPaywall();
  };

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: styles.tabBar,
          tabBarShowLabel: false,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon="🏠" label="Home" focused={focused} />
            ),
          }}
        />

        <Tabs.Screen
          name="files"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon="📂" label="Files" focused={focused} />
            ),
          }}
        />

        {/* Channels: hidden from organic free users */}
        <Tabs.Screen
          name="channels"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon="📡" label="Channels" focused={focused} />
            ),
            // Hide the tab button for organic free users
            // The route still exists — they just can't navigate to it via the tab bar
            tabBarButton: showChannelsTab ? undefined : () => null,
          }}
        />

        <Tabs.Screen
          name="profile"
          options={{
            tabBarIcon: ({ focused }) => (
              <TabIcon icon="👤" label="Profile" focused={focused} />
            ),
          }}
        />
      </Tabs>

      {/* Paywall — shown after 30 min of cumulative free usage */}
      <PaywallModal
        visible={showPaywall}
        minutesUsed={minutesUsed}
        onUpgrade={handleUpgrade}
        onContinueFree={handleContinueFree}
      />
    </>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.surface,
    borderTopWidth: 0.5,
    borderTopColor: Colors.border,
    height: Platform.OS === 'ios' ? 84 : 64,
    paddingBottom: Platform.OS === 'ios' ? 24 : 8,
    paddingTop: 8,
  },
  tabItem: { alignItems: 'center', gap: 3 },
  iconWrap: {
    width: 44, height: 32,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: 'rgba(0,212,170,0.12)' },
  icon: { fontSize: 20 },
  label: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  labelActive: { color: Colors.accent },
});

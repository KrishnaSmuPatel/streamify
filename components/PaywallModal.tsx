import {
  Modal, View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Platform, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../constants/theme';

const { height: SCREEN_H } = Dimensions.get('window');

type Plan = {
  id: 'free' | 'standard' | 'premium';
  name: string;
  price: string;
  priceSub: string;
  storage: string;
  features: string[];
  cta: string;
  accentColor: string;
  highlight: boolean;
};

const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Basic',
    price: 'Free',
    priceSub: 'forever',
    storage: '5 GB',
    features: [
      '5 GB cloud storage',
      'Upload & download files',
      'Basic file management',
    ],
    cta: 'Continue for free',
    accentColor: Colors.textSecondary,
    highlight: false,
  },
  {
    id: 'standard',
    name: 'Standard',
    price: '$4.99',
    priceSub: 'per month',
    storage: '50 GB',
    features: [
      '50 GB cloud storage',
      'Full channels access',
      'Public & private channels',
      'Post & share content',
    ],
    cta: 'Get Standard',
    accentColor: Colors.accent,
    highlight: true,
  },
  {
    id: 'premium',
    name: 'Premium',
    price: '$12.99',
    priceSub: 'per month',
    storage: '200 GB',
    features: [
      '200 GB cloud storage',
      'Everything in Standard',
      'Priority content approval',
      'Early access features',
    ],
    cta: 'Get Premium',
    accentColor: Colors.purple,
    highlight: false,
  },
];

type Props = {
  visible: boolean;
  minutesUsed?: number;
  /** Called when user picks a paid plan — wire up Google Play Billing here */
  onUpgrade: (planId: 'standard' | 'premium') => void;
  /** Called when user chooses to continue with free/basic tier */
  onContinueFree: () => void;
};

export default function PaywallModal({ visible, minutesUsed = 30, onUpgrade, onContinueFree }: Props) {
  const insets = useSafeAreaInsets();

  const handlePlanSelect = (plan: Plan) => {
    if (plan.id === 'free') {
      onContinueFree();
      return;
    }
    onUpgrade(plan.id);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        {/* Sheet */}
        <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.lg }]}>
          {/* Handle */}
          <View style={styles.handle} />

          {/* Hero */}
          <View style={styles.hero}>
            <View style={styles.heroIcon}>
              <Text style={{ fontSize: 36 }}>☁️</Text>
            </View>
            <Text style={styles.heroTitle}>
              You've used your <Text style={{ color: Colors.accent }}>free 30 min</Text>
            </Text>
            <Text style={styles.heroSub}>
              Choose a plan to keep going. Upgrade anytime, cancel anytime.
            </Text>
          </View>

          {/* Plan cards */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.planRow}
            snapToInterval={260}
            decelerationRate="fast"
          >
            {PLANS.map(plan => (
              <View
                key={plan.id}
                style={[
                  styles.planCard,
                  plan.highlight && {
                    borderColor: plan.accentColor,
                    borderWidth: 1.5,
                  },
                ]}
              >
                {plan.highlight && (
                  <View style={[styles.popularBadge, { backgroundColor: plan.accentColor + '22', borderColor: plan.accentColor + '55' }]}>
                    <Text style={[styles.popularText, { color: plan.accentColor }]}>Most Popular</Text>
                  </View>
                )}

                <Text style={[styles.planName, { color: plan.accentColor }]}>{plan.name}</Text>

                <View style={styles.priceRow}>
                  <Text style={styles.planPrice}>{plan.price}</Text>
                  <Text style={styles.planPriceSub}>/{plan.priceSub}</Text>
                </View>

                <View style={[styles.storagePill, { backgroundColor: plan.accentColor + '18', borderColor: plan.accentColor + '44' }]}>
                  <Text style={[styles.storageText, { color: plan.accentColor }]}>
                    {plan.storage} storage
                  </Text>
                </View>

                <View style={styles.featureList}>
                  {plan.features.map(f => (
                    <View key={f} style={styles.featureRow}>
                      <Text style={[styles.featureCheck, { color: plan.accentColor }]}>✓</Text>
                      <Text style={styles.featureText}>{f}</Text>
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  style={[
                    styles.planCta,
                    plan.id === 'free'
                      ? styles.planCtaGhost
                      : { backgroundColor: plan.accentColor },
                  ]}
                  onPress={() => handlePlanSelect(plan)}
                  activeOpacity={0.8}
                >
                  <Text style={[
                    styles.planCtaText,
                    plan.id === 'free' && { color: Colors.textSecondary },
                  ]}>
                    {plan.cta}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>

          {/* Scroll hint */}
          <Text style={styles.scrollHint}>← scroll to see all plans →</Text>

          {/* Legal */}
          <Text style={styles.legal}>
            Billed monthly via Google Play. Cancel anytime from Play Store settings.
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 0.5,
    borderColor: Colors.border,
    maxHeight: SCREEN_H * 0.88,
  },
  handle: {
    width: 36, height: 4,
    backgroundColor: Colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12, marginBottom: 4,
  },

  // Hero
  hero: { alignItems: 'center', paddingHorizontal: Spacing.xl, paddingVertical: Spacing.lg },
  heroIcon: {
    width: 68, height: 68,
    borderRadius: 20,
    backgroundColor: Colors.card,
    borderWidth: 0.5, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  heroTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.extrabold,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    lineHeight: 26,
  },
  heroSub: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    fontWeight: FontWeight.semibold,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Plans
  planRow: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  planCard: {
    width: 240,
    backgroundColor: Colors.card,
    borderRadius: Radius.xl,
    borderWidth: 0.5,
    borderColor: Colors.border,
    padding: Spacing.lg,
  },
  popularBadge: {
    alignSelf: 'flex-start',
    borderRadius: Radius.full,
    borderWidth: 0.5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    marginBottom: Spacing.sm,
  },
  popularText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.extrabold,
    letterSpacing: 0.5,
  },
  planName: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.extrabold,
    marginBottom: Spacing.xs,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginBottom: Spacing.sm,
  },
  planPrice: {
    fontSize: FontSize.xxxl,
    fontWeight: FontWeight.extrabold,
    color: Colors.text,
  },
  planPriceSub: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    fontWeight: FontWeight.semibold,
  },
  storagePill: {
    alignSelf: 'flex-start',
    borderRadius: Radius.full,
    borderWidth: 0.5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 3,
    marginBottom: Spacing.md,
  },
  storageText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.extrabold,
    letterSpacing: 0.3,
  },
  featureList: { gap: 8, marginBottom: Spacing.lg },
  featureRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  featureCheck: { fontSize: FontSize.md, fontWeight: FontWeight.extrabold, lineHeight: 20 },
  featureText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    fontWeight: FontWeight.semibold,
    lineHeight: 20,
  },
  planCta: {
    borderRadius: Radius.md,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 'auto',
  },
  planCtaGhost: {
    backgroundColor: 'transparent',
    borderWidth: 0.5,
    borderColor: Colors.border,
  },
  planCtaText: {
    color: '#000',
    fontSize: FontSize.md,
    fontWeight: FontWeight.extrabold,
  },

  // Footer
  scrollHint: {
    textAlign: 'center',
    fontSize: FontSize.xs,
    color: Colors.textMuted,
    fontWeight: FontWeight.semibold,
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  legal: {
    textAlign: 'center',
    fontSize: FontSize.xs,
    color: Colors.textMuted,
    fontWeight: FontWeight.semibold,
    paddingHorizontal: Spacing.xl,
    lineHeight: 17,
  },
});

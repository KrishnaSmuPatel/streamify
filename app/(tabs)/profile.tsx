import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, Switch, Linking, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../../hooks/useAuth';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../../constants/theme';
import { formatBytes } from '../../lib/storage';

export default function ProfileScreen() {
  const { profile, user, signOut } = useAuth();
  const router = useRouter();
  const [autoBackup, setAutoBackup] = useState(true);
  const [wifiOnly, setWifiOnly] = useState(false);
  const [notifications, setNotifications] = useState(true);

  const storagePercent = profile
    ? Math.min((profile.storage_used / profile.storage_limit) * 100, 100)
    : 0;

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : '??';

  const planColors: Record<string, string> = {
    free: Colors.textSecondary,
    pro: Colors.accent,
    enterprise: Colors.purple,
  };

  const handleSignOut = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);
  };

  const handleUpgrade = () => {
    Alert.alert('Upgrade Plan', 'Choose your storage plan:', [
      { text: 'Pro — 100 GB ($4.99/mo)', onPress: () => Alert.alert('Coming soon', 'Subscription via Google Play Billing coming soon.') },
      { text: 'Enterprise — 1 TB ($14.99/mo)', onPress: () => Alert.alert('Coming soon') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleDMCA = () => {
    Linking.openURL('mailto:dmca@jollifycloud.com?subject=DMCA%20Takedown%20Request');
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account, all files, and channels. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever', style: 'destructive',
          onPress: () => Alert.alert('Submit a request', 'Please email support@jollifycloud.com to request account deletion.'),
        },
      ]
    );
  };

  const SettingsRow = ({
    icon, iconBg, label, value, onPress, danger = false,
    toggle, toggleValue, onToggle,
  }: {
    icon: string; iconBg: string; label: string;
    value?: string; onPress?: () => void; danger?: boolean;
    toggle?: boolean; toggleValue?: boolean; onToggle?: (v: boolean) => void;
  }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress && !toggle}
    >
      <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
        <Text style={{ fontSize: 16 }}>{icon}</Text>
      </View>
      <Text style={[styles.rowLabel, danger && { color: Colors.danger }]}>{label}</Text>
      {toggle ? (
        <Switch
          value={toggleValue}
          onValueChange={onToggle}
          trackColor={{ false: Colors.surface, true: Colors.accentDim }}
          thumbColor={toggleValue ? Colors.accent : Colors.textMuted}
        />
      ) : (
        <View style={styles.rowRight}>
          {value ? <Text style={styles.rowValue}>{value}</Text> : null}
          {onPress ? <Text style={styles.chevron}>›</Text> : null}
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Pro<Text style={{ color: Colors.accent }}>file</Text></Text>
          <TouchableOpacity style={styles.iconBtn}>
            <Text style={{ fontSize: 18 }}>⚙️</Text>
          </TouchableOpacity>
        </View>

        {/* Profile Hero */}
        <View style={styles.hero}>
          <View style={styles.avatarLg}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.heroName}>{profile?.full_name ?? 'User'}</Text>
          <Text style={styles.heroEmail}>{user?.email ?? ''}</Text>
          <TouchableOpacity
            style={[styles.planBadge, { borderColor: (planColors[profile?.plan ?? 'free'] ?? Colors.textSecondary) + '44' }]}
            onPress={handleUpgrade}
          >
            <Text style={[styles.planText, { color: planColors[profile?.plan ?? 'free'] }]}>
              ✦ {(profile?.plan ?? 'free').toUpperCase()} PLAN
            </Text>
            {profile?.plan === 'free' && (
              <Text style={styles.upgradeText}> · Upgrade</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Admin Panel — only shown to admins */}
        {(profile as any)?.is_admin && (
          <>
            <Text style={styles.sectionLabel}>ADMIN</Text>
            <View style={styles.group}>
              <SettingsRow
                icon="🛡️"
                iconBg="rgba(248,81,73,0.12)"
                label="Admin Panel"
                value="Review queue"
                onPress={() => router.push('/admin')}
              />
            </View>
          </>
        )}

        {/* Storage Meter */}
        <View style={styles.storageCard}>
          <View style={styles.storageTop}>
            <Text style={styles.storageTitle}>Storage Used</Text>
            <Text style={styles.storagePct}>{storagePercent.toFixed(1)}%</Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${storagePercent}%` }]} />
          </View>
          <View style={styles.storageBottom}>
            <Text style={styles.storageMeta}>
              {formatBytes(profile?.storage_used ?? 0)} used of {formatBytes(profile?.storage_limit ?? 15 * 1024 * 1024 * 1024)}
            </Text>
            {profile?.plan === 'free' && (
              <TouchableOpacity onPress={handleUpgrade}>
                <Text style={styles.getMore}>Get more ›</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Backup Settings */}
        <Text style={styles.sectionLabel}>BACKUP & SYNC</Text>
        <View style={styles.group}>
          <SettingsRow icon="🔄" iconBg={Colors.accentDim} label="Auto Backup"
            toggle toggleValue={autoBackup} onToggle={setAutoBackup} />
          <SettingsRow icon="📶" iconBg={Colors.blueDim} label="Wi-Fi Only Uploads"
            toggle toggleValue={wifiOnly} onToggle={setWifiOnly} />
          <SettingsRow icon="🔔" iconBg="rgba(227,179,65,0.12)" label="Notifications"
            toggle toggleValue={notifications} onToggle={setNotifications} />
        </View>

        {/* Account Settings */}
        <Text style={styles.sectionLabel}>ACCOUNT</Text>
        <View style={styles.group}>
          <SettingsRow icon="📦" iconBg={Colors.accentDim} label="Storage Plan"
            value={formatBytes(profile?.storage_limit ?? 15 * 1024 * 1024 * 1024)}
            onPress={handleUpgrade} />
          <SettingsRow icon="📡" iconBg={Colors.purpleDim} label="My Channels" value="Manage" onPress={() => router.push('/(tabs)/channels')} />
          <SettingsRow icon="🔒" iconBg={Colors.blueDim} label="Privacy & Security" onPress={() => {}} />
          <SettingsRow icon="🎨" iconBg="rgba(163,113,247,0.12)" label="App Appearance" value="Dark" onPress={() => {}} />
        </View>

        {/* Support & Legal */}
        <Text style={styles.sectionLabel}>SUPPORT & LEGAL</Text>
        <View style={styles.group}>
          <SettingsRow icon="🛡️" iconBg={Colors.dangerDim} label="DMCA Takedown" onPress={handleDMCA} />
          <SettingsRow icon="📋" iconBg="rgba(139,148,158,0.12)" label="Terms of Service" onPress={() => Linking.openURL('https://jollifycloud.com/terms')} />
          <SettingsRow icon="🔐" iconBg="rgba(139,148,158,0.12)" label="Privacy Policy" onPress={() => Linking.openURL('https://jollifycloud.com/privacy')} />
          <SettingsRow icon="⭐" iconBg="rgba(227,179,65,0.12)" label="Rate Jollify" onPress={() => {
            const url = Platform.OS === 'android'
              ? 'market://details?id=com.jollifycloud.app'
              : 'itms-apps://itunes.apple.com/app/id000000000';
            Linking.openURL(url);
          }} />
          <SettingsRow icon="ℹ️" iconBg="rgba(139,148,158,0.12)" label="App Version" value="6.0.0" />
        </View>

        {/* Danger Zone */}
        <Text style={styles.sectionLabel}>DANGER ZONE</Text>
        <View style={styles.group}>
          <SettingsRow icon="🚪" iconBg={Colors.dangerDim} label="Sign Out" onPress={handleSignOut} danger />
          <SettingsRow icon="🗑️" iconBg={Colors.dangerDim} label="Delete Account" onPress={handleDeleteAccount} danger />
        </View>

        <Text style={styles.footer}>Jollify Cloud Space · v6.0.0{'\n'}© 2026 Jollify Cloud Space. All rights reserved.</Text>
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  scroll: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.sm },
  title: { fontSize: FontSize.xxl, fontWeight: FontWeight.extrabold, color: Colors.text },
  iconBtn: { width: 38, height: 38, borderRadius: Radius.md, backgroundColor: Colors.card, borderWidth: 0.5, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', paddingVertical: Spacing.xl },
  avatarLg: { width: 76, height: 76, borderRadius: 999, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: Colors.bg, marginBottom: Spacing.md, ...Platform.select({ ios: { shadowColor: Colors.accent, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16 }, android: { elevation: 8 } }) },
  avatarText: { color: '#000', fontSize: FontSize.xxl, fontWeight: FontWeight.extrabold },
  heroName: { fontSize: FontSize.xl, fontWeight: FontWeight.extrabold, color: Colors.text, marginBottom: 4 },
  heroEmail: { fontSize: FontSize.md, color: Colors.textSecondary, fontWeight: FontWeight.semibold, marginBottom: Spacing.md },
  planBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.accentDim, borderRadius: Radius.full, borderWidth: 0.5, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs },
  planText: { fontSize: FontSize.sm, fontWeight: FontWeight.extrabold },
  upgradeText: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.bold },
  storageCard: { marginHorizontal: Spacing.lg, marginBottom: Spacing.lg, backgroundColor: Colors.card, borderRadius: Radius.xl, padding: Spacing.lg, borderWidth: 0.5, borderColor: Colors.border },
  storageTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.sm },
  storageTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text },
  storagePct: { fontSize: FontSize.base, fontWeight: FontWeight.extrabold, color: Colors.accent },
  barTrack: { height: 8, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: Radius.full, overflow: 'hidden', marginBottom: Spacing.sm },
  barFill: { height: '100%', borderRadius: Radius.full, backgroundColor: Colors.accent },
  storageBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  storageMeta: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semibold },
  getMore: { fontSize: FontSize.sm, color: Colors.accent, fontWeight: FontWeight.bold },
  sectionLabel: { fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: Colors.textMuted, letterSpacing: 0.8, paddingHorizontal: Spacing.lg, marginBottom: Spacing.xs, marginTop: Spacing.md },
  group: { marginHorizontal: Spacing.lg, marginBottom: Spacing.sm, backgroundColor: Colors.card, borderRadius: Radius.xl, borderWidth: 0.5, borderColor: Colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: 14, borderBottomWidth: 0.5, borderBottomColor: Colors.border },
  rowIcon: { width: 36, height: 36, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowValue: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semibold },
  chevron: { fontSize: 18, color: Colors.textMuted },
  footer: { textAlign: 'center', fontSize: FontSize.xs, color: Colors.textMuted, lineHeight: 18, paddingHorizontal: Spacing.lg, marginTop: Spacing.xl },
});

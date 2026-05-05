import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Animated, Image, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { useFiles } from '../../hooks/useFiles';
import { useAcquisitionSource } from '../../hooks/useAcquisitionSource';
import { useNotifications } from '../../hooks/useNotifications';
import { FeedService, FeedPost } from '../../lib/feed';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../../constants/theme';
import { formatBytes, formatTimeAgo, CATEGORY_ICONS, CATEGORY_DIM } from '../../lib/storage';

export default function HomeScreen() {
  const { profile, user, refreshProfile } = useAuth();
  const { files, activeTransfers, loadFiles, uploadImage, uploadDocument } = useFiles(user?.id);
  const { isAdDriven } = useAcquisitionSource();
  const { unreadCount } = useNotifications(user?.id);
  const router = useRouter();

  const [refreshing, setRefreshing] = useState(false);
  const [feedPosts, setFeedPosts] = useState<FeedPost[]>([]);
  const [adminPending, setAdminPending] = useState(0);
  const barAnim = useRef(new Animated.Value(0)).current;

  const isPaid = profile?.plan !== 'free' && profile?.plan != null;
  const isAdmin = (profile as any)?.is_admin === true;
  const showChannelFeed = isAdDriven || isPaid;

  const storagePercent = profile
    ? Math.min((profile.storage_used / profile.storage_limit) * 100, 100)
    : 0;

  const load = useCallback(async () => {
    if (!user?.id) return;
    await Promise.all([
      loadFiles(),
      refreshProfile(),
      showChannelFeed
        ? FeedService.getHomeFeed(user.id).then(setFeedPosts).catch(() => {})
        : Promise.resolve(),
      isAdmin
        ? FeedService.getAdminPendingCount().then(setAdminPending).catch(() => {})
        : Promise.resolve(),
    ]);
  }, [user?.id, showChannelFeed, isAdmin, loadFiles, refreshProfile]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    Animated.timing(barAnim, { toValue: storagePercent, duration: 1000, useNativeDriver: false }).start();
  }, [storagePercent, barAnim]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const barWidth = barAnim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
    : '??';

  const ChannelsLockedBanner = () => (
    <TouchableOpacity style={styles.lockedBanner} activeOpacity={0.8}
      onPress={() => Alert.alert('📡 Channels', 'Upgrade to Standard or Premium to unlock curated content channels.', [{ text: 'Later', style: 'cancel' }])}>
      <View style={styles.lockedIconWrap}><Text style={{ fontSize: 26 }}>📡</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.lockedTitle}>Channels are locked</Text>
        <Text style={styles.lockedSub}>Upgrade to follow curated content feeds</Text>
      </View>
      <View style={styles.lockedBadge}><Text style={styles.lockedBadgeText}>Upgrade ›</Text></View>
    </TouchableOpacity>
  );

  const FeedCard = ({ post }: { post: FeedPost }) => {
    const mediaUrl = post.media_url ? FeedService.getMediaUrl(post.media_url) : null;
    const authorInitials = post.author_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
    return (
      <TouchableOpacity style={styles.feedCard} activeOpacity={0.75}
        onPress={() => router.push({ pathname: '/(tabs)/channels/[id]', params: { id: post.channel_id } })}>
        <View style={styles.feedChannelRow}>
          <Text style={styles.feedChannelIcon}>📡</Text>
          <Text style={styles.feedChannelName}>{post.channel_name}</Text>
          <Text style={styles.feedTime}>{formatTimeAgo(post.created_at)}</Text>
        </View>
        <View style={styles.feedAuthorRow}>
          <View style={styles.feedAvatar}><Text style={styles.feedAvatarText}>{authorInitials}</Text></View>
          <Text style={styles.feedAuthorName}>{post.author_name}</Text>
        </View>
        {!!post.title && <Text style={styles.feedTitle}>{post.title}</Text>}
        {!!post.body && <Text style={styles.feedBody} numberOfLines={3}>{post.body}</Text>}
        {!!mediaUrl && <Image source={{ uri: mediaUrl }} style={styles.feedImage} resizeMode="cover" />}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}>

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Good day,</Text>
            <Text style={styles.appName}>Jol<Text style={{ color: Colors.accent }}>ify</Text> ☁</Text>
          </View>
          <View style={styles.headerRight}>
            {/* Admin badge */}
            {isAdmin && (
              <TouchableOpacity
                style={[styles.iconBtn, adminPending > 0 && { backgroundColor: Colors.dangerDim, borderColor: 'rgba(248,81,73,0.3)' }]}
                onPress={() => router.push('/admin')}
              >
                <Text style={{ fontSize: 16 }}>🛡️</Text>
                {adminPending > 0 && (
                  <View style={styles.badge}><Text style={styles.badgeText}>{adminPending}</Text></View>
                )}
              </TouchableOpacity>
            )}
            {/* Notification bell */}
            <TouchableOpacity style={styles.iconBtn} onPress={() => router.push('/notifications')}>
              <Text style={{ fontSize: 18 }}>🔔</Text>
              {unreadCount > 0 && (
                <View style={[styles.badge, { backgroundColor: Colors.accent }]}>
                  <Text style={[styles.badgeText, { color: '#000' }]}>{unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View>
          </View>
        </View>

        {/* Locked banner */}
        {!showChannelFeed && <ChannelsLockedBanner />}

        {/* Storage card */}
        <View style={styles.card}>
          <View style={styles.storageHeader}>
            <View>
              <Text style={styles.storageLabel}>CLOUD STORAGE</Text>
              <Text style={styles.storageUsed}>
                {formatBytes(profile?.storage_used ?? 0)}{' '}
                <Text style={styles.storageTotal}>/ {formatBytes(profile?.storage_limit ?? 15 * 1024 * 1024 * 1024)}</Text>
              </Text>
            </View>
            <View style={[styles.planBadge, { backgroundColor: Colors.accentDim, borderColor: Colors.accentBorder }]}>
              <Text style={{ color: Colors.accent, fontSize: FontSize.sm, fontWeight: FontWeight.bold }}>
                {(profile?.plan ?? 'free').toUpperCase()} ✦
              </Text>
            </View>
          </View>
          <View style={styles.barTrack}><Animated.View style={[styles.barFill, { width: barWidth }]} /></View>
          <View style={styles.breakdown}>
            {[{ label: 'Photos', color: Colors.accent }, { label: 'Videos', color: Colors.blue }, { label: 'Docs', color: Colors.purple }].map(({ label, color }) => (
              <View key={label} style={styles.breakdownItem}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <Text style={styles.breakdownText}>{label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Quick actions */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
        </View>
        <View style={styles.quickActions}>
          {[
            { icon: '📤', label: 'Upload', bg: Colors.accentDim, onPress: () => uploadImage() },
            { icon: '📸', label: 'Photos', bg: Colors.blueDim, onPress: () => uploadImage() },
            { icon: '📄', label: 'Docs', bg: 'rgba(163,113,247,0.12)', onPress: () => uploadDocument() },
            {
              icon: showChannelFeed ? '📡' : '🔒',
              label: 'Channels',
              bg: showChannelFeed ? 'rgba(0,212,170,0.08)' : 'rgba(139,148,158,0.10)',
              onPress: () => showChannelFeed
                ? router.push('/(tabs)/channels')
                : Alert.alert('Channels locked', 'Upgrade your plan to access channels.'),
            },
          ].map(({ icon, label, bg, onPress }) => (
            <TouchableOpacity key={label} style={styles.qaItem} onPress={onPress} activeOpacity={0.7}>
              <View style={[styles.qaIcon, { backgroundColor: bg }]}><Text style={{ fontSize: 22 }}>{icon}</Text></View>
              <Text style={styles.qaLabel}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Active transfers */}
        {activeTransfers.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Uploading</Text>
              <Text style={styles.sectionMeta}>{activeTransfers.length} active</Text>
            </View>
            <View style={styles.card}>
              {activeTransfers.map(transfer => (
                <View key={transfer.id} style={styles.transferItem}>
                  <View style={[styles.transferIcon, { backgroundColor: Colors.blueDim }]}><Text style={{ fontSize: 16 }}>📤</Text></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.transferName} numberOfLines={1}>{transfer.fileName}</Text>
                    <View style={styles.transferBarTrack}>
                      <View style={[styles.transferBarFill, { width: `${transfer.progress.percentage}%`, backgroundColor: transfer.status === 'completed' ? Colors.success : Colors.accent }]} />
                    </View>
                  </View>
                  <Text style={[styles.transferPct, { color: Colors.accent }]}>{transfer.progress.percentage}%</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Channel feed */}
        {showChannelFeed && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Channel Feed</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/channels')}>
                <Text style={styles.seeAll}>See all ›</Text>
              </TouchableOpacity>
            </View>
            {feedPosts.length === 0 ? (
              <TouchableOpacity style={styles.feedEmptyCard} onPress={() => router.push('/(tabs)/channels')} activeOpacity={0.8}>
                <Text style={{ fontSize: 36, marginBottom: Spacing.sm }}>📡</Text>
                <Text style={styles.feedEmptyTitle}>No posts yet</Text>
                <Text style={styles.feedEmptyDesc}>Join channels to see their content here.</Text>
                <View style={styles.feedEmptyBtn}><Text style={styles.feedEmptyBtnText}>Browse Channels →</Text></View>
              </TouchableOpacity>
            ) : feedPosts.map(post => <FeedCard key={post.id} post={post} />)}
          </>
        )}

        {/* Recent files */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Files</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/files')}>
            <Text style={styles.seeAll}>See all ›</Text>
          </TouchableOpacity>
        </View>
        {files.slice(0, 5).map(file => (
          <TouchableOpacity key={file.id} style={styles.fileRow} activeOpacity={0.7}>
            <View style={[styles.fileIcon, { backgroundColor: CATEGORY_DIM[file.category] ?? Colors.card }]}>
              <Text style={{ fontSize: 20 }}>{CATEGORY_ICONS[file.category] ?? '📦'}</Text>
            </View>
            <View style={styles.fileInfo}>
              <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
              <Text style={styles.fileMeta}>{formatBytes(file.size)} · {formatTimeAgo(file.created_at)}</Text>
            </View>
            <Text style={styles.moreDots}>⋯</Text>
          </TouchableOpacity>
        ))}
        {files.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 40, marginBottom: Spacing.md }}>☁️</Text>
            <Text style={styles.emptyTitle}>No files yet</Text>
            <Text style={styles.emptyDesc}>Upload your first file using the quick actions above.</Text>
          </View>
        )}
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  scroll: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.lg },
  greeting: { fontSize: FontSize.sm, color: Colors.textMuted, fontWeight: FontWeight.bold, marginBottom: 2 },
  appName: { fontSize: FontSize.xxl, fontWeight: FontWeight.extrabold, color: Colors.text, letterSpacing: -0.5 },
  headerRight: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  iconBtn: { width: 36, height: 36, borderRadius: 999, backgroundColor: Colors.card, borderWidth: 0.5, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: Colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { fontSize: 9, fontWeight: FontWeight.extrabold, color: '#fff' },
  avatar: { width: 36, height: 36, borderRadius: 999, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#000', fontSize: FontSize.md, fontWeight: FontWeight.extrabold },
  lockedBanner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginHorizontal: Spacing.lg, marginBottom: Spacing.lg, backgroundColor: Colors.purpleDim, borderRadius: Radius.xl, borderWidth: 0.5, borderColor: 'rgba(163,113,247,0.3)', padding: Spacing.lg },
  lockedIconWrap: { width: 48, height: 48, borderRadius: Radius.md, backgroundColor: 'rgba(163,113,247,0.15)', alignItems: 'center', justifyContent: 'center' },
  lockedTitle: { fontSize: FontSize.base, fontWeight: FontWeight.extrabold, color: Colors.purple, marginBottom: 3 },
  lockedSub: { fontSize: FontSize.sm, color: Colors.purple, fontWeight: FontWeight.semibold, opacity: 0.75 },
  lockedBadge: { backgroundColor: Colors.purple, borderRadius: Radius.md, paddingHorizontal: Spacing.sm, paddingVertical: 5 },
  lockedBadgeText: { fontSize: FontSize.xs, fontWeight: FontWeight.extrabold, color: '#fff' },
  card: { marginHorizontal: Spacing.lg, marginBottom: Spacing.lg, backgroundColor: Colors.card, borderRadius: Radius.xl, padding: Spacing.lg, borderWidth: 0.5, borderColor: Colors.border },
  storageHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.md },
  storageLabel: { fontSize: FontSize.xs, color: Colors.textMuted, fontWeight: FontWeight.bold, letterSpacing: 0.8, marginBottom: 4 },
  storageUsed: { fontSize: FontSize.xxxl, fontWeight: FontWeight.extrabold, color: Colors.text },
  storageTotal: { fontSize: FontSize.base, color: Colors.textSecondary, fontWeight: FontWeight.semibold },
  planBadge: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radius.full, borderWidth: 0.5 },
  barTrack: { height: 8, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: Radius.full, overflow: 'hidden', marginBottom: Spacing.sm },
  barFill: { height: '100%', borderRadius: Radius.full, backgroundColor: Colors.accent },
  breakdown: { flexDirection: 'row', gap: Spacing.lg },
  breakdownItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  breakdownText: { fontSize: FontSize.xs, color: Colors.textSecondary, fontWeight: FontWeight.bold },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.lg, marginBottom: Spacing.sm },
  sectionTitle: { fontSize: FontSize.base, fontWeight: FontWeight.extrabold, color: Colors.text },
  sectionMeta: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.bold },
  seeAll: { fontSize: FontSize.sm, color: Colors.accent, fontWeight: FontWeight.bold },
  quickActions: { flexDirection: 'row', paddingHorizontal: Spacing.lg, justifyContent: 'space-between', marginBottom: Spacing.lg },
  qaItem: { alignItems: 'center', gap: 6 },
  qaIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: Colors.border },
  qaLabel: { fontSize: FontSize.xs, color: Colors.textSecondary, fontWeight: FontWeight.bold },
  transferItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.md },
  transferIcon: { width: 36, height: 36, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  transferName: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: 6 },
  transferBarTrack: { height: 4, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 99, overflow: 'hidden' },
  transferBarFill: { height: '100%', borderRadius: 99 },
  transferPct: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, flexShrink: 0 },
  feedCard: { marginHorizontal: Spacing.lg, marginBottom: Spacing.md, backgroundColor: Colors.card, borderRadius: Radius.xl, padding: Spacing.lg, borderWidth: 0.5, borderColor: Colors.border },
  feedChannelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.sm },
  feedChannelIcon: { fontSize: 13 },
  feedChannelName: { flex: 1, fontSize: FontSize.sm, fontWeight: FontWeight.extrabold, color: Colors.accent },
  feedTime: { fontSize: FontSize.xs, color: Colors.textMuted, fontWeight: FontWeight.semibold },
  feedAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.sm },
  feedAvatar: { width: 28, height: 28, borderRadius: 999, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: Colors.border },
  feedAvatarText: { fontSize: FontSize.xs, fontWeight: FontWeight.extrabold, color: Colors.textSecondary },
  feedAuthorName: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.textSecondary },
  feedTitle: { fontSize: FontSize.base, fontWeight: FontWeight.extrabold, color: Colors.text, marginBottom: Spacing.xs },
  feedBody: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semibold, lineHeight: 20 },
  feedImage: { width: '100%', height: 180, borderRadius: Radius.lg, marginTop: Spacing.sm },
  feedEmptyCard: { marginHorizontal: Spacing.lg, marginBottom: Spacing.lg, backgroundColor: Colors.card, borderRadius: Radius.xl, padding: Spacing.xl, borderWidth: 0.5, borderColor: Colors.border, alignItems: 'center' },
  feedEmptyTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: Spacing.xs },
  feedEmptyDesc: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semibold, textAlign: 'center', lineHeight: 20, marginBottom: Spacing.lg },
  feedEmptyBtn: { backgroundColor: Colors.accentDim, borderRadius: Radius.md, borderWidth: 0.5, borderColor: Colors.accentBorder, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  feedEmptyBtnText: { color: Colors.accent, fontSize: FontSize.sm, fontWeight: FontWeight.extrabold },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.lg, marginBottom: 2 },
  fileIcon: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  fileInfo: { flex: 1, minWidth: 0 },
  fileName: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text },
  fileMeta: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semibold, marginTop: 2 },
  moreDots: { fontSize: 18, color: Colors.textMuted },
  emptyState: { alignItems: 'center', paddingVertical: Spacing.xxxl, paddingHorizontal: Spacing.xxxl },
  emptyTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: Spacing.sm },
  emptyDesc: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },
});

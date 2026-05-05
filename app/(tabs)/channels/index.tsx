import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, Modal, Switch, RefreshControl, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../hooks/useAuth';
import { ChannelService } from '../../../lib/channels';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../../../constants/theme';
import { Database } from '../../../lib/supabase';

type Channel = Database['public']['Tables']['channels']['Row'];

export default function ChannelsScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const [myChannels, setMyChannels] = useState<Channel[]>([]);
  const [discoverChannels, setDiscoverChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'mine' | 'discover'>('mine');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [creating, setCreating] = useState(false);

  const loadChannels = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [mine, discover] = await Promise.all([
        ChannelService.getMyChannels(user.id),
        ChannelService.getDiscoverChannels(user.id),
      ]);
      setMyChannels(mine as Channel[]);
      setDiscoverChannels(discover as Channel[]);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => { loadChannels(); }, [loadChannels]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadChannels();
    setRefreshing(false);
  }, [loadChannels]);

  const handleCreate = async () => {
    if (!newName.trim()) { Alert.alert('Name required', 'Please enter a channel name.'); return; }
    if (!user?.id) return;
    setCreating(true);
    try {
      await ChannelService.createChannel(user.id, newName.trim(), newDesc.trim(), isPublic);
      setShowCreateModal(false);
      setNewName(''); setNewDesc(''); setIsPublic(true);
      await loadChannels();
      Alert.alert(
        isPublic ? 'Channel submitted!' : 'Channel created!',
        isPublic
          ? 'Your channel is under review. We\'ll activate it within 7 days.'
          : 'Your private channel is ready. Invite members to get started.'
      );
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to create channel.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (channel: Channel) => {
    if (!user?.id) return;
    try {
      await ChannelService.joinChannel(channel.id, user.id);
      await loadChannels();
      // Navigate to channel after joining
      router.push({ pathname: '/(tabs)/channels/[id]', params: { id: channel.id } });
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const handleLeave = (channel: Channel) => {
    Alert.alert('Leave channel', `Leave "${channel.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave', style: 'destructive',
        onPress: async () => {
          await ChannelService.leaveChannel(channel.id, user!.id);
          await loadChannels();
        },
      },
    ]);
  };

  const openChannel = (channel: Channel) => {
    router.push({ pathname: '/(tabs)/channels/[id]', params: { id: channel.id } });
  };

  const formatMediaSize = (bytes: number) => {
    if (!bytes) return '0 B';
    const gb = bytes / 1073741824;
    return gb >= 1 ? `${gb.toFixed(1)} GB` : `${(bytes / 1048576).toFixed(0)} MB`;
  };

  const renderBadge = (ch: Channel) => {
    if (!ch.is_public) return (
      <View style={[styles.badge, { backgroundColor: Colors.purpleDim, borderColor: 'rgba(163,113,247,0.3)' }]}>
        <Text style={{ fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: Colors.purple }}>🔒 Private</Text>
      </View>
    );
    if (ch.status === 'pending') {
      const days = ChannelService.getDaysRemaining(ch.approval_expires_at);
      return (
        <View style={[styles.badge, { backgroundColor: Colors.warningDim, borderColor: 'rgba(227,179,65,0.3)' }]}>
          <Text style={{ fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: Colors.warning }}>⏳ {days}d review</Text>
        </View>
      );
    }
    return (
      <View style={[styles.badge, { backgroundColor: 'rgba(63,185,80,0.12)', borderColor: 'rgba(63,185,80,0.3)' }]}>
        <Text style={{ fontSize: FontSize.xs, fontWeight: FontWeight.bold, color: Colors.success }}>● Live</Text>
      </View>
    );
  };

  const renderCard = (ch: Channel, isMine: boolean) => (
    <TouchableOpacity
      key={ch.id}
      style={styles.channelCard}
      onPress={() => openChannel(ch)}
      activeOpacity={0.75}
    >
      <View style={styles.channelTop}>
        <View style={styles.channelAvatar}>
          <Text style={{ fontSize: 24 }}>{ch.is_public ? '🌐' : '🔐'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.channelName} numberOfLines={1}>{ch.name}</Text>
          {renderBadge(ch)}
        </View>
        {isMine ? (
          <TouchableOpacity
            style={styles.leaveBtn}
            onPress={(e) => { e.stopPropagation(); handleLeave(ch); }}
          >
            <Text style={styles.leaveTxt}>Leave</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.joinBtn}
            onPress={(e) => { e.stopPropagation(); handleJoin(ch); }}
          >
            <Text style={styles.joinTxt}>Join</Text>
          </TouchableOpacity>
        )}
      </View>

      {!!ch.description && (
        <Text style={styles.channelDesc} numberOfLines={2}>{ch.description}</Text>
      )}

      <View style={styles.stats}>
        {[
          { val: (ch.member_count ?? 0).toLocaleString(), lbl: 'Members' },
          { val: (ch.post_count ?? 0).toLocaleString(), lbl: 'Posts' },
          { val: formatMediaSize(ch.media_size ?? 0), lbl: 'Media' },
        ].map(({ val, lbl }, i) => (
          <View key={lbl} style={styles.statWrap}>
            {i > 0 && <View style={styles.statDivider} />}
            <View style={styles.statItem}>
              <Text style={styles.statVal}>{val}</Text>
              <Text style={styles.statLbl}>{lbl}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Open arrow */}
      <View style={styles.openRow}>
        <Text style={styles.openTxt}>Tap to open</Text>
        <Text style={[styles.openTxt, { color: Colors.accent }]}> ›</Text>
      </View>
    </TouchableOpacity>
  );

  const shown = activeTab === 'mine' ? myChannels : discoverChannels;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Chan<Text style={{ color: Colors.accent }}>nels</Text></Text>
        <TouchableOpacity style={styles.newBtn} onPress={() => setShowCreateModal(true)}>
          <Text style={{ color: Colors.accent, fontSize: 18, fontWeight: FontWeight.extrabold }}>+</Text>
          <Text style={{ color: Colors.accent, fontSize: FontSize.md, fontWeight: FontWeight.bold }}> New</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {(['mine', 'discover'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabTxt, activeTab === tab && styles.tabTxtActive]}>
              {tab === 'mine' ? `My Channels (${myChannels.length})` : 'Discover'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        {loading ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: 60 }} />
        ) : shown.length === 0 ? (
          <View style={styles.empty}>
            <Text style={{ fontSize: 48, marginBottom: Spacing.md }}>
              {activeTab === 'mine' ? '📡' : '🌐'}
            </Text>
            <Text style={styles.emptyTitle}>
              {activeTab === 'mine' ? 'No channels yet' : 'Nothing here yet'}
            </Text>
            <Text style={styles.emptyDesc}>
              {activeTab === 'mine'
                ? 'Create your first channel to get started.'
                : 'Public channels appear here once approved.'}
            </Text>
            {activeTab === 'mine' && (
              <TouchableOpacity style={styles.emptyBtn} onPress={() => setShowCreateModal(true)}>
                <Text style={styles.emptyBtnTxt}>Create Channel</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          shown.map(ch => renderCard(ch, activeTab === 'mine'))
        )}
        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Create Modal */}
      <Modal visible={showCreateModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowCreateModal(false)}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>New Channel</Text>
            <TouchableOpacity onPress={handleCreate} disabled={creating}>
              {creating
                ? <ActivityIndicator color={Colors.accent} size="small" />
                : <Text style={styles.modalCreate}>Create</Text>}
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Channel Name *</Text>
              <TextInput
                style={styles.fieldInput}
                value={newName}
                onChangeText={setNewName}
                placeholder="e.g. Photography Hub"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Description</Text>
              <TextInput
                style={[styles.fieldInput, { height: 100, textAlignVertical: 'top' }]}
                value={newDesc}
                onChangeText={setNewDesc}
                placeholder="What is this channel about?"
                placeholderTextColor={Colors.textMuted}
                multiline
              />
            </View>

            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleLbl}>Public Channel</Text>
                <Text style={styles.toggleDesc}>
                  {isPublic
                    ? 'Anyone can find & join. 7-day review required.'
                    : 'Invite-only. Goes live immediately.'}
                </Text>
              </View>
              <Switch
                value={isPublic}
                onValueChange={setIsPublic}
                trackColor={{ false: Colors.surface, true: Colors.accentDim }}
                thumbColor={isPublic ? Colors.accent : Colors.textMuted}
              />
            </View>

            {isPublic && (
              <View style={styles.infoBox}>
                <Text>ℹ️ </Text>
                <Text style={styles.infoTxt}>
                  Public channels are reviewed for 7 days before going live. Content must comply with our policies.
                </Text>
              </View>
            )}

            <View style={styles.policyBox}>
              <Text style={styles.policyTitle}>Content Policy</Text>
              {[
                'No copyrighted material without permission',
                'No explicit or adult content',
                'No spam, harassment or hate speech',
                'DMCA takedowns processed within 24 hours',
              ].map(rule => (
                <Text key={rule} style={styles.policyRule}>• {rule}</Text>
              ))}
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.sm },
  title: { fontSize: FontSize.xxl, fontWeight: FontWeight.extrabold, color: Colors.text },
  newBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.accentDim, borderRadius: Radius.md, borderWidth: 0.5, borderColor: Colors.accentBorder, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs },
  tabRow: { flexDirection: 'row', marginHorizontal: Spacing.lg, marginBottom: Spacing.md, backgroundColor: Colors.card, borderRadius: Radius.md, padding: 3, borderWidth: 0.5, borderColor: Colors.border },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radius.sm },
  tabActive: { backgroundColor: Colors.surface },
  tabTxt: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.textMuted },
  tabTxtActive: { color: Colors.text },
  channelCard: { marginHorizontal: Spacing.lg, marginBottom: Spacing.md, backgroundColor: Colors.card, borderRadius: Radius.xl, padding: Spacing.lg, borderWidth: 0.5, borderColor: Colors.border },
  channelTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.sm },
  channelAvatar: { width: 48, height: 48, borderRadius: Radius.md, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: Colors.border },
  channelName: { fontSize: FontSize.base, fontWeight: FontWeight.extrabold, color: Colors.text, marginBottom: 4 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.full, borderWidth: 0.5 },
  joinBtn: { backgroundColor: Colors.accentDim, borderRadius: Radius.md, borderWidth: 0.5, borderColor: Colors.accentBorder, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs },
  joinTxt: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.accent },
  leaveBtn: { backgroundColor: Colors.dangerDim, borderRadius: Radius.md, borderWidth: 0.5, borderColor: 'rgba(248,81,73,0.3)', paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs },
  leaveTxt: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.danger },
  channelDesc: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semibold, lineHeight: 18, marginBottom: Spacing.md },
  stats: { flexDirection: 'row', paddingTop: Spacing.md, borderTopWidth: 0.5, borderTopColor: Colors.border },
  statWrap: { flex: 1, flexDirection: 'row' },
  statItem: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: FontSize.base, fontWeight: FontWeight.extrabold, color: Colors.text },
  statLbl: { fontSize: FontSize.xs, color: Colors.textMuted, fontWeight: FontWeight.bold, marginTop: 2 },
  statDivider: { width: 0.5, height: 28, backgroundColor: Colors.border, alignSelf: 'center' },
  openRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: Spacing.sm },
  openTxt: { fontSize: FontSize.xs, color: Colors.textMuted, fontWeight: FontWeight.bold },
  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: Spacing.xxxl },
  emptyTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: Spacing.sm },
  emptyDesc: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: Spacing.lg },
  emptyBtn: { backgroundColor: Colors.accent, borderRadius: Radius.md, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md },
  emptyBtnTxt: { color: '#000', fontWeight: FontWeight.bold, fontSize: FontSize.base },
  modal: { flex: 1, backgroundColor: Colors.bg },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.lg, borderBottomWidth: 0.5, borderBottomColor: Colors.border },
  modalCancel: { fontSize: FontSize.base, color: Colors.textSecondary, fontWeight: FontWeight.semibold },
  modalTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.extrabold, color: Colors.text },
  modalCreate: { fontSize: FontSize.base, color: Colors.accent, fontWeight: FontWeight.extrabold },
  modalBody: { flex: 1, padding: Spacing.lg },
  field: { marginBottom: Spacing.lg },
  fieldLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.textSecondary, marginBottom: Spacing.xs, textTransform: 'uppercase', letterSpacing: 0.8 },
  fieldInput: { backgroundColor: Colors.card, borderRadius: Radius.md, borderWidth: 0.5, borderColor: Colors.border, color: Colors.text, fontSize: FontSize.base, paddingHorizontal: Spacing.md, paddingVertical: Spacing.md },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, backgroundColor: Colors.card, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: Colors.border, padding: Spacing.lg, marginBottom: Spacing.lg },
  toggleLbl: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: 4 },
  toggleDesc: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semibold, lineHeight: 16 },
  infoBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: Colors.blueDim, borderRadius: Radius.md, borderWidth: 0.5, borderColor: 'rgba(0,144,255,0.3)', padding: Spacing.md, marginBottom: Spacing.lg },
  infoTxt: { flex: 1, fontSize: FontSize.sm, color: Colors.blue, fontWeight: FontWeight.semibold, lineHeight: 18 },
  policyBox: { backgroundColor: Colors.card, borderRadius: Radius.lg, borderWidth: 0.5, borderColor: Colors.border, padding: Spacing.lg },
  policyTitle: { fontSize: FontSize.md, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: Spacing.sm },
  policyRule: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semibold, lineHeight: 22 },
});

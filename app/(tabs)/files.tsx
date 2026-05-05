import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, RefreshControl, ActionSheetIOS, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect, useCallback } from 'react';
import * as Sharing from 'expo-sharing';
import { useAuth } from '../../hooks/useAuth';
import { useFiles } from '../../hooks/useFiles';
import { Colors, FontSize, FontWeight, Radius, Spacing } from '../../constants/theme';
import { formatBytes, formatTimeAgo, CATEGORY_ICONS, CATEGORY_DIM } from '../../lib/storage';

const CATEGORIES = [
  { key: 'all', label: 'All', icon: '📁' },
  { key: 'photo', label: 'Photos', icon: '🖼️', size: '18.4 GB', count: 2481 },
  { key: 'video', label: 'Videos', icon: '🎬', size: '20.1 GB', count: 342 },
  { key: 'document', label: 'Docs', icon: '📄', size: '4.7 GB', count: 198 },
  { key: 'audio', label: 'Audio', icon: '🎵', size: '890 MB', count: 56 },
];

export default function FilesScreen() {
  const { user } = useAuth();
  const { files, loading, activeTransfers, loadFiles, uploadImage, uploadDocument, deleteFile, getSignedUrl } = useFiles(user?.id);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user?.id) loadFiles(activeCategory === 'all' ? undefined : activeCategory);
  }, [user?.id, activeCategory]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadFiles(activeCategory === 'all' ? undefined : activeCategory);
    setRefreshing(false);
  }, [loadFiles, activeCategory]);

  const filteredFiles = files.filter(f =>
    f.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleFileOptions = (file: typeof files[0]) => {
    const options = ['Share', 'Download', 'Delete', 'Cancel'];

    Alert.alert(file.name, `${formatBytes(file.size)} · ${formatTimeAgo(file.created_at)}`, [
      {
        text: 'Share',
        onPress: async () => {
          try {
            const url = await getSignedUrl(file.storage_path);
            if (await Sharing.isAvailableAsync()) {
              await Sharing.shareAsync(url);
            }
          } catch { Alert.alert('Error', 'Could not share file.'); }
        },
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          Alert.alert('Delete File', `Are you sure you want to delete "${file.name}"?`, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => deleteFile(file.id, file.storage_path, file.size),
            },
          ]);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>
          My <Text style={{ color: Colors.accent }}>Files</Text>
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => uploadImage()}>
            <Text style={{ fontSize: 18 }}>📤</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={() => uploadDocument()}>
            <Text style={{ fontSize: 18 }}>📄</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <Text style={{ fontSize: 16 }}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search files..."
          placeholderTextColor={Colors.textMuted}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={{ fontSize: 16, color: Colors.textMuted }}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Category Filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryRow}
      >
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat.key}
            style={[styles.categoryChip, activeCategory === cat.key && styles.categoryChipActive]}
            onPress={() => setActiveCategory(cat.key)}
          >
            <Text style={{ fontSize: 14 }}>{cat.icon}</Text>
            <Text style={[styles.categoryLabel, activeCategory === cat.key && { color: Colors.accent }]}>
              {cat.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Active Transfers */}
      {activeTransfers.length > 0 && (
        <View style={styles.transferBanner}>
          <Text style={{ fontSize: 14 }}>📤</Text>
          <Text style={styles.transferBannerText}>
            {activeTransfers.length} upload{activeTransfers.length > 1 ? 's' : ''} in progress
          </Text>
          <Text style={styles.transferBannerPct}>
            {Math.round(activeTransfers.reduce((a, t) => a + t.progress.percentage, 0) / activeTransfers.length)}%
          </Text>
        </View>
      )}

      {/* File List */}
      <ScrollView
        style={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        {filteredFiles.length === 0 && !loading && (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 48, marginBottom: Spacing.md }}>
              {activeCategory === 'all' ? '☁️' : CATEGORY_ICONS[activeCategory]}
            </Text>
            <Text style={styles.emptyTitle}>
              {search ? 'No results' : 'No files here yet'}
            </Text>
            <Text style={styles.emptyDesc}>
              {search ? `No files matching "${search}"` : 'Tap the upload button to add files.'}
            </Text>
          </View>
        )}

        {filteredFiles.map((file) => (
          <TouchableOpacity
            key={file.id}
            style={styles.fileRow}
            onPress={() => handleFileOptions(file)}
            activeOpacity={0.7}
          >
            <View style={[styles.fileIcon, { backgroundColor: CATEGORY_DIM[file.category] ?? Colors.card }]}>
              <Text style={{ fontSize: 22 }}>{CATEGORY_ICONS[file.category] ?? '📦'}</Text>
            </View>
            <View style={styles.fileInfo}>
              <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
              <Text style={styles.fileMeta}>
                {formatBytes(file.size)} · {formatTimeAgo(file.created_at)}
              </Text>
            </View>
            <TouchableOpacity style={styles.moreBtn} onPress={() => handleFileOptions(file)}>
              <Text style={styles.moreDots}>⋯</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        ))}

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, paddingBottom: Spacing.sm,
  },
  title: { fontSize: FontSize.xxl, fontWeight: FontWeight.extrabold, color: Colors.text },
  headerActions: { flexDirection: 'row', gap: Spacing.sm },
  iconBtn: {
    width: 38, height: 38, borderRadius: Radius.md,
    backgroundColor: Colors.card, borderWidth: 0.5, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    marginHorizontal: Spacing.lg, marginBottom: Spacing.md,
    backgroundColor: Colors.card, borderRadius: Radius.md,
    borderWidth: 0.5, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, paddingVertical: 10,
  },
  searchInput: { flex: 1, color: Colors.text, fontSize: FontSize.md },
  categoryRow: { paddingHorizontal: Spacing.lg, gap: Spacing.sm, paddingBottom: Spacing.md },
  categoryChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs,
    backgroundColor: Colors.card, borderRadius: Radius.full,
    borderWidth: 0.5, borderColor: Colors.border,
  },
  categoryChipActive: {
    backgroundColor: Colors.accentDim, borderColor: Colors.accentBorder,
  },
  categoryLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.textSecondary },
  transferBanner: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    marginHorizontal: Spacing.lg, marginBottom: Spacing.sm,
    backgroundColor: Colors.accentDim, borderRadius: Radius.md,
    borderWidth: 0.5, borderColor: Colors.accentBorder,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
  },
  transferBannerText: { flex: 1, fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.accent },
  transferBannerPct: { fontSize: FontSize.sm, fontWeight: FontWeight.extrabold, color: Colors.accent },
  list: { flex: 1 },
  fileRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg,
    borderBottomWidth: 0.5, borderBottomColor: Colors.border,
  },
  fileIcon: {
    width: 46, height: 46, borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  fileInfo: { flex: 1, minWidth: 0 },
  fileName: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.text },
  fileMeta: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: FontWeight.semibold, marginTop: 2 },
  moreBtn: { padding: Spacing.xs },
  moreDots: { fontSize: 20, color: Colors.textMuted },
  emptyState: { alignItems: 'center', paddingTop: Spacing.xxxl * 2, paddingHorizontal: Spacing.xxxl },
  emptyTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text, marginBottom: Spacing.sm },
  emptyDesc: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },
});

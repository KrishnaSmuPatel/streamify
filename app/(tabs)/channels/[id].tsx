import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  FlatList, Image, Modal, TextInput, Alert,
  ActivityIndicator, RefreshControl, Dimensions,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState, useEffect, useCallback, memo } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../../hooks/useAuth';
import { ChannelService } from '../../../lib/channels';
import { PostService, ChannelPost, ContentType, GENRES } from '../../../lib/posts';
import { Database, supabase } from '../../../lib/supabase';
import { formatTimeAgo } from '../../../lib/storage';

const { width: W, height: H } = Dimensions.get('window');
const CARD_W = 120;
const CARD_H = 170;
const HERO_H = H * 0.52;

type Channel = Database['public']['Tables']['channels']['Row'];

const CONTENT_TYPES: { id: ContentType; label: string; icon: string }[] = [
  { id: 'movie',  label: 'Movie',      icon: '🎬' },
  { id: 'series', label: 'Web Series', icon: '📺' },
  { id: 'short',  label: 'Short Film', icon: '🎞️' },
  { id: 'post',   label: 'Post',       icon: '📝' },
];

function formatDuration(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60), m = min % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function getTypeColor(type: ContentType): string {
  const map: Record<ContentType, string> = {
    movie: '#E50914', series: '#0090ff', short: '#00d4aa', post: '#a371f7',
  };
  return map[type] ?? '#E50914';
}

// ── Extracted components — defined OUTSIDE parent to prevent remount on rerender

const ContentCard = memo(({ item, onPress }: { item: ChannelPost; onPress: () => void }) => {
  const thumb = item.thumbnail_url ? PostService.getMediaPublicUrl(item.thumbnail_url) : null;
  const isPending = item.status === 'pending';
  const isRejected = item.status === 'rejected';
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.cardThumb}>
        {thumb
          ? <Image source={{ uri: thumb }} style={styles.cardThumbImg} resizeMode="cover" />
          : <View style={styles.cardThumbPlaceholder}>
              <Text style={{ fontSize: 28 }}>
                {item.content_type === 'movie' ? '🎬' : item.content_type === 'series' ? '📺' : item.content_type === 'short' ? '🎞️' : '📝'}
              </Text>
            </View>
        }
        <View style={[styles.cardTypeBadge, { backgroundColor: getTypeColor(item.content_type) }]}>
          <Text style={styles.cardTypeTxt}>
            {item.content_type === 'movie' ? 'MOVIE' : item.content_type === 'series' ? 'SERIES' : item.content_type === 'short' ? 'SHORT' : 'POST'}
          </Text>
        </View>
        {(isPending || isRejected) && (
          <View style={[styles.statusOverlay, { backgroundColor: isPending ? 'rgba(227,179,65,0.85)' : 'rgba(248,81,73,0.85)' }]}>
            <Text style={styles.statusOverlayTxt}>{isPending ? '⏳ Review' : '✕ Rejected'}</Text>
          </View>
        )}
        {!!item.duration_min && (
          <View style={styles.durationBadge}>
            <Text style={styles.durationTxt}>{formatDuration(item.duration_min)}</Text>
          </View>
        )}
      </View>
      <Text style={styles.cardTitle} numberOfLines={2}>{item.title ?? 'Untitled'}</Text>
      {item.content_type === 'series' && item.season_number && item.episode_number && (
        <Text style={styles.cardEpTxt}>S{item.season_number} E{item.episode_number}</Text>
      )}
    </TouchableOpacity>
  );
});
ContentCard.displayName = 'ContentCard';

const GenreRow = memo(({ genre, items, onSelect }: {
  genre: string; items: ChannelPost[]; onSelect: (item: ChannelPost) => void;
}) => (
  <View style={styles.genreSection}>
    <Text style={styles.genreLabel}>{genre}</Text>
    <FlatList
      data={items}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyExtractor={i => i.id}
      contentContainerStyle={styles.genreRow}
      renderItem={({ item }) => <ContentCard item={item} onPress={() => onSelect(item)} />}
    />
  </View>
));
GenreRow.displayName = 'GenreRow';

// ── Genre picker as a standalone modal (not nested)
const GenrePickerModal = memo(({ visible, selected, onSelect, onClose }: {
  visible: boolean; selected: string; onSelect: (g: string) => void; onClose: () => void;
}) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <TouchableOpacity style={styles.genrePickerOverlay} activeOpacity={1} onPress={onClose}>
      <View style={styles.genrePickerSheet}>
        <Text style={styles.genrePickerTitle}>Select Genre</Text>
        <ScrollView keyboardShouldPersistTaps="handled">
          {GENRES.map(g => (
            <TouchableOpacity key={g} style={styles.genrePickerRow} onPress={() => { onSelect(g); onClose(); }}>
              <Text style={[styles.genrePickerTxt, selected === g && { color: '#E50914' }]}>{g}</Text>
              {selected === g && <Text style={{ color: '#E50914', fontSize: 16 }}>{'✓'}</Text>}
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TouchableOpacity style={styles.genrePickerCancel} onPress={onClose}>
          <Text style={{ color: '#999', fontWeight: '600', fontSize: 15 }}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  </Modal>
));
GenrePickerModal.displayName = 'GenrePickerModal';

// ── Detail modal as standalone
const DetailModal = memo(({ selected, onClose }: {
  selected: ChannelPost | null; onClose: () => void;
}) => {
  const insets = useSafeAreaInsets();
  if (!selected) return null;
  const thumb = selected.thumbnail_url ? PostService.getMediaPublicUrl(selected.thumbnail_url) : null;
  return (
    <Modal visible={!!selected} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.detailModal}>
        <View style={styles.detailHero}>
          {thumb
            ? <Image source={{ uri: thumb }} style={styles.detailHeroImg} resizeMode="cover" />
            : <View style={[styles.detailHeroImg, styles.detailHeroPlaceholder]}><Text style={{ fontSize: 64 }}>{'🎬'}</Text></View>
          }
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.95)']} style={StyleSheet.absoluteFillObject} />
          <TouchableOpacity style={[styles.detailClose, { top: insets.top + 12 }]} onPress={onClose}>
            <Text style={styles.detailCloseTxt}>{'✕'}</Text>
          </TouchableOpacity>
        </View>
        <ScrollView style={styles.detailBody} showsVerticalScrollIndicator={false}>
          <View style={styles.detailBadgeRow}>
            <View style={[styles.detailBadge, { backgroundColor: getTypeColor(selected.content_type) + '33', borderColor: getTypeColor(selected.content_type) + '88' }]}>
              <Text style={[styles.detailBadgeTxt, { color: getTypeColor(selected.content_type) }]}>{selected.content_type.toUpperCase()}</Text>
            </View>
            {!!selected.genre && <View style={styles.detailBadge}><Text style={styles.detailBadgeTxt}>{selected.genre}</Text></View>}
            {!!selected.release_year && <View style={styles.detailBadge}><Text style={styles.detailBadgeTxt}>{selected.release_year}</Text></View>}
            {!!selected.duration_min && <View style={styles.detailBadge}><Text style={styles.detailBadgeTxt}>{formatDuration(selected.duration_min)}</Text></View>}
          </View>
          <Text style={styles.detailTitle}>{selected.title ?? 'Untitled'}</Text>
          {selected.content_type === 'series' && selected.season_number && (
            <Text style={styles.detailEpisode}>
              Season {selected.season_number} · Episode {selected.episode_number}
              {selected.episode_title ? ` — ${selected.episode_title}` : ''}
            </Text>
          )}
          {!!selected.body && <Text style={styles.detailDesc}>{selected.body}</Text>}
          <View style={styles.detailAuthorRow}>
            <View style={styles.detailAvatar}>
              <Text style={styles.detailAvatarTxt}>
                {(selected.author?.full_name ?? 'U').split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <View>
              <Text style={styles.detailAuthorName}>{selected.author?.full_name ?? 'Unknown'}</Text>
              <Text style={styles.detailAuthorMeta}>Added {formatTimeAgo(selected.created_at)}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.playBtn} onPress={() => Alert.alert('Coming soon', 'Video streaming integration coming in the next update.')}>
            <Text style={styles.playBtnTxt}>{'▶  Play'}</Text>
          </TouchableOpacity>
          <View style={{ height: 40 }} />
        </ScrollView>
      </View>
    </Modal>
  );
});
DetailModal.displayName = 'DetailModal';

// ── Create content modal as standalone
const CreateModal = memo(({ visible, onClose, onSubmit }: {
  visible: boolean;
  onClose: () => void;
  onSubmit: (data: {
    contentType: ContentType; postTitle: string; postBody: string; genre: string;
    durationMin: string; seasonNo: string; episodeNo: string;
    episodeTitle: string; releaseYear: string; thumbnailUri: string | null;
  }) => Promise<void>;
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [contentType, setContentType] = useState<ContentType>('movie');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [genre, setGenre] = useState('');
  const [durationMin, setDurationMin] = useState('');
  const [seasonNo, setSeasonNo] = useState('');
  const [episodeNo, setEpisodeNo] = useState('');
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [releaseYear, setReleaseYear] = useState(String(new Date().getFullYear()));
  const [thumbnailUri, setThumbnailUri] = useState<string | null>(null);
  const [showGenrePicker, setShowGenrePicker] = useState(false);

  const reset = () => {
    setPostTitle(''); setPostBody(''); setGenre('');
    setDurationMin(''); setSeasonNo(''); setEpisodeNo('');
    setEpisodeTitle(''); setReleaseYear(String(new Date().getFullYear()));
    setThumbnailUri(null); setContentType('movie');
  };

  const handleCancel = () => { reset(); onClose(); };

  const handleSubmit = async () => {
    if (!postTitle.trim()) { Alert.alert('Required', 'Please add a title.'); return; }
    if (!postBody.trim()) { Alert.alert('Required', 'Please add a description.'); return; }
    setSubmitting(true);
    try {
      await onSubmit({ contentType, postTitle, postBody, genre, durationMin, seasonNo, episodeNo, episodeTitle, releaseYear, thumbnailUri });
      reset();
    } finally {
      setSubmitting(false);
    }
  };

  const handlePickThumbnail = async () => {
    try {
      const result = await PostService.pickImage();
      if (result) setThumbnailUri(result.uri);
    } catch (err: any) { Alert.alert('Permission required', err.message); }
  };

  return (
    <>
      <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleCancel}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.createModal}>
            <View style={styles.createHeader}>
              <TouchableOpacity onPress={handleCancel}>
                <Text style={styles.createCancel}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.createTitle}>Add Content</Text>
              <TouchableOpacity onPress={handleSubmit} disabled={submitting || !postTitle.trim()}>
                {submitting
                  ? <ActivityIndicator color="#E50914" size="small" />
                  : <Text style={[styles.createSubmit, !postTitle.trim() && { opacity: 0.3 }]}>Submit</Text>}
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.createBody} keyboardShouldPersistTaps="handled" keyboardDismissMode="none">
              <Text style={styles.createLabel}>TYPE</Text>
              <View style={styles.typeRow}>
                {CONTENT_TYPES.map(ct => (
                  <TouchableOpacity
                    key={ct.id}
                    style={[styles.typeChip, contentType === ct.id && styles.typeChipActive]}
                    onPress={() => setContentType(ct.id)}
                  >
                    <Text style={{ fontSize: 18 }}>{ct.icon}</Text>
                    <Text style={[styles.typeChipTxt, contentType === ct.id && { color: '#E50914' }]}>{ct.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.createLabel}>THUMBNAIL</Text>
              <TouchableOpacity style={styles.thumbPicker} onPress={handlePickThumbnail}>
                {thumbnailUri
                  ? <Image source={{ uri: thumbnailUri }} style={styles.thumbPreview} resizeMode="cover" />
                  : <View style={styles.thumbEmpty}>
                      <Text style={{ fontSize: 32, marginBottom: 8 }}>{'🖼️'}</Text>
                      <Text style={styles.thumbEmptyTxt}>Add Thumbnail</Text>
                    </View>
                }
              </TouchableOpacity>

              <Text style={styles.createLabel}>TITLE *</Text>
              <TextInput
                style={styles.input}
                value={postTitle}
                onChangeText={setPostTitle}
                placeholder="Enter title"
                placeholderTextColor="#555"
                blurOnSubmit={false}
              />

              <Text style={styles.createLabel}>DESCRIPTION *</Text>
              <TextInput
                style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
                value={postBody}
                onChangeText={setPostBody}
                placeholder="What is this about?"
                placeholderTextColor="#555"
                multiline
                blurOnSubmit={false}
              />

              <Text style={styles.createLabel}>GENRE</Text>
              <TouchableOpacity style={[styles.input, { justifyContent: 'center' }]} onPress={() => setShowGenrePicker(true)}>
                <Text style={{ color: genre ? '#fff' : '#555', fontSize: 14 }}>
                  {genre || 'Select genre'}
                </Text>
              </TouchableOpacity>

              <Text style={styles.createLabel}>RELEASE YEAR</Text>
              <TextInput
                style={styles.input}
                value={releaseYear}
                onChangeText={setReleaseYear}
                placeholder={String(new Date().getFullYear())}
                placeholderTextColor="#555"
                keyboardType="numeric"
                maxLength={4}
                blurOnSubmit={false}
              />

              {(contentType === 'movie' || contentType === 'short') && (
                <>
                  <Text style={styles.createLabel}>DURATION (minutes)</Text>
                  <TextInput
                    style={styles.input}
                    value={durationMin}
                    onChangeText={setDurationMin}
                    placeholder="e.g. 120"
                    placeholderTextColor="#555"
                    keyboardType="numeric"
                    blurOnSubmit={false}
                  />
                </>
              )}

              {contentType === 'series' && (
                <>
                  <View style={styles.rowInputs}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.createLabel}>SEASON</Text>
                      <TextInput style={styles.input} value={seasonNo} onChangeText={setSeasonNo}
                        placeholder="1" placeholderTextColor="#555" keyboardType="numeric" blurOnSubmit={false} />
                    </View>
                    <View style={{ width: 12 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.createLabel}>EPISODE</Text>
                      <TextInput style={styles.input} value={episodeNo} onChangeText={setEpisodeNo}
                        placeholder="1" placeholderTextColor="#555" keyboardType="numeric" blurOnSubmit={false} />
                    </View>
                  </View>
                  <Text style={styles.createLabel}>EPISODE TITLE</Text>
                  <TextInput style={styles.input} value={episodeTitle} onChangeText={setEpisodeTitle}
                    placeholder="e.g. Pilot" placeholderTextColor="#555" blurOnSubmit={false} />
                </>
              )}

              <View style={styles.reviewNote}>
                <Text style={styles.reviewNoteTxt}>
                  {'📋'} All content is reviewed before going live.
                </Text>
              </View>
              <View style={{ height: 60 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <GenrePickerModal
        visible={showGenrePicker}
        selected={genre}
        onSelect={setGenre}
        onClose={() => setShowGenrePicker(false)}
      />
    </>
  );
});
CreateModal.displayName = 'CreateModal';

// ── Main screen
export default function ChannelDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [channel, setChannel] = useState<Channel | null>(null);
  const [posts, setPosts] = useState<ChannelPost[]>([]);
  const [grouped, setGrouped] = useState<Record<string, ChannelPost[]>>({});
  const [isMember, setIsMember] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [joining, setJoining] = useState(false);
  const [selected, setSelected] = useState<ChannelPost | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async () => {
    if (!id || !user?.id) return;
    try {
      const { data: ch } = await supabase
        .from('channels').select('*').eq('id', id).single();
      setChannel(ch as Channel);

      const { data: mem } = await supabase
        .from('channel_members').select('role')
        .eq('channel_id', id).eq('user_id', user.id).maybeSingle();
      setIsMember(!!mem);

      const allPosts = await PostService.getChannelPosts(id, user.id);
      setPosts(allPosts);
      setGrouped(PostService.groupByGenre(allPosts));
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  }, [id, user?.id]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true); await load(); setRefreshing(false);
  }, [load]);

  const handleJoin = async () => {
    if (!id || !user?.id) return;
    setJoining(true);
    try {
      await ChannelService.joinChannel(id, user.id);
      setIsMember(true); await load();
    } catch (err: any) { Alert.alert('Error', err.message); }
    finally { setJoining(false); }
  };

  const handleSubmitContent = useCallback(async (data: {
    contentType: ContentType; postTitle: string; postBody: string; genre: string;
    durationMin: string; seasonNo: string; episodeNo: string;
    episodeTitle: string; releaseYear: string; thumbnailUri: string | null;
  }) => {
    if (!id || !user?.id) return;
    await PostService.createPost(id, user.id, data.postBody, {
      title: data.postTitle,
      thumbnailUri: data.thumbnailUri ?? undefined,
      contentType: data.contentType,
      genre: data.genre || undefined,
      durationMin: data.durationMin ? parseInt(data.durationMin) : undefined,
      seasonNumber: data.seasonNo ? parseInt(data.seasonNo) : undefined,
      episodeNumber: data.episodeNo ? parseInt(data.episodeNo) : undefined,
      episodeTitle: data.episodeTitle || undefined,
      releaseYear: data.releaseYear ? parseInt(data.releaseYear) : undefined,
    });
    setShowCreate(false);
    await load();
    Alert.alert('Submitted ✓', 'Your content is under review and will appear here once approved.');
  }, [id, user?.id, load]);

  const hero = grouped['Featured']?.[0] ?? null;
  const heroThumb = hero?.thumbnail_url ? PostService.getMediaPublicUrl(hero.thumbnail_url) : null;
  const groupKeys = Object.keys(grouped);
  const hasContent = posts.filter(p => p.status === 'approved').length > 0;

  if (loading) {
    return (
      <View style={[styles.safe, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color="#E50914" size="large" />
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E50914" />}>

        <View style={[styles.hero, { height: HERO_H }]}>
          {heroThumb
            ? <Image source={{ uri: heroThumb }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
            : <View style={[StyleSheet.absoluteFillObject, styles.heroPlaceholder]} />
          }
          <LinearGradient colors={['rgba(0,0,0,0.15)', 'rgba(0,0,0,0.5)', '#000']} style={StyleSheet.absoluteFillObject} />

          <TouchableOpacity style={[styles.heroBack, { top: insets.top + 8 }]} onPress={() => router.back()}>
            <Text style={styles.heroBackTxt}>{'‹'}</Text>
          </TouchableOpacity>

          <View style={styles.heroBottom}>
            <Text style={styles.channelLabel}>{'📡'} {channel?.name ?? ''}</Text>
            {hero ? (
              <>
                <Text style={styles.heroTitle}>{hero.title}</Text>
                {!!hero.genre && (
                  <Text style={styles.heroGenre}>
                    {hero.genre}{hero.release_year ? ` · ${hero.release_year}` : ''}{hero.duration_min ? ` · ${formatDuration(hero.duration_min)}` : ''}
                  </Text>
                )}
                <View style={styles.heroActions}>
                  <TouchableOpacity style={styles.heroPlayBtn} onPress={() => setSelected(hero)}>
                    <Text style={styles.heroPlayTxt}>{'▶  Play'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.heroInfoBtn} onPress={() => setSelected(hero)}>
                    <Text style={styles.heroInfoTxt}>{'ⓘ  More Info'}</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.heroTitle}>{channel?.name}</Text>
                {!!channel?.description && <Text style={styles.heroGenre}>{channel.description}</Text>}
              </>
            )}
            {!isMember && channel?.status === 'active' && (
              <TouchableOpacity style={styles.joinBtn} onPress={handleJoin} disabled={joining}>
                {joining ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.joinTxt}>+ Subscribe to Channel</Text>}
              </TouchableOpacity>
            )}
            {isMember && <View style={styles.memberBadge}><Text style={styles.memberTxt}>{'✓ Subscribed'}</Text></View>}
          </View>
        </View>

        {isMember && (
          <TouchableOpacity style={styles.addBtn} onPress={() => setShowCreate(true)}>
            <Text style={styles.addBtnTxt}>+ Add Content</Text>
          </TouchableOpacity>
        )}

        {!hasContent ? (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 52, marginBottom: 16 }}>{'🎬'}</Text>
            <Text style={styles.emptyTitle}>No content yet</Text>
            <Text style={styles.emptyDesc}>
              {isMember ? 'Be the first to add a movie or series to this channel.' : 'Subscribe to this channel to see and add content.'}
            </Text>
            {isMember && (
              <TouchableOpacity style={styles.emptyAddBtn} onPress={() => setShowCreate(true)}>
                <Text style={styles.emptyAddTxt}>Add First Content</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          groupKeys.map(g => <GenreRow key={g} genre={g} items={grouped[g]} onSelect={setSelected} />)
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      <DetailModal selected={selected} onClose={() => setSelected(null)} />

      <CreateModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onSubmit={handleSubmitContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#000' },
  hero: { width: W, position: 'relative', backgroundColor: '#111' },
  heroPlaceholder: { backgroundColor: '#1a1a1a' },
  heroBack: { position: 'absolute', left: 16, zIndex: 10, width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20 },
  heroBackTxt: { fontSize: 26, color: '#fff', fontWeight: '700' },
  heroBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 20, paddingBottom: 24 },
  channelLabel: { fontSize: 12, color: '#E50914', fontWeight: '800', letterSpacing: 1.5, marginBottom: 6, textTransform: 'uppercase' },
  heroTitle: { fontSize: 28, fontWeight: '900', color: '#fff', marginBottom: 6, letterSpacing: -0.5, lineHeight: 32 },
  heroGenre: { fontSize: 13, color: 'rgba(255,255,255,0.7)', fontWeight: '600', marginBottom: 16 },
  heroActions: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  heroPlayBtn: { flex: 1, backgroundColor: '#fff', borderRadius: 6, paddingVertical: 10, alignItems: 'center' },
  heroPlayTxt: { color: '#000', fontSize: 15, fontWeight: '800' },
  heroInfoBtn: { flex: 1, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 6, paddingVertical: 10, alignItems: 'center' },
  heroInfoTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  joinBtn: { backgroundColor: '#E50914', borderRadius: 6, paddingVertical: 10, alignItems: 'center', marginTop: 4 },
  joinTxt: { color: '#fff', fontSize: 14, fontWeight: '800' },
  memberBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  memberTxt: { fontSize: 13, color: 'rgba(255,255,255,0.6)', fontWeight: '700' },
  addBtn: { marginHorizontal: 16, marginTop: 20, marginBottom: 4, borderWidth: 1.5, borderColor: '#E50914', borderRadius: 6, paddingVertical: 10, alignItems: 'center', borderStyle: 'dashed' },
  addBtnTxt: { color: '#E50914', fontSize: 14, fontWeight: '800' },
  genreSection: { marginTop: 28 },
  genreLabel: { fontSize: 16, fontWeight: '800', color: '#fff', paddingHorizontal: 16, marginBottom: 12, letterSpacing: -0.3 },
  genreRow: { paddingHorizontal: 16, gap: 10 },
  card: { width: CARD_W },
  cardThumb: { width: CARD_W, height: CARD_H, borderRadius: 6, overflow: 'hidden', backgroundColor: '#1a1a1a', marginBottom: 6, position: 'relative' },
  cardThumbImg: { width: '100%', height: '100%' },
  cardThumbPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1a1a1a' },
  cardTypeBadge: { position: 'absolute', top: 6, left: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3 },
  cardTypeTxt: { fontSize: 8, fontWeight: '900', color: '#fff', letterSpacing: 0.8 },
  statusOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 4, alignItems: 'center' },
  statusOverlayTxt: { fontSize: 10, fontWeight: '800', color: '#fff' },
  durationBadge: { position: 'absolute', bottom: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.75)', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 3 },
  durationTxt: { fontSize: 10, color: '#fff', fontWeight: '700' },
  cardTitle: { fontSize: 12, color: '#ddd', fontWeight: '700', lineHeight: 16 },
  cardEpTxt: { fontSize: 10, color: '#888', fontWeight: '600', marginTop: 2 },
  detailModal: { flex: 1, backgroundColor: '#000' },
  detailHero: { height: H * 0.4, position: 'relative', backgroundColor: '#111' },
  detailHeroImg: { width: '100%', height: '100%' },
  detailHeroPlaceholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#1a1a1a' },
  detailClose: { position: 'absolute', right: 16, zIndex: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  detailCloseTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
  detailBody: { flex: 1, padding: 20 },
  detailBadgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  detailBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.2)' },
  detailBadgeTxt: { fontSize: 11, color: '#ccc', fontWeight: '700', letterSpacing: 0.5 },
  detailTitle: { fontSize: 26, fontWeight: '900', color: '#fff', marginBottom: 8, letterSpacing: -0.5, lineHeight: 30 },
  detailEpisode: { fontSize: 14, color: '#E50914', fontWeight: '700', marginBottom: 12 },
  detailDesc: { fontSize: 14, color: 'rgba(255,255,255,0.75)', lineHeight: 22, fontWeight: '500', marginBottom: 24 },
  detailAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 },
  detailAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E50914', alignItems: 'center', justifyContent: 'center' },
  detailAvatarTxt: { color: '#fff', fontSize: 13, fontWeight: '900' },
  detailAuthorName: { fontSize: 14, fontWeight: '700', color: '#fff' },
  detailAuthorMeta: { fontSize: 12, color: '#666', fontWeight: '600', marginTop: 2 },
  playBtn: { backgroundColor: '#E50914', borderRadius: 8, paddingVertical: 16, alignItems: 'center' },
  playBtnTxt: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 0.5 },
  createModal: { flex: 1, backgroundColor: '#0d0d0d' },
  createHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 0.5, borderBottomColor: '#222' },
  createCancel: { fontSize: 15, color: '#888', fontWeight: '600' },
  createTitle: { fontSize: 17, fontWeight: '900', color: '#fff' },
  createSubmit: { fontSize: 15, color: '#E50914', fontWeight: '900' },
  createBody: { flex: 1, padding: 16 },
  createLabel: { fontSize: 10, fontWeight: '800', color: '#555', letterSpacing: 1.2, marginBottom: 8, marginTop: 16 },
  input: { backgroundColor: '#1a1a1a', borderRadius: 8, borderWidth: 0.5, borderColor: '#333', color: '#fff', fontSize: 14, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 4 },
  rowInputs: { flexDirection: 'row' },
  typeRow: { flexDirection: 'row', gap: 8 },
  typeChip: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 12, backgroundColor: '#1a1a1a', borderRadius: 8, borderWidth: 0.5, borderColor: '#333' },
  typeChipActive: { borderColor: '#E50914', backgroundColor: 'rgba(229,9,20,0.1)' },
  typeChipTxt: { fontSize: 10, color: '#888', fontWeight: '700' },
  thumbPicker: { height: 180, backgroundColor: '#1a1a1a', borderRadius: 12, borderWidth: 0.5, borderColor: '#333', overflow: 'hidden', marginBottom: 4 },
  thumbPreview: { width: '100%', height: '100%' },
  thumbEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  thumbEmptyTxt: { color: '#444', fontSize: 14, fontWeight: '700' },
  reviewNote: { backgroundColor: '#1a1a1a', borderRadius: 8, borderWidth: 0.5, borderColor: '#2a2a2a', padding: 14, marginTop: 8 },
  reviewNoteTxt: { color: '#666', fontSize: 12, fontWeight: '600', lineHeight: 18 },
  genrePickerOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  genrePickerSheet: { backgroundColor: '#111', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: H * 0.6, paddingTop: 20 },
  genrePickerTitle: { fontSize: 16, fontWeight: '900', color: '#fff', textAlign: 'center', marginBottom: 16, paddingHorizontal: 20 },
  genrePickerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14, borderBottomWidth: 0.5, borderBottomColor: '#1a1a1a' },
  genrePickerTxt: { fontSize: 15, color: '#ccc', fontWeight: '600' },
  genrePickerCancel: { padding: 20, alignItems: 'center', borderTopWidth: 0.5, borderTopColor: '#1a1a1a' },
  emptyState: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 22, fontWeight: '900', color: '#fff', marginBottom: 8 },
  emptyDesc: { fontSize: 14, color: '#666', textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  emptyAddBtn: { backgroundColor: '#E50914', borderRadius: 8, paddingHorizontal: 28, paddingVertical: 14 },
  emptyAddTxt: { color: '#fff', fontSize: 15, fontWeight: '900' },
});

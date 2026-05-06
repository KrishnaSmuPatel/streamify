import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from './supabase';

export type PostStatus = 'pending' | 'approved' | 'rejected';
export type ContentType = 'post' | 'movie' | 'series' | 'short';

export type ChannelPost = {
  id: string;
  channel_id: string;
  author_id: string;
  title: string | null;
  body: string | null;
  media_url: string | null;
  media_type: 'image' | 'video' | null;
  thumbnail_url: string | null;
  content_type: ContentType;
  genre: string | null;
  duration_min: number | null;
  season_number: number | null;
  episode_number: number | null;
  episode_title: string | null;
  release_year: number | null;
  tags: string[] | null;
  status: PostStatus;
  approved_by: string | null;
  approved_at: string | null;
  rejection_note: string | null;
  created_at: string;
  author?: { id: string; full_name: string | null; avatar_url: string | null };
  channel?: { name: string };
};

export const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Horror',
  'Romance', 'Sci-Fi', 'Thriller', 'Documentary', 'Animation',
  'Fantasy', 'Crime', 'Mystery', 'Biography', 'Other',
];

export const PostService = {

  // ── Read ────────────────────────────────────────────────────

  async getChannelPosts(channelId: string, userId: string): Promise<ChannelPost[]> {
    const { data: approved, error: e1 } = await supabase
      .from('channel_posts')
      .select('*, author:profiles!channel_posts_author_id_fkey(id, full_name, avatar_url)')
      .eq('channel_id', channelId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false });
    if (e1) throw e1;

    const { data: mine, error: e2 } = await supabase
      .from('channel_posts')
      .select('*, author:profiles!channel_posts_author_id_fkey(id, full_name, avatar_url)')
      .eq('channel_id', channelId)
      .eq('author_id', userId)
      .in('status', ['pending', 'rejected'])
      .order('created_at', { ascending: false });
    if (e2) throw e2;

    return [...(mine ?? []), ...(approved ?? [])] as ChannelPost[];
  },

  /** Groups approved content by genre for Netflix-style rows */
  groupByGenre(posts: ChannelPost[]): Record<string, ChannelPost[]> {
    const groups: Record<string, ChannelPost[]> = {};
    const approved = posts.filter(p => p.status === 'approved');

    // Featured: latest 5 approved
    const featured = approved.slice(0, 5);
    if (featured.length > 0) groups['Featured'] = featured;

    // Movies row
    const movies = approved.filter(p => p.content_type === 'movie');
    if (movies.length > 0) groups['Movies'] = movies;

    // Series row
    const series = approved.filter(p => p.content_type === 'series');
    if (series.length > 0) groups['Web Series'] = series;

    // Shorts row
    const shorts = approved.filter(p => p.content_type === 'short');
    if (shorts.length > 0) groups['Shorts'] = shorts;

    // By genre
    approved.forEach(p => {
      if (p.genre) {
        if (!groups[p.genre]) groups[p.genre] = [];
        if (!groups[p.genre].includes(p)) groups[p.genre].push(p);
      }
    });

    // New additions
    const recent = approved.filter(p => {
      const daysAgo = (Date.now() - new Date(p.created_at).getTime()) / 86400000;
      return daysAgo <= 7;
    });
    if (recent.length > 0) groups['New This Week'] = recent;

    return groups;
  },

  async getPendingPosts(): Promise<ChannelPost[]> {
    const { data, error } = await supabase
      .from('channel_posts')
      .select('*, author:profiles!channel_posts_author_id_fkey(id, full_name, avatar_url), channel:channels(name)')
      .eq('status', 'pending')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []) as ChannelPost[];
  },

  async getPendingChannels() {
    const { data, error } = await supabase
      .from('channels')
      .select('*, owner:profiles(id, full_name, email)')
      .eq('status', 'pending')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data ?? [];
  },

  // ── Create ──────────────────────────────────────────────────

  async createPost(
    channelId: string,
    authorId: string,
    body: string,
    options?: {
      title?: string;
      mediaUri?: string;
      mediaType?: 'image' | 'video';
      thumbnailUri?: string;
      contentType?: ContentType;
      genre?: string;
      durationMin?: number;
      seasonNumber?: number;
      episodeNumber?: number;
      episodeTitle?: string;
      releaseYear?: number;
    }
  ): Promise<ChannelPost> {
    let mediaUrl: string | null = null;
    let thumbnailUrl: string | null = null;

    if (options?.mediaUri && options?.mediaType) {
      mediaUrl = await PostService.uploadMedia(authorId, options.mediaUri, options.mediaType);
    }
    if (options?.thumbnailUri) {
      thumbnailUrl = await PostService.uploadMedia(authorId, options.thumbnailUri, 'image');
    }

    const { data, error } = await supabase
      .from('channel_posts')
      .insert({
        channel_id: channelId,
        author_id: authorId,
        title: options?.title?.trim() || null,
        body: body.trim(),
        media_url: mediaUrl,
        media_type: mediaUrl ? options?.mediaType ?? 'image' : null,
        thumbnail_url: thumbnailUrl,
        content_type: options?.contentType ?? 'post',
        genre: options?.genre || null,
        duration_min: options?.durationMin || null,
        season_number: options?.seasonNumber || null,
        episode_number: options?.episodeNumber || null,
        episode_title: options?.episodeTitle || null,
        release_year: options?.releaseYear || new Date().getFullYear(),
        status: 'pending',
      })
      .select('*, author:profiles!channel_posts_author_id_fkey(id, full_name, avatar_url)')
      .single();

    if (error) throw error;
    return data as ChannelPost;
  },

  async uploadMedia(userId: string, uri: string, type: 'image' | 'video'): Promise<string> {
    const ext = type === 'video' ? 'mp4' : 'jpg';
    const storagePath = `${userId}/${Date.now()}.${ext}`;
    const mimeType = type === 'video' ? 'video/mp4' : 'image/jpeg';

    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const { error } = await supabase.storage
      .from('channel-media')
      .upload(storagePath, decode(base64), { contentType: mimeType });

    if (error) throw error;
    return storagePath;
  },

  getMediaPublicUrl(storagePath: string): string {
    const { data } = supabase.storage.from('channel-media').getPublicUrl(storagePath);
    return data.publicUrl;
  },

  // ── Admin ───────────────────────────────────────────────────

  async approveChannel(channelId: string) {
    const { error } = await supabase.from('channels').update({ status: 'active' }).eq('id', channelId);
    if (error) throw error;
  },

  async rejectChannel(channelId: string) {
    const { error } = await supabase.from('channels').update({ status: 'suspended' }).eq('id', channelId);
    if (error) throw error;
  },

  async approvePost(postId: string, adminId: string) {
    const { error } = await supabase.from('channel_posts')
      .update({ status: 'approved', approved_by: adminId, approved_at: new Date().toISOString(), rejection_note: null })
      .eq('id', postId);
    if (error) throw error;
  },

  async rejectPost(postId: string, adminId: string, note?: string) {
    const { error } = await supabase.from('channel_posts')
      .update({ status: 'rejected', approved_by: adminId, approved_at: new Date().toISOString(), rejection_note: note ?? null })
      .eq('id', postId);
    if (error) throw error;
  },

  async pickImage(): Promise<{ uri: string; type: 'image' | 'video' } | null> {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') throw new Error('Media library permission denied');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
      allowsEditing: true,
    });
    if (result.canceled) return null;
    const asset = result.assets[0];
    return { uri: asset.uri, type: asset.type === 'video' ? 'video' : 'image' };
  },
};

function decode(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;
  const len = base64.length;
  let bufferLength = Math.floor(len * 0.75);
  if (base64[len - 1] === '=') bufferLength--;
  if (base64[len - 2] === '=') bufferLength--;
  const buffer = new Uint8Array(bufferLength);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const e1 = lookup[base64.charCodeAt(i)], e2 = lookup[base64.charCodeAt(i + 1)];
    const e3 = lookup[base64.charCodeAt(i + 2)], e4 = lookup[base64.charCodeAt(i + 3)];
    buffer[p++] = (e1 << 2) | (e2 >> 4);
    if (p < bufferLength) buffer[p++] = ((e2 & 15) << 4) | (e3 >> 2);
    if (p < bufferLength) buffer[p++] = ((e3 & 3) << 6) | (e4 & 63);
  }
  return buffer;
}

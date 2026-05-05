import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { supabase } from './supabase';

export type UploadProgress = {
  loaded: number;
  total: number;
  percentage: number;
};

export type FileCategory = 'photo' | 'video' | 'document' | 'audio' | 'other';

export function getMimeCategory(mimeType: string): FileCategory {
  if (mimeType.startsWith('image/')) return 'photo';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (
    mimeType.includes('pdf') ||
    mimeType.includes('document') ||
    mimeType.includes('spreadsheet') ||
    mimeType.includes('text')
  ) return 'document';
  return 'other';
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

export const StorageService = {
  async pickImage(): Promise<ImagePicker.ImagePickerAsset | null> {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') throw new Error('Media library permission denied');

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsMultipleSelection: true,
      quality: 0.9,
      exif: false,
    });

    if (result.canceled) return null;
    return result.assets[0];
  },

  async pickDocument() {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled) return null;
    return result.assets[0];
  },

  async uploadFile(
    userId: string,
    uri: string,
    fileName: string,
    mimeType: string,
    fileSize: number,
    channelId?: string,
    onProgress?: (progress: UploadProgress) => void
  ) {
    const ext = fileName.split('.').pop() ?? 'bin';
    const storagePath = `${userId}/${Date.now()}_${fileName.replace(/\s/g, '_')}`;
    const category = getMimeCategory(mimeType);

    // Read file as base64 for upload
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Simulate progress during upload
    let progress = 0;
    const progressInterval = setInterval(() => {
      progress = Math.min(progress + Math.random() * 15, 90);
      onProgress?.({ loaded: Math.floor(fileSize * progress / 100), total: fileSize, percentage: Math.floor(progress) });
    }, 200);

    try {
      const { error: storageError } = await supabase.storage
        .from('user-files')
        .upload(storagePath, decode(base64), {
          contentType: mimeType,
          upsert: false,
        });

      clearInterval(progressInterval);
      if (storageError) throw storageError;

      onProgress?.({ loaded: fileSize, total: fileSize, percentage: 100 });

      const { error: dbError } = await supabase.from('files').insert({
        user_id: userId,
        name: fileName,
        size: fileSize,
        mime_type: mimeType,
        storage_path: storagePath,
        category,
        channel_id: channelId ?? null,
        is_public: false,
      });

      if (dbError) throw dbError;

      // Update user storage
      await supabase.rpc('increment_storage_used', {
        p_user_id: userId,
        p_bytes: fileSize,
      });

      return { storagePath, category };
    } catch (err) {
      clearInterval(progressInterval);
      throw err;
    }
  },

  async getSignedUrl(storagePath: string): Promise<string> {
    const { data, error } = await supabase.storage
      .from('user-files')
      .createSignedUrl(storagePath, 3600);
    if (error) throw error;
    return data.signedUrl;
  },

  async downloadFile(storagePath: string, fileName: string) {
    const signedUrl = await this.getSignedUrl(storagePath);
    const downloadDest = `${FileSystem.documentDirectory}${fileName}`;
    const downloadResumable = FileSystem.createDownloadResumable(
      signedUrl,
      downloadDest,
      {}
    );
    const result = await downloadResumable.downloadAsync();
    return result?.uri;
  },

  async deleteFile(fileId: string, storagePath: string, userId: string, fileSize: number) {
    const { error: storageError } = await supabase.storage
      .from('user-files')
      .remove([storagePath]);
    if (storageError) throw storageError;

    const { error: dbError } = await supabase
      .from('files')
      .delete()
      .eq('id', fileId);
    if (dbError) throw dbError;

    await supabase.rpc('decrement_storage_used', {
      p_user_id: userId,
      p_bytes: fileSize,
    });
  },

  async listFiles(userId: string, category?: string) {
    let query = supabase
      .from('files')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (category && category !== 'all') {
      query = query.eq('category', category);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  },

  async getStorageBreakdown(userId: string) {
    const { data, error } = await supabase
      .from('files')
      .select('category, size')
      .eq('user_id', userId);

    if (error) throw error;

    const breakdown: Record<string, number> = {
      photo: 0, video: 0, document: 0, audio: 0, other: 0,
    };

    (data ?? []).forEach((f) => {
      breakdown[f.category] = (breakdown[f.category] ?? 0) + f.size;
    });

    return breakdown;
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
    const e1 = lookup[base64.charCodeAt(i)];
    const e2 = lookup[base64.charCodeAt(i + 1)];
    const e3 = lookup[base64.charCodeAt(i + 2)];
    const e4 = lookup[base64.charCodeAt(i + 3)];

    buffer[p++] = (e1 << 2) | (e2 >> 4);
    if (p < bufferLength) buffer[p++] = ((e2 & 15) << 4) | (e3 >> 2);
    if (p < bufferLength) buffer[p++] = ((e3 & 3) << 6) | (e4 & 63);
  }

  return buffer;
}

// Re-export category helpers for convenience
export { CATEGORY_ICONS, CATEGORY_COLORS, CATEGORY_DIM } from '../constants/theme';

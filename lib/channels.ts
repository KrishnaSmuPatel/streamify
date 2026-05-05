import { supabase } from './supabase';

export const ChannelService = {
  async createChannel(
    ownerId: string,
    name: string,
    description: string,
    isPublic: boolean
  ) {
    const approvalExpiry = new Date();
    approvalExpiry.setDate(approvalExpiry.getDate() + 7);

    const { data: channel, error: channelError } = await supabase
      .from('channels')
      .insert({
        owner_id: ownerId,
        name,
        description,
        is_public: isPublic,
        status: isPublic ? 'pending' : 'active',
        approval_expires_at: isPublic ? approvalExpiry.toISOString() : null,
      })
      .select()
      .single();

    if (channelError) throw channelError;

    // Auto-join owner as owner
    await supabase.from('channel_members').insert({
      channel_id: channel.id,
      user_id: ownerId,
      role: 'owner',
    });

    return channel;
  },

  async getMyChannels(userId: string) {
    const { data, error } = await supabase
      .from('channels')
      .select(`
        *,
        channel_members!inner(role)
      `)
      .eq('channel_members.user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data ?? [];
  },

  async getDiscoverChannels(userId: string) {
    const { data, error } = await supabase
      .from('channels')
      .select('*')
      .eq('is_public', true)
      .eq('status', 'active')
      .not('owner_id', 'eq', userId)
      .order('member_count', { ascending: false })
      .limit(20);

    if (error) throw error;
    return data ?? [];
  },

  async joinChannel(channelId: string, userId: string) {
    const { error } = await supabase.from('channel_members').insert({
      channel_id: channelId,
      user_id: userId,
      role: 'member',
    });
    if (error) throw error;

    await supabase.rpc('increment_channel_members', { p_channel_id: channelId });
  },

  async leaveChannel(channelId: string, userId: string) {
    const { error } = await supabase
      .from('channel_members')
      .delete()
      .eq('channel_id', channelId)
      .eq('user_id', userId);
    if (error) throw error;
  },

  async deleteChannel(channelId: string) {
    const { error } = await supabase
      .from('channels')
      .delete()
      .eq('id', channelId);
    if (error) throw error;
  },

  async reportContent(channelId: string, reporterId: string, reason: string) {
    const { error } = await supabase.from('content_reports').insert({
      channel_id: channelId,
      reporter_id: reporterId,
      reason,
      status: 'pending',
    });
    if (error) throw error;
  },

  getDaysRemaining(approvalExpiresAt: string | null): number {
    if (!approvalExpiresAt) return 0;
    const diff = new Date(approvalExpiresAt).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  },
};

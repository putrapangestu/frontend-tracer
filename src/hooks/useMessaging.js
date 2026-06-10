import { useState, useCallback, useRef } from 'react';
import { alumniApi } from '../api/alumni';
import { STORAGE_BASE_URL } from '../api/axios';
import toast from 'react-hot-toast';
import { parseLowonganChatPayload } from '../utils/share';

export function getImageUrl(path) {
  if (!path) return null;
  if (path.startsWith('http')) return path;

  const base = (STORAGE_BASE_URL || '').replace(/\/+$/, '');
  const normalizedPath = String(path)
    .replace(/^\/+/, '')
    .replace(/^storage\//, '');

  return `${base}/${normalizedPath}`;
}

export function getAvatarUrl(conversation) {
  if (conversation?.type === 'group') {
    const name = conversation.group_name || 'Grup';
    return conversation.group_avatar
      ? getImageUrl(conversation.group_avatar)
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=e0e7ff&color=4f46e5`;
  }
  const foto = getImageUrl(conversation?.contact?.foto);
  const name = conversation?.contact?.nama_alumni || 'User';
  return foto || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=e0e7ff&color=4f46e5`;
}

export function getDisplayName(conversation) {
  if (conversation?.type === 'group') return conversation.group_name || 'Grup';
  return conversation?.contact?.nama_alumni || 'User';
}

export function getLastMessagePreview(conv) {
  const lm = conv?.last_message;
  if (!lm) return '';
  const prefix = conv.type === 'group' ? `${lm.sender?.nama_alumni || 'User'}: ` : '';
  const lowonganPayload = parseLowonganChatPayload(lm.body);
  if (lowonganPayload) return prefix + `Lowongan: ${lowonganPayload.judul || 'Detail'}`;
  if (lm.type === 'image') return prefix + '🖼️ Foto';
  if (lm.type === 'file') return prefix + '📎 ' + (lm.file_name || 'File');
  if (lm.type === 'gif') return prefix + '🎬 GIF';
  if (lm.type === 'system') return lm.body || '';
  return prefix + (lm.body || '');
}

export function formatTime(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  const now = new Date();
  const diff = now - d;
  if (diff < 86400000 && d.getDate() === now.getDate()) {
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }
  if (diff < 172800000) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function useMessaging(currentUserId) {
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [msgPagination, setMsgPagination] = useState({ currentPage: 1, lastPage: 1 });
  const [sending, setSending] = useState(false);
  const typingTimerRef = useRef(null);

  const sortConversations = useCallback((list = []) => {
    return [...list].sort((a, b) => {
      const aPin = a.settings?.is_pinned ? 1 : 0;
      const bPin = b.settings?.is_pinned ? 1 : 0;
      if (aPin !== bPin) return bPin - aPin;
      const aTime = a.last_message?.created_at || a.created_at || '';
      const bTime = b.last_message?.created_at || b.created_at || '';
      return bTime.localeCompare(aTime);
    });
  }, []);

  const updateConversationInState = useCallback((convId, updater) => {
    setConversations(prev => {
      const next = prev.map(c => (c.id_conversation === convId ? updater(c) : c));
      return sortConversations(next);
    });

    setActiveConversation(prev => {
      if (!prev || prev.id_conversation !== convId) return prev;
      return updater(prev);
    });
  }, [sortConversations]);

  const fetchConversations = useCallback(async (search = '', silent = false) => {
    if (!silent) setLoadingConversations(true);
    try {
      const res = await alumniApi.getConversations({ search: search || undefined, per_page: 50 });
      const d = res.data?.data;
      setConversations(d?.data || d || []);
    } catch (err) {
      console.error('Failed to fetch conversations:', err);
    } finally {
      if (!silent) setLoadingConversations(false);
    }
  }, []);

  const fetchMessages = useCallback(async (convId, page = 1, append = false, silent = false) => {
    if (!silent) setLoadingMessages(true);
    try {
      const res = await alumniApi.getMessages(convId, { per_page: 30, page });
      const d = res.data?.data;
      const newMsgs = (d?.data || d || []).reverse();
      setMessages(prev => {
        if (silent) {
          // Keep local optimistic messages that are still sending or failed
          const optimisticMsgs = prev.filter(m => m.status === 'sending' || m.status === 'error');
          // Filter out those that are already in the returned payload
          const filteredOptimistic = optimisticMsgs.filter(om => 
            !newMsgs.some(nm => nm.body === om.body && nm.type === om.type)
          );
          return [...newMsgs, ...filteredOptimistic];
        }
        return append ? [...newMsgs, ...prev] : newMsgs;
      });
      setMsgPagination({ currentPage: d?.current_page || 1, lastPage: d?.last_page || 1 });
      // Mark as read
      alumniApi.markConversationAsRead(convId).then(() => {
        window.dispatchEvent(new CustomEvent('local:message.read_cleared'));
      }).catch(() => {});
    } catch (err) {
      console.error('Failed to fetch messages:', err);
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, []);

  const selectConversation = useCallback(async (conv) => {
    setActiveConversation(conv);
    setMessages([]);
    await fetchMessages(conv.id_conversation);
    // Update unread locally
    setConversations(prev => prev.map(c =>
      c.id_conversation === conv.id_conversation ? { ...c, unread_count: 0 } : c
    ));
  }, [fetchMessages]);

  const sendMessage = useCallback(async (convId, data) => {
    setSending(true);

    // 1. Construct the optimistic message
    const tempId = `temp-${Date.now()}`;
    const isFormData = data instanceof FormData;
    let bodyText = '';
    let msgType = 'text';
    let fileName = null;

    if (isFormData) {
      bodyText = data.get('body') || '';
      const fileObj = data.get('file');
      if (fileObj) {
        fileName = fileObj.name;
        msgType = fileObj.type.startsWith('image/') ? 'image' : 'file';
      }
    } else {
      bodyText = data.body || '';
      msgType = data.type || 'text';
      fileName = data.file_name || null;
    }

    // Attempt to get user details from localStorage to populate the sender
    let sender = { id_users: currentUserId };
    try {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        const u = JSON.parse(storedUser);
        sender = {
          id_users: currentUserId,
          id_alumni: u.id_alumni || u.id || currentUserId,
          nama_alumni: u.nama_alumni || u.nama || 'Saya',
          foto: u.foto || null,
        };
      }
    } catch (e) {
      console.error('Failed to parse user for optimistic message:', e);
    }

    const optimisticMsg = {
      id_message: tempId,
      id_conversation: convId,
      body: bodyText,
      type: msgType,
      file_name: fileName,
      created_at: new Date().toISOString(),
      sender,
      status: 'sending', // temporary status indicator
    };

    // 2. Append optimistic message to list and update conversation's last message
    setMessages(prev => [...prev, optimisticMsg]);
    setConversations(prev => {
      const updated = prev.map(c => {
        if (c.id_conversation === convId) {
          return {
            ...c,
            last_message: optimisticMsg,
          };
        }
        return c;
      });
      return sortConversations(updated);
    });

    try {
      const res = await alumniApi.sendMessage(convId, data);
      const msg = res.data?.data;
      if (msg) {
        // Replace optimistic message with actual message returned from server
        setMessages(prev => prev.map(m => m.id_message === tempId ? msg : m));
        // Update conversation list with actual message details
        setConversations(prev => {
          const updated = prev.map(c => {
            if (c.id_conversation === convId) {
              return {
                ...c,
                last_message: {
                  id_message: msg.id_message,
                  type: msg.type,
                  body: msg.body,
                  file_name: msg.file_name,
                  created_at: msg.created_at,
                  sender: msg.sender,
                },
              };
            }
            return c;
          });
          return sortConversations(updated);
        });
      }
      return msg;
    } catch (err) {
      // Mark the optimistic message as failed
      setMessages(prev => prev.map(m => m.id_message === tempId ? { ...m, status: 'error' } : m));
      toast.error(err.response?.data?.message || 'Gagal mengirim pesan');
      throw err;
    } finally {
      setSending(false);
    }
  }, [currentUserId, sortConversations]);

  const createGroupConversation = useCallback(async ({ group_name, participant_ids = [], group_avatar, avatar }) => {
    try {
      const formData = new FormData();
      formData.append('group_name', group_name);
      participant_ids.forEach((id) => formData.append('participants[]', id));
      if (avatar || group_avatar) formData.append('avatar', avatar || group_avatar);

      const res = await alumniApi.createGroupConversation(formData);
      const conversation = res.data?.data;
      if (conversation) {
        setConversations(prev => sortConversations([conversation, ...prev.filter(c => c.id_conversation !== conversation.id_conversation)]));
      }
      toast.success('Grup berhasil dibuat');
      return conversation;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal membuat grup');
      throw err;
    }
  }, [sortConversations]);

  const updateGroupConversation = useCallback(async (convId, { group_name, participant_ids, group_avatar, avatar }) => {
    try {
      const formData = new FormData();
      if (group_name !== undefined) formData.append('group_name', group_name);
      if (Array.isArray(participant_ids)) {
        participant_ids.forEach((id) => formData.append('participants[]', id));
      }
      if (avatar || group_avatar) formData.append('avatar', avatar || group_avatar);

      const res = await alumniApi.updateGroupConversation(convId, formData);
      const updatedConversation = res.data?.data;
      if (updatedConversation) {
        updateConversationInState(convId, (c) => ({ ...c, ...updatedConversation }));
      }
      toast.success('Informasi grup diperbarui');
      return updatedConversation;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui grup');
      throw err;
    }
  }, [updateConversationInState]);

  const refreshConversationDetail = useCallback(async (convId) => {
    try {
      const res = await alumniApi.getConversation(convId);
      const detail = res.data?.data;
      if (!detail) return null;

      setConversations(prev => sortConversations(prev.map(c => c.id_conversation === convId ? { ...c, ...detail } : c)));
      setActiveConversation(prev => prev?.id_conversation === convId ? { ...prev, ...detail } : prev);
      return detail;
    } catch (err) {
      console.error('Failed to refresh conversation detail:', err);
      return null;
    }
  }, [sortConversations]);

  const deleteMessage = useCallback(async (msgId) => {
    try {
      await alumniApi.deleteMessage(msgId);
      setMessages(prev => prev.filter(m => m.id_message !== msgId));
      toast.success('Pesan dihapus');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menghapus pesan');
    }
  }, []);

  const togglePin = useCallback(async (convId) => {
    try {
      const res = await alumniApi.togglePinConversation(convId);
      const isPinned = res.data?.data?.is_pinned;
      updateConversationInState(convId, (c) => ({ ...c, settings: { ...c.settings, is_pinned: isPinned } }));
      toast.success(isPinned ? 'Disematkan' : 'Sematan dihapus');
    } catch (err) {
      toast.error('Gagal mengubah pin');
    }
  }, [updateConversationInState]);

  const toggleMute = useCallback(async (convId) => {
    try {
      const res = await alumniApi.toggleMuteConversation(convId);
      const isMuted = res.data?.data?.is_muted;
      updateConversationInState(convId, (c) => ({ ...c, settings: { ...c.settings, is_muted: isMuted } }));
      toast.success(isMuted ? 'Notifikasi dimatikan' : 'Notifikasi diaktifkan');
    } catch (err) {
      toast.error('Gagal mengubah notifikasi');
    }
  }, [updateConversationInState]);

  const deleteConversation = useCallback(async (convId) => {
    try {
      await alumniApi.deleteConversation(convId);
      setConversations(prev => prev.filter(c => c.id_conversation !== convId));
      if (activeConversation?.id_conversation === convId) {
        setActiveConversation(null);
        setMessages([]);
      }
      toast.success('Percakapan dihapus');
      return true;
    } catch (err) {
      toast.error('Gagal menghapus');
      return false;
    }
  }, [activeConversation]);

  const clearMessages = useCallback(async (convId) => {
    try {
      await alumniApi.clearMessages(convId);
      if (activeConversation?.id_conversation === convId) {
        setMessages([]);
      }
      setConversations(prev => prev.map(c => {
        if (c.id_conversation === convId) {
          return {
            ...c,
            latest_message: null,
            unread_count: 0
          };
        }
        return c;
      }));
      toast.success('Pesan dibersihkan');
      return true;
    } catch (err) {
      toast.error('Gagal membersihkan pesan');
      return false;
    }
  }, [activeConversation]);

  const leaveGroup = useCallback(async (convId) => {
    try {
      await alumniApi.leaveConversation(convId);
      setConversations(prev => prev.filter(c => c.id_conversation !== convId));
      if (activeConversation?.id_conversation === convId) {
        setActiveConversation(null);
        setMessages([]);
      }
      toast.success('Berhasil keluar dari grup');
    } catch (err) {
      toast.error('Gagal keluar grup');
    }
  }, [activeConversation]);

  const emitTyping = useCallback((convId, isTyping) => {
    alumniApi.sendTypingIndicator(convId, isTyping).catch(() => {});
  }, []);

  const handleTypingInput = useCallback((convId) => {
    emitTyping(convId, true);
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => emitTyping(convId, false), 2000);
  }, [emitTyping]);

  // Handle realtime events
  const handleRealtimeMessage = useCallback((data) => {
    const msg = data?.message;
    const convId = data?.conversation_id || msg?.id_conversation;
    if (!msg || !convId) return;

    // Add message if viewing this conversation
    if (activeConversation?.id_conversation === convId && msg.sender?.id_users !== currentUserId) {
      setMessages(prev => {
        if (prev.find(m => m.id_message === msg.id_message)) return prev;
        return [...prev, msg];
      });
      alumniApi.markConversationAsRead(convId).then(() => {
        window.dispatchEvent(new CustomEvent('local:message.read_cleared'));
      }).catch(() => {});
    }

    // Update conversation list
    setConversations(prev => {
      let found = false;
      const updated = prev.map(c => {
        if (c.id_conversation === convId) {
          found = true;
          const isActive = activeConversation?.id_conversation === convId;
          return {
            ...c,
            last_message: { id_message: msg.id_message, type: msg.type, body: msg.body, file_name: msg.file_name, created_at: msg.created_at, sender: msg.sender },
            unread_count: isActive ? 0 : (c.unread_count || 0) + 1,
          };
        }
        return c;
      });
      if (!found) fetchConversations();
      return updated;
    });
  }, [activeConversation, currentUserId, fetchConversations]);

  const handleRealtimeDelete = useCallback((data) => {
    const msgId = data?.message_id;
    if (msgId) setMessages(prev => prev.filter(m => m.id_message !== msgId));
  }, []);

  const handleRealtimeRead = useCallback((data) => {
    const convId = data?.conversation_id;
    const readerId = data?.read_by_user_id;
    const readAt = data?.read_at;
    if (!convId || !readerId || !readAt) return;

    setConversations(prev => prev.map(c => {
      if (c.id_conversation === convId) {
        if (c.type === 'private' && c.contact?.id_users === readerId) {
          return { ...c, contact: { ...c.contact, last_read_at: readAt } };
        } else if (c.type === 'group') {
          return {
            ...c,
            participants: c.participants?.map(p => p.id_users === readerId ? { ...p, last_read_at: readAt } : p)
          };
        }
      }
      return c;
    }));

    setActiveConversation(prev => {
      if (!prev || prev.id_conversation !== convId) return prev;
      if (prev.type === 'private' && prev.contact?.id_users === readerId) {
        return { ...prev, contact: { ...prev.contact, last_read_at: readAt } };
      } else if (prev.type === 'group') {
        return {
          ...prev,
          participants: prev.participants?.map(p => p.id_users === readerId ? { ...p, last_read_at: readAt } : p)
        };
      }
      return prev;
    });
  }, []);

  return {
    conversations, messages, activeConversation, loadingConversations, loadingMessages, sending, msgPagination,
    fetchConversations, fetchMessages, selectConversation, sendMessage, deleteMessage,
    createGroupConversation, updateGroupConversation, refreshConversationDetail,
    togglePin, toggleMute, deleteConversation, clearMessages, leaveGroup, handleTypingInput,
    handleRealtimeMessage, handleRealtimeDelete, handleRealtimeRead,
    setActiveConversation, setMessages, setConversations,
  };
}

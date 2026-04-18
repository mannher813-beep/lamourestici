import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';

export function Matches() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [matches, setMatches] = useState<any[]>([]);
  const [newMatches, setNewMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return 'Hier';
    }
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  useEffect(() => {
    const handleOnlineUsers = (e: any) => {
      setOnlineUsers(e.detail);
    };

    window.addEventListener('online-users-changed', handleOnlineUsers);
    return () => window.removeEventListener('online-users-changed', handleOnlineUsers);
  }, []);

  useEffect(() => {
    const fetchMatches = async () => {
      if (!user) return;
      
      try {
        setLoading(true);
        
        // 1. Fetch matches
        const { data: matchData, error: matchError } = await supabase
          .from('matches')
          .select('*')
          .or(`user_1.eq.${user.id},user_2.eq.${user.id}`);
          
        if (matchError) throw matchError;

        // 2. Fetch all unique conversation partners from messages
        const { data: messagePartnersData, error: msgError } = await supabase
          .from('messages')
          .select('sender_id, receiver_id')
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);

        if (msgError) throw msgError;

        // Extract unique partner IDs
        const partnerIds = new Set<string>();
        messagePartnersData?.forEach(msg => {
          if (msg.sender_id !== user.id) partnerIds.add(msg.sender_id);
          if (msg.receiver_id !== user.id) partnerIds.add(msg.receiver_id);
        });

        // Also add IDs from matches
        matchData?.forEach(match => {
          const otherId = match.user_1 === user.id ? match.user_2 : match.user_1;
          partnerIds.add(otherId);
        });

        if (partnerIds.size === 0) {
          setMatches([]);
          setNewMatches([]);
          return;
        }

        // 3. For each unique partner, fetch profile and last message
        const allConversations = await Promise.all(
          Array.from(partnerIds).map(async (otherUserId) => {
            // Fetch profile
            const { data: profileData } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', otherUserId)
              .single();

            if (!profileData) return null;

            // Fetch last message
            const { data: lastMsgData } = await supabase
              .from('messages')
              .select('*')
              .or(`and(sender_id.eq.${user.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${user.id})`)
              .order('created_at', { ascending: false })
              .limit(1);

            const lastMsg = lastMsgData?.[0];
            const hasMessages = !!lastMsg;

            // Find if there's a match entry
            const matchEntry = matchData?.find(m => 
              (m.user_1 === user.id && m.user_2 === otherUserId) || 
              (m.user_1 === otherUserId && m.user_2 === user.id)
            );
              
            return {
              id: matchEntry?.id || `new-${otherUserId}`,
              user: profileData,
              lastMessage: lastMsg ? lastMsg.content : 'Nouvelle conversation',
              time: lastMsg ? formatTime(lastMsg.created_at) : 'Maintenant',
              lastMessageTime: lastMsg ? lastMsg.created_at : (matchEntry?.created_at || new Date(0).toISOString()),
              unread: lastMsg ? (lastMsg.receiver_id === user.id && !lastMsg.is_read) : false,
              hasMessages,
              isMatch: !!matchEntry
            };
          })
        );

        const validConvs = allConversations.filter((c): c is any => c !== null);
        
        // Active conversations: anyone we have messages with
        setMatches(validConvs.filter(c => c.hasMessages).sort((a, b) => {
          const timeA = new Date(a.lastMessageTime).getTime();
          const timeB = new Date(b.lastMessageTime).getTime();
          return timeB - timeA;
        }));

        // New matches: matched but no messages yet
        setNewMatches(validConvs.filter(c => c.isMatch && !c.hasMessages));
        
      } catch (error) {
        console.error('Error fetching matches:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchMatches();

    // Subscribe to new messages to update the list in real-time
    const channel = supabase
      .channel('matches-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => fetchMatches()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'matches' },
        () => fetchMatches()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="px-6 pt-8 pb-4">
        <h1 className="text-3xl font-bold text-rose-950 mb-6">Messages</h1>
        
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-rose-300" />
          <input 
            type="text" 
            placeholder="Rechercher une discussion..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-rose-50 border-none rounded-2xl py-3 pl-12 pr-4 text-rose-900 placeholder:text-rose-300 focus:ring-2 focus:ring-pink-200 outline-none"
          />
        </div>
        
        <h2 className="text-sm font-semibold text-rose-400 uppercase tracking-wider mb-4">
          Nouveaux Matchs
        </h2>
        
        {loading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="w-6 h-6 text-pink-500 animate-spin" />
          </div>
        ) : newMatches.length === 0 ? (
          <p className="text-rose-500 text-sm italic mb-4">Aucun nouveau match pour le moment.</p>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
            {newMatches.map(match => (
              <div 
                key={match.id}
                onClick={() => navigate(`/chat/new-${match.user.id}`)}
                className="flex flex-col items-center gap-2 min-w-[72px] cursor-pointer"
              >
                <div className="w-16 h-16 rounded-full border-2 border-pink-500 p-0.5 relative">
                  <img 
                    src={match.user.photo_url || 'https://picsum.photos/seed/placeholder/200/200'} 
                    alt={match.user.display_name} 
                    className="w-full h-full rounded-full object-cover"
                  />
                  {onlineUsers.has(match.user.id) && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>
                  )}
                </div>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/user/${match.user.id}`);
                  }}
                  className="text-xs font-medium text-rose-900 truncate w-full text-center flex items-center justify-center gap-1 hover:underline"
                >
                  {match.user.display_name}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      
      <div className="flex-1 overflow-y-auto px-6">
        <h2 className="text-sm font-semibold text-rose-400 uppercase tracking-wider mb-4">
          Messages
        </h2>
        
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-8 h-8 text-pink-500 animate-spin" />
          </div>
        ) : matches.length === 0 ? (
          <p className="text-rose-500 text-sm italic text-center py-8">Vos conversations apparaîtront ici.</p>
        ) : (
          <div className="space-y-4">
            {matches.map(match => (
            <div 
              key={match.id}
              onClick={() => navigate(`/chat/${match.id}`)}
              className="w-full flex items-center gap-4 p-2 rounded-2xl hover:bg-rose-50 transition-colors text-left cursor-pointer"
            >
              <div className="relative">
                <img 
                  src={match.user.photo_url} 
                  alt={match.user.display_name} 
                  className="w-14 h-14 rounded-full object-cover"
                />
                {onlineUsers.has(match.user.id) && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline mb-1">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/user/${match.user.id}`);
                    }}
                    className="font-semibold text-rose-950 truncate flex items-center gap-1.5 hover:underline"
                  >
                    {match.user.display_name}
                  </button>
                  <span className="text-xs text-rose-400 shrink-0">
                    {match.time}
                  </span>
                </div>
                <p className={`text-sm truncate ${match.unread ? 'text-rose-900 font-medium' : 'text-rose-500'}`}>
                  {match.lastMessage}
                </p>
              </div>
              {match.unread && (
                <div className="w-2.5 h-2.5 bg-pink-500 rounded-full shrink-0" />
              )}
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  );
}

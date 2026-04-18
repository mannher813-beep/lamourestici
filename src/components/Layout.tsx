import { useEffect, useRef, useState } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Heart, MessageCircle, User as UserIcon, Compass, HeartHandshake, Globe, Star, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { playNotificationSound, SoundType } from '../lib/notificationSounds';
import { PWAInstallBanner } from './PWAInstallBanner';
import { motion, AnimatePresence } from 'motion/react';

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, updateProfile } = useAuth();
  const locationRequested = useRef(false);
  
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadLikesCount, setUnreadLikesCount] = useState(0);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [newMatch, setNewMatch] = useState<any>(null);
  const [showMatchBanner, setShowMatchBanner] = useState(false);
  
  const hideFloatingDonation = location.pathname === '/profile' || location.pathname === '/donation' || location.pathname === '/settings';

  // Gestion de la présence (Online/Offline) et des messages non lus
  useEffect(() => {
    if (!user) return;

    // 1. Compter les messages non lus
    const fetchUnreadCount = async () => {
      const { count, error } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('receiver_id', user.id)
        .eq('is_read', false);
      
      if (!error) setUnreadCount(count || 0);
    };

    // 1b. Compter les likes non vus
    const fetchUnreadLikesCount = async () => {
      try {
        const { count, error } = await supabase
          .from('likes')
          .select('*', { count: 'exact', head: true })
          .eq('to_user_id', user.id)
          .eq('is_read', false);
        
        if (!error) setUnreadLikesCount(count || 0);
      } catch (e) {
        console.error("Likes is_read column might be missing:", e);
      }
    };

    fetchUnreadCount();
    fetchUnreadLikesCount();

    // 2. S'abonner aux nouveaux messages et aux changements de statut "lu"
    const msgChannel = supabase
      .channel('unread-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => fetchUnreadCount()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'likes' },
        () => fetchUnreadLikesCount()
      )
      .subscribe();

    // 3. Gestion de la présence (Online)
    const presenceChannel = supabase.channel('online-users', {
      config: {
        presence: {
          key: user.id,
        },
      },
    });

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        const onlineIds = new Set(Object.keys(state));
        setOnlineUsers(onlineIds);
        // Dispatch event for other components to use
        window.dispatchEvent(new CustomEvent('online-users-changed', { detail: onlineIds }));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      supabase.removeChannel(msgChannel);
      supabase.removeChannel(presenceChannel);
    };
  }, [user]);

  // Demander la permission pour les notifications et écouter les nouveaux messages
  useEffect(() => {
    if (!user) return;

    // Demander la permission pour les notifications
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    // Écouter les nouveaux messages en temps réel
    const channel = supabase
      .channel('global-notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`
        },
        async (payload) => {
          const newMessage = payload.new;
          
          // Ne pas notifier si on est déjà sur la page de chat avec cette personne
          const isCurrentChat = (newMessage.match_id && location.pathname.includes(`/chat/${newMessage.match_id}`)) || 
                                location.pathname.includes(`/chat/new-${newMessage.sender_id}`);
          
          if (isCurrentChat) return;

          // Jouer le son préféré de l'utilisateur
          playNotificationSound((profile?.notification_sound as SoundType) || 'default');

          // Afficher la notification push
          if ('Notification' in window && Notification.permission === 'granted') {
            // Récupérer le nom de l'expéditeur
            const { data: senderProfile } = await supabase
              .from('profiles')
              .select('display_name')
              .eq('id', newMessage.sender_id)
              .single();

            const senderName = senderProfile?.display_name || 'Nouveau message';
            
            const notification = new Notification(senderName, {
              body: newMessage.content,
              icon: '/favicon.ico', // Assurez-vous d'avoir une icône
              badge: '/favicon.ico'
            });

            notification.onclick = () => {
              window.focus();
              navigate(`/chat/${newMessage.match_id}`);
              notification.close();
            };
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, location.pathname, navigate]);

  // Écouter les nouveaux matchs en temps réel
  useEffect(() => {
    if (!user) return;

    const matchChannel = supabase
      .channel('match-notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'matches'
        },
        async (payload) => {
          const match = payload.new;
          if (match.user_1 === user.id || match.user_2 === user.id) {
            const otherId = match.user_1 === user.id ? match.user_2 : match.user_1;
            
            // Récupérer les infos de l'autre utilisateur
            const { data: otherProfile } = await supabase
              .from('profiles')
              .select('display_name, photo_url')
              .eq('id', otherId)
              .single();

            if (otherProfile) {
              setNewMatch({ ...otherProfile, id: otherId, match_id: match.id });
              setShowMatchBanner(true);
              playNotificationSound('match');

              // Cacher automatiquement après 8 secondes
              setTimeout(() => {
                setShowMatchBanner(false);
              }, 8000);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(matchChannel);
    };
  }, [user]);

  // Localisation automatique à l'ouverture
  useEffect(() => {
    if (!user || locationRequested.current) return;
    
    const updateLocation = () => {
      if (!navigator.geolocation) return;

      locationRequested.current = true;
      
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const { latitude, longitude } = position.coords;
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
            const data = await response.json();
            
            const city = data.address.city || data.address.town || data.address.village || '';
            const country = data.address.country || '';
            const locationString = [city, country].filter(Boolean).join(', ');
            
            if (locationString) {
              await updateProfile({ location: locationString });
            }
          } catch (error) {
            console.error("Erreur lors de la localisation automatique:", error);
          }
        },
        (error) => {
          console.error("Géolocalisation refusée ou erreur:", error);
        },
        { timeout: 10000 } // Ne pas bloquer indéfiniment
      );
    };

    updateLocation();
  }, [user, updateProfile]);

  return (
    <div className="flex flex-col h-[100dvh] max-w-md mx-auto bg-rose-50 overflow-hidden relative shadow-2xl sm:rounded-3xl sm:h-[850px] sm:my-8 border border-rose-100">
      <PWAInstallBanner />
      
      {/* Match Banner Notification */}
      <AnimatePresence>
        {showMatchBanner && newMatch && (
          <motion.div
            initial={{ y: -100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -100, opacity: 0 }}
            className="absolute top-4 left-4 right-4 z-[100] bg-white rounded-2xl shadow-2xl border border-pink-100 p-3 flex items-center gap-3 cursor-pointer"
            onClick={() => {
              setShowMatchBanner(false);
              navigate(`/chat/${newMatch.match_id}`);
            }}
          >
            <div className="relative">
              <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-pink-500">
                <img src={newMatch.photo_url} alt={newMatch.display_name} className="w-full h-full object-cover" />
              </div>
              <div className="absolute -bottom-1 -right-1 bg-pink-500 rounded-full p-1 border-2 border-white">
                <Heart className="w-3 h-3 text-white fill-current" />
              </div>
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-bold text-rose-950">Nouveau Match !</h4>
              <p className="text-xs text-rose-500">Vous avez un match avec {newMatch.display_name}. Discutez maintenant !</p>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setShowMatchBanner(false);
              }}
              className="p-1 text-rose-300 hover:text-rose-500"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 overflow-hidden relative">
        <Outlet />
      </main>
      
      {!hideFloatingDonation && (
        <button
          onClick={() => navigate('/donation')}
          className="absolute bottom-32 right-6 w-14 h-14 bg-gradient-to-tr from-pink-500 to-rose-400 rounded-full flex items-center justify-center shadow-lg shadow-pink-300 text-white hover:scale-105 active:scale-95 transition-transform z-50"
          aria-label="Faire un don"
        >
          <HeartHandshake className="w-7 h-7" />
        </button>
      )}

      <nav className="bg-white border-t border-rose-100 px-6 py-4 flex justify-between items-center z-50 rounded-b-3xl">
        <NavLink 
          to="/" 
          className={({ isActive }) => cn(
            "flex flex-col items-center gap-1 transition-colors",
            isActive ? "text-pink-600" : "text-rose-300 hover:text-pink-400"
          )}
        >
          <Compass className="w-6 h-6" />
          <span className="text-[10px] font-medium">Découvrir</span>
        </NavLink>

        <NavLink 
          to="/feed" 
          className={({ isActive }) => cn(
            "flex flex-col items-center gap-1 transition-colors",
            isActive ? "text-pink-600" : "text-rose-300 hover:text-pink-400"
          )}
        >
          <Globe className="w-6 h-6" />
          <span className="text-[10px] font-medium">Actu</span>
        </NavLink>
        
        <NavLink 
          to="/likes" 
          className={({ isActive }) => cn(
            "flex flex-col items-center gap-1 transition-colors relative",
            isActive ? "text-pink-600" : "text-rose-300 hover:text-pink-400"
          )}
        >
          <div className="relative">
            <Heart className="w-6 h-6" />
            {unreadLikesCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border border-white">
                {unreadLikesCount > 9 ? '9+' : unreadLikesCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium">Likes</span>
        </NavLink>
        
        <NavLink 
          to="/messages" 
          className={({ isActive }) => cn(
            "flex flex-col items-center gap-1 transition-colors relative",
            isActive ? "text-pink-600" : "text-rose-300 hover:text-pink-400"
          )}
        >
          <div className="relative">
            <MessageCircle className="w-6 h-6" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border border-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium">Messages</span>
        </NavLink>
        
        <NavLink 
          to="/profile" 
          className={({ isActive }) => cn(
            "flex flex-col items-center gap-1 transition-colors",
            isActive ? "text-pink-600" : "text-rose-300 hover:text-pink-400"
          )}
        >
          <UserIcon className="w-6 h-6" />
          <span className="text-[10px] font-medium">Profil</span>
        </NavLink>
      </nav>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Heart, MessageSquare, Share2, Loader2, Globe, Lock } from 'lucide-react';
import { cn } from '../lib/utils';

interface Post {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  background_type?: string;
  privacy?: 'public' | 'matches';
  profiles: {
    display_name: string;
    photo_url: string;
  };
  user_has_liked?: boolean;
}

const POST_BACKGROUNDS = [
  { id: 'default', class: 'bg-rose-50/50', text: 'text-rose-900' },
  { id: 'pink', class: 'bg-gradient-to-br from-pink-500 to-rose-400', text: 'text-white' },
  { id: 'purple', class: 'bg-gradient-to-br from-purple-500 to-indigo-500', text: 'text-white' },
  { id: 'blue', class: 'bg-gradient-to-br from-blue-500 to-cyan-400', text: 'text-white' },
  { id: 'orange', class: 'bg-gradient-to-br from-orange-400 to-red-500', text: 'text-white' },
  { id: 'dark', class: 'bg-rose-950', text: 'text-rose-50' },
];

export function UserPosts({ userId, isPublic = false }: { userId: string, isPublic?: boolean }) {
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserPosts();
  }, [userId]);

  const fetchUserPosts = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('posts')
        .select(`
          *,
          profiles:user_id (display_name, photo_url)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (isPublic) {
        // Only show public posts if viewing someone else's profile
        // (In a real app, you'd check if they are matches to show 'matches' privacy posts)
        query = query.eq('privacy', 'public');
      }

      const { data, error } = await query;

      if (error) throw error;

      // Check if user has liked each post
      if (user) {
        const { data: userLikes } = await supabase
          .from('post_likes')
          .select('post_id')
          .eq('user_id', user.id);

        const likedPostIds = new Set(userLikes?.map(l => l.post_id) || []);

        const postsWithLikes = (data || []).map(post => ({
          ...post,
          user_has_liked: likedPostIds.has(post.id)
        }));
        setPosts(postsWithLikes);
      } else {
        setPosts(data || []);
      }
    } catch (error) {
      console.error('Error fetching user posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLikePost = async (postId: string, hasLiked: boolean) => {
    if (!user) return;

    try {
      if (hasLiked) {
        await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id);

        setPosts(posts.map(p => p.id === postId ? { 
          ...p, 
          user_has_liked: false, 
          likes_count: Math.max(0, p.likes_count - 1) 
        } : p));
      } else {
        await supabase
          .from('post_likes')
          .insert([{ post_id: postId, user_id: user.id }]);

        setPosts(posts.map(p => p.id === postId ? { 
          ...p, 
          user_has_liked: true, 
          likes_count: p.likes_count + 1 
        } : p));
      }
    } catch (error) {
      console.error('Error liking post:', error);
    }
  };

  const handleShare = (post: Post) => {
    if (navigator.share) {
      navigator.share({
        title: `Publication de ${post.profiles.display_name}`,
        text: post.content,
        url: window.location.href,
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(post.content);
      alert('Lien copié !');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="w-6 h-6 text-pink-500 animate-spin" />
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="text-center py-12 bg-white rounded-3xl border border-rose-100">
        <Globe className="w-10 h-10 text-rose-200 mx-auto mb-3" />
        <p className="text-rose-400 text-sm">Aucune publication pour le moment.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {posts.map((post) => (
        <div key={post.id} className="bg-white rounded-3xl shadow-sm border border-rose-100 overflow-hidden text-left">
          <div className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full overflow-hidden bg-rose-100">
                <img 
                  src={post.profiles.photo_url || 'https://picsum.photos/seed/placeholder/100/100'} 
                  alt={post.profiles.display_name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-rose-950 text-xs">{post.profiles.display_name}</h4>
                  {post.privacy === 'matches' && <Lock className="w-3 h-3 text-rose-400" />}
                </div>
                <p className="text-[9px] text-rose-400">
                  {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: fr })}
                </p>
              </div>
            </div>
          </div>

          <div className={cn(
            "px-6 py-8",
            POST_BACKGROUNDS.find(bg => bg.id === post.background_type)?.class || 'bg-white'
          )}>
            <p className={cn(
              "text-xs leading-relaxed whitespace-pre-wrap text-center font-medium",
              POST_BACKGROUNDS.find(bg => bg.id === post.background_type)?.text || 'text-rose-800'
            )}>
              {post.content}
            </p>
          </div>

          <div className="px-4 py-2 border-t border-rose-50 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => handleLikePost(post.id, !!post.user_has_liked)}
                className={cn(
                  "flex items-center gap-1 transition-colors",
                  post.user_has_liked ? "text-pink-500" : "text-rose-400 hover:text-pink-400"
                )}
              >
                <Heart className={cn("w-4 h-4", post.user_has_liked && "fill-current")} />
                <span className="text-[10px] font-bold">{post.likes_count}</span>
              </button>
              <div className="flex items-center gap-1 text-rose-400">
                <MessageSquare className="w-4 h-4" />
                <span className="text-[10px] font-bold">{post.comments_count}</span>
              </div>
            </div>
            <button 
              onClick={() => handleShare(post)}
              className="text-rose-400 hover:text-green-500 transition-colors"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

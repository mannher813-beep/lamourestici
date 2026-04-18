import { useState, useEffect } from 'react';
import { 
  Send, Heart, MessageSquare, Share2, MoreHorizontal, 
  User as UserIcon, Loader2, Plus, X, Globe, MessageCircle,
  Lock, Users, Palette, Check
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { cn } from '../lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';

const POST_BACKGROUNDS = [
  { id: 'default', class: 'bg-rose-50/50', text: 'text-rose-900' },
  { id: 'pink', class: 'bg-gradient-to-br from-pink-500 to-rose-400', text: 'text-white' },
  { id: 'purple', class: 'bg-gradient-to-br from-purple-500 to-indigo-500', text: 'text-white' },
  { id: 'blue', class: 'bg-gradient-to-br from-blue-500 to-cyan-400', text: 'text-white' },
  { id: 'orange', class: 'bg-gradient-to-br from-orange-400 to-red-500', text: 'text-white' },
  { id: 'dark', class: 'bg-rose-950', text: 'text-rose-50' },
];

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

interface Comment {
  id: string;
  user_id: string;
  post_id: string;
  content: string;
  created_at: string;
  likes_count: number;
  profiles: {
    display_name: string;
    photo_url: string;
  };
  user_has_liked?: boolean;
}

export function Feed() {
  const { user, profile } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [newPostContent, setNewPostContent] = useState('');
  const [backgroundType, setBackgroundType] = useState('default');
  const [privacy, setPrivacy] = useState<'public' | 'matches'>('public');
  const [isPosting, setIsPosting] = useState(false);
  const [showPostModal, setShowPostModal] = useState(false);
  const [activeCommentsPostId, setActiveCommentsPostId] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newCommentContent, setNewCommentContent] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [editingComment, setEditingComment] = useState<Comment | null>(null);
  const [editCommentContent, setEditCommentContent] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUpdatingComment, setIsUpdatingComment] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editBackgroundType, setEditBackgroundType] = useState('default');
  const [editPrivacy, setEditPrivacy] = useState<'public' | 'matches'>('public');

  useEffect(() => {
    fetchPosts();
  }, [user]);

  const fetchPosts = async () => {
    if (!user) return;
    try {
      setLoading(true);
      // Fetch posts with profile info
      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          profiles:user_id (display_name, photo_url)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch blocks to filter feed
      const { data: blocksData } = await supabase
        .from('blocks')
        .select('blocker_id, blocked_id')
        .or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`);

      const blockedIds = new Set(
        (blocksData || []).map(b => b.blocker_id === user.id ? b.blocked_id : b.blocker_id)
      );

      // Check if user has liked each post
      const { data: userLikes } = await supabase
        .from('post_likes')
        .select('post_id')
        .eq('user_id', user.id);

      const likedPostIds = new Set(userLikes?.map(l => l.post_id) || []);

      const postsWithLikes = (data || [])
        .filter(post => !blockedIds.has(post.user_id))
        .map(post => ({
          ...post,
          user_has_liked: likedPostIds.has(post.id)
        }));

      setPosts(postsWithLikes);
    } catch (error) {
      console.error('Error fetching posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePost = async () => {
    if (!user || !newPostContent.trim()) return;

    try {
      setIsPosting(true);
      const { data, error } = await supabase
        .from('posts')
        .insert([{
          user_id: user.id,
          content: newPostContent.trim(),
          background_type: backgroundType,
          privacy: privacy
        }])
        .select(`
          *,
          profiles:user_id (display_name, photo_url)
        `)
        .single();

      if (error) throw error;

      setPosts([data, ...posts]);
      setNewPostContent('');
      setShowPostModal(false);
    } catch (error) {
      console.error('Error creating post:', error);
      alert('Erreur lors de la publication.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleLikePost = async (postId: string, hasLiked: boolean) => {
    if (!user) return;

    try {
      if (hasLiked) {
        // Unlike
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
        // Like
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

  const fetchComments = async (postId: string) => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('post_comments')
        .select(`
          *,
          profiles:user_id (display_name, photo_url)
        `)
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Check if user has liked each comment
      const { data: userCommentLikes } = await supabase
        .from('comment_likes')
        .select('comment_id')
        .eq('user_id', user.id);

      const likedCommentIds = new Set(userCommentLikes?.map(l => l.comment_id) || []);

      const commentsWithLikes = (data || []).map(comment => ({
        ...comment,
        user_has_liked: likedCommentIds.has(comment.id)
      }));

      setComments(commentsWithLikes);
    } catch (error) {
      console.error('Error fetching comments:', error);
    }
  };

  const handleToggleComments = (postId: string) => {
    if (activeCommentsPostId === postId) {
      setActiveCommentsPostId(null);
      setComments([]);
    } else {
      setActiveCommentsPostId(postId);
      fetchComments(postId);
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!user || !newCommentContent.trim()) return;

    try {
      setIsCommenting(true);
      const { data, error } = await supabase
        .from('post_comments')
        .insert([{
          post_id: postId,
          user_id: user.id,
          content: newCommentContent.trim()
        }])
        .select(`
          *,
          profiles:user_id (display_name, photo_url)
        `)
        .single();

      if (error) throw error;

      setComments([...comments, { ...data, user_has_liked: false, likes_count: 0 }]);
      setNewCommentContent('');
      
      // Update comment count in posts list
      setPosts(posts.map(p => p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p));
    } catch (error) {
      console.error('Error adding comment:', error);
    } finally {
      setIsCommenting(false);
    }
  };

  const handleLikeComment = async (commentId: string, hasLiked: boolean) => {
    if (!user) return;

    try {
      if (hasLiked) {
        await supabase
          .from('comment_likes')
          .delete()
          .eq('comment_id', commentId)
          .eq('user_id', user.id);

        setComments(comments.map(c => c.id === commentId ? { 
          ...c, 
          user_has_liked: false, 
          likes_count: Math.max(0, c.likes_count - 1) 
        } : c));
      } else {
        await supabase
          .from('comment_likes')
          .insert([{ comment_id: commentId, user_id: user.id }]);

        setComments(comments.map(c => c.id === commentId ? { 
          ...c, 
          user_has_liked: true, 
          likes_count: c.likes_count + 1 
        } : c));
      }
    } catch (error) {
      console.error('Error liking comment:', error);
    }
  };

  const handleUpdateComment = async () => {
    if (!editingComment || !user || !editCommentContent.trim()) return;

    try {
      setIsUpdatingComment(true);
      const { error } = await supabase
        .from('post_comments')
        .update({ content: editCommentContent.trim() })
        .eq('id', editingComment.id)
        .eq('user_id', user.id);

      if (error) throw error;

      setComments(comments.map(c => c.id === editingComment.id ? { 
        ...c, 
        content: editCommentContent.trim() 
      } : c));
      
      setEditingComment(null);
      setEditCommentContent('');
    } catch (error) {
      console.error('Error updating comment:', error);
    } finally {
      setIsUpdatingComment(false);
    }
  };

  const handleUpdatePost = async () => {
    if (!editingPost || !user) return;

    try {
      setIsUpdating(true);
      const { error } = await supabase
        .from('posts')
        .update({
          background_type: editBackgroundType,
          privacy: editPrivacy
        })
        .eq('id', editingPost.id)
        .eq('user_id', user.id);

      if (error) throw error;

      setPosts(posts.map(p => p.id === editingPost.id ? { 
        ...p, 
        background_type: editBackgroundType,
        privacy: editPrivacy
      } : p));
      
      setShowEditModal(false);
      setEditingPost(null);
    } catch (error) {
      console.error('Error updating post:', error);
      alert('Erreur lors de la mise à jour.');
    } finally {
      setIsUpdating(false);
    }
  };

  const openEditModal = (post: Post) => {
    setEditingPost(post);
    setEditBackgroundType(post.background_type || 'default');
    setEditPrivacy(post.privacy || 'public');
    setShowEditModal(true);
  };

  const handleShare = (post: Post) => {
    if (navigator.share) {
      navigator.share({
        title: `Publication de ${post.profiles.display_name}`,
        text: post.content,
        url: window.location.href,
      }).catch(console.error);
    } else {
      // Fallback: Copy to clipboard
      navigator.clipboard.writeText(post.content);
      alert('Lien copié dans le presse-papier !');
    }
  };

  return (
    <div className="h-full flex flex-col bg-rose-50 overflow-y-auto pb-20">
      {/* Header */}
      <div className="bg-white px-6 py-4 flex items-center justify-between border-b border-rose-100 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-rose-950">Fil d'actualité</h1>
        <button 
          onClick={() => setShowPostModal(true)}
          className="w-10 h-10 bg-pink-500 rounded-full flex items-center justify-center text-white shadow-lg shadow-pink-200 hover:bg-pink-600 transition-colors"
        >
          <Plus className="w-6 h-6" />
        </button>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-pink-500 animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
          <div className="w-20 h-20 bg-rose-100 rounded-full flex items-center justify-center text-rose-300 mb-4">
            <Globe className="w-10 h-10" />
          </div>
          <h3 className="text-lg font-bold text-rose-900 mb-2">Aucune publication</h3>
          <p className="text-rose-500 text-sm">Soyez le premier à partager quelque chose avec la communauté !</p>
        </div>
      ) : (
        <div className="p-4 space-y-4">
          {posts.map((post) => (
            <div key={post.id} className="bg-white rounded-3xl shadow-sm border border-rose-100 overflow-hidden">
              {/* Post Header */}
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-rose-100 border border-rose-50">
                    <img 
                      src={post.profiles.photo_url || 'https://picsum.photos/seed/placeholder/100/100'} 
                      alt={post.profiles.display_name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-rose-950 text-sm">{post.profiles.display_name}</h4>
                      {post.privacy === 'matches' && <Lock className="w-3 h-3 text-rose-400" />}
                    </div>
                    <p className="text-[10px] text-rose-400">
                      {formatDistanceToNow(new Date(post.created_at), { addSuffix: true, locale: fr })}
                    </p>
                  </div>
                </div>
                {user?.id === post.user_id && (
                  <button 
                    onClick={() => openEditModal(post)}
                    className="text-rose-300 hover:text-rose-500 p-2"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Post Content */}
              <div className={cn(
                "px-6 py-8",
                POST_BACKGROUNDS.find(bg => bg.id === post.background_type)?.class || 'bg-white'
              )}>
                <p className={cn(
                  "text-sm leading-relaxed whitespace-pre-wrap text-center font-medium",
                  POST_BACKGROUNDS.find(bg => bg.id === post.background_type)?.text || 'text-rose-800'
                )}>
                  {post.content}
                </p>
              </div>

              {/* Post Actions */}
              <div className="px-4 py-3 border-t border-rose-50 flex items-center justify-between">
                <div className="flex items-center gap-6">
                  <button 
                    onClick={() => handleLikePost(post.id, !!post.user_has_liked)}
                    className={cn(
                      "flex items-center gap-1.5 transition-colors",
                      post.user_has_liked ? "text-pink-500" : "text-rose-400 hover:text-pink-400"
                    )}
                  >
                    <Heart className={cn("w-5 h-5", post.user_has_liked && "fill-current")} />
                    <span className="text-xs font-bold">{post.likes_count}</span>
                  </button>
                  <button 
                    onClick={() => handleToggleComments(post.id)}
                    className={cn(
                      "flex items-center gap-1.5 transition-colors",
                      activeCommentsPostId === post.id ? "text-blue-500" : "text-rose-400 hover:text-blue-400"
                    )}
                  >
                    <MessageSquare className="w-5 h-5" />
                    <span className="text-xs font-bold">{post.comments_count}</span>
                  </button>
                </div>
                <button 
                  onClick={() => handleShare(post)}
                  className="text-rose-400 hover:text-green-500 transition-colors"
                >
                  <Share2 className="w-5 h-5" />
                </button>
              </div>

              {/* Comments Section */}
              {activeCommentsPostId === post.id && (
                <div className="bg-rose-50/50 border-t border-rose-50 p-4 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="space-y-4 mb-4">
                    {comments.map((comment) => (
                      <div key={comment.id} className="flex gap-3">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-white shrink-0">
                          <img 
                            src={comment.profiles.photo_url || 'https://picsum.photos/seed/placeholder/100/100'} 
                            alt={comment.profiles.display_name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 bg-white rounded-2xl p-3 shadow-sm border border-rose-100">
                          <div className="flex justify-between items-center mb-1">
                            <h5 className="font-bold text-rose-950 text-[11px]">{comment.profiles.display_name}</h5>
                            <span className="text-[9px] text-rose-400">
                              {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true, locale: fr })}
                            </span>
                          </div>
                          {editingComment?.id === comment.id ? (
                            <div className="space-y-2">
                              <textarea 
                                value={editCommentContent}
                                onChange={(e) => setEditCommentContent(e.target.value)}
                                className="w-full bg-rose-50 border border-rose-100 rounded-xl p-2 text-xs text-rose-900 outline-none resize-none"
                                rows={2}
                                autoFocus
                              />
                              <div className="flex justify-end gap-2">
                                <button 
                                  onClick={() => setEditingComment(null)}
                                  className="text-[10px] text-rose-400 font-bold"
                                >
                                  Annuler
                                </button>
                                <button 
                                  onClick={handleUpdateComment}
                                  disabled={isUpdatingComment || !editCommentContent.trim()}
                                  className="text-[10px] text-pink-500 font-bold"
                                >
                                  {isUpdatingComment ? '...' : 'Enregistrer'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <p className="text-rose-800 text-xs">{comment.content}</p>
                              <div className="flex items-center gap-4 mt-2">
                                <button 
                                  onClick={() => handleLikeComment(comment.id, !!comment.user_has_liked)}
                                  className={cn(
                                    "flex items-center gap-1 text-[10px] font-bold transition-colors",
                                    comment.user_has_liked ? "text-pink-500" : "text-rose-400 hover:text-pink-400"
                                  )}
                                >
                                  <Heart className={cn("w-3 h-3", comment.user_has_liked && "fill-current")} />
                                  <span>{comment.likes_count > 0 ? comment.likes_count : 'J\'aime'}</span>
                                </button>
                                {user?.id === comment.user_id && (
                                  <button 
                                    onClick={() => {
                                      setEditingComment(comment);
                                      setEditCommentContent(comment.content);
                                    }}
                                    className="text-[10px] text-rose-400 font-bold hover:text-rose-600"
                                  >
                                    Modifier
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="Votre commentaire..."
                      value={newCommentContent}
                      onChange={(e) => setNewCommentContent(e.target.value)}
                      className="flex-1 bg-white border border-rose-100 rounded-xl px-4 py-2 text-xs text-rose-900 focus:ring-2 focus:ring-pink-200 outline-none"
                    />
                    <button 
                      onClick={() => handleAddComment(post.id)}
                      disabled={isCommenting || !newCommentContent.trim()}
                      className="w-10 h-10 bg-pink-500 rounded-xl flex items-center justify-center text-white disabled:opacity-50"
                    >
                      {isCommenting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Post Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-rose-950/40 backdrop-blur-sm">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 w-full max-w-md shadow-2xl animate-in slide-in-from-bottom-full duration-300">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-rose-950">Nouvelle publication</h3>
              <button 
                onClick={() => setShowPostModal(false)}
                className="p-2 text-rose-300 hover:text-rose-500"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex gap-4 mb-6">
              <div className="w-12 h-12 rounded-full overflow-hidden bg-rose-100 shrink-0">
                <img 
                  src={profile?.photo_url || 'https://picsum.photos/seed/placeholder/100/100'} 
                  alt="Moi"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 space-y-4">
                <textarea 
                  placeholder="Quoi de neuf ?"
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  className={cn(
                    "w-full border border-rose-100 rounded-2xl p-4 focus:ring-2 focus:ring-pink-200 outline-none resize-none h-32 transition-colors",
                    POST_BACKGROUNDS.find(bg => bg.id === backgroundType)?.class || 'bg-rose-50/50',
                    POST_BACKGROUNDS.find(bg => bg.id === backgroundType)?.text || 'text-rose-900'
                  )}
                  autoFocus
                />

                {/* Background Selector */}
                <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
                  <Palette className="w-4 h-4 text-rose-400 shrink-0" />
                  {POST_BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => setBackgroundType(bg.id)}
                      className={cn(
                        "w-8 h-8 rounded-full shrink-0 border-2 transition-all flex items-center justify-center",
                        bg.class,
                        backgroundType === bg.id ? "border-pink-500 scale-110" : "border-transparent"
                      )}
                    >
                      {backgroundType === bg.id && <Check className={cn("w-4 h-4", bg.text)} />}
                    </button>
                  ))}
                </div>

                {/* Privacy Selector */}
                <div className="flex items-center gap-3 pt-2">
                  <button 
                    onClick={() => setPrivacy('public')}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-colors",
                      privacy === 'public' ? "bg-pink-100 text-pink-600" : "bg-rose-50 text-rose-400"
                    )}
                  >
                    <Globe className="w-4 h-4" />
                    Public
                  </button>
                  <button 
                    onClick={() => setPrivacy('matches')}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-colors",
                      privacy === 'matches' ? "bg-pink-100 text-pink-600" : "bg-rose-50 text-rose-400"
                    )}
                  >
                    <Users className="w-4 h-4" />
                    Matchs uniquement
                  </button>
                </div>
              </div>
            </div>

            <button 
              onClick={handleCreatePost}
              disabled={isPosting || !newPostContent.trim()}
              className="w-full bg-pink-500 text-white font-bold py-4 rounded-2xl shadow-lg shadow-pink-200 hover:bg-pink-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isPosting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              Publier
            </button>
          </div>
        </div>
      )}

      {/* Edit Post Modal */}
      {showEditModal && editingPost && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-rose-950/40 backdrop-blur-sm">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 w-full max-w-md shadow-2xl animate-in slide-in-from-bottom-full duration-300">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-rose-950">Modifier la publication</h3>
              <button 
                onClick={() => {
                  setShowEditModal(false);
                  setEditingPost(null);
                }}
                className="p-2 text-rose-300 hover:text-rose-500"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex gap-4 mb-6">
              <div className="w-12 h-12 rounded-full overflow-hidden bg-rose-100 shrink-0">
                <img 
                  src={editingPost.profiles.photo_url || 'https://picsum.photos/seed/placeholder/100/100'} 
                  alt={editingPost.profiles.display_name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 space-y-4">
                <div className={cn(
                  "w-full border border-rose-100 rounded-2xl p-4 h-32 overflow-y-auto transition-colors",
                  POST_BACKGROUNDS.find(bg => bg.id === editBackgroundType)?.class || 'bg-rose-50/50',
                  POST_BACKGROUNDS.find(bg => bg.id === editBackgroundType)?.text || 'text-rose-900'
                )}>
                  <p className="text-sm font-medium whitespace-pre-wrap">{editingPost.content}</p>
                </div>

                {/* Background Selector */}
                <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
                  <Palette className="w-4 h-4 text-rose-400 shrink-0" />
                  {POST_BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => setEditBackgroundType(bg.id)}
                      className={cn(
                        "w-8 h-8 rounded-full shrink-0 border-2 transition-all flex items-center justify-center",
                        bg.class,
                        editBackgroundType === bg.id ? "border-pink-500 scale-110" : "border-transparent"
                      )}
                    >
                      {editBackgroundType === bg.id && <Check className={cn("w-4 h-4", bg.text)} />}
                    </button>
                  ))}
                </div>

                {/* Privacy Selector */}
                <div className="flex items-center gap-3 pt-2">
                  <button 
                    onClick={() => setEditPrivacy('public')}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-colors",
                      editPrivacy === 'public' ? "bg-pink-100 text-pink-600" : "bg-rose-50 text-rose-400"
                    )}
                  >
                    <Globe className="w-4 h-4" />
                    Public
                  </button>
                  <button 
                    onClick={() => setEditPrivacy('matches')}
                    className={cn(
                      "flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-colors",
                      editPrivacy === 'matches' ? "bg-pink-100 text-pink-600" : "bg-rose-50 text-rose-400"
                    )}
                  >
                    <Users className="w-4 h-4" />
                    Matchs uniquement
                  </button>
                </div>
              </div>
            </div>

            <button 
              onClick={handleUpdatePost}
              disabled={isUpdating}
              className="w-full bg-pink-500 text-white font-bold py-4 rounded-2xl shadow-lg shadow-pink-200 hover:bg-pink-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
              Enregistrer les modifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

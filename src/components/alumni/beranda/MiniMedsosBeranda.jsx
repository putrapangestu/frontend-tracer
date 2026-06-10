import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Heart, Image as ImageIcon, Loader2, MessageCircle, MoreHorizontal, Flag, Trash2, Search, Send, Video, X, Share2, Repeat2, Globe, ThumbsUp } from "lucide-react";
import { STORAGE_BASE_URL } from "../../../api/axios";
import { useAuth } from "../../../context/AuthContext";
import { useMiniMedsos } from "../../../hooks/useMiniMedsos";
import StartPostModal from "../StartPostModal";
import { PostinganSkeleton } from "../skeleton";
import { alertSuccess, alertConfirm } from "../../../utilitis/alert";

// IMPORT SMOOTH DROPDOWN
import SmoothDropdown from "../../../components/admin/SmoothDropdown";

function getImageUrl(path) {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${STORAGE_BASE_URL}/${path}`;
}

function getInitials(name) {
  if (!name) return "?";
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts.length > 1 ? parts[1]?.[0] || "" : "")).toUpperCase();
}

function timeAgo(dateStr) {
  if (!dateStr) return "";
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (diff < 60) return "Baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} hari lalu`;
  return new Date(dateStr).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function getCommentId(comment) {
  if (!comment) return null;
  return comment.id_comment ?? comment.id_post_comment ?? comment.comment_id ?? comment.id_comment_post ?? comment.id;
}

function Avatar({ url, name, size = "w-11 h-11", textSize = "text-sm", onClick }) {
  return (
    <div
      className={`${size} rounded-full bg-primary/10 flex items-center justify-center flex-none overflow-hidden ${onClick ? 'cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      {url ? (
        <img src={url} alt={name || "User"} className="w-full h-full object-cover" />
      ) : (
        <span className={`text-primary font-black ${textSize}`}>{getInitials(name)}</span>
      )}
    </div>
  );
}

function LinkedInActionButton({ icon: Icon, label, active, onClick, variant }) {
  const baseClass = "flex-1 inline-flex items-center justify-center gap-2 py-3 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer rounded-md";
  let colorClass = "text-slate-600 hover:bg-slate-100";
  if (active && variant === "like") colorClass = "text-red-500 hover:bg-red-50";
  else if (active) colorClass = "text-primary hover:bg-primary/5";
  return (
    <button type="button" onClick={onClick} className={`${baseClass} ${colorClass}`}>
      <Icon size={20} className={active && variant === "like" ? "text-red-500" : active ? "text-primary" : "text-slate-500"} fill={variant === "like" && active ? "currentColor" : "none"} strokeWidth={variant === "like" && active ? 0 : 1.8} />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function CommentItem({ comment, onReplyClick, onDelete, isOwnComment, isPostOwner, repliesCount, onRepliesClick, isRepliesOpen = false, showReplyAction = true, onAuthorClick }) {
  const author = comment.author || {};
  const authorName = author.nama_alumni || "Alumni";
  const avatarUrl = author.foto ? getImageUrl(author.foto) : null;

  return (
    <div className="flex items-start gap-3 w-full">
      <Avatar url={avatarUrl} name={authorName} size="w-9 h-9" textSize="text-xs" onClick={() => onAuthorClick?.(author.id_alumni)} />
      <div className="flex-1 min-w-0">
        <div className="bg-slate-50/80 border border-slate-100 rounded-xl px-4 py-3 w-full">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-xs font-black text-slate-800 truncate cursor-pointer hover:text-primary transition-colors" onClick={() => onAuthorClick?.(author.id_alumni)}>{authorName}</p>
              {author.jurusan && <span className="text-[10px] text-slate-400 font-medium truncate">{author.jurusan}</span>}
            </div>
            <div className="flex items-center gap-2 flex-none">
              <p className="text-[10px] font-bold text-slate-400">{timeAgo(comment.created_at)}</p>
              {(isOwnComment || isPostOwner) && (
                <button type="button" onClick={onDelete} className="p-1 rounded-md hover:bg-red-50 transition-colors cursor-pointer" aria-label="Hapus komentar">
                  <Trash2 size={12} className="text-slate-400 hover:text-red-500" />
                </button>
              )}
            </div>
          </div>
          <p className="text-sm text-slate-700 mt-1 leading-relaxed break-words">{comment.content}</p>
        </div>
        <div className="mt-2 flex items-center gap-3 text-xs font-bold text-slate-400">
          {showReplyAction && (
            <button type="button" className="hover:text-primary transition-colors cursor-pointer" onClick={onReplyClick}>Reply</button>
          )}
          {repliesCount > 0 && (
            <button type="button" className="text-slate-300 hover:text-primary transition-colors cursor-pointer" onClick={onRepliesClick} aria-expanded={isRepliesOpen}>
              {isRepliesOpen ? "Sembunyikan balasan" : `${repliesCount} balasan`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function AddCommentRow({ avatarUrl, displayName, placeholder = "Tambahkan komentar...", value, onChange, onSubmit, submitting }) {
  // PERBAIKAN BUG: Tambahkan kondisi !submitting agar Enter tidak bisa diklik berkali-kali saat proses kirim
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && value.trim() && !submitting) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="w-full flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5">
      <Avatar url={avatarUrl} name={displayName} size="w-8 h-8" textSize="text-xs" />
      <div className="flex-1 flex items-center justify-between gap-3 min-w-0">
        <input value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={handleKeyDown}
          placeholder={placeholder} className="w-full text-sm font-medium text-slate-700 placeholder:text-slate-400 outline-none bg-transparent" />
        <button type="button" onClick={onSubmit} disabled={!value.trim() || submitting}
          className={`p-1.5 rounded-md transition-colors flex-none ${value.trim() && !submitting ? "hover:bg-primary/10 cursor-pointer" : "cursor-not-allowed"}`}>
          {submitting ? <Loader2 size={16} className="text-slate-400 animate-spin" /> : <Send size={16} className={value.trim() ? "text-primary" : "text-slate-300"} />}
        </button>
      </div>
    </div>
  );
}

function PostImages({ images }) {
  const validImages = Array.isArray(images) ? images : [];
  if (validImages.length === 0) return null;

  const count = validImages.length;

  const getSrc = (img) => {
    if (!img) return '';
    const path = typeof img === 'string' ? img : (img.url || img.image_path || img.file_path || img.path || img.image || img.foto);
    return getImageUrl(path);
  };

  if (count === 1) {
    return (
      <div className="overflow-hidden w-full bg-slate-50 flex justify-center">
        <img src={getSrc(validImages[0])} alt="Postingan" className="w-full max-h-[500px] object-cover" onError={(e) => e.target.style.display = 'none'} />
      </div>
    );
  }

  return (
    <div className={`grid gap-0.5 overflow-hidden w-full ${count === 2 ? "grid-cols-2" : count === 3 ? "grid-cols-2" : "grid-cols-2"}`}>
      {validImages.slice(0, 4).map((img, i) => (
        <div key={img.id_post_image || img.id || i} className={`relative ${count === 3 && i === 0 ? "row-span-2" : ""} bg-slate-50`}>
          <img src={getSrc(img)} alt={`Postingan ${i + 1}`} className="w-full h-full min-h-[150px] max-h-60 object-cover" onError={(e) => e.target.style.display = 'none'} />
          {i === 3 && count > 4 && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <span className="text-white text-2xl font-black">+{count - 4}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function StartPostComposer({ avatarUrl, displayName, onStartPost }) {
  return (
    <div className="w-full rounded-lg border border-slate-200/80 bg-white shadow-sm">
      <div className="flex items-center gap-3 p-4">
        <Avatar url={avatarUrl} name={displayName} size="w-12 h-12" />
        <button type="button" onClick={onStartPost}
          className="flex-1 h-12 rounded-full border border-slate-300 bg-white px-5 text-left text-sm font-medium text-slate-500 hover:bg-slate-100 transition-all duration-200 cursor-pointer w-full">
          Mulai postingan...
        </button>
      </div>
      <div className="border-t border-slate-100 px-2 py-1 grid grid-cols-3 gap-0 w-full">
        {[
          { icon: ImageIcon, label: "Foto", color: "text-blue-500" },
          { icon: Video, label: "Video", color: "text-green-600" },
          { icon: FileText, label: "Artikel", color: "text-orange-500" },
        ].map(({ icon: Icon, label, color }) => (
          <button key={label} type="button" onClick={onStartPost}
            className="h-12 rounded-md hover:bg-slate-100 transition-all duration-200 cursor-pointer inline-flex items-center justify-center gap-2 text-sm font-semibold text-slate-600">
            <Icon size={20} className={color} fill="none" /> {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function PostMenuDropdown({ isOwnPost, onDelete, onReport }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} className="p-1.5 rounded-md hover:bg-slate-50 transition-colors cursor-pointer">
        <MoreHorizontal size={16} className="text-slate-400" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-50" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-8 z-50 w-48 bg-white rounded-md shadow-lg border border-slate-100 py-1">
            {isOwnPost ? (
              <button type="button" onClick={() => { setOpen(false); onDelete(); }}
                className="w-full px-4 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer">
                <Trash2 size={14} /> Hapus Postingan
              </button>
            ) : (
              <button type="button" onClick={() => { setOpen(false); onReport(); }}
                className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer">
                <Flag size={14} /> Laporkan
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// --- KOMPONEN UTAMA ---
export default function MiniMedsosBeranda() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const medsos = useMiniMedsos();
  const myProfile = user?.profile;
  const myName = myProfile?.nama || user?.nama_alumni || "Alumni";
  const myAvatarUrl = myProfile?.foto_thumbnail ? getImageUrl(myProfile.foto_thumbnail) : myProfile?.foto ? getImageUrl(myProfile.foto) : null;
  const myAlumniId = myProfile?.id_alumni || user?.id_alumni;

  const [openCommentsById, setOpenCommentsById] = useState({});
  const [commentDraftByPostId, setCommentDraftByPostId] = useState({});
  const [replyTargetByPostId, setReplyTargetByPostId] = useState({});
  const [openRepliesByCommentId, setOpenRepliesByCommentId] = useState({});

  const [postSearchQuery, setPostSearchQuery] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [feedScope, setFeedScope] = useState('all');
  const [feedSort, setFeedSort] = useState('latest');

  const [postModalOpen, setPostModalOpen] = useState(false);

  const handleNavigateToProfile = useCallback((alumniId) => {
    if (alumniId) navigate(`/alumni/daftar-alumni/${alumniId}`);
  }, [navigate]);

  useEffect(() => {
    medsos.fetchFeed(10, feedScope, feedSort);
  }, [feedScope, feedSort]);

  const toggleComments = useCallback((postId) => {
    setOpenCommentsById((prev) => {
      const isOpen = !prev[postId];
      if (isOpen && !medsos.commentsByPost[postId]) medsos.fetchComments(postId);
      return { ...prev, [postId]: isOpen };
    });
  }, [medsos]);

  const handleAddComment = useCallback(async (postId) => {
    const content = (commentDraftByPostId[postId] || "").trim();
    if (!content) return;

    // PERBAIKAN BUG: Lapisan proteksi kedua di tingkat fungsi utama, 
    // jika state sedang memproses kiriman komentar pada post tersebut, batalkan request tambahan.
    if (medsos.actionLoading[`comment-${postId}`]) return;

    const replyTarget = replyTargetByPostId[postId];
    const parentId = replyTarget !== null && replyTarget !== undefined ? replyTarget : null;
    try {
      await medsos.addComment(postId, content, parentId);
      setCommentDraftByPostId((prev) => ({ ...prev, [postId]: "" }));
      setReplyTargetByPostId((prev) => ({ ...prev, [postId]: null }));
      if (parentId) medsos.fetchComments(postId);
    } catch { }
  }, [commentDraftByPostId, replyTargetByPostId, medsos]);

  const handleSubmitPost = useCallback(async (content, visibility, images) => {
    try {
      await medsos.createPost(content, visibility, images);
      alertSuccess("Postingan berhasil diterbitkan!");
      setPostModalOpen(false);
    } catch (error) {
      console.error(error);
    }
  }, [medsos]);

  const handleDeletePost = useCallback(async (postId) => {
    const confirm = await alertConfirm("Hapus postingan ini?", "Postingan yang dihapus tidak dapat dikembalikan.");
    if (!confirm.isConfirmed) return;
    try {
      await medsos.deletePost(postId);
      alertSuccess("Postingan berhasil dihapus.");
    } catch { }
  }, [medsos]);

  const handleReport = useCallback(async (postId) => {
    const reason = window.prompt("Alasan laporan (spam, harassment, inappropriate, misinformation, other):");
    if (!reason) return;
    try { await medsos.reportPost(postId, reason); alert("Postingan berhasil dilaporkan."); } catch { }
  }, [medsos]);

  const handleSearch = (e) => {
    if (e) e.preventDefault();
    setAppliedSearch(postSearchQuery);
  };

  const visiblePosts = useMemo(() => {
    const query = (appliedSearch || "").trim().toLowerCase();
    let filtered = medsos.posts;
    if (query) {
      filtered = filtered.filter((p) => {
        const authorName = (p.author?.nama_alumni || "").toLowerCase();
        const content = (p.content || "").toLowerCase();
        return authorName.includes(query) || content.includes(query);
      });
    }
    return filtered;
  }, [appliedSearch, medsos.posts]);

  const dropdownWrapperClass = "w-full md:w-auto [&>div]:!w-full md:[&>div]:!w-auto md:[&>div]:!min-w-[160px] [&_button]:!h-[42px] [&_button]:!min-h-[42px] [&_button]:!py-0 [&_button]:!border-gray-100 [&_button]:!border-2 [&_button]:!bg-white [&_button]:!rounded-xl [&_button_span]:!font-medium [&_button_span]:!text-slate-700 [&_button_span]:!whitespace-nowrap [&_ul]:!min-w-[160px] [&_li]:!whitespace-nowrap";

  return (
    <div className="w-full max-w-7xl mx-auto flex flex-col gap-6 px-2 sm:px-0 lg:px-4">

      {/* FILTER HEADER */}
      <section className="relative z-[60] max-w-7xl mx-auto px-6 lg:px-12 -mt-10 w-full">
        <div className="bg-white p-4 md:p-6 rounded-md shadow-xl border border-slate-100 w-full">
          <div className="flex flex-col md:flex-row w-full gap-3">

            <form
              onSubmit={handleSearch}
              className="flex h-[42px] w-full md:flex-1 border-2 border-gray-100 rounded-xl bg-white overflow-hidden transition-all focus-within:border-gray-200"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="absolute left-3 text-gray-400" size={18} />
                <input
                  type="text"
                  value={postSearchQuery}
                  onChange={(e) => setPostSearchQuery(e.target.value)}
                  placeholder="Cari postingan atau nama alumni..."
                  className="w-full h-full pl-10 pr-4 bg-transparent text-sm text-slate-700 placeholder:text-gray-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="bg-primary text-white px-6 md:px-8 h-full font-bold text-sm hover:bg-primary/80 transition-colors cursor-pointer border-l-2 border-gray-100"
              >
                Cari
              </button>
            </form>

            <div className="flex flex-row gap-3 w-full md:w-auto shrink-0">
              <div className={`relative z-[60] flex-1 md:w-[150px] ${dropdownWrapperClass}`}>
                <SmoothDropdown
                  options={["Semua", "Terkoneksi"]}
                  value={feedScope === 'connections' ? 'Terkoneksi' : 'Semua'}
                  onSelect={(val) => setFeedScope(val === 'Terkoneksi' ? 'connections' : 'all')}
                  placeholder="Koneksi"
                />
              </div>
              <div className={`relative z-[60] flex-1 md:w-[150px] ${dropdownWrapperClass}`}>
                <SmoothDropdown
                  options={["Terbaru", "Terpopuler"]}
                  value={feedSort === 'popular' ? 'Terpopuler' : 'Terbaru'}
                  onSelect={(val) => setFeedSort(val === 'Terpopuler' ? 'popular' : 'latest')}
                  placeholder="Urutkan"
                />
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Main Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 lg:px-12 relative z-20 flex flex-col pb-12 gap-6">
        <StartPostComposer avatarUrl={myAvatarUrl} displayName={myName} onStartPost={() => setPostModalOpen(true)} />

        {/* Loading state Skeleton */}
        {medsos.loading && (
          <PostinganSkeleton />
        )}

        {medsos.error && !medsos.loading && (
          <div className="w-full text-center py-8">
            <p className="text-red-500 text-sm font-medium">{medsos.error}</p>
            <button type="button" onClick={() => medsos.fetchFeed(10, feedScope, feedSort)} className="mt-2 text-sm font-bold text-primary hover:underline cursor-pointer">Coba lagi</button>
          </div>
        )}

        {!medsos.loading && !medsos.error && visiblePosts.length === 0 && (
          <div className="w-full text-center py-12 bg-white rounded-md border border-slate-100 shadow-sm">
            <FileText size={48} className="mx-auto mb-4 text-slate-300" />
            <p className="text-slate-500 text-sm font-medium">Pencarian tidak ditemukan atau belum ada postingan.</p>
          </div>
        )}

        <div className="w-full flex flex-col gap-6">
          {visiblePosts.map((post) => {
            const postId = post.id_post ?? post.id;
            const author = post.author || {};
            const authorName = author.nama_alumni || "Alumni";
            const authorAvatar = author.foto ? getImageUrl(author.foto) : null;
            const isOwnPost = Boolean(post.is_own_post) || (myAlumniId && author.id_alumni === myAlumniId);
            const comments = medsos.commentsByPost[postId] || [];
            const isCommentsOpen = !!openCommentsById[postId];
            const isCommentsLoading = !!medsos.commentsLoading[postId];
            const replyTarget = replyTargetByPostId[postId];
            const hasReplyTarget = replyTarget !== null && replyTarget !== undefined;

            return (
              <article key={postId} className="w-full rounded-lg border border-slate-200/80 bg-white shadow-sm overflow-hidden transition-shadow duration-300 hover:shadow-md">
                <div className="w-full">
                  {/* Post Header */}
                  <header className="flex items-start justify-between gap-3 px-4 pt-4 pb-2 w-full">
                    <div className="flex items-start gap-3 min-w-0">
                      <Avatar url={authorAvatar} name={authorName} size="w-12 h-12" onClick={() => handleNavigateToProfile(author.id_alumni)} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-bold text-slate-900 truncate cursor-pointer hover:text-primary hover:underline transition-colors" onClick={() => handleNavigateToProfile(author.id_alumni)}>{authorName}</h3>
                          {(() => {
                            if (isOwnPost) return null;
                            const isConnection = post.is_connection ?? post.author?.is_connected;
                            if (isConnection === true) {
                              return <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-600">• Koneksi</span>;
                            }
                            return null;
                          })()}
                        </div>
                        <p className="text-xs text-slate-500 font-normal truncate mt-0.5 leading-tight">{author.jurusan || ""}</p>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className="text-xs text-slate-400">{timeAgo(post.created_at)}</span>
                          <span className="text-slate-300">•</span>
                          <Globe size={12} className="text-slate-400" />
                        </div>
                      </div>
                    </div>
                    <PostMenuDropdown isOwnPost={isOwnPost} onDelete={() => handleDeletePost(postId)} onReport={() => handleReport(postId)} />
                  </header>

                  {/* Post Content */}
                  <div className="px-4 pb-3 w-full">
                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line break-words w-full">{post.content}</p>
                  </div>

                  {/* Post Images - full width, no padding */}
                  <PostImages images={post.images || post.post_images || post.media} />

                  {/* Engagement Summary */}
                  {((post.likes_count ?? 0) > 0 || (post.comments_count ?? 0) > 0) && (
                    <div className="px-4 py-2.5 flex items-center justify-between text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        {(post.likes_count ?? 0) > 0 && (
                          <>
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-red-500"><ThumbsUp size={10} className="text-white" fill="white" /></span>
                            <span>{post.likes_count} suka</span>
                          </>
                        )}
                      </div>
                      {(post.comments_count ?? 0) > 0 && (
                        <button type="button" onClick={() => toggleComments(postId)} className="hover:text-primary hover:underline cursor-pointer transition-colors">{post.comments_count} komentar</button>
                      )}
                    </div>
                  )}

                  {/* LinkedIn-style Action Buttons */}
                  <div className="border-t border-slate-100 mx-4 flex gap-0 w-auto">
                    <LinkedInActionButton icon={Heart} label="Suka" active={Boolean(post.is_liked)} onClick={() => medsos.toggleLike(postId)} variant="like" />
                    <LinkedInActionButton icon={MessageCircle} label="Komentar" active={isCommentsOpen} onClick={() => toggleComments(postId)} />
                    <LinkedInActionButton icon={Send} label="Kirim" active={false} onClick={() => {
                      if (navigator.share) { navigator.share({ title: authorName, text: post.content?.substring(0, 100), url: window.location.href }).catch(() => { }); }
                      else { navigator.clipboard?.writeText(window.location.href); alertSuccess('Link disalin!'); }
                    }} />
                  </div>

                  {isCommentsOpen && (
                    <div className="px-4 pb-4 pt-2 space-y-4 w-full">
                      {isCommentsLoading ? (
                        <div className="flex justify-center py-4 w-full"><Loader2 size={20} className="text-slate-400 animate-spin" /></div>
                      ) : (
                        <div className="space-y-4 mt-4 w-full">
                          {comments.map((c, index) => {
                            const commentId = getCommentId(c) ?? `comment-${index}`;
                            const replyTargetId = replyTargetByPostId[postId];
                            const isReplyTarget = replyTargetId !== null && replyTargetId !== undefined && replyTargetId === commentId;
                            const repliesCount = c.replies_count ?? 0;
                            const isRepliesOpen = !!openRepliesByCommentId[commentId];
                            const replies = medsos.repliesByComment?.[commentId] || [];
                            const isRepliesLoading = !!medsos.repliesLoading?.[commentId];
                            const isOwnComment = c.is_own_comment || (myAlumniId && c.author?.id_alumni === myAlumniId);
                            return (
                              <div key={commentId} className="space-y-3">
                                <CommentItem comment={c}
                                  isOwnComment={isOwnComment} isPostOwner={isOwnPost}
                                  onReplyClick={() => {
                                    const targetId = getCommentId(c);
                                    if (targetId !== null && targetId !== undefined) {
                                      setReplyTargetByPostId((prev) => ({ ...prev, [postId]: targetId }));
                                    }
                                  }}
                                  repliesCount={repliesCount}
                                  isRepliesOpen={isRepliesOpen}
                                  onRepliesClick={() => {
                                    if (!commentId) return;
                                    setOpenRepliesByCommentId((prev) => {
                                      const nextOpen = !prev[commentId];
                                      if (nextOpen && !medsos.repliesByComment?.[commentId]) {
                                        medsos.fetchCommentReplies?.(commentId);
                                      }
                                      return { ...prev, [commentId]: nextOpen };
                                    });
                                  }}
                                  onDelete={() => { if (window.confirm("Hapus komentar ini?")) medsos.deleteComment(postId, commentId); }}
                                  onAuthorClick={handleNavigateToProfile} />

                                {isRepliesOpen && (
                                  <div className="ml-12 space-y-3">
                                    {isRepliesLoading ? (
                                      <div className="flex justify-center py-2 w-full"><Loader2 size={16} className="text-slate-400 animate-spin" /></div>
                                    ) : (
                                      replies.length === 0 ? (
                                        <p className="text-xs text-slate-400 px-2">Belum ada balasan.</p>
                                      ) : (
                                        replies.map((reply, replyIndex) => {
                                          const replyId = getCommentId(reply) ?? `reply-${replyIndex}`;
                                          const isOwnReply = reply.is_own_comment || (myAlumniId && reply.author?.id_alumni === myAlumniId);
                                          return (
                                            <CommentItem key={replyId} comment={reply}
                                              isOwnComment={isOwnReply} isPostOwner={isOwnPost}
                                              showReplyAction={false}
                                              repliesCount={0}
                                              onRepliesClick={null}
                                              onDelete={() => { if (window.confirm("Hapus komentar ini?")) medsos.deleteComment(postId, replyId); }}
                                              onAuthorClick={handleNavigateToProfile} />
                                          );
                                        })
                                      )
                                    )}
                                  </div>
                                )}

                                {isReplyTarget && (
                                  <div className="ml-12 space-y-2">
                                    <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
                                      <span className="font-bold">Membalas komentar</span>
                                      <button type="button" onClick={() => setReplyTargetByPostId((prev) => ({ ...prev, [postId]: null }))}
                                        className="text-red-400 hover:text-red-600 cursor-pointer bg-red-50 p-1 rounded-md"><X size={12} /></button>
                                    </div>
                                    <AddCommentRow avatarUrl={myAvatarUrl} displayName={myName}
                                      placeholder="Balas komentar..."
                                      value={commentDraftByPostId[postId] ?? ""}
                                      onChange={(val) => setCommentDraftByPostId((prev) => ({ ...prev, [postId]: val }))}
                                      onSubmit={() => handleAddComment(postId)}
                                      submitting={!!medsos.actionLoading[`comment-${postId}`]} />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {!hasReplyTarget && (
                        <AddCommentRow avatarUrl={myAvatarUrl} displayName={myName}
                          placeholder="Tambahkan komentar..."
                          value={commentDraftByPostId[postId] ?? ""}
                          onChange={(val) => setCommentDraftByPostId((prev) => ({ ...prev, [postId]: val }))}
                          onSubmit={() => handleAddComment(postId)}
                          submitting={!!medsos.actionLoading[`comment-${postId}`]} />
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {medsos.pagination.currentPage < medsos.pagination.lastPage && (
          <div className="flex justify-center pt-4 w-full">
            <button type="button" onClick={() => medsos.loadMorePosts()} disabled={medsos.loadingMore}
              className="w-full h-12 rounded-lg text-sm font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all duration-200 cursor-pointer inline-flex items-center justify-center gap-2 shadow-sm">
              {medsos.loadingMore && <Loader2 size={16} className="animate-spin" />}
              {medsos.loadingMore ? "Memuat..." : "Muat Lebih Banyak"}
            </button>
          </div>
        )}
      </main>

      <StartPostModal open={postModalOpen} avatarUrl={myAvatarUrl} displayName={myName} onClose={() => setPostModalOpen(false)} onSubmit={handleSubmitPost} submitting={medsos.submitting} />
    </div>
  );
}
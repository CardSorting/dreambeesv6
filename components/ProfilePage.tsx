import React, { useState, useEffect } from 'react';
import { ArrowLeft, Eye, User as UserIcon, Grid3X3, Bookmark, Crown } from 'lucide-react';
import { KaraokeVideo } from '../types';
import { formatViewCount } from '../services/data/dataService';
import { useAuth } from '../hooks/useAuth';
import { getGradient } from '../utils/styleUtils';
import { useProfileData } from '../hooks/useProfileData';
import SubscriptionManagement from './SubscriptionManagement';
import EditProfileModal from './EditProfileModal';

import { getCDNUrl } from '../utils/cdnUtils';

interface ProfilePageProps {
    userId: string;
    onBack: () => void;
    onVideoClick: (video: KaraokeVideo) => void;
}

const VideoCard: React.FC<{
    video: KaraokeVideo;
    onClick: (video: KaraokeVideo) => void;
    showBookmarkIcon?: boolean;
}> = ({ video, onClick, showBookmarkIcon }) => {
    // Get the thumbnail safely and transform via CDN
    const rawThumbnail = video.thumbnailUrl || video.scenes.find(s => s.imageUrl)?.imageUrl;
    const thumbnail = rawThumbnail ? getCDNUrl(rawThumbnail, { width: 400, quality: 80 }) : null;
    const [isHovered, setIsHovered] = useState(false);

    return (
        <div
            className="group relative aspect-[10/14] rounded-2xl overflow-hidden cursor-pointer bg-slate-900 border border-white/5 transition-all duration-700 hover:border-indigo-500/30 hover:shadow-[0_20px_50px_-12px_rgba(79,70,229,0.3)] animate-scale-in"
            onClick={() => onClick(video)}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Image Layer */}
            <div className="absolute inset-0 transition-transform duration-1000 ease-out group-hover:scale-110">
                {thumbnail ? (
                    <>
                        <img src={thumbnail} alt={video.title} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />
                    </>
                ) : (
                    <div
                        className="w-full h-full opacity-40 group-hover:opacity-60 transition-opacity"
                        style={{
                            background: `linear-gradient(135deg, ${getGradient(video.id)[0]} 0%, ${getGradient(video.id)[1]} 100%)`,
                        }}
                    />
                )}
            </div>

            {/* Glass Overlay for Info */}
            <div className="absolute inset-x-0 bottom-0 p-4 translate-y-2 group-hover:translate-y-0 transition-transform duration-500">
                <div className="glass-dark rounded-xl p-2.5 space-y-2 translate-y-4 group-hover:translate-y-0 transition-transform duration-500 delay-75">
                    <h3 className="text-white text-[10px] font-black uppercase tracking-[0.2em] line-clamp-1">
                        {video.title || "Untitled"}
                    </h3>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-full bg-indigo-500/20 flex items-center justify-center">
                                <Eye className="w-2.5 h-2.5 text-indigo-400" />
                            </div>
                            <span className="text-[10px] font-bold text-white/70">{formatViewCount(video.viewCount)}</span>
                        </div>
                        {showBookmarkIcon && (
                            <Bookmark className="w-3 h-3 text-indigo-400 fill-indigo-400" />
                        )}
                    </div>
                </div>
            </div>

            {/* Hover Glow Edge */}
            <div className="absolute inset-0 border border-white/0 group-hover:border-white/10 rounded-2xl transition-colors duration-500 pointer-events-none" />
        </div>
    );
};

const VideoGrid: React.FC<{
    videos: KaraokeVideo[];
    onVideoClick: (video: KaraokeVideo) => void;
    emptyIcon: React.ElementType;
    emptyText: string;
    showBookmarkIcon?: boolean;
}> = ({ videos, onVideoClick, emptyIcon: Icon, emptyText, showBookmarkIcon }) => {
    if (videos.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-32 text-center animate-fade-in">
                <div className="w-20 h-20 rounded-[2rem] bg-slate-900 flex items-center justify-center border border-white/5 mb-6 rotate-12 transition-transform hover:rotate-0 duration-500 group">
                    <Icon className="w-8 h-8 text-slate-700 group-hover:text-indigo-500 transition-colors" />
                </div>
                <p className="text-[10px] font-black text-slate-500 tracking-[0.4em] uppercase max-w-[240px] leading-loose">
                    {emptyText}
                </p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6 md:gap-8 pb-20">
            {videos.map((video, idx) => (
                <div key={video.id} style={{ animationDelay: `${idx * 50}ms` }}>
                    <VideoCard
                        video={video}
                        onClick={onVideoClick}
                        showBookmarkIcon={showBookmarkIcon}
                    />
                </div>
            ))}
        </div>
    );
};

const ProfilePage: React.FC<ProfilePageProps> = ({ userId, onBack, onVideoClick }) => {
    const { user: currentUser } = useAuth();
    const { user, videos, bookmarkedVideos, loading, refreshProfile } = useProfileData(userId);
    const [activeTab, setActiveTab] = useState<'videos' | 'bookmarks' | 'subscription'>('videos');
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);

    useEffect(() => {
        console.log("ProfilePage mounted");
        return () => console.log("ProfilePage unmounted");
    }, []);

    if (loading) {
        return (
            <div className="h-full flex flex-col items-center justify-center bg-slate-950">
                <div className="relative">
                    <div className="w-16 h-16 rounded-full border-2 border-indigo-500/10 border-t-indigo-500 animate-spin" />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full bg-indigo-500/20 blur-xl animate-pulse" />
                    </div>
                </div>
                <p className="mt-8 text-[10px] font-black tracking-[0.4em] text-indigo-400 uppercase">Indexing Artist</p>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="h-full flex items-center justify-center bg-slate-950">
                <div className="text-center space-y-4">
                    <div className="w-12 h-1 bg-red-500/50 mx-auto rounded-full" />
                    <p className="text-[10px] font-black tracking-[0.3em] text-white/20 uppercase">Artist Legacy Not Found</p>
                </div>
            </div>
        );
    }

    const isCurrentUser = currentUser?.uid === user.id;
    const totalViews = videos.reduce((sum, v) => sum + v.viewCount, 0);

    return (
        <div className="h-full bg-slate-950 overflow-y-auto custom-scrollbar">
            {/* Banner Decor */}
            <div className="h-40 md:h-64 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-indigo-900/20 to-slate-950" />
                <div className="absolute inset-0 opacity-30">
                    <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/10 blur-[120px] rounded-full -translate-y-1/2 translate-x-1/2" />
                    <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-purple-500/5 blur-[100px] rounded-full translate-y-1/2 -translate-x-1/2" />
                </div>
            </div>

            <div className="max-w-5xl mx-auto px-6 -mt-20 md:-mt-32 relative z-10 pb-20">
                {/* Profile Identity */}
                <div className="flex flex-col md:flex-row md:items-end gap-8 mb-16">
                    {/* Avatar with Ring */}
                    <div className="relative shrink-0 animate-scale-in">
                        <div className="w-32 h-32 md:w-40 md:h-40 rounded-[2.5rem] bg-slate-900 p-1.5 shadow-2xl overflow-hidden group">
                            <div className="w-full h-full rounded-[2.2rem] overflow-hidden bg-slate-800">
                                {user.avatarUrl ? (
                                    <img
                                        src={getCDNUrl(user.avatarUrl, { width: 300, height: 300, quality: 90 })}
                                        alt=""
                                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                        <UserIcon className="w-12 h-12 text-slate-600" />
                                    </div>
                                )}
                            </div>
                        </div>
                        {isCurrentUser && (
                            <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-indigo-500 rounded-2xl flex items-center justify-center border-4 border-slate-950 shadow-xl animate-float">
                                <Crown className="w-4 h-4 text-white" />
                            </div>
                        )}
                    </div>

                    {/* Meta Info */}
                    <div className="flex-1 space-y-6">
                        <div className="space-y-2 animate-slide-up">
                            <h1 className="text-3xl md:text-5xl font-black text-white tracking-tighter">
                                {user.displayName}
                            </h1>
                            <div className="flex items-center gap-3">
                                <span className="text-indigo-400 font-black text-sm uppercase tracking-widest">@{user.username}</span>
                                <div className="w-1 h-1 rounded-full bg-white/20" />
                                <span className="text-slate-500 text-xs font-bold">Member since {new Date(user.createdAt).getFullYear()}</span>
                            </div>
                        </div>

                        {user.bio ? (
                            <p className="text-slate-400 text-sm md:text-base font-medium leading-relaxed max-w-2xl animate-fade-in delay-100">
                                {user.bio}
                            </p>
                        ) : (
                            <p className="text-slate-600 text-sm italic animate-fade-in">Artist bio currently in synchronization...</p>
                        )}
                    </div>

                    {/* Action Hub */}
                    <div className="flex flex-col gap-4 animate-scale-in delay-200">
                        {isCurrentUser && (
                            <button
                                onClick={() => setIsEditModalOpen(true)}
                                className="px-8 py-3 rounded-2xl glass hover:bg-white/5 text-white text-[11px] font-black uppercase tracking-[0.2em] transition-all border border-white/10"
                            >
                                Edit Profile
                            </button>
                        )}
                    </div>
                </div>

                {/* Stats Ledger */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-16 animate-slide-up delay-300">
                    {[
                        { label: 'Creations', value: videos.length, icon: Grid3X3 },
                        { label: 'Reach', value: formatViewCount(totalViews), icon: Eye },
                        { label: 'Saved', value: bookmarkedVideos.length, icon: Bookmark },
                        { label: 'Tier', value: user.subscriptionTier?.toUpperCase() || 'FREE', icon: Crown, premium: user.subscriptionTier === 'pro' }
                    ].map((stat, i) => (
                        <div key={i} className="glass rounded-3xl p-6 relative group overflow-hidden">
                            <div className={`absolute top-0 right-0 w-24 h-24 blur-3xl opacity-0 group-hover:opacity-10 transition-opacity bg-indigo-500`} />
                            <div className="flex items-center gap-4 relative z-10">
                                <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center border border-white/5">
                                    <stat.icon className={`w-4 h-4 ${stat.premium ? 'text-indigo-400' : 'text-slate-500'}`} />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-xl font-black text-white">{stat.value}</span>
                                    <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{stat.label}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Navigator */}
                <div className="flex p-1.5 bg-slate-900/50 backdrop-blur-md rounded-[2rem] border border-white/5 mb-12 w-fit animate-fade-in delay-400">
                    {[
                        { id: 'videos', label: 'Creations' },
                        { id: 'bookmarks', label: 'Vault', hidden: !isCurrentUser },
                        { id: 'subscription', label: 'Nexus', hidden: !isCurrentUser }
                    ].filter(t => !t.hidden).map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`px-8 py-3 rounded-[1.6rem] text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-300 ${activeTab === tab.id ? 'bg-indigo-600 text-white shadow-[0_10px_30px_-5px_rgba(79,70,229,0.5)]' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Interactive Stage */}
                <div className="min-h-[50vh] animate-fade-in delay-500">
                    {activeTab === 'videos' && (
                        <VideoGrid
                            videos={videos}
                            onVideoClick={onVideoClick}
                            emptyIcon={Grid3X3}
                            emptyText="The gallery is currently reflecting zero signals"
                        />
                    )}

                    {activeTab === 'bookmarks' && (
                        <VideoGrid
                            videos={bookmarkedVideos}
                            onVideoClick={onVideoClick}
                            emptyIcon={Bookmark}
                            emptyText="The vault remains sealed"
                            showBookmarkIcon
                        />
                    )}

                    {activeTab === 'subscription' && isCurrentUser && (
                        <div className="animate-slide-up">
                            <SubscriptionManagement />
                        </div>
                    )}
                </div>
            </div>

            {isCurrentUser && (
                <EditProfileModal
                    isOpen={isEditModalOpen}
                    onClose={() => setIsEditModalOpen(false)}
                    user={user}
                    onUpdate={() => refreshProfile()}
                />
            )}
        </div>
    );
};

export default ProfilePage;

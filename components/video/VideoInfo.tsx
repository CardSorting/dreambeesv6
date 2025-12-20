import React, { memo } from 'react';
import { Eye } from 'lucide-react';
import { KaraokeVideo } from '../../types';
import { formatViewCount } from '../../services/data/dataService';

interface VideoInfoProps {
    video: KaraokeVideo;
    onUserClick: (userId: string) => void;
    hasCountedView: boolean;
}

const VideoInfo = memo(({ video, onUserClick, hasCountedView }: VideoInfoProps) => (
    <div className="absolute bottom-0 left-0 right-0 p-8 pt-20 bg-gradient-to-t from-black via-black/40 to-transparent pointer-events-none z-20">
        <div className="max-w-md space-y-3 pointer-events-auto">
            <div className="flex items-center gap-2">
                <div className="h-0.5 w-8 bg-indigo-500" />
                <span className="text-[10px] font-black tracking-[0.2em] text-indigo-400 uppercase">
                    {video.genre || 'ORIGINAL'}
                </span>
            </div>

            <h2 className="text-2xl font-black text-white tracking-tight uppercase leading-none drop-shadow-lg">
                {video.title}
            </h2>

            <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5 glass px-3 py-1.5 rounded-xl border border-white/5">
                    <Eye className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-black text-white">
                        {formatViewCount(video.viewCount + (hasCountedView ? 1 : 0))}
                    </span>
                </div>
                <p
                    className="text-xs font-bold text-white/40 hover:text-white cursor-pointer transition-colors uppercase tracking-widest"
                    onClick={() => onUserClick(video.userId)}
                >
                    BY @{video.user.username}
                </p>
            </div>
        </div>
    </div>
));

export default VideoInfo;

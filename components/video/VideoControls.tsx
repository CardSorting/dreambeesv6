import React, { memo } from 'react';
import { Bookmark, Share2 } from 'lucide-react';

interface VideoControlsProps {
    bookmarked: boolean;
    toggleBookmark: (e?: React.MouseEvent) => void;
    handleShare: (e?: React.MouseEvent) => void;
}

const VideoControls = memo(({ bookmarked, toggleBookmark, handleShare }: VideoControlsProps) => (
    <div className="absolute right-6 bottom-32 flex flex-col gap-8 items-center z-20 pointer-events-auto">
        <button
            onClick={toggleBookmark}
            className="flex flex-col items-center gap-1 group"
        >
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 ${bookmarked ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/40' : 'glass border border-white/10 text-white hover:bg-white/10'}`}>
                <Bookmark className={`w-5 h-5 ${bookmarked ? 'fill-current' : 'group-hover:scale-110'}`} />
            </div>
            <span className="text-[10px] font-black text-white/60 tracking-widest uppercase">{bookmarked ? 'SAVED' : 'SAVE'}</span>
        </button>

        <button
            onClick={handleShare}
            className="flex flex-col items-center gap-1 group"
        >
            <div className="w-12 h-12 rounded-2xl glass border border-white/10 flex items-center justify-center text-white hover:bg-white/10 transition-all duration-300">
                <Share2 className="w-5 h-5 group-hover:scale-110" />
            </div>
            <span className="text-[10px] font-black text-white/60 tracking-widest uppercase">SHARE</span>
        </button>
    </div>
));

export default VideoControls;

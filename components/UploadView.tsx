import React from 'react';
import { Palette, Upload, AlertCircle, Monitor, Smartphone, Music2 } from 'lucide-react';
import { useProject } from '../contexts/ProjectContext';

const ART_STYLES = [
    "Cinematic", "Anime", "Cyberpunk", "Watercolor",
    "Pixel Art", "3D Render", "Oil Painting", "Abstract",
    "Kawaii MEOWACC"
];

const MUSIC_GENRES = [
    "Pop", "Rock", "Hip Hop", "Electronic",
    "Classical", "Jazz", "R&B", "Country"
];

interface UploadViewProps {
    onAudioUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
    errorMsg: string | null;
}

const UploadView: React.FC<UploadViewProps> = ({
    onAudioUpload,
    errorMsg
}) => {
    const {
        selectedStyle, setSelectedStyle,
        selectedGenre, setSelectedGenre,
        aspectRatio, setAspectRatio
    } = useProject();
    return (
        <div className="flex flex-col items-center justify-center min-h-[80vh] animate-in fade-in zoom-in-95 duration-700">
            <div className="text-center mb-10 relative">
                <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 bg-indigo-500/20 rounded-full blur-[100px]" />
                <h1 className="text-7xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-white to-indigo-200 tracking-tighter mb-4">
                    DreamBeesAI
                </h1>
                <p className="text-slate-400 text-lg font-light tracking-wide">
                    AI-POWERED CINEMATIC MUSIC VISUALIZER
                </p>
            </div>

            {/* Aspect Ratio Selector */}
            <div className="w-full max-w-2xl mb-6">
                <div className="flex items-center gap-2 mb-3 text-slate-300 font-medium px-1">
                    <Monitor className="w-4 h-4 text-indigo-400" />
                    <span>Select Aspect Ratio</span>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => setAspectRatio('16:9')}
                        className={`flex-1 px-6 py-4 rounded-xl border text-sm font-medium transition-all flex items-center justify-center gap-3 ${aspectRatio === '16:9'
                            ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800 hover:border-slate-700'
                            }`}
                    >
                        <Monitor className="w-5 h-5" />
                        <span>16:9 Landscape</span>
                    </button>
                    <button
                        onClick={() => setAspectRatio('9:16')}
                        className={`flex-1 px-6 py-4 rounded-xl border text-sm font-medium transition-all flex items-center justify-center gap-3 ${aspectRatio === '9:16'
                            ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800 hover:border-slate-700'
                            }`}
                    >
                        <Smartphone className="w-5 h-5" />
                        <span>9:16 Portrait</span>
                    </button>
                </div>
            </div>

            {/* Style Selector */}
            <div className="w-full max-w-2xl mb-8">
                <div className="flex items-center gap-2 mb-3 text-slate-300 font-medium px-1">
                    <Palette className="w-4 h-4 text-indigo-400" />
                    <span>Select Visual Style</span>
                </div>
                <div className="grid grid-cols-4 gap-3">
                    {ART_STYLES.map(style => (
                        <button
                            key={style}
                            onClick={() => setSelectedStyle(style)}
                            className={`px-4 py-3 rounded-xl border text-sm font-medium transition-all ${selectedStyle === style
                                ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800 hover:border-slate-700'
                                }`}
                        >
                            {style}
                        </button>
                    ))}
                </div>
            </div>

            {/* Genre Selector */}
            <div className="w-full max-w-2xl mb-8">
                <div className="flex items-center gap-2 mb-3 text-slate-300 font-medium px-1">
                    <Music2 className="w-4 h-4 text-indigo-400" />
                    <span>Select Music Genre</span>
                </div>
                <div className="grid grid-cols-4 gap-3">
                    {MUSIC_GENRES.map(genre => (
                        <button
                            key={genre}
                            onClick={() => setSelectedGenre(genre)}
                            className={`px-4 py-3 rounded-xl border text-sm font-medium transition-all ${selectedGenre === genre
                                ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800 hover:border-slate-700'
                                }`}
                        >
                            {genre}
                        </button>
                    ))}
                </div>
            </div>

            <label className="group relative cursor-pointer w-full max-w-2xl aspect-[4/1]">
                <input type="file" accept="audio/*" onChange={onAudioUpload} className="hidden" />
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl opacity-0 group-hover:opacity-100 blur-xl transition-opacity duration-500" />
                <div className="absolute inset-0 bg-slate-900 border border-slate-700 group-hover:border-indigo-500/50 rounded-2xl flex flex-col items-center justify-center gap-3 transition-all duration-300">
                    <Upload className="w-8 h-8 text-indigo-400 group-hover:scale-110 transition-transform" />
                    <div className="text-center">
                        <span className="text-slate-200 font-medium text-lg">Drop your audio file</span>
                        <p className="text-slate-500 text-sm mt-1">WAV, MP3, OGG up to 25MB</p>
                    </div>
                </div>
            </label>

            {errorMsg && (
                <div className="mt-8 text-red-400 bg-red-950/30 px-4 py-2 rounded border border-red-900 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> {errorMsg}
                </div>
            )}
        </div>
    );
};

export default UploadView;

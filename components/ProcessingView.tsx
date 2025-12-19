import React from 'react';
import { Sparkles, Music, Film, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useProject } from '../contexts/ProjectContext';
import StatusRow from './StatusRow';

interface ProcessingViewProps {
    processingStatus: { lyrics: string; storyboard: string };
    // selectedStyle moved to context
    errorMsg: string | null;
    onReset: () => void;
}

const ProcessingView: React.FC<ProcessingViewProps> = ({
    processingStatus,
    errorMsg,
    onReset
}) => {
    const { selectedStyle } = useProject();
    return (
        <div className="flex flex-col items-center justify-center min-h-[80vh] max-w-md mx-auto animate-in fade-in duration-500">
            <div className="w-16 h-16 mb-8 relative">
                <div className="absolute inset-0 border-4 border-slate-800 rounded-full" />
                <div className="absolute inset-0 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin" />
                <Sparkles className="absolute inset-0 m-auto text-indigo-400 w-6 h-6 animate-pulse" />
            </div>

            <h2 className="text-2xl font-bold text-white mb-8">Analyzing Track...</h2>

            <div className="w-full space-y-3">
                <StatusRow
                    icon={Music}
                    label="Transcribing Lyrics"
                    status={processingStatus.lyrics as any}
                />
                <StatusRow
                    icon={Film}
                    label={`Designing ${selectedStyle} Storyboard`}
                    status={processingStatus.storyboard as any}
                />
            </div>

            {errorMsg && (
                <div className="mt-8 w-full text-red-400 bg-red-950/30 px-4 py-3 rounded border border-red-900 flex items-center justify-between gap-2">
                    <span className="text-sm">{errorMsg}</span>
                    <button onClick={onReset} className="text-xs bg-red-900/50 hover:bg-red-800 px-2 py-1 rounded">Try Again</button>
                </div>
            )}

            {!errorMsg && (
                <button onClick={onReset} className="mt-8 text-xs text-slate-500 hover:text-slate-300 transition-colors">
                    Cancel & Go Back
                </button>
            )}
        </div>
    );
};

export default ProcessingView;

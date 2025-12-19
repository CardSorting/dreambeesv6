import React from 'react';
import { Key } from 'lucide-react';

interface KeySelectionProps {
    onSelectKey: () => void;
}

const KeySelection: React.FC<KeySelectionProps> = ({ onSelectKey }) => {
    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-white p-6 text-center animate-in fade-in duration-700">
            <div className="w-20 h-20 bg-indigo-500/10 rounded-full flex items-center justify-center mb-6">
                <Key className="w-10 h-10 text-indigo-400" />
            </div>
            <h1 className="text-4xl font-black mb-4 tracking-tight">Access Required</h1>
            <p className="mb-8 text-slate-400 max-w-md text-lg leading-relaxed">
                To generate high-quality cinematic visualizations, this app requires access to Google's advanced GenAI models.
            </p>
            <button
                onClick={onSelectKey}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-4 rounded-xl font-bold text-lg transition-all hover:scale-105 shadow-lg shadow-indigo-500/20"
            >
                Connect Google AI Studio
            </button>
            <div className="mt-8 text-sm text-slate-500">
                Need a key? <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="text-indigo-400 hover:text-indigo-300 hover:underline">Learn about billing</a>
            </div>
        </div>
    );
};

export default KeySelection;

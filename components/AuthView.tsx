import React from 'react';
import { LogIn } from 'lucide-react';

interface AuthViewProps {
    onSignIn: () => void;
    loading?: boolean;
}

const AuthView: React.FC<AuthViewProps> = ({ onSignIn, loading }) => {
    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-white p-6 text-center animate-in fade-in duration-700">
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-[25%] -left-[25%] w-[100%] h-[100%] bg-indigo-600/20 rounded-full blur-[120px] animate-pulse" />
                <div className="absolute -bottom-[25%] -right-[25%] w-[100%] h-[100%] bg-purple-600/20 rounded-full blur-[120px] animate-pulse delay-700" />
            </div>

            <div className="relative z-10 max-w-lg w-full">
                <div className="w-24 h-24 bg-indigo-500/10 rounded-3xl flex items-center justify-center mb-8 mx-auto rotate-12 hover:rotate-0 transition-transform duration-500 border border-indigo-500/20 backdrop-blur-xl">
                    <LogIn className="w-12 h-12 text-indigo-400" />
                </div>

                <h1 className="text-5xl font-black mb-6 tracking-tight bg-gradient-to-br from-white to-slate-400 bg-clip-text text-transparent">
                    DreamBees
                </h1>

                <p className="mb-10 text-slate-400 text-xl leading-relaxed">
                    Cinematic AI music visualization. <br />
                    Sign in to start creating.
                </p>

                <button
                    onClick={onSignIn}
                    disabled={loading}
                    className="group relative w-full bg-white text-slate-950 hover:bg-slate-100 px-8 py-5 rounded-2xl font-bold text-xl transition-all hover:scale-[1.02] active:scale-[0.98] shadow-2xl shadow-white/10 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 overflow-hidden"
                >
                    <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                    {loading ? (
                        <div className="w-6 h-6 border-4 border-slate-950/20 border-t-slate-950 rounded-full animate-spin" />
                    ) : (
                        <>
                            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-6 h-6" />
                            Sign in with Google
                        </>
                    )}
                </button>

                <div className="mt-12 pt-8 border-t border-white/5 flex justify-center gap-8 text-sm text-slate-500">
                    <div className="flex flex-col items-center">
                        <span className="text-white font-medium">Free</span>
                        <span>Trial</span>
                    </div>
                    <div className="w-px h-8 bg-white/10" />
                    <div className="flex flex-col items-center">
                        <span className="text-white font-medium">Cloud</span>
                        <span>Sync</span>
                    </div>
                    <div className="w-px h-8 bg-white/10" />
                    <div className="flex flex-col items-center">
                        <span className="text-white font-medium">4K</span>
                        <span>Render</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AuthView;

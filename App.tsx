import React, { useState, useEffect } from 'react';
import { AlertCircle, Key } from 'lucide-react';

// Context
import { ProjectProvider, useProject } from './contexts/ProjectContext';
import { useAuth } from './hooks/useAuth';
import { useAppOrchestration } from './hooks/useAppOrchestration';
import { useVideoFeed } from './hooks/useVideoFeed';
import { useUploadRecovery } from './hooks/useUploadRecovery';

// Components
import Navigation from './components/Navigation';
import Feed from './components/Feed';
import DiscoveryPage from './components/DiscoveryPage';
import ProfilePage from './components/ProfilePage';
import PricingPage from './components/PricingPage';
import CreationWizard from './components/CreationWizard';
import AuthView from './components/AuthView';
import AuthModal from './components/AuthModal';


// Types
import { AppView, KaraokeVideo } from './types';
import { getVideos, getUserVideos } from './services/data/dataService';

const AppContent: React.FC = () => {
    const { user, loading: authLoading, signInWithGoogle } = useAuth();
    const [hasApiKey, setHasApiKey] = useState(false);
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

    // Main infinite feed hook
    const mainFeed = useVideoFeed('All');

    // Offline Upload Recovery
    const { recovering, recoveredCount } = useUploadRecovery();

    // Main app view state
    const [currentView, setCurrentView] = useState<AppView | 'user_feed'>('feed');
    const [profileUserId, setProfileUserId] = useState<string | null>(null);

    // DEBUG LOGGING
    const isMountedRef = React.useRef(true);
    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    useEffect(() => {
        console.log('[AppContent] Auth State Changed:', { authLoading, userUid: user?.uid });
    }, [authLoading, user]);

    useEffect(() => {
        console.log('[AppContent] View State Changed ->', JSON.stringify({
            currentView,
            profileUserId,
            hasUser: !!user,
            authLoading
        }, null, 2));
    }, [currentView, profileUserId, user, authLoading]);

    // For user profiles or static lists
    const [staticVideos, setStaticVideos] = useState<KaraokeVideo[]>([]);
    const [initialVideoId, setInitialVideoId] = useState<string | null>(null);

    // Project Logic (Orchestration)
    const {
        currentStep, setCurrentStep,
        audioFile,
        audioSrc
    } = useProject();

    // Consume Orchestration Hook
    const {
        audioRef, visualizerRef, analyser,
        handleSelectKey, handleAudioUpload, togglePlay,
        processingError, recorderError,
        setProcessingError, setRecorderError,
        processingStatus, recorderState,
        startRecording, onReanalyze,
        startProcessing,
        handleTimeUpdate, handleLoadedMetadata, handleEnded
    } = useAppOrchestration();

    const combinedError = processingError || recorderError;

    // API Key Check
    useEffect(() => {
        const checkKey = async () => {
            if ((window as any).aistudio) {
                const hasKey = await (window as any).aistudio.hasSelectedApiKey();
                setHasApiKey(hasKey);
            } else {
                setHasApiKey(true);
            }
        };
        checkKey();
    }, []);

    // Auth Modal handling
    const handleAuthRequired = () => {
        setIsAuthModalOpen(true);
    };

    const handleNavigate = (view: AppView) => {
        const protectedViews: AppView[] = ['profile', 'create', 'pricing', 'discovery'];

        if (protectedViews.includes(view) && !user) {
            console.warn('[AppContent] Blocking navigation to protected view:', view);
            handleAuthRequired();
            return;
        }

        if (view === 'profile' && user) {
            setProfileUserId(user.uid);
        }

        setCurrentView(view);
    };

    const handleUserClick = (userId: string) => {
        console.log('[AppContent] handleUserClick triggered for:', userId);
        if (!user) {
            handleAuthRequired();
            return;
        }
        setProfileUserId(userId);
        setCurrentView('profile');
    };

    // Protect routes when user logs out
    useEffect(() => {
        const protectedViews: (AppView | 'user_feed')[] = ['profile', 'create', 'pricing', 'discovery'];
        if (!authLoading && !user && protectedViews.includes(currentView)) {
            console.warn('[AppContent] Promoting to Feed due to missing auth for view:', currentView);
            setCurrentView('feed');
        }
    }, [user, currentView, authLoading]);

    const handleBackFromProfile = () => {
        setCurrentView('feed');
        setProfileUserId(null);
    };

    const handleDiscoveryVideoClick = async (video: KaraokeVideo) => {
        const videos = await getVideos();
        setStaticVideos(videos.videos);
        setInitialVideoId(video.id);
        setCurrentView('user_feed');
    };

    const handleVideoClick = async (video: KaraokeVideo) => {
        console.log('[AppContent] handleVideoClick triggered for:', video.id);

        // Optimistic update: Show the clicked video immediately to preserve user gesture token for autoplay
        const tempVideos = [video];
        setStaticVideos(tempVideos);
        setInitialVideoId(video.id);
        setCurrentView('user_feed');

        try {
            // Fetch full list in background
            const videos = await getUserVideos(video.userId);

            // Ensure we don't disrupt the playing video. 
            // If the user already navigated away, don't update.
            if (isMountedRef.current && currentView === 'user_feed') { // Check if still viewing
                // We ideally want to replace the list but keep the current video playing.
                // Feed keys by ID, so replacing the array where video[0] is the same ID *should* trigger a re-render
                // but might preserve the DOM if the key matches.
                // However, we need to handle the case where fetching takes time.
                setStaticVideos(videos);
            } else if (isMountedRef.current) {
                // Even if view changed, update state for next time? No, might confuse.
                // Actually `currentView` check above is tricky because `currentView` is state, 
                // and we are in a closure. 
                // Better to just set it.
                setStaticVideos(videos);
            }
        } catch (error) {
            console.error('[AppContent] Failed to fetch user videos:', error);
            // Fallback: If fetch fails, we at least have the one video.
        }
    };

    if (authLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-slate-950 text-white">
                <div className="w-8 h-8 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="h-dvh flex flex-col-reverse w-full mx-auto bg-slate-950 relative md:flex-row md:max-w-7xl md:overflow-hidden font-sans selection:bg-indigo-500/30">
            {/* Audio Element Hidden */}
            <audio
                ref={audioRef}
                src={audioSrc || undefined}
                crossOrigin="anonymous"
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onEnded={handleEnded}
                className="hidden"
            />

            {!hasApiKey && (
                <div className="fixed top-4 right-4 z-[100] bg-indigo-600 text-white px-4 py-2 rounded shadow-lg pointer-events-auto cursor-pointer" onClick={handleSelectKey}>
                    <div className="flex items-center gap-2 text-sm font-bold">
                        <Key className="w-4 h-4" />
                        <span>Connect AI Studio</span>
                    </div>
                </div>
            )}

            <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />

            <Navigation
                currentView={currentView === 'user_feed' ? 'feed' : currentView}
                onNavigate={handleNavigate}
            />

            <main className="flex-1 relative w-full h-full overflow-hidden bg-slate-950">
                {combinedError && (
                    <div className={`absolute top-4 right-4 z-[100] ${combinedError.toLowerCase().includes('limit') ? 'bg-indigo-600' : 'bg-red-500'} text-white px-6 py-4 rounded shadow-2xl flex items-center gap-4 animate-in slide-in-from-top-4 backdrop-blur-md`}>
                        <AlertCircle className="w-5 h-5" />
                        <div className="flex flex-col">
                            <span className="font-bold">{combinedError.toLowerCase().includes('limit') ? 'AI Trial Limit' : 'Error'}</span>
                            <span className="text-sm opacity-90">{combinedError}</span>
                        </div>
                        <button
                            onClick={() => { setProcessingError(null); setRecorderError(null); }}
                            className="ml-2 opacity-50 hover:opacity-100 p-1"
                        >
                            ✕
                        </button>
                    </div>
                )}

                {recovering && (
                    <div className="absolute top-4 left-4 z-[100] bg-indigo-600/90 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 animate-pulse text-xs font-bold backdrop-blur-md">
                        <div className="w-2 h-2 bg-indigo-200 rounded-full animate-ping" />
                        Syncing offline videos...
                    </div>
                )}

                {currentView === 'feed' && (
                    <div className="h-full w-full animate-fade-in">
                        <Feed
                            videos={mainFeed.videos}
                            loading={mainFeed.loading}
                            onUserClick={handleUserClick}
                            onAuthRequired={handleAuthRequired}
                            loadMore={mainFeed.loadMore}
                            hasMore={mainFeed.hasMore}
                        />
                    </div>
                )}

                {currentView === 'create' && user && (
                    <div className="h-full w-full animate-fade-in overflow-y-auto">
                        <CreationWizard
                            onAudioUpload={handleAudioUpload}
                            processingStatus={processingStatus}
                            processingError={combinedError}
                            onResetProcessing={() => {
                                setCurrentStep('upload');
                                setProcessingError(null);
                                setRecorderError(null);
                            }}
                            audioRef={audioRef}
                            visualizerRef={visualizerRef}
                            analyser={analyser}
                            togglePlay={togglePlay}
                            onReanalyze={() => audioFile && startProcessing(audioFile)}
                            recorderState={recorderState}
                            startRecording={startRecording}
                        />
                    </div>
                )}

                {currentView === 'user_feed' && (
                    <div className="h-full w-full animate-fade-in">
                        <Feed
                            videos={staticVideos}
                            initialVideoId={initialVideoId}
                            onUserClick={handleUserClick}
                            onAuthRequired={handleAuthRequired}
                            onBack={() => setCurrentView('discovery')}
                        />
                    </div>
                )}

                {currentView === 'discovery' && (
                    <div className="h-full w-full animate-slide-up">
                        <DiscoveryPage
                            onVideoClick={handleDiscoveryVideoClick}
                            onUserClick={handleUserClick}
                        />
                    </div>
                )}

                {currentView === 'profile' && profileUserId && (
                    <div className="h-full w-full animate-fade-in">
                        <ProfilePage
                            userId={profileUserId}
                            onBack={handleBackFromProfile}
                            onVideoClick={handleVideoClick}
                        />
                    </div>
                )}

                {currentView === 'pricing' && (
                    <div className="h-full w-full animate-scale-in">
                        <PricingPage onBack={() => handleNavigate('feed')} />
                    </div>
                )}
            </main>
        </div>
    );
};

const App: React.FC = () => {
    return (
        <ProjectProvider>
            <AppContent />
        </ProjectProvider>
    );
};

export default App;
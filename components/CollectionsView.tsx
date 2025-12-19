import React, { useEffect, useState } from 'react';
import { ArrowLeft, Play, Film, Clock, Calendar } from 'lucide-react';
import { Collection, Project } from '../types';
import {
    getOrCreateUserGallery,
    getProjectsFromIds
} from '../services/collectionService';
import { useAuth } from '../hooks/useAuth';

interface CollectionsViewProps {
    onBack: () => void;
}

const CollectionsView: React.FC<CollectionsViewProps> = ({ onBack }) => {
    const { user } = useAuth();
    const [gallery, setGallery] = useState<Collection | null>(null);
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (user?.uid) {
            loadGallery();
        }
    }, [user?.uid]);

    const loadGallery = async () => {
        if (!user?.uid) return;
        try {
            const galleryData = await getOrCreateUserGallery(user.uid);
            setGallery(galleryData);

            if (galleryData.projectIds && galleryData.projectIds.length > 0) {
                const projectsData = await getProjectsFromIds(galleryData.projectIds);
                setProjects(projectsData);
            }
        } catch (error) {
            console.error("Failed to load gallery:", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-950 text-white p-8 pt-24">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={onBack}
                            className="p-2 hover:bg-white/10 rounded-full transition-colors"
                        >
                            <ArrowLeft className="w-6 h-6" />
                        </button>
                        <div>
                            <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                                My Workspace
                            </h1>
                            <p className="text-slate-400 text-sm mt-1">
                                Your generated videos and masterpieces
                            </p>
                        </div>
                    </div>
                </div>

                {/* Content */}
                {loading ? (
                    <div className="flex justify-center py-20">
                        <div className="w-8 h-8 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
                    </div>
                ) : projects.length === 0 ? (
                    <div className="text-center py-20 bg-white/5 rounded-3xl border border-white/5 border-dashed">
                        <Film className="w-16 h-16 mx-auto text-slate-600 mb-4" />
                        <h3 className="text-xl font-medium text-slate-300 mb-2">No videos yet</h3>
                        <p className="text-slate-500 mb-6">Create your first video to see it here.</p>
                        <button
                            onClick={onBack}
                            className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
                        >
                            Start Creating
                        </button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {projects.map(project => (
                            <div
                                key={project.id}
                                className="group bg-slate-900/50 hover:bg-slate-900 border border-white/5 hover:border-indigo-500/30 rounded-2xl overflow-hidden transition-all hover:shadow-2xl hover:shadow-indigo-500/10"
                            >
                                {/* Thumbnail Container */}
                                <div className="aspect-video bg-black relative overflow-hidden">
                                    {project.assets.videoUrl ? (
                                        <video
                                            src={project.assets.videoUrl}
                                            className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                                            preload="metadata"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-600">
                                            <Film className="w-12 h-12" />
                                        </div>
                                    )}

                                    {/* Overlay Play Button */}
                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 backdrop-blur-[1px]">
                                        <div className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 text-white shadow-xl hover:scale-110 transition-transform cursor-pointer">
                                            <Play className="w-5 h-5 fill-white" />
                                        </div>
                                    </div>

                                    {/* Status Badge */}
                                    <div className="absolute top-2 right-2 px-2 py-1 rounded-md text-xs font-medium bg-black/60 backdrop-blur-md border border-white/10">
                                        {project.status.toUpperCase()}
                                    </div>
                                </div>

                                {/* Details */}
                                <div className="p-4">
                                    <h3 className="text-lg font-bold mb-1 truncate group-hover:text-indigo-300 transition-colors">
                                        {project.name}
                                    </h3>
                                    <div className="flex items-center gap-4 text-xs text-slate-500 mt-3">
                                        <div className="flex items-center gap-1">
                                            <Clock className="w-3 h-3" />
                                            <span>{project.metadata.duration}s</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Calendar className="w-3 h-3" />
                                            <span>
                                                {project.createdAt?.seconds
                                                    ? new Date(project.createdAt.seconds * 1000).toLocaleDateString()
                                                    : 'Just now'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CollectionsView;

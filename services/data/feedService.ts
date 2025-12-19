
import { KaraokeVideo } from '../../types';
import { getVideos } from './dataService';

export const getFeed = async (genre: string, pageToken?: string): Promise<{ videos: KaraokeVideo[], nextPageToken: string | null }> => {
    const data = await getVideos();
    return { videos: data.videos, nextPageToken: null };
};

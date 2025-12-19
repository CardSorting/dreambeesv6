
import { KaraokeVideo } from '../../types';
import { getVideos } from './dataService';

export const getFeed = async (genre: string, pageToken?: string): Promise<{ videos: KaraokeVideo[], nextPageToken: string | null }> => {
    const data = await getVideos(pageToken, 5, genre); // Using 5 as default limit for now, or could be passed in
    return { videos: data.videos, nextPageToken: data.nextPageToken };
};

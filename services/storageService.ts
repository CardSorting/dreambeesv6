const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

/**
 * Uploads a video blob to the backend, which stores it in Backblaze B2.
 * @param videoBlob The video Blob to upload
 * @returns The public URL of the uploaded video
 */
export const uploadVideoToStorage = async (videoBlob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(videoBlob);
        reader.onloadend = async () => {
            try {
                const base64data = reader.result as string;
                // Remove prefix if present (e.g. "data:video/webm;base64,")
                const content = base64data.split(',')[1];

                const response = await fetch(`${API_BASE_URL}/upload-video`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        videoBase64: content,
                        mimeType: videoBlob.type
                    }),
                });

                if (!response.ok) {
                    const error = await response.json();
                    throw new Error(error.error || 'Failed to upload video');
                }

                const data = await response.json();
                resolve(data.url);
            } catch (error) {
                reject(error);
            }
        };
        reader.onerror = (error) => reject(error);
    });
};

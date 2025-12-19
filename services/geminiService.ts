const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

async function handleResponse(response: Response, errorMessage: string) {
  if (!response.ok) {
    let errorDetail = '';
    try {
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        const errorData = await response.json();
        errorDetail = errorData.error || errorData.message || '';
      } else {
        const text = await response.text();
        errorDetail = `Response was not JSON (Type: ${contentType}). First 100 chars: ${text.substring(0, 100)}`;
      }
    } catch (e) {
      errorDetail = 'Could not parse error response';
    }
    throw new Error(`${errorMessage}: ${response.status} ${response.statusText}. ${errorDetail}`);
  }
  return response.json();
}

export const generateBackgroundImage = async (prompt: string): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/generate-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  const data = await handleResponse(response, 'Failed to generate image');
  return data.imageUrl;
};

export const uploadAudio = async (audioBase64: string, mimeType: string): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/upload-video`, { // Reusing video upload route for now
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ videoBase64: audioBase64, mimeType }),
  });

  const data = await handleResponse(response, 'Failed to upload audio');
  return data.url;
};

export const generateLrcFromAudio = async (audioBase64: string | null, mimeType: string, audioUrl?: string): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/generate-lrc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, audioUrl, mimeType }),
  });

  const data = await handleResponse(response, 'Failed to generate LRC');
  return data.lrc;
};

export const generateStoryboardFromAudio = async (audioBase64: string | null, mimeType: string, style: string, audioUrl?: string): Promise<any[]> => {
  const response = await fetch(`${API_BASE_URL}/generate-storyboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, audioUrl, mimeType, style }),
  });

  const data = await handleResponse(response, 'Failed to generate storyboard');
  return data.scenes;
};

export const generateLrcFromText = async (rawText: string, songDuration: number): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/generate-lrc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ textData: rawText, songDuration }),
  });

  const data = await handleResponse(response, 'Failed to generate LRC from text');
  return data.lrc;
};
const API_BASE_URL = '/api'; // Proxied by Vite

export const generateBackgroundImage = async (prompt: string): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/generate-image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Failed to generate image');
  }

  const data = await response.json();
  return data.imageUrl;
};

export const generateLrcFromAudio = async (audioBase64: string, mimeType: string): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/generate-lrc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Failed to generate LRC');
  }

  const data = await response.json();
  return data.lrc;
};

export const generateStoryboardFromAudio = async (audioBase64: string, mimeType: string, style: string): Promise<any[]> => {
  const response = await fetch(`${API_BASE_URL}/generate-storyboard`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType, style }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Failed to generate storyboard');
  }

  const data = await response.json();
  return data.scenes;
};

export const generateLrcFromText = async (rawText: string, songDuration: number): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/generate-lrc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ textData: rawText, songDuration }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || 'Failed to generate LRC from text');
  }

  const data = await response.json();
  return data.lrc;
};
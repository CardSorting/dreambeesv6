
async function testUpload() {
    const baseUrl = 'http://localhost:3001/api/v1';
    const testBase64 = 'SGVsbG8gV29ybGQh'; // "Hello World!" in base64
    const mimeType = 'video/webm';

    try {
        console.log('Testing upload to:', `${baseUrl}/upload-media`);
        const response = await fetch(`${baseUrl}/upload-media`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                videoBase64: testBase64,
                mimeType
            })
        });

        const data = await response.json();
        console.log('Response Status:', response.status);
        console.log('Response Data:', JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('Test Failed:', error);
    }
}

testUpload();

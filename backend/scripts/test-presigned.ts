import '../src/config/env.js';
import { getPresignedUploadUrl } from '../src/lib/storage.js';
import fetch from 'node-fetch';

async function testPresigned() {
    console.log('Testing Pre-signed URL generation...');
    try {
        const mimeType = 'video/webm';
        const result = await getPresignedUploadUrl(mimeType, 'test-uploads');

        console.log('Generated URL:', result.url);
        console.log('File Key:', result.key);

        console.log('\nTesting PUT upload to the signed URL...');
        const testContent = Buffer.from('Test video content');

        const response = await fetch(result.url, {
            method: 'PUT',
            body: testContent,
            headers: {
                'Content-Type': mimeType
            }
        });

        if (response.ok) {
            console.log('✅ Upload successful! Status:', response.status);

            // Generate public URL for checking (logic copied from mediaService)
            const publicUrlBase = process.env.B2_PUBLIC_URL || process.env.B2_PUBLIC_URL_PREFIX;
            const bucketName = process.env.B2_BUCKET;
            let publicUrl;
            if (publicUrlBase) {
                publicUrl = `${publicUrlBase}/${result.key}`;
            } else {
                publicUrl = `${process.env.B2_ENDPOINT}/${bucketName}/${result.key}`;
            }

            console.log('Public URL to verify:', publicUrl);

            // Try to fetch it back to verify ACL (public-read)
            console.log('\nVerifying public accessibility...');
            const getResponse = await fetch(publicUrl);
            if (getResponse.ok) {
                console.log('✅ File is publicly accessible!');
            } else {
                console.log('❌ File is NOT publicly accessible. Status:', getResponse.status);
            }
        } else {
            console.log('❌ Upload failed! Status:', response.status);
            const errorText = await response.text();
            console.log('Error:', errorText);
        }
    } catch (error) {
        console.error('Test error:', error);
    }
}

testPresigned();

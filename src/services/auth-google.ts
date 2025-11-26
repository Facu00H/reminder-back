function pemToBinary(pem: string): Uint8Array {
	const base64 = pem
		.replace(/-----BEGIN PRIVATE KEY-----/, "")
		.replace(/-----END PRIVATE KEY-----/, "")
		.replace(/\s/g, "");
	const binaryString = atob(base64);
	const bytes = new Uint8Array(binaryString.length);
	for (let i = 0; i < binaryString.length; i++) {
		bytes[i] = binaryString.charCodeAt(i);
	}
	return bytes;
}

async function importPrivateKey(pem: string): Promise<CryptoKey> {
	const binaryDer = pemToBinary(pem);
	return await crypto.subtle.importKey(
		"pkcs8",
		binaryDer,
		{
			name: "RSASSA-PKCS1-v1_5",
			hash: "SHA-256",
		},
		false,
		["sign"],
	);
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | Uint8Array): string {
	const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
	let binary = "";
	for (let i = 0; i < bytes.byteLength; i++) {
		binary += String.fromCharCode(bytes[i]);
	}
	return btoa(binary)
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

export async function getAccessToken(
	clientEmail: string,
	privateKey: string,
	scopes: string[],
): Promise<string> {
	const header = {
		alg: "RS256",
		typ: "JWT",
	};

	const now = Math.floor(Date.now() / 1000);
	const claimSet = {
		iss: clientEmail,
		scope: scopes.join(" "),
		aud: "https://oauth2.googleapis.com/token",
		exp: now + 3600,
		iat: now,
	};

	const encodedHeader = arrayBufferToBase64Url(
		new TextEncoder().encode(JSON.stringify(header)),
	);
	const encodedClaimSet = arrayBufferToBase64Url(
		new TextEncoder().encode(JSON.stringify(claimSet)),
	);

	const key = await importPrivateKey(privateKey);
	const signature = await crypto.subtle.sign(
		"RSASSA-PKCS1-v1_5",
		key,
		new TextEncoder().encode(`${encodedHeader}.${encodedClaimSet}`),
	);
	const encodedSignature = arrayBufferToBase64Url(signature);

	const jwt = `${encodedHeader}.${encodedClaimSet}.${encodedSignature}`;

	const response = await fetch("https://oauth2.googleapis.com/token", {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
		},
		body: new URLSearchParams({
			grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
			assertion: jwt,
		}),
	});

	if (!response.ok) {
		const text = await response.text();
		throw new Error(`Failed to get access token: ${text}`);
	}

	const data = (await response.json()) as { access_token: string };
	return data.access_token;
}

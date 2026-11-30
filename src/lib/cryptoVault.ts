/**
 * Client-side Zero-Knowledge Encryption Vault using Web Crypto API (AES-256-GCM + PBKDF2)
 * Never transmits or persists the user's raw passphrase.
 */

const VERIFIER_PLAINTEXT = 'JAGAKONTAK_VAULT_VERIFIED_V1';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateVaultSalt(): string {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return toBase64(salt);
}

export async function deriveVaultKey(passphrase: string, saltBase64: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  const saltBytes = fromBase64(saltBase64);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVaultText(plaintext: string, key: CryptoKey): Promise<string> {
  if (!plaintext.trim()) return '';
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);

  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  return `v1:${toBase64(iv)}:${toBase64(new Uint8Array(cipherBuffer))}`;
}

export async function decryptVaultText(payload: string, key: CryptoKey): Promise<string> {
  if (!payload) return '';
  if (!payload.startsWith('v1:')) {
    return payload;
  }

  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Format ciphertext tidak valid.');
  }

  const iv = fromBase64(parts[1]);
  const cipherBytes = fromBase64(parts[2]);

  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    cipherBytes.buffer as ArrayBuffer
  );

  return new TextDecoder().decode(plainBuffer);
}

export async function createVaultVerifier(key: CryptoKey): Promise<string> {
  return encryptVaultText(VERIFIER_PLAINTEXT, key);
}

export async function verifyVaultKey(verifierPayload: string, key: CryptoKey): Promise<boolean> {
  if (!verifierPayload) return true;
  try {
    const decrypted = await decryptVaultText(verifierPayload, key);
    return decrypted === VERIFIER_PLAINTEXT;
  } catch {
    return false;
  }
}

export async function sha256Fingerprint(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

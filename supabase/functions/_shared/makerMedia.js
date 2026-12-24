import { PHOTO_BYTES, PHOTO_TYPES, hasImageSignature, validatePhotoFile } from './entitlements.js';

export const VIDEO_BYTES = 30 * 1024 * 1024;
export const makerMediaExtensions = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/webm': 'webm', 'video/mp4': 'mp4',
};

export function validateMakerFile(file, kind) {
  if (kind === 'image') return validatePhotoFile(file);
  if (kind !== 'video' || !['video/mp4', 'video/webm'].includes(file.type)) throw new Error('Choose an MP4 or WebM video.');
  if (!file.size || file.size > VIDEO_BYTES) throw new Error('Choose a video up to 30 MB.');
}

export function hasMakerSignature(bytes, type) {
  if (PHOTO_TYPES.includes(type)) return bytes.length <= PHOTO_BYTES && hasImageSignature(bytes, type);
  if (bytes.length < 12 || bytes.length > VIDEO_BYTES) return false;
  if (type === 'video/mp4') return String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp'
    && /^(isom|iso[2-9]|mp4[12]|avc1|M4V |dash)$/.test(String.fromCharCode(...bytes.slice(8, 12)));
  return type === 'video/webm' && [26, 69, 223, 163].every((byte, index) => bytes[index] === byte)
    && new TextDecoder().decode(bytes.slice(4, 256)).includes('webm');
}

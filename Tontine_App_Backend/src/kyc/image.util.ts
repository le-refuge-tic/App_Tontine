/** Formats de photo acceptés pour le KYC, avec leur extension. */
const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Taille maximale d'une photo KYC (l'application les réduit avant l'envoi). */
export const TAILLE_MAX_PHOTO_KYC = 5 * 1024 * 1024;

/**
 * Reconnaît le format d'une image à ses premiers octets (« signature »), sans
 * croire le type annoncé par l'application. Null : format refusé.
 */
export function typeMimeImage(contenu: Buffer): string | null {
  if (
    contenu.length >= 3 &&
    contenu[0] === 0xff &&
    contenu[1] === 0xd8 &&
    contenu[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    contenu.length >= 8 &&
    contenu
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (
    contenu.length >= 12 &&
    contenu.toString('ascii', 0, 4) === 'RIFF' &&
    contenu.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function extensionImage(typeMime: string): string {
  return EXTENSIONS[typeMime] ?? 'bin';
}

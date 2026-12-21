import { extensionImage, typeMimeImage } from './image.util';

describe('typeMimeImage', () => {
  it('reconnaît JPEG, PNG et WebP à leurs premiers octets', () => {
    expect(typeMimeImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe(
      'image/jpeg',
    );
    expect(
      typeMimeImage(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]),
      ),
    ).toBe('image/png');
    expect(
      typeMimeImage(
        Buffer.concat([
          Buffer.from('RIFF'),
          Buffer.from([1, 2, 3, 4]),
          Buffer.from('WEBPVP8 '),
        ]),
      ),
    ).toBe('image/webp');
  });

  it('refuse tout le reste (PDF, texte, fichier vide)', () => {
    expect(typeMimeImage(Buffer.from('%PDF-1.7'))).toBeNull();
    expect(typeMimeImage(Buffer.from('<svg></svg>'))).toBeNull();
    expect(typeMimeImage(Buffer.alloc(0))).toBeNull();
  });

  it('donne l’extension du fichier', () => {
    expect(extensionImage('image/jpeg')).toBe('jpg');
    expect(extensionImage('image/png')).toBe('png');
    expect(extensionImage('image/webp')).toBe('webp');
  });
});

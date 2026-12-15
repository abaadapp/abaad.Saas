import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AttachmentCard } from '@/Components/conversations/Thread';

/** (WA-MEDIA) مرفقُ المحادثة يُعرض بنوعه: ملصقٌ بلا إطار، ومشغّلُ صوت، ومشغّلُ فيديو — والصورةُ والملفّ كما كانا. */

const base = { name: 'whatsapp-20261212-101500.ogg', size: 20480, url: '/admin/whatsapp-inbox/attachments/9' };

describe('بطاقةُ المرفق بنوعه', () => {
    it('الصوتُ: مشغّلٌ مضمَّن لا يُحمَّل حتى يُضغط', () => {
        render(<AttachmentCard {...base} image={false} kind="audio" />);

        const player = screen.getByTestId('attachment-audio') as HTMLAudioElement;
        expect(player.getAttribute('src')).toBe(base.url);
        expect(player.getAttribute('preload')).toBe('none');
        expect(player.hasAttribute('controls')).toBe(true);
    });

    it('الفيديو: مشغّلٌ يقرأ البياناتِ الوصفيّةَ وحدها', () => {
        render(<AttachmentCard {...base} name="clip.mp4" image={false} kind="video" />);

        const player = screen.getByTestId('attachment-video');
        expect(player.getAttribute('preload')).toBe('metadata');
        expect(player.hasAttribute('controls')).toBe(true);
    });

    it('الملصقُ: صورةٌ بلا اسمٍ ولا رابط تنزيل', () => {
        render(<AttachmentCard {...base} name="sticker.webp" image kind="sticker" />);

        expect(screen.getByTestId('attachment-sticker').getAttribute('src')).toBe(base.url);
        expect(screen.queryByText('sticker.webp')).toBeNull();
    });

    it('بلا kind (الدعم والمبيعات): الصورةُ صورةٌ والملفّ ملفٌّ كما كانا', () => {
        const { rerender } = render(<AttachmentCard {...base} name="a.jpg" image />);
        expect(screen.getByRole('img').getAttribute('alt')).toBe('a.jpg');

        rerender(<AttachmentCard {...base} name="فاتورة.pdf" image={false} />);
        expect(screen.getByRole('link').getAttribute('href')).toBe(base.url);
        expect(screen.queryByTestId('attachment-audio')).toBeNull();
    });
});

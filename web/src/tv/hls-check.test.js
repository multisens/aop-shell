// ABNT NBR 25602, Annex C: HLS in fragmented MPEG-4 only.
import { describe, expect, test } from 'vitest';
import { hlsRefusal } from './hls-check.js';

const LIVE = 'http://localhost:8082/live/';
const MASTER = `${LIVE}video/master.m3u8`;
const MEDIA_FMP4 = '#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:2,\nseg1.m4s\n';
const MEDIA_TS = '#EXTM3U\n#EXTINF:2,\nseg1.ts\n';
const master = '#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",URI="audio.m3u8"\n'
    + '#EXT-X-STREAM-INF:BANDWIDTH=1000,AUDIO="a"\nvideo.m3u8\n';

function server(files) {
    const asked = [];
    const fetchText = async (url) => {
        asked.push(url);
        if (!(url in files)) {
            throw new Error('HTTP 404');
        }
        return files[url];
    };
    return { asked, fetchText };
}

describe('conferencia do HLS', () => {
    test('a mestre e as de midia em fMP4 passam', async () => {
        const s = server({ [MASTER]: master, [`${LIVE}video/audio.m3u8`]: MEDIA_FMP4,
            [`${LIVE}video/video.m3u8`]: MEDIA_FMP4 });
        expect(await hlsRefusal(MASTER, s.fetchText)).toBe('');
        expect(s.asked).toHaveLength(3);
    });

    test('playlist de midia sem #EXT-X-MAP e recusada', async () => {
        const s = server({ [MASTER]: master, [`${LIVE}video/audio.m3u8`]: MEDIA_TS });
        expect(await hlsRefusal(MASTER, s.fetchText)).toMatch(/audio\.m3u8: sem #EXT-X-MAP/);
    });

    test('playlist de midia direta: so ela e lida; sem resposta, recusada', async () => {
        const direct = `${LIVE}video/video.m3u8`;
        expect(await hlsRefusal(direct, server({ [direct]: MEDIA_FMP4 }).fetchText)).toBe('');
        expect(await hlsRefusal(direct, server({}).fetchText)).toMatch(/HTTP 404/);
    });
});

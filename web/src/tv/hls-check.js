// ABNT NBR 25602, Annex C: HLS media segments in fragmented MPEG-4 only. A
// media playlist without #EXT-X-MAP has MPEG-2 TS (or packed audio)
// segments.

const HLS_MASTER_TAG = '#EXT-X-STREAM-INF';
const HLS_MEDIA_TAG = '#EXT-X-MEDIA:';
const HLS_MAP_TAG = '#EXT-X-MAP';
const HLS_URI_ATTRIBUTE = /URI="([^"]*)"/;

// The reason of the refusal of the playlist, or '' when every media
// playlist has #EXT-X-MAP; a playlist not read is refused. fetchText(url)
// gives the text of a playlist, or rejects.
export async function hlsRefusal(url, fetchText) {
    let text;
    try {
        text = await fetchText(url);
    } catch (err) {
        return `${url}: ${err.message}`;
    }
    if (!text.includes(HLS_MASTER_TAG)) {
        return mediaPlaylistRefusal(url, text);
    }
    for (const mediaUrl of mediaPlaylistUrls(text, url)) {
        let media;
        try {
            media = await fetchText(mediaUrl);
        } catch (err) {
            return `${mediaUrl}: ${err.message}`;
        }
        const refusal = mediaPlaylistRefusal(mediaUrl, media);
        if (refusal !== '') {
            return refusal;
        }
    }
    return '';
}

// The text of a playlist by HTTP; a status other than 2xx rejects.
export async function fetchPlaylist(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response.text();
}

function mediaPlaylistRefusal(url, text) {
    if (text.includes(HLS_MAP_TAG)) {
        return '';
    }
    return `${url}: sem ${HLS_MAP_TAG}, segmentos MPEG-2 TS`;
}

// The media playlists of a master playlist: the URI after each
// #EXT-X-STREAM-INF and the URI attribute of each #EXT-X-MEDIA, resolved
// against the master playlist.
function mediaPlaylistUrls(text, base) {
    const lines = text.split(/\r?\n/).map((line) => line.trim());
    const urls = [];
    lines.forEach((line, index) => {
        if (line.startsWith(HLS_MEDIA_TAG)) {
            const match = HLS_URI_ATTRIBUTE.exec(line);
            if (match) {
                urls.push(new URL(match[1], base).href);
            }
        } else if (line.startsWith(HLS_MASTER_TAG) && index + 1 < lines.length) {
            urls.push(new URL(lines[index + 1], base).href);
        }
    });
    return urls;
}

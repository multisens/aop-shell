// The playback events of Table C.29, from the video element.
import { expect, test } from 'vitest';
import { watchPlayback } from './player-events.js';

function watched() {
    const video = document.createElement('video');
    const events = [];
    const playback = watchPlayback(video, (event) => events.push(event));
    const fire = (...names) => names.forEach((name) => video.dispatchEvent(new Event(name)));
    return { video, events, playback, fire };
}

test('inicio, pausa, retomada e parada', () => {
    const { events, playback, fire } = watched();
    playback.stopped();
    fire('play', 'playing', 'pause', 'play', 'playing', 'playing');
    playback.stopped();
    fire('pause', 'playing');
    expect(events.map((event) => event.eventType)).toEqual(['started', 'paused', 'resumed', 'stopped', 'started']);
});

test('buffering: a volta do playing depois de waiting nao e retomada', () => {
    const { events, fire } = watched();
    fire('playing', 'waiting', 'canplay', 'playing');
    expect(events.map((event) => event.eventType)).toEqual(['started', 'waiting', 'canPlay']);
});

test('tempo em milissegundos, taxa, erro e nova representacao', () => {
    const { video, events, playback, fire } = watched();
    Object.defineProperty(video, 'currentTime', { value: 1.2345 });
    Object.defineProperty(video, 'playbackRate', { value: 1.5 });
    fire('timeupdate', 'ratechange');
    playback.failed(27, 'manifest');
    playback.adapted({ width: 1920, height: 1080, bitrate: 477000, qualityIndex: 1 });
    expect(events).toEqual([
        { eventType: 'timeupdate', currTime: 1235 },
        { eventType: 'playbackRateChange', playbackRate: 1.5 },
        { eventType: 'error', code: 27, message: 'manifest' },
        { eventType: 'adaptationChange', width: 1920, height: 1080, bitrate: 477000 },
    ]);
});

test('depois do erro, a reproducao comeca de novo', () => {
    const { events, playback, fire } = watched();
    fire('playing');
    playback.failed(1, '');
    fire('pause', 'playing');
    expect(events.map((event) => event.eventType)).toEqual(['started', 'error', 'started']);
});

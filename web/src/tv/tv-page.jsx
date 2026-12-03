// The page of the TV: the video, graphics and interface layers, the notice
// element above them and the remote control, joined by the event bus and
// driven by the aop/display/layers topics.
import { useEffect, useMemo } from 'react';
import { BusContext } from './bus-context.js';
import { createEventBus } from './event-bus.js';
import { linkMqtt } from './mqtt-link.js';
import { loadScript } from '../common/load-script.js';
import VideoLayer from './video-layer.jsx';
import LayerFrame from './layer-frame.jsx';
import NoticeElement from './notice-element.jsx';
import RemoteControl from './remote-control.jsx';

const MQTT_SCRIPT = '/js/mqtt.min.js';

export default function TvPage() {
    const bus = useMemo(() => createEventBus(), []);

    useEffect(() => {
        let link = null;
        let active = true;
        loadScript(MQTT_SCRIPT).then(() => {
            if (active) {
                link = linkMqtt(bus, window.mqtt.connect, window.location);
            }
        }).catch((err) => {
            console.error('MQTT da pagina nao iniciado:', err);
        });
        return () => {
            active = false;
            if (link !== null) {
                link.end();
            }
        };
    }, [bus]);

    return (
        <BusContext.Provider value={bus}>
            <div className="relative w-screen h-screen overflow-hidden pointer-events-none bg-[rgb(40,40,40)]">
                <VideoLayer />
                <LayerFrame layer="graphics" />
                <LayerFrame layer="rxgui" />
                <NoticeElement />
            </div>
            <RemoteControl />
        </BusContext.Provider>
    );
}

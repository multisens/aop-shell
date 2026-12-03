// The Bootstrap Application of aop-bootstrap-application (8.4): the
// information of the service of the BAM around the video, which the video
// layer plays below the transparent area; the menu of the platform screens
// and the current profile. The area of the current program shows the
// content metadata of BpAFR-06 when there is a Service Guide.
import { useEffect, useRef, useState } from 'react';
import { MdFullscreen } from 'react-icons/md';
import { act, read } from '../../common/api.js';
import { useFocusGrid } from '../../common/use-focus-grid.js';
import ScreenHeader from '../../common/screen-header.jsx';
import MenuBar, { MENU_ITEMS } from '../../common/menu-bar.jsx';
import ProfileBadge, { PROFILE_BADGE } from '../../common/profile-badge.jsx';
import { openMenuItem } from '../../common/menu-actions.js';
import Focusable from '../../common/focusable.jsx';
import ProgramSummary from '../../common/program-summary.jsx';
import LAYOUT from '../../../../src/bootstrap-layout.json';

const COMPONENT = 'bootstrap-application';
const FULLSCREEN = 'fullscreen';
const CATALOG = 'menu-catalog';
const PANEL = 'absolute bg-[var(--bam-background)] text-[var(--bam-foreground)]';

export default function BootstrapApplication() {
    const screen = useRef(null);
    const [service, setService] = useState(null);
    const [profile, setProfile] = useState(null);
    const [refusal, setRefusal] = useState('');

    useEffect(() => {
        act(COMPONENT, 'open').then((answer) => {
            if (answer.ok) {
                setService(answer.body);
            } else {
                setRefusal(answer.body.error || answer.body.description);
            }
        });
        read('profile-manager', 'current').then(setProfile).catch((err) => console.error('Perfil nao lido:', err));
    }, []);

    // The colors of the BAM, already in their format, and the area of the
    // video, as variables of the screen.
    useEffect(() => {
        const style = screen.current.style;
        for (const [name, value] of Object.entries(LAYOUT.video)) {
            style.setProperty(`--video-${name}`, value);
        }
        if (service !== null) {
            style.setProperty('--bam-background', service.backgroundColor);
            style.setProperty('--bam-foreground', service.foregroundColor);
        }
    }, [service]);

    const rows = [[...MENU_ITEMS.map((item) => item.id), PROFILE_BADGE], [FULLSCREEN]];
    const [focused] = useFocusGrid(rows, (id) => {
        if (id === FULLSCREEN) {
            act(COMPONENT, 'fullscreen');
        } else if (id === CATALOG) {
            act(COMPONENT, 'close', { screen: 'application-catalog' });
        } else if (id === PROFILE_BADGE) {
            act(COMPONENT, 'close', { screen: 'profile-manager' });
        } else {
            openMenuItem(id);
        }
    }, FULLSCREEN);

    return (
        <div ref={screen} className="relative w-screen h-screen overflow-hidden">
            <div className={`${PANEL} top-0 left-0 w-full h-[var(--video-top)] px-8`}>
                <ScreenHeader icon={service ? service.appIcon : ''}>
                    <MenuBar current="" focused={focused} />
                    <ProfileBadge profile={profile} focused={focused === PROFILE_BADGE} />
                </ScreenHeader>
            </div>
            <div className={`${PANEL} top-[var(--video-top)] left-0 w-[var(--video-left)] bottom-0 px-8 py-6
                flex flex-col gap-y-6`}>
                {service ? <span className="text-4xl font-semibold">{service.appName}</span> : null}
                {service ? <span className="text-2xl">{service.appDescription}</span> : null}
                {refusal ? <span className="text-2xl text-red-400">{refusal}</span> : null}
                <ProgramSummary label="Programa corrente" program={null} />
                <Focusable id={FULLSCREEN} focused={focused === FULLSCREEN} className="rounded-lg self-start">
                    <span className="flex items-center gap-x-3 px-6 py-3 rounded-lg bg-black/30 text-2xl">
                        <MdFullscreen size={40} /> Tela cheia
                    </span>
                </Focusable>
            </div>
            <div className={`${PANEL} top-[calc(var(--video-top)+var(--video-height))] left-[var(--video-left)]
                right-0 bottom-0`}></div>
            <div className={`${PANEL} top-[var(--video-top)] left-[calc(var(--video-left)+var(--video-width))]
                right-0 h-[var(--video-height)]`}></div>
        </div>
    );
}

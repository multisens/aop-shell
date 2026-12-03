// The card of an item of the Application Catalog: the appIcon of the BAM and
// the appName; a grouping shows as a stack of cards (ACFR-32 to ACFR-35).
import Focusable from '../../common/focusable.jsx';

export default function ServiceCard({ item, focused }) {
    const grouping = item.members !== null;
    return (
        <div className="flex flex-col items-center gap-y-2">
            <Focusable id={item.serviceContextId} focused={focused} className="relative rounded-3xl">
                {grouping ? <div className="absolute -top-3 left-3 w-full h-full rounded-3xl bg-zinc-500"></div> : null}
                {grouping ? <div className="absolute -top-1.5 left-1.5 w-full h-full rounded-3xl bg-zinc-400"></div> : null}
                <div className="relative flex items-center justify-center w-56 h-56 rounded-3xl overflow-hidden bg-zinc-700">
                    {item.appIcon ? <img src={item.appIcon} alt="" className="w-full h-full object-contain" /> : null}
                </div>
            </Focusable>
            <span className="text-2xl font-medium text-center">{item.appName}</span>
        </div>
    );
}

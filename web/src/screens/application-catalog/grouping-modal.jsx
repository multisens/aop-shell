// The services of a grouping shown as one card (ACFR-34): the viewer
// chooses one of them.
import ServiceCard from './service-card.jsx';

export default function GroupingModal({ item, focused }) {
    return (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
            <div className="flex flex-col gap-y-8 bg-zinc-800 rounded-lg px-16 py-12">
                <span className="text-3xl font-medium text-center">{item.appName}</span>
                <div className="flex justify-center gap-x-6">
                    {item.members.map((member) => (
                        <ServiceCard key={member.serviceContextId} item={{ ...member, members: null }}
                            focused={focused === member.serviceContextId} />
                    ))}
                </div>
            </div>
        </div>
    );
}

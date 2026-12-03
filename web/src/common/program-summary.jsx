// A program of the Service Guide as the platform screens show it: the
// title, the schedule, the description, the genre and the content advisory
// rating (BpAFR-06). Without a program, the area says the platform has no
// Service Guide information; className, the background of the area.
export default function ProgramSummary({ label, program, className = 'bg-black/20' }) {
    return (
        <section className={`flex flex-col gap-y-2 rounded-lg p-4 text-xl ${className}`}>
            <span>{label}</span>
            {program ? <ProgramText program={program} /> : (
                <span className="opacity-60">Sem informação do Service Guide</span>
            )}
        </section>
    );
}

function ProgramText({ program }) {
    return (
        <>
            <span className="text-2xl font-semibold">{program.title}</span>
            <span className="opacity-80">{program.start} – {program.end} · {program.genre} · {program.rating}</span>
            <span className="opacity-80 line-clamp-3">{program.description}</span>
        </>
    );
}

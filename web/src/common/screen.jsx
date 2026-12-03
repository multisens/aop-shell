// The frame of a screen of the interface layer: the header and the content
// below it, over the background of the screens.
export default function Screen({ header, children, className = 'bg-black' }) {
    return (
        <div className={`flex flex-col w-screen h-screen overflow-hidden px-8 text-white ${className}`}>
            {header}
            <main className="flex-1 flex flex-col min-h-0">{children}</main>
        </div>
    );
}

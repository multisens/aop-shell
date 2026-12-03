// The header of a screen: a title or the icon of the service on the left,
// then what the screen puts in it (the menu, the profile).
export default function ScreenHeader({ title, icon, children }) {
    return (
        <header className="flex w-full items-center gap-x-6 min-h-32 py-4">
            {icon ? <img src={icon} alt="" className="h-24 rounded-lg" /> : null}
            {title ? <h1 className="text-4xl font-semibold">{title}</h1> : null}
            {children}
        </header>
    );
}

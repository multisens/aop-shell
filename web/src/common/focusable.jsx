// An item of a screen that takes the focus of the remote control.
export default function Focusable({ id, focused, className = '', children }) {
    const ring = focused ? 'outline outline-4 outline-sky-500 scale-105' : 'outline-none';
    return (
        <div id={id} className={`transition-all duration-200 ${ring} ${className}`}>
            {children}
        </div>
    );
}

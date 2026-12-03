// Scripts and style sheets of the libraries the shell serves in /js and
// /css, each loaded once, when a component first needs it.

const loaded = new Map();

// Resolves when the script at src has run; rejects if it does not load.
export function loadScript(src) {
    return loadOnce(src, () => {
        const script = document.createElement('script');
        script.src = src;
        return script;
    });
}

// Resolves when the style sheet at href has loaded.
export function loadStyle(href) {
    return loadOnce(href, () => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        return link;
    });
}

function loadOnce(url, create) {
    if (!loaded.has(url)) {
        loaded.set(url, new Promise((resolve, reject) => {
            const element = create();
            element.onload = () => resolve();
            element.onerror = () => reject(new Error(`${url} nao carregou`));
            document.head.appendChild(element);
        }));
    }
    return loaded.get(url);
}

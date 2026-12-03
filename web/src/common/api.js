// The routes of the shell the screens read and call, under /api/<component>.

const API = '/api';

// The JSON of a read route; a status other than 2xx rejects.
export async function read(component, route) {
    const response = await fetch(`${API}/${component}/${route}`);
    if (!response.ok) {
        throw new Error(`GET ${component}/${route}: HTTP ${response.status}`);
    }
    return response.json();
}

// An action with a JSON body; gives { ok, status, body }, body being the
// JSON of the answer.
export async function act(component, route, body = {}) {
    const response = await fetch(`${API}/${component}/${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const answer = await response.json();
    return { ok: response.ok, status: response.status, body: answer };
}

async function api(url, data) {
    const options = {
        method: data ? "POST" : "GET",
        headers: {"Content-Type": "application/json"},
        credentials: "same-origin"
    };

    if (data) options.body = JSON.stringify(data);

    const response = await fetch(url, options);
    const result = await response.json();

    if (!response.ok) throw new Error(result.error || "Error");
    return result;
}

async function register() {
    try {
        await api("/api/register", {
            username: username.value,
            password: password.value
        });
        message.textContent = "Registration successful!";
        loadGame();
    } catch (e) {
        message.textContent = e.message;
    }
}

async function login() {
    try {
        await api("/api/login", {
            username: username.value,
            password: password.value
        });
        loadGame();
    } catch (e) {
        message.textContent = e.message;
    }
}

async function logout() {
    await api("/api/logout", {});
    location.reload();
}

async function guess(color) {
    try {
        await api("/api/guess", {guess: color});
        result.textContent = "তোমার নির্বাচন জমা হয়েছে!";
    } catch (e) {
        result.textContent = e.message;
    }
}

async function loadGame() {
    try {
        const data = await api("/api/state");

        if (!data.user) return;

        auth.hidden = true;
        game.hidden = false;

        coins.textContent = data.user.coins;
        period.textContent = data.period;
        timer.textContent = data.seconds;

        history.innerHTML = data.history.map(r =>
            `<p>${r.period} — ${r.number} — ${r.color}</p>`
        ).join("");

        if (data.user.admin) {
            admin.hidden = false;
            const p = await api("/api/admin/preview");
            preview.textContent =
                `Next result: ${p.number} - ${p.color}`;
        }

    } catch (e) {
        console.log(e.message);
    }
}

loadGame();
setInterval(loadGame, 1000);

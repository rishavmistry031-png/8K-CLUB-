async function api(url, data) {
    const options = {
        method: data ? "POST" : "GET",
        headers: {
            "Content-Type": "application/json"
        },
        credentials: "same-origin"
    };

    if (data) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);
    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.error || "Something went wrong");
    }

    return result;
}

const $ = id => document.getElementById(id);

async function register() {
    try {
        const username = $("username").value.trim();
        const password = $("password").value;

        await api("/api/register", { username, password });

        $("message").textContent = "Registration successful!";
        await loadGame();

    } catch (error) {
        $("message").textContent = error.message;
    }
}

async function login() {
    try {
        const username = $("username").value.trim();
        const password = $("password").value;

        await api("/api/login", { username, password });

        $("message").textContent = "Login successful!";
        await loadGame();

    } catch (error) {
        $("message").textContent = error.message;
    }
}

async function logout() {
    try {
        await api("/api/logout", {});
        location.reload();
    } catch (error) {
        $("message").textContent = error.message;
    }
}

async function guess(color) {
    try {
        await api("/api/guess", { guess: color });
        $("result").textContent = "তোমার নির্বাচন জমা হয়েছে!";
    } catch (error) {
        $("result").textContent = error.message;
    }
}

async function loadGame() {
    try {
        const data = await api("/api/state");

        if (!data.user) {
            $("auth").style.display = "block";
            $("game").style.display = "none";
            return;
        }

        $("auth").style.display = "none";
        $("game").style.display = "block";

        $("coins").textContent = data.user.coins;
        $("period").textContent = data.period;
        $("timer").textContent = data.seconds;

        $("history").innerHTML = data.history.length
            ? data.history.map(round => `
                <p>
                    Period: ${round.period}
                    | Number: ${round.number}
                    | ${round.color}
                </p>
            `).join("")
            : "<p>No history yet</p>";

        if (data.user.admin) {
            $("admin").style.display = "block";

            const preview = await api("/api/admin/preview");

            $("preview").textContent =
                `Current Demo Result: ${preview.number} - ${preview.color}`;
        } else {
            $("admin").style.display = "none";
        }

    } catch (error) {
        console.log(error.message);
    }
}

loadGame();

setInterval(loadGame, 1000);

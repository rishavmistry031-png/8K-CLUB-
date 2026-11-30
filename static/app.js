let selectedType = "";
let selectedValue = "";
let selectedAmount = 10;
let quantity = 1;
let multiplier = 1;

const $ = (id) => document.getElementById(id);

async function api(url, method = "GET", data = null) {
  const options = {
    method,
    headers: { "Content-Type": "application/json" }
  };

  if (data) options.body = JSON.stringify(data);

  const response = await fetch(url, options);
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Something went wrong");
  }

  return result;
}

function showMessage(message) {
  if ($("message")) $("message").textContent = message;
}

async function register() {
  try {
    await api("/api/register", "POST", {
      username: $("username").value.trim(),
      password: $("password").value
    });

    showMessage("Registration successful!");
    await loadState();
  } catch (error) {
    showMessage(error.message);
  }
}

async function login() {
  try {
    await api("/api/login", "POST", {
      username: $("username").value.trim(),
      password: $("password").value
    });

    showMessage("Login successful!");
    await loadState();
  } catch (error) {
    showMessage(error.message);
  }
}

async function logout() {
  try {
    await api("/api/logout", "POST");
    location.reload();
  } catch (error) {
    showMessage(error.message);
  }
}

async function loadState() {
  try {
    const state = await api("/api/state");

    if (state.user) {
      if ($("auth")) $("auth").hidden = true;
      if ($("game")) $("game").hidden = false;

      if ($("balance")) {
        $("balance").textContent = state.user.coins;
      }

      if ($("usernameDisplay")) {
        $("usernameDisplay").textContent = state.user.username;
      }

      if ($("admin")) {
        $("admin").hidden = !state.user.admin;
      }
    } else {
      if ($("auth")) $("auth").hidden = false;
      if ($("game")) $("game").hidden = true;
      if ($("admin")) $("admin").hidden = true;
    }

    if ($("period")) $("period").textContent = state.period;
    if ($("timer")) $("timer").textContent = state.seconds;

    if ($("history")) {
      $("history").innerHTML = state.history.map(item => `
        <div class="history-row">
          <span>${item.period}</span>
          <span>${item.number}</span>
          <span>${item.color}</span>
        </div>
      `).join("");
    }
  } catch (error) {
    console.error(error);
  }
}

function openBet(type, value) {
  selectedType = type;
  selectedValue = value;
  selectedAmount = 10;
  quantity = 1;
  multiplier = 1;

  if ($("selectedBet")) {
    $("selectedBet").textContent = type + ": " + value;
  }

  updateBetTotal();

  if ($("betPopup")) $("betPopup").hidden = false;
}

function closeBet() {
  if ($("betPopup")) $("betPopup").hidden = true;
}

function selectAmount(amount) {
  selectedAmount = Number(amount);
  updateBetTotal();
}

function changeQuantity(change) {
  quantity = Math.max(1, quantity + Number(change));
  updateBetTotal();
}

function selectMultiplier(value) {
  multiplier = Number(value);
  updateBetTotal();
}

function updateBetTotal() {
  const total = selectedAmount * quantity * multiplier;

  if ($("totalAmount")) {
    $("totalAmount").textContent = total;
  }

  if ($("quantity")) {
    $("quantity").textContent = quantity;
  }
}

async function confirmBet() {
  if (!$("agreeRules")?.checked) {
    alert("Please agree to the demo game rules.");
    return;
  }

  if (selectedType !== "Colour") {
    alert("Number and Big/Small demo betting are not connected yet.");
    return;
  }

  try {
    await api("/api/guess", "POST", {
      guess: selectedValue
    });

    alert("Your demo colour selection was submitted!");
    closeBet();
    await loadState();
  } catch (error) {
    alert(error.message);
  }
}

async function adminPreview() {
  try {
    const result = await api("/api/admin/preview");

    if ($("adminResult")) {
      $("adminResult").textContent =
        `Period: ${result.period} | Number: ${result.number} | Colour: ${result.color}`;
    }
  } catch (error) {
    alert(error.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  if ($("register")) $("register").addEventListener("click", register);
  if ($("login")) $("login").addEventListener("click", login);

  loadState();
  setInterval(loadState, 1000);
});

/* Free Bible Apps — theme switch, phone menu, and the two forms. */
(function () {
  // Where the forms send to (the Cloudflare Worker in /worker). Change here if the address ever moves.
  var FORMS_URL = "https://forms.davarhebrew.app";
  // Optional Cloudflare Turnstile site key. Leave empty unless spam becomes a problem (see worker/README.md).
  var TURNSTILE_SITE_KEY = "";

  var root = document.documentElement;

  // Light / dark switch. Follows the phone or computer setting until someone taps the button.
  var themeBtn = document.getElementById("themeBtn");
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var dark = root.getAttribute("data-theme")
      ? root.getAttribute("data-theme") === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    var next = dark ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("fba-theme", next); } catch (e) {}
  });

  // Phone menu
  var menuBtn = document.getElementById("menuBtn"), nav = document.getElementById("nav");
  if (menuBtn && nav) menuBtn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });

  // Forms
  var loadedAt = Date.now();
  Array.prototype.forEach.call(document.querySelectorAll("form[data-form]"), function (form) {
    var status = form.querySelector(".form-status");
    var button = form.querySelector("button[type=submit]");
    var label = button.textContent;

    if (TURNSTILE_SITE_KEY) {
      var slot = document.createElement("div");
      slot.className = "cf-turnstile";
      slot.setAttribute("data-sitekey", TURNSTILE_SITE_KEY);
      form.insertBefore(slot, status);
      if (!document.getElementById("ts-script")) {
        var s = document.createElement("script");
        s.id = "ts-script"; s.async = true; s.defer = true;
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
        document.head.appendChild(s);
      }
    }

    function say(kind, text) {
      status.className = "form-status show " + kind;
      status.textContent = text;
    }
    function fieldError(input, text) {
      var err = input.parentNode.querySelector(".err");
      input.setAttribute("aria-invalid", text ? "true" : "false");
      if (err) err.textContent = text || "";
    }
    function check() {
      var firstBad = null;
      Array.prototype.forEach.call(form.querySelectorAll("input[required],textarea[required]"), function (input) {
        var v = input.value.trim(), msg = "";
        if (!v) msg = "Please fill this in.";
        else if (input.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = "That email address doesn't look right. Check for a typo.";
        fieldError(input, msg);
        if (msg && !firstBad) firstBad = input;
      });
      if (firstBad) firstBad.focus();
      return !firstBad;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      status.className = "form-status";
      if (!check()) return;
      var data = { form: form.getAttribute("data-form"), elapsed: Date.now() - loadedAt, page: location.href };
      Array.prototype.forEach.call(form.elements, function (el) { if (el.name) data[el.name] = el.value; });
      button.disabled = true; button.textContent = "Sending…";
      fetch(FORMS_URL + "/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, body: j }; }); })
        .then(function (res) {
          if (!res.ok) { var e = new Error("server"); e.shown = res.body.error; throw e; }
          var done = document.getElementById("sent");
          form.hidden = true; done.hidden = false; done.focus();
        })
        .catch(function (err) {
          button.disabled = false; button.textContent = label;
          say("bad", err.shown || "That didn't send. Check your connection and try again. Your message is still here.");
        });
    });
  });
})();

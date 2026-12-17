// ConsentDrift Privacy-Safe Registration Intent Detector
// Never reads password fields or personal form values.

(function () {
  if (window.__consentDriftAttached) return;
  window.__consentDriftAttached = true;

  const SIGNUP_REGEX = /\b(sign[\s-]?up|register|create[\s-]?account|join[\s-]?now|get[\s-]?started)\b/i;

  document.addEventListener(
    "submit",
    (event) => {
      const form = event.target;
      if (!form || !(form instanceof HTMLFormElement)) return;

      const hasEmailField = Boolean(
        form.querySelector('input[type="email"], input[name*="email" i], input[id*="email" i]')
      );
      if (!hasEmailField) return;

      const formMeta = `${form.action || ""} ${form.id || ""} ${form.className || ""}`;
      const buttonsText = Array.from(form.querySelectorAll('button, input[type="submit"]'))
        .map((el) => el.textContent || el.getAttribute("value") || "")
        .join(" ");

      if (!SIGNUP_REGEX.test(formMeta) && !SIGNUP_REGEX.test(buttonsText)) {
        return;
      }

      try {
        chrome.runtime.sendMessage({
          type: "REGISTRATION_FORM_DETECTED",
          domain: window.location.hostname.replace(/^www\./, ""),
          url: window.location.href,
          title: (document.title || window.location.hostname).slice(0, 120),
          timestamp: new Date().toISOString()
        });
      } catch (_) {
        // Extension context invalidated
      }
    },
    true
  );
})();

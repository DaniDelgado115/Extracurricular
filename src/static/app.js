document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");

  // Helper: escape HTML to avoid injection
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Helper: compute 1-2 letter initials from an email/local name
  function getInitials(email) {
    const name = String(email).split("@")[0];
    const parts = name.split(/[\.\-_]/).filter(Boolean);
    if (parts.length === 0) return (name.charAt(0) || "").toUpperCase();
    const first = parts[0][0] || "";
    const second = parts[1] ? (parts[1][0] || "") : (parts[0][1] || "");
    return (first + second).toUpperCase();
  }

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      // Clear loading message and reset select options
      activitiesList.innerHTML = "";
      activitySelect.innerHTML = '<option value="">-- Select an activity --</option>';

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;

        // Build participants HTML (list with remove 'X' buttons) or empty message
        let participantsHtml = "";
        if (!details.participants || details.participants.length === 0) {
          participantsHtml = `<div class="participants-empty">No participants yet</div>`;
        } else {
          const items = details.participants
            .map((p) => `<div class="participant-item" data-activity="${escapeHtml(name)}" data-email="${escapeHtml(p)}"><span class="participant-name" title="${escapeHtml(p)}">${escapeHtml(p)}</span><button class="remove-participant" aria-label="Remove ${escapeHtml(p)}">✖</button></div>`)
            .join("");
          participantsHtml = `<div class="participants-list">${items}<div class="participants-count">${details.participants.length}/${details.max_participants}</div></div>`;
        }

        activityCard.innerHTML = `
          <h4>${escapeHtml(name)}</h4>
          <p>${escapeHtml(details.description)}</p>
          <p><strong>Schedule:</strong> ${escapeHtml(details.schedule)}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-section">
            <h5>Participants</h5>
            ${participantsHtml}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown; disable if activity is full
        const option = document.createElement("option");
        option.value = name;
        option.textContent = `${name} (${spotsLeft} left)`;
        if (spotsLeft <= 0) option.disabled = true;
        activitySelect.appendChild(option);
      });
    } catch (error) {
      activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "message success";
        signupForm.reset();
        await fetchActivities(); // refresca participantes y disponibilidad
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "message error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "message error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  // Handle remove participant clicks (event delegation)
  activitiesList.addEventListener("click", async (event) => {
    if (!event.target.matches(".remove-participant")) return;
    const btn = event.target;
    const item = btn.closest(".participant-item");
    const activityName = item.dataset.activity;
    const email = item.dataset.email;
    if (!confirm(`Remove ${email} from ${activityName}?`)) return;
    try {
      const response = await fetch(`/activities/${encodeURIComponent(activityName)}/participants?email=${encodeURIComponent(email)}`, { method: "DELETE" });
      const result = await response.json();
      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "message success";
        await fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "message error";
      }
      messageDiv.classList.remove("hidden");
      setTimeout(() => messageDiv.classList.add("hidden"), 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to remove participant. Please try again.";
      messageDiv.className = "message error";
      messageDiv.classList.remove("hidden");
      console.error("Error removing participant:", error);
    }
  });

  // Initialize app
  fetchActivities();
});

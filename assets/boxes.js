(() => {
  const boxMetadata = {
    "DarkTrust": { platform: "htb", difficulty: "medium", os: "windows" },
    "Rubberstamp": { platform: "thm", difficulty: "medium", os: "windows" },
    "The Hollow Shell": { platform: "thm", difficulty: "medium", os: "linux" },
    "Jackpot": { platform: "thm", difficulty: "medium", os: "linux" },
    "Tony the Tiger": { platform: "thm", difficulty: "easy", os: "linux" },
    "Gallery": { platform: "thm", difficulty: "easy", os: "linux" },
    "h4cked": { platform: "thm", difficulty: "easy", os: "linux" },
    "Opacity": { platform: "thm", difficulty: "easy", os: "linux" },
    "Pyrat": { platform: "thm", difficulty: "easy", os: "linux" },
    "Lian_Yu": { platform: "thm", difficulty: "easy", os: "linux" },
    "mKingdom": { platform: "thm", difficulty: "unknown", os: "linux" },
    "Operation End-Game": { platform: "thm", difficulty: "hard", os: "windows" },
    "Operation Reroute": { platform: "thm", difficulty: "hard", os: "linux" },
    "B3dr0ck": { platform: "thm", difficulty: "easy", os: "linux" },
    "THE GUESTBOOK": { platform: "thm", difficulty: "unknown", os: "other" },
    "Airplane": { platform: "thm", difficulty: "medium", os: "linux" },
  };

  const generatedBoxes = [
    {
      name: "Airplane",
      platform: "TryHackMe",
      href: "posts/airplane.html",
      cover: "assets/airplane.svg",
      coverAlt: "Airplane writeup cover",
      description: "A medium Linux walkthrough covering LFI, process enumeration, GDB command execution, and privilege escalation.",
    },
  ];

  function renderHackingCard(box) {
    const article = document.createElement("article");
    article.className = "card hacking-note-card hacking-feature-card";
    article.innerHTML = `
      <p class="eyebrow">${box.platform} Write-Up</p>
      <h3></h3>
      <img class="hacking-feature-image" alt="" />
      <p></p>
      <a class="btn">Open Write-Up</a>
    `;
    article.querySelector("h3").textContent = box.name;
    const image = article.querySelector("img");
    image.src = box.cover;
    image.alt = box.coverAlt || `${box.name} writeup cover`;
    article.querySelector("p:not(.eyebrow)").textContent = box.description;
    article.querySelector("a").href = box.href;
    return article;
  }

  const grid = document.getElementById("shared-box-cards");
  if (!grid) return;
  generatedBoxes.forEach((box) => grid.appendChild(renderHackingCard(box)));

  const cards = Array.from(grid.querySelectorAll(".hacking-feature-card"));
  const platformLabels = { thm: "TryHackMe", htb: "Hack The Box", other: "Other" };
  const difficultyLabels = {
    "very-easy": "Very Easy",
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
    insane: "Insane",
    unknown: "Unspecified",
  };
  const osLabels = { linux: "Linux", windows: "Windows", other: "Unspecified" };
  cards.forEach((card) => {
    const title = card.querySelector("h3")?.textContent.trim() || "";
    const eyebrow = card.querySelector(".eyebrow")?.textContent || "";
    const inferredPlatform = /hack the box/i.test(eyebrow) ? "htb" : /tryhackme/i.test(eyebrow) ? "thm" : "other";
    const known = boxMetadata[title] || {};
    const metadata = {
      platform: known.platform || card.dataset.platform || inferredPlatform,
      difficulty: known.difficulty || card.dataset.difficulty || "unknown",
      os: known.os || card.dataset.os || "other",
    };
    Object.assign(card.dataset, metadata);
    if (metadata.platform !== "other") {
      card.classList.add("has-box-meta");
      const badges = document.createElement("div");
      badges.className = "box-card-meta";
      badges.setAttribute("aria-label", `Platform: ${platformLabels[metadata.platform]}; difficulty: ${difficultyLabels[metadata.difficulty]}; operating system: ${osLabels[metadata.os]}`);
      badges.innerHTML = `<span class="box-platform-badge"><small>Platform</small><strong>${platformLabels[metadata.platform]}</strong></span><span class="box-difficulty-badge"><small>Difficulty</small><strong>${difficultyLabels[metadata.difficulty]}</strong></span><span class="box-os-badge"><small>Operating system</small><strong>${osLabels[metadata.os]}</strong></span>`;
      card.querySelector("h3")?.insertAdjacentElement("beforebegin", badges);
    }
    const listMeta = document.createElement("p");
    listMeta.className = "box-list-meta";
    listMeta.innerHTML = `<span><small>Platform</small>${platformLabels[metadata.platform] || "Other"}</span><span><small>Difficulty</small>${difficultyLabels[metadata.difficulty] || "Unspecified"}</span><span><small>OS</small>${osLabels[metadata.os] || "Unspecified"}</span>`;
    card.querySelector("h3")?.insertAdjacentElement("afterend", listMeta);
  });

  const platformFilter = document.getElementById("box-platform-filter");
  const difficultyFilter = document.getElementById("box-difficulty-filter");
  const osFilter = document.getElementById("box-os-filter");
  const nameFilter = document.getElementById("box-name-filter");
  const viewAllButton = document.getElementById("box-view-all");
  const resetButton = document.getElementById("box-filter-reset");
  const count = document.getElementById("box-filter-count");
  const empty = document.getElementById("box-filter-empty");
  const DEFAULT_LIMIT = 12;
  const DAY_MS = 24 * 60 * 60 * 1000;
  let listView = false;

  function getLocalDayIndex(date) {
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
  }

  function cardTitle(card) {
    return card.querySelector("h3")?.textContent.trim() || "";
  }

  function rotationScore(card, cycleIndex) {
    const title = `${cycleIndex}:${cardTitle(card)}`;
    let hash = 2166136261;
    for (let index = 0; index < title.length; index += 1) {
      hash = Math.imul(hash ^ title.charCodeAt(index), 16777619);
    }
    return hash >>> 0;
  }

  function getCycleOrder(cycleIndex) {
    return cards.slice().sort((left, right) => {
      const score = rotationScore(left, cycleIndex) - rotationScore(right, cycleIndex);
      return score || cardTitle(left).localeCompare(cardTitle(right));
    });
  }

  const todayIndex = getLocalDayIndex(new Date());
  const groupCount = Math.max(1, Math.ceil(cards.length / DEFAULT_LIMIT));

  function getDayGroup(dayIndex) {
    const cycleIndex = Math.floor(dayIndex / groupCount);
    const groupIndex = ((dayIndex % groupCount) + groupCount) % groupCount;
    return { cycleIndex, groupIndex, order: getCycleOrder(cycleIndex) };
  }

  // Each day shows the next disjoint group of up to 12 boxes. A new cycle
  // reshuffles the full collection, and the first group is nudged if it
  // would otherwise match the previous day's selection.
  const todayGroup = getDayGroup(todayIndex);
  const rotationOrder = todayGroup.order;
  const dayStart = todayGroup.groupIndex * DEFAULT_LIMIT;
  let featuredCards = rotationOrder.slice(dayStart, dayStart + DEFAULT_LIMIT);

  if (groupCount > 1) {
    const previousGroup = getDayGroup(todayIndex - 1);
    const previousStart = previousGroup.groupIndex * DEFAULT_LIMIT;
    const previousSelection = previousGroup.order.slice(previousStart, previousStart + DEFAULT_LIMIT);
    const previousSet = new Set(previousSelection);
    const sameAsYesterday =
      featuredCards.length === previousSelection.length &&
      featuredCards.every((card) => previousSet.has(card));

    if (sameAsYesterday && todayGroup.groupIndex === 0 && rotationOrder.length > DEFAULT_LIMIT) {
      [rotationOrder[0], rotationOrder[DEFAULT_LIMIT]] = [rotationOrder[DEFAULT_LIMIT], rotationOrder[0]];
      featuredCards = rotationOrder.slice(0, DEFAULT_LIMIT);
    }
  }

  const allowedByRotation = new Set(featuredCards);

  function applyFilters() {
    const filters = {
      platform: platformFilter?.value || "all",
      difficulty: difficultyFilter?.value || "all",
      os: osFilter?.value || "all",
    };
    const query = nameFilter?.value.trim().toLowerCase() || "";
    const isBrowsing = listView || query || Object.values(filters).some((value) => value !== "all");
    let visible = 0;
    cards.forEach((card) => {
      const title = card.querySelector("h3")?.textContent.toLowerCase() || "";
      const matchesMetadata = Object.entries(filters).every(([key, value]) => value === "all" || card.dataset[key] === value);
      const matchesSearch = !query || title.includes(query);
      const matchesRotation = isBrowsing || allowedByRotation.has(card);
      const matches = matchesMetadata && matchesSearch && matchesRotation;
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    if (count) count.textContent = isBrowsing
      ? `Showing ${visible} matching ${visible === 1 ? "box" : "boxes"}`
      : `Featured rotation: ${visible} of ${cards.length} boxes`;
    if (empty) empty.hidden = visible !== 0;
  }

  function setListView(enabled) {
    listView = enabled;
    grid.classList.toggle("box-list-view", listView);
    if (viewAllButton) {
      viewAllButton.textContent = listView ? "Card View" : "All Boxes";
      viewAllButton.setAttribute("aria-pressed", String(listView));
    }
    applyFilters();
  }

  [platformFilter, difficultyFilter, osFilter].forEach((select) => select?.addEventListener("change", applyFilters));
  nameFilter?.addEventListener("input", applyFilters);
  viewAllButton?.addEventListener("click", () => setListView(!listView));
  resetButton?.addEventListener("click", () => {
    [platformFilter, difficultyFilter, osFilter].forEach((select) => { if (select) select.value = "all"; });
    if (nameFilter) nameFilter.value = "";
    applyFilters();
  });
  applyFilters();
  window.YoinkedBoxes = { metadata: boxMetadata, generated: generatedBoxes };
})();

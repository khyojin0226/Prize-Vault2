(function () {
  "use strict";

  var symbols = {
    grand: { name: "Grand", amount: 33333333, className: "grand" },
    major: { name: "Major", amount: 3333333, className: "major" },
    minor: { name: "Minor", amount: 333333, className: "minor" },
    mini: { name: "Mini", amount: 33333, className: "mini" },
    progressive: { name: "Progressive Jackpot", amount: 999999999, className: "progressive" }
  };

  var state = {
    chips: 25000000,
    baseBet: 1000000,
    featureActive: true,
    progressive: 999999999,
    currentStage: 0,
    stages: [
      { id: 1, multiplier: 1, progress: 0, ready: false, completed: false },
      { id: 2, multiplier: 1.2, progress: 0, ready: false, completed: false },
      { id: 3, multiplier: 1.5, progress: 0, ready: false, completed: false },
      { id: 4, multiplier: 1.8, progress: 0, ready: false, completed: false },
      { id: 5, multiplier: 2, progress: 0, ready: false, completed: false }
    ],
    guideSeen: false,
    board: [],
    revealed: [],
    collected: [],
    collecting: [],
    counts: { grand: 0, major: 0, minor: 0, mini: 0, progressive: 0 },
    collectedCounts: { grand: 0, major: 0, minor: 0, mini: 0, progressive: 0 },
    reward: null,
    rewardPending: false,
    pickupLocked: false,
    boostFlash: false,
    boostFlashTimer: null,
    visibleProgressiveBoostCount: 0,
    animatedPrizeAmounts: {},
    boostAmountTimers: [],
    highlightRewardKey: null,
    helpPage: 0,
    rollIndex: 0,
    hintIndex: 0
  };

  var rollingPrizeKeys = ["major", "minor", "mini"];
  var pickupHints = ["Match 3 Symbols to Win", "Level Up to Boost Prizes", "Hit the Jackpot and Win Big"];
  var reelSets = [
    ["cherry", "lemon", "melon"],
    ["lemon", "melon", "cherry"],
    ["melon", "cherry", "lemon"],
    ["cherry", "cherry", "cherry"]
  ];
  var els = {};

  document.addEventListener("DOMContentLoaded", function () {
    cacheElements();
    wireEvents();
    renderAll();
    openModal("promoModal");
  });

  function cacheElements() {
    [
      "chipBalance", "betAmount", "sideToggle", "mainToggle", "spinButton",
      "cheatWinButton", "widgetButton", "widgetArc", "redDot",
      "lockMark", "stageRail", "vaultStatus", "progressiveAmount",
      "mainModal", "mainClose", "pickupModal", "promoModal", "rewardModal", "helpModal", "promoClose",
      "promoStart", "pickupClose", "blockGrid", "potList", "progressiveMeter",
      "pickupProgressive", "guideOverlay", "rollingHint", "rewardSymbol",
      "rewardType", "rewardAmount", "collectReward", "reels", "spinLabel",
      "winReadout", "railPrev", "railNext", "helpButtonMain",
      "helpClose", "helpPages", "helpDots", "helpPrev", "helpNext"
    ].forEach(function (id) {
      els[id] = document.getElementById(id);
    });
  }

  function wireEvents() {
    els.sideToggle.addEventListener("click", function (event) {
      event.stopPropagation();
      toggleFeature();
    });
    els.mainToggle.addEventListener("click", toggleFeature);
    els.spinButton.addEventListener("click", spin);
    els.cheatWinButton.addEventListener("click", cheatWinAmount);
    els.widgetButton.addEventListener("click", focusCurrentStage);
    els.mainClose.addEventListener("click", function () { closeModal("mainModal"); });
    els.widgetButton.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        focusCurrentStage();
      }
    });
    els.railPrev.addEventListener("click", function () {
      els.stageRail.scrollBy({ left: -340, behavior: "smooth" });
    });
    els.railNext.addEventListener("click", function () {
      els.stageRail.scrollBy({ left: 340, behavior: "smooth" });
    });
    els.promoClose.addEventListener("click", function () { closeModal("promoModal"); });
    els.promoStart.addEventListener("click", function () { closeModal("promoModal"); });
    els.pickupClose.addEventListener("click", function () { closeModal("pickupModal"); });
    els.collectReward.addEventListener("click", collectReward);
    els.helpButtonMain.addEventListener("click", openHelp);
    els.helpClose.addEventListener("click", function () { closeModal("helpModal"); });
    els.helpPrev.addEventListener("click", function () { moveHelp(-1); });
    els.helpNext.addEventListener("click", function () { moveHelp(1); });
    setInterval(function () {
      state.rollIndex = (state.rollIndex + 1) % rollingPrizeKeys.length;
      renderStages();
    }, 3600);
    setInterval(function () {
      state.hintIndex = (state.hintIndex + 1) % pickupHints.length;
      renderPickupHint();
    }, 1700);
  }

  function renderAll() {
    renderBalances();
    renderToggles();
    renderStages();
    renderWidget();
    renderPickup();
    renderHelp();
  }

  function renderBalances() {
    els.chipBalance.textContent = fmt(state.chips);
    els.betAmount.textContent = fmt(Math.round(state.baseBet * (state.featureActive ? 1.1 : 1)));
    els.progressiveAmount.textContent = fmt(state.progressive);
    els.pickupProgressive.textContent = fmt(state.progressive);
  }

  function renderToggles() {
    setToggle(els.sideToggle, state.featureActive);
    setToggle(els.mainToggle, state.featureActive);
    els.widgetButton.classList.toggle("inactive", !state.featureActive);
  }

  function setToggle(el, active) {
    el.classList.toggle("active", active);
    el.setAttribute("aria-pressed", active ? "true" : "false");
    if (el === els.sideToggle) {
      el.lastChild.nodeValue = active ? "Active" : "Inactive";
    }
  }

  function renderStages() {
    var active = getActiveStage();
    els.stageRail.innerHTML = "";
    state.stages.forEach(function (stage, index) {
      var card = document.createElement("article");
      card.className = "stage-card";
      card.classList.toggle("current", index === state.currentStage);
      card.classList.toggle("completed", stage.completed);
      card.classList.toggle("ready", stage.ready && !stage.completed);

      var prizes = document.createElement("div");
      prizes.className = "stage-prizes";
      prizes.appendChild(prizePill("Grand", symbols.grand.amount * stage.multiplier, "grand"));
      var rollingKey = rollingPrizeKeys[state.rollIndex];
      prizes.appendChild(prizePill(symbols[rollingKey].name, symbols[rollingKey].amount * stage.multiplier, rollingKey + " rolling"));

      var art = document.createElement("div");
      art.className = "stage-art";
      art.innerHTML = '<div class="quilt-item"></div><div class="multiplier">' + cleanMultiplier(stage.multiplier) + "X</div>";

      var progress = document.createElement("div");
      progress.className = "stage-progress";
      var fill = document.createElement("span");
      fill.style.width = stage.ready ? "100%" : stage.progress.toFixed(2) + "%";
      progress.appendChild(fill);

      if (stage.ready && !stage.completed) {
        progress.classList.toggle("claim-revealed", !!stage.claimRevealed);

        var readyText = document.createElement("strong");
        readyText.className = "ready-percent";
        readyText.textContent = "100%";
        progress.appendChild(readyText);

        var claim = document.createElement("button");
        claim.className = "primary-action claim-button in-progress";
        claim.type = "button";
        claim.textContent = "Claim Reward";
        claim.addEventListener("click", function () { startPickup(index); });
        progress.appendChild(claim);

        if (!stage.claimRevealed && !stage.claimRevealTimer) {
          stage.claimRevealTimer = window.setTimeout(function () {
            stage.claimRevealed = true;
            stage.claimRevealTimer = null;
            renderStages();
          }, 1150);
        }
      } else {
        var text = document.createElement("strong");
        text.textContent = stage.completed ? "Complete" : stage.progress.toFixed(2) + "%";
        progress.appendChild(text);
      }

      card.appendChild(prizes);
      card.appendChild(art);
      card.appendChild(progress);

      els.stageRail.appendChild(card);
    });

    updateStageRailGauge();

    if (!state.featureActive) {
      els.vaultStatus.textContent = "Feature Bet is inactive.";
    } else if (active && active.ready) {
      els.vaultStatus.textContent = "Stage " + active.id + " is ready.";
    } else if (active) {
      els.vaultStatus.textContent = "Stage " + active.id + " gauge: " + active.progress.toFixed(2) + "%";
    } else {
      els.vaultStatus.textContent = "All stages complete.";
    }
  }

  function updateStageRailGauge() {
    var totalStages = 5;
    var visibleStages = state.stages.slice(0, totalStages);
    var activeIndex = Math.min(state.currentStage, totalStages - 1);
    var activeStage = visibleStages[activeIndex] || visibleStages[0];

    var completedCenters = 0;
    visibleStages.forEach(function (stage, index) {
      if (index < activeIndex && (stage.completed || stage.ready || stage.progress >= 100)) {
        completedCenters += 1;
      }
    });

    var currentProgress = activeStage ? (activeStage.ready ? 100 : activeStage.progress) : 0;
    var stageCenterUnits = completedCenters + currentProgress / 100;
    var pct = totalStages <= 1 ? 100 : clamp((stageCenterUnits / totalStages) * 100, 0, 100);

    var cards = els.stageRail.querySelectorAll(".stage-card");
    var firstCard = cards[0];
    var lastCard = cards[Math.min(totalStages, cards.length) - 1];
    var railWidth = Math.max(0, els.stageRail.scrollWidth - 96);

    if (firstCard && lastCard) {
      var firstCenter = firstCard.offsetLeft + firstCard.offsetWidth / 2;
      var lastCenter = lastCard.offsetLeft + lastCard.offsetWidth / 2;
      railWidth = Math.max(0, lastCenter - firstCenter);
      els.stageRail.style.setProperty("--rail-left", firstCenter + "px");
    }

    els.stageRail.style.setProperty("--rail-fill", pct.toFixed(2) + "%");
    els.stageRail.style.setProperty("--rail-width", railWidth + "px");
  }

  function renderWidget() {
    var active = getActiveStage();
    var pct = active ? (active.ready ? 100 : active.progress) : 0;
    els.widgetArc.style.strokeDashoffset = String(151 - (151 * pct / 100));
    var ready = state.stages.filter(function (stage) { return stage.ready && !stage.completed; }).length;
    els.redDot.textContent = ready;
    els.redDot.classList.toggle("show", ready > 0);
  }

  function renderPickup() {
    renderPots();
    renderBlocks();
    renderProgressivePot();
    renderPickupHint();
  }

  function renderPickupHint() {
    els.rollingHint.textContent = pickupHints[state.hintIndex];
  }

  function renderPots() {
    els.potList.innerHTML = "";
    ["grand", "major", "minor", "mini"].forEach(function (key) {
      var pot = document.createElement("div");
      pot.className = "pot " + key;
      pot.classList.toggle("boosted", state.visibleProgressiveBoostCount > 0);
      pot.classList.toggle("win-highlight", state.highlightRewardKey === key);
      var head = document.createElement("div");
      head.className = "pot-head";
      head.classList.toggle("show-boost-flash", !!state.boostFlash && state.visibleProgressiveBoostCount > 0);
      head.setAttribute("data-boost", "+" + (state.visibleProgressiveBoostCount === 1 ? "20" : "50") + "%");
      var displayAmount = state.animatedPrizeAmounts[key] || getPrizeAmount(key);
      head.innerHTML = '<span class="pot-name">' + symbols[key].name + '</span><strong class="pot-amount" data-prize-key="' + key + '">' + fmt(displayAmount) + "</strong>";
      var slots = document.createElement("div");
      slots.className = "pot-slots";
      for (var i = 0; i < 3; i += 1) {
        var token = document.createElement("span");
        token.className = "pot-token " + (i < state.collectedCounts[key] ? key : "empty");
        slots.appendChild(token);
      }
      pot.appendChild(head);
      pot.appendChild(slots);
      els.potList.appendChild(pot);
    });
  }

  function renderBlocks() {
    els.blockGrid.innerHTML = "";
    var nearWin = Object.keys(state.counts).some(function (key) {
      return state.counts[key] === 2;
    });

    state.board.forEach(function (key, index) {
      var block = document.createElement("button");
      block.type = "button";
      block.className = "block";
      block.classList.toggle("revealed", state.revealed[index]);
      block.classList.toggle("collecting", state.collecting[index]);
      block.classList.toggle("collected", state.collected[index]);
      block.classList.toggle("anticipate", nearWin && !state.revealed[index]);
      block.setAttribute("aria-label", state.revealed[index] ? symbols[key].name : "Hidden block");
      if (state.revealed[index] && !state.collected[index]) {
        var token = document.createElement("span");
        token.className = "block-symbol " + key;
        block.appendChild(token);
      } else if (!state.revealed[index]) {
        block.disabled = !!state.pickupLocked;
        if (!state.pickupLocked) {
          block.addEventListener("click", function () { pickBlock(index); });
        }
      }
      els.blockGrid.appendChild(block);
    });
  }

  function renderProgressivePot() {
    var slots = Array.prototype.slice.call(els.progressiveMeter.children);
    slots.forEach(function (slot, index) {
      slot.classList.toggle("filled", index < state.counts.progressive);
      slot.classList.toggle("win-highlight", state.highlightRewardKey === "progressive" && index < state.counts.progressive);
      slot.textContent = index === 0 ? "Boost +20%" : index === 1 ? "Boost +50%" : "Jackpot";
    });
    els.progressiveMeter.parentElement.classList.toggle("win", state.counts.progressive >= 3);
    els.progressiveMeter.parentElement.classList.toggle("win-highlight", state.highlightRewardKey === "progressive");
  }

  function renderHelp() {
    var pages = [
      {
        art: '<button class="mini-toggle active"><span></span>Active</button>',
        text: "Turn on Feature Bet and play the slot. The more you play, the higher the jackpot grows."
      },
      {
        art: '<div class="track"><span style="width: 78%"></span></div>',
        text: "Each win increases your gauge. Fill the gauge to unlock a Stage."
      },
      {
        art: '<span class="symbol progressive"></span>',
        text: "Enter the Stage and pick blocks to find matching symbols. Collect 3 identical symbols to win."
      },
      {
        art: '<div class="coin big"></div>',
        text: "No blanks. Progressive symbols boost prizes, and 3 Progressive symbols win the jackpot."
      }
    ];

    els.helpPages.innerHTML = "";
    els.helpDots.innerHTML = "";
    pages.forEach(function (page, index) {
      var item = document.createElement("div");
      item.className = "help-page";
      item.classList.toggle("active", index === state.helpPage);
      item.innerHTML = '<div class="help-art">' + page.art + '</div><p>' + page.text + "</p>";
      els.helpPages.appendChild(item);

      var dot = document.createElement("button");
      dot.type = "button";
      dot.classList.toggle("active", index === state.helpPage);
      dot.setAttribute("aria-label", "Help page " + (index + 1));
      dot.addEventListener("click", function () {
        state.helpPage = index;
        renderHelp();
      });
      els.helpDots.appendChild(dot);
    });
    els.helpPrev.disabled = state.helpPage === 0;
    els.helpNext.disabled = state.helpPage === pages.length - 1;
  }

  function spin() {
    var bet = Math.round(state.baseBet * (state.featureActive ? 1.1 : 1));
    if (state.chips < bet) {
      pulse(els.chipBalance);
      return;
    }

    state.chips -= bet;
    els.reels.classList.add("spinning");
    els.spinButton.disabled = true;
    els.spinLabel.textContent = "Spinning";
    setReelSymbols(randomReelSet(false));

    setTimeout(function () {
      var win = rollWin();
      state.chips += win;
      state.progressive += Math.round(bet * 0.015);
      els.reels.classList.remove("spinning");
      els.spinButton.disabled = false;
      els.spinLabel.textContent = win > 0 ? "Win Amount" : "No Win";
      els.winReadout.textContent = fmt(win);
      setReelSymbols(win > 0 ? reelSets[3] : randomReelSet(false));
      if (win > 0 && state.featureActive) {
        addProgress(win, bet);
      } else if (!state.featureActive) {
        els.vaultStatus.textContent = "Feature Bet is inactive.";
      }
      renderAll();
    }, 650);
  }

  function cheatWinAmount() {
    if (!state.featureActive) {
      pulse(els.sideToggle);
      return;
    }
    var targetIndex = getProgressTargetStageIndex();
    if (targetIndex < 0) {
      return;
    }
    var stage = state.stages[targetIndex];
    state.currentStage = targetIndex;
    stage.progress = 100;
    stage.ready = true;
    state.progressive += Math.round(state.baseBet * 0.025);
    els.spinLabel.textContent = "Win Amount";
    els.winReadout.textContent = "100%";
    setReelSymbols(reelSets[3]);
    renderAll();
  }

  function rollWin() {
    if (Math.random() < 0.28) {
      return 0;
    }
    var active = getActiveStage();
    var stageFactor = active ? active.multiplier : 1;
    var min = state.baseBet * 0.7;
    var max = state.baseBet * (2.2 + stageFactor);
    return Math.round(randomBetween(min, max) / 1000) * 1000;
  }

  function addProgress(win, bet) {
    var targetIndex = getProgressTargetStageIndex();
    var stage = targetIndex >= 0 ? state.stages[targetIndex] : null;
    if (!stage) {
      return;
    }
    state.currentStage = targetIndex;
    var gain = clamp((win / (bet * (3.3 + stage.multiplier))) * 100, 8, 38);
    stage.progress = clamp(stage.progress + gain, 0, 100);
    if (stage.progress >= 100) {
      stage.ready = true;
      stage.progress = 100;
      els.vaultStatus.textContent = "Stage " + stage.id + " is ready.";
    }
  }

  function startPickup(stageIndex) {
    state.currentStage = stageIndex;
    state.counts = { grand: 0, major: 0, minor: 0, mini: 0, progressive: 0 };
    state.board = shuffled(["grand", "grand", "grand", "major", "major", "major", "minor", "minor", "minor", "mini", "mini", "mini", "progressive", "progressive", "progressive"]);
    state.revealed = state.board.map(function () { return false; });
    state.collected = state.board.map(function () { return false; });
    state.collecting = state.board.map(function () { return false; });
    state.collectedCounts = { grand: 0, major: 0, minor: 0, mini: 0, progressive: 0 };
    state.reward = null;
    state.rewardPending = false;
    state.pickupLocked = false;
    state.boostFlash = false;
    state.visibleProgressiveBoostCount = 0;
    state.animatedPrizeAmounts = {};
    clearBoostAmountTimers();
    if (state.boostFlashTimer) {
      window.clearTimeout(state.boostFlashTimer);
      state.boostFlashTimer = null;
    }
    state.highlightRewardKey = null;
    state.stages[stageIndex].claimRevealed = false;
    state.stages[stageIndex].claimRevealTimer = null;
    renderPickup();
    els.guideOverlay.classList.toggle("hidden", state.guideSeen);
    openModal("pickupModal");
  }

  function pickBlock(index) {
    if (state.pickupLocked || state.revealed[index] || state.reward || state.rewardPending) {
      return;
    }

    state.pickupLocked = true;
    state.guideSeen = true;
    els.guideOverlay.classList.add("hidden");

    var key = state.board[index];
    state.revealed[index] = true;
    state.collecting[index] = true;
    state.counts[key] += 1;
    renderPickup();

    window.setTimeout(function () {
      state.collecting[index] = false;
      state.collected[index] = true;
      state.collectedCounts[key] = Math.min(3, state.collectedCounts[key] + 1);

      if (key === "progressive") {
        triggerProgressiveBoostRoll();
      }

      renderPickup();

      if (state.counts[key] >= 3) {
        state.rewardPending = true;
        window.setTimeout(function () { finishPickup(key); }, 450);
      } else {
        state.pickupLocked = false;
        renderBlocks();
      }
    }, 1200);
  }

  function finishPickup(key) {
    var amount = key === "progressive" ? state.progressive : getPrizeAmount(key);
    state.reward = { key: key, amount: amount };
    state.highlightRewardKey = key;
    state.pickupLocked = true;
    state.revealed = state.revealed.map(function () { return true; });
    renderPickup();
    setTimeout(function () {
      els.rewardType.textContent = symbols[key].name;
      els.rewardAmount.textContent = fmt(amount);
      els.rewardSymbol.className = "quilt-burst " + key;
      closeModal("pickupModal");
      openModal("rewardModal");
      state.highlightRewardKey = null;
    }, 3000);
  }

  function collectReward() {
    if (!state.reward) {
      closeModal("rewardModal");
      return;
    }
    state.chips += state.reward.amount;
    if (state.reward.key === "progressive") {
      state.progressive = 999999999 + Math.round(Math.random() * 50000000);
    }

    var stage = state.stages[state.currentStage];
    stage.completed = true;
    stage.ready = false;
    stage.progress = 100;
    stage.claimRevealed = false;
    stage.claimRevealTimer = null;
    moveToNextStage();
    state.reward = null;
    state.rewardPending = false;
    state.pickupLocked = false;
    state.highlightRewardKey = null;
    closeModal("rewardModal");
    renderAll();
    focusCurrentStage();
  }

  function moveToNextStage() {
    var next = state.stages.findIndex(function (stage) {
      return !stage.completed;
    });
    if (next === -1) {
      extendStage();
      state.currentStage = state.stages.length - 1;
      return;
    }
    state.currentStage = next;
  }

  function extendStage() {
    var nextId = state.stages.length + 1;
    state.stages.push({
      id: nextId,
      multiplier: 2,
      progress: 0,
      ready: false,
      completed: false,
      extended: true
    });
  }

  function toggleFeature() {
    state.featureActive = !state.featureActive;
    renderAll();
  }

  function focusCurrentStage() {
    openModal("mainModal");
    var cards = els.stageRail.querySelectorAll(".stage-card");
    var readyIndex = state.stages.findIndex(function (stage) { return stage.ready && !stage.completed; });
    var targetIndex = readyIndex >= 0 ? readyIndex : state.currentStage;
    var card = cards[targetIndex];
    if (card) {
      setTimeout(function () {
        card.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        pulse(card);
      }, 30);
    }
  }

  function openHelp() {
    state.helpPage = 0;
    renderHelp();
    openModal("helpModal");
  }

  function moveHelp(delta) {
    state.helpPage = clamp(state.helpPage + delta, 0, 3);
    renderHelp();
  }

  function openModal(id) {
    var el = els[id];
    el.classList.remove("hidden");
    el.setAttribute("aria-hidden", "false");
  }

  function closeModal(id) {
    var el = els[id];
    el.classList.add("hidden");
    el.setAttribute("aria-hidden", "true");
  }

  function getActiveStage() {
    return state.stages[state.currentStage] || null;
  }

  function getProgressTargetStageIndex() {
    return state.stages.findIndex(function (stage) {
      return !stage.completed && !stage.ready;
    });
  }

  function getPrizeAmount(key) {
    return getPrizeAmountWithBoost(key, state.visibleProgressiveBoostCount);
  }

  function getPrizeAmountWithBoost(key, boostCount) {
    var stage = getActiveStage() || state.stages[0];
    var progressiveBoost = boostCount === 0 ? 1 : boostCount === 1 ? 1.2 : 1.5;
    return Math.round(symbols[key].amount * stage.multiplier * progressiveBoost);
  }

  function clearBoostAmountTimers() {
    state.boostAmountTimers.forEach(function (timer) {
      window.clearTimeout(timer);
    });
    state.boostAmountTimers = [];
  }

  function triggerProgressiveBoostRoll() {
    var prizeKeys = ["grand", "major", "minor", "mini"];
    var fromBoost = state.visibleProgressiveBoostCount;
    var toBoost = Math.min(2, state.counts.progressive);

    state.visibleProgressiveBoostCount = toBoost;
    state.boostFlash = true;
    state.animatedPrizeAmounts = {};
    clearBoostAmountTimers();

    if (state.boostFlashTimer) {
      window.clearTimeout(state.boostFlashTimer);
    }

    prizeKeys.forEach(function (prizeKey, index) {
      var fromAmount = getPrizeAmountWithBoost(prizeKey, fromBoost);
      var toAmount = getPrizeAmountWithBoost(prizeKey, toBoost);
      state.animatedPrizeAmounts[prizeKey] = fromAmount;

      state.boostAmountTimers.push(window.setTimeout(function () {
        animatePrizeAmount(prizeKey, fromAmount, toAmount, 680);
      }, index * 170));
    });

    state.boostFlashTimer = window.setTimeout(function () {
      state.boostFlash = false;
      state.boostFlashTimer = null;
      renderPots();
    }, 1550);
  }

  function animatePrizeAmount(prizeKey, fromAmount, toAmount, duration) {
    var startTime = null;

    function step(timestamp) {
      if (!startTime) {
        startTime = timestamp;
      }

      var progress = clamp((timestamp - startTime) / duration, 0, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      state.animatedPrizeAmounts[prizeKey] = Math.round(fromAmount + (toAmount - fromAmount) * eased);

      var node = document.querySelector('.pot-amount[data-prize-key="' + prizeKey + '"]');
      if (node) {
        node.textContent = fmt(state.animatedPrizeAmounts[prizeKey]);
        node.classList.add("amount-rolling");
      }

      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        state.animatedPrizeAmounts[prizeKey] = toAmount;
        if (node) {
          node.textContent = fmt(toAmount);
          node.classList.remove("amount-rolling");
          node.classList.add("amount-roll-done");
          window.setTimeout(function () {
            node.classList.remove("amount-roll-done");
          }, 260);
        }
      }
    }

    window.requestAnimationFrame(step);
  }

  function prizePill(label, amount, className) {
    var pill = document.createElement("div");
    pill.className = "prize-pill " + className;
    pill.innerHTML = '<span><span class="coin" style="width:22px;height:22px;border-width:2px;display:inline-block;vertical-align:middle;margin-right:5px"></span>' + label + '</span><strong>' + fmt(amount) + "</strong>";
    return pill;
  }

  function setReelSymbols(classes) {
    Array.prototype.slice.call(els.reels.children).forEach(function (reel, index) {
      reel.innerHTML = '<span class="slot-symbol ' + classes[index] + '"></span>';
    });
  }

  function randomReelSet() {
    return reelSets[Math.floor(Math.random() * (reelSets.length - 1))];
  }

  function pulse(el) {
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }

  function fmt(value) {
    return Math.round(value).toLocaleString("en-US");
  }

  function cleanMultiplier(value) {
    return Number.isInteger(value) ? String(value) : String(value).replace(/0+$/, "").replace(/\.$/, "");
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function shuffled(items) {
    var arr = items.slice();
    for (var i = arr.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var temp = arr[i];
      arr[i] = arr[j];
      arr[j] = temp;
    }
    return arr;
  }
}());

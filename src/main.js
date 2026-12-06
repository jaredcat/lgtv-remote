// Tauri API is injected globally via withGlobalTauri in tauri.conf.json
/**
@param {string} command
@param {object} [commandArguments]
@returns {Promise<unknown>}
*/
function callTauri(command, commandArguments) {
  return globalThis.__TAURI__.core.invoke(command, commandArguments);
}

const invoke = /** @type {TauriCore["invoke"]} */ (callTauri);

// On Windows (decorations: false), outer = inner + (16, 9). Used so dev size display
// matches tauri.conf.json (inner size). Non-Windows uses 0 so display = outer.
const OUTER_FRAME_W = 16;
const OUTER_FRAME_H = 9;

function jsonNull() {
  const parsed = /** @type {unknown} */ (JSON.parse("null"));
  if (typeof parsed !== "object" || parsed) {
    throw new TypeError("Expected an absent JSON value");
  }
  return parsed;
}

const JSON_NULL = jsonNull();

/**
@typedef {HTMLElement & {
  value: string,
  checked: boolean,
  disabled: boolean,
  hidden: boolean,
}} UiElement
*/

/**
@param {string} selector
@returns {UiElement}
*/
function ui(selector) {
  const found = document.querySelector(selector);
  if (!(found instanceof HTMLElement)) {
    throw new TypeError(`Missing element: ${selector}`);
  }
  return /** @type {UiElement} */ (found);
}

/**
@param {string} selector
@returns {UiElement | undefined}
*/
function uiMaybe(selector) {
  const found = document.querySelector(selector);
  if (!(found instanceof HTMLElement)) return;
  return /** @type {UiElement} */ (found);
}

/**
@param {ParentNode} root
@param {string} selector
@returns {UiElement | undefined}
*/
function uiWithin(root, selector) {
  const found = root.querySelector(selector);
  if (!(found instanceof HTMLElement)) return;
  return /** @type {UiElement} */ (found);
}

/**
@param {ParentNode} root
@param {string} selector
@returns {UiElement[]}
*/
function uiAll(root, selector) {
  /**
  @type {UiElement[]}
  */
  const elements = [];
  for (const node of root.querySelectorAll(selector)) {
    if (node instanceof HTMLElement) {
      elements.push(/** @type {UiElement} */ (node));
    }
  }
  return elements;
}

function setConnecting() {
  const dot = ui("#status-dot");
  const statusText = ui("#status-text");
  const connectButton = ui("#status-connect-btn");

  dot.className = "dot connecting";
  statusText.textContent = "Connecting...";
  statusText.style.display = "";
  connectButton.style.display = "none";
}

function toggleSettings() {
  const panel = ui("#settings-panel");
  panel.classList.toggle("collapsed");
}

function toggleShortcuts() {
  const panel = ui("#shortcuts-panel");
  panel.classList.toggle("collapsed");
}

/**
@param {HTMLElement} element
*/
function buttonFeedback(element) {
  element.classList.add("active");
  setTimeout(() => {
    element.classList.remove("active");
  }, 100);
}

/**
@param {unknown} error
*/
function isDisconnectError(error) {
  const message = String(error).toLowerCase();
  return (
    message.includes("disconnected") ||
    message.includes("not connected") ||
    message.includes("connection closed") ||
    message.includes("timeout") ||
    message.includes("send failed") ||
    message.includes("websocket error")
  );
}

/**
@param {InputDevice} device
@returns {string}
*/
function inputLabel(device) {
  return (
    [device.label, device.appId, device.id, device.port].find(
      (part) => part !== undefined && String(part) !== "",
    ) ?? "Input"
  );
}

function positionStreamingDeviceMenu() {
  const button = ui("#streaming-device-type-button");
  const menu = ui("#streaming-device-type-menu");
  if (menu.hidden) return;
  const rect = button.getBoundingClientRect();
  const menuHeight = menu.offsetHeight;
  const gap = 2;
  const spaceBelow = window.innerHeight - rect.bottom - gap;
  const isOpenUp = spaceBelow < menuHeight && rect.top > spaceBelow;
  const top = isOpenUp
    ? Math.max(8, rect.top - menuHeight - gap)
    : rect.bottom + gap;
  menu.style.top = `${String(top)}px`;
  menu.style.left = `${String(rect.left)}px`;
  menu.style.width = `${String(rect.width)}px`;
}

function closeStreamingDeviceMenu() {
  const menu = ui("#streaming-device-type-menu");
  if (menu.hidden) return;
  const button = ui("#streaming-device-type-button");
  menu.hidden = true;
  button.setAttribute("aria-expanded", "false");
}

function toggleStreamingDeviceFields() {
  const type = ui("#streaming-device-type").value;
  ui("#streaming-device-wol-row").style.display = type === "wol" ? "" : "none";
  ui("#streaming-device-adb-row").style.display = type === "adb" ? "" : "none";
  ui("#streaming-device-roku-row").style.display =
    type === "roku" ? "" : "none";
  ui("#streaming-device-wake-on-power-row").style.display = type ? "" : "none";
  ui("#streaming-device-save-row").style.display = type ? "" : "none";
}

function buildWolStreamingDevice() {
  const mac = ui("#streaming-device-mac").value.trim();
  if (!mac) {
    return {
      error:
        "Enter the device MAC address (e.g. from router or Shield settings)",
    };
  }
  const broadcastIp = ui("#streaming-device-wol-broadcast").value.trim();
  /**
  @type {WolStreamingDevice}
  */
  const device = { type: "wol", mac };
  if (broadcastIp) device.broadcast_ip = broadcastIp;
  return { device };
}

function buildAdbStreamingDevice() {
  const ip = ui("#streaming-device-adb-ip").value.trim();
  if (!ip) {
    return {
      error:
        "Enter the device IP address (Shield: enable Network debugging in Developer options)",
    };
  }
  const portString = ui("#streaming-device-adb-port").value.trim();
  const port = portString ? Math.trunc(Number(portString)) : 5555;
  if (Number.isNaN(port) || port < 1 || port > 65_535) {
    return { error: "ADB port must be 1–65535 (default 5555)" };
  }
  return {
    device: { type: "adb", ip, port: port === 5555 ? JSON_NULL : port },
  };
}

function buildRokuStreamingDevice() {
  const ip = ui("#streaming-device-ip").value.trim();
  return ip
    ? { device: { type: "roku", ip } }
    : { error: "Enter the Roku IP address" };
}

async function quitApp() {
  await invoke("quit_app");
}

async function loadAutostartSettings() {
  try {
    const isEnabled = await invoke("get_autostart_enabled");
    ui("#autostart-enabled").checked = isEnabled;
  } catch (error) {
    console.error("Failed to load autostart setting:", error);
  }
}

async function loadOsMediaKeysSettings() {
  try {
    const isEnabled = await invoke("get_os_media_keys_enabled");
    ui("#os-media-keys-enabled").checked = isEnabled;
  } catch (error) {
    console.error("Failed to load OS media keys setting:", error);
  }
}

/**
@param {KeyboardEvent} event
@returns {string | undefined}
*/
function mapKeyToTauri(event) {
  // Modifiers
  if (event.key === "Control") return "Ctrl";
  if (event.key === "Alt") return "Alt";
  if (event.key === "Shift") return "Shift";
  if (event.key === "Meta" || event.key === "Super") return "Super";

  // Space (e.key is ' ') — must be before regular keys
  if (event.key === " ") return "Space";

  // Regular keys
  if (event.key.length === 1) {
    return event.key.toUpperCase();
  }

  // Special keys
  /**
  @type {Record<string, string>}
  */
  const specialKeys = {
    ArrowUp: "Up",
    ArrowDown: "Down",
    ArrowLeft: "Left",
    ArrowRight: "Right",
    Enter: "Return",
    Escape: "Escape",
    Tab: "Tab",
    Backspace: "Backspace",
    Delete: "Delete",
    Home: "Home",
    End: "End",
    PageUp: "PageUp",
    PageDown: "PageDown",
    Insert: "Insert",
    F1: "F1",
    F2: "F2",
    F3: "F3",
    F4: "F4",
    F5: "F5",
    F6: "F6",
    F7: "F7",
    F8: "F8",
    F9: "F9",
    F10: "F10",
    F11: "F11",
    F12: "F12",
  };

  return specialKeys[event.key];
}

/**
@param {Set<string>} keysSet
@returns {string}
*/
function buildShortcutFromKeys(keysSet) {
  const moduleOrder = ["Super", "Ctrl", "Alt", "Shift"];
  /**
  @type {string[]}
  */
  const mods = [];
  /**
  @type {string[]}
  */
  const keys = [];
  for (const key of keysSet) {
    if (moduleOrder.includes(key)) mods.push(key);
    else keys.push(key);
  }
  const orderedMods = mods.toSorted(
    (a, b) => moduleOrder.indexOf(a) - moduleOrder.indexOf(b),
  );
  return [...orderedMods, ...keys].join("+");
}

/**
@param {string} type
*/
function buildStreamingDeviceFromForm(type) {
  switch (type) {
    case "wol": {
      return buildWolStreamingDevice();
    }
    case "adb": {
      return buildAdbStreamingDevice();
    }
    case "roku": {
      return buildRokuStreamingDevice();
    }
    default: {
      return { device: JSON_NULL };
    }
  }
}

function boot() {
  // ============ State ============
  let isConnected = false;
  /**
@type {AppConfig}
*/
  let config = {
    tvs: {},
    wake_streaming_on_power_on: false,
    os_media_keys_enabled: false,
    global_shortcut: "",
    shortcut_enabled: false,
    action_shortcuts: {},
  };
  let isShortcutEnabled = false;
  let currentShortcut = "";
  let isRecordingShortcut = false;
  /**
@type {Set<string>}
*/
  let recordedKeys = new Set();

  // Action shortcuts: id -> { shortcut, global }. shortcutToAction maps shortcut string -> id for keydown.
  /**
@type {Record<string, ActionShortcut>}
*/
  let actionShortcuts = {};
  /**
@type {Record<string, string>}
*/
  let shortcutToAction = {};
  /**
@type {string | undefined}
*/
  let recordingActionId;

  const ACTIONS = [
    { id: "up", label: "Up", defaultShortcut: "Up" },
    { id: "down", label: "Down", defaultShortcut: "Down" },
    { id: "left", label: "Left", defaultShortcut: "Left" },
    { id: "right", label: "Right", defaultShortcut: "Right" },
    { id: "enter", label: "OK / Enter", defaultShortcut: "Return" },
    { id: "back", label: "Back", defaultShortcut: "Backspace" },
    { id: "rewind", label: "Rewind", defaultShortcut: "[" },
    { id: "play", label: "Play", defaultShortcut: "Space" },
    { id: "pause", label: "Pause", defaultShortcut: "P" },
    { id: "stop", label: "Stop", defaultShortcut: "S" },
    { id: "fast_forward", label: "Fast Forward", defaultShortcut: "]" },
    { id: "volume_up", label: "Volume Up", defaultShortcut: "=" },
    { id: "volume_down", label: "Volume Down", defaultShortcut: "-" },
    { id: "mute", label: "Mute", defaultShortcut: "Shift+-" },
    { id: "unmute", label: "Unmute", defaultShortcut: "Shift+=" },
    { id: "power_on", label: "Power On", defaultShortcut: "F7" },
    { id: "power_off", label: "Power Off", defaultShortcut: "F8" },
    { id: "home", label: "Home", defaultShortcut: "Home" },
    {
      id: "wake_streaming_device",
      label: "Wake streaming device",
      defaultShortcut: "",
    },
  ];

  // ============ UI Helpers ============

  function hasConnectionInfo() {
    const activeTv = config.active_tv;
    return Boolean(
      activeTv &&
      Object.hasOwn(config.tvs, activeTv) &&
      config.tvs[activeTv].client_key,
    );
  }

  /**
@param {boolean} isNowConnected
@param {string} [text]
*/
  function setStatus(isNowConnected, text) {
    isConnected = isNowConnected;
    const dot = ui("#status-dot");
    const statusText = ui("#status-text");
    const connectButton = ui("#status-connect-btn");

    dot.className = `dot ${isNowConnected ? "connected" : "disconnected"}`;
    if (isNowConnected) {
      statusText.textContent = text ?? "Connected";
      statusText.style.display = "";
      connectButton.style.display = "none";
      refreshConnectedUi();
    } else if (hasConnectionInfo()) {
      statusText.style.display = "none";
      connectButton.style.display = "";
      resetConnectedUi();
    } else {
      statusText.textContent = text ?? "Not Connected";
      statusText.style.display = "";
      connectButton.style.display = "none";
      resetConnectedUi();
    }
  }

  /**
@param {unknown} message
@param {string} [type]
*/
  function showToast(message, type = "info") {
    // Remove existing toast
    const existing = uiMaybe(".toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = String(message);
    document.body.append(toast);

    // Show
    setTimeout(() => {
      toast.classList.add("show");
    }, 10);

    // Hide after delay
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => {
        toast.remove();
      }, 300);
    }, 2000);
  }

  function toggleApps() {
    const panel = ui("#apps-panel");
    const wasCollapsed = panel.classList.contains("collapsed");
    panel.classList.toggle("collapsed");
    if (wasCollapsed && isConnected) {
      void refreshApps();
    }
  }

  // ============ TV Commands ============

  // Check if error indicates we are no longer connected (single source of truth for UI)

  // Handle command errors - update status if disconnected
  /**
@param {unknown} error
*/
  function handleCommandError(error) {
    showToast(error, "error");
    if (isDisconnectError(error)) {
      setStatus(false, "Disconnected");
    }
  }

  /**
@param {string} button
*/
  async function sendButton(button) {
    if (!isConnected) {
      showToast("Not connected", "error");
      return;
    }

    try {
      await invoke("send_button", { button });
    } catch (error) {
      handleCommandError(error);
    }
  }

  let isVolumeSliderDragging = false;

  /**
@param {number | string | undefined} volume
@param {boolean | undefined} muted
*/
  function applyVolumeUi(volume, muted) {
    const slider = ui("#volume-slider");
    const label = ui("#volume-label");
    const level = Math.max(0, Math.min(100, Number(volume) || 0));
    if (!isVolumeSliderDragging) {
      slider.value = String(level);
    }
    slider.disabled = !isConnected;
    label.textContent = muted ? "M" : String(level);
    label.title = muted
      ? `Muted (${String(level)})`
      : `Volume ${String(level)}`;
  }

  /**
@param {string | number} value
*/
  function onVolumeSliderInput(value) {
    isVolumeSliderDragging = true;
    const label = ui("#volume-label");
    label.textContent = String(value);
    label.title = `Volume ${String(value)}`;
  }

  async function refreshVolume() {
    if (!isConnected) return;
    try {
      const result = await invoke("get_volume");
      const payload = result.payload ?? {};
      applyVolumeUi(payload.volume, payload.muted);
    } catch (error) {
      handleCommandError(error);
    }
  }

  /**
@param {string} value
*/
  async function setVolumeLevel(value) {
    isVolumeSliderDragging = false;
    if (!isConnected) {
      showToast("Not connected", "error");
      return;
    }

    const parsedLevel = Math.trunc(Number(value));
    const level = Math.min(100, Math.max(0, parsedLevel || 0));
    try {
      await invoke("set_volume", { level });
      applyVolumeUi(level, false);
    } catch (error) {
      handleCommandError(error);
      void refreshVolume();
    }
  }

  async function volumeUp() {
    if (!isConnected) {
      showToast("Not connected", "error");
      return;
    }

    try {
      await invoke("volume_up");
      await refreshVolume();
    } catch (error) {
      handleCommandError(error);
    }
  }

  async function volumeDown() {
    if (!isConnected) {
      showToast("Not connected", "error");
      return;
    }

    try {
      await invoke("volume_down");
      await refreshVolume();
    } catch (error) {
      handleCommandError(error);
    }
  }

  /**
@param {boolean} isMuted
*/
  async function setMute(isMuted) {
    if (!isConnected) {
      showToast("Not connected", "error");
      return;
    }

    try {
      await invoke("set_mute", { mute: isMuted });
      showToast(isMuted ? "Muted" : "Unmuted", "success");
      await refreshVolume();
    } catch (error) {
      handleCommandError(error);
    }
  }

  function resetConnectedUi() {
    isVolumeSliderDragging = false;
    const slider = ui("#volume-slider");
    const label = ui("#volume-label");
    slider.disabled = true;
    slider.value = "0";
    label.textContent = "—";
    label.title = "Volume";
    ui("#inputs-list").innerHTML =
      `<span class="hint">Connect to load inputs</span>`;
    ui("#apps-list").innerHTML =
      `<span class="hint">Connect to load apps</span>`;
  }

  function refreshConnectedUi() {
    void refreshVolume();
    void refreshInputs();
    const appsPanel = ui("#apps-panel");
    if (!appsPanel.classList.contains("collapsed")) {
      void refreshApps();
    }
  }

  async function refreshInputs() {
    const list = ui("#inputs-list");
    if (!isConnected) {
      list.innerHTML = `<span class="hint">Connect to load inputs</span>`;
      return;
    }

    list.innerHTML = `<span class="hint">Loading…</span>`;
    try {
      const result = await invoke("list_inputs");
      const devices = result.payload?.devices ?? [];
      if (devices.length === 0) {
        list.innerHTML = `<span class="hint">No inputs found</span>`;
        return;
      }

      list.replaceChildren();
      for (const device of devices) {
        if (!device.id) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "chip-btn";
        if (device.connected) button.classList.add("connected-input");
        button.textContent = inputLabel(device);
        button.title = device.id;
        button.addEventListener("click", () => {
          void switchInput(device.id, inputLabel(device));
        });
        list.append(button);
      }
      if (list.children.length === 0) {
        list.innerHTML = `<span class="hint">No inputs found</span>`;
      }
    } catch (error) {
      list.innerHTML = `<span class="hint">Could not load inputs</span>`;
      handleCommandError(error);
    }
  }

  /**
@param {string} inputId
@param {string} label
*/
  async function switchInput(inputId, label) {
    if (!isConnected) {
      showToast("Not connected", "error");
      return;
    }

    try {
      await invoke("switch_input", { inputId });
      showToast(`Switched to ${label}`, "success");
    } catch (error) {
      handleCommandError(error);
    }
  }

  const PRIORITY_APP_IDS = [
    "netflix",
    "youtube.leanback.v4",
    "youtube.leanback.kids.v4",
    "com.webos.app.hdmi1",
    "com.webos.app.hdmi2",
    "com.webos.app.hdmi3",
    "com.webos.app.hdmi4",
    "amazon",
    "com.disney.disneyplus-prod",
    "com.hulu.livingroomplus",
    "com.apple.app.tv",
    "com.spotify.spotify.tv",
    "plex",
  ];

  /**
@param {LaunchPoint} app
*/
  function appSortKey(app) {
    const id = (app.id ?? "").toLowerCase();
    const priority = PRIORITY_APP_IDS.findIndex(
      (p) => id === p || id.includes(p),
    );
    return priority === -1 ? 1000 : priority;
  }

  async function refreshApps() {
    const list = ui("#apps-list");
    if (!isConnected) {
      list.innerHTML = `<span class="hint">Connect to load apps</span>`;
      return;
    }

    list.innerHTML = `<span class="hint">Loading…</span>`;
    try {
      const result = await invoke("list_launch_points");
      const launchPoints = (result.payload?.launchPoints ?? [])
        .filter((app) => app.id && (app.title ?? "").trim())
        .toSorted((a, b) => {
          const byPriority = appSortKey(a) - appSortKey(b);
          return byPriority === 0
            ? String(a.title).localeCompare(String(b.title))
            : byPriority;
        });

      if (launchPoints.length === 0) {
        list.innerHTML = `<span class="hint">No apps found</span>`;
        return;
      }

      list.replaceChildren();
      for (const app of launchPoints) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "app-btn";
        button.textContent = app.title;
        button.title = app.id;
        button.addEventListener("click", () => {
          void launchApp(app.id, app.title);
        });
        list.append(button);
      }
    } catch (error) {
      list.innerHTML = `<span class="hint">Could not load apps</span>`;
      handleCommandError(error);
    }
  }

  /**
@param {string} appId
@param {string} title
*/
  async function launchApp(appId, title) {
    if (!isConnected) {
      showToast("Not connected", "error");
      return;
    }

    try {
      await invoke("launch_app", { appId });
      showToast(`Launched ${title}`, "success");
    } catch (error) {
      handleCommandError(error);
    }
  }

  const POWER_ON_RECONNECT_INTERVAL_MS = 1000;
  const POWER_ON_RECONNECT_MAX_TRIES = 10;

  async function powerOn() {
    try {
      const result = await invoke("power_on");
      showToast(result.message ?? "Wake-on-LAN sent. Connecting...", "success");
      // Try to connect every 1s, up to 10 times
      let tries = 0;
      const tryConnect = async () => {
        tries += 1;
        setConnecting();
        try {
          await invoke("connect");
          setStatus(true, "Connected");
          showToast("Connected to TV", "success");
          return;
        } catch {
          if (tries < POWER_ON_RECONNECT_MAX_TRIES) {
            setTimeout(tryConnect, POWER_ON_RECONNECT_INTERVAL_MS);
          } else {
            setStatus(false);
            showToast("TV did not respond after 10 tries", "error");
          }
        }
      };
      setTimeout(tryConnect, POWER_ON_RECONNECT_INTERVAL_MS);
    } catch (error) {
      showToast(error, "error");
    }
  }

  async function powerOff() {
    if (!isConnected) {
      showToast("Not connected", "error");
      return;
    }

    try {
      await invoke("power_off");
      setStatus(false, "TV Off");
      showToast("TV powered off", "success");
    } catch (error) {
      handleCommandError(error);
    }
  }

  async function fetchMac() {
    if (!isConnected) {
      showToast("Connect to TV first", "error");
      return;
    }

    try {
      const result = await invoke("fetch_mac");
      showToast(result.message ?? "MAC address fetched", "success");
      // Reload config to update the MAC display
      await loadConfig();
    } catch (error) {
      handleCommandError(error);
    }
  }

  /**
@type {Record<string, string>}
*/
  const STREAMING_DEVICE_TYPE_LABELS = {
    "": "None",
    wol: "Wake-on-LAN (Android TV / Shield)",
    adb: "ADB (Android TV / Shield)",
    roku: "Roku",
  };

  /**
@param {string} value
*/
  function setStreamingDeviceType(value) {
    const input = ui("#streaming-device-type");
    const button = ui("#streaming-device-type-button");
    input.value = value;
    button.textContent = STREAMING_DEVICE_TYPE_LABELS[value] ?? "None";
    const menu = ui("#streaming-device-type-menu");
    for (const option of uiAll(menu, "[data-value]")) {
      option.setAttribute(
        "aria-selected",
        option.dataset.value === value ? "true" : "false",
      );
    }
  }

  function setupStreamingDeviceTypePicker() {
    const picker = ui("#streaming-device-type-picker");
    const button = ui("#streaming-device-type-button");
    const menu = ui("#streaming-device-type-menu");

    // Leave the overflow:hidden settings panel so the list is not clipped.
    document.body.append(menu);

    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      button.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) positionStreamingDeviceMenu();
    });

    menu.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const option = target.closest("[data-value]");
      if (!(option instanceof HTMLElement)) return;
      event.stopPropagation();
      setStreamingDeviceType(option.dataset.value ?? "");
      closeStreamingDeviceMenu();
      void onStreamingDeviceTypeChange();
    });

    document.addEventListener("click", (event) => {
      if (!picker.contains(event.target) && !menu.contains(event.target)) {
        closeStreamingDeviceMenu();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeStreamingDeviceMenu();
    });

    window.addEventListener("resize", () => {
      if (!menu.hidden) positionStreamingDeviceMenu();
    });
  }

  async function onStreamingDeviceTypeChange() {
    const type = ui("#streaming-device-type").value;
    toggleStreamingDeviceFields();
    if (type === "") {
      await clearStreamingDevice();
    }
  }

  async function clearStreamingDevice() {
    try {
      await invoke("set_streaming_device", { device: JSON_NULL });
      await invoke("set_wake_streaming_on_power_on", { enabled: false });
      config = await invoke("get_config");
      ui("#wake-streaming-btn").style.display = "none";
    } catch (error) {
      console.error("Failed to clear streaming device:", error);
    }
  }

  async function saveStreamingDevice() {
    const type = ui("#streaming-device-type").value;
    const { device, error } = buildStreamingDeviceFromForm(type);
    if (error) {
      showToast(error, "error");
      return;
    }
    try {
      await invoke("set_streaming_device", { device });
      await invoke("set_wake_streaming_on_power_on", {
        enabled: ui("#wake-streaming-on-power-on").checked,
      });
      config = await invoke("get_config");
      ui("#wake-streaming-btn").style.display = config.streaming_device
        ? ""
        : "none";
      showToast("Streaming device saved", "success");
    } catch (error_) {
      showToast(error_, "error");
    }
  }

  async function wakeStreamingDevice() {
    try {
      const result = await invoke("wake_streaming_device");
      showToast(result.message ?? "Wake sent", "success");
    } catch (error) {
      showToast(error, "error");
    }
  }

  async function saveMac() {
    const mac = ui("#mac-input").value.trim();
    if (!mac) {
      showToast("Please enter a MAC address", "error");
      return;
    }

    try {
      const result = await invoke("set_mac", { mac });
      showToast(result.message ?? "MAC address saved", "success");
      // Reload config to update display
      await loadConfig();
    } catch (error) {
      showToast(error, "error");
    }
  }

  // ============ Connection ============

  async function connectTv() {
    setConnecting();

    try {
      await invoke("connect");
      setStatus(true, "Connected");
      showToast("Connected to TV", "success");

      // Collapse settings on successful connect
      ui("#settings-panel").classList.add("collapsed");
    } catch (error) {
      setStatus(false);
      showToast(error, "error");
    }
  }

  async function authenticate() {
    const name = ui("#tv-name").value.trim();
    const ip = ui("#tv-ip").value.trim();
    if (!name || !ip) {
      showToast("Please enter TV name and IP", "error");
      return;
    }

    const isUseSsl = ui("#use-ssl").checked;

    setConnecting();
    ui("#status-text").textContent = "Check TV for prompt...";

    try {
      await invoke("authenticate", { name, ip, useSsl: isUseSsl });
      setStatus(true, "Connected");
      showToast("Authenticated! Key saved.", "success");

      // Reload config
      await loadConfig();

      // Collapse settings
      ui("#settings-panel").classList.add("collapsed");
    } catch (error) {
      setStatus(false);
      showToast(error, "error");
    }
  }

  // ============ Config ============

  function populateTvConfigFields() {
    if (!config.active_tv || !Object.hasOwn(config.tvs, config.active_tv))
      return;

    const tv = config.tvs[config.active_tv];
    ui("#tv-name").value = config.active_tv;
    ui("#tv-ip").value = tv.ip || "";
    ui("#use-ssl").checked = tv.use_ssl;

    const macInput = ui("#mac-input");
    const macStatus = ui("#mac-status");
    if (tv.mac) {
      macInput.value = tv.mac;
      macStatus.textContent = "MAC saved - Wake-on-LAN ready";
      macStatus.className = "hint success";
    } else {
      macInput.value = "";
      macStatus.textContent =
        "Not set - fetch while connected or enter manually";
      macStatus.className = "hint warning";
    }
  }

  /**
@param {StreamingDevice | undefined} streamingDevice
*/
  function populateStreamingDeviceFields(streamingDevice) {
    if (!streamingDevice) {
      setStreamingDeviceType("");
      return;
    }

    switch (streamingDevice.type) {
      case "wol": {
        setStreamingDeviceType("wol");
        ui("#streaming-device-mac").value = streamingDevice.mac;
        ui("#streaming-device-wol-broadcast").value =
          streamingDevice.broadcast_ip ?? "";
        break;
      }
      case "adb": {
        setStreamingDeviceType("adb");
        ui("#streaming-device-adb-ip").value = streamingDevice.ip;
        ui("#streaming-device-adb-port").value = streamingDevice.port
          ? String(streamingDevice.port)
          : "5555";
        break;
      }
      case "roku": {
        setStreamingDeviceType("roku");
        ui("#streaming-device-ip").value = streamingDevice.ip;
        break;
      }
      default: {
        setStreamingDeviceType("");
      }
    }
  }

  function updateWakeStreamingButton() {
    ui("#wake-streaming-btn").style.display = config.streaming_device
      ? ""
      : "none";
  }

  function applyConnectionUiAfterConfigLoad() {
    if (
      config.active_tv &&
      Object.hasOwn(config.tvs, config.active_tv) &&
      config.tvs[config.active_tv].client_key
    ) {
      void connectTv();
      return;
    }

    setStatus(false);
    ui("#settings-panel").classList.remove("collapsed");
  }

  async function loadConfig() {
    try {
      config = await invoke("get_config");

      populateTvConfigFields();
      populateStreamingDeviceFields(config.streaming_device);
      ui("#wake-streaming-on-power-on").checked =
        config.wake_streaming_on_power_on;
      toggleStreamingDeviceFields();
      updateWakeStreamingButton();

      await loadShortcutSettings();
      await loadActionShortcuts();
      await loadAutostartSettings();
      await loadOsMediaKeysSettings();
      await loadVersion();
      await applyNixUpdateNotice();

      applyConnectionUiAfterConfigLoad();
    } catch (error) {
      console.error("Failed to load config:", error);
    }
  }

  async function loadShortcutSettings() {
    try {
      const [shortcut, isEnabled] = await invoke("get_shortcut_settings");
      currentShortcut = shortcut;
      isShortcutEnabled = isEnabled;
      ui("#shortcut-input").value = shortcut;
      ui("#shortcut-enabled").checked = isEnabled;
    } catch (error) {
      console.error("Failed to load shortcut settings:", error);
    }
  }

  const NIX_UPDATE_HINT =
    "Installed with Nix. Update the lgtv-remote flake input and rebuild.";

  let isSelfUpdatesSupported = true;

  async function applyNixUpdateNotice() {
    try {
      isSelfUpdatesSupported = await invoke("self_updates_supported");
    } catch (error) {
      console.error("Failed to check self-update support:", error);
      isSelfUpdatesSupported = true;
    }
    if (isSelfUpdatesSupported) {
      return;
    }

    ui("#btn-install-update").style.display = "none";
    ui("#update-check-wrap").title = NIX_UPDATE_HINT;
    ui("#btn-check-updates").title = NIX_UPDATE_HINT;
  }

  /**
@param {string} version
@param {{ toast?: boolean }} [options]
*/
  function showUpdateAvailable(version, { toast = false } = {}) {
    const banner = ui("#update-banner");
    const text = ui("#update-banner-text");
    const installButton = ui("#btn-install-update");
    if (isSelfUpdatesSupported) {
      text.textContent = `Update ${version} available.`;
      installButton.style.display = "";
    } else {
      text.textContent = `Update ${version} available. ${NIX_UPDATE_HINT}`;
      installButton.style.display = "none";
      if (toast) {
        showToast(`Update ${version} available. ${NIX_UPDATE_HINT}`, "info");
      }
    }
    banner.style.display = "";
  }

  async function loadVersion() {
    try {
      const version = await invoke("get_app_version");
      ui("#app-version").textContent = `Version ${version}`;
    } catch (error) {
      console.error("Failed to load version:", error);
    }
    void startDevelopmentWindowSize();
  }

  /**
@type {ReturnType<typeof setInterval> | undefined}
*/
  let developmentWindowSizeInterval;

  async function startDevelopmentWindowSize() {
    if (developmentWindowSizeInterval) {
      clearInterval(developmentWindowSizeInterval);
      developmentWindowSizeInterval = undefined;
    }
    try {
      const isDevelopment = await invoke("is_dev");
      if (!isDevelopment) return;
      const element = ui("#window-size-dev");
      element.setAttribute("aria-hidden", "false");
      const update = async () => {
        try {
          // Returns the main window's outer size (total window, including any OS frame).
          const [w, h] = await invoke("get_window_size");
          const innerW = Math.max(0, (w || 0) - OUTER_FRAME_W);
          const innerH = Math.max(0, (h || 0) - OUTER_FRAME_H);
          element.textContent = ` · ${String(innerW)} × ${String(innerH)}`;
        } catch (error) {
          console.debug("Failed to get window size:", error);
          element.textContent = "";
        }
      };
      await update();
      developmentWindowSizeInterval = setInterval(update, 200);
    } catch (error) {
      console.debug("Dev window size overlay unavailable:", error);
    }
  }

  async function resetWindowSize() {
    try {
      await invoke("reset_window_size");
      showToast("Window size reset to default", "success");
    } catch (error) {
      showToast(error, "error");
    }
  }

  async function toggleAutostart() {
    const isEnabled = ui("#autostart-enabled").checked;
    try {
      await invoke("set_autostart_enabled", { enabled: isEnabled });
      showToast(
        isEnabled ? "App will start with your computer" : "Autostart disabled",
        "success",
      );
    } catch (error) {
      showToast(error, "error");
      ui("#autostart-enabled").checked = !isEnabled;
    }
  }

  async function toggleOsMediaKeys() {
    const isEnabled = ui("#os-media-keys-enabled").checked;
    try {
      await invoke("set_os_media_keys_enabled", { enabled: isEnabled });
      showToast(
        isEnabled
          ? "OS media keys on while connected"
          : "OS media keys disabled",
        "success",
      );
    } catch (error) {
      showToast(error, "error");
      ui("#os-media-keys-enabled").checked = !isEnabled;
    }
  }

  async function toggleShortcut() {
    const isEnabled = ui("#shortcut-enabled").checked;
    const shortcut = ui("#shortcut-input").value.trim();

    if (isEnabled && !shortcut) {
      showToast("Please set a shortcut first", "error");
      ui("#shortcut-enabled").checked = false;
      return;
    }

    await saveShortcut(shortcut, isEnabled);
  }

  /**
@param {string} shortcut
@param {boolean} isEnabled
*/
  async function saveShortcut(shortcut, isEnabled) {
    try {
      await invoke("set_shortcut", { shortcut, enabled: isEnabled });
      currentShortcut = shortcut;
      isShortcutEnabled = isEnabled;
      let toastMessage;
      if (isEnabled && shortcut) {
        toastMessage = `Shortcut: ${shortcut}`;
      } else if (shortcut) {
        toastMessage = "Shortcut disabled";
      } else {
        toastMessage = "Shortcut cleared";
      }
      showToast(toastMessage, "success");
    } catch (error) {
      showToast(error, "error");
      // Revert UI on error
      ui("#shortcut-input").value = currentShortcut;
      ui("#shortcut-enabled").checked = isShortcutEnabled;
    }
  }

  function clearGlobalShortcut() {
    const input = ui("#shortcut-input");
    input.value = "";
    currentShortcut = "";
    const isEnabled = ui("#shortcut-enabled").checked;
    void saveShortcut("", isEnabled);
  }

  // Shortcut recorder
  function setupShortcutRecorder() {
    const input = ui("#shortcut-input");
    const hint = ui("#shortcut-hint");

    input.addEventListener("focus", () => {
      isRecordingShortcut = true;
      recordedKeys.clear();
      input.classList.add("recording");
      hint.classList.add("recording");
      hint.textContent = "Press key combination...";
      input.value = "";
    });

    input.addEventListener("blur", () => {
      void (async () => {
        isRecordingShortcut = false;
        input.classList.remove("recording");
        hint.classList.remove("recording");
        hint.textContent = "Click to record shortcut";

        const newShortcut = input.value.trim();
        if (newShortcut && newShortcut !== currentShortcut) {
          // Save the new shortcut
          const isEnabled = ui("#shortcut-enabled").checked;
          await saveShortcut(newShortcut, isEnabled);
        } else if (!newShortcut) {
          // Restore previous shortcut if nothing recorded
          input.value = currentShortcut;
        }

        recordedKeys.clear();
      })();
    });

    input.addEventListener("keydown", (event) => {
      if (!isRecordingShortcut) return;

      event.preventDefault();
      event.stopPropagation();

      // Record only the current combination (modifiers + this key), not accumulated keys
      const key = mapKeyToTauri(event);
      if (!key) {
        return;
      }

      recordedKeys = eventToKeySet(event);
      updateShortcutDisplay(input);
    });

    input.addEventListener("keyup", (event) => {
      if (!isRecordingShortcut) return;
      event.preventDefault();
      event.stopPropagation();
    });
  }

  /**
@param {UiElement} input
*/
  function updateShortcutDisplay(input) {
    // Order: Super, Ctrl, Alt, Shift, then other keys
    const moduleOrder = ["Super", "Ctrl", "Alt", "Shift"];
    /**
  @type {string[]}
  */
    const mods = [];
    /**
  @type {string[]}
  */
    const keys = [];

    for (const key of recordedKeys) {
      if (moduleOrder.includes(key)) {
        mods.push(key);
      } else {
        keys.push(key);
      }
    }

    const orderedMods = mods.toSorted(
      (a, b) => moduleOrder.indexOf(a) - moduleOrder.indexOf(b),
    );
    const shortcut = [...orderedMods, ...keys].join("+");
    input.value = shortcut;
  }

  /**
@param {KeyboardEvent} event
@returns {string}
*/
  function eventToShortcutString(event) {
    /**
  @type {Set<string>}
  */
    const keys = new Set();
    if (event.metaKey) keys.add("Super");
    if (event.ctrlKey) keys.add("Ctrl");
    if (event.altKey) keys.add("Alt");
    if (event.shiftKey) keys.add("Shift");
    const key = mapKeyToTauri(event);
    if (key) keys.add(key);
    return buildShortcutFromKeys(keys);
  }

  /**
Build the set of keys (for recording) from a single keydown: current modifiers + the key.
*/
  /**
@param {KeyboardEvent} event
@returns {Set<string>}
*/
  function eventToKeySet(event) {
    /**
  @type {Set<string>}
  */
    const keys = new Set();
    if (event.metaKey) keys.add("Super");
    if (event.ctrlKey) keys.add("Ctrl");
    if (event.altKey) keys.add("Alt");
    if (event.shiftKey) keys.add("Shift");
    const key = mapKeyToTauri(event);
    if (key) keys.add(key);
    return keys;
  }

  // ============ Action Shortcuts ============

  /**
@param {string | undefined} id
@returns {ActionShortcut | undefined}
*/
  function shortcutFor(id) {
    if (typeof id !== "string" || !Object.hasOwn(actionShortcuts, id)) return;
    return actionShortcuts[id];
  }

  function buildShortcutToActionMap() {
    shortcutToAction = {};
    for (const [id, ac] of Object.entries(actionShortcuts)) {
      const shortcut = ac.shortcut.trim();
      if (shortcut) shortcutToAction[shortcut] = id;
    }
  }

  async function loadActionShortcuts() {
    try {
      const loaded = await invoke("get_action_shortcuts");
      actionShortcuts = {};
      for (const a of ACTIONS) {
        const saved = Object.hasOwn(loaded, a.id) ? loaded[a.id] : undefined;
        actionShortcuts[a.id] = {
          shortcut: saved?.shortcut ?? a.defaultShortcut,
          global: saved?.global ?? false,
        };
      }
      buildShortcutToActionMap();
      renderShortcutsList();
      setupActionShortcutRecorders();
    } catch (error) {
      console.error("Failed to load action shortcuts:", error);
    }
  }

  function renderShortcutsList() {
    const list = ui("#shortcuts-list");
    list.replaceChildren();
    for (const action of ACTIONS) {
      const saved = shortcutFor(action.id) ?? {
        shortcut: action.defaultShortcut,
        global: false,
      };
      const row = document.createElement("div");
      row.className = "shortcut-row";
      row.dataset.actionId = action.id;
      row.innerHTML = `
      <label class="shortcut-label">${escapeHtml(action.label)}</label>
      <input type="text" class="shortcut-input-action" data-action-id="${escapeHtml(action.id)}" value="${escapeHtml(saved.shortcut)}" placeholder="Click and press keys..." readonly>
      <button type="button" class="btn-clear-shortcut" data-action-id="${escapeHtml(action.id)}" title="Clear shortcut; click when empty to reset to default" aria-label="Clear shortcut; click when empty to reset to default">&times;</button>
      <label class="shortcut-global-label">
        <input type="checkbox" class="shortcut-global-cb" data-action-id="${escapeHtml(action.id)}" ${saved.global ? "checked" : ""}>
        Global
      </label>
    `;
      list.append(row);
    }
    for (const callback of uiAll(list, ".shortcut-global-cb")) {
      callback.addEventListener("change", onActionGlobalChange);
    }
    for (const button of uiAll(list, ".btn-clear-shortcut")) {
      button.addEventListener("click", (event) => {
        const target = event.currentTarget;
        if (!(target instanceof HTMLElement)) return;
        const id = target.dataset.actionId;
        const saved = shortcutFor(id);
        if (!saved || !id) return;
        const row = target.closest(".shortcut-row");
        const input =
          row instanceof HTMLElement
            ? uiWithin(row, ".shortcut-input-action")
            : undefined;
        const callback =
          row instanceof HTMLElement
            ? uiWithin(row, ".shortcut-global-cb")
            : undefined;
        const isEmpty = !input?.value.trim();
        if (isEmpty) {
          const action = ACTIONS.find((item) => item.id === id);
          saved.shortcut = action?.defaultShortcut ?? "";
          saved.global = false;
          if (input) input.value = saved.shortcut;
          if (callback) callback.checked = false;
          showToast("Reset to default", "success");
        } else {
          saved.shortcut = "";
          saved.global = false;
          if (input) input.value = "";
          if (callback) callback.checked = false;
        }
        buildShortcutToActionMap();
        void saveActionShortcuts();
      });
    }
  }

  /**
@param {string} text
@returns {string}
*/
  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.getHTML();
  }

  /**
@param {Event} event
*/
  function onActionGlobalChange(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const id = target.dataset.actionId;
    const saved = shortcutFor(id);
    if (!saved) return;
    saved.global = target.checked;
    void saveActionShortcuts();
  }

  function collectActionShortcutsFromDOM() {
    for (const row of uiAll(document, ".shortcut-row")) {
      const saved = shortcutFor(row.dataset.actionId);
      if (!saved) continue;
      const input = uiWithin(row, ".shortcut-input-action");
      const callback = uiWithin(row, ".shortcut-global-cb");
      if (input) saved.shortcut = input.value.trim();
      if (callback) saved.global = callback.checked;
    }
  }

  async function saveActionShortcuts() {
    collectActionShortcutsFromDOM();
    try {
      await invoke("set_action_shortcuts", { shortcuts: actionShortcuts });
      buildShortcutToActionMap();
      showToast("Shortcuts saved", "success");
    } catch (error) {
      showToast(error, "error");
    }
  }

  function setupActionShortcutRecorders() {
    for (const input of uiAll(document, ".shortcut-input-action")) {
      const actionId = input.dataset.actionId;
      input.addEventListener("focus", () => {
        recordingActionId = actionId;
        input.classList.add("recording");
        input.value = "";
      });
      input.addEventListener("blur", () => {
        void (async () => {
          recordingActionId = undefined;
          input.classList.remove("recording");
          const newShortcut = input.value.trim();
          const saved = shortcutFor(actionId);
          if (saved) {
            saved.shortcut = newShortcut;
            buildShortcutToActionMap();
            await saveActionShortcuts();
          }
          const action = ACTIONS.find((item) => item.id === actionId);
          if (newShortcut || !action) return;
          input.value = action.defaultShortcut;
          const restored = shortcutFor(actionId);
          if (!restored) return;
          restored.shortcut = input.value;
          await saveActionShortcuts();
        })();
      });
      input.addEventListener("keydown", (event) => {
        if (recordingActionId !== actionId) return;
        event.preventDefault();
        event.stopPropagation();
        const key = mapKeyToTauri(event);
        if (!key) return;
        // Record only the current combination (modifiers + this key), not accumulated keys
        input.value = buildShortcutFromKeys(eventToKeySet(event));
      });
      input.addEventListener("keyup", (event) => {
        if (recordingActionId !== actionId) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
      });
    }
  }

  /**
@param {string} actionId
*/
  async function runAction(actionId) {
    switch (actionId) {
      case "up": {
        return sendButton("UP");
      }
      case "down": {
        return sendButton("DOWN");
      }
      case "left": {
        return sendButton("LEFT");
      }
      case "right": {
        return sendButton("RIGHT");
      }
      case "enter": {
        return sendButton("ENTER");
      }
      case "back": {
        return sendButton("BACK");
      }
      case "play": {
        return sendButton("PLAY");
      }
      case "pause": {
        return sendButton("PAUSE");
      }
      case "stop": {
        return sendButton("STOP");
      }
      case "fast_forward": {
        return sendButton("FASTFORWARD");
      }
      case "rewind": {
        return sendButton("REWIND");
      }
      case "volume_up": {
        return volumeUp();
      }
      case "volume_down": {
        return volumeDown();
      }
      case "mute": {
        return setMute(true);
      }
      case "unmute": {
        return setMute(false);
      }
      case "power_on": {
        return powerOn();
      }
      case "power_off": {
        return powerOff();
      }
      case "wake_streaming_device": {
        return wakeStreamingDevice();
      }
      case "home": {
        return sendButton("HOME");
      }
      default: {
        return;
      }
    }
  }

  // ============ Keyboard Shortcuts ============

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    if (
      isRecordingShortcut ||
      recordingActionId ||
      (target instanceof HTMLElement && target.tagName === "INPUT")
    ) {
      return;
    }

    const shortcutString = eventToShortcutString(event);
    const actionId = shortcutToAction[shortcutString];
    if (!actionId) {
      return;
    }

    void runAction(actionId);
    event.preventDefault();
  });

  // Add click feedback to all buttons
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.classList.contains("btn")) {
      buttonFeedback(target);
    }
  });

  // ============ Status Check ============

  // Check actual connection status from backend. When window becomes visible (e.g.
  // after clicking outside on Windows, where the connection may have dropped),
  // auto-reconnect if we have saved credentials so the user doesn't have to
  // press Connect manually.
  async function checkStatus() {
    try {
      const isBackendConnected = await invoke("get_status");
      if (isConnected && !isBackendConnected) {
        // We thought we were connected but we're not (e.g. connection dropped
        // while window was hidden on Windows). Auto-reconnect if we have creds.
        setStatus(false, "Disconnected");
        if (hasConnectionInfo()) {
          void connectTv();
        }
      } else if (!isConnected && isBackendConnected) {
        // Backend says connected
        setStatus(true, "Connected");
      }
    } catch (error) {
      console.error("Status check failed:", error);
    }
  }

  // ============ Init ============

  document.addEventListener("DOMContentLoaded", () => {
    setupStreamingDeviceTypePicker();
    void loadConfig();
    setupShortcutRecorder();
    listenRunCommand();
    listenConnectionLost();
    listenUpdateCheckResult();
  });

  /**
@param {TauriEvent<string>} event
*/
  function onRunCommand(event) {
    if (event.payload) void runAction(event.payload);
  }

  function listenRunCommand() {
    const events = globalThis.__TAURI__.event;
    if (!events) return;
    void events.listen("run-command", onRunCommand);
  }

  // When keepalive detects connection dropped in background, sync UI
  function listenConnectionLost() {
    if (globalThis.__TAURI__.event) {
      void globalThis.__TAURI__.event.listen("connection-lost", () => {
        setStatus(false, "Disconnected");
      });
    }
  }

  /**
@param {TauriEvent<UpdateMeta>} event
*/
  function onUpdateCheck(event) {
    const payload = event.payload;
    const banner = ui("#update-banner");
    const text = ui("#update-banner-text");
    if (payload.self_updates_supported === false) {
      isSelfUpdatesSupported = false;
    }
    if (payload.version) {
      showUpdateAvailable(payload.version, {
        toast: !isSelfUpdatesSupported,
      });
    } else {
      text.textContent = "You're on the latest version.";
      banner.style.display = "";
      ui("#btn-install-update").style.display = "none";
      setTimeout(() => {
        banner.style.display = "none";
        if (isSelfUpdatesSupported) {
          ui("#btn-install-update").style.display = "";
        }
      }, 3000);
    }
  }

  function listenUpdateCheckResult() {
    const events = globalThis.__TAURI__.event;
    if (!events) return;
    void events.listen("update-check-result", onUpdateCheck);
  }

  async function checkForUpdates() {
    try {
      const meta = await invoke("check_for_updates");
      const banner = ui("#update-banner");
      const text = ui("#update-banner-text");
      if (meta?.self_updates_supported === false) {
        isSelfUpdatesSupported = false;
      }
      if (meta?.version) {
        showUpdateAvailable(meta.version, { toast: !isSelfUpdatesSupported });
      } else {
        text.textContent = "You're on the latest version.";
        ui("#btn-install-update").style.display = "none";
        banner.style.display = "";
        setTimeout(() => {
          banner.style.display = "none";
        }, 3000);
      }
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Update check failed",
        "error",
      );
    }
  }

  async function installUpdate() {
    try {
      await invoke("download_and_install_update");
      showToast("Installing update…", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Install failed",
        "error",
      );
    }
  }

  // Expose handlers referenced from inline HTML event attributes.
  Object.assign(globalThis, {
    authenticate,
    checkForUpdates,
    clearGlobalShortcut,
    fetchMac,
    installUpdate,
    onStreamingDeviceTypeChange,
    onVolumeSliderInput,
    quitApp,
    resetWindowSize,
    saveMac,
    saveStreamingDevice,
    setVolumeLevel,
    toggleApps,
    toggleAutostart,
    toggleOsMediaKeys,
    toggleSettings,
    toggleShortcut,
    toggleShortcuts,
  });

  // Check status when window becomes visible (user clicked tray icon)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void checkStatus();
    }
    // Pause dev window size polling when hidden to avoid unnecessary invokes
    const element = ui("#window-size-dev");
    if (element.textContent) {
      if (
        developmentWindowSizeInterval &&
        document.visibilityState === "hidden"
      ) {
        clearInterval(developmentWindowSizeInterval);
        developmentWindowSizeInterval = undefined;
      } else if (
        !developmentWindowSizeInterval &&
        document.visibilityState === "visible"
      ) {
        void startDevelopmentWindowSize();
      }
    }
  });
}

boot();

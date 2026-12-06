interface VolumePayload {
  volume?: number;
  muted?: boolean;
}

interface InputDevice {
  id?: string;
  label?: string;
  appId?: string;
  port?: string | number;
  connected?: boolean;
}

interface LaunchPoint {
  id?: string;
  title?: string;
}

interface CommandPayload extends VolumePayload {
  devices?: InputDevice[];
  launchPoints?: LaunchPoint[];
}

interface CommandResult {
  success: boolean;
  message?: string;
  error?: string;
  client_key?: string;
  mac?: string;
  payload?: CommandPayload;
}

interface TvConfig {
  ip: string;
  client_key?: string;
  mac?: string;
  use_ssl: boolean;
}

interface WolStreamingDevice {
  type: "wol";
  mac: string;
  broadcast_ip?: string;
}

interface AdbStreamingDevice {
  type: "adb";
  ip: string;
  port?: number;
}

interface RokuStreamingDevice {
  type: "roku";
  ip: string;
}

type StreamingDevice =
  | WolStreamingDevice
  | AdbStreamingDevice
  | RokuStreamingDevice;

interface ActionShortcut {
  shortcut: string;
  global: boolean;
}

interface AppConfig {
  tvs: Record<string, TvConfig>;
  active_tv?: string;
  streaming_device?: StreamingDevice;
  wake_streaming_on_power_on: boolean;
  os_media_keys_enabled: boolean;
  global_shortcut: string;
  shortcut_enabled: boolean;
  action_shortcuts: Record<string, ActionShortcut>;
  window_size?: { width: number; height: number };
}

interface UpdateMeta {
  version?: string;
  self_updates_supported?: boolean;
}

interface TauriEvent<T> {
  payload: T;
}

interface TauriCore {
  invoke(command: "get_config"): Promise<AppConfig>;
  invoke(command: "save_tv", args: { name: string; ip: string; useSsl: boolean }): Promise<void>;
  invoke(command: "set_active_tv", args: { name: string }): Promise<void>;
  invoke(command: "connect"): Promise<CommandResult>;
  invoke(command: "authenticate", args: { name: string; ip: string; useSsl: boolean }): Promise<CommandResult>;
  invoke(command: "disconnect"): Promise<void>;
  invoke(command: "get_status"): Promise<boolean>;
  invoke(command: "send_button", args: { button: string }): Promise<CommandResult>;
  invoke(command: "volume_up"): Promise<CommandResult>;
  invoke(command: "volume_down"): Promise<CommandResult>;
  invoke(command: "set_mute", args: { mute: boolean }): Promise<CommandResult>;
  invoke(command: "get_volume"): Promise<CommandResult>;
  invoke(command: "set_volume", args: { level: number }): Promise<CommandResult>;
  invoke(command: "list_inputs"): Promise<CommandResult>;
  invoke(command: "switch_input", args: { inputId: string }): Promise<CommandResult>;
  invoke(command: "list_launch_points"): Promise<CommandResult>;
  invoke(command: "launch_app", args: { appId: string }): Promise<CommandResult>;
  invoke(command: "power_off"): Promise<CommandResult>;
  invoke(command: "power_on"): Promise<CommandResult>;
  invoke(command: "fetch_mac"): Promise<CommandResult>;
  invoke(command: "set_mac", args: { mac: string }): Promise<CommandResult>;
  invoke(command: "wake_streaming_device"): Promise<CommandResult>;
  invoke(command: "set_streaming_device", args: { device: StreamingDevice | null }): Promise<void>;
  invoke(command: "set_wake_streaming_on_power_on", args: { enabled: boolean }): Promise<void>;
  invoke(command: "get_os_media_keys_enabled"): Promise<boolean>;
  invoke(command: "set_os_media_keys_enabled", args: { enabled: boolean }): Promise<void>;
  invoke(command: "get_app_version"): Promise<string>;
  invoke(command: "get_autostart_enabled"): Promise<boolean>;
  invoke(command: "set_autostart_enabled", args: { enabled: boolean }): Promise<void>;
  invoke(command: "is_dev"): Promise<boolean>;
  invoke(command: "self_updates_supported"): Promise<boolean>;
  invoke(command: "get_window_size"): Promise<[number, number]>;
  invoke(command: "reset_window_size"): Promise<void>;
  invoke(command: "get_shortcut_settings"): Promise<[string, boolean]>;
  invoke(command: "set_shortcut", args: { shortcut: string; enabled: boolean }): Promise<void>;
  invoke(command: "get_action_shortcuts"): Promise<Record<string, ActionShortcut>>;
  invoke(command: "set_action_shortcuts", args: { shortcuts: Record<string, ActionShortcut> }): Promise<void>;
  invoke(command: "quit_app"): Promise<void>;
  invoke(command: "check_for_updates"): Promise<UpdateMeta | null>;
  invoke(command: "download_and_install_update"): Promise<void>;
  invoke(command: string, args?: object): Promise<unknown>;
}

interface TauriEventApi {
  listen<T>(
    event: string,
    handler: (event: TauriEvent<T>) => void,
  ): Promise<() => void>;
}

interface TauriApi {
  core: TauriCore;
  event?: TauriEventApi;
}

declare var __TAURI__: TauriApi;

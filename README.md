# Global Mic Mute

A GNOME Shell extension that mutes every microphone at once, not just the default one, and keeps them muted.

![Global Mic Mute: OSD and panel icon, muted and unmuted](docs/screenshot.png)

- **All sources:** every input is muted, not only the default.
- **Enforced:** while mute is on, sources that appear later (hotplugged mics, a device switched to another profile such as S/PDIF) or that an app unmutes are muted again immediately.
- **Dead inputs ignored:** inputs whose active port is unavailable (an empty mic jack) can't capture or hold a mute state, so they don't count.
- **Unmute scope:** unmute either *all microphones* (default; microphones that appear afterwards follow the unmute) or *the active microphone only*. Mute always applies to every microphone.
- **Shortcuts:** separate Toggle, Mute and Unmute shortcuts, set by pressing the keys in the preferences dialog. Use any combination; a disabled shortcut does nothing. Defaults: `Super+M` mutes, `Super+Alt+M` unmutes.
- **Remember state** (optional): restore and enforce the last state at login. Off by default, so each login starts unmuted.
- **Panel indicator and OSD** (optional): left-click the icon to toggle, right-click to open preferences; the icon turns red when any usable microphone is live. The OSD icon is red when muted and green when unmuted (can be switched to the theme's icons).
- **Lock screen:** keeps running while the screen is locked, so microphones stay muted while you are away.

Uses Gvc (GNOME's own mixer library) directly; no external commands.

## Install

Download the zip from the [latest release](https://github.com/derek-shnosh/global-mic-mute/releases/latest), or build it with `make pack`, then:

```sh
gnome-extensions install --force global-mic-mute@derek-shnosh.github.com.shell-extension.zip
# log out and back in (Wayland), then:
gnome-extensions enable global-mic-mute@derek-shnosh.github.com
```

## Install (development)

```sh
make install          # compiles schemas, symlinks into ~/.local/share/gnome-shell/extensions
# log out and back in (Wayland), then:
gnome-extensions enable global-mic-mute@derek-shnosh.github.com
```

## Settings

```sh
gnome-extensions prefs global-mic-mute@derek-shnosh.github.com
```

## License

GPL-2.0-or-later

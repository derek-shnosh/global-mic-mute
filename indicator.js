// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

const ICON_MUTED = 'microphone-sensitivity-muted-symbolic';
const ICON_LIVE = 'microphone-sensitivity-high-symbolic';
const LIVE_STYLE = 'color: #ff6b6b;';

export class Indicator {
    constructor(uuid, name, onToggle, onPrefs) {
        this._button = new PanelMenu.Button(0.0, name, true);
        this._icon = new St.Icon({style_class: 'system-status-icon'});
        this._button.add_child(this._icon);
        this._button.connect('button-press-event', (_actor, event) => {
            const button = event.get_button();
            if (button === Clutter.BUTTON_PRIMARY)
                onToggle();
            else if (button === Clutter.BUTTON_SECONDARY)
                onPrefs();
            return Clutter.EVENT_STOP;
        });
        Main.panel.addToStatusArea(uuid, this._button);
    }

    destroy() {
        this._button.destroy();
        this._button = null;
        this._icon = null;
    }

    update(allMuted) {
        this._icon.icon_name = allMuted ? ICON_MUTED : ICON_LIVE;
        this._icon.set_style(allMuted ? '' : LIVE_STYLE);
    }
}

/**
 * Show the mic OSD on every monitor.
 *
 * @param {boolean} muted
 * @param {boolean} colored use the red/green icons instead of the theme's
 * @param {Gio.File} dir the extension's directory
 */
export function showOsd(muted, colored, dir) {
    // Full-color icons: the OSD would tint a symbolic icon with the theme color.
    const file = muted ? 'mic-muted.svg' : 'mic-live.svg';
    const icon = colored
        ? Gio.FileIcon.new(dir.get_child('icons').get_child(file))
        : Gio.ThemedIcon.new(muted ? ICON_MUTED : ICON_LIVE);
    Main.osdWindowManager.show(-1, icon, null, null, -1);
}

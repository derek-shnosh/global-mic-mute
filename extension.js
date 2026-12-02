// SPDX-License-Identifier: GPL-2.0-or-later
// Global Mic Mute: mute every microphone at once and keep it that way.

import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {MicMixer} from './mixer.js';
import {Indicator, showOsd} from './indicator.js';

const SHORTCUTS = ['toggle-shortcut', 'mute-shortcut', 'unmute-shortcut'];

export default class GlobalMicMuteExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        const muted = this._settings.get_boolean('remember-state') &&
            this._settings.get_boolean('muted');
        this._settings.set_boolean('muted', muted);

        this._mixer = new MicMixer(this.metadata.name, this._settings, muted,
            () => this._updateIndicator());

        for (const name of SHORTCUTS) {
            Main.wm.addKeybinding(
                name,
                this._settings,
                Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
                Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP,
                () => this._onShortcut(name));
        }

        this._settingsIds = [
            this._settings.connect('changed::show-indicator', () => this._syncIndicator()),
        ];
        this._sessionId = Main.sessionMode.connect('updated', () => this._syncIndicator());

        this._indicator = null;
        this._syncIndicator();
    }

    disable() {
        // Stays enabled on the lock screen (unlock-dialog session mode) so mute
        // is still enforced while locked. Indicator and shortcuts are off there.
        // Mute state is left as-is on disable so mics don't go live.
        for (const name of SHORTCUTS)
            Main.wm.removeKeybinding(name);

        Main.sessionMode.disconnect(this._sessionId);
        this._sessionId = 0;

        for (const id of this._settingsIds)
            this._settings.disconnect(id);
        this._settingsIds = null;

        this._mixer.destroy();
        this._mixer = null;

        this._indicator?.destroy();
        this._indicator = null;
        this._settings = null;
    }

    _onShortcut(name) {
        if (name === 'toggle-shortcut')
            this._setMuted(!this._mixer.muted);
        else
            this._setMuted(name === 'mute-shortcut');
    }

    _setMuted(muted) {
        this._settings.set_boolean('muted', muted);
        this._mixer.setMuted(muted);
        this._updateIndicator();
        if (this._settings.get_boolean('show-osd'))
            showOsd(muted, this._settings.get_boolean('colored-osd'), this.dir);
    }

    _syncIndicator() {
        const want = this._settings.get_boolean('show-indicator') &&
            !Main.sessionMode.isLocked;
        if (want && !this._indicator) {
            this._indicator = new Indicator(this.uuid, this.metadata.name,
                () => this._setMuted(!this._mixer.muted),
                () => this.openPreferences());
            this._updateIndicator();
        } else if (!want && this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }

    // The mixer reports changes from its constructor, before the indicator exists.
    _updateIndicator() {
        this._indicator?.update(this._mixer.allMuted());
    }
}

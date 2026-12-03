// SPDX-License-Identifier: GPL-2.0-or-later

import GLib from 'gi://GLib';
import Gvc from 'gi://Gvc';

// pa_port_available_t: 0 = unknown, 1 = no, 2 = yes.
const PORT_AVAILABLE_NO = 1;

// How long a newly appeared source keeps following an unmute. WirePlumber
// restores a route's saved mute state shortly after the node appears, so the
// unmute is re-applied for this window rather than only once.
const APPEAR_WINDOW_US = 3 * GLib.USEC_PER_SEC;

function isMonitor(stream) {
    return (stream.get_name() ?? '').endsWith('.monitor');
}

export class MicMixer {
    constructor(name, settings, muted, onChanged) {
        this._settings = settings;
        this._muted = muted;
        this._onChanged = onChanged;

        // Map<Gvc.MixerSource, handlerId[]>
        this._sources = new Map();
        // Map<Gvc.MixerSource, monotonic time it appeared>, only for sources
        // that appeared after the initial sync (never those present at login).
        this._appearedAt = new Map();
        this._settled = false;

        this._mixer = new Gvc.MixerControl({name});
        this._mixerIds = [
            this._mixer.connect('state-changed', (_c, state) => {
                if (state === Gvc.MixerControlState.READY)
                    this._syncSources();
            }),
            this._mixer.connect('stream-added', (_c, id) => {
                if (this._mixer.lookup_stream_id(id) instanceof Gvc.MixerSource)
                    this._syncSources();
            }),
            this._mixer.connect('stream-removed', (_c, id) => {
                if ([...this._sources.keys()].some(s => s.get_id() === id))
                    this._syncSources();
            }),
        ];
        this._mixer.open();
        this._syncSources();
    }

    destroy() {
        this._disconnectSources();
        this._sources = null;
        this._appearedAt = null;

        for (const id of this._mixerIds)
            this._mixer.disconnect(id);
        this._mixerIds = null;
        this._mixer.close();
        this._mixer = null;

        this._settings = null;
        this._onChanged = null;
    }

    get muted() {
        return this._muted;
    }

    setMuted(muted) {
        this._muted = muted;
        if (muted || this._unmuteAll()) {
            for (const s of this._usableSources()) {
                if (s.is_muted !== muted)
                    s.change_is_muted(muted);
            }
        } else {
            // Unmute scope 'active': only the default (selected) microphone.
            const active = this._mixer.get_default_source();
            if (active && this._sources.has(active) &&
                this._hasUsablePort(active) && active.is_muted)
                active.change_is_muted(false);
        }
    }

    allMuted() {
        const usable = this._usableSources();
        return usable.length ? usable.every(s => s.is_muted) : this._muted;
    }

    _unmuteAll() {
        return this._settings.get_string('unmute-scope') === 'all';
    }

    // Skip sources whose active port is unavailable (e.g. empty mic jack), they
    // can't capture or hold a mute state. The stream port's 'available' flag
    // treats "unknown" as false, so check the card's port list instead.
    _hasUsablePort(stream) {
        const port = stream.get_port();
        if (!port)
            return true;
        const card = this._mixer.lookup_card_id(stream.get_card_index());
        const cardPort = card?.get_ports().find(cp => cp.port === port.port);
        return cardPort?.available !== PORT_AVAILABLE_NO;
    }

    _usableSources() {
        return [...this._sources.keys()].filter(s => this._hasUsablePort(s));
    }

    _syncSources() {
        const known = new Set(this._sources.keys());
        const now = GLib.get_monotonic_time();
        const appearedAt = new Map();

        this._disconnectSources();
        for (const s of this._mixer.get_sources()) {
            if (isMonitor(s))
                continue;
            if (known.has(s)) {
                if (this._appearedAt.has(s))
                    appearedAt.set(s, this._appearedAt.get(s));
            } else if (this._settled) {
                appearedAt.set(s, now);
            }
            const onChange = () => {
                this._applyIntent(s);
                this._onChanged();
            };
            this._sources.set(s, [
                s.connect('notify::is-muted', onChange),
                s.connect('notify::port', onChange),
            ]);
        }
        this._appearedAt = appearedAt;

        for (const s of this._sources.keys())
            this._applyIntent(s);

        if (this._mixer.get_state() === Gvc.MixerControlState.READY)
            this._settled = true;
        this._onChanged();
    }

    _disconnectSources() {
        for (const [s, ids] of this._sources) {
            for (const id of ids)
                s.disconnect(id);
        }
        this._sources.clear();
    }

    _justAppeared(stream) {
        const t = this._appearedAt.get(stream);
        return t !== undefined && GLib.get_monotonic_time() - t < APPEAR_WINDOW_US;
    }

    // Muted: re-mute any source that goes live (hotplug, profile switch, apps).
    // Unmuted with scope 'all': unmute sources that just appeared so they follow.
    // Otherwise leave sources alone so a single mic can still be muted by hand.
    _applyIntent(stream) {
        if (!this._hasUsablePort(stream))
            return;
        if (this._muted) {
            if (!stream.is_muted)
                stream.change_is_muted(true);
        } else if (stream.is_muted && this._unmuteAll() && this._justAppeared(stream)) {
            stream.change_is_muted(false);
        }
    }
}

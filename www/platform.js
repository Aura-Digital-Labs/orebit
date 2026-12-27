/*
 * Copyright (c) 2026 Aura Digital Labs
 * SPDX-License-Identifier: MIT
 */

// Versioned boundary between the local web game and a native host.
// The browser implementation is intentionally a safe no-op. Android can expose
// CorebreakerHost with the same methods without changing game rules or UI code.
(() => {
  const host = window.CorebreakerHost || null;
  const callbacks = new Map();
  let nextCallback = 0;

  function json(value) {
    try { return JSON.stringify(value ?? {}); } catch (_) { return '{}'; }
  }

  function track(name, properties = {}) {
    if (host && typeof host.track === 'function') host.track(String(name), json(properties));
  }

  function haptic(milliseconds = 25) {
    if (host && typeof host.haptic === 'function') host.haptic(Math.max(1, Math.floor(milliseconds)));
    else try { navigator.vibrate?.(milliseconds); } catch (_) {}
  }

  function requestRewardedAd(placement = 'unknown') {
    if (!host || typeof host.requestRewardedAd !== 'function') return Promise.resolve({ status: 'unavailable' });
    return new Promise(resolve => {
      const id = `reward_${Date.now()}_${nextCallback++}`;
      callbacks.set(id, resolve);
      host.requestRewardedAd(String(placement), id);
      setTimeout(() => {
        if (callbacks.delete(id)) resolve({ status: 'timeout' });
      }, 30000);
    });
  }

  window.CorebreakerPlatform = Object.freeze({
    version: 1,
    isNative: !!host,
    track,
    haptic,
    requestRewardedAd,
    resolveRewardedAd(id, result = {}) {
      const resolve = callbacks.get(String(id));
      if (resolve) { callbacks.delete(String(id)); resolve(result); }
    },
  });
})();

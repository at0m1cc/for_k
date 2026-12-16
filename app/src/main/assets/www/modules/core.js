/* Общие утилиты и состояние одной сессии приложения. */
(function (window) {
  'use strict';

  function $(s, el) { return (el || document).querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d || 0); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function record(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function integer(v, fallback, min, max) {
    return clamp(Math.floor(num(v, fallback)), min, max);
  }
  function safeImage(v) {
    return typeof v === 'string' && /^data:image\/(?:jpeg|png|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(v) ? v : null;
  }
  function getp(o, p) {
    return p.split('.').reduce(function (a, k) { return a == null ? undefined : a[k]; }, o);
  }
  function setp(o, p, v) {
    var ks = p.split('.'), a = o;
    for (var i = 0; i < ks.length - 1; i++) a = a[ks[i]];
    a[ks[ks.length - 1]] = v;
  }

  function createSession() {
    return {
      ch: null,
      tab: 'profile',
      settings: { bgColor: '#0b0b0d', bgImage: null },
      wikiPage: null,
      previousTab: 'profile',
      wikiHistory: []
    };
  }

  window.VTM_MODULES = {
    createSession: createSession,
    utils: { $, esc, uid, num, clamp, own, record, integer, safeImage, getp, setp }
  };
})(window);

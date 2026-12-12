'use client';
// Phase 24 — dashboard language (Bangla default, English optional).
// The dashboard UI strings are authored in Bangla; when the tenant
// picks English, this component translates UI text in place using
// the phrase dictionary in lib/i18n.js. Seller content (product /
// page names, customer data) has no dictionary match and is left
// alone; form values are never touched. Originals are remembered
// so switching back to Bangla restores the exact authored text.
import { useEffect } from 'react';
import { cleanDashboardLanguage, translateDashboardText } from '@/lib/i18n';

const ATTRS = ['placeholder', 'title', 'aria-label'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'TEXTAREA', 'NOSCRIPT']);

export default function DashboardLanguage({ initialLanguage }) {
  useEffect(() => {
    let lang = cleanDashboardLanguage(initialLanguage);
    const originals = new WeakMap(); // node -> original text
    const attrOriginals = new WeakMap(); // el -> { attr: original }
    let applying = false;

    function root() {
      return document.querySelector('.dash-shell') || document.body;
    }

    function translateNode(node) {
      const parent = node.parentElement;
      if (!parent || SKIP_TAGS.has(parent.tagName)) return;
      if (parent.closest('[data-no-translate]')) return;
      if (!originals.has(node)) originals.set(node, node.nodeValue);
      const original = originals.get(node);
      const next = lang === 'en' ? translateDashboardText(original, 'en') : original;
      if (node.nodeValue !== next) node.nodeValue = next;
    }

    function translateAttrs(el) {
      if (SKIP_TAGS.has(el.tagName) || el.closest?.('[data-no-translate]')) return;
      for (const attr of ATTRS) {
        if (!el.hasAttribute?.(attr)) continue;
        let saved = attrOriginals.get(el);
        if (!saved) { saved = {}; attrOriginals.set(el, saved); }
        if (!(attr in saved)) saved[attr] = el.getAttribute(attr);
        const original = saved[attr];
        const next = lang === 'en' ? translateDashboardText(original, 'en') : original;
        if (el.getAttribute(attr) !== next) el.setAttribute(attr, next);
      }
    }

    function walk(scope) {
      if (!scope) return;
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(translateNode);
      scope.querySelectorAll?.('[placeholder],[title],[aria-label]').forEach(translateAttrs);
      if (scope.nodeType === 1) translateAttrs(scope);
    }

    function apply() {
      applying = true;
      try { walk(root()); } finally { applying = false; }
      document.documentElement.lang = lang === 'en' ? 'en' : 'bn';
    }

    apply();
    const observer = new MutationObserver((mutations) => {
      if (applying) return;
      applying = true;
      try {
        for (const m of mutations) {
          if (m.type === 'characterData') {
            // React rewrote this node: its new value is the original.
            originals.set(m.target, m.target.nodeValue);
            translateNode(m.target);
          } else {
            m.addedNodes.forEach((n) => {
              if (n.nodeType === 3) translateNode(n);
              else if (n.nodeType === 1) walk(n);
            });
          }
        }
      } finally { applying = false; }
    });
    observer.observe(root(), { childList: true, subtree: true, characterData: true });

    function onLanguage(e) {
      lang = cleanDashboardLanguage(e.detail);
      apply();
    }
    window.addEventListener('funnelbd:dashboard-language', onLanguage);
    return () => {
      observer.disconnect();
      window.removeEventListener('funnelbd:dashboard-language', onLanguage);
    };
  }, [initialLanguage]);

  return null;
}

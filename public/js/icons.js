/**
 * icons.js — مكتبة أيقونات SVG داخلية خفيفة (بدون أي روابط خارجية أو إيموجي)
 */

const ICONS = {
  plus: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 4v12M4 10h12" stroke-linecap="round"/></svg>',
  alert: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 2.5L18 16.5H2L10 2.5Z" stroke-linejoin="round"/><path d="M10 8v3.5M10 14h.01" stroke-linecap="round"/></svg>',
  shield: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 2.5L16.5 5v5c0 4-2.8 6.8-6.5 8-3.7-1.2-6.5-4-6.5-8V5L10 2.5Z" stroke-linejoin="round"/><path d="M7.5 10l1.8 1.8 3.5-3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="9" width="12" height="8.5" rx="2"/><path d="M6.8 9V6.5a3.2 3.2 0 0 1 6.4 0V9"/></svg>',
  pill: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="7" width="14" height="6" rx="3" transform="rotate(-35 10 10)"/><path d="M8.3 7.5l3.4 5"/></svg>',
  file: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 2.8h7l3.5 3.5v10.9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3.8a1 1 0 0 1 1-1Z"/><path d="M11.8 2.8v3.7h3.7M7 10.5h6M7 13.8h4" stroke-linecap="round"/></svg>',
  users: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="7.5" cy="7" r="2.8"/><path d="M2.5 16.5c.6-2.5 2.5-4 5-4s4.4 1.5 5 4" stroke-linecap="round"/><circle cx="14" cy="7.5" r="2.1"/><path d="M13.5 12.6c1.9.3 3.4 1.6 4 3.9" stroke-linecap="round"/></svg>',
  building: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="3" width="13" height="14.5" rx="1.5"/><path d="M7.5 17.5v-3.5h5v3.5M7 7h1.5M11.5 7H13M7 10.5h1.5M11.5 10.5H13" stroke-linecap="round"/></svg>',
  check: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4.5 10.5l3.5 3.5 7.5-7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  search: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2L17 17" stroke-linecap="round"/></svg>',
  activity: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2.5 10h3.2l2.2-5 3.2 10 2.2-5h4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  refresh: '<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 10a6 6 0 1 1-1.5-4M16 3.5V7h-3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

function icon(name) {
  return ICONS[name] || '';
}

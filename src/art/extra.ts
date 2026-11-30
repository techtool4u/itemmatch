// Icons added after the mockup art: settings, mystery box, sound toggles. Same soft, no-outline style.
const sym = (id: string, body: string) => `<symbol id="g-${id}" viewBox="0 0 64 64">${body}</symbol>`;

export const EXTRA_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="lBox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2a866"/><stop offset="1" stop-color="#b8732f"/></linearGradient>
${sym("gear", `<path fill="#fff" d="M28 6h8l1.6 7.2a19 19 0 0 1 5.4 3.1l7-2.3 4 6.9-5.5 4.9a19 19 0 0 1 0 6.3l5.5 4.9-4 6.9-7-2.3a19 19 0 0 1-5.4 3.1L36 58h-8l-1.6-7.2a19 19 0 0 1-5.4-3.1l-7 2.3-4-6.9 5.5-4.9a19 19 0 0 1 0-6.3L10 27l4-6.9 7 2.3a19 19 0 0 1 5.4-3.1z"/><circle cx="32" cy="32" r="8" fill="#9aa3b5"/>`)}
${sym("box", `<ellipse cx="32" cy="61" rx="15" ry="2.6" fill="#5a2a0a" opacity=".22"/><rect x="12" y="20" width="40" height="38" rx="5" fill="url(#lBox)"/><path d="M12 30h40" stroke="#9a5d24" stroke-width="2.5"/><path d="M8 18h48v8H8z" fill="#efc183" rx="3"/><text x="32" y="51" text-anchor="middle" font-family="Fredoka,Arial" font-weight="700" font-size="22" fill="#fff6e6">?</text><rect x="15" y="33" width="3" height="20" rx="1.5" fill="#fff" opacity=".35"/>`)}
${sym("note", `<path d="M26 12l26-6v34" fill="none" stroke="#7b5cf0" stroke-width="6" stroke-linejoin="round"/><ellipse cx="20" cy="46" rx="9" ry="7" fill="#7b5cf0"/><ellipse cx="46" cy="40" rx="9" ry="7" fill="#7b5cf0"/><path d="M26 12v34" stroke="#7b5cf0" stroke-width="6"/>`)}
${sym("speaker", `<path d="M10 24h10l14-12v40L20 40H10z" fill="#ff8a1f"/><path d="M42 22c4 3 6 6 6 10s-2 7-6 10M48 15c7 5 10 10 10 17s-3 12-10 17" fill="none" stroke="#ff8a1f" stroke-width="5" stroke-linecap="round"/>`)}
${sym("vibrate", `<rect x="20" y="8" width="24" height="48" rx="6" fill="#3b9cff"/><rect x="24" y="14" width="16" height="32" rx="2" fill="#bfe2ff"/><path d="M12 22v20M6 26v12M52 22v20M58 26v12" stroke="#3b9cff" stroke-width="4" stroke-linecap="round"/>`)}
${sym("shield", `<path d="M32 6l22 8v16c0 14-9 24-22 28C19 54 10 44 10 30V14z" fill="#22b45a"/><path d="M22 32l7 7 14-14" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`)}
${sym("restore", `<path d="M14 32a18 18 0 1 0 6-13.4" fill="none" stroke="#2fa86a" stroke-width="6" stroke-linecap="round"/><path d="M10 10l10 9-12 3z" fill="#2fa86a"/>`)}
</defs></svg>`;

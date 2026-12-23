/* NEXT School: starts the ScrollCraft engine (scrollcraft.js). Loaded only on pages that use it (see _src/static.py).
   Without it the page is plain and complete. Nothing on the site holds the page still while you scroll. */
(function () {
  if (!window.ScrollCraft) { document.documentElement.classList.remove('sc-on'); return; }
  ScrollCraft.mount(document.body);
})();

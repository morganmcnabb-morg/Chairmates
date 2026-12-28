// Added to every page by serve.py. Opened on its own, a page moves into the phone.
if (window === top) location.replace(`/preview/phone.html#${location.pathname}${location.search}${location.hash}`);
else document.head.append(Object.assign(document.createElement("style"), { textContent: "html{scrollbar-width:none}" }));
